import { test } from 'node:test'
import assert from 'node:assert/strict'
import { packShapes, packCountries, rasterizeRings, ROTATION_MODES } from '../lib/packing.js'
import atlas from '../public/atlas.json' with { type: 'json' }

function assertValidPacking(result, label) {
  assert.equal(result.count, result.placements.length, `${label}: count matches placements.length`)
  if (result.placements.length === 0) return

  const { outerRings, targetBox, cellSize, cols, rows } = result
  const targetMask = rasterizeRings(outerRings, targetBox, cellSize, cols, rows)
  const occupied = new Uint8Array(targetMask.length)

  for (let i = 0; i < result.placements.length; i++) {
    const p = result.placements[i]
    assert.ok(Number.isFinite(p.x) && Number.isFinite(p.y), `${label} copy #${i}: finite x/y`)
    assert.ok(Number.isFinite(p.cx) && Number.isFinite(p.cy), `${label} copy #${i}: finite cx/cy`)
    assert.ok(Number.isFinite(p.angle), `${label} copy #${i}: finite angle`)
    assert.ok(Array.isArray(p.rings) && p.rings.length > 0, `${label} copy #${i}: non-empty rings`)

    const copyMask = rasterizeRings(p.rings, targetBox, cellSize, cols, rows)
    let copyCells = 0
    for (let idx = 0; idx < copyMask.length; idx++) {
      if (!copyMask[idx]) continue
      copyCells++
      assert.equal(targetMask[idx], 1, `${label} copy #${i}: cell ${idx} must lie inside target mask`)
      assert.equal(occupied[idx], 0, `${label} copy #${i}: cell ${idx} must not overlap previous copy`)
      occupied[idx] = 1
    }

    // For tiny sub-cell polygons (e.g. Vatican City inside Russia), check center cell containment & uniqueness.
    if (copyCells === 0) {
      const gx = Math.floor((p.cx - targetBox.x) / cellSize)
      const gy = Math.floor((p.cy - targetBox.y) / cellSize)
      assert.ok(gx >= 0 && gx < cols && gy >= 0 && gy < rows, `${label} copy #${i}: center within grid`)
      const idx = gy * cols + gx
      assert.equal(targetMask[idx], 1, `${label} copy #${i}: sub-cell center inside target mask`)
      assert.equal(occupied[idx], 0, `${label} copy #${i}: sub-cell center non-overlapping`)
      occupied[idx] = 1
    }
  }
}

test('Philippines inside Mongolia packs rigidly when rotated and respects liquid ratio bounds', () => {
  const rotated = packCountries(atlas, 'PH', 'MN', { rotations: ROTATION_MODES.right })
  assert.equal(rotated.swapped, false)
  assert.equal(rotated.innerId, 'PH')
  assert.equal(rotated.outerId, 'MN')
  assert.ok(rotated.liquidRatio > 5 && rotated.liquidRatio < 5.5)
  assert.ok(rotated.rigidCount >= 1, `expected >= 1 rigid fit for PH in MN, got ${rotated.rigidCount}`)
  assert.ok(rotated.rigidCount <= Math.ceil(rotated.liquidRatio) + 1)
  assert.ok(rotated.packingEfficiency > 0 && rotated.packingEfficiency <= 1)
  assertValidPacking(rotated, 'PH in MN (90°)')

  // Upright Philippines is taller than Mongolia's north-south span, so 0 upright rigid copies fit.
  const upright = packCountries(atlas, 'PH', 'MN', { rotations: ROTATION_MODES.fixed })
  assert.equal(upright.rigidCount, 0)
  assert.equal(upright.packingEfficiency, 0)
})

test('Switzerland inside Brazil packs many non-overlapping copies across rotation modes', () => {
  const fixed = packCountries(atlas, 'CH', 'BR', { rotations: ROTATION_MODES.fixed })
  const free = packCountries(atlas, 'CH', 'BR', { rotations: ROTATION_MODES.free })

  for (const [name, res] of [
    ['CH in BR (0°)', fixed],
    ['CH in BR (30°)', free]
  ]) {
    assert.equal(res.swapped, false)
    assert.equal(res.innerId, 'CH')
    assert.equal(res.outerId, 'BR')
    assert.equal(res.capped, false)
    assert.ok(res.rigidCount >= 100, `${name}: expected >= 100 copies, got ${res.rigidCount}`)
    assert.ok(res.rigidCount <= Math.ceil(res.liquidRatio) + 1)
    assert.ok(res.packingEfficiency > 0.5 && res.packingEfficiency <= 1)
    assertValidPacking(res, name)
  }

  assert.ok(free.rigidCount >= fixed.rigidCount, 'free rotation should pack at least as many copies as fixed 0°')
})

test('Russia vs Japan auto-swaps smaller inside larger, while forceDirection preserves raw order', () => {
  const auto = packCountries(atlas, 'RU', 'JP', { rotations: ROTATION_MODES.right })
  assert.equal(auto.swapped, true)
  assert.equal(auto.innerId, 'JP')
  assert.equal(auto.outerId, 'RU')
  assert.ok(auto.liquidRatio > 40)
  assert.ok(auto.rigidCount >= 1, `expected >= 1 Japan inside Russia, got ${auto.rigidCount}`)
  assert.ok(auto.rigidCount <= Math.ceil(auto.liquidRatio) + 1)
  assertValidPacking(auto, 'RU vs JP auto-swap')

  const forced = packCountries(atlas, 'RU', 'JP', {
    rotations: ROTATION_MODES.right,
    forceDirection: true
  })
  assert.equal(forced.swapped, false)
  assert.equal(forced.innerId, 'RU')
  assert.equal(forced.outerId, 'JP')
  assert.equal(forced.rigidCount, 0)
  assert.equal(forced.capped, false)
})

test('identical country pair (Japan vs Japan) fits exactly 1 copy at 100% efficiency', () => {
  const same = packCountries(atlas, 'JP', 'JP', { rotations: ROTATION_MODES.fixed })
  assert.equal(same.swapped, false)
  assert.equal(same.innerId, 'JP')
  assert.equal(same.outerId, 'JP')
  assert.equal(same.rigidCount, 1)
  assert.equal(same.capped, false)
  assert.ok(Math.abs(same.liquidRatio - 1) < 1e-9)
  assert.equal(same.packingEfficiency, 1)
  assertValidPacking(same, 'JP vs JP')
})

test('packShapes handles holes, determinism, and oversized source shapes cleanly', () => {
  // 10x10 outer square with a 4x4 hole in the center; pack 2x2 squares around the hole.
  const outerWithHole = [
    [
      [0, 0],
      [10, 0],
      [10, 10],
      [0, 10]
    ],
    [
      [3, 3],
      [7, 3],
      [7, 7],
      [3, 7]
    ]
  ]
  const smallSquare = [
    [
      [0, 0],
      [2, 0],
      [2, 2],
      [0, 2]
    ]
  ]

  const a = packShapes(smallSquare, outerWithHole, { resolution: 50, rotations: [0] })
  const b = packShapes(smallSquare, outerWithHole, { resolution: 50, rotations: [0] })

  assert.ok(a.count >= 12, `expected >= 12 small squares around hole, got ${a.count}`)
  assert.ok(a.count <= 21)
  assert.deepEqual(a.placements, b.placements, 'packing must be deterministic')
  assertValidPacking({ ...a, outerRings: outerWithHole }, 'synthetic hole')

  // Oversized source cannot fit in smaller target
  const tooBig = packShapes(outerWithHole, smallSquare, { resolution: 40 })
  assert.equal(tooBig.count, 0)
  assert.equal(tooBig.capped, false)
  assert.equal(tooBig.efficiency, 0)
})

test('edge cases: invalid IDs, unsupported metrics, and huge ratios hitting maxCopies cap', () => {
  const missingAtlas = packCountries(null, 'PH', 'MN')
  assert.equal(missingAtlas.rigidCount, 0)
  assert.deepEqual(missingAtlas.placements, [])
  assert.equal(missingAtlas.capped, false)

  const invalidIds = packCountries(atlas, 'XX', 'MN')
  assert.equal(invalidIds.rigidCount, 0)
  assert.equal(invalidIds.liquidRatio, 0)
  assert.equal(invalidIds.innerId, null)

  const emptyId = packCountries(atlas, '', 'BR')
  assert.equal(emptyId.rigidCount, 0)

  // Unsupported metric ('population') falls back safely to 'total' area.
  const popFallback = packCountries(atlas, 'CH', 'BR', {
    metric: 'population',
    rotations: ROTATION_MODES.fixed
  })
  assert.equal(popFallback.metric, 'total')
  assert.ok(popFallback.rigidCount >= 100)

  // Huge area ratio (Vatican City inside Russia) hits maxCopies cap cleanly without overflow.
  const cappedDefault = packCountries(atlas, 'VA', 'RU', { rotations: ROTATION_MODES.fixed })
  assert.equal(cappedDefault.rigidCount, 250)
  assert.equal(cappedDefault.placements.length, 250)
  assert.equal(cappedDefault.capped, true)
  assertValidPacking(cappedDefault, 'VA in RU (default cap)')

  const cappedSmall = packCountries(atlas, 'VA', 'RU', {
    rotations: ROTATION_MODES.fixed,
    maxCopies: 35
  })
  assert.equal(cappedSmall.rigidCount, 35)
  assert.equal(cappedSmall.capped, true)
  assertValidPacking(cappedSmall, 'VA in RU (cap 35)')
})
