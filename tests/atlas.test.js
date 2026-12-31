import {test} from 'node:test'
import assert from 'node:assert/strict'
import {createCanvas,Path2D,loadImage} from '@napi-rs/canvas'
import data from '../public/atlas.json' with {type:'json'}
import {WORLD_H,makeWorld,project,locate,cameraFor,screen,drawAtlas,drawSelection,wrapX,nearestX,visibleCopies,minScale,clampY} from '../lib/cartography.js'
import {route} from '../lib/route.js'
import {compare} from '../lib/engine.js'
import {decodePair,pick,initial,search} from '../lib/selection.js'

globalThis.Path2D=Path2D
const world=makeWorld(data)
const items=Object.fromEntries(world.map(item=>[item.id,item]))
const relief=await loadImage('public/relief.webp')

for(const [w,h,left,bottom] of [[1360,756,362,0],[390,746,0,265],[320,470,0,240]]){
  test('selected countries fit the available map and accept clicks at '+w+'px',()=>{
    const ctx=createCanvas(w,h).getContext('2d')
    const ids=['PH','MN']
    const cam=cameraFor(world,ids,w,h,left,bottom)
    for(const id of ids){
      const box=items[id].box
      const [x,y]=screen(cam,w,h,[box.x,box.y])
      assert.ok(x>=left && x+box.w*cam.k<=w)
      assert.ok(y>=34 && y+box.h*cam.k<=h-bottom-34)
    }
    for(const [expected,lon,lat] of [['PH',121.1,14.6],['MN',106.9,47.9],['CN',116.4,39.9],[undefined,137,8]]){
      const point=screen(cam,w,h,project(lon,lat))
      assert.equal(locate(ctx,world,cam,w,h,...point),expected)
    }
  })
}

test('rendering fills more of the destination over time',()=>{
  const w=1000,h=720
  const ctx=createCanvas(w,h).getContext('2d')
  const cam=cameraFor(world,['PH','MN'],w,h,0,0)
  const box=items.MN.box
  const [x,y]=screen(cam,w,h,[box.x,box.y])
  function count(progress){
    drawAtlas(ctx,world,cam,w,h,['PH','MN'],relief)
    drawSelection(ctx,world,cam,w,h,{...decodePair('?from=PH&to=MN'),progress,result:compare(['PH'],'MN'),time:1})
    route(ctx,cam,w,h,items.PH,items.MN,progress,1)
    const pixels=ctx.getImageData(x,y,box.w*cam.k,box.h*cam.k).data
    let filled=0
    for(let i=0;i<pixels.length;i+=4)if(pixels[i+2]>pixels[i]+75)filled++
    return filled
  }
  const a=count(0),b=count(.5),c=count(1)
  assert.ok(b>a+100&&c>b+100,[a,b,c])
})

test('map picks and swaps never duplicate a country',()=>{
  const example=decodePair('?from=PH&to=MN')
  const pair=pick(example,'add','JP')
  assert.deepEqual(pick(pair,'to','JP'),{ids:['PH','MN'],target:'JP',metric:'total'})
  assert.deepEqual(pick(pair,'swap'),{ids:['MN','JP'],target:'PH',metric:'total'})
  assert.deepEqual(pick(pair,'add','MN'),pair)
  assert.deepEqual(pick(example,'remove','PH'),example)
  const cleared=pick(pair,'clear')
  assert.deepEqual(cleared,{ids:[],target:null,metric:'total'})
  assert.equal(compare(cleared.ids,cleared.target).ratio,0)
  const one=pick(cleared,'from','JP')
  assert.deepEqual(one,{ids:['JP'],target:null,metric:'total'})
  assert.deepEqual(pick(one,'swap'),{ids:[],target:'JP',metric:'total'})
  assert.deepEqual(pick(one,'to','PH'),{ids:['JP'],target:'PH',metric:'total'})
})

test('country queries and share URL validation',()=>{
  assert.deepEqual(initial,{ids:[],target:null,metric:'total'})
  assert.deepEqual(decodePair(''),initial)
  assert.equal(search('PH')[0].id,'PH')
  assert.equal(search('USA')[0].id,'US')
  assert.deepEqual(decodePair('?from=JP,KR,JP&to=CN&area=land'),{ids:['JP','KR'],target:'CN',metric:'land'})
  assert.deepEqual(decodePair('?from=PH&to=PH'),initial)
  assert.deepEqual(decodePair('?from=__proto__&to=JP'),initial)
})

test('horizontal space wraps seamlessly for panning, picking, framing, and rendering',()=>{
  assert.equal(wrapX(185),-175)
  assert.equal(wrapX(-185),175)
  assert.equal(wrapX(540),-180)
  assert.equal(nearestX(-170,170),190)
  assert.equal(nearestX(170,-170),-190)
  assert.deepEqual(visibleCopies({x:175,y:0,k:10},600,1),[0,360])
  assert.deepEqual(visibleCopies({x:0,y:0,k:2},1000,1),[-360,0,360])

  // Picking works identically on wrapped copies of the globe.
  const w=1200,h=700
  const ctx=createCanvas(w,h).getContext('2d')
  const cam={x:179,y:0,k:5}
  for(const [expected,lon,lat,shift] of [['JP',138.2,36.2,0],['US',-100,40,360],['PH',121.1,14.6,0],['MX',-102,23,360]]){
    const [px,py]=project(lon,lat)
    const pt=screen(cam,w,h,[px+shift,py])
    assert.equal(locate(ctx,world,cam,w,h,...pt),expected)
  }

  // Pacific pairs frame across the antimeridian instead of spanning the whole globe.
  const pacific=cameraFor(world,['PH','US'],1400,800,360,0)
  assert.ok(pacific.k>4,'expected tight Pacific framing, got k='+pacific.k)
  assert.ok(pacific.x>120||pacific.x<-100,'expected camera centered over the Pacific, got x='+pacific.x)

  // Rendering across the date line paints land on both sides of 180°.
  drawAtlas(ctx,world,cam,w,h,['PH','US'],relief)
  drawSelection(ctx,world,cam,w,h,{ids:['PH'],target:'US',metric:'total',progress:1,result:compare(['PH'],'US'),time:1})
  route(ctx,cam,w,h,items.PH,items.US,1,1)
  const usPt=screen(cam,w,h,[project(-100,40)[0]+360,project(-100,40)[1]])
  const px=ctx.getImageData(Math.round(usPt[0]),Math.round(usPt[1]),1,1).data
  assert.ok(px[0]>200&&px[0]>px[2],'expected orange US target on wrapped copy, got '+[...px])

  // Whole-world and zoomed-out desktop views fill top-to-bottom with zero empty polar gap.
  const full=cameraFor(world,[],1884,909,362,0)
  assert.ok(full.k>=minScale(909,0))
  assert.ok(full.y-909/(2*full.k)>=-WORLD_H-1e-6)
  assert.ok(full.y+909/(2*full.k)<=WORLD_H+1e-6)
  assert.equal(clampY(-90,full.k,909,0),0)
  assert.equal(clampY(90,full.k,909,0),0)
})
