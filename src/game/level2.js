import { TAU, rand, damp, clamp, lerp, angDiff } from '../core/util.js';
import { COL } from './bullets.js';
import { BL } from '../render/sprites.js';
import { path, hold, drift, mount } from './enemies.js';
import { burrow, up, ground, dust, erupt } from './enemies2.js';

const { PINK, BLUE, VIOLET, RED } = COL, { ORB, NEEDLE, BIG, DART, RING } = BL, DOWN = -Math.PI / 2;

/** A marked spot that erupts into a ring of bullets. */
const vent = (g, x, y, { warm = 1.1, n = 12, s = 125, type = ORB, col = PINK, o, a = rand(1) } = {}) => g.spawn('vent', x, y, { warm, move: (e) => { if (e.t < warm) { if (Math.random() < .3) dust(g, x, y, ground(y), 1, 40, 30); return; } e.alive = false; erupt(g, x, y, 1); g.ring(x, y, a, g.n(n), s, type, col, o); } });
/** Full-width row of bullets with one safe gap (centre and width in field units). */
const wall = (g, y, gap, w, s, type, col, step = 27) => { for (let x = -230; x <= 230; x += step) if (Math.abs(x - gap) > w / 2) g.shoot(x, y, DOWN, s, type, col); };

/* ---- Fire scripts. Where level 1 shoots straight, the desert bends, waits and lunges. ---- */
const F = (g) => {
  const can = (e) => g.canFire(e), tell = (e) => { e.boost = 1.5; };
  return {
    spit: (d = .7) => function* (e) { yield d + rand(.5); for (;;) { if (can(e)) { tell(e); g.fan(e.x, e.y, g.aim(e.x, e.y), g.n(1.5), .3, 70, ORB, PINK, { to: 210, acc: 150 }); g.audio.play('eshot'); } yield 1.5 + rand(.6); } },
    /** Leaves seeds hanging in the air; they drop on the player a moment later. */
    seeds: (gap = .34) => function* (e) { yield .5; for (;;) { if (can(e)) { g.shoot(e.x, e.y, e.rot + Math.PI / 2, 60, ORB, BLUE, { to: 4, acc: 90, hold: 1.25, to2: 165, acc2: 190, down: true }); g.audio.play('eshot'); } yield gap / Math.min(1.4, g.diff.dens); } },
    helix: () => function* (e) { yield .7; let k = 0; for (;;) { for (let i = 0; i < 6; i++) { if (can(e)) for (const q of [-1, 1]) g.shoot(e.x + q * 14, e.y - 8, DOWN + q * .75, 155, NEEDLE, VIOLET, { av: -q * 1.5, avt: 1 }); if (i % 2) g.audio.play('eshot'); yield .11; } k++; yield 1.2; } },
    /** Tail whip: a sweep whose later bullets are faster, so it lands as one crescent. */
    whip: () => function* (e) { yield .9; let s = 1; for (;;) { tell(e); const a0 = g.aim(e.x, e.y), n = g.n(9); for (let i = 0; i < n; i++) { const u = i / (n - 1 || 1); e.whip = s * (u - .5) * 1.5; if (can(e)) { g.shoot(e.x, e.y + 8, a0 + e.whip, 118 + u * 70, DART, PINK); g.shoot(e.x, e.y + 8, a0 + e.whip, 88 + u * 60, ORB, PINK); } if (i % 3 === 0) g.audio.play('eshot'); yield .045; } e.whip = 0; s = -s; yield 1.3; } },
    /** Ring that stops dead, then every bullet lunges at the player. */
    lunge: (n = 12) => function* (e) { yield .12; for (;;) { if (can(e)) { tell(e); g.ring(e.x, e.y, rand(1), g.n(n), 215, ORB, VIOLET, { to: 6, acc: 330, hold: 1.15, to2: 205, acc2: 260, aim: true }); g.audio.play('eshotL'); } yield 2.8; } },
    /** Sundial: four slow arms that bend as they travel. */
    dial: (dir = 1) => function* (e) { yield .5; e.spin = 0; for (let i = 0; ; i++) { e.spin += .062 * dir; if (can(e) && i % 40 < 32) { g.ring(e.x, e.y, e.spin + Math.PI / 2, 4, 145, i % 8 < 4 ? ORB : NEEDLE, i % 8 < 4 ? BLUE : PINK, { av: dir * .5, avt: 2 }); if (i % 4 === 0) g.audio.play('eshot'); } yield .105 / Math.min(1.3, Math.max(.8, g.diff.dens)); } },
    reap: () => function* (e) { yield 1; let k = rand(TAU); for (;;) {
      for (let i = 0; i < 9; i++) { k += .52; if (can(e)) { wall(g, e.y - 50, Math.sin(k) * 135, 104, 118, ORB, i % 2 ? BLUE : VIOLET, 460 / Math.round(clamp(g.n(14), 9, 20))); g.audio.play('eshot'); } yield .52; } yield .7;
      for (let i = 0; i < 4; i++) { if (can(e)) { tell(e); for (const q of [-1, 1]) g.fan(e.x + q * 50, e.y - 30, g.aim(e.x + q * 50, e.y - 30), g.n(3), .5, 170 + i * 16, NEEDLE, PINK); g.audio.play('eshotL'); } yield .2; } yield 1; } },
  };
};

export function* level2(g, toBoss = false) {
  const f = F(g), top = () => g.H / 2 + 40, Y = (v) => g.H / 2 - v * g.H;
  const at = (type, x, o) => g.spawn(type, x * 240, top() + (o.up || 0), o);
  const wave = (type, n, gap, pts, dur, o = {}) => g.run((function* () { for (let i = 0; i < n; i++) { const [px, py] = pts[0]; g.spawn(type, px * 240, Y(py), { move: path(pts, dur, o.spread ? Math.sin(i * 1.9) * o.spread : 0), fire: o.fire && i % (o.every || 1) === 0 ? o.fire : null, cap: o.cap && i === n - 1 }); yield gap; } })());
  const flip = (p) => p.map(([x, y]) => [-x, y]), both = (t, n, gap, p, d, o = {}) => { wave(t, n, gap, p, d, o); wave(t, n, gap, flip(p), d, { ...o, cap: false }); };
  const quiet = (s) => { const t0 = g.time; return () => !g.enemies.length || g.time - t0 > s; };
  /** A nest bursts out of the sand and scatters outward. */
  const nest = (x, y, n, o = {}) => { for (let i = 0; i < n; i++) { const a = (i / n) * TAU + (o.a || 0), r = .05 + (i % 3) * .03, X = x + Math.cos(a) * r * 1.6, V = y + Math.sin(a) * r, cx = X + Math.cos(a) * .42, cy = V + Math.sin(a) * .1; g.spawn('scarab', X * 240, Y(V), { move: burrow(.55 + i * .035, path([[X, V], [cx, cy], [cx * .6 + Math.sin(a) * .3, cy + .28], [clamp(cx * 1.6, -1, 1), 1.12]], 3.9)), fire: o.fire && i % (o.every || 3) === 0 ? up(o.fire) : null, cap: o.cap && i === 0 }); } };
  /** A line of burrowers surfacing one after another across the field. */
  const seam = (n, x0, y0, x1, y1, o = {}) => { for (let i = 0; i < n; i++) { const u = i / (n - 1), x = lerp(x0, x1, u), y = lerp(y0, y1, u); g.spawn('scarab', x * 240, Y(y), { move: burrow(.4 + i * .06, path([[x, y], [x * .8, y + .1], [-x * .5, y + .35], [-x * 1.3, y + .55]], 3.4)), fire: o.fire && i % 3 === 0 ? up(o.fire) : null, cap: o.cap && i === n - 1 }); } };
  const lions = (ps, o = {}) => ps.forEach(([x, y], i) => g.spawn('antlion', x * 240, Y(y), { move: burrow(.7 + i * .25, (e, dt) => { if (e.t > 5.6) e.y -= (e.t - 5.6) * 120 * dt; }), fire: up(f.lunge(o.n)), cap: o.cap && i === 0 }));
  const dials = (ps, o = {}) => ps.forEach(([x, y], i) => g.spawn('obelisk', x * 240, Y(y), { move: burrow(.9 + i * .3, (e, dt) => { if (e.t > (o.stay || 9)) e.y -= 90 * dt; }), fire: up(f.dial(i % 2 ? -1 : 1)), cap: o.cap && i === 0 }));
  const rays = (n, gap, y, o = {}) => g.run((function* () { for (let i = 0; i < n; i++) { const s = i % 2 ? 1 : -1; g.spawn('ray', s * 290, Y(y), { move: path([[s * 1.2, y], [s * .5, y + .16], [-s * .3, y + .06], [-s * .7, y + .26], [-s * 1.35, y + .1]], 5.6), fire: f.helix(), cap: o.cap && i === n - 1 }); yield gap; } })());
  const stingers = (xs, o = {}) => xs.forEach((x, i) => at('scorpion', x, { up: i * 50, move: drift(-46), fire: f.whip(), cap: o.cap && i === 0 }));
  const cloud = (n, gap, o = {}) => g.run((function* () { for (let i = 0; i < n; i++) { const x = Math.sin(i * .55 + (o.a || 0)) * .8; at('locust', x, { move: path([[x, -.08], [x * .6 + .25, .2], [x * .6 - .25, .42], [x + .2, .7], [x, 1.15]], 3.5), fire: i % 4 === 0 ? f.seeds(.4) : null, cap: o.cap && i === n - 1 }); yield gap; } })());
  const S = [[-.8, -.08], [.5, .12], [-.5, .3], [.6, .48], [1.3, .62]], ARC = [[1.2, .32], [.6, .12], [-.1, .1], [-.7, .26], [-1.25, .5]];

  const acts = function* () {
  /* ---- ACT 1: the salt flats. Nothing in sight; then the ground moves. ---- */
  yield 2.6; nest(0, .22, 14, { cap: true }); yield 2.4; nest(-.5, .18, 12); nest(.5, .26, 12, { cap: true, fire: f.spit() }); yield 3;
  seam(16, -.85, .12, .85, .3, { cap: true }); yield 1.6; seam(16, .85, .12, -.85, .3, { fire: f.spit() }); yield 2.8;
  cloud(20, .11, { cap: true }); yield 2.8; lions([[0, .26]], { cap: true }); yield 1.8; both('scarab', 12, .13, ARC, 3.2, { fire: f.spit(1), every: 4 }); yield 2.6;
  stingers([-.45, .45], { cap: true }); yield 3.4; nest(0, .16, 16, { cap: true, fire: f.spit(), every: 4 }); yield quiet(6);
  g.stage.setAct(5); g.stage.targetSpeed = 200;

  /* ---- ACT 2: the ship graveyard ---- */
  rays(6, .5, .1, { cap: true }); yield 3.4; both('locust', 10, .15, S, 3.6, { fire: f.seeds(.45), every: 3, cap: true }); yield 3.4;
  dials([[0, .24]], { cap: true }); yield 3; seam(14, -.9, .1, -.1, .4); seam(14, .9, .1, .1, .4, { cap: true }); yield quiet(6.5);
  stingers([-.6, 0, .6], { cap: true }); yield 2.6; cloud(22, .1); yield 3.6; lions([[-.55, .2], [.55, .2]], { cap: true, n: 10 }); yield 3; both('scarab', 16, .1, ARC, 2.9, { cap: true }); yield quiet(6);
  dials([[-.5, .2], [.5, .2]], { cap: true, stay: 8 }); yield 3.6; nest(0, .3, 12, { cap: true }); yield 3; rays(4, .4, .08); yield quiet(8);

  /* ---- MIDBOSS ---- */
  yield .8; g.warn('AMMIT — THE BURROWER'); yield 1.8; yield* wyrm(g); yield 2;

  /* ---- ACT 3: the red wind. Gusts shove the ship and bend everything downwind. ---- */
  g.stage.setAct(6); g.stage.targetSpeed = 330; const gusts = g.run((function* () { yield 4; for (let s = 1; ; s = -s) { g.ui.banner(s > 0 ? 'WIND ▶' : '◀ WIND', 'ext'); g.audio.play('launch', 10); g.wind = s * 62; yield 4.2; g.wind = 0; yield 5; } })());
  cloud(34, .09, { cap: true }); yield 3.4; both('locust', 14, .12, S, 3.2, { fire: f.seeds(.5), every: 4 }); yield 2.8; stingers([-.5, .5], { cap: true }); yield 3; nest(-.4, .15, 14, { cap: true }); nest(.4, .28, 14); yield quiet(6);
  at('harvester', 0, { move: hold(0, .2, 20, [0, -1]), fire: f.reap(), cap: true }); yield 5; both('scarab', 12, .13, ARC, 3, { cap: true }); yield 5; rays(4, .6, .3); yield quiet(12);
  lions([[-.6, .16], [0, .28], [.6, .16]], { cap: true, n: 9 }); yield 3; cloud(26, .1, { a: 2, cap: true }); yield quiet(6);
  dials([[0, .18]], { cap: true, stay: 11 }); yield 2; at('harvester', 0, { up: 90, move: hold(0, .19, 16, [0, -1]), fire: f.reap(), cap: true }); yield 5; both('locust', 10, .16, S, 3.4, { cap: true }); yield quiet(13);
  gusts.done = true; g.wind = 0; nest(-.5, .2, 14); nest(.5, .2, 14, { cap: true }); nest(0, .36, 14); yield quiet(6);

  };
  if (!toBoss) yield* acts();

  /* ---- BOSS ---- */
  g.audio.music(null, 1.5); g.stage.setAct(7); g.stage.targetSpeed = 110; yield 3; g.warn('BEHEMOTH — DRINKER OF SEAS', true); yield 3.2; g.audio.music('boss2'); yield* behemoth(g); yield 1;
}

/* ================= MIDBOSS: a worm that swims through the desert ================= */
function* wyrm(g) {
  const N = 15, GAP = 29, top = g.H / 2, trail = []; let D = 0;
  const h = g.spawn('whead', -260, top + 60, { armor: true, noRam: true, ghost: true, shut: true, z: ground(top) - 90, noRoll: true, cap: true }); g.boss = h; Object.assign(h, { name: 'AMMIT', phase: 0, phases: 1, tl: 52, pitch: 0, heat: 0 });
  const segs = Array.from({ length: N }, (_, i) => g.spawn('wseg', h.x, h.y, { link: h, extra: true, armor: true, noRam: true, ghost: true, z: h.z, s: 1.08 - Math.max(0, i - 5) * .055, noRoll: true }));
  const pose = (e, a, b) => { const dx = a[0] - b[0], dy = a[1] - b[1], dz = a[2] - b[2], l = Math.hypot(dx, dy); if (l + Math.abs(dz) > .01) { e.rot += angDiff(e.rot, Math.atan2(dy, dx) + Math.PI / 2); e.pitch = -Math.atan2(dz, l + .001); } const under = e.z < -95; e.ghost = under; e.noRam = e.z < -45 || h.shut; e.armor = under || h.shut; };
  h.move = () => {
    const p = [h.x, h.y, h.z], q = trail[trail.length - 1]; if (!q || Math.hypot(p[0] - q[0], p[1] - q[1], p[2] - q[2]) > 1) { D += q ? Math.hypot(p[0] - q[0], p[1] - q[1], p[2] - q[2]) : 0; p.push(D); trail.push(p); while (trail.length > 2 && D - trail[1][3] > N * GAP + 40) trail.shift(); }
    if (trail.length < 2) return; pose(h, trail[trail.length - 1], trail[Math.max(0, trail.length - 5)]); h.heat = h.hp < h.max * .35 ? .4 : 0; let j = trail.length - 1;
    segs.forEach((s, i) => { const d = D - (i + 1) * GAP; while (j > 0 && trail[j][3] > d) j--; const a = trail[j], b = trail[Math.min(trail.length - 1, j + 1)], k = b[3] > a[3] ? clamp((d - a[3]) / (b[3] - a[3]), 0, 1) : 0; s.x = lerp(a[0], b[0], k); s.y = lerp(a[1], b[1], k); s.z = lerp(a[2], b[2], k); pose(s, b, trail[Math.max(0, j - 4)]); });
  };
  const dt = 1 / 60, aim = (e, s, type, col, o) => { if (e.alive && !e.ghost) g.shoot(e.x, e.y, g.aim(e.x, e.y), s, type, col, o); };
  // Under the sand it shows as a racing plume.
  const swim = function* (x, y, T) { const x0 = h.x, y0 = h.y, z0 = h.z; for (let t = 0; t < T; t += dt) { const k = t / T, s = k * k * (3 - 2 * k); h.x = lerp(x0, x, s); h.y = lerp(y0, y, s); h.z = lerp(z0, ground(h.y) - 80, Math.min(1, k * 3)); if (Math.random() < .5) dust(g, h.x, h.y, ground(h.y) + 20, 1, 70, 40); yield dt; } };
  const curve = function* (fn, T, tick) { vent(g, ...fn(.10), { warm: .75, n: 14, s: 130 }); yield .45; const [x0, y0] = [h.x, h.y]; for (let t = 0, i = 0; t < T; t += dt, i++) { const k = t / T, [x, y] = fn(k), b = Math.min(1, k * 12); h.x = lerp(x0, x, b); h.y = lerp(y0, y, b); const e = clamp(Math.min(k, 1 - k) * 7, 0, 1); h.z = (ground(h.y) - 80) * (1 - e * e * (3 - 2 * e)); if (i % 5 === 0 && h.z < -200) dust(g, h.x, h.y, ground(h.y) + 30, 2, 90, 90); tick?.(k, i); yield dt; } g.audio.play('erupt'); };
  yield .3; h.shut = false; g.audio.play('roar'); g.rc.addShake(.9);
  const fight = g.run((function* () { for (let r = 0; ; r++) { const q = r % 2 ? 1 : -1;
    // leap: arcs over the field, shedding slow bullets from its flanks
    yield* swim(q * 215, top - 300, .8); yield* curve((k) => [q * 215 * Math.cos(k * Math.PI), top - 300 + Math.sin(k * Math.PI) * 165], 3.6, (k, i) => { if (i % 9 === 0) { const s = segs[((i / 9) | 0) % N]; if (!s.ghost) { for (const d of [0, Math.PI]) g.fan(s.x, s.y, s.rot + d, g.n(2), .4, 108, ORB, BLUE); g.audio.play('eshot'); } } }); yield .5;
    // slalom: every segment snaps off a shot in turn
    yield* swim(-q * 230, top - 90, .8); yield* curve((k) => [-q * (230 - 460 * k), top - 150 + Math.sin(k * 11) * 62], 5, (k, i) => { if (i % 7 === 0) { aim(segs[((i / 7) | 0) % N], 165, NEEDLE, PINK); g.audio.play('eshot'); } if (i % 75 === 40) { h.boost = 1.5; if (!h.ghost) g.fan(h.x, h.y, g.aim(h.x, h.y), g.n(5), .9, 135, BIG, VIOLET); g.audio.play('eshotL'); } }); yield .5;
    // coil: chases its own tail while the ring blooms outward
    yield* swim(0, top - 90, .7); let a = 0; yield* curve((k) => [Math.sin(k * 14 * q) * 104, top - 195 + Math.cos(k * 14) * 92], 5.4, (k, i) => { if (i % 15 === 0 && k > .12 && k < .9) { a += .23; g.ring(0, top - 195, a * q, g.n(9), 118, i % 30 ? ORB : DART, i % 30 ? VIOLET : PINK, { av: q * .55, avt: 1.6 }); g.audio.play('eshotL'); } }); yield .5;
  } })());
  let last = g.stats.time; yield () => { h.tl -= g.stats.time - last; last = g.stats.time; return !h.alive || h.tl <= 0; };
  fight.done = true; g.boss = null; g.enemies.forEach((e) => { if (e.type === 'vent') e.alive = false; });
  if (h.alive) { h.shut = true; yield* swim(0, top + 260, 1.4); for (const e of [h, ...segs]) e.alive = false; } // it got away
  else { g.clearBullets(true); g.audio.play('roar'); segs.forEach((s, i) => { s.move = null; g.after(.05 + i * .075, () => { if (s.alive) { s.link = null; s.armor = false; g.kill(s); } }); }); }
}

/* ================= BOSS ================= */
function* behemoth(g) {
  const HP = [6400, 7400, 7600, 9200], TL = [46, 44, 42, 55], NAME = ['PUMPING STATION', 'THE RED WIND', 'THIRST', 'THE LAST WATER'], top = g.H / 2;
  const e = g.spawn('behemoth', 0, top + 120, { hp: HP[0], armor: true, noRam: true, z: -380, s: .8 }); g.boss = e; Object.assign(e, { name: 'BEHEMOTH', phase: 0, phases: 4, tl: TL[0], tx: 0, ty: 0, gt: .3 });
  // Strides in out of the haze, climbing up to the player's height.
  e.move = (e, dt) => { const k = clamp(e.t / 4.4, 0, 1), s = k * k * (3 - 2 * k); e.glow = damp(e.glow, e.gt, 3, dt); if (k < 1) { e.y = lerp(top + 170, top - 160, s) + Math.abs(Math.sin(e.t * 4)) * 6; e.z = lerp(-380, -20, s); e.s = lerp(.8, 1, s); } else { e.x = damp(e.x, e.tx + Math.sin(e.t * .45) * 30, 1.2, dt); e.y = damp(e.y, top - 160 + e.ty + Math.sin(e.t * 1.6) * 5, 1.3, dt); } };
  const arms = [-1, 1].map((q) => g.spawn('siphon', q * 128, e.y, { armor: true, noRam: true, q, noRoll: true, move: (a, dt) => { a.s = e.s; a.z = e.z + 10; a.x = e.x + q * 132 * e.s; a.y = e.y + (-2 + Math.sin(e.t * 1.3 + q) * 7) * e.s; a.rot = damp(a.rot, a.hold ?? clamp(angDiff(0, g.aim(a.x, a.y) + Math.PI / 2), -.6, .6), 3, dt); }, onDeath: () => { g.item('cap', q * 120, e.y - 40, 0, 60); g.ui.banner('SIPHON DESTROYED', 'ext'); splash(g, e.x + q * 130, e.y, 50); } }));
  for (let i = 0; i < 6; i++) { g.rc.addShake(.7); g.audio.play('stomp'); dust(g, rand(-200, 200), top - 60, ground(top), 6, 120, 120); yield .72; } g.audio.play('roar'); yield .5; g.ui.banner(NAME[0], 'phase'); e.armor = e.noRam = false; arms.forEach((a) => { a.armor = a.noRam = false; });

  let next = false; e.onZero = () => { if (e.phase >= 3) return false; e.hp = 1; e.armor = true; next = true; return true; };
  const live = (a) => a.alive, WATER = [.1, .7, 1];
  const PH = [
    function* () { for (let k = 0; ; k++) {
      // marked eruptions around the player, siphons hosing water from the shoulders
      for (let i = 0; i < 4; i++) { vent(g, clamp(g.player.x + rand(-70, 70), -200, 200), clamp(g.player.y + rand(60, 170), -top + 120, top - 260), { warm: 1.15, n: 11, s: 112, col: i % 2 ? PINK : VIOLET }); for (const a of arms.filter(live)) { a.boost = 2; g.fan(a.x, a.y - 50, a.rot + DOWN, g.n(3), .42, 160, NEEDLE, BLUE); } g.audio.play('eshot'); yield .72; } yield .5;
      for (const a of arms.filter(live)) { a.hold = a.q * -.12; g.beam(a, 0, -58, DOWN - a.q * .30, { warm: 1, hold: 1.8, w: 28, av: a.q * .24, col: WATER }); } if (arms.some(live)) yield .9;
      for (let i = 0; i < 9; i++) { g.fan(e.x, e.y - 110, DOWN + Math.sin(i * .9) * .7, g.n(4), .8, 128, ORB, PINK, { av: Math.sin(i * 2) * .3, avt: 2 }); g.audio.play('eshot'); yield .24; } arms.forEach((a) => { a.hold = undefined; }); yield 1.1; } },
    function* () { for (let k = 0; ; k++) { const s = k % 2 ? 1 : -1; e.tx = s * 46; g.ui.banner(s > 0 ? 'WIND ▶' : '◀ WIND', 'ext'); g.audio.play('launch', 20); g.wind = s * 48;
      // sand sheets blow in from the side with a travelling gap, seeds hang and then drop
      for (let i = 0; i < 17; i++) { const gap = Math.sin(i * .38 + k) * .5; for (let j = 0, n = g.n(8); j < n; j++) { const v = (j + (i % 2) * .5) / n; if (Math.abs(v * 2 - 1 - gap) > .34) g.shoot(-s * 254, lerp(-top + 40, top - 210, v), s > 0 ? -.12 : Math.PI + .12, 122, DART, VIOLET); } if (i % 3 === 0) { g.fan(e.x, e.y - 90, DOWN, g.n(6), 2.3, 170, ORB, BLUE, { to: 5, acc: 190, hold: 1.3, to2: 165, acc2: 170, down: true }); g.audio.play('eshotL'); } yield .4; }
      g.wind = 0; yield 1.3; for (let i = 0; i < 3; i++) { e.boost = 1.5; g.ring(e.x, e.y - 20, i * .1, g.n(14), 230, ORB, PINK, { to: 6, acc: 350, hold: 1, to2: 200, acc2: 260, aim: true }); g.audio.play('eshotL'); yield .75; } yield 1.3; } },
    function* () { e.tx = 0; e.gt = 1; for (let k = 0; ; k++) {
      // it drinks: bullets fall inwards from all around and vanish into the belly
      const cx = 0, cy = top - 150; g.ui.banner('INHALE', 'ext'); g.audio.play('charge'); g.pull = { x: cx, y: cy, f: 34 }; yield .9; let a = rand(TAU); const m = Math.max(5, g.n(7));
      for (let i = 0; i < 40; i++) { a += .105 * (k % 2 ? -1 : 1); for (let j = 0; j < m; j++) { const q = a + (j / m) * TAU, R = 520, x = cx + Math.cos(q) * R, y = cy + Math.sin(q) * R; let t = 0; while (t < R - 60 && (Math.abs(x - Math.cos(q) * t) > 256 || Math.abs(y - Math.sin(q) * t) > top + 14)) t += 6; const l = R - t; g.shoot(x - Math.cos(q) * t, y - Math.sin(q) * t, q + Math.PI, 104, i % 6 < 3 ? ORB : NEEDLE, i % 6 < 3 ? BLUE : VIOLET, { life: (l - 34) / (104 * g.diff.spd) }); } if (i % 5 === 0) g.audio.play('eshot'); yield .15; }
      yield 1.8; g.pull = null; g.ui.banner('EXHALE', 'ext'); e.boost = 3; g.rc.addShake(.6); g.audio.play('roar'); for (let i = 0; i < 6; i++) { g.ring(e.x, e.y, i * .16, g.n(15), 70, i % 2 ? ORB : RING, i % 2 ? PINK : RED, { to: 210, acc: 110 }); g.audio.play('eshotL'); yield .42; } yield 1.5; } },
    function* () { e.gt = 1.6; e.ty = -14; g.stage.targetSpeed = 60; let a = 0; for (let k = 0; ; k++) { const s = k % 2 ? 1 : -1;
      // whirlpool: bent arms with a hole that walks round, eruptions flushing the player out
      for (let i = 0; i < 54; i++) { a += .085 * s; const n = 5; for (let j = 0; j < n; j++) g.shoot(e.x, e.y, a + (j / n) * TAU, 150, i % 9 < 5 ? NEEDLE : ORB, i % 9 < 5 ? BLUE : VIOLET, { av: s * .62, avt: 2.2 }); if (g.diff.dens > 1 && i % 3 === 0) g.ring(e.x, e.y, -a * .7, g.n(4), 105, ORB, PINK); if (i % 18 === 9) vent(g, clamp(g.player.x, -200, 200), clamp(g.player.y + 50, -top + 90, top - 280), { warm: 1.2, n: 10, s: 105, col: RED }); if (i % 4 === 0) g.audio.play('eshot'); yield .115; } yield 1.1;
      for (const q of [-1, 1]) g.beam(e, q * 34, -70, DOWN + q * .62, { warm: 1.1, hold: 2.2, w: 30, av: -q * .17, col: WATER }); yield 1.2; for (let i = 0; i < 4; i++) { wall(g, top + 6, Math.sin(i * 1.1 + k) * 90, 128, 122, ORB, i % 2 ? PINK : VIOLET, 460 / clamp(g.n(12), 9, 18)); g.audio.play('eshotL'); yield .62; } yield 1.7; } },
  ];
  while (e.alive) {
    next = false; e.tl = TL[e.phase]; let last = g.stats.time; const co = g.run(PH[e.phase]());
    yield () => { e.tl -= g.stats.time - last; last = g.stats.time; if (e.tl <= 0 && !next && e.alive) { if (e.phase < 3) next = true; else e.hp = Math.min(e.hp, 1), g.hurt(e, 10); } return next || !e.alive; };
    co.done = true; g.wind = 0; g.pull = null; g.beams.forEach((b) => { b.dead = true; }); g.enemies.forEach((v) => { if (v.type === 'vent') v.alive = false; }); if (!e.alive) break;
    e.armor = true; e.locks = 0; g.player.locks = g.player.locks.filter((q) => q !== e); arms.forEach((a) => { if (a.alive && e.phase === 0) { a.armor = false; g.hurt(a, 1e9); } });
    g.clearBullets(true); g.slow(.25, .5); g.rc.shock(e.x, e.y, .055); g.rc.addShake(1); g.rc.flash(.2, .5, .6); g.audio.play('boomL'); splash(g, e.x, e.y, 60); for (let i = 0; i < 10; i++) g.fx.blast(e.x + rand(-100, 100), e.y + rand(-80, 80), rand(26, 60), { delay: i * .09, ring: i % 4 === 0 });
    g.item('cap', e.x - 40, e.y, -60, 100); g.item('cap', e.x + 40, e.y, 60, 100); e.phase++; e.max = HP[e.phase] * g.diff.hp * g.lvl.hp; e.tx = 0; yield .9; g.audio.play('roar'); g.ui.banner(NAME[e.phase], 'phase'); for (let i = 0; i < 20; i++) { e.hp = e.max * (i + 1) / 20; yield .04; } e.armor = false;
  }
  // Finale: the belly cracks and the sea comes home.
  g.boss = null; g.clearBullets(true); arms.forEach((a) => a.alive && g.hurt(a, 1e9)); const { x, y } = e, w = g.spawn('behemoth', x, y, { armor: true, noRam: true, extra: true, hp: 1e9, z: -20, s: 1, gt: 3 }); w.glow = 1.6;
  w.move = (w, dt) => { w.glow += dt * 1.4; w.x = x + Math.sin(w.t * 60) * 4; w.z -= w.t * 30 * dt; w.y = y - w.t * 5; w.flash = Math.random() < .15 ? .4 : w.flash; if (w.t > 3.6) w.alive = false; };
  g.slow(.2, 1.1); for (let i = 0; i < 30; i++) { const X = x + rand(-150, 150), Z = y + rand(-110, 110); g.fx.blast(X, Z, rand(30, 80), { ring: i % 3 === 0 }); if (i % 3 === 0) splash(g, X, Z, 22); if (i % 4 === 0) { g.audio.play('boomL'); g.rc.addShake(.9); g.rc.shock(X, Z, .035); } yield .1; }
  g.rc.flash(1, 1.7, 1.9); g.rc.addShake(1.5); g.rc.shock(x, y, .1, 1); g.audio.play('bomb'); g.audio.play('flood'); g.rumble(1, 1400); splash(g, x, y, 260); for (let i = 0; i < 16; i++) g.fx.blast(x + rand(-200, 200), y + rand(-150, 150), rand(70, 130), { delay: i * .05 });
  g.stage.flood(); g.stage.targetSpeed = 260; g.audio.music(null, 3); g.cut = { x: 0, y: -60, boost: .4 }; yield 1.6; g.ui.banner('THE SEA COMES HOME', 'ext'); yield 3.4;
}
const splash = (g, x, y, n) => { for (let i = g.fx.n(n); i--;) { const a = rand(TAU), v = rand(80, 620); g.fx.spawn(5, x, y, 4, Math.cos(a) * v, Math.sin(a) * v, 0, rand(6, 16), 2, rand(.6, 1.6), .15, .8, 1.2, 2, 0, 160); } };
