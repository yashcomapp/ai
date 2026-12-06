import { NextRequest, NextResponse } from 'next/server';
import { adminDb } from '@/lib/firebase/admin';
import * as admin from 'firebase-admin';
import { getDateKeyIST } from '@/lib/dateUtils';
import { calculateTimeLogWindowStats } from '@/lib/dashboardMetrics';
import { verifyAnyRole } from '@/lib/auth';
import { getFromCache, setInCache, invalidateCache } from '@/lib/firebase/cache';
import { shouldBypassCache } from '@/lib/cacheBypassGuard';



// 1. GET - Load time log stats (today, this week, last week, trend)
export async function GET(req: NextRequest) {
  try {
    const verified = await verifyAnyRole(req, ['student', 'parent', 'admin']);
    if (!verified) {
      return NextResponse.json({ message: 'Unauthorized' }, { status: 401 });
    }
    const { decodedToken, userData: callerData, role: callerRole } = verified;

    const { searchParams } = new URL(req.url);
    const targetUid = searchParams.get('uid') || decodedToken.uid;

    if (targetUid !== decodedToken.uid) {
      // Must be admin or parent of this child
      if (callerRole !== 'admin') {
        if (callerRole === 'parent') {
          // Verify targetUid belongs to parent
          const studentDoc = await adminDb.collection('users').doc(targetUid).get();
          if (!studentDoc.exists) {
            return NextResponse.json({ message: 'Unauthorized. Target user not found.' }, { status: 403 });
          }
          const studentData = studentDoc.data() || {};
          if (studentData.role !== 'student') {
            return NextResponse.json({ message: 'Unauthorized. Target user must be a student.' }, { status: 403 });
          }

          const parentEmail = callerData.email?.toLowerCase();
          const studentParentEmail = studentData.parentEmail?.toLowerCase();

          let isLinked = false;
          if (parentEmail && studentParentEmail && parentEmail === studentParentEmail) {
            isLinked = true;
          }

          if (!isLinked) {
            let parentStudentCodes: string[] = [];
            if (Array.isArray(callerData.studentCodes)) {
              parentStudentCodes = callerData.studentCodes.filter(Boolean);
            } else if (callerData.studentCode) {
              parentStudentCodes = [callerData.studentCode];
            } else if (callerData.studentId) {
              parentStudentCodes = [callerData.studentId];
            }

            if (studentData.studentCode && parentStudentCodes.includes(studentData.studentCode)) {
              isLinked = true;
            }
          }

          if (!isLinked) {
            return NextResponse.json({ message: 'Access denied: student does not belong to parent profile.' }, { status: 403 });
          }
        } else {
          return NextResponse.json({ message: 'Unauthorized. Access denied.' }, { status: 403 });
        }
      }
    }

    const bypassCache = shouldBypassCache(req, targetUid);

    const cacheKey = `user_time_log_${targetUid}`;
    if (!bypassCache) {
      const cachedStats = getFromCache<any>(cacheKey);
      if (cachedStats) {
        return NextResponse.json(cachedStats);
      }
    }

    const fourteenDaysAgo = new Date();
    fourteenDaysAgo.setDate(fourteenDaysAgo.getDate() - 14);
    const fourteenDaysAgoKey = getDateKeyIST(fourteenDaysAgo);

    const timeLogSnapshot = await adminDb.collection('userTimeLog')
      .where('uid', '==', targetUid)
      .where('date', '>=', fourteenDaysAgoKey)
      .get();

    const stats = calculateTimeLogWindowStats(timeLogSnapshot.docs);

    const responseData = {
      success: true,
      ...stats
    };

    setInCache(cacheKey, responseData, 30000); // 30s in-memory TTL

    return NextResponse.json(responseData);
  } catch (error: any) {
    console.error('GET time-log error:', error);
    return NextResponse.json({ message: error.message || 'Internal Server Error' }, { status: 500 });
  }
}

// 2. POST - Flush active time and update presence page info
export async function POST(req: NextRequest) {
  try {
    const verified = await verifyAnyRole(req, ['student', 'parent', 'admin']);
    if (!verified) {
      return NextResponse.json({ message: 'Unauthorized' }, { status: 401 });
    }

    const { uid } = verified.decodedToken;
    const body = await req.json();
    const { secondsToFlush, dateKey, currentPage, currentPagePath } = body;
    const presenceState = body.presenceState || 'active';

    const rawNumSeconds = Number(secondsToFlush) || 0;
    const numSeconds = Math.min(180, Math.max(0, rawNumSeconds)); // Cap per-heartbeat flush at 180s
    if (numSeconds <= 0 && presenceState !== 'offline') {
      return NextResponse.json({ success: true, skipped: true });
    }

    const now = new Date();
    const serverTodayKey = getDateKeyIST(now);
    const serverYesterdayKey = getDateKeyIST(new Date(now.getTime() - 86400000));
    const key = (typeof dateKey === 'string' && (dateKey === serverTodayKey || dateKey === serverYesterdayKey))
      ? dateKey
      : serverTodayKey;

    if (numSeconds > 0) {
      const docId = `${uid}_${key}`;
      const ref = adminDb.collection('userTimeLog').doc(docId);
      const userRef = adminDb.collection('users').doc(uid);
      
      let examSecondsAdd = 0;
      let reviewSecondsAdd = 0;
      let practiceSecondsAdd = 0;

      const pathStr = String(currentPagePath || '');
      if (pathStr) {
        if (pathStr.includes('take-exam') || pathStr.includes('take-subjective-exam')) {
          examSecondsAdd = numSeconds;
        } else if (pathStr.includes('results') || pathStr.includes('/parent/review') || pathStr.includes('/student/review')) {
          reviewSecondsAdd = numSeconds;
        } else if (pathStr.includes('/student/learning') || pathStr.includes('/student/topic') || pathStr.includes('/practice')) {
          practiceSecondsAdd = numSeconds;
        }
      }

      await adminDb.runTransaction(async (tx) => {
        const snap = await tx.get(ref);
        const existingData = snap.exists ? snap.data()! : {};
        const existingSeconds = Number(existingData.seconds) || 0;
        const cappedAdded = Math.max(0, Math.min(numSeconds, Math.max(0, 86400 - existingSeconds)));

        const ratio = numSeconds > 0 ? (cappedAdded / numSeconds) : 0;
        tx.set(ref, {
          uid,
          date: key,
          seconds: existingSeconds + cappedAdded,
          examSeconds: (Number(existingData.examSeconds) || 0) + Math.round(examSecondsAdd * ratio),
          reviewSeconds: (Number(existingData.reviewSeconds) || 0) + Math.round(reviewSecondsAdd * ratio),
          practiceSeconds: (Number(existingData.practiceSeconds) || 0) + Math.round(practiceSecondsAdd * ratio),
          updatedAt: admin.firestore.FieldValue.serverTimestamp()
        }, { merge: true });

        if (cappedAdded > 0) {
          tx.set(userRef, {
            cumulativeSeconds: admin.firestore.FieldValue.increment(cappedAdded),
            currentPage: currentPage || '',
            currentPagePath: currentPagePath || '',
            currentPageAt: admin.firestore.FieldValue.serverTimestamp(),
            presenceState,
            lastActiveAt: admin.firestore.FieldValue.serverTimestamp(),
            updatedAt: admin.firestore.FieldValue.serverTimestamp()
          }, { merge: true });
        }
      });
    } else if (presenceState === 'offline') {
      await adminDb.collection('users').doc(uid).set({
        presenceState: 'offline',
        lastActiveAt: admin.firestore.FieldValue.serverTimestamp(),
        updatedAt: admin.firestore.FieldValue.serverTimestamp()
      }, { merge: true });
    }

    invalidateCache(`user_time_log_${uid}`);

    return NextResponse.json({ success: true });
  } catch (error: any) {
    console.error('POST time-log error:', error);
    return NextResponse.json({ message: error.message || 'Internal Server Error' }, { status: 500 });
  }
}
