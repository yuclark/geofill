import {useEffect,useState} from 'react'
import {Bookmark,BookOpen,ArrowRightLeft,Check,CircleHelp,Clapperboard,History,Moon,Volume2,Download} from 'lucide-react'
import {keyFor,remember,validPair} from '../lib/comparison'
import {percent} from '../lib/engine'
import {byId} from '../lib/areas'
import {Flag} from './Pour'

function readList(key){
  try{
    const list=JSON.parse(localStorage.getItem(key))
    if(Array.isArray(list))return list.filter(validPair)
  }catch{}
  return []
}

export function useLibrary(pair,ready){
  const [recent,setRecent]=useState([])
  const [saved,setSaved]=useState([])
  const [index,setIndex]=useState(0)
  const [loaded,setLoaded]=useState(false)
  useEffect(()=>{
    setRecent(readList('geofill:recent'))
    setSaved(readList('geofill:saved'))
    setLoaded(true)
  },[])
  useEffect(()=>{
    if(!loaded||!ready||!validPair(pair))return
    if(recent[index]&&keyFor(recent[index])===keyFor(pair))return
    setRecent(list=>remember(list,pair))
    setIndex(0)
  },[loaded,pair,ready])
  useEffect(()=>{
    if(loaded)try{localStorage.setItem('geofill:recent',JSON.stringify(recent))}catch{}
  },[recent,loaded])
  useEffect(()=>{
    if(loaded)try{localStorage.setItem('geofill:saved',JSON.stringify(saved))}catch{}
  },[saved,loaded])
  const favorite=saved.some(p=>keyFor(p)===keyFor(pair))
  function toggle(p){
    setSaved(list=>list.some(item=>keyFor(item)===keyFor(p))?
      list.filter(item=>keyFor(item)!==keyFor(p)):[p,...list])
  }
  return {recent,saved,favorite,toggle,index,setIndex}
}

export function Library({library,choose}){
  const [bookmarks,setBookmarks]=useState(false)
  const {recent,saved,toggle}=library
  const list=bookmarks?saved:recent
  return <>
    <div className="library-tabs">
      <button aria-pressed={!bookmarks} onClick={()=>setBookmarks(false)}><History/>Recent</button>
      <button aria-pressed={bookmarks} onClick={()=>setBookmarks(true)}><Bookmark/>Saved</button>
    </div>
    {!list.length&&<p>{bookmarks?'Tap the bookmark beside a comparison to save it here.':'Your comparisons will appear here.'}</p>}
    {list.map(p=>{
      const marked=saved.some(item=>keyFor(item)===keyFor(p))
      return <div className="library-row" key={keyFor(p)}>
        <button onClick={()=>choose(p)}>
          <Flag id={p.ids[0]}/>
          <span>{p.ids.map(id=>byId[id].name).join(' + ')} → {byId[p.target].name}
            <small>{p.metric==='population'?'Population':p.metric==='land'?'Land area':'Total area'}</small>
          </span>
        </button>
        <button className="mark" aria-label={marked?'Remove bookmark':'Save comparison'} aria-pressed={marked} onClick={()=>toggle(p)}><Bookmark/></button>
      </div>
    })}
    <p>History and bookmarks are stored on this device.</p>
  </>
}

export function Settings({prefs,change,cinema,hasPair,show,install,offline}){
  return <div className="explorer-settings">
    <label>Area units
      <select value={prefs.unit} onChange={e=>change('unit',e.target.value)}>
        <option value="km">Square kilometres</option><option value="mi">Square miles</option>
        <option value="pitch">Football pitches</option>
      </select>
    </label>
    {prefs.unit==='pitch'&&<small>One football pitch measures 105 m × 68 m.</small>}
    <button aria-label="Dark mode" aria-pressed={prefs.dark} onClick={()=>change('dark',!prefs.dark)}><Moon/>Dark mode {prefs.dark&&<Check/>}</button>
    <button aria-label="Pour sounds" aria-pressed={prefs.sound} onClick={()=>change('sound',!prefs.sound)}><Volume2/>Pour sounds {prefs.sound&&<Check/>}</button>
    <button disabled={!hasPair} onClick={cinema}><Clapperboard/>Cinematic replay</button>
    {!offline&&<a href="/compare"><ArrowRightLeft/>Popular comparisons</a>}
    {!offline&&<a href="/learn"><BookOpen/>Explore geography</a>}
    <button onClick={()=>show('help')}><CircleHelp/>How GeoFill works</button>
    {install&&<button onClick={install}><Download/>Install GeoFill</button>}
    {!offline&&!install&&<p>To install on supported phones, choose Add to Home Screen in your browser’s menu.</p>}
  </div>
}

export function Mix({result,remove}){
  return <div className="mix">
    <div className="mix-bar" aria-hidden="true">
      {result.parts.map(p=><i key={p.id} style={{background:p.color,flexGrow:p.value}}/>)}
    </div>
    <div className="panel-chips">
      {result.parts.map(p=><button key={p.id} title={'Remove '+byId[p.id].name} onClick={()=>remove(p.id)}>
        <i style={{background:p.color}}/>{byId[p.id].name} {percent(p.value/(result.target||result.source))} ×
      </button>)}
    </div>
    <small>{result.target?'Share of the destination':'Share of the mix'}</small>
  </div>
}

export function Suggestions({options,choose}){
  if(!options.length)return null
  return <div className="next-pours">
    {options.map(({pair,ratio,add})=><button key={keyFor(pair)} onClick={()=>choose(pair)}>
      <Flag id={add||pair.target}/>
      <span>{add?'Add ':'Compare with '}{byId[add||pair.target].name}</span>
      <b>{ratio!==1&&percent(ratio)==='100%'?'≈100%':percent(ratio)}</b>
    </button>)}
  </div>
}
