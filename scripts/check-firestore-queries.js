// scripts/check-firestore-queries.js
// Static guard that flags unbounded Firestore collection scans on high-volume collections
// (`questions`, `parentReviews`, `studentTopicMastery`) across `src/`.
// Wired into `npm run build` so no unbounded scan can be introduced in future commits.

const fs = require('fs');
const path = require('path');

const SRC_DIR = path.resolve(process.cwd(), 'src');
const HIGH_VOLUME_COLLECTIONS = ['questions', 'parentReviews', 'studentTopicMastery'];

// Explicitly allowlisted admin maintenance, one-time backfill, or rare recompute files
const ALLOWLIST_PATTERNS = [
  /src[\\/]app[\\/]api[\\/]admin[\\/]cleanup[\\/]route\.ts/, // Explicit admin maintenance endpoint
  /src[\\/]app[\\/]api[\\/]admin[\\/]students[\\/]route\.ts/, // Student deletion cascade
  /src[\\/]app[\\/]api[\\/]admin[\\/]questions[\\/]handlers[\\/]auditConsistency\.ts/, // Admin consistency audit
  /src[\\/]app[\\/]api[\\/]admin[\\/]questions[\\/]handlers[\\/]harmonize\.ts/, // Admin harmonization tool
  /src[\\/]app[\\/]api[\\/]admin[\\/]classroom-test[\\/]handlers[\\/]classroomTest\.ts/, // Admin classroom test generator (chapter-scoped)
  /src[\\/]app[\\/]api[\\/]admin[\\/]classroom-test[\\/]handlers[\\/]weeklySuite\.ts/, // Admin weekly suite generator (chapter-scoped)
  /src[\\/]app[\\/]api[\\/]admin[\\/]exams[\\/]handlers[\\/]generate\.ts/, // Admin exam generator (only on syllabusStats miss/refresh)
  /src[\\/]app[\\/]api[\\/]admin[\\/]syllabus[\\/]handlers[\\/]syllabus\.ts/, // Admin syllabus stats fallback (only on ?refresh=true)
  /src[\\/]app[\\/]api[\\/]admin[\\/]exams[\\/]topic-coverage[\\/]route\.ts/, // Legacy fallback only when getAll returns 0 docs
  /src[\\/]lib[\\/]studentMasterySummary\.ts/, // One-time per-student backfill
  /src[\\/]lib[\\/]studentSummary\.ts/, // One-time per-student backfill
  /src[\\/]services[\\/]mastery\.service\.ts/, // Rare exam-deletion full recompute
  /src[\\/]services[\\/]exam\.service\.ts/, // Rare exam-deletion cascade
  /src[\\/]services[\\/]questionResolution\.service\.ts/, // Single disputed topic rescore
];

function walk(dir, files = []) {
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) walk(full, files);
    else if (entry.isFile() && /\.(ts|tsx)$/.test(entry.name)) files.push(full);
  }
  return files;
}

function main() {
  const files = walk(SRC_DIR);
  const violations = [];

  for (const file of files) {
    const rel = path.relative(process.cwd(), file);
    if (ALLOWLIST_PATTERNS.some((rx) => rx.test(rel))) continue;

    const content = fs.readFileSync(file, 'utf8');
    const lines = content.split('\n');

    for (let i = 0; i < lines.length; i++) {
      const line = lines[i];
      for (const col of HIGH_VOLUME_COLLECTIONS) {
        if (!line.includes(`collection('${col}')`) && !line.includes(`collection("${col}")`)) continue;

        // Inspect a 14-line window starting at the collection() call (and 3 lines prior for .catch fallback context)
        const prev = lines.slice(Math.max(0, i - 3), i).join(' ');
        const snippet = lines.slice(i, Math.min(lines.length, i + 14)).join(' ');

        if (/\.doc\(/.test(snippet) && !/\.where\(/.test(snippet)) continue;
        if (/getAll\(/.test(snippet)) continue;
        if (/\.count\(\)/.test(snippet)) continue;
        if (!/\.get\(/.test(snippet)) continue;

        // Skip explicit .catch() index-missing fallbacks where the primary query was bounded
        if (/\.catch\(\s*\(\)\s*=>/.test(prev) || /catch\s*\([^)]*\)\s*\{/.test(prev)) continue;

        const hasLimit = /\.limit\(/.test(snippet);
        const hasTopicScope = /where\(['"`]topicCode['"`]/.test(snippet);
        const hasCodeInScope = /where\(['"`](questionCode|_migratedFrom|code|id)['"`],\s*['"`]in['"`]/.test(snippet);
        const hasDateBound = /where\(['"`](createdAt|updatedAt|submittedAt)['"`],\s*['"`]>=?['"`]/.test(snippet);
        const hasPendingStatus = /where\(['"`]status['"`],\s*['"`](==|in)['"`]/.test(snippet);
        const hasMasteryFilter = /where\(['"`]mastery['"`]/.test(snippet);

        if (!hasLimit && !hasTopicScope && !hasCodeInScope && !hasDateBound && !hasPendingStatus && !hasMasteryFilter) {
          violations.push({
            file: rel,
            line: i + 1,
            collection: col,
            preview: line.trim().slice(0, 100),
          });
        }
      }
    }
  }

  if (violations.length > 0) {
    console.error(`\n❌ Found ${violations.length} unbounded Firestore query(ies) on high-volume collections:\n`);
    for (const v of violations) {
      console.error(`  • ${v.file}:${v.line} [${v.collection}] -> ${v.preview}`);
    }
    console.error('\nFix: Add .limit(...), a topicCode filter, or a createdAt >= date bound (or use studentMasterySummaries / studentSummaries).\n');
    process.exit(1);
  }

  console.log('✅ All high-volume Firestore queries (questions, parentReviews, studentTopicMastery) are bounded or cached.');
  process.exit(0);
}

main();
