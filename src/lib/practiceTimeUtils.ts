/**
 * Practice Time Sincerity & Question Velocity Utilities
 * Dynamically computes minimum and ideal reading/solving times based on question complexity,
 * type, text length, and mathematical notation.
 */

interface QuestionTimeProfile {
  minSeconds: number;
  idealSeconds: number;
  category: 'factual' | 'conceptual' | 'numerical';
}

function getQuestionTimeProfile(q: any): QuestionTimeProfile {
  const type = String(q?.type || q?.questionType || '').toLowerCase();
  const rawText = String(q?.text || q?.assertion || '');
  // Strip inline SVG/HTML markup so SVG attributes (width="...", =) and tag length
  // do not falsely classify conceptual/factual diagram questions as numericals.
  const text = rawText
    .replace(/<svg[\s\S]*?<\/svg>/gi, ' ')
    .replace(/<[^>]+>/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
  const isHeavyMath = text.includes('\\frac') || text.includes('\\sqrt') || text.includes('\\int') || /[0-9]+\s*[\+\-\*\/]\s*[0-9]+/.test(text);

  // 1a. Type-in Numerical / Multi-step Subjective Numerical (Minimum 20s, Ideal 60s)
  if (
    type.includes('numerical') ||
    type === 'one' ||
    type === 'ssn' ||
    type === 'sln'
  ) {
    return {
      minSeconds: 20,
      idealSeconds: 60,
      category: 'numerical'
    };
  }

  // 1b. Math / Calculation MCQ (Minimum 16s, Ideal 50s)
  if (isHeavyMath && (type.includes('mcq') || type === 'osc' || type === 'omc')) {
    return {
      minSeconds: 16,
      idealSeconds: 50,
      category: 'numerical'
    };
  }

  // 2. Conceptual / Multi-Statement / Assertion & Reason / Long Theory (Minimum 14s, Ideal 45s)
  if (
    type === 'assertion_reason' ||
    type === 'oar' ||
    type === 'multiple_mcq' ||
    type === 'multi_mcq' ||
    type === 'omc' ||
    type === 'ssr' ||
    type === 'sla' ||
    text.includes('=') ||
    text.length > 140
  ) {
    return {
      minSeconds: 14,
      idealSeconds: 45,
      category: 'conceptual'
    };
  }

  // 3. Direct Theoretical / Factual Recall / True-False / Short Blank / Definition (Minimum 10s, Ideal 30s)
  return {
    minSeconds: 10,
    idealSeconds: 30,
    category: 'factual'
  };
}

export interface SessionSincerityResult {
  clickThroughFloorSeconds: number;
  minRealisticTimeSeconds: number;
  idealTimeSeconds: number;
  durationSpent: number;
  isFastFluency: boolean;
  isSolvedTooFast: boolean;
  sincerityPacingScore: number; // 0 to 100
  feedbackBadge?: string;
  parentAdvisory?: string;
  parentAdvisoryMr?: string;
}

export function evaluateSessionSincerity(params: {
  questions: any[];
  durationSpent: number;
  scorePercent: number;
  isIntegrityGreen?: boolean;
}): SessionSincerityResult {
  const { questions, durationSpent, scorePercent, isIntegrityGreen = false } = params;

  let totalMin = 0;
  let totalIdeal = 0;
  let hasNumerical = false;

  questions.forEach(q => {
    const profile = getQuestionTimeProfile(q);
    totalMin += profile.minSeconds;
    totalIdeal += profile.idealSeconds;
    if (profile.category === 'numerical') hasNumerical = true;
  });

  // Hard click-through floor (5s/question, minimum 15s): catches blind clicking regardless of score/integrity
  const clickThroughFloorSeconds = Math.max(15, questions.length * 5);
  // Scale deliberation baseline proportionally to question count (10s/question floor, minimum 30s)
  const minFloor = Math.max(30, questions.length * 10);
  const minRealisticTimeSeconds = Math.max(minFloor, totalMin);
  const idealTimeSeconds = Math.max(questions.length * 30, totalIdeal);

  // Speed + Accuracy + Integrity Gate:
  // A student with Green Integrity and >= 80% accuracy who stayed above the 5s/q click-through floor
  // is demonstrating genuine fluency, not careless guessing.
  const isClickThrough = durationSpent < clickThroughFloorSeconds;
  const isFluencyExempt = isIntegrityGreen && scorePercent >= 80 && !isClickThrough;

  // A. Rushed / Solved Too Fast
  const isSolvedTooFast = isClickThrough || (!isFluencyExempt && durationSpent < minRealisticTimeSeconds);

  // B. Fast Concept Fluency
  const isFastFluency = !isSolvedTooFast && scorePercent >= 80 && (
    (isFluencyExempt && durationSpent < minRealisticTimeSeconds) ||
    (scorePercent >= 85 && durationSpent >= idealTimeSeconds * 0.70 && !hasNumerical)
  );

  // C. Calculate Pacing Sincerity Score (0 - 100)
  let sincerityPacingScore = 100;
  if (isSolvedTooFast) {
    // Rushed under minimum reading speed (severe penalty to reflect lack of deliberation)
    const denominator = isClickThrough ? clickThroughFloorSeconds : minRealisticTimeSeconds;
    const severity = Math.max(0.05, durationSpent / Math.max(1, denominator));
    sincerityPacingScore = Math.round(Math.max(10, severity * 45));
  } else if (isFluencyExempt && durationSpent < minRealisticTimeSeconds) {
    // Fluent high-accuracy + Green integrity completion between click-through floor and minRealisticTimeSeconds
    const ratio = (durationSpent - clickThroughFloorSeconds) / Math.max(1, (minRealisticTimeSeconds - clickThroughFloorSeconds));
    sincerityPacingScore = Math.round(82 + Math.min(1, Math.max(0, ratio)) * 14);
  } else if (isFastFluency || durationSpent >= idealTimeSeconds * 0.70) {
    sincerityPacingScore = 100;
  } else {
    // Student met or exceeded the minimum deliberation threshold: scale between 78 and 100
    const ratio = (durationSpent - minRealisticTimeSeconds) / Math.max(1, (idealTimeSeconds * 0.70 - minRealisticTimeSeconds));
    sincerityPacingScore = Math.round(78 + Math.min(1, ratio) * 22);
  }

  let feedbackBadge: string | undefined;
  let parentAdvisory: string | undefined;
  let parentAdvisoryMr: string | undefined;

  if (isSolvedTooFast) {
    const avgSec = questions.length > 0 ? Math.round(durationSpent / questions.length) : 0;
    const expectedSec = isClickThrough ? clickThroughFloorSeconds : minRealisticTimeSeconds;
    feedbackBadge = '⚠️ Rushed Attempt (Under Minimum Deliberation Time)';
    parentAdvisory = `Finished ${questions.length} questions in ${Math.round(durationSpent)} seconds (Avg: ${avgSec}s per question, Expected minimum: ${expectedSec}s). Speed-reading without careful deliberation limits conceptual depth and long-term retention.`;
    parentAdvisoryMr = `पाल्याने ${questions.length} प्रश्न फक्त ${Math.round(durationSpent)} सेकंदात सोडवले (सरासरी: ${avgSec} सेकंद प्रति प्रश्न). प्रश्न काळजीपूर्वक न वाचता घाईघाईत उत्तरे दिल्याने संकल्पना समजण्यात अडथळा येतो.`;
  } else if (isFastFluency) {
    feedbackBadge = '⚡ Sincere Concept Fluency';
    parentAdvisory = `Great concept mastery! Completed concepts with solid accuracy, green integrity, and confident retrieval.`;
    parentAdvisoryMr = `उत्कृष्ट संकल्पना प्रभुत्व! पाल्याने योग्य विचार करून अचूक उत्तरे दिली आहेत.`;
  }

  return {
    clickThroughFloorSeconds,
    minRealisticTimeSeconds,
    idealTimeSeconds,
    durationSpent,
    isFastFluency,
    isSolvedTooFast,
    sincerityPacingScore,
    feedbackBadge,
    parentAdvisory,
    parentAdvisoryMr
  };
}
