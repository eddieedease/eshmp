import { Kit } from './models.js';
import { TAU } from '../core/util.js';

/** Level 2 machines: insects and burrowers. Dark shells, sun-bleached bone, and stolen water glowing turquoise inside. */
const D = { shell: 0x3b2a23, black: 0x1d1b1c, brass: 0xd09a3c, bone: 0xc4b28c, turq: 0x2fe0d8, cop: 0xa8572a, sand: 0xb98a55, gun: 0x4d4a48, glass: 0x1aa6d8, red: 0xff3218 };

export const DEFS2 = {
  scarab() {
    const k = new Kit();
    k.loft([[-9, 3, 2, 0], [-4, 8, 5, 1], [4, 9.5, 6.5, 1.4], [11, 5, 3.4, .8], [13, 1.4, 1, .4]], D.shell);
    k.plate([[.8, -3], [8, -2], [10, 5], [5, 14], [.8, 12]], 2.4, D.brass, { mir: true, p: [0, 0, 6.4], r: [0, .32, 0] }, .6); k.box(.9, 14, 1, D.turq, { p: [0, 4, 8], glow: 2.2 });
    k.plate([[1.4, -9], [7, -16], [4.6, -8]], 1.6, D.bone, { mir: true }, .3); k.sph(1.7, D.turq, { p: [3.4, -7.4, 2.8], mir: true, glow: 2.8 });
    for (let i = 0; i < 3; i++) k.box(9, 1.4, 1.2, D.black, { p: [12, -4 + i * 6, -.6], r: [0, .3, -.35 + i * .35], mir: true });
    return k.build();
  },
  locust() {
    const k = new Kit();
    k.loft([[-19, 1, 1, 0], [-13, 3.4, 3, .6], [-5, 3, 2.8, 1], [6, 2.6, 2.4, .8], [22, .6, .6, .2]], D.cop); k.sph(2, D.turq, { p: [2.6, -14, 2], mir: true, glow: 2.6 });
    k.plate([[2, -6], [23, -13], [27, -7], [18, 2], [2, 3]], 1, D.bone, { mir: true, p: [0, 0, 2.4], r: [0, -.18, 0] }, .3); k.plate([[2, 2], [17, 3], [18, 9], [8, 11], [2, 7]], 1, D.brass, { mir: true, p: [0, 0, 1.4] }, .3);
    k.box(1.2, 17, 1.4, D.black, { p: [7, 11, -1], r: [0, 0, .38], mir: true }); for (let i = 0; i < 4; i++) k.box(4.4 - i * .8, 1, .7, D.turq, { p: [0, 3 + i * 4, 3 - i * .35], glow: 1.8 });
    return k.build();
  },
  /* A manta of sheet metal that skims the dunes. */
  ray() {
    const k = new Kit();
    k.loft([[-24, 2, 1.4, 0], [-14, 8, 4, .6], [2, 9, 5, 1], [16, 4, 3, .8], [42, .5, .5, .2]], D.gun);
    k.plate([[4, -20], [14, -16], [36, 4], [31, 9], [16, 8], [4, 17]], 3, D.sand, { mir: true, r: [0, .14, 0] }, .8); k.plate([[6, -14], [13, -11], [27, 3], [15, 4], [6, 11]], 3, D.shell, { mir: true, r: [0, .14, 0], p: [0, 0, 1.6] }, .7);
    k.plate([[2, -25], [6, -31], [7, -21]], 2, D.bone, { mir: true }, .4); k.box(1.4, 18, 1, D.turq, { p: [18, 1, 2.8], r: [0, .14, -.9], mir: true, glow: 2 }); k.sph(3.2, D.turq, { p: [0, -8, 4.6], glow: 1.8 });
    return k.build();
  },
  scorpion() {
    const k = new Kit();
    k.loft([[-30, 7, 5, 0], [-18, 17, 9, 1], [4, 18, 10, 2], [22, 12, 8, 2], [32, 7, 5, 2]], D.shell);
    for (let i = 0; i < 4; i++) k.plate([[-15 + i * 1.6, 0], [15 - i * 1.6, 0], [12 - i * 1.6, 9], [-12 + i * 1.6, 9]], 5, i % 2 ? D.cop : D.brass, { p: [0, -16 + i * 11, 10 - Math.abs(i - 1.4)] }, 1.2);
    k.loft([[0, 4, 4], [20, 4.6, 4.6]], D.black, { p: [19, -24, 0], r: [0, 0, 2.5], mir: true }); k.plate([[-6, 4], [-9, -12], [-3, -28], [0, -14], [3, -13], [9, -26], [9, -4], [5, 6]], 7, D.bone, { p: [32, -42, 1], r: [0, 0, .1], mir: true }, 1.6); k.box(3, 9, 1, D.turq, { p: [32, -46, 5], mir: true, glow: 2 });
    for (let i = 0; i < 4; i++) k.box(26, 2.8, 3, D.black, { p: [28, -12 + i * 11, -3], r: [0, .35, -.4 + i * .27], mir: true });
    k.sph(2.6, D.turq, { p: [4.4, -27, 5], mir: true, glow: 2.8 }); for (let i = 0; i < 5; i++) k.sph(5.4 - i * .5, i % 2 ? D.cop : D.shell, { p: [0, 34 + i * 5 - i * i * 1.5, 6 + i * 6.4] });
    return k.build();
  },
  /* The scorpion's stinger; aimed separately. */
  sting() { const k = new Kit(); k.sph(6.4, D.shell); k.loft([[-22, .4, .4], [-12, 2.4, 2.4], [-2, 4.4, 4.4]], D.bone); k.sph(3, D.turq, { p: [0, -3, 5], glow: 3 }); return k.build(); },
  /* Antlion: all jaws. */
  antlion() {
    const k = new Kit(); k.cylZ(21, 14, 10, D.shell, {}, 10); k.cylZ(12, 9, 5, D.cop, { p: [0, 0, 6] }, 10); k.sph(6.5, D.turq, { p: [0, 0, 7.6], glow: 2.2 });
    for (let i = 0; i < 6; i++) k.plate([[-3.6, 13], [3.6, 13], [4, 24], [0, 38], [-3, 25]], 5, i % 2 ? D.bone : D.brass, { r: [0, 0, (i / 6) * TAU], p: [0, 0, 1] }, 1); return k.build();
  },
  /* Obelisk: a sun-dial turret that grows out of the dunes. Seen from above. */
  obelisk() {
    const k = new Kit(); k.cylZ(30, 24, 9, D.sand, { p: [0, 0, -5] }, 4); k.cylZ(22, 14, 22, D.shell, { p: [0, 0, 8], r: [0, 0, .785] }, 4); k.cylZ(13, 3, 18, D.brass, { p: [0, 0, 27], r: [0, 0, .785] }, 4); k.sph(5, D.turq, { p: [0, 0, 37], glow: 3 });
    for (let i = 0; i < 4; i++) { const a = (i / 4) * TAU; k.plate([[-6, 16], [6, 16], [3.4, 42], [-3.4, 42]], 6, D.bone, { r: [0, 0, a] }, 1.2); k.box(2, 17, 1, D.turq, { p: [-Math.sin(a) * 29, Math.cos(a) * 29, 3.6], r: [0, 0, a], glow: 2.4 }); }
    return k.build();
  },
  /* Harvester: a salt combine with a drum of teeth. */
  harvester() {
    const k = new Kit();
    k.plate([[-34, -30], [34, -30], [46, -8], [44, 40], [26, 58], [-26, 58], [-44, 40], [-46, -8]], 18, D.shell, {}, 3); k.plate([[-24, -22], [24, -22], [32, 0], [26, 40], [-26, 40], [-32, 0]], 10, D.cop, { p: [0, 0, 13] }, 2.4);
    k.add(k.constructor.drum(15, 116), D.gun, { p: [0, -46, 0] }); for (let i = 0; i < 9; i++) for (let j = 0; j < 4; j++) { const a = j * 1.57 + i * .5; k.box(4, 8, 8, D.bone, { p: [-52 + i * 13, -46 + Math.cos(a) * 15, Math.sin(a) * 15], r: [a, 0, 0] }); }
    k.box(7, 34, 12, D.brass, { p: [62, -34, 0], mir: true }); k.cylY(9, 9, 56, D.black, { p: [54, 22, 0], mir: true }, 10); for (let i = 0; i < 6; i++) k.box(21, 3, 3, D.gun, { p: [54, -2 + i * 10, 8], mir: true });
    k.sph(15, D.glass, { p: [0, 14, 17], glow: .9 }); k.tor(16, 2.4, D.brass, { p: [0, 14, 18] }); k.cylY(4, 4, 34, D.brass, { p: [16, 40, 17], mir: true }); k.box(5, 3, 2, D.red, { p: [18, -24, 19], mir: true, glow: 2.6 }); k.cylZ(6, 5, 16, D.black, { p: [24, 46, 16], mir: true }, 10);
    return k.build();
  },
  /* AMMIT, the burrower: head and one body segment. */
  whead() {
    const k = new Kit(); k.loft([[-26, 20, 16, 0], [-10, 27, 22, 0], [12, 25, 20, 0], [28, 18, 15, 0]], D.shell, {}, 18); k.cylY(17, 14, 6, D.black, { p: [0, -27, 0] }, 18); k.cylY(13, 13, 2, D.turq, { p: [0, -30, 0], glow: 2.2 }, 18);
    for (let i = 0; i < 6; i++) { const a = (i / 6) * TAU; k.loft([[-60, .6, .6], [-46, 4, 3], [-26, 7, 4.4]], i % 2 ? D.bone : D.brass, { p: [Math.cos(a) * 17, 0, Math.sin(a) * 15], r: [Math.sin(a) * -.16, 0, Math.cos(a) * .16] }, 10); }
    for (let i = 0; i < 3; i++) k.plate([[-12 + i * 2, 0], [12 - i * 2, 0], [0, 16]], 6, D.bone, { p: [0, -14 + i * 13, 21 - i], r: [.3, 0, 0] }, 1); for (let i = 0; i < 3; i++) k.sph(2.8, D.turq, { p: [15 + i * 3, -12 + i * 8, 13 - i * 2], mir: true, glow: 3 }); return k.build();
  },
  wseg() {
    const k = new Kit(); k.loft([[-15, 15, 12, 0], [-6, 22, 18, 0], [6, 21, 17, 0], [15, 14, 11, 0]], D.shell, {}, 16); k.plate([[-15, -9], [15, -9], [19, 3], [0, 16], [-19, 3]], 6, D.cop, { p: [0, 0, 17] }, 1.6); k.plate([[-4, -4], [4, -4], [0, 15]], 9, D.bone, { p: [0, 0, 22], r: [.35, 0, 0] }, 1);
    k.plate([[18, -4], [34, 6], [18, 7]], 4, D.bone, { mir: true }, .8); k.tor(16, 1.6, D.turq, { p: [0, -13, 0], r: [1.57, 0, 0], glow: 1.6 }, 20); return k.build();
  },
  /* BEHEMOTH, drinker of seas: a walking pumping station with an ocean in its belly. */
  behemoth() {
    const k = new Kit();
    k.loft([[-96, 14, 9, 4], [-78, 34, 20, 4], [-40, 60, 30, 2], [16, 74, 34, 0], [66, 58, 28, 0], [96, 28, 16, 2]], D.shell, {}, 26);
    for (let i = 0; i < 5; i++) k.plate([[30, 0], [62 - i * 2, 8], [86 - i * 7, 34], [70 - i * 6, 40], [36, 22]], 9, i % 2 ? D.bone : D.brass, { mir: true, p: [2, -66 + i * 28, 20 - Math.abs(i - 2) * 3], r: [0, .42, 0] }, 1.8);
    k.plate([[-16, -116], [16, -116], [34, -88], [24, -62], [-24, -62], [-34, -88]], 14, D.bone, { p: [0, 0, 16] }, 3); k.plate([[6, -108], [13, -106], [24, -88], [9, -80]], 4, D.red, { mir: true, p: [0, 0, 24], glow: 1.8 }, .8);
    k.plate([[14, -112], [30, -150], [22, -148], [6, -118]], 9, D.brass, { mir: true, p: [0, 0, 8] }, 1.6); k.cylY(9, 4, 40, D.black, { p: [0, -128, 6], r: [0, 0, Math.PI] }, 12); k.cylY(5, 5, 2, D.turq, { p: [0, -148, 6], glow: 3 }, 12);
    k.cylZ(52, 47, 12, D.black, { p: [0, 14, 32] }, 24); k.tor(47, 4, D.brass, { p: [0, 14, 39] }, 48); for (let i = 0; i < 12; i++) { const a = (i / 12) * TAU; k.box(6, 9, 5, i % 3 ? D.gun : D.turq, { p: [Math.cos(a) * 52, 14 + Math.sin(a) * 52, 40], r: [0, 0, a + 1.57], glow: i % 3 ? 0 : 2 }); }
    for (const [x, y] of [[30, 92], [58, 70]]) { k.cylZ(12, 10, 30, D.gun, { p: [x, y, 20], mir: true }, 12); k.cylZ(8, 8, 2, D.turq, { p: [x, y, 36], mir: true, glow: 2 }, 12); } k.cylY(7, 7, 60, D.cop, { p: [66, 26, 18], r: [0, 0, -.3], mir: true }, 10); return k.build();
  },
  belly() { const k = new Kit(); k.sph(41, 0x0f7fb0, { glow: .42, s: [1, 1, .72] }); k.tor(42, 2, D.brass, { r: [1.57, 0, 0], s: [1, 1, .72] }); k.tor(42, 2, D.brass, { r: [1.57, 1.57, 0], s: [1, 1, .72] }); return k.build(); },
  leg() { const k = new Kit(); k.loft([[-6, 9, 9], [30, 11, 11], [64, 7, 7]], D.shell); k.sph(11, D.brass, { p: [0, 66, 0] }); k.loft([[64, 7, 7, 0], [96, 6, 6, -30], [128, 1, 1, -92]], D.bone); k.box(3, 28, 2, D.turq, { p: [0, 24, 11], glow: 1.8 }); return k.build(); },
  /* Destroyable siphon on Behemoth's shoulder. */
  siphon() {
    const k = new Kit(); k.cylZ(27, 23, 20, D.shell, {}, 14); k.tor(25, 3, D.brass, { p: [0, 0, 10] }); k.cylZ(15, 15, 12, D.glass, { p: [0, 0, 14], glow: 1.1 }, 18); k.cylZ(17, 14, 4, D.brass, { p: [0, 0, 21] }, 18);
    k.cylY(11, 9, 40, D.gun, { p: [0, -40, 0], r: [0, 0, Math.PI] }, 14); k.cylY(13, 13, 7, D.bone, { p: [0, -58, 0] }, 14); k.cylY(8, 8, 2, D.turq, { p: [0, -62, 0], glow: 2.8 }, 14); for (let i = 0; i < 4; i++) k.plate([[18, -8], [38, -14 + i * 2], [34, 0], [18, 4]], 5, D.bone, { r: [0, 0, .5 + i * .62], mir: true }, 1); return k.build();
  },
};
export const CAPS2 = { scarab: 100, locust: 60, ray: 24, scorpion: 12, sting: 12, antlion: 12, obelisk: 10, harvester: 4, wseg: 18, leg: 6, siphon: 2 };
