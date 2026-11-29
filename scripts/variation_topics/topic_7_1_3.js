// scripts/variation_topics/topic_7_1_3.js
const { makeOSC, makeOAR } = require('../build_variation_practice_questions');

const topicCode = 'MH-8-MTH-7-7.1.3';
const subtopic = 'Finding constant of variation k';

const questions = [
  // 1. Easy
  makeOSC({
    topicCode,
    subtopic,
    difficulty: 'easy',
    bloomsTaxonomy: 'understand',
    text: 'If variable \\(y\\) varies directly as variable \\(x\\), and \\(y = 65\\) when \\(x = 5\\), what is the constant of variation \\(k\\)?',
    options: [
      '\\(11\\)',
      '\\(12\\)',
      '\\(13\\)',
      '\\(15\\)'
    ],
    correctAnswer: 'C',
    solution: '**Part 1: Concept & Formula Grounding**\nIn direct variation, the constant of variation \\(k\\) is the constant quotient of the dependent and independent variables: \\(k = \\frac{y}{x}\\).\n\n**Part 2: Step-by-Step Mathematical Derivation**\n1. Substitute given values \\(y = 65\\) and \\(x = 5\\):\n\\[k = \\frac{65}{5} = 13\\]\n\n**Part 3: Final Conclusion & Option Mapping**\nThe constant of variation is \\(13\\), which corresponds to option C.'
  }),

  // 2. Easy
  makeOSC({
    topicCode,
    subtopic,
    difficulty: 'easy',
    bloomsTaxonomy: 'understand',
    text: 'If \\(u \\propto v\\), and \\(u = 4.8\\) when \\(v = 1.2\\), determine the constant of variation \\(k\\).',
    options: [
      '\\(3.6\\)',
      '\\(4\\)',
      '\\(4.8\\)',
      '\\(5.76\\)'
    ],
    correctAnswer: 'B',
    solution: '**Part 1: Concept & Formula Grounding**\nFor direct variation \\(u = kv\\), the constant is \\(k = \\frac{u}{v}\\).\n\n**Part 2: Step-by-Step Mathematical Derivation**\n1. Substitute \\(u = 4.8\\) and \\(v = 1.2\\):\n\\[k = \\frac{4.8}{1.2} = \\frac{48}{12} = 4\\]\n\n**Part 3: Final Conclusion & Option Mapping**\nThus, \\(k = 4\\), which matches option B.'
  }),

  // 3. Easy
  makeOSC({
    topicCode,
    subtopic,
    difficulty: 'easy',
    bloomsTaxonomy: 'understand',
    text: 'If \\(A \\propto B\\), and \\(A = \\frac{7}{2}\\) when \\(B = \\frac{21}{4}\\), find the constant of variation \\(k = \\frac{A}{B}\\).',
    options: [
      '\\(\\frac{1}{2}\\)',
      '\\(\\frac{2}{3}\\)',
      '\\(\\frac{3}{2}\\)',
      '\\(\\frac{3}{4}\\)'
    ],
    correctAnswer: 'B',
    solution: '**Part 1: Concept & Formula Grounding**\nThe constant of variation for direct proportion is the quotient \\(k = \\frac{A}{B}\\).\n\n**Part 2: Step-by-Step Mathematical Derivation**\n1. Substitute the fractions:\n\\[k = \\frac{7/2}{21/4} = \\frac{7}{2} \\times \\frac{4}{21}\\]\n2. Simplify:\n\\[k = \\frac{7 \\times 4}{2 \\times 21} = \\frac{28}{42} = \\frac{2}{3}\\]\n\n**Part 3: Final Conclusion & Option Mapping**\nThe constant of variation is \\(\\frac{2}{3}\\), which corresponds to option B.'
  }),

  // 4. Easy
  makeOSC({
    topicCode,
    subtopic,
    difficulty: 'easy',
    bloomsTaxonomy: 'understand',
    text: 'In the direct variation equation \\(y = kx\\), what does the constant \\(k\\) represent geometrically on the Cartesian plane?',
    options: [
      'The y-intercept of the line',
      'The slope (gradient) of the line passing through the origin',
      'The distance of the line from the origin',
      'The area enclosed under the line'
    ],
    correctAnswer: 'B',
    solution: '**Part 1: Concept & Formula Grounding**\nComparing \\(y = kx\\) to the standard slope-intercept form \\(y = mx + c\\), \\(m = k\\) and \\(c = 0\\).\n\n**Part 2: Step-by-Step Mathematical Derivation**\n1. The line passes through \\((0,0)\\).\n2. The ratio of vertical rise to horizontal run is \\(\\frac{\\Delta y}{\\Delta x} = \\frac{y - 0}{x - 0} = k\\).\n3. Hence, \\(k\\) is the slope of the line.\n\n**Part 3: Final Conclusion & Option Mapping**\nThus, \\(k\\) represents the slope of the line passing through the origin, which is option B.'
  }),

  // 5. Medium
  makeOSC({
    topicCode,
    subtopic,
    difficulty: 'medium',
    bloomsTaxonomy: 'apply',
    text: 'A calibrated spring elongates by \\(18\\text{ cm}\\) when a mass of \\(4.5\\text{ kg}\\) is attached to it. Assuming direct variation, what is the constant of variation \\(k\\) in \\(\\text{cm/kg}\\)?',
    options: [
      '\\(3.5\\text{ cm/kg}\\)',
      '\\(4.0\\text{ cm/kg}\\)',
      '\\(4.5\\text{ cm/kg}\\)',
      '\\(5.0\\text{ cm/kg}\\)'
    ],
    correctAnswer: 'B',
    solution: '**Part 1: Concept & Formula Grounding**\nElongation \\(x\\) varies directly with mass \\(m\\): \\(x = km \\implies k = \\frac{x}{m}\\).\n\n**Part 2: Step-by-Step Mathematical Derivation**\n1. Given \\(x = 18\\text{ cm}\\) and \\(m = 4.5\\text{ kg}\\):\n\\[k = \\frac{18}{4.5} = \\frac{180}{45} = 4\\text{ cm/kg}\\]\n\n**Part 3: Final Conclusion & Option Mapping**\nThe constant of variation is \\(4.0\\text{ cm/kg}\\), corresponding to option B.'
  }),

  // 6. Medium
  makeOSC({
    topicCode,
    subtopic,
    difficulty: 'medium',
    bloomsTaxonomy: 'apply',
    text: 'If variable \\(w\\) varies directly as variable \\(z\\), with \\(w = 72\\) when \\(z = 9\\), find the constant of variation \\(k\\) and determine the value of \\(w\\) when \\(z = 14\\).',
    options: [
      '\\(k = 8\\) and \\(w = 104\\)',
      '\\(k = 8\\) and \\(w = 112\\)',
      '\\(k = 9\\) and \\(w = 126\\)',
      '\\(k = 7\\) and \\(w = 98\\)'
    ],
    correctAnswer: 'B',
    solution: '**Part 1: Concept & Formula Grounding**\nDirect variation follows \\(w = kz\\), where \\(k = \\frac{w}{z}\\).\n\n**Part 2: Step-by-Step Mathematical Derivation**\n1. Find constant \\(k\\):\n\\[k = \\frac{72}{9} = 8\\]\n2. Use \\(k = 8\\) to compute \\(w\\) when \\(z = 14\\):\n\\[w = 8 \\times 14 = 112\\]\n\n**Part 3: Final Conclusion & Option Mapping**\nThus, \\(k = 8\\) and \\(w = 112\\), which matches option B.'
  }),

  // 7. Medium
  makeOSC({
    topicCode,
    subtopic,
    difficulty: 'medium',
    bloomsTaxonomy: 'apply',
    text: 'The price of sterling silver varies directly with its weight. If \\(15\\text{ grams}\\) of silver costs \\(\\text{₹}1{,}125\\), find the constant of variation \\(k\\) (in \\(\\text{₹/g}\\)) and calculate the price of \\(28\\text{ grams}\\) of silver.',
    options: [
      '\\(k = 75\\) and \\(\\text{₹}2{,}050\\)',
      '\\(k = 75\\) and \\(\\text{₹}2{,}100\\)',
      '\\(k = 70\\) and \\(\\text{₹}1{,}960\\)',
      '\\(k = 80\\) and \\(\\text{₹}2{,}240\\)'
    ],
    correctAnswer: 'B',
    solution: '**Part 1: Concept & Formula Grounding**\nCost \\(C\\) is proportional to mass \\(m\\): \\(C = km \\implies k = \\frac{C}{m}\\).\n\n**Part 2: Step-by-Step Mathematical Derivation**\n1. Calculate constant \\(k\\):\n\\[k = \\frac{1125}{15} = 75\\text{ ₹/g}\\]\n2. Cost for \\(m = 28\\text{ g}\\):\n\\[C = 75 \\times 28 = 2{,}100\\text{ ₹}\\]\n\n**Part 3: Final Conclusion & Option Mapping**\nThus, \\(k = 75\\) and cost is \\(\\text{₹}2{,}100\\), corresponding to option B.'
  }),

  // 8. Medium
  makeOSC({
    topicCode,
    subtopic,
    difficulty: 'medium',
    bloomsTaxonomy: 'apply',
    text: 'The distance covered by an express train varies directly as time. If the train covers \\(60\\text{ km}\\) in \\(15\\text{ minutes}\\), determine the constant of variation \\(k\\) in \\(\\text{km/min}\\) and calculate the time needed to travel \\(220\\text{ km}\\).',
    options: [
      '\\(k = 4\\text{ km/min}\\) and \\(55\\text{ minutes}\\)',
      '\\(k = 4\\text{ km/min}\\) and \\(50\\text{ minutes}\\)',
      '\\(k = 5\\text{ km/min}\\) and \\(44\\text{ minutes}\\)',
      '\\(k = 3.5\\text{ km/min}\\) and \\(62\\text{ minutes}\\)'
    ],
    correctAnswer: 'A',
    solution: '**Part 1: Concept & Formula Grounding**\nDistance \\(d = kt\\), where speed in km/min is \\(k = \\frac{d}{t}\\).\n\n**Part 2: Step-by-Step Mathematical Derivation**\n1. Find constant \\(k\\):\n\\[k = \\frac{60\\text{ km}}{15\\text{ min}} = 4\\text{ km/min}\\]\n2. Time to cover \\(220\\text{ km}\\):\n\\[t = \\frac{d}{k} = \\frac{220}{4} = 55\\text{ minutes}\\]\n\n**Part 3: Final Conclusion & Option Mapping**\nThus, \\(k = 4\\text{ km/min}\\) and \\(t = 55\\text{ minutes}\\), matching option A.'
  }),

  // 9. Medium
  makeOSC({
    topicCode,
    subtopic,
    difficulty: 'medium',
    bloomsTaxonomy: 'apply',
    text: 'If variable \\(p\\) varies directly as the square root of \\(q\\) (i.e. \\(p \\propto \\sqrt{q}\\)) and \\(p = 21\\) when \\(q = 49\\), find the constant of variation \\(k\\).',
    options: [
      '\\(2.5\\)',
      '\\(3\\)',
      '\\(3.5\\)',
      '\\(7\\)'
    ],
    correctAnswer: 'B',
    solution: '**Part 1: Concept & Formula Grounding**\nFor \\(p \\propto \\sqrt{q}\\), the constant is \\(k = \\frac{p}{\\sqrt{q}}\\).\n\n**Part 2: Step-by-Step Mathematical Derivation**\n1. Given \\(p = 21\\) and \\(q = 49\\):\n\\[\\sqrt{q} = \\sqrt{49} = 7\\]\n2. Calculate \\(k\\):\n\\[k = \\frac{21}{7} = 3\\]\n\n**Part 3: Final Conclusion & Option Mapping**\nThe constant of variation is \\(3\\), which is option B.'
  }),

  // 10. Medium
  makeOSC({
    topicCode,
    subtopic,
    difficulty: 'medium',
    bloomsTaxonomy: 'apply',
    text: 'In an experiment measuring current \\(I\\) and potential difference \\(V\\), recorded readings were \\((I, V) = (0.5\\text{ A}, 6\\text{ V})\\), \\((1.5\\text{ A}, 18\\text{ V})\\), and \\((3.0\\text{ A}, 36\\text{ V})\\). What is the constant of variation \\(k = \\frac{V}{I}\\)?',
    options: [
      '\\(9\\ \\Omega\\)',
      '\\(10\\ \\Omega\\)',
      '\\(12\\ \\Omega\\)',
      '\\(15\\ \\Omega\\)'
    ],
    correctAnswer: 'C',
    solution: '**Part 1: Concept & Formula Grounding**\nDirect variation gives \\(V = kI \\implies k = \\frac{V}{I}\\).\n\n**Part 2: Step-by-Step Mathematical Derivation**\n1. For pair 1: \\(\\frac{6}{0.5} = 12\\).\n2. For pair 2: \\(\\frac{18}{1.5} = 12\\).\n3. For pair 3: \\(\\frac{36}{3.0} = 12\\).\n4. All pairs yield an invariant ratio \\(k = 12\\ \\Omega\\).\n\n**Part 3: Final Conclusion & Option Mapping**\nThe constant of variation is \\(12\\ \\Omega\\), corresponding to option C.'
  }),

  // 11. Medium
  makeOSC({
    topicCode,
    subtopic,
    difficulty: 'medium',
    bloomsTaxonomy: 'apply',
    text: 'A variable \\(y\\) varies directly as \\(x\\) with constant \\(k = 5\\) when \\(x\\) is in meters and \\(y\\) in centimeters. If \\(x\\) is subsequently measured in centimeters (\\(1\\text{ m} = 100\\text{ cm}\\)), what is the new dimensionless constant of variation \\(k\'\\)?',
    options: [
      '\\(0.05\\)',
      '\\(0.5\\)',
      '\\(50\\)',
      '\\(500\\)'
    ],
    correctAnswer: 'A',
    solution: '**Part 1: Concept & Formula Grounding**\nDimensional analysis shows how unit changes affect the numerical value of the constant of variation.\n\n**Part 2: Step-by-Step Mathematical Derivation**\n1. Originally, \\(y_{\\text{cm}} = 5 \\times x_{\\text{m}}\\).\n2. Since \\(x_{\\text{m}} = \\frac{x_{\\text{cm}}}{100}\\), substitute into the equation:\n\\[y_{\\text{cm}} = 5 \\times \\left(\\frac{x_{\\text{cm}}}{100}\\right) = \\frac{5}{100} x_{\\text{cm}} = 0.05 x_{\\text{cm}}\\]\n3. The new constant of variation is \\(k\' = 0.05\\).\n\n**Part 3: Final Conclusion & Option Mapping**\nThus, the new constant is \\(0.05\\), matching option A.'
  }),

  // 12. Medium
  makeOSC({
    topicCode,
    subtopic,
    difficulty: 'medium',
    bloomsTaxonomy: 'apply',
    text: 'If \\(m \\propto n\\) and \\(m = 4.2\\) when \\(n = 1.4\\), find the constant of variation \\(k\\) and compute the value of \\(n\\) when \\(m = 10.5\\).',
    options: [
      '\\(k = 3\\) and \\(n = 3.5\\)',
      '\\(k = 3\\) and \\(n = 3.2\\)',
      '\\(k = 2.8\\) and \\(n = 3.75\\)',
      '\\(k = 3.5\\) and \\(n = 3.0\\)'
    ],
    correctAnswer: 'A',
    solution: '**Part 1: Concept & Formula Grounding**\nIn direct variation, \\(m = kn \\implies k = \\frac{m}{n}\\) and \\(n = \\frac{m}{k}\\).\n\n**Part 2: Step-by-Step Mathematical Derivation**\n1. Calculate \\(k\\):\n\\[k = \\frac{4.2}{1.4} = 3\\]\n2. When \\(m = 10.5\\):\n\\[n = \\frac{10.5}{3} = 3.5\\]\n\n**Part 3: Final Conclusion & Option Mapping**\nHence, \\(k = 3\\) and \\(n = 3.5\\), which is option A.'
  }),

  // 13. Medium
  makeOSC({
    topicCode,
    subtopic,
    difficulty: 'medium',
    bloomsTaxonomy: 'apply',
    text: 'A hybrid car consumes \\(8\\text{ liters}\\) of fuel to cover \\(184\\text{ km}\\). If distance \\(d\\) varies directly as fuel consumed \\(f\\), what is the constant of variation \\(k\\) representing its fuel economy in \\(\\text{km/L}\\)?',
    options: [
      '\\(21\\text{ km/L}\\)',
      '\\(22\\text{ km/L}\\)',
      '\\(23\\text{ km/L}\\)',
      '\\(24\\text{ km/L}\\)'
    ],
    correctAnswer: 'C',
    solution: '**Part 1: Concept & Formula Grounding**\nFuel economy is the constant of variation \\(k = \\frac{d}{f}\\).\n\n**Part 2: Step-by-Step Mathematical Derivation**\n1. Substitute distance and volume:\n\\[k = \\frac{184\\text{ km}}{8\\text{ L}} = 23\\text{ km/L}\\]\n\n**Part 3: Final Conclusion & Option Mapping**\nThe constant of variation is \\(23\\text{ km/L}\\), matching option C.'
  }),

  // 14. Medium
  makeOSC({
    topicCode,
    subtopic,
    difficulty: 'medium',
    bloomsTaxonomy: 'apply',
    text: 'The mass \\(M\\) of a liquid varies directly as its volume \\(V\\). A measuring cylinder contains \\(250\\text{ mL}\\) of glycerin having a mass of \\(315\\text{ g}\\). What is the constant of variation \\(k\\) (density in \\(\\text{g/mL}\\))?',
    options: [
      '\\(1.15\\text{ g/mL}\\)',
      '\\(1.24\\text{ g/mL}\\)',
      '\\(1.26\\text{ g/mL}\\)',
      '\\(1.30\\text{ g/mL}\\)'
    ],
    correctAnswer: 'C',
    solution: '**Part 1: Concept & Formula Grounding**\nDensity is the constant of variation \\(k = \\frac{M}{V}\\).\n\n**Part 2: Step-by-Step Mathematical Derivation**\n1. Calculate the ratio:\n\\[k = \\frac{315\\text{ g}}{250\\text{ mL}} = \\frac{63}{50} = 1.26\\text{ g/mL}\\]\n\n**Part 3: Final Conclusion & Option Mapping**\nThe density is \\(1.26\\text{ g/mL}\\), corresponding to option C.'
  }),

  // 15. Hard
  makeOSC({
    topicCode,
    subtopic,
    difficulty: 'hard',
    bloomsTaxonomy: 'analyze',
    text: 'The surface area \\(A\\) of a circular metal disc varies directly as the square of its radius \\(r\\). When \\(r = 7\\text{ cm}\\), \\(A = 154\\text{ cm}^2\\). Taking \\(\\pi = \\frac{22}{7}\\), determine the constant of variation \\(k\\) and compute the area \\(A\\) when \\(r = 14\\text{ cm}\\).',
    options: [
      '\\(k = \\frac{22}{7}\\) and \\(308\\text{ cm}^2\\)',
      '\\(k = \\frac{22}{7}\\) and \\(616\\text{ cm}^2\\)',
      '\\(k = 3.14\\) and \\(588\\text{ cm}^2\\)',
      '\\(k = \\frac{11}{7}\\) and \\(462\\text{ cm}^2\\)'
    ],
    correctAnswer: 'B',
    solution: '**Part 1: Concept & Formula Grounding**\nFor \\(A \\propto r^2\\), \\(A = k r^2 \\implies k = \\frac{A}{r^2}\\).\n\n**Part 2: Step-by-Step Mathematical Derivation**\n1. Calculate constant \\(k\\):\n\\[k = \\frac{154}{7^2} = \\frac{154}{49} = \\frac{22}{7}\\]\n2. Compute area for \\(r = 14\\text{ cm}\\):\n\\[A = \\frac{22}{7} \\times 14^2 = \\frac{22}{7} \\times 196 = 22 \\times 28 = 616\\text{ cm}^2\\]\n\n**Part 3: Final Conclusion & Option Mapping**\nThus, \\(k = \\frac{22}{7}\\) and \\(A = 616\\text{ cm}^2\\), which is option B.'
  }),

  // 16. Hard
  makeOSC({
    topicCode,
    subtopic,
    difficulty: 'hard',
    bloomsTaxonomy: 'analyze',
    text: 'If \\(z\\) varies jointly as \\(x\\) and \\(y\\) (i.e. \\(z = kxy\\)), and \\(z = 72\\) when \\(x = 3\\) and \\(y = 4\\), find the constant of variation \\(k\\) and calculate the value of \\(z\\) when \\(x = 5\\) and \\(y = 7\\).',
    options: [
      '\\(k = 6\\) and \\(z = 180\\)',
      '\\(k = 6\\) and \\(z = 210\\)',
      '\\(k = 8\\) and \\(z = 280\\)',
      '\\(k = 5\\) and \\(z = 175\\)'
    ],
    correctAnswer: 'B',
    solution: '**Part 1: Concept & Formula Grounding**\nIn joint variation, \\(z = k x y \\implies k = \\frac{z}{xy}\\).\n\n**Part 2: Step-by-Step Mathematical Derivation**\n1. Determine \\(k\\):\n\\[k = \\frac{72}{3 \\times 4} = \\frac{72}{12} = 6\\]\n2. When \\(x = 5\\) and \\(y = 7\\):\n\\[z = 6 \\times 5 \\times 7 = 210\\]\n\n**Part 3: Final Conclusion & Option Mapping**\nThus, \\(k = 6\\) and \\(z = 210\\), corresponding to option B.'
  }),

  // 17. Hard
  makeOSC({
    topicCode,
    subtopic,
    difficulty: 'hard',
    bloomsTaxonomy: 'analyze',
    text: 'The electrical power \\(P\\) dissipated in a heating element varies directly as the square of current \\(I\\) (i.e. \\(P = k I^2\\)). If \\(P = 75\\text{ W}\\) when \\(I = 5\\text{ A}\\), find the resistance constant \\(k\\) and the power dissipated when \\(I = 8\\text{ A}\\).',
    options: [
      '\\(k = 3\\ \\Omega\\) and \\(144\\text{ W}\\)',
      '\\(k = 3\\ \\Omega\\) and \\(192\\text{ W}\\)',
      '\\(k = 2.5\\ \\Omega\\) and \\(160\\text{ W}\\)',
      '\\(k = 4\\ \\Omega\\) and \\(256\\text{ W}\\)'
    ],
    correctAnswer: 'B',
    solution: '**Part 1: Concept & Formula Grounding**\nAccording to Joule\'s Law of heating, \\(P = I^2 R\\), so \\(k = R = \\frac{P}{I^2}\\).\n\n**Part 2: Step-by-Step Mathematical Derivation**\n1. Find constant \\(k\\):\n\\[k = \\frac{75}{5^2} = \\frac{75}{25} = 3\\ \\Omega\\]\n2. Compute power for \\(I = 8\\text{ A}\\):\n\\[P = 3 \\times 8^2 = 3 \\times 64 = 192\\text{ W}\\]\n\n**Part 3: Final Conclusion & Option Mapping**\nThus, \\(k = 3\\ \\Omega\\) and power is \\(192\\text{ W}\\), which is option B.'
  }),

  // 18. Hard (OAR)
  makeOAR({
    topicCode,
    subtopic,
    difficulty: 'hard',
    bloomsTaxonomy: 'analyze',
    assertion: 'If \\(y\\) varies directly as \\(x\\), the constant of variation \\(k = \\frac{y}{x}\\) remains completely invariant regardless of the specific values chosen for \\(x\\) and \\(y\\).',
    reason: 'In direct variation, any non-zero multiplicative scaling applied to \\(x\\) is replicated exactly in \\(y\\), leaving the ratio \\(\\frac{y}{x}\\) unchanged.',
    correctAnswer: 'A',
    solution: '**Part 1: Concept & Formula Grounding**\nThe fundamental property of direct proportion is that the quotient \\(\\frac{y}{x}\\) equals an immutable scalar \\(k\\).\n\n**Part 2: Step-by-Step Mathematical Derivation**\n1. Let \\(x_2 = c x_1\\) for any scalar \\(c \\neq 0\\).\n2. Then \\(y_2 = k x_2 = k (c x_1) = c (k x_1) = c y_1\\).\n3. The ratio is \\(\\frac{y_2}{x_2} = \\frac{c y_1}{c x_1} = \\frac{y_1}{x_1} = k\\).\n4. Hence, the scaling cancels out, preserving \\(k\\). Reason (R) provides the exact mathematical explanation of Assertion (A).\n\n**Part 3: Final Conclusion & Option Mapping**\nBoth Assertion and Reason are true, and Reason is the correct explanation of Assertion (Option A).'
  }),

  // 19. Hard
  makeOSC({
    topicCode,
    subtopic,
    difficulty: 'hard',
    bloomsTaxonomy: 'analyze',
    text: 'Let \\(y_1\\) and \\(y_2\\) both vary directly with \\(x\\), where \\(y_1 = k_1 x\\) with \\(k_1 = 4.5\\), and \\(y_2 = k_2 x\\) with \\(k_2 = 1.5\\). What is the value of the ratio \\(\\frac{y_1 + y_2}{y_1 - y_2}\\) for any positive value of \\(x\\)?',
    options: [
      '\\(1.5\\)',
      '\\(2.0\\)',
      '\\(2.5\\)',
      '\\(3.0\\)'
    ],
    correctAnswer: 'B',
    solution: '**Part 1: Concept & Formula Grounding**\nSince both variables depend linearly on \\(x\\), their sum and difference are also directly proportional to \\(x\\).\n\n**Part 2: Step-by-Step Mathematical Derivation**\n1. Express the numerator:\n\\[y_1 + y_2 = 4.5x + 1.5x = 6.0x\\]\n2. Express the denominator:\n\\[y_1 - y_2 = 4.5x - 1.5x = 3.0x\\]\n3. Compute the ratio:\n\\[\\frac{y_1 + y_2}{y_1 - y_2} = \\frac{6.0x}{3.0x} = \\frac{6.0}{3.0} = 2.0\\]\n\n**Part 3: Final Conclusion & Option Mapping**\nThe ratio is \\(2.0\\), matching option B.'
  })
];

module.exports = questions;
