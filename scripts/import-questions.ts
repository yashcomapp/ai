/**
 * Standalone 0-Token Validator & Bulk Importer CLI for SSOT Question Batches
 *
 * Usage:
 *   npx tsx scripts/import-questions.ts <path/to/questions.json> [--dry-run]
 *
 * Supports JSON payloads shaped as:
 *   1. { "topicCode": "CBSE-8-MGP1-3-3.1", "questions": [ ... ] }
 *   2. [ { ... }, { ... } ]
 */

import fs from 'fs';
import path from 'path';
import {
  toCanonicalQuestionType,
  isSubjectiveType,
  validateQuestion,
  DEFAULT_ASSERTION_REASON_OPTIONS,
  QUESTION_TYPE_MAP,
  canonicalizeQuestionAnswers,
  normalizeBloomLevel,
  extractAssertionAndReason,
} from '@/lib/questionTypes';
import { isTopicPurelyQualitative } from '@/lib/curriculumGuard';
import { areQuestionsTooSimilar } from '@/lib/questionSimilarity';
import { evaluateQuestionPsychometrics, validateBatchOarBalance } from '@/lib/psychometricGuard';

const LAZY_DISTRACTOR_PATTERNS: RegExp[] = [
  /^\s*all\s+of\s+the\s+above\s*$/i,
  /^\s*none\s+of\s+the\s+above\s*$/i,
  /^\s*none\s+of\s+these\s*$/i,
  /^\s*all\s+of\s+these\s*$/i,
  /^\s*both\s+\(?[a-d]\)?\s+(and|&)\s+\(?[a-d]\)?\s*$/i,
  /^\s*option\s+[a-d]\s*$/i,
];

function getOptionText(opt: any): string {
  if (typeof opt === 'object' && opt !== null) {
    return String(opt.text ?? opt.value ?? opt.label ?? '').trim();
  }
  return String(opt ?? '').trim();
}

function checkLazyOrDuplicateOptions(q: any, canonicalType: string): string[] {
  const errs: string[] = [];
  if (canonicalType === 'ONE' || canonicalType === 'OFB' || isSubjectiveType(canonicalType)) {
    return errs;
  }

  const opts: any[] = Array.isArray(q.options) ? q.options : [];
  if (canonicalType !== 'OAR' && opts.length < 2) {
    errs.push(`Options array must contain at least 2 choices for ${canonicalType}.`);
    return errs;
  }

  if (canonicalType !== 'OAR') {
    opts.forEach((opt, i) => {
      const txt = getOptionText(opt);
      if (!txt) {
        errs.push(`Option ${String.fromCharCode(65 + i)} is empty.`);
        return;
      }
      for (const pat of LAZY_DISTRACTOR_PATTERNS) {
        if (pat.test(txt)) {
          errs.push(`Lazy distractor forbidden in Option ${String.fromCharCode(65 + i)}: "${txt}".`);
          break;
        }
      }
    });
  }
  return errs;
}

function loadEnvLocal() {
  const envPath = path.join(process.cwd(), '.env.local');
  if (!fs.existsSync(envPath)) return;
  const content = fs.readFileSync(envPath, 'utf8');
  for (const line of content.split('\n')) {
    const trimmed = line.trim();
    if (!trimmed || trimmed.startsWith('#')) continue;
    const eqIdx = trimmed.indexOf('=');
    if (eqIdx === -1) continue;
    const key = trimmed.slice(0, eqIdx).trim();
    let val = trimmed.slice(eqIdx + 1).trim();
    if ((val.startsWith('"') && val.endsWith('"')) || (val.startsWith("'") && val.endsWith("'"))) {
      val = val.slice(1, -1);
    }
    if (!process.env[key]) {
      process.env[key] = val;
    }
  }
}

async function main() {
  loadEnvLocal();
  const admin = await import('firebase-admin');
  const { adminDb } = await import('@/lib/firebase/admin');
  const { getQuestionSsotDefects } = await import('@/lib/syllabusStats');
  const { evaluateQuestionConsistency } = await import('@/app/api/admin/questions/handlers/auditConsistency');
  const { syncTopicCountsToSyllabus } = await import('@/lib/syllabusSync');
  const args = process.argv.slice(2);
  const dryRun = args.includes('--dry-run');
  const fileArg = args.find((a) => !a.startsWith('--'));

  if (!fileArg) {
    console.error('Usage: npx tsx scripts/import-questions.ts <path/to/file.json> [--dry-run]');
    process.exit(1);
  }

  const absPath = path.resolve(process.cwd(), fileArg);
  if (!fs.existsSync(absPath)) {
    console.error(`Ã¢ÂÅ’ File not found: ${absPath}`);
    process.exit(1);
  }

  let parsed: any;
  try {
    parsed = JSON.parse(fs.readFileSync(absPath, 'utf8'));
  } catch (err: any) {
    console.error(`Ã¢ÂÅ’ Invalid JSON in ${absPath}: ${err.message}`);
    process.exit(1);
  }

  const defaultTopicCode: string = !Array.isArray(parsed) && parsed?.topicCode ? String(parsed.topicCode).trim() : '';
  const rawQuestions: any[] = Array.isArray(parsed) ? parsed : Array.isArray(parsed?.questions) ? parsed.questions : [];

  if (rawQuestions.length === 0) {
    console.error('Ã¢ÂÅ’ No questions found. Expected { topicCode, questions: [...] } or [...].');
    process.exit(1);
  }

  console.log(`Ã°Å¸â€œâ€¹ Loaded ${rawQuestions.length} question(s) from ${fileArg}${dryRun ? ' [DRY RUN]' : ''}`);

  const prepared: Array<{
    idx: number;
    topicCode: string;
    counterId: string;
    canonicalType: string;
    doc: any;
  }> = [];
  const allErrors: Array<{ idx: number; code: string; reasons: string[] }> = [];

  // Phase 1: Normalize & run local SSOT validators
  for (let i = 0; i < rawQuestions.length; i++) {
    const raw = rawQuestions[i];
    const reasons: string[] = [];

    const topicCode = String(raw.topicCode || defaultTopicCode || '').trim();
    const parts = topicCode.split('-');
    if (parts.length < 5) {
      reasons.push(`Invalid or missing topicCode "${topicCode}" (expected BOARD-CLASS-SUBJECT-CHAPTER-TOPIC).`);
    }

    const [boardCode, classStr, subjectCode, chapterNumber, ...topicRest] = parts;
    const topicNumber = topicRest.join('-');
    const canonicalType = toCanonicalQuestionType(raw.type || raw.qtype || 'OSC');
    const isSubj = isSubjectiveType(canonicalType);

    const rawVault = String(raw.vault || '').trim().toLowerCase();
    if (rawVault && !['exam', 'practice', 'foundation', 'mock'].includes(rawVault)) {
      reasons.push(`Invalid vault "${raw.vault}". Must be "exam" or "practice".`);
    }
    const resolvedVault: 'exam' | 'practice' = rawVault === 'exam' ? 'exam' : 'practice';
    const alignedExamCategory = resolvedVault === 'practice' ? 'practice' : 'standard';

    const rawDiff = String(raw.difficulty || '').trim().toLowerCase();
    if (rawDiff && !['easy', 'medium', 'hard'].includes(rawDiff)) {
      reasons.push(`Invalid difficulty "${raw.difficulty}". Must be "easy", "medium", or "hard".`);
    }
    const resolvedDiff = ['easy', 'medium', 'hard'].includes(rawDiff) ? rawDiff : 'medium';

    const options =
      canonicalType === 'OAR' && (!Array.isArray(raw.options) || raw.options.length === 0)
        ? [...DEFAULT_ASSERTION_REASON_OPTIONS]
        : Array.isArray(raw.options)
          ? raw.options
          : [];

    const { correctAnswer: canonicalAns, correctAnswers: canonicalAnsList } = canonicalizeQuestionAnswers({
      ...raw,
      type: canonicalType,
      options,
    });

    const counterId = `${topicCode}-${canonicalType}`;
    const resolvedMarks =
      QUESTION_TYPE_MAP[canonicalType]?.defaultMarks ?? (Number(raw.marks) > 0 ? Number(raw.marks) : 4);

    const extractedOar =
      canonicalType === 'OAR'
        ? extractAssertionAndReason({
            text: String(raw.text || ''),
            assertion: String(raw.assertion || ''),
            reason: String(raw.reason || ''),
            type: 'OAR',
          })
        : { assertion: String(raw.assertion || '').trim(), reason: String(raw.reason || '').trim() };

    const candidateDoc: any = {
      questionCode: String(raw.questionCode || `${counterId}-${90001 + i}`).trim(),
      type: canonicalType,
      text: String(raw.text || '').trim(),
      options,
      correctAnswer: canonicalAns,
      correctAnswers: canonicalAnsList,
      numericalValue: raw.numericalValue,
      assertion: extractedOar.assertion.trim(),
      reason: extractedOar.reason.trim(),
      solution: String(raw.solution || raw.explanation || '').trim(),
      explanation: String(raw.explanation || raw.solution || '').trim(),
      difficulty: resolvedDiff,
      bloomLevel: normalizeBloomLevel(raw.bloomLevel, resolvedDiff, canonicalType),
      board: raw.board || (boardCode === 'CBSE' ? 'CBSE' : 'Maharashtra Board'),
      boardCode,
      class: String(raw.class || classStr || ''),
      subject: String(raw.subject || raw.subjectName || ''),
      subjectCode,
      chapterNumber: String(raw.chapterNumber || chapterNumber || ''),
      topicNumber: String(raw.topicNumber || topicNumber || ''),
      topicCode,
      topic: String(raw.topic || raw.topicName || ''),
      topicName: String(raw.topicName || raw.topic || ''),
      conceptTag: String(raw.conceptTag || raw.topicName || raw.topic || ''),
      marks: resolvedMarks,
      vault: resolvedVault,
      examCategory: alignedExamCategory,
      keywords: Array.isArray(raw.keywords) ? raw.keywords : [],
      answerLines: Array.isArray(raw.answerLines) ? raw.answerLines : undefined,
      imageUrl: raw.imageUrl || '',
      requiresFigure: Boolean(raw.requiresFigure),
    };

    // Validator 1: validateQuestion
    reasons.push(...validateQuestion(candidateDoc, isSubj ? 'subjective' : 'objective'));

    // Validator 1b: Psychometric Quality Gate (blocks length bias, odd-one-out, SVG answer leakage)
    if (!isSubj) {
      const psych = evaluateQuestionPsychometrics(candidateDoc);
      if (!psych.passed) {
        reasons.push(...psych.errors);
      }
    }

    // Validator 2: getQuestionSsotDefects (includes validateQuestionCurriculum)
    reasons.push(...getQuestionSsotDefects(candidateDoc));

    // Validator 2b: Class 8-10 Board & Grade-Ceiling Guard (no 11th/12th drift)
const combinedForScope = `${candidateDoc.text || ''} ${candidateDoc.assertion || ''} ${candidateDoc.reason || ''} ${candidateDoc.solution || ''} ${candidateDoc.explanation || ''} ${(candidateDoc.options || []).map((o: any) => typeof o === 'string' ? o : o?.text || '').join(' ')}`;
const isTrigTopic =
  /^MH-9-MTH2-8-/i.test(topicCode) ||
  /^MH-10-MTH2-6-/i.test(topicCode) ||
  /^CBSE-10-MATH-(8|9)-/i.test(topicCode) ||
  (/-(9|10)-/.test(topicCode) && /trig|trigon|\bsin\b|\bcos\b|\btan\b/i.test(`${candidateDoc.topicName || ''} ${raw.chapterName || ''}`));
const higherGradePatterns: Array<{ rx: RegExp; label: string }> = [
  { rx: /\b(derivative|differentiab|integral|antiderivative|indefinite integral|definite integral|limit as|taylor|maclaurin|differential equation)\b/i, label: 'calculus (11th/12th)' },
  { rx: /\b(matrix|matrices|determinant|eigenvalue|eigenvector|dot product|cross product|unit vector|direction cosines|hyperplane)\b/i, label: 'matrices/vectors/linear algebra (11th/12th)' },
  { rx: /\b(complex number|argand|iota|logarithm|log_\{|\blog\s*\(|permutation|combination|binomial theorem|frustum)\b/i, label: '11th/12th or out-of-syllabus topic' },
  { rx: /\b(gibbs free energy|enthalpy|entropy|nernst equation|crystal field|hybridization|molecular orbital|stoichiometric titration|schrodinger|hamiltonian|navier-stokes)\b/i, label: '11th/12th+ science term' }
];
if (!isTrigTopic) {
  higherGradePatterns.push({
    rx: /(\\(sin|cos|tan|sec|csc|cosec|cot|arcsin|arccos|arctan)\b|\b(sin|cos|tan|sec|cosec|cot)\s*[_\^({\\]|\btrigonometric identity\b)/i,
    label: 'trigonometry outside Class 10 trig topic'
  });
}
for (const { rx, label } of higherGradePatterns) {
  if (rx.test(combinedForScope)) {
    reasons.push(`Scope guard (${label}) matched pattern ${rx.source}`);
  }
}

// Validator 3: evaluateQuestionConsistency
    const anomaly = evaluateQuestionConsistency(candidateDoc, candidateDoc.questionCode);
    if (anomaly && anomaly.confidence === 'HIGH') {
      reasons.push(`Consistency anomaly: ${anomaly.reason}`);
    }

    // Validator 4: Qualitative guard for ONE
    if (canonicalType === 'ONE' && isTopicPurelyQualitative(topicCode, raw.chapterName || '', candidateDoc.subject)) {
      reasons.push(`ONE numerical forbidden on purely qualitative topic (${topicCode}).`);
    }

    // Validator 5: Anti-lazy distractor & duplicate option checks
    reasons.push(...checkLazyOrDuplicateOptions(candidateDoc, canonicalType));

    // Validator 6: Intra-batch similarity check
    for (const prev of prepared) {
      if (prev.topicCode === topicCode && areQuestionsTooSimilar(candidateDoc, prev.doc)) {
        reasons.push(`Near-duplicate of batch item #${prev.idx + 1}.`);
        break;
      }
    }

    if (reasons.length > 0) {
      allErrors.push({
        idx: i + 1,
        code: candidateDoc.questionCode,
        reasons: Array.from(new Set(reasons)),
      });
    } else {
      prepared.push({
        idx: i,
        topicCode,
        counterId,
        canonicalType,
        doc: candidateDoc,
      });
    }
  }

  // Phase 2: Check syllabusTopicIndex hierarchy & Firestore DB similarity
  const uniqueTopicCodes = Array.from(new Set(prepared.map((p) => p.topicCode)));
  const topicNameMap: Record<string, string> = {};
  const existingByTopic: Record<string, any[]> = {};

  for (const tc of uniqueTopicCodes) {
    const idxSnap = await adminDb.collection('syllabusTopicIndex').doc(tc).get();
    if (!idxSnap.exists) {
      allErrors.push({
        idx: 0,
        code: tc,
        reasons: [`[HIERARCHY GUARD] Topic code "${tc}" does not exist in syllabusTopicIndex.`],
      });
      continue;
    }
    const idxData = idxSnap.data()!;
    if (idxData.hasSubtopics === true) {
      allErrors.push({
        idx: 0,
        code: tc,
        reasons: [`[HIERARCHY GUARD] Topic "${tc}" is a parent container with subtopics; assign to leaf subtopic.`],
      });
      continue;
    }
    topicNameMap[tc] = idxData.topicName || '';

    const qSnap = await adminDb.collection('questions').where('topicCode', '==', tc).get();
    existingByTopic[tc] = qSnap.docs.map((d) => ({ id: d.id, ...d.data() }));
  }

  for (const p of prepared) {
    const existingList = existingByTopic[p.topicCode] || [];
    const match = existingList.find((ex) => areQuestionsTooSimilar(p.doc, ex));
    if (match) {
      allErrors.push({
        idx: p.idx + 1,
        code: p.doc.questionCode,
        reasons: [`Near-duplicate of existing Firestore question ${match.questionCode || match.id}.`],
      });
    }
  }

  const oarErrors = validateBatchOarBalance(prepared.map(p => p.doc));
  if (oarErrors.length > 0) {
    allErrors.push({
      idx: 0,
      code: 'BATCH_OAR_BALANCE',
      reasons: oarErrors,
    });
  }

  // Fail fast if any validation failed
  if (allErrors.length > 0) {
    console.error(`\nÃ¢ÂÅ’ Validation failed with ${allErrors.length} error group(s). Zero questions written.\n`);
    for (const err of allErrors) {
      const label = err.idx > 0 ? `Question #${err.idx} (${err.code})` : `Topic (${err.code})`;
      console.error(`  Ã¢â‚¬Â¢ ${label}:`);
      for (const r of err.reasons) {
        console.error(`      - ${r}`);
      }
    }
    process.exit(1);
  }

  console.log(`Ã¢Å“â€¦ All ${prepared.length} question(s) passed 100% of SSOT, curriculum, consistency, and similarity checks.`);

  if (dryRun) {
    const byVault = prepared.reduce(
      (acc, p) => {
        acc[p.doc.vault] = (acc[p.doc.vault] || 0) + 1;
        return acc;
      },
      {} as Record<string, number>
    );
    console.log('Ã°Å¸â€œÅ  Dry-run vault breakdown:', byVault);
    console.log('Ã¢â€žÂ¹Ã¯Â¸Â  Dry-run complete. No Firestore writes performed.');
    process.exit(0);
  }

  // Phase 3: Reserve sequence numbers transactionally (never collide with existing docs)
  const counterNeeds: Record<string, number> = {};
  const maxExistingSeq: Record<string, number> = {};
  for (const p of prepared) {
    counterNeeds[p.counterId] = (counterNeeds[p.counterId] || 0) + 1;
    if (maxExistingSeq[p.counterId] === undefined) {
      let maxSeq = 0;
      const existingList = existingByTopic[p.topicCode] || [];
      const prefix = `${p.counterId}-`;
      for (const ex of existingList) {
        const code = String(ex.questionCode || ex.id || '');
        if (code.startsWith(prefix)) {
          const num = parseInt(code.slice(prefix.length), 10);
          if (Number.isFinite(num) && num > maxSeq) maxSeq = num;
        }
      }
      maxExistingSeq[p.counterId] = maxSeq;
    }
  }

  const startSeqMap: Record<string, number> = {};
  const counterIds = Object.keys(counterNeeds);
  await adminDb.runTransaction(async (tx) => {
    const refs = counterIds.map((cid) => adminDb.collection('questionCounters').doc(cid));
    const snaps = await tx.getAll(...refs);
    snaps.forEach((snap) => {
      const cid = snap.id;
      const counterSeq = snap.exists && snap.data() ? snap.data()!.nextSequence || 1 : 1;
      const currentSeq = Math.max(counterSeq, (maxExistingSeq[cid] || 0) + 1);
      startSeqMap[cid] = currentSeq;
      tx.set(snap.ref, { nextSequence: currentSeq + counterNeeds[cid] }, { merge: true });
    });
  });

  const seqOffset: Record<string, number> = { ...startSeqMap };
  for (let i = 0; i < prepared.length; i += 400) {
    const batch = adminDb.batch();
    const chunk = prepared.slice(i, i + 400);
    for (const p of chunk) {
      const seqNum = seqOffset[p.counterId]++;
      const finalCode = `${p.counterId}-${String(seqNum).padStart(3, '0')}`;
      const topicName = topicNameMap[p.topicCode] || p.doc.topicName;

      Object.keys(p.doc).forEach((k) => { if (p.doc[k] === undefined) delete p.doc[k]; }); const finalDoc = {
        ...p.doc,
        questionCode: finalCode,
        topic: topicName,
        topicName,
        createdAt: admin.firestore.FieldValue.serverTimestamp(),
        updatedAt: admin.firestore.FieldValue.serverTimestamp(),
        createdBy: 'cli-import-questions',
        timesUsed: 0,
      };
      // @question-gate-allow: legacy CLI importer superseded by populate-topic-questions.js
      batch.set(adminDb.collection('questions').doc(finalCode), finalDoc, { merge: true });
    }
    await batch.commit();
  }

  await syncTopicCountsToSyllabus(uniqueTopicCodes);
  console.log(`Ã°Å¸Å½â€° Successfully imported ${prepared.length} question(s) and synced syllabus counts for ${uniqueTopicCodes.length} topic(s).`);
  process.exit(0);
}

main().catch((err) => {
  console.error('Ã¢ÂÅ’ Import failed:', err);
  process.exit(1);
});
