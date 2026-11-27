import { useEffect, useState } from 'react';
import { uid, update, useStore, type Doc, type DocKind } from '../store';
import { deleteFile, fileURL, saveFile, shrinkImage } from '../lib/files';
import { COUNTRIES } from '../data/europe';
import { fmtDay, tripPhase } from '../lib/trip';
import { Back, Field, Icon, Sheet } from '../ui';

const KINDS: { kind: DocKind; label: string; icon: string }[] = [
  { kind: 'identidad', label: 'DNI o pasaporte', icon: 'id' },
  { kind: 'salud', label: 'Salud', icon: 'health' },
  { kind: 'seguro', label: 'Seguro', icon: 'shield' },
  { kind: 'billete', label: 'Billete o reserva', icon: 'ticket' },
  { kind: 'alojamiento', label: 'Alojamiento', icon: 'bed' },
  { kind: 'otro', label: 'Otro', icon: 'doc' }
];
const ICON: Record<DocKind, string> = Object.fromEntries(KINDS.map((k) => [k.kind, k.icon])) as Record<DocKind, string>;

export default function Docs() {
  const state = useStore();
  const [editing, setEditing] = useState<Doc | 'new' | null>(null);
  const [viewing, setViewing] = useState<Doc | null>(null);
  const { current } = tripPhase(state);
  const country = current?.country ? COUNTRIES[current.country] : null;
  const groups: [string, DocKind[]][] = [['Identidad y salud', ['identidad', 'salud', 'seguro']], ['Billetes y reservas', ['billete', 'alojamiento', 'otro']]];

  return (
    <main className="screen">
      <Back to="inicio" label="Inicio" />
      <header className="header">
        <p className="eyebrow"><Icon name="check" size={14} stroke={2.4} />Todo disponible sin conexión</p>
        <h1 className="h1">Documentos</h1>
      </header>

      {groups.map(([title, kinds]) => {
        const docs = state.docs.filter((d) => kinds.includes(d.kind));
        return (
          <section key={title} className="card flush" aria-label={title}>
            <div className="card-head"><h2 className="h2">{title}</h2></div>
            {docs.length === 0 && <p className="empty" style={{ textAlign: 'left', padding: '4px 20px 14px' }}>{title === 'Identidad y salud' ? 'Guarda una foto del DNI o pasaporte, la Tarjeta Sanitaria Europea y el seguro.' : 'Guarda aquí el pase, las reservas de tren y las confirmaciones de los hostales.'}</p>}
            <ul className="list">
              {docs.map((d) => (
                <li key={d.id}>
                  <button className="list-row" onClick={() => setViewing(d)}>
                    <span className={`icon-box ${d.kind === 'billete' ? 'accent' : ''}`}><Icon name={ICON[d.kind]} size={22} /></span>
                    <div className="col"><span className="title">{d.title}</span><span className="sub">{[d.expiry ? `Caduca ${fmtDay(d.expiry)} ${d.expiry.slice(0, 4)}` : '', d.note, d.fileId ? '' : 'Sin archivo'].filter(Boolean).join(' · ')}</span></div>
                    <Icon name="chevron" size={18} color="#5B636B" />
                  </button>
                </li>
              ))}
            </ul>
          </section>
        );
      })}

      <section className="board" aria-labelledby="perd">
        <h2 id="perd" className="label" style={{ margin: 0, fontSize: 12, fontWeight: 700 }}>Si pierdes algo</h2>
        <p style={{ margin: 0, fontFamily: 'var(--display)', fontSize: 20, fontWeight: 700, lineHeight: 1.25 }}>Consulado de España{current ? ` más cercano a ${current.name}` : ''}</p>
        <p className="sub" style={{ margin: 0, lineHeight: 1.45 }}>Denuncia primero en la policía. El consulado te hace un documento provisional para volver a casa.</p>
        <div className="btn-row">
          <a className="btn" style={{ background: '#FFB020', color: '#13171C' }} href={`tel:${country?.emergency.split(' ')[0] ?? '112'}`}>Emergencias {country?.emergency.split(' ')[0] ?? '112'}</a>
          <a className="btn btn-outline" style={{ borderColor: '#A8B0B8', color: '#F2F4F3' }} target="_blank" rel="noreferrer" href={`https://www.google.com/search?q=${encodeURIComponent('consulado de España ' + (current?.name ?? ''))}`}>Buscar consulado</a>
        </div>
      </section>

      <button className="btn btn-dashed" onClick={() => setEditing('new')}><Icon name="plus" size={18} stroke={2.2} />Añadir documento</button>

      {editing && <DocSheet initial={editing === 'new' ? null : editing} onClose={() => setEditing(null)} />}
      {viewing && <DocViewer doc={viewing} onClose={() => setViewing(null)} onEdit={() => { setEditing(viewing); setViewing(null); }} />}
    </main>
  );
}

function DocViewer({ doc, onClose, onEdit }: { doc: Doc; onClose: () => void; onEdit: () => void }) {
  const [url, setUrl] = useState<string | null>(null);
  useEffect(() => { if (doc.fileId) fileURL(doc.fileId).then(setUrl); }, [doc.fileId]);
  return (
    <Sheet title={doc.title} onClose={onClose}>
      {doc.note && <p className="small" style={{ margin: 0 }}>{doc.note}</p>}
      {url && doc.fileType.startsWith('image/') && <img src={url} alt={doc.title} style={{ borderRadius: 14, width: '100%' }} />}
      {url && !doc.fileType.startsWith('image/') && <a className="btn btn-primary" href={url} target="_blank" rel="noreferrer">Abrir {doc.fileName || 'archivo'}</a>}
      {!doc.fileId && <p className="empty">Este documento no tiene archivo.</p>}
      <button className="btn btn-outline" onClick={onEdit}><Icon name="edit" size={18} />Editar</button>
    </Sheet>
  );
}

function DocSheet({ initial, onClose }: { initial: Doc | null; onClose: () => void }) {
  const [title, setTitle] = useState(initial?.title ?? '');
  const [kind, setKind] = useState<DocKind>(initial?.kind ?? 'identidad');
  const [note, setNote] = useState(initial?.note ?? '');
  const [expiry, setExpiry] = useState(initial?.expiry ?? '');
  const [file, setFile] = useState<File | null>(null);
  const [busy, setBusy] = useState(false);

  const save = async () => {
    setBusy(true);
    let fileId = initial?.fileId ?? null;
    let fileName = initial?.fileName ?? '';
    let fileType = initial?.fileType ?? '';
    if (file) {
      const blob = file.type.startsWith('image/') ? await shrinkImage(file, 2200, 0.88) : file;
      if (fileId) await deleteFile(fileId);
      fileId = await saveFile(blob);
      fileName = file.name;
      fileType = blob.type || file.type;
    }
    const d: Doc = { id: initial?.id ?? uid(), title: title.trim() || KINDS.find((k) => k.kind === kind)!.label, kind, note: note.trim(), expiry, fileId, fileName, fileType };
    update((s) => { const i = s.docs.findIndex((x) => x.id === d.id); if (i >= 0) s.docs[i] = d; else s.docs.push(d); });
    setBusy(false);
    onClose();
  };
  const remove = async () => {
    if (!initial || !confirm('¿Borrar este documento del móvil?')) return;
    if (initial.fileId) await deleteFile(initial.fileId);
    update((s) => { s.docs = s.docs.filter((x) => x.id !== initial.id); });
    onClose();
  };

  return (
    <Sheet title={initial ? 'Editar documento' : 'Añadir documento'} onClose={onClose}>
      <Field label="Tipo">
        <select className="select" value={kind} onChange={(e) => setKind(e.target.value as DocKind)}>{KINDS.map((k) => <option key={k.kind} value={k.kind}>{k.label}</option>)}</select>
      </Field>
      <Field label="Nombre"><input className="input" value={title} onChange={(e) => setTitle(e.target.value)} placeholder="Ej. Pasaporte" /></Field>
      <Field label="Caduca (opcional)"><input className="input" type="date" value={expiry} onChange={(e) => setExpiry(e.target.value)} /></Field>
      <Field label="Nota (opcional)" hint="No guardes aquí contraseñas ni números de tarjeta."><input className="input" value={note} onChange={(e) => setNote(e.target.value)} placeholder="Ej. teléfono de asistencia 24 h" /></Field>
      <Field label={initial?.fileId ? 'Cambiar archivo' : 'Foto o PDF'}>
        <input className="input" style={{ paddingTop: 10 }} type="file" accept="image/*,application/pdf" onChange={(e) => setFile(e.target.files?.[0] ?? null)} />
      </Field>
      <button className="btn btn-primary" disabled={busy} onClick={save}>{busy ? <span className="spinner" /> : null}Guardar</button>
      {initial && <button className="btn btn-danger" onClick={remove}><Icon name="trash" size={18} />Borrar documento</button>}
    </Sheet>
  );
}
