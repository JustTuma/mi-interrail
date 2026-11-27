import { useSyncExternalStore } from 'react';
import { CITY, DEFAULT_RATES, type CityKey, type CountryCode } from './data/europe';

export type ResStatus = 'no' | 'necesaria' | 'pagada';
export type Category = 'Alojamiento' | 'Comida' | 'Transporte' | 'Actividades' | 'Otros';
export const CATEGORIES: Category[] = ['Alojamiento', 'Comida', 'Transporte', 'Actividades', 'Otros'];

export interface Leg {
  train: string;
  dep: string;
  arr: string;
  platform: string;
  seat?: string;
  reservation: ResStatus;
  cost: number | null;
}

export interface Lodging {
  name: string;
  address: string;
  checkin: string;
  checkout: string;
  booked: boolean;
}

export interface Sight { id: string; name: string; done: boolean }

export interface Stop {
  id: string;
  city: CityKey | null;
  name: string;
  country: CountryCode | null;
  arrive: string; // YYYY-MM-DD
  nights: number;
  lodging: Lodging;
  leg: Leg; // tren con el que llegas a esta parada (no aplica a la primera)
  sights: Sight[];
  notes: string;
}

export interface Expense {
  id: string;
  date: string;
  amount: number;
  currency: string;
  eur: number;
  category: Category;
  note: string;
  stopId: string | null;
}

export type DocKind = 'identidad' | 'salud' | 'seguro' | 'billete' | 'alojamiento' | 'otro';
export interface Doc {
  id: string;
  title: string;
  kind: DocKind;
  note: string;
  expiry: string;
  fileId: string | null;
  fileName: string;
  fileType: string;
}

export interface DiaryEntry {
  id: string;
  date: string;
  stopId: string | null;
  text: string;
  photoIds: string[];
}

export interface PackItem { id: string; label: string; cat: string; done: boolean }

export interface Settings {
  tripName: string;
  homeCity: CityKey | null;
  passType: 'flexi' | 'continuo';
  passDays: number; // flexi: días de viaje; continuo: días de validez
  passMonths: number; // flexi: periodo en meses
  passClass: '1ª' | '2ª';
  passStart: string; // primer día de validez (vacío: el primer tren de la ruta)
  passAge: 'Joven' | 'Adulto' | 'Senior';
  passHolder: string;
  includeReturn: boolean;
  budget: number;
  geminiKey: string;
  geminiModel: string;
  rates: Record<string, number>;
  ratesUpdated: string | null;
  modelMigrated?: boolean;
}

export interface State {
  version: 1;
  started: boolean;
  settings: Settings;
  stops: Stop[];
  expenses: Expense[];
  docs: Doc[];
  diary: DiaryEntry[];
  packing: PackItem[];
  exitList: PackItem[];
  checks: Record<string, boolean>;
}

export function uid(): string {
  if (typeof crypto !== 'undefined' && 'randomUUID' in crypto) {
    try { return crypto.randomUUID(); } catch { /* contexto no seguro */ }
  }
  return Date.now().toString(36) + Math.random().toString(36).slice(2, 10);
}

export const emptyLeg = (): Leg => ({ train: '', dep: '', arr: '', platform: '', seat: '', reservation: 'no', cost: null });
export const emptyLodging = (): Lodging => ({ name: '', address: '', checkin: '15:00', checkout: '11:00', booked: false });

export function makeStop(city: CityKey | null, name: string, arrive: string, nights: number): Stop {
  const c = city ? CITY[city] : null;
  return {
    id: uid(),
    city,
    name: c ? c.name : name,
    country: c ? c.country : null,
    arrive,
    nights,
    lodging: emptyLodging(),
    leg: emptyLeg(),
    sights: [],
    notes: ''
  };
}

const PACK_DEFAULT: [string, string][] = [
  ['Documentos', 'DNI o pasaporte'], ['Documentos', 'Tarjeta Sanitaria Europea'], ['Documentos', 'Pase Interrail en el móvil'],
  ['Documentos', 'Tarjeta bancaria sin comisiones'],
  ['Tecnología', 'Cargador y cable'], ['Tecnología', 'Batería externa'], ['Tecnología', 'Auriculares'],
  ['Ropa', 'Camisetas'], ['Ropa', 'Sudadera ligera'], ['Ropa', 'Chubasquero'], ['Ropa', 'Bañador'], ['Ropa', 'Chanclas para la ducha'],
  ['Para el hostal', 'Candado para la taquilla'], ['Para el hostal', 'Toalla de microfibra'], ['Para el hostal', 'Tapones y antifaz'],
  ['Botiquín', 'Ibuprofeno y tiritas'], ['Botiquín', 'Crema solar']
];
const EXIT_DEFAULT = ['Cargador del enchufe', 'Toalla del tendedero', 'Candado de la taquilla', 'Ropa de la taquilla', 'Pasaporte y cartera', 'Llave o tarjeta devuelta'];

export function defaultSettings(): Settings {
  return {
    tripName: 'Mi Interrail',
    homeCity: 'MAD',
    passType: 'flexi',
    passDays: 10,
    passMonths: 2,
    passClass: '2ª',
    passStart: '',
    passAge: 'Adulto',
    passHolder: '',
    includeReturn: true,
    budget: 1500,
    geminiKey: '',
    geminiModel: 'gemini-3.5-flash-lite',
    rates: { ...DEFAULT_RATES },
    ratesUpdated: null
  };
}

function baseState(): State {
  return {
    version: 1,
    started: false,
    settings: defaultSettings(),
    stops: [],
    expenses: [],
    docs: [],
    diary: [],
    packing: PACK_DEFAULT.map(([cat, label]) => ({ id: uid(), cat, label, done: false })),
    exitList: EXIT_DEFAULT.map((label) => ({ id: uid(), cat: 'Salida', label, done: false })),
    checks: {}
  };
}

export function exampleStops(start: string): Stop[] {
  const plan: [CityKey, number, ResStatus][] = [
    ['MAD', 1, 'no'], ['BCN', 2, 'pagada'], ['PAR', 3, 'pagada'], ['AMS', 2, 'pagada'],
    ['BER', 2, 'no'], ['PRG', 3, 'no'], ['VIE', 2, 'necesaria'], ['BUD', 5, 'no']
  ];
  let date = start;
  return plan.map(([key, nights, res]) => {
    const s = makeStop(key, '', date, nights);
    s.leg.reservation = res;
    date = addDaysISO(date, nights);
    return s;
  });
}

export function addDaysISO(iso: string, n: number): string {
  const [y, m, d] = iso.split('-').map(Number);
  const dt = new Date(Date.UTC(y, m - 1, d + n));
  return dt.toISOString().slice(0, 10);
}

// ---------------- Almacenamiento ----------------
const KEY = 'mi-interrail-v1';
let state: State = load();
const listeners = new Set<() => void>();

function load(): State {
  try {
    const raw = localStorage.getItem(KEY);
    if (raw) {
      const parsed = JSON.parse(raw) as State;
      const base = baseState();
      const settings = { ...base.settings, ...parsed.settings };
      // Los primeros modelos que usaba la app ya no sirven para cuentas nuevas o tienen poca cuota
      if (!settings.modelMigrated) { settings.geminiModel = 'gemini-3.5-flash-lite'; settings.modelMigrated = true; }
      return { ...base, ...parsed, settings };
    }
  } catch { /* sin datos */ }
  return baseState();
}

function save() {
  try { localStorage.setItem(KEY, JSON.stringify(state)); } catch { /* almacenamiento lleno o bloqueado */ }
}

export function getState(): State { return state; }

let changeListener: (() => void) | null = null;
/** La nube se entera de cada cambio local para subirlo. */
export function setChangeListener(fn: () => void) { changeListener = fn; }

export function update(fn: (draft: State) => void) {
  const draft = structuredClone(state);
  fn(draft);
  state = draft;
  save();
  listeners.forEach((l) => l());
  changeListener?.();
}

export function replaceState(next: State, fromCloud = false) {
  state = { ...baseState(), ...next, settings: { ...defaultSettings(), ...next.settings } };
  save();
  listeners.forEach((l) => l());
  if (!fromCloud) changeListener?.();
}

export function resetAll() {
  state = baseState();
  save();
  listeners.forEach((l) => l());
}

function subscribe(l: () => void) {
  listeners.add(l);
  return () => listeners.delete(l);
}

export function useStore(): State {
  return useSyncExternalStore(subscribe, getState, getState);
}
