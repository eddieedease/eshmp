import { TAU, damp, rand, clamp } from '../core/util.js';
import { FX } from '../render/sprites.js';
import { TILT } from '../render/models.js';

const cT = Math.cos(TILT), sT = Math.sin(TILT);
/** World position of a point mounted on a tilted, rotated model. */
export function mount(e, ox, oy, oz = 0, rot = e.rot || 0, k = 1) {
  const c = Math.cos(rot), s = Math.sin(rot), X = (ox * c - oy * s) * k, Y = (ox * s + oy * c) * k; oz *= k;
  return [e.x + X, e.y + Y * cT - oz * sT, (e.z || 0) + Y * sT + oz * cT];
}
const flame = (s, p, l, w, seed, c = [1.2, .45, .12]) => s.push(p[0], p[1] + l * .35, p[2] + 1, Math.PI / 2, l, w, FX.FLAME, seed, ...c);
const body = (name, o = {}) => (e, m, s, t, heat) => { m.push(name, e.x, e.y, 0, e.rot, e.roll * (o.roll ?? 1), 1, e.flash, e.boost, heat); if (o.fl) for (const q of o.fl) { const p = mount(e, ...q); flame(s, p, o.len || 16, o.w || 7, e.seed); } };
const track = (e, g, dt, rate = 4) => { const w = g.aim(e.x, e.y) + Math.PI / 2, d = ((w - (e.ta ?? 0) + Math.PI * 3) % TAU) - Math.PI; e.ta = (e.ta ?? 0) + d * Math.min(1, rate * dt); };

export const ENEMIES = {
  drone: { r: 13, hp: 5, score: 300, shards: 1, size: 15, gauge: .0045, locks: 1, revenge: 1, draw: body('drone', { fl: [[0, 12, 0]] }) },
  wasp: { r: 15, hp: 20, score: 800, shards: 2, size: 19, gauge: .008, locks: 2, revenge: 1, draw: body('wasp', { fl: [[5, 11, 0], [-5, 11, 0]], len: 18, w: 6 }) },
  disc: { r: 18, hp: 60, score: 1500, shards: 3, size: 23, gauge: .011, locks: 3, tick: (e, dt) => { e.rot += dt * 3.2; e.noRoll = true; }, draw: body('disc') },
  skiff: { r: 19, hp: 75, score: 2000, shards: 4, size: 25, gauge: .014, locks: 3, tick: (e, dt, g) => track(e, g, dt),
    draw: (e, m, s, t, heat) => { m.push('skiff', e.x, e.y, -8, e.rot, e.roll * .4, 1, e.flash, 0, heat); const p = mount(e, 0, -2, 3); m.push('turret', p[0], p[1], p[2] - 8, e.ta || 0, 0, 1, e.flash, e.boost, heat); } },
  mine: { r: 12, hp: 14, score: 500, shards: 1, size: 18, gauge: .005, locks: 1, tick: (e, dt) => { e.rot += dt * 1.5; e.noRoll = true; }, draw: body('mine') },
  gunship: { r: 38, hp: 850, score: 20000, shards: 16, size: 46, gauge: .06, locks: 8, tick: (e, dt, g) => track(e, g, dt, 3),
    draw: (e, m, s, t, heat) => { m.push('gunship', e.x, e.y, 0, e.rot, e.roll * .5, 1, e.flash, e.boost, heat); const p = mount(e, 0, 14, 10); m.push('turret', p[0], p[1], p[2], e.ta || 0, 0, 1.05, e.flash, e.boost, heat); flame(s, mount(e, 13, 38, 0), 30, 12, 1); flame(s, mount(e, -13, 38, 0), 30, 12, 2); } },
  heavy: { r: 62, hp: 3200, score: 90000, shards: 45, size: 82, gauge: .15, locks: 16, tick: (e, dt, g) => { track(e, g, dt, 3); if (!e.hits) e.hits = [[0, -14, 44], [0, 26, 40], [48, 0, 32], [-48, 0, 32]]; },
    draw: (e, m, s, t, heat) => { m.push('heavy', e.x, e.y, 0, e.rot, e.roll * .4, 1, e.flash, e.boost, heat); for (const q of [-1, 1]) { const p = mount(e, q * 56, -6, 8); m.push('turret', p[0], p[1], p[2], e.ta || 0, 0, 1.25, e.flash, e.boost, heat); flame(s, mount(e, q * 38, 44, 4), 44, 17, q); } } },

  carrier: { r: 80, hp: 10500, score: 400000, shards: 60, size: 130, gauge: .3, locks: 34, big: true,
    init: (e) => { e.hits = [[0, -40, 34], [0, 10, 44], [0, 56, 34], [62, 0, 38], [-62, 0, 38], [110, 6, 26], [-110, 6, 26]]; }, tick: (e, dt, g) => track(e, g, dt, 3),
    draw: (e, m, s, t, heat) => { const k = e.s ?? 1; m.push('carrier', e.x, e.y, e.z || 0, e.rot, e.roll * .35, k, e.flash, e.boost, heat); for (const q of [-1, 1]) { let p = mount(e, q * 92, -6, 14, e.rot, k); m.push('turret', ...p, e.ta || 0, 0, 1.7 * k, e.flash, e.boost, heat); p = mount(e, q * 52, -22, 17, e.rot, k); m.push('turret', ...p, e.ta || 0, 0, 1.4 * k, e.flash, e.boost, heat); flame(s, mount(e, q * 44, 92, 0, e.rot, k), 54 * k, 24 * k, q); flame(s, mount(e, q * 66, 84, 0, e.rot, k), 54 * k, 24 * k, q + 3); } } },

  arm: { r: 34, hp: 2300, score: 250000, shards: 40, size: 66, gauge: .15, locks: 14, big: true,
    draw: (e, m, s, t, heat) => m.push('arm', e.x, e.y, e.z || 0, e.rot, 0, e.s ?? 1, e.flash, e.boost, heat) },

  boss: { r: 70, hp: 6500, score: 3000000, shards: 60, size: 150, gauge: .2, locks: 60, big: true,
    init: (e) => { e.hits = [[0, -78, 24], [0, -30, 46], [0, 30, 46], [0, 82, 28], [76, -10, 34], [-76, -10, 34]]; e.halo = 0; e.haloV = .25; e.noRoll = true; },
    tick: (e, dt) => { e.haloK = damp(e.haloK ?? .25, e.haloV, 2, dt); e.halo += e.haloK * dt; },
    draw: (e, m, s, t, heat) => {
      const k = e.s ?? 1; m.push('halo', e.x, e.y + 22 * k, (e.z || 0) - 46, e.halo, 0, k * (e.haloS ?? 1), e.flash * .3, e.boost, heat);
      m.push('boss', e.x, e.y, e.z || 0, 0, Math.sin(t * .8) * .05, k, e.flash * .8, e.boost, heat);
      const p = mount(e, 0, -8, 40 + 8 * (e.open || 0), 0, k), pu = 1 + .06 * Math.sin(t * 7); m.push('core', p[0], p[1], p[2], t * .9, t * .7, k * pu * (1 + .25 * (e.open || 0)), e.flash, e.boost + (e.open || 0) * .7, 0, 1, t * .5);
      s.push(p[0], p[1], p[2] + 20, 0, 150 * k, 150 * k, FX.GLOW, 0, 1, .16, .06, .35 + .3 * (e.open || 0) + e.boost * .5);
      for (const [x, y] of [[62, 80], [-62, 80], [84, 62], [-84, 62], [22, 134], [-22, 134]]) flame(s, mount(e, x, y, 0, 0, k), 60 * k, 24 * k, x);
    } },
};

/* ---- Movement ---- */
const cr = (a, b, c, d, t) => 0.5 * (2 * b + (c - a) * t + (2 * a - 5 * b + 4 * c - d) * t * t + (3 * b - a - 3 * c + d) * t * t * t);
/** Spline flight. Points: x in -1..1 across the field, y 0 (top) .. 1 (bottom). */
export const path = (pts, dur, ox = 0, oy = 0) => (e, dt, g) => {
  const u = (e.t / dur) * (pts.length - 1), i = Math.min(pts.length - 2, Math.floor(u)), f = Math.min(u - i, 1.6), P = (j) => pts[clamp(j, 0, pts.length - 1)];
  const nx = cr(P(i - 1)[0], P(i)[0], P(i + 1)[0], P(i + 2)[0], f) * 240 + ox, ny = g.H / 2 - cr(P(i - 1)[1], P(i)[1], P(i + 1)[1], P(i + 2)[1], f) * g.H + oy;
  if (u >= pts.length - 1) { e.x += (e.lvx || 0) * dt; e.y += (e.lvy || -200) * dt; return; }
  const dx = nx - e.x, dy = ny - e.y; e.x = nx; e.y = ny; if (e.t > dt * 1.5) { e.lvx = dx / dt; e.lvy = dy / dt; if (!e.def.tick) { const w = Math.atan2(dy, dx) + Math.PI / 2, d = ((w - e.rot + Math.PI * 3) % TAU) - Math.PI; e.rot += d * Math.min(1, 14 * dt); } }
};
/** Fly in, hold with a gentle bob, then leave. */
export const hold = (hx, hy, stay = 7, out = [0, 1]) => (e, dt, g) => {
  const X = hx * 240, Y = g.H / 2 - hy * g.H;
  if (e.t < stay) { e.x = damp(e.x, X + Math.sin(e.t * .9 + e.seed) * 14, 2.2, dt); e.y = damp(e.y, Y + Math.sin(e.t * 1.3 + e.seed) * 7, 2.2, dt); } else { const v = Math.min(260, (e.t - stay) * 130); e.x += out[0] * v * dt; e.y += out[1] * v * dt; }
};
export const drift = (vy = -70, vx = 0) => (e, dt) => { e.y += vy * dt; e.x += vx * dt; };
/** Kamikaze: pause, then dive at where the player was. */
export const dive = (hy, wait, spd = 430) => (e, dt, g) => {
  const Y = g.H / 2 - hy * g.H; if (e.t < wait) { e.y = damp(e.y, Y, 4, dt); const w = g.aim(e.x, e.y) + Math.PI / 2; e.rot = damp(e.rot, ((w + Math.PI) % TAU) - Math.PI, 6, dt); e.da = e.rot - Math.PI / 2; e.dv = 0; } else { e.dv = Math.min(spd, e.dv + 900 * dt); e.x += Math.cos(e.da) * e.dv * dt; e.y += Math.sin(e.da) * e.dv * dt; }
};
