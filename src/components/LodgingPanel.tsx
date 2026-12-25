import { Check, ExternalLink, MapPin, Phone, Star } from 'lucide-react'
import { CITIES, RATINGS_DATE, byCity, lodgeUrl, type CityKey, type Lodge } from '../data/lodging'
import { OSM_DATE, type Day, type DayNum, type Poi } from '../data/routeData'

interface Props { days: Day[]; pois: Poi[]; backups: Partial<Record<CityKey, DayNum>>; chosen: Record<string, string>; choose: (city: CityKey, id: string) => void; onFocus: (id: string) => void }
function Card({ x, best, picked, onPick, onFocus }: { x: Lodge; best: boolean; picked: boolean; onPick: () => void; onFocus: () => void }) {
  return (
    <article className={`rounded-xl border bg-surface p-3 ${picked ? 'border-night' : 'border-line'}`}>
      <div className="flex items-start justify-between gap-2"><h4 className="font-bold">{x.name}</h4>{best && <span className="shrink-0 rounded-full bg-night px-2 py-0.5 text-xs font-bold text-on-accent">Melhor da cidade</span>}</div>
      <p className="flex items-center gap-1 text-sm"><Star size={15} className="fill-warn text-warn" /><b>{x.rating.toFixed(1).replace('.', ',')}</b><span className="text-muted">· {x.reviews.toLocaleString('pt-BR')} avaliações{x.reviews < 100 ? ' (poucas)' : ''}</span></p>
      {x.note && <p className="mt-1 text-sm text-ink-2">{x.note}</p>}
      <div className="mt-2 grid grid-cols-2 gap-2 text-sm">
        <button aria-pressed={picked} onClick={onPick} className={`flex min-h-11 items-center justify-center gap-1 rounded-lg font-bold ${picked ? 'bg-night text-on-accent' : 'bg-surface-2'}`}>{picked && <Check size={15} />}{picked ? 'Escolhida' : 'Escolher'}</button>
        {x.phone ? <a className="flex min-h-11 items-center justify-center gap-1 rounded-lg bg-surface-2" href={`tel:${x.phone.replace(/[^+\d]/g, '')}`}><Phone size={15} />Ligar</a> : <span className="flex items-center justify-center text-xs text-subtle">Telefone no Google</span>}
        <a className="flex min-h-11 items-center justify-center gap-1 rounded-lg border border-line" href={lodgeUrl(x)} target="_blank" rel="noreferrer"><ExternalLink size={15} />Ver avaliações</a>
        <button onClick={onFocus} className="flex min-h-11 items-center justify-center gap-1 rounded-lg border border-line"><MapPin size={15} />No mapa</button>
      </div>
      {x.phone && <p className="mt-1 text-xs text-muted">{x.phone}</p>}
    </article>
  )
}
const d2 = (a: [number, number], b: [number, number]) => (a[0] - b[0]) ** 2 + ((a[1] - b[1]) * Math.cos(a[0] * Math.PI / 180)) ** 2
/** Agrupa as hospedagens do dia pela parada do roteiro mais próxima, na ordem da viagem. */
function byStop(d: Day, list: Poi[]) {
  const groups = d.waypoints.map(w => ({ w, items: [] as { p: Poi; km: number }[] }))
  for (const p of list) {
    let best = 0
    d.waypoints.forEach((w, i) => { if (d2(w.coords, p.coords) < d2(d.waypoints[best].coords, p.coords)) best = i })
    groups[best].items.push({ p, km: Math.sqrt(d2(d.waypoints[best].coords, p.coords)) * 111 })
  }
  groups.forEach(g => g.items.sort((a, b) => a.km - b.km))
  return groups.filter(g => g.items.length)
}
function AllOnRoute({ days, pois, onFocus }: { days: Day[]; pois: Poi[]; onFocus: (id: string) => void }) {
  const osm = pois.filter(p => p.osm && p.category === 'pernoite')
  return (
    <section className="space-y-2">
      <h2 className="text-sm font-semibold text-muted">Todas no caminho ({osm.length})</h2>
      <p className="text-xs text-subtle">Do OpenStreetMap ({OSM_DATE.split('-').reverse().join('/')}), sem nota. Confira avaliações, preço e vaga antes.</p>
      {days.map(d => {
        const groups = byStop(d, osm.filter(p => p.days.includes(d.day)))
        return (
          <details key={d.day} className="group rounded-xl bg-surface">
            <summary className="flex min-h-11 cursor-pointer list-none items-center px-3 text-sm font-medium">Dia {d.day} · {d.title}<span className="ml-auto pl-2 text-xs text-subtle">{groups.reduce((n, g) => n + g.items.length, 0)}</span></summary>
            <div className="space-y-3 px-3 pb-3">
              {groups.map(g => (
                <div key={g.w.name}>
                  <p className="mb-0.5 text-xs font-semibold text-night">Perto de {g.w.name}</p>
                  <ul>{g.items.map(({ p, km }) => (
                    <li key={p.id} className="flex min-h-10 items-center gap-2 border-b border-line last:border-0">
                      <button onClick={() => onFocus(p.id)} className="min-w-0 flex-1 py-1.5 text-left">
                        <span className="block truncate text-sm">{p.name}</span>
                        <span className="block text-xs text-subtle">{p.place.split(' · ')[0]} · {km < 1 ? `${Math.round(km * 1000)} m` : `${km.toFixed(1).replace('.', ',')} km`} da parada</span>
                      </button>
                      {p.phone && <a aria-label={`Ligar para ${p.name}`} href={`tel:${p.phone.replace(/[^+\d]/g, '')}`} className="grid size-11 shrink-0 place-items-center rounded-lg bg-surface-2"><Phone size={14} /></a>}
                      <button aria-label="Ver no mapa" onClick={() => onFocus(p.id)} className="grid size-11 shrink-0 place-items-center rounded-lg bg-surface-2"><MapPin size={14} /></button>
                    </li>
                  ))}</ul>
                </div>
              ))}
              {!groups.length && <p className="text-xs text-subtle">Nenhuma hospedagem cadastrada no OpenStreetMap neste trecho.</p>}
            </div>
          </details>
        )
      })}
    </section>
  )
}

export default function LodgingPanel({ days, pois, backups, chosen, choose, onFocus }: Props) {
  const section = (city: CityKey, title: string) => (
    <section key={city} className="space-y-2">
      <h3 className="font-bold text-night">{title}</h3>
      {byCity(city).map((x, i) => <Card key={x.id} x={x} best={i === 0} picked={chosen[city] === x.id} onPick={() => choose(city, chosen[city] === x.id ? '' : x.id)} onFocus={() => onFocus(x.id)} />)}
    </section>
  )
  return (
    <div className="space-y-4">
      <p className="text-xs text-muted">Notas do Google Maps em {RATINGS_DATE}. A ordem considera nota e número de avaliações. Preço e vaga não foram verificados.</p>
      <h2 className="text-lg font-bold">Pernoites do plano</h2>
      {days.filter(d => d.night).map(d => section(d.night!, `Noite ${d.day} · ${CITIES[d.night!]}`))}
      {days.filter(d => !d.night && d.sleep).map(d => <p key={d.day} className="rounded-xl bg-surface p-3 text-sm"><b className="font-medium">Noite {d.day} · {d.sleep}.</b> Não há pousadas avaliadas aqui. Veja as do Dia {d.day} em "Todas no caminho".</p>)}
      <details><summary className="min-h-11 cursor-pointer py-2 text-lg font-bold">Plano B no caminho</summary>
        <div className="space-y-4">{(Object.keys(backups) as CityKey[]).map(c => section(c, `Dia ${backups[c]} · ${CITIES[c]}`))}</div>
      </details>
      <AllOnRoute days={days} pois={pois} onFocus={onFocus} />
    </div>
  )
}
