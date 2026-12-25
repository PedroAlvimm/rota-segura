import type { Day } from '../data/routeData'
import type { Settings } from './storage'
import { addDays, sunTimes } from './sun'

export interface LimitCheck { at: string; by: number; eta: number; /** minutos depois do limite (negativo = folga) */ late: number }
export interface DayTiming {
  date: string; rise: number; set: number; drive: number
  /** partida recomendada: cumpre os horários-limite e chega até o pôr do sol, saindo o mais tarde possível */
  ideal: number
  /** partida em uso: a escolhida pela pessoa ou, sem escolha, a recomendada */
  start: number; custom: boolean; arrival: number
  /** minutos no escuro antes do nascer do sol e depois do pôr do sol */
  darkBefore: number; darkAfter: number
  limits: LimitCheck[]
}

const SLACK = 5 / 60 // folga nos limites
const DAWN = 10 / 60 // nos últimos minutos antes de o sol nascer já está claro: não conta como escuro

/** Horários do dia para a partida em uso, e a partida recomendada. */
export function dayTiming(d: Day, s: Settings): DayTiming {
  const date = addDays(s.date, d.day - 1)
  const rise = sunTimes(date, d.waypoints[0].coords).rise
  const set = sunTimes(date, d.waypoints[d.waypoints.length - 1].coords).set
  const drive = d.km / s.speed + s.stops, avg = d.km / drive
  // cabe na luz do dia: sai ao nascer do sol e chega com folga (até 15 min antes do pôr do sol);
  // não cabe: sai cedo o bastante para o escuro ficar de madrugada, e nunca na chegada
  const margin = Math.min(0.25, Math.max(0, set - rise - drive))
  const latest = Math.min(rise, set - margin - drive, ...(d.limits ?? []).map(l => l.by - l.km / avg - SLACK))
  const ideal = Math.max(0, Math.floor(latest * 12 + 1e-6) / 12) // arredonda para 5 min, para baixo
  const chosen = s.departs?.[d.day], start = chosen ?? ideal, arrival = start + drive
  const before = Math.min(arrival, rise) - start
  return {
    date, rise, set, drive, ideal, start, custom: chosen !== undefined, arrival,
    darkBefore: before > DAWN ? Math.round(before * 60) : 0,
    darkAfter: Math.round(Math.max(0, arrival - Math.max(set, start)) * 60),
    limits: (d.limits ?? []).map(l => { const eta = start + l.km / avg; return { at: l.at, by: l.by, eta, late: Math.round((eta - l.by) * 60) } }),
  }
}

export type Verdict = 'ok' | 'aviso' | 'problema'
/** Resumo do dia em poucas palavras, do problema mais grave para o menor. */
export function verdict(t: DayTiming): { level: Verdict; text: string } {
  if (t.limits.some(l => l.late > 0)) return { level: 'problema', text: 'Passa do limite' }
  if (t.darkAfter > 0) return { level: 'problema', text: 'Chega no escuro' }
  if (t.darkBefore > 0) return { level: 'aviso', text: `${duration(t.darkBefore)} no escuro` }
  return { level: 'ok', text: 'Só com luz do dia' }
}

export const duration = (min: number) => { const m = Math.abs(Math.round(min)); return m < 60 ? `${m} min` : `${Math.floor(m / 60)}h${String(m % 60).padStart(2, '0')}` }
