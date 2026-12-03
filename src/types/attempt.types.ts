export interface ProctoringViolations {
  noFace: number;
  multipleFaces: number;
  lookingAway: number;
  headMovement: number;
  cellPhone?: number;
}

export interface ViolationLogEntry {
  type: string;
  reason: string;
  timestamp: string;
  category?: 'tab' | 'proctoring';
}

export interface QuestionDetail {
  id?: string;
  questionId?: string;
  questionCode: string;
  questionText: string;
  type?: string;
  options?: any[];
  userAnswer: string;
  rawAnswer?: any;
  isDisputed?: boolean;
  correctAnswer: any;
  solution?: string;
  isAttempted: boolean;
  isCorrect: boolean;
  timeSpentSeconds: number;
  marks: number;
  keywords?: string[];
}

export interface ExamAttempt {
  id?: string;
  examId: string;
  examName: string;
  subject: string;
  chapter: string;
  studentCode: string;
  studentId: string;
  studentName: string;
  score: number;
  totalMarks: number;
  percentage: number;
  durationSpent: number;
  completedAt: any;
  createdAt: any;
  tabViolations?: number;
  proctoringViolations?: ProctoringViolations;
  violationLogs?: ViolationLogEntry[];
  userAgent?: string;
  deviceType?: 'mobile' | 'desktop';
}

export interface ExamReview {
  id?: string;
  examId: string;
  examName: string;
  subject: string;
  chapter: string;
  studentCode: string;
  studentId: string;
  studentName: string;
  score: number;
  totalMarks: number;
  percentage: number;
  durationSpent: number;
  tabViolations: number;
  proctoringViolations: ProctoringViolations;
  violationLogs?: ViolationLogEntry[];
  userAgent?: string;
  deviceType?: 'mobile' | 'desktop';
  wrongAnswers: { questionText: string; userAnswer: string; correctAnswer: any }[];
  unattemptedQuestions: { questionText: string; correctAnswer: any }[];
  questionDetails: QuestionDetail[];
  startedAt: any;
  completedAt: any;
  status: 'pending' | 'reviewed';
}
