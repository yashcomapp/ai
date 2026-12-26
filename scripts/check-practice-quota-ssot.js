#!/usr/bin/env node
/**
 * PRACTICE QUOTA SSOT GUARD
 * Enforces that practice quota values (setsRequired=2, questionsPerSet=6, requiredConfidence=12)
 * always come from PRACTICE_QUOTA_SSOT / getTopicPracticeQuota() in src/lib/dashboardMetrics.ts.
 * Blocks dynamic scaling formulas, stale per-student mData fallbacks, and hardcoded || 18 leaks.
 */
const fs = require('fs');
const path = require('path');

const SRC_DIR = path.join(process.cwd(), 'src');
const RULES = [
  {
    name: 'dynamic-sets-scaling',
    regex: /setsRequired\s*=\s*n\s*<=\s*2\s*\?\s*2\s*:\s*3/,
    message: 'Dynamic setsRequired scaling (2/3) is forbidden. Use getTopicPracticeQuota() (universal 2x6=12 SSOT).'
  },
  {
    name: 'dynamic-qperset-scaling',
    regex: /questionsPerSet\s*=\s*5\s*\+\s*n/,
    message: 'Dynamic questionsPerSet scaling (5+n) is forbidden. Use getTopicPracticeQuota() (universal 2x6=12 SSOT).'
  },
  {
    name: 'stale-mdata-sets-required',
    regex: /\b(?:mData|mDataForMeta|existing|recordToUpdate)\??\.(?:setsRequired|questionsPerSet)\b/,
    message: 'Reading stale setsRequired/questionsPerSet from studentTopicMastery is forbidden. Use getTopicPracticeQuota(sMeta).'
  },
  {
    name: 'hardcoded-reqconf-18',
    regex: /requiredConfidence\s*\|\|\s*18\b/,
    message: 'Hardcoded requiredConfidence fallback || 18 is forbidden. Use getTopicPracticeQuota(sMeta).requiredConfidence (12).'
  },
  {
    name: 'hardcoded-max-practices-client',
    regex: /const\s+maxPractices\s*=\s*2\s*;/,
    message: 'Hardcoded maxPractices = 2 is forbidden. Read from PRACTICE_QUOTA_SSOT.SETS_REQUIRED.'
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

console.log('✅ [PRACTICE QUOTA SSOT GUARD] All practice quotas route through PRACTICE_QUOTA_SSOT / getTopicPracticeQuota().');
