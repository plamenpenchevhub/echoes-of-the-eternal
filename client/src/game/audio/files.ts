/** The single-file build carries its sounds as text inside the page, where some hosts do not allow `fetch`. */
export async function fetchSound(url: string): Promise<ArrayBuffer> {
  if (!url.startsWith('data:')) { const r = await fetch(url); if (!r.ok) throw new Error(`${url}: ${r.status}`); return r.arrayBuffer(); }
  const text = atob(url.slice(url.indexOf(',') + 1)), out = new Uint8Array(text.length); for (let i = 0; i < text.length; i++) out[i] = text.charCodeAt(i); return out.buffer;
}
/** Works before the first click too, which a normal audio context does not. */
export const decode = (data: ArrayBuffer): Promise<AudioBuffer> => new OfflineAudioContext(2, 1, 44100).decodeAudioData(data);
