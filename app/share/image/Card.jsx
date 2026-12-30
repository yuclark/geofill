import atlas from '../../../public/atlas.json'
import {area,bounds,number,silhouette} from '../../../lib/engine'
import {pairLabels,shareAmount} from '../../../lib/share'

// Fit each outline independently, just like the app's Compare view.
function mapImage(ids,color){
  const cols=Math.ceil(Math.sqrt(ids.length)),rows=Math.ceil(ids.length/cols)
  const width=400/cols,height=280/rows
  const paths=ids.map((id,i)=>{
    const rings=silhouette(atlas[id])
    const box=bounds(rings)
    const scale=.9*Math.min(width/box.w,height/box.h)
    const row=Math.floor(i/cols)
    const rowSize=Math.min(cols,ids.length-row*cols)
    const x=width*(i%cols+(cols-rowSize)/2)+(width-scale*box.w)/2
    const y=height*row+(height-scale*box.h)/2
    const d=rings.map(ring=>'M'+ring.map(([a,b])=>
      (x+(a-box.x)*scale).toFixed(1)+','+(y+(b-box.y)*scale).toFixed(1)
    ).join(' ')+'Z').join('')
    return `<path d="${d}" fill-rule="evenodd"/>`
  })
  const svg=`<svg xmlns="http://www.w3.org/2000/svg" width="400" height="280" fill="${color}">${paths.join('')}</svg>`
  return 'data:image/svg+xml;base64,'+Buffer.from(svg).toString('base64')
}

export default function Card({pair,result}){
  const {source,destination,measure}=pairLabels(pair)
  const format=pair.metric==='population'?number:area
  const amount=result?shareAmount(result.ratio):'vs'
  function side(ids,name,value,color){
    return <div style={{display:'flex',flexDirection:'column',alignItems:'center',width:430}}>
      <img src={mapImage(ids,color)} width={370} height={259} alt=""/>
      <div style={{display:'flex',height:100,alignItems:'center',textAlign:'center',fontSize:name.length>19?34:40}}>{name}</div>
      {result&&<div style={{fontSize:27,color:'#465f75'}}>{format(value)}</div>}
    </div>
  }
  return <div style={{display:'flex',flexDirection:'column',width:'100%',height:'100%',background:'#edf7fa',color:'#182c3f',padding:'38px 56px'}}>
    <div style={{display:'flex',alignItems:'center',justifyContent:'space-between',paddingBottom:22,borderBottom:'2px solid #c4dce8'}}>
      <div style={{display:'flex',fontSize:50,letterSpacing:-2}}>Geo<span style={{color:'#204fe6'}}>Fill</span></div>
      <div style={{fontSize:31}}>{measure}</div>
    </div>
    <div style={{display:'flex',marginTop:25,justifyContent:'space-between'}}>
      {side(pair.ids,source,result?.source,'#204fe6')}
      {side([pair.target],destination,result?.target,'#e75d29')}
    </div>
    <div style={{display:'flex',position:'absolute',top:235,left:450,width:300,height:100,alignItems:'center',justifyContent:'center',fontSize:Math.min(76,470/amount.length),color:'#204fe6'}}>{amount}</div>
  </div>
}
