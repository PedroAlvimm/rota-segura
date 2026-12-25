import type { Day, LatLng, Poi } from '../data/routeData'
import type { Settings } from './storage'
import { dayTiming } from './timing'

const KM = 111.32
/** Distância ao longo do traçado (km) do ponto da linha mais próximo de p, e o quanto p fica fora dela (km). */
export function along(line: LatLng[], p: LatLng): { km: number; off: number } {
  const k = Math.cos(p[0] * Math.PI / 180)
  let best = { km: 0, off: Infinity }, acc = 0
  for (let i = 1; i < line.length; i++) {
    const [ay, ax] = [line[i - 1][0], line[i - 1][1] * k], [by, bx] = [line[i][0], line[i][1] * k], [py, px] = [p[0], p[1] * k]
    const dx = bx - ax, dy = by - ay, L2 = dx * dx + dy * dy, seg = Math.sqrt(L2) * KM
    const t = L2 ? Math.max(0, Math.min(1, ((px - ax) * dx + (py - ay) * dy) / L2)) : 0
    const off = Math.hypot(px - (ax + t * dx), py - (ay + t * dy)) * KM
    if (off < best.off) best = { km: acc + t * seg, off }
    acc += seg
  }
  return best
}
const length = (line: LatLng[]) => along(line, line[line.length - 1]).km

/** Hora estimada (em horas decimais) ao passar no km x do dia, saindo na hora de partida em uso, com as paradas distribuídas no trajeto. */
export function etaAt(d: Day, s: Settings, kmAlong: number, total: number) {
  return dayTiming(d, s).start + kmAlong * (d.km / total) / s.speed + s.stops * (kmAlong / total)
}

export interface LunchOption { poi: Poi; eta: number; off: number }
const SERVES_LUNCH = /almo|lanch|self-service|restaurante|refei/i
const LUNCH_FROM = 11, LUNCH_TO = 13.5, LUNCH_IDEAL = 12.25

/**
 * Três (ou mais) lugares para almoçar no trecho do dia em que o relógio marca ~11h–13h30.
 * Usa restaurantes/lanchonetes e postos cuja descrição fala em lanchonete ou almoço.
 */
export function lunchOptions(d: Day, line: LatLng[], pois: Poi[], s: Settings, n = 3): LunchOption[] {
  const total = length(line) || d.km
  const cands = pois
    .filter(p => p.days.includes(d.day) && (p.category === 'alimentacao' || (p.category === 'abastecimento' && SERVES_LUNCH.test(p.description))))
    .map(p => { const a = along(line, p.coords); return { poi: p, eta: etaAt(d, s, a.km, total), off: a.off } })
    .filter(o => o.off <= (o.poi.osm ? 1.5 : 4))
  // dá preferência aos lugares citados no roteiro (não-OSM) e aos mais perto do meio-dia
  const score = (o: LunchOption) => Math.abs(o.eta - LUNCH_IDEAL) - (o.poi.osm ? 0 : 0.4)
  const inWindow = cands.filter(o => o.eta >= LUNCH_FROM && o.eta <= LUNCH_TO).sort((a, b) => score(a) - score(b))
  const picked = inWindow.slice(0, n)
  // se faltar, completa com o que estiver perto da janela (10h–15h); café da manhã às 7h não serve de almoço
  if (picked.length < n) picked.push(...cands.filter(o => !picked.includes(o) && o.eta >= 10 && o.eta <= 15).sort((a, b) => score(a) - score(b)).slice(0, n - picked.length))
  return picked.sort((a, b) => a.eta - b.eta)
}
