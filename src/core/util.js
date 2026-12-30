export const TAU = Math.PI * 2;
export const clamp = (v, a, b) => (v < a ? a : v > b ? b : v);
export const lerp = (a, b, t) => a + (b - a) * t;
export const smooth = (a, b, v) => { const t = clamp((v - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };
export const damp = (a, b, k, dt) => a + (b - a) * (1 - Math.exp(-k * dt));
export const rand = (a = 1, b) => (b === undefined ? Math.random() * a : a + Math.random() * (b - a));
export const pick = (a) => a[(Math.random() * a.length) | 0];
export const angDiff = (a, b) => { let d = (b - a) % TAU; if (d > Math.PI) d -= TAU; if (d < -Math.PI) d += TAU; return d; };
export const hex = (h) => [((h >> 16) & 255) / 255, ((h >> 8) & 255) / 255, (h & 255) / 255].map((c) => Math.pow(c, 2.2));

/** Seeded RNG so scenery and textures come out identical every run. */
export function rng(seed) {
  let s = seed >>> 0;
  return () => {
    s = (s + 0x6d2b79f5) >>> 0;
    let t = Math.imul(s ^ (s >>> 15), 1 | s);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/**
 * Generator-based coroutine. `yield seconds` waits, `yield () => bool` waits
 * for a condition. Level scripts, enemy fire and boss phases all run on these.
 */
export class Co {
  constructor(gen) { this.gen = gen; this.wait = 0; this.cond = null; this.done = false; }
  step(dt) {
    if (this.done) return;
    if (this.cond) { if (!this.cond()) return; this.cond = null; this.wait = 0; } else this.wait -= dt;
    let guard = 0;
    while (this.wait <= 0 && guard++ < 60) {
      const r = this.gen.next();
      if (r.done) { this.done = true; return; }
      if (typeof r.value === 'function') { this.cond = r.value; return; }
      this.wait += r.value || 0.0001;
    }
  }
}
