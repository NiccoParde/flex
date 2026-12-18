import test from 'node:test'
import assert from 'node:assert/strict'
import { dayKey, addDays, bmr, tdee, suggestTargets, targetEstimate, scaleN, dayTotals, saturatedLimit, nutrientCount } from '../src/lib/calc.ts'
import { dailyHrv, sleepNights, sleepMinutes, recoveryIndex } from '../src/lib/vitals.ts'
import { offToFood } from '../src/lib/off-map.ts'
import { gradeMeal } from '../src/lib/grade.ts'

const start = +new Date(2026, 0, 10, 22)
const wake = dayKey(start + 9 * 3600000)
const segment = (sleepState, a, b) => ({
  sleepState, startDate: new Date(start + a * 60000).toISOString(), endDate: new Date(start + b * 60000).toISOString(),
})

test('one night across midnight, overlapping devices, stages and awake intervals', () => {
  const night = sleepNights([
    segment('inBed', -60, 580), segment('awake', 135, 150), segment('asleep', 0, 480),
    segment('deep', 0, 90), segment('light', 90, 300), segment('rem', 300, 360),
    segment('asleep', 0, 480), segment('deep', 25, 30), segment('light', 60, 0),
  ])
  assert.deepEqual(Object.keys(night), [wake])
  assert.deepEqual(night[wake], { deep: 90, light: 195, rem: 60, asleep: 120 })
  assert.equal(sleepMinutes(night[wake]), 465)
})

test('separate nights and absent stages never turn into invented phases', () => {
  const nights = sleepNights([segment('asleep', 0, 420), segment('asleep', 1440, 1800)])
  assert.equal(nights[wake].asleep, 420)
  assert.equal(nights[addDays(wake, 1)].asleep, 360)
  assert.deepEqual(sleepNights([segment('inBed', 0, 200), segment('awake', 0, 60)]), {})
})

test('HRV daily mean, no score without sufficient history, ties and valid zero percentile', () => {
  const hrv = dailyHrv([50, 70, 0, NaN].map(value => ({ ...segment('asleep', 200, 201), value })))
  assert.equal(hrv[wake], 60)
  const days = { [wake]: { stages: sleepNights([segment('asleep', 0, 480)])[wake], hrv: 60 } }
  for (let i = 1; i <= 6; i++) days[addDays(wake, -i)] = { hrv: 60, rest: 55 }
  days[addDays(wake, -29)] = { hrv: 55, rest: 50 }
  assert.equal(recoveryIndex(days, wake, 8), undefined)
  days[addDays(wake, -7)] = { hrv: 60, rest: 55 }
  assert.equal(recoveryIndex(days, wake, 8).score, 75)
  days[wake].rest = 65
  assert.equal(recoveryIndex(days, wake, 8).rest, 0)
  days[wake].rest = 50
  assert.equal(recoveryIndex(days, wake, 8).rest, 1)
  delete days[wake].stages
  assert.equal(recoveryIndex(days, wake, 8), undefined)
})

const profile = { birthYear: new Date().getFullYear() - 30, sex: 'm', height: 175, weight: 75, activity: 1.55, goal: 'maintain', rate: 0.5 }
test('energy estimate, lean mass alternative, adult targets and manual maintenance override', () => {
  assert.equal(bmr(profile), 1699)
  assert.equal(bmr({ ...profile, sex: 'f' }), 1533)
  assert.equal(bmr(profile, 75, 20), 1666)
  assert.equal(tdee(profile), 2633)
  assert.deepEqual(suggestTargets(profile), { kcal: 2630, p: 135, f: 79, c: 345, fib: 37, salt: 5, sug: 0, water: 2750 })
  assert.equal(suggestTargets({ ...profile, tdeeOverride: 2500, goal: 'cut' }).kcal, 1950)
  assert.equal(saturatedLimit(2000), 22.2)
  assert.equal(targetEstimate({ ...profile, goal: 'cut', rate: 1 }).limited, true)
  assert.equal(targetEstimate({ ...profile, activity: 1.2 }).perKg, 0.83)
  assert.equal(suggestTargets({ ...profile, birthYear: new Date().getFullYear() - 16, goal: 'cut', tdeeOverride: 2200 }).kcal, 2200)
})

test('automatic macros stay within rounding error even at high weight or small calorie budget', () => {
  for (const weight of [48, 75, 150, 210]) for (const tdeeOverride of [1600, 2150, 3200]) {
    const t = suggestTargets({ ...profile, weight, tdeeOverride, experience: 'avanzato', goal: 'cut' })
    assert.ok(Math.abs(t.kcal - (4 * t.p + 4 * t.c + 9 * t.f)) <= 2)
    assert.ok(t.c * 4 >= 0.45 * t.kcal - 2)
  }
})

const food = nutriments => offToFood({ product_name: 'Esempio', code: '123', nutriments })
test('missing salt and sugars stay distinct from declared zero in daily and recipe coverage', () => {
  const first = { food: food({ 'energy-kcal_100g': 100, salt_100g: 0 }) }
  const second = { food: food({ 'energy-kcal_100g': 100, sodium_100g: 0.1, sugars_100g: 0 }) }
  assert.equal(nutrientCount([first, second], 'salt'), 2)
  assert.equal(nutrientCount([first, second], 'sug'), 1)
  assert.equal(nutrientCount([first, second], 'sat'), 0)
})

test('prefer label energy and salt, convert kJ and g sodium only when needed', () => {
  const data = { 'energy-kj_100g': '418,4', sodium_100g: 0.4 }
  assert.equal(food(data).per100.kcal, 100)
  assert.equal(food(data).per100.salt, 1)
  assert.equal(food({ ...data, salt_100g: 0 }).per100.salt, 0)
  assert.equal(food({ ...data, 'energy-kcal_100g': 93 }).per100.kcal, 93)
  assert.equal(food({ ...data, sugars_100g: '' }).per100.sug, undefined)
  assert.equal(food({ 'energy-kcal_100g': -3 }), null)
})

test('portion and day totals scale once, sugar totals alone do not change meal grade', () => {
  const product = food({ 'energy-kcal_100g': 200, proteins_100g: 10, salt_100g: 1, sugars_100g: 20 })
  assert.equal(scaleN(product.per100, 75).kcal, 150)
  const meal = [{ date: wake, food: product, grams: 150 }]
  const totals = dayTotals([...meal, { ...meal[0], date: addDays(wake, 1) }], wake)
  assert.deepEqual([totals.kcal, totals.p, totals.salt, totals.sug], [300, 15, 1.5, 30])
  const grade = () => gradeMeal(meal, 'pranzo', 'maintain', suggestTargets(profile)).score
  const before = grade()
  product.per100.sug = 0
  assert.equal(grade(), before)
})
