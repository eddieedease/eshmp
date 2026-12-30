// Dev autopilot. In the browser console: const { bot, freeze } = await import('/tools/bot.js'); freeze(); bot(30)
// Runs the simulation headlessly (far faster than real time) and reports balance numbers.
import { SLOTS } from '../src/game/player.js';

export function freeze() { app.loop = () => {}; app.gov.auto = false; app.save.write = () => {}; app.game.noTutorial = true; }
export function show() { app.step(1 / 60); app.ui.clearHud(); }
// Upgrades the weakest system, saving every third purchase for Mayhem; takes Ultimate whenever it is ready.
function plan(P) {
  if (P.brk) return P.brk === 1 && P.gauge2 >= 1; const want = [1, 2, 3, 4].filter((i) => P.lv[SLOTS[i].id] < SLOTS[i].max), save = app.game.stats.banked % 3 === 2 || !want.length;
  if (P.lit === 5) return true;
  return P.lit === (save ? 5 : want.sort((a, b) => P.lv[SLOTS[a].id] - P.lv[SLOTS[b].id])[0]);
}
export function bot(sec, { stop, god = true, bank = true } = {}) {
  const g = app.game, I = app.input, frame = I.frame, end = g.stats.time + sec, t0 = performance.now(); g.god = god; app.state = 'play'; app.ui.record = () => false; // never touch real high scores
   let n = 0, maxB = 0, sumB = 0, maxE = 0, hits = 0, worst = 0, hold = 0;
  const P = g.player, hit = P.hit; P.hit = function () { if (this.inv <= 0 && this.dead <= 0) { hits++; if (god) this.inv = 1; } hit.call(this); };
  I.frame = () => {
    const cap = g.items.find((q) => q.kind === 'cap' && q.y < 80), e = g.enemies.filter((q) => q.alive && !q.armor && q.y < g.H / 2).sort((a, b) => b.max - a.max)[0]; let tx = 0, ty = -g.H / 2 + 110; if (cap) { tx = cap.x; ty = cap.y; } else if (e) tx = e.x + Math.sin(g.time * 1.3) * 50;
    hold += 1 / 60; const c = (v) => Math.max(-1, Math.min(1, v / 20)); return { mx: c(tx - P.x), my: c(ty - P.y), dx: 0, dy: 0, shot: true, focus: hold % 1.1 < 0.85, pBank: bank && plan(P), pBomb: false };
  };
  try { while (g.stats.time < end && n < 40000 && !app.ui.isOpen && !(stop && stop(g))) { const a = performance.now(); app.step(1 / 60, false); worst = Math.max(worst, performance.now() - a); n++; maxB = Math.max(maxB, g.bul.n); sumB += g.bul.n; maxE = Math.max(maxE, g.enemies.length); } } finally { I.frame = frame; delete P.hit; }
  return `t=${g.stats.time.toFixed(0)} score=${g.score} kills=${g.stats.kills}/${g.stats.spawned} bullets max=${maxB} avg=${(sumB / n) | 0} enemies=${maxE} hits=${hits} lv=${Object.values(P.lv)} banked=${g.stats.banked} mayhems=${g.stats.breaks} gauge=${P.gauge.toFixed(2)}/${P.gauge2.toFixed(2)} brk=${P.brk} ms=${((performance.now() - t0) / n).toFixed(3)} worst=${worst.toFixed(1)} boss=${g.boss ? g.boss.name + ':' + g.boss.phase + ':' + (g.boss.hp | 0) + ':' + (g.boss.tl | 0) : '-'} menu=${app.ui.isOpen}`;
}
