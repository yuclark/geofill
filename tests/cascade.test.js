import { test } from 'node:test'
import assert from 'node:assert/strict'
import { byId } from '../lib/areas.js'
import {
  CASCADE_PRESETS,
  CASCADE_PRESETS_BY_ID,
  cascadeAtProgress,
  cascadeHeadline,
  computeCascade,
  defaultCascadeTargets,
  matchingPreset,
  suggestNextTarget,
} from '../lib/cascade.js'
import population from '../public/population.json' with { type: 'json' }

test('all CASCADE_PRESETS contain only valid byId codes with no duplicates', () => {
  const expectedIds = [
    'western-europe',
    'nordics',
    'asean',
    'east-asia',
    'south-america',
    'g7',
    'mediterranean',
  ]
  assert.deepEqual(
    CASCADE_PRESETS.map(p => p.id),
    expectedIds
  )

  for (const preset of CASCADE_PRESETS) {
    assert.ok(preset.label && preset.label.length > 0, `${preset.id}: has label`)
    assert.ok(Array.isArray(preset.targets) && preset.targets.length >= 5, `${preset.id}: has >= 5 targets`)
    assert.equal(
      new Set(preset.targets).size,
      preset.targets.length,
      `${preset.id}: no duplicate targets`
    )
    for (const code of preset.targets) {
      assert.ok(Object.hasOwn(byId, code), `${preset.id}: ${code} exists in byId`)
    }
  }
})

test('volume conservation holds for overflowing cascade (Russia into Western Europe)', () => {
  const westernEurope = CASCADE_PRESETS_BY_ID['western-europe'].targets
  const c = computeCascade({ ids: ['RU'], targets: westernEurope, metric: 'total' })

  assert.equal(c.filledCount, westernEurope.length)
  assert.equal(c.partialCount, 0)
  assert.equal(c.emptyCount, 0)
  assert.equal(c.unfilledCapacity, 0)
  assert.ok(c.overflowRemainder > 0, 'Russia should overflow all of Western Europe')
  assert.ok(
    Math.abs(c.totalReceived + c.overflowRemainder - c.sourceTotal) < 1e-6,
    'totalReceived + overflowRemainder must equal sourceTotal'
  )
  assert.ok(
    Math.abs(c.totalReceived + c.unfilledCapacity - c.totalCapacity) < 1e-6,
    'totalReceived + unfilledCapacity must equal totalCapacity'
  )
  assert.equal(c.steps.at(-1).overflowAfter, c.overflowRemainder)

  for (const step of c.steps) {
    assert.equal(step.status, 'full')
    assert.equal(step.fill, 1)
    assert.equal(step.received, step.capacity)
  }

  const suggestion = suggestNextTarget(c)
  assert.ok(suggestion && Object.hasOwn(byId, suggestion.id))
  assert.ok(!c.ids.includes(suggestion.id) && !c.targets.includes(suggestion.id))

  const headline = cascadeHeadline(c, matchingPreset(c.targets, c.ids))
  assert.match(headline, /Russia fills all 8 countries of Western Europe/)
})

test('volume conservation holds for dry-out cascade (Philippines into Western Europe)', () => {
  const westernEurope = CASCADE_PRESETS_BY_ID['western-europe'].targets
  const c = computeCascade({ ids: ['PH'], targets: westernEurope, metric: 'total' })

  assert.equal(c.filledCount, 0)
  assert.equal(c.partialCount, 1)
  assert.equal(c.emptyCount, westernEurope.length - 1)
  assert.equal(c.overflowRemainder, 0)
  assert.ok(c.unfilledCapacity > 0)
  assert.ok(
    Math.abs(c.totalReceived + c.overflowRemainder - c.sourceTotal) < 1e-6,
    'totalReceived + overflowRemainder must equal sourceTotal'
  )
  assert.ok(
    Math.abs(c.totalReceived + c.unfilledCapacity - c.totalCapacity) < 1e-6,
    'totalReceived + unfilledCapacity must equal totalCapacity'
  )

  assert.equal(c.steps[0].id, 'FR')
  assert.equal(c.steps[0].status, 'partial')
  assert.ok(c.steps[0].fill > 0.4 && c.steps[0].fill < 0.5)
  assert.equal(c.steps[0].overflowAfter, 0)
  for (let i = 1; i < c.steps.length; i++) {
    assert.equal(c.steps[i].status, 'empty')
    assert.equal(c.steps[i].fill, 0)
    assert.equal(c.steps[i].received, 0)
  }
})

test('partial multi-vessel dry-out cascade (Brazil into Western Europe + Russia) conserves exact volume', () => {
  // Brazil (~8.51M km²) overflows Western Europe (~2.19M) and partially fills Russia (~17.1M).
  const targets = [...CASCADE_PRESETS_BY_ID['western-europe'].targets, 'RU', 'CA']
  const c = computeCascade({ ids: ['BR'], targets, metric: 'total' })

  assert.equal(c.filledCount, 8)
  assert.equal(c.partialCount, 1)
  assert.equal(c.emptyCount, 1)
  assert.equal(c.steps[8].id, 'RU')
  assert.equal(c.steps[8].status, 'partial')
  assert.equal(c.steps[9].id, 'CA')
  assert.equal(c.steps[9].status, 'empty')
  assert.equal(c.overflowRemainder, 0)
  assert.ok(Math.abs(c.totalReceived + c.overflowRemainder - c.sourceTotal) < 1e-6)

  const sumStepReceived = c.steps.reduce((s, st) => s + st.received, 0)
  assert.ok(Math.abs(sumStepReceived - c.sourceTotal) < 1e-6)

  const headline = cascadeHeadline(c)
  assert.match(headline, /Brazil fills 8 countries completely \+ .* of Russia before running dry\./)
})

test('sequential startProgress / endProgress ordering and cascadeAtProgress at 0, 0.25, 0.5, 1.0', () => {
  const c = computeCascade({
    ids: ['RU'],
    targets: ['CN', 'BR', 'IN', 'FR'],
    metric: 'total',
  })

  // RU (17.1M) > CN (9.60M) + BR (8.51M) = 18.11M, so CN is full, BR is partial, IN & FR are empty.
  assert.equal(c.steps[0].status, 'full')
  assert.equal(c.steps[1].status, 'partial')
  assert.equal(c.steps[2].status, 'empty')
  assert.equal(c.steps[3].status, 'empty')

  let prevEnd = 0
  for (const step of c.steps) {
    assert.ok(step.startProgress >= 0 && step.startProgress <= 1)
    assert.ok(step.endProgress >= step.startProgress && step.endProgress <= 1)
    assert.ok(Math.abs(step.startProgress - prevEnd) < 1e-12)
    prevEnd = step.endProgress
  }

  // Progress = 0
  const at0 = cascadeAtProgress(c, 0)
  assert.equal(at0.poured, 0)
  assert.equal(at0.remaining, c.sourceTotal)
  assert.deepEqual(at0.stepFills, [0, 0, 0, 0])
  assert.equal(at0.activeIndex, -1)
  assert.deepEqual(at0.spillingEdges, [])
  assert.equal(at0.overflowingEnd, false)

  // Progress = 0.25 (still filling CN, since CN is ~56% of RU)
  const at25 = cascadeAtProgress(c, 0.25)
  assert.ok(Math.abs(at25.poured - c.sourceTotal * 0.25) < 1e-6)
  assert.ok(Math.abs(at25.remaining - c.sourceTotal * 0.75) < 1e-6)
  assert.ok(at25.stepFills[0] > 0 && at25.stepFills[0] < 1)
  assert.equal(at25.stepFills[1], 0)
  assert.equal(at25.activeIndex, 0)
  assert.deepEqual(at25.spillingEdges, [])
  assert.equal(at25.overflowingEnd, false)

  // Progress = 0.5 (still inside CN because 9.6 / 17.1 ≈ 0.561)
  const at50 = cascadeAtProgress(c, 0.5)
  assert.ok(at50.stepFills[0] > at25.stepFills[0] && at50.stepFills[0] < 1)
  assert.equal(at50.stepFills[1], 0)
  assert.equal(at50.activeIndex, 0)

  // Progress = 0.75 (CN is full, spilling into BR!)
  const at75 = cascadeAtProgress(c, 0.75)
  assert.equal(at75.stepFills[0], 1)
  assert.ok(at75.stepFills[1] > 0 && at75.stepFills[1] < 1)
  assert.equal(at75.stepFills[2], 0)
  assert.equal(at75.activeIndex, 1)
  assert.deepEqual(at75.spillingEdges, [0])
  assert.equal(at75.overflowingEnd, false)

  // Progress = 1.0
  const at100 = cascadeAtProgress(c, 1)
  assert.equal(at100.poured, c.sourceTotal)
  assert.equal(at100.remaining, 0)
  assert.equal(at100.stepFills[0], 1)
  assert.ok(Math.abs(at100.stepFills[1] - c.steps[1].fill) < 1e-12)
  assert.equal(at100.stepFills[2], 0)
  assert.equal(at100.activeIndex, 1)
  assert.deepEqual(at100.spillingEdges, [0])
  assert.equal(at100.overflowingEnd, false)

  // Overflowing end test: RU into Nordics
  const nordics = computeCascade({
    ids: ['RU'],
    targets: CASCADE_PRESETS_BY_ID.nordics.targets,
    metric: 'total',
  })
  const nordicsMid = cascadeAtProgress(nordics, 0.5)
  assert.equal(nordicsMid.overflowingEnd, true)
  assert.deepEqual(nordicsMid.spillingEdges, [0, 1, 2, 3])
  assert.equal(nordicsMid.stepFills.every(f => f === 1), true)

  const nordicsEnd = cascadeAtProgress(nordics, 1)
  assert.equal(nordicsEnd.overflowingEnd, true)
})

test('population metric works accurately with public/population.json', () => {
  const nordics = CASCADE_PRESETS_BY_ID.nordics.targets
  const popCascade = computeCascade({
    ids: ['IN'],
    targets: nordics,
    metric: 'population',
    population,
  })

  assert.equal(popCascade.metric, 'population')
  assert.equal(popCascade.unit, 'people')
  assert.equal(popCascade.sourceTotal, population.values.IN)
  assert.equal(popCascade.filledCount, nordics.length)
  assert.ok(popCascade.overflowRemainder > 1_000_000_000)
  assert.ok(
    Math.abs(popCascade.totalReceived + popCascade.overflowRemainder - popCascade.sourceTotal) < 1e-6
  )
  assert.match(popCascade.format(popCascade.sourceTotal), /people$/)

  // Small population source drying out in a larger destination queue
  const smallPop = computeCascade({
    ids: ['IS'],
    targets: ['JP', 'KR'],
    metric: 'population',
    population,
  })
  assert.equal(smallPop.filledCount, 0)
  assert.equal(smallPop.partialCount, 1)
  assert.equal(smallPop.emptyCount, 1)
  assert.equal(smallPop.overflowRemainder, 0)
  assert.ok(
    Math.abs(smallPop.totalReceived + smallPop.overflowRemainder - smallPop.sourceTotal) < 1e-6
  )
})

test('defaultCascadeTargets starts with target, excludes sources, and avoids duplicates', () => {
  const ruToJp = defaultCascadeTargets(['RU'], 'JP', 'total')
  assert.equal(ruToJp[0], 'JP')
  assert.ok(ruToJp.length >= 4 && ruToJp.length <= 5)
  assert.ok(!ruToJp.includes('RU'))
  assert.equal(new Set(ruToJp).size, ruToJp.length)

  const phToMn = defaultCascadeTargets(['PH'], 'MN', 'total')
  assert.equal(phToMn[0], 'MN')
  assert.ok(phToMn.length >= 4 && phToMn.length <= 5)
  assert.ok(!phToMn.includes('PH'))

  // Target overlapping source is excluded cleanly
  const overlap = defaultCascadeTargets(['FR', 'DE'], 'FR', 'total')
  assert.ok(!overlap.includes('FR') && !overlap.includes('DE'))
  assert.ok(overlap.length >= 4)
})

test('edge cases: empty ids, empty targets, overlapping ids, duplicates, invalid IDs, fractional areas', () => {
  // Empty ids
  const noSource = computeCascade({ ids: [], targets: ['FR', 'DE'] })
  assert.equal(noSource.sourceTotal, 0)
  assert.equal(noSource.totalReceived, 0)
  assert.equal(noSource.overflowRemainder, 0)
  assert.equal(noSource.emptyCount, 2)
  assert.equal(noSource.unfilledCapacity, noSource.totalCapacity)
  const noSourceFrame = cascadeAtProgress(noSource, 0.5)
  assert.equal(noSourceFrame.activeIndex, -1)
  assert.deepEqual(noSourceFrame.stepFills, [0, 0])
  assert.equal(noSourceFrame.overflowingEnd, false)

  // Empty targets
  const noTargets = computeCascade({ ids: ['FR'], targets: [] })
  assert.equal(noTargets.steps.length, 0)
  assert.equal(noTargets.totalCapacity, 0)
  assert.equal(noTargets.totalReceived, 0)
  assert.equal(noTargets.overflowRemainder, noTargets.sourceTotal)
  assert.equal(cascadeAtProgress(noTargets, 1).overflowingEnd, false)

  // Target overlapping ids, duplicate targets, and invalid IDs
  const messy = computeCascade({
    ids: ['FR', 'FR', 'INVALID'],
    targets: ['FR', 'DE', 'DE', 'NOPE', 'IT', null, undefined],
  })
  assert.deepEqual(messy.ids, ['FR'])
  assert.deepEqual(messy.targets, ['DE', 'IT'])
  assert.equal(messy.steps.length, 2)
  assert.ok(Math.abs(messy.totalReceived + messy.overflowRemainder - messy.sourceTotal) < 1e-6)

  // Exact thousandth-unit arithmetic with Vatican City (0.44 km²)
  const tiny = computeCascade({ ids: ['VA'], targets: ['MC', 'NR'] })
  assert.equal(tiny.sourceTotal, 0.44)
  assert.ok(Math.abs(tiny.totalReceived + tiny.overflowRemainder - 0.44) < 1e-9)

  // Land metric and multi-source parts
  const multi = computeCascade({ ids: ['FR', 'ES'], targets: ['DE', 'IT', 'GB'], metric: 'land' })
  assert.equal(multi.parts.length, 2)
  assert.equal(multi.parts[0].start, 0)
  assert.equal(multi.parts[1].end, 1)
  assert.ok(Math.abs(multi.parts[0].end - multi.parts[1].start) < 1e-12)
  assert.ok(Math.abs(multi.totalReceived + multi.overflowRemainder - multi.sourceTotal) < 1e-6)
})
