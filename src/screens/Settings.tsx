import { useRef, useState } from 'react';
import { CITIES, CURRENCY_INFO, type CityKey } from '../data/europe';
import { getState, replaceState, resetAll, update, useStore, type State } from '../store';
import { askGemini, listModels, pickModel } from '../lib/gemini';
import { Back, Field, Icon } from '../ui';
import { AccountCard } from '../components/Account';
import { forgetSync, signOut } from '../lib/cloud';

export default function SettingsScreen() {
  const state = useStore();
  const s = state.settings;
  const set = (fn: (x: State['settings']) => void) => update((d) => fn(d.settings));
  const [showKey, setShowKey] = useState(false);
  const [test, setTest] = useState<string>('');
  const fileRef = useRef<HTMLInputElement>(null);

  const [models, setModels] = useState<string[]>([]);
  const testKey = async () => {
    const key = s.geminiKey.trim();
    try {
      setTest('busy:Comprobando la clave…');
      const list = await listModels(key);
      setModels(list);
      let model = s.geminiModel.trim();
      if (!list.includes(model)) {
        const best = pickModel(list);
        if (!best) { setTest('Tu clave funciona, pero no tiene ningún modelo de texto disponible.'); return; }
        model = best;
        set((x) => { x.geminiModel = best; });
      }
      setTest(`busy:Probando ${model}…`);
      await askGemini({ key, model, system: 'Responde solo «ok».', turns: [{ role: 'user', text: 'Hola' }] });
      setTest('ok:' + getState().settings.geminiModel);
    } catch (e) { setTest((e as Error).message); }
  };

  const exportData = () => {
    const blob = new Blob([JSON.stringify(getState(), null, 2)], { type: 'application/json' });
    const a = document.createElement('a');
    a.href = URL.createObjectURL(blob);
    a.download = `mi-interrail-${new Date().toISOString().slice(0, 10)}.json`;
    a.click();
    setTimeout(() => URL.revokeObjectURL(a.href), 2000);
  };
  const importData = async (f: File | undefined) => {
    if (!f) return;
    try {
      const data = JSON.parse(await f.text()) as State;
      if (!data || data.version !== 1 || !Array.isArray(data.stops)) throw new Error();
      if (!confirm('Esto sustituye todos los datos de la app por los de la copia. ¿Seguir?')) return;
      replaceState(data);
      alert('Copia restaurada. Las fotos y archivos no van en la copia: siguen en este móvil si ya estaban.');
    } catch { alert('Ese archivo no es una copia válida de Mi Interrail.'); }
  };

  return (
    <main className="screen">
      <Back to="inicio" label="Inicio" />
      <header className="header"><h1 className="h1">Ajustes</h1></header>

      <AccountCard />

      <section className="card">
        <h2 className="h2">Tu viaje</h2>
        <Field label="Nombre del viaje"><input className="input" value={s.tripName} onChange={(e) => set((x) => { x.tripName = e.target.value; })} /></Field>
        <Field label="Vuelves a">
          <select className="select" value={s.homeCity ?? ''} onChange={(e) => set((x) => { x.homeCity = (e.target.value || null) as CityKey | null; })}>
            <option value="">—</option>
            {[...CITIES].sort((a, b) => a.name.localeCompare(b.name)).map((c) => <option key={c.key} value={c.key}>{c.name}</option>)}
          </select>
        </Field>
        <button type="button" role="switch" aria-checked={s.includeReturn} className="check" style={{ padding: 0 }} onClick={() => set((x) => { x.includeReturn = !x.includeReturn; })}>
          <span className="grow" style={{ display: 'flex', flexDirection: 'column', gap: 2 }}><span style={{ fontSize: 15, fontWeight: 600 }}>Contar la vuelta a casa</span><span className="xs muted">Usa un día del pase</span></span>
          <span className="switch" />
        </button>
        <Field label="Presupuesto total (€)"><input className="input" inputMode="numeric" value={s.budget} onChange={(e) => set((x) => { x.budget = Math.max(0, +e.target.value.replace(/\D/g, '') || 0); })} /></Field>
      </section>

      <section className="card">
        <h2 className="h2">Pase Interrail</h2>
        <div className="grid2">
          <Field label="Días de viaje">
            <select className="select" value={s.passDays} onChange={(e) => set((x) => { x.passDays = +e.target.value; x.passMonths = +e.target.value >= 10 ? 2 : 1; })}>
              {[4, 5, 7, 10, 15].map((d) => <option key={d} value={d}>{d} días</option>)}
            </select>
          </Field>
          <Field label="Clase">
            <select className="select" value={s.passClass} onChange={(e) => set((x) => { x.passClass = e.target.value as '1ª' | '2ª'; })}><option>2ª</option><option>1ª</option></select>
          </Field>
        </div>
        <p className="hint">Periodo: {s.passMonths} {s.passMonths === 1 ? 'mes' : 'meses'}.</p>
      </section>

      <section className="card">
        <h2 className="h2">Asistente con IA (Gemini)</h2>
        <p className="small" style={{ margin: 0, lineHeight: 1.5, color: '#3F474F' }}>
          Crea una clave gratis en <a href="https://aistudio.google.com/apikey" target="_blank" rel="noreferrer">aistudio.google.com/apikey</a> y pégala aquí. Se guarda solo en este móvil.
        </p>
        <Field label="Clave de Gemini">
          <span className="row">
            <input className="input grow" type={showKey ? 'text' : 'password'} autoComplete="off" spellCheck={false} value={s.geminiKey} onChange={(e) => { setTest(''); set((x) => { x.geminiKey = e.target.value.trim(); }); }} />
            <button className="btn btn-ghost" style={{ padding: '0 8px' }} onClick={() => setShowKey((v) => !v)}>{showKey ? 'Ocultar' : 'Ver'}</button>
          </span>
        </Field>
        <Field label="Modelo" hint="Si Google retira este modelo, la app elige sola otro disponible.">
          {models.length ? (
            <select className="select" value={s.geminiModel} onChange={(e) => { setTest(''); set((x) => { x.geminiModel = e.target.value; }); }}>
              {!models.includes(s.geminiModel) && <option value={s.geminiModel}>{s.geminiModel}</option>}
              {models.filter((m) => m.startsWith('gemini')).map((m) => <option key={m} value={m}>{m}</option>)}
            </select>
          ) : (
            <input className="input" value={s.geminiModel} spellCheck={false} onChange={(e) => { setTest(''); set((x) => { x.geminiModel = e.target.value; }); }} />
          )}
        </Field>
        <button className="btn btn-outline" disabled={!s.geminiKey || test.startsWith('busy')} onClick={testKey}>{test.startsWith('busy') ? <><span className="spinner" />{test.slice(5)}</> : 'Probar la conexión'}</button>
        {test.startsWith('ok:') && <p className="small bold" style={{ margin: 0, color: '#15803D' }}>Funciona con el modelo {test.slice(3)}. Ya puedes usar la IA.</p>}
        {test && !test.startsWith('ok:') && !test.startsWith('busy') && <p className="note">{test}</p>}
      </section>

      <section className="card">
        <h2 className="h2">Tipos de cambio</h2>
        <p className="hint" style={{ marginTop: -6 }}>Cuántas unidades son 1 €. Se actualizan solos desde Gastos con conexión.</p>
        <div className="grid2">
          {Object.keys(CURRENCY_INFO).filter((c) => c !== 'EUR').map((c) => (
            <Field key={c} label={`${CURRENCY_INFO[c].name} (${c})`}>
              <input className="input" inputMode="decimal" value={s.rates[c] ?? ''} onChange={(e) => { const v = parseFloat(e.target.value.replace(',', '.')); set((x) => { if (!isNaN(v) && v > 0) x.rates[c] = v; }); }} />
            </Field>
          ))}
        </div>
      </section>

      <section className="card">
        <h2 className="h2">Instalar en el iPhone</h2>
        <ol className="small" style={{ margin: 0, paddingLeft: 20, lineHeight: 1.6, color: '#3F474F' }}>
          <li>Abre esta página en Safari.</li>
          <li>Pulsa el botón Compartir.</li>
          <li>Elige «Añadir a pantalla de inicio».</li>
        </ol>
        <p className="hint">Así se abre como una app, a pantalla completa y sin conexión.</p>
      </section>

      <section className="card">
        <h2 className="h2">Copia de seguridad</h2>
        <p className="hint" style={{ marginTop: -6 }}>Guarda tu ruta, gastos, diario y listas en un archivo. Las fotos y documentos se quedan en el móvil.</p>
        <div className="btn-row">
          <button className="btn btn-outline" onClick={exportData}>Exportar</button>
          <button className="btn btn-outline" onClick={() => fileRef.current?.click()}>Importar</button>
        </div>
        <input ref={fileRef} type="file" accept="application/json,.json" className="sr-only" onChange={(e) => importData(e.target.files?.[0])} />
      </section>

      <button className="btn btn-danger" onClick={async () => { if (confirm('¿Borrar todos los datos de la app en este móvil? Se cerrará la sesión; lo que haya en la nube no se borra.')) { await signOut(); forgetSync(); resetAll(); location.hash = '#/'; } }}>
        <Icon name="trash" size={18} />Borrar los datos de este móvil
      </button>
    </main>
  );
}
