import { useEffect, useMemo, useState, type ReactNode } from 'react'
import { AlertTriangle, BedDouble, Car, Clock, Fuel, Layers, Map as MapIcon, Menu, Moon, Route, Sun, Utensils, X } from 'lucide-react'
import MapView, { TILE_NAMES, type Focus, type Highlight, type TileName } from './components/MapView'
import { lunchOptions, type LunchOption } from './lib/lunch'
import { fuelOptions, lodgingOptions } from './lib/stops'
import { CITIES } from './data/lodging'
import { dayTiming } from './lib/timing'
import ItineraryPanel from './components/ItineraryPanel'
import AlertsPanel from './components/AlertsPanel'
import FuelTracker from './components/FuelTracker'
import LodgingPanel from './components/LodgingPanel'
import { hhmm, today } from './lib/sun'
import { CATEGORIES, PLANS, ROUTE_COLORS, planPoints, type Category, type Day, type DayNum, type PlanId, type Poi, type Waypoint } from './data/routeData'

// a viagem é calculada para 3 dias (os outros planos continuam nos dados, mas não aparecem)
const plan: PlanId = 'tres'
type Theme = 'claro' | 'escuro'
import { DEFAULT_DATA, useStored, type Data, type Settings } from './lib/storage'
import { useRoadRoutes } from './lib/osrm'

type Tab = 'mapa' | 'roteiro' | 'pousadas' | 'alertas' | 'veiculo'
const TABS = [['mapa', 'Mapa', MapIcon], ['roteiro', 'Roteiro', Route], ['pousadas', 'Pousadas', BedDouble], ['alertas', 'Alertas', AlertTriangle], ['veiculo', 'Gastos', Car]] as const
const allPoints = (days: Day[]) => days.flatMap(d => d.waypoints.map(p => p.coords))
// atalhos no mapa: cada botão liga/desliga um grupo de categorias
const GROUPS: { label: string; cats: Category[]; color: string; letter: string }[] = [
  { label: 'Alertas', cats: ['perigo', 'atencao'], color: CATEGORIES.atencao.color, letter: '!' },
  { label: 'Postos', cats: ['abastecimento'], color: CATEGORIES.abastecimento.color, letter: 'A' },
  { label: 'Pousadas', cats: ['pernoite'], color: CATEGORIES.pernoite.color, letter: 'P' },
  { label: 'Comida', cats: ['alimentacao'], color: CATEGORIES.alimentacao.color, letter: 'C' },
]

export default function App() {
  const [theme, setTheme] = useStored<Theme>('rs:theme', 'claro')
  const dark = theme === 'escuro'
  useEffect(() => {
    document.documentElement.classList.toggle('dark', dark)
    document.querySelector('meta[name=theme-color]')?.setAttribute('content', dark ? '#202124' : '#ffffff')
  }, [dark])
  const [settings, setSettings] = useStored<Settings>('rs:settings', { date: today(), speed: 70, stops: 1.25 })
  const [data, setData] = useStored<Data>('rs:data', DEFAULT_DATA)
  const [progress, setProgress] = useStored<Record<string, number>>('rs:progress', {})
  const days = PLANS[plan].days
  const [selected, setSelected] = useState<DayNum | 0>(0)
  const [tab, setTab] = useState<Tab>('mapa')
  const [open, setOpen] = useState(true)
  // começa só com o essencial; pousadas e restaurantes entram pelo menu Camadas
  const [layers, setLayers] = useState(new Set<Category>(['perigo', 'atencao', 'abastecimento']))
  const [menu, setMenu] = useState(false)
  const [tile, setTile] = useStored<TileName>('rs:tile', 'Mapa')
  const [next, setNext] = useState<Waypoint>()
  const [focus, setFocus] = useState<Focus>(() => ({ points: allPoints(days), nonce: 0 }))
  const routes = useRoadRoutes(days)

  const planPois = useMemo(() => planPoints(plan), [plan])
  const shownDays = selected ? days.filter(d => d.day === selected) : days
  const shownPois = planPois.filter(p => !selected || p.days.includes(selected))
  const lineOf = (d: Day) => routes[d.day]?.line ?? d.waypoints.map(p => p.coords)
  const lunchFor = (d: Day): LunchOption[] => lunchOptions(d, lineOf(d), planPois, settings)
  const hotelsFor = (d: Day): Poi[] => lodgingOptions(d, planPois, data.lodging ?? {})
  const hotelFor = (d: Day): Poi | undefined => hotelsFor(d)[0]
  const day = selected ? days[selected - 1] : undefined
  const lunch = useMemo(() => day ? lunchFor(day) : [], [day, routes, planPois, settings]) // eslint-disable-line react-hooks/exhaustive-deps
  const fuel = useMemo(() => day ? fuelOptions(day, lineOf(day), planPois, settings) : [], [day, routes, planPois, settings]) // eslint-disable-line react-hooks/exhaustive-deps
  const hotels = day ? hotelsFor(day) : []
  // um ponto pode aparecer em duas listas (posto com restaurante): fica só na primeira
  const seen = new Set<string>()
  const highlights: Highlight[] = (day ? [
    ...fuel.map((o, i) => ({ poi: o.poi, kind: 'posto' as const, n: i + 1, label: `Abastecer · ${o.poi.name}` })),
    ...lunch.map((o, i) => ({ poi: o.poi, kind: 'almoco' as const, n: i + 1, label: `Almoço · ${o.poi.name}` })),
    ...hotels.map((p, i) => ({ poi: p, kind: 'pernoite' as const, n: i + 1, label: `Pernoite · ${p.name}` })),
  ] : []).filter(h => !seen.has(h.poi.id) && !!seen.add(h.poi.id))
  const CARD = 400 // altura aproximada do cartão do dia sobre o mapa (com saída ideal, almoço e pernoite)
  const go = (points: Focus['points'], poiId?: string, padBottom = 0) => setFocus(f => ({ points, poiId, padBottom, nonce: f.nonce + 1 }))

  /** Mostra o dia no mapa: zoom suave no traçado do dia, com a pousada e o almoço. */
  function pickDay(n: DayNum | 0) {
    setSelected(n); setNext(undefined); setTab('mapa')
    if (!n) return go(allPoints(days))
    const d = days[n - 1], h = hotelFor(d)
    go([...lineOf(d), ...(h ? [h.coords] : [])], undefined, CARD)
  }
  /** Abre um ponto de destaque do dia (almoço ou pernoite) sem ligar camadas. */
  function focusStop(d: Day, p: Poi) {
    setSelected(d.day); setNext(undefined); setTab('mapa'); go([p.coords], p.id, CARD)
  }
  function focusPoi(p: Poi) {
    if (selected && !p.days.includes(selected)) setSelected(0)
    setLayers(l => new Set(l).add(p.category)); setTab('mapa'); go([p.coords], p.id)
  }
  function showNext(d: Day) {
    const w = d.waypoints[progress[`${plan}-${d.day}`] ?? 1]
    if (!w) return
    setSelected(d.day); setNext(w); setTab('mapa'); go([w.coords])
  }
  const groupOn = (cats: Category[]) => cats.some(c => layers.has(c))
  const toggleGroup = (cats: Category[]) => setLayers(l => { const n = new Set(l); const on = cats.some(c => n.has(c)); cats.forEach(c => on ? n.delete(c) : n.add(c)); return n })
  const panelTab: Tab = tab === 'mapa' ? 'roteiro' : tab // no desktop o mapa está sempre visível
  const roadCount = shownDays.filter(d => routes[d.day]).length

  const totalKm = days.reduce((s, d) => s + d.km, 0)
  const themeBtn = (
    <button aria-label={dark ? 'Modo claro' : 'Modo escuro'} title={dark ? 'Modo claro' : 'Modo escuro'} onClick={() => setTheme(dark ? 'claro' : 'escuro')} className="grid size-10 shrink-0 place-items-center rounded-full text-muted hover:bg-surface-2">{dark ? <Sun size={20} /> : <Moon size={20} />}</button>
  )
  const chip = (on: boolean) => `flex h-8 shrink-0 items-center gap-1.5 rounded-full px-3 text-sm font-medium shadow-float ${on ? 'bg-accent-soft text-accent' : 'bg-surface text-ink-2 hover:bg-surface-2'}`

  return (
    <div className="flex h-dvh flex-col bg-app text-ink md:flex-row">
      <aside className={`${tab === 'mapa' ? 'hidden' : 'flex'} order-1 min-h-0 flex-1 flex-col bg-app md:order-none md:w-[30%] md:min-w-96 md:max-w-lg md:flex-none md:shadow-float ${open ? 'md:z-10 md:flex' : 'md:hidden'}`}>
        <header className="flex items-center gap-2 px-4 pt-3">
          <div className="min-w-0 flex-1"><h1 className="text-[22px] font-normal">Rota Segura</h1><p className="text-sm text-muted">Brasília → João Pessoa · 3 dias · {totalKm.toLocaleString('pt-BR')} km</p></div>
          {themeBtn}
        </header>
        <nav className="mt-2 hidden border-b border-line px-2 md:flex">{TABS.slice(1).map(([id, label]) => <button key={id} onClick={() => setTab(id)} aria-current={panelTab === id} className={`-mb-px min-h-11 flex-1 border-b-[3px] text-sm font-medium ${panelTab === id ? 'border-accent text-accent' : 'border-transparent text-muted hover:text-ink'}`}>{label}</button>)}</nav>
        <div className="min-h-0 flex-1 overflow-y-auto p-4">
          {panelTab === 'pousadas' && <LodgingPanel plan={plan} chosen={data.lodging ?? {}}
            choose={(c, id) => setData(d => ({ ...d, lodging: { ...d.lodging, [c]: id } }))}
            onFocus={id => { const p = planPois.find(x => x.id === id); if (p) focusPoi(p) }} />}
          {panelTab === 'roteiro' && <ItineraryPanel settings={settings} setSettings={setSettings} chosen={data.lodging ?? {}} onLodging={() => setTab('pousadas')} plan={plan} days={days} routes={routes} selected={selected}
            onFocusDay={d => pickDay(d.day)} onFocusPoi={focusPoi} lunchFor={lunchFor} fuelFor={d => fuelOptions(d, lineOf(d), planPois, settings)} hotelsFor={hotelsFor} onFocusStop={focusStop}
            progress={progress} setProgress={(day, i) => { setProgress(s => ({ ...s, [`${plan}-${day}`]: i })); setNext(undefined) }} onNext={showNext} />}
          {panelTab === 'alertas' && <AlertsPanel pois={planPois} onFocusPoi={focusPoi} checks={data.checks}
            toggle={i => setData(d => ({ ...d, checks: d.checks.includes(i) ? d.checks.filter(x => x !== i) : [...d.checks, i] }))} />}
          {panelTab === 'veiculo' && <FuelTracker data={data} setData={setData} totalKm={totalKm} />}
        </div>
      </aside>

      <main className={`${tab === 'mapa' ? 'flex-1' : 'hidden md:block md:flex-1'} relative isolate min-h-0`}>
        <MapView days={days} selected={selected} highlights={highlights} pois={shownPois} layers={layers} routes={routes} focus={focus} next={next} tile={tile} dark={dark} />
        <div className="pointer-events-none absolute inset-x-0 top-0 z-[1000] space-y-2.5 p-3">
          <div className="flex items-start gap-2">
            {/* cartão no estilo da barra de busca do Google Maps */}
            <div className="pointer-events-auto flex h-12 min-w-0 flex-1 items-center gap-1 rounded-full bg-surface pr-1 pl-1 shadow-float md:max-w-md md:flex-none">
              <button aria-label={open ? 'Recolher painel' : 'Abrir painel'} onClick={() => setOpen(!open)} className="hidden size-10 shrink-0 place-items-center rounded-full text-muted hover:bg-surface-2 md:grid"><Menu size={20} /></button>
              <span className="grid size-10 shrink-0 place-items-center md:hidden"><Route size={20} className="text-accent" /></span>
              <div className="min-w-0 flex-1 leading-tight md:pr-3"><p className="truncate text-[15px]">Brasília → João Pessoa</p><p className="truncate text-xs text-muted">{selected ? `Dia ${selected} · ${days[selected - 1].title}` : `3 dias · ${totalKm.toLocaleString('pt-BR')} km`}</p></div>
              <span className="md:hidden">{themeBtn}</span>
            </div>
            <div className="relative pointer-events-auto ml-auto">
              <button aria-label="Tipo de mapa" aria-expanded={menu} onClick={() => setMenu(!menu)} className={`grid size-12 place-items-center rounded-full shadow-float ${menu ? 'bg-accent-soft text-accent' : 'bg-surface text-muted hover:bg-surface-2'}`}><Layers size={20} /></button>
              {menu && (
                <div className="absolute right-0 mt-2 w-56 rounded-2xl bg-surface p-3 shadow-float">
                  <p className="mb-2 text-sm font-medium">Tipo de mapa</p>
                  <div className="grid grid-cols-2 gap-2">{TILE_NAMES.map(t => (
                    <button key={t} aria-pressed={tile === t} onClick={() => { setTile(t); setMenu(false) }} className={`flex flex-col items-center gap-1 text-xs ${tile === t ? 'text-accent' : 'text-muted'}`}>
                      <span className={`block h-14 w-full rounded-xl ring-2 ${tile === t ? 'ring-accent' : 'ring-transparent'}`} style={{ background: t === 'Satélite' ? 'linear-gradient(135deg,#3b5d3a,#7a8f5a 50%,#2f4a5e)' : dark ? 'linear-gradient(135deg,#2b2d31,#3c4043 50%,#1f3a52)' : 'linear-gradient(135deg,#f1f3f4,#e2f0d9 50%,#aadaff)' }} />{t}
                    </button>))}</div>
                  <div className="mt-3 flex items-center justify-between border-t border-line pt-2 text-sm">Modo escuro
                    <button role="switch" aria-checked={dark} onClick={() => setTheme(dark ? 'claro' : 'escuro')} className={`relative h-6 w-10 rounded-full ${dark ? 'bg-accent' : 'bg-surface-3'}`}><span className={`absolute top-1 size-4 rounded-full bg-white shadow transition-all ${dark ? 'left-5' : 'left-1'}`} /></button>
                  </div>
                  {roadCount < shownDays.length && <p className="mt-2 text-xs text-subtle">Linha pontilhada = ligação reta (traçado das rodovias indisponível).</p>}
                </div>
              )}
            </div>
          </div>
          {/* uma fileira de chips: dias e o que mostrar no mapa */}
          <div className="no-scrollbar pointer-events-auto -mx-3 flex gap-2 overflow-x-auto px-3 pb-1">
            {([0, ...days.map(d => d.day)] as const).map(n => <button key={n} aria-pressed={selected === n} onClick={() => pickDay(n)} className={chip(selected === n)}>{n ? `Dia ${n}` : 'Todos'}</button>)}
            <span className="my-1 w-px shrink-0 bg-line" />
            {GROUPS.map(g => { const on = groupOn(g.cats); return (
              <button key={g.label} aria-pressed={on} onClick={() => toggleGroup(g.cats)} className={chip(on)}>
                <span className="pin size-4 !border-0 !text-[9px] !shadow-none" style={{ background: on ? g.color : 'var(--subtle)' }}>{g.letter}</span>{g.label}
              </button>) })}
          </div>
        </div>

        {day && (
          <section aria-label={`Resumo do dia ${day.day}`} className="absolute inset-x-3 bottom-3 z-[1000] max-h-[45%] overflow-y-auto rounded-2xl md:max-h-[calc(100%-170px)] bg-surface p-4 shadow-float md:right-auto md:w-96">
            <div className="flex items-start gap-3">
              <span className="grid size-8 shrink-0 place-items-center rounded-full text-sm font-bold text-white" style={{ background: ROUTE_COLORS[day.day] }}>{day.day}</span>
              <div className="min-w-0 flex-1">
                <h2 className="truncate font-medium">{day.title}</h2>
                <p className="text-sm text-muted">{day.km} km · {hhmm(dayTiming(day, settings).drive)} de estrada com paradas</p>
              </div>
              <button aria-label="Ver todos os dias" onClick={() => pickDay(0)} className="grid size-8 shrink-0 place-items-center rounded-full text-muted hover:bg-surface-2"><X size={18} /></button>
            </div>
            {(() => { const t = dayTiming(day, settings); return (
              <div className="mt-3 flex items-center gap-3 rounded-xl bg-accent-soft px-3 py-2">
                <Clock size={18} className="shrink-0 text-accent" />
                <div className="min-w-0 flex-1 leading-tight">
                  <p className="text-xs text-accent">Saída ideal</p>
                  <p className="font-medium">~{hhmm(t.ideal)} <span className="text-sm font-normal text-muted">→ chegada ~{hhmm(t.idealArrival)}</span></p>
                  <p className="text-xs text-muted">Sol {hhmm(t.rise)}–{hhmm(t.set)}{t.idealDark ? ` · ~${t.idealDark} min no escuro, de madrugada` : ' · tudo na luz do dia'}</p>
                </div>
              </div>) })()}
            <StopList title="Abastecer · espalhados no dia" icon={<Fuel size={13} />} color="#1e8e3e" items={fuel.map(o => ({ poi: o.poi, right: `~${hhmm(o.eta)}` }))} onPick={p => focusStop(day, p)} />
            <StopList title="Almoço · passando entre ~11h e 13h30" icon={<Utensils size={13} />} color="#e8710a" items={lunch.map(o => ({ poi: o.poi, right: `~${hhmm(o.eta)}` }))} onPick={p => focusStop(day, p)} />
            {day.night
              ? <StopList title={`Pernoite · ${CITIES[day.night]}`} icon={<BedDouble size={13} />} color="#a142f4" items={hotels.map(p => ({ poi: p, sub: p.badge }))} onPick={p => focusStop(day, p)} />
              : <><p className="mt-3 mb-1 flex items-center gap-1.5 text-xs font-medium text-muted"><BedDouble size={13} />Fim da viagem</p><p className="px-1 text-sm">Chegada em {day.waypoints[day.waypoints.length - 1].name}.</p></>}
          </section>
        )}
      </main>

      <nav className="order-2 grid grid-cols-5 bg-surface pt-1.5 pb-[max(.5rem,env(safe-area-inset-bottom))] shadow-[0_-1px_3px_rgb(60_64_67/.15)] md:hidden">
        {TABS.map(([id, label, Icon]) => <button key={id} onClick={() => setTab(id)} aria-current={tab === id} className={`flex flex-col items-center gap-1 text-xs font-medium ${tab === id ? 'text-ink' : 'text-muted'}`}>
          <span className={`grid h-8 w-14 place-items-center rounded-full ${tab === id ? 'bg-accent-soft text-accent' : ''}`}><Icon size={20} strokeWidth={tab === id ? 2.25 : 1.75} /></span>{label}
        </button>)}
      </nav>
    </div>
  )
}

/** Uma seção do cartão do dia: até 3 opções numeradas (abastecer, almoço ou pernoite). */
function StopList({ title, icon, color, items, onPick }: { title: string; icon: ReactNode; color: string; items: { poi: Poi; right?: string; sub?: string }[]; onPick: (p: Poi) => void }) {
  return (
    <>
      <p className="mt-3 mb-1 flex items-center gap-1.5 text-xs font-medium text-muted">{icon}{title}</p>
      <ul>
        {items.map(({ poi, right, sub }, i) => (
          <li key={poi.id}><button onClick={() => onPick(poi)} className="flex min-h-11 w-full items-center gap-3 rounded-lg px-1 text-left hover:bg-surface-2">
            <span className="grid size-6 shrink-0 place-items-center rounded-full text-xs font-bold text-white" style={{ background: color }}>{i + 1}</span>
            <span className="min-w-0 flex-1"><span className="block truncate text-sm">{poi.name}</span><span className="block truncate text-xs text-muted">{sub ?? poi.place}</span></span>
            {right && <span className="shrink-0 text-xs text-muted">{right}</span>}
          </button></li>
        ))}
        {items.length < 3 && <li className="py-1 text-xs text-subtle">{items.length ? `Só ${items.length === 1 ? 'essa opção' : 'essas opções'} por enquanto.` : 'Nenhuma opção cadastrada neste trecho ainda.'} Mais opções chegam com a busca no OpenStreetMap.</li>}
      </ul>
    </>
  )
}
