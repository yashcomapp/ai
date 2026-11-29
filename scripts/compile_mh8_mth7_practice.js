// scripts/compile_mh8_mth7_practice.js
const fs = require('fs');
const path = require('path');

const q711 = require('./variation_topics/topic_7_1_1');
const q712 = require('./variation_topics/topic_7_1_2');
const q713 = require('./variation_topics/topic_7_1_3');
const q721 = require('./variation_topics/topic_7_2_1');
const q722 = require('./variation_topics/topic_7_2_2');
const q723 = require('./variation_topics/topic_7_2_3');
const q731 = require('./variation_topics/topic_7_3_1');
const q732 = require('./variation_topics/topic_7_3_2');

const allQuestions = [
  ...q711,
  ...q712,
  ...q713,
  ...q721,
  ...q722,
  ...q723,
  ...q731,
  ...q732
];

console.log('Total questions compiled:', allQuestions.length);

const topicCounts = {};
allQuestions.forEach(q => {
  topicCounts[q.topicCode] = (topicCounts[q.topicCode] || 0) + 1;
});
console.log('Counts per topic:');
Object.entries(topicCounts).forEach(([k, v]) => console.log(`  ${k}: ${v}`));

const outPath = path.join(__dirname, '..', 'scratch', 'mh8_mth7_practice_questions.json');
fs.writeFileSync(outPath, JSON.stringify(allQuestions, null, 2), 'utf8');
console.log(`Saved ${allQuestions.length} questions to ${outPath}`);
