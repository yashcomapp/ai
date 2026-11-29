// scripts/variation_topics/topic_7_3_2.js
const { makeOSC, makeOAR } = require('../build_variation_practice_questions');

const topicCode = 'MH-8-MTH-7-7.3.2';
const subtopic = 'Speed and time variations in transportation';

const questions = [
  // 1. Easy
  makeOSC({
    topicCode,
    subtopic,
    difficulty: 'easy',
    bloomsTaxonomy: 'understand',
    text: 'For a journey between two stations covering a fixed distance, how do the uniform speed \\(v\\) of a train and the journey time \\(t\\) vary mathematically?',
    options: [
      'Directly (\\(v \\propto t\\))',
      'Inversely (\\(v \\propto \\frac{1}{t}\\))',
      'As the square of time (\\(v \\propto t^2\\))',
      'No variation'
    ],
    correctAnswer: 'B',
    solution: '**Part 1: Concept & Formula Grounding**\nBy the kinematics relation \\(\\text{Distance} = \\text{Speed} \\times \\text{Time}\\), when distance \\(d\\) is fixed, \\(vt = d = \\text{constant}\\).\n\n**Part 2: Step-by-Step Mathematical Derivation**\n1. Rewriting gives \\(v = \\frac{d}{t}\\).\n2. Because \\(d\\) is constant, increasing the speed \\(v\\) causes a proportional decrease in journey duration \\(t\\).\n3. This represents inverse variation, written symbolically as \\(v \\propto \\frac{1}{t}\\).\n\n**Part 3: Final Conclusion & Option Mapping**\nThus, speed and time vary inversely, which corresponds to option B.'
  }),

  // 2. Easy
  makeOSC({
    topicCode,
    subtopic,
    difficulty: 'easy',
    bloomsTaxonomy: 'understand',
    text: 'An intercity train covers the distance between Pune and Mumbai in \\(3\\text{ hours}\\) at an average speed of \\(64\\text{ km/h}\\). If a high-speed express train covers the same track at an average speed of \\(96\\text{ km/h}\\), what will be its journey time?',
    options: [
      '\\(1.5\\text{ hours}\\)',
      '\\(2.0\\text{ hours}\\)',
      '\\(2.25\\text{ hours}\\)',
      '\\(2.5\\text{ hours}\\)'
    ],
    correctAnswer: 'B',
    solution: '**Part 1: Concept & Formula Grounding**\nSince track distance is fixed, \\(v_1 t_1 = v_2 t_2 = \\text{Distance}\\).\n\n**Part 2: Step-by-Step Mathematical Derivation**\n1. Calculate total track distance:\n\\[d = 64 \\times 3 = 192\\text{ km}\\]\n2. Calculate time \\(t_2\\) at speed \\(v_2 = 96\\text{ km/h}\\):\n\\[t_2 = \\frac{192}{96} = 2.0\\text{ hours}\\]\n\n**Part 3: Final Conclusion & Option Mapping**\nThe journey time will be \\(2.0\\text{ hours}\\), which matches option B.'
  }),

  // 3. Easy
  makeOSC({
    topicCode,
    subtopic,
    difficulty: 'easy',
    bloomsTaxonomy: 'understand',
    text: 'A motorist completes a highway journey in \\(4.5\\text{ hours}\\) driving at a steady speed of \\(60\\text{ km/h}\\). At what average speed must she drive to complete the same journey in exactly \\(3\\text{ hours}\\)?',
    options: [
      '\\(75\\text{ km/h}\\)',
      '\\(80\\text{ km/h}\\)',
      '\\(90\\text{ km/h}\\)',
      '\\(95\\text{ km/h}\\)'
    ],
    correctAnswer: 'C',
    solution: '**Part 1: Concept & Formula Grounding**\nFixed journey distance implies \\(v_1 t_1 = v_2 t_2\\).\n\n**Part 2: Step-by-Step Mathematical Derivation**\n1. Find distance:\n\\[d = 60 \\times 4.5 = 270\\text{ km}\\]\n2. Find required speed \\(v_2\\) for \\(t_2 = 3\\text{ hours}\\):\n\\[v_2 = \\frac{270}{3} = 90\\text{ km/h}\\]\n\n**Part 3: Final Conclusion & Option Mapping**\nShe must drive at \\(90\\text{ km/h}\\), corresponding to option C.'
  }),

  // 4. Easy
  makeOSC({
    topicCode,
    subtopic,
    difficulty: 'easy',
    bloomsTaxonomy: 'understand',
    text: 'A delivery truck takes \\(4.5\\text{ hours}\\) at \\(60\\text{ km/h}\\) to reach a distribution depot. If the driver increases speed to \\(90\\text{ km/h}\\), how much time (in hours) is saved on the trip?',
    options: [
      '\\(1.0\\text{ hour}\\)',
      '\\(1.25\\text{ hours}\\)',
      '\\(1.5\\text{ hours}\\)',
      '\\(1.75\\text{ hours}\\)'
    ],
    correctAnswer: 'C',
    solution: '**Part 1: Concept & Formula Grounding**\nTime saved = Original journey time \\(-\\) New journey time.\n\n**Part 2: Step-by-Step Mathematical Derivation**\n1. Distance = \\(60 \\times 4.5 = 270\\text{ km}\\).\n2. New time at \\(90\\text{ km/h}\\) = \\(\\frac{270}{90} = 3.0\\text{ hours}\\).\n3. Time saved:\n\\[4.5 - 3.0 = 1.5\\text{ hours}\\]\n\n**Part 3: Final Conclusion & Option Mapping**\nThe time saved is \\(1.5\\text{ hours}\\) (or \\(90\\text{ minutes}\\)), matching option C.'
  }),

  // 5. Medium
  makeOSC({
    topicCode,
    subtopic,
    difficulty: 'medium',
    bloomsTaxonomy: 'apply',
    text: 'A state transport bus travels between two towns at an average speed of \\(48\\text{ km/h}\\) in \\(2\\text{ hours and } 30\\text{ minutes}\\). If its speed is reduced to \\(40\\text{ km/h}\\) due to road repairs, what will be the new journey duration?',
    options: [
      '\\(2\\text{ hours and } 50\\text{ minutes}\\)',
      '\\(3\\text{ hours}\\)',
      '\\(3\\text{ hours and } 10\\text{ minutes}\\)',
      '\\(3\\text{ hours and } 15\\text{ minutes}\\)'
    ],
    correctAnswer: 'B',
    solution: '**Part 1: Concept & Formula Grounding**\nExpress time as a decimal and apply the distance invariant \\(d = vt\\).\n\n**Part 2: Step-by-Step Mathematical Derivation**\n1. Convert initial time to hours:\n\\[t_1 = 2\\text{ h } 30\\text{ min} = 2.5\\text{ hours}\\]\n2. Compute journey distance:\n\\[d = 48 \\times 2.5 = 120\\text{ km}\\]\n3. Calculate new time at \\(40\\text{ km/h}\\):\n\\[t_2 = \\frac{120}{40} = 3\\text{ hours}\\]\n\n**Part 3: Final Conclusion & Option Mapping**\nThe new duration is \\(3\\text{ hours}\\), which is option B.'
  }),

  // 6. Medium
  makeOSC({
    topicCode,
    subtopic,
    difficulty: 'medium',
    bloomsTaxonomy: 'apply',
    text: 'A car travels from Nashik to Shirdi at an average speed of \\(56\\text{ km/h}\\), taking \\(1\\text{ hour and } 45\\text{ minutes}\\). If the traveler wants to reach Shirdi \\(25\\text{ minutes}\\) earlier, what must be his new average speed?',
    options: [
      '\\(68\\text{ km/h}\\)',
      '\\(70\\text{ km/h}\\)',
      '\\(73.5\\text{ km/h}\\)',
      '\\(75\\text{ km/h}\\)'
    ],
    correctAnswer: 'C',
    solution: '**Part 1: Concept & Formula Grounding**\nTarget speed \\(v = \\frac{d}{t_{\\text{target}}}\\), where distance \\(d = v_1 t_1\\).\n\n**Part 2: Step-by-Step Mathematical Derivation**\n1. Initial time in hours:\n\\[t_1 = 1\\text{ h } 45\\text{ min} = 105\\text{ minutes} = \\frac{105}{60} = 1.75\\text{ hours}\\]\n2. Distance between the towns:\n\\[d = 56 \\times 1.75 = 98\\text{ km}\\]\n3. Target time:\n\\[t_{\\text{target}} = 105 - 25 = 80\\text{ minutes} = \\frac{80}{60} = \\frac{4}{3}\\text{ hours}\\]\n4. Required average speed:\n\\[v_2 = \\frac{98}{4/3} = 98 \\times \\frac{3}{4} = \\frac{294}{4} = 73.5\\text{ km/h}\\]\n\n**Part 3: Final Conclusion & Option Mapping**\nThe required speed is \\(73.5\\text{ km/h}\\), corresponding to option C.'
  }),

  // 7. Medium
  makeOSC({
    topicCode,
    subtopic,
    difficulty: 'medium',
    bloomsTaxonomy: 'apply',
    text: 'A freight train covers a dedicated freight corridor in \\(10\\text{ hours}\\). If locomotive upgrades allow its average speed to be increased by \\(25\\%\\), how many hours will the freight run take now?',
    options: [
      '\\(7.5\\text{ hours}\\)',
      '\\(8.0\\text{ hours}\\)',
      '\\(8.5\\text{ hours}\\)',
      '\\(9.0\\text{ hours}\\)'
    ],
    correctAnswer: 'B',
    solution: '**Part 1: Concept & Formula Grounding**\nSpeed and time are inversely proportional: \\(v_1 t_1 = v_2 t_2\\).\n\n**Part 2: Step-by-Step Mathematical Derivation**\n1. Increased speed is \\(v_2 = 1.25 v_1 = \\frac{5}{4} v_1\\).\n2. Substituting into the inverse variation equation:\n\\[v_1 \\times 10 = \\left(\\frac{5}{4} v_1\\right) \\times t_2\\]\n3. Solve for \\(t_2\\):\n\\[t_2 = \\frac{10 \\times 4}{5} = 8.0\\text{ hours}\\]\n\n**Part 3: Final Conclusion & Option Mapping**\nThe run will take \\(8.0\\text{ hours}\\), which matches option B.'
  }),

  // 8. Medium
  makeOSC({
    topicCode,
    subtopic,
    difficulty: 'medium',
    bloomsTaxonomy: 'apply',
    text: 'A metro train\'s cruising speed is increased by \\(20\\%\\) on an underground corridor. By what percentage is the running time between the two terminus stations reduced?',
    options: [
      '\\(15\\%\\)',
      '\\(16\\frac{2}{3}\\%\\)',
      '\\(20\\%\\)',
      '\\(25\\%\\)'
    ],
    correctAnswer: 'B',
    solution: '**Part 1: Concept & Formula Grounding**\nWhen speed multiplies by \\(m\\), time multiplies by \\(\\frac{1}{m}\\).\n\n**Part 2: Step-by-Step Mathematical Derivation**\n1. New speed \\(v_2 = 1.20 v_1 = \\frac{6}{5} v_1\\).\n2. New time \\(t_2 = \\frac{t_1}{6/5} = \\frac{5}{6} t_1\\).\n3. Percentage reduction in time:\n\\[\\left(1 - \\frac{5}{6}\\right) \\times 100\\% = \\frac{1}{6} \\times 100\\% = 16\\frac{2}{3}\\%\\approx 16.67\\%\\]\n\n**Part 3: Final Conclusion & Option Mapping**\nThe running time is reduced by \\(16\\frac{2}{3}\\%\\), corresponding to option B.'
  }),

  // 9. Medium
  makeOSC({
    topicCode,
    subtopic,
    difficulty: 'medium',
    bloomsTaxonomy: 'apply',
    text: 'A student walks from home to school at an average pace of \\(4\\text{ km/h}\\) and reaches in \\(30\\text{ minutes}\\). If she cycles along the exact same path at \\(12\\text{ km/h}\\), how many minutes will she take to reach school?',
    options: [
      '\\(8\\text{ minutes}\\)',
      '\\(10\\text{ minutes}\\)',
      '\\(12\\text{ minutes}\\)',
      '\\(15\\text{ minutes}\\)'
    ],
    correctAnswer: 'B',
    solution: '**Part 1: Concept & Formula Grounding**\nFor a constant route distance, \\(v_1 t_1 = v_2 t_2\\).\n\n**Part 2: Step-by-Step Mathematical Derivation**\n1. Distance to school:\n\\[d = 4\\text{ km/h} \\times \\frac{30}{60}\\text{ h} = 4 \\times 0.5 = 2\\text{ km}\\]\n2. Cycling time:\n\\[t_2 = \\frac{2\\text{ km}}{12\\text{ km/h}} = \\frac{1}{6}\\text{ hour}\\]\n3. Convert to minutes:\n\\[\\frac{1}{6} \\times 60 = 10\\text{ minutes}\\]\n\n**Part 3: Final Conclusion & Option Mapping**\nShe will take \\(10\\text{ minutes}\\), which is option B.'
  }),

  // 10. Medium
  makeOSC({
    topicCode,
    subtopic,
    difficulty: 'medium',
    bloomsTaxonomy: 'apply',
    text: 'An electric locomotive covers a test circuit in \\(40\\text{ minutes}\\) at a speed of \\(108\\text{ km/h}\\). If the trial requires the circuit to be covered in \\(30\\text{ minutes}\\), what must be the new average speed expressed in \\(\\text{m/s}\\)?',
    options: [
      '\\(36\\text{ m/s}\\)',
      '\\(40\\text{ m/s}\\)',
      '\\(45\\text{ m/s}\\)',
      '\\(48\\text{ m/s}\\)'
    ],
    correctAnswer: 'B',
    solution: '**Part 1: Concept & Formula Grounding**\nUse inverse variation to find the required speed in km/h, then multiply by \\(\\frac{5}{18}\\) to convert to m/s.\n\n**Part 2: Step-by-Step Mathematical Derivation**\n1. Distance of the circuit:\n\\[d = 108 \\times \\frac{40}{60} = 108 \\times \\frac{2}{3} = 72\\text{ km}\\]\n2. Speed for \\(30\\text{ minutes}\\) (\\(0.5\\text{ h}\\)):\n\\[v_2 = \\frac{72}{0.5} = 144\\text{ km/h}\\]\n3. Convert to \\(\\text{m/s}\\):\n\\[v_2 = 144 \\times \\frac{5}{18} = 8 \\times 5 = 40\\text{ m/s}\\]\n\n**Part 3: Final Conclusion & Option Mapping**\nThe required speed is \\(40\\text{ m/s}\\), matching option B.'
  }),

  // 11. Medium
  makeOSC({
    topicCode,
    subtopic,
    difficulty: 'medium',
    bloomsTaxonomy: 'apply',
    text: 'Two sedans travel the same route between two cities. Sedan A travels at \\(72\\text{ km/h}\\) and Sedan B travels at \\(54\\text{ km/h}\\). If Sedan B takes \\(40\\text{ minutes}\\) longer than Sedan A to complete the journey, what is the distance between the two cities?',
    options: [
      '\\(120\\text{ km}\\)',
      '\\(135\\text{ km}\\)',
      '\\(144\\text{ km}\\)',
      '\\(160\\text{ km}\\)'
    ],
    correctAnswer: 'C',
    solution: '**Part 1: Concept & Formula Grounding**\nTravel time difference is \\(t_B - t_A = \\frac{d}{v_B} - \\frac{d}{v_A}\\).\n\n**Part 2: Step-by-Step Mathematical Derivation**\n1. Time difference in hours:\n\\[40\\text{ minutes} = \\frac{40}{60} = \\frac{2}{3}\\text{ hour}\\]\n2. Set up the equation:\n\\[\\frac{d}{54} - \\frac{d}{72} = \\frac{2}{3}\\]\n3. Find common denominator of \\(54\\) and \\(72\\) (LCM = \\(216\\)):\n\\[\\frac{4d - 3d}{216} = \\frac{2}{3} \\implies \\frac{d}{216} = \\frac{2}{3}\\]\n4. Solve for \\(d\\):\n\\[d = 216 \\times \\frac{2}{3} = 72 \\times 2 = 144\\text{ km}\\]\n\n**Part 3: Final Conclusion & Option Mapping**\nThe distance is \\(144\\text{ km}\\), corresponding to option C.'
  }),

  // 12. Medium
  makeOSC({
    topicCode,
    subtopic,
    difficulty: 'medium',
    bloomsTaxonomy: 'apply',
    text: 'A commercial airplane was delayed by \\(30\\text{ minutes}\\) on departure for a destination \\(1{,}500\\text{ km}\\) away. To make up the lost time and arrive on schedule, the captain increased cruising speed by \\(250\\text{ km/h}\\) over the standard speed. What was the normal cruising speed?',
    options: [
      '\\(650\\text{ km/h}\\)',
      '\\(700\\text{ km/h}\\)',
      '\\(750\\text{ km/h}\\)',
      '\\(800\\text{ km/h}\\)'
    ],
    correctAnswer: 'C',
    solution: '**Part 1: Concept & Formula Grounding**\nLet normal speed be \\(v\\). The time saved by increasing speed to \\(v + 250\\) must equal \\(30\\text{ minutes} = 0.5\\text{ hour}\\).\n\n**Part 2: Step-by-Step Mathematical Derivation**\n1. Equation for time difference:\n\\[\\frac{1500}{v} - \\frac{1500}{v + 250} = \\frac{1}{2}\\]\n2. Simplify:\n\\[1500 \\left(\\frac{250}{v(v + 250)}\\right) = \\frac{1}{2} \\implies v(v + 250) = 1500 \\times 250 \\times 2 = 750{,}000\\]\n3. Factor the quadratic equation:\n\\[v^2 + 250v - 750000 = 0 \\implies (v - 750)(v + 1000) = 0\\]\n4. Since speed must be positive, \\(v = 750\\text{ km/h}\\).\n\n**Part 3: Final Conclusion & Option Mapping**\nThe normal speed was \\(750\\text{ km/h}\\), matching option C.'
  }),

  // 13. Medium
  makeOSC({
    topicCode,
    subtopic,
    difficulty: 'medium',
    bloomsTaxonomy: 'apply',
    text: 'A courier van travels from hub A to hub B at \\(60\\text{ km/h}\\) and returns along the identical road at \\(90\\text{ km/h}\\). What is the harmonic average speed for the entire round trip?',
    options: [
      '\\(72\\text{ km/h}\\)',
      '\\(74\\text{ km/h}\\)',
      '\\(75\\text{ km/h}\\)',
      '\\(76\\text{ km/h}\\)'
    ],
    correctAnswer: 'A',
    solution: '**Part 1: Concept & Formula Grounding**\nFor equal forward and return distances, average speed is the harmonic mean: \\(v_{\\text{avg}} = \\frac{2 v_1 v_2}{v_1 + v_2}\\).\n\n**Part 2: Step-by-Step Mathematical Derivation**\n1. Substitute speeds \\(v_1 = 60\\) and \\(v_2 = 90\\):\n\\[v_{\\text{avg}} = \\frac{2 \\times 60 \\times 90}{60 + 90} = \\frac{10800}{150}\\]\n2. Divide:\n\\[v_{\\text{avg}} = \\frac{1080}{15} = 72\\text{ km/h}\\]\n\n**Part 3: Final Conclusion & Option Mapping**\nThe average speed is \\(72\\text{ km/h}\\), which corresponds to option A.'
  }),

  // 14. Medium
  makeOSC({
    topicCode,
    subtopic,
    difficulty: 'medium',
    bloomsTaxonomy: 'apply',
    text: 'A motorized ferry crosses a lake in \\(1\\text{ hour and } 12\\text{ minutes}\\) running at \\(25\\text{ km/h}\\). If its speed is reduced to \\(20\\text{ km/h}\\) due to high waves, how many additional minutes will the crossing take?',
    options: [
      '\\(15\\text{ minutes}\\)',
      '\\(18\\text{ minutes}\\)',
      '\\(20\\text{ minutes}\\)',
      '\\(24\\text{ minutes}\\)'
    ],
    correctAnswer: 'B',
    solution: '**Part 1: Concept & Formula Grounding**\nDistance across the lake is constant: \\(d = v_1 t_1 = v_2 t_2\\).\n\n**Part 2: Step-by-Step Mathematical Derivation**\n1. Convert initial time to hours:\n\\[t_1 = 1\\text{ h } 12\\text{ min} = 1 + \\frac{12}{60} = 1.2\\text{ hours}\\]\n2. Lake crossing distance:\n\\[d = 25 \\times 1.2 = 30\\text{ km}\\]\n3. Time at \\(20\\text{ km/h}\\):\n\\[t_2 = \\frac{30}{20} = 1.5\\text{ hours} = 90\\text{ minutes}\\]\n4. Extra time taken:\n\\[90 - 72 = 18\\text{ minutes}\\]\n\n**Part 3: Final Conclusion & Option Mapping**\nThe crossing takes \\(18\\text{ additional minutes}\\), which is option B.'
  }),

  // 15. Hard
  makeOSC({
    topicCode,
    subtopic,
    difficulty: 'hard',
    bloomsTaxonomy: 'analyze',
    text: 'A commuter driving at \\(40\\text{ km/h}\\) reaches his office \\(15\\text{ minutes}\\) late. If he increases his driving speed to \\(60\\text{ km/h}\\), he arrives \\(5\\text{ minutes}\\) early. What is the distance between his home and his office?',
    options: [
      '\\(36\\text{ km}\\)',
      '\\(40\\text{ km}\\)',
      '\\(45\\text{ km}\\)',
      '\\(48\\text{ km}\\)'
    ],
    correctAnswer: 'B',
    solution: '**Part 1: Concept & Formula Grounding**\nThe difference in transit time between late and early arrivals is \\(t_1 - t_2\\).\n\n**Part 2: Step-by-Step Mathematical Derivation**\n1. Time difference:\n\\[\\Delta t = 15\\text{ min late} - (-5\\text{ min early}) = 20\\text{ minutes} = \\frac{20}{60} = \\frac{1}{3}\\text{ hour}\\]\n2. Express using distance \\(d\\):\n\\[\\frac{d}{40} - \\frac{d}{60} = \\frac{1}{3}\\]\n3. Simplify the left side:\n\\[\\frac{3d - 2d}{120} = \\frac{1}{3} \\implies \\frac{d}{120} = \\frac{1}{3}\\]\n4. Solve for \\(d\\):\n\\[d = \\frac{120}{3} = 40\\text{ km}\\]\n\n**Part 3: Final Conclusion & Option Mapping**\nThe distance is \\(40\\text{ km}\\), matching option B.'
  }),

  // 16. Hard
  makeOSC({
    topicCode,
    subtopic,
    difficulty: 'hard',
    bloomsTaxonomy: 'analyze',
    text: 'A commuter driving at \\(40\\text{ km/h}\\) reaches his workplace \\(15\\text{ minutes}\\) late, and at \\(60\\text{ km/h}\\) arrives \\(5\\text{ minutes}\\) early (one-way distance \\(40\\text{ km}\\)). At what exact speed must he drive to arrive precisely on time?',
    options: [
      '\\(48\\text{ km/h}\\)',
      '\\(50\\text{ km/h}\\)',
      '\\(53\\frac{1}{3}\\text{ km/h}\\)',
      '\\(55\\text{ km/h}\\)'
    ],
    correctAnswer: 'C',
    solution: '**Part 1: Concept & Formula Grounding**\nPunctual speed = \\(\\frac{\\text{Distance}}{\\text{Scheduled Time}}\\).\n\n**Part 2: Step-by-Step Mathematical Derivation**\n1. At \\(40\\text{ km/h}\\), travel time is:\n\\[t_1 = \\frac{40\\text{ km}}{40\\text{ km/h}} = 1\\text{ hour} = 60\\text{ minutes}\\]\n2. Since he is \\(15\\text{ minutes}\\) late, the scheduled time is:\n\\[t_{\\text{exact}} = 60 - 15 = 45\\text{ minutes} = \\frac{45}{60} = \\frac{3}{4}\\text{ hour}\\]\n3. Required punctual speed:\n\\[v_{\\text{exact}} = \\frac{40}{3/4} = \\frac{160}{3} = 53\\frac{1}{3}\\text{ km/h}\\]\n\n**Part 3: Final Conclusion & Option Mapping**\nThe required speed is \\(53\\frac{1}{3}\\text{ km/h}\\), corresponding to option C.'
  }),

  // 17. Hard
  makeOSC({
    topicCode,
    subtopic,
    difficulty: 'hard',
    bloomsTaxonomy: 'analyze',
    text: 'A van travels a total distance of \\(180\\text{ km}\\). It travels the first \\(90\\text{ km}\\) at \\(45\\text{ km/h}\\) and the remaining \\(90\\text{ km}\\) at \\(90\\text{ km/h}\\). What would be the difference in total transit time if the van had instead traveled the entire \\(180\\text{ km}\\) at the uniform harmonic average speed of \\(60\\text{ km/h}\\)?',
    options: [
      '\\(0\\text{ minutes (both take identical time)}\\)',
      '\\(15\\text{ minutes}\\)',
      '\\(20\\text{ minutes}\\)',
      '\\(30\\text{ minutes}\\)'
    ],
    correctAnswer: 'A',
    solution: '**Part 1: Concept & Formula Grounding**\nHarmonic mean average speed is precisely defined as the single uniform speed that covers the combined distance in the exact same total time.\n\n**Part 2: Step-by-Step Mathematical Derivation**\n1. Time for split trip:\n\\[t_1 = \\frac{90}{45} = 2\\text{ hours},\\quad t_2 = \\frac{90}{90} = 1\\text{ hour}\\]\n\\[\\text{Total time} = 2 + 1 = 3\\text{ hours}\\]\n2. Time for uniform trip at \\(60\\text{ km/h}\\):\n\\[t = \\frac{180}{60} = 3\\text{ hours}\\]\n3. Time difference:\n\\[3 - 3 = 0\\text{ hours}\\]\n\n**Part 3: Final Conclusion & Option Mapping**\nThe difference is \\(0\\text{ minutes}\\), which is option A.'
  }),

  // 18. Hard (OAR)
  makeOAR({
    topicCode,
    subtopic,
    difficulty: 'hard',
    bloomsTaxonomy: 'analyze',
    assertion: 'If the average speed of a vehicle covering a fixed journey is increased by \\(p\\%\\), the journey time decreases by \\(\\frac{100p}{100 + p}\\%\\).',
    reason: 'Because speed and travel time are inversely proportional (\\(vt = k\\)), multiplying speed by \\(\\left(1 + \\frac{p}{100}\\right)\\) multiplies travel time by \\(\\frac{1}{1 + p/100}\\), resulting in a fractional decrease of \\(\\frac{p/100}{1 + p/100} = \\frac{p}{100 + p}\\).',
    correctAnswer: 'A',
    solution: '**Part 1: Concept & Formula Grounding**\nFor fixed distance \\(d\\), speed \\(v\\) and time \\(t\\) satisfy \\(vt = d\\).\n\n**Part 2: Step-by-Step Mathematical Derivation**\n1. New speed: \\(v\' = v\\left(1 + \\frac{p}{100}\\right) = v\\left(\\frac{100 + p}{100}\\right)\\).\n2. Since \\(v\' t\' = vt\\), we have \\(t\' = t \\times \\frac{100}{100 + p}\\).\n3. Fractional decrease in time is:\n\\[\\frac{t - t\'}{t} = 1 - \\frac{100}{100 + p} = \\frac{100 + p - 100}{100 + p} = \\frac{p}{100 + p}\\]\n4. Percentage reduction is \\(\\frac{100p}{100 + p}\\%\\).\n5. Reason (R) provides the exact mathematical derivation of Assertion (A).\n\n**Part 3: Final Conclusion & Option Mapping**\nBoth Assertion and Reason are true, and Reason is the correct explanation of Assertion (Option A).'
  }),

  // 19. Hard
  makeOSC({
    topicCode,
    subtopic,
    difficulty: 'hard',
    bloomsTaxonomy: 'analyze',
    text: 'Three transport vehicles P, Q, and R travel the same fixed distance. The ratio of their average speeds is \\(2 : 3 : 5\\). What is the ratio of the travel times taken by P, Q, and R to complete the distance?',
    options: [
      '\\(5 : 3 : 2\\)',
      '\\(15 : 10 : 6\\)',
      '\\(12 : 8 : 5\\)',
      '\\(10 : 6 : 15\\)'
    ],
    correctAnswer: 'B',
    solution: '**Part 1: Concept & Formula Grounding**\nFor a constant distance, time taken is inversely proportional to speed: \\(t \\propto \\frac{1}{v}\\).\n\n**Part 2: Step-by-Step Mathematical Derivation**\n1. Let speeds be \\(2s\\), \\(3s\\), and \\(5s\\).\n2. The ratio of their times is:\n\\[t_P : t_Q : t_R = \\frac{1}{2} : \\frac{1}{3} : \\frac{1}{5}\\]\n3. Multiply each term by the LCM of \\(2, 3, 5\\), which is \\(30\\):\n\\[t_P : t_Q : t_R = \\left(\\frac{1}{2} \\times 30\\right) : \\left(\\frac{1}{3} \\times 30\\right) : \\left(\\frac{1}{5} \\times 30\\right) = 15 : 10 : 6\\]\n\n**Part 3: Final Conclusion & Option Mapping**\nThe ratio of travel times is \\(15 : 10 : 6\\), which corresponds to option B.'
  })
];

module.exports = questions;
