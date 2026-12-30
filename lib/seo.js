import {byId, countries} from './areas.js'
import {area, compare, copyCount, number, percent, ratioText} from './engine.js'

export const SITE_URL=(process.env.NEXT_PUBLIC_SITE_URL||'https://geofill-two.vercel.app').replace(/\/+$/,'')
export const SITE_NAME='GeoFill'

export const countrySlug=name=>
  name.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g,'').replace(/[^a-z0-9]+/g,'-').replace(/^-|-$/g,'')

export const slugById=Object.fromEntries(countries.map(c=>[c.id,countrySlug(c.name)]))
export const idBySlug=Object.fromEntries(countries.map(c=>[countrySlug(c.name),c.id]))

export function pairSlug(fromId,toId){
  return slugById[fromId]+'-vs-'+slugById[toId]
}

export function parsePairSlug(slug){
  if(typeof slug!=='string')return null
  const idx=slug.indexOf('-vs-')
  if(idx<=0)return null
  const a=slug.slice(0,idx), b=slug.slice(idx+4)
  const from=idBySlug[a], to=idBySlug[b]
  if(!from||!to||from===to)return null
  return {from,to}
}

export const POPULAR_PAIRS=[
  ['PH','MN'],['US','CN'],['US','RU'],['RU','VA'],['RU','CA'],
  ['GL','IN'],['GL','AU'],['GL','BR'],['GL','CD'],['JP','US'],
  ['JP','GB'],['JP','BR'],['JP','PH'],['GB','US'],['GB','FR'],
  ['GB','NZ'],['IN','CN'],['IN','US'],['IN','AU'],['AU','US'],
  ['AU','BR'],['BR','US'],['CA','US'],['FR','US'],['DE','US'],
  ['IT','JP'],['ES','FR'],['ID','US'],['ID','PH'],['KR','JP'],
  ['KR','GB'],['SG','MY'],['SG','PH'],['SG','US'],['MX','US'],
  ['AR','IN'],['UA','FR'],['TR','DE'],['EG','SA'],['ZA','US'],
  ['VN','PH'],['VN','JP'],['TH','FR'],['PK','TR'],['NG','US'],
  ['CL','JP'],['NO','JP'],['SE','DE'],['NZ','JP'],['MY','PH'],
  ['TW','PH'],['IL','JP'],['AE','GB'],['CH','NL'],['MC','SG'],
  ['VA','MC'],['US','PH'],['CN','RU'],['BR','RU'],['CA','CY']
].filter(([a,b])=>byId[a]&&byId[b])

export function relatedPairs(fromId,toId){
  const seen=new Set([pairSlug(fromId,toId)])
  const out=[]
  const push=(a,b)=>{
    if(!byId[a]||!byId[b]||a===b)return
    const s=pairSlug(a,b)
    if(seen.has(s))return
    seen.add(s)
    out.push([a,b])
  }
  push(toId,fromId)
  for(const [a,b] of POPULAR_PAIRS){
    if(a===fromId||b===fromId||a===toId||b===toId)push(a,b)
    if(out.length>=8)break
  }
  for(const [a,b] of POPULAR_PAIRS){
    if(out.length>=8)break
    push(a,b)
  }
  return out
}

export function describePair(fromId,toId){
  const from=byId[fromId], to=byId[toId]
  const total=compare([fromId],toId,'total')
  const land=compare([fromId],toId,'land')
  const copies=copyCount(total)
  const headline=total.ratio>=1
    ? `${from.name} is ${ratioText(total.ratio)}× the size of ${to.name}`
    : `${from.name} fills ${percent(total.ratio)} of ${to.name}`
  const summary=total.ratio>=1
    ? `${from.name} covers ${area(total.source)} compared to ${to.name}'s ${area(total.target)}. Pouring ${from.name} into ${to.name} fills ${number(total.full,0)} full ${total.full===1?'copy':'copies'}${total.fraction?` plus ${percent(total.fraction)} of copy #${number(copies,0)}`:''} (${ratioText(total.ratio)}× the total area).`
    : `${from.name} covers ${area(total.source)} compared to ${to.name}'s ${area(total.target)}. Pouring ${from.name} into ${to.name} fills ${percent(total.ratio)} of ${to.name}—it takes ${ratioText(1/total.ratio)}× the area of ${from.name} to match ${to.name}.`
  return {from,to,total,land,copies,headline,summary}
}

export function homeJsonLd(){
  return [
    {
      '@context':'https://schema.org',
      '@type':'WebApplication',
      name:SITE_NAME,
      url:SITE_URL,
      applicationCategory:'EducationalApplication',
      operatingSystem:'Any',
      offers:{'@type':'Offer',price:'0',priceCurrency:'USD'},
      description:'Compare the true size of countries on an equal-area world map by pouring one country into another. Visualize exact area percentages, overflow copies, and real land sizes without Mercator distortion.',
      image:`${SITE_URL}/og-image.png`
    },
    {
      '@context':'https://schema.org',
      '@type':'FAQPage',
      mainEntity:[
        {
          '@type':'Question',
          name:'How does GeoFill show the true size of countries?',
          acceptedAnswer:{
            '@type':'Answer',
            text:'GeoFill uses a cylindrical equal-area world map and Lambert azimuthal equal-area silhouettes so every pixel represents true geographic area rather than Mercator distortion. Pouring one country into another calculates the exact liquid area in square kilometres.'
          }
        },
        {
          '@type':'Question',
          name:'Can I combine multiple countries or compare tiny nations?',
          acceptedAnswer:{
            '@type':'Answer',
            text:'Yes. Use Combine to pour multiple countries together into a target, or use the map search bar to jump straight to tiny countries like Vatican City, Monaco, or Singapore and view exact overflow copies in Compare mode.'
          }
        },
        {
          '@type':'Question',
          name:'What is the difference between Total area and Land area?',
          acceptedAnswer:{
            '@type':'Answer',
            text:'Total area includes inland water bodies such as lakes and rivers, while Land area counts only dry land. GeoFill lets you switch between both measurements at any time.'
          }
        }
      ]
    }
  ]
}

export function pairJsonLd(fromId,toId){
  const {from,to,total,land,copies,summary}=describePair(fromId,toId)
  const url=`${SITE_URL}/compare/${pairSlug(fromId,toId)}`
  return [
    {
      '@context':'https://schema.org',
      '@type':'BreadcrumbList',
      itemListElement:[
        {'@type':'ListItem',position:1,name:'GeoFill',item:SITE_URL},
        {'@type':'ListItem',position:2,name:'Compare Countries',item:`${SITE_URL}/compare`},
        {'@type':'ListItem',position:3,name:`${from.name} vs ${to.name}`,item:url}
      ]
    },
    {
      '@context':'https://schema.org',
      '@type':'FAQPage',
      mainEntity:[
        {
          '@type':'Question',
          name:`How big is ${from.name} compared to ${to.name}?`,
          acceptedAnswer:{'@type':'Answer',text:summary}
        },
        {
          '@type':'Question',
          name:`How many times does ${from.name} fit into ${to.name}?`,
          acceptedAnswer:{
            '@type':'Answer',
            text:total.ratio>=1
              ? `${from.name} is larger than ${to.name}: ${to.name} fits into ${from.name} ${ratioText(total.ratio)} times (${number(copies,0)} total containers needed when pouring ${from.name} into ${to.name}).`
              : `${from.name} fits into ${to.name} ${ratioText(1/total.ratio)} times by total area (${percent(total.ratio)} filled by one ${from.name}).`
          }
        },
        {
          '@type':'Question',
          name:`What is the land area comparison between ${from.name} and ${to.name}?`,
          acceptedAnswer:{
            '@type':'Answer',
            text:`Excluding inland water, ${from.name} has a land area of ${area(land.source)} and ${to.name} has a land area of ${area(land.target)}, which equals ${percent(land.ratio)} (${ratioText(land.ratio)}×).`
          }
        }
      ]
    }
  ]
}
