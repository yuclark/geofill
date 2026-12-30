import {notFound} from 'next/navigation'
import GeoFill from '../../components/GeoFill'
import {SITE_NAME} from '../../lib/seo'
import {pairPath,pairLabels,parseSharedPair} from '../../lib/share'

export async function generateMetadata({searchParams}){
  const pair=parseSharedPair(await searchParams)
  if(!pair)notFound()
  const {title,measure,source,destination}=pairLabels(pair)
  const canonical=pairPath(pair)
  const headline=title+' — '+measure
  const description=`Compare ${source} with ${destination} by ${measure.toLowerCase()} in an interactive GeoFill animation.`
  const images=[{url:pairPath(pair,'/share/image'),width:1200,height:630,alt:headline}]
  return {
    title:headline,description,alternates:{canonical},
    openGraph:{type:'website',siteName:SITE_NAME,url:canonical,title:headline,description,images},
    twitter:{card:'summary_large_image',title:headline,description,images}
  }
}

export default async function SharedPage({searchParams}){
  const pair=parseSharedPair(await searchParams)
  if(!pair)notFound()
  return <GeoFill initialPair={pair}/>
}
