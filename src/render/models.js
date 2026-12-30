import * as THREE from 'three';
import { mergeGeometries, toCreasedNormals } from 'three';
import { TAU } from '../core/util.js';
import { DEFS2, CAPS2 } from './models2.js';
import { DEFS3, CAPS3 } from './models3.js';
import { ARK_DEFS } from './ark.js';

export const TILT = -0.42; // everything leans back so the camera sees decks and front faces

/** Tiny hard-surface modelling kit: lofts, bevelled plates and primitives merged into one mesh. */
export class Kit {
  constructor() { this.parts = []; }
  add(geo, color, { p = [0, 0, 0], r = [0, 0, 0], s = [1, 1, 1], glow = 0, mir = false, crease = 0.6 } = {}) {
    let g = toCreasedNormals(geo.index ? geo.toNonIndexed() : geo, crease);
    for (const k of Object.keys(g.attributes)) if (k !== 'position' && k !== 'normal') g.deleteAttribute(k);
    const m = new THREE.Matrix4().compose(new THREE.Vector3(...p), new THREE.Quaternion().setFromEuler(new THREE.Euler(...r)), new THREE.Vector3(...(typeof s === 'number' ? [s, s, s] : s)));
    g.applyMatrix4(m);
    const n = g.attributes.position.count, c = new THREE.Color(color), col = new Float32Array(n * 3), gl = new Float32Array(n).fill(glow);
    for (let i = 0; i < n; i++) { col[i * 3] = c.r; col[i * 3 + 1] = c.g; col[i * 3 + 2] = c.b; }
    g.setAttribute('color', new THREE.BufferAttribute(col, 3)); g.setAttribute('aGlow', new THREE.BufferAttribute(gl, 1));
    this.parts.push(g);
    if (mir) {
      const h = g.clone(); h.scale(-1, 1, 1);
      for (const a of Object.values(h.attributes)) { const z = a.itemSize, A = a.array; for (let i = 0; i < n; i += 3) for (let k = 0; k < z; k++) { const t = A[(i + 1) * z + k]; A[(i + 1) * z + k] = A[(i + 2) * z + k]; A[(i + 2) * z + k] = t; } }
      this.parts.push(h);
    }
    return this;
  }
  /** Loft along y. sections: [y, halfWidth, halfHeight, zCentre] ; e = squareness. */
  loft(sec, color, o = {}, seg = 16, e = 0.75) {
    const pos = [], idx = [], P = (v) => Math.sign(v) * Math.abs(v) ** e;
    for (const [y, w, h, z = 0] of sec) for (let i = 0; i < seg; i++) { const a = (i / seg) * TAU; pos.push(P(Math.cos(a)) * w, y, z + P(Math.sin(a)) * h); }
    const up = sec[sec.length - 1][0] > sec[0][0];
    const tri = (a, b, c) => (up ? idx.push(a, c, b) : idx.push(a, b, c));
    for (let j = 0; j < sec.length - 1; j++) for (let i = 0; i < seg; i++) { const a = j * seg + i, b = j * seg + ((i + 1) % seg), c = a + seg, d = b + seg; tri(a, b, d); tri(a, d, c); }
    for (const j of [0, sec.length - 1]) { const [y, , , z = 0] = sec[j], c = pos.length / 3; pos.push(0, y, z); for (let i = 0; i < seg; i++) { const a = j * seg + i, b = j * seg + ((i + 1) % seg); j ? tri(c, a, b) : tri(c, b, a); } }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setIndex(idx);
    return this.add(g, color, { crease: 0.75, ...o });
  }
  plate(pts, depth, color, o = {}, bevel = 0.8) {
    const g = new THREE.ExtrudeGeometry(new THREE.Shape(pts.map((q) => new THREE.Vector2(...q))), { depth: Math.max(0.1, depth - bevel * 2), bevelEnabled: true, bevelSize: bevel, bevelThickness: bevel, bevelOffset: -bevel, bevelSegments: 1, curveSegments: 6 });
    g.translate(0, 0, -depth / 2 + bevel);
    return this.add(g, color, { crease: 0.3, ...o });
  }
  box(w, h, d, color, o = {}) { return this.add(new THREE.BoxGeometry(w, h, d), color, o); }
  cylY(r0, r1, len, color, o = {}, seg = 14) { return this.add(new THREE.CylinderGeometry(r1, r0, len, seg), color, o); }
  cylZ(r0, r1, len, color, o = {}, seg = 20) { const g = new THREE.CylinderGeometry(r1, r0, len, seg); g.rotateX(Math.PI / 2); return this.add(g, color, o); }
  sph(r, color, o = {}) { return this.add(new THREE.SphereGeometry(r, 18, 12), color, { crease: 2, ...o }); }
  tor(R, r, color, o = {}, seg = 36) { return this.add(new THREE.TorusGeometry(R, r, 6, seg), color, { crease: 1, ...o }); }
  static drum(r, w) { const g = new THREE.CylinderGeometry(r, r, w, 16); g.rotateZ(Math.PI / 2); return g; }
  build() { const g = mergeGeometries(this.parts); this.parts = []; return g; }
}

const C = { bone: 0xe9e2d3, white: 0xf4f1ea, scar: 0xd31f2a, dark: 0x23282e, gun: 0x4a535b, steel: 0x7f8a90, cyan: 0x59e6ff,
  rust: 0x8c3b22, olive: 0x59604a, sand: 0xa8936a, brass: 0xc9963c, amber: 0xffa632, red: 0xff3218, violet: 0x4b3f5e, plum: 0x33283f, ivory: 0xcfc2a4, teal: 0x2f5a5c, hot: 0xff5a1e };

const DEFS = {
  /* HALCYON, the player: a diving kingfisher. White hull, scarlet wing roots. */
  player() {
    const k = new Kit();
    k.loft([[27, .3, .3, 0], [21, 1.6, 1.3, .2], [13, 2.9, 2.6, .8], [4, 4.1, 3.7, 1.2], [-6, 4.4, 3.6, 1], [-14, 3.4, 2.8, .6], [-17, 2.6, 2.2, .4]], C.white);
    k.loft([[14, .4, .3, 3], [10, 1.7, 1.5, 3.5], [4, 2, 1.9, 4.4], [-2, 1.1, 1, 4.2]], 0x0d2f3d, { crease: 2 }, 12, 1);
    k.plate([[3, 9], [9, 3], [24, 9], [23, 1], [12, -10], [3, -12]], 1.8, C.bone, { p: [0, 0, -.2], r: [0, .08, 0], mir: true }, .5);
    k.plate([[4, 5], [9.5, .6], [15, 3.2], [9, -7], [4, -9]], 2.6, C.scar, { p: [0, 0, .5], r: [0, .08, 0], mir: true }, .5);
    k.plate([[22, 9.5], [24.8, 13], [24.4, -2], [22.6, -1]], 1.4, C.scar, { p: [0, 0, -1.8], mir: true }, .3);
    k.loft([[12, .4, .4], [8, 1.5, 1.5], [-4, 1.9, 1.9], [-15, 1.5, 1.5]], C.gun, { p: [7, 0, -.6], mir: true });
    k.cylY(1.7, 1.2, 4, C.dark, { p: [7, -16, -.6], mir: true }); k.cylY(1.3, 1.3, .6, C.cyan, { p: [7, -18, -.6], mir: true, glow: 3 });
    k.cylY(2.3, 1.8, 4, C.dark, { p: [0, -18, .4] }); k.cylY(1.8, 1.8, .6, C.cyan, { p: [0, -20, .4], glow: 3.5 });
    k.plate([[0, 0], [7, -6], [6.4, -9], [0, -7]], 1, C.scar, { p: [2.4, -10, 3], r: [0, -.75, 0], mir: true }, .25);
    k.cylY(.45, .45, 12, C.steel, { p: [12, 7, -.8], mir: true }, 8);
    k.box(.7, 9, .5, C.cyan, { p: [15.4, 1.4, .2], r: [0, 0, -.5], mir: true, glow: 1.6 });
    k.box(.8, 5, .4, C.scar, { p: [0, 18, 2.1], r: [-.14, 0, 0] });
    return k.build();
  },
  pod() {
    const k = new Kit();
    k.loft([[8, .3, .3], [4, 2, 1.8], [-3, 2.6, 2.2], [-7, 1.6, 1.4]], C.white);
    k.plate([[2, 3], [6, -4], [5, -7], [2, -5]], 1, C.scar, { mir: true }, .25);
    k.sph(1.3, C.amber, { p: [0, 2.4, 1.6], glow: 3 }); k.cylY(1.1, 1.1, .6, C.cyan, { p: [0, -7.4, 0], glow: 3 });
    return k.build();
  },
  drone() {
    const k = new Kit();
    k.loft([[-15, .3, .3, 0], [-9, 2.6, 2.2, .5], [0, 4.6, 3.6, 1], [7, 3.4, 2.6, .6], [10, 1.6, 1.4, .4]], C.gun);
    k.plate([[2, -6], [15, 5], [14, 11], [8, 5], [2, 7]], 1.8, C.rust, { mir: true }, .4);
    k.plate([[11, 3], [17, -5], [15.5, 9]], 1.2, C.ivory, { mir: true, p: [0, 0, -.6] }, .3);
    k.sph(1.9, C.amber, { p: [0, -6.5, 1.6], glow: 3.2 }); k.cylY(1.5, 1.5, .8, C.hot, { p: [0, 10.6, .4], glow: 3 });
    return k.build();
  },
  wasp() {
    const k = new Kit();
    k.loft([[-20, .3, .3, 0], [-12, 2.2, 2, .4], [-2, 4.2, 3.8, 1.2], [8, 3.6, 3, 1], [15, 1.4, 1.4, .8]], C.plum);
    k.plate([[3, 2], [9, -8], [20, -15], [19, -4], [10, 8], [3, 10]], 2, C.ivory, { mir: true, r: [0, .12, 0] }, .5);
    k.plate([[4, 1], [9, -5], [14, -7], [9, 5], [4, 7]], 2.8, C.violet, { mir: true, r: [0, .12, 0], p: [0, 0, .5] }, .4);
    k.cylY(.8, 1, 10, C.dark, { p: [8, -11, -.6], mir: true }, 8);
    k.loft([[-13, .3, .3, 2.4], [-8, 1.5, 1.3, 2.8], [-2, 1.5, 1.4, 4], [1, .4, .4, 4]], C.red, { glow: 1.6, crease: 2 }, 10, 1);
    k.cylY(1.8, 1.8, .8, C.hot, { p: [5, 9, .2], mir: true, glow: 3 }); k.cylY(2.1, 1.7, 6, C.dark, { p: [5, 6, .2], mir: true });
    return k.build();
  },
  disc() {
    const k = new Kit();
    k.cylZ(15, 12, 3, C.teal, {}, 28); k.cylZ(10, 7.5, 4, C.steel, { p: [0, 0, 2.6] }, 24); k.sph(5, C.red, { p: [0, 0, 4], glow: 2.4 }); k.tor(15, 1.2, C.brass);
    for (let i = 0; i < 6; i++) { const a = (i / 6) * TAU; k.plate([[-2.4, 11], [0, 23], [2.4, 11]], 2.4, i % 2 ? C.ivory : C.rust, { r: [0, 0, a] }, .5); k.box(1.4, 3, .8, C.amber, { p: [-Math.sin(a) * 12, Math.cos(a) * 12, 1.8], r: [0, 0, a], glow: 2.5 }); }
    return k.build();
  },
  /* Hover-skiff: the "tank". Its turret is separate so it can track. */
  skiff() {
    const k = new Kit();
    k.plate([[0, -22], [9, -17], [13, -6], [13, 13], [8, 18], [0, 18]].concat([[-8, 18], [-13, 13], [-13, -6], [-9, -17]]), 5, C.olive, {}, 1.4);
    k.plate([[8, -12], [16, -4], [17, 14], [12, 16], [8, 12]], 6, C.dark, { mir: true, p: [0, 0, -1] }, 1);
    k.box(12, 9, 3, C.sand, { p: [0, 10, 3] }); k.cylZ(7, 7, 1.4, C.dark, { p: [0, -2, 2.8] });
    k.box(1.2, 12, .6, C.amber, { p: [15.4, 5, 2.2], mir: true, glow: 2 }); k.cylZ(3, 3, 1, C.dark, { p: [3.2, 11, 4.6], mir: true }, 14); k.cylZ(2.2, 2.2, .4, C.hot, { p: [3.2, 11, 5.1], mir: true, glow: 1.4 }, 14);
    return k.build();
  },
  turret() {
    const k = new Kit();
    k.cylZ(7, 5, 5, C.steel, { p: [0, 0, 2.5] }, 8); k.plate([[-5, 3], [5, 3], [6, -4], [3, -8], [-3, -8], [-6, -4]], 4, C.rust, { p: [0, 0, 4.6] }, .8);
    k.cylY(1.3, 1.1, 14, C.dark, { p: [2.4, -11, 4.4], mir: true }, 10); k.cylY(1.7, 1.7, 2, C.gun, { p: [2.4, -17, 4.4], mir: true }, 10); k.box(3, 1.4, 1, C.red, { p: [0, -3, 7], glow: 3 });
    return k.build();
  },
  gunship() {
    const k = new Kit();
    k.loft([[-42, 1, 1, 0], [-34, 6, 4.5, .5], [-16, 11, 8, 2], [8, 12, 9, 2.4], [28, 8, 6, 2], [36, 5, 4, 1.5]], C.olive);
    k.loft([[-34, .5, .5, 4], [-28, 3.6, 3, 5.4], [-18, 4.6, 4, 8], [-10, 2.4, 2, 9]], C.amber, { glow: .7, crease: 2 }, 12, 1);
    k.plate([[9, -14], [34, -22], [44, -10], [42, 8], [28, 18], [9, 22]], 5, C.gun, { mir: true, p: [0, 0, 0] }, 1.2);
    k.plate([[13, -8], [30, -14], [35, -6], [30, 8], [13, 13]], 5, C.rust, { mir: true, p: [0, 0, 2.2] }, 1.2);
    k.cylZ(9.5, 9.5, 5, C.dark, { mir: true, p: [27, -1, 3.2] }, 24); k.tor(9.4, 1.1, C.brass, { mir: true, p: [27, -1, 6] }); for (let i = 0; i < 4; i++) k.box(17, 1.6, .8, C.steel, { mir: true, p: [27, -1, 5.4], r: [.2, 0, (i * Math.PI) / 4] }); k.sph(2.6, C.hot, { mir: true, p: [27, -1, 6], glow: 2 });
    k.cylY(2, 1.6, 20, C.dark, { mir: true, p: [40, -20, 0] }); k.cylY(2.5, 2.5, 4, C.steel, { mir: true, p: [40, -29, 0] });
    k.loft([[10, 3, 3], [22, 4.6, 4.6], [36, 3.6, 3.6]], C.dark, { mir: true, p: [13, 0, 1] }); k.cylY(3, 3, 1, C.hot, { mir: true, p: [13, 36.4, 1], glow: 3 });
    k.plate([[0, 0], [2, 0], [2, 16], [0, 12]], 10, C.ivory, { p: [-1, 18, 9] }, .5); k.box(3, 18, 1, C.ivory, { p: [0, -2, 11.4] });
    for (let i = 0; i < 4; i++) k.box(3, 1.2, .6, C.red, { mir: true, p: [7, -4 + i * 6, 9.6], r: [0, .7, 0], glow: 2.4 });
    return k.build();
  },
  heavy() {
    const k = new Kit();
    k.loft([[-66, 3, 2, 0], [-54, 11, 7, 1], [-28, 18, 12, 2], [14, 20, 14, 3], [44, 14, 10, 3], [58, 8, 6, 2]], C.violet);
    k.plate([[14, -24], [40, -44], [58, -40], [86, -8], [92, 22], [74, 18], [46, 34], [14, 42]], 7, C.plum, { mir: true }, 1.8);
    k.plate([[18, -18], [41, -36], [55, -32], [72, -8], [44, 22], [18, 30]], 7, C.ivory, { mir: true, p: [0, 0, 3] }, 1.6);
    k.plate([[60, -24], [76, -7], [82, 14], [70, 10], [56, -2]], 6, C.scar, { mir: true, p: [0, 0, 3.4] }, 1);
    k.loft([[-30, 4, 4], [-18, 8, 8], [22, 9, 9], [40, 6, 6]], C.gun, { mir: true, p: [38, 0, 5] }); k.cylY(5, 5, 1.4, C.hot, { mir: true, p: [38, 41, 5], glow: 3 }); k.cylY(5.4, 4, 3, C.amber, { mir: true, p: [38, -31, 5], glow: 1.4 });
    k.loft([[-50, 1, 1, 7], [-42, 5, 4, 9], [-28, 6, 5, 12], [-16, 3, 2, 14]], C.amber, { glow: .8, crease: 2 }, 12, 1);
    k.cylZ(13, 11, 5, C.dark, { p: [0, 8, 16] }, 8); k.tor(12, 1.4, C.brass, { p: [0, 8, 18] }); k.sph(7.5, C.red, { p: [0, 8, 17], glow: 2 });
    k.cylY(2.4, 2, 34, C.dark, { mir: true, p: [58, -42, 1] }); k.cylY(3.2, 3.2, 6, C.steel, { mir: true, p: [58, -57, 1] });
    k.plate([[0, 0], [4, 0], [5, 26], [0, 20]], 18, C.scar, { mir: true, p: [16, 32, 12] }, .8);
    for (let i = 0; i < 5; i++) k.box(5, 1.6, .8, C.amber, { mir: true, p: [27 + i * 1.5, -12 + i * 7, 7.4], glow: 2 });
    return k.build();
  },
  /* Midboss: an armoured manta carrier. */
  carrier() {
    const k = new Kit();
    k.loft([[-92, 5, 3, 0], [-78, 18, 9, 1], [-40, 30, 17, 3], [20, 34, 20, 4], [70, 24, 15, 4], [92, 12, 9, 3]], C.teal, {}, 20);
    k.plate([[24, -56], [60, -70], [84, -58], [138, -14], [160, 40], [134, 26], [96, 44], [70, 74], [24, 70]], 10, C.gun, { mir: true }, 2.4);
    k.plate([[30, -46], [60, -58], [80, -48], [124, -10], [90, 30], [62, 56], [30, 54]], 10, C.teal, { mir: true, p: [0, 0, 4.4] }, 2.4);
    k.plate([[92, -34], [126, -8], [146, 26], [128, 16], [100, 20], [84, 0]], 10, C.brass, { mir: true, p: [0, 0, 5] }, 1.6);
    k.plate([[36, -36], [58, -46], [72, -38], [66, -10], [36, -4]], 6, C.ivory, { mir: true, p: [0, 0, 9.4] }, 1.4);
    k.plate([[36, 6], [66, 0], [82, 20], [58, 44], [36, 44]], 6, C.ivory, { mir: true, p: [0, 0, 9.4] }, 1.4);
    k.plate([[-9, -84], [9, -84], [14, -60], [8, -44], [-8, -44], [-14, -60]], 10, C.ivory, { p: [0, 0, 11] }, 2);
    k.cylZ(23, 20, 8, C.dark, { p: [0, 0, 22] }, 12); k.tor(21, 2, C.brass, { p: [0, 0, 26] }); k.cylZ(10, 14, 3, C.gun, { p: [0, 0, 26] }, 24); k.sph(12, C.hot, { p: [0, 0, 25], glow: 1.8 });
    for (const y of [40, 56, 72]) { k.box(26, 5, 3, C.dark, { p: [0, y, 23 - (y - 40) * .14] }); k.box(20, 1.6, 1, C.amber, { p: [0, y, 25 - (y - 40) * .14], glow: 2 }); }
    for (const [x, y] of [[44, 78], [66, 70]]) { k.cylY(9, 7, 24, C.dark, { mir: true, p: [x, y, 2] }); k.cylY(7.4, 7.4, 1.4, C.hot, { mir: true, p: [x, y + 12, 2], glow: 3 }); }
    k.cylZ(13, 12, 6, C.dark, { mir: true, p: [92, -6, 11] }, 10); k.cylZ(12, 11, 6, C.dark, { mir: true, p: [52, -22, 14] }, 10);
    for (let i = 0; i < 6; i++) k.box(2, 7, 1, C.red, { mir: true, p: [100 + i * 7.6, -26 + i * 9, 11], r: [0, 0, .86], glow: 2.4 });
    k.plate([[0, 0], [5, 0], [7, 40], [0, 30]], 26, C.scar, { mir: true, p: [30, 56, 16] }, 1);
    return k.build();
  },
  /* Boss body: LEVIATHAN, a drowned cathedral-engine wearing a crown of cannons. */
  boss() {
    const k = new Kit();
    k.loft([[-118, 3, 3, 4], [-100, 17, 11, 4], [-62, 34, 22, 4], [-10, 50, 30, 4], [44, 46, 28, 4], [92, 28, 18, 4], [120, 12, 9, 4]], C.plum, {}, 24);
    k.plate([[-14, -112], [14, -112], [26, -84], [20, -58], [0, -46], [-20, -58], [-26, -84]], 12, C.ivory, { p: [0, 0, 18] }, 2.6);
    k.plate([[4, -104], [10, -102], [18, -84], [6, -74]], 4, C.red, { mir: true, p: [0, 0, 25], glow: 1.7 }, .8);
    k.plate([[40, -40], [74, -64], [104, -52], [110, -14], [92, 30], [58, 58], [40, 50]], 16, C.gun, { mir: true, p: [0, 0, -2] }, 3);
    k.plate([[44, -32], [73, -52], [96, -42], [98, -14], [80, 20], [44, 38]], 14, C.violet, { mir: true, p: [0, 0, 6] }, 3);
    for (let i = 0; i < 5; i++) k.plate([[0, 0], [8, -5], [40 - i * 3, 20 - i], [42 - i * 3, 28], [6, 12]], 8, i % 2 ? C.ivory : C.scar, { mir: true, p: [28 - i * 1.5, 14 + i * 15, 24 - i * 3.4], r: [0, .35, .12 * i] }, 1.6);
    for (let i = 0; i < 7; i++) k.box(26 - i * 1.7, 4, 6, i % 2 ? C.brass : C.dark, { p: [0, 40 + i * 10, 32 - i * 2.8] });
    k.cylZ(38, 33, 12, C.dark, { p: [0, -8, 32] }, 12); k.tor(34, 3, C.brass, { p: [0, -8, 38] }); k.tor(25, 2, C.scar, { p: [0, -8, 39] });
    for (let i = 0; i < 12; i++) { const a = (i / 12) * TAU; k.box(4, 7, 4, i % 3 ? C.steel : C.amber, { p: [Math.cos(a) * 30, -8 + Math.sin(a) * 30, 40], r: [0, 0, a + 1.57], glow: i % 3 ? 0 : 2 }); }
    for (const [x, y, r] of [[62, 62, 10], [84, 46, 8], [22, 116, 9]]) { k.cylY(r * 1.2, r, 30, C.dark, { mir: true, p: [x, y, -2] }); k.cylY(r * .85, r * .85, 1.6, C.hot, { mir: true, p: [x, y + 15, -2], glow: 3 }); }
    for (let i = 0; i < 6; i++) k.box(2.4, 9, 1.4, C.red, { mir: true, p: [52 + i * 7, -34 + i * 2 - (i > 2 ? 0 : i * 3), 13.6], glow: 2.2 });
    k.plate([[0, 0], [7, -8], [10, 60], [4, 72]], 10, C.brass, { mir: true, p: [104, -10, 4] }, 1.6);
    return k.build();
  },
  core() { const k = new Kit(); k.sph(22, C.red, { glow: 1.5 }); k.tor(23.5, 1.6, C.brass); k.tor(23.5, 1.6, C.brass, { r: [0, 1.57, 0] }); k.tor(23.5, 1.6, C.brass, { r: [1.57, 0, 0] }); for (const s of [1, -1]) k.cylZ(7, 9, 5, C.dark, { p: [0, 0, 20 * s] }, 6); return k.build(); },
  /* Destroyable shoulder cannon. */
  arm() {
    const k = new Kit();
    k.loft([[-46, 14, 11], [-30, 21, 17], [10, 24, 19], [34, 14, 12]], C.violet, {}, 18);
    k.plate([[-20, -34], [20, -34], [28, -6], [20, 26], [-20, 26], [-28, -6]], 12, C.ivory, { p: [0, 0, 14] }, 2.6); k.plate([[-9, -28], [9, -28], [13, -4], [0, 18], [-13, -4]], 8, C.scar, { p: [0, 0, 19] }, 1.4);
    k.cylY(12, 10, 34, C.dark, { p: [0, -58, 0] }, 16); k.cylY(13, 13, 7, C.brass, { p: [0, -70, 0] }, 16); k.cylY(8, 8, 1.4, C.hot, { p: [0, -74.4, 0], glow: 2.6 }, 16);
    k.cylY(4, 3.4, 30, C.steel, { mir: true, p: [17, -50, 3] }); for (let i = 0; i < 4; i++) k.box(24, 2, 1.4, C.amber, { p: [0, -26 + i * 6, 20 + (i ? 0 : .2)], glow: i === 0 ? 2 : 1.2 });
    k.plate([[14, 4], [42, 20], [46, 52], [30, 40], [14, 28]], 7, C.scar, { mir: true, p: [0, 0, 2] }, 1.6);
    return k.build();
  },
  halo() {
    const k = new Kit(); k.tor(150, 5, C.gun, {}, 80); k.tor(140, 1.6, C.hot, { glow: 1.6 }, 80);
    for (let i = 0; i < 16; i++) { const a = (i / 16) * TAU, b = i % 4 === 0; k.plate([[-7, 0], [7, 0], [b ? 5 : 2, b ? 44 : 24], [b ? -5 : -2, b ? 44 : 24]], 7, b ? C.ivory : C.brass, { p: [-Math.sin(a) * 146, Math.cos(a) * 146, 0], r: [0, 0, a] }, 1.4); if (b) k.box(3, 26, 1.4, C.red, { p: [-Math.sin(a) * 168, Math.cos(a) * 168, 4], r: [0, 0, a], glow: 2.4 }); }
    return k.build();
  },
  mine() { const k = new Kit(); k.sph(8, C.gun); k.tor(8.4, 1.2, C.brass); k.sph(3.6, C.hot, { p: [0, 0, 6.4], glow: 3 }); for (let i = 0; i < 8; i++) { const a = (i / 8) * TAU; k.plate([[-1.6, 7], [0, 14], [1.6, 7]], 2, C.ivory, { r: [0, 0, a] }, .4); } return k.build(); },
  chunk() { const k = new Kit(); k.plate([[-5, -3], [2, -5], [6, 0], [1, 5], [-4, 3]], 3, C.gun, {}, .8); k.box(4, 2, 4, C.rust, { p: [1, 0, 1] }); return k.build(); },
};
const CAPS = { drone: 90, wasp: 50, disc: 30, skiff: 26, turret: 44, gunship: 10, heavy: 4, pod: 6, mine: 40, chunk: 160, arm: 2 };

/** `big`: long plates running fore and aft, for things the size of a city. */
function hullMaterial(env, big = false) {
  const m = new THREE.MeshStandardMaterial({ vertexColors: true, metalness: 0.62, roughness: 0.4, envMap: env, envMapIntensity: 0.85 });
  m.customProgramCacheKey = () => 'hull' + big;
  m.onBeforeCompile = (s) => {
    s.vertexShader = s.vertexShader.replace('#include <common>', `#include <common>
      attribute float aGlow; attribute vec4 aFx; varying vec3 vOP; varying vec3 vON; varying float vGl; varying vec4 vFx;`)
      .replace('#include <begin_vertex>', `#include <begin_vertex>
      vOP=position; vON=normal; vGl=aGlow; vFx=aFx;`);
    s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>
      varying vec3 vOP; varying vec3 vON; varying float vGl; varying vec4 vFx; float gPan;
      float h21(vec2 p){ p=fract(p*vec2(123.34,456.21)); p+=dot(p,p+45.32); return fract(p.x*p.y); }
      vec2 panel(vec2 pc,float sz){ vec2 g=pc/sz; vec2 w=fwidth(pc)/sz+1e-4; float row=floor(g.y); g.x=g.x*mix(.5,1.,step(.5,h21(vec2(row,3.))))+h21(vec2(row,9.)); vec2 f=fract(g); vec2 e=min(f,1.-f);
        vec2 l=smoothstep(w*1.6,w*.4,e-.012); return vec2(max(l.x,l.y)*clamp(1.3-max(w.x,w.y)*3.,0.,1.),h21(floor(g)+7.)); }`)
      .replace('#include <color_fragment>', `#include <color_fragment>
      vec3 an=abs(vON); vec2 pc=an.z>max(an.x,an.y)?vOP.xy:(an.x>an.y?vOP.yz:vOP.xz); pc.x=abs(pc.x);
      ${big ? 'pc=pc.yx*vec2(.42,1.); vec2 pA=panel(pc,58.), pB=panel(pc+3.7,19.);' : 'vec2 pA=panel(pc,17.), pB=panel(pc+3.7,6.);'} gPan=pA.y*.6+pB.y*.4; float body=step(vGl,.01);
      diffuseColor.rgb*=mix(1.,(1.-pA.x*.5)*(1.-pB.x*.2)*mix(${big ? '.84,1.1' : '.72,1.18'},gPan),body);`)
      .replace('#include <roughnessmap_fragment>', `#include <roughnessmap_fragment>
      roughnessFactor=clamp(roughnessFactor+(gPan-.5)*.42,.12,1.);`)
      .replace('#include <emissivemap_fragment>', `#include <emissivemap_fragment>
      totalEmissiveRadiance+=vColor.rgb*vGl*(1.+vFx.y)*vFx.w; totalEmissiveRadiance+=vec3(1.,.93,.85)*vFx.x; totalEmissiveRadiance+=vec3(1.1,.1,.02)*vFx.z*(.35+.65*gPan)*(1.-vGl*.3);`);
  };
  return m;
}

const _m = new THREE.Matrix4(), _q = new THREE.Quaternion(), _q2 = new THREE.Quaternion(), _e = new THREE.Euler(), _p = new THREE.Vector3(), _s = new THREE.Vector3();
const X = new THREE.Vector3(1, 0, 0), Zv = new THREE.Vector3(0, 0, 1);

/** Every ship in the game is an instance; one draw call per model type. */
export class Models {
  constructor(scene, env) {
    this.mat = hullMaterial(env); this.matBig = hullMaterial(env, true); this.pools = {}; this.list = [];
    for (const [name, make] of Object.entries({ ...DEFS, ...DEFS2, ...DEFS3, ...ARK_DEFS })) {
      const cap = CAPS[name] || CAPS2[name] || CAPS3[name] || (name.startsWith('ark_') ? 2 : 1), geo = make();
      const fx = new THREE.InstancedBufferAttribute(new Float32Array(cap * 4), 4); fx.setUsage(THREE.DynamicDrawUsage);
      geo.setAttribute('aFx', fx);
      const mesh = new THREE.InstancedMesh(geo, name.startsWith('ark_') || name === 'ziz' ? this.matBig : this.mat, cap);
      mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage); mesh.frustumCulled = false; mesh.castShadow = mesh.receiveShadow = true; mesh.count = 0;
      scene.add(mesh);
      this.list.push(this.pools[name] = { mesh, fx, cap, n: 0 });
    }
  }
  begin() { for (const p of this.list) p.n = 0; }
  /** rz: heading, roll: bank about the ship's own axis, fx: flash, boost, heat, glow */
  push(name, x, y, z, rz = 0, roll = 0, s = 1, flash = 0, boost = 0, heat = 0, glow = 1, pitch = 0) {
    const p = this.pools[name]; if (p.n >= p.cap) return;
    const i = p.n++;
    _q.setFromAxisAngle(X, TILT); _q.multiply(_q2.setFromAxisAngle(Zv, rz)); _e.set(pitch, roll, 0); _q.multiply(_q2.setFromEuler(_e));
    _m.compose(_p.set(x, y, z), _q, _s.set(s, s, s)); p.mesh.setMatrixAt(i, _m);
    const a = p.fx.array, o = i * 4; a[o] = flash; a[o + 1] = boost; a[o + 2] = heat; a[o + 3] = glow;
  }
  end() {
    for (const p of this.list) { p.mesh.count = p.n; p.mesh.visible = p.n > 0; if (p.n) { p.mesh.instanceMatrix.needsUpdate = true; p.fx.needsUpdate = true; } }
  }
}

/** Studio-style environment so metal has something worth reflecting. */
export function makeEnv(renderer) {
  const s = new THREE.Scene();
  const sky = new THREE.Mesh(new THREE.SphereGeometry(50, 32, 16), new THREE.ShaderMaterial({ side: THREE.BackSide,
    vertexShader: 'varying vec3 p; void main(){ p=normalize(position); gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); }',
    fragmentShader: `varying vec3 p; void main(){ float h=p.z; vec3 c=mix(vec3(.05,.10,.11),vec3(.30,.42,.46),smoothstep(-.4,.9,h)); c+=vec3(1.2,.62,.28)*pow(max(0.,dot(p,normalize(vec3(-.7,.8,.35)))),5.)*2.; c+=vec3(.5,.1,.08)*pow(max(0.,dot(p,normalize(vec3(.9,-.5,-.1)))),4.); gl_FragColor=vec4(c,1.); }` }));
  s.add(sky);
  const strip = (w, h, x, y, z, c) => { const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshBasicMaterial({ color: new THREE.Color(...c), side: THREE.DoubleSide })); m.position.set(x, y, z); m.lookAt(0, 0, 0); s.add(m); };
  strip(26, 5, -8, 12, 24, [7, 6, 5]); strip(5, 26, 22, 0, 16, [2.6, 3.4, 3.8]); strip(18, 3, 0, -26, 12, [2.4, 1.6, 1.2]);
  const g = new THREE.PMREMGenerator(renderer), t = g.fromScene(s, 0.02).texture; g.dispose();
  return t;
}
