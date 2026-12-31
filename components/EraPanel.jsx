'use client'

import {useCallback,useEffect,useMemo,useRef,useState} from 'react'
import {
  ArrowDown,ArrowRight,ArrowLeftRight,ChevronDown,Clock,Crown,
  Pause,Play,RotateCcw,Search,Sparkles,X
} from 'lucide-react'
import {byId,countries} from '../lib/areas'
import {
  POPULATION_YEARS,compareEmpire,empireById,empireShape,empires,findCrossovers
} from '../lib/empires'
import {clamp,copyCount,copyFill,gridLayout,number,percent,ratioText} from '../lib/engine'
import {countryShape,fit,loadAtlas,paint} from '../lib/liquid'
import {search} from '../lib/selection'
import {Flag} from './Pour'
import './era.css'

const THE_COUNTRIES = new Set([
  'US','GB','PH','NL','AE','BS','CF','CD','CG','DO','GM','MV','MH','SB','TC',
  'VG','VI','KY','FK','FO','CK','KM','SC','MP','PN','TF'
])

function proseCountry(country, capitalize = false) {
  if (!country) return ''
  if (THE_COUNTRIES.has(country.id)) return (capitalize ? 'The ' : 'the ') + country.name
  return country.name
}

function drawVesselShape(ctx, shape, rect, fill, time, source, comparison, progress, copyIndex = 0) {
  if (!shape || rect.w <= 0 || rect.h <= 0) return
  const b = shape.box
  const scale = Math.min(rect.w / b.w, rect.h / b.h)
  if (!Number.isFinite(scale) || scale <= 0) return
  const strokeScale = clamp(Math.min(rect.w, rect.h) / 56, 0.38, 1)
  ctx.save()
  ctx.translate(rect.x + rect.w / 2, rect.y + rect.h / 2)
  ctx.scale(scale, scale)
  ctx.translate(-b.x - b.w / 2, -b.y - b.h / 2)
  paint(ctx, shape, scale, fill, time, source, rect.w > 95, strokeScale, {
    comparison,
    progress,
    sourceIndex: 0,
    copyIndex
  })
  ctx.restore()
}

function EmpireOutline({shape, color}) {
  const ref = useRef(null)
  useEffect(() => {
    if (!shape) return
    const ctx = ref.current.getContext('2d')
    const {x, y, w, h} = shape.box
    const scale = Math.min(108 / w, 78 / h)
    ctx.resetTransform()
    ctx.clearRect(0, 0, 108, 78)
    ctx.translate(54, 39)
    ctx.scale(scale, scale)
    ctx.translate(-x - w / 2, -y - h / 2)
    ctx.fillStyle = color
    ctx.fill(shape.path, 'evenodd')
  }, [shape, color])
  return <canvas ref={ref} width="108" height="78" className="era-outline" aria-hidden="true"/>
}

function EraVesselCanvas({shape, comparison, progress, source, reduced, label}) {
  const canvasRef = useRef(null)
  const drawRef = useRef(null)

  const render = useCallback(() => {
    const canvas = canvasRef.current
    if (!canvas || !shape) return
    const {ctx, w, h} = fit(canvas)
    if (!w || !h) return

    const time = reduced ? 0 : performance.now() / 1000
    const pad = Math.min(18, w * 0.07, h * 0.07)

    if (source) {
      drawVesselShape(
        ctx,
        shape,
        {x: pad, y: pad, w: w - pad * 2, h: h - pad * 2},
        1 - progress,
        time,
        true,
        comparison,
        progress,
        0
      )
      return
    }

    const total = copyCount(comparison)
    if (total <= 10) {
      const layout = gridLayout(total, w, h, {scrollable: false})
      const {cols, rows, cw, ch} = layout
      const cellPad = Math.min(14, cw * 0.09, ch * 0.09)
      const labelSpace = total > 1 ? 18 : 0
      for (let i = 0; i < total; i++) {
        const lastRow = i >= cols * (rows - 1)
        const indent = lastRow ? (cols * rows - total) * cw / 2 : 0
        const cx = indent + cw * (i % cols) + cellPad
        const cy = ch * Math.floor(i / cols) + cellPad
        const cellW = Math.max(4, cw - cellPad * 2)
        const cellH = Math.max(4, ch - cellPad * 2 - labelSpace)
        const fill = copyFill(i, total, comparison, progress)
        drawVesselShape(ctx, shape, {x: cx, y: cy, w: cellW, h: cellH}, fill, time, false, comparison, progress, i)
        if (total > 1) {
          ctx.fillStyle = getComputedStyle(canvas).color || '#28384c'
          ctx.textAlign = 'center'
          ctx.font = '600 ' + (cellW < 95 ? 11 : 12.5) + 'px "Segoe UI",Arial,sans-serif'
          ctx.fillText(percent(fill), cx + cellW / 2, cy + cellH + 14, cellW)
        }
      }
      return
    }

    // For large ratios (>10 copies), animate the currently filling copy smoothly.
    const amount = progress * comparison.ratio
    const partial = amount > 0 && amount % 1 === 0 ? 1 : amount % 1
    const activeCopy = Math.max(0, Math.ceil(amount) - 1)
    const compactComp = {
      ...comparison,
      copyIndex: activeCopy,
      originalRatio: comparison.ratio,
      overallProgress: progress,
      ratio: 1,
      full: 1,
      fraction: 0
    }
    drawVesselShape(
      ctx,
      shape,
      {x: pad, y: pad, w: w - pad * 2, h: h - pad * 2},
      partial,
      time,
      false,
      compactComp,
      progress,
      activeCopy
    )
  }, [shape, comparison, progress, source, reduced])

  useEffect(() => {
    drawRef.current = render
    render()
  }, [render])

  useEffect(() => {
    const el = canvasRef.current
    if (!el) return
    const ro = new ResizeObserver(() => drawRef.current?.())
    ro.observe(el)
    return () => ro.disconnect()
  }, [])

  useEffect(() => {
    if (reduced || !shape) return
    const needsWave = source ? progress < 1 : progress > 0
    if (!needsWave) return
    const timer = setInterval(() => {
      if (document.visibilityState === 'visible') drawRef.current?.()
    }, 60)
    return () => clearInterval(timer)
  }, [reduced, shape, source, progress])

  return <canvas ref={canvasRef} className="era-canvas" aria-label={label}/>
}

export default function EmpiresExplorer({
  atlas,
  target = 'US',
  unit = 'km',
  reduced = false,
  onSelectCountry
}) {
  const [empireId, setEmpireId] = useState(empires[1].id) // Mongol Empire default
  const [countryId, setCountryId] = useState(Object.hasOwn(byId, target) ? target : 'US')
  const [direction, setDirection] = useState('into-country')
  const [empireQuery, setEmpireQuery] = useState('')
  const [countryOpen, setCountryOpen] = useState(false)
  const [countryQuery, setCountryQuery] = useState('')
  const [playing, setPlaying] = useState(!reduced)
  const [progress, setProgress] = useState(reduced ? 1 : 0)
  const progressRef = useRef(reduced ? 1 : 0)
  const pickerRef = useRef(null)
  const empireShapeCache = useRef(new Map())

  useEffect(() => {
    if (target && Object.hasOwn(byId, target)) setCountryId(target)
  }, [target])

  useEffect(() => {
    empireShapeCache.current.clear()
    if (atlas) loadAtlas(atlas)
  }, [atlas])

  useEffect(() => {
    if (!countryOpen) return
    const onPointerDown = e => {
      if (pickerRef.current && !pickerRef.current.contains(e.target)) {
        setCountryOpen(false)
      }
    }
    const onKeyDown = e => {
      if (e.key === 'Escape') setCountryOpen(false)
    }
    window.addEventListener('pointerdown', onPointerDown)
    window.addEventListener('keydown', onKeyDown)
    return () => {
      window.removeEventListener('pointerdown', onPointerDown)
      window.removeEventListener('keydown', onKeyDown)
    }
  }, [countryOpen])

  const sortedEmpires = useMemo(
    () => [...empires].sort((a, b) => b.area - a.area),
    []
  )

  const filteredEmpires = useMemo(() => {
    const q = empireQuery.trim().toLowerCase()
    if (!q) return sortedEmpires
    return sortedEmpires.filter(e =>
      e.name.toLowerCase().includes(q) ||
      e.peakLabel.toLowerCase().includes(q) ||
      e.span.toLowerCase().includes(q) ||
      e.caption.toLowerCase().includes(q)
    )
  }, [empireQuery, sortedEmpires])

  const filteredCountries = useMemo(
    () => search(countryQuery, countries).slice(0, 60),
    [countryQuery]
  )

  const empire = empireById[empireId] || empires[0]
  const country = byId[countryId] || byId.US

  const comparison = useMemo(
    () => compareEmpire(empire.id, country.id, direction, 'total', unit),
    [empire.id, country.id, direction, unit]
  )

  const shapes = useMemo(() => {
    if (!atlas) return {empire: null, country: null}
    loadAtlas(atlas)
    let eShape = empireShapeCache.current.get(empire.id)
    if (!eShape) {
      eShape = empireShape(empire, atlas)
      if (eShape) empireShapeCache.current.set(empire.id, eShape)
    }
    const cShape = atlas[country.id] ? countryShape(country.id) : null
    return {empire: eShape, country: cShape}
  }, [atlas, empire, country.id])

  const scrub = useCallback(next => {
    const value = clamp(next, 0, 1)
    progressRef.current = value
    setProgress(value)
  }, [])

  const restartPour = useCallback(() => {
    if (reduced) {
      scrub(1)
      setPlaying(false)
    } else {
      scrub(0)
      setPlaying(true)
    }
  }, [reduced, scrub])

  useEffect(() => {
    restartPour()
  }, [empire.id, country.id, direction, restartPour])

  useEffect(() => {
    if (!playing || reduced || !atlas) return
    let last = performance.now()
    let frame = 0
    const duration = 2200 + Math.min(comparison.full, 6) * 280
    function tick(now) {
      const dt = Math.max(0, Math.min(80, now - last))
      last = now
      const next = Math.min(1, progressRef.current + dt / duration)
      scrub(next)
      if (next >= 1) setPlaying(false)
      else frame = requestAnimationFrame(tick)
    }
    frame = requestAnimationFrame(tick)
    return () => cancelAnimationFrame(frame)
  }, [playing, reduced, atlas, comparison.full, scrub])

  function handleSelectCountry(id) {
    setCountryId(id)
    setCountryOpen(false)
    setCountryQuery('')
    onSelectCountry?.(id)
  }

  function handleSwap() {
    setDirection(d => d === 'into-country' ? 'into-empire' : 'into-country')
  }

  function handlePlayToggle() {
    if (progress >= 1) {
      scrub(0)
      setPlaying(true)
    } else {
      setPlaying(p => !p)
    }
  }

  const intoCountry = direction === 'into-country'
  const sourceShape = intoCountry ? shapes.empire : shapes.country
  const targetShape = intoCountry ? shapes.country : shapes.empire
  const sourceLabel = intoCountry ? empire.name : country.name
  const targetLabel = intoCountry ? country.name : empire.name
  const multiple = comparison.ratio >= 1
  const amount = progress * comparison.ratio
  const totalCopies = copyCount(comparison)

  const headline = intoCountry
    ? multiple
      ? `The ${empire.name} (${empire.peakLabel}) is ${ratioText(comparison.ratio)}× the area of ${proseCountry(country)}`
      : `The ${empire.name} (${empire.peakLabel}) fills ${percent(comparison.ratio)} of ${proseCountry(country)}`
    : multiple
      ? `${proseCountry(country, true)} is ${ratioText(comparison.ratio)}× the area of the ${empire.name} (${empire.peakLabel})`
      : `${proseCountry(country, true)} fills ${percent(comparison.ratio)} of the ${empire.name} (${empire.peakLabel})`

  const playLabel = playing ? 'Pause' : progress >= 1 ? 'Replay' : 'Play'

  return (
    <section className="era-studio" aria-label="Historical Empires Explorer">
      <aside className="era-rail paper" aria-label="Historical empires list">
        <div className="era-rail-head">
          <div className="era-rail-title">
            <Crown size={17}/>
            <div>
              <h2>Historical Empires</h2>
              <small>{empires.length} empires · sorted by peak area</small>
            </div>
          </div>
          <label className="era-search">
            <Search size={15}/>
            <input
              type="search"
              value={empireQuery}
              onChange={e => setEmpireQuery(e.target.value)}
              placeholder="Filter empires or eras…"
              aria-label="Filter historical empires"
            />
            {empireQuery && (
              <button
                type="button"
                className="era-search-clear"
                aria-label="Clear empire filter"
                onClick={() => setEmpireQuery('')}
              >
                <X size={13}/>
              </button>
            )}
          </label>
        </div>

        <div className="era-empire-grid" role="listbox" aria-label="Select a historical empire">
          {filteredEmpires.map(item => {
            const active = item.id === empire.id
            return (
              <button
                key={item.id}
                type="button"
                role="option"
                aria-selected={active}
                className={'era-empire-card' + (active ? ' active' : '')}
                style={{'--era-swatch': item.color}}
                onClick={() => setEmpireId(item.id)}
              >
                <span className="era-swatch" aria-hidden="true"/>
                <span className="era-empire-meta">
                  <b>{item.name}</b>
                  <small>{item.peakLabel} · {comparison.format(item.area)}</small>
                </span>
              </button>
            )
          })}
          {!filteredEmpires.length && (
            <p className="era-empty">No empires match “{empireQuery}”.</p>
          )}
        </div>
      </aside>

      <div className="era-main">
        <div className="era-toolbar paper">
          <div className="era-slot">
            <span className="era-slot-tag">
              {intoCountry ? 'Pour from' : 'Fill into'}
            </span>
            <div className="era-empire-pill">
              <EmpireOutline shape={shapes.empire} color={empire.color}/>
              <div>
                <b>{empire.name}</b>
                <small>{empire.span} · Peak {empire.peakLabel}</small>
              </div>
            </div>
          </div>

          <button
            type="button"
            className="era-swap"
            onClick={handleSwap}
            title={intoCountry ? 'Swap to Country → Empire' : 'Swap to Empire → Country'}
            aria-label="Swap pour direction"
          >
            <ArrowLeftRight size={17}/>
            <span>{intoCountry ? 'Empire → Country' : 'Country → Empire'}</span>
          </button>

          <div className="era-slot era-country-slot" ref={pickerRef}>
            <span className="era-slot-tag">
              {intoCountry ? 'Fill into' : 'Pour from'}
            </span>
            <button
              type="button"
              className="era-country-trigger"
              aria-expanded={countryOpen}
              aria-haspopup="listbox"
              onClick={() => setCountryOpen(o => !o)}
            >
              <Flag id={country.id}/>
              <span>
                <b>{country.name}</b>
                <small>{comparison.format(country.total)}</small>
              </span>
              <ChevronDown size={16}/>
            </button>

            {countryOpen && (
              <div className="era-country-menu paper" role="dialog" aria-label="Choose a modern country">
                <label className="era-search">
                  <Search size={15}/>
                  <input
                    type="search"
                    autoFocus
                    value={countryQuery}
                    onChange={e => setCountryQuery(e.target.value)}
                    placeholder="Search modern countries…"
                    aria-label="Search modern countries"
                  />
                  {countryQuery && (
                    <button
                      type="button"
                      className="era-search-clear"
                      aria-label="Clear country search"
                      onClick={() => setCountryQuery('')}
                    >
                      <X size={13}/>
                    </button>
                  )}
                </label>
                <div className="era-country-list" role="listbox">
                  {filteredCountries.map(c => (
                    <button
                      key={c.id}
                      type="button"
                      role="option"
                      aria-selected={c.id === country.id}
                      className={'era-country-option' + (c.id === country.id ? ' active' : '')}
                      onClick={() => handleSelectCountry(c.id)}
                    >
                      <Flag id={c.id}/>
                      <span>
                        <b>{c.name}</b>
                        <small>{comparison.format(c.total)}</small>
                      </span>
                    </button>
                  ))}
                  {!filteredCountries.length && (
                    <p className="era-empty">No countries match “{countryQuery}”.</p>
                  )}
                </div>
              </div>
            )}
          </div>
        </div>

        <div className="era-stage paper">
          <div className="era-vessels">
            <figure className="era-vessel">
              <figcaption>
                {intoCountry
                  ? <span className="era-swatch" style={{'--era-swatch': empire.color}} aria-hidden="true"/>
                  : <Flag id={country.id}/>}
                <span>{sourceLabel}</span>
              </figcaption>
              <small>{comparison.format(comparison.source)}</small>
              <div className="era-vessel-box">
                {atlas
                  ? <EraVesselCanvas
                      shape={sourceShape}
                      comparison={comparison}
                      progress={progress}
                      source
                      reduced={reduced}
                      label={sourceLabel + ' source silhouette'}
                    />
                  : <span className="era-loading">Loading atlas…</span>}
              </div>
              <strong>{comparison.format(comparison.source * (1 - progress))} left</strong>
            </figure>

            <span className="era-flow-badge" aria-hidden="true">
              <ArrowRight size={20}/>
              <ArrowDown size={20}/>
            </span>

            <figure className="era-vessel">
              <figcaption>
                {intoCountry
                  ? <Flag id={country.id}/>
                  : <span className="era-swatch" style={{'--era-swatch': empire.color}} aria-hidden="true"/>}
                <span>{targetLabel}</span>
              </figcaption>
              <small>{comparison.format(comparison.target)}</small>
              <div className="era-vessel-box">
                {atlas
                  ? <EraVesselCanvas
                      shape={targetShape}
                      comparison={comparison}
                      progress={progress}
                      source={false}
                      reduced={reduced}
                      label={targetLabel + ' target silhouette'}
                    />
                  : <span className="era-loading">Loading atlas…</span>}
                {totalCopies > 10 && (
                  <span className="era-overflow-pill">
                    {number(Math.floor(amount), 0)} full + {percent(amount % 1)}
                  </span>
                )}
              </div>
              <strong>
                {comparison.format(comparison.source * progress)} poured
                {multiple ? ` · ${ratioText(amount)}×` : ` · ${percent(amount)}`}
              </strong>
            </figure>
          </div>

          <div className="era-playback">
            <button type="button" className="primary era-play-btn" onClick={handlePlayToggle} disabled={!atlas}>
              {playing ? <Pause size={16}/> : progress >= 1 ? <RotateCcw size={16}/> : <Play size={16}/>}
              {playLabel}
            </button>
            <div className="era-scrub">
              <input
                type="range"
                min="0"
                max="1000"
                value={Math.round(progress * 1000)}
                style={{'--p': progress * 100 + '%'}}
                aria-label="Empire pour progress"
                onChange={e => {
                  setPlaying(false)
                  scrub(Number(e.target.value) / 1000)
                }}
              />
              <div className="era-scrub-labels">
                <span>{Math.round(progress * 100)}% transferred</span>
                <span>
                  {comparison.full > 0
                    ? `${number(comparison.full, 0)} full${comparison.fraction > 0 ? ' + ' + percent(comparison.fraction) : ''}`
                    : `${ratioText(1 / comparison.ratio)}× needed to fill`}
                </span>
              </div>
            </div>
          </div>
        </div>

        <article className="era-readout paper" aria-live="polite">
          <div className="era-readout-top">
            <strong className="era-metric-big" style={{color: intoCountry ? empire.color : 'var(--blue)'}}>
              {multiple ? ratioText(comparison.ratio) + '×' : percent(comparison.ratio)}
            </strong>
            <div className="era-headline-copy">
              <h3>{headline}</h3>
              <p>{empire.caption}</p>
            </div>
          </div>
          <p className="era-disclaimer">
            Historical empire peak areas are scholarly estimates (Taagepera / Turchin) and silhouettes combine modern member boundaries for visual scale.
          </p>
        </article>
      </div>
    </section>
  )
}

const SLIDER_TICKS = [1950, 1980, 2000, 2023, 2050, 2100]
const MIN_YEAR = 1950
const MAX_YEAR = 2100
const PRESENT_YEAR = 2023

export function PopulationTimeBar({
  history,
  year = PRESENT_YEAR,
  onYearChange,
  ids = [],
  target,
  reduced = false
}) {
  const [playing, setPlaying] = useState(false)
  const yearRef = useRef(year)
  const safeYear = Math.round(clamp(Number(year) || PRESENT_YEAR, MIN_YEAR, MAX_YEAR))
  yearRef.current = safeYear

  const crossovers = useMemo(
    () => findCrossovers(history, ids?.[0], target),
    [history, ids, target]
  )

  useEffect(() => {
    if (!playing) return
    const delay = reduced ? 420 : 85
    const timer = setInterval(() => {
      const cur = yearRef.current
      if (cur >= MAX_YEAR) {
        setPlaying(false)
        return
      }
      let next
      if (reduced) {
        next = POPULATION_YEARS.find(y => y > cur) ?? MAX_YEAR
      } else {
        next = cur + 1
      }
      yearRef.current = next
      onYearChange?.(next)
      if (next >= MAX_YEAR) setPlaying(false)
    }, delay)
    return () => clearInterval(timer)
  }, [playing, reduced, onYearChange])

  function handlePlayToggle() {
    if (safeYear >= MAX_YEAR) {
      onYearChange?.(MIN_YEAR)
      setPlaying(true)
    } else {
      setPlaying(p => !p)
    }
  }

  function jumpToYear(nextYear) {
    setPlaying(false)
    onYearChange?.(nextYear)
  }

  const pct = ((safeYear - MIN_YEAR) / (MAX_YEAR - MIN_YEAR)) * 100
  const presentPct = ((PRESENT_YEAR - MIN_YEAR) / (MAX_YEAR - MIN_YEAR)) * 100
  const projected = safeYear > PRESENT_YEAR

  return (
    <section className="era-timebar paper" aria-label="Population timeline 1950 to 2100">
      <div className="era-timebar-top">
        <div className="era-timebar-controls">
          <button
            type="button"
            className="era-time-play"
            onClick={handlePlayToggle}
            aria-label={playing ? 'Pause timeline' : 'Play population timeline'}
            title={playing ? 'Pause timeline' : 'Animate 1950 to 2100'}
          >
            {playing ? <Pause size={15}/> : safeYear >= MAX_YEAR ? <RotateCcw size={15}/> : <Play size={15}/>}
          </button>

          <div className="era-year-readout">
            <Clock size={14} aria-hidden="true"/>
            <strong>{safeYear}</strong>
            {projected && <span className="era-proj-badge">UN Projection</span>}
          </div>
        </div>

        <div className="era-timebar-chips">
          {crossovers.map(c => {
            const overtaker = byId[c.overtaker]?.name || c.overtaker
            const overtaken = byId[c.overtaken]?.name || c.overtaken
            const active = safeYear === c.year
            return (
              <button
                key={`${c.overtaker}-${c.overtaken}-${c.year}`}
                type="button"
                className={'era-crossover-chip' + (active ? ' active' : '')}
                onClick={() => jumpToYear(c.year)}
                title={`Jump to ${c.year} crossover`}
              >
                <Sparkles size={13}/>
                <span>{overtaker} passes {overtaken} · {c.year}</span>
              </button>
            )
          })}

          <button
            type="button"
            className={'era-reset-pill' + (safeYear === PRESENT_YEAR ? ' is-present' : '')}
            onClick={() => jumpToYear(PRESENT_YEAR)}
            title="Reset to 2023 baseline"
          >
            2023
          </button>
        </div>
      </div>

      <div className="era-slider-wrap">
        <input
          type="range"
          min={MIN_YEAR}
          max={MAX_YEAR}
          step="1"
          value={safeYear}
          style={{'--p': pct + '%', '--present': presentPct + '%'}}
          className={'era-time-slider' + (projected ? ' is-projected' : '')}
          aria-label="Population year"
          onChange={e => {
            setPlaying(false)
            onYearChange?.(Number(e.target.value))
          }}
        />
        <div className="era-ticks" aria-hidden="false">
          {SLIDER_TICKS.map(tick => {
            const left = ((tick - MIN_YEAR) / (MAX_YEAR - MIN_YEAR)) * 100
            const isCurrent = safeYear === tick
            return (
              <button
                key={tick}
                type="button"
                className={
                  'era-tick' +
                  (tick === PRESENT_YEAR ? ' is-baseline' : '') +
                  (isCurrent ? ' is-current' : '')
                }
                style={{left: left + '%'}}
                onClick={() => jumpToYear(tick)}
              >
                {tick}
              </button>
            )
          })}
        </div>
      </div>
    </section>
  )
}
