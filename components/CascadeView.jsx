'use client'

import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import {
  Play,
  Pause,
  RotateCcw,
  Plus,
  X,
  ChevronLeft,
  ChevronRight,
  Search,
  Droplets,
  Sparkles,
} from 'lucide-react'
import { byId, countries } from '../lib/areas'
import { clamp, percent } from '../lib/engine'
import { countryShape, fit, loadAtlas, paint } from '../lib/liquid'
import { search } from '../lib/selection'
import {
  CASCADE_PRESETS,
  cascadeAtProgress,
  cascadeHeadline,
  computeCascade,
  defaultCascadeTargets,
  matchingPreset,
  metricValue,
  suggestNextTarget,
} from '../lib/cascade'
import { Flag } from './Pour'
import './cascade.css'

const SPEEDS = [0.5, 1, 1.5, 2]

function nextSpeed(current) {
  const idx = SPEEDS.indexOf(current)
  return SPEEDS[(idx + 1) % SPEEDS.length]
}

function getShapeSafe(atlas, id) {
  if (!atlas || !atlas[id]) return null
  // Keep lib/liquid's module atlas synced so countryShape(id) works standalone too.
  void loadAtlas(atlas)
  return countryShape(id)
}

function SourceCanvas({ atlas, cascade, progress, reduced, playing }) {
  const canvasRef = useRef(null)
  const drawRef = useRef(null)

  const render = useCallback(() => {
    const canvas = canvasRef.current
    if (!canvas || !atlas || !cascade.ids.length) return
    const { ctx, w, h } = fit(canvas)
    if (!w || !h) return

    const count = cascade.ids.length
    const cols = count === 1 ? 1 : Math.max(1, Math.min(count, Math.ceil(Math.sqrt((count * w) / h))))
    const rows = Math.ceil(count / cols)
    const cw = w / cols
    const ch = h / rows
    const pad = Math.min(14, cw * 0.08, ch * 0.08)
    const time = reduced ? 0 : performance.now() / 1000
    const remainingFill = clamp(1 - progress, 0, 1)

    cascade.ids.forEach((id, i) => {
      const shape = getShapeSafe(atlas, id)
      if (!shape) return
      const b = shape.box
      const cellW = Math.max(1, cw - pad * 2)
      const cellH = Math.max(1, ch - pad * 2)
      const scale = Math.min(cellW / b.w, cellH / b.h)
      if (scale <= 0) return

      const lastRow = i >= cols * (rows - 1)
      const indent = lastRow ? ((cols * rows - count) * cw) / 2 : 0
      const cellX = indent + cw * (i % cols) + pad
      const cellY = ch * Math.floor(i / cols) + pad
      const strokeScale = clamp(Math.min(cellW, cellH) / 48, 0.36, 1)

      ctx.save()
      ctx.translate(cellX + cellW / 2, cellY + cellH / 2)
      ctx.scale(scale, scale)
      ctx.translate(-b.x - b.w / 2, -b.y - b.h / 2)
      paint(ctx, shape, scale, remainingFill, time, true, cellW > 80, strokeScale, {
        comparison: { metric: cascade.metric, overallProgress: progress },
        parts: cascade.parts,
        sourceIndex: i,
        progress,
      })
      ctx.restore()
    })
  }, [atlas, cascade, progress, reduced])

  useEffect(() => {
    drawRef.current = render
    render()
  }, [render])

  useEffect(() => {
    const canvas = canvasRef.current
    if (!canvas) return
    const ro = new ResizeObserver(() => drawRef.current?.())
    ro.observe(canvas)
    return () => ro.disconnect()
  }, [])

  useEffect(() => {
    if (reduced || !atlas || !cascade.ids.length) return
    const shouldAnimate = playing || progress < 1
    if (!shouldAnimate) return
    const timer = setInterval(() => {
      if (document.visibilityState === 'visible') drawRef.current?.()
    }, 60)
    return () => clearInterval(timer)
  }, [reduced, atlas, cascade.ids.length, playing, progress])

  return <canvas ref={canvasRef} className="cascade-canvas" aria-hidden="true" />
}

function VesselCanvas({ atlas, step, parts, metric, fill, reduced, playing }) {
  const canvasRef = useRef(null)
  const drawRef = useRef(null)

  const vesselParts = useMemo(() => {
    if (!parts?.length || step.capacity <= 0) return []
    const matched = parts
      .filter(p => p.endVolume > step.startVolume && p.startVolume < step.endVolume)
      .map(p => ({
        limit: (p.endVolume - step.startVolume) / step.capacity,
        color: p.color,
      }))
    return matched.length ? matched : [{ limit: 1, color: parts[0].color }]
  }, [parts, step.startVolume, step.endVolume, step.capacity])

  const render = useCallback(() => {
    const canvas = canvasRef.current
    if (!canvas || !atlas) return
    const { ctx, w, h } = fit(canvas)
    if (!w || !h) return

    const shape = getShapeSafe(atlas, step.id)
    if (!shape) return
    const b = shape.box
    const pad = Math.min(12, w * 0.08, h * 0.08)
    const availW = Math.max(1, w - pad * 2)
    const availH = Math.max(1, h - pad * 2)
    const scale = Math.min(availW / b.w, availH / b.h)
    if (scale <= 0) return

    const strokeScale = clamp(Math.min(availW, availH) / 48, 0.36, 1)
    const time = reduced ? 0 : performance.now() / 1000

    ctx.save()
    ctx.translate(w / 2, h / 2)
    ctx.scale(scale, scale)
    ctx.translate(-b.x - b.w / 2, -b.y - b.h / 2)
    paint(ctx, shape, scale, fill, time, false, availW > 80, strokeScale, {
      comparison: { metric },
      parts: vesselParts,
      copyIndex: 0,
    })
    ctx.restore()
  }, [atlas, step.id, fill, metric, vesselParts, reduced])

  useEffect(() => {
    drawRef.current = render
    render()
  }, [render])

  useEffect(() => {
    const canvas = canvasRef.current
    if (!canvas) return
    const ro = new ResizeObserver(() => drawRef.current?.())
    ro.observe(canvas)
    return () => ro.disconnect()
  }, [])

  useEffect(() => {
    if (reduced || !atlas) return
    const hasWave = fill > 0 && fill < 1
    const hasActiveDots = metric === 'population' && fill > 0 && playing
    if (!hasWave && !hasActiveDots) return
    const timer = setInterval(() => {
      if (document.visibilityState === 'visible') drawRef.current?.()
    }, 60)
    return () => clearInterval(timer)
  }, [reduced, atlas, fill, metric, playing])

  return <canvas ref={canvasRef} className="cascade-canvas" aria-hidden="true" />
}

function SpillConnector({ flowing, color, dots, variant = 'spill', label }) {
  const cls =
    'cascade-connector' +
    (flowing ? ' is-flowing' : '') +
    (dots ? ' is-dots' : '') +
    (variant === 'source' ? ' is-source-jet' : '')

  return (
    <div className={cls} aria-label={label} role="presentation" style={{ '--jet': color }}>
      <svg className="cascade-jet-h" viewBox="0 0 54 40" fill="none" aria-hidden="true">
        <path
          className="cascade-jet-track"
          d="M 4 22 Q 27 4 48 22"
          strokeWidth="3"
          strokeLinecap="round"
        />
        <path
          className="cascade-jet-stream"
          d="M 4 22 Q 27 4 48 22"
          strokeWidth={dots ? '3.5' : '4.5'}
          strokeLinecap="round"
        />
        <path
          className="cascade-jet-sheen"
          d="M 4 21 Q 27 3 48 21"
          strokeWidth="1.6"
          strokeLinecap="round"
        />
        <path
          className="cascade-jet-arrow"
          d="M 43 15 L 50 22 L 42 26"
          strokeWidth="2.4"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
        {flowing && (
          <>
            <circle className="cascade-drop d1" cx="16" cy="14" r={dots ? '2.8' : '2.4'} />
            <circle className="cascade-drop d2" cx="27" cy="12" r={dots ? '3' : '2.2'} />
            <circle className="cascade-drop d3" cx="38" cy="15" r={dots ? '2.6' : '2'} />
          </>
        )}
      </svg>

      <svg className="cascade-jet-v" viewBox="0 0 36 32" fill="none" aria-hidden="true">
        <path
          className="cascade-jet-track"
          d="M 18 2 C 18 11 18 18 18 28"
          strokeWidth="3"
          strokeLinecap="round"
        />
        <path
          className="cascade-jet-stream"
          d="M 18 2 C 18 11 18 18 18 28"
          strokeWidth={dots ? '3.5' : '4.2'}
          strokeLinecap="round"
        />
        <path
          className="cascade-jet-arrow"
          d="M 12 22 L 18 29 L 24 22"
          strokeWidth="2.4"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
      </svg>
    </div>
  )
}

export default function CascadeView({
  atlas,
  ids = [],
  target,
  targets: initialTargets,
  metric = 'total',
  population = null,
  unit = 'km',
  reduced = false,
  progress: externalProgress,
  onTargetsChange,
}) {
  const [targets, setTargets] = useState(() =>
    Array.isArray(initialTargets) && initialTargets.length
      ? initialTargets
      : defaultCascadeTargets(ids, target, metric, population)
  )
  const [customized, setCustomized] = useState(Boolean(Array.isArray(initialTargets) && initialTargets.length))
  const [progress, setProgress] = useState(() =>
    typeof externalProgress === 'number' && Number.isFinite(externalProgress)
      ? clamp(externalProgress, 0, 1)
      : reduced
        ? 1
        : 0
  )
  const [playing, setPlaying] = useState(() =>
    typeof externalProgress !== 'number' && !reduced
  )
  const [speed, setSpeed] = useState(1)
  const [pickerOpen, setPickerOpen] = useState(false)
  const [query, setQuery] = useState('')

  const progressRef = useRef(progress)
  const popoverRef = useRef(null)
  const searchInputRef = useRef(null)
  const prevTargetRef = useRef(target)
  const prevIdsKeyRef = useRef(ids.join(','))
  const prevInitialKeyRef = useRef(Array.isArray(initialTargets) ? initialTargets.join(',') : '')

  // Keep lib/liquid synced with the provided atlas prop.
  useEffect(() => {
    if (atlas) void loadAtlas(atlas)
  }, [atlas])

  // Sync external `initialTargets` prop when explicitly updated by caller.
  const initialKey = Array.isArray(initialTargets) ? initialTargets.join(',') : ''
  useEffect(() => {
    if (initialKey && initialKey !== prevInitialKeyRef.current) {
      prevInitialKeyRef.current = initialKey
      setTargets(initialTargets)
      setCustomized(true)
    }
  }, [initialKey, initialTargets])

  // Sync cleanly when `ids`, `target`, `metric`, or `population` change.
  const idsKey = ids.join(',')
  useEffect(() => {
    const idsChanged = idsKey !== prevIdsKeyRef.current
    const targetChanged = target !== prevTargetRef.current
    prevIdsKeyRef.current = idsKey
    prevTargetRef.current = target

    if (!customized || (targetChanged && !initialKey)) {
      const next = defaultCascadeTargets(ids, target, metric, population)
      setTargets(next)
      if (targetChanged) setCustomized(false)
    } else if (idsChanged) {
      const sourceSet = new Set(ids)
      setTargets(prev => prev.filter(id => !sourceSet.has(id)))
    }

    if ((idsChanged || targetChanged) && typeof externalProgress !== 'number') {
      const start = reduced ? 1 : 0
      progressRef.current = start
      setProgress(start)
      setPlaying(!reduced)
    }
  }, [idsKey, ids, target, metric, population, customized, initialKey, externalProgress, reduced])

  // Sync when external `progress` prop is controlled by parent.
  useEffect(() => {
    if (typeof externalProgress === 'number' && Number.isFinite(externalProgress)) {
      const next = clamp(externalProgress, 0, 1)
      progressRef.current = next
      setProgress(next)
      setPlaying(false)
    }
  }, [externalProgress])

  const cascade = useMemo(
    () => computeCascade({ ids, targets, metric, population, unit }),
    [ids, targets, metric, population, unit]
  )

  const frame = useMemo(
    () => cascadeAtProgress(cascade, progress),
    [cascade, progress]
  )

  const activePreset = useMemo(
    () => matchingPreset(cascade.targets, cascade.ids),
    [cascade.targets, cascade.ids]
  )

  const suggested = useMemo(
    () => suggestNextTarget(cascade, population),
    [cascade, population]
  )

  const headline = useMemo(
    () => cascadeHeadline(cascade, activePreset),
    [cascade, activePreset]
  )

  const activeStreamColor = useMemo(() => {
    if (!cascade.parts.length) return '#2462ed'
    const match = cascade.parts.find(p => p.end >= progress)
    return (match ?? cascade.parts[cascade.parts.length - 1]).color
  }, [cascade.parts, progress])

  // Close add-destination popover on Escape or outside click.
  useEffect(() => {
    if (!pickerOpen) return
    searchInputRef.current?.focus()
    function onKeyDown(e) {
      if (e.key === 'Escape') setPickerOpen(false)
    }
    function onPointerDown(e) {
      if (popoverRef.current && !popoverRef.current.contains(e.target)) {
        setPickerOpen(false)
      }
    }
    window.addEventListener('keydown', onKeyDown)
    window.addEventListener('pointerdown', onPointerDown)
    return () => {
      window.removeEventListener('keydown', onKeyDown)
      window.removeEventListener('pointerdown', onPointerDown)
    }
  }, [pickerOpen])

  // Built-in sequential cascade playback animation loop.
  const activeStepCount = cascade.filledCount + cascade.partialCount
  useEffect(() => {
    if (!playing || cascade.sourceTotal <= 0 || cascade.steps.length === 0) return
    let last = performance.now()
    let rafId = 0

    function tick(now) {
      const dt = Math.max(0, Math.min(80, now - last))
      last = now
      const duration = 2200 + Math.min(Math.max(1, activeStepCount), 9) * 440
      const next = Math.min(1, progressRef.current + (dt * speed) / duration)
      progressRef.current = next
      setProgress(next)
      if (next >= 1) {
        setPlaying(false)
      } else {
        rafId = requestAnimationFrame(tick)
      }
    }

    rafId = requestAnimationFrame(tick)
    return () => cancelAnimationFrame(rafId)
  }, [playing, speed, cascade.sourceTotal, cascade.steps.length, activeStepCount])

  const commitTargets = useCallback(
    (nextTargets, { replay = false } = {}) => {
      const sourceSet = new Set(ids)
      const deduped = []
      const seen = new Set()
      for (const id of nextTargets) {
        if (!sourceSet.has(id) && !seen.has(id) && Object.hasOwn(byId, id)) {
          seen.add(id)
          deduped.push(id)
        }
      }
      setTargets(deduped)
      setCustomized(true)
      onTargetsChange?.(deduped)

      if (replay) {
        const start = reduced ? 1 : 0
        progressRef.current = start
        setProgress(start)
        setPlaying(!reduced && deduped.length > 0)
      }
    },
    [ids, onTargetsChange, reduced]
  )

  function applyPreset(preset) {
    const sourceSet = new Set(ids)
    const filtered = preset.targets.filter(
      id => !sourceSet.has(id) && metricValue(id, metric, population) > 0
    )
    commitTargets(filtered, { replay: true })
  }

  function addDestination(id) {
    if (!id || targets.includes(id) || ids.includes(id)) return
    commitTargets([...targets, id], { replay: false })
    setQuery('')
    setPickerOpen(false)
  }

  function removeDestination(id) {
    commitTargets(targets.filter(t => t !== id), { replay: false })
  }

  function moveDestination(index, delta) {
    const nextIdx = index + delta
    if (nextIdx < 0 || nextIdx >= cascade.targets.length) return
    const copy = cascade.targets.slice()
    const [moved] = copy.splice(index, 1)
    copy.splice(nextIdx, 0, moved)
    commitTargets(copy, { replay: false })
  }

  function handlePlayPause() {
    if (cascade.sourceTotal <= 0 || cascade.steps.length === 0) return
    if (playing) {
      setPlaying(false)
      return
    }
    if (progressRef.current >= 1) {
      progressRef.current = 0
      setProgress(0)
    }
    setPlaying(true)
  }

  function handleReplay() {
    if (cascade.sourceTotal <= 0 || cascade.steps.length === 0) return
    progressRef.current = 0
    setProgress(0)
    setPlaying(true)
  }

  function handleScrub(e) {
    const val = clamp(Number(e.target.value) / 1000, 0, 1)
    setPlaying(false)
    progressRef.current = val
    setProgress(val)
  }

  const availableDestinations = useMemo(() => {
    const excluded = new Set([...ids, ...cascade.targets])
    return countries.filter(
      c => !excluded.has(c.id) && metricValue(c.id, metric, population) > 0
    )
  }, [ids, cascade.targets, metric, population])

  const searchResults = useMemo(
    () => search(query, availableDestinations).slice(0, 36),
    [query, availableDestinations]
  )

  const filledNow = frame.stepFills.filter(f => f >= 0.999999).length
  const isDots = cascade.metric === 'population'
  const sourceTitle =
    cascade.ids.length === 1
      ? byId[cascade.ids[0]]?.name ?? cascade.ids[0]
      : `${cascade.ids.length} countries`

  const liveOverflowAmount = useMemo(() => {
    if (!frame.overflowingEnd || !cascade.steps.length) return 0
    const last = cascade.steps[cascade.steps.length - 1]
    return Math.max(0, frame.poured - last.endVolume)
  }, [frame.overflowingEnd, frame.poured, cascade.steps])

  if (!cascade.ids.length || cascade.sourceTotal <= 0) {
    return (
      <section className="cascade-view cascade-empty" aria-label="Multi-target spillover cascade">
        <div className="cascade-empty-card paper">
          <div className="cascade-empty-icon" aria-hidden="true">
            <Droplets size={24} />
          </div>
          <h2>Select a source country to pour</h2>
          <p>
            {metric === 'population' && ids.length > 0
              ? 'Population data is unavailable for the selected source country. Try switching to Total area or choosing another source.'
              : 'Pick one or more source countries to watch their volume pour through a chain of destinations and spill over from vessel to vessel.'}
          </p>
        </div>
      </section>
    )
  }

  return (
    <section className="cascade-view" aria-label="Multi-target spillover cascade">
      <div className="cascade-shell">
        {/* Top bar: Preset pills + Add destination popover */}
        <div className="cascade-topbar paper">
          <div className="cascade-presets" role="group" aria-label="Destination queue presets">
            {CASCADE_PRESETS.map(preset => {
              const isActive = activePreset?.id === preset.id
              return (
                <button
                  key={preset.id}
                  type="button"
                  className="cascade-preset-pill"
                  aria-pressed={isActive}
                  onClick={() => applyPreset(preset)}
                >
                  {preset.short}
                </button>
              )
            })}
          </div>

          <div className="cascade-add-wrap" ref={popoverRef}>
            <button
              type="button"
              className="cascade-add-btn"
              aria-expanded={pickerOpen}
              aria-haspopup="listbox"
              onClick={() => setPickerOpen(v => !v)}
            >
              <Plus size={15} />
              <span>Add destination</span>
            </button>

            {pickerOpen && (
              <div className="cascade-popover paper" role="dialog" aria-label="Add destination country">
                <div className="cascade-search-box">
                  <Search size={15} aria-hidden="true" />
                  <input
                    ref={searchInputRef}
                    type="search"
                    value={query}
                    onChange={e => setQuery(e.target.value)}
                    placeholder="Search country…"
                    aria-label="Search destination country"
                  />
                  {query && (
                    <button
                      type="button"
                      className="cascade-search-clear"
                      aria-label="Clear search"
                      onClick={() => setQuery('')}
                    >
                      <X size={13} />
                    </button>
                  )}
                </div>

                <div className="cascade-search-list" role="listbox">
                  {searchResults.length > 0 ? (
                    searchResults.map(c => {
                      const val = metricValue(c.id, metric, population)
                      return (
                        <button
                          key={c.id}
                          type="button"
                          role="option"
                          className="cascade-search-item"
                          onClick={() => addDestination(c.id)}
                        >
                          <Flag id={c.id} />
                          <span className="cascade-search-meta">
                            <b>{c.name}</b>
                            <small>{cascade.format(val)}</small>
                          </span>
                          <Plus size={14} className="cascade-search-plus" aria-hidden="true" />
                        </button>
                      )
                    })
                  ) : (
                    <div className="cascade-search-empty">No matching destinations available</div>
                  )}
                </div>
              </div>
            )}
          </div>
        </div>

        {/* Headline Summary + Built-in Playback Controls */}
        <div className="cascade-summary paper">
          <div className="cascade-headline-row">
            <h2 className="cascade-headline">{headline}</h2>
            <div className="cascade-kpi-pills" aria-live="polite">
              <span className="cascade-kpi">
                <b>{filledNow}</b>/{cascade.steps.length} full
              </span>
              <span className="cascade-kpi">
                <b>{cascade.format(frame.poured)}</b> {isDots ? 'transferred' : 'poured'}
              </span>
            </div>
          </div>

          <div className="cascade-playback">
            <div className="cascade-play-btns">
              <button
                type="button"
                className="primary cascade-play-btn"
                disabled={cascade.steps.length === 0}
                onClick={handlePlayPause}
              >
                {playing ? (
                  <Pause size={15} />
                ) : progress >= 1 ? (
                  <RotateCcw size={15} />
                ) : (
                  <Play size={15} />
                )}
                <span>{playing ? 'Pause' : progress >= 1 ? 'Replay' : 'Play'}</span>
              </button>

              <button
                type="button"
                className="cascade-icon-btn"
                title="Replay cascade from start"
                aria-label="Replay cascade from start"
                disabled={cascade.steps.length === 0}
                onClick={handleReplay}
              >
                <RotateCcw size={15} />
              </button>
            </div>

            <div className="cascade-scrub">
              <input
                type="range"
                aria-label="Cascade pour progress"
                min="0"
                max="1000"
                value={Math.round(progress * 1000)}
                style={{ '--p': `${progress * 100}%` }}
                onChange={handleScrub}
              />
              <div className="cascade-scrub-meta">
                <span>{percent(progress)} poured</span>
                <span>{cascade.format(frame.remaining)} remaining</span>
              </div>
            </div>

            <button
              type="button"
              className="cascade-speed-btn"
              title="Change playback speed"
              aria-label={`Playback speed ${speed}x`}
              onClick={() => setSpeed(s => nextSpeed(s))}
            >
              {speed}×
            </button>
          </div>
        </div>

        {/* Main Flowing Cascade Chain: Source Tank -> Connectors -> Destination Vessels -> Overflow Tank */}
        <div className="cascade-stage">
          <div className="cascade-flow">
            {/* Source Tank Card */}
            <article className="cascade-card cascade-source-card paper" aria-label={`Source tank: ${sourceTitle}`}>
              <header className="cascade-card-head">
                <span className="cascade-role-badge">
                  <Droplets size={12} />
                  {cascade.ids.length > 1 ? `Source · ${cascade.ids.length}` : 'Source tank'}
                </span>
                <span className="cascade-cap-tag">{cascade.format(cascade.sourceTotal)}</span>
              </header>

              <div className="cascade-card-title">
                <Flag id={cascade.ids[0]} />
                <strong>{sourceTitle}</strong>
              </div>

              {cascade.parts.length > 1 && (
                <div className="cascade-source-chips">
                  {cascade.parts.map(p => (
                    <span key={p.id} className="cascade-source-chip">
                      <i style={{ background: p.color }} aria-hidden="true" />
                      {p.name}
                    </span>
                  ))}
                </div>
              )}

              <div className="cascade-canvas-wrap">
                {atlas ? (
                  <SourceCanvas
                    atlas={atlas}
                    cascade={cascade}
                    progress={progress}
                    reduced={reduced}
                    playing={playing}
                  />
                ) : (
                  <div className="cascade-canvas-placeholder">Loading map shapes…</div>
                )}
              </div>

              <footer className="cascade-card-foot">
                <span className="cascade-source-left">
                  <b>{cascade.format(frame.remaining)}</b> left
                </span>
                <div className="cascade-mini-bar" aria-hidden="true">
                  <div
                    className="cascade-mini-fill is-source"
                    style={{ width: `${clamp((1 - progress) * 100, 0, 100)}%` }}
                  />
                </div>
              </footer>
            </article>

            {cascade.steps.length > 0 && (
              <SpillConnector
                flowing={progress > 0}
                color={activeStreamColor}
                dots={isDots}
                variant="source"
                label={`Pouring from ${sourceTitle} into ${cascade.steps[0].name}`}
              />
            )}

            {/* Ordered Spillover Queue */}
            {cascade.steps.length === 0 ? (
              <div className="cascade-queue-empty paper">
                <p>Your spillover queue is empty. Choose a regional preset above or click <b>Add destination</b> to start pouring.</p>
              </div>
            ) : (
              cascade.steps.map((step, i) => {
                const currentFill = frame.stepFills[i] ?? 0
                const isFull = currentFill >= 0.999999
                const isActive = frame.activeIndex === i && progress > 0 && progress < 1
                const spillsIntoNext = frame.spillingEdges.includes(i)
                const isLast = i === cascade.steps.length - 1
                const spillsOutEnd = isLast && frame.overflowingEnd
                const hasSpillBadge = isFull && (spillsIntoNext || spillsOutEnd || step.overflowAfter > 0)

                let statusLabel = 'Dry'
                let statusTone = 'is-dry'
                if (isFull) {
                  statusLabel = hasSpillBadge ? '100% Full · Spills over!' : '100% Full'
                  statusTone = 'is-full'
                } else if (currentFill > 0) {
                  statusLabel = `${percent(currentFill)} filled`
                  statusTone = 'is-filling'
                }

                return (
                  <div key={step.id} className="cascade-node-group">
                    <article
                      className={
                        'cascade-card cascade-vessel-card paper' +
                        (isActive ? ' is-active' : '') +
                        (isFull ? ' is-full' : '')
                      }
                      aria-label={`Destination #${i + 1}: ${step.name}, ${statusLabel}`}
                    >
                      <header className="cascade-card-head">
                        <span className="cascade-order-badge">#{i + 1}</span>
                        <div className="cascade-card-actions">
                          <button
                            type="button"
                            title="Move earlier in queue"
                            aria-label={`Move ${step.name} earlier`}
                            disabled={i === 0}
                            onClick={() => moveDestination(i, -1)}
                          >
                            <ChevronLeft size={14} />
                          </button>
                          <button
                            type="button"
                            title="Move later in queue"
                            aria-label={`Move ${step.name} later`}
                            disabled={isLast}
                            onClick={() => moveDestination(i, 1)}
                          >
                            <ChevronRight size={14} />
                          </button>
                          <button
                            type="button"
                            className="cascade-remove-btn"
                            title={`Remove ${step.name}`}
                            aria-label={`Remove ${step.name}`}
                            onClick={() => removeDestination(step.id)}
                          >
                            <X size={14} />
                          </button>
                        </div>
                      </header>

                      <div className="cascade-card-title">
                        <Flag id={step.id} />
                        <span>
                          <strong>{step.name}</strong>
                          <small>{cascade.format(step.capacity)}</small>
                        </span>
                      </div>

                      <div className="cascade-canvas-wrap">
                        {atlas ? (
                          <VesselCanvas
                            atlas={atlas}
                            step={step}
                            parts={cascade.parts}
                            metric={cascade.metric}
                            fill={currentFill}
                            reduced={reduced}
                            playing={playing}
                          />
                        ) : (
                          <div className="cascade-canvas-placeholder">Loading…</div>
                        )}
                      </div>

                      <footer className="cascade-card-foot">
                        <span className={`cascade-status-pill ${statusTone}`}>{statusLabel}</span>
                        <div className="cascade-mini-bar" aria-hidden="true">
                          <div
                            className={`cascade-mini-fill ${statusTone}`}
                            style={{ width: `${clamp(currentFill * 100, 0, 100)}%` }}
                          />
                        </div>
                      </footer>
                    </article>

                    {!isLast && (
                      <SpillConnector
                        flowing={spillsIntoNext}
                        color={activeStreamColor}
                        dots={isDots}
                        label={`Spillover from ${step.name} to ${cascade.steps[i + 1].name}`}
                      />
                    )}
                  </div>
                )
              })
            )}

            {/* Overflow Tank Badge & 1-click Suggestion */}
            {cascade.overflowRemainder > 0 && cascade.steps.length > 0 && (
              <div className="cascade-node-group cascade-overflow-group">
                <SpillConnector
                  flowing={frame.overflowingEnd}
                  color="#e75d29"
                  dots={isDots}
                  label="Overflow spilling past the last vessel"
                />

                <aside
                  className={
                    'cascade-card cascade-overflow-card paper' +
                    (frame.overflowingEnd ? ' is-overflowing' : '')
                  }
                  aria-live="polite"
                >
                  <span className="cascade-overflow-badge">
                    <Sparkles size={13} />
                    Overflow tank
                  </span>

                  <strong className="cascade-overflow-amount">
                    +{cascade.format(frame.overflowingEnd && progress < 1 ? liveOverflowAmount : cascade.overflowRemainder)}
                  </strong>

                  <p className="cascade-overflow-note">
                    still left over — add another country to catch the spill!
                  </p>

                  {suggested && (
                    <button
                      type="button"
                      className="primary cascade-suggest-btn"
                      onClick={() => addDestination(suggested.id)}
                    >
                      <Plus size={14} />
                      <Flag id={suggested.id} />
                      <span>Add {suggested.name}</span>
                    </button>
                  )}
                </aside>
              </div>
            )}
          </div>
        </div>
      </div>
    </section>
  )
}
