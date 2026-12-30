import {useEffect,useRef,useState} from 'react'

export default function useSheet(panelOpen,step,setStep,move,fullScreen){
  const panel=useRef(null)
  const start=useRef(null)
  const [height,setHeight]=useState()
  useEffect(()=>{
    const el=panel.current
    if(!el)return
    const measure=()=>{
      const mobile=matchMedia('(max-width:740px) and (min-height:481px), (max-width:740px) and (orientation:portrait)').matches
      setHeight(mobile?(panelOpen?el.offsetHeight+parseFloat(getComputedStyle(el).bottom):64):undefined)
    }
    const observer=new ResizeObserver(measure)
    observer.observe(el)
    window.addEventListener('resize',measure)
    measure()
    return ()=>{observer.disconnect();window.removeEventListener('resize',measure)}
  },[panelOpen,fullScreen])
  useEffect(()=>{if(panel.current)panel.current.scrollTop=0},[step])
  function begin(e){
    if(e.touches.length!==1||e.target.closest('input, select, button:not(.sheet-handle)'))return
    const {clientX:x,clientY:y}=e.touches[0]
    start.current={x,y,handle:!!e.target.closest('.sheet-handle')}
  }
  function end(e){
    const origin=start.current
    start.current=null
    if(!origin||e.touches.length)return
    const touch=e.changedTouches[0]
    const dx=touch.clientX-origin.x,dy=touch.clientY-origin.y
    if(Math.abs(dx)>45&&Math.abs(dx)>Math.abs(dy)*1.5)move(dx<0?1:-1)
    else if(origin.handle&&Math.abs(dy)>24)setStep(Math.max(0,Math.min(2,step-Math.sign(dy))))
  }
  return {panel,height,gestures:{onTouchStart:begin,onTouchEnd:end,onTouchCancel:()=>{start.current=null}}}
}
