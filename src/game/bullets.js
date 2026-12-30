import { TAU, clamp } from '../core/util.js';
import { BL } from '../render/sprites.js';

export const COL = { PINK: [1.0, 0.07, 0.42], BLUE: [0.08, 0.36, 1.0], VIOLET: [0.52, 0.12, 1.0], RED: [1.0, 0.10, 0.06] };
const SHAPE = { [BL.ORB]: [15, 15, 4], [BL.NEEDLE]: [27, 11, 3], [BL.BIG]: [34, 34, 10], [BL.DART]: [22, 17, 4], [BL.RING]: [22, 22, 6.5] };
const MAX = 2600;

/** Enemy bullets, structure-of-arrays with swap-remove. */
export class Bullets {
  constructor() {
    for (const k of ['x', 'y', 'ang', 'spd', 'to', 'acc', 'av', 'avt', 't', 'life', 'hold', 'to2', 'acc2']) this[k] = new Float32Array(MAX);
    this.type = new Uint8Array(MAX); this.gz = new Uint8Array(MAX); this.mode = new Uint8Array(MAX); this.bnc = new Uint8Array(MAX); this.col = new Array(MAX); this.n = 0;
  }
  add(x, y, ang, spd, type = 0, col = COL.PINK, { to = spd, acc = 0, av = 0, avt = 99, life = 14, hold = 0, to2 = 0, acc2 = 0, aim = false, down = false, bounce = 0 } = {}) {
    if (this.n >= MAX) return;
    const i = this.n++;
    this.x[i] = x; this.y[i] = y; this.ang[i] = ang; this.spd[i] = spd; this.to[i] = to; this.acc[i] = acc; this.av[i] = av; this.avt[i] = avt; this.t[i] = 0; this.type[i] = type; this.col[i] = col; this.gz[i] = 0;
    this.bnc[i] = bounce; this.life[i] = life; this.hold[i] = hold; this.to2[i] = to2; this.acc2[i] = acc2; this.mode[i] = aim ? 1 : down ? 2 : 0;
  }
  kill(i) {
    const j = --this.n; if (i === j) return;
    for (const k of ['x', 'y', 'ang', 'spd', 'to', 'acc', 'av', 'avt', 't', 'life', 'hold', 'to2', 'acc2', 'mode', 'type', 'gz', 'bnc', 'col']) this[k][i] = this[k][j];
  }
  update(dt, H, px = 0, py = 0, wells = null) {
    const X = 262, Y = H / 2 + 24;
    for (let i = this.n - 1; i >= 0; i--) {
      this.t[i] += dt;
      // Second stage: a hanging bullet wakes up, turns towards the player (or straight down) and goes.
      if (this.hold[i] && this.t[i] > this.hold[i]) { this.hold[i] = 0; this.to[i] = this.to2[i]; this.acc[i] = this.acc2[i]; if (this.mode[i]) this.ang[i] = this.mode[i] === 1 ? Math.atan2(py - this.y[i], px - this.x[i]) : -Math.PI / 2; }
      if (this.acc[i]) { const d = this.to[i] - this.spd[i]; this.spd[i] += clamp(d, -this.acc[i] * dt, this.acc[i] * dt); }
      if (this.av[i] && this.t[i] < this.avt[i]) this.ang[i] += this.av[i] * dt;
      // Gravity bends the heading but never the speed, so bullets stay readable.
      if (wells) for (const w of wells) { const dx = w.x - this.x[i], dy = w.y - this.y[i], d = Math.hypot(dx, dy) + 1; if (d < w.r) this.ang[i] += (Math.cos(this.ang[i]) * dy - Math.sin(this.ang[i]) * dx) / d * w.f * (1 - d / w.r) * dt; }
      if (this.bnc[i] && Math.abs(this.x[i]) > 234 && Math.cos(this.ang[i]) * this.x[i] > 0) { this.ang[i] = Math.PI - this.ang[i]; this.bnc[i]--; this.t[i] = Math.min(this.t[i], .04); }
      const x = this.x[i] += Math.cos(this.ang[i]) * this.spd[i] * dt, y = this.y[i] += Math.sin(this.ang[i]) * this.spd[i] * dt;
      if (x < -X || x > X || y < -Y || y > Y + 60 || this.t[i] > this.life[i]) this.kill(i);
    }
  }
  radius(i) { return SHAPE[this.type[i]][2]; }
  draw(b) {
    // Big bullets first so small ones are never hidden beneath them.
    for (let p = 0; p < 2; p++) for (let i = 0; i < this.n; i++) {
      const ty = this.type[i], big = ty === BL.BIG || ty === BL.RING; if (big === (p === 1)) continue;
      const s = SHAPE[ty], c = this.col[i], k = 1 + 1.1 * Math.max(0, 1 - this.t[i] * 9);
      b.push(this.x[i], this.y[i], 8, ty === BL.NEEDLE || ty === BL.DART ? this.ang[i] : 0, s[0] * k * 1.12, s[1] * k * 1.12, ty, i, c[0], c[1], c[2], 1);
    }
  }
}
