import {byId,countries} from './areas.js'
import {compare,number,ratioText} from './engine.js'

const colors=['#2462ed','#009581','#a049c2','#dc4865','#b57a00','#02779c']
export function sourceColor(i){
  return colors[i] || 'hsl('+Math.round((i*137.508)%360)+', 65%, 43%)'
}

export function formatValue(value,unit){
  if(!Number.isFinite(value))return 'Unavailable'
  if(unit==='people')return number(value,0)+(Math.round(value)===1?' person':' people')
  if(unit==='mi')return ratioText(value/2.589988110336)+' mi²'
  // A familiar 105 m × 68 m football pitch.
  if(unit==='pitch')return ratioText(value/.00714)+(ratioText(value/.00714)==='1'?' pitch':' pitches')
  return ratioText(value)+' km²'
}

export function makeComparison({ids,target,metric},population,unit='km'){
  const people=metric==='population'
  const values=people?population?.values:null
  const valueFor=id=>people?values?.[id]:byId[id]?.[metric]
  const missing=[...ids,target].filter(id=>id&&!(valueFor(id)>0))
  const parts=ids.map((id,i)=>({id,value:valueFor(id),color:sourceColor(i)}))
  const format=value=>formatValue(value,people?'people':unit)
  const result=missing.length?compare([],null):compare(ids,target,metric,values)
  return {...result,parts,format,metric,valueFor,missing,year:people?population?.year:null}
}

export function suggestions(pair,result){
  if(!result.source||!result.target)return []
  const {ids,target,metric}=pair
  const pool=countries.filter(c=>c.id!==target&&!ids.includes(c.id)&&result.valueFor(c.id)>0)
  const next=[]
  if(result.short>0){
    const byGap=pool.slice().sort((a,b)=>Math.abs(result.valueFor(a.id)-result.short)-Math.abs(result.valueFor(b.id)-result.short))
    for(const side of [true,false]){
      const match=byGap.find(c=>(result.valueFor(c.id)<=result.short)===side)
      if(match)next.push({pair:{...pair,ids:[...ids,match.id]},add:match.id,ratio:(result.source+result.valueFor(match.id))/result.target})
    }
  }
  const nearest=pool.sort((a,b)=>Math.abs(result.valueFor(a.id)-result.source)-Math.abs(result.valueFor(b.id)-result.source))[0]
  if(nearest)next.push({pair:{ids,target:nearest.id,metric},ratio:result.source/result.valueFor(nearest.id)})
  return next
}

// Near matches, dramatic differences and comparisons that look different on Mercator.
const curiosities=[['PH','IT'],['CA','CY'],['IN','GL'],['JP','PH'],['SG','RU'],['IS','KR'],['EG','ZA'],['GL','CD'],['AU','BR'],['GB','NZ'],['BD','RU'],['VN','DE'],['NG','US'],['ID','US'],['FI','PH']]
export function surprise(pair,population){
  const pool=curiosities.filter(([a,b])=>(a!==pair.ids[0]||b!==pair.target)&&
    (pair.metric!=='population'||(population?.values[a]&&population?.values[b])))
  const [id,target]=pool[Math.floor(Math.random()*pool.length)]||['PH','JP']
  return {ids:[id],target,metric:pair.metric}
}

export function dailyPair(date){
  // UTC calendar day, independent of browser locale and the selected metric.
  const day=Math.floor(Date.parse(date+'T00:00:00Z')/86400000)
  const pool=countries.filter(c=>c.total>150000&&c.total<9000000)
  const target=pool[(day*37+11)%pool.length]
  const sources=countries.filter(c=>c.total>=target.total*.1&&c.total<target.total*.99)
  return {ids:[sources[(day*53+7)%sources.length].id],target:target.id,metric:'total'}
}

export const keyFor=pair=>pair.ids.join(',')+'>'+pair.target+':'+pair.metric
export function remember(list,pair){
  return [pair,...list.filter(p=>keyFor(p)!==keyFor(pair))].slice(0,40)
}
export function validPair(p){
  return p&&Array.isArray(p.ids)&&p.ids.length>0&&p.ids.every(id=>typeof id==='string'&&Object.hasOwn(byId,id))&&
    new Set(p.ids).size===p.ids.length&&typeof p.target==='string'&&Object.hasOwn(byId,p.target)&&!p.ids.includes(p.target)&&
    ['land','total','population'].includes(p.metric)
}
