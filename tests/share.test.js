import {test} from 'node:test'
import assert from 'node:assert/strict'
import {createCanvas,Path2D} from '@napi-rs/canvas'
import atlas from '../public/atlas.json' with {type:'json'}
import {compare} from '../lib/engine.js'
import {loadAtlas} from '../lib/liquid.js'
import {embedMarkup,pairLabels,pairPath,parseSharedPair,shareAmount} from '../lib/share.js'
import {drawVideoFrame,videoDuration,videoHeight,videoWidth} from '../lib/video.js'

const pair={ids:['PH','IT'],target:'JP',metric:'land'}

test('sharing, image and embed URLs round-trip the same combined pair and metric',()=>{
  for(const metric of ['total','land','population']){
    const selection={...pair,metric}
    for(const path of ['/share','/embed','/share/image']){
      const url=new URL(pairPath(selection,path),'https://example.org')
      assert.equal(url.pathname,path)
      assert.deepEqual(parseSharedPair(url.searchParams),selection)
      assert.deepEqual(parseSharedPair(Object.fromEntries(url.searchParams)),selection)
    }
  }
  assert.deepEqual(parseSharedPair({from:'PH,IT,IT',to:'JP'}),{...pair,metric:'total'})
  assert.equal(pairLabels({...pair,metric:'population'}).measure,'Population')
  assert.equal(shareAmount(1.5),'1.5×')
  assert.equal(shareAmount(.25),'25%')
})

test('bad or ambiguous input never generates a comparison for a different pair',()=>{
  for(const search of ['','to=JP','from=PH','from=IT,JP&to=JP','from=PH,&to=JP',
    'from=__proto__&to=JP','from=IT&to=constructor','from=ZZ&to=JP','from=PH&to=JP&area=water',
    'from=PH&to=JP&area=constructor','from=PH&to=IT&to=JP','from=PH&from=IT&to=JP',
    'from=PH&to=JP&area=population&area=land']){
    assert.equal(parseSharedPair(new URLSearchParams(search)),null,search)
  }
  assert.equal(parseSharedPair({from:['PH','IT'],to:'JP'}),null)
  assert.equal(parseSharedPair({from:'PH',to:'JP',area:['total','land']}),null)
})

test('iframe code preserves the host and accessible comparison title',()=>{
  const code=embedMarkup(pair,'https://example.org/compare/old#test')
  assert.match(code,/src="https:\/\/example.org\/embed\?from=PH%2CIT&amp;to=JP&amp;area=land"/)
  assert.match(code,/title="GeoFill — Philippines \+ Italy vs Japan \(Land area\)"/)
  assert.throws(()=>embedMarkup(pair,'file:///GeoFill.html'))
})

test('six-second portrait video progressively fills the target and retains the watermark',async()=>{
  globalThis.Path2D=Path2D
  await loadAtlas(atlas)
  assert.equal(videoDuration,6000)
  assert.equal(videoWidth/videoHeight,9/16)
  const ctx=createCanvas(videoWidth,videoHeight).getContext('2d')
  const result=compare(pair.ids,pair.target,pair.metric)
  function bluePixels(x,y,w,h){
    const pixels=ctx.getImageData(x,y,w,h).data
    let count=0
    for(let i=0;i<pixels.length;i+=4)if(pixels[i+2]>pixels[i]+75)count++
    return count
  }
  const amounts=[0,3000,6000].map(time=>{
    drawVideoFrame(ctx,pair,result,time)
    assert.ok(bluePixels(0,0,250,100)>100)
    return bluePixels(60,682,600,340)
  })
  assert.ok(amounts[0]<amounts[1]&&amounts[1]<amounts[2])
})
