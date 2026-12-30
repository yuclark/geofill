'use client'

import {useEffect,useMemo,useRef,useState} from 'react'
import {Map as MapIcon, Shapes,Trophy,Share2,CircleHelp,ChevronDown,Plus,Shuffle,ArrowDownUp,RotateCcw,Pause,Play,Minimize2,Expand,Layers,ArrowRightLeft} from 'lucide-react'
import {byId} from '../lib/areas'
import {compare,area,percent,ratioText} from '../lib/engine'
import {loadAtlas} from '../lib/liquid'
import {initial,decodePair,pick,randomPair} from '../lib/selection'
import Atlas from './Atlas'
import Pour,{Flag,Vessel} from './Pour'
import Dialogs from './Dialogs'

export default function GeoFill({bundledAtlas,logo='/icon.svg',reliefUrl='/relief.webp'}={}){
  const [pair,setPair]=useState(initial)
  const {ids,target,metric}=pair
  const [mode,setMode]=useState('map')
  const [dialog,show]=useState(null)
  const [atlas,setAtlas]=useState(null)
  const [failed,setFailed]=useState(false)
  const [mini,setMini]=useState(false)
  const [reduced,setReduced]=useState(false)
  const [speed,setSpeed]=useState(1)
  const [playing,setPlaying]=useState(false)
  const [progress,setProgress]=useState(1)
  const current=useRef(1)
  const result=useMemo(()=>compare(ids,target,metric),[pair])
  function scrub(fraction){
    current.current=fraction
    setProgress(fraction)
  }
  function refresh(next){
    setPair(next)
    if(!reduced&&atlas){scrub(0);setPlaying(true)}
    else {scrub(1);setPlaying(false)}
  }
  useEffect(()=>{
    const query=matchMedia('(prefers-reduced-motion: reduce)')
    const motion=()=>setReduced(query.matches)
    motion();query.addEventListener('change',motion)
    let active=true
    setPair(decodePair(window.location.search))
    loadAtlas(bundledAtlas).then(data=>{
      if(!active)return
      setAtlas(data)
      if(!query.matches){scrub(0);setPlaying(true)}
    }).catch(()=>setFailed(true))
    return ()=>{active=false;query.removeEventListener('change',motion)}
  },[bundledAtlas])
  useEffect(()=>{
    if(!playing||dialog)return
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
  },[playing,dialog,speed,result])
  const choose=(kind,id)=>refresh(pick(pair,kind,id))
  const sourceName=ids.length===1?byId[ids[0]].name:ids.length+' countries'
  const destName=byId[target].name
  const reset=()=>{setMode('map');setMini(false);refresh(initial)}
  const playback=()=>{
    if(progress>=1)scrub(0)
    setPlaying(!playing)
  }
  function slot(from){
    const id=from?ids[0]:target
    const title=from?sourceName:destName
    return <div className={'slot '+(from?'src':'dest')}>
      <div className="slot-head"><span>{from?'Pour from':'Fill into'}</span>
        {from&&<button className="add" aria-label="Combine countries" onClick={()=>show('add')} title="Combine countries"><Plus size={15}/>{ids.length>1?'Edit':'Combine'}</button>}
      </div>
      <button className="picker" onClick={()=>show(from?'from':'to')} aria-label={(from?'Source country, ':'Destination country, ')+title}>
        <Flag id={id}/><span><b>{title}</b><small>{area(from?result.source:result.target)}</small></span><ChevronDown size={17}/>
      </button>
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
      <nav aria-label="Explore">
        <button aria-pressed={mode==='map'} onClick={()=>setMode('map')}><MapIcon/>Map</button>
        <button aria-pressed={mode==='compare'} onClick={()=>{setMode('compare');setMini(false)}}><Shapes/>Compare</button>
        <button onClick={()=>show('games')}><Trophy/>Challenges</button>
      </nav>
      <div className="top-actions">
        <button title="How it works" onClick={()=>show('help')}><CircleHelp/></button>
        <button className="share" disabled={!atlas} onClick={()=>show('share')}><Share2/>Share</button>
      </div>
    </header>
    <div className="stage">
      {atlas?(mode==='map'?
        <Atlas {...{...pair,result,atlas,reliefUrl,reduced,progress,onPick:choose,viewKey:mini}}/>:
        <Pour {...{...pair,result,reduced,progress}}/>):
        <div className="loading">{failed?<button onClick={()=>location.reload()}>Retry loading the atlas</button>:'Loading the atlas…'}</div>}
      <section className={'panel paper'+(mini?' mini':'')} aria-label="Country comparison">
        <div className="panel-head">
          <label><Layers size={16}/><select value={metric} aria-label="Area measurement" onChange={e=>refresh({...pair,metric:e.target.value})}>
            <option value="total">Total area</option><option value="land">Land area</option>
          </select><ChevronDown size={14}/></label>
          <button title={mini?'Expand controls':'Minimize controls'} onClick={()=>setMini(!mini)}>{mini?<Expand/>:<Minimize2/>}</button>
        </div>
        {mini?<button className="summary" onClick={()=>setMini(false)}><Flag id={ids[0]}/><ArrowRightLeft/><Flag id={target}/><b>{percent(amount)}</b></button>:<>
          <div className="choices">
            {slot(true)}
            <div className="separator"><button title={ids.length>1?'Swap the first source and destination':'Swap countries'} onClick={()=>choose('swap')}><ArrowDownUp/></button></div>
            {slot(false)}
          </div>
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
          <div className="actions">
            <button className="primary" disabled={!atlas} onClick={playback}>{playing?<Pause/>:progress===1?<RotateCcw/>:<Play/>}{action}</button>
            <button title="Random comparison" onClick={()=>refresh(randomPair(metric))}><Shuffle/>Random</button>
          </div>
        </>}
      </section>
      {mode==='map'&&<button className="credit" onClick={()=>show('help')}>Natural Earth · Map info</button>}
    </div>
    {dialog&&<Dialogs {...{dialog,show,pair,result,refresh}} close={()=>show(null)}/>}
  </main>
}
