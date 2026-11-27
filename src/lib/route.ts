import { CITY, type CityKey } from '../data/europe';
import { addDaysISO, makeStop, type State, type Stop } from '../store';

/** Las fechas se encadenan: cada parada empieza cuando termina la anterior. */
export function normalizeDates(stops: Stop[]) {
  for (let i = 1; i < stops.length; i++) {
    stops[i].arrive = addDaysISO(stops[i - 1].arrive, stops[i - 1].nights);
  }
}

/** Sustituye la ruta por una lista de ciudades, conservando los datos de las paradas que ya existían. */
export function applyRoute(draft: State, plan: { city: CityKey; nights: number }[], start: string) {
  const pool = [...draft.stops];
  const next: Stop[] = plan.map((p, i) => {
    const idx = pool.findIndex((s) => s.city === p.city);
    let s: Stop;
    if (idx >= 0) {
      s = pool.splice(idx, 1)[0];
      s.nights = p.nights;
    } else {
      s = makeStop(p.city, CITY[p.city]?.name ?? p.city, start, p.nights);
    }
    if (i === 0) s.arrive = start;
    return s;
  });
  normalizeDates(next);
  draft.stops = next;
}

export function defaultStart(state: State): string {
  if (state.stops[0]?.arrive) return state.stops[0].arrive;
  const d = new Date();
  d.setDate(d.getDate() + 30);
  return d.toISOString().slice(0, 10);
}
