import { NextRequest, NextResponse } from 'next/server';
import { adminDb } from '@/lib/firebase/admin';
import { verifyRole } from '@/lib/auth';
import * as admin from 'firebase-admin';
import { isTopicPurelyQualitative } from '@/lib/curriculumGuard';
import { QuestionResolutionService } from '@/services/questionResolution.service';

export interface ConsistencyAnomaly {
  docId: string;
  qCode: string;
  topicCode: string;
  type: string;
  currentCorrectAnswer: string;
  currentNumericalValue?: number;
  fixedCorrectAnswer?: string;
  fixedNumericalValue?: number;
  reason: string;
  confidence: 'HIGH' | 'MEDIUM';
}

export function evaluateQuestionConsistency(q: any, docId: string): ConsistencyAnomaly | null {
  const qCode = q.questionCode || docId;
  const type = q.type || 'OSC';
  const cAns = String(q.correctAnswer || '').trim().toUpperCase();
  const sol = (q.solution || q.explanation || '').trim();
  const options = Array.isArray(q.options) ? q.options : [];

  if (!sol || sol.length < 5) return null;

  const getOptText = (idx: number): string => {
    if (idx < 0 || idx >= options.length) return '';
    const opt = options[idx];
    if (typeof opt === 'object' && opt !== null) {
      return (opt.text || opt.value || opt.label || '').trim();
    }
    return String(opt).trim();
  };

  // 1. Check: Numerical Objective (ONE) on purely qualitative chapter OR explanation mismatch
  if (type === 'ONE' || qCode.includes('-ONE-')) {
    if (isTopicPurelyQualitative(q.topicCode || qCode, q.chapterName || q.chapterTitle, q.subject)) {
      return {
        docId,
        qCode,
        topicCode: q.topicCode || '',
        type,
        currentCorrectAnswer: cAns,
        reason: `ONE numerical question is forbidden on purely qualitative chapter (${q.topicCode || qCode}). Convert to OSC.`,
        confidence: 'HIGH'
      };
    }
    const numMatch = sol.match(/Correct\s+Answer\s+is\s+([0-9.]+)/i);
    if (numMatch) {
      const calcNum = parseFloat(numMatch[1]);
      let matchingIdx = -1;

      if (options.length > 0) {
        options.forEach((opt: any, idx: number) => {
          const txt = getOptText(idx).replace(/\\text\{[^}]+\}/g, '').replace(/[^0-9.]/g, '');
          const val = parseFloat(txt);
          if (!isNaN(val) && Math.abs(val - calcNum) < 0.05) {
            matchingIdx = idx;
          }
        });
      }

      const matchingLetter = matchingIdx !== -1 ? String.fromCharCode(65 + matchingIdx) : undefined;
      const numValMismatch = q.numericalValue !== undefined && Math.abs(parseFloat(q.numericalValue) - calcNum) > 0.05;
      const optMismatch = matchingLetter && matchingLetter !== cAns;

      if (numValMismatch || optMismatch) {
        return {
          docId,
          qCode,
          topicCode: q.topicCode || '',
          type,
          currentCorrectAnswer: cAns,
          currentNumericalValue: q.numericalValue,
          fixedCorrectAnswer: matchingLetter || cAns,
          fixedNumericalValue: calcNum,
          reason: `Explanation calculated ${calcNum}, but DB has answer=${cAns} and numericalValue=${q.numericalValue}. Matching option is ${matchingLetter || 'N/A'}.`,
          confidence: 'HIGH'
        };
      }
    }
  }

  // 2. Check: Object-based options with explicit isCorrect flag contradicting correctAnswer
  if (options.length > 0 && typeof options[0] === 'object' && options[0] !== null) {
    const correctIndices: number[] = [];
    options.forEach((opt: any, idx: number) => {
      if (opt && (opt.isCorrect === true || opt.correct === true)) {
        correctIndices.push(idx);
      }
    });

    if (correctIndices.length === 1) {
      const expectedLetter = String.fromCharCode(65 + correctIndices[0]);
      if (expectedLetter !== cAns && ['A', 'B', 'C', 'D'].includes(cAns)) {
        return {
          docId,
          qCode,
          topicCode: q.topicCode || '',
          type,
          currentCorrectAnswer: cAns,
          fixedCorrectAnswer: expectedLetter,
          reason: `Option ${expectedLetter} has isCorrect: true, but correctAnswer is ${cAns}.`,
          confidence: 'HIGH'
        };
      }
    }
  }

  // 2b. Check: OSC correctAnswer letter contradicting single-element correctAnswers text
  if (type === 'OSC' && /^[A-D]$/.test(cAns) && Array.isArray(q.correctAnswers) && q.correctAnswers.length === 1 && options.length > 0) {
    const cIdx = cAns.charCodeAt(0) - 65;
    const currentOptText = getOptText(cIdx);
    const expectedText = String(q.correctAnswers[0] || '').trim();
    if (expectedText && currentOptText !== expectedText) {
      const matchingIdx = options.findIndex((_: any, i: number) => getOptText(i) === expectedText);
      if (matchingIdx !== -1) {
        const expectedLetter = String.fromCharCode(65 + matchingIdx);
        return {
          docId,
          qCode,
          topicCode: q.topicCode || '',
          type,
          currentCorrectAnswer: cAns,
          fixedCorrectAnswer: expectedLetter,
          reason: `correctAnswers[0] ("${expectedText}") is at Option ${expectedLetter}, but correctAnswer is ${cAns} ("${currentOptText}").`,
          confidence: 'HIGH'
        };
      }
    }
  }

  // 2c. Check: OMC correctAnswer letters contradicting correctAnswers or option isCorrect flags
  if (type === 'OMC' && options.length > 0) {
    const caLetters = String(q.correctAnswer || '')
      .split(/[,\s]+/)
      .map(s => s.trim().toUpperCase())
      .filter(s => /^[A-D]$/.test(s));
    const flagged = options
      .map((opt: any, idx: number) => (opt && typeof opt === 'object' && (opt.isCorrect === true || opt.correct === true) ? String.fromCharCode(65 + idx) : null))
      .filter(Boolean) as string[];
    if (flagged.length > 0 && caLetters.length > 0 && [...flagged].sort().join(',') !== [...caLetters].sort().join(',')) {
      return {
        docId,
        qCode,
        topicCode: q.topicCode || '',
        type,
        currentCorrectAnswer: caLetters.join(', '),
        fixedCorrectAnswer: [...flagged].sort().join(', '),
        reason: `OMC options have isCorrect:true at [${flagged.join(', ')}], but correctAnswer is [${caLetters.join(', ')}].`,
        confidence: 'HIGH',
      };
    }
    const cas = Array.isArray(q.correctAnswers) ? q.correctAnswers : [];
    if (cas.length > 0 && caLetters.length > 0) {
      const casLetters = cas
        .map((c: any) => {
          const s = String(c || '').trim();
          if (/^[A-D]$/i.test(s)) return s.toUpperCase();
          const idx = options.findIndex((_: any, i: number) => getOptText(i).toLowerCase() === s.toLowerCase());
          return idx !== -1 ? String.fromCharCode(65 + idx) : null;
        })
        .filter(Boolean) as string[];
      if (casLetters.length === cas.length && [...casLetters].sort().join(',') !== [...caLetters].sort().join(',')) {
        return {
          docId,
          qCode,
          topicCode: q.topicCode || '',
          type,
          currentCorrectAnswer: caLetters.join(', '),
          fixedCorrectAnswer: [...casLetters].sort().join(', '),
          reason: `OMC correctAnswers map to [${casLetters.join(', ')}], but correctAnswer is [${caLetters.join(', ')}].`,
          confidence: 'HIGH',
        };
      }
    }
  }

  // 3. Check: Explicit "Correct Choice is (X)" in explanation
  const choiceMatches = [
    ...sol.matchAll(/Correct\s+(?:Choice|Option)\s+(?:is\s+)?\(?([A-D])\)?/gi),
    ...sol.matchAll(/Option\s+\(?([A-D])\)?\s+is\s+correct/gi)
  ];

  if (choiceMatches.length > 0) {
    const lastMatch = choiceMatches[choiceMatches.length - 1];
    const statedLetter = lastMatch[1].toUpperCase();
    if (statedLetter !== cAns && ['A', 'B', 'C', 'D'].includes(statedLetter)) {
      return {
        docId,
        qCode,
        topicCode: q.topicCode || '',
        type,
        currentCorrectAnswer: cAns,
        fixedCorrectAnswer: statedLetter,
        reason: `Explanation explicitly states "${lastMatch[0]}", but correctAnswer is ${cAns}.`,
        confidence: 'HIGH'
      };
    }
  }

  const rawText = String(q.text || q.questionText || '');

  // 4. Check: Inline <svg> <text> leaks (#NNN template IDs & direct answer leaks)
  if (/<svg[\s\S]*?<\/svg>/i.test(rawText)) {
    const svgTextNodes = [...rawText.matchAll(/<text[^>]*>([\s\S]*?)<\/text>/gi)]
      .map(m => m[1].replace(/<[^>]+>/g, '').trim())
      .filter(Boolean);

    const leakedId = svgTextNodes.find(t => /(?<!&)#\d{2,}\b/.test(t));
    if (leakedId) {
      return {
        docId,
        qCode,
        topicCode: q.topicCode || '',
        type,
        currentCorrectAnswer: cAns,
        reason: `SVG text label leaks internal template ID: "${leakedId}".`,
        confidence: 'HIGH',
      };
    }

    // Check if stem asks to find a quantity AND SVG prints the exact correct answer as `<var> = <answer>`
    const asksToFind = /\b(find|what is|calculate|determine|evaluate|compute)\b/i.test(
      rawText.replace(/<svg[\s\S]*?<\/svg>/gi, ' ')
    );
    if (asksToFind && ['A', 'B', 'C', 'D'].includes(cAns) && options.length > 0) {
      const ansIdx = cAns.charCodeAt(0) - 65;
      const ansText = getOptText(ansIdx)
        .replace(/\\\(|\\\)|\\\[|\\\]|\$/g, '')
        .replace(/\\text\{([^}]*)\}/g, '$1')
        .replace(/\\mathrm\{([^}]*)\}/g, '$1')
        .trim();
      const numMatch = ansText.match(/^(-?\d+(?:\.\d+)?)\s*(cm|m|mm|km|kg|g|s|min|hr|°|deg|π)?$/i);
      if (numMatch) {
        const targetVal = numMatch[1];
        const targetUnit = (numMatch[2] || '').toLowerCase();
        const stemWithoutSvg = rawText.replace(/<svg[\s\S]*?<\/svg>/gi, ' ');
        // Only flag if the value does NOT already appear in the question stem text
        const valInStem = new RegExp(`(?<!\\d)${targetVal.replace('.', '\\.')}(?!\\d)`).test(stemWithoutSvg);
        if (!valInStem) {
          const leakLabel = svgTextNodes.find(label => {
            const m = label.match(/^[a-zA-Zθφ∠Δ\s]{1,12}\s*=\s*(-?\d+(?:\.\d+)?)\s*(cm|m|mm|km|kg|g|s|min|hr|°|deg|π)?$/i);
            if (!m) return false;
            return m[1] === targetVal && (!targetUnit || !m[2] || m[2].toLowerCase() === targetUnit);
          });
          if (leakLabel) {
            return {
              docId,
              qCode,
              topicCode: q.topicCode || '',
              type,
              currentCorrectAnswer: cAns,
              reason: `SVG diagram leaks the answer (${leakLabel}) for correct option ${cAns} (${ansText}).`,
              confidence: 'HIGH',
            };
          }
        }
      }
    }

    // 4b. Check: SVG unit mismatch vs stem (e.g., stem in `m`, SVG labels in `cm` or vice versa)
    const stemNoSvgUnits = rawText.replace(/<svg[\s\S]*?<\/svg>/gi, ' ').replace(/<[^>]+>/g, ' ');
    const stemHasCm = /\b\d+(?:\.\d+)?\s*(?:\\text\{\s*)?cm\b/i.test(stemNoSvgUnits);
    const stemHasM = /\b\d+(?:\.\d+)?\s*(?:\\text\{\s*)?m(?:\^\{?2|3\}?|²|³)?\s*(?:\}|(?![a-zA-Z]))/i.test(stemNoSvgUnits)
      && !/\b\d+(?:\.\d+)?\s*(?:\\text\{\s*)?(?:cm|mm|km|min|ms)\b/i.test(stemNoSvgUnits);
    const svgHasCm = svgTextNodes.some(t => /=\s*\d+(?:\.\d+)?\s*cm\b/i.test(t) || /^\d+(?:\.\d+)?\s*cm\b/i.test(t));
    const svgHasM = svgTextNodes.some(t => /=\s*\d+(?:\.\d+)?\s*m\b/i.test(t) || /^\d+(?:\.\d+)?\s*m\b/i.test(t));
    if ((stemHasM && !stemHasCm && svgHasCm && !svgHasM) || (stemHasCm && !stemHasM && svgHasM && !svgHasCm)) {
      return {
        docId,
        qCode,
        topicCode: q.topicCode || '',
        type,
        currentCorrectAnswer: cAns,
        reason: `SVG diagram unit mismatch: stem uses ${stemHasM ? 'm' : 'cm'}, but SVG labels use ${svgHasCm ? 'cm' : 'm'}.`,
        confidence: 'HIGH',
      };
    }
  }

  // 5. Check: Mathematically equivalent ratio distractors (e.g., 1:2 and 2:4)
  // Skip clock times (b === 0) and questions explicitly asking for simplest form / equivalent ratios.
  const stemNoSvgForRatio = rawText.replace(/<svg[\s\S]*?<\/svg>/gi, ' ');
  const isSimplestOrEquivQ = /\b(simplest\s+form|lowest\s+terms|equivalent|proportional\s+to|reduced\s+form|simplified\s+ratio|clock|mirror\s+reflection|arrival\s+time)\b/i.test(stemNoSvgForRatio);
  if (options.length >= 2 && (type === 'OSC' || type === 'OMC') && !isSimplestOrEquivQ) {
    const gcd = (a: number, b: number): number => (b === 0 ? a : gcd(b, a % b));
    const seenRatios = new Map<string, string>();
    for (let i = 0; i < options.length; i++) {
      const cleaned = getOptText(i)
        .replace(/\\\(|\\\)|\\\[|\\\]|\$/g, '')
        .replace(/\s+/g, '');
      const rm = cleaned.match(/^(\d+):(\d+)$/);
      if (!rm) continue;
      const a = parseInt(rm[1], 10);
      const b = parseInt(rm[2], 10);
      if (a === 0 || b === 0) continue;
      const g = gcd(a, b);
      const norm = `${a / g}:${b / g}`;
      if (seenRatios.has(norm)) {
        return {
          docId,
          qCode,
          topicCode: q.topicCode || '',
          type,
          currentCorrectAnswer: cAns,
          reason: `Options contain mathematically equivalent ratios (${seenRatios.get(norm)} and ${cleaned}).`,
          confidence: 'HIGH',
        };
      }
      seenRatios.set(norm, cleaned);
    }
  }

  // 6. Check: Boilerplate **Part 1 / Part 2 / Part 3** headings in solution
  if (/\*\*\s*Part\s+[1-3]\s*:/i.test(sol)) {
    return {
      docId,
      qCode,
      topicCode: q.topicCode || '',
      type,
      currentCorrectAnswer: cAns,
      reason: `Solution contains forbidden boilerplate heading (Part 1/2/3).`,
      confidence: 'HIGH',
    };
  }

  // 7. Check: One-option-out "Because ..." grammatical giveaway (MEDIUM)
  if (options.length === 4 && ['A', 'B', 'C', 'D'].includes(cAns)) {
    const startsBecause = options.map((_: unknown, i: number) => /^because\s+/i.test(getOptText(i)));
    const trueCount = startsBecause.filter(Boolean).length;
    const ansIdx = cAns.charCodeAt(0) - 65;
    if ((trueCount === 3 && !startsBecause[ansIdx]) || (trueCount === 1 && startsBecause[ansIdx])) {
      return {
        docId,
        qCode,
        topicCode: q.topicCode || '',
        type,
        currentCorrectAnswer: cAns,
        reason: `Grammatical giveaway: option ${cAns} differs in leading "Because ..." phrasing from all 3 distractors.`,
        confidence: 'MEDIUM',
      };
    }
  }

  return null;
}

// GET: Run audit inspection (dry-run)
export async function GET(req: NextRequest) {
  try {
    const adminUser = await verifyRole(req, 'admin');
    if (!adminUser) {
      return NextResponse.json({ message: 'Unauthorized. Admin role required.' }, { status: 403 });
    }

    const { searchParams } = new URL(req.url);
    const subjectCode = searchParams.get('subjectCode');
    const classVal = searchParams.get('class');
    const boardCode = searchParams.get('boardCode') || searchParams.get('board');
    const limit = Math.min(parseInt(searchParams.get('limit') || '500', 10), 2000);
    const cursor = searchParams.get('cursor');

    let query: admin.firestore.Query = adminDb.collection('questions');

    if (subjectCode) query = query.where('subjectCode', '==', subjectCode);
    if (classVal) query = query.where('class', '==', String(classVal));
    if (boardCode) query = query.where('boardCode', '==', boardCode);

    query = query.select(
      'questionCode',
      'text',
      'options',
      'correctAnswer',
      'solution',
      'explanation',
      'type',
      'numericalValue',
      'topicCode',
      'class',
      'subjectCode',
      'boardCode'
    );

    query = query.orderBy(admin.firestore.FieldPath.documentId()).limit(limit);
    if (cursor) {
      query = query.startAfter(cursor);
    }

    const snap = await query.get();
    const anomalies: ConsistencyAnomaly[] = [];

    snap.docs.forEach(doc => {
      const anomaly = evaluateQuestionConsistency(doc.data(), doc.id);
      if (anomaly) {
        anomalies.push(anomaly);
      }
    });

    const hasMore = snap.docs.length === limit;
    const nextCursor = hasMore && snap.docs.length > 0 ? snap.docs[snap.docs.length - 1].id : null;

    return NextResponse.json({
      success: true,
      scannedCount: snap.docs.length,
      anomalyCount: anomalies.length,
      anomalies,
      hasMore,
      nextCursor
    });
  } catch (err: any) {
    console.error('Audit Consistency GET Error:', err);
    return NextResponse.json({ error: err.message }, { status: 500 });
  }
}

// POST: Execute targeted atomic fixes on detected anomalies
export async function POST(req: NextRequest) {
  try {
    const adminUser = await verifyRole(req, 'admin');
    if (!adminUser) {
      return NextResponse.json({ message: 'Unauthorized. Admin role required.' }, { status: 403 });
    }

    const body = await req.json().catch(() => ({}));
    const fixes: ConsistencyAnomaly[] = Array.isArray(body.fixes) ? body.fixes : [];

    if (fixes.length === 0) {
      return NextResponse.json({ message: 'No fixes provided in request body.' }, { status: 400 });
    }

    // Pre-mutation backup of targeted docs in _systemBackups
    const backupId = `consistency_fix_${Date.now()}`;
    const backupData: Record<string, any> = {};

    const batch = adminDb.batch();
    for (const fix of fixes) {
      if (!fix.docId) continue;
      const ref = adminDb.collection('questions').doc(fix.docId);
      const prevDoc = await ref.get();
      if (prevDoc.exists) {
        backupData[fix.docId] = prevDoc.data();
      }

      const updatePayload: Record<string, any> = {
        updatedAt: new Date()
      };
      if (fix.fixedCorrectAnswer) {
        updatePayload.correctAnswer = fix.fixedCorrectAnswer;
      }
      if (fix.fixedNumericalValue !== undefined) {
        updatePayload.numericalValue = fix.fixedNumericalValue;
      }

      batch.update(ref, updatePayload);
    }

    // Save backup record
    await adminDb.collection('_systemBackups').doc(backupId).set({
      type: 'question_consistency_fix',
      count: Object.keys(backupData).length,
      data: backupData,
      createdAt: new Date()
    });

    await batch.commit();

    // Rescore any affected Exam & Practice submissions via SSOT
    const rescoreResults = [];
    for (const fix of fixes) {
      if (!fix.docId || !fix.fixedCorrectAnswer) continue;
      const prev = backupData[fix.docId];
      if (!prev) continue;
      const updatedDoc = {
        ...prev,
        id: fix.docId,
        questionCode: prev.questionCode || fix.qCode || fix.docId,
        correctAnswer: fix.fixedCorrectAnswer,
        ...(fix.fixedNumericalValue !== undefined ? { numericalValue: fix.fixedNumericalValue } : {}),
      };
      const res = await QuestionResolutionService.rescoreQuestionAcrossAllSubmissions(updatedDoc);
      rescoreResults.push(res);
    }

    return NextResponse.json({
      success: true,
      backupId,
      appliedCount: fixes.length,
      rescoreResults,
    });
  } catch (err: any) {
    console.error('Audit Consistency POST Error:', err);
    return NextResponse.json({ error: err.message }, { status: 500 });
  }
}
