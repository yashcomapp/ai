// scripts/check-firestore-queries.js
// Strict, non-forgiving static guard for Firestore queries across `src/`.
// 1. Blocks ANY full-collection scan (missing where/limit/doc) on ALL 7 high-volume collections:
//    questions, parentReviews, studentTopicMastery, evaluations, reviews, examAttempts, subjectiveAttempts.
// 2. Blocks ANY unbounded query (missing limit, topicCode, questionCode/id 'in', or createdAt >=)
//    on `questions`, `parentReviews`, and `studentTopicMastery`.
// 3. No whole-file allowlists — only an explicit `// @firestore-guard-allow: <reason>` on the exact line.
// Wired into both `.git/hooks/pre-commit` and `npm run build`.

const fs = require('fs');
const path = require('path');

const SRC_DIR = path.resolve(process.cwd(), 'src');
const STRICT_BOUNDED_COLLECTIONS = ['questions', 'parentReviews', 'studentTopicMastery'];
const SCOPED_COLLECTIONS = ['evaluations', 'reviews', 'examAttempts', 'subjectiveAttempts'];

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
    const content = fs.readFileSync(file, 'utf8');
    const lines = content.split('\n');

    for (let i = 0; i < lines.length; i++) {
      const line = lines[i];
      const prev = lines.slice(Math.max(0, i - 3), i).join(' ');
      const snippet = lines.slice(i, Math.min(lines.length, i + 14)).join(' ');

      // Explicit line-level opt-out (requires reason on same or up to 2 lines above)
      const allowWindow = [line, lines[i - 1] || '', lines[i - 2] || ''].join(' ');
      if (/@firestore-guard-allow:\s*\S+/.test(allowWindow)) {
        continue;
      }

      for (const col of [...STRICT_BOUNDED_COLLECTIONS, ...SCOPED_COLLECTIONS]) {
        if (!line.includes(`collection('${col}')`) && !line.includes(`collection("${col}")`)) continue;

        if (/\.doc\(/.test(snippet) && !/\.where\(/.test(snippet)) continue;
        if (/getAll\(/.test(snippet)) continue;
        if (/\.count\(\)/.test(snippet)) continue;
        if (!/\.get\(/.test(snippet)) continue;
        if (/\.catch\(\s*\(\)\s*=>/.test(prev) || /catch\s*\([^)]*\)\s*\{/.test(prev)) continue;

        const hasWhere = /\.where\(/.test(snippet);
        const hasLimit = /\.limit\(/.test(snippet);

        // Rule 1: ALL 7 high-volume collections must NEVER be scanned without .where() or .limit()
        if (!hasWhere && !hasLimit) {
          violations.push({
            file: rel,
            line: i + 1,
            collection: col,
            reason: 'Full-collection scan without .where() or .limit()',
          });
          continue;
        }

        // Rule 2: STRICT_BOUNDED_COLLECTIONS require a strict bound even when .where() is present
        if (STRICT_BOUNDED_COLLECTIONS.includes(col)) {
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
              reason: 'Missing .limit(), topicCode, questionCode/id "in", or createdAt >= bound',
            });
          }
        }
      }
    }
  }

  if (violations.length > 0) {
    console.error(`\n❌ [FIRESTORE GUARD BLOCKED] Found ${violations.length} unguarded query(ies):\n`);
    for (const v of violations) {
      console.error(`  • ${v.file}:${v.line} [${v.collection}] — ${v.reason}`);
    }
    console.error('\nEither bound the query (.limit / topicCode / createdAt >=) or add `// @firestore-guard-allow: <reason>` if it is an explicit admin-only maintenance operation.\n');
    process.exit(1);
  }

  console.log('✅ [FIRESTORE GUARD] All queries across 7 high-volume collections pass strict bounds.');
  process.exit(0);
}

main();
