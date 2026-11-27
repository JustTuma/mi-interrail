// Cliente mínimo de la API de Gemini (Google AI Studio).
// La clave la pone el usuario en Ajustes y se guarda solo en su móvil.
import { getState } from '../store';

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
}): Promise<string> {
  const { key, model, system, turns, json, signal } = opts;
  if (!key) throw new GeminiError('Falta la clave de Gemini. Añádela en Ajustes.');
  const url = `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(model)}:generateContent`;
  let res: Response;
  try {
    res = await fetch(url, {
      method: 'POST',
      signal,
      headers: { 'Content-Type': 'application/json', 'x-goog-api-key': key },
      body: JSON.stringify({
        systemInstruction: { parts: [{ text: system }] },
        contents: turns.map((t) => ({
          role: t.role,
          parts: [...(t.images ?? []).map((im) => ({ inlineData: { mimeType: im.mime, data: im.data } })), { text: t.text }]
        })),
        generationConfig: json ? { responseMimeType: 'application/json', temperature: 0.4 } : { temperature: 0.7 }
      })
    });
  } catch (e) {
    if ((e as Error).name === 'AbortError') throw e;
    throw new GeminiError('No hay conexión. La IA necesita internet.');
  }
  if (!res.ok) {
    let detail = '';
    try { detail = (await res.json())?.error?.message ?? ''; } catch { /* sin detalle */ }
    if (res.status === 400 && /API key/i.test(detail)) throw new GeminiError('La clave de Gemini no es válida. Revísala en Ajustes.');
    if (res.status === 403) throw new GeminiError('La clave no tiene permiso para usar Gemini. Revísala en Ajustes.');
    if (res.status === 404) throw new GeminiError(`El modelo «${model}» no existe. Cámbialo en Ajustes.`);
    if (res.status === 429) throw new GeminiError('Has llegado al límite gratuito por ahora. Prueba en un minuto.');
    throw new GeminiError(`Gemini respondió con un error (${res.status}). ${detail}`);
  }
  const data = await res.json();
  const text: string = data?.candidates?.[0]?.content?.parts?.map((p: { text?: string }) => p.text ?? '').join('') ?? '';
  if (!text) throw new GeminiError('Gemini no devolvió respuesta. Prueba a reformular.');
  return text;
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
