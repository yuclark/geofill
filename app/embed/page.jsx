import {notFound} from 'next/navigation'
import GeoFill from '../../components/GeoFill'
import {pairLabels,parseSharedPair} from '../../lib/share'

export async function generateMetadata({searchParams}){
  const pair=parseSharedPair(await searchParams)
  return {title:pair?pairLabels(pair).title:'Comparison unavailable',robots:{index:false}}
}

export default async function EmbedPage({searchParams}){
  const pair=parseSharedPair(await searchParams)
  if(!pair)notFound()
  return <GeoFill initialPair={pair} embedded/>
}
