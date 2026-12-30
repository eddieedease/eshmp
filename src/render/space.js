import * as THREE from 'three';
import { Kit, TILT } from './models.js';
import { rng, TAU } from '../core/util.js';

/** The High Dark: orbit. A planet below, frozen sea water and dead satellites drifting past, and one pipe still going up. */
const LEN = 2600;
const P = { ice: 0xbfe6f2, iceD: 0x6fb2cc, steel: 0x6d7882, dark: 0x23282e, gold: 0xc08a35, blue: 0x16356b, amber: 0xffa632, red: 0xff3218 };
const PROPS = {
  ice(r) { const k = new Kit(); for (let i = 0; i < 5; i++) { const s = 16 + r() * 26; k.add(new THREE.IcosahedronGeometry(s, 0), i % 2 ? P.ice : P.iceD, { p: [(r() - .5) * 48, (r() - .5) * 60, (r() - .5) * 40], r: [r() * 3, r() * 3, r() * 3], s: [.7 + r() * .5, 1 + r() * .7, .7 + r() * .5] }); } return k.build(); },
  sat() { const k = new Kit(); k.cylY(9, 9, 40, P.steel, {}, 8); k.cylY(5, 14, 14, P.gold, { p: [0, 26, 0] }, 12); for (const q of [-1, 1]) { k.box(34, 2, 2, P.steel, { p: [q * 24, 0, 0] }); k.box(52, 26, 1.6, P.blue, { p: [q * 62, 0, 0] }); for (let i = 0; i < 4; i++) k.box(1, 26, 2.4, P.steel, { p: [q * (42 + i * 14), 0, 0] }); } k.sph(2.6, P.red, { p: [0, -22, 4], glow: 3 }); return k.build(); },
  truss(r) { const k = new Kit(); for (const x of [-13, 13]) for (const z of [-13, 13]) k.box(3, 190, 3, P.steel, { p: [x, 0, z] }); for (let i = 0; i < 9; i++) { k.box(29, 2.4, 2.4, P.steel, { p: [0, -84 + i * 21, 13], r: [0, 0, i % 2 ? .6 : -.6] }); k.box(2.4, 2.4, 29, P.dark, { p: [13, -84 + i * 21, 0], r: [i % 2 ? .6 : -.6, 0, 0] }); } for (let i = 0; i < 4; i++) k.box(26 + r() * 20, 24, 18, i % 2 ? P.dark : P.steel, { p: [(r() - .5) * 20, -70 + i * 44, 4] }); k.sph(2.4, P.amber, { p: [0, 98, 0], glow: 3 }); return k.build(); },
};
/** Per kind: density in each act (climb, ice field, the Ark, sunrise), base count, scale range. */
const PLACE = { ice: [[.15, .7, .25, .25], .85, .5, 2.1], sat: [[.7, .4, .12, .15], .22, .8, 1.5], truss: [[.6, .25, .1, .2], .15, .8, 1.6] };
export const SUN = 'normalize(vec3(-.55,.55,.62))';

export function buildSpace(st, q) {
  const u = st.u, out = [], r = rng(314), scene = st.rc.scene;
  const keep = (m, o, parent = scene) => { m.frustumCulled = false; m.renderOrder = o; parent.add(m); out.push(m); return m; };
  const full = 'varying vec2 vP; uniform float uAsp; void main(){ vP=position.xy*vec2(uAsp,1.); gl_Position=vec4(position.xy,.99999,1.); }';
  // Sky, stars, sun and the planet in one full-screen pass
  keep(new THREE.Mesh(new THREE.PlaneGeometry(2, 2), new THREE.ShaderMaterial({ uniforms: u, depthWrite: false, depthTest: false, vertexShader: full,
    fragmentShader: `varying vec2 vP; uniform float uT,uF,uAir,uWet,uPx; uniform vec4 uPl; uniform vec3 uSd,uNeb,uGla; uniform sampler2D nz;
      float h2(vec2 p){ p=fract(p*vec2(123.34,456.21)); p+=dot(p,p+45.32); return fract(p.x*p.y); }
      float stars(vec2 p,float s,float th){ p*=s; vec2 i=floor(p),f=fract(p)-.5; float h=h2(i); vec2 o=(vec2(h2(i+3.1),h2(i+7.7))-.5)*.7; float d=length(f-o); return step(th,h)*smoothstep(.13,.0,d)*(.4+.6*h2(i+1.3))*(.75+.25*sin(uT*3.+h*90.)); }
      float tri(vec3 n,float s){ vec3 w=abs(n); w*=w; w/=w.x+w.y+w.z; return texture2D(nz,n.yz*s).r*w.x+texture2D(nz,n.xz*s+.31).r*w.y+texture2D(nz,n.xy*s+.67).r*w.z; }
      void main(){ vec2 p=vP; p.x+=uPx*.00006; vec2 sp=p+vec2(0.,uF*.00006);
        float nb=texture2D(nz,sp*.21+.2).r*.6+texture2D(nz,sp*.57-.1).r*.4; vec3 c=vec3(.004,.006,.014)+uNeb*pow(smoothstep(.34,.86,nb),1.6)*1.5;
        float st=stars(sp+vec2(0.,uF*.00002),17.,.72)*.5+stars(sp+vec2(4.,uF*.00006),9.,.8)*1.; c+=vec3(.75,.85,1.)*st;
        vec2 g=p-uGla.xy; float gd=length(g); c+=uGla.z*(vec3(2.6,2.1,1.5)*exp(-gd*gd*900.)+vec3(1.1,.62,.30)*exp(-gd*5.)*.8+vec3(.5,.25,.16)*exp(-abs(g.y)*46.)*exp(-abs(g.x)*1.6)*.7);
        vec2 q=p-uPl.xy; float d=length(q),R=uPl.z; vec3 sd=normalize(uSd); vec3 rimN=vec3(q/d,0.); float day=smoothstep(-.35,.7,dot(rimN,sd)+.25*sd.z); vec3 at=mix(vec3(.10,.22,.7),vec3(.30,.62,1.2),day);
        if(d<R){ vec3 n=vec3(q/R,sqrt(1.-d*d/(R*R))); float a=uT*.010+uF*.000045,cs=cos(a),sn=sin(a); vec3 m=vec3(n.x,n.y*cs-n.z*sn,n.y*sn+n.z*cs);
          float h=tri(m,.42)*.62+tri(m,1.4)*.26+tri(m,4.3)*.12; float land=smoothstep(.49+uWet*.13,.53+uWet*.13,h); float li=max(dot(n,sd),0.);
          vec3 sea=mix(vec3(.010,.055,.13),vec3(.02,.24,.30),smoothstep(.36,.52,h)); vec3 dry=mix(vec3(.30,.19,.10),vec3(.17,.19,.09),tri(m,2.2)); vec3 s=mix(sea,dry*(.6+h*.8),land);
          float cl=tri(m+vec3(0.,uT*.0012,0.),.8)*.6+tri(m*1.02,2.9)*.4; cl=smoothstep(.50-uWet*.07,.72,cl); vec3 hv=normalize(sd+vec3(0.,0.,1.)); s*=li*1.5+.012; s+=(1.-land)*(1.-cl)*vec3(.9,.7,.45)*pow(max(dot(n,hv),0.),60.)*.8;
          float nt=smoothstep(.10,-.12,dot(n,sd)); float cty=smoothstep(.62,.80,tri(m,6.5))*land; s+=vec3(1.5,.75,.25)*cty*nt*.7; s=mix(s,vec3(.95,.97,1.)*(li*1.25+.016),cl*.86);
          float fr=1.-n.z; s=mix(s,at*(day*.9+.05),smoothstep(.35,1.,fr)*.72); c=s; }
        else c+=at*(exp(-(d-R)*26.)*.85+exp(-(d-R)*7.)*.16)*(day+.10);
        c=mix(c,mix(vec3(.62,.78,.95),vec3(.16,.36,.72),smoothstep(-1.,1.,p.y)),uAir); gl_FragColor=vec4(c,1.); }` })), -60);
  // Debris: tumbling, true parallax by depth
  const uD = {};
  for (const [name, [W, share, s0, s1]] of Object.entries(PLACE)) {
    const src = PROPS[name](r), g = new THREE.InstancedBufferGeometry(); for (const a of ['position', 'normal', 'color', 'aGlow']) g.setAttribute(a, src.attributes[a]); if (src.index) g.setIndex(src.index);
    const n = Math.max(4, Math.round(q.city * share * .6)), A = new Float32Array(n * 4), B = new Float32Array(n * 4);
    for (let i = 0; i < n; i++) { A.set([(r() - .5) * 3000, ((i + r()) / n) * LEN, -640 - r() ** .8 * 900, r() * 99], i * 4); B.set([s0 + r() ** 2 * (s1 - s0), (i + .5) / n, (r() - .5) * .5, (r() - .5) * .5], i * 4); }
    for (let i = n - 1; i > 0; i--) { const j = (r() * (i + 1)) | 0, a = B[i * 4 + 1]; B[i * 4 + 1] = B[j * 4 + 1]; B[j * 4 + 1] = a; } // density threshold, shuffled
    g.setAttribute('iA', new THREE.InstancedBufferAttribute(A, 4)); g.setAttribute('iB', new THREE.InstancedBufferAttribute(B, 4)); g.instanceCount = n; uD[name] = { value: W[0] };
    keep(new THREE.Mesh(g, new THREE.ShaderMaterial({ uniforms: { ...u, uW: uD[name] },
      vertexShader: `attribute vec4 iA,iB; attribute vec3 color; attribute float aGlow; uniform float uF,uT,uPx,uW; varying vec3 vC,vN,vL; varying float vG,vZ; mat3 rx(float a){ float c=cos(a),s=sin(a); return mat3(1.,0.,0.,0.,c,s,0.,-s,c); } mat3 rz(float a){ float c=cos(a),s=sin(a); return mat3(c,s,0.,-s,c,0.,0.,0.,1.); }
        void main(){ float on=smoothstep(iB.y-.06,iB.y,uW); mat3 R=rz(iA.w+uT*iB.z)*rx(iA.w*1.7+uT*iB.w); vec3 p=R*(position*iB.x*on); vN=R*normal; vL=position; vC=color; vG=aGlow; vZ=iA.z; float y=mod(iA.y-uF,${LEN}.)-${LEN / 2}.;
        gl_Position=projectionMatrix*viewMatrix*vec4(p+vec3(iA.x-uPx*.08,y,iA.z),1.); }`,
      fragmentShader: `varying vec3 vC,vN,vL; varying float vG,vZ; uniform sampler2D nz; uniform vec3 uNeb; uniform float uAir; void main(){ vec3 N=normalize(vN); float n=texture2D(nz,vL.xy*.02+vL.z*.013).r; float li=max(dot(N,${SUN}),0.); float rim=pow(1.-abs(N.z),3.); vec3 c=vC*(.35+n*.9)*(li*.62+.03)+vec3(.05,.16,.34)*rim*.5*vC+uNeb*.12; c+=vC*vG; c=mix(c,vec3(.008,.014,.032)+uNeb*.12,smoothstep(-450.,-1500.,vZ)*.78); gl_FragColor=vec4(c,1.); }` })), -40);
  }
  st.setDebris = (a) => { const i = Math.max(0, Math.min(2.999, a - 8)), j = Math.floor(i), k = i - j; for (const n in PLACE) uD[n].value = PLACE[n][0][j] + (PLACE[n][0][j + 1] - PLACE[n][0][j]) * k; };
  // The stolen sea on its way up: one last pipe, running alongside until it reaches the ship that is drinking it
  { const g = new THREE.CylinderGeometry(25, 25, 3000, 18, 1); g.translate(-318, 300, 0); const m = new THREE.Mesh(g, new THREE.ShaderMaterial({ uniforms: u, vertexShader: 'varying vec3 vP,vN; uniform float uPx; void main(){ vP=position; vN=normal; vec3 q=position; q.x-=uPx*.1; gl_Position=projectionMatrix*modelViewMatrix*vec4(q,1.); }',
      fragmentShader: `uniform float uF,uT,uTeth; uniform sampler2D nz; varying vec3 vP,vN; void main(){ float y=vP.y+uF; if(y>uTeth+texture2D(nz,vec2(vP.x*.02,.2)).r*60.) discard; vec3 N=normalize(vN); float s=mod(y,150.),n=texture2D(nz,vec2(y*.006,vN.x*.2+.4)).r; vec3 b=mix(vec3(.10,.11,.13),vec3(.24,.25,.28),n); b=mix(b,vec3(.34,.22,.09),step(s,15.)); b*=1.-step(abs(s-82.),1.6)*.6; float li=max(dot(N,${SUN}),0.); vec3 c=b*(li*1.9+.07)+vec3(.05,.12,.25)*pow(1.-abs(N.z),2.)*.5; float gl=step(32.,s)*step(s,70.)*step(.62,N.z),pu=pow(.5+.5*sin(y*.012-uT*5.),3.); c=mix(c,vec3(.01,.07,.10)+vec3(.05,.75,1.05)*(.22+pu*1.1),gl); gl_FragColor=vec4(c,1.); }` })); m.position.z = -430; m.rotation.x = TILT; keep(m, -39); }
  // Ice dust streaming by, longer with speed
  { const g = new THREE.InstancedBufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(new Float32Array([-.5, 0, 0, .5, 0, 0, .5, 1, 0, -.5, 1, 0]), 3)); g.setIndex([0, 1, 2, 0, 2, 3]); const n = q.rain, A = new Float32Array(n * 4); for (let i = 0; i < n; i++) A.set([(r() - .5) * 1900, r() * 1500, -560 + r() * 500, .5 + r()], i * 4); g.setAttribute('iA', new THREE.InstancedBufferAttribute(A, 4)); g.instanceCount = n;
    keep(new THREE.Mesh(g, new THREE.ShaderMaterial({ uniforms: u, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, vertexShader: 'attribute vec4 iA; uniform float uF,uVel,uPx; varying float vY,vA; void main(){ vY=position.y; vA=iA.w; float y=mod(iA.y-uF*1.5,1500.)-750.; gl_Position=projectionMatrix*viewMatrix*vec4(iA.x+position.x*(1.2+iA.w)-uPx*.1,y+position.y*(2.5+uVel*.05*iA.w),iA.z,1.); }', fragmentShader: 'varying float vY,vA; void main(){ gl_FragColor=vec4(vec3(.55,.75,1.)*vA,.42*(.3+vY)); }' })), -3); }
  return out;
}

/** Clouds rushing at the camera while the ship climbs out of the atmosphere. Sits behind the ships, in front of the world. */
export function buildPunch(st) {
  const m = new THREE.Mesh(new THREE.PlaneGeometry(3200, 2000), new THREE.ShaderMaterial({ uniforms: st.u, transparent: true, depthWrite: false, vertexShader: 'varying vec2 vP; void main(){ vP=position.xy*.0015; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); }',
    fragmentShader: `varying vec2 vP; uniform sampler2D nz; uniform float uPunch,uT; void main(){ float a=0.,l=0.; for(int i=0;i<4;i++){ float s=fract(uT*.55+float(i)*.25); vec2 p=vP*mix(1.5,.22,s)+float(i)*vec2(.37,.61); float n=texture2D(nz,p).r*.62+texture2D(nz,p*2.7).r*.38; float k=smoothstep(.72-uPunch*.62,.98-uPunch*.5,n)*sin(s*3.1416); l+=k*n; a=a+k*(1.-a); } a=max(a,smoothstep(.72,1.,uPunch)); a*=smoothstep(0.,.12,uPunch); gl_FragColor=vec4(mix(vec3(.36,.46,.62),vec3(.92,.95,1.),clamp(l*.55+.25,0.,1.)),a); }` }));
  m.position.z = -150; m.frustumCulled = false; m.renderOrder = -2; m.visible = false; st.rc.scene.add(m); return m;
}
