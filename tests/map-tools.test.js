import {test} from 'node:test'
import assert from 'node:assert/strict'
import {createCanvas,loadImage,Path2D} from '@napi-rs/canvas'
import data from '../public/atlas.json' with {type:'json'}
import {drawAtlas,makeWorld,project,screen,WORLD_H} from '../lib/cartography.js'
import {createOverlay,drawOverlay,hitOverlay,overlayBounds,placeOverlay} from '../lib/overlay.js'

globalThis.Path2D=Path2D
const world=makeWorld(data)
const items=Object.fromEntries(world.map(item=>[item.id,item]))
const context=(w=400,h=300)=>createCanvas(w,h).getContext('2d')
const pixel=(ctx,x,y)=>Array.from(ctx.getImageData(x,y,1,1).data)
const rectangle={center:[10,20],rings:[[[6,18],[14,18],[14,22],[6,22]]]}

test('overlay starts at the destination, keeps projected dimensions and resets independently',()=>{
  const start=createOverlay(items.PH,items.MN)
  assert.deepEqual([start.x,start.y],items.MN.center)
  const moved=placeOverlay({...start,angle:90},181,-100)
  assert.equal(moved.x,-179)
  assert.equal(moved.y,-WORLD_H)
  const rotated=overlayBounds(moved)
  assert.ok(Math.abs(rotated.w-items.PH.box.h)<1e-8)
  assert.ok(Math.abs(rotated.h-items.PH.box.w)<1e-8)
  const reset=createOverlay(items.PH,items.MN)
  assert.equal(reset.angle,0)
  assert.deepEqual(overlayBounds(reset),overlayBounds(start))
  assert.ok(createOverlay(items.FJ,items.MN).box.w<10,'Fiji stays together across the date line')
})

test('drawing and picking use the same camera scale and inverse rotation across the seam',()=>{
  const shape=createOverlay(rectangle,{center:[-179,10]})
  const ctx=context(),target={path:new Path2D()}
  for(const k of [10,20]){
    const cam={x:179,y:10,k}
    const [x,y]=screen(cam,400,300,[181,10])
    for(const angle of [0,45,90,145]){
      const copy={...shape,angle}
      const a=angle*Math.PI/180
      ctx.clearRect(0,0,400,300)
      drawOverlay(ctx,copy,cam,400,300,target)
      for(const [u,v,inside] of [[3,0,true],[0,3,false],[5,0,false]]){
        const sx=x+k*(u*Math.cos(a)-v*Math.sin(a))
        const sy=y+k*(u*Math.sin(a)+v*Math.cos(a))
        assert.equal(hitOverlay(ctx,copy,cam,400,300,sx,sy),inside)
        assert.equal(pixel(ctx,sx,sy)[3]>0,inside)
      }
    }
  }
})

test('zoom flags are requested only for visible labels with enough space',()=>{
  const ctx=context(),seen=[]
  const flagFor=id=>{seen.push(id);return createCanvas(22,15)}
  const [x,y]=items.CN.center
  for(const k of [5,20])drawAtlas(ctx,world,{x,y,k},400,300,[],null,{style:'minimal',flagFor})
  assert.equal(seen.filter(id=>id==='CN').length,1)
  assert.ok(!seen.includes('BR'))
  seen.length=0
  drawAtlas(ctx,world,{x,y,k:20},400,300,['CN'],null,{flagFor})
  assert.ok(!seen.includes('CN'))
})

test('minimal omits terrain texture, dark ocean is navy and satellite repeats without land clipping',async()=>{
  const ctx=context(),cam={x:0,y:0,k:4}
  const satellite=await loadImage('public/satellite.webp')
  assert.deepEqual([satellite.width,satellite.height],[5400,2700])
  drawAtlas(ctx,[],cam,400,300,[],null,{style:'minimal',dark:true})
  const [r,g,b]=pixel(ctx,150,60)
  assert.ok(r<20&&g<55&&b>g)
  const [x,y]=project(16,24)
  const view={x,y,k:16}
  drawAtlas(ctx,world,view,400,300,['LY'],null,{style:'minimal'})
  const plain=pixel(ctx,200,150)
  drawAtlas(ctx,world,view,400,300,['LY'],satellite,{style:'minimal'})
  assert.deepEqual(pixel(ctx,200,150),plain)
  const sample=lon=>{
    drawAtlas(ctx,[],{...view,x:lon},400,300,[],null,{style:'satellite',satellite})
    return pixel(ctx,200,150)
  }
  const desert=sample(x)
  assert.ok(desert[0]>desert[2]&&desert[0]>120)
  assert.deepEqual(sample(x+360),desert)
  assert.notDeepEqual(sample(-40),desert)
})
