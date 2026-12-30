import { byId, countries } from './areas.js'
import { compare, percent, ratioText } from './engine.js'
import { formatValue, sourceColor } from './comparison.js'

export const BEST_KEY_PREFIX = 'geofill:hl:best:'

const MIN_AREA_KM2 = 400
const MIN_POPULATION = 50_000
const VALID_METRICS = new Set(['total', 'land', 'population'])

function valueForCountry(country, metric, population) {
  if (!country) return 0
  if (metric === 'population') return population?.values?.[country.id] ?? 0
  return country[metric] ?? 0
}

export function pairKey(a, b) {
  return a < b ? `${a}|${b}` : `${b}|${a}`
}

export function difficultyRange(streak = 0) {
  if (streak < 3) return [1.4, 6.0]
  if (streak <= 7) return [1.12, 2.4]
  return [1.01, 1.5]
}

export function eligibleCountries(metric = 'total', population) {
  if (!VALID_METRICS.has(metric)) return []
  return countries.filter(country => {
    if (country.id === 'AQ') return false
    if (metric === 'population') {
      const pop = population?.values?.[country.id]
      return Number.isFinite(pop) && pop >= MIN_POPULATION
    }
    const val = country[metric]
    return Number.isFinite(val) && val > 0 && country.total >= MIN_AREA_KM2
  })
}

function parseSeen(seen) {
  const seenPairs = new Set()
  const seenIdsList = []
  if (!seen) return { seenPairs, allSeenIds: new Set(), recentIds: new Set() }

  for (const entry of seen) {
    if (typeof entry === 'string') {
      if (Object.hasOwn(byId, entry)) {
        seenIdsList.push(entry)
      } else {
        const parts = entry.split(/[|:,>\-]/).filter(Boolean)
        if (parts.length === 2 && Object.hasOwn(byId, parts[0]) && Object.hasOwn(byId, parts[1])) {
          seenPairs.add(pairKey(parts[0], parts[1]))
          seenIdsList.push(parts[0], parts[1])
        }
      }
    } else if (entry && typeof entry === 'object' && entry.left && entry.right) {
      seenPairs.add(pairKey(entry.left, entry.right))
      seenIdsList.push(entry.left, entry.right)
    }
  }

  return {
    seenPairs,
    allSeenIds: new Set(seenIdsList),
    recentIds: new Set(seenIdsList.slice(-6)),
  }
}

function randomIndex(length, rng) {
  const r = Number(rng())
  if (!Number.isFinite(r) || r <= 0) return 0
  if (r >= 1) return length - 1
  return Math.floor(r * length)
}

export function nextHigherLowerRound({
  metric = 'total',
  population,
  streak = 0,
  seen = [],
  rng = Math.random,
} = {}) {
  const pool = eligibleCountries(metric, population)
  if (pool.length < 2) return null

  const items = pool
    .map(c => ({ id: c.id, value: valueForCountry(c, metric, population) }))
    .sort((a, b) => a.value - b.value || a.id.localeCompare(b.id))

  const [minRatio, maxRatio] = difficultyRange(streak)
  const { seenPairs, allSeenIds, recentIds } = parseSeen(seen)

  const tier1 = []
  const tier2 = []
  const tier3 = []
  const tier4 = []

  for (let i = 0; i < items.length; i++) {
    const small = items[i]
    for (let j = i + 1; j < items.length; j++) {
      const big = items[j]
      if (big.value <= small.value) continue
      const r = big.value / small.value
      if (r < minRatio) continue
      if (r > maxRatio) break

      const key = pairKey(small.id, big.id)
      const pair = [small, big]
      tier4.push(pair)
      if (!seenPairs.has(key)) {
        tier3.push(pair)
        if (!recentIds.has(small.id) && !recentIds.has(big.id)) {
          tier2.push(pair)
          if (!allSeenIds.has(small.id) && !allSeenIds.has(big.id)) {
            tier1.push(pair)
          }
        }
      }
    }
  }

  let candidates = tier1.length ? tier1 : tier2.length ? tier2 : tier3.length ? tier3 : tier4

  if (!candidates.length) {
    const fallbackFresh = []
    const fallbackUnseen = []
    const fallbackAny = []
    for (let i = 0; i < items.length; i++) {
      const small = items[i]
      for (let j = i + 1; j < items.length; j++) {
        const big = items[j]
        if (big.value <= small.value) continue
        const key = pairKey(small.id, big.id)
        const pair = [small, big]
        fallbackAny.push(pair)
        if (!seenPairs.has(key)) {
          fallbackUnseen.push(pair)
          if (!recentIds.has(small.id) && !recentIds.has(big.id)) {
            fallbackFresh.push(pair)
          }
        }
      }
    }
    candidates = fallbackFresh.length ? fallbackFresh : fallbackUnseen.length ? fallbackUnseen : fallbackAny
  }

  if (!candidates.length) return null

  const [small, big] = candidates[randomIndex(candidates.length, rng)]
  const biggerOnLeft = Number(rng()) < 0.5
  const leftItem = biggerOnLeft ? big : small
  const rightItem = biggerOnLeft ? small : big

  const leftValue = leftItem.value
  const rightValue = rightItem.value
  const bigger = leftValue > rightValue ? 'left' : 'right'
  const smaller = leftValue > rightValue ? 'right' : 'left'
  const ratio = big.value / small.value
  const fillFraction = small.value / big.value

  return {
    left: leftItem.id,
    right: rightItem.id,
    metric,
    leftValue,
    rightValue,
    bigger,
    smaller,
    ratio,
    fillFraction,
  }
}

export function evaluateGuess(round, pick, { unit = 'km' } = {}) {
  const biggerId = round[round.bigger]
  const smallerId = round[round.smaller]
  const smallerValue = round.smaller === 'left' ? round.leftValue : round.rightValue
  const people = round.metric === 'population'
  const values = { [round.left]: round.leftValue, [round.right]: round.rightValue }

  const base = compare([smallerId], biggerId, round.metric, values)
  const format = value => formatValue(value, people ? 'people' : unit)
  const comparison = {
    ...base,
    ids: [smallerId],
    targetId: biggerId,
    metric: round.metric,
    parts: [{ id: smallerId, value: smallerValue, color: sourceColor(0) }],
    format,
    valueFor: id => values[id],
    missing: [],
  }

  return {
    correct: pick === round.bigger,
    pick,
    bigger: round.bigger,
    smaller: round.smaller,
    biggerId,
    smallerId,
    ratio: round.ratio,
    fillFraction: round.fillFraction,
    fillPercent: percent(round.fillFraction),
    ratioLabel: ratioText(round.ratio) + '×',
    comparison,
  }
}

function getStorage() {
  try {
    if (typeof window === 'undefined') {
      const desc = Object.getOwnPropertyDescriptor(globalThis, 'localStorage')
      if (!desc || typeof desc.get === 'function') return null
      const storage = desc.value
      return storage && typeof storage.getItem === 'function' && typeof storage.setItem === 'function'
        ? storage
        : null
    }
    const storage = window.localStorage
    return storage && typeof storage.getItem === 'function' && typeof storage.setItem === 'function'
      ? storage
      : null
  } catch {
    return null
  }
}

export function readBest(metric = 'total') {
  try {
    const storage = getStorage()
    if (!storage) return 0
    const raw = storage.getItem(BEST_KEY_PREFIX + metric)
    const parsed = Number(raw)
    return Number.isFinite(parsed) && parsed > 0 ? Math.floor(parsed) : 0
  } catch {
    return 0
  }
}

export function saveBest(metric = 'total', score = 0) {
  const candidate = Number.isFinite(score) && score > 0 ? Math.floor(score) : 0
  const next = Math.max(readBest(metric), candidate)
  try {
    const storage = getStorage()
    if (storage) {
      storage.setItem(BEST_KEY_PREFIX + metric, String(next))
    }
  } catch {}
  return next
}
