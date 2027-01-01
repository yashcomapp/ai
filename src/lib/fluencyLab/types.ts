export type FluencySkillId = 'fractions' | 'percentages' | 'terms' | 'expansion';

export type FluencyLevel = 1 | 2 | 3 | 4;

export interface FluencySkillMeta {
  id: FluencySkillId;
  title: string;
  shortTitle: string;
  subtitle: string;
  icon: string;
  inputMode: 'mcq' | 'chips' | 'hybrid';
  levelDescriptions: Record<FluencyLevel, string>;
}

export const FLUENCY_SKILLS: FluencySkillMeta[] = [
  {
    id: 'fractions',
    title: 'Fractions',
    shortTitle: 'Fractions',
    subtitle: 'Add, subtract, multiply & simplify',
    icon: '½',
    inputMode: 'mcq',
    levelDescriptions: {
      1: 'Same denominator add & subtract',
      2: 'Unlike denominators (simple LCM)',
      3: 'Multiply & divide fractions',
      4: 'Mixed signs & multi-step unlike denominators',
    },
  },
  {
    id: 'percentages',
    title: 'Percentages',
    shortTitle: 'Percentages',
    subtitle: 'Mental % calculations & changes',
    icon: '%',
    inputMode: 'mcq',
    levelDescriptions: {
      1: 'Benchmark % (10%, 20%, 25%, 50%)',
      2: 'Compound % (15%, 30%, 75%, 5%)',
      3: '% increase & % decrease',
      4: 'Reverse % & tricky decimal traps',
    },
  },
  {
    id: 'terms',
    title: 'Algebraic Terms',
    shortTitle: 'Terms',
    subtitle: 'Combine like terms & multiply monomials',
    icon: 'xy',
    inputMode: 'hybrid',
    levelDescriptions: {
      1: 'Combine single-variable like terms (Tap Chips)',
      2: 'Two variables with +/− signs (Tap Chips)',
      3: 'Multiply monomials (coefficients & powers)',
      4: 'Negative signs & multi-variable products',
    },
  },
  {
    id: 'expansion',
    title: 'Polynomial Expansion',
    shortTitle: 'Expansion',
    subtitle: 'Distributive law, binomials & identities',
    icon: 'x²',
    inputMode: 'mcq',
    levelDescriptions: {
      1: 'Distributive law: a(x + b)',
      2: 'Distributive with negatives: −a(bx − c)',
      3: 'Binomial × binomial: (x + p)(x + q)',
      4: 'Identities: (x ± a)² & (x + a)(x − a)',
    },
  },
];

export interface FluencyFraction {
  num: number;
  den: number;
}

export interface FluencyOption {
  id: string;
  label: string;
  fraction?: FluencyFraction;
  correct: boolean;
  mistakeTag?: string;
}

export interface FluencyChipSlot {
  key: string;
  suffix: string;
  correct: string; // e.g. '+8' or '−6'
}

export interface FluencyQuestion {
  seed: string;
  skill: FluencySkillId;
  level: FluencyLevel;
  tag: string;
  prompt: string;
  displayText?: string;
  displayFractions?: {
    left: FluencyFraction;
    op: string;
    right: FluencyFraction;
  };
  inputType: 'mcq' | 'chips';
  options?: FluencyOption[];
  slots?: FluencyChipSlot[];
  chips?: string[];
  correctLabel: string;
  steps: string[];
}

export interface SkillProgressRecord {
  level: FluencyLevel;
  attempts: number;
  correct: number;
  accuracy: number;
  currentStreak: number;
  bestStreak: number;
  totalTimeSec: number;
  lastPracticedAt: string | null;
  topMisconceptions: Record<string, number>;
  rapidGuessCount?: number;
}

export interface FluencyAnswerSubmission {
  seed: string;
  pickedId?: string;
  chipValues?: string[];
  timeMs: number;
}

export interface FluencySessionSummary {
  id: string;
  skill: FluencySkillId;
  levelStart: FluencyLevel;
  levelEnd: FluencyLevel;
  totalQuestions: number;
  correctCount: number;
  accuracy: number;
  durationSec: number;
  completedAt: string;
  misconceptions: Record<string, number>;
  rapidGuessCount?: number;
  serverVerified?: boolean;
}

export interface StudentFluencyStatsDoc {
  studentCode: string;
  studentName?: string;
  className?: string;
  updatedAt: string;
  totalAttempts: number;
  totalCorrect: number;
  skills: Record<FluencySkillId, SkillProgressRecord>;
  recentSessions: FluencySessionSummary[];
}

export function createEmptySkillRecord(): SkillProgressRecord {
  return {
    level: 1,
    attempts: 0,
    correct: 0,
    accuracy: 0,
    currentStreak: 0,
    bestStreak: 0,
    totalTimeSec: 0,
    lastPracticedAt: null,
    topMisconceptions: {},
    rapidGuessCount: 0,
  };
}

export function createEmptyFluencyStats(
  studentCode: string,
  studentName?: string,
  className?: string
): StudentFluencyStatsDoc {
  return {
    studentCode,
    studentName: studentName || '',
    className: className || '',
    updatedAt: new Date().toISOString(),
    totalAttempts: 0,
    totalCorrect: 0,
    skills: {
      fractions: createEmptySkillRecord(),
      percentages: createEmptySkillRecord(),
      terms: createEmptySkillRecord(),
      expansion: createEmptySkillRecord(),
    },
    recentSessions: [],
  };
}

export const FLUENCY_COLLECTION = 'studentFluencyStats';

export function getRequiredAccuracyForLevel(level: FluencyLevel): number {
  return level <= 2 ? 100 : 90;
}
