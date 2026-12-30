import { TAU, rand, damp, pick, clamp } from '../core/util.js';
import { COL } from './bullets.js';
import { BL } from '../render/sprites.js';
import { tutorial } from './tutorial.js';
import { path, hold, drift, dive, mount } from './enemies.js';

const { PINK, BLUE, VIOLET, RED } = COL, { ORB, NEEDLE, BIG, DART, RING } = BL, DOWN = -Math.PI / 2;

/* ---- Fire scripts ---- */
const F = (g) => {
  const can = (e) => g.canFire(e), tell = (e) => { e.boost = 1.5; };
  return {
    one: (d = .6, s = 165) => function* (e) { yield d * .6 + rand(.4); for (;;) { if (can(e)) { tell(e); g.fan(e.x, e.y, g.aim(e.x, e.y), g.n(1.7), .22, s, NEEDLE, PINK); g.audio.play('eshot'); } yield 1.1 + rand(.6); } },
    burst: (d = .7, n = 3, s = 190, gap = 1.6) => function* (e) { yield d; for (;;) { const a = g.aim(e.x, e.y); for (let i = 0; i < g.n(n); i++) { if (can(e)) { tell(e); g.shoot(e.x, e.y, a, s + i * 16, NEEDLE, PINK); } yield .06; } g.audio.play('eshot'); yield gap; } },
    ring: (d = .7, n = 14, s = 120, gap = 1.7) => function* (e) { yield d; let k = 0; for (;;) { if (can(e)) { tell(e); g.ring(e.x, e.y, k * .19, g.n(n), s, ORB, k % 2 ? PINK : BLUE); g.audio.play('eshot'); } k++; yield gap; } },
    tank: (d = .5, n = 3, gap = 1.1) => function* (e) { yield d; for (;;) { if (can(e)) { tell(e); const a = (e.ta || 0) - Math.PI / 2; for (let j = 0; j < 2; j++) g.fan(e.x, e.y, a, g.n(n), .5, 150 + j * 34, j ? NEEDLE : ORB, BLUE); g.audio.play('eshot'); } yield gap; } },
    gun: () => function* (e) { yield .7; let k = 0; for (;;) {
      for (let i = 0; i < 9; i++) { if (can(e)) { const w = Math.sin(i * .7 + k) * .5; for (const q of [-1, 1]) g.fan(e.x + q * 40, e.y - 34, DOWN + q * w, g.n(2), .2, 200, NEEDLE, BLUE); if (i % 3 === 0) g.audio.play('eshot'); } yield .1; }
      yield .35; if (can(e)) { tell(e); g.fan(e.x, e.y - 20, g.aim(e.x, e.y), g.n(7), 1.1, 150, BIG, PINK); g.fan(e.x, e.y - 20, g.aim(e.x, e.y), g.n(8), 1.1, 200, ORB, PINK); g.audio.play('eshotL'); } yield 1; k++; } },
    spin: () => function* (e) { yield 1; let a = 0; for (;;) { for (let i = 0; i < 34; i++) { if (can(e)) { const n = g.n(4); g.ring(e.x, e.y, a, n, 160, NEEDLE, BLUE); g.ring(e.x, e.y, -a * 1.1, n, 128, ORB, PINK); if (i % 4 === 0) g.audio.play('eshot'); } a += .19; yield .085; } yield .8; if (can(e)) { tell(e); for (let i = 0; i < 4; i++) { g.fan(e.x, e.y - 30, g.aim(e.x, e.y), g.n(5), .5, 190 + i * 30, DART, VIOLET); } g.audio.play('eshotL'); } yield .8; } },
    heavy: () => function* (e) { yield .9; let k = 0; for (;;) {
      for (let i = 0; i < 5; i++) { if (can(e)) { tell(e); for (const q of [-1, 1]) g.fan(e.x + q * 58, e.y - 44, g.aim(e.x + q * 58, e.y - 44), g.n(5), .55, 170 + i * 14, NEEDLE, PINK); g.audio.play('eshot'); } yield .16; }
      yield .5; for (let i = 0; i < 3; i++) { if (can(e)) { g.ring(e.x, e.y, i * .08 + k, g.n(22), 105 + i * 26, i === 1 ? BIG : ORB, i === 1 ? VIOLET : BLUE); g.audio.play('eshotL'); } yield .28; } yield .9; k += .3; } },
  };
};

export function* level1(g) {
  const f = F(g), top = () => g.H / 2 + 40;
  const wave = (type, n, gap, pts, dur, o = {}) => g.run((function* () { for (let i = 0; i < n; i++) { const [px, py] = pts[0]; const fire = o.fire && i % (o.every || 1) === 0 ? o.fire : null; g.spawn(type, px * 240, g.H / 2 - py * g.H, { move: path(pts, dur, o.spread ? Math.sin(i * 1.9) * o.spread : 0), fire, cap: o.cap && i === n - 1 }); yield gap; } })());
  const flip = (pts) => pts.map(([x, y]) => [-x, y]);
  const both = (type, n, gap, pts, dur, o = {}) => { wave(type, n, gap, pts, dur, o); wave(type, n, gap, flip(pts), dur, { ...o, cap: false }); };
  const at = (type, x, o) => g.spawn(type, x * 240, top() + (o.up || 0), o);
  const skiffs = (xs, o = {}) => xs.forEach((x, i) => at('skiff', x, { up: i * 34, move: drift(-72), fire: f.tank(.9 + i * .15), ...o }));
  const divers = (n, gap, o = {}) => g.run((function* () { for (let i = 0; i < n; i++) { at('wasp', rand(-.85, .85), { move: dive(rand(.12, .3), .85), fire: f.one(.5, 200), cap: o.cap && i === n - 1 }); yield gap; } })());
  const quiet = (s) => { const t0 = g.time; return () => !g.enemies.length || g.time - t0 > s; };

  const LOOP = [[-1.15, .05], [-.3, .2], [.55, .32], [.6, .55], [0, .55], [-.3, .35], [.2, .1], [1.2, -.05]];
  const SNAKE = [[-.7, -.08], [-.7, .15], [0, .28], [.7, .4], [0, .56], [-.8, .7], [-1.3, .8]];
  const SWEEP = [[1.2, .1], [.4, .22], [-.4, .22], [-1.25, .1]];
  const HOOK = [[-.35, -.08], [-.35, .35], [-.6, .55], [-1.25, .45]];

  /* ---- ACT 1: open water ---- */
  if (g.save.data.tutorial) yield* tutorial(g);
  yield 1.2; g.ui.banner('STAGE 1', 'stage', 'THE DROWNED CAPITAL'); yield 2;
  wave('drone', 14, .13, SNAKE, 4.4, { cap: true }); yield 2.2;
  wave('drone', 14, .13, flip(SNAKE), 4.4, { cap: true, fire: f.one(1), every: 3 }); yield 2.6;
  both('drone', 12, .14, HOOK, 3, { fire: f.one(.7), every: 3 }); yield 2;
  skiffs([-.5, .5], { cap: true }); yield 1.4;
  wave('drone', 18, .1, LOOP, 5, { cap: true, fire: f.one(1.2), every: 3 }); yield 2.6;
  divers(8, .28); yield 2.4;
  both('drone', 14, .11, SWEEP, 2.7, { spread: 30, fire: f.one(.6), every: 3 }); yield 1.4;
  at('gunship', 0, { move: hold(0, .24, 11, [0, 1]), fire: f.gun(), cap: true }); yield 3;
  both('drone', 10, .16, HOOK, 3.2, {}); yield 4; divers(6, .3, { cap: true }); yield 2;
  g.stage.setAct(1); g.stage.targetSpeed = 210; yield quiet(5);

  /* ---- ACT 2: downtown canyon ---- */
  both('drone', 20, .09, SNAKE, 4, { cap: true, fire: f.one(1), every: 3 }); yield 2.4;
  for (const x of [-.6, 0, .6]) { at('disc', x, { move: hold(x, .2 + (x ? 0 : .08), 7, [x * 2, .6]), fire: f.ring(.9 + Math.abs(x)) }); yield .3; } yield 2.4;
  skiffs([-.75, -.35, .35, .75], { cap: true }); yield 1.8; divers(10, .2); yield 2;
  wave('drone', 26, .075, LOOP, 4.6, { cap: true, fire: f.one(1), every: 3 }); yield 2.2;
  at('gunship', -.5, { move: hold(-.5, .2, 11, [-1, .3]), fire: f.gun(), cap: true }); yield .7;
  at('gunship', .5, { move: hold(.5, .2, 11, [1, .3]), fire: f.gun() }); yield 3.2;
  both('drone', 16, .1, SWEEP, 2.4, { spread: 40 }); yield 3; divers(8, .25, { cap: true }); yield quiet(6);
  at('heavy', 0, { move: hold(0, .25, 17, [0, 1]), fire: f.heavy(), cap: true }); yield 3;
  both('wasp', 6, .3, HOOK, 2.6, { fire: f.one(.6, 200) }); yield 5; both('drone', 14, .1, SNAKE, 4, { cap: true }); yield quiet(9);
  g.run((function* () { for (let i = 0; i < 5; i++) { skiffs([rand(-.8, -.2), rand(.2, .8)]); yield 1.1; } })());
  both('drone', 22, .1, SWEEP, 2.8, { spread: 55, cap: true, fire: f.one(.8), every: 3 }); yield 3;
  for (const x of [-.7, .7, -.25, .25]) { at('disc', x, { move: hold(x, .17, 6, [x * 2, .5]), fire: f.ring(.8, 18, 130, 1.4), cap: x === .25 }); yield .25; } yield quiet(6);

  /* ---- MIDBOSS ---- */
  yield 1; g.warn('ARMOURED CARRIER "MANTA"'); yield 1.6; yield* carrier(g); yield 2.2;

  /* ---- ACT 3: harbour in the storm ---- */
  g.stage.setAct(2); g.stage.targetSpeed = 270;
  both('drone', 26, .075, LOOP, 4.4, { cap: true, fire: f.one(.9), every: 3 }); yield 2; divers(14, .16, { cap: true }); yield 2;
  at('gunship', 0, { move: hold(0, .16, 12, [0, 1]), fire: f.spin(), cap: true }); yield 1.2; skiffs([-.8, .8, -.6, .6]); yield 2.6;
  both('wasp', 10, .18, SNAKE, 3.6, { fire: f.one(.9, 200), every: 2, cap: true }); yield 3.2;
  for (const x of [-.75, -.25, .25, .75]) at('disc', x, { move: hold(x, .15 + .06 * Math.abs(x), 7, [x, .7]), fire: f.ring(.7 + Math.abs(x) * .6, 16, 140, 1.3) }); yield 2; both('drone', 22, .08, HOOK, 2.6, { cap: true }); yield quiet(6);
  at('heavy', -.45, { move: hold(-.45, .22, 19, [-1, .4]), fire: f.heavy(), cap: true }); yield 2.4; at('heavy', .45, { move: hold(.45, .2, 17, [1, .4]), fire: f.spin(), cap: true }); yield 5; divers(10, .3, { cap: true }); yield quiet(12);
  g.run((function* () { for (let i = 0; i < 40; i++) { at('wasp', Math.sin(i * .9) * .85, { move: dive(rand(.08, .22), .5, 520), fire: i % 3 === 0 ? f.one(.25, 210) : null, cap: i % 20 === 19 }); yield .13; } })());
  yield 3; both('drone', 26, .07, SWEEP, 2.3, { spread: 60 }); yield quiet(7); yield 1;

  /* ---- BOSS ---- */
  g.audio.music(null, 1.5); g.stage.setAct(3); g.stage.targetSpeed = 120; yield 2.2; g.warn('LEVIATHAN — MOTHER OF FLOODS', true); g.bossMusic = true; yield 3.4; g.audio.music('boss'); yield* boss(g);
  g.audio.music(null, 2); yield 4.5; g.finish();
}

/* ================= MIDBOSS ================= */
function* carrier(g) {
  const e = g.spawn('carrier', 0, -g.H / 2 - 150, { armor: true, noRam: true, z: -260, s: .8, cap: true }); g.boss = e; e.name = 'MANTA'; e.phase = 0; e.phases = 1; e.tl = 48;
  // Overtakes the player from below, then drops back into the fight.
  e.move = (e, dt) => { const k = clamp(e.t / 3, 0, 1), s = k * k * (3 - 2 * k); if (e.t < 3) { e.y = -g.H / 2 - 150 + s * (g.H + 60); e.z = -260 + s * 200; } else { e.z = damp(e.z, 0, 2, dt); e.s = damp(e.s, 1, 2, dt); e.x = damp(e.x, Math.sin((e.t - 3) * .55) * 70, 1.6, dt); e.y = damp(e.y, g.H / 2 - 135, 1.8, dt); } };
  yield 4.6; e.armor = false; e.noRam = false;
  const T = (x, y, z) => mount(e, x, y, z);
  e.co = null; const fight = g.run((function* () { let k = 0; for (;;) {
    // turrets: tracking fans, alternating pairs
    for (let i = 0; i < 6; i++) { e.boost = 1; for (const [x, y] of i % 2 ? [[92, -6], [-92, -6]] : [[52, -22], [-52, -22]]) { const p = T(x, y, 14); g.fan(p[0], p[1], g.aim(p[0], p[1]), g.n(5), .62, 185, NEEDLE, PINK); } g.ring(e.x, e.y, i * .13, g.n(18), 112, ORB, BLUE); g.audio.play('eshotL'); yield .34; } yield .6;
    // core spiral
    for (let i = 0; i < 44; i++) { const a = i * .21 * (k % 2 ? 1 : -1); g.ring(e.x, e.y, a, g.n(6), 165, ORB, i % 2 ? PINK : VIOLET); if (i % 11 === 5) g.fan(e.x, e.y - 40, g.aim(e.x, e.y), g.n(3), .5, 130, BIG, BLUE); if (i % 3 === 0) g.audio.play('eshot'); yield .085; } yield .6;
    // wing beams box the player in while the prow fires
    for (const q of [-1, 1]) g.beam(e, q * 92, -30, DOWN + q * .22, { warm: 1, hold: 1.7, w: 24, av: -q * .12 }); yield 1.05;
    for (let i = 0; i < 10; i++) { g.fan(e.x, e.y - 70, DOWN + Math.sin(i * .8) * .35, g.n(5), .9, 150 + i * 6, DART, BLUE); g.audio.play('eshot'); yield .17; } yield .9; k++; } })());
  yield () => !e.alive || (e.tl -= 1 / 60) <= 0 && ((e.armor = true, e.noRam = true, fight.done = true, e.left = true), true);
  fight.done = true; g.beams.forEach((b) => { b.dead = true; }); g.boss = null;
  if (e.alive) { const y0 = e.y; e.t = 100; e.move = (e, dt) => { e.y += (e.t - 100) * 160 * dt; if (e.y > g.H / 2 + 250) { e.alive = false; } }; yield 2; } else g.clearBullets(true);
}

/* ================= BOSS ================= */
function* boss(g) {
  const HP = [7600, 11500, 12000, 14500], TL = [50, 45, 48, 60], NAME = ['THE BROADSIDE', 'CROWN OF THORNS', 'JUDGEMENT TIDE', 'MOTHER OF FLOODS'];
  const e = g.spawn('boss', 0, g.H / 2 - 190, { hp: HP[0], armor: true, noRam: true, z: -620, s: .35, haloS: .3 }); g.boss = e; e.name = 'LEVIATHAN'; e.phase = 0; e.phases = 4; e.tl = TL[0]; e.open = 0; e.openTo = 0; e.tx = 0; e.ty = 0;
  e.move = (e, dt) => { const k = clamp(e.t / 4.2, 0, 1), s = 1 - (1 - k) ** 3; e.z = damp(e.z, -620 + s * 590, 6, dt); e.s = damp(e.s, .35 + s * .65, 6, dt); e.haloS = damp(e.haloS, k > .7 ? 1 : .3, 2, dt); e.open = damp(e.open, e.openTo, 3, dt); if (k >= 1) { e.x = damp(e.x, e.tx + Math.sin(e.t * .5) * 34, 1.3, dt); e.y = damp(e.y, g.H / 2 - 158 + e.ty + Math.sin(e.t * .9) * 8, 1.3, dt); } };
  const arms = [-1, 1].map((q) => g.spawn('arm', q * 140, e.y, { armor: true, noRam: true, q, s: .3, z: -600, noRoll: true, move: (a, dt) => { a.s = e.s; a.z = e.z + 6; a.x = e.x + q * 138 * e.s; a.y = e.y + (8 + Math.sin(e.t * 1.4 + q) * 6) * e.s; a.rot = damp(a.rot, clamp(g.aim(a.x, a.y) + Math.PI / 2, -.5, .5), 2.5, dt); }, onDeath: () => { g.item('cap', q * 120, e.y - 40, 0, 60); g.ui.banner('CANNON DESTROYED', 'ext'); } }));
  g.rc.addShake(1); g.audio.play('roar'); yield 2; g.rc.addShake(1.2); g.rc.shock(0, e.y, .04, .6); yield 2.6; g.ui.banner(NAME[0], 'phase'); e.armor = false; e.noRam = false; arms.forEach((a) => { a.armor = false; a.noRam = false; });

  let next = false; e.onZero = () => { if (e.phase >= 3) return false; e.hp = 1; e.armor = true; next = true; return true; };
  const live = (a) => a.alive, muzzle = (a) => [a.x + Math.sin(a.rot) * 60, a.y - Math.cos(a.rot) * 60];
  const PH = [
    function* () { let k = 0; for (;;) {
      for (let i = 0; i < 5; i++) { for (const a of arms.filter(live)) { a.boost = 2; const [x, y] = muzzle(a); g.fan(x, y, a.rot + DOWN, g.n(6), .75, 175 + i * 14, i % 2 ? ORB : NEEDLE, BLUE); } g.fan(e.x, e.y - 70, DOWN, g.n(9), 2.2, 120 + i * 8, ORB, PINK); g.audio.play('eshotL'); yield .3; } yield .5;
      for (const a of arms.filter(live)) g.beam(a, 0, -60, DOWN - a.q * .06, { warm: .9, hold: 1.2, w: 30, av: a.q * -.2 }); if (arms.some(live)) yield .5;
      for (let i = 0; i < 16; i++) { g.fan(e.x, e.y - 60, g.aim(e.x, e.y - 60) + Math.sin(i * 1.1) * .5, g.n(3), .3, 165, NEEDLE, PINK); if (i % 4 === 0) { g.ring(e.x, e.y, i, g.n(12), 100, BIG, VIOLET); g.audio.play('eshotL'); } yield .13; } yield .7; k++; } },
    function* () { e.haloV = 2.2; let a = 0; for (let k = 0; ; k++) {
      for (let i = 0; i < 70; i++) { a += .11 * (k % 2 ? -1 : 1); const n = g.n(5); for (let j = 0; j < n; j++) { const q = a + (j / n) * TAU, x = e.x + Math.cos(q) * 120, y = e.y + 10 + Math.sin(q) * 105; g.shoot(x, y, q + .5, 150, NEEDLE, PINK); g.shoot(x, y, q - .7, 115, ORB, BLUE); } if (i % 16 === 8) { g.fan(e.x, e.y - 40, g.aim(e.x, e.y), g.n(3), .35, 175, BIG, RED); g.audio.play('eshotL'); } else if (i % 4 === 0) g.audio.play('eshot'); yield .1; } yield 1; } },
    function* () { e.haloV = .5; e.openTo = .6; for (let k = 0; ; k++) {
      const s = k % 2 ? 1 : -1; e.tx = s * 70; e.boost = 2; for (const q of [-1, 0, 1]) g.beam(e, q * 60, -60, DOWN + q * .42 - s * .34, { warm: 1.15, hold: 2.4, w: 30, av: s * .27 }); yield 1.2;
      for (let i = 0; i < 12; i++) { for (let j = 0, n = g.n(9); j < n; j++) g.shoot(-235 + ((j + (i % 2) * .5) / n) * 480, g.H / 2 + 8, DOWN, 95 + (i % 3) * 14, ORB, i % 2 ? BLUE : VIOLET); if (i % 3 === 0) g.audio.play('eshot'); yield .22; }
      yield .5; for (let i = 0; i < 5; i++) g.spawn('mine', e.x, e.y, { move: ((q) => (m, dt) => { m.x += q * 130 * dt * Math.max(.15, 1 - m.t); m.y -= (50 + m.t * 24) * dt; })(i - 2), fire: function* (m) { yield 1.6 + i * .2; if (g.canFire(m)) { g.ring(m.x, m.y, rand(1), g.n(16), 135, NEEDLE, PINK); g.audio.play('eshotL'); m.alive = false; g.fx.blast(m.x, m.y, 20); } }, cap: k === 0 && i === 2 }); yield 2.4; } },
    function* () { e.haloV = 3.4; e.openTo = 1; e.tx = 0; e.ty = -26; g.stage.targetSpeed = 60; let a = 0; for (let k = 0; ; k++) {
      // petals: rings that brake, turn, then bloom outward
      for (let i = 0; i < 9; i++) { g.ring(e.x, e.y, i * .11 * (k % 2 ? 1 : -1), g.n(20), 250, i % 3 === 0 ? RING : ORB, i % 3 === 0 ? RED : i % 3 === 1 ? PINK : VIOLET, { to: 105, acc: 230, av: (i % 2 ? 1 : -1) * .75, avt: 1.4 }); g.audio.play('eshotL'); yield .27; } yield .45;
      for (let i = 0; i < 64; i++) { a += .27; const n = g.n(4); g.ring(e.x, e.y, a, n, 190, NEEDLE, PINK); g.ring(e.x, e.y, -a * .8, n, 145, ORB, BLUE); if (i % 20 === 10) { g.fan(e.x, e.y - 30, g.aim(e.x, e.y), g.n(9), 1.5, 150, BIG, RED); g.audio.play('eshotL'); } else if (i % 4 === 0) g.audio.play('eshot'); yield .075; } yield .8; } },
  ];
  while (e.alive) {
    next = false; e.tl = TL[e.phase]; let last = g.stats.time; const co = g.run(PH[e.phase]());
    yield () => { e.tl -= g.stats.time - last; last = g.stats.time; if (e.tl <= 0 && !next && e.alive) { if (e.phase < 3) next = true; else e.hp = Math.min(e.hp, 1), g.hurt(e, 10); } return next || !e.alive; };
    co.done = true; g.beams.forEach((b) => { b.dead = true; }); if (!e.alive) break;
    e.armor = true; e.locks = 0; g.player.locks = g.player.locks.filter((q) => q !== e); arms.forEach((a) => { if (a.alive && e.phase === 0) { a.armor = false; g.hurt(a, 1e9); } });
    g.clearBullets(true); g.slow(.25, .5); g.rc.shock(e.x, e.y, .055); g.rc.addShake(1); g.rc.flash(.5, .3, .2); g.audio.play('boomL'); for (let i = 0; i < 12; i++) g.fx.blast(e.x + rand(-100, 100), e.y + rand(-80, 80), rand(26, 60), { delay: i * .09, ring: i % 4 === 0 });
    g.item('cap', e.x - 40, e.y, -60, 100); g.item('cap', e.x + 40, e.y, 60, 100); e.phase++; e.max = HP[e.phase] * g.diff.hp;
    yield .9; g.audio.play('roar'); g.ui.banner(NAME[e.phase], 'phase'); for (let i = 0; i < 20; i++) { e.hp = e.max * (i + 1) / 20; yield .04; } e.armor = false;
  }
  // Finale: a long chain of detonations going down into the vortex
  g.boss = null; g.clearBullets(true); arms.forEach((a) => a.alive && g.hurt(a, 1e9)); g.enemies.forEach((q) => { if (q.alive && q.type === 'mine') g.kill(q); }); const { x, y } = e; const wreck = g.spawn('boss', x, y, { armor: true, noRam: true, hp: 1e9, z: -30, s: 1, haloV: 6, wreck: true });
  wreck.move = (w, dt) => { w.z -= w.t * 60 * dt; w.s = Math.max(.1, 1 - w.t * .16); w.x = x + Math.sin(w.t * 60) * 3; w.y = y - w.t * 6; w.flash = Math.max(w.flash, Math.random() < .2 ? .4 : 0); if (w.t > 3.4) w.alive = false; };
  g.slow(.2, 1.1); for (let i = 0; i < 34; i++) { g.fx.blast(x + rand(-150, 150), y + rand(-110, 110), rand(30, 90), { ring: i % 3 === 0 }); if (i % 4 === 0) { g.audio.play('boomL'); g.rc.addShake(.9); g.rc.shock(x + rand(-80, 80), y + rand(-60, 60), .035); } yield .09; }
  g.rc.flash(1.6, 1.4, 1.1); g.rc.addShake(1.4); g.rc.shock(x, y, .09, 1); g.audio.play('bomb'); g.rumble(1, 1200); for (let i = 0; i < 22; i++) g.fx.blast(x + rand(-200, 200), y + rand(-150, 150), rand(70, 140), { delay: i * .05 }); g.stage.vortexTo = 0;
}
