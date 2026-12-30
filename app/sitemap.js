import {POPULAR_PAIRS, SITE_URL, pairSlug} from '../lib/seo'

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
    ...POPULAR_PAIRS.map(([from, to]) => ({
      url: `${SITE_URL}/compare/${pairSlug(from, to)}`,
      lastModified: now,
      changeFrequency: 'monthly',
      priority: 0.8
    }))
  ]
}
