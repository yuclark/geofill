import {test} from 'node:test'
import assert from 'node:assert/strict'
import {compare, vessels, measure, silhouette, percent} from '../public/engine.js'
import {countries} from '../public/areas.js'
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
