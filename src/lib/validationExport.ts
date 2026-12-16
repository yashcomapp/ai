export interface ValidationErrorCategory {
  key: string;
  label: string;
  slug: string;
}

export interface ValidationErrorItem {
  index: number;
  qNum: number;
  error: string;
  question: any;
}

export interface SegregatedErrorGroup extends ValidationErrorCategory {
  items: ValidationErrorItem[];
  questionIndices: number[];
}

const ERROR_CATEGORY_RULES: { test: RegExp; category: ValidationErrorCategory }[] = [
  {
    test: /duplicates or is a loop\/template variant of existing|exceeds the max \d+ same-template/i,
    category: { key: 'db_duplicate', label: 'Database Duplicate / Existing', slug: 'db-duplicate' },
  },
  {
    test: /\[HIERARCHY GUARD\]/i,
    category: { key: 'hierarchy_guard', label: 'Syllabus / Topic Hierarchy Guard', slug: 'hierarchy-guard' },
  },
  {
    test: /loop\/template variant/i,
    category: { key: 'loop_template', label: 'Loop / Repeated Template (>3)', slug: 'loop-template' },
  },
  {
    test: /duplicate question detected|near-duplicate/i,
    category: { key: 'duplicate_question', label: 'Duplicate Question', slug: 'duplicate-question' },
  },
  {
    test: /figure label mismatch/i,
    category: { key: 'figure_label_mismatch', label: 'Figure Label Mismatch', slug: 'figure-label-mismatch' },
  },
  {
    test: /overlapping svg labels/i,
    category: { key: 'overlapping_svg_labels', label: 'Overlapping SVG Labels', slug: 'overlapping-svg-labels' },
  },
  {
    test: /figure svg answer leakage/i,
    category: { key: 'figure_svg_leakage', label: 'SVG Answer Leakage', slug: 'svg-answer-leakage' },
  },
  {
    test: /phantom figure reference/i,
    category: { key: 'phantom_figure', label: 'Phantom Figure Reference', slug: 'phantom-figure-reference' },
  },
  {
    test: /malformed or unclosed latex/i,
    category: { key: 'malformed_latex', label: 'Malformed LaTeX', slug: 'malformed-latex' },
  },
  {
    test: /duplicate or near-identical options/i,
    category: { key: 'duplicate_options', label: 'Duplicate / Near-Identical Options', slug: 'duplicate-options' },
  },
  {
    test: /option length cheat|imbalance/i,
    category: { key: 'option_length_imbalance', label: 'Option Length Imbalance', slug: 'option-length-imbalance' },
  },
  {
    test: /non-academic|boilerplate option|cost filler/i,
    category: { key: 'non_academic_option', label: 'Non-Academic / Boilerplate Option', slug: 'non-academic-option' },
  },
  {
    test: /missing step-by-step solution/i,
    category: { key: 'missing_solution', label: 'Missing Solution / Explanation', slug: 'missing-solution' },
  },
  {
    test: /missing correct answer|does not match any items|contradicts correctanswers|corrupted options|missing question text|placeholder text/i,
    category: { key: 'invalid_answer_options', label: 'Missing / Invalid Answer or Options', slug: 'invalid-answer-options' },
  },
  {
    test: /synthetic\/placeholder/i,
    category: { key: 'synthetic_placeholder', label: 'Synthetic / Placeholder Content', slug: 'synthetic-placeholder' },
  },
  {
    test: /curriculum|invented numerical|qualitative|school-level/i,
    category: { key: 'curriculum_guard', label: 'Curriculum Guard', slug: 'curriculum-guard' },
  },
  {
    test: /batch oar check|oar answer-key skew/i,
    category: { key: 'batch_oar_skew', label: 'Batch OAR Answer-Key Skew', slug: 'batch-oar-skew' },
  },
];

const OTHER_CATEGORY: ValidationErrorCategory = {
  key: 'other',
  label: 'Other Validation Issues',
  slug: 'other-issues',
};

export function stripQuestionNumberPrefix(errorMsg: string): string {
  return errorMsg.replace(/^Q\d+:\s*/, '').trim();
}

export function classifyValidationError(errorMsg: string): ValidationErrorCategory {
  const clean = stripQuestionNumberPrefix(errorMsg);
  for (const rule of ERROR_CATEGORY_RULES) {
    if (rule.test.test(clean)) {
      return rule.category;
    }
  }
  return OTHER_CATEGORY;
}

export function groupValidationErrorsByCategory(errorItems: ValidationErrorItem[]): SegregatedErrorGroup[] {
  const map = new Map<string, SegregatedErrorGroup>();

  for (const item of errorItems) {
    const cat = classifyValidationError(item.error);
    let group = map.get(cat.key);
    if (!group) {
      group = {
        ...cat,
        items: [],
        questionIndices: [],
      };
      map.set(cat.key, group);
    }
    group.items.push(item);
    if (!group.questionIndices.includes(item.index)) {
      group.questionIndices.push(item.index);
    }
  }

  return Array.from(map.values()).sort((a, b) => b.items.length - a.items.length);
}

function buildCommentedQuestion(
  q: any,
  qNum: number,
  errorsForQuestion: string[]
) {
  const categories = Array.from(
    new Set(errorsForQuestion.map((err) => classifyValidationError(err).label))
  );
  return {
    ...q,
    _questionNumber: qNum,
    _errorCategories: categories,
    _validationComments: errorsForQuestion.map((err) => stripQuestionNumberPrefix(err)),
  };
}

export function buildIssueQuestionsExportPayload(
  questions: any[],
  errorItems: ValidationErrorItem[],
  options?: { categoryKey?: string; segregated?: boolean }
) {
  // Collect all error messages per question index
  const errorsByIdx = new Map<number, string[]>();
  for (const item of errorItems) {
    const list = errorsByIdx.get(item.index) || [];
    list.push(item.error);
    errorsByIdx.set(item.index, list);
  }

  if (options?.segregated) {
    const groups = groupValidationErrorsByCategory(errorItems);
    const segregatedByError: Record<string, any[]> = {};

    for (const group of groups) {
      segregatedByError[group.label] = group.questionIndices
        .filter((idx) => questions[idx] !== undefined)
        .map((idx) =>
          buildCommentedQuestion(
            questions[idx],
            idx + 1,
            errorsByIdx.get(idx) || []
          )
        );
    }

    return {
      exportedAt: new Date().toISOString(),
      totalIssueQuestions: errorsByIdx.size,
      totalValidationIssues: errorItems.length,
      segregatedByError,
    };
  }

  if (options?.categoryKey) {
    const groups = groupValidationErrorsByCategory(errorItems);
    const targetGroup = groups.find((g) => g.key === options.categoryKey);
    if (!targetGroup) return [];

    return targetGroup.questionIndices
      .filter((idx) => questions[idx] !== undefined)
      .map((idx) =>
        buildCommentedQuestion(
          questions[idx],
          idx + 1,
          errorsByIdx.get(idx) || []
        )
      );
  }

  const sortedIndices = Array.from(errorsByIdx.keys()).sort((a, b) => a - b);
  return sortedIndices
    .filter((idx) => questions[idx] !== undefined)
    .map((idx) =>
      buildCommentedQuestion(
        questions[idx],
        idx + 1,
        errorsByIdx.get(idx) || []
      )
    );
}
