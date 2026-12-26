// scripts/check-option-ssot.js
// Static guard enforcing Single Source of Truth (SSOT) for answer/option parsing & matching across `src/`.
// Wired into both `.git/hooks/pre-commit` and `npm run build`.
//
// Rules enforced outside `src/lib/questionTypes.ts`:
// 1. No raw `.split(',')` on answer variables (use `extractAnswerTokens` / `parseAnswerList` from `@/lib/questionTypes`).
//    Add `// @option-ssot-allow: <reason>` on the line above or same line for intentional manual text inputs.
// 2. No copy-pasted `parseAnswerList(...)` + `charCodeAt(0) - 65` option-mapping loops
//    (use `mapAnswerLettersToOptionTexts` from `@/lib/questionTypes`).
// 3. No hardcoded Assertion & Reason prose strings (use `DEFAULT_ASSERTION_REASON_OPTIONS` from `@/lib/questionTypes`).
// 4. All `isOptionSelectedByUser` / `isOptionCorrect` calls in `QuestionDisplay.tsx` must pass the `isMulti` flag.

const fs = require('fs');
const path = require('path');

const SSOT_FILES = new Set([
  path.normalize('src/lib/questionTypes.ts'),
  path.normalize('src/lib/questionGateCore.js'), // Zero-dependency CommonJS gate mirror for Node CLI scripts
]);
const ADMIN_INPUT_ALLOW = new Set([
  path.normalize('src/app/admin/question-bank/page.tsx'),
]);

function walk(dir, files = []) {
  if (!fs.existsSync(dir)) return files;
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) walk(full, files);
    else if (entry.isFile() && /\.(ts|tsx|js|jsx)$/.test(entry.name)) files.push(full);
  }
  return files;
}

function main() {
  const files = walk(path.resolve(process.cwd(), 'src'));
  const violations = [];

  for (const file of files) {
    const rel = path.normalize(path.relative(process.cwd(), file));
    if (SSOT_FILES.has(rel)) continue;

    const content = fs.readFileSync(file, 'utf8');
    const lines = content.split('\n');

    for (let i = 0; i < lines.length; i++) {
      const line = lines[i];
      const prevLine = i > 0 ? lines[i - 1] : '';
      const isAllowed =
        line.includes('@option-ssot-allow') || prevLine.includes('@option-ssot-allow');
      if (isAllowed) continue;

      // Rule 1: raw .split(',') on answer variables
      if (
        !ADMIN_INPUT_ALLOW.has(rel) &&
        /\.split\(\s*['"`],['"`]\s*\)/.test(line) &&
        /(userAnswer|correctAnswer|correctAnswers|rawAnswer|resolvedAnswer|selectedOption)/i.test(line)
      ) {
        violations.push(`${rel}:${i + 1} [raw-answer-split] Use extractAnswerTokens() or parseAnswerList() from @/lib/questionTypes.`);
      }

      // Rule 2: duplicate parseAnswerList + charCodeAt(0) - 65 loop
      if (line.includes('parseAnswerList(')) {
        const window = lines.slice(i, Math.min(lines.length, i + 12)).join('\n');
        if (/charCodeAt\(0\)\s*-\s*65/.test(window)) {
          violations.push(`${rel}:${i + 1} [duplicate-letter-mapper] Use mapAnswerLettersToOptionTexts() from @/lib/questionTypes.`);
        }
      }

      // Rule 3: hardcoded Assertion & Reason prose
      if (/Both Assertion \(A\) and Reason \(R\) are true/i.test(line)) {
        violations.push(`${rel}:${i + 1} [hardcoded-oar-text] Use DEFAULT_ASSERTION_REASON_OPTIONS from @/lib/questionTypes.`);
      }

      // Rule 4: QuestionDisplay must pass isMulti (6th arg) to option matchers
      if (
        rel === path.normalize('src/components/QuestionDisplay.tsx') &&
        /(isOptionSelectedByUser|isOptionCorrect)\(/.test(line)
      ) {
        const call = line.slice(line.search(/(isOptionSelectedByUser|isOptionCorrect)\(/));
        const innerMatch = call.match(/\(([^)]*)\)/);
        if (innerMatch) {
          const commaCount = (innerMatch[1].match(/,/g) || []).length;
          if (commaCount < 5) {
            violations.push(`${rel}:${i + 1} [missing-isMulti] Pass isMulti as the 6th argument to preserve single-choice comma safety.`);
          }
        }
      }
    }
  }

  if (violations.length > 0) {
    console.error('❌ [OPTION SSOT GUARD] Violations detected:');
    for (const v of violations) console.error('   ' + v);
    process.exit(1);
  }

  console.log('✅ [OPTION SSOT GUARD] All answer/option parsing & matching routes through questionTypes.ts SSOT.');
}

main();
