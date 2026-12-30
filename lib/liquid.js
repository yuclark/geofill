import { bounds, measure, silhouette, copyCount, copyFill, gridLayout, clamp, number, percent } from './engine.js'
import { contributions, remaining, copyLayers, population, spill } from './pour-effects.js'

let atlas
export async function loadAtlas(bundledAtlas) {
  if(bundledAtlas) atlas=bundledAtlas
  if(atlas)return atlas
  const response=await fetch('/atlas.json')
  if(!response.ok) throw new Error('Map data unavailable')
  atlas=await response.json()
  return atlas
}

export function makeShape(rings) {
  const box=bounds(rings)
  const path=new Path2D()
  for(const ring of rings) {
    path.moveTo(...ring[0])
    for(let i=1;i<ring.length;i++) path.lineTo(...ring[i])
    path.closePath()
  }
  return {box,path,rings}
}

const shapes=new Map()
export function countryShape(id) {
  if(!shapes.has(id)) shapes.set(id, makeShape(silhouette(atlas[id])))
  return shapes.get(id)
}

export function fit(canvas) {
  const {clientWidth:w,clientHeight:h}=canvas
  const maxDpr=w>0&&w<=500?1.5:2
  const ratio=Math.min(devicePixelRatio||1,maxDpr)
  if(canvas.width!==Math.round(w*ratio)||canvas.height!==Math.round(h*ratio)){
    canvas.width=Math.round(w*ratio)
    canvas.height=Math.round(h*ratio)
  }
  const ctx=canvas.getContext('2d')
  ctx.setTransform(ratio,0,0,ratio,0,0)
  ctx.clearRect(0,0,w,h)
  return {ctx,w,h,ratio}
}

function water(ctx,shape,layers,time,scale,detailed) {
  const {x,y,w,h}=shape.box
  const fill=layers.at(-1).top
  const flat=layers.length===1&&fill===1
  let wave
  if(!flat){
    shape.gauge ??= measure(shape.rings,shape.box)
    const n=shape.gauge.resolution
    wave=shape.wave??=new Float64Array(n)
    const amplitude=Math.min(5/scale,h*.026,w*.04)
    for(let i=0;i<n;i++){
      const a=(i+.5)/n*15
      wave[i]=amplitude*(Math.sin(a+time*1.8)+.5*Math.cos(a*1.7-time*1.3)+.22*Math.sin(a*.63+time*2))
    }
  }

  // Paint from the top layer down. The same displacement at every boundary
  // keeps thin layers from crossing, and each level solves for cumulative area.
  const levels=layers.map(({top})=>top===1?y:shape.gauge.surface(top,wave))
  for(let k=layers.length-1;k>=0;k--){
    const {top,color}=layers[k]
    const level=levels[k],base=k?levels[k-1]:y+h
    ctx.beginPath()
    if(top===1) ctx.rect(x,y,w,h)
    else {
      ctx.moveTo(x,y+h)
      ctx.lineTo(x,level+wave[0])
      for(let i=0;i<wave.length;i++) ctx.lineTo(x+w*(i+.5)/wave.length,level+wave[i])
      ctx.lineTo(x+w,level+wave.at(-1))
      ctx.lineTo(x+w,y+h)
      ctx.closePath()
    }
    ctx.fillStyle=color
    ctx.fill()
    if(k===layers.length-1) ctx.clip()
    if(!detailed) continue
    const sheen=ctx.createLinearGradient(0,level,0,base)
    sheen.addColorStop(0,'#ffffff66')
    sheen.addColorStop(.32,'#ffffff08')
    sheen.addColorStop(1,'#061e663f')
    ctx.fillStyle=sheen
    ctx.fill()
    if(top<1){
      ctx.strokeStyle='#ecffffae'
      ctx.lineWidth=1.35/scale
      ctx.stroke()
    }
  }
  if(!detailed) return
  const depth=y+h-levels.at(-1)
  ctx.fillStyle='#eaffff88'
  ctx.beginPath()
  for(let i=0;i<Math.min(100,w*h*scale*scale/310);i++){
    const px=x+w*((i*71.91)%103)/103
    const py=y+h-(i*.381+time*(.033+.009*(i%5)))%1*depth
    const r=(.55+(i%4)*.35)/scale
    ctx.moveTo(px+r,py)
    ctx.arc(px,py,r,0,Math.PI*2)
  }
  ctx.fill()
}

export function paint(ctx,shape,scale,fill,time,source=false,glow=true,strokeScale=1,options={}) {
  const {path}=shape
  const {comparison={},sourceIndex=0,copyIndex=0}=options
  const parts=options.parts??contributions(comparison)
  const part=source&&parts[sourceIndex]
  const dots=comparison.metric==='population'
  if(part) fill=remaining(part,comparison.overallProgress??options.progress??1-fill)
  ctx.save()
  ctx.lineJoin='round'
  if(strokeScale>=.45){
    ctx.lineWidth=((glow?5:3.6)*strokeScale)/scale
    ctx.strokeStyle='#fffff8'
    ctx.stroke(path)
  }
  ctx.fillStyle=source?'#eaf2ff':dots?'#fff1df':'#ffb586'
  ctx.fill(path,'evenodd')
  ctx.save()
  ctx.clip(path,'evenodd')
  if(part){
    ctx.fillStyle=part.color
    ctx.globalAlpha=.16
    ctx.fill(path,'evenodd')
    ctx.globalAlpha=1
  }
  if(fill>0){
    const layers=source||!parts.length?[{top:fill,color:part?.color??'#158aff'}]:
      copyLayers(parts,comparison.copyIndex??copyIndex,fill)
    if(dots) population(ctx,shape,layers,time,scale)
    else water(ctx,shape,layers,time,scale,strokeScale>=.6)
  }
  ctx.restore()
  ctx.strokeStyle=source?part?.color??'#173bb6':'#b84b1b'
  ctx.lineWidth=((glow?2:1.65)*strokeScale)/scale
  ctx.stroke(path)
  ctx.restore()
}

function drawCell(ctx,shape,x,y,w,h,fill,time,source,label,options) {
  const b=shape.box
  const scale=Math.min(w/b.w,h/b.h)
  if(scale<=0) return
  const strokeScale=clamp(Math.min(w,h)/48,.32,1)
  ctx.save()
  ctx.translate(x+w/2,y+h/2)
  ctx.scale(scale,scale)
  ctx.translate(-b.x-b.w/2,-b.y-b.h/2)
  paint(ctx,shape,scale,fill,time,source,w>90,strokeScale,options)
  ctx.restore()
  if(label) {
    ctx.fillStyle='#28384c'
    ctx.textAlign='center'
    ctx.font='600 '+(w<105?11:13)+'px "Segoe UI",sans-serif'
    if(options.wrap){
      ctx.strokeStyle='#edf5f8'
      ctx.lineWidth=4
      ctx.strokeText(label,x+w/2,y+h+17,w)
    }
    ctx.fillText(label,x+w/2,y+h+17,w)
  }
}

const spriteCache=new Map()
function getSprite(id,shape,w,h,fill,dpr,options,color){
  if(typeof document==='undefined') return null
  const pw=Math.max(4,Math.ceil(w*dpr)), ph=Math.max(4,Math.ceil(h*dpr))
  const key=`${id}:${pw}x${ph}:${fill}:${options.comparison.metric}:${color}`
  const hit=spriteCache.get(key)
  if(hit) return hit
  const c=document.createElement('canvas')
  c.width=pw; c.height=ph
  const sctx=c.getContext('2d')
  sctx.setTransform(pw/w,0,0,ph/h,0,0)
  drawCell(sctx,shape,0,0,w,h,fill,0,false,'',options)
  if(spriteCache.size>=40) spriteCache.delete(spriteCache.keys().next().value)
  spriteCache.set(key,c)
  return c
}

export function drawGroup(ctx,rect,ids,comparison,progress,time,source,options={}) {
  const {x,y,w,h}=rect
  if(!w||!h) return null
  const parts=contributions(comparison)
  const effect={comparison,parts,progress}
  if(source){
    const count=ids.length
    const cols=count===1?1:Math.max(1,Math.min(count,Math.ceil(Math.sqrt(count*w/h))))
    const rows=Math.ceil(count/cols)
    const cw=w/cols, ch=h/rows
    const pad=Math.min(16,cw*.09,ch*.09)
    ids.forEach((id,i)=>{
      const lastRow=i>=cols*(rows-1)
      const indent=lastRow?(cols*rows-count)*cw/2:0
      const cellX=x+indent+cw*(i%cols)
      const cellY=y+ch*Math.floor(i/cols)
      drawCell(ctx,countryShape(id),cellX+pad,cellY+pad,cw-2*pad,ch-2*pad,1-progress,time,true,'',{...effect,sourceIndex:i})
    })
    return null
  }

  const total=copyCount(comparison)
  const {scrollTop=0,scrollable=false,dpr=2,hoverIndex=-1,minCell,virtualCell}=options
  const layout=gridLayout(total,w,h,{scrollable,...(minCell?{minCell}:{}),...(virtualCell?{virtualCell}:{})})
  const {cols,rows,cw,ch,virtual,truncated}=layout
  const id=ids[0]
  const shape=countryShape(id)
  const active=Math.floor(progress*comparison.ratio)
  const flowing=!options.reduced&&progress>0&&progress<1&&active>0&&active<total
  const streamColor=parts.find(p=>p.end>progress)?.color??'#158aff'
  const dots=comparison.metric==='population'

  if(total<=10){
    const pad=Math.min(16,cw*.09,ch*.09)
    const cell=i=>{
      const indent=i>=cols*(rows-1)?(cols*rows-total)*cw/2:0
      return {x:x+indent+cw*(i%cols)+pad,y:y+ch*Math.floor(i/cols)+pad,
        w:cw-2*pad,h:ch-2*pad-(total>1?19:0)}
    }
    effect.wrap=flowing&&active%cols===0
    if(flowing) spill(ctx,shape,cell(active-1),cell(active),streamColor,time,dots)
    for(let i=0;i<total;i++){
      const fill=copyFill(i,total,comparison,progress)
      const c=cell(i)
      const caption=total>1?percent(fill):''
      drawCell(ctx,shape,c.x,c.y,c.w,c.h,fill,time,false,caption,{...effect,copyIndex:i})
    }
    return {layout,firstIndex:0,lastIndex:total-1}
  }

  const pad=Math.max(1,Math.min(3.5,cw*.08,ch*.08))
  const cellW=Math.max(1,cw-2*pad), cellH=Math.max(1,ch-2*pad)
  const firstRow=virtual?Math.max(0,Math.floor(scrollTop/ch)):0
  const lastRow=virtual?Math.min(rows-1,Math.ceil((scrollTop+h)/ch)):rows-1
  const emptySprite=getSprite(id,shape,cellW,cellH,0,dpr,effect)
  let partIndex=0,fullSprite
  const slots=cols*rows

  ctx.save()
  ctx.beginPath()
  ctx.rect(x,y,w,h)
  ctx.clip()
  if(flowing&&active<slots&&Math.floor(active/cols)>=firstRow&&Math.floor(active/cols)<=lastRow){
    const cell=i=>({x:x+i%cols*cw+pad,y:y+Math.floor(i/cols)*ch+pad-(virtual?scrollTop:0),w:cellW,h:cellH})
    spill(ctx,shape,cell(active-1),cell(active),streamColor,time,dots)
  }
  for(let row=firstRow;row<=lastRow;row++){
    const baseY=y+row*ch-(virtual?scrollTop:0)
    for(let col=0;col<cols;col++){
      const slot=row*cols+col
      const idx=truncated?(slot===slots-1?total-1:slot):slot
      if(idx>=total) break
      const fill=copyFill(idx,total,comparison,progress)
      const cellX=x+col*cw+pad
      const cellY=baseY+pad
      if(idx===hoverIndex){
        ctx.fillStyle='#204fe61c'
        ctx.strokeStyle='#204fe6'
        ctx.lineWidth=1.25
        ctx.beginPath()
        ctx.roundRect(x+col*cw+.5,baseY+.5,cw-1,ch-1,4)
        ctx.fill(); ctx.stroke()
      }
      effect.copyIndex=idx
      while(parts[partIndex]?.limit<=idx){
        partIndex++
        fullSprite=null
      }
      // Reuse a sprite across a run of whole, single-color copies. Render
      // source transitions and the fractional frontier individually.
      const part=parts[partIndex]
      let sprite=emptySprite
      if(fill>0){
        sprite=fill===1&&(!part||part.limit>=idx+1)
          ? fullSprite??=getSprite(id,shape,cellW,cellH,1,dpr,effect,part?.color)
          : null
      }
      if(sprite) ctx.drawImage(sprite,cellX,cellY,cellW,cellH)
      else drawCell(ctx,shape,cellX,cellY,cellW,cellH,fill,time,false,'',effect)
    }
  }
  if(truncated){
    const badge=number(total,0)+' exact copies'
    ctx.font='700 13px "Segoe UI",Arial,sans-serif'
    const bw=ctx.measureText(badge).width+22, bh=28
    const bx=x+(w-bw)/2, by=y+h-bh-8
    ctx.fillStyle='#ffffffeb'
    ctx.strokeStyle='#19374d2b'
    ctx.lineWidth=1
    ctx.beginPath(); ctx.roundRect(bx,by,bw,bh,999); ctx.fill(); ctx.stroke()
    ctx.fillStyle='#204fe6'; ctx.textAlign='center'; ctx.textBaseline='middle'
    ctx.fillText(badge,bx+bw/2,by+bh/2+.5)
  }
  ctx.restore()

  const firstIndex=Math.min(total-1,firstRow*cols)
  const lastIndex=Math.min(total-1,(lastRow+1)*cols-1)
  return {layout,firstIndex,lastIndex}
}
