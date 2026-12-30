import {test} from 'node:test'
import assert from 'node:assert/strict'
import {compare, vessels, copyCount, copyFill, gridLayout, MAX_SCROLL_HEIGHT, measure, silhouette, percent} from '../lib/engine.js'
import {POPULAR_PAIRS, pairSlug, parsePairSlug, describePair, homeJsonLd, pairJsonLd} from '../lib/seo.js'
import {countries} from '../lib/areas.js'
import atlas from '../public/atlas.json' with {type:'json'}

test('Philippines and Mongolia, including the sixth container',()=>{
  const small=compare(['PH'],'MN')
  assert.equal(percent(small.ratio),'19.18%')
  const large=compare(['MN'],'PH')
  assert.equal(large.full,5)
  assert.equal(large.remainder,64116)
  assert.equal(percent(large.fraction),'21.37%')
  assert.equal(vessels(large).length,6)
  assert.equal(compare(['MN','PH'],'PH','land').source,1855677)
})

test('huge ratios preserve all full containers and the remainder',()=>{
  const c=compare(['RU'],'VA')
  assert.ok(vessels(c).length<=2)
  assert.ok(Math.abs(c.target*c.full+c.remainder-c.source)<1e-7)
  assert.deepEqual(vessels(compare(['VA'],'VA')),[1])
})

test('liquid follows area in irregular outlines with holes and waves',()=>{
  const profile=measure([[[0,0],[2,2],[0,2]],[[.2,1],[.5,1],[.5,1.5],[.2,1.5]]])
  assert.ok(Math.abs(profile.total-1.85)<.002)
  const waves=Array.from({length:profile.resolution},(_,i)=>.08*Math.sin(i/28))
  for(const p of [.01,.15,.5,.94]){
    assert.ok(Math.abs(profile.below(profile.surface(p,waves),waves)-p)<.0001)
  }
})

test('all countries have measurable geometry and consistent areas',()=>{
  assert.equal(new Set(countries.map(c=>c.id)).size,countries.length)
  for(const {id,total,land} of countries) {
    assert.ok(land>0 && land<=total,id)
    const m=measure(silhouette(atlas[id]))
    assert.ok(m.total>0 && Math.abs(m.below(m.surface(.5))-.5)<.001,id)
  }
})

test('even the smallest percentage stays readable without rounding to zero',()=>{
  assert.equal(percent(compare(['VA'],'RU').ratio),'0.0000026%')
})

test('exact copy layout handles 1,000 copies directly and 35M copies via virtual scroll',()=>{
  // ~1,079 exact copies (Canada -> Cyprus) all fit at once on a desktop viewport.
  const mid=compare(['CA'],'CY')
  const midTotal=copyCount(mid)
  assert.ok(midTotal>1000 && midTotal<1200,'expected ~1079 copies, got '+midTotal)
  const midGrid=gridLayout(midTotal,560,440,{scrollable:true})
  assert.equal(midGrid.virtual,false)
  assert.equal(midGrid.truncated,false)
  assert.ok(midGrid.cols*midGrid.rows>=midTotal)
  assert.equal(copyFill(0,midTotal,mid,1),1)
  assert.ok(Math.abs(copyFill(midTotal-1,midTotal,mid,1)-mid.fraction)<1e-9)

  // ~38.9M exact copies (Russia -> Vatican City) virtualize with O(1) memory and bounded scroll height.
  const huge=compare(['RU'],'VA')
  const hugeTotal=copyCount(huge)
  assert.equal(hugeTotal,huge.full+(huge.fraction>0?1:0))
  assert.ok(hugeTotal>38_000_000)
  const hugeGrid=gridLayout(hugeTotal,560,440,{scrollable:true})
  assert.equal(hugeGrid.virtual,true)
  assert.ok(hugeGrid.scrollHeight<=MAX_SCROLL_HEIGHT)
  assert.ok(hugeGrid.maxLogicalScroll>0&&hugeGrid.maxDomScroll>0)
  assert.equal(copyFill(0,hugeTotal,huge,1),1)
  assert.equal(copyFill(hugeTotal-1,hugeTotal,huge,1),huge.fraction>0?huge.fraction:1)
  assert.equal(copyFill(hugeTotal-1,hugeTotal,huge,0),0)

  // Non-integer huge ratio (Russia -> Malta) preserves the exact partial final copy.
  const malta=compare(['RU'],'MT')
  const mtTotal=copyCount(malta)
  assert.ok(malta.fraction>0&&mtTotal===malta.full+1)
  assert.ok(Math.abs(copyFill(mtTotal-1,mtTotal,malta,1)-malta.fraction)<1e-9)
})

test('SEO slugs, popular pairs, and JSON-LD structured data stay valid',()=>{
  assert.ok(POPULAR_PAIRS.length>=50)
  for(const [a,b] of POPULAR_PAIRS){
    const slug=pairSlug(a,b)
    assert.deepEqual(parsePairSlug(slug),{from:a,to:b})
    const info=describePair(a,b)
    assert.ok(info.headline.length>10&&info.summary.length>30)
  }
  assert.equal(parsePairSlug('philippines-vs-philippines'),null)
  assert.equal(parsePairSlug('not-a-real-slug'),null)
  assert.equal(homeJsonLd().length,2)
  assert.equal(pairJsonLd('PH','MN').length,2)
})
