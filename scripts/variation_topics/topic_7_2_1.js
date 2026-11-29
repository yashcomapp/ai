// scripts/variation_topics/topic_7_2_1.js
const { makeOSC, makeOAR } = require('../build_variation_practice_questions');

const topicCode = 'MH-8-MTH-7-7.2.1';
const subtopic = 'Concept of inverse variation (x ∝ 1/y)';

const questions = [
  // 1. Easy
  makeOSC({
    topicCode,
    subtopic,
    difficulty: 'easy',
    bloomsTaxonomy: 'understand',
    text: 'When two quantities \\(x\\) and \\(y\\) change in such a way that an increase in \\(x\\) produces a proportional decrease in \\(y\\) keeping their product \\(x \\times y\\) constant, the relationship is known as:',
    options: [
      'Direct variation',
      'Inverse variation',
      'Joint direct variation',
      'Compound variation'
    ],
    correctAnswer: 'B',
    solution: '**Part 1: Concept & Formula Grounding**\nBy definition, two quantities \\(x\\) and \\(y\\) are in inverse variation (or indirect proportion) if their product remains constant: \\(xy = k\\), where \\(k\\) is a non-zero constant.\n\n**Part 2: Step-by-Step Mathematical Derivation**\n1. As \\(x\\) increases by a factor \\(m\\), \\(y\\) decreases by factor \\(\\frac{1}{m}\\).\n2. The product \\((m x) \\times \\left(\\frac{y}{m}\\right) = xy = k\\) remains unchanged.\n3. This constant product defines inverse variation.\n\n**Part 3: Final Conclusion & Option Mapping**\nThus, the relationship is inverse variation, which is option B.'
  }),

  // 2. Easy
  makeOSC({
    topicCode,
    subtopic,
    difficulty: 'easy',
    bloomsTaxonomy: 'understand',
    text: 'Which of the following mathematical notations correctly expresses: "Variable \\(p\\) varies inversely as variable \\(q\\)" using the variation sign?',
    options: [
      '\\(p \\propto q\\)',
      '\\(p \\propto \\frac{1}{q}\\)',
      '\\(p \\propto -q\\)',
      '\\(p \\times q \\propto 1\\)'
    ],
    correctAnswer: 'B',
    solution: '**Part 1: Concept & Formula Grounding**\nInverse variation of \\(p\\) with respect to \\(q\\) means \\(p\\) varies directly as the reciprocal of \\(q\\), written as \\(p \\propto \\frac{1}{q}\\).\n\n**Part 2: Step-by-Step Mathematical Derivation**\n1. "Varies inversely" is denoted by applying the proportionality symbol \\(\\propto\\) to the reciprocal \\(\\frac{1}{q}\\).\n2. Replacing \\(\\propto\\) with an equals sign introduces constant \\(k\\): \\(p = \\frac{k}{q} \\iff pq = k\\).\n\n**Part 3: Final Conclusion & Option Mapping**\nThe correct notation is \\(p \\propto \\frac{1}{q}\\), matching option B.'
  }),

  // 3. Easy
  makeOSC({
    topicCode,
    subtopic,
    difficulty: 'easy',
    bloomsTaxonomy: 'understand',
    text: 'What is the characteristic shape of the graph of two positive variables \\(x\\) and \\(y\\) related by inverse variation?',
    options: [
      'A straight line passing through the origin',
      'A smooth curve (rectangular hyperbola) that does not intersect the axes',
      'A parabola with its vertex at the origin',
      'A circle centered at the origin'
    ],
    correctAnswer: 'B',
    solution: '**Part 1: Concept & Formula Grounding**\nThe equation of inverse variation \\(xy = k\\) (with \\(k > 0\\)) represents a rectangular hyperbola in the first quadrant of the Cartesian plane.\n\n**Part 2: Step-by-Step Mathematical Derivation**\n1. From \\(y = \\frac{k}{x}\\), as \\(x \\to 0^+\\), \\(y \\to \\infty\\), and as \\(x \\to \\infty\\), \\(y \\to 0^+\\).\n2. Neither \\(x\\) nor \\(y\\) can ever be zero, meaning the curve never intersects the x-axis or y-axis.\n3. The graph is asymptotic to both axes, forming a smooth hyperbolic curve.\n\n**Part 3: Final Conclusion & Option Mapping**\nHence, the graph is a smooth curve (rectangular hyperbola), which corresponds to option B.'
  }),

  // 4. Easy
  makeOSC({
    topicCode,
    subtopic,
    difficulty: 'easy',
    bloomsTaxonomy: 'understand',
    text: 'If \\(x\\) and \\(y\\) vary inversely, and the value of \\(x\\) is doubled, what happens to the value of \\(y\\)?',
    options: [
      'It is doubled',
      'It becomes halved (\\(\\frac{1}{2}\\) of original value)',
      'It increases by \\(2\\)',
      'It remains unchanged'
    ],
    correctAnswer: 'B',
    solution: '**Part 1: Concept & Formula Grounding**\nIn inverse variation, \\(xy = k\\). Multiplying one variable by a factor \\(c\\) requires dividing the other variable by \\(c\\) to preserve the product \\(k\\).\n\n**Part 2: Step-by-Step Mathematical Derivation**\n1. Given \\(x_1 y_1 = k\\).\n2. If \\(x_2 = 2 x_1\\), then:\n\\[y_2 = \\frac{k}{x_2} = \\frac{k}{2 x_1} = \\frac{1}{2} \\left(\\frac{k}{x_1}\\right) = \\frac{1}{2} y_1\\]\n3. Thus, \\(y\\) is halved.\n\n**Part 3: Final Conclusion & Option Mapping**\nTherefore, \\(y\\) becomes halved, which is option B.'
  }),

  // 5. Medium
  makeOSC({
    topicCode,
    subtopic,
    difficulty: 'medium',
    bloomsTaxonomy: 'apply',
    text: 'Which of the following data tables represents an inverse variation relationship between \\(u\\) and \\(v\\)?',
    options: [
      '\\((u, v) = (3, 6), (5, 10), (7, 14)\\)',
      '\\((u, v) = (4, 30), (5, 24), (6, 20), (10, 12)\\)',
      '\\((u, v) = (2, 8), (4, 10), (6, 12)\\)',
      '\\((u, v) = (1, 3), (2, 6), (3, 9)\\)'
    ],
    correctAnswer: 'B',
    solution: '**Part 1: Concept & Formula Grounding**\nA set of paired values represents inverse variation if and only if the product \\(u \\times v\\) is constant for all pairs.\n\n**Part 2: Step-by-Step Mathematical Derivation**\nLet us compute the product \\(u \\times v\\) for each option:\n- Option A: \\(3 \\times 6 = 18\\), \\(5 \\times 10 = 50\\) (Not constant; ratio \\(\\frac{v}{u} = 2\\) is direct variation)\n- Option B: \\(4 \\times 30 = 120\\), \\(5 \\times 24 = 120\\), \\(6 \\times 20 = 120\\), \\(10 \\times 12 = 120\\) (Constant product \\(k = 120\\))\n- Option C: \\(2 \\times 8 = 16\\), \\(4 \\times 10 = 40\\) (Not constant)\n- Option D: Direct proportion with \\(\\frac{v}{u} = 3\\)\n\n**Part 3: Final Conclusion & Option Mapping**\nOption B has a constant product of \\(120\\), so option B is correct.'
  }),

  // 6. Medium
  makeOSC({
    topicCode,
    subtopic,
    difficulty: 'medium',
    bloomsTaxonomy: 'apply',
    text: 'Which of the following real-world scenarios does NOT follow an inverse variation pattern?',
    options: [
      'Speed of a vehicle and time taken to complete a journey of fixed distance',
      'Number of workers of equal efficiency and the time required to construct a boundary wall',
      'Total mass of apples purchased and their total purchase cost at a fixed price per kilogram',
      'Number of identical water pipes filling a swimming pool and the time taken to fill it'
    ],
    correctAnswer: 'C',
    solution: '**Part 1: Concept & Formula Grounding**\nInverse variation occurs when an increase in one variable decreases the other to keep a product constant. Direct variation occurs when both variables increase together to keep a ratio constant.\n\n**Part 2: Step-by-Step Mathematical Derivation**\n1. Speed \\(\\times\\) Time = Distance (Constant distance \\(\\implies\\) Inverse variation).\n2. Workers \\(\\times\\) Days = Total Work (Constant work \\(\\implies\\) Inverse variation).\n3. Pipes \\(\\times\\) Time = Volume of pool (Constant volume \\(\\implies\\) Inverse variation).\n4. Total Cost = Unit Price \\(\\times\\) Mass. More apples cost more money (Ratio \\(\\frac{\\text{Cost}}{\\text{Mass}}\\) is constant \\(\\implies\\) Direct variation).\n\n**Part 3: Final Conclusion & Option Mapping**\nThe cost and mass of apples is a direct proportion, not an inverse variation. Thus, option C is correct.'
  }),

  // 7. Medium
  makeOSC({
    topicCode,
    subtopic,
    difficulty: 'medium',
    bloomsTaxonomy: 'apply',
    text: 'Two meshed gear wheels rotate together. The number of teeth \\(T\\) and the rotational speed \\(N\\) (in RPM) vary inversely. If gear A has \\(16\\text{ teeth}\\) and rotates at \\(150\\text{ RPM}\\), what is the rotational speed of gear B having \\(24\\text{ teeth}\\)?',
    options: [
      '\\(80\\text{ RPM}\\)',
      '\\(100\\text{ RPM}\\)',
      '\\(120\\text{ RPM}\\)',
      '\\(225\\text{ RPM}\\)'
    ],
    correctAnswer: 'B',
    solution: '**Part 1: Concept & Formula Grounding**\nFor meshed gears, tooth engagement rate is constant: \\(T_1 N_1 = T_2 N_2 = k\\).\n\n**Part 2: Step-by-Step Mathematical Derivation**\n1. Find the constant product \\(k\\):\n\\[k = T_1 N_1 = 16 \\times 150 = 2{,}400\\text{ teeth}\\cdot\\text{RPM}\\]\n2. Calculate rotational speed \\(N_2\\) for gear B with \\(T_2 = 24\\text{ teeth}\\):\n\\[N_2 = \\frac{k}{T_2} = \\frac{2400}{24} = 100\\text{ RPM}\\]\n\n**Part 3: Final Conclusion & Option Mapping**\nGear B rotates at \\(100\\text{ RPM}\\), corresponding to option B.'
  }),

  // 8. Medium
  makeOSC({
    topicCode,
    subtopic,
    difficulty: 'medium',
    bloomsTaxonomy: 'apply',
    text: 'A consumer allocates a fixed monthly budget of \\(\\text{₹}1{,}800\\) to purchase cooking oil. If the price of cooking oil rises by \\(25\\%\\), by what percentage does the quantity of oil that can be purchased decrease?',
    options: [
      '\\(15\\%\\)',
      '\\(20\\%\\)',
      '\\(25\\%\\)',
      '\\(30\\%\\)'
    ],
    correctAnswer: 'B',
    solution: '**Part 1: Concept & Formula Grounding**\nWith fixed expenditure, Price \\(P\\) and Quantity \\(Q\\) vary inversely: \\(P Q = \\text{Constant}\\).\n\n**Part 2: Step-by-Step Mathematical Derivation**\n1. Let initial price and quantity be \\(P_1\\) and \\(Q_1\\).\n2. New price is \\(P_2 = 1.25 P_1 = \\frac{5}{4} P_1\\).\n3. Since \\(P_2 Q_2 = P_1 Q_1\\):\n\\[Q_2 = \\frac{P_1 Q_1}{P_2} = \\frac{P_1 Q_1}{\\frac{5}{4} P_1} = \\frac{4}{5} Q_1 = 0.80 Q_1\\]\n4. Percentage reduction in quantity:\n\\[(1 - 0.80) \\times 100\\% = 20\\%\\]\n\n**Part 3: Final Conclusion & Option Mapping**\nThe quantity decreases by \\(20\\%\\), which is option B.'
  }),

  // 9. Medium
  makeOSC({
    topicCode,
    subtopic,
    difficulty: 'medium',
    bloomsTaxonomy: 'apply',
    text: 'A fixed annual maintenance cost of \\(\\text{₹}24{,}000\\) is shared equally among all apartment owners in a housing society. When there are \\(30\\text{ owners}\\), each pays \\(\\text{₹}800\\). If \\(10\\text{ new owners}\\) join the society, what will be the new contribution per owner?',
    options: [
      '\\(\\text{₹}550\\)',
      '\\(\\text{₹}600\\)',
      '\\(\\text{₹}650\\)',
      '\\(\\text{₹}700\\)'
    ],
    correctAnswer: 'B',
    solution: '**Part 1: Concept & Formula Grounding**\nThe individual share \\(S\\) varies inversely as the number of contributing members \\(n\\): \\(n S = \\text{Total Cost}\\).\n\n**Part 2: Step-by-Step Mathematical Derivation**\n1. Total cost \\(k = 30 \\times 800 = \\text{₹}24{,}000\\).\n2. When \\(10\\) new owners join, \\(n_2 = 30 + 10 = 40\\text{ owners}\\).\n3. New contribution per owner:\n\\[S_2 = \\frac{24000}{40} = 600\\text{ ₹}\\]\n\n**Part 3: Final Conclusion & Option Mapping**\nEach owner will pay \\(\\text{₹}600\\), corresponding to option B.'
  }),

  // 10. Medium
  makeOSC({
    topicCode,
    subtopic,
    difficulty: 'medium',
    bloomsTaxonomy: 'apply',
    text: 'The length \\(l\\) and breadth \\(b\\) of a rectangle vary inversely when its area is kept constant. If the length is \\(18\\text{ cm}\\) when the breadth is \\(8\\text{ cm}\\), what will be the breadth if the length is increased to \\(24\\text{ cm}\\)?',
    options: [
      '\\(5.5\\text{ cm}\\)',
      '\\(6.0\\text{ cm}\\)',
      '\\(6.5\\text{ cm}\\)',
      '\\(7.2\\text{ cm}\\)'
    ],
    correctAnswer: 'B',
    solution: '**Part 1: Concept & Formula Grounding**\nArea of a rectangle is \\(A = l \\times b\\). For constant area, \\(l_1 b_1 = l_2 b_2\\).\n\n**Part 2: Step-by-Step Mathematical Derivation**\n1. Find constant area:\n\\[A = 18 \\times 8 = 144\\text{ cm}^2\\]\n2. Compute breadth \\(b_2\\) for \\(l_2 = 24\\text{ cm}\\):\n\\[b_2 = \\frac{144}{24} = 6\\text{ cm}\\]\n\n**Part 3: Final Conclusion & Option Mapping**\nThe breadth is \\(6.0\\text{ cm}\\), which matches option B.'
  }),

  // 11. Medium
  makeOSC({
    topicCode,
    subtopic,
    difficulty: 'medium',
    bloomsTaxonomy: 'apply',
    text: 'A school timetable has \\(8\\text{ periods}\\) a day, each of \\(45\\text{ minutes}\\) duration. If the school decides to reduce the day to \\(9\\text{ periods}\\) while keeping total instruction time unchanged, how many minutes will each period last?',
    options: [
      '\\(36\\text{ minutes}\\)',
      '\\(38\\text{ minutes}\\)',
      '\\(40\\text{ minutes}\\)',
      '\\(42\\text{ minutes}\\)'
    ],
    correctAnswer: 'C',
    solution: '**Part 1: Concept & Formula Grounding**\nTotal instructional time is constant: \\(n_1 t_1 = n_2 t_2\\).\n\n**Part 2: Step-by-Step Mathematical Derivation**\n1. Total instruction time:\n\\[k = 8 \\times 45 = 360\\text{ minutes}\\]\n2. For \\(n_2 = 9\\text{ periods}\\):\n\\[t_2 = \\frac{360}{9} = 40\\text{ minutes}\\]\n\n**Part 3: Final Conclusion & Option Mapping**\nEach period will last \\(40\\text{ minutes}\\), corresponding to option C.'
  }),

  // 12. Medium
  makeOSC({
    topicCode,
    subtopic,
    difficulty: 'medium',
    bloomsTaxonomy: 'apply',
    text: 'In a mechanical balance, the balancing weight \\(W\\) and its distance \\(d\\) from the fulcrum vary inversely (Principle of Moments: \\(W_1 d_1 = W_2 d_2\\)). If a \\(36\\text{ kg}\\) mass is placed \\(2.5\\text{ m}\\) from the fulcrum, at what distance from the fulcrum must a \\(45\\text{ kg}\\) mass be placed to maintain equilibrium?',
    options: [
      '\\(1.8\\text{ m}\\)',
      '\\(2.0\\text{ m}\\)',
      '\\(2.2\\text{ m}\\)',
      '\\(2.4\\text{ m}\\)'
    ],
    correctAnswer: 'B',
    solution: '**Part 1: Concept & Formula Grounding**\nBy the law of the lever, moment about the fulcrum is constant: \\(W d = k\\).\n\n**Part 2: Step-by-Step Mathematical Derivation**\n1. Calculate constant moment:\n\\[k = 36 \\times 2.5 = 90\\text{ kg}\\cdot\\text{m}\\]\n2. Calculate distance \\(d_2\\) for \\(W_2 = 45\\text{ kg}\\):\n\\[d_2 = \\frac{90}{45} = 2.0\\text{ m}\\]\n\n**Part 3: Final Conclusion & Option Mapping**\nThe mass must be placed at \\(2.0\\text{ m}\\), which is option B.'
  }),

  // 13. Medium
  makeOSC({
    topicCode,
    subtopic,
    difficulty: 'medium',
    bloomsTaxonomy: 'apply',
    text: 'According to Boyle\'s Law, the pressure \\(P\\) of an ideal gas at constant temperature varies inversely as its volume \\(V\\). A gas occupies \\(600\\text{ mL}\\) under a pressure of \\(1.2\\text{ atm}\\). What volume will the gas occupy if the pressure is increased to \\(1.8\\text{ atm}\\)?',
    options: [
      '\\(360\\text{ mL}\\)',
      '\\(400\\text{ mL}\\)',
      '\\(450\\text{ mL}\\)',
      '\\(480\\text{ mL}\\)'
    ],
    correctAnswer: 'B',
    solution: '**Part 1: Concept & Formula Grounding**\nBoyle\'s Law states \\(P_1 V_1 = P_2 V_2 = k\\) at constant temperature.\n\n**Part 2: Step-by-Step Mathematical Derivation**\n1. Constant product:\n\\[k = P_1 V_1 = 1.2 \\times 600 = 720\\text{ atm}\\cdot\\text{mL}\\]\n2. For \\(P_2 = 1.8\\text{ atm}\\):\n\\[V_2 = \\frac{720}{1.8} = 400\\text{ mL}\\]\n\n**Part 3: Final Conclusion & Option Mapping**\nThe volume will be \\(400\\text{ mL}\\), matching option B.'
  }),

  // 14. Medium
  makeOSC({
    topicCode,
    subtopic,
    difficulty: 'medium',
    bloomsTaxonomy: 'apply',
    text: 'Two positive quantities \\(x\\) and \\(y\\) vary inversely. When \\(x = \\frac{3}{4}\\), \\(y = \\frac{8}{9}\\). What is the value of \\(y\\) when \\(x = \\frac{2}{3}\\)?',
    options: [
      '\\(\\frac{3}{4}\\)',
      '\\(1\\)',
      '\\(\\frac{4}{3}\\)',
      '\\(\\frac{5}{6}\\)'
    ],
    correctAnswer: 'B',
    solution: '**Part 1: Concept & Formula Grounding**\nIn inverse variation, \\(x_1 y_1 = x_2 y_2 = k\\).\n\n**Part 2: Step-by-Step Mathematical Derivation**\n1. Find constant product \\(k\\):\n\\[k = \\frac{3}{4} \\times \\frac{8}{9} = \\frac{3 \\times 8}{4 \\times 9} = \\frac{24}{36} = \\frac{2}{3}\\]\n2. When \\(x_2 = \\frac{2}{3}\\):\n\\[y_2 = \\frac{k}{x_2} = \\frac{2/3}{2/3} = 1\\]\n\n**Part 3: Final Conclusion & Option Mapping**\nThe value of \\(y\\) is \\(1\\), which is option B.'
  }),

  // 15. Hard
  makeOSC({
    topicCode,
    subtopic,
    difficulty: 'hard',
    bloomsTaxonomy: 'analyze',
    text: 'The gravitational force of attraction \\(F\\) between two celestial bodies varies inversely as the square of the distance \\(d\\) between their centers (\\(F \\propto \\frac{1}{d^2}\\)). If the distance between them is increased to \\(3\\) times its original value, how does the gravitational force change?',
    options: [
      'It is reduced to \\(\\frac{1}{3}\\) of its original value',
      'It is reduced to \\(\\frac{1}{6}\\) of its original value',
      'It is reduced to \\(\\frac{1}{9}\\) of its original value',
      'It is reduced to \\(\\frac{1}{27}\\) of its original value'
    ],
    correctAnswer: 'C',
    solution: '**Part 1: Concept & Formula Grounding**\nInverse-square variation is modeled as \\(F = \\frac{k}{d^2}\\).\n\n**Part 2: Step-by-Step Mathematical Derivation**\n1. Let initial force be \\(F_1 = \\frac{k}{d_1^2}\\).\n2. If distance becomes \\(d_2 = 3 d_1\\):\n\\[F_2 = \\frac{k}{(3 d_1)^2} = \\frac{k}{9 d_1^2} = \\frac{1}{9} \\left(\\frac{k}{d_1^2}\\right) = \\frac{1}{9} F_1\\]\n3. The force becomes \\(\\frac{1}{9}\\) of the original value.\n\n**Part 3: Final Conclusion & Option Mapping**\nThus, the force is reduced to \\(\\frac{1}{9}\\) of its original value, matching option C.'
  }),

  // 16. Hard
  makeOSC({
    topicCode,
    subtopic,
    difficulty: 'hard',
    bloomsTaxonomy: 'analyze',
    text: 'If \\(a\\) varies inversely as \\(b\\), and \\(b\\) is decreased by \\(20\\%\\), what is the resulting percentage change in \\(a\\)?',
    options: [
      'Increases by \\(20\\%\\)',
      'Increases by \\(25\\%\\)',
      'Decreases by \\(20\\%\\)',
      'Increases by \\(30\\%\\)'
    ],
    correctAnswer: 'B',
    solution: '**Part 1: Concept & Formula Grounding**\nFor inverse variation, \\(a_1 b_1 = a_2 b_2 = k\\).\n\n**Part 2: Step-by-Step Mathematical Derivation**\n1. When \\(b\\) decreases by \\(20\\%\\):\n\\[b_2 = b_1 - 0.20 b_1 = 0.80 b_1 = \\frac{4}{5} b_1\\]\n2. Compute the new value of \\(a\\):\n\\[a_2 = \\frac{k}{b_2} = \\frac{a_1 b_1}{\\frac{4}{5} b_1} = \\frac{5}{4} a_1 = 1.25 a_1\\]\n3. Percentage increase in \\(a\\):\n\\[(1.25 - 1) \\times 100\\% = 25\\%\\]\n\n**Part 3: Final Conclusion & Option Mapping**\nThus, \\(a\\) increases by \\(25\\%\\), corresponding to option B.'
  }),

  // 17. Hard
  makeOSC({
    topicCode,
    subtopic,
    difficulty: 'hard',
    bloomsTaxonomy: 'analyze',
    text: 'The optical power \\(P\\) (in dioptres, D) of a lens varies inversely as its focal length \\(f\\) (in meters). A lens having focal length \\(0.25\\text{ m}\\) has a power of \\(+4\\text{ D}\\). What is the focal length of a lens having an optical power of \\(+2.5\\text{ D}\\)?',
    options: [
      '\\(0.35\\text{ m}\\)',
      '\\(0.40\\text{ m}\\)',
      '\\(0.45\\text{ m}\\)',
      '\\(0.50\\text{ m}\\)'
    ],
    correctAnswer: 'B',
    solution: '**Part 1: Concept & Formula Grounding**\nOptical power relates to focal length as \\(P = \\frac{1}{f} \\iff P f = 1\\).\n\n**Part 2: Step-by-Step Mathematical Derivation**\n1. Constant of variation is \\(k = P_1 f_1 = 4 \\times 0.25 = 1\\).\n2. For power \\(P_2 = +2.5\\text{ D}\\):\n\\[f_2 = \\frac{k}{P_2} = \\frac{1}{2.5} = \\frac{10}{25} = 0.40\\text{ m}\\]\n\n**Part 3: Final Conclusion & Option Mapping**\nThe focal length is \\(0.40\\text{ m}\\) (or \\(40\\text{ cm}\\)), matching option B.'
  }),

  // 18. Hard (OAR)
  makeOAR({
    topicCode,
    subtopic,
    difficulty: 'hard',
    bloomsTaxonomy: 'analyze',
    assertion: 'If \\(x\\) varies inversely as \\(y\\), then the proportion \\(\\frac{x_1}{x_2} = \\frac{y_2}{y_1}\\) is valid for any two pairs of non-zero values.',
    reason: 'In inverse variation, the product of corresponding values is invariant (\\(x_1 y_1 = x_2 y_2\\)), which upon cross-division yields \\(\\frac{x_1}{x_2} = \\frac{y_2}{y_1}\\).',
    correctAnswer: 'A',
    solution: '**Part 1: Concept & Formula Grounding**\nThe defining relation of inverse variation is \\(xy = k\\).\n\n**Part 2: Step-by-Step Mathematical Derivation**\n1. For two pairs \\((x_1, y_1)\\) and \\((x_2, y_2)\\):\n\\[x_1 y_1 = x_2 y_2 = k\\]\n2. Dividing both sides by \\(x_2 y_1\\):\n\\[\\frac{x_1 y_1}{x_2 y_1} = \\frac{x_2 y_2}{x_2 y_1} \\implies \\frac{x_1}{x_2} = \\frac{y_2}{y_1}\\]\n3. This inverted ratio confirms that Reason (R) correctly explains Assertion (A).\n\n**Part 3: Final Conclusion & Option Mapping**\nBoth Assertion and Reason are true, and Reason is the correct explanation of Assertion (Option A).'
  }),

  // 19. Hard
  makeOSC({
    topicCode,
    subtopic,
    difficulty: 'hard',
    bloomsTaxonomy: 'analyze',
    text: 'Sound intensity \\(I\\) from a point source varies inversely as the square of the distance \\(r\\) from the source (\\(I \\propto \\frac{1}{r^2}\\)). At a distance of \\(4\\text{ m}\\), the sound intensity is \\(90\\text{ mW/m}^2\\). What is the sound intensity at a distance of \\(6\\text{ m}\\)?',
    options: [
      '\\(36\\text{ mW/m}^2\\)',
      '\\(40\\text{ mW/m}^2\\)',
      '\\(45\\text{ mW/m}^2\\)',
      '\\(60\\text{ mW/m}^2\\)'
    ],
    correctAnswer: 'B',
    solution: '**Part 1: Concept & Formula Grounding**\nInverse-square law gives \\(I r^2 = k\\), where \\(k\\) is the constant source power factor.\n\n**Part 2: Step-by-Step Mathematical Derivation**\n1. Find constant \\(k\\):\n\\[k = I_1 r_1^2 = 90 \\times 4^2 = 90 \\times 16 = 1{,}440\\text{ mW}\\]\n2. Calculate intensity \\(I_2\\) at distance \\(r_2 = 6\\text{ m}\\):\n\\[I_2 = \\frac{k}{r_2^2} = \\frac{1440}{6^2} = \\frac{1440}{36} = 40\\text{ mW/m}^2\\]\n\n**Part 3: Final Conclusion & Option Mapping**\nThe intensity is \\(40\\text{ mW/m}^2\\), corresponding to option B.'
  })
];

module.exports = questions;
