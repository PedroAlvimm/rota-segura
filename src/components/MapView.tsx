import { Fragment, useEffect, useState } from 'react'
import { CircleMarker, MapContainer, TileLayer, Polyline, Marker, Popup, Tooltip, ZoomControl, useMap } from 'react-leaflet'
import L from 'leaflet'
import marker2x from 'leaflet/dist/images/marker-icon-2x.png'
import marker1x from 'leaflet/dist/images/marker-icon.png'
import shadow from 'leaflet/dist/images/marker-shadow.png'
import { ExternalLink } from 'lucide-react'
import { CATEGORIES, ROUTE_COLORS, type Category, type Day, type Poi, type Waypoint, type LatLng } from '../data/routeData'
import type { RoadRoute } from '../lib/osrm'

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
function Controller({ focus }: { focus: Focus }) {
  const map = useMap()
  useEffect(() => {
    const ro = new ResizeObserver(() => map.invalidateSize()); ro.observe(map.getContainer()); return () => ro.disconnect()
  }, [map])
  useEffect(() => {
    map.invalidateSize()
    // zoom suave até o destino; o topo tem a barra e os chips, embaixo pode ter o cartão do dia
    // no computador o cartão fica no canto inferior esquerdo: reserva a esquerda em vez de embaixo
    const wide = map.getSize().x >= 700, pad = focus.padBottom ?? 0
    const side = { paddingTopLeft: L.point(430, 140), paddingBottomRight: L.point(70, 30) }
    const above = { paddingTopLeft: L.point(40, 140), paddingBottomRight: L.point(70, pad + 30) }
    // o cartão do dia é alto no computador (abastecer, almoço e pernoite): lá a rota fica sempre ao lado dele
    const opts = { ...(wide && pad ? side : above), duration: 0.9 }
    if (focus.points.length === 1) {
      const z = Math.max(map.getZoom(), 14)
      // centraliza um pouco acima do meio quando há cartão embaixo
      const target = map.unproject(map.project(focus.points[0], z).add(wide ? [-pad * 0.7, 0] : [0, pad / 2]), z) // desloca para o ponto não ficar sob o cartão
      map.flyTo(target, z, { duration: 0.9 })
    } else if (focus.points.length) map.flyToBounds(L.latLngBounds(focus.points), { ...opts, maxZoom: 12 })
  }, [focus, map])
  return null
}
function PoiMarker({ p, openId, nonce }: { p: Poi; openId?: string; nonce: number }) {
  const [ref, setRef] = useState<L.Layer | null>(null)
  useEffect(() => { if (ref && openId === p.id) ref.openPopup() }, [ref, openId, nonce, p.id])
  const c = CATEGORIES[p.category]
  const popup = (
      <Popup autoPan>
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
      <Popup autoPan>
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

interface Props { days: Day[]; selected: number; highlights: Highlight[]; pois: Poi[]; layers: Set<Category>; routes: Partial<Record<number, RoadRoute>>; focus: Focus; next?: Waypoint; tile: keyof typeof TILES; dark: boolean }
export const TILE_NAMES = Object.keys(TILES) as (keyof typeof TILES)[]
export type TileName = keyof typeof TILES

export default function MapView({ days, selected, highlights, pois, layers, routes, focus, next, tile, dark }: Props) {
  const hlIds = new Set(highlights.map(h => h.poi.id))
  // o dia escolhido é desenhado por último (por cima); os outros ficam cinza e finos
  const ordered = [...days].sort((a, b) => Number(a.day === selected) - Number(b.day === selected))
  return (
    <MapContainer center={[-11.5, -41.5]} zoom={6} className="h-full w-full" zoomControl={false} preferCanvas zoomSnap={0.25} zoomDelta={0.5}>
      <TileLayer key={tile + dark} url={TILES[tile].url} attribution={TILES[tile].attr} maxZoom={19} className={dark && TILES[tile].invertInDark ? 'dark-tiles' : ''} />
      <Controller focus={focus} />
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
      {next && (
        <Marker position={next.coords} icon={pin('#1a73e8', '➜', 34, true)} title={`Próxima parada: ${next.name}`} zIndexOffset={1000}>
          <Popup><strong>Próxima parada: {next.name}</strong><p>{next.hint}</p><MapsButton coords={next.coords} /></Popup>
        </Marker>
      )}
    </MapContainer>
  )
}
