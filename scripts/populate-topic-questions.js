// scripts/populate-topic-questions.js
// Validates and uploads individually authored questions for a topic using local mirrors.
// Delegates 100% of validation to the ONE canonical gate: src/lib/questionGateCore.js.
//
// Usage:
//   node scripts/populate-topic-questions.js <batch.json> [--dry-run]
//
// Zero Firestore reads: validates against backups/questions_mirror.ndjson + backups/syllabus_mirror.json,
// writes only new docs to Firestore, logs manifest for rollback, and updates local questions mirror.

const fs = require('fs');
const path = require('path');
const readline = require('readline');
const dns = require('dns');
dns.setDefaultResultOrder('ipv4first');

const {
  DEFAULT_ASSERTION_REASON_OPTIONS,
  extractAssertionAndReasonText,
  evaluateCorePsychometrics,
  validateCoreBatchOarBalance,
  validateCoreBatchLoopTemplates,
} = require('../src/lib/questionGateCore.js');
const { canonicalizeQuestion } = require('../src/lib/canonicalQuestion.js');

const BACKUPS_DIR = path.resolve(process.cwd(), 'backups');
const QUESTIONS_MIRROR = path.join(BACKUPS_DIR, 'questions_mirror.ndjson');
const QUESTIONS_META = path.join(BACKUPS_DIR, 'questions_mirror_meta.json');
const SYLLABUS_MIRROR = path.join(BACKUPS_DIR, 'syllabus_mirror.json');
const SNAPSHOTS_DIR = path.join(BACKUPS_DIR, 'snapshots');

const VALID_TYPES = new Set(['OSC', 'OMC', 'OAR', 'OTF', 'ONE', 'OFB']);
const VALID_VAULTS = new Set(['exam', 'practice', 'foundation']);
const STOP_WORDS = new Set([
  'the', 'a', 'an', 'of', 'in', 'to', 'for', 'and', 'or', 'is', 'are', 'be', 'by', 'with',
  'that', 'this', 'which', 'following', 'what', 'when', 'where', 'if', 'it', 'on', 'at', 'as',
]);

function tokenize(text) {
  return new Set(
    String(text || '')
      .toLowerCase()
      .replace(/\\\(|\\\)|\\\[|\\\]|\$/g, ' ')
      .replace(/[^a-z0-9]+/g, ' ')
      .split(/\s+/)
      .filter((w) => w.length > 2 && !STOP_WORDS.has(w))
  );
}

function jaccard(a, b) {
  if (!a.size || !b.size) return 0;
  let inter = 0;
  for (const w of a) if (b.has(w)) inter++;
  return inter / (a.size + b.size - inter);
}

function buildTopicLookup() {
  const syllabus = JSON.parse(fs.readFileSync(SYLLABUS_MIRROR, 'utf8'));
  const boardCodes = syllabus.boardCodes || {};
  const subjectCodes = syllabus.subjectCodes || {};
  const map = new Map();

  for (const { data } of syllabus.docs || []) {
    const board = data.board || '';
    const classNum = String(data.class || '');
    const subject = data.subject || '';
    const boardCode = data.boardCode || boardCodes[board] || (board.toUpperCase().includes('CBSE') ? 'CBSE' : 'MH');
    const subjectCode = data.subjectCode || subjectCodes[subject] || subject.substring(0, 4).toUpperCase();
    const subjectKey = `${boardCode}-${classNum}-${subjectCode}`;

    for (const ch of data.chapters || []) {
      const chNum = Number(ch.number || ch.chapterNumber);
      const chName = ch.name || '';
      for (const t of ch.topics || []) {
        const tNum = String(t.number || t.topicNumber);
        const tName = t.name || '';
        const tCode = `${subjectKey}-${chNum}-${tNum}`;
        const info = {
          board, boardCode, class: classNum, subject, subjectCode,
          chapterNumber: chNum, chapterName: chName,
          parentTopicCode: tCode, parentTopicName: tName,
          topicCode: tCode, subtopicCode: tCode,
          topicNumber: tNum, subtopicNumber: tNum,
          topicName: tName, subtopicName: tName,
          topic: `${tNum} ${tName}`,
          subtopic: tName,
        };
        map.set(tCode, info);
        for (const sub of t.subtopics || []) {
          const sNum = String(sub.number || sub.subtopicNumber || sub.topicNumber);
          const sName = sub.name || '';
          const sCode = `${subjectKey}-${chNum}-${sNum}`;
          map.set(sCode, {
            ...info,
            topicCode: sCode, subtopicCode: sCode,
            topicNumber: sNum, subtopicNumber: sNum,
            topicName: sName, subtopicName: sName,
            topic: `${sNum} ${sName}`,
            subtopic: sName,
          });
        }
      }
    }
  }
  return map;
}

async function loadExistingForTopics(targetTopics) {
  const existingIds = new Set();
  const byTopic = new Map();
  for (const tc of targetTopics) {
    byTopic.set(tc, { total: 0, byVault: {}, maxSeq: {}, stems: [] });
  }

  const rl = readline.createInterface({
    input: fs.createReadStream(QUESTIONS_MIRROR, { encoding: 'utf8' }),
    crlfDelay: Infinity,
  });

  for await (const line of rl) {
    if (!line.trim()) continue;
    let o;
    try { o = JSON.parse(line); } catch { continue; }
    if (o.id) existingIds.add(o.id);
    const d = o.data || o;
    const tc = d.topicCode;
    if (!byTopic.has(tc)) continue;
    const rec = byTopic.get(tc);
    rec.total++;
    const v = String(d.vault || 'unknown').toLowerCase();
    rec.byVault[v] = (rec.byVault[v] || 0) + 1;
    const qc = String(d.questionCode || '');
    const m = qc.match(/-([A-Z]{3})-(\d+)$/);
    if (m) {
      rec.maxSeq[m[1]] = Math.max(rec.maxSeq[m[1]] || 0, parseInt(m[2], 10));
    }
    rec.stems.push(tokenize(d.text || ''));
  }

  return { existingIds, byTopic };
}

function initFirebase() {
  const admin = require('firebase-admin');
  const envPath = path.resolve(process.cwd(), '.env.local');
  if (fs.existsSync(envPath)) {
    fs.readFileSync(envPath, 'utf-8').split('\n').forEach((line) => {
      const trimmed = line.trim();
      if (trimmed && !trimmed.startsWith('#')) {
        const idx = trimmed.indexOf('=');
        if (idx > 0) {
          let v = trimmed.slice(idx + 1).trim();
          if ((v.startsWith('"') && v.endsWith('"')) || (v.startsWith("'") && v.endsWith("'"))) v = v.slice(1, -1);
          process.env[trimmed.slice(0, idx).trim()] = v;
        }
      }
    });
  }
  const sa = process.env.FIREBASE_SERVICE_ACCOUNT_KEY;
  if (!admin.apps.length) {
    const cred = JSON.parse(sa.startsWith('{') ? sa : Buffer.from(sa, 'base64').toString('utf-8'));
    admin.initializeApp({
      credential: admin.credential.cert(cred),
      projectId: process.env.NEXT_PUBLIC_FIREBASE_PROJECT_ID || 'ai-yashcom',
    });
  }
  return { admin, db: admin.firestore() };
}

(async () => {
  const batchFile = process.argv[2];
  const dryRun = process.argv.includes('--dry-run');
  if (!batchFile || !fs.existsSync(batchFile)) {
    console.error('Usage: node scripts/populate-topic-questions.js <batch.json> [--dry-run]');
    process.exit(1);
  }

  const rawBatch = JSON.parse(fs.readFileSync(batchFile, 'utf8'));
  const items = Array.isArray(rawBatch) ? rawBatch : rawBatch.questions;
  if (!Array.isArray(items) || !items.length) {
    console.error('No questions array found in batch file.');
    process.exit(1);
  }

  const topicLookup = buildTopicLookup();
  const targetTopics = new Set(items.map((q) => q.topicCode));
  for (const tc of targetTopics) {
    if (!topicLookup.has(tc)) {
      console.error(`Unknown topicCode in syllabus_mirror.json: ${tc}`);
      process.exit(1);
    }
  }

  const { existingIds, byTopic } = await loadExistingForTopics(targetTopics);
  const prepared = [];
  let errorCount = 0;
  const nowIso = new Date().toISOString();

  for (let i = 0; i < items.length; i++) {
    const q = items[i];
    const info = topicLookup.get(q.topicCode);
    const rec = byTopic.get(q.topicCode);
    const errs = [];

    if (!VALID_TYPES.has(q.type)) errs.push(`Invalid type: ${q.type}`);
    if (!VALID_VAULTS.has(q.vault)) errs.push(`Invalid vault: ${q.vault}`);

    const text = String(q.text || '').trim();
    if (text.length < 15) errs.push('Question text too short');

    // Canonicalize OAR options & extract assertion/reason before passing to the single canonical gate
    const sol = String(q.solution || q.explanation || '').trim();
    const oarExtra = q.type === 'OAR'
      ? {
          options: [...DEFAULT_ASSERTION_REASON_OPTIONS],
          ...(q.assertion && q.reason ? { assertion: String(q.assertion).trim(), reason: String(q.reason).trim() } : extractAssertionAndReasonText(text)),
          correctAnswers: [String(q.correctAnswer || '').trim().toUpperCase()],
        }
      : {};

    const normalizedOptions = q.type === 'OAR'
      ? [...DEFAULT_ASSERTION_REASON_OPTIONS]
      : q.type === 'OTF'
        ? (Array.isArray(q.options) ? q.options.map((o) => String(o).trim()) : ['True', 'False'])
        : (Array.isArray(q.options) ? q.options.map((o) => String(o).trim()) : []);

    // Block type-in objective questions (matches API handler line 705)
    if (q.type !== 'OAR' && q.type !== 'OFB' && normalizedOptions.length < 2) {
      errs.push(`${q.type} must have at least 2 options (type-in objective questions are disabled; use 4 options).`);
    }

    const candidate = {
      ...q,
      text,
      solution: sol,
      explanation: sol,
      options: normalizedOptions,
      correctAnswer: q.type === 'OTF'
        ? String(q.correctAnswer || '').trim().toLowerCase()
        : (q.type === 'OSC' || q.type === 'OMC' || q.type === 'OAR')
          ? String(q.correctAnswer || '').trim().toUpperCase()
          : String(q.correctAnswer || '').trim(),
      ...oarExtra,
    };

    // Single Canonical Gate (same core as Create QB AI / JSON / API)
    const gate = evaluateCorePsychometrics(candidate, q.type, { minSolutionLength: 50 });
    if (!gate.passed) errs.push(...gate.errors);

    // Near-duplicate check against local mirror + current batch
    const toks = tokenize(text);
    for (const prev of rec.stems) {
      if (jaccard(toks, prev) >= 0.75) {
        errs.push(`Near-duplicate stem detected (Jaccard >= 0.75): "${text.slice(0, 70)}..."`);
        break;
      }
    }

    if (errs.length) {
      console.error(`[#${i}] ${q.topicCode} ${q.type}: ${errs.join(' | ')}`);
      errorCount++;
      continue;
    }

    const nextSeq = (rec.maxSeq[q.type] || 0) + 1;
    rec.maxSeq[q.type] = nextSeq;
    let docId = `${q.topicCode}-${q.type}-${String(nextSeq).padStart(3, '0')}`;
    if (existingIds.has(docId)) {
      let k = nextSeq + 1;
      while (existingIds.has(`${q.topicCode}-${q.type}-${String(k).padStart(3, '0')}`)) k++;
      rec.maxSeq[q.type] = k;
      docId = `${q.topicCode}-${q.type}-${String(k).padStart(3, '0')}`;
    }
    existingIds.add(docId);
    rec.stems.push(toks);
    rec.total++;
    rec.byVault[q.vault] = (rec.byVault[q.vault] || 0) + 1;

    const docData = {
      questionCode: docId,
      board: info.board,
      boardCode: info.boardCode,
      class: info.class,
      subject: info.subject,
      subjectCode: info.subjectCode,
      chapterNumber: info.chapterNumber,
      parentTopicCode: info.parentTopicCode,
      parentTopicName: info.parentTopicName,
      topicCode: info.topicCode,
      subtopicCode: info.subtopicCode,
      topicNumber: info.topicNumber,
      subtopicNumber: info.subtopicNumber,
      topicName: info.topicName,
      subtopicName: info.subtopicName,
      topic: info.topic,
      subtopic: info.subtopic,
      examCategory: 'objective',
      type: q.type,
      vault: q.vault,
      difficulty: q.difficulty || (q.vault === 'foundation' ? 'hard' : 'medium'),
      bloomLevel: q.bloomLevel || (q.vault === 'foundation' ? 'Analyze' : 'Apply'),
      marks: q.marks || 4,
      status: 'active',
      isLegacy: false,
      text,
      correctAnswer: candidate.correctAnswer,
      solution: sol,
      explanation: sol,
      options: normalizedOptions,
      ...(q.type === 'OAR' ? { assertion: candidate.assertion, reason: candidate.reason, correctAnswers: candidate.correctAnswers } : {}),
      createdAt: nowIso,
      updatedAt: nowIso,
    };

    const { doc: canonicalDoc } = canonicalizeQuestion(docData);
    prepared.push({ id: docId, data: canonicalDoc });
  }

  // Canonical batch-level OAR skew gate & mechanical loop-template clone blocker
  const oarErrors = validateCoreBatchOarBalance(prepared.map((p) => p.data), (q) => q.type);
  for (const e of oarErrors) {
    console.error(e);
    errorCount++;
  }
  const loopErrors = validateCoreBatchLoopTemplates(prepared.map((p) => p.data), 2);
  for (const e of loopErrors) {
    console.error(e);
    errorCount++;
  }

  if (errorCount > 0) {
    console.error(`\nCanonical gate failed with ${errorCount} error(s). Aborting upload (0 Firestore writes).`);
    process.exit(1);
  }

  console.log(`Validated ${prepared.length} new question(s) via questionGateCore.js (0 Firestore reads).`);
  for (const [tc, rec] of byTopic.entries()) {
    console.log(`  ${tc} -> projected total: ${rec.total} ${JSON.stringify(rec.byVault)}`);
  }

  if (dryRun) {
    console.log('Dry run complete. Nothing written.');
    process.exit(0);
  }

  const { admin, db } = initFirebase();
  const ts = admin.firestore.Timestamp.now();

  const slug = [...targetTopics].join('_').slice(0, 40).replace(/[^a-zA-Z0-9_-]/g, '-');
  const snapDir = path.join(SNAPSHOTS_DIR, `populate_${slug}_${new Date().toISOString().replace(/[:.]/g, '-')}`);
  fs.mkdirSync(snapDir, { recursive: true });
  fs.writeFileSync(path.join(snapDir, 'added_ids.json'), JSON.stringify(prepared.map((p) => p.id), null, 2));

  let written = 0;
  for (let i = 0; i < prepared.length; i += 400) {
    const chunk = prepared.slice(i, i + 400);
    const batch = db.batch();
    for (const item of chunk) {
      batch.set(db.collection('questions').doc(item.id), {
        ...item.data,
        createdAt: ts,
        updatedAt: ts,
      });
    }
    await batch.commit();
    written += chunk.length;
  }

  const appendLines = prepared.map((p) => JSON.stringify(p)).join('\n') + '\n';
  fs.appendFileSync(QUESTIONS_MIRROR, appendLines);
  const meta = JSON.parse(fs.readFileSync(QUESTIONS_META, 'utf8'));
  meta.count = (meta.count || 0) + written;
  meta.lastSyncedAt = nowIso;
  meta.updatedAt = nowIso;
  fs.writeFileSync(QUESTIONS_META, JSON.stringify(meta, null, 2));

  console.log(`Uploaded ${written} question(s) to Firestore (0 reads, ${written} writes) and updated local mirror (total: ${meta.count}).`);
  console.log(`Rollback manifest: ${snapDir}`);
  process.exit(0);
})().catch((err) => {
  console.error(err);
  process.exit(1);
});
