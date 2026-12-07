import { TopicMasteryRecord } from '@/types/practice.types';
import { StudentRepository } from './student.repository';

export class PracticeRepository {
  /**
   * Retrieves a specific topic mastery record for a student.
   */
  static async getTopicMastery(studentCode: string, topicCode: string): Promise<TopicMasteryRecord | null> {
    return StudentRepository.getTopicMastery(studentCode, topicCode) as Promise<TopicMasteryRecord | null>;
  }
}
