import {notFound} from 'next/navigation'
import {byId, countries} from '../../../../lib/areas'
import {area, number, ratioText} from '../../../../lib/engine'
import {slugById, idBySlug} from '../../../../lib/seo'
import {density, largest, nearest, metadataFor, placeName, profilePath, rank, values, year} from '../../../../lib/learn'
import Compare from '../../../../components/learn/Compare'
import Sources from '../../../../components/learn/Sources'
import s from '../../learn.module.css'

export function generateStaticParams() {
  return countries.map(c => ({slug: slugById[c.id]}))
}

function country({slug}) {
  if (!Object.hasOwn(idBySlug, slug)) notFound()
  return byId[idBySlug[slug]]
}

export async function generateMetadata({params}) {
  const {id, name, total, land} = country(await params)
  return metadataFor(profilePath(id), `${name} size, area and nearest countries by size`,
    `${placeName(id, true)} covers ${area(total)}, including ${area(land)} of land. Compare its size with ${placeName(nearest(id)[0].id)} and other places${values[id] ? ` and explore its ${year} population density` : ''}.`)
}

export default async function Profile({params}) {
  const {id, name, total, land} = country(await params)
  const peers = nearest(id)
  return <>
    <h1>{name}</h1>
    <p>At {area(total)}, {placeName(id)} is closest in total area to <a href={profilePath(peers[0].id)}>{placeName(peers[0].id)}</a>. The difference is {area(Math.abs(peers[0].total - total))}.</p>
    <dl className={s.facts}>
      <div><dt>Total area</dt><dd>{area(total)}</dd></div>
      <div><dt>Land area</dt><dd>{area(land)}</dd></div>
      <div><dt>Population ({year})</dt><dd>{values[id] ? number(values[id]) : 'Unavailable'}</dd></div>
      <div><dt>People per land km²</dt><dd>{values[id] ? ratioText(density(id)) : 'Unavailable'}</dd></div>
    </dl>
    {id !== 'AQ' && <p><a href="/learn/rankings">Area rank</a> · {rank(id)} of {largest.length} countries and territories</p>}
    <section>
      <h2>Compare total area</h2>
      <Compare origin={id} initialTarget={peers[0].id}/>
    </section>
    <section>
      <h2>Closest in size</h2>
      <p>These places have the smallest differences in total area, regardless of how far apart they are.</p>
      <ul className={s.rows}>
        {peers.map(peer => <li key={peer.id}>
          <a href={profilePath(peer.id)}>{peer.name}</a>
          <span>{area(peer.total)}<small>{peer.total === total ? 'Same size' :
            area(Math.abs(peer.total - total)) + (peer.total > total ? ' larger' : ' smaller')}</small></span>
        </li>)}
      </ul>
    </section>
    {values[id] && <Sources/>}
  </>
}
