'use client'

import {useEffect, useMemo, useRef, useState} from 'react'
import {Plus,Minus,Scan,Globe2,ArrowRight,PlusCircle,Search,X,MapPin,Layers,Blend,Check} from 'lucide-react'
import {cameraFor,clampY,drawAtlas,drawSelection,locate,makeWorld,minScale,nearestX,screen,wrapX} from '../lib/cartography'
import {route} from '../lib/route'
import {area,clamp} from '../lib/engine'
import {byId} from '../lib/areas'
import {search} from '../lib/selection'
import flags from '../lib/flags'
import {createOverlay,drawOverlay,hitOverlay,overlayBounds,placeOverlay} from '../lib/overlay'
import Overlay from './Overlay'
import './atlas-tools.css'

const TINY_PICKS=['VA','MC','SG','MV','SM','MT','LI','LU'].map(id=>byId[id]).filter(Boolean)

function cameraBounds(w,h,{cinematic,sheetHeight}){
  if(cinematic)return [0,0]
  if(sheetHeight!=null&&w<=740)return [0,clamp(sheetHeight,0,h-100)]
  const panel=document.querySelector('.panel:not(.is-hidden)')
  if(!panel)return [0,0]
  if(w<=740&&(!matchMedia('(max-height:480px) and (orientation:landscape)').matches||panel.classList.contains('mini')))return [0,Math.min(panel.offsetHeight+16,h*.65)]
  return [panel.offsetWidth+32,0]
}

export default function Atlas({atlas,reliefUrl,satelliteUrl='/satellite.webp',ids,target,progress,result,metric,reduced,onPick,viewKey,panelOpen=true,dark=false,cinematic=false,sheetHeight}){
  const surface=useRef(null), controls=useRef(null), searchRef=useRef(null)
  const [tip,setTip]=useState(null)
  const [picked,setPicked]=useState(null)
  const [query,setQuery]=useState('')
  const [searchOpen,setSearchOpen]=useState(false)
  const [activeIndex,setActiveIndex]=useState(0)
  const [style,setStyle]=useState('terrain')
  const [showFlags,setShowFlags]=useState(true)
  const [stylesOpen,setStylesOpen]=useState(false)
  const [satelliteState,setSatelliteState]=useState('idle')
  const [overlayOn,setOverlayOn]=useState(false)
  const overlayActive=Boolean(overlayOn&&ids[0]&&target&&!cinematic)
  const stylesRef=useRef(null),overlayButton=useRef(null)
  const live=useRef({})
  const selected=[...ids,target].filter(Boolean).join(',')
  const population=result.metric==='population'
  const measure=country=>{
    const value=result.valueFor?result.valueFor(country.id):country[population?'population':metric]
    if(result.format)return result.format(value)
    if(value==null)return 'Unavailable'
    return population?value.toLocaleString('en-US')+' people':area(value)
  }
  const matches=useMemo(()=>query.trim()?search(query).slice(0,8):TINY_PICKS,[query])
  useEffect(()=>{setActiveIndex(0)},[query])
  useEffect(()=>{
    if(!searchOpen&&!stylesOpen)return
    const onDown=e=>{
      if(!searchRef.current?.contains(e.target))setSearchOpen(false)
      if(!stylesRef.current?.contains(e.target))setStylesOpen(false)
    }
    document.addEventListener('pointerdown',onDown)
    return ()=>document.removeEventListener('pointerdown',onDown)
  },[searchOpen,stylesOpen])
  useEffect(()=>{
    live.current={progress,result,ids,target,reduced,pickedId:picked?.id||null,dark,cinematic,sheetHeight,style,showFlags}
    controls.current?.request()
  },[progress,result,ids,target,reduced,picked,dark,cinematic,sheetHeight,style,showFlags])
  useEffect(()=>{
    const canvas=surface.current
    const ctx=canvas.getContext('2d')
    const base=document.createElement('canvas')
    const hit=document.createElement('canvas').getContext('2d')
    const world=makeWorld(atlas)
    const items=Object.fromEntries(world.map(item=>[item.id,item]))
    const relief=new Image()
    let reliefSurface=null,satellite=null,overlay=null
    const flagImages=new Map()
    let cam,move,w,h,dpr,frame=0,dirty=true,hover,gesture,disposed=false,last=0,lastTap=null
    const pointers=new Map()
    const names=[canvas.parentElement.querySelector('.origin-tag'),canvas.parentElement.querySelector('.target-tag')]
    const motion=()=>live.current.reduced
    const request=()=>{if(!frame&&!disposed)frame=requestAnimationFrame(draw)}
    const invalidate=()=>{dirty=true;request()}
    const reserved=()=>cameraBounds(w,h,live.current)
    function flagFor(id){
      if(!flags[id])return
      let img=flagImages.get(id)
      if(!img){
        img=new Image()
        img.onload=invalidate
        flagImages.set(id,img)
        img.src=flags[id]
      }
      return img.complete&&img.naturalWidth?img:null
    }
    function updateStyle(){
      if(live.current.style==='satellite'&&!satellite){
        satellite=new Image()
        satellite.decoding='async'
        setSatelliteState('loading')
        satellite.onload=()=>{
          if(disposed)return
          setSatelliteState('ready');invalidate()
        }
        satellite.onerror=()=>{
          if(disposed)return
          satellite=null;setSatelliteState('failed')
          if(live.current.style==='satellite')setStyle('terrain')
        }
        satellite.src=satelliteUrl
      }
      invalidate()
    }
    relief.onload=()=>{
      if(Math.min(innerWidth,innerHeight)<=820){
        const scaled=document.createElement('canvas')
        scaled.width=1800; scaled.height=900
        scaled.getContext('2d').drawImage(relief,0,0,1800,900)
        reliefSurface=scaled
      }else{
        reliefSurface=relief
      }
      dirty=true;request()
    }
    relief.src=reliefUrl
    const fit=all=>{
      const {ids,target}=live.current
      const [left,bottom]=reserved()
      if(overlay&&!all){
        const pair=[items[target],{id:ids[0],focus:overlayBounds(overlay)}]
        const top=Math.min(80,Math.max(0,h-bottom-120))
        const next=cameraFor(pair,[ids[0],target],w,h-top,left,bottom)
        next.k=Math.max(next.k,minScale(h,bottom))
        next.y=clampY(next.y-top/(2*next.k),next.k,h,bottom)
        return next
      }
      // Keep both flag labels below the search tools in portrait mode.
      const top=!all&&w<=740&&!left&&!live.current.cinematic?Math.min(92,Math.max(0,h-bottom-180)):0
      function frameFor(selection){
        const next=cameraFor(world,selection,w,h-top,left,bottom)
        if(top){
          next.k=Math.max(next.k,minScale(h,bottom))
          next.y=clampY(next.y-top/(2*next.k),next.k,h,bottom)
        }
        return next
      }
      const next=frameFor(all?[]:[...ids,target].filter(Boolean))
      // A distant third country can put both primary countries off-screen
      // at the pole-to-pole zoom limit on portrait displays.
      if(!all&&ids.length>1&&target){
        const outside=id=>Math.abs(nearestX(items[id].center[0],next.x)-next.x)*next.k>w/2-20
        if(outside(target)||outside(ids[0]))return frameFor([ids[0],target])
      }
      return next
    }
    const resize=()=>{
      w=canvas.clientWidth;h=canvas.clientHeight;dpr=Math.min(devicePixelRatio||1,w<=740?1.5:2)
      if(!w||!h)return
      base.width=canvas.width=Math.round(w*dpr);base.height=canvas.height=Math.round(h*dpr)
      cam=fit(false);move=null;dirty=true;request()
    }
    function fly(next){
      move={from:cam,to:next,start:performance.now()}
      dirty=true;setTip(null);setPicked(null);hover=null;request()
    }
    function keepY(y,k){
      const [,bottom]=reserved()
      return clampY(y,k,h,bottom)
    }
    function zoom(factor,x=w/2,y=h/2){
      const [,bottom]=reserved()
      const k=clamp(cam.k*factor,minScale(h,bottom),4800)
      return {x:wrapX(cam.x+(x-w/2)*(1/cam.k-1/k)),y:keepY(cam.y+(y-h/2)*(1/cam.k-1/k),k),k}
    }
    const find=(x,y)=>locate(hit,world,cam,w,h,x,y)
    function placeTag(el,item,top){
      if(!el)return
      if(!item){el.style.visibility='hidden';return}
      const b=item.focus
      const [left,bottom]=reserved()
      const worldX=nearestX(item.center[0],cam.x+left/(2*cam.k))
      const [x,y]=screen(cam,w,h,[worldX,top?b.y:b.y+b.h])
      const topEdge=top?y-8-el.offsetHeight:y+8
      const toolbar=w<=740&&!left?58:0
      const visible=x>left&&x<w&&topEdge+el.offsetHeight>toolbar&&topEdge+el.offsetHeight<=h-bottom
      el.style.visibility=visible?'visible':'hidden'
      el.style.left=clamp(x,el.offsetWidth/2+6,w-el.offsetWidth/2-6)+'px'
      el.style.top=(Math.max(toolbar,topEdge)+(top?el.offsetHeight:0))+'px'
      el.classList.toggle('above',top)
    }
    function draw(now){
      frame=0
      if(!w||!h||disposed)return
      const {ids,target,result,progress,style,dark,showFlags}=live.current
      if(move){
        const {from,to,start}=move
        const p=motion()?1:1-(1-clamp((now-start)/560))**3
        const dx=wrapX(to.x-from.x)
        cam={x:wrapX(from.x+dx*p),y:from.y+(to.y-from.y)*p,k:from.k*(to.k/from.k)**p}
        dirty=true
        if(p>=1)move=null
      }
      if(dirty){
        const bg=base.getContext('2d')
        bg.setTransform(dpr,0,0,dpr,0,0)
        drawAtlas(bg,world,cam,w,h,overlay?[target]:[...ids,target].filter(Boolean),reliefSurface,
          {style,dark,satellite:satellite?.complete&&satellite.naturalWidth?satellite:null,flagFor:showFlags?flagFor:null})
        const first=ids[0]?items[ids[0]]:null, dest=target?items[target]:null
        const above=first&&dest?first.center[1]<dest.center[1]:true
        placeTag(names[0],first,above);placeTag(names[1],dest,!above)
        dirty=false
      }
      ctx.setTransform(dpr,0,0,dpr,0,0)
      ctx.drawImage(base,0,0,w,h)
      const time=motion()?0:now/1000
      if(overlay){
        drawOverlay(ctx,overlay,cam,w,h,items[target])
      }else{
        drawSelection(ctx,world,cam,w,h,{ids,target,result,progress,hover:hover||live.current.pickedId,time,style})
        if(ids.length&&target&&items[target]){
          let amount=result.source*progress
          const active=result.parts?.find(part=>{
            amount-=part.value
            return amount<=0
          })??result.parts?.at(-1)
          const from=items[active?.id??ids[0]]
          if(from&&(ids.length===1||progress<1))route(ctx,cam,w,h,from,items[target],progress,time,result.metric==='population',active?.color)
        }
      }
      last=now
      if(move)request()
    }
    const ripple=setInterval(()=>{
      if(motion()||document.visibilityState!=='visible'||gesture||overlay)return
      const {ids,target,style}=live.current
      const hasAnimated=ids.length>0||Boolean(target)||(style==='terrain'&&cam&&cam.k>=4&&cam.k<=32)
      if(!hasAnimated)return
      const gap=w<=740?88:42
      if(performance.now()-last>gap)request()
    },50)
    function wheel(e){
      e.preventDefault()
      cam=zoom(Math.exp(-e.deltaY*.0018),e.offsetX,e.offsetY)
      move=null;hover=null;setTip(null);setPicked(null);dirty=true;request()
    }
    const distance=()=>{const [a,b]=[...pointers.values()];return Math.hypot(a.x-b.x,a.y-b.y)}
    function down(e){
      if(e.button!==0)return
      canvas.setPointerCapture(e.pointerId)
      pointers.set(e.pointerId,{x:e.offsetX,y:e.offsetY})
      const grab=pointers.size===1&&overlay&&hitOverlay(hit,overlay,cam,w,h,e.offsetX,e.offsetY)
      gesture={x:e.offsetX,y:e.offsetY,cam,moved:pointers.size>1,grab:grab?overlay:null}
      move=null;hover=null;setTip(null);setPicked(null)
    }
    function drag(e){
      const x=e.offsetX,y=e.offsetY
      if(gesture&&pointers.has(e.pointerId)){
        if(pointers.size===2){
          const previous=distance()
          pointers.set(e.pointerId,{x,y})
          const [a,b]=[...pointers.values()]
          cam=zoom(distance()/Math.max(1,previous),(a.x+b.x)/2,(a.y+b.y)/2)
        }else{
          const dx=x-gesture.x,dy=y-gesture.y
          if(Math.hypot(dx,dy)>4)gesture.moved=true
          if(!gesture.moved)return
          if(gesture.grab&&overlay){
            overlay=placeOverlay(overlay,gesture.grab.x+dx/cam.k,gesture.grab.y+dy/cam.k)
            request();return
          }
          cam={...cam,x:wrapX(gesture.cam.x-dx/cam.k),y:keepY(gesture.cam.y-dy/cam.k,cam.k)}
        }
        dirty=true;request()
      }else if(e.pointerType!=='touch'){
        if(overlay||live.current.cinematic){
          canvas.style.cursor=overlay&&hitOverlay(hit,overlay,cam,w,h,x,y)?'move':'grab'
          return
        }
        hover=find(x,y)
        canvas.style.cursor=hover?'pointer':'grab'
        setTip(hover?{id:hover,x,y}:null)
        request()
      }
    }
    function pickBox(sx,sy){
      const [left,bottom]=reserved()
      const mobile=w<=740
      const boxW=mobile?Math.min(272,w-20):258
      const px=mobile?clamp(sx-boxW/2,10,w-boxW-10):clamp(sx,Math.min(w-boxW-9,left+12),w-boxW-9)
      const minY=mobile?62:76
      const maxY=Math.max(minY,h-bottom-134)
      return {x:px,y:clamp(sy-60,minY,maxY)}
    }
    function up(e){
      if(!pointers.has(e.pointerId))return
      pointers.delete(e.pointerId)
      if(pointers.size){
        gesture={...pointers.values().next().value,cam,moved:true}
        return
      }
      if(!gesture?.moved&&e.type==='pointerup'&&!live.current.cinematic){
        const x=e.offsetX,y=e.offsetY
        if(overlay){
          overlay=placeOverlay(overlay,cam.x+(x-w/2)/cam.k,cam.y+(y-h/2)/cam.k)
          gesture=null;request();return
        }
        if(e.pointerType==='touch'){
          const now=performance.now()
          if(lastTap&&now-lastTap.time<300&&Math.hypot(x-lastTap.x,y-lastTap.y)<28){
            lastTap=null
            fly(zoom(1.9,x,y))
            gesture=null
            return
          }
          lastTap={time:now,x,y}
        }
        const id=find(x,y)
        if(id)setPicked({id,...pickBox(x,y)})
      }
      gesture=null
    }
    function leave(){setTip(null);hover=null;request()}
    const listeners={wheel,pointerdown:down,pointermove:drag,pointerup:up,pointercancel:up,pointerleave:leave}
    for(const [event,fn] of Object.entries(listeners))canvas.addEventListener(event,fn,{passive:false})
    controls.current={request,updateStyle,
      resetOverlay:active=>{
        const {ids,target}=live.current
        overlay=active?createOverlay(items[ids[0]],items[target]):null
        gesture=null;pointers.clear()
        fly(fit(false))
      },
      rotate:angle=>{if(overlay){overlay.angle=angle;request()}},
      nudge:(dx,dy)=>{
        if(!overlay)return
        overlay=placeOverlay(overlay,overlay.x+dx/cam.k,overlay.y+dy/cam.k)
        request()
      },
      focus:()=>fly(fit(false)),world:()=>fly(fit(true)),zoom:n=>{
        const [left,bottom]=reserved()
        fly(zoom(n,(w+left)/2,(h-bottom)/2))
      },findCountry:id=>{
      const item=items[id]
      if(!item||!w||!h)return
      const [left,bottom]=reserved()
      const next=cameraFor(world,[id],w,h,left,bottom)
      fly(next)
      const [sx,sy]=screen(next,w,h,[nearestX(item.center[0],next.x),item.center[1]])
      setPicked({id,...pickBox(sx+18,sy)})
    },clamp:()=>{
      if(!cam||!h)return
      const [,bottom]=reserved()
      const k=Math.max(cam.k,minScale(h,bottom))
      const y=clampY(cam.y,k,h,bottom)
      if(k!==cam.k||y!==cam.y){cam={...cam,y,k};dirty=true;request()}
    }}
    const observer=new ResizeObserver(resize)
    observer.observe(canvas);resize()
    return ()=>{
      disposed=true;controls.current=null;observer.disconnect()
      clearInterval(ripple);cancelAnimationFrame(frame)
      for(const [event,fn] of Object.entries(listeners))canvas.removeEventListener(event,fn)
    }
  },[atlas,reliefUrl,satelliteUrl])
  useEffect(()=>{controls.current?.updateStyle()},[atlas,reliefUrl,satelliteUrl,style,dark,showFlags])
  useEffect(()=>{
    controls.current?.resetOverlay(overlayActive)
    if(!ids.length||!target)setOverlayOn(false)
    if(overlayActive)surface.current?.focus({preventScroll:true})
    setStylesOpen(false);setSearchOpen(false)
  },[atlas,reliefUrl,satelliteUrl,selected,overlayActive,cinematic])
  useEffect(()=>{controls.current?.focus()},[viewKey,result.ratio>1,sheetHeight])
  useEffect(()=>{controls.current?.clamp()},[panelOpen])
  function closeOverlay(){
    setOverlayOn(false)
    requestAnimationFrame(()=>overlayButton.current?.focus({preventScroll:true}))
  }
  function moveOverlay(e){
    if(!overlayActive)return
    const step=e.shiftKey?20:4
    const delta={ArrowLeft:[-step,0],ArrowRight:[step,0],ArrowDown:[0,step],ArrowUp:[0,-step]}[e.key]
    if(delta){
      e.preventDefault();e.stopPropagation()
      controls.current.nudge(...delta)
    }
  }
  function jumpTo(id){
    setSearchOpen(false)
    setQuery('')
    document.activeElement?.blur?.()
    controls.current?.findCountry(id)
  }
  function quickPick(type,id){
    onPick(type,id)
    setSearchOpen(false)
    setQuery('')
    setPicked(null)
    document.activeElement?.blur?.()
  }
  return <section className={'atlas'+(dark?' atlas-dark':'')+(cinematic?' atlas-cinematic':'')+(overlayActive?' atlas-overlay':'')}
    style={{'--sheet-space':(sheetHeight??0)+'px'}} aria-label="Interactive map"
    onKeyDown={e=>{
      if(e.key!=='Escape')return
      if(overlayActive)closeOverlay()
      if(stylesOpen){setStylesOpen(false);stylesRef.current?.querySelector('button')?.focus()}
    }}>
    <canvas ref={surface} tabIndex={overlayActive?0:undefined} onKeyDown={moveOverlay}
      aria-label={overlayActive?'Move '+byId[ids[0]].name+' with arrow keys. Hold Shift for larger steps. Escape closes the overlay.':'Drag to pan, scroll to zoom, or select countries from the panel.'}/>
    {[[ids[0],'origin-tag'],[target,'target-tag']].map(([id,role])=>
      <div key={role} className={'tag '+role}>{id&&byId[id]&&<><img src={flags[id]} alt=""/><span>{byId[id].name}
        {population&&<small>{measure(byId[id])}</small>}</span></>}</div>)}
    <div className="atlas-toolbar">
    <div ref={searchRef} className={'map-search'+(searchOpen?' open':'')}>
      <label className="map-search-box paper">
        <Search size={16}/>
        <input type="search" value={query} placeholder="Find a country" aria-label="Find a country on the map"
          onFocus={()=>{setStylesOpen(false);setSearchOpen(true)}}
          onChange={e=>{setQuery(e.target.value);setSearchOpen(true)}}
          onKeyDown={e=>{
            if(e.key==='Escape'){setSearchOpen(false);e.currentTarget.blur()}
            else if(e.key==='ArrowDown'&&matches.length){e.preventDefault();setActiveIndex(i=>(i+1)%matches.length)}
            else if(e.key==='ArrowUp'&&matches.length){e.preventDefault();setActiveIndex(i=>(i-1+matches.length)%matches.length)}
            else if(e.key==='Enter'&&matches.length){e.preventDefault();jumpTo(matches[activeIndex]?.id||matches[0].id)}
          }}/>
        {query&&<button type="button" className="map-search-clear" aria-label="Clear search" onClick={()=>{setQuery('');setSearchOpen(true)}}><X size={14}/></button>}
      </label>
      {searchOpen&&<div className="map-search-menu paper" role="listbox" aria-label="Country search results">
        {!query.trim()&&<div className="map-search-label"><MapPin size={12}/>Small &amp; hard-to-click countries</div>}
        {matches.length?matches.map((c,idx)=><div key={c.id} className={'map-search-row'+(idx===activeIndex?' active':'')} role="option" aria-selected={idx===activeIndex}>
          <button type="button" className="map-search-hit" onClick={()=>jumpTo(c.id)} title={'Fly to '+c.name}>
            <img src={flags[c.id]} alt=""/>
            <span><b>{c.name}</b><small>{measure(c)}</small></span>
          </button>
          <div className="map-search-acts">
            <button type="button" title={'Pour from '+c.name} onClick={()=>quickPick('from',c.id)}>From</button>
            <button type="button" title={'Add '+c.name} disabled={ids.includes(c.id)||c.id===target} onClick={()=>quickPick('add',c.id)}>+</button>
            <button type="button" title={'Fill into '+c.name} onClick={()=>quickPick('to',c.id)}>Into</button>
          </div>
        </div>):<div className="map-search-empty">No matching countries</div>}
      </div>}
    </div>
    <div ref={stylesRef} className="atlas-styles">
      <button type="button" className="atlas-action paper" aria-label="Map styles" title="Map styles"
        aria-expanded={stylesOpen} onClick={()=>{setStylesOpen(!stylesOpen);setSearchOpen(false);setPicked(null)}}><Layers size={19}/></button>
      {stylesOpen&&<div className="atlas-options paper" role="group" aria-label="Map styles">
        {['terrain','minimal','satellite'].map(name=>
          <button type="button" key={name} aria-pressed={style===name} onClick={()=>{
            setStyle(name);setStylesOpen(false);stylesRef.current.querySelector('button').focus()
          }}>
            <i className={'atlas-swatch '+name}/>{name}{style===name&&<Check size={16}/>}
          </button>)}
        <label><input type="checkbox" checked={showFlags} onChange={e=>setShowFlags(e.target.checked)}/>Flags on zoom</label>
      </div>}
    </div>
    <button ref={overlayButton} type="button" className="atlas-action atlas-true paper" aria-label="True size overlay"
      disabled={!target||!ids[0]} title={target&&ids[0]?'True size overlay · Drag the first source over the destination':'Select a source and destination first'}
      onClick={()=>{setOverlayOn(true);setPicked(null);setTip(null)}}><Blend size={19}/><span>True size</span></button>
    </div>
    {overlayActive&&<Overlay key={selected} source={byId[ids[0]]} target={byId[target]} controls={controls} onClose={closeOverlay}/>}
    {style==='satellite'&&<div className="atlas-source" role="status">
      {satelliteState==='ready'?<a href="https://science.nasa.gov/earth/earth-observatory/blue-marble-next-generation/base-map/" target="_blank" rel="noreferrer">NASA Earth Observatory · Blue Marble</a>:'Loading satellite…'}
    </div>}
    {style!=='satellite'&&satelliteState==='failed'&&<button className="atlas-source" onClick={()=>setSatelliteState('idle')}>Satellite unavailable · Dismiss</button>}
    <div className="map-tools">
      <div><button title="Zoom in" onClick={()=>controls.current.zoom(1.6)}><Plus/></button>
        <button title="Zoom out" onClick={()=>controls.current.zoom(.625)}><Minus/></button></div>
      <div><button title="Fit selected countries" onClick={()=>controls.current.focus()}><Scan/></button>
        <button title="Whole world" onClick={()=>controls.current.world()}><Globe2/></button></div>
    </div>
    {tip&&!picked&&<div className="hover-tip" style={{left:Math.max(8,Math.min(innerWidth-206,tip.x+14)),top:Math.max(4,tip.y-67)}}>
      <b>{byId[tip.id].name}</b><br/>{measure(byId[tip.id])}</div>}
    {picked&&<div className="pick-map paper" style={{top:picked.y,left:picked.x}}>
      <b><img src={flags[picked.id]} alt=""/>{byId[picked.id].name}</b>
      <small>{measure(byId[picked.id])} · {population?'population':metric+' area'}</small>
      <div>{[['from','From'],['add','Add'],['to','Into']].map(([type,label])=>
        <button key={type} disabled={type==='add'&&(ids.includes(picked.id)||picked.id===target)}
          onClick={()=>{onPick(type,picked.id);setPicked(null)}}>{type==='add'?<PlusCircle/>:<ArrowRight/>}{label}</button>)}</div>
    </div>}
  </section>
}
