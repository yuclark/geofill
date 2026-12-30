import {useRef,useEffect} from 'react'
import {ArrowDown,ArrowRight} from 'lucide-react'
import {byId} from '../lib/areas'
import {drawGroup,fit} from '../lib/liquid'
import {area,number,percent,ratioText} from '../lib/engine'
import flags from '../lib/flags'

export function Flag({id}){
  return <img className="flag" src={flags[id]} alt=""/>
}

export function Vessel({ids,result,progress,source=false,reduced}){
  const ref=useRef(null)
  const draw=useRef(null)
  useEffect(()=>{
    draw.current=()=>{
      const {w,h,ctx}=fit(ref.current)
      drawGroup(ctx,{x:0,y:0,w,h},ids,result,progress,reduced?0:performance.now()/1000,source)
    }
    draw.current()
  },[ids,result,progress,reduced,source])
  useEffect(()=>{
    const observer=new ResizeObserver(()=>draw.current())
    observer.observe(ref.current)
    const timer=!reduced?setInterval(()=>{if(document.visibilityState==='visible')draw.current()},60):null
    return ()=>{clearInterval(timer);observer.disconnect()}
  },[reduced])
  return <canvas ref={ref}/>
}

export default function Pour({ids,target,progress,result,reduced}){
  const name=ids.length===1?byId[ids[0]].name:ids.length+' countries'
  return <section className="pour">
    <div className="pour-row">
      <figure>
        <figcaption><Flag id={ids[0]}/>{name}</figcaption><small>{area(result.source)}</small>
        <div><Vessel {...{result,progress,reduced,ids}} source/></div>
        <strong>{area(result.source*(1-progress))} left</strong>
      </figure>
      <span className="transfer"><ArrowRight/><ArrowDown/></span>
      <figure>
        <figcaption><Flag id={target}/>{byId[target].name}</figcaption><small>{area(result.target)}</small>
        <div><Vessel {...{result,progress,reduced}} ids={[target]}/></div>
        <strong>{area(result.source*progress)} poured</strong>
      </figure>
    </div>
    <p>{result.full>0?<>{number(result.full)} full {result.full===1?'container':'containers'}{result.fraction?' + '+percent(result.fraction)+' of the next':''}</>:
      <>It takes {ratioText(1/result.ratio)}× this amount to fill {byId[target].name}.</>}</p>
  </section>
}
