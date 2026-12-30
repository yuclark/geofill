import {useCallback,useEffect,useMemo,useRef,useState} from 'react'
import {ArrowDown,ArrowRight,ArrowUpToLine,ArrowDownToLine} from 'lucide-react'
import {byId} from '../lib/areas'
import {drawGroup,fit} from '../lib/liquid'
import {area,copyCount,copyFill,gridLayout,number,percent,ratioText} from '../lib/engine'
import flags from '../lib/flags'

export function Flag({id}){
  return <img className="flag" src={flags[id]} alt=""/>
}

export function Vessel({ids,result,progress,source=false,reduced,scrollable=false}){
  const wrapRef=useRef(null)
  const scrollerRef=useRef(null)
  const canvasRef=useRef(null)
  const drawRef=useRef(null)
  const scrollState=useRef({logical:0,manual:false,hover:-1,raf:0})
  const [size,setSize]=useState({w:0,h:0})
  const [range,setRange]=useState({first:0,last:0})
  const [hoverInfo,setHoverInfo]=useState(null)

  const total=source?ids.length:copyCount(result)
  const compact=size.w>0&&size.w<320
  const gridOpts=useMemo(()=>compact?{scrollable:true,minCell:15,virtualCell:22}:{scrollable:true},[compact])
  const layout=useMemo(()=>
    !source&&scrollable&&size.w>0&&size.h>0
      ? gridLayout(total,size.w,size.h,gridOpts)
      : {count:total,cols:1,rows:1,cw:size.w||1,ch:size.h||1,virtual:false,truncated:false,contentHeight:size.h||1,scrollHeight:size.h||1,maxLogicalScroll:0,maxDomScroll:0}
  ,[source,scrollable,total,size.w,size.h,gridOpts])

  // Reset scroll when the selected pair or copy count changes.
  const pairKey=ids.join(',')+'|'+total+'|'+result.target
  useEffect(()=>{
    scrollState.current.logical=0
    scrollState.current.manual=false
    scrollState.current.hover=-1
    setHoverInfo(null)
    if(scrollerRef.current) scrollerRef.current.scrollTop=0
  },[pairKey])

  const render=useCallback(()=>{
    const canvas=canvasRef.current
    if(!canvas) return
    const {w,h,ctx,ratio}=fit(canvas)
    if(!w||!h) return
    const info=drawGroup(ctx,{x:0,y:0,w,h},ids,result,progress,reduced?0:performance.now()/1000,source,{
      reduced,
      scrollTop:scrollState.current.logical,
      scrollable:scrollable&&!source,
      dpr:ratio,
      hoverIndex:scrollState.current.hover,
      ...(compact?{minCell:15,virtualCell:22}:{})
    })
    if(info){
      setRange(prev=>prev.first===info.firstIndex&&prev.last===info.lastIndex?prev:{first:info.firstIndex,last:info.lastIndex})
    }
  },[ids,result,progress,reduced,source,scrollable,compact])

  useEffect(()=>{
    drawRef.current=render
    render()
  },[render])

  // Auto-follow the active filling frontier during playback until the user scrolls manually.
  useEffect(()=>{
    if(!layout.virtual||!scrollerRef.current||scrollState.current.manual) return
    if(progress>0&&progress<1&&layout.maxLogicalScroll>0){
      const activeIdx=Math.min(total-1,Math.floor(progress*result.ratio))
      const activeRow=Math.floor(activeIdx/layout.cols)
      const targetLogical=Math.max(0,Math.min(layout.maxLogicalScroll,activeRow*layout.ch-size.h*.55))
      scrollState.current.logical=targetLogical
      const targetDom=layout.maxLogicalScroll>0?(targetLogical/layout.maxLogicalScroll)*layout.maxDomScroll:0
      scrollerRef.current.scrollTop=targetDom
      render()
    }
  },[progress,layout,total,result.ratio,size.h,render])

  useEffect(()=>{
    const targetEl=scrollerRef.current||canvasRef.current
    if(!targetEl) return
    const update=()=>{
      const w=targetEl.clientWidth, h=targetEl.clientHeight
      setSize(prev=>prev.w===w&&prev.h===h?prev:{w,h})
      drawRef.current?.()
    }
    update()
    const observer=new ResizeObserver(update)
    observer.observe(targetEl)
    return ()=>observer.disconnect()
  },[scrollable,source])

  // Static sprite grids only need a timer while a partial copy is visible.
  useEffect(()=>{
    if(reduced) return
    const active=Math.min(total-1,Math.floor(progress*result.ratio))
    const visible=!layout.virtual||(active>=range.first&&active<=range.last)
    const needsAnimation=source?progress<1:progress>0&&visible&&(total<=10||progress<1||result.fraction>0)
    if(!needsAnimation) return
    const interval=compact&&total>10?95:60
    const timer=setInterval(()=>{if(document.visibilityState==='visible')drawRef.current?.()},interval)
    return ()=>clearInterval(timer)
  },[reduced,source,total,progress,result.fraction,result.ratio,compact,layout.virtual,range])

  function handleScroll(e){
    if(!layout.virtual) return
    const domTop=e.currentTarget.scrollTop
    scrollState.current.logical=layout.maxDomScroll>0?(domTop/layout.maxDomScroll)*layout.maxLogicalScroll:0
    if(!scrollState.current.raf){
      scrollState.current.raf=requestAnimationFrame(()=>{
        scrollState.current.raf=0
        drawRef.current?.()
      })
    }
  }

  function markManual(){
    scrollState.current.manual=true
  }

  function jumpTo(end){
    if(!scrollerRef.current||!layout.virtual) return
    scrollState.current.manual=true
    const logical=end?layout.maxLogicalScroll:0
    scrollState.current.logical=logical
    scrollerRef.current.scrollTop=end?layout.maxDomScroll:0
    drawRef.current?.()
  }

  function handlePointerMove(e){
    if(e.pointerType==='touch'||source||total<=10||!canvasRef.current) return
    const rect=canvasRef.current.getBoundingClientRect()
    const mx=e.clientX-rect.left, my=e.clientY-rect.top
    const activeLayout=gridLayout(total,rect.width,rect.height,gridOpts)
    const logicalY=my+(activeLayout.virtual?scrollState.current.logical:0)
    const col=Math.floor(mx/activeLayout.cw)
    const row=Math.floor(logicalY/activeLayout.ch)
    if(col<0||col>=activeLayout.cols||row<0){
      if(scrollState.current.hover!==-1){scrollState.current.hover=-1;setHoverInfo(null);drawRef.current?.()}
      return
    }
    const idx=row*activeLayout.cols+col
    if(idx>=0&&idx<total){
      if(scrollState.current.hover!==idx){
        scrollState.current.hover=idx
        setHoverInfo({index:idx,fill:copyFill(idx,total,result,progress)})
        drawRef.current?.()
      }
    }else if(scrollState.current.hover!==-1){
      scrollState.current.hover=-1;setHoverInfo(null);drawRef.current?.()
    }
  }

  function handlePointerLeave(){
    if(scrollState.current.hover!==-1){
      scrollState.current.hover=-1
      setHoverInfo(null)
      drawRef.current?.()
    }
  }

  if(!scrollable||source){
    return <canvas ref={canvasRef}/>
  }

  return <div ref={wrapRef} className={'vessel-wrap'+(layout.virtual?' is-virtual':'')}>
    <div ref={scrollerRef} className="vessel-scroll" onScroll={handleScroll} onWheel={markManual} onPointerDown={markManual}
      onPointerMove={handlePointerMove} onPointerLeave={handlePointerLeave}>
      <canvas ref={canvasRef} className="vessel-canvas"/>
      {layout.virtual&&<div className="vessel-spacer" style={{height:Math.max(0,layout.scrollHeight-size.h)}} aria-hidden="true"/>}
    </div>
    {total>10&&<div className="vessel-hud" aria-live="polite">
      <span className="vessel-status">
        {hoverInfo
          ? <>Copy <b>#{number(hoverInfo.index+1,0)}</b> · {percent(hoverInfo.fill)}</>
          : layout.virtual
            ? <>Showing <b>#{number(range.first+1,0)}–#{number(range.last+1,0)}</b> of <b>{number(total,0)}</b></>
            : <><b>{number(total,0)}</b> exact copies shown</>}
      </span>
      {layout.virtual&&<div className="vessel-jumps">
        <button type="button" title="Jump to copy #1" onClick={()=>jumpTo(false)}><ArrowUpToLine size={13}/>#1</button>
        <button type="button" title={'Jump to last copy #'+number(total,0)} onClick={()=>jumpTo(true)}><ArrowDownToLine size={13}/>Last</button>
      </div>}
    </div>}
  </div>
}

export default function Pour({ids,target,progress,result,reduced}){
  if(!ids.length||!target||!byId[ids[0]]||!byId[target]){
    return <section className="pour pour-empty">
      <div className="paper">
        <h2>No countries selected</h2>
        <p>Pick a source and destination country in the panel, or click <b>Surprise me</b> to compare silhouettes side by side.</p>
      </div>
    </section>
  }
  const name=ids.length===1?byId[ids[0]].name:ids.length+' countries'
  const total=copyCount(result)
  const format=result.format??area
  return <section className="pour">
    <div className="pour-row">
      <figure>
        <figcaption><Flag id={ids[0]}/>{name}</figcaption><small>{format(result.source)}</small>
        <div><Vessel {...{result,progress,reduced,ids}} source/></div>
        <strong>{format(result.source*(1-progress))} left</strong>
      </figure>
      <span className="transfer"><ArrowRight/><ArrowDown/></span>
      <figure>
        <figcaption><Flag id={target}/>{byId[target].name}</figcaption><small>{format(result.target)}</small>
        <div><Vessel {...{result,progress,reduced}} ids={[target]} scrollable/></div>
        <strong>{format(result.source*progress)} {result.metric==='population'?'transferred':'poured'}</strong>
      </figure>
    </div>
    <p>{result.full>0?<>{number(result.full,0)} full {result.full===1?'container':'containers'}{result.fraction?' + '+percent(result.fraction)+' of copy #'+number(total,0):''}</>:
      <>It takes {ratioText(1/result.ratio)}× this amount to fill {byId[target].name}.</>}</p>
  </section>
}
