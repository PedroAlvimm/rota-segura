import { useEffect, useState } from 'react'

/**
 * Estado guardado no aparelho. `read` confere o que veio do armazenamento e lança erro se estiver
 * inválido: um dado corrompido volta ao padrão em vez de travar o app ao abrir.
 */
export function useStored<T>(key: string, initial: T, read: (raw: unknown) => T) {
  const [value, setValue] = useState<T>(() => load(key, initial, read))
  useEffect(() => { try { localStorage.setItem(key, JSON.stringify(value)) } catch { /* sem espaço ou bloqueado */ } }, [key, value])
  return [value, setValue] as const
}
export function load<T>(key: string, initial: T, read: (raw: unknown) => T): T {
  try { const raw = localStorage.getItem(key); return raw === null ? initial : read(JSON.parse(raw)) } catch { return initial }
}
/** Apaga tudo o que o app guardou neste aparelho (e só o que é dele). */
export function eraseAll() {
  Object.keys(localStorage).filter(k => k.startsWith('rs:') || k.startsWith('osrm:')).forEach(k => localStorage.removeItem(k))
}

export interface Vehicle { model: string; fuel: 'Diesel S10' | 'Gasolina' | 'Etanol' | 'Flex'; tank: number; kmPerL: number; price: number }
export interface Fill { id: string; place: string; day: string; liters: number; total: number; odometer?: number }
/** `departs`: hora de partida escolhida para cada dia do plano; sem ela vale a recomendada. */
export interface Settings { date: string; speed: number; stops: number; departs?: Record<number, number> }
export interface Data { vehicle: Vehicle; fills: Fill[]; checks: string[]; lodging?: Record<string, string> }
export const DEFAULT_DATA: Data = { vehicle: { model: '', fuel: 'Diesel S10', tank: 80, kmPerL: 9, price: 0 }, fills: [], checks: [] }

type Obj = Record<string, unknown>
const isObj = (x: unknown): x is Obj => typeof x === 'object' && x !== null && !Array.isArray(x)
const num = (n: unknown, max = 1e7): n is number => typeof n === 'number' && Number.isFinite(n) && n >= 0 && n <= max
const str = (x: unknown, max = 200): x is string => typeof x === 'string' && x.length <= max
const FUELS = ['Diesel S10', 'Gasolina', 'Etanol', 'Flex']
function need(ok: boolean, what: string): asserts ok { if (!ok) throw new Error(`${what} inválido`) }

export const oneOf = <T,>(...options: T[]) => (x: unknown): T => { need(options.includes(x as T), 'Valor'); return x as T }

export function readSettings(x: unknown): Settings {
  need(isObj(x) && str(x.date) && /^\d{4}-\d{2}-\d{2}$/.test(x.date) && !Number.isNaN(Date.parse(x.date)) && num(x.speed, 120) && x.speed >= 40 && num(x.stops, 8), 'Ajuste')
  const departs: Record<number, number> = {}
  if (isObj(x.departs)) for (const [k, v] of Object.entries(x.departs)) if (/^[1-4]$/.test(k) && num(v, 23.99)) departs[+k] = v
  return { date: x.date as string, speed: x.speed as number, stops: x.stops as number, departs }
}
export function readProgress(x: unknown): Record<string, number> {
  need(isObj(x) && Object.values(x).every(v => num(v, 100)), 'Progresso')
  return x as Record<string, number>
}
/** Lê dados do app ou de um backup. Copia só os campos conhecidos; qualquer outro é descartado. */
export function readData(x: unknown): Data {
  need(isObj(x), 'Backup')
  const v = x.vehicle
  need(isObj(v) && str(v.model) && num(v.tank) && num(v.kmPerL) && num(v.price) && FUELS.includes(v.fuel as string), 'Veículo')
  need(Array.isArray(x.fills) && x.fills.length <= 1000 && x.fills.every(f => isObj(f) && str(f.id) && str(f.place) && str(f.day) && num(f.liters) && f.liters > 0 && num(f.total) && (f.odometer === undefined || num(f.odometer))), 'Abastecimento')
  need(Array.isArray(x.checks) && x.checks.length <= 200 && x.checks.every(c => str(c)), 'Checklist')
  const lodging = x.lodging ?? {}
  need(isObj(lodging) && Object.keys(lodging).length <= 50 && Object.values(lodging).every(l => str(l)), 'Pernoite')
  return {
    vehicle: { model: v.model, fuel: v.fuel, tank: v.tank, kmPerL: v.kmPerL, price: v.price } as Vehicle,
    fills: (x.fills as Fill[]).map(({ id, place, day, liters, total, odometer }) => ({ id, place, day, liters, total, odometer })),
    checks: x.checks as string[], lodging: { ...lodging } as Record<string, string>,
  }
}
export function parseBackup(text: string): Data {
  need(text.length <= 1_000_000, 'Tamanho do backup')
  return readData(JSON.parse(text))
}

/** Consumo real: km entre o primeiro e o último hodômetro / litros colocados depois do primeiro. */
export function realConsumption(fills: Fill[]): number | null {
  const withOdo = fills.filter(f => f.odometer !== undefined).sort((a, b) => a.odometer! - b.odometer!)
  if (withOdo.length < 2) return null
  const first = withOdo[0].odometer!, last = withOdo[withOdo.length - 1].odometer!
  // inclui abastecimentos sem hodômetro registrados entre os dois extremos (pela ordem de lançamento)
  const i = fills.indexOf(withOdo[0]), j = fills.indexOf(withOdo[withOdo.length - 1])
  if (i > j) return null
  const liters = fills.slice(i + 1, j + 1).reduce((s, f) => s + f.liters, 0)
  return liters > 0 && last > first ? (last - first) / liters : null
}
