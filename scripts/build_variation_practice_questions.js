// scripts/build_variation_practice_questions.js
const fs = require('fs');
const path = require('path');

const topics = [
  { code: 'MH-8-MTH-7-7.1.1', name: 'Concept of direct proportion (x ∝ y)' },
  { code: 'MH-8-MTH-7-7.1.2', name: 'Equation of variation x = ky' },
  { code: 'MH-8-MTH-7-7.1.3', name: 'Finding constant of variation k' },
  { code: 'MH-8-MTH-7-7.2.1', name: 'Concept of inverse variation (x ∝ 1/y)' },
  { code: 'MH-8-MTH-7-7.2.2', name: 'Equation xy = k' },
  { code: 'MH-8-MTH-7-7.2.3', name: 'Solving missing values in tables' },
  { code: 'MH-8-MTH-7-7.3.1', name: 'Man-days calculations' },
  { code: 'MH-8-MTH-7-7.3.2', name: 'Speed and time variations in transportation' }
];

const allQuestions = [];

function makeOSC({
  topicCode,
  subtopic,
  difficulty,
  bloomsTaxonomy,
  estimatedTime,
  text,
  options,
  correctAnswer,
  solution
}) {
  const opts = options.map((opt, i) => {
    const id = String.fromCharCode(65 + i);
    return {
      id,
      text: opt,
      isCorrect: id === correctAnswer
    };
  });

  return {
    topicCode,
    boardCode: 'MH',
    class: '8',
    subjectCode: 'MTH',
    chapterNumber: 7,
    chapterName: 'Variation',
    subtopic,
    subject: 'Mathematics',
    board: 'Maharashtra Board',
    vault: 'practice',
    isPractice: true,
    isExam: false,
    isFoundation: false,
    marks: 4,
    type: 'OSC',
    difficulty,
    bloomsTaxonomy,
    estimatedTime: estimatedTime || (difficulty === 'easy' ? 60 : difficulty === 'medium' ? 90 : 120),
    text,
    options: opts,
    correctAnswer,
    solution
  };
}

function makeOAR({
  topicCode,
  subtopic,
  difficulty = 'hard',
  bloomsTaxonomy = 'analyze',
  estimatedTime = 120,
  assertion,
  reason,
  correctAnswer = 'A',
  solution
}) {
  const options = [
    { id: 'A', text: 'Both Assertion and Reason are true, and Reason is the correct explanation of Assertion.', isCorrect: correctAnswer === 'A' },
    { id: 'B', text: 'Both Assertion and Reason are true, but Reason is not the correct explanation of Assertion.', isCorrect: correctAnswer === 'B' },
    { id: 'C', text: 'Assertion is true, but Reason is false.', isCorrect: correctAnswer === 'C' },
    { id: 'D', text: 'Assertion is false, but Reason is true.', isCorrect: correctAnswer === 'D' }
  ];

  return {
    topicCode,
    boardCode: 'MH',
    class: '8',
    subjectCode: 'MTH',
    chapterNumber: 7,
    chapterName: 'Variation',
    subtopic,
    subject: 'Mathematics',
    board: 'Maharashtra Board',
    vault: 'practice',
    isPractice: true,
    isExam: false,
    isFoundation: false,
    marks: 4,
    type: 'OAR',
    difficulty,
    bloomsTaxonomy,
    estimatedTime,
    assertion,
    reason,
    text: `Assertion (A): ${assertion}\nReason (R): ${reason}`,
    options,
    correctAnswer,
    solution
  };
}

module.exports = { makeOSC, makeOAR, allQuestions, topics };
