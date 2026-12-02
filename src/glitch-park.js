// The Frozen Frame, from Act 4 on (floor 26 and deeper): the picture locks, the buzz starts, and then you are standing in a sunny
// park. People stroll the path, two of them toss a frisbee, two kids kick a ball, a couple has a picnic. You can walk around for a few
// seconds before the buzz pulls you back to the maze. A second later it drops you in the same park again, but now it is burning:
// the sky is orange, the trees are on fire and coming down, and everyone is screaming and running.
// It is the good life the envoy promises, and what it really is.
//
// The set has its own scene, lights and camera, like the Wheel's breaks, and uses the same toy-like people (wheel-breaks.js).
// Walking is the shared room walker at human scale. game.js owns the timing (glPark* in the fake-glitch section).
import * as THREE from 'three';
import {createRoomWalker,lookStep,lookBy,bobY} from './movement.js';
import {person} from './wheel-breaks.js';

// the first floor of Act 4 in the story plan; shallower floors keep the plain freeze
export const PARK_GLITCH_DEPTH=26;

const TAU=Math.PI*2,clamp=(v,a,b)=>v<a?a:v>b?b:v,ease=u=>u<=0?0:u>=1?1:u*u*(3-2*u);
const rng=seed=>()=>{seed|=0;seed=seed+0x6D2B79F5|0;let t=Math.imul(seed^seed>>>15,1|seed);t=t+Math.imul(t^t>>>7,61|t)^t;return((t^t>>>14)>>>0)/4294967296};
const EYE=1.6,BOUND=30,PATH_R=9.8;
const cvTex=(w,h,draw,rep)=>{const c=document.createElement('canvas');c.width=w;c.height=h;draw(c.getContext('2d'),w,h);const t=new THREE.CanvasTexture(c);t.colorSpace=THREE.SRGBColorSpace;
  if(rep){t.wrapS=t.wrapT=THREE.RepeatWrapping;t.repeat.set(rep,rep);t.anisotropy=4}return t};

/* ---------- the set ---------- */
function build(){
  const r=rng(4471),sc=new THREE.Scene(),cam=new THREE.PerspectiveCamera(72,1,0.05,220);
  const S={sc,cam,trees:[],people:[],flames:[],smoke:[],scorch:[],calm:{},burn:{}};
  // sky: a gradient dome whose two colors change with the mood
  const skyU={top:{value:new THREE.Color()},low:{value:new THREE.Color()}};
  const sky=new THREE.Mesh(new THREE.SphereGeometry(150,24,12),new THREE.ShaderMaterial({side:THREE.BackSide,depthWrite:false,fog:false,uniforms:skyU,
    vertexShader:'varying float h;void main(){h=normalize(position).y;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
    fragmentShader:'uniform vec3 top,low;varying float h;void main(){gl_FragColor=vec4(mix(low,top,smoothstep(-.05,.55,h)),1.);}'}));
  sc.add(sky);S.skyU=skyU;
  sc.fog=new THREE.Fog(0xcfe2ec,30,95);
  S.hemi=new THREE.HemisphereLight(0xbfdcff,0x4a6a2a,1.2);sc.add(S.hemi);
  S.sun=new THREE.DirectionalLight(0xfff1d6,2.4);S.sun.position.set(30,50,20);sc.add(S.sun);
  // the burning version is lit by its fires; the lights are always there (so nothing recompiles) and dark in the sunny version
  S.fireLights=[0,1,2,3].map(()=>{const l=new THREE.PointLight(0xff7a30,0,34,1.6);sc.add(l);return l});

  // ground: mown grass, a dirt ring path and a path across
  const grassT=cvTex(256,256,(x,w,h)=>{x.fillStyle='#5f9a3a';x.fillRect(0,0,w,h);
    for(let i=0;i<2600;i++){const g=90+r()*70|0;x.fillStyle=`rgba(${40+r()*40|0},${g},${30+r()*20|0},.55)`;x.fillRect(r()*w,r()*h,1.5,3+r()*4)}},28);
  const dirtT=cvTex(128,128,(x,w,h)=>{x.fillStyle='#b59a6e';x.fillRect(0,0,w,h);for(let i=0;i<900;i++){const v=150+r()*60|0;x.fillStyle=`rgba(${v},${v-25},${v-60},.5)`;x.fillRect(r()*w,r()*h,2,2)}},6);
  S.calm.ground=new THREE.MeshStandardMaterial({map:grassT,roughness:0.95});
  S.burn.ground=new THREE.MeshStandardMaterial({map:grassT,color:0x4a3a26,roughness:1});
  S.ground=new THREE.Mesh(new THREE.PlaneGeometry(240,240),S.calm.ground);S.ground.rotation.x=-Math.PI/2;sc.add(S.ground);
  S.calm.path=new THREE.MeshStandardMaterial({map:dirtT,roughness:1});
  S.burn.path=new THREE.MeshStandardMaterial({map:dirtT,color:0x6a5a4a,roughness:1});
  const ring=new THREE.Mesh(new THREE.RingGeometry(PATH_R-0.9,PATH_R+0.9,96),S.calm.path);ring.rotation.x=-Math.PI/2;ring.position.y=0.012;sc.add(ring);
  const cross=new THREE.Mesh(new THREE.PlaneGeometry(1.6,60),S.calm.path);cross.rotation.x=-Math.PI/2;cross.rotation.z=0.6;cross.position.y=0.01;sc.add(cross);
  S.paths=[ring,cross];
  const scorchM=new THREE.MeshBasicMaterial({color:0x140a06,transparent:true,opacity:0.8,depthWrite:false});
  for(let i=0;i<26;i++){const a=r()*TAU,d=3+r()*24,m=new THREE.Mesh(new THREE.CircleGeometry(1.2+r()*2.6,20),scorchM);m.rotation.x=-Math.PI/2;m.position.set(Math.cos(a)*d,0.02+i*0.0004,Math.sin(a)*d);m.visible=false;sc.add(m);S.scorch.push(m)}

  // props
  const wood=new THREE.MeshStandardMaterial({color:0x8a5a32,roughness:0.8}),iron=new THREE.MeshStandardMaterial({color:0x2a2c30,roughness:0.5,metalness:0.6});
  const box=new THREE.BoxGeometry(1,1,1),cyl=new THREE.CylinderGeometry(1,1,1,12);
  const put=(geo,m,x,y,z,sx,sy,sz,parent)=>{const o=new THREE.Mesh(geo,m);o.position.set(x,y,z);o.scale.set(sx,sy,sz);(parent||sc).add(o);return o};
  for(const a of[0.5,2.35,4.2]){                                                      // benches facing the lawn
    const g=new THREE.Group();g.position.set(Math.cos(a)*(PATH_R+1.7),0,Math.sin(a)*(PATH_R+1.7));g.rotation.y=-a-Math.PI/2;sc.add(g);
    put(box,wood,0,0.45,0,1.8,0.06,0.45,g);put(box,wood,0,0.75,0.22,1.8,0.32,0.05,g);
    for(const s of[-0.8,0.8])put(box,iron,s,0.22,0,0.06,0.45,0.42,g);
  }
  S.lamps=[];
  for(const a of[1.25,3.3,5.3]){const x=Math.cos(a)*(PATH_R+1.4),z=Math.sin(a)*(PATH_R+1.4);put(cyl,iron,x,1.6,z,0.06,3.2,0.06);
    S.lamps.push(put(new THREE.SphereGeometry(1,12,8),new THREE.MeshStandardMaterial({color:0xfff6dc,emissive:0xffe6a0,emissiveIntensity:0.2}),x,3.25,z,0.2,0.24,0.2))}
  // a picnic blanket with a basket
  const blanketT=cvTex(64,64,(x,w,h)=>{for(let i=0;i<8;i++)for(let j=0;j<8;j++){x.fillStyle=(i+j)%2?'#d8433a':'#f4efe4';x.fillRect(i*8,j*8,8,8)}});
  S.calm.blanket=new THREE.MeshStandardMaterial({map:blanketT,roughness:0.9});S.burn.blanket=new THREE.MeshStandardMaterial({map:blanketT,color:0x4a3a30,roughness:1});
  S.blanket=put(new THREE.PlaneGeometry(1,1),S.calm.blanket,-5.2,0.03,3.6,2.2,1.8,1);S.blanket.rotation.x=-Math.PI/2;
  put(box,new THREE.MeshStandardMaterial({color:0xb08040,roughness:0.9}),-4.6,0.15,3.2,0.45,0.3,0.3);

  // trees: round toy canopies on a trunk; a few around the lawn, a thick border all round
  const trunkCalm=new THREE.MeshStandardMaterial({color:0x6a4a2e,roughness:0.9}),trunkBurn=new THREE.MeshStandardMaterial({color:0x1a120e,roughness:1});
  S.calm.leaves=[0x3f8a34,0x4f9a3c,0x5aa844,0x377a2e].map(c=>new THREE.MeshStandardMaterial({color:c,roughness:0.85,flatShading:true}));
  S.burn.leaves=new THREE.MeshStandardMaterial({color:0x1c1410,emissive:0xff5010,emissiveIntensity:0.6,roughness:1,flatShading:true});
  S.calm.trunk=trunkCalm;S.burn.trunk=trunkBurn;
  const blob=new THREE.IcosahedronGeometry(1,1),trunkG=new THREE.CylinderGeometry(0.22,0.34,1,9);trunkG.translate(0,0.5,0);
  const spots=[];
  const free=(x,z,gap)=>{const d=Math.hypot(x,z);if(Math.abs(d-PATH_R)<2.2||d<8.5)return false;if(Math.abs(x*Math.sin(0.6)-z*Math.cos(0.6))<1.8&&d<30)return false;
    return spots.every(s=>Math.hypot(s[0]-x,s[1]-z)>gap)};
  for(let tries=0;spots.length<46&&tries<4000;tries++){const a=r()*TAU,d=spots.length<12?13+r()*7:23+r()*16,x=Math.cos(a)*d,z=Math.sin(a)*d;if(free(x,z,spots.length<12?5:3.6))spots.push([x,z])}
  for(const [x,z] of spots){
    const g=new THREE.Group(),h=2.6+r()*1.6,R=1.6+r()*1.0;g.position.set(x,0,z);sc.add(g);
    const trunk=new THREE.Mesh(trunkG,trunkCalm);trunk.scale.set(1,h+R*0.4,1);g.add(trunk);
    const blobs=[],n=4+(r()*3|0);
    for(let i=0;i<n;i++){const a=i/n*TAU+r(),o=i?R*0.55:0,m=new THREE.Mesh(blob,S.calm.leaves[(r()*4)|0]);
      m.position.set(Math.cos(a)*o,h+R*0.55+(i?(r()-0.3)*R*0.6:R*0.25),Math.sin(a)*o);const s=i?R*(0.6+r()*0.25):R*0.85;m.scale.setScalar(s);m.userData.s=s;m.rotation.set(r()*3,r()*3,0);g.add(m);blobs.push(m)}
    const T={g,trunk,blobs,x,z,h,R,delay:r()*1.2,rate:0.11+r()*0.08,fall:null,ph:r()*TAU};
    // flames: three in the crown, one at the foot
    for(let i=0;i<4;i++){const b=i<3?blobs[(i*2)%blobs.length]:null;S.flames.push({tree:T,b,x:0,y:0,z:0,ph:r()*TAU,s:i<3?R*(0.9+r()*0.5):1.1+r()*0.6})}
    S.trees.push(T);
  }
  // loose fires in the grass
  for(let i=0;i<34;i++){const a=r()*TAU,d=4+r()*26;S.flames.push({tree:null,x:Math.cos(a)*d,y:0,z:Math.sin(a)*d,ph:r()*TAU,s:0.7+r()*1.1})}

  // fire and smoke sprites
  const flameT=cvTex(64,128,(x,w,h)=>{const g=x.createRadialGradient(w/2,h*0.72,2,w/2,h*0.62,h*0.55);
    g.addColorStop(0,'rgba(255,250,210,1)');g.addColorStop(0.25,'rgba(255,200,70,.95)');g.addColorStop(0.6,'rgba(255,90,20,.55)');g.addColorStop(1,'rgba(160,20,0,0)');
    x.fillStyle=g;x.beginPath();x.ellipse(w/2,h*0.62,w*0.48,h*0.6,0,0,TAU);x.fill()});
  const smokeT=cvTex(64,64,(x,w,h)=>{const g=x.createRadialGradient(w/2,h/2,1,w/2,h/2,w/2);g.addColorStop(0,'rgba(40,34,32,.85)');g.addColorStop(0.6,'rgba(40,34,32,.4)');g.addColorStop(1,'rgba(40,34,32,0)');x.fillStyle=g;x.fillRect(0,0,w,h)});
  const flameM=new THREE.SpriteMaterial({map:flameT,blending:THREE.AdditiveBlending,depthWrite:false,transparent:true,fog:false});
  for(const f of S.flames){f.sp=new THREE.Sprite(flameM);f.sp.visible=false;sc.add(f.sp)}
  for(let i=0;i<28;i++){const sp=new THREE.Sprite(new THREE.SpriteMaterial({map:smokeT,depthWrite:false,transparent:true,opacity:0.7}));sp.visible=false;sc.add(sp);
    S.smoke.push({sp,t:r()*6,life:5+r()*3,tree:S.trees[(r()*S.trees.length)|0],dx:(r()-0.5)*2})}
  // embers rising on the heat
  const N=420,pos=new Float32Array(N*3);S.emberV=[];
  for(let i=0;i<N;i++){pos[i*3]=(r()-0.5)*60;pos[i*3+1]=r()*18;pos[i*3+2]=(r()-0.5)*60;S.emberV.push(0.8+r()*1.8)}
  const eg=new THREE.BufferGeometry();eg.setAttribute('position',new THREE.BufferAttribute(pos,3));
  S.embers=new THREE.Points(eg,new THREE.PointsMaterial({color:0xffa040,size:0.09,blending:THREE.AdditiveBlending,depthWrite:false,transparent:true}));S.embers.visible=false;sc.add(S.embers);

  // people: everyday clothes, toy proportions
  const SK=[0xf1c9a5,0xe0ac82,0xc68a5c,0x8d5a3a,0x5e3a24],TOP=[0x2f6fb5,0xd8433a,0xf2c14e,0x3a9a6a,0xe9e4da,0x8a4ab0,0xf08a3a,0x2a2a32],BOT=[0x2a3550,0x3a3a40,0x6a5a48,0x1e2a44,0xc8b898];
  const HAIR=[0x2a1a10,0x5a3a1e,0xc8a060,0x1a1a1a,0x8a4a2a],ST=['short','curls','pomp','bun'];
  const pick=a=>a[(r()*a.length)|0];
  const mk=(role,o)=>{const P=person(Object.assign({skin:pick(SK),top:pick(TOP),bottom:pick(BOT),hair:pick(HAIR),style:pick(ST),smile:true},o));
    const p={P,role,ph:r()*TAU,x:0,z:0,yaw:0,seed:r()};sc.add(P.g);S.people.push(p);return p};
  for(let i=0;i<5;i++){const p=mk('walk');p.a=i/5*TAU+r()*0.6;p.dir=i%2?1:-1;p.spd=0.13+r()*0.05;p.lane=PATH_R+(r()-0.5)*0.8}
  const t1=mk('toss'),t2=mk('toss');t1.home=[-1.5,-3.6];t2.home=[3.4,0.8];t1.mate=t2;t2.mate=t1;t1.first=true;
  const k1=mk('kick',{h:0.68,w:0.85}),k2=mk('kick',{h:0.62,w:0.82});k1.home=[2.2,4.8];k2.home=[5.6,2.4];k1.mate=k2;k2.mate=k1;k1.first=true;
  const s1=mk('sit'),s2=mk('sit');s1.home=[-5.7,3.3];s2.home=[-4.9,4.3];
  S.disc=put(new THREE.CylinderGeometry(0.15,0.15,0.03,16),new THREE.MeshStandardMaterial({color:0xff3a2a}),0,1,0,1,1,1);
  S.ball=put(new THREE.SphereGeometry(0.16,14,10),new THREE.MeshStandardMaterial({color:0xf4f4f4,roughness:0.6}),0,0.16,0,1,1,1);
  return S;
}

/* ---------- sound, made on the spot ---------- */
function makeSound(ac,mode,level){
  const out=ac.createGain(),t0=ac.currentTime,srcs=[];out.gain.value=level;out.connect(ac.destination);
  const nb=ac.createBuffer(1,ac.sampleRate*2,ac.sampleRate),nd=nb.getChannelData(0);for(let i=0;i<nd.length;i++)nd[i]=Math.random()*2-1;
  const noise=(when,dur,filt,f,q,gain,env)=>{const s=ac.createBufferSource();s.buffer=nb;s.loop=true;const fl=ac.createBiquadFilter();fl.type=filt;fl.frequency.value=f;fl.Q.value=q||0.7;
    const g=ac.createGain();g.gain.value=env?0:gain;if(env)env(g.gain,when);s.connect(fl);fl.connect(g);g.connect(out);s.start(when,Math.random()*1.5);s.stop(when+dur);srcs.push(s);return g};
  const pan=p=>{if(!ac.createStereoPanner)return out;const P=ac.createStereoPanner();P.pan.value=p;P.connect(out);return P};
  const D=7;
  if(mode==='park'){
    noise(t0,D,'lowpass',500,0.7,0.03);                                                  // air
    noise(t0,D,'bandpass',950,1.3,0,(g,w)=>{for(let t=0;t<D;t+=0.11)g.setValueAtTime(0.012+Math.random()*0.03,w+t)});   // a crowd talking, far off
    for(let k=0;k<5;k++){let w=t0+0.2+Math.random()*D*0.85;const n=2+(Math.random()*3|0),base=2400+Math.random()*1500,p=Math.random()*1.6-0.8;   // birds
      for(let i=0;i<n;i++,w+=0.11+Math.random()*0.06){const o=ac.createOscillator(),g=ac.createGain();o.frequency.setValueAtTime(base,w);o.frequency.exponentialRampToValueAtTime(base*1.5,w+0.05);o.frequency.exponentialRampToValueAtTime(base*1.1,w+0.09);
        g.gain.setValueAtTime(0,w);g.gain.linearRampToValueAtTime(0.035,w+0.012);g.gain.linearRampToValueAtTime(0,w+0.09);o.connect(g);g.connect(pan(p));o.start(w);o.stop(w+0.1);srcs.push(o)}}
    for(let k=0;k<3;k++){let w=t0+0.5+k*1.7+Math.random()*0.8;const f=320+Math.random()*120,p=Math.random()*1.4-0.7;   // children laughing
      const n=3+(Math.random()*3|0);
      for(let i=0;i<n;i++,w+=0.16){const o=ac.createOscillator(),bp=ac.createBiquadFilter(),g=ac.createGain();o.type='triangle';o.frequency.setValueAtTime(f*(1-i*0.04),w);o.frequency.linearRampToValueAtTime(f*(0.9-i*0.04),w+0.1);
        bp.type='bandpass';bp.frequency.value=1300;bp.Q.value=1.4;g.gain.setValueAtTime(0,w);g.gain.linearRampToValueAtTime(0.07,w+0.02);g.gain.linearRampToValueAtTime(0,w+0.11);
        o.connect(bp);bp.connect(g);g.connect(pan(p));o.start(w);o.stop(w+0.12);srcs.push(o)}}
  }else{
    noise(t0,D,'lowpass',380,0.7,0.16);noise(t0,D,'bandpass',110,1,0.12);                 // the roar of it
    for(let i=0;i<90;i++){const w=t0+Math.random()*D,d=0.01+Math.random()*0.025;noise(w,d,'highpass',1800+Math.random()*2000,0.7,0.05+Math.random()*0.12)}   // crackle
    for(let k=0;k<9;k++){const w=t0+0.15+k*0.55+Math.random()*0.5,d=0.7+Math.random()*1.0,f=620+Math.random()*420,p=Math.random()*1.8-0.9;   // screams
      const o=ac.createOscillator(),lfo=ac.createOscillator(),lg=ac.createGain(),bp=ac.createBiquadFilter(),lp=ac.createBiquadFilter(),g=ac.createGain();
      o.type='sawtooth';o.frequency.setValueAtTime(f*0.8,w);o.frequency.linearRampToValueAtTime(f*1.25,w+0.12);o.frequency.linearRampToValueAtTime(f*0.75,w+d);
      lfo.frequency.value=6+Math.random()*3;lg.gain.value=f*0.035;lfo.connect(lg);lg.connect(o.frequency);
      bp.type='bandpass';bp.frequency.value=1300+Math.random()*500;bp.Q.value=2.2;lp.type='lowpass';lp.frequency.value=3600;
      const v=0.05+Math.random()*0.06;g.gain.setValueAtTime(0,w);g.gain.linearRampToValueAtTime(v,w+0.06);g.gain.setValueAtTime(v,w+d*0.6);g.gain.linearRampToValueAtTime(0,w+d);
      o.connect(bp);bp.connect(lp);lp.connect(g);g.connect(pan(p));o.start(w);lfo.start(w);o.stop(w+d+0.05);lfo.stop(w+d+0.05);srcs.push(o,lfo)}
  }
  return {
    crash(){const w=ac.currentTime;noise(w,1.4,'lowpass',220,0.8,0,(g,t)=>{g.setValueAtTime(0.5,t);g.exponentialRampToValueAtTime(0.001,t+1.3)});
      noise(w,0.35,'highpass',1200,0.7,0,(g,t)=>{g.setValueAtTime(0.25,t);g.exponentialRampToValueAtTime(0.001,t+0.3)})},
    hush(on){out.gain.setValueAtTime(on?0:level,ac.currentTime)},
    stop(){const w=ac.currentTime;out.gain.setValueAtTime(0,w);for(const s of srcs){try{s.stop(w+0.02)}catch(e){}}setTimeout(()=>{try{out.disconnect()}catch(e){}},200)}
  };
}

/* ---------- the visit ---------- */
export function createGlitchPark(renderer,{audio,sfx}={}){
  let S=null,cur=null,spot=null;
  const size=new THREE.Vector2(),tmp=new THREE.Vector3();
  const ensure=()=>S||(S=build());
  function dress(mode){
    const B=mode==='burn',M=B?S.burn:S.calm;
    S.skyU.top.value.set(B?0x2a0a06:0x5a9ee6);S.skyU.low.value.set(B?0xff6a1a:0xd2eaf6);
    S.sc.fog.color.set(B?0x5a2210:0xcfe2ec);S.sc.fog.near=B?6:30;S.sc.fog.far=B?60:95;
    S.hemi.color.set(B?0xff7030:0xbfdcff);S.hemi.groundColor.set(B?0x2a0a00:0x4a6a2a);S.hemi.intensity=B?0.55:1.2;
    S.sun.color.set(B?0xff8040:0xfff1d6);S.sun.intensity=B?0.45:2.4;
    S.ground.material=M.ground;for(const p of S.paths)p.material=M.path;S.blanket.material=M.blanket;
    for(const T of S.trees){T.trunk.material=M.trunk;T.blobs.forEach((b,i)=>{b.material=B?S.burn.leaves:S.calm.leaves[i%4];b.scale.setScalar(b.userData.s)});T.fall=null;T.g.quaternion.identity()}
    for(const m of S.scorch)m.visible=B;
    for(const f of S.flames)f.sp.visible=B;
    for(const s of S.smoke)s.sp.visible=B;
    S.embers.visible=B;
    for(const l of S.lamps)l.material.emissiveIntensity=B?0:0.2;
    S.disc.visible=S.ball.visible=!B;
  }
  function place(mode){
    // where everyone starts; on fire they all break and run
    for(const p of S.people){
      if(p.role==='walk'){p.x=Math.cos(p.a)*p.lane;p.z=Math.sin(p.a)*p.lane}
      else{p.x=p.home[0];p.z=p.home[1]}
      const P=p.P;P.g.position.set(p.x,0,p.z);P.g.rotation.set(0,0,0);P.chest.rotation.set(0,0,0);P.head.rotation.set(0,0,0);P.mouth.scale.y=1;
      for(const A of[P.armL,P.armR]){A.sh.rotation.set(0,0,0);A.el.rotation.set(0,0,0)}
      for(const L of[P.legL,P.legR]){L.hip.rotation.set(0,0,0);L.knee.rotation.set(0,0,0)}
      if(mode==='burn'){p.run={tx:0,tz:0,spd:4+p.seed*1.8,fell:false};pickRun(p,true)}else p.run=null;
    }
  }
  function pickRun(p,first){const a=Math.random()*TAU,d=4+Math.random()*22;p.run.tx=Math.cos(a)*d;p.run.tz=Math.sin(a)*d;
    if(first&&cur){const dx=p.x-cur.WK.b.x,dz=p.z-cur.WK.b.z,l=Math.hypot(dx,dz)||1;if(Math.random()<0.5){p.run.tx=p.x+dx/l*20;p.run.tz=p.z+dz/l*20}}}
  const limbs=(P,ph,amp,knee)=>{for(const [L,s] of[[P.legL,1],[P.legR,-1]]){const w=Math.sin(ph)*s;L.hip.rotation.x=w*amp;L.knee.rotation.x=Math.max(0,-w)*amp*(knee||1.3)}};
  function animate(dt){
    const t=cur.t,B=cur.mode==='burn';
    for(const p of S.people){
      const P=p.P;p.ph+=dt;
      if(B){
        const R=p.run,dx=R.tx-p.x,dz=R.tz-p.z,d=Math.hypot(dx,dz);
        if(d<1)pickRun(p);
        const sp=R.spd;p.x+=dx/(d||1)*sp*dt;p.z+=dz/(d||1)*sp*dt;
        const yaw=Math.atan2(dx,dz);P.g.rotation.y+=(((yaw-P.g.rotation.y+Math.PI)%TAU+TAU)%TAU-Math.PI)*Math.min(1,dt*8);
        const ph=p.ph*11;limbs(P,ph,0.95,1.8);
        for(const [A,s] of[[P.armL,1],[P.armR,-1]]){A.sh.rotation.x=-2.5+Math.sin(ph*0.9+s)*0.55;A.sh.rotation.z=s*(0.35+Math.sin(ph*0.7)*0.2);A.el.rotation.x=-0.6+Math.sin(ph+s)*0.4}
        P.head.rotation.y=Math.sin(p.ph*7)*0.5;P.head.rotation.x=-0.25;P.mouth.scale.y=3.5;
        P.g.position.set(p.x,Math.abs(Math.sin(ph))*0.06,p.z);P.chest.rotation.x=0.25;
        continue;
      }
      P.mouth.scale.y=1;P.chest.rotation.x=0;P.head.rotation.x=0;
      if(p.role==='walk'){
        p.a+=p.dir*p.spd*dt;p.x=Math.cos(p.a)*p.lane;p.z=Math.sin(p.a)*p.lane;
        P.g.position.set(p.x,Math.abs(Math.sin(p.ph*5.2))*0.03,p.z);P.g.rotation.y=Math.atan2(-Math.sin(p.a)*p.dir,Math.cos(p.a)*p.dir);
        limbs(P,p.ph*5.2,0.45,0.9);P.armL.sh.rotation.x=Math.sin(p.ph*5.2)*0.4;P.armR.sh.rotation.x=-Math.sin(p.ph*5.2)*0.4;P.head.rotation.y=Math.sin(p.ph*0.7+p.seed*9)*0.4;
      }else if(p.role==='toss'||p.role==='kick'){
        const m=p.mate,per=p.role==='toss'?1.7:1.4,u=(t/per+(p.first?0:1))%2,mine=u<1;   // mine: it is flying from me to my mate
        P.g.rotation.y=Math.atan2(m.home[0]-p.home[0],m.home[1]-p.home[1]);
        const swing=mine?Math.max(0,1-u*4):0;
        if(p.role==='toss'){P.armR.sh.rotation.x=-0.4-swing*1.4;P.armR.sh.rotation.z=-0.6*swing;P.armL.sh.rotation.x=!mine&&u>1.75?-1.2:-0.1;limbs(P,0,0)}
        else{P.legR.hip.rotation.x=-swing*0.9;P.legR.knee.rotation.x=swing*0.4;P.legL.hip.rotation.x=0;P.legL.knee.rotation.x=0;P.armL.sh.rotation.x=0.3*swing;P.armR.sh.rotation.x=-0.3*swing}
        P.g.position.set(p.home[0],0,p.home[1]);
        if(p.first){const k=t/per%2,a=k<1?p:m,b=k<1?m:p,v=k%1;
          const x=a.home[0]+(b.home[0]-a.home[0])*v,z=a.home[1]+(b.home[1]-a.home[1])*v;
          if(p.role==='toss'){S.disc.position.set(x,1.35+Math.sin(v*Math.PI)*1.1,z);S.disc.rotation.set(0.15,t*14,0.1)}
          else{S.ball.position.set(x,0.16+Math.abs(Math.sin(v*Math.PI*2))*0.12,z);S.ball.rotation.x+=dt*9}}
      }else if(p.role==='sit'){
        P.g.position.set(p.home[0],-0.78,p.home[1]);P.g.rotation.y=p===S.people[S.people.length-1]?2.6:0.9;
        for(const L of[P.legL,P.legR]){L.hip.rotation.x=-1.5;L.knee.rotation.x=0.15}
        P.armL.sh.rotation.x=-0.3;P.armR.sh.rotation.x=-0.5+Math.sin(p.ph*1.3)*0.15;P.head.rotation.y=Math.sin(p.ph*0.9)*0.3;
      }
    }
    if(!B)return;
    // fire: the crowns burn down, two trees by you come down, flames lick and smoke climbs
    const px=cur.WK.b.x,pz=cur.WK.b.z;
    for(const T of S.trees){
      const k=clamp((t-T.delay)*T.rate,0,0.65);
      for(const b of T.blobs)b.scale.setScalar(b.userData.s*(1-k)*(1+Math.sin(t*9+T.ph+b.position.x)*0.03));
      if(T.fall){const u=ease((t-T.fall.at)/1.3);T.g.quaternion.setFromAxisAngle(T.fall.ax,u*1.45);if(u>=1&&!T.fall.hit){T.fall.hit=1;cur.snd?.crash()}}
    }
    S.burn.leaves.emissiveIntensity=0.5+Math.sin(t*13)*0.15+Math.sin(t*31)*0.1;
    for(const f of S.flames){
      const T=f.tree,fl=0.75+0.25*Math.sin(t*(11+f.ph)+f.ph)+0.12*Math.sin(t*27+f.ph*3);
      if(T){const w=tmp;if(f.b){f.b.getWorldPosition(w);w.y+=f.b.scale.x*0.6}else{w.set(T.x,0.5,T.z)}f.sp.position.copy(w)}
      else f.sp.position.set(f.x,f.s*0.75,f.z);
      const g=clamp((t-(T?T.delay*0.5:0))*1.5,0,1);f.sp.scale.set(f.s*0.8*fl*g,f.s*1.7*fl*g,1);f.sp.position.y+=Math.sin(t*6+f.ph)*0.06;
    }
    for(const s of S.smoke){s.t+=dt;if(s.t>s.life)s.t=0;const u=s.t/s.life,T=s.tree;s.sp.position.set(T.x+s.dx*u*6,T.h+1+u*16,T.z+u*2);s.sp.scale.setScalar(2+u*9);s.sp.material.opacity=0.75*Math.sin(u*Math.PI)}
    const pa=S.embers.geometry.attributes.position;
    for(let i=0;i<pa.count;i++){let y=pa.getY(i)+S.emberV[i]*dt;if(y>20)y=0;pa.setY(i,y);pa.setX(i,pa.getX(i)+Math.sin(t*2+i)*dt*0.6)}
    pa.needsUpdate=true;S.embers.position.set(px,0,pz);
    // the fire's light, flickering, on the fires nearest you
    S.fireLights.forEach((l,i)=>{const T=cur.near[i];if(!T)return l.intensity=0;l.position.set(T.x,T.h,T.z);l.intensity=90+Math.sin(t*(17+i*3))*30+Math.sin(t*41+i)*15});
  }
  function leave(){if(!cur)return;const b=cur.WK.b;spot={x:b.x,z:b.z,yaw:cur.yaw,pitch:cur.pitch};cur.snd?.stop();cur=null}
  return {
    get active(){return !!cur},get mode(){return cur&&cur.mode},
    // build the set ahead of time, while nobody is looking
    warm(){ensure();try{renderer.compileAsync(S.sc,S.cam).catch(()=>{})}catch(e){}},
    start(mode){
      ensure();if(cur)leave();
      const first=mode==='park'||!spot;
      const at=first?{x:0,z:PATH_R,yaw:0,pitch:-0.05}:spot;
      const collide=b=>{
        const d=Math.hypot(b.x,b.z);if(d>BOUND){b.x*=BOUND/d;b.z*=BOUND/d}
        for(const T of S.trees){if(T.fall)continue;const dx=b.x-T.x,dz=b.z-T.z,q=Math.hypot(dx,dz),m=0.6;if(q<m&&q>1e-4){b.x=T.x+dx/q*m;b.z=T.z+dz/q*m}}
      };
      cur={mode,t:0,yaw:at.yaw,pitch:at.pitch,WK:createRoomWalker({o:{sfx},eye:EYE,x:at.x,z:at.z,collide}),near:[]};
      dress(mode);place(mode);
      if(mode==='burn'){
        // the fires lit nearest you, and two trees close by that will come down
        const byD=[...S.trees].sort((a,b)=>Math.hypot(a.x-at.x,a.z-at.z)-Math.hypot(b.x-at.x,b.z-at.z));
        cur.near=byD.slice(0,4);
        byD.slice(0,2).forEach((T,i)=>{const ax=new THREE.Vector3(at.z-T.z,0,T.x-at.x).normalize();if(i)ax.negate();T.fall={at:1.6+i*1.4,ax,hit:0}});
      }
      const ac=audio&&audio();if(ac){try{cur.snd=makeSound(ac,mode,0.9)}catch(e){cur.snd=null}}
      animate(0);
    },
    step(dt,inp){
      if(!cur)return;
      cur.t+=dt;
      lookStep(cur,dt,inp.lx||0,inp.ly||0,1.2);
      cur.WK.step(dt,inp,cur.yaw);
      animate(dt);
    },
    look(dyaw,dpitch){if(cur)lookBy(cur,dyaw,dpitch,1.2)},
    hush(on){cur?.snd?.hush(on)},
    render(){
      if(!cur)return;
      const b=cur.WK.b;
      S.cam.position.set(b.x,EYE+b.y+bobY(b,cur.WK.scale),b.z);
      S.cam.rotation.set(cur.pitch,-cur.yaw,0,'YXZ');
      renderer.getSize(size);S.cam.aspect=size.x/Math.max(1,size.y);S.cam.updateProjectionMatrix();
      renderer.setRenderTarget(null);
      renderer.render(S.sc,S.cam);
    },
    // leave: remember where you stood, so the second visit puts you back on the same spot
    stop:()=>leave(),
    forget(){spot=null},
    // for tests
    get scene(){return S&&S.sc},get cast(){return S&&{people:S.people.map(p=>p.P.g),trees:S.trees.map(T=>T.g)}},get state(){return cur&&{t:cur.t,x:cur.WK.b.x,z:cur.WK.b.z,yaw:cur.yaw}},
  };
}
