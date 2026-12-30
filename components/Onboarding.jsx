'use client'

import {useEffect,useLayoutEffect,useRef,useState} from 'react'
import {ArrowLeft,ArrowRight,Globe2,Sparkles,Trophy,Waves,X} from 'lucide-react'
import {clamp} from '../lib/engine'

const STEPS=[
  {
    id:'pour',
    selector:'.panel',
    icon:Waves,
    accent:'blue',
    title:'Pour one country into another',
    body:'Pick a source and destination in this panel—or click any country directly on the map—to see how much area it fills.',
    hint:'Use + Combine to mix multiple countries, or click × to hide the panel for a full-screen map.'
  },
  {
    id:'globe',
    selector:'.map-tools',
    icon:Globe2,
    accent:'teal',
    title:'Explore a seamless, endless globe',
    body:'Drag infinitely east or west with no borders, scroll or pinch to zoom, and use these controls to fit your pair or view the globe.',
    hint:'Use the top-right search bar to fly directly to tiny countries like Vatican City, Monaco, or Singapore.'
  },
  {
    id:'modes',
    selector:'header nav',
    icon:Trophy,
    accent:'orange',
    title:'Compare silhouettes & play challenges',
    body:'Switch to Compare to view overflow copies side by side, test your geography instincts in Challenges, or Share a result card.',
    hint:'You can reopen this guide anytime from Explorer settings in the top right.'
  }
]

export default function Onboarding({onClose}){
  const [step,setStep]=useState(0)
  const [rect,setRect]=useState(null)
  const [viewport,setViewport]=useState({w:1280,h:800})
  const [cardH,setCardH]=useState(356)
  const cardRef=useRef(null)
  const current=STEPS[step]
  const Icon=current.icon
  const last=step===STEPS.length-1

  useLayoutEffect(()=>{
    function measure(){
      const w=window.innerWidth,h=window.innerHeight
      setViewport({w,h})
      if(cardRef.current){
        const nextH=cardRef.current.offsetHeight
        if(nextH>0)setCardH(nextH)
      }
      const el=document.querySelector(current.selector)
      if(!el){setRect(null);return}
      const r=el.getBoundingClientRect()
      if(!r.width||!r.height){setRect(null);return}
      const pad=current.id==='modes'?6:8
      setRect({
        left:Math.max(4,r.left-pad),
        top:Math.max(4,r.top-pad),
        width:Math.min(w-8,r.width+pad*2),
        height:Math.min(h-8,r.height+pad*2),
        radius:current.id==='pour'?25:16
      })
    }
    measure()
    window.addEventListener('resize',measure)
    const ro=typeof ResizeObserver!=='undefined'&&cardRef.current?new ResizeObserver(measure):null
    if(ro&&cardRef.current)ro.observe(cardRef.current)
    const timer=setTimeout(measure,120)
    return ()=>{window.removeEventListener('resize',measure);ro?.disconnect();clearTimeout(timer)}
  },[current.selector,current.id])

  useEffect(()=>{
    function onKey(e){
      if(e.key==='Escape')onClose()
      else if(e.key==='ArrowRight')setStep(s=>Math.min(STEPS.length-1,s+1))
      else if(e.key==='ArrowLeft')setStep(s=>Math.max(0,s-1))
    }
    window.addEventListener('keydown',onKey)
    return ()=>window.removeEventListener('keydown',onKey)
  },[onClose])

  const cardW=Math.min(368,viewport.w-24)
  const margin=viewport.w<=740?14:20
  const maxTop=Math.max(12,viewport.h-cardH-margin)
  const minTop=Math.min(viewport.w<=740?12:84,maxTop)
  let cardStyle
  if(viewport.w<=740){
    const left=(viewport.w-cardW)/2
    let top=clamp((viewport.h-cardH)/2,12,maxTop)
    if(rect){
      if(current.id==='pour'&&rect.top>cardH+24)top=clamp(rect.top-cardH-14,12,maxTop)
      else if(current.id!=='pour')top=clamp(rect.top+rect.height+14,12,maxTop)
    }
    cardStyle={left,top,width:cardW}
  }else if(!rect){
    cardStyle={left:(viewport.w-cardW)/2,top:clamp((viewport.h-cardH)/2,16,maxTop),width:cardW}
  }else if(current.id==='pour'){
    cardStyle={left:clamp(rect.left+rect.width+20,16,viewport.w-cardW-16),top:clamp(rect.top,minTop,maxTop),width:cardW}
  }else if(current.id==='globe'){
    cardStyle={left:clamp(rect.left-cardW-20,16,viewport.w-cardW-16),top:clamp(rect.top+rect.height-cardH,minTop,maxTop),width:cardW}
  }else{
    cardStyle={left:clamp(rect.left+rect.width/2-cardW/2,16,viewport.w-cardW-16),top:clamp(rect.top+rect.height+16,minTop,maxTop),width:cardW}
  }

  return <div className="tour" role="dialog" aria-modal="true" aria-labelledby="tour-title">
    <div className="tour-scrim" onClick={onClose}/>
    {rect&&<div className="tour-spotlight" style={{
      left:rect.left,top:rect.top,width:rect.width,height:rect.height,borderRadius:rect.radius
    }}/>}
    <div ref={cardRef} className="tour-card paper" style={cardStyle}>
      <div className="tour-top">
        <span className="tour-badge"><Sparkles size={13}/>Quick tour · {step+1} of {STEPS.length}</span>
        <button className="tour-close" aria-label="Close tour" title="Close tour" onClick={onClose}><X size={16}/></button>
      </div>
      <div className="tour-body" key={current.id}>
        <div className={'tour-icon '+current.accent}><Icon size={20}/></div>
        <h2 id="tour-title">{current.title}</h2>
        <p>{current.body}</p>
        <div className="tour-hint">{current.hint}</div>
      </div>
      <div className="tour-dots" role="tablist" aria-label="Tour steps">
        {STEPS.map((s,i)=><button key={s.id} role="tab" aria-selected={i===step} aria-label={'Step '+(i+1)+': '+s.title}
          className={i===step?'active':''} onClick={()=>setStep(i)}/>)}
      </div>
      <div className="tour-foot">
        <button className="tour-skip" onClick={onClose}>Skip</button>
        <div className="tour-nav">
          {step>0&&<button className="secondary" onClick={()=>setStep(step-1)}><ArrowLeft size={16}/>Back</button>}
          <button className="primary" onClick={()=>last?onClose():setStep(step+1)}>
            {last?'Start exploring':<>Next<ArrowRight size={16}/></>}
          </button>
        </div>
      </div>
    </div>
  </div>
}
