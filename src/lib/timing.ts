import type { Day } from '../data/routeData'
import type { Settings } from './storage'
import { addDays, sunTimes } from './sun'

export interface DayTiming {
  date: string; rise: number; set: number; drive: number
  /** horários do roteiro (saída combinada) */
  arrival: number; dark: number
  /** saída ideal: a que deixa o menor tempo no escuro, com o escuro (se houver) de madrugada e nunca na chegada */
  ideal: number; idealArrival: number; idealDark: number; fits: boolean
}

/** Horários do dia: nascer/pôr do sol na saída e na chegada, e a melhor hora para sair. */
export function dayTiming(d: Day, s: Settings): DayTiming {
  const date = addDays(s.date, d.day - 1)
  const rise = sunTimes(date, d.waypoints[0].coords).rise
  const set = sunTimes(date, d.waypoints[d.waypoints.length - 1].coords).set
  const drive = d.km / s.speed + s.stops
  const arrival = d.departHour + drive
  const dark = Math.max(0, rise - d.departHour) + Math.max(0, arrival - set)
  const daylight = set - rise, fits = drive <= daylight
  // cabe na luz do dia: sai ao nascer do sol e chega com folga (até 15 min antes do pôr do sol);
  // não cabe: sai cedo o bastante para chegar até o pôr do sol, e o escuro fica para a madrugada
  const margin = Math.min(0.25, Math.max(0, daylight - drive))
  const ideal = Math.floor(Math.min(rise, set - margin - drive) * 12) / 12 // arredonda para 5 min, para baixo
  const idealArrival = ideal + drive
  return { date, rise, set, drive, arrival, dark: Math.round(dark * 60), ideal, idealArrival, idealDark: Math.round(Math.max(0, rise - ideal) * 60), fits }
}
