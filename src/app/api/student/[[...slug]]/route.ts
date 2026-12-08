import { NextRequest, NextResponse } from 'next/server';
import { GET as getDashboard } from '../handlers/dashboard';
import { GET as getLearning } from '../handlers/learning';
import { GET as getPractice, POST as postPractice, postPracticeReflect, postPracticeCheck } from '../handlers/practice';
import { GET as getResults } from '../handlers/results';
import { GET as getFees } from '../handlers/fees';
import { GET as getSettings, POST as postSettings } from '../handlers/settings';
import { GET as getExamRegister, POST as postExamRegister } from '../handlers/examRegister';
import { GET as getExamReview, POST as postExamReview } from '../handlers/examReview';
import { GET as getAttendance, POST as postAttendance } from '../handlers/attendance';
import { GET as getAttendanceDeclare, POST as postAttendanceDeclare, DELETE as deleteAttendanceDeclare } from '../handlers/attendanceDeclare';
import { GET as getExams, POST as postExams, PUT as putExams } from '../handlers/exams';
import { GET as getExamsSubjective, POST as postExamsSubjective } from '../handlers/examsSubjective';
import { POST as postExamsPeerReview } from '../handlers/examsPeerReview';
import { GET as getBookmarks, POST as postBookmarks } from '../handlers/bookmarks';

export const dynamic = 'force-dynamic';

export async function GET(req: NextRequest, { params }: { params: { slug?: string[] } | Promise<{ slug?: string[] }> }) {
  try {
    const resolvedParams = await Promise.resolve(params);
    const subroute = (resolvedParams.slug || []).join('/');

    switch (subroute) {
      case 'dashboard':
        return await getDashboard(req);
      case 'learning':
        return await getLearning(req);
      case 'practice':
        return await getPractice(req);
      case 'results':
        return await getResults(req);
      case 'fees':
        return await getFees(req);
      case 'settings':
        return await getSettings(req);
      case 'exam-register':
        return await getExamRegister(req);
      case 'exam-review':
        return await getExamReview(req);
      case 'attendance':
        return await getAttendance(req);
      case 'attendance/declare':
        return await getAttendanceDeclare(req);
      case 'exams':
        return await getExams(req);
      case 'exams/subjective':
        return await getExamsSubjective(req);
      case 'bookmarks':
        return await getBookmarks(req);
      default:
        return NextResponse.json({ message: `Unknown student GET route: ${subroute}` }, { status: 404 });
    }
  } catch (error: any) {
    console.error('API Student Dispatcher GET Error:', error);
    return NextResponse.json({ message: error.message || 'Internal Server Error' }, { status: 500 });
  }
}

export async function POST(req: NextRequest, { params }: { params: { slug?: string[] } | Promise<{ slug?: string[] }> }) {
  try {
    const resolvedParams = await Promise.resolve(params);
    const subroute = (resolvedParams.slug || []).join('/');

    switch (subroute) {
      case 'practice':
        return await postPractice(req);
      case 'practice/check':
        return await postPracticeCheck(req);
      case 'practice/reflect':
        return await postPracticeReflect(req);
      case 'settings':
        return await postSettings(req);
      case 'exam-register':
        return await postExamRegister(req);
      case 'exam-review':
        return await postExamReview(req);
      case 'attendance':
        return await postAttendance(req);
      case 'attendance/declare':
        return await postAttendanceDeclare(req);
      case 'exams':
        return await postExams(req);
      case 'exams/subjective':
        return await postExamsSubjective(req);
      case 'exams/subjective/peer-review':
        return await postExamsPeerReview(req);
      case 'bookmarks':
        return await postBookmarks(req);
      default:
        return NextResponse.json({ message: `Unknown student POST route: ${subroute}` }, { status: 404 });
    }
  } catch (error: any) {
    console.error('API Student Dispatcher POST Error:', error);
    return NextResponse.json({ message: error.message || 'Internal Server Error' }, { status: 500 });
  }
}

export async function PUT(req: NextRequest, { params }: { params: { slug?: string[] } | Promise<{ slug?: string[] }> }) {
  try {
    const resolvedParams = await Promise.resolve(params);
    const subroute = (resolvedParams.slug || []).join('/');

    switch (subroute) {
      case 'exams':
        return await putExams(req);
      default:
        return NextResponse.json({ message: `Unknown student PUT route: ${subroute}` }, { status: 404 });
    }
  } catch (error: any) {
    console.error('API Student Dispatcher PUT Error:', error);
    return NextResponse.json({ message: error.message || 'Internal Server Error' }, { status: 500 });
  }
}

export async function DELETE(req: NextRequest, { params }: { params: { slug?: string[] } | Promise<{ slug?: string[] }> }) {
  try {
    const resolvedParams = await Promise.resolve(params);
    const subroute = (resolvedParams.slug || []).join('/');

    switch (subroute) {
      case 'attendance/declare':
        return await deleteAttendanceDeclare(req);
      default:
        return NextResponse.json({ message: `Unknown student DELETE route: ${subroute}` }, { status: 404 });
    }
  } catch (error: any) {
    console.error('API Student Dispatcher DELETE Error:', error);
    return NextResponse.json({ message: error.message || 'Internal Server Error' }, { status: 500 });
  }
}
