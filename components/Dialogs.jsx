import {useEffect,useRef,useState} from 'react'
import {Check,Plus,X,Search,Waves,Target,ArrowRight,ArrowLeft,CalendarDays,Compass,Scale,Blocks} from 'lucide-react'
import {Library,Settings} from './Explorer'
import {dailyPair} from '../lib/comparison'
import {byId,countries} from '../lib/areas'
import {compare,number,percent} from '../lib/engine'
import {pick,sample,search} from '../lib/selection'
import {Flag} from './Pour'
import Share from './Share'
import HigherLower from './HigherLower'
import Solver from './Solver'

const names={settings:'Explorer settings',library:'Your comparisons',daily:'Daily fill',from:'Pour from',to:'Fill into',add:'Combine countries',games:'Challenges',guess:'Guess the fill',match:'Fill to 100%',share:'Share comparison',help:'How GeoFill works','higher-lower':'Higher or lower',solver:'Fill it for me'}

function Lookup({pool,select,chosen=[],result}){
  const [query,setQuery]=useState('')
  const input=useRef(null)
  const options=search(query,pool)
  function choose(id){
    select(id);setQuery('');input.current?.focus()
  }
  return <>
    <label className="find"><Search/><input autoFocus type="search" value={query} ref={input} placeholder="Search countries or codes" aria-label="Search countries"
      onChange={e=>setQuery(e.target.value)} onKeyDown={e=>{
        if(e.key==='Enter'&&options.length){e.preventDefault();choose(options[0].id)}
      }}/></label>
    <div className="options" key={query}>
      {options.map(c=><button key={c.id} onClick={()=>choose(c.id)}>
        <Flag id={c.id}/><span>{c.name}</span>
        {result&&<small>{result.format(result.valueFor(c.id))}</small>}
        {chosen.includes(c.id)?<Check/>:<Plus/>}
      </button>)}
      {!options.length&&<p>No matching countries.</p>}
    </div>
  </>
}

function Chips({ids,remove}){
  return <div className="chips">{ids.map(id=><button key={id} onClick={()=>remove(id)}>{byId[id].name}<X size={13}/></button>)}</div>
}
function Countries({dialog,pair,show,close,refresh,result}){
  const [ids,set]=useState(pair.ids)
  const adding=dialog==='add'
  function toggle(id){
    if(!adding){refresh(pick(pair,dialog,id));close();return}
    set(ids.includes(id)?ids.filter(i=>i!==id):[...ids,id])
  }
  return <>
    {adding&&pair.target&&byId[pair.target]&&<button type="button" className="solver-shortcut" onClick={()=>show('solver')}>
      <Blocks size={15}/><span>Fill {byId[pair.target].name} automatically</span><ArrowRight size={15}/>
    </button>}
    {adding&&<Chips ids={ids} remove={toggle}/>}
    <Lookup pool={countries.filter(c=>result.valueFor(c.id)>0&&(dialog==='to'?!pair.ids.includes(c.id):c.id!==pair.target))}
      result={result} select={toggle} chosen={adding?ids:[]}/>
    {adding&&<button className="primary wide" disabled={!ids.length} onClick={()=>{refresh({...pair,ids});close()}}>
      Compare {ids.length} {ids.length===1?'country':'countries'} <ArrowRight/></button>}
  </>
}

function startRound(metric,guess){
  const target=sample(countries.filter(c=>c[metric]>120000&&c[metric]<3500000))
  const pool=countries.filter(c=>c[metric]<target[metric])
  const ids=guess?[sample(pool.filter(c=>c[metric]>target[metric]*.07)).id]:[]
  return {target,pool,ids}
}
function Challenge({dialog,pair,close,refresh}){
  const daily=dialog==='daily',guess=dialog!=='match'
  const [date]=useState(()=>new Date().toISOString().slice(0,10))
  const metric=daily||pair.metric==='population'?'total':pair.metric
  const [message,setMessage]=useState('')
  const key='geofill:daily:'+date
  const [round,set]=useState(()=>{
    if(!daily)return startRound(metric,guess)
    const {ids,target}=dailyPair(date)
    return {ids,target:byId[target]}
  })
  const {target,pool,ids}=round
  const [estimate,setEstimate]=useState(50)
  const [reveal,show]=useState(false)
  useEffect(()=>{
    if(!daily)return
    try{
      const value=localStorage.getItem(key)
      if(value!==null&&Number(value)>=0&&Number(value)<=100){setEstimate(Number(value));show(true)}
    }catch{}
  },[daily,key])
  const actual=compare(ids,target.id,metric).ratio
  const error=Math.abs(actual*100-(guess?estimate:100))
  const score=Math.max(0,100-Math.round(error))
  function revealResult(){
    if(daily)try{localStorage.setItem(key,String(estimate))}catch{}
    show(true)
  }
  async function shareDaily(){
    const text='GeoFill daily · '+date+' · '+score+'/100 points. Can you beat me?'
    const url=location.protocol==='file:'?'':location.origin+'/?daily=1'
    try{
      if(navigator.share){await navigator.share({text,...(url?{url}:{})});return}
      await navigator.clipboard.writeText(text+' '+url)
      setMessage('Score copied')
    }catch(e){if(e.name!=='AbortError')setMessage(text+' '+url)}
  }
  const toggle=id=>set({...round,ids:ids.includes(id)?ids.filter(i=>i!==id):[...ids,id]})
  return <>
    {daily&&<p>{date} · One guess per day. A new pair arrives at midnight UTC.</p>}
    <p>{guess?'What percentage of '+target.name+' would '+byId[ids[0]].name+' fill?':
      'Choose at least two countries to get as close as you can to the area of '+target.name+'.'} Use {metric} area.</p>
    <div className="round">{guess&&<><Flag id={ids[0]}/>{byId[ids[0]].name}<ArrowRight/></>}<Flag id={target.id}/>{target.name}</div>
    {reveal?<div className="score">
      <strong>{score}<small> / 100 pts</small></strong>
      <p>{guess?'Your guess was '+estimate+'%. ':''}The actual fill is <b>{percent(actual)}</b>. You were {number(error)} percentage points away.</p>
      <button className="primary wide" onClick={()=>{refresh({ids,target:target.id,metric});close()}}>See it pour <Waves/></button>
      {daily?<><button className="secondary wide" onClick={shareDaily}>Share score without the answer</button><p role="status">{message}</p></>:
      <button className="secondary wide" onClick={()=>{set(startRound(metric,guess));setEstimate(50);show(false)}}>Play again</button>}
    </div>:<>
      {guess?<div className="score"><strong>{estimate}%</strong><input aria-label="Your guess" type="range" min="0" max="100" value={estimate} style={{'--p':estimate+'%'}} onChange={e=>setEstimate(Number(e.target.value))}/></div>:
        <><Chips ids={ids} remove={toggle}/><Lookup pool={pool} chosen={ids} select={toggle}/></>}
      <button className="primary wide" disabled={!guess&&ids.length<2} onClick={revealResult}>Reveal result <ArrowRight/></button>
    </>}
  </>
}

function Guide({startTour}){
  return <>
    <p>Pick a country to pour from and one to fill. Choose Population to pour dots representing people. Dot positions are illustrative and do not show where people live. Switch area units in Explorer settings. Total area includes inland water. Land area excludes it.</p>
    <p>Click any country on the map, or search by selecting a country name in the panel. Drag to move, pinch or scroll to zoom. Use <b>Combine</b> to mix countries.</p>
    <p>On the map, the target stays full when it overflows. Open <b>Compare</b> to see every exact copy—up to over a thousand at a glance, or smoothly scrollable for massive ratios like Russia into Vatican City. Close-ups are sized individually, with distant small islands sometimes omitted.</p>
    <p>Country boundaries and relief by <a href="https://naturalearthdata.com" rel="noreferrer" target="_blank">Natural Earth</a>. Areas adapted from <a href="https://en.wikipedia.org/wiki/List_of_countries_and_dependencies_by_area" rel="noreferrer" target="_blank">Wikipedia contributors</a> (CC BY-SA 4.0), the World Bank and the World Factbook. Flags by Flagpedia. Boundaries and area estimates vary by source.</p>
    <p>Choose True size beside search to move and rotate the first outline over the destination. Map styles includes terrain, minimal, and <a href="https://science.nasa.gov/earth/earth-observatory/blue-marble-next-generation/base-map/" target="_blank" rel="noreferrer">NASA Blue Marble imagery</a> from July 2004.</p>
    <p>Population uses midyear 2023 estimates from UN World Population Prospects, Statistics Åland and the Australian Bureau of Statistics. Some territories overlap national totals. Six places lack comparable estimates.</p>
    <p>Swipe across a result to revisit comparisons. Drag the handle up to see suggestions or down to collapse the panel. Combine countries within one percentage point of a perfect fill for a celebration.</p>
    {startTour&&<button className="secondary wide" onClick={startTour}><Compass size={16}/>Replay quick tour</button>}
  </>
}

export default function Dialogs(props){
  const {dialog,show,close}=props
  const ref=useRef(null)
  const challenge=['guess','match','daily'].includes(dialog)
  const game=['guess','match','daily','higher-lower'].includes(dialog)
  const wide=dialog==='higher-lower'||dialog==='solver'
  useEffect(()=>{
    const el=ref.current
    el.showModal()
    el.querySelector('input[type=search]')?.focus()
    return ()=>el.close()
  },[dialog])
  return <dialog ref={ref} className={wide?'dialog-wide':undefined} aria-labelledby="title" onCancel={close} onClick={e=>{
    if(e.target===e.currentTarget){
      const r=ref.current.getBoundingClientRect()
      if(e.clientX<r.left||e.clientX>r.right||e.clientY<r.top||e.clientY>r.bottom)close()
    }
  }}>
    <div className="dialog-head">
      {game&&<button title="Back" onClick={()=>show('games')}><ArrowLeft/></button>}
      <h2 id="title">{names[dialog]}</h2>
      <button aria-label="Close" onClick={close}><X/></button>
    </div>
    {['from','to','add'].includes(dialog)&&<Countries {...props}/>}
    {dialog==='settings'&&<Settings {...props}/>}
    {dialog==='library'&&<Library library={props.library} choose={p=>{props.refresh(p);close()}}/>}
    {dialog==='help'&&<Guide startTour={props.startTour}/>}
    {dialog==='share'&&<Share {...props}/>}
    {dialog==='games'&&<>
      <button className="game" onClick={()=>show('daily')}><CalendarDays/><span>Daily fill<small>One guess, a new pair each day. Share your score.</small></span><ArrowRight/></button>
      <button className="game" onClick={()=>show('higher-lower')}><Scale/><span>Higher or lower<small>Pick which country holds more and watch it pour. Chase a streak.</small></span><ArrowRight/></button>
      <button className="game" onClick={()=>show('guess')}><Waves/><span>Guess the fill<small>Predict the percentage before the pour.</small></span><ArrowRight/></button>
      <button className="game" onClick={()=>show('match')}><Target/><span>Fill to 100%<small>Mix countries to match a target area.</small></span><ArrowRight/></button>
      <button className="game" onClick={()=>show('solver')}><Blocks/><span>Fill it for me<small>Find countries whose combined area or population matches your target.</small></span><ArrowRight/></button>
    </>}
    {challenge&&<Challenge {...props}/>}
    {dialog==='higher-lower'&&<HigherLower
      atlas={props.atlas}
      population={props.population}
      initialMetric={props.pair.metric}
      unit={props.prefs?.unit||'km'}
      reduced={props.reduced}
      onRequestPopulation={props.onRequestPopulation}
      onExplore={next=>{props.refresh(next);close()}}
    />}
    {dialog==='solver'&&<Solver
      target={props.pair.target}
      metric={props.pair.metric}
      population={props.population}
      unit={props.prefs?.unit||'km'}
      onApply={next=>{props.refresh(next);close()}}
      onClose={close}
    />}
  </dialog>
}
