import {byId,countries} from './areas.js'

export const initial={ids:['PH'],target:'MN',metric:'total'}

export function decodePair(search){
  const params=new URLSearchParams(search)
  const ids=[...new Set((params.get('from')||'').split(','))]
  const target=params.get('to')
  if(!Object.hasOwn(byId,target)||ids.includes(target)||!ids.every(id=>Object.hasOwn(byId,id)))return initial
  return {ids,target,metric:['land','population'].includes(params.get('area'))?params.get('area'):'total'}
}

export function pick(pair,kind,id){
  const {ids,target}=pair
  if(kind==='clear')return {ids:[],target:null,metric:pair.metric}
  if(kind==='swap'){
    if(!ids.length&&!target)return pair
    if(!ids.length)return {...pair,ids:[target],target:null}
    if(!target)return {...pair,ids:[],target:ids[0]}
    return {...pair,ids:[target,...ids.slice(1)],target:ids[0]}
  }
  if(!Object.hasOwn(byId,id))return pair
  if(kind==='from')return id===target?(ids.length?pick(pair,'swap'):{...pair,ids:[id],target:null}):{...pair,ids:[id]}
  if(kind==='to'){
    if(!ids.includes(id))return {...pair,target:id}
    return target?{...pair,target:id,ids:ids.map(item=>item===id?target:item)}:{...pair,target:id,ids:ids.filter(item=>item!==id)}
  }
  if(kind==='add'&&id!==target&&!ids.includes(id))return {...pair,ids:[...ids,id]}
  if(kind==='remove'&&ids.length>1)return {...pair,ids:ids.filter(item=>item!==id)}
  return pair
}
export const sample=list=>list[Math.floor(Math.random()*list.length)]
export function randomPair(metric){
  const source=sample(countries.filter(c=>c.total>15000))
  const dest=sample(countries.filter(c=>c.id!==source.id&&c.total>source.total*.2&&c.total<source.total*10))
  return {ids:[source.id],target:dest.id,metric}
}
const aliases={GB:'uk britain england',US:'usa america',PH:'pilipinas',KR:'korea republic',CZ:'czechia',TR:'türkiye',VN:'viet nam',TL:'east timor',CD:'drc congo kinshasa',CI:'cote d ivoire',MM:'burma',SZ:'swaziland',VA:'holy see'}
const normalize=s=>s.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g,'')
export function search(query,list=countries){
  const q=normalize(query.trim())
  if(!q)return list
  const score=c=>c.id.toLowerCase()===q?2:normalize(c.name).startsWith(q)?1:0
  return list.filter(c=>score(c)||normalize(c.name+' '+(aliases[c.id]||'')).includes(q))
    .sort((a,b)=>score(b)-score(a))
}
