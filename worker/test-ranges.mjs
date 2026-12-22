// The limits of every blood pressure category. Run: node worker/test-ranges.mjs
import assert from 'node:assert/strict';
import '../health-ranges.js';
const { bpStatus, pulseStatus, glucoseStatus } = globalThis.MHJHealth;
for (const [s, d, k] of [[120, 80, 'normal'], [90, 60, 'normal'], [121, 80, 'elevated'], [129, 79, 'elevated'], [120, 81, 'stage1'], [130, 80, 'stage1'], [139, 89, 'stage1'], [140, 80, 'stage2'], [120, 90, 'stage2'], [180, 120, 'stage2'], [181, 80, 'severe'], [120, 121, 'severe'], [89, 70, 'low'], [110, 59, 'low']]) assert.equal(bpStatus(s, d).key, k, `${s}/${d}`);
for (const [p, k] of [[39, 'veryLow'], [40, 'low'], [59, 'low'], [60, 'normal'], [100, 'normal'], [101, 'high'], [120, 'high'], [121, 'veryHigh']]) assert.equal(pulseStatus(p).key, k, `pulse ${p}`);
for (const [v, c, k] of [[53, 'fasting', 'veryLow'], [69, 'fasting', 'low'], [70, 'fasting', 'normal'], [99, 'fasting', 'normal'], [100, 'fasting', 'prediabetes'], [125, 'fasting', 'prediabetes'], [126, 'fasting', 'diabetes'], [79, 'pre_meal', 'below'], [80, 'pre_meal', 'target'], [130, 'pre_meal', 'target'], [131, 'pre_meal', 'above'], [181, 'pre_meal', 'high'], [139, 'post_meal', 'normal'], [140, 'post_meal', 'prediabetes'], [200, 'post_meal', 'diabetes'], [139, 'bedtime', 'target'], [140, 'bedtime', 'high'], [200, 'random', 'diabetes']]) assert.equal(glucoseStatus(v, c, 'mg/dL').key, k, `${c} ${v}`);
console.log('ok  every limit of BP, pulse and glucose');
