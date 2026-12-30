/**
 * Quality tiers plus a runtime governor. "auto" guesses a tier from the device
 * and then trades resolution first, and features second, to hold frame rate.
 */
export const TIERS = {
  low:    { pr: 1.0,  bloom: 0, shadow: 0,    msaa: 0, fx: 0.45, city: 70,  clouds: 6,  reflect: false, rain: 80 },
  medium: { pr: 1.5,  bloom: 4, shadow: 0,    msaa: 0, fx: 0.7,  city: 110, clouds: 9, reflect: false, rain: 140 },
  high:   { pr: 1.75, bloom: 5, shadow: 1024, msaa: 4, fx: 1.0,  city: 170, clouds: 14, reflect: true,  rain: 240 },
  ultra:  { pr: 2.0,  bloom: 6, shadow: 2048, msaa: 4, fx: 1.35, city: 230, clouds: 18, reflect: true,  rain: 320 },
};
const ORDER = ['low', 'medium', 'high', 'ultra'];

export const isTouch = () => matchMedia('(pointer: coarse)').matches || navigator.maxTouchPoints > 1 && !matchMedia('(pointer: fine)').matches;

export function guessTier(gl) {
  let gpu = '';
  try {
    const ext = gl.getExtension('WEBGL_debug_renderer_info');
    gpu = String(gl.getParameter(ext ? ext.UNMASKED_RENDERER_WEBGL : gl.RENDERER)).toLowerCase();
  } catch { /* blocked by privacy settings: fall through to other hints */ }
  const cores = navigator.hardwareConcurrency || 4;
  const mem = navigator.deviceMemory || 4;
  if (/swiftshader|llvmpipe|software|basic render/.test(gpu)) return 'low';
  if (isTouch()) {
    if (/apple/.test(gpu) || /adreno.*(7[3-9]\d|8\d\d)|xclipse|immortalis/.test(gpu)) return 'high';
    return cores >= 8 && mem >= 4 ? 'medium' : 'low';
  }
  if (/rtx|radeon rx (6|7|9)\d{3}|apple m\d|arc.*(a7|b5)/.test(gpu)) return 'ultra';
  if (/intel/.test(gpu) && !/arc/.test(gpu)) return cores >= 8 ? 'medium' : 'low';
  return cores >= 6 ? 'high' : 'medium';
}

export class Governor {
  constructor(rc) { this.rc = rc; this.auto = true; this.reset(); }
  reset() { this.acc = 0; this.n = 0; this.scale = 1; this.good = 0; this.raised = 0; this.skip = 1.5; }
  /** dt is raw wall-clock frame time in seconds. */
  tick(dt) {
    if (!this.auto || dt > 0.25 || document.hidden) return;
    if (this.skip > 0) { this.skip -= dt; return; }
    this.acc += dt; this.n++;
    if (this.acc < 1.25) return;
    const ms = (this.acc / this.n) * 1000;
    this.acc = 0; this.n = 0;
    if (ms > 19.5) {
      this.good = 0;
      if (this.scale > 0.66) this.scale = Math.max(0.65, this.scale - (ms > 28 ? 0.2 : 0.1));
      else {
        const i = ORDER.indexOf(this.rc.tier);
        if (i > 0) { this.scale = 0.9; this.rc.setTier(ORDER[i - 1]); this.skip = 1; }
      }
      this.rc.setScale(this.scale);
    } else if (ms < 17.4 && this.scale < 1 && this.raised < 3 && ++this.good > 8) {
      // Only probe upward a few times, otherwise a borderline device oscillates.
      this.good = 0; this.raised++;
      this.scale = Math.min(1, this.scale + 0.1);
      this.rc.setScale(this.scale);
    }
  }
}
