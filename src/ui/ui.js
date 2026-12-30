import { SLOTS } from '../game/player.js';
import { DIFFS } from '../game/game.js';

const $ = (s) => document.querySelector(s), fmt = (n) => Math.round(n).toLocaleString('en-US');
const Q = ['auto', 'low', 'medium', 'high', 'ultra'], SHAKE = ['Off', 'Low', 'Full'];

/** DOM HUD and menus. HUD nodes are only touched when their value changes. */
export class UI {
  constructor(app) {
    this.app = app; this.c = {}; this.stack = []; this.menu = $('#menu'); this.hud = $('#hud');
    $('#h-meter').innerHTML = SLOTS.map((s) => `<li><span>${s.name}</span><span class="pips">${'<i></i>'.repeat(s.max)}</span></li>`).join(''); this.li = [...document.querySelectorAll('#h-meter li')];
    this.menu.addEventListener('pointerover', (e) => { const i = e.target.closest('.it'); if (i && e.pointerType === 'mouse') this.sel(+i.dataset.i, true); });
    this.menu.addEventListener('click', (e) => { const el = e.target.closest('.it'); if (!el) return; this.app.audio.unlock(); this.sel(+el.dataset.i, true); const it = this.items[this.i]; if (it.adj) { const r = el.getBoundingClientRect(); this.adj(e.clientX > r.left + r.width * .72 || !e.clientX ? 1 : e.clientX > r.left + r.width * .5 ? -1 : 1); } else this.nav('ok'); });
  }
  set(k, v, fn) { if (this.c[k] !== v) { const p = this.c[k]; this.c[k] = v; fn(v, p); } }

  /* ---- HUD ---- */
  frame(g) {
    const P = g.player, L = P.lv; g.shown += (g.score - g.shown) * .25; if (g.score - g.shown < 5) g.shown = g.score; const T = (id) => (v) => { $(id).textContent = v; };
    this.set('sc', fmt(g.shown), T('#h-score')); const hi = Math.max(this.app.save.data.hi[g.diffKey] || 0, g.score); this.set('hi', fmt(hi), T('#h-hi')); this.set('df', g.diff.name, T('#h-diff'));
    this.set('lv', Math.max(0, P.lives), (v) => T('#h-lives')(v > 5 ? '▲×' + v : '▲'.repeat(v) || '—')); this.set('bm', L.bomb, (v) => T('#h-bombs')('●'.repeat(v) || '—'));
    SLOTS.forEach((s, i) => { this.set('m' + s.id, L[s.id], (v, p) => { [...this.li[i].querySelectorAll('.pips i')].forEach((e, j) => e.classList.toggle('on', j < v)); this.li[i].classList.toggle('max', v >= s.max); if (p !== undefined && v > p) { this.li[i].classList.remove('pop'); void this.li[i].offsetWidth; this.li[i].classList.add('pop'); } }); });
    this.set('cur', P.cursor, (v) => { this.li.forEach((e, i) => e.classList.toggle('cur', i === v)); const b = $('.tb.bank'); b.classList.toggle('hot', v >= 0); b.querySelector('small').textContent = v >= 0 ? SLOTS[v].name : ''; });
    const live = P.brk > 0, full = P.gauge >= 1 && P.brk < 2, k = live && !full ? P.brkT / P.brkMax : P.gauge; this.set('bk', Math.round(k * 200), (v) => { $('#h-brk i').style.transform = `scaleX(${v / 200})`; });
    this.set('bs', `${P.brk}${full}`, () => { $('#h-brk').className = `brk${full ? ' full' : ''}${live ? ' live' : ''}`; $('.tb.break').classList.toggle('hot', full); });
    this.set('bt', full ? (live ? 'DOUBLE READY' : 'READY') : live ? `${P.brk === 2 ? 'DOUBLE ' : ''}${P.brkT.toFixed(1)}` : `${Math.floor(P.gauge * 100)}%`, (v) => { $('#h-brk em').textContent = v; });
    this.tutorial(g); this.bankTip(g);
    const b = g.boss; this.set('bo', !!b && !b.armor || !!b && b.phase > 0, (v) => { $('#h-boss').hidden = !v; });
    if (b) { this.set('bn', b.name, T('#b-name')); this.set('bp', b.phases - b.phase - 1, (v) => T('#b-pips')('◆'.repeat(Math.max(0, v)))); this.set('bT', Math.max(0, b.tl).toFixed(0), T('#b-time')); this.set('bh', Math.round(Math.max(0, b.hp / b.max) * 300), (v) => { $('#h-boss i').style.transform = $('#h-boss u').style.transform = `scaleX(${v / 300})`; }); }
  }
  banner(t, cls = '', sub = '') { const d = document.createElement('div'); d.className = cls; d.textContent = t; if (sub) { const s = document.createElement('small'); s.textContent = sub; d.append(s); } $('#banner').replaceChildren(d); clearTimeout(this.bT); this.bT = setTimeout(() => d.remove(), 2200); }
  warning(name) { const w = $('#warning'); w.querySelector('span').textContent = name; w.hidden = false; clearTimeout(this.wT); this.wT = setTimeout(() => { w.hidden = true; }, 3000); }
  tutorial(g) {
    const d = this.app.input.device, T = g.tut;
    this.set('tut', T?.step ? `${T.step}|${d}` : '', (key) => {
      document.querySelectorAll('.hl').forEach((e) => e.classList.remove('hl')); const el = $('#tut'); el.hidden = !key; if (!key) return;
      const v = T.view(d); el.querySelector('b').innerHTML = v.title; el.querySelector('p').textContent = v.text; el.querySelector('.skip').innerHTML = v.skip;
      el.querySelector('.dots').innerHTML = v.i < 0 ? '' : Array.from({ length: v.n }, (_, i) => `<i class="${i <= v.i ? 'on' : ''}"></i>`).join(''); if (v.hl) document.querySelectorAll(v.hl).forEach((e) => e.classList.add('hl'));
    });
  }
  /** First-capsule lesson. Follows the cursor and the input device; goes away for good after three banks. */
  bankTip(g) {
    const P = g.player, s = this.app.save.data, on = s.banks < 3 && !g.tut && P.cursor >= 0 && P.dead <= 0 && !g.over && !g.done;
    this.set('tip', on ? `${P.cursor}|${this.app.input.device}` : '', (v) => {
      $('#tip').hidden = !v; if (!v) return;
      const key = { key: 'Press <kbd>C</kbd>', pad: 'Press <kbd>Y</kbd> or <kbd>LB</kbd>', touch: 'Tap <kbd>BANK</kbd>' }[this.app.input.device];
      $('#tip b').innerHTML = `${key} to upgrade ${SLOTS[P.cursor].name}`;
      $('#tip span').textContent = 'Or keep the power: each green capsule moves the light to the next upgrade.';
    });
  }
  clearHud() { $('#banner').replaceChildren(); $('#warning').hidden = true; }

  /* ---- Menus ---- */
  open(cls, html, items, back) { this.menu.className = `show ${cls}`; this.menu.innerHTML = html; this.items = items; this.back = back; this.i = 0; this.render(); }
  render() { const l = this.menu.querySelector('.list'); if (!l) return; l.innerHTML = this.items.map((it, i) => `<button class="it${i === this.i ? ' sel' : ''}" data-i="${i}"><span>${it.t}</span>${it.val ? `<span class="v">${it.val()}</span>` : ''}</button>`).join(''); const h = this.menu.querySelector('.hint'); if (h) h.textContent = this.items[this.i].h || ''; }
  sel(i, quiet) { const n = this.items.length; i = (i + n) % n; if (i === this.i) return; this.i = i; [...this.menu.querySelectorAll('.it')].forEach((e, j) => e.classList.toggle('sel', j === i)); const h = this.menu.querySelector('.hint'); if (h) h.textContent = this.items[i].h || ''; this.menu.querySelectorAll('.it')[i].scrollIntoView({ block: 'nearest' }); this.app.audio.play('move'); }
  adj(d) { const it = this.items[this.i]; if (!it.adj) return; it.adj(d); this.app.save.write(); this.app.applySettings(); this.app.audio.play('move'); this.render(); }
  close() { this.menu.className = ''; this.menu.innerHTML = ''; this.items = null; this.back = null; }
  get isOpen() { return !!this.items; }
  nav(a) {
    if (!this.items) return false; const it = this.items[this.i];
    if (a === 'up') this.sel(this.i - 1); else if (a === 'down') this.sel(this.i + 1); else if (a === 'left') this.adj(-1); else if (a === 'right') this.adj(1);
    else if (a === 'ok') { if (it.go) { this.app.audio.play('ok'); it.go(); } else this.adj(1); } else if ((a === 'back' || a === 'pause') && this.back) { this.app.audio.play('back'); this.back(); } return true;
  }

  title(i = 0) {
    const s = this.app.save.data, D = Object.keys(DIFFS), H = { novice: 'Slower, thinner patterns and five ships.', arcade: 'The intended experience.', unlimited: 'Far more bullets. Enemies fire back when destroyed.' };
    this.open('title', `<div><h1 class="logo"><span class="s">Scarlet</span><span class="d">Deluge</span></h1><p class="tag">The sea took the capital. Something in it is still building warships.</p><div class="list"></div><p class="hint"></p></div>`, [
      { t: 'START', h: 'Take the Halcyon out over the drowned capital.', go: () => this.app.play() },
      { t: 'MODE', val: () => DIFFS[s.diff].name + (s.hi[s.diff] ? ` · ${fmt(s.hi[s.diff])}` : ''), adj: (d) => { s.diff = D[(D.indexOf(s.diff) + d + 3) % 3]; this.items[1].h = H[s.diff]; }, h: H[s.diff] },
      { t: 'OPTIONS', h: 'Graphics quality, volume and controls.', go: () => this.options(() => this.title(2)) },
      { t: 'HOW TO PLAY', h: 'Lock-on, the power meter and Break mode.', go: () => this.how(() => this.title(3)) },
      { t: 'FULLSCREEN', h: 'Toggle fullscreen.', go: () => this.app.fullscreen(true) },
    ]); this.sel(i, true);
  }
  options(back) {
    const s = this.app.save.data, rng = (k, a, b) => (d) => { s[k] = Math.max(a, Math.min(b, s[k] + d)); }, tog = (k) => () => { s[k] = !s[k]; }, bar = (v) => '▮'.repeat(v) + '▯'.repeat(10 - v), on = (v) => (v ? 'On' : 'Off');
    this.open('sheet', `<div class="card"><h2>Options</h2><div class="list"></div><p class="hint"></p></div>`, [
      { t: 'QUALITY', val: () => (s.quality === 'auto' ? `Auto (${this.app.rc.tier})` : s.quality[0].toUpperCase() + s.quality.slice(1)), adj: (d) => { s.quality = Q[(Q.indexOf(s.quality) + d + Q.length) % Q.length]; }, h: 'Auto picks a level for this device and adjusts it to keep the game smooth.' },
      { t: 'MUSIC', val: () => bar(s.music), adj: rng('music', 0, 10) }, { t: 'SOUND', val: () => bar(s.sfx), adj: rng('sfx', 0, 10) },
      { t: 'SCREEN SHAKE', val: () => SHAKE[s.shake], adj: (d) => { s.shake = (s.shake + d + 3) % 3; } }, { t: 'AUTO-FIRE', val: () => on(s.autofire), adj: tog('autofire'), h: 'Fire without holding the button. Touch controls always fire automatically.' },
      { t: 'VIBRATION', val: () => on(s.rumble), adj: tog('rumble'), h: 'Controller rumble and phone vibration.' }, { t: 'TOUCH SPEED', val: () => s.sens.toFixed(1) + '×', adj: (d) => { s.sens = Math.max(.8, Math.min(2.4, +(s.sens + d * .1).toFixed(1))); }, h: 'How far the ship moves for each swipe.' }, { t: 'TUTORIAL', val: () => on(s.tutorial), adj: tog('tutorial'), h: 'Play the tutorial at the start of the next run.' }, { t: 'BACK', go: back },
    ], back);
  }
  how(back) {
    this.open('sheet', `<div class="card"><h2>How to play</h2>
      <p><b>Focus</b> stops your guns, slows you down and opens a huge lock-on circle. Everything it reaches gets painted. Let go to launch a missile at every lock: the bigger the volley, the higher the score multiplier.</p>
      <p><b>Bank</b> green capsules move the light along the power meter. Press Bank to spend them on the lit system. Cash in early, or hold out for the one you want.</p>
      <p><b>Break</b> when the red gauge is full, triggers double damage and double locks, and turns all bullets into gold. Fill it again before it ends for Double Break.</p>
      <table><tr><th></th><th>Keyboard</th><th>Controller</th><th>Touch</th></tr><tr><td>Move</td><td>Arrows / WASD</td><td>Stick / D-pad</td><td>Drag anywhere</td></tr><tr><td>Shot</td><td>J / Z</td><td>A</td><td>Automatic</td></tr><tr><td>Focus</td><td>K / X / Shift</td><td>X / RB / RT</td><td>Button or 2nd finger</td></tr><tr><td>Bank</td><td>C</td><td>Y / LB</td><td>Button</td></tr><tr><td>Break</td><td>Space</td><td>LT</td><td>Button</td></tr><tr><td>Bomb</td><td>L / V</td><td>B</td><td>Button</td></tr></table>
      <p>Only the small dot in the middle of your ship can be hit.</p><div class="list"></div></div>`, [{ t: 'BACK', go: back }], back);
  }
  pause() { const back = () => this.app.resume(); this.open('sheet', `<div class="card"><h2>Paused</h2><div class="list"></div></div>`, [{ t: 'RESUME', go: back }, { t: 'OPTIONS', go: () => this.options(() => this.pause()) }, { t: 'HOW TO PLAY', go: () => this.how(() => this.pause()) }, { t: 'RESTART', go: () => this.app.play() }, { t: 'QUIT TO TITLE', go: () => this.app.toTitle() }], back); }
  gameOver() {
    const g = this.app.game, it = []; this.record(g); if (g.credits > 0) it.push({ t: `CONTINUE (${g.credits} LEFT)`, go: () => { this.close(); g.continue_(); } }); it.push({ t: 'RESTART', go: () => this.app.play() }, { t: 'QUIT TO TITLE', go: () => this.app.toTitle() });
    setTimeout(() => this.open('sheet', `<div class="card"><h2>Lost at sea</h2><p>Score ${fmt(g.score)}. ${g.credits > 0 ? 'Continuing resets your score but keeps part of your power.' : 'No continues left.'}</p><div class="list"></div></div>`, it), 700);
  }
  record(g) { const h = this.app.save.data.hi, was = h[g.diffKey] || 0; if (g.score > was) { h[g.diffKey] = Math.round(g.score); this.app.save.write(); return true; } return false; }
  results() {
    const g = this.app.game, s = g.stats, P = g.player, kr = s.kills / Math.max(1, s.spawned), clearB = 5e6, lifeB = Math.max(0, P.lives) * 1e6, killB = Math.round(kr * 100) * 5e4, missB = s.deaths === 0 ? 1e7 : 0; g.score += clearB + lifeB + killB + missB; const nw = this.record(g);
    const pt = kr * 50 + Math.max(0, 30 - s.deaths * 10) + Math.min(20, s.maxLock / 2) - (3 - g.credits) * 15, rank = pt > 92 ? 'S' : pt > 78 ? 'A' : pt > 60 ? 'B' : pt > 40 ? 'C' : 'D';
    this.open('sheet', `<div class="card"><span class="rank">${rank}</span><h2>Stage clear</h2><table class="res"><tr><td>Enemies destroyed</td><td>${s.kills} / ${s.spawned}</td></tr><tr><td>Biggest volley</td><td>×${s.maxLock}</td></tr><tr><td>Bullets grazed</td><td>${fmt(s.graze)}</td></tr><tr><td>Ships lost</td><td>${s.deaths}</td></tr><tr><td>Clear bonus</td><td>${fmt(clearB + killB)}</td></tr><tr><td>Remaining ships</td><td>${fmt(lifeB)}</td></tr>${missB ? `<tr><td>No-miss bonus</td><td>${fmt(missB)}</td></tr>` : ''}<tr class="tot"><td>${nw ? 'New high score' : 'Total'}</td><td>${fmt(g.score)}</td></tr></table><div class="list"></div></div>`, [{ t: 'PLAY AGAIN', go: () => this.app.play() }, { t: 'TITLE SCREEN', go: () => this.app.toTitle() }]);
  }
}
