'use client'

import {useState} from 'react'
import {byId} from '../../lib/areas'
import {area, ratioText} from '../../lib/engine'
import {density, year} from '../../lib/learn'
import s from '../../app/learn/learn.module.css'

const rounds = [
  {label: 'Country size', question: 'Which has the larger total area?',
    pairs: [['GL','BR'], ['IT','PH'], ['CA','CN'], ['AU','IN'], ['TH','MM']]},
  {label: 'Population density', question: `Which had more people per km² of land in ${year}?`,
    pairs: [['PH','JP'], ['CA','IN'], ['BR','BD'], ['SG','ID'], ['MN','AU']]}
]

export default function Quiz() {
  const [topic, setTopic] = useState(0)
  const [index, setIndex] = useState(0)
  const [score, setScore] = useState(0)
  const [answer, setAnswer] = useState(null)
  const {question, pairs} = rounds[topic]
  const pair = pairs[index]
  const metric = id => topic === 0 ? byId[id].total : density(id)
  const correct = pair && (metric(pair[0]) > metric(pair[1]) ? pair[0] : pair[1])
  function reset(next) {
    setTopic(next)
    setIndex(0)
    setAnswer(null)
    setScore(0)
  }
  return <div className={s.tool}>
    <div className={s.switch}>
      {rounds.map(({label}, i) => <button key={label} aria-pressed={topic === i}
        onClick={() => {if (topic !== i) reset(i)}}>{label}</button>)}
    </div>
    <div aria-live="polite">
      {pair ? <>
        <p>Question {index + 1} of {pairs.length} · {score} correct</p>
        <h2>{question}</h2>
        <div className={s.answers}>
          {pair.map(id => <button key={id} disabled={!!answer} onClick={() => {
            setAnswer(id)
            if (correct === id) setScore(score + 1)
          }}>{byId[id].name}</button>)}
        </div>
        {answer && <>
          <p><strong>{answer === correct ? 'Correct!' : 'The answer is ' + byId[correct].name + '.'}</strong> {pair.map(id =>
            byId[id].name + ' · ' + (topic === 0 ? area(metric(id)) : ratioText(metric(id)) + ' people/km²')).join(' vs ')}.</p>
          <button className={s.action} onClick={() => {setAnswer(null); setIndex(index + 1)}}>
            {index === pairs.length - 1 ? 'See result' : 'Next question'}
          </button>
        </>}
      </> : <>
        <h2>You got {score} of {pairs.length} right.</h2>
        <button className={s.action} onClick={() => reset(topic)}>Play again</button>
      </>}
    </div>
  </div>
}
