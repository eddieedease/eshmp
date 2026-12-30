import { clamp, damp, rand, TAU, angDiff, Co, pick } from '../core/util.js';
import { FIELD_W } from '../render/renderer.js';
import { SpriteBatch, TextBatch, FX, FX_FRAG, BULLET_FRAG } from '../render/sprites.js';
import { Particles } from '../render/particles.js';
import { Bullets } from './bullets.js';
import { Player } from './player.js';
import { ENEMIES, path } from './enemies.js';
import { campaign, LEVELS } from './campaign.js';

export const DIFFS = {
  novice: { name: 'NOVICE', lives: 5, spd: 0.78, dens: 0.75, hp: 0.8, mult: 1 },
  arcade: { name: 'ARCADE', lives: 4, spd: .96, dens: 1.15, hp: .95, mult: 1.5 },
  unlimited: { name: 'UNLIMITED', lives: 3, spd: 1.2, dens: 1.8, hp: 1.15, mult: 2.5 },
};

// Re-trigger only once the last flash has faded: sustained fire flickers instead of bleaching the model.
const flashFor = (e, silent) => (e.def.big ? .16 : e.def.size > 40 ? .24 : silent ? .25 : .5);

export class Game {
  constructor(rc, stage, models, audio, ui, save) {
    Object.assign(this, { rc, stage, models, audio, ui, save });
    this.fx = new Particles(rc); rc.scene.add(this.fx.mesh);
    this.sb = new SpriteBatch(3600, FX_FRAG, { order: 20 }); this.st = new SpriteBatch(700, FX_FRAG, { order: 42 });
    this.bb = new SpriteBatch(2600, BULLET_FRAG, { order: 40 }); this.text = new TextBatch(45);
    rc.scene.add(this.sb.mesh, this.st.mesh, this.bb.mesh, this.text.mesh);
    this.diff = DIFFS.arcade; this.bul = new Bullets(); this.active = false; this.time = 0; this.input = null; this.lvl = LEVELS[0]; this.lvlI = 0; this.clear();
    this.player = new Player(this);
  }
  get H() { return this.rc.fieldH; }
  clear() {
    this.enemies = []; this.shots = []; this.missiles = []; this.items = []; this.chunks = []; this.beams = []; this.cos = []; this.bul.n = 0; this.boss = null; this.ts = 1; this.slowT = 0; this.slowV = 1; this.fx.clear(); this.text.live.length = 0; this.text.dtAcc = 0;
    this.score = 0; this.shown = 0; this.nextExtend = 0; this.tut = null; this.resetStats(); this.bossMusic = false; this.rushT = 0; this.audio.rate(1); this.over = false; this.done = false; this.nCap = 0; this.nCarrier = 0; this.wind = 0; this.pull = null; this.wells = null; this.cut = null; this.ui?.tally?.();
  }
  resetStats() { this.stats = { kills: 0, spawned: 0, maxLock: 0, deaths: 0, bombs: 0, banked: 0, breaks: 0, graze: 0, shards: 0, time: 0 }; }
  start(diff, credits = 3, from = null) {
    this.diff = DIFFS[diff] || DIFFS.arcade; this.diffKey = diff; this.clear(); this.cheat = !!from; this.lvlI = from?.level || 0; this.lvl = LEVELS[this.lvlI]; this.credits = credits; this.player.reset(); this.active = true; this.nextExtend = 3e6;
    this.run(campaign(this, this.lvlI, from?.boss));
  }
  continue_() { this.credits--; this.score = 0; this.over = false; const l = this.player.lv; this.player.reset(); Object.assign(this.player.lv, { shot: Math.max(2, l.shot), lock: Math.max(2, l.lock), wing: Math.max(2, l.wing) }); this.clearBullets(false); }
  stop() { this.active = false; this.clear(); }
  gameOver() { this.over = true; this.ui.gameOver(); }
  finish() { this.done = true; this.ui.results(); }

  run(gen) { const c = new Co(gen); this.cos.push(c); return c; }
  warn(name, big) { this.audio.play('warning'); this.ui.warning(name, big); this.rumble(.5, 500); }
  after(t, fn) { this.run((function* () { yield t; fn(); })()); }
  slow(v, t) { this.slowV = v; this.slowT = t; }
  rumble(p, ms) { this.input?.rumble(p, ms); }
  n(v) { return Math.max(1, Math.round(v * this.diff.dens * this.lvl.dens)); }

  /* ---- Spawning ---- */
  spawn(type, x, y, o = {}) {
    const def = ENEMIES[type];
    const e = { type, def, x, y, vx: 0, vy: 0, t: 0, hp: (o.hp || def.hp) * this.diff.hp * this.lvl.hp, rot: 0, roll: 0, flash: 0, locks: 0, lockT: 0, alive: true, hitR: def.r, seed: Math.random() * 99, boost: 0, ...o };
    e.max = e.hp; if (o.fire) e.co = new Co(o.fire(e)); if (def.init) def.init(e, this);
    this.enemies.push(e); if (!e.extra) this.stats.spawned++; return e;
  }
  item(kind, x, y, vx = 0, vy = 0) { if (kind === 'sh' && this.items.length > 420) { this.stats.shards++; this.score += 100; return; } this.items.push({ kind, x: clamp(x, -225, 225), y, vx, vy, t: 0, s: Math.random() * 9, dud: this.player?.bombT > 0 }); }

  /* ---- Bullet helpers for patterns ---- */
  aim(x, y) { return Math.atan2(this.player.y - y, this.player.x - x); }
  canFire(e) { return e.alive && !e.ghost && e.y < this.H / 2 - 4 && (e.def.big || (e.y > -this.H * 0.22 && Math.hypot(e.x - this.player.x, e.y - this.player.y) > 70)) && Math.abs(e.x) < 250; }
  shoot(x, y, a, s, type, col, o) { const k = this.diff.spd; if (o) { o = { ...o }; if (o.to !== undefined) o.to *= k; if (o.to2) o.to2 *= k; } this.bul.add(x, y, a, s * k, type, col, o); }
  fan(x, y, a, n, spread, s, type, col, o) { for (let i = 0; i < n; i++) this.shoot(x, y, a + (n > 1 ? (i / (n - 1) - 0.5) * spread : 0), s, type, col, o); }
  ring(x, y, a, n, s, type, col, o) { for (let i = 0; i < n; i++) this.shoot(x, y, a + (i / n) * TAU, s, type, col, o); }
  beam(e, ox, oy, a, { warm = 1, hold = 1.5, w = 26, av = 0, col = [1, .12, .3], len = 1100, follow = true } = {}) { const b = { e, ox, oy, a, t: 0, warm, hold, w, av, col, len, follow }; this.beams.push(b); this.audio.play('charge'); return b; }

  clearBullets(score) {
    const b = this.bul; for (let i = 0; i < b.n; i++) { if (i % 2 === 0 || b.n < 200) this.fx.spawn(4, b.x[i], b.y[i], 4, 0, 0, 0, 5, 14, .22, ...b.col[i], 1); if (score && i < 500) this.item('sh', b.x[i], b.y[i], 0, 60); }
    b.n = 0; this.beams.forEach((q) => { if (!q.keep) q.dead = true; });
  }
  clearNear(x, y, r) { const b = this.bul; for (let i = b.n - 1; i >= 0; i--) if (Math.hypot(b.x[i] - x, b.y[i] - y) < r) { this.item('sh', b.x[i], b.y[i]); b.kill(i); } }
  damageAll(d) { for (const e of [...this.enemies]) if (e.alive && e.y < this.H / 2 + 20) this.hurt(e, d, 1, true); }

  addScore(v, mult, x, y, big) {
    const pts = Math.round((v * mult * (big ? 1 + this.player.brk * .25 : [1, 2, 4][this.player.brk]) * this.diff.mult) / 10) * 10; this.score += pts;
    if (mult >= 4) this.text.pop(pts >= 1e6 ? (pts / 1e6).toFixed(1) + 'M' : String(pts), x, y, clamp(11 + mult * .35, 12, 30), mult >= 20 ? [1, .45, .15] : [1, .85, .5], .75);
    if (this.score >= this.nextExtend) { this.nextExtend = this.nextExtend < 1e7 ? 1e7 : this.nextExtend * 2.5; this.player.lives++; this.audio.play('extend'); this.ui.banner('EXTEND', 'ext'); }
  }
  hurt(e, d, mult = 1, silent) {
    if (!e.alive) return;
    if (e.link && !e.armor) { const h = e.link, a = h.armor; if (e.flash < .03) e.flash = .3; h.armor = h.shut; this.hurt(h, d * .7, mult, silent); if (h.alive) h.armor = a; return; } // worm segments pass damage to the head
    if (e.armor) { e.flash = Math.max(e.flash, .12); return; }
    e.hp -= d; if (e.flash < .03) e.flash = flashFor(e, silent); if (mult > 1) e.mult = Math.max(e.mult || 1, mult);
    if (e.hp <= 0) this.kill(e, mult);
  }
  kill(e, mult = 1) {
    if (!e.alive) return;
    if (e.onZero && e.onZero(e)) return; // bosses intercept to change phase
    e.alive = false; e.co = null; const d = e.def, sz = d.size; if (!e.extra) this.stats.kills++; this.player.addGauge(d.gauge * (1 + Math.min(mult, 40) * .02));
    this.addScore(d.score, d.big ? 1 + mult / 12 : mult, e.x, e.y, d.big); // bosses pay softer volley and Mayhem bonuses, or one kill would decide the run
    this.fx.blast(e.x, e.y, sz, { ring: sz > 16 });
    const n = Math.min(60, d.shards + ((mult / 4) | 0)); for (let i = 0; i < n; i++) { const a = rand(TAU), v = rand(20, 60 + sz * 3); this.item('sh', e.x + Math.cos(a) * sz * .4, e.y + Math.sin(a) * sz * .4, Math.cos(a) * v, Math.sin(a) * v + 40); }
    for (let i = Math.min(16, (sz / 7) | 0); i--;) { const a = rand(TAU), v = rand(60, 260); if (this.chunks.length < 150) this.chunks.push({ x: e.x, y: e.y, z: 0, vx: Math.cos(a) * v, vy: Math.sin(a) * v, vz: rand(-60, 160), r: rand(TAU), rv: rand(-9, 9), p: rand(TAU), pv: rand(-9, 9), t: 0, s: rand(.4, .7) + sz / 130 }); }
    if (this.player.bombT <= 0 && ((e.cap && (d.size > 40 || ++this.nCarrier % 3 === 1)) || (!d.big && ++this.nCap % 70 === 0))) this.item('cap', e.x, e.y, 0, 60);
    this.audio.play(sz > 55 ? 'boomL' : sz > 24 ? 'boomM' : 'boomS', e.x / 240);
    if (sz > 30) { this.rc.shock(e.x, e.y, clamp(sz / 2200, .012, .05)); this.rc.addShake(clamp(sz / 90, .3, 1)); this.rumble(clamp(sz / 90, .3, 1), 220); this.clearNear(e.x, e.y, sz * 2.6); }
    if (sz > 55) { this.slow(.3, .35); this.rc.flash(.35, .22, .12); for (let i = 0; i < 9; i++) this.fx.blast(e.x + rand(-sz, sz), e.y + rand(-sz * .6, sz * .6), sz * rand(.35, .6), { delay: i * .07, ring: false }); }
    if (d.revenge && this.diffKey === 'unlimited' && this.canFire(e)) this.fan(e.x, e.y, this.aim(e.x, e.y), 2, .16, 150, 0, [1, .07, .42]);
    if (this.player.brk) this.clearNear(e.x, e.y, this.player.brk === 2 ? 150 : 80); // Mayhem: every kill turns nearby bullets into gold
    e.onDeath?.(e);
  }

  /** Mayhem draws a crowd: extra drones pour in from the sides as fuel for the second bar. */
  rush(dt) {
    const b = this.player.brk; if (!b || this.cut || (this.rushT -= dt) > 0) return; this.rushT = b === 2 ? .75 : 1.15; if (this.enemies.length > 60) return;
    const s = Math.random() < .5 ? -1 : 1, y = rand(.1, .3), P = [[s * 1.2, y], [s * .4, y + .16], [-s * .4, y + .1], [-s * 1.25, y + rand(-.1, .2)]];
    for (let i = 0; i < (b === 2 ? 12 : 9); i++) this.after(i * .07, () => this.spawn(this.lvl.rush, s * 290, this.H / 2 - y * this.H, { move: path(P, 2.6), extra: true }));
  }

  /* ---- Frame ---- */
  update(raw, inp) {
    this.stage.update(raw, this.active ? this.player.x : Math.sin(this.time * .3) * 120); this.time += raw;
    if (this.slowT > 0) { this.slowT -= raw; this.ts = damp(this.ts, this.slowV, 30, raw); } else {
      // Arcade-style slowdown under heavy bullet load: helps readability, feels right.
      const heavy = this.bul.n > 520 ? clamp(1 - (this.bul.n - 520) / 1600, .72, 1) : 1; this.ts = damp(this.ts, heavy, 6, raw); }
    let dt = raw * this.ts; const steps = dt > .02 ? 2 : 1; dt /= steps;
    if (this.active) for (let i = 0; i < steps; i++) { this.tick(dt, inp); inp = { ...inp, dx: 0, dy: 0, pBank: false }; }
    this.fx.update(raw * this.ts);
    { const b = this.active ? this.player.brk : 0, u = this.rc.mOut.uniforms; u.ca.value = damp(u.ca.value, [.01, .045, .08][b], 5, raw); u.sat.value = damp(u.sat.value, [1.08, 1.25, 1.4][b], 5, raw); }
  }
  /** Speed lines while boosting between levels. */
  streaks(dt, k) { if (k > .3) { this.rc.addShake(.02 * k); for (let i = this.fx.n(k * 2); i--;) this.fx.spawn(0, rand(-330, 330), this.H / 2 + 40, rand(-120, 40), 0, -rand(900, 1700), 0, 1.6, 1.2, .8, .8, .85, .9, .01, 0, 0, .09); } }
  tick(dt, inp) {
    const P = this.player, H = this.H; this.stats.time += dt;
    if (!this.over) for (const c of this.cos) c.step(dt); this.cos = this.cos.filter((c) => !c.done);
    if (this.tut) inp = this.tut.filter(inp, dt);
    if (this.cut) { const c = this.cut, v = (q) => clamp(q / 60, -.7, .7); inp = { ...inp, mx: v(c.x - P.x), my: v(c.y - P.y), dx: 0, dy: 0, shot: false, focus: false, pBank: false }; P.inv = Math.max(P.inv, .3); c.k = damp(c.k || 0, c.boost, 4, dt); this.streaks(dt, c.k); }
    if (P.dead <= 0 && !this.over) { P.x += this.wind * dt; if (this.pull) { const q = this.pull, d = Math.hypot(q.x - P.x, q.y - P.y) + 1; P.x += (q.x - P.x) / d * q.f * dt; P.y += (q.y - P.y) / d * q.f * dt; if (Math.random() < dt * 90) { const a = rand(TAU), R = rand(260, 420), l = .9; this.fx.spawn(5, q.x + Math.cos(a) * R, q.y + Math.sin(a) * R, 1, -Math.cos(a) * R / l, -Math.sin(a) * R / l, 0, 7, 2, l, .2, .7, 1, .01); } } }
    if (!this.over) P.update(dt, inp);
    this.rush(dt);
    // enemies
    for (const e of [...this.enemies]) {
      if (!e.alive) continue; e.t += dt; e.lockT += dt; e.flash = Math.max(0, e.flash - dt * 7); e.boost = Math.max(0, e.boost - dt * 3);
      const px = e.x; e.move?.(e, dt, this); e.def.tick?.(e, dt, this); if (!e.noRoll) e.roll = damp(e.roll, clamp((e.x - px) / dt / 260, -1, 1) * .8, 6, dt);
      e.co?.step(dt);
      const m = e.def.r + 70; if (!e.def.big && e.t > 1 && (e.y < -H / 2 - m || e.y > H / 2 + 320 || Math.abs(e.x) > 240 + m + 90)) { e.alive = false; e.gone = true; }
      if (e.alive && P.dead <= 0 && P.inv <= 0 && !e.noRam && this.touch(e, P.x, P.y, 2.5, .72)) P.hit();
    }
    // player shots
    for (let i = this.shots.length - 1; i >= 0; i--) {
      const s = this.shots[i]; s.x += s.vx * dt; s.y += s.vy * dt; let dead = s.y > H / 2 + 20 || Math.abs(s.x) > 262;
      if (!dead) for (const e of this.enemies) if (e.alive && !e.ghost && this.touch(e, s.x, s.y, s.r + 3, 1)) { dead = true; this.hurt(e, s.dmg); this.audio.play('hit'); if (Math.random() < .5) this.fx.sparks(s.x, s.y + 6, 2, 220, 1.4, .22, [1.3, .8, .35], -Math.PI / 2, 2.6); this.fx.spawn(4, s.x, s.y + 8, 4, 0, 0, 0, 5, 13, .09, 1, .6, .25, 1); break; }
      if (dead) { this.shots[i] = this.shots[this.shots.length - 1]; this.shots.pop(); }
    }
    this.tickMissiles(dt); this.bul.update(dt, H, P.x, P.y, this.gravity());
    // bullets vs player
    if (P.dead <= 0) { const b = this.bul; for (let i = b.n - 1; i >= 0; i--) { const dx = b.x[i] - P.x, dy = b.y[i] - P.y, q = dx * dx + dy * dy, r = b.radius(i) + 2.2; if (q < r * r) { if (P.inv <= 0) { b.kill(i); P.hit(); break; } } else if (!b.gz[i] && q < (r + 15) ** 2) { b.gz[i] = 1; this.stats.graze++; P.addGauge(.0035); this.score += 50; this.fx.sparks(b.x[i], b.y[i], 1, 160, 1.2, .2, [1, 1, 1.2]); this.audio.play('graze'); } } }
    // beams
    for (const b of this.beams) {
      b.t += dt; if (b.follow && !b.e.alive) b.dead = true; if (b.t > b.warm + b.hold + .25) b.dead = true; if (b.t > b.warm * .6) b.a += b.av * dt;
      const o = b.e.t2 ? b.e.t2(b.ox, b.oy) : [b.e.x + b.ox, b.e.y + b.oy]; b.x = o[0]; b.y = o[1];
      if (b.t > b.warm && b.t < b.warm + b.hold && P.dead <= 0 && P.inv <= 0) { const dx = P.x - b.x, dy = P.y - b.y, c = Math.cos(b.a), s = Math.sin(b.a), l = dx * c + dy * s, k = Math.abs(-dx * s + dy * c); if (l > 0 && l < b.len && k < b.w * .3 + 2) P.hit(); }
      if (!b.on && b.t > b.warm) { b.on = true; this.audio.play('beam'); this.rc.addShake(.35); }
    }
    this.beams = this.beams.filter((b) => !b.dead);
    this.tickItems(dt);
    for (const c of this.chunks) { c.t += dt; c.x += c.vx * dt; c.y += c.vy * dt; c.z += c.vz * dt; c.vz -= 420 * dt; c.vy -= 60 * dt; c.r += c.rv * dt; c.p += c.pv * dt; if (Math.random() < dt * 9) this.fx.spawn(2, c.x, c.y, c.z, 0, 0, 0, 3, 8, .5, .06, .05, .05, 1); }
    this.chunks = this.chunks.filter((c) => c.t < 1.5); this.enemies = this.enemies.filter((e) => e.alive);
    this.text.dtAcc = (this.text.dtAcc || 0) + dt;
  }
  /** Everything bending bullets right now: scripted wells plus any living gravity lens. */
  gravity() { let w = this.wells; for (const e of this.enemies) if (e.type === 'lens' && e.alive && !e.ghost) (w = w === this.wells ? [...(w || [])] : w).push({ x: e.x, y: e.y, f: 2.1, r: 150 }); return w; }
  touch(e, x, y, r, k) {
    if (e.hits) { for (const h of e.hits) { const R = h[2] * k + r, dx = e.x + h[0] - x, dy = e.y + h[1] - y; if (dx * dx + dy * dy < R * R) return true; } return false; }
    const R = e.hitR * k + r, dx = e.x - x, dy = e.y - y; return dx * dx + dy * dy < R * R;
  }
  tickMissiles(dt) {
    for (let i = this.missiles.length - 1; i >= 0; i--) {
      const m = this.missiles[i]; if (m.delay > 0) { m.delay -= dt; m.x = this.player.x; m.y = this.player.y; continue; }
      m.t += dt; let e = m.e;
      if (!e || !e.alive) { m.e = e = null; let bd = 1e9; for (const q of this.enemies) if (q.alive && !q.armor && q.y < this.H / 2) { const d = (q.x - m.x) ** 2 + (q.y - m.y) ** 2; if (d < bd) { bd = d; m.e = e = q; } } }
      m.spd = Math.min(1150, m.spd + 1500 * dt); m.tr = (m.tr || 0) - dt; if (m.tr <= 0) { m.tr = .014; m.trail.push(m.x, m.y); if (m.trail.length > 24) m.trail.splice(0, 2); }
      if (e) { const want = Math.atan2(e.y - m.y, e.x - m.x), turn = (3 + m.t * m.t * 90) * dt; m.a += clamp(angDiff(m.a, want), -turn, turn) + Math.sin(m.t * 22 + m.w) * .6 * dt * Math.max(0, 1 - m.t * 2); }
      m.x += Math.cos(m.a) * m.spd * dt; m.y += Math.sin(m.a) * m.spd * dt;
      let dead = m.t > 3 || Math.abs(m.x) > 420 || Math.abs(m.y) > this.H;
      if (e && this.touch(e, m.x, m.y, 11, 1)) { dead = true; this.hurt(e, m.dmg, m.volley.n); this.fx.blast(m.x, m.y, 11, { ring: false }); this.audio.play('mhit'); }
      if (dead) { this.missiles[i] = this.missiles[this.missiles.length - 1]; this.missiles.pop(); }
    }
  }
  tickItems(dt) {
    const P = this.player, H = this.H, ok = P.dead <= 0;
    for (let i = this.items.length - 1; i >= 0; i--) {
      const q = this.items[i]; q.t += dt; const dx = P.x - q.x, dy = P.y - q.y, d = Math.hypot(dx, dy) + .01; let gone = false;
      if (q.kind === 'sh') { if (q.t > .42 && ok) { const s = 260 + q.t * 620; q.vx = damp(q.vx, (dx / d) * s, 12, dt); q.vy = damp(q.vy, (dy / d) * s, 12, dt); } else { q.vx *= 1 - 3 * dt; q.vy *= 1 - 3 * dt; } }
      else { q.vx = damp(q.vx, Math.sin(q.t * 1.6 + q.s) * 34, 2, dt); q.vy = damp(q.vy, -62, 2, dt); if (ok && d < 95) { q.vx = damp(q.vx, (dx / d) * 420, 9, dt); q.vy = damp(q.vy, (dy / d) * 420, 9, dt); } }
      q.x += q.vx * dt; q.y += q.vy * dt; if (q.kind !== 'sh') q.x = clamp(q.x, -222, 222);
      if (ok && d < (q.kind === 'sh' ? 20 : 26)) { gone = true; if (q.kind === 'sh') { this.stats.shards++; this.score += 100 * (1 + P.brk); if (!q.dud) P.addGauge(.0007); this.audio.play('shard'); } else P.capsule(); }
      if (q.y < -H / 2 - 30) gone = true; if (gone) { this.items[i] = this.items[this.items.length - 1]; this.items.pop(); }
    }
  }

  draw() {
    const m = this.models, s = this.sb, T = this.st, t = this.time; m.begin(); s.begin(); T.begin(); this.bb.begin(); this.text.begin();
    if (this.active) {
      this.stage.drawArk(m, t);
      for (const e of this.enemies) {
        if (e.def.air !== false && !e.ghost) s.push(e.x + 16, e.y - 22, -60, 0, e.def.r * 2.7, e.def.r * 2.5, FX.SHADOW, 0, 0, 0, 0, .28);
        const heat = e.max > 60 && e.hp < e.max * .35 ? (.35 + .35 * Math.sin(t * 24)) * (1 - e.hp / (e.max * .35)) + .1 : 0; e.def.draw(e, m, s, t, heat, this);
      }
      for (const c of this.chunks) m.push('chunk', c.x, c.y, c.z, c.r, c.p, c.s * (1 - c.t / 1.7), 0, 0, .8 * (1 - c.t), 1, c.p * .7);
      this.player.draw(m, s, t);
      for (const q of this.shots) s.push(q.x, q.y, 2, q.a, q.w, q.h, FX.BOLT, 0, ...q.c, .6);
      for (const q of this.missiles) { if (q.delay > 0) continue; const r = q.trail; let px = q.x, py = q.y; for (let i = r.length - 2, k = 1; i >= 0; i -= 2) { const dx = px - r[i], dy = py - r[i + 1], l = Math.hypot(dx, dy); k = (i + 2) / 26; s.push((px + r[i]) / 2, (py + r[i + 1]) / 2, 2, Math.atan2(dy, dx), l * 1.7, 9 * k + 1, FX.GLOW, 0, 1.9 * k, .5 * k, .1, 1); px = r[i]; py = r[i + 1]; } s.push(q.x, q.y, 3, q.a, 28, 9, FX.BOLT, 0, 1.4, .5, .15); }
      for (const q of this.items) { if (q.kind === 'sh') s.push(q.x, q.y, 1, q.s, 13, 13, FX.SHARD, q.s * 7, 1, .58, .12, 1); else s.push(q.x, q.y, 3, 0, 40, 40, FX.CAPSULE, q.s, .1, 1, .45, 1); }
      for (const b of this.beams) { const c = Math.cos(b.a), n = Math.sin(b.a), l = b.len; if (b.t < b.warm) { s.push(b.x + c * l / 2, b.y + n * l / 2, 4, b.a, l, 5, FX.TELL, 0, ...b.col, .3 + .7 * b.t / b.warm); s.push(b.x, b.y, 5, 0, 90 * (1 - b.t / b.warm) + 20, 90 * (1 - b.t / b.warm) + 20, FX.RING, .5, ...b.col); } else { const k = Math.min(1, (b.t - b.warm) * 12) * clamp((b.warm + b.hold + .25 - b.t) / .25, 0, 1); T.push(b.x + c * l / 2, b.y + n * l / 2, 7, b.a, l, b.w * k * (1 + .06 * Math.sin(t * 60)), FX.BEAM, 1, ...b.col); T.push(b.x, b.y, 7, 0, b.w * 3.4 * k, b.w * 3.4 * k, FX.GLOW, 0, ...b.col, 1.6); } }
      for (const e of this.enemies) if (e.locks > 0) { const k = 1 + 1.4 * Math.exp(-e.lockT * 16), sz = clamp(e.hitR * 2.3, 30, 92) * k; T.push(e.x, e.y, 6, (k - 1) * 1.4, sz, sz, FX.RETICLE, 0, 1, .42, .1, 1); if (e.locks > 1) this.text.str(String(e.locks), e.x + sz * .5 + 6, e.y + sz * .4, 15, 1, .75, .3, 1); }
      this.player.drawTop(T, t); this.bul.draw(this.bb);
      this.text.update(this.text.dtAcc || 0); this.text.dtAcc = 0;
    } else this.title?.(m, s, t);
    m.end(); s.end(t); T.end(t); this.bb.end(t); this.text.end(t);
  }
}
