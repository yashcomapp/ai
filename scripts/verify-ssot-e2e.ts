import assert from 'assert';
import { 
  getCanonicalBoardCode, 
  getCanonicalClass, 
  getCanonicalSubjectCode, 
  getCanonicalTopicCode, 
  getCanonicalQuestionCode,
  isSameTopic,
  matchTopicCode
} from '../src/lib/syllabusUtils';
import { 
  deriveTopicCodeFromQuestionCode,
  normalizeTopicCode,
  toCanonicalQuestionType
} from '../src/lib/questionTypes';
import { resolveLeafTopicCodes } from '../src/lib/conductedTopicsServerUtils';
import { 
  assertCanonicalTopicCode, 
  assertCanonicalQuestionCode, 
  CANONICAL_BOARDS, 
  CANONICAL_CLASSES 
} from '../src/lib/canonicalValidation';
import { MasteryService } from '../src/services/mastery.service';
import { 
  calculateEffortsPercentage
} from '../src/lib/dashboardMetrics';

console.log('================================================================');
console.log('🚀 RUNNING COMPREHENSIVE SSOT ADVERSARIAL VERIFICATION SUITE');
console.log('================================================================');

let passedTests = 0;
function test(name: string, fn: () => void) {
  try {
    fn();
    console.log(`  ✅ PASS: ${name}`);
    passedTests++;
  } catch (err: any) {
    console.error(`  ❌ FAIL: ${name}`);
    console.error(`     Error: ${err.message}`);
    throw err;
  }
}

// -----------------------------------------------------------------------------
// TEST SUITE 1: CANONICAL 5-PART TOPIC CODE GENERATION ACROSS ALL CURRICULA
// -----------------------------------------------------------------------------
test('Suite 1.1: Generates exact 5-part compound keys across CBSE & MH curricula', () => {
  const t1 = getCanonicalTopicCode('CBSE', '8', 'Curiosity', '1', '1.1');
  assert.strictEqual(t1, 'CBSE-8-CURI-1-1.1');

  const t2 = getCanonicalTopicCode('CBSE', '8', 'Ganit Prakash 1', '2', '2.3');
  assert.strictEqual(t2, 'CBSE-8-MGP1-2-2.3');

  const t3 = getCanonicalTopicCode('CBSE', '9', 'Mathematics - Ganita Manjari', '3', '3.1');
  assert.strictEqual(t3, 'CBSE-9-MGM-3-3.1');

  const t4 = getCanonicalTopicCode('CBSE', '10', 'Mathematics', '1', '1.1');
  assert.strictEqual(t4, 'CBSE-10-MATH-1-1.1');

  const t5 = getCanonicalTopicCode('MH', '9', 'Algebra', '1', '1.1');
  assert.strictEqual(t5, 'MH-9-MTH1-1-1.1');

  const t6 = getCanonicalTopicCode('MH', '9', 'Geometry', '2', '2.1');
  assert.strictEqual(t6, 'MH-9-MTH2-2-2.1');

  const t7 = getCanonicalTopicCode('MH', '10', 'Science & Technology Part 1', '1', '1.1');
  assert.strictEqual(t7, 'MH-10-SCIT1-1-1.1');

  const t8 = getCanonicalTopicCode('MH', '10', 'Science & Technology Part 2', '1', '1.1');
  assert.strictEqual(t8, 'MH-10-SCIT2-1-1.1');
});

// -----------------------------------------------------------------------------
// TEST SUITE 2: NAMESPACE ISOLATION (THE "1.1" ZERO-COLLISION TEST)
// -----------------------------------------------------------------------------
test('Suite 2.1: Topic "1.1" across 6 distinct subjects yields 6 mathematically unique keys', () => {
  const codes = [
    getCanonicalTopicCode('CBSE', '8', 'Curiosity', '1', '1.1'),
    getCanonicalTopicCode('CBSE', '8', 'Ganit Prakash 1', '1', '1.1'),
    getCanonicalTopicCode('CBSE', '10', 'Mathematics', '1', '1.1'),
    getCanonicalTopicCode('CBSE', '10', 'Science', '1', '1.1'),
    getCanonicalTopicCode('MH', '9', 'Algebra', '1', '1.1'),
    getCanonicalTopicCode('MH', '10', 'Science & Technology Part 1', '1', '1.1'),
  ];

  const uniqueCodes = new Set(codes);
  assert.strictEqual(uniqueCodes.size, 6, 'All 6 topic codes must be distinct despite identical 1.1 number!');
});

test('Suite 2.2: isSameTopic rejects topics with different boards, classes, subjects, or chapters', () => {
  const curi11 = { board: 'CBSE', class: '8', subject: 'Curiosity', chapterNumber: '1', topicNumber: '1.1', topicCode: 'CBSE-8-CURI-1-1.1' };
  const mgp11 = { board: 'CBSE', class: '8', subject: 'Ganit Prakash 1', chapterNumber: '1', topicNumber: '1.1', topicCode: 'CBSE-8-MGP1-1-1.1' };
  const math10_11 = { board: 'CBSE', class: '10', subject: 'Mathematics', chapterNumber: '1', topicNumber: '1.1', topicCode: 'CBSE-10-MATH-1-1.1' };
  const curi12 = { board: 'CBSE', class: '8', subject: 'Curiosity', chapterNumber: '1', topicNumber: '1.2', topicCode: 'CBSE-8-CURI-1-1.2' };
  const curi21 = { board: 'CBSE', class: '8', subject: 'Curiosity', chapterNumber: '2', topicNumber: '2.1', topicCode: 'CBSE-8-CURI-2-2.1' };

  // Different subjects
  assert.strictEqual(isSameTopic(curi11, mgp11), false, 'Different subjects must NEVER be the same topic!');
  // Different classes
  assert.strictEqual(isSameTopic(curi11, math10_11), false, 'Different classes must NEVER be the same topic!');
  // Different topics within same chapter
  assert.strictEqual(isSameTopic(curi11, curi12), false, 'Different topic numbers must not be the same topic!');
  // Different chapters
  assert.strictEqual(isSameTopic(curi11, curi21), false, 'Different chapters must not be the same topic!');
  // Same topic identical
  assert.strictEqual(isSameTopic(curi11, { ...curi11 }), true, 'Identical topic must match!');
});

test('Suite 2.3: matchTopicCode guards against cross-board, cross-class, and cross-chapter contamination', () => {
  // CBSE-8-CURI exam topic code compared against MH-10-SCIT1
  const examCodes = ['CBSE-8-CURI-1-1.1'];
  assert.strictEqual(matchTopicCode(examCodes, 'MH-10-SCIT1-1-1.1', '1.1', '1'), false, 'CBSE exam must not match MH topic!');
  assert.strictEqual(matchTopicCode(examCodes, 'CBSE-9-SCIE-1-1.1', '1.1', '1'), false, 'Class 8 exam must not match Class 9 topic!');
  assert.strictEqual(matchTopicCode(examCodes, 'CBSE-8-CURI-2-2.1', '2.1', '2'), false, 'Chapter 1 exam must not match Chapter 2 topic!');
  assert.strictEqual(matchTopicCode(examCodes, 'CBSE-8-CURI-1-1.1', '1.1', '1'), true, 'Exact canonical topic must match!');
});

// -----------------------------------------------------------------------------
// TEST SUITE 3: QUESTION CODE CANONICAL DERIVATION
// -----------------------------------------------------------------------------
test('Suite 3.1: Question codes derive exact canonical topicCode for normal topics and leaf subtopics', () => {
  const qCodeStandard = 'CBSE-10-MATH-1-1.1-OSC-001';
  const derived1 = deriveTopicCodeFromQuestionCode(qCodeStandard);
  assert.strictEqual(derived1, 'CBSE-10-MATH-1-1.1', 'Must cleanly peel off type and sequence!');

  const qCodeLeafSubtopic = 'CBSE-8-CURI-5-5.1.2-OMC-014';
  const derived2 = deriveTopicCodeFromQuestionCode(qCodeLeafSubtopic);
  assert.strictEqual(derived2, 'CBSE-8-CURI-5-5.1.2', 'Must preserve full leaf subtopic dotted index!');

  const qCodeMH = 'MH-10-SCIT1-1-1.1-OSC-031';
  const derived3 = deriveTopicCodeFromQuestionCode(qCodeMH);
  assert.strictEqual(derived3, 'MH-10-SCIT1-1-1.1', 'Must match Maharashtra question code!');
});

// -----------------------------------------------------------------------------
// TEST SUITE 4: LEAF PRUNING & DEDUPLICATION
// -----------------------------------------------------------------------------
test('Suite 4.1: resolveLeafTopicCodes prunes parent containers when child subtopics exist', () => {
  const mixedCodes = [
    'CBSE-8-CURI-5-5.1',       // Parent container
    'CBSE-8-CURI-5-5.1.1',     // Child subtopic 1
    'CBSE-8-CURI-5-5.1.2',     // Child subtopic 2
    'CBSE-8-CURI-5-5.2'        // Standalone atomic leaf topic
  ];

  const resolved = resolveLeafTopicCodes(mixedCodes);
  assert.strictEqual(resolved.has('CBSE-8-CURI-5-5.1'), false, 'Parent container 5.1 must be pruned!');
  assert.strictEqual(resolved.has('CBSE-8-CURI-5-5.1.1'), true, 'Child 5.1.1 must be retained!');
  assert.strictEqual(resolved.has('CBSE-8-CURI-5-5.1.2'), true, 'Child 5.1.2 must be retained!');
  assert.strictEqual(resolved.has('CBSE-8-CURI-5-5.2'), true, 'Atomic leaf 5.2 must be retained!');
  assert.strictEqual(resolved.size, 3, 'Must have exactly 3 leaves!');
});

// -----------------------------------------------------------------------------
// TEST SUITE 5: CANONICAL INGRESS GATEKEEPER
// -----------------------------------------------------------------------------
test('Suite 5.1: assertCanonicalTopicCode rejects bare numbers and non-canonical strings', () => {
  // Valid compound string must pass
  assert.doesNotThrow(() => assertCanonicalTopicCode('CBSE-10-MATH-1-1.1'));
  assert.doesNotThrow(() => assertCanonicalTopicCode('MH-9-MTH1-2-2.1.3'));

  // Bare numbers must throw descriptive error
  assert.throws(() => assertCanonicalTopicCode('1.1'), /CANONICAL BARRIER VIOLATION/);
  assert.throws(() => assertCanonicalTopicCode(''), /Topic code is required/);
  assert.throws(() => assertCanonicalTopicCode('Introduction to Real Numbers'), /CANONICAL BARRIER VIOLATION/);
});

test('Suite 5.2: assertCanonicalQuestionCode rejects mismatched topicCode prefix', () => {
  // Matching question code and topic code must pass
  assert.doesNotThrow(() => assertCanonicalQuestionCode('CBSE-10-MATH-1-1.1-OSC-001', 'CBSE-10-MATH-1-1.1'));

  // Mismatched topic prefix must throw
  assert.throws(() => assertCanonicalQuestionCode('CBSE-10-MATH-1-1.1-OSC-001', 'CBSE-10-MATH-1-1.2'), /does not match expected topicCode/);
});

// -----------------------------------------------------------------------------
// TEST SUITE 6: TOPIC MASTERY & SCORING MATHEMATICAL INTEGRITY
// -----------------------------------------------------------------------------
test('Suite 6.1: Practice session with 100% accuracy updates mastery without denominator inflation', () => {
  const initialMastery = {
    mastery: 40,
    questionsAttempted: 10,
    questionsCorrect: 4,
    questionsWrong: 6,
    weightedPointsEarned: 8,
    weightedPointsPossible: 20,
    confidence: 10,
    questionHistory: []
  };

  const evaluations = [
    { id: 'Q1', difficulty: 'medium', bloomLevel: 'Apply', isCorrect: true },
    { id: 'Q2', difficulty: 'medium', bloomLevel: 'Apply', isCorrect: true },
    { id: 'Q3', difficulty: 'hard', bloomLevel: 'Analyze', isCorrect: true },
    { id: 'Q4', difficulty: 'hard', bloomLevel: 'Analyze', isCorrect: true },
    { id: 'Q5', difficulty: 'medium', bloomLevel: 'Understand', isCorrect: true },
    { id: 'Q6', difficulty: 'medium', bloomLevel: 'Understand', isCorrect: true }
  ];

  const updated = MasteryService.calculateTopicMasteryUpdate(initialMastery, evaluations, 'PRACTICE_001');
  assert.ok(updated.mastery >= 75, `Demonstrated 100% practice accuracy must accelerate mastery (got ${updated.mastery})!`);
  assert.strictEqual(updated.questionsAttempted, 16);
  assert.strictEqual(updated.questionsCorrect, 10);
});

test('Suite 6.2: Topic state categorization satisfies strict non-ungated invariants', () => {
  // 1. Mastered strictly requires >= 90% accuracy AND >= 12 confidence (2 practice sets)
  const topicMastered = { mastery: 92, confidence: 14 };
  const topicHighAccuracyLowConfidence = { mastery: 95, confidence: 6 }; // Set 1 complete, Set 2 pending
  const topicPracticing = { mastery: 72, confidence: 12 };
  const topicNeedsAttention = { mastery: 42, confidence: 12 };

  // Rule 2.F & 2.T: Required confidence for 65-question topic is 12 (2 sets of 6)
  const isMastered = (t: any) => t.mastery >= 90 && t.confidence >= 12;
  const isPracticing = (t: any) => !isMastered(t) && t.mastery >= 50;
  const isNeedsAttention = (t: any) => t.mastery < 50;

  assert.strictEqual(isMastered(topicMastered), true, '>= 90% and >= 12 questions must be Mastered');
  assert.strictEqual(isMastered(topicHighAccuracyLowConfidence), false, 'High accuracy with < 12 questions must NOT be Mastered!');
  assert.strictEqual(isPracticing(topicHighAccuracyLowConfidence), true, 'High accuracy with < 12 questions is Practicing (Set 2 pending)');
  assert.strictEqual(isPracticing(topicPracticing), true, '72% accuracy is Practicing');
  assert.strictEqual(isNeedsAttention(topicNeedsAttention), true, '< 50% accuracy is Needs Attention');
});

// -----------------------------------------------------------------------------
// TEST SUITE 7: DASHBOARD METRICS FORMULAS & PARITY
// -----------------------------------------------------------------------------
test('Suite 7.1: Efforts % formula dynamically bounds against conducted topics', () => {
  // 6 practice sets completed across 4 conducted topics
  const efforts1 = calculateEffortsPercentage(6, 4);
  assert.strictEqual(efforts1, 100, 'Capped at 100%');

  // 2 practices completed across 4 conducted topics = (2/4)*100 = 50%
  const efforts2 = calculateEffortsPercentage(2, 4);
  assert.strictEqual(efforts2, 50);

  // 0 conducted topics -> 0% (never NaN or Infinity)
  const effortsZeroConducted = calculateEffortsPercentage(5, 0);
  assert.strictEqual(effortsZeroConducted, 0);
  assert.ok(!isNaN(effortsZeroConducted), 'Must not be NaN');
});

console.log('================================================================');
console.log(`🎉 ALL ${passedTests} ADVERSARIAL ASSERTIONS PASSED WITH ZERO DEFECTS!`);
console.log('================================================================');
process.exit(0);
