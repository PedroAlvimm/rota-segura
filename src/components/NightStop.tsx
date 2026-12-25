import { useState } from 'react'
import { AlertTriangle, CheckCircle2, LocateFixed } from 'lucide-react'
import type { Day, LatLng } from '../data/routeData'
import { ALMOST_THERE, inAvoid, nightName, replan, setNight, span, stopChoices, type Night, type Nights } from '../lib/replan'
import type { Settings } from '../lib/storage'
import { addDays, hhmm } from '../lib/sun'
import { dayTiming, duration } from '../lib/timing'

const dateLabel = (iso: string) => new Date(`${iso}T12:00:00Z`).toLocaleDateString('pt-BR', { timeZone: 'UTC', weekday: 'short', day: 'numeric', month: 'short' })
interface Props { day: Day; days: Day[]; base: Day[]; settings: Settings; findNight: (c: LatLng) => Night | null; onApply: (n: Nights) => void }

/** Escolhe outro lugar para terminar o dia e mostra, antes de confirmar, como ficam os dias seguintes. */
export default function NightStop({ day, days, base, settings, findNight, onApply }: Props) {
  const [night, setChoice] = useState<Night>()
  const [msg, setMsg] = useState('')
  const [busy, setBusy] = useState(false)
  const { from, to } = span(day)
  const choices = stopChoices(day).filter(c => c.name !== nightName(day))
  const next = night && setNight(days, day.day, night)
  const result = next && replan(base, next, settings)
  const today = result?.find(d => d.day === day.day), t = today && dayTiming(today, settings), after = result?.filter(d => d.day > day.day) ?? []
  const lastNow = days[days.length - 1].day, lastNew = after[after.length - 1]?.day ?? 0
  function here() {
    if (!window.isSecureContext || !navigator.geolocation) return setMsg('Este navegador não liberou a localização. Escolha a cidade na lista.')
    setBusy(true); setMsg('')
    navigator.geolocation.getCurrentPosition(({ coords: c }) => {
      setBusy(false)
      const n = findNight([c.latitude, c.longitude])
      if (!n) return setMsg('Você está longe da rota. Escolha na lista a cidade mais próxima.')
      if (n.km <= from + 5) return setMsg('Sua posição fica antes da saída deste dia. Confira se abriu o dia certo.')
      if (n.km > ALMOST_THERE) return setMsg('Vocês já estão chegando a João Pessoa: não precisa de outra parada.')
      setChoice(n)
    }, () => { setBusy(false); setMsg('Não consegui a localização. Ligue o GPS ou escolha a cidade na lista.') }, { enableHighAccuracy: true, timeout: 20000, maximumAge: 60000 })
  }
  const diff = (km: number) => { const d = Math.round((km - to) / 5) * 5; return d === 0 ? 'mesmo ponto' : d > 0 ? `${d} km adiante` : `${-d} km antes` }
  return (
    <div className="space-y-3">
      <p className="text-ink-2">Dormiram ou vão dormir em outro lugar? O app refaz os próximos dias a partir dali, só com luz do dia.</p>
      <label className="block">Onde vão dormir
        <select value={night && choices.some(c => c.name === night.name && c.km === night.km) ? night.name : ''} onChange={e => { setMsg(''); setChoice(choices.find(c => c.name === e.target.value)) }}>
          <option value="">Escolha a cidade</option>
          {choices.map(c => <option key={c.name} value={c.name}>{c.name} ({diff(c.km)})</option>)}
        </select>
      </label>
      <button onClick={here} disabled={busy} className="flex min-h-11 w-full items-center justify-center gap-2 rounded-full bg-surface-2 font-medium text-accent hover:bg-surface-3"><LocateFixed size={16} />{busy ? 'Procurando sua posição…' : 'Usar onde estou agora'}</button>
      {msg && <p role="status" className="rounded-xl bg-warn/10 p-3 text-warn">{msg}</p>}
      {night && !result && <p role="status" className="rounded-xl bg-danger/10 p-3 text-danger">Não dá para montar a rota com essa parada. Escolha outra cidade.</p>}
      {night && today && t && (
        <div aria-live="polite" className="rounded-xl bg-surface-2 p-3">
          <p className="font-medium">Terminando o Dia {day.day} em {night.name}</p>
          <p className={`mt-1 flex gap-2 ${t.darkAfter || t.darkBefore ? 'text-warn' : 'text-ok'}`}>{t.darkAfter || t.darkBefore ? <AlertTriangle size={16} className="mt-0.5 shrink-0" /> : <CheckCircle2 size={16} className="mt-0.5 shrink-0" />}
            {t.darkAfter ? `São ${today.km} km neste dia: chegam ~${hhmm(t.arrival)}, ${duration(t.darkAfter)} depois do pôr do sol.` : t.darkBefore ? `São ${today.km} km neste dia: para chegar com sol, é preciso sair às ${hhmm(t.start)}, ainda escuro.` : `São ${today.km} km neste dia: chegam ~${hhmm(t.arrival)}, com sol.`}</p>
          {inAvoid(night.km) && <p className="mt-1 flex gap-2 text-danger"><AlertTriangle size={16} className="mt-0.5 shrink-0" />O roteiro recomenda cruzar este trecho só de dia, sem dormir nele.</p>}
          <ul className="mt-3 space-y-2">{after.map(d => { const x = dayTiming(d, settings); return (
            <li key={d.day}><span className="block font-medium">Dia {d.day}: {d.title}</span><span className="text-xs text-muted">{d.km} km · sai {hhmm(x.start)}, chega ~{hhmm(x.arrival)}</span></li>) })}</ul>
          <p className="mt-3">João Pessoa em <b className="font-medium">{dateLabel(addDays(settings.date, lastNew - 1))}</b>{lastNew === lastNow ? ', mesmo dia de antes.' : lastNew < lastNow ? `, ${lastNow - lastNew} dia antes.` : `, ${lastNew - lastNow} dia depois.`}</p>
          <button onClick={() => onApply(next!)} className="mt-3 min-h-12 w-full rounded-full bg-accent font-medium text-on-accent">Atualizar a rota</button>
        </div>
      )}
    </div>
  )
}
