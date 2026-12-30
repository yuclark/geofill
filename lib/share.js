import {byId,countries} from './areas.js'
import {percent,ratioText} from './engine.js'

const metrics={total:'Total area',land:'Land area',population:'Population'}

// Next's page params represent repeated keys as arrays. Reject ambiguity on
// both the page and the image endpoint instead of showing a default pair.
export function parseSharedPair(params){
  const read=key=>params instanceof URLSearchParams
    ? (params.getAll(key).length>1?null:params.get(key)??undefined)
    : params[key]
  const from=read('from'),target=read('to')
  const area=read('area')
  const metric=area===undefined?'total':area
  if(typeof from!=='string'||from.length>countries.length*3||
    typeof target!=='string'||!Object.hasOwn(byId,target)||
    typeof metric!=='string'||!Object.hasOwn(metrics,metric))return null
  const ids=[...new Set(from.split(','))]
  if(ids.includes(target)||ids.some(id=>!Object.hasOwn(byId,id)))return null
  return {ids,target,metric}
}

export function pairPath({ids,target,metric},path='/share'){
  return path+'?'+new URLSearchParams({from:ids.join(','),to:target,area:metric})
}

export function pairLabels({ids,target,metric}){
  const names=ids.map(id=>byId[id].name).join(' + ')
  const source=names.length<=35||ids.length===1?names:ids.length+' countries'
  const destination=byId[target].name
  return {source,destination,measure:metrics[metric],title:source+' vs '+destination}
}

export const shareAmount=ratio=>ratio>1?ratioText(ratio)+'×':percent(ratio)

export function embedMarkup(pair,origin){
  const url=new URL(pairPath(pair,'/embed'),origin)
  if(!['http:','https:'].includes(url.protocol))throw new Error('An online address is required')
  const escape=value=>value.replaceAll('&','&amp;').replaceAll('"','&quot;').replaceAll('<','&lt;').replaceAll('>','&gt;')
  const {title,measure}=pairLabels(pair)
  return `<iframe src="${escape(url.href)}" title="GeoFill — ${escape(title)} (${measure})" width="100%" height="540" style="border:0" loading="lazy" allowfullscreen></iframe>`
}
