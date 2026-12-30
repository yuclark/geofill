import {byId} from '../../../lib/areas'
import {area, ratioText} from '../../../lib/engine'
import {lessonMetadata, lessons, pourPath} from '../../../lib/learn'
import Outlines from '../../../components/learn/Outlines'
import Projection from '../../../components/learn/Projection'
import s from '../learn.module.css'

export const metadata = lessonMetadata('greenland')

export default function Greenland() {
  return <>
    <h1>{lessons.greenland[0]}</h1>
    <p>Brazil sits near the equator. Greenland lies far to the north. Switch projections to see how their apparent sizes change when the ground beneath them stays the same.</p>
    <Projection mercator={<Outlines ids={['GL','BR']} mercator/>} equalArea={<Outlines ids={['GL','BR']}/>}/>
    <section>
      <h2>Check the actual areas</h2>
      <p>Brazil covers {area(byId.BR.total)}. Greenland covers {area(byId.GL.total)}. That makes Brazil {ratioText(byId.BR.total / byId.GL.total)} times the size of Greenland.</p>
      <a className={s.action} href={pourPath('BR','GL')}>Pour Brazil into Greenland</a>
      <p>Read more about <a href="https://www.usgs.gov/faqs/how-are-different-map-projections-used">map projections at the US Geological Survey</a>.</p>
    </section>
  </>
}
