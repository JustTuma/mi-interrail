import { useStore } from '../store';
import { fmtDay, passSummary, recommendPass, todayISO, tripBounds } from '../lib/trip';

export default function Pass() {
  const state = useStore();
  const today = todayISO();
  const { legs, used, total, over } = passSummary(state, today);
  const s = state.settings;
  const bounds = tripBounds(state);
  const free = Math.max(0, total - legs.length);
  const nextIdx = legs.findIndex((l) => l.date >= today);
  const resLegs = legs.filter((l) => (l.leg && l.leg.reservation !== 'no') || (!l.leg && l.needsRes) || (l.leg?.reservation === 'no' && l.needsRes));
  const paid = legs.reduce((sum, l) => sum + (l.leg?.reservation === 'pagada' ? l.leg.cost ?? 0 : 0), 0);
  const abbr = (x: { name: string; city: string | null }) => x.city ?? x.name.slice(0, 3).toUpperCase();
  const cells = Array.from({ length: Math.max(total, legs.length) }, (_, i) => legs[i] ?? null);

  return (
    <main className="screen">
      <header className="header">
        <p className="eyebrow">{over ? `Te faltan ${legs.length - total} días de pase` : `Quedan ${free} días libres`}</p>
        <h1 className="h1">Mi pase</h1>
      </header>

      <section aria-label="Pase Interrail" style={{ background: '#C2410C', color: '#fff', borderRadius: 20, padding: 20, display: 'flex', flexDirection: 'column', gap: 16, overflow: 'hidden' }}>
        <div className="stack" style={{ gap: 6 }}>
          <span className="mono bold small" style={{ letterSpacing: '.1em' }}>INTERRAIL GLOBAL PASS</span>
          <span style={{ fontFamily: 'var(--display)', fontSize: 28, fontWeight: 700, lineHeight: 1.1 }}>{total} días en {s.passMonths} {s.passMonths === 1 ? 'mes' : 'meses'}</span>
          <span style={{ fontSize: 14 }}>{s.passClass} clase{bounds ? ` · viaje del ${fmtDay(bounds.start)} al ${fmtDay(bounds.end)}` : ''}</span>
        </div>
        <div aria-hidden="true" style={{ position: 'relative', borderTop: '2px dashed rgba(255,255,255,.55)', margin: '0 -20px' }}>
          <span style={{ position: 'absolute', left: -10, top: -11, width: 20, height: 20, borderRadius: '50%', background: '#F2F4F3' }} />
          <span style={{ position: 'absolute', right: -10, top: -11, width: 20, height: 20, borderRadius: '50%', background: '#F2F4F3' }} />
        </div>
        <dl className="grid3" style={{ margin: 0 }}>
          {[['Usados', used], ['Por usar', legs.length - used], ['Libres', free]].map(([k, v]) => (
            <div key={k} style={{ display: 'flex', flexDirection: 'column', gap: 4 }}><dt className="mono xs" style={{ letterSpacing: '.08em', textTransform: 'uppercase' }}>{k}</dt><dd style={{ margin: 0, fontFamily: 'var(--display)', fontSize: 24, fontWeight: 700 }}>{v}</dd></div>
          ))}
        </dl>
        {over && <span className="small">Para esta ruta te conviene un pase de {recommendPass(legs.length)}. Cámbialo en Ajustes.</span>}
      </section>

      <section aria-labelledby="dias" className="stack">
        <h2 id="dias" className="h2">Días de viaje</h2>
        <ol style={{ listStyle: 'none', margin: 0, padding: 0, display: 'grid', gridTemplateColumns: 'repeat(5, minmax(0,1fr))', gap: 8 }}>
          {cells.map((l, i) => {
            const isUsed = !!l && l.date < today;
            const isNext = i === nextIdx;
            const extra = i >= total;
            const style: React.CSSProperties = { height: 76, borderRadius: 12, padding: 8, display: 'flex', flexDirection: 'column', justifyContent: 'space-between' };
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
        <div className="row wrap xs muted" style={{ gap: 14 }}>
          <span className="row" style={{ gap: 6 }}><span style={{ width: 10, height: 10, borderRadius: 3, background: '#13171C' }} />Usado</span>
          <span className="row" style={{ gap: 6 }}><span style={{ width: 10, height: 10, borderRadius: 3, border: '2px solid #C2410C' }} />Siguiente</span>
          <span className="row" style={{ gap: 6 }}><span style={{ width: 10, height: 10, borderRadius: 3, border: '1px solid #9AA3AB', background: '#fff' }} />Planificado</span>
          <span className="row" style={{ gap: 6 }}><span style={{ width: 10, height: 10, borderRadius: 3, border: '1px dashed #5B636B' }} />Libre</span>
        </div>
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
    </main>
  );
}
