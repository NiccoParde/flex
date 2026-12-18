import assert from 'node:assert/strict'
import test from 'node:test'
import { DOMParser } from '@xmldom/xmldom'
import { readTcx } from '../src/lib/garminTcx.ts'
import { garminStart, importedWorkout, isGarminWorkout, planWorkouts, readWorkoutPages } from '../src/lib/workoutImport.ts'
import { exportRows } from '../src/lib/healthExport.ts'

globalThis.DOMParser = DOMParser
const bundle = 'app.forma.fitness6589'
const until = new Date('2026-03-04T15:00:00Z')
const run = {
  sourceId: 'com.garmin.connect.mobile', sourceName: 'Connect', platformId: 'A0B1-C2D3',
  workoutType: 'running', totalDistance: 5000, duration: 1500, totalEnergyBurned: 298.6,
  startDate: '2026-03-04T12:00:00+01:00', endDate: '2026-03-04T12:27:00+01:00',
}
const sample = importedWorkout(run)
const read = query => readWorkoutPages(query, bundle, new Date(0), until)

test('Connect is recognized by bundle and activity data survives SQLite JSON storage', () => {
  assert.ok(isGarminWorkout(sample))
  assert.equal(sample.id, 'garmin-A0B1-C2D3')
  assert.equal(sample.start, Date.parse('2026-03-04T11:00:00Z'))
  assert.equal(sample.activity.km, 5)
  assert.equal(sample.kcal, 299)
  const { origin } = JSON.parse(JSON.stringify(sample.activity))
  assert.equal(origin.seconds, 1500)
  assert.equal(origin.sourceId, run.sourceId)
  assert.equal(isGarminWorkout(importedWorkout({ ...run, sourceId: 'org.other' })), false)
  assert.ok(isGarminWorkout(importedWorkout({ ...run, sourceId: undefined, sourceName: 'Garmin Connect' })))
  assert.ok(isGarminWorkout({ id: 'health-old', name: 'corsa · Connect' }))
})

test('more than 1000 entries, repeated pages, foreign sources, invalid dates and Flex exports', async () => {
  let pages = 0
  const records = Array.from({ length: 1002 }, (_, i) => ({
    ...run, platformId: String(i), startDate: new Date(+until - (i + 1) * 3600000).toISOString(),
    endDate: new Date(+until - (i + 1) * 3600000 + 1500000).toISOString(),
  }))
  const result = await read(async ({ limit, anchor, ascending }) => {
    assert.equal(ascending, false)
    if (pages) assert.equal(anchor, records[pages * limit - 1].startDate)
    const items = records.slice(pages * limit, ++pages * limit)
    return items.length === limit ? { workouts: items, anchor: items.at(-1).startDate } : { workouts: [
      ...items, records[0], { ...run, sourceId: bundle }, { ...run, metadata: { HKSyncIdentifier: 'flex.workout.1' } },
      { ...run, startDate: 'bad' }, { ...run, sourceName: 'Watch', sourceId: 'com.apple.watch' },
    ] }
  })
  assert.equal(pages, 5)
  assert.equal(result.workouts.length, 1003)
  assert.equal(result.sources.get('Garmin Connect'), 1002)
  assert.equal(result.sources.get('Watch'), 1)
  assert.equal(result.own, 2)
  assert.equal(result.invalid, 1)
})

test('stable fallback if the UUID is absent, repeat import, deletion and legacy ID', () => {
  const fallback = importedWorkout({ ...run, platformId: undefined })
  const edited = { ...sample, id: 'health-a0b1-c2d3', start: sample.start + 60000, kcal: 400 }
  assert.equal(planWorkouts([edited], [sample]).duplicates, 1)
  assert.equal(edited.kcal, 400)
  assert.equal(planWorkouts([], [sample, fallback]).added.length, 1)
  assert.equal(planWorkouts([fallback], [sample]).added.length, 0)
  assert.equal(planWorkouts([], [sample], [garminStart(sample)]).skipped, 1)
  assert.equal(planWorkouts([], [sample]).added.length, 1)
})

test('empty access is distinct from a query failure, no cursor loops', async () => {
  assert.equal((await read(async () => ({ workouts: [] }))).workouts.length, 0)
  await assert.rejects(read(async () => { throw new Error('device locked') }), /device locked/)
  await assert.rejects(read(async () => ({ workouts: [run], anchor: run.startDate })), /interrotta/)
})

test('TCX totals per lap without GPS or trackpoint distances, in either import order', () => {
  const xml = `<TrainingCenterDatabase xmlns="http://www.garmin.com/xmlschemas/TrainingCenterDatabase/v2">
    <Activities><Activity Sport="Running">
      <Lap StartTime="2026-03-04T11:00:00Z"><TotalTimeSeconds>700</TotalTimeSeconds><DistanceMeters>2200</DistanceMeters>
      <Calories>145</Calories><Track><Trackpoint><DistanceMeters>100</DistanceMeters><LatitudeDegrees>44.5</LatitudeDegrees></Trackpoint></Track></Lap>
      <Lap StartTime="2026-03-04T11:12:00Z"><TotalTimeSeconds>800</TotalTimeSeconds><DistanceMeters>2800</DistanceMeters><Calories>154</Calories></Lap>
    </Activity></Activities></TrainingCenterDatabase>`
  const { workouts: [tcx] } = readTcx(xml)
  assert.equal(tcx.activity.km, 5)
  assert.equal(tcx.activity.origin.seconds, 1500)
  assert.equal(tcx.kcal, 299)
  assert.ok(!JSON.stringify(tcx).includes('44.5'))
  assert.equal(planWorkouts([tcx], [sample]).duplicates, 1)
  assert.equal(planWorkouts([sample], [tcx]).duplicates, 1)
  assert.throws(() => readTcx('<!DOCTYPE x>' + xml))
  assert.throws(() => readTcx('<TrainingCenterDatabase/>'))
  assert.equal(exportRows({ date: '2026-03-04', meals: {}, wake: '', workouts: [tcx, sample] }, +until).length, 0)
})
