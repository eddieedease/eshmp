import { TAU, rand, damp, clamp, lerp } from '../core/util.js';
import { COL } from './bullets.js';
import { BL } from '../render/sprites.js';
import { ARK } from '../render/ark.js';
import { path, hold } from './enemies.js';
import { warp, warped, bolt, splash, home, feathers, tip } from './enemies3.js';

const { PINK, BLUE, VIOLET, RED } = COL, { ORB, NEEDLE, BIG, DART, RING } = BL, DOWN = -Math.PI / 2;

/* ---- Fire scripts. Orbit has its own rules: shots bounce off the edge of the field, circle, and bend round gravity. ---- */
const F = (g) => {
  const can = (e) => g.canFire(e), tell = (e) => { e.boost = 1.5; };
  return {
    peck: (d = .8) => function* (e) { yield d + rand(.5); for (;;) { if (can(e)) { g.fan(e.x, e.y, g.aim(e.x, e.y), g.n(1), .2, 165, NEEDLE, PINK); g.audio.play('eshot'); } yield 1.7 + rand(.7); } },
    /** Three facets fire at once; whatever misses comes back off the walls. */
    facet: () => function* (e) { yield .5; for (let k = 0; ; k++) { if (can(e)) { tell(e); for (let i = 0; i < 3; i++) for (let j = 0, n = g.n(2); j < n; j++) g.shoot(e.x, e.y, e.rot + Math.PI / 2 + i * TAU / 3, 135 + j * 26, DART, k % 2 ? VIOLET : BLUE, { bounce: 1 }); g.audio.play('eshotL'); } yield 1.05; } },
    /** Bullets run rings round the wheel, then all let go. */
    orbit: (R = 46) => function* (e) { yield .35; for (let s = 1; ; s = -s) { if (can(e)) { tell(e); const n = g.n(8), v = 150, h = 1.15; for (let i = 0; i < n; i++) { const a = (i / n) * TAU; g.shoot(e.x + Math.cos(a) * R, e.y + Math.sin(a) * R, a + s * Math.PI / 2, v, ORB, BLUE, { av: s * v * g.diff.spd / R, avt: h + rand(.02) }); } g.audio.play('eshotL'); } yield 2.5; } },
    /** Six wings, six curtains: two crossing fans that fold shut. */
    wings: () => function* (e) { yield .9; for (let k = 0; ; k++) { tell(e); for (let i = 0; i < 7; i++) { if (can(e)) for (const q of [-1, 1]) for (let j = 0, n = g.n(2.4); j < n; j++) g.shoot(e.x + q * (18 + j * 16), e.y - 6, DOWN + q * (1.15 - i * .16 - j * .08), 132 + j * 22, i % 2 ? NEEDLE : ORB, i % 2 ? PINK : VIOLET); if (i % 2) g.audio.play('eshot'); yield .11; } yield .5; if (can(e)) { g.fan(e.x, e.y - 30, g.aim(e.x, e.y - 30), g.n(4), .5, 190, NEEDLE, RED); g.audio.play('eshotL'); } yield 1.1; } },
    lens: () => function* (e) { yield .6; for (let k = 0; ; k++) { if (can(e)) { g.ring(e.x, e.y, k * .37, g.n(9), 108, k % 2 ? ORB : NEEDLE, k % 2 ? VIOLET : BLUE); g.audio.play('eshotL'); } yield 1.15; } },
    gun: () => function* (e) { yield .5 + rand(.8); for (let k = 0; ; k++) { for (let i = 0; i < 3; i++) { if (can(e)) { g.shoot(e.x, e.y, g.aim(e.x, e.y), 150 + i * 14, k % 2 ? ORB : NEEDLE, k % 2 ? BLUE : PINK); if (g.diff.dens > 1 && k % 2) g.fan(e.x, e.y, g.aim(e.x, e.y), 2, .6, 135, ORB, BLUE); g.audio.play('eshot'); } yield .13; } yield 1.5 + rand(.6); } },
    flak: () => function* (e) { yield .7 + rand(.6); for (;;) { if (can(e)) { tell(e); const a = g.aim(e.x, e.y); for (let i = 0, n = g.n(7); i < n; i++) g.shoot(e.x, e.y, a + rand(-.42, .42), rand(95, 200), i % 3 ? ORB : BIG, i % 3 ? PINK : VIOLET); g.audio.play('eshotL'); } yield 2.1; } },
    silo: () => function* (e) { yield .9 + rand(.5); for (;;) { for (let i = 0; i < 4; i++) { if (can(e)) { tell(e); const s = g.spawn('seeker', e.x + (i % 2 ? 10 : -10), e.y + (i > 1 ? 7 : -7), { move: home(), extra: true, da: DOWN + (i % 2 ? 1 : -1) * 1.25 }); s.z = 0; g.audio.play('launch', 4); } yield .28; } yield 3.1; } },
    sweep: () => function* (e) { yield .6; for (;;) { if (can(e)) g.beam(e, 0, 0, e.sw + DOWN, { warm: .9, hold: 4.4, w: 17, av: e.sv, col: [1, .35, .08] }); yield 6.2; } },
    gate: (q) => function* (e) { yield .8; for (;;) { if (can(e)) { tell(e); for (let i = 0; i < 6; i++) { if (!e.alive) return; g.spawn('swift', e.x + rand(-26, 26), e.y + rand(-20, 20), { extra: true, z: e.z, fire: i % 3 === 0 ? this_peck(g) : null, move: scramble(q * (i % 2 ? 1 : .4)) }); yield .16; } } yield 2.6; } },
    cannon: () => function* (e) { yield 1.2; for (;;) { if (can(e)) { e.held = true; const a = (e.ta || 0) + DOWN, ox = Math.cos(a) * 70, oy = Math.sin(a) * 62; g.beam(e, ox, oy, a, { warm: 1, hold: .9, w: 40, col: [1, .22, .06] }); yield 1; for (let i = 0; i < 3; i++) { if (can(e)) { g.fan(e.x, e.y, a, g.n(10) + 1, 3, 112 + i * 20, i % 2 ? ORB : BIG, i % 2 ? PINK : VIOLET); g.audio.play('eshotL'); } yield .28; } yield .5; e.held = false; } yield 1.7; } },
    tower: () => function* (e) { yield .8; let a = 0; for (let k = 0; ; k++) { for (let i = 0; i < 20; i++) { a += .21; if (can(e)) { g.ring(e.x, e.y, a * (k % 2 ? -1 : 1), g.n(3), 138, NEEDLE, BLUE); if (i % 5 === 0) g.fan(e.x, e.y - 30, g.aim(e.x, e.y), g.n(3), .5, 175, ORB, PINK); if (i % 3 === 0) g.audio.play('eshot'); } yield .13; } yield 1.1; } },
  };
};
const this_peck = (g) => F(g).peck(.5);
/** Fighters coming up off the hangar deck. */
const scramble = (q) => (e, dt, g) => { e.z = damp(e.z, 0, 4, dt); e.ghost = e.noRam = e.z < -60; const v = Math.min(300, 40 + e.t * 260), a = DOWN + Math.sin(e.t * 2.4) * q * 1.3; e.x += Math.cos(a) * v * dt; e.y += Math.sin(a) * v * dt; e.rot = damp(e.rot, a + Math.PI / 2, 9, dt); };

export function* level3(g, toBoss = false) {
  const f = F(g), S = g.stage, top = () => g.H / 2 + 40, Y = (v) => g.H / 2 - v * g.H;
  const flock = (n, gap, pts, dur, o = {}) => g.run((function* () { for (let i = 0; i < n; i++) { g.spawn('swift', pts[0][0] * 240, Y(pts[0][1]), { move: path(pts, dur, Math.sin(i * 2.4) * (o.w ?? 16), Math.cos(i * 1.7) * (o.w ?? 16) * .6), fire: o.fire && i % (o.every || 4) === 0 ? o.fire : null, cap: o.cap && i === n - 1 }); yield gap; } })());
  const flip = (p) => p.map(([x, y]) => [-x, y]), both = (n, gap, p, d, o = {}) => { flock(n, gap, p, d, o); flock(n, gap, flip(p), d, { ...o, cap: false }); };
  const quiet = (s) => { const t0 = g.time; return () => g.enemies.filter((e) => !e.ghost && e.type !== 'berg').length === 0 || g.time - t0 > s; };
  const leave = (stay, vx = 0) => (e, dt) => { e.x += Math.sin(e.t * 1.1 + e.seed) * 9 * dt + vx * dt; if (e.t > stay) e.y += Math.min(320, (e.t - stay) * 170) * dt; else e.y -= 7 * dt; };
  const pop = (type, ps, fire, o = {}) => ps.forEach(([x, y], i) => g.spawn(type, x * 240, Y(y), { move: warp(.55 + i * (o.gap ?? .14), leave(o.stay ?? 7)), fire: warped(fire), cap: o.cap && i === 0 }));
  /** Ice: the big ones split, and split again. */
  const berg = (x, y, s, vx, vy) => g.spawn('berg', x, y, { s, extra: s < 1, sv: rand(-.7, .7), rot: rand(TAU), move: (e, dt) => { e.x += vx * dt; e.y += vy * dt; e.rot += e.sv * dt; }, onDeath: (e) => { g.audio.play('ice', x / 240); g.fx.sparks(e.x, e.y, 14 * s, 240, 2, .6, [.5, 1, 1.4]); splash(g, e.x, e.y, 5 * s); if (s > .45) for (let i = 0; i < 3; i++) { const a = rand(.6) + i * TAU / 3; berg(e.x + Math.cos(a) * 14 * s, e.y + Math.sin(a) * 14 * s, s * .58, vx * .6 + Math.cos(a) * 58, vy * .9 + Math.sin(a) * 44); } } });
  const ice = (T, gap) => g.run((function* () { for (let t = 0, i = 0; t < T; t += gap, i++) { const x = Math.sin(i * 2.399) * 210; berg(x, top() + 20, rand(.72, 1.35), rand(-16, 16) - x * .06, -rand(62, 105)); yield gap; } })());
  const ARC = [[1.2, .1], [.5, .16], [-.2, .34], [-.75, .22], [-1.25, .02]], HOOK = [[.8, -.08], [.75, .3], [.2, .46], [-.3, .28], [-.1, .1], [.5, .2], [1.3, .5]], DIVE = [[-.25, -.08], [-.6, .2], [-.1, .42], [-.5, .72], [-.3, 1.15]];

  const orbit = function* () {
    /* ---- ACT 1: above the weather. Things that were not there a moment ago. ---- */
    yield 1.6; both(12, .11, DIVE, 3.3, { cap: true }); yield 2.4; pop('prism', [[-.5, .16], [.5, .16]], f.facet(), { cap: true }); yield 2.6; flock(18, .08, HOOK, 4.6, { fire: f.peck(), cap: true }); yield 2.4;
    pop('wheel', [[0, .14], [-.62, .24], [.62, .24]], f.orbit(), { cap: true }); yield 3; both(14, .1, ARC, 3.1, { fire: f.peck(1), every: 5, cap: true }); yield 2.6; pop('seraph', [[0, .18]], f.wings(), { cap: true, stay: 10 }); yield 3; flock(16, .09, flip(HOOK), 4.6, { cap: true }); yield quiet(6);
    pop('prism', [[-.7, .1], [0, .24], [.7, .1]], f.facet(), { cap: true }); pop('wheel', [[-.35, .12], [.35, .12]], f.orbit(40), { gap: .4 }); yield quiet(7); S.setAct(9); S.targetSpeed = 230;
    /* ---- ACT 2: the frozen sea. Gravity stops being polite. ---- */
    ice(24, .62); yield 3; both(12, .12, DIVE, 3.2, { cap: true }); yield 3.2; pop('lens', [[0, .28]], f.lens(), { cap: true, stay: 10 }); yield 2; pop('wheel', [[-.7, .12], [.7, .12]], f.orbit(), {}); yield 3.4; flock(20, .08, HOOK, 4.4, { fire: f.peck(), every: 5, cap: true }); yield quiet(6);
    pop('seraph', [[-.48, .16], [.48, .16]], f.wings(), { cap: true, stay: 9 }); yield 4; both(12, .1, ARC, 3, { cap: true }); yield 3; ice(15, .7); pop('lens', [[-.5, .2], [.5, .34]], f.lens(), { cap: true, stay: 10, gap: .6 }); yield 2.4; pop('prism', [[0, .1], [-.75, .32], [.75, .14]], f.facet(), { cap: true }); yield quiet(9); yield 1.2;
  };

  /* ---- ACT 3: THE ARK ---- */
  const total = ARK.parts.length * ARK.len, wrecks = (e) => g.spawn('stump', e.x, e.y, { move: bolt(e.X, e.S), s: clamp(e.def.r / 26, .8, 2.2), wx: e.wx, wy: e.wy, z: e.z });
  const bang = (e) => { wrecks(e); if (e.type === 'tank') { const { x, y } = e; splash(g, x, y, 44); g.audio.play('ice'); g.after(.13, () => { for (const q of [...g.enemies]) if (q.alive && !q.ghost && !q.def.big && Math.hypot(q.x - x, q.y - y) < 135) g.hurt(q, 270, 2); }); } };
  const part = (type, X, s, o = {}) => { const p = S.deck(X, s); return g.spawn(type, p.px, p.py, { X, S: s, wx: p.x, wy: p.y, z: p.z, noRam: true, move: bolt(X, s, 0, o.k0), onDeath: bang, ...o }); };
  const inView = (s) => S.ark && S.deck(0, s).py < g.H / 2 + 60;
  const cruise = 74;

  function* gateOfEngines() {
    S.accel = 1.4; S.setAct(10); g.audio.music(null, 1.4); g.ui.banner('SOMETHING IS UP THERE', 'log'); yield 1.6; g.audio.music('ark'); S.targetSpeed = 330; S.arrive(); g.warn('THE ARK — IT DRANK THE SEA'); S.accel = 4; const gap = () => S.deck(0, 60).py - (g.H / 2 - 128);
    const T = [-205, -75, 75, 205].map((X, i) => part('thruster', X, 60, { armor: true, q: i, burn: .4, cap: i % 2 === 0, onDeath: (e) => { bang(e); g.rc.addShake(.9); if (T.some((t) => t.alive)) g.ui.banner('ENGINE DOWN', 'ext'); } })); const max = T.reduce((a, t) => a + t.max, 0);
    // One bar for all four engines.
    const bar = g.boss = { name: 'THE ARK', phase: 0, phases: 1, tl: 48, max, alive: true, get hp() { return T.reduce((a, t) => a + (t.alive ? t.hp : 0), 0); } };
    yield () => { S.targetSpeed = clamp(gap() * 1.5, 0, 330); return gap() < 5; }; S.targetSpeed = 0; T.forEach((t) => { t.armor = false; }); g.audio.play('roar');
    const live = () => T.filter((t) => t.alive), noz = (t) => [t.x, t.y - 74 * t.k];
    const co = g.run((function* () { for (let k = 0; ; k++) {
      // the exhaust itself is the weapon: pairs of engines throttle up while the others spit
      const set = [[0, 3], [1, 2], [0, 2], [1, 3]][k % 4].map((i) => T[i]).filter((t) => t.alive); for (const t of set) { t.burn = 1; t.boost = 2; g.beam(t, 0, -70 * t.k, DOWN, { warm: 1.1, hold: 1.7, w: 62, col: [.35, .6, 1.3] }); }
      for (let i = 0; i < 9; i++) { for (const t of live()) if (!set.includes(t) && i % 3 === 0) { const [x, y] = noz(t); g.fan(x, y, DOWN + Math.sin(i + k) * .5, g.n(5), 1.5, 128, ORB, PINK); g.audio.play('eshotL'); } yield .3; } set.forEach((t) => { t.burn = .45; });
      for (let i = 0; i < 8; i++) { const L = live(); if (!L.length) return; const t = L[i % L.length], [x, y] = noz(t); g.fan(x, y, g.aim(x, y), g.n(3), .34, 175, NEEDLE, VIOLET); if (i % 2) g.ring(x, y, i * .3, g.n(8), 104, ORB, BLUE); g.audio.play('eshot'); yield .3; } yield .5; } })());
    let last = g.stats.time; yield () => { bar.tl -= g.stats.time - last; last = g.stats.time; return !live().length || bar.tl <= 0; }; co.done = true; g.boss = null; g.beams.forEach((b) => { b.dead = true; }); g.clearBullets(!live().length);
    if (!live().length) { g.slow(.25, .8); g.rc.flash(.7, .8, 1.2); g.rc.addShake(1.3); g.rc.shock(0, S.deck(0, 60).py, .08); g.audio.play('bomb'); g.ui.banner('SHE IS DRIFTING', 'ext'); } else live().forEach((t) => { t.armor = true; t.burn = .25; t.def.big && (t.stay = true); });
    yield 1.4;
  }

  function* overTheArk() {
    const at = (i, y) => i * ARK.len + ARK.len / 2 + y, list = [], add = (i, type, X, y, o) => list.push([at(i, y), type, X, o]), two = (i, type, X, y, o) => { add(i, type, X, y, o); add(i, type, -X, y, o); };
    two(0, 'gun', 140, 150, { fire: f.gun() }); add(0, 'silo', 0, 226, { fire: f.silo(), cap: true });
    for (const y of [-190, -30, 130]) { two(1, 'tank', 78, y); two(1, 'tank', 218, y); } two(1, 'gun', 148, -110, { fire: f.gun() }); two(1, 'gun', 148, 50, { fire: f.gun() }); add(1, 'gun', 0, 220, { fire: f.flak(), cap: true });
    two(2, 'gun', 262, -110, { fire: f.gun() }); add(2, 'dish', 0, -90, { fire: f.sweep(), sv: .42, cap: true }); two(2, 'gun', 262, 40, { fire: f.flak() }); two(2, 'silo', 262, 130, { fire: f.silo() }); add(2, 'gun', 0, 120, { fire: f.gun() });
    two(3, 'gate', 190, -140, {}); two(3, 'gate', 190, 110, {}); two(3, 'gun', 104, -10, { fire: f.gun() }); add(3, 'silo', 0, 210, { fire: f.silo(), cap: true });
    add(4, 'gun', 0, -170, { fire: f.flak() }); two(4, 'gun', 44, 0, { fire: f.gun() }); add(4, 'dish', 0, 150, { fire: f.sweep(), sv: -.46, cap: true }); two(4, 'silo', 276, 0, { fire: f.silo() });
    add(5, 'cannon', 0, -110, { fire: f.cannon(), cap: true }); two(5, 'cannon', 190, 60, { fire: f.cannon() }); add(5, 'cannon', 0, 200, { fire: f.cannon(), cap: true }); two(5, 'gun', 100, 130, { fire: f.gun() });
    two(6, 'dish', 262, -110, { fire: f.sweep(), sv: .4 }); add(6, 'silo', 0, -40, { fire: f.silo(), cap: true }); two(6, 'gun', 262, 40, { fire: f.flak() }); two(6, 'gun', 262, 130, { fire: f.gun() }); add(6, 'gun', 0, 130, { fire: f.flak() });
    two(8, 'gun', 120, -190, { fire: f.gun() }); two(8, 'gun', 88, -20, { fire: f.flak() }); add(8, 'silo', 0, -110, { fire: f.silo(), cap: true });
    list.sort((a, b) => a[0] - b[0]);
    const crew = g.run((function* () { for (const [s, type, X, o] of list) { if (!inView(s)) yield () => !S.ark || inView(s); if (!S.ark) return; const e = part(type, X, s, { ...o }); if (type === 'gate') { e.co = null; g.run((function* () { yield* f.gate(X > 0 ? -1 : 1)(e); })()); } if (o?.sv) { e.sw = X > 0 ? -.9 : X < 0 ? .9 : -.8 * Math.sign(o.sv); if (X > 0) e.sv = -Math.abs(e.sv); } } })());
    // Air cover, tied to how far along the hull we are
    const reach = (i, y = 0) => () => !S.ark || S.deck(0, at(i, y)).py < g.H / 2; S.accel = .9; S.targetSpeed = cruise;
    yield reach(1, 60); both(10, .12, DIVE, 3.3, { cap: true }); yield reach(2, 0); flock(16, .09, HOOK, 4.6, { fire: f.peck(), cap: true }); yield reach(2, 200); pop('wheel', [[-.4, .12], [.4, .12]], f.orbit(40), { cap: true }); yield reach(4, -60); both(12, .1, ARC, 3.1, { cap: true }); yield reach(4, 200); pop('prism', [[-.6, .14], [.6, .14]], f.facet(), { cap: true });
    yield reach(6, -100); flock(18, .08, flip(HOOK), 4.4, { fire: f.peck(), every: 5, cap: true }); yield reach(6, 160); pop('seraph', [[0, .16]], f.wings(), { cap: true, stay: 7 });
    /* The bridge: four generators keep its shield up. */
    yield () => inView(at(7, -160)); const br = part('bridge', 0, at(7, 0), { armor: true, fire: f.tower(), cap: true, onDeath: (e) => { bang(e); g.ui.banner('BRIDGE DESTROYED', 'ext'); g.rc.flash(1, .7, .3); g.slow(.25, .8); for (let i = 0; i < 14; i++) g.fx.blast(e.x + rand(-90, 90), e.y + rand(-70, 70), rand(30, 70), { delay: i * .07 }); } });
    const gens = [[215, -120], [-215, -120], [195, 110], [-195, 110]].map(([X, y]) => part('gen', X, at(7, y), { to: br })); two(7, 'gun', 60, -230, { fire: f.gun() });
    const guard = g.run((function* () { yield () => gens.every((q) => !q.alive); if (br.alive) { br.armor = false; g.ui.banner('SHIELD DOWN', 'ext'); g.audio.play('breakEnd'); g.rc.shock(br.x, br.y, .05); } })());
    yield () => S.deck(0, at(7, 0)).py < g.H / 2 - 170; S.accel = 2; S.targetSpeed = 0; let t = 0; yield () => (t += 1 / 60) > 26 || !br.alive; if (!br.alive) yield 1.2; S.accel = .8; S.targetSpeed = cruise + 20; yield 3; guard.done = true;
    yield reach(8, 60); both(12, .1, ARC, 3, { fire: f.peck(), cap: true }); yield () => !S.ark || S.deck(0, total).py < 60; crew.done = true; S.targetSpeed = 300; yield 2;
  }

  if (!toBoss) { yield* orbit(); yield* gateOfEngines(); yield* overTheArk(); }

  /* ---- BOSS ---- */
  g.audio.music(null, 1.5); S.setAct(11); S.u.uTeth.value = -1e9; S.targetSpeed = 210; yield 2.6; g.warn('ZIZ — THE BIRD THAT COVERS THE SUN', true); yield 3.2; g.audio.music('boss3'); yield* ziz(g); yield 1;
}

/* ================= BOSS ================= */
function* ziz(g) {
  const HP = [6800, 7800, 8200, 12000], TL = [46, 46, 44, 56], NAME = ['PLUMAGE', 'TWO DARK SUNS', 'HALL OF MIRRORS', 'THE LAST SKY'], top = g.H / 2;
  const e = g.spawn('ziz', 0, top + 260, { hp: HP[0], armor: true, noRam: true, z: 0, s: 1.7 }); g.boss = e; Object.assign(e, { name: 'ZIZ', phase: 0, phases: 4, tl: TL[0], tx: 0, ty: 0, oo: .1, size: 1, open: .05 });
  e.move = (e, dt) => { const k = clamp(e.t / 3.4, 0, 1), s = k * k * (3 - 2 * k); e.open = damp(e.open, e.oo, 3.2, dt); e.beat = damp(e.beat || 0, 0, 4, dt); if (k < 1) { e.y = lerp(top + 260, top - 165, s); e.s = lerp(1.7, 1, s); e.z = lerp(120, 0, s); } else if (!e.blink) { e.s = damp(e.s, 1, 8, dt); e.x = damp(e.x, e.tx + Math.sin(e.t * .5) * 26, 1.4, dt); e.y = damp(e.y, top - 165 + e.ty + Math.sin(e.t * 1.4) * 6, 1.4, dt); } };
  yield 3; e.oo = 1; g.audio.play('roar'); g.rc.addShake(1); g.rc.shock(0, top - 165, .07, .9); g.rc.flash(.8, .5, .2); yield 1.2; g.ui.banner(NAME[0], 'phase'); e.armor = e.noRam = false;

  let next = false; e.onZero = () => { if (e.phase >= 3) return false; e.hp = 1; e.armor = true; next = true; return true; };
  const wells = [];
  const PH = [
    function* () { for (let k = 0; ; k++) { const s = k % 2 ? 1 : -1; e.oo = 1; yield .5;
      // feathers come loose one by one, hang, then strike
      for (let i = 0; i < 9; i++) { e.lit = s > 0 ? i : 8 - i; for (const p of feathers(e, e.t).slice(0, 18)) if (p[5]) { const [x, y] = tip(e, p); for (let j = 0, n = g.n(2.4); j < n; j++) g.shoot(x, y, p[2] + Math.PI / 2 + (j - (n - 1) / 2) * .3, 120, NEEDLE, VIOLET, { to: 4, acc: 130, hold: 1.25, to2: 215, acc2: 260, aim: true }); } g.audio.play('eshot'); yield .23; } e.lit = -1; yield 1;
      // wing beats: crescents with a doorway that swaps sides
      for (let b = 0; b < 4; b++) { e.oo = .55; e.beat = -.5; yield .32; e.oo = 1; e.beat = .4; const gap = (b % 2 ? 1 : -1) * s * .42, n = g.n(17); for (let r = 0; r < 2; r++) for (let i = 0; i < n; i++) { const u = (i / (n - 1)) * 2 - 1; if (Math.abs(u - gap) < .17) continue; g.shoot(e.x + u * 118, e.y - 30 + Math.abs(u) * 26, DOWN + u * .62, 122 + r * 26 + Math.abs(u) * 18, r ? ORB : DART, r ? PINK : BLUE); } g.audio.play('eshotL'); g.audio.play('launch', 4); g.rc.addShake(.25); yield .62; } yield 1; } },
    function* () { e.oo = .7; const mk = (q) => { const w = g.spawn('lens', e.x, e.y, { armor: true, noRam: true, ghost: true, extra: true, hp: 1e9, s: .1, move: (w, dt) => { w.s = damp(w.s, w.end ? 0 : 1.15, 3, dt); const a = e.t * .5 + (q > 0 ? 0 : Math.PI); w.x = damp(w.x, Math.cos(a) * 128, 3, dt); w.y = damp(w.y, top - 330 + Math.sin(a) * 58, 3, dt); w.well.x = w.x; w.well.y = w.y; w.well.f = 2.5 * Math.min(1, w.s); if (w.end && w.s < .08) w.alive = false; } }); w.well = { x: e.x, y: e.y, f: 0, r: 175 }; wells.push(w); return w; };
      for (let k = 0; ; k++) { mk(1); mk(-1); g.wells = wells.map((w) => w.well); g.audio.play('charge'); yield 1.1;
        for (let i = 0; i < 15; i++) { g.ring(e.x, e.y, i * .19, g.n(13), 128, i % 2 ? ORB : NEEDLE, i % 2 ? BLUE : VIOLET); if (i % 3 === 2) g.fan(e.x, e.y - 90, g.aim(e.x, e.y - 90), g.n(3), .3, 190, NEEDLE, PINK); g.audio.play('eshotL'); yield .56; }
        // collapse: each sun throws back what it swallowed
        for (const w of wells) { w.boost = 3; } g.audio.play('charge'); yield .7; for (const w of wells) { for (let i = 0; i < 3; i++) g.ring(w.x, w.y, i * .13, g.n(11), 95 + i * 32, i % 2 ? DART : ORB, RED); g.rc.shock(w.x, w.y, .05); w.end = true; } g.wells = null; wells.length = 0; g.audio.play('boomM'); g.rc.addShake(.5); yield 2.3; } },
    function* () { for (let k = 0; ; k++) {
      // blink about; everything thrown at the walls comes back
      const X = [-105, 105, 0][k % 3]; g.audio.play('warp'); e.blink = true; e.armor = true; for (let i = 0; i < 12; i++) { e.s = 1 - (i + 1) / 12; yield 1 / 60; } g.ring(e.x, e.y, rand(1), g.n(14), 118, ORB, BLUE); g.fx.spawn(3, e.x, e.y, 3, 0, 0, 0, 40, 200, .4, 1.2, .8, .4); e.tx = e.x = X; e.y = top - 165 - (k % 2) * 22; yield .22; for (let i = 0; i < 12; i++) { e.s = (i + 1) / 12; yield 1 / 60; } e.blink = false; e.armor = next; e.flash = 1; g.audio.play('warp'); g.rc.shock(e.x, e.y, .03);
      for (let i = 0; i < 8; i++) { for (const q of [-1, 1]) for (let j = 0, n = g.n(3); j < n; j++) g.shoot(e.x + q * 60, e.y - 10, DOWN + q * (.55 + i * .10 + j * .05), 172, DART, j % 2 ? VIOLET : PINK, { bounce: 2 }); g.audio.play('eshot'); yield .19; } yield .45;
      if (k % 3 === 2) { for (let i = 0; i < 5; i++) { e.lit = i * 2; g.fan(e.x, e.y - 70, g.aim(e.x, e.y - 70), g.n(5), .8, 140 + i * 12, i % 2 ? BIG : ORB, i % 2 ? VIOLET : RED); g.audio.play('eshotL'); yield .36; } e.lit = -1; yield 1.2; } } },
    function* () { e.ty = -8; e.tx = 0; e.oo = 1; g.stage.targetSpeed = 420; for (let k = 0; ; k++) { const s = k % 2 ? 1 : -1;
      // the light itself: a slow wheel of beams with rings to thread between them
      const n = 5, a0 = DOWN + TAU / n / 2; for (let i = 0; i < n; i++) g.beam(e, 0, 0, a0 + (i / n) * TAU, { warm: 1.4, hold: 6.4, w: 26, av: s * .27, col: [1, .5, .10] }); e.boost = 3; yield 1.6;
      for (let i = 0; i < 12; i++) { const m = g.n(11); g.ring(e.x, e.y, i * .5 * TAU / m, m, 106, i % 2 ? ORB : RING, i % 2 ? BLUE : VIOLET); if (i % 3 === 0) g.fan(e.x, e.y - 90, g.aim(e.x, e.y - 90), 1, 0, 185, BIG, RED); g.audio.play('eshotL'); yield .52; } yield .9;
      // falling plumage: a curtain of drifting feathers with a lane that wanders
      for (let i = 0; i < 26; i++) { const gap = Math.sin(i * .30 + k) * 130; for (let j = 0, m = g.n(6); j < m; j++) { const x = -235 + ((j + (i % 2) * .5) / m) * 470; if (Math.abs(x - gap) > 54) g.shoot(x, top + 8, DOWN + Math.sin(i * .7 + j) * .10, 138, NEEDLE, j % 2 ? VIOLET : PINK); } if (i % 6 === 5) { for (const p of feathers(e, e.t).slice(0, 18).filter((_, q) => q % 3 === 0)) { const [x, y] = tip(e, p); g.shoot(x, y, g.aim(x, y), 150, ORB, BLUE); } g.audio.play('eshotL'); } if (i % 2) g.audio.play('eshot'); yield .24; } yield 1.5; } },
  ];
  while (e.alive) {
    next = false; e.tl = TL[e.phase]; let last = g.stats.time; const co = g.run(PH[e.phase]());
    yield () => { e.tl -= g.stats.time - last; last = g.stats.time; if (e.tl <= 0 && !next && e.alive) { if (e.phase < 3) next = true; else { e.armor = false; e.hp = Math.min(e.hp, 1); g.hurt(e, 10); } } return next || !e.alive; };
    co.done = true; g.wells = null; wells.forEach((w) => { w.end = true; }); wells.length = 0; e.lit = -1; e.blink = false; g.beams.forEach((b) => { b.dead = true; }); if (!e.alive) break;
    e.armor = true; e.locks = 0; g.player.locks = g.player.locks.filter((q) => q !== e); e.oo = .15; g.clearBullets(true); g.slow(.25, .5); g.rc.shock(e.x, e.y, .055); g.rc.addShake(1); g.rc.flash(.7, .45, .15); g.audio.play('boomL'); for (let i = 0; i < 10; i++) g.fx.blast(e.x + rand(-130, 130), e.y + rand(-70, 70), rand(26, 60), { delay: i * .09, ring: i % 4 === 0 });
    g.item('cap', e.x - 40, e.y, -60, 100); g.item('cap', e.x + 40, e.y, 60, 100); e.phase++; e.max = HP[e.phase] * g.diff.hp * g.lvl.hp; e.tx = 0; yield .9; e.oo = 1; g.audio.play('roar'); g.ui.banner(NAME[e.phase], 'phase'); for (let i = 0; i < 20; i++) { e.hp = e.max * (i + 1) / 20; yield .04; } e.armor = false;
  }
  // Finale: she burns up like a dawn, and everything the Ark took goes back down as rain.
  g.boss = null; g.clearBullets(true); const { x, y } = e, w = g.spawn('ziz', x, y, { armor: true, noRam: true, extra: true, hp: 1e9, s: 1, open: 1 });
  w.move = (w, dt) => { w.open = 1 + w.t * .06; w.beat = Math.sin(w.t * 30) * .08; w.boost = 1 + w.t; w.x = x + Math.sin(w.t * 60) * 4; w.y = y + w.t * 9; w.s = 1 - w.t * .05; w.flash = Math.random() < .15 ? .4 : w.flash; if (w.t > 3.6) w.alive = false; };
  g.slow(.2, 1.1); for (let i = 0; i < 30; i++) { const X = x + rand(-190, 190), Z = y + rand(-100, 110); g.fx.blast(X, Z, rand(30, 80), { ring: i % 3 === 0 }); if (i % 4 === 0) { g.audio.play('boomL'); g.rc.addShake(.9); g.rc.shock(X, Z, .035); } yield .1; }
  g.rc.flash(2, 1.6, 1.1); g.rc.addShake(1.5); g.rc.shock(x, y, .1, 1); g.audio.play('bomb'); g.audio.play('flood'); g.rumble(1, 1400); splash(g, x, y, 240); for (let i = 0; i < 16; i++) g.fx.blast(x + rand(-220, 220), y + rand(-130, 130), rand(70, 130), { delay: i * .05 });
  g.stage.wet = 1; g.stage.setAct(8); g.stage.targetSpeed = 120; g.audio.music(null, 3); g.cut = { x: 0, y: -60, boost: 0 };
  for (let i = 0; i < 90; i++) { for (let j = g.fx.n(9); j--;) g.fx.spawn(5, rand(-420, 420), top + rand(0, 160), rand(-300, 40), rand(-10, 10), -rand(380, 620), -40, rand(5, 11), 2, rand(1.4, 2.2), .25, .75, 1.3, .1); if (i === 24) g.ui.banner('RAIN, EVERYWHERE', 'ext'); yield .055; } yield 1;
}
