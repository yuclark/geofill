import {bounds, signedArea, clamp} from './engine.js'
import {byId} from './areas.js'
import {makeShape, paint} from './liquid.js'

export const project = (lon,lat) => [lon,-73*Math.sin(lat*Math.PI/180)]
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
  let x=0,y=0,k=Math.min(visibleW/366,visibleH/152)
  if(items.length){
    const corners=items.flatMap(({focus:b})=>[[b.x,b.y],[b.x+b.w,b.y+b.h]])
    const b=bounds([corners])
    x=b.x+b.w/2; y=b.y+b.h/2
    k=Math.max(k,Math.min((visibleW-48)/Math.max(4,b.w*1.36),
      (visibleH-80)/Math.max(4,b.h*1.27),1800))
    k=Math.max(.5,k)
  }
  return {x:x-left/2/k,y:y+bottom/2/k,k}
}

export const screen=(cam,w,h,[x,y])=>[w/2+(x-cam.x)*cam.k,h/2+(y-cam.y)*cam.k]
export function locate(ctx,world,cam,w,h,sx,sy){
  const x=(sx-w/2)/cam.k+cam.x, y=(sy-h/2)/cam.k+cam.y
  return world.findLast(({box:b,path})=> x>=b.x && x<=b.x+b.w && y>=b.y && y<=b.y+b.h &&
      ctx.isPointInPath(path,x,y,'evenodd'))?.id
}
function transform(ctx,cam,w,h){
  ctx.translate(w/2,h/2);ctx.scale(cam.k,cam.k);ctx.translate(-cam.x,-cam.y)
  ctx.lineJoin='round';ctx.lineCap='round'
}
function visible(items,cam,w,h){
  return items.filter(({box:b})=>Math.abs(b.x+b.w/2-cam.x)<(w/cam.k+b.w)/2+.5&&
    Math.abs(b.y+b.h/2-cam.y)<(h/cam.k+b.h)/2+.5)
}

function ocean(ctx,w,h,cam){
  const sea=ctx.createLinearGradient(0,0,w*.5,h)
  sea.addColorStop(0,'#b2e6ef');sea.addColorStop(1,'#8ed9ef')
  ctx.fillStyle=sea;ctx.fillRect(0,0,w,h)
  ctx.save()
  transform(ctx,cam,w,h)
  ctx.strokeStyle='rgba(255,255,255,.37)'
  ctx.lineWidth=.85/cam.k
  ctx.beginPath()
  const step=cam.k>60?2:cam.k>7?10:20
  for(let x=-180;x<=180;x+=step){ctx.moveTo(x,-73);ctx.lineTo(x,73)}
  for(let lat=-80;lat<=80;lat+=step){
    const y=project(0,lat)[1]
    ctx.moveTo(-180,y);ctx.lineTo(180,y)
  }
  ctx.stroke()
  ctx.restore()
}

function labels(ctx,items,cam,w,h,ids){
  const boxes=[]
  const at=p=>screen(cam,w,h,p)
  const canFit=(x,y,w,h)=>{
    const b=[x-w/2,y-h/2,x+w/2,y+h/2]
    if(boxes.some(a=>a[0]<b[2]&&a[1]<b[3]&&a[2]>b[0]&&a[3]>b[1]))return false
    boxes.push(b);return true
  }
  for(const item of items.filter(c=>ids.includes(c.id))){
    const [x,y]=at(item.center)
    canFit(x,y,100,42)
  }
  ctx.textAlign='center';ctx.textBaseline='middle';ctx.lineJoin='round'
  for(const {center,id,label} of items){
    if(ids.includes(id)) continue
    const [x,y]=at(center)
    const extent=Math.sqrt(byId[id].total)*cam.k/109
    if(x<4||y<12||x>w-4||y>h-12||extent<30)continue
    const large=extent>100
    const size=clamp(9.8+extent/43,10,17)
    ctx.font=(large?'600 ':'500 ')+Math.round(size)+'px "Segoe UI",Arial,sans-serif'
    ctx.letterSpacing=large?'2px':'.2px'
    const text=large?label.toUpperCase():label
    const width=ctx.measureText(text).width
    if(x<width/2+3||x>w-width/2-3||width>extent*1.95+18||!canFit(x,y,width+20,size+13))continue
    ctx.strokeStyle='#fffef3cf';ctx.lineWidth=2.8;ctx.strokeText(text,x,y)
    ctx.fillStyle=large?'#3d554b':'#496057';ctx.fillText(text,x,y)
  }
  const waters=[
    [152,19,'Pacific Ocean'],[78,-12,'Indian Ocean'],[-37,26,'Atlantic Ocean'],
    [-145,-20,'Pacific Ocean'],[112,13,'South China Sea'],[89,14,'Bay of Bengal'],
    [136,19,'Philippine Sea'],[136,43,'Sea of Japan'],[156,52,'Sea of Okhotsk'],
    [65,14,'Arabian Sea'],[2,57,'North Sea'],[-32,-30,'South Atlantic Ocean'],
    [-75,15,'Caribbean Sea'],[151,-19,'Coral Sea'],[127,-12,'Timor Sea']
  ]
  for(const [lon,lat,label] of waters){
    const [x,y]=at(project(lon,lat))
    const major=label.includes('Ocean')
    if(cam.k<(major?2:9)||cam.k>60||x<0||x>w||y<0||y>h)continue
    ctx.font='italic '+(major?18:13)+'px Georgia,serif'
    ctx.letterSpacing=major?'2px':'1px'
    ctx.fillStyle='#357990'
    const length=ctx.measureText(label).width
    if(x>length/2+8&&x<w-length/2-8&&canFit(x,y,length+20,25))ctx.fillText(label,x,y)
  }
  ctx.letterSpacing='0px'
}

// Cache the expensive terrain and labels separately from the moving water.
export function drawAtlas(ctx,world,cam,w,h,ids,relief){
  ocean(ctx,w,h,cam)
  const items=visible(world,cam,w,h)
  ctx.save()
  transform(ctx,cam,w,h)
  for(const [width,color] of [[13,'#d6faf83d'],[7,'#ddfffa85'],[3,'#f9fff2d9']]){
    ctx.lineWidth=width/cam.k;ctx.strokeStyle=color
    for(const {path} of items)ctx.stroke(path)
  }
  for(const {path,color} of items){
    ctx.fillStyle=color;ctx.fill(path,'evenodd')
  }
  if(relief){
    ctx.globalCompositeOperation='multiply'
    ctx.globalAlpha=.42
    ctx.drawImage(relief,-180,-73,360,146)
    ctx.globalAlpha=1;ctx.globalCompositeOperation='source-over'
  }
  ctx.strokeStyle='#758f87';ctx.lineWidth=.85/cam.k
  for(const {path} of items)ctx.stroke(path)
  ctx.restore()
  labels(ctx,items,cam,w,h,ids)
}

export function drawSelection(ctx,world,cam,w,h,{ids,target,progress,result,hover,time}){
  sailing(ctx,cam,w,h,time)
  ctx.save()
  transform(ctx,cam,w,h)
  const items=visible(world,cam,w,h)
  for(const item of items){
    const source=ids.includes(item.id)
    if(source||item.id===target){
      paint(ctx,item,cam.k,source?1-progress:Math.min(1,result.ratio*progress),time,source,false)
      if(item.focus.w*cam.k<12){
        ctx.beginPath();ctx.arc(...item.center,5/cam.k,0,Math.PI*2)
        ctx.fillStyle=source?'#214cf4':'#ff793d';ctx.fill()
        ctx.strokeStyle='white';ctx.lineWidth=1.5/cam.k;ctx.stroke()
      }
    }
    if(item.id===hover){
      ctx.fillStyle='#fff9df4d';ctx.fill(item.path,'evenodd')
      ctx.strokeStyle='#263e59';ctx.lineWidth=1.6/cam.k;ctx.stroke(item.path)
    }
  }
  ctx.restore()
}

// Tiny boats are anchored to open water, independent of map hit testing.
const crossings=[[137,8],[83,-3],[-33,17],[-143,-13],[165,-22],[-24,47],[58,-20],[-90,-26]]
function sailing(ctx,cam,w,h,time){
  if(cam.k<4||cam.k>32)return
  for(const port of crossings){
    const [x,y]=screen(cam,w,h,project(...port))
    if(x<24||x>w-34||y<35||y>h-25)continue
    ctx.save()
    const t=time+port[0]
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
    ctx.fill(new Path2D('M-17 0H17L11 6H-12Z'))
    ctx.fillStyle='#fffef1'
    ctx.fill(new Path2D('M0 -28L-1 -3H-15Z'))
    ctx.fillStyle='#ff7242'
    ctx.fill(new Path2D('M3 -24L15 -3H2Z'))
    ctx.strokeStyle='#416681';ctx.lineWidth=1.4
    for(const [a,b] of [[17,-32],[30,-39]]){
      ctx.beginPath();ctx.moveTo(a-5,b);ctx.quadraticCurveTo(a-3,b-2,a,b+2)
      ctx.quadraticCurveTo(a+2,b-2,a+5,b);ctx.stroke()
    }
    ctx.restore()
  }
}
