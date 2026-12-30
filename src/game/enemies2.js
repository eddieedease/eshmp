import { TAU, damp, rand, clamp } from '../core/util.js';
import { FX } from '../render/sprites.js';
import { ENEMIES, mount } from './enemies.js';

/** Height of the desert floor under a point of the play field. */
export const ground = (y) => -430 - y * .447;
const SAND = [.62, .42, .24];
export const dust = (g, x, y, z, n, size, v = 60) => { for (let i = g.fx.n(n); i--;) { const a = rand(TAU), s = rand(.3, 1) * v; g.fx.spawn(2, x + Math.cos(a) * size * .2, y + Math.sin(a) * size * .2, z, Math.cos(a) * s, Math.sin(a) * s, rand(20, 120), size * .3, size * rand(.8, 1.3), rand(.5, 1.1), ...SAND, 2, rand(-1, 1)); } };
/** Sand thrown up through the play field. */
export const erupt = (g, x, y, k = 1) => { dust(g, x, y, -40, 9 * k, 46 * k, 90); g.fx.sparks(x, y, 14 * k, 260, 2, .5, [1.3, .8, .35]); g.audio.play('erupt', x / 240); g.rc.addShake(.12 * k); };

const draw = (name) => (e, m, s, t, heat) => m.push(name, e.x, e.y, e.z || 0, e.rot, e.roll, e.s ?? 1, e.flash, e.boost, heat);
const track = (e, g, dt, r) => { const w = g.aim(e.x, e.y) + Math.PI / 2, d = ((w - (e.ta ?? 0) + Math.PI * 3) % TAU) - Math.PI; e.ta = (e.ta ?? 0) + d * Math.min(1, r * dt); };

Object.assign(ENEMIES, {
  scarab: { r: 13, hp: 6, score: 300, shards: 1, size: 15, gauge: .0045, locks: 1, revenge: 1, draw: draw('scarab') },
  locust: { r: 14, hp: 14, score: 700, shards: 2, size: 18, gauge: .007, locks: 2, revenge: 1, draw: (e, m, s, t, heat) => m.push('locust', e.x, e.y, e.z || 0, e.rot, e.roll + Math.sin(t * 55 + e.seed) * .3, 1, e.flash, e.boost, heat) },
  ray: { r: 21, hp: 80, score: 2000, shards: 4, size: 26, gauge: .014, locks: 3, draw: (e, m, s, t, heat) => m.push('ray', e.x, e.y, e.z || 0, e.rot, e.roll + Math.sin(t * 5 + e.seed) * .22, 1, e.flash, e.boost, heat) },
  scorpion: { r: 30, hp: 520, score: 14000, shards: 12, size: 42, gauge: .045, locks: 6, tick: (e, dt, g) => track(e, g, dt, 3),
    draw: (e, m, s, t, heat) => { m.push('scorpion', e.x, e.y, e.z || 0, (e.rot || 0) + Math.sin(t * 7 + e.seed) * .04, 0, 1, e.flash, e.boost, heat); const p = mount(e, 0, 14, 38); m.push('sting', p[0], p[1], p[2], (e.ta || 0) + (e.whip || 0), 0, 1.15, e.flash, e.boost, heat); } },
  antlion: { r: 23, hp: 190, score: 5000, shards: 7, size: 32, gauge: .022, locks: 4, tick: (e, dt) => { e.rot += dt * 2; e.noRoll = true; }, draw: draw('antlion') },
  obelisk: { r: 27, hp: 620, score: 16000, shards: 14, size: 44, gauge: .05, locks: 7, tick: (e, dt) => { e.rot = e.spin || 0; e.noRoll = true; }, draw: draw('obelisk') },
  harvester: { r: 58, hp: 3000, score: 90000, shards: 45, size: 84, gauge: .15, locks: 16, init: (e) => { e.hits = [[-46, -40, 22], [0, -44, 26], [46, -40, 22], [0, 10, 46], [36, 26, 26], [-36, 26, 26]]; e.noRoll = true; },
    draw: (e, m, s, t, heat) => { m.push('harvester', e.x + Math.sin(t * 40) * .5, e.y, e.z || 0, 0, 0, 1, e.flash, e.boost, heat); s.push(e.x, e.y + 22, 22, 0, 90, 90, FX.GLOW, 0, .05, .6, .8, .5); } },
  /** Ground eruption: a marked circle on the field, then a burst. Cannot be shot. */
  vent: { r: 1, hp: 1e9, score: 0, shards: 0, size: 1, gauge: 0, locks: 0, air: false, init: (e) => { e.armor = e.noRam = e.ghost = e.extra = true; },
    draw: (e, m, s) => { const k = clamp(e.t / e.warm, 0, 1), c = e.col || [1, .3, .1]; s.push(e.x, e.y, 3, e.t * 2, 74 * (1.7 - .7 * k), 74 * (1.7 - .7 * k), FX.RING, .5, ...c, .4 + k); s.push(e.x, e.y, 2, 0, 60 * k + 8, 60 * k + 8, FX.GLOW, 0, ...c, .8); } },

  whead: { r: 27, hp: 8200, score: 450000, shards: 60, size: 90, gauge: .3, locks: 14, big: true, air: false, draw: (e, m, s, t, heat) => m.push('whead', e.x, e.y, e.z, e.rot, 0, 1.12, e.flash, e.boost, heat, 1, e.pitch) },
  wseg: { r: 21, hp: 1e9, score: 2000, shards: 4, size: 36, gauge: .004, locks: 4, big: true, air: false, draw: (e, m, s, t, heat) => m.push('wseg', e.x, e.y, e.z, e.rot, 0, e.s, e.flash, e.boost, e.link ? e.link.heat : 0, 1, e.pitch) },

  siphon: { r: 32, hp: 2100, score: 250000, shards: 40, size: 62, gauge: .15, locks: 12, big: true, draw: (e, m, s, t, heat) => m.push('siphon', e.x, e.y, e.z || 0, e.rot, 0, e.s ?? 1, e.flash, e.boost, heat) },
  behemoth: { r: 72, hp: 7000, score: 5000000, shards: 60, size: 160, gauge: .2, locks: 60, big: true, init: (e) => { e.hits = [[0, -96, 26], [0, -48, 48], [0, 14, 66], [0, 70, 44], [52, 6, 36], [-52, 6, 36]]; e.noRoll = true; e.glow = .6; },
    draw: (e, m, s, t, heat) => {
      const k = e.s ?? 1; for (let i = 0; i < 6; i++) { const q = i % 2 ? 1 : -1, j = i >> 1, w = Math.sin(t * 1.6 + j * 2.1 + (q > 0 ? 1.5 : 0)), p = mount(e, q * (54 - Math.abs(j - 1) * 8), -36 + j * 46, -8, 0, k); m.push('leg', ...p, -q * (1.95 - j * .5) + w * .1, 0, k * 1.1, e.flash * .4, e.boost, heat, 1, -.12 + w * .06); }
      m.push('behemoth', e.x, e.y, e.z || 0, 0, Math.sin(t * .7) * .04, k, e.flash * .8, e.boost, heat); const p = mount(e, 0, 14, 40, 0, k), pu = 1 + .03 * Math.sin(t * 5);
      m.push('belly', p[0], p[1], p[2], Math.sin(t * .6) * .3, 0, k * pu, e.flash * .6, e.boost * .5 + (e.glow || 0) * .7 + .2 * Math.sin(t * 3), 0, 1); s.push(p[0], p[1], p[2] + 26, 0, 190 * k, 190 * k, FX.GLOW, 0, .04, .55, .8, .3 + .4 * (e.glow || 0));
    } },
});

/** Tunnel under the sand, burst out, then carry on with `then` (whose clock starts at the surface). */
export const burrow = (wait, then) => (e, dt, g) => {
  if (e.up) return then?.(e, dt, g);
  if (!e.dug) { e.dug = true; e.armor = e.noRam = e.ghost = true; }
  const G = ground(e.y) - 30; if (e.t < wait) { e.z = G; if (Math.random() < dt * 26) dust(g, e.x, e.y, G + 40, 1, 46, 30); return; }
  if (!e.burst) { e.burst = true; dust(g, e.x, e.y, G + 50, 7, 90, 120); }
  const k = Math.min(1, (e.t - wait) / .5); e.z = G * (1 - k) ** 2; if (k > .55) e.armor = e.ghost = false;
  if (k >= 1) { e.up = true; e.z = 0; e.t = 0; e.noRam = false; erupt(g, e.x, e.y, clamp(e.def.r / 24, .3, 1.4)); }
};
/** Fire script that waits until the burrower has surfaced. */
export const up = (f) => (e) => (function* () { yield () => e.up; yield* f(e); })();
