import { RenderCore } from './render/renderer.js';
import { Stage } from './render/stage.js';
import { Models, makeEnv } from './render/models.js';
import { FX } from './render/sprites.js';
import { Governor, isTouch } from './core/quality.js';
import { Input } from './core/input.js';
import { Save } from './core/save.js';
import { Audio } from './core/audio.js';
import { UI } from './ui/ui.js';
import { Game } from './game/game.js';

const PAD = { up: 'u', down: 'd', left: 'l', right: 'r' };
const body = document.body, boot = document.querySelector('#boot');

class App {
  constructor() {
    this.save = new Save(); this.audio = new Audio(this.save); if (isTouch()) body.classList.add('touch');
    const rc = this.rc = new RenderCore(document.querySelector('#view')); if (this.save.data.quality !== 'auto') rc.tier = this.save.data.quality; rc.setTier(rc.tier);
    this.stage = new Stage(rc); this.models = new Models(rc.scene, makeEnv(rc.renderer)); this.gov = new Governor(rc); this.input = new Input(this.save); this.ui = new UI(this);
    const g = this.game = new Game(rc, this.stage, this.models, this.audio, this.ui, this.save); g.input = this.input; g.title = (m, s, t) => this.titleScene(m, s, t);
    this.state = 'title'; this.input.playing = () => this.state === 'play' && !this.ui.isOpen; this.input.nav = (a) => this.nav(a); this.input.bindTouch(document.querySelector('#view'), document.querySelectorAll('.tb'));
    this.input.onDevice = (d) => { const t = d === 'touch'; if (t !== body.classList.contains('touch')) { body.classList.toggle('touch', t); rc.resize(); } body.classList.toggle('nocursor', !t); };
    const wake = () => this.audio.unlock(); addEventListener('pointerdown', wake); addEventListener('keydown', wake); addEventListener('touchend', wake);
    document.addEventListener('visibilitychange', () => { if (document.hidden && this.state === 'play') this.pause(); this.audio.suspend(document.hidden); this.gov.skip = 1; });
    document.addEventListener('contextmenu', (e) => e.preventDefault());
    rc.renderer.domElement.addEventListener('webglcontextlost', (e) => { e.preventDefault(); if (this.state === 'play') this.pause(); });
    // Fullscreen: F on a keyboard, the corner icon on touch screens. iPhone Safari has no page fullscreen, so the icon stays hidden there.
    this.canFull = !!(document.fullscreenEnabled || document.webkitFullscreenEnabled); const fb = document.querySelector('#full'); fb.hidden = !this.canFull; fb.addEventListener('click', () => this.fullscreen(true));
    addEventListener('keydown', (e) => { if (e.code === 'KeyF' && !e.repeat && !e.ctrlKey && !e.metaKey && !e.altKey) this.fullscreen(true); });
    addEventListener('keydown', (e) => { if (/^Key[A-Z]$/.test(e.code) && !e.repeat) this.code('key', e.key.toUpperCase().slice(0, 1)); });
    this.ui.menu.addEventListener('pointerdown', (e) => { if (e.target.closest('.logo')) this.code('tap', 'T'); });
    const fc = () => { fb.classList.toggle('on', !!(document.fullscreenElement || document.webkitFullscreenElement)); this.gov.skip = 1; }; document.addEventListener('fullscreenchange', fc); document.addEventListener('webkitfullscreenchange', fc);
    this.applySettings(); rc.resize(); this.toTitle(); this.last = performance.now(); requestAnimationFrame((t) => this.loop(t));
  }
  applySettings() {
    const s = this.save.data; this.audio.volumes(); this.rc.shakeAmt = [0, .4, 1][s.shake]; const auto = s.quality === 'auto';
    if (this.qSet !== s.quality) { this.qSet = s.quality; this.gov.auto = auto; this.gov.reset(); this.rc.scale = 1; const want = auto ? this.rc.autoTier : s.quality; if (want !== this.rc.tier) this.rc.setTier(want); else this.rc.resize(); }
  }
  /** Ways into the secret level select, on the title screen only. */
  code(kind, v) {
    if (this.state !== 'title' || !this.ui.menu.classList.contains('title')) { this.typed = ''; return; }
    this.typed = (kind === this.typedBy ? this.typed || '' : '') + v; this.typedBy = kind; this.typed = this.typed.slice(-8); if (/NEPTUNE$|^uuddlrlr$|^T{7}|T{7}$/.test(this.typed)) { this.typed = ''; this.ui.secret(); return true; }
  }
  nav(a) { if (this.input.device === 'pad' && a in PAD && this.code('pad', PAD[a])) return; if (this.ui.nav(a)) return; if (a === 'pause' && this.state === 'play' && !this.game.over && !this.game.done) this.pause(); }
  play(from = null) { this.from = from; this.audio.unlock(); if (isTouch()) this.fullscreen(); this.ui.close(); this.ui.clearHud(); this.game.start(this.save.data.diff, 3, from); this.state = 'play'; this.audio.pause(false); document.querySelector('#hud').hidden = false; body.classList.add('playing'); this.input.edge = {}; }
  pause() { if (this.state !== 'play' || this.ui.isOpen) return; this.state = 'pause'; this.audio.pause(true); this.ui.pause(); }
  resume() { this.ui.close(); this.state = 'play'; this.audio.pause(false); this.input.edge = {}; this.gov.skip = 1; }
  toTitle() { this.game.stop(); this.stage.reset(1); this.stage.targetSpeed = 120; this.state = 'title'; this.audio.pause(false); this.audio.music('title'); document.querySelector('#hud').hidden = true; body.classList.remove('playing'); this.ui.clearHud(); this.ui.title(); }
  /** Without `toggle` this only enters, and only if the player has not left fullscreen on purpose. */
  fullscreen(toggle) {
    const d = document, el = d.documentElement; if (!this.canFull) return;
    if (d.fullscreenElement || d.webkitFullscreenElement) { if (toggle) { this.noFull = true; (d.exitFullscreen || d.webkitExitFullscreen).call(d)?.catch?.(() => {}); } return; }
    if (toggle) this.noFull = false; else if (this.noFull) return;
    (el.requestFullscreen || el.webkitRequestFullscreen).call(el, { navigationUI: 'hide' })?.catch?.(() => {});
  }
  titleScene(m, s, t) {
    const rc = this.rc, port = rc.portrait, x = port ? 0 : rc.viewH * rc.camera.aspect * .23, y = rc.camY + (port ? rc.viewH * .2 : 0) + Math.sin(t * .9) * 8, k = port ? 5 : 7.4, r = Math.sin(t * .5) * .5, rz = port ? -.2 : .32;
    m.push('player', x, y, 60, rz, r, k); const fl = (ox, oy, l, w) => { const c = Math.cos(rz), n = Math.sin(rz), X = ox * Math.cos(r) * k, Y = oy * k; s.push(x + X * c - Y * n, y + (X * n + Y * c) * .9, 50, rz - Math.PI / 2, l * k, w * k, FX.FLAME, ox, .3, .8, 1.15); }; fl(0, -31, 26, 7); fl(7, -27, 20, 5); fl(-7, -27, 20, 5);
    for (let i = 0; i < 9; i++) { const u = (t * .05 + i * .137) % 1; m.push('drone', (i % 2 ? -1 : 1) * (200 + i * 60) + Math.sin(t + i) * 30, rc.camY + rc.viewH * (.7 - u * 1.4), -170, Math.sin(t + i) * .2, Math.sin(t * 1.3 + i) * .5, 1.2); }
  }
  loop(now) {
    requestAnimationFrame((t) => this.loop(t)); const raw = Math.min(.1, (now - this.last) / 1000); this.last = now; this.gov.tick(raw); this.step(Math.min(raw, 1 / 24)); }
  step(dt, draw = true) {
    const inp = (this.input.scale = this.rc.pxScale, this.input.frame(dt)); if (this.ui.isOpen) { inp.pBank = inp.bank = false; }
    if (this.state !== 'pause') { this.game.update(dt, inp); this.rc.update(dt); } if (!draw) return; this.game.draw(); if (this.state !== 'title') this.ui.frame(this.game); this.rc.render();
  }
}

try {
  await Promise.all(['900 40px "Deluge Arcade"', '500 16px "Chakra Petch"'].map((f) => document.fonts.load(f)));
  window.app = new App(); boot.classList.add('off');
} catch (e) { console.error(e); boot.innerHTML = '<p>The game could not start. It needs a browser with WebGL 2 and hardware acceleration turned on.</p>'; }
