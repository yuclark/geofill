import {test} from 'node:test'
import assert from 'node:assert/strict'
import {createCanvas,Path2D,loadImage} from '@napi-rs/canvas'
import data from '../public/atlas.json' with {type:'json'}
import {makeWorld,project,locate,cameraFor,screen,drawAtlas,drawSelection} from '../lib/cartography.js'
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
    drawSelection(ctx,world,cam,w,h,{...initial,progress,result:compare(['PH'],'MN'),time:1})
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
  const pair=pick(initial,'add','JP')
  assert.deepEqual(pick(pair,'to','JP'),{ids:['PH','MN'],target:'JP',metric:'total'})
  assert.deepEqual(pick(pair,'swap'),{ids:['MN','JP'],target:'PH',metric:'total'})
  assert.deepEqual(pick(pair,'add','MN'),pair)
  assert.deepEqual(pick(initial,'remove','PH'),initial)
})

test('country queries and share URL validation',()=>{
  assert.equal(search('PH')[0].id,'PH')
  assert.equal(search('USA')[0].id,'US')
  assert.deepEqual(decodePair('?from=JP,KR,JP&to=CN&area=land'),{ids:['JP','KR'],target:'CN',metric:'land'})
  assert.deepEqual(decodePair('?from=PH&to=PH'),initial)
  assert.deepEqual(decodePair('?from=__proto__&to=JP'),initial)
})
