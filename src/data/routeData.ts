import { byCity, CITIES, LODGES, type CityKey } from './lodging'
import osm from './osmPlaces.json'
export type Category = 'pernoite' | 'abastecimento' | 'alimentacao' | 'atencao' | 'perigo'
export type LatLng = [number, number]
export type PlanId = 'tres' | 'capim' | 'morro'
export type DayNum = 1 | 2 | 3 | 4 | 5 | 6 // 5 e 6 só quando a rota é refeita no caminho

export const CATEGORIES: Record<Category, { label: string; color: string; letter: string }> = {
  pernoite: { label: 'Pernoite', color: '#a142f4', letter: 'P' },
  abastecimento: { label: 'Abastecimento', color: '#1e8e3e', letter: 'A' },
  alimentacao: { label: 'Alimentação', color: '#e8710a', letter: 'C' },
  atencao: { label: 'Atenção / Anel Viário', color: '#f29900', letter: '!' },
  perigo: { label: 'Perigo / Não Parar', color: '#d93025', letter: '✕' },
}
export const ROUTE_COLORS: Record<DayNum, string> = { 1: '#1a73e8', 2: '#12b5cb', 3: '#7e57c2', 4: '#34a853', 5: '#c2185b', 6: '#6d4c41' }

export interface Poi {
  id: string; name: string; category: Category; place: string; coords: LatLng
  description: string; badge?: string; approx?: boolean; phone?: string
  days: DayNum[]; url?: string; osm?: boolean; hours?: string
}

/** Hospedagens e lugares para comer do OpenStreetMap ao longo da rota (gerado por scripts/fetch-osm.mjs). */
export interface OsmPlace { id: string; name: string; kind: string; cat: 'pernoite' | 'alimentacao' | 'abastecimento'; coords: LatLng; brand?: string; phone?: string; hours?: string; cuisine?: string; place?: string; plans: Partial<Record<PlanId, DayNum[]>> }
export const OSM_DATE: string = osm.date
export const OSM_PLACES = osm.places as unknown as OsmPlace[]
const near = (a: LatLng, b: LatLng) => Math.abs(a[0] - b[0]) < 0.001 && Math.abs(a[1] - b[1]) < 0.001 // ~100 m

export const POIS: Poi[] = [
  // Dia 1
  { id: 'formosa', name: 'Travessia de Formosa', category: 'atencao', place: 'BR-020 · Formosa (GO)', coords: [-15.537, -47.334], description: 'Obras na travessia urbana. Reduza e siga a sinalização provisória.', badge: 'Obras', approx: true, days: [1] },
  { id: 'simolandia', name: 'Posto BR Simolândia', category: 'abastecimento', place: 'BR-020 · Simolândia (GO)', coords: [-14.4617, -46.4788], description: 'Segundo o autor dos vídeos, mais barato; fica no sentido Brasília (exige retorno). Posição aproximada: usa a do Auto Posto DDD, vizinho e confirmado.', badge: 'Combustível mais barato', approx: true, days: [1] },
  { id: 'rosario', name: 'Posto Rosário', category: 'abastecimento', place: 'BR-020 km 312 · divisa GO/BA', coords: [-13.953289, -46.198060], description: 'Melhores banheiros e lanchonete, porém combustível mais caro. 24h.', badge: 'Melhor estrutura', phone: '+55 62 3481-4180', days: [1] },
  { id: 'italia', name: 'Posto Nova Itália', category: 'perigo', place: 'BR-349 km 226 · entre Rosário e Correntina (BA)', coords: [-13.616910, -45.273967], description: 'O roteiro de referência manda não abastecer aqui por desconfiança sobre o combustível. É uma recomendação do roteiro, não verificada. Confira se é o posto citado como "Posto Itália".', badge: 'Evitar', days: [1] },
  { id: 'panela', name: 'Restaurante Panela de Barro', category: 'alimentacao', place: 'Santa Maria da Vitória (BA)', coords: [-13.398735, -44.202442], description: 'Abre só no almoço (~10h45 às 14h). Saindo cedo, você chega depois: não conte com ele para o jantar.', badge: 'Só almoço', days: [1, 2] },
  { id: 'precioso', name: 'Precioso do Oeste (churrascaria)', category: 'alimentacao', place: 'Santa Maria da Vitória (BA)', coords: [-13.398972, -44.203072], description: 'Das 6h às 22h: serve para jantar e café.', badge: 'Jantar', phone: '+55 77 99117-5943', days: [1, 2] },
  { id: 'preciosoposto', name: 'Auto Posto Precioso do Oeste I', category: 'abastecimento', place: 'Correntina (BA)', coords: [-13.351256, -44.642344], description: '24h. Abasteça antes de chegar ao pernoite.', badge: 'Recomendado', days: [1] },
  // Dia 2
  { id: 'javi', name: 'Javi Autoposto', category: 'abastecimento', place: 'Entroncamento BR-242 (BA)', coords: [-12.199582, -43.676396], description: 'Encha o tanque: são cerca de 200 km até Barra sem bons postos.', badge: 'Obrigatório', days: [2] },
  { id: 'ba161', name: 'Entrada à esquerda para Barra', category: 'atencao', place: 'BR-242, 15 km antes de Ibotirama (BA)', coords: [-12.1318, -43.3386], description: 'Entre à esquerda na BA-161, uns 15 km antes de Ibotirama. Confira a placa e o número da rodovia no local.', badge: 'Desvio', approx: true, days: [2] },
  { id: 'barra', name: 'Barra: contorno, ponte e pedágio', category: 'atencao', place: 'Rio São Francisco · Barra (BA)', coords: [-11.089, -43.141], description: 'Passe por fora da cidade. Pedágio da ponte de cerca de R$ 11 a 13 (confirme o valor).', badge: 'Pedágio', approx: true, days: [2] },
  { id: 'irmaos', name: 'Churrascaria 3 Irmãos', category: 'alimentacao', place: 'Barra (BA)', coords: [-11.078126, -43.128987], description: 'Opção de almoço, 6h às 23h.', phone: '+55 74 99929-6346', days: [2] },
  { id: 'xique', name: 'Anel viário de Xique-Xique', category: 'atencao', place: 'Xique-Xique (BA)', coords: [-10.822, -42.727], description: 'Use o contorno e não entre na cidade.', badge: 'Anel viário', approx: true, days: [2] },
  { id: 'irece', name: 'Contorno de Irecê', category: 'atencao', place: 'BA-052 · Irecê (BA)', coords: [-11.29, -41.85], description: 'Passe por fora pela BA-052.', badge: 'Anel viário', approx: true, days: [2] },
  { id: 'precobom', name: 'Posto Preço Bom', category: 'abastecimento', place: 'BR-407 km 2 · Capim Grosso (BA)', coords: [-11.358943, -40.013326], description: 'A cerca de 200 m da Pousada Verdes Mares. Segundo o roteiro, o combustível mais barato da rota. 24h.', badge: 'Combustível mais barato', days: [2, 3] },
  // Dia 3
  { id: 'petrolina', name: 'Contorno de Petrolina', category: 'atencao', place: 'BR-407 → BR-428 (PE)', coords: [-9.37, -40.52], description: 'Use o contorno externo da BR-407 e siga para a BR-428. Não vá pela BA-210 (Curaçá).', badge: 'Anel viário', approx: true, days: [3] },
  { id: 'lagoa', name: 'Lagoa Grande: uvas e milho', category: 'alimentacao', place: 'BR-428 · Lagoa Grande (PE)', coords: [-8.996, -40.272], description: 'Parada rápida na beira da pista. Siga para Cabrobó; o atalho direto para Salgueiro é desaconselhado.', badge: 'Parada rápida', approx: true, days: [3] },
  { id: 'ibo', name: 'Trevo do Ibó', category: 'perigo', place: 'BR-428 / BR-116 / BR-316 (PE)', coords: [-8.548417, -39.226167], description: 'Passe só de dia e não pare. Na rotatória: ignore a 1ª saída (Feira de Santana) e a 2ª (Belém do São Francisco); pegue a 3ª (BR-116, Salgueiro/Fortaleza). Confira sempre a placa.', badge: 'Passar só de dia', days: [3] },
  { id: 'prf', name: 'Salgueiro: posto da PRF', category: 'atencao', place: 'BR-116 / BR-232 · Salgueiro (PE)', coords: [-8.075, -39.12], description: 'Vire à direita para a BR-232. Seguindo reto você vai para o Ceará.', badge: 'Virar à direita', approx: true, days: [3, 4] },
  { id: 'lorena', name: 'Posto Lorena (Petrobras)', category: 'abastecimento', place: 'Bom Nome (PE)', coords: [-7.999697, -38.616542], description: 'Combustível mais barato antes de Serra Talhada, segundo o roteiro, e lanche. 24h.', badge: 'Recomendado', days: [3, 4] },
  { id: 'valdivino', name: 'Posto Valdivino Premium', category: 'abastecimento', place: 'Cabrobó (PE)', coords: [-8.512128, -39.309322], description: 'Bem avaliado (4,6 no Google), 24h. Complete o tanque aqui.', badge: 'Recomendado', days: [3] },
  { id: 'cariri', name: 'Churrascaria Cariri', category: 'alimentacao', place: 'BR-412 · Monteiro (PB)', coords: [-7.890281, -37.109739], description: 'Das 8h às 22h. Nota 4,1 no Google.', badge: 'Almoço', days: [4] },
  // Dia 4
  { id: 'sertao', name: 'Posto do Sertão', category: 'abastecimento', place: 'BR-232 km 330 · saída de Custódia (PE)', coords: [-8.089097, -37.614595], description: 'Logo após o mandacaru: estrutura grande e bom self-service. Abasteça e almoce. 24h.', badge: 'Abastecer e almoçar', days: [4] },
  { id: 'pe280', name: 'Entrada para a PE-280', category: 'atencao', place: 'Após Custódia (PE)', coords: [-8.09, -37.56], description: 'Entre à esquerda. Atenção a buracos e mato no acostamento.', badge: 'Desvio', approx: true, days: [4] },
  { id: 'sertania', name: 'Anel viário de Sertânia', category: 'atencao', place: 'Sertânia (PE)', coords: [-8.074, -37.264], description: 'Contorne e siga pela BR-110 / BR-412 por Monteiro, Sumé e Serra Branca.', badge: 'Anel viário', approx: true, days: [4] },
  { id: 'boavista', name: 'Boa Vista: pegar a PB-138', category: 'atencao', place: 'BR-412 → PB-138 (PB)', coords: [-7.259, -36.24], description: 'A PB-138 leva direto ao anel viário de Campina Grande.', badge: 'Desvio', approx: true, days: [4] },
  { id: 'cg', name: 'Anel viário de Campina Grande', category: 'atencao', place: 'BR-230 · Campina Grande (PB)', coords: [-7.277881, -35.897215], description: 'Evite o centro e siga pela BR-230 duplicada.', badge: 'Anel viário', approx: true, days: [4] },
]

export interface Waypoint { name: string; coords: LatLng; hint: string }
export interface Day {
  day: DayNum; title: string; km: number; kmNote?: string; departure: string; departHour: number
  stops: string[]; warnings: string[]; waypoints: Waypoint[]; night?: CityKey; cuts?: string[]
  /** os mesmos limites de `cuts`, em dados: passar em `at` (nome do ponto, no km `km` do dia) até `by` (hora decimal) */
  limits?: { at: string; km: number; by: number }[]
  /** dia refeito no caminho: onde dormem (se não for uma cidade com pousadas avaliadas) e os km de início e fim na rota */
  custom?: boolean; sleep?: string; span?: [number, number]
}
const w = (name: string, lat: number, lng: number, hint: string): Waypoint => ({ name, coords: [lat, lng], hint })

const samambaia = w('Samambaia (DF)', -15.876, -48.088, 'Saída')
const smv = w('Santa Maria da Vitória', -13.395, -44.202, 'BR-349')
const capim = w('Capim Grosso', -11.358, -40.014, 'BR-407')
const morro = w('Morro do Chapéu', -11.548, -41.171, 'BA-052')
const serra = w('Serra Talhada', -7.983, -38.296, 'BR-232')
const salgueiro = w('Salgueiro', -8.068, -39.131, 'BR-116 → BR-232')

const d1: Day = { day: 1, night: 'smv', title: 'Samambaia → Santa Maria da Vitória', km: 615, departure: '04h30–05h00', departHour: 5,
  stops: ['simolandia', 'rosario', 'preciosoposto', 'precioso'],
  warnings: ['Sair entre 04h30 e 05h00 significa rodar no escuro até o sol nascer (por volta de 05h40 em dezembro). Para viagem 100% diurna, saia às 05h40.', 'Não parar no posto entre Rosário e Correntina.'],
  waypoints: [samambaia, w('Formosa', -15.537, -47.334, 'BR-020'), w('Alvorada do Norte / Simolândia', -14.4617, -46.4788, 'BR-020'), w('Posto Rosário', -13.9533, -46.1981, 'BR-020 → BR-349'), w('Correntina', -13.343, -44.637, 'BR-349'), smv] }

const d2common = [smv, w('Javi Autoposto (BR-242)', -12.1996, -43.6764, 'Encher o tanque'), w('Entrada para Barra', -12.1256, -43.3385, 'Conferir a placa'), w('Barra', -11.089, -43.141, 'Contorno + ponte'), w('Xique-Xique', -10.822, -42.727, 'Anel viário'), w('Irecê', -11.29, -41.85, 'BA-052, por fora'), morro]
const fromMorro = [w('Jacobina (via Várzea Nova)', -11.181, -40.518, 'Não ir por Pindobaçu'), capim]
const north = [w('Senhor do Bonfim', -10.462, -40.189, 'BR-407'), w('Juazeiro / Petrolina', -9.39, -40.50, 'Contorno BR-407'), w('Lagoa Grande', -8.996, -40.272, 'BR-428'), w('Orocó', -8.6145, -39.604, 'Só de dia'), w('Cabrobó', -8.512, -39.309, 'Só de dia'), w('Trevo do Ibó', -8.5484, -39.2262, '3ª saída'), salgueiro]
const east = [w('Custódia', -8.089, -37.6146, 'BR-232'), w('Sertânia', -8.074, -37.264, 'PE-280'), w('Monteiro', -7.889, -37.12, 'BR-110 / BR-412'), w('Sumé', -7.672, -36.88, 'BR-412'), w('Serra Branca', -7.483, -36.665, 'BR-412'), w('Boa Vista', -7.259, -36.24, 'PB-138'), w('Campina Grande (anel)', -7.2779, -35.8972, 'BR-230'), w('João Pessoa', -7.12, -34.861, 'Chegada')]

const day3Warnings = ['Orocó → Cabrobó → Trevo do Ibó → Salgueiro → Serra Talhada: nunca entre 21h e 04h; o plano é passar de dia.', 'Não pegar a BA-210 (Curaçá) nem ir por Parnamirim.']

const ibotirama = w('Ibotirama', -12.1815, -43.218, 'BR-242 · pernoite')
const petro = w('Petrolina', -9.39, -40.50, 'Contorno BR-407')
// km medidos pelo traçado das rodovias (OSRM, 25/12/2026); o roteiro original dizia 825, 825 e 840
const tres: Day[] = [
  { day: 1, night: 'ibotirama', title: 'Samambaia → Ibotirama', km: 835, departure: '05h00', departHour: 5,
    stops: ['simolandia', 'rosario', 'preciosoposto', 'javi'], warnings: ['Dia longo: almoço rápido no Posto Rosário e revezamento só com quem tiver CNH compatível.'],
    cuts: ['Se não saírem de Santa Maria da Vitória até 14h30, durmam lá.'], limits: [{ at: 'Santa Maria da Vitória', km: 610, by: 14.5 }],
    waypoints: [...d1.waypoints, w('Javi Autoposto (BR-242)', -12.1996, -43.6764, 'Encher o tanque'), ibotirama] },
  { day: 2, night: 'petrolina', title: 'Ibotirama → Petrolina', km: 885, kmNote: 'São cerca de 885 km pelas estradas. O roteiro original dizia 825.', departure: '05h00', departHour: 5,
    stops: ['barra', 'precobom'], warnings: ['Abasteça em Ibotirama antes de sair: voltem até a entrada de Barra. Almocem perto de Capim Grosso.'],
    cuts: ['Se chegarem a Capim Grosso depois das 14h00, durmam lá.', 'Se chegarem a Senhor do Bonfim depois das 15h30, durmam lá.'],
    limits: [{ at: 'Capim Grosso', km: 650, by: 14 }, { at: 'Senhor do Bonfim', km: 755, by: 15.5 }],
    waypoints: [ibotirama, ...d2common.slice(2), ...fromMorro, w('Senhor do Bonfim', -10.462, -40.189, 'BR-407'), petro] },
  { day: 3, title: 'Petrolina → João Pessoa', km: 830, departure: '05h00', departHour: 5,
    stops: ['lagoa', 'valdivino', 'lorena', 'sertao', 'cg'], warnings: day3Warnings,
    cuts: ['Se chegarem a Campina Grande depois das 15h15, durmam lá.'], limits: [{ at: 'Campina Grande (anel)', km: 678, by: 15.25 }],
    waypoints: [petro, ...north.slice(2), w('Serra Talhada', -7.983, -38.296, 'BR-232'), ...east] },
]

export const PLANS: Record<PlanId, { label: string; days: Day[]; backups: Partial<Record<CityKey, DayNum>> }> = {
  tres: { label: '3 dias', days: tres, backups: { smv: 1, irece: 2, capim: 2, bonfim: 2, salgueiro: 3, serra: 3, custodia: 3, monteiro: 3, cg: 3 } },
  capim: { label: '4 dias · Capim Grosso', backups: { ibotirama: 2, irece: 2, morro: 2, bonfim: 3, petrolina: 3, salgueiro: 3, custodia: 4, monteiro: 4, cg: 4 }, days: [d1,
    { day: 2, night: 'capim', title: 'Santa Maria da Vitória → Capim Grosso', km: 800, kmNote: 'O briefing indica ~660 km, mas a soma dos trechos dá cerca de 800 km.', departure: '05h30', departHour: 5.5,
      stops: ['javi', 'irmaos', 'precobom'], warnings: ['Com ~800 km, há grande chance de chegar no escuro. O pernoite em Morro do Chapéu é mais seguro.'], waypoints: [...d2common, ...fromMorro] },
    { day: 3, night: 'serra', title: 'Capim Grosso → Serra Talhada', km: 625, kmNote: 'O briefing indica ~565 km; minha estimativa é maior.', departure: '05h30', departHour: 5.5,
      stops: ['precobom', 'lagoa', 'valdivino', 'lorena'], warnings: day3Warnings, waypoints: [capim, ...north, w('Bom Nome', -7.9997, -38.6165, 'BR-232'), serra] },
    { day: 4, title: 'Serra Talhada → João Pessoa', km: 505, departure: '06h00', departHour: 6, stops: ['sertao', 'cariri', 'cg'], warnings: ['PE-280: atenção a buracos e mato.'], waypoints: [serra, ...east] },
  ] },
  morro: { label: '4 dias · Morro do Chapéu', backups: { ibotirama: 2, irece: 2, capim: 3, bonfim: 3, petrolina: 3, serra: 4, custodia: 4, monteiro: 4, cg: 4 }, days: [d1,
    { day: 2, night: 'morro', title: 'Santa Maria da Vitória → Morro do Chapéu', km: 640, departure: '06h00', departHour: 6, stops: ['javi', 'irmaos'], warnings: ['Javi até Barra: cerca de 200 km com pouca estrutura.'], waypoints: d2common },
    { day: 3, night: 'salgueiro', title: 'Morro do Chapéu → Salgueiro', km: 690, departure: '05h30', departHour: 5.5, stops: ['precobom', 'lagoa', 'valdivino'], warnings: day3Warnings, waypoints: [morro, ...fromMorro, ...north] },
    { day: 4, title: 'Salgueiro → João Pessoa', km: 580, departure: '05h40', departHour: 5.67, stops: ['prf', 'lorena', 'sertao', 'cariri', 'cg'], warnings: ['PE-280: atenção a buracos e mato.'], waypoints: [salgueiro, w('Serra Talhada', -7.983, -38.296, 'BR-232'), ...east] },
  ] },
}

export const CHECKLIST = [
  'Calibragem dos pneus e estepe', 'Revisão de freios e fluidos', 'Faróis, lanternas e limpadores', 'CNH compatível com a van e CRLV em dia',
  'Mapas offline baixados no celular', 'Regra do GPS: um trecho de 150–200 km por vez', 'Reservas de hotéis com estacionamento para van confirmadas',
  'Triângulo, macaco e chave de roda', 'Água, remédios e primeiros socorros', 'Roteiro enviado a alguém da família',
]

const TRES_DAYS: Record<string, DayNum[]> = { formosa: [1], simolandia: [1], rosario: [1], italia: [1], preciosoposto: [1], panela: [1], precioso: [1], javi: [1], ba161: [2], barra: [2], irmaos: [2], xique: [2], irece: [2], precobom: [2], petrolina: [2, 3], lagoa: [3], ibo: [3], prf: [3], valdivino: [3], lorena: [3], sertao: [3], pe280: [3], sertania: [3], cariri: [3], boavista: [3], cg: [3] }

/** Pontos do plano, incluindo as hospedagens das cidades de pernoite e de plano B. */
export function planPoints(plan: PlanId): Poi[] {
  const base = plan === 'tres' ? POIS.filter(p => TRES_DAYS[p.id]).map(p => ({ ...p, days: TRES_DAYS[p.id] })) : POIS
  const { days, backups } = PLANS[plan]
  const cities = new Map<CityKey, DayNum>(Object.entries(backups) as [CityKey, DayNum][])
  days.forEach(d => { if (d.night) cities.set(d.night, d.day) })
  return collect(base, [...cities], OSM_PLACES.filter(o => o.plans[plan]), o => o.plans[plan]!)
}
/** Todos os pontos da rota, de qualquer plano, ainda sem dia: quem chama decide pelo trecho. */
export const everyPoint = (): Poi[] => collect(POIS, (Object.keys(CITIES) as CityKey[]).map(c => [c, 1]), OSM_PLACES, () => [])

function collect(base: Poi[], cities: [CityKey, DayNum][], places: OsmPlace[], daysOf: (o: OsmPlace) => DayNum[]): Poi[] {
  const lodging: Poi[] = cities.flatMap(([city, day]) => byCity(city).map((x, i) => ({
    id: x.id, name: x.name, category: 'pernoite' as const, place: CITIES[city], coords: x.coords, phone: x.phone, days: [day],
    badge: `★ ${x.rating.toFixed(1).replace('.', ',')} (${x.reviews})${i === 0 ? ' · melhor da cidade' : ''}`,
    description: `${x.note ?? ''} Confirme vaga, preço e estacionamento para a van.`.trim(),
  })))
  // lugares do OpenStreetMap, sem repetir os que já estão na lista curada
  const curated = [...base.map(p => p.coords), ...LODGES.map(x => x.coords)]
  // ignora cadastros que ainda não existem ou já fecharam, como "(Futuro) ..." ou "... (fechado)"
  const gone = /futur|fechad|desativad|em constru|abandon/i
  const extra: Poi[] = places.filter(o => !gone.test(o.name) && !curated.some(c => near(c, o.coords))).map(o => ({
    id: o.id, name: o.name, category: o.cat, coords: o.coords, phone: o.phone, hours: o.hours, days: daysOf(o), osm: true,
    place: [o.kind, o.place].filter(Boolean).join(' · '),
    description: `${o.cuisine ? `Cozinha: ${o.cuisine}. ` : ''}${o.brand ? `Bandeira ${o.brand}. ` : ''}Dados do OpenStreetMap: confirme se está aberto${o.cat === 'pernoite' ? ', preço e vaga para a van' : o.cat === 'abastecimento' ? ' e o preço do diesel' : ''}.`,
  }))
  return [...base, ...lodging, ...extra]
}