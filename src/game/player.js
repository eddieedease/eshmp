import { clamp, damp, rand, TAU, angDiff } from '../core/util.js';
import { FX } from '../render/sprites.js';
import { FIELD_W } from '../render/renderer.js';

/** The power meter. Capsules move the cursor, BANK spends it on the lit slot. */
export const SLOTS = [
  { id: 'shot', name: 'SHOT', max: 5 }, { id: 'focus', name: 'FOCUS', max: 5 }, { id: 'lock', name: 'LOCK', max: 5 },
  { id: 'wing', name: 'WING', max: 4 }, { id: 'shield', name: 'SHIELD', max: 3 }, { id: 'bomb', name: 'BOMB', max: 6 },
];
const GOLD = [1, 0.62, 0.16], HOT = [1, 0.32, 0.1];

export class Player {
  constructor(g) { this.g = g; this.reset(); }
  reset() {
    const g = this.g;
    this.lv = { shot: 1, focus: 1, lock: 1, wing: 0, shield: 0, bomb: 3 };
    this.cursor = -1; this.gauge = 0; this.brk = 0; this.brkT = 0; this.brkMax = 1;
    this.lives = g.diff.lives; this.dead = 0; this.inv = 3; this.fireT = 0; this.focusK = 0; this.lockR = 0; this.lockT = 0; this.locks = []; this.roll = 0; this.pods = [0, 1, 2, 3].map(() => ({ x: 0, y: 0 }));
    this.x = 0; this.y = -g.H / 2 - 60; this.intro = 1.1; this.shieldHit = 0; this.bombT = 0; this.pdx = this.pdy = 0;
  }
  get maxLocks() { return (8 + this.lv.lock * 6) * (this.brk ? 2 : 1); }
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
    const ox = this.x; this.x = clamp(this.x + dx, -FIELD_W / 2 + 14, FIELD_W / 2 - 14); this.y = clamp(this.y + dy, -H / 2 + 24, H / 2 - 40);
    this.roll = damp(this.roll, clamp((this.x - ox) / Math.max(dt, 1e-4) / 330, -1, 1) * 0.62, 10, dt);
    this.movePods(dt);

    if (inp.shot || foc) { this.fireT -= dt; while (this.fireT <= 0) { this.fireT += foc ? 0.042 : 0.058; foc ? this.fireFocus() : this.fireWide(); } } else this.fireT = 0;
    this.updateLock(dt, foc);
    if (inp.pBank) this.bank();
    if (inp.pBreak) this.tryBreak();
    if (inp.pBomb) this.bomb();
    if (this.brk) {
      this.brkT -= dt; if (this.brkT <= 0) { this.brk = 0; this.gauge *= 0.5; g.audio.play('breakEnd'); }
      if (Math.random() < dt * 60) g.fx.spawn(5, this.x + rand(-16, 16), this.y + rand(-18, 10), 3, 0, -90, 0, 5, 1, 0.5, 1.6, 0.35, 0.12, 1);
    }
    if (this.bombT > 0) { this.bombT -= dt; this.inv = Math.max(this.inv, 0.5); g.clearBullets(false); g.damageAll(420 * dt); }
  }
  movePods(dt) {
    const n = this.lv.wing, k = this.focusK;
    const wide = [[-34, -8], [34, -8], [-58, -26], [58, -26]], tight = [[-15, 20], [15, 20], [-27, 9], [27, 9]];
    for (let i = 0; i < n; i++) { const p = this.pods[i]; p.x = damp(p.x || this.x, this.x + wide[i][0] * (1 - k) + tight[i][0] * k, 22, dt); p.y = damp(p.y || this.y, this.y + wide[i][1] * (1 - k) + tight[i][1] * k, 22, dt); }
  }
  shot(x, y, a, spd, dmg, w, h, c) { this.g.shots.push({ x, y, vx: Math.cos(a) * spd, vy: Math.sin(a) * spd, a, dmg: dmg * this.dmg, w, h, c, r: h * 0.5 }); }
  fireWide() {
    const L = this.lv.shot, up = Math.PI / 2, n = [3, 4, 5, 7, 9][L - 1], sp = [0.26, 0.34, 0.44, 0.62, 0.8][L - 1], b = this.brk, c = b ? HOT : GOLD;
    for (let i = 0; i < n; i++) { const k = n > 1 ? (i / (n - 1)) * 2 - 1 : 0; this.shot(this.x + k * 13, this.y + 18 - Math.abs(k) * 10, up - k * sp * 0.5, 1050, 2.3, 34 + L * 2 + b * 10, 9 + L * 0.6 + b * 2, c); }
    for (let i = 0; i < this.lv.wing; i++) { const p = this.pods[i], s = i % 2 ? 1 : -1; this.shot(p.x, p.y + 8, up - s * (0.05 + (i >> 1) * 0.1), 1050, 1.8, 28, 8, c); }
    this.g.audio.play('shot');
  }
  fireFocus() {
    const L = this.lv.focus, up = Math.PI / 2, b = this.brk, c = b ? HOT : [1, 0.5, 0.12];
    const n = 1 + (L >> 1); for (let i = 0; i < n; i++) { const o = (i - (n - 1) / 2) * 8; this.shot(this.x + o, this.y + 22, up, 1350, (4.2 + L * 1.3) / n, 58 + b * 10, 9 + L * 1.1 + b * 3, c); }
    for (let i = 0; i < this.lv.wing; i++) { const p = this.pods[i]; this.shot(p.x, p.y + 8, up, 1350, 1.35, 40, 7, c); }
    this.g.audio.play('focus');
  }

  /* ---- Lock-on: hold to grow the field and paint targets, release to launch ---- */
  updateLock(dt, foc) {
    const g = this.g, R = (92 + this.lv.lock * 24) * (this.brk ? 1.35 : 1);
    if (foc) {
      if (!this.wasFoc) g.audio.play('lockOpen');
      this.lockR = damp(this.lockR, R, 7, dt); this.lockT -= dt;
      this.locks = this.locks.filter((e) => e.alive);
      let guard = 0;
      while (this.lockT <= 0 && guard++ < 6) {
        this.lockT += this.brk ? 0.018 : 0.045 - this.lv.lock * 0.004;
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
      g.missiles.push({ x: this.x + s * 10, y: this.y - 4, a, spd: 330 + rand(120), e, t: 0, delay: (i >> 1) * 0.011, volley, dmg: (15 + this.lv.lock * 4) * this.dmg, trail: [], w: rand(TAU) });
    });
    this.locks = []; g.audio.play('launch', n); g.rumble(0.25 + Math.min(0.5, n / 50), 130);
    if (n > 2) g.text.pop('×' + n, this.x, this.y + 40, Math.min(40, 18 + n), [1, .72, .2], .8);
    g.stats.maxLock = Math.max(g.stats.maxLock, n);
  }

  /* ---- Power meter ---- */
  capsule() {
    const g = this.g; let c = this.cursor;
    for (let i = 0; i < SLOTS.length; i++) { c = (c + 1) % SLOTS.length; if (this.lv[SLOTS[c].id] < SLOTS[c].max) break; }
    if (this.lv[SLOTS[c].id] >= SLOTS[c].max) { g.addScore(100000, 1, this.x, this.y); return; }
    this.cursor = c; g.audio.play('capsule', c); g.text.pop(SLOTS[c].name, this.x, this.y + 34, 17, [.3, 1, .62], .8);
  }
  bank() {
    const g = this.g; if (this.cursor < 0) return g.audio.play('deny');
    const s = SLOTS[this.cursor]; this.cursor = -1; this.lv[s.id]++; g.stats.banked++; if (g.save.data.banks < 3) { g.save.data.banks++; g.save.write(); }
    const mx = this.lv[s.id] >= s.max; g.text.pop(`${s.name} ${s.id === 'bomb' ? '+1' : mx ? 'MAX' : 'LV' + this.lv[s.id]}`, this.x, this.y + 46, 26, [.35, 1, .68], 1.1);
    g.audio.play('bank'); g.fx.spawn(3, this.x, this.y, 4, 0, 0, 0, 14, 84, .45, .2, 1.1, .6, 1); g.fx.sparks(this.x, this.y, 22, 240, 2, .5, [.3, 1.3, .7]); g.rumble(.35, 120);
  }
  addGauge(v) { if (this.brk === 2 || this.dead > 0) return; const was = this.gauge; this.gauge = Math.min(1, this.gauge + v * (this.brk ? 0.55 : 1)); if (was < 1 && this.gauge >= 1) { this.g.audio.play('ready'); this.g.text.pop(this.brk ? 'DOUBLE BREAK READY' : 'BREAK READY', this.x, this.y + 60, 20, [1, .4, .2], 1.2); } }
  tryBreak() {
    const g = this.g; if (this.gauge < 1 || this.brk === 2) return g.audio.play('deny');
    this.brk++; this.gauge = 0; this.brkMax = this.brkT = this.brk === 2 ? 15 : 13; this.inv = Math.max(this.inv, 1.6);
    g.clearBullets(true); g.damageAll(70 * this.brk); g.rc.shock(this.x, this.y, .05, .95); g.rc.flash(.5, .16, .08); g.rc.addShake(.8); g.slow(.25, .35); g.rumble(1, 400);
    g.audio.play('break'); g.ui.banner(this.brk === 2 ? 'DOUBLE BREAK' : 'BREAK', 'bk'); g.stats.breaks++;
    g.fx.spawn(3, this.x, this.y, 4, 0, 0, 0, 20, 380, .7, 1.5, .4, .15, 1); g.fx.sparks(this.x, this.y, 60, 620, 2.4, .8, [1.6, .5, .2]);
  }
  bomb() {
    const g = this.g; if (this.lv.bomb <= 0 || this.bombT > 0) return g.audio.play('deny');
    this.lv.bomb--; this.bombT = 1.5; this.inv = Math.max(this.inv, 2.6); g.stats.bombs++; if (this.brk) this.brkT *= .5;
    g.clearBullets(true); g.damageAll(160); g.audio.play('bomb'); g.rc.shock(0, 0, .07, .9); g.rc.flash(.9, .75, .5); g.rc.addShake(1.3); g.slow(.4, .3); g.rumble(1, 700);
    for (let i = 0; i < 18; i++) g.fx.blast(rand(-230, 230), rand(-g.H / 2, g.H / 2), rand(50, 95), { delay: i * .07, ring: i % 3 === 0 });
  }
  hit() {
    const g = this.g; if (this.inv > 0 || this.dead > 0 || g.god) return;
    if (this.lv.shield > 0) { this.lv.shield--; this.inv = 1.3; this.shieldHit = 1; g.clearNear(this.x, this.y, 130); g.audio.play('shield'); g.rc.addShake(.6); g.rc.shock(this.x, this.y, .03); g.rumble(.7, 200); g.text.pop('SHIELD LOST', this.x, this.y + 40, 18, [.5, .85, 1], .9); return; }
    g.stats.deaths++; this.lives--; this.dead = 1.3; this.brk = 0; this.gauge *= .4; this.locks.forEach((e) => { e.locks = 0; }); this.locks = []; this.lockR = 0; this.wasFoc = false;
    // Lose a level from the two strongest systems, and leave capsules to win back.
    ['shot', 'focus', 'lock', 'wing'].filter((k) => this.lv[k] > (k === 'wing' ? 0 : 1)).sort((a, b) => this.lv[b] - this.lv[a]).slice(0, 2).forEach((k) => this.lv[k]--);
    this.lv.bomb = Math.max(this.lv.bomb, 2);
    for (let i = 0; i < 3; i++) g.item('cap', this.x + (i - 1) * 40, this.y + 60, (i - 1) * 60, 240);
    g.fx.blast(this.x, this.y, 60); g.fx.sparks(this.x, this.y, 80, 520, 2.4, 1, [1.5, .6, .3]); g.audio.play('death'); g.rc.addShake(1.2); g.rc.flash(.8, .1, .08); g.rc.shock(this.x, this.y, .06); g.slow(.15, .7); g.rumble(1, 600); g.clearBullets(false);
  }
  respawn() { const g = this.g; if (this.lives < 0) { this.lives = 0; this.dead = 1e9; g.gameOver(); return; } this.x = 0; this.y = -g.H / 2 - 50; this.intro = .9; this.inv = 3.4; g.clearBullets(false); }

  draw(m, s, t) {
    const g = this.g; if (this.dead > 0) return;
    const blink = this.inv > 0 && this.bombT <= 0 && !this.brk && Math.sin(t * 45) > .2, k = this.focusK, L = 1 + this.brk * .3;
    m.push('player', this.x, this.y, 0, 0, this.roll, .92, blink ? .55 : 0, this.brk, this.brk ? .12 : 0);
    for (let i = 0; i < this.lv.wing; i++) { const p = this.pods[i]; m.push('pod', p.x, p.y, 0, 0, this.roll * .6, 1, blink ? .5 : 0); s.push(p.x, p.y - 11, 1, -Math.PI / 2, 18, 7, FX.FLAME, i, .35, .8, 1); }
    const c = this.brk ? [1.3, .3, .1] : [.25, .75, 1.1], co = Math.cos(this.roll);
    s.push(this.x, this.y - 27, 1, -Math.PI / 2, 38 * L, 11 * L, FX.FLAME, 0, ...c); for (const q of [-1, 1]) s.push(this.x + q * 6.5 * co, this.y - 25, 1, -Math.PI / 2, 27 * L, 8 * L, FX.FLAME, q, ...c);
    if (this.brk) s.push(this.x, this.y, -2, 0, 150, 150, FX.GLOW, 0, .8, .14, .05, .55 + .15 * Math.sin(t * 20));
    if (this.lv.shield > 0 || this.shieldHit > 0) { const a = .1 + .07 * this.lv.shield + this.shieldHit; s.push(this.x, this.y, 5, 0, 66, 66, FX.SHIELD, 0, .35, .75, 1, a); }
  }
  drawTop(s, t) {
    if (this.dead > 0) return;
    if (this.lockR > 6) { const n = this.locks.length / this.maxLocks; s.push(this.x, this.y, 6, 0, this.lockR * 2 / .93, this.lockR * 2 / .93, FX.LOCKRING, 0, 1, .62 - n * .34, .16 - n * .1, .6); }
    const k = .55 + .45 * this.focusK; s.push(this.x, this.y, 9, 0, 13, 13, FX.CORE, 0, 1, .2, .25, k);
  }
}
