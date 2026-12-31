'use client'

import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { Play, Pause, RotateCcw, Droplets, Compass, RotateCw, Lock, Map as MapIcon, ArrowLeftRight, ChevronDown } from 'lucide-react'
import { byId } from '../lib/areas'
import { bounds, clamp, measure, number, percent, ratioText } from '../lib/engine'
import { fit } from '../lib/liquid'
import { packCountries, ROTATION_MODES } from '../lib/packing'
import { Flag } from './Pour'
import './pack.css'

const LIGHT_PALETTE = [
  '#204fe6',
  '#1374e6',
  '#0d93d6',
  '#0ea3a8',
  '#3560ea',
  '#1b82d6',
  '#0b96b8',
  '#2858cc'
]

const DARK_PALETTE = [
  '#4e86ff',
  '#369cff',
  '#28b6eb',
  '#22c5c3',
  '#6493ff',
  '#3da8f5',
  '#22bcd6',
  '#507be8'
]

const ROTATION_OPTIONS = [
  { id: 'fixed', label: 'Fixed (0°)', shortLabel: '0°', icon: Lock },
  { id: 'right', label: 'Right angles (90°)', shortLabel: '90°', icon: Compass },
  { id: 'free', label: 'Free spin (30°)', shortLabel: '30°', icon: RotateCw }
]

function buildPath(rings) {
  const path = new Path2D()
  for (let r = 0; r < rings.length; r++) {
    const ring = rings[r]
    if (!ring || ring.length < 2) continue
    path.moveTo(ring[0][0], ring[0][1])
    for (let i = 1; i < ring.length; i++) path.lineTo(ring[i][0], ring[i][1])
    path.closePath()
  }
  return path
}

function pointInRings(x, y, rings) {
  let inside = false
  for (let r = 0; r < rings.length; r++) {
    const ring = rings[r]
    if (!ring || ring.length < 3) continue
    let a = ring[ring.length - 1]
    for (let i = 0; i < ring.length; i++) {
      const b = ring[i]
      if ((a[1] > y) !== (b[1] > y) && x < a[0] + ((y - a[1]) * (b[0] - a[0])) / (b[1] - a[1])) {
        inside = !inside
      }
      a = b
    }
  }
  return inside
}

function assignPaletteIndices(placements, paletteSize) {
  const colors = new Int16Array(placements.length)
  if (!placements.length) return colors

  const boxes = placements.map(p => bounds(p.rings))
  for (let i = 0; i < placements.length; i++) {
    const bi = boxes[i]
    const margin = Math.max(bi.w, bi.h) * 0.35
    const used = new Set()
    for (let j = Math.max(0, i - 28); j < i; j++) {
      const bj = boxes[j]
      if (
        bi.x - margin <= bj.x + bj.w &&
        bi.x + bi.w + margin >= bj.x &&
        bi.y - margin <= bj.y + bj.h &&
        bi.y + bi.h + margin >= bj.y
      ) {
        used.add(colors[j])
      }
    }
    let chosen = i % paletteSize
    for (let k = 0; k < paletteSize; k++) {
      const cand = (i + k) % paletteSize
      if (!used.has(cand)) {
        chosen = cand
        break
      }
    }
    colors[i] = chosen
  }
  return colors
}

function easeOutBack(t) {
  const c1 = 1.65
  const c3 = c1 + 1
  return 1 + c3 * Math.pow(t - 1, 3) + c1 * Math.pow(t - 1, 2)
}

export default function PackView({ atlas, ids = [], target, metric = 'total', reduced = false, onOpenMap }) {
  const sourceId = Array.isArray(ids) ? ids[0] : null
  const hasValidPair = Boolean(
    atlas &&
      sourceId &&
      target &&
      Object.hasOwn(byId, sourceId) &&
      Object.hasOwn(byId, target) &&
      atlas[sourceId] &&
      atlas[target]
  )

  const [rotMode, setRotMode] = useState('right')
  const [guideOpen, setGuideOpen] = useState(false)
  const [showLiquid, setShowLiquid] = useState(false)
  const [animating, setAnimating] = useState(false)
  const [animProgress, setAnimProgress] = useState(1) // 0..placements.length
  const [hoverInfo, setHoverInfo] = useState(null)
  const [dark, setDark] = useState(false)

  const rootRef = useRef(null)
  const stageRef = useRef(null)
  const canvasRef = useRef(null)
  const transformRef = useRef({ scale: 1, offsetX: 0, offsetY: 0 })
  const drawRef = useRef(null)
  const progressRef = useRef(0)

  const rotations = ROTATION_MODES[rotMode] ?? ROTATION_MODES.right

  const packed = useMemo(() => {
    if (!hasValidPair) return null
    return packCountries(atlas, sourceId, target, {
      metric,
      rotations,
      resolution: 140,
      maxCopies: 250
    })
  }, [atlas, sourceId, target, metric, rotations, hasValidPair])

  // Cache Path2D geometry, bounding boxes, neighbor-aware colors, and liquid gauge.
  const geometry = useMemo(() => {
    if (!packed || !packed.outerRings.length) return null
    const outerPath = buildPath(packed.outerRings)
    const innerGhostBox = packed.innerRings.length ? bounds(packed.innerRings) : null
    const innerGhostPath = packed.innerRings.length ? buildPath(packed.innerRings) : null
    const placementPaths = packed.placements.map(p => buildPath(p.rings))
    const placementBoxes = packed.placements.map(p => bounds(p.rings))
    const colorIndices = assignPaletteIndices(packed.placements, LIGHT_PALETTE.length)
    const gauge = measure(packed.outerRings, packed.targetBox)
    return {
      outerPath,
      innerGhostBox,
      innerGhostPath,
      placementPaths,
      placementBoxes,
      colorIndices,
      gauge
    }
  }, [packed])

  // Reset animation & hover cleanly whenever the pair or rotation mode changes.
  useEffect(() => {
    const full = packed ? packed.placements.length : 0
    setAnimating(false)
    progressRef.current = full
    setAnimProgress(full)
    setHoverInfo(null)
  }, [packed])

  // Observe GeoFill's `main.night` dark mode class so the canvas repaints reactively.
  useEffect(() => {
    const el = rootRef.current
    if (!el) return
    const check = () => setDark(Boolean(el.closest('.night')))
    check()
    const targetNode = el.closest('main') || el.closest('.night') || document.body
    if (!targetNode) return
    const observer = new MutationObserver(check)
    observer.observe(targetNode, { attributes: true, attributeFilter: ['class'] })
    return () => observer.disconnect()
  }, [hasValidPair])

  // Animate packed copies popping in one-by-one.
  useEffect(() => {
    if (!animating || !packed || !packed.placements.length) return
    const total = packed.placements.length
    const duration = reduced
      ? Math.min(1200, Math.max(300, total * 35))
      : Math.min(2800, Math.max(650, total <= 15 ? total * 160 : 1200 + total * 11))
    const startVal = progressRef.current >= total ? 0 : progressRef.current
    const remainingFraction = (total - startVal) / total
    const runMs = Math.max(180, duration * remainingFraction)
    const t0 = performance.now()
    let rafId = 0

    function tick(now) {
      const elapsed = now - t0
      const f = clamp(elapsed / runMs, 0, 1)
      const val = startVal + (total - startVal) * f
      progressRef.current = val
      setAnimProgress(val)
      if (f >= 1) {
        setAnimating(false)
      } else {
        rafId = requestAnimationFrame(tick)
      }
    }
    rafId = requestAnimationFrame(tick)
    return () => cancelAnimationFrame(rafId)
  }, [animating, packed, reduced])

  const renderCanvas = useCallback(() => {
    const canvas = canvasRef.current
    if (!canvas || !packed || !geometry) return
    const { ctx, w, h } = fit(canvas)
    if (!w || !h) return

    const box = packed.targetBox
    if (!box.w || !box.h) return

    const padX = Math.max(20, w * 0.075)
    const padY = Math.max(20, h * 0.08)
    const availW = Math.max(1, w - padX * 2)
    const availH = Math.max(1, h - padY * 2)
    const scale = Math.min(availW / box.w, availH / box.h)
    const offsetX = w / 2 - (box.x + box.w / 2) * scale
    const offsetY = h / 2 - (box.y + box.h / 2) * scale
    transformRef.current = { scale, offsetX, offsetY }

    const palette = dark ? DARK_PALETTE : LIGHT_PALETTE
    const outerFill = dark ? '#563324' : '#ffcca6'
    const outerHalo = dark ? 'rgba(11, 32, 54, 0.9)' : 'rgba(255, 255, 255, 0.92)'
    const outerStroke = dark ? '#ff9b66' : '#bf4e1c'

    ctx.save()
    ctx.translate(offsetX, offsetY)
    ctx.scale(scale, scale)
    ctx.lineJoin = 'round'
    ctx.lineCap = 'round'

    // 1. Outer country halo + warm tint base
    ctx.strokeStyle = outerHalo
    ctx.lineWidth = 5.5 / scale
    ctx.stroke(geometry.outerPath)

    ctx.fillStyle = outerFill
    ctx.fill(geometry.outerPath, 'evenodd')

    // 2. Optional translucent liquid overlay (actual rigid area vs 100% full)
    if (showLiquid) {
      ctx.save()
      ctx.clip(geometry.outerPath, 'evenodd')

      // Faint 100% capacity wash so empty unfillable area above the waterline reads clearly
      ctx.fillStyle = dark ? 'rgba(126, 190, 255, 0.11)' : 'rgba(32, 79, 230, 0.07)'
      ctx.fillRect(box.x, box.y, box.w, box.h)

      const visibleCount = Math.min(packed.placements.length, Math.ceil(animProgress))
      const liveRatio =
        packed.liquidRatio > 0 ? clamp(visibleCount / packed.liquidRatio, 0, 1) : 0

      if (liveRatio > 0) {
        const level = liveRatio >= 0.999 ? box.y : geometry.gauge.surface(liveRatio)
        const grad = ctx.createLinearGradient(0, level, 0, box.y + box.h)
        if (dark) {
          grad.addColorStop(0, 'rgba(72, 168, 255, 0.44)')
          grad.addColorStop(1, 'rgba(24, 108, 224, 0.34)')
        } else {
          grad.addColorStop(0, 'rgba(21, 138, 255, 0.38)')
          grad.addColorStop(1, 'rgba(24, 96, 220, 0.24)')
        }
        ctx.fillStyle = grad
        ctx.fillRect(box.x, level, box.w, box.y + box.h - level)

        if (liveRatio < 0.999) {
          ctx.strokeStyle = dark ? '#9cd1ff' : '#1469e0'
          ctx.lineWidth = 2.2 / scale
          ctx.setLineDash([6 / scale, 4 / scale])
          ctx.beginPath()
          ctx.moveTo(box.x, level)
          ctx.lineTo(box.x + box.w, level)
          ctx.stroke()
          ctx.setLineDash([])
        }
      }
      ctx.restore()
    }

    // 3. Packed copies of inner country (or ghost overhang preview when 0 fit)
    const count = packed.placements.length
    if (count > 0) {
      const hoveredIndex = hoverInfo ? hoverInfo.index : -1
      const visibleLimit = Math.min(count, Math.ceil(animProgress))

      for (let i = 0; i < visibleLimit; i++) {
        const p = packed.placements[i]
        const path = geometry.placementPaths[i]
        const color = palette[geometry.colorIndices[i]]
        const isHover = i === hoveredIndex

        let itemAlpha = showLiquid ? 0.84 : 0.94
        let itemScale = 1
        if (animProgress < count) {
          const local = clamp(animProgress - i, 0, 1)
          itemAlpha *= local
          itemScale = reduced ? 1 : 0.55 + 0.45 * easeOutBack(local)
        }

        ctx.save()
        if (itemScale !== 1) {
          ctx.translate(p.cx, p.cy)
          ctx.scale(itemScale, itemScale)
          ctx.translate(-p.cx, -p.cy)
        }
        ctx.globalAlpha = isHover ? 1 : itemAlpha
        ctx.fillStyle = color
        ctx.fill(path, 'evenodd')

        ctx.strokeStyle = isHover
          ? dark
            ? '#ffffff'
            : '#0f2347'
          : dark
            ? 'rgba(7, 24, 42, 0.85)'
            : 'rgba(255, 255, 255, 0.9)'
        ctx.lineWidth = (isHover ? 2.4 : count > 80 ? 0.85 : 1.3) / scale
        ctx.stroke(path)
        ctx.restore()
      }
    } else if (geometry.innerGhostPath && geometry.innerGhostBox) {
      // Visually demonstrate why 0 rigid copies fit by centering 1 true-scale ghost outline.
      const gb = geometry.innerGhostBox
      const dx = box.x + box.w / 2 - (gb.x + gb.w / 2)
      const dy = box.y + box.h / 2 - (gb.y + gb.h / 2)
      ctx.save()
      ctx.translate(dx, dy)
      ctx.fillStyle = dark ? 'rgba(137, 188, 255, 0.16)' : 'rgba(32, 79, 230, 0.13)'
      ctx.fill(geometry.innerGhostPath, 'evenodd')
      ctx.strokeStyle = dark ? '#89bcff' : '#204fe6'
      ctx.lineWidth = 1.9 / scale
      ctx.setLineDash([6 / scale, 4 / scale])
      ctx.stroke(geometry.innerGhostPath)
      ctx.setLineDash([])
      ctx.restore()
    }

    // 4. Crisp outer country border on top
    ctx.strokeStyle = outerStroke
    ctx.lineWidth = 2.1 / scale
    ctx.stroke(geometry.outerPath)
    ctx.restore()
  }, [packed, geometry, dark, showLiquid, animating, animProgress, hoverInfo, reduced])

  useEffect(() => {
    drawRef.current = renderCanvas
    renderCanvas()
  }, [renderCanvas])

  useEffect(() => {
    const el = stageRef.current
    if (!el) return
    const ro = new ResizeObserver(() => drawRef.current?.())
    ro.observe(el)
    return () => ro.disconnect()
  }, [hasValidPair])

  function handlePointerMove(e) {
    if (!canvasRef.current || !packed || !geometry || !packed.placements.length) return
    const rect = canvasRef.current.getBoundingClientRect()
    const mx = e.clientX - rect.left
    const my = e.clientY - rect.top
    const { scale, offsetX, offsetY } = transformRef.current
    if (!scale) return
    const wx = (mx - offsetX) / scale
    const wy = (my - offsetY) / scale

    const visibleLimit = Math.min(packed.placements.length, Math.ceil(animProgress))
    let hit = -1
    for (let i = visibleLimit - 1; i >= 0; i--) {
      const b = geometry.placementBoxes[i]
      if (wx < b.x || wx > b.x + b.w || wy < b.y || wy > b.y + b.h) continue
      if (pointInRings(wx, wy, packed.placements[i].rings)) {
        hit = i
        break
      }
    }

    if (hit >= 0) {
      const p = packed.placements[hit]
      setHoverInfo({
        index: hit,
        angle: p.angle,
        x: clamp(mx, 78, Math.max(78, rect.width - 78)),
        y: clamp(my - 14, 34, Math.max(34, rect.height - 20))
      })
    } else if (hoverInfo) {
      setHoverInfo(null)
    }
  }

  function handlePointerLeave() {
    if (hoverInfo) setHoverInfo(null)
  }

  function handleAnimateClick() {
    if (!packed || !packed.placements.length) return
    if (animating) {
      setAnimating(false)
      return
    }
    if (progressRef.current >= packed.placements.length) {
      progressRef.current = 0
      setAnimProgress(0)
    }
    setAnimating(true)
  }

  const guideToggle = (
    <button type="button" className="pack-guide-toggle" aria-expanded={guideOpen}
      aria-controls="pack-guide" onClick={() => setGuideOpen(open => !open)}>
      How to pack <ChevronDown aria-hidden="true" />
    </button>
  )
  const guide = (
    <ol id="pack-guide" className="pack-guide" hidden={!guideOpen}>
      <li>
        <strong>Choose two countries</strong>
        Try Belgium under <b>Pour from</b> and Spain under <b>Fill into</b>.
        Pack fits whole copies of the smaller outline inside the larger one without overlaps.
      </li>
      <li>
        <strong>Try a rotation</strong>
        The default <b>90°</b> allows quarter turns. Try <b>0°</b> to keep north up
        or <b>30°</b> for finer turns. Compare the counts after each change.
      </li>
      <li>
        <strong>Read the results</strong>
        <b>Rigid puzzle fit</b> counts whole copies found. <b>Liquid area</b> compares areas alone.
        Turn on <b>Liquid overlay</b> to see how much of the larger country the copies cover.
        That percentage is <b>Packing efficiency</b>.
      </li>
    </ol>
  )

  if (!hasValidPair || !packed) {
    return (
      <section ref={rootRef} className="pack-view pack-empty" aria-label="True geometric packing">
        <div className="pack-empty-card paper">
          <h2>Select two countries to pack</h2>
          <p>
            Pick a country in each field to see how many copies of the smaller country fit inside the larger one.
          </p>
          {guideToggle}
          {guide}
          {onOpenMap && (
            <button type="button" className="primary" onClick={onOpenMap}>
              <MapIcon size={16} />
              Open map
            </button>
          )}
        </div>
      </section>
    )
  }

  const innerCountry = byId[packed.innerId]
  const outerCountry = byId[packed.outerId]
  const visibleCount = Math.min(packed.rigidCount, Math.ceil(animProgress))
  const effPct = Math.round(packed.packingEfficiency * 100)
  const wastedPct = Math.max(0, 100 - effPct)
  const rigidLabel = `${number(packed.rigidCount, 0)}${packed.capped ? '+' : ''} ${
    packed.rigidCount === 1 && !packed.capped ? 'copy' : 'copies'
  }`
  const liquidLabel = `${ratioText(packed.liquidRatio)}×`
  const effLabel = packed.capped
    ? `≥${percent(packed.packingEfficiency)}`
    : percent(packed.packingEfficiency)

  let explanation
  if (packed.capped) {
    explanation = `Reached the ${number(packed.rigidCount, 0)}-copy display cap with room to spare. By pure area, ${outerCountry.name} holds ${liquidLabel} ${innerCountry.name}.`
  } else if (packed.rigidCount === 0) {
    explanation = `${innerCountry.name} is too wide or tall to fit rigidly inside ${outerCountry.name} at this rotation, even though liquid area holds ${liquidLabel}.`
  } else if (packed.innerId === packed.outerId) {
    explanation = `An identical outline nests with zero wasted gaps—100% packing efficiency.`
  } else {
    explanation = `${rigidLabel} of ${innerCountry.name} cover ${effPct}% of ${outerCountry.name}'s area; the remaining ${wastedPct}% is unfillable space between rigid coastlines.`
  }

  return (
    <section ref={rootRef} className="pack-view" aria-label="True geometric packing">
      <div className="pack-shell">
        <div className="pack-toolbar paper">
          <div className="pack-pair">
            <span className="pack-pair-countries">
              <Flag id={packed.innerId} />
              <b>{innerCountry.name}</b>
              <span className="pack-in">inside</span>
              <Flag id={packed.outerId} />
              <b>{outerCountry.name}</b>
            </span>
            {packed.swapped && (
              <span className="pack-badge" title="Automatically packed the smaller country inside the larger one">
                <ArrowLeftRight size={13} />
                Auto-swapped
              </span>
            )}
            {guideToggle}
          </div>
          {guide}

          <div className="pack-controls">
            <div className="pack-rotations" role="group" aria-label="Rotation mode">
              {ROTATION_OPTIONS.map(opt => {
                const Icon = opt.icon
                const active = rotMode === opt.id
                return (
                  <button
                    key={opt.id}
                    type="button"
                    aria-pressed={active}
                    onClick={() => setRotMode(opt.id)}
                  >
                    <Icon size={14} />
                    <span className="pack-rot-full">{opt.label}</span>
                    <span className="pack-rot-short">{opt.shortLabel}</span>
                  </button>
                )
              })}
            </div>

            <div className="pack-actions">
              <button
                type="button"
                className="pack-btn"
                disabled={packed.rigidCount === 0}
                onClick={handleAnimateClick}
              >
                {animating ? (
                  <Pause size={15} />
                ) : animProgress >= packed.rigidCount ? (
                  <Play size={15} />
                ) : (
                  <RotateCcw size={15} />
                )}
                <span>{animating ? 'Pause' : 'Animate placement'}</span>
              </button>

              <button
                type="button"
                className="pack-btn"
                aria-pressed={showLiquid}
                onClick={() => setShowLiquid(v => !v)}
              >
                <Droplets size={15} />
                <span>Liquid overlay</span>
              </button>

              {onOpenMap && (
                <button type="button" className="pack-btn" onClick={onOpenMap} title="Open on map">
                  <MapIcon size={15} />
                  <span>Map</span>
                </button>
              )}
            </div>
          </div>
        </div>

        <div ref={stageRef} className="pack-stage paper">
          <canvas
            ref={canvasRef}
            className="pack-canvas"
            aria-label={`${rigidLabel} of ${innerCountry.name} rigidly packed inside ${outerCountry.name}`}
            onPointerMove={handlePointerMove}
            onPointerDown={handlePointerMove}
            onPointerLeave={handlePointerLeave}
          />

          {showLiquid && (
            <div className="pack-overlay-legend" aria-live="polite">
              <span className="pack-swatch-liquid" aria-hidden="true" />
              <span>
                Liquid equivalent: <b>{effPct}%</b> filled · <b>{wastedPct}%</b> lost to rigid gaps
              </span>
            </div>
          )}

          {animating && (
            <div className="pack-stage-pill" aria-live="polite">
              Placing copy <b>#{number(visibleCount, 0)}</b> of <b>{number(packed.rigidCount, 0)}</b>
            </div>
          )}

          {!animating && packed.rigidCount === 0 && (
            <div className="pack-stage-pill pack-stage-warn">
              No rigid fit at {rotMode === 'fixed' ? '0°' : rotMode === 'right' ? '90° steps' : '30° steps'}
              {rotMode === 'fixed' && ' — try Right angles (90°) or Free spin (30°)'}
            </div>
          )}

          {hoverInfo && (
            <div
              className="pack-tooltip"
              style={{ left: hoverInfo.x + 'px', top: hoverInfo.y + 'px' }}
              role="status"
            >
              Copy <b>#{number(hoverInfo.index + 1, 0)}</b> · {hoverInfo.angle}°
            </div>
          )}
        </div>

        <div className="pack-readout paper" aria-label="Packing efficiency summary">
          <div className="pack-stats">
            <div className="pack-stat">
              <span className="pack-stat-label">Rigid puzzle fit</span>
              <strong className="pack-stat-value pack-stat-rigid">{rigidLabel}</strong>
            </div>
            <div className="pack-stat">
              <span className="pack-stat-label">Liquid area</span>
              <strong className="pack-stat-value">{liquidLabel}</strong>
            </div>
            <div className="pack-stat">
              <span className="pack-stat-label">Packing efficiency</span>
              <strong className="pack-stat-value pack-stat-eff">{effLabel}</strong>
            </div>
          </div>

          <div className="pack-meter-wrap">
            <div
              className="pack-meter"
              role="progressbar"
              aria-label="Packing efficiency"
              aria-valuemin={0}
              aria-valuemax={100}
              aria-valuenow={effPct}
            >
              <div className="pack-meter-fill" style={{ width: `${clamp(effPct, 0, 100)}%` }} />
            </div>
            <div className="pack-meter-labels">
              <span>
                <i className="pack-dot-rigid" aria-hidden="true" />
                Rigid fit ({effPct}%)
              </span>
              <span>
                <i className="pack-dot-gap" aria-hidden="true" />
                Wasted shape gaps ({wastedPct}%)
              </span>
            </div>
          </div>

          <p className="pack-explain">{explanation}</p>
        </div>
      </div>
    </section>
  )
}
