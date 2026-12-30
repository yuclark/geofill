import Link from 'next/link'
import {notFound} from 'next/navigation'
import {ArrowRight,ArrowLeftRight,Map as MapIcon} from 'lucide-react'
import GeoFill from '../../../components/GeoFill'
import {POPULAR_PAIRS,SITE_URL,describePair,pairJsonLd,pairSlug,parsePairSlug,relatedPairs} from '../../../lib/seo'
import {area,number,percent,ratioText} from '../../../lib/engine'
import {pairPath} from '../../../lib/share'
import flags from '../../../lib/flags'

export function generateStaticParams(){
  return POPULAR_PAIRS.map(([from,to])=>({slug:pairSlug(from,to)}))
}

export async function generateMetadata({params}){
  const {slug}=await params
  const parsed=parsePairSlug(slug)
  if(!parsed)return {title:'Comparison Not Found'}
  const {from,to,headline,summary}=describePair(parsed.from,parsed.to)
  const canonical=`/compare/${pairSlug(parsed.from,parsed.to)}`
  const image=pairPath({ids:[parsed.from],target:parsed.to,metric:'total'},'/share/image')
  return {
    title:`${from.name} vs ${to.name} Size Comparison — ${headline}`,
    description:`${summary} Explore the true size of ${from.name} and ${to.name} on an equal-area map without Mercator distortion.`,
    alternates:{canonical},
    openGraph:{
      type:'article',
      url:`${SITE_URL}${canonical}`,
      title:`${from.name} vs ${to.name}: ${headline}`,
      description:summary,
      images:[{url:image,width:1200,height:630,alt:`${from.name} vs ${to.name} true size map comparison`}]
    },
    twitter:{
      card:'summary_large_image',
      title:`${from.name} vs ${to.name}: ${headline}`,
      description:summary,
      images:[image]
    }
  }
}

export default async function ComparePairPage({params}){
  const {slug}=await params
  const parsed=parsePairSlug(slug)
  if(!parsed)notFound()
  const {from,to,total,land,copies,headline,summary}=describePair(parsed.from,parsed.to)
  const jsonLd=pairJsonLd(parsed.from,parsed.to)
  const related=relatedPairs(parsed.from,parsed.to)
  const fromWater=Math.max(0,from.total-from.land)
  const toWater=Math.max(0,to.total-to.land)

  return <>
    <script type="application/ld+json" dangerouslySetInnerHTML={{__html:JSON.stringify(jsonLd)}}/>
    <GeoFill initialPair={{ids:[parsed.from],target:parsed.to,metric:'total'}}/>
    <article className="seo-article">
      <div className="seo-shell">
        <nav className="seo-crumbs" aria-label="Breadcrumb">
          <Link href="/">GeoFill Map</Link>
          <span>/</span>
          <Link href="/compare">Compare Countries</Link>
          <span>/</span>
          <span>{from.name} vs {to.name}</span>
        </nav>
        <div className="seo-head">
          <h1>{from.name} vs {to.name}: True Size Comparison</h1>
          <p className="seo-lead"><b>{headline}.</b> {summary}</p>
          <div className="seo-actions">
            <Link className="secondary" href={`/compare/${pairSlug(parsed.to,parsed.from)}`}>
              <ArrowLeftRight size={16}/>Swap: {to.name} into {from.name}
            </Link>
            <Link className="secondary" href="/compare">
              <MapIcon size={16}/>Browse all popular comparisons
            </Link>
          </div>
        </div>

        <section className="seo-section">
          <h2>Exact Area Breakdown</h2>
          <div className="seo-table-wrap paper">
            <table className="seo-table">
              <thead>
                <tr>
                  <th>Measurement</th>
                  <th><img src={flags[parsed.from]} alt=""/>{from.name}</th>
                  <th><img src={flags[parsed.to]} alt=""/>{to.name}</th>
                </tr>
              </thead>
              <tbody>
                <tr>
                  <td>Total area</td>
                  <td>{area(from.total)}</td>
                  <td>{area(to.total)}</td>
                </tr>
                <tr>
                  <td>Land area</td>
                  <td>{area(from.land)}</td>
                  <td>{area(to.land)}</td>
                </tr>
                <tr>
                  <td>Inland water</td>
                  <td>{area(fromWater)}</td>
                  <td>{area(toWater)}</td>
                </tr>
                <tr>
                  <td>Pour ratio (total)</td>
                  <td colSpan={2}><b>{total.ratio>=1?ratioText(total.ratio)+'×':percent(total.ratio)}</b> ({number(copies,0)} exact {copies===1?'copy':'copies'} in Compare mode)</td>
                </tr>
                <tr>
                  <td>Pour ratio (land)</td>
                  <td colSpan={2}><b>{land.ratio>=1?ratioText(land.ratio)+'×':percent(land.ratio)}</b></td>
                </tr>
              </tbody>
            </table>
          </div>
        </section>

        <section className="seo-section">
          <h2>Frequently Asked Questions</h2>
          <div className="seo-faq">
            {jsonLd[1].mainEntity.map(q=><div key={q.name} className="paper seo-faq-item">
              <h3>{q.name}</h3>
              <p>{q.acceptedAnswer.text}</p>
            </div>)}
          </div>
        </section>

        <section className="seo-section">
          <h2>Related True Size Comparisons</h2>
          <div className="seo-grid">
            {related.map(([a,b])=>{
              const info=describePair(a,b)
              return <Link key={pairSlug(a,b)} href={`/compare/${pairSlug(a,b)}`} className="seo-card paper">
                <div className="seo-pair">
                  <img src={flags[a]} alt=""/>
                  <strong>{info.from.name}</strong>
                  <ArrowRight size={14}/>
                  <img src={flags[b]} alt=""/>
                  <strong>{info.to.name}</strong>
                </div>
                <div className="seo-stat">
                  <b>{info.total.ratio>=1?ratioText(info.total.ratio)+'×':percent(info.total.ratio)}</b>
                  <span>{info.total.ratio>=1?`${number(info.copies,0)} copies`:`of ${info.to.name}`}</span>
                </div>
              </Link>
            })}
          </div>
        </section>
      </div>
    </article>
  </>
}
