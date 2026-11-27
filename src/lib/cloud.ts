// Copia y sincronización con Supabase.
// La app sigue guardando todo en el móvil (funciona sin conexión) y, si hay sesión,
// sube los cambios a la nube y baja los de otros dispositivos.
import { createClient, type Session } from '@supabase/supabase-js';
import { get } from 'idb-keyval';
import { useSyncExternalStore } from 'react';
import { getState, replaceState, setChangeListener, type State } from '../store';

const SUPABASE_URL = 'https://knxrtcyyjbvpnclvsluw.supabase.co';
// Clave pública (anon): pensada para ir en la app. Los datos están protegidos con RLS.
const SUPABASE_ANON_KEY = 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6ImtueHJ0Y3l5amJ2cG5jbHZzbHV3Iiwicm9sZSI6ImFub24iLCJpYXQiOjE3OTU3OTM5OTYsImV4cCI6MjExMTM2OTk5Nn0.QTcYflt8pfQzYOlnuEKSHkTFcaFM1IX9_pUHGuedY1A';

export const supabase = createClient(SUPABASE_URL, SUPABASE_ANON_KEY, {
  auth: { persistSession: true, autoRefreshToken: true, detectSessionInUrl: true, storageKey: 'mi-interrail-auth' }
});

const BUCKET = 'files';
const META_KEY = 'mi-interrail-sync';

interface Meta {
  userId: string | null;
  version: number; // versión de la nube con la que está al día este móvil
  dirty: boolean; // hay cambios locales sin subir
  lastSync: string | null;
  uploads: string[];
  deletes: string[];
  seeded: boolean; // ya se han puesto en cola los archivos que había antes de iniciar sesión
}

export type SyncStatus = 'off' | 'idle' | 'syncing' | 'offline' | 'error' | 'conflict';
export interface CloudState {
  status: SyncStatus;
  email: string | null;
  lastSync: string | null;
  pendingFiles: number;
  error: string;
  recovery: boolean;
  conflict: { updatedAt: string; device: string | null } | null;
}

let meta: Meta = loadMeta();
let session: Session | null = null;
let remoteForConflict: { data: State; version: number } | null = null;
let cloud: CloudState = { status: 'off', email: null, lastSync: meta.lastSync, pendingFiles: meta.uploads.length, error: '', recovery: false, conflict: null };
const listeners = new Set<() => void>();
let pushTimer: ReturnType<typeof setTimeout> | null = null;
let busy = false;

function loadMeta(): Meta {
  const base: Meta = { userId: null, version: 0, dirty: false, lastSync: null, uploads: [], deletes: [], seeded: false };
  try { return { ...base, ...JSON.parse(localStorage.getItem(META_KEY) ?? '{}') }; } catch { return base; }
}
function saveMeta() {
  try { localStorage.setItem(META_KEY, JSON.stringify(meta)); } catch { /* sin espacio */ }
}
function setCloud(patch: Partial<CloudState>) {
  cloud = { ...cloud, ...patch, lastSync: meta.lastSync, pendingFiles: meta.uploads.length + meta.deletes.length };
  listeners.forEach((l) => l());
}
export function useCloud(): CloudState {
  return useSyncExternalStore((l) => { listeners.add(l); return () => listeners.delete(l); }, () => cloud, () => cloud);
}

function device(): string {
  const ua = navigator.userAgent;
  if (/iPhone/.test(ua)) return 'iPhone';
  if (/iPad/.test(ua)) return 'iPad';
  if (/Android/.test(ua)) return 'Android';
  if (/Mac/.test(ua)) return 'Mac';
  if (/Windows/.test(ua)) return 'Windows';
  return 'otro dispositivo';
}

/** Lo que se sube: todo menos la clave de Gemini, que se queda en cada móvil. */
function toCloud(s: State): State {
  return { ...s, settings: { ...s.settings, geminiKey: '' } };
}
function applyRemote(data: State, version: number) {
  const key = getState().settings.geminiKey;
  replaceState({ ...data, settings: { ...data.settings, geminiKey: key } }, true);
  meta.version = version;
  meta.dirty = false;
  meta.lastSync = new Date().toISOString();
  saveMeta();
}

function online() { return navigator.onLine !== false; }

function errorText(e: unknown): string {
  const msg = (e as { message?: string })?.message ?? String(e);
  if (/fetch|network|Failed to load/i.test(msg)) return 'Sin conexión con la nube.';
  return msg;
}

// ---------------- Sincronización ----------------
export async function syncNow(): Promise<void> {
  if (!session || busy) return;
  if (!online()) { setCloud({ status: 'offline' }); return; }
  busy = true;
  setCloud({ status: 'syncing', error: '' });
  try {
    await pull();
    if (!cloud.conflict && meta.dirty) await push();
    await processFiles();
    if (!cloud.conflict) setCloud({ status: 'idle' });
  } catch (e) {
    setCloud({ status: online() ? 'error' : 'offline', error: errorText(e) });
  } finally {
    busy = false;
  }
}

async function pull() {
  const { data, error } = await supabase.from('app_state').select('data, version, updated_at, device').maybeSingle();
  if (error) throw error;
  if (!data) {
    // Nada en la nube todavía: se sube lo de este móvil si ya hay viaje
    meta.version = 0;
    if (getState().started) meta.dirty = true;
    saveMeta();
    return;
  }
  if (data.version === meta.version) return;
  if (data.version > meta.version) {
    const local = getState();
    if (!meta.dirty || !local.started) {
      applyRemote(data.data as State, data.version);
      return;
    }
    if (JSON.stringify(toCloud(local)) === JSON.stringify(toCloud(data.data as State))) {
      meta.version = data.version; meta.dirty = false; saveMeta();
      return;
    }
    remoteForConflict = { data: data.data as State, version: data.version };
    setCloud({ status: 'conflict', conflict: { updatedAt: data.updated_at, device: data.device } });
  }
}

async function push() {
  const { data, error } = await supabase.rpc('save_state', {
    p_data: toCloud(getState()),
    p_expected_version: meta.version,
    p_device: device()
  });
  if (error) {
    if (error.code === '40001' || /conflict/i.test(error.message)) { await pull(); return; }
    throw error;
  }
  meta.version = data as number;
  meta.dirty = false;
  meta.lastSync = new Date().toISOString();
  saveMeta();
}

export async function resolveConflict(choice: 'cloud' | 'local') {
  if (!remoteForConflict) return;
  const remote = remoteForConflict;
  remoteForConflict = null;
  setCloud({ conflict: null });
  if (choice === 'cloud') {
    applyRemote(remote.data, remote.version);
  } else {
    meta.version = remote.version;
    meta.dirty = true;
    saveMeta();
  }
  await syncNow();
}

function schedulePush() {
  if (!session) return;
  if (pushTimer) clearTimeout(pushTimer);
  pushTimer = setTimeout(() => { void syncNow(); }, 1500);
}

// ---------------- Archivos (fotos y documentos) ----------------
const path = (id: string) => `${session?.user.id}/${id}`;

export function queueUpload(id: string) {
  if (!meta.uploads.includes(id)) meta.uploads.push(id);
  meta.deletes = meta.deletes.filter((x) => x !== id);
  saveMeta(); setCloud({}); schedulePush();
}
export function queueDelete(id: string) {
  meta.uploads = meta.uploads.filter((x) => x !== id);
  if (session && !meta.deletes.includes(id)) meta.deletes.push(id);
  saveMeta(); setCloud({}); schedulePush();
}

function referencedFiles(s: State): string[] {
  return [...s.docs.map((d) => d.fileId).filter(Boolean) as string[], ...s.diary.flatMap((d) => d.photoIds)];
}

async function processFiles() {
  if (!session) return;
  if (!meta.seeded) {
    referencedFiles(getState()).forEach((id) => { if (!meta.uploads.includes(id)) meta.uploads.push(id); });
    meta.seeded = true;
    saveMeta();
  }
  for (const id of [...meta.uploads]) {
    const blob = await get<Blob>(`file:${id}`);
    if (blob) {
      const { error } = await supabase.storage.from(BUCKET).upload(path(id), blob, { upsert: true, contentType: blob.type || 'application/octet-stream' });
      if (error && !/exists/i.test(error.message)) throw error;
    }
    meta.uploads = meta.uploads.filter((x) => x !== id);
    saveMeta(); setCloud({});
  }
  if (meta.deletes.length) {
    const { error } = await supabase.storage.from(BUCKET).remove(meta.deletes.map(path));
    if (error) throw error;
    meta.deletes = [];
    saveMeta(); setCloud({});
  }
}

/** Baja un archivo de la nube si no está en este móvil. */
export async function downloadFile(id: string): Promise<Blob | null> {
  if (!session || !online()) return null;
  const { data, error } = await supabase.storage.from(BUCKET).download(path(id));
  if (error || !data) return null;
  return data;
}

// ---------------- Cuenta ----------------
function authError(e: { message?: string } | null): string {
  const m = e?.message ?? '';
  if (/Invalid login credentials/i.test(m)) return 'Email o contraseña incorrectos.';
  if (/Email not confirmed/i.test(m)) return 'Todavía no has confirmado el email. Abre el correo que te enviamos.';
  if (/already registered|already been registered/i.test(m)) return 'Ya hay una cuenta con ese email. Usa «Entrar».';
  if (/Password should be/i.test(m)) return 'La contraseña tiene que tener al menos 6 caracteres.';
  if (/rate limit|too many/i.test(m)) return 'Demasiados intentos. Espera unos minutos.';
  if (/fetch|network/i.test(m)) return 'Sin conexión. Inténtalo con internet.';
  return m || 'No se pudo completar.';
}

const appUrl = () => location.origin + location.pathname;

export async function signIn(email: string, password: string): Promise<string | null> {
  const { error } = await supabase.auth.signInWithPassword({ email: email.trim(), password });
  return error ? authError(error) : null;
}
export async function signUp(email: string, password: string): Promise<{ error: string | null; needsConfirm: boolean }> {
  const { data, error } = await supabase.auth.signUp({ email: email.trim(), password, options: { emailRedirectTo: appUrl() } });
  if (error) return { error: authError(error), needsConfirm: false };
  return { error: null, needsConfirm: !data.session };
}
export async function resetPassword(email: string): Promise<string | null> {
  const { error } = await supabase.auth.resetPasswordForEmail(email.trim(), { redirectTo: appUrl() });
  return error ? authError(error) : null;
}
export async function setNewPassword(password: string): Promise<string | null> {
  const { error } = await supabase.auth.updateUser({ password });
  if (!error) setCloud({ recovery: false });
  return error ? authError(error) : null;
}
export async function signOut() {
  await supabase.auth.signOut();
}

/** Olvida el estado de sincronización de este móvil (al borrar sus datos). */
export function forgetSync() {
  meta = { userId: null, version: 0, dirty: false, lastSync: null, uploads: [], deletes: [], seeded: false };
  saveMeta();
  setCloud({});
}

// ---------------- Arranque ----------------
function onSession(s: Session | null) {
  const prevUser = meta.userId;
  session = s;
  if (!s) {
    setCloud({ status: 'off', email: null, conflict: null, error: '' });
    return;
  }
  if (prevUser !== s.user.id) {
    // Otra cuenta (o la primera vez): se empieza a sincronizar desde cero con ella
    meta = { ...meta, userId: s.user.id, version: 0, dirty: getState().started, uploads: [], deletes: [], seeded: false };
    saveMeta();
  }
  setCloud({ status: 'idle', email: s.user.email ?? null });
  void syncNow();
}

export function initCloud() {
  setChangeListener(() => {
    meta.dirty = true;
    saveMeta();
    schedulePush();
  });
  supabase.auth.getSession().then(({ data }) => onSession(data.session));
  supabase.auth.onAuthStateChange((event, s) => {
    if (event === 'PASSWORD_RECOVERY') setCloud({ recovery: true });
    if (event === 'SIGNED_IN' || event === 'SIGNED_OUT' || event === 'USER_UPDATED') {
      if ((s?.user.id ?? null) !== (session?.user.id ?? null)) onSession(s);
    }
    if (event === 'TOKEN_REFRESHED') session = s;
  });
  window.addEventListener('online', () => { void syncNow(); });
  window.addEventListener('offline', () => { if (session) setCloud({ status: 'offline' }); });
  document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'visible') void syncNow(); });
}
