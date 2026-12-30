import {screen,visibleCopies,wrapX} from './cartography.js'
import {clamp} from './engine.js'

// Tangent-aligned arrow with a moving bead of water during playback.
export function route(ctx,cam,w,h,from,to,progress,time,dots=false,color='#2354ed'){
  const dx=wrapX(to.center[0]-from.center[0])
  const dy=to.center[1]-from.center[1]
  const length=Math.hypot(dx,dy)*cam.k
  if(length<85||length>Math.max(w,h)*2)return
  const shifts=visibleCopies(cam,w,Math.abs(dx)+40)
  for(const shift of shifts){
    const [x,y]=screen(cam,w,h,[from.center[0]+shift,from.center[1]])
    const [X,Y]=screen(cam,w,h,[from.center[0]+dx+shift,to.center[1]])
    if(Math.max(x,X)<-160||Math.min(x,X)>w+160)continue
    const start=clamp(Math.min(from.focus.h,from.focus.w)*cam.k*.5/length,.05,.2)
    const end=1-clamp(Math.min(to.focus.h,to.focus.w)*cam.k*.6/length,.06,.22)
    const bend=(x>X?1:-1)*Math.min(length*.26,130)
    const ax=(x+X)/2-bend*(Y-y)/length,ay=(y+Y)/2+bend*(X-x)/length
    const pt=t=>[(1-t)**2*x+2*(1-t)*t*ax+t*t*X,(1-t)**2*y+2*(1-t)*t*ay+t*t*Y]
    const at=pt(end),before=pt(end-.01)
    ctx.save()
    ctx.lineCap='round'
    ctx.beginPath()
    ctx.moveTo(...pt(start))
    for(let i=1;i<=70;i++)ctx.lineTo(...pt(start+(end-start)*i/70))
    ctx.strokeStyle='#fcfffcbe';ctx.lineWidth=4.5;ctx.stroke()
    ctx.setLineDash([5,7]);ctx.lineDashOffset=progress<1?-progress*170:0
    ctx.strokeStyle='#193b68';ctx.lineWidth=2;ctx.stroke();ctx.setLineDash([])
    ctx.save()
    ctx.translate(...at)
    ctx.rotate(Math.atan2(at[1]-before[1],at[0]-before[0]))
    ctx.beginPath();ctx.moveTo(-11,-6);ctx.lineTo(0,0);ctx.lineTo(-11,6)
    ctx.lineWidth=5;ctx.strokeStyle='white';ctx.stroke()
    ctx.lineWidth=2.5;ctx.strokeStyle='#193b68';ctx.stroke()
    ctx.restore()
    const p=progress>0&&progress<1?progress:.5
    if(dots){
      for(let j=0;j<5;j++){
        ctx.beginPath()
        ctx.arc(...pt(start+((p+j/5)%1)*(end-start)),4,0,Math.PI*2)
        ctx.fillStyle=color;ctx.fill()
        ctx.strokeStyle='white';ctx.lineWidth=1.4;ctx.stroke()
      }
      ctx.restore()
      continue
    }
    ctx.translate(...pt(start+p*(end-start)))
    ctx.translate(0,Math.sin(time*2)*1.6)
    ctx.beginPath();ctx.moveTo(0,-15)
    ctx.bezierCurveTo(-4,-8,-10,-3,-10,2)
    ctx.bezierCurveTo(-10,15,10,15,10,2)
    ctx.bezierCurveTo(10,-3,5,-8,0,-15)
    ctx.fillStyle=color;ctx.fill()
    ctx.strokeStyle='#fff';ctx.lineWidth=2.4;ctx.lineJoin='round';ctx.stroke()
    ctx.beginPath();ctx.moveTo(-5,2);ctx.quadraticCurveTo(-5,5,-2,6);ctx.stroke()
    ctx.restore()
  }
}
