import { useState } from 'react';
import { COUNTRIES, CURRENCY_INFO, PHRASES } from '../data/europe';
import { uid, update, useStore } from '../store';
import { fmtRange, stopDepart } from '../lib/trip';
import { Back, Check, Icon } from '../ui';
import { AiButton } from '../components/Ai';
import { askJSON } from '../lib/gemini';

export default function CityScreen({ id }: { id: string }) {
  const state = useStore();
  const idx = state.stops.findIndex((s) => s.id === id);
  const stop = state.stops[idx];
  const [sight, setSight] = useState('');
  if (!stop) return <main className="screen"><Back to="ruta" label="Ruta" /><p className="empty">Esta parada ya no existe.</p></main>;

  const country = stop.country ? COUNTRIES[stop.country] : null;
  const phrases = country ? PHRASES[country.langCode] : undefined;
  const next = state.stops[idx + 1];
  const nextCountry = next?.country ? COUNTRIES[next.country] : null;
  const rate = (cur: string) => (state.settings.rates[cur] ?? 0).toLocaleString('es-ES', { maximumFractionDigits: 2 });
  const mapsUrl = stop.lodging.address ? `https://maps.apple.com/?q=${encodeURIComponent(stop.lodging.address + ', ' + stop.name)}` : `https://maps.apple.com/?q=${encodeURIComponent(stop.name)}`;
  const doneCount = stop.sights.filter((s) => s.done).length;
  const setSights = (fn: (s: typeof stop.sights) => void) => update((d) => { fn(d.stops[idx].sights); });

  return (
    <main className="screen">
      <Back to="ruta" label="Ruta" />
      <header className="header">
        <p className="eyebrow accent">Parada {idx + 1} de {state.stops.length} · {fmtRange(stop.arrive, stopDepart(stop))}</p>
        <h1 className="h1 xl">{stop.name}</h1>
        <p className="lead">{country ? country.name + ' · ' : ''}{stop.nights} {stop.nights === 1 ? 'noche' : 'noches'}</p>
      </header>

      <section className="card" aria-labelledby="aloj">
        <div className="stack" style={{ gap: 4 }}>
          <h2 id="aloj" className="eyebrow" style={{ fontSize: 11 }}>Tu alojamiento</h2>
          <p style={{ margin: 0, fontFamily: 'var(--display)', fontSize: 20, fontWeight: 700 }}>{stop.lodging.name || (stop.lodging.booked ? 'Reservado' : 'Sin reservar todavía')}</p>
          {stop.lodging.address && <p className="small muted" style={{ margin: 0 }}>{stop.lodging.address}</p>}
        </div>
        <dl className="grid2" style={{ margin: 0 }}>
          <div style={{ background: '#F2F4F3', borderRadius: 12, padding: '10px 12px' }}><dt className="xs muted">Check-in</dt><dd className="mono bold" style={{ margin: 0, fontSize: 17 }}>{stop.lodging.checkin || '—'}</dd></div>
          <div style={{ background: '#F2F4F3', borderRadius: 12, padding: '10px 12px' }}><dt className="xs muted">Check-out</dt><dd className="mono bold" style={{ margin: 0, fontSize: 17 }}>{stop.lodging.checkout || '—'}</dd></div>
        </dl>
        {stop.city && stop.country === 'DE' && <p className="small" style={{ margin: 0, color: '#3F474F', display: 'flex', gap: 10 }}><Icon name="train" size={18} />Los trenes S-Bahn de Deutsche Bahn entran en tu pase.</p>}
        <div className="btn-row">
          <a className="btn btn-primary" href={mapsUrl} target="_blank" rel="noreferrer">Cómo llegar</a>
          <a className="btn btn-outline" href={`#/parada/${stop.id}`}>Editar</a>
        </div>
      </section>

      {country && (
        <section aria-labelledby="ese" className="stack">
          <h2 id="ese" className="h2">Lo esencial</h2>
          <dl className="grid2" style={{ margin: 0 }}>
            <Ess k="Moneda" v={CURRENCY_INFO[country.currency]?.name ?? country.currency} sub={country.currency === 'EUR' ? 'Como en casa' : `1 € ≈ ${rate(country.currency)} ${CURRENCY_INFO[country.currency]?.symbol}`} />
            <Ess k="Enchufe" v={country.plug} sub={country.plugNote} />
            <Ess k="Idioma" v={country.language} sub="" />
            <Ess k="Emergencias" v={<a href={`tel:${country.emergency.split(' ')[0]}`} style={{ color: '#C2410C', textDecoration: 'none' }}>{country.emergency}</a>} sub="Gratis desde cualquier móvil" />
          </dl>
        </section>
      )}

      {phrases && (
        <section className="card flush" aria-labelledby="fr">
          <div className="card-head"><h2 id="fr" className="h2">Frases útiles</h2><span className="small bold muted">{country?.language}</span></div>
          <ul className="list">
            {phrases.map(([es, local]) => (
              <li key={es} className="list-row" style={{ justifyContent: 'space-between', minHeight: 48 }}>
                <span className="small muted">{es}</span><span lang={country?.langCode} style={{ fontSize: 15, fontWeight: 700, textAlign: 'right' }}>{local}</span>
              </li>
            ))}
          </ul>
        </section>
      )}

      <section className="card flush" aria-labelledby="ver">
        <div className="card-head"><h2 id="ver" className="h2">Qué ver</h2>{stop.sights.length > 0 && <span className="small bold muted">{doneCount} de {stop.sights.length}</span>}</div>
        {stop.sights.map((s) => (
          <Check key={s.id} done={s.done} label={s.name} onToggle={() => setSights((list) => { const x = list.find((y) => y.id === s.id); if (x) x.done = !x.done; })} />
        ))}
        <form className="row" style={{ padding: '8px 20px 12px' }} onSubmit={(e) => { e.preventDefault(); if (!sight.trim()) return; setSights((l) => { l.push({ id: uid(), name: sight.trim(), done: false }); }); setSight(''); }}>
          <input className="input grow" placeholder="Añadir un sitio" value={sight} onChange={(e) => setSight(e.target.value)} aria-label="Nuevo sitio para ver" />
          <button className="btn btn-outline" type="submit">Añadir</button>
        </form>
      </section>

      <DayPlan stopName={stop.name} countryName={country?.name ?? ''} nights={stop.nights}
        existing={stop.sights.map((s) => s.name)} onAdd={(name) => setSights((l) => { if (!l.some((x) => x.name === name)) l.push({ id: uid(), name, done: false }); })} />

      {country && country.langCode !== 'es' && <Translator language={country.language.split(',')[0]} langCode={country.langCode} />}

      {next && (
        <section className="board" aria-labelledby="sig">
          <h2 id="sig" className="label" style={{ margin: 0, fontSize: 12, fontWeight: 700 }}>Siguiente parada · {next.name}</h2>
          {nextCountry && country && nextCountry.currency !== country.currency ? (
            <>
              <p style={{ margin: 0, fontFamily: 'var(--display)', fontSize: 20, fontWeight: 700 }}>Allí se paga en {CURRENCY_INFO[nextCountry.currency]?.name.toLowerCase()}</p>
              <p className="sub" style={{ margin: 0, lineHeight: 1.45 }}>1 € ≈ <span className="mono bold" style={{ color: '#FFB020' }}>{rate(nextCountry.currency)} {CURRENCY_INFO[nextCountry.currency]?.symbol}</span>. Paga con tarjeta y elige cobrar en la moneda local.</p>
            </>
          ) : (
            <p style={{ margin: 0, fontFamily: 'var(--display)', fontSize: 18, fontWeight: 700 }}>Llegas el {fmtRange(next.arrive, next.arrive)}{nextCountry ? ` · ${nextCountry.name}` : ''}</p>
          )}
          {nextCountry && country && nextCountry.plug !== country.plug && <p className="sub" style={{ margin: 0 }}>Enchufe: {nextCountry.plug}. {nextCountry.plugNote}.</p>}
        </section>
      )}
    </main>
  );
}

interface PlanItem { momento: string; titulo: string; detalle: string; coste: string }

function DayPlan({ stopName, countryName, nights, existing, onAdd }: { stopName: string; countryName: string; nights: number; existing: string[]; onAdd: (name: string) => void }) {
  const state = useStore();
  const [plan, setPlan] = useState<{ items: PlanItem[]; tip: string } | null>(null);
  const [focus, setFocus] = useState('Lo imprescindible');
  const focuses = ['Lo imprescindible', 'Barato o gratis', 'Comer bien', 'Si llueve', 'De noche'];
  const run = async () => {
    const r = await askJSON<{ plan: PlanItem[]; consejo: string }>(
      `Haz un plan para un día en ${stopName} (${countryName}) para un viajero joven con Interrail y presupuesto ${state.settings.budget} € para todo el viaje. ` +
      `Tiene ${nights} noches allí. Enfoque: ${focus.toLowerCase()}. Ya tiene apuntado: ${existing.join(', ') || 'nada'}. ` +
      'Devuelve SOLO JSON: {"plan": [5 o 6 elementos {"momento": "Mañana"|"Mediodía"|"Tarde"|"Noche", "titulo": nombre corto del sitio o actividad, "detalle": una frase útil (cómo llegar, horario aproximado o truco), "coste": "Gratis" o rango aproximado en moneda local}], "consejo": un consejo práctico}'
    );
    setPlan({ items: (r.plan ?? []).slice(0, 7), tip: r.consejo ?? '' });
  };
  return (
    <section className="card" aria-labelledby="plan">
      <div className="stack" style={{ gap: 4 }}>
        <h2 id="plan" className="h2">Plan del día con IA</h2>
        <span className="small muted">Te propone qué hacer y lo añades a «Qué ver» con un toque.</span>
      </div>
      <div className="row wrap" style={{ gap: 8 }}>
        {focuses.map((f) => <button key={f} className="pill" style={{ minHeight: 40, fontSize: 13 }} aria-pressed={focus === f} onClick={() => setFocus(f)}>{f}</button>)}
      </div>
      <AiButton label={plan ? 'Otro plan' : 'Proponer plan'} busyLabel="Preparando el plan…" variant={plan ? 'outline' : 'primary'} onRun={run} />
      {plan && (
        <ol className="list" style={{ margin: '0 -20px' }}>
          {plan.items.map((it) => {
            const added = existing.includes(it.titulo);
            return (
              <li key={it.momento + it.titulo} className="list-row" style={{ alignItems: 'flex-start' }}>
                <span className="mono xs bold" style={{ width: 62, flex: 'none', paddingTop: 3, color: '#C2410C', textTransform: 'uppercase' }}>{it.momento}</span>
                <div className="col"><span className="title">{it.titulo}</span><span className="sub" style={{ lineHeight: 1.4 }}>{it.detalle}</span><span className="xs bold" style={{ color: '#3F474F' }}>{it.coste}</span></div>
                <button className="icon-btn" style={{ background: added ? '#13171C' : '#F2F4F3', color: added ? '#fff' : '#13171C' }} aria-label={added ? `${it.titulo} ya está en Qué ver` : `Añadir ${it.titulo} a Qué ver`} onClick={() => onAdd(it.titulo)} disabled={added}>
                  <Icon name={added ? 'check' : 'plus'} size={18} stroke={2.4} />
                </button>
              </li>
            );
          })}
        </ol>
      )}
      {plan?.tip && <p className="note" style={{ background: '#F2F4F3', color: '#3F474F' }}><strong>Consejo:</strong> {plan.tip}</p>}
    </section>
  );
}

function Translator({ language, langCode }: { language: string; langCode: string }) {
  const [text, setText] = useState('');
  const [out, setOut] = useState<{ traduccion: string; pronunciacion: string } | null>(null);
  const run = async () => {
    const r = await askJSON<{ traduccion: string; pronunciacion: string }>(
      `Traduce al ${language.toLowerCase()} esta frase para decirla en voz alta en un viaje: «${text.trim()}». ` +
      'Devuelve SOLO JSON: {"traduccion": la frase traducida, natural y educada, "pronunciacion": cómo se pronuncia escrito para un hispanohablante}'
    );
    setOut(r);
  };
  return (
    <section className="card" aria-labelledby="trad">
      <h2 id="trad" className="h2">Traductor con IA</h2>
      <label className="field"><span>¿Qué quieres decir?</span>
        <input className="input" value={text} onChange={(e) => { setText(e.target.value); setOut(null); }} placeholder="Ej. ¿Este tren va a Praga?" />
      </label>
      <AiButton label={`Traducir al ${language.toLowerCase()}`} busyLabel="Traduciendo…" disabled={!text.trim()} onRun={run} />
      {out && (
        <div style={{ background: '#13171C', color: '#F2F4F3', borderRadius: 14, padding: 16, display: 'flex', flexDirection: 'column', gap: 6 }}>
          <span lang={langCode} style={{ fontFamily: 'var(--display)', fontSize: 22, fontWeight: 700, lineHeight: 1.25 }}>{out.traduccion}</span>
          <span className="small" style={{ color: '#A8B0B8' }}>Se dice: {out.pronunciacion}</span>
        </div>
      )}
    </section>
  );
}

function Ess({ k, v, sub }: { k: string; v: React.ReactNode; sub: string }) {
  return (
    <div className="card" style={{ padding: '14px 16px', gap: 4 }}>
      <dt className="xs bold muted">{k}</dt>
      <dd style={{ margin: 0, display: 'flex', flexDirection: 'column', gap: 2 }}>
        <span style={{ fontFamily: 'var(--display)', fontSize: 18, fontWeight: 700 }}>{v}</span>
        {sub && <span className="xs muted">{sub}</span>}
      </dd>
    </div>
  );
}
