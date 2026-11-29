// scripts/build_sliceB_master.js
const fs = require('fs');
const path = require('path');

const t1 = require('./sliceB_topic_6_3_1.js').questions;
const t2 = require('./sliceB_topic_6_3_2.js').questions;
const t3 = require('./sliceB_topic_6_3_3.js').questions;
const t4 = require('./sliceB_topic_6_3_4.js').questions;
const t5 = require('./sliceB_topic_6_3_5.js').questions;
const t6 = require('./sliceB_topic_6_4_1.js').questions;
const t7 = require('./sliceB_topic_6_4_2.js').questions;
const t8 = require('./sliceB_topic_6_4_3.js').questions;

const allTopics = [t1, t2, t3, t4, t5, t6, t7, t8];
const allQuestions = [];

console.log('=== Compiling CBSE Class 8 Curiosity Ch 6 Slice B Questions ===');
for (let i = 0; i < allTopics.length; i++) {
  const list = allTopics[i];
  const tc = list[0]?.topicCode;
  console.log(`Topic #${i + 1} (${tc}): ${list.length} questions`);
  allQuestions.push(...list);
}

console.log(`Total questions compiled: ${allQuestions.length}`);

// Ensure output scratch dir
const outDir = path.join(__dirname, '..', 'scratch');
if (!fs.existsSync(outDir)) fs.mkdirSync(outDir, { recursive: true });

const outFile = path.join(outDir, 'cbse8_curi6_sliceB_practice_questions.json');
fs.writeFileSync(outFile, JSON.stringify(allQuestions, null, 2), 'utf8');
console.log(`Successfully written questions array to ${outFile}`);
