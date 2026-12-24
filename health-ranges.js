/* =================================================================
   My Health Journal — Health ranges (one source for everything)
   Used by the app, the emails, the PDF report and the Worker.

   Blood pressure: the American Heart Association categories, with one choice
   of this app: exactly 120 systolic and exactly 80 diastolic still count as
   Normal (the AHA says "less than 120 and less than 80"). When systolic and
   diastolic fall in different categories, the HIGHER one counts.
   Pulse: American Heart Association, resting pulse 60 to 100. The steps below 40 and
   above 120 are the app's own.
   Glucose: the app's own categories and limits: Fasting, Pre Meal, Post Meal, Bedtime, Random.
   ================================================================= */
(function (root) {
  'use strict';

  // Text colour, pale background. Every pair passes 4.5:1 contrast.
  const TONES = {
    good:   { text: '#166534', bg: '#DCFCE7' },
    watch:  { text: '#854D0E', bg: '#FEF3C7' },
    raised: { text: '#6B3F00', bg: '#FFEDD5' },
    high:   { text: '#991B1B', bg: '#FEE2E2' },
    severe: { text: '#FFFFFF', bg: '#7F1D1D' },
    low:    { text: '#1E40AF', bg: '#DBEAFE' },
    none:   { text: '#5B6678', bg: '#EDF2F7' }
  };

  const make = (key, label, cls, tone, advice) => ({ key, label, class: cls, tone, advice: advice || '' });

  const EMERGENCY = 'If you also have chest pain, shortness of breath, weakness, numbness, or trouble seeing or speaking, call your emergency number now (1122 in Pakistan).';

  const BP = {
    none:   make('none', '--', 'status-none', 'none'),
    low:    make('low', 'Hypotension (Low)', 'status-hypotension', 'low', 'Sit or lie down, drink some water, and stand up slowly. Low readings are often harmless if you feel well. Tell your doctor if you feel dizzy or very tired. If you faint, are confused, or have cold, clammy skin and fast breathing, call your emergency number now (1122 in Pakistan).'),
    normal: make('normal', 'Normal', 'status-normal', 'good'),
    elevated: make('elevated', 'Elevated', 'status-elevated', 'watch', 'Slightly above normal. Keep measuring, use less salt and stay active.'),
    stage1: make('stage1', 'Stage 1 Hypertension', 'status-stage1', 'raised', 'Above the normal range. Measure on several days and show the numbers to your doctor.'),
    stage2: make('stage2', 'Stage 2 Hypertension', 'status-stage2', 'high', 'Talk to your doctor about this reading.'),
    severe: make('severe', 'Hypertensive Crisis', 'status-crisis', 'severe', 'Rest for a few minutes and measure again. If it is still this high, contact your doctor right away. ' + EMERGENCY)
  };

  const PULSE = {
    none:   make('none', '--', 'pulse-none', 'none'),
    veryLow: make('veryLow', 'Severe Bradycardia', 'pulse-brady-severe', 'high', 'Measure again. If it is still below 40, contact your doctor today. If you feel faint, have chest pain or cannot breathe well, call your emergency number now (1122 in Pakistan).'),
    low:    make('low', 'Low (Bradycardia)', 'pulse-brady', 'low', 'A pulse below 60 can be normal for fit people. Tell your doctor if you feel dizzy, weak or faint.'),
    normal: make('normal', 'Normal', 'pulse-normal', 'good'),
    high:   make('high', 'Mild Tachycardia', 'pulse-tachy-mild', 'raised', 'Rest and measure again. If your resting pulse stays above 100, talk to your doctor.'),
    veryHigh: make('veryHigh', 'Severe Tachycardia', 'pulse-tachy-severe', 'high', 'Rest for a few minutes and measure again. If it stays above 120, contact your doctor. If you feel faint, have chest pain or cannot breathe well, call your emergency number now (1122 in Pakistan).')
  };

  const GLUCOSE = {
    none:     make('none', '--', 'glucose-none', 'none'),
    veryLow:  make('veryLow', 'Hypoglycemia (Very Low)', 'glucose-low', 'severe', 'This is dangerously low. Take fast sugar now, such as juice or glucose tablets, and check again after 15 minutes. Do not drive. If the person is confused, faints or cannot swallow, do not give food or drink. Call your emergency number now (1122 in Pakistan).'),
    low:      make('low', 'Hypoglycemia (Low)', 'glucose-low', 'low', 'Take 15 g of fast sugar, such as half a glass of juice, and check again after 15 minutes. If it is still below 70 mg/dL, do it again. Then eat a small meal or snack.'),
    normal:   make('normal', 'Normoglycemia (Normal)', 'glucose-normal', 'good'),
    target:   make('target', 'Target Range', 'glucose-normal', 'good'),
    below:    make('below', 'Below Target', 'glucose-elevated', 'watch', 'A little below your target. Eat your meal soon and watch for shaking or sweating.'),
    above:    make('above', 'Above Target', 'glucose-elevated', 'watch', 'A little above your target. Tell your doctor if it happens often.'),
    prediabetes: make('prediabetes', 'Prediabetes', 'glucose-elevated', 'watch', 'One reading is not a diagnosis. Talk to your doctor if it happens often.'),
    diabetes: make('diabetes', 'Diabetes Range', 'glucose-high', 'high', 'Drink water and measure again later. One reading is not a diagnosis, so talk to your doctor about it. If it stays at 300 mg/dL (16.7 mmol/L) or more, or you vomit or cannot breathe well, get emergency help (1122 in Pakistan).'),
    high:     make('high', 'Hyperglycemia (High)', 'glucose-high', 'high', 'Drink water and measure again later. Talk to your doctor if your readings stay this high. If it stays at 300 mg/dL (16.7 mmol/L) or more, or you vomit or cannot breathe well, get emergency help (1122 in Pakistan).')
  };

  const GLUCOSE_CATEGORIES = ['fasting', 'pre_meal', 'post_meal', 'bedtime', 'random'];
  const GLUCOSE_LABELS = { fasting: 'Fasting', pre_meal: 'Pre-Meal', post_meal: 'Post-Meal', bedtime: 'Bedtime', random: 'Random' };
  const GLUCOSE_COLORS = { fasting: '#2563EB', pre_meal: '#0D9488', post_meal: '#C026A3', bedtime: '#9333EA', random: '#64748B' };

  // The healthy band drawn behind each chart, in mg/dL.
  const GLUCOSE_TARGETS = { fasting: [70, 100], pre_meal: [80, 130], post_meal: [70, 140], bedtime: [70, 140], random: [70, 140] };

  const num = v => {
    if (v === null || v === undefined || v === '') return null;
    const n = Number(v);
    return Number.isFinite(n) && n > 0 ? n : null;
  };

  function toMgDl(value, unit) {
    const n = num(value);
    if (n === null) return null;
    return unit === 'mmol/L' ? n * 18 : n;
  }

  function bpStatus(sysIn, diaIn) {
    const sys = num(sysIn), dia = num(diaIn);
    if (sys === null || dia === null) return BP.none;
    if (sys > 180 || dia > 120) return BP.severe;
    if (sys >= 140 || dia >= 90) return BP.stage2;
    if (sys >= 130 || dia > 80) return BP.stage1;
    if (sys > 120) return BP.elevated;
    if (sys < 90 || dia < 60) return BP.low;
    return BP.normal;
  }

  function pulseStatus(pulseIn) {
    const p = num(pulseIn);
    if (p === null) return PULSE.none;
    if (p > 120) return PULSE.veryHigh;
    if (p > 100) return PULSE.high;
    if (p < 40) return PULSE.veryLow;
    if (p < 60) return PULSE.low;
    return PULSE.normal;
  }

  function glucoseStatus(value, category, unit) {
    const v = toMgDl(value, unit);
    if (v === null || !GLUCOSE_CATEGORIES.includes(category)) return GLUCOSE.none;
    if (v < 54) return GLUCOSE.veryLow;
    if (v < 70) return GLUCOSE.low;
    if (category === 'pre_meal') return v < 80 ? GLUCOSE.below : v <= 130 ? GLUCOSE.target : v < 181 ? GLUCOSE.above : GLUCOSE.high;
    if (category === 'bedtime') return v < 140 ? GLUCOSE.target : GLUCOSE.high;
    if (category === 'fasting') return v < 100 ? GLUCOSE.normal : v < 126 ? GLUCOSE.prediabetes : GLUCOSE.diabetes;
    return v < 140 ? GLUCOSE.normal : v < 200 ? GLUCOSE.prediabetes : GLUCOSE.diabetes;
  }

  // Colour for plain text on a white page. The severe tone is white on dark red, so it needs its own.
  const textColor = status => (status.tone === 'severe' ? '#7F1D1D' : TONES[status.tone].text);

  // Low and high advice follows the CDC (15 g of sugar, 15 minutes; 300 mg/dL) and Mayo Clinic (low blood pressure) pages.
  // Shown on the "Reading ranges" page. [label, tone, range]
  const LOW_ROWS = [['Hypoglycemia (Very Low)', 'severe', 'Below 54', 'Below 3.0'], ['Hypoglycemia (Low)', 'low', '54 to < 70', '3.0 to < 3.89']];
  const DAY_ROWS = [...LOW_ROWS, ['Normoglycemia (Normal)', 'good', '70 to < 140', '3.89 to < 7.78'], ['Prediabetes', 'watch', '140 to < 200', '7.78 to < 11.11'], ['Diabetes Range', 'high', '200 or more', '11.11 or more']];
  const TABLES = {
    bp: [
      ['Hypotension (Low)', 'low', 'Below 90', 'or below 60'],
      ['Normal', 'good', '90 to 120', 'and 60 to 80'],
      ['Elevated', 'watch', '121 to 129', 'and 60 to 80'],
      ['Stage 1 Hypertension', 'raised', '130 to 139', 'or 81 to 89'],
      ['Stage 2 Hypertension', 'high', '140 to 180', 'or 90 to 120'],
      ['Hypertensive Crisis', 'severe', 'Above 180', 'or above 120']
    ],
    pulse: [
      ['Severe Bradycardia', 'high', 'Below 40'],
      ['Low (Bradycardia)', 'low', '40 to 59'],
      ['Normal', 'good', '60 to 100'],
      ['Mild Tachycardia', 'raised', '101 to 120'],
      ['Severe Tachycardia', 'high', 'Above 120']
    ],
    fasting: [...LOW_ROWS, ['Normoglycemia (Normal)', 'good', '70 to < 100', '3.89 to < 5.56'], ['Prediabetes', 'watch', '100 to < 126', '5.56 to < 7.00'], ['Diabetes Range', 'high', '126 or more', '7.00 or more']],
    pre_meal: [...LOW_ROWS, ['Below Target', 'watch', '70 to < 80', '3.89 to < 4.44'], ['Target Range', 'good', '80 to 130', '4.44 to 7.22'], ['Above Target', 'watch', '> 130 to < 181', '> 7.22 to < 10.06'], ['Hyperglycemia (High)', 'high', '181 or more', '10.06 or more']],
    post_meal: DAY_ROWS,
    bedtime: [...LOW_ROWS, ['Target Range', 'good', '70 to < 140', '3.89 to < 7.78'], ['Hyperglycemia (High)', 'high', '140 or more', '7.78 or more']],
    random: DAY_ROWS
  };

  const SOURCES = {
    bp: [
      ['American Heart Association: blood pressure categories', 'https://www.heart.org/en/health-topics/high-blood-pressure/understanding-blood-pressure-readings'],
      ['American Heart Association: 2025 guideline', 'https://professional.heart.org/en/science-news/2025-high-blood-pressure-guideline/top-things-to-know'],
      ['American Heart Association: low blood pressure', 'https://www.heart.org/en/health-topics/high-blood-pressure/the-facts-about-high-blood-pressure/low-blood-pressure-when-blood-pressure-is-too-low']
    ],
    pulse: [['American Heart Association: resting pulse', 'https://www.heart.org/en/health-topics/high-blood-pressure/the-facts-about-high-blood-pressure/all-about-heart-rate-pulse']],
    glucose: [
      ['American Diabetes Association: diagnosis', 'https://diabetes.org/about-diabetes/diagnosis'],
      ['American Diabetes Association: daily targets', 'https://diabetes.org/living-with-diabetes/treatment-care/checking-your-blood-sugar']
    ]
  };

  root.MHJHealth = {
    TONES, BP, PULSE, GLUCOSE, GLUCOSE_CATEGORIES, GLUCOSE_LABELS, GLUCOSE_COLORS, GLUCOSE_TARGETS, TABLES, SOURCES,
    toMgDl, bpStatus, pulseStatus, glucoseStatus, textColor
  };
})(globalThis);
