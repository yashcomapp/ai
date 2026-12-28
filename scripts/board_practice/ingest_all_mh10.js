// scripts/board_practice/ingest_all_mh10.js
// Ingests all 680 validated MH SSC Class 10 Board Practice (Q1) questions across
// SCIT1 (Ch 1-5, 7-10), SCIT2 (Ch 1-10), MTH1 (Ch 1, 3-6), and MTH2 (Ch 1-7)
// strictly into the Exam Vault (`vault: 'exam'`, `boardPractice: true`, `boardPattern: 'MH_SSC_Q1'`).
// Creates a mandatory pre-mutation snapshot (Rule Q) and validates every doc via questionGateCore.

const fs = require('fs');
const path = require('path');

// Load .env.local
const envPath = path.join(__dirname, '..', '..', '.env.local');
if (fs.existsSync(envPath)) {
  fs.readFileSync(envPath, 'utf8').split('\n').forEach(line => {
    const t = line.trim();
    if (!t || t.startsWith('#')) return;
    const i = t.indexOf('=');
    if (i < 0) return;
    let v = t.slice(i + 1).trim();
    if ((v.startsWith('"') && v.endsWith('"')) || (v.startsWith("'") && v.endsWith("'"))) v = v.slice(1, -1);
    process.env[t.slice(0, i).trim()] = v;
  });
}

const admin = require('firebase-admin');
const { canonicalizeQuestion } = require('../../src/lib/canonicalQuestion.js');
const { validateCoreAnswerKeyIntegrity } = require('../../src/lib/questionGateCore.js');

const sa = process.env.FIREBASE_SERVICE_ACCOUNT_KEY;
if (!admin.apps.length) {
  if (sa) {
    const cred = JSON.parse(sa.startsWith('{') ? sa : Buffer.from(sa, 'base64').toString('utf8'));
    admin.initializeApp({ credential: admin.credential.cert(cred) });
  } else {
    admin.initializeApp({ projectId: process.env.NEXT_PUBLIC_FIREBASE_PROJECT_ID || 'ai-yashcom' });
  }
}
const db = admin.firestore();

const DATA_DIR = path.join(__dirname, 'data');
const FILES = [
  'scit1_board_q1.json',
  'scit2_board_q1.json',
  'mth1_board_q1.json',
  'mth2_board_q1.json',
];

(async () => {
  const docs = [];
  const countsBySubject = {};
  const seen = new Set();

  for (const file of FILES) {
    const arr = JSON.parse(fs.readFileSync(path.join(DATA_DIR, file), 'utf8'));
    for (const q of arr) {
      if (seen.has(q.code)) throw new Error(`Duplicate code: ${q.code}`);
      seen.add(q.code);
      const raw = {
        questionCode: q.code,
        board: 'Maharashtra Board',
        boardCode: 'MH',
        class: 10,
        subject: q.subject,
        subjectCode: q.subjectCode,
        chapterNumber: q.chapterNumber,
        chapter: q.chapterName,
        chapterName: q.chapterName,
        topicCode: q.topicCode,
        topicNumber: q.topicNumber,
        subtopicNumber: q.subtopicNumber,
        topic: q.topic,
        type: q.type,
        marks: 1,
        difficulty: q.difficulty,
        bloomLevel: q.bloomLevel,
        text: q.text,
        options: q.options,
        correctAnswer: q.correctAnswer,
        solution: q.solution,
        vault: 'exam',
        examCategory: 'board_practice',
        boardPractice: true,
        boardPattern: 'MH_SSC_Q1',
        paperSection: q.paperSection,
        pyqSubtype: q.pyqSubtype,
        status: 'active',
        createdAt: new Date().toISOString(),
        source: 'mh_ssc_q1_full_2022_2026',
      };
      const { doc } = canonicalizeQuestion(raw);
      const errs = validateCoreAnswerKeyIntegrity(doc, doc.type, { allowShortSolution: false });
      if (Array.isArray(errs) && errs.length > 0) {
        throw new Error(`Gate failed for ${doc.questionCode}: ${errs.join('; ')}`);
      }
      docs.push(doc);
      countsBySubject[doc.subjectCode] = (countsBySubject[doc.subjectCode] || 0) + 1;
    }
  }

  // Mandatory Pre-Mutation Snapshot (Rule Q)
  const snapDir = path.join(__dirname, '..', '..', 'backups', 'snapshots');
  fs.mkdirSync(snapDir, { recursive: true });
  const ts = new Date().toISOString().replace(/[:.]/g, '-');
  const snapFile = path.join(snapDir, `board_practice_all_mh10_pre_${ts}.json`);
  const existingDocs = [];
  const docRefs = docs.map(d => db.collection('questions').doc(d.questionCode));
  for (let i = 0; i < docRefs.length; i += 200) {
    const chunk = docRefs.slice(i, i + 200);
    const snaps = await db.getAll(...chunk);
    snaps.forEach(s => { if (s.exists) existingDocs.push({ id: s.id, data: s.data() }); });
  }
  fs.writeFileSync(snapFile, JSON.stringify({
    timestamp: new Date().toISOString(),
    reason: 'Pre-mutation snapshot before ingesting all 680 remaining MH SSC Class 10 Board Practice (Q1) questions',
    targetCount: docs.length,
    existingCount: existingDocs.length,
    existingDocs,
  }, null, 2));
  console.log(`Snapshot saved: ${snapFile} (existing overwrites: ${existingDocs.length})`);

  // Write in clean Firestore batches (<= 400 per batch)
  for (let i = 0; i < docs.length; i += 400) {
    const batch = db.batch();
    const chunk = docs.slice(i, i + 400);
    for (const d of chunk) {
      batch.set(db.collection('questions').doc(d.questionCode), d);
    }
    await batch.commit();
    console.log(`Committed batch ${Math.floor(i / 400) + 1}: ${chunk.length} docs`);
  }

  await db.collection('_systemBackups').add({
    file: path.basename(snapFile),
    reason: 'MH SSC Q1 Board Practice full ingest (remaining 31 chapters across SCIT1, SCIT2, MTH1, MTH2)',
    createdAt: admin.firestore.FieldValue.serverTimestamp(),
    counts: { totalAdded: docs.length, existingOverwritten: existingDocs.length, bySubject: countsBySubject },
  });

  console.log(`INGESTED_ALL_TOTAL=${docs.length}`, JSON.stringify(countsBySubject));
  process.exit(0);
})().catch(err => {
  console.error(err);
  process.exit(1);
});
