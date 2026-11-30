/* BodyBlueprint — pure logic (no DOM, no storage). Loaded by the browser as window.BBLogic
   and by Node (tests/logic.test.js) via require(). All values here are METRIC (kg, cm, ml). */
(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory();
  else root.BBLogic = factory();
})(typeof self !== 'undefined' ? self : this, function () {
  'use strict';

  const KG_LB = 2.20462, CM_IN = 0.393701;
  const LIMITS = { height: [50, 250], weight: [20, 400], age: [10, 100] }; // cm, kg, years

  const calcBMI = (kg, cm) => kg / Math.pow(cm / 100, 2);
  // Mifflin-St Jeor
  const calcBMR = (kg, cm, age, sex) => 10 * kg + 6.25 * cm - 5 * age + (sex === 'male' ? 5 : -161);
  const waterGoal = (kg) => Math.round((kg * 35) / 50) * 50; // ~35 ml per kg, rounded to 50 ml

  function whoCategory(bmi) {
    if (bmi < 18.5) return { name: 'Underweight', color: '#4da6ff' };
    if (bmi < 25) return { name: 'Normal', color: '#2dffa0' };
    if (bmi < 30) return { name: 'Overweight', color: '#ffc23d' };
    return { name: 'Obese', color: '#ff4d6d' };
  }

  /* sub-scores, each normalised to 0-100 */
  function bmiScore(bmi) {
    if (!isFinite(bmi)) return 0;
    if (bmi >= 18.5 && bmi < 25) return 100;
    const dist = bmi < 18.5 ? 18.5 - bmi : bmi - 24.9;
    return Math.max(0, 100 - dist * 12);
  }
  function hydrationScore(ml, goal) {
    if (!goal || goal <= 0) return 0;
    return Math.max(0, Math.min(100, (ml / goal) * 100));
  }
  function sleepScore(h, rating) {
    if (!h) return 0;
    let dur = h >= 7 && h <= 9 ? 100 : h < 7 ? 100 - (7 - h) * 20 : 100 - (h - 9) * 15;
    dur = Math.max(0, dur);
    return rating ? dur * 0.85 + (rating / 5) * 100 * 0.15 : dur * 0.85;
  }
  const totalScore = (bmi, water, sleep) => Math.round(bmi * 0.30 + water * 0.35 + sleep * 0.35);

  function scoreLabel(n) {
    if (n >= 85) return ['Optimal Balance', '#2dffa0'];
    if (n >= 70) return ['Good Progress', '#00f0ff'];
    if (n >= 50) return ['Room to Improve', '#ffc23d'];
    return ['Needs Attention', '#ff4d6d'];
  }

  /* Hours slept between two "HH:MM" strings; handles crossing midnight.
     Identical times (or bad input) return 0 rather than a bogus 24 h. */
  function sleepHours(bed, wake) {
    const ok = (s) => typeof s === 'string' && /^\d{1,2}:\d{2}$/.test(s);
    if (!ok(bed) || !ok(wake)) return 0;
    const [bh, bm] = bed.split(':').map(Number), [wh, wm] = wake.split(':').map(Number);
    if (bh > 23 || wh > 23 || bm > 59 || wm > 59) return 0;
    let mins = wh * 60 + wm - (bh * 60 + bm);
    if (mins === 0) return 0;
    if (mins < 0) mins += 1440;
    return mins / 60;
  }

  /* TDEE, calorie target and a flag when the target drops below BMR */
  function calorieTarget(bmr, activity, goal) {
    const adj = { cut: -500, maintain: 0, bulk: 300 }[goal] || 0;
    const tdee = bmr * activity;
    const target = tdee + adj;
    return { tdee, target, belowBmr: target < bmr };
  }

  /* Validates METRIC values. Returns an error string, or '' when everything is fine. */
  function validateProfile(heightCm, weightKg, age) {
    const [hMin, hMax] = LIMITS.height, [wMin, wMax] = LIMITS.weight, [aMin, aMax] = LIMITS.age;
    if (!isFinite(heightCm) || heightCm < hMin || heightCm > hMax) return `Height must be between ${hMin} and ${hMax} cm.`;
    if (!isFinite(weightKg) || weightKg < wMin || weightKg > wMax) return `Weight must be between ${wMin} and ${wMax} kg.`;
    if (!Number.isInteger(age) || age < aMin || age > aMax) return `Age must be a whole number between ${aMin} and ${aMax}.`;
    return '';
  }

  const escapeHtml = (v) => String(v).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

  return { KG_LB, CM_IN, LIMITS, calcBMI, calcBMR, waterGoal, whoCategory, bmiScore, hydrationScore,
           sleepScore, totalScore, scoreLabel, sleepHours, calorieTarget, validateProfile, escapeHtml };
});
