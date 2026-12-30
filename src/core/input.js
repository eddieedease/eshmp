/** Keyboard, gamepad and touch merged into one state object per frame. */
const KEYS = { ArrowLeft: 'l', KeyA: 'l', ArrowRight: 'r', KeyD: 'r', ArrowUp: 'u', KeyW: 'u', ArrowDown: 'd', KeyS: 'd', KeyZ: 'shot', KeyJ: 'shot', KeyX: 'focus', KeyK: 'focus', ShiftLeft: 'focus', ShiftRight: 'focus', KeyC: 'bank', Space: 'brk', KeyL: 'bomb', KeyV: 'bomb', Escape: 'pause', KeyP: 'pause', Enter: 'ok' };
// Standard mapping: A shot, X/RB/RT focus, Y/LB bank, B bomb, LT break
const PAD = { 0: 'shot', 2: 'focus', 5: 'focus', 7: 'focus', 3: 'bank', 4: 'bank', 1: 'bomb', 6: 'brk', 9: 'pause' };

export class Input {
  constructor(save) {
    this.save = save; this.k = {}; this.edge = {}; this.pad = {}; this.touch = { dx: 0, dy: 0, focus: false }; this.fingers = new Map(); this.nav = () => {}; this.device = 'key'; this.onDevice = () => {}; this.scale = 1; this.playing = () => false; this.ax = [0, 0]; this.rep = {};
    addEventListener('keydown', (e) => {
      const a = KEYS[e.code]; if (!a) return; if (['Space', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight'].includes(e.code)) e.preventDefault(); this.setDevice('key');
      if (!e.repeat) { if (!this.k[a]) this.edge[a] = true; this.k[e.code] = true; }
      const n = { l: 'left', r: 'right', u: 'up', d: 'down', shot: 'ok', ok: 'ok', brk: 'ok', focus: 'back', pause: 'pause' }[a]; if (n && !(e.repeat && (n === 'ok' || n === 'back' || n === 'pause'))) this.nav(n);
    });
    addEventListener('keyup', (e) => { this.k[e.code] = false; });
    addEventListener('blur', () => { this.k = {}; this.fingers.clear(); this.touch.focus = false; this.btn = {}; document.querySelectorAll('.tb.on').forEach((b) => b.classList.remove('on')); });
    addEventListener('gamepadconnected', () => this.setDevice('pad'));
    this.btn = {};
  }
  setDevice(d) { if (this.device !== d) { this.device = d; this.onDevice(d); } }
  /** Drag anywhere to fly; a second finger on the field works as focus. */
  bindTouch(surface, buttons) {
    const opt = { passive: false };
    surface.addEventListener('pointerdown', (e) => { if (e.pointerType === 'mouse' || !this.playing()) return; e.preventDefault(); this.setDevice('touch'); this.fingers.set(e.pointerId, { x: e.clientX, y: e.clientY }); }, opt);
    addEventListener('pointermove', (e) => { const f = this.fingers.get(e.pointerId); if (!f) return; const lead = this.fingers.keys().next().value === e.pointerId; if (lead) { this.touch.dx += e.clientX - f.x; this.touch.dy -= e.clientY - f.y; } f.x = e.clientX; f.y = e.clientY; }, opt);
    const up = (e) => this.fingers.delete(e.pointerId); addEventListener('pointerup', up); addEventListener('pointercancel', up);
    for (const b of buttons) {
      const a = b.dataset.a; const down = (e) => { e.preventDefault(); e.stopPropagation(); try { b.setPointerCapture(e.pointerId); } catch { /* synthetic */ } this.setDevice('touch'); this.btn[a] = true; this.edge[a] = true; b.classList.add('on'); if (a === 'pause') this.nav('pause'); };
      const off = () => { this.btn[a] = false; b.classList.remove('on'); }; b.addEventListener('pointerdown', down, opt); b.addEventListener('pointerup', off); b.addEventListener('pointercancel', off); b.addEventListener('contextmenu', (e) => e.preventDefault());
    }
  }
  down(a) { if (this.btn[a] || this.pad[a]) return true; for (const c in this.k) if (this.k[c] && KEYS[c] === a) return true; return false; }
  pollPad(dt) {
    const ps = navigator.getGamepads ? navigator.getGamepads() : []; let p = null; for (const q of ps) if (q && q.connected) { p = q; if (q.buttons.some((b) => b.pressed)) break; } this.gp = p; if (!p) { this.pad = {}; this.ax = [0, 0]; return; }
    const now = {}; p.buttons.forEach((b, i) => { if (b.pressed || b.value > .4) { const a = PAD[i]; if (a) now[a] = true; } });
    let x = p.axes[0] || 0, y = -(p.axes[1] || 0); const m = Math.hypot(x, y), dz = .16; if (m < dz) x = y = 0; else { const k = Math.min(1, (m - dz) / (.92 - dz)) / m; x *= k; y *= k; }
    const b = (i) => p.buttons[i]?.pressed; if (b(14)) x = -1; if (b(15)) x = 1; if (b(12)) y = 1; if (b(13)) y = -1; if (b(12) || b(13) || b(14) || b(15)) { const l = Math.hypot(x, y) || 1; if (l > 1) { x /= l; y /= l; } } this.ax = [x, y];
    for (const a in now) if (!this.pad[a]) { this.edge[a] = true; const n = { shot: 'ok', bomb: 'back', pause: 'pause' }[a]; if (n) this.nav(n); }
    if (Object.keys(now).length || m > .3) this.setDevice('pad'); this.pad = now;
    const dir = y > .55 ? 'up' : y < -.55 ? 'down' : x < -.55 ? 'left' : x > .55 ? 'right' : null; if (dir !== this.rep.d) { this.rep = { d: dir, t: .38 }; if (dir) this.nav(dir); } else if (dir && (this.rep.t -= dt) < 0) { this.rep.t = .11; this.nav(dir); }
  }
  frame(dt) {
    this.pollPad(dt); let mx = (this.down('r') ? 1 : 0) - (this.down('l') ? 1 : 0), my = (this.down('u') ? 1 : 0) - (this.down('d') ? 1 : 0); if (mx && my) { mx *= .7071; my *= .7071; } if (!mx && !my) [mx, my] = this.ax;
    const s = this.save.data, touching = this.fingers.size > 0, t = this.touch, sens = (s.sens || 1.3) / this.scale, focus = this.down('focus') || this.fingers.size > 1;
    const o = { mx, my, dx: t.dx * sens, dy: t.dy * sens, shot: this.down('shot') || s.autofire || touching || this.device === 'touch', focus, pBank: !!this.edge.bank, pBreak: !!this.edge.brk, pBomb: !!this.edge.bomb };
    t.dx = t.dy = 0; this.edge = {}; return o;
  }
  rumble(p, ms) {
    if (!this.save.data.rumble) return;
    if (this.device === 'pad') this.gp?.vibrationActuator?.playEffect?.('dual-rumble', { duration: ms, strongMagnitude: Math.min(1, p), weakMagnitude: Math.min(1, p * .8) }).catch(() => {}); else if (this.device === 'touch' && navigator.userActivation?.hasBeenActive !== false) navigator.vibrate?.(Math.min(60, ms * p * .25));
  }
}
