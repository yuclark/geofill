import {area,clamp,number,percent,ratioText} from './engine.js'
import {drawGroup} from './liquid.js'
import {pairLabels} from './share.js'

export const videoDuration=6000
export const videoWidth=720,videoHeight=1280

export function videoType(){
  if(typeof MediaRecorder==='undefined'||typeof HTMLCanvasElement==='undefined'||
    !MediaRecorder.isTypeSupported||!HTMLCanvasElement.prototype.captureStream)return null
  return ['video/mp4;codecs=avc1.42E01F','video/mp4','video/webm;codecs=vp8','video/webm']
    .find(type=>MediaRecorder.isTypeSupported(type))
}

export function drawVideoFrame(ctx,pair,result,elapsed){
  const {source,destination,measure}=pairLabels(pair)
  const format=result.format||(pair.metric==='population'?number:area)
  // Hold the opening briefly and leave the last second for reading.
  const p=clamp((elapsed-350)/4650)
  const progress=p*p*(3-2*p)
  const time=elapsed/1000
  ctx.fillStyle='#edf7fa'
  ctx.fillRect(0,0,videoWidth,videoHeight)
  function label(text,x,y,size,color='#182c3f',width=612){
    ctx.font='700 '+size+'px Arial,sans-serif'
    ctx.fillStyle=color
    ctx.fillText(text,x,y,width)
  }
  ctx.textAlign='left'
  label('GeoFill',54,82,42,'#204fe6')
  ctx.textAlign='right'
  label(measure,666,80,30,'#465f75')
  ctx.textAlign='center'
  label(source,360,173,46)
  label(format(result.source),360,218,30,'#465f75')
  drawGroup(ctx,{x:60,y:238,w:600,h:290},pair.ids,result,progress,time,true)
  drawGroup(ctx,{x:60,y:682,w:600,h:340},[pair.target],result,progress,time,false)
  ctx.fillStyle='#d2e4f1'
  ctx.fillRect(60,642,600,8)
  ctx.fillStyle='#204fe6'
  ctx.fillRect(60,642,600*progress,8)
  const amount=progress*result.ratio
  label(result.ratio>1?ratioText(amount)+'×':percent(amount),360,610,84,'#204fe6')
  label(destination,360,1090,46)
  label(format(result.target),360,1136,30,'#465f75')
}

export async function recordVideo(pair,result,signal,onProgress){
  const mimeType=videoType()
  if(!mimeType)throw new Error('Video recording unavailable')
  const canvas=document.createElement('canvas')
  canvas.width=videoWidth
  canvas.height=videoHeight
  const ctx=canvas.getContext('2d')
  drawVideoFrame(ctx,pair,result,0)
  const stream=canvas.captureStream(30)
  let recorder,frame,timer,abort
  try{
    recorder=new MediaRecorder(stream,{mimeType,videoBitsPerSecond:5_000_000})
    const chunks=[]
    return await new Promise((resolve,reject)=>{
      abort=()=>reject(signal.reason)
      signal.addEventListener('abort',abort,{once:true})
      if(signal.aborted)return abort()
      recorder.ondataavailable=event=>{if(event.data.size)chunks.push(event.data)}
      recorder.onerror=event=>reject(event.error)
      recorder.onstop=()=>{
        if(!chunks.length)return reject(new Error('No frames recorded'))
        resolve(new Blob(chunks,{type:mimeType.split(';')[0]}))
      }
      recorder.start()
      const start=performance.now()
      let lastFrame=-1
      function render(now){
        try{
          const elapsed=clamp(now-start,0,videoDuration)
          // Avoid redrawing expensive copy grids at the display's refresh rate.
          const index=Math.floor(elapsed*30/1000)
          if(index!==lastFrame){
            lastFrame=index
            drawVideoFrame(ctx,pair,result,elapsed)
            onProgress(elapsed/videoDuration)
          }
          if(elapsed<videoDuration)frame=requestAnimationFrame(render)
        }catch(error){reject(error)}
      }
      frame=requestAnimationFrame(render)
      timer=setTimeout(()=>recorder.stop(),videoDuration)
    })
  }finally{
    clearTimeout(timer)
    cancelAnimationFrame(frame)
    if(abort)signal.removeEventListener('abort',abort)
    if(recorder?.state==='recording')recorder.stop()
    stream.getTracks().forEach(track=>track.stop())
  }
}
