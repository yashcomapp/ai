import assert from 'node:assert/strict';

// Ensure standalone CLI execution with zero external DB / .env dependencies
process.env.NEXT_PUBLIC_FIREBASE_API_KEY ||= 'test-api-key';
process.env.NEXT_PUBLIC_FIREBASE_PROJECT_ID ||= 'test-project-id';
process.env.NEXT_PUBLIC_FIREBASE_MESSAGING_SENDER_ID ||= '123456789';
process.env.NEXT_PUBLIC_FIREBASE_APP_ID ||= '1:123456789:web:test';

async function main() {
  const {
    isExamConductedOrPast,
    calculateUnifiedMetrics,
    calculateTimeLogSummary,
    calculatePracticeStreakIST,
    EXAM_ATTEMPT_SSOT_FIELDS,
    EVALUATION_SSOT_FIELDS,
    PRACTICE_REVIEW_SSOT_FIELDS,
    INTEGRITY_SSOT_FIELDS
  } = await import('@/lib/dashboardMetrics');
  const { MasteryService } = await import('@/services/mastery.service');
  const { QuotientService, getSubjectiveExamTopics } = await import('@/services/quotient.service');

function projectFields<T extends Record<string, any>>(doc: T, fields: readonly string[]): Partial<T> {
  const out: Record<string, any> = {};
  fields.forEach(f => {
    if (doc[f] !== undefined) out[f] = doc[f];
  });
  return out as Partial<T>;
}

console.log('=== Running SSOT Parity Verification ===');

// ---------------------------------------------------------------------------
// 1. isExamConductedOrPast Edge Cases
// ---------------------------------------------------------------------------
{
  const morningIST = new Date('2026-12-06T09:00:00+05:30');
  const todayIST = '2026-12-06';

  assert.equal(
    isExamConductedOrPast({ id: 'EX-MH-10-061226', status: 'draft', createdAt: morningIST }, morningIST, todayIST),
    false,
    'Draft exam with today ID suffix must be false'
  );
  assert.equal(
    isExamConductedOrPast({ id: 'EX-MH-10-061226', status: 'unassigned', scheduledDate: todayIST }, morningIST, todayIST),
    false,
    'Unassigned exam must be false'
  );
  assert.equal(
    isExamConductedOrPast({
      id: 'EX-EVENING',
      scheduledDate: '2026-12-06',
      startAt: '2026-12-06T19:00:00+05:30',
      endAt: '2026-12-06T20:00:00+05:30'
    }, morningIST, todayIST),
    false,
    'Evening exam today at 19:00 IST tested at 09:00 IST must be false'
  );
  assert.equal(
    isExamConductedOrPast({
      id: 'EX-LIVE',
      scheduledDate: '2026-12-06',
      startAt: '2026-12-06T08:30:00+05:30',
      endAt: '2026-12-06T09:30:00+05:30'
    }, morningIST, todayIST),
    false,
    'Live ongoing exam (startAt <= now <= endAt) must be false'
  );
  assert.equal(
    isExamConductedOrPast({
      id: 'EX-PAST',
      scheduledDate: '2026-12-05',
      startAt: '2026-12-05T10:00:00+05:30',
      endAt: '2026-12-05T11:00:00+05:30'
    }, morningIST, todayIST),
    true,
    'Completed past exam (now > endAt) must be true'
  );
  assert.equal(
    isExamConductedOrPast({ id: 'EX-MALFORMED-061226', title: 'Dateless' }, morningIST, todayIST),
    false,
    'Dateless malformed object must be false'
  );
  assert.equal(
    isExamConductedOrPast({
      id: 'SUBJ-LIVE-TOTALTIME',
      startAt: '2026-12-06T08:30:00+05:30',
      totalTime: 90 // 08:30 + 90m = 10:00 IST, tested at 09:00 IST
    }, morningIST, todayIST),
    false,
    'Live subjective exam with startAt + totalTime (no endAt) must be false mid-exam'
  );
  console.log('✓ Suite 1: isExamConductedOrPast edge cases passed');
}

// ---------------------------------------------------------------------------
// 2. MasteryService Replay & Synthetic ID Collision Prevention
// ---------------------------------------------------------------------------
{
  const studentCode = 'ST-2026-000001';
  const topicCode = 'MH-10-MTH1-1-1.1';

  // Wrong objective question without marksAwarded must yield 0% mastery
  const base = MasteryService.buildInitialTopicMastery(studentCode, topicCode);
  const afterWrongObj = MasteryService.calculateTopicMasteryUpdate(
    base,
    [{ id: 'q1', difficulty: 'medium', bloomLevel: 'Understand', isCorrect: false }],
    'EX-OBJ-01'
  );
  assert.equal(afterWrongObj.mastery, 0, 'Wrong objective question must yield 0% mastery');
  assert.equal(afterWrongObj.questionsWrong, 1);

  // Two practice sessions with synthetic IDs must not collide
  const sess1Evals = Array.from({ length: 6 }, (_, i) => ({
    id: `pr_syn_rev1_${topicCode}_${i}`,
    difficulty: 'medium',
    bloomLevel: 'Understand',
    isCorrect: true
  }));
  const sess2Evals = Array.from({ length: 6 }, (_, i) => ({
    id: `pr_syn_rev2_${topicCode}_${i}`,
    difficulty: 'medium',
    bloomLevel: 'Understand',
    isCorrect: true
  }));

  const afterP1 = MasteryService.calculateTopicMasteryUpdate(
    MasteryService.buildInitialTopicMastery(studentCode, topicCode),
    sess1Evals,
    'PRACTICE_rev1'
  );
  const afterP2 = MasteryService.calculateTopicMasteryUpdate(afterP1, sess2Evals, 'PRACTICE_rev2');

  assert.equal(afterP2.practiceQuestionsAttempted, 12, 'Both 6Q practice sessions must count (12 total)');
  assert.equal(afterP2.questionsAttempted, 12);
  assert.ok(afterP2.mastery >= 90, 'Two 100% practice sessions must reach >= 90% mastery via Practice Acceleration');

  // Historical sessionTimestamp must preserve lastPracticeDate & updatedAt (never reset SRS clock to today)
  const histDate = new Date('2026-11-10T14:00:00+05:30');
  const afterHist = MasteryService.calculateTopicMasteryUpdate(
    MasteryService.buildInitialTopicMastery(studentCode, topicCode),
    sess1Evals,
    'PRACTICE_hist1',
    histDate
  );
  assert.equal(afterHist.lastPracticeDate, '2026-11-10', 'Historical replay must preserve IST lastPracticeDate');
  assert.equal((afterHist.updatedAt as Date).toISOString(), histDate.toISOString(), 'Historical replay must preserve updatedAt SRS clock');
  console.log('✓ Suite 2: MasteryService replay & synthetic ID uniqueness passed');
}

// ---------------------------------------------------------------------------
// 3. Streak Midnight-IST Preservation
// ---------------------------------------------------------------------------
{
  const now = new Date('2026-12-06T00:15:00+05:30'); // 12:15 AM IST
  const logs = [
    { date: '2026-12-05', seconds: 1200 },
    { date: '2026-12-04', seconds: 900 },
    { date: '2026-12-03', seconds: 600 }
  ];
  const summary = calculateTimeLogSummary(logs, now);
  assert.equal(summary.streakDays, 3, 'Streak ending yesterday must be preserved at 12:15 AM IST');
  assert.equal(
    calculatePracticeStreakIST(['2026-12-05', '2026-12-04', '2026-12-03'], now),
    3,
    'calculatePracticeStreakIST must match calculateTimeLogSummary'
  );
  console.log('✓ Suite 3: Streak midnight-IST preservation passed');
}

// ---------------------------------------------------------------------------
// 4. Cross-View Metric Parity (Full vs .select() Projected Bulk Simulation)
// ---------------------------------------------------------------------------
{
  const studentCode = 'ST-2026-000099';
  const batchIds = ['BATCH-10A'];
  const assignedTopics = new Set(['MH-10-MTH1-1-1.1.1', 'MH-10-MTH1-1-1.1.2', 'MH-10-MTH1-2-2.1']);

  const pastEnd = new Date('2026-12-01T12:00:00+05:30').toISOString();
  const pastStart = new Date('2026-12-01T11:00:00+05:30').toISOString();

  const examsMap = new Map<string, any>([
    ['EX-1', {
      id: 'EX-1',
      class: '10',
      targetBatches: batchIds,
      topicCodes: ['MH-10-MTH1-1-1.1.1'],
      startAt: pastStart,
      endAt: pastEnd,
      scheduledDate: '2026-12-01'
    }],
    ['EX-2', {
      id: 'EX-2',
      class: '10',
      targetBatches: batchIds,
      topicCodes: ['MH-10-MTH1-2-2.1'],
      startAt: pastStart,
      endAt: pastEnd,
      scheduledDate: '2026-12-01'
    }]
  ]);

  const subjectiveExamsList = [
    {
      id: 'SUBJ-1',
      class: '10',
      targetBatches: batchIds,
      topicCodes: ['MH-10-MTH1-1-1.1.2'],
      startAt: pastStart,
      endAt: pastEnd,
      scheduledDate: '2026-12-01'
    }
  ];

  const fullAttempts = [
    {
      studentCode,
      examId: 'EX-1',
      score: 16,
      maxMarks: 20,
      percentage: null,
      completedAt: pastEnd,
      status: 'completed',
      examType: 'standard'
    }
  ];

  const fullEvaluations = [
    {
      studentCode,
      examId: 'SUBJ-1',
      totalMarksAwarded: 18,
      totalMaxMarks: 20,
      percentage: null,
      createdAt: pastEnd,
      status: 'graded',
      examType: 'standard'
    }
  ];

  const fullPracticeMastery = [
    {
      studentCode,
      topicCode: 'MH-10-MTH1-1-1.1.1',
      mastery: 95,
      confidence: 12,
      questionsAttempted: 12,
      practiceQuestionsAttempted: 12,
      lastRevisedAt: new Date('2026-12-05T10:00:00+05:30').toISOString(),
      srsStage: 1
    },
    // Parent record that must NOT bleed to sibling leaf 1.1.2
    {
      studentCode,
      topicCode: 'MH-10-MTH1-1-1.1',
      mastery: 100,
      confidence: 12,
      questionsAttempted: 12,
      practiceQuestionsAttempted: 12
    }
  ];

  const fullReviews = [
    {
      studentCode,
      topicCode: 'MH-10-MTH1-1-1.1.1',
      type: 'practice',
      scorePercent: 0, // Falsy 0% edge case
      questionsCount: 6,
      durationSpent: 150,
      sincerityPacingScore: 85,
      createdAt: '2026-12-05T10:00:00+05:30'
    },
    {
      studentCode,
      topicCode: 'MH-10-MTH1-1-1.1.1',
      type: 'practice',
      scorePercent: 100,
      questionsCount: 6,
      durationSpent: 200,
      sincerityPacingScore: 100,
      createdAt: '2026-12-05T11:00:00+05:30'
    }
  ];

  const fullIntegrity = [{ studentCode, integrityScore: 95, timestamp: '2026-12-05T10:00:00+05:30' }];

  const directUnified = calculateUnifiedMetrics({
    objectiveReviews: fullAttempts,
    subjectiveEvaluations: fullEvaluations,
    topicMasteries: fullPracticeMastery,
    practiceReviews: fullReviews,
    integrityScore: 95,
    assignedTopicCodes: assignedTopics,
    srsEnabled: true
  });

  const singleQuotient = QuotientService.computeStudentQuotientScore(
    studentCode,
    'monthly',
    batchIds,
    fullAttempts,
    [],
    fullPracticeMastery,
    fullIntegrity,
    [],
    fullReviews,
    examsMap,
    subjectiveExamsList,
    '10',
    fullEvaluations,
    undefined,
    undefined,
    true,
    undefined,
    assignedTopics
  );

  // Simulate Firestore .select() projection used by calculateBulkQuotients
  const projectedQuotient = QuotientService.computeStudentQuotientScore(
    studentCode,
    'monthly',
    batchIds,
    fullAttempts.map(a => projectFields(a, EXAM_ATTEMPT_SSOT_FIELDS)),
    [],
    fullPracticeMastery,
    fullIntegrity.map(i => projectFields(i, INTEGRITY_SSOT_FIELDS)),
    [],
    fullReviews.map(r => projectFields(r, PRACTICE_REVIEW_SSOT_FIELDS)),
    examsMap,
    subjectiveExamsList,
    '10',
    fullEvaluations.map(e => projectFields(e, EVALUATION_SSOT_FIELDS)),
    undefined,
    undefined,
    true,
    undefined,
    assignedTopics
  );

  assert.equal(singleQuotient.overallQuotient, projectedQuotient.overallQuotient, 'Single vs Bulk overallQuotient must match');
  assert.deepEqual(singleQuotient.components, projectedQuotient.components, 'Single vs Bulk components must match identically');

  const examComp = singleQuotient.components.find(c => c.parameterId === 'exam')!;
  const healthComp = singleQuotient.components.find(c => c.parameterId === 'topicHealth')!;
  const practiceComp = singleQuotient.components.find(c => c.parameterId === 'practice')!;

  assert.equal(examComp.score, directUnified.averageMarks, 'Quotient Exam score must equal unifiedMetrics.averageMarks');
  assert.equal(examComp.score, 85, 'Average Marks = (80% + 90%) / 2 = 85%');
  assert.equal(examComp.details.absent, 1, 'EX-2 is absent (1 of 3 conducted exams)');
  assert.equal(healthComp.score, directUnified.srsMastery, 'Quotient Topic Health must equal unifiedMetrics.srsMastery');
  assert.equal(healthComp.details.masteredCount, 1, 'Parent 1.1 must NOT bleed onto unattempted leaf 1.1.2');
  assert.equal(practiceComp.score, directUnified.effortsPercent, 'Quotient Practice Efforts must equal unifiedMetrics.effortsPercent');
  assert.equal(practiceComp.details.totalQuestionsAttempted, directUnified.totalQuestionsPracticed);
  assert.equal(practiceComp.details.totalQuestionsAttempted, 12);

  // Suite 5: Cross-month windowing, legacyId _ST- split, zero-topic prebuilt Set, and getSubjectiveExamTopics
  assert.ok(EVALUATION_SSOT_FIELDS.includes('marksAwarded') && EVALUATION_SSOT_FIELDS.includes('date'), 'EVALUATION_SSOT_FIELDS must include marksAwarded & date');
  assert.ok(EXAM_ATTEMPT_SSOT_FIELDS.includes('examType') && PRACTICE_REVIEW_SSOT_FIELDS.includes('sincerityPacingScore'));

  const subjExtracted = getSubjectiveExamTopics({
    id: 'SUBJ-X',
    topicCode: 'MH-10-MTH1-1-1.1',
    questionCodes: ['MH-10-MTH1-2-2.1-SSA-001']
  });
  assert.deepEqual(subjExtracted.sort(), ['MH-10-MTH1-1-1.1', 'MH-10-MTH1-2-2.1']);

  const zeroTopicRes = QuotientService.computeStudentQuotientScore(
    studentCode, 'monthly', batchIds, [], [], fullPracticeMastery, [], [], [],
    new Map(), [], '10', [], undefined, undefined, true, undefined, new Set<string>()
  );
  assert.equal(zeroTopicRes.components.find(c => c.parameterId === 'topicHealth')!.details.totalTopics, 0, 'Empty prebuiltAssignedTopics Set must NOT fall back to extractConductedTopicCodes');

  const legacyEvalQuotient = QuotientService.computeStudentQuotientScore(
    studentCode,
    'all',
    batchIds,
    fullAttempts,
    [],
    fullPracticeMastery,
    fullIntegrity,
    [],
    [{ ...fullReviews[0], durationSpent: undefined, sincerityPacingScore: undefined, createdAt: '2026-10-15T10:00:00+05:30' }],
    examsMap,
    subjectiveExamsList,
    '10',
    [{ studentCode, legacyId: `SUBJ-1_${studentCode}`, marksAwarded: 18, maxMarks: 20, date: pastEnd }],
    undefined,
    undefined,
    true,
    undefined,
    assignedTopics
  );
  assert.equal(legacyEvalQuotient.components.find(c => c.parameterId === 'exam')!.details.absent, 1, 'legacyId _ST- split must prevent false absent count for SUBJ-1');

  console.log('✓ Suite 4 & 5: Cross-view, projected-bulk, cross-month, and legacyId parity passed (0 drift)');
}

  console.log('=== ALL SSOT PARITY CHECKS PASSED ===');
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
