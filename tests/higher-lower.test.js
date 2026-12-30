import { test } from 'node:test'
import assert from 'node:assert/strict'
import fs from 'node:fs'
import { byId } from '../lib/areas.js'
import {
  BEST_KEY_PREFIX,
  eligibleCountries,
  evaluateGuess,
  nextHigherLowerRound,
  pairKey,
  readBest,
  saveBest,
} from '../lib/higher-lower.js'

const population = JSON.parse(
  fs.readFileSync(new URL('../public/population.json', import.meta.url), 'utf8'),
)

function mulberry32(seed) {
  let a = seed >>> 0
  return () => {
    a |= 0
    a = (a + 0x6d2b79f5) | 0
    let t = Math.imul(a ^ (a >>> 15), 1 | a)
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
}

test('eligibleCountries filters valid positive values and excludes AQ and tiny territories', () => {
  for (const metric of ['total', 'land']) {
    const list = eligibleCountries(metric)
    assert.ok(list.length > 150, `expected sizable eligible pool for ${metric}`)
    assert.ok(!list.some(c => c.id === 'AQ'), `AQ must be excluded for ${metric}`)
    for (const c of list) {
      assert.ok(c.total >= 400, `${c.id} total area should be >= 400`)
      assert.ok(c[metric] > 0, `${c.id} ${metric} should be positive`)
    }
  }

  const popList = eligibleCountries('population', population)
  assert.ok(popList.length > 150, 'expected sizable eligible pool for population')
  assert.ok(!popList.some(c => c.id === 'AQ'), 'AQ must be excluded for population')
  for (const c of popList) {
    const val = population.values[c.id]
    assert.ok(Number.isFinite(val) && val >= 50_000, `${c.id} population should be >= 50,000`)
  }

  assert.deepEqual(eligibleCountries('population', null), [])
})

test('nextHigherLowerRound enforces distinct unequal pairs, difficulty curve, and avoids repeats', () => {
  const rng = mulberry32(42)

  const expectations = [
    { streak: 0, min: 1.4, max: 6.0 },
    { streak: 1, min: 1.4, max: 6.0 },
    { streak: 5, min: 1.12, max: 2.4 },
    { streak: 10, min: 1.01, max: 1.5 },
  ]

  for (const { streak, min, max } of expectations) {
    const seen = []
    let prevPair = null
    for (let i = 0; i < 15; i++) {
      const round = nextHigherLowerRound({ metric: 'total', streak, seen, rng })
      assert.ok(round, `expected round for streak ${streak}`)
      assert.notEqual(round.left, round.right)
      assert.notEqual(round.leftValue, round.rightValue)
      assert.ok(Object.hasOwn(byId, round.left) && Object.hasOwn(byId, round.right))
      assert.equal(round.bigger, round.leftValue > round.rightValue ? 'left' : 'right')
      assert.equal(round.smaller, round.leftValue > round.rightValue ? 'right' : 'left')
      assert.ok(round.ratio >= min && round.ratio <= max, `streak ${streak} ratio ${round.ratio} not in [${min}, ${max}]`)
      assert.ok(round.fillFraction > 0 && round.fillFraction < 1)
      assert.ok(Math.abs(round.ratio * round.fillFraction - 1) < 1e-12)

      const key = pairKey(round.left, round.right)
      assert.notEqual(key, prevPair, 'should avoid immediate pair repeats')
      prevPair = key
      seen.push(key)
    }
  }

  // Deterministic when given the same rng seed
  const rA = nextHigherLowerRound({ metric: 'population', population, streak: 4, rng: mulberry32(99) })
  const rB = nextHigherLowerRound({ metric: 'population', population, streak: 4, rng: mulberry32(99) })
  assert.deepEqual(rA, rB)
  assert.ok(rA.ratio >= 1.12 && rA.ratio <= 2.4)

  // Graceful fallback when strict bucket has no match on a tiny synthetic dataset
  const tinyPop = { year: 2023, values: { US: 340_000_000, JP: 124_000_000 } }
  const fallbackRound = nextHigherLowerRound({ metric: 'population', population: tinyPop, streak: 10, rng: mulberry32(7) })
  assert.ok(fallbackRound)
  assert.notEqual(fallbackRound.left, fallbackRound.right)
})

test('evaluateGuess handles correct and wrong picks with GeoFill-compatible comparison', () => {
  const rng = mulberry32(1234)
  const round = nextHigherLowerRound({ metric: 'land', streak: 3, rng })
  assert.ok(round)

  const win = evaluateGuess(round, round.bigger)
  assert.equal(win.correct, true)
  assert.equal(win.bigger, round.bigger)
  assert.equal(win.smaller, round.smaller)
  assert.ok(win.ratio > 1)
  assert.ok(win.fillFraction > 0 && win.fillFraction < 1)
  assert.equal(win.comparison.metric, 'land')
  assert.equal(win.comparison.full, 0)
  assert.ok(win.comparison.ratio > 0 && win.comparison.ratio < 1)
  assert.ok(Math.abs(win.comparison.ratio - win.fillFraction) < 1e-6)
  assert.deepEqual(win.comparison.ids, [round[round.smaller]])
  assert.equal(win.comparison.targetId, round[round.bigger])
  assert.equal(win.comparison.parts.length, 1)
  assert.equal(win.comparison.parts[0].id, round[round.smaller])
  assert.ok(win.comparison.format(win.comparison.target).endsWith('km²'))

  const loss = evaluateGuess(round, round.smaller)
  assert.equal(loss.correct, false)
  assert.equal(loss.bigger, round.bigger)
  assert.equal(loss.smaller, round.smaller)
  assert.equal(loss.fillFraction, win.fillFraction)
  assert.equal(loss.ratio, win.ratio)

  // Population formatting & comparison
  const popRound = nextHigherLowerRound({ metric: 'population', population, streak: 2, rng })
  const popWin = evaluateGuess(popRound, popRound.bigger)
  assert.equal(popWin.correct, true)
  assert.equal(popWin.comparison.metric, 'population')
  assert.ok(popWin.comparison.format(popWin.comparison.target).endsWith('people'))
  assert.ok(popWin.comparison.ratio > 0 && popWin.comparison.ratio < 1)
})

test('readBest and saveBest work safely in Node without localStorage and persist when available', () => {
  assert.equal(BEST_KEY_PREFIX, 'geofill:hl:best:')
  assert.equal(readBest('total'), 0)
  assert.equal(readBest('land'), 0)
  assert.equal(readBest('population'), 0)
  assert.equal(saveBest('total', 7), 7)
  assert.equal(saveBest('total', -3), 0)
  assert.equal(readBest('total'), 0)

  const origDesc = Object.getOwnPropertyDescriptor(globalThis, 'localStorage')
  const store = new Map()
  Object.defineProperty(globalThis, 'localStorage', {
    value: {
      getItem: k => (store.has(k) ? store.get(k) : null),
      setItem: (k, v) => store.set(k, String(v)),
    },
    configurable: true,
    writable: true,
  })
  try {
    assert.equal(readBest('total'), 0)
    assert.equal(saveBest('total', 5), 5)
    assert.equal(readBest('total'), 5)
    assert.equal(store.get(BEST_KEY_PREFIX + 'total'), '5')
    assert.equal(saveBest('total', 3), 5)
    assert.equal(saveBest('total', 9), 9)
    assert.equal(readBest('land'), 0)
    assert.equal(saveBest('population', 4), 4)
    assert.equal(readBest('population'), 4)
  } finally {
    if (origDesc) Object.defineProperty(globalThis, 'localStorage', origDesc)
    else delete globalThis.localStorage
  }
})
