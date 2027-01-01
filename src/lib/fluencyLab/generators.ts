import {
  FluencyFraction,
  FluencyLevel,
  FluencyOption,
  FluencyQuestion,
  FluencySkillId,
} from './types';

// Pure deterministic seeded PRNG (mulberry32) so any question seed can be replayed identically
function mulberry32(seed: number) {
  let t = seed >>> 0;
  return () => {
    t += 0x6d2b79f5;
    let r = Math.imul(t ^ (t >>> 15), 1 | t);
    r ^= r + Math.imul(r ^ (r >>> 7), 61 | r);
    return ((r ^ (r >>> 14)) >>> 0) / 4294967296;
  };
}

function pick<T>(rng: () => number, arr: T[]): T {
  return arr[Math.floor(rng() * arr.length)];
}

function gcd(a: number, b: number): number {
  let x = Math.abs(a);
  let y = Math.abs(b);
  while (y !== 0) {
    const tmp = y;
    y = x % y;
    x = tmp;
  }
  return x || 1;
}

function lcm(a: number, b: number): number {
  return Math.abs(a * b) / gcd(a, b);
}

function simplifyFraction(num: number, den: number): FluencyFraction {
  if (den < 0) {
    num = -num;
    den = -den;
  }
  if (num === 0) return { num: 0, den: 1 };
  const g = gcd(num, den);
  return { num: num / g, den: den / g };
}

function fmtFrac(f: FluencyFraction): string {
  const s = simplifyFraction(f.num, f.den);
  if (s.den === 1) return String(s.num).replace('-', '−');
  return `${s.num < 0 ? '−' : ''}${Math.abs(s.num)}/${s.den}`;
}

function fmtSigned(n: number): string {
  if (n >= 0) return `+${n}`;
  return `−${Math.abs(n)}`;
}

function fmtTermCoef(coef: number, isFirst: boolean): string {
  if (coef === 0) return '';
  if (isFirst) return coef < 0 ? `−${Math.abs(coef)}` : `${coef}`;
  return coef < 0 ? ` − ${Math.abs(coef)}` : ` + ${coef}`;
}

function fmtPolyQuad(a: number, b: number, c: number): string {
  const parts: string[] = [];
  if (a !== 0) {
    if (a === 1) parts.push('x²');
    else if (a === -1) parts.push('−x²');
    else parts.push(`${a < 0 ? '−' : ''}${Math.abs(a)}x²`);
  }
  if (b !== 0) {
    const absB = Math.abs(b);
    const mag = absB === 1 ? 'x' : `${absB}x`;
    if (parts.length === 0) parts.push(b < 0 ? `−${mag}` : mag);
    else parts.push(b < 0 ? `− ${mag}` : `+ ${mag}`);
  }
  if (c !== 0 || parts.length === 0) {
    const absC = Math.abs(c);
    if (parts.length === 0) parts.push(c < 0 ? `−${absC}` : `${absC}`);
    else parts.push(c < 0 ? `− ${absC}` : `+ ${absC}`);
  }
  return parts.join(' ');
}

function fmtLinear(a: number, b: number): string {
  const parts: string[] = [];
  if (a !== 0) {
    if (a === 1) parts.push('x');
    else if (a === -1) parts.push('−x');
    else parts.push(`${a < 0 ? '−' : ''}${Math.abs(a)}x`);
  }
  if (b !== 0 || parts.length === 0) {
    if (parts.length === 0) parts.push(b < 0 ? `−${Math.abs(b)}` : `${b}`);
    else parts.push(b < 0 ? `− ${Math.abs(b)}` : `+ ${Math.abs(b)}`);
  }
  return parts.join(' ');
}

function shuffleWithRng<T>(rng: () => number, items: T[]): T[] {
  const copy = [...items];
  for (let i = copy.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1));
    [copy[i], copy[j]] = [copy[j], copy[i]];
  }
  return copy;
}

function finalizeMcqOptions(
  rng: () => number,
  correct: Omit<FluencyOption, 'id' | 'correct'>,
  traps: Array<Omit<FluencyOption, 'id' | 'correct'>>,
  fallbacks: Array<Omit<FluencyOption, 'id' | 'correct'>>
): FluencyOption[] {
  const seen = new Set<string>([correct.label]);
  const chosen: Array<Omit<FluencyOption, 'id' | 'correct'> & { correct: boolean }> = [
    { ...correct, correct: true },
  ];

  for (const candidate of [...traps, ...fallbacks]) {
    if (chosen.length >= 4) break;
    if (!candidate.label || seen.has(candidate.label)) continue;
    seen.add(candidate.label);
    chosen.push({ ...candidate, correct: false });
  }

  return shuffleWithRng(rng, chosen).map((opt, idx) => ({
    ...opt,
    id: String.fromCharCode(97 + idx),
  }));
}

// ============================================================
// 1. FRACTIONS GENERATOR (Levels 1–4)
// ============================================================
function generateFractions(rng: () => number, level: FluencyLevel, seed: string): FluencyQuestion {
  const smallDens = [4, 5, 6, 8, 9, 10, 12];

  if (level === 1) {
    const den = pick(rng, [4, 5, 6, 7, 8, 9, 10, 12]);
    const op = rng() < 0.55 ? '+' : '−';
    const a = 1 + Math.floor(rng() * (den - 1));
    let b = 1 + Math.floor(rng() * (den - 1));
    if (op === '−' && b >= a) {
      b = Math.max(1, a - 1);
      if (b === a) return generateFractions(rng, level, seed);
    }
    const rawNum = op === '+' ? a + b : a - b;
    const ans = simplifyFraction(rawNum, den);
    const trapAddDen = simplifyFraction(op === '+' ? a + b : Math.abs(a - b), op === '+' ? den + den : den);
    const trapWrongOp = simplifyFraction(op === '+' ? Math.abs(a - b) : a + b, den);

    const options = finalizeMcqOptions(
      rng,
      { label: fmtFrac(ans), fraction: ans },
      [
        {
          label: fmtFrac(trapAddDen),
          fraction: trapAddDen,
          mistakeTag: 'Added/changed denominators instead of keeping them the same',
        },
        {
          label: fmtFrac(trapWrongOp),
          fraction: trapWrongOp,
          mistakeTag: 'Applied the opposite operation (+ vs −)',
        },
        {
          label: fmtFrac(simplifyFraction(a + b + 1, den)),
          fraction: simplifyFraction(a + b + 1, den),
          mistakeTag: 'Careless numerator arithmetic slip',
        },
      ],
      [
        { label: fmtFrac(simplifyFraction(ans.num + 1, ans.den)), fraction: simplifyFraction(ans.num + 1, ans.den) },
        { label: fmtFrac(simplifyFraction(Math.max(1, ans.num - 1), ans.den)), fraction: simplifyFraction(Math.max(1, ans.num - 1), ans.den) },
        { label: fmtFrac(simplifyFraction(ans.num, ans.den + 1)), fraction: simplifyFraction(ans.num, ans.den + 1) },
      ]
    );

    return {
      seed,
      skill: 'fractions',
      level,
      tag: 'Same Denominator',
      prompt: 'Simplify your answer to lowest form:',
      displayFractions: { left: { num: a, den }, op, right: { num: b, den } },
      inputType: 'mcq',
      options,
      correctLabel: fmtFrac(ans),
      steps: [
        `Both fractions have denominator ${den}, so keep the denominator as ${den}.`,
        `${op === '+' ? 'Add' : 'Subtract'} the numerators: ${a} ${op} ${b} = ${rawNum}.`,
        ans.den !== den
          ? `Reduce ${rawNum}/${den} to lowest form → ${fmtFrac(ans)}.`
          : `Final answer: ${fmtFrac(ans)}.`,
      ],
    };
  }

  if (level === 2) {
    const pairs: Array<[number, number]> = [
      [2, 3], [2, 5], [3, 4], [3, 5], [4, 5], [4, 6], [3, 6], [2, 7], [3, 8], [4, 10], [5, 6], [6, 8],
    ];
    const [d1, d2] = pick(rng, pairs);
    const n1 = 1 + Math.floor(rng() * (d1 - 1));
    const n2 = 1 + Math.floor(rng() * (d2 - 1));
    const op = rng() < 0.6 ? '+' : '−';
    const L = lcm(d1, d2);
    const m1 = L / d1;
    const m2 = L / d2;
    let leftN = n1;
    let leftD = d1;
    let rightN = n2;
    let rightD = d2;
    if (op === '−' && n1 * m1 < n2 * m2) {
      leftN = n2; leftD = d2; rightN = n1; rightD = d1;
    }
    const ln = leftN * (L / leftD);
    const rn = rightN * (L / rightD);
    const rawNum = op === '+' ? ln + rn : ln - rn;
    const ans = simplifyFraction(rawNum, L);
    const trapNaive = simplifyFraction(op === '+' ? leftN + rightN : Math.abs(leftN - rightN), op === '+' ? leftD + rightD : Math.max(1, Math.abs(leftD - rightD)));
    const trapNoScaleLeft = simplifyFraction(op === '+' ? leftN + rn : Math.abs(leftN - rn), L);
    const trapMultiply = simplifyFraction(leftN * rightN, leftD * rightD);

    const options = finalizeMcqOptions(
      rng,
      { label: fmtFrac(ans), fraction: ans },
      [
        {
          label: fmtFrac(trapNaive),
          fraction: trapNaive,
          mistakeTag: 'Added/subtracted tops and bottoms directly without LCM',
        },
        {
          label: fmtFrac(trapNoScaleLeft),
          fraction: trapNoScaleLeft,
          mistakeTag: 'Scaled only one numerator when converting to LCM',
        },
        {
          label: fmtFrac(trapMultiply),
          fraction: trapMultiply,
          mistakeTag: 'Multiplied the fractions instead of adding/subtracting',
        },
      ],
      [
        { label: fmtFrac(simplifyFraction(ans.num + 1, ans.den)), fraction: simplifyFraction(ans.num + 1, ans.den) },
        { label: fmtFrac(simplifyFraction(ans.num + 2, ans.den)), fraction: simplifyFraction(ans.num + 2, ans.den) },
      ]
    );

    return {
      seed,
      skill: 'fractions',
      level,
      tag: 'Unlike Denominators',
      prompt: 'Find the LCM, calculate, and simplify:',
      displayFractions: { left: { num: leftN, den: leftD }, op, right: { num: rightN, den: rightD } },
      inputType: 'mcq',
      options,
      correctLabel: fmtFrac(ans),
      steps: [
        `LCM of ${leftD} and ${rightD} is ${L}.`,
        `Convert: ${leftN}/${leftD} = ${ln}/${L} and ${rightN}/${rightD} = ${rn}/${L}.`,
        `${op === '+' ? 'Add' : 'Subtract'}: (${ln} ${op} ${rn}) / ${L} = ${rawNum}/${L} → ${fmtFrac(ans)}.`,
      ],
    };
  }

  if (level === 3) {
    const isDiv = rng() < 0.5;
    const d1 = pick(rng, [2, 3, 4, 5, 6, 8, 9, 10]);
    const d2 = pick(rng, [2, 3, 4, 5, 6, 8, 9, 10]);
    const n1 = 1 + Math.floor(rng() * (d1 - 1));
    const n2 = 1 + Math.floor(rng() * (d2 - 1));
    const ans = isDiv
      ? simplifyFraction(n1 * d2, d1 * n2)
      : simplifyFraction(n1 * n2, d1 * d2);

    const trapNoFlip = simplifyFraction(n1 * n2, d1 * d2);
    const trapFlipFirst = simplifyFraction(d1 * n2, n1 * d2);
    const trapCrossAdd = simplifyFraction(n1 + n2, d1 + d2);

    const options = finalizeMcqOptions(
      rng,
      { label: fmtFrac(ans), fraction: ans },
      isDiv
        ? [
            {
              label: fmtFrac(trapNoFlip),
              fraction: trapNoFlip,
              mistakeTag: 'Forgot to take the reciprocal (flip) of the second fraction',
            },
            {
              label: fmtFrac(trapFlipFirst),
              fraction: trapFlipFirst,
              mistakeTag: 'Flipped the first fraction instead of the second',
            },
            {
              label: fmtFrac(trapCrossAdd),
              fraction: trapCrossAdd,
              mistakeTag: 'Added numerators and denominators instead of dividing',
            },
          ]
        : [
            {
              label: fmtFrac(trapCrossAdd),
              fraction: trapCrossAdd,
              mistakeTag: 'Added tops and bottoms instead of multiplying',
            },
            {
              label: fmtFrac(simplifyFraction(n1 * d2, d1 * n2)),
              fraction: simplifyFraction(n1 * d2, d1 * n2),
              mistakeTag: 'Cross-multiplied (divided instead of multiplied)',
            },
            {
              label: fmtFrac(simplifyFraction(n1 * n2, lcm(d1, d2))),
              fraction: simplifyFraction(n1 * n2, lcm(d1, d2)),
              mistakeTag: 'Took LCM of denominators instead of multiplying them',
            },
          ],
      [
        { label: fmtFrac(simplifyFraction(ans.num + 1, ans.den)), fraction: simplifyFraction(ans.num + 1, ans.den) },
        { label: fmtFrac(simplifyFraction(ans.den, Math.max(1, ans.num))), fraction: simplifyFraction(ans.den, Math.max(1, ans.num)) },
      ]
    );

    return {
      seed,
      skill: 'fractions',
      level,
      tag: isDiv ? 'Divide Fractions' : 'Multiply Fractions',
      prompt: isDiv ? 'Divide (keep, change, flip) and simplify:' : 'Multiply and reduce to lowest form:',
      displayFractions: { left: { num: n1, den: d1 }, op: isDiv ? '÷' : '×', right: { num: n2, den: d2 } },
      inputType: 'mcq',
      options,
      correctLabel: fmtFrac(ans),
      steps: isDiv
        ? [
            `Keep ${n1}/${d1}, change ÷ to ×, and flip ${n2}/${d2} to ${d2}/${n2}.`,
            `Multiply: (${n1} × ${d2}) / (${d1} × ${n2}) = ${n1 * d2}/${d1 * n2}.`,
            `Reduce to lowest form → ${fmtFrac(ans)}.`,
          ]
        : [
            `Multiply numerators: ${n1} × ${n2} = ${n1 * n2}.`,
            `Multiply denominators: ${d1} × ${d2} = ${d1 * d2}.`,
            `Reduce ${n1 * n2}/${d1 * d2} to lowest form → ${fmtFrac(ans)}.`,
          ],
    };
  }

  // Level 4: Signed unlike denominators
  const d1 = pick(rng, smallDens);
  const d2 = pick(rng, smallDens.filter(x => x !== d1));
  const n1 = -(1 + Math.floor(rng() * (d1 - 1)));
  const n2 = 1 + Math.floor(rng() * (d2 - 1));
  const op = rng() < 0.5 ? '+' : '−';
  const L = lcm(d1, d2);
  const ln = n1 * (L / d1);
  const rn = n2 * (L / d2);
  const rawNum = op === '+' ? ln + rn : ln - rn;
  const ans = simplifyFraction(rawNum, L);
  const trapDroppedMinus = simplifyFraction(Math.abs(ln) + Math.abs(rn), L);
  const trapSignFlip = simplifyFraction(-rawNum, L);
  const trapNaive = simplifyFraction(op === '+' ? n1 + n2 : n1 - n2, d1 + d2);

  const options = finalizeMcqOptions(
    rng,
    { label: fmtFrac(ans), fraction: ans },
    [
      {
        label: fmtFrac(trapDroppedMinus),
        fraction: trapDroppedMinus,
        mistakeTag: 'Dropped the negative sign while adding/subtracting numerators',
      },
      {
        label: fmtFrac(trapSignFlip),
        fraction: trapSignFlip,
        mistakeTag: 'Got the magnitude right but flipped the final sign',
      },
      {
        label: fmtFrac(trapNaive),
        fraction: trapNaive,
        mistakeTag: 'Added denominators directly instead of using LCM',
      },
    ],
    [
      { label: fmtFrac(simplifyFraction(ans.num - 1, ans.den)), fraction: simplifyFraction(ans.num - 1, ans.den) },
      { label: fmtFrac(simplifyFraction(ans.num + 1, ans.den)), fraction: simplifyFraction(ans.num + 1, ans.den) },
    ]
  );

  return {
    seed,
    skill: 'fractions',
    level,
    tag: 'Signed Fractions',
    prompt: 'Watch the negative sign and simplify:',
    displayFractions: { left: { num: n1, den: d1 }, op, right: { num: n2, den: d2 } },
    inputType: 'mcq',
    options,
    correctLabel: fmtFrac(ans),
    steps: [
      `LCM of ${d1} and ${d2} is ${L}.`,
      `Convert with signs: ${ln}/${L} ${op} ${rn}/${L}.`,
      `Combine numerators: ${ln} ${op} ${rn} = ${rawNum} → ${fmtFrac(ans)}.`,
    ],
  };
}

// ============================================================
// 2. PERCENTAGES GENERATOR (Levels 1–4)
// ============================================================
function generatePercentages(rng: () => number, level: FluencyLevel, seed: string): FluencyQuestion {
  if (level === 1) {
    const pct = pick(rng, [10, 20, 25, 50]);
    const base = pick(rng, [40, 60, 80, 120, 160, 200, 240, 320, 400]);
    const ans = (pct * base) / 100;
    const options = finalizeMcqOptions(
      rng,
      { label: String(ans) },
      [
        { label: String(Number((ans / 10).toFixed(2))), mistakeTag: 'Decimal place shifted left (off by 10×)' },
        { label: String(base - pct), mistakeTag: 'Subtracted the % number directly from the base' },
        { label: String(ans * 2), mistakeTag: 'Used double the percentage fraction' },
      ],
      [
        { label: String(ans + 10) },
        { label: String(Math.max(1, ans - 10)) },
      ]
    );
    return {
      seed,
      skill: 'percentages',
      level,
      tag: 'Benchmark Percentage',
      prompt: 'Find the value mentally:',
      displayText: `${pct}% of ${base} = ?`,
      inputType: 'mcq',
      options,
      correctLabel: String(ans),
      steps: [
        `${pct}% = ${pct}/100 = ${fmtFrac(simplifyFraction(pct, 100))}.`,
        `Multiply: (${pct} × ${base}) ÷ 100 = ${ans}.`,
      ],
    };
  }

  if (level === 2) {
    const pct = pick(rng, [5, 15, 30, 35, 40, 75]);
    const base = pick(rng, [80, 120, 160, 200, 240, 300, 360, 400, 500]);
    const ans = (pct * base) / 100;
    const tenPct = base / 10;
    const options = finalizeMcqOptions(
      rng,
      { label: String(ans) },
      [
        { label: String(Number((ans / 10).toFixed(2))), mistakeTag: 'Decimal shift error (off by 10×)' },
        { label: String(base - pct), mistakeTag: 'Subtracted % directly from the number' },
        { label: String(tenPct), mistakeTag: 'Stopped at 10% instead of finishing the sum' },
      ],
      [
        { label: String(ans + tenPct) },
        { label: String(Math.max(1, ans - tenPct)) },
      ]
    );
    return {
      seed,
      skill: 'percentages',
      level,
      tag: 'Compound Percentage',
      prompt: 'Break it into 10% and 5% chunks:',
      displayText: `${pct}% of ${base} = ?`,
      inputType: 'mcq',
      options,
      correctLabel: String(ans),
      steps: [
        `10% of ${base} = ${tenPct} (and 5% = ${tenPct / 2}).`,
        `Multiply / combine to get ${pct}%: ${ans}.`,
      ],
    };
  }

  if (level === 3) {
    const isInc = rng() < 0.5;
    const pct = pick(rng, [10, 15, 20, 25, 30, 40]);
    const base = pick(rng, [100, 120, 160, 200, 240, 300, 400, 500, 600]);
    const delta = (pct * base) / 100;
    const ans = isInc ? base + delta : base - delta;
    const options = finalizeMcqOptions(
      rng,
      { label: String(ans) },
      [
        { label: String(delta), mistakeTag: 'Found only the change amount, forgot to add/subtract from original' },
        { label: String(isInc ? base - delta : base + delta), mistakeTag: 'Reversed increase and decrease' },
        { label: String(isInc ? base + pct : base - pct), mistakeTag: 'Added/subtracted the % number directly instead of % of base' },
      ],
      [
        { label: String(ans + 10) },
        { label: String(Math.max(1, ans - 10)) },
      ]
    );
    return {
      seed,
      skill: 'percentages',
      level,
      tag: isInc ? 'Percentage Increase' : 'Percentage Decrease',
      prompt: `${isInc ? 'Increase' : 'Decrease'} ${base} by ${pct}%:`,
      displayText: `${base} ${isInc ? '↑' : '↓'} ${pct}% = ?`,
      inputType: 'mcq',
      options,
      correctLabel: String(ans),
      steps: [
        `Find ${pct}% of ${base} = ${delta}.`,
        `${isInc ? 'Add to' : 'Subtract from'} original: ${base} ${isInc ? '+' : '−'} ${delta} = ${ans}.`,
      ],
    };
  }

  // Level 4: Reverse percentage (find original before % increase/decrease)
  const isInc = rng() < 0.5;
  const pct = pick(rng, [10, 20, 25, 50]);
  const orig = pick(rng, [80, 100, 120, 160, 200, 240, 300, 400]);
  const finalVal = isInc ? (orig * (100 + pct)) / 100 : (orig * (100 - pct)) / 100;
  const trapWrongBase = isInc
    ? Math.round((finalVal * (100 - pct)) / 100)
    : Math.round((finalVal * (100 + pct)) / 100);
  const options = finalizeMcqOptions(
    rng,
    { label: String(orig) },
    [
      { label: String(trapWrongBase), mistakeTag: 'Took % of the final value instead of reversing from original 100%' },
      { label: String(isInc ? finalVal - pct : finalVal + pct), mistakeTag: 'Subtracted/added the % number directly' },
      { label: String(Math.round(finalVal * 100 / pct)), mistakeTag: 'Divided by % instead of (100 ± %)' },
    ],
    [
      { label: String(orig + 20) },
      { label: String(Math.max(10, orig - 20)) },
    ]
  );

  return {
    seed,
    skill: 'percentages',
    level,
    tag: 'Reverse Percentage',
    prompt: `After a ${pct}% ${isInc ? 'increase' : 'decrease'}, a value becomes ${finalVal}. Find the original:`,
    displayText: `Original ${isInc ? '+' : '−'} ${pct}% = ${finalVal}`,
    inputType: 'mcq',
    options,
    correctLabel: String(orig),
    steps: [
      `Final value represents ${isInc ? 100 + pct : 100 - pct}% of the original.`,
      `So 100% = (${finalVal} × 100) ÷ ${isInc ? 100 + pct : 100 - pct} = ${orig}.`,
    ],
  };
}

// ============================================================
// 3. ALGEBRAIC TERMS GENERATOR (Levels 1–4)
//    Levels 1–2: Tap-to-Fill Chips (zero keyboard!)
//    Levels 3–4: Trap-Targeted MCQ (monomial multiplication)
// ============================================================
function generateTerms(rng: () => number, level: FluencyLevel, seed: string): FluencyQuestion {
  const nzSmall = [-6, -5, -4, -3, -2, 2, 3, 4, 5, 6];

  if (level === 1) {
    const a = pick(rng, [2, 3, 4, 5, 6, 7]);
    const b = pick(rng, [1, 2, 3, 4, 5]);
    const c = pick(rng, [-6, -5, -4, -3, -2, 2, 3, 4, 5]);
    const xCoef = a + c;
    if (xCoef === 0) return generateTerms(rng, level, seed);
    const xStr = fmtSigned(xCoef);
    const cStr = fmtSigned(b);
    const chipPool = Array.from(
      new Set([xStr, cStr, fmtSigned(-xCoef), fmtSigned(a - c), fmtSigned(-b), fmtSigned(xCoef + 1)])
    ).slice(0, 6);

    const formattedAns = fmtLinear(xCoef, b);
    return {
      seed,
      skill: 'terms',
      level,
      tag: 'Combine Like Terms',
      prompt: 'Tap chips below to fill both boxes (no typing needed):',
      displayText: `${a}x + ${b} ${c < 0 ? '−' : '+'} ${Math.abs(c)}x`,
      inputType: 'chips',
      slots: [
        { key: 'x', suffix: 'x', correct: xStr },
        { key: 'c', suffix: '', correct: cStr },
      ],
      chips: shuffleWithRng(rng, chipPool),
      correctLabel: formattedAns,
      steps: [
        `Group x terms: ${a}x ${c < 0 ? '−' : '+'} ${Math.abs(c)}x = ${xCoef}x.`,
        `Constant term stays as ${cStr}.`,
        `Simplified form: ${formattedAns}.`,
      ],
    };
  }

  if (level === 2) {
    const a1 = pick(rng, [2, 3, 4, 5, 6]);
    const b1 = pick(rng, [-5, -4, -3, -2, 2, 3, 4, 5]);
    const a2 = pick(rng, [-5, -4, -3, -2, 2, 3, 4, 5]);
    const b2 = pick(rng, [-5, -4, -3, -2, 2, 3, 4, 5]);
    const sx = a1 + a2;
    const sy = b1 + b2;
    if (sx === 0 || sy === 0) return generateTerms(rng, level, seed);

    const sxStr = fmtSigned(sx);
    const syStr = fmtSigned(sy);
    const chips = Array.from(
      new Set([sxStr, syStr, fmtSigned(-sx), fmtSigned(-sy), fmtSigned(a1 - a2), fmtSigned(b1 - b2), fmtSigned(sx + 1)])
    ).slice(0, 6);

    return {
      seed,
      skill: 'terms',
      level,
      tag: 'Two Variables (x & y)',
      prompt: 'Tap chips below to fill both boxes (no typing needed):',
      displayText: `${a1}x${fmtTermCoef(b1, false)}y${fmtTermCoef(a2, false)}x${fmtTermCoef(b2, false)}y`,
      inputType: 'chips',
      slots: [
        { key: 'x', suffix: 'x', correct: sxStr },
        { key: 'y', suffix: 'y', correct: syStr },
      ],
      chips: shuffleWithRng(rng, chips),
      correctLabel: `${sx}x ${sy >= 0 ? '+ ' + sy : '− ' + Math.abs(sy)}y`,
      steps: [
        `Group x terms: ${a1}x ${a2 >= 0 ? '+' : '−'} ${Math.abs(a2)}x = ${sxStr}x.`,
        `Group y terms: ${b1}y ${b2 >= 0 ? '+' : '−'} ${Math.abs(b2)}y = ${syStr}y.`,
        `Simplified answer: ${sx}x ${sy >= 0 ? '+ ' + sy : '− ' + Math.abs(sy)}y.`,
      ],
    };
  }

  if (level === 3) {
    const c1 = pick(rng, [2, 3, 4, 5, 6]);
    const c2 = pick(rng, [2, 3, 4, 5, 6]);
    const p1 = pick(rng, [1, 2, 3]);
    const p2 = pick(rng, [1, 2, 3]);
    const fmtPow = (c: number, p: number) => `${c}x${p === 1 ? '' : p === 2 ? '²' : p === 3 ? '³' : p === 4 ? '⁴' : p === 5 ? '⁵' : p === 6 ? '⁶' : '^' + p}`;
    const ans = fmtPow(c1 * c2, p1 + p2);
    const trapAddCoefs = fmtPow(c1 + c2, p1 + p2);
    const trapMulPows = fmtPow(c1 * c2, p1 * p2);
    const trapDropPow = fmtPow(c1 * c2, Math.max(p1, p2));

    const options = finalizeMcqOptions(
      rng,
      { label: ans },
      [
        { label: trapAddCoefs, mistakeTag: 'Added coefficients instead of multiplying them' },
        { label: trapMulPows, mistakeTag: 'Multiplied exponents instead of adding them' },
        { label: trapDropPow, mistakeTag: 'Forgot to add the exponents of x' },
      ],
      [
        { label: fmtPow(c1 + c2, p1 * p2) },
        { label: fmtPow(c1 * c2, p1 + p2 + 1) },
      ]
    );

    return {
      seed,
      skill: 'terms',
      level,
      tag: 'Multiply Monomials',
      prompt: 'Multiply coefficients and add powers of x:',
      displayText: `(${fmtPow(c1, p1)}) × (${fmtPow(c2, p2)}) = ?`,
      inputType: 'mcq',
      options,
      correctLabel: ans,
      steps: [
        `Multiply coefficients: ${c1} × ${c2} = ${c1 * c2}.`,
        `Add exponents of x: ${p1} + ${p2} = ${p1 + p2}.`,
        `Result: ${ans}.`,
      ],
    };
  }

  // Level 4: Signed multi-variable monomials
  const c1 = pick(rng, nzSmall);
  const c2 = pick(rng, nzSmall);
  const px1 = pick(rng, [1, 2]);
  const py1 = pick(rng, [1, 2]);
  const px2 = pick(rng, [1, 2]);
  const py2 = pick(rng, [1, 2]);
  const sup = (n: number) => (n === 1 ? '' : n === 2 ? '²' : n === 3 ? '³' : n === 4 ? '⁴' : '^' + n);
  const fmtMono = (c: number, px: number, py: number) =>
    `${c < 0 ? '−' : ''}${Math.abs(c)}x${sup(px)}y${sup(py)}`;
  const ans = fmtMono(c1 * c2, px1 + px2, py1 + py2);

  const options = finalizeMcqOptions(
    rng,
    { label: ans },
    [
      { label: fmtMono(-c1 * c2, px1 + px2, py1 + py2), mistakeTag: 'Sign rule error on (− × −) or (− × +)' },
      { label: fmtMono(c1 * c2, px1 * px2, py1 * py2), mistakeTag: 'Multiplied exponents instead of adding them' },
      { label: fmtMono(c1 + c2, px1 + px2, py1 + py2), mistakeTag: 'Added coefficients instead of multiplying them' },
    ],
    [
      { label: fmtMono(c1 * c2, px1 + px2 + 1, py1 + py2) },
      { label: fmtMono(-c1 * c2, px1 + px2, py1 + py2 + 1) },
    ]
  );

  return {
    seed,
    skill: 'terms',
    level,
    tag: 'Signed Multi-Variable Product',
    prompt: 'Watch the signs and add powers separately for x and y:',
    displayText: `(${fmtMono(c1, px1, py1)}) × (${fmtMono(c2, px2, py2)}) = ?`,
    inputType: 'mcq',
    options,
    correctLabel: ans,
    steps: [
      `Multiply signed coefficients: (${c1}) × (${c2}) = ${c1 * c2}.`,
      `Add x powers: ${px1} + ${px2} = ${px1 + px2}; add y powers: ${py1} + ${py2} = ${py1 + py2}.`,
      `Result: ${ans}.`,
    ],
  };
}

// ============================================================
// 4. POLYNOMIAL EXPANSION GENERATOR (Levels 1–4)
// ============================================================
function generateExpansion(rng: () => number, level: FluencyLevel, seed: string): FluencyQuestion {
  if (level === 1) {
    const a = pick(rng, [2, 3, 4, 5, 6]);
    const b = pick(rng, [1, 2, 3]);
    const c = pick(rng, [2, 3, 4, 5, 6]);
    const ans = fmtLinear(a * b, a * c);

    const options = finalizeMcqOptions(
      rng,
      { label: ans },
      [
        { label: fmtLinear(a * b, c), mistakeTag: 'Forgot to multiply the second term inside the bracket' },
        { label: fmtLinear(a + b, a + c), mistakeTag: 'Added instead of multiplying when expanding bracket' },
        { label: fmtLinear(a * b, -a * c), mistakeTag: 'Sign error on the constant term' },
      ],
      [
        { label: fmtLinear(b, a * c) },
        { label: fmtLinear(a * b, a * c + 1) },
      ]
    );

    return {
      seed,
      skill: 'expansion',
      level,
      tag: 'Distributive Law',
      prompt: 'Multiply the outside number by BOTH terms inside:',
      displayText: `${a}(${fmtLinear(b, c)}) = ?`,
      inputType: 'mcq',
      options,
      correctLabel: ans,
      steps: [
        `Multiply ${a} × ${b === 1 ? 'x' : b + 'x'} = ${a * b}x.`,
        `Multiply ${a} × ${c} = +${a * c}.`,
        `Result: ${ans}.`,
      ],
    };
  }

  if (level === 2) {
    const a = -pick(rng, [2, 3, 4, 5]);
    const b = pick(rng, [1, 2, 3]);
    const c = -pick(rng, [2, 3, 4, 5, 6]);
    const ans = fmtLinear(a * b, a * c);

    const options = finalizeMcqOptions(
      rng,
      { label: ans },
      [
        { label: fmtLinear(a * b, -a * c), mistakeTag: 'Sign error: (−) × (−) becomes +, not −' },
        { label: fmtLinear(-a * b, -a * c), mistakeTag: 'Ignored the negative sign outside the bracket' },
        { label: fmtLinear(a * b, c), mistakeTag: 'Forgot to distribute to the second term' },
      ],
      [
        { label: fmtLinear(a * b, a * c + 2) },
        { label: fmtLinear(-a * b, a * c) },
      ]
    );

    return {
      seed,
      skill: 'expansion',
      level,
      tag: 'Negative Distribution',
      prompt: 'Be careful with negative signs on both terms:',
      displayText: `−${Math.abs(a)}(${fmtLinear(b, c)}) = ?`,
      inputType: 'mcq',
      options,
      correctLabel: ans,
      steps: [
        `(${a}) × ${b === 1 ? 'x' : b + 'x'} = ${a * b}x.`,
        `(${a}) × (${c}) = +${a * c} (minus × minus = plus).`,
        `Result: ${ans}.`,
      ],
    };
  }

  if (level === 3) {
    const pool = [-6, -5, -4, -3, -2, 2, 3, 4, 5, 6];
    const p = pick(rng, pool);
    const q = pick(rng, pool.filter(x => x !== -p && x !== p));
    const mid = p + q;
    const last = p * q;
    const ans = fmtPolyQuad(1, mid, last);

    const options = finalizeMcqOptions(
      rng,
      { label: ans },
      [
        { label: fmtPolyQuad(1, 0, last), mistakeTag: 'Multiplied only first & last terms (forgot the middle x terms)' },
        { label: fmtPolyQuad(1, -mid, last), mistakeTag: 'Sign error on the middle x term' },
        { label: fmtPolyQuad(1, Math.abs(p) + Math.abs(q), last), mistakeTag: 'Added magnitudes instead of using signed values' },
      ],
      [
        { label: fmtPolyQuad(1, mid, -last) },
        { label: fmtPolyQuad(1, mid + 2, last) },
      ]
    );

    return {
      seed,
      skill: 'expansion',
      level,
      tag: 'Binomial × Binomial',
      prompt: 'Expand and combine like terms:',
      displayText: `(${fmtLinear(1, p)})(${fmtLinear(1, q)}) = ?`,
      inputType: 'mcq',
      options,
      correctLabel: ans,
      steps: [
        `Distribute: x(${fmtLinear(1, q)}) ${p >= 0 ? '+ ' + p : '− ' + Math.abs(p)}(${fmtLinear(1, q)}).`,
        `Expand: x² ${q >= 0 ? '+ ' + q : '− ' + Math.abs(q)}x ${p >= 0 ? '+ ' + p : '− ' + Math.abs(p)}x ${last >= 0 ? '+ ' + last : '− ' + Math.abs(last)}.`,
        `Combine middle terms (${p}x + ${q}x = ${mid}x): ${ans}.`,
      ],
    };
  }

  // Level 4: Identities (x ± a)² or (x + a)(x − a)
  const isDiffSq = rng() < 0.4;
  const a = pick(rng, [2, 3, 4, 5, 6, 7]);
  if (isDiffSq) {
    const ans = fmtPolyQuad(1, 0, -a * a);
    const options = finalizeMcqOptions(
      rng,
      { label: ans },
      [
        { label: fmtPolyQuad(1, 0, a * a), mistakeTag: 'Sign error: (+a)(−a) = −a², not +a²' },
        { label: fmtPolyQuad(1, 2 * a, -a * a), mistakeTag: 'Kept a middle term that should cancel to 0' },
        { label: fmtPolyQuad(1, 0, -2 * a), mistakeTag: 'Multiplied a by 2 instead of squaring a' },
      ],
      [
        { label: fmtPolyQuad(1, -2 * a, a * a) },
        { label: fmtPolyQuad(1, 2 * a, a * a) },
      ]
    );
    return {
      seed,
      skill: 'expansion',
      level,
      tag: 'Identity: (x + a)(x − a)',
      prompt: 'Apply the difference of squares identity:',
      displayText: `(x + ${a})(x − ${a}) = ?`,
      inputType: 'mcq',
      options,
      correctLabel: ans,
      steps: [
        `Use (x + a)(x − a) = x² − a².`,
        `Here a = ${a}, so a² = ${a * a}.`,
        `Result: ${ans}.`,
      ],
    };
  }

  const sign = rng() < 0.5 ? 1 : -1;
  const signedA = sign * a;
  const ans = fmtPolyQuad(1, 2 * signedA, a * a);
  const options = finalizeMcqOptions(
    rng,
    { label: ans },
    [
      { label: fmtPolyQuad(1, 0, a * a), mistakeTag: 'Forgot the 2ab middle term when squaring a binomial!' },
      { label: fmtPolyQuad(1, 0, sign * a * a), mistakeTag: 'Forgot the middle term and got the sign wrong' },
      { label: fmtPolyQuad(1, -2 * signedA, a * a), mistakeTag: 'Sign error on the middle 2ab term' },
    ],
    [
      { label: fmtPolyQuad(1, 2 * signedA, -a * a) },
      { label: fmtPolyQuad(1, signedA, a * a) },
    ]
  );

  return {
    seed,
    skill: 'expansion',
    level,
    tag: sign > 0 ? 'Identity: (x + a)²' : 'Identity: (x − a)²',
    prompt: 'Apply the square identity (don’t forget 2ab!):',
    displayText: `(${fmtLinear(1, signedA)})² = ?`,
    inputType: 'mcq',
    options,
    correctLabel: ans,
    steps: [
      `Use (x ${sign > 0 ? '+' : '−'} a)² = x² ${sign > 0 ? '+' : '−'} 2ax + a².`,
      `Middle term: 2 × (${signedA}) × x = ${2 * signedA}x.`,
      `Last term: (${signedA})² = +${a * a} → ${ans}.`,
    ],
  };
}

export function generateFluencyQuestion(
  skill: FluencySkillId,
  level: FluencyLevel,
  seedNum?: number
): FluencyQuestion {
  const numericSeed =
    seedNum !== undefined
      ? seedNum >>> 0
      : Math.floor(Math.random() * 1_000_000_000);
  const rng = mulberry32(numericSeed);
  const seed = `${skill}-L${level}-${numericSeed}`;

  switch (skill) {
    case 'fractions':
      return generateFractions(rng, level, seed);
    case 'percentages':
      return generatePercentages(rng, level, seed);
    case 'terms':
      return generateTerms(rng, level, seed);
    case 'expansion':
      return generateExpansion(rng, level, seed);
  }
}

export function generateFluencySprint(
  skill: FluencySkillId,
  level: FluencyLevel,
  count: number
): FluencyQuestion[] {
  const questions: FluencyQuestion[] = [];
  const seenDisplays = new Set<string>();
  let guard = 0;

  while (questions.length < count && guard < count * 8) {
    guard++;
    const q = generateFluencyQuestion(skill, level);
    const key =
      q.displayText ||
      (q.displayFractions
        ? `${q.displayFractions.left.num}/${q.displayFractions.left.den}${q.displayFractions.op}${q.displayFractions.right.num}/${q.displayFractions.right.den}`
        : q.seed);
    if (seenDisplays.has(key)) continue;
    seenDisplays.add(key);
    questions.push(q);
  }

  return questions;
}
