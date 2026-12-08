/**
 * One-time SSOT Migration: Merge `foundation` / `mock` vault questions into `practice` vault.
 * Creates a mandatory pre-mutation snapshot in `backups/snapshots/` and logs to `_systemBackups`.
 *
 * Usage: node scripts/migrate-foundation-to-practice.js
 */

const path = require('path');
const fs = require('fs');

// Load .env.local
const envPath = path.join(__dirname, '..', '.env.local');
if (fs.existsSync(envPath)) {
  const content = fs.readFileSync(envPath, 'utf8');
  content.split('\n').forEach((line) => {
    const trimmed = line.trim();
    if (trimmed && !trimmed.startsWith('#')) {
      const idx = trimmed.indexOf('=');
      if (idx !== -1) {
        const key = trimmed.slice(0, idx).trim();
        let val = trimmed.slice(idx + 1).trim();
        if (val.startsWith('"') && val.endsWith('"')) val = val.slice(1, -1);
        if (val.startsWith("'") && val.endsWith("'")) val = val.slice(1, -1);
        process.env[key] = val;
      }
    }
  });
}

const admin = require('firebase-admin');
const projectId = process.env.NEXT_PUBLIC_FIREBASE_PROJECT_ID || 'ai-yashcom';

if (!admin.apps.length) {
  const serviceAccount = process.env.FIREBASE_SERVICE_ACCOUNT_KEY;
  if (serviceAccount) {
    const credential = JSON.parse(
      serviceAccount.startsWith('{')
        ? serviceAccount
        : Buffer.from(serviceAccount, 'base64').toString('utf-8')
    );
    admin.initializeApp({ credential: admin.credential.cert(credential) });
  } else {
    admin.initializeApp({ projectId });
  }
}

const db = admin.firestore();

async function createPreMutationSnapshot(collections, reason) {
  const timestamp = new Date().toISOString().replace(/[:.]/g, '-');
  const snapDir = path.join(__dirname, '..', 'backups', 'snapshots', `foundation-merge_${timestamp}`);
  fs.mkdirSync(snapDir, { recursive: true });

  const counts = {};
  for (const col of collections) {
    const snap = await db.collection(col).get();
    counts[col] = snap.size;
    const docs = snap.docs.map((d) => ({ id: d.id, data: d.data() }));
    fs.writeFileSync(path.join(snapDir, `${col}.json`), JSON.stringify(docs, null, 2), 'utf8');
  }

  await db.collection('_systemBackups').add({
    reason,
    snapshotPath: snapDir,
    collections,
    counts,
    createdAt: new Date(),
  });

  console.log(`✅ Pre-mutation snapshot saved to ${snapDir}`, counts);
  return snapDir;
}

async function main() {
  console.log('🔍 Scanning questions for foundation/mock vault entries...');
  const [vaultSnap, catSnap] = await Promise.all([
    db.collection('questions').where('vault', 'in', ['foundation', 'mock', 'FOUNDATION', 'MOCK']).get(),
    db.collection('questions').where('examCategory', 'in', ['foundation', 'mock', 'FOUNDATION', 'MOCK']).get(),
  ]);

  const toMigrate = new Map();
  vaultSnap.docs.forEach((d) => toMigrate.set(d.id, d));
  catSnap.docs.forEach((d) => {
    const data = d.data();
    const v = String(data.vault || '').trim().toLowerCase();
    // Only migrate if not explicitly in exam vault
    if (v !== 'exam') {
      toMigrate.set(d.id, d);
    }
  });

  console.log(`Found ${toMigrate.size} question(s) to migrate into 'practice' vault.`);

  if (toMigrate.size === 0) {
    console.log('Nothing to migrate in questions collection.');
  } else {
    await createPreMutationSnapshot(['questions', 'syllabusStats'], 'Merge foundation/mock vault into practice vault');

    const docs = Array.from(toMigrate.values());
    let updated = 0;
    for (let i = 0; i < docs.length; i += 400) {
      const batch = db.batch();
      const chunk = docs.slice(i, i + 400);
      chunk.forEach((doc) => {
        batch.update(doc.ref, {
          vault: 'practice',
          examCategory: 'practice',
          migratedFromVault: doc.data().vault || doc.data().examCategory || 'foundation',
          updatedAt: new Date(),
        });
      });
      await batch.commit();
      updated += chunk.length;
      console.log(`  Migrated ${updated}/${docs.length} questions...`);
    }
  }

  // Mark syllabusStats stale so 2-vault counts recompute cleanly
  const statsSnap = await db.collection('syllabusStats').get();
  if (!statsSnap.empty) {
    for (let i = 0; i < statsSnap.docs.length; i += 400) {
      const batch = db.batch();
      statsSnap.docs.slice(i, i + 400).forEach((d) => {
        batch.update(d.ref, { questionsStale: true, updatedAt: Date.now() });
      });
      await batch.commit();
    }
    console.log(`✅ Marked ${statsSnap.size} syllabusStats docs stale for 2-vault recompute.`);
  }

  console.log('🎉 Migration complete!');
  process.exit(0);
}

main().catch((err) => {
  console.error('❌ Migration failed:', err);
  process.exit(1);
});
