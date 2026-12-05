import { useEffect, useState } from 'react'
export function useStored<T>(key: string, initial: T) {
  const [value, setValue] = useState<T>(() => {
    try { const raw = localStorage.getItem(key); return raw ? (JSON.parse(raw) as T) : initial } catch { return initial }
  })
  useEffect(() => { try { localStorage.setItem(key, JSON.stringify(value)) } catch { /* sem espaço ou bloqueado */ } }, [key, value])
  return [value, setValue] as const
}
export interface Vehicle { model: string; fuel: 'Diesel S10' | 'Gasolina' | 'Etanol' | 'Flex'; tank: number; kmPerL: number; price: number }
export interface Fill { id: string; place: string; day: string; liters: number; total: number; odometer?: number }
export interface Settings { date: string; speed: number; stops: number }
export interface Data { vehicle: Vehicle; fills: Fill[]; checks: string[]; lodging?: Record<string, string> }
export const DEFAULT_DATA: Data = { vehicle: { model: '', fuel: 'Diesel S10', tank: 80, kmPerL: 9, price: 0 }, fills: [], checks: [] }

export function parseBackup(text: string): Data {
  const d = JSON.parse(text) as Partial<Data>
  const num = (n: unknown) => typeof n === 'number' && Number.isFinite(n) && n >= 0
  const v = d?.vehicle
  if (!v || typeof v.model !== 'string' || !num(v.tank) || !num(v.kmPerL) || !num(v.price) || !['Diesel S10', 'Gasolina', 'Etanol', 'Flex'].includes(v.fuel)) throw new Error('Veículo inválido')
  if (!Array.isArray(d.fills) || !d.fills.every(f => f && typeof f.id === 'string' && typeof f.place === 'string' && typeof f.day === 'string' && num(f.liters) && f.liters > 0 && num(f.total) && (f.odometer === undefined || num(f.odometer)))) throw new Error('Abastecimentos inválidos')
  if (!Array.isArray(d.checks) || !d.checks.every(c => typeof c === 'string')) throw new Error('Checklist inválido')
  const lodging = d.lodging ?? {}
  if (typeof lodging !== 'object' || !Object.values(lodging).every(x => typeof x === 'string')) throw new Error('Pernoites inválidos')
  return { vehicle: v, fills: d.fills, checks: d.checks, lodging }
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
