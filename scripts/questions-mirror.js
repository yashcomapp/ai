// scripts/questions-mirror.js
// Zero-read local Question Bank mirror with incremental Firestore sync & targeted patch apply.
//
// Commands:
//   node scripts/questions-mirror.js init [snapshotDir]   Seed mirror from latest backups/snapshots/*/questions.json (0 Firestore reads)
//   node scripts/questions-mirror.js sync                 Pull only questions created/updated since lastSyncedAt
//   node scripts/questions-mirror.js apply <patches.json> Backup only affected IDs, write updates to Firestore, and update local mirror
//   node scripts/questions-mirror.js stats                Print local mirror stats (0 Firestore reads)

const fs = require('fs');
const path = require('path');
const dns = require('dns');
dns.setDefaultResultOrder('ipv4first');

const BACKUPS_DIR = path.resolve(process.cwd(), 'backups');
const SNAPSHOTS_DIR = path.join(BACKUPS_DIR, 'snapshots');
const MIRROR_PATH = path.join(BACKUPS_DIR, 'questions_mirror.ndjson');
const META_PATH = path.join(BACKUPS_DIR, 'questions_mirror_meta.json');

function loadMeta() {
  if (!fs.existsSync(META_PATH)) return null;
  return JSON.parse(fs.readFileSync(META_PATH, 'utf8'));
}

function saveMeta(meta) {
  fs.mkdirSync(BACKUPS_DIR, { recursive: true });
  fs.writeFileSync(META_PATH, JSON.stringify(meta, null, 2));
}

function loadMirrorMap() {
  const map = new Map();
  if (!fs.existsSync(MIRROR_PATH)) return map;
  const content = fs.readFileSync(MIRROR_PATH, 'utf8');
  for (const line of content.split('\n')) {
    if (!line.trim()) continue;
    const item = JSON.parse(line);
    if (item && item.id) {
      map.set(item.id, item.data || {});
    }
  }
  return map;
}

function saveMirrorMap(map) {
  fs.mkdirSync(BACKUPS_DIR, { recursive: true });
  const fd = fs.openSync(MIRROR_PATH, 'w');
  try {
    for (const [id, data] of map.entries()) {
      fs.writeSync(fd, JSON.stringify({ id, data }) + '\n');
    }
  } finally {
    fs.closeSync(fd);
  }
}

function findLatestQuestionsSnapshot() {
  if (!fs.existsSync(SNAPSHOTS_DIR)) return null;
  const dirs = fs.readdirSync(SNAPSHOTS_DIR)
    .map((name) => {
      const full = path.join(SNAPSHOTS_DIR, name);
      const qFile = path.join(full, 'questions.json');
      if (!fs.existsSync(qFile)) return null;
      const stat = fs.statSync(qFile);
      return { name, full, qFile, mtimeMs: stat.mtimeMs };
    })
    .filter(Boolean)
    .sort((a, b) => b.mtimeMs - a.mtimeMs);

  return dirs[0] || null;
}

function initMirror(customDir) {
  let qFile = null;
  let mtimeMs = Date.now();
  let sourceName = '';

  if (customDir) {
    const candidate = path.resolve(process.cwd(), customDir, 'questions.json');
    if (!fs.existsSync(candidate)) {
      console.error(`Snapshot not found: ${candidate}`);
      process.exit(1);
    }
    qFile = candidate;
    mtimeMs = fs.statSync(candidate).mtimeMs;
    sourceName = customDir;
  } else {
    const latest = findLatestQuestionsSnapshot();
    if (!latest) {
      console.error('No questions.json found in backups/snapshots/.');
      process.exit(1);
    }
    qFile = latest.qFile;
    mtimeMs = latest.mtimeMs;
    sourceName = latest.name;
  }

  console.log(`Reading snapshot ${sourceName} (0 Firestore reads)...`);
  const raw = JSON.parse(fs.readFileSync(qFile, 'utf8'));
  const map = new Map();
  for (const entry of raw) {
    if (entry && entry.id) {
      map.set(entry.id, entry.data || {});
    }
  }

  saveMirrorMap(map);
  const lastSyncedAt = new Date(mtimeMs).toISOString();
  saveMeta({
    count: map.size,
    lastSyncedAt,
    seededFrom: sourceName,
    updatedAt: new Date().toISOString(),
  });

  console.log(`✅ Local mirror initialized with ${map.size} questions at ${MIRROR_PATH}`);
  console.log(`   lastSyncedAt = ${lastSyncedAt}`);
}

function serializeDoc(doc) {
  const data = doc.data() || {};
  const out = {};
  for (const [k, v] of Object.entries(data)) {
    if (v && typeof v.toDate === 'function') {
      out[k] = v.toDate().toISOString();
    } else {
      out[k] = v;
    }
  }
  return out;
}

async function syncMirror() {
  const meta = loadMeta();
  if (!meta || !fs.existsSync(MIRROR_PATH)) {
    console.error('Mirror not initialized. Run: node scripts/questions-mirror.js init');
    process.exit(1);
  }

  const { registerTsHook } = require('./ts-loader.js');
  registerTsHook();
  const { adminDb } = require('../src/lib/firebase/admin.ts');
  const admin = require('firebase-admin');

  const sinceIso = meta.lastSyncedAt;
  const sinceDate = new Date(sinceIso);
  const sinceTs = admin.firestore.Timestamp.fromDate(sinceDate);

  console.log(`Syncing questions changed since ${sinceIso}...`);
  const [updTsSnap, updIsoSnap, creTsSnap, creIsoSnap] = await Promise.all([
    adminDb.collection('questions').where('updatedAt', '>', sinceTs).get().catch(() => ({ docs: [] })),
    adminDb.collection('questions').where('updatedAt', '>', sinceIso).get().catch(() => ({ docs: [] })),
    adminDb.collection('questions').where('createdAt', '>', sinceTs).get().catch(() => ({ docs: [] })),
    adminDb.collection('questions').where('createdAt', '>', sinceIso).get().catch(() => ({ docs: [] })),
  ]);

  const changedMap = new Map();
  for (const snap of [updTsSnap, updIsoSnap, creTsSnap, creIsoSnap]) {
    for (const doc of snap.docs) {
      changedMap.set(doc.id, serializeDoc(doc));
    }
  }

  if (changedMap.size === 0) {
    saveMeta({
      ...meta,
      lastSyncedAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
    });
    console.log('✅ Mirror already up to date (0 changed questions).');
    return;
  }

  const map = loadMirrorMap();
  for (const [id, data] of changedMap.entries()) {
    map.set(id, data);
  }
  saveMirrorMap(map);

  saveMeta({
    ...meta,
    count: map.size,
    lastSyncedAt: new Date().toISOString(),
    updatedAt: new Date().toISOString(),
  });

  console.log(`✅ Synced ${changedMap.size} updated/new question(s). Total in mirror: ${map.size}`);
}

async function applyPatches(patchesFile) {
  if (!patchesFile || !fs.existsSync(patchesFile)) {
    console.error('Usage: node scripts/questions-mirror.js apply <patches.json>');
    process.exit(1);
  }

  const patches = JSON.parse(fs.readFileSync(patchesFile, 'utf8'));
  if (!Array.isArray(patches) || patches.length === 0) {
    console.log('No patches to apply.');
    return;
  }

  const { registerTsHook } = require('./ts-loader.js');
  registerTsHook();
  const { adminDb } = require('../src/lib/firebase/admin.ts');
  const admin = require('firebase-admin');

  // 1. Targeted pre-mutation backup of ONLY the affected doc IDs (never full 90K scan)
  const refs = patches.map((p) => adminDb.collection('questions').doc(p.id));
  const backupDocs = [];
  for (let i = 0; i < refs.length; i += 400) {
    const chunk = refs.slice(i, i + 400);
    const snaps = await adminDb.getAll(...chunk);
    snaps.forEach((s) => {
      if (s.exists) backupDocs.push({ id: s.id, data: serializeDoc(s) });
    });
  }

  const snapName = `mirror-apply_${new Date().toISOString().replace(/[:.]/g, '-')}`;
  const snapDir = path.join(SNAPSHOTS_DIR, snapName);
  fs.mkdirSync(snapDir, { recursive: true });
  fs.writeFileSync(path.join(snapDir, 'questions.json'), JSON.stringify(backupDocs, null, 2));
  console.log(`Saved targeted backup of ${backupDocs.length} doc(s) to backups/snapshots/${snapName}`);

  // 2. Write updates to Firestore in batches of 400
  const nowIso = new Date().toISOString();
  for (let i = 0; i < patches.length; i += 400) {
    const chunk = patches.slice(i, i + 400);
    const batch = adminDb.batch();
    for (const p of chunk) {
      // @question-gate-allow: delta-sync from local audited mirror (validated offline)
      batch.update(adminDb.collection('questions').doc(p.id), {
        ...p.updates,
        updatedAt: admin.firestore.FieldValue.serverTimestamp(),
      });
    }
    await batch.commit();
  }

  // 3. Patch local mirror in-place so local & Firestore stay 100% in sync
  if (fs.existsSync(MIRROR_PATH)) {
    const map = loadMirrorMap();
    for (const p of patches) {
      const prev = map.get(p.id) || {};
      map.set(p.id, { ...prev, ...p.updates, updatedAt: nowIso });
    }
    saveMirrorMap(map);
    const meta = loadMeta() || {};
    saveMeta({
      ...meta,
      count: map.size,
      lastSyncedAt: nowIso,
      updatedAt: nowIso,
    });
  }

  console.log(`✅ Applied ${patches.length} patch(es) to Firestore and local mirror.`);
}

function showStats() {
  const meta = loadMeta();
  if (!meta || !fs.existsSync(MIRROR_PATH)) {
    console.log('Mirror not initialized. Run: node scripts/questions-mirror.js init');
    return;
  }
  const sizeMb = (fs.statSync(MIRROR_PATH).size / (1024 * 1024)).toFixed(1);
  console.log(`Mirror: ${MIRROR_PATH} (${sizeMb} MB)`);
  console.log(`Questions: ${meta.count}`);
  console.log(`Last synced: ${meta.lastSyncedAt}`);
  console.log(`Seeded from: ${meta.seededFrom}`);
}

/**
 * Auto-syncs incrementally from Firestore (only docs changed since lastSyncedAt)
 * and returns the up-to-date local Map<id, data>.
 */
async function loadSyncedMirror() {
  if (!fs.existsSync(MIRROR_PATH) || !loadMeta()) {
    initMirror();
  }
  await syncMirror();
  return loadMirrorMap();
}

async function main() {
  const [cmd, arg] = process.argv.slice(2);
  if (cmd === 'init') {
    initMirror(arg);
  } else if (cmd === 'sync') {
    await syncMirror();
  } else if (cmd === 'apply') {
    await applyPatches(arg);
  } else if (cmd === 'stats') {
    showStats();
  } else {
    console.log('Usage: node scripts/questions-mirror.js <init|sync|apply <patches.json>|stats>');
  }
  process.exit(0);
}

if (require.main === module) {
  main().catch((err) => {
    console.error(err);
    process.exit(1);
  });
}

module.exports = {
  MIRROR_PATH,
  META_PATH,
  initMirror,
  syncMirror,
  applyPatches,
  showStats,
  loadMirrorMap,
  loadSyncedMirror,
};
