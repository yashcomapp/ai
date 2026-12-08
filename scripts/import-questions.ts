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
} from '@/lib/questionTypes';
import { isTopicPurelyQualitative } from '@/lib/curriculumGuard';
import { areQuestionsTooSimilar } from '@/lib/questionSimilarity';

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
    console.error(`❌ File not found: ${absPath}`);
    process.exit(1);
  }

  let parsed: any;
  try {
    parsed = JSON.parse(fs.readFileSync(absPath, 'utf8'));
  } catch (err: any) {
    console.error(`❌ Invalid JSON in ${absPath}: ${err.message}`);
    process.exit(1);
  }

  const defaultTopicCode: string = !Array.isArray(parsed) && parsed?.topicCode ? String(parsed.topicCode).trim() : '';
  const rawQuestions: any[] = Array.isArray(parsed) ? parsed : Array.isArray(parsed?.questions) ? parsed.questions : [];

  if (rawQuestions.length === 0) {
    console.error('❌ No questions found. Expected { topicCode, questions: [...] } or [...].');
    process.exit(1);
  }

  console.log(`📋 Loaded ${rawQuestions.length} question(s) from ${fileArg}${dryRun ? ' [DRY RUN]' : ''}`);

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

    const candidateDoc: any = {
      questionCode: String(raw.questionCode || `${counterId}-000`).trim(),
      type: canonicalType,
      text: String(raw.text || '').trim(),
      options,
      correctAnswer: canonicalAns,
      correctAnswers: canonicalAnsList,
      numericalValue: raw.numericalValue,
      assertion: String(raw.assertion || '').trim(),
      reason: String(raw.reason || '').trim(),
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

    // Validator 2: getQuestionSsotDefects (includes validateQuestionCurriculum)
    reasons.push(...getQuestionSsotDefects(candidateDoc));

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

  // Fail fast if any validation failed
  if (allErrors.length > 0) {
    console.error(`\n❌ Validation failed with ${allErrors.length} error group(s). Zero questions written.\n`);
    for (const err of allErrors) {
      const label = err.idx > 0 ? `Question #${err.idx} (${err.code})` : `Topic (${err.code})`;
      console.error(`  • ${label}:`);
      for (const r of err.reasons) {
        console.error(`      - ${r}`);
      }
    }
    process.exit(1);
  }

  console.log(`✅ All ${prepared.length} question(s) passed 100% of SSOT, curriculum, consistency, and similarity checks.`);

  if (dryRun) {
    const byVault = prepared.reduce(
      (acc, p) => {
        acc[p.doc.vault] = (acc[p.doc.vault] || 0) + 1;
        return acc;
      },
      {} as Record<string, number>
    );
    console.log('📊 Dry-run vault breakdown:', byVault);
    console.log('ℹ️  Dry-run complete. No Firestore writes performed.');
    process.exit(0);
  }

  // Phase 3: Reserve sequence numbers transactionally & batch write
  const counterNeeds: Record<string, number> = {};
  for (const p of prepared) {
    counterNeeds[p.counterId] = (counterNeeds[p.counterId] || 0) + 1;
  }

  const startSeqMap: Record<string, number> = {};
  const counterIds = Object.keys(counterNeeds);
  await adminDb.runTransaction(async (tx) => {
    const refs = counterIds.map((cid) => adminDb.collection('questionCounters').doc(cid));
    const snaps = await tx.getAll(...refs);
    snaps.forEach((snap) => {
      const cid = snap.id;
      const currentSeq = snap.exists && snap.data() ? snap.data()!.nextSequence || 1 : 1;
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

      const finalDoc = {
        ...p.doc,
        questionCode: finalCode,
        topic: topicName,
        topicName,
        createdAt: admin.firestore.FieldValue.serverTimestamp(),
        updatedAt: admin.firestore.FieldValue.serverTimestamp(),
        createdBy: 'cli-import-questions',
        timesUsed: 0,
      };
      batch.set(adminDb.collection('questions').doc(finalCode), finalDoc, { merge: true });
    }
    await batch.commit();
  }

  await syncTopicCountsToSyllabus(uniqueTopicCodes);
  console.log(`🎉 Successfully imported ${prepared.length} question(s) and synced syllabus counts for ${uniqueTopicCodes.length} topic(s).`);
  process.exit(0);
}

main().catch((err) => {
  console.error('❌ Import failed:', err);
  process.exit(1);
});
