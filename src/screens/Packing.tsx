import { useState } from 'react';
import { uid, update, useStore, type PackItem } from '../store';
import { Back, Check, Icon } from '../ui';

export default function Packing() {
  const state = useStore();
  const [mode, setMode] = useState<'pack' | 'exit'>('pack');
  const [editMode, setEditMode] = useState(false);
  const [label, setLabel] = useState('');
  const [cat, setCat] = useState('');
  const list = mode === 'pack' ? state.packing : state.exitList;
  const key = mode === 'pack' ? 'packing' : 'exitList';
  const cats = Array.from(new Set(list.map((p) => p.cat)));
  const done = list.filter((p) => p.done).length;

  const toggle = (id: string) => update((d) => { const it = d[key].find((x: PackItem) => x.id === id); if (it) it.done = !it.done; });
  const remove = (id: string) => update((d) => { d[key] = d[key].filter((x: PackItem) => x.id !== id); });
  const add = () => {
    if (!label.trim()) return;
    update((d) => { d[key].push({ id: uid(), label: label.trim(), cat: mode === 'exit' ? 'Salida' : cat.trim() || 'Otros', done: false }); });
    setLabel('');
  };
  const reset = () => update((d) => { d[key].forEach((x: PackItem) => (x.done = false)); });

  return (
    <main className="screen">
      <Back to="inicio" label="Inicio" />
      <header className="header">
        <p className="eyebrow">{done} de {list.length} listos</p>
        <h1 className="h1">Mochila</h1>
        <span className="segments" aria-hidden="true" style={{ marginTop: 6 }}>{list.map((p) => <span key={p.id} className={p.done ? 'on' : ''} />)}</span>
      </header>

      <div className="seg" role="group" aria-label="Lista">
        <button aria-pressed={mode === 'pack'} onClick={() => setMode('pack')}>Hacer la mochila</button>
        <button aria-pressed={mode === 'exit'} onClick={() => setMode('exit')}>Salir del hostal</button>
      </div>

      {cats.map((c) => {
        const items = list.filter((p) => p.cat === c);
        return (
          <section key={c} className="card flush" aria-label={c}>
            <div className="card-head"><h2 className="h2" style={{ fontSize: 17 }}>{mode === 'exit' ? 'Antes de dejar el hostal' : c}</h2><span className="small bold muted">{items.filter((p) => p.done).length} / {items.length}</span></div>
            {items.map((p) => editMode ? (
              <div key={p.id} className="row between" style={{ padding: '6px 12px 6px 20px', minHeight: 52 }}>
                <span style={{ fontSize: 15 }}>{p.label}</span>
                <button className="icon-btn" aria-label={`Quitar ${p.label}`} onClick={() => remove(p.id)}><Icon name="trash" size={18} /></button>
              </div>
            ) : <Check key={p.id} done={p.done} label={p.label} onToggle={() => toggle(p.id)} />)}
          </section>
        );
      })}

      <section className="card">
        <h2 className="h2">Añadir</h2>
        <form className="stack" onSubmit={(e) => { e.preventDefault(); add(); }}>
          <input className="input" placeholder="Ej. Adaptador de enchufe" value={label} onChange={(e) => setLabel(e.target.value)} aria-label="Nueva cosa" />
          {mode === 'pack' && (
            <input className="input" list="cats" placeholder="Categoría (ej. Tecnología)" value={cat} onChange={(e) => setCat(e.target.value)} aria-label="Categoría" />
          )}
          <datalist id="cats">{Array.from(new Set(state.packing.map((p) => p.cat))).map((c) => <option key={c} value={c} />)}</datalist>
          <button className="btn btn-outline" type="submit" disabled={!label.trim()}>Añadir a la lista</button>
        </form>
      </section>

      <div className="btn-row">
        <button className="btn btn-ghost" onClick={() => setEditMode((v) => !v)}><Icon name="edit" size={18} />{editMode ? 'Hecho' : 'Editar lista'}</button>
        <button className="btn btn-ghost" onClick={reset}><Icon name="refresh" size={18} />Desmarcar todo</button>
      </div>
    </main>
  );
}
