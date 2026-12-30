import { level1 } from './level1.js';
import { level2 } from './level2.js';
import { level3 } from './level3.js';
import { tutorial } from './tutorial.js';

/**
 * The journey. Leviathan guards the drowned capital; its pipelines run west, out to where
 * the ocean used to be; and the last pipe goes straight up, to the ship that wanted it all. `hp` and `dens` tune a level on top of the chosen difficulty.
 */
export const LEVELS = [
  { name: 'THE DROWNED CAPITAL', script: level1, act: 0, speed: 150, music: 'stage', hp: .92, dens: .95, rush: 'drone', boss: 'LEVIATHAN', lost: 'Lost at sea' },
  { name: 'THE DRY SEA', script: level2, act: 4, speed: 190, music: 'desert', hp: 1, dens: .95, rush: 'scarab', boss: 'BEHEMOTH', lost: 'Lost in the dry sea',
    log: ['Leviathan was only the drain.', 'Its pipes run far out west.', 'There is no sea there any more.'] },
  { name: 'THE HIGH DARK', script: level3, act: 8, speed: 210, music: 'orbit', hp: 1.05, dens: .95, rush: 'swift', boss: 'ZIZ', lost: 'Lost in the high dark', songs: ['ark'],
    log: ['Half the sea is still missing.', 'One last pipe goes straight up.', 'Someone up there was thirsty.'] },
];

/** Music for this level and the next. The rest is dropped, since songs are big. */
const songsFrom = (i) => ['title', ...LEVELS.slice(i, i + 2).flatMap((L, j) => [L.music, ...(L.songs || []), ['boss', 'boss2', 'boss3'][i + j]])];

export function* campaign(g, from = 0, toBoss = false) {
  for (let i = from; i < LEVELS.length; i++) {
    const L = LEVELS[i];
    if (i === from) {
      g.lvl = L; g.lvlI = i; g.stage.reset(L.act); g.stage.targetSpeed = L.speed; g.audio.keep(songsFrom(i)); g.audio.music(L.music);
      if (i === 0 && !g.cheat && !g.noTutorial) yield* tutorial(g);
      if (toBoss) { Object.assign(g.player.lv, i ? { shot: 4, lock: 4, wing: 3, shield: 2 } : { shot: 3, lock: 3, wing: 2, shield: 2 }); yield 1; } else if (i) { Object.assign(g.player.lv, { shot: 3, lock: 2, wing: 2, shield: 1 }); yield 1; g.ui.banner(`STAGE ${i + 1}`, 'stage', L.name); }
    } else yield* voyage(g, i);
    g.mark = { ...g.stats }; yield* L.script(g, toBoss && i === from); g.wind = 0; g.pull = null;
  }
  yield .5; g.finish();
}

/** Between levels: tally up, light the boosters, and actually fly from one world to the next. */
function* voyage(g, i) {
  const L = LEVELS[i], P = g.player, S = g.stage, a = g.mark, b = g.stats;
  g.enemies.forEach((e) => { e.alive = false; }); g.clearBullets(true); if (P.brk) P.endMayhem();
  const cut = g.cut = { x: 0, y: -g.H * .24, boost: 0 }; g.ui.clearHud();
  const kills = b.kills - a.kills, all = Math.max(1, b.spawned - a.spawned), clean = b.deaths === a.deaths, rows = [['Enemies destroyed', Math.min(100, Math.round((kills / all) * 100)) + '%', Math.round((kills / all) * 100) * 3e4], ['Biggest volley', '×' + b.maxLock, b.maxLock * 5e4], ['Ships lost', b.deaths - a.deaths, clean ? 5e6 : 0]];
  g.audio.keep(songsFrom(i)); yield .9; g.audio.play('extend'); g.ui.tally(`STAGE ${i} CLEAR`, rows); for (const r of rows) { yield .55; g.score += r[2]; g.audio.play('bank'); }
  let t = 0; yield () => (t += 1 / 60) > 2.4; g.ui.tally();
  // Boost: scenery streams past, the coastline goes under, the water ends.
  g.audio.play('break'); g.audio.play('launch', 30); g.rc.shock(P.x, P.y, .06, .9); g.rc.addShake(.8); g.rumble(.8, 500); cut.boost = 2.2; cut.y = -g.H * .1; S.accel = 1.3; S.targetSpeed = 1050; S.setAct(L.act); g.lvl = L; g.lvlI = i;
  for (const line of L.log) { g.ui.banner(line, 'log'); yield 2.2; }
  S.targetSpeed = L.speed; S.accel = 1.6; cut.boost = 0; cut.y = -g.H / 2 + 120; g.audio.music(L.music); yield 1; g.ui.banner(`STAGE ${i + 1}`, 'stage', L.name); yield .8; S.accel = .8; g.cut = null; P.inv = Math.max(P.inv, 2);
}
