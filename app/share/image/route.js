import {readFile} from 'node:fs/promises'
import {ImageResponse} from 'next/og'
import {compare} from '../../../lib/engine'
import {parseSharedPair} from '../../../lib/share'
import Card from './Card'

async function valuesFor({ids,target,metric}){
  if(metric!=='population')return compare(ids,target,metric)
  try{
    const {values}=JSON.parse(await readFile(process.cwd()+'/public/population.json','utf8'))
    if(![...ids,target].every(id=>Number.isFinite(values[id])&&values[id]>0))return null
    const source=ids.reduce((total,id)=>total+values[id],0)
    return {source,target:values[target],ratio:source/values[target]}
  }catch{
    // An installation without the optional dataset can still show both maps.
    return null
  }
}

export async function GET(request){
  const pair=parseSharedPair(new URL(request.url).searchParams)
  if(!pair)return new Response('Invalid comparison',{status:400})
  const result=await valuesFor(pair)
  return new ImageResponse(Card({pair,result}),{
    width:1200,height:630,
    headers:{'Cache-Control':'public, max-age=3600, s-maxage=86400, stale-while-revalidate=604800'}
  })
}
