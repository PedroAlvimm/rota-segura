import type { Day, DayNum, LatLng, PlanId, Poi, Waypoint } from '../data/routeData'
import type { Settings } from './storage'
import { along } from './lunch'
import { addDays } from './sun'
import { dayTiming, type DayTiming, type LimitCheck } from './timing'

/**
 * Viagem em andamento. `from` é o primeiro ponto do GPS já em cima da rota: dele sai a média real.
 * `base` é o ponto em que refizeram o plano: o ritmo passa a ser comparado a partir dele.
 */
export interface Mark { km: number; at: number }
export interface Trip { plan: PlanId; day: DayNum; start: number; from?: Mark; base?: Mark }
/** Viagem guardada no aparelho; inválida ou de um plano que não existe mais, é ignorada. */
export function readTrip(x: unknown): Trip | null {
  if (x === null) return null
  const t = x as Trip, n = (v: unknown) => typeof v === 'number' && Number.isFinite(v) && v >= 0
  const mark = (m?: Mark) => m === undefined || (m !== null && n(m.km) && n(m.at))
  const plan = t.plan ?? 'tres' // viagens iniciadas antes de haver escolha de plano
  if (!['tres', 'morro'].includes(plan) || ![1, 2, 3, 4].includes(t.day) || (plan === 'tres' && t.day === 4) || !n(t.start) || !mark(t.from) || !mark(t.base)) throw new Error('Viagem inválida')
  return { ...t, plan }
}
export interface Fix { coords: LatLng; accuracy: number; speed: number | null; heading: number | null; at: number }

const HOUR = 3600000
/** Data no fuso do roteiro (UTC-3), para o app não depender do fuso do aparelho. */
export const isoDate = (ms: number) => new Date(ms - 3 * HOUR).toISOString().slice(0, 10)
/** Horas decimais desde a meia-noite do dia da saída (passa de 24 se a viagem virar a noite). */
const hourOf = (ms: number, date: string) => (ms - Date.parse(`${date}T03:00:00Z`)) / HOUR

/** Dia do roteiro que corresponde a hoje; fora das datas da viagem, o dia 1. */
export function dayForDate(days: Day[], settings: Settings, now = Date.now()): DayNum {
  return days.find(d => addDays(settings.date, d.day - 1) === isoDate(now))?.day ?? days[0].day
}

/**
 * Posição ao longo do traçado. Onde a estrada passa perto dela mesma (ida e volta, trevos),
 * `hint` (último km conhecido) desempata: 100 km de salto "custam" 200 m de distância.
 */
export function locate(line: LatLng[], p: LatLng, hint?: number): { km: number; off: number } {
  if (hint === undefined) return along(line, p)
  const k = Math.cos(p[0] * Math.PI / 180), KM = 111.32
  let best = { km: 0, off: Infinity }, cost = Infinity, acc = 0
  for (let i = 1; i < line.length; i++) {
    const ay = line[i - 1][0], ax = line[i - 1][1] * k, dx = line[i][1] * k - ax, dy = line[i][0] - ay
    const L2 = dx * dx + dy * dy, seg = Math.sqrt(L2) * KM
    const t = L2 ? Math.max(0, Math.min(1, ((p[1] * k - ax) * dx + (p[0] - ay) * dy) / L2)) : 0
    const off = Math.hypot(p[1] * k - (ax + t * dx), p[0] - (ay + t * dy)) * KM, km = acc + t * seg
    const c = off + Math.abs(km - hint) * 0.002
    if (c < cost) { cost = c; best = { km, off } }
    acc += seg
  }
  return best
}

export interface PoiOnRoute { poi: Poi; km: number }
/** Lugares do dia que ficam mesmo na rota, na ordem em que aparecem. */
export function poisOnRoute(d: Day, line: LatLng[], pois: Poi[]): PoiOnRoute[] {
  return pois.filter(p => p.days.includes(d.day))
    .map(poi => ({ poi, ...along(line, poi.coords) }))
    .filter(o => o.off <= (o.poi.osm ? 1.5 : 6))
    .sort((a, b) => a.km - b.km)
}

export interface Ahead { poi: Poi; dist: number; eta: number }
export interface Limit extends LimitCheck { dist: number }
export type Pace = 'adiantado' | 'no-tempo' | 'atrasando' | 'atrasado'
export interface Status {
  timing: DayTiming; now: number
  off: number; offRoute: boolean
  km: number; total: number; left: number
  /** km em que o plano diz que deveriam estar agora */
  plannedKm: number
  /** minutos de atraso em relação ao plano (negativo = adiantado) */
  delay: number; pace: Pace
  /** atraso contra o plano original, quando ele foi refeito no caminho */
  original?: { delay: number; at: number }
  /** média real desde a saída, com paradas (km/h); só depois de 30 km e 30 min */
  avg: number | null
  arrival: number; darkOnArrival: number; arrived: boolean
  next?: { point: Waypoint; dist: number; eta: number }
  limits: Limit[]; ahead: Ahead[]
}

/** Compara a posição do GPS com o plano do dia. Todos os km estão na escala do roteiro (d.km). */
export function tripStatus(d: Day, line: LatLng[], road: boolean, s: Settings, trip: Trip, fix: Fix, places: PoiOnRoute[], nowMs: number, hint?: number): Status {
  const date = isoDate(trip.start)
  const timing = dayTiming(d, { ...s, date: addDays(date, 1 - d.day) }) // sol do dia em que saíram de verdade
  const now = hourOf(nowMs, date)
  const raw = along(line, line[line.length - 1]).km || 1, scale = d.km / raw
  const pos = locate(line, fix.coords, hint === undefined ? undefined : hint / scale)
  const km = pos.km * scale, left = Math.max(0, d.km - km)
  // sem o traçado das rodovias a linha é reta entre cidades: a tolerância precisa ser bem maior
  const offRoute = pos.off > Math.max(road ? 1.5 : 25, fix.accuracy / 1000 * 2)

  const planned = d.km / timing.drive // média do plano, já com as paradas (km/h)
  const zero = trip.base ? hourOf(trip.base.at, date) - trip.base.km / planned : timing.start // hora em que o plano marca km 0
  const plannedKm = Math.max(0, Math.min(d.km, (now - zero) * planned))
  const delay = Math.round((now - (zero + km / planned)) * 60)
  const pace: Pace = delay < -15 ? 'adiantado' : delay <= 15 ? 'no-tempo' : delay <= 45 ? 'atrasando' : 'atrasado'

  const run = trip.from ? km - trip.from.km : 0, hours = trip.from ? (nowMs - trip.from.at) / HOUR : 0
  const avg = run >= 30 && hours >= 0.5 ? run / hours : null
  // quanto mais do dia já foi rodado, mais a previsão confia na média real em vez da planejada
  const trust = avg ? Math.min(0.8, run / d.km) : 0
  const speed = planned * (1 - trust) + (avg ?? 0) * trust
  const etaAt = (k: number) => now + Math.max(0, k - km) / speed

  const points = d.waypoints.map(point => ({ point, km: along(line, point.coords).km * scale }))
  const next = points.find((p, i) => i > 0 && p.km > km + 1)
  const arrival = etaAt(d.km)
  return {
    timing, now, off: pos.off, offRoute, km, total: d.km, left, plannedKm, delay, pace, avg, arrival,
    original: trip.base && { delay: Math.round((now - (timing.start + km / planned)) * 60), at: hourOf(trip.base.at, date) },
    darkOnArrival: Math.max(0, Math.round((arrival - timing.set) * 60)),
    arrived: !offRoute && left < 3,
    next: next && { point: next.point, dist: next.km - km, eta: etaAt(next.km) },
    limits: (d.limits ?? []).flatMap(l => {
      const p = points.find(x => x.point.name === l.at)
      if (!p || p.km <= km + 1) return [] // já passou
      const eta = etaAt(p.km)
      return [{ at: l.at, by: l.by, eta, dist: p.km - km, late: Math.round((eta - l.by) * 60) }]
    }),
    ahead: places.map(o => ({ poi: o.poi, dist: o.km * scale - km, eta: etaAt(o.km * scale) })).filter(o => o.dist > 0.3),
  }
}

export const distance = (km: number) => km < 1 ? `${Math.round(km * 10) * 100} m` : km < 10 ? `${km.toFixed(1).replace('.', ',')} km` : `${Math.round(km)} km`
