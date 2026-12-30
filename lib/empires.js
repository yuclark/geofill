import {byId} from './areas.js'
import {project} from './cartography.js'
import {formatValue} from './comparison.js'
import {bounds, clamp, signedArea} from './engine.js'
import {makeShape} from './liquid.js'

const RAD = Math.PI / 180
const TAU = Math.PI * 2

export const POPULATION_YEARS = [
  1950, 1960, 1970, 1980, 1990, 2000, 2010, 2020, 2023,
  2030, 2040, 2050, 2060, 2070, 2080, 2090, 2100
]

// Historically grounded peak land-area estimates (Rein Taagepera / Peter Turchin consensus).
export const empires = [
  {
    id: 'british',
    name: 'British Empire',
    peakYear: 1920,
    peakLabel: '1920',
    span: '1583–1997',
    area: 35500000,
    maritime: true,
    color: '#c43b3b',
    caption: 'At its 1920 zenith, the British Empire spanned nearly a quarter of Earth’s land across every inhabited continent.',
    members: [
      'GB', 'IE', 'CA', 'AU', 'NZ', 'IN', 'PK', 'BD', 'MM', 'LK', 'MY', 'SG',
      'ZA', 'EG', 'SD', 'SS', 'KE', 'UG', 'TZ', 'NG', 'GH', 'ZM', 'ZW', 'BW',
      'NA', 'MW', 'SL', 'GM', 'GY', 'BZ', 'JM', 'BS', 'IQ', 'JO', 'IL', 'PS',
      'YE', 'OM', 'AE', 'QA', 'BH', 'KW', 'CY', 'MT', 'FJ', 'PG', 'FK'
    ]
  },
  {
    id: 'mongol',
    name: 'Mongol Empire',
    peakYear: 1279,
    peakLabel: '1279',
    span: '1206–1368',
    area: 24000000,
    maritime: false,
    color: '#b87314',
    caption: 'The largest contiguous land empire in history, linking East Asia to Eastern Europe along the Silk Road.',
    members: [
      'MN', 'CN', 'KZ', 'RU', 'UA', 'BY', 'UZ', 'TM', 'KG', 'TJ', 'AF', 'IR',
      'IQ', 'AZ', 'AM', 'GE', 'KP', 'KR', 'TR', 'SY', 'PK', 'MM'
    ]
  },
  {
    id: 'russian',
    name: 'Russian Empire',
    peakYear: 1895,
    peakLabel: '1895',
    span: '1721–1917',
    area: 22800000,
    maritime: false,
    color: '#286b4f',
    caption: 'Stretched from Warsaw and Helsinki across Eurasia to the Pacific coast, covering one-sixth of Earth’s landmass.',
    members: [
      'RU', 'UA', 'BY', 'KZ', 'UZ', 'TM', 'KG', 'TJ', 'GE', 'AM', 'AZ', 'FI',
      'PL', 'EE', 'LV', 'LT', 'MD'
    ]
  },
  {
    id: 'ussr',
    name: 'Soviet Union',
    peakYear: 1991,
    peakLabel: '1991',
    span: '1922–1991',
    area: 22402200,
    maritime: false,
    color: '#d94136',
    caption: 'The fifteen Soviet republics spanned eleven time zones from the Baltic and Black Seas to the Bering Strait.',
    members: [
      'RU', 'UA', 'BY', 'KZ', 'UZ', 'TM', 'KG', 'TJ', 'GE', 'AM', 'AZ', 'EE',
      'LV', 'LT', 'MD'
    ]
  },
  {
    id: 'qing',
    name: 'Qing Dynasty',
    peakYear: 1790,
    peakLabel: '1790',
    span: '1644–1912',
    area: 14700000,
    maritime: false,
    color: '#c99312',
    caption: 'China’s last imperial dynasty united China proper, Manchuria, Mongolia, Xinjiang, Tibet, and Taiwan.',
    members: ['CN', 'MN', 'TW']
  },
  {
    id: 'spanish',
    name: 'Spanish Empire',
    peakYear: 1810,
    peakLabel: '1810',
    span: '1492–1976',
    area: 13700000,
    maritime: true,
    color: '#d97a16',
    caption: 'An oceanic empire uniting Iberia with New Spain, Peru, the Río de la Plata, and the Philippines.',
    members: [
      'ES', 'MX', 'GT', 'HN', 'SV', 'NI', 'CR', 'PA', 'CU', 'DO', 'PR', 'CO',
      'VE', 'EC', 'PE', 'BO', 'CL', 'AR', 'PY', 'UY', 'PH', 'GQ', 'EH'
    ]
  },
  {
    id: 'french',
    name: 'French Colonial Empire',
    peakYear: 1920,
    peakLabel: '1920',
    span: '1534–1980',
    area: 11500000,
    maritime: true,
    color: '#2458d6',
    caption: 'Controlled vast stretches of North and West Africa alongside Indochina, Madagascar, and Pacific islands.',
    members: [
      'FR', 'DZ', 'MA', 'TN', 'MR', 'ML', 'NE', 'TD', 'SN', 'GN', 'CI', 'BF',
      'BJ', 'TG', 'CM', 'GA', 'CG', 'CF', 'DJ', 'MG', 'VN', 'LA', 'KH', 'SY',
      'LB', 'NC', 'PF'
    ]
  },
  {
    id: 'umayyad',
    name: 'Umayyad Caliphate',
    peakYear: 720,
    peakLabel: '720',
    span: '661–750',
    area: 11100000,
    maritime: false,
    color: '#158068',
    caption: 'Extended from the Atlantic shores of Iberia across North Africa and the Middle East to the Indus Valley.',
    members: [
      'ES', 'PT', 'MA', 'DZ', 'TN', 'LY', 'EG', 'SA', 'YE', 'OM', 'AE', 'QA',
      'BH', 'KW', 'JO', 'IL', 'PS', 'LB', 'SY', 'IQ', 'IR', 'AF', 'PK', 'TM',
      'UZ', 'TJ', 'AZ', 'AM', 'GE'
    ]
  },
  {
    id: 'achaemenid',
    name: 'Achaemenid Persian Empire',
    peakYear: -500,
    peakLabel: '500 BCE',
    span: '550–330 BCE',
    area: 5500000,
    maritime: false,
    color: '#8d46b8',
    caption: 'Founded by Cyrus the Great, linking Egypt and Anatolia to Central Asia and the Indus via the Royal Road.',
    members: [
      'IR', 'IQ', 'SY', 'LB', 'IL', 'PS', 'JO', 'EG', 'LY', 'TR', 'AM', 'AZ',
      'GE', 'AF', 'PK', 'TM', 'UZ', 'TJ', 'KW', 'AE', 'OM', 'CY', 'BG', 'GR'
    ]
  },
  {
    id: 'ottoman',
    name: 'Ottoman Empire',
    peakYear: 1683,
    peakLabel: '1683',
    span: '1299–1922',
    area: 5200000,
    maritime: false,
    color: '#b52d4e',
    caption: 'Ruled the crossroads of Europe, Asia, and North Africa from the gates of Vienna to the Red Sea.',
    members: [
      'TR', 'GR', 'BG', 'RO', 'RS', 'BA', 'ME', 'MK', 'AL', 'XK', 'HU', 'MD',
      'SY', 'IQ', 'LB', 'IL', 'PS', 'JO', 'EG', 'LY', 'TN', 'DZ', 'SA', 'YE',
      'CY', 'AM', 'GE', 'KW'
    ]
  },
  {
    id: 'roman',
    name: 'Roman Empire',
    peakYear: 117,
    peakLabel: '117 CE',
    span: '27 BCE–476 CE',
    area: 5000000,
    maritime: false,
    color: '#9e2a2b',
    caption: 'Under Trajan, Rome encircled the entire Mediterranean—Mare Nostrum—from Hadrian’s Wall to Mesopotamia.',
    members: [
      'IT', 'FR', 'ES', 'PT', 'GB', 'BE', 'LU', 'NL', 'CH', 'AT', 'DE', 'SI',
      'HR', 'BA', 'RS', 'ME', 'AL', 'MK', 'XK', 'GR', 'BG', 'RO', 'HU', 'TR',
      'SY', 'LB', 'IL', 'PS', 'JO', 'EG', 'LY', 'TN', 'DZ', 'MA', 'CY', 'MT',
      'IQ', 'AM'
    ]
  },
  {
    id: 'maurya',
    name: 'Maurya Empire',
    peakYear: -250,
    peakLabel: '250 BCE',
    span: '322–185 BCE',
    area: 5000000,
    maritime: false,
    color: '#d4631c',
    caption: 'Unified nearly the entire Indian subcontinent under Chandragupta and Ashoka from Bengal to the Hindu Kush.',
    members: ['IN', 'PK', 'BD', 'NP', 'BT', 'AF']
  },
  {
    id: 'byzantine',
    name: 'Byzantine Empire',
    peakYear: 555,
    peakLabel: '555 CE',
    span: '330–1453',
    area: 2700000,
    maritime: false,
    color: '#6d3ea8',
    caption: 'Under Justinian I, the Eastern Roman Empire reclaimed Italy, North Africa, and southern Iberia from Constantinople.',
    members: [
      'GR', 'TR', 'IT', 'CY', 'EG', 'LY', 'TN', 'DZ', 'SY', 'LB', 'IL', 'PS',
      'JO', 'BG', 'MK', 'AL', 'ME', 'RS', 'BA', 'HR', 'SI', 'MT'
    ]
  },
  {
    id: 'inca',
    name: 'Inca Empire',
    peakYear: 1527,
    peakLabel: '1527',
    span: '1438–1533',
    area: 2000000,
    maritime: false,
    color: '#0c839e',
    caption: 'Tawantinsuyu—the largest state of pre-Columbian America—wove stone highways along the length of the Andes.',
    members: ['PE', 'EC', 'BO', 'CL', 'AR', 'CO']
  }
]

export const empireById = Object.fromEntries(empires.map(e => [e.id, e]))

function wrapRad(delta) {
  return ((delta + Math.PI) % TAU + TAU) % TAU - Math.PI
}

// Filter out distant modern overseas departments/islands when composing a continental empire.
function continentalRingsForMember(raw) {
  const rings = raw.map(r => r.map(([x, y]) => [x / 10000 * RAD, y / 10000 * RAD]))
  if (rings.length <= 1) return rings
  const main = rings.reduce((a, b) => Math.abs(signedArea(a)) > Math.abs(signedArea(b)) ? a : b)
  const mainBox = bounds([main])
  const cLon = mainBox.x + mainBox.w / 2
  const cLat = mainBox.y + mainBox.h / 2
  const cosLat = Math.max(0.15, Math.cos(cLat))
  const cutoff = Math.max(0.22, Math.hypot(mainBox.w * cosLat, mainBox.h) * 1.15)
  const minArea = Math.abs(signedArea(main)) * 0.015
  return rings.filter(ring => {
    if (ring === main) return true
    const b = bounds([ring])
    const rLon = b.x + b.w / 2
    const rLat = b.y + b.h / 2
    const dist = Math.hypot(wrapRad(rLon - cLon) * cosLat, rLat - cLat)
    return dist <= cutoff || (Math.abs(signedArea(ring)) >= minArea && dist <= cutoff * 2)
  })
}

export function empireShape(empire, atlas) {
  const item = typeof empire === 'string' ? empireById[empire] : empire
  if (!item || !atlas) return null

  let rings
  if (item.maritime) {
    rings = []
    for (const id of item.members) {
      const raw = atlas[id]
      if (!raw) continue
      for (const ring of raw) {
        rings.push(ring.map(([x, y]) => project(x / 10000, y / 10000)))
      }
    }
  } else {
    const radRings = []
    let sumX = 0, sumY = 0, sumZ = 0
    for (const id of item.members) {
      const raw = atlas[id]
      if (!raw) continue
      for (const ring of continentalRingsForMember(raw)) {
        radRings.push(ring)
        const w = Math.abs(signedArea(ring))
        if (w <= 0) continue
        const b = bounds([ring])
        const lon = b.x + b.w / 2
        const lat = b.y + b.h / 2
        const cosLat = Math.cos(lat)
        sumX += w * cosLat * Math.cos(lon)
        sumY += w * cosLat * Math.sin(lon)
        sumZ += w * Math.sin(lat)
      }
    }
    if (!radRings.length) return null
    const lon0 = Math.atan2(sumY, sumX)
    const lat0 = Math.atan2(sumZ, Math.hypot(sumX, sumY))
    const s = Math.sin(lat0), c = Math.cos(lat0)
    rings = radRings.map(r => r.map(([a, b]) => {
      const u = Math.cos(b), v = Math.sin(b), f = Math.cos(a - lon0)
      const k = Math.sqrt(2 / Math.max(1e-9, 1 + s * v + c * u * f))
      return [k * u * Math.sin(a - lon0), k * (s * u * f - c * v)]
    }))
  }

  if (!rings.length) return null
  if (typeof Path2D !== 'undefined') return makeShape(rings)
  return {box: bounds(rings), path: null, rings}
}

export function compareEmpire(empireId, countryId, direction = 'into-country', metric = 'total', unit = 'km') {
  const empire = typeof empireId === 'string' ? empireById[empireId] : empireId
  const country = Object.hasOwn(byId, countryId) ? byId[countryId] : null
  const safeMetric = metric === 'land' ? 'land' : 'total'
  const safeDirection = direction === 'into-empire' ? 'into-empire' : 'into-country'
  const format = value => formatValue(value, unit)

  if (!empire || !country) {
    return {
      source: 0, target: 0, ratio: 0, full: 0, fraction: 0, remainder: 0, short: 0,
      empire: empire || null, country, direction: safeDirection,
      parts: [], metric: safeMetric, format
    }
  }

  const empireUnits = Math.round(empire.area * 1000)
  const countryArea = country[safeMetric]
  const countryUnits = Math.round(countryArea * 1000)

  const intoCountry = safeDirection === 'into-country'
  const volume = intoCountry ? empireUnits : countryUnits
  const capacity = intoCountry ? countryUnits : empireUnits
  const full = Math.floor(volume / capacity)
  const rest = volume % capacity

  const parts = intoCountry
    ? [{id: empire.id, value: empire.area, color: empire.color}]
    : [{id: country.id, value: countryArea, color: '#2462ed'}]

  return {
    source: volume / 1000,
    target: capacity / 1000,
    ratio: volume / capacity,
    full,
    fraction: rest / capacity,
    remainder: rest / 1000,
    short: Math.max(0, capacity - volume) / 1000,
    empire,
    country,
    direction: safeDirection,
    parts,
    metric: safeMetric,
    format
  }
}

function interpolateSeries(years, arr, year) {
  if (!arr || !arr.length) return null
  const first = years[0], last = years.at(-1)
  if (year <= first) return arr[0] ?? null
  if (year >= last) return arr.at(-1) ?? null
  for (let i = 0; i < years.length; i++) {
    if (years[i] === year) return arr[i] ?? null
    if (years[i] < year && years[i + 1] > year) {
      const a = arr[i], b = arr[i + 1]
      if (!Number.isFinite(a) || !Number.isFinite(b)) return null
      const t = (year - years[i]) / (years[i + 1] - years[i])
      return Math.round(a + (b - a) * t)
    }
  }
  return null
}

export function populationAtYear(history, year) {
  const years = history?.years?.length ? history.years : POPULATION_YEARS
  const y = Math.round(clamp(Number(year) || 2023, years[0], years.at(-1)))
  const values = {}
  const series = history?.series || {}

  const exactIdx = years.indexOf(y)
  if (exactIdx !== -1) {
    for (const [id, arr] of Object.entries(series)) {
      const v = arr?.[exactIdx]
      if (Number.isFinite(v) && v > 0) values[id] = v
    }
  } else {
    let lo = 0
    while (lo < years.length - 2 && years[lo + 1] < y) lo++
    const hi = lo + 1
    const t = (y - years[lo]) / (years[hi] - years[lo])
    for (const [id, arr] of Object.entries(series)) {
      const a = arr?.[lo], b = arr?.[hi]
      if (Number.isFinite(a) && Number.isFinite(b) && a > 0 && b > 0) {
        values[id] = Math.round(a + (b - a) * t)
      }
    }
  }

  return {
    year: y,
    values,
    source: history?.source || '',
    projected: y > 2023
  }
}

export function findCrossovers(history, idA, idB) {
  if (!history?.series || !idA || !idB || idA === idB) return []
  const arrA = history.series[idA]
  const arrB = history.series[idB]
  if (!arrA || !arrB) return []
  const years = history.years?.length ? history.years : POPULATION_YEARS
  const start = years[0], end = years.at(-1)

  const crossovers = []
  let prevLeader = 0
  for (let y = start; y <= end; y++) {
    const a = interpolateSeries(years, arrA, y)
    const b = interpolateSeries(years, arrB, y)
    if (!Number.isFinite(a) || !Number.isFinite(b)) continue
    const leader = a > b ? 1 : a < b ? -1 : 0
    if (leader !== 0) {
      if (prevLeader !== 0 && leader !== prevLeader) {
        crossovers.push({
          year: y,
          overtaker: leader === 1 ? idA : idB,
          overtaken: leader === 1 ? idB : idA,
          projected: y > 2023
        })
      }
      prevLeader = leader
    }
  }
  return crossovers
}
