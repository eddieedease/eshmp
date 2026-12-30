const KEY = 'scarlet-deluge-v1';
const DEF = { quality: 'auto', music: 7, sfx: 8, shake: 2, autofire: false, rumble: true, sens: 1.3, diff: 'arcade', banks: 0, tutorial: true, hi: { novice: 0, arcade: 0, unlimited: 0 } };
export class Save {
  constructor() { let d = {}; try { d = JSON.parse(localStorage.getItem(KEY)) || {}; } catch { /* private mode or corrupt */ } if (!d.v) delete d.autofire; // v1 saves stored the old default
    this.data = { ...DEF, ...d, v: 2, hi: { ...DEF.hi, ...d.hi } }; }
  write() { try { localStorage.setItem(KEY, JSON.stringify(this.data)); } catch { /* storage unavailable */ } }
}
