import GeoFill from '../components/GeoFill'
import {homeJsonLd} from '../lib/seo'

export default function Page() {
  const jsonLd = homeJsonLd()
  return <>
    <script type="application/ld+json" dangerouslySetInnerHTML={{__html: JSON.stringify(jsonLd)}}/>
    <GeoFill />
  </>
}
