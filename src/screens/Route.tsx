import { useState } from 'react';
import { CITIES, CITY, COUNTRIES, type CityKey } from '../data/europe';
import { makeStop, uid, update, useStore, type ResStatus, type Stop } from '../store';
import { daysBetween, fmtDay, fmtHours, fmtRange, stopDepart, todayISO, tripBounds, tripLegs } from '../lib/trip';
import { defaultStart, normalizeDates } from '../lib/route';
import { Back, Field, Icon, Sheet, go } from '../ui';
import { ScanButton } from '../components/Ai';
import { askJSON } from '../lib/gemini';
import { saveFile, shrinkImage } from '../lib/files';

interface TicketScan {
  train?: string; dep?: string; arr?: string; platform?: string | number; coach?: string; seat?: string;
  date?: string; from?: string; to?: string; price?: number | null; currency?: string; reservation?: boolean;
}

const RES_LABEL: Record<ResStatus, string> = { no: 'Sin reserva', necesaria: 'Falta reservar', pagada: 'Reserva pagada' };

export default function RouteScreen() {
  const state = useStore();
  const [adding, setAdding] = useState(false);
  const today = todayISO();
  const bounds = tripBounds(state);
  const legs = tripLegs(state);
  const countries = new Set(state.stops.map((s) => s.country).filter(Boolean)).size;
  const nights = state.stops.reduce((n, s) => n + s.nights, 0);
  const current = [...state.stops].reverse().find((s) => s.arrive <= today && today < stopDepart(s));

  return (
    <main className="screen">
      <header className="header">
        <p className="eyebrow">{bounds ? fmtRange(bounds.start, bounds.end) : 'Sin fechas'}</p>
        <h1 className="h1">Ruta</h1>
        <p className="lead">{state.stops.length} ciudades · {countries} países · {nights} noches</p>
      </header>

      <div className="grid2">
        <a href="#/planificar" className="board" style={{ padding: 14, minHeight: 92, gap: 8, justifyContent: 'space-between', textDecoration: 'none' }}>
          <Icon name="map" size={22} color="#FFB020" />
          <span style={{ display: 'flex', flexDirection: 'column', gap: 2 }}><span style={{ fontSize: 15, fontWeight: 700 }}>Planificar en el mapa</span><span className="xs" style={{ color: '#A8B0B8' }}>Prueba otras ciudades</span></span>
        </a>
        <a href="#/asistente" className="card" style={{ padding: 14, minHeight: 92, gap: 8, justifyContent: 'space-between', textDecoration: 'none', color: 'inherit' }}>
          <Icon name="spark" size={22} color="#C2410C" />
          <span style={{ display: 'flex', flexDirection: 'column', gap: 2 }}><span style={{ fontSize: 15, fontWeight: 700 }}>Armar con IA</span><span className="xs muted">Te propone una ruta</span></span>
        </a>
      </div>

      {state.stops.length === 0 && <div className="card"><p className="empty">Todavía no hay paradas. Añade la primera ciudad o usa el mapa.</p></div>}

      <ol style={{ listStyle: 'none', margin: 0, padding: 0, position: 'relative', display: 'flex', flexDirection: 'column' }}>
        {state.stops.length > 1 && <span aria-hidden="true" style={{ position: 'absolute', left: 13, top: 22, bottom: 40, width: 2, background: '#CBD1D6' }} />}
        {state.stops.map((s, i) => {
          const leg = i > 0 ? legs[i - 1] : null;
          const past = stopDepart(s) <= today;
          const isCur = s === current;
          return (
            <li key={s.id} style={{ display: 'flex', flexDirection: 'column' }}>
              {leg && (
                <a href={`#/parada/${s.id}`} style={{ position: 'relative', display: 'flex', alignItems: 'center', gap: 10, padding: '12px 0 12px 44px', fontSize: 13, color: past ? '#5B636B' : '#13171C', textDecoration: 'none' }}>
                  <Icon name="train" size={16} />
                  <span className="grow">{[s.leg.train, leg.hours ? '≈ ' + fmtHours(leg.hours) : null, leg.via.length ? 'vía ' + leg.via.join(', ') : null].filter(Boolean).join(' · ') || 'Tren'}</span>
                  <span className="xs bold" style={{ color: s.leg.reservation === 'necesaria' ? '#9A3412' : '#5B636B' }}>
                    {s.leg.reservation === 'no' && leg.needsRes ? 'Mira reserva' : RES_LABEL[s.leg.reservation]}
                  </span>
                </a>
              )}
              <a href={`#/parada/${s.id}`} style={{ position: 'relative', display: 'flex', gap: 16, alignItems: 'flex-start', textDecoration: 'none', color: 'inherit' }}>
                <span style={{ flex: 'none', width: isCur ? 16 : 12, height: isCur ? 16 : 12, boxSizing: 'border-box', margin: isCur ? '22px 5px 0' : '18px 7px 0', borderRadius: '50%', background: past ? '#13171C' : '#fff', border: isCur ? '4px solid #C2410C' : past ? 'none' : '2px solid #9AA3AB' }} />
                <span className="card" style={{ flex: 1, padding: '14px 16px', gap: 8, border: isCur ? '2px solid #C2410C' : undefined }}>
                  {isCur && <span className="mono xs bold" style={{ color: '#C2410C', letterSpacing: '.1em' }}>ESTÁS AQUÍ</span>}
                  <span className="row between" style={{ alignItems: 'baseline' }}>
                    <span style={{ fontFamily: 'var(--display)', fontSize: isCur ? 22 : 18, fontWeight: 700 }}>{s.name}</span>
                    <span className="mono xs muted">{fmtRange(s.arrive, stopDepart(s))}</span>
                  </span>
                  <span className="row between">
                    <span className="small muted">{s.country ? COUNTRIES[s.country].name + ' · ' : ''}{s.nights} {s.nights === 1 ? 'noche' : 'noches'}</span>
                    {past ? <span className="chip gray">Visitado</span> : s.lodging.booked ? <span className="chip outline">Alojamiento ✓</span> : <span className="chip warn">Buscar alojamiento</span>}
                  </span>
                </span>
              </a>
            </li>
          );
        })}
      </ol>

      <button className="btn btn-dashed" onClick={() => setAdding(true)}><Icon name="plus" size={18} stroke={2.2} />Añadir parada</button>
      {adding && <AddStopSheet onClose={() => setAdding(false)} />}
    </main>
  );
}

function AddStopSheet({ onClose }: { onClose: () => void }) {
  const state = useStore();
  const [city, setCity] = useState<string>('');
  const [custom, setCustom] = useState('');
  const [nights, setNights] = useState(2);
  const [start, setStart] = useState(defaultStart(state));
  const isFirst = state.stops.length === 0;
  const valid = city === 'OTRA' ? custom.trim().length > 0 : !!city;
  const save = () => {
    update((d) => {
      const key = city === 'OTRA' ? null : (city as CityKey);
      const s = makeStop(key, custom.trim(), isFirst ? start : d.stops[0].arrive, nights);
      d.stops.push(s);
      normalizeDates(d.stops);
    });
    onClose();
  };
  return (
    <Sheet title="Añadir parada" onClose={onClose}>
      <Field label="Ciudad">
        <select className="select" value={city} onChange={(e) => setCity(e.target.value)}>
          <option value="">Elige una ciudad</option>
          {[...CITIES].sort((a, b) => a.name.localeCompare(b.name)).map((c) => <option key={c.key} value={c.key}>{c.name} · {COUNTRIES[c.country].name}</option>)}
          <option value="OTRA">Otra ciudad…</option>
        </select>
      </Field>
      {city === 'OTRA' && <Field label="Nombre de la ciudad" hint="No saldrá en el mapa ni se calcularán horas de tren."><input className="input" value={custom} onChange={(e) => setCustom(e.target.value)} /></Field>}
      {isFirst && <Field label="Fecha de llegada"><input className="input" type="date" value={start} onChange={(e) => setStart(e.target.value)} /></Field>}
      <Field label="Noches"><input className="input" type="number" min={0} max={60} value={nights} onChange={(e) => setNights(Math.max(0, +e.target.value || 0))} /></Field>
      <button className="btn btn-primary" disabled={!valid} onClick={save}>Añadir</button>
    </Sheet>
  );
}

export function StopEditor({ id }: { id: string }) {
  const state = useStore();
  const idx = state.stops.findIndex((s) => s.id === id);
  const stop = state.stops[idx];
  const [sight, setSight] = useState('');
  const [scanMsg, setScanMsg] = useState('');
  if (!stop) return <main className="screen"><Back to="ruta" label="Ruta" /><p className="empty">Esta parada ya no existe.</p></main>;

  const set = (fn: (s: Stop) => void) => update((d) => { fn(d.stops[idx]); normalizeDates(d.stops); });
  const move = (dir: -1 | 1) => update((d) => {
    const j = idx + dir;
    if (j < 0 || j >= d.stops.length) return;
    const first = d.stops[0].arrive;
    [d.stops[idx], d.stops[j]] = [d.stops[j], d.stops[idx]];
    d.stops[0].arrive = first;
    normalizeDates(d.stops);
  });
  const remove = () => {
    if (!confirm(`¿Quitar ${stop.name} de la ruta?`)) return;
    update((d) => {
      const first = d.stops[0].arrive;
      d.stops.splice(idx, 1);
      if (d.stops[0]) d.stops[0].arrive = first;
      normalizeDates(d.stops);
    });
    go('ruta');
  };
  const prev = state.stops[idx - 1];

  return (
    <main className="screen">
      <Back to="ruta" label="Ruta" />
      <header className="header">
        <p className="eyebrow accent">Parada {idx + 1} de {state.stops.length} · {fmtRange(stop.arrive, stopDepart(stop))}</p>
        <h1 className="h1">{stop.name}</h1>
        <div className="row wrap" style={{ gap: 8 }}>
          <a className="btn btn-outline" style={{ minHeight: 40 }} href={`#/ciudad/${stop.id}`}>Ver guía</a>
          <button className="btn btn-ghost" style={{ minHeight: 40 }} disabled={idx === 0} onClick={() => move(-1)} aria-label="Mover antes"><Icon name="up" size={20} />Antes</button>
          <button className="btn btn-ghost" style={{ minHeight: 40 }} disabled={idx === state.stops.length - 1} onClick={() => move(1)} aria-label="Mover después"><Icon name="down" size={20} />Después</button>
        </div>
      </header>

      <section className="card">
        <h2 className="h2">Fechas</h2>
        <div className="grid2">
          {idx === 0 ? (
            <Field label="Llegada"><input className="input" type="date" value={stop.arrive} onChange={(e) => e.target.value && set((s) => { s.arrive = e.target.value; })} /></Field>
          ) : (
            <Field label="Llegada" hint="Se calcula con la parada anterior"><input className="input" value={fmtDay(stop.arrive)} disabled /></Field>
          )}
          <Field label="Noches"><input className="input" type="number" min={0} max={60} value={stop.nights} onChange={(e) => set((s) => { s.nights = Math.max(0, +e.target.value || 0); })} /></Field>
        </div>
        <Field label="Ciudad">
          <select className="select" value={stop.city ?? ''} onChange={(e) => set((s) => {
            const c = CITY[e.target.value];
            if (c) { s.city = c.key; s.name = c.name; s.country = c.country; }
          })}>
            {!stop.city && <option value="">{stop.name}</option>}
            {[...CITIES].sort((a, b) => a.name.localeCompare(b.name)).map((c) => <option key={c.key} value={c.key}>{c.name}</option>)}
          </select>
        </Field>
      </section>

      {idx > 0 && (
        <section className="card">
          <h2 className="h2">Tren desde {prev.name}</h2>
          <p className="hint" style={{ marginTop: -8 }}>{fmtDay(stop.arrive)}. Busca el horario en Rail Planner o en la web del operador, o escanea el billete.</p>
          <ScanButton label="Escanear billete con IA" onImage={async (img, file) => {
            setScanMsg('');
            const r = await askJSON<TicketScan>(
              `Lee este billete o reserva de tren (viaje previsto: ${prev.name} → ${stop.name}, el ${stop.arrive}). ` +
              'Devuelve SOLO JSON con: train (tipo y número, p. ej. "ICE 1003"), dep y arr (HH:MM), platform, coach, seat, date (YYYY-MM-DD), from, to, ' +
              'price (número o null), currency (código ISO de 3 letras), reservation (true si incluye plaza o reserva). Usa "" si un dato no aparece.',
              { images: [img] }
            );
            const rates = state.settings.rates;
            set((s) => {
              if (r.train) s.leg.train = r.train;
              if (r.dep) s.leg.dep = r.dep.slice(0, 5);
              if (r.arr) s.leg.arr = r.arr.slice(0, 5);
              if (r.platform) s.leg.platform = String(r.platform);
              const seat = [r.coach ? `Coche ${r.coach}` : '', r.seat ? `Asiento ${r.seat}` : ''].filter(Boolean).join(' · ');
              if (seat) s.leg.seat = seat;
              if (r.reservation) s.leg.reservation = 'pagada';
              if (r.price && r.reservation) s.leg.cost = Math.round((r.price / (rates[r.currency ?? 'EUR'] ?? 1)) * 100) / 100;
            });
            const blob = file.type.startsWith('image/') ? await shrinkImage(file, 2200, 0.88) : file;
            const fileId = await saveFile(blob);
            update((d) => { d.docs.push({ id: uid(), title: `Billete ${prev.name} → ${stop.name}`, kind: 'billete', note: r.train ?? '', expiry: '', fileId, fileName: file.name, fileType: blob.type || file.type }); });
            setScanMsg('He rellenado los datos y guardado el billete en Documentos. Revísalos.' + (r.date && r.date !== stop.arrive ? ` Ojo: el billete es del ${fmtDay(r.date)}.` : ''));
          }} />
          {scanMsg && <p className="small bold" style={{ margin: 0, color: '#15803D' }}>{scanMsg}</p>}
          <div className="grid2">
            <Field label="Salida"><input className="input" type="time" value={stop.leg.dep} onChange={(e) => set((s) => { s.leg.dep = e.target.value; })} /></Field>
            <Field label="Llegada"><input className="input" type="time" value={stop.leg.arr} onChange={(e) => set((s) => { s.leg.arr = e.target.value; })} /></Field>
            <Field label="Tren"><input className="input" placeholder="EC 177" value={stop.leg.train} onChange={(e) => set((s) => { s.leg.train = e.target.value; })} /></Field>
            <Field label="Vía"><input className="input" value={stop.leg.platform} onChange={(e) => set((s) => { s.leg.platform = e.target.value; })} /></Field>
          </div>
          <Field label="Coche y asiento"><input className="input" placeholder="Coche 254 · Asiento 61" value={stop.leg.seat ?? ''} onChange={(e) => set((s) => { s.leg.seat = e.target.value; })} /></Field>
          <Field label="Reserva">
            <select className="select" value={stop.leg.reservation} onChange={(e) => set((s) => { s.leg.reservation = e.target.value as ResStatus; })}>
              <option value="no">No hace falta</option>
              <option value="necesaria">Hace falta y no la tengo</option>
              <option value="pagada">Ya la tengo</option>
            </select>
          </Field>
          {stop.leg.reservation !== 'no' && (
            <Field label="Precio de la reserva (€)" hint="Si lo apuntas en Gastos, cuenta en tu presupuesto.">
              <input className="input" inputMode="decimal" value={stop.leg.cost ?? ''} onChange={(e) => set((s) => { const v = parseFloat(e.target.value.replace(',', '.')); s.leg.cost = isNaN(v) ? null : v; })} />
            </Field>
          )}
        </section>
      )}

      <section className="card">
        <h2 className="h2">Alojamiento</h2>
        <Field label="Nombre"><input className="input" value={stop.lodging.name} onChange={(e) => set((s) => { s.lodging.name = e.target.value; })} /></Field>
        <Field label="Dirección"><input className="input" value={stop.lodging.address} onChange={(e) => set((s) => { s.lodging.address = e.target.value; })} /></Field>
        <div className="grid2">
          <Field label="Check-in"><input className="input" type="time" value={stop.lodging.checkin} onChange={(e) => set((s) => { s.lodging.checkin = e.target.value; })} /></Field>
          <Field label="Check-out"><input className="input" type="time" value={stop.lodging.checkout} onChange={(e) => set((s) => { s.lodging.checkout = e.target.value; })} /></Field>
        </div>
        <button type="button" role="switch" aria-checked={stop.lodging.booked} className="check" style={{ padding: 0 }} onClick={() => set((s) => { s.lodging.booked = !s.lodging.booked; })}>
          <span className="grow" style={{ fontSize: 15, fontWeight: 600 }}>Ya está reservado</span>
          <span className="switch" />
        </button>
      </section>

      <section className="card">
        <h2 className="h2">Qué ver</h2>
        {stop.sights.map((x) => (
          <div key={x.id} className="row between">
            <span style={{ fontSize: 15 }}>{x.name}</span>
            <button className="icon-btn" aria-label={`Quitar ${x.name}`} onClick={() => set((s) => { s.sights = s.sights.filter((y) => y.id !== x.id); })}><Icon name="trash" size={18} /></button>
          </div>
        ))}
        <form className="row" onSubmit={(e) => { e.preventDefault(); if (!sight.trim()) return; set((s) => { s.sights.push({ id: uid(), name: sight.trim(), done: false }); }); setSight(''); }}>
          <input className="input grow" placeholder="Añadir un sitio" value={sight} onChange={(e) => setSight(e.target.value)} aria-label="Nuevo sitio para ver" />
          <button className="btn btn-outline" type="submit">Añadir</button>
        </form>
      </section>

      <section className="card">
        <h2 className="h2">Notas</h2>
        <textarea className="textarea" value={stop.notes} onChange={(e) => set((s) => { s.notes = e.target.value; })} aria-label="Notas de la parada" />
      </section>

      <button className="btn btn-danger" onClick={remove}><Icon name="trash" size={18} />Quitar esta parada</button>
      {daysBetween(todayISO(), stop.arrive) < 0 && <p className="hint">Esta parada ya ha pasado.</p>}
    </main>
  );
}
