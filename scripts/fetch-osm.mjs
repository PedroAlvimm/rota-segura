// Busca no OpenStreetMap hospedagens e lugares para comer ao longo da rota de todos os planos
// e grava src/data/osmPlaces.json. Rodar com: node scripts/fetch-osm.mjs
import { createServer } from 'vite'
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs'
import { createHash } from 'node:crypto'

const OVERPASS = ['https://maps.mail.ru/osm/tools/overpass/api/interpreter', 'https://overpass.private.coffee/api/interpreter', 'https://overpass-api.de/api/interpreter']
// cada consulta que dá certo fica guardada: se o servidor cair, rodar de novo continua de onde parou
const CACHE = new URL('./.cache/', import.meta.url)
mkdirSync(CACHE, { recursive: true })
const FOOD_M = 600      // restaurantes/lanchonetes: até 600 m da estrada
const LODGE_M = 2500    // hospedagens: até 2,5 km da estrada
const STOP_M = 4000     // e até 4 km de cada parada do roteiro
const FUEL_M = 300      // postos: só os da beira da estrada
const sleep = ms => new Promise(r => setTimeout(r, ms))

// cache próprio: não mexe nas dependências do servidor de desenvolvimento que pode estar rodando
const vite = await createServer({ server: { middlewareMode: true, hmr: false }, appType: 'custom', logLevel: 'error', cacheDir: 'node_modules/.vite-script', optimizeDeps: { noDiscovery: true, include: [] } })
const { PLANS } = await vite.ssrLoadModule('/src/data/routeData.ts')
await vite.close()

// distância aproximada em metros (equiretangular, suficiente para alguns km)
function dist([a, b], [c, d]) {
  const x = (d - b) * Math.cos(((a + c) / 2) * Math.PI / 180), y = c - a
  return Math.sqrt(x * x + y * y) * 111320
}
function segDist(p, a, b) {
  const k = Math.cos(p[0] * Math.PI / 180)
  const ax = a[1] * k, ay = a[0], bx = b[1] * k, by = b[0], px = p[1] * k, py = p[0]
  const dx = bx - ax, dy = by - ay, L = dx * dx + dy * dy
  const t = L ? Math.max(0, Math.min(1, ((px - ax) * dx + (py - ay) * dy) / L)) : 0
  return Math.hypot(px - (ax + t * dx), py - (ay + t * dy)) * 111320
}
const lineDist = (p, line) => { let m = Infinity; for (let i = 1; i < line.length; i++) m = Math.min(m, segDist(p, line[i - 1], line[i])); return m }
function thin(line, step) { const out = [line[0]]; for (const p of line) if (dist(out[out.length - 1], p) >= step) out.push(p); out.push(line[line.length - 1]); return out }

async function osrm(day) {
  const coords = day.waypoints.map(p => `${p.coords[1]},${p.coords[0]}`).join(';')
  for (let i = 0; i < 4; i++) {
    try {
      const r = await fetch(`https://router.project-osrm.org/route/v1/driving/${coords}?overview=full&geometries=geojson&continue_straight=true`)
      const j = await r.json()
      if (j.code === 'Ok') return j.routes[0].geometry.coordinates.map(([lng, lat]) => [lat, lng])
    } catch { /* tenta de novo */ }
    await sleep(2000 * (i + 1))
  }
  console.warn('OSRM falhou, usando linha reta:', day.title)
  return day.waypoints.map(p => p.coords)
}

async function overpass(q) {
  const file = new URL(createHash('sha1').update(q).digest('hex') + '.json', CACHE)
  if (existsSync(file)) return JSON.parse(readFileSync(file, 'utf8'))
  for (let i = 0; i < 6; i++) {
    const ep = OVERPASS[i % OVERPASS.length]
    try {
      const r = await fetch(ep, { method: 'POST', body: 'data=' + encodeURIComponent(q), headers: { 'User-Agent': 'rota-segura-builder', 'Content-Type': 'application/x-www-form-urlencoded' } })
      const t = await r.text()
      if (r.ok && t.startsWith('{')) { const els = JSON.parse(t).elements; writeFileSync(file, JSON.stringify(els)); return els }
      console.warn(`  overpass ${r.status} em ${ep}, tentando de novo`)
    } catch (e) { console.warn('  overpass erro', e.message) }
    await sleep(Math.min(30000, 3000 * (i + 1)))
  }
  failed++
  console.warn('  desisti deste pedaço por agora; rode o script de novo para completar')
  return []
}
let failed = 0

// 1. traçados de todos os dias de todos os planos
const lines = [] // { plan, day, line }
const seen = new Map()
for (const [plan, { days }] of Object.entries(PLANS)) {
  for (const d of days) {
    const key = d.waypoints.map(p => p.coords.join(',')).join(';')
    if (!seen.has(key)) { seen.set(key, await osrm(d)); await sleep(1100) }
    lines.push({ plan, day: d.day, line: seen.get(key), stops: d.waypoints.map(p => p.coords) })
    console.log(`rota ${plan} dia ${d.day}: ${seen.get(key).length} pontos`)
  }
}

// 2. consulta o Overpass em pedaços do traçado (sem repetir trechos iguais)
const elements = new Map()
const uniqueLines = [...seen.values()].map(l => thin(l, 1500))
const stops = [...new Map(lines.flatMap(l => l.stops).map(c => [c.join(','), c])).values()]
const CHUNK = 40 // pedaços pequenos (~60 km): os servidores públicos derrubam consultas pesadas
const chunks = uniqueLines.flatMap(l => { const out = []; for (let i = 0; i < l.length - 1; i += CHUNK) out.push(l.slice(i, i + CHUNK + 1)); return out })
for (const [i, c] of chunks.entries()) {
  const poly = c.map(([a, b]) => `${a.toFixed(5)},${b.toFixed(5)}`).join(',')
  const q = `[out:json][timeout:180];(
    nwr(around:${LODGE_M},${poly})[tourism~"^(hotel|guest_house|motel|hostel)$"][name];
    nwr(around:${FOOD_M},${poly})[amenity~"^(restaurant|fast_food|cafe)$"][name];
  );out center tags;`
  const els = await overpass(q)
  els.forEach(e => elements.set(`${e.type}/${e.id}`, e))
  // postos em consulta separada: as consultas antigas (já em cache) continuam valendo
  const fuel = await overpass(`[out:json][timeout:180];nwr(around:${FUEL_M},${poly})[amenity=fuel];out center tags;`)
  fuel.forEach(e => elements.set(`${e.type}/${e.id}`, e))
  console.log(`trecho ${i + 1}/${chunks.length}: +${els.length} +${fuel.length} postos (total ${elements.size})`)
  await sleep(1500)
}
for (let i = 0; i < stops.length; i += 25) {
  const q = `[out:json][timeout:180];(${stops.slice(i, i + 25).map(([a, b]) => `nwr(around:${STOP_M},${a},${b})[tourism~"^(hotel|guest_house|motel|hostel)$"][name];`).join('')});out center tags;`
  const els = await overpass(q)
  els.forEach(e => elements.set(`${e.type}/${e.id}`, e))
  console.log(`paradas ${i + 1}-${Math.min(i + 25, stops.length)}: +${els.length} (total ${elements.size})`)
  await sleep(1500)
}

// 3. monta a lista e marca em quais dias de cada plano cada lugar fica
const KIND = { hotel: 'Hotel', guest_house: 'Pousada', motel: 'Motel', hostel: 'Hostel', restaurant: 'Restaurante', fast_food: 'Lanchonete', cafe: 'Café / padaria', fuel: 'Posto' }
const places = []
for (const e of elements.values()) {
  const t = e.tags ?? {}
  const coords = [+(e.lat ?? e.center?.lat).toFixed(6), +(e.lon ?? e.center?.lon).toFixed(6)]
  const fuelSt = t.amenity === 'fuel'
  const name = t.name || (fuelSt && t.brand ? `Posto ${t.brand}` : '')
  if (!name || Number.isNaN(coords[0])) continue
  const lodging = !!t.tourism
  const plans = {}
  for (const l of lines) {
    const near = lineDist(coords, l.line) <= (lodging ? LODGE_M : fuelSt ? FUEL_M : FOOD_M) + 150 || (lodging && l.stops.some(s => dist(s, coords) <= STOP_M + 150))
    if (near) (plans[l.plan] ??= []).includes(l.day) || plans[l.plan].push(l.day)
  }
  if (!Object.keys(plans).length) continue
  const place = [t['addr:city'], t['addr:street']].filter(Boolean).join(' · ')
  places.push({
    id: `osm-${e.type[0]}${e.id}`, name, kind: KIND[t.tourism ?? t.amenity], cat: lodging ? 'pernoite' : fuelSt ? 'abastecimento' : 'alimentacao', coords,
    ...(fuelSt && t.brand && t.brand !== t.name ? { brand: t.brand } : {}),
    ...(t.phone || t['contact:phone'] ? { phone: t.phone || t['contact:phone'] } : {}),
    ...(t.opening_hours ? { hours: t.opening_hours } : {}),
    ...(t.cuisine ? { cuisine: t.cuisine.replace(/;/g, ', ').replace(/_/g, ' ') } : {}),
    ...(place ? { place } : {}),
    plans,
  })
}
places.sort((a, b) => a.id.localeCompare(b.id))
if (failed) { console.log(`FALTAM ${failed} consultas: rode de novo (o que já veio está em cache).`); process.exitCode = 2 }
writeFileSync(new URL('../src/data/osmPlaces.json', import.meta.url), JSON.stringify({ date: new Date().toISOString().slice(0, 10), places }) + '\n')
console.log(`\n${places.filter(p => p.cat === 'pernoite').length} hospedagens, ${places.filter(p => p.cat === 'alimentacao').length} lugares para comer, ${places.filter(p => p.cat === 'abastecimento').length} postos`)
