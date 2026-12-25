import { describe, expect, it } from 'vitest'
import { PLANS, planPoints, type LatLng } from '../src/data/routeData'
import { dayTiming, verdict } from '../src/lib/timing'
import { poisOnRoute, tripStatus, type Trip } from '../src/lib/trip'

const settings = { date: '2026-12-26', speed: 70, stops: 1.25 }
const DATES = ['2026-06-21', '2026-09-10', '2026-12-26', '2027-01-15']

describe('partida recomendada', () => {
  for (const plan of ['tres', 'morro'] as const) for (const d of PLANS[plan].days) for (const date of DATES)
    it(`${plan}, dia ${d.day}, ${date}: cumpre os limites e chega com luz`, () => {
      const t = dayTiming(d, { ...settings, date })
      expect(t.limits.filter(l => l.late > 0)).toEqual([])
      expect(t.darkAfter).toBe(0)
      expect(t.start).toBe(t.ideal)
    })
  it('em 4 dias ninguém dirige no escuro na data da viagem', () => {
    expect(PLANS.morro.days.map(d => verdict(dayTiming(d, settings)).level)).toEqual(['ok', 'ok', 'ok', 'ok'])
  })
  it('todo limite aponta para um ponto do dia, dentro da distância dele', () => {
    for (const d of PLANS.tres.days) for (const l of d.limits ?? []) { expect(d.waypoints.map(w => w.name)).toContain(l.at); expect(l.km).toBeLessThan(d.km) }
  })
})

describe('partida escolhida', () => {
  const d = PLANS.tres.days[0]
  it('move a chegada e acusa limite e escuro', () => {
    const t = dayTiming(d, { ...settings, departs: { 1: 8 } })
    expect(t.custom).toBe(true)
    expect(t.arrival).toBeCloseTo(8 + t.drive)
    expect(t.limits[0].late).toBeGreaterThan(0)
    expect(t.darkAfter).toBeGreaterThan(0)
    expect(verdict(t).level).toBe('problema')
  })
  it('vale só para o dia escolhido', () => expect(dayTiming(PLANS.tres.days[1], { ...settings, departs: { 1: 8 } }).custom).toBe(false))
})

describe('viagem em andamento', () => {
  const d = PLANS.tres.days[0], line: LatLng[] = d.waypoints.map(w => w.coords), places = poisOnRoute(d, line, planPoints('tres'))
  const at = (h: number) => Date.parse('2026-12-26T03:00:00Z') + h * 3600000
  const fix = (coords: LatLng) => ({ coords, accuracy: 10, speed: 20, heading: 0, at: 0 })
  const run = (trip: Trip, coords: LatLng, h: number) => tripStatus(d, line, true, settings, trip, fix(coords), places, at(h))
  const start = dayTiming(d, settings).start
  const trip: Trip = { plan: 'tres', day: 1, start: at(start) }
  it('saiu na hora: no tempo certo', () => expect(run(trip, line[0], start).pace).toBe('no-tempo'))
  it('saiu 2 h depois: atraso de 2 h; refeito o plano, zera sem afrouxar os limites', () => {
    const late = run(trip, line[0], start + 2)
    expect(late.delay).toBe(120)
    const redo = run({ ...trip, base: { km: late.km, at: at(start + 2) } }, line[0], start + 2)
    expect(redo.delay).toBe(0)
    expect(redo.original?.delay).toBe(120)
    expect(redo.limits[0].late).toBe(late.limits[0].late)
    expect(redo.limits[0].late).toBeGreaterThan(0)
  })
  it('longe da estrada: fora da rota', () => expect(run(trip, [-23.5, -46.6], start + 1).offRoute).toBe(true))
  it('no destino: chegou', () => expect(run(trip, line[line.length - 1], 18).arrived).toBe(true))
})
