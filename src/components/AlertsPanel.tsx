import { CATEGORIES, CHECKLIST, type Poi } from '../data/routeData'
interface Props { pois: Poi[]; onFocusPoi: (p: Poi) => void; checks: string[]; toggle: (item: string) => void }
export default function AlertsPanel({ pois, onFocusPoi, checks, toggle }: Props) {
  const alerts = pois.filter(p => p.category === 'perigo' || p.category === 'atencao')
    .sort((a, b) => Number(b.category === 'perigo') - Number(a.category === 'perigo') || a.days[0] - b.days[0])
  const done = CHECKLIST.filter(i => checks.includes(i)).length
  return (
    <div className="space-y-4">
      <section className="space-y-2">
        <h2 className="text-sm font-semibold text-muted">Alertas da rota</h2>
        {alerts.map(p => (
          <button key={p.id} onClick={() => onFocusPoi(p)} className="block w-full rounded-xl border-l-4 bg-surface p-3 text-left hover:bg-surface" style={{ borderColor: CATEGORIES[p.category].color }}>
            <span className="flex items-baseline justify-between gap-2"><span className="font-medium">{p.name}</span><span className="shrink-0 text-xs text-subtle">Dia {p.days[0]}</span></span>
            <span className="line-clamp-2 text-sm text-muted">{p.description}</span>
          </button>
        ))}
        <p className="pt-1 text-xs text-subtle">Emergências: PRF 191 · SAMU 192 · Bombeiros 193</p>
      </section>
      <section>
        <h2 className="text-sm font-semibold text-muted">Checklist ({done}/{CHECKLIST.length})</h2>
        <progress className="h-2 w-full accent-accent" value={done} max={CHECKLIST.length} />
        {CHECKLIST.map(item => (
          <label key={item} className="flex min-h-11 cursor-pointer items-center gap-3 text-sm">
            <input type="checkbox" className="!h-5 !min-h-0 !w-5 shrink-0 accent-accent" checked={checks.includes(item)} onChange={() => toggle(item)} />
            <span className={checks.includes(item) ? 'text-subtle line-through' : ''}>{item}</span>
          </label>
        ))}
      </section>
    </div>
  )
}
