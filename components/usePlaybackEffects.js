import {useEffect,useRef,useState} from 'react'

export function usePlaybackEffects({playing,progress,result,reduced,sound}){
  const audio=useRef(null)
  const previous=useRef(1)
  const active=useRef(false)
  const [burst,setBurst]=useState(0)
  const lastSplash=useRef(-Infinity)
  function enable(){
    if(!window.AudioContext)return
    audio.current??=new AudioContext()
    audio.current.resume().catch(()=>{})
  }
  useEffect(()=>()=>{audio.current?.close()},[])
  useEffect(()=>{
    const ctx=audio.current
    if(!playing||!sound||!ctx)return
    // A narrow band of moving noise under the falling drops.
    const buffer=ctx.createBuffer(1,ctx.sampleRate,ctx.sampleRate)
    const samples=buffer.getChannelData(0)
    for(let i=0;i<samples.length;i++)samples[i]=Math.random()*2-1
    const stream=ctx.createBufferSource(),filter=ctx.createBiquadFilter(),gain=ctx.createGain()
    stream.buffer=buffer
    stream.loop=true
    filter.type='bandpass'
    filter.frequency.value=950
    gain.gain.value=.045
    stream.connect(filter).connect(gain).connect(ctx.destination)
    stream.start()
    const timer=setInterval(()=>filter.frequency.setTargetAtTime(600+Math.random()*1100,ctx.currentTime,.04),110)
    return ()=>{
      clearInterval(timer)
      gain.gain.setTargetAtTime(0,ctx.currentTime,.01)
      stream.stop(ctx.currentTime+.05)
    }
  },[playing,sound])
  useEffect(()=>{
    const prev=previous.current
    previous.current=progress
    const running=active.current
    active.current=playing
    if(!running||progress<=prev)return
    const finished=progress===1
    if(finished&&!reduced&&result.parts.length>1&&Math.abs(result.ratio-1)<=.01)setBurst(n=>n+1)
    const ctx=audio.current
    if(!sound||!ctx)return
    function drop(frequency,delay=0){
      const tone=ctx.createOscillator(),gain=ctx.createGain()
      const start=ctx.currentTime+delay
      tone.frequency.setValueAtTime(frequency,start)
      tone.frequency.exponentialRampToValueAtTime(frequency*1.45,start+.075)
      gain.gain.setValueAtTime(.055,start)
      gain.gain.exponentialRampToValueAtTime(.0001,start+.22)
      tone.connect(gain).connect(ctx.destination)
      tone.start(start)
      tone.stop(start+.23)
    }
    if(finished){drop(440);drop(660,.11);drop(880,.22)}
    else if(ctx.currentTime-lastSplash.current>.18&&
      (Math.floor(progress*result.ratio)>Math.floor(prev*result.ratio)||ctx.currentTime-lastSplash.current>.55)){
      drop(240+Math.random()*160)
      lastSplash.current=ctx.currentTime
    }
  },[playing,progress,result,reduced,sound])
  return {burst,enable}
}
