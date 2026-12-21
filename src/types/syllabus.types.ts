/**
 * Canonical Syllabus Type Definitions (SSOT).
 */

export interface Subtopic {
  number: string;
  name: string;
  subtopicCode?: string;
  objectiveCount?: number;
  subjectiveCount?: number;
  testsCount?: number;
  tests?: any[];
  targetQuestions?: number;
  topicClassification?: string;
  /**
   * When true, this subtopic acts as its own independent Mastery Unit
   * (own quota, own mastery dot, own 2x6 practice sets).
   * When false/omitted (default), it groups under its parent Topic.
   */
  isStandaloneMastery?: boolean;
  [key: string]: any;
}

export interface Topic {
  number: string;
  name: string;
  topicNumber?: string;
  topic?: string;
  topicCode?: string;
  subject?: string;
  subtopics?: Subtopic[];
  objectiveCount?: number;
  subjectiveCount?: number;
  testsCount?: number;
  tests?: any[];
  textbookSets?: any[];
  targetQuestions?: number;
  [key: string]: any;
}

export interface Chapter {
  number: string | number;
  name: string;
  chapterNumber?: string | number;
  chapterName?: string;
  chapterCode?: string;
  topics?: Topic[];
  objectiveCount?: number;
  subjectiveCount?: number;
  testsCount?: number;
  tests?: any[];
  chapterExercises?: any[];
  totalTopicsCount?: number;
  conductedTopicsCount?: number;
  examStatus?: 'all_conducted' | 'partial_conducted' | 'unconducted' | string;
  [key: string]: any;
}

export interface SyllabusSubject {
  id: string;
  board: string;
  class: string | number;
  subject: string;
  subjectCode: string;
  chapters?: Chapter[];
  [key: string]: any;
}

export interface SyllabusSelectionTopicItem {
  chapterIdx?: number;
  subject: string;
  chapterName: string;
  chapterNumber: string;
  topic: string;
  topicNumber: string;
  topicCode?: string;
  objectiveCount?: number;
  subjectiveCount?: number;
  targetQuestions?: number;
  hasSubtopics?: boolean;
  [key: string]: any;
}

