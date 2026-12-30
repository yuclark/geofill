'use client'

import {useEffect, useRef, useState} from 'react'
import {Plus,Minus,Scan,Globe2,ArrowRight,PlusCircle} from 'lucide-react'
import {cameraFor,drawAtlas,drawSelection,locate,makeWorld,screen} from '../lib/cartography'
import {route} from '../lib/route'
import {area,clamp} from '../lib/engine'
import {byId} from '../lib/areas'
import flags from '../lib/flags'

function cameraBounds(w,h){
  const panel=document.querySelector('.panel')
  if(!panel)return [0,0]
  if(w<=740&&(!matchMedia('(max-height:480px) and (orientation:landscape)').matches||panel.classList.contains('mini')))return [0,Math.min(panel.offsetHeight+16,h*.65)]
  return [panel.offsetWidth+32,0]
}

export default function Atlas({atlas,reliefUrl,ids,target,progress,result,metric,reduced,onPick,viewKey}){
  const surface=useRef(null), controls=useRef(null)
  const [tip,setTip]=useState(null)
  const [picked,setPicked]=useState(null)
  const live=useRef({})
  const selected=[...ids,target].join(',')
  useEffect(()=>{
    live.current={progress,result,ids,target,reduced}
    controls.current?.request()
  },[progress,result,ids,target,reduced])
  useEffect(()=>{
    const canvas=surface.current
    const ctx=canvas.getContext('2d')
    const base=document.createElement('canvas')
    const hit=document.createElement('canvas').getContext('2d')
    const world=makeWorld(atlas)
    const items=Object.fromEntries(world.map(item=>[item.id,item]))
    const relief=new Image()
    let cam,move,w,h,dpr,frame=0,dirty=true,hover,gesture,disposed=false,last=0
    const pointers=new Map()
    const names=[canvas.parentElement.querySelector('.origin-tag'),canvas.parentElement.querySelector('.target-tag')]
    const motion=()=>live.current.reduced
    const request=()=>{if(!frame&&!disposed)frame=requestAnimationFrame(draw)}
    relief.onload=()=>{dirty=true;request()}
    relief.src=reliefUrl
    const fit=all=>{
      const {ids,target}=live.current
      return cameraFor(world,all?[]:[...ids,target],w,h,...cameraBounds(w,h))
    }
    const resize=()=>{
      w=canvas.clientWidth;h=canvas.clientHeight;dpr=Math.min(devicePixelRatio,2)
      if(!w||!h)return
      base.width=canvas.width=Math.round(w*dpr);base.height=canvas.height=Math.round(h*dpr)
      cam=fit(false);move=null;dirty=true;request()
    }
    function fly(next){
      move={from:cam,to:next,start:performance.now()}
      dirty=true;setTip(null);setPicked(null);hover=null;request()
    }
    function zoom(factor,x=w/2,y=h/2){
      const k=clamp(cam.k*factor,Math.min(w/365,h/154),4800)
      const next={x:cam.x+(x-w/2)*(1/cam.k-1/k),y:cam.y+(y-h/2)*(1/cam.k-1/k),k}
      return next
    }
    const find=(x,y)=>locate(hit,world,cam,w,h,x,y)
    function placeTag(el,item,top){
      const b=item.focus
      const [x,y]=screen(cam,w,h,[item.center[0],top?b.y:b.y+b.h])
      const visible=x>0&&x<w&&y>-5&&y<h+5
      el.style.visibility=visible?'visible':'hidden'
      el.style.left=clamp(x,el.offsetWidth/2+6,w-el.offsetWidth/2-6)+'px'
      el.style.top=(top?y-8:y+8)+'px'
      el.classList.toggle('above',top)
    }
    function draw(now){
      frame=0
      if(!w||!h||disposed)return
      const {ids,target,result,progress}=live.current
      if(move){
        const {from,to,start}=move
        const p=motion()?1:1-(1-clamp((now-start)/560))**3
        cam={x:from.x+(to.x-from.x)*p,y:from.y+(to.y-from.y)*p,k:from.k*(to.k/from.k)**p}
        dirty=true
        if(p>=1)move=null
      }
      if(dirty){
        const bg=base.getContext('2d')
        bg.setTransform(dpr,0,0,dpr,0,0)
        drawAtlas(bg,world,cam,w,h,[...ids,target],relief.naturalWidth?relief:null)
        const first=items[ids[0]],dest=items[target],above=first.center[1]<dest.center[1]
        placeTag(names[0],first,above);placeTag(names[1],dest,!above)
        dirty=false
      }
      ctx.setTransform(dpr,0,0,dpr,0,0)
      ctx.drawImage(base,0,0,w,h)
      const time=motion()?0:now/1000
      drawSelection(ctx,world,cam,w,h,{ids,target,result,progress,hover,time})
      if(ids.length===1)route(ctx,cam,w,h,items[ids[0]],items[target],progress,time)
      last=now
      if(move)request()
    }
    const ripple=setInterval(()=>{if(!motion()&&document.visibilityState==='visible'&&performance.now()-last>28)request()},50)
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
      gesture={x:e.offsetX,y:e.offsetY,cam,moved:pointers.size>1}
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
          cam={...cam,x:clamp(gesture.cam.x-dx/cam.k,-180,180),y:clamp(gesture.cam.y-dy/cam.k,-73,73)}
        }
        dirty=true;request()
      }else if(e.pointerType!=='touch'){
        hover=find(x,y)
        canvas.style.cursor=hover?'pointer':'grab'
        setTip(hover?{id:hover,x,y}:null)
        request()
      }
    }
    function up(e){
      if(!pointers.has(e.pointerId))return
      pointers.delete(e.pointerId)
      if(pointers.size){
        gesture={...pointers.values().next().value,cam,moved:true}
        return
      }
      if(!gesture?.moved&&e.type==='pointerup'){
        const x=e.offsetX,y=e.offsetY,id=find(x,y)
        if(id){
          const [left,bottom]=cameraBounds(w,h)
          setPicked({id,x:clamp(x,Math.min(w-267,left+12),w-267),y:clamp(y-60,8,h-bottom-130)})
        }
      }
      gesture=null
    }
    function leave(){setTip(null);hover=null;request()}
    const listeners={wheel,pointerdown:down,pointermove:drag,pointerup:up,pointercancel:up,pointerleave:leave}
    for(const [event,fn] of Object.entries(listeners))canvas.addEventListener(event,fn,{passive:false})
    controls.current={request,focus:()=>fly(fit(false)),world:()=>fly(fit(true)),zoom:n=>fly(zoom(n))}
    const observer=new ResizeObserver(resize)
    observer.observe(canvas);resize()
    return ()=>{
      disposed=true;controls.current=null;observer.disconnect()
      clearInterval(ripple);cancelAnimationFrame(frame)
      for(const [event,fn] of Object.entries(listeners))canvas.removeEventListener(event,fn)
    }
  },[atlas,reliefUrl])
  useEffect(()=>{controls.current?.focus()},[selected,viewKey,result.ratio>1])
  return <section className="atlas" aria-label="Interactive map">
    <canvas ref={surface} aria-label="Drag to pan, scroll to zoom, or select countries from the panel."/>
    {[[ids[0],'origin-tag'],[target,'target-tag']].map(([id,role])=>
      <div key={role} className={'tag '+role}><img src={flags[id]} alt=""/>{byId[id].name}</div>)}
    <div className="map-tools">
      <div><button title="Zoom in" onClick={()=>controls.current.zoom(1.6)}><Plus/></button>
        <button title="Zoom out" onClick={()=>controls.current.zoom(.625)}><Minus/></button></div>
      <div><button title="Fit selected countries" onClick={()=>controls.current.focus()}><Scan/></button>
        <button title="Whole world" onClick={()=>controls.current.world()}><Globe2/></button></div>
    </div>
    {tip&&!picked&&<div className="hover-tip" style={{left:Math.max(8,Math.min(innerWidth-206,tip.x+14)),top:Math.max(4,tip.y-67)}}>
      <b>{byId[tip.id].name}</b><br/>{area(byId[tip.id][metric])}</div>}
    {picked&&<div className="pick-map paper" style={{top:picked.y,left:picked.x}}>
      <b><img src={flags[picked.id]} alt=""/>{byId[picked.id].name}</b>
      <small>{area(byId[picked.id][metric])} · {metric} area</small>
      <div>{[['from','From'],['add','Add'],['to','Into']].map(([type,label])=>
        <button key={type} disabled={type==='add'&&(ids.includes(picked.id)||picked.id===target)}
          onClick={()=>{onPick(type,picked.id);setPicked(null)}}>{type==='add'?<PlusCircle/>:<ArrowRight/>}{label}</button>)}</div>
    </div>}
  </section>
}
