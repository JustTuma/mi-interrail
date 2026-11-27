import { CITY, COUNTRIES, CURRENCY_INFO, fastestPath, type CityKey } from '../data/europe';
import { addDaysISO, type Leg, type State, type Stop } from '../store';

const MONTHS = ['ene', 'feb', 'mar', 'abr', 'may', 'jun', 'jul', 'ago', 'sept', 'oct', 'nov', 'dic'];

export function todayISO(): string {
  const d = new Date();
  const p = (n: number) => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}`;
}

export function daysBetween(a: string, b: string): number {
  const ta = Date.UTC(+a.slice(0, 4), +a.slice(5, 7) - 1, +a.slice(8, 10));
  const tb = Date.UTC(+b.slice(0, 4), +b.slice(5, 7) - 1, +b.slice(8, 10));
  return Math.round((tb - ta) / 86400000);
}

export function fmtDay(iso: string): string {
  if (!iso) return '';
  return `${+iso.slice(8, 10)} ${MONTHS[+iso.slice(5, 7) - 1]}`;
}

export function fmtRange(a: string, b: string): string {
  if (a === b) return fmtDay(a);
  if (a.slice(0, 7) === b.slice(0, 7)) return `${+a.slice(8, 10)} – ${fmtDay(b)}`;
  return `${fmtDay(a)} – ${fmtDay(b)}`;
}

export function fmtHours(h: number): string {
  const hh = Math.floor(h);
  const mm = Math.round((h - hh) * 60);
  if (mm === 60) return `${hh + 1} h`;
  return mm ? `${hh} h ${mm} min` : `${hh} h`;
}

export function fmtMoney(n: number, currency = 'EUR', decimals?: number): string {
  const d = decimals ?? (Math.abs(n) >= 100 || Number.isInteger(n) ? 0 : 2);
  const s = n.toLocaleString('es-ES', { minimumFractionDigits: d, maximumFractionDigits: d, useGrouping: true });
  const sym = CURRENCY_INFO[currency]?.symbol ?? currency;
  return `${s} ${sym}`;
}

export function parseAmount(s: string): number {
  const clean = s.trim().replace(/\s/g, '');
  if (!clean) return 0;
  // "1.234,56" o "1234.56" o "12,5"
  let v: number;
  if (clean.includes(',')) v = parseFloat(clean.replace(/\./g, '').replace(',', '.'));
  else v = parseFloat(clean);
  return isNaN(v) ? 0 : v;
}

export function stopDepart(s: Stop): string {
  return addDaysISO(s.arrive, s.nights);
}

export interface TripLeg {
  index: number;
  from: { name: string; city: CityKey | null };
  to: { name: string; city: CityKey | null };
  date: string;
  leg: Leg | null;
  stop: Stop | null; // parada de llegada (null en la vuelta)
  hours: number | null;
  via: string[];
  needsRes: boolean;
  isReturn: boolean;
}

export function tripLegs(state: State): TripLeg[] {
  const { stops, settings } = state;
  const out: TripLeg[] = [];
  for (let i = 1; i < stops.length; i++) {
    const a = stops[i - 1];
    const b = stops[i];
    const p = a.city && b.city ? fastestPath(a.city, b.city) : null;
    out.push({
      index: i,
      from: { name: a.name, city: a.city },
      to: { name: b.name, city: b.city },
      date: b.arrive,
      leg: b.leg,
      stop: b,
      hours: p ? p.hours : null,
      via: p ? p.via.map((k) => CITY[k].name) : [],
      needsRes: b.leg.reservation !== 'no' || (p ? p.res : false),
      isReturn: false
    });
  }
  const last = stops[stops.length - 1];
  if (last && settings.includeReturn && settings.homeCity && last.city !== settings.homeCity) {
    const p = last.city ? fastestPath(last.city, settings.homeCity) : null;
    out.push({
      index: stops.length,
      from: { name: last.name, city: last.city },
      to: { name: CITY[settings.homeCity]?.name ?? 'Casa', city: settings.homeCity },
      date: stopDepart(last),
      leg: null,
      stop: null,
      hours: p ? p.hours : null,
      via: p ? p.via.map((k) => CITY[k].name) : [],
      needsRes: p ? p.res : false,
      isReturn: true
    });
  }
  return out;
}

export function tripBounds(state: State): { start: string; end: string; days: number } | null {
  const s = state.stops;
  if (!s.length) return null;
  const start = s[0].arrive;
  const end = stopDepart(s[s.length - 1]);
  return { start, end, days: daysBetween(start, end) + 1 };
}

export type Phase = 'empty' | 'before' | 'during' | 'after';

export function tripPhase(state: State, today = todayISO()): { phase: Phase; dayN: number; current: Stop | null; daysToGo: number } {
  const b = tripBounds(state);
  if (!b) return { phase: 'empty', dayN: 0, current: null, daysToGo: 0 };
  if (today < b.start) return { phase: 'before', dayN: 0, current: null, daysToGo: daysBetween(today, b.start) };
  if (today > b.end) return { phase: 'after', dayN: b.days, current: null, daysToGo: 0 };
  const current = [...state.stops].reverse().find((s) => s.arrive <= today) ?? null;
  return { phase: 'during', dayN: daysBetween(b.start, today) + 1, current, daysToGo: 0 };
}

export interface PassOption { type: 'flexi' | 'continuo'; days: number; months: number; label: string }
export const PASS_OPTIONS: PassOption[] = [
  { type: 'flexi', days: 4, months: 1, label: '4 días en 1 mes' },
  { type: 'flexi', days: 5, months: 1, label: '5 días en 1 mes' },
  { type: 'flexi', days: 7, months: 1, label: '7 días en 1 mes' },
  { type: 'flexi', days: 10, months: 2, label: '10 días en 2 meses' },
  { type: 'flexi', days: 15, months: 2, label: '15 días en 2 meses' },
  { type: 'continuo', days: 15, months: 0, label: '15 días seguidos' },
  { type: 'continuo', days: 22, months: 0, label: '22 días seguidos' },
  { type: 'continuo', days: 30, months: 1, label: '1 mes seguido' },
  { type: 'continuo', days: 60, months: 2, label: '2 meses seguidos' },
  { type: 'continuo', days: 90, months: 3, label: '3 meses seguidos' }
];

export function passLabel(st: State['settings']): string {
  const o = PASS_OPTIONS.find((p) => p.type === st.passType && p.days === st.passDays);
  if (o) return o.label;
  return st.passType === 'continuo' ? `${st.passDays} días seguidos` : `${st.passDays} días en ${st.passMonths} ${st.passMonths === 1 ? 'mes' : 'meses'}`;
}

function addMonthsISO(iso: string, months: number): string {
  const [y, m, d] = iso.split('-').map(Number);
  return new Date(Date.UTC(y, m - 1 + months, d)).toISOString().slice(0, 10);
}

/** Desde y hasta cuándo vale el pase. */
export function passValidity(state: State): { start: string; end: string; fromRoute: boolean } | null {
  const st = state.settings;
  const legs = tripLegs(state);
  const start = st.passStart || legs[0]?.date || state.stops[0]?.arrive || '';
  if (!start) return null;
  const end = st.passType === 'continuo'
    ? (st.passDays % 30 === 0 ? addDaysISO(addMonthsISO(start, st.passDays / 30), -1) : addDaysISO(start, st.passDays - 1))
    : addDaysISO(addMonthsISO(start, st.passMonths), -1);
  return { start, end, fromRoute: !st.passStart };
}

export function passSummary(state: State, today = todayISO()) {
  const legs = tripLegs(state);
  const used = legs.filter((l) => l.date < today).length;
  const todayLegs = legs.filter((l) => l.date === today).length;
  const planned = legs.length - used;
  const continuous = state.settings.passType === 'continuo';
  const validity = passValidity(state);
  const outside = validity ? legs.filter((l) => l.date < validity.start || l.date > validity.end) : [];
  // En el pase continuo no se cuentan días de viaje: vale para todos los trenes dentro de su validez
  const total = continuous ? legs.length : state.settings.passDays;
  return {
    legs,
    used: used + todayLegs,
    planned: planned - todayLegs,
    free: continuous ? 0 : Math.max(0, total - legs.length),
    total,
    over: !continuous && legs.length > total,
    continuous,
    validity,
    outside
  };
}

export function recommendPass(days: number): string {
  if (days <= 0) return '—';
  if (days <= 4) return '4 días en 1 mes';
  if (days <= 5) return '5 días en 1 mes';
  if (days <= 7) return '7 días en 1 mes';
  if (days <= 10) return '10 días en 2 meses';
  if (days <= 15) return '15 días en 2 meses';
  return 'Pase continuo';
}

export function countryOf(stop: Stop | null) {
  if (!stop?.country) return null;
  return COUNTRIES[stop.country];
}

export function spentSummary(state: State, today = todayISO()) {
  const total = state.expenses.reduce((s, e) => s + e.eur, 0);
  const byCat: Record<string, number> = {};
  state.expenses.forEach((e) => (byCat[e.category] = (byCat[e.category] ?? 0) + e.eur));
  const b = tripBounds(state);
  let daysElapsed = 0;
  let daysLeft = 0;
  if (b) {
    if (today < b.start) { daysElapsed = 0; daysLeft = b.days; }
    else if (today > b.end) { daysElapsed = b.days; daysLeft = 0; }
    else { daysElapsed = daysBetween(b.start, today) + 1; daysLeft = b.days - daysElapsed + 1; }
  }
  const budget = state.settings.budget;
  const remaining = budget - total;
  return {
    total,
    byCat,
    budget,
    remaining,
    avg: daysElapsed ? total / daysElapsed : 0,
    perDayLeft: daysLeft ? remaining / daysLeft : 0,
    expectedShare: b && b.days ? Math.min(1, daysElapsed / b.days) : 0,
    daysElapsed,
    daysLeft
  };
}

/** Recordatorios automáticos para hoy según la ruta. */
export function smartTasks(state: State, today = todayISO()): { id: string; label: string }[] {
  const tasks: { id: string; label: string }[] = [];
  const legs = tripLegs(state);
  const tomorrow = addDaysISO(today, 1);
  const soon = legs.filter((l) => l.date >= today && l.date <= addDaysISO(today, 3));
  for (const l of soon) {
    if (l.leg?.reservation === 'necesaria') {
      tasks.push({ id: `res-${l.date}-${l.to.name}`, label: `Reservar asiento: ${l.from.name} → ${l.to.name} (${fmtDay(l.date)})` });
    } else if (!l.leg && l.needsRes) {
      tasks.push({ id: `res-${l.date}-${l.to.name}`, label: `Mira si necesitas reserva: ${l.from.name} → ${l.to.name}` });
    }
  }
  const next = legs.find((l) => l.date === today || l.date === tomorrow);
  if (next) {
    const when = next.date === today ? 'hoy' : 'mañana';
    tasks.push({ id: `act-${next.date}`, label: `Activar el día de viaje del pase (${when})` });
    const leaving = state.stops.find((s) => stopDepart(s) === next.date);
    if (leaving?.lodging.checkout) tasks.push({ id: `co-${next.date}`, label: `Check-out del alojamiento antes de las ${leaving.lodging.checkout}` });
    tasks.push({ id: `food-${next.date}`, label: 'Comprar agua y comida para el tren' });
    tasks.push({ id: `map-${next.date}`, label: `Descargar el mapa de ${next.to.name} sin conexión` });
    const nextStop = next.stop;
    const fromStop = state.stops.find((s) => s.name === next.from.name);
    if (nextStop?.country && fromStop?.country && COUNTRIES[nextStop.country].currency !== COUNTRIES[fromStop.country].currency) {
      const cur = COUNTRIES[nextStop.country].currency;
      tasks.push({ id: `cur-${next.date}`, label: `En ${nextStop.name} se paga en ${CURRENCY_INFO[cur]?.name.toLowerCase() ?? cur}` });
    }
  }
  const pending = state.stops.filter((s) => !s.lodging.booked && s.arrive >= today && s.arrive <= addDaysISO(today, 7));
  pending.forEach((s) => tasks.push({ id: `lod-${s.id}`, label: `Reservar alojamiento en ${s.name} (${fmtDay(s.arrive)})` }));
  return tasks;
}
