import { test } from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { byId, countries } from '../lib/areas.js'
import {
  REGIONS,
  SOLVER_PRESETS,
  countryMeta,
  filterPool,
  solveFill,
} from '../lib/solver.js'

const population = JSON.parse(
  readFileSync(new URL('../public/population.json', import.meta.url), 'utf8')
)

test('every country in lib/areas.js has valid geography metadata', () => {
  const validRegions = new Set(REGIONS)
  for (const country of countries) {
    const meta = countryMeta(country.id)
    assert.ok(meta, `Missing metadata for ${country.id} (${country.name})`)
    assert.ok(
      validRegions.has(meta.region),
      `Invalid region "${meta.region}" for ${country.id} (${country.name})`
    )
    assert.equal(typeof meta.island, 'boolean', `island must be boolean for ${country.id}`)
    assert.equal(typeof meta.landlocked, 'boolean', `landlocked must be boolean for ${country.id}`)
  }

  // Spot-check key classifications and continental exclusions.
  assert.equal(countryMeta('AU').island, false)
  assert.equal(countryMeta('AQ').island, false)
  assert.equal(countryMeta('PH').island, true)
  assert.equal(countryMeta('JP').island, true)
  assert.equal(countryMeta('IS').island, true)
  assert.equal(countryMeta('CH').landlocked, true)
  assert.equal(countryMeta('BO').landlocked, true)
  assert.equal(countryMeta('BR').landlocked, false)
  assert.equal(countryMeta('XX'), null)
  assert.ok(SOLVER_PRESETS.length >= 11)
})

test('solveFill("BR", { preset: "fewest" }) is fast, deterministic, accurate, and excludes target', () => {
  // Warm up V8 / Intl formatting once, then verify steady-state latency and determinism.
  const first = solveFill('BR', { preset: 'fewest' })
  const start = performance.now()
  const res = solveFill('BR', { preset: 'fewest' })
  const elapsed = performance.now() - start

  assert.deepEqual(res, first)
  assert.ok(res.ids.length >= 1 && res.ids.length <= 6, `Expected 1..6 countries, got ${res.ids.length}`)
  assert.ok(!res.ids.includes('BR'), 'Result must never include target country')
  assert.equal(new Set(res.ids).size, res.ids.length, 'Result must not contain duplicate countries')
  assert.ok(res.percentError <= 2, `Expected error <= 2%, got ${res.percentError}%`)
  assert.equal(res.target, 'BR')
  assert.equal(res.metric, 'total')
  assert.equal(res.targetValue, byId.BR.total)
  assert.ok(res.poolSize > 200)
  assert.ok(res.alternatives.length >= 1 && res.alternatives.length <= 2)
  assert.ok(elapsed < 15, `Solver took ${elapsed.toFixed(2)}ms`)
})

test('islands preset uses only island nations/territories', () => {
  const res = solveFill('ID', { preset: 'islands' })
  assert.ok(res.ids.length >= 1 && res.ids.length <= 6)
  assert.ok(!res.ids.includes('ID'))
  for (const id of res.ids) {
    assert.equal(countryMeta(id).island, true, `${id} should be an island`)
  }
  assert.ok(res.percentError <= 5, `Expected close island fill for ID, got ${res.percentError}%`)
})

test('europe preset uses only European countries and reaches accurate fill', () => {
  const res = solveFill('MX', { preset: 'europe' })
  assert.ok(res.ids.length >= 1 && res.ids.length <= 6)
  assert.ok(!res.ids.includes('MX'))
  for (const id of res.ids) {
    assert.equal(countryMeta(id).region, 'Europe', `${id} should be in Europe`)
  }
  assert.ok(res.percentError <= 2, `Expected accurate European fill for MX, got ${res.percentError}%`)
})

test('landlocked preset uses only landlocked countries', () => {
  const res = solveFill('DE', { preset: 'landlocked' })
  assert.ok(res.ids.length >= 1 && res.ids.length <= 6)
  assert.ok(!res.ids.includes('DE'))
  for (const id of res.ids) {
    assert.equal(countryMeta(id).landlocked, true, `${id} should be landlocked`)
  }
  assert.ok(res.percentError <= 2, `Expected accurate landlocked fill for DE, got ${res.percentError}%`)
})

test('letter preset filters strictly by starting letter', () => {
  const res = solveFill('FR', { preset: 'letter', letter: 'M' })
  assert.ok(res.ids.length >= 1 && res.ids.length <= 6)
  assert.ok(!res.ids.includes('FR'))
  for (const id of res.ids) {
    assert.ok(
      byId[id].name.toUpperCase().startsWith('M'),
      `${byId[id].name} should start with M`
    )
  }
  assert.ok(res.percentError <= 3, `Expected close M-country fill for FR, got ${res.percentError}%`)
})

test('closest preset returns the exact single nearest match plus runner-up alternatives', () => {
  const res = solveFill('PH', { preset: 'closest' })
  assert.equal(res.ids.length, 1)
  assert.notEqual(res.ids[0], 'PH')
  assert.equal(res.ids[0], 'IT')
  assert.equal(res.alternatives.length, 2)
  assert.ok(res.alternatives.every(alt => alt.ids.length === 1 && alt.ids[0] !== 'PH' && alt.ids[0] !== 'IT'))
})

test('tiny preset builds a multi-country stack of smaller nations', () => {
  const res = solveFill('BR', { preset: 'tiny' })
  assert.ok(res.ids.length >= 4 && res.ids.length <= 10, `Expected 4..10 countries, got ${res.ids.length}`)
  assert.ok(!res.ids.includes('BR'))
  assert.ok(res.percentError <= 2, `Expected accurate tiny stack for BR, got ${res.percentError}%`)
})

test('population metric solves using public/population.json', () => {
  const res = solveFill('JP', { preset: 'fewest', metric: 'population', population })
  assert.ok(res.ids.length >= 1 && res.ids.length <= 6)
  assert.ok(!res.ids.includes('JP'))
  assert.equal(res.metric, 'population')
  assert.equal(res.targetValue, population.values.JP)
  assert.ok(res.percentError <= 2, `Expected accurate population fill for JP, got ${res.percentError}%`)
  for (const id of res.ids) {
    assert.ok(population.values[id] > 0, `${id} must have positive population`)
  }
})

test('empty edge case (letter X) returns graceful empty result', () => {
  const pool = filterPool('BR', { preset: 'letter', letter: 'X' })
  assert.deepEqual(pool, [])

  const res = solveFill('BR', { preset: 'letter', letter: 'X' })
  assert.deepEqual(res.ids, [])
  assert.equal(res.poolSize, 0)
  assert.equal(res.ratio, 0)
  assert.equal(res.totalValue, 0)
  assert.deepEqual(res.alternatives, [])
  assert.ok(res.subtitle.includes('X'))
})

test('missing population or invalid target returns graceful empty result', () => {
  const noPop = solveFill('JP', { preset: 'fewest', metric: 'population', population: null })
  assert.deepEqual(noPop.ids, [])
  assert.equal(noPop.poolSize, 0)

  const invalid = solveFill('ZZ', { preset: 'fewest' })
  assert.deepEqual(invalid.ids, [])
  assert.equal(invalid.targetValue, 0)
})
