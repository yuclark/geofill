import {useEffect,useRef,useState} from 'react'
import {Download,Link,Copy,Share2,Film} from 'lucide-react'
import {drawGroup} from '../lib/liquid'
import {area,number} from '../lib/engine'
import {pairLabels,pairPath,shareAmount} from '../lib/share'
import {recordVideo,videoType} from '../lib/video'
import Embed from './Embed'

const row={display:'grid',gridTemplateColumns:'repeat(auto-fit,minmax(132px,1fr))',gap:'0 10px'}

function FileActions({file,label,share}){
  const [url,setUrl]=useState('')
  useEffect(()=>{
    const href=URL.createObjectURL(file)
    setUrl(href)
    return ()=>URL.revokeObjectURL(href)
  },[file])
  const data={files:[file]}
  return <div style={row}>
    <a className="secondary wide" href={url} download={file.name}><Download/>Save {label}</a>
    {navigator.share&&navigator.canShare?.(data)&&
      <button className="secondary wide" onClick={()=>share(data)}><Share2/>Share {label}</button>}
  </div>
}

export default function Share({pair,result}){
  const ref=useRef(null)
  const recording=useRef(null)
  const [png,setPng]=useState(null)
  const [video,setVideo]=useState(null)
  const [canRecord]=useState(()=>Boolean(videoType()))
  const [progress,setProgress]=useState(null)
  const [status,setStatus]=useState('')
  const [manual,setManual]=useState('')
  const {ids,target,metric}=pair
  const {source,destination,measure,title}=pairLabels(pair)
  const offline=location.protocol==='file:'
  const link=offline?'':new URL(pairPath(pair),location.origin).href
  const description=title+' · '+measure+' · '+shareAmount(result.ratio)
  const native=typeof navigator.share==='function'
  const filename='GeoFill-'+target+'-'+metric

  useEffect(()=>{
    let active=true
    const ctx=ref.current.getContext('2d')
    const format=result.format||(metric==='population'?number:area)
    ctx.fillStyle='#edf7fa';ctx.fillRect(0,0,1200,630)
    ctx.fillStyle='#b7d9e5'
    for(let x=12;x<1200;x+=22)for(let y=12;y<630;y+=22)ctx.fillRect(x,y,2,2)
    function text(label,x,y,size,color='#193046',width=420){
      ctx.font='700 '+size+'px Arial,sans-serif';ctx.fillStyle=color
      ctx.fillText(label,x,y,width)
    }
    ctx.textAlign='left';text('GeoFill',54,66,39,'#204fe6')
    ctx.textAlign='right';text(measure,1146,60,28)
    ctx.textAlign='center'
    drawGroup(ctx,{x:48,y:95,w:442,h:290},ids,result,1,0,true)
    drawGroup(ctx,{x:710,y:95,w:442,h:290},[target],result,1,0,false)
    text('→',600,266,80)
    text(source,269,435,34);text(destination,931,435,34)
    text(format(result.source),269,478,26,'#516979')
    text(format(result.target),931,478,26,'#516979')
    text(shareAmount(result.ratio)+(result.ratio>1?' the '+(metric==='population'?'population':'area'):' filled'),600,580,70,'#204fe6',1080)
    ref.current.toBlob(blob=>{
      if(active&&blob)setPng(new File([blob],filename+'.png',{type:blob.type}))
    })
    return ()=>{active=false}
  },[ids,target,metric,result,source,destination,measure,filename])

  useEffect(()=>{
    const stop=()=>{if(document.hidden)recording.current?.abort()}
    document.addEventListener('visibilitychange',stop)
    return ()=>{
      document.removeEventListener('visibilitychange',stop)
      recording.current?.abort()
    }
  },[])

  async function copy(value,message){
    setManual('')
    try{await navigator.clipboard.writeText(value);setStatus(message)}
    catch{setManual(value);setStatus('Select and copy the text below.')}
  }
  async function share(data){
    setStatus('')
    setManual('')
    try{await navigator.share(data)}
    catch(error){
      if(error.name==='AbortError')return
      if(data.files)setStatus('Couldn’t share the file. Save it and attach it instead.')
      else await copy(link||description,link?'Sharing unavailable. Link copied.':'Result copied.')
    }
  }
  async function exportVideo(){
    const controller=new AbortController()
    recording.current=controller
    setManual('')
    setStatus('')
    setProgress(0)
    try{
      const blob=await recordVideo(pair,result,controller.signal,p=>setProgress(Math.floor(p*100)))
      const extension=blob.type==='video/mp4'?'mp4':'webm'
      setVideo(new File([blob],filename+'.'+extension,{type:blob.type}))
      setStatus('Your 6-second portrait video is ready.')
    }catch{
      setStatus(controller.signal.aborted?'Recording stopped. Keep this tab open to try again.':'Video export failed. Try again or save the PNG.')
    }finally{
      recording.current=null
      setProgress(null)
    }
  }

  return <>
    <canvas width="1200" height="630" ref={ref} aria-label={description}/>
    {native&&<button className="primary wide" onClick={()=>share({title:'GeoFill',text:description,...(link&&{url:link})})}>
      <Share2/>Share {link?'comparison':'result'}
    </button>}
    <div style={row}>
      {link&&<button className={(native?'secondary':'primary')+' wide'} onClick={()=>copy(link,'Comparison link copied.')}><Link/>Copy link</button>}
      <button className={(!native&&offline?'primary':'secondary')+' wide'} onClick={()=>copy(description,'Result copied.')}><Copy/>Copy result</button>
    </div>
    {png&&<FileActions file={png} label="PNG" share={share}/>}
    {video?<FileActions file={video} label="video" share={share}/>:canRecord?
      <button className="secondary wide" onClick={exportVideo} disabled={progress!==null}>
        <Film/>{progress===null?'Export 6s video · 9:16':'Recording… '+progress+'%'}
      </button>:<p>This browser can save images only.</p>}
    {link&&<Embed pair={pair} copy={copy}/>}
    <p role="status">{status||(offline?'Links and embeds require the online app.':['localhost','127.0.0.1'].includes(location.hostname)&&'Local links only work on this device.')}</p>
    {manual&&<textarea readOnly aria-label="Copy manually" value={manual} autoFocus onFocus={e=>e.target.select()} style={{width:'100%'}}/>}
  </>
}
