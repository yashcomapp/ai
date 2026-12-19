// scripts/syllabus-mirror.js
// Zero-read local Syllabus mirror to pair with backups/questions_mirror.ndjson.
//
// Commands:
//   node scripts/syllabus-mirror.js sync    Pull syllabus + config/boardCodes + config/subjectCodes from Firestore (~18 reads)
//   node scripts/syllabus-mirror.js stats   Print local syllabus mirror stats (0 Firestore reads)

const fs = require('fs');
const path = require('path');
const dns = require('dns');
dns.setDefaultResultOrder('ipv4first');

const BACKUPS_DIR = path.resolve(process.cwd(), 'backups');
const MIRROR_PATH = path.join(BACKUPS_DIR, 'syllabus_mirror.json');
const META_PATH = path.join(BACKUPS_DIR, 'syllabus_mirror_meta.json');

function loadMeta() {
  if (!fs.existsSync(META_PATH)) return null;
  return JSON.parse(fs.readFileSync(META_PATH, 'utf8'));
}

function saveMeta(meta) {
  fs.mkdirSync(BACKUPS_DIR, { recursive: true });
  fs.writeFileSync(META_PATH, JSON.stringify(meta, null, 2));
}

function serializeValue(v) {
  if (v && typeof v === 'object' && typeof v.toDate === 'function') {
    return v.toDate().toISOString();
  }
  if (Array.isArray(v)) return v.map(serializeValue);
  if (v && typeof v === 'object') {
    const out = {};
    for (const [k, val] of Object.entries(v)) {
      out[k] = serializeValue(val);
    }
    return out;
  }
  return v;
}

function countLeafTopics(docs, boardCodes, subjectCodes) {
  let leafCount = 0;
  let subjectCount = 0;
  const bySubject = {};

  for (const { data } of docs) {
    const board = data.board || '';
    const classNum = String(data.class || '');
    const subjectName = data.subject || '';
    if (!board || !classNum || !subjectName) continue;

    const boardCode = data.boardCode || boardCodes[board] || (board.toUpperCase().includes('CBSE') ? 'CBSE' : 'MH');
    const subjectCode = data.subjectCode || subjectCodes[subjectName] || subjectName.substring(0, 4).toUpperCase();
    const key = `${boardCode}-${classNum}-${subjectCode}`;
    let subLeafCount = 0;

    const chapters = Array.isArray(data.chapters) ? data.chapters : [];
    for (const ch of chapters) {
      const chNum = ch.number || ch.chapterNumber;
      if (!chNum) continue;
      const topics = Array.isArray(ch.topics) ? ch.topics : [];
      for (const t of topics) {
        const tNum = t.number || t.topicNumber;
        if (!tNum) continue;
        const subs = Array.isArray(t.subtopics) ? t.subtopics : [];
        if (subs.length > 0) {
          for (const sub of subs) {
            if (sub.number || sub.subtopicNumber || sub.topicNumber) subLeafCount++;
          }
        } else {
          subLeafCount++;
        }
      }
    }

    subjectCount++;
    leafCount += subLeafCount;
    bySubject[key] = (bySubject[key] || 0) + subLeafCount;
  }

  return { subjectCount, leafCount, bySubject };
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
          if ((v.startsWith('"') && v.endsWith('"')) || (v.startsWith("'") && v.endsWith("'"))) {
            v = v.slice(1, -1);
          }
          process.env[trimmed.slice(0, idx).trim()] = v;
        }
      }
    });
  }

  const sa = process.env.FIREBASE_SERVICE_ACCOUNT_KEY;
  if (!sa) {
    console.error('FIREBASE_SERVICE_ACCOUNT_KEY not found in .env.local');
    process.exit(1);
  }
  if (!admin.apps.length) {
    const cred = JSON.parse(sa.startsWith('{') ? sa : Buffer.from(sa, 'base64').toString('utf-8'));
    admin.initializeApp({
      credential: admin.credential.cert(cred),
      projectId: process.env.NEXT_PUBLIC_FIREBASE_PROJECT_ID || 'ai-yashcom',
    });
  }
  return admin.firestore();
}

async function syncMirror() {
  const db = initFirebase();
  console.log('Syncing syllabus mirror from Firestore...');

  const [syllabusSnap, boardCodesSnap, subjectCodesSnap] = await Promise.all([
    db.collection('syllabus').get(),
    db.collection('config').doc('boardCodes').get(),
    db.collection('config').doc('subjectCodes').get(),
  ]);

  const boardCodes = boardCodesSnap.exists ? serializeValue(boardCodesSnap.data()) : {};
  const subjectCodes = subjectCodesSnap.exists ? serializeValue(subjectCodesSnap.data()) : {};
  const docs = syllabusSnap.docs.map((doc) => ({
    id: doc.id,
    data: serializeValue(doc.data() || {}),
  }));

  const stats = countLeafTopics(docs, boardCodes, subjectCodes);
  const now = new Date().toISOString();

  fs.mkdirSync(BACKUPS_DIR, { recursive: true });
  fs.writeFileSync(
    MIRROR_PATH,
    JSON.stringify({ syncedAt: now, boardCodes, subjectCodes, docs }, null, 2)
  );
  saveMeta({
    docCount: docs.length,
    subjectCount: stats.subjectCount,
    leafTopicCount: stats.leafCount,
    lastSyncedAt: now,
    updatedAt: now,
  });

  console.log(`Synced ${docs.length} syllabus docs (${stats.leafCount} leaf topics) -> ${MIRROR_PATH}`);
  console.log(`Firestore reads used: ${docs.length + 2}`);
}

function showStats() {
  if (!fs.existsSync(MIRROR_PATH)) {
    console.error(`Syllabus mirror not found at ${MIRROR_PATH}. Run: node scripts/syllabus-mirror.js sync`);
    process.exit(1);
  }
  const meta = loadMeta();
  const mirror = JSON.parse(fs.readFileSync(MIRROR_PATH, 'utf8'));
  const stats = countLeafTopics(mirror.docs || [], mirror.boardCodes || {}, mirror.subjectCodes || {});

  console.log('=== LOCAL SYLLABUS MIRROR STATS (0 Firestore reads) ===');
  console.log(`File:           ${MIRROR_PATH}`);
  console.log(`Last synced:    ${meta?.lastSyncedAt || mirror.syncedAt || 'unknown'}`);
  console.log(`Syllabus docs:  ${(mirror.docs || []).length}`);
  console.log(`Leaf topics:    ${stats.leafCount}`);
  console.log('\nLeaf topics by subject:');
  for (const [k, c] of Object.entries(stats.bySubject).sort()) {
    console.log(`  ${k.padEnd(14)} ${c}`);
  }
}

(async () => {
  const cmd = process.argv[2] || 'stats';
  if (cmd === 'sync') {
    await syncMirror();
  } else if (cmd === 'stats') {
    showStats();
  } else {
    console.error(`Unknown command: ${cmd}. Use "sync" or "stats".`);
    process.exit(1);
  }
  process.exit(0);
})().catch((err) => {
  console.error(err);
  process.exit(1);
});
