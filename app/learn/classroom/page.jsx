import {lessonMetadata, lessons, pourPath} from '../../../lib/learn'
import s from '../learn.module.css'

export const metadata = lessonMetadata('classroom')

export default function Classroom() {
  return <>
    <h1>{lessons.classroom[0]}</h1>
    <p>Work in pairs with a map and a sheet of paper. Have one person estimate and the other check the figures, then switch roles. Record a prediction, a measurement and one explanation for each task.</p>
    <section>
      <h2>Find a size twin · 10 min</h2>
      <p>Which is closer in size to the Philippines, Italy or Japan? Sketch the three outlines from memory. <a href={pourPath('PH','IT')}>Pour the Philippines into Italy</a>, then change the target to Japan.</p>
      <p>Subtract 300,000 km² from each target’s total area. Which difference is smaller? How could the gaps between islands affect your guess?</p>
      <details className={s.note}><summary>Teacher notes</summary>
        <p>Italy differs by 2,068 km² and Japan by 77,915 km². Ask students to separate the width of the island group from the area of its islands.</p>
      </details>
    </section>
    <section>
      <h2>Test a map projection · 15 min</h2>
      <p>Open the <a href="/learn/greenland">Greenland demonstration</a>. Vote on which outline covers more ground before switching maps. Draw two squares to represent the same patch on Mercator at 0° and 60° N.</p>
      <p>If the first square has 2 cm sides, what are the side length and area of the second? Check with the latitude slider.</p>
      <details className={s.note}><summary>Teacher notes</summary>
        <p>The second square has 4 cm sides and an area of 16 cm², four times the original 4 cm². Ask why that factor cannot be applied to all of Greenland.</p>
      </details>
    </section>
    <section>
      <h2>Count people, then divide · 10 min</h2>
      <p>Use the <a href="/learn/density">density calculator</a> to copy the populations and land areas of Japan and the Philippines. Divide each population by its land area. Round to the nearest person per km².</p>
      <p>Which place has more people? Which has the higher density? Choose a second pair where both answers are the same.</p>
      <details className={s.note}><summary>Teacher notes</summary>
        <p>Japan has more people but fewer per km² of land (341 versus 385). India and Canada give the same winner on both measures. Ask what a national average leaves out about city life.</p>
      </details>
    </section>
    <p>Finish with a <a href="/learn/quiz">five-question quiz</a> and have students explain one surprising result.</p>
  </>
}
