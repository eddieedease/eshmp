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
  erupt: [.55, (t, s) => s.lp(s.noise(), .05 + .3 * Math.exp(-t * 9)) * 2.6 * Math.min(1, t * 60) * Math.exp(-t * 7), .42, .07, .15], stomp: [.7, boom(.7, 74, .12, 6), .9, .2, .06], flood: [4.5, (t, s) => s.lp(s.noise(), .05 + .22 * Math.min(1, t)) * 2.4 * Math.min(1, t * 1.6) * Math.exp(-Math.max(0, t - 1.4) * 1.1), .9, 1, 0],
  warp: [.35, (t, s) => (s.osc(240 + 2600 * Math.exp(-t * 14)) * .5 + s.lp(s.noise(), .4) * .4) * Math.exp(-t * 11), .3, .06, .06], ice: [.5, (t, s) => (s.osc(2100 + 900 * Math.sin(t * 190)) * .28 * Math.exp(-t * 16) + s.lp(s.noise(), .6) * .7 * Math.exp(-t * 13)), .34, .05, .18],
  move: [.05, (t, s) => s.osc(980) * Math.exp(-t * 70) * .5, .22, .02, 0], ok: [.35, notes([76, 83, 88], .05, 10, 'sq'), .22, .05, 0], back: [.2, notes([76, 69], .06, 14, 'sq'), .2, .05, 0],
};

/* ---- Offline music ---- */
function rig(len) {
  const c = new OfflineAudioContext(2, Math.ceil(len * SR), SR), out = c.createGain(); out.connect(c.destination);
  const nb = c.createBuffer(1, SR, SR), nd = nb.getChannelData(0); for (let i = 0; i < SR; i++) nd[i] = Math.random() * 2 - 1;
  const bus = c.createGain(), dl = c.createDelay(1), fb = c.createGain(), wet = c.createGain(); fb.gain.value = .38; wet.gain.value = .3; bus.connect(out); bus.connect(dl); dl.connect(fb).connect(dl); dl.connect(wet).connect(out);
  const env = (t, a, p, d, node = out) => { const e = c.createGain(); e.gain.setValueAtTime(0.0001, t); e.gain.linearRampToValueAtTime(p, t + a); e.gain.exponentialRampToValueAtTime(.0008, t + a + d); e.connect(node); return e; };
  const osc = (type, f, t, d, node, det = 0) => { const o = c.createOscillator(); o.type = type; o.frequency.setValueAtTime(f, t); o.detune.value = det; o.connect(node); o.start(t); o.stop(t + d + .05); return o; };
  const noise = (t, d, p, type, f, q = .7) => { const s = c.createBufferSource(); s.buffer = nb; s.loop = true; const b = c.createBiquadFilter(); b.type = type; b.frequency.value = f; b.Q.value = q; s.connect(b).connect(env(t, .001, p, d)); s.start(t, (t * 7.13) % .9); s.stop(t + d + .05); };
  const sub = (t, m, d, p) => { const e = c.createGain(); e.gain.setValueAtTime(.0001, t); e.gain.linearRampToValueAtTime(p, t + .006); e.gain.setValueAtTime(p, t + d * .85); e.gain.linearRampToValueAtTime(.0001, t + d); e.connect(out); osc('sine', mtof(m), t, d, e); };
  return { c, dl,
    kick(t, p = 1) { const o = osc('sine', 165, t, .3, env(t, .001, p, .26)); o.frequency.exponentialRampToValueAtTime(43, t + .09); noise(t, .012, .3 * p, 'highpass', 3000); },
    snare(t, p = .5) { noise(t, .16, p, 'bandpass', 2100, .6); noise(t, .08, p * .5, 'highpass', 6000); const o = osc('triangle', 230, t, .1, env(t, .001, p * .8, .09)); o.frequency.exponentialRampToValueAtTime(140, t + .08); },
    hat(t, p = .12, d = .035) { noise(t, d, p, 'highpass', 8200); }, crash(t, p = .3) { noise(t, 1.7, p, 'highpass', 5200, .4); }, tom(t, m, p = .5) { const o = osc('sine', mtof(m) * 1.8, t, .3, env(t, .001, p, .24)); o.frequency.exponentialRampToValueAtTime(mtof(m), t + .1); },
    bass(t, m, d, p = .34, cut = 900) { const f = c.createBiquadFilter(); f.type = 'lowpass'; f.Q.value = 7; f.frequency.setValueAtTime(cut * 1.8, t); f.frequency.exponentialRampToValueAtTime(cut * .28, t + d); f.connect(env(t, .003, p, d)); osc('sawtooth', mtof(m), t, d, f); osc('square', mtof(m), t, d, f, 7); osc('sine', mtof(m - 12), t, d, f); },
    lead(t, m, d, p = .12, bend = 0) { const f = c.createBiquadFilter(); f.type = 'lowpass'; f.frequency.value = 4200; f.connect(env(t, .008, p, d * 1.15, bus)); for (const x of [-11, 0, 11]) { const o = osc('sawtooth', mtof(m), t, d * 1.2, f, x); if (bend) { o.frequency.setValueAtTime(mtof(m - bend), t); o.frequency.exponentialRampToValueAtTime(mtof(m), t + .05); } } },
    arp(t, m, d, p = .05) { osc('square', mtof(m), t, d, env(t, .002, p, d, bus), 4); }, pad(t, ms, d, p = .035, cut = 1500) { const f = c.createBiquadFilter(); f.type = 'lowpass'; f.frequency.setValueAtTime(cut * .5, t); f.frequency.linearRampToValueAtTime(cut, t + d * .6); const e = c.createGain(); e.gain.setValueAtTime(.0001, t); e.gain.linearRampToValueAtTime(p, t + d * .15); e.gain.setValueAtTime(p, t + d * .8); e.gain.linearRampToValueAtTime(.0001, t + d * 1.08); f.connect(e).connect(bus); for (const m of ms) for (const x of [-8, 8]) osc('sawtooth', mtof(m), t, d * 1.1, f, x); },
    guitar(t, m, d, p = .1) { const w = c.createWaveShaper(), k = new Float32Array(257); for (let i = 0; i < 257; i++) k[i] = Math.tanh((i / 128 - 1) * 9); w.curve = k; const pre = c.createGain(); pre.gain.value = .5; const f = c.createBiquadFilter(); f.type = 'lowpass'; f.frequency.value = 2900; pre.connect(w).connect(f).connect(env(t, .002, p, d)); osc('sawtooth', mtof(m), t, d, pre); osc('sawtooth', mtof(m + 7), t, d, pre, 5); osc('sawtooth', mtof(m + 12), t, d, pre, -6); },
    /** Sub plus detuned saws through a moving filter: the drum and bass growl. */
    reese(t, m, d, p = .2, lo = 260, hi = 1400, wob = 0) { sub(t, m, d, p * 1.5); const f = c.createBiquadFilter(); f.type = 'lowpass'; f.Q.value = 5; f.frequency.setValueAtTime(lo, t); if (wob) for (let i = 0; i < wob; i++) { f.frequency.linearRampToValueAtTime(hi, t + d * (i + .45) / wob); f.frequency.linearRampToValueAtTime(lo, t + d * (i + 1) / wob); } else f.frequency.linearRampToValueAtTime(hi, t + d * .8); const e = c.createGain(); e.gain.setValueAtTime(.0001, t); e.gain.linearRampToValueAtTime(p, t + .008); e.gain.setValueAtTime(p, t + d * .88); e.gain.linearRampToValueAtTime(.0001, t + d); f.connect(e).connect(out); for (const x of [-24, -9, 11, 26]) osc('sawtooth', mtof(m + 12), t, d, f, x); },
    /** Pitched-up break hit: dry, bright, tight. */
    crack(t, p = .6) { noise(t, .11, p, 'bandpass', 3100, .5); noise(t, .19, p * .35, 'highpass', 5200); const o = osc('triangle', 340, t, .1, env(t, .001, p * .9, .08)); o.frequency.exponentialRampToValueAtTime(185, t + .05); },
    pluck(t, m, d, p = .1) { const f = c.createBiquadFilter(); f.type = 'lowpass'; f.Q.value = 3; f.frequency.setValueAtTime(5200, t); f.frequency.exponentialRampToValueAtTime(700, t + .16); f.connect(env(t, .002, p, d * 1.3, bus)); osc('sawtooth', mtof(m), t, d * 1.3, f, -5); osc('square', mtof(m), t, d * 1.3, f, 6); },
  };
}
/**
 * Drum and bass engine for the bosses: 4 bars of build while the boss arrives, then the drop.
 * Two-step and chopped break patterns, rolling reese, and a half-time breakdown before it slams back in.
 */
function dnb({ bpm, roots, lead, hook, stab, tribal, shimmer }) {
  const q = 60 / bpm, s = q / 4, bars = 36, len = bars * 4 * q, S = studio(len + 2); S.dl.delayTime.value = q * .75;
  const BRK = [{ k: [0, 10], n: [4, 12], g: [7, 9, 15] }, { k: [0, 2, 10], n: [4, 12], g: [7, 9, 14] }, { k: [0, 10, 11], n: [4, 12], g: [1, 7, 15] }, { k: [0, 6, 10], n: [4, 13], g: [7, 9, 11, 15] }];
  for (let b = 0; b < bars; b++) { const T = b * 4 * q, build = b < 4, down = b >= 20 && b < 24, drop = !build && !down, r = roots[(b >> 1) % roots.length], P = BRK[b % 4], fill = b % 8 === 3 && !build;
    if (build) { for (let i = 0; i < 16; i++) if (i % (b < 2 ? 4 : b < 3 ? 2 : 1) === 0) S.crack(T + i * s, .12 + b * .07 + i * .008); S.reese(T, r, 4 * q, .11 + b * .02, 160, 500 + b * 500); if (b === 0) S.crash(T, .3); }
    if (drop) { P.k.forEach((i) => S.kick(T + i * s, i ? .8 : 1)); P.n.forEach((i) => S.crack(T + i * s, .62)); P.g.forEach((i) => S.crack(T + i * s + s * .08, .16)); for (let i = 0; i < 16; i++) S.hat(T + i * s + (i % 2 ? s * .12 : 0), i % 4 === 2 ? .17 : i % 2 ? .06 : .1, i % 4 === 2 ? .08 : .03); if (fill) for (let i = 10; i < 16; i++) S.crack(T + i * s, .2 + (i - 10) * .07);
      const B = [[0, 3, 0, 0], [3, 3, 0, 2], [6, 2, 12, 0], [8, 2, 0, 0], [10, 4, b % 4 === 3 ? 1 : 0, 3], [14, 2, b % 2 ? 3 : 7, 0]]; for (const [i, d, o, w] of B) S.reese(T + i * s, r + o, d * s * .96, .17, 240, 1500 + (b % 4) * 350, w); if (b % 8 === 4) S.crash(T, .34); for (const i of stab) S.guitar(T + i * s, r + 12, s * 1.1, .055); }
    if (down) { S.kick(T, 1); S.crack(T + 8 * s, .6); S.reese(T, r, 4 * q, .15, 140, 900, 4); for (let i = 0; i < 16; i += 2) S.hat(T + i * s, .06); if (b === 23) for (let i = 0; i < 16; i++) S.crack(T + i * s, .1 + i * .028); }
    if (shimmer && !build) for (let i = 0; i < 16; i++) S.arp(T + i * s, r + 36 + shimmer[(i * 3 + b) % shimmer.length], s * 1.5, down ? .05 : .032); if (tribal && !build) for (const [i, m] of [[0, 38], [3, 45], [6, 43], [7, 45], [11, 38], [14, 43]]) S.tom(T + i * s, m, .26); S.pad(T, [r + 24, r + 31, r + 36 + (b % 4 === 3 ? 1 : 0)], 4 * q, down ? .045 : .024, down ? 2200 : 1300); }
  const play = (M, bar, tr = 0, p = .1, v = 'lead') => M.forEach(([i, m, d]) => S[v](bar * 4 * q + i * s, m + tr, d * s, p, d > 5 ? 2 : 0));
  for (const b of [2, 8, 10, 14, 26, 30]) play(hook, b, 0, .085, 'pluck'); for (const b of [12, 28, 32]) play(lead, b, 0, .115); play(lead, 20, 0, .09); play(lead, 32, 12, .04); for (const b of [16, 18]) { play(hook, b, 0, .08, 'pluck'); play(hook, b, 12, .035, 'pluck'); } return S.done(len);
}
const CHUNK = 4, TAIL = 4;
/**
 * Records what a song plays, then renders it in short overlapping chunks. One long offline
 * context would walk every scheduled note on every block, which gets very slow for a whole song.
 */
function studio() {
  const calls = [], S = { dl: { delayTime: { value: .3 } } };
  for (const k of ['kick', 'snare', 'hat', 'crash', 'tom', 'bass', 'lead', 'arp', 'pad', 'guitar', 'reese', 'crack', 'pluck']) S[k] = (t, ...a) => { calls.push([k, t, a]); };
  S.done = async (loop) => {
    const n = Math.round(loop * SR), sum = [new Float32Array(n), new Float32Array(n)], jobs = []; for (let t = 0; t < loop; t += CHUNK) jobs.push(t);
    const work = async () => { while (jobs.length) { const t0 = jobs.shift(), R = rig(CHUNK + TAIL); R.dl.delayTime.value = S.dl.delayTime.value; for (const [k, t, a] of calls) if (t >= t0 && t < t0 + CHUNK) R[k](t - t0, ...a); const b = await R.c.startRendering(), at = Math.round(t0 * SR); for (let ch = 0; ch < 2; ch++) { const d = b.getChannelData(ch), o = sum[ch]; for (let i = 0; i < d.length; i++) o[(at + i) % n] += d[i]; } } };
    await Promise.all([work(), work(), work()]);
    // Glue compressor over the whole mix, with a run-up so the loop point is seamless.
    const pre = SR >> 1, c = new OfflineAudioContext(2, n + pre, SR), b = c.createBuffer(2, n, SR), src = c.createBufferSource(), cp = c.createDynamicsCompressor(), g = c.createGain(); sum.forEach((d, ch) => b.copyToChannel(d, ch)); src.buffer = b; src.loop = true; cp.threshold.value = -14; cp.ratio.value = 5; cp.release.value = .12; g.gain.value = .85; src.connect(cp).connect(g).connect(c.destination); src.start(0, (n - pre) / SR);
    const m = await c.startRendering(), o = new AudioBuffer({ length: n, numberOfChannels: 2, sampleRate: SR }); for (let ch = 0; ch < 2; ch++) o.copyToChannel(m.getChannelData(ch).subarray(pre), ch); return o;
  };
  return S;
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
  /* Leviathan: 174 bpm, E phrygian. Cold, mechanical, siren lead. */
  boss: () => dnb({ bpm: 174, roots: [28, 28, 29, 27, 28, 28, 31, 29], stab: [0, 6, 11], hook: [[0, 76, 1], [2, 77, 1], [4, 76, 1], [6, 71, 2], [9, 72, 1], [11, 74, 1], [14, 71, 2], [16, 76, 1], [18, 77, 1], [20, 80, 2], [23, 77, 1], [25, 76, 2], [28, 74, 2]], lead: [[0, 76, 10], [10, 77, 3], [13, 79, 3], [16, 80, 8], [24, 77, 8], [32, 76, 10], [42, 74, 3], [45, 72, 3], [48, 71, 14]] }),
  /* Behemoth: 178 bpm, A phrygian dominant. War drums under the break, a snake-charmer hook. */
  boss2: () => dnb({ bpm: 178, tribal: true, roots: [33, 33, 34, 31, 33, 33, 36, 34], stab: [3, 9, 14], hook: [[0, 69, 1], [1, 70, 1], [2, 73, 2], [4, 74, 1], [5, 73, 1], [6, 70, 2], [9, 69, 1], [11, 70, 1], [12, 73, 3], [16, 76, 2], [18, 77, 1], [19, 76, 1], [20, 74, 2], [22, 73, 1], [24, 70, 2], [27, 73, 1], [29, 69, 3]], lead: [[0, 81, 8], [8, 82, 2], [10, 81, 2], [12, 77, 4], [16, 76, 10], [26, 77, 3], [29, 76, 3], [32, 74, 6], [38, 73, 4], [42, 70, 6], [48, 73, 6], [54, 69, 10]] }),
  /* Ziz: 182 bpm, F sharp minor. Faster and wide open: glassy arpeggios over the break, a lead that keeps climbing. */
  boss3: () => dnb({ bpm: 182, shimmer: [0, 7, 12, 15, 19, 12, 7], roots: [30, 30, 26, 28, 30, 30, 33, 32], stab: [0, 7, 10], hook: [[0, 78, 1], [2, 81, 1], [3, 85, 2], [6, 83, 1], [8, 81, 1], [10, 80, 2], [13, 78, 2], [16, 74, 1], [18, 78, 1], [19, 81, 2], [22, 80, 1], [24, 76, 2], [27, 80, 1], [29, 83, 3]], lead: [[0, 78, 6], [6, 80, 2], [8, 81, 8], [16, 81, 4], [20, 80, 4], [24, 76, 8], [32, 78, 6], [38, 81, 2], [40, 85, 8], [48, 88, 6], [54, 85, 4], [58, 86, 6]] }),
  /* The High Dark: 138 bpm, B minor. Weightless arpeggios, four on the floor, a lead like a distant signal. */
  orbit() {
    const bpm = 138, q = 60 / bpm, s = q / 4, bars = 32, len = bars * 4 * q, S = studio(len + 2); S.dl.delayTime.value = q * .75; const C = [[47, 'm'], [43, 'M'], [50, 'M'], [45, 'M']], C2 = [[43, 'M'], [45, 'M'], [47, 'm'], [47, 'm'], [43, 'M'], [45, 'M'], [42, 'm'], [42, 'M']];
    const M1 = [[0, 78, 6], [6, 81, 2], [8, 83, 8], [16, 83, 3], [19, 81, 3], [22, 79, 2], [24, 78, 8], [32, 78, 6], [38, 81, 2], [40, 86, 8], [48, 85, 6], [54, 83, 2], [56, 81, 8]], M2 = [[0, 86, 12], [12, 85, 4], [16, 85, 12], [28, 81, 4], [32, 83, 16], [48, 78, 8], [56, 81, 8], [64, 86, 12], [76, 88, 4], [80, 90, 12], [92, 88, 4], [96, 85, 16], [112, 82, 16]];
    for (let b = 0; b < bars; b++) { const T = b * 4 * q, sec = b >> 3, [r, ty] = sec === 2 ? C2[b & 7] : C[b & 3], tri = TRI[ty], arp = [0, tri[2], 12, 12 + tri[1], tri[2], 12, 12 + tri[2], 12 + tri[1]];
      for (let i = 0; i < 16; i++) { S.arp(T + i * s, r + 24 + arp[(i * (sec === 3 ? 3 : 1)) % 8], s * 1.8, .042 + .014 * Math.sin((b * 16 + i) * .13)); if (i % 4) S.bass(T + i * s, r - 12 + (i % 8 === 6 ? 12 : 0), s * .9, sec === 2 ? .2 : .28, 600 + 500 * Math.sin(b * .8) + (sec === 3 ? 500 : 0)); S.hat(T + i * s, i % 4 === 2 ? .16 : .04, i % 4 === 2 ? .07 : .025); }
      if (sec !== 2 || b % 8 > 3) for (let i = 0; i < 4; i++) S.kick(T + i * q, .85); if (sec) { S.snare(T + q, .38); S.snare(T + 3 * q, .42); } if (sec > 1) S.crack(T + 11 * s, .14); S.pad(T, tri.map((x) => r + 12 + x), 4 * q, sec === 2 ? .055 : .036, sec === 2 ? 3000 : 1500); if (b % 8 === 0) S.crash(T, .28); if (b % 8 === 7) for (let i = 8; i < 16; i++) S.snare(T + i * s, .12 + i * .02); }
    const play = (M, bar, tr = 0, p = .1, v = 'lead') => M.forEach(([i, m, d]) => S[v](bar * 4 * q + i * s, m + tr, d * s, p, d > 5 ? 2 : 0)); play(M1, 4, 0, .09, 'pluck'); play(M1, 8, 0, .115); play(M1, 12, 0, .115); play(M1, 12, 12, .04, 'pluck'); play(M2, 16, 0, .11); play(M1, 24, 0, .12); play(M1, 28, 0, .12); play(M1, 24, 12, .05, 'pluck'); play(M1, 28, -12, .05); return S.done(len);
  },
  /* Over the Ark: 126 bpm, C sharp minor. Slow and enormous: anvil toms, grinding fifths, a chorale on top. */
  ark() {
    const bpm = 126, q = 60 / bpm, s = q / 4, bars = 24, len = bars * 4 * q, S = studio(len + 2); S.dl.delayTime.value = q * .75; const R = [37, 37, 33, 35, 37, 37, 40, 39]; const M = [[0, 73, 12], [12, 75, 4], [16, 76, 12], [28, 75, 4], [32, 73, 8], [40, 69, 8], [48, 71, 16], [64, 73, 12], [76, 76, 4], [80, 80, 12], [92, 78, 4], [96, 76, 8], [104, 75, 8], [112, 75, 8], [120, 72, 8]];
    for (let b = 0; b < bars; b++) { const T = b * 4 * q, sec = b >> 3, r = R[b & 7]; for (const [i, m, p] of [[0, 33, .75], [3, 33, .4], [6, 40, .45], [8, 33, .65], [11, 40, .35], [12, 45, .45], [14, 40, .35]]) S.tom(T + i * s, m, p); for (const i of [0, 8]) S.kick(T + i * s, 1); S.kick(T + 6 * s, .6); S.snare(T + 4 * s, .55); S.snare(T + 12 * s, .55); if (sec) S.crack(T + 15 * s, .22); for (let i = 0; i < 16; i += sec === 2 ? 1 : 2) S.hat(T + i * s, i % 4 ? .05 : .1);
      for (const i of [0, 3, 6, 8, 11, 14]) S.guitar(T + i * s, r - 0, s * 1.6, .1); S.reese(T, r - 12, 4 * q * .98, .10, 180, 900, 2); S.pad(T, [r + 12, r + 19, r + 24, r + 27 + ((b & 7) > 5 ? 1 : 0)], 4 * q, .045, 1900); if (sec) for (let i = 0; i < 16; i++) S.arp(T + i * s, r + 36 + [0, 7, 3, 12, 7, 15, 12, 7][i % 8], s * 1.4, .028); if (b % 4 === 0) S.crash(T, .34); if (b % 8 === 7) for (let i = 8; i < 16; i++) S.tom(T + i * s, 34 + (i % 4) * 4, .3 + i * .025); }
    const play = (bar, tr, p, v) => M.forEach(([i, m, d]) => S[v](bar * 4 * q + i * s, m + tr, d * s, p, d > 5 ? 2 : 0)); play(8, 0, .12, 'lead'); play(16, 0, .12, 'lead'); play(16, 12, .05, 'pluck'); play(16, -12, .06, 'lead'); return S.done(len);
  },
  /* The Dry Sea: 146 bpm, E phrygian dominant. Galloping hand drums and a plucked caravan melody. */
  desert() {
    const bpm = 146, q = 60 / bpm, s = q / 4, bars = 32, len = bars * 4 * q, S = studio(len + 2); S.dl.delayTime.value = q * .75; const R = [40, 40, 41, 40, 40, 38, 41, 40], R2 = [45, 45, 41, 41, 43, 41, 40, 40];
    const M1 = [[0, 76, 3], [3, 77, 1], [4, 80, 4], [8, 81, 2], [10, 80, 1], [11, 77, 1], [12, 76, 4], [16, 77, 2], [18, 76, 1], [19, 74, 1], [20, 72, 4], [24, 74, 2], [26, 72, 2], [28, 71, 4], [32, 76, 3], [35, 77, 1], [36, 80, 4], [40, 83, 4], [44, 84, 2], [46, 83, 2], [48, 81, 3], [51, 80, 1], [52, 77, 4], [56, 80, 1], [57, 77, 1], [58, 76, 6]];
    const M2 = [[0, 81, 10], [10, 83, 2], [12, 84, 4], [16, 83, 6], [22, 81, 2], [24, 80, 8], [32, 77, 6], [38, 80, 2], [40, 81, 4], [44, 77, 4], [48, 76, 14], [64, 84, 8], [72, 86, 4], [76, 84, 4], [80, 83, 6], [86, 80, 2], [88, 77, 8], [96, 81, 4], [100, 80, 4], [104, 77, 4], [108, 74, 4], [112, 76, 16]];
    for (let b = 0; b < bars; b++) { const T = b * 4 * q, sec = b >> 3, r = sec === 2 ? R2[b & 7] : R[b & 7];
      for (const [i, m, p] of [[0, 36, .62], [3, 45, .3], [4, 41, .4], [6, 45, .3], [7, 48, .26], [8, 36, .55], [10, 45, .32], [11, 45, .24], [12, 41, .45], [14, 48, .32], [15, 45, .24]]) S.tom(T + i * s, m, p); S.kick(T, .8); S.kick(T + 8 * s, .7); if (sec) { S.kick(T + 6 * s, .5); S.snare(T + 4 * s, .36); S.snare(T + 12 * s, .4); } for (let i = 0; i < 16; i++) S.hat(T + i * s, i % 4 === 2 ? .12 : i % 2 ? .035 : .06, .03);
      for (const [i, d, o] of [[0, 2, 0], [3, 1, 0], [4, 2, 0], [7, 1, 12], [8, 2, 0], [11, 1, 0], [12, 2, 7], [14, 2, 1]]) S.bass(T + i * s, r - 12 + o, d * s * .9, .3, sec === 3 ? 1300 : 800); S.pad(T, [r + 12, r + 19, r + 24], 4 * q, .034, sec === 2 ? 2300 : 1200); if (sec > 1) for (const i of [0, 3, 6, 8, 11]) S.guitar(T + i * s, r - 12, s * 1.3, .06); if (sec) for (let i = 0; i < 16; i++) S.pluck(T + i * s, r + 24 + [0, 7, 12, 7, 4, 7, 13, 12][i % 8], s, .026); if (b % 8 === 0) S.crash(T, .26); if (b % 8 === 7) for (let i = 8; i < 16; i++) S.tom(T + i * s, 38 + (i % 4) * 3, .3 + i * .02); }
    const play = (M, bar, tr = 0, p = .1, v = 'pluck') => M.forEach(([i, m, d]) => S[v](bar * 4 * q + i * s, m + tr, d * s, p, d > 5 ? 1 : 0)); play(M1, 4, 0, .13); play(M1, 8, 0, .14); play(M1, 12, 0, .14); play(M1, 12, 12, .04); play(M2, 16, 0, .115, 'lead'); play(M1, 24, 0, .14); play(M1, 24, -12, .05, 'lead'); play(M1, 28, 0, .1, 'lead'); play(M1, 28, 12, .06); return S.done(len);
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
    this.keep(this.wanted || ['title', 'stage', 'boss', 'desert', 'boss2']);
  }
  /** Have exactly these songs ready: render what is missing in the background and free the others. */
  async keep(names) {
    this.wanted = names; if (!this.ctx) return; for (const k in this.song) if (!names.includes(k)) delete this.song[k]; if (this.busy) return; this.busy = true;
    for (;;) { const todo = this.wanted.filter((k) => !this.song[k] && !this.bad?.[k]); if (!todo.length) break; const k = todo.includes(this.want) ? this.want : todo[0]; // whatever should be playing now comes first
      try { const b = await SONGS[k](); if (this.wanted.includes(k)) this.song[k] = b; } catch (e) { console.warn('music render failed', k, e); (this.bad ??= {})[k] = 1; } if (this.want === k) this.music(k); }
    this.busy = false;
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
