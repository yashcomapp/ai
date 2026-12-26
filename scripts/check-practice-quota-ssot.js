#!/usr/bin/env node
/**
 * PRACTICE QUOTA SSOT GUARD
 * Protects grouped-topic dynamic practice allocations (2x6=12, 2x7=14, 3x8=24, 3x9=27)
 * flowing strictly from syllabus (getMasteryUnitPracticeConfig -> getCachedSyllabusTopicsMap -> getTopicPracticeQuota).
 * Blocks stale per-student mData fallbacks, hardcoded || 18 leaks, hardcoded maxPractices=2, and client-side size overrides.
 */
const fs = require('fs');
const path = require('path');

const SRC_DIR = path.join(process.cwd(), 'src');
const RULES = [
  {
    name: 'stale-mdata-sets-required',
    regex: /\b(?:mData|mDataForMeta|existing|recordToUpdate)\??\.(?:setsRequired|questionsPerSet)\b/,
    message: 'Reading stale setsRequired/questionsPerSet from studentTopicMastery is forbidden. Use getTopicPracticeQuota(sMeta).'
  },
  {
    name: 'hardcoded-reqconf-18',
    regex: /requiredConfidence\s*\|\|\s*18\b/,
    message: 'Hardcoded requiredConfidence fallback || 18 is forbidden. Use getTopicPracticeQuota(sMeta).requiredConfidence.'
  },
  {
    name: 'hardcoded-max-practices-client',
    regex: /const\s+maxPractices\s*=\s*2\s*;/,
    message: 'Hardcoded maxPractices = 2 is forbidden. Read topic.setsRequired with PRACTICE_QUOTA_SSOT.SETS_REQUIRED fallback.'
  },
  {
    name: 'client-size-override',
    regex: /isSprintWorkout\s*\?\s*3\s*:\s*\(\s*size\s*\|\|\s*qPerSet\s*\)/,
    message: 'Client size parameter must not override canonical qPerSet for grouped topics.'
  }
];

function walk(dir, out = []) {
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) walk(full, out);
    else if (/\.(ts|tsx)$/.test(entry.name)) out.push(full);
  }
  return out;
}

const files = walk(SRC_DIR);
const violations = [];

for (const file of files) {
  const rel = path.relative(process.cwd(), file).replace(/\\/g, '/');
  const lines = fs.readFileSync(file, 'utf8').split(/\r?\n/);
  lines.forEach((line, idx) => {
    const trimmed = line.trim();
    if (trimmed.startsWith('//') || trimmed.startsWith('*')) return;
    for (const rule of RULES) {
      if (rule.regex.test(line)) {
        violations.push(`${rel}:${idx + 1} [${rule.name}] ${rule.message}`);
      }
    }
  });
}

if (violations.length > 0) {
  console.error('❌ [PRACTICE QUOTA SSOT GUARD] Found SSOT violation(s):');
  violations.forEach(v => console.error('   ' + v));
  process.exit(1);
}

console.log('✅ [PRACTICE QUOTA SSOT GUARD] Grouped-topic dynamic practice quotas flow cleanly from syllabus SSOT.');
