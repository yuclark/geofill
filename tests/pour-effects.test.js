import {test} from 'node:test'
import assert from 'node:assert/strict'
import {createCanvas,Path2D} from '@napi-rs/canvas'
import {copyCount,gridLayout} from '../lib/engine.js'
import {contributions,copyLayers,remaining} from '../lib/pour-effects.js'
import {loadAtlas,makeShape,paint,drawGroup} from '../lib/liquid.js'

globalThis.Path2D=Path2D
await loadAtlas({ZZ:[[[0,0],[10000,0],[10000,10000],[0,10000]]]})
const blue='#104aff',green='#00b53b'
const result={
  source:200,target:100,ratio:2,full:2,fraction:0,metric:'total',
  parts:[{id:'A',value:125,color:blue},{id:'B',value:75,color:green}]
}
const square=makeShape([[[0,0],[100,0],[100,100],[0,100]]])
const pixel=(ctx,x,y)=>[...ctx.getImageData(x,y,1,1).data]
const isBlue=([r,g,b])=>b>g+60&&b>r+60
const isGreen=([r,g,b])=>g>b+50&&g>r+50

test('source drainage and copy boundaries conserve the amount poured',()=>{
  const parts=contributions(result)
  assert.deepEqual(copyLayers(parts,0,1),[{top:1,color:blue}])
  assert.deepEqual(copyLayers(parts,1,.4),[{top:.25,color:blue},{top:.4,color:green}])
  assert.deepEqual(copyLayers(parts,1,0),[])
  for(const p of [0,.1,.5,.625,.83,1]){
    const left=parts.reduce((sum,part,i)=>sum+remaining(part,p)*result.parts[i].value,0)
    assert.ok(Math.abs(left-result.source*(1-p))<1e-9)
  }
})

test('map paint drains in order and respects a supplied destination copy index',()=>{
  const ctx=createCanvas(100,100).getContext('2d')
  const options={comparison:result,progress:.75}
  paint(ctx,square,1,.25,1,true,false,1,{...options,sourceIndex:0})
  assert.ok(!isBlue(pixel(ctx,50,90)))
  paint(ctx,square,1,.25,1,true,false,1,{...options,sourceIndex:1})
  assert.ok(isGreen(pixel(ctx,50,50)))
  paint(ctx,square,1,.5,1,false,false,1,{...options,copyIndex:1})
  assert.ok(isBlue(pixel(ctx,50,90)))
  assert.ok(isGreen(pixel(ctx,50,64)))
})

test('moving color boundaries follow the area of a tapered vessel with a hole',()=>{
  const ctx=createCanvas(300,300).getContext('2d')
  const shape=makeShape([[[0,0],[300,300],[0,300]],[[25,175],[100,175],[100,230],[25,230]]])
  const comparison={...result,ratio:1,target:200}
  for(const time of [0,1.2]){
    paint(ctx,shape,1,.85,time,false,true,.4,{comparison})
    const data=ctx.getImageData(0,0,300,300).data
    let a=0,b=0
    for(let i=0;i<data.length;i+=4){
      if(data[i+2]>data[i+1]+60) a++
      if(data[i+1]>data[i+2]+50) b++
    }
    assert.ok(Math.abs(a/shape.gauge.total-.625)<.015)
    assert.ok(Math.abs(b/shape.gauge.total-.225)<.015)
    assert.equal(pixel(ctx,50,200)[3],0)
  }
})

test('compact preview uses the active copy and its local fill',()=>{
  const comparison={...result,ratio:1,full:1,originalRatio:2,copyIndex:1,overallProgress:.75}
  const ctx=createCanvas(100,100).getContext('2d')
  drawGroup(ctx,{x:0,y:0,w:100,h:100},['ZZ'],comparison,.5,0,false)
  assert.ok(isBlue(pixel(ctx,50,82)))
  assert.ok(isGreen(pixel(ctx,50,60)))
  assert.ok(!isGreen(pixel(ctx,50,24)))
})

test('population uses animated, discrete dots with deterministic export frames',()=>{
  const ctx=createCanvas(100,100).getContext('2d')
  const comparison={...result,metric:'population'}
  function frame(time){
    ctx.clearRect(0,0,100,100)
    paint(ctx,square,1,1,time,false,true,1,{comparison,copyIndex:1})
    return ctx.getImageData(5,5,90,90).data
  }
  const still=frame(0)
  let a=0,b=0
  for(let i=0;i<still.length;i+=4){
    if(still[i+2]>still[i+1]+60) a++
    if(still[i+1]>still[i+2]+50) b++
  }
  assert.ok(a>200&&b>a*2&&a+b<90*90*.55)
  assert.notDeepEqual(frame(1),still)
  assert.deepEqual(frame(0),still)
})

test('overflow crosses the gap only during transfer, respecting reduced motion',()=>{
  const ctx=createCanvas(200,100).getContext('2d')
  function gap(progress,time,reduced=false){
    ctx.clearRect(0,0,200,100)
    drawGroup(ctx,{x:0,y:0,w:200,h:100},['ZZ'],result,progress,time,false,{reduced})
    return ctx.getImageData(95,0,10,100).data
  }
  const empty=gap(.25,0)
  assert.ok(empty.every(n=>!n))
  const stream=gap(.75,.3)
  assert.notDeepEqual(stream,empty)
  assert.notDeepEqual(stream,gap(.75,.7))
  assert.deepEqual(gap(.75,.3,true),empty)
  assert.deepEqual(gap(1,.3),empty)
})

test('export sprites retain mixed copies and change with color and metric',t=>{
  globalThis.document={createElement:()=>createCanvas(1,1)}
  t.after(()=>{delete globalThis.document})
  const ctx=createCanvas(400,300).getContext('2d')
  const comparison={...result,source:1200,ratio:12,full:12,parts:[{value:450,color:blue},{value:750,color:green}]}
  function render(c){
    ctx.clearRect(0,0,400,300)
    drawGroup(ctx,{x:0,y:0,w:400,h:300},['ZZ'],c,1,0,false)
  }
  render(comparison)
  assert.ok(isBlue(pixel(ctx,50,50)))
  assert.ok(isBlue(pixel(ctx,50,175)))
  assert.ok(isGreen(pixel(ctx,50,125)))
  assert.ok(isGreen(pixel(ctx,150,150)))
  render({...comparison,parts:[{value:1200,color:green}]})
  assert.ok(isGreen(pixel(ctx,50,50)))
  render({...comparison,metric:'population'})
  const data=ctx.getImageData(25,25,50,50).data
  assert.ok(data.some((n,i)=>i%4===0&&n>230))
})

test('a virtual grid jumps directly to the last few copies of a huge pour',()=>{
  const ratio=38000000.25
  const comparison={...result,source:ratio,target:1,ratio,full:Math.floor(ratio),fraction:.25,
    parts:[{value:38000000,color:blue},{value:.25,color:green}]}
  const total=copyCount(comparison)
  const {maxLogicalScroll}=gridLayout(total,180,90)
  const ctx=createCanvas(180,90).getContext('2d')
  const info=drawGroup(ctx,{x:0,y:0,w:180,h:90},['ZZ'],comparison,1,0,false,
    {scrollable:true,scrollTop:maxLogicalScroll})
  assert.equal(info.layout.virtual,true)
  assert.equal(info.lastIndex,total-1)
  assert.ok(info.lastIndex-info.firstIndex<60)
  assert.ok(isGreen(pixel(ctx,9,87)))
})
