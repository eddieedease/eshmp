import * as THREE from 'three';
import { Kit } from './models.js';
import { rng, TAU } from '../core/util.js';

/**
 * THE ARK: a ship several screens long, built from sections laid end to end, stern first.
 * Sections are 560 long, deck at z = 0. Weapons and machinery are separate enemies bolted on by level3.js.
 */
export const ARK = { len: 560, depth: -215, parts: ['stern', 'tanks', 'spine', 'hangar', 'garden', 'battery', 'spine', 'bridge', 'bow'] };
const H = { hull: 0x55606b, light: 0x7f8b95, dark: 0x252b32, black: 0x14181d, gold: 0xb9853a, amber: 0xffa94d, water: 0x1fb6e8, red: 0x9c3226, green: 0x2f6b35, leaf: 0x4f9440, soil: 0x3a2c1e, bone: 0xb8b09c };
const L = ARK.len / 2;

/** Hull slab from a half outline (x, y pairs up the right side), mirrored across the keel. */
const slab = (k, half, d, z, c, b = 7) => k.plate([...half, ...half.map(([x, y]) => [-x, y]).reverse()], d, c, { p: [0, 0, z - d / 2] }, b);
/** Machinery scattered over a patch of deck. */
const greeble = (k, r, x0, x1, y0, y1, n, h = 12) => { for (let i = 0; i < n; i++) { const w = 6 + r() * 26, l = 6 + r() * 34, d = 2 + r() * h; k.box(w, l, d, r() < .2 ? H.light : r() < .5 ? H.dark : H.hull, { p: [x0 + r() * (x1 - x0), y0 + r() * (y1 - y0), d / 2 - .5], mir: true }); } };
const lights = (k, x, y0, y1, n, c = H.amber) => { for (let i = 0; i < n; i++) k.box(2.4, 7, 1.6, c, { p: [x, y0 + (y1 - y0) * i / (n - 1), 1], glow: 1.7, mir: true }); };
const pipes = (k, x, y0, y1, c = H.dark, R = 5) => { k.cylY(R, R, y1 - y0, c, { p: [x, (y0 + y1) / 2, R * .6], mir: true }, 8); for (let y = y0 + 20; y < y1; y += 62) k.cylY(R + 1.8, R + 1.8, 7, H.gold, { p: [x, y, R * .6], mir: true }, 8); };
const strip = (k, x, y, w, l, c, g = 1.4) => k.box(w, l, 1.4, c, { p: [x, y, .8], glow: g, mir: x !== 0 });
const make = (seed, half, fn) => () => { const k = new Kit(), r = rng(seed); slab(k, half, 74, 0, H.hull); slab(k, half.map(([x, y]) => [Math.max(8, x + 16), y * .985]), 34, -26, H.dark); fn(k, r); return k.build(); };

export const ARK_DEFS = {
  ark_stern: make(1, [[250, -150], [268, -60], [300, 60], [318, L]], (k, r) => {
    for (const x of [75, 205]) { k.cylY(46, 40, 90, H.dark, { p: [x, -130, -34], mir: true }, 18); k.tor(44, 5, H.gold, { p: [x, -96, -34], r: [1.57, 0, 0], mir: true }, 24); k.plate([[-34, -90], [34, -90], [22, 60], [-22, 60]], 10, H.light, { p: [x, 60, 4], mir: true }, 3); }
    slab(k, [[30, -160], [34, 40], [16, 220]], 20, 20, H.light, 4); for (let i = 0; i < 6; i++) k.box(44 - i * 4, 8, 6, H.red, { p: [0, -120 + i * 34, 22] }); pipes(k, 140, -120, L); pipes(k, 262, 40, L, H.light, 6); greeble(k, r, 40, 250, 130, 270, 22); lights(k, 292, 90, 260, 9); strip(k, 0, 232, 5, 80, H.water, 1.8); }),
  ark_tanks: make(2, [[318, -L], [318, -200], [300, -170], [300, 170], [318, 200], [318, L]], (k, r) => {
    for (const y of [-190, -30, 130]) for (const x of [78, 218]) { k.cylZ(54, 50, 8, H.dark, { p: [x, y, 3], mir: true }, 20); k.tor(50, 3.4, H.gold, { p: [x, y, 8], mir: true }, 28); for (let a = 0; a < 4; a++) k.box(12, 8, 16, H.light, { p: [x + Math.cos(a * 1.571 + .785) * 54, y + Math.sin(a * 1.571 + .785) * 54, 8], r: [0, 0, a * 1.571 + .785], mir: true }); }
    k.cylY(13, 13, 560, H.dark, { p: [0, 0, 5] }, 12); for (let i = 0; i < 9; i++) k.cylY(14.6, 14.6, 8, i % 2 ? H.gold : H.water, { p: [0, -250 + i * 62, 5], glow: i % 2 ? 0 : 1.7 }, 12); for (const y of [-190, -30, 130]) k.cylY(6, 6, 60, H.gold, { p: [36, y, 5], r: [0, 0, 1.571], mir: true }, 8); greeble(k, r, 120, 176, -250, 260, 20, 9); greeble(k, r, 20, 130, 200, 270, 10, 9); lights(k, 292, -160, 160, 12); }),
  /* A bare keel: open space on both sides, weapons out on booms. */
  ark_spine: make(3, [[318, -L], [250, -230], [118, -190], [104, 0], [118, 190], [250, 230], [318, L]], (k, r) => {
    for (const y of [-110, 40, 130]) { k.box(210, 24, 18, H.hull, { p: [205, y, -14], mir: true }); k.box(210, 5, 6, H.gold, { p: [205, y, -3], mir: true }); k.cylZ(34, 30, 20, H.dark, { p: [262, y, -9], mir: true }, 14); for (let i = 0; i < 4; i++) k.box(4, 34, 4, H.light, { p: [140 + i * 28, y, -22], r: [0, 0, .7], mir: true }); }
    slab(k, [[54, -210], [44, 0], [54, 210]], 14, 14, H.light, 4); for (let i = 0; i < 8; i++) k.box(70, 7, 8, i % 2 ? H.dark : H.red, { p: [0, -180 + i * 51, 16] }); pipes(k, 78, -250, 250, H.dark, 7); lights(k, 98, -170, 170, 13); strip(k, 60, 0, 3, 380, H.water, 1.2); greeble(k, r, 60, 220, -276, -240, 7); greeble(k, r, 60, 220, 240, 276, 7); }),
  ark_hangar: make(4, [[318, -L], [326, -100], [326, 100], [318, L]], (k, r) => {
    k.box(150, 540, 3, H.black, { p: [0, 0, .5] }); for (let i = 0; i < 9; i++) k.box(5, 32, 1, H.bone, { p: [0, -244 + i * 61, 2.4], glow: .25 }); for (let i = 0; i < 14; i++) k.box(4, 9, 2, i % 2 ? H.amber : H.water, { p: [80, -254 + i * 39, 2], glow: 2, mir: true });
    for (const y of [-140, 110]) { k.box(130, 116, 12, H.dark, { p: [190, y, 3], mir: true }); k.box(140, 8, 20, H.gold, { p: [190, y + 62, 6], mir: true }); k.box(140, 8, 20, H.gold, { p: [190, y - 62, 6], mir: true }); for (let i = 0; i < 5; i++) k.box(10, 5, 1, H.amber, { p: [142 + i * 24, y + 71, 2], r: [0, 0, .6], glow: .9, mir: true }); }
    greeble(k, r, 100, 300, -30, 22, 16, 18); greeble(k, r, 100, 300, 200, 270, 14, 16); pipes(k, 300, -260, 260, H.light, 6); }),
  /* What the water was for. */
  ark_garden: make(5, [[318, -L], [330, 0], [318, L]], (k, r) => {
    for (const y of [-135, 135]) { const x = 165, R = 112; k.cylZ(R + 8, R + 4, 12, H.dark, { p: [x, y, 2], mir: true }, 30); k.tor(R + 3, 5, H.gold, { p: [x, y, 9], mir: true }, 40); k.cylZ(R, R, 4, H.soil, { p: [x, y, 8], mir: true }, 30); k.cylZ(26, 26, 2, H.water, { p: [x + 22, y - 26, 10.6], s: [1.5, 1, 1], glow: .7, mir: true }, 18);
      for (let i = 0; i < 26; i++) { const a = r() * TAU, d = Math.sqrt(r()) * (R - 16), s = 7 + r() * 9, X = Math.cos(a) * d, Y = Math.sin(a) * d; if (Math.hypot((X - 22) / 1.5, Y + 26) < 30) continue; k.add(new THREE.IcosahedronGeometry(s, 0), i % 3 ? H.green : H.leaf, { p: [x + X, y + Y, 12 + s * .7], r: [r(), r(), r()], mir: true }); }
      for (const [h, s] of [[34, .95], [66, .81]]) k.tor(R * s, 1.6, H.light, { p: [x, y, 9 + h], mir: true }, 36); for (let i = 0; i < 4; i++) { const g = new THREE.TorusGeometry(R, 1.8, 5, 22, Math.PI); g.rotateX(1.571); g.rotateZ(i * .785); k.add(g, H.light, { p: [x, y, 9], mir: true, crease: 1 }); } }
    slab(k, [[30, -260], [30, 260]], 16, 16, H.light, 4); for (let i = 0; i < 9; i++) k.box(34, 6, 2, H.water, { p: [0, -230 + i * 57, 17], glow: 1.5 }); lights(k, 302, -250, 250, 15); greeble(k, r, 50, 290, -18, 18, 12, 10); }),
  ark_battery: make(6, [[318, -L], [318, -180], [336, -120], [336, 120], [318, 180], [318, L]], (k, r) => {
    for (const [x, y] of [[0, -110], [190, 60], [0, 200]]) { k.cylZ(74, 66, 14, H.dark, { p: [x, y, 4], mir: x > 0 }, 24); k.tor(68, 4, H.gold, { p: [x, y, 11], mir: x > 0 }, 32); for (let i = 0; i < 12; i++) { const a = (i / 12) * TAU; k.box(6, 12, 3, i % 3 ? H.light : H.red, { p: [x + Math.cos(a) * 80, y + Math.sin(a) * 80, 2], r: [0, 0, a + 1.57], mir: x > 0, glow: i % 3 ? 0 : 1.2 }); } }
    slab(k, [[320, -40], [320, -20]], 10, 6, H.red, 3); for (let i = 0; i < 7; i++) k.box(26, 40, 14, i % 2 ? H.light : H.dark, { p: [110 + i * 30, -210, 6], mir: true }); greeble(k, r, 90, 300, -150, -60, 18, 16); greeble(k, r, 90, 300, 150, 270, 18, 16); pipes(k, 102, -30, 270, H.light, 7); lights(k, 306, -120, 140, 12, H.red); }),
  ark_bridge: make(7, [[318, -L], [300, -60], [270, 120], [230, L]], (k, r) => {
    slab(k, [[120, -150], [150, -40], [130, 130], [70, 190]], 24, 24, H.light, 6); slab(k, [[92, -110], [112, -30], [96, 90], [50, 140]], 18, 42, H.hull, 5); for (let i = 0; i < 5; i++) k.box(10, 3, 5, H.amber, { p: [22 + i * 18, -152, 14], glow: 2, mir: true });
    for (const [x, y] of [[215, -120], [195, 110]]) { k.cylZ(40, 34, 14, H.dark, { p: [x, y, 5], mir: true }, 16); k.box(90, 7, 8, H.gold, { p: [x - 70, y * .8, 4], r: [0, 0, y > 0 ? -.3 : .3], mir: true }); } pipes(k, 262, -260, 20, H.light, 7); greeble(k, r, 60, 240, -270, -190, 18, 14); greeble(k, r, 40, 200, 210, 270, 12, 12); lights(k, 286, -250, 0, 9); }),
  ark_bow: make(8, [[230, -L], [205, -140], [140, 60], [64, 210], [14, L]], (k, r) => {
    slab(k, [[110, -250], [96, -80], [56, 90], [10, 240]], 18, 18, H.light, 5); slab(k, [[30, -240], [26, 40], [6, 262]], 12, 29, H.gold, 3); for (let i = 0; i < 6; i++) k.plate([[0, 0], [70, 16], [92, 40], [10, 26]], 9, i % 2 ? H.gold : H.hull, { p: [44 - i * 5, -210 + i * 62, 22], r: [0, .12, .1 * i], s: 1 - i * .1, mir: true }, 2); lights(k, 180, -250, -60, 7); strip(k, 0, -30, 6, 380, H.water, 2); greeble(k, r, 110, 190, -270, -120, 10, 10); }),
};
