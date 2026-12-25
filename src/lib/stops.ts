import type { Day, LatLng, Poi } from '../data/routeData'
import { byCity } from '../data/lodging'
import type { Settings } from './storage'
import { along, etaAt, type LunchOption } from './lunch'

export type StopOption = LunchOption

const lengthOf = (line: LatLng[]) => along(line, line[line.length - 1]).km

/**
 * Três postos para abastecer, espalhados ao longo do dia (perto de 1/4, 1/2 e 3/4 do trajeto),
 * dando preferência aos recomendados no roteiro.
 */
export function fuelOptions(d: Day, line: LatLng[], pois: Poi[], s: Settings, n = 3): StopOption[] {
  const total = lengthOf(line) || d.km
  const cands = pois
    .filter(p => p.category === 'abastecimento' && p.days.includes(d.day))
    .map(p => { const a = along(line, p.coords); return { poi: p, km: a.km, off: a.off } })
    .filter(c => c.off <= (c.poi.osm ? 0.5 : 4))
  const picked: typeof cands = []
  for (let i = 1; i <= n; i++) {
    const target = total * i / (n + 1)
    // um posto do roteiro "vale" 80 km de proximidade a mais que um do OpenStreetMap
    const best = cands.filter(c => !picked.includes(c)).sort((a, b) => (Math.abs(a.km - target) - (a.poi.osm ? 0 : 80)) - (Math.abs(b.km - target) - (b.poi.osm ? 0 : 80)))[0]
    if (best) picked.push(best)
  }
  return picked.sort((a, b) => a.km - b.km).map(c => ({ poi: c.poi, off: c.off, eta: etaAt(d, s, c.km, total) }))
}

const d2 = (a: LatLng, b: LatLng) => (a[0] - b[0]) ** 2 + ((a[1] - b[1]) * Math.cos(a[0] * Math.PI / 180)) ** 2

/** Três hospedagens para a noite: as avaliadas da cidade (a escolhida primeiro) e, se faltar, as do OpenStreetMap mais perto. */
export function lodgingOptions(d: Day, pois: Poi[], chosen: Record<string, string>, n = 3): Poi[] {
  if (!d.night && !d.sleep) return []
  const rated = (d.night ? byCity(d.night) : []).sort((a, b) => Number(b.id === chosen[d.night!]) - Number(a.id === chosen[d.night!]))
  const out = rated.map(x => pois.find(p => p.id === x.id)).filter((p): p is Poi => !!p).slice(0, n)
  if (out.length < n) {
    const end = d.waypoints[d.waypoints.length - 1].coords
    const extra = pois.filter(p => p.osm && p.category === 'pernoite' && !/motel/i.test(p.name + p.place) && d2(p.coords, end) < (6 / 111) ** 2).sort((a, b) => d2(a.coords, end) - d2(b.coords, end))
    out.push(...extra.slice(0, n - out.length))
  }
  return out
}
