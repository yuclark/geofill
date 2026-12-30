'use client'

import {useState} from 'react'
import {Search} from 'lucide-react'
import {search} from '../../lib/selection'
import {profilePath} from '../../lib/learn'
import s from '../../app/learn/learn.module.css'

export default function Directory() {
  const [query, setQuery] = useState('')
  const results = search(query)
  return <section id="countries" className={s.directory}>
    <h2>Country profiles</h2>
    <label className={s.search}>
      <Search size={20} aria-hidden="true"/>
      <input type="search" value={query} onChange={e => setQuery(e.target.value)}
        aria-label="Find a country or territory" placeholder="Country, territory or code"/>
    </label>
    <p role="status">{results.length ? `${results.length} profiles` : 'No matches. Try a name or two-letter code.'}</p>
    <div className={s.index}>
      {results.map(({id,name}) => <a key={id} href={profilePath(id)}>{name}</a>)}
    </div>
  </section>
}
