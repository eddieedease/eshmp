import * as THREE from 'three';
import { rand, TAU } from '../core/util.js';
import { noiseTex } from './noise.js';

const S = 20, CAP = 7000;
export const PT = { SPARK: 0, FIRE: 1, SMOKE: 2, RING: 3, FLASH: 4, EMBER: 5 };

/**
 * GPU-animated particles: the CPU writes each one once at spawn, and the vertex
 * shader integrates motion from its birth time. Cost per live particle is nil.
 */
export class Particles {
  constructor(rc) {
    this.rc = rc; this.head = 0; this.t = 0; this.lo = -1; this.wrapped = false;
    this.data = new Float32Array(CAP * S); for (let i = 0; i < CAP; i++) this.data[i * S + 7] = -99;
    this.buf = new THREE.InstancedInterleavedBuffer(this.data, S, 1); this.buf.setUsage(THREE.DynamicDrawUsage);
    const g = new THREE.InstancedBufferGeometry();
    g.setAttribute('position', new THREE.BufferAttribute(new Float32Array([-1, -1, 0, 1, -1, 0, 1, 1, 0, -1, 1, 0]), 3));
    g.setIndex([0, 1, 2, 0, 2, 3]);
    ['a', 'b', 'c', 'd', 'e'].forEach((n, i) => g.setAttribute('i' + n, new THREE.InterleavedBufferAttribute(this.buf, 4, i * 4)));
    g.instanceCount = CAP;
    this.uniforms = { uT: { value: 0 }, nz: { value: noiseTex() } };
    const m = new THREE.ShaderMaterial({
      uniforms: this.uniforms, transparent: true, depthTest: false, depthWrite: false,
      blending: THREE.CustomBlending, blendEquation: THREE.AddEquation, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor,
      vertexShader: `
        attribute vec4 ia,ib,ic,id,ie; // pos+type | vel+birth | size0,size1,rot,life | rgb+drag | spin,seed,grav,stretch
        uniform float uT; varying vec2 vUv; varying vec4 vC; varying float vK,vT,vS;
        void main(){ float t=uT-ib.w; float k=t/ic.w; vK=k; vT=ia.w; vS=ie.y; vUv=position.xy; vC=vec4(id.rgb,1.);
          if(k<0.||k>=1.){ gl_Position=vec4(2.,2.,2.,1.); return; }
          float dr=max(id.w,.001); float e=(1.-exp(-dr*t))/dr; vec3 p=ia.xyz+ib.xyz*e; p.y-=ie.z*t*t*.5;
          float s=mix(ic.x,ic.y,1.-pow(1.-k,2.5)); vec2 q; 
          if(ia.w<.5){ vec2 v=ib.xy*exp(-dr*t)-vec2(0.,ie.z*t); float l=length(v)+.001; vec2 n=v/l; float L=s+l*ie.w; q=n*position.x*L+vec2(-n.y,n.x)*position.y*s*(1.-k); }
          else { float a=ic.z+ie.x*t; float c=cos(a),sn=sin(a); q=mat2(c,sn,-sn,c)*position.xy*s; }
          p.xy+=q; gl_Position=projectionMatrix*viewMatrix*vec4(p,1.); }`,
      fragmentShader: `
        uniform sampler2D nz; varying vec2 vUv; varying vec4 vC; varying float vK,vT,vS;
        vec3 ramp(float h){ return mix(mix(vec3(.02,.004,.002),vec3(1.1,.16,.02),smoothstep(0.,.4,h)),mix(vec3(2.2,.8,.12),vec3(3.2,2.7,1.8),smoothstep(.65,1.,h)),smoothstep(.35,.75,h)); }
        void main(){ int t=int(vT+.5); float d=length(vUv); vec4 o=vec4(0.);
          if(t==0){ float a=(1.-abs(vUv.y))*smoothstep(-1.,.8,vUv.x)*smoothstep(1.,.85,vUv.x); o=vec4(vC.rgb*a*2.4*(1.-vK*vK),0.); }
          else if(t==1){ if(d>1.) discard; float n=texture2D(nz,vUv*.23+vS).r*.62+texture2D(nz,vUv*.55-vS*1.7+vK*.08).r*.38;
            float body=1.-d*d+(n-.5)*1.5; float cut=mix(.05,1.25,vK*vK*.55+vK*.45); float a=smoothstep(cut,cut+.22,body);
            float h=(body-cut)*1.05+(1.-vK)*.55-.12; vec3 c=ramp(clamp(h,0.,1.))*vC.rgb; o=vec4(c*a,a*mix(.55,.9,vK)); }
          else if(t==2){ if(d>1.) discard; float n=texture2D(nz,vUv*.25+vS).r; float a=smoothstep(.1,.9,(1.-d)+(n-.5)*1.1)*(1.-vK)*.6*min(1.,vK*8.); o=vec4(vC.rgb*(.6+n*.7)*a,a); }
          else if(t==3){ float w=.22*(1.-vK)+.015; float q=(d-.86)/w; float a=exp(-q*q)*(1.-vK); o=vec4(vC.rgb*a*2.,0.); }
          else if(t==4){ float a=max(0.,1.-d); a*=a; float st=max(0.,1.-abs(vUv.x*vUv.y)*60.)*max(0.,1.-d); o=vec4(vC.rgb*(a+st*.5)*(1.-vK)*2.5,0.); }
          else { float a=max(0.,1.-d); o=vec4(vC.rgb*a*a*3.*(1.-vK),0.); }
          gl_FragColor=o; }`,
    });
    this.mesh = new THREE.Mesh(g, m); this.mesh.frustumCulled = false; this.mesh.renderOrder = 30;
  }
  spawn(type, x, y, z, vx, vy, vz, s0, s1, life, r, g, b, drag = 2, spin = 0, grav = 0, stretch = 0.03, delay = 0) {
    const i = this.head; this.head = (this.head + 1) % CAP;
    if (this.lo < 0) this.lo = i; if (this.head === 0) this.wrapped = true;
    const d = this.data, o = i * S;
    d[o] = x; d[o + 1] = y; d[o + 2] = z; d[o + 3] = type; d[o + 4] = vx; d[o + 5] = vy; d[o + 6] = vz; d[o + 7] = this.t + delay;
    d[o + 8] = s0; d[o + 9] = s1; d[o + 10] = Math.random() * TAU; d[o + 11] = life; d[o + 12] = r; d[o + 13] = g; d[o + 14] = b; d[o + 15] = drag;
    d[o + 16] = spin; d[o + 17] = Math.random() * 9; d[o + 18] = grav; d[o + 19] = stretch;
  }
  clear() { for (let i = 0; i < CAP; i++) this.data[i * S + 7] = -99; this.lo = 0; this.wrapped = true; }
  update(dt) {
    this.t += dt; this.uniforms.uT.value = this.t;
    if (this.lo < 0) return;
    const b = this.buf; b.clearUpdateRanges();
    if (this.wrapped) b.addUpdateRange(0, CAP * S); else b.addUpdateRange(this.lo * S, (this.head - this.lo) * S);
    b.needsUpdate = true; this.lo = -1; this.wrapped = false;
  }
  n(v) { return Math.max(1, Math.round(v * this.rc.q.fx)); }

  sparks(x, y, n, sp, size, life, c, ang = 0, spread = TAU) {
    for (let i = this.n(n); i--;) { const a = ang + (Math.random() - 0.5) * spread, v = sp * rand(0.3, 1.1); this.spawn(0, x, y, 2, Math.cos(a) * v, Math.sin(a) * v, 0, size, size, life * rand(0.5, 1.1), ...c, 2.8, 0, 60, 0.05); }
  }
  /** Layered blast: flash, ring, staggered fireballs, smoke, sparks. size ~ radius. */
  blast(x, y, size, { tint = [1, 1, 1], ring = true, delay = 0 } = {}) {
    this.spawn(4, x, y, 6, 0, 0, 0, size * 1.6, size * 3, 0.16, 1.6, 1.2, 0.8, 1, 0, 0, 0, delay);
    if (ring) this.spawn(3, x, y, 4, 0, 0, 0, size * 0.4, size * 2.4, 0.42, 1.1, 0.65, 0.3, 1, 0, 0, 0, delay);
    const n = this.n(3 + size / 9);
    for (let i = 0; i < n; i++) {
      const a = rand(TAU), q = Math.sqrt(Math.random()), v = size * rand(0.8, 2.6) * q;
      this.spawn(1, x + Math.cos(a) * size * q * 0.45, y + Math.sin(a) * size * q * 0.45, 1, Math.cos(a) * v, Math.sin(a) * v, 0, size * 0.25, size * rand(0.55, 0.95), rand(0.35, 0.75) + size * 0.0025, ...tint, 3, rand(-2, 2), -20, 0, delay + rand(0.09) * q);
    }
    for (let i = this.n(1 + size / 16); i--;) { const a = rand(TAU), v = size * rand(0.4, 1.4); this.spawn(2, x, y, -4, Math.cos(a) * v, Math.sin(a) * v - 30, 0, size * 0.4, size * rand(1, 1.5), rand(0.7, 1.5), 0.05, 0.045, 0.05, 2, rand(-1, 1), 0, 0, delay + 0.08); }
    for (let i = this.n(5 + size / 4); i--;) { const a = rand(TAU), v = size * rand(3, 10) + 60; this.spawn(0, x, y, 3, Math.cos(a) * v, Math.sin(a) * v, 0, 1.6, 1.6, rand(0.25, 0.7), 1.5, rand(0.45, 0.9), 0.2, 3, 0, 90, 0.05, delay); }
  }
}
