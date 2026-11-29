// scripts/variation_topics/topic_7_3_1.js
const { makeOSC, makeOAR } = require('../build_variation_practice_questions');

const topicCode = 'MH-8-MTH-7-7.3.1';
const subtopic = 'Man-days calculations';

const questions = [
  // 1. Easy
  makeOSC({
    topicCode,
    subtopic,
    difficulty: 'easy',
    bloomsTaxonomy: 'understand',
    text: 'If \\(12\\text{ workers}\\) can dig an irrigation canal in \\(10\\text{ days}\\), how many days will \\(15\\text{ workers}\\) of the same capability take to dig the identical canal?',
    options: [
      '\\(6\\text{ days}\\)',
      '\\(8\\text{ days}\\)',
      '\\(9\\text{ days}\\)',
      '\\(10\\text{ days}\\)'
    ],
    correctAnswer: 'B',
    solution: '**Part 1: Concept & Formula Grounding**\nThe total work required is measured in man-days: \\(W_1 D_1 = W_2 D_2 = \\text{Total Work}\\).\n\n**Part 2: Step-by-Step Mathematical Derivation**\n1. Calculate total work required:\n\\[12 \\times 10 = 120\\text{ man-days}\\]\n2. Solve for days \\(D_2\\) with \\(15\\text{ workers}\\):\n\\[D_2 = \\frac{120}{15} = 8\\text{ days}\\]\n\n**Part 3: Final Conclusion & Option Mapping**\nThe work will take \\(8\\text{ days}\\), corresponding to option B.'
  }),

  // 2. Easy
  makeOSC({
    topicCode,
    subtopic,
    difficulty: 'easy',
    bloomsTaxonomy: 'understand',
    text: 'A building contractor engages \\(20\\text{ painters}\\) who can paint a housing society in \\(18\\text{ days}\\). If the managing committee requires the painting to be completed in \\(12\\text{ days}\\), how many painters in total must be engaged?',
    options: [
      '\\(25\\text{ painters}\\)',
      '\\(28\\text{ painters}\\)',
      '\\(30\\text{ painters}\\)',
      '\\(32\\text{ painters}\\)'
    ],
    correctAnswer: 'C',
    solution: '**Part 1: Concept & Formula Grounding**\nNumber of workers \\(W\\) and time \\(D\\) vary inversely for a fixed amount of work: \\(W_1 D_1 = W_2 D_2\\).\n\n**Part 2: Step-by-Step Mathematical Derivation**\n1. Total painter-days needed:\n\\[20 \\times 18 = 360\\text{ painter-days}\\]\n2. Total painters needed for \\(12\\text{ days}\\):\n\\[W_2 = \\frac{360}{12} = 30\\text{ painters}\\]\n\n**Part 3: Final Conclusion & Option Mapping**\nA total of \\(30\\text{ painters}\\) must be engaged, which is option C.'
  }),

  // 3. Easy
  makeOSC({
    topicCode,
    subtopic,
    difficulty: 'easy',
    bloomsTaxonomy: 'understand',
    text: 'A team of \\(20\\text{ painters}\\) takes \\(18\\text{ days}\\) to finish an exterior wall. If the job must be finished in \\(12\\text{ days}\\), how many EXTRA painters must be hired in addition to the original team?',
    options: [
      '\\(8\\text{ extra painters}\\)',
      '\\(10\\text{ extra painters}\\)',
      '\\(12\\text{ extra painters}\\)',
      '\\(15\\text{ extra painters}\\)'
    ],
    correctAnswer: 'B',
    solution: '**Part 1: Concept & Formula Grounding**\nExtra workers = Total workers required \\(-\\) Original workforce.\n\n**Part 2: Step-by-Step Mathematical Derivation**\n1. Total painter-days = \\(20 \\times 18 = 360\\).\n2. Total painters required for \\(12\\text{ days}\\) = \\(\\frac{360}{12} = 30\\).\n3. Extra painters required:\n\\[30 - 20 = 10\\text{ extra painters}\\]\n\n**Part 3: Final Conclusion & Option Mapping**\nThus, \\(10\\text{ extra painters}\\) must be hired, matching option B.'
  }),

  // 4. Easy
  makeOSC({
    topicCode,
    subtopic,
    difficulty: 'easy',
    bloomsTaxonomy: 'understand',
    text: 'If \\(35\\text{ farmhands}\\) can harvest a wheat field in \\(16\\text{ days}\\), how many days will \\(28\\text{ farmhands}\\) take to harvest the same field working at the identical pace?',
    options: [
      '\\(18\\text{ days}\\)',
      '\\(20\\text{ days}\\)',
      '\\(22\\text{ days}\\)',
      '\\(24\\text{ days}\\)'
    ],
    correctAnswer: 'B',
    solution: '**Part 1: Concept & Formula Grounding**\nTotal work in man-days is invariant: \\(W_1 D_1 = W_2 D_2\\).\n\n**Part 2: Step-by-Step Mathematical Derivation**\n1. Calculate total work:\n\\[35 \\times 16 = 560\\text{ man-days}\\]\n2. Time taken by \\(28\\text{ farmhands}\\):\n\\[D_2 = \\frac{560}{28} = 20\\text{ days}\\]\n\n**Part 3: Final Conclusion & Option Mapping**\nIt will take \\(20\\text{ days}\\), corresponding to option B.'
  }),

  // 5. Medium
  makeOSC({
    topicCode,
    subtopic,
    difficulty: 'medium',
    bloomsTaxonomy: 'apply',
    text: 'A military outpost has food provisions sufficient for \\(180\\text{ soldiers}\\) for \\(25\\text{ days}\\). If \\(45\\text{ additional soldiers}\\) arrive at the outpost, for how many days will the provisions last assuming consumption per soldier remains unchanged?',
    options: [
      '\\(18\\text{ days}\\)',
      '\\(20\\text{ days}\\)',
      '\\(21\\text{ days}\\)',
      '\\(22\\text{ days}\\)'
    ],
    correctAnswer: 'B',
    solution: '**Part 1: Concept & Formula Grounding**\nTotal ration capacity in soldier-days is constant: \\(S_1 D_1 = S_2 D_2\\).\n\n**Part 2: Step-by-Step Mathematical Derivation**\n1. Calculate total soldier-days:\n\\[180 \\times 25 = 4{,}500\\text{ soldier-days}\\]\n2. Total soldiers after reinforcement:\n\\[S_2 = 180 + 45 = 225\\text{ soldiers}\\]\n3. Duration the provisions will last:\n\\[D_2 = \\frac{4500}{225} = 20\\text{ days}\\]\n\n**Part 3: Final Conclusion & Option Mapping**\nThe provisions will last \\(20\\text{ days}\\), which matches option B.'
  }),

  // 6. Medium
  makeOSC({
    topicCode,
    subtopic,
    difficulty: 'medium',
    bloomsTaxonomy: 'apply',
    text: 'A group of \\(24\\text{ artisans}\\) was contracted to create handicrafts over \\(30\\text{ days}\\). After working together for \\(10\\text{ days}\\), \\(8\\text{ artisans}\\) had to leave due to illness. How many more days will the remaining artisans take to finish the consignment?',
    options: [
      '\\(25\\text{ more days}\\)',
      '\\(28\\text{ more days}\\)',
      '\\(30\\text{ more days}\\)',
      '\\(32\\text{ more days}\\)'
    ],
    correctAnswer: 'C',
    solution: '**Part 1: Concept & Formula Grounding**\nRemaining work = Original workers \\(\\times\\) Remaining scheduled days.\n\n**Part 2: Step-by-Step Mathematical Derivation**\n1. After \\(10\\text{ days}\\), remaining work for \\(24\\text{ artisans}\\) is \\(30 - 10 = 20\\text{ days}\\):\n\\[\\text{Remaining work} = 24 \\times 20 = 480\\text{ artisan-days}\\]\n2. Remaining workforce = \\(24 - 8 = 16\\text{ artisans}\\).\n3. Days needed by remaining workforce:\n\\[D_{\\text{rem}} = \\frac{480}{16} = 30\\text{ days}\\]\n\n**Part 3: Final Conclusion & Option Mapping**\nThe remaining artisans will take \\(30\\text{ more days}\\), corresponding to option C.'
  }),

  // 7. Medium
  makeOSC({
    topicCode,
    subtopic,
    difficulty: 'medium',
    bloomsTaxonomy: 'apply',
    text: 'A civic project employing \\(50\\text{ workers}\\) was planned to be completed in \\(40\\text{ days}\\). After \\(10\\text{ days}\\) of work, \\(25\\text{ additional workers}\\) were deployed. How many total days did the entire project take from start to finish?',
    options: [
      '\\(28\\text{ days}\\)',
      '\\(30\\text{ days}\\)',
      '\\(32\\text{ days}\\)',
      '\\(35\\text{ days}\\)'
    ],
    correctAnswer: 'B',
    solution: '**Part 1: Concept & Formula Grounding**\nTotal duration = Initial days + Days taken by augmented workforce.\n\n**Part 2: Step-by-Step Mathematical Derivation**\n1. In the first \\(10\\text{ days}\\), work completed = \\(50 \\times 10 = 500\\text{ man-days}\\).\n2. Total work = \\(50 \\times 40 = 2{,}000\\text{ man-days}\\).\n3. Remaining work = \\(2000 - 500 = 1{,}500\\text{ man-days}\\).\n4. Augmented workforce = \\(50 + 25 = 75\\text{ workers}\\).\n5. Days to complete remaining work:\n\\[\\frac{1500}{75} = 20\\text{ days}\\]\n6. Total days = \\(10 + 20 = 30\\text{ days}\\).\n\n**Part 3: Final Conclusion & Option Mapping**\nThe total project time is \\(30\\text{ days}\\), which is option B.'
  }),

  // 8. Medium
  makeOSC({
    topicCode,
    subtopic,
    difficulty: 'medium',
    bloomsTaxonomy: 'apply',
    text: 'If \\(14\\text{ typists}\\) working \\(6\\text{ hours a day}\\) can complete typing a manuscript in \\(12\\text{ days}\\), how many days will \\(18\\text{ typists}\\) take to type the identical manuscript working \\(7\\text{ hours a day}\\)?',
    options: [
      '\\(6\\text{ days}\\)',
      '\\(8\\text{ days}\\)',
      '\\(9\\text{ days}\\)',
      '\\(10\\text{ days}\\)'
    ],
    correctAnswer: 'B',
    solution: '**Part 1: Concept & Formula Grounding**\nTotal work = \\(M_1 \\times D_1 \\times H_1 = M_2 \\times D_2 \\times H_2\\).\n\n**Part 2: Step-by-Step Mathematical Derivation**\n1. Calculate total typist-hours:\n\\[14 \\times 12 \\times 6 = 1{,}008\\text{ typist-hours}\\]\n2. For the second group of \\(18\\text{ typists}\\) working \\(7\\text{ hours/day}\\):\n\\[18 \\times 7 \\times D_2 = 1{,}008\\]\n\\[126 D_2 = 1{,}008 \\implies D_2 = \\frac{1008}{126} = 8\\text{ days}\\]\n\n**Part 3: Final Conclusion & Option Mapping**\nThey will take \\(8\\text{ days}\\), matching option B.'
  }),

  // 9. Medium
  makeOSC({
    topicCode,
    subtopic,
    difficulty: 'medium',
    bloomsTaxonomy: 'apply',
    text: 'An automated weaving factory has \\(16\\text{ power looms}\\) that take \\(21\\text{ days}\\) to produce an export order of bedsheets. If \\(2\\text{ looms}\\) suffer a mechanical failure before work begins, how many days will the remaining looms take to complete the order?',
    options: [
      '\\(22\\text{ days}\\)',
      '\\(24\\text{ days}\\)',
      '\\(25\\text{ days}\\)',
      '\\(26\\text{ days}\\)'
    ],
    correctAnswer: 'B',
    solution: '**Part 1: Concept & Formula Grounding**\nTotal machine-days are constant: \\(L_1 D_1 = L_2 D_2\\).\n\n**Part 2: Step-by-Step Mathematical Derivation**\n1. Calculate total loom-days:\n\\[16 \\times 21 = 336\\text{ loom-days}\\]\n2. Remaining operational looms = \\(16 - 2 = 14\\text{ looms}\\).\n3. Days needed:\n\\[D_2 = \\frac{336}{14} = 24\\text{ days}\\]\n\n**Part 3: Final Conclusion & Option Mapping**\nThe remaining looms will take \\(24\\text{ days}\\), corresponding to option B.'
  }),

  // 10. Medium
  makeOSC({
    topicCode,
    subtopic,
    difficulty: 'medium',
    bloomsTaxonomy: 'apply',
    text: 'In a warehouse, \\(6\\text{ men}\\) can do as much packing in a day as \\(8\\text{ women}\\). If \\(12\\text{ men}\\) can complete a packing order in \\(15\\text{ days}\\), how many days will \\(16\\text{ women}\\) take to complete the same packing order?',
    options: [
      '\\(12\\text{ days}\\)',
      '\\(15\\text{ days}\\)',
      '\\(18\\text{ days}\\)',
      '\\(20\\text{ days}\\)'
    ],
    correctAnswer: 'B',
    solution: '**Part 1: Concept & Formula Grounding**\nEstablish the work equivalence ratio: \\(6\\text{ men} = 8\\text{ women} \\implies 3\\text{ men} = 4\\text{ women}\\).\n\n**Part 2: Step-by-Step Mathematical Derivation**\n1. From the equivalence:\n\\[16\\text{ women} = 4 \\times (4\\text{ women}) = 4 \\times (3\\text{ men}) = 12\\text{ men}\\]\n2. Since \\(16\\text{ women}\\) have the exact same collective daily output as \\(12\\text{ men}\\), they will take the exact same time:\n\\[D = 15\\text{ days}\\]\n\n**Part 3: Final Conclusion & Option Mapping**\nThey will take \\(15\\text{ days}\\), which is option B.'
  }),

  // 11. Medium
  makeOSC({
    topicCode,
    subtopic,
    difficulty: 'medium',
    bloomsTaxonomy: 'apply',
    text: 'If \\(25\\text{ carpenters}\\) assemble \\(150\\text{ wooden desks}\\) in \\(6\\text{ days}\\), how many desks will \\(18\\text{ carpenters}\\) assemble in \\(10\\text{ days}\\) at the same individual work rate?',
    options: [
      '\\(160\\text{ desks}\\)',
      '\\(180\\text{ desks}\\)',
      '\\(200\\text{ desks}\\)',
      '\\(220\\text{ desks}\\)'
    ],
    correctAnswer: 'B',
    solution: '**Part 1: Concept & Formula Grounding**\nWork done varies directly with both the number of workers and the number of days: \\(\\frac{W_1}{C_1 D_1} = \\frac{W_2}{C_2 D_2}\\).\n\n**Part 2: Step-by-Step Mathematical Derivation**\n1. Rate of production per carpenter per day:\n\\[k = \\frac{150}{25 \\times 6} = \\frac{150}{150} = 1\\text{ desk per carpenter-day}\\]\n2. Desks assembled by \\(18\\text{ carpenters}\\) in \\(10\\text{ days}\\):\n\\[W_2 = 18 \\times 10 \\times 1 = 180\\text{ desks}\\]\n\n**Part 3: Final Conclusion & Option Mapping**\nThey will assemble \\(180\\text{ desks}\\), matching option B.'
  }),

  // 12. Medium
  makeOSC({
    topicCode,
    subtopic,
    difficulty: 'medium',
    bloomsTaxonomy: 'apply',
    text: 'A boarding school has food supplies for \\(320\\text{ students}\\) for \\(45\\text{ days}\\). After \\(15\\text{ days}\\), \\(80\\text{ students}\\) leave the campus for sports training. For how many more days will the remaining supplies last for the students staying back?',
    options: [
      '\\(35\\text{ more days}\\)',
      '\\(38\\text{ more days}\\)',
      '\\(40\\text{ more days}\\)',
      '\\(42\\text{ more days}\\)'
    ],
    correctAnswer: 'C',
    solution: '**Part 1: Concept & Formula Grounding**\nRemaining ration capacity = Remaining students \\(\\times\\) New duration.\n\n**Part 2: Step-by-Step Mathematical Derivation**\n1. At day \\(15\\), food left is enough for \\(320\\text{ students}\\) for \\(45 - 15 = 30\\text{ days}\\):\n\\[\\text{Remaining rations} = 320 \\times 30 = 9{,}600\\text{ student-days}\\]\n2. Students remaining on campus = \\(320 - 80 = 240\\text{ students}\\).\n3. Duration remaining food will last:\n\\[D = \\frac{9600}{240} = 40\\text{ days}\\]\n\n**Part 3: Final Conclusion & Option Mapping**\nThe supplies will last \\(40\\text{ more days}\\), corresponding to option C.'
  }),

  // 13. Medium
  makeOSC({
    topicCode,
    subtopic,
    difficulty: 'medium',
    bloomsTaxonomy: 'apply',
    text: 'A municipal team of \\(36\\text{ workers}\\) is scheduled to lay a water pipeline in \\(28\\text{ days}\\). To finish the pipeline \\(7\\text{ days}\\) ahead of schedule, how many additional workers must be recruited?',
    options: [
      '\\(10\\text{ workers}\\)',
      '\\(12\\text{ workers}\\)',
      '\\(14\\text{ workers}\\)',
      '\\(16\\text{ workers}\\)'
    ],
    correctAnswer: 'B',
    solution: '**Part 1: Concept & Formula Grounding**\nTotal work = \\(W_1 D_1 = W_2 D_2\\).\n\n**Part 2: Step-by-Step Mathematical Derivation**\n1. Total work required = \\(36 \\times 28 = 1{,}008\\text{ man-days}\\).\n2. Target duration = \\(28 - 7 = 21\\text{ days}\\).\n3. Required total workers:\n\\[W_2 = \\frac{1008}{21} = 48\\text{ workers}\\]\n4. Additional workers needed:\n\\[48 - 36 = 12\\text{ workers}\\]\n\n**Part 3: Final Conclusion & Option Mapping**\nAn additional \\(12\\text{ workers}\\) must be recruited, matching option B.'
  }),

  // 14. Medium
  makeOSC({
    topicCode,
    subtopic,
    difficulty: 'medium',
    bloomsTaxonomy: 'apply',
    text: 'If \\(20\\text{ tailors}\\) working \\(9\\text{ hours a day}\\) can stitch an order of uniforms in \\(16\\text{ days}\\), how many days will \\(15\\text{ tailors}\\) take working \\(8\\text{ hours a day}\\) to stitch the same order?',
    options: [
      '\\(20\\text{ days}\\)',
      '\\(22\\text{ days}\\)',
      '\\(24\\text{ days}\\)',
      '\\(26\\text{ days}\\)'
    ],
    correctAnswer: 'C',
    solution: '**Part 1: Concept & Formula Grounding**\nTotal work in tailor-hours is invariant: \\(T_1 H_1 D_1 = T_2 H_2 D_2\\).\n\n**Part 2: Step-by-Step Mathematical Derivation**\n1. Total work:\n\\[20 \\times 9 \\times 16 = 2{,}880\\text{ tailor-hours}\\]\n2. For the second group:\n\\[15 \\times 8 \\times D_2 = 2{,}880\\]\n\\[120 D_2 = 2{,}880 \\implies D_2 = \\frac{2880}{120} = 24\\text{ days}\\]\n\n**Part 3: Final Conclusion & Option Mapping**\nThey will take \\(24\\text{ days}\\), corresponding to option C.'
  }),

  // 15. Hard
  makeOSC({
    topicCode,
    subtopic,
    difficulty: 'hard',
    bloomsTaxonomy: 'analyze',
    text: 'A contractor engaged \\(90\\text{ laborers}\\) to construct a \\(12\\text{ km}\\) road in \\(120\\text{ days}\\). After \\(60\\text{ days}\\), it was found that only \\(4\\text{ km}\\) of the road had been completed. How many additional laborers must be hired immediately to complete the remaining work strictly on schedule?',
    options: [
      '\\(75\\text{ laborers}\\)',
      '\\(90\\text{ laborers}\\)',
      '\\(105\\text{ laborers}\\)',
      '\\(120\\text{ laborers}\\)'
    ],
    correctAnswer: 'B',
    solution: '**Part 1: Concept & Formula Grounding**\nWork-rate formula: \\(\\frac{M_1 D_1}{W_1} = \\frac{M_2 D_2}{W_2}\\).\n\n**Part 2: Step-by-Step Mathematical Derivation**\n1. In the first \\(60\\text{ days}\\), \\(90\\text{ laborers}\\) finished \\(4\\text{ km}\\):\n\\[\\text{Effort per km} = \\frac{90 \\times 60}{4} = \\frac{5400}{4} = 1{,}350\\text{ man-days/km}\\]\n2. Remaining work is \\(12 - 4 = 8\\text{ km}\\):\n\\[\\text{Remaining man-days required} = 8 \\times 1{,}350 = 10{,}800\\text{ man-days}\\]\n3. Time remaining = \\(120 - 60 = 60\\text{ days}\\).\n4. Total laborers needed for second phase:\n\\[M_2 = \\frac{10800}{60} = 180\\text{ laborers}\\]\n5. Additional laborers required:\n\\[180 - 90 = 90\\text{ laborers}\\]\n\n**Part 3: Final Conclusion & Option Mapping**\nThe contractor must hire \\(90\\text{ additional laborers}\\), which is option B.'
  }),

  // 16. Hard
  makeOSC({
    topicCode,
    subtopic,
    difficulty: 'hard',
    bloomsTaxonomy: 'analyze',
    text: 'If \\(4\\text{ men}\\) and \\(6\\text{ boys}\\) can complete an overhaul in \\(8\\text{ days}\\), while \\(3\\text{ men}\\) and \\(7\\text{ boys}\\) can complete the identical overhaul in \\(10\\text{ days}\\), what is the ratio of the daily work capacity of one man to that of one boy?',
    options: [
      '\\(9 : 1\\)',
      '\\(10 : 1\\)',
      '\\(11 : 1\\)',
      '\\(12 : 1\\)'
    ],
    correctAnswer: 'C',
    solution: '**Part 1: Concept & Formula Grounding**\nEquate total work done by both groups: \\(8(4M + 6B) = 10(3M + 7B)\\).\n\n**Part 2: Step-by-Step Mathematical Derivation**\n1. Expand both expressions of total work:\n\\[32M + 48B = 30M + 70B\\]\n2. Group like terms:\n\\[32M - 30M = 70B - 48B\\]\n\\[2M = 22B\\]\n3. Find the ratio \\(\\frac{M}{B}\\):\n\\[\\frac{M}{B} = \\frac{22}{2} = \\frac{11}{1}\\]\n\n**Part 3: Final Conclusion & Option Mapping**\nThe ratio of daily work capacity is \\(11 : 1\\), matching option C.'
  }),

  // 17. Hard
  makeOSC({
    topicCode,
    subtopic,
    difficulty: 'hard',
    bloomsTaxonomy: 'analyze',
    text: 'A gang of \\(15\\text{ masons}\\) working for \\(12\\text{ days}\\) earned a collective wage of \\(\\text{₹}108{,}000\\). At the exact same daily wage rate, how much total wage will \\(22\\text{ masons}\\) earn if they work for \\(18\\text{ days}\\)?',
    options: [
      '\\(\\text{₹}216{,}000\\)',
      '\\(\\text{₹}237{,}600\\)',
      '\\(\\text{₹}245{,}000\\)',
      '\\(\\text{₹}252{,}800\\)'
    ],
    correctAnswer: 'B',
    solution: '**Part 1: Concept & Formula Grounding**\nTotal wage varies directly with total mason-days worked: \\(\\text{Wage} = k \\times M \\times D\\).\n\n**Part 2: Step-by-Step Mathematical Derivation**\n1. Calculate total mason-days in the first contract:\n\\[15 \\times 12 = 180\\text{ mason-days}\\]\n2. Find wage rate per mason per day:\n\\[k = \\frac{108000}{180} = 600\\text{ ₹/day}\\]\n3. Calculate mason-days in the second contract:\n\\[22 \\times 18 = 396\\text{ mason-days}\\]\n4. Compute total wage:\n\\[\\text{Total Wage} = 396 \\times 600 = 237{,}600\\text{ ₹}\\]\n\n**Part 3: Final Conclusion & Option Mapping**\nThe total wage is \\(\\text{₹}237{,}600\\), corresponding to option B.'
  }),

  // 18. Hard (OAR)
  makeOAR({
    topicCode,
    subtopic,
    difficulty: 'hard',
    bloomsTaxonomy: 'analyze',
    assertion: 'If the number of workers assigned to complete a fixed task is increased by \\(50\\%\\), the time taken to complete the task decreases by \\(33\\frac{1}{3}\\%\\).',
    reason: 'Number of workers and time taken are inversely proportional; multiplying the workforce by \\(1.5 = \\frac{3}{2}\\) multiplies the time required by \\(\\frac{2}{3}\\), producing a reduction of \\(1 - \\frac{2}{3} = \\frac{1}{3} = 33\\frac{1}{3}\\%\\).',
    correctAnswer: 'A',
    solution: '**Part 1: Concept & Formula Grounding**\nFor a constant task, \\(W_1 D_1 = W_2 D_2\\).\n\n**Part 2: Step-by-Step Mathematical Derivation**\n1. \\(W_2 = W_1 + 0.50 W_1 = 1.5 W_1 = \\frac{3}{2} W_1\\).\n2. Substituting into the inverse relation:\n\\[D_2 = \\frac{W_1 D_1}{\\frac{3}{2} W_1} = \\frac{2}{3} D_1\\]\n3. The reduction in time is:\n\\[\\frac{D_1 - D_2}{D_1} = 1 - \\frac{2}{3} = \\frac{1}{3} = 33\\frac{1}{3}\\%\\n\\]\n4. Both Assertion and Reason are true, and Reason is the correct explanation of Assertion.\n\n**Part 3: Final Conclusion & Option Mapping**\nOption A is correct.'
  }),

  // 19. Hard
  makeOSC({
    topicCode,
    subtopic,
    difficulty: 'hard',
    bloomsTaxonomy: 'analyze',
    text: 'A squad of \\(18\\text{ workers}\\) can complete \\(\\frac{3}{5}\\) of a construction project in \\(15\\text{ days}\\) working \\(8\\text{ hours a day}\\). In how many days can \\(20\\text{ workers}\\) complete the remaining \\(\\frac{2}{5}\\) of the project working \\(6\\text{ hours a day}\\)?',
    options: [
      '\\(10\\text{ days}\\)',
      '\\(12\\text{ days}\\)',
      '\\(14\\text{ days}\\)',
      '\\(15\\text{ days}\\)'
    ],
    correctAnswer: 'B',
    solution: '**Part 1: Concept & Formula Grounding**\nCompound variation formula: \\(\\frac{M_1 D_1 H_1}{W_1} = \\frac{M_2 D_2 H_2}{W_2}\\).\n\n**Part 2: Step-by-Step Mathematical Derivation**\n1. Substitute given values into the proportion:\n\\[\\frac{18 \\times 15 \\times 8}{\\frac{3}{5}} = \\frac{20 \\times D_2 \\times 6}{\\frac{2}{5}}\\]\n2. Multiply both sides by \\(\\frac{1}{5}\\) to clear denominators:\n\\[\\frac{2160}{3} = \\frac{120 D_2}{2}\\]\n\\[720 = 60 D_2\\]\n3. Solve for \\(D_2\\):\n\\[D_2 = \\frac{720}{60} = 12\\text{ days}\\]\n\n**Part 3: Final Conclusion & Option Mapping**\nThe remaining work will take \\(12\\text{ days}\\), matching option B.'
  })
];

module.exports = questions;
