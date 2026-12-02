// The Neon Run: a dark ride behind a strange door. You sit in a little cart that rolls itself along a track through a long, black
// ride building: painted walls that glow under the black light, a ceiling of steel trusses, neon tubes along the barriers and arches
// overhead, planets and a saucer hung on wires. Wooden alien cutouts flip up on hinges as the cart comes near. Shoot them with the laser
// gun mounted on the front of the cart (it swings to wherever you look; Use: E / click / X / tap; hold to keep firing) for points:
// little ones further off are worth more, the saucers that slide on wires more still. The painted astronauts are friends, and cost you
// points. Near the end the cart stops in the big hall and a real alien rises out of a pit and hurls comets at you: shoot them out of
// the air (one that reaches you costs points), and shoot the alien itself until it falls (or it gives up and sinks away). Then the cart
// rolls on to the prize counter: the better the score, the better the prize (NEON_PRIZES), and Use steps you out through the exit.
// Everything is drawn from math at load time (canvas art for the cutouts and signs), and the course comes from the visit's seed, so a
// watcher rebuilds the same ride and follows the rider's snapshots (where the cart is, where they look, the score, what they hit).
// In a shared game, whoever opens the door pulls everyone else in with them (game.js sends the party and its seat order): the carts
// run as one train, NEON.gap apart, each rider in their own seat with their own blaster and their own score. A cutout shot down by
// anyone falls for everyone (first come, first scored), riders see each other's carts, aim and bolts, and the prize counter keeps a
// board of everyone's scores. o.neon carries the messages: party(), send(m), peers() (their aim and score) and take() (their events).
import * as THREE from 'three';
import {MOVE,lookStep} from './movement.js';
import {mulberry32} from './lib/rng.js';
import * as mats from './lib/materials.js';

export const NEON={gap:2.7,speed:3.3,start:3,eye:1.22,barrier:2.05,popAhead:13,stayBehind:2.5,cooldown:0.2,hold:0.3,steps:24,step:9,
  wide:10,high:7,           // the ride building: half its width, and its height
  stop:27,bossFor:28,rise:2.6,alienHp:36,comets:16,flight:2.3};   // the finale: the cart stops this far before the end, for at most this long
// the prizes, from the least to the best: the highest one whose score you reach is yours
export const NEON_PRIZES=[
  {min:0,name:'Glow Sticker',gems:3},
  {min:140,name:'Rubber Alien',gems:10},
  {min:300,name:'Ray Gun Keychain',gems:15,flash:2},
  {min:480,name:'Lava Lamp',gems:25,flash:2,potion:2},
  {min:700,name:'Plush Martian',gems:40,flash:3,ward:1,potion:3},
  {min:940,name:'Golden Saucer',gems:60,flash:3,ward:1,potion:4,heart:1},
];
export const neonTier=score=>{let t=0;for(let i=0;i<NEON_PRIZES.length;i++)if(score>=NEON_PRIZES[i].min)t=i;return t};
// what each cutout is worth
export const NEON_PTS={alien:10,far:5,saucer:50,astronaut:-30,boss:100,bossHit:3,comet:15,cometHit:-20};   // boss: the big alien falls
const rng=seed=>mulberry32(seed>>>0||1);
// the course: the track's points, and the cutouts along it (s: metres along the track where it stands, side, how far off, what it is)
export function neonCourse(seed){
  const r=rng(seed),pts=[new THREE.Vector3(0,0,8),new THREE.Vector3(0,0,0)];let h=0,x=0,z=0;
  for(let i=1;i<=NEON.steps;i++){
    const last=i>NEON.steps-3;   // a straight run in to the prize counter
    if(!last)h=THREE.MathUtils.clamp(h+(r()-0.5)*1.1,-1.5,1.5);
    x+=Math.sin(h)*NEON.step;z-=Math.cos(h)*NEON.step;pts.push(new THREE.Vector3(x,0,z));
  }
  const curve=new THREE.CatmullRomCurve3(pts,false,'centripetal');curve.arcLengthDivisions=3000;
  const L=curve.getLength(),targets=[];let id=0;
  for(let s=16,i=0;s<L-22;s+=3.8+r()*1.4,i++){   // evenly enough that every course is worth about the same
    const k=r(),side=r()<0.5?-1:1;
    const kind=i%7===3?'saucer':k<0.14?'astronaut':'alien';
    const off=kind==='saucer'?3.2+r()*3:2.9+r()*4.8;
    targets.push({id:id++,s,side,off,kind,art:kind==='alien'?(r()*4)|0:0,h:kind==='saucer'?2.3+r()*0.9:0,sw:kind==='saucer'?1.2+r()*1.4:0,ph:r()*6.28});
    if(r()<0.22&&kind==='alien')targets.push({id:id++,s:s+0.6,side:-side,off:3+r()*3.5,kind:'alien',art:(r()*4)|0,h:0,sw:0,ph:r()*6.28});   // now and then a pair
  }
  // the finale: where the cart stops, where the alien rises (ahead and to one side), and its comets: when each is thrown, from which hand
  const stop=L-NEON.stop,alien={s:stop+10.5,side:r()<0.5?-1:1,off:4.6},comets=[];
  for(let i=0,t=3.2;i<NEON.comets;i++){comets.push({id:10000+i,t,hand:i%2?1:-1,dx:(r()-0.5)*0.5});t+=1.55-i*0.045}
  return {curve,L,targets:targets.filter(t=>t.s<stop-1.5),stop,alien,comets};
}
// the whole score you can get, for the tests: every alien far off, every saucer, the boss, no astronauts
export const neonMax=c=>c.targets.reduce((a,t)=>a+(t.kind==='alien'?NEON_PTS.alien+(t.off>6?NEON_PTS.far:0):t.kind==='saucer'?NEON_PTS.saucer:0),0)
  +c.comets.length*NEON_PTS.comet+NEON.alienHp*NEON_PTS.bossHit+NEON_PTS.boss;

function canvasTex(w,h,draw){
  const c=document.createElement('canvas');c.width=w;c.height=h;draw(c.getContext('2d'),w,h);
  const t=new THREE.CanvasTexture(c);t.colorSpace=THREE.SRGBColorSpace;t.anisotropy=4;return t;
}
// ---- the cutouts' paint: a plywood silhouette with a bold painted figure on the front (fluorescent paint that glows under the black light)
const ply=(x,w,h,shape)=>{   // the board: a pale wood silhouette with grain, then the shape's own outline
  x.save();shape();x.clip();x.fillStyle='#c79a62';x.fillRect(0,0,w,h);
  for(let i=0;i<70;i++){x.strokeStyle=`rgba(${110+((i*37)%40)},${70+((i*13)%30)},30,${0.15+((i*7)%10)/40})`;x.lineWidth=1+((i*5)%3);x.beginPath();const y=(i*13.7)%h;x.moveTo(0,y);x.bezierCurveTo(w*0.3,y+6,w*0.7,y-6,w,y+3);x.stroke()}
  x.restore();
};
const ART={
  // 0-3 aliens, 4 astronaut, 5 saucer, 6 the big one
  0:(x,w,h)=>{   // a gray: huge head, black almond eyes, thin body
    const sh=()=>{x.beginPath();x.ellipse(w/2,h*0.27,w*0.36,h*0.24,0,0,6.28);x.rect(w*0.42,h*0.48,w*0.16,h*0.08);x.ellipse(w/2,h*0.72,w*0.2,h*0.2,0,0,6.28);x.rect(w*0.18,h*0.6,w*0.64,h*0.06);x.rect(w*0.36,h*0.86,w*0.1,h*0.14);x.rect(w*0.54,h*0.86,w*0.1,h*0.14)};
    ply(x,w,h,sh);x.fillStyle='#39ff6e';x.beginPath();x.ellipse(w/2,h*0.27,w*0.33,h*0.21,0,0,6.28);x.fill();x.fillRect(w*0.44,h*0.48,w*0.12,h*0.08);
    x.beginPath();x.ellipse(w/2,h*0.72,w*0.17,h*0.17,0,0,6.28);x.fill();x.fillRect(w*0.2,h*0.61,w*0.6,h*0.04);x.fillRect(w*0.38,h*0.86,w*0.06,h*0.13);x.fillRect(w*0.56,h*0.86,w*0.06,h*0.13);
    x.fillStyle='#050505';for(const s of[-1,1]){x.beginPath();x.ellipse(w/2+s*w*0.14,h*0.29,w*0.1,h*0.05,s*0.5,0,6.28);x.fill()}
    x.fillStyle='#ffffff';for(const s of[-1,1]){x.beginPath();x.arc(w/2+s*w*0.12,h*0.28,w*0.02,0,6.28);x.fill()}
    x.strokeStyle='#0a3a14';x.lineWidth=3;x.beginPath();x.arc(w/2,h*0.38,w*0.06,0.2,2.9);x.stroke()},
  1:(x,w,h)=>{   // an octopus: round head, three eyes, wavy tentacles
    const sh=()=>{x.beginPath();x.arc(w/2,h*0.35,w*0.38,0,6.28);for(let i=0;i<5;i++)x.rect(w*(0.14+i*0.15),h*0.55,w*0.11,h*0.42)};
    ply(x,w,h,sh);x.fillStyle='#ff3ad6';x.beginPath();x.arc(w/2,h*0.35,w*0.35,0,6.28);x.fill();
    for(let i=0;i<5;i++){x.beginPath();x.moveTo(w*(0.16+i*0.15),h*0.55);for(let y=0;y<=8;y++)x.lineTo(w*(0.16+i*0.15)+Math.sin(y*1.3+i)*6,h*(0.55+y*0.05));x.lineTo(w*(0.23+i*0.15),h*0.95);x.lineTo(w*(0.23+i*0.15),h*0.55);x.fill()}
    x.fillStyle='#ffef3a';for(const [a,b,rr] of[[0.36,0.3,0.08],[0.64,0.3,0.08],[0.5,0.18,0.06]]){x.beginPath();x.arc(w*a,h*b,w*rr,0,6.28);x.fill()}
    x.fillStyle='#120012';for(const [a,b,rr] of[[0.36,0.31,0.04],[0.64,0.31,0.04],[0.5,0.19,0.03]]){x.beginPath();x.arc(w*a,h*b,w*rr,0,6.28);x.fill()}
    x.fillStyle='#ffd1f5';for(let i=0;i<7;i++){x.beginPath();x.arc(w*(0.3+((i*37)%40)/100),h*(0.42+((i*13)%10)/100),w*0.025,0,6.28);x.fill()}},
  2:(x,w,h)=>{   // a one-eyed blob on an antenna
    const sh=()=>{x.beginPath();x.ellipse(w/2,h*0.62,w*0.42,h*0.34,0,0,6.28);x.rect(w*0.47,h*0.1,w*0.06,h*0.2);x.arc(w/2,h*0.1,w*0.08,0,6.28)};
    ply(x,w,h,sh);x.fillStyle='#b6ff2a';x.beginPath();x.ellipse(w/2,h*0.63,w*0.39,h*0.31,0,0,6.28);x.fill();x.fillRect(w*0.48,h*0.12,w*0.04,h*0.2);
    x.fillStyle='#ff8a1a';x.beginPath();x.arc(w/2,h*0.1,w*0.06,0,6.28);x.fill();
    x.fillStyle='#fff';x.beginPath();x.arc(w/2,h*0.56,w*0.17,0,6.28);x.fill();x.fillStyle='#e0142a';x.beginPath();x.arc(w/2,h*0.57,w*0.09,0,6.28);x.fill();x.fillStyle='#000';x.beginPath();x.arc(w/2,h*0.57,w*0.045,0,6.28);x.fill();
    x.strokeStyle='#1c3a00';x.lineWidth=5;x.beginPath();x.arc(w/2,h*0.74,w*0.15,0.3,2.84);x.stroke();
    x.fillStyle='#fff';for(let i=0;i<4;i++)x.fillRect(w*(0.4+i*0.055),h*0.79,w*0.035,h*0.04)},
  3:(x,w,h)=>{   // a bug: four arms, mandibles, a striped body
    const sh=()=>{x.beginPath();x.ellipse(w/2,h*0.22,w*0.22,h*0.16,0,0,6.28);x.ellipse(w/2,h*0.62,w*0.24,h*0.32,0,0,6.28);x.rect(w*0.06,h*0.42,w*0.88,h*0.06);x.rect(w*0.1,h*0.58,w*0.8,h*0.06)};
    ply(x,w,h,sh);x.fillStyle='#2af0ff';x.beginPath();x.ellipse(w/2,h*0.22,w*0.2,h*0.14,0,0,6.28);x.fill();x.beginPath();x.ellipse(w/2,h*0.62,w*0.21,h*0.29,0,0,6.28);x.fill();
    x.fillRect(w*0.08,h*0.43,w*0.84,h*0.04);x.fillRect(w*0.12,h*0.59,w*0.76,h*0.04);
    x.fillStyle='#0a2a6a';for(let i=0;i<4;i++)x.fillRect(w*0.32,h*(0.47+i*0.09),w*0.36,h*0.035);
    x.fillStyle='#ff2a5a';for(const s of[-1,1]){x.beginPath();x.arc(w/2+s*w*0.09,h*0.2,w*0.05,0,6.28);x.fill()}
    x.strokeStyle='#ffffff';x.lineWidth=4;for(const s of[-1,1]){x.beginPath();x.moveTo(w/2+s*w*0.05,h*0.32);x.quadraticCurveTo(w/2+s*w*0.12,h*0.4,w/2+s*w*0.02,h*0.42);x.stroke()}},
  4:(x,w,h)=>{   // an astronaut, waving: a friend
    const sh=()=>{x.beginPath();x.arc(w/2,h*0.22,w*0.24,0,6.28);x.rect(w*0.24,h*0.4,w*0.52,h*0.36);x.rect(w*0.06,h*0.2,w*0.18,h*0.32);x.rect(w*0.76,h*0.42,w*0.16,h*0.3);x.rect(w*0.28,h*0.74,w*0.18,h*0.26);x.rect(w*0.54,h*0.74,w*0.18,h*0.26)};
    ply(x,w,h,sh);x.fillStyle='#f4f6fa';x.beginPath();x.arc(w/2,h*0.22,w*0.22,0,6.28);x.fill();x.fillRect(w*0.26,h*0.41,w*0.48,h*0.34);x.fillRect(w*0.08,h*0.21,w*0.14,h*0.3);x.fillRect(w*0.78,h*0.43,w*0.12,h*0.28);x.fillRect(w*0.3,h*0.75,w*0.14,h*0.24);x.fillRect(w*0.56,h*0.75,w*0.14,h*0.24);
    x.fillStyle='#ffb21a';x.beginPath();x.ellipse(w/2,h*0.22,w*0.15,h*0.09,0,0,6.28);x.fill();x.fillStyle='rgba(255,255,255,.7)';x.beginPath();x.ellipse(w*0.45,h*0.2,w*0.04,h*0.025,-0.5,0,6.28);x.fill();
    x.fillStyle='#2a6aff';x.fillRect(w*0.38,h*0.48,w*0.24,h*0.1);x.fillStyle='#ff3030';x.fillRect(w*0.42,h*0.5,w*0.05,h*0.06);
    x.fillStyle='#ff3030';x.fillRect(w*0.26,h*0.62,w*0.48,h*0.03)},
  5:(x,w,h)=>{   // a little saucer with a pilot
    const sh=()=>{x.beginPath();x.ellipse(w/2,h*0.6,w*0.48,h*0.2,0,0,6.28);x.arc(w/2,h*0.48,w*0.2,0,6.28)};
    ply(x,w,h,sh);x.fillStyle='#c7c9d6';x.beginPath();x.ellipse(w/2,h*0.6,w*0.46,h*0.18,0,0,6.28);x.fill();
    x.fillStyle='rgba(120,220,255,.9)';x.beginPath();x.arc(w/2,h*0.5,w*0.18,Math.PI,0);x.fill();x.fillStyle='#39ff6e';x.beginPath();x.arc(w/2,h*0.48,w*0.08,0,6.28);x.fill();
    x.fillStyle='#000';for(const s of[-1,1]){x.beginPath();x.ellipse(w/2+s*w*0.03,h*0.47,w*0.022,h*0.015,s*0.5,0,6.28);x.fill()}
    for(let i=0;i<6;i++){x.fillStyle=['#ff3ad6','#ffef3a','#2af0ff'][i%3];x.beginPath();x.arc(w*(0.14+i*0.144),h*0.64,w*0.03,0,6.28);x.fill()}},
  6:(x,w,h)=>{   // the big one: tall, four eyes, a crown of spikes
    const sh=()=>{x.beginPath();x.ellipse(w/2,h*0.3,w*0.4,h*0.24,0,0,6.28);for(let i=0;i<5;i++){x.moveTo(w*(0.2+i*0.15),h*0.1);x.lineTo(w*(0.25+i*0.15),0);x.lineTo(w*(0.3+i*0.15),h*0.1)}x.rect(w*0.2,h*0.5,w*0.6,h*0.5);x.rect(0,h*0.55,w,h*0.08)};
    ply(x,w,h,sh);x.fillStyle='#8a3aff';x.beginPath();x.ellipse(w/2,h*0.3,w*0.37,h*0.21,0,0,6.28);x.fill();x.fillRect(w*0.22,h*0.51,w*0.56,h*0.49);x.fillRect(w*0.02,h*0.56,w*0.96,h*0.06);
    x.fillStyle='#ffef3a';for(let i=0;i<5;i++){x.beginPath();x.moveTo(w*(0.21+i*0.15),h*0.11);x.lineTo(w*(0.25+i*0.15),h*0.02);x.lineTo(w*(0.29+i*0.15),h*0.11);x.fill()}
    x.fillStyle='#39ff6e';for(const [a,b] of[[0.36,0.26],[0.64,0.26],[0.42,0.36],[0.58,0.36]]){x.beginPath();x.arc(w*a,h*b,w*0.05,0,6.28);x.fill()}
    x.fillStyle='#000';for(const [a,b] of[[0.36,0.26],[0.64,0.26],[0.42,0.36],[0.58,0.36]]){x.beginPath();x.arc(w*a,h*b,w*0.022,0,6.28);x.fill()}
    x.fillStyle='#fff';for(let i=0;i<6;i++){x.beginPath();x.moveTo(w*(0.36+i*0.05),h*0.43);x.lineTo(w*(0.385+i*0.05),h*0.48);x.lineTo(w*(0.41+i*0.05),h*0.43);x.fill()}
    x.fillStyle='#ff3ad6';x.fillRect(w*0.3,h*0.66,w*0.4,h*0.05);x.fillRect(w*0.3,h*0.78,w*0.4,h*0.05)},
};
// the back of a board: the same silhouette, bare plywood with two battens
const backOf=front=>canvasTex(front.image.width,front.image.height,(x,w,h)=>{x.drawImage(front.image,0,0);x.globalCompositeOperation='source-in';x.fillStyle='#a77d4c';x.fillRect(0,0,w,h);
  for(let i=0;i<40;i++){x.strokeStyle=`rgba(80,50,20,${0.2+(i%4)/10})`;x.beginPath();const y=i*h/40;x.moveTo(0,y);x.bezierCurveTo(w*0.3,y+3,w*0.7,y-3,w,y+1);x.stroke()}
  x.fillStyle='#6a4a28';x.fillRect(0,h*0.35,w,h*0.05);x.fillRect(0,h*0.7,w,h*0.05)});
// a neon sign: glowing letters on black, with a halo
function neonSign(lines,{w=1024,h=256,col='#ff3ad6',glow='#ff7ae8',font='bold 120px "Trebuchet MS",sans-serif',sizes}={}){
  return canvasTex(w,h,(x)=>{x.fillStyle='#050208';x.fillRect(0,0,w,h);x.textAlign='center';x.textBaseline='middle';
    lines.forEach((ln,i)=>{const y=h*(i+0.5)/lines.length,c=Array.isArray(col)?col[i%col.length]:col;x.font=sizes?sizes[i]:font;
      x.shadowColor=Array.isArray(glow)?glow[i%glow.length]:glow;x.shadowBlur=28;x.fillStyle=c;x.fillText(ln,w/2,y);x.shadowBlur=8;x.fillText(ln,w/2,y);x.shadowBlur=0;x.fillStyle='#fff';x.globalAlpha=0.55;x.fillText(ln,w/2,y);x.globalAlpha=1})});
}

export function neonRideRoom({group,scene,cam,o,A,finish,onClear,seed=7}){
  const C=neonCourse(seed),{curve,L}=C;
  cam.fov=74;cam.near=0.05;cam.far=140;
  const prevBg=scene.background,prevFog=scene.fog;scene.background=new THREE.Color(0x010003);scene.fog=new THREE.FogExp2(0x020006,0.05);
  const owned=[];const own=x=>{owned.push(x);return x};
  // shared through lib/materials.js; anything the ride recolors or fades later passes unique:true
  const basic=(c,extra={})=>own(mats.glow({color:c,toneMapped:false,...extra}));
  const std=(c,r=0.7,m=0,extra={})=>own(mats.metal({color:c,roughness:r,metalness:m,...extra}));
  const NEONS=[0xff3ad6,0x2af0ff,0xb6ff2a,0xffa22a,0x8a5aff];
  // light: a dim violet black light, a cool lamp riding on the cart; the cutouts' paint and the painted walls glow by themselves
  group.add(new THREE.HemisphereLight(0x3a1a78,0x05020c,0.32));
  const cartLamp=new THREE.PointLight(0x8a6aff,3,9,1.8);group.add(cartLamp);
  // the track: sample it; the ride building follows it a little past both ends
  const N=Math.ceil(L/1.2),P=[],T=[],Rt=[];
  for(let i=0;i<=N;i++){const u=i/N;P.push(curve.getPointAt(u));const t=curve.getTangentAt(u);T.push(t);Rt.push(new THREE.Vector3(-t.z,0,t.x).normalize())}
  const BP=[],BR=[],BU=[];{const ext=6,dl=L/N;
    for(let k=ext;k>0;k--){BP.push(P[0].clone().addScaledVector(T[0],-k*dl));BR.push(Rt[0])}
    for(let i=0;i<=N;i++){BP.push(P[i]);BR.push(Rt[i])}
    for(let k=1;k<=ext;k++){BP.push(P[N].clone().addScaledVector(T[N],k*dl));BR.push(Rt[N])}
    let u=0;BU.push(0);for(let i=1;i<BP.length;i++){u+=BP[i].distanceTo(BP[i-1]);BU.push(u)}}
  // a strip along the path: from offset a at height ya to offset b at height yb; v runs 0..1 across, u in metres along / ul
  const strip=(PP,RR,UU,a,b,ya,yb,mat,ul=1)=>{const pos=[],uv=[],idx=[],n=PP.length-1;
    for(let i=0;i<=n;i++){const p=PP[i],r=RR[i];pos.push(p.x+r.x*a,ya,p.z+r.z*a,p.x+r.x*b,yb,p.z+r.z*b);uv.push(UU[i]/ul,0,UU[i]/ul,1);if(i<n){const k=i*2;idx.push(k,k+1,k+2,k+1,k+3,k+2)}}
    const g=own(new THREE.BufferGeometry());g.setAttribute('position',new THREE.Float32BufferAttribute(pos,3));g.setAttribute('uv',new THREE.Float32BufferAttribute(uv,2));g.setIndex(idx);g.computeVertexNormals();
    const m=new THREE.Mesh(g,mat);group.add(m);return m};
  const ribbon=(a,b,ya,yb,mat)=>strip(P,Rt,P.map((_,i)=>i*L/N),a,b,ya,yb,mat);
  // the building: walls painted black with fluorescent space murals, a black ceiling under steel trusses, a dark concrete floor
  {const r=rng(seed^0x3a11);
    const mural=own(canvasTex(1024,256,(x,w,h)=>{x.fillStyle='#030107';x.fillRect(0,0,w,h);
      for(let i=0;i<420;i++){x.fillStyle=['#ff3ad6','#2af0ff','#b6ff2a','#ffef3a','#ffffff'][i%5];x.globalAlpha=0.25+r()*0.6;const z=r()<0.9?1+r()*1.5:3+r()*2;x.fillRect(r()*w,r()*h,z,z)}x.globalAlpha=1;
      for(let k=0;k<4;k++){const cx=(k+0.5)*w/4+(r()-0.5)*60,cy=h*(0.3+r()*0.4),R=18+r()*34,c=['#ff3ad6','#2af0ff','#b6ff2a','#ffa22a'][k];
        x.strokeStyle=c;x.lineWidth=3;x.shadowColor=c;x.shadowBlur=10;x.beginPath();x.arc(cx,cy,R,0,6.28);x.stroke();
        for(let j=1;j<4;j++){x.globalAlpha=0.5;x.beginPath();x.arc(cx,cy,R,(j-0.5)*0.6,(j-0.5)*0.6+2.6);x.stroke()}x.globalAlpha=1;
        if(k%2===0){x.beginPath();x.ellipse(cx,cy,R*1.7,R*0.35,-0.3,0,6.28);x.stroke()}x.shadowBlur=0}
      for(let k=0;k<3;k++){const y=h*(0.15+r()*0.7),x0=r()*w;x.strokeStyle='#ffef3a';x.lineWidth=2;x.globalAlpha=0.6;x.beginPath();x.moveTo(x0,y);x.lineTo(x0-60,y+18);x.stroke();x.globalAlpha=1;x.fillStyle='#fff';x.beginPath();x.arc(x0,y,3,0,6.28);x.fill()}
      x.fillStyle='#2a0a3a';x.fillRect(0,h-14,w,14);x.fillStyle='#ff3ad6';x.fillRect(0,h-16,w,2)}));
    mural.wrapS=THREE.RepeatWrapping;
    const wallM=own(new THREE.MeshStandardMaterial({map:mural,emissiveMap:mural,emissive:0xffffff,emissiveIntensity:0.5,roughness:1,side:THREE.DoubleSide}));
    const dark=own(canvasTex(256,256,(x,w,h)=>{x.fillStyle='#07060a';x.fillRect(0,0,w,h);for(let i=0;i<900;i++){const v=6+r()*10;x.fillStyle=`rgb(${v},${v},${v+3})`;x.fillRect(r()*w,r()*h,2,2)}
      x.strokeStyle='#120a1e';x.lineWidth=3;x.strokeRect(0,0,w,h)}));dark.wrapS=dark.wrapT=THREE.RepeatWrapping;dark.repeat.set(1,6);
    const ceil=own(canvasTex(256,256,(x,w,h)=>{x.fillStyle='#020104';x.fillRect(0,0,w,h);for(let i=0;i<120;i++){x.fillStyle=['#c8b8ff','#2af0ff','#ff7ae8'][i%3];x.globalAlpha=0.3+r()*0.6;x.fillRect(r()*w,r()*h,1.5,1.5)}}));ceil.wrapS=ceil.wrapT=THREE.RepeatWrapping;ceil.repeat.set(1,4);
    for(const sd of[-1,1])strip(BP,BR,BU,sd*NEON.wide,sd*NEON.wide,0,NEON.high,wallM,16);
    // neon strips where the walls meet the floor and the ceiling, so the shape of the building reads in the dark
    for(const [sd,y,col,r2] of[[-1,0.06,0x2af0ff,0.03],[1,0.06,0xff3ad6,0.03],[-1,NEON.high-0.08,0x5a2aff,0.025],[1,NEON.high-0.08,0x5a2aff,0.025]]){
      const c=new THREE.CatmullRomCurve3(BP.map((p,i)=>new THREE.Vector3(p.x+BR[i].x*sd*(NEON.wide-0.06),y,p.z+BR[i].z*sd*(NEON.wide-0.06))));group.add(new THREE.Mesh(own(new THREE.TubeGeometry(c,BP.length,r2,5,false)),basic(col)))}
    strip(BP,BR,BU,-NEON.wide,NEON.wide,-0.02,-0.02,own(new THREE.MeshStandardMaterial({map:dark,roughness:0.95,color:0x9a90b0})),5);
    strip(BP,BR,BU,-NEON.wide,NEON.wide,NEON.high,NEON.high,own(new THREE.MeshStandardMaterial({map:ceil,emissiveMap:ceil,emissive:0xffffff,emissiveIntensity:0.5,roughness:1,side:THREE.DoubleSide})),5);
    for(const e of[0,BP.length-1]){const p=BP[e],cap=new THREE.Mesh(own(new THREE.PlaneGeometry(NEON.wide*2,NEON.high)),wallM);cap.position.set(p.x,NEON.high/2,p.z);   // the end walls
      cap.lookAt(p.clone().add(e?T[N]:T[0]).setY(NEON.high/2));group.add(cap)}
    // trusses across the ceiling, and a black-light tube under every third
    const steel=std(0x15141a,0.6,0.6),nT=Math.floor(L/5),tr=new THREE.InstancedMesh(own(new THREE.BoxGeometry(NEON.wide*2,0.32,0.22)),steel,nT*2),uvL=new THREE.InstancedMesh(own(new THREE.BoxGeometry(2.4,0.06,0.06)),basic(0x6a3aff),Math.ceil(nT/3)*2);
    const mtx=new THREE.Matrix4(),qq=new THREE.Quaternion(),one=new THREE.Vector3(1,1,1);let ti=0,li=0;
    for(let k=0;k<nT;k++){const u=(k*5+2)/L,p=curve.getPointAt(u),t=curve.getTangentAt(u);qq.setFromAxisAngle(new THREE.Vector3(0,1,0),Math.atan2(t.x,t.z));
      mtx.compose(new THREE.Vector3(p.x,NEON.high-0.2,p.z),qq,one);tr.setMatrixAt(ti++,mtx);mtx.compose(new THREE.Vector3(p.x,NEON.high-0.62,p.z),qq,new THREE.Vector3(1,0.4,0.6));tr.setMatrixAt(ti++,mtx);
      if(k%3===0)for(const o2 of[-4.5,4.5]){const rt=new THREE.Vector3(-t.z,0,t.x).normalize();mtx.compose(new THREE.Vector3(p.x+rt.x*o2,NEON.high-0.85,p.z+rt.z*o2),qq,one);uvL.setMatrixAt(li++,mtx)}}
    tr.count=ti;uvL.count=li;group.add(tr);group.add(uvL)}
  // the track bed, low barriers either side with neon tubes along the top, and neon arches every so often
  const bedMat=std(0x0c0714,0.95,0,{side:THREE.DoubleSide}),wallMat=std(0x120a22,0.85,0,{side:THREE.DoubleSide});
  ribbon(-1.1,1.1,0.0,0.0,bedMat);
  for(const s of[-1,1]){ribbon(s*NEON.barrier,s*NEON.barrier,0,0.78,wallMat);ribbon(s*NEON.barrier,s*(NEON.barrier+0.12),0.78,0.78,wallMat)}
  const tube=(off,y,r,col)=>{const c=new THREE.CatmullRomCurve3(P.map((p,i)=>new THREE.Vector3(p.x+Rt[i].x*off,y,p.z+Rt[i].z*off)));
    const m=new THREE.Mesh(own(new THREE.TubeGeometry(c,Math.ceil(N*0.8),r,5,false)),basic(col));group.add(m);return m};
  tube(-NEON.barrier,0.8,0.03,0x2af0ff);tube(NEON.barrier,0.8,0.03,0xff3ad6);
  tube(-0.42,0.05,0.025,0x8a5aff);tube(0.42,0.05,0.025,0x8a5aff);
  {const ag=own(new THREE.TorusGeometry(2.6,0.045,6,40,Math.PI));
    for(let s=10,i=0;s<C.stop-4;s+=13,i++){const u=s/L,p=curve.getPointAt(u),t=curve.getTangentAt(u);const m=new THREE.Mesh(ag,basic(NEONS[i%NEONS.length]));m.position.copy(p);m.lookAt(p.clone().add(t));group.add(m)}}
  // things hung on wires from the ceiling: two banded planets, one with a ring, and a saucer turning slowly with its lights chasing round
  const spin=[];let ufoBulbs=null;
  const wire=(x,y,z)=>{const h=NEON.high-y,w=new THREE.Mesh(own(new THREE.CylinderGeometry(0.008,0.008,h,4)),basic(0x3a3a48));w.position.set(x,y+h/2,z);group.add(w)};
  {const r=rng(seed^0xf1a7);
    for(let k=0;k<2;k++){const u=0.22+k*0.36,p=curve.getPointAt(u),rt=new THREE.Vector3(-curve.getTangentAt(u).z,0,curve.getTangentAt(u).x).normalize(),side=k?-1:1;
      const tex=canvasTex(256,128,(x,w,h)=>{const cs=k?['#2a0a6a','#ff3ad6','#5a1aa8','#ffa22a']:['#062a3a','#2af0ff','#0a5a6a','#b6ff2a'];for(let y=0;y<h;y+=8){x.fillStyle=cs[((y/8)|0)%cs.length];x.fillRect(0,y+Math.sin(y)*2,w,9)}});own(tex);
      const R=1.1+r()*0.4,pl=new THREE.Mesh(own(new THREE.SphereGeometry(R,32,20)),own(new THREE.MeshBasicMaterial({map:tex,toneMapped:false})));
      pl.position.set(p.x+rt.x*side*7.4,4.4,p.z+rt.z*side*7.4);pl.rotation.z=0.4;group.add(pl);spin.push([pl,0.15]);wire(pl.position.x,pl.position.y+R,pl.position.z);
      if(k===0){const ring=new THREE.Mesh(own(new THREE.TorusGeometry(R*1.75,0.05,6,48)),basic(0xb6ff2a));ring.position.copy(pl.position);ring.rotation.x=1.2;group.add(ring)}}
    const u=0.66,p=curve.getPointAt(u),t=curve.getTangentAt(u),rt=new THREE.Vector3(-t.z,0,t.x).normalize();
    const ufo=new THREE.Group();ufo.position.set(p.x+rt.x*6.6,4.6,p.z+rt.z*6.6);ufo.scale.setScalar(0.55);group.add(ufo);wire(ufo.position.x,4.9,ufo.position.z);
    const hull=new THREE.Mesh(own(new THREE.SphereGeometry(3,32,12)),std(0x8a8ca0,0.3,0.8));hull.scale.y=0.22;ufo.add(hull);
    const dome=new THREE.Mesh(own(new THREE.SphereGeometry(1.2,24,12,0,6.28,0,Math.PI/2)),own(new THREE.MeshStandardMaterial({color:0x7ae8ff,emissive:0x2af0ff,emissiveIntensity:0.8,transparent:true,opacity:0.75})));dome.position.y=0.4;ufo.add(dome);
    const bulbs=[];for(let i=0;i<14;i++){const a=i/14*6.28,b=new THREE.Mesh(own(new THREE.SphereGeometry(0.13,8,6)),basic(0xffef3a,{unique:true}));b.position.set(Math.cos(a)*2.85,0,Math.sin(a)*2.85);ufo.add(b);bulbs.push(b)}
    const beam=new THREE.Mesh(own(new THREE.ConeGeometry(2.2,4.2,24,1,true)),own(new THREE.MeshBasicMaterial({color:0x6affb0,transparent:true,opacity:0.1,side:THREE.DoubleSide,depthWrite:false,toneMapped:false})));beam.position.y=-2.2;ufo.add(beam);
    spin.push([ufo,0.25]);ufoBulbs=bulbs}
  // the cart: a low tub with neon trim, a padded safety bar in front of you, and a scoreboard on the dash
  const makeCart=(trimCol=0xff3ad6)=>{const cart=new THREE.Group();group.add(cart);
  {const body=std(0x1a0a2a,0.4,0.3),trim=basic(trimCol);
    const tub=new THREE.Mesh(own(new THREE.BoxGeometry(1.25,0.55,1.7)),body);tub.position.set(0,0.42,0.15);cart.add(tub);
    const nose=new THREE.Mesh(own(new THREE.CylinderGeometry(0.62,0.62,0.55,20,1,false,-Math.PI/2,Math.PI)),body);nose.rotation.y=Math.PI;nose.position.set(0,0.42,-0.7);cart.add(nose);
    for(const s of[-1,1]){const t=new THREE.Mesh(own(new THREE.BoxGeometry(0.04,0.04,1.75)),trim);t.position.set(s*0.63,0.71,0.15);cart.add(t)}
    const bar=new THREE.Mesh(own(new THREE.CylinderGeometry(0.06,0.06,1.05,12)),std(0x2a2a36,0.5,0.6));bar.rotation.z=Math.PI/2;bar.position.set(0,0.84,-0.3);cart.add(bar);
    const pad=new THREE.Mesh(own(new THREE.CylinderGeometry(0.085,0.085,0.6,14)),std(0x6a1a5a,0.9));pad.rotation.z=Math.PI/2;pad.position.set(0,0.84,-0.3);cart.add(pad);
    for(const s of[-1,1]){const arm=new THREE.Mesh(own(new THREE.BoxGeometry(0.05,0.2,0.05)),std(0x2a2a36,0.5,0.6));arm.position.set(s*0.52,0.74,-0.3);cart.add(arm)}
    // the laser gun, on a post at the front of the cart: it swings round to wherever its rider looks (built along +z, for lookAt)
    const post=new THREE.Mesh(own(new THREE.CylinderGeometry(0.05,0.08,0.3,12)),std(0x2a2a36,0.5,0.7));post.position.set(0,0.8,-0.98);cart.add(post);
    const tur=new THREE.Group();tur.position.set(0,0.97,-0.98);tur.scale.setScalar(0.8);cart.add(tur);
    {const shell=std(0x8a8aa6,0.28,0.85),dark=std(0x1a1a24,0.6,0.5),glow=basic(trimCol);
      const yoke=new THREE.Mesh(own(new THREE.TorusGeometry(0.1,0.018,8,20,Math.PI)),dark);yoke.rotation.z=Math.PI;yoke.position.y=0.0;tur.add(yoke);
      const bodyG=new THREE.Mesh(own(new THREE.BoxGeometry(0.17,0.13,0.4)),shell);bodyG.position.z=0.04;tur.add(bodyG);
      for(const sx of[-1,1]){const br=new THREE.Mesh(own(new THREE.CylinderGeometry(0.022,0.028,0.42,12)),dark);br.rotation.x=Math.PI/2;br.position.set(sx*0.045,0.01,0.42);tur.add(br);
        const tipR=new THREE.Mesh(own(new THREE.CylinderGeometry(0.03,0.03,0.03,12)),glow);tipR.rotation.x=Math.PI/2;tipR.position.set(sx*0.045,0.01,0.63);tur.add(tipR)}
      for(let i=0;i<3;i++){const coil=new THREE.Mesh(own(new THREE.TorusGeometry(0.085,0.012,6,20)),glow);coil.position.z=0.27+i*0.07;tur.add(coil)}
      const sight=new THREE.Mesh(own(new THREE.BoxGeometry(0.02,0.05,0.12)),dark);sight.position.set(0,0.09,0.12);tur.add(sight);
      const dot=new THREE.Mesh(own(new THREE.SphereGeometry(0.012,8,6)),basic(0xff2a2a));dot.position.set(0,0.12,0.15);tur.add(dot);
      for(const sx of[-1,1]){const gp=new THREE.Mesh(own(new THREE.CylinderGeometry(0.022,0.022,0.13,10)),std(0x1a0a2a,0.9));gp.rotation.z=Math.PI/2;gp.position.set(sx*0.15,-0.01,-0.15);tur.add(gp);
        const ga=new THREE.Mesh(own(new THREE.BoxGeometry(0.06,0.025,0.16)),dark);ga.position.set(sx*0.1,-0.01,-0.08);tur.add(ga)}
      const tip=new THREE.Object3D();tip.position.set(0,0.01,0.66);tur.add(tip);cart.userData.tur=tur;cart.userData.tip=tip}
    for(const s of[-1,1])for(const z of[-0.45,0.75]){const w=new THREE.Mesh(own(new THREE.CylinderGeometry(0.13,0.13,0.08,14)),std(0x0a0a0a,0.6));w.rotation.z=Math.PI/2;w.position.set(s*0.6,0.14,z);cart.add(w)}}
  return cart};
  const cart=makeCart();
  // the rest of the train: a cart for each other rider, with a glowing figure in their colour that turns to aim, and their name over it
  const party=o.neon?.party?.()||null,me=party?Math.max(0,party.me|0):0,riders=party?party.seats.length:1;
  const others=[];
  if(party)party.seats.forEach((q,k)=>{if(k===me)return;
    const col=new THREE.Color().setRGB(...(q.col||[0.5,0.8,1])),c=makeCart(col.getHex());
    const fig=new THREE.Group();fig.position.set(0,0.2,-0.05);c.add(fig);   // seated low, so their head stays under your line of sight
    const suit=own(new THREE.MeshStandardMaterial({color:col,emissive:col,emissiveIntensity:0.18,roughness:0.75}));
    const body=new THREE.Mesh(own(new THREE.CapsuleGeometry(0.17,0.3,6,12)),suit);body.position.y=0.45;fig.add(body);
    const head=new THREE.Mesh(own(new THREE.SphereGeometry(0.13,16,12)),suit);head.position.y=0.86;fig.add(head);
    const visor=new THREE.Mesh(own(new THREE.BoxGeometry(0.2,0.06,0.04)),basic(0xffffff));visor.position.set(0,0.88,-0.12);fig.add(visor);
    const aim=new THREE.Group();aim.position.set(0,0.62,0);fig.add(aim);
    for(const sx of[-1,1]){const a2=new THREE.Mesh(own(new THREE.CapsuleGeometry(0.045,0.3,4,8)),suit);a2.rotation.x=Math.PI/2.4;a2.position.set(sx*0.15,-0.05,-0.2);aim.add(a2)}   // both hands on the gun's grips
    const tip=c.userData.tip;
    const tag=new THREE.Sprite(own(new THREE.SpriteMaterial({map:own(neonSign([q.name||'Rider'],{w:512,h:128,col:'#'+col.getHexString(),glow:'#'+col.getHexString(),font:'bold 72px "Trebuchet MS",sans-serif'})),transparent:true,depthWrite:false,toneMapped:false,fog:false})));
    tag.scale.set(0.8,0.2,1);tag.position.y=1.22;fig.add(tag);
    others.push({k,id:q.id,name:q.name||'Rider',cart:c,fig,aim,tip,seen:false,sc:0});
  });
  const board=canvasTex(512,160,()=>{});own(board);const boardCv=board.image,bctx=boardCv.getContext('2d');
  const drawBoard=(top,big,col='#2af0ff')=>{const x=bctx,w=512,h=160;x.fillStyle='#04010a';x.fillRect(0,0,w,h);x.strokeStyle='#5a1aa8';x.lineWidth=6;x.strokeRect(3,3,w-6,h-6);
    x.textAlign='center';x.textBaseline='middle';x.font='bold 34px "Trebuchet MS",sans-serif';x.fillStyle='#ff7ae8';x.shadowColor='#ff3ad6';x.shadowBlur=14;x.fillText(top,w/2,38);
    x.font='bold 76px "Courier New",monospace';x.fillStyle=col;x.shadowColor=col;x.shadowBlur=20;x.fillText(big,w/2,106);x.shadowBlur=0;board.needsUpdate=true};
  const dash=new THREE.Mesh(own(new THREE.PlaneGeometry(0.36,0.112)),own(new THREE.MeshBasicMaterial({map:board,toneMapped:false})));dash.position.set(0,0.86,-0.88);dash.rotation.x=-0.5;cart.add(dash);   // on the nose, low in the view looking ahead
  // your gun is the one on your cart; its muzzle flash, and the bolts
  const tur=cart.userData.tur,muzzle=new THREE.Mesh(own(new THREE.SphereGeometry(0.06,10,8)),basic(0xb6ff2a,{transparent:true,opacity:0,unique:true}));muzzle.position.copy(cart.userData.tip.position);tur.add(muzzle);
  const aimDir=(h,p)=>new THREE.Vector3(-Math.sin(h)*Math.cos(p),Math.sin(p),-Math.cos(h)*Math.cos(p));   // a heading and pitch as a direction
  const bolts=[];const boltGeo=own(new THREE.CylinderGeometry(0.012,0.012,1,6));boltGeo.rotateX(Math.PI/2);boltGeo.translate(0,0,-0.5);
  for(let i=0;i<4;i++){const b=new THREE.Mesh(boltGeo,basic(0xb6ff2a,{transparent:true,opacity:0,depthWrite:false,unique:true}));b.visible=false;group.add(b);bolts.push({m:b,t:0})}
  // wood chips when a cutout is hit
  const chipGeo=own(new THREE.BoxGeometry(0.05,0.02,0.08)),chipMat=std(0xc79a62,0.8),chips=[];
  for(let i=0;i<40;i++){const m=new THREE.Mesh(chipGeo,chipMat);m.visible=false;group.add(m);chips.push({m,v:new THREE.Vector3(),t:0})}
  // the points each hit scores, floating up from it
  const popTex=new Map(),pops=[];
  const popOf=v=>{if(!popTex.has(v))popTex.set(v,own(canvasTex(128,64,(x,w,h)=>{x.textAlign='center';x.textBaseline='middle';x.font='bold 46px "Trebuchet MS",sans-serif';const c=v<0?'#ff4a4a':'#ffef3a';x.shadowColor=c;x.shadowBlur=14;x.fillStyle=c;x.fillText((v>0?'+':'')+v,w/2,h/2)})));return popTex.get(v)};
  for(let i=0;i<6;i++){const s=new THREE.Sprite(own(new THREE.SpriteMaterial({transparent:true,depthWrite:false,toneMapped:false,fog:false})));s.visible=false;s.scale.set(0.8,0.4,1);group.add(s);pops.push({s,t:0})}
  // the cutouts: a board on a hinge at its foot, lying back flat until the cart comes near, then flipping up to face the track
  const texArt={},matArt={};
  const artTex=k=>texArt[k]||(texArt[k]=own(canvasTex(k===5?256:192,k===5?160:k===6?320:288,(x,w,h)=>ART[k](x,w,h))));
  // one front and one back material per kind of board, shared by every board of that kind
  const artMats=k=>matArt[k]||(matArt[k]={front:own(new THREE.MeshStandardMaterial({map:artTex(k),emissiveMap:artTex(k),emissive:0xffffff,emissiveIntensity:0.7,roughness:0.85,alphaTest:0.5,side:THREE.FrontSide})),
    back:own(new THREE.MeshStandardMaterial({map:own(backOf(artTex(k))),roughness:0.9,alphaTest:0.5,side:THREE.BackSide}))});
  const panels=[];
  for(const t of C.targets){
    const art=t.kind==='astronaut'?4:t.kind==='saucer'?5:t.kind==='boss'?6:t.art,M=artMats(art);
    const W=t.kind==='saucer'?1.1:t.kind==='boss'?2.2:t.kind==='astronaut'?0.95:1.05,H=t.kind==='saucer'?0.7:t.kind==='boss'?3.2:1.6;
    const u=t.s/L,p=curve.getPointAt(u),tg=curve.getTangentAt(u),rt=new THREE.Vector3(-tg.z,0,tg.x).normalize();
    const base=new THREE.Group();base.position.set(p.x+rt.x*t.side*t.off,t.h,p.z+rt.z*t.side*t.off);
    const look=new THREE.Vector3(p.x+tg.x*3,t.h,p.z+tg.z*3);base.lookAt(look);   // it faces the track, a little ahead
    const hinge=new THREE.Group();base.add(hinge);
    const front=new THREE.Mesh(own(new THREE.PlaneGeometry(W,H)),M.front);
    front.position.y=H/2;hinge.add(front);
    const rear=new THREE.Mesh(front.geometry,M.back);rear.position.copy(front.position);hinge.add(rear);
    if(t.kind==='saucer'){const wire=new THREE.Mesh(own(new THREE.CylinderGeometry(0.006,0.006,6,4)),basic(0x6a6a7a));wire.position.y=3+H;base.add(wire)}
    else{const foot=new THREE.Mesh(own(new THREE.BoxGeometry(W*0.6,0.08,0.2)),std(0x3a2a1a,0.9));foot.position.y=0.04;base.add(foot)}
    hinge.rotation.x=-Math.PI/2;group.add(base);
    front.userData.t=t;
    panels.push({t,base,hinge,front,up:0,hit:false,hp:t.hp||1,flip:0,x0:base.position.clone(),rt:rt.clone().multiplyScalar(t.side)});
  }
  // the stations: the loading platform with the ride's marquee and the prize list, and the prize counter at the end, beside the exit
  const station=(u,dir)=>{const p=curve.getPointAt(u),t=curve.getTangentAt(u),rt=new THREE.Vector3(-t.z,0,t.x).normalize();return {p,t,rt,dir}};
  {const s=station(0.02),sg=new THREE.Group();sg.position.copy(s.p);sg.lookAt(s.p.clone().add(s.t));group.add(sg);
    const mq=new THREE.Mesh(own(new THREE.PlaneGeometry(4.2,1.05)),own(new THREE.MeshBasicMaterial({map:own(neonSign(['NEON RUN'],{col:'#ff3ad6',glow:'#ff7ae8',font:'bold 150px "Trebuchet MS",sans-serif'})),toneMapped:false})));
    mq.position.set(0,3.4,5);mq.rotation.y=Math.PI;sg.add(mq);
    const lines=['PRIZES'].concat(NEON_PRIZES.slice().reverse().map(q=>String(q.min).padStart(4,' ')+'  '+q.name.toUpperCase()));
    const pb=new THREE.Mesh(own(new THREE.PlaneGeometry(2.1,2.3)),own(new THREE.MeshBasicMaterial({map:own(neonSign(lines,{w:640,h:700,col:['#ffef3a','#2af0ff'],glow:['#ffa22a','#2af0ff'],sizes:['bold 70px "Trebuchet MS",sans-serif'].concat(Array(6).fill('bold 40px "Courier New",monospace')),font:''})),toneMapped:false})));
    pb.position.set(-3.2,1.7,2.6);pb.rotation.y=Math.atan2(3.2,-2.6);sg.add(pb);
    const plat=new THREE.Mesh(own(new THREE.BoxGeometry(2.4,0.4,6)),std(0x1a1028,0.8));plat.position.set(2.6,0.2,-1);sg.add(plat)}
  let counterDesk=null;const endS=station(1),counter=new THREE.Group();counter.position.copy(endS.p);counter.lookAt(endS.p.clone().add(endS.t));group.add(counter);
  {const deskM=std(0x2a103a,0.5,0.2);
    const deskG=new THREE.Group();deskG.position.set(-1.7,0,2.9);deskG.rotation.y=Math.PI-0.45;counter.add(deskG);
    const desk=new THREE.Mesh(own(new THREE.BoxGeometry(2.2,1.0,0.7)),deskM);desk.position.set(0,0.5,0);deskG.add(desk);
    const top=new THREE.Mesh(own(new THREE.BoxGeometry(2.3,0.05,0.8)),basic(0x2af0ff));top.position.set(0,1.02,0);deskG.add(top);
    const sign=new THREE.Mesh(own(new THREE.PlaneGeometry(2.8,0.7)),own(new THREE.MeshBasicMaterial({map:own(neonSign(['PRIZE COUNTER'],{col:'#ffef3a',glow:'#ffa22a',font:'bold 110px "Trebuchet MS",sans-serif'})),toneMapped:false})));
    sign.position.set(0,2.4,-0.3);deskG.add(sign);
    const exitF=new THREE.Group();exitF.position.set(1.9,0,3.1);exitF.rotation.y=Math.PI+0.45;counter.add(exitF);
    const door=new THREE.Mesh(own(new THREE.BoxGeometry(1.1,2.2,0.08)),std(0x14101e,0.6));door.position.y=1.1;exitF.add(door);
    for(const s of[-1,1]){const j=new THREE.Mesh(own(new THREE.BoxGeometry(0.06,2.3,0.06)),basic(0xb6ff2a));j.position.set(s*0.6,1.15,0.04);exitF.add(j)}
    const ex=new THREE.Mesh(own(new THREE.PlaneGeometry(0.9,0.3)),own(new THREE.MeshBasicMaterial({map:own(neonSign(['EXIT'],{w:384,h:128,col:'#b6ff2a',glow:'#6aff2a',font:'bold 90px "Trebuchet MS",sans-serif'})),toneMapped:false})));ex.position.set(0,2.5,0.05);exitF.add(ex);
    const warm=new THREE.PointLight(0xffc27a,6,7,1.6);warm.position.set(0,2.2,0.9);deskG.add(warm);counterDesk=deskG}
  // the prizes themselves, one built for each tier, shown on the counter when it is won
  // with company: a board over the counter with everyone's score, best first
  let drawLeaders=()=>{};
  if(party){const lt=own(canvasTex(512,384,()=>{})),lx=lt.image.getContext('2d');
    const lb=new THREE.Mesh(own(new THREE.PlaneGeometry(1.9,1.42)),own(new THREE.MeshBasicMaterial({map:lt,toneMapped:false})));lb.position.set(-1.9,2.5,0.25);lb.rotation.y=0.4;counterDesk.add(lb);
    drawLeaders=()=>{const rows=[{name:(party.seats[me]&&party.seats[me].name)||'You',sc:S.score,mine:1}].concat(others.map(r=>({name:r.name,sc:r.sc}))).sort((a,b)=>b.sc-a.sc);
      lx.fillStyle='#050208';lx.fillRect(0,0,512,384);lx.strokeStyle='#5a1aa8';lx.lineWidth=6;lx.strokeRect(3,3,506,378);lx.textBaseline='middle';
      lx.font='bold 44px "Trebuchet MS",sans-serif';lx.textAlign='center';lx.fillStyle='#2af0ff';lx.shadowColor='#2af0ff';lx.shadowBlur=14;lx.fillText('HIGH SCORES',256,42);
      rows.slice(0,8).forEach((r,i)=>{const y=96+i*36;lx.font='bold 30px "Courier New",monospace';lx.shadowColor=lx.fillStyle=r.mine?'#ffef3a':'#ff7ae8';
        lx.textAlign='left';lx.fillText((i+1)+'. '+String(r.name).slice(0,14).toUpperCase(),26,y);lx.textAlign='right';lx.fillText(String(Math.max(0,r.sc)).padStart(4,'0'),486,y)});
      lx.shadowBlur=0;lt.needsUpdate=true}}
  const prizeModels=NEON_PRIZES.map((q,i)=>{const g=new THREE.Group();g.visible=false;g.position.set(0,1.05,0);counterDesk.add(g);
    if(i===0){const d=new THREE.Mesh(own(new THREE.CylinderGeometry(0.12,0.12,0.01,24)),basic(0xb6ff2a));d.rotation.x=Math.PI/2;d.position.y=0.15;g.add(d)}
    else if(i===1){const m=std(0x39ff6e,0.4);const b=new THREE.Mesh(own(new THREE.CapsuleGeometry(0.06,0.12,6,12)),m);b.position.y=0.12;g.add(b);const h=new THREE.Mesh(own(new THREE.SphereGeometry(0.09,16,12)),m);h.scale.y=1.2;h.position.y=0.32;g.add(h)}
    else if(i===2){const m=std(0xc0c4d0,0.3,0.8);const b=new THREE.Mesh(own(new THREE.CylinderGeometry(0.04,0.05,0.24,12)),m);b.rotation.z=Math.PI/2;b.position.y=0.18;g.add(b);const r=new THREE.Mesh(own(new THREE.TorusGeometry(0.06,0.01,6,16)),basic(0xff3ad6));r.position.set(0.14,0.18,0);g.add(r);const h=new THREE.Mesh(own(new THREE.BoxGeometry(0.05,0.12,0.04)),m);h.position.set(-0.06,0.1,0);g.add(h)}
    else if(i===3){const glass=new THREE.Mesh(own(new THREE.CylinderGeometry(0.07,0.11,0.4,20)),own(new THREE.MeshStandardMaterial({color:0xff6a2a,emissive:0xff3a0a,emissiveIntensity:1.2,transparent:true,opacity:0.8})));glass.position.y=0.3;g.add(glass);
      for(const y of[0.05,0.55]){const c=new THREE.Mesh(own(new THREE.CylinderGeometry(0.1,0.12,0.1,20)),std(0xc0a040,0.3,0.8));c.position.y=y;g.add(c)}}
    else if(i===4){const m=std(0x39ff6e,1);const b=new THREE.Mesh(own(new THREE.SphereGeometry(0.22,20,16)),m);b.position.y=0.24;g.add(b);
      for(const s of[-1,1]){const e=new THREE.Mesh(own(new THREE.SphereGeometry(0.06,12,10)),basic(0x111111));e.position.set(s*0.08,0.3,0.18);g.add(e);const a=new THREE.Mesh(own(new THREE.CylinderGeometry(0.01,0.01,0.2,6)),m);a.position.set(s*0.08,0.52,0);a.rotation.z=s*0.4;g.add(a)}}
    else{const gold=own(new THREE.MeshStandardMaterial({color:0xffd24a,metalness:1,roughness:0.2,emissive:0x8a5a00,emissiveIntensity:0.6}));const h=new THREE.Mesh(own(new THREE.SphereGeometry(0.3,28,12)),gold);h.scale.y=0.25;h.position.y=0.3;g.add(h);
      const d=new THREE.Mesh(own(new THREE.SphereGeometry(0.13,20,10,0,6.28,0,Math.PI/2)),own(new THREE.MeshStandardMaterial({color:0x7ae8ff,emissive:0x2af0ff,emissiveIntensity:1})));d.position.y=0.34;g.add(d)}
    return g});

  // ---- the finale: the big alien in its pit, and its comets
  const AL=C.alien,stopU=C.stop/L,stopP=curve.getPointAt(stopU),stopT=curve.getTangentAt(stopU),stopR=new THREE.Vector3(-stopT.z,0,stopT.x).normalize();
  const alien=new THREE.Group();{const p=curve.getPointAt(AL.s/L),t=curve.getTangentAt(AL.s/L),rt=new THREE.Vector3(-t.z,0,t.x).normalize();
    alien.position.set(p.x+rt.x*AL.side*AL.off,0,p.z+rt.z*AL.side*AL.off);group.add(alien);alien.lookAt(stopP.x,0,stopP.z)}   // +z faces the stopped train
  const pitRing=new THREE.Mesh(own(new THREE.TorusGeometry(1.9,0.07,8,48)),basic(0x39ff6e,{unique:true}));pitRing.rotation.x=Math.PI/2;pitRing.position.y=0.04;alien.add(pitRing);
  const pitHole=new THREE.Mesh(own(new THREE.CircleGeometry(1.85,40)),basic(0x000000));pitHole.rotation.x=-Math.PI/2;pitHole.position.y=0.02;alien.add(pitHole);
  const pitGlow=new THREE.PointLight(0x39ff6e,0,9,1.5);pitGlow.position.y=0.6;alien.add(pitGlow);
  const AB=new THREE.Group();AB.position.y=-8;alien.add(AB);   // the body, risen out of the pit or sunk down into it
  const skin=own(new THREE.MeshStandardMaterial({color:0x2ad06a,emissive:0x0c7a32,emissiveIntensity:0.55,roughness:0.55})),
    belly=own(new THREE.MeshStandardMaterial({color:0x8a3aff,emissive:0x5a1ad0,emissiveIntensity:0.7,roughness:0.5})),
    hot=own(new THREE.MeshBasicMaterial({color:0xffef3a,toneMapped:false})),black=basic(0x050208),tooth=basic(0xf4f0e0);
  const torso=new THREE.Mesh(own(new THREE.CapsuleGeometry(0.95,2.1,8,20)),skin);torso.position.y=2.0;torso.scale.set(1.1,1,0.9);AB.add(torso);
  for(const y of[1.3,1.85,2.4]){const band=new THREE.Mesh(own(new THREE.TorusGeometry(1.0,0.07,8,32)),belly);band.rotation.x=Math.PI/2;band.position.y=y;band.scale.set(1.1,0.9,1);AB.add(band)}
  const neck=new THREE.Mesh(own(new THREE.CylinderGeometry(0.42,0.6,0.9,16)),skin);neck.position.y=3.55;AB.add(neck);
  const headG=new THREE.Group();headG.position.y=4.55;AB.add(headG);
  const head=new THREE.Mesh(own(new THREE.SphereGeometry(1.15,32,24)),skin);head.scale.set(1.25,1,1.08);headG.add(head);
  for(let i=0;i<5;i++){const sp=new THREE.Mesh(own(new THREE.ConeGeometry(0.16,0.55,8)),hot);const a=(i-2)*0.32;sp.position.set(Math.sin(a)*1.05,0.95*Math.cos(a)+0.1,0);sp.rotation.z=-a;headG.add(sp)}
  const eyes=[];for(const [x,y] of[[-0.5,0.25],[0.5,0.25],[-0.25,0.55],[0.25,0.55]]){const e=new THREE.Mesh(own(new THREE.SphereGeometry(0.2,16,12)),own(new THREE.MeshBasicMaterial({color:0xffef3a,toneMapped:false})));e.position.set(x,y,0.95);headG.add(e);
    const pu=new THREE.Mesh(own(new THREE.SphereGeometry(0.09,12,8)),black);pu.position.set(x,y,1.12);headG.add(pu);eyes.push(e)}
  const mouth=new THREE.Mesh(own(new THREE.SphereGeometry(0.5,20,12,0,Math.PI*2,Math.PI/2,Math.PI/2)),black);mouth.scale.set(1.2,0.7,0.5);mouth.position.set(0,-0.3,0.88);headG.add(mouth);
  for(let i=0;i<7;i++){const t=new THREE.Mesh(own(new THREE.ConeGeometry(0.05,0.16,6)),tooth);t.rotation.x=Math.PI;t.position.set((i-3)*0.13,-0.34,1.08-Math.abs(i-3)*0.03);headG.add(t)}
  for(const sx of[-1,1]){const an=new THREE.Mesh(own(new THREE.CylinderGeometry(0.03,0.03,1.0,6)),skin);an.position.set(sx*0.45,1.4,-0.1);an.rotation.z=-sx*0.35;headG.add(an);
    const bl=new THREE.Mesh(own(new THREE.SphereGeometry(0.13,12,8)),basic(0xff3ad6));bl.position.set(sx*0.63,1.88,-0.1);headG.add(bl)}
  const arms=[];for(const sx of[-1,1]){const sh=new THREE.Group();sh.position.set(sx*1.12,3.05,0);AB.add(sh);
    const up=new THREE.Mesh(own(new THREE.CapsuleGeometry(0.26,0.9,6,12)),skin);up.position.y=-0.6;sh.add(up);
    const el=new THREE.Group();el.position.y=-1.2;sh.add(el);const lo=new THREE.Mesh(own(new THREE.CapsuleGeometry(0.22,0.8,6,12)),skin);lo.position.y=-0.5;el.add(lo);
    const hand=new THREE.Group();hand.position.y=-1.05;el.add(hand);const palm=new THREE.Mesh(own(new THREE.SphereGeometry(0.3,14,10)),skin);hand.add(palm);
    for(let f=0;f<3;f++){const fg=new THREE.Mesh(own(new THREE.ConeGeometry(0.08,0.4,8)),skin);fg.position.set((f-1)*0.14,-0.3,0.08);fg.rotation.x=Math.PI;hand.add(fg)}
    arms.push({sh,el,hand,sx})}
  const tents=[];for(let k=0;k<7;k++){const a=k/7*Math.PI*2,g=new THREE.Group();g.position.set(Math.cos(a)*1.0,0.35,Math.sin(a)*0.9);AB.add(g);const segs=[];let par=g;
    for(let j=0;j<6;j++){const m=new THREE.Mesh(own(new THREE.SphereGeometry(0.24-j*0.03,10,8)),j%2?belly:skin);m.position.set(Math.cos(a)*0.28,-0.04,Math.sin(a)*0.28);par.add(m);segs.push(m);par=m}tents.push({a,segs})}
  const alienHit=[torso,head,...eyes];
  // comets: a hot core, a glow, a tail; a wider sphere you can hit
  const glowTex=own(canvasTex(64,64,(x,w,h)=>{const g=x.createRadialGradient(w/2,h/2,0,w/2,h/2,w/2);g.addColorStop(0,'rgba(255,255,255,1)');g.addColorStop(0.3,'rgba(255,255,255,.55)');g.addColorStop(1,'rgba(255,255,255,0)');x.fillStyle=g;x.fillRect(0,0,w,h)}));
  const riderN=party?party.seats.length:1;
  const comets=C.comets.map((c,i)=>{const col=i%2?0x2af0ff:0xffa22a,g=new THREE.Group();g.visible=false;group.add(g);
    const core=new THREE.Mesh(own(new THREE.IcosahedronGeometry(0.22,1)),basic(0xfff4d0));g.add(core);
    const halo=new THREE.Sprite(own(new THREE.SpriteMaterial({map:glowTex,color:col,transparent:true,depthWrite:false,blending:THREE.AdditiveBlending,toneMapped:false})));halo.scale.setScalar(1.3);g.add(halo);
    const hit=new THREE.Mesh(own(new THREE.SphereGeometry(0.55,10,8)),own(new THREE.MeshBasicMaterial({transparent:true,opacity:0,depthWrite:false})));g.add(hit);
    const tail=[];for(let j=0;j<7;j++){const tm=new THREE.Sprite(own(new THREE.SpriteMaterial({map:glowTex,color:col,transparent:true,opacity:0.7*(1-j/7),depthWrite:false,blending:THREE.AdditiveBlending,toneMapped:false})));tm.scale.setScalar(0.9-j*0.1);tm.visible=false;group.add(tm);tail.push(tm)}
    const seat=i%riderN,sk=C.stop-seat*NEON.gap,sp=curve.getPointAt(Math.max(0,sk)/L),sr=new THREE.Vector3(-curve.getTangentAt(Math.max(0,sk)/L).z,0,curve.getTangentAt(Math.max(0,sk)/L).x).normalize();
    const to=new THREE.Vector3(sp.x+sr.x*c.dx,1.05,sp.z+sr.z*c.dx);
    hit.userData.comet=c.id;
    return {c,g,core,hit,tail,col,seat,to,from:null,gone:false,landed:false}});
  const handAt=sx=>alien.localToWorld(new THREE.Vector3(sx*1.55,5.3,0.5));   // where a comet leaves the hand (the arm is raised then)
  const cometAt=(K,t,out)=>{const k=THREE.MathUtils.clamp(t,0,1);K.from=K.from||handAt(K.c.hand);return out.lerpVectors(K.from,K.to,k).setY(THREE.MathUtils.lerp(K.from.y,K.to.y,k)+2.4*Math.sin(Math.PI*k))};
  // sparks, for a comet shot down or landing
  const sparks=[];for(let i=0;i<36;i++){const m=new THREE.Sprite(own(new THREE.SpriteMaterial({map:glowTex,color:0xffffff,transparent:true,depthWrite:false,blending:THREE.AdditiveBlending,toneMapped:false})));m.visible=false;m.scale.setScalar(0.25);group.add(m);sparks.push({m,v:new THREE.Vector3(),t:0})}
  const burst=(pt,col,n=12)=>{for(let k=0,j=0;k<sparks.length&&j<n;k++)if(sparks[k].t<=0){const z=sparks[k];z.m.position.copy(pt);z.m.material.color.setHex(col);z.v.set((Math.random()-0.5)*6,Math.random()*4,(Math.random()-0.5)*6);z.t=0.6+Math.random()*0.3;z.m.visible=true;j++}};
  const AS={hp:NEON.alienHp+16*(riderN-1),dead:false,gone:false,flash:0,endT:-1,said:0};   // the alien's state; S.bt: seconds since the cart stopped for it (-1 before)
  const S={t:0,bt:-1,bossDone:false,s:Math.max(0,riders-1-me)*NEON.gap,v:0,yaw:0,pitch:-0.04,bloom:0.9,seed,score:0,hits:[],ended:false,endT:0,cd:0,holdT:0,shots:0,friendly:0,beat:0,tier:0};
  const boarding=()=>!!A.party()&&!party;
  S.aimed=()=>!S.ended&&!boarding();
  S.controlMode=()=>'walk';
  const ray=new THREE.Raycaster(),ctr=new THREE.Vector2(0,0),tmp=new THREE.Vector3(),q=new THREE.Quaternion();
  const sayBoard=()=>{if(S.ended){const p=NEON_PRIZES[S.tier];drawBoard('YOU WIN: '+p.name.toUpperCase(),String(Math.max(0,S.score)).padStart(4,'0'),'#ffef3a')}else drawBoard('NEON RUN · SCORE',String(Math.max(0,S.score)).padStart(4,'0'))};
  sayBoard();drawLeaders();
  function hitPanel(P,pt,local=true){
    if(P.hit)return;P.hp--;
    for(let k=0,n=0;k<chips.length&&n<8;k++)if(chips[k].t<=0){const c=chips[k];c.m.position.copy(pt);c.v.set((Math.random()-0.5)*3,1+Math.random()*2.5,(Math.random()-0.5)*3);c.t=1.2;c.m.visible=true;n++}
    if(P.hp>0){P.flip=0.25;if(local)o.tone(180,0.12,'square',0.06,0,-40);return}
    P.hit=true;S.hits.push(P.t.id);
    if(local&&party&&!A.watching)o.neon.send({k:'nrHit',id:P.t.id});
    const t=P.t,v=t.kind==='alien'?NEON_PTS.alien+(t.off>6?NEON_PTS.far:0):NEON_PTS[t.kind];
    if(local){S.score+=v;if(t.kind==='astronaut')S.friendly++;sayBoard();
      o.noise(0.08,0.25,1800,1.5);o.tone(t.kind==='astronaut'?140:520,0.12,t.kind==='astronaut'?'sawtooth':'triangle',0.07,0,t.kind==='astronaut'?-60:200);
      if(t.kind==='boss'){o.tone(392,0.15,'square',0.05,0.1);o.tone(523,0.15,'square',0.05,0.25);o.tone(784,0.3,'square',0.05,0.4)}}
    const pp=pops.find(z=>z.t<=0)||pops[0];pp.s.material.map=popOf(v);pp.s.material.needsUpdate=true;pp.s.position.copy(pt);pp.t=1;pp.s.visible=true;
  }
  // a comet shot out of the air (local: by you, so it scores), or the alien hit (everyone's blows count against its health)
  function hitComet(K,local=true){
    if(K.gone||K.landed)return;K.gone=true;K.g.visible=false;for(const tm of K.tail)tm.visible=false;burst(K.g.position,K.col,14);
    if(!S.hits.includes(K.c.id))S.hits.push(K.c.id);
    if(local){S.score+=NEON_PTS.comet;sayBoard();o.noise(0.25,0.2,2500,1);o.tone(880,0.12,'triangle',0.06,0,400);
      const pp=pops.find(z=>z.t<=0)||pops[0];pp.s.material.map=popOf(NEON_PTS.comet);pp.s.material.needsUpdate=true;pp.s.position.copy(K.g.position);pp.t=1;pp.s.visible=true;
      if(party&&!A.watching)o.neon.send({k:'nrHit',id:K.c.id})}
  }
  function hitAlien(pt,local=true){
    if(AS.dead||AS.gone||AS.hp<=0)return;AS.hp--;AS.flash=0.15;burst(pt,0x39ff6e,6);
    if(local){S.score+=NEON_PTS.bossHit;sayBoard();o.tone(140,0.15,'sawtooth',0.06,0,-60);o.noise(0.1,0.12,1200,1.5);if(party&&!A.watching)o.neon.send({k:'nrHit',id:9000})}
    if(AS.hp<=0){AS.dead=true;AS.endT=S.bt;S.score+=NEON_PTS.boss;sayBoard();   // it falls, and everyone on the train gets the bonus
      o.tone(90,1.4,'sawtooth',0.12,0,-60);o.noise(1.4,0.3,500,0.5);o.tone(392,0.15,'square',0.05,0.5);o.tone(523,0.15,'square',0.05,0.65);o.tone(784,0.4,'square',0.05,0.8);
      const pp=pops.find(z=>z.t<=0)||pops[0];pp.s.material.map=popOf(NEON_PTS.boss);pp.s.material.needsUpdate=true;pp.s.position.copy(pt);pp.t=1.5;pp.s.visible=true;o.say('The alien falls! +'+NEON_PTS.boss,2.5)}
  }
  function fire(){
    S.cd=NEON.cooldown;S.shots++;
    cam.updateMatrixWorld();ray.setFromCamera(ctr,cam);ray.far=40;
    const live=panels.filter(P=>P.up>0.8&&!P.hit).map(P=>P.front);
    for(const K of comets)if(K.g.visible&&!K.gone)live.push(K.hit);
    if(S.bt>NEON.rise*0.7&&!AS.dead&&!AS.gone)live.push(...alienHit);
    const hit=ray.intersectObjects(live,false)[0];
    const from=muzzle.getWorldPosition(new THREE.Vector3()),to=hit?hit.point:ray.ray.at(30,new THREE.Vector3());
    const b=bolts.find(z=>z.t<=0)||bolts[0];b.m.position.copy(from);b.m.lookAt(to);b.m.scale.set(1,1,from.distanceTo(to));b.t=0.12;b.m.visible=true;
    muzzle.material.opacity=1;
    o.tone(1400,0.09,'square',0.035,0,-1100);o.noise(0.05,0.05,5000,2);
    let id=-1;
    if(hit){const P=panels.find(P=>P.front===hit.object);
      if(P){hitPanel(P,hit.point);id=P.t.id}
      else if(hit.object.userData.comet){const K=comets.find(K=>K.c.id===hit.object.userData.comet);hitComet(K);id=K.c.id}
      else hitAlien(hit.point)}
    if(party&&!A.watching)o.neon.send({k:'nrShot',to:[+to.x.toFixed(2),+to.y.toFixed(2),+to.z.toFixed(2)],id});
  }
  // a bolt from someone else's blaster
  const boltFrom=(from,to)=>{const b=bolts.find(z=>z.t<=0)||bolts[0];b.m.position.copy(from);b.m.lookAt(to);b.m.scale.set(1,1,Math.max(0.01,from.distanceTo(to)));b.t=0.12;b.m.visible=true};
  S.tap=()=>false;
  S.snap=()=>({sd:seed,s:+S.s.toFixed(2),t:+S.t.toFixed(2),yaw:+S.yaw.toFixed(3),pitch:+S.pitch.toFixed(3),sc:S.score,h:S.hits.slice(-80),e:S.ended?1:0,bt:+S.bt.toFixed(2),ah:AS.hp,bd:S.bossDone?1:0});
  S.apply=qq=>{
    if(![qq.s,qq.yaw,qq.pitch].every(Number.isFinite))return;
    S.s=THREE.MathUtils.clamp(qq.s,0,L);S.yaw=qq.yaw;S.pitch=THREE.MathUtils.clamp(qq.pitch,-MOVE.roomPitch,MOVE.roomPitch);
    if(Number.isFinite(qq.sc)&&qq.sc!==S.score){S.score=qq.sc|0;sayBoard()}
    if(Array.isArray(qq.h))for(const id of qq.h){const P=panels.find(z=>z.t.id===id);if(P&&!P.hit){P.hp=1;hitPanel(P,P.front.getWorldPosition(tmp),false)}
      const K=comets.find(K=>K.c.id===id);if(K)hitComet(K,false)}
    if(Number.isFinite(qq.bt))S.bt=qq.bt;if(qq.bd)S.bossDone=true;
    if(Number.isFinite(qq.ah)&&qq.ah<AS.hp){AS.hp=qq.ah+1;hitAlien(alien.position.clone().setY(4),false)}
    if(qq.e&&!S.ended){S.ended=true;S.tier=neonTier(S.score);sayBoard();prizeModels[S.tier].visible=true}
  };
  S.update=(dt,input)=>{
    if(!boarding())S.t+=dt;
    const pressNow=!!input.press,press=pressNow&&!S.wasP;S.wasP=pressNow;
    if(!A.watching){
      lookStep(S,dt,input.lx||0,input.ly||0,MOVE.roomPitch);S.yaw=THREE.MathUtils.clamp(S.yaw,-2.5,2.5);
      // the cart: waits a moment at the platform (a bell), rolls the course, and eases to a stop at the prize counter
      if(S.t>NEON.start&&!S.ended){
        const end=(S.bossDone?L:C.stop)-me*NEON.gap,left=end-S.s,want=Math.min(NEON.speed,Math.sqrt(2*0.9*Math.max(0,left-0.4))+0.15);
        S.v+=THREE.MathUtils.clamp(want-S.v,-2*dt,1.2*dt);S.s=Math.min(end,S.s+S.v*dt);
        if(!S.bossDone&&left<0.5&&S.v<0.3&&S.bt<0){S.bt=0;o.say('Something stirs in the pit...',2)}
        if(S.bossDone&&left<0.5&&S.v<0.3){S.ended=true;S.endT=S.t;S.tier=neonTier(S.score);sayBoard();prizeModels[S.tier].visible=true;
          o.tone(523,0.18,'triangle',0.08);o.tone(659,0.18,'triangle',0.08,0.15);o.tone(784,0.18,'triangle',0.08,0.3);o.tone(1046,0.4,'triangle',0.08,0.45)}
      }
      if(S.t>0.5&&S.t-dt<=0.5){o.tone(880,0.4,'sine',0.06);o.tone(1320,0.6,'sine',0.04,0.05)}   // the bell
      if(S.bt>=0&&!S.bossDone){S.bt+=dt;if((AS.dead&&S.bt-AS.endT>3)||S.bt>NEON.bossFor){S.bossDone=true;if(!AS.dead&&!AS.gone){AS.gone=true;AS.endT=S.bt;o.say('The alien sinks back into its pit. The ride rolls on...',2.5)}}}
      if(!S.ended&&S.t>NEON.start){S.cd-=dt;if(press&&S.cd<=0){fire();S.holdT=0}else if(pressNow){S.holdT+=dt;if(S.holdT>=NEON.hold&&S.cd<=0){fire();S.holdT=0}}}
      if(S.ended&&press&&S.t-S.endT>1.2){finish({k:'win',why:'neonride',score:S.score,tier:S.tier,friendly:S.friendly,shots:S.shots,hits:S.hits.length});return}
      // a soft synth pulse while the cart rolls
      if(S.t>NEON.start&&!S.ended){const fight=S.bt>=0&&!S.bossDone,b=Math.floor(S.t*(fight?3.4:2.4));if(b!==S.beat){S.beat=b;const n=(fight?[98,98,117,87]:[110,110,131,98])[b%4];o.tone(n,0.18,'sawtooth',fight?0.03:0.018,0,-20);if(b%2)o.tone(n*4,0.08,'triangle',0.008);if(fight&&b%4===0)o.noise(0.1,0.05,1800,1)}}
    }
    if(party&&!A.watching){
      S.stT=(S.stT||0)-dt;if(S.stT<=0){S.stT=0.2;o.neon.send({k:'nrSt',y:+S.yaw.toFixed(2),p:+S.pitch.toFixed(2),sc:S.score,e:S.ended?1:0})}
      for(const ev of o.neon.take()){
        if(ev.k==='nrHit'){const P=panels.find(z=>z.t.id===ev.id);if(P&&!P.hit){P.hp=1;hitPanel(P,P.front.getWorldPosition(new THREE.Vector3()),false)}
          if(ev.id===9000)hitAlien(alien.position.clone().setY(4),false);else{const K=comets.find(K=>K.c.id===ev.id);if(K)hitComet(K,false)}}
        else if(ev.k==='nrShot'){const r=others.find(z=>z.id===ev.by);if(r&&Array.isArray(ev.to)&&ev.to.every(Number.isFinite)){r.fig.updateMatrixWorld(true);boltFrom(r.tip.getWorldPosition(new THREE.Vector3()),new THREE.Vector3(...ev.to));o.tone(1300,0.07,'square',0.012,0,-900)}}
      }
      const pe=o.neon.peers();
      for(const r of others){const q=pe.get(r.id);if(q){r.seen=true;r.sc=q.sc|0;r.yaw=q.y||0;r.pitch=q.p||0}}
      S.boardT=(S.boardT||0)-dt;if(S.boardT<=0){S.boardT=0.5;drawLeaders()}
    }
    o.hud(A.watching?'<small>'+(A.label||'')+'</small>':'');
    // place the cart and the camera on the track
    const u=S.s/L,p=curve.getPointAt(Math.min(1,u)),tg=curve.getTangentAt(Math.min(1,u));
    cart.position.copy(p);cart.lookAt(p.clone().add(tg));cart.rotateY(Math.PI);   // the tub's nose (-z) points along the track
    const bob=S.v>0.1?Math.sin(S.t*9)*0.008:0;
    cam.position.set(p.x+tg.x*0.15,NEON.eye+bob,p.z+tg.z*0.15);
    const head=Math.atan2(-tg.x,-tg.z);
    if(S.shake>0){S.shake-=dt;cam.position.x+=(Math.random()-0.5)*S.shake*0.15;cam.position.y+=(Math.random()-0.5)*S.shake*0.15}
    cam.rotation.set(S.pitch,head-S.yaw,0,'YXZ');cam.updateMatrixWorld();
    cartLamp.position.set(p.x+tg.x*2.5,2.4,p.z+tg.z*2.5);
    for(const r of others){const sk=THREE.MathUtils.clamp(S.s+(me-r.k)*NEON.gap,0,L),u2=sk/L,p2=curve.getPointAt(u2),t2=curve.getTangentAt(u2);
      r.cart.position.copy(p2);r.cart.lookAt(p2.clone().add(t2));r.cart.rotateY(Math.PI);
      r.fig.visible=r.seen;r.fig.rotation.y=-(r.yaw||0);r.aim.rotation.x=r.pitch||0;
      r.cart.updateMatrixWorld(true);const tu=r.cart.userData.tur,w=tu.getWorldPosition(new THREE.Vector3());tu.lookAt(w.addScaledVector(aimDir(Math.atan2(-t2.x,-t2.z)-(r.yaw||0),r.pitch||0),20))}
    // your gun swings to where you look (just where the middle of the view meets something, or far off), and kicks back as it fires
    {cart.updateMatrixWorld(true);ray.setFromCamera(ctr,cam);const aimAt=ray.ray.at(18,new THREE.Vector3());tur.position.set(0,0.97,-0.98);tur.lookAt(aimAt);
      tur.translateZ(-Math.max(0,S.cd/NEON.cooldown)*0.04);tur.visible=!boarding()}
    muzzle.material.opacity=Math.max(0,muzzle.material.opacity-dt*10);
    for(const b of bolts)if(b.t>0){b.t-=dt;b.m.material.opacity=Math.max(0,b.t/0.12);if(b.t<=0)b.m.visible=false}
    for(const c of chips)if(c.t>0){c.t-=dt;c.v.y-=9.8*dt;c.m.position.addScaledVector(c.v,dt);c.m.rotation.x+=dt*9;c.m.rotation.z+=dt*7;if(c.m.position.y<0){c.m.position.y=0;c.v.set(0,0,0)}if(c.t<=0)c.m.visible=false}
    for(const pp of pops)if(pp.t>0){pp.t-=dt;pp.s.position.y+=dt*0.9;pp.s.material.opacity=Math.min(1,pp.t*2);if(pp.t<=0)pp.s.visible=false}
    // the cutouts flip up as the cart comes, sway a little, and fall back when hit or when the cart has gone by
    for(const P of panels){
      const d=P.t.s-S.s,want=!P.hit&&d<NEON.popAhead&&d>-NEON.stayBehind?1:0;
      const was=P.up;P.up=THREE.MathUtils.clamp(P.up+(want?3.5:-2.5)*dt,0,1);
      if(was===0&&P.up>0&&!A.watching&&Math.abs(d)<20)o.noise(0.07,0.06,900,2);   // the clack of the hinge
      if(P.flip>0)P.flip=Math.max(0,P.flip-dt);
      const e=P.up<1?P.up*P.up*(3-2*P.up):1;
      P.hinge.rotation.x=-Math.PI/2*(1-e)+(P.hit?0:Math.sin(S.t*2+P.t.ph)*0.03)+(P.flip>0?Math.sin(P.flip*40)*0.15:0);
      P.base.visible=P.up>0.001||d<NEON.popAhead+6&&d>-6;
      if(P.t.kind==='saucer'&&!P.hit)P.base.position.copy(P.x0).addScaledVector(P.rt,Math.sin(S.t*1.3+P.t.ph)*P.t.sw);
    }
    // the alien: rises out of its pit when the cart stops, winds up and hurls comets, flinches when hit, falls (or sinks away)
    {const bt=S.bt,on=bt>=0;
      const rise=on?THREE.MathUtils.clamp(bt/NEON.rise,0,1):0,down=AS.dead||AS.gone?THREE.MathUtils.clamp((bt-AS.endT)/2.4,0,1):0;
      AB.position.y=-8+8*(rise*rise*(3-2*rise))-8.5*down*down;AB.rotation.z=AS.dead?down*0.5:0;AB.visible=AB.position.y>-7.9;
      pitGlow.intensity=on?(down<1?6+2*Math.sin(S.t*7):0):1.2;pitRing.material.color.setHex(on&&down<1?0x7aff9a:0x1a8a3a);
      headG.rotation.y=Math.sin(S.t*0.9)*0.25;headG.rotation.x=AS.flash>0?-0.25:Math.sin(S.t*1.7)*0.05;
      if(AS.flash>0)AS.flash-=dt;skin.emissiveIntensity=AS.flash>0?2.2:0.55;for(const e of eyes)e.material.color.setHex(AS.flash>0?0xff3a3a:0xffef3a);
      for(const T2 of tents)T2.segs.forEach((m,j)=>{m.rotation.z=Math.sin(S.t*3+T2.a*2+j*0.7)*0.35;m.rotation.x=Math.cos(S.t*2.5+T2.a+j)*0.3});
      // each arm: wind up behind the head before its comet, swing forward to throw it
      for(const R of arms){let a=0.15;
        for(const K of comets){if(K.c.hand!==R.sx)continue;const d=bt-K.c.t;if(d>-0.95&&d<0.45){a=d<-0.15?THREE.MathUtils.lerp(0.15,2.7,Math.min(1,(d+0.95)/0.6)):THREE.MathUtils.lerp(2.7,-0.6,Math.min(1,(d+0.15)/0.6));break}}
        R.sh.rotation.x=-a;R.sh.rotation.z=R.sx*0.25;R.el.rotation.x=-Math.max(0,a-1.4)*0.6}
      if(on&&!S.bossDone&&bt>0.2&&bt-dt<=0.2){o.tone(70,1.6,'sawtooth',0.1,0,-25);o.noise(1.8,0.2,400,0.5)}
      // the comets
      for(const K of comets){const d=bt-K.c.t,live=on&&!AS.dead&&!AS.gone&&!K.gone&&!K.landed&&d>-0.85;
        if(!live&&!(K.landed||K.gone)){K.g.visible=false;for(const tm of K.tail)tm.visible=false;continue}
        if(K.gone||K.landed)continue;
        K.g.visible=true;
        if(d<0){const R=arms.find(R=>R.sx===K.c.hand);R.hand.updateWorldMatrix(true,false);R.hand.getWorldPosition(K.g.position);for(const tm of K.tail)tm.visible=false;continue}   // glowing in its hand
        if(d<0.05&&!K.thrown){K.thrown=1;o.noise(0.4,0.08,600,1);o.tone(300,0.5,'sawtooth',0.03,0,-200)}
        const k=d/NEON.flight;cometAt(K,k,K.g.position);K.core.rotation.x+=dt*6;K.core.rotation.y+=dt*4;
        K.tail.forEach((tm,j)=>{const kk=k-(j+1)*0.025;tm.visible=kk>0;if(kk>0)cometAt(K,kk,tm.position)});
        if(k>=1){K.landed=true;K.g.visible=false;for(const tm of K.tail)tm.visible=false;burst(K.to,K.col,16);   // it reaches the train
          if(K.seat===me&&!A.watching){S.score+=NEON_PTS.cometHit;sayBoard();o.hurtFx&&o.hurtFx();o.noise(0.6,0.35,700,0.6);o.tone(60,0.5,'sine',0.25);S.shake=0.4;
            const pp=pops.find(z=>z.t<=0)||pops[0];pp.s.material.map=popOf(NEON_PTS.cometHit);pp.s.material.needsUpdate=true;pp.s.position.copy(K.to).add(stopT.clone().multiplyScalar(-1.2));pp.t=1;pp.s.visible=true}}}
      for(const z of sparks)if(z.t>0){z.t-=dt;z.v.y-=6*dt;z.m.position.addScaledVector(z.v,dt);z.m.material.opacity=Math.min(1,z.t*2);if(z.t<=0)z.m.visible=false}}
    for(const [m,k] of spin)m.rotation.y+=dt*k;
    if(ufoBulbs)ufoBulbs.forEach((b,i)=>b.material.color.setHex(((i+Math.floor(S.t*8))%3)?0x5a4a10:0xffef3a));
    for(const g of prizeModels)if(g.visible)g.rotation.y+=dt*1.2;
  };
  onClear(()=>{scene.background=prevBg;scene.fog=prevFog;for(const x of owned)x.dispose&&x.dispose();for(const b of bolts)b.m.material.dispose()});
  S.update(0,{});
  S.course=C;S.panels=panels;S.others=others;S.comets=comets;S.alien=AS;S.alienParts=alienHit;   // for the tests
  return S;
}
