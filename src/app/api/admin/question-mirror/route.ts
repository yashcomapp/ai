import { NextRequest, NextResponse } from 'next/server';
import { verifyRole } from '@/lib/auth';
import { adminDb } from '@/lib/firebase/admin';
import * as admin from 'firebase-admin';
import fs from 'fs';
import path from 'path';

export const dynamic = 'force-dynamic';

const BACKUPS_DIR = path.resolve(process.cwd(), 'backups');
const SNAPSHOTS_DIR = path.join(BACKUPS_DIR, 'snapshots');
const MIRROR_PATH = path.join(BACKUPS_DIR, 'questions_mirror.ndjson');
const META_PATH = path.join(BACKUPS_DIR, 'questions_mirror_meta.json');

interface MirrorMeta {
  count: number;
  lastSyncedAt: string;
  seededFrom: string;
  updatedAt: string;
}

function loadMeta(): MirrorMeta | null {
  if (!fs.existsSync(META_PATH)) return null;
  try {
    return JSON.parse(fs.readFileSync(META_PATH, 'utf8'));
  } catch {
    return null;
  }
}

function saveMeta(meta: MirrorMeta) {
  fs.mkdirSync(BACKUPS_DIR, { recursive: true });
  fs.writeFileSync(META_PATH, JSON.stringify(meta, null, 2));
}

function loadMirrorMap(): Map<string, any> {
  const map = new Map<string, any>();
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

function saveMirrorMap(map: Map<string, any>) {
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

function serializeDoc(doc: FirebaseFirestore.DocumentSnapshot): Record<string, any> {
  const data = doc.data() || {};
  const out: Record<string, any> = {};
  for (const [k, v] of Object.entries(data)) {
    if (v && typeof (v as any).toDate === 'function') {
      out[k] = (v as any).toDate().toISOString();
    } else {
      out[k] = v;
    }
  }
  return out;
}

function findLatestSnapshot() {
  if (!fs.existsSync(SNAPSHOTS_DIR)) return null;
  const dirs = fs.readdirSync(SNAPSHOTS_DIR)
    .map((name) => {
      const qFile = path.join(SNAPSHOTS_DIR, name, 'questions.json');
      if (!fs.existsSync(qFile)) return null;
      const stat = fs.statSync(qFile);
      return { name, qFile, mtimeMs: stat.mtimeMs };
    })
    .filter(Boolean) as Array<{ name: string; qFile: string; mtimeMs: number }>;

  dirs.sort((a, b) => b.mtimeMs - a.mtimeMs);
  return dirs[0] || null;
}

async function runIncrementalSync(): Promise<{ syncedCount: number; meta: MirrorMeta }> {
  const meta = loadMeta();
  if (!meta || !fs.existsSync(MIRROR_PATH)) {
    throw new Error('Mirror not initialized. Click "Seed from Latest Snapshot" first.');
  }

  const sinceIso = meta.lastSyncedAt;
  const sinceDate = new Date(sinceIso);
  const sinceTs = admin.firestore.Timestamp.fromDate(sinceDate);

  const [updTsSnap, updIsoSnap, creTsSnap, creIsoSnap] = await Promise.all([
    adminDb.collection('questions').where('updatedAt', '>', sinceTs).get().catch(() => ({ docs: [] as any[] })),
    adminDb.collection('questions').where('updatedAt', '>', sinceIso).get().catch(() => ({ docs: [] as any[] })),
    adminDb.collection('questions').where('createdAt', '>', sinceTs).get().catch(() => ({ docs: [] as any[] })),
    adminDb.collection('questions').where('createdAt', '>', sinceIso).get().catch(() => ({ docs: [] as any[] })),
  ]);

  const changedMap = new Map<string, any>();
  for (const snap of [updTsSnap, updIsoSnap, creTsSnap, creIsoSnap]) {
    for (const doc of snap.docs) {
      changedMap.set(doc.id, serializeDoc(doc));
    }
  }

  const nowIso = new Date().toISOString();
  if (changedMap.size === 0) {
    const nextMeta: MirrorMeta = { ...meta, lastSyncedAt: nowIso, updatedAt: nowIso };
    saveMeta(nextMeta);
    return { syncedCount: 0, meta: nextMeta };
  }

  const map = loadMirrorMap();
  for (const [id, data] of changedMap.entries()) {
    map.set(id, data);
  }
  saveMirrorMap(map);

  const nextMeta: MirrorMeta = {
    ...meta,
    count: map.size,
    lastSyncedAt: nowIso,
    updatedAt: nowIso,
  };
  saveMeta(nextMeta);
  return { syncedCount: changedMap.size, meta: nextMeta };
}

function getStatusPayload(syncedCount?: number) {
  const hasSnapshot = Boolean(findLatestSnapshot());
  const meta = loadMeta();
  const hasMirror = Boolean(meta && fs.existsSync(MIRROR_PATH));

  if (!hasMirror) {
    return {
      available: hasSnapshot,
      initialized: false,
      hasSnapshot,
      message: hasSnapshot
        ? 'Local snapshot found. Click "Seed from Latest Snapshot" to initialize the 0-read mirror.'
        : 'Local mirror file (backups/questions_mirror.ndjson) is only available on your local workstation (not on Cloud Run). Use CLI: node scripts/questions-mirror.js sync',
    };
  }

  const sizeMb = Number((fs.statSync(MIRROR_PATH).size / (1024 * 1024)).toFixed(1));
  return {
    available: true,
    initialized: true,
    hasSnapshot,
    count: meta!.count,
    sizeMb,
    lastSyncedAt: meta!.lastSyncedAt,
    seededFrom: meta!.seededFrom,
    updatedAt: meta!.updatedAt,
    ...(syncedCount !== undefined ? { syncedCount } : {}),
  };
}

export async function GET(req: NextRequest) {
  try {
    const adminUser = await verifyRole(req, 'admin');
    if (!adminUser) {
      return NextResponse.json({ message: 'Unauthorized. Admin role required.' }, { status: 403 });
    }

    const autoSync = req.nextUrl.searchParams.get('autoSync') === '1';
    const meta = loadMeta();
    let syncedCount: number | undefined;

    if (autoSync && meta && fs.existsSync(MIRROR_PATH)) {
      const ageMs = Date.now() - new Date(meta.lastSyncedAt).getTime();
      if (ageMs > 60 * 1000) {
        const res = await runIncrementalSync();
        syncedCount = res.syncedCount;
      }
    }

    return NextResponse.json(getStatusPayload(syncedCount));
  } catch (err: any) {
    console.error('GET /api/admin/question-mirror error:', err);
    return NextResponse.json({ message: err?.message || 'Failed to read question mirror.' }, { status: 500 });
  }
}

export async function POST(req: NextRequest) {
  try {
    const adminUser = await verifyRole(req, 'admin');
    if (!adminUser) {
      return NextResponse.json({ message: 'Unauthorized. Admin role required.' }, { status: 403 });
    }

    const body = await req.json().catch(() => ({}));
    const action = String(body?.action || 'sync');

    if (action === 'init') {
      const latest = findLatestSnapshot();
      if (!latest) {
        return NextResponse.json({ message: 'No local snapshot found in backups/snapshots/.' }, { status: 404 });
      }
      const raw = JSON.parse(fs.readFileSync(latest.qFile, 'utf8'));
      const map = new Map<string, any>();
      for (const entry of raw) {
        if (entry && entry.id) map.set(entry.id, entry.data || {});
      }
      saveMirrorMap(map);
      const lastSyncedAt = new Date(latest.mtimeMs).toISOString();
      saveMeta({
        count: map.size,
        lastSyncedAt,
        seededFrom: latest.name,
        updatedAt: new Date().toISOString(),
      });
      return NextResponse.json({ ...getStatusPayload(0), message: `Seeded ${map.size} questions from ${latest.name} (0 Firestore reads).` });
    }

    if (action === 'sync') {
      const { syncedCount } = await runIncrementalSync();
      return NextResponse.json({
        ...getStatusPayload(syncedCount),
        message: syncedCount === 0
          ? 'Mirror already up to date (0 changed questions).'
          : `Synced ${syncedCount} updated/new question(s) incrementally.`,
      });
    }

    if (action === 'audit') {
      const meta = loadMeta();
      if (!meta || !fs.existsSync(MIRROR_PATH)) {
        return NextResponse.json({ message: 'Mirror not initialized.' }, { status: 400 });
      }
      // Auto-sync first if > 60s old
      let syncedCount = 0;
      const ageMs = Date.now() - new Date(meta.lastSyncedAt).getTime();
      if (ageMs > 60 * 1000) {
        const res = await runIncrementalSync();
        syncedCount = res.syncedCount;
      }

      const map = loadMirrorMap();
      let missingSolution = 0;
      let invalidOar = 0;
      let missingOptions = 0;
      let missingTopicCode = 0;
      const samples: Array<{ id: string; issue: string }> = [];

      const pushSample = (id: string, issue: string) => {
        if (samples.length < 25) samples.push({ id, issue });
      };

      for (const [id, q] of map.entries()) {
        const type = String(q.type || '').toUpperCase();
        if (!q.topicCode) {
          missingTopicCode++;
          pushSample(id, 'Missing topicCode');
        }
        if (!q.solution && !q.explanation && (!Array.isArray(q.answerLines) || q.answerLines.length === 0)) {
          missingSolution++;
          pushSample(id, 'Missing solution/explanation');
        }
        if (['OSC', 'OMC', 'OTF'].includes(type)) {
          if (!Array.isArray(q.options) || q.options.length < 2) {
            missingOptions++;
            pushSample(id, `${type} has < 2 options`);
          }
        }
        if (type === 'OAR') {
          const ans = String(q.correctAnswer || '').trim().toUpperCase();
          if (!['A', 'B', 'C', 'D'].includes(ans)) {
            invalidOar++;
            pushSample(id, `Invalid OAR correctAnswer: "${q.correctAnswer || ''}"`);
          }
        }
      }

      return NextResponse.json({
        ...getStatusPayload(syncedCount),
        audit: {
          totalScanned: map.size,
          firestoreReadsUsed: syncedCount,
          missingSolution,
          invalidOar,
          missingOptions,
          missingTopicCode,
          samples,
        },
      });
    }

    return NextResponse.json({ message: 'Unknown action.' }, { status: 400 });
  } catch (err: any) {
    console.error('POST /api/admin/question-mirror error:', err);
    return NextResponse.json({ message: err?.message || 'Action failed.' }, { status: 500 });
  }
}
