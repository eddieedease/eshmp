/**
 * All sound is synthesised. Effects are computed straight into buffers; music is
 * composed below as patterns and rendered once offline, so playback costs nothing.
 */
const SR = 44100, mtof = (m) => 440 * 2 ** ((m - 69) / 12);

const make = (ctx, len, fn) => { const n = (len * SR) | 0, b = ctx.createBuffer(1, n, SR), d = b.getChannelData(0); let lp = 0, ph = 0; const S = { noise: () => Math.random() * 2 - 1, lp: (x, k) => (lp += (x - lp) * k), osc: (f) => { ph += f / SR; return Math.sin(ph * 6.2832); }, saw: (f) => { ph += f / SR; return (ph % 1) * 2 - 1; }, sq: (f) => { ph += f / SR; return ph % 1 < .5 ? 1 : -1; } }; for (let i = 0; i < n; i++) { const t = i / SR; d[i] = Math.tanh(fn(t, S) * Math.min(1, (len - t) * 60)); } return b; };
const boom = (len, f, k, dr) => (t, s) => (s.lp(s.noise(), k * Math.exp(-t * 3) + .01) * 3.4 * Math.exp(-t * dr) + s.osc(f * Math.exp(-t * 9) + 28) * .9 * Math.exp(-t * dr * 1.3)) * dr ** 0;
const notes = (arr, step, dec, w = 'osc') => (t, s) => { const i = Math.min(arr.length - 1, (t / step) | 0), u = t - i * step; return s[w](mtof(arr[i])) * Math.exp(-u * dec) * .5; };

const SFX = { // name: [length, generator, gain, minimum gap s, priority pitch jitter]
  shot: [.07, (t, s) => (s.sq(880 * Math.exp(-t * 22) + 160) * .35 + s.noise() * .16) * Math.exp(-t * 60), .11, .055, .04],
  hit: [.04, (t, s) => s.lp(s.noise(), .5) * Math.exp(-t * 110), .16, .04, .15], mhit: [.22, boom(.22, 190, .35, 16), .3, .035, .15],
  lockOpen: [.25, (t, s) => s.osc(300 + 900 * t * 3) * Math.exp(-t * 11) * .5, .22, .1, 0], lock: [.07, (t, s) => (s.sq(1500) * .25 + s.osc(3000) * .2) * Math.exp(-t * 48), .2, .028, 0],
  launch: [.6, (t, s) => s.lp(s.noise(), .06 + .4 * Math.exp(-t * 5)) * 1.8 * Math.min(1, t * 30) * Math.exp(-t * 6) + s.saw(180 + 700 * t) * .16 * Math.exp(-t * 7), .5, .1, .05],
  boomS: [.32, boom(.32, 170, .4, 11), .36, .035, .2], boomM: [.8, boom(.8, 120, .3, 5.5), .62, .06, .12], boomL: [1.9, boom(1.9, 80, .22, 2.3), .95, .1, .08],
  eshot: [.09, (t, s) => s.osc(620 * Math.exp(-t * 16) + 180) * Math.exp(-t * 42) * .6, .1, .07, .08], eshotL: [.2, (t, s) => (s.osc(360 * Math.exp(-t * 11) + 90) * .7 + s.noise() * .1) * Math.exp(-t * 18), .2, .09, .05],
  graze: [.04, (t, s) => s.osc(4200) * Math.exp(-t * 90) * .4, .12, .04, .1], shard: [.09, (t, s) => s.osc(t < .03 ? 1760 : 2637) * Math.exp(-t * 34) * .4, .1, .045, .02],
  capsule: [.3, notes([76, 81, 88], .06, 12, 'sq'), .2, .05, 0], bank: [.75, (t, s) => notes([69, 76, 81, 85, 88], .055, 4.5, 'saw')(t, s) + s.lp(s.noise(), .3) * Math.exp(-t * 9) * .6, .36, .1, 0], deny: [.14, (t, s) => s.sq(110) * Math.exp(-t * 20) * .5, .2, .15, 0],
  ready: [.6, notes([81, 88, 81, 88, 93], .08, 7, 'sq'), .22, .3, 0], break: [2, (t, s) => s.saw(55 + 900 * Math.exp(-t * 2.4)) * .45 * Math.exp(-t * 1.6) + s.lp(s.noise(), .05 + .5 * Math.exp(-t * 4)) * 2 * Math.exp(-t * 2.4), .85, .3, 0], breakEnd: [.7, (t, s) => s.saw(600 * Math.exp(-t * 4) + 50) * Math.exp(-t * 4) * .4, .3, .2, 0],
  bomb: [2.8, boom(2.8, 62, .3, 1.5), 1.15, .3, 0], shield: [.5, (t, s) => (s.osc(1300 * Math.exp(-t * 5)) + s.noise() * .3) * Math.exp(-t * 7) * .7, .5, .1, 0], death: [1.6, (t, s) => s.saw(420 * Math.exp(-t * 3) + 36) * .4 * Math.exp(-t * 2.4) + s.lp(s.noise(), .28) * 1.8 * Math.exp(-t * 3), .8, .2, 0],
  extend: [1, notes([72, 76, 79, 84, 79, 84, 88], .09, 5, 'sq'), .28, .2, 0], charge: [1, (t, s) => s.saw(90 + 700 * t * t) * t * .4, .24, .2, 0], beam: [1.3, (t, s) => (s.saw(72 + 6 * Math.sin(t * 60)) * .5 + s.lp(s.noise(), .35) * .5) * Math.min(1, t * 40) * Math.exp(-t * 1.6), .5, .1, 0],
  warning: [3, (t, s) => { const u = t % .75; return s.saw(u < .4 ? 520 - 180 * u : 0.01) * (u < .4 ? .45 : 0) * Math.min(1, u * 60); }, .5, 1, 0], roar: [2.2, (t, s) => (s.saw(52 + 26 * Math.sin(t * 2.4) + s.noise() * 26) * .8 + s.lp(s.noise(), .09) * 1.6) * Math.min(1, t * 6) * Math.exp(-t * 1.5), .8, .5, 0],
  move: [.05, (t, s) => s.osc(980) * Math.exp(-t * 70) * .5, .22, .02, 0], ok: [.35, notes([76, 83, 88], .05, 10, 'sq'), .22, .05, 0], back: [.2, notes([76, 69], .06, 14, 'sq'), .2, .05, 0],
};

/* ---- Offline music ---- */
function studio(len) {
  const c = new OfflineAudioContext(2, Math.ceil(len * SR), SR), out = c.createDynamicsCompressor(); out.threshold.value = -14; out.ratio.value = 5; out.release.value = .12; const g = c.createGain(); g.gain.value = .85; out.connect(g).connect(c.destination);
  const nb = c.createBuffer(1, SR, SR), nd = nb.getChannelData(0); for (let i = 0; i < SR; i++) nd[i] = Math.random() * 2 - 1;
  const bus = c.createGain(), dl = c.createDelay(1), fb = c.createGain(), wet = c.createGain(); fb.gain.value = .38; wet.gain.value = .3; bus.connect(out); bus.connect(dl); dl.connect(fb).connect(dl); dl.connect(wet).connect(out);
  const env = (t, a, p, d, node = out) => { const e = c.createGain(); e.gain.setValueAtTime(0.0001, t); e.gain.linearRampToValueAtTime(p, t + a); e.gain.exponentialRampToValueAtTime(.0008, t + a + d); e.connect(node); return e; };
  const osc = (type, f, t, d, node, det = 0) => { const o = c.createOscillator(); o.type = type; o.frequency.setValueAtTime(f, t); o.detune.value = det; o.connect(node); o.start(t); o.stop(t + d + .05); return o; };
  const noise = (t, d, p, type, f, q = .7) => { const s = c.createBufferSource(); s.buffer = nb; s.loop = true; const b = c.createBiquadFilter(); b.type = type; b.frequency.value = f; b.Q.value = q; s.connect(b).connect(env(t, .001, p, d)); s.start(t, (t * 7.13) % .9); s.stop(t + d + .05); };
  return { c, dl,
    kick(t, p = 1) { const o = osc('sine', 165, t, .3, env(t, .001, p, .26)); o.frequency.exponentialRampToValueAtTime(43, t + .09); noise(t, .012, .3 * p, 'highpass', 3000); },
    snare(t, p = .5) { noise(t, .16, p, 'bandpass', 2100, .6); noise(t, .08, p * .5, 'highpass', 6000); const o = osc('triangle', 230, t, .1, env(t, .001, p * .8, .09)); o.frequency.exponentialRampToValueAtTime(140, t + .08); },
    hat(t, p = .12, d = .035) { noise(t, d, p, 'highpass', 8200); }, crash(t, p = .3) { noise(t, 1.7, p, 'highpass', 5200, .4); }, tom(t, m, p = .5) { const o = osc('sine', mtof(m) * 1.8, t, .3, env(t, .001, p, .24)); o.frequency.exponentialRampToValueAtTime(mtof(m), t + .1); },
    bass(t, m, d, p = .34, cut = 900) { const f = c.createBiquadFilter(); f.type = 'lowpass'; f.Q.value = 7; f.frequency.setValueAtTime(cut * 1.8, t); f.frequency.exponentialRampToValueAtTime(cut * .28, t + d); f.connect(env(t, .003, p, d)); osc('sawtooth', mtof(m), t, d, f); osc('square', mtof(m), t, d, f, 7); osc('sine', mtof(m - 12), t, d, f); },
    lead(t, m, d, p = .12, bend = 0) { const f = c.createBiquadFilter(); f.type = 'lowpass'; f.frequency.value = 4200; f.connect(env(t, .008, p, d * 1.15, bus)); for (const x of [-11, 0, 11]) { const o = osc('sawtooth', mtof(m), t, d * 1.2, f, x); if (bend) { o.frequency.setValueAtTime(mtof(m - bend), t); o.frequency.exponentialRampToValueAtTime(mtof(m), t + .05); } } },
    arp(t, m, d, p = .05) { osc('square', mtof(m), t, d, env(t, .002, p, d, bus), 4); }, pad(t, ms, d, p = .035, cut = 1500) { const f = c.createBiquadFilter(); f.type = 'lowpass'; f.frequency.setValueAtTime(cut * .5, t); f.frequency.linearRampToValueAtTime(cut, t + d * .6); const e = c.createGain(); e.gain.setValueAtTime(.0001, t); e.gain.linearRampToValueAtTime(p, t + d * .15); e.gain.setValueAtTime(p, t + d * .8); e.gain.linearRampToValueAtTime(.0001, t + d * 1.08); f.connect(e).connect(bus); for (const m of ms) for (const x of [-8, 8]) osc('sawtooth', mtof(m), t, d * 1.1, f, x); },
    guitar(t, m, d, p = .1) { const w = c.createWaveShaper(), k = new Float32Array(257); for (let i = 0; i < 257; i++) k[i] = Math.tanh((i / 128 - 1) * 9); w.curve = k; const pre = c.createGain(); pre.gain.value = .5; const f = c.createBiquadFilter(); f.type = 'lowpass'; f.frequency.value = 2900; pre.connect(w).connect(f).connect(env(t, .002, p, d)); osc('sawtooth', mtof(m), t, d, pre); osc('sawtooth', mtof(m + 7), t, d, pre, 5); osc('sawtooth', mtof(m + 12), t, d, pre, -6); },
    async done(loop) { const b = await c.startRendering(), n = Math.round(loop * SR), o = new AudioBuffer({ length: n, numberOfChannels: 2, sampleRate: SR }); for (let ch = 0; ch < 2; ch++) { const s = b.getChannelData(ch), d = o.getChannelData(ch); d.set(s.subarray(0, n)); for (let i = n; i < s.length; i++) d[i - n] += s[i]; } return o; } };
}
const TRI = { m: [0, 3, 7], M: [0, 4, 7] };
const SONGS = {
  /* 164 bpm, D minor: driving bass, heroic lead that opens up in the B section */
  stage() {
    const bpm = 164, q = 60 / bpm, s = q / 4, bars = 32, len = bars * 4 * q, S = studio(len + 2); S.dl.delayTime.value = q * .75;
    const A = [[50, 'm'], [46, 'M'], [53, 'M'], [48, 'M']], B = [[43, 'm'], [48, 'M'], [45, 'm'], [50, 'm'], [43, 'm'], [48, 'M'], [46, 'M'], [45, 'M']];
    const M1 = [[0, 74, 3], [3, 77, 3], [6, 81, 4], [10, 79, 2], [12, 77, 2], [14, 76, 2], [16, 74, 6], [22, 72, 2], [24, 70, 4], [28, 72, 4], [32, 77, 3], [35, 76, 3], [38, 77, 4], [42, 79, 2], [44, 81, 4], [48, 79, 8], [56, 76, 4], [60, 72, 4]];
    const M2 = [[0, 82, 6], [6, 81, 2], [8, 79, 4], [12, 77, 4], [16, 79, 6], [22, 77, 2], [24, 76, 4], [28, 72, 4], [32, 76, 6], [38, 74, 2], [40, 72, 4], [44, 76, 4], [48, 77, 6], [54, 81, 2], [56, 86, 8], [64, 82, 6], [70, 81, 2], [72, 79, 4], [76, 82, 4], [80, 84, 6], [86, 82, 2], [88, 79, 4], [92, 76, 4], [96, 77, 4], [100, 79, 4], [104, 81, 4], [108, 82, 4], [112, 85, 8], [120, 88, 8]];
    for (let b = 0; b < bars; b++) { const T = b * 4 * q, sec = b >> 3, isB = sec === 2, [r, ty] = isB ? B[b & 7] : A[b & 3], tri = TRI[ty];
      for (let i = 0; i < 4; i++) { S.kick(T + i * q, .85); if (i % 2) S.snare(T + i * q, .46); S.hat(T + (i + .5) * q, .17, .07); } if (b % 2) S.kick(T + 3.75 * q, .55); for (let i = 0; i < 16; i++) S.hat(T + i * s, i % 4 ? .05 : .08);
      for (let i = 0; i < 16; i++) { if (i % 4 === 0 && !isB) continue; const oct = [0, 0, 12, 0, 0, 12, 0, 7][i % 8]; S.bass(T + i * s, r - 12 + oct, s * .95, .30, sec === 3 ? 1400 : 950); }
      const arp = [0, 1, 2, 3, 2, 1, 2, 3]; for (let i = 0; i < 16; i++) { const k = arp[i % 8]; S.arp(T + i * s, r + 24 + (k === 3 ? 12 : tri[k]), s * 1.4, sec === 0 ? .045 : .034); } S.pad(T, tri.map((x) => r + 12 + x), 4 * q, isB ? .04 : .026, isB ? 2400 : 1500);
      if (sec > 0) for (const i of [0, 3, 6, 8, 11, 14]) S.guitar(T + i * s, r - 12, i % 8 === 6 ? s * 2 : s * 1.3, .075); if (b % 8 === 0) S.crash(T, .3); if (b % 8 === 7) for (let i = 8; i < 16; i++) S.snare(T + i * s, .2 + i * .02); if (b % 16 === 15) [62, 60, 55, 50].forEach((m, i) => S.tom(T + (2 + i * .5) * q, m - 12, .5)); }
    const play = (M, bar, tr = 0, p = .12) => M.forEach(([i, m, d]) => S.lead(bar * 4 * q + i * s, m + tr, d * s, p, d > 4 ? 2 : 0));
    play(M1, 4, 0, .10); play(M1, 8); play(M1, 12); play(M1, 12, -12, .05); play(M2, 16, 0, .13); play(M1, 24); play(M1, 24, 7 - 12, .05); play(M1, 28); play(M1, 28, 12, .045); return S.done(len);
  },
  /* 178 bpm, E phrygian: chromatic menace, double-kick, siren lead */
  boss() {
    const bpm = 178, q = 60 / bpm, s = q / 4, bars = 32, len = bars * 4 * q, S = studio(len + 2); S.dl.delayTime.value = q * .75;
    const R = [40, 40, 41, 41, 40, 40, 43, 42], R2 = [45, 45, 41, 41, 43, 43, 47, 47]; const L = [[0, 76, 2], [2, 77, 2], [4, 76, 2], [6, 71, 4], [10, 72, 2], [12, 74, 2], [14, 71, 2], [16, 76, 2], [18, 77, 2], [20, 80, 4], [24, 77, 4], [28, 76, 4]], H = [[0, 81, 8], [8, 84, 4], [12, 83, 4], [16, 81, 6], [22, 77, 6], [28, 76, 4], [32, 79, 8], [40, 83, 4], [44, 81, 4], [48, 79, 4], [52, 78, 4], [56, 75, 8]];
    for (let b = 0; b < bars; b++) { const T = b * 4 * q, sec = b >> 3, r = sec === 2 ? R2[b & 7] : R[b & 7];
      for (let i = 0; i < 16; i++) { if (sec > 0 ? i % 2 === 0 || i % 8 === 7 : i % 4 === 0) S.kick(T + i * s, i % 4 ? .5 : .85); S.hat(T + i * s, i % 2 ? .05 : .1); S.bass(T + i * s, r - 12 + ([0, 0, 12, 0, 1, 0, 12, 0][i % 8]), s * .9, .28, 1200); } S.snare(T + q, .5); S.snare(T + 3 * q, .5); if (b % 4 === 3) for (let i = 12; i < 16; i++) S.snare(T + i * s, .34);
      for (const i of [0, 2, 3, 6, 8, 10, 11, 14]) S.guitar(T + i * s, r, s * 1.1, .085); for (let i = 0; i < 16; i++) S.arp(T + i * s, r + 36 + [0, 1, 7, 12, 13, 12, 7, 1][i % 8], s * 1.2, .032); S.pad(T, [r + 12, r + 19, r + 24 + (b % 2)], 4 * q, .036, 1300); if (b % 8 === 0) S.crash(T, .34); }
    const play = (M, bar, tr = 0, p = .115) => M.forEach(([i, m, d]) => S.lead(bar * 4 * q + i * s, m + tr, d * s, p, d > 5 ? 3 : 0)); for (const b of [4, 6, 8, 10, 12, 14, 24, 26, 28, 30]) play(L, b); for (const b of [12, 14, 28, 30]) play(L, b, 12, .045); play(H, 16, 0, .13); play(H, 20, 0, .13); play(H, 20, -12, .06); return S.done(len);
  },
  /* 96 bpm: slow tide under the menu */
  title() {
    const bpm = 96, q = 60 / bpm, s = q / 4, bars = 16, len = bars * 4 * q, S = studio(len + 3); S.dl.delayTime.value = q * .75; const C = [[50, 'm'], [46, 'M'], [43, 'm'], [45, 'M'], [50, 'm'], [53, 'M'], [46, 'M'], [45, 'M']], L = [[0, 74, 6], [6, 76, 2], [8, 77, 8], [16, 74, 8], [24, 70, 8], [32, 70, 6], [38, 72, 2], [40, 74, 8], [48, 73, 14]];
    for (let b = 0; b < bars; b++) { const T = b * 4 * q, [r, ty] = C[b & 7], tri = TRI[ty]; S.pad(T, [r, ...tri.map((x) => r + 12 + x)], 4 * q, .05, 1100); for (let i = 0; i < 16; i++) S.arp(T + i * s, r + 24 + [0, tri[1], tri[2], 12, tri[2], 12 + tri[1], 12, tri[2]][i % 8], s * 2.2, .03 + .012 * Math.sin(b + i * .4)); S.bass(T, r - 12, q * 3.4, .2, 420); if (b > 7) { S.kick(T, .5); S.kick(T + 2.5 * q, .4); S.snare(T + 2 * q, .16); for (let i = 0; i < 8; i++) S.hat(T + i * q / 2, .045); } } for (const b of [4, 8, 12]) L.forEach(([i, m, d]) => S.lead((b * 4 * q) + i * s, m, d * s, .06)); return S.done(len);
  },
};

export class Audio {
  constructor(save) { this.save = save; this.last = {}; this.buf = {}; this.song = {}; this.want = null; this.voices = 0; }
  /** Must be called from a user gesture. */
  async unlock() {
    if (this.ctx) { if (this.ctx.state !== 'running') this.ctx.resume(); return; }
    const C = window.AudioContext || window.webkitAudioContext; if (!C) return; const c = this.ctx = new C({ latencyHint: 'interactive' }); c.resume();
    const comp = c.createDynamicsCompressor(); comp.threshold.value = -12; comp.ratio.value = 6; comp.connect(c.destination); this.sfxBus = c.createGain(); this.sfxBus.connect(comp); this.musBus = c.createGain(); this.duck = c.createGain(); this.musBus.connect(this.duck).connect(comp); this.volumes();
    for (const k in SFX) { this.buf[k] = make(c, SFX[k][0], SFX[k][1]); }
    for (const k of ['title', 'stage', 'boss']) { try { this.song[k] = await SONGS[k](); } catch (e) { console.warn('music render failed', k, e); } if (this.want === k) this.music(k); }
  }
  /** Speed the music up during Mayhem. */
  rate(v) { this.speed = v; if (this.cur) this.cur.s.playbackRate.setTargetAtTime(v, this.ctx.currentTime, .25); }
  volumes() { if (!this.ctx) return; this.sfxBus.gain.value = (this.save.data.sfx / 10) ** 1.5; this.musBus.gain.value = (this.save.data.music / 10) ** 1.5 * .62; }
  suspend(v) { if (!this.ctx) return; v ? this.ctx.suspend() : this.ctx.resume(); }
  pause(v) { if (this.ctx) this.duck.gain.setTargetAtTime(v ? .25 : 1, this.ctx.currentTime, .08); }
  play(name, p = 0) {
    const d = SFX[name], b = this.buf[name]; if (!d || !b || this.ctx.state !== 'running') return; const t = this.ctx.currentTime; if (t - (this.last[name] ?? -9) < d[3] || (this.voices > 34 && d[2] < .5)) return; this.last[name] = t;
    const s = this.ctx.createBufferSource(), g = this.ctx.createGain(); s.buffer = b; g.gain.value = d[2]; let r = 1 + (Math.random() - .5) * 2 * d[4]; if (name === 'lock') r = 2 ** (Math.min(p, 40) / 30); if (name === 'capsule') r = 2 ** (p / 12); if (name === 'launch') g.gain.value *= Math.min(1.3, .5 + p / 30); s.playbackRate.value = r; s.connect(g);
    if (name.startsWith('boom') && this.ctx.createStereoPanner) { const n = this.ctx.createStereoPanner(); n.pan.value = Math.max(-1, Math.min(1, p)) * .6; g.connect(n).connect(this.sfxBus); } else g.connect(this.sfxBus); this.voices++; s.onended = () => { this.voices--; }; s.start();
  }
  music(name, fade = .5) {
    this.want = name; if (!this.ctx) return; const t = this.ctx.currentTime; if (this.cur && this.cur.name === name) return;
    if (this.cur) { const { g, s } = this.cur; g.gain.cancelScheduledValues(t); g.gain.setValueAtTime(g.gain.value, t); g.gain.linearRampToValueAtTime(0, t + fade); s.stop(t + fade + .1); this.cur = null; } if (!name || !this.song[name]) return;
    const s = this.ctx.createBufferSource(), g = this.ctx.createGain(); s.buffer = this.song[name]; s.loop = true; s.playbackRate.value = this.speed || 1; g.gain.value = 1; s.connect(g).connect(this.musBus); s.start(); this.cur = { name, s, g };
  }
}
