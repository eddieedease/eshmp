import { hold } from './enemies.js';
import { SEG } from './player.js';
import { COL } from './bullets.js';

const k = (...a) => a.map((x) => `<kbd>${x}</kbd>`).join(' ');
/** Copy per step and input device. `hl` is the HUD element to point at. */
const STEPS = {
  move: { t: { key: `Move with ${k('W', 'A', 'S', 'D')}`, pad: `Move with the ${k('stick')}`, touch: 'Drag anywhere to move' }, s: 'Only the small red dot in the middle of your ship can be hit.' },
  shot: { t: { key: `Hold ${k('J')} to shoot`, pad: `Hold ${k('A')} to shoot`, touch: 'Your ship shoots by itself' }, s: 'Clear out these drones.' },
  focus: { t: { key: `Hold ${k('K')}, then let go`, pad: `Hold ${k('X')} or ${k('RB')}, then let go`, touch: `Hold ${k('FOCUS')}, then let go` }, s: 'Get close: the circle locks on to everything it reaches. Letting go fires a missile at every lock, and more locks score higher.', hl: '.tb.focus' },
  grab: { t: { all: 'Now let the bar fill further' }, s: 'Destroyed enemies fill it a little, green capsules a lot. The further it gets, the better the upgrade that lights up. Grab these.', hl: '#bar' },
  bank: { t: { key: `Press ${k('L')} to bank`, pad: `Press ${k('B')} or ${k('Y')} to bank`, touch: `Tap ${k('BANK')}` }, s: 'You waited, so the same button now buys a permanent upgrade. When you press decides what you get.', hl: '#bar, .tb.bank' },
  brk: { t: { key: `Full bar: press ${k('L')}`, pad: `Full bar: press ${k('B')} or ${k('Y')}`, touch: `Full bar: tap ${k('BANK')}` }, s: 'The end of the bar is MAYHEM: maximum firepower, missiles everywhere, and every kill turns bullets into gold.', hl: '#bar, .tb.bank' },
  ult: { t: { key: `Again! Press ${k('L')}`, pad: `Again! Press ${k('B')} or ${k('Y')}`, touch: `Again! Tap ${k('BANK')}` }, s: 'During Mayhem a second bar appears. Fill it before time runs out for ULTIMATE MAYHEM. This one is on the house.', hl: '#bar, .tb.bank' },
  bomb: { t: { key: `Press ${k('L')} for a bomb`, pad: `Press ${k('B')} for a bomb`, touch: `Tap ${k('BANK')} for a bomb` }, s: 'The bar at the bottom has reached BOMB, its first stop. Bank spends whatever is lit, so pressing early gets you out of trouble.', hl: '#bar, .tb.bank' },
  end: { t: { all: 'Ready. Good hunting!' }, s: 'The real run starts now.' },
};
const ORDER = ['move', 'shot', 'focus', 'bomb', 'grab', 'bank', 'brk', 'ult'];

const BANKS = ['bomb', 'bank', 'brk', 'ult']; // steps where a tap on Bank does something
const SKIP = 0.8; // seconds to hold Bank

export class Tutorial {
  constructor(g) { this.g = g; this.step = null; this.clock = 0; this.hold = 0; this.skip = false; }
  /** Holding Bank skips the tutorial at any point; `hold` runs 0..1 and drives the indicator. */
  filter(inp, dt) {
    this.clock += dt; const real = dt / Math.max(this.g.ts, .05); // slow motion must not make the hold longer
    if (this.step && !this.skip) {
      this.hold = inp.bank ? Math.min(1, this.hold + real / SKIP) : Math.max(0, this.hold - real * 4);
      if (this.hold >= 1) { this.skip = true; this.step = null; this.g.audio.play('back'); }
    }
    return { ...inp, pBank: inp.pBank && BANKS.includes(this.step) };
  }
  skipHint(d) { return this.step === 'end' ? '' : `Hold ${k({ key: 'L', pad: 'B', touch: 'BANK' }[d])} to skip`; }
  view(d) { const s = STEPS[this.step]; return s && { title: s.t[d] || s.t.all, text: s.s, hl: s.hl, skip: this.skipHint(d), i: ORDER.indexOf(this.step), n: ORDER.length }; }
}

export function* tutorial(g) {
  const T = g.tut = new Tutorial(g), P = g.player; const go = (s) => { if (!T.skip) T.step = s; }, until = (f) => () => T.skip || f(), wait = (s) => { const t = T.clock + s; return until(() => T.clock >= t); }, wipe = () => { g.enemies.forEach((e) => { e.alive = false; }); g.bul.n = 0; };
  const targets = (type, n) => { for (let i = 0; i < n; i++) { const x = ((i % 5) - 2) * 0.36, y = 1 - (270 + ((i / 5) | 0) * 60) / g.H; // measured from the ship's start, inside the level 1 circle
      g.spawn(type, x * 240, g.H / 2 + 40, { move: hold(x, y, 1e9), noRam: true }); } };
  // Keeps practice targets coming until the player has done the thing.
  const practise = function* (type, n, ok) { while (!T.skip && !ok()) { targets(type, n); yield until(() => ok() || !g.enemies.length); yield wait(0.3); } };
  const steps = function* () {
    yield wait(1.2); go('move'); let ox = P.x, oy = P.y, dist = 0; yield until(() => { dist += Math.hypot(P.x - ox, P.y - oy); ox = P.x; oy = P.y; return dist > 260; }); if (T.skip) return; yield wait(0.4);
    go('shot'); const k0 = g.stats.kills; yield* practise('drone', 10, () => g.stats.kills - k0 >= 8); if (T.skip) return; wipe(); yield wait(0.4);
    go('focus'); g.stats.maxLock = 0; yield* practise('disc', 10, () => g.stats.maxLock >= 3); if (T.skip) return; yield wait(1.3); wipe();
    go('bomb'); P.gauge = SEG; P.lastLit = 0; g.ring(0, g.H * 0.3, 0, 30, 24, 0, COL.PINK); g.ring(0, g.H * 0.3, 0.1, 30, 40, 0, COL.BLUE); yield until(() => P.bombT > 0); if (T.skip) return; yield wait(2);
    go('grab'); P.gauge = 0.05; P.lastLit = -1; while (!T.skip && P.lit < 1) { g.item('cap', P.x > 0 ? -70 : 70, g.H * 0.12); yield until(() => P.lit > 0 || !g.items.some((q) => q.kind === 'cap')); } if (T.skip) return;
    go('bank'); const b0 = g.stats.banked; yield until(() => g.stats.banked > b0); if (T.skip) return; yield wait(1.2);
    go('brk'); P.gauge = 1; for (let i = 0; i < 4; i++) g.ring(0, g.H * 0.3, i * 0.1, 26, 26 + i * 16, 0, i % 2 ? COL.PINK : COL.BLUE); yield until(() => P.brk > 0); if (T.skip) return; yield wait(2.4);
    go('ult'); P.gauge2 = 1; yield until(() => { if (P.brk < 2) P.brkT = Math.max(P.brkT, 5); return P.brk === 2; }); if (T.skip) return; yield wait(5);
    P.endMayhem(); P.inv = 0; wipe();
    go('end'); yield wait(1.6);
  };
  yield* steps();
  // Hand over a clean slate so practice never affects the real run.
  wipe(); g.items.length = g.missiles.length = 0; g.tut = null; const { x, y } = P; if (P.brk) P.endMayhem(); P.reset(); P.x = x; P.y = y; P.intro = 0; P.wasFoc = false; g.score = g.shown = 0; g.resetStats();
}
