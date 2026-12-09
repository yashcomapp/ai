/**
 * Snapshot-backed Global SSOT Question Bank Repair Script
 *
 * Fixes directly in Firestore `questions` collection:
 * 1. Backfills `assertion` and `reason` on all OAR questions missing them.
 * 2. Normalizes `class` to string ('8', '9', '10').
 * 3. Backfills missing `board`, `subject`, `chapterNumber`, `topicNumber`
 *    from `syllabusTopicIndex` / `topicCode`.
 *
 * Mandatory pre-mutation snapshot saved to `backups/snapshots/qb-ssot-repair_<ts>/`
 * and logged to `_systemBackups`.
 */
const fs = require('fs');
const path = require('path');
const admin = require('firebase-admin');

function loadEnvLocal() {
  const envPath = path.join(process.cwd(), '.env.local');
  if (!fs.existsSync(envPath)) return;
  const lines = fs.readFileSync(envPath, 'utf8').split(/\r?\n/);
  for (const line of lines) {
    const trimmed = line.trim();
    if (!trimmed || trimmed.startsWith('#')) continue;
    const eqIdx = trimmed.indexOf('=');
    if (eqIdx === -1) continue;
    const key = trimmed.slice(0, eqIdx).trim();
    let val = trimmed.slice(eqIdx + 1).trim();
    if ((val.startsWith('"') && val.endsWith('"')) || (val.startsWith("'") && val.endsWith("'"))) {
      val = val.slice(1, -1);
    }
    if (!process.env[key]) process.env[key] = val;
  }
}

loadEnvLocal();

const sa = process.env.FIREBASE_SERVICE_ACCOUNT_KEY || process.env.FIREBASE_SERVICE_ACCOUNT || process.env.FIREBASE_ADMIN_SDK_JSON;
if (!sa) throw new Error('No Firebase service account env var found');
if (!admin.apps.length) {
  admin.initializeApp({
    credential: admin.credential.cert(JSON.parse(sa.startsWith('{') ? sa : Buffer.from(sa, 'base64').toString('utf8'))),
  });
}
const db = admin.firestore();

const SUBJECT_CODE_FALLBACK = {
  MGP1: 'Ganit Prakash 1',
  CURI: 'Curiosity',
  MGM: 'Mathematics',
  SCIE: 'Science',
  MATH: 'Mathematics',
  SCI: 'Science',
  MTH1: 'Algebra',
  MTH2: 'Geometry',
  SCIT: 'Science & Technology',
  SCIT1: 'Science & Technology Part 1',
  SCIT2: 'Science & Technology Part 2',
};

function isAssertionReasonType(type) {
  const t = String(type || '').toUpperCase().trim();
  return t === 'OAR' || t === 'ASSERTION_REASON' || t === 'ASSERTION-REASON' || t === 'AR';
}

function extractOarParts(text) {
  let raw = String(text || '').trim();
  raw = raw
    .replace(/^(?:(?:Given\s+below\s+are\s+two\s+statements|Two\s+statements\s+are\s+given\s+below|Directions?:?\s*In\s+the\s+following\s+questions?)[^:\n]*[:\n]*)\s*/i, '')
    .trim();

  const reasonRegex = /(?:(?:\n|^|\s)\s*(?:[*_]{0,3}Reason\s*\((?:R)\)[*_]{0,3}|[*_]{0,3}Reason[*_]{0,3}\s*[:\-]|(?:\(R\)\s*[:\-]?)|(?:R\s*[:\-]|\bR\s*[:\-])))\s*[:\-]?\s*/i;
  let a = raw;
  let r = '';
  if (reasonRegex.test(raw)) {
    const parts = raw.split(reasonRegex);
    if (parts.length >= 2) {
      a = parts[0].trim();
      r = parts.slice(1).join(' ').trim();
    }
  }

  a = a
    .replace(/^<\s*(?:strong|b|p|span)[^>]*>/i, '')
    .replace(/^[*_]{1,3}\s*Assertion\s*(\([A-Za-z]\))?\s*[*_]{0,3}\s*[:\-]?\s*/i, '')
    .replace(/^Assertion\s*\((?:A)\)\s*[:\-]?\s*/i, '')
    .replace(/^Assertion\s*[:\-]?\s*/i, '')
    .replace(/^\(?A\)?\s*[:\-]\s*/i, '')
    .replace(/^\(A\)\s*/i, '')
    .replace(/^<\s*\/(?:strong|b|p|span)[^>]*>\s*/i, '')
    .replace(/^[*_]{1,3}\s*/, '')
    .replace(/[*_]{1,3}\s*$/, '')
    .trim();

  r = r
    .replace(/^<\s*(?:strong|b|p|span)[^>]*>/i, '')
    .replace(/^[*_]{1,3}\s*Reason\s*(\([A-Za-z]\))?\s*[*_]{0,3}\s*[:\-]?\s*/i, '')
    .replace(/^Reason\s*\((?:R)\)\s*[:\-]?\s*/i, '')
    .replace(/^Reason\s*[:\-]?\s*/i, '')
    .replace(/^\(?R\)?\s*[:\-]\s*/i, '')
    .replace(/^\(R\)\s*/i, '')
    .replace(/^<\s*\/(?:strong|b|p|span)[^>]*>\s*/i, '')
    .replace(/^[*_]{1,3}\s*/, '')
    .replace(/[*_]{1,3}\s*$/, '')
    .trim();

  return { assertion: a, reason: r };
}

async function run() {
  const dryRun = process.argv.includes('--dry-run');
  console.log(`Starting Global QB SSOT Repair (${dryRun ? 'DRY RUN' : 'LIVE'})...`);

  const indexSnap = await db.collection('syllabusTopicIndex').get();
  const topicIndex = new Map();
  indexSnap.forEach((doc) => topicIndex.set(doc.id, doc.data()));
  console.log(`Loaded ${topicIndex.size} syllabusTopicIndex entries.`);

  const updates = [];
  const snapshotDocs = {};
  const counts = {
    scanned: 0,
    oarFixed: 0,
    classFixed: 0,
    boardFixed: 0,
    subjectFixed: 0,
    chapterFixed: 0,
    topicNumFixed: 0,
    totalDocsToUpdate: 0,
  };

  let lastDoc = null;
  const PAGE = 2000;
  while (true) {
    let q = db.collection('questions').orderBy(admin.firestore.FieldPath.documentId()).limit(PAGE);
    if (lastDoc) q = q.startAfter(lastDoc);
    const snap = await q.get();
    if (snap.empty) break;

    for (const doc of snap.docs) {
      counts.scanned++;
      const d = doc.data();
      const patch = {};

      // 1. OAR assertion/reason backfill
      if (isAssertionReasonType(d.type)) {
        const hasA = Boolean(d.assertion && String(d.assertion).trim());
        const hasR = Boolean(d.reason && String(d.reason).trim());
        if (!hasA || !hasR) {
          const extracted = extractOarParts(d.text);
          if (!hasA && extracted.assertion) patch.assertion = extracted.assertion;
          if (!hasR && extracted.reason) patch.reason = extracted.reason;
          if (patch.assertion || patch.reason) counts.oarFixed++;
        }
      }

      // 2. Class string normalization
      if (d.class !== undefined && d.class !== null && typeof d.class !== 'string') {
        patch.class = String(d.class).trim();
        counts.classFixed++;
      }

      const tMeta = d.topicCode ? topicIndex.get(d.topicCode) : null;
      const tcParts = String(d.topicCode || '').split('-');

      // 3. Board backfill
      if (!d.board || String(d.board).trim() === '') {
        const bc = String(d.boardCode || tMeta?.boardCode || tcParts[0] || '').toUpperCase();
        const bName = tMeta?.board || (bc === 'CBSE' ? 'CBSE' : bc === 'MH' ? 'Maharashtra Board' : '');
        if (bName) {
          patch.board = bName;
          counts.boardFixed++;
        }
      }

      // 4. Subject backfill
      if (!d.subject || String(d.subject).trim() === '') {
        const sc = String(d.subjectCode || tMeta?.subjectCode || tcParts[2] || '').toUpperCase();
        const sName = tMeta?.subject || tMeta?.subjectName || SUBJECT_CODE_FALLBACK[sc] || sc;
        if (sName) {
          patch.subject = sName;
          counts.subjectFixed++;
        }
      }

      // 5. ChapterNumber backfill
      if (d.chapterNumber === undefined || d.chapterNumber === null || String(d.chapterNumber).trim() === '') {
        const ch = String(tMeta?.chapterNumber || tcParts[3] || '').trim();
        if (ch) {
          patch.chapterNumber = ch;
          counts.chapterFixed++;
        }
      }

      // 6. TopicNumber backfill
      if (d.topicNumber === undefined || d.topicNumber === null || String(d.topicNumber).trim() === '') {
        const tn = String(tMeta?.topicNumber || (tcParts.length >= 5 ? tcParts.slice(4).join('-') : '') || '').trim();
        if (tn) {
          patch.topicNumber = tn;
          counts.topicNumFixed++;
        }
      }

      if (Object.keys(patch).length > 0) {
        counts.totalDocsToUpdate++;
        updates.push({ ref: doc.ref, id: doc.id, patch });
        if (!dryRun) {
          snapshotDocs[doc.id] = d;
        }
      }
    }

    lastDoc = snap.docs[snap.docs.length - 1];
    if (counts.scanned % 20000 === 0) {
      console.log(`Scanned ${counts.scanned} docs...`);
    }
  }

  console.log('Scan summary:', JSON.stringify(counts, null, 2));

  if (dryRun || updates.length === 0) {
    console.log(dryRun ? 'Dry run complete. No Firestore writes performed.' : 'No updates needed.');
    return;
  }

  // Mandatory Pre-Mutation Snapshot
  const ts = new Date().toISOString().replace(/[:.]/g, '-');
  const snapDir = path.join(process.cwd(), 'backups', 'snapshots', `qb-ssot-repair_${ts}`);
  fs.mkdirSync(snapDir, { recursive: true });
  const snapFile = path.join(snapDir, 'questions_before_repair.json');
  fs.writeFileSync(snapFile, JSON.stringify(snapshotDocs));
  console.log(`Saved pre-mutation snapshot (${Object.keys(snapshotDocs).length} docs) to ${snapFile}`);

  await db.collection('_systemBackups').add({
    reason: 'Global QB SSOT Repair (OAR assertion/reason + class string + board/subject/chapterNumber/topicNumber backfill)',
    timestamp: admin.firestore.FieldValue.serverTimestamp(),
    snapshotPath: snapDir,
    collections: { questions: Object.keys(snapshotDocs).length },
    counts,
  });

  // Apply batched updates
  const BATCH_SIZE = 400;
  let committed = 0;
  for (let i = 0; i < updates.length; i += BATCH_SIZE) {
    const chunk = updates.slice(i, i + BATCH_SIZE);
    const batch = db.batch();
    for (const u of chunk) {
      batch.update(u.ref, u.patch);
    }
    await batch.commit();
    committed += chunk.length;
    if (committed % 4000 === 0 || committed === updates.length) {
      console.log(`Committed ${committed} / ${updates.length} updates...`);
    }
  }

  console.log('Global QB SSOT Repair completed successfully!');
}

run().catch((e) => {
  console.error(e);
  process.exit(1);
});
