// The Neon Run: a dark ride behind a strange door. You sit in a little cart that rolls itself along a lit track through a city that never
// closes, a jungle that glows and open space, under arches that flare as you pass (src/neon/sets.js), in time to the music. Aliens spring up
// beside the track as the cart comes near (src/assets/neon-kit.js). Shoot them with the laser
// gun mounted on the front of the cart (it swings to wherever you look; Use: E / click / X / tap; hold to keep firing) for points:
// little ones further off are worth more, the saucers that weave about more still. The stranded astronauts are friends, and cost you
// points. Near the end the cart stops in the big hall and a real alien rises out of a pit and hurls comets at you: shoot them out of
// the air (one that reaches you costs points), and shoot the alien itself until it falls (or it gives up and sinks away). Then the cart
// rolls on to the prize counter: the better the score, the better the prize (NEON_PRIZES), and Use steps you out through the exit.
// Everything is drawn from math at load time, and the course comes from the visit's seed, so a
// watcher rebuilds the same ride and follows the rider's snapshots (where the cart is, where they look, the score, what they hit).
// In a shared game, whoever opens the door pulls everyone else in with them (game.js sends the party and its seat order): the carts
// run as one train, NEON.gap apart, each rider in their own seat with their own blaster and their own score. A cutout shot down by
// anyone falls for everyone (first come, first scored), riders see each other's carts, aim and bolts, and the prize counter keeps a
// board of everyone's scores. o.neon carries the messages: party(), send(m), peers() (their aim and score) and take() (their events).
import * as THREE from 'three';
import {MOVE,lookStep} from './movement.js';
import {mulberry32} from './lib/rng.js';
import {HASH31,VNOISE3} from './lib/glsl.js';
import * as mats from './lib/materials.js';
import {buildSets,placeAt} from './neon/sets.js';
import {neonAlienModel,neonAstronautModel,neonSaucerModel,neonCartModel,neonRobotModel,blacklight} from './assets/neon-kit.js';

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
// a neon sign: glowing letters on black, with a halo
function neonSign(lines,{w=1024,h=256,col='#ff3ad6',glow='#ff7ae8',font='bold 120px "Trebuchet MS",sans-serif',sizes}={}){
  return canvasTex(w,h,(x)=>{x.fillStyle='#050208';x.fillRect(0,0,w,h);x.textAlign='center';x.textBaseline='middle';
    lines.forEach((ln,i)=>{const y=h*(i+0.5)/lines.length,c=Array.isArray(col)?col[i%col.length]:col;x.font=sizes?sizes[i]:font;
      x.shadowColor=Array.isArray(glow)?glow[i%glow.length]:glow;x.shadowBlur=28;x.fillStyle=c;x.fillText(ln,w/2,y);x.shadowBlur=8;x.fillText(ln,w/2,y);x.shadowBlur=0;x.fillStyle='#fff';x.globalAlpha=0.55;x.fillText(ln,w/2,y);x.globalAlpha=1})});
}

export function neonRideRoom({group,scene,cam,o,A,finish,onClear,seed=7}){
  const C=neonCourse(seed),{curve,L}=C;
  cam.fov=74;cam.near=0.05;cam.far=140;
  const prevBg=scene.background,prevFog=scene.fog;scene.background=new THREE.Color(0x05020c);scene.fog=new THREE.FogExp2(0x1a0630,0.03);
  const owned=[];const own=x=>{owned.push(x);return x};
  // shared through lib/materials.js; anything the ride recolors or fades later passes unique:true
  const basic=(c,extra={})=>own(mats.glow({color:c,toneMapped:false,...extra}));
  const std=(c,r=0.7,m=0,extra={})=>own(mats.metal({color:c,roughness:r,metalness:m,...extra}));
  // light: a violet black light from above, a warmer bounce from the floor, a lamp riding on the cart and one running ahead of it
  group.add(new THREE.HemisphereLight(0x8a6aff,0x5a1a5a,1.15));
  const key=new THREE.DirectionalLight(0xb8c8ff,0.8);key.position.set(-4,8,3);group.add(key);
  const cartLamp=new THREE.PointLight(0xa88aff,9,13,1.7),scout=new THREE.PointLight(0x2af0ff,14,15,1.7);group.add(cartLamp,scout);
  const sets=buildSets({group,C,seed,low:!!o.low,own});
  // the cart: a low tub with neon trim and a lap bar, a blaster on a post at the nose that swings to wherever its rider looks
  const makeCart=(trimCol=0xff3ad6)=>{const cart=neonCartModel({color:trimCol});cart.userData.tur=cart.userData.gun;group.add(cart);return cart};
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
  const dash=new THREE.Mesh(own(new THREE.PlaneGeometry(0.42,0.131)),own(new THREE.MeshBasicMaterial({map:board,toneMapped:false})));cart.userData.dash.add(dash);   // on the dash, low in the view looking ahead
  // your gun is the one on your cart; its muzzle flash, and the bolts
  const tur=cart.userData.tur,muzzle=new THREE.Mesh(own(new THREE.SphereGeometry(0.06,10,8)),basic(0xb6ff2a,{transparent:true,opacity:0,unique:true}));muzzle.position.copy(cart.userData.tip.position);tur.add(muzzle);
  const aimDir=(h,p)=>new THREE.Vector3(-Math.sin(h)*Math.cos(p),Math.sin(p),-Math.cos(h)*Math.cos(p));   // a heading and pitch as a direction
  const bolts=[];const boltGeo=own(new THREE.CylinderGeometry(0.02,0.02,1,8));boltGeo.rotateX(Math.PI/2);boltGeo.translate(0,0,0.5);   // lookAt turns +z to the target
  for(let i=0;i<4;i++){const b=new THREE.Mesh(boltGeo,basic(0xb6ff2a,{transparent:true,opacity:0,depthWrite:false,unique:true}));b.visible=false;group.add(b);bolts.push({m:b,t:0})}
  // bright splinters when something is hit
  const chipGeo=own(new THREE.TetrahedronGeometry(0.07)),chipMats=[0x39ff6e,0xff3ad6,0xb6ff2a,0x2af0ff].map(c=>basic(c)),chips=[];
  for(let i=0;i<40;i++){const m=new THREE.Mesh(chipGeo,chipMats[i%4]);m.visible=false;group.add(m);chips.push({m,v:new THREE.Vector3(),t:0})}
  // the points each hit scores, floating up from it
  const popTex=new Map(),pops=[];
  const popOf=v=>{if(!popTex.has(v))popTex.set(v,own(canvasTex(128,64,(x,w,h)=>{x.textAlign='center';x.textBaseline='middle';x.font='bold 46px "Trebuchet MS",sans-serif';const c=v<0?'#ff4a4a':'#ffef3a';x.shadowColor=c;x.shadowBlur=14;x.fillStyle=c;x.fillText((v>0?'+':'')+v,w/2,h/2)})));return popTex.get(v)};
  for(let i=0;i<6;i++){const s=new THREE.Sprite(own(new THREE.SpriteMaterial({transparent:true,depthWrite:false,toneMapped:false,fog:false})));s.visible=false;s.scale.set(0.8,0.4,1);group.add(s);pops.push({s,t:0})}
  // the ones to shoot: each waits flat in its hatch until the cart comes near, then springs up to face the track. `front` is what a shot has to
  // hit: a plane as big as the figure, never drawn
  const panels=[],planes={},hatchG=own(new THREE.RingGeometry(0.34,0.42,28)),hatchM=[0x39ff6e,0xff3ad6,0xb6ff2a,0x2af0ff,0xf4f6ff].map(c=>basic(c,{transparent:true,opacity:0.8,depthWrite:false,side:THREE.DoubleSide})),noShow=basic(0xffffff);
  const planeOf=(w,h)=>planes[w+'x'+h]??=own(new THREE.PlaneGeometry(w,h));
  for(const t of C.targets){
    const W=t.kind==='saucer'?1.15:t.kind==='astronaut'?0.95:1.05,H=t.kind==='saucer'?0.7:1.6;
    const u=t.s/L,p=curve.getPointAt(u),tg=curve.getTangentAt(u),rt=new THREE.Vector3(-tg.z,0,tg.x).normalize();
    const base=new THREE.Group();base.position.set(p.x+rt.x*t.side*t.off,t.h,p.z+rt.z*t.side*t.off);
    const look=new THREE.Vector3(p.x+tg.x*3,t.h,p.z+tg.z*3);base.lookAt(look);   // it faces the track, a little ahead
    const hinge=new THREE.Group();base.add(hinge);
    const front=new THREE.Mesh(planeOf(W,H),noShow);front.visible=false;front.position.y=H/2;hinge.add(front);
    const fig=t.kind==='saucer'?neonSaucerModel():t.kind==='astronaut'?neonAstronautModel():neonAlienModel({kind:t.art});if(t.kind==='saucer')fig.position.y=H/2;fig.userData.noAO=true;hinge.add(fig);
    if(t.kind!=='saucer'){const ring=new THREE.Mesh(hatchG,hatchM[t.kind==='astronaut'?4:t.art]);ring.rotation.x=-Math.PI/2;ring.position.y=0.03;base.add(ring)}
    base.visible=false;group.add(base);front.userData.t=t;
    panels.push({t,base,hinge,front,fig,up:0,hit:false,hp:t.hp||1,flip:0,gone:0,x0:base.position.clone(),rt:rt.clone().multiplyScalar(t.side)});
  }
  // the stations: the loading platform with the ride's marquee and the prize list, and the prize counter at the end, beside the exit
  const station=(u,dir)=>{const p=curve.getPointAt(u),t=curve.getTangentAt(u),rt=new THREE.Vector3(-t.z,0,t.x).normalize();return {p,t,rt,dir}};
  {const s=station(0.02),sg=new THREE.Group();sg.position.copy(s.p);sg.lookAt(s.p.clone().add(s.t));group.add(sg);
    const mq=new THREE.Mesh(own(new THREE.PlaneGeometry(6.4,1.6)),own(new THREE.MeshBasicMaterial({map:own(neonSign(['NEON RUN'],{col:'#ff3ad6',glow:'#ff7ae8',font:'bold 150px "Trebuchet MS",sans-serif'})),toneMapped:false})));
    mq.position.set(0,4.15,6.4);mq.rotation.y=Math.PI;sg.add(mq);
    const lines=['PRIZES'].concat(NEON_PRIZES.slice().reverse().map(q=>String(q.min).padStart(4,' ')+'  '+q.name.toUpperCase()));
    const pb=new THREE.Mesh(own(new THREE.PlaneGeometry(2.1,2.3)),own(new THREE.MeshBasicMaterial({map:own(neonSign(lines,{w:640,h:700,col:['#ffef3a','#2af0ff'],glow:['#ffa22a','#2af0ff'],sizes:['bold 70px "Trebuchet MS",sans-serif'].concat(Array(6).fill('bold 40px "Courier New",monospace')),font:''})),toneMapped:false})));
    pb.position.set(-3.5,1.75,2.6);pb.rotation.y=Math.atan2(3.2,-2.6);sg.add(pb);
    const plat=new THREE.Mesh(own(new THREE.BoxGeometry(2.4,0.4,6)),std(0x1a1028,0.8));plat.position.set(3.6,0.2,-1);sg.add(plat);
    const lip=new THREE.Mesh(own(new THREE.BoxGeometry(2.46,0.05,6.06)),basic(0xffa22a));lip.position.set(3.6,0.38,-1);sg.add(lip)}
  let counterDesk=null,robot=null;const endS=station(1),counter=new THREE.Group();counter.position.copy(endS.p);counter.lookAt(endS.p.clone().add(endS.t));group.add(counter);
  {const deskM=std(0x2a103a,0.5,0.2);
    const deskG=new THREE.Group();deskG.position.set(-1.7,0,2.9);deskG.rotation.y=Math.PI-0.45;counter.add(deskG);
    const desk=new THREE.Mesh(own(new THREE.BoxGeometry(2.2,1.0,0.7)),deskM);desk.position.set(0,0.5,0);deskG.add(desk);
    const top=new THREE.Mesh(own(new THREE.BoxGeometry(2.3,0.05,0.8)),basic(0x2af0ff));top.position.set(0,1.02,0);deskG.add(top);
    const sign=new THREE.Mesh(own(new THREE.PlaneGeometry(2.8,0.7)),own(new THREE.MeshBasicMaterial({map:own(neonSign(['PRIZE COUNTER'],{col:'#ffef3a',glow:'#ffa22a',font:'bold 110px "Trebuchet MS",sans-serif'})),toneMapped:false})));
    sign.position.set(0,2.95,-0.9);deskG.add(sign);
    const exitF=new THREE.Group();exitF.position.set(1.9,0,3.1);exitF.rotation.y=Math.PI+0.45;counter.add(exitF);
    const door=new THREE.Mesh(own(new THREE.BoxGeometry(1.1,2.2,0.08)),std(0x14101e,0.6));door.position.y=1.1;exitF.add(door);
    for(const s of[-1,1]){const j=new THREE.Mesh(own(new THREE.BoxGeometry(0.06,2.3,0.06)),basic(0xb6ff2a));j.position.set(s*0.6,1.15,0.04);exitF.add(j)}
    const ex=new THREE.Mesh(own(new THREE.PlaneGeometry(0.9,0.3)),own(new THREE.MeshBasicMaterial({map:own(neonSign(['EXIT'],{w:384,h:128,col:'#b6ff2a',glow:'#6aff2a',font:'bold 90px "Trebuchet MS",sans-serif'})),toneMapped:false})));ex.position.set(0,2.5,0.05);exitF.add(ex);
    const warm=new THREE.PointLight(0xffc27a,16,8,1.6);warm.position.set(0,2.2,1.1);deskG.add(warm);counterDesk=deskG;
    // the wall behind it: lit shelves with one of everything, in an arch of light, and the robot who hands them over
    const back=new THREE.Mesh(own(new THREE.PlaneGeometry(3.3,3.1)),std(0x1c0e36,0.5,0.1));back.position.set(0,1.55,-1.15);deskG.add(back);
    for(const y of [1.25,1.95]){const sh=new THREE.Mesh(own(new THREE.BoxGeometry(3.0,0.05,0.34)),basic(y<1.5?0xff3ad6:0x8a5aff));sh.position.set(0,y,-0.98);deskG.add(sh)}
    for(const s2 of [-1,1]){const j2=new THREE.Mesh(own(new THREE.CylinderGeometry(0.035,0.035,3.1,8)),basic(0x2af0ff));j2.position.set(s2*1.65,1.55,-1.1);deskG.add(j2)}
    robot=neonRobotModel();robot.position.set(0.72,0.12,-0.5);deskG.add(robot)}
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
  let shelfAt=0;const prizeModels=[...NEON_PRIZES,...NEON_PRIZES].map((q,n)=>{const i=n%NEON_PRIZES.length,g=new THREE.Group();g.visible=n>=NEON_PRIZES.length;if(g.visible){const k=shelfAt++;g.scale.setScalar(0.72);g.userData.shelf=[-1.15+(k%3)*1.15,k<3?1.28:1.98]}g.position.set(-0.45,1.05,0.05);counterDesk.add(g);
    if(i===0){const d=new THREE.Mesh(own(new THREE.CylinderGeometry(0.12,0.12,0.01,24)),basic(0xb6ff2a));d.rotation.x=Math.PI/2;d.position.y=0.15;g.add(d)}
    else if(i===1){const m=std(0x39ff6e,0.4);const b=new THREE.Mesh(own(new THREE.CapsuleGeometry(0.06,0.12,6,12)),m);b.position.y=0.12;g.add(b);const h=new THREE.Mesh(own(new THREE.SphereGeometry(0.09,16,12)),m);h.scale.y=1.2;h.position.y=0.32;g.add(h)}
    else if(i===2){const m=std(0xc0c4d0,0.3,0.8);const b=new THREE.Mesh(own(new THREE.CylinderGeometry(0.04,0.05,0.24,12)),m);b.rotation.z=Math.PI/2;b.position.y=0.18;g.add(b);const r=new THREE.Mesh(own(new THREE.TorusGeometry(0.06,0.01,6,16)),basic(0xff3ad6));r.position.set(0.14,0.18,0);g.add(r);const h=new THREE.Mesh(own(new THREE.BoxGeometry(0.05,0.12,0.04)),m);h.position.set(-0.06,0.1,0);g.add(h)}
    else if(i===3){const glass=new THREE.Mesh(own(new THREE.CylinderGeometry(0.07,0.11,0.4,20)),own(new THREE.MeshStandardMaterial({color:0xff6a2a,emissive:0xff3a0a,emissiveIntensity:1.2,transparent:true,opacity:0.8})));glass.position.y=0.3;g.add(glass);
      for(const y of[0.05,0.55]){const c=new THREE.Mesh(own(new THREE.CylinderGeometry(0.1,0.12,0.1,20)),std(0xc0a040,0.3,0.8));c.position.y=y;g.add(c)}}
    else if(i===4){const m=std(0x39ff6e,1);const b=new THREE.Mesh(own(new THREE.SphereGeometry(0.22,20,16)),m);b.position.y=0.24;g.add(b);
      for(const s of[-1,1]){const e=new THREE.Mesh(own(new THREE.SphereGeometry(0.06,12,10)),basic(0x111111));e.position.set(s*0.08,0.3,0.18);g.add(e);const a=new THREE.Mesh(own(new THREE.CylinderGeometry(0.01,0.01,0.2,6)),m);a.position.set(s*0.08,0.52,0);a.rotation.z=s*0.4;g.add(a)}}
    else{const gold=own(new THREE.MeshStandardMaterial({color:0xffd24a,metalness:1,roughness:0.2,emissive:0x8a5a00,emissiveIntensity:0.6}));const h=new THREE.Mesh(own(new THREE.SphereGeometry(0.3,28,12)),gold);h.scale.y=0.25;h.position.y=0.3;g.add(h);
      const d=new THREE.Mesh(own(new THREE.SphereGeometry(0.13,20,10,0,6.28,0,Math.PI/2)),own(new THREE.MeshStandardMaterial({color:0x7ae8ff,emissive:0x2af0ff,emissiveIntensity:1})));d.position.y=0.34;g.add(d)}
    if(g.userData.shelf)g.position.set(g.userData.shelf[0],g.userData.shelf[1],-0.95);
    return g});

  // ---- the finale: the big alien in its pit, and its comets
  const AL=C.alien,stopU=C.stop/L,stopP=curve.getPointAt(stopU),stopT=curve.getTangentAt(stopU),stopR=new THREE.Vector3(-stopT.z,0,stopT.x).normalize();
  const alien=new THREE.Group();{const p=curve.getPointAt(AL.s/L),t=curve.getTangentAt(AL.s/L),rt=new THREE.Vector3(-t.z,0,t.x).normalize();
    alien.position.set(p.x+rt.x*AL.side*AL.off,0,p.z+rt.z*AL.side*AL.off);group.add(alien);alien.lookAt(stopP.x,0,stopP.z)}   // +z faces the stopped train
  const pitRing=new THREE.Mesh(own(new THREE.TorusGeometry(1.9,0.07,8,48)),basic(0x39ff6e,{unique:true}));pitRing.rotation.x=Math.PI/2;pitRing.position.y=0.04;alien.add(pitRing);
  const pitHole=new THREE.Mesh(own(new THREE.CircleGeometry(1.85,40)),basic(0x000000));pitHole.rotation.x=-Math.PI/2;pitHole.position.y=0.02;alien.add(pitHole);
  const pitGlow=new THREE.PointLight(0x39ff6e,0,9,1.5);pitGlow.position.y=0.6;alien.add(pitGlow);
  const AB=new THREE.Group();AB.position.y=-8;alien.add(AB);   // the body, risen out of the pit or sunk down into it
  const hide={uHurt:{value:0},uT:{value:0}},skin=own(new THREE.MeshStandardMaterial({color:0x1fae5a,emissive:0x0c7a32,emissiveIntensity:0.55,roughness:0.38}));
  // its hide: mottled, with spots that light up in waves, and an edge that glows
  skin.onBeforeCompile=q=>{Object.assign(q.uniforms,hide);q.vertexShader='varying vec3 vHide;\n'+q.vertexShader.replace('#include <begin_vertex>','#include <begin_vertex>\nvHide=position*vec3(1.,1.,1.)+modelMatrix[3].xyz*.37;');
    q.fragmentShader='varying vec3 vHide;uniform float uHurt,uT;'+HASH31+VNOISE3+'\n'+q.fragmentShader.replace('#include <emissivemap_fragment>',`#include <emissivemap_fragment>
      {float m=vnoise3(vHide*2.6)*.6+vnoise3(vHide*6.)*.4;diffuseColor.rgb*=.55+.9*m;vec3 g=vHide*3.4,i=floor(g),f=fract(g)-.5;float h=hash31(i),d=length(f-(vec3(hash31(i+3.),hash31(i+7.),hash31(i+11.))-.5)*.5);
      float spot=step(.55,h)*smoothstep(.24,.10,d),wave=.5+.5*sin(uT*3.2-vHide.y*2.4+h*2.);totalEmissiveRadiance*=.4+.9*m;totalEmissiveRadiance+=mix(vec3(.75,1.,.12),vec3(.1,1.,.9),h)*spot*(.35+1.5*wave*wave);
      float e=1.-abs(dot(normalize(normal),normalize(vViewPosition)));totalEmissiveRadiance+=vec3(.25,1.,.55)*e*e*e*1.1+vec3(1.4,.3,.3)*uHurt;}`)};
  const belly=own(new THREE.MeshStandardMaterial({color:0x8a3aff,emissive:0x5a1ad0,emissiveIntensity:0.7,roughness:0.5})),
    hot=own(new THREE.MeshBasicMaterial({color:0xffef3a,toneMapped:false})),black=basic(0x050208),tooth=basic(0xf4f0e0);
  const torso=new THREE.Mesh(own(new THREE.CapsuleGeometry(0.95,2.1,8,20)),skin);torso.position.y=2.0;torso.scale.set(1.1,1,0.9);AB.add(torso);
  for(const y of[1.3,1.85,2.4]){const band=new THREE.Mesh(own(new THREE.TorusGeometry(1.0,0.07,8,32)),belly);band.rotation.x=Math.PI/2;band.position.y=y;band.scale.set(1.1,0.9,1);AB.add(band)}
  const neck=new THREE.Mesh(own(new THREE.CylinderGeometry(0.42,0.6,0.9,16)),skin);neck.position.y=3.55;AB.add(neck);
  const headG=new THREE.Group();headG.position.y=4.55;AB.add(headG);
  const head=new THREE.Mesh(own(new THREE.SphereGeometry(1.15,32,24)),skin);head.scale.set(1.25,1,1.08);headG.add(head);
  for(let i=0;i<5;i++){const sp=new THREE.Mesh(own(new THREE.ConeGeometry(0.16,0.55,8)),hot);const a=(i-2)*0.32;sp.position.set(Math.sin(a)*1.05,0.95*Math.cos(a)+0.1,0);sp.rotation.z=-a;headG.add(sp)}
  const eyes=[];for(const [x,y] of[[-0.62,0.12],[0.62,0.12],[-0.27,0.4],[0.27,0.4]]){const e=new THREE.Mesh(own(new THREE.SphereGeometry(0.27,20,14)),own(new THREE.MeshBasicMaterial({color:0xffef3a,toneMapped:false})));e.position.set(x,y,1.12-Math.abs(x)*0.28);headG.add(e);
    const pu=new THREE.Mesh(own(new THREE.SphereGeometry(0.13,14,10)),black);pu.position.set(x*0.96,y-0.02,1.12-Math.abs(x)*0.28+0.185);headG.add(pu);eyes.push(e)}
  const mouth=new THREE.Mesh(own(new THREE.SphereGeometry(0.5,20,12,0,Math.PI*2,Math.PI/2,Math.PI/2)),black);mouth.scale.set(1.45,0.95,0.5);mouth.position.set(0,-0.2,1.04);headG.add(mouth);
  for(let i=0;i<9;i++){const t=new THREE.Mesh(own(new THREE.ConeGeometry(0.07,0.2+0.1*(i%2),7)),tooth);t.rotation.x=Math.PI;t.position.set((i-4)*0.155,-0.29-0.05*(i%2),1.25-(i-4)**2*0.017);headG.add(t)}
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
      o.snd('neonCutout',{astro:t.kind==='astronaut'});
      if(t.kind==='boss'){o.snd('neonFanfare')}}
    const pp=pops.find(z=>z.t<=0)||pops[0];pp.s.material.map=popOf(v);pp.s.material.needsUpdate=true;pp.s.position.copy(pt);pp.t=1;pp.s.visible=true;
  }
  // a comet shot out of the air (local: by you, so it scores), or the alien hit (everyone's blows count against its health)
  function hitComet(K,local=true){
    if(K.gone||K.landed)return;K.gone=true;K.g.visible=false;for(const tm of K.tail)tm.visible=false;burst(K.g.position,K.col,14);
    if(!S.hits.includes(K.c.id))S.hits.push(K.c.id);
    if(local){S.score+=NEON_PTS.comet;sayBoard();o.snd('neonComet');
      const pp=pops.find(z=>z.t<=0)||pops[0];pp.s.material.map=popOf(NEON_PTS.comet);pp.s.material.needsUpdate=true;pp.s.position.copy(K.g.position);pp.t=1;pp.s.visible=true;
      if(party&&!A.watching)o.neon.send({k:'nrHit',id:K.c.id})}
  }
  function hitAlien(pt,local=true){
    if(AS.dead||AS.gone||AS.hp<=0)return;AS.hp--;AS.flash=0.15;burst(pt,0x39ff6e,6);
    if(local){S.score+=NEON_PTS.bossHit;sayBoard();o.snd('neonBossHit');if(party&&!A.watching)o.neon.send({k:'nrHit',id:9000})}
    if(AS.hp<=0){AS.dead=true;AS.endT=S.bt;S.score+=NEON_PTS.boss;sayBoard();   // it falls, and everyone on the train gets the bonus
      o.snd('neonBossDown');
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
    o.snd('neonShot');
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
          o.snd('neonStart')}
      }
      if(S.t>0.5&&S.t-dt<=0.5){o.snd('neonBell')}   // the bell
      if(S.bt>=0&&!S.bossDone){S.bt+=dt;if((AS.dead&&S.bt-AS.endT>3)||S.bt>NEON.bossFor){S.bossDone=true;if(!AS.dead&&!AS.gone){AS.gone=true;AS.endT=S.bt;o.say('The alien sinks back into its pit. The ride rolls on...',2.5)}}}
      if(!S.ended&&S.t>NEON.start){S.cd-=dt;if(press&&S.cd<=0){fire();S.holdT=0}else if(pressNow){S.holdT+=dt;if(S.holdT>=NEON.hold&&S.cd<=0){fire();S.holdT=0}}}
      if(S.ended&&press&&S.t-S.endT>1.2){finish({k:'win',why:'neonride',score:S.score,tier:S.tier,friendly:S.friendly,shots:S.shots,hits:S.hits.length});return}
      // the music: sixteenths, and what plays them changes with where you are
      if(S.t>NEON.start*0.4&&!S.ended){const fight=S.bt>=0&&!S.bossDone,i=Math.floor(S.t*(fight?8.4:7.4));if(i!==S.beat){S.beat=i;const w=placeAt(S.s,C.stop);o.snd('neonGroove',{i,z:w.indexOf(Math.max(...w)),fight,v:Math.min(1,(S.t-1)/3)})}}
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
    const roll=Math.min(1,S.v/NEON.speed),bob=(Math.sin(S.t*8.3)*0.006+Math.sin(S.t*3.1)*0.009)*roll;
    // lean into the bends
    const tn=curve.getTangentAt(Math.min(1,u+2.2/L)),bend=(tg.x*tn.z-tg.z*tn.x);S.lean=(S.lean||0)+(THREE.MathUtils.clamp(bend*-0.34,-0.09,0.09)*roll-(S.lean||0))*Math.min(1,dt*2.4);
    cam.position.set(p.x+tg.x*0.15,NEON.eye+0.1+bob,p.z+tg.z*0.15);
    const head=Math.atan2(-tg.x,-tg.z);
    if(S.shake>0){S.shake-=dt;cam.position.x+=(Math.random()-0.5)*S.shake*0.15;cam.position.y+=(Math.random()-0.5)*S.shake*0.15}
    cam.rotation.set(S.pitch,head-S.yaw,S.lean,'YXZ');cart.rotateZ(S.lean*1.3);cam.updateMatrixWorld();
    cartLamp.position.set(p.x+tg.x*2.6,3.1,p.z+tg.z*2.6);{const q=curve.getPointAt(Math.min(1,u+7/L));scout.position.set(q.x+Math.sin(S.t*0.7)*4,3,q.z+Math.cos(S.t*0.7)*2);scout.color.setHSL((S.t*0.06)%1,0.85,0.6)}
    {const fight=S.bt>=0&&!S.bossDone,f=(S.t*(fight?2.1:1.85))%1;sets.update(S.t,{s:S.s,beat:S.ended?0.25+0.2*Math.sin(S.t*2):Math.exp(-f*4.2)});scene.fog.color.copy(sets.fogAt(S.s))}
    robot.userData.pose(S.t,{cheer:S.ended?0.55+0.45*Math.sin(S.t*1.3):0});
    for(const r of others){const sk=THREE.MathUtils.clamp(S.s+(me-r.k)*NEON.gap,0,L),u2=sk/L,p2=curve.getPointAt(u2),t2=curve.getTangentAt(u2);
      r.cart.position.copy(p2);r.cart.lookAt(p2.clone().add(t2));r.cart.rotateY(Math.PI);
      r.fig.visible=r.seen;r.fig.rotation.y=-(r.yaw||0);r.aim.rotation.x=r.pitch||0;
      r.cart.updateMatrixWorld(true);const tu=r.cart.userData.tur,w=tu.getWorldPosition(new THREE.Vector3());tu.lookAt(w.addScaledVector(aimDir(Math.atan2(-t2.x,-t2.z)-(r.yaw||0),r.pitch||0),20))}
    // your gun swings to where you look (just where the middle of the view meets something, or far off), and kicks back as it fires
    {cart.updateMatrixWorld(true);ray.setFromCamera(ctr,cam);const aimAt=ray.ray.at(18,new THREE.Vector3());tur.position.set(0,1.0,-1.18);S.gun=S.gun?S.gun.lerp(aimAt,Math.min(1,dt*18)):aimAt.clone();tur.lookAt(S.gun);
      tur.translateZ(-Math.max(0,S.cd/NEON.cooldown)*0.07);tur.visible=!boarding()}
    muzzle.material.opacity=Math.max(0,muzzle.material.opacity-dt*10);
    for(const b of bolts)if(b.t>0){b.t-=dt;b.m.material.opacity=Math.max(0,b.t/0.12);if(b.t<=0)b.m.visible=false}
    for(const c of chips)if(c.t>0){c.t-=dt;c.v.y-=9.8*dt;c.m.position.addScaledVector(c.v,dt);c.m.rotation.x+=dt*9;c.m.rotation.z+=dt*7;if(c.m.position.y<0){c.m.position.y=0;c.v.set(0,0,0)}if(c.t<=0)c.m.visible=false}
    for(const pp of pops)if(pp.t>0){pp.t-=dt;pp.s.position.y+=dt*0.9;pp.s.material.opacity=Math.min(1,pp.t*2);if(pp.t<=0)pp.s.visible=false}
    // the cutouts flip up as the cart comes, sway a little, and fall back when hit or when the cart has gone by
    for(const P of panels){
      const d=P.t.s-S.s,want=!P.hit&&d<NEON.popAhead&&d>-NEON.stayBehind?1:0;
      const was=P.up;P.up=THREE.MathUtils.clamp(P.up+(want?3.5:-2.5)*dt,0,1);
      if(was===0&&P.up>0&&!A.watching&&Math.abs(d)<20)o.snd('neonPop');   // out of its hatch
      if(P.flip>0)P.flip=Math.max(0,P.flip-dt);
      // up with a spring in it; shot, it spins itself down to nothing
      const e=P.up<1?1-Math.pow(1-P.up,3)*Math.cos(P.up*7):1;P.gone=P.hit?Math.min(1,P.gone+dt*3.4):0;const k=P.gone;
      P.base.visible=(P.up>0.001||d<NEON.popAhead+6&&d>-6)&&k<1;if(!P.base.visible)continue;
      P.hinge.scale.set(Math.max(0.001,(0.4+0.6*e)*(1-k*k)),Math.max(0.001,e*(1-k*k)),Math.max(0.001,(0.4+0.6*e)*(1-k*k)));P.hinge.position.y=k*1.5*(1-k*0.6)+(P.flip>0?Math.sin(P.flip*40)*0.06:0);P.hinge.rotation.set(0,k*9,k*0.7);
      P.fig.userData.pose(S.t,{phase:P.t.ph});
      if(P.t.kind==='saucer'&&!P.hit)P.base.position.copy(P.x0).addScaledVector(P.rt,Math.sin(S.t*1.3+P.t.ph)*P.t.sw).setY(P.x0.y+Math.sin(S.t*2.7+P.t.ph)*0.16);
    }
    // the alien: rises out of its pit when the cart stops, winds up and hurls comets, flinches when hit, falls (or sinks away)
    {const bt=S.bt,on=bt>=0;
      const rise=on?THREE.MathUtils.clamp(bt/NEON.rise,0,1):0,down=AS.dead||AS.gone?THREE.MathUtils.clamp((bt-AS.endT)/2.4,0,1):0;
      AB.position.y=-8+8*(rise*rise*(3-2*rise))-8.5*down*down;AB.rotation.z=AS.dead?down*0.5:0;AB.visible=AB.position.y>-7.9;
      pitGlow.intensity=on?(down<1?6+2*Math.sin(S.t*7):0):1.2;pitRing.material.color.setHex(on&&down<1?0x7aff9a:0x1a8a3a);
      headG.rotation.y=Math.sin(S.t*0.9)*0.25;headG.rotation.x=AS.flash>0?-0.25:Math.sin(S.t*1.7)*0.05;
      if(AS.flash>0)AS.flash-=dt;hide.uHurt.value=AS.flash>0?1:0;hide.uT.value=S.t;for(const e of eyes)e.material.color.setHex(AS.flash>0?0xff3a3a:0xffef3a);
      for(const T2 of tents)T2.segs.forEach((m,j)=>{m.rotation.z=Math.sin(S.t*3+T2.a*2+j*0.7)*0.35;m.rotation.x=Math.cos(S.t*2.5+T2.a+j)*0.3});
      // each arm: wind up behind the head before its comet, swing forward to throw it
      for(const R of arms){let a=0.15;
        for(const K of comets){if(K.c.hand!==R.sx)continue;const d=bt-K.c.t;if(d>-0.95&&d<0.45){a=d<-0.15?THREE.MathUtils.lerp(0.15,2.7,Math.min(1,(d+0.95)/0.6)):THREE.MathUtils.lerp(2.7,-0.6,Math.min(1,(d+0.15)/0.6));break}}
        R.sh.rotation.x=-a;R.sh.rotation.z=R.sx*0.25;R.el.rotation.x=-Math.max(0,a-1.4)*0.6}
      if(on&&!S.bossDone&&bt>0.2&&bt-dt<=0.2){o.snd('neonBoss')}
      // the comets
      for(const K of comets){const d=bt-K.c.t,live=on&&!AS.dead&&!AS.gone&&!K.gone&&!K.landed&&d>-0.85;
        if(!live&&!(K.landed||K.gone)){K.g.visible=false;for(const tm of K.tail)tm.visible=false;continue}
        if(K.gone||K.landed)continue;
        K.g.visible=true;
        if(d<0){const R=arms.find(R=>R.sx===K.c.hand);R.hand.updateWorldMatrix(true,false);R.hand.getWorldPosition(K.g.position);for(const tm of K.tail)tm.visible=false;continue}   // glowing in its hand
        if(d<0.05&&!K.thrown){K.thrown=1;o.snd('neonThrow')}
        const k=d/NEON.flight;cometAt(K,k,K.g.position);K.core.rotation.x+=dt*6;K.core.rotation.y+=dt*4;
        K.tail.forEach((tm,j)=>{const kk=k-(j+1)*0.025;tm.visible=kk>0;if(kk>0)cometAt(K,kk,tm.position)});
        if(k>=1){K.landed=true;K.g.visible=false;for(const tm of K.tail)tm.visible=false;burst(K.to,K.col,16);   // it reaches the train
          if(K.seat===me&&!A.watching){S.score+=NEON_PTS.cometHit;sayBoard();o.hurtFx&&o.hurtFx();o.snd('neonCrash');S.shake=0.4;
            const pp=pops.find(z=>z.t<=0)||pops[0];pp.s.material.map=popOf(NEON_PTS.cometHit);pp.s.material.needsUpdate=true;pp.s.position.copy(K.to).add(stopT.clone().multiplyScalar(-1.2));pp.t=1;pp.s.visible=true}}}
      for(const z of sparks)if(z.t>0){z.t-=dt;z.v.y-=6*dt;z.m.position.addScaledVector(z.v,dt);z.m.material.opacity=Math.min(1,z.t*2);if(z.t<=0)z.m.visible=false}}
    for(const g of prizeModels)if(g.visible)g.rotation.y+=dt*1.2;
  };
  onClear(()=>{scene.background=prevBg;scene.fog=prevFog;for(const x of owned)x.dispose&&x.dispose();for(const b of bolts)b.m.material.dispose()});
  S.update(0,{});
  S.course=C;S.panels=panels;S.others=others;S.comets=comets;S.alien=AS;S.alienParts=alienHit;   // for the tests
  return S;
}
