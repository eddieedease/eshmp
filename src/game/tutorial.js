import { hold } from './enemies.js';
import { COL } from './bullets.js';

const k = (...a) => a.map((x) => `<kbd>${x}</kbd>`).join(' ');
/** Copy per step and input device. `hl` is the HUD element to point at. */
const STEPS = {
  move: { t: { key: `Move with ${k('W', 'A', 'S', 'D')}`, pad: `Move with the ${k('stick')}`, touch: 'Drag anywhere to move' }, s: 'Only the small red dot in the middle of your ship can be hit.' },
  shot: { t: { key: `Hold ${k('J')} to shoot`, pad: `Hold ${k('A')} to shoot`, touch: 'Your ship shoots by itself' }, s: 'Clear out these drones.' },
  focus: { t: { key: `Hold ${k('K')}, then let go`, pad: `Hold ${k('X')} or ${k('RB')}, then let go`, touch: `Hold ${k('FOCUS')}, then let go` }, s: 'Get close: the circle locks on to everything it reaches. Letting go fires a missile at every lock, and more locks score higher.', hl: '.tb.focus' },
  grab: { t: { all: 'Fly into the green capsule' }, s: 'Each capsule moves the light one step along the power meter.', hl: '#h-meter' },
  bank: { t: { key: `Press ${k('C')} to bank it`, pad: `Press ${k('Y')} or ${k('LB')} to bank it`, touch: `Tap ${k('BANK')}` }, s: 'Banking upgrades whatever is lit. You can also wait: another capsule moves the light to the next upgrade.', hl: '#h-meter, .tb.bank' },
  brk: { t: { key: `Press ${k('Space')} to Break`, pad: `Press ${k('LT')} to Break`, touch: `Tap ${k('BREAK')}` }, s: 'Destroying enemies fills this gauge. When it is full, Break turns every bullet into gold and powers up your weapons.', hl: '#h-brk, .tb.break' },
  bomb: { t: { key: `Press ${k('L')} for a bomb`, pad: `Press ${k('B')} for a bomb`, touch: `Tap ${k('BOMB')}` }, s: 'A bomb clears the screen when you are cornered. Your bombs and ships are shown here.', hl: '.stat.bombs, .stat.lives, .tb.bomb' },
  end: { t: { all: 'Ready. Good hunting!' }, s: 'You can replay this from Options.' },
};
const ORDER = ['move', 'shot', 'focus', 'grab', 'bank', 'brk', 'bomb'];

export class Tutorial {
  constructor(g) { this.g = g; this.step = null; this.age = 0; this.skip = false; }
  /** Bank or Bomb skips the tutorial, except on the step that teaches that very button. */
  filter(inp, dt) {
    this.age += dt; const s = this.step, late = this.age > 0.5; // short grace so a double tap cannot skip by accident
    if (late && s !== 'end' && ((inp.pBank && s !== 'bank') || (inp.pBomb && s !== 'bomb'))) { this.skip = true; this.g.audio.play('back'); }
    return { ...inp, pBank: inp.pBank && s === 'bank' && !this.skip, pBomb: inp.pBomb && s === 'bomb' && !this.skip, pBreak: inp.pBreak && s === 'brk' && !this.skip };
  }
  skipHint(d) {
    if (this.step === 'end') return ''; const bank = this.step !== 'bank', bomb = this.step !== 'bomb', n = { key: ['C', 'L'], pad: ['Y', 'B'], touch: ['BANK', 'BOMB'] }[d];
    return `Skip tutorial: ${[bank && n[0], bomb && n[1]].filter(Boolean).map((x) => k(x)).join(' or ')}`;
  }
  view(d) { const s = STEPS[this.step]; return s && { title: s.t[d] || s.t.all, text: s.s, hl: s.hl, skip: this.skipHint(d), i: ORDER.indexOf(this.step), n: ORDER.length }; }
}

export function* tutorial(g) {
  const T = g.tut = new Tutorial(g), P = g.player; const go = (s) => { T.step = s; T.age = 0; }, until = (f) => () => T.skip || f(), wipe = () => { g.enemies.forEach((e) => { e.alive = false; }); g.bul.n = 0; };
  const targets = (type, n) => { for (let i = 0; i < n; i++) { const x = ((i % 5) - 2) * 0.36, y = 1 - (270 + ((i / 5) | 0) * 60) / g.H; // measured from the ship's start, inside the level 1 circle
      g.spawn(type, x * 240, g.H / 2 + 40, { move: hold(x, y, 1e9), noRam: true }); } };
  // Keeps practice targets coming until the player has done the thing.
  const practise = function* (type, n, ok) { while (!T.skip && !ok()) { targets(type, n); yield until(() => ok() || !g.enemies.length); yield 0.3; } };
  const steps = function* () {
    yield 1.2; go('move'); let ox = P.x, oy = P.y, dist = 0; yield until(() => { dist += Math.hypot(P.x - ox, P.y - oy); ox = P.x; oy = P.y; return dist > 260; }); if (T.skip) return; yield 0.4;
    go('shot'); const k0 = g.stats.kills; yield* practise('drone', 10, () => g.stats.kills - k0 >= 8); if (T.skip) return; wipe(); yield 0.4;
    go('focus'); g.stats.maxLock = 0; yield* practise('disc', 10, () => g.stats.maxLock >= 3); if (T.skip) return; yield 1.3; wipe();
    go('grab'); P.cursor = -1; while (!T.skip && P.cursor < 0) { g.item('cap', P.x > 0 ? -70 : 70, g.H * 0.12); yield until(() => P.cursor >= 0 || !g.items.some((q) => q.kind === 'cap')); } if (T.skip) return;
    go('bank'); const b0 = g.stats.banked; yield until(() => g.stats.banked > b0); if (T.skip) return; yield 1.2;
    go('brk'); P.gauge = 1; for (let i = 0; i < 4; i++) g.ring(0, g.H * 0.3, i * 0.1, 26, 26 + i * 16, 0, i % 2 ? COL.PINK : COL.BLUE); yield until(() => P.brk > 0); if (T.skip) return; yield 1.8;
    P.brk = 0; P.gauge = 0; go('bomb'); P.lv.bomb = 3; g.ring(0, g.H * 0.3, 0, 30, 24, 0, COL.PINK); yield until(() => P.bombT > 0); if (T.skip) return; yield 2;
    go('end'); yield 1.6;
  };
  yield* steps();
  // Hand over a clean slate so practice never affects the real run.
  wipe(); g.items.length = g.missiles.length = 0; g.tut = null; const { x, y } = P; P.reset(); P.x = x; P.y = y; P.intro = 0; P.wasFoc = false; g.score = g.shown = 0; g.resetStats(); g.save.data.tutorial = false; g.save.write();
}
