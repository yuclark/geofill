import { bounds, measure, silhouette, vessels, clamp, number, percent } from './engine.js'

let atlas
export async function loadAtlas() {
  const response=await fetch('./atlas.json')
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
  const ratio=Math.min(devicePixelRatio||1,2)
  const {clientWidth:w,clientHeight:h}=canvas
  if(canvas.width!==Math.round(w*ratio)||canvas.height!==Math.round(h*ratio)){
    canvas.width=Math.round(w*ratio)
    canvas.height=Math.round(h*ratio)
  }
  const ctx=canvas.getContext('2d')
  ctx.setTransform(ratio,0,0,ratio,0,0)
  ctx.clearRect(0,0,w,h)
  return {ctx,w,h}
}

function gradient(ctx,box,colors,top=box.y) {
  const g=ctx.createLinearGradient(0,top,0,box.y+box.h)
  colors.forEach((color,i)=>g.addColorStop(i/(colors.length-1),color))
  return g
}

function water(ctx,shape,fill,time,scale) {
  const {box:b}=shape
  const {x,y,w,h}=b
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
  layer(0,0,1,['#a2faff','#24caff','#138fff','#1456e4'])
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

export function paint(ctx,shape,scale,fill,time,source=false,glow=true) {
  const {box:b,path}=shape
  ctx.save()
  ctx.lineJoin='round'
  ctx.lineWidth=1.45/scale
  ctx.fillStyle=gradient(ctx,b,source?['#2478d7','#154d97','#0b356f']:['#283b57','#1c2e47','#12243e'])
  if(glow) {
    ctx.shadowBlur=26
    ctx.shadowColor=source?'#027fffa6':'#208cec47'
  }
  ctx.fill(path,'evenodd')
  ctx.shadowBlur=0
  ctx.save()
  ctx.clip(path,'evenodd')
  // Fine contour rings along the inner coastline lend depth to the glass.
  for(const width of [40,22,10,4]){
    ctx.lineWidth=width/scale
    ctx.strokeStyle=source?'#53baff1b':'#9bbceb0b'
    ctx.stroke(path)
  }
  if(fill>0) water(ctx,shape,fill,time,scale)
  ctx.restore()
  ctx.strokeStyle=source||fill>=1?'#6bdcff':'#9cb6d9'
  ctx.lineWidth=(source?1.25:1.5)/scale
  ctx.stroke(path)
  ctx.restore()
}

function drawCell(ctx,shape,x,y,w,h,fill,time,source,label) {
  const b=shape.box
  const scale=Math.min(w/b.w,h/b.h)
  if(scale<=0) return
  ctx.save()
  ctx.translate(x+w/2,y+h/2)
  ctx.scale(scale,scale)
  ctx.translate(-b.x-b.w/2,-b.y-b.h/2)
  paint(ctx,shape,scale,fill,time,source,w>90)
  ctx.restore()
  if(label) {
    ctx.fillStyle='#a7c6ea'
    ctx.textAlign='center'
    ctx.font='600 '+(w<105?11:13)+'px "Segoe UI",sans-serif'
    ctx.fillText(label,x+w/2,y+h+17,w)
  }
}

export function drawGroup(ctx,rect,ids,comparison,progress,time,source) {
  const {x,y,w,h}=rect
  const groups=source?ids.map(()=>1):vessels(comparison)
  const count=groups.length
  if(!w||!h)return
  const cols=count===1?1:Math.max(1,Math.min(count,Math.ceil(Math.sqrt(count*w/h))))
  const rows=Math.ceil(count/cols)
  const cw=w/cols, ch=h/rows
  const pad=Math.min(16,cw*.09,ch*.09)
  let remaining=progress*comparison.ratio
  groups.forEach((size,i)=>{
    const fill=source?1-progress:progress===1?(i===groups.length-1&&comparison.fraction?comparison.fraction:1):clamp(remaining/size)
    const lastRow=i>=cols*(rows-1)
    const indent=lastRow?(cols*rows-count)*cw/2:0
    const cellX=x+indent+cw*(i%cols)
    const cellY=y+ch*Math.floor(i/cols)
    const caption=source?'':size>1?'× '+number(Math.min(size,Math.floor(Math.max(0,remaining)))):
      count>1?percent(fill):''
    drawCell(ctx,countryShape(ids[source?i:0]),cellX+pad,cellY+pad,cw-2*pad,
      ch-2*pad-(caption?19:0),fill,time,source,caption)
    remaining-=size
  })
}
