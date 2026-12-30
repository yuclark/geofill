import {byId} from './areas.js'
import {area,clamp,percent} from './engine.js'
import {makeShape,fit,paint} from './liquid.js'
import {icon} from './icons.js'

// Cylindrical equal-area projection. One full turn spans 360 world units.
const project=([x,y])=>[x/10000,-Math.sin(y*Math.PI/1800000)*90]

export function worldView(root,atlas,state,onChange,schedule,reduced){
  root.innerHTML='<canvas aria-label="Interactive world map. Use the country selectors above for keyboard access."></canvas>'+
    '<div class="zoom"><button aria-label="Zoom in">'+icon('plus')+'</button><button aria-label="Zoom out">'+icon('minus')+'</button>'+
    '<button aria-label="Show whole world">'+icon('reset')+'</button></div>'+
    '<button class="which"></button><div class="tip" hidden></div><output class="copies"></output>'
  const canvas=root.querySelector('canvas')
  const tip=root.querySelector('.tip')
  const pick=root.querySelector('.which')
  const copies=root.querySelector('.copies')
  const shapes=Object.fromEntries(Object.entries(atlas).map(([id,r])=>[id,makeShape(r.map(ring=>ring.map(project)))]))
  const ids=Object.keys(shapes).sort((a,b)=>byId[a].total-byId[b].total)
  const hit=document.createElement('canvas').getContext('2d')
  let camera={x:0,y:0,z:1}, transition, scale=1, hover, drag, choosingSource=false
  let background=document.createElement('canvas'),dirty=true
  function fly(x,y,z){
    const end={x:clamp(x,-180,180),y:clamp(y,-90,90),z:clamp(z,1,1200)}
    transition={start:camera,end,time:performance.now()}
    schedule()
  }
  function focus(id){
    const {x,y,w,h}=shapes[id].box
    fly(x+w/2,y+h/2,Math.min(220/w,110/h))
  }
  const label=()=>pick.textContent=choosingSource?'Picking source ▾':'Picking destination ▾'
  label()
  pick.onclick=()=>{choosingSource=!choosingSource;label()}
  const [plus,minus,reset]=root.querySelectorAll('.zoom button')
  plus.onclick=()=>fly(camera.x,camera.y,camera.z*1.8)
  minus.onclick=()=>camera.z<=1.8?reset.click():fly(camera.x,camera.y,camera.z/1.8)
  reset.onclick=()=>fly(0,0,1)
  const point=e=>[(e.offsetX-canvas.clientWidth/2)/scale+camera.x,(e.offsetY-canvas.clientHeight/2)/scale+camera.y]
  function find(e){
    const [x,y]=point(e)
    return ids.find(id=>{
      const b=shapes[id].box
      return x>=b.x&&x<=b.x+b.w&&y>=b.y&&y<=b.y+b.h&&hit.isPointInPath(shapes[id].path,x,y,'evenodd')
    })
  }
  canvas.onwheel=e=>{
    e.preventDefault()
    const [x,y]=point(e)
    const z=clamp(camera.z*Math.exp(-e.deltaY*.002),1,1200)
    if(z===1)return reset.click()
    fly(x+(camera.x-x)*camera.z/z,y+(camera.y-y)*camera.z/z,z)
    leave()
  }
  function leave(){
    tip.hidden=true;hover=null;schedule()
  }
  canvas.onpointerdown=e=>{
    canvas.setPointerCapture(e.pointerId)
    transition=null
    drag={x:e.clientX,y:e.clientY,camera}
    leave()
  }
  canvas.onpointermove=e=>{
    if(drag){
      const dx=e.clientX-drag.x,dy=e.clientY-drag.y
      if(Math.hypot(dx,dy)>4)drag.moved=true
      if(drag.moved){
        camera={x:clamp(drag.camera.x-dx/scale,-180,180),y:clamp(drag.camera.y-dy/scale,-90,90),z:camera.z}
        dirty=true;schedule()
      }
      return
    }
    hover=find(e)
    canvas.style.cursor=hover?'pointer':'grab'
    tip.hidden=!hover
    if(hover){
      tip.textContent=byId[hover].name+' · '+area(byId[hover][state.metric])
      tip.style.left=clamp(e.offsetX+14,6,canvas.clientWidth-tip.offsetWidth-8)+'px'
      tip.style.top=Math.max(5,e.offsetY-tip.offsetHeight-10)+'px'
    }
    schedule()
  }
  canvas.onpointerleave=leave
  canvas.onpointercancel=()=>{drag=null;leave()}
  canvas.onpointerup=e=>{
    if(!drag)return
    const id=!drag.moved&&find(e)
    drag=null
    if(!id)return
    if(choosingSource&&id!==state.target)state.ids=[id]
    if(!choosingSource&&!state.ids.includes(id))state.target=id
    onChange();focus(id)
  }
  function render(time,value){
    if(transition){
      const {start,end,time:t}=transition
      const f=reduced.matches?1:1-(1-clamp((performance.now()-t)/650))**3
      camera=Object.fromEntries(['x','y','z'].map(k=>[k,start[k]+(end[k]-start[k])*f]))
      dirty=true
      if(f>=1)transition=null
      else schedule()
    }
    const {ctx,w,h}=fit(canvas)
    if(!w||!h)return
    scale=Math.min(w/364,h/184)*camera.z
    const transform=c=>{
      c.translate(w/2,h/2)
      c.scale(scale,scale)
      c.translate(-camera.x,-camera.y)
    }
    if(dirty||background.width!==canvas.width||background.height!==canvas.height){
      background.width=canvas.width;background.height=canvas.height
      const bg=background.getContext('2d')
      bg.setTransform(ctx.getTransform())
      transform(bg)
      bg.strokeStyle='#1c344d';bg.lineWidth=.6/scale
      bg.beginPath()
      for(let x=-180;x<=180;x+=20){bg.moveTo(x,-90);bg.lineTo(x,90)}
      for(let y=-80;y<=80;y+=20){
        const p=project([0,y*10000])[1]
        bg.moveTo(-180,p);bg.lineTo(180,p)
      }
      bg.stroke()
      bg.fillStyle='#273f59';bg.strokeStyle='#0c1a2e';bg.lineWidth=.9/scale
      for(const {path} of Object.values(shapes)){
        bg.fill(path,'evenodd');bg.stroke(path)
      }
      dirty=false
    }
    ctx.drawImage(background,0,0,w,h)
    transform(ctx)
    for(const id of state.ids)paint(ctx,shapes[id],scale,1-state.progress,time,true,false)
    const filled=value.ratio*state.progress
    paint(ctx,shapes[state.target],scale,Math.min(1,filled),time,false,false)
    if(hover){
      ctx.strokeStyle='white';ctx.lineWidth=1.6/scale
      ctx.stroke(shapes[hover].path)
    }
    copies.textContent=filled>1?Math.floor(filled).toLocaleString('en-US')+' full + '+percent(filled%1):percent(filled)+' filled'
  }
  return {render,focus,reset:()=>fly(0,0,1)}
}
