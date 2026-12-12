import assert from 'node:assert/strict'
import test from 'node:test'
import { exportRows } from '../src/lib/healthExport.ts'

const date = '2026-04-04'
const now = +new Date(date + 'T09:30:00')
const data = {
  date, meals: { kcal: 400, p: 30, c: 40, f: 13.333 }, water: 550,
  body: { date, weight: 74, bf: 19 }, sleep: 7.5, wake: '07:45', workouts: [],
}
const rows = changes => exportRows({ ...data, ...changes }, now)

test('daily units, nutrient totals and stable identifiers', () => {
  const values = rows({})
  assert.deepEqual(values.map(r => r.value), [74, 19, 550, 400, 30, 40, 13.33, undefined])
  assert.ok(values.every(r => r.end <= now))
  assert.deepEqual(values.map(r => [r.kind, r.id]), rows({ water: 900 }).map(r => [r.kind, r.id]))
})

test('exclude imported readings, allow manual changes', () => {
  const body = { ...data.body, fromHealth: { weight: 74, bf: 19 } }
  assert.ok(!rows({ body }).some(r => ['weight', 'fat'].includes(r.kind)))
  assert.equal(rows({ body: { ...body, weight: 75 } })[0].value, 75)
})

test('sleep needs a valid wake time and correct duration', () => {
  for (const wake of ['', '22:30', '99:10']) assert.ok(!rows({ wake }).some(r => r.kind === 'sleep'))
  const night = rows({}).find(r => r.kind === 'sleep')
  assert.equal(night.end - night.start, 7.5 * 3600000)
})

test('exclude other days, future and unfinished workouts', () => {
  const w = { id: 'run', start: now - 600000, end: now, activity: { sport: 'corsa' } }
  const workouts = [w, { ...w, end: undefined }, { ...w, end: now + 1 }, { ...w, start: now - 86400000 }]
  const actual = rows({ workouts }).filter(r => r.kind === 'workout')
  assert.equal(actual.length, 1)
  assert.equal(actual[0].sport, 'corsa')
  assert.deepEqual(rows({ date: '2026-04-05' }), [])
})
