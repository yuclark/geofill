'use client'

import {useCallback,useEffect,useLayoutEffect,useMemo,useRef,useState} from 'react'
import {Map as MapIcon, Shapes,Trophy,Share2,CircleHelp,ChevronDown,Plus,Shuffle,ArrowDownUp,RotateCcw,Pause,Play,Minimize2,Expand,Layers,ArrowRightLeft,X,PanelLeftOpen,Eraser} from 'lucide-react'
import {byId} from '../lib/areas'
import {compare,area,percent,ratioText} from '../lib/engine'
import {loadAtlas} from '../lib/liquid'
import {initial,decodePair,pick,randomPair} from '../lib/selection'
import Atlas from './Atlas'
import Pour,{Flag,Vessel} from './Pour'
import Dialogs from './Dialogs'
import Onboarding from './Onboarding'

const TOUR_KEY='geofill:onboarded'

export default function GeoFill({bundledAtlas,logo='/icon.svg',reliefUrl='/relief.webp',initialPair}={}){
  const fallback=initialPair||initial
  const [pair,setPair]=useState(fallback)
  const {ids,target,metric}=pair
  const [mode,setMode]=useState('map')
  const [dialog,show]=useState(null)
  const [atlas,setAtlas]=useState(null)
  const [failed,setFailed]=useState(false)
  const [mini,setMini]=useState(false)
  const [panelOpen,setPanelOpen]=useState(true)
  const [tour,setTour]=useState(false)
  const [reduced,setReduced]=useState(false)
  const [speed,setSpeed]=useState(1)
  const [playing,setPlaying]=useState(false)
  const [progress,setProgress]=useState(1)
  const [indicator,setIndicator]=useState({x:0,w:0,ready:false,animate:false})
  const current=useRef(1)
  const navRef=useRef(null)
  const tabRefs=useRef({})
  const result=useMemo(()=>compare(ids,target,metric),[pair])
  const activeTab=['games','guess','match'].includes(dialog)?'games':mode

  function scrub(fraction){
    current.current=fraction
    setProgress(fraction)
  }
  function refresh(next){
    setPair(next)
    const ready=next.ids.length>0&&Boolean(next.target)
    if(ready&&!reduced&&atlas){scrub(0);setPlaying(true)}
    else {scrub(ready?1:0);setPlaying(false)}
  }
  const closeTour=useCallback(()=>{
    setTour(false)
    try{localStorage.setItem(TOUR_KEY,'1')}catch{}
  },[])
  const startTour=useCallback(()=>{
    show(null)
    setMode('map')
    setPanelOpen(true)
    setMini(false)
    setTour(true)
  },[])

  useEffect(()=>{
    const query=matchMedia('(prefers-reduced-motion: reduce)')
    const motion=()=>setReduced(query.matches)
    motion();query.addEventListener('change',motion)
    let active=true
    if(window.location.search)setPair(decodePair(window.location.search))
    loadAtlas(bundledAtlas).then(data=>{
      if(!active)return
      setAtlas(data)
      if(!query.matches){scrub(0);setPlaying(true)}
      try{if(!localStorage.getItem(TOUR_KEY))setTour(true)}catch{}
    }).catch(()=>setFailed(true))
    return ()=>{active=false;query.removeEventListener('change',motion)}
  },[bundledAtlas])

  useLayoutEffect(()=>{
    const nav=navRef.current
    if(!nav)return
    let frame=0
    const measure=animate=>{
      const btn=tabRefs.current[activeTab]
      if(!btn)return
      setIndicator(prev=>({
        x:btn.offsetLeft,
        w:btn.offsetWidth,
        ready:true,
        animate:animate&&prev.ready
      }))
    }
    measure(true)
    const ro=new ResizeObserver(()=>{
      cancelAnimationFrame(frame)
      frame=requestAnimationFrame(()=>measure(false))
    })
    ro.observe(nav)
    return ()=>{ro.disconnect();cancelAnimationFrame(frame)}
  },[activeTab])

  useEffect(()=>{
    if(!playing||dialog||tour)return
    let last=performance.now(),frame
    function tick(t){
      const duration=2400+Math.min(result.full,7)*340
      const p=Math.min(1,current.current+Math.max(0,Math.min(80,t-last))*speed/duration)
      last=t;scrub(p)
      if(p===1)setPlaying(false)
      else frame=requestAnimationFrame(tick)
    }
    frame=requestAnimationFrame(tick)
    return ()=>cancelAnimationFrame(frame)
  },[playing,dialog,tour,speed,result])

  const choose=(kind,id)=>refresh(pick(pair,kind,id))
  const hasSource=ids.length>0
  const hasTarget=Boolean(target&&byId[target])
  const hasPair=hasSource&&hasTarget
  const isEmpty=!hasSource&&!hasTarget
  const sourceName=hasSource?(ids.length===1?byId[ids[0]].name:ids.length+' countries'):'Select country'
  const destName=hasTarget?byId[target].name:'Select country'
  const reset=()=>{setMode('map');setPanelOpen(true);setMini(false);refresh(initial)}
  const clearSelection=()=>choose('clear')
  const playback=()=>{
    if(!hasPair)return
    if(progress>=1)scrub(0)
    setPlaying(!playing)
  }
  function slot(from){
    const id=from?ids[0]:target
    const title=from?sourceName:destName
    const filled=from?hasSource:hasTarget
    return <div className={'slot '+(from?'src':'dest')}>
      <div className="slot-head"><span>{from?'Pour from':'Fill into'}</span>
        {from&&<button className="add" aria-label="Combine countries" onClick={()=>show('add')} title="Combine countries"><Plus size={15}/>{ids.length>1?'Edit':'Combine'}</button>}
      </div>
      <button className={'picker'+(filled?'':' empty')} onClick={()=>show(from?'from':'to')} aria-label={(from?'Source country, ':'Destination country, ')+title}>
        {filled?<Flag id={id}/>:<span className="flag flag-empty" aria-hidden="true">+</span>}
        <span><b>{title}</b><small>{filled?area(from?result.source:result.target):(from?'Choose a country to pour':'Choose a country to fill')}</small></span><ChevronDown size={17}/>
      </button>
      {from&&ids.length>1&&<div className="panel-chips">
        {ids.map(cid=><button key={cid} title={'Remove '+byId[cid].name} onClick={()=>choose('remove',cid)}>
          {byId[cid].name}<X size={12}/>
        </button>)}
      </div>}
    </div>
  }
  const action=playing?'Pause':progress>=1?'Replay fill':'Play fill'
  const amount=progress*result.ratio
  const multiple=result.ratio>1
  // The compact panel only has room for the currently filling vessel.
  const partial=amount>0 && amount%1===0 ? 1 : amount%1
  const cardResult=multiple?{...result,ratio:1,full:1,fraction:0}:result
  const formatted=multiple?ratioText(amount)+'×':percent(amount)
  return <main className={mode}>
    <header>
      <button className="logo" onClick={reset} aria-label="GeoFill home"><img src={logo} alt=""/>Geo<span>Fill</span></button>
      <nav ref={navRef} aria-label="Explore">
        <button ref={el=>{tabRefs.current.map=el}} aria-pressed={activeTab==='map'} onClick={()=>{show(null);setMode('map')}}><MapIcon/>Map</button>
        <button ref={el=>{tabRefs.current.compare=el}} aria-pressed={activeTab==='compare'} onClick={()=>{show(null);setMode('compare');setMini(false)}}><Shapes/>Compare</button>
        <button ref={el=>{tabRefs.current.games=el}} aria-pressed={activeTab==='games'} onClick={()=>show('games')}><Trophy/>Challenges</button>
        <span className={'nav-indicator'+(indicator.ready?' ready':'')+(indicator.animate?' animate':'')} aria-hidden="true"
          style={{'--ind-x':indicator.x+'px','--ind-w':indicator.w+'px'}}/>
      </nav>
      <div className="top-actions">
        <button title="How it works" onClick={()=>show('help')}><CircleHelp/></button>
        <button className="share" disabled={!atlas||!hasPair} onClick={()=>show('share')}><Share2/>Share</button>
      </div>
    </header>
    <div className={'stage'+(panelOpen?(mini?' panel-mini':''):' panel-closed')}>
      {atlas?<div className="stage-view" key={mode}>{mode==='map'?
        <Atlas {...{...pair,result,atlas,reliefUrl,reduced,progress,onPick:choose,viewKey:mini,panelOpen}}/>:
        <Pour {...{...pair,result,reduced,progress}}/>}</div>:
        <div className="loading">{failed?<button onClick={()=>location.reload()}>Retry loading the atlas</button>:'Loading the atlas…'}</div>}
      <section className={'panel paper'+(mini?' mini':'')+(panelOpen?'':' is-hidden')} aria-label="Country comparison" aria-hidden={!panelOpen}>
        <button className="sheet-handle" type="button" aria-label={mini?'Expand controls':'Minimize controls'} onClick={()=>setMini(!mini)}><span/></button>
        <div className="panel-head">
          <label><Layers size={16}/><select value={metric} aria-label="Area measurement" onChange={e=>refresh({...pair,metric:e.target.value})}>
            <option value="total">Total area</option><option value="land">Land area</option>
          </select><ChevronDown size={14}/></label>
          <div className="panel-controls">
            {!mini&&<button className="panel-clear" disabled={isEmpty} title="Clear selected countries" aria-label="Clear selected countries" onClick={clearSelection}><Eraser size={14}/>Clear</button>}
            <button title={mini?'Expand controls':'Minimize controls'} aria-label={mini?'Expand controls':'Minimize controls'} onClick={()=>setMini(!mini)}>{mini?<Expand/>:<Minimize2/>}</button>
            <button title="Hide panel" aria-label="Hide panel" onClick={()=>setPanelOpen(false)}><X/></button>
          </div>
        </div>
        {mini?<button className="summary" onClick={()=>setMini(false)}>{hasPair?<><Flag id={ids[0]}/><ArrowRightLeft/><Flag id={target}/><b>{percent(amount)}</b></>:<span>Pick countries to compare</span>}</button>:<>
          <div className="choices">
            {slot(true)}
            <div className="separator"><button disabled={isEmpty} title={ids.length>1?'Swap the first source and destination':'Swap countries'} onClick={()=>choose('swap')}><ArrowDownUp/></button></div>
            {slot(false)}
          </div>
          {hasPair?<>
            <div className="readout">
              <div><strong className={formatted.length>8?'long':''}>{formatted}</strong>
                <p>{multiple?'the area of ':'of '}<b>{destName}</b>{multiple?'':' filled'}</p></div>
              {atlas&&<Vessel ids={[target]} result={cardResult} progress={multiple?partial:progress} reduced={reduced}/>}
            </div>
            {multiple&&<button className="overflow-link" onClick={()=>setMode('compare')}>
              {Math.floor(amount).toLocaleString('en-US')} full + {percent(amount%1)} extra {mode==='map'&&<span>See copies →</span>}
            </button>}
            <div className="track">
              <input type="range" aria-label="Pour progress" min="0" max="1000" value={Math.round(progress*1000)}
                style={{'--p':progress*100+'%'}} onChange={e=>{setPlaying(false);scrub(Number(e.target.value)/1000)}}/>
              <div><span>{area(progress*result.source)} poured</span><button title="Playback speed" onClick={()=>setSpeed(speed===1?1.5:speed===1.5?2:speed===2 ? .5 : 1)}>{speed}×</button></div>
            </div>
          </>:<div className="readout-empty">
            <b>Selection cleared</b>
            <p>Pick a country above, click anywhere on the map, or try a random pair.</p>
          </div>}
          <div className="actions">
            <button className="primary" disabled={!atlas||!hasPair} onClick={playback}>{playing?<Pause/>:progress===1?<RotateCcw/>:<Play/>}{action}</button>
            <button title="Random comparison" onClick={()=>refresh(randomPair(metric))}><Shuffle/>Random</button>
          </div>
        </>}
      </section>
      <button className={'panel-reopen paper'+(panelOpen?'':' visible')} aria-hidden={panelOpen} tabIndex={panelOpen?-1:0}
        title="Show comparison panel" aria-label="Show comparison panel" onClick={()=>setPanelOpen(true)}>
        {hasPair?<><Flag id={ids[0]}/><ArrowRightLeft size={14}/><Flag id={target}/><strong>{formatted}</strong></>:<span>Compare</span>}<PanelLeftOpen size={16}/>
      </button>
      {mode==='map'&&<div className="credit-bar">
        <a className="credit" href="/compare">Popular comparisons</a>
        <button className="credit" onClick={()=>show('help')}>Natural Earth · Map info</button>
      </div>}
    </div>
    {dialog&&<Dialogs {...{dialog,show,pair,result,refresh,startTour}} close={()=>show(null)}/>}
    {tour&&<Onboarding onClose={closeTour}/>}
  </main>
}
