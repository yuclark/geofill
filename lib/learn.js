import {byId, countries} from './areas.js'
import {slugById, SITE_NAME} from './seo.js'
import population from '../public/population.json' with {type: 'json'}

export const {year, values} = population
export const density = id => values[id] ? values[id] / byId[id].land : null
export const profilePath = id => '/learn/countries/' + slugById[id]
export const pourPath = (from, to, metric = 'total') => `/?from=${from}&to=${to}&area=${metric}`
export const areaScale = latitude => 1 / Math.cos(latitude * Math.PI / 180) ** 2

const withArticle = new Set('BS IO VG KY CF KM CK CZ CD DO FK FO TF IM MV MH NL MP PH PN CG SC SB TC VI AE GB US'.split(' '))
export function placeName(id, start = false) {
  const article = withArticle.has(id) ? (start ? 'The ' : 'the ') : ''
  return article + byId[id].name
}

export function nearest(id, count = 4) {
  const difference = place => Math.abs(place.total - byId[id].total)
  return countries.filter(place => place.id !== id)
    .sort((a, b) => difference(a) - difference(b)).slice(0, count)
}

export const largest = countries.filter(c => c.id !== 'AQ').sort((a, b) => b.total - a.total)
export const rank = id => largest.filter(place => place.total > byId[id].total).length + 1

export const regions = [
  {slug: 'southeast-asia', name: 'Southeast Asia', focus: 'PH', ids: 'BN KH ID LA MY MM PH SG TH TL VN'},
  {slug: 'south-asia', name: 'South Asia', focus: 'IN', ids: 'AF BD BT IN MV NP PK LK'},
  {slug: 'central-america', name: 'Central America', focus: 'CR', ids: 'BZ CR SV GT HN NI PA'},
  {slug: 'south-america', name: 'South America', focus: 'BR', ids: 'AR BO BR CL CO EC GY PY PE SR UY VE'},
  {slug: 'east-africa', name: 'East Africa', focus: 'KE', ids: 'BI DJ ER ET KE RW SS SO TZ UG'},
  {slug: 'nordic-countries', name: 'Nordic countries', focus: 'SE', ids: 'DK FI IS NO SE'}
].map(region => ({...region, members: region.ids.split(' ').map(id => byId[id]).sort((a,b) => b.total - a.total)}))

export const lessons = {
  rankings: ['Largest and smallest countries by area', 'Compare the ten largest and smallest places side by side, then find any country or territory in the full ranking.'],
  density: ['Compare population density', `Compare people per square kilometre of land with midyear ${year} population estimates. See why a larger population can mean a lower density.`],
  greenland: ['Why does Greenland look so big?', 'Switch between Mercator and equal-area maps of Greenland and Brazil. Move a latitude slider to see how map scale changes toward the poles.'],
  quiz: ['Geography quizzes', 'Test your sense of country size and population density. Check each prediction against area and population data.'],
  classroom: ['Classroom activities', 'Three short geography activities for pairs or groups, with map links, discussion prompts and teacher notes on area, density and projection.']
}

export function metadataFor(path, title, description) {
  const images = ['/og-image.png']
  return {
    title, description, alternates: {canonical: path},
    openGraph: {title, description, url: path, siteName: SITE_NAME, images},
    twitter: {card: 'summary_large_image', title, description, images}
  }
}

export const lessonMetadata = key => metadataFor('/learn/' + key, ...lessons[key])
