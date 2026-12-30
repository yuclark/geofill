import { silhouette, bounds, signedArea } from './engine.js'
import { byId } from './areas.js'

export const ROTATION_MODES = {
  fixed: [0],
  right: [0, 90, 180, 270],
  free: [0, 30, 60, 90, 120, 150, 180, 210, 240, 270, 300, 330]
}

const SUBCELL_PHASES = [
  [0, -0.5],
  [-0.5, 0],
  [-0.5, -0.5]
]

/**
 * Even-odd horizontal scanline rasterizer onto a cols x rows occupancy grid.
 * Handles concave shapes, archipelagos, and holes consistently with measure().
 */
export function rasterizeRings(rings, box, cellSize, cols, rows, offsetX = 0, offsetY = 0) {
  const mask = new Uint8Array(cols * rows)
  if (!rings || !rings.length || cellSize <= 0 || cols <= 0 || rows <= 0) return mask

  const xs = []
  for (let ry = 0; ry < rows; ry++) {
    const y = box.y + (ry + 0.5 + offsetY) * cellSize
    xs.length = 0
    for (let r = 0; r < rings.length; r++) {
      const ring = rings[r]
      if (!ring || ring.length < 3) continue
      let a = ring[ring.length - 1]
      for (let i = 0; i < ring.length; i++) {
        const b = ring[i]
        if ((a[1] <= y && b[1] > y) || (b[1] <= y && a[1] > y)) {
          xs.push(a[0] + ((y - a[1]) * (b[0] - a[0])) / (b[1] - a[1]))
        }
        a = b
      }
    }
    if (xs.length < 2) continue
    xs.sort((u, v) => u - v)
    const rowBase = ry * cols
    for (let k = 1; k < xs.length; k += 2) {
      const c0 = Math.max(0, Math.ceil((xs[k - 1] - box.x) / cellSize - 0.5 - offsetX))
      const c1 = Math.min(cols - 1, Math.floor((xs[k] - box.x) / cellSize - 0.5 - offsetX))
      for (let c = c0; c <= c1; c++) mask[rowBase + c] = 1
    }
  }
  return mask
}

/**
 * Rotate polygon rings around their bounding box center (or explicit center).
 */
export function rotateRings(rings, angleDeg, center) {
  if (!rings || !rings.length) return []
  const norm = ((angleDeg % 360) + 360) % 360
  if (norm === 0) return rings.map(ring => ring.map(([x, y]) => [x, y]))

  const box = center ? null : bounds(rings)
  const cx = center ? center[0] : box.x + box.w / 2
  const cy = center ? center[1] : box.y + box.h / 2
  const rad = (norm * Math.PI) / 180
  const cos = Math.cos(rad)
  const sin = Math.sin(rad)

  return rings.map(ring =>
    ring.map(([x, y]) => {
      const dx = x - cx
      const dy = y - cy
      return [cx + dx * cos - dy * sin, cy + dx * sin + dy * cos]
    })
  )
}

function ringsTotalArea(rings) {
  if (!rings || !rings.length) return 0
  // Sum absolute ring areas; for simple polygons with holes of opposite winding
  // we check whether signed areas cancel cleanly, otherwise fall back to abs sum.
  let signedSum = 0
  let absSum = 0
  for (let i = 0; i < rings.length; i++) {
    const a = signedArea(rings[i])
    signedSum += a
    absSum += Math.abs(a)
  }
  return Math.abs(signedSum) > absSum * 0.05 ? Math.abs(signedSum) : absSum
}

function buildStamp(sourceRings, angle, cellSize, targetCols, offsetX = 0, offsetY = 0) {
  const rotated = rotateRings(sourceRings, angle)
  const rb = bounds(rotated)
  const pad = offsetX !== 0 || offsetY !== 0 ? 2 : 0
  const sw = Math.max(1, Math.ceil(rb.w / cellSize) + pad)
  const sh = Math.max(1, Math.ceil(rb.h / cellSize) + pad)
  const mask = rasterizeRings(rotated, rb, cellSize, sw, sh, offsetX, offsetY)

  const rawCells = []
  let minX = sw
  let maxX = -1
  let minY = sh
  let maxY = -1

  for (let ry = 0; ry < sh; ry++) {
    const rowBase = ry * sw
    for (let rx = 0; rx < sw; rx++) {
      if (mask[rowBase + rx]) {
        rawCells.push([rx, ry])
        if (rx < minX) minX = rx
        if (rx > maxX) maxX = rx
        if (ry < minY) minY = ry
        if (ry > maxY) maxY = ry
      }
    }
  }

  // Tiny sub-cell polygon (e.g. Vatican City inside Russia): occupy a single cell
  // centered on the polygon so placements remain bounded and non-overlapping.
  if (!rawCells.length) {
    return {
      angle,
      rotated,
      rb,
      nw: 1,
      nh: 1,
      minX: 0,
      minY: 0,
      offsetX,
      offsetY,
      subcell: true,
      cellCount: 1,
      offsets: new Int32Array([0]),
      edgeCells: [[0, 0]]
    }
  }

  // Order boundary cells first so invalid candidate placements reject in 1-2 lookups.
  const boundary = []
  const interior = []
  const edgeCells = []
  for (let i = 0; i < rawCells.length; i++) {
    const [rx, ry] = rawCells[i]
    const isEdge =
      rx === 0 ||
      ry === 0 ||
      rx === sw - 1 ||
      ry === sh - 1 ||
      !mask[(ry - 1) * sw + rx] ||
      !mask[(ry + 1) * sw + rx] ||
      !mask[ry * sw + rx - 1] ||
      !mask[ry * sw + rx + 1]
    const relX = rx - minX
    const relY = ry - minY
    const off = relY * targetCols + relX
    if (isEdge) {
      boundary.push(off)
      edgeCells.push([relX, relY])
    } else {
      interior.push(off)
    }
  }

  const offsets = new Int32Array(boundary.length + interior.length)
  for (let i = 0; i < boundary.length; i++) offsets[i] = boundary[i]
  for (let i = 0; i < interior.length; i++) offsets[boundary.length + i] = interior[i]

  return {
    angle,
    rotated,
    rb,
    nw: maxX - minX + 1,
    nh: maxY - minY + 1,
    minX,
    minY,
    offsetX,
    offsetY,
    subcell: false,
    cellCount: rawCells.length,
    offsets,
    edgeCells
  }
}

function makePlacement(stamp, gx, topY, targetBox, cellSize) {
  const { rb, rotated, angle, minX, minY, offsetX, offsetY, subcell } = stamp
  let dx
  let dy
  if (subcell) {
    dx = targetBox.x + (gx + 0.5) * cellSize - (rb.x + rb.w / 2)
    dy = targetBox.y + (topY + 0.5) * cellSize - (rb.y + rb.h / 2)
  } else {
    dx = targetBox.x + (gx - minX - offsetX) * cellSize - rb.x
    dy = targetBox.y + (topY - minY - offsetY) * cellSize - rb.y
  }
  const rings = rotated.map(ring => ring.map(([px, py]) => [px + dx, py + dy]))
  return {
    x: rb.x + dx,
    y: rb.y + dy,
    angle,
    cx: rb.x + rb.w / 2 + dx,
    cy: rb.y + rb.h / 2 + dy,
    rings
  }
}

function runGreedyPass(stamps, avail, cols, rows, targetBox, cellSize, maxCopies, step) {
  const placements = []
  let capped = false
  const multiAngle = stamps.length > 1

  for (let gy = rows - 1; gy >= 0; gy -= step) {
    for (let gx = 0; gx < cols; gx += step) {
      let bestStamp = null
      let bestScore = -Infinity

      for (let s = 0; s < stamps.length; s++) {
        const st = stamps[s]
        const topY = gy - st.nh + 1
        if (topY < 0 || gx + st.nw > cols) continue

        const base = topY * cols + gx
        const offs = st.offsets
        let fits = true
        for (let k = 0; k < offs.length; k++) {
          if (!avail[base + offs[k]]) {
            fits = false
            break
          }
        }
        if (!fits) continue

        if (!multiAngle) {
          bestStamp = st
          break
        }

        // Contact-hugging best-fit score among valid angles at (gx, gy).
        let contact = 0
        const edges = st.edgeCells
        for (let k = 0; k < edges.length; k++) {
          const cx = gx + edges[k][0]
          const cy = topY + edges[k][1]
          if (cx === 0 || !avail[cy * cols + cx - 1]) contact++
          if (cx === cols - 1 || !avail[cy * cols + cx + 1]) contact++
          if (cy === 0 || !avail[(cy - 1) * cols + cx]) contact++
          if (cy === rows - 1 || !avail[(cy + 1) * cols + cx]) contact++
        }
        const score = contact * 4 - st.nh
        if (score > bestScore) {
          bestScore = score
          bestStamp = st
        }
      }

      if (bestStamp) {
        if (placements.length >= maxCopies) {
          capped = true
          return { placements, capped }
        }
        const topY = gy - bestStamp.nh + 1
        const base = topY * cols + gx
        const offs = bestStamp.offsets
        for (let k = 0; k < offs.length; k++) avail[base + offs[k]] = 0
        placements.push(makePlacement(bestStamp, gx, topY, targetBox, cellSize))
      }
    }
  }

  return { placements, capped }
}

/**
 * Deterministic 2D rigid polygon packing engine.
 * Packs non-overlapping copies of sourceRings strictly inside targetRings.
 */
export function packShapes(sourceRings, targetRings, options = {}) {
  const emptyBox = { x: 0, y: 0, w: 0, h: 0 }
  if (!Array.isArray(sourceRings) || !sourceRings.length || !Array.isArray(targetRings) || !targetRings.length) {
    return { placements: [], count: 0, capped: false, targetBox: emptyBox, cellSize: 0, efficiency: 0, cols: 0, rows: 0 }
  }

  const rotations = Array.isArray(options.rotations) && options.rotations.length ? options.rotations : [0]
  const resolution = Math.max(8, Math.round(options.resolution ?? 140))
  const maxCopies = Math.max(0, Math.floor(options.maxCopies ?? 250))
  const step = Math.max(1, Math.floor(options.step ?? 1))

  const targetBox = bounds(targetRings)
  const maxSpan = Math.max(targetBox.w, targetBox.h)
  if (!Number.isFinite(maxSpan) || maxSpan <= 0) {
    return { placements: [], count: 0, capped: false, targetBox: emptyBox, cellSize: 0, efficiency: 0, cols: 0, rows: 0 }
  }

  const cellSize = maxSpan / resolution
  const cols = Math.max(1, Math.min(resolution, Math.ceil(targetBox.w / cellSize)))
  const rows = Math.max(1, Math.min(resolution, Math.ceil(targetBox.h / cellSize)))

  const targetMask = rasterizeRings(targetRings, targetBox, cellSize, cols, rows)
  let targetCellCount = 0
  for (let i = 0; i < targetMask.length; i++) targetCellCount += targetMask[i]
  if (targetCellCount === 0) {
    return { placements: [], count: 0, capped: false, targetBox, cellSize, efficiency: 0, cols, rows }
  }

  const stamps = rotations.map(angle => buildStamp(sourceRings, angle, cellSize, cols, 0, 0))
  const avail = new Uint8Array(targetMask)
  let { placements, capped } = runGreedyPass(stamps, avail, cols, rows, targetBox, cellSize, maxCopies, step)

  // If the primary integer-aligned grid found 0 fits (e.g. a very tight shape where
  // a boundary pixel straddles half a cell), check exact half-cell translations.
  if (placements.length === 0 && maxCopies > 0) {
    for (let p = 0; p < SUBCELL_PHASES.length; p++) {
      const [ox, oy] = SUBCELL_PHASES[p]
      const phaseStamps = rotations.map(angle => buildStamp(sourceRings, angle, cellSize, cols, ox, oy))
      const phaseAvail = new Uint8Array(targetMask)
      const attempt = runGreedyPass(phaseStamps, phaseAvail, cols, rows, targetBox, cellSize, maxCopies, step)
      if (attempt.placements.length > 0) {
        placements = attempt.placements
        capped = attempt.capped
        break
      }
    }
  }

  const sourceArea = ringsTotalArea(sourceRings)
  const targetArea = ringsTotalArea(targetRings)
  const areaRatio = targetArea > 0 ? (placements.length * sourceArea) / targetArea : 0
  const efficiency = Math.max(0, Math.min(1, areaRatio))

  return {
    placements,
    count: placements.length,
    capped,
    targetBox,
    cellSize,
    efficiency,
    cols,
    rows
  }
}

/**
 * Pack copies of one country rigidly inside another using GeoFill's equal-area atlas.
 * Automatically packs the smaller country inside the larger unless forceDirection is true.
 */
export function packCountries(atlas, sourceId, targetId, options = {}) {
  const areaMetric = options.metric === 'land' ? 'land' : 'total'
  const empty = {
    placements: [],
    count: 0,
    capped: false,
    targetBox: { x: 0, y: 0, w: 0, h: 0 },
    cellSize: 0,
    efficiency: 0,
    cols: 0,
    rows: 0,
    sourceId: sourceId ?? null,
    targetId: targetId ?? null,
    innerId: null,
    outerId: null,
    swapped: false,
    liquidRatio: 0,
    rigidCount: 0,
    packingEfficiency: 0,
    outerRings: [],
    innerRings: [],
    metric: areaMetric
  }

  if (
    !atlas ||
    !sourceId ||
    !targetId ||
    !Object.hasOwn(byId, sourceId) ||
    !Object.hasOwn(byId, targetId) ||
    !atlas[sourceId] ||
    !atlas[targetId]
  ) {
    return empty
  }

  const sourceArea = byId[sourceId][areaMetric]
  const targetArea = byId[targetId][areaMetric]
  const shouldSwap = !options.forceDirection && sourceArea > targetArea
  const innerId = shouldSwap ? targetId : sourceId
  const outerId = shouldSwap ? sourceId : targetId

  const innerRings = silhouette(atlas[innerId])
  const outerRings = silhouette(atlas[outerId])

  const packResult = packShapes(innerRings, outerRings, {
    rotations: options.rotations,
    resolution: options.resolution,
    maxCopies: options.maxCopies,
    step: options.step
  })

  const innerMetricArea = byId[innerId][areaMetric]
  const outerMetricArea = byId[outerId][areaMetric]
  const liquidRatio = innerMetricArea > 0 ? outerMetricArea / innerMetricArea : 0
  const rigidCount = packResult.count
  const packingEfficiency = liquidRatio > 0 ? Math.min(1, rigidCount / liquidRatio) : 0

  return {
    ...packResult,
    sourceId,
    targetId,
    innerId,
    outerId,
    swapped: shouldSwap,
    liquidRatio,
    rigidCount,
    packingEfficiency,
    outerRings,
    innerRings,
    metric: areaMetric
  }
}
