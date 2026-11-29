// scripts/variation_topics/topic_7_2_3.js
const { makeOSC, makeOAR } = require('../build_variation_practice_questions');

const topicCode = 'MH-8-MTH-7-7.2.3';
const subtopic = 'Solving missing values in tables';

const questions = [
  // 1. Easy
  makeOSC({
    topicCode,
    subtopic,
    difficulty: 'easy',
    bloomsTaxonomy: 'understand',
    text: 'In the following direct variation table between \\(x\\) and \\(y\\), find the missing value \\(p\\):\n\n| \\(x\\) | \\(4\\) | \\(7\\) |\n|---|---|---|\n| \\(y\\) | \\(28\\) | \\(p\\) |',
    options: [
      '\\(42\\)',
      '\\(45\\)',
      '\\(49\\)',
      '\\(56\\)'
    ],
    correctAnswer: 'C',
    solution: '**Part 1: Concept & Formula Grounding**\nFor direct variation, the quotient \\(\\frac{y}{x}\\) is constant: \\(\\frac{y_1}{x_1} = \\frac{y_2}{x_2} = k\\).\n\n**Part 2: Step-by-Step Mathematical Derivation**\n1. Find constant ratio \\(k\\):\n\\[k = \\frac{28}{4} = 7\\]\n2. Solve for \\(p\\):\n\\[p = k \\times 7 = 7 \\times 7 = 49\\]\n\n**Part 3: Final Conclusion & Option Mapping**\nThe missing value is \\(49\\), which corresponds to option C.'
  }),

  // 2. Easy
  makeOSC({
    topicCode,
    subtopic,
    difficulty: 'easy',
    bloomsTaxonomy: 'understand',
    text: 'In the following inverse variation table between \\(a\\) and \\(b\\), determine the missing value \\(q\\):\n\n| \\(a\\) | \\(6\\) | \\(9\\) |\n|---|---|---|\n| \\(b\\) | \\(24\\) | \\(q\\) |',
    options: [
      '\\(14\\)',
      '\\(16\\)',
      '\\(18\\)',
      '\\(20\\)'
    ],
    correctAnswer: 'B',
    solution: '**Part 1: Concept & Formula Grounding**\nIn an inverse variation table, the product of corresponding values in each column is constant: \\(a_1 b_1 = a_2 b_2 = k\\).\n\n**Part 2: Step-by-Step Mathematical Derivation**\n1. Find constant product \\(k\\):\n\\[k = 6 \\times 24 = 144\\]\n2. Solve for \\(q\\):\n\\[9 \\times q = 144 \\implies q = \\frac{144}{9} = 16\\]\n\n**Part 3: Final Conclusion & Option Mapping**\nThe missing value is \\(16\\), which is option B.'
  }),

  // 3. Easy
  makeOSC({
    topicCode,
    subtopic,
    difficulty: 'easy',
    bloomsTaxonomy: 'understand',
    text: 'Consider the following table of corresponding values:\n\n| \\(x\\) | \\(3\\) | \\(5\\) | \\(8\\) |\n|---|---|---|---|\n| \\(y\\) | \\(40\\) | \\(24\\) | \\(15\\) |\n\nWhat is the type of variation and the constant of variation \\(k\\)?',
    options: [
      'Direct variation with \\(k = 13.33\\)',
      'Inverse variation with \\(k = 120\\)',
      'Direct variation with \\(k = 120\\)',
      'Inverse variation with \\(k = 60\\)'
    ],
    correctAnswer: 'B',
    solution: '**Part 1: Concept & Formula Grounding**\nCheck whether the ratio \\(\\frac{y}{x}\\) or the product \\(x \\times y\\) is invariant across all columns.\n\n**Part 2: Step-by-Step Mathematical Derivation**\n1. Column 1: \\(3 \\times 40 = 120\\)\n2. Column 2: \\(5 \\times 24 = 120\\)\n3. Column 3: \\(8 \\times 15 = 120\\)\n4. Because the product is constant (\\(xy = 120\\)), this represents inverse variation with \\(k = 120\\).\n\n**Part 3: Final Conclusion & Option Mapping**\nThe relationship is inverse variation with \\(k = 120\\), matching option B.'
  }),

  // 4. Easy
  makeOSC({
    topicCode,
    subtopic,
    difficulty: 'easy',
    bloomsTaxonomy: 'understand',
    text: 'In an inverse variation table where \\(xy = 72\\), what is the missing input value \\(m\\)?\n\n| \\(x\\) | \\(4\\) | \\(m\\) | \\(12\\) |\n|---|---|---|---|\n| \\(y\\) | \\(18\\) | \\(9\\) | \\(6\\) |',
    options: [
      '\\(6\\)',
      '\\(8\\)',
      '\\(10\\)',
      '\\(14\\)'
    ],
    correctAnswer: 'B',
    solution: '**Part 1: Concept & Formula Grounding**\nFor any column in an inverse variation table, \\(x \\times y = k\\).\n\n**Part 2: Step-by-Step Mathematical Derivation**\n1. The constant product is \\(k = 72\\).\n2. For the second column:\n\\[m \\times 9 = 72 \\implies m = \\frac{72}{9} = 8\\]\n\n**Part 3: Final Conclusion & Option Mapping**\nThe value of \\(m\\) is \\(8\\), corresponding to option B.'
  }),

  // 5. Medium
  makeOSC({
    topicCode,
    subtopic,
    difficulty: 'medium',
    bloomsTaxonomy: 'apply',
    text: 'The variables \\(x\\) and \\(y\\) are in inverse variation in the table below. Find the values of \\(p\\) and \\(q\\):\n\n| \\(x\\) | \\(12\\) | \\(16\\) | \\(p\\) |\n|---|---|---|---|\n| \\(y\\) | \\(20\\) | \\(q\\) | \\(10\\) |',
    options: [
      '\\(p = 20\\) and \\(q = 14\\)',
      '\\(p = 24\\) and \\(q = 15\\)',
      '\\(p = 24\\) and \\(q = 16\\)',
      '\\(p = 28\\) and \\(q = 15\\)'
    ],
    correctAnswer: 'B',
    solution: '**Part 1: Concept & Formula Grounding**\nEach column satisfies the inverse variation invariant \\(xy = k\\).\n\n**Part 2: Step-by-Step Mathematical Derivation**\n1. Find constant product \\(k\\) from column 1:\n\\[k = 12 \\times 20 = 240\\]\n2. For column 2:\n\\[16 \\times q = 240 \\implies q = \\frac{240}{16} = 15\\]\n3. For column 3:\n\\[p \\times 10 = 240 \\implies p = \\frac{240}{10} = 24\\]\n\n**Part 3: Final Conclusion & Option Mapping**\nThus, \\(p = 24\\) and \\(q = 15\\), which is option B.'
  }),

  // 6. Medium
  makeOSC({
    topicCode,
    subtopic,
    difficulty: 'medium',
    bloomsTaxonomy: 'apply',
    text: 'In an inverse variation table connecting \\(x\\) and \\(y\\), find the value of \\(a + b\\):\n\n| \\(x\\) | \\(5\\) | \\(20\\) | \\(a\\) |\n|---|---|---|---|\n| \\(y\\) | \\(36\\) | \\(b\\) | \\(6\\) |',
    options: [
      '\\(36\\)',
      '\\(39\\)',
      '\\(42\\)',
      '\\(45\\)'
    ],
    correctAnswer: 'B',
    solution: '**Part 1: Concept & Formula Grounding**\nIn inverse variation, \\(xy = k\\) for all pairs.\n\n**Part 2: Step-by-Step Mathematical Derivation**\n1. Find constant product \\(k\\):\n\\[k = 5 \\times 36 = 180\\]\n2. Solve for \\(b\\):\n\\[20 \\times b = 180 \\implies b = \\frac{180}{20} = 9\\]\n3. Solve for \\(a\\):\n\\[a \\times 6 = 180 \\implies a = \\frac{180}{6} = 30\\]\n4. Compute the sum \\(a + b\\):\n\\[a + b = 30 + 9 = 39\\]\n\n**Part 3: Final Conclusion & Option Mapping**\nThe sum \\(a + b = 39\\), matching option B.'
  }),

  // 7. Medium
  makeOSC({
    topicCode,
    subtopic,
    difficulty: 'medium',
    bloomsTaxonomy: 'apply',
    text: 'In the following direct variation table between \\(u\\) and \\(v\\), determine the value of \\(x + y\\):\n\n| \\(u\\) | \\(8\\) | \\(14\\) | \\(x\\) |\n|---|---|---|---|\n| \\(v\\) | \\(52\\) | \\(y\\) | \\(117\\) |',
    options: [
      '\\(105\\)',
      '\\(109\\)',
      '\\(112\\)',
      '\\(118\\)'
    ],
    correctAnswer: 'B',
    solution: '**Part 1: Concept & Formula Grounding**\nFor direct variation, the quotient \\(\\frac{v}{u} = k\\) is constant.\n\n**Part 2: Step-by-Step Mathematical Derivation**\n1. Find ratio \\(k\\):\n\\[k = \\frac{52}{8} = 6.5\\]\n2. Solve for \\(y\\):\n\\[y = 14 \\times 6.5 = 91\\]\n3. Solve for \\(x\\):\n\\[x = \\frac{117}{6.5} = \\frac{1170}{65} = 18\\]\n4. Calculate the sum \\(x + y\\):\n\\[x + y = 18 + 91 = 109\\]\n\n**Part 3: Final Conclusion & Option Mapping**\nThe sum \\(x + y\\) is \\(109\\), corresponding to option B.'
  }),

  // 8. Medium
  makeOSC({
    topicCode,
    subtopic,
    difficulty: 'medium',
    bloomsTaxonomy: 'apply',
    text: 'The variables \\(p\\) and \\(q\\) vary inversely according to the table below. Find the values of \\(r\\) and \\(s\\):\n\n| \\(p\\) | \\(2.5\\) | \\(4.0\\) | \\(r\\) |\n|---|---|---|---|\n| \\(q\\) | \\(16\\) | \\(s\\) | \\(8\\) |',
    options: [
      '\\(r = 5.0\\) and \\(s = 10\\)',
      '\\(r = 5.0\\) and \\(s = 12\\)',
      '\\(r = 6.0\\) and \\(s = 10\\)',
      '\\(r = 4.5\\) and \\(s = 9.5\\)'
    ],
    correctAnswer: 'A',
    solution: '**Part 1: Concept & Formula Grounding**\nInverse variation constant \\(k = pq\\).\n\n**Part 2: Step-by-Step Mathematical Derivation**\n1. Find constant product \\(k\\):\n\\[k = 2.5 \\times 16 = 40\\]\n2. Solve for \\(s\\):\n\\[4.0 \\times s = 40 \\implies s = \\frac{40}{4} = 10\\]\n3. Solve for \\(r\\):\n\\[r \\times 8 = 40 \\implies r = \\frac{40}{8} = 5.0\\]\n\n**Part 3: Final Conclusion & Option Mapping**\nThus, \\(r = 5.0\\) and \\(s = 10\\), which matches option A.'
  }),

  // 9. Medium
  makeOSC({
    topicCode,
    subtopic,
    difficulty: 'medium',
    bloomsTaxonomy: 'apply',
    text: 'In the inverse variation table below, find the value of the ratio \\(\\frac{x}{y}\\):\n\n| \\(m\\) | \\(15\\) | \\(x\\) | \\(45\\) |\n|---|---|---|---|\n| \\(n\\) | \\(18\\) | \\(30\\) | \\(y\\) |',
    options: [
      '\\(1.2\\)',
      '\\(1.5\\)',
      '\\(1.8\\)',
      '\\(2.0\\)'
    ],
    correctAnswer: 'B',
    solution: '**Part 1: Concept & Formula Grounding**\nFor inverse variation, \\(mn = k\\).\n\n**Part 2: Step-by-Step Mathematical Derivation**\n1. Calculate constant product \\(k\\):\n\\[k = 15 \\times 18 = 270\\]\n2. Determine \\(x\\):\n\\[x \\times 30 = 270 \\implies x = \\frac{270}{30} = 9\\]\n3. Determine \\(y\\):\n\\[45 \\times y = 270 \\implies y = \\frac{270}{45} = 6\\]\n4. Compute the ratio \\(\\frac{x}{y}\\):\n\\[\\frac{x}{y} = \\frac{9}{6} = 1.5\\]\n\n**Part 3: Final Conclusion & Option Mapping**\nThe ratio \\(\\frac{x}{y} = 1.5\\), which is option B.'
  }),

  // 10. Medium
  makeOSC({
    topicCode,
    subtopic,
    difficulty: 'medium',
    bloomsTaxonomy: 'apply',
    text: 'An inverse variation table between \\(x\\) and \\(y\\) has constant product \\(xy = 90\\). Which of the following column pairs does NOT conform to the inverse variation rule?',
    options: [
      '\\((x, y) = (3, 30)\\)',
      '\\((x, y) = (5, 18)\\)',
      '\\((x, y) = (6, 16)\\)',
      '\\((x, y) = (9, 10)\\)'
    ],
    correctAnswer: 'C',
    solution: '**Part 1: Concept & Formula Grounding**\nIn an inverse variation table governed by \\(xy = 90\\), every valid pair must satisfy \\(x \\times y = 90\\).\n\n**Part 2: Step-by-Step Mathematical Derivation**\n- Option A: \\(3 \\times 30 = 90\\) (Valid)\n- Option B: \\(5 \\times 18 = 90\\) (Valid)\n- Option C: \\(6 \\times 16 = 96 \\neq 90\\) (Invalid)\n- Option D: \\(9 \\times 10 = 90\\) (Valid)\n\n**Part 3: Final Conclusion & Option Mapping**\nThe pair \\((6, 16)\\) does not conform, making option C correct.'
  }),

  // 11. Medium
  makeOSC({
    topicCode,
    subtopic,
    difficulty: 'medium',
    bloomsTaxonomy: 'apply',
    text: 'In an inverse variation table involving fractional entries, calculate the product \\(u \\times v\\):\n\n| \\(x\\) | \\(\\frac{2}{3}\\) | \\(\\frac{4}{5}\\) | \\(u\\) |\n|---|---|---|---|\n| \\(y\\) | \\(\\frac{9}{4}\\) | \\(v\\) | \\(\\frac{3}{2}\\) |',
    options: [
      '\\(\\frac{5}{4}\\)',
      '\\(\\frac{15}{8}\\)',
      '\\(\\frac{9}{8}\\)',
      '\\(2\\)'
    ],
    correctAnswer: 'B',
    solution: '**Part 1: Concept & Formula Grounding**\nInverse variation implies \\(xy = k\\).\n\n**Part 2: Step-by-Step Mathematical Derivation**\n1. Find constant product \\(k\\):\n\\[k = \\frac{2}{3} \\times \\frac{9}{4} = \\frac{18}{12} = \\frac{3}{2}\\]\n2. Solve for \\(v\\):\n\\[\\frac{4}{5} \\times v = \\frac{3}{2} \\implies v = \\frac{3}{2} \\times \\frac{5}{4} = \\frac{15}{8}\\]\n3. Solve for \\(u\\):\n\\[u \\times \\frac{3}{2} = \\frac{3}{2} \\implies u = 1\\]\n4. Compute the product \\(u \\times v\\):\n\\[u \\times v = 1 \\times \\frac{15}{8} = \\frac{15}{8}\\]\n\n**Part 3: Final Conclusion & Option Mapping**\nThe product is \\(\\frac{15}{8}\\), corresponding to option B.'
  }),

  // 12. Medium
  makeOSC({
    topicCode,
    subtopic,
    difficulty: 'medium',
    bloomsTaxonomy: 'apply',
    text: 'The table below logs vehicle speed \\(s\\) (in km/h) and travel time \\(t\\) (in hours) for a journey of fixed distance. Find the pair \\((t_1, v)\\):\n\n| Speed \\(s\\) (km/h) | \\(40\\) | \\(60\\) | \\(v\\) |\n|---|---|---|---|\n| Time \\(t\\) (hours) | \\(6\\) | \\(t_1\\) | \\(3\\) |',
    options: [
      '\\(t_1 = 4\\) and \\(v = 75\\)',
      '\\(t_1 = 4\\) and \\(v = 80\\)',
      '\\(t_1 = 4.5\\) and \\(v = 80\\)',
      '\\(t_1 = 5\\) and \\(v = 90\\)'
    ],
    correctAnswer: 'B',
    solution: '**Part 1: Concept & Formula Grounding**\nDistance is constant: \\(s \\times t = d\\).\n\n**Part 2: Step-by-Step Mathematical Derivation**\n1. Find journey distance \\(d\\):\n\\[d = 40 \\times 6 = 240\\text{ km}\\]\n2. Solve for \\(t_1\\):\n\\[60 \\times t_1 = 240 \\implies t_1 = \\frac{240}{60} = 4\\text{ hours}\\]\n3. Solve for \\(v\\):\n\\[v \\times 3 = 240 \\implies v = \\frac{240}{3} = 80\\text{ km/h}\\]\n\n**Part 3: Final Conclusion & Option Mapping**\nThus, \\(t_1 = 4\\) and \\(v = 80\\), matching option B.'
  }),

  // 13. Medium
  makeOSC({
    topicCode,
    subtopic,
    difficulty: 'medium',
    bloomsTaxonomy: 'apply',
    text: 'The table records the number of workers \\(W\\) and days \\(D\\) required to harvest an orchard. Determine the values of \\(d_2\\) and \\(w_3\\):\n\n| Workers \\(W\\) | \\(15\\) | \\(25\\) | \\(w_3\\) |\n|---|---|---|---|\n| Days \\(D\\) | \\(20\\) | \\(d_2\\) | \\(10\\) |',
    options: [
      '\\(d_2 = 12\\) and \\(w_3 = 28\\)',
      '\\(d_2 = 12\\) and \\(w_3 = 30\\)',
      '\\(d_2 = 10\\) and \\(w_3 = 30\\)',
      '\\(d_2 = 14\\) and \\(w_3 = 32\\)'
    ],
    correctAnswer: 'B',
    solution: '**Part 1: Concept & Formula Grounding**\nTotal work required in man-days is invariant: \\(W D = k\\).\n\n**Part 2: Step-by-Step Mathematical Derivation**\n1. Find total man-days:\n\\[k = 15 \\times 20 = 300\\text{ man-days}\\]\n2. Solve for \\(d_2\\):\n\\[25 \\times d_2 = 300 \\implies d_2 = \\frac{300}{25} = 12\\text{ days}\\]\n3. Solve for \\(w_3\\):\n\\[w_3 \\times 10 = 300 \\implies w_3 = \\frac{300}{10} = 30\\text{ workers}\\]\n\n**Part 3: Final Conclusion & Option Mapping**\nThus, \\(d_2 = 12\\) and \\(w_3 = 30\\), which is option B.'
  }),

  // 14. Medium
  makeOSC({
    topicCode,
    subtopic,
    difficulty: 'medium',
    bloomsTaxonomy: 'apply',
    text: 'In an inverse variation table where \\(xy = 360\\), calculate the product \\(y_1 \\times x_2\\):\n\n| \\(x\\) | \\(8\\) | \\(x_2\\) | \\(18\\) |\n|---|---|---|---|\n| \\(y\\) | \\(y_1\\) | \\(24\\) | \\(20\\) |',
    options: [
      '\\(600\\)',
      '\\(650\\)',
      '\\(675\\)',
      '\\(720\\)'
    ],
    correctAnswer: 'C',
    solution: '**Part 1: Concept & Formula Grounding**\nFor every column, \\(x \\times y = 360\\).\n\n**Part 2: Step-by-Step Mathematical Derivation**\n1. Solve for \\(y_1\\):\n\\[8 \\times y_1 = 360 \\implies y_1 = \\frac{360}{8} = 45\\]\n2. Solve for \\(x_2\\):\n\\[x_2 \\times 24 = 360 \\implies x_2 = \\frac{360}{24} = 15\\]\n3. Compute the product:\n\\[y_1 \\times x_2 = 45 \\times 15 = 675\\]\n\n**Part 3: Final Conclusion & Option Mapping**\nThe product is \\(675\\), corresponding to option C.'
  }),

  // 15. Hard
  makeOSC({
    topicCode,
    subtopic,
    difficulty: 'hard',
    bloomsTaxonomy: 'analyze',
    text: 'Examine the two data tables below:\n\nTable I:\n| \\(x\\) | \\(4\\) | \\(6\\) | \\(10\\) |\n|---|---|---|---|\n| \\(y\\) | \\(14\\) | \\(21\\) | \\(35\\) |\n\nTable II:\n| \\(u\\) | \\(4\\) | \\(6\\) | \\(9\\) |\n|---|---|---|---|\n| \\(v\\) | \\(45\\) | \\(30\\) | \\(20\\) |\n\nWhich statement accurately describes the two tables?',
    options: [
      'Both tables represent direct variation',
      'Table I represents direct variation and Table II represents inverse variation',
      'Table I represents inverse variation and Table II represents direct variation',
      'Both tables represent inverse variation'
    ],
    correctAnswer: 'B',
    solution: '**Part 1: Concept & Formula Grounding**\nDirect variation requires constant quotient \\(\\frac{y}{x} = k\\). Inverse variation requires constant product \\(uv = k\\).\n\n**Part 2: Step-by-Step Mathematical Derivation**\n1. In Table I:\n\\[\\frac{14}{4} = 3.5,\\quad \\frac{21}{6} = 3.5,\\quad \\frac{35}{10} = 3.5\\]\nSince the ratio is constant, Table I is direct variation.\n2. In Table II:\n\\[4 \\times 45 = 180,\\quad 6 \\times 30 = 180,\\quad 9 \\times 20 = 180\\]\nSince the product is constant, Table II is inverse variation.\n\n**Part 3: Final Conclusion & Option Mapping**\nTable I is direct variation and Table II is inverse variation, matching option B.'
  }),

  // 16. Hard
  makeOSC({
    topicCode,
    subtopic,
    difficulty: 'hard',
    bloomsTaxonomy: 'analyze',
    text: 'In the inverse variation table below, find the positive value of the unknown \\(z\\):\n\n| \\(x\\) | \\(3\\) | \\(z + 1\\) |\n|---|---|---|\n| \\(y\\) | \\(z + 5\\) | \\(4\\) |',
    options: [
      '\\(9\\)',
      '\\(10\\)',
      '\\(11\\)',
      '\\(12\\)'
    ],
    correctAnswer: 'C',
    solution: '**Part 1: Concept & Formula Grounding**\nIn an inverse variation table, the column products are equal: \\(x_1 y_1 = x_2 y_2\\).\n\n**Part 2: Step-by-Step Mathematical Derivation**\n1. Set up the product equality:\n\\[3(z + 5) = 4(z + 1)\\]\n2. Expand both sides:\n\\[3z + 15 = 4z + 4\\]\n3. Rearrange to isolate \\(z\\):\n\\[15 - 4 = 4z - 3z \\implies z = 11\\]\n\n**Part 3: Final Conclusion & Option Mapping**\nThe value of \\(z\\) is \\(11\\), which is option C.'
  }),

  // 17. Hard
  makeOSC({
    topicCode,
    subtopic,
    difficulty: 'hard',
    bloomsTaxonomy: 'analyze',
    text: 'In an inverse variation table between \\(x\\) and \\(y\\), find the value of \\(y_2\\) and the parameter \\(k\\):\n\n| \\(x\\) | \\(2\\) | \\(8\\) | \\(k - 14\\) |\n|---|---|---|---|\n| \\(y\\) | \\(24\\) | \\(y_2\\) | \\(3\\) |',
    options: [
      '\\(y_2 = 6\\) and \\(k = 28\\)',
      '\\(y_2 = 6\\) and \\(k = 30\\)',
      '\\(y_2 = 8\\) and \\(k = 30\\)',
      '\\(y_2 = 6\\) and \\(k = 32\\)'
    ],
    correctAnswer: 'B',
    solution: '**Part 1: Concept & Formula Grounding**\nColumn products are invariant: \\(xy = C\\).\n\n**Part 2: Step-by-Step Mathematical Derivation**\n1. Find product constant \\(C\\):\n\\[C = 2 \\times 24 = 48\\]\n2. Solve for \\(y_2\\):\n\\[8 \\times y_2 = 48 \\implies y_2 = \\frac{48}{8} = 6\\]\n3. Solve for \\(k\\):\n\\[(k - 14) \\times 3 = 48 \\implies k - 14 = \\frac{48}{3} = 16 \\implies k = 16 + 14 = 30\\]\n\n**Part 3: Final Conclusion & Option Mapping**\nThus, \\(y_2 = 6\\) and \\(k = 30\\), corresponding to option B.'
  }),

  // 18. Hard (OAR)
  makeOAR({
    topicCode,
    subtopic,
    difficulty: 'hard',
    bloomsTaxonomy: 'analyze',
    assertion: 'In any complete table of positive values representing inverse variation between \\(x\\) and \\(y\\), if row 1 values \\(x\\) are arranged in strictly increasing order, the corresponding row 2 values \\(y\\) must be in strictly decreasing order.',
    reason: 'Since the product \\(xy = k\\) is constant and positive, an increase in \\(x\\) mathematically necessitates a strictly decreasing value of \\(y = \\frac{k}{x}\\).',
    correctAnswer: 'A',
    solution: '**Part 1: Concept & Formula Grounding**\nThe inverse variation formula \\(y = \\frac{k}{x}\\) has a negative first derivative with respect to \\(x\\) for \\(k > 0\\).\n\n**Part 2: Step-by-Step Mathematical Derivation**\n1. If \\(x_2 > x_1 > 0\\), taking reciprocals reverses the inequality: \\(\\frac{1}{x_2} < \\frac{1}{x_1}\\).\n2. Multiplying by positive constant \\(k\\) gives \\(\\frac{k}{x_2} < \\frac{k}{x_1} \\implies y_2 < y_1\\).\n3. Hence, as \\(x\\) strictly increases, \\(y\\) strictly decreases.\n4. Both Assertion and Reason are true, and Reason is the correct explanation of Assertion.\n\n**Part 3: Final Conclusion & Option Mapping**\nOption A is correct.'
  }),

  // 19. Hard
  makeOSC({
    topicCode,
    subtopic,
    difficulty: 'hard',
    bloomsTaxonomy: 'analyze',
    text: 'In the following inverse variation table where \\(xy = 480\\), determine the value of \\(\\frac{a + c}{b}\\):\n\n| \\(x\\) | \\(8\\) | \\(a\\) | \\(24\\) | \\(c\\) |\n|---|---|---|---|---|\n| \\(y\\) | \\(60\\) | \\(40\\) | \\(b\\) | \\(15\\) |',
    options: [
      '\\(1.8\\)',
      '\\(2.0\\)',
      '\\(2.2\\)',
      '\\(2.4\\)'
    ],
    correctAnswer: 'C',
    solution: '**Part 1: Concept & Formula Grounding**\nEach column product equals \\(480\\): \\(x_i y_i = 480\\).\n\n**Part 2: Step-by-Step Mathematical Derivation**\n1. Column 2: \\(a \\times 40 = 480 \\implies a = \\frac{480}{40} = 12\\).\n2. Column 3: \\(24 \\times b = 480 \\implies b = \\frac{480}{24} = 20\\).\n3. Column 4: \\(c \\times 15 = 480 \\implies c = \\frac{480}{15} = 32\\).\n4. Compute \\(\\frac{a + c}{b}\\):\n\\[\\frac{a + c}{b} = \\frac{12 + 32}{20} = \\frac{44}{20} = 2.2\\]\n\n**Part 3: Final Conclusion & Option Mapping**\nThe value of \\(\\frac{a + c}{b}\\) is \\(2.2\\), which matches option C.'
  })
];

module.exports = questions;
