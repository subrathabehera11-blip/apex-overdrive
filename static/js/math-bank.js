/**
 * APEX OVERDRIVE — NCERT Class 5–8 Textbook Mathematics Question Engine
 * Complete chapter-mapped question generators covering NCERT Class 5, 6, 7 & 8 syllabi
 * with deterministic answer verification, unique options, and pedagogical explanations.
 */
(function (global) {
  "use strict";

  function randInt(min, max) {
    return Math.floor(Math.random() * (max - min + 1)) + min;
  }

  function pick(arr) {
    return arr[randInt(0, arr.length - 1)];
  }

  function gcd(a, b) {
    a = Math.abs(a);
    b = Math.abs(b);
    while (b !== 0) {
      const t = b;
      b = a % b;
      a = t;
    }
    return a || 1;
  }

  function lcm(a, b) {
    return Math.abs(a * b) / gcd(a, b);
  }

  function simplifyFraction(n, d) {
    if (d < 0) {
      n = -n;
      d = -d;
    }
    const g = gcd(n, d);
    const sn = n / g;
    const sd = d / g;
    return sd === 1 ? String(sn) : `${sn}/${sd}`;
  }

  function shuffle(arr) {
    const copy = arr.slice();
    for (let i = copy.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [copy[i], copy[j]] = [copy[j], copy[i]];
    }
    return copy;
  }

  function buildNumericOptions(correctVal, candidateOffsets, formatFn, allowNegative = false) {
    const fmt = formatFn || ((v) => String(v));
    const correctStr = fmt(correctVal);
    const seen = new Set([correctStr]);
    const distractors = [];

    for (const off of shuffle(candidateOffsets)) {
      const val = typeof off === "function" ? off(correctVal) : correctVal + off;
      if (!allowNegative && val < 0) continue;
      if (Number.isNaN(val) || !Number.isFinite(val)) continue;
      const s = fmt(val);
      if (!seen.has(s)) {
        seen.add(s);
        distractors.push(s);
        if (distractors.length === 3) break;
      }
    }

    let step = 1;
    while (distractors.length < 3) {
      const candidate = allowNegative ? correctVal + step : Math.max(0, correctVal + step);
      const s = fmt(candidate);
      if (!seen.has(s)) {
        seen.add(s);
        distractors.push(s);
      }
      step = step > 0 ? -step : -step + 1;
    }

    const options = shuffle([correctStr, ...distractors]);
    return {
      options,
      correctIndex: options.indexOf(correctStr),
      correctText: correctStr,
    };
  }

  function buildStringOptions(correctStr, candidates) {
    const seen = new Set([correctStr]);
    const distractors = [];
    for (const c of shuffle(candidates)) {
      if (c && !seen.has(c)) {
        seen.add(c);
        distractors.push(c);
        if (distractors.length === 3) break;
      }
    }
    let idx = 1;
    while (distractors.length < 3) {
      const fallback = `${correctStr} (${idx++})`;
      if (!seen.has(fallback)) {
        seen.add(fallback);
        distractors.push(fallback);
      }
    }
    const options = shuffle([correctStr, ...distractors]);
    return {
      options,
      correctIndex: options.indexOf(correctStr),
      correctText: correctStr,
    };
  }

  const LEVEL_INFO = {
    1: {
      level: 1,
      name: "CLASS 5",
      subtitle: "NCERT Math-Magic",
      timeLimit: 24,
      topics: [
        "Ch.1 Fish Tale (Large Numbers)",
        "Ch.2 Shapes & Angles",
        "Ch.3-11 Area & Boundary",
        "Ch.4 Parts & Wholes",
        "Ch.5 Symmetry & Turns",
        "Ch.6 Factors & Multiples",
        "Ch.7 Number Patterns",
        "Ch.8 Map Scale",
        "Ch.9 3D Boxes",
        "Ch.10 Decimals & ₹",
        "Ch.13 Multiply & Divide",
        "Ch.14 Cuboid Volume",
      ],
    },
    2: {
      level: 2,
      name: "CLASS 6",
      subtitle: "NCERT Foundations",
      timeLimit: 26,
      topics: [
        "Ch.1 Knowing Numbers",
        "Ch.2 Whole Numbers",
        "Ch.3 Divisibility, HCF & LCM",
        "Ch.4 Circles & Polygons",
        "Ch.5 Elementary Shapes",
        "Ch.6 Integers",
        "Ch.7 Fractions",
        "Ch.8 Decimals",
        "Ch.9 Data Mean",
        "Ch.10 Mensuration",
        "Ch.11 Algebra",
        "Ch.12 Ratios & Unitary",
      ],
    },
    3: {
      level: 3,
      name: "CLASS 7",
      subtitle: "NCERT Applied Math",
      timeLimit: 28,
      topics: [
        "Ch.1 Integers",
        "Ch.2 Fractions & Decimals",
        "Ch.3 Mean, Median & Mode",
        "Ch.4 Simple Equations",
        "Ch.5 Lines & Angles",
        "Ch.6 Triangle Properties",
        "Ch.8 % · Profit/Loss · SI",
        "Ch.9 Rational Numbers",
        "Ch.11 Circles & Triangles",
        "Ch.12 Algebraic Terms",
        "Ch.13 Exponents",
        "Ch.15 Euler & 3D Solids",
      ],
    },
    4: {
      level: 4,
      name: "CLASS 8",
      subtitle: "NCERT Apex Mastery",
      timeLimit: 30,
      topics: [
        "Ch.1 Rational Numbers",
        "Ch.2 Linear Equations",
        "Ch.3 Quadrilaterals",
        "Ch.5 Pie Chart & Probability",
        "Ch.6-7 Squares & Cubes",
        "Ch.8 Compound Interest & GST",
        "Ch.9 Identities (a±b)²",
        "Ch.10 Polyhedron Euler",
        "Ch.11 Trapezium & Cylinder",
        "Ch.12 Negative Exponents",
        "Ch.13 Direct & Inverse",
        "Ch.14 Factorisation & Graphs",
      ],
    },
  };

  // ==================== LEVEL 1: CLASS 5 (NCERT MATH-MAGIC) ====================
  const class5Generators = [
    // Ch.1 The Fish Tale (Large numbers / Boat speed)
    () => {
      const speed = pick([18, 22, 24, 25, 30]);
      const hours = randInt(3, 6);
      const ans = speed * hours;
      const opt = buildNumericOptions(ans, [speed, -speed, 10, -10, 20], (v) => `${v} km`);
      return {
        topic: "Ch.1 Fish Tale · Speed",
        prompt: `A motor boat travels ${speed} km in 1 hour. How far does it travel in ${hours} hours?`,
        ...opt,
        explanation: `Distance = ${speed} × ${hours} = ${ans} km.`,
        sig: `c5-ch1-spd-${speed}-${hours}`,
      };
    },
    // Ch.1 Place Value / Large Numbers
    () => {
      const lakhs = randInt(2, 9);
      const ans = lakhs * 100;
      const opt = buildStringOptions(`${ans}`, [`${lakhs * 10}`, `${lakhs * 1000}`, `${lakhs}`]);
      return {
        topic: "Ch.1 Place Value",
        prompt: `How many thousands make ${lakhs} lakh (${lakhs},00,000)?`,
        ...opt,
        explanation: `1 lakh = 100 thousand, so ${lakhs} lakh = ${ans} thousand.`,
        sig: `c5-ch1-lakh-${lakhs}`,
      };
    },
    // Ch.2 Shapes & Angles
    () => {
      const hour = pick([2, 3, 4, 5, 9, 10]);
      const ansDeg = hour <= 6 ? hour * 30 : (12 - hour) * 30;
      const label = ansDeg < 90 ? "Acute angle (< 90°)" : ansDeg === 90 ? "Right angle (90°)" : "Obtuse angle (> 90°)";
      const opt = buildStringOptions(label, [
        "Acute angle (< 90°)",
        "Right angle (90°)",
        "Obtuse angle (> 90°)",
        "Straight angle (180°)",
      ]);
      return {
        topic: "Ch.2 Shapes & Angles",
        prompt: `What type of angle is formed between the clock hands at ${hour}:00?`,
        ...opt,
        explanation: `At ${hour}:00, the angle is ${ansDeg}°, which is a ${label.toLowerCase()}.`,
        sig: `c5-ch2-ang-${hour}`,
      };
    },
    // Ch.3 & 11 Area of Rectangle
    () => {
      const l = randInt(6, 18);
      const w = randInt(4, 12);
      const ans = l * w;
      const opt = buildNumericOptions(ans, [2 * (l + w) - ans, l, -l, w, -w, 4], (v) => `${v} sq cm`);
      return {
        topic: "Ch.11 Area",
        prompt: `Find the area of a rectangular track banner measuring ${l} cm by ${w} cm.`,
        ...opt,
        explanation: `Area of rectangle = length × breadth = ${l} × ${w} = ${ans} sq cm.`,
        sig: `c5-ch11-area-${l}-${w}`,
      };
    },
    // Ch.11 Boundary (Perimeter)
    () => {
      const s = randInt(6, 22);
      const ans = 4 * s;
      const opt = buildNumericOptions(ans, [s * s - ans, 2 * s - ans, 4, -4, 8], (v) => `${v} cm`);
      return {
        topic: "Ch.11 Boundary",
        prompt: `What is the perimeter of a square courtyard with each side ${s} cm?`,
        ...opt,
        explanation: `Perimeter of square = 4 × ${s} = ${ans} cm.`,
        sig: `c5-ch11-perim-${s}`,
      };
    },
    // Ch.4 Parts & Wholes (Fraction addition)
    () => {
      const denom = pick([4, 5, 6, 8, 10, 12]);
      const a = randInt(1, denom - 2);
      const b = randInt(1, denom - a);
      const ans = simplifyFraction(a + b, denom);
      const opt = buildStringOptions(ans, [
        `${a + b}/${denom * 2}`,
        simplifyFraction(a + b + 1, denom),
        simplifyFraction(Math.max(1, a + b - 1), denom),
        `${a}/${denom + 2}`,
      ]);
      return {
        topic: "Ch.4 Fractions",
        prompt: `Add and simplify: ${a}/${denom} + ${b}/${denom}`,
        ...opt,
        explanation: `(${a} + ${b})/${denom} = ${a + b}/${denom} = ${ans}.`,
        sig: `c5-ch4-add-${a}-${b}-${denom}`,
      };
    },
    // Ch.4 Parts & Wholes (Fraction of whole)
    () => {
      const items = [
        { desc: "3/4 of an hour in minutes", ans: 45, unit: " min", exp: "(3/4) × 60 = 45 minutes." },
        { desc: "2/5 of ₹100", ans: 40, unit: "₹", prefix: true, exp: "(2/5) × 100 = ₹40." },
        { desc: "3/4 of a dozen bananas", ans: 9, unit: "", exp: "1 dozen = 12, so (3/4) × 12 = 9." },
        { desc: "2/3 of 24 hours in hours", ans: 16, unit: " hrs", exp: "(2/3) × 24 = 16 hours." },
        { desc: "3/5 of 1 kilogram in grams", ans: 600, unit: " g", exp: "(3/5) × 1000 g = 600 g." },
      ];
      const item = pick(items);
      const fmt = (v) => (item.prefix ? `₹${v}` : `${v}${item.unit}`);
      const opt = buildNumericOptions(item.ans, [-5, 5, 10, -10, 15, -15], fmt);
      return {
        topic: "Ch.4 Parts & Wholes",
        prompt: `Find the value of ${item.desc}.`,
        ...opt,
        explanation: item.exp,
        sig: `c5-ch4-whole-${item.ans}`,
      };
    },
    // Ch.5 Symmetry & Turns
    () => {
      const cases = [
        { q: "a 1/4 turn (one quarter clockwise)", a: "90°", exp: "A full turn is 360°, so 1/4 turn = 360° ÷ 4 = 90°." },
        { q: "a 1/2 turn (half turn)", a: "180°", exp: "Half of a full 360° circle is 180°." },
        { q: "a 3/4 turn clockwise", a: "270°", exp: "(3/4) × 360° = 270°." },
      ];
      const c = pick(cases);
      const opt = buildStringOptions(c.a, ["45°", "90°", "180°", "270°", "360°"]);
      return {
        topic: "Ch.5 Symmetry & Turns",
        prompt: `How many degrees does a steering wheel rotate in ${c.q}?`,
        ...opt,
        explanation: c.exp,
        sig: `c5-ch5-turn-${c.a}`,
      };
    },
    // Ch.6 Be My Multiple, I'll Be Your Factor (HCF / Factors / LCM)
    () => {
      const a = pick([4, 6, 8, 9, 10]);
      const b = pick([6, 8, 12, 15]);
      const ans = lcm(a, b);
      const opt = buildNumericOptions(ans, [a * b - ans, a, -a, b, 4, -4]);
      return {
        topic: "Ch.6 Common Multiples",
        prompt: `What is the smallest common multiple (LCM) of ${a} and ${b}?`,
        ...opt,
        explanation: `The first multiple shared by both ${a} and ${b} is ${ans}.`,
        sig: `c5-ch6-lcm-${a}-${b}`,
      };
    },
    // Ch.7 Can You See the Pattern?
    () => {
      const start = randInt(2, 6);
      const n1 = start * start;
      const n2 = (start + 1) ** 2;
      const n3 = (start + 2) ** 2;
      const ans = (start + 3) ** 2;
      const opt = buildNumericOptions(ans, [-4, 4, n3 + (n3 - n2) - ans, 10, -5]);
      return {
        topic: "Ch.7 Number Patterns",
        prompt: `Complete the square number pattern: ${n1}, ${n2}, ${n3}, ?`,
        ...opt,
        explanation: `These are squares (${start}², ${start + 1}², ${start + 2}²), so next is ${start + 3}² = ${ans}.`,
        sig: `c5-ch7-pat-${start}`,
      };
    },
    // Ch.8 Mapping Your Way
    () => {
      const scale = pick([10, 15, 20, 25]);
      const cm = randInt(3, 8);
      const ans = scale * cm;
      const opt = buildNumericOptions(ans, [scale, -scale, 10, -10, 5], (v) => `${v} km`);
      return {
        topic: "Ch.8 Mapping Scale",
        prompt: `On a race circuit map, 1 cm equals ${scale} km. What actual distance is ${cm} cm on the map?`,
        ...opt,
        explanation: `Multiply by map scale: ${cm} × ${scale} = ${ans} km.`,
        sig: `c5-ch8-map-${scale}-${cm}`,
      };
    },
    // Ch.9 Boxes & Sketches (3D Cube facts)
    () => {
      const qList = [
        { p: "How many faces does a cube have?", a: 6, exp: "A cube has 6 flat square faces." },
        { p: "How many edges does a cuboid (box) have?", a: 12, exp: "A cuboid has 12 straight edges." },
        { p: "How many corners (vertices) does a cube have?", a: 8, exp: "A cube has 8 corners (4 top + 4 bottom)." },
      ];
      const item = pick(qList);
      const opt = buildNumericOptions(item.a, [-2, 2, 4, -4, 6]);
      return {
        topic: "Ch.9 Boxes & 3D Shapes",
        prompt: item.p,
        ...opt,
        explanation: item.exp,
        sig: `c5-ch9-box-${item.a}`,
      };
    },
    // Ch.10 Tenths & Hundredths (Decimals)
    () => {
      const a = randInt(125, 680) / 100;
      const b = randInt(115, 420) / 100;
      const ans = Math.round((a + b) * 100) / 100;
      const opt = buildNumericOptions(ans, [-1, 1, 0.5, -0.5, 0.25, -0.25], (v) => `₹${v.toFixed(2)}`);
      return {
        topic: "Ch.10 Tenths & Hundredths",
        prompt: `Add the amounts: ₹${a.toFixed(2)} + ₹${b.toFixed(2)}`,
        ...opt,
        explanation: `Align decimal points: ${a.toFixed(2)} + ${b.toFixed(2)} = ₹${ans.toFixed(2)}.`,
        sig: `c5-ch10-dec-${a}-${b}`,
      };
    },
    // Ch.13 Ways to Multiply & Divide
    () => {
      const d = randInt(6, 15);
      const q = randInt(12, 34);
      const total = d * q;
      const opt = buildNumericOptions(q, [-2, -1, 1, 2, 3, -3]);
      return {
        topic: "Ch.13 Multiplication & Division",
        prompt: `${total} race flags are shared equally across ${d} track sectors. How many per sector?`,
        ...opt,
        explanation: `${total} ÷ ${d} = ${q}.`,
        sig: `c5-ch13-div-${total}-${d}`,
      };
    },
    // Ch.14 How Big? How Heavy? (Cuboid Volume)
    () => {
      const l = randInt(3, 8);
      const w = randInt(2, 5);
      const h = randInt(2, 4);
      const ans = l * w * h;
      const opt = buildNumericOptions(ans, [l * w, -l * w, 4, -4, 6, -6], (v) => `${v} cm³`);
      return {
        topic: "Ch.14 Cuboid Volume",
        prompt: `How many 1-cm³ unit cubes fill a box measuring ${l} cm × ${w} cm × ${h} cm?`,
        ...opt,
        explanation: `Volume = ${l} × ${w} × ${h} = ${ans} unit cubes (cm³).`,
        sig: `c5-ch14-vol-${l}-${w}-${h}`,
      };
    },
  ];

  // ==================== LEVEL 2: CLASS 6 (NCERT CLASS 6 COMPLETE) ====================
  const class6Generators = [
    // Ch.1 Knowing Our Numbers (Estimation / Conversion)
    () => {
      const km = randInt(3, 14);
      const m = randInt(150, 850);
      const ans = km * 1000 + m;
      const opt = buildNumericOptions(ans, [100, -100, 1000, -1000, 500], (v) => `${v} m`);
      return {
        topic: "Ch.1 Knowing Numbers",
        prompt: `Convert a circuit length of ${km} km ${m} m completely into metres.`,
        ...opt,
        explanation: `1 km = 1,000 m, so ${km} × 1000 + ${m} = ${ans} m.`,
        sig: `c6-ch1-km-${km}-${m}`,
      };
    },
    // Ch.2 Whole Numbers (Distributive property)
    () => {
      const a = randInt(5, 14);
      const b = randInt(4, 9);
      const c = randInt(2, 8);
      const ans = a * (b + c);
      const opt = buildNumericOptions(ans, [a * b + c - ans, a + b + c - ans, a, -a, 6]);
      return {
        topic: "Ch.2 Whole Numbers",
        prompt: `Using the distributive property, evaluate: ${a} × ${b} + ${a} × ${c}`,
        ...opt,
        explanation: `${a} × (${b} + ${c}) = ${a} × ${b + c} = ${ans}.`,
        sig: `c6-ch2-dist-${a}-${b}-${c}`,
      };
    },
    // Ch.3 Playing with Numbers (Divisibility rules)
    () => {
      const m1 = pick([12, 16, 18, 24, 30, 36]);
      const m2 = pick([18, 20, 24, 32, 40].filter((v) => v !== m1));
      const h = gcd(m1, m2);
      const opt = buildNumericOptions(h, [-1, 1, 2, -2, 4, lcm(m1, m2) - h]);
      return {
        topic: "Ch.3 HCF & LCM",
        prompt: `Find the Highest Common Factor (HCF) of ${m1} and ${m2}.`,
        ...opt,
        explanation: `The greatest number dividing both ${m1} and ${m2} evenly is ${h}.`,
        sig: `c6-ch3-hcf-${m1}-${m2}`,
      };
    },
    // Ch.3 Divisibility by 3 & 9
    () => {
      const digits = [randInt(2, 7), randInt(1, 8), randInt(1, 7)];
      const sum = digits[0] + digits[1] + digits[2];
      const ansDigit = (9 - (sum % 9)) % 9;
      const opt = buildNumericOptions(ansDigit, [1, -1, 2, 3, 4]);
      return {
        topic: "Ch.3 Divisibility by 9",
        prompt: `Find the smallest missing digit (*) so the number ${digits[0]}${digits[1]}*${digits[2]} is divisible by 9.`,
        ...opt,
        explanation: `Sum of known digits = ${sum}. Next multiple of 9 gives missing digit ${ansDigit}.`,
        sig: `c6-ch3-div9-${digits.join("")}`,
      };
    },
    // Ch.4 Basic Geometrical Ideas (Circles & Polygons)
    () => {
      const r = randInt(7, 24);
      const ans = 2 * r;
      const opt = buildNumericOptions(ans, [-r, 2, -2, 4, -4], (v) => `${v} cm`);
      return {
        topic: "Ch.4 Circles & Geometry",
        prompt: `A wheel rim has a radius of ${r} cm. What is its diameter?`,
        ...opt,
        explanation: `Diameter = 2 × radius = 2 × ${r} = ${ans} cm.`,
        sig: `c6-ch4-diam-${r}`,
      };
    },
    // Ch.5 Understanding Elementary Shapes (Triangle Angle Sum)
    () => {
      const a1 = randInt(35, 75);
      const a2 = randInt(35, 75);
      const ans = 180 - a1 - a2;
      const opt = buildNumericOptions(ans, [-10, 10, -5, 5, 15], (v) => `${v}°`);
      return {
        topic: "Ch.5 Elementary Shapes",
        prompt: `Two angles of a triangle are ${a1}° and ${a2}°. Find the third angle.`,
        ...opt,
        explanation: `Triangle angle sum is 180°: 180° - (${a1}° + ${a2}°) = ${ans}°.`,
        sig: `c6-ch5-tri-${a1}-${a2}`,
      };
    },
    // Ch.6 Integers
    () => {
      const t1 = randInt(-14, -3);
      const drop = randInt(4, 15);
      const ans = t1 - drop;
      const opt = buildNumericOptions(ans, [drop * 2, -2, 2, -4, 4, 1], (v) => `${v}°C`, true);
      return {
        topic: "Ch.6 Integers",
        prompt: `Track temperature at night is ${t1}°C and drops by ${drop}°C. What is the new temperature?`,
        ...opt,
        explanation: `Moving ${drop} units left from ${t1}: (${t1}) - ${drop} = ${ans}°C.`,
        sig: `c6-ch6-temp-${t1}-${drop}`,
      };
    },
    // Ch.7 Fractions (Unlike Addition)
    () => {
      const d1 = pick([2, 3, 4, 5]);
      const d2 = pick([3, 4, 6]);
      const n1 = randInt(1, d1 - 1);
      const n2 = randInt(1, d2 - 1);
      const cd = lcm(d1, d2);
      const sumN = n1 * (cd / d1) + n2 * (cd / d2);
      const ans = simplifyFraction(sumN, cd);
      const opt = buildStringOptions(ans, [
        `${n1 + n2}/${d1 + d2}`,
        simplifyFraction(sumN + 1, cd),
        simplifyFraction(Math.max(1, sumN - 1), cd),
        `${sumN}/${cd + 2}`,
      ]);
      return {
        topic: "Ch.7 Fractions",
        prompt: `Add and simplify: ${n1}/${d1} + ${n2}/${d2}`,
        ...opt,
        explanation: `With LCM denominator ${cd}: ${n1 * (cd / d1)}/${cd} + ${n2 * (cd / d2)}/${cd} = ${ans}.`,
        sig: `c6-ch7-add-${n1}-${d1}-${n2}-${d2}`,
      };
    },
    // Ch.8 Decimals
    () => {
      const a = randInt(14, 55) / 10;
      const b = randInt(3, 9);
      const ans = Math.round(a * b * 10) / 10;
      const opt = buildNumericOptions(ans, [-1, 1, 0.5, -0.5, 2, -2], (v) => v.toFixed(1));
      return {
        topic: "Ch.8 Decimals",
        prompt: `Multiply: ${a.toFixed(1)} × ${b}`,
        ...opt,
        explanation: `${a.toFixed(1)} × ${b} = ${ans.toFixed(1)}.`,
        sig: `c6-ch8-mul-${a}-${b}`,
      };
    },
    // Ch.9 Data Handling (Arithmetic Mean)
    () => {
      const n1 = randInt(10, 20);
      const n2 = n1 + 4;
      const n3 = n1 + 8;
      const n4 = n1 + 12;
      const mean = (n1 + n2 + n3 + n4) / 4;
      const opt = buildNumericOptions(mean, [-2, 2, -1, 1, 4, -4]);
      return {
        topic: "Ch.9 Data Handling · Mean",
        prompt: `Find the mean (average) of points scored across 4 sprints: ${n1}, ${n2}, ${n3}, ${n4}.`,
        ...opt,
        explanation: `Mean = (${n1} + ${n2} + ${n3} + ${n4}) ÷ 4 = ${(n1 + n2 + n3 + n4)} ÷ 4 = ${mean}.`,
        sig: `c6-ch9-mean-${n1}`,
      };
    },
    // Ch.10 Mensuration (Regular Hexagon/Pentagon Perimeter)
    () => {
      const shape = pick([
        { name: "regular pentagon", sides: 5 },
        { name: "regular hexagon", sides: 6 },
        { name: "equilateral triangle", sides: 3 },
      ]);
      const side = randInt(5, 16);
      const ans = shape.sides * side;
      const opt = buildNumericOptions(ans, [side, -side, 4, -4, 6], (v) => `${v} cm`);
      return {
        topic: "Ch.10 Mensuration",
        prompt: `Find the perimeter of a ${shape.name} whose each side measures ${side} cm.`,
        ...opt,
        explanation: `Perimeter = ${shape.sides} × ${side} = ${ans} cm.`,
        sig: `c6-ch10-poly-${shape.sides}-${side}`,
      };
    },
    // Ch.11 Algebra (Expressions)
    () => {
      const m = randInt(3, 7);
      const c = randInt(2, 12);
      const n = randInt(4, 11);
      const ans = m * n + c;
      const opt = buildNumericOptions(ans, [-m, m, -c, c, 2, -2]);
      return {
        topic: "Ch.11 Algebra",
        prompt: `A matchstick pattern uses (${m}n + ${c}) sticks for step n. How many sticks for n = ${n}?`,
        ...opt,
        explanation: `Substitute n = ${n}: ${m} × ${n} + ${c} = ${m * n} + ${c} = ${ans}.`,
        sig: `c6-ch11-alg-${m}-${c}-${n}`,
      };
    },
    // Ch.12 Ratio & Proportion (Unitary Method)
    () => {
      const pairs = [
        [2, 3], [3, 4], [2, 5], [3, 5], [4, 5], [3, 7], [5, 6], [5, 8],
      ];
      const [a, b] = pick(pairs);
      const k = randInt(3, 9);
      const ans = `${a}:${b}`;
      const opt = buildStringOptions(ans, [`${b}:${a}`, `${a + 1}:${b}`, `${a}:${b + 1}`, `${a * 2}:${b}`]);
      return {
        topic: "Ch.12 Ratio & Proportion",
        prompt: `Express the ratio ${a * k} : ${b * k} in its simplest form.`,
        ...opt,
        explanation: `Divide both terms by ${k}: ${ans}.`,
        sig: `c6-ch12-rat-${a}-${b}-${k}`,
      };
    },
  ];

  // ==================== LEVEL 3: CLASS 7 (NCERT CLASS 7 COMPLETE) ====================
  const class7Generators = [
    // Ch.1 Integers
    () => {
      const a = randInt(-12, -3);
      const b = randInt(-9, -2);
      const c = randInt(4, 15);
      const ans = a * b - c;
      const opt = buildNumericOptions(ans, [-a * b * 2, 4, -4, 6, -6, 10], (v) => String(v), true);
      return {
        topic: "Ch.1 Integers",
        prompt: `Evaluate: (${a}) × (${b}) - ${c}`,
        ...opt,
        explanation: `(${a}) × (${b}) = ${a * b}. Subtract ${c}: ${a * b} - ${c} = ${ans}.`,
        sig: `c7-ch1-int-${a}-${b}-${c}`,
      };
    },
    // Ch.2 Fractions & Decimals (Division)
    () => {
      const pairs = [
        [2, 3], [3, 4], [2, 5], [3, 5], [4, 5], [3, 7], [4, 7], [5, 6], [5, 7],
      ];
      const [n1, d1] = pick(pairs);
      const [n2, d2] = pick(pairs);
      const ans = simplifyFraction(n1 * d2, d1 * n2);
      const opt = buildStringOptions(ans, [
        simplifyFraction(n1 * n2, d1 * d2),
        simplifyFraction(d1 * n2, n1 * d2),
        simplifyFraction(n1 + n2, d1 + d2),
        simplifyFraction(n1 * d2 + 1, d1 * n2),
      ]);
      return {
        topic: "Ch.2 Fractions Division",
        prompt: `Divide and simplify: (${n1}/${d1}) ÷ (${n2}/${d2})`,
        ...opt,
        explanation: `Multiply by reciprocal: (${n1}/${d1}) × (${d2}/${n2}) = ${n1 * d2}/${d1 * n2} = ${ans}.`,
        sig: `c7-ch2-div-${n1}-${d1}-${n2}-${d2}`,
      };
    },
    // Ch.3 Data Handling (Median)
    () => {
      const base = randInt(11, 22);
      const arr = [base, base + 2, base + 5, base + 9, base + 14];
      const median = arr[2];
      const mean = Math.round((arr.reduce((s, v) => s + v, 0) / 5));
      const shuffled = shuffle(arr);
      const opt = buildNumericOptions(median, [mean - median, -2, 2, arr[1] - median, arr[3] - median]);
      return {
        topic: "Ch.3 Median",
        prompt: `Find the MEDIAN of the lap points: ${shuffled.join(", ")}`,
        ...opt,
        explanation: `Sorted in ascending order (${arr.join(", ")}), the middle value is ${median}.`,
        sig: `c7-ch3-med-${base}`,
      };
    },
    // Ch.4 Simple Equations
    () => {
      const a = randInt(2, 6);
      const x = randInt(4, 13);
      const b = randInt(3, 12);
      const rhs = a * (x + b);
      const opt = buildNumericOptions(x, [-2, -1, 1, 2, 3, -3]);
      return {
        topic: "Ch.4 Simple Equations",
        prompt: `Solve for x: ${a}(x + ${b}) = ${rhs}`,
        ...opt,
        explanation: `Divide by ${a}: x + ${b} = ${rhs / a}, so x = ${rhs / a} - ${b} = ${x}.`,
        sig: `c7-ch4-eq-${a}-${x}-${b}`,
      };
    },
    // Ch.5 Lines & Angles (Complementary / Supplementary)
    () => {
      const isSupp = Math.random() < 0.5;
      const theta = randInt(25, 78);
      const total = isSupp ? 180 : 90;
      const ans = total - theta;
      const opt = buildNumericOptions(ans, [90 - theta - ans, 10, -10, 5, -5], (v) => `${v}°`);
      return {
        topic: "Ch.5 Lines & Angles",
        prompt: `Find the ${isSupp ? "supplementary" : "complementary"} angle of ${theta}°.`,
        ...opt,
        explanation: `${isSupp ? "Supplementary" : "Complementary"} angles add up to ${total}°: ${total}° - ${theta}° = ${ans}°.`,
        sig: `c7-ch5-${isSupp ? "s" : "c"}-${theta}`,
      };
    },
    // Ch.6 The Triangle and its Properties (Exterior Angle Property)
    () => {
      const a = randInt(35, 72);
      const b = randInt(40, 78);
      const ans = a + b;
      const opt = buildNumericOptions(ans, [180 - ans, -10, 10, 5, -5], (v) => `${v}°`);
      return {
        topic: "Ch.6 Triangle Exterior Angle",
        prompt: `The two opposite interior angles of a triangle are ${a}° and ${b}°. Find the exterior angle.`,
        ...opt,
        explanation: `Exterior angle equals sum of opposite interior angles: ${a}° + ${b}° = ${ans}°.`,
        sig: `c7-ch6-ext-${a}-${b}`,
      };
    },
    // Ch.8 Comparing Quantities (Simple Interest PTR/100)
    () => {
      const p = pick([500, 800, 1000, 1200, 1500, 2000]);
      const r = pick([4, 5, 6, 8, 10]);
      const t = randInt(2, 4);
      const si = (p * r * t) / 100;
      const opt = buildNumericOptions(si, [p / 10, -20, 20, 50, -50], (v) => `₹${v}`);
      return {
        topic: "Ch.8 Simple Interest",
        prompt: `Find the Simple Interest on ₹${p} at ${r}% per annum for ${t} years.`,
        ...opt,
        explanation: `SI = (P × R × T) ÷ 100 = (${p} × ${r} × ${t}) ÷ 100 = ₹${si}.`,
        sig: `c7-ch8-si-${p}-${r}-${t}`,
      };
    },
    // Ch.8 Profit / Loss %
    () => {
      const cp = pick([200, 400, 500, 800]);
      const profitPct = pick([10, 15, 20, 25]);
      const profit = (cp * profitPct) / 100;
      const sp = cp + profit;
      const opt = buildNumericOptions(profitPct, [-5, 5, 10, -10, 8], (v) => `${v}%`);
      return {
        topic: "Ch.8 Profit Percentage",
        prompt: `A racing helmet bought for ₹${cp} is sold for ₹${sp}. What is the profit percentage?`,
        ...opt,
        explanation: `Profit = ₹${profit}. Profit % = (${profit} ÷ ${cp}) × 100 = ${profitPct}%.`,
        sig: `c7-ch8-prof-${cp}-${profitPct}`,
      };
    },
    // Ch.9 Rational Numbers
    () => {
      const d = pick([4, 5, 6, 8]);
      const a = randInt(-9, -2);
      const b = randInt(3, 11);
      const ans = simplifyFraction(a + b, d);
      const opt = buildStringOptions(ans, [
        simplifyFraction(a - b, d),
        simplifyFraction(Math.abs(a) + b, d),
        simplifyFraction(a + b + 1, d),
      ]);
      return {
        topic: "Ch.9 Rational Numbers",
        prompt: `Simplify: (${a}/${d}) + (${b}/${d})`,
        ...opt,
        explanation: `(${a} + ${b})/${d} = ${a + b}/${d} = ${ans}.`,
        sig: `c7-ch9-rat-${a}-${b}-${d}`,
      };
    },
    // Ch.11 Perimeter & Area (Circle Circumference & Area using pi=22/7)
    () => {
      const mult = randInt(1, 3);
      const r = 7 * mult;
      const ans = 2 * 22 * mult;
      const opt = buildNumericOptions(ans, [154 * mult * mult - ans, 11, -11, 22, -22], (v) => `${v} cm`);
      return {
        topic: "Ch.11 Circle Circumference",
        prompt: `Find the circumference of a circular wheel with radius ${r} cm (take π = 22/7).`,
        ...opt,
        explanation: `Circumference = 2πr = 2 × (22/7) × ${r} = ${ans} cm.`,
        sig: `c7-ch11-circ-${r}`,
      };
    },
    // Ch.11 Triangle / Parallelogram Area
    () => {
      const b = randInt(8, 22);
      const h = randInt(4, 14);
      const ans = b * h;
      const opt = buildNumericOptions(ans, [Math.round((b * h) / 2) - ans, 8, -8, 12, -12], (v) => `${v} cm²`);
      return {
        topic: "Ch.11 Parallelogram Area",
        prompt: `Find the area of a parallelogram with base ${b} cm and height ${h} cm.`,
        ...opt,
        explanation: `Area = base × height = ${b} × ${h} = ${ans} cm².`,
        sig: `c7-ch11-para-${b}-${h}`,
      };
    },
    // Ch.12 Algebraic Expressions
    () => {
      const a = randInt(2, 5);
      const b = randInt(3, 7);
      const x = randInt(2, 4);
      const ans = a * x * x - b * x;
      const opt = buildNumericOptions(ans, [-4, 4, a * x + b - ans, 6, -6], (v) => String(v), true);
      return {
        topic: "Ch.12 Algebraic Expressions",
        prompt: `Evaluate ${a}x² - ${b}x when x = ${x}.`,
        ...opt,
        explanation: `${a}(${x})² - ${b}(${x}) = ${a * x * x} - ${b * x} = ${ans}.`,
        sig: `c7-ch12-eval-${a}-${b}-${x}`,
      };
    },
    // Ch.13 Exponents & Powers
    () => {
      const base = pick([2, 3]);
      const p1 = randInt(2, 4);
      const p2 = randInt(1, 3);
      const ansPow = p1 + p2;
      const ansVal = Math.pow(base, ansPow);
      const opt = buildNumericOptions(ansVal, [
        Math.pow(base, p1 * p2) - ansVal,
        base,
        -base,
        Math.pow(base, ansPow - 1) - ansVal,
      ]);
      return {
        topic: "Ch.13 Exponents & Powers",
        prompt: `Find the value of ${base}^${p1} × ${base}^${p2}`,
        ...opt,
        explanation: `By a^m × a^n = a^(m+n): ${base}^(${p1}+${p2}) = ${base}^${ansPow} = ${ansVal}.`,
        sig: `c7-ch13-exp-${base}-${p1}-${p2}`,
      };
    },
    // Ch.15 Visualizing Solid Shapes + Speed Distance Time
    () => {
      const speed = pick([60, 75, 80, 90, 120]);
      const t = randInt(2, 5);
      const d = speed * t;
      const opt = buildNumericOptions(d, [speed, -speed, 20, -20, 40], (v) => `${v} km`);
      return {
        topic: "Speed, Distance & Time",
        prompt: `A racing hypercar travels at ${speed} km/h for ${t} hours. Total distance?`,
        ...opt,
        explanation: `Distance = Speed × Time = ${speed} × ${t} = ${d} km.`,
        sig: `c7-sdt-${speed}-${t}`,
      };
    },
  ];

  // ==================== LEVEL 4: CLASS 8 (NCERT CLASS 8 COMPLETE) ====================
  const class8Generators = [
    // Ch.1 Rational Numbers (Multiplicative inverse / property)
    () => {
      const p = pick([-5, -4, -3, 3, 5, 7]);
      const q = pick([4, 7, 8, 9, 11]);
      const ans = `${p < 0 ? "-" : ""}${q}/${Math.abs(p)}`;
      const opt = buildStringOptions(ans, [
        `${p}/${q}`,
        `${p < 0 ? "" : "-"}${q}/${Math.abs(p)}`,
        `${q - 1}/${Math.abs(p)}`,
      ]);
      return {
        topic: "Ch.1 Rational Numbers",
        prompt: `What is the multiplicative inverse (reciprocal) of ${p}/${q}?`,
        ...opt,
        explanation: `Flipping numerator and denominator (keeping the sign) gives ${ans}, because their product is 1.`,
        sig: `c8-ch1-rec-${p}-${q}`,
      };
    },
    // Ch.2 Linear Equations in One Variable
    () => {
      const a = randInt(4, 9);
      const c = randInt(1, a - 1);
      const x = randInt(2, 12);
      const b = randInt(2, 12);
      const d = (a - c) * x + b;
      const opt = buildNumericOptions(x, [-2, -1, 1, 2, 3, -3]);
      return {
        topic: "Ch.2 Linear Equations",
        prompt: `Solve for x: ${a}x + ${b} = ${c}x + ${d}`,
        ...opt,
        explanation: `(${a} - ${c})x = ${d} - ${b} => ${a - c}x = ${d - b} => x = ${x}.`,
        sig: `c8-ch2-lin-${a}-${c}-${x}-${b}`,
      };
    },
    // Ch.3 Understanding Quadrilaterals (Polygon angles / Parallelogram)
    () => {
      const n = pick([5, 6, 8, 9, 10, 12]);
      const ext = 360 / n;
      const opt = buildNumericOptions(ext, [-10, 10, -6, 6, ((n - 2) * 180) / n - ext], (v) => `${v}°`);
      return {
        topic: "Ch.3 Polygons",
        prompt: `What is each EXTERIOR angle of a regular ${n}-sided polygon?`,
        ...opt,
        explanation: `Sum of all exterior angles is 360°, so each angle = 360° ÷ ${n} = ${ext}°.`,
        sig: `c8-ch3-ext-${n}`,
      };
    },
    // Ch.5 Data Handling (Pie Chart Angle / Probability)
    () => {
      const total = 36;
      const part = pick([6, 9, 12, 15, 18]);
      const deg = (part * 360) / total;
      const opt = buildNumericOptions(deg, [-15, 15, -30, 30, 10], (v) => `${v}°`);
      return {
        topic: "Ch.5 Data Handling · Pie Chart",
        prompt: `Out of ${total} racers, ${part} chose Bugatti. Find the central angle for Bugatti on a pie chart.`,
        ...opt,
        explanation: `Central angle = (${part}/${total}) × 360° = ${deg}°.`,
        sig: `c8-ch5-pie-${part}`,
      };
    },
    // Ch.6 & 7 Squares & Cubes
    () => {
      const a = randInt(12, 26);
      const b = randInt(4, 10);
      const ans = a * a - b * b;
      const opt = buildNumericOptions(ans, [2 * b, -2 * b, (a - b) * (a - b) - ans, 12]);
      return {
        topic: "Ch.6 Squares & Identities",
        prompt: `Using algebraic identities, evaluate: ${a}² - ${b}²`,
        ...opt,
        explanation: `a² - b² = (a + b)(a - b) = ${a + b} × ${a - b} = ${ans}.`,
        sig: `c8-ch6-sqdiff-${a}-${b}`,
      };
    },
    () => {
      const n = randInt(4, 11);
      const cube = n * n * n;
      const opt = buildNumericOptions(n, [-2, -1, 1, 2, 3]);
      return {
        topic: "Ch.7 Cubes & Cube Roots",
        prompt: `Find the cube root of ${cube} (∛${cube}).`,
        ...opt,
        explanation: `${n} × ${n} × ${n} = ${cube}, so ∛${cube} = ${n}.`,
        sig: `c8-ch7-cbrt-${n}`,
      };
    },
    // Ch.8 Comparing Quantities (Compound Interest Annually!)
    () => {
      const p = pick([1000, 2000, 4000, 5000]);
      const r = pick([10, 20]);
      // Formula: Amount for 2 years = P * (1 + r/100)^2
      const amt = (p * (100 + r) * (100 + r)) / 10000;
      const ci = amt - p;
      const si = (p * r * 2) / 100;
      const opt = buildNumericOptions(ci, [si - ci, amt - ci, -50, 50, 100], (v) => `₹${v}`);
      return {
        topic: "Ch.8 Compound Interest",
        prompt: `Find the Compound Interest on ₹${p} for 2 years at ${r}% p.a., compounded annually.`,
        ...opt,
        explanation: `Amount = ₹${p}×(1.${r === 10 ? "1" : "2"})² = ₹${amt}. CI = ₹${amt} - ₹${p} = ₹${ci}.`,
        sig: `c8-ch8-ci-${p}-${r}`,
      };
    },
    // Ch.9 Algebraic Expressions & Identities
    () => {
      const x = randInt(4, 9);
      const a = randInt(2, 5);
      const ans = (x - a) * (x - a);
      const opt = buildNumericOptions(ans, [x * x - a * a - ans, 2 * a, -2 * a, 8, -8]);
      return {
        topic: "Ch.9 Algebraic Identities",
        prompt: `If x = ${x} and y = ${a}, find the value of x² - 2xy + y².`,
        ...opt,
        explanation: `x² - 2xy + y² = (x - y)² = (${x} - ${a})² = ${(x - a)}² = ${ans}.`,
        sig: `c8-ch9-id-${x}-${a}`,
      };
    },
    // Ch.10 Visualising Solid Shapes (Euler's Formula F + V = E + 2)
    () => {
      const f = pick([5, 6, 7, 8, 10]);
      const v = pick([5, 6, 8, 10, 12]);
      const e = f + v - 2;
      const opt = buildNumericOptions(e, [-2, 2, 1, -1, 4]);
      return {
        topic: "Ch.10 Euler's Formula",
        prompt: `A solid polyhedron has ${f} faces and ${v} vertices. Using Euler's formula (F + V - E = 2), find E.`,
        ...opt,
        explanation: `E = F + V - 2 = ${f} + ${v} - 2 = ${e} edges.`,
        sig: `c8-ch10-euler-${f}-${v}`,
      };
    },
    // Ch.11 Mensuration (Trapezium & Rhombus Area)
    () => {
      const a = randInt(8, 16);
      const b = randInt(6, 14);
      const h = pick([4, 6, 8, 10]);
      const ans = ((a + b) * h) / 2;
      const opt = buildNumericOptions(ans, [(a + b) * h - ans, 8, -8, 12, -12], (v) => `${v} cm²`);
      return {
        topic: "Ch.11 Mensuration · Trapezium",
        prompt: `Find the area of a trapezium whose parallel sides are ${a} cm & ${b} cm and height is ${h} cm.`,
        ...opt,
        explanation: `Area = ½ × (${a} + ${b}) × ${h} = ${ans} cm².`,
        sig: `c8-ch11-trap-${a}-${b}-${h}`,
      };
    },
    // Ch.12 Exponents & Powers (Negative Exponents)
    () => {
      const [p, q] = pick([
        [2, 3], [2, 5], [3, 4], [3, 5], [4, 5], [3, 7],
      ]);
      const res = `${q * q}/${p * p}`;
      const opt = buildStringOptions(res, [
        `${p * p}/${q * q}`,
        `${q}/${p}`,
        `${(q * q) + 1}/${p * p}`,
        `${q * 2}/${p * 2}`,
      ]);
      return {
        topic: "Ch.12 Negative Exponents",
        prompt: `Evaluate: (${p}/${q})⁻²`,
        ...opt,
        explanation: `A negative exponent inverts the fraction: (${q}/${p})² = ${res}.`,
        sig: `c8-ch12-neg-${p}-${q}`,
      };
    },
    // Ch.13 Direct & Inverse Proportions + Speed Conversion
    () => {
      const m1 = pick([4, 6, 8, 9, 10]);
      const d1 = pick([6, 8, 9, 12]);
      const prod = m1 * d1;
      const m2 = pick([2, 3, 4, 6, 12].filter((k) => prod % k === 0 && k !== m1));
      const d2 = prod / m2;
      const opt = buildNumericOptions(d2, [-2, 2, 4, -4, 3]);
      return {
        topic: "Ch.13 Inverse Proportion",
        prompt: `If ${m1} pit engineers tune a car in ${d1} minutes, how many minutes will ${m2} engineers take?`,
        ...opt,
        explanation: `Inverse proportion (x₁y₁ = x₂y₂): ${m1} × ${d1} ÷ ${m2} = ${d2} minutes.`,
        sig: `c8-ch13-inv-${m1}-${d1}-${m2}`,
      };
    },
    // Ch.13 Speed Conversion m/s -> km/h
    () => {
      const mps = pick([15, 20, 25, 30, 35, 45]);
      const kmh = (mps * 18) / 5;
      const opt = buildNumericOptions(kmh, [18, -18, 10, -10, 12], (v) => `${v} km/h`);
      return {
        topic: "Ch.13 Speed & Time",
        prompt: `Convert a telemetry speed of ${mps} m/s into km/h.`,
        ...opt,
        explanation: `Multiply m/s by 18/5: ${mps} × (18/5) = ${kmh} km/h.`,
        sig: `c8-ch13-spd-${mps}`,
      };
    },
    // Ch.14 Factorisation & Ch.15 Coordinate Graphs
    () => {
      const x = randInt(-9, 9) || 4;
      const y = randInt(-9, 9) || -5;
      const askXAxis = Math.random() < 0.5;
      const ans = askXAxis ? Math.abs(y) : Math.abs(x);
      const opt = buildNumericOptions(ans, [Math.abs(x) - ans + (ans === Math.abs(x) ? 2 : 0), 1, 2, 3]);
      return {
        topic: "Ch.15 Coordinate Graphs",
        prompt: `What is the perpendicular distance of the point (${x}, ${y}) from the ${askXAxis ? "x-axis" : "y-axis"}?`,
        ...opt,
        explanation: `Distance from the ${askXAxis ? "x-axis is |y|" : "y-axis is |x|"} = ${ans} units.`,
        sig: `c8-ch15-coord-${x}-${y}-${askXAxis ? "x" : "y"}`,
      };
    },
  ];

  const GENERATORS = {
    1: class5Generators,
    2: class6Generators,
    3: class7Generators,
    4: class8Generators,
  };

  class MathQuestionBank {
    constructor() {
      this.usedSignatures = new Set();
      this.usedTopicsThisRace = new Set();
    }

    resetSession() {
      this.usedSignatures.clear();
      this.usedTopicsThisRace.clear();
    }

    resetRaceTopics() {
      this.usedTopicsThisRace.clear();
    }

    getLevelInfo(level) {
      return LEVEL_INFO[level] || LEVEL_INFO[1];
    }

    nextQuestion(level, topicIndexHint = null) {
      const lvl = GENERATORS[level] ? level : 1;
      const gens = GENERATORS[lvl];
      let chosen = null;

      for (let attempt = 0; attempt < 48; attempt++) {
        const gen =
          attempt === 0 && topicIndexHint !== null
            ? gens[topicIndexHint % gens.length]
            : pick(gens);
        const q = gen();
        const topicFresh = !this.usedTopicsThisRace.has(q.topic) || attempt >= 28;
        if (!this.usedSignatures.has(q.sig) && topicFresh) {
          chosen = q;
          break;
        }
        if (!this.usedSignatures.has(q.sig)) {
          chosen = q;
        } else if (!chosen) {
          chosen = q;
        }
      }

      if (chosen) {
        this.usedSignatures.add(chosen.sig);
        this.usedTopicsThisRace.add(chosen.topic);
      }

      return {
        level: lvl,
        levelName: LEVEL_INFO[lvl].name,
        timeLimit: LEVEL_INFO[lvl].timeLimit,
        ...chosen,
      };
    }
  }

  global.ApexMathBank = {
    LEVEL_INFO,
    MathQuestionBank,
  };
})(window);
