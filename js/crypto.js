// tools/crypto_util.py 와 같은 형식: PBKDF2(SHA-256,200k) → AES-GCM, blob = iv(12)+ct
const ITER = 200000;
const te = new TextEncoder();
export const norm = s => s.replace(/\s+/g, '').toLowerCase();
const hex = buf => [...new Uint8Array(buf)].map(b => b.toString(16).padStart(2, '0')).join('');
const b64 = s => Uint8Array.from(atob(s), c => c.charCodeAt(0));

export async function nameId(name) {
  return hex(await crypto.subtle.digest('SHA-256', te.encode('coreparty|' + norm(name)))).slice(0, 16);
}
export async function decrypt(key, blob) {
  return new Uint8Array(await crypto.subtle.decrypt({ name: 'AES-GCM', iv: blob.slice(0, 12) }, key, blob.slice(12)));
}
// 이름이 맞으면 {pid, key}, 아니면 null
export async function unlock(name, wraps) {
  const w = wraps[await nameId(name)];
  if (!w) return null;
  try {
    const base = await crypto.subtle.importKey('raw', te.encode(norm(name)), 'PBKDF2', false, ['deriveKey']);
    const k = await crypto.subtle.deriveKey({ name: 'PBKDF2', salt: b64(w.salt), iterations: ITER, hash: 'SHA-256' },
      base, { name: 'AES-GCM', length: 256 }, false, ['decrypt']);
    const [pid, m] = new TextDecoder().decode(await decrypt(k, b64(w.blob))).split('|');
    return { pid, key: await crypto.subtle.importKey('raw', b64(m), 'AES-GCM', false, ['decrypt']) };
  } catch { return null; }
}
