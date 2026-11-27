// Cliente mínimo de la API de Gemini (Google AI Studio).
// La clave la pone el usuario en Ajustes y se guarda solo en su móvil.
import { getState, update } from '../store';

/** fetch con límite de tiempo: en el móvil una conexión mala puede quedarse colgada para siempre. */
async function fetchWithTimeout(url: string, init: RequestInit, ms: number, outer?: AbortSignal): Promise<Response> {
  const ctrl = new AbortController();
  const timer = setTimeout(() => ctrl.abort(new DOMException('timeout', 'TimeoutError')), ms);
  const onOuter = () => ctrl.abort(outer?.reason);
  outer?.addEventListener('abort', onOuter);
  try {
    return await fetch(url, { ...init, signal: ctrl.signal });
  } catch (e) {
    if (outer?.aborted) throw e;
    if (ctrl.signal.aborted) throw new GeminiError(`Gemini no respondió en ${Math.round(ms / 1000)} segundos. Revisa la conexión y prueba otra vez.`);
    throw new GeminiError('No hay conexión. La IA necesita internet.');
  } finally {
    clearTimeout(timer);
    outer?.removeEventListener('abort', onOuter);
  }
}

/** Modelos de tu clave que sirven para generar texto. */
export async function listModels(key: string): Promise<string[]> {
  const res = await fetchWithTimeout('https://generativelanguage.googleapis.com/v1beta/models?pageSize=200', { headers: { 'x-goog-api-key': key } }, 20000);
  if (!res.ok) {
    let detail = '';
    try { detail = (await res.json())?.error?.message ?? ''; } catch { /* sin detalle */ }
    if (/API key/i.test(detail) || res.status === 400) throw new GeminiError('La clave de Gemini no es válida. Revísala en Ajustes.');
    if (res.status === 403) throw new GeminiError('La clave no tiene permiso para usar Gemini. Revísala en Ajustes.');
    throw new GeminiError(`No se pudo consultar la lista de modelos (${res.status}).`);
  }
  const data = await res.json();
  return (data.models ?? [])
    .filter((m: { supportedGenerationMethods?: string[] }) => m.supportedGenerationMethods?.includes('generateContent'))
    .map((m: { name: string }) => m.name.replace(/^models\//, ''));
}

/** Elige el mejor modelo rápido de uso general (Flash estable y lo más nuevo posible). */
export function pickModel(names: string[]): string | null {
  const usable = names.filter((n) => /^gemini-/.test(n) && !/(tts|image|audio|live|embedding|vision|thinking|computer|robotics|learnlm|nano)/i.test(n));
  const score = (n: string) => {
    const v = parseFloat((n.match(/^gemini-(\d+(?:\.\d+)?)/) ?? [])[1] ?? '0');
    let s = v * 100;
    if (/flash/.test(n)) s += 50;
    if (/lite/.test(n)) s -= 30;
    if (/pro/.test(n)) s -= 10; // más lento y con menos cuota gratuita
    if (/(preview|exp)/.test(n)) s -= 60;
    if (/-latest$/.test(n)) s += 5;
    if (/-\d{3}$/.test(n)) s -= 2; // versiones fijas antiguas
    return s;
  };
  return usable.sort((a, b) => score(b) - score(a))[0] ?? null;
}

export interface ImagePart { mime: string; data: string } // data en base64
export interface ChatTurn { role: 'user' | 'model'; text: string; images?: ImagePart[] }

export class GeminiError extends Error {}

export async function askGemini(opts: {
  key: string;
  model: string;
  system: string;
  turns: ChatTurn[];
  json?: boolean;
  signal?: AbortSignal;
  tried?: string[]; // modelos que ya han fallado en esta consulta
  attempt?: number;
}): Promise<string> {
  const { key, model, system, turns, json, signal } = opts;
  if (!key) throw new GeminiError('Falta la clave de Gemini. Añádela en Ajustes.');
  const url = `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(model)}:generateContent`;
  let res: Response;
  try {
    res = await fetchWithTimeout(url, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'x-goog-api-key': key },
      body: JSON.stringify({
        systemInstruction: { parts: [{ text: system }] },
        contents: turns.map((t) => ({
          role: t.role,
          parts: [...(t.images ?? []).map((im) => ({ inlineData: { mimeType: im.mime, data: im.data } })), { text: t.text }]
        })),
        generationConfig: json ? { responseMimeType: 'application/json', temperature: 0.4 } : { temperature: 0.7 }
      })
    }, turns.some((t) => t.images?.length) ? 90000 : 60000, signal);
  } catch (e) {
    if (e instanceof GeminiError || (e as Error).name === 'AbortError') throw e;
    throw new GeminiError('No hay conexión. La IA necesita internet.');
  }

  if (res.ok) {
    const data = await res.json();
    const text: string = data?.candidates?.[0]?.content?.parts?.map((p: { text?: string }) => p.text ?? '').join('') ?? '';
    if (!text) throw new GeminiError('Gemini no devolvió respuesta. Prueba a reformular.');
    // Si ha funcionado con otro modelo, se queda como el modelo por defecto
    if (opts.tried?.length && getState().settings.geminiModel !== model) update((d) => { d.settings.geminiModel = model; });
    return text;
  }

  let err: { message?: string; details?: unknown[] } = {};
  try { err = (await res.json())?.error ?? {}; } catch { /* sin detalle */ }
  const detail = err.message ?? '';
  const status = res.status;
  if (status === 400 && /API key/i.test(detail)) throw new GeminiError('La clave de Gemini no es válida. Revísala en Ajustes.');
  if (status === 403) throw new GeminiError('La clave no tiene permiso para usar Gemini. Revísala en Ajustes.');

  const tried = [...(opts.tried ?? []), model];
  const tryAnother = async (reason: string): Promise<string> => {
    // Cada modelo tiene su propia cuota y su propia carga: se prueba el siguiente mejor
    if (tried.length < 4) {
      const alt = pickModel((await listModels(key).catch(() => [])).filter((m) => !tried.includes(m)));
      if (alt) return askGemini({ ...opts, model: alt, tried, attempt: 0 });
    }
    throw new GeminiError(reason);
  };
  const wait = (ms: number) => new Promise((r) => setTimeout(r, ms));

  if (status === 404 || /not found|not supported|is not available/i.test(detail)) {
    return tryAnother(`El modelo «${model}» no está disponible y no encontré otro. Revisa Ajustes → Modelo.`);
  }
  if (status === 429) {
    const raw = detail + ' ' + JSON.stringify(err.details ?? '');
    const noFreeQuota = /limit:\s*0\b/.test(raw);
    const perDay = /PerDay/i.test(raw);
    const delayMatch = raw.match(/retry in ([\d.]+)s/i) ?? raw.match(/"retryDelay":"(\d+)s"/);
    const delay = delayMatch ? Math.ceil(parseFloat(delayMatch[1])) : 0;
    if (noFreeQuota) return tryAnother('Ningún modelo de tu clave tiene cuota gratuita disponible. Revisa tu clave en aistudio.google.com.');
    if (perDay) return tryAnother('Has gastado la cuota gratuita de hoy. Vuelve a probar mañana.');
    if ((opts.attempt ?? 0) < 1 && delay > 0 && delay <= 12) {
      await wait(delay * 1000);
      return askGemini({ ...opts, attempt: 1 });
    }
    return tryAnother(`Has hecho muchas consultas seguidas. Espera ${delay > 0 ? delay + ' segundos' : 'un minuto'} y vuelve a probar.`);
  }
  if ([500, 502, 503, 504].includes(status) || /overloaded|unavailable/i.test(detail)) {
    if ((opts.attempt ?? 0) < 1) {
      await wait(2000);
      return askGemini({ ...opts, attempt: 1 });
    }
    return tryAnother(`Gemini está saturado ahora mismo (error ${status}). Es un problema de Google, no de tu clave: prueba en unos minutos.`);
  }
  throw new GeminiError(`Gemini respondió con un error (${status}). ${detail}`);
}

/** Atajo: pregunta usando la clave y el modelo de Ajustes. */
export async function ask(text: string, opts: { system?: string; images?: ImagePart[]; json?: boolean; history?: ChatTurn[]; signal?: AbortSignal } = {}): Promise<string> {
  const s = getState().settings;
  return askGemini({
    key: s.geminiKey,
    model: s.geminiModel,
    system: opts.system ?? 'Eres el asistente de viaje de una app personal de Interrail. Respondes en español de España, claro y breve.',
    turns: [...(opts.history ?? []), { role: 'user', text, images: opts.images }],
    json: opts.json,
    signal: opts.signal
  });
}

/** Igual que ask, pero devuelve el JSON ya interpretado. */
export async function askJSON<T>(text: string, opts: { system?: string; images?: ImagePart[]; signal?: AbortSignal } = {}): Promise<T> {
  const raw = await ask(text, { ...opts, json: true });
  try {
    return JSON.parse(raw.trim().replace(/^```(?:json)?\s*/i, '').replace(/```$/, '')) as T;
  } catch {
    throw new GeminiError('La respuesta de la IA no se pudo leer. Prueba otra vez.');
  }
}

export function hasKey(): boolean {
  return !!getState().settings.geminiKey;
}

/** Convierte una foto o PDF en una parte de imagen para Gemini (reduciendo las fotos grandes). */
export async function fileToPart(file: Blob, max = 1600): Promise<ImagePart> {
  let blob: Blob = file;
  if (file.type.startsWith('image/')) {
    try {
      const bmp = await createImageBitmap(file);
      const scale = Math.min(1, max / Math.max(bmp.width, bmp.height));
      const canvas = document.createElement('canvas');
      canvas.width = Math.round(bmp.width * scale);
      canvas.height = Math.round(bmp.height * scale);
      canvas.getContext('2d')?.drawImage(bmp, 0, 0, canvas.width, canvas.height);
      blob = (await new Promise<Blob | null>((r) => canvas.toBlob(r, 'image/jpeg', 0.85))) ?? file;
    } catch { /* se envía tal cual */ }
  }
  const buf = new Uint8Array(await blob.arrayBuffer());
  let bin = '';
  for (let i = 0; i < buf.length; i += 0x8000) bin += String.fromCharCode(...buf.subarray(i, i + 0x8000));
  return { mime: blob.type || 'image/jpeg', data: btoa(bin) };
}
