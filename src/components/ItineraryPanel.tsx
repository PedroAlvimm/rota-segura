import { useState } from 'react'
import { AlertTriangle, Check, ChevronDown, Crosshair, ExternalLink, MapPin, Moon, Navigation, Settings2, Sun } from 'lucide-react'
import { CITIES } from '../data/lodging'
import { hhmm } from '../lib/sun'
import { dayTiming } from '../lib/timing'
import type { Settings } from '../lib/storage'
import { CATEGORIES, POIS, ROUTE_COLORS, type Day, type DayNum, type PlanId, type Poi } from '../data/routeData'
import type { RoadRoute } from '../lib/osrm'
import type { LunchOption } from '../lib/lunch'
import InstallHint from './InstallHint'

interface Props {
  settings: Settings; setSettings: (s: Settings) => void; chosen: Record<string, string>; onLodging: () => void
  plan: PlanId; days: Day[]; routes: Partial<Record<number, RoadRoute>>
  selected: DayNum | 0; onFocusDay: (d: Day) => void; onFocusPoi: (p: Poi) => void
  progress: Record<string, number>; setProgress: (day: DayNum, i: number) => void; onNext: (d: Day) => void
  lunchFor: (d: Day) => LunchOption[]; fuelFor: (d: Day) => LunchOption[]; hotelsFor: (d: Day) => Poi[]; onFocusStop: (d: Day, p: Poi) => void
  tripDay?: DayNum; onStart: (d: DayNum) => void
}
export default function ItineraryPanel({ plan, days, routes, selected, onFocusDay, onFocusPoi, progress, setProgress, onNext, settings, setSettings, onLodging, lunchFor, fuelFor, hotelsFor, onFocusStop, tripDay, onStart }: Props) {
  const [openDay, setOpenDay] = useState<number>(selected || 0)
  return (
    <div className="space-y-4">
      <InstallHint />
      <details className="group rounded-xl ring-1 ring-line">
        <summary className="flex min-h-11 cursor-pointer list-none items-center gap-2 px-3 text-sm text-muted">
          <Settings2 size={15} />Saída {settings.date.split('-').reverse().slice(0, 2).join('/')} · {settings.speed} km/h · paradas {hhmm(settings.stops)}
          <ChevronDown size={15} className="ml-auto transition group-open:rotate-180" />
        </summary>
        <div className="grid grid-cols-2 gap-2 px-3 pb-3 text-xs text-muted">
          <label className="col-span-2">Data de saída<input type="date" value={settings.date} onChange={e => e.target.value && setSettings({ ...settings, date: e.target.value })} /></label>
          <label>Média (km/h)<select value={settings.speed} onChange={e => setSettings({ ...settings, speed: +e.target.value })}>{[60, 65, 70, 75, 80].map(v => <option key={v}>{v}</option>)}</select></label>
          <label>Paradas/dia<select value={settings.stops} onChange={e => setSettings({ ...settings, stops: +e.target.value })}>{[0.75, 1, 1.25, 1.5, 2].map(v => <option key={v} value={v}>{hhmm(v)}</option>)}</select></label>
        </div>
      </details>
      <p className="flex gap-2 rounded-xl bg-warn/10 p-3 text-xs text-warn"><AlertTriangle size={14} className="mt-px shrink-0" />Viagem em 3 dias: mais de 800 km por dia, quase sem folga de luz. Respeitem os pontos de corte.</p>

      <div className="space-y-2">
      {days.map(d => {
        const road = routes[d.day]
        const t = dayTiming(d, settings), { arrival, date, rise, set, dark } = t
        const idx = Math.min(progress[`${plan}-${d.day}`] ?? 1, d.waypoints.length)
        const next = d.waypoints[idx]
        const isOpen = openDay === d.day
        return (
          <article key={d.day} className={`overflow-hidden rounded-xl bg-surface ring-1 ${selected === d.day ? 'ring-accent/60' : 'ring-line'}`}>
            <button onClick={() => setOpenDay(isOpen ? 0 : d.day)} aria-expanded={isOpen} className="flex w-full items-center gap-3 p-3 text-left">
              <span className="grid size-9 shrink-0 place-items-center rounded-full text-sm font-bold text-on-accent" style={{ background: ROUTE_COLORS[d.day] }}>{d.day}</span>
              <span className="min-w-0 flex-1">
                <span className="block leading-tight font-semibold">{d.title}</span>
                <span className="block text-xs text-muted">{d.km} km · <b className="font-medium text-ink-2">sair ~{hhmm(t.ideal)}</b> → chega ~{hhmm(t.idealArrival)}</span>
              </span>
              {t.idealDark > 0
                ? <span title={`Saindo no horário ideal: ~${t.idealDark} min no escuro, de madrugada`} className="flex items-center gap-1 text-xs text-warn"><Moon size={14} />{t.idealDark}′</span>
                : <span title="Dentro da luz do dia" className="text-ok"><Sun size={15} /></span>}
              <ChevronDown size={16} className={`shrink-0 text-subtle transition ${isOpen ? 'rotate-180' : ''}`} />
            </button>

            {isOpen && (
              <div className="space-y-3 border-t border-line p-3 text-sm">
                <button onClick={() => onStart(d.day)} className="flex min-h-11 w-full items-center justify-center gap-2 rounded-full bg-accent font-medium text-on-accent"><Navigation size={16} />{tripDay === d.day ? 'Ver a viagem ao vivo' : `Iniciar o Dia ${d.day} com GPS`}</button>
                <p className="text-xs text-muted">
                  {date.split('-').reverse().join('/')} · sol ~{hhmm(rise)}–{hhmm(set)}
                  {road && <> · OSRM {Math.round(road.km)} km, {road.hours.toFixed(1).replace('.', ',')} h</>}
                </p>
                <div className="rounded-lg bg-accent-soft p-3">
                  <p className="text-xs font-medium text-accent">Saída ideal</p>
                  <p className="text-lg font-medium">~{hhmm(t.ideal)} <span className="text-sm font-normal text-muted">→ chegada ~{hhmm(t.idealArrival)}</span></p>
                  <p className="text-xs text-ink-2">{t.fits
                    ? `Sai com o nascer do sol e chega ${Math.round((set - t.idealArrival) * 60)} min antes de escurecer.`
                    : `${hhmm(t.drive)} de estrada não cabem nas ${hhmm(set - rise)} de sol: saindo assim, chega até o pôr do sol e os ~${t.idealDark} min no escuro ficam de madrugada, não na chegada.`}</p>
                </div>
                {dark > 0
                  ? <p role="alert" className="text-xs text-danger">Com a saída do roteiro ({d.departure}): chegada ~{hhmm(arrival)}, cerca de {dark} min no escuro{arrival > set ? `, ${Math.round((arrival - set) * 60)} deles na chegada` : ''}.</p>
                  : <p className="text-xs text-ok">Com a saída do roteiro ({d.departure}): chegada ~{hhmm(arrival)}, dentro da luz do dia.</p>}
                {d.kmNote && <p className="text-xs text-warn">{d.kmNote}</p>}

                {(d.cuts?.length || d.warnings.length) ? (
                  <ul className="space-y-1.5">
                    {d.cuts?.map(t => <li key={t} className="flex gap-2 text-night"><span className="mt-1.5 size-1.5 shrink-0 rounded-full bg-night" />Corte: {t}</li>)}
                    {d.warnings.map(t => <li key={t} className="flex gap-2 text-warn"><span className="mt-1.5 size-1.5 shrink-0 rounded-full bg-warn" />{t}</li>)}
                  </ul>
                ) : null}

                {([
                  ['Abastecer (3 opções no dia)', '#1e8e3e', fuelFor(d).map(o => ({ poi: o.poi, right: `~${hhmm(o.eta)}` }))],
                  ['Almoço (passando entre ~11h e 13h30)', '#e8710a', lunchFor(d).map(o => ({ poi: o.poi, right: `~${hhmm(o.eta)}` }))],
                  ...(d.night ? [[`Pernoite · ${CITIES[d.night]}`, '#a142f4', hotelsFor(d).map(p => ({ poi: p, right: p.badge?.split(' · ')[0] }))]] : []),
                ] as [string, string, { poi: Poi; right?: string }[]][]).map(([title, color, items]) => (
                  <div key={title}>
                    <p className="mb-1 text-xs text-subtle">{title}</p>
                    <ul>{items.map(({ poi, right }, i) => (
                      <li key={poi.id}><button onClick={() => onFocusStop(d, poi)} className="flex min-h-10 w-full items-center gap-2 rounded-lg px-1 text-left hover:bg-surface-2">
                        <span className="grid size-5 shrink-0 place-items-center rounded-full text-[10px] font-bold text-white" style={{ background: color }}>{i + 1}</span><span className="flex-1 truncate">{poi.name}</span><span className="shrink-0 text-xs text-subtle">{right}</span>
                      </button></li>
                    ))}
                    {!items.length && <li className="text-xs text-subtle">Nenhuma opção cadastrada ainda.</li>}</ul>
                  </div>
                ))}
                <div>
                  <p className="mb-1 text-xs text-subtle">Paradas</p>
                  <ul>
                    {d.stops.map(id => POIS.find(p => p.id === id)!).map(p => (
                      <li key={p.id}><button onClick={() => onFocusPoi(p)} className="flex min-h-10 w-full items-center gap-2 rounded-lg px-1 text-left hover:bg-surface-2">
                        <MapPin size={15} className="shrink-0" color={CATEGORIES[p.category].color} /><span className="flex-1 truncate">{p.name}</span><span className="shrink-0 text-xs text-subtle">{p.badge}</span>
                      </button></li>
                    ))}
                  </ul>
                </div>

                {d.night && <button onClick={onLodging} className="min-h-11 text-left text-sm font-medium text-accent">Escolher pousada e ver todas as opções →</button>}

                <details className="group">
                  <summary className="flex min-h-10 cursor-pointer list-none items-center gap-2 font-medium text-accent"><Navigation size={15} />Modo GPS trecho a trecho<ChevronDown size={15} className="ml-auto transition group-open:rotate-180" /></summary>
                  {next ? (
                    <div className="mt-1 rounded-lg bg-accent-soft p-3">
                      <p className="text-xs text-muted">Próxima parada</p><p className="text-lg font-bold">{next.name}</p><p className="text-xs text-muted">{next.hint}</p>
                      <div className="mt-2 grid grid-cols-3 gap-2 text-xs">
                        <a className="flex min-h-10 items-center justify-center gap-1 rounded-lg bg-accent font-bold text-on-accent" target="_blank" rel="noreferrer" href={`https://www.google.com/maps/dir/?api=1&destination=${next.coords[0]},${next.coords[1]}`}><ExternalLink size={14} />Maps</a>
                        <button onClick={() => onNext(d)} className="flex min-h-10 items-center justify-center gap-1 rounded-lg bg-surface-2">Ver</button>
                        <button onClick={() => setProgress(d.day, idx + 1)} className="flex min-h-10 items-center justify-center gap-1 rounded-lg bg-surface-2 font-medium"><Check size={14} />Cheguei</button>
                      </div>
                    </div>
                  ) : <p className="text-ok">Etapa concluída.</p>}
                  <ol className="mt-2 space-y-0.5 text-xs">{d.waypoints.map((p, i) => <li key={p.name} className={i < idx ? 'text-subtle line-through' : i === idx ? 'font-semibold text-accent' : 'text-muted'}>{i + 1}. {p.name}</li>)}</ol>
                  <button onClick={() => setProgress(d.day, 1)} className="mt-1 min-h-11 text-xs text-subtle underline">Recomeçar etapa</button>
                </details>

                <button onClick={() => onFocusDay(d)} className="flex min-h-10 w-full items-center justify-center gap-2 rounded-lg bg-surface-2 font-medium hover:bg-surface-3"><Crosshair size={15} />Ver dia no mapa</button>
              </div>
            )}
          </article>
        )
      })}
      </div>
    </div>
  )
}
