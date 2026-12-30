// Run with a local copy of WPP2024_Demographic_Indicators_Medium.csv.gz
// or without arguments to fetch it from UN DESA. See SOURCES.md.
import {readFile, writeFile} from 'node:fs/promises'
import {gunzipSync} from 'node:zlib'
import {byId} from '../lib/areas.js'

const url = 'https://population.un.org/wpp/assets/Excel%20Files/1_Indicator%20(Standard)/CSV_FILES/WPP2024_Demographic_Indicators_Medium.csv.gz'
const year = 2023
const source = 'UN DESA, World Population Prospects 2024 (1 July 2023), with ÅSUB and ABS (30 June 2023)'
const file = process.argv[2]
const data = file ? await readFile(file) : await fetch(url).then(response => {
  if (!response.ok) throw new Error(`UN download failed (${response.status})`)
  return response.arrayBuffer()
})

const [header, ...rows] = gunzipSync(data).toString('utf8').split(/\r?\n/)
const columns = header.split(',')
const estimates = new Map()
for (const row of rows) {
  if (!row.includes(`,${year},`)) continue
  // Location names and notes can contain quoted commas.
  const fields = row.split(/,(?=(?:[^"]*"[^"]*")*[^"]*$)/)
  const get = name => fields[columns.indexOf(name)]
  const id = get('ISO2_code')
  if (get('Time') !== String(year) || get('LocTypeName') !== 'Country/Area' || !Object.hasOwn(byId, id)) continue
  const people = Math.round(Number(get('TPopulation1July')) * 1000)
  if (!Number.isSafeInteger(people) || people <= 0 || estimates.has(id)) throw new Error(`Invalid row for ${id}`)
  estimates.set(id, people)
}
if (estimates.size !== 229) throw new Error(`Unexpected WPP coverage: ${estimates.size}`)

// Separate 30 June figures from ÅSUB and ABS for places without a WPP row.
estimates.set('AX', 30533)
estimates.set('NF', 2209)
const values = Object.fromEntries([...estimates].sort(([a], [b]) => a.localeCompare(b, 'en')))
await writeFile(new URL('../public/population.json', import.meta.url), JSON.stringify({year, values, source}, null, 2) + '\n')
console.log(`Saved ${estimates.size} estimates. Missing: ${Object.keys(byId).filter(id => !estimates.has(id))}`)
