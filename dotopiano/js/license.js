// license.js — 가족용 라이선스 게이트 (평문 키 없음 · SHA-256 해시 비교)
// 키는 공백 무시로 정규화해서 SHA-256 해시를 비교한다(평문 키는 코드에 없다).
const SALT = '';
const HASH = '4ee1be13299927661658505d88dc64dec91d04ef2fc03543496bb0bcae2b256c'; // SHA-256('170126')
const STORE = 'dotopiano.lic.v1';

export async function sha256Hex(text) {
  if (window.crypto && window.crypto.subtle) {
    const buf = new TextEncoder().encode(text);
    const d = await window.crypto.subtle.digest('SHA-256', buf);
    return Array.from(new Uint8Array(d)).map((b) => b.toString(16).padStart(2, '0')).join('');
  }
  // 폴백 (crypto.subtle 없는 아주 오래된 환경용)
  const buf = new TextEncoder().encode(text);
  let h = [1779033703, 3144134277, 1013904242, 2773480762, 1359893119, 2600822924, 528734635, 1541459225];
  const K = [];
  for (let i = 2; i < 64; i++) { let p = true; for (let j = 2; j * j <= i; j++) if (i % j === 0) { p = false; break; } if (p) K.push(Math.floor((Math.cbrt(i) % 1) * 4294967296) >>> 0); }
  const rr = (x, n) => (x >>> n) | (x << (32 - n));
  const len = buf.length; const w = new Uint8Array((((len + 9 + 63) >> 6) << 6));
  w.set(buf); w[len] = 0x80; const bits = len * 8; new DataView(w.buffer).setUint32(w.length - 4, bits);
  for (let off = 0; off < w.length; off += 64) {
    const m = new Uint32Array(64); const dv = new DataView(w.buffer, off, 64);
    for (let i = 0; i < 16; i++) m[i] = dv.getUint32(i * 4);
    for (let i = 16; i < 64; i++) { const s0 = rr(m[i - 15], 7) ^ rr(m[i - 15], 18) ^ (m[i - 15] >>> 3); const s1 = rr(m[i - 2], 17) ^ rr(m[i - 2], 19) ^ (m[i - 2] >>> 10); m[i] = (m[i - 16] + s0 + m[i - 7] + s1) >>> 0; }
    let [a, b, c, d, e, f, g, hh] = h;
    for (let i = 0; i < 64; i++) { const S1 = rr(e, 6) ^ rr(e, 11) ^ rr(e, 25), ch = (e & f) ^ (~e & g), t1 = (hh + S1 + ch + K[i] + m[i]) >>> 0; const S0 = rr(a, 2) ^ rr(a, 13) ^ rr(a, 22), maj = (a & b) ^ (a & c) ^ (b & c), t2 = (S0 + maj) >>> 0; hh = g; g = f; f = e; e = (d + t1) >>> 0; d = c; c = b; b = a; a = (t1 + t2) >>> 0; }
    h = [h[0] + a, h[1] + b, h[2] + c, h[3] + d, h[4] + e, h[5] + f, h[6] + g, h[7] + hh].map((x) => x >>> 0);
  }
  return h.map((x) => x.toString(16).padStart(8, '0')).join('');
}

export function normalizeKey(k) { return String(k || '').trim().replace(/\s+/g, ''); }

export async function checkKey(input) {
  const h = await sha256Hex(SALT + normalizeKey(input));
  // 길이 고정 비교 (상수 시간은 아니지만 단순 비교)
  let diff = 0; for (let i = 0; i < HASH.length; i++) diff |= (HASH.charCodeAt(i) ^ h.charCodeAt(i)) | 0;
  return diff === 0;
}
export function isLicensed() {
  try { return localStorage.getItem(STORE) === HASH; } catch (e) { return false; }
}
export function grantLicense() { try { localStorage.setItem(STORE, HASH); } catch (e) {} }
