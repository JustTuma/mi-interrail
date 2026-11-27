import { useState } from 'react';
import { COUNTRIES, CURRENCY_INFO } from '../data/europe';
import { CATEGORIES, uid, update, useStore, type Category, type Expense } from '../store';
import { fmtDay, fmtMoney, parseAmount, spentSummary, todayISO, tripPhase } from '../lib/trip';
import { Field, Icon, Sheet } from '../ui';
import { ScanButton } from '../components/Ai';
import { askJSON } from '../lib/gemini';

export default function Expenses() {
  const state = useStore();
  const today = todayISO();
  const sum = spentSummary(state, today);
  const { current } = tripPhase(state, today);
  const [editing, setEditing] = useState<Expense | 'new' | null>(null);
  const routeCurrencies = Array.from(new Set(['EUR', ...state.stops.map((s) => (s.country ? COUNTRIES[s.country].currency : 'EUR'))]));
  const list = [...state.expenses].sort((a, b) => (a.date < b.date ? 1 : a.date > b.date ? -1 : 0));
  const pct = Math.min(100, (sum.total / Math.max(1, sum.budget)) * 100);

  return (
    <main className="screen">
      <header className="header">
        <p className="eyebrow">{sum.daysElapsed ? `Día ${sum.daysElapsed} · todo en euros` : 'Todo en euros'}</p>
        <h1 className="h1">Gastos</h1>
      </header>

      <section className="board" aria-label="Resumen del presupuesto">
        <div className="row" style={{ alignItems: 'baseline', gap: 10 }}>
          <span className="big" style={{ fontSize: 40 }}>{fmtMoney(sum.total)}</span>
          <span style={{ fontSize: 15, color: '#A8B0B8' }}>de {fmtMoney(sum.budget)}</span>
        </div>
        <div aria-hidden="true" style={{ position: 'relative', height: 10, borderRadius: 5, background: '#2C333A', display: 'flex' }}>
          <span style={{ width: `${pct}%`, borderRadius: 5, background: '#FFB020' }} />
          {sum.daysElapsed > 0 && <span style={{ position: 'absolute', left: `${sum.expectedShare * 100}%`, top: -4, width: 2, height: 18, background: '#F2F4F3' }} />}
        </div>
        {sum.daysElapsed > 0 && <p className="sub" style={{ margin: 0 }}>La marca blanca es lo que «tocaría» llevar gastado hoy.</p>}
        <dl className="stat-grid divider" style={{ paddingTop: 14 }}>
          <div><dt className="label">Media diaria</dt><dd className="mono bold" style={{ fontSize: 20 }}>{sum.daysElapsed ? fmtMoney(sum.avg, 'EUR', 0) : '—'}</dd></div>
          <div><dt className="label">Puedes gastar / día</dt><dd className="mono bold" style={{ fontSize: 20 }}>{sum.daysLeft ? fmtMoney(Math.max(0, sum.perDayLeft), 'EUR', 0) : '—'}</dd></div>
        </dl>
      </section>

      <button className="btn btn-primary" style={{ minHeight: 52, borderRadius: 16 }} onClick={() => setEditing('new')}><Icon name="plus" size={18} stroke={2.4} />Añadir gasto</button>

      {sum.total > 0 && (
        <section className="card" aria-labelledby="cat">
          <h2 id="cat" className="h2">Por categoría</h2>
          {CATEGORIES.filter((c) => sum.byCat[c]).map((c) => (
            <div key={c} className="stack" style={{ gap: 6 }}>
              <div className="row between small"><span className="bold">{c}</span><span className="mono bold">{fmtMoney(sum.byCat[c])}</span></div>
              <div className="bar" aria-hidden="true"><span style={{ width: `${(sum.byCat[c] / sum.total) * 100}%` }} /></div>
            </div>
          ))}
        </section>
      )}

      <section className="card flush" aria-labelledby="ult">
        <div className="card-head"><h2 id="ult" className="h2">Últimos gastos</h2><span className="small bold muted">{state.expenses.length}</span></div>
        {list.length === 0 && <p className="empty">Aún no has apuntado gastos.</p>}
        <ul className="list">
          {list.slice(0, 60).map((e) => {
            const stop = state.stops.find((s) => s.id === e.stopId);
            return (
              <li key={e.id}>
                <button className="list-row" onClick={() => setEditing(e)}>
                  <div className="col"><span className="title">{e.note || e.category}</span><span className="sub">{e.date === today ? 'Hoy' : fmtDay(e.date)} · {e.category}{stop ? ' · ' + stop.name : ''}</span></div>
                  <span style={{ display: 'flex', flexDirection: 'column', alignItems: 'flex-end', gap: 2 }}>
                    <span className="mono bold" style={{ fontSize: 15 }}>{fmtMoney(e.eur, 'EUR', 2)}</span>
                    {e.currency !== 'EUR' && <span className="mono xs muted">{fmtMoney(e.amount, e.currency)}</span>}
                  </span>
                </button>
              </li>
            );
          })}
        </ul>
      </section>

      <Currencies currencies={routeCurrencies} />

      {editing && <ExpenseSheet initial={editing === 'new' ? null : editing} currencies={routeCurrencies} defaultStop={current?.id ?? null} onClose={() => setEditing(null)} />}
    </main>
  );
}

function Currencies({ currencies }: { currencies: string[] }) {
  const state = useStore();
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState('');
  const foreign = currencies.filter((c) => c !== 'EUR');
  const refresh = async () => {
    setBusy(true); setErr('');
    try {
      const res = await fetch(`https://api.frankfurter.dev/v1/latest?base=EUR&symbols=${Object.keys(CURRENCY_INFO).filter((c) => c !== 'EUR').join(',')}`);
      if (!res.ok) throw new Error();
      const data = await res.json();
      update((d) => { d.settings.rates = { ...d.settings.rates, ...data.rates, EUR: 1 }; d.settings.ratesUpdated = data.date; });
    } catch { setErr('No se pudieron actualizar. Revisa la conexión.'); }
    setBusy(false);
  };
  return (
    <section className="card flush" aria-labelledby="mon">
      <div className="card-head"><h2 id="mon" className="h2">Monedas de tu ruta</h2>
        <button className="btn btn-ghost" style={{ minHeight: 36, padding: '0 6px', fontSize: 13 }} onClick={refresh} disabled={busy}>{busy ? <span className="spinner" /> : <Icon name="refresh" size={16} />}Actualizar</button>
      </div>
      <ul className="list">
        <li className="list-row"><span className="icon-box mono bold" style={{ borderRadius: '50%', width: 40, height: 40 }}>€</span><div className="col"><span className="title">Euro</span><span className="sub">Sin conversión</span></div></li>
        {foreign.map((c) => (
          <li key={c} className="list-row">
            <span className="icon-box mono bold" style={{ borderRadius: '50%', width: 40, height: 40, background: '#13171C', color: '#FFB020', fontSize: 13 }}>{CURRENCY_INFO[c]?.symbol}</span>
            <div className="col"><span className="title">{CURRENCY_INFO[c]?.name ?? c}</span><span className="sub">{c}</span></div>
            <span className="mono bold small">1 € ≈ {state.settings.rates[c]?.toLocaleString('es-ES', { maximumFractionDigits: 2 })} {CURRENCY_INFO[c]?.symbol}</span>
          </li>
        ))}
      </ul>
      <p className="hint" style={{ padding: '0 20px' }}>{state.settings.ratesUpdated ? `Tipos del Banco Central Europeo del ${fmtDay(state.settings.ratesUpdated)}.` : 'Tipos aproximados. Pulsa «Actualizar» con conexión para tener los de hoy.'}</p>
      {err && <p className="note" style={{ margin: '8px 20px 0' }}>{err}</p>}
      {foreign.length > 0 && <p className="note" style={{ margin: '12px 20px 8px' }}><strong>Truco:</strong> si el datáfono te deja elegir, paga en la moneda local, no en euros. Casi siempre sale más barato.</p>}
    </section>
  );
}

function ExpenseSheet({ initial, currencies, defaultStop, onClose }: { initial: Expense | null; currencies: string[]; defaultStop: string | null; onClose: () => void }) {
  const state = useStore();
  const [amount, setAmount] = useState(initial ? String(initial.amount).replace('.', ',') : '');
  const [currency, setCurrency] = useState(initial?.currency ?? (defaultStop ? (() => { const s = state.stops.find((x) => x.id === defaultStop); return s?.country ? COUNTRIES[s.country].currency : 'EUR'; })() : 'EUR'));
  const allCur = Array.from(new Set([...currencies, currency]));
  const [category, setCategory] = useState<Category>(initial?.category ?? 'Comida');
  const [note, setNote] = useState(initial?.note ?? '');
  const [date, setDate] = useState(initial?.date ?? todayISO());
  const [stopId, setStopId] = useState<string | null>(initial?.stopId ?? defaultStop);
  const value = parseAmount(amount);
  const rate = initial && initial.currency === currency && parseAmount(amount) === initial.amount ? initial.amount / Math.max(initial.eur, 1e-9) : state.settings.rates[currency] ?? 1;
  const eur = value / rate;

  const save = () => {
    update((d) => {
      const e: Expense = { id: initial?.id ?? uid(), date, amount: value, currency, eur: Math.round(eur * 100) / 100, category, note: note.trim(), stopId };
      const i = d.expenses.findIndex((x) => x.id === e.id);
      if (i >= 0) d.expenses[i] = e; else d.expenses.push(e);
    });
    onClose();
  };
  const remove = () => {
    if (!initial || !confirm('¿Borrar este gasto?')) return;
    update((d) => { d.expenses = d.expenses.filter((x) => x.id !== initial.id); });
    onClose();
  };

  return (
    <Sheet title={initial ? 'Editar gasto' : 'Añadir gasto'} onClose={onClose}>
      {!initial && (
        <ScanButton label="Escanear ticket con IA" accept="image/*" onImage={async (img) => {
          const r = await askJSON<{ amount?: number; currency?: string; category?: string; concept?: string; date?: string }>(
            'Lee este ticket, factura o recibo. Devuelve SOLO JSON con: amount (total pagado, número), currency (código ISO de 3 letras), ' +
            `category (una de: ${CATEGORIES.join(', ')}), concept (2-5 palabras en español, p. ej. "Cena en restaurante"), date (YYYY-MM-DD o "").`,
            { images: [img] }
          );
          if (r.amount) setAmount(String(r.amount).replace('.', ','));
          if (r.currency && CURRENCY_INFO[r.currency]) setCurrency(r.currency);
          if (r.category && (CATEGORIES as string[]).includes(r.category)) setCategory(r.category as Category);
          if (r.concept) setNote(r.concept);
          if (r.date && /^\d{4}-\d{2}-\d{2}$/.test(r.date)) setDate(r.date);
        }} />
      )}
      <Field label="Importe">
        <span className="row"><input className="input big grow" inputMode="decimal" autoFocus value={amount} onChange={(e) => setAmount(e.target.value)} placeholder="0" />
          <span className="mono bold" style={{ fontSize: 22, minWidth: 44 }}>{CURRENCY_INFO[currency]?.symbol ?? currency}</span></span>
      </Field>
      <div role="group" aria-label="Moneda" className="grid3">
        {allCur.map((c) => <button key={c} className="pill" aria-pressed={currency === c} onClick={() => setCurrency(c)} style={{ borderRadius: 12, minHeight: 52, display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', gap: 2 }}><span className="mono bold">{c}</span><span style={{ fontSize: 11, fontWeight: 500 }}>{CURRENCY_INFO[c]?.name.split(' ')[0]}</span></button>)}
      </div>
      {currency !== 'EUR' && (
        <div className="row between" style={{ background: '#fff', borderRadius: 12, padding: '12px 14px' }}>
          <span className="small muted">1 € ≈ {rate.toLocaleString('es-ES', { maximumFractionDigits: 2 })} {CURRENCY_INFO[currency]?.symbol}</span>
          <span className="mono bold" style={{ fontSize: 17 }}>≈ {fmtMoney(eur, 'EUR', 2)}</span>
        </div>
      )}
      <div className="field"><span className="field-label">Categoría</span>
        <div className="grid3">{CATEGORIES.map((c) => <button key={c} className="pill" style={{ fontSize: 13, padding: '0 8px' }} aria-pressed={category === c} onClick={() => setCategory(c)}>{c}</button>)}</div>
      </div>
      <Field label="Concepto"><input className="input" value={note} onChange={(e) => setNote(e.target.value)} placeholder="Ej. cena en el mercado" /></Field>
      <div className="grid2">
        <Field label="Fecha"><input className="input" type="date" value={date} onChange={(e) => setDate(e.target.value)} /></Field>
        <Field label="Ciudad">
          <select className="select" value={stopId ?? ''} onChange={(e) => setStopId(e.target.value || null)}>
            <option value="">—</option>
            {state.stops.map((s) => <option key={s.id} value={s.id}>{s.name}</option>)}
          </select>
        </Field>
      </div>
      <button className="btn btn-primary" disabled={value <= 0} onClick={save}>Guardar gasto</button>
      {initial && <button className="btn btn-danger" onClick={remove}><Icon name="trash" size={18} />Borrar gasto</button>}
    </Sheet>
  );
}
