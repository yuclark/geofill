import Quiz from '../../../components/learn/Quiz'
import Sources from '../../../components/learn/Sources'
import {lessons, lessonMetadata} from '../../../lib/learn'

export const metadata = lessonMetadata('quiz')

export default function Quizzes() {
  return <>
    <h1>{lessons.quiz[0]}</h1>
    <p>Pick a five-question round and make your prediction. Each answer reveals the figures for both places. Switching rounds resets your score.</p>
    <Quiz/>
    <section>
      <h2>Practice between rounds</h2>
      <p>Review the <a href="/learn/rankings">area rankings</a> or <a href="/learn/density">compare population densities</a> before you play again.</p>
    </section>
    <Sources/>
  </>
}
