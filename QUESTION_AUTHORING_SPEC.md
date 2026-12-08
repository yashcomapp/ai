# QUESTION_AUTHORING_SPEC.md

> Compact SSOT authoring specification for generating 100% compliant question batches for bulk import.

---

## 1. Exact Firestore Question JSON Schema (2-Vault SSOT)

### Core Fields

| Field | Type | Required | Allowed Values / Format |
| :--- | :--- | :--- | :--- |
| `questionCode` | `string` | Auto-assigned on import | `${boardCode}-${class}-${subjectCode}-${chapterNumber}-${topicNumber}-${typeCode}-${seq}` (e.g. `CBSE-8-MGP1-3-3.1-OSC-001`) |
| `topicCode` | `string` | Yes (or top-level) | Canonical leaf code in `syllabusTopicIndex` (e.g. `CBSE-8-MGP1-3-3.1`) |
| `type` | `CanonicalQuestionType` | Yes | Objective: `'OSC' \| 'OMC' \| 'OAR' \| 'OTF' \| 'ONE' \| 'OFB'`<br>Subjective: `'SDF' \| 'SLP' \| 'SSA' \| 'SSR' \| 'SSN' \| 'SLA' \| 'SLN'` |
| `vault` | `'exam' \| 'practice'` | Yes | Strictly `'exam'` or `'practice'`. Legacy `'foundation'`/`'mock'` normalize to `'practice'`. |
| `examCategory` | `'standard' \| 'practice'` | Auto-aligned | Enforced by `questions.ts`: `'practice'` when `vault === 'practice'`, `'standard'` when `vault === 'exam'`. |
| `difficulty` | `'easy' \| 'medium' \| 'hard'` | Yes | Strictly lowercase `'easy' \| 'medium' \| 'hard'`. |
| `bloomLevel` | `BloomLevel` | Yes | `'Remember' \| 'Understand' \| 'Apply' \| 'Analyze' \| 'Evaluate' \| 'Create'` |
| `text` | `string` | Yes | Non-empty question stem. For `OAR`, may omit if `assertion` + `reason` are set, or combine both. |
| `options` | `string[] \| OptionObject[]` | For `OSC`, `OMC`, `OTF`, `OAR` | Plain strings (preferred) or `{ text: string, isCorrect?: boolean }`. `OAR` uses the 4 canonical A/B/C/D statements (`DEFAULT_ASSERTION_REASON_OPTIONS`). |
| `correctAnswer` | `string \| number` | For `OSC`, `OAR`, `OTF`, `ONE`, `OFB` | `OSC`/`OTF`: exact verbatim string matching one item in `options`.<br>`OAR`: `'A' \| 'B' \| 'C' \| 'D'`.<br>`ONE`: clean numeric string (e.g. `'24.5'`, `'12'`).<br>`OFB`: exact blank fill string. |
| `correctAnswers` | `string[]` | For `OMC` | Array of exact verbatim strings matching items in `options` (2+ correct choices). |
| `numericalValue` | `number` | Recommended for `ONE` | Numeric value matching `correctAnswer` within `±0.05` tolerance. |
| `assertion` | `string` | Required for `OAR` | Assertion `(A)` statement text. |
| `reason` | `string` | Required for `OAR` | Reason `(R)` statement text. |
| `solution` | `string` | Yes | Step-by-step worked solution. Aliased/mirrored to `explanation`. For `ONE`, end with `Correct Answer is <value>`. |
| `explanation` | `string` | Optional | Mirrored from `solution` if omitted. |
| `subject` | `string` | Yes | Official subject name (e.g. `'Mathematics'`, `'Science'`). |
| `board` / `boardCode` | `string` | Derived from `topicCode` | `boardCode`: `'CBSE' \| 'MH'`. |
| `class` | `string` | Derived from `topicCode` | `'8' \| '9' \| '10'`. |
| `conceptTag` | `string` | Recommended | Concise subtopic/concept label (defaults to `topicName`). |
| `marks` | `number` | Auto-defaulted | `OSC`/`OMC`/`OAR`/`OTF`/`ONE`/`OFB`/`SLA`/`SLN`: `4`; `SSA`/`SSR`/`SSN`: `2`; `SDF`/`SLP`: `1`. |
| `keywords` | `string[]` | Optional (Subjective) | Grading keywords for subjective evaluation. |
| `answerLines` | `Array<{ lineNo: number; text: string }>` | Optional (Subjective) | Model answer lines for subjective types. |
| `steps` | `Array<{ description: string; marks: number }>` | Optional (Subjective) | Step-marking rubric for subjective types. |
| `imageUrl` / `requiresFigure` | `string` / `boolean` | Optional | Must be present (or inline `<svg>`) if stem references a diagram/figure. |

### Canonical Type Codes & Default Marks
- **Objective (4 marks each):** `OSC` (Single Choice MCQ), `OMC` (Multiple Choice MCQ), `OAR` (Assertion & Reason), `OTF` (True/False), `OFB` (Fill in the Blanks), `ONE` (Numerical Objective, `±0.05` tolerance).
- **Subjective:** `SDF` (Definition, 1m), `SLP` (Laws & Principles, 1m), `SSA` (Short Answer, 2m), `SSR` (Scientific Reasoning, 2m), `SSN` (Numerical Short, 2m), `SLA` (Long Answer, 4m), `SLN` (Numerical Long, 4m).

### LaTeX / KaTeX Rules
- Inline math: `\(...\)` (in JSON strings: `"\\(...\\)"`).
- Display math: `\[...\]` (in JSON strings: `"\\[...\\]"`).
- Chemical formulas: `\ce{...}` (in JSON strings: `"\\ce{H2SO4}"`).
- Double-escape all LaTeX backslashes in JSON (`\\frac`, `\\sqrt`, `\\times`, `\\pi`, `\\theta`, `^\\circ`).

---

## 2. Target Quotas, Distribution & Hard Validation Rules

### Per-Topic 2-Vault Quota (65 Questions Total)
- **`exam` vault:** **35 questions** (classroom exams & official tests).
- **`practice` vault:** **30 questions** (adaptive student practice; includes merged high-rigor foundation/Olympiad questions).

### Practice & Foundation/Mock Distribution Targets
1. **Sincerity-Proof Practice (`PracticeService.selectSincerePracticeSet`):**
   - Penalties applied during selection: `easy` difficulty (`-45`), `Remember` Bloom (`-35`), `OTF` True/False (`-110`), `OFB` (`-18`).
   - **Recommended `practice` vault mix (30 Qs):**
     - **0% `easy`**, **~40% `medium`** (`Understand` / `Apply`), **~60% `hard`** (`Apply` / `Analyze` / `Evaluate` / `Create`).
     - **0 `OTF` / `OFB`**; focus on `OSC` (~10), `OAR` (~7), `OMC` (~7), `ONE` (~6 on quantitative topics, else `OSC`/`OAR`/`OMC`).
     - Satisfies Set 1 (2 Conceptual `medium` + 2 Analytical `OAR`/`OMC` + 2 Boss `hard`) and Set 2 High-Performer (`>= 70%` mastery → 3 `hard` `Analyze`/`Evaluate`/`Create` questions).
2. **Foundation / Mock Exam Sourcing (`generate.ts`):**
   - Foundation/Mock exams (`isMasteryExempt: true`) pull **only `hard` OR non-`easy` higher-order (`Analyze`, `Evaluate`, `Create`)** questions across **both `exam` and `practice`** vaults.

### Hard Validation Rules (Zero-Tolerance)
- **`validateQuestion` (`src/lib/questionTypes.ts`):**
  - Non-empty `text`.
  - Rejects synthetic/placeholder patterns (`[cite: ...]`, `Option A`, `variant N`, `High-rigor competitive problem`, `Given primary variable =`, etc.).
  - Rejects phantom figure references (`"as shown in the figure"`, `"refer to the diagram"`, etc.) unless `imageUrl`, `figureUrl`, `figureSvg`, or `<svg>` is present.
  - Validates `<svg>` vertex labels against stem polygon names and checks `<text>` coordinates for label collisions (`dx < 16 && dy < 12`).
  - Rejects duplicate or near-identical options (`areOptionsTooSimilar`).
- **`getQuestionSsotDefects` (`src/lib/syllabusStats.ts`) & `validateQuestionCurriculum` (`src/lib/curriculumGuard.ts`):**
  - Valid `vault` (`exam` | `practice`), mandatory `solution` / `explanation` / `answerLines`.
  - Enforces Classes 8–10 NCERT/Balbharti ceiling; blocks university/GATE/JEE-Adv terms (`differential equations`, `Navier-Stokes`, `Hamiltonian`, `Schrodinger`, `Lorentz`, `Gibbs free energy`, `crystal field splitting`, etc.).
- **`evaluateQuestionConsistency` (`src/app/api/admin/questions/handlers/auditConsistency.ts`):**
  - Blocks `ONE` on purely qualitative topics (`isTopicPurelyQualitative`).
  - Flags `ONE` where `Correct Answer is <num>` in `solution` disagrees with `numericalValue` or `correctAnswer` (`> 0.05`).
  - Flags option `isCorrect` flags contradicting `correctAnswer`.
- **Anti-Lazy Distractor & Deduplication Rules (`create-qb` & `questionSimilarity.ts`):**
  - Zero `"All of the above"`, `"None of the above"`, `"None of these"`, `"Both A and B"`.
  - Randomize correct answer positions evenly across A/B/C/D (~25% each).
  - `areQuestionsTooSimilar` blocks near-duplicate stems, number-swapped clones, or template variants against both the batch and existing Firestore questions in the same `topicCode`.

---

## 3. Code & Document ID Conventions

- **`topicCode`:** `${boardCode}-${class}-${subjectCode}-${chapterNumber}-${topicNumber}`
  - Example: `CBSE-8-MGP1-3-3.1` or `MH-10-SCIT1-1-1.1`.
  - Must exist in `syllabusTopicIndex` and have `hasSubtopics !== true` (questions attach only to leaf topics/subtopics).
- **`questionCode` & Firestore Document ID:** `${topicCode}-${typeCode}-${sequence}`
  - `sequence` is a 3-digit zero-padded integer (`001`, `002`, ...), e.g., `CBSE-8-MGP1-3-3.1-OSC-001`.
  - Document ID in `questions` collection **equals** `questionCode`.
  - Sequence numbers are reserved transactionally from `questionCounters/{topicCode}-{typeCode}` (`nextSequence`) during import so new batches never collide with existing questions.

---

## 4. 4 Gold-Standard JSON Examples

```json
[
  {
    "topicCode": "CBSE-8-MGP1-3-3.1",
    "type": "OSC",
    "vault": "practice",
    "difficulty": "medium",
    "bloomLevel": "Understand",
    "subject": "Mathematics",
    "text": "A student claims that every concave polygon with \\(n\\) sides still has an interior angle sum of \\((n - 2) \\times 180^\\circ\\), whereas another claims the exterior angle sum rule fails for concave polygons. Which statement is mathematically accurate?",
    "options": [
      "Both the interior angle sum and the algebraic sum of exterior angles remain invariant for simple concave polygons",
      "The interior angle sum increases by \\(180^\\circ\\) for every reflex interior angle present",
      "Only convex polygons satisfy the \\((n - 2) \\times 180^\\circ\\) interior angle sum formula",
      "Concave polygons cannot be triangulated from any vertex, so no general angle sum exists"
    ],
    "correctAnswer": "Both the interior angle sum and the algebraic sum of exterior angles remain invariant for simple concave polygons",
    "solution": "Any simple \\(n\\)-gon (convex or concave) can be partitioned into \\(n - 2\\) triangles, so its interior angle sum is always \\((n - 2) \\times 180^\\circ\\). Counting signed exterior turns around the boundary still sums to \\(360^\\circ\\).",
    "conceptTag": "Angle Sum Property of Simple Polygons"
  },
  {
    "topicCode": "CBSE-8-MGP1-3-3.1",
    "type": "OMC",
    "vault": "practice",
    "difficulty": "hard",
    "bloomLevel": "Analyze",
    "subject": "Mathematics",
    "text": "For a regular \\(n\\)-sided polygon whose each interior angle is an integer multiple of \\(15^\\circ\\) and strictly greater than \\(120^\\circ\\), which of the following values of \\(n\\) are possible?",
    "options": [
      "\\(n = 8\\)",
      "\\(n = 9\\)",
      "\\(n = 12\\)",
      "\\(n = 24\\)"
    ],
    "correctAnswers": ["\\(n = 8\\)", "\\(n = 12\\)", "\\(n = 24\\)"],
    "solution": "Interior angle \\(I = 180^\\circ - \\frac{360^\\circ}{n} > 120^\\circ \\implies \\frac{360^\\circ}{n} < 60^\\circ \\implies n > 6\\). Also \\(I\\) must be a multiple of \\(15^\\circ\\), so the exterior angle \\(E = \\frac{360^\\circ}{n}\\) must be a multiple of \\(15^\\circ\\). Testing divisors of 360 with \\(n > 6\\): for \\(n = 8\\), \\(E = 45^\\circ\\) (valid); for \\(n = 9\\), \\(E = 40^\\circ\\) (not a multiple of 15); for \\(n = 12\\), \\(E = 30^\\circ\\) (valid); for \\(n = 24\\), \\(E = 15^\\circ\\) (valid).",
    "conceptTag": "Regular Polygon Interior-Exterior Angle Divisibility"
  },
  {
    "topicCode": "CBSE-8-MGP1-3-3.1",
    "type": "OAR",
    "vault": "practice",
    "difficulty": "hard",
    "bloomLevel": "Evaluate",
    "subject": "Mathematics",
    "assertion": "There exists no regular polygon whose each interior angle measures \\(145^\\circ\\).",
    "reason": "For any regular \\(n\\)-gon, the exterior angle \\(180^\\circ - I\\) must divide \\(360^\\circ\\) evenly with quotient \\(n \\ge 3\\).",
    "text": "Assertion (A): There exists no regular polygon whose each interior angle measures \\(145^\\circ\\).\nReason (R): For any regular \\(n\\)-gon, the exterior angle \\(180^\\circ - I\\) must divide \\(360^\\circ\\) evenly with quotient \\(n \\ge 3\\).",
    "options": [
      "Both Assertion (A) and Reason (R) are true, and Reason (R) is the correct explanation of Assertion (A).",
      "Both Assertion (A) and Reason (R) are true, but Reason (R) is NOT the correct explanation of Assertion (A).",
      "Assertion (A) is true, but Reason (R) is false.",
      "Assertion (A) is false, but Reason (R) is true."
    ],
    "correctAnswer": "A",
    "solution": "If \\(I = 145^\\circ\\), the exterior angle is \\(180^\\circ - 145^\\circ = 35^\\circ\\). Since \\(\\frac{360}{35} = \\frac{72}{7}\\) is not an integer, no such regular polygon exists. Thus both (A) and (R) are true, and (R) directly explains (A).",
    "conceptTag": "Existence Criterion for Regular Polygons"
  },
  {
    "topicCode": "CBSE-8-MGP1-3-3.1",
    "type": "ONE",
    "vault": "practice",
    "difficulty": "hard",
    "bloomLevel": "Apply",
    "subject": "Mathematics",
    "text": "Two regular polygons have the number of sides in the ratio \\(1 : 2\\), and the ratio of their interior angles is \\(3 : 4\\). Find the number of sides of the polygon with more sides.",
    "options": [],
    "correctAnswer": "10",
    "numericalValue": 10,
    "solution": "Let the polygons have \\(n\\) and \\(2n\\) sides. Their interior angles are \\(\\frac{(n - 2)180}{n}\\) and \\(\\frac{(2n - 2)180}{2n}\\). Given their ratio is \\(3 : 4\\): \\[\\frac{(n - 2)/n}{(2n - 2)/(2n)} = \\frac{3}{4} \\implies \\frac{2(n - 2)}{2n - 2} = \\frac{3}{4} \\implies 4(n - 2) = 3(n - 1) \\implies n = 5.\\] The polygon with more sides has \\(2n = 10\\) sides. Correct Answer is 10.",
    "conceptTag": "Ratio of Regular Polygon Interior Angles"
  }
]
```

---

## 5. Bulk Import Format & 0-Token Validator Script

### Accepted Bulk Import JSON Shapes
1. **Object wrapper (recommended):**
   ```json
   {
     "topicCode": "CBSE-8-MGP1-3-3.1",
     "questions": [ { ... }, { ... } ]
   }
   ```
2. **Flat array:** `[ { "topicCode": "CBSE-8-MGP1-3-3.1", ... }, ... ]`

### Standalone CLI Validator & Importer (`scripts/import-questions.ts`)
- **Dry-run validation (0 writes):**
  ```bash
  npx tsx scripts/import-questions.ts path/to/batch.json --dry-run
  ```
- **Live import (atomic fail-fast):**
  ```bash
  npx tsx scripts/import-questions.ts path/to/batch.json
  ```
- **Behavior:**
  1. Validates every item against `validateQuestion`, `getQuestionSsotDefects` (`validateQuestionCurriculum`), `evaluateQuestionConsistency`, `isTopicPurelyQualitative`, anti-lazy distractor & duplicate option checks, and intra-batch `areQuestionsTooSimilar`.
  2. Verifies `topicCode` is a leaf in `syllabusTopicIndex` (`hasSubtopics !== true`) and checks `areQuestionsTooSimilar` against all existing Firestore questions in that `topicCode`.
  3. **Fails fast** with per-question error reasons if any item fails (zero Firestore writes).
  4. When 100% pass (and `--dry-run` is not set), reserves sequence numbers in `questionCounters` transactionally, batch-writes to `questions`, and calls `syncTopicCountsToSyllabus`.
