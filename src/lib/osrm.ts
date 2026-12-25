import { useEffect, useState } from 'react'
import type { Day, LatLng } from '../data/routeData'

export interface RoadRoute { line: LatLng[]; km: number; hours: number }
/** Confere a rota vinda do servidor ou do armazenamento antes de desenhar e calcular com ela. */
export function readRoute(x: unknown): RoadRoute {
  const r = x as RoadRoute, ok = (n: unknown, max: number) => typeof n === 'number' && Number.isFinite(n) && Math.abs(n) <= max
  if (!r || !Array.isArray(r.line) || r.line.length < 2 || r.line.length > 5000 || !r.line.every(p => Array.isArray(p) && p.length === 2 && ok(p[0], 90) && ok(p[1], 180)) || !ok(r.km, 5000) || !ok(r.hours, 200)) throw new Error('Rota inválida')
  return { line: r.line, km: r.km, hours: r.hours }
}
const memory = new Map<string, RoadRoute>()
const keyOf = (d: Day) => 'osrm:v1:' + d.waypoints.map(p => p.coords.join(',')).join(';')

function cached(key: string): RoadRoute | undefined {
  if (memory.has(key)) return memory.get(key)
  try { const raw = localStorage.getItem(key); if (raw) { const r = readRoute(JSON.parse(raw)); memory.set(key, r); return r } } catch { /* ignora */ }
}

async function fetchRoute(d: Day, signal: AbortSignal): Promise<RoadRoute> {
  const coords = d.waypoints.map(p => `${p.coords[1]},${p.coords[0]}`).join(';')
  const res = await fetch(`https://router.project-osrm.org/route/v1/driving/${coords}?overview=full&geometries=geojson&continue_straight=true`,
    { signal: AbortSignal.any([signal, AbortSignal.timeout(15000)]) })
  if (!res.ok) throw new Error(`OSRM ${res.status}`)
  const json = await res.json()
  const r = json.routes?.[0]
  if (json.code !== 'Ok' || !r) throw new Error('OSRM sem rota')
  // reduz os pontos para caber no localStorage
  const all = r.geometry.coordinates as [number, number][]
  const step = Math.max(1, Math.ceil(all.length / 2500))
  const line = all.filter((_, i) => i % step === 0 || i === all.length - 1).map(([lng, lat]) => [lat, lng] as LatLng)
  return readRoute({ line, km: r.distance / 1000, hours: r.duration / 3600 })
}

/** Busca a geometria real das rodovias. Sem rede, quem usa cai na polilinha reta. */
export function useRoadRoutes(days: Day[]) {
  const [routes, setRoutes] = useState<Partial<Record<number, RoadRoute>>>({})
  const [online, setOnline] = useState(0)
  useEffect(() => { const f = () => setOnline(n => n + 1); window.addEventListener('online', f); return () => window.removeEventListener('online', f) }, [])
  useEffect(() => {
    const ctrl = new AbortController()
    const initial: Partial<Record<number, RoadRoute>> = {}
    days.forEach(d => { const c = cached(keyOf(d)); if (c) initial[d.day] = c })
    setRoutes(initial)
    ;(async () => {
      for (const d of days) {
        if (initial[d.day]) continue
        try {
          const r = await fetchRoute(d, ctrl.signal)
          if (ctrl.signal.aborted) return
          memory.set(keyOf(d), r)
          try { localStorage.setItem(keyOf(d), JSON.stringify(r)) } catch { /* cache opcional */ }
          setRoutes(prev => ({ ...prev, [d.day]: r }))
          await new Promise(ok => setTimeout(ok, 1100)) // servidor público: no máximo ~1 req/s
        } catch { if (ctrl.signal.aborted) return }
      }
    })()
    return () => ctrl.abort()
  }, [days, online])
  return routes
}
