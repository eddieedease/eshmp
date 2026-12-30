import { SLOTS, SEG } from '../game/player.js';
import { DIFFS } from '../game/game.js';
import { LEVELS } from '../game/campaign.js';

const $ = (s) => document.querySelector(s), fmt = (n) => Math.round(n).toLocaleString('en-US');
const Q = ['auto', 'low', 'medium', 'high', 'ultra'], SHAKE = ['Off', 'Low', 'Full'];

/** The Halcyon from above, for the lives counter. */
const SHIP = '<svg viewBox="0 0 32 32" aria-hidden="true"><path fill="#f1ebdc" d="M16 1l2.6 9 .8 5L30 21v3l-10.600 1.200L18.500 29h-5l-.9-3.800L2 24v-3l10.600-6 .8-5z"/><path fill="#ff3b3f" d="M12.600 15L6 22.500l6.600 1zM19.400 15l6.600 7.500-6.600 1zM2 16h1.800v9H2zM28.200 16H30v9h-1.800z"/><path fill="#123543" d="M16 8l1.500 5v4h-3v-4z"/><path fill="#59e6ff" d="M14 29h4l-2 3z"/></svg>';

/** DOM HUD and menus. HUD nodes are only touched when their value changes. */
export class UI {
  constructor(app) {
    this.app = app; this.c = {}; this.stack = []; this.menu = $('#menu'); this.hud = $('#hud');
    const pips = (s) => (s.max < 9 ? `<span class="pips">${'<i></i>'.repeat(s.max)}</span>` : ''), row = (s) => `<li class="${s.id}"><span>${s.name}</span>${pips(s)}</li>`;
    $('#h-meter').innerHTML = $('#bar ol').innerHTML = SLOTS.map(row).join(''); const a = [...document.querySelectorAll('#h-meter li')], b = [...document.querySelectorAll('#bar li')]; this.li = a.map((e, i) => [e, b[i]]);
    this.menu.addEventListener('pointerover', (e) => { const i = e.target.closest('.it'); if (i && e.pointerType === 'mouse') this.sel(+i.dataset.i, true); });
    this.menu.addEventListener('click', (e) => { const el = e.target.closest('.it'); if (!el) return; this.app.audio.unlock(); this.sel(+el.dataset.i, true); const it = this.items[this.i]; if (it.adj) { const r = el.getBoundingClientRect(); this.adj(e.clientX > r.left + r.width * .72 || !e.clientX ? 1 : e.clientX > r.left + r.width * .5 ? -1 : 1); } else this.nav('ok'); });
  }
  set(k, v, fn) { if (this.c[k] !== v) { const p = this.c[k]; this.c[k] = v; fn(v, p); } }

  /* ---- HUD ---- */
  frame(g) {
    const P = g.player, L = P.lv; g.shown += (g.score - g.shown) * .25; if (g.score - g.shown < 5) g.shown = g.score; const T = (id) => (v) => { $(id).textContent = v; };
    this.set('sc', fmt(g.shown), T('#h-score')); const hi = Math.max(this.app.save.data.hi[g.diffKey] || 0, g.score); this.set('hi', fmt(hi), T('#h-hi')); this.set('df', g.diff.name, T('#h-diff')); this.set('st', g.lvlI, (v) => T('#h-stage')(`${v + 1} — ${LEVELS[v].name}`));
    this.set('lv', Math.max(0, P.lives), (v) => { const e = $('#h-lives'); e.innerHTML = v > 5 ? `${SHIP}<span>×${v}</span>` : SHIP.repeat(v) || '—'; e.setAttribute('aria-label', `${v} ships left`); });
    SLOTS.forEach((s, i) => { if (!(s.id in L)) return; this.set('m' + s.id, L[s.id], (v, p) => this.li[i].forEach((li) => { li.querySelectorAll('.pips i').forEach((e, j) => e.classList.toggle('on', j < v)); li.classList.toggle('max', v >= s.max); if (p !== undefined && v > p) { li.classList.remove('pop'); void li.offsetWidth; li.classList.add('pop'); } })); });
    const lit = P.lit, may = P.brk, ult = may === 1 && P.gauge2 >= 1, scale = (sel, v) => { $(sel).style.transform = `scaleX(${v / 300})`; };
    this.set('cur', lit, (v) => this.li.forEach((r, i) => r.forEach((e) => e.classList.toggle('cur', i === v))));
    this.set('rch', may ? -1 : Math.floor(P.gauge / SEG + 1e-6), (v) => this.li.forEach((r, i) => r[1].classList.toggle('reached', i < v)));
    this.set('g1', Math.round((may ? P.brkT / P.brkMax : P.gauge) * 300), (v) => { scale('#bar .b1 u', v); scale('#h-brk i', v); }); this.set('g2', Math.round(P.gauge2 * 300), (v) => scale('#bar .b2 u', v));
    this.set('bs', `${may}|${lit}|${ult}`, () => {
      const full = SLOTS[lit]?.id === 'mayhem', b = $('.tb.bank'); $('#h-brk').className = `brk${full || ult ? ' full' : ''}${may ? ' live' : ''}`; $('#bar').className = `${full ? 'full ' : ''}${may ? 'may ' : ''}${may === 2 ? 'ult ' : ''}${ult ? 'ready' : ''}`;
      $('#bar .b2').hidden = may !== 1; $('#bar ol').hidden = !!may; $('#bar .b1>span').hidden = !may; $('#bar .b2>span').textContent = ult ? 'ULTIMATE MAYHEM READY' : 'ULTIMATE MAYHEM'; $('.field').classList.toggle('mayhem', !!may); $('.field').classList.toggle('ultimate', may === 2);
      b.classList.toggle('hot', lit >= 0 && !full); b.classList.toggle('red', full || ult); b.querySelector('small').textContent = ult ? 'ULTIMATE' : lit >= 0 ? SLOTS[lit].name : '';
    });
    this.set('bt', may ? `${may === 2 ? 'ULTIMATE' : 'MAYHEM'} ${P.brkT.toFixed(1)}` : lit >= 0 ? SLOTS[lit].name : '', (v) => { $('#h-brk em').textContent = $('#bar .b1>span').textContent = v; });
    this.tutorial(g);
    const b = g.boss; this.set('bo', !!b && !b.armor || !!b && b.phase > 0, (v) => { $('#h-boss').hidden = !v; });
    if (b) { this.set('bn', b.name, T('#b-name')); this.set('bp', b.phases - b.phase - 1, (v) => T('#b-pips')('◆'.repeat(Math.max(0, v)))); this.set('bT', Math.max(0, b.tl).toFixed(0), T('#b-time')); this.set('bh', Math.round(Math.max(0, b.hp / b.max) * 300), (v) => { $('#h-boss i').style.transform = $('#h-boss u').style.transform = `scaleX(${v / 300})`; }); }
  }
  banner(t, cls = '', sub = '') { const d = document.createElement('div'); d.className = cls; d.textContent = t; if (sub) { const s = document.createElement('small'); s.textContent = sub; d.append(s); } $('#banner').replaceChildren(d); clearTimeout(this.bT); this.bT = setTimeout(() => d.remove(), 2200); }
  warning(name) { const w = $('#warning'); w.querySelector('span').textContent = name; w.hidden = false; clearTimeout(this.wT); this.wT = setTimeout(() => { w.hidden = true; }, 3000); }
  tutorial(g) {
    const d = this.app.input.device, T = g.tut; this.set('tsk', T ? Math.round(T.hold * 100) : 0, (v) => { const e = $('#tut .skip'); e.style.setProperty('--p', v + '%'); e.classList.toggle('on', v > 0); });
    this.set('tut', T?.step ? `${T.step}|${d}` : '', (key) => {
      document.querySelectorAll('.hl').forEach((e) => e.classList.remove('hl')); const el = $('#tut'); el.hidden = !key; if (!key) return;
      const v = T.view(d); el.querySelector('b').innerHTML = v.title; el.querySelector('p').textContent = v.text; el.querySelector('.skip').innerHTML = v.skip;
      el.querySelector('.dots').innerHTML = v.i < 0 ? '' : Array.from({ length: v.n }, (_, i) => `<i class="${i <= v.i ? 'on' : ''}"></i>`).join(''); if (v.hl) document.querySelectorAll(v.hl).forEach((e) => e.classList.add('hl'));
    });
  }
  /** Between-level score card; call without arguments to dismiss it. */
  tally(title, rows) { const el = $('#tally'); el.hidden = !title; el.innerHTML = title ? `<h3>${title}</h3>` + rows.map(([a, b, c], i) => `<p style="animation-delay:${.45 + i * .55}s"><span>${a}</span><em>${b}</em><b>${c ? '+' + fmt(c) : '—'}</b></p>`).join('') : ''; }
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
    this.open('title', `<div><h1 class="logo"><span class="s">Scarlet</span><span class="d">Deluge</span></h1><p class="tag">The sea took the capital. Something is taking the sea.</p><div class="list"></div><p class="hint"></p></div>`, [
      { t: 'START', h: 'Take the Halcyon out over the drowned capital.', go: () => this.app.play() },
      { t: 'MODE', val: () => DIFFS[s.diff].name + (s.hi[s.diff] ? ` · ${fmt(s.hi[s.diff])}` : ''), adj: (d) => { s.diff = D[(D.indexOf(s.diff) + d + 3) % 3]; this.items[1].h = H[s.diff]; }, h: H[s.diff] },
      { t: 'OPTIONS', h: 'Graphics quality, volume and controls.', go: () => this.options(() => this.title(2)) },
      { t: 'HOW TO PLAY', h: 'Lock-on, the power bar and Mayhem.', go: () => this.how(() => this.title(3)) },
      ...(this.app.canFull ? [{ t: 'FULLSCREEN', h: 'Toggle fullscreen. On a keyboard, press F at any time.', go: () => this.app.fullscreen(true) }] : []),
    ]); this.sel(i, true);
  }
  /** Secret level select; see the README for how to open it. */
  secret() {
    this.app.audio.play('ready'); const back = () => this.title(), pick = LEVELS.flatMap((L, i) => [{ t: `${i + 1} ${L.name}`, h: 'Start at the beginning of this level.', go: () => this.app.play({ level: i }) }, { t: `${i + 1} BOSS: ${L.boss}`, h: 'Straight to the boss, with upgrades to match.', go: () => this.app.play({ level: i, boss: true }) }]);
    this.open('sheet', '<div class="card"><h2>Level select</h2><p>Uses the mode picked on the title screen. Scores from here are not saved.</p><div class="list"></div><p class="hint"></p></div>', [...pick, { t: 'BACK', go: back }], back);
  }
  options(back) {
    const s = this.app.save.data, rng = (k, a, b) => (d) => { s[k] = Math.max(a, Math.min(b, s[k] + d)); }, tog = (k) => () => { s[k] = !s[k]; }, bar = (v) => '▮'.repeat(v) + '▯'.repeat(10 - v), on = (v) => (v ? 'On' : 'Off');
    this.open('sheet', `<div class="card"><h2>Options</h2><div class="list"></div><p class="hint"></p></div>`, [
      { t: 'QUALITY', val: () => (s.quality === 'auto' ? `Auto (${this.app.rc.tier})` : s.quality[0].toUpperCase() + s.quality.slice(1)), adj: (d) => { s.quality = Q[(Q.indexOf(s.quality) + d + Q.length) % Q.length]; }, h: 'Auto picks a level for this device and adjusts it to keep the game smooth.' },
      { t: 'MUSIC', val: () => bar(s.music), adj: rng('music', 0, 10) }, { t: 'SOUND', val: () => bar(s.sfx), adj: rng('sfx', 0, 10) },
      { t: 'SCREEN SHAKE', val: () => SHAKE[s.shake], adj: (d) => { s.shake = (s.shake + d + 3) % 3; } }, { t: 'AUTO-FIRE', val: () => on(s.autofire), adj: tog('autofire'), h: 'Fire without holding the button. Touch controls always fire automatically.' },
      { t: 'VIBRATION', val: () => on(s.rumble), adj: tog('rumble'), h: 'Controller rumble and phone vibration.' }, { t: 'TOUCH SPEED', val: () => s.sens.toFixed(1) + '×', adj: (d) => { s.sens = Math.max(.8, Math.min(2.4, +(s.sens + d * .1).toFixed(1))); }, h: 'How far the ship moves for each swipe.' }, { t: 'BACK', go: back },
    ], back);
  }
  how(back) {
    this.open('sheet', `<div class="card"><h2>How to play</h2>
      <p><b>Focus</b> stops your guns, slows you down and opens a huge lock-on circle. Everything it reaches gets painted. Let go to launch a missile at every lock: the bigger the volley, the higher the score multiplier.</p>
      <p><b>The bar</b> at the bottom fills as you destroy enemies and grab green capsules. One button, Bank, and your timing decides: press early for a bomb, wait for Shot, Lock, Wing or Shield.</p>
      <p><b>Mayhem</b> is at the end of the bar: maximum firepower, a missile storm and extra enemies to feast on. A second bar appears; fill that too and press Bank again for <b>Ultimate Mayhem</b>.</p>
      <table><tr><th></th><th>Keyboard</th><th>Controller</th><th>Touch</th></tr><tr><td>Move</td><td>Arrows / WASD</td><td>Stick / D-pad</td><td>Drag anywhere</td></tr><tr><td>Shot</td><td>J</td><td>A</td><td>Automatic</td></tr><tr><td>Focus</td><td>K</td><td>X / RB / RT</td><td>Button or 2nd finger</td></tr><tr><td>Bank</td><td>L</td><td>B / Y / LB / LT</td><td>Button</td></tr><tr><td>Fullscreen</td><td>F</td><td>Options</td><td>Corner icon</td></tr></table>
      <p>Only the small dot in the middle of your ship can be hit.</p><div class="list"></div></div>`, [{ t: 'BACK', go: back }], back);
  }
  pause() { const back = () => this.app.resume(); this.open('sheet', `<div class="card"><h2>Paused</h2><div class="list"></div></div>`, [{ t: 'RESUME', go: back }, { t: 'OPTIONS', go: () => this.options(() => this.pause()) }, { t: 'HOW TO PLAY', go: () => this.how(() => this.pause()) }, { t: 'RESTART', go: () => this.app.play(this.app.from) }, { t: 'QUIT TO TITLE', go: () => this.app.toTitle() }], back); }
  gameOver() {
    const g = this.app.game, it = []; this.record(g); if (g.credits > 0) it.push({ t: `CONTINUE (${g.credits} LEFT)`, go: () => { this.close(); g.continue_(); } }); it.push({ t: 'RESTART', go: () => this.app.play(this.app.from) }, { t: 'QUIT TO TITLE', go: () => this.app.toTitle() });
    setTimeout(() => this.open('sheet', `<div class="card"><h2>${g.lvl.lost}</h2><p>Score ${fmt(g.score)}. ${g.credits > 0 ? 'Continuing resets your score but keeps part of your power.' : 'No continues left.'}</p><div class="list"></div></div>`, it), 700);
  }
  record(g) { if (g.cheat) return false; const h = this.app.save.data.hi, was = h[g.diffKey] || 0; if (g.score > was) { h[g.diffKey] = Math.round(g.score); this.app.save.write(); return true; } return false; }
  results() {
    const g = this.app.game, s = g.stats, P = g.player, kr = s.kills / Math.max(1, s.spawned), clearB = 5e6, lifeB = Math.max(0, P.lives) * 1e6, killB = Math.round(kr * 100) * 5e4, missB = s.deaths === 0 ? 1e7 : 0; g.score += clearB + lifeB + killB + missB; const nw = this.record(g);
    const pt = kr * 50 + Math.max(0, 30 - s.deaths * 10) + Math.min(20, s.maxLock / 2) - (3 - g.credits) * 15, rank = pt > 92 ? 'S' : pt > 78 ? 'A' : pt > 60 ? 'B' : pt > 40 ? 'C' : 'D';
    this.open('sheet', `<div class="card"><span class="rank">${rank}</span><h2>The rain is back</h2><table class="res"><tr><td>Enemies destroyed</td><td>${s.kills} / ${s.spawned}</td></tr><tr><td>Biggest volley</td><td>×${s.maxLock}</td></tr><tr><td>Bullets grazed</td><td>${fmt(s.graze)}</td></tr><tr><td>Ships lost</td><td>${s.deaths}</td></tr><tr><td>Clear bonus</td><td>${fmt(clearB + killB)}</td></tr><tr><td>Remaining ships</td><td>${fmt(lifeB)}</td></tr>${missB ? `<tr><td>No-miss bonus</td><td>${fmt(missB)}</td></tr>` : ''}<tr class="tot"><td>${nw ? 'New high score' : 'Total'}</td><td>${fmt(g.score)}</td></tr></table><div class="list"></div></div>`, [{ t: 'PLAY AGAIN', go: () => this.app.play(this.app.from) }, { t: 'TITLE SCREEN', go: () => this.app.toTitle() }]);
  }
}
