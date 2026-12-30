import {bounds, signedArea, clamp} from './engine.js'
import {byId} from './areas.js'
import {makeShape, paint} from './liquid.js'

export const WORLD_W = 360
export const WORLD_H = 73
export const project = (lon,lat) => [lon,-WORLD_H*Math.sin(lat*Math.PI/180)]
export const wrapX = x => ((x+180)%WORLD_W+WORLD_W)%WORLD_W-180
export const nearestX = (x,ref) => x+Math.round((ref-x)/WORLD_W)*WORLD_W
export const minScale = (h,bottom=0) => Math.max(.5,Math.max(100,h-bottom)/(WORLD_H*2))
export function clampY(y,k,h,bottom=0){
  const minY=-WORLD_H+h/(2*k), maxY=WORLD_H-h/(2*k)+bottom/k
  return minY>maxY?bottom/(2*k):clamp(y,minY,maxY)
}
export function visibleCopies(cam,w,pad=1){
  const half=w/(2*cam.k)+pad
  const first=Math.ceil((cam.x-half-180)/WORLD_W)
  const last=Math.floor((cam.x+half+180)/WORLD_W)
  const shifts=[]
  for(let n=first;n<=last;n++)shifts.push(n*WORLD_W||0)
  return shifts
}
const placements = {
  CN:[98,35],RU:[104,61],US:[-100,40],IN:[78,23],BR:[-53,-11],CA:[-107,56],
  JP:[138,37],PH:[122,12],MN:[103,46.6],ID:[116,-3],KR:[127.5,36.3],KP:[126.5,40.6],
  AU:[134,-25],GB:[-2.5,54],FR:[2,46],NO:[10,62],IT:[12.4,43],NZ:[172,-42],
  GL:[-41,72],KZ:[66,49],TR:[35,39],VN:[108,15],TH:[101,16],MM:[96,20],
  MY:[102,4],TW:[121,23.5],PG:[144,-6],EG:[29,26],CL:[-71,-34],AR:[-65,-36],
  UZ:[63,41],SA:[44,24],ZA:[24,-30],UA:[31,49],ES:[-4,40],MX:[-102,23],
  SE:[16,62],CD:[23,-3],IR:[54,32],PE:[-75,-10],PK:[69,29],AQ:[0,-79]
}
const shortened={US:'United States',GB:'United Kingdom',CD:'DR Congo',CG:'Congo',CF:'Central African Rep.',
  KR:'South Korea',KP:'North Korea',PG:'Papua New Guinea',AE:'UAE',DO:'Dominican Rep.',BA:'Bosnia'}
const colors=['#e2eaca','#e2e9b7','#f5e9be','#d6e8c2','#f3dfbd','#c1dfbe','#e1e5c7','#cce1bb']
const region={CN:0,IN:2,JP:3,KZ:2,KR:5,KP:2,MM:3,TH:2,VN:5,ID:3,AU:2,MY:0,PH:6,RU:3,US:0,CA:3,BR:3}
export function makeWorld(atlas) {
  return Object.keys(atlas).map(id=>{
    const rings=atlas[id].map(r=>r.map(([x,y])=>project(x/10000,y/10000)))
    const shape=makeShape(rings)
    const largest=rings.reduce((a,b)=>Math.abs(signedArea(a))>Math.abs(signedArea(b))?a:b)
    const main=bounds([largest])
    const center=placements[id]?project(...placements[id]):[main.x+main.w/2,main.y+main.h/2]
    const focus=['FR','US','RU','NO','NL','AU','GB','ES','NZ','PT','DK','CL'].includes(id)?main:shape.box
    return {...shape,id,center,focus,label:shortened[id]||byId[id].name,
      color:colors[region[id]??(id.charCodeAt(0)*7+id.charCodeAt(1)*3)%colors.length]}
  }).sort((a,b)=>byId[b.id].total-byId[a.id].total)
}

export function cameraFor(world,ids,w,h,left,bottom) {
  const visibleW=Math.max(100,w-left), visibleH=Math.max(100,h-bottom)
  const items=world.filter(c=>ids.includes(c.id))
  const floorK=minScale(h,bottom)
  let x=0,y=0,k=Math.max(floorK,Math.min(visibleW/366,visibleH/152))
  if(items.length){
    const ordered=[...items].sort((a,b)=>a.focus.x-b.focus.x)
    let bestSpan=Infinity,bestMin=0,bestMax=0
    for(let m=0;m<ordered.length;m++){
      let minX=Infinity,maxX=-Infinity
      for(let i=0;i<ordered.length;i++){
        const shift=i<m?WORLD_W:0
        const b=ordered[i].focus
        minX=Math.min(minX,b.x+shift)
        maxX=Math.max(maxX,b.x+b.w+shift)
      }
      const span=maxX-minX
      if(span<bestSpan){bestSpan=span;bestMin=minX;bestMax=maxX}
    }
    const minY=Math.min(...items.map(({focus:b})=>b.y))
    const maxY=Math.max(...items.map(({focus:b})=>b.y+b.h))
    const bw=bestMax-bestMin, bh=maxY-minY
    x=wrapX((bestMin+bestMax)/2); y=(minY+maxY)/2
    k=Math.max(floorK,Math.min((visibleW-48)/Math.max(4,bw*1.36),
      (visibleH-80)/Math.max(4,bh*1.27),1800))
  }
  return {x:wrapX(x-left/2/k),y:clampY(y+bottom/2/k,k,h,bottom),k}
}

export const screen=(cam,w,h,[x,y])=>[w/2+(x-cam.x)*cam.k,h/2+(y-cam.y)*cam.k]
export function locate(ctx,world,cam,w,h,sx,sy){
  const x=wrapX((sx-w/2)/cam.k+cam.x), y=(sy-h/2)/cam.k+cam.y
  return world.findLast(({box:b,path})=> x>=b.x && x<=b.x+b.w && y>=b.y && y<=b.y+b.h &&
      ctx.isPointInPath(path,x,y,'evenodd'))?.id
}
function transform(ctx,cam,w,h){
  ctx.translate(w/2,h/2);ctx.scale(cam.k,cam.k);ctx.translate(-cam.x,-cam.y)
  ctx.lineJoin='round';ctx.lineCap='round'
}
function visible(items,cam,w,h){
  const pad=15/cam.k+.5
  return items.filter(({box:b})=>Math.abs(b.x+b.w/2-cam.x)<(w/cam.k+b.w)/2+pad&&
    Math.abs(b.y+b.h/2-cam.y)<(h/cam.k+b.h)/2+pad)
}

function ocean(ctx,w,h,cam,dark,minimal){
  const sea=ctx.createLinearGradient(0,0,w*.5,h)
  sea.addColorStop(0,dark?'#07162d':minimal?'#d9e9f0':'#a7d8e0')
  sea.addColorStop(1,dark?'#0b2946':minimal?'#ccdfeb':'#85cce0')
  ctx.fillStyle=sea;ctx.fillRect(0,0,w,h)
  if(minimal)return
  ctx.save()
  transform(ctx,cam,w,h)
  ctx.strokeStyle=dark?'#86cfff21':'rgba(255,255,255,.35)'
  ctx.lineWidth=.85/cam.k
  ctx.beginPath()
  const step=cam.k>60?2:cam.k>7?10:20
  const left=cam.x-w/(2*cam.k), right=cam.x+w/(2*cam.k)
  const top=cam.y-h/(2*cam.k), bottom=cam.y+h/(2*cam.k)
  const firstLon=Math.floor(left/step)*step
  for(let x=firstLon;x<=right;x+=step){ctx.moveTo(x,top);ctx.lineTo(x,bottom)}
  for(let lat=-80;lat<=80;lat+=step){
    const y=project(0,lat)[1]
    if(y>=top&&y<=bottom){ctx.moveTo(left,y);ctx.lineTo(right,y)}
  }
  ctx.stroke()
  ctx.restore()
}

function labels(ctx,world,cam,w,h,ids,shifts,{dark,minimal,flagFor}){
  const boxes=[]
  const at=p=>screen(cam,w,h,p)
  const canFit=(x,y,w,h)=>{
    const b=[x-w/2,y-h/2,x+w/2,y+h/2]
    if(boxes.some(a=>a[0]<b[2]&&a[1]<b[3]&&a[2]>b[0]&&a[3]>b[1]))return false
    boxes.push(b);return true
  }
  for(const item of world.filter(c=>ids.includes(c.id))){
    for(const shift of shifts){
      const [x,y]=at([item.center[0]+shift,item.center[1]])
      if(x>-60&&x<w+60&&y>-30&&y<h+30)canFit(x,y,100,42)
    }
  }
  ctx.textAlign='center';ctx.textBaseline='middle';ctx.lineJoin='round'
  for(const {center,id,label} of world){
    if(ids.includes(id)) continue
    const extent=Math.sqrt(byId[id].total)*cam.k/109
    if(extent<30)continue
    const large=extent>100
    const size=clamp(9.8+extent/43,10,17)
    ctx.font=(large?'600 ':'500 ')+Math.round(size)+'px "Segoe UI",Arial,sans-serif'
    ctx.letterSpacing=large?'2px':'.2px'
    const text=large?label.toUpperCase():label
    const width=ctx.measureText(text).width
    if(width>extent*1.95+18)continue
    const showFlag=flagFor&&cam.k>=12&&extent>=70
    for(const shift of shifts){
      const [x,y]=at([center[0]+shift,center[1]])
      const extra=showFlag&&y>=32?20:0
      if(x<width/2+3||x>w-width/2-3||y<12||y>h-12||!canFit(x,y-extra/2,width+20,size+13+extra))continue
      const flag=extra&&flagFor(id)
      if(flag){
        ctx.fillStyle='#fff';ctx.fillRect(x-12,y-29,24,17)
        ctx.drawImage(flag,x-11,y-28,22,15)
      }
      ctx.strokeStyle=dark?'#08192be6':'#fffef3cf';ctx.lineWidth=2.8;ctx.strokeText(text,x,y)
      ctx.fillStyle=dark?'#f2fbff':large?'#3d554b':'#496057';ctx.fillText(text,x,y)
    }
  }
  const waters=[
    [152,19,'Pacific Ocean'],[78,-12,'Indian Ocean'],[-37,26,'Atlantic Ocean'],
    [-145,-20,'Pacific Ocean'],[112,13,'South China Sea'],[89,14,'Bay of Bengal'],
    [136,19,'Philippine Sea'],[136,43,'Sea of Japan'],[156,52,'Sea of Okhotsk'],
    [65,14,'Arabian Sea'],[2,57,'North Sea'],[-32,-30,'South Atlantic Ocean'],
    [-75,15,'Caribbean Sea'],[151,-19,'Coral Sea'],[127,-12,'Timor Sea']
  ]
  for(const [lon,lat,label] of minimal?[]:waters){
    const major=label.includes('Ocean')
    if(cam.k<(major?2:9)||cam.k>60)continue
    ctx.font='italic '+(major?18:13)+'px Georgia,serif'
    ctx.letterSpacing=major?'2px':'1px'
    ctx.fillStyle=dark?'#9dcfe7':'#357990'
    const length=ctx.measureText(label).width
    const py=project(lon,lat)[1]
    for(const shift of shifts){
      const [x,y]=at([lon+shift,py])
      if(y<0||y>h||x<=length/2+8||x>=w-length/2-8)continue
      if(canFit(x,y,length+20,25))ctx.fillText(label,x,y)
    }
  }
  ctx.letterSpacing='0px'
}

const fullLandCache=new WeakMap()
function getFullLand(world){
  let p=fullLandCache.get(world)
  if(!p){
    p=new Path2D()
    for(const {path} of world)p.addPath(path)
    fullLandCache.set(world,p)
  }
  return p
}

// Cache the expensive terrain and labels separately from the moving water.
export function drawAtlas(ctx,world,cam,w,h,ids,relief,{style='terrain',dark=false,satellite,flagFor}={}){
  const minimal=style==='minimal',photo=style==='satellite'&&satellite
  ocean(ctx,w,h,cam,dark,minimal)
  const shifts=visibleCopies(cam,w,16/cam.k+1)
  const copies=shifts.map(shift=>{
    const view={x:cam.x-shift,y:cam.y,k:cam.k}
    return {shift,view,items:visible(world,view,w,h)}
  })
  const halo=dark?[[8,'#39c5ff24'],[3,'#63deff55']]:[[13,'#d6faf83d'],[7,'#ddfffa85'],[3,'#f9fff2d9']]
  for(const [width,color] of minimal||photo?[]:halo){
    for(const {view,items} of copies){
      if(!items.length)continue
      ctx.save()
      transform(ctx,view,w,h)
      ctx.lineWidth=width/cam.k;ctx.strokeStyle=color
      for(const {path} of items)ctx.stroke(path)
      ctx.restore()
    }
  }
  for(const {view,items} of copies){
    if(!items.length&&!photo)continue
    ctx.save()
    transform(ctx,view,w,h)
    if(photo){
      ctx.drawImage(photo,-180,-WORLD_H,WORLD_W,WORLD_H*2)
      if(dark){
        ctx.fillStyle='#06163466'
        ctx.fillRect(-180,-WORLD_H,WORLD_W,WORLD_H*2)
      }
    }else for(const {path,color} of items){
      ctx.fillStyle=dark?'#234962':minimal?'#fafaf4':color
      ctx.fill(path,'evenodd')
    }
    if(!minimal&&!photo&&relief){
      const land=items.length===world.length?getFullLand(world):(()=>{const p=new Path2D();for(const {path} of items)p.addPath(path);return p})()
      ctx.save()
      ctx.clip(land,'evenodd')
      ctx.globalCompositeOperation='multiply'
      ctx.globalAlpha=.42
      ctx.drawImage(relief,-180,-WORLD_H,WORLD_W,WORLD_H*2)
      ctx.restore()
    }
    if(dark&&!minimal){
      ctx.strokeStyle='#54ccff38';ctx.lineWidth=3/cam.k
      for(const {path} of items)ctx.stroke(path)
    }
    ctx.strokeStyle=dark?'#88dcf6':photo?'#ffffffbf':'#758f87';ctx.lineWidth=.85/cam.k
    for(const {path} of items)ctx.stroke(path)
    ctx.restore()
  }
  labels(ctx,world,cam,w,h,ids,shifts,{dark:dark||photo,minimal,flagFor})
}

export function drawSelection(ctx,world,cam,w,h,{ids,target,progress,result,hover,time,style='terrain'}){
  if(style==='terrain')sailing(ctx,cam,w,h,time)
  const shifts=visibleCopies(cam,w,16/cam.k+1)
  for(const shift of shifts){
    const view={x:cam.x-shift,y:cam.y,k:cam.k}
    const items=visible(world,view,w,h)
    if(!items.length)continue
    ctx.save()
    transform(ctx,view,w,h)
    for(const item of items){
      const source=ids.includes(item.id)
      if(source||item.id===target){
        paint(ctx,item,cam.k,source?1-progress:Math.min(1,result.ratio*progress),time,source,false,1,
          {comparison:result,progress,sourceIndex:ids.indexOf(item.id),copyIndex:0})
        if(item.focus.w*cam.k<12){
          ctx.beginPath();ctx.arc(...item.center,5/cam.k,0,Math.PI*2)
          ctx.fillStyle=source?(result.parts?.[ids.indexOf(item.id)]?.color??'#214cf4'):'#ff793d';ctx.fill()
          ctx.strokeStyle='white';ctx.lineWidth=1.5/cam.k;ctx.stroke()
        }
      }
      if(item.id===hover){
        ctx.fillStyle='#fff9df4d';ctx.fill(item.path,'evenodd')
        ctx.strokeStyle='#263e59';ctx.lineWidth=1.6/cam.k;ctx.stroke(item.path)
        if(item.focus.w*cam.k<14){
          ctx.beginPath();ctx.arc(...item.center,7/cam.k,0,Math.PI*2)
          ctx.fillStyle='#204fe633';ctx.fill()
          ctx.strokeStyle='#204fe6';ctx.lineWidth=2/cam.k;ctx.stroke()
        }
      }
    }
    ctx.restore()
  }
}

// Tiny boats are anchored to open water, independent of map hit testing.
const crossings=[[137,8],[83,-3],[-33,17],[-143,-13],[165,-22],[-24,47],[58,-20],[-90,-26]]
let boatShapes
function getBoatShapes(){
  return boatShapes??=(typeof Path2D!=='undefined'?[
    new Path2D('M-17 0H17L11 6H-12Z'),
    new Path2D('M0 -28L-1 -3H-15Z'),
    new Path2D('M3 -24L15 -3H2Z')
  ]:null)
}
function sailing(ctx,cam,w,h,time){
  if(cam.k<4||cam.k>32)return
  const boats=getBoatShapes()
  if(!boats)return
  const shifts=visibleCopies(cam,w,12)
  for(const shift of shifts){
    for(const port of crossings){
      const [lon,lat]=port
      const [x,y]=screen(cam,w,h,[lon+shift,project(lon,lat)[1]])
      if(x<24||x>w-34||y<35||y>h-25)continue
      ctx.save()
      const t=time+lon
      ctx.translate(x+Math.sin(.22*t)*4,y+Math.sin(t)*1.3)
      ctx.scale(.86,.86)
      ctx.strokeStyle='#ffffffcf';ctx.lineWidth=1.8;ctx.lineCap='round'
      ctx.beginPath()
      for(let n=0;n<3;n++){
        const dx=Math.sin(t+n)*3
        ctx.moveTo(-21+dx+n*6,7+n*4);ctx.quadraticCurveTo(-3,10+n*4,19+dx-n*6,7+n*4)
      }
      ctx.stroke()
      ctx.rotate(Math.sin(t)*.055)
      ctx.fillStyle='#304b65'
      ctx.fill(boats[0])
      ctx.fillStyle='#fffef1'
      ctx.fill(boats[1])
      ctx.fillStyle='#ff7242'
      ctx.fill(boats[2])
      ctx.strokeStyle='#416681';ctx.lineWidth=1.4
      for(const [a,b] of [[17,-32],[30,-39]]){
        ctx.beginPath();ctx.moveTo(a-5,b);ctx.quadraticCurveTo(a-3,b-2,a,b+2)
        ctx.quadraticCurveTo(a+2,b-2,a+5,b);ctx.stroke()
      }
      ctx.restore()
    }
  }
}
