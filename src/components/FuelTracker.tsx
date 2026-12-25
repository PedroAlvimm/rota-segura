import { useRef, useState, type FormEvent, type ReactNode } from 'react'
import { Download, Pencil, ShieldCheck, Trash2, Upload } from 'lucide-react'
import { POIS } from '../data/routeData'
import { eraseAll, parseBackup, realConsumption, type Data, type Fill, type Vehicle } from '../lib/storage'

const brl = (n: number) => n.toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' })
const dec = (n: number, d = 2) => n.toLocaleString('pt-BR', { minimumFractionDigits: d, maximumFractionDigits: d })
const toNum = (s: string) => Number(s.trim().replace(/\.(?=\d{3}(\D|$))(?=.*,)/g, '').replace(',', '.'))
const EMPTY = { place: '', day: 'Dia 1', liters: '', total: '', odometer: '' }
const Field = ({ label, children }: { label: string; children: ReactNode }) => <label className="block text-sm text-ink-2">{label}{children}</label>

export default function FuelTracker({ data, setData, totalKm }: { data: Data; setData: (f: (d: Data) => Data) => void; totalKm: number }) {
  const { vehicle: v, fills } = data
  const [form, setForm] = useState(EMPTY)
  const [editing, setEditing] = useState<string | null>(null)
  const [msg, setMsg] = useState('')
  const file = useRef<HTMLInputElement>(null)
  const setV = (patch: Partial<Vehicle>) => setData(d => ({ ...d, vehicle: { ...d.vehicle, ...patch } }))

  const total = fills.reduce((s, f) => s + f.total, 0), liters = fills.reduce((s, f) => s + f.liters, 0)
  const avg = liters ? total / liters : 0
  const real = realConsumption(fills)
  const price = avg || v.price
  const estLiters = v.kmPerL > 0 ? totalKm / (real ?? v.kmPerL) : 0
  const ppl = toNum(form.liters) > 0 && toNum(form.total) > 0 ? toNum(form.total) / toNum(form.liters) : null

  function submit(e: FormEvent) {
    e.preventDefault()
    const l = toNum(form.liters), t = toNum(form.total), o = form.odometer.trim() ? toNum(form.odometer.replace(/\./g, '')) : undefined
    if (!form.place.trim() || !(l > 0) || !(t > 0) || (o !== undefined && !(o >= 0))) return setMsg('Preencha o posto, litros e valor com números maiores que zero.')
    const fill: Fill = { id: editing ?? `${Date.now()}-${Math.random().toString(36).slice(2)}`, place: form.place.trim(), day: form.day, liters: l, total: t, odometer: o }
    setData(d => ({ ...d, fills: editing ? d.fills.map(f => f.id === editing ? fill : f) : [...d.fills, fill] }))
    setForm({ ...EMPTY, day: form.day }); setEditing(null); setMsg('Abastecimento salvo.')
  }
  function exportJson() {
    const url = URL.createObjectURL(new Blob([JSON.stringify(data, null, 2)], { type: 'application/json' }))
    const a = document.createElement('a'); a.href = url; a.download = 'rota-segura-backup.json'; a.click()
    setTimeout(() => URL.revokeObjectURL(url), 1000)
  }
  async function importJson(f?: File) {
    if (!f) return
    try { if (f.size > 1_000_000) throw new Error('grande demais'); const d = parseBackup(await f.text()); if (confirm('Substituir os dados atuais pelo backup?')) { setData(() => d); setMsg('Backup importado.') } }
    catch { setMsg('Arquivo de backup inválido. Nada foi alterado.') }
    if (file.current) file.current.value = ''
  }
  const cards: [string, string][] = [
    ['Total gasto', brl(total)], ['Litros colocados', `${dec(liters, 1)} L`], ['Preço médio', avg ? `${brl(avg)}/L` : '—'],
    real ? ['Consumo real', `${dec(real, 1)} km/L`] : ['Custo estimado da viagem', price && estLiters ? brl(estLiters * price) : 'Informe o preço/L'],
  ]
  return (
    <div className="space-y-4">
      <div className="grid grid-cols-2 gap-2">{cards.map(([k, val]) => <div key={k} className="rounded-xl bg-surface p-3"><p className="text-xs text-muted">{k}</p><p className="text-lg font-bold">{val}</p></div>)}</div>
      <p className="text-sm text-muted">~{totalKm} km · {estLiters ? `${dec(estLiters, 0)} L estimados` : 'informe o consumo'}{v.tank && v.kmPerL ? ` · autonomia ~${Math.round(v.tank * (real ?? v.kmPerL))} km por tanque` : ''}. O consumo real considera tanque cheio a cada abastecimento.</p>

      <section className="grid grid-cols-2 gap-2">
        <h2 className="col-span-2 text-lg font-bold">Meu veículo</h2>
        <div className="col-span-2"><Field label="Modelo"><input value={v.model} onChange={e => setV({ model: e.target.value })} placeholder="Renault Master, Sprinter, Ducato…" /></Field></div>
        <Field label="Combustível"><select value={v.fuel} onChange={e => setV({ fuel: e.target.value as Vehicle['fuel'] })}>{['Diesel S10', 'Gasolina', 'Etanol', 'Flex'].map(o => <option key={o}>{o}</option>)}</select></Field>
        <Field label="Tanque (L)"><input type="number" min="0" value={v.tank || ''} onChange={e => setV({ tank: Math.max(0, +e.target.value) })} /></Field>
        <Field label="Consumo (km/L)"><input type="number" min="0" step="0.1" value={v.kmPerL || ''} onChange={e => setV({ kmPerL: Math.max(0, +e.target.value) })} /></Field>
        <Field label="Preço estimado (R$/L)"><input type="number" min="0" step="0.01" value={v.price || ''} onChange={e => setV({ price: Math.max(0, +e.target.value) })} /></Field>
      </section>

      <form onSubmit={submit} className="grid grid-cols-2 gap-2">
        <h2 className="col-span-2 text-lg font-bold">{editing ? 'Editar abastecimento' : 'Novo abastecimento'}</h2>
        <div className="col-span-2"><Field label="Local / posto"><input list="postos" value={form.place} onChange={e => setForm({ ...form, place: e.target.value })} /></Field>
          <datalist id="postos">{POIS.filter(p => p.category === 'abastecimento').map(p => <option key={p.id} value={p.name} />)}</datalist></div>
        <Field label="Dia"><select value={form.day} onChange={e => setForm({ ...form, day: e.target.value })}>{['Dia 1', 'Dia 2', 'Dia 3', 'Dia 4', 'Dia 5', 'Dia 6', 'Volta'].map(o => <option key={o}>{o}</option>)}</select></Field>
        <Field label="Hodômetro (km, opcional)"><input inputMode="numeric" value={form.odometer} onChange={e => setForm({ ...form, odometer: e.target.value })} /></Field>
        <Field label="Litros"><input inputMode="decimal" value={form.liters} onChange={e => setForm({ ...form, liters: e.target.value })} /></Field>
        <Field label="Valor total (R$)"><input inputMode="decimal" value={form.total} onChange={e => setForm({ ...form, total: e.target.value })} /></Field>
        <p className="col-span-2 text-sm">Preço por litro: <b>{ppl ? brl(ppl) : '—'}</b></p>
        <button className="min-h-11 rounded-lg bg-accent font-bold text-on-accent">{editing ? 'Salvar' : 'Adicionar'}</button>
        <button type="button" onClick={() => { setForm(EMPTY); setEditing(null) }} className="min-h-11 rounded-lg border border-line">Limpar</button>
        <p role="status" className="col-span-2 text-sm text-accent">{msg}</p>
      </form>

      <section className="space-y-2">
        <h2 className="text-lg font-bold">Histórico</h2>
        {!fills.length && <p className="text-sm text-muted">Nenhum abastecimento registrado.</p>}
        {fills.map(f => (
          <div key={f.id} className="flex items-center gap-2 rounded-xl bg-surface p-3 text-sm">
            <div className="flex-1"><p className="font-semibold">{f.place}</p><p className="text-muted">{f.day} · {dec(f.liters)} L · {brl(f.total)} · {brl(f.total / f.liters)}/L{f.odometer !== undefined ? ` · ${f.odometer} km` : ''}</p></div>
            <button aria-label={`Editar ${f.place}`} className="grid size-11 place-items-center" onClick={() => { setEditing(f.id); setForm({ place: f.place, day: f.day, liters: String(f.liters).replace('.', ','), total: String(f.total).replace('.', ','), odometer: f.odometer?.toString() ?? '' }) }}><Pencil size={17} /></button>
            <button aria-label={`Excluir ${f.place}`} className="grid size-11 place-items-center text-danger" onClick={() => { if (confirm('Excluir este abastecimento?')) { setData(d => ({ ...d, fills: d.fills.filter(x => x.id !== f.id) })); if (editing === f.id) { setEditing(null); setForm(EMPTY) } } }}><Trash2 size={17} /></button>
          </div>
        ))}
      </section>
      <div className="grid grid-cols-2 gap-2">
        <button onClick={exportJson} className="flex min-h-11 items-center justify-center gap-2 rounded-lg border border-line"><Download size={16} />Exportar JSON</button>
        <button onClick={() => file.current?.click()} className="flex min-h-11 items-center justify-center gap-2 rounded-lg border border-line"><Upload size={16} />Importar</button>
        <input ref={file} type="file" accept="application/json,.json" hidden onChange={e => importJson(e.target.files?.[0])} />
      </div>
      <details className="group rounded-xl bg-surface-2 px-3">
        <summary className="flex min-h-12 cursor-pointer list-none items-center gap-2 text-sm font-medium"><ShieldCheck size={18} className="text-ok" />Privacidade e dados</summary>
        <div className="space-y-2 pb-3 text-sm text-ink-2">
          <p>Gastos, datas, escolhas e a viagem em andamento ficam guardados só neste aparelho, sem senha. Quem usar o aparelho desbloqueado pode ver.</p>
          <p>O app não envia sua posição. Para desenhar o mapa, o aparelho baixa as imagens da região na tela dos servidores do OpenStreetMap ou da Esri.</p>
          <p>O arquivo exportado não é criptografado: envie só para quem você confia.</p>
          <button onClick={() => { if (confirm('Apagar gastos, escolhas, datas e viagem deste aparelho? Não dá para desfazer.')) { eraseAll(); location.reload() } }} className="flex min-h-11 items-center gap-2 font-medium text-danger"><Trash2 size={16} />Apagar tudo deste aparelho</button>
        </div>
      </details>
    </div>
  )
}
