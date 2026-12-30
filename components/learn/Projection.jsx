'use client'

import {useState} from 'react'
import {areaScale} from '../../lib/learn'
import {number} from '../../lib/engine'
import s from '../../app/learn/learn.module.css'

export default function Projection({mercator, equalArea}) {
  const [equal, setEqual] = useState(false)
  const [latitude, setLatitude] = useState(70)
  const scale = areaScale(latitude)
  return <>
    <div className={s.projection}>
      <div className={s.switch}>
        <button aria-pressed={!equal} onClick={() => setEqual(false)}>Mercator</button>
        <button aria-pressed={equal} onClick={() => setEqual(true)}>Equal area</button>
      </div>
      {equal ? equalArea : mercator}
      <p aria-live="polite">{equal ?
        'Equal-area outlines preserve relative area. Brazil now takes up nearly four times the space of Greenland.' :
        'On Mercator, Greenland looks larger than Brazil. The northern tip stretches much more than the southern coast.'}</p>
    </div>
    <section>
      <h2>Move a small patch north</h2>
      <p>Lines of longitude meet at the poles. Mercator draws them parallel, so it stretches distances east to west. To keep local angles intact it stretches north to south just as much.</p>
      <div className={s.tool}>
        <div className={s.patches} aria-hidden="true">
          <div><i/>Equator</div>
          <div><i style={{transform: `scale(${Math.sqrt(scale)})`}}/>{latitude}° N</div>
        </div>
        <label>Latitude · {latitude}° N
          <input type="range" min="0" max="80" value={latitude} style={{'--p': latitude / 80 * 100 + '%'}}
            aria-valuetext={latitude + ' degrees north'}
            onChange={event => setLatitude(Number(event.target.value))}/>
        </label>
        <p aria-live="polite">At {latitude}° N, each side looks <strong>{number(Math.sqrt(scale))}×</strong> as long, so the patch occupies <strong>{number(scale)}×</strong> the map area it would at the equator.</p>
      </div>
      <p>Try 60° N. Doubling both dimensions multiplies area by four. The local multiplier on a spherical Mercator map is 1 ÷ cos²(latitude). It varies across Greenland, so one number cannot correct the whole island.</p>
    </section>
  </>
}
