import { useState } from 'react'
import { AlertTriangle, BedDouble, CheckCircle2, ChevronDown, Fuel, LocateFixed, Moon, Navigation, RefreshCw, Utensils, X } from 'lucide-react'
import { CATEGORIES, ROUTE_COLORS, type Category, type Day, type Poi } from '../data/routeData'
import type { GpsState } from '../lib/geo'
import { hhmm } from '../lib/sun'
import { duration } from '../lib/timing'
import { distance, type Pace, type Status } from '../lib/trip'

const GPS: Record<Exclude<GpsState, 'ok' | 'desligado'>, string> = {
  procurando: 'Procurando o sinal do GPS…',
  negado: 'A localização está bloqueada. Libere o acesso à localização para este app nas configurações do celular e tente de novo.',
  'sem-sinal': 'Sem sinal de GPS. Ligue a localização do aparelho e fique em um lugar aberto.',
  inseguro: 'O celular só libera a localização quando o app é aberto por um endereço https.',
}
const PACE: Record<Pace, string> = { adiantado: 'text-ok', 'no-tempo': 'text-ok', atrasando: 'text-warn', atrasado: 'text-danger' }
const paceText = (s: Status) => s.arrived ? 'Vocês chegaram!' : s.pace === 'no-tempo' ? 'No tempo certo' : s.pace === 'adiantado' ? `Adiantados ${duration(s.delay)}` : `Atrasados ${duration(s.delay)}`
const KINDS = [['abastecimento', 'Abastecer', Fuel], ['alimentacao', 'Comer', Utensils], ['pernoite', 'Dormir', BedDouble], ['alertas', 'Alertas', AlertTriangle]] as const
type Kind = typeof KINDS[number][0]
const isKind = (c: Category, k: Kind) => k === 'alertas' ? c === 'perigo' || c === 'atencao' : c === k

interface Props {
  day: Day; status?: Status; gps: GpsState; speed: number | null; stale: number; road: boolean
  mini: boolean; onMini: () => void; onEnd: () => void; onRetry: () => void; onPick: (p: Poi) => void; onReplan: () => void; onSleep: () => void
}
/** Cartão da viagem em andamento: ritmo contra o plano, limites do dia e o que vem pela frente. */
export default function TripCard({ day, status: s, gps, speed, stale, road, mini, onMini, onEnd, onRetry, onPick, onReplan, onSleep }: Props) {
  const [kind, setKind] = useState<Kind>('abastecimento')
  const [more, setMore] = useState(false)
  const [town, setTown] = useState<string>() // cidade do limite estourado: mostra só onde dormir nela
  const live = s && !s.offRoute ? s : undefined
  const stop = kind === 'pernoite' ? live?.limits.find(l => l.at === town) : undefined
  const list = live?.ahead.filter(o => isKind(o.poi.category, kind) && (!stop || Math.abs(o.dist - stop.dist) < 15)) ?? []
  const canReplan = live && !live.arrived && Math.abs(live.delay) > 15
  const danger = live?.ahead.find(o => isKind(o.poi.category, 'alertas') && o.dist <= 10)
  const title = !s ? `Dia ${day.day} em andamento` : s.offRoute ? 'Fora da rota' : paceText(s)

  return (
    <>
      <div className="flex items-start gap-3">
        <span className="grid size-8 shrink-0 place-items-center rounded-full text-sm font-bold text-white" style={{ background: ROUTE_COLORS[day.day] }}>{day.day}</span>
        <div className="min-w-0 flex-1" aria-live="polite">
          <h2 className={`leading-tight font-medium ${s ? s.offRoute ? 'text-danger' : PACE[s.arrived ? 'no-tempo' : s.pace] : ''}`}>{title}</h2>
          <p className="text-sm text-muted">{live ? live.arrived ? day.title : <>Chega ~{hhmm(live.arrival)} · faltam {distance(live.left)}</> : day.title}</p>
        </div>
        <button aria-label={mini ? 'Expandir viagem' : 'Recolher viagem'} aria-expanded={!mini} onClick={onMini} className="grid size-10 shrink-0 place-items-center rounded-full text-muted hover:bg-surface-2"><ChevronDown size={20} className={`transition ${mini ? 'rotate-180' : ''}`} /></button>
        <button aria-label="Encerrar viagem" onClick={onEnd} className="-ml-2 grid size-10 shrink-0 place-items-center rounded-full text-muted hover:bg-surface-2"><X size={18} /></button>
      </div>

      {gps !== 'ok' && gps !== 'desligado' && !s && (
        <div role="status" className="mt-3 rounded-xl bg-warn/10 p-3 text-sm text-warn">{GPS[gps]}
          {gps !== 'procurando' && gps !== 'inseguro' && <button onClick={onRetry} className="mt-2 block min-h-11 font-medium underline">Tentar de novo</button>}
        </div>
      )}
      {s && stale >= 2 && <p role="status" className="mt-3 rounded-xl bg-warn/10 p-3 text-sm text-warn">Sem GPS há {duration(stale)}. Os dados usam a última posição conhecida.</p>}
      {s?.offRoute && <p className="mt-3 rounded-xl bg-danger/10 p-3 text-sm text-danger">Vocês estão a cerca de {distance(s.off)} da rota do Dia {day.day}. A comparação com o plano volta quando estiverem nela.</p>}
      {danger && (
        <button onClick={() => onPick(danger.poi)} className={`mt-3 flex w-full gap-2 rounded-xl p-3 text-left text-sm ${danger.poi.category === 'perigo' ? 'bg-danger/10 text-danger' : 'bg-warn/10 text-warn'}`}>
          <AlertTriangle size={18} className="shrink-0" /><span><b className="font-medium">Em {distance(danger.dist)}: {danger.poi.name}.</b> {!mini && danger.poi.description}</span>
        </button>
      )}

      {!mini && live && <>
        {!live.arrived && (
          <div className="mt-4">
            <div className="relative h-2 rounded-full bg-surface-3">
              <div className="h-full rounded-full" style={{ width: `${live.km / live.total * 100}%`, background: ROUTE_COLORS[day.day] }} />
              <span className="absolute -top-1 h-4 w-0.5 rounded bg-ink" style={{ left: `${live.plannedKm / live.total * 100}%` }} />
            </div>
            <p className="mt-1.5 flex justify-between text-xs text-muted"><span>{Math.round(live.km)} de {live.total} km</span><span>Plano agora: km {Math.round(live.plannedKm)}</span></p>
          </div>
        )}
        <dl className="mt-3 grid grid-cols-3 gap-2 rounded-xl bg-surface-2 p-3">
          {([['Velocidade', speed === null ? '—' : `${Math.round(speed * 3.6)} km/h`], ['Média real', live.avg ? `${Math.round(live.avg)} km/h` : '—'], ['Média do plano', `${Math.round(live.total / live.timing.drive)} km/h`]]).map(([k, v]) => <div key={k}><dt className="text-xs text-muted">{k}</dt><dd className="font-medium">{v}</dd></div>)}
        </dl>

        {canReplan && (
          <div className="mt-3 rounded-xl bg-surface-2 p-3 text-sm">
            <p className="text-ink-2">Os horários mudaram? O app refaz as previsões contando de agora. Os limites e o pôr do sol continuam valendo.</p>
            <button onClick={onReplan} className="mt-2 flex min-h-11 w-full items-center justify-center gap-2 rounded-full bg-surface font-medium text-accent ring-1 ring-line hover:bg-surface-3"><RefreshCw size={16} />{live.km < 15 ? 'Saímos agora: ajustar o plano' : 'Refazer o plano a partir daqui'}</button>
          </div>
        )}
        {live.original && !live.arrived && <p className="mt-3 text-xs text-muted">Plano refeito às {hhmm(live.original.at)}. No plano original: {live.original.delay > 0 ? `${duration(live.original.delay)} de atraso` : `${duration(live.original.delay)} adiantados`}.</p>}

        {!live.arrived && (
          <ul className="mt-3 space-y-2 text-sm">
            <li className={`flex gap-2 ${live.darkOnArrival ? 'text-danger' : 'text-ok'}`}>{live.darkOnArrival ? <Moon size={17} className="mt-px shrink-0" /> : <CheckCircle2 size={17} className="mt-px shrink-0" />}
              <span>{live.darkOnArrival ? `Neste ritmo, chegam ${duration(live.darkOnArrival)} depois do pôr do sol (~${hhmm(live.timing.set)}). Vejam onde dormir antes.` : `Chegam antes do pôr do sol (~${hhmm(live.timing.set)}).`}</span></li>
            {live.limits.map(l => (
              <li key={l.at} className={`flex gap-2 ${l.late > 0 ? 'text-danger' : l.late > -30 ? 'text-warn' : 'text-ok'}`}>{l.late > 0 ? <AlertTriangle size={17} className="mt-px shrink-0" /> : <CheckCircle2 size={17} className="mt-px shrink-0" />}
                <span>{l.at} até {hhmm(l.by)}: previsão ~{hhmm(l.eta)}{l.late > 0 ? `, ${duration(l.late)} depois do limite. O plano é dormir lá.` : `, folga de ${duration(l.late)}.`}
                  {l.late > 0 && <button onClick={() => { setTown(l.at); setKind('pernoite'); setMore(false) }} className="block min-h-11 font-medium underline">Ver onde dormir em {l.at}</button>}</span></li>
            ))}
          </ul>
        )}

        {live.next && !live.arrived && (
          <div className="mt-3 flex items-center gap-3 rounded-xl bg-accent-soft p-3">
            <div className="min-w-0 flex-1 leading-tight"><p className="text-xs text-accent">Próximo ponto</p><p className="font-medium">{live.next.point.name}</p><p className="text-xs text-muted">{distance(live.next.dist)} · ~{hhmm(live.next.eta)} · {live.next.point.hint}</p></div>
            <a aria-label={`Navegar até ${live.next.point.name} no Google Maps`} className="flex min-h-11 shrink-0 items-center gap-1.5 rounded-full bg-accent px-4 text-sm font-medium text-on-accent" target="_blank" rel="noreferrer" href={`https://www.google.com/maps/dir/?api=1&destination=${live.next.point.coords.join(',')}&travelmode=driving`}><Navigation size={15} />Ir</a>
          </div>
        )}

        <h3 className="mt-4 text-sm font-medium">{stop ? `Onde dormir em ${stop.at}` : 'Pela frente'}</h3>
        <div className="mt-2 grid grid-cols-4 gap-1">{KINDS.map(([id, label, Icon]) => (
          <button key={id} aria-pressed={kind === id} onClick={() => { setKind(id); setMore(false); setTown(undefined) }} className={`flex min-h-12 flex-col items-center justify-center gap-0.5 rounded-xl text-xs font-medium ${kind === id ? 'bg-accent-soft text-accent' : 'text-muted hover:bg-surface-2'}`}><Icon size={17} />{label}</button>
        ))}</div>
        <ul className="mt-1">
          {list.slice(0, more ? 15 : 4).map(({ poi, dist, eta }) => (
            <li key={poi.id}><button onClick={() => onPick(poi)} className="flex min-h-12 w-full items-center gap-3 rounded-lg px-1 text-left hover:bg-surface-2">
              <span className="size-2.5 shrink-0 rounded-full" style={{ background: CATEGORIES[poi.category].color }} />
              <span className="min-w-0 flex-1"><span className="block truncate text-sm">{poi.name}</span><span className="block truncate text-xs text-muted">{kind === 'alimentacao' && eta >= 11 && eta <= 13.5 ? <b className="font-medium text-ok">Na hora do almoço · </b> : null}{poi.badge ?? poi.place}</span></span>
              <span className="shrink-0 text-right text-xs text-muted"><b className="block text-sm font-medium text-ink">{distance(dist)}</b>~{hhmm(eta)}</span>
            </button></li>
          ))}
          {!list.length && <li className="py-2 text-sm text-muted">Nada cadastrado até o fim do dia.</li>}
        </ul>
        {!more && list.length > 4 && <button onClick={() => setMore(true)} className="min-h-11 text-sm font-medium text-accent">Ver mais</button>}
        {!live.arrived && live.km > 50 && live.left > 10 && <button onClick={onSleep} className="mt-2 flex min-h-11 w-full items-center justify-center gap-2 rounded-full bg-surface-2 text-sm font-medium text-accent hover:bg-surface-3"><BedDouble size={16} />Vamos dormir por aqui hoje</button>}
        {!road && <p className="mt-2 text-xs text-warn">O traçado das rodovias ainda não foi baixado, então as distâncias são aproximadas. Abram o app com internet uma vez.</p>}
        <p className="mt-2 flex gap-1.5 text-xs text-subtle"><LocateFixed size={13} className="mt-0.5 shrink-0" />O app não envia sua posição a ninguém. Deixe o app aberto: com a tela apagada o GPS pausa.</p>
      </>}
    </>
  )
}
