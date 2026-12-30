import * as THREE from 'three';
import { rng, damp, smooth } from '../core/util.js';
import { noiseTex, waveTex } from './noise.js';
import { TILT } from './models.js';
import { buildDesert } from './desert.js';
import { buildSpace, buildPunch } from './space.js';
import { ARK } from './ark.js';

const LEN = 2300, DEPTH = -430;

/** Acts: 0-3 are the Drowned Capital, 4-7 the Dry Sea, 8-11 orbit (pl: planet x, y, radius on screen; sd: sunlight; neb: nebula; gla: sun x, y, strength). Everything visual lerps between neighbours. */
const ACTS = [
  { deep: [.004, .045, .055], shal: [.02, .16, .16], sky: [.42, .40, .36], sun: [2.6, 1.5, .75], fog: [.17, .22, .21], win: [1.5, .75, .28], dens: .16, storm: 0, glow: .1 },   // open sea, dawn
  { deep: [.004, .038, .048], shal: [.02, .14, .13], sky: [.50, .37, .24], sun: [3.0, 1.45, .55], fog: [.22, .19, .15], win: [1.7, .8, .26], dens: .95, storm: 0, glow: 1 },  // drowned downtown
  { deep: [.004, .024, .036], shal: [.015, .08, .10], sky: [.24, .25, .30], sun: [1.6, .8, .5], fog: [.10, .12, .15], win: [1.8, .5, .16], dens: .72, storm: .45, glow: .7 }, // harbour, weather turning
  { deep: [.010, .012, .022], shal: [.07, .05, .07], sky: [.22, .13, .15], sun: [1.6, .4, .28], fog: [.085, .055, .075], win: [2.0, .25, .1], dens: .22, storm: 1, glow: .25 }, // the maelstrom
  { sky: [.50, .60, .66], sun: [1.75, 1.38, .92], fog: [.52, .43, .33], sandA: [.27, .155, .085], sandB: [.40, .27, .155], salt: 1, seep: .10, dust: .10, key: [1, .93, .80, 2.7], rimc: [.95, .62, .36] },  // salt flats, high morning sun
  { sky: [.42, .40, .46], sun: [1.95, 1.12, .52], fog: [.50, .30, .17], sandA: [.26, .13, .065], sandB: [.40, .225, .11], salt: .45, seep: .15, dust: .20, key: [1, .82, .58, 2.8], rimc: [.55, .5, .8] },   // ship graveyard, gold hour
  { sky: [.34, .20, .13], sun: [.95, .46, .18], fog: [.36, .165, .07], sandA: [.24, .105, .045], sandB: [.36, .17, .075], salt: 0, seep: .1, dust: 1, key: [1, .70, .42, 2.5], rimc: [.9, .4, .2] },          // the red wind
  { sky: [.17, .16, .34], sun: [.62, .24, .30], fog: [.13, .075, .165], sandA: [.17, .095, .11], sandB: [.27, .165, .17], salt: 1, seep: 1.5, dust: .12, deep: [.004, .07, .10], shal: [.03, .30, .32], glow: .6, key: [.92, .72, .84, 2.5], rimc: [.2, .8, 1] },      // the reservoir at dusk
  { pl: [.15, -2.35, 2.72], sd: [-.5, .55, .6], neb: [.05, .08, .20], gla: [-1.3, 1.2, .5], key: [1, .96, .90, 3.1], rimc: [.30, .62, 1] },   // low orbit
  { pl: [.45, -2.95, 2.62], sd: [-.7, .45, .5], neb: [.12, .06, .24], gla: [-1.3, 1.2, .5], key: [.90, .95, 1, 3.0], rimc: [.55, .40, 1] },   // the frozen sea
  { pl: [-1.0, -2.75, 2.0], sd: [-.7, .5, .35], neb: [.20, .09, .11], gla: [-1.5, 1.3, .5], key: [1, .92, .80, 3.0], rimc: [.40, .55, 1] },   // over the Ark
  { pl: [-.5, -2.75, 2.45], sd: [.75, .55, -.30], neb: [.26, .10, .07], gla: [.62, .80, .85], key: [1, .84, .62, 3.1], rimc: [1, .45, .25] },  // sunrise
];
// Fill in what one world does not define, so blending across the coastline never jumps.
for (const [i, a] of ACTS.entries()) { for (const k of ['pl', 'sd', 'neb', 'gla']) a[k] ??= ACTS[8][k]; if (i > 7) { for (const k in ACTS[7]) a[k] ??= ACTS[7][k]; a.dust = 0; continue; } const sea = i < 4, s = a.storm || 0; for (const [k, v] of Object.entries(sea ? { ...pickDry(ACTS[4]), key: [1, .84 - s * .1, .68 + s * .06, 3.1 - s * .7], rimc: [.35 + s * .6, .7 - s * .45, .78 - s * .45] } : pickSea(ACTS[3]))) a[k] ??= v; }
function pickDry({ sandA, sandB, salt, seep }) { return { sandA, sandB, salt, seep, dust: 0 }; }
function pickSea({ deep, shal, win, glow }) { return { deep, shal, win, glow, storm: 0, dens: 0 }; }

const HASH = `float h1(float n){ return fract(sin(n*127.1)*43758.5453); }`;

export class Stage {
  constructor(rc) {
    this.rc = rc; this.accel = .8; this.scroll = 0; this.speed = 150; this.targetSpeed = 150; this.act = 0; this.actTo = 0; this.t = 0; this.vortex = 0; this.vortexTo = 0; this.bolt = 0; this.boltT = 5; this.px = 0;
    const g = this.group = new THREE.Group(); g.position.z = DEPTH; g.rotation.x = TILT; rc.scene.add(g);
    this.u = {
      uS: { value: 0 }, uT: { value: 0 }, uDeep: { value: new THREE.Color() }, uShal: { value: new THREE.Color() }, uSky: { value: new THREE.Color() }, uSun: { value: new THREE.Color() }, uFog: { value: new THREE.Color() }, uWin: { value: new THREE.Color() },
      uCuts: { value: new THREE.Vector3(1e9, 1e9, 1e9) }, uDens: { value: new THREE.Vector4(...ACTS.slice(0, 4).map((a) => a.dens)) }, uGlow: { value: 0 }, uV: { value: 0 }, uBolt: { value: 0 }, uStorm: { value: 0 }, uOff: { value: 0 },
      uShore: { value: 1e9 }, uCut2: { value: new THREE.Vector3(1e9, 1e9, 1e9) }, uDust: { value: 0 }, uSalt: { value: 1 }, uSeep: { value: 0 }, uSandA: { value: new THREE.Color() }, uSandB: { value: new THREE.Color() },
      uF: { value: 0 }, uPx: { value: 0 }, uAsp: { value: 1.6 }, uAir: { value: 0 }, uWet: { value: 0 }, uVel: { value: 0 }, uTeth: { value: 1e9 }, uPunch: { value: 0 }, uPl: { value: new THREE.Vector4() }, uSd: { value: new THREE.Vector3() }, uNeb: { value: new THREE.Vector3() }, uGla: { value: new THREE.Vector3() },
      nz: { value: noiseTex() }, wv: { value: waveTex() },
    };
    // Lights for the gameplay layer
    this.sun = new THREE.DirectionalLight(0xffe2bd, 3.1); this.sun.position.set(-260, 330, 520);
    const c = this.sun.shadow.camera; c.left = -300; c.right = 300; c.top = 440; c.bottom = -440; c.near = 50; c.far = 1300; this.sun.shadow.bias = -0.0008; this.sun.shadow.normalBias = 1.2;
    this.rim = new THREE.DirectionalLight(0x5fb8c8, 1.1); this.rim.position.set(320, -260, 120);
    this.hemi = new THREE.HemisphereLight(0xaac4cc, 0x2a1c16, 0.7);
    rc.scene.add(this.sun, this.sun.target, this.rim, this.hemi);
    this.space = false; this.climb = null; this.ark = null; this.punch = buildPunch(this); this.makeWater(); this.build(rc.q); this.apply(0);
    rc.onTier.push((q) => this.build(q));
  }

  makeWater() {
    const m = new THREE.ShaderMaterial({ uniforms: this.u, transparent: true, depthWrite: false,
      vertexShader: `varying vec2 vP; varying vec3 vW; void main(){ vP=position.xy; vec4 w=modelMatrix*vec4(position,1.); vW=w.xyz; gl_Position=projectionMatrix*viewMatrix*w; }`,
      fragmentShader: `varying vec2 vP; varying vec3 vW; uniform sampler2D wv,nz; uniform float uS,uT,uGlow,uV,uBolt,uStorm,uOff,uShore; uniform vec3 uDeep,uShal,uSky,uSun,uFog;
        float shoreEdge(vec2 p){ return p.y+700.+uS-uShore+(texture2D(nz,vec2(p.x*.0016,.3)).r-.5)*420.+(texture2D(nz,(p+vec2(0.,uS))*.011).r-.5)*50.; }
        void main(){
          float edge=shoreEdge(vP); if(edge>0.) discard;
          vec2 p=vP; vec2 vc=vP-vec2(0.,210.); float vr=length(vc)+1.; float sw=uV*smoothstep(900.,60.,vr);
          if(uV>.001){ float a=sw*(2.6*log(900./vr)); float cs=cos(a),sn=sin(a); p=mix(p,mat2(cs,sn,-sn,cs)*vc,min(1.,uV)); float rot=uT*.25*uV; cs=cos(rot);sn=sin(rot); p=mat2(cs,sn,-sn,cs)*p; }
          p.y+=uS;
          vec4 a1=texture2D(wv,p*.0042+uT*vec2(.010,-.016)), a2=texture2D(wv,p*.0105-uT*vec2(.022,.012)), a3=texture2D(wv,p*.0013+uT*.004);
          vec2 s=(a1.xy-.5)*1.1+(a2.xy-.5)*.75+(a3.xy-.5)*1.0; s*=1.+uStorm*.55; s+=normalize(vc)*sw*.35;
          vec3 N=normalize(vec3(-s*.85,1.)); vec3 V=normalize(cameraPosition-vW); 
          vec3 Vl=vec3(V.x,V.y*.913-V.z*.408,V.y*.408+V.z*.913); // view dir in the tilted water frame
          float fr=.03+.97*pow(1.-max(dot(N,Vl),0.),4.);
          float h=a1.b*.5+a2.b*.3+a3.b*.2;
          vec3 col=mix(uDeep,uShal,smoothstep(.38,.78,h)+.12*uStorm*h);
          // the old city still has power down there
          vec2 g=p/vec2(118.,152.); vec2 gi=floor(g), gf=abs(fract(g)-.5); float st=smoothstep(.44,.5,max(gf.x,gf.y)); float bl=texture2D(nz,p*.0011).r;
          vec2 rf=s*13.; float l1=texture2D(nz,(p+rf)*.031).r; float lamps=smoothstep(.66,.86,l1);
          col+=vec3(1.,.52,.18)*uGlow*(st*.055+lamps*st*.55+lamps*.05)*smoothstep(.38,.72,bl);
          vec3 R=reflect(-Vl,N); float up=clamp(R.z,0.,1.); vec3 sky=mix(uSky,uSky*.45,up);
          col=mix(col,sky,clamp(fr*1.15,0.,.85));
          vec3 L=normalize(vec3(-.32,.74,.59)); float sp=pow(max(dot(R,L),0.),90.); float broad=pow(max(dot(R,L),0.),9.);
          col+=uSun*(sp*.42+broad*.07);
          float foam=smoothstep(.66,.86,h+(a2.b-.5)*.35)*(.10+.3*uStorm); foam+=sw*.55*smoothstep(.56,.8,texture2D(nz,p*.006+vec2(0.,vr*.002)).r);
          col+=(uSky*.7+.12)*foam*texture2D(nz,p*.03).r;
          col=mix(col,vec3(.002,.001,.004),uV*smoothstep(170.,20.,vr)*.95); col+=vec3(1.3,.12,.08)*uV*exp(-abs(vr-120.)/70.)*(.10+.10*sin(uT*2.));
          col+=vec3(.5,.55,.8)*uBolt*(.12+fr);
          float surf=smoothstep(-210.,0.,edge); col+=(uSky*.8+uSun*.12+.10)*surf*smoothstep(.42,.62,texture2D(nz,vec2(p.x*.008,edge*.013-uT*.22)).r+surf*.22)*.8;
          float dist=length(cameraPosition-vW)-uOff; col=mix(col,uFog,smoothstep(1150.,2150.,dist)*.92);
          gl_FragColor=vec4(col,mix(.80,1.,max(uV*sw,clamp(fr,0.,1.))));
        }` });
    this.water = new THREE.Mesh(new THREE.PlaneGeometry(4600, 3000), m); this.water.position.y = 300; this.water.renderOrder = -10; this.water.frustumCulled = false;
    m.vertexShader = m.vertexShader.replace('vP=position.xy;', 'vP=position.xy+vec2(0.,300.);');
    this.group.add(this.water);
  }

  towerGeo(kind) {
    // unit footprint, height 0..1. Attribute p = metalwork flag.
    const parts = [], box = (w, d, z0, z1, x = 0, y = 0, tw = 0) => { const g = new THREE.BoxGeometry(w, d, z1 - z0); if (tw) { const p = g.attributes.position; for (let i = 0; i < p.count; i++) if (p.getZ(i) > 0) p.setZ(i, p.getZ(i) + (p.getX(i) * tw + p.getY(i) * tw * 0.6)); g.computeVertexNormals(); } g.translate(x, y, (z0 + z1) / 2); parts.push(g.toNonIndexed()); };
    if (kind === 0) { box(1, 1, 0, .62); box(.78, .78, .62, .86); box(.5, .5, .86, .96); box(.08, .08, .96, 1.18); box(.2, .2, .62, .69, .38, -.38); box(.24, .16, .86, .9, -.2, .2); }
    else if (kind === 1) { box(1, .6, 0, 1, 0, .1); box(.42, 1, 0, .8, -.29, 0); box(.3, .3, 1, 1.05, .2, .1); box(.14, .14, 1, 1.1, -.2, .2); box(1.06, .06, .3, .33, 0, -.22); box(1.06, .06, .6, .63, 0, -.22); }
    else if (kind === 2) { box(1, 1, 0, .7, 0, 0, .28); box(.7, .5, 0, .92, -.12, .2, -.22); box(.05, .05, .5, 1, .3, .1); box(.05, .05, .5, .9, .1, -.3); }
    else { const c = new THREE.CylinderGeometry(.5, .55, .85, 14); c.rotateX(Math.PI / 2); c.translate(0, 0, .425); parts.push(c.toNonIndexed()); const d = new THREE.CylinderGeometry(.3, .5, .12, 14); d.rotateX(Math.PI / 2); d.translate(0, 0, .91); parts.push(d.toNonIndexed()); box(.05, .05, .9, 1.25); }
    const n = parts.reduce((s, g) => s + g.attributes.position.count, 0), P = new Float32Array(n * 3), N = new Float32Array(n * 3); let o = 0;
    for (const g of parts) { P.set(g.attributes.position.array, o); N.set(g.attributes.normal.array, o); o += g.attributes.position.array.length; }
    const g = new THREE.InstancedBufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(P, 3)); g.setAttribute('normal', new THREE.BufferAttribute(N, 3)); return g;
  }

  build(q) {
    for (const l of [this.dyn, this.dry, this.orbit]) l?.forEach((m) => { m.removeFromParent(); m.geometry.dispose(); m.material.dispose(); });
    this.dyn = []; this.dry = buildDesert(this, q); this.orbit = buildSpace(this, q);
    const r = rng(1999);
    const cityMat = (flip) => new THREE.ShaderMaterial({ uniforms: this.u, side: flip ? THREE.BackSide : THREE.FrontSide,
      vertexShader: `attribute vec4 iA,iB; uniform float uS,uT,uShore; uniform vec3 uCuts; uniform vec4 uDens; varying vec3 vL,vN,vW; varying float vSd,vH; ${HASH}
        void main(){
          float c=floor((uS-iA.y+${(LEN / 2 + 250).toFixed(1)})/${LEN.toFixed(1)}); float ly=iA.y-uS+c*${LEN.toFixed(1)}; float D=uS+ly+700.; float sd=h1(iB.w+c*3.17);
          float dn=D<uCuts.x?uDens.x:D<uCuts.y?uDens.y:D<uCuts.z?uDens.z:uDens.w;
          float on=step(h1(iB.w*1.7+c),dn)*step(D,uShore-330.); vec3 dim=vec3(iB.xy,iB.z*mix(.55,1.25,sd)); float lane=smoothstep(330.,120.,abs(iA.x)); dim.z=mix(dim.z,min(dim.z,46.),lane);
          vec3 p=position*dim; float lean=(sd-.5)*.22*step(.55,h1(iB.w+9.)); p.x+=p.z*lean; p.z-=6.; vL=p; vH=dim.z; vN=normal; ${flip ? 'p.z=-p.z; p.x+=sin(p.z*.13+uT*2.2+iB.w)*3.; vN.z=-vN.z;' : ''}
          p*=on; vSd=sd; vec4 w=modelMatrix*vec4(p+vec3(iA.x,ly,on<.5?-900.:0.),1.); vW=w.xyz; gl_Position=projectionMatrix*viewMatrix*w; }`,
      fragmentShader: `uniform vec3 uSky,uSun,uFog,uWin,uDeep; uniform float uT,uBolt,uOff; uniform sampler2D nz; varying vec3 vL,vN,vW; varying float vSd,vH; ${HASH}
        void main(){
          vec3 N=normalize(vN); bool top=abs(N.z)>.6; float gr=texture2D(nz,vL.xz*.009+vL.y*.007+vSd).r;
          vec3 base=mix(vec3(.070,.080,.082),vec3(.15,.125,.105),h1(vSd*91.)); base*=.55+gr*.9;
          float moss=smoothstep(.5,.75,texture2D(nz,(top?vL.xy:vL.xz)*.013+vSd*3.).r); base=mix(base,vec3(.035,.075,.035),moss*(top?.8:.45*smoothstep(1.,.2,vL.z/vH)));
          float sun=max(dot(N,normalize(vec3(-.45,.55,.6))),0.); vec3 c=base*(uSky*1.15+uSun*sun*.75+uBolt*vec3(1.5,1.7,2.4)*sun);
          if(!top){ float u=abs(N.x)>.5?vL.y:vL.x; vec2 g=vec2(u/6.5,vL.z/8.); vec2 f=fract(g); vec2 id=floor(g); vec2 w=fwidth(g)+.001; float far=clamp(1.4-max(w.x,w.y)*1.6,0.,1.);
            float win=smoothstep(.16,.16+w.x,f.x)*smoothstep(.84,.84-w.x,f.x)*smoothstep(.22,.22+w.y,f.y)*smoothstep(.8,.8-w.y,f.y); win=mix(.4,win,far);
            float rn=h1(id.x*7.3+id.y*13.7+vSd*101.); float fl=h1(id.y+vSd*57.); float lit=step(.80-.22*step(.8,fl),rn); lit*=.7+.3*sin(uT*(2.+rn*9.)+rn*60.)*step(.97,rn);
            c=mix(c,vec3(.012,.018,.022)+uSky*.10,win*.8); c+=uWin*win*lit*mix(.35,1.,h1(rn*77.)); float wl=smoothstep(26.,0.,vL.z); c=mix(c,vec3(.012,.025,.02),wl*.7); }
          else { // rooftops: stained concrete, vents, puddles, the odd helipad
            vec2 e=fract(vL.xy/23.), ei=floor(vL.xy/23.); float rr=h1(ei.x*3.1+ei.y*7.7+vSd*40.); c*=.86+.16*step(.07,e.x)*step(.07,e.y);
            vec2 q=abs(e-.5); float vent=step(max(q.x,q.y*1.5),.27)*step(.74,rr); c*=1.-vent*.55*step(.35,fract(e.y*7.)); c+=uSun*.05*vent*step(.5,e.y);
            float pud=smoothstep(.56,.62,texture2D(nz,vL.xy*.018+vSd*5.).r); c=mix(c,uSky*.34+uSun*.03,pud*.6);
            if(fract(vSd*13.)>.62){ float r=length(vL.xy); float pad=smoothstep(1.2,.2,abs(r-17.))+step(abs(abs(vL.x)-5.),1.3)*step(abs(vL.y),8.)+step(abs(vL.x),5.)*step(abs(vL.y),1.2); c=mix(c,vec3(.55,.42,.2)*(.4+uSky),clamp(pad,0.,1.)*.6*step(r,19.)*(.5+gr)); } }
          float bc=step(1.02,vL.z/vH)*step(.6,fract(uT*.6+vSd*9.)); c+=vec3(3.2,.25,.12)*bc;
          ${flip ? 'c*=.62; c=mix(c,uDeep,clamp(vL.z/170.,0.,.9));' : ''}
          float d=length(cameraPosition-vW)-uOff; c=mix(c,uFog,smoothstep(1000.,2050.,d)*.95); c=mix(c,uFog,smoothstep(60.,0.,vL.z)*.22);
          gl_FragColor=vec4(c,1.); }` });
    const front = cityMat(false), back = q.reflect ? cityMat(true) : null;
    for (let k = 0; k < 4; k++) {
      const g = this.towerGeo(k), n = Math.round(q.city * [.34, .3, .22, .14][k]), A = new Float32Array(n * 4), B = new Float32Array(n * 4);
      for (let i = 0; i < n; i++) {
        const side = r() < .5 ? -1 : 1, lane = r() < .2, x = lane ? (r() - .5) * 420 : side * (190 + r() ** 1.25 * 980), w = 46 + r() * 62;
        A.set([Math.round(x / 59) * 59 + (r() - .5) * 14, ((i + r()) / n) * LEN, 0, 0], i * 4);
        B.set([w, w * (.7 + r() * .6), 90 + r() ** 1.6 * 300, r() * 90 + k * 100], i * 4);
      }
      g.setAttribute('iA', new THREE.InstancedBufferAttribute(A, 4)); g.setAttribute('iB', new THREE.InstancedBufferAttribute(B, 4)); g.instanceCount = n;
      const add = (mat, o) => { const m = new THREE.Mesh(g, mat); m.frustumCulled = false; m.renderOrder = o; this.group.add(m); this.dyn.push(m); };
      add(front, -20); if (back) add(back, -21);
    }
    // Elevated expressways crossing the canyon
    { const g = new THREE.InstancedBufferGeometry(), b = new THREE.BoxGeometry(1, 1, 1).toNonIndexed(); g.setAttribute('position', b.attributes.position); g.setAttribute('normal', b.attributes.normal);
      const arr = []; for (let i = 0; i < 4; i++) { const y = (i + .3) * LEN / 4, z = 60 + (i % 2) * 26; arr.push([y, z, 0, 2600, 34, 5, i], [y + 17, z + 5, 0, 2600, 2, 5, i], [y - 17, z + 5, 0, 2600, 2, 5, i]); for (let j = -5; j <= 5; j++) arr.push([y, z / 2 - 12, j * 210, 13, 20, z + 14, i]); }
      const A = new Float32Array(arr.length * 4), B = new Float32Array(arr.length * 4); arr.forEach((a, i) => { A.set([a[2], a[0], a[1], a[6]], i * 4); B.set([a[3], a[4], a[5], a[6]], i * 4); });
      g.setAttribute('iA', new THREE.InstancedBufferAttribute(A, 4)); g.setAttribute('iB', new THREE.InstancedBufferAttribute(B, 4)); g.instanceCount = arr.length;
      const m = new THREE.ShaderMaterial({ uniforms: this.u,
        vertexShader: `attribute vec4 iA,iB; uniform float uS,uShore; uniform vec3 uCuts; varying vec3 vL,vN,vW; varying float vId; void main(){ float c=floor((uS-iA.y+${(LEN / 2 + 250).toFixed(1)})/${LEN.toFixed(1)}); float ly=iA.y-uS+c*${LEN.toFixed(1)}; float D=uS+ly+700.; float on=step(uCuts.x+150.,D)*step(D,uCuts.z-100.)*step(D,uShore-330.);
          vec3 p=position*iB.xyz; vL=p+vec3(iA.x,0.,0.); vN=normal; vId=iB.y; p*=on; vec4 w=modelMatrix*vec4(p+vec3(iA.x,ly,iA.z-(1.-on)*900.),1.); vW=w.xyz; gl_Position=projectionMatrix*viewMatrix*w; }`,
        fragmentShader: `uniform vec3 uSky,uSun,uFog; uniform float uT,uBolt,uOff; uniform sampler2D nz; varying vec3 vL,vN,vW; varying float vId; void main(){ float n=texture2D(nz,vL.xy*.02).r; vec3 b=vec3(.10,.095,.09)*(.6+n*.8); float s=max(dot(vN,normalize(vec3(-.45,.55,.6))),0.); vec3 c=b*(uSky*1.2+uSun*s*.7+uBolt*2.);
          if(vN.z>.5&&vId>30.){ c*=.6; c+=vec3(.35,.3,.2)*step(abs(abs(vL.y)-.2),.35)*step(.5,fract(vL.x/22.))*.6; float car=step(.93,fract(vL.x/90.+uT*.0)); c+=vec3(1.4,.6,.15)*step(.985,fract(vL.x/64.))*step(14.,abs(vL.y)); }
          float d=length(cameraPosition-vW)-uOff; c=mix(c,uFog,smoothstep(1000.,2050.,d)*.95); gl_FragColor=vec4(c,1.); }` });
      const me = new THREE.Mesh(g, m); me.frustumCulled = false; me.renderOrder = -19; this.group.add(me); this.dyn.push(me); }
    // Low cloud streaming past between the city and the fight
    { const g = new THREE.InstancedBufferGeometry(); const pl = new THREE.PlaneGeometry(1, 1); g.setAttribute('position', pl.attributes.position); g.setIndex(pl.index); const n = q.clouds, A = new Float32Array(n * 4), B = new Float32Array(n * 4);
      for (let i = 0; i < n; i++) { const side = i % 3 ? (i % 2 ? 1 : -1) * (180 + r() * 560) : (r() - .5) * 400; A.set([side, r() * 2400, 170 + r() * 150, r()], i * 4); B.set([420 + r() * 460, 240 + r() * 240, 1.25 + r() * .7, .3 + r() * .4], i * 4); }
      g.setAttribute('iA', new THREE.InstancedBufferAttribute(A, 4)); g.setAttribute('iB', new THREE.InstancedBufferAttribute(B, 4)); g.instanceCount = n;
      const m = new THREE.ShaderMaterial({ uniforms: this.u, transparent: true, depthWrite: false, vertexShader: `attribute vec4 iA,iB; uniform float uS; varying vec2 vUv; varying float vS,vA; void main(){ vUv=position.xy*2.; vS=iA.w; vA=iB.w; float y=mod(iA.y-uS*iB.z,2400.)-900.; gl_Position=projectionMatrix*modelViewMatrix*vec4(iA.x+position.x*iB.x,y+position.y*iB.y,iA.z,1.); }`,
        fragmentShader: `varying vec2 vUv; varying float vS,vA; uniform sampler2D nz; uniform vec3 uSky,uSun,uFog; uniform float uT,uStorm,uBolt; void main(){ float d=length(vUv); if(d>1.) discard; float n=texture2D(nz,vUv*vec2(.3,.18)+vS*7.+uT*.004).r*.65+texture2D(nz,vUv*vec2(.8,.5)-vS*3.).r*.35; float a=smoothstep(.35,.95,(1.-d)*.9+(n-.5)*1.2)*vA*(.55+uStorm*.5); vec3 c=mix(uFog*1.3,uSky*1.1+uSun*.10,n)+uBolt*vec3(.6,.7,1.); gl_FragColor=vec4(c,a*.75); }` });
      const me = new THREE.Mesh(g, m); me.frustumCulled = false; me.renderOrder = -5; me.sky = true; this.group.add(me); this.dyn.push(me); }
    // Rain
    { const g = new THREE.InstancedBufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(new Float32Array([-.5, 0, 0, .5, 0, 0, .5, 1, 0, -.5, 1, 0]), 3)); g.setIndex([0, 1, 2, 0, 2, 3]); const n = q.rain, A = new Float32Array(n * 4); for (let i = 0; i < n; i++) A.set([(r() - .5) * 1700, r() * 1300, -150 + r() * 260, .7 + r() * .8], i * 4);
      g.setAttribute('iA', new THREE.InstancedBufferAttribute(A, 4)); g.instanceCount = n;
      const m = new THREE.ShaderMaterial({ uniforms: this.u, transparent: true, depthWrite: false, depthTest: false, blending: THREE.AdditiveBlending, vertexShader: `attribute vec4 iA; uniform float uT; varying float vY; void main(){ vY=position.y; float y=mod(iA.y-uT*1500.*iA.w,1300.)-600.; gl_Position=projectionMatrix*viewMatrix*vec4(iA.x+position.x*1.1+position.y*7.+y*.12,y+position.y*62.*iA.w,iA.z,1.); }`, fragmentShader: `varying float vY; uniform float uStorm,uBolt; void main(){ gl_FragColor=vec4(vec3(.5,.58,.66)*(1.+uBolt*3.),vY*(1.-vY)*.5*smoothstep(.3,1.,uStorm)); }` });
      this.rain = new THREE.Mesh(g, m); this.rain.frustumCulled = false; this.rain.renderOrder = -4; this.rc.scene.add(this.rain); this.dyn.push(this.rain); }
    this.sun.castShadow = !!q.shadow;
    if (q.shadow) { this.sun.shadow.mapSize.set(q.shadow, q.shadow); this.sun.shadow.map?.dispose(); this.sun.shadow.map = null; }
  }

  reset(act = 0) { this.scroll = 0; this.speed = this.targetSpeed = 150; this.accel = .8; this.jump(act); }
  /** Start the next act; scenery changes at the horizon and flows in, colours ease over. Act 4 brings in the coastline and the desert behind it. */
  setAct(i) { if (i > 7) { this.actTo = i; this.actRate = i === 8 ? 1 / 3 : 1 / 7; this.vortexTo = 0; if (i === 8 && !this.space) this.climb = 0; return; } const v = this.u.uCuts.value, w = this.u.uCut2.value, D = this.scroll + 1500; if (i === 1) v.x = D; if (i === 2) v.y = D; if (i === 3) v.z = D; if (i === 4) { this.u.uShore.value = this.scroll + 4500; w.set(1e9, 1e9, 1e9); } if (i === 5) w.x = D; if (i === 6) w.y = D; if (i === 7) w.z = D; this.actTo = i; this.actRate = i === 4 ? 1 / 4.5 : 1 / 7; this.vortexTo = i === 3 ? 1 : 0; }
  jump(i) { const v = this.u.uCuts.value, w = this.u.uCut2.value; v.set(i > 0 ? 0 : 1e9, i > 1 ? 0 : 1e9, i > 2 ? 0 : 1e9); w.set(i > 4 ? 0 : 1e9, i > 5 ? 0 : 1e9, i > 6 ? 0 : 1e9); this.u.uShore.value = i > 3 ? -1e6 : 1e9; this.flooding = false; this.space = i > 7; this.climb = null; this.ark = null; this.wet = 0; this.u.uAir.value = this.u.uPunch.value = 0; this.u.uTeth.value = i > 9 ? -1e9 : 1e9; this.group.position.z = DEPTH; this.u.uDens.value.w = ACTS[3].dens; this.act = this.actTo = i; this.vortex = this.vortexTo = i === 3 ? 1 : 0; this.apply(i); }
  /** The Ark slides in from ahead. S runs along its length from the stern; X across; h is height above the deck. */
  arrive() { this.ark = { y: this.scroll + 1000 }; this.u.uTeth.value = this.u.uF.value + 1150; }
  deckY(S) { return S + this.ark.y - this.scroll; }
  /** World position of a point on the deck, plus where that appears on the flat plane the fight happens in (px, py) and how small (k). */
  deck(X, S, h = 0) {
    const l = this.deckY(S), c = Math.cos(TILT), s = Math.sin(TILT), x = X - this.px * .10, y = l * c - h * s, z = ARK.depth + l * s + h * c, rc = this.rc, k = rc.camDist / (rc.camDist - z);
    return { x, y, z, px: rc.camX + (x - rc.camX) * k, py: rc.camY + (y - rc.camY) * k, k };
  }
  drawArk(m, t) { if (!this.ark) return; ARK.parts.forEach((n, i) => { const S = (i + .5) * ARK.len, l = this.deckY(S); if (l < -1000 || l > 1300) return; const p = this.deck(0, S); m.push('ark_' + n, p.x, p.y, p.z, 0, 0, 1, 0, .25 * Math.sin(t * 1.3 + i), 0); }); }

  /** The sea comes home: water rushes up the field from behind the player. */
  flood() { this.flooding = true; this.u.uShore.value = this.scroll - 500; this.u.uCuts.value.set(0, 0, 0); this.u.uDens.value.w = 0; }

  apply(a) {
    const i = Math.min(ACTS.length - 2, Math.floor(a)), k = a - i, A = ACTS[i], B = ACTS[i + 1], u = this.u, mix = (key) => A[key].map((v, j) => v + (B[key][j] - v) * k), one = (key) => A[key] + (B[key] - A[key]) * k;
    for (const [n, key] of [['uDeep', 'deep'], ['uShal', 'shal'], ['uSky', 'sky'], ['uSun', 'sun'], ['uFog', 'fog'], ['uWin', 'win'], ['uSandA', 'sandA'], ['uSandB', 'sandB']]) u[n].value.setRGB(...mix(key));
    u.uGlow.value = one('glow'); u.uStorm.value = one('storm'); u.uDust.value = one('dust'); u.uSalt.value = one('salt'); u.uSeep.value = one('seep');
    u.uPl.value.set(...mix('pl'), 0); u.uSd.value.set(...mix('sd')); u.uNeb.value.set(...mix('neb')); u.uGla.value.set(...mix('gla')); this.setDebris(a);
    const c = mix('key'); this.sun.color.setRGB(c[0], c[1], c[2]); this.sun.intensity = c[3]; this.rim.color.setRGB(...mix('rimc'));
  }

  update(dt, playerX = 0) {
    this.t += dt; this.speed = damp(this.speed, this.targetSpeed, this.accel, dt); this.scroll += this.speed * dt;
    if (Math.abs(this.act - this.actTo) > .001) { const d = this.actTo - this.act; this.act += Math.sign(d) * Math.min(Math.abs(d), dt * (this.actRate || 1 / 7)); this.apply(this.act); }
    this.vortex = damp(this.vortex, this.vortexTo, .35, dt); this.px = damp(this.px, playerX, 3, dt);
    this.group.position.x = -this.px * .10; this.group.rotation.y = this.px * .00012;
    const u = this.u, st = u.uStorm.value;
    this.bolt *= Math.exp(-dt * 6); if (st > .6 && (this.boltT -= dt) < 0) { this.boltT = 3 + Math.random() * 7; this.bolt = .5 + Math.random() * .5; }
    u.uOff.value = this.rc.camDist - 879; /* fog is tuned for the landscape camera distance */ u.uS.value = this.scroll; u.uT.value = this.t; u.uV.value = this.vortex; u.uBolt.value = this.bolt * (Math.sin(this.t * 50) > -.3 ? 1 : .3);
    if (this.flooding) u.uShore.value += (this.speed + 620) * dt;
    // Climbing out: the world drops away, clouds close in, and what is behind them is orbit.
    if (this.climb !== null) { const c = this.climb += dt; u.uPunch.value = smooth(.5, 2.5, c) * (1 - smooth(2.8, 5, c)); u.uAir.value = this.space ? 1 - smooth(3, 7, c) : 0; if (c < 2.7) this.group.position.z = DEPTH - 950 * (c / 2.7) ** 2; else if (!this.space) { this.space = true; this.group.position.z = DEPTH; u.uAir.value = 1; u.uTeth.value = 1e9; } if (c > 8) { this.climb = null; u.uAir.value = 0; } }
    this.fly = Math.max(this.speed, 150); u.uF.value += this.fly * dt; u.uVel.value = this.fly; u.uPx.value = this.px; u.uAsp.value = this.rc.camera.aspect; u.uWet.value = damp(u.uWet.value, this.wet || 0, .5, dt);
    if (this.ark && this.deckY(ARK.parts.length * ARK.len) < -1100) this.ark = null;
    const sp = this.space, sh = u.uShore.value - this.scroll, sea = !sp && sh > -450, dry = !sp && sh < 2500; for (const m of this.orbit) m.visible = sp; this.punch.visible = u.uPunch.value > .005; this.water.visible = sea; for (const m of this.dyn) m.visible = !sp && m.sky || sea; for (const m of this.dry) m.visible = dry;
    this.rain.visible = st > .3;
  }
}
