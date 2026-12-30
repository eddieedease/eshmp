import * as THREE from 'three';
import { Kit } from './models.js';
import { rng, TAU } from '../core/util.js';

/** The Dry Sea: the ocean floor after the water was taken. Dunes, salt, wrecks, bones and the pipelines that did it. */
const LEN = 2300, BACK = (LEN / 2 + 250).toFixed(1);

/** Dune field shared by the vertex shader (height) and fragment shader (normals). Knife-edged ridges, long windward slopes. */
const DUNE = `
float dune(vec2 p){ float w=texture2D(nz,p*.00045).r; float a=(p.y+p.x*.42)*.0021+w*2.6; float s=fract(a); float h=s<.74?smoothstep(0.,.74,s):1.-smoothstep(.74,1.,s);
  float b=fract((p.y*.8-p.x*.5)*.0061+w*3.1+.3); float h2=b<.7?smoothstep(0.,.7,b):1.-smoothstep(.7,1.,b); float amp=smoothstep(.34,.66,texture2D(nz,p*.00021+.37).r); return (h*62.+h2*17.)*amp; }`;
const SHORE = `float shoreEdge(vec2 p){ return p.y+700.+uS-uShore+(texture2D(nz,vec2(p.x*.0016,.3)).r-.5)*420.+(texture2D(nz,(p+vec2(0.,uS))*.011).r-.5)*50.; }`;
const LIGHT = 'normalize(vec3(-.62,.42,.52))';

const P = { sand: 0xb98a55, rock: 0x9a5a34, rockD: 0x6f3d28, rockL: 0xc08a58, rust: 0x7a3520, rustD: 0x4a2418, steel: 0x5e6468, bone: 0xe4d8bd, boneD: 0xb8a684, cyan: 0x35e0ff, red: 0xff3218, dark: 0x2a2320, gold: 0xc08a35 };
const PROPS = {
  mesa(r) { const k = new Kit(); let z = 0, w = 74; for (let i = 0; i < 6; i++) { const h = 16 + r() * 26, w2 = w * (.8 + r() * .16); k.cylZ(w, w2, h, [P.rock, P.rockL, P.rockD][i % 3], { p: [(r() - .5) * 12, (r() - .5) * 12, z + h / 2], r: [0, 0, r() * 3], s: [1, .72 + r() * .2, 1] }, 9); z += h - 1; w = w2 * (i % 2 ? 1.06 : .9); } for (let i = 0; i < 5; i++) { const a = r() * TAU; k.add(new THREE.IcosahedronGeometry(12 + r() * 16, 0), P.rockD, { p: [Math.cos(a) * 84, Math.sin(a) * 66, 4] }); } return k.build(); },
  wreck() { // a freighter on its side, half swallowed
    const k = new Kit(); k.loft([[-190, 2, 16, 26], [-160, 22, 30, 22], [-90, 40, 38, 18], [70, 42, 40, 16], [150, 34, 34, 18], [172, 26, 26, 22]], P.rust, { r: [0, .38, 0] }, 14); k.box(70, 200, 6, P.rustD, { p: [22, -10, 48], r: [0, .38, 0] });
    for (let i = 0; i < 4; i++) k.box(50, 30, 8, i % 2 ? P.steel : P.rock, { p: [24, -100 + i * 44, 54], r: [0, .38, .03 * i] }); k.box(58, 44, 46, P.boneD, { p: [34, 108, 62], r: [0, .38, 0] }); k.box(62, 8, 10, P.dark, { p: [36, 84, 74], r: [0, .38, 0] }); k.cylZ(11, 9, 44, P.rustD, { p: [46, 124, 98], r: [0, .38, 0] }, 12); k.cylZ(9.4, 9.4, 8, 0xa02a1c, { p: [51, 124, 112], r: [0, .38, 0] }, 12);
    for (const y of [-60, 40]) { k.cylZ(3, 2, 100, P.steel, { p: [52, y, 88], r: [.1, .6, 0] }, 6); k.box(3, 54, 3, P.steel, { p: [74, y - 16, 126], r: [0, .3, .3] }); } for (let i = 0; i < 7; i++) k.box(4, 3, 70, P.rustD, { p: [-34, -110 + i * 38, 24], r: [0, .5, 0] }); return k.build(); },
  ribs() { // something that swam here once
    const k = new Kit(); for (let i = 0; i < 9; i++) { const y = -170 + i * 38, R = 44 + 34 * Math.sin((i + 1.4) / 10.5 * Math.PI); k.add(new THREE.TorusGeometry(R, 5.4 - Math.abs(i - 4) * .5, 6, 16, Math.PI * .86), i % 3 ? P.bone : P.boneD, { p: [0, y, 2], r: [Math.PI / 2, .22 * Math.sin(i * 2.3), 0], crease: 1 }); k.add(new THREE.IcosahedronGeometry(9, 0), P.bone, { p: [(i % 2) * 5, y, R + 2] }); }
    k.loft([[-268, 5, 5, 12], [-236, 20, 14, 18], [-206, 34, 24, 24], [-184, 22, 20, 26]], P.bone, {}, 12); k.sph(9, P.dark, { p: [20, -214, 38], mir: true }); return k.build(); },
  pump() { // the machines that drank it
    const k = new Kit(); for (const [x, y] of [[-26, -26], [26, -26], [26, 26], [-26, 26]]) k.cylZ(4, 3, 150, P.steel, { p: [x * .75, y * .75, 74], r: [-y * .006, x * .006, 0] }, 6); for (let i = 0; i < 4; i++) k.box(54 - i * 7, 54 - i * 7, 3, P.rustD, { p: [0, 0, 24 + i * 36] });
    k.cylZ(27, 27, 34, P.gold, { p: [0, 0, 162] }, 12); k.cylZ(28, 28, 5, P.cyan, { p: [0, 0, 162], glow: 1.7 }, 12); k.cylZ(20, 6, 18, P.dark, { p: [0, 0, 188] }, 12); k.sph(4, P.red, { p: [0, 0, 200], glow: 3 }); k.cylZ(11, 11, 150, P.dark, { p: [0, 0, 74] }, 10); for (let i = 0; i < 4; i++) k.cylZ(12.4, 12.4, 3, P.cyan, { p: [0, 0, 34 + i * 32], glow: 1.3 }, 10); k.cylY(9, 9, 120, P.gold, { p: [0, 66, 10] }, 10); return k.build(); },
  rocks(r) { const k = new Kit(); for (let i = 0; i < 7; i++) { const a = r() * TAU, d = r() * 60, s = 7 + r() * 17; k.add(new THREE.IcosahedronGeometry(s, 0), i % 2 ? P.rock : P.rockD, { p: [Math.cos(a) * d, Math.sin(a) * d, s * .3], r: [r(), r(), r()] }); } return k.build(); },
};
/** Per kind: how common it is in each act (salt flats, ship graveyard, storm, the reservoir), base count, scale range, keep the flight lane clear. */
const PLACE = { mesa: [[.55, .3, .8, .2], .22, .8, 1.7, 1], wreck: [[.25, 1, .45, .15], .13, .75, 1.35, 1], ribs: [[.6, .5, .5, .2], .09, .8, 1.5, 0], pump: [[.15, .3, .45, 1], .16, .7, 1.25, 1], rocks: [[1, .8, .9, .7], .35, .6, 1.5, 0] };

export function buildDesert(st, q) {
  const u = st.u, out = [], r = rng(77), add = (g, m, o) => { const me = new THREE.Mesh(g, m); me.frustumCulled = false; me.renderOrder = o; st.group.add(me); out.push(me); return me; };
  const seg = q.city > 150 ? [150, 130] : q.city > 90 ? [100, 90] : [70, 64], cell = (3000 / seg[1]).toFixed(4);
  // Sand. The grid slides in whole cells, so every vertex stays on the same bit of dune as it scrolls by.
  add(new THREE.PlaneGeometry(4600, 3000, ...seg), new THREE.ShaderMaterial({ uniforms: u,
    vertexShader: `uniform float uS,uShore; uniform sampler2D nz; varying vec2 vP; varying vec3 vW; ${DUNE}${SHORE} void main(){ vec2 p=position.xy+vec2(0.,300.-mod(uS,${cell})); vP=p; vec4 w=modelMatrix*vec4(p,dune(p+vec2(0.,uS))*smoothstep(40.,320.,shoreEdge(p))-12.,1.); vW=w.xyz; gl_Position=projectionMatrix*viewMatrix*w; }`,
    fragmentShader: `uniform float uS,uT,uShore,uSalt,uSeep,uDust,uOff; uniform vec3 uSky,uSun,uFog,uSandA,uSandB; uniform sampler2D nz,wv; varying vec2 vP; varying vec3 vW; ${DUNE}${SHORE}
      vec2 h2(vec2 p){ return fract(sin(vec2(dot(p,vec2(127.1,311.7)),dot(p,vec2(269.5,183.3))))*43758.5453); }
      float crack(vec2 p){ vec2 n=floor(p),f=fract(p); float a=8.,b=8.; for(int j=-1;j<=1;j++)for(int i=-1;i<=1;i++){ vec2 g=vec2(float(i),float(j)); vec2 o=g+h2(n+g)*.86-f; float d=dot(o,o); if(d<a){b=a;a=d;}else b=min(b,d); } return sqrt(b)-sqrt(a); }
      void main(){ float e=shoreEdge(vP); if(e<-90.) discard; /* runs on under the surf so no gap can show */ vec2 p=vP+vec2(0.,uS); float h=dune(p); vec2 g=vec2(dune(p+vec2(5.,0.))-h,dune(p+vec2(0.,5.))-h)/5.;
        vec2 rp=texture2D(wv,vec2(p.x*.006+p.y*.0022,p.y*.017)).xy-.5; float far=smoothstep(1700.,900.,length(cameraPosition-vW)-uOff); vec3 N=normalize(vec3(-g*1.25-rp*.26*far,1.));
        float n=texture2D(nz,p*.0019).r, fine=texture2D(nz,p*.05).r; float li=max(dot(N,${LIGHT}),0.); vec3 b=mix(uSandA,uSandB,smoothstep(.2,.75,n*.6+h*.008+.1)); b*=.86+.28*fine;
        float flatA=smoothstep(14.,2.,h)*uSalt*smoothstep(.36,.6,texture2D(nz,p*.0008+.6).r+.08); if(flatA>.01){ float c=crack(p/54.); float w=.05+fwidth(c)*.7; float line=smoothstep(w,w*.3,c); b=mix(b,uSandB*1.25+vec3(.05,.06,.07),flatA*.8); b*=1.-line*flatA*.62; b+=vec3(.02,.5,.75)*line*flatA*uSeep*(.65+.35*sin(uT*1.6+p.y*.01)); li=mix(li,.52,flatA*.6); }
        vec3 col=b*(uSky*.82+uSun*pow(li,1.25)); col+=uSun*b*.35*pow(max(0.,N.x*-.5+N.y*.3+.55),8.)*.6;
        float wet=smoothstep(260.,0.,e); col*=1.-wet*.62; col=mix(col,uSky*.5,wet*.25*fine);
        float sn=texture2D(nz,vec2(p.x*.0045-uT*.33,p.y*.0022+uT*.05)).r; col=mix(col,uFog*1.5,smoothstep(.55,.9,sn)*(.10+uDust*.5));
        float d=length(cameraPosition-vW)-uOff; col=mix(col,uFog,smoothstep(mix(1100.,820.,uDust),mix(2150.,1700.,uDust),d)*.96); gl_FragColor=vec4(col,1.); }` }), -30);
  // Pipelines: two mains running all the way to whatever is at the other end, water pulsing through the sight-glasses
  for (const [x, R, z, off] of [[-318, 27, 22, 0], [352, 19, 16, 60]]) { const g = new THREE.CylinderGeometry(R, R, 3000, 18, 60); g.translate(x, 300, z);
    add(g, new THREE.ShaderMaterial({ uniforms: u, vertexShader: 'varying vec3 vP,vN,vW; void main(){ vP=position; vN=normal; vec4 w=modelMatrix*vec4(position,1.); vW=w.xyz; gl_Position=projectionMatrix*viewMatrix*w; }',
      fragmentShader: `uniform float uS,uT,uShore,uOff,uDust; uniform vec3 uSky,uSun,uFog,uSandB; uniform sampler2D nz; varying vec3 vP,vN,vW; ${SHORE} void main(){ if(shoreEdge(vP.xy)<30.) discard; float y=vP.y+uS+${off}.; float n=texture2D(nz,vec2(y*.006,vN.x*.2+.4)).r; vec3 N=normalize(vN); float s=mod(y,150.); vec3 b=mix(vec3(.17,.10,.055),vec3(.30,.20,.10),n); float ring=step(s,15.); b=mix(b,vec3(.10,.075,.06),ring); float seam=step(abs(s-82.),1.6); b*=1.-seam*.6;
        float li=max(dot(N,${LIGHT}),0.); vec3 c=b*(uSky*.9+uSun*(li*.9+ring*.12)); c+=uSun*.10*pow(li,12.); float gl=step(32.,s)*step(s,70.)*step(.70,N.z); float pu=pow(.5+.5*sin(y*.012-uT*5.),3.); c=mix(c,vec3(.01,.07,.10)+vec3(.05,.75,1.05)*(.22+pu*1.1),gl); c=mix(c,uSandB*(uSky*.8+uSun*.35),smoothstep(.1,-.3,N.z)); float d=length(cameraPosition-vW)-uOff; c=mix(c,uFog,smoothstep(mix(1100.,820.,uDust),mix(2150.,1700.,uDust),d)*.96); gl_FragColor=vec4(c,1.); }` }), -21); }
  // Props and their long shadows
  for (const [name, [W, share, s0, s1, lane]] of Object.entries(PLACE)) {
    const src = PROPS[name](r), g = new THREE.InstancedBufferGeometry(); for (const a of ['position', 'normal', 'color', 'aGlow']) g.setAttribute(a, src.attributes[a]); if (src.index) g.setIndex(src.index);
    const n = Math.max(3, Math.round(q.city * share * .42)), A = new Float32Array(n * 4), B = new Float32Array(n * 4);
    for (let i = 0; i < n; i++) { const side = r() < .5 ? -1 : 1, x = lane ? side * (245 + r() ** 1.3 * 820) : (r() - .5) * 1500; A.set([x, ((i + r() * .8) / n) * LEN, r() * 90, r() * TAU], i * 4); B.set([s0 + r() * (s1 - s0), (r() - .5) * .16, (r() - .5) * .16, r() * 14], i * 4); }
    g.setAttribute('iA', new THREE.InstancedBufferAttribute(A, 4)); g.setAttribute('iB', new THREE.InstancedBufferAttribute(B, 4)); g.instanceCount = n; const un = { ...u, uW: { value: new THREE.Vector4(...W) } };
    const vs = (sh) => `attribute vec4 iA,iB; attribute vec3 color; attribute float aGlow; uniform float uS,uShore; uniform vec3 uCut2; uniform vec4 uW; uniform sampler2D nz; varying vec3 vC,vN,vL,vW; varying float vG; ${DUNE}${SHORE} float h1(float n){ return fract(sin(n*127.1)*43758.5453); }
      void main(){ float c=floor((uS-iA.y+${BACK})/${LEN}.); float ly=iA.y-uS+c*${LEN}.; float D=uS+ly+700.; float dn=D<uCut2.x?uW.x:D<uCut2.y?uW.y:D<uCut2.z?uW.z:uW.w; float on=step(h1(iA.z+c*3.7),dn)*step(150.,shoreEdge(vec2(iA.x,ly)));
        float a=iA.w+c*2.1, co=cos(a), si=sin(a); mat3 R=mat3(co,si,0.,-si,co,0.,0.,0.,1.); vec3 p=position*iB.x; p.z+=p.x*iB.y+p.y*iB.z-iB.w; p=R*p; vN=R*normal; vL=position; vC=color; vG=aGlow; vec2 b=vec2(iA.x,ly); float gz=dune(b+vec2(0.,uS))*.8-12.;
        ${sh ? 'float hh=max(p.z,0.); p.xy+=vec2(1.18,-.80)*hh; vec2 q=b+p.xy; p.z=dune(q+vec2(0.,uS))-12.+3.-gz;' : ''} p*=on; vec4 w=modelMatrix*vec4(p+vec3(b,gz-(1.-on)*900.),1.); vW=w.xyz; gl_Position=projectionMatrix*viewMatrix*w; }`;
    add(g, new THREE.ShaderMaterial({ uniforms: un, transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.CustomBlending, blendEquation: THREE.MinEquation, blendSrc: THREE.OneFactor, blendDst: THREE.OneFactor, vertexShader: vs(true),
      fragmentShader: `uniform vec3 uSky,uSun,uFog,uSandA,uSandB; uniform float uOff,uDust; varying vec3 vW; void main(){ float d=length(cameraPosition-vW)-uOff; vec3 c=mix(uSandA,uSandB,.4)*(uSky*.82+uSun*.30)*.62; c=mix(c,uFog,smoothstep(1100.,2050.,d)); gl_FragColor=vec4(c*(1.+uDust*.7+smoothstep(1500.,2000.,d)*6.),1.); }` }), -29);
    add(g, new THREE.ShaderMaterial({ uniforms: un, side: THREE.DoubleSide, vertexShader: vs(false),
      fragmentShader: `uniform vec3 uSky,uSun,uFog,uSandB; uniform float uOff,uDust,uT; uniform sampler2D nz; varying vec3 vC,vN,vL,vW; varying float vG; void main(){ vec3 N=normalize(vN); if(!gl_FrontFacing) N=-N; float n=texture2D(nz,vL.xy*.013+vL.z*.021).r, n2=texture2D(nz,vec2(vL.z*.035,vL.x*.004)).r; vec3 b=vC*(.42+n*.55+n2*.3); float li=max(dot(N,${LIGHT}),0.); b=mix(b,uSandB,smoothstep(.55,.95,N.z)*smoothstep(.45,.7,n)*.75*(1.-min(1.,vG)));
        vec3 c=b*(uSky*(.55+.35*N.z)+uSun*li*.95); c+=vC*vG*(.8+.4*sin(uT*3.+vL.z*.05)); c=mix(c,uSandB*(uSky*.8+uSun*.45),smoothstep(26.,2.,vL.z)*.6*(1.-min(1.,vG))); float d=length(cameraPosition-vW)-uOff; c=mix(c,uFog,smoothstep(mix(1100.,820.,uDust),mix(2150.,1700.,uDust),d)*.96); gl_FragColor=vec4(c,1.); }` }), -20);
  }
  // Blowing sand between the ground and the fight: a haze sheet plus fast streaks
  const hz = new THREE.Mesh(new THREE.PlaneGeometry(2600, 1700), new THREE.ShaderMaterial({ uniforms: u, transparent: true, depthWrite: false, depthTest: false, vertexShader: 'varying vec2 vP; void main(){ vP=position.xy; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); }',
    fragmentShader: 'varying vec2 vP; uniform sampler2D nz; uniform float uT,uDust; uniform vec3 uFog,uSun; void main(){ float a=texture2D(nz,vP*vec2(.0011,.0024)+vec2(-uT*.42,uT*.10)).r, b=texture2D(nz,vP*vec2(.0031,.0071)+vec2(-uT*.95,uT*.21)).r; float k=smoothstep(.40,.85,a*.62+b*.45); gl_FragColor=vec4(uFog*1.25+uSun*.05,k*uDust*.52); }' })); hz.position.z = -170; hz.frustumCulled = false; hz.renderOrder = -4; st.rc.scene.add(hz); out.push(hz);
  { const g = new THREE.InstancedBufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(new Float32Array([0, -.5, 0, 1, -.5, 0, 1, .5, 0, 0, .5, 0]), 3)); g.setIndex([0, 1, 2, 0, 2, 3]); const n = q.rain, A = new Float32Array(n * 4); for (let i = 0; i < n; i++) A.set([r() * 1800, (r() - .5) * 1200, -140 + r() * 110, .5 + r()], i * 4); g.setAttribute('iA', new THREE.InstancedBufferAttribute(A, 4)); g.instanceCount = n;
    const me = new THREE.Mesh(g, new THREE.ShaderMaterial({ uniforms: u, transparent: true, depthWrite: false, depthTest: false, vertexShader: 'attribute vec4 iA; uniform float uT; varying vec2 vU; void main(){ vU=position.xy; float x=mod(iA.x+uT*1250.*iA.w,1800.)-900.; gl_Position=projectionMatrix*viewMatrix*vec4(x+position.x*78.*iA.w,iA.y+position.y*1.7-x*.12-position.x*9.*iA.w,iA.z,1.); }', fragmentShader: 'varying vec2 vU; uniform float uDust; uniform vec3 uSun,uFog; void main(){ gl_FragColor=vec4(uFog*1.6+uSun*.16,vU.x*(1.-vU.x)*2.2*uDust); }' })); me.frustumCulled = false; me.renderOrder = -3; st.rc.scene.add(me); out.push(me); }
  return out;
}
