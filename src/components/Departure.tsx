import { AlertTriangle, CheckCircle2, Minus, Moon, Plus } from 'lucide-react'
import type { Day } from '../data/routeData'
import { hhmm } from '../lib/sun'
import { duration, type DayTiming } from '../lib/timing'

const STEP = 0.25
const toInput = (h: number) => { const m = Math.round(h * 60) % 1440; return `${String(Math.floor(m / 60)).padStart(2, '0')}:${String(m % 60).padStart(2, '0')}` }
const TONE = { ok: 'text-ok', aviso: 'text-warn', problema: 'text-danger' }

/** Escolha da hora de partida, com o efeito dela na chegada, na luz do dia e nos horários-limite. */
export default function Departure({ day, t, onChange }: { day: Day; t: DayTiming; onChange: (hour?: number) => void }) {
  const move = (by: number) => onChange(Math.min(23.75, Math.max(0, Math.round((t.start + by) * 12) / 12)))
  const checks: { tone: keyof typeof TONE; text: string }[] = [
    t.darkBefore ? { tone: 'aviso', text: `${duration(t.darkBefore)} no escuro antes do sol nascer (~${hhmm(t.rise)}).` } : { tone: 'ok', text: `Saem com o dia claro (sol nasce ~${hhmm(t.rise)}).` },
    t.darkAfter ? { tone: 'problema', text: `Chegam ${duration(t.darkAfter)} depois do pôr do sol (~${hhmm(t.set)}).` } : { tone: 'ok', text: `Chegam antes do pôr do sol (~${hhmm(t.set)}).` },
    ...t.limits.map(l => l.late > 0
      ? { tone: 'problema' as const, text: `${l.at} às ${hhmm(l.eta)}: ${duration(l.late)} depois do limite de ${hhmm(l.by)}.` }
      : { tone: 'ok' as const, text: `${l.at} às ${hhmm(l.eta)}, dentro do limite de ${hhmm(l.by)}.` }),
  ]
  return (
    <div className="rounded-xl bg-surface-2 p-3">
      <div className="flex items-end gap-2">
        <button aria-label="Sair 15 minutos antes" onClick={() => move(-STEP)} className="grid size-11 shrink-0 place-items-center rounded-full bg-surface text-ink-2 ring-1 ring-line hover:bg-surface-3"><Minus size={18} /></button>
        <label className="min-w-0 flex-1 text-xs text-muted">Partida do Dia {day.day}
          <input type="time" value={toInput(t.start)} onChange={e => { const [h, m] = e.target.value.split(':').map(Number); if (Number.isFinite(h) && Number.isFinite(m)) onChange(h + m / 60) }} className="text-center !text-lg font-medium" />
        </label>
        <button aria-label="Sair 15 minutos depois" onClick={() => move(STEP)} className="grid size-11 shrink-0 place-items-center rounded-full bg-surface text-ink-2 ring-1 ring-line hover:bg-surface-3"><Plus size={18} /></button>
      </div>
      <p className="mt-2 text-sm">Chegada prevista: <b className="font-medium">~{hhmm(t.arrival)}</b></p>
      {t.custom && Math.abs(t.start - t.ideal) > 0.01
        ? <button onClick={() => onChange(undefined)} className="min-h-11 text-sm font-medium text-accent">Usar a recomendada ({hhmm(t.ideal)})</button>
        : <p className="text-xs text-muted">Este é o horário recomendado.</p>}
      <ul aria-live="polite" className="mt-2 space-y-1.5 text-sm">{checks.map(c => {
        const Icon = c.tone === 'ok' ? CheckCircle2 : c.tone === 'aviso' ? Moon : AlertTriangle
        return <li key={c.text} className={`flex gap-2 ${TONE[c.tone]}`}><Icon size={16} className="mt-0.5 shrink-0" />{c.text}</li>
      })}</ul>
    </div>
  )
}
