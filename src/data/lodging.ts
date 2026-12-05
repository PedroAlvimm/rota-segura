import type { LatLng } from './routeData'
export type CityKey = 'smv' | 'ibotirama' | 'irece' | 'morro' | 'capim' | 'bonfim' | 'petrolina' | 'salgueiro' | 'serra' | 'custodia' | 'monteiro' | 'cg'
export const CITIES: Record<CityKey, string> = { smv: 'Santa Maria da Vitória', ibotirama: 'Ibotirama', irece: 'Irecê', morro: 'Morro do Chapéu', capim: 'Capim Grosso', bonfim: 'Senhor do Bonfim', petrolina: 'Petrolina', salgueiro: 'Salgueiro', serra: 'Serra Talhada', custodia: 'Custódia', monteiro: 'Monteiro', cg: 'Campina Grande' }
export const RATINGS_DATE = '4/12/2026'
export interface Lodge { id: string; city: CityKey; name: string; rating: number; reviews: number; coords: LatLng; placeId: string; phone?: string; note?: string }
const l = (id: string, city: CityKey, name: string, rating: number, reviews: number, lat: number, lng: number, placeId: string, phone?: string, note?: string): Lodge => ({ id, city, name, rating, reviews, coords: [lat, lng], placeId, phone, note })
export const LODGES: Lodge[] = [
  l('portal','smv','Hotel Portal do Corrente',4.5,407,-13.391105,-44.205945,'ChIJgw3a2lY8WQcRUZLfkOmwUi8','+55 77 99123-4000','Recepção 24h; estacionamento junto aos quartos.'),
  l('biblia','smv','Pousada Praça da Bíblia',4.9,226,-13.395494,-44.200846,'ChIJv7ztJ_Q9WQcRk6KC_y7GiwI','+55 77 99106-4000'),
  l('passarela','smv','Hotel Passarela',4.1,356,-13.399167,-44.198889,'ChIJC7GjzrI9WQcRECtVY5jf5u0',undefined,'Central, com café da manhã.'),
  l('atlanta','ibotirama','Atlanta Hotel',4.1,906,-12.177043,-43.217162,'ChIJfUp4x1R-ZwcRMPlx4me8uxE',undefined,'Na BR-242; resumo do Google cita estacionamento no local.'),
  l('beirario','ibotirama','Hotel Beira do Rio',4.3,70,-12.185610,-43.222151,'ChIJIXWfBgB_ZwcR210XyfVpKLg'),
  l('gloria','ibotirama','Glória Palace Hotel',3.9,1132,-12.178062,-43.220375,'ChIJvbQxBlF-ZwcRopzLvyRyQ48',undefined,'Na BR-242, simples, com café.'),
  l('w4','irece','W4 Hotel',4.4,807,-11.287618,-41.845403,'ChIJ8dy00GbTbgcRGOiDQXxdvPI','+55 74 99932-2244','Na BA-052, 24h.'),
  l('mana','irece','Pousada Maná',4.5,277,-11.302120,-41.848199,'ChIJWde1ravVbgcRm_6QsBSdrz8','+55 74 99946-8885'),
  l('fiesta','irece','Fiesta Baiana Clube Hotel',4.3,1164,-11.288844,-41.842107,'ChIJq9NMCLnUbgcR4PxpeLYdRfo','+55 74 3641-3226','Na BA-052, com bastante estacionamento.'),
  l('beloar','morro','Hotel Beloar',4.5,298,-11.548333,-41.170866,'ChIJteXPxxv7awcRF801JRkbsSs','+55 74 98821-3115','Na BA-052, 24h.'),
  l('bromelias','morro','Pousada Ecológica das Bromélias',4.4,552,-11.552095,-41.162713,'ChIJ23uby-P6awcRngG8xuxccz8','+55 74 3653-1314','Ambiente tranquilo, com piscina.'),
  l('soledade','morro','Soledade Pousada',4.1,104,-11.546707,-41.157359,'ChIJH9DLKuP6awcRs30Am3B0Vec','+55 74 99932-1880','Estacionamento coberto citado por hóspede.'),
  l('verdes','capim','Pousada Verdes Mares',4.4,436,-11.357742,-40.013684,'ChIJx0XlefK0bAcRy0B2cZxN9b4','+55 74 3651-1389','À beira da rodovia, perto do Posto Preço Bom.'),
  l('lcpalace','capim','LC Palace Hotel',4.4,95,-11.381384,-40.007314,'ChIJYTDCAxS1bAcR07q6RJf3Vfk',undefined,'Novo, no centro, quartos limpos.'),
  l('veloso','capim','Hotel Veloso',4.0,411,-11.381032,-40.004843,'ChIJD3U9zuu0bAcRn3yZrL76WxI',undefined,'24h, com café.'),
  l('maranata','bonfim','Hotel Maranata',4.0,495,-10.449514,-40.184434,'ChIJN_lBUvVYbQcRM0ebtf2VBV0',undefined,'Simples e limpo.'),
  l('soul','bonfim','Hotel Soul',4.3,44,-10.460243,-40.188751,'ChIJGYIq_TNZbQcR1EM3iz45Egc'),
  l('nobile','petrolina','Nobile Suites Del Rio',4.7,3385,-9.400826,-40.507111,'ChIJce6mjltwcwcR7w0shdlyogg','+55 87 3866-6850','Na orla, com piscina.'),
  l('paralelo','petrolina','Paralelo 9s Hotel',4.8,156,-9.381547,-40.485310,'ChIJEzCIYFtxcwcRuR8e-zXt37w','+55 87 3202-9300','Estacionamento na frente, com câmeras, segundo hóspede.'),
  l('grandrio','petrolina','Hotel Grande Rio',4.1,2544,-9.397331,-40.504606,'ChIJQwe1gl1wcwcRJnxz-NXVjxc',undefined,'Estacionamento no local, 24h.'),
  l('plaza','salgueiro','Salgueiro Plaza Hotel',4.5,1399,-8.065731,-39.130930,'ChIJaRb0xpKRoAcRZUYruA-LhKc','+55 87 3871-1367','Com piscina e restaurante.'),
  l('saolucas','salgueiro','Pousada São Lucas',4.4,223,-8.075814,-39.132650,'ChIJjRORvXSRoAcRyg4Xfon4Nv8','+55 87 3871-2083','Estacionamento próprio; ruído da estrada.'),
  l('imperador','salgueiro','Hotel Imperador',4.3,1076,-8.072207,-39.133975,'ChIJaRb0xpKRoAcRyzUqu7IkFsE'),
  l('ibis','serra','Ibis Serra Talhada',4.8,216,-7.983967,-38.299076,'ChIJvQcaSDcWpwcRwqOzf44O-Y4','+55 87 98831-0101','Ao lado da rodovia.'),
  l('felipe','serra','Felipe Hotel',4.7,517,-7.981999,-38.298221,'ChIJofKsdwsXpwcREm48sIXveho','+55 87 98835-6917'),
  l('empire','serra','Empire Hotel Pousada da Serra',4.5,572,-7.989578,-38.292191,'ChIJS7jYTk4WpwcR_Up2DX0Obhk'),
  l('sertaohotel','custodia','Hotel do Sertão',4.8,672,-8.089018,-37.614374,'ChIJjazCI1W_pwcR_D_h05EB1hk','+55 87 99919-9381','No Posto do Sertão, BR-232 km 330.'),
  l('brasil','monteiro','Pousada Brasil',4.0,123,-7.889704,-37.112383,'ChIJfTGdYmKIqAcRxtjHjjL6IoE'),
  l('w3','monteiro','Pousada e Restaurante W3',4.1,143,-7.889188,-37.118687,'ChIJD2ytln2IqAcR2p7TlRvcCgo',undefined,'Com restaurante.'),
  l('itarare','cg','Hotel Pousada Itararé',4.1,733,-7.248461,-35.871162,'ChIJq90VooAerAcRX4wgDap81T0',undefined,'Perto da rodovia, com estacionamento.'),
  l('casabela','cg','Pousada Casa Bela',4.3,414,-7.250634,-35.874762,'ChIJJ4rHdH8erAcRDKdjxjsNY00',undefined,'Econômica.'),
]
/** Nota ponderada: poucas avaliações puxam a nota para a média (4,2). */
export const score = (x: Lodge) => (x.rating * x.reviews + 4.2 * 60) / (x.reviews + 60)
export const byCity = (c: CityKey) => LODGES.filter(x => x.city === c).sort((a, b) => score(b) - score(a))
export const lodgeUrl = (x: Lodge) => `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(x.name)}&query_place_id=${x.placeId}`
