import { useState, type CSSProperties } from 'react';
import { update, useStore, type Settings } from '../store';
import { PASS_OPTIONS, daysBetween, fmtDay, passLabel, passSummary, recommendPass, todayISO } from '../lib/trip';
import { Field, Icon, Sheet } from '../ui';

export default function Pass() {
  const state = useStore();
  const today = todayISO();
  const { legs, used, total, over, continuous, validity, outside, free } = passSummary(state, today);
  const s = state.settings;
  const [editing, setEditing] = useState(false);
  const nextIdx = legs.findIndex((l) => l.date >= today);
  const resLegs = legs.filter((l) => (l.leg && l.leg.reservation !== 'no') || l.needsRes);
  const paid = legs.reduce((sum, l) => sum + (l.leg?.reservation === 'pagada' ? l.leg.cost ?? 0 : 0), 0);
  const abbr = (x: { name: string; city: string | null }) => x.city ?? x.name.slice(0, 3).toUpperCase();
  const cells = Array.from({ length: continuous ? legs.length : Math.max(total, legs.length) }, (_, i) => legs[i] ?? null);
  const validDaysLeft = validity ? Math.max(0, daysBetween(today < validity.start ? validity.start : today, validity.end) + 1) : 0;

  let eyebrow = over ? `Te faltan ${legs.length - total} días de pase` : `Quedan ${free} días libres`;
  if (continuous) eyebrow = validity ? `Válido hasta el ${fmtDay(validity.end)}` : 'Pase continuo';

  return (
    <main className="screen">
      <header className="header">
        <p className="eyebrow">{eyebrow}</p>
        <h1 className="h1">Mi pase</h1>
      </header>

      <section aria-label="Pase Interrail" style={{ background: '#C2410C', color: '#fff', borderRadius: 20, padding: 20, display: 'flex', flexDirection: 'column', gap: 16, overflow: 'hidden' }}>
        <div className="row between" style={{ alignItems: 'flex-start' }}>
          <div className="stack" style={{ gap: 6 }}>
            <span className="mono bold small" style={{ letterSpacing: '.1em' }}>INTERRAIL GLOBAL PASS</span>
            <span style={{ fontFamily: 'var(--display)', fontSize: 28, fontWeight: 700, lineHeight: 1.1 }}>{passLabel(s)}</span>
            <span style={{ fontSize: 14 }}>{s.passClass} clase · {s.passAge}</span>
          </div>
          <button className="icon-btn" aria-label="Editar pase" onClick={() => setEditing(true)} style={{ background: 'rgba(255,255,255,.2)', color: '#fff', marginTop: -6, marginRight: -6 }}>
            <Icon name="edit" size={20} />
          </button>
        </div>
        <div aria-hidden="true" style={{ position: 'relative', borderTop: '2px dashed rgba(255,255,255,.55)', margin: '0 -20px' }}>
          <span style={{ position: 'absolute', left: -10, top: -11, width: 20, height: 20, borderRadius: '50%', background: '#F2F4F3' }} />
          <span style={{ position: 'absolute', right: -10, top: -11, width: 20, height: 20, borderRadius: '50%', background: '#F2F4F3' }} />
        </div>
        <dl className="grid3" style={{ margin: 0 }}>
          {(continuous
            ? [['Trenes hechos', used], ['Por hacer', legs.length - used], ['Días de validez', validDaysLeft]]
            : [['Usados', used], ['Por usar', legs.length - used], ['Libres', free]]
          ).map(([k, v]) => (
            <div key={k} style={{ display: 'flex', flexDirection: 'column', gap: 4 }}><dt className="mono xs" style={{ letterSpacing: '.08em', textTransform: 'uppercase' }}>{k}</dt><dd style={{ margin: 0, fontFamily: 'var(--display)', fontSize: 24, fontWeight: 700 }}>{v}</dd></div>
          ))}
        </dl>
        <div className="stack" style={{ gap: 4, fontSize: 13 }}>
          {validity && <span>Válido del {fmtDay(validity.start)} al {fmtDay(validity.end)} {validity.end.slice(0, 4)}{validity.fromRoute ? ' (desde tu primer tren)' : ''}</span>}
          {s.passHolder && <span>Titular: {s.passHolder}</span>}
        </div>
      </section>

      {over && <p className="note">Tu ruta tiene {legs.length} días de tren y tu pase {total}. Te conviene un pase de {recommendPass(legs.length)}, o pagar algún tren aparte.</p>}
      {outside.length > 0 && <p className="note">{outside.length === 1 ? 'Un tren de tu ruta queda' : `${outside.length} trenes de tu ruta quedan`} fuera de la validez del pase: {outside.map((l) => `${l.from.name} → ${l.to.name} (${fmtDay(l.date)})`).join(', ')}.</p>}

      <section aria-labelledby="dias" className="stack">
        <h2 id="dias" className="h2">{continuous ? 'Tus trenes' : 'Días de viaje'}</h2>
        {cells.length === 0 && <div className="card"><p className="empty">Añade paradas a tu ruta para ver aquí tus días de tren.</p></div>}
        <ol style={{ listStyle: 'none', margin: 0, padding: 0, display: 'grid', gridTemplateColumns: 'repeat(5, minmax(0,1fr))', gap: 8 }}>
          {cells.map((l, i) => {
            const isUsed = !!l && l.date < today;
            const isNext = i === nextIdx;
            const extra = !continuous && i >= total;
            const style: CSSProperties = { height: 76, borderRadius: 12, padding: 8, display: 'flex', flexDirection: 'column', justifyContent: 'space-between' };
            if (!l) return <li key={i} style={{ ...style, border: '2px dashed #9AA3AB', color: '#5B636B', padding: 7 }}><span className="mono" style={{ fontSize: 10 }}>{String(i + 1).padStart(2, '0')}</span><span className="small bold">Libre</span><span /></li>;
            return (
              <li key={i} aria-current={isNext ? 'true' : undefined} style={{ ...style, background: isUsed ? '#13171C' : '#fff', color: isUsed ? '#fff' : '#13171C', border: isNext ? '2px solid #C2410C' : extra ? '2px solid #B42318' : isUsed ? 'none' : '1px solid #CBD1D6', padding: isNext || extra ? 7 : 8 }}>
                <span className="mono" style={{ fontSize: 10, fontWeight: isNext ? 700 : 500, color: isNext ? '#C2410C' : isUsed ? '#A8B0B8' : '#5B636B' }}>{String(i + 1).padStart(2, '0')}</span>
                <span style={{ fontSize: 14, fontWeight: 700, color: isNext ? '#C2410C' : undefined }}>{fmtDay(l.date)}</span>
                <span className="mono" style={{ fontSize: 9, color: isUsed ? '#C9CFD4' : '#3F474F' }}>{l.isReturn ? 'VUELTA' : `${abbr(l.from)}–${abbr(l.to)}`}</span>
              </li>
            );
          })}
        </ol>
        {cells.length > 0 && (
          <div className="row wrap xs muted" style={{ gap: 14 }}>
            <span className="row" style={{ gap: 6 }}><span style={{ width: 10, height: 10, borderRadius: 3, background: '#13171C' }} />Hecho</span>
            <span className="row" style={{ gap: 6 }}><span style={{ width: 10, height: 10, borderRadius: 3, border: '2px solid #C2410C' }} />Siguiente</span>
            <span className="row" style={{ gap: 6 }}><span style={{ width: 10, height: 10, borderRadius: 3, border: '1px solid #9AA3AB', background: '#fff' }} />Planificado</span>
            {!continuous && <span className="row" style={{ gap: 6 }}><span style={{ width: 10, height: 10, borderRadius: 3, border: '1px dashed #5B636B' }} />Libre</span>}
          </div>
        )}
      </section>

      <section className="card flush" aria-labelledby="res">
        <div className="card-head"><h2 id="res" className="h2">Reservas</h2>{paid > 0 && <span className="small bold muted">{paid} € pagados</span>}</div>
        {resLegs.length === 0 && <p className="empty">Ningún tren de tu ruta necesita reserva por ahora.</p>}
        <ul className="list">
          {resLegs.map((l) => {
            const status = l.leg?.reservation ?? 'no';
            return (
              <li key={l.date + l.to.name}>
                <a className="list-row" href={l.stop ? `#/parada/${l.stop.id}` : '#/ruta'}>
                  <div className="col"><span className="title">{l.from.name} → {l.to.name}</span><span className="sub">{[l.leg?.train, fmtDay(l.date)].filter(Boolean).join(' · ')}</span></div>
                  {status === 'pagada' ? <span className="chip gray">Pagada</span> : status === 'necesaria' ? <span className="chip warn">Por reservar</span> : <span className="chip warn">Comprobar</span>}
                </a>
              </li>
            );
          })}
        </ul>
      </section>

      {editing && <PassEditor onClose={() => setEditing(false)} />}
    </main>
  );
}

export function PassEditor({ onClose }: { onClose: () => void }) {
  const state = useStore();
  const s = state.settings;
  const set = (fn: (x: Settings) => void) => update((d) => fn(d.settings));
  const legs = passSummary(state).legs;
  const options = PASS_OPTIONS.filter((o) => o.type === s.passType);

  return (
    <Sheet title="Mi pase" onClose={onClose}>
      <div className="seg" role="group" aria-label="Tipo de pase">
        <button aria-pressed={s.passType === 'flexi'} onClick={() => set((x) => { if (x.passType !== 'flexi') { x.passType = 'flexi'; x.passDays = 10; x.passMonths = 2; } })}>Días sueltos</button>
        <button aria-pressed={s.passType === 'continuo'} onClick={() => set((x) => { if (x.passType !== 'continuo') { x.passType = 'continuo'; x.passDays = 30; x.passMonths = 1; } })}>Continuo</button>
      </div>
      <p className="hint" style={{ marginTop: -6 }}>
        {s.passType === 'flexi' ? 'Eliges qué días viajas dentro del periodo. Cada día con tren gasta un día del pase.' : 'Viajas todos los días que quieras mientras sea válido.'}
      </p>

      <div className="field"><span className="field-label">Duración</span>
        <div className="grid2" style={{ gap: 8 }}>
          {options.map((o) => (
            <button key={o.label} className="pill" style={{ borderRadius: 12, minHeight: 48 }} aria-pressed={s.passDays === o.days}
              onClick={() => set((x) => { x.passDays = o.days; x.passMonths = o.months; })}>{o.label}</button>
          ))}
        </div>
      </div>
      {s.passType === 'flexi' && legs.length > s.passDays && <p className="note">Tu ruta ahora usa {legs.length} días de tren.</p>}

      <div className="grid2">
        <Field label="Clase">
          <select className="select" value={s.passClass} onChange={(e) => set((x) => { x.passClass = e.target.value as Settings['passClass']; })}>
            <option value="2ª">2ª clase</option><option value="1ª">1ª clase</option>
          </select>
        </Field>
        <Field label="Tarifa">
          <select className="select" value={s.passAge} onChange={(e) => set((x) => { x.passAge = e.target.value as Settings['passAge']; })}>
            <option value="Joven">Joven</option><option value="Adulto">Adulto</option><option value="Senior">Senior</option>
          </select>
        </Field>
      </div>
      <Field label="Empieza a valer el" hint="Déjalo vacío si aún no lo has activado: se usa la fecha de tu primer tren.">
        <span className="row">
          <input className="input grow" type="date" value={s.passStart} onChange={(e) => set((x) => { x.passStart = e.target.value; })} />
          {s.passStart && <button className="btn btn-ghost" style={{ padding: '0 8px' }} onClick={() => set((x) => { x.passStart = ''; })}>Quitar</button>}
        </span>
      </Field>
      <Field label="Titular (opcional)"><input className="input" value={s.passHolder} autoComplete="name" onChange={(e) => set((x) => { x.passHolder = e.target.value; })} /></Field>
      <button className="btn btn-primary" onClick={onClose}>Hecho</button>
    </Sheet>
  );
}
