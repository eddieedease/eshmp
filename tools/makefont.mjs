// Builds fonts/deluge-arcade.ttf, the game's own display face: chunky arcade letters drawn on a
// 9-row grid, with every corner stepped by a third of a pixel so it reads as pixel-ish, not 8-bit.
// Run: node tools/makefont.mjs
import fs from 'fs';
const G = {
  A: '.####. ###### ##..## ##..## ###### ###### ##..## ##..## ##..##', B: '#####. ###### ##..## #####. ###### ##..## ##..## ###### #####.',
  C: '.####. ###### ##..## ##.... ##.... ##.... ##..## ###### .####.', D: '#####. ###### ##..## ##..## ##..## ##..## ##..## ###### #####.',
  E: '###### ###### ##.... #####. #####. ##.... ##.... ###### ######', F: '###### ###### ##.... #####. #####. ##.... ##.... ##.... ##....',
  G: '.####. ###### ##..## ##.... ##.### ##.### ##..## ###### .#####', H: '##..## ##..## ##..## ###### ###### ##..## ##..## ##..## ##..##',
  I: '## ## ## ## ## ## ## ## ##', J: '....## ....## ....## ....## ....## ##..## ##..## ###### .####.',
  K: '##..## ##..## ##.### #####. ####.. #####. ##.### ##..## ##..##', L: '##... ##... ##... ##... ##... ##... ##... ##### #####',
  M: '##....## ###..### ######## ######## ##.##.## ##.##.## ##....## ##....## ##....##', N: '##...## ###..## ####.## ####.## ##.#### ##.#### ##..### ##...## ##...##',
  O: '.####. ###### ##..## ##..## ##..## ##..## ##..## ###### .####.', P: '#####. ###### ##..## ##..## ###### #####. ##.... ##.... ##....',
  Q: '.####. ###### ##..## ##..## ##..## ##..## ##.### ###### .###.#', R: '#####. ###### ##..## ##..## ###### #####. ##.##. ##..## ##..##',
  S: '.####. ###### ##..## ###... .####. ...### ##..## ###### .####.', T: '###### ###### ..##.. ..##.. ..##.. ..##.. ..##.. ..##.. ..##..',
  U: '##..## ##..## ##..## ##..## ##..## ##..## ##..## ###### .####.', V: '##..## ##..## ##..## ##..## ##..## ##..## .####. .####. ..##..',
  W: '##....## ##....## ##....## ##.##.## ##.##.## ######## ######## ###..### ##....##', X: '##..## ##..## .####. .####. ..##.. .####. .####. ##..## ##..##',
  Y: '##..## ##..## ##..## ###### .####. ..##.. ..##.. ..##.. ..##..', Z: '####### ####### ....##. ...##.. .#####. ..##... .##.... ####### #######',
  0: '.####. ###### ##..## ##.### ###### ###.## ##..## ###### .####.', 1: '..##.. .###.. .###.. ..##.. ..##.. ..##.. ..##.. .####. .####.',
  2: '.####. ###### ##..## ....## ...### .####. ###... ###### ######', 3: '.####. ###### ##..## ...### ..###. ...### ##..## ###### .####.',
  4: '...### ..#### .##### ###.## ##..## ###### ###### ....## ....##', 5: '###### ###### ##.... #####. ###### ....## ##..## ###### .####.',
  6: '.####. ###### ##.... #####. ###### ##..## ##..## ###### .####.', 7: '###### ###### ....## ...### ...##. ..###. ..##.. ..##.. ..##..',
  8: '.####. ###### ##..## .####. ###### ##..## ##..## ###### .####.', 9: '.####. ###### ##..## ##..## ###### .##### ....## ###### .####.',
  '.': '.. .. .. .. .. .. .. ## ##', ',': '... ... ... ... ... ... .## .## ##.', ':': '.. .. ## ## .. .. ## ## ..', '!': '## ## ## ## ## ## .. ## ##', '?': '.####. ###### ##..## ...### ..###. ..##.. ...... ..##.. ..##..',
  '-': '..... ..... ..... ##### ##### ..... ..... ..... .....', '–': '...... ...... ...... ###### ###### ...... ...... ...... ......', '—': '......... ......... ......... ######### ######### ......... ......... ......... .........',
  '+': '...... ...... ..##.. ..##.. ###### ###### ..##.. ..##.. ......', '/': '....## ....## ...##. ...##. ..##.. .##... .##... ##.... ##....', '%': '##...## ##..### ...###. ..###.. ..###.. .###... ###.... ###..## ##...##',
  '×': '...... ...... ##..## ###### .####. .####. ###### ##..## ......', '*': '...... ##..## .####. ###### .####. ##..## ...... ...... ......', "'": '## ## ## .. .. .. .. .. ..', '"': '##.## ##.## ##.## ..... ..... ..... ..... ..... .....',
  '(': '.## ### ##. ##. ##. ##. ##. ### .##', ')': '##. ### .## .## .## .## .## ### ##.', '&': '.###... ##.##.. ##.##.. .###... ####.## ##.#### ##..##. ####### .###.##', '·': '.. .. .. ## ## .. .. .. ..', '’': '## ## ## .. .. .. .. .. ..', '=': '..... ..... ##### ##### ..... ##### ##### ..... .....',
};
const CW = 66, CH = 76, ROWS = 9, S = 3;
function contours(src) {
  const r = src.split(' '), w = r[0].length; if (r.length !== ROWS || r.some((q) => q.length !== w)) throw Error('bad glyph ' + src);
  const on = (x, y) => r[y]?.[x] === '#', sub = new Set(), key = (x, y) => x + ',' + y;
  for (let y = 0; y < ROWS; y++) for (let x = 0; x < w; x++) for (let j = 0; j < S; j++) for (let i = 0; i < S; i++) {
    const dx = i === 0 ? -1 : i === S - 1 ? 1 : 0, dy = j === 0 ? -1 : j === S - 1 ? 1 : 0; let v = on(x, y);
    if (dx && dy) { const a = on(x + dx, y), b = on(x, y + dy), c = on(x + dx, y + dy); if (v && !a && !b && !c) v = false; else if (!v && a && b) v = true; }
    if (v) sub.add(key(x * S + i, y * S + j));
  }
  // Directed boundary edges with the inside on the right (y grows upward in the font)
  const next = new Map(), put = (a, b) => { const k = key(...a); (next.get(k) || next.set(k, []).get(k)).push(b); }, H = ROWS * S;
  for (const s of sub) { const [x, y] = s.split(',').map(Number), t = H - y, b = t - 1, f = (i, j) => sub.has(key(x + i, y + j)); if (!f(0, -1)) put([x, t], [x + 1, t]); if (!f(1, 0)) put([x + 1, t], [x + 1, b]); if (!f(0, 1)) put([x + 1, b], [x, b]); if (!f(-1, 0)) put([x, b], [x, t]); }
  const out = []; while (next.size) { const k0 = next.keys().next().value; let p = k0.split(',').map(Number); const c = [p]; let d = null;
    for (;;) { const k = key(...p), l = next.get(k); let i = 0; if (l.length > 1 && d) i = Math.max(0, l.findIndex((q) => (q[0] - p[0]) * d[1] - (q[1] - p[1]) * d[0] > 0)); const q = l.splice(i, 1)[0]; if (!l.length) next.delete(k); d = [q[0] - p[0], q[1] - p[1]]; p = q; if (key(...p) === k0) break; c.push(p); }
    out.push(c.filter((q, i) => { const a = c[(i + c.length - 1) % c.length], b = c[(i + 1) % c.length]; return (q[0] - a[0]) * (b[1] - q[1]) !== (q[1] - a[1]) * (b[0] - q[0]); }).map(([x, y]) => [Math.round((x / S) * CW) + CW / 2, Math.round((y / S) * CH)])); }
  return { w, out };
}
const u16 = (v) => [(v >> 8) & 255, v & 255], u32 = (v) => [(v >>> 24) & 255, (v >>> 16) & 255, (v >>> 8) & 255, v & 255], W = (...a) => a.flatMap((v) => u16(v & 65535));
const glyphs = [{ adv: 400, c: [] }, { adv: 260, c: [] }], cmap = new Map([[32, 1], [160, 1]]);
for (const [ch, src] of Object.entries(G)) { const { w, out } = contours(src); cmap.set(ch.codePointAt(0), glyphs.length); if (/[A-Z]/.test(ch)) cmap.set(ch.toLowerCase().codePointAt(0), glyphs.length); glyphs.push({ adv: (w + 1) * CW, c: out }); }
const loca = [0], glyf = []; let mp = 0, mc = 0, X1 = 0;
for (const g of glyphs) { if (g.c.length) { const pts = g.c.flat(), xs = pts.map((p) => p[0]), ys = pts.map((p) => p[1]); g.x0 = Math.min(...xs); g.x1 = Math.max(...xs); X1 = Math.max(X1, g.x1); mp = Math.max(mp, pts.length); mc = Math.max(mc, g.c.length); let e = -1, px = 0, py = 0;
    glyf.push(...W(g.c.length, g.x0, Math.min(...ys), g.x1, Math.max(...ys)), ...g.c.flatMap((c) => W((e += c.length))), ...W(0), ...pts.map(() => 1), ...pts.flatMap((p) => { const d = p[0] - px; px = p[0]; return W(d); }), ...pts.flatMap((p) => { const d = p[1] - py; py = p[1]; return W(d); })); while (glyf.length % 4) glyf.push(0); } loca.push(glyf.length); }
const codes = [...cmap.keys()].sort((a, b) => a - b), segs = codes.map((c) => [c, c, (cmap.get(c) - c) & 65535]); segs.push([65535, 65535, 1]); const n = segs.length, p2 = 2 ** Math.floor(Math.log2(n));
const sub4 = [...W(4, 16 + n * 8, 0, n * 2, p2 * 2, Math.log2(p2), (n - p2) * 2), ...segs.flatMap((s) => W(s[1])), ...W(0), ...segs.flatMap((s) => W(s[0])), ...segs.flatMap((s) => W(s[2])), ...segs.flatMap(() => W(0))];
const names = [[1, 'Deluge Arcade'], [2, 'Regular'], [3, 'Deluge Arcade 1.0'], [4, 'Deluge Arcade'], [5, 'Version 1.0'], [6, 'DelugeArcade-Regular']], nd = names.map(([, s]) => [...s].flatMap((c) => u16(c.charCodeAt(0)))); let no = 0;
const ASC = 800, DSC = 200, T = {
  'OS/2': [...W(4, 460, 700, 5, 0, 650, 600, 0, 75, 650, 600, 0, 350, 50, 300, 0), ...Array(10).fill(0), ...u32(1), ...u32(0), ...u32(0), ...u32(0), ...[68, 76, 71, 69], ...W(64, 32, 8482, ASC, -DSC, 0, ASC, DSC), ...u32(1), ...u32(0), ...W(500, 684, 0, 32, 2)],
  cmap: [...W(0, 1, 3, 1), ...u32(12), ...sub4], glyf, head: [...u32(0x10000), ...u32(0x10000), ...u32(0), ...u32(0x5f0f3cf5), ...W(3, 1000), ...u32(0), ...u32(0), ...u32(0), ...u32(0), ...W(0, 0, X1, 684, 0, 8, 2, 1, 0)],
  hhea: [...u32(0x10000), ...W(ASC, -DSC, 0, Math.max(...glyphs.map((g) => g.adv)), 0, 0, X1, 1, 0, 0, 0, 0, 0, 0, 0, glyphs.length)], hmtx: glyphs.flatMap((g) => W(g.adv, g.x0 || 0)), loca: loca.flatMap(u32),
  maxp: [...u32(0x10000), ...W(glyphs.length, mp, mc, 0, 0, 2, 0, 0, 0, 0, 0, 0, 0, 0)], name: [...W(0, names.length, 6 + names.length * 12), ...names.flatMap(([id], i) => { const r = W(3, 1, 1033, id, nd[i].length, no); no += nd[i].length; return r; }), ...nd.flat()], post: [...u32(0x30000), ...u32(0), ...W(-80, 50), ...u32(0), ...u32(0), ...u32(0), ...u32(0), ...u32(0)],
};
const tags = Object.keys(T).sort(), k = tags.length, q2 = 2 ** Math.floor(Math.log2(k)), sum = (a) => { let s = 0; for (let i = 0; i < a.length; i += 4) s = (s + (((a[i] || 0) << 24) | ((a[i + 1] || 0) << 16) | ((a[i + 2] || 0) << 8) | (a[i + 3] || 0))) >>> 0; return s; };
let off = 12 + k * 16; const dir = [...u32(0x10000), ...W(k, q2 * 16, Math.log2(q2), (k - q2) * 16)], data = []; let hp = 0;
for (const t of tags) { const d = T[t]; if (t === 'head') hp = off; dir.push(...[...t].map((c) => c.charCodeAt(0)), ...u32(sum(d)), ...u32(off), ...u32(d.length)); const pad = [...d]; while (pad.length % 4) pad.push(0); for (const v of pad) data.push(v); off += pad.length; }
const file = [...dir, ...data], adj = (0xb1b0afba - sum(file)) >>> 0; u32(adj).forEach((v, i) => { file[hp + 8 + i] = v; });
fs.writeFileSync(new URL('../fonts/deluge-arcade.ttf', import.meta.url), Buffer.from(file)); console.log(glyphs.length, 'glyphs,', file.length, 'bytes');
