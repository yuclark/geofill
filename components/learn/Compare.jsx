'use client'

import {useState} from 'react'
import {ArrowRight} from 'lucide-react'
import {byId, countries} from '../../lib/areas'
import {number, percent, ratioText, area} from '../../lib/engine'
import {density, placeName, pourPath, profilePath, values} from '../../lib/learn'
import s from '../../app/learn/learn.module.css'

export default function Compare({origin, initialTarget, population = false}) {
  const [from, setFrom] = useState(origin)
  const [to, setTo] = useState(initialTarget)
  const pair = [from, to]
  const items = pair.map(id => byId[id])
  const sizes = items.map(c => population ? density(c.id) : c.total)
  const ratio = sizes[0] / sizes[1]
  const measure = population ? 'Population density' : 'Total area'
  function picker(label, current, other, change) {
    return <label>{label}
      <select value={current} onChange={e => change(e.target.value)}>
        {countries.filter(c => c.id !== other && (!population || values[c.id])).map(c =>
          <option key={c.id} value={c.id}>{c.name}</option>)}
      </select>
    </label>
  }
  return <div className={s.tool}>
    <div className={s.controls}>
      {population && picker('First country', from, to, setFrom)}
      {picker('Compare with', to, from, setTo)}
    </div>
    <div aria-live="polite" aria-atomic="true">
      {items.map(({id,name,land,total}, i) => <div className={s.bar} key={id}>
        <div><a href={profilePath(id)}>{name}</a>
          <b>{population ? ratioText(sizes[i]) + ' people/km²' : area(total)}</b>
        </div>
        <span><i style={{width: percent(sizes[i] / Math.max(...sizes))}}/></span>
        {population && <small>{number(values[id])} people ÷ {area(land)} of land</small>}
      </div>)}
      <p>{measure} in {placeName(from)} is <strong>{percent(ratio)}</strong> of the figure for {placeName(to)}.</p>
      {population && <p>{placeName(values[from] > values[to] ? from : to, true)} has more people overall. {placeName(sizes[0] > sizes[1] ? from : to, true)} has more people per square kilometre of land.</p>}
    </div>
    <a className={s.action} href={pourPath(from, to, population ? 'population' : 'total')}>
      {population ? 'Pour by population' : 'Pour by total area'} <ArrowRight aria-hidden="true"/>
    </a>
  </div>
}
