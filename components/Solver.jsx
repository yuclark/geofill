'use client'

import { useEffect, useMemo, useState } from 'react'
import { ArrowRight, ChevronDown, RefreshCw, Sparkles, SlidersHorizontal } from 'lucide-react'
import { byId, countries } from '../lib/areas'
import { percent } from '../lib/engine'
import { formatValue, sourceColor } from '../lib/comparison'
import { SOLVER_PRESETS, solveFill } from '../lib/solver'
import { Flag } from './Pour'
import './solver.css'

const LETTERS = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ'.split('')
const METRIC_LABELS = {
  total: 'Total area',
  land: 'Land area',
  population: 'Population',
}

function accuracyText(ratio, percentError) {
  if (percentError < 0.05) return 'Virtually exact'
  const diff = percentError.toFixed(percentError < 1 ? 2 : 1) + '%'
  return ratio >= 1 ? `${diff} over` : `${diff} under`
}

export default function Solver({
  target,
  metric = 'total',
  population,
  unit = 'km',
  onApply,
  onClose,
}) {
  const defaultTarget = target && Object.hasOwn(byId, target) ? target : 'BR'
  const [activeTarget, setActiveTarget] = useState(defaultTarget)
  const [preset, setPreset] = useState('fewest')
  const [letter, setLetter] = useState('M')
  const [altIndex, setAltIndex] = useState(0)

  useEffect(() => {
    if (target && Object.hasOwn(byId, target)) {
      setActiveTarget(target)
    }
  }, [target])

  useEffect(() => {
    setAltIndex(0)
  }, [activeTarget, preset, letter, metric])

  const displayUnit = metric === 'population' ? 'people' : unit
  const values = metric === 'population' ? population?.values : null

  const targetChoices = useMemo(() => {
    return countries
      .filter(c => {
        const v = values ? values[c.id] : c[metric]
        return Number.isFinite(v) && v > 0
      })
      .slice()
      .sort((a, b) => a.name.localeCompare(b.name))
  }, [metric, values])

  const solution = useMemo(
    () => solveFill(activeTarget, { preset, letter, metric, population }),
    [activeTarget, preset, letter, metric, population]
  )

  const recipes = useMemo(() => {
    if (!solution.ids.length) return []
    const primary = {
      ids: solution.ids,
      ratio: solution.ratio,
      percentError: solution.percentError,
      totalValue: solution.totalValue,
      parts: solution.parts,
    }
    return [primary, ...(solution.alternatives || [])]
  }, [solution])

  const activeIndex = recipes.length ? altIndex % recipes.length : 0
  const current = recipes[activeIndex] || null
  const targetCountry = byId[activeTarget]
  const isExact = current ? current.percentError <= 1 : false
  const isClose = current ? !isExact && current.percentError <= 5 : false
  const barScale = current ? Math.max(1, current.ratio) : 1

  function handleApply() {
    if (!current || !current.ids.length) return
    onApply?.({ ids: current.ids, target: activeTarget, metric })
    onClose?.()
  }

  return (
    <div className="solver">
      <div className="solver-target">
        <div className="solver-target-main">
          {targetCountry && <Flag id={targetCountry.id} />}
          <div className="solver-target-info">
            <span className="solver-kicker">
              Build destination · {METRIC_LABELS[metric] || 'Total area'}
            </span>
            <label className="solver-select-wrap">
              <span className="solver-target-name">
                {targetCountry ? targetCountry.name : 'Select country'}
              </span>
              <ChevronDown size={16} aria-hidden="true" />
              <select
                className="solver-select"
                aria-label="Target country"
                value={activeTarget}
                onChange={e => setActiveTarget(e.target.value)}
              >
                {targetChoices.map(c => (
                  <option key={c.id} value={c.id}>
                    {c.name}
                  </option>
                ))}
              </select>
            </label>
          </div>
        </div>
        <div className="solver-target-val">
          {solution.targetValue > 0
            ? formatValue(solution.targetValue, displayUnit)
            : 'Unavailable'}
        </div>
      </div>

      <div className="solver-presets" role="group" aria-label="Solver constraints">
        {SOLVER_PRESETS.map(item => (
          <button
            key={item.id}
            type="button"
            className="solver-pill"
            aria-pressed={preset === item.id}
            title={item.description}
            onClick={() => setPreset(item.id)}
          >
            {item.label}
          </button>
        ))}
      </div>

      {preset === 'letter' && (
        <div className="solver-letters" role="group" aria-label="Starting letter">
          {LETTERS.map(ch => (
            <button
              key={ch}
              type="button"
              className="solver-letter"
              aria-pressed={letter === ch}
              onClick={() => setLetter(ch)}
            >
              {ch}
            </button>
          ))}
        </div>
      )}

      {current ? (
        <section className={'solver-card' + (isExact ? ' is-exact' : '')} aria-live="polite">
          <div className="solver-card-head">
            <div>
              <strong className="solver-card-title">
                {current.ids.length} {current.ids.length === 1 ? 'country' : 'countries'}
                {recipes.length > 1 && (
                  <span className="solver-recipe-index">
                    Recipe {activeIndex + 1}/{recipes.length}
                  </span>
                )}
              </strong>
              <small className="solver-card-sub">
                {formatValue(current.totalValue, displayUnit)} · {accuracyText(current.ratio, current.percentError)}
              </small>
            </div>
            <span
              className={
                'solver-badge' +
                (isExact ? ' is-exact' : isClose ? ' is-close' : ' is-off')
              }
            >
              {isExact && <Sparkles size={13} aria-hidden="true" />}
              {percent(current.ratio)}
            </span>
          </div>

          <div className="solver-bar-wrap" aria-hidden="true">
            <div className="solver-bar">
              {current.ids.map((id, i) => {
                const part = current.parts?.[i]
                const share = part ? part.share : 0
                const widthPct = Math.max(1.2, (share / barScale) * 100)
                return (
                  <span
                    key={id}
                    className="solver-bar-seg"
                    style={{
                      width: `${widthPct}%`,
                      backgroundColor: sourceColor(i),
                    }}
                    title={`${byId[id].name}: ${percent(share)}`}
                  />
                )
              })}
            </div>
            {current.ratio > 1.005 && (
              <span
                className="solver-bar-mark"
                style={{ left: `${(1 / barScale) * 100}%` }}
                title="100% target"
              />
            )}
          </div>

          <ul className="solver-list">
            {current.ids.map((id, i) => {
              const part = current.parts?.[i]
              const val = part ? part.value : 0
              const share = part ? part.share : 0
              return (
                <li key={id} className="solver-row">
                  <i
                    className="solver-dot"
                    style={{ backgroundColor: sourceColor(i) }}
                    aria-hidden="true"
                  />
                  <Flag id={id} />
                  <span className="solver-row-name">{byId[id].name}</span>
                  <span className="solver-row-meta">
                    <b>{percent(share)}</b>
                    <small>{formatValue(val, displayUnit)}</small>
                  </span>
                </li>
              )
            })}
          </ul>

          <div className="solver-actions">
            {recipes.length > 1 && (
              <button
                type="button"
                className="secondary solver-alt-btn"
                onClick={() => setAltIndex(i => (i + 1) % recipes.length)}
              >
                <RefreshCw size={15} />
                Another recipe
              </button>
            )}
            <button
              type="button"
              className="primary solver-apply-btn"
              onClick={handleApply}
            >
              Pour this mix
              <ArrowRight size={16} />
            </button>
          </div>
        </section>
      ) : (
        <section className="solver-empty" role="status">
          <SlidersHorizontal size={22} aria-hidden="true" />
          <strong>No matching mix found</strong>
          <p>{solution.subtitle}</p>
          <div className="solver-empty-actions">
            {preset === 'letter' && letter !== 'M' && (
              <button
                type="button"
                className="secondary"
                onClick={() => setLetter('M')}
              >
                Try letter M
              </button>
            )}
            {preset !== 'fewest' && (
              <button
                type="button"
                className="secondary"
                onClick={() => setPreset('fewest')}
              >
                Switch to Fewest countries
              </button>
            )}
          </div>
        </section>
      )}
    </div>
  )
}
