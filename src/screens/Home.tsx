import { update, useStore } from '../store';
import { CITY } from '../data/europe';
import { fmtDay, fmtHours, fmtMoney, passSummary, smartTasks, spentSummary, todayISO, tripBounds, tripPhase } from '../lib/trip';
import { addDaysISO } from '../store';
import { Check, Icon, Segments } from '../ui';

export default function Home() {
  const state = useStore();
  const today = todayISO();
  const { phase, dayN, current, daysToGo } = tripPhase(state, today);
  const bounds = tripBounds(state);
  const pass = passSummary(state, today);
  const spent = spentSummary(state, today);
  const tasks = smartTasks(state, today);
  const nextLeg = pass.legs.find((l) => l.date >= today) ?? null;
  const focusStop = current ?? state.stops.find((s) => s.arrive >= today) ?? state.stops[0] ?? null;

  let eyebrow = 'Sin ruta todavía';
  if (phase === 'before') eyebrow = daysToGo === 1 ? 'Sales mañana' : `Faltan ${daysToGo} días`;
  if (phase === 'during') eyebrow = `Día ${dayN} de ${bounds?.days} · ${current?.name ?? ''}`;
  if (phase === 'after') eyebrow = 'Viaje terminado';

  const curIdx = current ? state.stops.indexOf(current) : -1;
  const whenLabel = (d: string) => (d === today ? 'Hoy' : d === addDaysISO(today, 1) ? 'Mañana' : fmtDay(d));

  return (
    <main className="screen">
      <header className="header">
        <div className="header-row">
          <p className="eyebrow">{eyebrow}</p>
          <a className="icon-btn" href="#/ajustes" aria-label="Ajustes" style={{ marginTop: -12 }}><Icon name="gear" size={20} /></a>
        </div>
        <h1 className="h1" style={{ marginTop: -14 }}>{state.settings.tripName}</h1>
        {state.stops.length > 1 && (
          <div style={{ position: 'relative', marginTop: 6, overflowX: 'auto' }}>
            <ol aria-label="Progreso de la ruta" style={{ listStyle: 'none', margin: 0, padding: 0, display: 'flex', justifyContent: 'space-between', gap: 6, minWidth: state.stops.length * 34, position: 'relative' }}>
              <span aria-hidden="true" style={{ position: 'absolute', top: 5, left: 12, right: 12, height: 2, background: '#CBD1D6' }} />
              {state.stops.map((s, i) => {
                const done = phase === 'after' || (curIdx >= 0 && i < curIdx);
                const isCur = i === curIdx;
                return (
                  <li key={s.id} aria-current={isCur ? 'step' : undefined} style={{ position: 'relative', display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 6, width: 28 }}>
                    <span style={{ width: 12, height: 12, boxSizing: 'border-box', borderRadius: '50%', background: done ? '#13171C' : '#fff', border: isCur ? '3px solid #C2410C' : done ? 'none' : '2px solid #9AA3AB', outline: isCur ? '3px solid rgba(194,65,12,.18)' : undefined }} />
                    <span className="mono" style={{ fontSize: 10, fontWeight: done || isCur ? 700 : 500, color: isCur ? '#C2410C' : '#5B636B' }}>{s.city ?? s.name.slice(0, 3).toUpperCase()}</span>
                  </li>
                );
              })}
            </ol>
          </div>
        )}
      </header>

      {nextLeg ? (
        <section className="board" aria-labelledby="proximo">
          <div className="row between">
            <h2 id="proximo" className="label" style={{ margin: 0, fontSize: 12, fontWeight: 700 }}>
              {nextLeg.isReturn ? 'Vuelta a casa' : 'Próximo tren'} · {whenLabel(nextLeg.date)}
            </h2>
            {nextLeg.stop && <a href={`#/parada/${nextLeg.stop.id}`} style={{ color: '#A8B0B8', fontSize: 13, fontWeight: 600 }}>Editar</a>}
          </div>
          <div className="row" style={{ alignItems: 'flex-end' }}>
            <div style={{ display: 'flex', flexDirection: 'column', gap: 4, minWidth: 0 }}>
              <span className="big" style={{ fontSize: 30 }}>{nextLeg.leg?.dep || '--:--'}</span>
              <span style={{ fontSize: 15, fontWeight: 600 }}>{nextLeg.from.name}</span>
            </div>
            <div style={{ flex: 1, display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 6, paddingBottom: 26 }}>
              <span className="mono" style={{ fontSize: 11, color: '#A8B0B8' }}>{nextLeg.hours ? '≈ ' + fmtHours(nextLeg.hours) : ''}</span>
              <span aria-hidden="true" style={{ width: '100%', borderTop: '2px dashed #4A535C' }} />
            </div>
            <div style={{ display: 'flex', flexDirection: 'column', gap: 4, alignItems: 'flex-end', minWidth: 0 }}>
              <span className="big" style={{ fontSize: 30 }}>{nextLeg.leg?.arr || '--:--'}</span>
              <span style={{ fontSize: 15, fontWeight: 600, textAlign: 'right' }}>{nextLeg.to.name}</span>
            </div>
          </div>
          <dl className="divider" style={{ margin: 0, paddingTop: 14, display: 'grid', gridTemplateColumns: 'repeat(4, minmax(0,1fr))', gap: 8 }}>
            {[
              ['Tren', nextLeg.leg?.train || '—'],
              ['Vía', nextLeg.leg?.platform || '—'],
              ['Clase', state.settings.passClass],
              ['Reserva', nextLeg.leg ? { no: 'No', necesaria: 'Falta', pagada: 'Sí' }[nextLeg.leg.reservation] : nextLeg.needsRes ? 'Mirar' : 'No']
            ].map(([k, v]) => (
              <div key={k} style={{ display: 'flex', flexDirection: 'column', gap: 4, minWidth: 0 }}>
                <dt className="label">{k}</dt>
                <dd className="mono" style={{ margin: 0, fontSize: 15, fontWeight: 700, color: v === 'Falta' ? '#FFB020' : undefined }}>{v}</dd>
              </div>
            ))}
          </dl>
          {(nextLeg.leg?.seat || nextLeg.via.length > 0) && <p className="sub" style={{ margin: 0 }}>{[nextLeg.leg?.seat, nextLeg.via.length ? 'Vía ' + nextLeg.via.join(', ') : ''].filter(Boolean).join(' · ')}</p>}
        </section>
      ) : (
        <section className="card">
          <h2 className="h2">{state.stops.length ? 'No quedan trenes' : 'Empieza tu ruta'}</h2>
          <p className="lead">{state.stops.length ? 'Ya has hecho todos los trenes de tu ruta.' : 'Añade ciudades en Ruta, tócalas en el mapa o pide una propuesta al asistente.'}</p>
          {!state.stops.length && <a className="btn btn-primary" href="#/ruta">Crear mi ruta</a>}
        </section>
      )}

      <div className="grid2">
        <a href="#/pase" className="card" style={{ padding: 16, gap: 8, textDecoration: 'none', color: 'inherit' }}>
          <span className="xs bold muted">{pass.continuous ? 'Pase continuo' : 'Días de pase'}</span>
          <span style={{ fontFamily: 'var(--display)', fontSize: 28, fontWeight: 700, lineHeight: 1 }}>{pass.used}<span style={{ fontSize: 16, color: '#5B636B' }}> / {pass.total}</span></span>
          <Segments used={pass.used} next planned={pass.planned} total={pass.total} />
          <span className="xs muted">{pass.continuous ? (pass.validity ? `Vale hasta el ${fmtDay(pass.validity.end)}` : 'trenes') : pass.over ? `Te faltan ${pass.legs.length - pass.total} días` : `${pass.planned} planificados`}</span>
        </a>
        <a href="#/gastos" className="card" style={{ padding: 16, gap: 8, textDecoration: 'none', color: 'inherit' }}>
          <span className="xs bold muted">Gastado</span>
          <span style={{ fontFamily: 'var(--display)', fontSize: 28, fontWeight: 700, lineHeight: 1 }}>{fmtMoney(spent.total)}</span>
          <span className="bar"><span style={{ width: `${Math.min(100, (spent.total / Math.max(1, spent.budget)) * 100)}%` }} /></span>
          <span className="xs muted">de {fmtMoney(spent.budget)}{spent.total > spent.budget * spent.expectedShare + 1 && phase === 'during' ? ' · vas por encima' : ''}</span>
        </a>
      </div>

      <section aria-labelledby="viaje" className="stack">
        <h2 id="viaje" className="h2">Tu viaje</h2>
        <div className="grid2">
          {focusStop && <Tile href={`#/ciudad/${focusStop.id}`} icon="pin" title={focusStop.name} sub="Guía · alojamiento" accent />}
          <Tile href="#/documentos" icon="doc" title="Documentos" sub={`${state.docs.length} guardados`} />
          <Tile href="#/diario" icon="book" title="Diario" sub={`Mapa · ${state.diary.length} días`} />
          <Tile href="#/mochila" icon="bag" title="Mochila" sub={`${state.packing.filter((p) => p.done).length} de ${state.packing.length}`} />
          <Tile href="#/planificar" icon="map" title="Planificar" sub="En el mapa" />
          <Tile href="#/asistente" icon="spark" title="Asistente" sub="Con IA" />
        </div>
      </section>

      <section className="card flush" aria-labelledby="salir">
        <div className="card-head">
          <h2 id="salir" className="h2">{tasks.length ? 'Antes de salir' : 'Todo en orden'}</h2>
          {tasks.length > 0 && <span className="small bold muted">{tasks.filter((t) => state.checks[t.id]).length} de {tasks.length}</span>}
        </div>
        {tasks.length ? tasks.map((t) => (
          <Check key={t.id} done={!!state.checks[t.id]} label={t.label} onToggle={() => update((d) => { d.checks[t.id] = !d.checks[t.id]; })} />
        )) : <p className="empty" style={{ textAlign: 'left', padding: '4px 20px 14px' }}>Aquí aparecerán recordatorios automáticos: reservas que faltan, activar el día del pase, check-out y cambios de moneda.</p>}
      </section>
      {focusStop?.city && phase !== 'during' && <p className="hint" style={{ textAlign: 'center' }}>Estación principal de {focusStop.name}: {CITY[focusStop.city].station}</p>}
    </main>
  );
}

function Tile({ href, icon, title, sub, accent }: { href: string; icon: string; title: string; sub: string; accent?: boolean }) {
  return (
    <a href={href} style={{ background: '#fff', borderRadius: 16, padding: 14, minHeight: 68, display: 'flex', alignItems: 'center', gap: 10, textDecoration: 'none', color: '#13171C' }}>
      <span className={`icon-box ${accent ? 'soft' : ''}`} style={{ width: 36, height: 36, borderRadius: 10 }}><Icon name={icon} size={20} /></span>
      <span style={{ display: 'flex', flexDirection: 'column', gap: 2, minWidth: 0 }}>
        <span style={{ fontSize: 14, fontWeight: 700, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{title}</span>
        <span className="xs muted">{sub}</span>
      </span>
    </a>
  );
}
