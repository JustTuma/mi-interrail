import { useRef, useState, type ReactNode } from 'react';
import { useStore } from '../store';
import { fileToPart, type ImagePart } from '../lib/gemini';
import { Icon } from '../ui';

/** Botón que lanza una acción de IA, con estado de carga y errores. */
export function AiButton({ label, busyLabel, onRun, variant = 'outline', disabled }: {
  label: string; busyLabel?: string; onRun: () => Promise<void>; variant?: 'outline' | 'primary'; disabled?: boolean;
}) {
  const state = useStore();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  if (!state.settings.geminiKey) return <NoKey />;
  const run = async () => {
    setBusy(true); setError('');
    try { await onRun(); } catch (e) { setError((e as Error).message || 'Algo salió mal.'); }
    setBusy(false);
  };
  return (
    <>
      <button type="button" className={`btn btn-${variant}`} disabled={busy || disabled} onClick={run}>
        {busy ? <span className="spinner" /> : <Icon name="spark" size={18} />}{busy ? busyLabel ?? 'Pensando…' : label}
      </button>
      {error && <p className="note" role="alert">{error}</p>}
    </>
  );
}

/** Botón para hacer o elegir una foto (o PDF) y pasársela a la IA. */
export function ScanButton({ label, onImage, accept = 'image/*,application/pdf', children }: {
  label: string; onImage: (part: ImagePart, file: File) => Promise<void>; accept?: string; children?: ReactNode;
}) {
  const state = useStore();
  const input = useRef<HTMLInputElement>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  if (!state.settings.geminiKey) return <NoKey />;
  const pick = async (file: File | undefined) => {
    if (!file) return;
    setBusy(true); setError('');
    try { await onImage(await fileToPart(file), file); } catch (e) { setError((e as Error).message || 'No se pudo leer.'); }
    setBusy(false);
    if (input.current) input.current.value = '';
  };
  return (
    <>
      <button type="button" className="btn btn-outline" disabled={busy} onClick={() => input.current?.click()}>
        {busy ? <span className="spinner" /> : <Icon name="camera" size={18} />}{busy ? 'Leyendo…' : label}
      </button>
      <input ref={input} type="file" accept={accept} className="sr-only" tabIndex={-1} aria-hidden="true" onChange={(e) => pick(e.target.files?.[0])} />
      {children}
      {error && <p className="note" role="alert">{error}</p>}
    </>
  );
}

export function NoKey() {
  return (
    <a href="#/ajustes" className="row" style={{ gap: 10, padding: '12px 14px', borderRadius: 12, background: '#FFEDD5', color: '#9A3412', textDecoration: 'none', fontSize: 13, fontWeight: 600 }}>
      <Icon name="spark" size={18} />Conecta Gemini en Ajustes para usar la IA aquí
    </a>
  );
}
