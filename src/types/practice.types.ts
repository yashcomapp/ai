export interface TopicMasteryRecord {
  studentCode: string;
  topicCode: string;
  mastery: number;
  confidence: number;
  questionsAttempted: number;
  questionsCorrect: number;
  questionsWrong: number;
  weightedPointsEarned: number;
  weightedPointsPossible: number;
  lastExamCode: string;
  questionHistory?: { questionId: string; seenAt: any; wasCorrect: boolean }[];
  cooldownUntil?: any;
  practiceQuestionsAttempted?: number;
  examQuestionsAttempted?: number;
  practiceCount?: number;
  topicClassification?: string;
  targetQuestions?: number;
  setsRequired?: number;
  questionsPerSet?: number;
  requiredConfidence?: number;
  lastRevisedAt?: any;
  srsStage?: number;
  createdAt: any;
  updatedAt?: any;
}

export interface TopicRecommendation {
  topicCode: string;
  topicName: string;
  mastery: number;
  confidence: number;
  category: 'needsAttention' | 'continuePractice' | 'revision';
}
