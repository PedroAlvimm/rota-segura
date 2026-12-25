import { CITIES, type CityKey } from '../data/lodging'
import { everyPoint, type Day, type DayNum, type LatLng, type Poi, type Waypoint } from '../data/routeData'
import { along } from './lunch'
import type { RoadRoute } from './osrm'
import type { Settings } from './storage'
import { addDays, sunTimes } from './sun'

/** Onde dormiram (ou vão dormir) de verdade; `km` conta desde Samambaia. */
export interface Night { name: string; coords: LatLng; km: number; city?: CityKey }
/** Noites que saíram do plano, por dia. */
export type Nights = Partial<Record<number, Night>>
interface Place extends Night { hint: string; spur?: number }
const p = (name: string, km: number, lat: number, lng: number, hint: string, city?: CityKey, spur?: number): Place => ({ name, km, coords: [lat, lng], hint, city, spur })

/** O caminho inteiro em ordem, com os km medidos pelas rodovias (OSRM, 25/12/2026). `spur`: km fora do caminho. */
export const ROAD: Place[] = [
  p('Samambaia (DF)', 0, -15.876, -48.088, 'Saída'), p('Formosa', 103, -15.537, -47.334, 'BR-020'), p('Alvorada do Norte / Simolândia', 284, -14.4617, -46.4788, 'BR-020'),
  p('Posto Rosário', 356, -13.9533, -46.1981, 'BR-020 → BR-349'), p('Correntina', 555, -13.343, -44.637, 'BR-349'), p('Santa Maria da Vitória', 609, -13.395, -44.202, 'BR-349', 'smv'),
  p('Javi Autoposto (BR-242)', 776, -12.1996, -43.6764, 'Encher o tanque'), p('Ibotirama', 818.9, -12.1815, -43.218, 'BR-242', 'ibotirama', 15), p('Entrada para Barra', 819, -12.1256, -43.3385, 'Conferir a placa'),
  p('Barra', 966, -11.089, -43.141, 'Contorno + ponte'), p('Xique-Xique', 1054, -10.822, -42.727, 'Anel viário'), p('Irecê', 1164, -11.29, -41.85, 'BA-052, por fora', 'irece'),
  p('Morro do Chapéu', 1246, -11.548, -41.171, 'BA-052', 'morro'), p('Jacobina (via Várzea Nova)', 1388, -11.181, -40.518, 'Não ir por Pindobaçu'), p('Capim Grosso', 1453, -11.358, -40.014, 'BR-407', 'capim'),
  p('Senhor do Bonfim', 1556, -10.462, -40.189, 'BR-407', 'bonfim'), p('Petrolina', 1686, -9.39, -40.50, 'Contorno BR-407', 'petrolina'), p('Lagoa Grande', 1738, -8.996, -40.272, 'BR-428'),
  p('Orocó', 1830, -8.6145, -39.604, 'Só de dia'), p('Cabrobó', 1869, -8.512, -39.309, 'Só de dia'), p('Trevo do Ibó', 1879, -8.5484, -39.2262, '3ª saída'),
  p('Salgueiro', 1936, -8.068, -39.131, 'BR-116 → BR-232', 'salgueiro'), p('Serra Talhada', 2035, -7.983, -38.296, 'BR-232', 'serra'), p('Custódia', 2116, -8.089, -37.6146, 'BR-232', 'custodia'),
  p('Sertânia', 2156, -8.074, -37.264, 'PE-280'), p('Monteiro', 2184, -7.889, -37.12, 'BR-110 / BR-412', 'monteiro'), p('Sumé', 2221, -7.672, -36.88, 'BR-412'), p('Serra Branca', 2254, -7.483, -36.665, 'BR-412'),
  p('Boa Vista', 2311, -7.259, -36.24, 'PB-138'), p('Campina Grande (anel)', 2363, -7.2779, -35.8972, 'BR-230', 'cg'), p('João Pessoa', 2514, -7.12, -34.861, 'Chegada'),
]
const END = ROAD[ROAD.length - 1]
export const ALMOST_THERE = END.km - 30
/** Da entrada para Barra até Ibotirama pela BR-242: só entra no traçado de quem dorme lá. */
const SPUR: LatLng[] = [[-12.1317,-43.3385], [-12.1346,-43.3329], [-12.138,-43.3266], [-12.1413,-43.3203], [-12.1452,-43.3154], [-12.1508,-43.3121], [-12.155,-43.3061], [-12.1572,-43.3003], [-12.1601,-43.2927], [-12.1623,-43.2868], [-12.1646,-43.2808], [-12.1673,-43.2737], [-12.1705,-43.265], [-12.1728,-43.2589], [-12.1759,-43.2509], [-12.1781,-43.245], [-12.1804,-43.2389], [-12.1821,-43.233], [-12.1807,-43.2269], [-12.1786,-43.2207], [-12.1817,-43.218]]
/** Trecho que o roteiro manda cruzar só de dia: não entra como sugestão de parada. */
const AVOID = ['Orocó', 'Cabrobó', 'Trevo do Ibó']
export const inAvoid = (km: number) => km > 1774 && km < 1924
export const MAX_DAYS = 6
const LIGHT_MARGIN = 0.5 // chegar pelo menos 30 min antes do pôr do sol
const near = (a: LatLng, b: LatLng) => Math.abs(a[0] - b[0]) < 0.003 && Math.abs(a[1] - b[1]) < 0.003
const placeAt = (c: LatLng) => ROAD.find(r => near(r.coords, c))
const clean = (name: string) => name.replace(/ \((?!DF).*\)$/, '')

/** Traçado do plano original com o km de cada ponto: dele saem os trechos dos dias refeitos, mesmo sem internet. */
export interface Track { line: LatLng[]; kms: number[]; road: boolean }
export function buildTrack(base: Day[], routes: Partial<Record<number, RoadRoute>>): Track {
  const line: LatLng[] = [], kms: number[] = []
  for (const d of base) {
    const l = routes[d.day]?.line ?? d.waypoints.map(w => w.coords)
    // km no traçado de cada cidade → km do caminho inteiro
    const marks: { at: number; km: number }[] = []
    for (const w of d.waypoints) {
      const r = placeAt(w.coords)
      if (!r) continue
      const at = along(l, w.coords).km, last = marks[marks.length - 1]
      if (!last || (at > last.at && r.km >= last.km)) marks.push({ at, km: r.km })
    }
    let acc = 0, m = 0
    l.forEach((pt, i) => {
      if (i) acc += dist(l[i - 1], pt)
      while (m < marks.length - 2 && acc > marks[m + 1].at) m++
      const a = marks[m], b = marks[m + 1]
      const t = b ? Math.max(0, Math.min(1, (acc - a.at) / (b.at - a.at))) : 0
      line.push(pt); kms.push(b ? a.km + t * (b.km - a.km) : a.km)
    })
  }
  return { line, kms, road: base.every(d => routes[d.day]) }
}
function dist(a: LatLng, b: LatLng) { return Math.hypot(a[0] - b[0], (a[1] - b[1]) * Math.cos(a[0] * Math.PI / 180)) * 111.32 }

/** Em que km do caminho fica um ponto qualquer, e a quantos km da estrada. */
export function locateOnTrack(t: Track, c: LatLng): { km: number; off: number } {
  const k = Math.cos(c[0] * Math.PI / 180)
  let best = { km: 0, off: Infinity }
  for (let i = 1; i < t.line.length; i++) {
    const [ay, ax] = [t.line[i - 1][0], t.line[i - 1][1] * k], dx = t.line[i][1] * k - ax, dy = t.line[i][0] - ay, L2 = dx * dx + dy * dy
    const f = L2 ? Math.max(0, Math.min(1, ((c[1] * k - ax) * dx + (c[0] - ay) * dy) / L2)) : 0
    const off = Math.hypot(c[1] * k - ax - f * dx, c[0] - ay - f * dy) * 111.32
    if (off < best.off) best = { km: t.kms[i - 1] + f * (t.kms[i] - t.kms[i - 1]), off }
  }
  return best
}
/** Parada a partir da posição do GPS; `null` se estiver longe da rota. */
export function nightAt(t: Track, c: LatLng): Night | null {
  const { km, off } = locateOnTrack(t, c)
  if (off > (t.road ? 20 : 40)) return null
  const town = ROAD.reduce((a, b) => Math.abs(b.km - km) + (b.spur ?? 0) < Math.abs(a.km - km) + (a.spur ?? 0) ? b : a)
  const close = dist(town.coords, c) < 5
  return { name: close ? clean(town.name) : `Perto de ${clean(town.name)}`, coords: c, km: Math.round(km), city: close ? town.city : undefined }
}

/** Km em que um dia começa e termina no caminho. */
export function span(d: Day): { from: number; to: number } {
  return { from: d.span?.[0] ?? placeAt(d.waypoints[0].coords)?.km ?? 0, to: d.span?.[1] ?? placeAt(d.waypoints[d.waypoints.length - 1].coords)?.km ?? END.km }
}
/** Lugares onde dá para terminar o dia: qualquer cidade à frente da saída, até ~1.000 km. */
export const stopChoices = (d: Day): Night[] => {
  const { from } = span(d)
  return ROAD.filter(r => r.km > from + 50 && r.km < Math.min(from + 1000, END.km) && !AVOID.includes(r.name) && r.name !== 'Entrada para Barra')
    .map(({ name, coords, km, city }) => ({ name: clean(name), coords, km, city }))
}

const spurOf = (n: Night) => ROAD.find(r => r.spur && dist(r.coords, n.coords) < 6)?.spur ?? 0
const kmBetween = (a: Night, b: Night) => Math.max(1, Math.round((b.km - a.km + spurOf(a) + spurOf(b)) / 5) * 5)
/** Cabe na luz do dia, no ritmo escolhido? */
function fits(a: Night, b: Night, day: number, s: Settings) {
  const date = addDays(s.date, day - 1)
  return kmBetween(a, b) / s.speed + s.stops <= sunTimes(date, b.coords).set - sunTimes(date, a.coords).rise - LIGHT_MARGIN
}
/** Divide o que falta no menor número de dias só com luz do dia, e deixa esses dias o mais parecidos possível. */
function split(from: Night, day: number, s: Settings, strict = true): Night[] | null {
  // ritmo lento demais para a luz do dia: aceita dias de até 700 km e a tela avisa que chegam no escuro
  const ok = (a: Night, b: Night, d: number) => strict ? fits(a, b, d, s) : kmBetween(a, b) <= 700
  const cities = ROAD.filter(r => r.city && r.km > from.km + 50)
  const best = (a: Night, d: number, left: number): { cost: number; stops: Night[] } | null => {
    if (left === 1) return ok(a, END, d) ? { cost: kmBetween(a, END) ** 2, stops: [END] } : null
    let win: { cost: number; stops: Night[] } | null = null
    for (const c of cities) {
      if (c.km <= a.km + 50 || !ok(a, c, d)) continue
      const rest = best(c, d + 1, left - 1), cost = kmBetween(a, c) ** 2 + (rest?.cost ?? 0)
      if (rest && (!win || cost < win.cost)) win = { cost, stops: [c, ...rest.stops] }
    }
    return win
  }
  for (let n = 1; day + n - 1 <= MAX_DAYS; n++) { const r = best(from, day, n); if (r) return r.stops }
  return strict ? split(from, day, s, false) : null
}

function makeDay(day: number, a: Night, b: Night): Day {
  const point = (n: Night, hint: string): Waypoint => ({ name: clean(n.name), coords: n.coords, hint })
  const middle = ROAD.filter(r => r.km > a.km + 1 && r.km < b.km - 1 && !r.spur && !near(r.coords, a.coords) && !near(r.coords, b.coords))
  // Ibotirama fica depois da entrada para Barra: saindo de lá, a entrada é o primeiro ponto
  if (spurOf(a)) middle.unshift(ROAD.find(r => r.name === 'Entrada para Barra')!)
  const last = b.km >= END.km, crosses = (km: number) => a.km < km && b.km > km, warnings: string[] = []
  if (crosses(900)) warnings.push('Encham o tanque no Javi Autoposto ou em Ibotirama: são cerca de 200 km até Barra com pouca estrutura.')
  if (a.km < 1924 && b.km > 1824) warnings.push('Orocó → Cabrobó → Trevo do Ibó → Salgueiro: passem só de dia.')
  if (crosses(2134)) warnings.push('PE-280: atenção a buracos e mato.')
  if (!last && inAvoid(b.km)) warnings.push('Este trecho não é recomendado para dormir. Se der, sigam até Salgueiro ou fiquem em Petrolina.')
  return {
    day: day as DayNum, title: `${clean(a.name)} → ${clean(b.name)}`, km: kmBetween(a, b), departure: '', departHour: 5.5, custom: true, span: [a.km, b.km],
    night: last ? undefined : b.city, sleep: last ? undefined : clean(b.name), stops: [], warnings,
    waypoints: [point(a, 'Saída'), ...middle.map(({ name, coords, hint }) => ({ name, coords, hint })), point(b, last ? 'Chegada' : 'Pernoite')],
  }
}
const endOf = (d: Day): Night => { const w = d.waypoints[d.waypoints.length - 1]; return { name: d.sleep ?? w.name, coords: w.coords, km: span(d).to, city: d.night } }

/**
 * Refaz o plano com as noites que mudaram. Os dias antes da mudança ficam como estavam; os seguintes
 * partem de onde a pessoa dormiu. Devolve `null` se a mudança não fizer sentido.
 */
export function replan(base: Day[], nights: Nights, s: Settings): Day[] | null {
  const changed = Object.keys(nights).map(Number).sort((a, b) => a - b)
  if (!changed.length) return base
  const days = base.filter(d => d.day < changed[0]), last = changed[changed.length - 1]
  let from = days.length ? endOf(days[days.length - 1]) : ROAD[0] as Night
  for (let n = changed[0]; n <= last; n++) {
    const to = nights[n]
    if (!to || to.km <= from.km + 5) return null
    days.push(makeDay(n, from, to)); from = to
  }
  const rest = split(from, last + 1, s)
  if (!rest) return null
  rest.forEach((to, i) => { days.push(makeDay(last + 1 + i, from, to)); from = to })
  return days
}
/** Troca a noite do dia `n`: congela os dias já refeitos antes dele e descarta as mudanças depois dele. */
export function setNight(days: Day[], n: number, night: Night): Nights {
  const out: Nights = {}
  for (const d of days) if (d.custom && d.day < n) out[d.day] = endOf(d)
  out[n] = night
  return out
}
export function readNights(x: unknown): Nights {
  if (typeof x !== 'object' || x === null || Array.isArray(x)) throw new Error('Noites inválidas')
  const out: Nights = {}
  const num = (v: unknown, min: number, max: number) => typeof v === 'number' && Number.isFinite(v) && v >= min && v <= max
  for (const [k, v] of Object.entries(x)) {
    const n = v as Night
    if (!/^[1-6]$/.test(k) || !n || typeof n.name !== 'string' || n.name.length > 80 || !num(n.km, 1, END.km) || !Array.isArray(n.coords) || n.coords.length !== 2 || !num(n.coords[0], -34, 6) || !num(n.coords[1], -74, -34)) throw new Error('Noite inválida')
    out[+k] = { name: n.name, coords: [n.coords[0], n.coords[1]], km: n.km, city: typeof n.city === 'string' && Object.hasOwn(CITIES, n.city) ? n.city : undefined }
  }
  return out
}

function onSpur(c: LatLng) { if (dist(c, SPUR[0]) > 20) return false; const x = along(SPUR, c); return x.off < 0.3 && x.km > 0.5 }
/** Traçado de cada dia refeito, recortado do original. Só quando as rodovias já foram baixadas. */
export function customRoutes(days: Day[], t: Track, routes: Partial<Record<number, RoadRoute>>): Partial<Record<number, RoadRoute>> {
  const out: Partial<Record<number, RoadRoute>> = {}
  for (const d of days) {
    if (!d.custom) { if (routes[d.day]) out[d.day] = routes[d.day]; continue }
    if (!t.road) continue
    const { from, to } = span(d)
    const mid = t.line.filter((c, i) => t.kms[i] > from && t.kms[i] < to && !onSpur(c)), a = d.waypoints[0].coords, b = d.waypoints[d.waypoints.length - 1].coords
    const inSpur = (c: LatLng) => dist(SPUR[SPUR.length - 1], c) < 6
    out[d.day] = { line: [a, ...(inSpur(a) ? [...SPUR].reverse() : []), ...mid, ...(inSpur(b) ? SPUR : []), b], km: d.km, hours: 0 }
  }
  return out
}

const LIMIT = (x: Poi) => x.category === 'pernoite' ? 4 : x.osm ? 1.5 : 6
let located: { track: Track; list: { poi: Poi; km: number }[] } | undefined
/** Todos os lugares do caminho, com o dia recalculado conforme o trecho de cada dia. */
export function customPoints(days: Day[], t: Track): Poi[] {
  if (located?.track !== t) located = { track: t, list: everyPoint().map(poi => ({ poi, ...locateOnTrack(t, poi.coords) })).filter(o => o.off <= (t.road ? LIMIT(o.poi) : 25) || spurCity(o.poi)) }
  return located.list.map(({ poi, km }) => ({ ...poi, days: days.filter(d => { const s = span(d); return km >= s.from - 5 && km <= s.to + 5 }).map(d => d.day) })).filter(x => x.days.length)
}
// Ibotirama fica fora do traçado de quem não passa por ela, mas continua sendo opção para dormir
const spurCity = (x: Poi) => ROAD.some(r => r.spur && dist(r.coords, x.coords) < 6)
/** Cidades com pousadas avaliadas que ficam no caminho de cada dia refeito. */
export function customBackups(days: Day[]): Partial<Record<CityKey, DayNum>> {
  const out: Partial<Record<CityKey, DayNum>> = {}
  for (const r of ROAD) { const d = r.city && days.find(x => { const s = span(x); return r.km > s.from + 5 && r.km < s.to - 5 }); if (d && r.city) out[r.city] = d.day }
  return out
}
/** Paradas conhecidas do roteiro em cada dia, para a lista "Paradas do roteiro". */
export const withStops = (days: Day[], pois: Poi[]): Day[] => days.map(d => d.custom ? { ...d, stops: pois.filter(x => !x.osm && x.category !== 'pernoite' && x.category !== 'perigo' && x.days.includes(d.day)).map(x => x.id) } : d)
export const nightName = (d: Day) => d.night ? CITIES[d.night] : d.sleep
