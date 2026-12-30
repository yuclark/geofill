import {readFileSync} from 'node:fs'
import {join} from 'node:path'
import {bounds, silhouette, signedArea} from '../../lib/engine'
import {byId} from '../../lib/areas'
import s from '../../app/learn/learn.module.css'

// Keep the full atlas on the server. Send only the visible outlines as SVG.
const atlas = JSON.parse(readFileSync(join(process.cwd(), 'public/atlas.json'), 'utf8'))
const radians = Math.PI / 1800000

function outline(id, mercator) {
  const rings = mercator
    ? atlas[id].map(ring => ring.map(([x,y]) => [x * radians, -Math.asinh(Math.tan(y * radians))]))
    : silhouette(atlas[id])
  const box = bounds(rings)
  // Correct for generalized coastlines so filled areas match the table.
  const area = Math.abs(rings.reduce((sum, ring) => sum + signedArea(ring), 0))
  return {id, rings, box, factor: mercator ? 1 : Math.sqrt(byId[id].total / area)}
}

export default function Outlines({ids, mercator = false}) {
  const shapes = ids.map(id => outline(id, mercator))
  const scale = Math.min(...shapes.map(({box, factor}) => Math.min(196 / box.w, 208 / box.h) / factor))
  return <figure className={s.ocean}>
    <svg viewBox="0 0 460 264" role="img" aria-label={ids.map(id => byId[id].name).join(' and ') + (mercator ? ' on Mercator' : ' at equal area')}>
      {shapes.map(({id, rings, box, factor}, i) => {
        const x = 115 + i * 230
        const point = ([a,b]) => [
          x + (a - box.x - box.w / 2) * scale * factor,
          116 + (b - box.y - box.h / 2) * scale * factor
        ].map(v => v.toFixed(1)).join(',')
        const d = rings.map(ring => 'M' + ring.map(point).join(' ') + 'Z').join('')
        return <g key={id}>
          <path d={d} fillRule="evenodd" fill={i ? 'var(--orange)' : 'var(--blue)'}/>
          <text x={x} y="249" textAnchor="middle">{byId[id].name}</text>
        </g>
      })}
    </svg>
  </figure>
}
