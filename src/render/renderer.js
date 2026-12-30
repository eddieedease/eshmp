import * as THREE from 'three';
import { TIERS, guessTier } from '../core/quality.js';
import { clamp, damp } from '../core/util.js';

export const FIELD_W = 480;
const FOV = 40;
const TAN = Math.tan((FOV * Math.PI) / 360);

const VS = `varying vec2 vUv; void main(){ vUv=uv; gl_Position=vec4(position.xy,0.,1.); }`;

const pass = (frag, uniforms, extra = {}) => new THREE.ShaderMaterial({
  vertexShader: VS, fragmentShader: frag, uniforms, depthTest: false, depthWrite: false, ...extra,
});

/**
 * Owns the canvas, camera framing and the post chain:
 * scene (half-float HDR) -> progressive bloom -> one composite pass that does
 * shockwave distortion, tone curve, vignette, flash and sRGB encode.
 */
export class RenderCore {
  constructor(canvas) {
    const r = this.renderer = new THREE.WebGLRenderer({ canvas, antialias: false, powerPreference: 'high-performance', stencil: false });
    r.toneMapping = THREE.NoToneMapping;
    r.setClearColor(0x04090c, 1);
    r.info.autoReset = false;
    r.shadowMap.type = THREE.PCFShadowMap;
    this.scene = new THREE.Scene();
    this.camera = new THREE.PerspectiveCamera(FOV, 1, 60, 6000);
    this.fieldH = 640; this.viewH = 640; this.camY = 0;
    this.scale = 1; this.shake = 0; this.shakeAmt = 1; this.t = 0; this.camX = 0;
    this.waves = [];
    this.onTier = []; this.onResize = [];

    this.quad = new THREE.Mesh(new THREE.PlaneGeometry(2, 2));
    this.quad.frustumCulled = false;
    this.quadScene = new THREE.Scene(); this.quadScene.add(this.quad);
    this.quadCam = new THREE.Camera();

    this.mDown = pass(`varying vec2 vUv; uniform sampler2D t; uniform vec2 px; uniform float th;
      vec3 s(vec2 o){ vec3 c=min(texture2D(t,vUv+o*px).rgb,vec3(12.)); if(th>0.){ float l=max(c.r,max(c.g,c.b)); c*=smoothstep(th,th+.7,l); c/=1.+.08*l; } return c; }
      void main(){ vec3 c=s(vec2(0))*.25; c+=(s(vec2(-1,-1))+s(vec2(1,-1))+s(vec2(-1,1))+s(vec2(1,1)))*.125;
      c+=(s(vec2(-2,0))+s(vec2(2,0))+s(vec2(0,2))+s(vec2(0,-2)))*.0625; gl_FragColor=vec4(c,1.); }`,
      { t: { value: null }, px: { value: new THREE.Vector2() }, th: { value: 0 } });
    this.mUp = pass(`varying vec2 vUv; uniform sampler2D t; uniform vec2 px; uniform float k;
      void main(){ vec3 c=texture2D(t,vUv).rgb*.25;
      c+=(texture2D(t,vUv+px*vec2(1,0)).rgb+texture2D(t,vUv-px*vec2(1,0)).rgb+texture2D(t,vUv+px*vec2(0,1)).rgb+texture2D(t,vUv-px*vec2(0,1)).rgb)*.125;
      c+=(texture2D(t,vUv+px).rgb+texture2D(t,vUv-px).rgb+texture2D(t,vUv+px*vec2(1,-1)).rgb+texture2D(t,vUv+px*vec2(-1,1)).rgb)*.0625;
      gl_FragColor=vec4(c*k,1.); }`,
      { t: { value: null }, px: { value: new THREE.Vector2() }, k: { value: 1 } },
      { blending: THREE.CustomBlending, blendEquation: THREE.AddEquation, blendSrc: THREE.OneFactor, blendDst: THREE.OneFactor, transparent: true });
    this.mOut = pass(`varying vec2 vUv; uniform sampler2D t; uniform sampler2D b; uniform float kb,ca,vig,sat,dim,time; uniform vec3 flash; uniform vec2 asp; uniform vec4 w[4];
      vec3 curve(vec3 x){ return mix(x, 1.-.38*exp(-(x-.62)/.38), step(.62,x)); }
      void main(){ vec2 u=vUv; float hot=0.;
        for(int i=0;i<4;i++){ if(w[i].w>0.){ vec2 d=(vUv-w[i].xy)*asp; float l=length(d)+1e-4; float q=(l-w[i].z)/.05; float e=exp(-q*q)*w[i].w; u-=d/l*e/asp; hot+=e; } }
        vec2 c=vUv-.5; float r2=dot(c,c);
        vec2 o=c*(ca*r2+hot*.25);
        vec3 col = (ca+hot)>.001 ? vec3(texture2D(t,u-o).r,texture2D(t,u).g,texture2D(t,u+o).b) : texture2D(t,u).rgb;
        col+=texture2D(b,u).rgb*kb;
        col*=1.-vig*smoothstep(.12,.72,r2*1.5);
        float g=dot(col,vec3(.25,.6,.15)); col=mix(vec3(g),col,sat)*dim+flash;
        col=curve(max(col,0.));
        col=mix(col*12.92,1.055*pow(max(col,1e-5),vec3(1./2.4))-.055,step(.0031308,col));
        col+=(fract(sin(dot(gl_FragCoord.xy+time,vec2(12.98,78.23)))*43758.5)-.5)/200.;
        gl_FragColor=vec4(col,1.); }`,
      { t: { value: null }, b: { value: null }, kb: { value: 0.75 }, ca: { value: 0.01 }, vig: { value: 0.45 }, sat: { value: 1.08 }, dim: { value: 1 }, time: { value: 0 },
        flash: { value: new THREE.Color(0, 0, 0) }, asp: { value: new THREE.Vector2(1, 1) }, w: { value: [0, 1, 2, 3].map(() => new THREE.Vector4()) } });
    this.black = new THREE.DataTexture(new Uint8Array([0, 0, 0, 255]), 1, 1); this.black.needsUpdate = true;

    this.autoTier = guessTier(r.getContext());
    this.tier = this.autoTier;
    this.q = TIERS[this.tier];
    addEventListener('resize', () => this.resize());
    addEventListener('orientationchange', () => setTimeout(() => this.resize(), 250));
  }

  setTier(name) {
    if (!TIERS[name]) return;
    this.tier = name; this.q = TIERS[name];
    this.renderer.shadowMap.enabled = !!this.q.shadow;
    this.resize();
    this.onTier.forEach((f) => f(this.q));
  }

  setScale(s) { this.scale = s; this.resize(); }

  resize() {
    const w = innerWidth, h = innerHeight, touch = document.body.classList.contains('touch');
    const pr = Math.min(devicePixelRatio || 1, this.q.pr) * this.scale;
    this.renderer.setPixelRatio(pr);
    this.renderer.setSize(w, h, false);

    // Portrait keeps a strip at the bottom free for thumbs; landscape uses full height.
    const portrait = w / h < 0.86;
    const reserve = portrait && touch ? Math.min(150, h * 0.17) : 0;
    const top = portrait ? 46 : 0;
    const avail = h - reserve - top;
    const px = Math.min(w / FIELD_W, avail / 640);
    this.fieldH = clamp(avail / px, 640, 840);
    this.pxScale = px;
    this.viewH = h / px;
    this.camY = this.fieldH / 2 + top / px - this.viewH / 2;
    this.portrait = portrait;
    this.camera.aspect = w / h;
    this.camera.updateProjectionMatrix();
    this.camDist = this.viewH / 2 / TAN;

    const el = document.documentElement.style;
    const fw = FIELD_W * px;
    el.setProperty('--fx', `${(w - fw) / 2}px`);
    el.setProperty('--fw', `${fw}px`);
    el.setProperty('--ft', `${top}px`);
    el.setProperty('--fh', `${this.fieldH * px}px`);
    document.body.classList.toggle('portrait', portrait);

    const W = Math.max(2, Math.floor(w * pr)), H = Math.max(2, Math.floor(h * pr));
    const key = `${W}x${H}:${this.q.msaa}:${this.q.bloom}`;
    if (key !== this.key) {
      this.key = key;
      this.rt?.dispose(); this.mips?.forEach((m) => m.dispose());
      const o = { type: THREE.HalfFloatType, depthBuffer: false, minFilter: THREE.LinearFilter, magFilter: THREE.LinearFilter };
      this.rt = new THREE.WebGLRenderTarget(W, H, { ...o, depthBuffer: true, samples: this.q.msaa });
      this.mips = [];
      let a = W >> 1, b = H >> 1;
      for (let i = 0; i < this.q.bloom && a > 4 && b > 4; i++, a >>= 1, b >>= 1) this.mips.push(new THREE.WebGLRenderTarget(a, b, o));
    }
    this.onResize.forEach((f) => f());
  }

  addShake(v) { this.shake = Math.min(1.4, Math.max(this.shake, v)); }
  flash(r, g, b) { this.mOut.uniforms.flash.value.setRGB(r, g, b); }
  shock(x, y, power = 0.03, speed = 0.75) { if (this.waves.length > 3) this.waves.shift(); this.waves.push({ x, y, t: 0, power, speed }); }

  toUv(x, y) { return [0.5 + (x - this.camX) / (this.viewH * this.camera.aspect), 0.5 + (y - this.camY) / this.viewH]; }

  update(dt) {
    this.t += dt;
    this.shake = Math.max(0, this.shake - dt * 1.9);
    const u = this.mOut.uniforms;
    u.time.value = (this.t * 60) % 97;
    const f = u.flash.value; f.multiplyScalar(Math.exp(-dt * 7));
    this.waves = this.waves.filter((w) => (w.t += dt) < 0.8);
    for (let i = 0; i < 4; i++) {
      const w = this.waves[i], v = u.w.value[i];
      if (!w) { v.w = 0; continue; }
      const [ux, uy] = this.toUv(w.x, w.y);
      v.set(ux, uy, w.t * w.speed, w.power * (1 - w.t / 0.8));
    }
    const s = this.shake * this.shake * 9 * this.shakeAmt;
    const c = this.camera;
    c.position.set(this.camX + Math.sin(this.t * 71) * s, this.camY + Math.sin(this.t * 83 + 2) * s, this.camDist);
    c.rotation.set(0, 0, Math.sin(this.t * 57) * s * 0.0007);
    u.asp.value.set(c.aspect, 1);
  }

  blit(mat, target) { this.quad.material = mat; this.renderer.setRenderTarget(target); this.renderer.render(this.quadScene, this.quadCam); }

  render() {
    const r = this.renderer;
    r.info.reset();
    r.setRenderTarget(this.rt); r.clear(); r.render(this.scene, this.camera);
    r.autoClear = false;
    const m = this.mips, U = this.mOut.uniforms;
    if (m.length) {
      let src = this.rt;
      for (let i = 0; i < m.length; i++) {
        const d = this.mDown.uniforms;
        d.t.value = src.texture; d.px.value.set(1 / src.width, 1 / src.height); d.th.value = i ? 0 : 0.95;
        this.blit(this.mDown, m[i]); src = m[i];
      }
      for (let i = m.length - 1; i > 0; i--) {
        const d = this.mUp.uniforms;
        d.t.value = m[i].texture; d.px.value.set(1 / m[i].width, 1 / m[i].height); d.k.value = 0.85;
        this.blit(this.mUp, m[i - 1]);
      }
    }
    U.t.value = this.rt.texture; U.b.value = m.length ? m[0].texture : this.black;
    this.blit(this.mOut, null);
    r.autoClear = true;
  }
}
