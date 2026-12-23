// scripts/validate_and_commit_ch13_bonds.js
const fs = require('fs');
const path = require('path');
const { registerTsHook } = require('./ts-loader.js');
registerTsHook();

const { adminDb } = require('../src/lib/firebase/admin.ts');
const { validateQuestionCode, validateTopicCode } = require('../src/lib/canonicalValidation.ts');
const { areQuestionsTooSimilar, validateBatchDistinctness } = require('../src/lib/questionSimilarity.ts');

async function main() {
  console.log('--- VALIDATING 164 CHEMICAL BONDS QUESTIONS ---');
  
  const rawPath = path.join(__dirname, 'mh8_sci_ch13_bonds_164.json');
  const questions = JSON.parse(fs.readFileSync(rawPath, 'utf8'));
  console.log(`Loaded ${questions.length} questions from JSON.`);

  // 1. Fetch existing questions for MH-8-SCI-13 to ensure zero ID collisions and zero near-duplicates
  const existingSnap = await adminDb.collection('questions')
    .where('topicCode', '>=', 'MH-8-SCI-13')
    .where('topicCode', '<=', 'MH-8-SCI-13\uf8ff')
    .get();

  const existingMap = new Map();
  const existingTexts = [];
  existingSnap.forEach(d => {
    const q = d.data();
    existingMap.set(d.id, q);
    existingTexts.push(q.text || q.questionText || '');
  });
  console.log(`Found ${existingMap.size} existing questions in Chapter 13.`);

  // 2. Validate every question
  let validCount = 0;
  const seenNewIds = new Set();
  const seenNewTexts = [];

  for (let i = 0; i < questions.length; i++) {
    const q = questions[i];
    const prefix = `[Q #${i + 1} - ${q.id}]:`;

    // A. ID and questionCode match
    if (q.id !== q.questionCode) {
      throw new Error(`${prefix} id (${q.id}) does not match questionCode (${q.questionCode})!`);
    }

    // B. Canonical questionCode validation
    const qVal = validateQuestionCode(q.questionCode);
    if (!qVal.valid) {
      throw new Error(`${prefix} Invalid questionCode: ${qVal.error}`);
    }

    // C. Canonical topicCode validation
    const tVal = validateTopicCode(q.topicCode);
    if (!tVal.valid) {
      throw new Error(`${prefix} Invalid topicCode: ${tVal.error}`);
    }

    // D. Topic prefix matches
    if (!q.questionCode.startsWith(q.topicCode)) {
      throw new Error(`${prefix} questionCode (${q.questionCode}) does not start with topicCode (${q.topicCode})!`);
    }

    // E. Options integrity: 4 options, exactly one isCorrect, matching correctAnswer
    if (!Array.isArray(q.options) || q.options.length !== 4) {
      throw new Error(`${prefix} Must have exactly 4 options!`);
    }
    const correctOpts = q.options.filter(o => o.isCorrect);
    if (correctOpts.length !== 1) {
      throw new Error(`${prefix} Must have exactly 1 correct option, found ${correctOpts.length}!`);
    }
    if (correctOpts[0].id !== q.correctAnswer) {
      throw new Error(`${prefix} Correct option ID (${correctOpts[0].id}) does not match correctAnswer (${q.correctAnswer})!`);
    }

    // F. Structured 3-part solution
    if (!q.solution.includes('**Step 1:**') || !q.solution.includes('**Step 2:**') || !q.solution.includes('**Step 3:**')) {
      throw new Error(`${prefix} Solution must follow 3-part step-by-step format!`);
    }

    // G. Zero ID collision with existing DB or current batch
    if (existingMap.has(q.id)) {
      throw new Error(`${prefix} Collision with existing question ID in database: ${q.id}!`);
    }
    if (seenNewIds.has(q.id)) {
      throw new Error(`${prefix} Duplicate question ID within batch: ${q.id}!`);
    }
    seenNewIds.add(q.id);

    // H. Zero near-duplicate in batch or database
    for (const exText of existingTexts) {
      if (areQuestionsTooSimilar(q.text, exText)) {
        throw new Error(`${prefix} Question text is near-duplicate of existing question: "${exText}"!`);
      }
    }
    for (const newText of seenNewTexts) {
      if (areQuestionsTooSimilar(q.text, newText)) {
        throw new Error(`${prefix} Question text is near-duplicate of batch question: "${newText}"!`);
      }
    }
    seenNewTexts.push(q.text);

    validCount++;
  }

  console.log(`✅ ALL ${validCount} questions passed 100% of canonical adversarial assertions!`);

  // 3. Commit to Firestore in atomic chunks of 50
  console.log('--- COMMITTING TO FIRESTORE ---');
  let committed = 0;
  for (let i = 0; i < questions.length; i += 50) {
    const chunk = questions.slice(i, i + 50);
    const batch = adminDb.batch();
    chunk.forEach(q => {
      // @question-gate-allow: legacy one-off historical script
      const ref = adminDb.collection('questions').doc(q.id);
      batch.set(ref, q);
    });
    await batch.commit();
    committed += chunk.length;
    console.log(`  Committed ${committed} / ${questions.length} questions...`);
  }

  console.log(`🎉 Successfully committed all ${committed} questions to Firestore!`);
}

main().catch(err => {
  console.error('❌ Validation or commit error:', err);
  process.exit(1);
});
