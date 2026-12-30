import { bounds, measure, silhouette, copyCount, copyFill, gridLayout, clamp, number, percent } from './engine.js'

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

function gradient(ctx,box,colors,top=box.y) {
  const g=ctx.createLinearGradient(0,top,0,box.y+box.h)
  colors.forEach((color,i)=>g.addColorStop(i/(colors.length-1),color))
  return g
}

function water(ctx,shape,fill,time,scale,detailed=true) {
  const {box:b}=shape
  const {x,y,w,h}=b
  if(fill>=1&&!detailed){
    ctx.fillStyle=gradient(ctx,b,['#58cffe','#138fff','#1456e4'],y)
    ctx.fillRect(x,y,w,h)
    return
  }
  shape.gauge ??= measure(shape.rings,b)
  const {surface,resolution:n}=shape.gauge
  const wave=shape.wave??=new Float64Array(n)
  const amplitude=Math.min(6/scale,h*.033,w*.05,Math.min(fill,1-fill)*h*.6)
  for(let i=0;i<n;i++){
    const a=i/n*15
    wave[i]=amplitude*(Math.sin(a+time*1.8)+.5*Math.cos(a*1.7-time*1.3)+.22*Math.sin(a*.63+time*2))
  }
  const level=fill>=1?y:surface(fill,wave)
  function layer(shift,depth,alpha,colors){
    ctx.globalAlpha=alpha
    ctx.beginPath()
    ctx.moveTo(x,y+h)
    for(let i=0;i<n;i++){
      const offset=shift ? Math.cos(i/n*12-time*1.4+shift)*amplitude : wave[i]
      ctx.lineTo(x+w*i/(n-1),level+depth+offset)
    }
    ctx.lineTo(x+w,y+h)
    ctx.closePath()
    ctx.fillStyle=gradient(ctx,b,colors,level)
    ctx.fill()
  }
  layer(0,0,1,['#bafffb','#58cffe','#138fff','#1456e4'])
  if(!detailed) return
  ctx.clip()
  const depth=h+y-level
  layer(1,depth*.16,.73,['#24dffa','#168df7','#1242cd'])
  layer(2,depth*.42,.48,['#1485ee','#1955d8'])
  ctx.globalAlpha=.55
  ctx.fillStyle='#d2fbff'
  for(let i=0;i<105;i++){
    const a=((i*71.91)%103)/103
    const dy=(i*.381+time*(.033+.009*(i%5)))%1
    ctx.beginPath()
    ctx.arc(x+w*a,y+h-dy*depth,(.55+(i%4)*.35)/scale,0,Math.PI*2)
    ctx.fill()
  }
}

export function paint(ctx,shape,scale,fill,time,source=false,glow=true,strokeScale=1) {
  const {path}=shape
  ctx.save()
  ctx.lineJoin='round'
  if(strokeScale>=.45){
    ctx.lineWidth=((glow?5:3.6)*strokeScale)/scale
    ctx.strokeStyle='#fffff8'
    ctx.stroke(path)
  }
  ctx.fillStyle=source?'#5479ff':'#ffb586'
  ctx.fill(path,'evenodd')
  ctx.save()
  ctx.clip(path,'evenodd')
  if(fill>0) water(ctx,shape,fill,time,scale,strokeScale>=.6)
  ctx.restore()
  ctx.strokeStyle=source?'#173bb6':'#b84b1b'
  ctx.lineWidth=((glow?2:1.65)*strokeScale)/scale
  ctx.stroke(path)
  ctx.restore()
}

function drawCell(ctx,shape,x,y,w,h,fill,time,source,label) {
  const b=shape.box
  const scale=Math.min(w/b.w,h/b.h)
  if(scale<=0) return
  const strokeScale=clamp(Math.min(w,h)/48,.32,1)
  ctx.save()
  ctx.translate(x+w/2,y+h/2)
  ctx.scale(scale,scale)
  ctx.translate(-b.x-b.w/2,-b.y-b.h/2)
  paint(ctx,shape,scale,fill,time,source,w>90,strokeScale)
  ctx.restore()
  if(label) {
    ctx.fillStyle='#28384c'
    ctx.textAlign='center'
    ctx.font='600 '+(w<105?11:13)+'px "Segoe UI",sans-serif'
    ctx.fillText(label,x+w/2,y+h+17,w)
  }
}

const spriteCache=new Map()
function getSprite(id,shape,w,h,fill,source,dpr){
  if(typeof document==='undefined') return null
  const pw=Math.max(4,Math.ceil(w*dpr)), ph=Math.max(4,Math.ceil(h*dpr))
  const key=`${id}:${pw}x${ph}:${fill}:${source?1:0}`
  const hit=spriteCache.get(key)
  if(hit) return hit
  const c=document.createElement('canvas')
  c.width=pw; c.height=ph
  const sctx=c.getContext('2d')
  sctx.setTransform(pw/w,0,0,ph/h,0,0)
  drawCell(sctx,shape,0,0,w,h,fill,0,source,'')
  if(spriteCache.size>=40) spriteCache.delete(spriteCache.keys().next().value)
  spriteCache.set(key,c)
  return c
}

export function drawGroup(ctx,rect,ids,comparison,progress,time,source,options={}) {
  const {x,y,w,h}=rect
  if(!w||!h) return null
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
      drawCell(ctx,countryShape(id),cellX+pad,cellY+pad,cw-2*pad,ch-2*pad,1-progress,time,true,'')
    })
    return null
  }

  const total=copyCount(comparison)
  const {scrollTop=0,scrollable=false,dpr=2,hoverIndex=-1,minCell,virtualCell}=options
  const layout=gridLayout(total,w,h,{scrollable,...(minCell?{minCell}:{}),...(virtualCell?{virtualCell}:{})})
  const {cols,rows,cw,ch,virtual,truncated}=layout
  const id=ids[0]
  const shape=countryShape(id)

  if(total<=10){
    const pad=Math.min(16,cw*.09,ch*.09)
    for(let i=0;i<total;i++){
      const fill=copyFill(i,total,comparison,progress)
      const lastRow=i>=cols*(rows-1)
      const indent=lastRow?(cols*rows-total)*cw/2:0
      const cellX=x+indent+cw*(i%cols)
      const cellY=y+ch*Math.floor(i/cols)
      const caption=total>1?percent(fill):''
      drawCell(ctx,shape,cellX+pad,cellY+pad,cw-2*pad,ch-2*pad-(caption?19:0),fill,time,false,caption)
    }
    return {layout,firstIndex:0,lastIndex:total-1}
  }

  const pad=Math.max(1,Math.min(3.5,cw*.08,ch*.08))
  const cellW=Math.max(1,cw-2*pad), cellH=Math.max(1,ch-2*pad)
  const firstRow=virtual?Math.max(0,Math.floor(scrollTop/ch)):0
  const lastRow=virtual?Math.min(rows-1,Math.ceil((scrollTop+h)/ch)):rows-1
  const fullSprite=getSprite(id,shape,cellW,cellH,1,false,dpr)
  const emptySprite=getSprite(id,shape,cellW,cellH,0,false,dpr)
  const slots=cols*rows

  ctx.save()
  ctx.beginPath()
  ctx.rect(x,y,w,h)
  ctx.clip()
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
      if(fill>=1&&fullSprite) ctx.drawImage(fullSprite,cellX,cellY,cellW,cellH)
      else if(fill<=0&&emptySprite) ctx.drawImage(emptySprite,cellX,cellY,cellW,cellH)
      else drawCell(ctx,shape,cellX,cellY,cellW,cellH,fill,time,false,'')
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
