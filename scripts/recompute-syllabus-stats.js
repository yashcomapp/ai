// scripts/recompute-syllabus-stats.js
// Recomputes syllabusStats for a specific subject or all subjects
const dns = require('dns');
dns.setDefaultResultOrder('ipv4first');

const { registerTsHook } = require('./ts-loader.js');
registerTsHook();

const { adminDb } = require('../src/lib/firebase/admin.ts');
const { SYLLABUS_STATS_COLLECTION, SYLLABUS_STATS_VERSION, getQuestionSsotDefects, isTopicQtyCompliant } = require('../src/lib/syllabusStats.ts');
const { getCanonicalBoardCode, getCanonicalClass, getCanonicalSubjectCode, matchTopicCode } = require('../src/lib/syllabusUtils.ts');

async function recomputeStatsForSubject(docId) {
  const sylSnap = await adminDb.collection('syllabus').doc(docId).get();
  if (!sylSnap.exists) {
    console.error('Syllabus doc not found:', docId);
    return;
  }
  const sylData = sylSnap.data();
  const bCode = getCanonicalBoardCode(sylData.boardCode || sylData.board || '');
  const cls = getCanonicalClass(sylData.class);
  const sCode = getCanonicalSubjectCode(bCode, cls, sylData.subjectCode || sylData.subject || '');
  const canonicalTopicPrefix = `${bCode}-${cls}-${sCode}`;

  console.log(`Recomputing syllabusStats for ${docId} (${canonicalTopicPrefix})...`);

  // Query all questions for this board, class, subject
  const qSnap = await adminDb.collection('questions')
    .where('class', '==', cls)
    .where('subjectCode', '==', sCode)
    .get();

  console.log(`Found ${qSnap.size} total questions.`);

  const questionsList = [];
  const defectiveDocIds = [];
  qSnap.forEach(d => {
    const q = { ...d.data(), id: d.id };
    const errs = getQuestionSsotDefects(q);
    if (errs.length > 0) defectiveDocIds.push({ id: d.id, errs });
    questionsList.push({
      id: d.id,
      topicCode: q.topicCode || '',
      isObjective: q.type !== 'SDF' && q.type !== 'SSA' && q.type !== 'SLA' && q.type !== 'SLN' && q.type !== 'SLP' && q.type !== 'SSR' && q.type !== 'SSN',
      vault: q.vault || 'exam',
      hasDefect: errs.length > 0
    });
  });
  if (defectiveDocIds.length > 0) {
    console.log(`[SSOT QUALITY] ${docId} has ${defectiveDocIds.length} defective docs:`, defectiveDocIds.slice(0, 10));
  }

  // Query exams and subjectiveExams for this class and subject to compute accurate coverage
  const classVariations = Array.from(new Set([cls, Number(cls), sylData.class].filter(v => v !== undefined && v !== '')));
  const examSelectFields = ['boardCode', 'board', 'class', 'subjectCode', 'subject', 'subjects', 'type', 'isPractice', 'topicCodes', 'questionIds', 'topics'];
  const [examsSnap, subjectiveExamsSnap] = await Promise.all([
    adminDb.collection('exams')
      .where('class', 'in', classVariations)
      .select(...examSelectFields)
      .get()
      .catch(() => null),
    adminDb.collection('subjectiveExams')
      .where('class', 'in', classVariations)
      .select(...examSelectFields)
      .get()
      .catch(() => null)
  ]);

  const isExamForSubject = (exam) => {
    const isPractice = exam.id.startsWith('PRACTICE_') ||
      exam.type === 'practice' ||
      exam.type === 'home_practice' ||
      exam.isPractice === true;
    if (isPractice) return false;

    const targetSubjCode = sCode;
    const examSubjCode = getCanonicalSubjectCode(
      exam.boardCode || exam.board || bCode,
      exam.class || cls,
      exam.subjectCode || exam.subject || (Array.isArray(exam.subjects) ? exam.subjects[0] : '')
    );
    return examSubjCode === targetSubjCode;
  };

  const examsList = examsSnap && !examsSnap.empty
    ? examsSnap.docs.map(doc => ({ id: doc.id, ...doc.data() })).filter(isExamForSubject)
    : [];

  const subjectiveExamsList = subjectiveExamsSnap && !subjectiveExamsSnap.empty
    ? subjectiveExamsSnap.docs.map(doc => ({ id: doc.id, ...doc.data() })).filter(isExamForSubject)
    : [];

  console.log(`Found ${examsList.length} objective exams and ${subjectiveExamsList.length} subjective exams for ${sCode}.`);

  const topicsStatsMap = {};
  const chaptersStatsMap = {};
  let totalLeafTopics = 0;
  let qtyCompliantTopics = 0;
  let qualityDefectDocs = 0;
  let qualityDefectTopics = 0;

  (sylData.chapters || []).forEach(chap => {
    const chapNumStr = String(chap.number ?? '').trim();
    let chapObjExam = 0, chapSubjExam = 0;
    let chapObjPrac = 0, chapSubjPrac = 0;
    let chapObjFoun = 0, chapSubjFoun = 0;
    let chapDefects = 0;

    let leafTopicsTotal = 0;
    let leafTopicsTested = 0;
    const allTestsCountsUnderChapter = [];

    (chap.topics || []).forEach(top => {
      const topNumStr = String(top.number ?? '').trim();
      const topCode = top.topicCode || `${canonicalTopicPrefix}-${chapNumStr}-${topNumStr}`;
      const subtopics = Array.isArray(top.subtopics) ? top.subtopics : [];

      let directTopicTests = 0;
      examsList.forEach(exam => {
        const topicCodes = Array.isArray(exam.topicCodes) ? exam.topicCodes : [];
        if (matchTopicCode(topicCodes, topCode, topNumStr, chapNumStr)) {
          directTopicTests++;
        }
      });
      subjectiveExamsList.forEach(exam => {
        const topicCodes = Array.isArray(exam.topicCodes) ? exam.topicCodes : [];
        if (matchTopicCode(topicCodes, topCode, topNumStr, chapNumStr)) {
          directTopicTests++;
        }
      });

      if (subtopics.length > 0) {
        let aggObjExam = 0, aggSubjExam = 0;
        let aggObjPrac = 0, aggSubjPrac = 0;
        let aggObjFoun = 0, aggSubjFoun = 0;
        let aggDefects = 0;

        subtopics.forEach((sub, sIdx) => {
          const subNumStr = String(sub.number || `${topNumStr}.${sIdx + 1}`).trim();
          const subCode = sub.subtopicCode || sub.topicCode || `${canonicalTopicPrefix}-${chapNumStr}-${subNumStr}`;
          const subQs = questionsList.filter(q => q.topicCode === subCode);

          const sObjExam = subQs.filter(q => q.isObjective && q.vault === 'exam').length;
          const sSubjExam = subQs.filter(q => !q.isObjective && q.vault === 'exam').length;
          const sObjPrac = subQs.filter(q => q.isObjective && q.vault === 'practice').length;
          const sSubjPrac = subQs.filter(q => !q.isObjective && q.vault === 'practice').length;
          const sObjFoun = subQs.filter(q => q.isObjective && q.vault === 'foundation').length;
          const sSubjFoun = subQs.filter(q => !q.isObjective && q.vault === 'foundation').length;
          const sDefects = subQs.filter(q => q.hasDefect).length;

          let subTests = 0;
          examsList.forEach(exam => {
            const topicCodes = Array.isArray(exam.topicCodes) ? exam.topicCodes : [];
            if (matchTopicCode(topicCodes, subCode, subNumStr, chapNumStr)) {
              subTests++;
            }
          });
          subjectiveExamsList.forEach(exam => {
            const topicCodes = Array.isArray(exam.topicCodes) ? exam.topicCodes : [];
            if (matchTopicCode(topicCodes, subCode, subNumStr, chapNumStr)) {
              subTests++;
            }
          });

          const subFinalTests = subTests > 0 ? subTests : directTopicTests;
          allTestsCountsUnderChapter.push(subFinalTests);
          leafTopicsTotal++;
          if (subFinalTests > 0) leafTopicsTested++;

          const entry = {
            vaultCounts: {
              exam: { objective: sObjExam, subjective: sSubjExam },
              practice: { objective: sObjPrac, subjective: sSubjPrac },
              foundation: { objective: sObjFoun, subjective: sSubjFoun }
            },
            testsCount: subFinalTests,
            qualityDefects: sDefects
          };
          topicsStatsMap[subCode] = entry;
          topicsStatsMap[`${chapNumStr}:${subNumStr}`] = entry;

          totalLeafTopics++;
          if (isTopicQtyCompliant(entry.vaultCounts)) qtyCompliantTopics++;
          if (sDefects > 0) {
            qualityDefectTopics++;
            qualityDefectDocs += sDefects;
          }

          aggObjExam += sObjExam; aggSubjExam += sSubjExam;
          aggObjPrac += sObjPrac; aggSubjPrac += sSubjPrac;
          aggObjFoun += sObjFoun; aggSubjFoun += sSubjFoun;
          aggDefects += sDefects;
        });

        const parentTestsCount = Math.max(directTopicTests, ...subtopics.map((sub, sIdx) => {
          const subNumStr = String(sub.number || `${topNumStr}.${sIdx + 1}`).trim();
          const subCode = sub.subtopicCode || sub.topicCode || `${canonicalTopicPrefix}-${chapNumStr}-${subNumStr}`;
          return topicsStatsMap[subCode]?.testsCount || 0;
        }));

        const parentEntry = {
          vaultCounts: {
            exam: { objective: aggObjExam, subjective: aggSubjExam },
            practice: { objective: aggObjPrac, subjective: aggSubjPrac },
            foundation: { objective: aggObjFoun, subjective: aggSubjFoun }
          },
          testsCount: parentTestsCount,
          qualityDefects: aggDefects
        };
        topicsStatsMap[topCode] = parentEntry;
        topicsStatsMap[`${chapNumStr}:${topNumStr}`] = parentEntry;

        chapObjExam += aggObjExam; chapSubjExam += aggSubjExam;
        chapObjPrac += aggObjPrac; chapSubjPrac += aggSubjPrac;
        chapObjFoun += aggObjFoun; chapSubjFoun += aggSubjFoun;
        chapDefects += aggDefects;
      } else {
        const topQs = questionsList.filter(q => q.topicCode === topCode);
        const tObjExam = topQs.filter(q => q.isObjective && q.vault === 'exam').length;
        const tSubjExam = topQs.filter(q => !q.isObjective && q.vault === 'exam').length;
        const tObjPrac = topQs.filter(q => q.isObjective && q.vault === 'practice').length;
        const tSubjPrac = topQs.filter(q => !q.isObjective && q.vault === 'practice').length;
        const tObjFoun = topQs.filter(q => q.isObjective && q.vault === 'foundation').length;
        const tSubjFoun = topQs.filter(q => !q.isObjective && q.vault === 'foundation').length;
        const tDefects = topQs.filter(q => q.hasDefect).length;

        allTestsCountsUnderChapter.push(directTopicTests);
        leafTopicsTotal++;
        if (directTopicTests > 0) leafTopicsTested++;

        const entry = {
          vaultCounts: {
            exam: { objective: tObjExam, subjective: tSubjExam },
            practice: { objective: tObjPrac, subjective: tSubjPrac },
            foundation: { objective: tObjFoun, subjective: tSubjFoun }
          },
          testsCount: directTopicTests,
          qualityDefects: tDefects
        };
        topicsStatsMap[topCode] = entry;
        topicsStatsMap[`${chapNumStr}:${topNumStr}`] = entry;

        totalLeafTopics++;
        if (isTopicQtyCompliant(entry.vaultCounts)) qtyCompliantTopics++;
        if (tDefects > 0) {
          qualityDefectTopics++;
          qualityDefectDocs += tDefects;
        }

        chapObjExam += tObjExam; chapSubjExam += tSubjExam;
        chapObjPrac += tObjPrac; chapSubjPrac += tSubjPrac;
        chapObjFoun += tObjFoun; chapSubjFoun += tSubjFoun;
        chapDefects += tDefects;
      }
    });

    const chapTestsCount = allTestsCountsUnderChapter.length > 0 ? Math.max(0, ...allTestsCountsUnderChapter) : 0;
    const chapExamStatus = (leafTopicsTested > 0 && leafTopicsTested >= leafTopicsTotal)
      ? 'all_conducted'
      : (leafTopicsTested > 0 ? 'partial_conducted' : 'unconducted');

    chaptersStatsMap[chapNumStr] = {
      vaultCounts: {
        exam: { objective: chapObjExam, subjective: chapSubjExam },
        practice: { objective: chapObjPrac, subjective: chapSubjPrac },
        foundation: { objective: chapObjFoun, subjective: chapSubjFoun }
      },
      totalTopicsCount: leafTopicsTotal,
      conductedTopicsCount: leafTopicsTested,
      examStatus: chapExamStatus,
      testsCount: chapTestsCount,
      qualityDefects: chapDefects
    };
  });

  const statsDoc = {
    version: SYLLABUS_STATS_VERSION,
    docId: docId,
    boardCode: bCode,
    class: cls,
    subjectCode: sCode,
    questionsStale: false,
    examsStale: false,
    updatedAt: Date.now(),
    chapters: chaptersStatsMap,
    topics: topicsStatsMap,
    ssotSummary: {
      totalLeafTopics,
      qtyCompliantTopics,
      qualityDefectDocs,
      qualityDefectTopics
    }
  };

  await adminDb.collection(SYLLABUS_STATS_COLLECTION).doc(docId).set(statsDoc);
  console.log(`Successfully recomputed and saved ${SYLLABUS_STATS_COLLECTION}/${docId}!`);
}

async function main() {
  const targetId = process.argv[2] || 'mh_8_sci';
  await recomputeStatsForSubject(targetId);
  if (process.argv[2] === '--all') {
    const allSnaps = await adminDb.collection('syllabus').get();
    for (const d of allSnaps.docs) {
      if (d.id !== targetId) {
        await recomputeStatsForSubject(d.id);
      }
    }
  }
  process.exit(0);
}

main().catch(err => {
  console.error(err);
  process.exit(1);
});
