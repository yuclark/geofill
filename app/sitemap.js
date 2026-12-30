import {POPULAR_PAIRS, SITE_URL, pairSlug} from '../lib/seo'
import {countries} from '../lib/areas'
import {lessons, profilePath, regions} from '../lib/learn'

export default function sitemap() {
  const now = new Date()
  return [
    {
      url: SITE_URL,
      lastModified: now,
      changeFrequency: 'weekly',
      priority: 1
    },
    {
      url: `${SITE_URL}/compare`,
      lastModified: now,
      changeFrequency: 'weekly',
      priority: 0.9
    },
    ...[
      '/learn',
      ...Object.keys(lessons).map(key => '/learn/' + key),
      ...regions.map(region => '/learn/regions/' + region.slug),
      ...countries.map(country => profilePath(country.id))
    ].map(path => ({url: SITE_URL + path, changeFrequency: 'monthly'})),
    ...POPULAR_PAIRS.map(([from, to]) => ({
      url: `${SITE_URL}/compare/${pairSlug(from, to)}`,
      lastModified: now,
      changeFrequency: 'monthly',
      priority: 0.8
    }))
  ]
}
