'use client'

import {useCallback,useEffect,useLayoutEffect,useMemo,useRef,useState} from 'react'
import {Map as MapIcon, Shapes,LayoutGrid,GitBranch,Crown,Trophy,Share2,Settings2,History,Bookmark,BookOpen,ChevronDown,Plus,Shuffle,ArrowDownUp,RotateCcw,Pause,Play,Minimize2,Expand,Layers,ArrowRightLeft,X,PanelLeftOpen,Eraser,Blocks} from 'lucide-react'
import {byId} from '../lib/areas'
import {percent,ratioText} from '../lib/engine'
import {loadAtlas} from '../lib/liquid'
import {initial,decodePair,pick} from '../lib/selection'
import {makeComparison,suggestions,surprise} from '../lib/comparison'
import {populationAtYear} from '../lib/empires'
import {useLibrary,Mix,Suggestions} from './Explorer'
import useSheet from './useSheet'
import {usePlaybackEffects} from './usePlaybackEffects'
import useInstall from './useInstall'
import Atlas from './Atlas'
import Pour,{Flag,Vessel} from './Pour'
import PackView from './PackView'
import CascadeView from './CascadeView'
import EmpiresExplorer,{PopulationTimeBar} from './EraPanel'
import Dialogs from './Dialogs'
import Onboarding from './Onboarding'

const TOUR_KEY='geofill:onboarded'

export default function GeoFill({bundledAtlas,logo='/icon.svg',reliefUrl='/relief.webp',initialPair,embedded=false,bundledPopulation,bundledPopHistory,satelliteUrl}={}){
  const fallback=initialPair||initial
  const [pair,setPair]=useState(fallback)
  const {ids,target,metric}=pair
  const [mode,setMode]=useState(embedded?'compare':'map')
  const [dialog,show]=useState(null)
  const [atlas,setAtlas]=useState(null)
  const [failed,setFailed]=useState(false)
  const [step,setStep]=useState(1)
  const mini=step===0
  const setMini=value=>setStep(value?0:1)
  const [cinema,setCinema]=useState(false)
  const [prefs,setPrefs]=useState({unit:'km',dark:false,sound:false})
  const [population,setPopulation]=useState(bundledPopulation)
  const [popHistory,setPopHistory]=useState(bundledPopHistory||null)
  const [popYear,setPopYear]=useState(2023)
  const [wantPopulation,setWantPopulation]=useState(false)
  const [dataError,setDataError]=useState(false)
  const people=metric==='population'
  const [retry,setRetry]=useState(0)
  const fullScreen=cinema||embedded
  const showPanel=!fullScreen&&mode!=='empires'
  const install=useInstall(embedded||!!bundledAtlas)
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
  const activePopulation=useMemo(()=>{
    if(popHistory&&popYear!==2023)return populationAtYear(popHistory,popYear)
    return population
  },[population,popHistory,popYear])
  const result=useMemo(()=>makeComparison(pair,activePopulation,prefs.unit),[pair,activePopulation,prefs.unit])
  const options=useMemo(()=>suggestions(pair,result),[pair,result])
  const ready=!result.missing.length&&(!people||!!activePopulation)
  const library=useLibrary(pair,!!atlas&&ready&&!embedded)
  const fx=usePlaybackEffects({playing:ready&&playing&&!dialog&&!tour&&(mode==='map'||mode==='compare'),progress,result,reduced,sound:prefs.sound})
  function move(direction){
    const index=library.index-direction
    if(library.recent[index]){
      library.setIndex(index)
      refresh(library.recent[index])
    }else if(direction>0)refresh(surprise(pair,activePopulation))
  }
  const sheet=useSheet(panelOpen,step,setStep,move,!showPanel)
  function change(key,value){
    if(key==='sound'&&value)fx.enable()
    const next={...prefs,[key]:value}
    setPrefs(next)
    try{localStorage.setItem('geofill:prefs',JSON.stringify({unit:next.unit,dark:next.dark}))}catch{}
  }
  function replayCinema(){
    show(null)
    setCinema(true)
    scrub(0)
    setPlaying(true)
  }
  const activeTab=['games','guess','match','daily','higher-lower','solver'].includes(dialog)?'games':mode

  function scrub(fraction){
    current.current=fraction
    setProgress(fraction)
  }
  function refresh(next){
    setPair(next)
    const ready=next.ids.length>0&&Boolean(next.target)&&!makeComparison(next,activePopulation).missing.length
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
    const queryParams=new URLSearchParams(window.location.search)
    const daily=queryParams.get('daily')==='1'&&!embedded
    if(daily)show('daily')
    const openingPair=queryParams.has('from')&&queryParams.has('to')?decodePair(window.location.search):fallback
    setPair(openingPair)
    try{
      const p=JSON.parse(localStorage.getItem('geofill:prefs'))
      if(p&&!embedded)setPrefs({dark:!!p.dark,unit:['mi','pitch'].includes(p.unit)?p.unit:'km',sound:false})
    }catch{}
    loadAtlas(bundledAtlas).then(data=>{
      if(!active)return
      setAtlas(data)
      if(openingPair.ids.length&&openingPair.target&&!query.matches){scrub(0);setPlaying(true)}
      try{if(!embedded&&!daily&&!initialPair&&!queryParams.has('from')&&!localStorage.getItem(TOUR_KEY))setTour(true)}catch{}
    }).catch(()=>setFailed(true))
    return ()=>{active=false;query.removeEventListener('change',motion)}
  },[bundledAtlas])

  useEffect(()=>{
    if((!people&&!wantPopulation)||population)return
    const controller=new AbortController()
    setDataError(false)
    fetch('/population.json',{signal:controller.signal}).then(response=>{
      if(!response.ok)throw Error()
      return response.json()
    }).then(data=>{
      if(!data?.values||!data.year)throw Error()
      if(!controller.signal.aborted)setPopulation(data)
    }).catch(()=>{if(!controller.signal.aborted)setDataError(true)})
    return ()=>controller.abort()
  },[people,wantPopulation,population,retry])

  useEffect(()=>{
    if(!people||popHistory||embedded)return
    const controller=new AbortController()
    fetch('/population-history.json',{signal:controller.signal}).then(response=>{
      if(!response.ok)throw Error()
      return response.json()
    }).then(data=>{
      if(!data?.years||!data.series)throw Error()
      if(!controller.signal.aborted)setPopHistory(data)
    }).catch(()=>{})
    return ()=>controller.abort()
  },[people,popHistory,embedded])

  useEffect(()=>{
    if(people&&population&&ready&&atlas&&result.source&&result.target){
      scrub(reduced?1:0)
      setPlaying(!reduced)
    }
  },[population])

  useEffect(()=>{
    if(!cinema)return
    function escape(e){if(e.key==='Escape')setCinema(false)}
    window.addEventListener('keydown',escape)
    return ()=>window.removeEventListener('keydown',escape)
  },[cinema])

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
  },[activeTab,fullScreen])

  useEffect(()=>{
    if(!playing||dialog||tour||!ready)return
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
  },[playing,dialog,tour,speed,result,ready])

  const choose=(kind,id)=>refresh(pick(pair,kind,id))
  const hasSource=ids.length>0
  const hasTarget=Boolean(target&&byId[target])
  const hasPair=hasSource&&hasTarget&&ready
  const isEmpty=!hasSource&&!hasTarget
  const sourceName=hasSource?(ids.length===1?byId[ids[0]].name:ids.length+' countries'):'Select country'
  const destName=hasTarget?byId[target].name:'Select country'
  const openMap=()=>{setMode('map');setPanelOpen(true);setMini(false)}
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
    const value=from?result.source:result.target
    const measurement=ready?result.format(value):'—'
    return <div className={'slot '+(from?'src':'dest')}>
      <div className="slot-head"><span>{from?'Pour from':'Fill into'}</span>
        {from
          ?<button className="add" aria-label="Combine countries" onClick={()=>show('add')} title="Combine countries"><Plus size={15}/>{ids.length>1?'Edit':'Combine'}</button>
          :hasTarget&&<button className="add" aria-label="Fill destination automatically" onClick={()=>show('solver')} title="Auto-solve countries to match this destination"><Blocks size={14}/>Auto-fill</button>}
      </div>
      <button className={'picker'+(filled?'':' empty')} onClick={()=>show(from?'from':'to')} aria-label={(from?'Source country, ':'Destination country, ')+title}>
        {filled?<Flag id={id}/>:<span className="flag flag-empty" aria-hidden="true">+</span>}
        <span><b>{title}</b><small title={filled?measurement:undefined}>{filled?people&&ready?measurement.replace(/ (people|person)$/,''):measurement:(from?'Choose a country to pour':'Choose a country to fill')}</small></span><ChevronDown size={17}/>
      </button>

    </div>
  }
  const action=!hasPair?'Play fill':playing?'Pause':progress>=1?'Replay fill':'Play fill'
  const amount=progress*result.ratio
  const multiple=result.ratio>1
  // The compact panel only has room for the currently filling vessel.
  const partial=amount>0 && amount%1===0 ? 1 : amount%1
  const cardResult=multiple?{...result,copyIndex:Math.max(0,Math.ceil(amount)-1),originalRatio:result.ratio,overallProgress:progress,ratio:1,full:1,fraction:0}:result
  const formatted=multiple?ratioText(amount)+'×':percent(amount)
  return <main className={mode+(prefs.dark?' night':'')+(fullScreen?' cinema':'')+(embedded?' embedded':'')}>
    {!fullScreen&&<header>
      <button className="logo" onClick={openMap} aria-label="GeoFill home"><img src={logo} alt=""/>Geo<span>Fill</span></button>
      <nav ref={navRef} aria-label="Explore">
        <button ref={el=>{tabRefs.current.map=el}} aria-pressed={activeTab==='map'} onClick={()=>{show(null);setMode('map')}}><MapIcon/>Map</button>
        <button ref={el=>{tabRefs.current.compare=el}} aria-pressed={activeTab==='compare'} onClick={()=>{show(null);setMode('compare');setMini(false)}}><Shapes/>Compare</button>
        <button ref={el=>{tabRefs.current.pack=el}} aria-pressed={activeTab==='pack'} onClick={()=>{show(null);setMode('pack');setMini(false)}}><LayoutGrid/>Pack</button>
        <button ref={el=>{tabRefs.current.cascade=el}} aria-pressed={activeTab==='cascade'} onClick={()=>{show(null);setMode('cascade');setMini(false)}}><GitBranch/>Cascade</button>
        <button ref={el=>{tabRefs.current.empires=el}} aria-pressed={activeTab==='empires'} onClick={()=>{show(null);setMode('empires');setMini(false)}}><Crown/>Empires</button>
        <button ref={el=>{tabRefs.current.games=el}} aria-pressed={activeTab==='games'} onClick={()=>show('games')}><Trophy/>Challenges</button>
        <span className={'nav-indicator'+(indicator.ready?' ready':'')+(indicator.animate?' animate':'')} aria-hidden="true"
          style={{'--ind-x':indicator.x+'px','--ind-w':indicator.w+'px'}}/>
      </nav>
      <div className="top-actions">
        {!bundledAtlas&&<a href="/learn" className="learn-link"><BookOpen/>Learn</a>}
        <button title="History and bookmarks" aria-label="History and bookmarks" onClick={()=>show('library')}><History/></button>
        <button title="Explorer settings" aria-label="Explorer settings" onClick={()=>show('settings')}><Settings2/></button>
        <button className="share" disabled={!atlas||!hasPair} onClick={()=>show('share')}><Share2/>Share</button>
      </div>
    </header>}
    <div className={'stage'+(panelOpen&&showPanel?(mini?' panel-mini':''):' panel-closed')} style={{'--sheet':(sheet.height||0)+'px'}}>
      {fx.burst>0&&progress===1&&result.parts.length>1&&Math.abs(result.ratio-1)<=.01&&<div key={fx.burst} className="celebrate" aria-hidden="true">{Array.from({length:44},(_,i)=>
        <i key={i} style={{left:(i*29%100)+'%',background:result.parts[i%result.parts.length].color,animationDelay:(i%8)*.055+'s'}}/>)}</div>}
      {fullScreen&&<div className="cinema-controls paper">
        {embedded?<a href={'/?from='+ids.join(',')+'&to='+target+'&area='+metric} target="_blank" rel="noreferrer">GeoFill ↗</a>:<button onClick={()=>setCinema(false)}><X/>Exit</button>}
        <button disabled={!hasPair} onClick={playback}>{action}</button>
      </div>}
      {!ready&&mode!=='empires'?<div className="loading population-note" role="status">
        {activePopulation?'Population unavailable for '+result.missing.map(id=>byId[id].name).join(', '):
          dataError?<button className="secondary" onClick={()=>setRetry(retry+1)}>Retry population download</button>:'Loading population…'}
        {(dataError||activePopulation)&&<button className="secondary" onClick={()=>refresh({...pair,metric:'total'})}>Use total area</button>}
      </div>:atlas?<div className="stage-view" key={mode} {...(mode==='compare'&&showPanel?sheet.gestures:{})}>
        {mode==='map'&&<Atlas {...{...pair,result,atlas,reliefUrl,satelliteUrl,reduced,progress,onPick:choose,viewKey:step,panelOpen:panelOpen&&showPanel,dark:prefs.dark,cinematic:fullScreen,sheetHeight:showPanel?sheet.height:0,population:activePopulation}}/>}
        {mode==='compare'&&<Pour {...{...pair,result,reduced,progress}}/>}
        {mode==='pack'&&<PackView atlas={atlas} ids={ids} target={target} metric={metric} reduced={reduced} onOpenMap={()=>setMode('map')}/>}
        {mode==='cascade'&&<CascadeView atlas={atlas} ids={ids} target={target} metric={metric} population={activePopulation} unit={prefs.unit} reduced={reduced}/>}
        {mode==='empires'&&<EmpiresExplorer atlas={atlas} target={target||'US'} unit={prefs.unit} reduced={reduced} onSelectCountry={id=>choose('to',id)}/>}
      </div>:
        <div className="loading">{failed?<button onClick={()=>location.reload()}>Retry loading the atlas</button>:'Loading the atlas…'}</div>}
      {showPanel&&<section ref={sheet.panel} {...sheet.gestures} inert={!panelOpen} className={'panel paper'+(mini?' mini':step===2?' expanded':'')+(panelOpen?'':' is-hidden')} aria-label="Country comparison" aria-hidden={!panelOpen}>
        <button className="sheet-handle" type="button" aria-label={step===2?'Collapse sheet':'Expand sheet'} onClick={()=>setStep((step+1)%3)}><span/>{step===1&&hasPair&&progress===1&&options.length>0&&<small>Next pours</small>}</button>
        <div className="panel-head">
          <label><Layers size={16}/><select value={metric} aria-label="Comparison measurement" onChange={e=>refresh({...pair,metric:e.target.value})}>
            <option value="total">Total area</option><option value="land">Land area</option><option value="population">Population</option>
          </select><ChevronDown size={14}/></label>
          <div className="panel-controls">
            {!mini&&<button className="mark" disabled={!hasPair} title={library.favorite?'Remove bookmark':'Save comparison'} aria-label={library.favorite?'Remove bookmark':'Save comparison'} aria-pressed={library.favorite} onClick={()=>library.toggle(pair)}><Bookmark/></button>}
            {!mini&&<button className="panel-clear" disabled={isEmpty} title="Clear selected countries" aria-label="Clear selected countries" onClick={clearSelection}><Eraser size={14}/>Clear</button>}
            <button title={mini?'Expand controls':'Minimize controls'} aria-label={mini?'Expand controls':'Minimize controls'} onClick={()=>setMini(!mini)}>{mini?<Expand/>:<Minimize2/>}</button>
            <button title="Hide panel" aria-label="Hide panel" onClick={()=>setPanelOpen(false)}><X/></button>
          </div>
        </div>
        {mini?<button className="summary" onClick={()=>setMini(false)}>{hasPair?<><Flag id={ids[0]}/><ArrowRightLeft/><Flag id={target}/><b>{formatted}</b></>:<span>Pick countries to compare</span>}</button>:<>
          <div className="choices">
            {slot(true)}
            <div className="separator"><button disabled={isEmpty} title={ids.length>1?'Swap the first source and destination':'Swap countries'} onClick={()=>choose('swap')}><ArrowDownUp/></button></div>
            {slot(false)}
          </div>
          {ids.length>1&&ready&&<Mix result={result} remove={id=>choose('remove',id)}/>}
          {hasPair?<>
            <div className="readout">
              <div><strong className={formatted.length>8?'long':''}>{formatted}</strong>
                <p>{multiple?(people?'the population of ':'the area of '):'of '}<b>{destName}</b>{multiple?'':' filled'}</p></div>
              {atlas&&<Vessel ids={[target]} result={cardResult} progress={multiple?partial:progress} reduced={reduced}/>}
            </div>
            {multiple&&<button className="overflow-link" onClick={()=>setMode('compare')}>
              {Math.floor(amount).toLocaleString('en-US')} full + {percent(amount%1)} extra {mode==='map'&&<span>See copies →</span>}
            </button>}
            <div className="track">
              <input type="range" aria-label="Pour progress" min="0" max="1000" value={Math.round(progress*1000)}
                style={{'--p':progress*100+'%'}} onChange={e=>{setPlaying(false);scrub(Number(e.target.value)/1000)}}/>
              <div><span>{result.format(progress*result.source)} {people?'transferred':'poured'}</span><button title="Playback speed" onClick={()=>setSpeed(speed===1?1.5:speed===1.5?2:speed===2 ? .5 : 1)}>{speed}×</button></div>
            </div>
          </>:<div className="readout-empty">
            <b>{!ready?'Population data needed':isEmpty?'Compare two countries':hasSource?'Choose a destination':'Choose a source'}</b>
            <p>Choose countries above or on the map. Try Surprise me for a random pair.</p>
          </div>}
          <div className="actions">
            <button className="primary" disabled={!atlas||!hasPair} onClick={playback}>{!hasPair?<Play/>:playing?<Pause/>:progress===1?<RotateCcw/>:<Play/>}{action}</button>
            <button title="Surprise me" onClick={()=>refresh(surprise(pair,activePopulation))}><Shuffle/>Surprise me</button>
          </div>
          {people&&popHistory&&<div className="panel-timebar">
            <PopulationTimeBar history={popHistory} year={popYear} onYearChange={setPopYear} ids={ids} target={target} reduced={reduced}/>
          </div>}
          {people&&activePopulation&&<small title={activePopulation.source} className="data-year">{activePopulation.year}{activePopulation.projected?' projected':''} population · Illustrative dots</small>}
          {hasPair&&progress===1&&<Suggestions options={options} choose={refresh}/>}
        </>}
      </section>}
      <button hidden={!showPanel} className={'panel-reopen paper'+(panelOpen?'':' visible')} aria-hidden={panelOpen||!showPanel} tabIndex={panelOpen||!showPanel?-1:0}
        title="Show comparison panel" aria-label="Show comparison panel" onClick={()=>setPanelOpen(true)}>
        {hasPair?<><Flag id={ids[0]}/><ArrowRightLeft size={14}/><Flag id={target}/><strong>{formatted}</strong></>:<span>Compare</span>}<PanelLeftOpen size={16}/>
      </button>
      {mode==='map'&&!fullScreen&&<div className="credit-bar">
        {!bundledAtlas&&<a className="credit" href="/compare">Popular comparisons</a>}
        <button className="credit" onClick={()=>show('help')}>Natural Earth · Map info</button>
      </div>}
    </div>
    {dialog&&<Dialogs {...{dialog,show,pair,result,refresh,startTour,library,prefs,change,cinema:replayCinema,hasPair,install,offline:!!bundledAtlas,atlas,population:activePopulation,reduced,onRequestPopulation:()=>setWantPopulation(true)}} close={()=>show(null)}/>}
    {tour&&<Onboarding onClose={closeTour}/>}
  </main>
}
