import { evaluateQuestionAnswer, getOptionText, isMultipleChoiceType, parseAnswerList } from '@/lib/questionTypes';
import { QuestionType, OptionItem } from '@/types/question.types';

export class EvaluationService {
  /**
   * Evaluates if a student's answer is correct for a given question type
   */
  static evaluate(type: QuestionType, userAnswer: any, correctAnswer: any, options?: OptionItem[]): boolean {
    return evaluateQuestionAnswer(type, userAnswer, correctAnswer, options);
  }

  /**
   * Resolves a canonical correct answer representation from a question document.
   */
  static resolveCanonicalCorrect(questionDoc: any): {
    qType: string;
    isMultiple: boolean;
    canonicalCorrect: any;
    correctAnsText: string;
  } {
    const qType = questionDoc.type || 'OSC';
    const isMultiple = isMultipleChoiceType(qType);
    let canonicalCorrect: any = isMultiple
      ? (Array.isArray(questionDoc.correctAnswers) && questionDoc.correctAnswers.length > 0
          ? questionDoc.correctAnswers
          : (Array.isArray(questionDoc.correctAnswer)
              ? questionDoc.correctAnswer
              : (questionDoc.correctAnswer !== undefined && questionDoc.correctAnswer !== null
                  ? parseAnswerList(questionDoc.correctAnswer)
                  : [])))
      : (questionDoc.correctAnswer !== undefined && questionDoc.correctAnswer !== null && questionDoc.correctAnswer !== ''
          ? questionDoc.correctAnswer
          : (Array.isArray(questionDoc.correctAnswers) && questionDoc.correctAnswers.length > 0
              ? questionDoc.correctAnswers[0]
              : ''));

    // Invariant: In multi-choice questions, if correctAnswer in DB has fewer options than options marked isCorrect, infer from options
    if (isMultiple && Array.isArray(questionDoc.options) && questionDoc.options.length > 0) {
      const fromOpts = questionDoc.options
        .map((opt: any, idx: number) =>
          opt && typeof opt === 'object' && (opt.isCorrect || opt.correct) ? String.fromCharCode(65 + idx) : null
        )
        .filter(Boolean);
      if (fromOpts.length > 1 && (!Array.isArray(canonicalCorrect) || canonicalCorrect.length <= 1)) {
        canonicalCorrect = fromOpts;
      }
    }

    const correctAnsText = getOptionText(questionDoc, canonicalCorrect ?? '');
    return { qType, isMultiple, canonicalCorrect, correctAnsText };
  }
}
