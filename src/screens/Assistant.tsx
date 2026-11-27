import { useRef, useState } from 'react';
import { CITIES, CITY, fastestPath, fitFrame, type CityKey } from '../data/europe';
import { getState, update, useStore } from '../store';
import { askGemini, type ChatTurn } from '../lib/gemini';
import { applyRoute, defaultStart } from '../lib/route';
import { fmtMoney, passLabel, recommendPass, todayISO, tripLegs } from '../lib/trip';
import MapView from '../components/MapView';
import { Back, Icon, go } from '../ui';

interface Proposal { title: string; summary: string; stops: { city: CityKey; nights: number }[]; tips: string[] }

const LIKES = ['Ciudades', 'Playa', 'Fiesta', 'Museos', 'Naturaleza', 'Comida'];
const BUDGETS: [string, number][] = [['Ajustado', 55], ['Medio', 75], ['Holgado', 110]];

function systemPrompt(): string {
  const s = getState();
  const route = s.stops.map((x) => `${x.name} (${x.nights} noches desde ${x.arrive})`).join(' → ') || 'sin ruta todavía';
  return [
    'Eres el asistente de viaje de una app personal de Interrail. Respondes siempre en español de España, claro y breve.',
    'El viajero tiene un pase Interrail Global de ' + passLabel(s.settings) + ', ' + s.settings.passClass + ' clase' + (s.settings.passType === 'flexi' ? ' (cada día con tren gasta un día del pase).' : ' (continuo: trenes ilimitados mientras sea válido).'),
    'Vive en ' + (s.settings.homeCity ? CITY[s.settings.homeCity].name : 'España') + '. Presupuesto total: ' + s.settings.budget + ' €.',
    'Ruta actual: ' + route + '.',
    'Cuando hables de trenes, recuerda que los horarios y la necesidad de reserva hay que comprobarlos en Rail Planner o en la web del operador. No inventes precios exactos: da rangos aproximados.'
  ].join('\n');
}

export default function Assistant() {
  const state = useStore();
  const hasKey = !!state.settings.geminiKey;
  const [days, setDays] = useState(21);
  const [budget, setBudget] = useState('Medio');
  const [likes, setLikes] = useState<string[]>(['Ciudades', 'Comida']);
  const [from, setFrom] = useState<CityKey>(state.settings.homeCity ?? 'MAD');
  const [proposal, setProposal] = useState<Proposal | null>(null);
  const [loading, setLoading] = useState<'' | 'route' | 'chat'>('');
  const [error, setError] = useState('');
  const [chat, setChat] = useState<ChatTurn[]>([]);
  const [msg, setMsg] = useState('');
  const abort = useRef<AbortController | null>(null);
  const today = todayISO();
  const nextStop = state.stops.find((s, i) => i > 0 && s.arrive >= today);
  const cityStop = [...state.stops].reverse().find((s) => s.arrive <= today) ?? state.stops[0];

  const propose = async () => {
    setError(''); setLoading('route'); setProposal(null);
    abort.current?.abort(); abort.current = new AbortController();
    const catalog = CITIES.map((c) => `${c.key}=${c.name}`).join(', ');
    const ask = [
      `Propón una ruta de Interrail de ${days} días saliendo de ${CITY[from].name}.`,
      `Presupuesto: ${budget.toLowerCase()}. Me gusta: ${likes.join(', ').toLowerCase() || 'de todo'}.`,
      `Usa SOLO ciudades de esta lista (por su código): ${catalog}.`,
      `La primera parada debe ser ${from}. La suma de noches debe ser ${days - 1}. Evita trayectos de más de 7 horas seguidas.`,
      'Responde SOLO con JSON con esta forma: {"titulo": string, "resumen": string (2 frases), "paradas": [{"ciudad": código, "noches": número}], "consejos": [3 consejos cortos y concretos para esta ruta]}'
    ].join('\n');
    try {
      const text = await askGemini({ key: state.settings.geminiKey, model: state.settings.geminiModel, system: systemPrompt(), turns: [{ role: 'user', text: ask }], json: true, signal: abort.current.signal });
      const data = JSON.parse(text.replace(/^```json\s*|```$/g, ''));
      const stops = (data.paradas ?? [])
        .filter((p: { ciudad: string }) => CITY[p.ciudad])
        .map((p: { ciudad: string; noches: number }) => ({ city: p.ciudad as CityKey, nights: Math.max(0, Math.min(30, Math.round(+p.noches || 1))) }));
      if (stops.length < 2) throw new Error('La propuesta no tiene ciudades válidas. Prueba otra vez.');
      setProposal({ title: String(data.titulo ?? 'Tu ruta'), summary: String(data.resumen ?? ''), stops, tips: (data.consejos ?? []).map(String).slice(0, 4) });
    } catch (e) {
      if ((e as Error).name !== 'AbortError') setError((e as Error).message || 'No se pudo crear la propuesta.');
    } finally { setLoading(''); }
  };

  const send = async () => {
    const text = msg.trim();
    if (!text) return;
    const turns: ChatTurn[] = [...chat, { role: 'user', text }];
    setChat(turns); setMsg(''); setError(''); setLoading('chat');
    try {
      const reply = await askGemini({ key: state.settings.geminiKey, model: state.settings.geminiModel, system: systemPrompt(), turns });
      setChat([...turns, { role: 'model', text: reply }]);
    } catch (e) {
      setError((e as Error).message);
    } finally { setLoading(''); }
  };

  const reviewRoute = async () => {
    if (!state.stops.length) { setError('Primero añade paradas a tu ruta.'); return; }
    const legs = tripLegs(state);
    const details = [
      ...state.stops.map((s, i) => `${i + 1}. ${s.name}: llega ${s.arrive}, ${s.nights} noches, alojamiento ${s.lodging.booked ? 'reservado' : 'sin reservar'}`),
      'Trenes:',
      ...legs.map((l) => `- ${l.date} ${l.from.name} → ${l.to.name}: ${l.hours ? '≈' + l.hours.toFixed(1) + ' h' : 'horas desconocidas'}${l.via.length ? ' vía ' + l.via.join(', ') : ''}; reserva: ${l.leg ? l.leg.reservation : l.needsRes ? 'probable' : 'no'}`),
      `Días de tren: ${legs.length}. Pase: ${passLabel(state.settings)}. Presupuesto: ${state.settings.budget} €.`
    ].join('\n');
    const turns: ChatTurn[] = [...chat, { role: 'user', text: 'Revisa mi ruta' }];
    setChat(turns); setError(''); setLoading('chat');
    try {
      const reply = await askGemini({
        key: state.settings.geminiKey, model: state.settings.geminiModel, system: systemPrompt(),
        turns: [...chat, { role: 'user', text: 'Revisa mi ruta y dime, en una lista corta y priorizada: problemas (días de pase, trayectos muy largos, reservas que faltan, ciudades con pocas noches o alojamiento sin reservar) y 2 o 3 mejoras concretas.\n' + details }]
      });
      setChat([...turns, { role: 'model', text: reply }]);
    } catch (e) { setError((e as Error).message); }
    setLoading('');
  };

  const useProposal = () => {
    if (!proposal) return;
    if (state.stops.length && !confirm('Esto sustituye tu ruta actual por la propuesta. Se conservan los datos de las ciudades que se repiten. ¿Seguir?')) return;
    update((d) => applyRoute(d, proposal.stops, defaultStart(d)));
    go('ruta');
  };

  const pStats = proposal ? (() => {
    let h = 0; let res = 0;
    for (let i = 0; i + 1 < proposal.stops.length; i++) {
      const p = fastestPath(proposal.stops[i].city, proposal.stops[i + 1].city);
      if (p) { h += p.hours; if (p.res) res++; }
    }
    const perDay = BUDGETS.find(([b]) => b === budget)?.[1] ?? 75;
    return { h, res, pass: recommendPass(proposal.stops.length), est: days * perDay };
  })() : null;

  return (
    <main className="screen">
      <Back to="ruta" label="Ruta" />
      <header className="header">
        <p className="eyebrow accent"><Icon name="spark" size={14} stroke={2.2} />Asistente de viaje</p>
        <h1 className="h1">Armar con IA</h1>
        <p className="lead">Dime cuánto tiempo tienes y qué te gusta. Te propongo una ruta y luego la ajustas en el mapa.</p>
      </header>

      {!hasKey && (
        <section className="card">
          <h2 className="h2">Conecta Gemini gratis</h2>
          <ol className="small" style={{ margin: 0, paddingLeft: 20, lineHeight: 1.6, color: '#3F474F' }}>
            <li>Entra en <a href="https://aistudio.google.com/apikey" target="_blank" rel="noreferrer">aistudio.google.com/apikey</a> con tu cuenta de Google.</li>
            <li>Pulsa «Create API key» y cópiala.</li>
            <li>Pégala en Ajustes, en «Clave de Gemini».</li>
          </ol>
          <p className="hint">El nivel gratuito tiene un límite de consultas por minuto y por día, de sobra para un viaje. La clave se guarda solo en tu móvil.</p>
          <a className="btn btn-primary" href="#/ajustes">Ir a Ajustes</a>
        </section>
      )}

      <section className="card flush" aria-labelledby="funcs">
        <div className="card-head"><h2 id="funcs" className="h2">Qué puede hacer la IA</h2></div>
        <ul className="list">
          {[
            { icon: 'map', title: 'Proponer una ruta', sub: 'Según tus días, presupuesto y gustos', act: () => document.getElementById('prefs')?.scrollIntoView({ behavior: 'smooth' }) },
            { icon: 'check', title: 'Revisar mi ruta', sub: 'Problemas, reservas que faltan y mejoras', act: () => { reviewRoute(); setTimeout(() => document.getElementById('chat')?.scrollIntoView({ behavior: 'smooth' }), 50); } },
            { icon: 'ticket', title: 'Escanear un billete', sub: 'Rellena tren, horas, vía y asiento', href: `#/parada/${(nextStop ?? state.stops[1] ?? state.stops[0])?.id ?? ''}` },
            { icon: 'wallet', title: 'Escanear un ticket', sub: 'Apunta el gasto en su moneda', href: '#/gastos' },
            { icon: 'pin', title: 'Plan del día y traductor', sub: 'En la guía de cada ciudad', href: `#/ciudad/${(cityStop ?? state.stops[0])?.id ?? ''}` },
            { icon: 'book', title: 'Escribir el diario', sub: 'Con tus notas, fotos y gastos del día', href: '#/diario' },
            { icon: 'spark', title: 'Preguntar lo que sea', sub: 'Conoce tu ruta y tu pase', act: () => document.getElementById('chat')?.scrollIntoView({ behavior: 'smooth' }) }
          ].filter((f) => f.act || (f.href && !f.href.endsWith('/'))).map((f) => {
            const inner = <><span className="icon-box soft" style={{ width: 36, height: 36, borderRadius: 10 }}><Icon name={f.icon} size={18} /></span><div className="col"><span className="title">{f.title}</span><span className="sub">{f.sub}</span></div><Icon name="chevron" size={18} color="#5B636B" /></>;
            return <li key={f.title}>{f.href ? <a className="list-row" href={f.href}>{inner}</a> : <button className="list-row" onClick={f.act} disabled={!hasKey && f.title === 'Revisar mi ruta'}>{inner}</button>}</li>;
          })}
        </ul>
      </section>

      <section className="card" aria-labelledby="prefs">
        <h2 id="prefs" className="h2">Proponer una ruta</h2>
        <div className="field"><span className="field-label">Días</span>
          <div className="grid3" style={{ gridTemplateColumns: 'repeat(4, minmax(0,1fr))' }}>
            {[10, 15, 21, 30].map((d) => <button key={d} className="pill" aria-pressed={days === d} onClick={() => setDays(d)}>{d} d</button>)}
          </div>
        </div>
        <div className="field"><span className="field-label">Presupuesto</span>
          <div className="grid3">{BUDGETS.map(([b]) => <button key={b} className="pill" aria-pressed={budget === b} onClick={() => setBudget(b)}>{b}</button>)}</div>
        </div>
        <div className="field"><span className="field-label">Me gusta (elige varios)</span>
          <div className="grid3">{LIKES.map((l) => <button key={l} className="pill" aria-pressed={likes.includes(l)} onClick={() => setLikes((x) => x.includes(l) ? x.filter((y) => y !== l) : [...x, l])}>{l}</button>)}</div>
        </div>
        <label className="field"><span>Salgo desde</span>
          <select className="select" value={from} onChange={(e) => setFrom(e.target.value as CityKey)}>
            {[...CITIES].sort((a, b) => a.name.localeCompare(b.name)).map((c) => <option key={c.key} value={c.key}>{c.name}</option>)}
          </select>
        </label>
        <button className="btn btn-primary" disabled={!hasKey || loading !== ''} onClick={propose}>
          {loading === 'route' ? <><span className="spinner" />Pensando la ruta…</> : <><Icon name="spark" size={18} />Proponer ruta</>}
        </button>
      </section>

      {error && <p className="note" role="alert">{error}</p>}

      {proposal && pStats && (
        <section className="card" aria-labelledby="prop" style={{ padding: 0, overflow: 'hidden', gap: 0 }}>
          <MapView frame={fitFrame(proposal.stops.map((s) => s.city), 350, 0.75)} route={proposal.stops.map((s) => s.city)} ariaLabel="Mapa de la ruta propuesta" />
          <div className="stack" style={{ padding: 16 }}>
            <h2 id="prop" className="h2">{proposal.title}</h2>
            {proposal.summary && <p className="small" style={{ margin: 0, lineHeight: 1.5, color: '#3F474F' }}>{proposal.summary}</p>}
            <div className="row wrap" style={{ gap: 6 }}>
              {proposal.stops.map((s, i) => (
                <span key={s.city + i} className="row" style={{ gap: 6 }}>
                  <span className="small bold" style={{ background: '#F2F4F3', borderRadius: 8, padding: '5px 8px' }}>{CITY[s.city].name} · {s.nights}n</span>
                  {i < proposal.stops.length - 1 && <span aria-hidden="true" style={{ color: '#C2410C', fontWeight: 700 }}>→</span>}
                </span>
              ))}
            </div>
            <dl className="grid3" style={{ margin: 0, background: '#F2F4F3', borderRadius: 12, padding: '10px 12px' }}>
              <div><dt className="xs muted">En tren</dt><dd className="mono bold small" style={{ margin: 0 }}>≈ {Math.round(pStats.h)} h</dd></div>
              <div><dt className="xs muted">Pase</dt><dd className="mono bold small" style={{ margin: 0 }}>{pStats.pass}</dd></div>
              <div><dt className="xs muted">Gasto aprox.</dt><dd className="mono bold small" style={{ margin: 0 }}>{fmtMoney(pStats.est)}</dd></div>
            </dl>
            {proposal.tips.length > 0 && <ul className="small" style={{ margin: 0, paddingLeft: 18, lineHeight: 1.5, color: '#3F474F' }}>{proposal.tips.map((t) => <li key={t}>{t}</li>)}</ul>}
            <div className="btn-row">
              <button className="btn btn-outline" onClick={propose} disabled={loading !== ''}>Otra propuesta</button>
              <button className="btn btn-primary" onClick={useProposal}>Usar esta ruta</button>
            </div>
          </div>
        </section>
      )}

      <section className="stack" aria-labelledby="chat">
        <h2 id="chat" className="h2">Pregúntame</h2>
        {chat.length === 0 && (
          <div className="row wrap" style={{ gap: 8 }}>
            {['¿Qué trenes de mi ruta necesitan reserva?', '¿Qué no me puedo perder en mi próxima ciudad?', '¿Algún tren nocturno que me ahorre una noche?'].map((q) => (
              <button key={q} className="pill" style={{ background: '#fff', border: '1.5px solid #CBD1D6', fontSize: 13, textAlign: 'left' }} onClick={() => setMsg(q)}>{q}</button>
            ))}
          </div>
        )}
        {chat.map((t, i) => t.role === 'user'
          ? <p key={i} className="bubble-user">{t.text}</p>
          : <div key={i} className="row" style={{ alignItems: 'flex-start', gap: 10 }}><span className="avatar" aria-hidden="true"><Icon name="spark" size={18} /></span><div className="bubble-ai" style={{ whiteSpace: 'pre-wrap' }}>{t.text.replace(/\*\*(.*?)\*\*/g, '$1').replace(/^\s*[*-]\s+/gm, '• ').replace(/^#+\s*/gm, '')}</div></div>)}
        {loading === 'chat' && <div className="row"><span className="avatar"><span className="spinner" /></span><span className="small muted">Escribiendo…</span></div>}
        <form className="composer" onSubmit={(e) => { e.preventDefault(); send(); }}>
          <input aria-label="Escribe al asistente" placeholder={hasKey ? 'Pregúntame lo que sea…' : 'Primero conecta Gemini en Ajustes'} value={msg} onChange={(e) => setMsg(e.target.value)} disabled={!hasKey} />
          <button type="submit" className="icon-btn" aria-label="Enviar" disabled={!hasKey || loading !== '' || !msg.trim()} style={{ background: '#C2410C', color: '#fff' }}><Icon name="send" size={20} stroke={2.2} /></button>
        </form>
      </section>

      <section className="card flush" aria-labelledby="auto">
        <div className="card-head" style={{ flexDirection: 'column', alignItems: 'flex-start', gap: 2 }}>
          <h2 id="auto" className="h2">Lo que hace la app sola</h2>
          <span className="small muted">Sin IA y sin conexión, a partir de tu ruta</span>
        </div>
        <ul className="list">
          {[
            ['Avisos de reserva', `${tripLegs(state).filter((l) => l.leg?.reservation === 'necesaria').length} trenes con reserva pendiente`],
            ['Activar el día del pase', 'Aparece en Inicio el día antes de cada tren'],
            ['Check-out y comida para el tren', 'Recordatorio el día que cambias de ciudad'],
            ['Cambio de moneda', 'Te avisa al entrar en un país sin euro'],
            ['Pase ideal', 'Calcula cuántos días de pase necesitas']
          ].map(([t, s]) => (
            <li key={t} className="list-row"><span className="icon-box soft" style={{ width: 32, height: 32, borderRadius: 10 }}><Icon name="check" size={16} stroke={2.4} /></span><div className="col"><span className="title">{t}</span><span className="sub">{s}</span></div></li>
          ))}
        </ul>
      </section>
    </main>
  );
}
