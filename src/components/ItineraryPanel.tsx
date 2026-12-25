import { useState, type ReactNode } from 'react'
import { AlertTriangle, BedDouble, CalendarDays, Check, ChevronDown, ExternalLink, Fuel, Gauge, ListChecks, Map as MapIcon, MapPin, Navigation, Route, Utensils } from 'lucide-react'
import { hhmm, today } from '../lib/sun'
import { dayTiming, duration, verdict } from '../lib/timing'
import type { Settings } from '../lib/storage'
import { CATEGORIES, POIS, ROUTE_COLORS, type Day, type DayNum, type PlanId, type Poi } from '../data/routeData'
import type { LunchOption } from '../lib/lunch'
import type { LatLng } from '../data/routeData'
import { nightName, type Night, type Nights } from '../lib/replan'
import Departure from './Departure'
import NightStop from './NightStop'
import InstallHint from './InstallHint'

interface Props {
  settings: Settings; setSettings: (s: Settings) => void; onLodging: () => void
  plan: PlanId; onPlan: (p: PlanId) => void; days: Day[]
  selected: DayNum | 0; onFocusDay: (d: Day) => void; onFocusPoi: (p: Poi) => void
  progress: Record<string, number>; setProgress: (day: DayNum, i: number) => void; onNext: (d: Day) => void
  lunchFor: (d: Day) => LunchOption[]; fuelFor: (d: Day) => LunchOption[]; hotelsFor: (d: Day) => Poi[]; onFocusStop: (d: Day, p: Poi) => void
  base: Day[]; findNight: (c: LatLng) => Night | null; onNights: (n: Nights) => void
  tripDay?: DayNum; onStart: (d: DayNum) => void; onDepart: (d: DayNum, hour?: number) => void
}
const dateLabel = (iso: string, long = false) => new Date(`${iso}T12:00:00Z`).toLocaleDateString('pt-BR', { timeZone: 'UTC', weekday: long ? 'long' : 'short', day: 'numeric', month: long ? 'long' : 'short' })
const PILL = { ok: 'bg-ok/10 text-ok', aviso: 'bg-warn/10 text-warn', problema: 'bg-danger/10 text-danger' }
const PLAN_CHOICES: [PlanId, string, string][] = [['morro', '4 dias', 'Só com luz do dia'], ['tres', '3 dias', 'Exige dirigir no escuro']]

/** Seção que abre e fecha: fechada, mostra um resumo em uma linha. */
function Section({ icon, title, hint, children }: { icon: ReactNode; title: string; hint: string; children: ReactNode }) {
  return (
    <details className="group border-t border-line">
      <summary className="flex min-h-14 cursor-pointer list-none items-center gap-3">
        <span className="shrink-0 text-muted">{icon}</span>
        <span className="min-w-0 flex-1"><span className="block font-medium">{title}</span><span className="block truncate text-xs text-muted group-open:hidden">{hint}</span></span>
        <ChevronDown size={18} className="shrink-0 text-subtle transition group-open:rotate-180" />
      </summary>
      <div className="pb-3">{children}</div>
    </details>
  )
}
function Places({ items, color, onPick }: { items: { poi: Poi; right?: string }[]; color?: string; onPick: (p: Poi) => void }) {
  if (!items.length) return <p className="text-sm text-muted">Nenhuma opção cadastrada neste trecho.</p>
  return <ul>{items.map(({ poi, right }) => (
    <li key={poi.id}><button onClick={() => onPick(poi)} className="flex min-h-12 w-full items-center gap-2 rounded-lg px-1 text-left hover:bg-surface-2">
      <MapPin size={16} className="shrink-0" color={color ?? CATEGORIES[poi.category].color} />
      <span className="min-w-0 flex-1"><span className="block truncate">{poi.name}</span><span className="block truncate text-xs text-muted">{poi.place}</span></span>
      <span className="shrink-0 text-xs text-muted">{right}</span>
    </button></li>
  ))}</ul>
}

export default function ItineraryPanel({ plan, onPlan, days, selected, onFocusDay, onFocusPoi, progress, setProgress, onNext, settings, setSettings, onLodging, lunchFor, fuelFor, hotelsFor, onFocusStop, base, findNight, onNights, tripDay, onStart, onDepart }: Props) {
  const [openDay, setOpenDay] = useState<number>(selected || 0)
  const timings = days.map(d => ({ d, t: dayTiming(d, settings) }))
  const broken = timings.filter(({ t }) => verdict(t).level === 'problema')
  const early = timings.filter(({ t }) => t.darkBefore > 90)
  const firstCustom = days.find(d => d.custom), arrival = timings[timings.length - 1]
  const past = settings.date < today() && !tripDay
  return (
    <div className="space-y-4">
      <InstallHint />
      <section aria-label="Sua viagem" className="space-y-3">
        <div role="group" aria-label="Duração da viagem" className="grid grid-cols-2 gap-1 rounded-xl bg-surface-2 p-1">
          {PLAN_CHOICES.map(([id, label, sub]) => <button key={id} aria-pressed={plan === id} onClick={() => onPlan(id)} className={`min-h-12 rounded-lg leading-tight ${plan === id ? 'bg-surface font-medium text-accent shadow-float' : 'text-muted'}`}>{label}<span className="block text-xs font-normal text-muted">{sub}</span></button>)}
        </div>
        <label className="block text-sm text-ink-2"><span className="flex items-center gap-2"><CalendarDays size={16} className="text-muted" />Dia da partida: {dateLabel(settings.date, true)}</span>
          <input type="date" className="mt-1" value={settings.date} onChange={e => e.target.value && setSettings({ ...settings, date: e.target.value })} /></label>
        {past && <p className="flex flex-wrap items-center gap-x-2 text-sm text-warn">Essa data já passou.<button onClick={() => setSettings({ ...settings, date: today() })} className="min-h-11 font-medium text-accent">Usar hoje</button></p>}
        <details className="group">
          <summary className="flex min-h-11 cursor-pointer list-none items-center gap-2 text-sm text-ink-2"><Gauge size={16} className="text-muted" />Ritmo: {settings.speed} km/h, {duration(settings.stops * 60)} de paradas por dia<ChevronDown size={16} className="ml-auto text-subtle transition group-open:rotate-180" /></summary>
          <div className="grid grid-cols-2 gap-2 pt-1 text-sm text-ink-2">
            <label>Velocidade média<select value={settings.speed} onChange={e => setSettings({ ...settings, speed: +e.target.value })}>{[60, 65, 70, 75, 80].map(v => <option key={v} value={v}>{v} km/h</option>)}</select></label>
            <label>Paradas por dia<select value={settings.stops} onChange={e => setSettings({ ...settings, stops: +e.target.value })}>{[0.75, 1, 1.25, 1.5, 2].map(v => <option key={v} value={v}>{duration(v * 60)}</option>)}</select></label>
          </div>
        </details>
      </section>

      {firstCustom && (
        <div className="rounded-xl bg-accent-soft p-3 text-sm">
          <p><b className="font-medium">Rota refeita a partir do Dia {firstCustom.day}.</b> Chegada a João Pessoa no Dia {arrival.d.day}, {dateLabel(arrival.t.date)}, ~{hhmm(arrival.t.arrival)}.</p>
          <button onClick={() => onNights({})} className="min-h-11 font-medium text-accent">Voltar ao plano original</button>
        </div>
      )}

      {(broken.length > 0 || early.length > 0) && (
        <div className={`rounded-xl p-3 text-sm ${broken.length ? 'bg-danger/10 text-danger' : 'bg-warn/10 text-warn'}`}>
          <p className="flex gap-2"><AlertTriangle size={17} className="mt-0.5 shrink-0" /><span>{broken.length
            ? `Com estes horários, ${broken.map(b => `o Dia ${b.d.day}`).join(' e ')} não cabe no planejado. Abra o dia e ajuste a partida.`
            : `Para cumprir os limites, ${early.map(b => `o Dia ${b.d.day} sai às ${hhmm(b.t.start)}, com ${duration(b.t.darkBefore)} no escuro`).join('; ')}.`}</span></p>
          {plan === 'tres' && !firstCustom && <button onClick={() => onPlan('morro')} className="mt-1 min-h-11 font-medium underline">Usar o plano de 4 dias, só com luz do dia</button>}
        </div>
      )}

      <div className="space-y-2">
      {timings.map(({ d, t }) => {
        const idx = Math.min(progress[`${plan}-${d.day}`] ?? 1, d.waypoints.length)
        const next = d.waypoints[idx], isOpen = openDay === d.day, v = verdict(t)
        const fuel = isOpen ? fuelFor(d) : [], lunch = isOpen ? lunchFor(d) : [], hotels = isOpen ? hotelsFor(d) : []
        const notes = [...(d.cuts ?? []), ...d.warnings, ...(d.kmNote ? [d.kmNote] : [])]
        return (
          <article key={d.day} className={`overflow-hidden rounded-xl bg-surface ring-1 ${selected === d.day ? 'ring-accent/60' : 'ring-line'}`}>
            <button onClick={() => setOpenDay(isOpen ? 0 : d.day)} aria-expanded={isOpen} className="flex w-full items-start gap-3 p-3 text-left">
              <span className="grid size-9 shrink-0 place-items-center rounded-full text-sm font-bold text-white" style={{ background: ROUTE_COLORS[d.day] }}>{d.day}</span>
              <span className="min-w-0 flex-1">
                <span className="block text-xs text-muted">{dateLabel(t.date)} · {d.km} km</span>
                <span className="block leading-tight font-semibold">{d.title}</span>
                <span className="mt-1 block text-sm text-ink-2">Sai {hhmm(t.start)}, chega ~{hhmm(t.arrival)}</span>
                <span className={`mt-1.5 inline-block rounded-full px-2.5 py-0.5 text-xs font-medium ${PILL[v.level]}`}>{v.text}</span>
              </span>
              <ChevronDown size={18} className={`mt-2 shrink-0 text-subtle transition ${isOpen ? 'rotate-180' : ''}`} />
            </button>

            {isOpen && (
              <div className="px-3 pb-1 text-sm">
                <Departure day={d} t={t} onChange={h => onDepart(d.day, h)} />
                <div className="my-3 grid grid-cols-2 gap-2">
                  <button onClick={() => onStart(d.day)} className="flex min-h-12 items-center justify-center gap-2 rounded-full bg-accent font-medium text-on-accent"><Navigation size={16} />{tripDay === d.day ? 'Ver ao vivo' : 'Iniciar'}</button>
                  <button onClick={() => onFocusDay(d)} className="flex min-h-12 items-center justify-center gap-2 rounded-full bg-surface-2 font-medium hover:bg-surface-3"><MapIcon size={16} />Ver no mapa</button>
                </div>
                <Section icon={<Fuel size={18} />} title="Onde abastecer" hint={fuel.map(o => o.poi.name).join(', ') || 'Sem opções cadastradas'}>
                  <Places color="#1e8e3e" items={fuel.map(o => ({ poi: o.poi, right: `~${hhmm(o.eta)}` }))} onPick={p => onFocusStop(d, p)} />
                </Section>
                <Section icon={<Utensils size={18} />} title="Onde almoçar" hint={lunch.map(o => o.poi.name).join(', ') || 'Sem opções cadastradas'}>
                  <Places color="#e8710a" items={lunch.map(o => ({ poi: o.poi, right: `~${hhmm(o.eta)}` }))} onPick={p => onFocusStop(d, p)} />
                </Section>
                {nightName(d) && <Section icon={<BedDouble size={18} />} title={`Onde dormir: ${nightName(d)}`} hint={hotels.map(p => p.name).join(', ') || 'Sem opções cadastradas'}>
                  <Places color="#a142f4" items={hotels.map(p => ({ poi: p, right: p.badge?.split(' · ')[0] }))} onPick={p => onFocusStop(d, p)} />
                  <button onClick={onLodging} className="min-h-11 font-medium text-accent">Escolher e ver todas</button>
                </Section>}
                <Section icon={<Route size={18} />} title="Dormir em outro lugar" hint="Refaz os próximos dias a partir dali">
                  <NightStop key={d.title} day={d} days={days} base={base} settings={settings} findNight={findNight} onApply={onNights} />
                </Section>
                <Section icon={<MapPin size={18} />} title="Paradas do roteiro" hint={`${d.stops.length} pontos importantes`}>
                  <Places items={d.stops.map(id => POIS.find(p => p.id === id)!).map(p => ({ poi: p, right: p.badge }))} onPick={onFocusPoi} />
                </Section>
                {notes.length > 0 && <Section icon={<AlertTriangle size={18} />} title="Cuidados do dia" hint={notes[0]}>
                  <ul className="list-disc space-y-1.5 pl-5 text-ink-2">{notes.map(n => <li key={n}>{n}</li>)}</ul>
                </Section>}
                <Section icon={<ListChecks size={18} />} title="Passo a passo" hint={next ? `Próxima parada: ${next.name}` : 'Dia concluído'}>
                  {next ? (
                    <div className="rounded-xl bg-accent-soft p-3">
                      <p className="text-xs text-muted">Próxima parada</p><p className="text-base font-medium">{next.name}</p><p className="text-xs text-muted">{next.hint}</p>
                      <div className="mt-2 grid grid-cols-3 gap-2">
                        <a className="flex min-h-11 items-center justify-center gap-1 rounded-lg bg-accent font-medium text-on-accent" target="_blank" rel="noreferrer" href={`https://www.google.com/maps/dir/?api=1&destination=${next.coords[0]},${next.coords[1]}`}><ExternalLink size={14} />Maps</a>
                        <button onClick={() => onNext(d)} className="min-h-11 rounded-lg bg-surface">Ver</button>
                        <button onClick={() => setProgress(d.day, idx + 1)} className="flex min-h-11 items-center justify-center gap-1 rounded-lg bg-surface font-medium"><Check size={14} />Cheguei</button>
                      </div>
                    </div>
                  ) : <p className="text-ok">Dia concluído.</p>}
                  <ol className="mt-2 space-y-1">{d.waypoints.map((p, i) => <li key={p.name} className={i < idx ? 'text-subtle line-through' : i === idx ? 'font-medium text-accent' : 'text-muted'}>{i + 1}. {p.name}</li>)}</ol>
                  <button onClick={() => setProgress(d.day, 1)} className="mt-1 min-h-11 text-muted underline">Recomeçar</button>
                </Section>
              </div>
            )}
          </article>
        )
      })}
      </div>
    </div>
  )
}
