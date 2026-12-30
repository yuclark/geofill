import {notFound} from 'next/navigation'
import {byId} from '../../../../lib/areas'
import {area, percent} from '../../../../lib/engine'
import {metadataFor, placeName, pourPath, profilePath, regions} from '../../../../lib/learn'
import s from '../../learn.module.css'

export function generateStaticParams() {
  return regions.map(({slug}) => ({slug}))
}

function getRegion({slug}) {
  const region = regions.find(item => item.slug === slug)
  if (!region) notFound()
  return region
}

export async function generateMetadata({params}) {
  const {name, slug, members, focus} = getRegion(await params)
  return metadataFor('/learn/regions/' + slug, `${byId[focus].name} vs ${name} by area`,
    `Compare ${placeName(focus)} with its neighbors in ${name}. Explore total areas for ${members.length} countries and try each comparison on an equal-area map.`)
}

export default async function Region({params}) {
  const {slug, name, members, focus} = getRegion(await params)
  const base = byId[focus]
  const total = members.reduce((sum, item) => sum + item.total, 0)
  return <>
    <h1>{name} by area</h1>
    <p>{placeName(focus, true)} ranks {members.indexOf(base) + 1} of the {members.length} countries shown and accounts for {percent(base.total / total)} of their combined {area(total)}.</p>
    <section>
      <h2>{base.name} vs the region</h2>
      <p>Each bar shows total area relative to {members[0].name}. Choose a percentage to pour {placeName(focus)} into that country.</p>
      <div className={s.tool}>
        {members.map(({id, name, total}) => <div className={s.bar} key={id} data-base={id === focus}>
          <div>
            <a href={profilePath(id)}>{name}</a>
            {id === focus ? <b>100% · reference</b> :
              <a href={pourPath(focus, id)} aria-label={`Pour ${base.name} into ${name}, ${percent(base.total / total)}`}>{percent(base.total / total)}</a>}
          </div>
          <span><i style={{width: percent(total / members[0].total)}}/></span>
          <small>{area(total)}</small>
        </div>)}
      </div>
    </section>
    <section>
      <h2>Explore other regions</h2>
      <div className={s.index}>
        {regions.filter(item => item.slug !== slug).map(item =>
          <a href={'/learn/regions/' + item.slug} key={item.slug}>{item.name}</a>)}
      </div>
    </section>
  </>
}
