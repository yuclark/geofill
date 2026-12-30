import Link from 'next/link'
import {ArrowRight, ChartNoAxesColumn, Users, Globe, MapPinned, CircleHelp, GraduationCap} from 'lucide-react'
import Directory from '../../components/learn/Directory'
import Outlines from '../../components/learn/Outlines'
import {metadataFor, pourPath, lessons} from '../../lib/learn'
import s from './learn.module.css'

export const metadata = metadataFor('/learn', 'Learn geography with interactive maps and country profiles',
  'Compare country sizes, explore population density and see why Greenland looks so big. Try geography quizzes and classroom activities with real map data.')

const links = [
  ['rankings', ChartNoAxesColumn, 'Largest and smallest countries'],
  ['density', Users, 'Population density'],
  ['greenland', Globe, lessons.greenland[0]],
  ['regions/southeast-asia', MapPinned, 'The Philippines and Southeast Asia', 'Compare sizes across six regions, starting with the 11 countries of Southeast Asia.'],
  ['quiz', CircleHelp, lessons.quiz[0]],
  ['classroom', GraduationCap, lessons.classroom[0]]
]

export default function Learn() {
  return <>
    <div className={s.hero}>
      <div>
        <h1>Which is bigger, Italy or the Philippines?</h1>
        <p>One looks like a boot. The other spreads across thousands of islands. Draw them at the same scale and their areas differ by less than 1%.</p>
        <a className={s.action} href={pourPath('PH','IT')}>Pour the Philippines into Italy <ArrowRight aria-hidden="true"/></a>
      </div>
      <Outlines ids={['PH','IT']}/>
    </div>
    <section>
      <h2>Explore geography</h2>
      <div className={s.lessons}>
        {links.map(([path, Icon, title, detail]) => <Link key={path} href={'/learn/' + path}>
          <Icon aria-hidden="true"/>
          <span><strong>{title}</strong><small>{detail || lessons[path][1]}</small></span>
        </Link>)}
      </div>
    </section>
    <Directory/>
  </>
}
