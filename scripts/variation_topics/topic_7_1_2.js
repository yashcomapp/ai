// scripts/variation_topics/topic_7_1_2.js
const { makeOSC, makeOAR } = require('../build_variation_practice_questions');

const topicCode = 'MH-8-MTH-7-7.1.2';
const subtopic = 'Equation of variation x = ky';

const questions = [
  // 1. Easy
  makeOSC({
    topicCode,
    subtopic,
    difficulty: 'easy',
    bloomsTaxonomy: 'understand',
    text: 'The perimeter \\(P\\) of an equilateral triangle varies directly as its side length \\(s\\). If the constant of variation is \\(3\\), what is the equation of variation?',
    options: [
      '\\(P = \\frac{3}{s}\\)',
      '\\(P = 3s\\)',
      '\\(Ps = 3\\)',
      '\\(P = s + 3\\)'
    ],
    correctAnswer: 'B',
    solution: '**Part 1: Concept & Formula Grounding**\nFor direct variation between two variables with constant of variation \\(k\\), the equation of variation is given by \\(y = kx\\).\n\n**Part 2: Step-by-Step Mathematical Derivation**\n1. Here, \\(P\\) varies directly as \\(s\\), so \\(P \\propto s\\).\n2. Replacing proportionality with constant \\(k = 3\\) yields \\(P = 3s\\).\n\n**Part 3: Final Conclusion & Option Mapping**\nThus, the equation of variation is \\(P = 3s\\), which corresponds to option B.'
  }),

  // 2. Easy
  makeOSC({
    topicCode,
    subtopic,
    difficulty: 'easy',
    bloomsTaxonomy: 'understand',
    text: 'If the equation of direct variation connecting distance \\(d\\) and time \\(t\\) is \\(d = 45t\\), which algebraic expression gives \\(t\\) in terms of \\(d\\)?',
    options: [
      '\\(t = \\frac{d}{45}\\)',
      '\\(t = 45d\\)',
      '\\(t = d - 45\\)',
      '\\(t = \\frac{45}{d}\\)'
    ],
    correctAnswer: 'A',
    solution: '**Part 1: Concept & Formula Grounding**\nIn any linear equation of variation \\(y = kx\\), solving for \\(x\\) is achieved by dividing both sides by the non-zero constant \\(k\\): \\(x = \\frac{y}{k}\\).\n\n**Part 2: Step-by-Step Mathematical Derivation**\n1. Starting with \\(d = 45t\\).\n2. Divide both sides by \\(45\\):\n\\[t = \\frac{d}{45}\\]\n\n**Part 3: Final Conclusion & Option Mapping**\nHence, \\(t = \\frac{d}{45}\\), matching option A.'
  }),

  // 3. Easy
  makeOSC({
    topicCode,
    subtopic,
    difficulty: 'easy',
    bloomsTaxonomy: 'understand',
    text: 'According to Hooke\'s Law, the extension \\(e\\) produced in an elastic spring varies directly as the load \\(w\\) suspended from it. If the constant of variation is \\(k = 0.4\\text{ cm/N}\\), what is the equation of variation?',
    options: [
      '\\(e w = 0.4\\)',
      '\\(e = 0.4w\\)',
      '\\(w = 0.4e^2\\)',
      '\\(e = \\frac{0.4}{w}\\)'
    ],
    correctAnswer: 'B',
    solution: '**Part 1: Concept & Formula Grounding**\nDirect variation between dependent variable \\(e\\) and independent variable \\(w\\) with constant \\(k\\) is modeled as \\(e = kw\\).\n\n**Part 2: Step-by-Step Mathematical Derivation**\n1. Given \\(e \\propto w\\) and \\(k = 0.4\\).\n2. Substituting \\(k\\) gives \\(e = 0.4w\\).\n\n**Part 3: Final Conclusion & Option Mapping**\nTherefore, the equation of variation is \\(e = 0.4w\\), corresponding to option B.'
  }),

  // 4. Easy
  makeOSC({
    topicCode,
    subtopic,
    difficulty: 'easy',
    bloomsTaxonomy: 'understand',
    text: 'Which of the following equations correctly represents direct variation between two variables \\(A\\) and \\(B\\)?',
    options: [
      '\\(AB = 18\\)',
      '\\(A + B = 12\\)',
      '\\(A = 5B\\)',
      '\\(A = \\frac{7}{B}\\)'
    ],
    correctAnswer: 'C',
    solution: '**Part 1: Concept & Formula Grounding**\nDirect variation requires the quotient of the two variables to be a constant: \\(\\frac{A}{B} = k \\implies A = kB\\).\n\n**Part 2: Step-by-Step Mathematical Derivation**\n1. \\(AB = 18\\) and \\(A = \\frac{7}{B}\\) represent inverse variation.\n2. \\(A + B = 12\\) represents a linear sum relation, not a proportion.\n3. \\(A = 5B\\) is strictly of the form \\(A = kB\\) with \\(k = 5\\).\n\n**Part 3: Final Conclusion & Option Mapping**\nThus, \\(A = 5B\\) represents direct variation, which is option C.'
  }),

  // 5. Medium
  makeOSC({
    topicCode,
    subtopic,
    difficulty: 'medium',
    bloomsTaxonomy: 'apply',
    text: 'If variable \\(M\\) varies directly as variable \\(N\\), and \\(M = 54\\) when \\(N = 9\\), find the governing equation of variation.',
    options: [
      '\\(MN = 486\\)',
      '\\(M = 6N\\)',
      '\\(N = 6M\\)',
      '\\(M = N + 45\\)'
    ],
    correctAnswer: 'B',
    solution: '**Part 1: Concept & Formula Grounding**\nFor \\(M \\propto N\\), the equation of variation is \\(M = kN\\), where \\(k = \\frac{M}{N}\\).\n\n**Part 2: Step-by-Step Mathematical Derivation**\n1. Compute constant of variation \\(k\\):\n\\[k = \\frac{M}{N} = \\frac{54}{9} = 6\\]\n2. Substitute \\(k = 6\\) back into the formula:\n\\[M = 6N\\]\n\n**Part 3: Final Conclusion & Option Mapping**\nThe equation of variation is \\(M = 6N\\), matching option B.'
  }),

  // 6. Medium
  makeOSC({
    topicCode,
    subtopic,
    difficulty: 'medium',
    bloomsTaxonomy: 'apply',
    text: 'If variable \\(V\\) varies directly as absolute temperature \\(T\\), and \\(V = 17.5\\text{ liters}\\) when \\(T = 2.5\\text{ K}\\), what is the equation of variation connecting \\(V\\) and \\(T\\)?',
    options: [
      '\\(V = 7T\\)',
      '\\(VT = 43.75\\)',
      '\\(V = 0.7T\\)',
      '\\(T = 7V\\)'
    ],
    correctAnswer: 'A',
    solution: '**Part 1: Concept & Formula Grounding**\nSince \\(V \\propto T\\), \\(V = kT\\). The constant of variation \\(k\\) is obtained from the known paired values.\n\n**Part 2: Step-by-Step Mathematical Derivation**\n1. Determine \\(k\\):\n\\[k = \\frac{V}{T} = \\frac{17.5}{2.5} = 7\\]\n2. The equation of variation is therefore:\n\\[V = 7T\\]\n\n**Part 3: Final Conclusion & Option Mapping**\nThe equation is \\(V = 7T\\), which is option A.'
  }),

  // 7. Medium
  makeOSC({
    topicCode,
    subtopic,
    difficulty: 'medium',
    bloomsTaxonomy: 'apply',
    text: 'The electrical resistance \\(R\\) of a uniform metal wire varies directly as its length \\(L\\). A wire of length \\(15\\text{ m}\\) has a resistance of \\(4.5\\ \\Omega\\). What is the equation of variation relating \\(R\\) and \\(L\\)?',
    options: [
      '\\(R = 0.3L\\)',
      '\\(R = 3L\\)',
      '\\(RL = 67.5\\)',
      '\\(L = 0.3R\\)'
    ],
    correctAnswer: 'A',
    solution: '**Part 1: Concept & Formula Grounding**\nResistance is proportional to length: \\(R \\propto L \\implies R = kL\\).\n\n**Part 2: Step-by-Step Mathematical Derivation**\n1. Find constant \\(k\\):\n\\[k = \\frac{R}{L} = \\frac{4.5\\ \\Omega}{15\\text{ m}} = 0.3\\ \\Omega/\\text{m}\\]\n2. Formulate the equation:\n\\[R = 0.3L\\]\n\n**Part 3: Final Conclusion & Option Mapping**\nThus, the equation is \\(R = 0.3L\\), corresponding to option A.'
  }),

  // 8. Medium
  makeOSC({
    topicCode,
    subtopic,
    difficulty: 'medium',
    bloomsTaxonomy: 'apply',
    text: 'Variable \\(y\\) varies directly as the square root of \\(x\\) (i.e. \\(y \\propto \\sqrt{x}\\)). If \\(y = 18\\) when \\(x = 36\\), which equation describes this variation?',
    options: [
      '\\(y = 0.5\\sqrt{x}\\)',
      '\\(y = 3\\sqrt{x}\\)',
      '\\(y = 6\\sqrt{x}\\)',
      '\\(y^2 = 3x\\)'
    ],
    correctAnswer: 'B',
    solution: '**Part 1: Concept & Formula Grounding**\nWhen \\(y \\propto \\sqrt{x}\\), the equation of variation is \\(y = k\\sqrt{x}\\).\n\n**Part 2: Step-by-Step Mathematical Derivation**\n1. Substitute \\(y = 18\\) and \\(x = 36\\):\n\\[18 = k \\sqrt{36} = k \\times 6 \\implies k = \\frac{18}{6} = 3\\]\n2. Write the equation with \\(k = 3\\):\n\\[y = 3\\sqrt{x}\\]\n\n**Part 3: Final Conclusion & Option Mapping**\nThe equation of variation is \\(y = 3\\sqrt{x}\\), which matches option B.'
  }),

  // 9. Medium
  makeOSC({
    topicCode,
    subtopic,
    difficulty: 'medium',
    bloomsTaxonomy: 'apply',
    text: 'A freelance programmer\'s earnings \\(E\\) vary directly as the hours worked \\(h\\). She earned \\(\\text{₹}4{,}800\\) for \\(16\\text{ hours}\\) of work. Use the equation of variation to calculate her earnings for \\(25\\text{ hours}\\).',
    options: [
      '\\(\\text{₹}7{,}200\\)',
      '\\(\\text{₹}7{,}500\\)',
      '\\(\\text{₹}7{,}800\\)',
      '\\(\\text{₹}8{,}000\\)'
    ],
    correctAnswer: 'B',
    solution: '**Part 1: Concept & Formula Grounding**\nEarnings vary directly as hours: \\(E = kh\\), where \\(k\\) is the hourly remuneration rate.\n\n**Part 2: Step-by-Step Mathematical Derivation**\n1. Hourly rate:\n\\[k = \\frac{E}{h} = \\frac{4800}{16} = 300\\text{ ₹/h}\\]\n2. Equation of variation: \\(E = 300h\\).\n3. For \\(h = 25\\text{ hours}\\):\n\\[E = 300 \\times 25 = 7{,}500\\text{ ₹}\\]\n\n**Part 3: Final Conclusion & Option Mapping**\nHer earnings will be \\(\\text{₹}7{,}500\\), corresponding to option B.'
  }),

  // 10. Medium
  makeOSC({
    topicCode,
    subtopic,
    difficulty: 'medium',
    bloomsTaxonomy: 'apply',
    text: 'Simple interest \\(I\\) earned on a fixed deposit at a constant annual rate varies directly as the time period \\(t\\) (in years). If \\(I = \\text{₹}1{,}800\\) for \\(3\\text{ years}\\), find the equation of variation and the interest accumulated over \\(5.5\\text{ years}\\).',
    options: [
      '\\(I = 600t\\) and \\(\\text{₹}3{,}300\\)',
      '\\(I = 500t\\) and \\(\\text{₹}2{,}750\\)',
      '\\(I = 600t\\) and \\(\\text{₹}3{,}600\\)',
      '\\(I = 450t\\) and \\(\\text{₹}2{,}475\\)'
    ],
    correctAnswer: 'A',
    solution: '**Part 1: Concept & Formula Grounding**\nSimple interest is given by \\(I = kt\\), where annual interest \\(k = \\frac{I}{t}\\).\n\n**Part 2: Step-by-Step Mathematical Derivation**\n1. Annual interest rate factor:\n\\[k = \\frac{1800}{3} = 600\\text{ ₹/year}\\]\n2. Equation of variation is \\(I = 600t\\).\n3. For \\(t = 5.5\\text{ years}\\):\n\\[I = 600 \\times 5.5 = 3{,}300\\text{ ₹}\\]\n\n**Part 3: Final Conclusion & Option Mapping**\nThe equation is \\(I = 600t\\) and the interest is \\(\\text{₹}3{,}300\\), which matches option A.'
  }),

  // 11. Medium
  makeOSC({
    topicCode,
    subtopic,
    difficulty: 'medium',
    bloomsTaxonomy: 'apply',
    text: 'The volume \\(V\\) of liquid in a cylindrical storage tank of fixed cross-sectional area varies directly as the depth \\(h\\). When the depth is \\(4\\text{ m}\\), the volume is \\(154\\text{ m}^3\\). What is the equation of variation in fractional form?',
    options: [
      '\\(V = \\frac{35}{2} h\\)',
      '\\(V = \\frac{77}{2} h\\)',
      '\\(V = \\frac{154}{3} h\\)',
      '\\(V = 38 h\\)'
    ],
    correctAnswer: 'B',
    solution: '**Part 1: Concept & Formula Grounding**\nVolume varies directly as depth: \\(V = kh\\), where \\(k = \\frac{V}{h}\\).\n\n**Part 2: Step-by-Step Mathematical Derivation**\n1. Calculate constant \\(k\\):\n\\[k = \\frac{154}{4} = \\frac{77}{2} = 38.5\\text{ m}^2\\]\n2. Formulate the equation of variation:\n\\[V = \\frac{77}{2} h\\]\n\n**Part 3: Final Conclusion & Option Mapping**\nThe equation of variation is \\(V = \\frac{77}{2} h\\), corresponding to option B.'
  }),

  // 12. Medium
  makeOSC({
    topicCode,
    subtopic,
    difficulty: 'medium',
    bloomsTaxonomy: 'apply',
    text: 'The value in Indian Rupees (\\(R\\)) varies directly with the amount in US Dollars (\\(D\\)). If \\(\\$50\\) converts to \\(\\text{₹}4{,}150\\), write the equation of variation and find the value of \\(\\$120\\).',
    options: [
      '\\(R = 83D\\) and \\(\\text{₹}9{,}960\\)',
      '\\(R = 81D\\) and \\(\\text{₹}9{,}720\\)',
      '\\(R = 85D\\) and \\(\\text{₹}10{,}200\\)',
      '\\(R = 82D\\) and \\(\\text{₹}9{,}840\\)'
    ],
    correctAnswer: 'A',
    solution: '**Part 1: Concept & Formula Grounding**\nCurrency conversion is a direct proportion: \\(R = kD\\), with exchange rate \\(k = \\frac{R}{D}\\).\n\n**Part 2: Step-by-Step Mathematical Derivation**\n1. Find exchange rate \\(k\\):\n\\[k = \\frac{4150}{50} = 83\\text{ ₹/\\$}\\]\n2. Equation of variation is \\(R = 83D\\).\n3. For \\(D = 120\\):\n\\[R = 83 \\times 120 = 9{,}960\\text{ ₹}\\]\n\n**Part 3: Final Conclusion & Option Mapping**\nThe equation is \\(R = 83D\\) and converted value is \\(\\text{₹}9{,}960\\), which is option A.'
  }),

  // 13. Medium
  makeOSC({
    topicCode,
    subtopic,
    difficulty: 'medium',
    bloomsTaxonomy: 'apply',
    text: 'In a DC electrical circuit with fixed resistance, potential difference \\(V\\) (in volts) varies directly as current \\(I\\) (in amperes). If \\(V = 48\\text{ V}\\) when \\(I = 3.2\\text{ A}\\), find the equation of variation.',
    options: [
      '\\(V = 12I\\)',
      '\\(V = 15I\\)',
      '\\(V = 16I\\)',
      '\\(VI = 153.6\\)'
    ],
    correctAnswer: 'B',
    solution: '**Part 1: Concept & Formula Grounding**\nBy Ohm\'s Law, \\(V = IR\\), where resistance \\(R\\) is the constant of variation \\(k = \\frac{V}{I}\\).\n\n**Part 2: Step-by-Step Mathematical Derivation**\n1. Find constant \\(k\\):\n\\[k = \\frac{48}{3.2} = \\frac{480}{32} = 15\\ \\Omega\\]\n2. Substitute \\(k = 15\\) into the direct variation equation:\n\\[V = 15I\\]\n\n**Part 3: Final Conclusion & Option Mapping**\nThe equation of variation is \\(V = 15I\\), which is option B.'
  }),

  // 14. Medium
  makeOSC({
    topicCode,
    subtopic,
    difficulty: 'medium',
    bloomsTaxonomy: 'apply',
    text: 'The mass of flour \\(F\\) (in grams) required for baking cookies varies directly as the number of cookies \\(c\\). If \\(450\\text{ g}\\) of flour makes \\(30\\text{ cookies}\\), what is the equation of variation and how much flour is needed for \\(72\\text{ cookies}\\)?',
    options: [
      '\\(F = 15c\\) and \\(1{,}080\\text{ g}\\)',
      '\\(F = 12c\\) and \\(864\\text{ g}\\)',
      '\\(F = 18c\\) and \\(1{,}296\\text{ g}\\)',
      '\\(F = 15c\\) and \\(1{,}050\\text{ g}\\)'
    ],
    correctAnswer: 'A',
    solution: '**Part 1: Concept & Formula Grounding**\nDirect variation formula is \\(F = kc\\), where \\(k = \\frac{F}{c}\\) is flour needed per cookie.\n\n**Part 2: Step-by-Step Mathematical Derivation**\n1. Calculate \\(k\\):\n\\[k = \\frac{450\\text{ g}}{30} = 15\\text{ g/cookie}\\]\n2. Equation of variation is \\(F = 15c\\).\n3. For \\(c = 72\\text{ cookies}\\):\n\\[F = 15 \\times 72 = 1{,}080\\text{ g}\\]\n\n**Part 3: Final Conclusion & Option Mapping**\nThe equation is \\(F = 15c\\) and flour needed is \\(1{,}080\\text{ g}\\), matching option A.'
  }),

  // 15. Hard
  makeOSC({
    topicCode,
    subtopic,
    difficulty: 'hard',
    bloomsTaxonomy: 'analyze',
    text: 'The volume \\(V\\) of a sphere varies directly as the cube of its radius \\(r\\) (i.e. \\(V \\propto r^3\\)). When \\(r = 3\\text{ cm}\\), \\(V = 36\\pi\\text{ cm}^3\\). Formulate the equation of variation and compute \\(V\\) when \\(r = 6\\text{ cm}\\).',
    options: [
      '\\(V = \\frac{4}{3}\\pi r^3\\) and \\(144\\pi\\text{ cm}^3\\)',
      '\\(V = \\frac{4}{3}\\pi r^3\\) and \\(288\\pi\\text{ cm}^3\\)',
      '\\(V = 4\\pi r^3\\) and \\(864\\pi\\text{ cm}^3\\)',
      '\\(V = \\frac{2}{3}\\pi r^3\\) and \\(144\\pi\\text{ cm}^3\\)'
    ],
    correctAnswer: 'B',
    solution: '**Part 1: Concept & Formula Grounding**\nGiven \\(V \\propto r^3\\), the equation is \\(V = k r^3\\), where \\(k = \\frac{V}{r^3}\\).\n\n**Part 2: Step-by-Step Mathematical Derivation**\n1. Substitute known values:\n\\[36\\pi = k \\times 3^3 = 27k \\implies k = \\frac{36\\pi}{27} = \\frac{4}{3}\\pi\\]\n2. The equation of variation is \\(V = \\frac{4}{3}\\pi r^3\\).\n3. For \\(r = 6\\text{ cm}\\):\n\\[V = \\frac{4}{3}\\pi \\times 6^3 = \\frac{4}{3}\\pi \\times 216 = 4\\pi \\times 72 = 288\\pi\\text{ cm}^3\\]\n\n**Part 3: Final Conclusion & Option Mapping**\nThe equation is \\(V = \\frac{4}{3}\\pi r^3\\) and volume is \\(288\\pi\\text{ cm}^3\\), which is option B.'
  }),

  // 16. Hard
  makeOSC({
    topicCode,
    subtopic,
    difficulty: 'hard',
    bloomsTaxonomy: 'analyze',
    text: 'The aerodynamic lift \\(L\\) on a glider wing varies directly as the square of flight speed \\(v\\). When \\(v = 30\\text{ m/s}\\), the lift is \\(1{,}800\\text{ N}\\). Express the equation of variation and find the lift when speed increases to \\(50\\text{ m/s}\\).',
    options: [
      '\\(L = 2v^2\\) and \\(4{,}500\\text{ N}\\)',
      '\\(L = 2v^2\\) and \\(5{,}000\\text{ N}\\)',
      '\\(L = 3v^2\\) and \\(7{,}500\\text{ N}\\)',
      '\\(L = 1.5v^2\\) and \\(3{,}750\\text{ N}\\)'
    ],
    correctAnswer: 'B',
    solution: '**Part 1: Concept & Formula Grounding**\nSince \\(L \\propto v^2\\), the equation of variation is \\(L = k v^2\\).\n\n**Part 2: Step-by-Step Mathematical Derivation**\n1. Find constant \\(k\\):\n\\[k = \\frac{L}{v^2} = \\frac{1800}{30^2} = \\frac{1800}{900} = 2\\text{ N/(m/s)}^2\\]\n2. The equation is \\(L = 2v^2\\).\n3. For \\(v = 50\\text{ m/s}\\):\n\\[L = 2 \\times 50^2 = 2 \\times 2500 = 5{,}000\\text{ N}\\]\n\n**Part 3: Final Conclusion & Option Mapping**\nThe equation is \\(L = 2v^2\\) and lift is \\(5{,}000\\text{ N}\\), matching option B.'
  }),

  // 17. Hard
  makeOSC({
    topicCode,
    subtopic,
    difficulty: 'hard',
    bloomsTaxonomy: 'analyze',
    text: 'Hydrostatic gauge pressure \\(P\\) (in kPa) varies directly as liquid depth \\(h\\) (in meters). If \\(P = 49\\text{ kPa}\\) at depth \\(h = 5\\text{ m}\\), state the equation of variation and calculate the depth at which the gauge pressure reaches \\(117.6\\text{ kPa}\\).',
    options: [
      '\\(P = 9.8h\\) and \\(11\\text{ m}\\)',
      '\\(P = 9.8h\\) and \\(12\\text{ m}\\)',
      '\\(P = 9.6h\\) and \\(12.25\\text{ m}\\)',
      '\\(P = 10h\\) and \\(11.76\\text{ m}\\)'
    ],
    correctAnswer: 'B',
    solution: '**Part 1: Concept & Formula Grounding**\nPressure varies directly as depth: \\(P = kh\\), where \\(k = \\frac{P}{h}\\).\n\n**Part 2: Step-by-Step Mathematical Derivation**\n1. Calculate constant \\(k\\):\n\\[k = \\frac{49}{5} = 9.8\\text{ kPa/m}\\]\n2. Equation of variation is \\(P = 9.8h\\).\n3. To find depth \\(h\\) when \\(P = 117.6\\text{ kPa}\\):\n\\[h = \\frac{117.6}{9.8} = \\frac{1176}{98} = 12\\text{ m}\\]\n\n**Part 3: Final Conclusion & Option Mapping**\nThe equation is \\(P = 9.8h\\) and depth is \\(12\\text{ m}\\), corresponding to option B.'
  }),

  // 18. Hard (OAR)
  makeOAR({
    topicCode,
    subtopic,
    difficulty: 'hard',
    bloomsTaxonomy: 'analyze',
    assertion: 'The equation \\(y = 3x + 12\\) does not represent direct variation between \\(x\\) and \\(y\\).',
    reason: 'An equation of direct variation between two variables must be of the form \\(y = kx\\) with zero constant term (zero y-intercept).',
    correctAnswer: 'A',
    solution: '**Part 1: Concept & Formula Grounding**\nDirect variation requires the ratio \\(\\frac{y}{x}\\) to be constant for all values of \\(x\\).\n\n**Part 2: Step-by-Step Mathematical Derivation**\n1. In \\(y = 3x + 12\\), the ratio is \\(\\frac{y}{x} = 3 + \\frac{12}{x}\\), which changes as \\(x\\) varies.\n2. The general form of direct variation is \\(y = kx\\), where the graph passes through \\((0,0)\\).\n3. Because \\(y = 3x + 12\\) has a non-zero y-intercept of \\(12\\), it is an affine relationship, not direct proportion.\n4. Both Assertion and Reason are true, and Reason is the correct explanation of Assertion.\n\n**Part 3: Final Conclusion & Option Mapping**\nOption A is correct.'
  }),

  // 19. Hard
  makeOSC({
    topicCode,
    subtopic,
    difficulty: 'hard',
    bloomsTaxonomy: 'analyze',
    text: 'The mass \\(M\\) of a uniform copper cable varies directly as its length \\(L\\). A spool containing \\(28\\text{ m}\\) of this cable has a mass of \\(1.96\\text{ kg}\\). Write the equation of variation and calculate the length of this cable that will weigh \\(5.25\\text{ kg}\\).',
    options: [
      '\\(M = 0.07L\\) and \\(70\\text{ m}\\)',
      '\\(M = 0.07L\\) and \\(75\\text{ m}\\)',
      '\\(M = 0.08L\\) and \\(65.6\\text{ m}\\)',
      '\\(M = 0.06L\\) and \\(87.5\\text{ m}\\)'
    ],
    correctAnswer: 'B',
    solution: '**Part 1: Concept & Formula Grounding**\nSince mass is proportional to length, \\(M = kL\\), where \\(k = \\frac{M}{L}\\).\n\n**Part 2: Step-by-Step Mathematical Derivation**\n1. Calculate constant \\(k\\):\n\\[k = \\frac{1.96}{28} = 0.07\\text{ kg/m}\\]\n2. Equation of variation is \\(M = 0.07L\\).\n3. To find \\(L\\) when \\(M = 5.25\\text{ kg}\\):\n\\[L = \\frac{5.25}{0.07} = \\frac{525}{7} = 75\\text{ m}\\]\n\n**Part 3: Final Conclusion & Option Mapping**\nThe equation is \\(M = 0.07L\\) and length is \\(75\\text{ m}\\), which is option B.'
  })
];

module.exports = questions;
