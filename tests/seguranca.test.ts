import { beforeEach, describe, expect, it } from 'vitest'
import { DEFAULT_DATA, eraseAll, load, parseBackup, readData, readProgress, readSettings } from '../src/lib/storage'
import { readRoute } from '../src/lib/osrm'
import { readTrip } from '../src/lib/trip'
import { OSM_PLACES } from '../src/data/routeData'

const store = new Map<string, string>()
beforeEach(() => {
  store.clear()
  const api = { getItem: (k: string) => store.get(k) ?? null, setItem: (k: string, v: string) => void store.set(k, v), removeItem: (k: string) => void store.delete(k) }
  // Object.keys(localStorage) lista as chaves, como no navegador
  Object.defineProperty(globalThis, 'localStorage', { configurable: true, value: new Proxy(api, {
    ownKeys: () => [...store.keys()], getOwnPropertyDescriptor: (_, k) => store.has(String(k)) ? { enumerable: true, configurable: true, value: store.get(String(k)) } : undefined }) })
})
const JUNK = ['', '{', 'null', '[]', '"x"', '0', 'true', '{}', '{"date":5}', '{"vehicle":null,"fills":[],"checks":[]}', '{"day":9,"start":1}', '{"day":1,"start":"x"}']

describe('dados corrompidos no aparelho', () => {
  for (const raw of JUNK) it(`não trava com ${raw || '(vazio)'}`, () => {
    store.set('k', raw)
    expect(load('k', DEFAULT_DATA, readData)).toBe(DEFAULT_DATA)
    const s = { date: '2026-12-26', speed: 70, stops: 1 }
    expect(load('k', s, readSettings)).toBe(s)
    expect(load('k', null, readTrip)).toBeNull()
    expect(() => load('k', {}, readProgress)).not.toThrow()
  })
  it('aceita ajustes e viagens salvos pela versão anterior', () => {
    expect(readSettings({ date: '2026-12-25', speed: 70, stops: 1.25 }).speed).toBe(70)
    expect(readTrip({ day: 2, start: 1 })?.plan).toBe('tres')
  })
  it('ignora partida impossível', () => expect(readSettings({ date: '2026-12-25', speed: 70, stops: 1, departs: { 1: 99, 7: 5, 2: 6 } }).departs).toEqual({ 2: 6 }))
})

describe('backup importado', () => {
  const fill = { id: '1', place: 'Posto', day: 'Dia 1', liters: 10, total: 60 }
  const make = (x: object) => JSON.stringify({ ...DEFAULT_DATA, ...x })
  it('ida e volta sem perda', () => expect(parseBackup(make({ fills: [fill], lodging: { smv: 'portal' } }))).toMatchObject({ fills: [fill], lodging: { smv: 'portal' } }))
  it('descarta campos desconhecidos', () => expect(JSON.stringify(parseBackup(make({ extra: 1, fills: [{ ...fill, onclick: 'x' }] })))).not.toMatch(/extra|onclick/))
  it('não contamina o protótipo', () => {
    parseBackup('{"__proto__":{"hack":1},"vehicle":{"model":"","fuel":"Flex","tank":1,"kmPerL":1,"price":1,"__proto__":{"hack":1}},"fills":[],"checks":[],"lodging":{"__proto__":"x"}}')
    expect(({} as Record<string, unknown>).hack).toBeUndefined()
  })
  for (const [name, x] of Object.entries({
    'valor negativo': { fills: [{ ...fill, total: -1 }] }, 'número como texto': { fills: [{ ...fill, liters: '10' }] }, 'texto gigante': { fills: [{ ...fill, place: 'a'.repeat(5000) }] },
    'lista gigante': { fills: Array(1001).fill(fill) }, 'combustível desconhecido': { vehicle: { ...DEFAULT_DATA.vehicle, fuel: '<img>' } }, 'pernoite que não é texto': { lodging: { smv: {} } },
  })) it(`recusa ${name}`, () => expect(() => parseBackup(make(x))).toThrow())
  it('recusa arquivo grande demais', () => expect(() => parseBackup(' '.repeat(1_000_001))).toThrow())
})

it('recusa rota adulterada', () => {
  for (const line of [null, [], [[0, 0]], [[0, 0], [1, 'x']], [[0, 0], [999, 0]]]) expect(() => readRoute({ line, km: 1, hours: 1 })).toThrow()
})
it('lugares do OpenStreetMap têm coordenadas válidas e nenhum código', () => {
  for (const p of OSM_PLACES) { expect(Math.abs(p.coords[0]) <= 90 && Math.abs(p.coords[1]) <= 180).toBe(true); expect(JSON.stringify(p)).not.toMatch(/<\w|javascript:/i) }
})
it('apagar tudo remove só os dados deste app', () => {
  store.set('rs:data', '1'); store.set('osrm:v1:x', '1'); store.set('outro-app', '1')
  eraseAll()
  expect([...store.keys()]).toEqual(['outro-app'])
})
