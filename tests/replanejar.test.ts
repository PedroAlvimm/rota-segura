import { describe, expect, it } from 'vitest'
import { PLANS, POIS } from '../src/data/routeData'
import { buildTrack, customBackups, customPoints, customRoutes, nightAt, readNights, replan, ROAD, setNight, span, stopChoices, withStops } from '../src/lib/replan'
import { dayTiming } from '../src/lib/timing'

const s = { date: '2026-12-26', speed: 70, stops: 1.25 }
const base = PLANS.morro.days, track = buildTrack(base, {})
const pick = (days: typeof base, n: number, name: string) => stopChoices(days[n - 1]).find(c => c.name === name)!
const go = (n: number, name: string, b = base) => replan(b, setNight(b, n, pick(b, n, name)), s)!
const linked = (days: typeof base) => days.forEach((d, i) => {
  expect(d.day).toBe(i + 1)
  if (i) { expect(d.waypoints[0].coords).toEqual(days[i - 1].waypoints.at(-1)!.coords); expect(span(d).from).toBe(span(days[i - 1]).to) }
})

describe('dormir em outro lugar', () => {
  it('sem mudança, devolve o próprio plano', () => expect(replan(base, {}, s)).toBe(base))
  it('mais adiante (Ibotirama): o dia 2 sai de lá e a viagem termina em João Pessoa', () => {
    const days = go(1, 'Ibotirama')
    linked(days)
    expect(days[0].km).toBe(835)
    expect(days[1].waypoints.slice(0, 3).map(w => w.name)).toEqual(['Ibotirama', 'Entrada para Barra', 'Barra'])
    expect(days.at(-1)!.waypoints.at(-1)!.name).toBe('João Pessoa')
    expect(days.length).toBeLessThanOrEqual(4)
  })
  for (const plan of ['morro', 'tres'] as const) for (const d of PLANS[plan].days) for (const c of stopChoices(d))
    it(`${plan}, dia ${d.day} em ${c.name}: dias ligados e só com sol dali em diante`, () => {
      const days = go(d.day, c.name, PLANS[plan].days)
      linked(days)
      for (const x of days.filter(x => x.day > d.day)) { const t = dayTiming(x, s); expect([t.darkBefore, t.darkAfter]).toEqual([0, 0]) }
      for (const x of days.filter(x => x.day > d.day).slice(0, -1)) expect(x.night).toBeDefined()
    })
  it('segunda mudança mantém a primeira e refaz só o resto', () => {
    const one = go(1, 'Ibotirama'), two = replan(base, setNight(one, 2, pick(one, 2, 'Irecê')), s)!
    linked(two)
    expect(two[0].title).toBe(one[0].title)
    expect(two[1].night).toBe('irece')
  })
  it('ritmo lento demais ainda refaz a rota', () => expect(replan(base, setNight(base, 1, pick(base, 1, 'Correntina')), { ...s, speed: 60, stops: 2 })!.length).toBeGreaterThan(3))
  it('não sugere dormir no trecho de risco', () => { for (const d of base) for (const c of stopChoices(d)) expect(['Orocó', 'Cabrobó', 'Trevo do Ibó']).not.toContain(c.name) })
})

describe('lugares e posição', () => {
  it('cada lugar vai para o dia certo depois da mudança', () => {
    const days = go(1, 'Ibotirama'), pois = customPoints(days, track), daysOf = (id: string) => pois.find(p => p.id === id)?.days
    expect(daysOf('javi')).toContain(1)
    expect(daysOf('irmaos')).toEqual([2])
    expect(daysOf('atlanta')).toContain(1)
    for (const d of withStops(days, pois)) for (const id of d.stops) expect(POIS.some(p => p.id === id)).toBe(true)
    expect(customBackups(days).smv).toBe(1)
  })
  it('posição do GPS vira parada; longe da rota é recusada', () => {
    expect(nightAt(track, [-13.395, -44.202])).toMatchObject({ name: 'Santa Maria da Vitória', city: 'smv' })
    expect(nightAt(track, [-23.5, -46.6])).toBeNull()
  })
  it('os km do caminho só crescem', () => { for (let i = 1; i < ROAD.length; i++) expect(ROAD[i].km).toBeGreaterThan(ROAD[i - 1].km) })
})

describe('noites guardadas', () => {
  const ok = { 1: { name: 'Ibotirama', coords: [-12.18, -43.21], km: 827, city: 'ibotirama' } }
  it('lê as válidas', () => expect(readNights(JSON.parse(JSON.stringify(ok)))).toEqual(ok))
  for (const x of [null, [], 1, { 9: ok[1] }, { 1: null }, { 1: { ...ok[1], km: 'x' } }, { 1: { ...ok[1], coords: [0] } }, { 1: { ...ok[1], coords: [99, 0] } }, { 1: { ...ok[1], name: 'a'.repeat(99) } }])
    it(`recusa ${JSON.stringify(x).slice(0, 50)}`, () => expect(() => readNights(x)).toThrow())
  it('ignora cidade desconhecida', () => expect(readNights({ 1: { ...ok[1], city: '__proto__' } })[1]!.city).toBeUndefined())
})

it('traçado refeito vai de ponta a ponta, sem passar por Ibotirama à toa', () => {
  const routes = Object.fromEntries(base.map(d => [d.day, { line: d.waypoints.map(w => w.coords), km: d.km, hours: 0 }])), t = buildTrack(base, routes)
  const far = customRoutes(go(1, 'Ibotirama'), t, routes), through = customRoutes(go(1, 'Correntina'), t, routes)
  const touches = (l: number[][]) => l.some(c => Math.hypot(c[0] + 12.1815, c[1] + 43.218) < 0.02)
  expect(touches(far[1]!.line) && touches(far[2]!.line)).toBe(true)
  expect(touches(through[2]!.line)).toBe(false)
})
