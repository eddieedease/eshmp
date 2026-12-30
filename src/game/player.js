import { clamp, damp, rand, TAU, angDiff } from '../core/util.js';
import { FX } from '../render/sprites.js';
import { FIELD_W } from '../render/renderer.js';

/**
 * The power bar. It fills from left to right and lights one slot per segment.
 * BANK is the only button for it, so timing decides what you get: a bomb if you
 * press early, an upgrade if you wait, MAYHEM at the very end.
 */
export const SLOTS = [
  { id: 'bomb', name: 'BOMB', max: Infinity }, { id: 'shot', name: 'SHOT', max: 5 }, { id: 'lock', name: 'LOCK', max: 5 },
  { id: 'wing', name: 'WING', max: 4 }, { id: 'shield', name: 'SHIELD', max: 3 }, { id: 'mayhem', name: 'MAYHEM', max: Infinity },
];
export const SEG = 1 / SLOTS.length;
const GAIN = 2.6; // how quickly kills fill the bar
const MAYHEM = SLOTS.length - 1;
const MAYHEM_TIME = [0, 13, 14];
/** Lock-on field per level: lock capacity, full radius, seconds to open fully, seconds between locks. */
const LOCK = [
  { n: 12, r: 210, open: 0.85, gap: 0.042 }, { n: 18, r: 240, open: 0.7, gap: 0.032 }, { n: 26, r: 270, open: 0.56, gap: 0.024 },
  { n: 36, r: 300, open: 0.44, gap: 0.018 }, { n: 48, r: 335, open: 0.34, gap: 0.013 },
];
/** Ultimate lasers: x offset, width, damage per second. */
const BEAMS = [[0, 58, 900], [-62, 24, 380], [62, 24, 380]];
const GOLD = [1, 0.62, 0.16], HOT = [1, 0.32, 0.1];

export class Player {
  constructor(g) { this.g = g; this.reset(); }
  reset() {
    const g = this.g;
    this.lv = { shot: 1, lock: 1, wing: 0, shield: 0 };
    this.gauge = SEG; this.gauge2 = 0; this.brk = 0; this.brkT = 0; this.brkMax = 1; this.lastLit = 0; // every run opens with one bomb's worth
     this.autoT = 0;
    this.lives = g.diff.lives; this.dead = 0; this.inv = 3; this.fireT = 0; this.focusK = 0; this.lockR = 0; this.lockT = 0; this.locks = []; this.roll = 0; this.pods = [0, 1, 2, 3].map(() => ({ x: 0, y: 0 }));
    this.x = 0; this.y = -g.H / 2 - 60; this.intro = 1.1; this.shieldHit = 0; this.bombT = 0; this.pdx = this.pdy = 0;
  }
  /** Level in effect right now: Mayhem maxes the guns and lends the lock-on two levels. */
  eff(id) { const v = this.lv[id]; if (!this.brk) return v; return id === 'lock' ? Math.min(5, v + 2 * this.brk) : id === 'shot' ? 5 : id === 'wing' ? 4 : v; }
  /** Furthest slot the bar has reached that can still be bought, or -1. */
  get lit() { if (this.brk) return -1; for (let i = Math.min(MAYHEM, Math.floor(this.gauge / SEG + 1e-6) - 1); i >= 0; i--) if (SLOTS[i].max === Infinity || this.lv[SLOTS[i].id] < SLOTS[i].max) return i; return -1; }
  get lockStats() { return LOCK[this.eff('lock') - 1]; }
  get maxLocks() { return Math.round(this.lockStats.n * (this.brk ? 1.5 : 1)); }
  get dmg() { return this.brk === 2 ? 2.2 : this.brk ? 1.55 : 1; }

  update(dt, inp) {
    const g = this.g, H = g.H;
    this.inv = Math.max(0, this.inv - dt); this.shieldHit = Math.max(0, this.shieldHit - dt * 3);
    if (this.dead > 0) { this.dead -= dt; if (this.dead <= 0) this.respawn(); return; }
    if (this.intro > 0) { this.intro -= dt; this.y = damp(this.y, -H / 2 + 120, 5, dt); this.movePods(dt); return; }

    const foc = inp.focus; this.focusK = damp(this.focusK, foc ? 1 : 0, 14, dt);
    const sp = 330 - 165 * this.focusK; let dx = inp.mx * sp * dt, dy = inp.my * sp * dt;
    // Touch drag: cap the speed but carry the remainder over, so the ship always ends up where the finger asked.
    { const s = 1 - 0.3 * this.focusK, m = 2200 * dt; this.pdx += inp.dx * s; this.pdy += inp.dy * s; const l = Math.hypot(this.pdx, this.pdy); if (l > 0) { const k = Math.min(1, m / l); dx += this.pdx * k; dy += this.pdy * k; this.pdx *= 1 - k; this.pdy *= 1 - k; } }
    const ox = this.x; this.x = clamp(this.x + dx, -FIELD_W / 2 + 14, FIELD_W / 2 - 14); this.y = clamp(this.y + dy, -H / 2 + 46, H / 2 - 40);
    this.roll = damp(this.roll, clamp((this.x - ox) / Math.max(dt, 1e-4) / 330, -1, 1) * 0.62, 10, dt);
    this.movePods(dt);

    // Focus is purely lock-on: the guns stay silent while it is held.
    if (inp.shot && !foc) { this.fireT -= dt; while (this.fireT <= 0) { this.fireT += 0.058; this.fireWide(); } } else this.fireT = 0;
    this.updateLock(dt, foc);
    if (inp.pBank) this.bank();
    if (this.brk) {
      this.brkT -= dt; if (this.brkT <= 0) { this.endMayhem(); }
      else this.rampage(dt);
      if (Math.random() < dt * 60) g.fx.spawn(5, this.x + rand(-16, 16), this.y + rand(-18, 10), 3, 0, -90, 0, 5, 1, 0.5, 1.6, 0.35, 0.12, 1);
    }
    if (this.bombT > 0) { this.bombT -= dt; this.inv = Math.max(this.inv, 0.5); g.clearBullets(false); g.damageAll(420 * dt); }
  }
  movePods(dt) {
    const n = this.eff('wing'), k = this.focusK;
    const wide = [[-34, -8], [34, -8], [-58, -26], [58, -26]], tight = [[-15, 20], [15, 20], [-27, 9], [27, 9]];
    for (let i = 0; i < n; i++) { const p = this.pods[i]; p.x = damp(p.x || this.x, this.x + wide[i][0] * (1 - k) + tight[i][0] * k, 22, dt); p.y = damp(p.y || this.y, this.y + wide[i][1] * (1 - k) + tight[i][1] * k, 22, dt); }
  }
  shot(x, y, a, spd, dmg, w, h, c) { this.g.shots.push({ x, y, vx: Math.cos(a) * spd, vy: Math.sin(a) * spd, a, dmg: dmg * this.dmg, w, h, c, r: h * 0.5 }); }
  fireWide() {
    const L = this.eff('shot'), up = Math.PI / 2, n = [3, 4, 5, 7, 9][L - 1], sp = [0.26, 0.34, 0.44, 0.62, 0.8][L - 1], b = this.brk, c = b ? HOT : GOLD;
    for (let i = 0; i < n; i++) { const k = n > 1 ? (i / (n - 1)) * 2 - 1 : 0; this.shot(this.x + k * 13, this.y + 18 - Math.abs(k) * 10, up - k * sp * 0.5, 1050, 2.3, 34 + L * 2 + b * 10, 9 + L * 0.6 + b * 2, c); }
    for (let i = 0; i < this.eff('wing'); i++) { const p = this.pods[i], s = i % 2 ? 1 : -1; this.shot(p.x, p.y + 8, up - s * (0.05 + (i >> 1) * 0.1), 1050, 1.8, 28, 8, c); }
    this.g.audio.play('shot');
  }

  /* ---- Lock-on: hold to grow the field and paint targets, release to launch ---- */
  updateLock(dt, foc) {
    const g = this.g, S = this.lockStats, R = S.r * (this.brk ? 1.15 : 1);
    if (foc) {
      if (!this.wasFoc) g.audio.play('lockOpen');
      this.lockR = Math.min(R, this.lockR + (R / S.open) * (this.brk ? 1.4 : 1) * dt); this.lockT -= dt;
      this.locks = this.locks.filter((e) => e.alive);
      let guard = 0;
      while (this.lockT <= 0 && guard++ < 8) {
        this.lockT += S.gap * (this.brk ? 0.7 : 1);
        if (this.locks.length >= this.maxLocks) break;
        let best = null, bd = 1e9;
        for (const e of g.enemies) {
          if (!e.alive || e.y > g.H / 2 + 10 || e.y < -g.H / 2 || e.locks >= e.def.locks || e.armor) continue;
          const hr = e.hitR, d = Math.hypot(e.x - this.x, e.y - this.y) - hr; if (d > this.lockR) continue;
          const s = d + e.locks * 60; if (s < bd) { bd = s; best = e; } // spread locks before stacking them
        }
        if (!best) { this.lockT = 0; break; }
        best.locks++; best.lockT = 0; this.locks.push(best); g.audio.play('lock', this.locks.length);
        if (this.locks.length === this.maxLocks) g.text.pop('MAX LOCK', this.x, this.y + 46, 20, [1, .75, .25], .7);
      }
    } else {
      if (this.wasFoc && this.locks.length) this.launch();
      this.lockR = damp(this.lockR, 0, 16, dt); this.lockT = 0;
    }
    this.wasFoc = foc;
  }
  launch() {
    const g = this.g, n = this.locks.length, volley = { n };
    this.locks.forEach((e, i) => {
      e.locks = 0; const s = i % 2 ? 1 : -1, a = -Math.PI / 2 + s * (0.35 + 1.15 * ((i >> 1) / Math.max(1, n / 2)));
      g.missiles.push({ x: this.x + s * 10, y: this.y - 4, a, spd: 330 + rand(120), e, t: 0, delay: (i >> 1) * 0.011, volley, dmg: (19 + this.eff('lock')) * this.dmg, trail: [], w: rand(TAU) });
    });
    this.locks = []; g.audio.play('launch', n); g.rumble(0.25 + Math.min(0.5, n / 50), 130);
    if (n > 2) g.text.pop('×' + n, this.x, this.y + 40, Math.min(40, 18 + n), [1, .72, .2], .8);
    g.stats.maxLock = Math.max(g.stats.maxLock, n);
  }

  /* ---- Power bar ---- */
  addGauge(v, free = false) {
    if (this.dead > 0 || (this.bombT > 0 && !free)) return; // a bomb must never pay for itself
    if (this.brk) { // Mayhem feeds the second bar instead
      if (this.brk > 1) return; const was = this.gauge2; this.gauge2 = Math.min(1, was + v * 0.42);
      if (was < 1 && this.gauge2 >= 1) { this.g.audio.play('ready'); this.g.text.pop('ULTIMATE READY', this.x, this.y + 60, 24, [1, .35, .9], 1.4); }
      return;
    }
    this.gauge = Math.min(1, this.gauge + v * GAIN / (free ? 1 : 1 + .14 * Math.min(8, this.g.stats.breaks))); // each Mayhem makes the next one harder to earn
    const l = this.lit;
    if (l > this.lastLit) { this.g.audio.play(l === MAYHEM ? 'ready' : 'capsule', l); this.g.text.pop(l === MAYHEM ? 'MAYHEM READY' : SLOTS[l].name, this.x, this.y + 40, l === MAYHEM ? 24 : 17, l === MAYHEM ? [1, .4, .2] : [.3, 1, .62], l === MAYHEM ? 1.4 : .8); }
    this.lastLit = l;
  }
  /** A green capsule is worth a whole segment. */
  capsule() { const g = this.g; g.audio.play('capsule', 5); g.fx.sparks(this.x, this.y, 10, 180, 1.8, .4, [.3, 1.3, .7]); this.addGauge(this.brk ? 0.3 : SEG / GAIN, true); }
  bank() {
    const g = this.g; if (this.brk) return this.brk === 1 && this.gauge2 >= 1 ? this.mayhem() : g.audio.play('deny');
    const i = this.lit; if (i < 0 || this.bombT > 0) return g.audio.play('deny');
    if (i === 0) { this.gauge -= SEG; this.lastLit = this.lit; return this.bomb(); }
    g.stats.banked++;
    if (i === MAYHEM) return this.mayhem();
    const s = SLOTS[i]; this.gauge = Math.max(0, this.gauge - (i + 1) * SEG); this.lastLit = this.lit; this.lv[s.id]++; // the change is yours to keep
    g.text.pop(`${s.name} ${this.lv[s.id] >= s.max ? 'MAX' : 'LV' + this.lv[s.id]}`, this.x, this.y + 46, 26, [.35, 1, .68], 1.1);
    g.audio.play('bank'); g.fx.spawn(3, this.x, this.y, 4, 0, 0, 0, 14, 84, .45, .2, 1.1, .6, 1); g.fx.sparks(this.x, this.y, 22, 240, 2, .5, [.3, 1.3, .7]); g.rumble(.35, 120);
  }

  /* ---- Mayhem ---- */
  mayhem() {
    const g = this.g, u = ++this.brk === 2; this.gauge = this.gauge2 = 0; this.lastLit = -1; this.brkMax = this.brkT = MAYHEM_TIME[this.brk]; this.inv = Math.max(this.inv, u ? this.brkT + 1 : 1.8); this.autoT = 0; g.rushT = 0.3;
    g.clearBullets(true); g.damageAll(u ? 260 : 90); g.rc.shock(this.x, this.y, u ? .09 : .05, .95); g.rc.flash(u ? .9 : .5, .16, u ? .6 : .08); g.rc.addShake(u ? 1.3 : .8); g.slow(.2, u ? .6 : .35); g.rumble(1, u ? 700 : 400);
    g.audio.play('break'); if (u) g.audio.play('roar'); g.audio.rate(u ? 1.14 : 1.06); g.ui.banner(u ? 'ULTIMATE MAYHEM' : 'MAYHEM', u ? 'ult' : 'bk'); g.stats.breaks++;
    const c = u ? [1.6, .4, 1.3] : [1.6, .5, .2]; g.fx.spawn(3, this.x, this.y, 4, 0, 0, 0, 20, u ? 620 : 380, .7, ...c, 1); g.fx.sparks(this.x, this.y, u ? 120 : 60, 620, 2.4, .8, c);
  }
  endMayhem() { this.brk = 0; this.gauge = SEG; this.lastLit = 0; this.brkT = 0; this.gauge2 = 0; this.inv = Math.max(this.inv, 1.2); this.g.audio.play('breakEnd'); this.g.audio.rate(1); }
  /** What the ship does by itself in Mayhem: a constant missile storm, plus giant lasers in Ultimate. */
  rampage(dt) {
    const g = this.g, u = this.brk === 2; this.autoT -= dt;
    while (this.autoT <= 0) {
      this.autoT += u ? 0.045 : 0.12; const t = g.enemies.filter((e) => e.alive && !e.armor && e.y < g.H / 2); if (!t.length || g.missiles.length > 110) break;
      const s = Math.random() < .5 ? -1 : 1; g.missiles.push({ x: this.x + s * 12, y: this.y, a: -Math.PI / 2 + s * rand(.5, 1.7), spd: 420, e: t[(Math.random() * t.length) | 0], t: 0, delay: 0, volley: { n: u ? 6 : 3 }, dmg: 20 * this.dmg, trail: [], w: rand(TAU) });
    }
    if (u) { for (const [ox, w, d] of BEAMS) for (const e of [...g.enemies]) if (e.alive && !e.armor && e.y > this.y && e.y < g.H / 2 + 20 && Math.abs(e.x - this.x - ox) < e.hitR * .8 + w * .35) g.hurt(e, d * dt, 6, true); if (Math.random() < dt * 40) g.rc.addShake(.32); }
  }
  bomb() {
    const g = this.g; this.bombT = 1.5; this.inv = Math.max(this.inv, 2.6); g.stats.bombs++;
    g.clearBullets(true); g.damageAll(160); g.audio.play('bomb'); g.rc.shock(0, 0, .07, .9); g.rc.flash(.9, .75, .5); g.rc.addShake(1.3); g.slow(.4, .3); g.rumble(1, 700);
    for (let i = 0; i < 18; i++) g.fx.blast(rand(-230, 230), rand(-g.H / 2, g.H / 2), rand(50, 95), { delay: i * .07, ring: i % 3 === 0 });
  }
  hit() {
    const g = this.g; if (this.inv > 0 || this.dead > 0 || g.god || g.tut) return;
    if (this.lv.shield > 0) { this.lv.shield--; this.inv = 1.3; this.shieldHit = 1; g.clearNear(this.x, this.y, 130); g.audio.play('shield'); g.rc.addShake(.6); g.rc.shock(this.x, this.y, .03); g.rumble(.7, 200); g.text.pop('SHIELD LOST', this.x, this.y + 40, 18, [.5, .85, 1], .9); return; }
    g.stats.deaths++; this.lives--; this.dead = 1.3; if (this.brk) this.endMayhem(); this.gauge = Math.max(SEG, this.gauge * .5); this.lastLit = this.lit; this.locks.forEach((e) => { e.locks = 0; }); this.locks = []; this.lockR = 0; this.wasFoc = false;
    // Lose a level from the two strongest systems, and leave capsules to win back.
    ['shot', 'lock', 'wing'].filter((k) => this.lv[k] > (k === 'wing' ? 0 : 1)).sort((a, b) => this.lv[b] - this.lv[a]).slice(0, 2).forEach((k) => this.lv[k]--);
    for (let i = 0; i < 3; i++) g.item('cap', this.x + (i - 1) * 40, this.y + 60, (i - 1) * 60, 240);
    g.fx.blast(this.x, this.y, 60); g.fx.sparks(this.x, this.y, 80, 520, 2.4, 1, [1.5, .6, .3]); g.audio.play('death'); g.rc.addShake(1.2); g.rc.flash(.8, .1, .08); g.rc.shock(this.x, this.y, .06); g.slow(.15, .7); g.rumble(1, 600); g.clearBullets(false);
  }
  respawn() { const g = this.g; if (this.lives < 0) { this.lives = 0; this.dead = 1e9; g.gameOver(); return; } this.x = 0; this.y = -g.H / 2 - 50; this.intro = .9; this.inv = 3.4; g.clearBullets(false); }

  draw(m, s, t) {
    const g = this.g; if (this.dead > 0) return;
    const blink = this.inv > 0 && this.bombT <= 0 && !this.brk && Math.sin(t * 45) > .2, k = this.focusK, L = 1 + this.brk * .3 + (g.cut?.k || 0);
    m.push('player', this.x, this.y, 0, 0, this.roll, .92, blink ? .55 : 0, this.brk, this.brk ? .12 : 0);
    for (let i = 0; i < this.eff('wing'); i++) { const p = this.pods[i]; m.push('pod', p.x, p.y, 0, 0, this.roll * .6, 1, blink ? .5 : 0); s.push(p.x, p.y - 11, 1, -Math.PI / 2, 18, 7, FX.FLAME, i, .35, .8, 1); }
    const c = this.brk ? [1.3, .3, .1] : [.25, .75, 1.1], co = Math.cos(this.roll);
    s.push(this.x, this.y - 27, 1, -Math.PI / 2, 38 * L, 11 * L, FX.FLAME, 0, ...c); for (const q of [-1, 1]) s.push(this.x + q * 6.5 * co, this.y - 25, 1, -Math.PI / 2, 27 * L, 8 * L, FX.FLAME, q, ...c);
    if (this.brk) s.push(this.x, this.y, -2, 0, 150, 150, FX.GLOW, 0, .8, .14, this.brk === 2 ? .5 : .05, .55 + .15 * Math.sin(t * 20));
    if (this.brk === 2) { const k = Math.min(1, (this.brkMax - this.brkT) * 5, this.brkT * 4), len = g.H - this.y + 40; for (const [ox, w] of BEAMS) { s.push(this.x + ox, this.y + 20 + len / 2, 2, Math.PI / 2, len, w * k * (1 + .08 * Math.sin(t * 55 + ox)), FX.BEAM, 1, 1, .5, .12, .62); s.push(this.x + ox, this.y + 20, 3, 0, w * 2.4 * k, w * 2.4 * k, FX.GLOW, 0, 1, .5, .15, 1.1); } }
    if (this.lv.shield > 0 || this.shieldHit > 0) { const a = .1 + .07 * this.lv.shield + this.shieldHit; s.push(this.x, this.y, 5, 0, 66, 66, FX.SHIELD, 0, .35, .75, 1, a); }
  }
  drawTop(s, t) {
    if (this.dead > 0) return;
    if (this.lockR > 6) { const n = this.locks.length / this.maxLocks; s.push(this.x, this.y, 6, 0, this.lockR * 2 / .93, this.lockR * 2 / .93, FX.LOCKRING, 0, 1, .62 - n * .34, .16 - n * .1, .6); }
    // The hurtbox: only this dot can be hit, so it is always on top. The white centre is its true size.
    const w = 17 + 3 * this.focusK + Math.sin(t * 9); s.push(this.x, this.y, 9, 0, 34, 34, FX.SHADOW, 0, 0, 0, 0, .75); s.push(this.x, this.y, 9, 0, w, w, FX.CORE, 0, 1, .1, .2, 1);
  }
}
