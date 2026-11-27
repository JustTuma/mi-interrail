// Datos de referencia: ciudades, conexiones de tren aproximadas, países y contorno del mapa.
// Las horas son orientativas (trenes directos o más rápidos habituales). Comprueba siempre
// el horario real en la app del operador o en Rail Planner antes de viajar.

export type CityKey = string;

export interface City {
  key: CityKey;
  name: string;
  country: CountryCode;
  lon: number;
  lat: number;
  station: string;
}

export type CountryCode =
  | 'ES' | 'PT' | 'FR' | 'BE' | 'NL' | 'DE' | 'AT' | 'IT' | 'CH'
  | 'CZ' | 'HU' | 'PL' | 'GB' | 'DK' | 'SI' | 'HR';

export const CITIES: City[] = [
  { key: 'LIS', name: 'Lisboa', country: 'PT', lon: -9.14, lat: 38.72, station: 'Lisboa Santa Apolónia' },
  { key: 'OPO', name: 'Oporto', country: 'PT', lon: -8.61, lat: 41.15, station: 'Porto Campanhã' },
  { key: 'MAD', name: 'Madrid', country: 'ES', lon: -3.70, lat: 40.42, station: 'Madrid Atocha' },
  { key: 'SVQ', name: 'Sevilla', country: 'ES', lon: -5.98, lat: 37.39, station: 'Sevilla Santa Justa' },
  { key: 'VLC', name: 'Valencia', country: 'ES', lon: -0.38, lat: 39.47, station: 'València Joaquín Sorolla' },
  { key: 'BCN', name: 'Barcelona', country: 'ES', lon: 2.17, lat: 41.39, station: 'Barcelona Sants' },
  { key: 'MRS', name: 'Marsella', country: 'FR', lon: 5.37, lat: 43.30, station: 'Marseille Saint-Charles' },
  { key: 'NCE', name: 'Niza', country: 'FR', lon: 7.26, lat: 43.70, station: 'Nice Ville' },
  { key: 'LYS', name: 'Lyon', country: 'FR', lon: 4.84, lat: 45.76, station: 'Lyon Part-Dieu' },
  { key: 'PAR', name: 'París', country: 'FR', lon: 2.35, lat: 48.86, station: 'Paris (varias estaciones)' },
  { key: 'LON', name: 'Londres', country: 'GB', lon: -0.13, lat: 51.50, station: 'London St Pancras' },
  { key: 'BRU', name: 'Bruselas', country: 'BE', lon: 4.35, lat: 50.85, station: 'Bruxelles-Midi' },
  { key: 'AMS', name: 'Ámsterdam', country: 'NL', lon: 4.90, lat: 52.37, station: 'Amsterdam Centraal' },
  { key: 'CGN', name: 'Colonia', country: 'DE', lon: 6.96, lat: 50.94, station: 'Köln Hbf' },
  { key: 'FRA', name: 'Fráncfort', country: 'DE', lon: 8.68, lat: 50.11, station: 'Frankfurt (Main) Hbf' },
  { key: 'HAM', name: 'Hamburgo', country: 'DE', lon: 10.00, lat: 53.55, station: 'Hamburg Hbf' },
  { key: 'CPH', name: 'Copenhague', country: 'DK', lon: 12.57, lat: 55.68, station: 'København H' },
  { key: 'BER', name: 'Berlín', country: 'DE', lon: 13.40, lat: 52.52, station: 'Berlin Hbf' },
  { key: 'MUC', name: 'Múnich', country: 'DE', lon: 11.58, lat: 48.14, station: 'München Hbf' },
  { key: 'ZRH', name: 'Zúrich', country: 'CH', lon: 8.54, lat: 47.37, station: 'Zürich HB' },
  { key: 'GVA', name: 'Ginebra', country: 'CH', lon: 6.14, lat: 46.20, station: 'Genève Cornavin' },
  { key: 'MIL', name: 'Milán', country: 'IT', lon: 9.19, lat: 45.46, station: 'Milano Centrale' },
  { key: 'VCE', name: 'Venecia', country: 'IT', lon: 12.32, lat: 45.44, station: 'Venezia Santa Lucia' },
  { key: 'FLR', name: 'Florencia', country: 'IT', lon: 11.25, lat: 43.77, station: 'Firenze Santa Maria Novella' },
  { key: 'ROM', name: 'Roma', country: 'IT', lon: 12.50, lat: 41.90, station: 'Roma Termini' },
  { key: 'NAP', name: 'Nápoles', country: 'IT', lon: 14.27, lat: 40.85, station: 'Napoli Centrale' },
  { key: 'SZG', name: 'Salzburgo', country: 'AT', lon: 13.04, lat: 47.81, station: 'Salzburg Hbf' },
  { key: 'VIE', name: 'Viena', country: 'AT', lon: 16.37, lat: 48.21, station: 'Wien Hbf' },
  { key: 'PRG', name: 'Praga', country: 'CZ', lon: 14.42, lat: 50.08, station: 'Praha hl.n.' },
  { key: 'BUD', name: 'Budapest', country: 'HU', lon: 19.04, lat: 47.50, station: 'Budapest-Keleti' },
  { key: 'KRK', name: 'Cracovia', country: 'PL', lon: 19.94, lat: 50.06, station: 'Kraków Główny' },
  { key: 'WAW', name: 'Varsovia', country: 'PL', lon: 21.01, lat: 52.23, station: 'Warszawa Centralna' },
  { key: 'LJU', name: 'Liubliana', country: 'SI', lon: 14.51, lat: 46.06, station: 'Ljubljana' },
  { key: 'ZAG', name: 'Zagreb', country: 'HR', lon: 15.98, lat: 45.81, station: 'Zagreb Glavni kolodvor' }
];

export const CITY: Record<CityKey, City> = Object.fromEntries(CITIES.map((c) => [c.key, c]));

// [desde, hasta, horas aproximadas, reserva obligatoria con pase]
export const EDGES: [CityKey, CityKey, number, boolean][] = [
  ['LIS', 'OPO', 2.8, true], ['LIS', 'MAD', 9, false], ['MAD', 'SVQ', 2.5, true], ['MAD', 'VLC', 1.8, true],
  ['MAD', 'BCN', 2.5, true], ['VLC', 'BCN', 3, true], ['BCN', 'PAR', 6.5, true], ['BCN', 'MRS', 4.5, true],
  ['BCN', 'LYS', 5, true], ['MRS', 'NCE', 2.6, false], ['MRS', 'LYS', 1.7, true], ['LYS', 'PAR', 2, true],
  ['LYS', 'GVA', 2, false], ['NCE', 'MIL', 5, false], ['PAR', 'LON', 2.3, true], ['PAR', 'BRU', 1.4, true],
  ['PAR', 'AMS', 3.3, true], ['PAR', 'FRA', 3.8, true], ['PAR', 'ZRH', 4.1, true], ['LON', 'BRU', 2, true],
  ['BRU', 'AMS', 2, false], ['BRU', 'CGN', 1.8, false], ['AMS', 'CGN', 2.7, false], ['AMS', 'BER', 6.2, false],
  ['CGN', 'FRA', 1.1, false], ['CGN', 'HAM', 4, false], ['HAM', 'BER', 1.8, false], ['HAM', 'CPH', 4.7, false],
  ['FRA', 'MUC', 3.3, false], ['FRA', 'BER', 4, false], ['MUC', 'BER', 4, false], ['BER', 'PRG', 4.4, false],
  ['BER', 'WAW', 5.5, true], ['WAW', 'KRK', 2.3, true], ['PRG', 'KRK', 7, false], ['MUC', 'ZRH', 3.5, false],
  ['ZRH', 'GVA', 2.7, false], ['ZRH', 'MIL', 3.3, true], ['MUC', 'SZG', 1.5, false], ['SZG', 'VIE', 2.5, false],
  ['MUC', 'VCE', 6.5, true], ['VIE', 'VCE', 7.5, true], ['PRG', 'VIE', 4, false], ['VIE', 'BUD', 2.7, false], ['VIE', 'LJU', 6, false],
  ['LJU', 'ZAG', 2.3, false], ['ZAG', 'BUD', 6, false], ['VCE', 'MIL', 2.4, true], ['VCE', 'FLR', 2, true],
  ['MIL', 'FLR', 1.9, true], ['FLR', 'ROM', 1.6, true], ['ROM', 'NAP', 1.2, true], ['MIL', 'ROM', 3, true]
];

export interface Edge { id: string; a: CityKey; b: CityKey; hours: number; res: boolean }
export const EDGE_LIST: Edge[] = EDGES.map(([a, b, hours, res]) => ({ id: `${a}_${b}`, a, b, hours, res }));

const ADJ: Record<CityKey, { to: CityKey; edge: Edge }[]> = {};
CITIES.forEach((c) => (ADJ[c.key] = []));
EDGE_LIST.forEach((e) => {
  ADJ[e.a].push({ to: e.b, edge: e });
  ADJ[e.b].push({ to: e.a, edge: e });
});

/** Camino más rápido (Dijkstra por horas) entre dos ciudades del catálogo. */
export function fastestPath(from: CityKey, to: CityKey): { edges: Edge[]; via: CityKey[]; hours: number; res: boolean } | null {
  if (!ADJ[from] || !ADJ[to]) return null;
  const dist: Record<string, number> = { [from]: 0 };
  const prev: Record<string, { from: CityKey; edge: Edge } | undefined> = {};
  const done = new Set<string>();
  while (true) {
    let cur: string | null = null;
    for (const k of Object.keys(dist)) if (!done.has(k) && (cur === null || dist[k] < dist[cur])) cur = k;
    if (cur === null) return null;
    if (cur === to) break;
    done.add(cur);
    for (const n of ADJ[cur]) {
      const nd = dist[cur] + n.edge.hours;
      if (dist[n.to] === undefined || nd < dist[n.to]) {
        dist[n.to] = nd;
        prev[n.to] = { from: cur, edge: n.edge };
      }
    }
  }
  const edges: Edge[] = [];
  const via: CityKey[] = [];
  let node: CityKey = to;
  while (prev[node]) {
    edges.unshift(prev[node]!.edge);
    node = prev[node]!.from;
    if (node !== from) via.unshift(node);
  }
  return { edges, via, hours: dist[to], res: edges.some((e) => e.res) };
}

export interface Country {
  name: string;
  currency: string;
  plug: string;
  plugNote: string;
  language: string;
  langCode: string;
  emergency: string;
}

export const COUNTRIES: Record<CountryCode, Country> = {
  ES: { name: 'España', currency: 'EUR', plug: 'Tipo C / F', plugNote: 'Como en casa', language: 'Español', langCode: 'es', emergency: '112' },
  PT: { name: 'Portugal', currency: 'EUR', plug: 'Tipo C / F', plugNote: 'Sin adaptador', language: 'Portugués', langCode: 'pt', emergency: '112' },
  FR: { name: 'Francia', currency: 'EUR', plug: 'Tipo C / E', plugNote: 'Sin adaptador', language: 'Francés', langCode: 'fr', emergency: '112' },
  BE: { name: 'Bélgica', currency: 'EUR', plug: 'Tipo C / E', plugNote: 'Sin adaptador', language: 'Francés y neerlandés', langCode: 'fr', emergency: '112' },
  NL: { name: 'Países Bajos', currency: 'EUR', plug: 'Tipo C / F', plugNote: 'Sin adaptador', language: 'Neerlandés', langCode: 'nl', emergency: '112' },
  DE: { name: 'Alemania', currency: 'EUR', plug: 'Tipo C / F', plugNote: 'Sin adaptador', language: 'Alemán', langCode: 'de', emergency: '112' },
  AT: { name: 'Austria', currency: 'EUR', plug: 'Tipo C / F', plugNote: 'Sin adaptador', language: 'Alemán', langCode: 'de', emergency: '112' },
  IT: { name: 'Italia', currency: 'EUR', plug: 'Tipo C / F / L', plugNote: 'Casi siempre sin adaptador', language: 'Italiano', langCode: 'it', emergency: '112' },
  CH: { name: 'Suiza', currency: 'CHF', plug: 'Tipo C / J', plugNote: 'Los enchufes gruesos no entran: lleva adaptador', language: 'Alemán, francés, italiano', langCode: 'de', emergency: '112' },
  CZ: { name: 'Chequia', currency: 'CZK', plug: 'Tipo C / E', plugNote: 'Sin adaptador', language: 'Checo', langCode: 'cs', emergency: '112' },
  HU: { name: 'Hungría', currency: 'HUF', plug: 'Tipo C / F', plugNote: 'Sin adaptador', language: 'Húngaro', langCode: 'hu', emergency: '112' },
  PL: { name: 'Polonia', currency: 'PLN', plug: 'Tipo C / E', plugNote: 'Sin adaptador', language: 'Polaco', langCode: 'pl', emergency: '112' },
  GB: { name: 'Reino Unido', currency: 'GBP', plug: 'Tipo G', plugNote: 'Necesitas adaptador', language: 'Inglés', langCode: 'en', emergency: '999 o 112' },
  DK: { name: 'Dinamarca', currency: 'DKK', plug: 'Tipo C / E / F / K', plugNote: 'Sin adaptador', language: 'Danés', langCode: 'da', emergency: '112' },
  SI: { name: 'Eslovenia', currency: 'EUR', plug: 'Tipo C / F', plugNote: 'Sin adaptador', language: 'Esloveno', langCode: 'sl', emergency: '112' },
  HR: { name: 'Croacia', currency: 'EUR', plug: 'Tipo C / F', plugNote: 'Sin adaptador', language: 'Croata', langCode: 'hr', emergency: '112' }
};

export const PHRASES: Record<string, [string, string][]> = {
  pt: [['Hola', 'Olá'], ['Gracias', 'Obrigado / Obrigada'], ['¿Cuánto cuesta?', 'Quanto custa?'], ['¿Dónde está la estación?', 'Onde fica a estação?']],
  fr: [['Hola', 'Bonjour'], ['Gracias', 'Merci'], ['¿Cuánto cuesta?', 'Combien ça coûte ?'], ['¿Dónde está la estación?', 'Où est la gare ?']],
  nl: [['Hola', 'Hallo'], ['Gracias', 'Dank je'], ['¿Cuánto cuesta?', 'Hoeveel kost het?'], ['¿Dónde está la estación?', 'Waar is het station?']],
  de: [['Hola', 'Hallo'], ['Gracias', 'Danke'], ['¿Cuánto cuesta?', 'Wie viel kostet das?'], ['¿Dónde está la estación?', 'Wo ist der Bahnhof?']],
  it: [['Hola', 'Ciao / Buongiorno'], ['Gracias', 'Grazie'], ['¿Cuánto cuesta?', 'Quanto costa?'], ['¿Dónde está la estación?', 'Dov’è la stazione?']],
  cs: [['Hola', 'Dobrý den'], ['Gracias', 'Děkuji'], ['¿Cuánto cuesta?', 'Kolik to stojí?'], ['¿Dónde está la estación?', 'Kde je nádraží?']],
  hu: [['Hola', 'Jó napot'], ['Gracias', 'Köszönöm'], ['¿Cuánto cuesta?', 'Mennyibe kerül?'], ['¿Dónde está la estación?', 'Hol van a pályaudvar?']],
  pl: [['Hola', 'Dzień dobry'], ['Gracias', 'Dziękuję'], ['¿Cuánto cuesta?', 'Ile to kosztuje?'], ['¿Dónde está la estación?', 'Gdzie jest dworzec?']],
  en: [['Hola', 'Hello'], ['Gracias', 'Thank you'], ['¿Cuánto cuesta?', 'How much is it?'], ['¿Dónde está la estación?', 'Where is the station?']],
  da: [['Hola', 'Hej'], ['Gracias', 'Tak'], ['¿Cuánto cuesta?', 'Hvad koster det?'], ['¿Dónde está la estación?', 'Hvor er stationen?']],
  sl: [['Hola', 'Dober dan'], ['Gracias', 'Hvala'], ['¿Cuánto cuesta?', 'Koliko stane?'], ['¿Dónde está la estación?', 'Kje je železniška postaja?']],
  hr: [['Hola', 'Dobar dan'], ['Gracias', 'Hvala'], ['¿Cuánto cuesta?', 'Koliko košta?'], ['¿Dónde está la estación?', 'Gdje je željeznički kolodvor?']]
};

export const CURRENCY_INFO: Record<string, { name: string; symbol: string }> = {
  EUR: { name: 'Euro', symbol: '€' },
  CZK: { name: 'Corona checa', symbol: 'Kč' },
  HUF: { name: 'Forinto', symbol: 'Ft' },
  CHF: { name: 'Franco suizo', symbol: 'CHF' },
  PLN: { name: 'Esloti', symbol: 'zł' },
  GBP: { name: 'Libra', symbol: '£' },
  DKK: { name: 'Corona danesa', symbol: 'kr' }
};

// Tipos aproximados (1 € = X). Se pueden actualizar desde Ajustes.
export const DEFAULT_RATES: Record<string, number> = {
  EUR: 1, CZK: 25, HUF: 400, CHF: 0.94, PLN: 4.3, GBP: 0.85, DKK: 7.46
};

// ---------- Contorno del mapa (lon, lat) ----------
type P = [number, number];
const MAINLAND: P[] = [[30,40.5],[26,40.8],[23.5,40.2],[22.0,37.0],[21.3,37.6],[21.1,38.4],[20.6,39.2],[20.0,39.7],[19.4,40.4],[19.4,41.0],[19.5,41.8],[18.6,42.4],[17.9,42.8],[16.5,43.4],[15.2,44.2],[14.5,45.2],[13.9,44.8],[13.6,45.6],[12.4,45.4],[12.3,44.4],[13.6,43.6],[14.4,42.3],[16.2,41.9],[16.9,41.2],[18.5,40.1],[17.2,40.4],[16.6,39.6],[17.1,39.0],[16.5,38.4],[15.7,37.95],[15.6,38.3],[16.0,39.4],[15.7,40.0],[14.9,40.3],[14.2,40.8],[13.0,41.3],[12.2,41.8],[11.1,42.4],[10.5,43.0],[10.2,43.9],[9.0,44.4],[8.0,43.9],[7.4,43.7],[6.6,43.2],[5.9,43.1],[4.8,43.4],[4.0,43.5],[3.1,43.1],[3.2,42.4],[3.0,41.9],[2.2,41.4],[0.9,40.9],[0.6,40.6],[-0.3,39.5],[0.2,38.8],[-0.5,38.3],[-0.7,37.6],[-1.6,37.3],[-2.1,36.7],[-3.0,36.75],[-4.4,36.7],[-5.3,36.1],[-5.6,36.0],[-6.0,36.3],[-6.4,36.8],[-7.0,37.2],[-7.9,37.0],[-8.9,37.0],[-8.8,37.9],[-8.8,38.5],[-9.5,38.8],[-9.4,39.4],[-8.9,40.2],[-8.7,41.0],[-8.9,41.9],[-8.9,42.6],[-9.3,43.0],[-8.3,43.6],[-7.0,43.55],[-5.7,43.6],[-4.0,43.45],[-3.0,43.4],[-1.8,43.4],[-1.4,43.6],[-1.2,44.6],[-1.2,45.6],[-1.5,46.2],[-2.2,46.9],[-2.6,47.4],[-3.6,47.8],[-4.4,47.9],[-4.8,48.4],[-4.0,48.7],[-3.0,48.8],[-2.0,48.6],[-1.6,48.7],[-1.6,49.65],[-1.1,49.4],[0.1,49.4],[0.2,49.7],[1.2,50.0],[1.6,50.4],[1.6,50.9],[2.5,51.1],[3.4,51.4],[4.0,51.9],[4.6,52.6],[4.8,53.0],[5.6,53.4],[7.0,53.6],[8.0,53.6],[8.7,53.9],[8.9,54.4],[8.6,55.1],[8.1,55.6],[8.1,56.6],[8.6,57.1],[10.0,57.6],[10.5,57.0],[10.3,56.3],[10.9,56.4],[10.2,55.6],[9.6,55.0],[10.0,54.6],[10.9,54.4],[11.0,54.0],[12.0,54.2],[13.0,54.5],[14.0,54.0],[15.5,54.2],[17.0,54.7],[18.6,54.4],[19.6,54.4],[21.0,55.3],[21.2,56.5],[30,60]];
const GB: P[] = [[-5.7,50.05],[-4.2,50.35],[-3.5,50.4],[-3.0,50.7],[-2.0,50.6],[-1.0,50.75],[0.3,50.75],[1.4,51.15],[0.6,51.5],[1.0,51.8],[1.7,52.5],[1.6,52.9],[0.4,52.9],[0.2,53.5],[-0.1,54.0],[-0.5,54.5],[-1.2,54.7],[-1.6,55.6],[-2.0,56.0],[-3.0,56.0],[-2.0,57.7],[-3.0,58.6],[-5.0,58.6],[-6.2,57.5],[-5.6,56.3],[-5.7,55.4],[-4.9,55.0],[-5.0,54.7],[-3.6,54.9],[-3.3,54.4],[-3.0,53.9],[-3.0,53.4],[-4.6,53.3],[-4.3,52.9],[-4.1,52.4],[-5.2,51.8],[-4.2,51.6],[-3.3,51.4],[-2.7,51.5],[-3.0,51.2],[-4.2,51.2],[-5.0,50.6]];
const IE: P[] = [[-6.0,53.0],[-6.2,53.6],[-6.0,54.0],[-5.5,54.3],[-5.7,54.8],[-6.2,55.2],[-7.3,55.3],[-8.4,54.9],[-8.6,54.3],[-10.0,54.2],[-9.9,53.4],[-9.5,52.9],[-9.9,52.1],[-10.4,51.9],[-9.6,51.5],[-8.4,51.6],[-7.0,52.1],[-6.3,52.2]];
const CORSICA: P[] = [[9.4,43.0],[9.6,42.6],[9.4,41.4],[9.0,41.4],[8.6,41.9],[8.6,42.4],[9.3,42.7]];
const SARDINIA: P[] = [[9.2,41.25],[9.8,40.9],[9.6,40.0],[9.6,39.2],[9.0,39.0],[8.4,39.0],[8.4,39.9],[8.2,40.6],[8.2,40.95],[8.8,40.9]];
const SICILY: P[] = [[12.4,38.1],[13.4,38.2],[15.6,38.3],[15.1,37.3],[15.1,36.7],[14.4,36.8],[12.5,37.6]];
const MALLORCA: P[] = [[2.4,39.6],[3.1,39.95],[3.5,39.7],[3.2,39.3],[2.7,39.5]];
const ZEALAND: P[] = [[12.6,55.7],[12.2,56.1],[11.0,55.9],[11.2,55.2],[12.1,54.9],[12.6,55.2]];
const SWEDEN: P[] = [[12.6,56.2],[12.9,55.6],[13.4,55.35],[14.3,55.5],[14.4,56.1],[16.0,56.2],[16.5,57.0],[16.7,58.5],[18.5,59.5],[19,62],[10,62],[11.2,59.1],[11.2,58.3],[11.9,57.6],[12.6,56.8]];
const AFRICA: P[] = [[-12,30],[-6,35.8],[-5.3,35.9],[-2,35.2],[1,36.5],[3,36.8],[6.5,37.1],[8.6,36.95],[10.3,37.3],[11.1,36.9],[11,33],[30,30]];
const LAND = [MAINLAND, GB, IE, CORSICA, SARDINIA, SICILY, MALLORCA, ZEALAND, SWEDEN, AFRICA];

export interface Frame { lon0: number; lon1: number; lat0: number; lat1: number; width: number }

export function makeProjection(f: Frame) {
  const c = Math.cos((47 * Math.PI) / 180);
  const k = f.width / ((f.lon1 - f.lon0) * c);
  const height = (f.lat1 - f.lat0) * k;
  const project = (lon: number, lat: number): [number, number] => [(lon - f.lon0) * c * k, (f.lat1 - lat) * k];
  const landPath = LAND.map((poly) =>
    poly.map(([lo, la], i) => {
      const [x, y] = project(lo, la);
      return `${i ? 'L' : 'M'}${x.toFixed(1)} ${y.toFixed(1)}`;
    }).join('') + 'Z'
  ).join('');
  return { project, height, landPath, width: f.width };
}

export const EUROPE_FRAME: Frame = { lon0: -10.2, lon1: 22.5, lat0: 36.8, lat1: 56.2, width: 350 };

/** Encuadre que contiene las ciudades indicadas, con margen. */
export function fitFrame(keys: CityKey[], width = 350, aspect = 0.82): Frame {
  const pts = keys.map((k) => CITY[k]).filter(Boolean);
  if (pts.length < 2) return EUROPE_FRAME;
  const c = Math.cos((47 * Math.PI) / 180);
  let lon0 = Math.min(...pts.map((p) => p.lon)) - 2.4;
  let lon1 = Math.max(...pts.map((p) => p.lon)) + 3.2;
  let lat0 = Math.min(...pts.map((p) => p.lat)) - 1.2;
  let lat1 = Math.max(...pts.map((p) => p.lat)) + 1.4;
  // Ajusta la proporción ancho/alto deseada
  const wDeg = (lon1 - lon0) * c;
  const hDeg = lat1 - lat0;
  if (hDeg / wDeg < aspect) {
    const add = (wDeg * aspect - hDeg) / 2;
    lat0 -= add; lat1 += add;
  } else {
    const add = (hDeg / aspect - wDeg) / c / 2;
    lon0 -= add; lon1 += add;
  }
  return { lon0, lon1, lat0, lat1, width };
}
