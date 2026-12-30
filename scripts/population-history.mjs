// Run with a local copy of WPP2024_Demographic_Indicators_Medium.csv.gz
// or without arguments to fetch it from UN DESA. See SOURCES.md.
import {readFile, writeFile} from 'node:fs/promises'
import {gunzipSync} from 'node:zlib'
import {byId} from '../lib/areas.js'
import {POPULATION_YEARS} from '../lib/empires.js'

const url = 'https://population.un.org/wpp/assets/Excel%20Files/1_Indicator%20(Standard)/CSV_FILES/WPP2024_Demographic_Indicators_Medium.csv.gz'
const years = [...POPULATION_YEARS]
const yearIndex = new Map(years.map((y, i) => [String(y), i]))
const source = 'UN DESA, World Population Prospects 2024 (Medium variant, 1950–2100)'
const file = process.argv[2]

const data = file ? await readFile(file) : await fetch(url).then(response => {
  if (!response.ok) throw new Error(`UN download failed (${response.status})`)
  return response.arrayBuffer()
})

const [header, ...rows] = gunzipSync(data).toString('utf8').split(/\r?\n/)
const columns = header.split(',')
const colIso = columns.indexOf('ISO2_code')
const colTime = columns.indexOf('Time')
const colType = columns.indexOf('LocTypeName')
const colPop = columns.indexOf('TPopulation1July')

if (colIso < 0 || colTime < 0 || colType < 0 || colPop < 0) {
  throw new Error('Unexpected WPP CSV header format')
}

const byCountry = new Map()
for (const row of rows) {
  if (!row || !row.includes(',Country/Area,')) continue
  // Location names and notes can contain quoted commas.
  const fields = row.split(/,(?=(?:[^"]*"[^"]*")*[^"]*$)/)
  const time = fields[colTime]
  const idx = yearIndex.get(time)
  if (idx === undefined) continue
  if (fields[colType] !== 'Country/Area') continue
  const id = fields[colIso]
  if (!Object.hasOwn(byId, id)) continue
  const people = Math.round(Number(fields[colPop]) * 1000)
  if (!Number.isSafeInteger(people) || people <= 0) {
    throw new Error(`Invalid population row for ${id} (${time}): ${fields[colPop]}`)
  }
  let arr = byCountry.get(id)
  if (!arr) {
    arr = new Array(years.length).fill(null)
    byCountry.set(id, arr)
  }
  if (arr[idx] !== null) throw new Error(`Duplicate WPP row for ${id} (${time})`)
  arr[idx] = people
}

if (byCountry.size !== 229) {
  throw new Error(`Unexpected WPP coverage: ${byCountry.size}`)
}

for (const [id, arr] of byCountry) {
  if (arr.some(v => v === null)) {
    throw new Error(`Missing milestone year(s) for ${id}`)
  }
}

// Separate 30 June 2023 figures from ÅSUB and ABS for places without a WPP row.
if (!byCountry.has('AX')) byCountry.set('AX', years.map(() => 30533))
if (!byCountry.has('NF')) byCountry.set('NF', years.map(() => 2209))

const sortedEntries = [...byCountry].sort(([a], [b]) => a.localeCompare(b, 'en'))
const lines = [
  '{',
  `  "years": ${JSON.stringify(years)},`,
  `  "source": ${JSON.stringify(source)},`,
  '  "series": {',
  ...sortedEntries.map(([id, arr], i) => `    ${JSON.stringify(id)}: ${JSON.stringify(arr)}${i < sortedEntries.length - 1 ? ',' : ''}`),
  '  }',
  '}'
]

await writeFile(new URL('../public/population-history.json', import.meta.url), lines.join('\n') + '\n')
console.log(`Saved ${byCountry.size} countries across ${years.length} years. Missing: ${Object.keys(byId).filter(id => !byCountry.has(id)).join(', ')}`)
