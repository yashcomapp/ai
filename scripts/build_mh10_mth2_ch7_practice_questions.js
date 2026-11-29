// scripts/build_mh10_mth2_ch7_practice_questions.js
// Generates 120 competitive-standard practice questions for MH Class 10 Math 2, Chapter 7: Mensuration
// 6 topics x 20 questions = 120 questions total

const fs = require('fs');
const path = require('path');

const commonFields = {
  boardCode: 'MH',
  class: '10',
  subjectCode: 'MTH2',
  chapterNumber: 7,
  chapterName: 'Mensuration',
  chapterTitle: 'Mensuration',
  subject: 'Mathematics Part - 2 (Geometry)',
  board: 'Maharashtra Board',
  type: 'OSC',
  vault: 'practice',
  isPractice: true,
  isExam: false,
  isFoundation: false,
  marks: 4,
  status: 'active'
};

function makeMCQ({
  topicCode,
  difficulty,
  bloomsTaxonomy = 'apply',
  text,
  correctId,
  optionsMap,
  part1,
  part2,
  part3
}) {
  const options = ['A', 'B', 'C', 'D'].map(id => ({
    id,
    text: optionsMap[id],
    isCorrect: id === correctId
  }));

  const solution = `**Part 1: Geometric Definition & Formula Grounding:**\n${part1}\n\n**Part 2: Step-by-Step Numerical Derivation:**\n${part2}\n\n**Part 3: Final Conclusion & Option Mapping:**\n${part3}`;

  return {
    ...commonFields,
    topicCode,
    difficulty,
    bloomsTaxonomy,
    text,
    options,
    correctAnswer: correctId,
    solution,
    explanation: solution
  };
}

const questions = [];

// =========================================================================
// TOPIC 1: MH-10-MTH2-7-7.1.1 (Cuboid, Cube, Cylinder: TSA & Volume)
// =========================================================================
const T1 = 'MH-10-MTH2-7-7.1.1';

// Q1 (Easy)
questions.push(makeMCQ({
  topicCode: T1,
  difficulty: 'easy',
  bloomsTaxonomy: 'understand',
  text: 'A rectangular water storage cistern has length \\(8\\text{ m}\\), breadth \\(5\\text{ m}\\), and depth \\(3\\text{ m}\\). Calculate the maximum volume of water it can hold in cubic metres.',
  correctId: 'B',
  optionsMap: {
    A: '\\(100\\text{ m}^3\\)',
    B: '\\(120\\text{ m}^3\\)',
    C: '\\(158\\text{ m}^3\\)',
    D: '\\(78\\text{ m}^3\\)'
  },
  part1: 'For a rectangular cuboid with length \\(l\\), breadth \\(b\\), and height \\(h\\), the volumetric capacity is given by the formula:\n\\[\\text{Volume} = l \\times b \\times h\\]',
  part2: 'Substitute the given dimensions:\n\\[\\text{Volume} = 8\\text{ m} \\times 5\\text{ m} \\times 3\\text{ m} = 40 \\times 3 = 120\\text{ m}^3\\]',
  part3: 'The maximum volume of water the cistern can hold is \\(120\\text{ m}^3\\), which corresponds to Option B.'
}));

// Q2 (Easy)
questions.push(makeMCQ({
  topicCode: T1,
  difficulty: 'easy',
  bloomsTaxonomy: 'understand',
  text: 'A decorative wooden cube has each edge measuring \\(9\\text{ cm}\\). Determine the total surface area of this cube.',
  correctId: 'C',
  optionsMap: {
    A: '\\(324\\text{ cm}^2\\)',
    B: '\\(729\\text{ cm}^2\\)',
    C: '\\(486\\text{ cm}^2\\)',
    D: '\\(243\\text{ cm}^2\\)'
  },
  part1: 'A cube possesses 6 identical square faces. For a cube of side edge length \\(s\\), its total surface area is defined by:\n\\[\\text{TSA} = 6s^2\\]',
  part2: 'Given edge \\(s = 9\\text{ cm}\\):\n\\[s^2 = 9^2 = 81\\text{ cm}^2\\]\n\\[\\text{TSA} = 6 \\times 81 = 486\\text{ cm}^2\\]',
  part3: 'The total surface area is \\(486\\text{ cm}^2\\). (Note: \\(729\\text{ cm}^3\\) is volume \\(s^3\\) and \\(324\\text{ cm}^2\\) is lateral surface area \\(4s^2\\)). Option C is correct.'
}));

// Q3 (Easy)
questions.push(makeMCQ({
  topicCode: T1,
  difficulty: 'easy',
  bloomsTaxonomy: 'understand',
  text: 'A solid cylindrical stone pillar has radius \\(14\\text{ cm}\\) and height \\(50\\text{ cm}\\). Using \\(\\pi = \\frac{22}{7}\\), find its curved surface area.',
  correctId: 'A',
  optionsMap: {
    A: '\\(4400\\text{ cm}^2\\)',
    B: '\\(2200\\text{ cm}^2\\)',
    C: '\\(5632\\text{ cm}^2\\)',
    D: '\\(30800\\text{ cm}^2\\)'
  },
  part1: 'The curved surface area (CSA) of a right circular cylinder of radius \\(r\\) and height \\(h\\) is given by:\n\\[\\text{CSA} = 2\\pi rh\\]',
  part2: 'Substitute \\(r = 14\\text{ cm}\\), \\(h = 50\\text{ cm}\\), and \\(\\pi = \\frac{22}{7}\\):\n\\[\\text{CSA} = 2 \\times \\frac{22}{7} \\times 14 \\times 50\\]\n\\[\\text{CSA} = 2 \\times 22 \\times 2 \\times 50 = 44 \\times 100 = 4400\\text{ cm}^2\\]',
  part3: 'The curved surface area of the cylindrical pillar is \\(4400\\text{ cm}^2\\), which corresponds to Option A.'
}));

// Q4 (Easy)
questions.push(makeMCQ({
  topicCode: T1,
  difficulty: 'easy',
  bloomsTaxonomy: 'understand',
  text: 'A classroom is \\(10\\text{ m}\\) long, \\(7\\text{ m}\\) broad, and \\(4\\text{ m}\\) high. Calculate the area of its four walls.',
  correctId: 'D',
  optionsMap: {
    A: '\\(276\\text{ m}^2\\)',
    B: '\\(280\\text{ m}^2\\)',
    C: '\\(68\\text{ m}^2\\)',
    D: '\\(136\\text{ m}^2\\)'
  },
  part1: 'The area of the four vertical walls of a cuboidal room corresponds to its lateral surface area (LSA):\n\\[\\text{Area of 4 walls} = 2h(l + b)\\]',
  part2: 'Substitute \\(l = 10\\text{ m}\\), \\(b = 7\\text{ m}\\), and \\(h = 4\\text{ m}\\):\n\\[l + b = 10 + 7 = 17\\text{ m}\\]\n\\[\\text{Area of 4 walls} = 2 \\times 4 \\times 17 = 8 \\times 17 = 136\\text{ m}^2\\]',
  part3: 'The combined area of the four walls is \\(136\\text{ m}^2\\), matching Option D.'
}));

// Q5 (Medium)
questions.push(makeMCQ({
  topicCode: T1,
  difficulty: 'medium',
  bloomsTaxonomy: 'apply',
  text: 'Find the length of the longest rigid iron rod that can be placed inside a rectangular storage box measuring \\(12\\text{ cm} \\times 9\\text{ cm} \\times 8\\text{ cm}\\).',
  correctId: 'B',
  optionsMap: {
    A: '\\(15\\text{ cm}\\)',
    B: '\\(17\\text{ cm}\\)',
    C: '\\(19\\text{ cm}\\)',
    D: '\\(21\\text{ cm}\\)'
  },
  part1: 'The longest straight rod that can fit inside a cuboid of dimensions \\(l\\), \\(b\\), and \\(h\\) equals its space diagonal \\(d\\), given by:\n\\[d = \\sqrt{l^2 + b^2 + h^2}\\]',
  part2: 'Substitute \\(l = 12\\text{ cm}\\), \\(b = 9\\text{ cm}\\), and \\(h = 8\\text{ cm}\\):\n\\[l^2 = 12^2 = 144\\]\n\\[b^2 = 9^2 = 81\\]\n\\[h^2 = 8^2 = 64\\]\n\\[l^2 + b^2 + h^2 = 144 + 81 + 64 = 289\\]\n\\[d = \\sqrt{289} = 17\\text{ cm}\\]',
  part3: 'The maximum length of the rod is \\(17\\text{ cm}\\), which maps to Option B.'
}));

// Q6 (Medium)
questions.push(makeMCQ({
  topicCode: T1,
  difficulty: 'medium',
  bloomsTaxonomy: 'apply',
  text: 'A solid brick wall of dimensions \\(15\\text{ m} \\times 0.3\\text{ m} \\times 4\\text{ m}\\) is to be built using bricks each measuring \\(25\\text{ cm} \\times 12\\text{ cm} \\times 10\\text{ cm}\\). If mortar occupies \\(10\\%\\) of the total volume of the wall, find the number of bricks required.',
  correctId: 'C',
  optionsMap: {
    A: '\\(6000\\)',
    B: '\\(4800\\)',
    C: '\\(5400\\)',
    D: '\\(5000\\)'
  },
  part1: 'The total volume of the wall is calculated by multiplying its dimensions. Mortar occupies \\(10\\%\\) of this volume, so bricks make up the remaining \\(90\\%\\). The required number of bricks is:\n\\[N = \\frac{\\text{Net Volume Occupied by Bricks}}{\\text{Volume of One Brick}}\\]',
  part2: 'Convert all dimensions to centimeters:\nWall: \\(l = 1500\\text{ cm}\\), \\(b = 30\\text{ cm}\\), \\(h = 400\\text{ cm}\\).\n\\[\\text{Total Volume of Wall} = 1500 \\times 30 \\times 400 = 18{,}000{,}000\\text{ cm}^3\\]\nSince mortar occupies \\(10\\%\\), the volume of bricks is:\n\\[\\text{Volume of bricks} = 0.90 \\times 18{,}000{,}000 = 16{,}200{,}000\\text{ cm}^3\\]\nVolume of each brick:\n\\[V_{\\text{brick}} = 25 \\times 12 \\times 10 = 3000\\text{ cm}^3\\]\nDivide to find the count:\n\\[N = \\frac{16{,}200{,}000}{3000} = 5400\\]',
  part3: 'Exactly \\(5400\\) bricks are required for the construction, matching Option C.'
}));

// Q7 (Medium)
questions.push(makeMCQ({
  topicCode: T1,
  difficulty: 'medium',
  bloomsTaxonomy: 'apply',
  text: 'Three identical solid metal cubes, each having an edge of \\(5\\text{ cm}\\), are joined end to end in a single straight row to form a cuboid. Find the total surface area of the resulting cuboid.',
  correctId: 'A',
  optionsMap: {
    A: '\\(350\\text{ cm}^2\\)',
    B: '\\(450\\text{ cm}^2\\)',
    C: '\\(375\\text{ cm}^2\\)',
    D: '\\(300\\text{ cm}^2\\)'
  },
  part1: 'When three identical cubes of side \\(s\\) are joined face-to-face in a line, the resulting cuboid has length \\(l = 3s\\), breadth \\(b = s\\), and height \\(h = s\\). Its total surface area is given by:\n\\[\\text{TSA} = 2(lb + bh + lh)\\]',
  part2: 'For \\(s = 5\\text{ cm}\\):\n\\[l = 3 \\times 5 = 15\\text{ cm},\\quad b = 5\\text{ cm},\\quad h = 5\\text{ cm}\\]\nCompute the surface area terms:\n\\[lb = 15 \\times 5 = 75\\text{ cm}^2\\]\n\\[bh = 5 \\times 5 = 25\\text{ cm}^2\\]\n\\[lh = 15 \\times 5 = 75\\text{ cm}^2\\]\nSumming and doubling:\n\\[\\text{TSA} = 2(75 + 25 + 75) = 2(175) = 350\\text{ cm}^2\\]',
  part3: 'The total surface area of the formed cuboid is \\(350\\text{ cm}^2\\). (Note: \\(450\\text{ cm}^2\\) is the unjoined sum \\(3 \\times 6 \\times 5^2\\), which incorrectly includes internal joined faces). Option A is correct.'
}));

// Q8 (Medium)
questions.push(makeMCQ({
  topicCode: T1,
  difficulty: 'medium',
  bloomsTaxonomy: 'apply',
  text: 'A heavy cylindrical road roller of diameter \\(1.4\\text{ m}\\) and length \\(2\\text{ m}\\) completes \\(500\\) revolutions to level a flat sports field. Taking \\(\\pi = \\frac{22}{7}\\), calculate the total area leveled.',
  correctId: 'B',
  optionsMap: {
    A: '\\(8800\\text{ m}^2\\)',
    B: '\\(4400\\text{ m}^2\\)',
    C: '\\(2200\\text{ m}^2\\)',
    D: '\\(4840\\text{ m}^2\\)'
  },
  part1: 'In one complete revolution, the cylindrical roller covers an area equal to its curved surface area (CSA):\n\\[\\text{Area in 1 rev} = 2\\pi rh\\]\nTotal area leveled is:\n\\[\\text{Total Area} = n \\times \\text{CSA}\\]',
  part2: 'Given diameter \\(d = 1.4\\text{ m}\\), radius \\(r = 0.7\\text{ m}\\), length \\(h = 2\\text{ m}\\), and \\(n = 500\\):\n\\[\\text{CSA} = 2 \\times \\frac{22}{7} \\times 0.7 \\times 2 = 2 \\times 22 \\times 0.1 \\times 2 = 8.8\\text{ m}^2\\]\nMultiply by \\(500\\) revolutions:\n\\[\\text{Total Area} = 500 \\times 8.8 = 4400\\text{ m}^2\\]',
  part3: 'The total area leveled is \\(4400\\text{ m}^2\\). (The common distractor \\(8800\\text{ m}^2\\) uses diameter instead of radius). Option B is correct.'
}));

// Q9 (Medium)
questions.push(makeMCQ({
  topicCode: T1,
  difficulty: 'medium',
  bloomsTaxonomy: 'apply',
  text: 'A solid wooden block in the shape of a cube of edge \\(12\\text{ cm}\\) is sliced into smaller cubes of edge \\(3\\text{ cm}\\). Find the ratio of the total surface area of the original large cube to the combined total surface area of all the smaller cubes.',
  correctId: 'D',
  optionsMap: {
    A: '\\(1 : 16\\)',
    B: '\\(1 : 64\\)',
    C: '\\(1 : 2\\)',
    D: '\\(1 : 4\\)'
  },
  part1: 'Let the edge of the large cube be \\(S\\) and the small cube be \\(s\\). The number of small cubes obtained is:\n\\[n = \\frac{S^3}{s^3}\\]\nThe ratio of original TSA to combined TSA is:\n\\[\\frac{\\text{TSA}_{\\text{original}}}{n \\times \\text{TSA}_{\\text{small}}} = \\frac{6S^2}{\\left(\\frac{S^3}{s^3}\\right) \\times 6s^2} = \\frac{S^2}{\\frac{S^3}{s}} = \\frac{s}{S}\\]',
  part2: 'Substitute \\(S = 12\\text{ cm}\\) and \\(s = 3\\text{ cm}\\):\n\\[n = \\left(\\frac{12}{3}\\right)^3 = 4^3 = 64\\]\n\\[\\text{TSA}_{\\text{original}} = 6(12)^2 = 6 \\times 144 = 864\\text{ cm}^2\\]\n\\[\\text{TSA}_{\\text{one small}} = 6(3)^2 = 6 \\times 9 = 54\\text{ cm}^2\\]\n\\[\\text{Combined TSA} = 64 \\times 54 = 3456\\text{ cm}^2\\]\nRatio:\n\\[\\frac{864}{3456} = \\frac{1}{4} = 1 : 4\\]',
  part3: 'The required ratio of total surface areas is \\(1 : 4\\), which corresponds to Option D.'
}));

// Q10 (Medium)
questions.push(makeMCQ({
  topicCode: T1,
  difficulty: 'medium',
  bloomsTaxonomy: 'apply',
  text: 'A hollow cylindrical metallic drainage pipe is \\(70\\text{ cm}\\) long. Its external diameter is \\(20\\text{ cm}\\) and its thickness is \\(2\\text{ cm}\\). Taking \\(\\pi = \\frac{22}{7}\\), calculate the volume of metal used to construct the pipe.',
  correctId: 'A',
  optionsMap: {
    A: '\\(7920\\text{ cm}^3\\)',
    B: '\\(8800\\text{ cm}^3\\)',
    C: '\\(7040\\text{ cm}^3\\)',
    D: '\\(15840\\text{ cm}^3\\)'
  },
  part1: 'For a hollow cylinder with external radius \\(R\\), internal radius \\(r\\), and length \\(h\\), the volume of metal is the difference between the outer and inner cylindrical volumes:\n\\[V = \\pi h(R^2 - r^2)\\]',
  part2: 'Given external diameter \\(= 20\\text{ cm}\\):\n\\[R = \\frac{20}{2} = 10\\text{ cm}\\]\nGiven wall thickness \\(= 2\\text{ cm}\\):\n\\[r = R - 2 = 10 - 2 = 8\\text{ cm}\\]\nLength \\(h = 70\\text{ cm}\\). Calculate the difference of squares:\n\\[R^2 - r^2 = 10^2 - 8^2 = 100 - 64 = 36\\text{ cm}^2\\]\nNow compute volume:\n\\[V = \\frac{22}{7} \\times 70 \\times 36 = 22 \\times 10 \\times 36 = 220 \\times 36 = 7920\\text{ cm}^3\\]',
  part3: 'The volume of metal used in the pipe is \\(7920\\text{ cm}^3\\), which matches Option A.'
}));

// Q11 (Medium)
questions.push(makeMCQ({
  topicCode: T1,
  difficulty: 'medium',
  bloomsTaxonomy: 'apply',
  text: 'A cylindrical water reservoir of base radius \\(1.75\\text{ m}\\) and height \\(4\\text{ m}\\) is filled with water. Given \\(\\pi = \\frac{22}{7}\\) and \\(1\\text{ m}^3 = 1000\\text{ litres}\\), find the capacity of the reservoir in litres.',
  correctId: 'C',
  optionsMap: {
    A: '\\(3850\\text{ litres}\\)',
    B: '\\(77000\\text{ litres}\\)',
    C: '\\(38500\\text{ litres}\\)',
    D: '\\(19250\\text{ litres}\\)'
  },
  part1: 'The volume of a cylinder is given by \\(V = \\pi r^2 h\\). The volumetric conversion factor between cubic metres and litres is \\(1\\text{ m}^3 = 1000\\text{ litres}\\).',
  part2: 'Write \\(r = 1.75 = \\frac{7}{4}\\text{ m}\\) and \\(h = 4\\text{ m}\\):\n\\[V = \\frac{22}{7} \\times \\left(\\frac{7}{4}\\right)^2 \\times 4\\]\n\\[V = \\frac{22}{7} \\times \\frac{49}{16} \\times 4 = \\frac{22 \\times 7}{4} = \\frac{154}{4} = 38.5\\text{ m}^3\\]\nConvert to litres:\n\\[\\text{Capacity} = 38.5 \\times 1000 = 38{,}500\\text{ litres}\\]',
  part3: 'The reservoir can hold \\(38{,}500\\text{ litres}\\) of water, corresponding to Option C.'
}));

// Q12 (Medium)
questions.push(makeMCQ({
  topicCode: T1,
  difficulty: 'medium',
  bloomsTaxonomy: 'apply',
  text: 'A solid metallic cuboid of dimensions \\(44\\text{ cm} \\times 30\\text{ cm} \\times 15\\text{ cm}\\) is melted and recast into a solid cylinder of height \\(28\\text{ cm}\\). Using \\(\\pi = \\frac{22}{7}\\), determine the radius of the base of this cylinder.',
  correctId: 'B',
  optionsMap: {
    A: '\\(12\\text{ cm}\\)',
    B: '\\(15\\text{ cm}\\)',
    C: '\\(18\\text{ cm}\\)',
    D: '\\(25\\text{ cm}\\)'
  },
  part1: 'By the law of conservation of volume during recasting:\n\\[\\text{Volume of Cylinder} = \\text{Volume of Cuboid}\\]\n\\[\\pi r^2 h = l \\times b \\times h_{\\text{cuboid}}\\]',
  part2: 'Compute cuboid volume:\n\\[V = 44 \\times 30 \\times 15 = 44 \\times 450 = 19{,}800\\text{ cm}^3\\]\nSet equal to cylinder volume with \\(h = 28\\text{ cm}\\):\n\\[\\frac{22}{7} \\times r^2 \\times 28 = 19{,}800\\]\n\\[22 \\times 4 \\times r^2 = 19{,}800\\]\n\\[88 r^2 = 19{,}800 \\implies r^2 = \\frac{19{,}800}{88} = 225\\]\nTake square root:\n\\[r = \\sqrt{225} = 15\\text{ cm}\\]',
  part3: 'The base radius of the recast cylinder is \\(15\\text{ cm}\\), matching Option B.'
}));

// Q13 (Medium)
questions.push(makeMCQ({
  topicCode: T1,
  difficulty: 'medium',
  bloomsTaxonomy: 'understand',
  text: 'If the height of a solid right circular cylinder is equal to its base radius (\\(h = r\\)), find the ratio of its total surface area to its curved surface area.',
  correctId: 'D',
  optionsMap: {
    A: '\\(3 : 1\\)',
    B: '\\(1 : 2\\)',
    C: '\\(3 : 2\\)',
    D: '\\(2 : 1\\)'
  },
  part1: 'For a right circular cylinder of radius \\(r\\) and height \\(h\\):\n\\[\\text{CSA} = 2\\pi rh\\]\n\\[\\text{TSA} = 2\\pi r(r + h)\\]',
  part2: 'Substitute \\(h = r\\) into both formulas:\n\\[\\text{CSA} = 2\\pi r(r) = 2\\pi r^2\\]\n\\[\\text{TSA} = 2\\pi r(r + r) = 2\\pi r(2r) = 4\\pi r^2\\]\nCompute the ratio:\n\\[\\frac{\\text{TSA}}{\\text{CSA}} = \\frac{4\\pi r^2}{2\\pi r^2} = \\frac{2}{1} = 2 : 1\\]',
  part3: 'The ratio of TSA to CSA is \\(2 : 1\\), which corresponds to Option D.'
}));

// Q14 (Medium)
questions.push(makeMCQ({
  topicCode: T1,
  difficulty: 'medium',
  bloomsTaxonomy: 'apply',
  text: 'An open cylindrical water storage tank has an inner diameter of \\(2.8\\text{ m}\\) and a depth of \\(3.5\\text{ m}\\). Find the cost of tin-plating its inner curved surface and circular base at the rate of \\(₹50\\text{ per m}^2\\). (Use \\(\\pi = \\frac{22}{7}\\)).',
  correctId: 'A',
  optionsMap: {
    A: '\\(₹1848\\)',
    B: '\\(₹1540\\)',
    C: '\\(₹2156\\)',
    D: '\\(₹1680\\)'
  },
  part1: 'For an open cylindrical cistern (open at the top), the area to be tin-plated includes the curved surface and the single bottom circular base:\n\\[\\text{Area} = 2\\pi rh + \\pi r^2\\]',
  part2: 'Given diameter \\(= 2.8\\text{ m} \\implies r = 1.4\\text{ m}\\), and depth \\(h = 3.5\\text{ m}\\):\n\\[\\text{CSA} = 2 \\times \\frac{22}{7} \\times 1.4 \\times 3.5 = 2 \\times 22 \\times 0.2 \\times 3.5 = 44 \\times 0.7 = 30.8\\text{ m}^2\\]\n\\[\\text{Base Area} = \\frac{22}{7} \\times 1.4 \\times 1.4 = 22 \\times 0.2 \\times 1.4 = 6.16\\text{ m}^2\\]\n\\[\\text{Total Area} = 30.8 + 6.16 = 36.96\\text{ m}^2\\]\nCompute total cost at \\(₹50\\text{ per m}^2\\):\n\\[\\text{Cost} = 36.96 \\times 50 = ₹1848\\]',
  part3: 'The total cost of tin-plating is \\(₹1848\\). (Distractor \\(₹1540\\) omits the base; \\(₹2156\\) includes a closed top). Option A is correct.'
}));

// Q15 (Medium)
questions.push(makeMCQ({
  topicCode: T1,
  difficulty: 'medium',
  bloomsTaxonomy: 'apply',
  text: 'A solid copper block in the shape of a cuboid measuring \\(11\\text{ cm} \\times 7\\text{ cm} \\times 4\\text{ cm}\\) is melted and drawn into a wire of uniform diameter \\(2\\text{ mm}\\). Taking \\(\\pi = \\frac{22}{7}\\), calculate the length of the wire in metres.',
  correctId: 'B',
  optionsMap: {
    A: '\\(49\\text{ m}\\)',
    B: '\\(98\\text{ m}\\)',
    C: '\\(980\\text{ m}\\)',
    D: '\\(196\\text{ m}\\)'
  },
  part1: 'A wire is a very long, thin cylinder. When a metal solid is drawn into a wire, its volume remains conserved:\n\\[\\text{Volume of cuboid} = \\text{Volume of cylindrical wire}\\]\n\\[l_{\\text{cub}} \\times b_{\\text{cub}} \\times h_{\\text{cub}} = \\pi r^2 L\\]',
  part2: 'Cuboid volume:\n\\[V = 11 \\times 7 \\times 4 = 308\\text{ cm}^3\\]\nWire diameter \\(= 2\\text{ mm} = 0.2\\text{ cm} \\implies r = 0.1\\text{ cm}\\).\nVolume of wire of length \\(L\\):\n\\[\\frac{22}{7} \\times (0.1)^2 \\times L = 308\\]\n\\[\\frac{22}{7} \\times 0.01 \\times L = 308\\]\n\\[L = \\frac{308 \\times 7}{0.22} = 1400 \\times 7 = 9800\\text{ cm}\\]\nConvert to metres:\n\\[L = \\frac{9800}{100} = 98\\text{ m}\\]',
  part3: 'The total length of the wire is \\(98\\text{ m}\\), which corresponds to Option B.'
}));

// Q16 (Medium)
questions.push(makeMCQ({
  topicCode: T1,
  difficulty: 'medium',
  bloomsTaxonomy: 'analyze',
  text: 'If the base radius of a cylinder is doubled while its vertical height is halved, what is the ratio of the new volume to the original volume?',
  correctId: 'C',
  optionsMap: {
    A: '\\(1 : 1\\)',
    B: '\\(4 : 1\\)',
    C: '\\(2 : 1\\)',
    D: '\\(1 : 2\\)'
  },
  part1: 'The volume of a cylinder depends quadratically on radius and linearly on height:\n\\[V_1 = \\pi r^2 h\\]',
  part2: 'Let original radius be \\(r\\) and height be \\(h\\).\nNew radius \\(r\' = 2r\\), new height \\(h\' = \\frac{h}{2}\\).\nCompute new volume \\(V_2\\):\n\\[V_2 = \\pi (r\')^2 h\' = \\pi (2r)^2 \\left(\\frac{h}{2}\\right) = \\pi (4r^2) \\left(\\frac{h}{2}\\right) = 2\\pi r^2 h = 2 V_1\\]\nRatio of new volume to original volume:\n\\[\\frac{V_2}{V_1} = \\frac{2}{1} = 2 : 1\\]',
  part3: 'The volume doubles, so the ratio is \\(2 : 1\\), matching Option C.'
}));

// Q17 (Hard)
questions.push(makeMCQ({
  topicCode: T1,
  difficulty: 'hard',
  bloomsTaxonomy: 'analyze',
  text: 'A circular well of diameter \\(7\\text{ m}\\) is dug \\(20\\text{ m}\\) deep into the earth. The soil taken out is spread evenly around the well to a width of \\(3.5\\text{ m}\\) to form an embankment. Find the height of the embankment in metres. (Use \\(\\pi = \\frac{22}{7}\\)).',
  correctId: 'A',
  optionsMap: {
    A: '\\(6.67\\text{ m}\\)',
    B: '\\(5.00\\text{ m}\\)',
    C: '\\(7.50\\text{ m}\\)',
    D: '\\(4.25\\text{ m}\\)'
  },
  part1: 'The volume of excavated soil from the cylindrical well equals the volume of the cylindrical hollow ring (embankment) formed around it:\n\\[\\text{Volume of earth dug} = \\pi r^2 h_{\\text{well}}\\]\n\\[\\text{Area of embankment ring} = \\pi(R^2 - r^2)\\]\n\\[h_{\\text{embankment}} = \\frac{\\text{Volume of earth dug}}{\\text{Area of embankment ring}}\\]',
  part2: 'Well radius \\(r = \\frac{7}{2} = 3.5\\text{ m}\\), depth \\(h = 20\\text{ m}\\).\n\\[V_{\\text{earth}} = \\frac{22}{7} \\times (3.5)^2 \\times 20 = \\frac{22}{7} \\times 12.25 \\times 20 = 22 \\times 1.75 \\times 20 = 770\\text{ m}^3\\]\nEmbankment width \\(= 3.5\\text{ m} \\implies R = 3.5 + 3.5 = 7\\text{ m}\\).\nArea of the circular ring:\n\\[\\text{Area} = \\frac{22}{7} \\times (7^2 - 3.5^2) = \\frac{22}{7} \\times (49 - 12.25) = \\frac{22}{7} \\times 36.75 = 115.5\\text{ m}^2\\]\nHeight of embankment:\n\\[h_{\\text{embankment}} = \\frac{770}{115.5} = \\frac{20}{3}\\text{ m} \\approx 6.67\\text{ m}\\]',
  part3: 'The height of the embankment is \\(\\frac{20}{3}\\text{ m} \\approx 6.67\\text{ m}\\), corresponding to Option A.'
}));

// Q18 (Hard)
questions.push(makeMCQ({
  topicCode: T1,
  difficulty: 'hard',
  bloomsTaxonomy: 'analyze',
  text: 'A cylindrical beaker of internal diameter \\(14\\text{ cm}\\) contains water. A solid metal cube of edge \\(7\\text{ cm}\\) is completely submerged in the water. Taking \\(\\pi = \\frac{22}{7}\\), find the rise in the water level in the beaker.',
  correctId: 'C',
  optionsMap: {
    A: '\\(1.75\\text{ cm}\\)',
    B: '\\(3.43\\text{ cm}\\)',
    C: '\\(2.23\\text{ cm}\\)',
    D: '\\(2.50\\text{ cm}\\)'
  },
  part1: 'According to Archimedes\' principle, the volume of water displaced in the cylindrical vessel equals the volume of the completely submerged cube:\n\\[\\text{Volume of displaced water} = \\pi r^2 \\times \\Delta h = s^3\\]',
  part2: 'Beaker diameter \\(= 14\\text{ cm} \\implies r = 7\\text{ cm}\\).\nCross-sectional area of beaker:\n\\[A = \\pi r^2 = \\frac{22}{7} \\times 7^2 = 154\\text{ cm}^2\\]\nVolume of the metal cube:\n\\[V_{\\text{cube}} = s^3 = 7^3 = 343\\text{ cm}^3\\]\nCalculate rise in water level \\(\\Delta h\\):\n\\[\\Delta h = \\frac{V_{\\text{cube}}}{A} = \\frac{343}{154} = \\frac{49}{22}\\text{ cm} \\approx 2.227\\text{ cm} \\approx 2.23\\text{ cm}\\]',
  part3: 'The water level rises by \\(\\frac{49}{22}\\text{ cm} \\approx 2.23\\text{ cm}\\), matching Option C.'
}));

// Q19 (Hard)
questions.push(makeMCQ({
  topicCode: T1,
  difficulty: 'hard',
  bloomsTaxonomy: 'analyze',
  text: 'A hollow metal cylinder has an external radius of \\(8\\text{ cm}\\), an internal radius of \\(6\\text{ cm}\\), and a length of \\(14\\text{ cm}\\). Calculate the total surface area of this open-ended hollow cylinder (including inner curved surface, outer curved surface, and both annular circular rims). (Use \\(\\pi = \\frac{22}{7}\\)).',
  correctId: 'B',
  optionsMap: {
    A: '\\(1232\\text{ cm}^2\\)',
    B: '\\(1408\\text{ cm}^2\\)',
    C: '\\(1584\\text{ cm}^2\\)',
    D: '\\(1320\\text{ cm}^2\\)'
  },
  part1: 'The total surface area of an open-ended hollow cylinder comprises:\n1. Outer Curved Surface Area \\(= 2\\pi Rh\\)\n2. Inner Curved Surface Area \\(= 2\\pi rh\\)\n3. Two circular rim rings \\(= 2\\pi(R^2 - r^2)\\)\n\\[\\text{TSA} = 2\\pi Rh + 2\\pi rh + 2\\pi(R^2 - r^2) = 2\\pi [h(R + r) + (R^2 - r^2)]\\]',
  part2: 'Substitute \\(R = 8\\text{ cm}\\), \\(r = 6\\text{ cm}\\), and \\(h = 14\\text{ cm}\\):\n\\[\\text{Outer CSA} = 2 \\times \\frac{22}{7} \\times 8 \\times 14 = 44 \\times 16 = 704\\text{ cm}^2\\]\n\\[\\text{Inner CSA} = 2 \\times \\frac{22}{7} \\times 6 \\times 14 = 44 \\times 12 = 528\\text{ cm}^2\\]\n\\[R^2 - r^2 = 8^2 - 6^2 = 64 - 36 = 28\\text{ cm}^2\\]\n\\[\\text{Area of 2 rims} = 2 \\times \\frac{22}{7} \\times 28 = 2 \\times 22 \\times 4 = 176\\text{ cm}^2\\]\nSum all components:\n\\[\\text{TSA} = 704 + 528 + 176 = 1408\\text{ cm}^2\\]',
  part3: 'The complete total surface area is \\(1408\\text{ cm}^2\\), which corresponds to Option B.'
}));

// Q20 (Hard)
questions.push(makeMCQ({
  topicCode: T1,
  difficulty: 'hard',
  bloomsTaxonomy: 'apply',
  text: 'The dimensions of an assembly hall are length \\(20\\text{ m}\\), breadth \\(14\\text{ m}\\), and height \\(6\\text{ m}\\). The hall has \\(2\\) doors of size \\(2.5\\text{ m} \\times 1.2\\text{ m}\\) each and \\(4\\text{ windows}\\) of size \\(1.5\\text{ m} \\times 1\\text{ m}\\) each. Calculate the total cost of painting the four walls and the ceiling at \\(₹40\\text{ per m}^2\\).',
  correctId: 'D',
  optionsMap: {
    A: '\\(₹27520\\)',
    B: '\\(₹26560\\)',
    C: '\\(₹24800\\)',
    D: '\\(₹27040\\)'
  },
  part1: 'The total surface to be painted consists of the four walls plus the flat ceiling, minus the area of the doors and windows:\n\\[\\text{Gross Area} = 2h(l + b) + lb\\]\n\\[\\text{Net Paint Area} = \\text{Gross Area} - (\\text{Area of Doors} + \\text{Area of Windows})\\]',
  part2: 'Substitute dimensions:\n\\[\\text{Area of 4 walls} = 2 \\times 6 \\times (20 + 14) = 12 \\times 34 = 408\\text{ m}^2\\]\n\\[\\text{Area of ceiling} = 20 \\times 14 = 280\\text{ m}^2\\]\n\\[\\text{Gross Area} = 408 + 280 = 688\\text{ m}^2\\]\nUnpainted openings:\n\\[\\text{Area of 2 doors} = 2 \\times (2.5 \\times 1.2) = 2 \\times 3 = 6\\text{ m}^2\\]\n\\[\\text{Area of 4 windows} = 4 \\times (1.5 \\times 1) = 4 \\times 1.5 = 6\\text{ m}^2\\]\n\\[\\text{Total unpainted area} = 6 + 6 = 12\\text{ m}^2\\]\nNet painted area:\n\\[\\text{Net Area} = 688 - 12 = 676\\text{ m}^2\\]\nTotal cost at \\(₹40\\text{ per m}^2\\):\n\\[\\text{Cost} = 676 \\times 40 = ₹27{,}040\\]',
  part3: 'The net cost of painting is \\(₹27{,}040\\), matching Option D.'
}));

// =========================================================================
// TOPIC 2: MH-10-MTH2-7-7.1.2 (Slant height of cone: l = √(r² + h²))
// =========================================================================
const T2 = 'MH-10-MTH2-7-7.1.2';

// Q21 (Easy)
questions.push(makeMCQ({
  topicCode: T2,
  difficulty: 'easy',
  bloomsTaxonomy: 'understand',
  text: 'A conical circus marquee has vertical height \\(24\\text{ m}\\) and base radius \\(7\\text{ m}\\). Determine the slant height of the marquee.',
  correctId: 'C',
  optionsMap: {
    A: '\\(31\\text{ m}\\)',
    B: '\\(26\\text{ m}\\)',
    C: '\\(25\\text{ m}\\)',
    D: '\\(28\\text{ m}\\)'
  },
  part1: 'The slant height \\(l\\) of a right circular cone is the hypotenuse of the right-angled triangle formed by the radius \\(r\\) and vertical height \\(h\\):\n\\[l = \\sqrt{r^2 + h^2}\\]',
  part2: 'Substitute \\(r = 7\\text{ m}\\) and \\(h = 24\\text{ m}\\):\n\\[r^2 = 7^2 = 49\\]\n\\[h^2 = 24^2 = 576\\]\n\\[l = \\sqrt{49 + 576} = \\sqrt{625} = 25\\text{ m}\\]',
  part3: 'The slant height of the marquee is \\(25\\text{ m}\\), which corresponds to Option C.'
}));

// Q22 (Easy)
questions.push(makeMCQ({
  topicCode: T2,
  difficulty: 'easy',
  bloomsTaxonomy: 'understand',
  text: 'A highway traffic safety cone stands \\(12\\text{ cm}\\) tall on a circular base with diameter \\(10\\text{ cm}\\). Calculate the slant height of this cone.',
  correctId: 'A',
  optionsMap: {
    A: '\\(13\\text{ cm}\\)',
    B: '\\(15\\text{ cm}\\)',
    C: '\\(17\\text{ cm}\\)',
    D: '\\(11\\text{ cm}\\)'
  },
  part1: 'The base radius \\(r\\) is half of the diameter (\\(r = d/2\\)). The slant height is given by the Pythagorean relationship:\n\\[l = \\sqrt{r^2 + h^2}\\]',
  part2: 'Diameter \\(d = 10\\text{ cm} \\implies r = 5\\text{ cm}\\). Vertical height \\(h = 12\\text{ cm}\\).\n\\[l = \\sqrt{5^2 + 12^2} = \\sqrt{25 + 144} = \\sqrt{169} = 13\\text{ cm}\\]',
  part3: 'The slant height is \\(13\\text{ cm}\\), matching Option A.'
}));

// Q23 (Easy)
questions.push(makeMCQ({
  topicCode: T2,
  difficulty: 'easy',
  bloomsTaxonomy: 'understand',
  text: 'A conical party hat is crafted with base radius \\(8\\text{ cm}\\) and vertical height \\(15\\text{ cm}\\). What is the slant height of the hat?',
  correctId: 'B',
  optionsMap: {
    A: '\\(23\\text{ cm}\\)',
    B: '\\(17\\text{ cm}\\)',
    C: '\\(19\\text{ cm}\\)',
    D: '\\(16\\text{ cm}\\)'
  },
  part1: 'In a right circular cone, the slant height \\(l\\) satisfies:\n\\[l^2 = r^2 + h^2\\]',
  part2: 'Substitute \\(r = 8\\text{ cm}\\) and \\(h = 15\\text{ cm}\\):\n\\[r^2 = 64\\]\n\\[h^2 = 225\\]\n\\[l = \\sqrt{64 + 225} = \\sqrt{289} = 17\\text{ cm}\\]',
  part3: 'The slant height is \\(17\\text{ cm}\\), which corresponds to Option B.'
}));

// Q24 (Easy)
questions.push(makeMCQ({
  topicCode: T2,
  difficulty: 'easy',
  bloomsTaxonomy: 'understand',
  text: 'An architect designs a conical church spire having base diameter \\(18\\text{ m}\\) and vertical height \\(40\\text{ m}\\). Find the slant height of the spire.',
  correctId: 'D',
  optionsMap: {
    A: '\\(49\\text{ m}\\)',
    B: '\\(42\\text{ m}\\)',
    C: '\\(45\\text{ m}\\)',
    D: '\\(41\\text{ m}\\)'
  },
  part1: 'First derive radius from base diameter \\(r = d/2\\), then apply the slant height formula:\n\\[l = \\sqrt{r^2 + h^2}\\]',
  part2: 'Given \\(d = 18\\text{ m} \\implies r = 9\\text{ m}\\), and \\(h = 40\\text{ m}\\):\n\\[l = \\sqrt{9^2 + 40^2} = \\sqrt{81 + 1600} = \\sqrt{1681} = 41\\text{ m}\\]',
  part3: 'The slant height of the spire is \\(41\\text{ m}\\), which maps to Option D.'
}));

// Q25 (Medium)
questions.push(makeMCQ({
  topicCode: T2,
  difficulty: 'medium',
  bloomsTaxonomy: 'apply',
  text: 'A conical grain hopper has slant height \\(26\\text{ dm}\\) and base radius \\(10\\text{ dm}\\). Compute the vertical depth of the hopper.',
  correctId: 'C',
  optionsMap: {
    A: '\\(16\\text{ dm}\\)',
    B: '\\(20\\text{ dm}\\)',
    C: '\\(24\\text{ dm}\\)',
    D: '\\(28\\text{ dm}\\)'
  },
  part1: 'By rearranging the Pythagorean slant height formula \\(l^2 = r^2 + h^2\\), the vertical height \\(h\\) is derived as:\n\\[h = \\sqrt{l^2 - r^2}\\]',
  part2: 'Substitute \\(l = 26\\text{ dm}\\) and \\(r = 10\\text{ dm}\\):\n\\[l^2 = 26^2 = 676\\]\n\\[r^2 = 10^2 = 100\\]\n\\[h = \\sqrt{676 - 100} = \\sqrt{576} = 24\\text{ dm}\\]',
  part3: 'The vertical depth of the hopper is \\(24\\text{ dm}\\), matching Option C.'
}));

// Q26 (Medium)
questions.push(makeMCQ({
  topicCode: T2,
  difficulty: 'medium',
  bloomsTaxonomy: 'apply',
  text: 'A conical decorative paper cup has a slant height of \\(25\\text{ cm}\\) and a vertical height of \\(20\\text{ cm}\\). Determine the diameter of its circular rim.',
  correctId: 'A',
  optionsMap: {
    A: '\\(30\\text{ cm}\\)',
    B: '\\(15\\text{ cm}\\)',
    C: '\\(22.5\\text{ cm}\\)',
    D: '\\(45\\text{ cm}\\)'
  },
  part1: 'The base radius \\(r\\) is found via \\(r = \\sqrt{l^2 - h^2}\\), and the rim diameter is \\(d = 2r\\).',
  part2: 'Given \\(l = 25\\text{ cm}\\) and \\(h = 20\\text{ cm}\\):\n\\[r = \\sqrt{25^2 - 20^2} = \\sqrt{625 - 400} = \\sqrt{225} = 15\\text{ cm}\\]\nCompute the diameter:\n\\[d = 2r = 2 \\times 15 = 30\\text{ cm}\\]',
  part3: 'The diameter of the circular rim is \\(30\\text{ cm}\\). (Note: \\(15\\text{ cm}\\) is the radius). Option A is correct.'
}));

// Q27 (Medium)
questions.push(makeMCQ({
  topicCode: T2,
  difficulty: 'medium',
  bloomsTaxonomy: 'apply',
  text: 'The ratio of base radius to vertical height of a conical heap of dry sand is \\(3 : 4\\). If its vertical height is \\(16\\text{ m}\\), calculate the slant height of the heap.',
  correctId: 'B',
  optionsMap: {
    A: '\\(25\\text{ m}\\)',
    B: '\\(20\\text{ m}\\)',
    C: '\\(18\\text{ m}\\)',
    D: '\\(24\\text{ m}\\)'
  },
  part1: 'Using the given ratio \\(r : h = 3 : 4\\), first determine the actual radius \\(r\\), then evaluate slant height \\(l = \\sqrt{r^2 + h^2}\\).',
  part2: 'Given \\(h = 16\\text{ m}\\) and \\(\\frac{r}{h} = \\frac{3}{4}\\):\n\\[r = \\frac{3}{4} \\times 16 = 12\\text{ m}\\]\nCalculate slant height:\n\\[l = \\sqrt{12^2 + 16^2} = \\sqrt{144 + 256} = \\sqrt{400} = 20\\text{ m}\\]',
  part3: 'The slant height of the sand heap is \\(20\\text{ m}\\), which corresponds to Option B.'
}));

// Q28 (Medium)
questions.push(makeMCQ({
  topicCode: T2,
  difficulty: 'medium',
  bloomsTaxonomy: 'apply',
  text: 'A conical heap of wheat occupies a volume of \\(1232\\text{ m}^3\\). If the base radius of the heap is \\(7\\text{ m}\\), determine its slant height. (Take \\(\\pi = \\frac{22}{7}\\)).',
  correctId: 'C',
  optionsMap: {
    A: '\\(24\\text{ m}\\)',
    B: '\\(28\\text{ m}\\)',
    C: '\\(25\\text{ m}\\)',
    D: '\\(26\\text{ m}\\)'
  },
  part1: 'The volume formula \\(V = \\frac{1}{3}\\pi r^2 h\\) allows solving for vertical height \\(h\\). Once \\(h\\) is determined, the slant height is computed via \\(l = \\sqrt{r^2 + h^2}\\).',
  part2: 'Given \\(V = 1232\\text{ m}^3\\) and \\(r = 7\\text{ m}\\):\n\\[1232 = \\frac{1}{3} \\times \\frac{22}{7} \\times 7^2 \\times h\\]\n\\[1232 = \\frac{1}{3} \\times 154 \\times h\\]\n\\[h = \\frac{1232 \\times 3}{154} = 8 \\times 3 = 24\\text{ m}\\]\nNow find slant height \\(l\\):\n\\[l = \\sqrt{7^2 + 24^2} = \\sqrt{49 + 576} = \\sqrt{625} = 25\\text{ m}\\]',
  part3: 'The slant height is \\(25\\text{ m}\\), matching Option C.'
}));

// Q29 (Medium)
questions.push(makeMCQ({
  topicCode: T2,
  difficulty: 'medium',
  bloomsTaxonomy: 'apply',
  text: 'A right-angled triangular metal plate having perpendicular legs of lengths \\(9\\text{ cm}\\) and \\(12\\text{ cm}\\) is rotated completely about its \\(12\\text{ cm}\\) leg to generate a cone. What is the slant height of the cone so generated?',
  correctId: 'D',
  optionsMap: {
    A: '\\(21\\text{ cm}\\)',
    B: '\\(18\\text{ cm}\\)',
    C: '\\(16\\text{ cm}\\)',
    D: '\\(15\\text{ cm}\\)'
  },
  part1: 'When a right triangle is revolved about one leg, that leg becomes the vertical axis (height \\(h = 12\\text{ cm}\\)), the other leg traces the base circle (radius \\(r = 9\\text{ cm}\\)), and the hypotenuse sweeps out the conical surface, becoming the slant height \\(l\\).',
  part2: 'Apply Pythagoras theorem on the revolving triangle:\n\\[l = \\sqrt{r^2 + h^2} = \\sqrt{9^2 + 12^2}\\]\n\\[l = \\sqrt{81 + 144} = \\sqrt{225} = 15\\text{ cm}\\]',
  part3: 'The slant height of the cone is \\(15\\text{ cm}\\), which corresponds to Option D.'
}));

// Q30 (Medium)
questions.push(makeMCQ({
  topicCode: T2,
  difficulty: 'medium',
  bloomsTaxonomy: 'apply',
  text: 'The circumference of the base of a conical tent is \\(44\\text{ m}\\) and its curved surface area is \\(550\\text{ m}^2\\). Taking \\(\\pi = \\frac{22}{7}\\), find the slant height of the tent.',
  correctId: 'A',
  optionsMap: {
    A: '\\(25\\text{ m}\\)',
    B: '\\(22\\text{ m}\\)',
    C: '\\(20\\text{ m}\\)',
    D: '\\(15\\text{ m}\\)'
  },
  part1: 'From the base circumference \\(C = 2\\pi r\\), extract the base radius \\(r\\). Then substitute \\(r\\) into the curved surface area formula \\(\\text{CSA} = \\pi r l\\) to solve directly for slant height \\(l\\).',
  part2: 'Base circumference:\n\\[2\\pi r = 44 \\implies 2 \\times \\frac{22}{7} \\times r = 44 \\implies \\frac{44}{7} r = 44 \\implies r = 7\\text{ m}\\]\nCurved surface area:\n\\[\\text{CSA} = \\pi r l = 550\\]\n\\[\\frac{22}{7} \\times 7 \\times l = 550\\]\n\\[22 l = 550 \\implies l = \\frac{550}{22} = 25\\text{ m}\\]',
  part3: 'The slant height of the tent is \\(25\\text{ m}\\), which maps to Option A.'
}));

// Q31 (Medium)
questions.push(makeMCQ({
  topicCode: T2,
  difficulty: 'medium',
  bloomsTaxonomy: 'apply',
  text: 'For a conical megaphone, the slant height exceeds the base radius by \\(2\\text{ cm}\\). If its vertical height is \\(8\\text{ cm}\\), determine its slant height.',
  correctId: 'B',
  optionsMap: {
    A: '\\(15\\text{ cm}\\)',
    B: '\\(17\\text{ cm}\\)',
    C: '\\(13\\text{ cm}\\)',
    D: '\\(19\\text{ cm}\\)'
  },
  part1: 'Express the relation between slant height and radius algebraically: \\(l = r + 2\\). Then apply \\(l^2 = r^2 + h^2\\) with \\(h = 8\\text{ cm}\\).',
  part2: 'Substitute \\(l = r + 2\\) into the Pythagorean relation:\n\\[(r + 2)^2 = r^2 + 8^2\\]\n\\[r^2 + 4r + 4 = r^2 + 64\\]\nSubtract \\(r^2\\) from both sides:\n\\[4r + 4 = 64 \\implies 4r = 60 \\implies r = 15\\text{ cm}\\]\nNow find \\(l\\):\n\\[l = r + 2 = 15 + 2 = 17\\text{ cm}\\]',
  part3: 'The slant height is \\(17\\text{ cm}\\), matching Option B.'
}));

// Q32 (Medium)
questions.push(makeMCQ({
  topicCode: T2,
  difficulty: 'medium',
  bloomsTaxonomy: 'apply',
  text: 'An ice cream cone has a vertical depth of \\(10.5\\text{ cm}\\) and a base diameter of \\(7\\text{ cm}\\). Express its slant height in simplified radical form.',
  correctId: 'C',
  optionsMap: {
    A: '\\(7\\sqrt{5}\\text{ cm}\\)',
    B: '\\(\\frac{21}{2}\\text{ cm}\\)',
    C: '\\(\\frac{7\\sqrt{10}}{2}\\text{ cm}\\)',
    D: '\\(5\\sqrt{10}\\text{ cm}\\)'
  },
  part1: 'The radius is half of diameter (\\(r = 3.5 = \\frac{7}{2}\\text{ cm}\\)), and depth is \\(h = 10.5 = \\frac{21}{2}\\text{ cm}\\). Slant height is \\(l = \\sqrt{r^2 + h^2}\\).',
  part2: 'Compute using fractional forms:\n\\[l = \\sqrt{\\left(\\frac{7}{2}\\right)^2 + \\left(\\frac{21}{2}\\right)^2}\\]\nFactor out \\(\\left(\\frac{7}{2}\\right)^2\\):\n\\[l = \\sqrt{\\left(\\frac{7}{2}\\right)^2 [1^2 + 3^2]} = \\frac{7}{2} \\sqrt{1 + 9} = \\frac{7\\sqrt{10}}{2}\\text{ cm}\\]',
  part3: 'In simplified radical form, the slant height is \\(\\frac{7\\sqrt{10}}{2}\\text{ cm}\\), which corresponds to Option C.'
}));

// Q33 (Medium)
questions.push(makeMCQ({
  topicCode: T2,
  difficulty: 'medium',
  bloomsTaxonomy: 'apply',
  text: 'A pagoda has a conical roof with base radius \\(20\\text{ m}\\) and vertical height \\(21\\text{ m}\\). What is the slant height of this conical roof?',
  correctId: 'D',
  optionsMap: {
    A: '\\(31\\text{ m}\\)',
    B: '\\(27\\text{ m}\\)',
    C: '\\(25\\text{ m}\\)',
    D: '\\(29\\text{ m}\\)'
  },
  part1: 'The slant height is given by the Pythagorean relation \\(l = \\sqrt{r^2 + h^2}\\) where \\((20, 21, 29)\\) forms an integer Pythagorean triple.',
  part2: 'Substitute \\(r = 20\\text{ m}\\) and \\(h = 21\\text{ m}\\):\n\\[r^2 = 20^2 = 400\\]\n\\[h^2 = 21^2 = 441\\]\n\\[l = \\sqrt{400 + 441} = \\sqrt{841} = 29\\text{ m}\\]',
  part3: 'The slant height of the roof is \\(29\\text{ m}\\), which corresponds to Option D.'
}));

// Q34 (Medium)
questions.push(makeMCQ({
  topicCode: T2,
  difficulty: 'medium',
  bloomsTaxonomy: 'apply',
  text: 'A circular sector of paper with radius \\(15\\text{ cm}\\) and central angle \\(216^\\circ\\) is bent such that its bounding radii coincide to form a cone. What is the slant height of the resulting cone?',
  correctId: 'A',
  optionsMap: {
    A: '\\(15\\text{ cm}\\)',
    B: '\\(9\\text{ cm}\\)',
    C: '\\(12\\text{ cm}\\)',
    D: '\\(18\\text{ cm}\\)'
  },
  part1: 'When a circular sector of radius \\(R_{\\text{sector}}\\) is rolled up to form a right circular cone, the bounding radius of the sector becomes the generator line (slant height \\(l\\)) of the cone:\n\\[l = R_{\\text{sector}}\\]',
  part2: 'The given radius of the sector is \\(15\\text{ cm}\\).\nUpon folding, the arc of the sector becomes the base circumference (\\(2\\pi r = \\frac{216}{360} \\times 2\\pi \\times 15 = 18\\pi \\implies r = 9\\text{ cm}\\)).\nHowever, the straight bounding edges of the sector directly form the slant height of the cone:\n\\[l = 15\\text{ cm}\\]',
  part3: 'The slant height of the cone formed is \\(15\\text{ cm}\\), matching Option A.'
}));

// Q35 (Medium)
questions.push(makeMCQ({
  topicCode: T2,
  difficulty: 'medium',
  bloomsTaxonomy: 'apply',
  text: 'The semi-vertical angle of a conical funnel is \\(30^\\circ\\). If the vertical height of the funnel is \\(12\\sqrt{3}\\text{ cm}\\), find its slant height.',
  correctId: 'B',
  optionsMap: {
    A: '\\(18\\text{ cm}\\)',
    B: '\\(24\\text{ cm}\\)',
    C: '\\(36\\text{ cm}\\)',
    D: '\\(12\\text{ cm}\\)'
  },
  part1: 'In the right triangle formed by semi-vertical angle \\(\\alpha\\), vertical height \\(h\\), and slant height \\(l\\):\n\\[\\cos \\alpha = \\frac{h}{l} \\implies l = \\frac{h}{\\cos \\alpha}\\]',
  part2: 'Given \\(\\alpha = 30^\\circ\\) and \\(h = 12\\sqrt{3}\\text{ cm}\\):\n\\[\\cos 30^\\circ = \\frac{\\sqrt{3}}{2}\\]\n\\[l = \\frac{12\\sqrt{3}}{\\frac{\\sqrt{3}}{2}} = 12\\sqrt{3} \\times \\frac{2}{\\sqrt{3}} = 24\\text{ cm}\\]',
  part3: 'The slant height of the funnel is \\(24\\text{ cm}\\), corresponding to Option B.'
}));

// Q36 (Medium)
questions.push(makeMCQ({
  topicCode: T2,
  difficulty: 'medium',
  bloomsTaxonomy: 'apply',
  text: 'A conical solid lead pendant has base diameter \\(2.4\\text{ cm}\\) and vertical height \\(3.5\\text{ cm}\\). Calculate its slant height.',
  correctId: 'C',
  optionsMap: {
    A: '\\(4.1\\text{ cm}\\)',
    B: '\\(3.9\\text{ cm}\\)',
    C: '\\(3.7\\text{ cm}\\)',
    D: '\\(4.5\\text{ cm}\\)'
  },
  part1: 'Base radius is \\(r = d/2\\). Slant height is \\(l = \\sqrt{r^2 + h^2}\\).',
  part2: 'Radius \\(r = \\frac{2.4}{2} = 1.2\\text{ cm}\\), height \\(h = 3.5\\text{ cm}\\).\n\\[r^2 = (1.2)^2 = 1.44\\]\n\\[h^2 = (3.5)^2 = 12.25\\]\n\\[l = \\sqrt{1.44 + 12.25} = \\sqrt{13.69} = 3.7\\text{ cm}\\]',
  part3: 'The slant height of the pendant is \\(3.7\\text{ cm}\\), which matches Option C.'
}));

// Q37 (Hard)
questions.push(makeMCQ({
  topicCode: T2,
  difficulty: 'hard',
  bloomsTaxonomy: 'analyze',
  text: 'A solid double-cone toy is formed by joining two right circular cones at a common circular base of radius \\(12\\text{ cm}\\). If their vertical heights pointing in opposite directions are \\(5\\text{ cm}\\) and \\(16\\text{ cm}\\) respectively, find the sum of their slant heights.',
  correctId: 'A',
  optionsMap: {
    A: '\\(33\\text{ cm}\\)',
    B: '\\(35\\text{ cm}\\)',
    C: '\\(29\\text{ cm}\\)',
    D: '\\(37\\text{ cm}\\)'
  },
  part1: 'Each cone shares the common base radius \\(r = 12\\text{ cm}\\). The slant height of each cone is evaluated independently using \\(l = \\sqrt{r^2 + h^2}\\).',
  part2: 'For Cone 1 (\\(h_1 = 5\\text{ cm}\\)):\n\\[l_1 = \\sqrt{12^2 + 5^2} = \\sqrt{144 + 25} = \\sqrt{169} = 13\\text{ cm}\\]\nFor Cone 2 (\\(h_2 = 16\\text{ cm}\\)):\n\\[l_2 = \\sqrt{12^2 + 16^2} = \\sqrt{144 + 256} = \\sqrt{400} = 20\\text{ cm}\\]\nSum of their slant heights:\n\\[l_1 + l_2 = 13 + 20 = 33\\text{ cm}\\]',
  part3: 'The sum of the slant heights of both cones is \\(33\\text{ cm}\\), matching Option A.'
}));

// Q38 (Hard)
questions.push(makeMCQ({
  topicCode: T2,
  difficulty: 'hard',
  bloomsTaxonomy: 'analyze',
  text: 'A solid right circular cone is carved out from a solid wooden cube of edge \\(14\\text{ cm}\\) such that its base is inscribed in one face of the cube and its vertex lies at the centre of the opposite face. Find the slant height of this cone.',
  correctId: 'B',
  optionsMap: {
    A: '\\(14\\sqrt{2}\\text{ cm}\\)',
    B: '\\(7\\sqrt{5}\\text{ cm}\\)',
    C: '\\(21\\text{ cm}\\)',
    D: '\\(7\\sqrt{3}\\text{ cm}\\)'
  },
  part1: 'The base circle is inscribed in a square of side \\(s = 14\\text{ cm}\\), so its diameter is \\(14\\text{ cm}\\) and radius is \\(r = 7\\text{ cm}\\). The vertical height equals the edge of the cube \\(h = 14\\text{ cm}\\).',
  part2: 'Compute slant height:\n\\[l = \\sqrt{r^2 + h^2} = \\sqrt{7^2 + 14^2} = \\sqrt{49 + 196} = \\sqrt{245}\\]\nSimplify radical:\n\\[\\sqrt{245} = \\sqrt{49 \\times 5} = 7\\sqrt{5}\\text{ cm}\\]',
  part3: 'The slant height of the inscribed cone is \\(7\\sqrt{5}\\text{ cm}\\), which corresponds to Option B.'
}));

// Q39 (Hard)
questions.push(makeMCQ({
  topicCode: T2,
  difficulty: 'hard',
  bloomsTaxonomy: 'analyze',
  text: 'An inverted conical vessel has base radius \\(15\\text{ cm}\\) and vertical height \\(20\\text{ cm}\\). Water is poured inside to a depth of \\(12\\text{ cm}\\) from the vertex. Find the slant height of the conical water body inside the vessel.',
  correctId: 'D',
  optionsMap: {
    A: '\\(18\\text{ cm}\\)',
    B: '\\(13\\text{ cm}\\)',
    C: '\\(16\\text{ cm}\\)',
    D: '\\(15\\text{ cm}\\)'
  },
  part1: 'By similar right triangles in the vertical cross-section of the cone, the ratio of water surface radius to water depth equals the ratio of vessel base radius to total vessel height:\n\\[\\frac{r_w}{h_w} = \\frac{R}{H}\\]',
  part2: 'Given \\(R = 15\\text{ cm}\\), \\(H = 20\\text{ cm}\\), and \\(h_w = 12\\text{ cm}\\):\n\\[r_w = \\frac{R}{H} \\times h_w = \\frac{15}{20} \\times 12 = \\frac{3}{4} \\times 12 = 9\\text{ cm}\\]\nCalculate slant height \\(l_w\\) of the water cone:\n\\[l_w = \\sqrt{r_w^2 + h_w^2} = \\sqrt{9^2 + 12^2} = \\sqrt{81 + 144} = \\sqrt{225} = 15\\text{ cm}\\]',
  part3: 'The slant height of the water body is \\(15\\text{ cm}\\), matching Option D.'
}));

// Q40 (Hard)
questions.push(makeMCQ({
  topicCode: T2,
  difficulty: 'hard',
  bloomsTaxonomy: 'analyze',
  text: 'The total surface area of a solid right circular cone is \\(704\\text{ cm}^2\\) and its base radius is \\(7\\text{ cm}\\). Taking \\(\\pi = \\frac{22}{7}\\), determine the vertical height of this cone.',
  correctId: 'C',
  optionsMap: {
    A: '\\(20\\text{ cm}\\)',
    B: '\\(25\\text{ cm}\\)',
    C: '\\(24\\text{ cm}\\)',
    D: '\\(21\\text{ cm}\\)'
  },
  part1: 'The total surface area is \\(\\text{TSA} = \\pi r(r + l)\\). First solve for slant height \\(l\\), then compute vertical height using \\(h = \\sqrt{l^2 - r^2}\\).',
  part2: 'Substitute \\(\\text{TSA} = 704\\text{ cm}^2\\) and \\(r = 7\\text{ cm}\\):\n\\[704 = \\frac{22}{7} \\times 7 \\times (7 + l)\\]\n\\[704 = 22(7 + l)\\]\n\\[7 + l = \\frac{704}{22} = 32 \\implies l = 32 - 7 = 25\\text{ cm}\\]\nNow calculate vertical height \\(h\\):\n\\[h = \\sqrt{l^2 - r^2} = \\sqrt{25^2 - 7^2} = \\sqrt{625 - 49} = \\sqrt{576} = 24\\text{ cm}\\]',
  part3: 'The vertical height of the cone is \\(24\\text{ cm}\\), which maps to Option C.'
}));

// Write questions array so far to file to test
console.log(`Generated ${questions.length} questions for topics 1 and 2.`);

// =========================================================================
// TOPIC 3: MH-10-MTH2-7-7.1.3 (Cone CSA = πrl, TSA = πr(r+l), Volume = 1/3 πr²h)
// =========================================================================
const T3 = 'MH-10-MTH2-7-7.1.3';

// Q41 (Easy)
questions.push(makeMCQ({
  topicCode: T3,
  difficulty: 'easy',
  bloomsTaxonomy: 'understand',
  text: 'A conical canvas tent has a base radius of \\(7\\text{ m}\\) and a slant height of \\(10\\text{ m}\\). Calculate the area of canvas required to make the tent. (Use \\(\\pi = \\frac{22}{7}\\)).',
  correctId: 'B',
  optionsMap: {
    A: '\\(154\\text{ m}^2\\)',
    B: '\\(220\\text{ m}^2\\)',
    C: '\\(374\\text{ m}^2\\)',
    D: '\\(440\\text{ m}^2\\)'
  },
  part1: 'The canvas covers only the lateral conical surface of the tent (excluding the floor). The curved surface area (CSA) of a right circular cone is given by:\n\\[\\text{CSA} = \\pi rl\\]',
  part2: 'Substitute \\(r = 7\\text{ m}\\), \\(l = 10\\text{ m}\\), and \\(\\pi = \\frac{22}{7}\\):\n\\[\\text{CSA} = \\frac{22}{7} \\times 7 \\times 10 = 22 \\times 10 = 220\\text{ m}^2\\]',
  part3: 'The required area of canvas is \\(220\\text{ m}^2\\), which corresponds to Option B.'
}));

// Q42 (Easy)
questions.push(makeMCQ({
  topicCode: T3,
  difficulty: 'easy',
  bloomsTaxonomy: 'understand',
  text: 'Find the total surface area of a solid right circular cone whose base radius is \\(7\\text{ cm}\\) and slant height is \\(13\\text{ cm}\\). (Use \\(\\pi = \\frac{22}{7}\\)).',
  correctId: 'D',
  optionsMap: {
    A: '\\(286\\text{ cm}^2\\)',
    B: '\\(330\\text{ cm}^2\\)',
    C: '\\(572\\text{ cm}^2\\)',
    D: '\\(440\\text{ cm}^2\\)'
  },
  part1: 'The total surface area (TSA) of a solid cone includes its curved surface area plus its circular base:\n\\[\\text{TSA} = \\pi rl + \\pi r^2 = \\pi r(r + l)\\]',
  part2: 'Substitute \\(r = 7\\text{ cm}\\), \\(l = 13\\text{ cm}\\), and \\(\\pi = \\frac{22}{7}\\):\n\\[r + l = 7 + 13 = 20\\text{ cm}\\]\n\\[\\text{TSA} = \\frac{22}{7} \\times 7 \\times 20 = 22 \\times 20 = 440\\text{ cm}^2\\]',
  part3: 'The total surface area of the solid cone is \\(440\\text{ cm}^2\\), matching Option D.'
}));

// Q43 (Easy)
questions.push(makeMCQ({
  topicCode: T3,
  difficulty: 'easy',
  bloomsTaxonomy: 'understand',
  text: 'Calculate the volume of a right circular cone having base radius \\(3\\text{ cm}\\) and vertical height \\(7\\text{ cm}\\). (Use \\(\\pi = \\frac{22}{7}\\)).',
  correctId: 'A',
  optionsMap: {
    A: '\\(66\\text{ cm}^3\\)',
    B: '\\(198\\text{ cm}^3\\)',
    C: '\\(132\\text{ cm}^3\\)',
    D: '\\(44\\text{ cm}^3\\)'
  },
  part1: 'The volume of a right circular cone is one-third the volume of a cylinder with the same base radius and height:\n\\[V = \\frac{1}{3}\\pi r^2 h\\]',
  part2: 'Substitute \\(r = 3\\text{ cm}\\), \\(h = 7\\text{ cm}\\), and \\(\\pi = \\frac{22}{7}\\):\n\\[r^2 = 3^2 = 9\\text{ cm}^2\\]\n\\[V = \\frac{1}{3} \\times \\frac{22}{7} \\times 9 \\times 7\\]\nCancel 3 with 9 and 7 with 7:\n\\[V = 3 \\times 22 = 66\\text{ cm}^3\\]',
  part3: 'The volume of the cone is \\(66\\text{ cm}^3\\), which maps to Option A.'
}));

// Q44 (Easy)
questions.push(makeMCQ({
  topicCode: T3,
  difficulty: 'easy',
  bloomsTaxonomy: 'understand',
  text: 'An ice cream cone has inner diameter \\(6\\text{ cm}\\) and vertical depth \\(14\\text{ cm}\\). Using \\(\\pi = \\frac{22}{7}\\), find its maximum volumetric capacity in \\(\\text{cm}^3\\).',
  correctId: 'C',
  optionsMap: {
    A: '\\(396\\text{ cm}^3\\)',
    B: '\\(66\\text{ cm}^3\\)',
    C: '\\(132\\text{ cm}^3\\)',
    D: '\\(264\\text{ cm}^3\\)'
  },
  part1: 'The volumetric capacity of the cone is given by \\(V = \\frac{1}{3}\\pi r^2 h\\), where \\(r = d/2\\).',
  part2: 'Given diameter \\(d = 6\\text{ cm} \\implies r = 3\\text{ cm}\\), and depth \\(h = 14\\text{ cm}\\):\n\\[V = \\frac{1}{3} \\times \\frac{22}{7} \\times (3)^2 \\times 14\\]\n\\[V = \\frac{1}{3} \\times \\frac{22}{7} \\times 9 \\times 14 = 3 \\times 22 \\times 2 = 132\\text{ cm}^3\\]',
  part3: 'The maximum volumetric capacity is \\(132\\text{ cm}^3\\), matching Option C.'
}));

// Q45 (Medium)
questions.push(makeMCQ({
  topicCode: T3,
  difficulty: 'medium',
  bloomsTaxonomy: 'apply',
  text: 'A conical circus tent of base radius \\(14\\text{ m}\\) and vertical height \\(48\\text{ m}\\) is to be fabricated from canvas cloth of width \\(4\\text{ m}\\). Find the length of canvas cloth needed. (Use \\(\\pi = \\frac{22}{7}\\)).',
  correctId: 'B',
  optionsMap: {
    A: '\\(440\\text{ m}\\)',
    B: '\\(550\\text{ m}\\)',
    C: '\\(600\\text{ m}\\)',
    D: '\\(528\\text{ m}\\)'
  },
  part1: 'The canvas covers the curved surface area of the tent: \\(\\text{CSA} = \\pi r l\\). The length of cloth required is \\(L = \\frac{\\text{CSA}}{\\text{width}}\\).',
  part2: 'First find slant height \\(l\\):\n\\[l = \\sqrt{r^2 + h^2} = \\sqrt{14^2 + 48^2} = \\sqrt{196 + 2304} = \\sqrt{2500} = 50\\text{ m}\\]\nCompute \\(\\text{CSA}\\):\n\\[\\text{CSA} = \\frac{22}{7} \\times 14 \\times 50 = 22 \\times 2 \\times 50 = 2200\\text{ m}^2\\]\nNow find length of cloth of width \\(4\\text{ m}\\):\n\\[L = \\frac{2200}{4} = 550\\text{ m}\\]',
  part3: 'The required length of canvas is \\(550\\text{ m}\\), which corresponds to Option B.'
}));

// Q46 (Medium)
questions.push(makeMCQ({
  topicCode: T3,
  difficulty: 'medium',
  bloomsTaxonomy: 'apply',
  text: 'Two right circular cones have their base radii in the ratio \\(2 : 3\\) and their vertical heights in the ratio \\(9 : 4\\). Find the ratio of their volumes.',
  correctId: 'A',
  optionsMap: {
    A: '\\(1 : 1\\)',
    B: '\\(3 : 2\\)',
    C: '\\(4 : 9\\)',
    D: '\\(2 : 3\\)'
  },
  part1: 'The volume ratio of two cones depends on the ratio of the squares of their radii multiplied by the ratio of their heights:\n\\[\\frac{V_1}{V_2} = \\frac{\\frac{1}{3}\\pi r_1^2 h_1}{\\frac{1}{3}\\pi r_2^2 h_2} = \\left(\\frac{r_1}{r_2}\\right)^2 \\times \\left(\\frac{h_1}{h_2}\\right)\\]',
  part2: 'Given \\(\\frac{r_1}{r_2} = \\frac{2}{3}\\) and \\(\\frac{h_1}{h_2} = \\frac{9}{4}\\):\n\\[\\frac{V_1}{V_2} = \\left(\\frac{2}{3}\\right)^2 \\times \\frac{9}{4} = \\frac{4}{9} \\times \\frac{9}{4} = 1\\]',
  part3: 'The ratio of their volumes is \\(1 : 1\\) (their volumes are equal), matching Option A.'
}));

// Q47 (Medium)
questions.push(makeMCQ({
  topicCode: T3,
  difficulty: 'medium',
  bloomsTaxonomy: 'apply',
  text: 'Two right circular cones have their slant heights in the ratio \\(5 : 4\\) and base radii in the ratio \\(3 : 5\\). What is the ratio of their curved surface areas?',
  correctId: 'D',
  optionsMap: {
    A: '\\(4 : 3\\)',
    B: '\\(1 : 1\\)',
    C: '\\(15 : 16\\)',
    D: '\\(3 : 4\\)'
  },
  part1: 'The curved surface area of a cone is \\(\\text{CSA} = \\pi r l\\). The ratio of CSAs of two cones is:\n\\[\\frac{\\text{CSA}_1}{\\text{CSA}_2} = \\frac{\\pi r_1 l_1}{\\pi r_2 l_2} = \\left(\\frac{r_1}{r_2}\\right) \\times \\left(\\frac{l_1}{l_2}\\right)\\]',
  part2: 'Substitute \\(\\frac{r_1}{r_2} = \\frac{3}{5}\\) and \\(\\frac{l_1}{l_2} = \\frac{5}{4}\\):\n\\[\\frac{\\text{CSA}_1}{\\text{CSA}_2} = \\frac{3}{5} \\times \\frac{5}{4} = \\frac{3}{4}\\]',
  part3: 'The ratio of their curved surface areas is \\(3 : 4\\), which corresponds to Option D.'
}));

// Q48 (Medium)
questions.push(makeMCQ({
  topicCode: T3,
  difficulty: 'medium',
  bloomsTaxonomy: 'apply',
  text: 'A solid conical granite monument has base diameter \\(2.8\\text{ m}\\) and slant height \\(5\\text{ m}\\). Calculate the cost of polishing its curved surface at the rate of \\(₹120\\text{ per m}^2\\). (Use \\(\\pi = \\frac{22}{7}\\)).',
  correctId: 'C',
  optionsMap: {
    A: '\\(₹5280\\)',
    B: '\\(₹1848\\)',
    C: '\\(₹2640\\)',
    D: '\\(₹3360\\)'
  },
  part1: 'The area to be polished is the curved surface area \\(\\text{CSA} = \\pi r l\\), with radius \\(r = d/2\\). Total cost is \\(\\text{Cost} = \\text{CSA} \\times \\text{Rate}\\).',
  part2: 'Diameter \\(d = 2.8\\text{ m} \\implies r = 1.4\\text{ m}\\). Slant height \\(l = 5\\text{ m}\\).\n\\[\\text{CSA} = \\frac{22}{7} \\times 1.4 \\times 5 = 22 \\times 0.2 \\times 5 = 22\\text{ m}^2\\]\nCompute total cost at \\(₹120\\text{ per m}^2\\):\n\\[\\text{Cost} = 22 \\times 120 = ₹2640\\]',
  part3: 'The cost of polishing is \\(₹2640\\), matching Option C.'
}));

// Q49 (Medium)
questions.push(makeMCQ({
  topicCode: T3,
  difficulty: 'medium',
  bloomsTaxonomy: 'apply',
  text: 'A solid metallic cone of base radius \\(6\\text{ cm}\\) and vertical height \\(24\\text{ cm}\\) is melted and recast into a solid sphere. Find the radius of the sphere.',
  correctId: 'B',
  optionsMap: {
    A: '\\(4\\text{ cm}\\)',
    B: '\\(6\\text{ cm}\\)',
    C: '\\(8\\text{ cm}\\)',
    D: '\\(12\\text{ cm}\\)'
  },
  part1: 'By volume conservation during phase change / recasting:\n\\[\\text{Volume of Sphere} = \\text{Volume of Cone}\\]\n\\[\\frac{4}{3}\\pi R^3 = \\frac{1}{3}\\pi r^2 h\\]',
  part2: 'Substitute \\(r = 6\\text{ cm}\\) and \\(h = 24\\text{ cm}\\):\n\\[\\frac{4}{3}\\pi R^3 = \\frac{1}{3}\\pi \\times (6)^2 \\times 24\\]\nMultiply both sides by \\(\\frac{3}{\\pi}\\):\n\\[4 R^3 = 36 \\times 24 = 864\\]\n\\[R^3 = \\frac{864}{4} = 216\\]\nTake cube root:\n\\[R = \\sqrt[3]{216} = 6\\text{ cm}\\]',
  part3: 'The radius of the recast sphere is \\(6\\text{ cm}\\), which corresponds to Option B.'
}));

// Q50 (Medium)
questions.push(makeMCQ({
  topicCode: T3,
  difficulty: 'medium',
  bloomsTaxonomy: 'apply',
  text: 'A solid lead cone of base radius \\(8\\text{ cm}\\) and height \\(18\\text{ cm}\\) is melted to cast small spherical bullets each of radius \\(2\\text{ cm}\\). How many such bullets can be made?',
  correctId: 'A',
  optionsMap: {
    A: '\\(36\\)',
    B: '\\(48\\)',
    C: '\\(24\\)',
    D: '\\(72\\)'
  },
  part1: 'The number of bullets \\(n\\) is the total volume of the cone divided by the volume of a single spherical bullet:\n\\[n = \\frac{\\frac{1}{3}\\pi r_{\\text{cone}}^2 h_{\\text{cone}}}{\\frac{4}{3}\\pi r_{\\text{bullet}}^3} = \\frac{r_{\\text{cone}}^2 h_{\\text{cone}}}{4 r_{\\text{bullet}}^3}\\]',
  part2: 'Substitute \\(r_{\\text{cone}} = 8\\text{ cm}\\), \\(h_{\\text{cone}} = 18\\text{ cm}\\), and \\(r_{\\text{bullet}} = 2\\text{ cm}\\):\n\\[r_{\\text{cone}}^2 h_{\\text{cone}} = 8^2 \\times 18 = 64 \\times 18 = 1152\\]\n\\[4 r_{\\text{bullet}}^3 = 4 \\times 2^3 = 4 \\times 8 = 32\\]\nCalculate \\(n\\):\n\\[n = \\frac{1152}{32} = 36\\]',
  part3: 'Exactly \\(36\\) spherical bullets can be made, matching Option A.'
}));

// Q51 (Medium)
questions.push(makeMCQ({
  topicCode: T3,
  difficulty: 'medium',
  bloomsTaxonomy: 'apply',
  text: 'A solid wooden right circular cylinder has base radius \\(7\\text{ cm}\\) and height \\(15\\text{ cm}\\). A cone of the same base and same height is scooped out. Taking \\(\\pi = \\frac{22}{7}\\), calculate the volume of the remaining wood.',
  correctId: 'C',
  optionsMap: {
    A: '\\(770\\text{ cm}^3\\)',
    B: '\\(2310\\text{ cm}^3\\)',
    C: '\\(1540\\text{ cm}^3\\)',
    D: '\\(1078\\text{ cm}^3\\)'
  },
  part1: 'The volume of a cone is \\(\\frac{1}{3}\\) of the cylinder with identical dimensions. The remaining volume after scooping out the cone is:\n\\[V_{\\text{remaining}} = V_{\\text{cylinder}} - V_{\\text{cone}} = \\pi r^2 h - \\frac{1}{3}\\pi r^2 h = \\frac{2}{3}\\pi r^2 h\\]',
  part2: 'Substitute \\(r = 7\\text{ cm}\\), \\(h = 15\\text{ cm}\\), and \\(\\pi = \\frac{22}{7}\\):\n\\[V_{\\text{remaining}} = \\frac{2}{3} \\times \\frac{22}{7} \\times 7^2 \\times 15\\]\n\\[V_{\\text{remaining}} = \\frac{2}{3} \\times 154 \\times 15 = 2 \\times 154 \\times 5 = 1540\\text{ cm}^3\\]',
  part3: 'The volume of the remaining wood is \\(1540\\text{ cm}^3\\), which corresponds to Option C.'
}));

// Q52 (Medium)
questions.push(makeMCQ({
  topicCode: T3,
  difficulty: 'medium',
  bloomsTaxonomy: 'apply',
  text: 'A conical water tank with base radius \\(2.1\\text{ m}\\) and vertical depth \\(3\\text{ m}\\) is filled with water. A drain pump empties it at a rate of \\(154\\text{ litres per minute}\\). Taking \\(\\pi = \\frac{22}{7}\\), find the time taken in minutes to completely empty the tank.',
  correctId: 'D',
  optionsMap: {
    A: '\\(45\\text{ minutes}\\)',
    B: '\\(60\\text{ minutes}\\)',
    C: '\\(75\\text{ minutes}\\)',
    D: '\\(90\\text{ minutes}\\)'
  },
  part1: 'First find the tank volume in cubic metres via \\(V = \\frac{1}{3}\\pi r^2 h\\), convert to litres using \\(1\\text{ m}^3 = 1000\\text{ litres}\\), then divide by the pumping rate to get the duration in minutes.',
  part2: 'Compute volume:\n\\[V = \\frac{1}{3} \\times \\frac{22}{7} \\times (2.1)^2 \\times 3 = \\frac{22}{7} \\times 4.41 = 22 \\times 0.63 = 13.86\\text{ m}^3\\]\nConvert to litres:\n\\[13.86 \\times 1000 = 13{,}860\\text{ litres}\\]\nCalculate time:\n\\[\\text{Time} = \\frac{13{,}860}{154} = 90\\text{ minutes}\\]',
  part3: 'It takes \\(90\\text{ minutes}\\) (or 1.5 hours) to empty the tank, matching Option D.'
}));

// Q53 (Medium)
questions.push(makeMCQ({
  topicCode: T3,
  difficulty: 'medium',
  bloomsTaxonomy: 'understand',
  text: 'In a right circular cone, the slant height is twice the base radius (\\(l = 2r\\)). Find the ratio of its curved surface area to its total surface area.',
  correctId: 'B',
  optionsMap: {
    A: '\\(1 : 2\\)',
    B: '\\(2 : 3\\)',
    C: '\\(1 : 3\\)',
    D: '\\(3 : 4\\)'
  },
  part1: 'The curved surface area is \\(\\text{CSA} = \\pi r l\\) and total surface area is \\(\\text{TSA} = \\pi r(r + l)\\). Substitute \\(l = 2r\\) to compare.',
  part2: 'Substitute \\(l = 2r\\):\n\\[\\text{CSA} = \\pi r(2r) = 2\\pi r^2\\]\n\\[\\text{TSA} = \\pi r(r + 2r) = \\pi r(3r) = 3\\pi r^2\\]\nRatio:\n\\[\\frac{\\text{CSA}}{\\text{TSA}} = \\frac{2\\pi r^2}{3\\pi r^2} = \\frac{2}{3} = 2 : 3\\]',
  part3: 'The ratio of CSA to TSA is \\(2 : 3\\), corresponding to Option B.'
}));

// Q54 (Medium)
questions.push(makeMCQ({
  topicCode: T3,
  difficulty: 'medium',
  bloomsTaxonomy: 'analyze',
  text: 'If the base radius of a right circular cone is increased by \\(20\\%\\) while its vertical height is kept constant, find the percentage increase in its volume.',
  correctId: 'A',
  optionsMap: {
    A: '\\(44\\%\\)',
    B: '\\(20\\%\\)',
    C: '\\(40\\%\\)',
    D: '\\(48\\%\\)'
  },
  part1: 'The volume of a cone is proportional to the square of its radius: \\(V \\propto r^2\\) when height \\(h\\) is constant.',
  part2: 'Let original radius be \\(r\\). New radius is \\(r\' = 1.2r\\).\n\\[V_2 = \\frac{1}{3}\\pi (1.2r)^2 h = 1.44 \\left(\\frac{1}{3}\\pi r^2 h\\right) = 1.44 V_1\\]\nPercentage increase:\n\\[\\frac{V_2 - V_1}{V_1} \\times 100\\% = (1.44 - 1) \\times 100\\% = 44\\%\\]',
  part3: 'The volume increases by \\(44\\%\\), which maps to Option A.'
}));

// Q55 (Medium)
questions.push(makeMCQ({
  topicCode: T3,
  difficulty: 'medium',
  bloomsTaxonomy: 'understand',
  text: 'A cylinder, a cone, and a hemisphere all have the same base radius \\(r\\) and the same vertical height \\(h = r\\). Find the ratio of their volumes in that order.',
  correctId: 'C',
  optionsMap: {
    A: '\\(1 : 2 : 3\\)',
    B: '\\(3 : 2 : 1\\)',
    C: '\\(3 : 1 : 2\\)',
    D: '\\(2 : 1 : 3\\)'
  },
  part1: 'For a common radius \\(r\\) and height \\(h = r\\):\n1. Cylinder: \\(V_{\\text{cyl}} = \\pi r^2 h = \\pi r^3\\)\n2. Cone: \\(V_{\\text{cone}} = \\frac{1}{3}\\pi r^2 h = \\frac{1}{3}\\pi r^3\\)\n3. Hemisphere: \\(V_{\\text{hemi}} = \\frac{2}{3}\\pi r^3\\)',
  part2: 'Form the triple ratio:\n\\[V_{\\text{cyl}} : V_{\\text{cone}} : V_{\\text{hemi}} = \\pi r^3 : \\frac{1}{3}\\pi r^3 : \\frac{2}{3}\\pi r^3\\]\nDivide through by \\(\\frac{1}{3}\\pi r^3\\):\n\\[3 : 1 : 2\\]',
  part3: 'The ratio of their volumes is \\(3 : 1 : 2\\), matching Option C.'
}));

// Q56 (Medium)
questions.push(makeMCQ({
  topicCode: T3,
  difficulty: 'medium',
  bloomsTaxonomy: 'apply',
  text: 'A grain storage silo has a conical tin roof of diameter \\(14\\text{ m}\\) and vertical height \\(24\\text{ m}\\). If tin sheeting costs \\(₹80\\text{ per m}^2\\), calculate the total cost of sheeting the roof. (Use \\(\\pi = \\frac{22}{7}\\)).',
  correctId: 'B',
  optionsMap: {
    A: '\\(₹35200\\)',
    B: '\\(₹44000\\)',
    C: '\\(₹56320\\)',
    D: '\\(₹39600\\)'
  },
  part1: 'The roof requires covering its conical curved surface area \\(\\text{CSA} = \\pi r l\\). Slant height \\(l = \\sqrt{r^2 + h^2}\\).',
  part2: 'Radius \\(r = \\frac{14}{2} = 7\\text{ m}\\), height \\(h = 24\\text{ m}\\).\n\\[l = \\sqrt{7^2 + 24^2} = \\sqrt{49 + 576} = \\sqrt{625} = 25\\text{ m}\\]\nCalculate curved surface area:\n\\[\\text{CSA} = \\frac{22}{7} \\times 7 \\times 25 = 22 \\times 25 = 550\\text{ m}^2\\]\nCompute total cost at \\(₹80\\text{ per m}^2\\):\n\\[\\text{Cost} = 550 \\times 80 = ₹44{,}000\\]',
  part3: 'The cost of tin sheeting is \\(₹44{,}000\\), which corresponds to Option B.'
}));

// Q57 (Hard)
questions.push(makeMCQ({
  topicCode: T3,
  difficulty: 'hard',
  bloomsTaxonomy: 'analyze',
  text: 'A right-angled triangle with perpendicular sides \\(15\\text{ cm}\\) and \\(20\\text{ cm}\\) and hypotenuse \\(25\\text{ cm}\\) is revolved about its hypotenuse to generate a double cone. Find the volume of the double cone so generated. (Take \\(\\pi = 3.14\\)).',
  correctId: 'D',
  optionsMap: {
    A: '\\(4710\\text{ cm}^3\\)',
    B: '\\(2512\\text{ cm}^3\\)',
    C: '\\(3140\\text{ cm}^3\\)',
    D: '\\(3768\\text{ cm}^3\\)'
  },
  part1: 'Revolving about the hypotenuse yields two cones sharing a common circular base whose radius \\(r\\) is the altitude to the hypotenuse. The sum of their heights equals the hypotenuse \\(c = 25\\text{ cm}\\). The combined volume is:\n\\[V = \\frac{1}{3}\\pi r^2 h_1 + \\frac{1}{3}\\pi r^2 h_2 = \\frac{1}{3}\\pi r^2 (h_1 + h_2) = \\frac{1}{3}\\pi r^2 c\\]',
  part2: 'Find altitude \\(r\\) using triangle area:\n\\[\\text{Area} = \\frac{1}{2} \\times 15 \\times 20 = 150\\text{ cm}^2\\]\n\\[\\frac{1}{2} \\times 25 \\times r = 150 \\implies 12.5 r = 150 \\implies r = 12\\text{ cm}\\]\nNow calculate volume:\n\\[V = \\frac{1}{3} \\times 3.14 \\times (12)^2 \\times 25 = \\frac{1}{3} \\times 3.14 \\times 144 \\times 25\\]\n\\[V = 3.14 \\times 48 \\times 25 = 3.14 \\times 1200 = 3768\\text{ cm}^3\\]',
  part3: 'The volume of the generated double cone is \\(3768\\text{ cm}^3\\), matching Option D.'
}));

// Q58 (Hard)
questions.push(makeMCQ({
  topicCode: T3,
  difficulty: 'hard',
  bloomsTaxonomy: 'analyze',
  text: 'A conical vessel of radius \\(6\\text{ cm}\\) and vertical depth \\(8\\text{ cm}\\) is completely full of water. A solid sphere is placed into the vessel such that its top is flush with the water surface and touches the conical side wall. How much water overflows in terms of \\(\\pi\\)?',
  correctId: 'A',
  optionsMap: {
    A: '\\(36\\pi\\text{ cm}^3\\)',
    B: '\\(48\\pi\\text{ cm}^3\\)',
    C: '\\(24\\pi\\text{ cm}^3\\)',
    D: '\\(72\\pi\\text{ cm}^3\\)'
  },
  part1: 'The volume of overflowing water equals the volume of the fully submerged sphere: \\(V = \\frac{4}{3}\\pi R^3\\). By similarity of right triangles in the vertical cross section, the radius \\(R\\) of the sphere tangent to the conical wall can be determined.',
  part2: 'In the cone: radius \\(r = 6\\text{ cm}\\), height \\(h = 8\\text{ cm}\\), slant height \\(l = \\sqrt{6^2 + 8^2} = 10\\text{ cm}\\).\nSemi-vertical angle \\(\\alpha\\) satisfies \\(\\sin \\alpha = \\frac{r}{l} = \\frac{6}{10} = \\frac{3}{5}\\).\nLet the centre of the sphere be at depth \\(d\\) from the base (water surface). The distance from the vertex of the cone to the centre is \\(8 - d\\).\nFor tangency to the conical generator:\n\\[\\sin \\alpha = \\frac{R}{8 - d} = \\frac{3}{5} \\implies 8 - d = \\frac{5}{3}R\\]\nSince the top of the sphere is flush with the surface, \\(d = R\\):\n\\[8 - R = \\frac{5}{3}R \\implies 8 = \\frac{8}{3}R \\implies R = 3\\text{ cm}\\]\nCompute the volume of this sphere:\n\\[V_{\\text{sphere}} = \\frac{4}{3}\\pi (3)^3 = \\frac{4}{3}\\pi (27) = 36\\pi\\text{ cm}^3\\]',
  part3: 'The volume of displaced overflowing water is \\(36\\pi\\text{ cm}^3\\), which corresponds to Option A.'
}));

// Q59 (Hard)
questions.push(makeMCQ({
  topicCode: T3,
  difficulty: 'hard',
  bloomsTaxonomy: 'analyze',
  text: 'A cylindrical bucket of height \\(32\\text{ cm}\\) and base radius \\(18\\text{ cm}\\) is completely filled with fine sand. The bucket is emptied on flat ground to form a conical heap. If the vertical height of the conical heap is \\(24\\text{ cm}\\), determine the base radius of the heap.',
  correctId: 'C',
  optionsMap: {
    A: '\\(24\\text{ cm}\\)',
    B: '\\(48\\text{ cm}\\)',
    C: '\\(36\\text{ cm}\\)',
    D: '\\(30\\text{ cm}\\)'
  },
  part1: 'The total volume of sand is conserved when poured from the cylindrical bucket to form a conical heap:\n\\[\\text{Volume of Cylinder} = \\text{Volume of Conical Heap}\\]\n\\[\\pi r_{\\text{cyl}}^2 h_{\\text{cyl}} = \\frac{1}{3}\\pi R^2 h_{\\text{cone}}\\]',
  part2: 'Substitute \\(r_{\\text{cyl}} = 18\\text{ cm}\\), \\(h_{\\text{cyl}} = 32\\text{ cm}\\), and \\(h_{\\text{cone}} = 24\\text{ cm}\\):\n\\[\\pi (18)^2 \\times 32 = \\frac{1}{3}\\pi R^2 \\times 24\\]\nDivide both sides by \\(\\pi\\):\n\\[324 \\times 32 = 8 R^2\\]\n\\[R^2 = \\frac{324 \\times 32}{8} = 324 \\times 4 = 1296\\]\nTake square root:\n\\[R = \\sqrt{1296} = 36\\text{ cm}\\]',
  part3: 'The base radius of the conical heap is \\(36\\text{ cm}\\), matching Option C.'
}));

// Q60 (Hard)
questions.push(makeMCQ({
  topicCode: T3,
  difficulty: 'hard',
  bloomsTaxonomy: 'analyze',
  text: 'A right circular cone of height \\(30\\text{ cm}\\) is sliced into two parts by a plane parallel to its base at a distance of \\(10\\text{ cm}\\) from the vertex. Find the ratio of the volume of the smaller top cone to the volume of the original full cone.',
  correctId: 'B',
  optionsMap: {
    A: '\\(1 : 9\\)',
    B: '\\(1 : 27\\)',
    C: '\\(1 : 3\\)',
    D: '\\(1 : 8\\)'
  },
  part1: 'For similar solids, the ratio of volumes is equal to the cube of the ratio of their corresponding linear dimensions (heights):\n\\[\\frac{V_{\\text{small}}}{V_{\\text{original}}} = \\left(\\frac{h_{\\text{small}}}{h_{\\text{original}}}\\right)^3\\]',
  part2: 'Given \\(h_{\\text{small}} = 10\\text{ cm}\\) and \\(h_{\\text{original}} = 30\\text{ cm}\\):\n\\[\\frac{h_{\\text{small}}}{h_{\\text{original}}} = \\frac{10}{30} = \\frac{1}{3}\\]\nCube the linear ratio:\n\\[\\frac{V_{\\text{small}}}{V_{\\text{original}}} = \\left(\\frac{1}{3}\\right)^3 = \\frac{1}{27}\\]',
  part3: 'The ratio of the volume of the smaller cone to the original cone is \\(1 : 27\\), which corresponds to Option B.'
}));

// =========================================================================
// TOPIC 4: MH-10-MTH2-7-7.2.1 (Sphere: Surface area = 4πr², Volume = 4/3 πr³)
// =========================================================================
const T4 = 'MH-10-MTH2-7-7.2.1';

// Q61 (Easy)
questions.push(makeMCQ({
  topicCode: T4,
  difficulty: 'easy',
  bloomsTaxonomy: 'understand',
  text: 'Calculate the total surface area of a solid rubber ball of radius \\(7\\text{ cm}\\). (Use \\(\\pi = \\frac{22}{7}\\)).',
  correctId: 'C',
  optionsMap: {
    A: '\\(308\\text{ cm}^2\\)',
    B: '\\(154\\text{ cm}^2\\)',
    C: '\\(616\\text{ cm}^2\\)',
    D: '\\(1232\\text{ cm}^2\\)'
  },
  part1: 'The surface area of a sphere of radius \\(r\\) is given by the formula:\n\\[S = 4\\pi r^2\\]',
  part2: 'Substitute \\(r = 7\\text{ cm}\\) and \\(\\pi = \\frac{22}{7}\\):\n\\[S = 4 \\times \\frac{22}{7} \\times 7^2 = 4 \\times 22 \\times 7 = 88 \\times 7 = 616\\text{ cm}^2\\]',
  part3: 'The surface area of the ball is \\(616\\text{ cm}^2\\), which corresponds to Option C.'
}));

// Q62 (Easy)
questions.push(makeMCQ({
  topicCode: T4,
  difficulty: 'easy',
  bloomsTaxonomy: 'understand',
  text: 'Determine the volume of a solid metal sphere having radius \\(21\\text{ cm}\\). (Use \\(\\pi = \\frac{22}{7}\\)).',
  correctId: 'A',
  optionsMap: {
    A: '\\(38808\\text{ cm}^3\\)',
    B: '\\(19404\\text{ cm}^3\\)',
    C: '\\(5544\\text{ cm}^3\\)',
    D: '\\(29106\\text{ cm}^3\\)'
  },
  part1: 'The volume of a sphere of radius \\(r\\) is given by:\n\\[V = \\frac{4}{3}\\pi r^3\\]',
  part2: 'Substitute \\(r = 21\\text{ cm}\\) and \\(\\pi = \\frac{22}{7}\\):\n\\[V = \\frac{4}{3} \\times \\frac{22}{7} \\times 21^3\\]\nNotice \\(3 \\times 7 = 21\\), so cancel 21 from denominator:\n\\[V = 4 \\times 22 \\times 21^2 = 88 \\times 441 = 38{,}808\\text{ cm}^3\\]',
  part3: 'The volume of the sphere is \\(38{,}808\\text{ cm}^3\\), which maps to Option A.'
}));

// Q63 (Easy)
questions.push(makeMCQ({
  topicCode: T4,
  difficulty: 'easy',
  bloomsTaxonomy: 'understand',
  text: 'A spherical brass globe has a diameter of \\(14\\text{ cm}\\). Find its surface area. (Use \\(\\pi = \\frac{22}{7}\\)).',
  correctId: 'B',
  optionsMap: {
    A: '\\(2464\\text{ cm}^2\\)',
    B: '\\(616\\text{ cm}^2\\)',
    C: '\\(308\\text{ cm}^2\\)',
    D: '\\(154\\text{ cm}^2\\)'
  },
  part1: 'First calculate radius from diameter: \\(r = d/2\\). Then apply \\(S = 4\\pi r^2\\).',
  part2: 'Given \\(d = 14\\text{ cm} \\implies r = 7\\text{ cm}\\):\n\\[S = 4 \\times \\frac{22}{7} \\times 7^2 = 4 \\times 22 \\times 7 = 616\\text{ cm}^2\\]',
  part3: 'The surface area is \\(616\\text{ cm}^2\\). (The common distractor \\(2464\\text{ cm}^2\\) uses diameter instead of radius). Option B is correct.'
}));

// Q64 (Easy)
questions.push(makeMCQ({
  topicCode: T4,
  difficulty: 'easy',
  bloomsTaxonomy: 'understand',
  text: 'A spherical balloon has initial radius \\(7\\text{ cm}\\). Air is pumped into it so that its radius expands to \\(14\\text{ cm}\\). Find the ratio of the new surface area to the initial surface area.',
  correctId: 'D',
  optionsMap: {
    A: '\\(2 : 1\\)',
    B: '\\(8 : 1\\)',
    C: '\\(16 : 1\\)',
    D: '\\(4 : 1\\)'
  },
  part1: 'The surface area of a sphere scales with the square of its radius: \\(S_1 = 4\\pi r_1^2\\) and \\(S_2 = 4\\pi r_2^2\\). The ratio is:\n\\[\\frac{S_2}{S_1} = \\left(\\frac{r_2}{r_1}\\right)^2\\]',
  part2: 'Substitute \\(r_1 = 7\\text{ cm}\\) and \\(r_2 = 14\\text{ cm}\\):\n\\[\\frac{S_2}{S_1} = \\left(\\frac{14}{7}\\right)^2 = (2)^2 = 4\\]',
  part3: 'The ratio of the new surface area to the initial surface area is \\(4 : 1\\), matching Option D.'
}));

// Q65 (Medium)
questions.push(makeMCQ({
  topicCode: T4,
  difficulty: 'medium',
  bloomsTaxonomy: 'apply',
  text: 'Three solid metal spheres of radii \\(3\\text{ cm}\\), \\(4\\text{ cm}\\), and \\(5\\text{ cm}\\) are melted together to form a single solid sphere. Find the radius of the resulting sphere.',
  correctId: 'A',
  optionsMap: {
    A: '\\(6\\text{ cm}\\)',
    B: '\\(7\\text{ cm}\\)',
    C: '\\(8\\text{ cm}\\)',
    D: '\\(12\\text{ cm}\\)'
  },
  part1: 'The volume of the resulting sphere equals the sum of the volumes of the three individual spheres:\n\\[\\frac{4}{3}\\pi R^3 = \\frac{4}{3}\\pi r_1^3 + \\frac{4}{3}\\pi r_2^3 + \\frac{4}{3}\\pi r_3^3 \\implies R^3 = r_1^3 + r_2^3 + r_3^3\\]',
  part2: 'Substitute \\(r_1 = 3\\text{ cm}\\), \\(r_2 = 4\\text{ cm}\\), and \\(r_3 = 5\\text{ cm}\\):\n\\[r_1^3 = 3^3 = 27\\]\n\\[r_2^3 = 4^3 = 64\\]\n\\[r_3^3 = 5^3 = 125\\]\n\\[R^3 = 27 + 64 + 125 = 216\\]\nTake cube root:\n\\[R = \\sqrt[3]{216} = 6\\text{ cm}\\]',
  part3: 'The radius of the single recast sphere is \\(6\\text{ cm}\\), which corresponds to Option A.'
}));

// Q66 (Medium)
questions.push(makeMCQ({
  topicCode: T4,
  difficulty: 'medium',
  bloomsTaxonomy: 'apply',
  text: 'A solid copper sphere of diameter \\(12\\text{ cm}\\) is melted and recast into small spherical balls each of diameter \\(2\\text{ cm}\\). How many small balls can be formed?',
  correctId: 'C',
  optionsMap: {
    A: '\\(36\\)',
    B: '\\(72\\)',
    C: '\\(216\\)',
    D: '\\(144\\)'
  },
  part1: 'The number of small balls \\(N\\) is the ratio of the volume of the large sphere to the volume of one small ball:\n\\[N = \\frac{\\frac{4}{3}\\pi R^3}{\\frac{4}{3}\\pi r^3} = \\left(\\frac{R}{r}\\right)^3 = \\left(\\frac{D}{d}\\right)^3\\]',
  part2: 'Given large diameter \\(D = 12\\text{ cm}\\) and small diameter \\(d = 2\\text{ cm}\\):\n\\[\\frac{D}{d} = \\frac{12}{2} = 6\\]\nCompute \\(N\\):\n\\[N = 6^3 = 216\\]',
  part3: 'Exactly \\(216\\) small spherical balls can be formed, matching Option C.'
}));

// Q67 (Medium)
questions.push(makeMCQ({
  topicCode: T4,
  difficulty: 'medium',
  bloomsTaxonomy: 'apply',
  text: 'A solid iron cannonball has a radius of \\(7\\text{ cm}\\). If the density of iron is \\(7.8\\text{ g/cm}^3\\), calculate the mass of the cannonball in kilograms. (Take \\(\\pi = \\frac{22}{7}\\)).',
  correctId: 'B',
  optionsMap: {
    A: '\\(8.56\\text{ kg}\\)',
    B: '\\(11.21\\text{ kg}\\)',
    C: '\\(14.37\\text{ kg}\\)',
    D: '\\(16.82\\text{ kg}\\)'
  },
  part1: 'First compute the volume of the spherical cannonball using \\(V = \\frac{4}{3}\\pi r^3\\). Then calculate mass via \\(\\text{Mass} = \\text{Volume} \\times \\text{Density}\\), and convert grams to kilograms (\\(1\\text{ kg} = 1000\\text{ g}\\)).',
  part2: 'Compute volume for \\(r = 7\\text{ cm}\\):\n\\[V = \\frac{4}{3} \\times \\frac{22}{7} \\times 7^3 = \\frac{4}{3} \\times 22 \\times 49 = \\frac{4312}{3} \\approx 1437.33\\text{ cm}^3\\]\nCompute mass:\n\\[\\text{Mass} = 1437.33 \\times 7.8 = 11{,}211.2\\text{ g}\\]\nConvert to kilograms:\n\\[\\text{Mass} = \\frac{11{,}211.2}{1000} \\approx 11.21\\text{ kg}\\]',
  part3: 'The mass of the cannonball is approximately \\(11.21\\text{ kg}\\), which corresponds to Option B.'
}));

// Q68 (Medium)
questions.push(makeMCQ({
  topicCode: T4,
  difficulty: 'medium',
  bloomsTaxonomy: 'apply',
  text: 'A spherical finial ornament on top of a temple dome has a radius of \\(0.7\\text{ m}\\). Calculate the cost of gold-gilding its complete surface at \\(₹250\\text{ per m}^2\\). (Use \\(\\pi = \\frac{22}{7}\\)).',
  correctId: 'D',
  optionsMap: {
    A: '\\(₹3080\\)',
    B: '\\(₹770\\)',
    C: '\\(₹1232\\)',
    D: '\\(₹1540\\)'
  },
  part1: 'The area to be gilded is the full surface area of the sphere: \\(S = 4\\pi r^2\\). The total cost is \\(\\text{Cost} = S \\times \\text{Rate}\\).',
  part2: 'Given \\(r = 0.7 = \\frac{7}{10}\\text{ m}\\):\n\\[S = 4 \\times \\frac{22}{7} \\times (0.7)^2 = 4 \\times \\frac{22}{7} \\times 0.49 = 88 \\times 0.07 = 6.16\\text{ m}^2\\]\nCalculate cost at \\(₹250\\text{ per m}^2\\):\n\\[\\text{Cost} = 6.16 \\times 250 = ₹1540\\]',
  part3: 'The total gilding cost is \\(₹1540\\), matching Option D.'
}));

// Q69 (Medium)
questions.push(makeMCQ({
  topicCode: T4,
  difficulty: 'medium',
  bloomsTaxonomy: 'apply',
  text: 'A hollow spherical brass shell has external diameter \\(10\\text{ cm}\\) and internal diameter \\(6\\text{ cm}\\). Calculate the volume of brass contained in the shell in terms of \\(\\pi\\).',
  correctId: 'A',
  optionsMap: {
    A: '\\(\\frac{392\\pi}{3}\\text{ cm}^3\\)',
    B: '\\(98\\pi\\text{ cm}^3\\)',
    C: '\\(\\frac{196\\pi}{3}\\text{ cm}^3\\)',
    D: '\\(128\\pi\\text{ cm}^3\\)'
  },
  part1: 'The volume of metal in a hollow spherical shell of external radius \\(R\\) and internal radius \\(r\\) is the difference between the outer and inner spherical volumes:\n\\[V = \\frac{4}{3}\\pi (R^3 - r^3)\\]',
  part2: 'Radii from diameters:\n\\[R = \\frac{10}{2} = 5\\text{ cm},\\quad r = \\frac{6}{2} = 3\\text{ cm}\\]\nCalculate cubes:\n\\[R^3 = 5^3 = 125,\\quad r^3 = 3^3 = 27\\]\n\\[R^3 - r^3 = 125 - 27 = 98\\text{ cm}^3\\]\nSubstitute into volume formula:\n\\[V = \\frac{4}{3}\\pi (98) = \\frac{392\\pi}{3}\\text{ cm}^3\\]',
  part3: 'The volume of brass in the shell is \\(\\frac{392\\pi}{3}\\text{ cm}^3\\), which maps to Option A.'
}));

// Q70 (Medium)
questions.push(makeMCQ({
  topicCode: T4,
  difficulty: 'medium',
  bloomsTaxonomy: 'understand',
  text: 'A solid sphere is perfectly inscribed inside a cube of edge \\(6\\text{ cm}\\). Find the ratio of the volume of the cube to the volume of the inscribed sphere.',
  correctId: 'B',
  optionsMap: {
    A: '\\(\\pi : 6\\)',
    B: '\\(6 : \\pi\\)',
    C: '\\(4 : \\pi\\)',
    D: '\\(3 : \\pi\\)'
  },
  part1: 'An inscribed sphere touches all 6 faces of the cube. Therefore, its diameter equals the side edge of the cube (\\(2r = a \\implies r = a/2\\)).',
  part2: 'Volume of cube \\(V_{\\text{cube}} = a^3\\).\nVolume of inscribed sphere \\(V_{\\text{sphere}} = \\frac{4}{3}\\pi \\left(\\frac{a}{2}\\right)^3 = \\frac{4}{3}\\pi \\frac{a^3}{8} = \\frac{\\pi a^3}{6}\\).\nCompute the ratio:\n\\[\\frac{V_{\\text{cube}}}{V_{\\text{sphere}}} = \\frac{a^3}{\\frac{\\pi a^3}{6}} = \\frac{6}{\\pi} = 6 : \\pi\\]',
  part3: 'The ratio of the volume of the cube to the sphere is \\(6 : \\pi\\), corresponding to Option B.'
}));

// Q71 (Medium)
questions.push(makeMCQ({
  topicCode: T4,
  difficulty: 'medium',
  bloomsTaxonomy: 'apply',
  text: 'Spherical raindrops each of radius \\(0.1\\text{ cm}\\) fall into a cylindrical rain gauge of base diameter \\(10\\text{ cm}\\). If \\(30{,}000\\) such raindrops are collected, find the rise in the water level in the gauge.',
  correctId: 'C',
  optionsMap: {
    A: '\\(0.8\\text{ cm}\\)',
    B: '\\(1.2\\text{ cm}\\)',
    C: '\\(1.6\\text{ cm}\\)',
    D: '\\(2.4\\text{ cm}\\)'
  },
  part1: 'The total volume of all \\(n\\) raindrops equals the volume of the cylindrical water column formed in the rain gauge:\n\\[n \\times \\frac{4}{3}\\pi r^3 = \\pi R_{\\text{gauge}}^2 h\\]',
  part2: 'Given \\(r = 0.1\\text{ cm}\\), \\(n = 30{,}000\\), and gauge radius \\(R_{\\text{gauge}} = \\frac{10}{2} = 5\\text{ cm}\\):\n\\[V_{\\text{total}} = 30{,}000 \\times \\frac{4}{3}\\pi (0.1)^3 = 10{,}000 \\times 4\\pi \\times 0.001 = 40\\pi\\text{ cm}^3\\]\nBase area of cylindrical gauge:\n\\[A = \\pi R_{\\text{gauge}}^2 = \\pi (5)^2 = 25\\pi\\text{ cm}^2\\]\nRise in water level \\(h\\):\n\\[h = \\frac{V_{\\text{total}}}{A} = \\frac{40\\pi}{25\\pi} = \\frac{40}{25} = 1.6\\text{ cm}\\]',
  part3: 'The water level rises by \\(1.6\\text{ cm}\\), matching Option C.'
}));

// Q72 (Medium)
questions.push(makeMCQ({
  topicCode: T4,
  difficulty: 'medium',
  bloomsTaxonomy: 'understand',
  text: 'The numerical value of the total surface area of a sphere is equal to the numerical value of its volume. Find the radius of the sphere.',
  correctId: 'D',
  optionsMap: {
    A: '\\(1\\text{ unit}\\)',
    B: '\\(2\\text{ units}\\)',
    C: '\\(4\\text{ units}\\)',
    D: '\\(3\\text{ units}\\)'
  },
  part1: 'Equate the numerical formula for surface area to that of volume:\n\\[4\\pi r^2 = \\frac{4}{3}\\pi r^3\\]',
  part2: 'Divide both sides by \\(4\\pi r^2\\) (since \\(r > 0\\)):\n\\[1 = \\frac{1}{3}r \\implies r = 3\\text{ units}\\]',
  part3: 'The radius of the sphere is \\(3\\text{ units}\\), which maps to Option D.'
}));

// Q73 (Medium)
questions.push(makeMCQ({
  topicCode: T4,
  difficulty: 'medium',
  bloomsTaxonomy: 'analyze',
  text: 'If the radius of a solid sphere is increased by \\(10\\%\\), what is the percentage increase in its surface area?',
  correctId: 'B',
  optionsMap: {
    A: '\\(10\\%\\)',
    B: '\\(21\\%\\)',
    C: '\\(20\\%\\)',
    D: '\\(33.1\\%\\)'
  },
  part1: 'Surface area scales with the square of the radius: \\(S \\propto r^2\\). When radius increases by \\(10\\%\\), \\(r\' = 1.1r\\).',
  part2: 'Compute new surface area:\n\\[S\' = 4\\pi (1.1r)^2 = 4\\pi (1.21 r^2) = 1.21 S\\]\nPercentage increase:\n\\[\\frac{S\' - S}{S} \\times 100\\% = (1.21 - 1) \\times 100\\% = 21\\%\\]',
  part3: 'The surface area increases by \\(21\\%\\). (Note: \\(33.1\\%\\) is the volume increase). Option B is correct.'
}));

// Q74 (Medium)
questions.push(makeMCQ({
  topicCode: T4,
  difficulty: 'medium',
  bloomsTaxonomy: 'apply',
  text: 'A cylindrical beaker of diameter \\(14\\text{ cm}\\) contains water. When \\(63\\) identical solid spherical marbles of radius \\(1\\text{ cm}\\) are dropped into the beaker, calculate the rise in the water level. (Use \\(\\pi = \\frac{22}{7}\\)).',
  correctId: 'A',
  optionsMap: {
    A: '\\(\\frac{12}{7}\\text{ cm}\\)',
    B: '\\(2\\text{ cm}\\)',
    C: '\\(\\frac{9}{7}\\text{ cm}\\)',
    D: '\\(\\frac{15}{7}\\text{ cm}\\)'
  },
  part1: 'The rise in water level \\(h\\) in a cylinder of radius \\(R\\) caused by \\(n\\) submerged spheres of radius \\(r\\) is given by:\n\\[\\pi R^2 h = n \\times \\frac{4}{3}\\pi r^3\\]',
  part2: 'Substitute \\(R = 7\\text{ cm}\\), \\(n = 63\\), and \\(r = 1\\text{ cm}\\):\n\\[\\pi (7)^2 h = 63 \\times \\frac{4}{3}\\pi (1)^3\\]\nCancel \\(\\pi\\):\n\\[49 h = 21 \\times 4 = 84\\]\n\\[h = \\frac{84}{49} = \\frac{12}{7}\\text{ cm} \\approx 1.71\\text{ cm}\\]',
  part3: 'The rise in the water level is \\(\\frac{12}{7}\\text{ cm}\\), which corresponds to Option A.'
}));

// Q75 (Medium)
questions.push(makeMCQ({
  topicCode: T4,
  difficulty: 'medium',
  bloomsTaxonomy: 'apply',
  text: 'A solid copper sphere of radius \\(9\\text{ cm}\\) is melted and drawn into a long cylindrical wire of uniform radius \\(0.3\\text{ cm}\\). Calculate the length of the wire in metres.',
  correctId: 'C',
  optionsMap: {
    A: '\\(54\\text{ m}\\)',
    B: '\\(72\\text{ m}\\)',
    C: '\\(108\\text{ m}\\)',
    D: '\\(144\\text{ m}\\)'
  },
  part1: 'By volume conservation:\n\\[\\text{Volume of Cylinder (Wire)} = \\text{Volume of Sphere}\\]\n\\[\\pi r_{\\text{wire}}^2 L = \\frac{4}{3}\\pi R_{\\text{sphere}}^3\\]',
  part2: 'Substitute \\(R_{\\text{sphere}} = 9\\text{ cm}\\) and \\(r_{\\text{wire}} = 0.3\\text{ cm}\\):\n\\[\\pi (0.3)^2 L = \\frac{4}{3}\\pi (9)^3\\]\nCancel \\(\\pi\\):\n\\[0.09 L = \\frac{4}{3} \\times 729 = 4 \\times 243 = 972\\]\n\\[L = \\frac{972}{0.09} = 10{,}800\\text{ cm}\\]\nConvert to metres:\n\\[L = \\frac{10{,}800}{100} = 108\\text{ m}\\]',
  part3: 'The length of the wire is \\(108\\text{ m}\\), matching Option C.'
}));

// Q76 (Medium)
questions.push(makeMCQ({
  topicCode: T4,
  difficulty: 'medium',
  bloomsTaxonomy: 'apply',
  text: 'The surface area of a solid sphere is \\(154\\text{ cm}^2\\). Taking \\(\\pi = \\frac{22}{7}\\), determine its diameter.',
  correctId: 'B',
  optionsMap: {
    A: '\\(3.5\\text{ cm}\\)',
    B: '\\(7.0\\text{ cm}\\)',
    C: '\\(10.5\\text{ cm}\\)',
    D: '\\(14.0\\text{ cm}\\)'
  },
  part1: 'The surface area is \\(S = 4\\pi r^2\\). Solve for radius \\(r\\), then double to find diameter \\(d = 2r\\).',
  part2: 'Given \\(4\\pi r^2 = 154\\):\n\\[4 \\times \\frac{22}{7} \\times r^2 = 154\\]\n\\[\\frac{88}{7} r^2 = 154 \\implies r^2 = \\frac{154 \\times 7}{88} = \\frac{7 \\times 7}{4} = \\frac{49}{4}\\]\n\\[r = \\sqrt{\\frac{49}{4}} = \\frac{7}{2} = 3.5\\text{ cm}\\]\nCalculate diameter:\n\\[d = 2r = 2 \\times 3.5 = 7\\text{ cm}\\]',
  part3: 'The diameter of the sphere is \\(7.0\\text{ cm}\\), corresponding to Option B.'
}));

// Q77 (Hard)
questions.push(makeMCQ({
  topicCode: T4,
  difficulty: 'hard',
  bloomsTaxonomy: 'analyze',
  text: 'A solid metal sphere of radius \\(r\\) is melted and recast into a solid right circular cylinder having the same base radius \\(r\\). What is the vertical height of this cylinder in terms of \\(r\\)?',
  correctId: 'A',
  optionsMap: {
    A: '\\(\\frac{4}{3}r\\)',
    B: '\\(\\frac{2}{3}r\\)',
    C: '\\(2r\\)',
    D: '\\(\\frac{1}{3}r\\)'
  },
  part1: 'Equate the volume of the sphere to the volume of the cylinder with equal radius \\(r\\):\n\\[\\frac{4}{3}\\pi r^3 = \\pi r^2 h\\]',
  part2: 'Divide both sides by \\(\\pi r^2\\):\n\\[h = \\frac{4}{3}r\\]',
  part3: 'The height of the cylinder is \\(\\frac{4}{3}r\\), which maps to Option A.'
}));

// Q78 (Hard)
questions.push(makeMCQ({
  topicCode: T4,
  difficulty: 'hard',
  bloomsTaxonomy: 'analyze',
  text: 'A solid metallic sphere of radius \\(R\\) is melted and formed into a solid right circular cone of base radius \\(2R\\). Find the height of the cone in terms of \\(R\\).',
  correctId: 'D',
  optionsMap: {
    A: '\\(4R\\)',
    B: '\\(2R\\)',
    C: '\\(\\frac{R}{2}\\)',
    D: '\\(R\\)'
  },
  part1: 'Equate the volume of the sphere of radius \\(R\\) to the volume of the cone of radius \\(2R\\):\n\\[\\frac{4}{3}\\pi R^3 = \\frac{1}{3}\\pi (2R)^2 h\\]',
  part2: 'Simplify the right-hand side:\n\\[\\frac{1}{3}\\pi (4R^2) h = \\frac{4}{3}\\pi R^2 h\\]\nEquating both sides:\n\\[\\frac{4}{3}\\pi R^3 = \\frac{4}{3}\\pi R^2 h\\]\nDivide by \\(\\frac{4}{3}\\pi R^2\\):\n\\[h = R\\]',
  part3: 'The vertical height of the cone equals \\(R\\), matching Option D.'
}));

// Q79 (Hard)
questions.push(makeMCQ({
  topicCode: T4,
  difficulty: 'hard',
  bloomsTaxonomy: 'analyze',
  text: 'Two soap bubbles of radii \\(3\\text{ cm}\\) and \\(4\\text{ cm}\\) coalesce in vacuum to form a single spherical bubble. If the surface area of the combined bubble equals the sum of the surface areas of the two original bubbles, find the radius of the combined bubble.',
  correctId: 'C',
  optionsMap: {
    A: '\\(7\\text{ cm}\\)',
    B: '\\(6\\text{ cm}\\)',
    C: '\\(5\\text{ cm}\\)',
    D: '\\(4.5\\text{ cm}\\)'
  },
  part1: 'The sum of surface areas of two spheres of radii \\(r_1\\) and \\(r_2\\) equals the surface area of the new sphere of radius \\(R\\):\n\\[4\\pi R^2 = 4\\pi r_1^2 + 4\\pi r_2^2 \\implies R^2 = r_1^2 + r_2^2\\]',
  part2: 'Substitute \\(r_1 = 3\\text{ cm}\\) and \\(r_2 = 4\\text{ cm}\\):\n\\[R^2 = 3^2 + 4^2 = 9 + 16 = 25\\]\nTake square root:\n\\[R = \\sqrt{25} = 5\\text{ cm}\\]',
  part3: 'The radius of the combined bubble is \\(5\\text{ cm}\\), which corresponds to Option C.'
}));

// Q80 (Hard)
questions.push(makeMCQ({
  topicCode: T4,
  difficulty: 'hard',
  bloomsTaxonomy: 'understand',
  text: 'What is the ratio of the surface area of a sphere of radius \\(r\\) to its volume?',
  correctId: 'B',
  optionsMap: {
    A: '\\(\\frac{r}{3}\\)',
    B: '\\(\\frac{3}{r}\\)',
    C: '\\(\\frac{4}{r}\\)',
    D: '\\(\\frac{3}{4r}\\)'
  },
  part1: 'Evaluate the algebraic ratio of the surface area formula \\(S = 4\\pi r^2\\) to the volume formula \\(V = \\frac{4}{3}\\pi r^3\\).',
  part2: 'Set up the fraction:\n\\[\\frac{\\text{Surface Area}}{\\text{Volume}} = \\frac{4\\pi r^2}{\\frac{4}{3}\\pi r^3} = \\frac{4}{\\frac{4}{3} r} = \\frac{3}{r}\\]',
  part3: 'The ratio is \\(\\frac{3}{r}\\), matching Option B.'
}));

// =========================================================================
// TOPIC 5: MH-10-MTH2-7-7.2.2 (Hemisphere: CSA = 2πr², TSA = 3πr², Volume = 2/3 πr³)
// =========================================================================
const T5 = 'MH-10-MTH2-7-7.2.2';

// Q81 (Easy)
questions.push(makeMCQ({
  topicCode: T5,
  difficulty: 'easy',
  bloomsTaxonomy: 'understand',
  text: 'Find the curved surface area of a solid hemisphere of radius \\(7\\text{ cm}\\). (Use \\(\\pi = \\frac{22}{7}\\)).',
  correctId: 'B',
  optionsMap: {
    A: '\\(154\\text{ cm}^2\\)',
    B: '\\(308\\text{ cm}^2\\)',
    C: '\\(462\\text{ cm}^2\\)',
    D: '\\(616\\text{ cm}^2\\)'
  },
  part1: 'The curved surface area (CSA) of a hemisphere of radius \\(r\\) is half the surface area of a sphere:\n\\[\\text{CSA} = 2\\pi r^2\\]',
  part2: 'Substitute \\(r = 7\\text{ cm}\\) and \\(\\pi = \\frac{22}{7}\\):\n\\[\\text{CSA} = 2 \\times \\frac{22}{7} \\times 7^2 = 2 \\times 22 \\times 7 = 308\\text{ cm}^2\\]',
  part3: 'The curved surface area is \\(308\\text{ cm}^2\\), which corresponds to Option B.'
}));

// Q82 (Easy)
questions.push(makeMCQ({
  topicCode: T5,
  difficulty: 'easy',
  bloomsTaxonomy: 'understand',
  text: 'Determine the total surface area of a solid wooden hemisphere of radius \\(7\\text{ cm}\\). (Use \\(\\pi = \\frac{22}{7}\\)).',
  correctId: 'C',
  optionsMap: {
    A: '\\(308\\text{ cm}^2\\)',
    B: '\\(616\\text{ cm}^2\\)',
    C: '\\(462\\text{ cm}^2\\)',
    D: '\\(385\\text{ cm}^2\\)'
  },
  part1: 'The total surface area (TSA) of a solid hemisphere consists of the curved surface plus the flat circular base:\n\\[\\text{TSA} = 2\\pi r^2 + \\pi r^2 = 3\\pi r^2\\]',
  part2: 'Substitute \\(r = 7\\text{ cm}\\) and \\(\\pi = \\frac{22}{7}\\):\n\\[\\text{TSA} = 3 \\times \\frac{22}{7} \\times 7^2 = 3 \\times 22 \\times 7 = 3 \\times 154 = 462\\text{ cm}^2\\]',
  part3: 'The total surface area of the solid hemisphere is \\(462\\text{ cm}^2\\), matching Option C.'
}));

// Q83 (Easy)
questions.push(makeMCQ({
  topicCode: T5,
  difficulty: 'easy',
  bloomsTaxonomy: 'understand',
  text: 'Calculate the volume of a hemispherical storage bowl of radius \\(21\\text{ cm}\\). (Use \\(\\pi = \\frac{22}{7}\\)).',
  correctId: 'A',
  optionsMap: {
    A: '\\(19404\\text{ cm}^3\\)',
    B: '\\(38808\\text{ cm}^3\\)',
    C: '\\(9702\\text{ cm}^3\\)',
    D: '\\(14553\\text{ cm}^3\\)'
  },
  part1: 'The volume of a hemisphere is half the volume of a complete sphere:\n\\[V = \\frac{2}{3}\\pi r^3\\]',
  part2: 'Substitute \\(r = 21\\text{ cm}\\) and \\(\\pi = \\frac{22}{7}\\):\n\\[V = \\frac{2}{3} \\times \\frac{22}{7} \\times 21^3\\]\nNotice \\(3 \\times 7 = 21\\), so cancel 21 from the denominator:\n\\[V = 2 \\times 22 \\times 21^2 = 44 \\times 441 = 19{,}404\\text{ cm}^3\\]',
  part3: 'The volume of the bowl is \\(19{,}404\\text{ cm}^3\\), which maps to Option A.'
}));

// Q84 (Easy)
questions.push(makeMCQ({
  topicCode: T5,
  difficulty: 'easy',
  bloomsTaxonomy: 'understand',
  text: 'What is the ratio of the curved surface area to the total surface area of any solid hemisphere?',
  correctId: 'D',
  optionsMap: {
    A: '\\(1 : 2\\)',
    B: '\\(3 : 2\\)',
    C: '\\(1 : 3\\)',
    D: '\\(2 : 3\\)'
  },
  part1: 'For a solid hemisphere of radius \\(r\\):\n\\[\\text{CSA} = 2\\pi r^2\\]\n\\[\\text{TSA} = 3\\pi r^2\\]',
  part2: 'Form the fraction:\n\\[\\frac{\\text{CSA}}{\\text{TSA}} = \\frac{2\\pi r^2}{3\\pi r^2} = \\frac{2}{3} = 2 : 3\\]',
  part3: 'The ratio of CSA to TSA is \\(2 : 3\\), corresponding to Option D.'
}));

// Q85 (Medium)
questions.push(makeMCQ({
  topicCode: T5,
  difficulty: 'medium',
  bloomsTaxonomy: 'apply',
  text: 'The inner diameter of a hemispherical brass bowl is \\(10.5\\text{ cm}\\). Find the cost of tin-plating it on the inside at the rate of \\(₹16\\text{ per } 100\\text{ cm}^2\\). (Use \\(\\pi = \\frac{22}{7}\\)).',
  correctId: 'B',
  optionsMap: {
    A: '\\(₹55.44\\)',
    B: '\\(₹27.72\\)',
    C: '\\(₹41.58\\)',
    D: '\\(₹13.86\\)'
  },
  part1: 'The interior surface of the bowl to be tin-plated is its curved surface area: \\(\\text{CSA} = 2\\pi r^2\\), with \\(r = d/2\\). Total cost is \\(\\text{Cost} = \\frac{\\text{CSA} \\times 16}{100}\\).',
  part2: 'Given \\(d = 10.5\\text{ cm} \\implies r = 5.25 = \\frac{21}{4}\\text{ cm}\\):\n\\[\\text{CSA} = 2 \\times \\frac{22}{7} \\times \\left(\\frac{21}{4}\\right)^2 = 2 \\times \\frac{22}{7} \\times \\frac{441}{16}\\]\n\\[\\text{CSA} = \\frac{44 \\times 63}{16} = \\frac{2772}{16} = 173.25\\text{ cm}^2\\]\nCompute cost at \\(₹16\\text{ per } 100\\text{ cm}^2\\):\n\\[\\text{Cost} = \\frac{173.25 \\times 16}{100} = \\frac{2772}{100} = ₹27.72\\]',
  part3: 'The cost of tin-plating is \\(₹27.72\\), which matches Option B.'
}));

// Q86 (Medium)
questions.push(makeMCQ({
  topicCode: T5,
  difficulty: 'medium',
  bloomsTaxonomy: 'apply',
  text: 'A hemispherical dome of a building has a base circumference of \\(17.6\\text{ m}\\). Calculate the cost of whitewashing its outer curved surface at \\(₹25\\text{ per m}^2\\). (Use \\(\\pi = \\frac{22}{7}\\)).',
  correctId: 'A',
  optionsMap: {
    A: '\\(₹1232\\)',
    B: '\\(₹2464\\)',
    C: '\\(₹985.6\\)',
    D: '\\(₹1478.4\\)'
  },
  part1: 'From the circular base circumference \\(C = 2\\pi r\\), determine the dome radius \\(r\\). The area to be whitewashed is the outer curved surface: \\(\\text{CSA} = 2\\pi r^2\\).',
  part2: 'Find radius:\n\\[2\\pi r = 17.6 \\implies 2 \\times \\frac{22}{7} \\times r = 17.6 \\implies \\frac{44}{7} r = 17.6 \\implies r = \\frac{17.6 \\times 7}{44} = 2.8\\text{ m}\\]\nCompute outer curved surface area:\n\\[\\text{CSA} = 2 \\times \\frac{22}{7} \\times (2.8)^2 = \\frac{44}{7} \\times 7.84 = 44 \\times 1.12 = 49.28\\text{ m}^2\\]\nCalculate cost at \\(₹25\\text{ per m}^2\\):\n\\[\\text{Cost} = 49.28 \\times 25 = ₹1232\\]',
  part3: 'The cost of whitewashing the dome is \\(₹1232\\), corresponding to Option A.'
}));

// Q87 (Medium)
questions.push(makeMCQ({
  topicCode: T5,
  difficulty: 'medium',
  bloomsTaxonomy: 'apply',
  text: 'A hemispherical water reservoir has an inner radius of \\(2.1\\text{ m}\\). Given \\(1\\text{ m}^3 = 1000\\text{ litres}\\) and \\(\\pi = \\frac{22}{7}\\), find the capacity of the reservoir in litres.',
  correctId: 'C',
  optionsMap: {
    A: '\\(38808\\text{ litres}\\)',
    B: '\\(9702\\text{ litres}\\)',
    C: '\\(19404\\text{ litres}\\)',
    D: '\\(29106\\text{ litres}\\)'
  },
  part1: 'The volume in cubic metres is \\(V = \\frac{2}{3}\\pi r^3\\). Multiply by \\(1000\\) to convert to litres.',
  part2: 'Substitute \\(r = 2.1 = \\frac{21}{10}\\text{ m}\\) and \\(\\pi = \\frac{22}{7}\\):\n\\[V = \\frac{2}{3} \\times \\frac{22}{7} \\times (2.1)^3 = \\frac{44}{21} \\times 9.261 = 44 \\times 0.441 = 19.404\\text{ m}^3\\]\nConvert to litres:\n\\[\\text{Capacity} = 19.404 \\times 1000 = 19{,}404\\text{ litres}\\]',
  part3: 'The capacity of the reservoir is \\(19{,}404\\text{ litres}\\), which matches Option C.'
}));

// Q88 (Medium)
questions.push(makeMCQ({
  topicCode: T5,
  difficulty: 'medium',
  bloomsTaxonomy: 'apply',
  text: 'A hollow hemispherical bowl is made of steel of thickness \\(0.5\\text{ cm}\\). If the inner radius of the bowl is \\(4\\text{ cm}\\), calculate the outer curved surface area of the bowl. (Take \\(\\pi = 3.14\\)).',
  correctId: 'D',
  optionsMap: {
    A: '\\(100.48\\text{ cm}^2\\)',
    B: '\\(113.04\\text{ cm}^2\\)',
    C: '\\(153.86\\text{ cm}^2\\)',
    D: '\\(127.17\\text{ cm}^2\\)'
  },
  part1: 'The outer radius is the inner radius plus the wall thickness: \\(R = r + t\\). The outer curved surface area is:\n\\[\\text{Outer CSA} = 2\\pi R^2\\]',
  part2: 'Substitute \\(r = 4\\text{ cm}\\) and \\(t = 0.5\\text{ cm}\\):\n\\[R = 4 + 0.5 = 4.5\\text{ cm}\\]\nCalculate outer CSA:\n\\[\\text{Outer CSA} = 2 \\times 3.14 \\times (4.5)^2 = 6.28 \\times 20.25 = 127.17\\text{ cm}^2\\]',
  part3: 'The outer curved surface area is \\(127.17\\text{ cm}^2\\), which corresponds to Option D.'
}));

// Q89 (Medium)
questions.push(makeMCQ({
  topicCode: T5,
  difficulty: 'medium',
  bloomsTaxonomy: 'apply',
  text: 'A hollow hemispherical vessel has an internal radius of \\(7\\text{ cm}\\) and an external radius of \\(8\\text{ cm}\\). Taking \\(\\pi = \\frac{22}{7}\\), calculate its total surface area (inner CSA + outer CSA + flat circular rim area).',
  correctId: 'B',
  optionsMap: {
    A: '\\(616.00\\text{ cm}^2\\)',
    B: '\\(757.43\\text{ cm}^2\\)',
    C: '\\(710.29\\text{ cm}^2\\)',
    D: '\\(804.57\\text{ cm}^2\\)'
  },
  part1: 'The total surface area of a hollow hemisphere with open top is:\n\\[\\text{TSA} = \\text{Outer CSA} + \\text{Inner CSA} + \\text{Area of Rim}\\]\n\\[\\text{TSA} = 2\\pi R^2 + 2\\pi r^2 + \\pi(R^2 - r^2) = \\pi(3R^2 + r^2)\\]',
  part2: 'Substitute \\(R = 8\\text{ cm}\\) and \\(r = 7\\text{ cm}\\):\n\\[3R^2 + r^2 = 3(64) + 49 = 192 + 49 = 241\\]\nCompute TSA:\n\\[\\text{TSA} = \\frac{22}{7} \\times 241 = \\frac{5302}{7} \\approx 757.428\\text{ cm}^2 \\approx 757.43\\text{ cm}^2\\]',
  part3: 'The total surface area is \\(757.43\\text{ cm}^2\\), matching Option B.'
}));

// Q90 (Medium)
questions.push(makeMCQ({
  topicCode: T5,
  difficulty: 'medium',
  bloomsTaxonomy: 'apply',
  text: 'A wooden spinning top toy is formed by mounting a cone of vertical height \\(4\\text{ cm}\\) onto a hemisphere of common radius \\(3\\text{ cm}\\). Find the total exposed surface area of this toy in terms of \\(\\pi\\).',
  correctId: 'A',
  optionsMap: {
    A: '\\(33\\pi\\text{ cm}^2\\)',
    B: '\\(39\\pi\\text{ cm}^2\\)',
    C: '\\(27\\pi\\text{ cm}^2\\)',
    D: '\\(42\\pi\\text{ cm}^2\\)'
  },
  part1: 'The flat circular bases of the cone and hemisphere are joined internally, so the exposed surface consists of the curved surface of the cone plus the curved surface of the hemisphere:\n\\[\\text{Surface Area} = \\pi r l + 2\\pi r^2\\]',
  part2: 'Radius \\(r = 3\\text{ cm}\\), cone height \\(h = 4\\text{ cm}\\).\nSlant height of cone:\n\\[l = \\sqrt{3^2 + 4^2} = \\sqrt{9 + 16} = 5\\text{ cm}\\]\nCompute areas:\n\\[\\text{Cone CSA} = \\pi \\times 3 \\times 5 = 15\\pi\\text{ cm}^2\\]\n\\[\\text{Hemisphere CSA} = 2\\pi \\times 3^2 = 18\\pi\\text{ cm}^2\\]\nTotal area:\n\\[\\text{Area} = 15\\pi + 18\\pi = 33\\pi\\text{ cm}^2\\]',
  part3: 'The total exposed surface area of the toy is \\(33\\pi\\text{ cm}^2\\), which corresponds to Option A.'
}));

// Q91 (Medium)
questions.push(makeMCQ({
  topicCode: T5,
  difficulty: 'medium',
  bloomsTaxonomy: 'apply',
  text: 'A laboratory test tube is formed by a cylinder surmounted on a hemispherical bottom of the same radius \\(3\\text{ cm}\\). If the total height of the test tube is \\(15\\text{ cm}\\), find the total internal volume of the test tube in terms of \\(\\pi\\).',
  correctId: 'C',
  optionsMap: {
    A: '\\(108\\pi\\text{ cm}^3\\)',
    B: '\\(144\\pi\\text{ cm}^3\\)',
    C: '\\(126\\pi\\text{ cm}^3\\)',
    D: '\\(135\\pi\\text{ cm}^3\\)'
  },
  part1: 'The total volume is the sum of the cylindrical portion and the hemispherical base:\n\\[V = \\pi r^2 h_{\\text{cyl}} + \\frac{2}{3}\\pi r^3\\]\nwhere the height of the cylindrical portion is \\(h_{\\text{cyl}} = H_{\\text{total}} - r\\).',
  part2: 'Given total height \\(H_{\\text{total}} = 15\\text{ cm}\\) and \\(r = 3\\text{ cm}\\):\n\\[h_{\\text{cyl}} = 15 - 3 = 12\\text{ cm}\\]\nCalculate volumes:\n\\[V_{\\text{cyl}} = \\pi (3)^2 \\times 12 = 108\\pi\\text{ cm}^3\\]\n\\[V_{\\text{hemi}} = \\frac{2}{3}\\pi (3)^3 = \\frac{2}{3}\\pi (27) = 18\\pi\\text{ cm}^3\\]\nTotal volume:\n\\[V = 108\\pi + 18\\pi = 126\\pi\\text{ cm}^3\\]',
  part3: 'The internal volume of the test tube is \\(126\\pi\\text{ cm}^3\\), matching Option C.'
}));

// Q92 (Medium)
questions.push(makeMCQ({
  topicCode: T5,
  difficulty: 'medium',
  bloomsTaxonomy: 'apply',
  text: 'The total surface area of a solid hemisphere is \\(462\\text{ cm}^2\\). Taking \\(\\pi = \\frac{22}{7}\\), find its diameter.',
  correctId: 'B',
  optionsMap: {
    A: '\\(7\\text{ cm}\\)',
    B: '\\(14\\text{ cm}\\)',
    C: '\\(10.5\\text{ cm}\\)',
    D: '\\(21\\text{ cm}\\)'
  },
  part1: 'For a solid hemisphere, total surface area is \\(\\text{TSA} = 3\\pi r^2\\). Solve for radius \\(r\\), then multiply by 2 to find diameter \\(d = 2r\\).',
  part2: 'Set up equation:\n\\[3\\pi r^2 = 462\\]\n\\[3 \\times \\frac{22}{7} \\times r^2 = 462\\]\n\\[\\frac{66}{7} r^2 = 462\\]\n\\[r^2 = \\frac{462 \\times 7}{66} = 7 \\times 7 = 49\\]\n\\[r = \\sqrt{49} = 7\\text{ cm}\\]\nCalculate diameter:\n\\[d = 2r = 2 \\times 7 = 14\\text{ cm}\\]',
  part3: 'The diameter of the solid hemisphere is \\(14\\text{ cm}\\), which corresponds to Option B.'
}));

// Q93 (Medium)
questions.push(makeMCQ({
  topicCode: T5,
  difficulty: 'medium',
  bloomsTaxonomy: 'apply',
  text: 'A solid metallic hemisphere of radius \\(8\\text{ cm}\\) is melted to cast solid right circular cones, each having base radius \\(4\\text{ cm}\\) and vertical height \\(4\\text{ cm}\\). How many such cones can be produced?',
  correctId: 'A',
  optionsMap: {
    A: '\\(16\\)',
    B: '\\(24\\)',
    C: '\\(32\\)',
    D: '\\(12\\)'
  },
  part1: 'The number of cones \\(n\\) is the volume of the solid hemisphere divided by the volume of one cone:\n\\[n = \\frac{\\frac{2}{3}\\pi R_{\\text{hemi}}^3}{\\frac{1}{3}\\pi r_{\\text{cone}}^2 h_{\\text{cone}}} = \\frac{2 R_{\\text{hemi}}^3}{r_{\\text{cone}}^2 h_{\\text{cone}}}\\]',
  part2: 'Substitute \\(R_{\\text{hemi}} = 8\\text{ cm}\\), \\(r_{\\text{cone}} = 4\\text{ cm}\\), and \\(h_{\\text{cone}} = 4\\text{ cm}\\):\n\\[2 R_{\\text{hemi}}^3 = 2 \\times 8^3 = 2 \\times 512 = 1024\\]\n\\[r_{\\text{cone}}^2 h_{\\text{cone}} = 4^2 \\times 4 = 16 \\times 4 = 64\\]\nCompute \\(n\\):\n\\[n = \\frac{1024}{64} = 16\\]',
  part3: 'Exactly \\(16\\) cones can be produced, matching Option A.'
}));

// Q94 (Medium)
questions.push(makeMCQ({
  topicCode: T5,
  difficulty: 'medium',
  bloomsTaxonomy: 'apply',
  text: 'A hemispherical depression is carved out from one face of a solid cubical block of edge \\(7\\text{ cm}\\) such that the diameter of the hemisphere is equal to the edge of the cube. Taking \\(\\pi = \\frac{22}{7}\\), determine the total surface area of the remaining solid.',
  correctId: 'C',
  optionsMap: {
    A: '\\(294.0\\text{ cm}^2\\)',
    B: '\\(371.0\\text{ cm}^2\\)',
    C: '\\(332.5\\text{ cm}^2\\)',
    D: '\\(255.5\\text{ cm}^2\\)'
  },
  part1: 'Carving a hemispherical depression removes a circular area of \\(\\pi r^2\\) from the face of the cube, but adds the inner curved surface area \\(2\\pi r^2\\) of the depression:\n\\[\\text{New TSA} = \\text{Cube TSA} - \\pi r^2 + 2\\pi r^2 = 6s^2 + \\pi r^2\\]',
  part2: 'Given cube edge \\(s = 7\\text{ cm}\\) and hemisphere diameter \\(d = 7\\text{ cm} \\implies r = 3.5\\text{ cm}\\):\n\\[6s^2 = 6(7^2) = 6 \\times 49 = 294\\text{ cm}^2\\]\n\\[\\pi r^2 = \\frac{22}{7} \\times (3.5)^2 = \\frac{22}{7} \\times 12.25 = 22 \\times 1.75 = 38.5\\text{ cm}^2\\]\nCompute new TSA:\n\\[\\text{New TSA} = 294 + 38.5 = 332.5\\text{ cm}^2\\]',
  part3: 'The total surface area of the remaining solid is \\(332.5\\text{ cm}^2\\), corresponding to Option C.'
}));

// Q95 (Medium)
questions.push(makeMCQ({
  topicCode: T5,
  difficulty: 'medium',
  bloomsTaxonomy: 'apply',
  text: 'A hemispherical tank of diameter \\(3\\text{ m}\\) full of water is emptied by a discharge pipe at the rate of \\(3\\frac{4}{7}\\text{ litres per second}\\). How much time in minutes does it take to empty half the tank? (Use \\(\\pi = \\frac{22}{7}\\) and \\(1\\text{ m}^3 = 1000\\text{ litres}\\)).',
  correctId: 'D',
  optionsMap: {
    A: '\\(12.5\\text{ minutes}\\)',
    B: '\\(20.0\\text{ minutes}\\)',
    C: '\\(14.0\\text{ minutes}\\)',
    D: '\\(16.5\\text{ minutes}\\)'
  },
  part1: 'Calculate total tank volume in cubic metres via \\(V = \\frac{2}{3}\\pi r^3\\), halve it, convert to litres, then divide by the rate of drainage (\\(3\\frac{4}{7} = \\frac{25}{7}\\text{ litres/sec}\\)) to find seconds, and finally divide by 60 to convert to minutes.',
  part2: 'Diameter \\(d = 3\\text{ m} \\implies r = \\frac{3}{2}\\text{ m}\\).\n\\[V_{\\text{tank}} = \\frac{2}{3} \\times \\frac{22}{7} \\times \\left(\\frac{3}{2}\\right)^3 = \\frac{2}{3} \\times \\frac{22}{7} \\times \\frac{27}{8} = \\frac{99}{14}\\text{ m}^3\\]\nVolume of half the tank:\n\\[V_{1/2} = \\frac{1}{2} \\times \\frac{99}{14} = \\frac{99}{28}\\text{ m}^3 = \\frac{99{,}000}{28}\\text{ litres}\\]\nDrainage rate \\(= \\frac{25}{7}\\text{ litres/sec}\\).\nTime in seconds:\n\\[t = \\frac{\\frac{99{,}000}{28}}{\\frac{25}{7}} = \\frac{99{,}000}{28} \\times \\frac{7}{25} = \\frac{99{,}000}{100} = 990\\text{ seconds}\\]\nConvert to minutes:\n\\[\\text{Time in minutes} = \\frac{990}{60} = 16.5\\text{ minutes}\\]',
  part3: 'It takes \\(16.5\\text{ minutes}\\) to empty half the tank, matching Option D.'
}));

// Q96 (Medium)
questions.push(makeMCQ({
  topicCode: T5,
  difficulty: 'medium',
  bloomsTaxonomy: 'apply',
  text: 'A solid cube of edge \\(10\\text{ cm}\\) is surmounted by a hemisphere of diameter equal to the edge of the cube. Taking \\(\\pi = 3.14\\), find the total surface area of the combined solid.',
  correctId: 'B',
  optionsMap: {
    A: '\\(757.0\\text{ cm}^2\\)',
    B: '\\(678.5\\text{ cm}^2\\)',
    C: '\\(600.0\\text{ cm}^2\\)',
    D: '\\(718.0\\text{ cm}^2\\)'
  },
  part1: 'The combined solid consists of 5 unaffected faces of the cube, plus the top face with a circular patch covered by the hemisphere, plus the curved surface of the hemisphere:\n\\[\\text{Total Area} = 5s^2 + (s^2 - \\pi r^2) + 2\\pi r^2 = 6s^2 + \\pi r^2\\]',
  part2: 'Substitute \\(s = 10\\text{ cm}\\) and \\(r = 5\\text{ cm}\\):\n\\[6s^2 = 6(10^2) = 600\\text{ cm}^2\\]\n\\[\\pi r^2 = 3.14 \\times 5^2 = 3.14 \\times 25 = 78.5\\text{ cm}^2\\]\nTotal surface area:\n\\[\\text{Total Area} = 600 + 78.5 = 678.5\\text{ cm}^2\\]',
  part3: 'The total surface area of the combined solid is \\(678.5\\text{ cm}^2\\), which corresponds to Option B.'
}));

// Q97 (Hard)
questions.push(makeMCQ({
  topicCode: T5,
  difficulty: 'hard',
  bloomsTaxonomy: 'analyze',
  text: 'A hemispherical bowl of internal radius \\(9\\text{ cm}\\) is full of liquid. The liquid is to be poured into small cylindrical bottles each of diameter \\(3\\text{ cm}\\) and height \\(4\\text{ cm}\\). How many bottles are necessary to empty the bowl completely?',
  correctId: 'A',
  optionsMap: {
    A: '\\(54\\)',
    B: '\\(36\\)',
    C: '\\(72\\)',
    D: '\\(48\\)'
  },
  part1: 'The number of bottles \\(N\\) equals the volume of liquid in the hemispherical bowl divided by the volume of one cylindrical bottle:\n\\[N = \\frac{\\frac{2}{3}\\pi R_{\\text{bowl}}^3}{\\pi r_{\\text{bottle}}^2 h_{\\text{bottle}}}\\]',
  part2: 'Given bowl radius \\(R = 9\\text{ cm}\\):\n\\[V_{\\text{bowl}} = \\frac{2}{3}\\pi (9)^3 = \\frac{2}{3}\\pi (729) = 486\\pi\\text{ cm}^3\\]\nGiven bottle diameter \\(= 3\\text{ cm} \\implies r = 1.5\\text{ cm}\\), height \\(= 4\\text{ cm}\\):\n\\[V_{\\text{bottle}} = \\pi (1.5)^2 \\times 4 = \\pi \\times 2.25 \\times 4 = 9\\pi\\text{ cm}^3\\]\nCalculate bottle count:\n\\[N = \\frac{486\\pi}{9\\pi} = 54\\]',
  part3: 'Exactly \\(54\\) bottles are necessary, matching Option A.'
}));

// Q98 (Hard)
questions.push(makeMCQ({
  topicCode: T5,
  difficulty: 'hard',
  bloomsTaxonomy: 'analyze',
  text: 'A solid copper hemisphere of radius \\(6\\text{ cm}\\) is melted and drawn into a wire of uniform diameter \\(0.4\\text{ cm}\\). Find the length of the wire in metres.',
  correctId: 'C',
  optionsMap: {
    A: '\\(18\\text{ m}\\)',
    B: '\\(72\\text{ m}\\)',
    C: '\\(36\\text{ m}\\)',
    D: '\\(48\\text{ m}\\)'
  },
  part1: 'Volume is conserved when the hemisphere is drawn into a cylindrical wire:\n\\[\\text{Volume of Cylinder (Wire)} = \\text{Volume of Hemisphere}\\]\n\\[\\pi r_{\\text{wire}}^2 L = \\frac{2}{3}\\pi R_{\\text{hemi}}^3\\]',
  part2: 'Substitute \\(R_{\\text{hemi}} = 6\\text{ cm}\\) and \\(r_{\\text{wire}} = \\frac{0.4}{2} = 0.2\\text{ cm}\\):\n\\[\\pi (0.2)^2 L = \\frac{2}{3}\\pi (6)^3\\]\nCancel \\(\\pi\\):\n\\[0.04 L = \\frac{2}{3} \\times 216 = 144\\]\n\\[L = \\frac{144}{0.04} = 3600\\text{ cm}\\]\nConvert to metres:\n\\[L = \\frac{3600}{100} = 36\\text{ m}\\]',
  part3: 'The length of the wire is \\(36\\text{ m}\\), which maps to Option C.'
}));

// Q99 (Hard)
questions.push(makeMCQ({
  topicCode: T5,
  difficulty: 'hard',
  bloomsTaxonomy: 'analyze',
  text: 'Two solid identical hemispheres of radius \\(r\\) are joined base to base to form a complete sphere. How does the combined total surface area of the two separate hemispheres compare to the surface area of the newly formed sphere?',
  correctId: 'D',
  optionsMap: {
    A: '\\(1 : 1\\)',
    B: '\\(2 : 1\\)',
    C: '\\(4 : 3\\)',
    D: '\\(3 : 2\\)'
  },
  part1: 'A single solid hemisphere has total surface area \\(3\\pi r^2\\). Two separate solid hemispheres have a combined area of \\(2 \\times 3\\pi r^2 = 6\\pi r^2\\). When joined base-to-base, the two flat circular faces become internal, leaving only the spherical surface \\(4\\pi r^2\\).',
  part2: 'Set up the ratio:\n\\[\\frac{\\text{Total Area of Two Separate Hemispheres}}{\\text{Surface Area of Formed Sphere}} = \\frac{6\\pi r^2}{4\\pi r^2} = \\frac{3}{2} = 3 : 2\\]',
  part3: 'The ratio is \\(3 : 2\\) (the separate hemispheres have 1.5 times the surface area of the joined sphere), matching Option D.'
}));

// Q100 (Hard)
questions.push(makeMCQ({
  topicCode: T5,
  difficulty: 'hard',
  bloomsTaxonomy: 'understand',
  text: 'A solid right circular cylinder circumscribes a hemisphere of radius \\(r\\) such that they share a common circular base. Find the ratio of the volume of the cylinder to the volume of the hemisphere.',
  correctId: 'A',
  optionsMap: {
    A: '\\(3 : 2\\)',
    B: '\\(2 : 1\\)',
    C: '\\(4 : 3\\)',
    D: '\\(3 : 1\\)'
  },
  part1: 'The circumscribed cylinder has the same radius \\(r\\) and its height equals the radius of the hemisphere: \\(h = r\\).',
  part2: 'Compute volumes:\n\\[V_{\\text{cyl}} = \\pi r^2 h = \\pi r^2(r) = \\pi r^3\\]\n\\[V_{\\text{hemi}} = \\frac{2}{3}\\pi r^3\\]\nDivide the cylinder volume by the hemisphere volume:\n\\[\\frac{V_{\\text{cyl}}}{V_{\\text{hemi}}} = \\frac{\\pi r^3}{\\frac{2}{3}\\pi r^3} = \\frac{1}{2/3} = \\frac{3}{2} = 3 : 2\\]',
  part3: 'The ratio of cylinder volume to hemisphere volume is \\(3 : 2\\), which corresponds to Option A.'
}));

// =========================================================================
// TOPIC 6: MH-10-MTH2-7-7.2.3 (Frustum of Cone: Slant height, CSA, Volume)
// =========================================================================
const T6 = 'MH-10-MTH2-7-7.2.3';

// Q101 (Easy)
questions.push(makeMCQ({
  topicCode: T6,
  difficulty: 'easy',
  bloomsTaxonomy: 'understand',
  text: 'The radii of the two circular ends of a bucket in the shape of a frustum of a cone are \\(14\\text{ cm}\\) and \\(7\\text{ cm}\\). If its vertical height is \\(24\\text{ cm}\\), calculate its slant height.',
  correctId: 'C',
  optionsMap: {
    A: '\\(28\\text{ cm}\\)',
    B: '\\(31\\text{ cm}\\)',
    C: '\\(25\\text{ cm}\\)',
    D: '\\(26\\text{ cm}\\)'
  },
  part1: 'The slant height \\(l\\) of a frustum of a cone of vertical height \\(h\\) and end radii \\(r_1\\) and \\(r_2\\) is given by:\n\\[l = \\sqrt{h^2 + (r_1 - r_2)^2}\\]',
  part2: 'Substitute \\(h = 24\\text{ cm}\\), \\(r_1 = 14\\text{ cm}\\), and \\(r_2 = 7\\text{ cm}\\):\n\\[r_1 - r_2 = 14 - 7 = 7\\text{ cm}\\]\n\\[l = \\sqrt{24^2 + 7^2} = \\sqrt{576 + 49} = \\sqrt{625} = 25\\text{ cm}\\]',
  part3: 'The slant height of the frustum is \\(25\\text{ cm}\\), which maps to Option C.'
}));

// Q102 (Easy)
questions.push(makeMCQ({
  topicCode: T6,
  difficulty: 'easy',
  bloomsTaxonomy: 'understand',
  text: 'Find the curved surface area of a frustum of a cone whose slant height is \\(10\\text{ cm}\\) and circular end radii are \\(9\\text{ cm}\\) and \\(5\\text{ cm}\\). (Use \\(\\pi = \\frac{22}{7}\\)).',
  correctId: 'A',
  optionsMap: {
    A: '\\(440\\text{ cm}^2\\)',
    B: '\\(220\\text{ cm}^2\\)',
    C: '\\(880\\text{ cm}^2\\)',
    D: '\\(308\\text{ cm}^2\\)'
  },
  part1: 'The curved surface area (CSA) of a frustum of a cone of slant height \\(l\\) and end radii \\(r_1\\) and \\(r_2\\) is given by:\n\\[\\text{CSA} = \\pi l(r_1 + r_2)\\]',
  part2: 'Substitute \\(l = 10\\text{ cm}\\), \\(r_1 = 9\\text{ cm}\\), \\(r_2 = 5\\text{ cm}\\), and \\(\\pi = \\frac{22}{7}\\):\n\\[r_1 + r_2 = 9 + 5 = 14\\text{ cm}\\]\n\\[\\text{CSA} = \\frac{22}{7} \\times 10 \\times 14 = 22 \\times 10 \\times 2 = 440\\text{ cm}^2\\]',
  part3: 'The curved surface area of the frustum is \\(440\\text{ cm}^2\\), matching Option A.'
}));

// Q103 (Easy)
questions.push(makeMCQ({
  topicCode: T6,
  difficulty: 'easy',
  bloomsTaxonomy: 'understand',
  text: 'A drinking glass in the shape of a frustum of a cone has vertical height \\(6\\text{ cm}\\) and circular base radii \\(4\\text{ cm}\\) and \\(2\\text{ cm}\\). Calculate its volume in terms of \\(\\pi\\).',
  correctId: 'B',
  optionsMap: {
    A: '\\(48\\pi\\text{ cm}^3\\)',
    B: '\\(56\\pi\\text{ cm}^3\\)',
    C: '\\(64\\pi\\text{ cm}^3\\)',
    D: '\\(112\\pi\\text{ cm}^3\\)'
  },
  part1: 'The volume \\(V\\) of a frustum of a cone of height \\(h\\) and end radii \\(r_1\\) and \\(r_2\\) is given by:\n\\[V = \\frac{1}{3}\\pi h(r_1^2 + r_2^2 + r_1 r_2)\\]',
  part2: 'Substitute \\(h = 6\\text{ cm}\\), \\(r_1 = 4\\text{ cm}\\), and \\(r_2 = 2\\text{ cm}\\):\n\\[r_1^2 = 4^2 = 16\\]\n\\[r_2^2 = 2^2 = 4\\]\n\\[r_1 r_2 = 4 \\times 2 = 8\\]\n\\[r_1^2 + r_2^2 + r_1 r_2 = 16 + 4 + 8 = 28\\]\nNow calculate volume:\n\\[V = \\frac{1}{3}\\pi \\times 6 \\times 28 = 2\\pi \\times 28 = 56\\pi\\text{ cm}^3\\]',
  part3: 'The volume of the drinking glass is \\(56\\pi\\text{ cm}^3\\), which corresponds to Option B.'
}));

// Q104 (Easy)
questions.push(makeMCQ({
  topicCode: T6,
  difficulty: 'easy',
  bloomsTaxonomy: 'understand',
  text: 'Which mathematical formula correctly specifies the slant height \\(l\\) of a frustum of a cone having vertical height \\(h\\) and end radii \\(r_1\\) and \\(r_2\\) (where \\(r_1 > r_2\\))?',
  correctId: 'D',
  optionsMap: {
    A: '\\(l = \\sqrt{h^2 + (r_1 + r_2)^2}\\)',
    B: '\\(l = \\sqrt{h^2 - (r_1 - r_2)^2}\\)',
    C: '\\(l = h + (r_1 - r_2)\\)',
    D: '\\(l = \\sqrt{h^2 + (r_1 - r_2)^2}\\)'
  },
  part1: 'In the vertical cross section of a frustum, dropping a perpendicular from the smaller rim radius \\(r_2\\) to the larger radius \\(r_1\\) forms a right triangle with base \\((r_1 - r_2)\\), altitude \\(h\\), and hypotenuse \\(l\\).',
  part2: 'Applying the Pythagorean theorem to this right triangle:\n\\[l^2 = h^2 + (r_1 - r_2)^2 \\implies l = \\sqrt{h^2 + (r_1 - r_2)^2}\\]',
  part3: 'The correct formula is \\(l = \\sqrt{h^2 + (r_1 - r_2)^2}\\), matching Option D.'
}));

// Q105 (Medium)
questions.push(makeMCQ({
  topicCode: T6,
  difficulty: 'medium',
  bloomsTaxonomy: 'apply',
  text: 'A metallic milk pail open at the top has the shape of a frustum of a cone with vertical height \\(12\\text{ cm}\\), top radius \\(15\\text{ cm}\\), and bottom radius \\(6\\text{ cm}\\). Taking \\(\\pi = \\frac{22}{7}\\), calculate the curved surface area of the pail.',
  correctId: 'A',
  optionsMap: {
    A: '\\(990\\text{ cm}^2\\)',
    B: '\\(1103.14\\text{ cm}^2\\)',
    C: '\\(880\\text{ cm}^2\\)',
    D: '\\(1210\\text{ cm}^2\\)'
  },
  part1: 'The curved surface area is \\(\\text{CSA} = \\pi l(r_1 + r_2)\\), where slant height is \\(l = \\sqrt{h^2 + (r_1 - r_2)^2}\\).',
  part2: 'Given \\(h = 12\\text{ cm}\\), \\(r_1 = 15\\text{ cm}\\), and \\(r_2 = 6\\text{ cm}\\):\n\\[r_1 - r_2 = 15 - 6 = 9\\text{ cm}\\]\n\\[l = \\sqrt{12^2 + 9^2} = \\sqrt{144 + 81} = \\sqrt{225} = 15\\text{ cm}\\]\nCalculate CSA:\n\\[r_1 + r_2 = 15 + 6 = 21\\text{ cm}\\]\n\\[\\text{CSA} = \\frac{22}{7} \\times 15 \\times 21 = 22 \\times 15 \\times 3 = 22 \\times 45 = 990\\text{ cm}^2\\]',
  part3: 'The curved surface area is \\(990\\text{ cm}^2\\), which corresponds to Option A.'
}));

// Q106 (Medium)
questions.push(makeMCQ({
  topicCode: T6,
  difficulty: 'medium',
  bloomsTaxonomy: 'apply',
  text: 'A water bucket in the shape of a frustum of a cone has height \\(30\\text{ cm}\\), top radius \\(20\\text{ cm}\\), and bottom radius \\(10\\text{ cm}\\). Calculate its capacity in litres. (Take \\(\\pi = 3.14\\) and \\(1\\text{ litre} = 1000\\text{ cm}^3\\)).',
  correctId: 'B',
  optionsMap: {
    A: '\\(15.70\\text{ litres}\\)',
    B: '\\(21.98\\text{ litres}\\)',
    C: '\\(25.12\\text{ litres}\\)',
    D: '\\(31.40\\text{ litres}\\)'
  },
  part1: 'The capacity equals the volume of the frustum: \\(V = \\frac{1}{3}\\pi h(r_1^2 + r_2^2 + r_1 r_2)\\). Divide by 1000 to convert from \\(\\text{cm}^3\\) to litres.',
  part2: 'Substitute \\(h = 30\\text{ cm}\\), \\(r_1 = 20\\text{ cm}\\), and \\(r_2 = 10\\text{ cm}\\):\n\\[r_1^2 = 20^2 = 400\\]\n\\[r_2^2 = 10^2 = 100\\]\n\\[r_1 r_2 = 20 \\times 10 = 200\\]\n\\[r_1^2 + r_2^2 + r_1 r_2 = 400 + 100 + 200 = 700\\]\nCompute volume:\n\\[V = \\frac{1}{3} \\times 3.14 \\times 30 \\times 700 = 3.14 \\times 10 \\times 700 = 3.14 \\times 7000 = 21{,}980\\text{ cm}^3\\]\nConvert to litres:\n\\[\\text{Capacity} = \\frac{21{,}980}{1000} = 21.98\\text{ litres}\\]',
  part3: 'The capacity of the bucket is \\(21.98\\text{ litres}\\), matching Option B.'
}));

// Q107 (Medium)
questions.push(makeMCQ({
  topicCode: T6,
  difficulty: 'medium',
  bloomsTaxonomy: 'apply',
  text: 'A Turkish fez cap is shaped like a frustum of a cone open at the lower base and closed at the upper top. The radius at the open base is \\(10\\text{ cm}\\), the radius at the closed top is \\(4\\text{ cm}\\), and its slant height is \\(15\\text{ cm}\\). Taking \\(\\pi = \\frac{22}{7}\\), find the area of felt cloth used to make it.',
  correctId: 'C',
  optionsMap: {
    A: '\\(660.00\\text{ cm}^2\\)',
    B: '\\(760.57\\text{ cm}^2\\)',
    C: '\\(710.29\\text{ cm}^2\\)',
    D: '\\(678.86\\text{ cm}^2\\)'
  },
  part1: 'The felt cloth covers the curved surface area of the frustum plus the closed circular top face (the base is open):\n\\[\\text{Cloth Area} = \\pi l(r_1 + r_2) + \\pi r_2^2\\]',
  part2: 'Substitute \\(l = 15\\text{ cm}\\), \\(r_1 = 10\\text{ cm}\\), and top radius \\(r_2 = 4\\text{ cm}\\):\n\\[\\text{CSA} = \\frac{22}{7} \\times 15 \\times (10 + 4) = \\frac{22}{7} \\times 15 \\times 14 = 22 \\times 30 = 660\\text{ cm}^2\\]\n\\[\\text{Top Area} = \\frac{22}{7} \\times 4^2 = \\frac{22 \\times 16}{7} = \\frac{352}{7} \\approx 50.286\\text{ cm}^2\\]\nTotal cloth area:\n\\[\\text{Area} = 660 + 50.286 = 710.286\\text{ cm}^2 \\approx 710.29\\text{ cm}^2\\]',
  part3: 'The total area of felt used is \\(710.29\\text{ cm}^2\\), which corresponds to Option C.'
}));

// Q108 (Medium)
questions.push(makeMCQ({
  topicCode: T6,
  difficulty: 'medium',
  bloomsTaxonomy: 'apply',
  text: 'A conical lamp shade open at both ends has top radius \\(6\\text{ cm}\\), bottom radius \\(15\\text{ cm}\\), and slant height \\(20\\text{ cm}\\). Find the area of decorative fabric required to wrap the curved surface of the lamp shade. (Take \\(\\pi = 3.14\\)).',
  correctId: 'D',
  optionsMap: {
    A: '\\(942.0\\text{ cm}^2\\)',
    B: '\\(1130.4\\text{ cm}^2\\)',
    C: '\\(1413.0\\text{ cm}^2\\)',
    D: '\\(1318.8\\text{ cm}^2\\)'
  },
  part1: 'Since both ends of the lamp shade are open, the required fabric area is solely the curved surface area of the frustum:\n\\[\\text{CSA} = \\pi l(r_1 + r_2)\\]',
  part2: 'Substitute \\(r_1 = 15\\text{ cm}\\), \\(r_2 = 6\\text{ cm}\\), \\(l = 20\\text{ cm}\\), and \\(\\pi = 3.14\\):\n\\[r_1 + r_2 = 15 + 6 = 21\\text{ cm}\\]\n\\[\\text{CSA} = 3.14 \\times 20 \\times 21 = 62.8 \\times 21 = 1318.8\\text{ cm}^2\\]',
  part3: 'The area of fabric required is \\(1318.8\\text{ cm}^2\\), matching Option D.'
}));

// Q109 (Medium)
questions.push(makeMCQ({
  topicCode: T6,
  difficulty: 'medium',
  bloomsTaxonomy: 'apply',
  text: 'A bucket in the shape of a frustum of a cone is of height \\(16\\text{ cm}\\) with radii of its lower and upper ends being \\(8\\text{ cm}\\) and \\(20\\text{ cm}\\) respectively. Find the cost of milk that can completely fill the bucket at \\(₹40\\text{ per litre}\\). (Take \\(\\pi = 3.14\\) and \\(1\\text{ litre} = 1000\\text{ cm}^3\\)).',
  correctId: 'A',
  optionsMap: {
    A: '\\(₹418\\)',
    B: '\\(₹380\\)',
    C: '\\(₹456\\)',
    D: '\\(₹512\\)'
  },
  part1: 'First evaluate the volume in cubic centimetres: \\(V = \\frac{1}{3}\\pi h(r_1^2 + r_2^2 + r_1 r_2)\\). Convert to litres (divide by 1000) and multiply by \\(₹40\\).',
  part2: 'Substitute \\(h = 16\\text{ cm}\\), \\(r_1 = 20\\text{ cm}\\), and \\(r_2 = 8\\text{ cm}\\):\n\\[r_1^2 = 20^2 = 400\\]\n\\[r_2^2 = 8^2 = 64\\]\n\\[r_1 r_2 = 20 \\times 8 = 160\\]\n\\[r_1^2 + r_2^2 + r_1 r_2 = 400 + 64 + 160 = 624\\]\nCalculate volume:\n\\[V = \\frac{1}{3} \\times 3.14 \\times 16 \\times 624 = 3.14 \\times 16 \\times 208 = 3.14 \\times 3328 = 10{,}449.92\\text{ cm}^3\\]\nCapacity in litres:\n\\[\\text{Capacity} = \\frac{10{,}449.92}{1000} \\approx 10.45\\text{ litres}\\]\nTotal cost:\n\\[\\text{Cost} = 10.45 \\times 40 = ₹418\\]',
  part3: 'The total cost of milk to fill the bucket is \\(₹418\\), which corresponds to Option A.'
}));

// Q110 (Medium)
questions.push(makeMCQ({
  topicCode: T6,
  difficulty: 'medium',
  bloomsTaxonomy: 'apply',
  text: 'A solid decorative paperweight in the shape of a frustum of a cone has slant height \\(10\\text{ cm}\\), top radius \\(3\\text{ cm}\\), and bottom radius \\(9\\text{ cm}\\). Taking \\(\\pi = \\frac{22}{7}\\), calculate the total surface area of this solid paperweight.',
  correctId: 'B',
  optionsMap: {
    A: '\\(377.14\\text{ cm}^2\\)',
    B: '\\(660\\text{ cm}^2\\)',
    C: '\\(528\\text{ cm}^2\\)',
    D: '\\(792\\text{ cm}^2\\)'
  },
  part1: 'The total surface area of a solid frustum of a cone includes its curved surface plus both closed circular ends:\n\\[\\text{TSA} = \\pi l(r_1 + r_2) + \\pi r_1^2 + \\pi r_2^2 = \\pi [l(r_1 + r_2) + r_1^2 + r_2^2]\\]',
  part2: 'Substitute \\(l = 10\\text{ cm}\\), \\(r_1 = 9\\text{ cm}\\), and \\(r_2 = 3\\text{ cm}\\):\n\\[l(r_1 + r_2) = 10(9 + 3) = 10(12) = 120\\]\n\\[r_1^2 = 9^2 = 81\\]\n\\[r_2^2 = 3^2 = 9\\]\nSum terms inside brackets:\n\\[120 + 81 + 9 = 210\\]\nCompute TSA:\n\\[\\text{TSA} = \\frac{22}{7} \\times 210 = 22 \\times 30 = 660\\text{ cm}^2\\]',
  part3: 'The total surface area of the solid paperweight is \\(660\\text{ cm}^2\\), matching Option B.'
}));

// Q111 (Medium)
questions.push(makeMCQ({
  topicCode: T6,
  difficulty: 'medium',
  bloomsTaxonomy: 'apply',
  text: 'A flower pot in the shape of a frustum of a cone has slant height \\(26\\text{ cm}\\). The top rim radius is \\(18\\text{ cm}\\) and the bottom base radius is \\(8\\text{ cm}\\). Determine the vertical depth of the pot.',
  correctId: 'C',
  optionsMap: {
    A: '\\(20\\text{ cm}\\)',
    B: '\\(22\\text{ cm}\\)',
    C: '\\(24\\text{ cm}\\)',
    D: '\\(16\\text{ cm}\\)'
  },
  part1: 'By rearranging the frustum slant height relation \\(l^2 = h^2 + (r_1 - r_2)^2\\), the vertical depth is:\n\\[h = \\sqrt{l^2 - (r_1 - r_2)^2}\\]',
  part2: 'Given \\(l = 26\\text{ cm}\\), \\(r_1 = 18\\text{ cm}\\), and \\(r_2 = 8\\text{ cm}\\):\n\\[r_1 - r_2 = 18 - 8 = 10\\text{ cm}\\]\n\\[h = \\sqrt{26^2 - 10^2} = \\sqrt{676 - 100} = \\sqrt{576} = 24\\text{ cm}\\]',
  part3: 'The vertical depth of the flower pot is \\(24\\text{ cm}\\), which maps to Option C.'
}));

// Q112 (Medium)
questions.push(makeMCQ({
  topicCode: T6,
  difficulty: 'medium',
  bloomsTaxonomy: 'apply',
  text: 'A frustum of a cone has a vertical height of \\(8\\text{ cm}\\) and a slant height of \\(10\\text{ cm}\\). If the sum of its end radii is \\(16\\text{ cm}\\), find the values of the individual radii \\(r_1\\) and \\(r_2\\).',
  correctId: 'D',
  optionsMap: {
    A: '\\(r_1 = 10\\text{ cm},\\ r_2 = 6\\text{ cm}\\)',
    B: '\\(r_1 = 12\\text{ cm},\\ r_2 = 4\\text{ cm}\\)',
    C: '\\(r_1 = 9\\text{ cm},\\ r_2 = 7\\text{ cm}\\)',
    D: '\\(r_1 = 11\\text{ cm},\\ r_2 = 5\\text{ cm}\\)'
  },
  part1: 'First evaluate the difference of radii \\((r_1 - r_2) = \\sqrt{l^2 - h^2}\\). Then solve the linear system with the given sum \\(r_1 + r_2 = 16\\text{ cm}\\).',
  part2: 'Calculate difference:\n\\[r_1 - r_2 = \\sqrt{10^2 - 8^2} = \\sqrt{100 - 64} = \\sqrt{36} = 6\\text{ cm}\\]\nWe have:\n\\[r_1 + r_2 = 16\\]\n\\[r_1 - r_2 = 6\\]\nAdding the two equations:\n\\[2r_1 = 22 \\implies r_1 = 11\\text{ cm}\\]\nSubtracting:\n\\[2r_2 = 10 \\implies r_2 = 5\\text{ cm}\\]',
  part3: 'The radii are \\(r_1 = 11\\text{ cm}\\) and \\(r_2 = 5\\text{ cm}\\), corresponding to Option D.'
}));

// Q113 (Medium)
questions.push(makeMCQ({
  topicCode: T6,
  difficulty: 'medium',
  bloomsTaxonomy: 'apply',
  text: 'A right circular cone of height \\(20\\text{ cm}\\) and base radius \\(15\\text{ cm}\\) is cut by a plane parallel to its base at a distance of \\(8\\text{ cm}\\) from the vertex. Find the top radius of the resulting frustum.',
  correctId: 'A',
  optionsMap: {
    A: '\\(6\\text{ cm}\\)',
    B: '\\(9\\text{ cm}\\)',
    C: '\\(7.5\\text{ cm}\\)',
    D: '\\(5\\text{ cm}\\)'
  },
  part1: 'The small cone sliced from the vertex is geometrically similar to the original full cone. Therefore, the ratio of their radii equals the ratio of their vertical heights:\n\\[\\frac{r_2}{R} = \\frac{h_{\\text{small}}}{H_{\\text{total}}}\\]',
  part2: 'Substitute \\(R = 15\\text{ cm}\\), \\(h_{\\text{small}} = 8\\text{ cm}\\), and \\(H_{\\text{total}} = 20\\text{ cm}\\):\n\\[r_2 = R \\times \\frac{h_{\\text{small}}}{H_{\\text{total}}} = 15 \\times \\frac{8}{20} = 15 \\times \\frac{2}{5} = 6\\text{ cm}\\]',
  part3: 'The top radius of the frustum is \\(6\\text{ cm}\\), which matches Option A.'
}));

// Q114 (Medium)
questions.push(makeMCQ({
  topicCode: T6,
  difficulty: 'medium',
  bloomsTaxonomy: 'apply',
  text: 'A decorative architectural pillar in the shape of a frustum of a cone has a vertical height of \\(2.1\\text{ m}\\). Its bottom circular radius is \\(0.4\\text{ m}\\) and top circular radius is \\(0.2\\text{ m}\\). Taking \\(\\pi = \\frac{22}{7}\\), calculate the volume of concrete in the pillar.',
  correctId: 'C',
  optionsMap: {
    A: '\\(0.1232\\text{ m}^3\\)',
    B: '\\(0.0880\\text{ m}^3\\)',
    C: '\\(0.616\\text{ m}^3\\)',
    D: '\\(0.440\\text{ m}^3\\)'
  },
  part1: 'The volume of concrete is given by the frustum volume formula: \\(V = \\frac{1}{3}\\pi h(r_1^2 + r_2^2 + r_1 r_2)\\).',
  part2: 'Given \\(h = 2.1\\text{ m}\\), \\(r_1 = 0.4\\text{ m}\\), and \\(r_2 = 0.2\\text{ m}\\):\n\\[r_1^2 = 0.16\\]\n\\[r_2^2 = 0.04\\]\n\\[r_1 r_2 = 0.4 \\times 0.2 = 0.08\\]\n\\[r_1^2 + r_2^2 + r_1 r_2 = 0.16 + 0.04 + 0.08 = 0.28\\]\nCompute volume:\n\\[V = \\frac{1}{3} \\times \\frac{22}{7} \\times 2.1 \\times 0.28 = \\frac{22}{7} \\times 0.7 \\times 0.28 = 2.2 \\times 0.28 = 0.616\\text{ m}^3\\]',
  part3: 'The volume of concrete is \\(0.616\\text{ m}^3\\), corresponding to Option C.'
}));

// Q115 (Medium)
questions.push(makeMCQ({
  topicCode: T6,
  difficulty: 'medium',
  bloomsTaxonomy: 'apply',
  text: 'A solid metal frustum with circular base radii \\(10\\text{ cm}\\) and \\(4\\text{ cm}\\) and vertical height \\(14\\text{ cm}\\) is melted and recast into a solid right circular cylinder of radius \\(6\\text{ cm}\\). Find the height of the cylinder.',
  correctId: 'B',
  optionsMap: {
    A: '\\(16.5\\text{ cm}\\)',
    B: '\\(20.22\\text{ cm}\\)',
    C: '\\(24.50\\text{ cm}\\)',
    D: '\\(18.00\\text{ cm}\\)'
  },
  part1: 'By conservation of volume:\n\\[\\text{Volume of Cylinder} = \\text{Volume of Frustum}\\]\n\\[\\pi r_{\\text{cyl}}^2 h_{\\text{cyl}} = \\frac{1}{3}\\pi h_{\\text{frust}}(r_1^2 + r_2^2 + r_1 r_2)\\]',
  part2: 'Substitute \\(h_{\\text{frust}} = 14\\text{ cm}\\), \\(r_1 = 10\\text{ cm}\\), and \\(r_2 = 4\\text{ cm}\\):\n\\[r_1^2 + r_2^2 + r_1 r_2 = 100 + 16 + 40 = 156\\]\n\\[V_{\\text{frust}} = \\frac{1}{3}\\pi \\times 14 \\times 156 = \\pi \\times 14 \\times 52 = 728\\pi\\text{ cm}^3\\]\nSet equal to cylinder volume with \\(r_{\\text{cyl}} = 6\\text{ cm}\\):\n\\[\\pi (6)^2 h_{\\text{cyl}} = 728\\pi \\implies 36 h_{\\text{cyl}} = 728\\]\n\\[h_{\\text{cyl}} = \\frac{728}{36} = \\frac{182}{9} \\approx 20.22\\text{ cm}\\]',
  part3: 'The height of the cylinder is \\(\\frac{182}{9}\\text{ cm} \\approx 20.22\\text{ cm}\\), matching Option B.'
}));

// Q116 (Medium)
questions.push(makeMCQ({
  topicCode: T6,
  difficulty: 'medium',
  bloomsTaxonomy: 'apply',
  text: 'A conical hopper used in a flour mill is in the shape of a frustum of height \\(45\\text{ cm}\\) with top intake radius \\(28\\text{ cm}\\) and bottom discharge radius \\(7\\text{ cm}\\). Using \\(\\pi = \\frac{22}{7}\\), calculate its storage capacity in \\(\\text{cm}^3\\).',
  correctId: 'D',
  optionsMap: {
    A: '\\(36960\\text{ cm}^3\\)',
    B: '\\(44100\\text{ cm}^3\\)',
    C: '\\(52800\\text{ cm}^3\\)',
    D: '\\(48510\\text{ cm}^3\\)'
  },
  part1: 'The storage capacity is the volume of the frustum: \\(V = \\frac{1}{3}\\pi h(r_1^2 + r_2^2 + r_1 r_2)\\).',
  part2: 'Substitute \\(h = 45\\text{ cm}\\), \\(r_1 = 28\\text{ cm}\\), and \\(r_2 = 7\\text{ cm}\\):\n\\[r_1^2 = 28^2 = 784\\]\n\\[r_2^2 = 7^2 = 49\\]\n\\[r_1 r_2 = 28 \\times 7 = 196\\]\n\\[r_1^2 + r_2^2 + r_1 r_2 = 784 + 49 + 196 = 1029\\]\nCompute volume:\n\\[V = \\frac{1}{3} \\times \\frac{22}{7} \\times 45 \\times 1029 = 15 \\times \\frac{22}{7} \\times 1029 = 15 \\times 22 \\times 147\\]\n\\[V = 330 \\times 147 = 48{,}510\\text{ cm}^3\\]',
  part3: 'The storage capacity is \\(48{,}510\\text{ cm}^3\\), which maps to Option D.'
}));

// Q117 (Hard)
questions.push(makeMCQ({
  topicCode: T6,
  difficulty: 'hard',
  bloomsTaxonomy: 'apply',
  text: 'An open metal bucket has vertical height \\(24\\text{ cm}\\), top circular radius \\(14\\text{ cm}\\), and bottom circular radius \\(7\\text{ cm}\\). If the cost of the metal sheet used to make it is \\(₹10\\text{ per } 100\\text{ cm}^2\\), calculate the total material cost. (Take \\(\\pi = \\frac{22}{7}\\)).',
  correctId: 'A',
  optionsMap: {
    A: '\\(₹180.40\\)',
    B: '\\(₹165.00\\)',
    C: '\\(₹195.80\\)',
    D: '\\(₹210.20\\)'
  },
  part1: 'The bucket is open at the top, so sheet area includes the curved surface area plus the area of the smaller circular bottom:\n\\[\\text{Sheet Area} = \\pi l(r_1 + r_2) + \\pi r_2^2\\]\nwhere \\(l = \\sqrt{h^2 + (r_1 - r_2)^2}\\).',
  part2: 'Calculate slant height \\(l\\):\n\\[r_1 - r_2 = 14 - 7 = 7\\text{ cm}\\]\n\\[l = \\sqrt{24^2 + 7^2} = \\sqrt{576 + 49} = \\sqrt{625} = 25\\text{ cm}\\]\nCompute areas:\n\\[\\text{CSA} = \\frac{22}{7} \\times 25 \\times (14 + 7) = \\frac{22}{7} \\times 25 \\times 21 = 22 \\times 75 = 1650\\text{ cm}^2\\]\n\\[\\text{Bottom Area} = \\frac{22}{7} \\times 7^2 = 154\\text{ cm}^2\\]\n\\[\\text{Total Sheet Area} = 1650 + 154 = 1804\\text{ cm}^2\\]\nCost at \\(₹10\\text{ per } 100\\text{ cm}^2\\):\n\\[\\text{Cost} = \\frac{1804 \\times 10}{100} = ₹180.40\\]',
  part3: 'The total material cost is \\(₹180.40\\), matching Option A.'
}));

// Q118 (Hard)
questions.push(makeMCQ({
  topicCode: T6,
  difficulty: 'hard',
  bloomsTaxonomy: 'analyze',
  text: 'A right circular cone of height \\(H\\) is divided into two parts of equal volume by a plane parallel to its base. At what height above the base is the section made?',
  correctId: 'B',
  optionsMap: {
    A: '\\(\\frac{H}{2}\\)',
    B: '\\(H\\left(1 - \\frac{1}{\\sqrt[3]{2}}\\right)\\)',
    C: '\\(\\frac{H}{\\sqrt[3]{2}}\\)',
    D: '\\(H\\left(1 - \\frac{1}{\\sqrt{2}}\\right)\\)'
  },
  part1: 'The plane cuts off a smaller cone of height \\(h_1\\) from the top such that its volume is half the volume of the original full cone:\n\\[\\frac{V_{\\text{small}}}{V_{\\text{full}}} = \\frac{1}{2} = \\left(\\frac{h_1}{H}\\right)^3\\]\nThe height of the section above the base is \\(d = H - h_1\\).',
  part2: 'Taking cube root:\n\\[\\frac{h_1}{H} = \\frac{1}{\\sqrt[3]{2}} \\implies h_1 = \\frac{H}{\\sqrt[3]{2}}\\]\nHeight above the base:\n\\[d = H - h_1 = H - \\frac{H}{\\sqrt[3]{2}} = H\\left(1 - \\frac{1}{\\sqrt[3]{2}}\\right)\\]',
  part3: 'The section is made at a height of \\(H\\left(1 - \\frac{1}{\\sqrt[3]{2}}\\right)\\) above the base, corresponding to Option B.'
}));

// Q119 (Hard)
questions.push(makeMCQ({
  topicCode: T6,
  difficulty: 'hard',
  bloomsTaxonomy: 'analyze',
  text: 'A frustum of height \\(16\\text{ cm}\\) has circular end radii \\(R = 12\\text{ cm}\\) and \\(r = 4\\text{ cm}\\). Find the volume of the original full cone from which this frustum was cut in terms of \\(\\pi\\).',
  correctId: 'C',
  optionsMap: {
    A: '\\(768\\pi\\text{ cm}^3\\)',
    B: '\\(960\\pi\\text{ cm}^3\\)',
    C: '\\(1152\\pi\\text{ cm}^3\\)',
    D: '\\(1296\\pi\\text{ cm}^3\\)'
  },
  part1: 'Let \\(H\\) be the height of the original cone and \\(h_0\\) be the height of the removed small cone (so \\(H = h + h_0\\)). By similar triangles:\n\\[\\frac{h_0}{H} = \\frac{r}{R} \\implies \\frac{h_0}{h + h_0} = \\frac{r}{R} \\implies h_0 = \\frac{h r}{R - r}\\]\nThen full cone volume is \\(V = \\frac{1}{3}\\pi R^2 H\\).',
  part2: 'Given \\(h = 16\\text{ cm}\\), \\(R = 12\\text{ cm}\\), and \\(r = 4\\text{ cm}\\):\n\\[R - r = 12 - 4 = 8\\text{ cm}\\]\n\\[h_0 = \\frac{16 \\times 4}{8} = 8\\text{ cm}\\]\nTotal height of the original cone:\n\\[H = h + h_0 = 16 + 8 = 24\\text{ cm}\\]\nCompute original cone volume:\n\\[V = \\frac{1}{3}\\pi (12)^2 \\times 24 = \\pi \\times 144 \\times 8 = 1152\\pi\\text{ cm}^3\\]',
  part3: 'The volume of the original full cone is \\(1152\\pi\\text{ cm}^3\\), which maps to Option C.'
}));

// Q120 (Hard)
questions.push(makeMCQ({
  topicCode: T6,
  difficulty: 'hard',
  bloomsTaxonomy: 'analyze',
  text: 'A water reservoir shaped as an inverted frustum of a cone has bottom base radius \\(6\\text{ m}\\), top rim radius \\(12\\text{ m}\\), and total depth \\(6\\text{ m}\\). When water is filled to a depth of \\(3\\text{ m}\\) from the bottom, what is the cross-sectional area of the water surface in terms of \\(\\pi\\)?',
  correctId: 'D',
  optionsMap: {
    A: '\\(49\\pi\\text{ m}^2\\)',
    B: '\\(64\\pi\\text{ m}^2\\)',
    C: '\\(100\\pi\\text{ m}^2\\)',
    D: '\\(81\\pi\\text{ m}^2\\)'
  },
  part1: 'The radius of the circular horizontal cross section varies linearly with depth \\(y\\) from bottom to top:\n\\[r(y) = r_{\\text{bottom}} + \\left(\\frac{r_{\\text{top}} - r_{\\text{bottom}}}{h}\\right) y\\]\nThe water surface area is \\(A = \\pi [r(y)]^2\\).',
  part2: 'Given \\(r_{\\text{bottom}} = 6\\text{ m}\\), \\(r_{\\text{top}} = 12\\text{ m}\\), \\(h = 6\\text{ m}\\), and current water depth \\(y = 3\\text{ m}\\):\n\\[r(3) = 6 + \\left(\\frac{12 - 6}{6}\\right) \\times 3 = 6 + (1 \\times 3) = 9\\text{ m}\\]\nCompute the surface area:\n\\[A = \\pi (9)^2 = 81\\pi\\text{ m}^2\\]',
  part3: 'The cross-sectional area of the water surface is \\(81\\pi\\text{ m}^2\\), which corresponds to Option D.'
}));

// =========================================================================
// OUTPUT TO JSON
// =========================================================================
const outputPath = path.join(__dirname, '..', 'scratch', 'mh10_mth2_ch7_practice_questions.json');
fs.writeFileSync(outputPath, JSON.stringify(questions, null, 2), 'utf8');

console.log(`Successfully generated ${questions.length} questions.`);
const byTopic = {};
questions.forEach(q => {
  byTopic[q.topicCode] = (byTopic[q.topicCode] || 0) + 1;
});
console.log('Breakdown by topic:', JSON.stringify(byTopic, null, 2));
