'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const L = require('../logic.js');

const near = (a, b, eps = 0.01) => assert.ok(Math.abs(a - b) < eps, `${a} !~ ${b}`);

test('BMI', () => {
  near(L.calcBMI(72, 175), 23.51);
  near(L.calcBMI(100, 200), 25);
});

test('BMR (Mifflin-St Jeor)', () => {
  assert.equal(L.calcBMR(72, 175, 28, 'male'), 10 * 72 + 6.25 * 175 - 5 * 28 + 5);
  assert.equal(L.calcBMR(60, 165, 30, 'female'), 10 * 60 + 6.25 * 165 - 5 * 30 - 161);
});

test('water goal is ~35 ml/kg rounded to 50 ml', () => {
  assert.equal(L.waterGoal(72), 2500); // 2520 -> 2500
  assert.equal(L.waterGoal(60), 2100);
});

test('WHO categories incl. boundaries', () => {
  assert.equal(L.whoCategory(18.4).name, 'Underweight');
  assert.equal(L.whoCategory(18.5).name, 'Normal');
  assert.equal(L.whoCategory(24.9).name, 'Normal');
  assert.equal(L.whoCategory(25).name, 'Overweight');
  assert.equal(L.whoCategory(30).name, 'Obese');
});

test('sleepHours handles midnight crossing and bad input', () => {
  assert.equal(L.sleepHours('23:00', '06:30'), 7.5);
  assert.equal(L.sleepHours('00:30', '06:00'), 5.5);
  assert.equal(L.sleepHours('22:00', '22:00'), 0);   // not 24 h
  assert.equal(L.sleepHours('', '06:00'), 0);
  assert.equal(L.sleepHours('25:00', '06:00'), 0);
  assert.equal(L.sleepHours('23:59', '00:01'), 2 / 60);
});

test('sub-scores stay within 0-100', () => {
  assert.equal(L.bmiScore(22), 100);
  assert.equal(L.bmiScore(NaN), 0);
  assert.equal(L.bmiScore(80), 0);
  assert.equal(L.hydrationScore(5000, 2500), 100);
  assert.equal(L.hydrationScore(1250, 2500), 50);
  assert.equal(L.hydrationScore(100, 0), 0);
  assert.equal(L.sleepScore(0, 5), 0);
  assert.equal(L.sleepScore(8, 5), 100);
  assert.equal(L.sleepScore(8, 0), 85);
  assert.equal(L.sleepScore(2, 3), 100 * 0 * 0.85 + 60 * 0.15); // 2h -> duration 0
});

test('wellness total uses 30/35/35 weights', () => {
  assert.equal(L.totalScore(100, 100, 100), 100);
  assert.equal(L.totalScore(0, 0, 0), 0);
  assert.equal(L.totalScore(100, 0, 0), 30);
  assert.equal(L.totalScore(0, 100, 0), 35);
});

test('score labels', () => {
  assert.equal(L.scoreLabel(90)[0], 'Optimal Balance');
  assert.equal(L.scoreLabel(70)[0], 'Good Progress');
  assert.equal(L.scoreLabel(50)[0], 'Room to Improve');
  assert.equal(L.scoreLabel(49)[0], 'Needs Attention');
});

test('calorie target and below-BMR flag', () => {
  const bmr = 1700;
  assert.equal(L.calorieTarget(bmr, 1.2, 'maintain').target, 2040);
  assert.equal(L.calorieTarget(bmr, 1.2, 'bulk').target, 2340);
  assert.equal(L.calorieTarget(bmr, 1.55, 'cut').belowBmr, false); // 2635 - 500 = 2135
  assert.equal(L.calorieTarget(bmr, 1.2, 'cut').target, 1540);
  assert.equal(L.calorieTarget(bmr, 1.2, 'cut').belowBmr, true);   // 1540 < 1700
  assert.equal(L.calorieTarget(1500, 1.2, 'cut').belowBmr, true); // 1800-500=1300 < 1500
});

test('profile validation', () => {
  assert.equal(L.validateProfile(175, 72, 28), '');
  assert.match(L.validateProfile(1, 72, 28), /Height/);
  assert.match(L.validateProfile(175, 5, 28), /Weight/);
  assert.match(L.validateProfile(175, 72, 5), /Age/);
  assert.match(L.validateProfile(175, 72, NaN), /Age/);
  assert.match(L.validateProfile(NaN, 72, 28), /Height/);
});

test('escapeHtml neutralises markup', () => {
  assert.equal(L.escapeHtml('<img src=x onerror="a()">'), '&lt;img src=x onerror=&quot;a()&quot;&gt;');
  assert.equal(L.escapeHtml(5), '5');
});
