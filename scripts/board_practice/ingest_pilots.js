// scripts/board_practice/ingest_pilots.js
// Builds and ingests two high-yield MH SSC Class 10 Board Practice (Q1) pilot chapters
// strictly into the Exam Vault (`vault: 'exam'`, `boardPractice: true`, `boardPattern: 'MH_SSC_Q1'`).
// Automatically creates a pre-mutation snapshot (Rule Q) and validates every doc via canonicalizeQuestion().

const fs = require('fs');
const path = require('path');

// Load .env.local
const envPath = path.join(__dirname, '..', '..', '.env.local');
if (fs.existsSync(envPath)) {
  fs.readFileSync(envPath, 'utf8').split('\n').forEach(line => {
    const t = line.trim();
    if (!t || t.startsWith('#')) return;
    const i = t.indexOf('=');
    if (i < 0) return;
    let v = t.slice(i + 1).trim();
    if ((v.startsWith('"') && v.endsWith('"')) || (v.startsWith("'") && v.endsWith("'"))) v = v.slice(1, -1);
    process.env[t.slice(0, i).trim()] = v;
  });
}

const admin = require('firebase-admin');
const { canonicalizeQuestion } = require('../../src/lib/canonicalQuestion.js');
const { validateCoreAnswerKeyIntegrity } = require('../../src/lib/questionGateCore.js');

const sa = process.env.FIREBASE_SERVICE_ACCOUNT_KEY;
if (!admin.apps.length) {
  if (sa) {
    const cred = JSON.parse(sa.startsWith('{') ? sa : Buffer.from(sa, 'base64').toString('utf8'));
    admin.initializeApp({ credential: admin.credential.cert(cred) });
  } else {
    admin.initializeApp({ projectId: process.env.NEXT_PUBLIC_FIREBASE_PROJECT_ID || 'ai-yashcom' });
  }
}
const db = admin.firestore();

const sci1Ch6 = [
  // --- 6.1 Refraction of Light & Laws of Refraction ---
  {
    code: 'MH-10-SCIT1-6-6.1.1-OSC-901', topicCode: 'MH-10-SCIT1-6-6.1.1', topicNumber: '6.1', subtopicNumber: '6.1.1',
    topic: 'Refraction of Light & Laws of Refraction', type: 'OSC', paperSection: 'Q1(A)', pyqSubtype: 'mcq', difficulty: 'easy', bloomLevel: 'Remember',
    text: 'The change in the direction of propagation of light when it passes obliquely from one transparent medium into another is called _______.',
    options: ['reflection (bouncing back)', 'refraction (bending)', 'dispersion (splitting)', 'scattering (spreading)'],
    correctAnswer: 'B',
    solution: 'Light bends at the interface of two transparent media because its speed changes between them; this bending is called refraction. It occurs only for oblique incidence (\\(i \\ne 0^\\circ\\)).'
  },
  {
    code: 'MH-10-SCIT1-6-6.1.3-OSC-902', topicCode: 'MH-10-SCIT1-6-6.1.3', topicNumber: '6.1', subtopicNumber: '6.1.3',
    topic: 'Refraction of Light & Laws of Refraction', type: 'OSC', paperSection: 'Q1(A)', pyqSubtype: 'mcq', difficulty: 'medium', bloomLevel: 'Understand',
    text: 'A ray of light travelling from glass into air strikes the boundary normally (along the normal). What is the angle of refraction in air?',
    options: ['\\(0^\\circ\\)', '\\(30^\\circ\\)', '\\(42^\\circ\\)', '\\(90^\\circ\\)'],
    correctAnswer: 'A',
    solution: 'Angles of incidence and refraction are measured from the normal, not the surface. Along the normal, \\(i = 0^\\circ\\), so by Snell’s law \\(\\sin r = 0 \\Rightarrow r = 0^\\circ\\) and the ray passes undeviated.'
  },
  {
    code: 'MH-10-SCIT1-6-6.1.2-OTF-903', topicCode: 'MH-10-SCIT1-6-6.1.2', topicNumber: '6.1', subtopicNumber: '6.1.2',
    topic: 'Refraction of Light & Laws of Refraction', type: 'OTF', paperSection: 'Q1(B)', pyqSubtype: 'true_false', difficulty: 'easy', bloomLevel: 'Remember',
    text: 'State True or False: During refraction, the incident ray, the refracted ray, and the normal at the point of incidence lie in the same plane.',
    options: ['True', 'False'],
    correctAnswer: 'A',
    solution: 'This is the first law of refraction. All three—incident ray, refracted ray, and the normal drawn at the point of incidence—are coplanar.'
  },
  {
    code: 'MH-10-SCIT1-6-6.1.1-OSC-904', topicCode: 'MH-10-SCIT1-6-6.1.1', topicNumber: '6.1', subtopicNumber: '6.1.1',
    topic: 'Refraction of Light & Laws of Refraction', type: 'OSC', paperSection: 'Q1(B)', pyqSubtype: 'one_liner', difficulty: 'easy', bloomLevel: 'Understand',
    text: 'When a ray of light passes through a rectangular glass slab, the emergent ray is always ________ to the incident ray.',
    options: ['perpendicular', 'parallel', 'inclined at \\(45^\\circ\\)', 'antiparallel'],
    correctAnswer: 'B',
    solution: 'Opposite faces of a rectangular glass slab are parallel, so the ray bends toward the normal on entering and away from it by the same angle on emerging (\\(\\angle i = \\angle e\\)), producing only lateral displacement.'
  },
  {
    code: 'MH-10-SCIT1-6-6.1.3-OSC-905', topicCode: 'MH-10-SCIT1-6-6.1.3', topicNumber: '6.1', subtopicNumber: '6.1.3',
    topic: 'Refraction of Light & Laws of Refraction', type: 'OSC', paperSection: 'Q1(A)', pyqSubtype: 'mcq', difficulty: 'medium', bloomLevel: 'Apply',
    text: 'According to Snell’s law, for a given pair of media and a given colour of light, which ratio remains constant?',
    options: ['\\(\\frac{i}{r}\\)', '\\(\\frac{\\sin i}{\\sin r}\\)', '\\(\\frac{\\cos i}{\\cos r}\\)', '\\(\\frac{\\tan i}{\\tan r}\\)'],
    correctAnswer: 'B',
    solution: 'Snell’s law states that \\(\\frac{\\sin i}{\\sin r} = {}_{1}n_{2}\\), a constant equal to the refractive index of the second medium with respect to the first.'
  },

  // --- 6.2 Refractive Index ---
  {
    code: 'MH-10-SCIT1-6-6.2.1-OSC-906', topicCode: 'MH-10-SCIT1-6-6.2.1', topicNumber: '6.2', subtopicNumber: '6.2.1',
    topic: 'Refractive Index (Absolute & Relative Refractive Index)', type: 'OSC', paperSection: 'Q1(A)', pyqSubtype: 'mcq', difficulty: 'easy', bloomLevel: 'Remember',
    text: 'Among the following transparent media, which one has the highest absolute refractive index?',
    options: ['Air', 'Water', 'Glass', 'Diamond'],
    correctAnswer: 'D',
    solution: 'Diamond has an absolute refractive index of \\(2.42\\), far higher than glass (\\(\\approx 1.50\\)), water (\\(1.33\\)), or air (\\(\\approx 1.0003\\)).'
  },
  {
    code: 'MH-10-SCIT1-6-6.2.1-OSC-907', topicCode: 'MH-10-SCIT1-6-6.2.1', topicNumber: '6.2', subtopicNumber: '6.2.1',
    topic: 'Refractive Index (Absolute & Relative Refractive Index)', type: 'OSC', paperSection: 'Q1(B)', pyqSubtype: 'correlation', difficulty: 'easy', bloomLevel: 'Remember',
    text: 'Complete the correlation: Diamond : 2.42 :: Water : ________',
    options: ['1.31', '1.33', '1.36', '1.52'],
    correctAnswer: 'B',
    solution: 'The absolute refractive index of diamond is \\(2.42\\), while that of water is \\(1.33\\). Do not confuse water (\\(1.33\\)) with ice (\\(1.31\\)) or alcohol (\\(1.36\\)).'
  },
  {
    code: 'MH-10-SCIT1-6-6.2.1-OSC-908', topicCode: 'MH-10-SCIT1-6-6.2.1', topicNumber: '6.2', subtopicNumber: '6.2.1',
    topic: 'Refractive Index (Absolute & Relative Refractive Index)', type: 'OSC', paperSection: 'Q1(B)', pyqSubtype: 'match_pair', difficulty: 'easy', bloomLevel: 'Remember',
    text: 'Match Column A with Column B — Column A: Absolute refractive index of diamond | Column B: (a) 1.31, (b) 1.52, (c) 2.42, (d) 1.36',
    options: ['1.31', '1.52', '2.42', '1.36'],
    correctAnswer: 'C',
    solution: 'Diamond has refractive index \\(2.42\\). The distractors correspond to ice (\\(1.31\\)), crown glass (\\(1.52\\)), and alcohol (\\(1.36\\)).'
  },
  {
    code: 'MH-10-SCIT1-6-6.2.2-OSC-909', topicCode: 'MH-10-SCIT1-6-6.2.2', topicNumber: '6.2', subtopicNumber: '6.2.2',
    topic: 'Refractive Index (Absolute & Relative Refractive Index)', type: 'OSC', paperSection: 'Q1(A)', pyqSubtype: 'mcq', difficulty: 'medium', bloomLevel: 'Apply',
    text: 'If the refractive index of water with respect to air is \\(\\frac{4}{3}\\), what is the refractive index of air with respect to water?',
    options: ['\\(\\frac{4}{3}\\)', '\\(\\frac{3}{4}\\)', '\\(\\frac{1}{4}\\)', '\\(\\frac{1}{3}\\)'],
    correctAnswer: 'B',
    solution: 'By reversibility of light, \\({}_{w}n_{a} = \\frac{1}{{}_{a}n_{w}} = \\frac{1}{4/3} = \\frac{3}{4}\\). A rarer medium relative to a denser medium always has a refractive index less than \\(1\\).'
  },
  {
    code: 'MH-10-SCIT1-6-6.2.1-OSC-910', topicCode: 'MH-10-SCIT1-6-6.2.1', topicNumber: '6.2', subtopicNumber: '6.2.1',
    topic: 'Refractive Index (Absolute & Relative Refractive Index)', type: 'OSC', paperSection: 'Q1(B)', pyqSubtype: 'numerical', difficulty: 'medium', bloomLevel: 'Apply',
    text: 'The speed of light in vacuum is \\(3 \\times 10^8\\text{ m/s}\\) and in a transparent medium is \\(1.5 \\times 10^8\\text{ m/s}\\). Find the absolute refractive index of the medium.',
    options: ['\\(0.5\\)', '\\(1.5\\)', '\\(2.0\\)', '\\(4.5\\)'],
    correctAnswer: 'C',
    solution: 'Using \\(n = \\frac{c}{v} = \\frac{3 \\times 10^8}{1.5 \\times 10^8} = 2\\). Refractive index is a dimensionless ratio and has no SI unit.'
  },
  {
    code: 'MH-10-SCIT1-6-6.2.3-OTF-911', topicCode: 'MH-10-SCIT1-6-6.2.3', topicNumber: '6.2', subtopicNumber: '6.2.3',
    topic: 'Refractive Index (Absolute & Relative Refractive Index)', type: 'OTF', paperSection: 'Q1(B)', pyqSubtype: 'true_false', difficulty: 'easy', bloomLevel: 'Understand',
    text: 'State True or False: When a ray of light passes from air into a glass slab, its speed increases.',
    options: ['True', 'False'],
    correctAnswer: 'B',
    solution: 'Glass is optically denser than air, so light slows down upon entering glass (from \\(3\\times10^8\\text{ m/s}\\) to about \\(2\\times10^8\\text{ m/s}\\)) and bends toward the normal.'
  },
  {
    code: 'MH-10-SCIT1-6-6.2.3-OSC-912', topicCode: 'MH-10-SCIT1-6-6.2.3', topicNumber: '6.2', subtopicNumber: '6.2.3',
    topic: 'Refractive Index (Absolute & Relative Refractive Index)', type: 'OSC', paperSection: 'Q1(A)', pyqSubtype: 'mcq', difficulty: 'easy', bloomLevel: 'Understand',
    text: 'When a light ray travels obliquely from an optically denser medium to an optically rarer medium, it bends _______.',
    options: ['toward the normal', 'away from the normal', 'along the normal', 'back along its own path'],
    correctAnswer: 'B',
    solution: 'Light speeds up on entering a rarer medium, so the angle of refraction exceeds the angle of incidence (\\(r > i\\)) and the ray bends away from the normal.'
  },
  {
    code: 'MH-10-SCIT1-6-6.2.1-OSC-913', topicCode: 'MH-10-SCIT1-6-6.2.1', topicNumber: '6.2', subtopicNumber: '6.2.1',
    topic: 'Refractive Index (Absolute & Relative Refractive Index)', type: 'OSC', paperSection: 'Q1(A)', pyqSubtype: 'mcq', difficulty: 'medium', bloomLevel: 'Understand',
    text: 'The absolute refractive index of any material medium (other than vacuum) is always _______.',
    options: ['equal to zero', 'less than 1', 'greater than 1', 'negative'],
    correctAnswer: 'C',
    solution: 'Since light travels fastest in vacuum (\\(c > v\\) for every material medium), \\(n = \\frac{c}{v} > 1\\) always.'
  },

  // --- 6.3 Apparent Depth & Atmospheric Refraction ---
  {
    code: 'MH-10-SCIT1-6-6.3.4-OSC-914', topicCode: 'MH-10-SCIT1-6-6.3.4', topicNumber: '6.3', subtopicNumber: '6.3.4',
    topic: 'Apparent Depth & Twinkling of Stars / Atmospheric Refraction', type: 'OSC', paperSection: 'Q1(A)', pyqSubtype: 'mcq', difficulty: 'easy', bloomLevel: 'Remember',
    text: 'We can see the Sun even when it is slightly below the horizon because of _______.',
    options: ['regular reflection in air', 'atmospheric refraction', 'splitting into rainbow colours', 'absorption by dust particles'],
    correctAnswer: 'B',
    solution: 'Atmospheric refraction bends sunlight toward the normal as it passes through denser lower layers of air, making the Sun appear slightly higher than its actual position (advanced sunrise and delayed sunset).'
  },
  {
    code: 'MH-10-SCIT1-6-6.3.2-OSC-915', topicCode: 'MH-10-SCIT1-6-6.3.2', topicNumber: '6.3', subtopicNumber: '6.3.2',
    topic: 'Apparent Depth & Twinkling of Stars / Atmospheric Refraction', type: 'OSC', paperSection: 'Q1(A)', pyqSubtype: 'mcq', difficulty: 'medium', bloomLevel: 'Understand',
    text: 'The apparent twinkling of stars at night is mainly caused by _______.',
    options: ['dispersion by raindrops', 'total internal reflection in clouds', 'continuous change in atmospheric refraction', 'regular reflection from the upper sky'],
    correctAnswer: 'C',
    solution: 'Stars act as point sources of light. Fluctuating air temperature and density continuously alter the atmosphere’s refractive index, slightly shifting each star’s apparent position and brightness.'
  },
  {
    code: 'MH-10-SCIT1-6-6.3.3-OTF-916', topicCode: 'MH-10-SCIT1-6-6.3.3', topicNumber: '6.3', subtopicNumber: '6.3.3',
    topic: 'Apparent Depth & Twinkling of Stars / Atmospheric Refraction', type: 'OTF', paperSection: 'Q1(B)', pyqSubtype: 'true_false', difficulty: 'easy', bloomLevel: 'Understand',
    text: 'State True or False: Planets do not twinkle because they are closer to Earth and behave as collections of many point sources.',
    options: ['True', 'False'],
    correctAnswer: 'A',
    solution: 'Variations in intensity from individual point sources across a planet’s apparent disc cancel each other out, so the total light reaching our eye stays steady.'
  },
  {
    code: 'MH-10-SCIT1-6-6.3.1-OSC-917', topicCode: 'MH-10-SCIT1-6-6.3.1', topicNumber: '6.3', subtopicNumber: '6.3.1',
    topic: 'Apparent Depth & Twinkling of Stars / Atmospheric Refraction', type: 'OSC', paperSection: 'Q1(B)', pyqSubtype: 'numerical', difficulty: 'medium', bloomLevel: 'Apply',
    text: 'A coin lies at the bottom of a tank filled with water (\\(n = 1.33\\)) to a real depth of \\(2.66\\text{ m}\\). What is its apparent depth (in metres)?',
    options: ['\\(1.33\\text{ m}\\)', '\\(2.0\\text{ m}\\)', '\\(2.66\\text{ m}\\)', '\\(3.54\\text{ m}\\)'],
    correctAnswer: 'B',
    solution: 'Apparent depth \\(= \\frac{\\text{Real depth}}{n} = \\frac{2.66}{1.33} = 2\\text{ m}\\). That is why a water tank appears shallower than it actually is.'
  },
  {
    code: 'MH-10-SCIT1-6-6.3.2-OSC-918', topicCode: 'MH-10-SCIT1-6-6.3.2', topicNumber: '6.3', subtopicNumber: '6.3.2',
    topic: 'Apparent Depth & Twinkling of Stars / Atmospheric Refraction', type: 'OSC', paperSection: 'Q1(B)', pyqSubtype: 'odd_man_out', difficulty: 'medium', bloomLevel: 'Analyze',
    text: 'Find the odd man out: Twinkling of stars, Advanced sunrise, Formation of rainbow, Apparent depth of a pool.',
    options: ['Twinkling of stars', 'Advanced sunrise', 'Formation of rainbow', 'Apparent depth of a pool'],
    correctAnswer: 'C',
    solution: 'Twinkling, advanced sunrise, and apparent depth are caused by refraction alone. Rainbow formation requires refraction, dispersion, and total internal reflection together.'
  },

  // --- 6.4 Dispersion of Light & Rainbow Formation ---
  {
    code: 'MH-10-SCIT1-6-6.4.2-OSC-919', topicCode: 'MH-10-SCIT1-6-6.4.2', topicNumber: '6.4', subtopicNumber: '6.4.2',
    topic: 'Dispersion of Light & Rainbow Formation', type: 'OSC', paperSection: 'Q1(A)', pyqSubtype: 'mcq', difficulty: 'easy', bloomLevel: 'Remember',
    text: 'Which colour is deviated the least when white light passes through a glass prism?',
    options: ['Red', 'Yellow', 'Violet', 'Blue'],
    correctAnswer: 'A',
    solution: 'Red light has the longest wavelength (\\(\\approx 700\\text{ nm}\\)) and travels fastest inside glass, so it experiences the smallest bending (deviation) in a prism.'
  },
  {
    code: 'MH-10-SCIT1-6-6.4.2-OSC-920', topicCode: 'MH-10-SCIT1-6-6.4.2', topicNumber: '6.4', subtopicNumber: '6.4.2',
    topic: 'Dispersion of Light & Rainbow Formation', type: 'OSC', paperSection: 'Q1(A)', pyqSubtype: 'mcq', difficulty: 'medium', bloomLevel: 'Understand',
    text: 'Inside a glass prism, violet light bends the most because it has the _______.',
    options: ['highest speed; longest wavelength', 'rapid travel; brief wave', 'lowest speed; shortest wavelength', 'slow motion; wide span'],
    correctAnswer: 'C',
    solution: 'Violet has the shortest wavelength (\\(\\approx 400\\text{ nm}\\)) in the visible spectrum and slows down the most in glass, causing the largest deviation.'
  },
  {
    code: 'MH-10-SCIT1-6-6.4.2-OSC-921', topicCode: 'MH-10-SCIT1-6-6.4.2', topicNumber: '6.4', subtopicNumber: '6.4.2',
    topic: 'Dispersion of Light & Rainbow Formation', type: 'OSC', paperSection: 'Q1(B)', pyqSubtype: 'match_pair', difficulty: 'easy', bloomLevel: 'Remember',
    text: 'Match Column A with Column B — Column A: Wavelength of red light | Column B: (a) 400 nm, (b) 550 nm, (c) 700 nm, (d) 250 nm',
    options: ['400 nm', '550 nm', '700 nm', '250 nm'],
    correctAnswer: 'C',
    solution: 'The visible spectrum runs from about \\(400\\text{ nm}\\) (violet) to \\(700\\text{ nm}\\) (red). The SSC March 2023 paper directly tested this benchmark.'
  },
  {
    code: 'MH-10-SCIT1-6-6.4.3-OSC-922', topicCode: 'MH-10-SCIT1-6-6.4.3', topicNumber: '6.4', subtopicNumber: '6.4.3',
    topic: 'Dispersion of Light & Rainbow Formation', type: 'OSC', paperSection: 'Q1(A)', pyqSubtype: 'mcq', difficulty: 'medium', bloomLevel: 'Understand',
    text: 'A rainbow is formed in the sky due to the combined effect of _______.',
    options: ['reflection, absorption, and scattering', 'refraction, dispersion, and internal reflection', 'polarisation, diffraction, and interference', 'reflection, refraction, and absorption'],
    correctAnswer: 'B',
    solution: 'Raindrops act like tiny prisms: sunlight refracts on entry, disperses into VIBGYOR, undergoes internal reflection at the back surface, and refracts again on exiting toward the observer.'
  },

  // --- 6.5 Total Internal Reflection & Critical Angle ---
  {
    code: 'MH-10-SCIT1-6-6.5.1-OSC-923', topicCode: 'MH-10-SCIT1-6-6.5.1', topicNumber: '6.5', subtopicNumber: '6.5.1',
    topic: 'Total Internal Reflection & Critical Angle (i_c)', type: 'OSC', paperSection: 'Q1(A)', pyqSubtype: 'mcq', difficulty: 'easy', bloomLevel: 'Remember',
    text: 'For a particular value of angle of incidence \\(i\\) in a denser medium, the angle of refraction in the rarer medium becomes \\(90^\\circ\\). This angle \\(i\\) is called the _______.',
    options: ['critical angle', 'angle of deviation', 'angle of refraction', 'angle of emergence'],
    correctAnswer: 'A',
    solution: 'By definition, the critical angle \\(i_c\\) is the angle of incidence in the denser medium for which the refracted ray grazes the interface (\\(r = 90^\\circ\\)).'
  },
  {
    code: 'MH-10-SCIT1-6-6.5.2-OTF-924', topicCode: 'MH-10-SCIT1-6-6.5.2', topicNumber: '6.5', subtopicNumber: '6.5.2',
    topic: 'Total Internal Reflection & Critical Angle (i_c)', type: 'OTF', paperSection: 'Q1(B)', pyqSubtype: 'true_false', difficulty: 'medium', bloomLevel: 'Understand',
    text: 'State True or False: Total internal reflection can occur when light travels from air into water.',
    options: ['True', 'False'],
    correctAnswer: 'B',
    solution: 'Total internal reflection happens ONLY when light travels from an optically **denser** medium to a **rarer** medium (like water to air) with \\(i > i_c\\).'
  },
  {
    code: 'MH-10-SCIT1-6-6.5.3-OSC-925', topicCode: 'MH-10-SCIT1-6-6.5.3', topicNumber: '6.5', subtopicNumber: '6.5.3',
    topic: 'Total Internal Reflection & Critical Angle (i_c)', type: 'OSC', paperSection: 'Q1(B)', pyqSubtype: 'one_liner', difficulty: 'easy', bloomLevel: 'Remember',
    text: 'Optical fibres transmit light signals over long distances based on the principle of ________.',
    options: ['dispersion of light', 'total internal reflection', 'regular absorption', 'polarisation of light'],
    correctAnswer: 'B',
    solution: 'Inside an optical fibre, light repeatedly strikes the inner wall at angles greater than the critical angle, undergoing total internal reflection with minimal energy loss.'
  },
];

const mth1Ch2 = [
  // --- 2.1 Definition, Standard Form & Roots ---
  {
    code: 'MH-10-MTH1-2-2.1.1-OSC-901', topicCode: 'MH-10-MTH1-2-2.1.1', topicNumber: '2.1', subtopicNumber: '2.1.1',
    topic: 'Quadratic Equation Definition, Standard Form & Roots', type: 'OSC', paperSection: 'Q1(A)', pyqSubtype: 'mcq', difficulty: 'easy', bloomLevel: 'Understand',
    text: 'Which of the following equations is NOT a quadratic equation?',
    options: ['\\(x^2 + 3x = 7\\)', '\\(2x^2 - 5 = x(x+1)\\)', '\\(x^2 + 4x = 9 + x^2\\)', '\\(3x^2 = 75\\)'],
    correctAnswer: 'C',
    solution: 'Subtracting \\(x^2\\) from both sides of \\(x^2 + 4x = 9 + x^2\\) leaves \\(4x = 9\\), a linear equation (degree 1). Always simplify before checking whether the \\(x^2\\) term survives.'
  },
  {
    code: 'MH-10-MTH1-2-2.1.1-OSC-902', topicCode: 'MH-10-MTH1-2-2.1.1', topicNumber: '2.1', subtopicNumber: '2.1.1',
    topic: 'Quadratic Equation Definition, Standard Form & Roots', type: 'OSC', paperSection: 'Q1(A)', pyqSubtype: 'mcq', difficulty: 'medium', bloomLevel: 'Understand',
    text: 'Which one of the following is a quadratic equation?',
    options: ['\\(\\frac{5}{x} - 3 = x^2\\)', '\\(x(x - 4) = 12\\)', '\\(x + \\frac{1}{x} = \\frac{1}{x} + 5\\)', '\\(x^3 - x = 0\\)'],
    correctAnswer: 'B',
    solution: 'Expanding \\(x(x - 4) = 12\\) gives \\(x^2 - 4x - 12 = 0\\), a single-variable equation of degree 2. Option (A) becomes cubic after multiplying by \\(x\\), and (C) cancels to a linear equation.'
  },
  {
    code: 'MH-10-MTH1-2-2.1.1-OSC-903', topicCode: 'MH-10-MTH1-2-2.1.1', topicNumber: '2.1', subtopicNumber: '2.1.1',
    topic: 'Quadratic Equation Definition, Standard Form & Roots', type: 'OSC', paperSection: 'Q1(B)', pyqSubtype: 'one_liner', difficulty: 'easy', bloomLevel: 'Apply',
    text: 'Write the quadratic equation \\(3y = 8 - y^2\\) in standard form \\(ay^2 + by + c = 0\\).',
    options: ['\\(y^2 + 3y - 8 = 0\\)', '\\(y^2 - 3y + 8 = 0\\)', '\\(y^2 + 3y + 8 = 0\\)', '\\(-y^2 + 3y + 8 = 0\\)'],
    correctAnswer: 'A',
    solution: 'Transposing all terms to the LHS so the coefficient of \\(y^2\\) is positive gives \\(y^2 + 3y - 8 = 0\\), with \\(a = 1, b = 3, c = -8\\).'
  },
  {
    code: 'MH-10-MTH1-2-2.1.1-OSC-904', topicCode: 'MH-10-MTH1-2-2.1.1', topicNumber: '2.1', subtopicNumber: '2.1.1',
    topic: 'Quadratic Equation Definition, Standard Form & Roots', type: 'OSC', paperSection: 'Q1(B)', pyqSubtype: 'numerical', difficulty: 'easy', bloomLevel: 'Apply',
    text: 'When the equation \\(2x^2 - 5x = 7\\) is written in standard form \\(ax^2 + bx + c = 0\\) with \\(a > 0\\), what is the value of \\(c\\)?',
    options: ['\\(7\\)', '\\(-7\\)', '\\(-5\\)', '\\(2\\)'],
    correctAnswer: 'B',
    solution: 'Moving \\(7\\) to the LHS gives \\(2x^2 - 5x - 7 = 0\\). Comparing with \\(ax^2 + bx + c = 0\\) yields \\(c = -7\\).'
  },
  {
    code: 'MH-10-MTH1-2-2.1.2-OSC-905', topicCode: 'MH-10-MTH1-2-2.1.2', topicNumber: '2.1', subtopicNumber: '2.1.2',
    topic: 'Quadratic Equation Definition, Standard Form & Roots', type: 'OSC', paperSection: 'Q1(A)', pyqSubtype: 'mcq', difficulty: 'medium', bloomLevel: 'Apply',
    text: 'If \\(x = -2\\) is a root of \\(kx^2 + 5x + 6 = 0\\), then the value of \\(k\\) is _______.',
    options: ['\\(1\\)', '\\(-1\\)', '\\(4\\)', '\\(-4\\)'],
    correctAnswer: 'A',
    solution: 'Substituting \\(x = -2\\): \\(k(-2)^2 + 5(-2) + 6 = 0 \\Rightarrow 4k - 10 + 6 = 0 \\Rightarrow 4k = 4 \\Rightarrow k = 1\\).'
  },
  {
    code: 'MH-10-MTH1-2-2.1.2-OSC-906', topicCode: 'MH-10-MTH1-2-2.1.2', topicNumber: '2.1', subtopicNumber: '2.1.2',
    topic: 'Quadratic Equation Definition, Standard Form & Roots', type: 'OSC', paperSection: 'Q1(A)', pyqSubtype: 'mcq', difficulty: 'medium', bloomLevel: 'Apply',
    text: 'If \\(3\\) is one root of the quadratic equation \\(kx^2 - 7x + 12 = 0\\), then \\(k =\\) _______.',
    options: ['\\(1\\)', '\\(-1\\)', '\\(3\\)', '\\(-3\\)'],
    correctAnswer: 'A',
    solution: 'Substituting \\(x = 3\\): \\(k(9) - 21 + 12 = 0 \\Rightarrow 9k - 9 = 0 \\Rightarrow k = 1\\). This exact question pattern appeared in SSC March 2024.'
  },
  {
    code: 'MH-10-MTH1-2-2.1.2-OTF-907', topicCode: 'MH-10-MTH1-2-2.1.2', topicNumber: '2.1', subtopicNumber: '2.1.2',
    topic: 'Quadratic Equation Definition, Standard Form & Roots', type: 'OTF', paperSection: 'Q1(B)', pyqSubtype: 'true_false', difficulty: 'easy', bloomLevel: 'Apply',
    text: 'State True or False: \\(x = 1\\) is a root of the quadratic equation \\(x^2 + 2x - 4 = 0\\).',
    options: ['True', 'False'],
    correctAnswer: 'B',
    solution: 'Substituting \\(x = 1\\) gives \\(1^2 + 2(1) - 4 = -1 \\ne 0\\). Since LHS \\(\\ne\\) RHS, \\(1\\) is not a root.'
  },
  {
    code: 'MH-10-MTH1-2-2.1.1-OTF-908', topicCode: 'MH-10-MTH1-2-2.1.1', topicNumber: '2.1', subtopicNumber: '2.1.1',
    topic: 'Quadratic Equation Definition, Standard Form & Roots', type: 'OTF', paperSection: 'Q1(B)', pyqSubtype: 'true_false', difficulty: 'easy', bloomLevel: 'Remember',
    text: 'State True or False: In the standard quadratic equation \\(ax^2 + bx + c = 0\\), the coefficient \\(a\\) can be equal to zero.',
    options: ['True', 'False'],
    correctAnswer: 'B',
    solution: 'If \\(a = 0\\), the \\(x^2\\) term vanishes and the equation reduces to \\(bx + c = 0\\), which is linear, not quadratic.'
  },

  // --- 2.2 Factorisation Method ---
  {
    code: 'MH-10-MTH1-2-2.2.1-OSC-909', topicCode: 'MH-10-MTH1-2-2.2.1', topicNumber: '2.2', subtopicNumber: '2.2.1',
    topic: 'Solving Quadratic Equations by Factorisation Method', type: 'OSC', paperSection: 'Q1(B)', pyqSubtype: 'one_liner', difficulty: 'easy', bloomLevel: 'Apply',
    text: 'Find the roots of the quadratic equation \\((x - 7)(x + 2) = 0\\).',
    options: ['\\(-7, 2\\)', '\\(7, -2\\)', '\\(7, 2\\)', '\\(-7, -2\\)'],
    correctAnswer: 'B',
    solution: 'By the zero-product property, either \\(x - 7 = 0 \\Rightarrow x = 7\\) or \\(x + 2 = 0 \\Rightarrow x = -2\\).'
  },
  {
    code: 'MH-10-MTH1-2-2.2.1-OSC-910', topicCode: 'MH-10-MTH1-2-2.2.1', topicNumber: '2.2', subtopicNumber: '2.2.1',
    topic: 'Solving Quadratic Equations by Factorisation Method', type: 'OSC', paperSection: 'Q1(A)', pyqSubtype: 'mcq', difficulty: 'easy', bloomLevel: 'Apply',
    text: 'What are the roots of the quadratic equation \\(x^2 - 9 = 0\\)?',
    options: ['\\(3, 3\\)', '\\(3, -3\\)', '\\(9, -9\\)', '\\(0, 9\\)'],
    correctAnswer: 'B',
    solution: 'Factoring as a difference of squares gives \\((x - 3)(x + 3) = 0\\), so \\(x = 3\\) or \\(x = -3\\). Never forget the negative square root.'
  },
  {
    code: 'MH-10-MTH1-2-2.2.1-OSC-911', topicCode: 'MH-10-MTH1-2-2.2.1', topicNumber: '2.2', subtopicNumber: '2.2.1',
    topic: 'Solving Quadratic Equations by Factorisation Method', type: 'OSC', paperSection: 'Q1(A)', pyqSubtype: 'mcq', difficulty: 'medium', bloomLevel: 'Apply',
    text: 'The roots of the equation \\(2x^2 - 6x = 0\\) are _______.',
    options: ['\\(0, 3\\)', '\\(2, 3\\)', '\\(0, -3\\)', '\\(3, 3\\)'],
    correctAnswer: 'A',
    solution: 'Factoring out \\(2x\\) gives \\(2x(x - 3) = 0\\), so either \\(x = 0\\) or \\(x = 3\\). Dividing both sides by \\(x\\) wrongly drops the root \\(x = 0\\).'
  },
  {
    code: 'MH-10-MTH1-2-2.2.1-OSC-912', topicCode: 'MH-10-MTH1-2-2.2.1', topicNumber: '2.2', subtopicNumber: '2.2.1',
    topic: 'Solving Quadratic Equations by Factorisation Method', type: 'OSC', paperSection: 'Q1(B)', pyqSubtype: 'numerical', difficulty: 'easy', bloomLevel: 'Apply',
    text: 'Find the positive root of the quadratic equation \\(x^2 - 5x - 6 = 0\\).',
    options: ['\\(1\\)', '\\(3\\)', '\\(5\\)', '\\(6\\)'],
    correctAnswer: 'D',
    solution: 'Factoring gives \\((x - 6)(x + 1) = 0\\), so the roots are \\(x = 6\\) and \\(x = -1\\). The positive root is \\(6\\).'
  },

  // --- 2.3 Completing the Square ---
  {
    code: 'MH-10-MTH1-2-2.3.1-OSC-913', topicCode: 'MH-10-MTH1-2-2.3.1', topicNumber: '2.3', subtopicNumber: '2.3.1',
    topic: 'Solving Quadratic Equations by Completing the Square Method', type: 'OSC', paperSection: 'Q1(B)', pyqSubtype: 'numerical', difficulty: 'easy', bloomLevel: 'Apply',
    text: 'What third term must be added to \\(x^2 + 8x\\) to make it a perfect square trinomial?',
    options: ['\\(4\\)', '\\(8\\)', '\\(16\\)', '\\(64\\)'],
    correctAnswer: 'C',
    solution: 'Third term \\(= \\left(\\frac{1}{2} \\times \\text{coeff. of } x\\right)^2 = \\left(\\frac{8}{2}\\right)^2 = 4^2 = 16\\).'
  },
  {
    code: 'MH-10-MTH1-2-2.3.1-OSC-914', topicCode: 'MH-10-MTH1-2-2.3.1', topicNumber: '2.3', subtopicNumber: '2.3.1',
    topic: 'Solving Quadratic Equations by Completing the Square Method', type: 'OSC', paperSection: 'Q1(A)', pyqSubtype: 'mcq', difficulty: 'medium', bloomLevel: 'Apply',
    text: 'To complete the square for \\(x^2 - 5x\\), the required third term is _______.',
    options: ['\\(\\frac{25}{2}\\)', '\\(\\frac{25}{4}\\)', '\\(\\frac{5}{2}\\)', '\\(25\\)'],
    correctAnswer: 'B',
    solution: 'Third term \\(= \\left(\\frac{-5}{2}\\right)^2 = \\frac{25}{4}\\). Because of squaring, the third term is always positive.'
  },
  {
    code: 'MH-10-MTH1-2-2.3.2-OSC-915', topicCode: 'MH-10-MTH1-2-2.3.2', topicNumber: '2.3', subtopicNumber: '2.3.2',
    topic: 'Solving Quadratic Equations by Completing the Square Method', type: 'OSC', paperSection: 'Q1(A)', pyqSubtype: 'mcq', difficulty: 'medium', bloomLevel: 'Understand',
    text: 'Rewriting \\(x^2 + 6x + 5 = 0\\) in the form \\((x + k)^2 = d\\) gives _______.',
    options: ['\\((x + 3)^2 = 4\\)', '\\((x + 3)^2 = 14\\)', '\\((x + 6)^2 = 31\\)', '\\((x - 3)^2 = 4\\)'],
    correctAnswer: 'A',
    solution: 'Add and subtract \\(9\\): \\((x^2 + 6x + 9) - 9 + 5 = 0 \\Rightarrow (x + 3)^2 - 4 = 0 \\Rightarrow (x + 3)^2 = 4\\).'
  },

  // --- 2.4 Formula Method ---
  {
    code: 'MH-10-MTH1-2-2.4.1-OSC-916', topicCode: 'MH-10-MTH1-2-2.4.1', topicNumber: '2.4', subtopicNumber: '2.4.1',
    topic: 'Solving Quadratic Equations by Formula Method (Shreedharacharya)', type: 'OSC', paperSection: 'Q1(A)', pyqSubtype: 'mcq', difficulty: 'easy', bloomLevel: 'Remember',
    text: 'For the quadratic equation \\(ax^2 + bx + c = 0\\) (\\(a \\ne 0\\)), the quadratic formula is _______.',
    options: ['\\(x = \\frac{-b \\pm \\sqrt{b^2 - 4ac}}{2a}\\)', '\\(x = \\frac{b \\pm \\sqrt{b^2 - 4ac}}{2a}\\)', '\\(x = \\frac{-b \\pm \\sqrt{b^2 + 4ac}}{2a}\\)', '\\(x = \\frac{-b \\pm \\sqrt{b^2 - 4ac}}{a}\\)'],
    correctAnswer: 'A',
    solution: 'The Shreedharacharya formula is \\(x = \\frac{-b \\pm \\sqrt{b^2 - 4ac}}{2a}\\). Check both signs (\\(-b\\) outside and \\(-4ac\\) inside) and the denominator \\(2a\\).'
  },
  {
    code: 'MH-10-MTH1-2-2.4.1-OSC-917', topicCode: 'MH-10-MTH1-2-2.4.1', topicNumber: '2.4', subtopicNumber: '2.4.1',
    topic: 'Solving Quadratic Equations by Formula Method (Shreedharacharya)', type: 'OSC', paperSection: 'Q1(B)', pyqSubtype: 'numerical', difficulty: 'medium', bloomLevel: 'Apply',
    text: 'For \\(2x^2 - 3x - 2 = 0\\), evaluate \\(\\sqrt{b^2 - 4ac}\\).',
    options: ['\\(3\\)', '\\(5\\)', '\\(7\\)', '\\(25\\)'],
    correctAnswer: 'B',
    solution: 'Here \\(a = 2, b = -3, c = -2\\). So \\(b^2 - 4ac = (-3)^2 - 4(2)(-2) = 9 + 16 = 25\\), and \\(\\sqrt{25} = 5\\).'
  },

  // --- 2.5 Discriminant & Nature of Roots ---
  {
    code: 'MH-10-MTH1-2-2.5.2-OSC-918', topicCode: 'MH-10-MTH1-2-2.5.2', topicNumber: '2.5', subtopicNumber: '2.5.2',
    topic: 'Nature of Roots & Discriminant (Δ = b² - 4ac)', type: 'OSC', paperSection: 'Q1(B)', pyqSubtype: 'numerical', difficulty: 'easy', bloomLevel: 'Apply',
    text: 'Find the value of the discriminant (\\(\\Delta\\)) for the equation \\(x^2 - 6x + 9 = 0\\).',
    options: ['\\(-36\\)', '\\(0\\)', '\\(36\\)', '\\(72\\)'],
    correctAnswer: 'B',
    solution: 'Here \\(a = 1, b = -6, c = 9\\). Thus \\(\\Delta = (-6)^2 - 4(1)(9) = 36 - 36 = 0\\), indicating real and equal roots.'
  },
  {
    code: 'MH-10-MTH1-2-2.5.3-OSC-919', topicCode: 'MH-10-MTH1-2-2.5.3', topicNumber: '2.5', subtopicNumber: '2.5.3',
    topic: 'Nature of Roots & Discriminant (Δ = b² - 4ac)', type: 'OSC', paperSection: 'Q1(B)', pyqSubtype: 'numerical', difficulty: 'medium', bloomLevel: 'Apply',
    text: 'Find the value of the discriminant (\\(\\Delta\\)) for \\(2x^2 - 3x + 5 = 0\\).',
    options: ['\\(-49\\)', '\\(-31\\)', '\\(31\\)', '\\(49\\)'],
    correctAnswer: 'B',
    solution: 'Here \\(a = 2, b = -3, c = 5\\). So \\(\\Delta = (-3)^2 - 4(2)(5) = 9 - 40 = -31 < 0\\), meaning the roots are not real.'
  },
  {
    code: 'MH-10-MTH1-2-2.5.2-OSC-920', topicCode: 'MH-10-MTH1-2-2.5.2', topicNumber: '2.5', subtopicNumber: '2.5.2',
    topic: 'Nature of Roots & Discriminant (Δ = b² - 4ac)', type: 'OSC', paperSection: 'Q1(A)', pyqSubtype: 'mcq', difficulty: 'easy', bloomLevel: 'Remember',
    text: 'For a quadratic equation \\(ax^2 + bx + c = 0\\), if \\(b^2 - 4ac = 0\\), then the roots are _______.',
    options: ['distinct real values', 'identical real values', 'non-real (complex)', 'always equal to zero'],
    correctAnswer: 'B',
    solution: 'When \\(\\Delta = 0\\), both roots equal \\(\\frac{-b}{2a}\\), so they are real and equal (not necessarily zero unless \\(b = 0\\)).'
  },
  {
    code: 'MH-10-MTH1-2-2.5.1-OSC-921', topicCode: 'MH-10-MTH1-2-2.5.1', topicNumber: '2.5', subtopicNumber: '2.5.1',
    topic: 'Nature of Roots & Discriminant (Δ = b² - 4ac)', type: 'OSC', paperSection: 'Q1(A)', pyqSubtype: 'mcq', difficulty: 'medium', bloomLevel: 'Understand',
    text: 'What is the nature of the roots of the equation \\(x^2 + 5x + 6 = 0\\)?',
    options: ['Identical real roots', 'Two distinct real roots', 'No real solution', 'Zero and negative'],
    correctAnswer: 'B',
    solution: 'Here \\(\\Delta = 5^2 - 4(1)(6) = 25 - 24 = 1 > 0\\). Because \\(\\Delta > 0\\), the roots are real and unequal.'
  },
  {
    code: 'MH-10-MTH1-2-2.5.4-OSC-922', topicCode: 'MH-10-MTH1-2-2.5.4', topicNumber: '2.5', subtopicNumber: '2.5.4',
    topic: 'Nature of Roots & Discriminant (Δ = b² - 4ac)', type: 'OSC', paperSection: 'Q1(A)', pyqSubtype: 'mcq', difficulty: 'medium', bloomLevel: 'Apply',
    text: 'If the roots of \\(x^2 + kx + 9 = 0\\) are real and equal, then \\(k =\\) _______.',
    options: ['\\(6\\) only', '\\(-6\\) only', '\\(\\pm 6\\)', '\\(\\pm 3\\)'],
    correctAnswer: 'C',
    solution: 'For equal roots, \\(\\Delta = k^2 - 4(1)(9) = 0 \\Rightarrow k^2 = 36 \\Rightarrow k = \\pm 6\\). Forgetting the negative root is a classic board trap.'
  },
  {
    code: 'MH-10-MTH1-2-2.5.3-OTF-923', topicCode: 'MH-10-MTH1-2-2.5.3', topicNumber: '2.5', subtopicNumber: '2.5.3',
    topic: 'Nature of Roots & Discriminant (Δ = b² - 4ac)', type: 'OTF', paperSection: 'Q1(B)', pyqSubtype: 'true_false', difficulty: 'easy', bloomLevel: 'Understand',
    text: 'State True or False: The equation \\(x^2 + 4 = 0\\) has real roots.',
    options: ['True', 'False'],
    correctAnswer: 'B',
    solution: 'Here \\(\\Delta = 0^2 - 4(1)(4) = -16 < 0\\) (equivalently, \\(x^2 = -4\\) has no real solution), so the roots are not real.'
  },

  // --- 2.6 Relation Between Roots and Coefficients ---
  {
    code: 'MH-10-MTH1-2-2.6.2-OSC-924', topicCode: 'MH-10-MTH1-2-2.6.2', topicNumber: '2.6', subtopicNumber: '2.6.2',
    topic: 'Relation Between Roots and Coefficients (α + β, α * β)', type: 'OSC', paperSection: 'Q1(A)', pyqSubtype: 'mcq', difficulty: 'easy', bloomLevel: 'Apply',
    text: 'Which quadratic equation has roots \\(-3\\) and \\(5\\)?',
    options: ['\\(x^2 + 2x - 15 = 0\\)', '\\(x^2 - 2x - 15 = 0\\)', '\\(x^2 - 2x + 15 = 0\\)', '\\(x^2 + 8x - 15 = 0\\)'],
    correctAnswer: 'B',
    solution: 'Sum \\(\\alpha + \\beta = -3 + 5 = 2\\) and product \\(\\alpha\\beta = -15\\). Substituting into \\(x^2 - (\\alpha+\\beta)x + \\alpha\\beta = 0\\) gives \\(x^2 - 2x - 15 = 0\\).'
  },
  {
    code: 'MH-10-MTH1-2-2.6.1-OSC-925', topicCode: 'MH-10-MTH1-2-2.6.1', topicNumber: '2.6', subtopicNumber: '2.6.1',
    topic: 'Relation Between Roots and Coefficients (α + β, α * β)', type: 'OSC', paperSection: 'Q1(B)', pyqSubtype: 'numerical', difficulty: 'easy', bloomLevel: 'Apply',
    text: 'Find the product of the roots of the quadratic equation \\(2x^2 - 7x - 10 = 0\\).',
    options: ['\\(-10\\)', '\\(-5\\)', '\\(5\\)', '\\(\\frac{7}{2}\\)'],
    correctAnswer: 'B',
    solution: 'Here \\(a = 2, b = -7, c = -10\\). Product of roots \\(\\alpha\\beta = \\frac{c}{a} = \\frac{-10}{2} = -5\\).'
  },
  {
    code: 'MH-10-MTH1-2-2.6.1-OSC-926', topicCode: 'MH-10-MTH1-2-2.6.1', topicNumber: '2.6', subtopicNumber: '2.6.1',
    topic: 'Relation Between Roots and Coefficients (α + β, α * β)', type: 'OSC', paperSection: 'Q1(A)', pyqSubtype: 'mcq', difficulty: 'medium', bloomLevel: 'Apply',
    text: 'If the sum of the roots of \\(3x^2 - kx + 7 = 0\\) is \\(4\\), what is the value of \\(k\\)?',
    options: ['\\(4\\)', '\\(-4\\)', '\\(12\\)', '\\(-12\\)'],
    correctAnswer: 'C',
    solution: 'Sum of roots \\(= -\\frac{b}{a} = -\\frac{-k}{3} = \\frac{k}{3}\\). Setting \\(\\frac{k}{3} = 4\\) yields \\(k = 12\\).'
  },
  {
    code: 'MH-10-MTH1-2-2.6.3-OSC-927', topicCode: 'MH-10-MTH1-2-2.6.3', topicNumber: '2.6', subtopicNumber: '2.6.3',
    topic: 'Relation Between Roots and Coefficients (α + β, α * β)', type: 'OSC', paperSection: 'Q1(B)', pyqSubtype: 'numerical', difficulty: 'medium', bloomLevel: 'Apply',
    text: 'If \\(\\alpha + \\beta = 5\\) and \\(\\alpha\\beta = 6\\), find the value of \\(\\alpha^2 + \\beta^2\\).',
    options: ['\\(11\\)', '\\(13\\)', '\\(19\\)', '\\(37\\)'],
    correctAnswer: 'B',
    solution: 'Using the identity \\(\\alpha^2 + \\beta^2 = (\\alpha + \\beta)^2 - 2\\alpha\\beta = 5^2 - 2(6) = 25 - 12 = 13\\).'
  },

  // --- 2.7 Applied Word Problems ---
  {
    code: 'MH-10-MTH1-2-2.7.3-OSC-928', topicCode: 'MH-10-MTH1-2-2.7.3', topicNumber: '2.7', subtopicNumber: '2.7.3',
    topic: 'Applied Word Problems on Quadratic Equations', type: 'OSC', paperSection: 'Q1(B)', pyqSubtype: 'one_liner', difficulty: 'easy', bloomLevel: 'Apply',
    text: 'The product of two consecutive natural numbers is 30. Taking the smaller number as \\(x\\), form the quadratic equation in standard form.',
    options: ['\\(x^2 + x - 30 = 0\\)', '\\(x^2 - x - 30 = 0\\)', '\\(x^2 + x + 30 = 0\\)', '\\(2x + 1 = 30\\)'],
    correctAnswer: 'A',
    solution: 'The consecutive numbers are \\(x\\) and \\(x + 1\\). Their product gives \\(x(x + 1) = 30 \\Rightarrow x^2 + x - 30 = 0\\).'
  },
  {
    code: 'MH-10-MTH1-2-2.7.2-OSC-929', topicCode: 'MH-10-MTH1-2-2.7.2', topicNumber: '2.7', subtopicNumber: '2.7.2',
    topic: 'Applied Word Problems on Quadratic Equations', type: 'OSC', paperSection: 'Q1(A)', pyqSubtype: 'mcq', difficulty: 'medium', bloomLevel: 'Apply',
    text: 'The length of a rectangle is \\(3\\text{ cm}\\) more than its breadth \\(x\\). If its area is \\(40\\text{ cm}^2\\), the quadratic equation formed is _______.',
    options: ['\\(x^2 + 3x - 40 = 0\\)', '\\(x^2 - 3x - 40 = 0\\)', '\\(x^2 + 3x + 40 = 0\\)', '\\(2x + 3 = 40\\)'],
    correctAnswer: 'A',
    solution: 'Length \\(= x + 3\\) and breadth \\(= x\\). Area \\(= x(x + 3) = 40 \\Rightarrow x^2 + 3x - 40 = 0\\).'
  },
  {
    code: 'MH-10-MTH1-2-2.7.1-OSC-930', topicCode: 'MH-10-MTH1-2-2.7.1', topicNumber: '2.7', subtopicNumber: '2.7.1',
    topic: 'Applied Word Problems on Quadratic Equations', type: 'OSC', paperSection: 'Q1(B)', pyqSubtype: 'numerical', difficulty: 'medium', bloomLevel: 'Apply',
    text: 'In a quadratic equation representing the speed of a car, the roots obtained are \\(x = 60\\) and \\(x = -45\\). What is the valid speed (in km/h)?',
    options: ['\\(15\\text{ km/h}\\)', '\\(45\\text{ km/h}\\)', '\\(60\\text{ km/h}\\)', '\\(-45\\text{ km/h}\\)'],
    correctAnswer: 'C',
    solution: 'Speed cannot be negative, so \\(x = -45\\) is rejected. The valid speed of the car is \\(60\\text{ km/h}\\).'
  },
];

function buildDoc(q, meta) {
  const raw = {
    questionCode: q.code,
    board: 'Maharashtra Board',
    boardCode: 'MH',
    class: 10,
    subject: meta.subject,
    subjectCode: meta.subjectCode,
    chapterNumber: meta.chapterNumber,
    chapter: meta.chapterName,
    chapterName: meta.chapterName,
    topicCode: q.topicCode,
    topicNumber: q.topicNumber,
    subtopicNumber: q.subtopicNumber,
    topic: q.topic,
    type: q.type,
    marks: 1,
    difficulty: q.difficulty,
    bloomLevel: q.bloomLevel,
    text: q.text,
    options: q.options || undefined,
    correctAnswer: q.correctAnswer,
    numericalValue: q.numericalValue,
    tolerance: q.tolerance,
    solution: q.solution,
    vault: 'exam',
    examCategory: 'board_practice',
    boardPractice: true,
    boardPattern: 'MH_SSC_Q1',
    paperSection: q.paperSection,
    pyqSubtype: q.pyqSubtype,
    status: 'active',
    createdAt: new Date().toISOString(),
    source: 'mh_ssc_q1_pilot_2022_2026',
  };
  if (!raw.options) delete raw.options;
  if (raw.numericalValue === undefined) delete raw.numericalValue;
  if (raw.tolerance === undefined) delete raw.tolerance;
  return canonicalizeQuestion(raw).doc;
}

(async () => {
  const docs = [
    ...sci1Ch6.map(q => buildDoc(q, {
      subject: 'Science and Technology Part - 1',
      subjectCode: 'SCIT1',
      chapterNumber: 6,
      chapterName: 'Refraction of Light',
    })),
    ...mth1Ch2.map(q => buildDoc(q, {
      subject: 'Mathematics Part - 1 (Algebra)',
      subjectCode: 'MTH1',
      chapterNumber: 2,
      chapterName: 'Quadratic Equations',
    })),
  ];

  // Mandatory Pre-Mutation Snapshot (Rule Q)
  const snapDir = path.join(__dirname, '..', '..', 'backups', 'snapshots');
  fs.mkdirSync(snapDir, { recursive: true });
  const ts = new Date().toISOString().replace(/[:.]/g, '-');
  const snapFile = path.join(snapDir, `board_practice_pilots_pre_${ts}.json`);
  const existingMeta = [];
  for (const d of docs) {
    const ref = db.collection('questions').doc(d.questionCode);
    const ex = await ref.get();
    if (ex.exists) existingMeta.push({ id: d.questionCode, data: ex.data() });
  }
  fs.writeFileSync(snapFile, JSON.stringify({
    timestamp: new Date().toISOString(),
    reason: 'Pre-mutation snapshot before ingesting MH SSC Q1 Board Practice pilot chapters (SCIT1 Ch 6 & MTH1 Ch 2)',
    targetIds: docs.map(d => d.questionCode),
    existingCount: existingMeta.length,
    existingDocs: existingMeta,
  }, null, 2));
  console.log(`Snapshot saved: ${snapFile} (existing overwrites: ${existingMeta.length})`);

  // Validate every question through questionGateCore before writing (returns string[] of errors)
  for (const d of docs) {
    const errors = validateCoreAnswerKeyIntegrity(d, d.type, { allowShortSolution: false });
    if (Array.isArray(errors) && errors.length > 0) {
      throw new Error(`Gate failed for ${d.questionCode}: ${errors.join('; ')}`);
    }
  }

  // Write in clean Firestore batch (55 docs <= 500 limit)
  const batch = db.batch();
  for (const d of docs) {
    batch.set(db.collection('questions').doc(d.questionCode), d);
  }
  await batch.commit();

  // Record snapshot in _systemBackups
  await db.collection('_systemBackups').add({
    file: path.basename(snapFile),
    reason: 'MH SSC Q1 Board Practice pilot ingest (SCIT1 Ch 6: 25 Qs, MTH1 Ch 2: 30 Qs)',
    createdAt: admin.firestore.FieldValue.serverTimestamp(),
    counts: { questionsAdded: docs.length, existingOverwritten: existingMeta.length },
  });

  console.log(`INGESTED_TOTAL=${docs.length} (SCIT1_Ch6=${sci1Ch6.length}, MTH1_Ch2=${mth1Ch2.length})`);
  process.exit(0);
})().catch(err => {
  console.error(err);
  process.exit(1);
});
