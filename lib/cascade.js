import { byId, countries } from './areas.js'
import { clamp, percent, ratioText } from './engine.js'
import { formatValue, sourceColor } from './comparison.js'

// Curated destination queues for instant multi-target spillover exploration.
export const CASCADE_PRESETS = [
  {
    id: 'western-europe',
    label: 'Western Europe',
    short: 'Western Europe',
    targets: ['FR', 'ES', 'DE', 'IT', 'GB', 'PT', 'NL', 'BE'],
  },
  {
    id: 'nordics',
    label: 'Nordic Countries',
    short: 'Nordics',
    targets: ['SE', 'NO', 'FI', 'IS', 'DK'],
  },
  {
    id: 'asean',
    label: 'Southeast Asia',
    short: 'ASEAN',
    targets: ['ID', 'MM', 'TH', 'VN', 'MY', 'PH', 'LA', 'KH', 'SG'],
  },
  {
    id: 'east-asia',
    label: 'East Asia',
    short: 'East Asia',
    targets: ['CN', 'MN', 'JP', 'KR', 'KP', 'TW'],
  },
  {
    id: 'south-america',
    label: 'South America',
    short: 'South America',
    targets: ['BR', 'AR', 'PE', 'CO', 'BO', 'VE', 'CL', 'PY', 'EC', 'UY'],
  },
  {
    id: 'g7',
    label: 'G7 Nations',
    short: 'G7',
    targets: ['CA', 'US', 'JP', 'DE', 'FR', 'IT', 'GB'],
  },
  {
    id: 'mediterranean',
    label: 'Mediterranean',
    short: 'Mediterranean',
    targets: ['ES', 'FR', 'IT', 'GR', 'TR', 'EG', 'LY', 'TN', 'DZ', 'MA'],
  },
]

export const CASCADE_PRESETS_BY_ID = Object.fromEntries(
  CASCADE_PRESETS.map(preset => [preset.id, preset])
)

const FALLBACK_DESTINATIONS = [
  'FR', 'ES', 'DE', 'IT', 'GB', 'JP', 'TH', 'SE', 'PL', 'TR',
  'EG', 'MX', 'AR', 'CO', 'ID', 'VN', 'PH', 'KR', 'PT', 'NL',
]

function normalizeMetric(metric) {
  if (metric === 'population') return 'population'
  if (metric === 'land') return 'land'
  return 'total'
}

export function metricValue(id, metric = 'total', population = null) {
  if (typeof id !== 'string' || !Object.hasOwn(byId, id)) return 0
  const m = normalizeMetric(metric)
  const raw = m === 'population' ? population?.values?.[id] : byId[id][m]
  return Number.isFinite(raw) && raw > 0 ? raw : 0
}

function toUnits(value) {
  return Math.round(value * 1000)
}

/**
 * Build a sensible initial destination queue starting with `target` (if valid
 * and not in `ids`), followed by 3–4 complementary destination countries so
 * spillover behavior shines immediately.
 */
export function defaultCascadeTargets(ids = [], target = null, metric = 'total', population = null) {
  const m = normalizeMetric(metric)
  const sourceIds = Array.isArray(ids)
    ? ids.filter(id => typeof id === 'string' && Object.hasOwn(byId, id))
    : []
  const sourceSet = new Set(sourceIds)
  const isValid = id =>
    typeof id === 'string' &&
    Object.hasOwn(byId, id) &&
    !sourceSet.has(id) &&
    metricValue(id, m, population) > 0

  const queue = []
  const seen = new Set()
  const push = id => {
    if (!isValid(id) || seen.has(id)) return false
    seen.add(id)
    queue.push(id)
    return true
  }

  const desiredCount = 5
  const hasTarget = isValid(target)
  if (hasTarget) push(target)

  const sourceTotal = sourceIds.reduce((sum, id) => sum + metricValue(id, m, population), 0)
  const targetVal = hasTarget ? metricValue(target, m, population) : 0
  const overflowsTarget = sourceTotal > 0 && targetVal > 0 && sourceTotal > targetVal

  // Prefer regional/thematic peers from presets that include `target`.
  const matchingPresets = hasTarget
    ? CASCADE_PRESETS.filter(p => p.targets.includes(target))
    : []

  const peerPool = []
  for (const preset of matchingPresets) {
    for (const id of preset.targets) {
      if (isValid(id) && !seen.has(id) && !peerPool.includes(id)) {
        peerPool.push(id)
      }
    }
  }

  if (peerPool.length) {
    // When source overflows target, order peers so several vessels fill before running dry.
    if (overflowsTarget) {
      const budget = Math.max(1, (sourceTotal - targetVal) / 3)
      peerPool.sort((a, b) => {
        const va = metricValue(a, m, population)
        const vb = metricValue(b, m, population)
        const da = Math.abs(Math.log((va || 1) / budget))
        const db = Math.abs(Math.log((vb || 1) / budget))
        return da - db
      })
    }
    for (const id of peerPool) {
      if (queue.length >= desiredCount) break
      push(id)
    }
  }

  // Fill remaining slots with well-known countries scaled near the remaining budget.
  if (queue.length < desiredCount) {
    const usedCap = queue.reduce((s, id) => s + metricValue(id, m, population), 0)
    const remaining = Math.max(0, sourceTotal - usedCap)
    const scaleRef = remaining > 0
      ? remaining / Math.max(1, desiredCount - queue.length)
      : targetVal > 0
        ? targetVal * 0.65
        : sourceTotal > 0
          ? sourceTotal * 0.45
          : 350000

    const candidates = FALLBACK_DESTINATIONS
      .filter(id => isValid(id) && !seen.has(id))
      .sort((a, b) => {
        const da = Math.abs(Math.log((metricValue(a, m, population) || 1) / (scaleRef || 1)))
        const db = Math.abs(Math.log((metricValue(b, m, population) || 1) / (scaleRef || 1)))
        return da - db
      })

    for (const id of candidates) {
      if (queue.length >= desiredCount) break
      push(id)
    }
  }

  // Final fallback across the entire country table (e.g., if all curated defaults were excluded).
  if (queue.length < desiredCount) {
    for (const c of countries) {
      if (queue.length >= desiredCount) break
      push(c.id)
    }
  }

  return queue
}

/**
 * Pure, exact multi-target spillover math engine using integer thousandth-unit
 * arithmetic (Math.round(val * 1000)) so there are zero floating-point phantom
 * remainders.
 */
export function computeCascade({
  ids = [],
  targets = [],
  metric = 'total',
  population = null,
  unit = 'km',
} = {}) {
  const m = normalizeMetric(metric)
  const displayUnit = m === 'population' ? 'people' : unit
  const format = value => formatValue(value, displayUnit)

  const cleanIds = []
  const sourceSeen = new Set()
  for (const id of Array.isArray(ids) ? ids : []) {
    if (typeof id !== 'string' || sourceSeen.has(id) || !Object.hasOwn(byId, id)) continue
    if (metricValue(id, m, population) <= 0) continue
    sourceSeen.add(id)
    cleanIds.push(id)
  }

  const cleanTargets = []
  const targetSeen = new Set()
  for (const id of Array.isArray(targets) ? targets : []) {
    if (typeof id !== 'string' || sourceSeen.has(id) || targetSeen.has(id) || !Object.hasOwn(byId, id)) continue
    if (metricValue(id, m, population) <= 0) continue
    targetSeen.add(id)
    cleanTargets.push(id)
  }

  const sourceUnitList = cleanIds.map(id => toUnits(metricValue(id, m, population)))
  const sourceUnits = sourceUnitList.reduce((sum, u) => sum + u, 0)
  const sourceTotal = sourceUnits / 1000

  let partCumUnits = 0
  const parts = cleanIds.map((id, i) => {
    const units = sourceUnitList[i]
    const startUnits = partCumUnits
    partCumUnits += units
    return {
      id,
      name: byId[id].name,
      value: units / 1000,
      color: sourceColor(i),
      start: sourceUnits > 0 ? startUnits / sourceUnits : 0,
      end: sourceUnits > 0 ? partCumUnits / sourceUnits : 0,
      startVolume: startUnits / 1000,
      endVolume: partCumUnits / 1000,
    }
  })

  let remainingUnits = sourceUnits
  let totalCapacityUnits = 0
  let totalReceivedUnits = 0
  let filledCount = 0
  let partialCount = 0
  let emptyCount = 0

  const steps = cleanTargets.map((id, index) => {
    const capUnits = toUnits(metricValue(id, m, population))
    totalCapacityUnits += capUnits

    const receivedUnits = Math.min(remainingUnits, capUnits)
    const pouredBeforeUnits = totalReceivedUnits
    totalReceivedUnits += receivedUnits
    remainingUnits -= receivedUnits

    const fill = capUnits > 0 ? receivedUnits / capUnits : 0
    const startProgress = sourceUnits > 0 ? pouredBeforeUnits / sourceUnits : 0
    const endProgress = sourceUnits > 0 ? totalReceivedUnits / sourceUnits : 0

    let status
    if (capUnits > 0 && receivedUnits === capUnits) {
      status = 'full'
      filledCount++
    } else if (receivedUnits > 0) {
      status = 'partial'
      partialCount++
    } else {
      status = 'empty'
      emptyCount++
    }

    return {
      index,
      id,
      name: byId[id].name,
      capacity: capUnits / 1000,
      received: receivedUnits / 1000,
      unfilled: (capUnits - receivedUnits) / 1000,
      fill,
      startProgress,
      endProgress,
      startVolume: pouredBeforeUnits / 1000,
      endVolume: totalReceivedUnits / 1000,
      status,
      overflowAfter: remainingUnits / 1000,
    }
  })

  const totalCapacity = totalCapacityUnits / 1000
  const totalReceived = totalReceivedUnits / 1000
  const overflowRemainder = remainingUnits / 1000
  const unfilledCapacity = (totalCapacityUnits - totalReceivedUnits) / 1000

  return {
    ids: cleanIds,
    targets: cleanTargets,
    metric: m,
    unit: displayUnit,
    format,
    sourceTotal,
    totalCapacity,
    totalReceived,
    overflowRemainder,
    unfilledCapacity,
    filledCount,
    partialCount,
    emptyCount,
    parts,
    steps,
  }
}

/**
 * Evaluate exact instantaneous fills, active vessel index, and active
 * spillover streams at any normalized pour progress in [0, 1].
 */
export function cascadeAtProgress(cascade, progress) {
  const p = clamp(Number.isFinite(progress) ? progress : 0, 0, 1)
  const sourceTotal = cascade?.sourceTotal ?? 0
  const steps = cascade?.steps ?? []
  const poured = sourceTotal * p
  const remaining = sourceTotal * (1 - p)

  const stepFills = steps.map(step => {
    if (p <= 0 || sourceTotal <= 0 || step.received <= 0) return 0
    if (p >= step.endProgress) return step.fill
    if (p <= step.startProgress) return 0
    const span = step.endProgress - step.startProgress
    if (span <= 0) return step.fill
    return clamp(((p - step.startProgress) / span) * step.fill, 0, step.fill)
  })

  let activeIndex = -1
  if (p > 0 && sourceTotal > 0 && steps.length > 0) {
    if (p >= 1) {
      for (let i = steps.length - 1; i >= 0; i--) {
        if (steps[i].received > 0) {
          activeIndex = i
          break
        }
      }
    } else {
      for (let i = 0; i < steps.length; i++) {
        const s = steps[i]
        if (s.received > 0 && p > s.startProgress && p <= s.endProgress) {
          activeIndex = i
          break
        }
      }
      if (activeIndex === -1) {
        // Past the final step's endProgress (overflowing the end of the queue).
        for (let i = steps.length - 1; i >= 0; i--) {
          if (steps[i].received > 0 && p >= sEnd(steps[i])) {
            activeIndex = i
            break
          }
        }
      }
    }
  }

  const spillingEdges = []
  if (p > 0 && sourceTotal > 0) {
    for (let i = 0; i < steps.length - 1; i++) {
      const curr = steps[i]
      const next = steps[i + 1]
      if (curr.status === 'full' && next.received > 0 && p >= curr.endProgress) {
        spillingEdges.push(i)
      }
    }
  }

  const lastStep = steps.length > 0 ? steps[steps.length - 1] : null
  const overflowingEnd = Boolean(
    lastStep &&
    lastStep.status === 'full' &&
    (cascade?.overflowRemainder ?? 0) > 0 &&
    p > lastStep.endProgress
  )

  return {
    poured,
    remaining,
    stepFills,
    activeIndex,
    spillingEdges,
    overflowingEnd,
  }
}

function sEnd(step) {
  return step.endProgress
}

/**
 * Find the best next destination country to absorb leftover spillover volume.
 */
export function suggestNextTarget(cascade, population = null) {
  if (!cascade || cascade.overflowRemainder <= 0) return null
  const excluded = new Set([...cascade.ids, ...cascade.targets])
  const goal = cascade.overflowRemainder
  let best = null
  let bestScore = Infinity

  for (const c of countries) {
    if (excluded.has(c.id)) continue
    const val = metricValue(c.id, cascade.metric, population)
    if (val <= 0) continue
    // Slightly prefer a country big enough to absorb the remainder without huge excess.
    const ratio = val / goal
    const score = Math.abs(Math.log(ratio)) + (val < goal ? 0.12 : 0)
    if (score < bestScore) {
      bestScore = score
      best = { id: c.id, name: c.name, capacity: val }
    }
  }

  return best
}

/**
 * Identify if a target queue matches a curated preset (ignoring excluded sources).
 */
export function matchingPreset(targets = [], ids = []) {
  const sourceSet = new Set(ids)
  const key = targets.join(',')
  if (!key) return null
  for (const preset of CASCADE_PRESETS) {
    const filtered = preset.targets.filter(id => !sourceSet.has(id))
    if (filtered.length && filtered.join(',') === key) return preset
  }
  return null
}

/**
 * Produce a punchy, human-readable summary sentence for the cascade outcome.
 */
export function cascadeHeadline(cascade, activePreset = null) {
  if (!cascade || !cascade.ids.length || cascade.sourceTotal <= 0) {
    return 'Select a source country to start a spillover cascade.'
  }
  const sourceLabel =
    cascade.ids.length === 1
      ? byId[cascade.ids[0]]?.name ?? cascade.ids[0]
      : `${cascade.ids.length} combined countries`

  const totalSteps = cascade.steps.length
  if (totalSteps === 0) {
    return `${sourceLabel} (${cascade.format(cascade.sourceTotal)}) is ready — add destinations to pour.`
  }

  const presetPhrase = activePreset
    ? `all ${totalSteps} ${totalSteps === 1 ? 'country' : 'countries'} of ${activePreset.label}`
    : totalSteps === 1
      ? cascade.steps[0].name
      : `all ${totalSteps} destinations`

  if (cascade.filledCount === totalSteps) {
    if (cascade.overflowRemainder > 0) {
      const ratio = cascade.totalCapacity > 0
        ? ` (${ratioText(cascade.sourceTotal / cascade.totalCapacity)}× total capacity)`
        : ''
      return `${sourceLabel} fills ${presetPhrase} with ${cascade.format(cascade.overflowRemainder)} left over${ratio}.`
    }
    return `${sourceLabel} fills ${presetPhrase} to the brim with nothing left over.`
  }

  const partialStep = cascade.steps.find(s => s.status === 'partial')
  if (cascade.filledCount > 0 && partialStep) {
    const countLabel = cascade.filledCount === 1 ? '1 country' : `${cascade.filledCount} countries`
    return `${sourceLabel} fills ${countLabel} completely + ${percent(partialStep.fill)} of ${partialStep.name} before running dry.`
  }

  if (cascade.filledCount > 0) {
    const countLabel = cascade.filledCount === 1 ? '1 country' : `${cascade.filledCount} countries`
    return `${sourceLabel} fills ${countLabel} completely before running dry.`
  }

  if (partialStep) {
    return `${sourceLabel} fills ${percent(partialStep.fill)} of ${partialStep.name} before running dry.`
  }

  return `${sourceLabel} cannot fill any destination in the queue.`
}
