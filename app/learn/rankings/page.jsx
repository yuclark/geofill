import {area} from '../../../lib/engine'
import {largest, lessonMetadata, lessons, profilePath, rank} from '../../../lib/learn'
import s from '../learn.module.css'

export const metadata = lessonMetadata('rankings')

function Ranking({items}) {
  return <ol className={s.rows}>
    {items.map(({id, name, total}) => <li key={id}>
      <a href={profilePath(id)}><span>{items.findIndex(c => c.total === total) + 1}</span>{name}</a>
      <span>{area(total)}</span>
    </li>)}
  </ol>
}

export default function Rankings() {
  return <>
    <h1>{lessons.rankings[0]}</h1>
    <p>Compare {largest.length} countries and territories by total area, including inland water. Antarctica is a continent and appears <a href={profilePath('AQ')}>separately</a>.</p>
    <div className={s.columns}>
      <section><h2>10 largest</h2><Ranking items={largest.slice(0, 10)}/></section>
      <section><h2>10 smallest</h2><Ranking items={largest.slice(-10).reverse()}/></section>
    </div>
    <section>
      <h2>How does the Philippines rank?</h2>
      <p>The Philippines ranks {rank('PH')} out of {largest.length}. <a href="/learn/regions/southeast-asia">See where it falls within Southeast Asia.</a></p>
      <details className={s.note}>
        <summary>Full list from largest to smallest</summary>
        <Ranking items={largest}/>
      </details>
    </section>
  </>
}
