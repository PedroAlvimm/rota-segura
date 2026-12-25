import { Fragment, useEffect, useRef, useState } from 'react'
import { Circle, CircleMarker, MapContainer, TileLayer, Polyline, Marker, Popup, Tooltip, ZoomControl, useMap } from 'react-leaflet'
import L from 'leaflet'
import marker2x from 'leaflet/dist/images/marker-icon-2x.png'
import marker1x from 'leaflet/dist/images/marker-icon.png'
import shadow from 'leaflet/dist/images/marker-shadow.png'
import { ExternalLink } from 'lucide-react'
import { CATEGORIES, ROUTE_COLORS, type Category, type Day, type Poi, type Waypoint, type LatLng } from '../data/routeData'
import type { RoadRoute } from '../lib/osrm'
import type { Fix } from '../lib/trip'

// ícone padrão do Leaflet: caminhos resolvidos pelo bundler (não quebra em produção)
delete (L.Icon.Default.prototype as unknown as { _getIconUrl?: unknown })._getIconUrl
L.Icon.Default.mergeOptions({ iconRetinaUrl: marker2x, iconUrl: marker1x, shadowUrl: shadow })

const TILES = {
  // CARTO passou a exigir chave de API; OpenStreetMap é aberto (no modo escuro as cores são invertidas por CSS)
  Mapa: { url: 'https://tile.openstreetmap.org/{z}/{x}/{y}.png', attr: '© OpenStreetMap', invertInDark: true },
  Satélite: { url: 'https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/{z}/{y}/{x}', attr: 'Imagens © Esri', invertInDark: false },
}
const pin = (color: string, letter: string, size = 28, next = false) => L.divIcon({
  className: '', iconSize: [size, size], iconAnchor: [size / 2, size / 2],
  html: `<div class="pin${next ? ' next' : ''}" style="width:${size}px;height:${size}px;background:${color}">${letter}</div>`,
})
const mapsUrl = (c: LatLng) => `https://www.google.com/maps/dir/?api=1&destination=${c[0]},${c[1]}&travelmode=driving`
const MapsButton = ({ coords }: { coords: LatLng }) => (
  <a className="gmaps mt-2 flex min-h-10 items-center justify-center gap-2 rounded-full bg-accent px-4 font-medium" href={mapsUrl(coords)} target="_blank" rel="noreferrer">
    <ExternalLink size={15} /> Como chegar
  </a>
)

/** padBottom: espaço que o cartão do dia ocupa embaixo do mapa, para a rota não ficar escondida atrás dele. */
export interface Focus { points: LatLng[]; poiId?: string; nonce: number; padBottom?: number }
function Controller({ focus, paused }: { focus: Focus; paused: boolean }) {
  const map = useMap()
  const pending = useRef<() => void>(undefined) // enquadramento pedido com o mapa escondido (outra aba no celular)
  useEffect(() => {
    const ro = new ResizeObserver(() => { map.invalidateSize(); if (map.getSize().x) { pending.current?.(); pending.current = undefined } }); ro.observe(map.getContainer()); return () => ro.disconnect()
  }, [map])
  useEffect(() => {
    if (paused) return // o mapa está seguindo o GPS
    const fit = () => {
    map.invalidateSize()
    if (!focus.poiId) map.closePopup()
    // zoom suave até o destino; o topo tem a barra e os chips, embaixo pode ter o cartão do dia
    // no computador o cartão fica no canto inferior esquerdo: reserva a esquerda em vez de embaixo
    const { x, y, short, wide, pad } = freeArea(map, focus.padBottom ?? 0)
    const side = { paddingTopLeft: L.point(short ? 350 : 430, short ? 120 : 140), paddingBottomRight: L.point(short ? 30 : 70, 30) }
    const above = { paddingTopLeft: L.point(40, 140), paddingBottomRight: L.point(70, pad + 30) }
    // o cartão do dia é alto no computador (abastecer, almoço e pernoite): lá a rota fica sempre ao lado dele
    const opts = { ...(wide && pad ? side : above), duration: 0.9 }
    if (focus.points.length === 1) {
      const z = Math.max(map.getZoom(), 14)
      // onde o ponto deve cair na tela: fora do cartão e, se vai abrir o balão (~210px acima dele), abaixo dos chips
      const px = !wide || !pad ? x / 2 : short ? x - 170 : (430 + x) / 2
      const bottom = wide ? 0 : pad
      const py = focus.poiId ? Math.min(y - bottom - 40, Math.max(y / 2, 350)) : (120 + y - bottom) / 2
      const target = map.unproject(map.project(focus.points[0], z).subtract([px - x / 2, py - y / 2]), z)
      map.flyTo(target, z, { duration: 0.9 })
    } else if (focus.points.length) map.flyToBounds(L.latLngBounds(focus.points), { ...opts, maxZoom: 12 })
    }
    if (map.getContainer().clientWidth) { pending.current = undefined; fit() } else pending.current = fit
  }, [focus, map]) // eslint-disable-line react-hooks/exhaustive-deps -- soltar o GPS não deve mover o mapa
  return null
}
function PoiMarker({ p, openId, nonce }: { p: Poi; openId?: string; nonce: number }) {
  const [ref, setRef] = useState<L.Layer | null>(null)
  useEffect(() => { if (ref && openId === p.id) ref.openPopup() }, [ref, openId, nonce, p.id])
  const c = CATEGORIES[p.category]
  const popup = (
      <Popup autoPan autoPanPaddingTopLeft={[12, 120]} autoPanPaddingBottomRight={[12, 12]}>
        <strong className="text-base">{p.name}</strong>
        <p className="text-ink-2">{c.label} · {p.place}</p>
        {p.badge && <span className="inline-block rounded-full px-2 py-0.5 text-xs font-medium text-white" style={{ background: c.color }}>{p.badge}</span>}
        <p>{p.description}</p>
        {p.phone && <p><a href={`tel:${p.phone.replace(/[^+\d]/g, '')}`}>{p.phone}</a></p>}
        {p.approx && <p className="text-xs text-warn">Posição aproximada: siga as placas.</p>}
        {p.hours && <p className="text-xs text-muted">Horário (OSM): {p.hours}</p>}
        <MapsButton coords={p.coords} />
      </Popup>
  )
  // lugares do OpenStreetMap são muitos: pontinhos desenhados em canvas, mais leves que pinos
  if (p.osm) return <CircleMarker ref={setRef} center={p.coords} radius={selectedRadius(openId === p.id)} pathOptions={{ color: '#ffffff', weight: 1.5, fillColor: c.color, fillOpacity: 0.95 }}>{popup}</CircleMarker>
  return <Marker ref={setRef} position={p.coords} icon={pin(c.color, c.letter, 24)} title={p.name} zIndexOffset={p.category === 'perigo' ? 500 : 100}>{popup}</Marker>
}
const selectedRadius = (sel: boolean) => sel ? 9 : 5

/** Pontos de destaque do dia escolhido: pernoite e opções de almoço, sempre visíveis e com rótulo. */
export interface Highlight { poi: Poi; kind: 'pernoite' | 'almoco' | 'posto'; n?: number; label: string }
const HL = { pernoite: { color: '#a142f4', letter: '🛏', name: 'Pernoite' }, almoco: { color: '#e8710a', letter: '', name: 'Almoço' }, posto: { color: '#1e8e3e', letter: '', name: 'Abastecer' } }
function HighlightMarker({ h, openId, nonce }: { h: Highlight; openId?: string; nonce: number }) {
  const [ref, setRef] = useState<L.Marker | null>(null)
  useEffect(() => { if (ref && openId === h.poi.id) ref.openPopup() }, [ref, openId, nonce, h.poi.id])
  const st = HL[h.kind], p = h.poi
  return (
    <Marker ref={setRef} position={p.coords} icon={pin(st.color, h.n ? String(h.n) : st.letter, h.n === 1 ? 32 : 26)} zIndexOffset={h.n === 1 ? 2100 : 2000} title={p.name}>
      {/* só a 1ª opção de cada tipo tem rótulo fixo; as outras mostram ao passar o mouse, para não poluir o mapa */}
      <Tooltip permanent={h.n === 1} direction="right" offset={[16, 0]} className="map-label">{h.label}</Tooltip>
      <Popup autoPan autoPanPaddingTopLeft={[12, 120]} autoPanPaddingBottomRight={[12, 12]}>
        <strong className="text-base">{p.name}</strong>
        <p className="text-ink-2">{st.name} · opção {h.n} · {p.place}</p>
        <p>{p.description}</p>
        {p.phone && <p><a href={`tel:${p.phone.replace(/[^+\d]/g, '')}`}>{p.phone}</a></p>}
        {p.hours && <p className="text-xs text-muted">Horário (OSM): {p.hours}</p>}
        <MapsButton coords={p.coords} />
      </Popup>
    </Marker>
  )
}
const endIcon = (color: string, start: boolean) => L.divIcon({ className: '', iconSize: [16, 16], iconAnchor: [8, 8],
  html: `<div style="width:16px;height:16px;border-radius:50%;background:${start ? '#fff' : color};border:4px solid ${start ? color : '#fff'};box-shadow:0 1px 4px rgb(0 0 0/.4)"></div>` })

/** Espaço que o cartão deixa livre. Mesmos limites de App.tsx: ao lado com 768px de mapa (@3xl) ou no celular deitado (short); senão embaixo, com até 45% da altura. */
function freeArea(map: L.Map, padBottom: number) {
  const { x, y } = map.getSize(), short = window.innerHeight <= 500 && window.innerWidth > window.innerHeight
  const wide = x >= 768 || short, pad = wide ? padBottom : Math.min(padBottom, y * 0.45 + 12)
  return { x, y, short, wide, pad }
}
const meIcon = (heading: number | null) => L.divIcon({ className: '', iconSize: [22, 22], iconAnchor: [11, 11],
  html: `<div class="me">${heading === null ? '' : `<i style="transform:rotate(${Math.round(heading)}deg)"></i>`}</div>` })
/** Posição do aparelho; com `follow`, o mapa anda junto até a pessoa arrastar. */
function Me({ fix, follow, pad, nonce, onDrag }: { fix: Fix; nonce: number; follow: boolean; pad: number; onDrag: () => void }) {
  const map = useMap()
  const drag = useRef(onDrag); drag.current = onDrag
  useEffect(() => { const f = () => drag.current(); map.on('dragstart', f); return () => { map.off('dragstart', f) } }, [map])
  useEffect(() => {
    if (!follow) return
    const center = () => {
    if (!map.getContainer().clientWidth) return
    const { x, y, short, wide, pad: p } = freeArea(map, pad), z = Math.max(map.getZoom(), 12)
    const px = wide ? ((short ? 350 : 430) + x) / 2 : x / 2, py = (120 + y - (wide ? 0 : p)) / 2
    map.closePopup()
    map.setView(map.unproject(map.project(fix.coords, z).subtract([px - x / 2, py - y / 2]), z), z)
    }
    center()
    map.on('resize', center) // girou o aparelho ou abriu o painel
    return () => { map.off('resize', center) }
  }, [map, fix, follow, pad, nonce])
  return <>
    {fix.accuracy > 30 && <Circle center={fix.coords} radius={fix.accuracy} interactive={false} pathOptions={{ color: '#1a73e8', weight: 1, opacity: 0.4, fillOpacity: 0.12 }} />}
    <Marker position={fix.coords} icon={meIcon(fix.speed && fix.speed > 1 ? fix.heading : null)} interactive={false} zIndexOffset={5000} />
  </>
}

interface Props { me?: Fix; follow: boolean; followPad: number; onDrag: () => void; days: Day[]; selected: number; highlights: Highlight[]; pois: Poi[]; layers: Set<Category>; routes: Partial<Record<number, RoadRoute>>; focus: Focus; next?: Waypoint; tile: keyof typeof TILES; dark: boolean }
export const TILE_NAMES = Object.keys(TILES) as (keyof typeof TILES)[]
export type TileName = keyof typeof TILES

export default function MapView({ me, follow, followPad, onDrag, days, selected, highlights, pois, layers, routes, focus, next, tile, dark }: Props) {
  const hlIds = new Set(highlights.map(h => h.poi.id))
  // o dia escolhido é desenhado por último (por cima); os outros ficam cinza e finos
  const ordered = [...days].sort((a, b) => Number(a.day === selected) - Number(b.day === selected))
  return (
    <MapContainer center={[-11.5, -41.5]} zoom={6} className="h-full w-full" zoomControl={false} preferCanvas zoomSnap={0.25} zoomDelta={0.5}>
      <TileLayer key={tile + dark} url={TILES[tile].url} attribution={TILES[tile].attr} maxZoom={19} className={dark && TILES[tile].invertInDark ? 'dark-tiles' : ''} />
      <Controller focus={focus} paused={follow && !!me} />
      <ZoomControl position="bottomright" zoomInTitle="Aproximar" zoomOutTitle="Afastar" />
      {ordered.map(d => {
        const road = routes[d.day]
        const line = road?.line ?? d.waypoints.map(p => p.coords)
        const muted = selected !== 0 && d.day !== selected
        const first = d.waypoints[0], last = d.waypoints[d.waypoints.length - 1]
        return (
          <Fragment key={d.day + (muted ? 'm' : '')}>
            {muted
              ? <Polyline positions={line} pathOptions={{ color: dark ? '#80868b' : '#9aa0a6', weight: 3, opacity: 0.7, dashArray: '2 6' }} />
              : <>
                <Polyline positions={line} pathOptions={{ color: dark ? '#000000' : '#ffffff', weight: selected ? 10 : 8, opacity: dark ? 0.5 : 0.9 }} />
                <Polyline key={road ? 'road' : 'straight'} positions={line} pathOptions={{ color: ROUTE_COLORS[d.day], weight: selected ? 6 : 4, dashArray: road ? undefined : '4 10' }} />
              </>}
            {!muted && selected !== 0 && <>
              <Marker position={first.coords} icon={endIcon(ROUTE_COLORS[d.day], true)} zIndexOffset={1500}><Tooltip permanent direction="bottom" offset={[0, 10]} className="map-label">Saída · {first.name}</Tooltip></Marker>
              <Marker position={last.coords} icon={endIcon(ROUTE_COLORS[d.day], false)} zIndexOffset={1500}><Tooltip permanent direction="top" offset={[0, -10]} className="map-label">Chegada · {last.name}</Tooltip></Marker>
            </>}
            {!muted && d.waypoints.some(p => p.name === 'Trevo do Ibó') && layers.has('perigo') && (() => {
              const seg = d.waypoints.filter(p => ['Orocó', 'Cabrobó', 'Trevo do Ibó', 'Salgueiro'].includes(p.name)).map(p => p.coords)
              return <Polyline positions={seg} pathOptions={{ color: '#f87171', weight: 14, opacity: 0.35 }} />
            })()}
          </Fragment>
        )
      })}
      {pois.filter(p => layers.has(p.category) && !hlIds.has(p.id)).map(p => <PoiMarker key={p.id} p={p} openId={focus.poiId} nonce={focus.nonce} />)}
      {highlights.map(h => <HighlightMarker key={h.poi.id} h={h} openId={focus.poiId} nonce={focus.nonce} />)}
      {me && <Me fix={me} follow={follow} pad={followPad} nonce={focus.nonce} onDrag={onDrag} />}
      {next && (
        <Marker position={next.coords} icon={pin('#1a73e8', '➜', 34, true)} title={`Próxima parada: ${next.name}`} zIndexOffset={1000}>
          <Popup><strong>Próxima parada: {next.name}</strong><p>{next.hint}</p><MapsButton coords={next.coords} /></Popup>
        </Marker>
      )}
    </MapContainer>
  )
}
