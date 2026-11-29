// scripts/variation_topics/topic_7_1_1.js
const { makeOSC, makeOAR } = require('../build_variation_practice_questions');

const topicCode = 'MH-8-MTH-7-7.1.1';
const subtopic = 'Concept of direct proportion (x ∝ y)';

const questions = [
  // 1. Easy
  makeOSC({
    topicCode,
    subtopic,
    difficulty: 'easy',
    bloomsTaxonomy: 'understand',
    text: 'When two quantities \\(x\\) and \\(y\\) increase or decrease together such that their ratio \\(\\frac{x}{y}\\) remains constant, the relationship is defined as:',
    options: [
      'Inverse variation',
      'Direct proportion',
      'Joint inverse variation',
      'Quadratic variation'
    ],
    correctAnswer: 'B',
    solution: '**Part 1: Concept & Formula Grounding**\nBy definition, two quantities \\(x\\) and \\(y\\) are in direct proportion (or direct variation) if their quotient or ratio remains constant: \\(\\frac{x}{y} = k\\), where \\(k\\) is a non-zero constant.\n\n**Part 2: Step-by-Step Mathematical Derivation**\n1. When \\(x\\) increases, \\(y\\) increases in the same proportion so that \\(\\frac{x_1}{y_1} = \\frac{x_2}{y_2} = k\\).\n2. This constant ratio characterises direct proportion.\n\n**Part 3: Final Conclusion & Option Mapping**\nTherefore, the relationship is direct proportion, corresponding to option B.'
  }),

  // 2. Easy
  makeOSC({
    topicCode,
    subtopic,
    difficulty: 'easy',
    bloomsTaxonomy: 'understand',
    text: 'Which of the following mathematical statements uses the variation sign to correctly express: "The circumference \\(C\\) of a circle is directly proportional to its radius \\(r\\)"?',
    options: [
      '\\(C \\propto \\frac{1}{r}\\)',
      '\\(C \\propto r^2\\)',
      '\\(C \\propto r\\)',
      '\\(C \\times r = k\\)'
    ],
    correctAnswer: 'C',
    solution: '**Part 1: Concept & Formula Grounding**\nThe Greek letter alpha (\\(\\propto\\)) is the standard mathematical symbol for variation. Direct variation between \\(C\\) and \\(r\\) is denoted as \\(C \\propto r\\).\n\n**Part 2: Step-by-Step Mathematical Derivation**\n1. Direct proportionality between two quantities \\(A\\) and \\(B\\) is written symbolically as \\(A \\propto B\\).\n2. Here, the circumference \\(C = 2\\pi r\\), so \\(C\\) varies directly as \\(r\\), represented as \\(C \\propto r\\).\n\n**Part 3: Final Conclusion & Option Mapping**\nHence, the correct symbolic statement is \\(C \\propto r\\), which matches option C.'
  }),

  // 3. Easy
  makeOSC({
    topicCode,
    subtopic,
    difficulty: 'easy',
    bloomsTaxonomy: 'understand',
    text: 'What is the characteristic shape of the graph of two variables \\(x\\) and \\(y\\) that are in direct proportion?',
    options: [
      'A rectangular hyperbola asymptotic to the axes',
      'A straight line passing through the origin \\((0,0)\\)',
      'A parabola opening along the y-axis',
      'A horizontal straight line parallel to the x-axis'
    ],
    correctAnswer: 'B',
    solution: '**Part 1: Concept & Formula Grounding**\nFor two variables in direct proportion, \\(y = kx\\). In coordinate geometry, the equation \\(y = mx + c\\) with \\(c = 0\\) represents a straight line passing through the origin.\n\n**Part 2: Step-by-Step Mathematical Derivation**\n1. The equation of direct variation is \\(y = kx\\).\n2. When \\(x = 0\\), \\(y = k(0) = 0\\). Thus, the point \\((0,0)\\) lies on the line.\n3. The graph is therefore a straight line with slope \\(k\\) passing through the origin \\((0,0)\\).\n\n**Part 3: Final Conclusion & Option Mapping**\nThus, the graph is a straight line passing through the origin, which is option B.'
  }),

  // 4. Easy
  makeOSC({
    topicCode,
    subtopic,
    difficulty: 'easy',
    bloomsTaxonomy: 'understand',
    text: 'If variable \\(p\\) varies directly as variable \\(q\\), and the value of \\(q\\) is multiplied by \\(5\\), what happens to the value of \\(p\\)?',
    options: [
      'It remains unchanged',
      'It is divided by \\(5\\)',
      'It is multiplied by \\(5\\)',
      'It increases by \\(5\\)'
    ],
    correctAnswer: 'C',
    solution: '**Part 1: Concept & Formula Grounding**\nIn direct variation, \\(p = kq\\). Any factor multiplied to one variable must multiply the other variable by the exact same factor to preserve the constant ratio \\(k\\).\n\n**Part 2: Step-by-Step Mathematical Derivation**\n1. Let the original relation be \\(p_1 = k q_1\\).\n2. If \\(q_2 = 5 q_1\\), then \\(p_2 = k q_2 = k (5 q_1) = 5 (k q_1) = 5 p_1\\).\n3. Thus, \\(p\\) is also multiplied by \\(5\\).\n\n**Part 3: Final Conclusion & Option Mapping**\nHence, \\(p\\) is multiplied by \\(5\\), matching option C.'
  }),

  // 5. Medium
  makeOSC({
    topicCode,
    subtopic,
    difficulty: 'medium',
    bloomsTaxonomy: 'apply',
    text: 'Which of the following sets of paired values \\((m, n)\\) represents a relationship of direct variation?',
    options: [
      '\\((2, 10), (4, 18), (6, 26)\\)',
      '\\((3, 12), (5, 20), (8, 32)\\)',
      '\\((2, 24), (3, 16), (4, 12)\\)',
      '\\((1, 5), (2, 8), (3, 11)\\)'
    ],
    correctAnswer: 'B',
    solution: '**Part 1: Concept & Formula Grounding**\nA set of paired values represents direct variation if and only if the ratio \\(\\frac{n}{m}\\) is identical for all pairs.\n\n**Part 2: Step-by-Step Mathematical Derivation**\nLet us evaluate the ratio \\(\\frac{n}{m}\\) for each set:\n- Option A: \\(\\frac{10}{2} = 5\\), \\(\\frac{18}{4} = 4.5\\) (Not constant)\n- Option B: \\(\\frac{12}{3} = 4\\), \\(\\frac{20}{5} = 4\\), \\(\\frac{32}{8} = 4\\) (Constant ratio \\(k = 4\\))\n- Option C: \\(2 \\times 24 = 48\\), \\(3 \\times 16 = 48\\) (Inverse variation, not direct)\n- Option D: \\(\\frac{5}{1} = 5\\), \\(\\frac{8}{2} = 4\\) (Not constant)\n\n**Part 3: Final Conclusion & Option Mapping**\nOnly option B exhibits a constant ratio of \\(4\\), so option B is correct.'
  }),

  // 6. Medium
  makeOSC({
    topicCode,
    subtopic,
    difficulty: 'medium',
    bloomsTaxonomy: 'apply',
    text: 'Which of the following algebraic equations does NOT represent direct variation between \\(x\\) and \\(y\\)?',
    options: [
      '\\(y = 7x\\)',
      '\\(\\frac{y}{x} = 9\\)',
      '\\(2y - 11x = 0\\)',
      '\\(y = 4x + 3\\)'
    ],
    correctAnswer: 'D',
    solution: '**Part 1: Concept & Formula Grounding**\nA direct variation equation must have the form \\(y = kx\\) (or \\(\\frac{y}{x} = k\\)), where the y-intercept is strictly zero. An affine linear relation \\(y = mx + c\\) with \\(c \\neq 0\\) is not a direct proportion.\n\n**Part 2: Step-by-Step Mathematical Derivation**\n1. In \\(y = 7x\\), \\(\\frac{y}{x} = 7\\) (constant ratio).\n2. In \\(\\frac{y}{x} = 9\\), \\(y = 9x\\) (constant ratio).\n3. In \\(2y - 11x = 0\\), \\(y = \\frac{11}{2}x = 5.5x\\) (constant ratio).\n4. In \\(y = 4x + 3\\), the ratio \\(\\frac{y}{x} = 4 + \\frac{3}{x}\\), which depends on \\(x\\) and is not constant.\n\n**Part 3: Final Conclusion & Option Mapping**\nTherefore, \\(y = 4x + 3\\) does not represent direct variation, making option D correct.'
  }),

  // 7. Medium
  makeOSC({
    topicCode,
    subtopic,
    difficulty: 'medium',
    bloomsTaxonomy: 'apply',
    text: 'A car consumes petrol at a steady rate. If \\(15\\text{ liters}\\) of petrol allows the car to travel \\(240\\text{ km}\\), how many kilometers can the car travel on \\(22\\text{ liters}\\) of petrol under identical road conditions?',
    options: [
      '\\(330\\text{ km}\\)',
      '\\(345\\text{ km}\\)',
      '\\(352\\text{ km}\\)',
      '\\(360\\text{ km}\\)'
    ],
    correctAnswer: 'C',
    solution: '**Part 1: Concept & Formula Grounding**\nDistance travelled \\(d\\) varies directly as the volume of petrol consumed \\(v\\): \\(\\frac{d_1}{v_1} = \\frac{d_2}{v_2}\\).\n\n**Part 2: Step-by-Step Mathematical Derivation**\n1. Given \\(d_1 = 240\\text{ km}\\) when \\(v_1 = 15\\text{ L}\\).\n2. Mileage rate \\(k = \\frac{240}{15} = 16\\text{ km/L}\\).\n3. For \\(v_2 = 22\\text{ L}\\):\n\\[d_2 = k \\times v_2 = 16 \\times 22 = 352\\text{ km}\\]\n\n**Part 3: Final Conclusion & Option Mapping**\nThe car can travel \\(352\\text{ km}\\), which corresponds to option C.'
  }),

  // 8. Medium
  makeOSC({
    topicCode,
    subtopic,
    difficulty: 'medium',
    bloomsTaxonomy: 'apply',
    text: 'The cost of \\(14\\text{ meters}\\) of high-grade silk cloth is \\(\\text{₹}2{,}940\\). What will be the cost of \\(19\\text{ meters}\\) of the same silk cloth?',
    options: [
      '\\(\\text{₹}3{,}890\\)',
      '\\(\\text{₹}3{,}990\\)',
      '\\(\\text{₹}4{,}090\\)',
      '\\(\\text{₹}4{,}180\\)'
    ],
    correctAnswer: 'B',
    solution: '**Part 1: Concept & Formula Grounding**\nThe total cost \\(C\\) varies directly as the length \\(L\\) of the cloth purchased: \\(\\frac{C_1}{L_1} = \\frac{C_2}{L_2}\\).\n\n**Part 2: Step-by-Step Mathematical Derivation**\n1. Find the rate per meter:\n\\[k = \\frac{2940}{14} = 210\\text{ ₹/m}\\]\n2. Compute the cost for \\(L_2 = 19\\text{ meters}\\):\n\\[C_2 = 210 \\times 19 = 3{,}990\\text{ ₹}\\]\n\n**Part 3: Final Conclusion & Option Mapping**\nThe cost is \\(\\text{₹}3{,}990\\), matching option B.'
  }),

  // 9. Medium
  makeOSC({
    topicCode,
    subtopic,
    difficulty: 'medium',
    bloomsTaxonomy: 'apply',
    text: 'At constant density, the mass of an iron block varies directly as its volume. If an iron block of volume \\(35\\text{ cm}^3\\) has a mass of \\(273\\text{ g}\\), what is the mass of another iron block of the same material having a volume of \\(50\\text{ cm}^3\\)?',
    options: [
      '\\(370\\text{ g}\\)',
      '\\(385\\text{ g}\\)',
      '\\(390\\text{ g}\\)',
      '\\(410\\text{ g}\\)'
    ],
    correctAnswer: 'C',
    solution: '**Part 1: Concept & Formula Grounding**\nMass \\(M\\) varies directly as volume \\(V\\): \\(M = \\rho V\\), where density \\(\\rho\\) is the constant of variation.\n\n**Part 2: Step-by-Step Mathematical Derivation**\n1. Calculate density \\(\\rho = \\frac{M_1}{V_1}\\):\n\\[\\rho = \\frac{273}{35} = 7.8\\text{ g/cm}^3\\]\n2. Calculate mass for \\(V_2 = 50\\text{ cm}^3\\):\n\\[M_2 = 7.8 \\times 50 = 390\\text{ g}\\]\n\n**Part 3: Final Conclusion & Option Mapping**\nThe mass is \\(390\\text{ g}\\), which matches option C.'
  }),

  // 10. Medium
  makeOSC({
    topicCode,
    subtopic,
    difficulty: 'medium',
    bloomsTaxonomy: 'apply',
    text: 'At a particular time of day, a vertical flagpole of height \\(9\\text{ m}\\) casts a shadow of length \\(12\\text{ m}\\). At the exact same time, what is the length of the shadow cast by an adjacent telephone pole of height \\(15\\text{ m}\\)?',
    options: [
      '\\(18\\text{ m}\\)',
      '\\(20\\text{ m}\\)',
      '\\(21.5\\text{ m}\\)',
      '\\(24\\text{ m}\\)'
    ],
    correctAnswer: 'B',
    solution: '**Part 1: Concept & Formula Grounding**\nAt a given moment, the length of the shadow \\(s\\) cast by an upright object varies directly as its height \\(h\\): \\(\\frac{s_1}{h_1} = \\frac{s_2}{h_2}\\).\n\n**Part 2: Step-by-Step Mathematical Derivation**\n1. Set up the direct proportion ratio:\n\\[\\frac{s_1}{h_1} = \\frac{12}{9} = \\frac{4}{3}\\]\n2. Calculate shadow length \\(s_2\\) for height \\(h_2 = 15\\text{ m}\\):\n\\[s_2 = 15 \\times \\frac{4}{3} = 5 \\times 4 = 20\\text{ m}\\]\n\n**Part 3: Final Conclusion & Option Mapping**\nThe length of the shadow is \\(20\\text{ m}\\), corresponding to option B.'
  }),

  // 11. Medium
  makeOSC({
    topicCode,
    subtopic,
    difficulty: 'medium',
    bloomsTaxonomy: 'apply',
    text: 'If variable \\(x\\) varies directly as variable \\(y\\), and \\(y\\) increases by \\(30\\%\\), what is the percentage change in the value of \\(x\\)?',
    options: [
      'Increases by \\(30\\%\\)',
      'Increases by \\(60\\%\\)',
      'Decreases by \\(30\\%\\)',
      'Increases by \\(15\\%\\)'
    ],
    correctAnswer: 'A',
    solution: '**Part 1: Concept & Formula Grounding**\nSince \\(x = ky\\), any proportional factor applied to \\(y\\) applies identically to \\(x\\).\n\n**Part 2: Step-by-Step Mathematical Derivation**\n1. Let initial values be \\(y_1\\) and \\(x_1 = k y_1\\).\n2. When \\(y\\) increases by \\(30\\%\\):\n\\[y_2 = y_1 + 0.30 y_1 = 1.30 y_1\\]\n3. The new value of \\(x\\) is:\n\\[x_2 = k y_2 = k (1.30 y_1) = 1.30 (k y_1) = 1.30 x_1\\]\n4. Percentage change in \\(x = \\frac{x_2 - x_1}{x_1} \\times 100\\% = 30\\%\\).\n\n**Part 3: Final Conclusion & Option Mapping**\nThus, \\(x\\) increases by \\(30\\%\\), matching option A.'
  }),

  // 12. Medium
  makeOSC({
    topicCode,
    subtopic,
    difficulty: 'medium',
    bloomsTaxonomy: 'apply',
    text: 'On an architectural blueprint, a drawing scale shows that \\(2.5\\text{ cm}\\) represents an actual distance of \\(15\\text{ meters}\\). If the actual wall of a hall is \\(9\\text{ meters}\\) long, what is its represented length on the blueprint?',
    options: [
      '\\(1.2\\text{ cm}\\)',
      '\\(1.5\\text{ cm}\\)',
      '\\(1.8\\text{ cm}\\)',
      '\\(2.0\\text{ cm}\\)'
    ],
    correctAnswer: 'B',
    solution: '**Part 1: Concept & Formula Grounding**\nMap distance \\(m\\) varies directly as actual ground distance \\(g\\): \\(\\frac{m_1}{g_1} = \\frac{m_2}{g_2}\\).\n\n**Part 2: Step-by-Step Mathematical Derivation**\n1. Calculate the scale factor \\(k = \\frac{m_1}{g_1}\\):\n\\[k = \\frac{2.5\\text{ cm}}{15\\text{ m}} = \\frac{1}{6}\\text{ cm/m}\\]\n2. For an actual length \\(g_2 = 9\\text{ m}\\):\n\\[m_2 = k \\times g_2 = \\frac{1}{6} \\times 9 = 1.5\\text{ cm}\\]\n\n**Part 3: Final Conclusion & Option Mapping**\nThe blueprint length is \\(1.5\\text{ cm}\\), matching option B.'
  }),

  // 13. Medium
  makeOSC({
    topicCode,
    subtopic,
    difficulty: 'medium',
    bloomsTaxonomy: 'apply',
    text: 'An automated printing press prints \\(840\\text{ examination sheets}\\) in \\(24\\text{ minutes}\\). How many examination sheets will it print in \\(35\\text{ minutes}\\) at the same uniform rate?',
    options: [
      '\\(1{,}155\\text{ sheets}\\)',
      '\\(1{,}200\\text{ sheets}\\)',
      '\\(1{,}225\\text{ sheets}\\)',
      '\\(1{,}260\\text{ sheets}\\)'
    ],
    correctAnswer: 'C',
    solution: '**Part 1: Concept & Formula Grounding**\nNumber of sheets \\(N\\) printed varies directly with time \\(t\\): \\(\\frac{N_1}{t_1} = \\frac{N_2}{t_2}\\).\n\n**Part 2: Step-by-Step Mathematical Derivation**\n1. Printing rate \\(k = \\frac{840}{24} = 35\\text{ sheets per minute}\\).\n2. For \\(t_2 = 35\\text{ minutes}\\):\n\\[N_2 = 35 \\times 35 = 1{,}225\\text{ sheets}\\]\n\n**Part 3: Final Conclusion & Option Mapping**\nThe press will print \\(1{,}225\\text{ sheets}\\), which is option C.'
  }),

  // 14. Medium
  makeOSC({
    topicCode,
    subtopic,
    difficulty: 'medium',
    bloomsTaxonomy: 'apply',
    text: 'An irrigation pump discharges \\(480\\text{ liters}\\) of water into a channel in \\(8\\text{ minutes}\\). How many liters of water will be discharged if the pump runs continuously for \\(1\\text{ hour and } 15\\text{ minutes}\\)?',
    options: [
      '\\(4{,}200\\text{ liters}\\)',
      '\\(4{,}350\\text{ liters}\\)',
      '\\(4{,}500\\text{ liters}\\)',
      '\\(4{,}800\\text{ liters}\\)'
    ],
    correctAnswer: 'C',
    solution: '**Part 1: Concept & Formula Grounding**\nVolume of water \\(V\\) discharged varies directly as operating time \\(t\\): \\(\\frac{V_1}{t_1} = \\frac{V_2}{t_2}\\).\n\n**Part 2: Step-by-Step Mathematical Derivation**\n1. Pumping rate:\n\\[k = \\frac{480\\text{ L}}{8\\text{ min}} = 60\\text{ L/min}\\]\n2. Convert \\(1\\text{ hour and } 15\\text{ minutes}\\) into minutes:\n\\[t_2 = 60 + 15 = 75\\text{ minutes}\\]\n3. Compute volume discharged:\n\\[V_2 = 60 \\times 75 = 4{,}500\\text{ liters}\\]\n\n**Part 3: Final Conclusion & Option Mapping**\nThe discharge is \\(4{,}500\\text{ liters}\\), corresponding to option C.'
  }),

  // 15. Hard
  makeOSC({
    topicCode,
    subtopic,
    difficulty: 'hard',
    bloomsTaxonomy: 'analyze',
    text: 'The vertical distance \\(s\\) through which a stone falls from rest varies directly as the square of the time of fall \\(t\\) (i.e. \\(s \\propto t^2\\)). If the stone drops \\(45\\text{ m}\\) in \\(3\\text{ seconds}\\), what distance does it drop during the first \\(5\\text{ seconds}\\)?',
    options: [
      '\\(75\\text{ m}\\)',
      '\\(100\\text{ m}\\)',
      '\\(125\\text{ m}\\)',
      '\\(150\\text{ m}\\)'
    ],
    correctAnswer: 'C',
    solution: '**Part 1: Concept & Formula Grounding**\nGiven \\(s \\propto t^2\\), the equation connecting \\(s\\) and \\(t\\) is \\(s = k t^2\\), where \\(k\\) is the constant of variation.\n\n**Part 2: Step-by-Step Mathematical Derivation**\n1. Substitute \\(s_1 = 45\\) and \\(t_1 = 3\\):\n\\[45 = k \\times 3^2 = 9k \\implies k = \\frac{45}{9} = 5\\]\n2. Now calculate distance \\(s_2\\) for \\(t_2 = 5\\text{ seconds}\\):\n\\[s_2 = k \\times 5^2 = 5 \\times 25 = 125\\text{ m}\\]\n\n**Part 3: Final Conclusion & Option Mapping**\nThe distance dropped is \\(125\\text{ m}\\), which corresponds to option C.'
  }),

  // 16. Hard
  makeOSC({
    topicCode,
    subtopic,
    difficulty: 'hard',
    bloomsTaxonomy: 'analyze',
    text: 'If \\(p\\) varies directly as \\(q\\), and \\(p = 3.6\\) when \\(q = 1.5\\), determine the value of \\(q\\) when \\(p = 8.4\\).',
    options: [
      '\\(3.2\\)',
      '\\(3.5\\)',
      '\\(3.8\\)',
      '\\(4.2\\)'
    ],
    correctAnswer: 'B',
    solution: '**Part 1: Concept & Formula Grounding**\nSince \\(p \\propto q\\), \\(\\frac{p_1}{q_1} = \\frac{p_2}{q_2} = k\\).\n\n**Part 2: Step-by-Step Mathematical Derivation**\n1. Find the constant of variation:\n\\[k = \\frac{3.6}{1.5} = \\frac{36}{15} = 2.4\\]\n2. Substitute \\(p_2 = 8.4\\) to find \\(q_2\\):\n\\[q_2 = \\frac{p_2}{k} = \\frac{8.4}{2.4} = \\frac{84}{24} = \\frac{7}{2} = 3.5\\]\n\n**Part 3: Final Conclusion & Option Mapping**\nThe value of \\(q\\) is \\(3.5\\), which is option B.'
  }),

  // 17. Hard
  makeOSC({
    topicCode,
    subtopic,
    difficulty: 'hard',
    bloomsTaxonomy: 'analyze',
    text: 'The area \\(A\\) of an equilateral triangle varies directly as the square of its side length \\(a\\). When the side is \\(6\\text{ cm}\\), its area is \\(9\\sqrt{3}\\text{ cm}^2\\). What is its area when the side length is increased to \\(10\\text{ cm}\\)?',
    options: [
      '\\(20\\sqrt{3}\\text{ cm}^2\\)',
      '\\(25\\sqrt{3}\\text{ cm}^2\\)',
      '\\(30\\sqrt{3}\\text{ cm}^2\\)',
      '\\(36\\sqrt{3}\\text{ cm}^2\\)'
    ],
    correctAnswer: 'B',
    solution: '**Part 1: Concept & Formula Grounding**\nGiven \\(A \\propto a^2\\), the ratio \\(\\frac{A_1}{a_1^2} = \\frac{A_2}{a_2^2} = k\\).\n\n**Part 2: Step-by-Step Mathematical Derivation**\n1. Find constant \\(k\\):\n\\[k = \\frac{9\\sqrt{3}}{6^2} = \\frac{9\\sqrt{3}}{36} = \\frac{\\sqrt{3}}{4}\\]\n2. Compute \\(A_2\\) for side \\(a_2 = 10\\text{ cm}\\):\n\\[A_2 = k \\times 10^2 = \\frac{\\sqrt{3}}{4} \\times 100 = 25\\sqrt{3}\\text{ cm}^2\\]\n\n**Part 3: Final Conclusion & Option Mapping**\nThe area is \\(25\\sqrt{3}\\text{ cm}^2\\), matching option B.'
  }),

  // 18. Hard (OAR)
  makeOAR({
    topicCode,
    subtopic,
    difficulty: 'hard',
    bloomsTaxonomy: 'analyze',
    assertion: 'If \\(u\\) varies directly as \\(v\\), then \\(\\frac{u_1}{v_1} = \\frac{u_2}{v_2}\\) holds true for any two non-zero pairs of values.',
    reason: 'In direct variation, the quotient of the two corresponding quantities is always invariant and equal to a non-zero constant \\(k\\).',
    correctAnswer: 'A',
    solution: '**Part 1: Concept & Formula Grounding**\nBy definition of direct proportion, \\(u = kv\\), which implies \\(\\frac{u}{v} = k\\) for all pairs where \\(v \\neq 0\\).\n\n**Part 2: Step-by-Step Mathematical Derivation**\n1. For initial values, \\(\\frac{u_1}{v_1} = k\\).\n2. For subsequent values, \\(\\frac{u_2}{v_2} = k\\).\n3. Equating both gives \\(\\frac{u_1}{v_1} = \\frac{u_2}{v_2}\\).\n4. Reason (R) states the core principle that the quotient is invariant, which directly explains why Assertion (A) is true.\n\n**Part 3: Final Conclusion & Option Mapping**\nBoth Assertion and Reason are true, and Reason is the correct explanation of Assertion (Option A).'
  }),

  // 19. Hard
  makeOSC({
    topicCode,
    subtopic,
    difficulty: 'hard',
    bloomsTaxonomy: 'analyze',
    text: 'The kinetic energy \\(E\\) of a moving car of constant mass varies directly as the square of its speed \\(v\\). If the speed of the car increases by \\(40\\%\\), by what percentage does its kinetic energy increase?',
    options: [
      '\\(40\\%\\)',
      '\\(80\\%\\)',
      '\\(96\\%\\)',
      '\\(140\\%\\)'
    ],
    correctAnswer: 'C',
    solution: '**Part 1: Concept & Formula Grounding**\nKinetic energy is given by \\(E = k v^2\\). When the velocity changes by a factor, the kinetic energy scales with the square of that factor.\n\n**Part 2: Step-by-Step Mathematical Derivation**\n1. Let initial speed be \\(v_1\\) and initial kinetic energy be \\(E_1 = k v_1^2\\).\n2. When speed increases by \\(40\\%\\):\n\\[v_2 = v_1 + 0.40 v_1 = 1.40 v_1\\]\n3. The new kinetic energy is:\n\\[E_2 = k (1.40 v_1)^2 = k (1.96 v_1^2) = 1.96 E_1\\]\n4. Percentage increase:\n\\[\\frac{E_2 - E_1}{E_1} \\times 100\\% = (1.96 - 1) \\times 100\\% = 96\\%\\]\n\n**Part 3: Final Conclusion & Option Mapping**\nThe kinetic energy increases by \\(96\\%\\), which is option C.'
  })
];

module.exports = questions;
