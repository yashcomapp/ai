// scripts/variation_topics/topic_7_2_2.js
const { makeOSC, makeOAR } = require('../build_variation_practice_questions');

const topicCode = 'MH-8-MTH-7-7.2.2';
const subtopic = 'Equation xy = k';

const questions = [
  // 1. Easy
  makeOSC({
    topicCode,
    subtopic,
    difficulty: 'easy',
    bloomsTaxonomy: 'understand',
    text: 'If variable \\(m\\) varies inversely as variable \\(n\\) with constant of variation \\(k = 48\\), which equation represents this relationship?',
    options: [
      '\\(m = 48n\\)',
      '\\(mn = 48\\)',
      '\\(\\frac{m}{n} = 48\\)',
      '\\(m + n = 48\\)'
    ],
    correctAnswer: 'B',
    solution: '**Part 1: Concept & Formula Grounding**\nThe standard equation of inverse variation between two variables with constant \\(k\\) is \\(xy = k\\).\n\n**Part 2: Step-by-Step Mathematical Derivation**\n1. Inverse variation states that the product of the variables is constant.\n2. For variables \\(m\\) and \\(n\\) with \\(k = 48\\), the equation is \\(mn = 48\\).\n\n**Part 3: Final Conclusion & Option Mapping**\nThus, the equation is \\(mn = 48\\), which corresponds to option B.'
  }),

  // 2. Easy
  makeOSC({
    topicCode,
    subtopic,
    difficulty: 'easy',
    bloomsTaxonomy: 'understand',
    text: 'If the equation of inverse variation is \\(xy = 75\\), which formula expresses \\(y\\) explicitly as a function of \\(x\\)?',
    options: [
      '\\(y = 75x\\)',
      '\\(y = \\frac{75}{x}\\)',
      '\\(y = 75 - x\\)',
      '\\(y = \\frac{x}{75}\\)'
    ],
    correctAnswer: 'B',
    solution: '**Part 1: Concept & Formula Grounding**\nFrom \\(xy = k\\), dividing both sides by the non-zero variable \\(x\\) isolates \\(y\\): \\(y = \\frac{k}{x}\\).\n\n**Part 2: Step-by-Step Mathematical Derivation**\n1. Given \\(xy = 75\\).\n2. Divide both sides by \\(x\\):\n\\[y = \\frac{75}{x}\\]\n\n**Part 3: Final Conclusion & Option Mapping**\nHence, \\(y = \\frac{75}{x}\\), matching option B.'
  }),

  // 3. Easy
  makeOSC({
    topicCode,
    subtopic,
    difficulty: 'easy',
    bloomsTaxonomy: 'understand',
    text: 'Given the inverse variation equation \\(p = \\frac{36}{q}\\), what is the numerical value of the constant of variation \\(k\\)?',
    options: [
      '\\(6\\)',
      '\\(18\\)',
      '\\(36\\)',
      '\\(72\\)'
    ],
    correctAnswer: 'C',
    solution: '**Part 1: Concept & Formula Grounding**\nMultiplying \\(p = \\frac{k}{q}\\) by \\(q\\) gives the product form \\(pq = k\\).\n\n**Part 2: Step-by-Step Mathematical Derivation**\n1. Multiply both sides by \\(q\\):\n\\[pq = 36\\]\n2. Comparing with \\(pq = k\\), we find \\(k = 36\\).\n\n**Part 3: Final Conclusion & Option Mapping**\nThe constant of variation is \\(36\\), which is option C.'
  }),

  // 4. Easy
  makeOSC({
    topicCode,
    subtopic,
    difficulty: 'easy',
    bloomsTaxonomy: 'understand',
    text: 'If two variables \\(a\\) and \\(b\\) satisfy the equation \\(ab = 180\\), what is the value of \\(b\\) when \\(a = 15\\)?',
    options: [
      '\\(10\\)',
      '\\(12\\)',
      '\\(14\\)',
      '\\(16\\)'
    ],
    correctAnswer: 'B',
    solution: '**Part 1: Concept & Formula Grounding**\nIn the inverse variation equation \\(ab = k\\), \\(b = \\frac{k}{a}\\).\n\n**Part 2: Step-by-Step Mathematical Derivation**\n1. Substitute \\(a = 15\\) into \\(ab = 180\\):\n\\[15 \\times b = 180\\]\n2. Solve for \\(b\\):\n\\[b = \\frac{180}{15} = 12\\]\n\n**Part 3: Final Conclusion & Option Mapping**\nThe value of \\(b\\) is \\(12\\), matching option B.'
  }),

  // 5. Medium
  makeOSC({
    topicCode,
    subtopic,
    difficulty: 'medium',
    bloomsTaxonomy: 'apply',
    text: 'Variable \\(y\\) varies inversely as variable \\(x\\). If \\(y = 7.5\\) when \\(x = 4\\), find the constant of variation \\(k\\) and state the equation of variation.',
    options: [
      '\\(k = 30\\) and \\(xy = 30\\)',
      '\\(k = 28\\) and \\(xy = 28\\)',
      '\\(k = 120\\) and \\(xy = 120\\)',
      '\\(k = 15\\) and \\(xy = 15\\)'
    ],
    correctAnswer: 'A',
    solution: '**Part 1: Concept & Formula Grounding**\nFor inverse variation, \\(xy = k\\).\n\n**Part 2: Step-by-Step Mathematical Derivation**\n1. Find \\(k\\) by multiplying the given paired values:\n\\[k = x \\times y = 4 \\times 7.5 = 30\\]\n2. The equation of variation is:\n\\[xy = 30\\]\n\n**Part 3: Final Conclusion & Option Mapping**\nThus, \\(k = 30\\) and the equation is \\(xy = 30\\), which is option A.'
  }),

  // 6. Medium
  makeOSC({
    topicCode,
    subtopic,
    difficulty: 'medium',
    bloomsTaxonomy: 'apply',
    text: 'If \\(u\\) varies inversely as \\(v\\), and \\(u = \\frac{5}{6}\\) when \\(v = \\frac{18}{25}\\), determine the constant of variation \\(k\\) and the governing equation of variation.',
    options: [
      '\\(k = \\frac{2}{5}\\) and \\(uv = \\frac{2}{5}\\)',
      '\\(k = \\frac{3}{5}\\) and \\(uv = \\frac{3}{5}\\)',
      '\\(k = \\frac{4}{5}\\) and \\(uv = \\frac{4}{5}\\)',
      '\\(k = 1\\) and \\(uv = 1\\)'
    ],
    correctAnswer: 'B',
    solution: '**Part 1: Concept & Formula Grounding**\nThe constant is the product \\(k = uv\\), and the equation is \\(uv = k\\).\n\n**Part 2: Step-by-Step Mathematical Derivation**\n1. Multiply the given fractions:\n\\[k = \\frac{5}{6} \\times \\frac{18}{25} = \\frac{5 \\times 18}{6 \\times 25} = \\frac{1 \\times 3}{1 \\times 5} = \\frac{3}{5}\\]\n2. Hence, the equation of variation is \\(uv = \\frac{3}{5}\\).\n\n**Part 3: Final Conclusion & Option Mapping**\nThus, \\(k = \\frac{3}{5}\\) and the equation is \\(uv = \\frac{3}{5}\\), corresponding to option B.'
  }),

  // 7. Medium
  makeOSC({
    topicCode,
    subtopic,
    difficulty: 'medium',
    bloomsTaxonomy: 'apply',
    text: 'The base \\(b\\) and altitude \\(h\\) of a family of triangles having a constant area of \\(84\\text{ cm}^2\\) satisfy the relation \\(\\frac{1}{2}bh = 84\\). What is the equation of variation in terms of \\(b\\) and \\(h\\), and what is \\(h\\) when \\(b = 14\\text{ cm}\\)?',
    options: [
      '\\(bh = 84\\) and \\(h = 6\\text{ cm}\\)',
      '\\(bh = 168\\) and \\(h = 12\\text{ cm}\\)',
      '\\(bh = 168\\) and \\(h = 14\\text{ cm}\\)',
      '\\(b + h = 84\\) and \\(h = 70\\text{ cm}\\)'
    ],
    correctAnswer: 'B',
    solution: '**Part 1: Concept & Formula Grounding**\nTriangle area \\(\\text{Area} = \\frac{1}{2} b h\\). For fixed area, the product \\(bh = 2 \\times \\text{Area}\\) is constant.\n\n**Part 2: Step-by-Step Mathematical Derivation**\n1. Multiply by \\(2\\):\n\\[bh = 2 \\times 84 = 168\\text{ cm}^2\\]\n2. Equation of variation is \\(bh = 168\\).\n3. When \\(b = 14\\text{ cm}\\):\n\\[h = \\frac{168}{14} = 12\\text{ cm}\\]\n\n**Part 3: Final Conclusion & Option Mapping**\nThe equation is \\(bh = 168\\) and \\(h = 12\\text{ cm}\\), matching option B.'
  }),

  // 8. Medium
  makeOSC({
    topicCode,
    subtopic,
    difficulty: 'medium',
    bloomsTaxonomy: 'apply',
    text: 'Variable \\(z\\) varies inversely as the square of \\(w\\) (i.e. \\(z = \\frac{k}{w^2}\\)). If \\(z = 5\\) when \\(w = 4\\), find the equation of variation.',
    options: [
      '\\(z w = 20\\)',
      '\\(z w^2 = 80\\)',
      '\\(z w^2 = 40\\)',
      '\\(z = 80w^2\\)'
    ],
    correctAnswer: 'B',
    solution: '**Part 1: Concept & Formula Grounding**\nFor inverse variation with square of a variable, the product \\(z w^2 = k\\).\n\n**Part 2: Step-by-Step Mathematical Derivation**\n1. Substitute \\(z = 5\\) and \\(w = 4\\):\n\\[k = z w^2 = 5 \\times 4^2 = 5 \\times 16 = 80\\]\n2. The equation of variation is \\(z w^2 = 80\\).\n\n**Part 3: Final Conclusion & Option Mapping**\nThus, the equation is \\(z w^2 = 80\\), which corresponds to option B.'
  }),

  // 9. Medium
  makeOSC({
    topicCode,
    subtopic,
    difficulty: 'medium',
    bloomsTaxonomy: 'apply',
    text: 'A courier company maintains a fixed monthly fuel expenditure of \\(\\text{₹}3{,}600\\) for a delivery scooter. Let \\(x\\) be the price of petrol (in \\(\\text{₹/L}\\)) and \\(y\\) be the liters of petrol purchased. Write the equation of variation and calculate \\(y\\) when the price is \\(\\text{₹}90/\\text{L}\\).',
    options: [
      '\\(xy = 3{,}600\\) and \\(38\\text{ liters}\\)',
      '\\(xy = 3{,}600\\) and \\(40\\text{ liters}\\)',
      '\\(xy = 3{,}200\\) and \\(35.5\\text{ liters}\\)',
      '\\(y = 3600x\\) and \\(42\\text{ liters}\\)'
    ],
    correctAnswer: 'B',
    solution: '**Part 1: Concept & Formula Grounding**\nTotal Expenditure = Unit Price \\(\\times\\) Quantity. For fixed expenditure, \\(xy = k\\).\n\n**Part 2: Step-by-Step Mathematical Derivation**\n1. The equation of variation is \\(xy = 3{,}600\\).\n2. When \\(x = 90\\text{ ₹/L}\\):\n\\[y = \\frac{3600}{90} = 40\\text{ liters}\\]\n\n**Part 3: Final Conclusion & Option Mapping**\nThe equation is \\(xy = 3{,}600\\) and \\(y = 40\\text{ liters}\\), which matches option B.'
  }),

  // 10. Medium
  makeOSC({
    topicCode,
    subtopic,
    difficulty: 'medium',
    bloomsTaxonomy: 'apply',
    text: 'In an electrical load system, voltage \\(V\\) and current \\(I\\) satisfy the constant power equation \\(VI = 240\\text{ W}\\). If the current measured is \\(3.75\\text{ A}\\), what is the voltage across the load?',
    options: [
      '\\(60\\text{ V}\\)',
      '\\(64\\text{ V}\\)',
      '\\(68\\text{ V}\\)',
      '\\(72\\text{ V}\\)'
    ],
    correctAnswer: 'B',
    solution: '**Part 1: Concept & Formula Grounding**\nFor constant power, \\(VI = k \\implies V = \\frac{k}{I}\\).\n\n**Part 2: Step-by-Step Mathematical Derivation**\n1. Given \\(VI = 240\\) and \\(I = 3.75\\text{ A}\\):\n\\[V = \\frac{240}{3.75} = \\frac{24000}{375} = 64\\text{ V}\\]\n\n**Part 3: Final Conclusion & Option Mapping**\nThe voltage is \\(64\\text{ V}\\), corresponding to option B.'
  }),

  // 11. Medium
  makeOSC({
    topicCode,
    subtopic,
    difficulty: 'medium',
    bloomsTaxonomy: 'apply',
    text: 'In photography, exposure is constant when illumination intensity \\(I\\) and shutter duration \\(t\\) satisfy \\(It = k\\). If \\(t = \\frac{1}{250}\\text{ s}\\) when \\(I = 1{,}000\\text{ units}\\), find \\(k\\) and determine the shutter time needed when illumination drops to \\(400\\text{ units}\\).',
    options: [
      '\\(k = 4\\) and \\(\\frac{1}{100}\\text{ s}\\)',
      '\\(k = 4\\) and \\(\\frac{1}{125}\\text{ s}\\)',
      '\\(k = 2.5\\) and \\(\\frac{1}{160}\\text{ s}\\)',
      '\\(k = 5\\) and \\(\\frac{1}{80}\\text{ s}\\)'
    ],
    correctAnswer: 'A',
    solution: '**Part 1: Concept & Formula Grounding**\nExposure product is constant: \\(It = k \\implies t = \\frac{k}{I}\\).\n\n**Part 2: Step-by-Step Mathematical Derivation**\n1. Calculate constant \\(k\\):\n\\[k = 1000 \\times \\frac{1}{250} = 4\\text{ unit}\\cdot\\text{s}\\]\n2. For \\(I_2 = 400\\text{ units}\\):\n\\[t_2 = \\frac{4}{400} = \\frac{1}{100}\\text{ s}\\]\n\n**Part 3: Final Conclusion & Option Mapping**\nThus, \\(k = 4\\) and shutter time is \\(\\frac{1}{100}\\text{ s}\\), which is option A.'
  }),

  // 12. Medium
  makeOSC({
    topicCode,
    subtopic,
    difficulty: 'medium',
    bloomsTaxonomy: 'apply',
    text: 'A warehouse has \\(1{,}440\\text{ spare parts}\\) to pack into identical boxes. If each box contains \\(c\\) parts, the number of boxes needed is \\(n\\). State the equation of variation and calculate the number of boxes required if each box holds \\(36\\text{ parts}\\).',
    options: [
      '\\(nc = 1{,}440\\) and \\(38\\text{ boxes}\\)',
      '\\(nc = 1{,}440\\) and \\(40\\text{ boxes}\\)',
      '\\(n = 1440c\\) and \\(42\\text{ boxes}\\)',
      '\\(nc = 1{,}200\\) and \\(33\\text{ boxes}\\)'
    ],
    correctAnswer: 'B',
    solution: '**Part 1: Concept & Formula Grounding**\nTotal items = Boxes \\(\\times\\) Capacity per box: \\(n \\times c = 1{,}440\\).\n\n**Part 2: Step-by-Step Mathematical Derivation**\n1. The equation of variation is \\(nc = 1{,}440\\).\n2. If capacity \\(c = 36\\):\n\\[n = \\frac{1440}{36} = 40\\text{ boxes}\\]\n\n**Part 3: Final Conclusion & Option Mapping**\nThe equation is \\(nc = 1{,}440\\) and \\(40\\text{ boxes}\\) are required, matching option B.'
  }),

  // 13. Medium
  makeOSC({
    topicCode,
    subtopic,
    difficulty: 'medium',
    bloomsTaxonomy: 'apply',
    text: 'A fixed mass of gas at constant temperature satisfies \\(PV = k\\). If \\(P = 250\\text{ kPa}\\) when \\(V = 3.6\\text{ m}^3\\), write the equation of variation and compute the pressure when the gas is compressed to a volume of \\(2.0\\text{ m}^3\\).',
    options: [
      '\\(PV = 900\\) and \\(450\\text{ kPa}\\)',
      '\\(PV = 900\\) and \\(400\\text{ kPa}\\)',
      '\\(PV = 800\\) and \\(400\\text{ kPa}\\)',
      '\\(P = 900V\\) and \\(1{,}800\\text{ kPa}\\)'
    ],
    correctAnswer: 'A',
    solution: '**Part 1: Concept & Formula Grounding**\nIn an isothermal gas process, \\(PV = k\\).\n\n**Part 2: Step-by-Step Mathematical Derivation**\n1. Find constant \\(k\\):\n\\[k = 250 \\times 3.6 = 900\\text{ kPa}\\cdot\\text{m}^3\\]\n2. Equation of variation is \\(PV = 900\\).\n3. When \\(V = 2.0\\text{ m}^3\\):\n\\[P = \\frac{900}{2.0} = 450\\text{ kPa}\\]\n\n**Part 3: Final Conclusion & Option Mapping**\nThe equation is \\(PV = 900\\) and \\(P = 450\\text{ kPa}\\), corresponding to option A.'
  }),

  // 14. Medium
  makeOSC({
    topicCode,
    subtopic,
    difficulty: 'medium',
    bloomsTaxonomy: 'apply',
    text: 'Let \\(Q\\) be the quantity of items purchased with a fixed grant of \\(\\text{₹}7{,}200\\) at unit price \\(P\\). Formulate the equation of variation and calculate the decrease in quantity purchased if the unit price increases from \\(\\text{₹}120\\) to \\(\\text{₹}150\\).',
    options: [
      '\\(QP = 7{,}200\\) and a decrease of \\(10\\text{ items}\\)',
      '\\(QP = 7{,}200\\) and a decrease of \\(12\\text{ items}\\)',
      '\\(QP = 7{,}200\\) and a decrease of \\(15\\text{ items}\\)',
      '\\(Q = 7200P\\) and a decrease of \\(8\\text{ items}\\)'
    ],
    correctAnswer: 'B',
    solution: '**Part 1: Concept & Formula Grounding**\nFixed expenditure gives \\(QP = 7{,}200\\).\n\n**Part 2: Step-by-Step Mathematical Derivation**\n1. For \\(P_1 = \\text{₹}120\\):\n\\[Q_1 = \\frac{7200}{120} = 60\\text{ items}\\]\n2. For \\(P_2 = \\text{₹}150\\):\n\\[Q_2 = \\frac{7200}{150} = 48\\text{ items}\\]\n3. Decrease in quantity:\n\\[Q_1 - Q_2 = 60 - 48 = 12\\text{ items}\\]\n\n**Part 3: Final Conclusion & Option Mapping**\nThe equation is \\(QP = 7{,}200\\) and quantity decreases by \\(12\\text{ items}\\), matching option B.'
  }),

  // 15. Hard
  makeOSC({
    topicCode,
    subtopic,
    difficulty: 'hard',
    bloomsTaxonomy: 'analyze',
    text: 'If variable \\(y\\) varies inversely as the cube of \\(x\\) (i.e. \\(x^3 y = k\\)), and \\(y = 16\\) when \\(x = 2\\), find the equation of variation and compute \\(y\\) when \\(x = 4\\).',
    options: [
      '\\(x^3 y = 128\\) and \\(y = 2\\)',
      '\\(x^3 y = 128\\) and \\(y = 4\\)',
      '\\(x^3 y = 64\\) and \\(y = 1\\)',
      '\\(x^2 y = 64\\) and \\(y = 2\\)'
    ],
    correctAnswer: 'A',
    solution: '**Part 1: Concept & Formula Grounding**\nFor inverse variation with cube of \\(x\\), \\(x^3 y = k\\).\n\n**Part 2: Step-by-Step Mathematical Derivation**\n1. Substitute \\(x = 2\\) and \\(y = 16\\):\n\\[k = 2^3 \\times 16 = 8 \\times 16 = 128\\]\n2. Equation of variation is \\(x^3 y = 128\\).\n3. When \\(x = 4\\):\n\\[y = \\frac{128}{4^3} = \\frac{128}{64} = 2\\]\n\n**Part 3: Final Conclusion & Option Mapping**\nThe equation is \\(x^3 y = 128\\) and \\(y = 2\\), which is option A.'
  }),

  // 16. Hard
  makeOSC({
    topicCode,
    subtopic,
    difficulty: 'hard',
    bloomsTaxonomy: 'analyze',
    text: 'In a mechanical assembly, the quantity \\((x + 2)\\) varies inversely as \\(y\\). When \\(y = 4\\), \\(x = 3\\). Write the equation connecting \\(x\\) and \\(y\\), and determine the value of \\(x\\) when \\(y = 5\\).',
    options: [
      '\\((x + 2)y = 20\\) and \\(x = 2\\)',
      '\\((x + 2)y = 20\\) and \\(x = 3\\)',
      '\\((x + 2)y = 15\\) and \\(x = 1\\)',
      '\\(xy = 12\\) and \\(x = 2.4\\)'
    ],
    correctAnswer: 'A',
    solution: '**Part 1: Concept & Formula Grounding**\nGiven \\((x + 2) \\propto \\frac{1}{y}\\), the product equation is \\((x + 2)y = k\\).\n\n**Part 2: Step-by-Step Mathematical Derivation**\n1. Substitute \\(x = 3\\) and \\(y = 4\\):\n\\[k = (3 + 2) \\times 4 = 5 \\times 4 = 20\\]\n2. Equation is \\((x + 2)y = 20\\).\n3. For \\(y = 5\\):\n\\[(x + 2) \\times 5 = 20 \\implies x + 2 = \\frac{20}{5} = 4 \\implies x = 4 - 2 = 2\\]\n\n**Part 3: Final Conclusion & Option Mapping**\nThe equation is \\((x + 2)y = 20\\) and \\(x = 2\\), matching option A.'
  }),

  // 17. Hard
  makeOSC({
    topicCode,
    subtopic,
    difficulty: 'hard',
    bloomsTaxonomy: 'analyze',
    text: 'The frequency \\(f\\) (in Hz) of light waves in a vacuum varies inversely as wavelength \\(\\lambda\\) (in meters), satisfying the wave equation \\(f \\lambda = c\\), where speed of light \\(c = 3 \\times 10^8\\text{ m/s}\\). What is the frequency of green light having a wavelength of \\(5 \\times 10^{-7}\\text{ m}\\)?',
    options: [
      '\\(5.5 \\times 10^{14}\\text{ Hz}\\)',
      '\\(6.0 \\times 10^{14}\\text{ Hz}\\)',
      '\\(6.5 \\times 10^{14}\\text{ Hz}\\)',
      '\\(1.5 \\times 10^{15}\\text{ Hz}\\)'
    ],
    correctAnswer: 'B',
    solution: '**Part 1: Concept & Formula Grounding**\nThe inverse variation wave formula is \\(f = \\frac{c}{\\lambda}\\).\n\n**Part 2: Step-by-Step Mathematical Derivation**\n1. Substitute known values:\n\\[f = \\frac{3 \\times 10^8}{5 \\times 10^{-7}} = \\frac{3}{5} \\times 10^{8 - (-7)} = 0.6 \\times 10^{15} = 6.0 \\times 10^{14}\\text{ Hz}\\]\n\n**Part 3: Final Conclusion & Option Mapping**\nThe frequency is \\(6.0 \\times 10^{14}\\text{ Hz}\\), corresponding to option B.'
  }),

  // 18. Hard (OAR)
  makeOAR({
    topicCode,
    subtopic,
    difficulty: 'hard',
    bloomsTaxonomy: 'analyze',
    assertion: 'In the inverse variation equation \\(xy = 96\\), neither \\(x\\) nor \\(y\\) can ever equal zero for any real finite coordinates.',
    reason: 'If either variable were zero, their product would be zero (\\(0 \\times y = 0\\)), which contradicts the constant non-zero value of \\(96\\).',
    correctAnswer: 'A',
    solution: '**Part 1: Concept & Formula Grounding**\nFor any relation \\(xy = k\\) with \\(k \\neq 0\\), zero is excluded from the domain and range.\n\n**Part 2: Step-by-Step Mathematical Derivation**\n1. Suppose \\(x = 0\\). Then \\(x \\times y = 0 \\times y = 0\\).\n2. But the equation requires \\(xy = 96\\), and \\(0 \\neq 96\\).\n3. Hence, no real finite solution exists with \\(x = 0\\) or \\(y = 0\\).\n4. Reason (R) provides the exact mathematical contradiction that establishes Assertion (A).\n\n**Part 3: Final Conclusion & Option Mapping**\nBoth Assertion and Reason are true, and Reason is the correct explanation of Assertion (Option A).'
  }),

  // 19. Hard
  makeOSC({
    topicCode,
    subtopic,
    difficulty: 'hard',
    bloomsTaxonomy: 'analyze',
    text: 'Variables \\(p\\) and \\(q\\) satisfy the inverse variation equation \\(pq = k\\). If the value of \\(p\\) is increased by \\(25\\%\\), by what factor must \\(q\\) be multiplied so that the equation \\(pq = k\\) remains valid?',
    options: [
      '\\(0.75\\)',
      '\\(0.80\\)',
      '\\(0.85\\)',
      '\\(1.25\\)'
    ],
    correctAnswer: 'B',
    solution: '**Part 1: Concept & Formula Grounding**\nTo keep product \\(pq\\) invariant when \\(p\\) is multiplied by factor \\(m\\), \\(q\\) must be multiplied by \\(\\frac{1}{m}\\).\n\n**Part 2: Step-by-Step Mathematical Derivation**\n1. \\(p_2 = p_1 + 0.25 p_1 = 1.25 p_1 = \\frac{5}{4} p_1\\).\n2. For \\(p_2 q_2 = p_1 q_1\\):\n\\[\\left(\\frac{5}{4} p_1\\right) q_2 = p_1 q_1 \\implies q_2 = \\frac{4}{5} q_1 = 0.80 q_1\\]\n3. The multiplier factor is \\(0.80\\).\n\n**Part 3: Final Conclusion & Option Mapping**\nThus, \\(q\\) must be multiplied by \\(0.80\\), which matches option B.'
  })
];

module.exports = questions;
