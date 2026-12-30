import Compare from '../../../components/learn/Compare'
import Sources from '../../../components/learn/Sources'
import {lessonMetadata, lessons, year} from '../../../lib/learn'

export const metadata = lessonMetadata('density')

export default function Density() {
  return <>
    <h1>{lessons.density[0]}</h1>
    <p>Imagine spreading everyone evenly across the land. How many people would share one square kilometre? Divide the {year} population by land area to find the average.</p>
    <Compare origin="PH" initialTarget="JP" population/>
    <section>
      <h2>Where do people actually live?</h2>
      <p>A national average can hide crowded cities and empty mountain ranges. Compare Mongolia with Singapore, then try Bangladesh and India. Which has the larger population? Does it also have the higher density?</p>
      <p>The map compares total populations. The bars above compare people per square kilometre. Only places with a midyear estimate appear in the selectors.</p>
    </section>
    <Sources/>
  </>
}
