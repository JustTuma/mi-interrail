import { useRef, useState } from 'react';
import { resetPassword, resolveConflict, setNewPassword, signIn, signOut, signUp, syncNow, useCloud } from '../lib/cloud';
import { fmtDay } from '../lib/trip';
import { Field, Icon, Sheet } from '../ui';

function since(iso: string | null): string {
  if (!iso) return 'todavía no';
  const mins = Math.round((Date.now() - new Date(iso).getTime()) / 60000);
  if (mins < 1) return 'ahora mismo';
  if (mins < 60) return `hace ${mins} min`;
  const h = Math.round(mins / 60);
  if (h < 24) return `hace ${h} h`;
  return `el ${fmtDay(iso.slice(0, 10))}`;
}

const STATUS: Record<string, string> = {
  idle: 'Todo guardado en la nube',
  syncing: 'Sincronizando…',
  offline: 'Sin conexión: se subirá al volver internet',
  error: 'No se pudo sincronizar',
  conflict: 'Hay que elegir qué datos usar'
};

/** Tarjeta de cuenta para Ajustes y la bienvenida. */
export function AccountCard({ compact }: { compact?: boolean }) {
  const cloud = useCloud();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [msg, setMsg] = useState('');
  const [err, setErr] = useState('');
  const [busy, setBusy] = useState(false);

  const emailRef = useRef<HTMLInputElement>(null);
  const passRef = useRef<HTMLInputElement>(null);

  // Se leen los campos al pulsar: así funciona también con el autorrelleno del iPhone
  const submit = async (kind: 'in' | 'up' | 'reset') => {
    const em = (emailRef.current?.value ?? email).trim();
    const pw = passRef.current?.value ?? password;
    setErr(''); setMsg('');
    if (!/^\S+@\S+\.\S+$/.test(em)) { setErr('Escribe un email válido.'); return; }
    if (kind !== 'reset' && pw.length < 6) { setErr('La contraseña tiene que tener al menos 6 caracteres.'); return; }
    setBusy(true);
    try {
      if (kind === 'in') {
        const e2 = await signIn(em, pw);
        if (e2) setErr(e2);
      } else if (kind === 'up') {
        const r = await signUp(em, pw);
        if (r.error) setErr(r.error);
        else if (r.needsConfirm) setMsg('Te hemos enviado un email. Ábrelo y pulsa el enlace para confirmar la cuenta. Después vuelve aquí y pulsa «Entrar».');
      } else {
        const e2 = await resetPassword(em);
        if (e2) setErr(e2); else setMsg('Te hemos enviado un email para cambiar la contraseña.');
      }
    } catch (e) {
      setErr((e as Error).message || 'No se pudo conectar. Revisa internet.');
    }
    setBusy(false);
  };

  if (cloud.email) {
    const ok = cloud.status === 'idle';
    return (
      <section className="card" aria-labelledby="cuenta">
        <h2 id="cuenta" className="h2">Copia en la nube</h2>
        <div className="row" style={{ alignItems: 'flex-start' }}>
          <span className="icon-box" style={{ background: ok ? '#DCFCE7' : cloud.status === 'error' || cloud.status === 'conflict' ? '#FFEDD5' : '#F2F4F3', color: ok ? '#15803D' : '#13171C' }}>
            {cloud.status === 'syncing' ? <span className="spinner" /> : <Icon name={ok ? 'check' : 'refresh'} size={20} stroke={2.4} />}
          </span>
          <div className="col grow" style={{ display: 'flex', flexDirection: 'column', gap: 2 }}>
            <span style={{ fontSize: 15, fontWeight: 600 }}>{STATUS[cloud.status] ?? ''}</span>
            <span className="small muted">{cloud.email}</span>
            <span className="xs muted">Última copia: {since(cloud.lastSync)}{cloud.pendingFiles ? ` · ${cloud.pendingFiles} archivos por subir` : ''}</span>
          </div>
        </div>
        {cloud.error && <p className="note">{cloud.error}</p>}
        <div className="btn-row">
          <button className="btn btn-outline" onClick={() => syncNow()} disabled={cloud.status === 'syncing'}>Sincronizar ahora</button>
          <button className="btn btn-ghost" onClick={() => { if (confirm('¿Cerrar sesión? Tus datos se quedan en este móvil y en la nube.')) void signOut(); }}>Cerrar sesión</button>
        </div>
        <p className="hint">Se guarda solo al hacer cambios. La clave de Gemini no se sube: se queda en cada móvil.</p>
      </section>
    );
  }

  return (
    <section className="card" aria-labelledby="cuenta">
      <div className="stack" style={{ gap: 4 }}>
        <h2 id="cuenta" className="h2">{compact ? '¿Ya tienes cuenta?' : 'Copia en la nube'}</h2>
        <span className="small muted" style={{ lineHeight: 1.45 }}>
          {compact ? 'Entra y recupera tu viaje, fotos y documentos.' : 'Crea una cuenta para guardar tu viaje, fotos y documentos en la nube y tenerlos en otro móvil si pierdes este.'}
        </span>
      </div>
      <form className="stack" noValidate onSubmit={(e) => { e.preventDefault(); void submit('in'); }}>
        <Field label="Email"><input ref={emailRef} className="input" type="email" name="email" autoComplete="username" inputMode="email" autoCapitalize="none" autoCorrect="off" spellCheck={false} value={email} onChange={(e) => setEmail(e.target.value)} onInput={(e) => setEmail(e.currentTarget.value)} /></Field>
        <Field label="Contraseña" hint="Mínimo 6 caracteres."><input ref={passRef} className="input" type="password" name="password" autoComplete="current-password" value={password} onChange={(e) => setPassword(e.target.value)} onInput={(e) => setPassword(e.currentTarget.value)} /></Field>
        <div className="btn-row">
          <button className="btn btn-primary" type="submit" disabled={busy}>{busy ? <span className="spinner" /> : null}Entrar</button>
          <button className="btn btn-outline" type="button" disabled={busy} onClick={() => void submit('up')}>Crear cuenta</button>
        </div>
      </form>
      <button className="btn btn-ghost" style={{ minHeight: 36, fontSize: 13 }} disabled={busy} onClick={() => void submit('reset')}>He olvidado la contraseña</button>
      {msg && <p className="small bold" style={{ margin: 0, color: '#15803D', lineHeight: 1.45 }}>{msg}</p>}
      {err && <p className="note" role="alert">{err}</p>}
    </section>
  );
}

/** Avisos globales: elegir datos si hay conflicto y poner contraseña nueva. */
export function CloudPrompts() {
  const cloud = useCloud();
  const [pw, setPw] = useState('');
  const [err, setErr] = useState('');
  const [done, setDone] = useState(false);

  if (cloud.recovery) {
    return (
      <Sheet title="Nueva contraseña" onClose={() => { /* hay que ponerla */ }}>
        {done ? <p className="lead">Contraseña cambiada. Ya puedes entrar con ella en la app.</p> : (
          <form className="stack" onSubmit={async (e) => { e.preventDefault(); const r = await setNewPassword(pw); if (r) setErr(r); else setDone(true); }}>
            <Field label="Contraseña nueva" hint="Mínimo 6 caracteres."><input className="input" type="password" autoComplete="new-password" value={pw} onChange={(e) => setPw(e.target.value)} minLength={6} required /></Field>
            <button className="btn btn-primary" type="submit" disabled={pw.length < 6}>Guardar contraseña</button>
            {err && <p className="note">{err}</p>}
          </form>
        )}
      </Sheet>
    );
  }
  if (cloud.conflict) {
    const when = new Date(cloud.conflict.updatedAt);
    return (
      <Sheet title="¿Qué datos quieres usar?" onClose={() => { /* hay que elegir */ }}>
        <p className="lead">
          En la nube hay una versión distinta de tu viaje, guardada {since(when.toISOString())}{cloud.conflict.device ? ` desde ${cloud.conflict.device}` : ''}. Este móvil también tiene cambios.
        </p>
        <button className="btn btn-primary" onClick={() => resolveConflict('cloud')}>Usar los de la nube</button>
        <button className="btn btn-outline" onClick={() => resolveConflict('local')}>Usar los de este móvil</button>
        <p className="hint">La versión que no elijas se perderá. Si dudas, exporta antes una copia desde Ajustes.</p>
      </Sheet>
    );
  }
  return null;
}
