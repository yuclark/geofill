'use client'

import {useLayoutEffect,useRef,useState} from 'react'
import {ArrowLeft,ArrowRight,X} from 'lucide-react'
import {clamp} from '../lib/engine'

const STEPS=[
  {
    selector:'.panel .choices',
    title:'Choose two countries',
    body:<>Under <strong>Pour from</strong>, select the country you want to measure. Under <strong>Fill into</strong>, choose the country to fill. You can also pick countries on the map.</>
  },
  {
    selector:'.panel .readout, .panel .actions',
    title:'Read the fill',
    body:<>Watch the fill or use <strong>Play fill</strong>. With <strong>Total area</strong> selected, <strong>50%</strong> means the first country covers half the second. <strong>2×</strong> means it could fill it twice.</>
  },
  {
    selector:'header nav button',
    title:'What if the borders stay intact?',
    body:<>Open <strong>Pack</strong> and follow its guide to fit whole country outlines inside another country. The outlines keep their shape, so gaps can remain.</>
  }
]

export default function Onboarding({onClose}){
  const [step,setStep]=useState(0)
  const [layout,setLayout]=useState({})
  const dialogRef=useRef(null)
  const cardRef=useRef(null)
  const current=STEPS[step]
  const last=step===STEPS.length-1

  useLayoutEffect(()=>{
    const dialog=dialogRef.current
    dialog.showModal()
    return ()=>dialog.close()
  },[])

  useLayoutEffect(()=>{
    const card=cardRef.current
    const target=last
      ?Array.from(document.querySelectorAll(current.selector)).find(button=>button.textContent.trim()==='Pack')
      :document.querySelector(current.selector)
    card.scrollTop=0
    card.querySelector('h2').focus({preventScroll:true})

    function measure(){
      const {innerWidth:w,innerHeight:h}=window
      const {offsetWidth:cw,offsetHeight:ch}=card
      const r=target?.getBoundingClientRect()
      const center={left:(w-cw)/2,top:(h-ch)/2}
      if(!r?.width||!r.height||r.top<0||r.bottom>h||r.left<0||r.right>w){
        setLayout({card:center})
        return
      }
      const rect={left:r.left-4,top:r.top-4,width:r.width+8,height:r.height+8}
      const left=clamp(r.left+(r.width-cw)/2,12,w-cw-12)
      const top=clamp(r.top+(r.height-ch)/2,12,h-ch-12)
      if(!last&&r.right+cw+32<=w)setLayout({rect,card:{left:r.right+20,top}})
      else if(r.bottom+ch+32<=h)setLayout({rect,card:{left,top:r.bottom+20}})
      else if(r.top>=ch+32)setLayout({rect,card:{left,top:r.top-ch-20}})
      else setLayout({card:center})
    }
    measure()
    const observer=new ResizeObserver(measure)
    observer.observe(card)
    if(target)observer.observe(target)
    window.addEventListener('resize',measure)
    document.addEventListener('scroll',measure,true)
    document.addEventListener('transitionend',measure)
    return ()=>{
      observer.disconnect()
      window.removeEventListener('resize',measure)
      document.removeEventListener('scroll',measure,true)
      document.removeEventListener('transitionend',measure)
    }
  },[current,last])

  return <dialog ref={dialogRef} className="tour" aria-label="Your first comparison" onCancel={onClose}
    onKeyDown={event=>{
      if(event.altKey||event.metaKey||event.ctrlKey)return
      if(event.key==='ArrowRight'&&!last)setStep(step+1)
      if(event.key==='ArrowLeft'&&step>0)setStep(step-1)
    }}>
    <div className="tour-scrim" onClick={onClose}/>
    {layout.rect&&<div className="tour-spotlight" style={layout.rect}/>}
    <div ref={cardRef} className="tour-card paper" style={layout.card}>
      <div className="tour-top">
        <span id="tour-progress">First comparison · {step+1} of {STEPS.length}</span>
        <button className="tour-close" aria-label="Close tour" onClick={onClose}><X/></button>
      </div>
      <div className="tour-body" key={step}>
        <h2 tabIndex={-1} aria-describedby="tour-progress tour-copy">{current.title}</h2>
        <p id="tour-copy">{current.body}</p>
      </div>
      <div className="tour-foot">
        {step>0?<button className="tour-skip" onClick={()=>setStep(step-1)}><ArrowLeft/>Back</button>
          :<button className="tour-skip" onClick={onClose}>Skip tour</button>}
        <div className="tour-nav">
          <button className="primary" onClick={()=>last?onClose():setStep(step+1)}>
            {last?'Back to map':<>Next<ArrowRight/></>}
          </button>
        </div>
      </div>
    </div>
  </dialog>
}
