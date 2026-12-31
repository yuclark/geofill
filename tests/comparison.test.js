import {test} from 'node:test'
import assert from 'node:assert/strict'
import {compare,percent} from '../lib/engine.js'
import {makeComparison,suggestions,formatValue,dailyPair,validPair,remember,surprise} from '../lib/comparison.js'
import {decodePair} from '../lib/selection.js'

const initial=decodePair('?from=PH&to=MN')

test('completion options bracket the Philippines into Japan and preserve source colors',()=>{
  const pair={...initial,target:'JP'}
  const result=makeComparison(pair)
  const [under,over,next]=suggestions(pair,result)
  assert.equal(under.add,'PA')
  assert.equal(percent(under.ratio),'99.31%')
  assert.equal(over.add,'CZ')
  assert.equal(percent(over.ratio),'100.25%')
  assert.equal(next.pair.target,'IT')
  const mix=makeComparison(under.pair)
  assert.equal(mix.parts[0].color,result.parts[0].color)
  assert.notEqual(mix.parts[1].color,mix.parts[0].color)
  assert.equal(mix.ratio,under.ratio)
  assert.ok(Math.abs(mix.ratio-1)<.01)
})

test('population is a separate metric with explicit missing data and stable counts',()=>{
  const pair=decodePair('?from=PH,PA&to=JP&area=population')
  const population={year:2024,values:{PH:100000000,PA:4000000,JP:10000000}}
  const result=makeComparison(pair,population,'mi')
  assert.equal(result.source,104000000)
  assert.equal(result.full,10)
  assert.equal(result.fraction,.4)
  assert.equal(result.format(result.target),'10,000,000 people')
  assert.deepEqual(makeComparison(pair,{values:{PH:1,JP:1}}).missing,['PA'])
  assert.equal(makeComparison(pair).format(undefined),'Unavailable')
  assert.deepEqual(suggestions(pair,makeComparison(pair)),[])
  assert.equal(formatValue(2.589988110336,'mi'),'1 mi²')
  assert.equal(formatValue(.00714,'pitch'),'1 pitch')
  assert.equal(makeComparison(initial,null,'mi').ratio,compare(initial.ids,initial.target).ratio)
})

test('daily comparisons are deterministic and playable across a full year',()=>{
  const pairs=new Set()
  for(let i=0;i<366;i++){
    const day=new Date(Date.UTC(2028,0,i+1)).toISOString().slice(0,10)
    const pair=dailyPair(day)
    assert.deepEqual(dailyPair(day),pair)
    const {ratio}=makeComparison(pair)
    assert.ok(validPair(pair)&&ratio>=.1&&ratio<1)
    pairs.add(pair.ids[0]+pair.target)
  }
  assert.ok(pairs.size>250)
})

test('history deduplicates pairs, keeps metrics distinct and rejects invalid storage',()=>{
  assert.ok(!validPair({ids:['PH'],target:'PH',metric:'total'}))
  assert.ok(!validPair({ids:['constructor'],target:'PH',metric:'land'}))
  const land={...initial,metric:'land'}
  assert.deepEqual(remember([land,initial],initial),[initial,land])
  for(let i=0;i<20;i++)assert.ok(validPair(surprise(initial)))
})
