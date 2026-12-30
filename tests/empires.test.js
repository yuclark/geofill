import {test} from 'node:test'
import assert from 'node:assert/strict'
import {createCanvas, Path2D as CanvasPath2D} from '@napi-rs/canvas'
import {byId} from '../lib/areas.js'
import {
  POPULATION_YEARS,
  empires,
  empireById,
  compareEmpire,
  empireShape,
  populationAtYear,
  findCrossovers
} from '../lib/empires.js'
import {measure, percent} from '../lib/engine.js'
import {paint} from '../lib/liquid.js'
import atlas from '../public/atlas.json' with {type: 'json'}
import population2023 from '../public/population.json' with {type: 'json'}
import populationHistory from '../public/population-history.json' with {type: 'json'}

test('all 14 historical empires have valid metadata, members, and measurable silhouettes', () => {
  assert.equal(empires.length, 14)
  assert.equal(new Set(empires.map(e => e.id)).size, 14)
  assert.equal(Object.keys(empireById).length, 14)

  const prevPath2D = globalThis.Path2D
  try {
    // Verify Node-safe shape creation when Path2D is unavailable.
    delete globalThis.Path2D
    for (const empire of empires) {
      assert.ok(empire.area > 0, `${empire.id} must have positive peak area`)
      assert.ok(empire.name && empire.span && empire.peakLabel && empire.caption && empire.color, empire.id)
      assert.ok(Array.isArray(empire.members) && empire.members.length > 0, empire.id)
      for (const code of empire.members) {
        assert.ok(Object.hasOwn(byId, code), `${empire.id} has unknown member ${code}`)
        assert.ok(Object.hasOwn(atlas, code), `${empire.id} member ${code} missing from atlas`)
      }

      const shape = empireShape(empire, atlas)
      assert.ok(shape, `empireShape returned null for ${empire.id}`)
      assert.equal(shape.path, null)
      assert.ok(shape.rings.length > 0, empire.id)
      assert.ok(shape.box.w > 0 && shape.box.h > 0, empire.id)

      const gauge = measure(shape.rings, shape.box)
      assert.ok(gauge.total > 0, `${empire.id} measured total must be positive`)
      assert.ok(Math.abs(gauge.below(gauge.surface(0.5)) - 0.5) < 0.002, `${empire.id} 50% fill accuracy`)
    }
  } finally {
    if (prevPath2D !== undefined) globalThis.Path2D = prevPath2D
  }
})

test('empireShape creates Path2D and paints liquid cleanly when canvas is available', () => {
  const prevPath2D = globalThis.Path2D
  globalThis.Path2D = CanvasPath2D
  try {
    for (const id of ['british', 'roman', 'mongol']) {
      const shape = empireShape(id, atlas)
      assert.ok(shape.path instanceof CanvasPath2D)
      const comparison = compareEmpire(id, 'US', 'into-country')
      const ctx = createCanvas(240, 160).getContext('2d')
      const scale = Math.min(200 / shape.box.w, 120 / shape.box.h)
      ctx.save()
      ctx.translate(120, 80)
      ctx.scale(scale, scale)
      ctx.translate(-shape.box.x - shape.box.w / 2, -shape.box.y - shape.box.h / 2)
      paint(ctx, shape, scale, 0.55, 0.4, true, true, 1, {comparison, progress: 0.45})
      ctx.restore()
      const pixels = ctx.getImageData(0, 0, 240, 160).data
      let painted = 0
      for (let i = 3; i < pixels.length; i += 4) if (pixels[i] > 0) painted++
      assert.ok(painted > 500, `${id} should render visible pixels`)
    }
  } finally {
    if (prevPath2D !== undefined) globalThis.Path2D = prevPath2D
    else delete globalThis.Path2D
  }
})

test('compareEmpire computes exact ratios, full copies, remainders, and directions', () => {
  const intoUS = compareEmpire('roman', 'US', 'into-country')
  assert.equal(intoUS.empire.id, 'roman')
  assert.equal(intoUS.country.id, 'US')
  assert.equal(intoUS.direction, 'into-country')
  assert.equal(intoUS.metric, 'total')
  assert.equal(intoUS.source, 5000000)
  assert.equal(intoUS.target, byId.US.total)
  assert.equal(intoUS.full, 0)
  assert.equal(intoUS.remainder, 5000000)
  assert.equal(intoUS.short, byId.US.total - 5000000)
  assert.ok(Math.abs(intoUS.ratio - 5000000 / byId.US.total) < 1e-12)
  assert.equal(percent(intoUS.ratio), percent(5000000 / byId.US.total))
  assert.equal(intoUS.parts.length, 1)
  assert.equal(intoUS.parts[0].color, empireById.roman.color)
  assert.equal(intoUS.format(5000000), '5,000,000 km²')

  const usIntoRoman = compareEmpire('roman', 'US', 'into-empire')
  assert.equal(usIntoRoman.direction, 'into-empire')
  assert.equal(usIntoRoman.source, byId.US.total)
  assert.equal(usIntoRoman.target, 5000000)
  assert.equal(usIntoRoman.full, 1)
  assert.equal(usIntoRoman.remainder, byId.US.total - 5000000)
  assert.equal(usIntoRoman.short, 0)
  assert.ok(Math.abs(usIntoRoman.ratio - byId.US.total / 5000000) < 1e-12)
  assert.ok(Math.abs(usIntoRoman.fraction - (byId.US.total - 5000000) / 5000000) < 1e-12)

  // Land metric uses country.land rather than country.total.
  const landComp = compareEmpire('mongol', 'CN', 'into-country', 'land')
  assert.equal(landComp.metric, 'land')
  assert.equal(landComp.target, byId.CN.land)
  assert.equal(landComp.full, 2)
  assert.equal(landComp.remainder, 24000000 - 2 * byId.CN.land)

  // Invalid inputs fail gracefully with zeroed metrics.
  const missing = compareEmpire('atlantis', 'US')
  assert.equal(missing.ratio, 0)
  assert.equal(missing.parts.length, 0)
})

test('population-history.json covers all 17 years, matches 2023 baseline, and interpolates linearly', () => {
  assert.deepEqual(populationHistory.years, POPULATION_YEARS)
  assert.equal(populationHistory.years.length, 17)
  assert.ok(populationHistory.source.includes('World Population Prospects 2024'))

  const snap2023 = populationAtYear(populationHistory, 2023)
  assert.equal(snap2023.year, 2023)
  assert.equal(snap2023.projected, false)
  assert.equal(snap2023.source, populationHistory.source)

  // Major countries plus all 231 countries in public/population.json match exactly.
  for (const id of ['IN', 'CN', 'US', 'PH', 'NG', 'MN', 'AX', 'NF']) {
    assert.equal(snap2023.values[id], population2023.values[id], `2023 mismatch for ${id}`)
  }
  for (const [id, expected] of Object.entries(population2023.values)) {
    assert.equal(snap2023.values[id], expected, `2023 baseline mismatch for ${id}`)
  }

  // Linear interpolation at 2035 sits strictly between 2030 and 2040 and marks projected=true.
  const snap2030 = populationAtYear(populationHistory, 2030)
  const snap2035 = populationAtYear(populationHistory, 2035)
  const snap2040 = populationAtYear(populationHistory, 2040)
  assert.equal(snap2035.year, 2035)
  assert.equal(snap2035.projected, true)
  assert.equal(populationAtYear(populationHistory, 1950).projected, false)
  assert.equal(populationAtYear(populationHistory, 2024).projected, true)

  for (const id of ['IN', 'CN', 'US', 'NG', 'PH']) {
    const a = snap2030.values[id]
    const mid = snap2035.values[id]
    const b = snap2040.values[id]
    const lo = Math.min(a, b)
    const hi = Math.max(a, b)
    assert.ok(mid > lo && mid < hi, `expected ${id} 2035 (${mid}) strictly between ${a} and ${b}`)
    assert.equal(mid, Math.round((a + b) / 2), `exact midpoint interpolation for ${id}`)
  }

  // Out-of-bounds years clamp cleanly.
  assert.equal(populationAtYear(populationHistory, 1800).year, 1950)
  assert.equal(populationAtYear(populationHistory, 2300).year, 2100)
})

test('findCrossovers detects historical and projected population lead swaps', () => {
  const inCn = findCrossovers(populationHistory, 'IN', 'CN')
  assert.ok(inCn.length >= 1, 'expected India/China crossover')
  assert.equal(inCn[0].overtaker, 'IN')
  assert.equal(inCn[0].overtaken, 'CN')
  assert.ok(inCn[0].year >= 2021 && inCn[0].year <= 2024, `unexpected IN/CN crossover year ${inCn[0].year}`)
  assert.equal(inCn[0].projected, inCn[0].year > 2023)

  // Symmetric order produces the exact same crossover event.
  assert.deepEqual(findCrossovers(populationHistory, 'CN', 'IN'), inCn)

  // Projected future crossover: Nigeria overtaking the United States.
  const ngUs = findCrossovers(populationHistory, 'NG', 'US')
  assert.ok(ngUs.length >= 1, 'expected Nigeria/US crossover')
  assert.equal(ngUs[0].overtaker, 'NG')
  assert.equal(ngUs[0].overtaken, 'US')
  assert.equal(ngUs[0].projected, true)
  assert.ok(ngUs[0].year > 2040 && ngUs[0].year < 2080)

  // Same country or missing data yields no crossovers.
  assert.deepEqual(findCrossovers(populationHistory, 'US', 'US'), [])
  assert.deepEqual(findCrossovers(populationHistory, 'US', 'AQ'), [])
})
