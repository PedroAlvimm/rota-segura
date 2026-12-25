import { useEffect, useMemo, useRef, useState, type ReactNode } from 'react'
import { AlertTriangle, BedDouble, Car, ChevronDown, Download, Fuel, Layers, LocateFixed, Map as MapIcon, Menu, Moon, Navigation, Route, Sun, Utensils, X } from 'lucide-react'
import MapView, { TILE_NAMES, type Focus, type Highlight, type TileName } from './components/MapView'
import { lunchOptions, type LunchOption } from './lib/lunch'
import { fuelOptions, lodgingOptions } from './lib/stops'
import { buildTrack, customBackups, customPoints, customRoutes, nightAt, nightName, readNights, replan, setNight, withStops, type Nights } from './lib/replan'
import { dayTiming } from './lib/timing'
import ItineraryPanel from './components/ItineraryPanel'
import AlertsPanel from './components/AlertsPanel'
import FuelTracker from './components/FuelTracker'
import LodgingPanel from './components/LodgingPanel'
import { useInstall } from './lib/install'
import TripCard from './components/TripCard'
import { useAwake, useGps, useNow } from './lib/geo'
import { dayForDate, poisOnRoute, readTrip, tripStatus, type Trip } from './lib/trip'
import { hhmm, today } from './lib/sun'
import { CATEGORIES, PLANS, ROUTE_COLORS, planPoints, type Category, type Day, type DayNum, type PlanId, type Poi, type Waypoint } from './data/routeData'

type Theme = 'claro' | 'escuro'
import { DEFAULT_DATA, load, oneOf, readData, readProgress, readSettings, useStored, type Data, type Settings } from './lib/storage'
import Departure from './components/Departure'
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
  const [theme, setTheme] = useStored<Theme>('rs:theme', 'claro', oneOf<Theme>('claro', 'escuro'))
  const dark = theme === 'escuro'
  useEffect(() => {
    document.documentElement.classList.toggle('dark', dark)
    document.querySelector('meta[name=theme-color]')?.setAttribute('content', dark ? '#202124' : '#ffffff')
  }, [dark])
  const [settings, setSettings] = useStored<Settings>('rs:settings', { date: today(), speed: 70, stops: 1.25 }, readSettings)
  const [plan, setPlan] = useStored<PlanId>('rs:plan', 'morro', oneOf<PlanId>('tres', 'morro'))
  const [data, setData] = useStored<Data>('rs:data', DEFAULT_DATA, readData)
  const [progress, setProgress] = useStored<Record<string, number>>('rs:progress', {}, readProgress)
  // `base` é o plano escolhido; `days` é ele com as noites que mudaram no caminho
  const [nights, setNights] = useStored<Nights>('rs:nights', {}, readNights)
  const base = PLANS[plan].days, baseRoutes = useRoadRoutes(base)
  const planned = useMemo(() => replan(base, nights, settings) ?? base, [base, nights, settings])
  const custom = planned !== base
  const track = useMemo(() => buildTrack(base, baseRoutes), [base, baseRoutes])
  const planPois = useMemo(() => custom ? customPoints(planned, track) : planPoints(plan), [custom, planned, track, plan])
  const days = useMemo(() => custom ? withStops(planned, planPois) : base, [custom, planned, planPois, base])
  const routes = useMemo(() => custom ? customRoutes(planned, track, baseRoutes) : baseRoutes, [custom, planned, track, baseRoutes])
  const [picked, setSelected] = useState<DayNum | 0>(() => load<Trip | null>('rs:trip', null, readTrip)?.day ?? 0) // reabriu no meio da viagem: volta direto para ela
  const selected = days.some(d => d.day === picked) ? picked : 0 // a rota refeita pode ter menos dias
  const [tab, setTab] = useState<Tab>('mapa')
  const [open, setOpen] = useState(true)
  // começa só com o essencial; pousadas e restaurantes entram pelo menu Camadas
  const [layers, setLayers] = useState(new Set<Category>(['perigo', 'atencao', 'abastecimento']))
  const [menu, setMenu] = useState(false)
  const [tile, setTile] = useStored<TileName>('rs:tile', 'Mapa', oneOf(...TILE_NAMES))
  const [next, setNext] = useState<Waypoint>()
  const [focus, setFocus] = useState<Focus>(() => ({ points: allPoints(days), nonce: 0 }))

  // girou o aparelho: enquadra de novo o que estava em foco
  useEffect(() => {
    const mq = matchMedia('(orientation: portrait)')
    const refit = () => setFocus(f => ({ ...f, nonce: f.nonce + 1 }))
    mq.addEventListener('change', refit)
    return () => mq.removeEventListener('change', refit)
  }, [])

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

  // viagem em andamento: GPS, relógio e comparação com o plano
  const [trip, setTrip] = useStored<Trip | null>('rs:trip', null, readTrip)
  const [follow, setFollow] = useState(!!trip)
  const { fix, state: gps, retry } = useGps(!!trip)
  useAwake(!!trip)
  const clock = useNow(!!trip)
  const tripDay = trip ? days.find(d => d.day === trip.day) : undefined
  const tripRoad = !!trip && !!routes[trip.day]
  const lastKm = useRef<number>(undefined)
  const places = useMemo(() => tripDay ? poisOnRoute(tripDay, lineOf(tripDay), planPois) : [], [tripDay, routes, planPois]) // eslint-disable-line react-hooks/exhaustive-deps
  const now = Math.max(clock, fix?.at ?? 0)
  const live = trip && tripDay && fix ? tripStatus(tripDay, lineOf(tripDay), tripRoad, settings, trip, fix, places, now, lastKm.current) : undefined
  useEffect(() => {
    if (!live || live.offRoute) return
    lastKm.current = live.km
    if (trip && !trip.from) setTrip({ ...trip, from: { km: live.km, at: now } })
  }, [live?.km, live?.offRoute]) // eslint-disable-line react-hooks/exhaustive-deps
  // vibra uma vez ao chegar a 10 km de cada alerta
  const near = live && !live.offRoute ? live.ahead.find(o => (o.poi.category === 'perigo' || o.poi.category === 'atencao') && o.dist <= 10)?.poi.id : undefined
  useEffect(() => { if (near) navigator.vibrate?.([200, 100, 200]) }, [near])
  function startTrip(n: DayNum) {
    if (trip && trip.day !== n && !confirm(`Encerrar o Dia ${trip.day} e iniciar o Dia ${n}?`)) return
    if (trip?.day !== n) { setTrip({ plan, day: n, start: Date.now() }); lastKm.current = undefined }
    setMini(false); pickDay(n); setFollow(true)
  }
  /** Troca entre 3 e 4 dias: as partidas escolhidas valem só para o plano em que foram feitas. */
  function changePlan(p: PlanId) {
    if (p === plan) return
    if (trip && !confirm('Trocar o plano encerra a viagem em andamento. Continuar?')) return
    setTrip(null); lastKm.current = undefined
    setPlan(p); setNights({}); setSettings(s => ({ ...s, departs: {} })); setSelected(0); setNext(undefined)
    go(allPoints(PLANS[p].days))
  }
  /** Muda onde dormem: os dias seguintes são refeitos, então saem as partidas e o progresso deles. */
  function applyNights(n: Nights) {
    const changed = Object.keys(n).map(Number), last = changed.length ? Math.max(...changed) : Math.min(...Object.keys(nights).map(Number)) - 1
    const result = replan(base, n, settings)
    if (!result) return alert('Não dá para montar a rota com essa parada. Escolha outra cidade.')
    if (trip && !confirm('Mudar a rota encerra a viagem em andamento. Continuar?')) return
    setTrip(null); lastKm.current = undefined
    setNights(n)
    setSettings(s => ({ ...s, departs: Object.fromEntries(Object.entries(s.departs ?? {}).filter(([d]) => +d <= last)) }))
    setProgress(s => Object.fromEntries(Object.entries(s).filter(([k]) => !k.startsWith(`${plan}-`) || +k.split('-')[1] < last)))
    setSelected(0); setNext(undefined); go(allPoints(result))
  }
  /** Botão da viagem ao vivo: termina o dia na posição atual do GPS. */
  function sleepHere() {
    const n = trip && fix && nightAt(track, fix.coords)
    if (!n || !replan(base, setNight(days, trip.day, n), settings)) return alert('Não deu para usar esta posição. Escolha a cidade em Roteiro.')
    applyNights(setNight(days, trip.day, n)); setTab('roteiro')
  }
  const depart = (n: DayNum, hour?: number) => setSettings(s => { const d = { ...s.departs }; if (hour === undefined) delete d[n]; else d[n] = hour; return { ...s, departs: d } })
  function endTrip() {
    if (!confirm('Encerrar o acompanhamento da viagem?')) return
    setTrip(null); lastKm.current = undefined
    if (trip) pickDay(trip.day)
  }

  // um ponto pode aparecer em duas listas (posto com restaurante): fica só na primeira
  const seen = new Set<string>()
  const highlights: Highlight[] = (day ? [
    ...fuel.map((o, i) => ({ poi: o.poi, kind: 'posto' as const, n: i + 1, label: `Abastecer · ${o.poi.name}` })),
    ...lunch.map((o, i) => ({ poi: o.poi, kind: 'almoco' as const, n: i + 1, label: `Almoço · ${o.poi.name}` })),
    ...hotels.map((p, i) => ({ poi: p, kind: 'pernoite' as const, n: i + 1, label: `Pernoite · ${p.name}` })),
  ] : []).filter(h => !seen.has(h.poi.id) && !!seen.add(h.poi.id))
  const { show: canInstall, ready: installReady, install } = useInstall()
  const [mini, setMini] = useState(false) // cartão do dia recolhido: sobra mais mapa no celular
  const mapBox = useRef<HTMLElement>(null)
  const cardPad = (small = mini) => small ? 90 : 400 // altura aproximada do cartão do dia; o mapa limita ao espaço real
  const go = (points: Focus['points'], poiId?: string, padBottom = 0) => { setFollow(false); setFocus(f => ({ points, poiId, padBottom, nonce: f.nonce + 1 })) }

  /** Mostra o dia no mapa: zoom suave no traçado do dia, com a pousada e o almoço. */
  function pickDay(n: DayNum | 0) {
    setSelected(n); setNext(undefined); setTab('mapa')
    if (!n) return go(allPoints(days))
    const d = days[n - 1], h = hotelFor(d)
    go([...lineOf(d), ...(h ? [h.coords] : [])], undefined, cardPad())
  }
  function toggleMini() {
    setMini(!mini)
    if (selected && !(trip?.day === selected)) go(lineOf(days[selected - 1]), undefined, cardPad(!mini))
  }
  /** Abre um ponto de destaque do dia (almoço ou pernoite) sem ligar camadas. */
  function focusStop(d: Day, p: Poi) {
    setSelected(d.day); setNext(undefined); setTab('mapa')
    // mapa estreito (celular e tablet): recolhe o cartão para caber o balão do lugar
    const small = mini || (mapBox.current?.clientWidth ?? 0) < 768
    setMini(small); go([p.coords], p.id, cardPad(small))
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
  const chip = (on: boolean) => `flex h-8 shrink-0 items-center gap-1.5 rounded-full px-3 pointer-coarse:h-10 text-sm font-medium shadow-float ${on ? 'bg-accent-soft text-accent' : 'bg-surface text-ink-2 hover:bg-surface-2'}`

  return (
    <div className="flex h-dvh flex-col bg-app pr-[env(safe-area-inset-right)] text-ink short:flex-row tab:flex-row">
      <aside className={`${tab === 'mapa' ? 'hidden' : 'flex'} order-1 min-h-0 min-w-0 flex-1 flex-col bg-app tab:order-none tab:w-80 tab:lg:w-[30%] tab:lg:min-w-96 tab:lg:max-w-lg tab:flex-none tab:shadow-float ${open ? 'tab:z-10 tab:flex' : 'tab:hidden'}`}>
        <header className="flex items-center gap-2 px-4 pt-[max(.75rem,env(safe-area-inset-top))]">
          <div className="min-w-0 flex-1"><h1 className="text-[22px] font-normal">Rota Segura</h1><p className="truncate text-sm text-muted tab:max-lg:text-xs">Brasília → João Pessoa · {days.length} dias · {totalKm.toLocaleString('pt-BR')} km</p></div>
          {themeBtn}
        </header>
        <nav className="mt-2 hidden border-b border-line px-2 tab:flex">{TABS.slice(1).map(([id, label]) => <button key={id} onClick={() => setTab(id)} aria-current={panelTab === id} className={`-mb-px min-h-11 flex-1 border-b-[3px] text-sm font-medium ${panelTab === id ? 'border-accent text-accent' : 'border-transparent text-muted hover:text-ink'}`}>{label}</button>)}</nav>
        <div className="min-h-0 flex-1 overflow-y-auto p-4">
          {panelTab === 'pousadas' && <LodgingPanel days={days} pois={planPois} backups={custom ? customBackups(days) : PLANS[plan].backups} chosen={data.lodging ?? {}}
            choose={(c, id) => setData(d => ({ ...d, lodging: { ...d.lodging, [c]: id } }))}
            onFocus={id => { const p = planPois.find(x => x.id === id); if (p) focusPoi(p) }} />}
          {panelTab === 'roteiro' && <ItineraryPanel settings={settings} setSettings={setSettings} onLodging={() => setTab('pousadas')} plan={plan} onPlan={changePlan} onDepart={depart} base={base} findNight={c => nightAt(track, c)} onNights={applyNights} days={days} selected={selected}
            onFocusDay={d => pickDay(d.day)} onFocusPoi={focusPoi} lunchFor={lunchFor} fuelFor={d => fuelOptions(d, lineOf(d), planPois, settings)} hotelsFor={hotelsFor} onFocusStop={focusStop} tripDay={trip?.day} onStart={startTrip}
            progress={progress} setProgress={(day, i) => { setProgress(s => ({ ...s, [`${plan}-${day}`]: i })); setNext(undefined) }} onNext={showNext} />}
          {panelTab === 'alertas' && <AlertsPanel pois={planPois} onFocusPoi={focusPoi} checks={data.checks}
            toggle={i => setData(d => ({ ...d, checks: d.checks.includes(i) ? d.checks.filter(x => x !== i) : [...d.checks, i] }))} />}
          {panelTab === 'veiculo' && <FuelTracker data={data} setData={setData} totalKm={totalKm} />}
        </div>
      </aside>

      <main ref={mapBox} className={`${tab === 'mapa' ? 'flex-1' : 'hidden tab:block tab:flex-1'} @container relative isolate min-h-0 min-w-0`}>
        <MapView me={fix} follow={follow} followPad={cardPad()} onDrag={() => setFollow(false)} days={days} selected={selected} highlights={highlights} pois={shownPois} layers={layers} routes={routes} focus={focus} next={next} tile={tile} dark={dark} />
        <div className="pointer-events-none absolute inset-x-0 top-0 z-[1000] space-y-2.5 p-3 pt-[max(.75rem,env(safe-area-inset-top))]">
          <div className="flex items-start gap-2">
            {/* cartão no estilo da barra de busca do Google Maps */}
            <div className="pointer-events-auto flex h-12 min-w-0 flex-1 items-center gap-1 rounded-full bg-surface pr-1 pl-1 shadow-float tab:max-w-md tab:flex-none">
              <button aria-label={open ? 'Recolher painel' : 'Abrir painel'} onClick={() => setOpen(!open)} className="hidden size-10 shrink-0 place-items-center rounded-full text-muted hover:bg-surface-2 tab:grid"><Menu size={20} /></button>
              <span className="grid size-10 shrink-0 place-items-center tab:hidden"><Route size={20} className="text-accent" /></span>
              <div className="min-w-0 flex-1 leading-tight tab:pr-3"><p className="truncate text-[15px]">Brasília → João Pessoa</p><p className="truncate text-xs text-muted">{selected ? `Dia ${selected} · ${days[selected - 1].title}` : `${days.length} dias · ${totalKm.toLocaleString('pt-BR')} km`}</p></div>
              <span className="tab:hidden">{themeBtn}</span>
            </div>
            {trip && <button aria-label="Seguir minha posição" aria-pressed={follow} onClick={() => { setSelected(trip.day); setNext(undefined); setFocus(f => ({ ...f, poiId: undefined, nonce: f.nonce + 1 })); setFollow(true) }} className={`pointer-events-auto ml-auto grid size-12 shrink-0 place-items-center rounded-full shadow-float ${follow ? 'bg-accent text-on-accent' : 'bg-surface text-accent hover:bg-surface-2'}`}><LocateFixed size={20} /></button>}
            <div className={`pointer-events-auto relative ${trip ? '' : 'ml-auto'}`}>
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

        {!trip && !day && (
          <div className="pointer-events-none absolute inset-x-0 bottom-8 z-[1000] flex flex-col items-center gap-3">
            {canInstall && <button onClick={() => installReady ? install() : setTab('roteiro')} className="pointer-events-auto flex min-h-11 items-center gap-2 rounded-full bg-surface px-5 text-sm font-medium text-accent shadow-float tab:hidden"><Download size={16} />Instalar no celular</button>}
            <button onClick={() => startTrip(dayForDate(days, settings))} className="pointer-events-auto flex min-h-12 items-center gap-2 rounded-full bg-accent px-6 font-medium whitespace-nowrap text-on-accent shadow-float"><Navigation size={18} />Iniciar viagem</button>
          </div>
        )}
        {day && (
          <section aria-label={trip?.day === day.day ? 'Viagem em andamento' : `Resumo do dia ${day.day}`} className={`${mini ? trip?.day === day.day ? 'short:w-72' : 'short:w-60' : 'short:w-80'} absolute inset-x-3 bottom-3 z-[1000] max-h-[45%] overflow-y-auto overscroll-contain rounded-2xl bg-surface p-4 shadow-float @3xl:right-auto @3xl:max-h-[calc(100%-170px)] @3xl:w-96 short:right-auto short:max-h-[calc(100%-8rem)]`}>
            {trip?.day === day.day ? <TripCard day={day} status={live} gps={gps} speed={fix?.speed ?? null} stale={fix ? (now - fix.at) / 60000 : 0} road={tripRoad} mini={mini} onMini={toggleMini} onEnd={endTrip} onRetry={retry} onPick={p => focusStop(day, p)} onReplan={() => live && setTrip({ ...trip, base: { km: live.km, at: now } })} onSleep={sleepHere} /> : <>
            <div className="flex items-start gap-3">
              <span className="grid size-8 shrink-0 place-items-center rounded-full text-sm font-bold text-white" style={{ background: ROUTE_COLORS[day.day] }}>{day.day}</span>
              <div className="min-w-0 flex-1">
                <h2 className={`font-medium ${mini ? 'leading-tight' : 'truncate'}`}>{day.title}</h2>
                <p className={`text-sm text-muted ${mini ? 'truncate short:hidden' : ''}`}>{day.km} km · {hhmm(dayTiming(day, settings).drive)} de estrada com paradas</p>
              </div>
              <button aria-label={mini ? 'Expandir resumo do dia' : 'Recolher resumo do dia'} aria-expanded={!mini} onClick={toggleMini} className="grid size-10 shrink-0 place-items-center rounded-full text-muted hover:bg-surface-2"><ChevronDown size={20} className={`transition ${mini ? 'rotate-180' : ''}`} /></button>
              <button aria-label="Ver todos os dias" onClick={() => pickDay(0)} className="-ml-2 grid size-10 shrink-0 place-items-center rounded-full text-muted hover:bg-surface-2"><X size={18} /></button>
            </div>
            {!mini && <>
            <button onClick={() => startTrip(day.day)} className="mt-3 flex min-h-11 w-full items-center justify-center gap-2 rounded-full bg-accent font-medium text-on-accent"><Navigation size={16} />Iniciar o Dia {day.day}</button>
            <div className="mt-3"><Departure day={day} t={dayTiming(day, settings)} onChange={h => depart(day.day, h)} /></div>
            <StopList title="Abastecer · espalhados no dia" icon={<Fuel size={13} />} color="#1e8e3e" items={fuel.map(o => ({ poi: o.poi, right: `~${hhmm(o.eta)}` }))} onPick={p => focusStop(day, p)} />
            <StopList title="Almoço · passando entre ~11h e 13h30" icon={<Utensils size={13} />} color="#e8710a" items={lunch.map(o => ({ poi: o.poi, right: `~${hhmm(o.eta)}` }))} onPick={p => focusStop(day, p)} />
            {nightName(day)
              ? <StopList title={`Pernoite · ${nightName(day)}`} icon={<BedDouble size={13} />} color="#a142f4" items={hotels.map(p => ({ poi: p, sub: p.badge }))} onPick={p => focusStop(day, p)} />
              : <><p className="mt-3 mb-1 flex items-center gap-1.5 text-xs font-medium text-muted"><BedDouble size={13} />Fim da viagem</p><p className="px-1 text-sm">Chegada em {day.waypoints[day.waypoints.length - 1].name}.</p></>}
            </>}
            </>}
          </section>
        )}
      </main>

      <nav className="order-2 grid grid-cols-5 bg-surface pt-1.5 pb-[max(.5rem,env(safe-area-inset-bottom))] shadow-[0_-1px_3px_rgb(60_64_67/.15)] short:order-first short:w-[calc(5rem+env(safe-area-inset-left))] short:shrink-0 short:grid-cols-1 short:content-evenly short:pl-[env(safe-area-inset-left)] tab:hidden">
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
