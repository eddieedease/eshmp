import * as THREE from 'three';

const STRIDE = 12;

const VERT = `
attribute vec4 iA; attribute vec4 iB; attribute vec4 iC;
varying vec2 vUv; varying vec2 vSz; varying float vT; varying float vP; varying vec4 vC;
void main(){
  vUv=position.xy*2.; vSz=iB.xy; vT=iB.z; vP=iB.w; vC=iC;
  vec2 p=position.xy*iB.xy; float c=cos(iA.w), s=sin(iA.w);
  gl_Position=projectionMatrix*viewMatrix*vec4(iA.x+p.x*c-p.y*s, iA.y+p.x*s+p.y*c, iA.z, 1.);
}`;

/** One draw call for thousands of quads. All output is premultiplied so glow and solid mix freely. */
export class SpriteBatch {
  constructor(cap, frag, { order = 0, uniforms = {}, depthTest = false } = {}) {
    this.cap = cap; this.n = 0;
    this.data = new Float32Array(cap * STRIDE);
    this.buf = new THREE.InstancedInterleavedBuffer(this.data, STRIDE, 1);
    this.buf.setUsage(THREE.DynamicDrawUsage);
    const g = this.geo = new THREE.InstancedBufferGeometry();
    g.setAttribute('position', new THREE.BufferAttribute(new Float32Array([-0.5, -0.5, 0, 0.5, -0.5, 0, 0.5, 0.5, 0, -0.5, 0.5, 0]), 3));
    g.setIndex([0, 1, 2, 0, 2, 3]);
    g.setAttribute('iA', new THREE.InterleavedBufferAttribute(this.buf, 4, 0));
    g.setAttribute('iB', new THREE.InterleavedBufferAttribute(this.buf, 4, 4));
    g.setAttribute('iC', new THREE.InterleavedBufferAttribute(this.buf, 4, 8));
    g.instanceCount = 0;
    this.uniforms = { uT: { value: 0 }, ...uniforms };
    this.mat = new THREE.ShaderMaterial({
      vertexShader: VERT,
      fragmentShader: `varying vec2 vUv; varying vec2 vSz; varying float vT; varying float vP; varying vec4 vC; uniform float uT;\n${frag}`,
      uniforms: this.uniforms, transparent: true, depthTest, depthWrite: false,
      blending: THREE.CustomBlending, blendEquation: THREE.AddEquation, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor,
    });
    this.mesh = new THREE.Mesh(g, this.mat);
    this.mesh.frustumCulled = false; this.mesh.renderOrder = order;
  }
  begin() { this.n = 0; }
  push(x, y, z, rot, w, h, type, p, r, g, b, a = 1) {
    if (this.n >= this.cap) return;
    const d = this.data, i = this.n++ * STRIDE;
    d[i] = x; d[i + 1] = y; d[i + 2] = z; d[i + 3] = rot; d[i + 4] = w; d[i + 5] = h; d[i + 6] = type; d[i + 7] = p;
    d[i + 8] = r; d[i + 9] = g; d[i + 10] = b; d[i + 11] = a;
  }
  end(t) {
    this.uniforms.uT.value = t;
    this.geo.instanceCount = this.n; this.mesh.visible = this.n > 0;
    if (this.n) { this.buf.clearUpdateRanges(); this.buf.addUpdateRange(0, this.n * STRIDE); this.buf.needsUpdate = true; }
  }
}

/** FX sprite types. */
export const FX = { GLOW: 0, BOLT: 1, RETICLE: 2, LOCKRING: 3, SHARD: 4, CAPSULE: 5, BEAM: 6, FLAME: 7, CORE: 8, RING: 9, TELL: 10, SHIELD: 11, SHADOW: 12 };

export const FX_FRAG = `
float seg(float a,float n){ return abs(fract(a/6.28318*n)-.5)*2.; }
void main(){
  vec2 u=vUv; float d=length(u); vec3 c=vC.rgb; float a=vC.a; vec4 o=vec4(0.);
  int t=int(vT+.5);
  if(t==0){ float g=max(0.,1.-d); o=vec4(c*g*g*a,0.); }
  else if(t==1){ // energy bolt: hot core, coloured sheath, pointed tail
    vec2 p=u; float taper=mix(.35,1.,smoothstep(-1.,.75,p.x)); float e=abs(p.y)/taper;
    float cap=smoothstep(1.,.72,p.x)*smoothstep(-1.,-.2,p.x);
    float core=smoothstep(.42,.12,e), sh=smoothstep(1.,.1,e);
    o=vec4((c*sh*sh*1.35+mix(c,vec3(1.,.95,.8),.62)*core*1.1)*cap*a, core*cap*a*.7); }
  else if(t==2){ // lock reticle: four closing brackets
    vec2 q=abs(u); float m=max(q.x,q.y); float px=2.2/vSz.x*1.4;
    float fr=smoothstep(.86-px*2.,.86-px,m)*smoothstep(.86+px*1.4,.86,m)*step(.42,min(q.x,q.y));
    float di=smoothstep(px*2.4,px,abs(q.x+q.y-.2))*.7;
    float k=clamp(fr+di,0.,1.); o=vec4(c*k*1.6*a,k*a*.5); }
  else if(t==3){ // lock-on field
    float R=vSz.x*.5; float dp=(d-.93)*R; float ang=atan(u.y,u.x);
    float line=smoothstep(1.6,.3,abs(dp)); float out2=smoothstep(1.2,.2,abs(dp-5.))*step(.62,seg(ang+uT*.7,24.));
    float inn=smoothstep(1.4,.3,abs(dp+7.))*step(.35,seg(ang-uT*1.3,6.));
    float fill=smoothstep(.93,.45,d)*0.+smoothstep(.55,.93,d)*step(d,.93)*.13;
    float sweep=pow(max(0.,1.-fract((ang-uT*5.)/6.28318)),5.)*step(d,.93)*.13;
    o=vec4(c*(line*1.5+out2+inn*1.1+fill+sweep)*a,(line+inn)*.25*a); }
  else if(t==4){ // gold shard: faceted diamond with glint
    float k=abs(u.x)*1.5+abs(u.y); float b=smoothstep(.8,.72,k); float f=u.x*u.y>0.?1.25:.62; if(abs(u.x)*1.5+abs(u.y)<.34) f=1.7;
    float gl=pow(max(0.,sin(vP+uT*7.)),14.); float g=max(0.,1.-d);
    o=vec4(c*f*b*a+vec3(1.,.95,.8)*gl*b+c*g*g*.35*a,b*a); }
  else if(t==5){ // power capsule
    vec2 q=abs(u); float hx=max(q.x*.866+q.y*.5,q.y); float b=smoothstep(.72,.68,hx); float rim=b*smoothstep(.5,.56,hx);
    float pul=.6+.4*sin(uT*9.+vP); float gly=step(max(abs(u.x),abs(u.y)),.34)*step(min(abs(u.x),abs(u.y)),.11);
    float g=max(0.,1.-d); vec3 col=vec3(.01,.05,.03)*b+c*rim*1.7+vec3(1.)*gly*1.3+c*b*(.35*pul)*(1.-gly);
    o=vec4(col+c*g*g*pul*.9,b); }
  else if(t==6){ // beam (vP = warm-up 0..1)
    float w=abs(u.y); float n=.85+.15*sin(u.x*vSz.x*.08-uT*60.); float core=smoothstep(.42*n,.16,w), sh=smoothstep(1.,.2,w);
    o=vec4((c*sh*1.15+vec3(1.)*core*.9)*a,core*a); }
  else if(t==7){ // engine flame pointing to +x
    float x=(u.x+1.)*.5; float w=abs(u.y)/(mix(.75,.08,x)+1e-3); float fl=.8+.2*sin(uT*70.+vP*9.+x*20.);
    float s=smoothstep(1.,.0,w)*(1.-x)*fl*smoothstep(0.,.07,x); float dm=.7+.5*pow(.5+.5*sin(x*34.-uT*40.),3.);
    o=vec4((c*s*2.2*dm+vec3(1.)*s*s*1.6)*a,s*.3*a); }
  else if(t==8){ // hitbox marker
    float dot_=smoothstep(.36,.28,d); float rim=smoothstep(.62,.52,d)*smoothstep(.34,.42,d);
    o=vec4(vec3(1.)*dot_*1.1+c*rim*1.8*a, max(dot_,rim*.9)*a); }
  else if(t==9){ float w=max(.02,.25*(1.-vP)); float k=smoothstep(w,0.,abs(d-.85))*step(d,1.); o=vec4(c*k*a,0.); }
  else if(t==10){ // laser tell line
    float k=smoothstep(1.,.0,abs(u.y))*(.6+.4*step(.5,fract(u.x*vSz.x*.03-uT*3.))); o=vec4(c*k*a,0.); }
  else if(t==11){ // hex shield
    float e=smoothstep(.55,.95,d)*step(d,.97); vec2 h=u*5.; float hx=abs(sin(h.x*2.)*sin(h.x+h.y*1.7)*sin(h.x-h.y*1.7));
    o=vec4(c*(e*1.2+smoothstep(.06,.0,hx)*.35*step(d,.95))*a,0.); }
  else if(t==12){ float g=smoothstep(1.,.1,d); o=vec4(0.,0.,0.,g*a); }
  gl_FragColor=o;
}`;

/**
 * Enemy bullets, Cave rules: white heart, saturated band, dark rim. The rim
 * keeps every bullet readable over explosions and over each other.
 */
export const BL = { ORB: 0, NEEDLE: 1, BIG: 2, DART: 3, RING: 4 };
export const BULLET_FRAG = `
float cap(vec2 p,float hl,float r){ p.x-=clamp(p.x,-hl,hl); return length(p)/r; }
void main(){
  int t=int(vT+.5); vec3 c=vC.rgb; float d; vec2 p=vUv*vSz*.5; float r=vSz.y*.5*.74; float pul=.5+.5*sin(uT*16.+vP);
  if(t==1){ d=cap(p,vSz.x*.5-vSz.y*.5,r*mix(.6,1.,smoothstep(-1.,.6,vUv.x))); }
  else if(t==3){ vec2 q=vUv; q.x=q.x*.9; d=(abs(q.y)*1.7+abs(q.x+.15)*.85)/.72; }
  else d=length(vUv)/.74;
  float in_=smoothstep(1.,.9,d); vec3 col;
  if(t==2){ float band=.5+.5*sin(d*15.-uT*12.); col=mix(vec3(1.),c*1.25,smoothstep(.22,.5,d)); col=mix(col,c*mix(.45,1.15,band),smoothstep(.45,.6,d)); }
  else if(t==4){ col=mix(c*.18,c*1.2,smoothstep(.3,.5,d)); col=mix(col,vec3(1.),smoothstep(.2,.0,abs(d-.6))); }
  else col=mix(vec3(1.,1.,1.),c*1.15,smoothstep(.3+.08*pul,.62,d));
  col=mix(col,c*.10,smoothstep(.8,.92,d));
  float gl=max(0.,1.-length(vUv)); gl=t==1||t==3?max(0.,1.-d*.6)*.4:gl;
  gl_FragColor=vec4((col*in_+c*gl*.35*(1.-in_))*vC.a,in_*vC.a);
}`;

/** Bitmap text for in-world popups, so score numbers cost no DOM work. */
const CH = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789+-.,!%/:*× ';
export class TextBatch extends SpriteBatch {
  constructor(order) {
    const cv = document.createElement('canvas'); cv.width = 1024; cv.height = 512;
    const x = cv.getContext('2d');
    x.font = "900 96px 'Saira Extra Condensed', 'Arial Narrow', sans-serif"; x.textAlign = 'center'; x.textBaseline = 'middle';
    const adv = {};
    [...CH].forEach((c, i) => {
      const cx = (i % 12) * 85 + 42, cy = ((i / 12) | 0) * 125 + 64;
      x.lineWidth = 16; x.lineJoin = 'round'; x.strokeStyle = '#f00'; x.strokeText(c, cx, cy);
      x.fillStyle = '#ff0'; x.fillText(c, cx, cy);
      adv[c] = x.measureText(c).width / 100;
    });
    const tex = new THREE.CanvasTexture(cv); tex.anisotropy = 4;
    super(500, `uniform sampler2D map; void main(){ float i=floor(vT+.5); vec2 c=vec2(mod(i,12.),floor(i/12.));
      vec2 px=vec2(c.x*85.+42.,c.y*125.+64.)+vec2(vUv.x,-vUv.y)*vec2(42.,60.); vec4 s=texture2D(map,vec2(px.x/1024.,1.-px.y/512.));
      gl_FragColor=vec4(vC.rgb*s.g*vC.a,s.r*vC.a); }`, { order, uniforms: { map: { value: tex } } });
    this.adv = adv; this.live = [];
  }
  /** Draw a centred string this frame. */
  str(s, x, y, size, r, g, b, a) {
    let w = 0; for (const c of s) w += (this.adv[c] || 0.3) * size;
    let px = x - w / 2;
    for (const c of s) { const k = (this.adv[c] || 0.3) * size; if (c !== ' ') this.push(px + k / 2, y, 4, 0, size * 0.84, size * 1.2, CH.indexOf(c), 0, r, g, b, a); px += k; }
  }
  pop(s, x, y, size, col, life = 0.8, vy = 40) { if (this.live.length > 60) this.live.shift(); this.live.push({ s, x, y, size, col, t: 0, life, vy }); }
  update(dt) {
    for (let i = this.live.length - 1; i >= 0; i--) {
      const p = this.live[i]; p.t += dt;
      if (p.t > p.life) { this.live.splice(i, 1); continue; }
      const k = p.t / p.life, e = 1 + 0.7 * Math.exp(-p.t * 18);
      this.str(p.s, p.x, p.y + p.vy * (1 - Math.exp(-p.t * 4)) * 0.5, p.size * e, ...p.col, k > 0.6 ? (1 - k) / 0.4 : 1);
    }
  }
}
