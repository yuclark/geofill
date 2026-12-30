import {clamp,signedArea} from './engine.js'

// Express each source as an interval in destination copies. Only the compact
// panel replaces ratio with 1, so retain the original scale there.
export function contributions(comparison) {
  const {parts,source,target,originalRatio,ratio}=comparison
  if(!parts?.length||!source) return []
  let sum=0
  return parts.map(({value,color})=>{
    const start=sum/source
    sum=Math.round((sum+value)*1000)/1000
    const end=sum/source
    const limit=target?sum/target:end*(originalRatio??ratio)
    return {start,end,limit,color}
  })
}

export function remaining(part,progress) {
  return part.end>part.start?clamp((part.end-progress)/(part.end-part.start)):0
}

// Intersect the already poured part of this copy with the ordered sources.
// The final boundary uses copyFill's exact remainder even for very large ratios.
export function copyLayers(parts,index,fill) {
  const layers=[]
  let bottom=0
  for(let i=0;i<parts.length&&bottom<fill;i++){
    const {limit,color}=parts[i]
    const top=i===parts.length-1?fill:Math.min(fill,limit-index)
    if(top<=bottom) continue
    layers.push({top,color})
    bottom=top
  }
  return layers
}

// Cache a bottom-up, staggered dot lattice inside the even-odd silhouette.
// Cutting the list by count keeps proportions independent of the outline.
function dotLattice(shape,rows,sparse=false) {
  const {x,y,w,h}=shape.box
  const dy=h/rows, dx=dy*1.15
  const lines=Array.from({length:rows},()=>[])
  for(const ring of shape.rings){
    let a=ring.at(-1)
    for(const b of ring){
      const first=Math.ceil((Math.min(a[1],b[1])-y)/dy-.5)
      const last=(Math.max(a[1],b[1])-y)/dy-.5
      for(let row=first;row<last;row++){
        const py=y+(row+.5)*dy
        lines[row].push(a[0]+(b[0]-a[0])*(py-a[1])/(b[1]-a[1]))
      }
      a=b
    }
  }
  const points=[]
  for(let row=rows-1;row>=0;row--){
    const xs=lines[row].sort((a,b)=>a-b)
    const origin=x+w/2+(row%2-.5)*dx/2
    for(let i=1;i<xs.length;i+=2){
      const left=origin+Math.ceil((xs[i-1]-origin)/dx)*dx
      if(sparse&&left>=xs[i]) points.push([(xs[i-1]+xs[i])/2,y+(row+.5)*dy])
      for(let px=left;px<xs[i];px+=dx) points.push([px,y+(row+.5)*dy])
    }
  }
  // Small islands can fall completely between grid points. Sample finer
  // scanlines and place a dot in narrow spans in that case.
  if(!points.length&&!sparse) return {points:dotLattice(shape,128,true).points,dy}
  return {points,dy}
}

export function population(ctx,shape,layers,time,scale) {
  const {w,h}=shape.box
  const pitch=Math.max(5/scale,Math.max(w,h)/64)
  const rows=Math.max(4,Math.round(h/pitch))
  // Keep both the compact panel and the large vessel hot during playback.
  shape.dots??=new Map()
  if(!shape.dots.has(rows)){
    if(shape.dots.size>=2) shape.dots.delete(shape.dots.keys().next().value)
    shape.dots.set(rows,dotLattice(shape,rows))
  }
  const {points,dy}=shape.dots.get(rows)
  let i=0
  for(const {top,color} of layers){
    const end=Math.max(layers.length===1?1:0,Math.round(top*points.length))
    ctx.fillStyle=color
    ctx.beginPath()
    for(;i<end&&i<points.length;i++){
      const [x,y]=points[i]
      const phase=time*2.6+i*2.4
      const cy=y+dy*.12*Math.sin(phase)
      const r=dy*(.32+.04*Math.cos(phase))
      ctx.moveTo(x+r,cy)
      ctx.arc(x,cy,r,0,Math.PI*2)
    }
    ctx.fill()
  }
}

// Find actual coastline points on the main landmass, even for island groups
// whose bounding boxes contain mostly empty space.
function rim(shape,cell,u,v) {
  const {x,y,w,h}=shape.box
  shape.rims??=new Map()
  const key=u+','+v
  if(!shape.rims.has(key)){
    const ring=shape.rings.reduce((a,b)=>Math.abs(signedArea(a))>Math.abs(signedArea(b))?a:b)
    const tx=x+w*u,ty=y+h*v
    let best=Infinity,point
    let a=ring.at(-1)
    for(const b of ring){
      const dx=b[0]-a[0],dy=b[1]-a[1]
      const t=clamp(((tx-a[0])*dx+(ty-a[1])*dy)/(dx*dx+dy*dy||1))
      const px=a[0]+t*dx,py=a[1]+t*dy
      const distance=(px-tx)**2+(py-ty)**2
      if(distance<best){best=distance;point=[px,py]}
      a=b
    }
    shape.rims.set(key,point)
  }
  const [px,py]=shape.rims.get(key),scale=Math.min(cell.w/w,cell.h/h)
  return [cell.x+cell.w/2+(px-x-w/2)*scale,cell.y+cell.h/2+(py-y-h/2)*scale]
}

export function spill(ctx,shape,from,to,color,time,dots) {
  if(from.h<=0||from.w<=0) return
  const wrap=to.y>from.y
  const [x,y]=rim(shape,from,wrap ? .25 : 1,wrap ? 1 : .28)
  const [X,Y]=rim(shape,to,wrap ? .7 : .28,.1)
  const size=Math.min(from.w,from.h)
  const width=clamp(size*.054,1.8,9)
  const lift=wrap?size*.08:Math.min(size*.3,Math.max(0,Math.min(y,Y)-from.y+2))
  const point=t=>[x+(X-x)*t,y+(Y-y)*t-4*lift*t*(1-t)]
  const length=Math.hypot(X-x,Y-y)
  ctx.save()
  ctx.lineCap='round'
  if(dots){
    const count=clamp(Math.round(length/(width*1.7)),4,36)
    ctx.fillStyle=color
    ctx.beginPath()
    for(let i=0;i<count;i++){
      const [px,py]=point((i/count+time*1.6)%1)
      const r=width*.4
      ctx.moveTo(px+r,py)
      ctx.arc(px,py,r,0,Math.PI*2)
    }
    ctx.fill()
  }else{
    // A curved jet narrows as it falls. Moving highlights follow the flow.
    ctx.beginPath()
    ctx.moveTo(x,y)
    ctx.quadraticCurveTo((x+X)/2,(y+Y)/2-2*lift,X,Y)
    ctx.strokeStyle='#ffffffcd'
    ctx.lineWidth=width+1.5
    ctx.stroke()
    ctx.strokeStyle=color
    const steps=32
    for(let i=0;i<steps;i++){
      ctx.beginPath()
      ctx.moveTo(...point(i/steps))
      ctx.lineTo(...point((i+1)/steps))
      ctx.lineWidth=width*(1-.38*i/steps+.09*Math.sin(i*.65-time*14))
      ctx.stroke()
    }
    ctx.strokeStyle='#ffffffad'
    ctx.lineWidth=width*.21
    ctx.setLineDash([width*2,width*1.3,width*.4,width*2])
    ctx.lineDashOffset=-time*length*1.6
    ctx.beginPath()
    ctx.moveTo(x,y-width*.18)
    ctx.quadraticCurveTo((x+X)/2,(y+Y)/2-2*lift-width*.18,X,Y-width*.18)
    ctx.stroke()
    ctx.fillStyle=color
    for(let i=0;i<7;i++){
      const t=(i/7+time*2.5)%1
      const px=X+width*(i-3)*t,py=Y-width*t*(1-t)*(5+i%3*2)
      ctx.beginPath()
      ctx.arc(px,py,width*.3*(1-t),0,Math.PI*2)
      ctx.fill()
    }
  }
  ctx.restore()
}
