// scripts/check-question-ingestion.js
// Strict, non-forgiving static guard for Question Bank ingestion across `src/` and `scripts/`.
// 1. Verifies `src/lib/questionGateCore.js` loads cleanly and exports canonical gate validators.
// 2. Blocks ANY `.set(...)` or `.add(...)` write to `questions` in `src/` or `scripts/` unless the file
//    routes through `questionGateCore` or `psychometricGuard` (or has an explicit `// @question-gate-allow: <reason>`).
// Wired into both `.git/hooks/pre-commit` and `npm run build`.

const fs = require('fs');
const path = require('path');

function walk(dir, files = []) {
  if (!fs.existsSync(dir)) return files;
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) walk(full, files);
    else if (entry.isFile() && /\.(ts|tsx|js)$/.test(entry.name)) files.push(full);
  }
  return files;
}

function verifyGateCore() {
  const gatePath = path.resolve(process.cwd(), 'src/lib/questionGateCore.js');
  if (!fs.existsSync(gatePath)) {
    console.error('❌ [QUESTION GUARD] Missing src/lib/questionGateCore.js!');
    process.exit(1);
  }
  const gate = require(gatePath);
  if (!gate.GATE_VERSION || typeof gate.evaluateCorePsychometrics !== 'function' || typeof gate.validateCoreAnswerKeyIntegrity !== 'function' || typeof gate.validateHandCheckStamp !== 'function' || typeof gate.evaluatePreflightQuality !== 'function') {
    console.error('❌ [QUESTION GUARD] src/lib/questionGateCore.js is missing required canonical gate exports!');
    process.exit(1);
  }
  return gate.GATE_VERSION;
}

function main() {
  const gateVersion = verifyGateCore();
  const files = [
    ...walk(path.resolve(process.cwd(), 'src')),
    ...walk(path.resolve(process.cwd(), 'scripts')),
  ];

  const violations = [];

  for (const file of files) {
    const rel = path.relative(process.cwd(), file);
    if (rel === path.join('scripts', 'check-question-ingestion.js')) continue;

    const content = fs.readFileSync(file, 'utf8');
    const hasCanonicalGate =
      content.includes('questionGateCore') ||
      content.includes('psychometricGuard');

    const lines = content.split('\n');
    for (let i = 0; i < lines.length; i++) {
      const line = lines[i];
      if (!line.includes("collection('questions')") && !line.includes('collection("questions")')) continue;

      const snippet = lines.slice(i, Math.min(lines.length, i + 8)).join(' ');
      const isCreateOrSet =
        /collection\(['"`]questions['"`]\)\.(add|set|update)\(/.test(snippet) ||
        /collection\(['"`]questions['"`]\)\.doc\([^)]*\)\.(set|add|update)\(/.test(snippet) ||
        /\b(batch|writeBatch|tx)\.(set|add|update)\([^)]*collection\(['"`]questions['"`]\)/.test(snippet) ||
        /\b(batch|writeBatch|tx|docRef|qRef|targetRef|ref)\.(set|add|update)\(/.test(snippet);
      if (!isCreateOrSet) continue;

      const allowWindow = [line, lines[i - 1] || '', lines[i - 2] || ''].join(' ');
      if (/@question-gate-allow:\s*\S+/.test(allowWindow)) continue;

      if (!hasCanonicalGate) {
        violations.push({
          file: rel,
          line: i + 1,
          preview: line.trim().slice(0, 100),
        });
      }
    }
  }

  if (violations.length > 0) {
    console.error(`\n❌ [QUESTION GUARD BLOCKED] Found ${violations.length} ungated question ingestion write(s):\n`);
    for (const v of violations) {
      console.error(`  • ${v.file}:${v.line} -> ${v.preview}`);
    }
    console.error('\nAll question writes (.set/.add/.update) MUST route through src/lib/questionGateCore.js or src/lib/psychometricGuard.ts.\n');
    process.exit(1);
  }

  console.log(`✅ [QUESTION GUARD] All question ingestion writes route through questionGateCore (v${gateVersion}).`);
  process.exit(0);
}

main();
