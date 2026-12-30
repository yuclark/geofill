'use client'

import { useCallback, useEffect, useRef, useState } from 'react'
import { ArrowLeft, ArrowRight, Check, Flame, MapPin, RotateCcw, Sparkles, Trophy, X } from 'lucide-react'
import { byId } from '../lib/areas'
import { formatValue } from '../lib/comparison'
import { countryShape, fit, loadAtlas, paint } from '../lib/liquid'
import { evaluateGuess, nextHigherLowerRound, pairKey, readBest, saveBest } from '../lib/higher-lower'
import { Flag } from './Pour'
import './higher-lower.css'

const METRICS = [
  { id: 'total', label: 'Total area', prompt: 'total area' },
  { id: 'land', label: 'Land', prompt: 'land area' },
  { id: 'population', label: 'Population', prompt: 'population' },
]

const REVEAL_MS = 650

function easeOutCubic(t) {
  return 1 - (1 - t) ** 3
}

function SilhouetteCanvas({ id, atlasReady, metric, role, revealProgress, outcome, reduced }) {
  const canvasRef = useRef(null)
  const drawRef = useRef(null)

  const render = useCallback(() => {
    const canvas = canvasRef.current
    if (!canvas || !atlasReady || !id) return
    const { ctx, w, h } = fit(canvas)
    if (!w || !h) return

    let shape
    try {
      shape = countryShape(id)
    } catch {
      return
    }
    const b = shape.box
    if (!b.w || !b.h) return

    const pad = Math.min(16, w * 0.09, h * 0.09)
    const availW = Math.max(1, w - pad * 2)
    const availH = Math.max(1, h - pad * 2)
    const scale = Math.min(availW / b.w, availH / b.h)
    const time = reduced ? 0 : performance.now() / 1000

    ctx.save()
    ctx.translate(w / 2, h / 2)
    ctx.scale(scale, scale)
    ctx.translate(-b.x - b.w / 2, -b.y - b.h / 2)

    if (!outcome) {
      paint(ctx, shape, scale, 0, time, true, true, 1, {
        comparison: { metric },
        parts: [],
      })
    } else if (role === 'smaller') {
      paint(ctx, shape, scale, 1 - revealProgress, time, true, true, 1, {
        comparison: outcome.comparison,
        sourceIndex: 0,
        progress: revealProgress,
      })
    } else {
      const fill = outcome.fillFraction * revealProgress
      paint(ctx, shape, scale, fill, time, false, true, 1, {
        comparison: outcome.comparison,
        copyIndex: 0,
      })
    }

    ctx.restore()
  }, [id, atlasReady, metric, role, revealProgress, outcome, reduced])

  useEffect(() => {
    drawRef.current = render
    render()
  }, [render])

  useEffect(() => {
    const canvas = canvasRef.current
    if (!canvas) return
    const observer = new ResizeObserver(() => drawRef.current?.())
    observer.observe(canvas)
    return () => observer.disconnect()
  }, [])

  // Keep gentle liquid / population dot motion alive on the filled vessel after reveal.
  useEffect(() => {
    if (reduced || !outcome || role !== 'bigger' || revealProgress < 1) return
    const timer = setInterval(() => {
      if (document.visibilityState === 'visible') drawRef.current?.()
    }, 55)
    return () => clearInterval(timer)
  }, [reduced, outcome, role, revealProgress])

  return <canvas ref={canvasRef} className="hl-canvas" aria-hidden="true" />
}

export default function HigherLower({
  atlas,
  population,
  initialMetric = 'total',
  unit = 'km',
  reduced = false,
  onExplore,
  onRequestPopulation,
}) {
  const [metric, setMetric] = useState(
    METRICS.some(m => m.id === initialMetric) ? initialMetric : 'total',
  )
  const [atlasReady, setAtlasReady] = useState(false)
  const [fetchedPop, setFetchedPop] = useState(null)
  const [popError, setPopError] = useState(false)
  const [popRetry, setPopRetry] = useState(0)

  const popData = population || fetchedPop
  const popLoading = metric === 'population' && !popData && !popError

  const [streak, setStreak] = useState(0)
  const [best, setBest] = useState(0)
  const [newBestRun, setNewBestRun] = useState(false)
  const [round, setRound] = useState(null)
  const [outcome, setOutcome] = useState(null)
  const [revealProgress, setRevealProgress] = useState(0)

  const seenRef = useRef([])
  const rafRef = useRef(0)

  // Hydrate atlas into lib/liquid cache so countryShape(id) always works.
  useEffect(() => {
    let active = true
    loadAtlas(atlas)
      .then(() => {
        if (active) setAtlasReady(true)
      })
      .catch(() => {})
    return () => {
      active = false
    }
  }, [atlas])

  // Load persisted best score for the active metric on client mount / metric switch.
  useEffect(() => {
    setBest(readBest(metric))
  }, [metric])

  // Request or fetch population data when switching to population metric.
  useEffect(() => {
    if (metric !== 'population' || popData) return
    onRequestPopulation?.()
    const controller = new AbortController()
    setPopError(false)
    fetch('/population.json', { signal: controller.signal })
      .then(res => {
        if (!res.ok) throw new Error('Population unavailable')
        return res.json()
      })
      .then(data => {
        if (!data?.values) throw new Error('Invalid population data')
        if (!controller.signal.aborted) setFetchedPop(data)
      })
      .catch(() => {
        if (!controller.signal.aborted) setPopError(true)
      })
    return () => controller.abort()
  }, [metric, popData, popRetry, onRequestPopulation])

  // Initialize first round on client mount (and once population data arrives).
  useEffect(() => {
    if (metric === 'population' && !popData) return
    setRound(prev => {
      if (prev && prev.metric === metric) return prev
      seenRef.current = []
      return nextHigherLowerRound({ metric, population: popData, streak: 0 })
    })
  }, [metric, popData])

  // Cleanup reveal animation frame on unmount.
  useEffect(() => () => cancelAnimationFrame(rafRef.current), [])

  const startFreshRun = useCallback(
    (nextMetric = metric, nextPop = popData) => {
      cancelAnimationFrame(rafRef.current)
      seenRef.current = []
      setStreak(0)
      setNewBestRun(false)
      setOutcome(null)
      setRevealProgress(0)
      if (nextMetric === 'population' && !nextPop) {
        setRound(null)
        return
      }
      setRound(nextHigherLowerRound({ metric: nextMetric, population: nextPop, streak: 0 }))
    },
    [metric, popData],
  )

  const handleMetricChange = useCallback(
    nextMetric => {
      if (nextMetric === metric) return
      setMetric(nextMetric)
      setBest(readBest(nextMetric))
      startFreshRun(nextMetric, popData)
    },
    [metric, popData, startFreshRun],
  )

  const handlePick = useCallback(
    side => {
      if (!round || outcome) return
      const evaluated = evaluateGuess(round, side, { unit })
      setOutcome(evaluated)
      seenRef.current = [...seenRef.current.slice(-30), pairKey(round.left, round.right)]

      if (evaluated.correct) {
        const nextStreak = streak + 1
        setStreak(nextStreak)
        if (nextStreak > best) {
          const saved = saveBest(metric, nextStreak)
          setBest(saved)
          setNewBestRun(true)
        }
      }

      cancelAnimationFrame(rafRef.current)
      if (reduced) {
        setRevealProgress(1)
        return
      }

      setRevealProgress(0)
      const start = performance.now()
      const step = now => {
        const raw = Math.min(1, (now - start) / REVEAL_MS)
        setRevealProgress(easeOutCubic(raw))
        if (raw < 1) {
          rafRef.current = requestAnimationFrame(step)
        }
      }
      rafRef.current = requestAnimationFrame(step)
    },
    [round, outcome, unit, streak, best, metric, reduced],
  )

  const handleNext = useCallback(() => {
    if (!outcome) return
    if (!outcome.correct) {
      startFreshRun(metric, popData)
      return
    }
    cancelAnimationFrame(rafRef.current)
    setOutcome(null)
    setRevealProgress(0)
    setRound(
      nextHigherLowerRound({
        metric,
        population: popData,
        streak,
        seen: seenRef.current,
      }),
    )
  }, [outcome, metric, popData, streak, startFreshRun])

  // Keyboard shortcuts: Left/1, Right/2, Enter/Space after reveal.
  useEffect(() => {
    function onKeyDown(e) {
      if (e.metaKey || e.ctrlKey || e.altKey) return
      const target = e.target
      if (
        target instanceof HTMLElement &&
        (target.tagName === 'INPUT' || target.tagName === 'TEXTAREA' || target.tagName === 'SELECT')
      ) {
        return
      }

      if (!outcome && round) {
        if (e.key === 'ArrowLeft' || e.key === '1') {
          e.preventDefault()
          handlePick('left')
        } else if (e.key === 'ArrowRight' || e.key === '2') {
          e.preventDefault()
          handlePick('right')
        }
      } else if (outcome && (e.key === 'Enter' || e.key === ' ')) {
        if (target instanceof HTMLElement && target.closest('button')) return
        e.preventDefault()
        handleNext()
      }
    }

    window.addEventListener('keydown', onKeyDown)
    return () => window.removeEventListener('keydown', onKeyDown)
  }, [outcome, round, handlePick, handleNext])

  const activeMetricMeta = METRICS.find(m => m.id === metric) || METRICS[0]
  const formatUnit = metric === 'population' ? 'people' : unit

  function renderCard(side) {
    if (!round) return null
    const id = round[side]
    const country = byId[id]
    const value = side === 'left' ? round.leftValue : round.rightValue
    const isBigger = outcome ? outcome.bigger === side : false
    const isSmaller = outcome ? outcome.smaller === side : false
    const isPicked = outcome ? outcome.pick === side : false
    const isWrongPick = Boolean(outcome && !outcome.correct && isPicked)
    const isCorrectPick = Boolean(outcome && outcome.correct && isPicked)

    const cardClass = [
      'hl-card',
      'paper',
      outcome ? 'is-revealed' : 'is-playable',
      isBigger ? 'is-bigger' : '',
      isSmaller ? 'is-smaller' : '',
      isCorrectPick ? 'is-correct' : '',
      isWrongPick ? 'is-wrong' : '',
    ]
      .filter(Boolean)
      .join(' ')

    const role = outcome ? (isBigger ? 'bigger' : 'smaller') : 'idle'

    return (
      <button
        type="button"
        className={cardClass}
        disabled={Boolean(outcome)}
        aria-label={`Choose ${country.name} (${side === 'left' ? 'left' : 'right'})`}
        onClick={() => handlePick(side)}
      >
        <div className="hl-card-top">
          <span className="hl-key-hint" aria-hidden="true">
            {side === 'left' ? '← 1' : '2 →'}
          </span>
          {outcome && (
            <span className={'hl-role-tag ' + (isBigger ? 'bigger' : 'smaller')}>
              {isBigger ? `Fills ${outcome.fillPercent}` : 'Poured out'}
            </span>
          )}
        </div>

        <div className="hl-canvas-wrap">
          <SilhouetteCanvas
            id={id}
            atlasReady={atlasReady}
            metric={metric}
            role={role}
            revealProgress={revealProgress}
            outcome={outcome}
            reduced={reduced}
          />
        </div>

        <div className="hl-card-meta">
          <div className="hl-country">
            <Flag id={id} />
            <span className="hl-country-name">{country.name}</span>
          </div>
          <div className={'hl-value' + (outcome ? ' visible' : '')}>
            {outcome ? formatValue(value, formatUnit) : 'Tap to pick'}
          </div>
        </div>
      </button>
    )
  }

  return (
    <section className="hl-game" aria-label="Higher or Lower game">
      <div className="hl-topbar">
        <div className="hl-metrics" role="group" aria-label="Game metric">
          {METRICS.map(m => (
            <button
              key={m.id}
              type="button"
              className="hl-metric-btn"
              aria-pressed={metric === m.id}
              onClick={() => handleMetricChange(m.id)}
            >
              {m.label}
            </button>
          ))}
        </div>

        <div className="hl-scores">
          <span className={'hl-pill hl-streak' + (streak > 0 ? ' active' : '')} title="Current streak">
            <Flame size={15} />
            <span>Streak</span>
            <strong>{streak}</strong>
          </span>
          <span className={'hl-pill hl-best' + (newBestRun ? ' record' : '')} title="Best streak for this metric">
            <Trophy size={15} />
            <span>Best</span>
            <strong>{best}</strong>
          </span>
        </div>
      </div>

      <p className="hl-prompt">
        Which has more <strong>{activeMetricMeta.prompt}</strong>?
      </p>

      {popLoading ? (
        <div className="hl-status paper" role="status">
          <p>Loading population data…</p>
        </div>
      ) : popError ? (
        <div className="hl-status paper" role="alert">
          <p>Population data could not be loaded.</p>
          <div className="hl-status-actions">
            <button type="button" className="secondary" onClick={() => setPopRetry(n => n + 1)}>
              Retry
            </button>
            <button type="button" className="primary" onClick={() => handleMetricChange('total')}>
              Use total area
            </button>
          </div>
        </div>
      ) : round ? (
        <>
          <div className="hl-arena">
            {renderCard('left')}

            <div className={'hl-versus' + (outcome ? ' revealed ' + outcome.bigger : '')} aria-hidden="true">
              {!outcome ? (
                <span>VS</span>
              ) : outcome.bigger === 'right' ? (
                <ArrowRight size={18} />
              ) : (
                <ArrowLeft size={18} />
              )}
            </div>

            {renderCard('right')}
          </div>

          {outcome ? (
            outcome.correct ? (
              <div className="hl-verdict is-correct paper" role="status" aria-live="polite">
                <div className="hl-verdict-main">
                  <span className="hl-badge correct">
                    <Check size={15} />
                    Correct
                  </span>
                  <p className="hl-verdict-text">
                    <b>{byId[outcome.biggerId].name}</b> is <b>{outcome.ratioLabel}</b> bigger —{' '}
                    <b>{byId[outcome.smallerId].name}</b> fills <b>{outcome.fillPercent}</b> of it.
                  </p>
                </div>
                <div className="hl-verdict-actions">
                  <button type="button" className="primary hl-next-btn" onClick={handleNext}>
                    Next round <ArrowRight size={16} />
                  </button>
                </div>
              </div>
            ) : (
              <div className="hl-verdict is-gameover paper" role="status" aria-live="polite">
                <div className="hl-gameover-head">
                  <span className="hl-badge wrong">
                    <X size={15} />
                    Game over
                  </span>
                  <span className="hl-final-streak">
                    Final streak: <strong>{streak}</strong>
                  </span>
                  {newBestRun && (
                    <span className="hl-badge record">
                      <Sparkles size={14} />
                      New Best!
                    </span>
                  )}
                </div>
                <p className="hl-verdict-text">
                  <b>{byId[outcome.biggerId].name}</b> is <b>{outcome.ratioLabel}</b> bigger —{' '}
                  <b>{byId[outcome.smallerId].name}</b> fills <b>{outcome.fillPercent}</b> of it.
                </p>
                <div className="hl-verdict-actions">
                  <button type="button" className="primary hl-next-btn" onClick={handleNext}>
                    <RotateCcw size={15} />
                    Play again
                  </button>
                  {onExplore && (
                    <button
                      type="button"
                      className="secondary"
                      onClick={() =>
                        onExplore({
                          ids: [outcome.smallerId],
                          target: outcome.biggerId,
                          metric,
                        })
                      }
                    >
                      <MapPin size={15} />
                      See on map <ArrowRight size={15} />
                    </button>
                  )}
                </div>
              </div>
            )
          ) : (
            <p className="hl-hint">
              Pick a country — or press <kbd>←</kbd> / <kbd>→</kbd> on your keyboard.
            </p>
          )}
        </>
      ) : (
        <div className="hl-status paper" role="status">
          <p>Preparing countries…</p>
        </div>
      )}
    </section>
  )
}
