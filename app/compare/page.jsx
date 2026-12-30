import Link from 'next/link'
import {ArrowLeft,ArrowRight} from 'lucide-react'
import {POPULAR_PAIRS,SITE_URL,describePair,pairSlug} from '../../lib/seo'
import {area,number,percent,ratioText} from '../../lib/engine'
import flags from '../../lib/flags'

export const metadata={
  title:'Compare Country Sizes — True Size Directory',
  description:'Explore popular true size comparisons between countries on an equal-area map without Mercator distortion. Compare Russia, USA, China, Greenland, Philippines, Japan, Vatican City, and more.',
  alternates:{canonical:'/compare'},
  openGraph:{
    title:'Compare Country Sizes — GeoFill True Size Directory',
    description:'Browse 60+ popular country size comparisons with exact area percentages, km² data, and interactive equal-area pours.',
    url:`${SITE_URL}/compare`,
    images:[{url:'/og-image.png',width:1200,height:630,alt:'GeoFill country size comparison map'}]
  }
}

export default function CompareIndexPage(){
  return <div className="seo-page">
    <div className="seo-shell">
      <div className="seo-nav">
        <Link className="seo-back" href="/"><ArrowLeft size={16}/>Back to interactive map</Link>
      </div>
      <div className="seo-hero">
        <h1>True Size of Countries: Popular Comparisons</h1>
        <p>Select any pair below to pour one country into another on an equal-area map, see exact land and total areas in km², and inspect exact overflow copies without Mercator distortion.</p>
      </div>
      <div className="seo-grid">
        {POPULAR_PAIRS.map(([fromId,toId])=>{
          const {from,to,total,copies}=describePair(fromId,toId)
          const slug=pairSlug(fromId,toId)
          return <Link key={slug} href={`/compare/${slug}`} className="seo-card paper">
            <div className="seo-pair">
              <img src={flags[fromId]} alt=""/>
              <strong>{from.name}</strong>
              <ArrowRight size={14}/>
              <img src={flags[toId]} alt=""/>
              <strong>{to.name}</strong>
            </div>
            <div className="seo-stat">
              <b>{total.ratio>=1?ratioText(total.ratio)+'×':percent(total.ratio)}</b>
              <span>{total.ratio>=1?`${number(copies,0)} exact copies`:`of ${to.name} filled`}</span>
            </div>
            <small>{area(total.source)} vs {area(total.target)}</small>
          </Link>
        })}
      </div>
    </div>
  </div>
}
