import { del, get, set } from 'idb-keyval';
import { uid } from '../store';
import { downloadFile, queueDelete, queueUpload } from './cloud';

// Los archivos (fotos, PDFs) se guardan en IndexedDB del propio móvil, así funcionan sin conexión.

export async function saveFile(blob: Blob): Promise<string> {
  const id = uid();
  await set(`file:${id}`, blob);
  queueUpload(id);
  return id;
}

export async function loadFile(id: string): Promise<Blob | undefined> {
  const local = await get<Blob>(`file:${id}`);
  if (local) return local;
  // No está en este móvil: se baja de la nube y se guarda para usarlo sin conexión
  const remote = await downloadFile(id);
  if (remote) { await set(`file:${id}`, remote); return remote; }
  return undefined;
}

export async function deleteFile(id: string): Promise<void> {
  await del(`file:${id}`);
  queueDelete(id);
  const url = urlCache.get(id);
  if (url) { URL.revokeObjectURL(url); urlCache.delete(id); }
}

const urlCache = new Map<string, string>();
export async function fileURL(id: string): Promise<string | null> {
  const cached = urlCache.get(id);
  if (cached) return cached;
  const blob = await loadFile(id);
  if (!blob) return null;
  const url = URL.createObjectURL(blob);
  urlCache.set(id, url);
  return url;
}

/** Reduce una foto a un tamaño razonable para no llenar el móvil. */
export async function shrinkImage(file: File, max = 1600, quality = 0.82): Promise<Blob> {
  if (!file.type.startsWith('image/')) return file;
  try {
    const bmp = await createImageBitmap(file);
    const scale = Math.min(1, max / Math.max(bmp.width, bmp.height));
    const w = Math.round(bmp.width * scale);
    const h = Math.round(bmp.height * scale);
    const canvas = document.createElement('canvas');
    canvas.width = w;
    canvas.height = h;
    const ctx = canvas.getContext('2d');
    if (!ctx) return file;
    ctx.drawImage(bmp, 0, 0, w, h);
    const blob = await new Promise<Blob | null>((res) => canvas.toBlob(res, 'image/jpeg', quality));
    return blob ?? file;
  } catch {
    return file;
  }
}
