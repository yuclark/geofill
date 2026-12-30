import {useEffect,useRef,useState} from 'react'
import {Download,Link,Copy} from 'lucide-react'
import {byId} from '../lib/areas'
import {drawGroup} from '../lib/liquid'
import {area,percent,ratioText} from '../lib/engine'

export default function Share({pair,result}){
  const ref=useRef(null)
  const [url,setUrl]=useState('')
  const [status,setStatus]=useState('')
  const {ids,target,metric}=pair
  const source=ids.length===1?byId[ids[0]].name:ids.length+' countries'
  const name=byId[target].name
  useEffect(()=>{
    const ctx=ref.current.getContext('2d')
    ctx.fillStyle='#edf7fa';ctx.fillRect(0,0,1200,630)
    ctx.fillStyle='#b7d9e5'
    for(let x=12;x<1200;x+=22)for(let y=12;y<630;y+=22)ctx.fillRect(x,y,2,2)
    function text(label,x,y,size,color='#193046',width=420){
      ctx.font='700 '+size+'px Arial,sans-serif';ctx.fillStyle=color
      ctx.fillText(label,x,y,width)
    }
    text('GeoFill',54,66,39,'#204fe6')
    ctx.textAlign='right';text(metric==='land'?'LAND AREA':'TOTAL AREA',1146,60,22)
    ctx.textAlign='center'
    drawGroup(ctx,{x:48,y:95,w:442,h:290},ids,result,1,0,true)
    drawGroup(ctx,{x:710,y:95,w:442,h:290},[target],result,1,0,false)
    text('→',600,266,80)
    text(source,269,435,34);text(name,931,435,34)
    text(area(result.source),269,478,24,'#516979')
    text(area(result.target),931,478,24,'#516979')
    text(result.ratio>1?ratioText(result.ratio)+'× the area':percent(result.ratio)+' filled',600,580,70,'#204fe6',1080)
    setUrl(ref.current.toDataURL('image/png'))
  },[ids,target,metric,result,source,name])
  const offline=location.protocol==='file:'
  const link=new URL(location.href)
  link.search=new URLSearchParams({from:ids.join(','),to:target,area:metric})
  const description=ids.map(id=>byId[id].name).join(' + ')+ ' → '+name+' · '+percent(result.ratio)+' by '+metric+' area'
  async function copy(value){
    try{await navigator.clipboard.writeText(value);setStatus('Copied!')}
    catch{setStatus(value)}
  }
  return <>
    <canvas width="1200" height="630" ref={ref} aria-label="Result card"/>
    <a className="primary wide" href={url} download={'GeoFill-'+target+'.png'}><Download/>Save PNG</a>
    <button className="secondary wide" onClick={()=>copy(description)}><Copy/>Copy result</button>
    {!offline&&<button className="secondary wide" onClick={()=>copy(link.href)}><Link/>Copy comparison link</button>}
    <p role="status">{status||(offline?'Share the PNG or copy your result while offline.':'The link opens this comparison on the same host. Share the PNG while running locally.')}</p>
  </>
}
