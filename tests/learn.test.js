import test from 'node:test'
import assert from 'node:assert/strict'
import {countries, byId} from '../lib/areas.js'
import {idBySlug} from '../lib/seo.js'
import {areaScale, density, largest, nearest, pourPath, profilePath, rank, regions} from '../lib/learn.js'
import population from '../public/population.json' with {type: 'json'}

test('population contains only supported atlas IDs and midyear 2023 people counts', () => {
  const {year, source, values} = population
  assert.equal(year, 2023)
  assert.match(source, /World Population Prospects 2024/)
  assert.deepEqual(countries.filter(c => !values[c.id]).map(c => c.id).sort(), ['AQ','GS','HM','IO','PN','TF'])
  for (const [id, people] of Object.entries(values)) {
    assert.ok(Object.hasOwn(byId, id))
    assert.ok(Number.isSafeInteger(people) && people > 0)
  }
  assert.equal(values.PH, 114891199)
  assert.equal(values.JP, 124370947)
  assert.equal(values.XK, 1700031)
  assert.equal(values.TW, 23317145)
  assert.equal(values.VA, 496)
  assert.equal(values.AX, 30533)
  assert.equal(values.NF, 2209)
})

test('density uses land area, leaving missing estimates unavailable', () => {
  assert.equal(density('PH'), 114891199 / 298170)
  assert.ok(density('PH') > density('JP'))
  assert.equal(density('AQ'), null)
  assert.equal(density('PN'), null)
})

test('each country profile has a unique reversible slug and the closest total-area peers', () => {
  for (const {id, total} of countries) {
    const path = profilePath(id)
    assert.match(path, /^\/learn\/countries\/[a-z0-9-]+$/)
    assert.equal(idBySlug[path.split('/').at(-1)], id)
    const peers = nearest(id)
    assert.equal(new Set(peers).size, 4)
    assert.ok(peers.every(peer => peer.id !== id))
    const distance = c => Math.abs(c.total - total)
    assert.deepEqual(peers.map(distance), countries.filter(c => c.id !== id).map(distance).sort((a,b) => a-b).slice(0,4))
  }
  assert.equal(nearest('PH')[0].id, 'IT')
})

test('area rankings exclude Antarctica and preserve ties', () => {
  assert.equal(largest.length, countries.length - 1)
  assert.ok(!largest.includes(byId.AQ))
  assert.equal(rank('RU'), 1)
  assert.equal(rank('CA'), 2)
  assert.equal(rank('VA'), largest.length)
  for (let i = 1; i < largest.length; i++) {
    const a = largest[i-1], b = largest[i]
    assert.ok(a.total >= b.total)
    assert.equal(rank(b.id), a.total === b.total ? rank(a.id) : i+1)
  }
})

test('region pages use valid comparisons and include all eleven Southeast Asian countries', () => {
  for (const {members, focus} of regions) {
    assert.ok(members.includes(byId[focus]))
    assert.equal(new Set(members).size, members.length)
    assert.ok(members.every((c,i) => i === 0 || members[i-1].total >= c.total))
  }
  const sea = regions.find(r => r.slug === 'southeast-asia')
  assert.equal(sea.focus, 'PH')
  assert.deepEqual(sea.members.map(c => c.id), ['ID','MM','TH','VN','MY','PH','LA','KH','TL','BN','SG'])
  assert.equal(pourPath('PH','JP'), '/?from=PH&to=JP&area=total')
  assert.equal(pourPath('PH','JP','population'), '/?from=PH&to=JP&area=population')
})

test('Mercator area distortion squares the local linear scale', () => {
  assert.equal(areaScale(0), 1)
  assert.ok(Math.abs(areaScale(60) - 4) < 1e-12)
  assert.ok(areaScale(80) > areaScale(70))
})
