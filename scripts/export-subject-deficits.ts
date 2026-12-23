import fs from 'fs';
import path from 'path';

for (const envName of ['.env.local', '.env']) {
  const envPath = path.resolve(process.cwd(), envName);
  if (fs.existsSync(envPath)) {
    if (typeof (process as any).loadEnvFile === 'function') {
      (process as any).loadEnvFile(envPath);
    } else {
      for (const line of fs.readFileSync(envPath, 'utf8').split(/\r?\n/)) {
        const trimmed = line.trim();
        if (!trimmed || trimmed.startsWith('#')) continue;
        const idx = trimmed.indexOf('=');
        if (idx <= 0) continue;
        const key = trimmed.slice(0, idx).trim();
        let val = trimmed.slice(idx + 1).trim();
        if ((val.startsWith('"') && val.endsWith('"')) || (val.startsWith("'") && val.endsWith("'"))) {
          val = val.slice(1, -1);
        }
        if (process.env[key] === undefined) process.env[key] = val;
      }
    }
  }
}

async function main() {
  const prefix = (process.argv[2] || '').trim();
  if (!prefix) {
    console.error('Usage: npx tsx scripts/export-subject-deficits.ts <SUBJECT_PREFIX> (e.g. CBSE-9-MGM)');
    process.exit(1);
  }

  const { adminDb } = await import('../src/lib/firebase/admin');
  const admin = await import('firebase-admin');
  const { isQuestionInVault, toCanonicalQuestionType } = await import('../src/lib/questionTypes');

  const startKey = `${prefix}-`;
  const endKey = `${prefix}-\uf8ff`;

  const [topicsSnap, questionsSnap] = await Promise.all([
    adminDb.collection('syllabusTopicIndex')
      .where(admin.firestore.FieldPath.documentId(), '>=', startKey)
      .where(admin.firestore.FieldPath.documentId(), '<=', endKey)
      .get(),
    adminDb.collection('questions')
      .where('topicCode', '>=', startKey)
      .where('topicCode', '<=', endKey)
      .select('topicCode', 'vault', 'examCategory', 'type', 'difficulty', 'bloomLevel', 'text', 'assertion')
      .get()
  ]);

  const byTopic = new Map<string, { exam: number; practice: number; types: Record<string, number>; stems: string[] }>();

  for (const doc of questionsSnap.docs) {
    const q = doc.data();
    const tCode = String(q.topicCode || '').trim();
    if (!tCode) continue;
    if (!byTopic.has(tCode)) {
      byTopic.set(tCode, { exam: 0, practice: 0, types: {}, stems: [] });
    }
    const entry = byTopic.get(tCode)!;
    const isPractice = isQuestionInVault(q, 'practice');
    if (isPractice) entry.practice++;
    else entry.exam++;

    const canonType = toCanonicalQuestionType(q.type || 'OSC');
    entry.types[canonType] = (entry.types[canonType] || 0) + 1;

    const rawStem = String(q.text || q.assertion || '').replace(/\s+/g, ' ').trim();
    if (rawStem) entry.stems.push(rawStem.slice(0, 95));
  }

  const deficits: any[] = [];
  for (const doc of topicsSnap.docs) {
    const d = doc.data();
    if (d.hasSubtopics === true) continue;

    const topicCode = doc.id;
    const stats = byTopic.get(topicCode) || { exam: 0, practice: 0, types: {}, stems: [] };
    const examDeficit = Math.max(0, 35 - stats.exam);
    const practiceDeficit = Math.max(0, 30 - stats.practice);

    if (examDeficit > 0 || practiceDeficit > 0) {
      deficits.push({
        topicCode,
        subject: d.subjectName || d.subject || 'Mathematics',
        chapterNumber: d.chapterNumber ?? '',
        chapterName: d.chapterName || d.chapterTitle || d.chapter || '',
        topicName: d.topicName || d.title || d.name || topicCode,
        examCount: stats.exam,
        practiceCount: stats.practice,
        examDeficit,
        practiceDeficit,
        existingTypeCounts: stats.types,
        existingStems: stats.stems
      });
    }
  }

  deficits.sort((a, b) => a.topicCode.localeCompare(b.topicCode, undefined, { numeric: true }));

  const totalExamDeficit = deficits.reduce((s, x) => s + x.examDeficit, 0);
  const totalPracticeDeficit = deficits.reduce((s, x) => s + x.practiceDeficit, 0);

  const outDir = path.resolve(process.cwd(), 'audit_reads');
  fs.mkdirSync(outDir, { recursive: true });
  const outPath = path.join(outDir, `${prefix}_deficits.json`);
  fs.writeFileSync(outPath, JSON.stringify({
    subjectPrefix: prefix,
    topicsNeedingPopulation: deficits.length,
    totalExamDeficit,
    totalPracticeDeficit,
    topics: deficits
  }, null, 2), 'utf8');

  console.log(`Exported ${deficits.length} topics (${totalExamDeficit} exam, ${totalPracticeDeficit} practice) -> ${outPath}`);
}

main().catch(err => {
  console.error(err);
  process.exit(1);
});
