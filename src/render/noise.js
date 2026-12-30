import * as THREE from 'three';
import { rng, TAU } from '../core/util.js';

let _n, _w;
/** Tileable fbm value noise in .r (128px). */
export function noiseTex() {
  if (_n) return _n;
  const N = 128, out = new Uint8Array(N * N * 4), r = rng(7), oct = [];
  for (let o = 0; o < 5; o++) { const c = 4 << o; oct.push({ c, v: Float32Array.from({ length: c * c }, r), a: 0.5 / (1 << o) }); }
  const s = (t) => t * t * (3 - 2 * t);
  for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) {
    let v = 0;
    for (const { c, v: g, a } of oct) {
      const fx = (x / N) * c, fy = (y / N) * c, ix = fx | 0, iy = fy | 0, tx = s(fx - ix), ty = s(fy - iy), jx = (ix + 1) % c, jy = (iy + 1) % c;
      v += a * ((g[iy * c + ix] * (1 - tx) + g[iy * c + jx] * tx) * (1 - ty) + (g[jy * c + ix] * (1 - tx) + g[jy * c + jx] * tx) * ty);
    }
    const i = (y * N + x) * 4; out[i] = out[i + 1] = out[i + 2] = Math.max(0, Math.min(255, ((v - 0.484) * 1.7 + 0.5) * 255)); out[i + 3] = 255;
  }
  _n = new THREE.DataTexture(out, N, N); _n.wrapS = _n.wrapT = THREE.RepeatWrapping; _n.minFilter = THREE.LinearMipmapLinearFilter; _n.magFilter = THREE.LinearFilter; _n.generateMipmaps = true; _n.needsUpdate = true;
  return _n;
}
/** Tileable ocean normals: xy slope in rg, height in b. */
export function waveTex() {
  if (_w) return _w;
  const N = 256, r = rng(21), W = [];
  for (let i = 0; i < 34; i++) { const k = 2 + Math.floor(r() ** 1.6 * 22), a = r() * TAU; const kx = Math.round(Math.cos(a) * k), ky = Math.round(Math.sin(a) * k), l = Math.hypot(kx, ky) || 1; W.push([kx, ky, r() * TAU, 1 / l ** 1.15]); }
  const H = new Float32Array(N * N); let mx = 0;
  for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) { let h = 0; for (const w of W) h += w[3] * Math.sin(((w[0] * x + w[1] * y) / N) * TAU + w[2]); H[y * N + x] = h; mx = Math.max(mx, Math.abs(h)); }
  const out = new Uint8Array(N * N * 4), q = (v) => Math.max(0, Math.min(255, (v * 0.5 + 0.5) * 255));
  for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) {
    const i = y * N + x, dx = H[y * N + ((x + 1) % N)] - H[y * N + ((x + N - 1) % N)], dy = H[((y + 1) % N) * N + x] - H[((y + N - 1) % N) * N + x];
    out[i * 4] = q(dx * 3.2 / mx); out[i * 4 + 1] = q(dy * 3.2 / mx); out[i * 4 + 2] = q(H[i] / mx); out[i * 4 + 3] = 255;
  }
  _w = new THREE.DataTexture(out, N, N); _w.wrapS = _w.wrapT = THREE.RepeatWrapping; _w.minFilter = THREE.LinearMipmapLinearFilter; _w.magFilter = THREE.LinearFilter; _w.generateMipmaps = true; _w.anisotropy = 4; _w.needsUpdate = true;
  return _w;
}
