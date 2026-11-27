import { useEffect, useState } from 'react';
import { CITY, fastestPath, fitFrame, type CityKey } from '../data/europe';
import { uid, update, useStore, type DiaryEntry } from '../store';
import { deleteFile, fileURL, loadFile, saveFile, shrinkImage } from '../lib/files';
import { ask, fileToPart } from '../lib/gemini';
import { AiButton } from '../components/Ai';
import { daysBetween, fmtDay, todayISO, tripBounds, tripPhase } from '../lib/trip';
import MapView from '../components/MapView';
import { Back, Field, Icon, Sheet } from '../ui';

function km(a: CityKey, b: CityKey): number {
  const A = CITY[a], B = CITY[b];
  const r = Math.PI / 180;
  const h = Math.sin(((B.lat - A.lat) * r) / 2) ** 2 + Math.cos(A.lat * r) * Math.cos(B.lat * r) * Math.sin(((B.lon - A.lon) * r) / 2) ** 2;
  return 2 * 6371 * Math.asin(Math.sqrt(h));
}

export default function Diary() {
  const state = useStore();
  const today = todayISO();
  const [editing, setEditing] = useState<DiaryEntry | 'new' | null>(null);
  const { current, phase } = tripPhase(state, today);
  const bounds = tripBounds(state);
  const mapped = state.stops.filter((s) => s.city);
  const route = mapped.map((s) => s.city!) as CityKey[];
  const arrivedIdx = mapped.reduce((n, s, i) => (s.arrive <= today ? i : n), -1);
  const doneLegs = phase === 'after' ? route.length : Math.max(0, arrivedIdx);
  const pinLabels = mapped.map((s) => (bounds ? String(daysBetween(bounds.start, s.arrive) + 1) : ''));

  let kmDone = 0; let hoursDone = 0;
  for (let i = 0; i < doneLegs && i + 1 < route.length; i++) {
    const p = fastestPath(route[i], route[i + 1]);
    if (p) {
      hoursDone += p.hours;
      let cur = route[i];
      for (const e of p.edges) { const nxt = e.a === cur ? e.b : e.a; kmDone += km(cur, nxt) * 1.15; cur = nxt; }
    }
  }
  const visited = new Set(mapped.filter((s) => s.arrive <= today).map((s) => s.country)).size;
  const totalCountries = new Set(mapped.map((s) => s.country)).size;
  const entries = [...state.diary].sort((a, b) => (a.date < b.date ? 1 : -1));

  return (
    <main className="screen">
      <Back to="inicio" label="Inicio" />
      <header className="header">
        <p className="eyebrow">{state.diary.length} {state.diary.length === 1 ? 'entrada' : 'entradas'} · {visited} {visited === 1 ? 'país' : 'países'}</p>
        <h1 className="h1">Diario</h1>
      </header>

      {route.length > 1 && (
        <section className="card" style={{ padding: 0, overflow: 'hidden', gap: 0 }} aria-label="Mapa del recorrido">
          <MapView frame={fitFrame(route, 350, 0.82)} route={route} doneLegs={doneLegs} current={current?.city ?? null} pinLabels={pinLabels}
            ariaLabel={`Mapa del recorrido: ${doneLegs} trayectos hechos de ${route.length - 1}`} />
          <div className="legend" style={{ paddingBottom: 4 }}>
            <span><span style={{ width: 18, height: 4, borderRadius: 2, background: '#C2410C' }} />Hecho</span>
            <span><span style={{ width: 18, borderTop: '3px dotted #6B747C' }} />Por hacer</span>
            <span><span className="mono bold" style={{ width: 16, height: 16, borderRadius: '50%', background: '#13171C', color: '#fff', fontSize: 9, display: 'flex', alignItems: 'center', justifyContent: 'center' }}>4</span>Día de llegada</span>
          </div>
          <dl className="grid3" style={{ margin: 0, padding: '10px 16px 16px' }}>
            <div><dt className="xs muted">En tren</dt><dd className="mono bold" style={{ margin: 0, fontSize: 17 }}>≈ {Math.round(kmDone / 10) * 10} km</dd></div>
            <div><dt className="xs muted">Horas</dt><dd className="mono bold" style={{ margin: 0, fontSize: 17 }}>{Math.round(hoursDone)} h</dd></div>
            <div><dt className="xs muted">Países</dt><dd className="mono bold" style={{ margin: 0, fontSize: 17 }}>{visited} de {totalCountries}</dd></div>
          </dl>
        </section>
      )}

      <button className="btn btn-primary" style={{ minHeight: 52, borderRadius: 16 }} onClick={() => setEditing('new')}>
        <Icon name="plus" size={18} stroke={2.4} />{current ? `Escribir el día en ${current.name}` : 'Nueva entrada'}
      </button>

      <section className="stack" aria-labelledby="dias">
        <h2 id="dias" className="h2">Días</h2>
        {entries.length === 0 && <div className="card"><p className="empty">Escribe lo mejor de cada día y añade fotos. Se guardan en tu móvil, sin conexión.</p></div>}
        {entries.map((e) => <EntryCard key={e.id} entry={e} onEdit={() => setEditing(e)} dayN={bounds ? daysBetween(bounds.start, e.date) + 1 : null} />)}
      </section>

      {editing && <EntrySheet initial={editing === 'new' ? null : editing} defaultStop={current?.id ?? null} onClose={() => setEditing(null)} />}
    </main>
  );
}

function usePhotoURLs(ids: string[]) {
  const [urls, setUrls] = useState<string[]>([]);
  useEffect(() => {
    let alive = true;
    Promise.all(ids.map(fileURL)).then((u) => alive && setUrls(u.filter(Boolean) as string[]));
    return () => { alive = false; };
  }, [ids.join(',')]);
  return urls;
}

function EntryCard({ entry, onEdit, dayN }: { entry: DiaryEntry; onEdit: () => void; dayN: number | null }) {
  const state = useStore();
  const urls = usePhotoURLs(entry.photoIds);
  const stop = state.stops.find((s) => s.id === entry.stopId);
  return (
    <article className="card" style={{ padding: 14, gap: 12 }}>
      {urls.length > 0 && <div className="photo-grid" style={{ gridTemplateColumns: urls.length === 1 ? '1fr' : urls.length === 2 ? '1fr 1fr' : undefined }}>{urls.map((u) => <img key={u} src={u} alt="" style={urls.length === 1 ? { aspectRatio: '4/3' } : undefined} />)}</div>}
      <div className="stack" style={{ gap: 4, padding: '0 4px' }}>
        <div className="row between">
          <span className="mono xs bold muted" style={{ letterSpacing: '.08em' }}>{dayN && dayN > 0 ? `DÍA ${dayN} · ` : ''}{fmtDay(entry.date).toUpperCase()}{stop ? ` · ${stop.name.toUpperCase()}` : ''}</span>
          <button className="btn btn-ghost" style={{ minHeight: 36, padding: '0 4px', fontSize: 13 }} onClick={onEdit}><Icon name="edit" size={16} />Editar</button>
        </div>
        {entry.text && <p style={{ margin: 0, fontSize: 15, lineHeight: 1.5, whiteSpace: 'pre-wrap' }}>{entry.text}</p>}
      </div>
    </article>
  );
}

function EntrySheet({ initial, defaultStop, onClose }: { initial: DiaryEntry | null; defaultStop: string | null; onClose: () => void }) {
  const state = useStore();
  const [date, setDate] = useState(initial?.date ?? todayISO());
  const [stopId, setStopId] = useState<string | null>(initial?.stopId ?? defaultStop);
  const [text, setText] = useState(initial?.text ?? '');
  const [photoIds, setPhotoIds] = useState<string[]>(initial?.photoIds ?? []);
  const [busy, setBusy] = useState(false);
  const urls = usePhotoURLs(photoIds);

  const addPhotos = async (files: FileList | null) => {
    if (!files?.length) return;
    setBusy(true);
    const ids: string[] = [];
    for (const f of Array.from(files).slice(0, 12)) ids.push(await saveFile(await shrinkImage(f)));
    setPhotoIds((p) => [...p, ...ids]);
    setBusy(false);
  };
  const removePhoto = async (i: number) => {
    const id = photoIds[i];
    setPhotoIds((p) => p.filter((_, j) => j !== i));
    if (!initial?.photoIds.includes(id)) await deleteFile(id);
  };
  const save = async () => {
    const e: DiaryEntry = { id: initial?.id ?? uid(), date, stopId, text: text.trim(), photoIds };
    if (initial) for (const id of initial.photoIds) if (!photoIds.includes(id)) await deleteFile(id);
    update((s) => { const i = s.diary.findIndex((x) => x.id === e.id); if (i >= 0) s.diary[i] = e; else s.diary.push(e); });
    onClose();
  };
  const remove = async () => {
    if (!initial || !confirm('¿Borrar esta entrada y sus fotos?')) return;
    for (const id of initial.photoIds) await deleteFile(id);
    update((s) => { s.diary = s.diary.filter((x) => x.id !== initial.id); });
    onClose();
  };

  return (
    <Sheet title={initial ? 'Editar día' : 'Nuevo día'} onClose={onClose}>
      <div className="grid2">
        <Field label="Fecha"><input className="input" type="date" value={date} onChange={(e) => setDate(e.target.value)} /></Field>
        <Field label="Ciudad">
          <select className="select" value={stopId ?? ''} onChange={(e) => setStopId(e.target.value || null)}>
            <option value="">—</option>
            {state.stops.map((s) => <option key={s.id} value={s.id}>{s.name}</option>)}
          </select>
        </Field>
      </div>
      <Field label="¿Qué ha sido lo mejor de hoy?" hint="Apunta cuatro ideas sueltas y pulsa «Escribir con IA»: usa tus notas, fotos, gastos y sitios del día.">
        <textarea className="textarea" rows={4} value={text} onChange={(e) => setText(e.target.value)} />
      </Field>
      <AiButton label="Escribir con IA" busyLabel="Escribiendo…" disabled={!text.trim() && !photoIds.length} onRun={async () => {
        const stop = state.stops.find((s) => s.id === stopId);
        const spent = state.expenses.filter((e) => e.date === date).map((e) => `${e.note || e.category} (${e.category})`);
        const seen = stop?.sights.filter((s) => s.done).map((s) => s.name) ?? [];
        const images = [];
        for (const id of photoIds.slice(0, 3)) { const b = await loadFile(id); if (b) images.push(await fileToPart(b, 1024)); }
        const draft = await ask(
          `Escribe la entrada de diario de hoy (${fmtDay(date)}${stop ? ', en ' + stop.name : ''}) en primera persona, en español de España, ` +
          'entre 70 y 120 palabras, cercana y concreta, sin inventar hechos que no estén en estos datos ni en las fotos. Sin título ni emojis.\n' +
          `Mis notas: ${text.trim() || '(ninguna)'}\nSitios visitados: ${seen.join(', ') || '(ninguno apuntado)'}\nGastos del día: ${spent.join(', ') || '(ninguno)'}`,
          { images }
        );
        setText(draft.trim());
      }} />
      {urls.length > 0 && (
        <div className="photo-grid">
          {urls.map((u, i) => (
            <div key={u} style={{ position: 'relative' }}>
              <img src={u} alt={`Foto ${i + 1}`} />
              <button className="icon-btn" aria-label={`Quitar foto ${i + 1}`} onClick={() => removePhoto(i)} style={{ position: 'absolute', top: 4, right: 4, width: 32, height: 32 }}><Icon name="close" size={16} /></button>
            </div>
          ))}
        </div>
      )}
      <label className="btn btn-outline" style={{ cursor: 'pointer' }}>
        {busy ? <span className="spinner" /> : <Icon name="camera" size={18} />}Añadir fotos
        <input type="file" accept="image/*" multiple className="sr-only" onChange={(e) => addPhotos(e.target.files)} />
      </label>
      <button className="btn btn-primary" disabled={busy || (!text.trim() && !photoIds.length)} onClick={save}>Guardar</button>
      {initial && <button className="btn btn-danger" onClick={remove}><Icon name="trash" size={18} />Borrar día</button>}
    </Sheet>
  );
}
