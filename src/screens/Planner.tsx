import { useMemo, useState } from 'react';
import { CITIES, CITY, EUROPE_FRAME, fastestPath, fitFrame, type CityKey } from '../data/europe';
import { update, useStore } from '../store';
import { fmtHours, recommendPass } from '../lib/trip';
import { applyRoute, defaultStart } from '../lib/route';
import MapView from '../components/MapView';
import { Back, Icon, go } from '../ui';

export default function Planner() {
  const state = useStore();
  const initial = state.stops.map((s) => s.city).filter((k): k is CityKey => !!k);
  const [route, setRoute] = useState<CityKey[]>(initial);
  const [zoom, setZoom] = useState<'europa' | 'ruta'>('europa');
  const nightsOf = (k: CityKey) => state.stops.find((s) => s.city === k)?.nights ?? 2;
  const [nights, setNights] = useState<Record<string, number>>(() => Object.fromEntries(initial.map((k) => [k, nightsOf(k)])));

  const tap = (k: CityKey) => {
    setRoute((r) => (r.includes(k) ? r.filter((x) => x !== k) : [...r, k]));
    setNights((n) => ({ [k]: 2, ...n }));
  };

  const legs = useMemo(() => {
    const out: { from: CityKey; to: CityKey; hours: number; res: boolean; via: string[] }[] = [];
    for (let i = 0; i + 1 < route.length; i++) {
      const p = fastestPath(route[i], route[i + 1]);
      if (p) out.push({ from: route[i], to: route[i + 1], hours: p.hours, res: p.res, via: p.via.map((k) => CITY[k].name) });
    }
    return out;
  }, [route]);

  const home = state.settings.homeCity;
  const returnLeg = state.settings.includeReturn && home && route.length && route[route.length - 1] !== home ? 1 : 0;
  const days = legs.length ? legs.length + returnLeg : 0;
  const hours = legs.reduce((s, l) => s + l.hours, 0);
  const totalNights = route.reduce((s, k) => s + (nights[k] ?? 2), 0);
  const frame = zoom === 'ruta' && route.length > 1 ? fitFrame(route, 350, 0.9) : EUROPE_FRAME;

  const save = () => {
    const removed = state.stops.filter((s) => !s.city || !route.includes(s.city));
    if (removed.length && !confirm(`Se quitarán de tu ruta: ${removed.map((s) => s.name).join(', ')}. ¿Seguir?`)) return;
    update((d) => applyRoute(d, route.map((k) => ({ city: k, nights: nights[k] ?? 2 })), defaultStart(d)));
    go('ruta');
  };

  return (
    <main className="screen">
      <Back to="ruta" label="Ruta" />
      <header className="header">
        <p className="eyebrow accent">{route.length} paradas · {legs.length} trenes · {totalNights} noches</p>
        <h1 className="h1">Planificar ruta</h1>
        <p className="lead">Toca las ciudades en el orden en que quieres ir. Vuelve a tocar una para quitarla.</p>
      </header>

      <section className="card" style={{ padding: 0, overflow: 'hidden', gap: 0 }} aria-label="Mapa para planificar">
        <MapView frame={frame} route={route} showNetwork extraCities={CITIES.map((c) => c.key)} onTap={tap}
          ariaLabel={`Mapa de Europa con ${route.length} ciudades elegidas`} />
        <div className="row between" style={{ padding: '10px 12px 0' }}>
          <div className="seg" style={{ flex: 1 }}>
            <button aria-pressed={zoom === 'europa'} onClick={() => setZoom('europa')}>Toda Europa</button>
            <button aria-pressed={zoom === 'ruta'} onClick={() => setZoom('ruta')} disabled={route.length < 2}>Mi ruta</button>
          </div>
        </div>
        <div className="legend">
          <span><span style={{ width: 18, height: 4, borderRadius: 2, background: '#C2410C' }} />Tu ruta</span>
          <span><span style={{ width: 18, height: 2, background: '#A3ACB3' }} />Tren directo</span>
          <span><span style={{ width: 10, height: 10, borderRadius: '50%', border: '1.5px solid #13171C', background: '#fff' }} />Ciudad</span>
        </div>
      </section>

      <section className="board" aria-label="Resumen de la ruta">
        <dl className="stat-grid">
          <div><dt className="label">Días de viaje</dt><dd className="big" style={{ fontSize: 24 }}>{days}</dd><dd className="xs" style={{ color: '#A8B0B8' }}>{returnLeg ? 'con la vuelta a casa' : 'trenes'}</dd></div>
          <div><dt className="label">En tren</dt><dd className="big" style={{ fontSize: 24 }}>≈ {Math.round(hours)} h</dd><dd className="xs" style={{ color: '#A8B0B8' }}>sin la vuelta</dd></div>
          <div><dt className="label">Con reserva</dt><dd className="mono bold" style={{ fontSize: 24 }}>{legs.filter((l) => l.res).length}</dd><dd className="xs" style={{ color: '#A8B0B8' }}>trayectos</dd></div>
          <div><dt className="label">Pase ideal</dt><dd style={{ fontFamily: 'var(--display)', fontSize: 17, fontWeight: 700, lineHeight: 1.2 }}>{recommendPass(days)}</dd>
            {state.settings.passType === 'flexi' && days > state.settings.passDays && <dd className="xs" style={{ color: '#FFB020' }}>Tu pase tiene {state.settings.passDays} días</dd>}</div>
        </dl>
      </section>

      <section className="card flush" aria-labelledby="tr">
        <div className="card-head"><h2 id="tr" className="h2">Paradas y trenes</h2></div>
        {route.length === 0 && <p className="empty">Elige ciudades en el mapa.</p>}
        <ol className="list">
          {route.map((k, i) => (
            <li key={k}>
              <div className="list-row">
                <span className="mono bold" style={{ flex: 'none', width: 26, height: 26, borderRadius: '50%', background: '#C2410C', color: '#fff', display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: 12 }}>{i + 1}</span>
                <div className="col"><span className="title">{CITY[k].name}</span>
                  {legs[i - 1] && <span className="sub">≈ {fmtHours(legs[i - 1].hours)}{legs[i - 1].via.length ? ' · vía ' + legs[i - 1].via.join(', ') : ''}{legs[i - 1].res ? ' · reserva' : ''}</span>}
                </div>
                <label className="row" style={{ gap: 6 }}>
                  <span className="xs muted">Noches</span>
                  <input className="input" style={{ width: 64, minHeight: 40, padding: '0 8px', textAlign: 'center' }} type="number" min={0} max={60}
                    value={nights[k] ?? 2} onChange={(e) => setNights((n) => ({ ...n, [k]: Math.max(0, +e.target.value || 0) }))} aria-label={`Noches en ${CITY[k].name}`} />
                </label>
              </div>
            </li>
          ))}
        </ol>
      </section>

      <div className="btn-row">
        <button className="btn btn-outline" onClick={() => setRoute([])}>Empezar de cero</button>
        <button className="btn btn-primary" disabled={!route.length} onClick={save}><Icon name="check" size={18} />Guardar ruta</button>
      </div>
      <p className="hint">Horas aproximadas por la conexión más rápida habitual. Comprueba los horarios en Rail Planner antes de viajar.</p>
    </main>
  );
}
