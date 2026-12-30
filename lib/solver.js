import { byId, countries } from './areas.js'
import { compare, percent } from './engine.js'
import { formatValue, sourceColor } from './comparison.js'

export const REGIONS = ['Europe', 'Asia', 'Africa', 'Americas', 'Oceania', 'Antarctica']

export const SOLVER_PRESETS = [
  { id: 'fewest', label: 'Fewest countries', short: 'Fewest', description: 'Minimal mix within ~1.5% of target' },
  { id: 'closest', label: 'Closest match', short: 'Closest', description: 'Single closest country in size' },
  { id: 'islands', label: 'Islands only', short: 'Islands', description: 'Island nations and territories' },
  { id: 'landlocked', label: 'Landlocked', short: 'Landlocked', description: 'Countries with no open ocean coast' },
  { id: 'europe', label: 'Europe', short: 'Europe', description: 'European countries & territories' },
  { id: 'asia', label: 'Asia', short: 'Asia', description: 'Asian countries & territories' },
  { id: 'africa', label: 'Africa', short: 'Africa', description: 'African countries & territories' },
  { id: 'americas', label: 'Americas', short: 'Americas', description: 'North, Central & South America' },
  { id: 'oceania', label: 'Oceania', short: 'Oceania', description: 'Pacific & Oceanian nations' },
  { id: 'letter', label: 'Starts with letter', short: 'Letter A–Z', description: 'Countries starting with a letter' },
  { id: 'tiny', label: 'Tiny stack', short: 'Tiny stack', description: 'Stack small countries up to 10×' },
]

const REGION_GROUPS = {
  Europe: [
    'AX', 'AL', 'AD', 'AT', 'BY', 'BE', 'BA', 'BG', 'HR', 'CY', 'CZ', 'DK',
    'EE', 'FO', 'FI', 'FR', 'DE', 'GR', 'GG', 'HU', 'IS', 'IE', 'IM', 'IT',
    'JE', 'XK', 'LV', 'LI', 'LT', 'LU', 'MT', 'MD', 'MC', 'ME', 'NL', 'MK',
    'NO', 'PL', 'PT', 'RO', 'RU', 'SM', 'RS', 'SK', 'SI', 'ES', 'SE', 'CH',
    'UA', 'GB', 'VA',
  ],
  Asia: [
    'AF', 'AM', 'AZ', 'BH', 'BD', 'BT', 'IO', 'BN', 'KH', 'CN', 'GE', 'HK',
    'IN', 'ID', 'IR', 'IQ', 'IL', 'JP', 'JO', 'KZ', 'KW', 'KG', 'LA', 'LB',
    'MO', 'MY', 'MV', 'MN', 'MM', 'NP', 'KP', 'OM', 'PK', 'PS', 'PH', 'QA',
    'SA', 'SG', 'KR', 'LK', 'SY', 'TW', 'TJ', 'TH', 'TL', 'TR', 'TM', 'AE',
    'UZ', 'VN', 'YE',
  ],
  Africa: [
    'DZ', 'AO', 'BJ', 'BW', 'BF', 'BI', 'CM', 'CV', 'CF', 'TD', 'KM', 'CD',
    'CG', 'DJ', 'EG', 'GQ', 'ER', 'SZ', 'ET', 'GA', 'GM', 'GH', 'GN', 'GW',
    'CI', 'KE', 'LS', 'LR', 'LY', 'MG', 'MW', 'ML', 'MR', 'MU', 'MA', 'MZ',
    'NA', 'NE', 'NG', 'RW', 'SH', 'ST', 'SN', 'SC', 'SL', 'SO', 'ZA', 'SS',
    'SD', 'TZ', 'TG', 'TN', 'UG', 'EH', 'ZM', 'ZW',
  ],
  Americas: [
    'AI', 'AG', 'AR', 'AW', 'BS', 'BB', 'BZ', 'BM', 'BO', 'BR', 'VG', 'CA',
    'KY', 'CL', 'CO', 'CR', 'CU', 'CW', 'DM', 'DO', 'EC', 'SV', 'FK', 'GL',
    'GD', 'GT', 'GY', 'HT', 'HN', 'JM', 'MX', 'MS', 'NI', 'PA', 'PY', 'PE',
    'PR', 'BL', 'KN', 'LC', 'MF', 'PM', 'VC', 'SX', 'SR', 'TT', 'TC', 'VI',
    'US', 'UY', 'VE',
  ],
  Oceania: [
    'AS', 'AU', 'CK', 'FJ', 'PF', 'GU', 'KI', 'MH', 'FM', 'NR', 'NC', 'NZ',
    'NU', 'NF', 'MP', 'PW', 'PG', 'PN', 'WS', 'SB', 'TO', 'TV', 'VU', 'WF',
  ],
  Antarctica: [
    'AQ', 'TF', 'HM', 'GS',
  ],
}

const REGION_BY_ID = Object.create(null)
for (const region of REGIONS) {
  for (const id of REGION_GROUPS[region]) {
    REGION_BY_ID[id] = region
  }
}

// Island nations and island territories (excludes continental AU and AQ).
const ISLANDS = new Set([
  'AX', 'AS', 'AI', 'AG', 'AW', 'BS', 'BH', 'BB', 'BM', 'IO', 'VG', 'BN',
  'CV', 'KY', 'KM', 'CK', 'CU', 'CW', 'CY', 'DM', 'DO', 'FK', 'FO', 'FJ',
  'PF', 'TF', 'GL', 'GD', 'GU', 'GG', 'GP', 'HT', 'HM', 'IS', 'ID', 'IE',
  'IM', 'JM', 'JP', 'JE', 'KI', 'MG', 'MV', 'MT', 'MH', 'MQ', 'MU', 'FM',
  'MS', 'NR', 'NC', 'NZ', 'NU', 'NF', 'MP', 'PW', 'PG', 'PH', 'PN', 'PR',
  'RE', 'BL', 'SH', 'KN', 'LC', 'MF', 'PM', 'VC', 'WS', 'ST', 'SC', 'SG',
  'SX', 'SB', 'GS', 'LK', 'TW', 'TL', 'TO', 'TT', 'TC', 'TV', 'VI', 'GB',
  'VU', 'WF',
])

const LANDLOCKED = new Set([
  'AF', 'AD', 'AM', 'AT', 'AZ', 'BY', 'BT', 'BO', 'BW', 'BF', 'BI', 'CF',
  'TD', 'CZ', 'SZ', 'ET', 'HU', 'KZ', 'XK', 'KG', 'LA', 'LS', 'LI', 'LU',
  'MW', 'ML', 'MD', 'MN', 'NP', 'NE', 'MK', 'PY', 'RW', 'SM', 'RS', 'SK',
  'SS', 'CH', 'TJ', 'TM', 'UG', 'UZ', 'VA', 'ZM', 'ZW',
])

const REGION_PRESET_MAP = {
  europe: 'Europe',
  asia: 'Asia',
  africa: 'Africa',
  americas: 'Americas',
  oceania: 'Oceania',
  antarctica: 'Antarctica',
}

export function countryMeta(id) {
  if (!id || !Object.hasOwn(byId, id)) return null
  return {
    id,
    region: REGION_BY_ID[id],
    island: ISLANDS.has(id),
    landlocked: LANDLOCKED.has(id),
  }
}

function initialLetter(name) {
  if (!name) return ''
  return name.normalize('NFD').replace(/[\u0300-\u036f]/g, '').charAt(0).toUpperCase()
}

function metricValue(id, metric, values) {
  if (!id || !Object.hasOwn(byId, id)) return 0
  const val = values ? values[id] : byId[id][metric]
  return Number.isFinite(val) && val > 0 ? val : 0
}

export function filterPool(targetId, constraints = {}, values = null) {
  const {
    preset = 'fewest',
    region = null,
    island = false,
    landlocked = false,
    letter = null,
    metric = 'total',
    includeAntarctica = false,
    maxCountries = preset === 'tiny' ? 10 : 6,
  } = constraints || {}

  const regionFilter = region || REGION_PRESET_MAP[preset] || null
  const wantIsland = island || preset === 'islands'
  const wantLandlocked = landlocked || preset === 'landlocked'
  const wantLetter = preset === 'letter' || Boolean(letter)
  const normLetter = wantLetter ? String(letter || 'A').trim().charAt(0).toUpperCase() : ''

  const base = countries.filter(c => {
    if (c.id === targetId) return false
    if (c.id === 'AQ' && !includeAntarctica && regionFilter !== 'Antarctica') return false
    if (metricValue(c.id, metric, values) <= 0) return false

    const meta = countryMeta(c.id)
    if (!meta) return false
    if (regionFilter && meta.region.toLowerCase() !== regionFilter.toLowerCase()) return false
    if (wantIsland && !meta.island) return false
    if (wantLandlocked && !meta.landlocked) return false
    if (wantLetter) {
      if (!normLetter || initialLetter(c.name) !== normLetter) return false
    }
    return true
  })

  if (preset !== 'tiny') return base

  const targetVal = metricValue(targetId, metric, values)
  if (!(targetVal > 0)) return base

  const caps = [0.15, 0.22, 0.35, 0.55]
  for (const cap of caps) {
    const small = base.filter(c => metricValue(c.id, metric, values) <= targetVal * cap)
    if (small.length < 3) continue
    const topSum = small
      .map(c => metricValue(c.id, metric, values))
      .sort((a, b) => b - a)
      .slice(0, maxCountries)
      .reduce((acc, v) => acc + v, 0)
    if (topSum >= targetVal * 0.9) return small
  }

  return base
}

function binarySearchClosest(asc, target, used) {
  let lo = 0
  let hi = asc.length - 1
  while (lo < hi) {
    const mid = (lo + hi) >> 1
    if (asc[mid].val < target) lo = mid + 1
    else hi = mid
  }
  let best = null
  let bestDiff = Infinity
  for (let r = lo; r < asc.length; r++) {
    const item = asc[r]
    if (!used.has(item.id)) {
      best = item
      bestDiff = Math.abs(item.val - target)
      break
    }
  }
  for (let l = lo - 1; l >= 0; l--) {
    const item = asc[l]
    if (!used.has(item.id)) {
      const diff = Math.abs(item.val - target)
      if (diff < bestDiff) {
        best = item
      }
      break
    }
  }
  return best
}

const cmpStr = (a, b) => (a < b ? -1 : a > b ? 1 : 0)

function candidateKey(ids) {
  return ids.slice().sort().join(',')
}

function evaluateIds(ids, targetId, targetVal, metric, values) {
  const ordered = ids.slice().sort((a, b) => {
    const diff = metricValue(b, metric, values) - metricValue(a, metric, values)
    return diff !== 0 ? diff : cmpStr(a, b)
  })
  const cmp = compare(ordered, targetId, metric, values)
  const percentError = Math.abs(cmp.ratio - 1) * 100
  return {
    ids: ordered,
    key: candidateKey(ordered),
    ratio: cmp.ratio,
    percentError,
    totalValue: cmp.source,
    parts: ordered.map((id, i) => {
      const val = metricValue(id, metric, values)
      return {
        id,
        name: byId[id].name,
        value: val,
        share: targetVal > 0 ? val / targetVal : 0,
        color: sourceColor(i),
      }
    }),
  }
}

function runSubsetSearch(itemsAsc, targetVal, maxCountries, { includeTriples = true } = {}) {
  const n = itemsAsc.length
  if (n === 0) return []

  const bestBySize = new Map()
  const limit = 8
  const record = (ids, sum) => {
    const k = ids.length
    if (k < 1 || k > maxCountries) return
    const err = Math.abs(sum - targetVal)
    let bucket = bestBySize.get(k)
    if (!bucket) {
      bucket = []
      bestBySize.set(k, bucket)
    } else if (bucket.length >= limit && err >= bucket[limit - 1].err) {
      return
    }
    const key = candidateKey(ids)
    for (let i = 0; i < bucket.length; i++) {
      if (bucket[i].key === key) return
    }
    bucket.push({ ids: ids.slice(), key, sum, err })
    bucket.sort((a, b) => a.err - b.err || cmpStr(a.key, b.key))
    if (bucket.length > limit) bucket.length = limit
  }

  // 1. Exact 1-country scan: O(N)
  for (let i = 0; i < n; i++) {
    record([itemsAsc[i].id], itemsAsc[i].val)
  }

  // 2. Exact 2-country two-pointer scan: O(N)
  if (maxCountries >= 2 && n >= 2) {
    let l = 0
    let r = n - 1
    while (l < r) {
      const sum = itemsAsc[l].val + itemsAsc[r].val
      record([itemsAsc[r].id, itemsAsc[l].id], sum)
      if (sum < targetVal) l++
      else r--
    }
  }

  // 3. Exact 3-country two-pointer scan: O(N^2)
  if (includeTriples && maxCountries >= 3 && n >= 3) {
    const bucket3 = []
    bestBySize.set(3, bucket3)
    let cutoff3 = Infinity
    for (let i = 0; i < n - 2; i++) {
      const vi = itemsAsc[i].val
      if (vi + itemsAsc[i + 1].val + itemsAsc[i + 2].val - targetVal >= cutoff3) break
      const need = targetVal - vi
      let l = i + 1
      let r = n - 1
      while (l < r) {
        const pairSum = itemsAsc[l].val + itemsAsc[r].val
        const total = vi + pairSum
        const err = Math.abs(total - targetVal)
        if (err < cutoff3) {
          record([itemsAsc[r].id, itemsAsc[l].id, itemsAsc[i].id], total)
          if (bucket3.length >= limit) cutoff3 = bucket3[limit - 1].err
        }
        if (pairSum < need) l++
        else r--
      }
    }
  }

  // 4. Deterministic multi-start greedy + 1-swap local search for sizes 4..maxCountries
  if (maxCountries >= 4 && n >= 4) {
    const desc = itemsAsc.slice().reverse()
    const seedIndices = new Set()
    let fittingAdded = 0
    for (let i = 0; i < desc.length && fittingAdded < 4; i++) {
      if (desc[i].val <= targetVal) {
        seedIndices.add(i)
        fittingAdded++
      }
    }
    for (const div of [4, 6, 8, 10]) {
      if (div > maxCountries) continue
      const aim = targetVal / div
      let bestIdx = 0
      let bestGap = Infinity
      for (let i = 0; i < desc.length; i++) {
        const gap = Math.abs(desc[i].val - aim)
        if (gap < bestGap) {
          bestGap = gap
          bestIdx = i
        }
      }
      seedIndices.add(bestIdx)
    }
    if (seedIndices.size === 0) seedIndices.add(0)

    const valById = new Map(itemsAsc.map(it => [it.id, it.val]))

    const refineSwap = (subsetIds, used) => {
      const current = subsetIds.slice()
      let sum = 0
      for (let i = 0; i < current.length; i++) sum += valById.get(current[i])
      for (let pass = 0; pass < 3; pass++) {
        let bestErr = Math.abs(sum - targetVal)
        let bestSwap = null
        for (let idx = 0; idx < current.length; idx++) {
          const outId = current[idx]
          const baseSum = sum - valById.get(outId)
          const need = targetVal - baseSum
          if (need <= 0) continue
          const cand = binarySearchClosest(itemsAsc, need, used)
          if (!cand) continue
          const nextSum = baseSum + cand.val
          const nextErr = Math.abs(nextSum - targetVal)
          if (nextErr + 1e-9 < bestErr) {
            bestErr = nextErr
            bestSwap = { idx, outId, inId: cand.id, nextSum }
          }
        }
        if (!bestSwap) break
        used.delete(bestSwap.outId)
        used.add(bestSwap.inId)
        current[bestSwap.idx] = bestSwap.inId
        sum = bestSwap.nextSum
        record(current, sum)
      }
      return { ids: current, sum }
    }

    for (const startIdx of seedIndices) {
      const seed = desc[startIdx]
      // Strategy A: greedily add items minimizing error at each step
      const chosenA = [seed.id]
      const usedA = new Set(chosenA)
      let sumA = seed.val
      for (let step = 1; step < maxCountries && step < n; step++) {
        const rem = targetVal - sumA
        if (rem <= 0) break
        const next = binarySearchClosest(itemsAsc, rem, usedA)
        if (!next) break
        chosenA.push(next.id)
        usedA.add(next.id)
        sumA += next.val
        if (chosenA.length >= 4) {
          record(chosenA, sumA)
        }
      }
      if (chosenA.length >= 4) refineSwap(chosenA, usedA)

      // Strategy B: target balanced chunks to build rich larger stacks (4..maxCountries)
      const targetSizes = maxCountries >= 8 ? [5, 8, maxCountries] : [4, maxCountries]
      for (const kTarget of targetSizes) {
        if (kTarget > n || kTarget < 4) continue
        const chosenB = [seed.id]
        const usedB = new Set(chosenB)
        let sumB = seed.val
        for (let step = 1; step < kTarget; step++) {
          const slotsLeft = kTarget - step
          const rem = targetVal - sumB
          if (rem <= 0) break
          const desired = slotsLeft === 1 ? rem : rem / slotsLeft
          const next = binarySearchClosest(itemsAsc, desired, usedB)
          if (!next) break
          chosenB.push(next.id)
          usedB.add(next.id)
          sumB += next.val
        }
        if (chosenB.length >= 4) {
          record(chosenB, sumB)
          refineSwap(chosenB, usedB)
        }
      }
    }
  }

  const all = []
  for (const bucket of bestBySize.values()) {
    for (const entry of bucket) all.push(entry)
  }
  return all
}

function pickBestCandidate(evaluated, preset) {
  if (!evaluated.length) return null

  const byErrorThenSize = (a, b) =>
    a.percentError - b.percentError ||
    a.ids.length - b.ids.length ||
    cmpStr(a.key, b.key)

  const bySizeThenError = (a, b) =>
    a.ids.length - b.ids.length ||
    a.percentError - b.percentError ||
    cmpStr(a.key, b.key)

  if (preset === 'fewest') {
    const withinThreshold = evaluated.filter(c => c.percentError <= 1.5)
    if (withinThreshold.length) {
      withinThreshold.sort(bySizeThenError)
      return withinThreshold[0]
    }
    const sorted = evaluated.slice().sort(byErrorThenSize)
    return sorted[0]
  }

  if (preset === 'tiny') {
    const multiExact = evaluated.filter(c => c.ids.length >= 4 && c.percentError <= 1.5)
    if (multiExact.length) {
      multiExact.sort((a, b) =>
        a.percentError - b.percentError ||
        b.ids.length - a.ids.length ||
        cmpStr(a.key, b.key)
      )
      return multiExact[0]
    }
    const multi = evaluated.filter(c => c.ids.length >= 2)
    if (multi.length) {
      multi.sort((a, b) =>
        a.percentError - b.percentError ||
        b.ids.length - a.ids.length ||
        cmpStr(a.key, b.key)
      )
      return multi[0]
    }
    return evaluated.slice().sort(byErrorThenSize)[0]
  }

  // Filtered presets (islands, landlocked, regions, letter):
  // Prefer crisp accuracy <= 0.5% with fewest countries, else <= 1.5% with fewest, else closest overall.
  const crisp = evaluated.filter(c => c.percentError <= 0.5)
  if (crisp.length) {
    crisp.sort(bySizeThenError)
    return crisp[0]
  }
  const close = evaluated.filter(c => c.percentError <= 1.5)
  if (close.length) {
    close.sort(bySizeThenError)
    return close[0]
  }
  return evaluated.slice().sort(byErrorThenSize)[0]
}

function presetDisplayLabel(preset, letter) {
  if (preset === 'letter') {
    const ch = String(letter || 'A').trim().charAt(0).toUpperCase() || 'A'
    return `Starts with ${ch}`
  }
  const found = SOLVER_PRESETS.find(p => p.id === preset)
  return found ? found.label : 'Custom mix'
}

export function solveFill(targetId, options = {}) {
  const {
    preset = 'fewest',
    letter = 'A',
    metric = 'total',
    population = null,
    maxCountries = preset === 'tiny' ? 10 : 6,
  } = options || {}

  const values = metric === 'population' ? population?.values || null : null
  const unit = metric === 'population' ? 'people' : 'km'
  const label = presetDisplayLabel(preset, letter)
  const targetCountry = targetId && Object.hasOwn(byId, targetId) ? byId[targetId] : null
  const targetValue = targetCountry ? metricValue(targetId, metric, values) : 0

  const empty = (poolSize = 0, reason = null) => ({
    ids: [],
    target: targetId,
    metric,
    ratio: 0,
    percentError: 100,
    totalValue: 0,
    targetValue,
    poolSize,
    label,
    subtitle: reason || 'No matching countries available for this filter.',
    parts: [],
    alternatives: [],
  })

  if (!targetCountry || !(targetValue > 0)) {
    return empty(0, targetCountry ? `No ${metric} data available for ${targetCountry.name}.` : 'Select a valid target country.')
  }

  const pool = filterPool(
    targetId,
    { preset, letter: preset === 'letter' ? letter : null, metric, maxCountries },
    values
  )
  const poolSize = pool.length
  if (poolSize === 0) {
    const normLetter = String(letter || 'A').trim().charAt(0).toUpperCase()
    const reason = preset === 'letter'
      ? `No countries starting with "${normLetter}" match this metric.`
      : `No countries in "${label}" match this metric.`
    return empty(0, reason)
  }

  if (preset === 'closest') {
    const ranked = pool
      .map(c => ({ id: c.id, val: metricValue(c.id, metric, values) }))
      .sort((a, b) => Math.abs(a.val - targetValue) - Math.abs(b.val - targetValue) || cmpStr(a.id, b.id))

    const primary = evaluateIds([ranked[0].id], targetId, targetValue, metric, values)
    const alternatives = ranked.slice(1, 3).map(item => {
      const ev = evaluateIds([item.id], targetId, targetValue, metric, values)
      return {
        ids: ev.ids,
        ratio: ev.ratio,
        percentError: ev.percentError,
        totalValue: ev.totalValue,
        parts: ev.parts,
      }
    })

    return {
      ids: primary.ids,
      target: targetId,
      metric,
      ratio: primary.ratio,
      percentError: primary.percentError,
      totalValue: primary.totalValue,
      targetValue,
      poolSize,
      label,
      subtitle: `${byId[primary.ids[0]].name} fills ${percent(primary.ratio)} of ${targetCountry.name} (${formatValue(primary.totalValue, unit)})`,
      parts: primary.parts,
      alternatives,
    }
  }

  const itemsAsc = pool
    .map(c => ({ id: c.id, val: metricValue(c.id, metric, values) }))
    .sort((a, b) => a.val - b.val || cmpStr(a.id, b.id))

  const rawCandidates = runSubsetSearch(itemsAsc, targetValue, maxCountries)
  const evalMap = new Map()
  for (const cand of rawCandidates) {
    if (!evalMap.has(cand.key)) {
      evalMap.set(cand.key, evaluateIds(cand.ids, targetId, targetValue, metric, values))
    }
  }

  const primary = pickBestCandidate(Array.from(evalMap.values()), preset)
  if (!primary) return empty(poolSize)

  // Generate diverse alternatives without the primary's largest country (fast pass without O(N^2) triples).
  if (itemsAsc.length > primary.ids.length && primary.ids.length > 0) {
    const excludeTop = itemsAsc.filter(it => it.id !== primary.ids[0])
    if (excludeTop.length > 0) {
      for (const cand of runSubsetSearch(excludeTop, targetValue, maxCountries, { includeTriples: excludeTop.length <= 60 })) {
        if (!evalMap.has(cand.key)) {
          evalMap.set(cand.key, evaluateIds(cand.ids, targetId, targetValue, metric, values))
        }
      }
    }
  }

  const others = Array.from(evalMap.values())
    .filter(c => c.key !== primary.key)
    .sort((a, b) => {
      // Slightly prefer genuinely distinct top country among tight matches.
      const aDistinct = a.ids[0] !== primary.ids[0] ? 0 : 1
      const bDistinct = b.ids[0] !== primary.ids[0] ? 0 : 1
      const aGood = a.percentError <= Math.max(2.5, primary.percentError + 1.5) ? 0 : 1
      const bGood = b.percentError <= Math.max(2.5, primary.percentError + 1.5) ? 0 : 1
      if (aGood !== bGood) return aGood - bGood
      if (aGood === 0 && aDistinct !== bDistinct) return aDistinct - bDistinct
      return a.percentError - b.percentError || a.ids.length - b.ids.length || cmpStr(a.key, b.key)
    })

  const alternatives = []
  const usedAltKeys = new Set([primary.key])
  for (const cand of others) {
    if (alternatives.length >= 2) break
    if (usedAltKeys.has(cand.key)) continue
    usedAltKeys.add(cand.key)
    alternatives.push({
      ids: cand.ids,
      ratio: cand.ratio,
      percentError: cand.percentError,
      totalValue: cand.totalValue,
      parts: cand.parts,
    })
  }

  const countWord = primary.ids.length === 1 ? '1 country' : `${primary.ids.length} countries`
  return {
    ids: primary.ids,
    target: targetId,
    metric,
    ratio: primary.ratio,
    percentError: primary.percentError,
    totalValue: primary.totalValue,
    targetValue,
    poolSize,
    label,
    subtitle: `${countWord} · ${percent(primary.ratio)} of ${targetCountry.name} (${formatValue(primary.totalValue, unit)})`,
    parts: primary.parts,
    alternatives,
  }
}
