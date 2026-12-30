import { TAU, damp, rand, clamp, angDiff } from '../core/util.js';
import { FX } from '../render/sprites.js';
import { ENEMIES, mount } from './enemies.js';

/** Level 3. Flyers warp in out of nothing; machinery is bolted to the Ark and rides along with its deck. */
const draw = (name) => (e, m, s, t, heat) => { if (!(e.wk > 0)) m.push(name, e.x, e.y, e.z || 0, e.rot, e.roll, (e.s ?? 1) * (e.wk === undefined ? 1 : 1 + e.wk), e.flash, e.boost, heat); };
const spin = (v) => (e, dt) => { e.rot += dt * v; e.noRoll = true; };
/** Draw a deck part where it really sits (its hit position is the projection of that point). */
const D = (e) => ({ x: e.wx, y: e.wy, z: e.z, rot: 0 });
const at = (e, m, name, rot, heat, ox = 0, oy = 0, oz = 0) => { const p = mount(D(e), ox, oy, oz); m.push(name, p[0], p[1], p[2], rot, 0, 1, e.flash, e.boost, heat); };
const track = (e, g, dt, r) => { if (e.held) return; e.ta = (e.ta ?? 0) + angDiff(e.ta ?? 0, g.aim(e.x, e.y) + Math.PI / 2) * Math.min(1, r * dt); };
const deck = { big: false, air: false };

Object.assign(ENEMIES, {
  swift: { r: 13, hp: 6, score: 400, shards: 1, size: 15, gauge: .0045, locks: 1, revenge: 1, draw: draw('swift') },
  prism: { r: 18, hp: 80, score: 2200, shards: 4, size: 25, gauge: .014, locks: 3, tick: spin(1.6), draw: draw('prism') },
  wheel: { r: 20, hp: 130, score: 3000, shards: 5, size: 27, gauge: .017, locks: 4, tick: spin(-2.4), draw: draw('wheel') },
  seraph: { r: 32, hp: 760, score: 20000, shards: 16, size: 46, gauge: .055, locks: 8, draw: draw('seraph') },
  lens: { r: 26, hp: 640, score: 20000, shards: 16, size: 44, gauge: .05, locks: 7, tick: spin(.9), draw: (e, m, s, t, heat) => { m.push('lens', e.x, e.y, e.z || 0, e.rot, 0, e.s ?? 1, e.flash, e.boost, heat); well(s, e.x, e.y, t, e.s ?? 1); } },
  berg: { r: 34, hp: 150, score: 1500, shards: 3, size: 36, gauge: .008, locks: 3, init: (e) => { e.s ??= 1; e.hitR = 34 * e.s; e.hp = e.max = e.hp * e.s ** 1.6; e.noRoll = true; }, draw: (e, m, s, t, heat) => m.push('berg', e.x, e.y, 0, e.rot, e.t * e.sv, e.s, e.flash * .6, 0, 0, 1, e.t * e.sv * .7) },
  seeker: { r: 10, hp: 9, score: 500, shards: 1, size: 14, gauge: .004, locks: 1, draw: (e, m, s, t, heat) => { m.push('seeker', e.x, e.y, e.z || 0, e.rot, e.t * 5, 1.1, e.flash, 0, heat); const a = e.rot - Math.PI / 2; s.push(e.x - Math.cos(a) * 22, e.y - Math.sin(a) * 22, 1, a + Math.PI, 24, 9, FX.FLAME, e.seed, 1.3, .4, .1); } },

  gun: { ...deck, r: 20, hp: 150, score: 4000, shards: 6, size: 30, gauge: .018, locks: 4, tick: (e, dt, g) => track(e, g, dt, 4), draw: (e, m, s, t, heat) => { at(e, m, 'post', 0, heat); at(e, m, 'turret', e.ta || 0, heat, 0, 0, 14); } },
  tank: { ...deck, r: 34, hp: 260, score: 9000, shards: 14, size: 52, gauge: .025, locks: 5, draw: (e, m, s, t, heat) => { at(e, m, 'tank', 0, heat); s.push(e.wx, e.wy + 8, e.z + 40, 0, 120, 120, FX.GLOW, 0, .03, .3, .5, .4); } },
  silo: { ...deck, r: 26, hp: 300, score: 9000, shards: 9, size: 40, gauge: .028, locks: 5, draw: (e, m, s, t, heat) => at(e, m, 'silo', 0, heat) },
  dish: { ...deck, r: 26, hp: 380, score: 12000, shards: 10, size: 42, gauge: .032, locks: 5, tick: (e, dt) => { e.sw = (e.sw || 0) + dt * (e.sv ?? .5); }, draw: (e, m, s, t, heat) => { at(e, m, 'dishbase', 0, heat); at(e, m, 'dish', e.sw || 0, heat, 0, 0, 20); } },
  gate: { ...deck, r: 48, hp: 1100, score: 40000, shards: 26, size: 72, gauge: .08, locks: 9, draw: (e, m, s, t, heat) => at(e, m, 'gate', 0, heat) },
  cannon: { ...deck, r: 44, hp: 2100, score: 90000, shards: 40, size: 80, gauge: .13, locks: 14, tick: (e, dt, g) => track(e, g, dt, 1.6), draw: (e, m, s, t, heat) => at(e, m, 'cannon', e.ta || 0, heat) },
  gen: { ...deck, r: 25, hp: 520, score: 20000, shards: 14, size: 44, gauge: .04, locks: 6, draw: (e, m, s, t, heat) => { at(e, m, 'gen', 0, heat); const b = e.to; if (b?.alive) { const dx = b.wx - e.wx, dy = b.wy - e.wy, l = Math.hypot(dx, dy); s.push(e.wx + dx / 2, e.wy + dy / 2 + 12, (e.z + b.z) / 2 + 40, Math.atan2(dy, dx), l, 9 + 3 * Math.sin(t * 40), FX.TELL, 0, 1.2, .6, .15, .9); } } },
  bridge: { ...deck, r: 62, hp: 3600, score: 300000, shards: 60, size: 120, gauge: .2, locks: 20, draw: (e, m, s, t, heat) => { at(e, m, 'bridge', 0, heat); if (e.armor) s.push(e.wx, e.wy + 18, e.z + 70, t * .3, 232, 232, FX.SHIELD, 0, 1, .55, .15, .7 + e.flash * 3); } },
  thruster: { ...deck, r: 44, hp: 1500, score: 150000, shards: 36, size: 84, gauge: .12, locks: 12, big: true, draw: (e, m, s, t, heat) => { at(e, m, 'thruster', 0, heat); const p = mount(D(e), 0, -78, 0), k = e.burn ?? 1; s.push(p[0], p[1] - 60 * k, p[2], -Math.PI / 2, 150 * k, 74, FX.FLAME, e.seed, .5, .75, 1.6); s.push(p[0], p[1], p[2] + 4, 0, 130, 130, FX.GLOW, 0, .4, .6, 1.3, .6 * k); } },
  /** What is left where something used to be. */
  stump: { ...deck, r: 20, hp: 1e9, score: 0, shards: 0, size: 1, gauge: 0, locks: 0, init: (e) => { e.armor = e.noRam = e.ghost = e.extra = true; }, tick: (e, dt, g) => { if (Math.random() < dt * (e.t < 4 ? 9 : 3)) g.fx.spawn(Math.random() < .45 ? 1 : 2, e.wx + rand(-9, 9), e.wy + rand(-6, 9), e.z + 14, rand(-14, 14), rand(8, 46), 40, 7, rand(16, 30) * (e.s || 1), rand(.5, 1.2), ...(Math.random() < .5 ? [.8, .6, .5] : [.05, .05, .06]), 1.5, rand(-1, 1)); }, draw: (e, m) => { const p = D(e); m.push('stump', p.x, p.y, p.z, e.seed, 0, e.s || 1); } },

  ziz: { r: 70, hp: 7000, score: 8000000, shards: 60, size: 160, gauge: .2, locks: 60, big: true, init: (e) => { e.hits = [[0, -84, 24], [0, -36, 34], [0, 10, 44], [0, 60, 30], [58, -8, 30], [-58, -8, 30], [112, -8, 26], [-112, -8, 26]]; e.noRoll = true; e.open = .2; e.s ??= 1; },
    draw: (e, m, s, t, heat) => {
      const k = e.s; if (k < .03) return; const o = e.open, f = e.flash * .5, beat = Math.sin(t * 1.5) * .05 + (e.beat || 0);
      for (const f2 of feathers(e, t)) { const p = mount(e, f2[0], f2[1], f2[3], 0, k); m.push('feather', ...p, f2[2], 0, k * f2[4], f * .5 + (f2[5] ? .5 : 0), e.boost * .4, heat * .5, 1, .05); }
      m.push('ziz', e.x, e.y, e.z || 0, 0, beat, k, e.flash * .55, e.boost * .5, heat * .6); const p = mount(e, 0, 0, 38, 0, k); m.push('star', ...p, t * .8, t * .5, k * (1 + .05 * Math.sin(t * 6) + .2 * e.boost), e.flash, e.boost * .5, 0, 1, t * .4); s.push(p[0], p[1], p[2] + 24, 0, 190 * k, 190 * k, FX.GLOW, 0, 1, .5, .14, .22 + e.boost * .15); } },
});

/** Every feather as [x, y, angle, z, scale, lit]: nine per wing and seven in the tail. `open` runs from folded (0) to a full disc (1). */
export function feathers(e, t) {
  const o = e.open, out = [];
  for (const q of [-1, 1]) for (let i = 8; i >= 0; i--) { const u = i / 8, w = Math.sin(t * 1.5 + i * .4) * .05 + (e.beat || 0) * (.6 + u); out.push([q * (34 + u * 112), 6 - u * 14, -q * (.12 + o * (.35 + u * 1.75) + w), -4 - u * 5, .82 + .5 * Math.sin((u * .8 + .15) * Math.PI), e.lit === i]); }
  for (let i = -3; i <= 3; i++) out.push([i * 7, 74, -i * (.09 + o * .16), -8 - Math.abs(i), 1.02 - Math.abs(i) * .07, false]); return out;
}
export const tip = (e, f) => { const l = 104 * f[4] * e.s; return [e.x + f[0] * e.s - Math.sin(f[2]) * l, e.y + (f[1] * e.s + Math.cos(f[2]) * l) * .913]; };

/** Accretion disc around a gravity well. */
export const well = (s, x, y, t, k = 1) => { for (let i = 0; i < 3; i++) { const u = (t * .5 + i / 3) % 1; s.push(x, y, 2, 0, (250 - 190 * u) * k, (250 - 190 * u) * k, FX.RING, .86, 1, .5, .16, .30 * Math.sin(u * Math.PI)); } s.push(x, y, 1, t * 2, 130 * k, 130 * k, FX.GLOW, 0, .9, .35, .08, .5); for (let i = 0; i < 2; i++) s.push(x, y, 12, 0, 48 * k, 48 * k, FX.SHADOW, 0, 0, 0, 0, 1); };

/** Blink into existence at (x, y): a collapsing ring, a flash, then `then` takes over with a fresh clock. */
export const warp = (wait, then) => (e, dt, g) => {
  if (e.in) { e.wk = damp(e.wk, 0, 12, dt); if (e.wk > -.02) e.wk = 0; return then?.(e, dt, g); }
  if (e.wk === undefined) { e.wk = 1; e.armor = e.noRam = e.ghost = true; }
  if (Math.random() < dt * 30) { const a = rand(TAU), R = e.def.r * 3; g.fx.spawn(5, e.x + Math.cos(a) * R, e.y + Math.sin(a) * R, 2, -Math.cos(a) * R * 3, -Math.sin(a) * R * 3, 0, 4, 1, .3, 1.2, .7, .25, .01); }
  if (e.t >= wait) { e.in = true; e.t = 0; e.wk = -.85; e.armor = e.noRam = e.ghost = false; e.flash = .9; g.fx.spawn(3, e.x, e.y, 3, 0, 0, 0, e.def.r * .5, e.def.r * 3, .3, 1.2, .8, .35); g.fx.spawn(4, e.x, e.y, 4, 0, 0, 0, e.def.r * 2, e.def.r * 3, .16, 1.2, 1, .7); g.audio.play('warp', e.x / 240); }
};
export const warped = (f) => (e) => (function* () { yield () => e.in; yield* f(e); })();

/** Ride along on the Ark's deck at (X across, S along from the stern). */
export const bolt = (X, S, h = 0, k0 = 1) => (e, dt, g) => { if (!g.stage.ark) { e.alive = false; return; } const p = g.stage.deck(X, S, h + (e.lift || 0)); e.x = p.px; e.y = p.py; e.wx = p.x; e.wy = p.y; e.z = p.z; e.k = p.k; e.hitR = e.def.r * p.k * 1.08 * k0; e.noRoll = true; e.noRam = true; if (e.y < -g.H / 2 - 130) e.alive = false; };
/** Splash of stolen water, freezing as it goes. */
export const splash = (g, x, y, n) => { for (let i = g.fx.n(n); i--;) { const a = rand(TAU), v = rand(60, 520); g.fx.spawn(5, x, y, 4, Math.cos(a) * v, Math.sin(a) * v, 0, rand(5, 15), 2, rand(.6, 1.7), .2, .8, 1.3, 1.6, 0, 20); } };
export const home = (rate = 1.5, max = 215) => (e, dt, g) => { const w = g.aim(e.x, e.y); e.da ??= -Math.PI / 2; if (e.t > .35 && e.t < 4.2) e.da += clamp(angDiff(e.da, w), -rate * dt, rate * dt); e.v = Math.min(max, (e.v || 60) + 130 * dt); e.x += Math.cos(e.da) * e.v * dt; e.y += Math.sin(e.da) * e.v * dt; e.rot = e.da + Math.PI / 2; };
