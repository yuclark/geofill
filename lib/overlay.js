import {WORLD_H,WORLD_W,nearestX,screen,visibleCopies,wrapX} from './cartography.js'
import {bounds,clamp} from './engine.js'
import {makeShape} from './liquid.js'

// Use the actual projected map rings. Shift each whole island to the nearest
// world copy before rotation so the date line never stretches a polygon.
export function createOverlay(source,target){
  const [cx,cy]=source.center
  const rings=source.rings.map(ring=>{
    const box=bounds([ring])
    const middle=box.x+box.w/2
    const dx=nearestX(middle,cx)-middle-cx
    return ring.map(([x,y])=>[x+dx,y-cy])
  })
  const {path,box}=makeShape(rings)
  const [x,y]=target.center
  return {path,box,x,y,angle:0}
}

export function placeOverlay(shape,x,y){
  return {...shape,x:wrapX(x),y:clamp(y,-WORLD_H,WORLD_H)}
}

// The only scale factor is the camera zoom shared by the atlas and the copy.
export function overlayBounds({box,x,y,angle}){
  const radians=angle*Math.PI/180,c=Math.cos(radians),s=Math.sin(radians)
  const corners=[]
  for(const u of [box.x,box.x+box.w])for(const v of [box.y,box.y+box.h]){
    corners.push([x+u*c-v*s,y+u*s+v*c])
  }
  return bounds([corners])
}

function copies(shape,cam,w,h){
  const box=overlayBounds(shape),pad=22/cam.k
  const start=Math.ceil((cam.x-w/(2*cam.k)-Math.max(box.x+box.w,shape.x)-pad)/WORLD_W)
  const end=Math.floor((cam.x+w/(2*cam.k)-Math.min(box.x,shape.x)+pad)/WORLD_W)
  const points=[]
  for(let i=start;i<=end;i++)points.push(screen(cam,w,h,[shape.x+i*WORLD_W,shape.y]))
  return points
}

export function hitOverlay(ctx,shape,cam,w,h,x,y){
  const angle=shape.angle*Math.PI/180,c=Math.cos(angle),s=Math.sin(angle)
  return copies(shape,cam,w,h).some(([cx,cy])=>{
    const dx=x-cx,dy=y-cy
    return Math.hypot(dx,dy)<=22||
      ctx.isPointInPath(shape.path,(dx*c+dy*s)/cam.k,(dy*c-dx*s)/cam.k,'evenodd')
  })
}

export function drawOverlay(ctx,shape,cam,w,h,target){
  for(const shift of visibleCopies(cam,w)){
    ctx.save()
    ctx.translate(...screen(cam,w,h,[shift,0]))
    ctx.scale(cam.k,cam.k)
    ctx.fillStyle='#ff733142';ctx.fill(target.path,'evenodd')
    ctx.lineJoin='round'
    ctx.strokeStyle='#fffc';ctx.lineWidth=4/cam.k;ctx.stroke(target.path)
    ctx.strokeStyle='#df521c';ctx.lineWidth=2/cam.k;ctx.stroke(target.path)
    ctx.restore()
  }
  for(const [x,y] of copies(shape,cam,w,h)){
    ctx.save()
    ctx.translate(x,y)
    ctx.rotate(shape.angle*Math.PI/180)
    ctx.scale(cam.k,cam.k)
    ctx.lineJoin='round'
    ctx.fillStyle='#3767ff57'
    ctx.fill(shape.path,'evenodd')
    ctx.lineWidth=4/cam.k;ctx.strokeStyle='#ffffffd9';ctx.stroke(shape.path)
    ctx.lineWidth=2/cam.k;ctx.strokeStyle='#163de0';ctx.stroke(shape.path)
    ctx.restore()
    ctx.save()
    ctx.beginPath();ctx.arc(x,y,5,0,Math.PI*2)
    ctx.fillStyle='#163de0';ctx.fill()
    ctx.strokeStyle='white';ctx.lineWidth=2;ctx.stroke()
    ctx.restore()
  }
}
