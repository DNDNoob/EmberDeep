// A strange door into a dusty street in a busy desert market. A warning says this is a side quest that could take a while.
// Everything from the old tabletop app lives here for now: the crawler registry (a character sheet), the job board (quests),
// two merchants who remember you (chat, haggle with a Charisma roll, and a secret), a loot box stall (Dirt, Copper, Silver, Gold)
// and a pit for turn-based bouts. The rules are src/bazaar-rules.js; the models are src/assets/market.js; this file places and drives them.
// Each visitor runs their own copy of the street (the crawler is theirs and saved with the game); friends invited in walk it too.
import * as THREE from 'three';
import {MOVE,bobY,createRoomWalker,lookStep,crouchOffset} from './movement.js';
import {mulberry32} from './lib/rng.js';
import {clamp} from './lib/math.js';
import * as mats from './lib/materials.js';
import {batch} from './lib/batch.js';
import {ASSETS} from './assets/index.js';
import {speak,stopSpeaker} from './npc-voice.js';
import {STATS,RACES,JOBS,raceOf,jobOf,mod,fmtMod,rollStats,randomName,newCrawler,stat,maxHp,armorClass,gainXp,LEVEL_XP,MAX_LEVEL,
  BOXES,itemOf,rollLoot,stowItem,MERCHANTS,feelingOf,talk,QUESTS,questOf,questState,takeQuest,completeQuest,payQuest,
  startBout,boutAction,PERSONAS,TALK_TOPICS,npcAsk,cleanLine,npcHeard,npcFallback} from './bazaar-rules.js';

const EYE=1.6,HW=4.5,RAD=0.3;
// where the player may walk: the street, the plaza and the street to the gate (x0,x1,z0,z1)
const WALK=[[-HW,HW,-22.2,0.95],[-11,11,-40,-22],[-HW,HW,-54,-39.8]];
const PIT={x:6.5,z:-31,r:3.6,gap:0.42};          // the fighting ring; its gap faces the well (-x)
const WELL={x:0,z:-31,r:1.15};
const DOOR={x:0,z:1.2};
const SAND=[0xd9b98a,0xcfa673,0xe3c79a,0xc49a6c,0xdcc0a0,0xb88a5a,0xe8d2ae];
const SAVE_KEY='bazaar';
// text only, never inside an attribute: & < > alone, so the HUD's markup reads back the same and is not rebuilt every frame
const esc=s=>String(s).replace(/[&<>]/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;'}[c]));

function canvasTex(w,h,draw){
  const c=document.createElement('canvas');c.width=w;c.height=h;draw(c.getContext('2d'),w,h);
  const t=new THREE.CanvasTexture(c);t.colorSpace=THREE.SRGBColorSpace;t.anisotropy=4;return t;
}
// nearest point inside the walkable rectangles (shrunk by the body radius)
function insideWalk(x,z){
  let best=null,bd=1e9;
  for(const [x0,x1,z0,z1] of WALK){
    const px=clamp(x,x0+RAD,x1-RAD),pz=clamp(z,z0+RAD,z1-RAD),d=(px-x)**2+(pz-z)**2;
    if(d<bd){bd=d;best=[px,pz]}
    if(d===0)break;
  }
  return best;
}
const pushCircle=(b,cx,cz,r)=>{const dx=b.x-cx,dz=b.z-cz,d=Math.hypot(dx,dz);if(d<r&&d>1e-6){b.x=cx+dx/d*r;b.z=cz+dz/d*r}};
const pushBox=(b,[x0,x1,z0,z1])=>{
  if(b.x<x0-RAD||b.x>x1+RAD||b.z<z0-RAD||b.z>z1+RAD)return;
  const opts=[[x0-RAD-b.x,0],[x1+RAD-b.x,0],[0,z0-RAD-b.z],[0,z1+RAD-b.z]];
  let m=opts[0];for(const q of opts)if(Math.abs(q[0]+q[1])<Math.abs(m[0]+m[1]))m=q;
  b.x+=m[0];b.z+=m[1];
};
const inPitGap=a=>Math.abs(Math.atan2(Math.sin(a-Math.PI),Math.cos(a-Math.PI)))<PIT.gap;

export function bazaarRoom({group,scene,cam,o,A,finish,onClear,seed=7}){
  const rnd=mulberry32((seed>>>0)||7);
  const dice=mulberry32(((Math.random()*4294967296)>>>0)^seed);   // the rolls themselves are never the same twice
  cam.fov=72;cam.near=0.06;cam.far=260;
  const prevBg=scene.background;
  const skyCol=new THREE.Color(0xf0d5a6);
  scene.background=skyCol;scene.fog=new THREE.Fog(0xe8cfa0,38,170);
  group.add(new THREE.HemisphereLight(0xfff3da,0xa8804e,1.05));
  const sun=new THREE.DirectionalLight(0xfff0d0,2.3);sun.position.set(-30,60,18);group.add(sun);
  const sunDisc=new THREE.Mesh(new THREE.SphereGeometry(5,18,12),mats.glow({color:new THREE.Color(3,2.6,1.9),fog:false}));
  sunDisc.position.set(-60,120,36);group.add(sunDisc);

  /* ---------- ground ---------- */
  const sandTex=canvasTex(512,512,(c,w,h)=>{
    c.fillStyle='#d8b98a';c.fillRect(0,0,w,h);
    const r=mulberry32(11);
    for(let i=0;i<9000;i++){const v=r();c.fillStyle=v<0.5?'rgba(160,120,70,0.16)':'rgba(255,240,210,0.18)';c.fillRect(r()*w,r()*h,1+r()*2,1+r()*2)}
    c.strokeStyle='rgba(140,100,60,0.12)';c.lineWidth=3;
    for(let i=0;i<40;i++){c.beginPath();const y=r()*h;c.moveTo(0,y);c.bezierCurveTo(w*0.3,y+r()*20-10,w*0.6,y+r()*20-10,w,y);c.stroke()}
  });
  sandTex.wrapS=sandTex.wrapT=THREE.RepeatWrapping;sandTex.repeat.set(36,36);
  const ground=new THREE.Mesh(new THREE.PlaneGeometry(320,320),new THREE.MeshStandardMaterial({map:sandTex,roughness:1,color:0xffffff}));
  ground.rotation.x=-Math.PI/2;ground.position.z=-20;group.add(ground);

  /* ---------- the buildings: one merged mesh of mud-brick blocks ---------- */
  const town=batch(mats.painted({roughness:0.95}));
  const shade=(c,k)=>new THREE.Color(c).multiplyScalar(k).getHex();
  // a block from x0..x1, z0..z1, height h; face is the side that looks onto the street: 'px','nx','pz','nz'
  function block(x0,x1,z0,z1,h,face){
    const col=SAND[Math.floor(rnd()*SAND.length)],cx=(x0+x1)/2,cz=(z0+z1)/2,w=x1-x0,d=z1-z0;
    town.box(col,cx,h/2,cz,w,h,d);
    town.box(shade(col,0.86),cx,h+0.18,cz,w+0.12,0.36,d+0.12);                    // parapet
    if(rnd()<0.22&&w>3&&d>3)town.ellipsoid(shade(col,1.04),cx,h,cz,Math.min(w,d)*0.32,Math.min(w,d)*0.3,Math.min(w,d)*0.32);
    const along=face==='px'||face==='nx'?d:w,nf=face==='px'?[x1,0]:face==='nx'?[x0,0]:face==='pz'?[0,z1]:[0,z0];
    const at=(u,y,depth,sw,sh,c)=>{   // a box on the street face at offset u along it
      if(face==='px'||face==='nx')town.box(c,nf[0]+(face==='px'?depth/2:-depth/2),y,cz+u,depth,sh,sw);
      else town.box(c,cx+u,y,nf[1]+(face==='pz'?depth/2:-depth/2),sw,sh,depth);
    };
    const nWin=Math.max(1,Math.floor(along/2.4));
    for(let i=0;i<nWin;i++){const u=-along/2+(i+0.5)*along/nWin;
      if(h>4.4){at(u,h-1.6,0.06,0.62,0.9,0x2a1e16);at(u,h-2.1,0.14,0.8,0.08,shade(col,0.75))}
      if(rnd()<0.5)at(u,1.15,0.06,0.9,2.1,rnd()<0.5?0x2e2218:0x3a5a78);               // doorway, some painted blue
    }
    for(let i=0;i<Math.floor(along/0.9);i++)if(rnd()<0.7)at(-along/2+0.45+i*0.9,h-0.55,0.5,0.1,0.1,0x5b3f26);   // roof beams poking out
  }
  // the street's two sides
  const row=(x0,x1,z0,z1,face)=>{let z=z1;while(z>z0+0.5){const len=Math.min(z-z0,3.5+rnd()*3.5),h=4+rnd()*4.5;block(x0,x1,z-len,z,h,face);z-=len}};
  row(-HW-6,-HW,-22,1.3,'px');row(HW,HW+6,-22,1.3,'nx');
  row(-HW-6,-HW,-54,-40,'px');row(HW,HW+6,-54,-40,'nx');
  // the plaza's sides and corners
  row(-17,-11,-40,-22,'px');row(11,17,-40,-22,'nx');
  block(-11,-HW,-22,-17,5.5,'nz');block(HW,11,-22,-17,6.5,'nz');
  block(-11,-HW,-45,-40,6,'pz');block(HW,11,-45,-40,5,'pz');
  // the entrance wall behind the door, and the city gate at the far end
  town.box(SAND[2],0,3.2,1.8,HW*2+0.2,6.4,1.0);
  town.box(0x5b3f26,0,2.45,1.27,1.6,0.16,0.12);                               // lintel over the door
  for(const s of[-1,1]){town.box(SAND[3],s*(HW+1.2),5,-55,2.6,10,2.6);town.box(shade(SAND[3],0.85),s*(HW+1.2),10.2,-55,3,0.4,3)}
  town.box(SAND[3],0,8.6,-55,HW*2,2.2,1.8);
  town.box(0x2a1e16,0,7.4,-54.08,HW*1.4,0.25,0.05);
  // dunes far off, past the roofs
  const dunes=batch(mats.painted({roughness:1}));
  for(let i=0;i<26;i++){const a=rnd()*Math.PI*2,d=90+rnd()*70,s=20+rnd()*30;dunes.ellipsoid(SAND[Math.floor(rnd()*SAND.length)],Math.cos(a)*d,-2,-20+Math.sin(a)*d,s,6+rnd()*9,s*0.7,rnd()*3)}
  group.add(town.mesh(),dunes.mesh());
  // cloth strung across the street, and a few hanging lanterns
  const cloth=batch(mats.painted({roughness:0.9,side:THREE.DoubleSide}));
  const CLOTH=[0xb5442e,0x2a6fa8,0xe2b23c,0x7b3f8c,0x5f7d4e,0xf0e2c4];
  for(const z of[-2.5,-9,-15.5,-44,-50]){
    const c=CLOTH[Math.floor(rnd()*CLOTH.length)],y=4.4+rnd()*0.8,N=8;
    for(let i=0;i<N;i++){const x=-HW+(i+0.5)*HW*2/N,sag=Math.sin((i+0.5)/N*Math.PI)*0.5;cloth.box(i%2?c:CLOTH[5],x,y-sag,z,HW*2/N+0.02,0.03,1.4)}
  }
  for(const [x,z] of[[-2.6,-6],[2.6,-12.5],[-2.6,-19],[2.2,-42],[-2.2,-47.5]]){
    cloth.pipe(0x3a2a1c,[x,5.6,z],[x,4.2,z],0.012);cloth.ellipsoid(0xc89a3a,x,4.05,z,0.12,0.16,0.12);
  }
  group.add(cloth.mesh());
  const lanternGlow=batch(mats.glow({vertexColors:true}));
  for(const [x,z] of[[-2.6,-6],[2.6,-12.5],[-2.6,-19],[2.2,-42],[-2.2,-47.5]])lanternGlow.ellipsoid(0xffb860,x,4.02,z,0.07,0.09,0.07);
  group.add(lanternGlow.mesh());

  /* ---------- the door home ---------- */
  const doorLeaf=new THREE.Mesh(new THREE.BoxGeometry(1.2,2.3,0.08),mats.wood({color:0x2f5d7a,roughness:0.75}));
  doorLeaf.position.set(DOOR.x,1.15,1.28);group.add(doorLeaf);
  const knob=new THREE.Mesh(new THREE.SphereGeometry(0.045,10,8),mats.metal({color:0xc89a3a}));knob.position.set(0.42,1.1,1.22);group.add(knob);

  /* ---------- signs ---------- */
  function sign(text,w,h,x,y,z,ry,{bg='#5b3f26',fg='#f6e6c4',font='bold 64px Georgia'}={}){
    const t=canvasTex(512,Math.round(512*h/w),(c,W,H)=>{c.fillStyle=bg;c.fillRect(0,0,W,H);c.strokeStyle='rgba(0,0,0,0.35)';c.lineWidth=10;c.strokeRect(5,5,W-10,H-10);
      c.fillStyle=fg;c.textAlign='center';c.textBaseline='middle';c.font=font;let fs=parseInt(font.match(/(\d+)px/)[1]);
      while(c.measureText(text).width>W-40&&fs>14){fs-=2;c.font=font.replace(/\d+px/,fs+'px')}c.fillText(text,W/2,H/2+2)});
    const m=new THREE.Mesh(new THREE.PlaneGeometry(w,h),new THREE.MeshStandardMaterial({map:t,roughness:0.85}));
    m.position.set(x,y,z);m.rotation.y=ry;group.add(m);return m;
  }

  /* ---------- stalls and the people behind them ---------- */
  const stalls=[];   // collision boxes
  function stall(side,z,goods,width=2.6){
    const m=ASSETS['market-stall'].build({seed:Math.floor(rnd()*1000),goods,width});
    const x=side*3.62;m.position.set(x,0,z);m.rotation.y=side<0?Math.PI/2:-Math.PI/2;group.add(m);
    stalls.push([x-0.62,x+0.62,z-width/2,z+width/2]);
    return {x,z,side};
  }
  const folk=[];
  function person(opt,x,z,face){
    const g=ASSETS['market-person'].build(opt);g.position.set(x,0,z);g.rotation.y=face;group.add(g);
    const p={g,x,z,face,talk:0,attack:0,armUp:0,speed:0,...opt};folk.push(p);return p;
  }
  const regStall=stall(-1,-4,'ledger',2.2);
  const scribe=person({seed:3,robe:0x3d5a80,wrap:0xf3ecdc,beard:true},-4.35,-4,Math.PI/2);
  sign('CRAWLER REGISTRY',2.2,0.42,-2.72,2.9,-4,Math.PI/2);
  const rugStall=stall(1,-8,'rug',2.8);person({seed:21},4.35,-8,-Math.PI/2);
  const spice=stall(-1,-11,'spice',2.8);
  const ossi=person({seed:5,robe:0xb5442e,wrap:0xe2b23c,apron:0xefe6d2,beard:false},-4.35,-11,Math.PI/2);
  sign('OSSI\'S SPICES',2.4,0.42,-2.72,2.9,-11,Math.PI/2,{bg:'#7a2a1c'});
  const lamps=stall(1,-15,'lamp',2.8);
  const teb=person({seed:8,robe:0x5f7d4e,wrap:0xf5f1e6,beard:true,beardColor:0xd8d0c0},4.35,-15,-Math.PI/2);
  sign('TEB\'S LAMPS',2.4,0.42,2.72,2.9,-15,-Math.PI/2,{bg:'#2a4a6a'});
  const boxStall=stall(-1,-18.4,'none',2.6);
  const ketch=person({seed:13,robe:0x7b3f8c,wrap:0x1e1e22,beard:false},-4.35,-18.4,Math.PI/2);
  sign('LOOT BOXES',2.2,0.42,-2.72,2.9,-18.4,Math.PI/2,{bg:'#3a2a10',fg:'#ffd75a'});
  stall(1,-20.5,'pots',2.2);person({seed:34},4.35,-20.5,-Math.PI/2);
  stall(-1,-44,'pots',2.6);person({seed:41},-4.35,-44,Math.PI/2);
  stall(1,-48,'spice',2.6);person({seed:55},4.35,-48,-Math.PI/2);
  // the loot boxes on Ketch's counter, one per tier
  const lootBoxes=BOXES.map((bx,i)=>{
    const m=ASSETS['loot-box'].build({variant:i});m.position.set(-3.4,0.96,-18.4-0.9+i*0.6);m.rotation.y=Math.PI/2;group.add(m);
    return {m,open:0,t:0};
  });
  // the job board on the wall across from the registry
  const boardFrame=batch(mats.painted({roughness:0.85}));
  boardFrame.box(0x5b3f26,HW-0.04,1.65,-3.6,0.08,1.5,2.1);
  group.add(boardFrame.mesh());
  let boardTex=null;const boardFace=new THREE.Mesh(new THREE.PlaneGeometry(1.9,1.3),new THREE.MeshStandardMaterial({roughness:0.9}));
  boardFace.position.set(HW-0.09,1.65,-3.6);boardFace.rotation.y=-Math.PI/2;group.add(boardFace);
  function drawBoard(){
    const c=D.crawler,old=boardTex;
    boardTex=canvasTex(512,352,(x,W,H)=>{
      x.fillStyle='#8a6540';x.fillRect(0,0,W,H);x.fillStyle='#f6e6c4';x.font='bold 46px Georgia';x.textAlign='center';x.fillText('JOBS',W/2,50);
      QUESTS.forEach((q,i)=>{const px=24+(i%2)*244,py=78+Math.floor(i/2)*134,st=questState(c,q.id);
        x.save();x.translate(px+110,py+60);x.rotate((i%3-1)*0.03);x.fillStyle=st==='paid'?'#cdbf9e':'#f3ead6';x.fillRect(-110,-58,220,118);
        x.fillStyle='#b5442e';x.beginPath();x.arc(0,-50,6,0,7);x.fill();
        x.fillStyle='#2a1c10';x.font='bold 22px Georgia';x.fillText(q.name,0,-18);x.font='18px Georgia';x.fillText(q.gems+' gems · '+q.xp+' XP',0,14);
        x.font='italic 18px Georgia';x.fillStyle=st==='paid'?'#6a5a40':st==='done'?'#2a6a2a':'#6a3a1a';x.fillText(st==='paid'?'Paid':st==='done'?'Done! Collect it':st==='taken'?'Taken':'',0,42);x.restore()});
    });
    boardFace.material.map=boardTex;boardFace.material.needsUpdate=true;old?.dispose();
  }
  // the plaza: a well, the pit with its fighter, crates
  const well=ASSETS['market-well'].build();well.position.set(WELL.x,0,WELL.z);group.add(well);
  const ring=ASSETS['rope-ring'].build({r:PIT.r,gap:PIT.gap,gapAt:Math.PI});ring.position.set(PIT.x,0,PIT.z);group.add(ring);
  const gravel=person({seed:77,robe:0x2f3a4a,wrap:0xd6452b,sash:0xd6452b,beard:true,scale:1.08},PIT.x+0.9,PIT.z,-Math.PI/2);
  const pitPost=batch(mats.painted({roughness:0.9}));pitPost.pipe(0x5b3f26,[PIT.x-PIT.r-0.4,0,PIT.z+1.4],[PIT.x-PIT.r-0.4,2.3,PIT.z+1.4],0.07);group.add(pitPost.mesh());
  sign('THE PIT',1.3,0.5,PIT.x-PIT.r-0.47,2.05,PIT.z+1.4,-Math.PI/2,{bg:'#3a1a10',fg:'#f6c46a'});
  const crates=[[-9.6,-23.4],[9.6,-38.6],[-3.3,-53.2],[3.4,-53.3],[-9.8,-38.4],[2.2,-23.2]];
  const crateBoxes=[];
  crates.forEach(([x,z],i)=>{const m=ASSETS['crate-pile'].build({seed:i*7+3});m.position.set(x,0,z);group.add(m);crateBoxes.push([x-0.75,x+0.75,z-0.6,z+0.6])});
  // the brass lamp, tucked behind one of the crate piles (seeded per door)
  const LAMP_SPOTS=[[-10.5,-22.6],[10.5,-39.4],[-3.9,-53.7],[2.2,-22.45]];
  const lampSpot=LAMP_SPOTS[Math.floor(rnd()*LAMP_SPOTS.length)];
  const lamp=ASSETS['brass-lamp'].build();lamp.position.set(lampSpot[0],0,lampSpot[1]);group.add(lamp);

  /* ---------- the crowd ---------- */
  const NAV=[[-1.6,-1.5],[1.6,-3],[-1.4,-7],[1.5,-10],[-1.4,-13.5],[1.6,-17],[0,-21],[-4,-24.5],[-6.5,-29],[-4.5,-35.5],[0,-37.5],[2.4,-37],
    [-2.6,-27],[0.5,-24.5],[2.6,-25.5],[-8,-33],[-1.5,-43],[1.5,-47.5],[0,-52],[-1.2,-50]];
  const walkers=[];
  for(let i=0;i<13;i++){
    const n=NAV[Math.floor(rnd()*NAV.length)];
    const p=person({seed:100+i*13},n[0]+(rnd()-0.5),n[1]+(rnd()-0.5),rnd()*6.28);
    p.walk={tx:n[0],tz:n[1],pace:1.0+rnd()*0.5,wait:rnd()*3};
    walkers.push(p);
  }
  function stepWalker(p,dt,others){
    const w=p.walk;
    if(w.wait>0){w.wait-=dt;p.speed=Math.max(0,p.speed-dt*3);}
    else{
      const dx=w.tx-p.x,dz=w.tz-p.z,d=Math.hypot(dx,dz);
      if(d<0.35){
        const near=NAV.filter(q=>{const e=Math.hypot(q[0]-p.x,q[1]-p.z);return e>1&&e<11});
        const q=near.length?near[Math.floor(rnd()*near.length)]:NAV[Math.floor(rnd()*NAV.length)];
        w.tx=q[0]+(rnd()-0.5)*0.8;w.tz=q[1]+(rnd()-0.5)*0.8;w.wait=rnd()<0.35?1+rnd()*4:0;
      }else{
        let vx=dx/d*w.pace,vz=dz/d*w.pace;
        // step around players and each other
        for(const [ox,oz] of others){const ex=p.x-ox,ez=p.z-oz,e=Math.hypot(ex,ez);if(e<1.1&&e>1e-3){const k=(1.1-e)*2.2;vx+=ex/e*k;vz+=ez/e*k}}
        p.x+=vx*dt;p.z+=vz*dt;
        const want=Math.atan2(vx,vz);let df=want-p.face;df=Math.atan2(Math.sin(df),Math.cos(df));p.face+=df*Math.min(1,dt*6);
        p.speed=Math.min(1,p.speed+dt*3);
      }
    }
    const b={x:p.x,z:p.z};pushCircle(b,WELL.x,WELL.z,WELL.r+0.35);pushCircle(b,PIT.x,PIT.z,PIT.r+0.45);
    for(const s of stalls)pushBox(b,s);
    const q=insideWalk(b.x,b.z);p.x=q[0];p.z=q[1];
  }

  /* ---------- dust in the air ---------- */
  const DN=260,dpos=new Float32Array(DN*3);
  for(let i=0;i<DN;i++){dpos[i*3]=(rnd()-0.5)*16;dpos[i*3+1]=rnd()*5;dpos[i*3+2]=(rnd()-0.5)*16}
  const dustGeo=new THREE.BufferGeometry();dustGeo.setAttribute('position',new THREE.BufferAttribute(dpos,3));
  const dust=new THREE.Points(dustGeo,new THREE.PointsMaterial({color:0xfff0d0,size:0.035,transparent:true,opacity:0.55,depthWrite:false}));
  group.add(dust);

  /* ---------- saved state: the crawler and their standing in the market ---------- */
  let D=o.load?.(SAVE_KEY,null);
  if(!D||typeof D!=='object'||D.v!==1||!D.crawler||typeof D.crawler!=='object')D={v:1,crawler:newCrawler(dice),discount:0};
  D.discount=clamp(D.discount|0,0,3);
  const C=D.crawler;
  const save=()=>{if(!A.watching)o.save?.(SAVE_KEY,D)};
  drawBoard();

  /* ---------- the stations ---------- */
  const S={yaw:0,pitch:0,t:0,in:0,fade:0,seed,bloom:0.35,everyonePlays:true,warn:true,station:null,sel:0,line:'',sub:'',bout:null,talk:false,typing:false,asking:null,visit:{},lastHud:'',focusSay:false,carry:false,lampHome:false,got:new Set(),edge:{}};
  const walker=createRoomWalker({o,eye:EYE,x:0,z:-0.5,collide:b=>{
    const q=insideWalk(b.x,b.z);b.x=q[0];b.z=q[1];
    for(const s of stalls)pushBox(b,s);
    for(const c of crateBoxes)pushBox(b,c);
    pushCircle(b,WELL.x,WELL.z,WELL.r+RAD);
    const dx=b.x-PIT.x,dz=b.z-PIT.z,d=Math.hypot(dx,dz),a=Math.atan2(dz,dx);
    if(Math.abs(d-PIT.r)<RAD+0.08&&!inPitGap(a)&&d>1e-3){const t=d<PIT.r?PIT.r-RAD-0.08:PIT.r+RAD+0.08;b.x=PIT.x+dx/d*t;b.z=PIT.z+dz/d*t}
    pushCircle(b,gravel.x,gravel.z,0.55);
    const r=insideWalk(b.x,b.z);b.x=r[0];b.z=r[1];
  }});
  S.walker=walker;
  const spawn={x:0,z:-0.5};

  const say=(t,s=3)=>o.say?.(t,s);
  const level=()=>C.level;
  function addXp(n){const up=gainXp(C,n);if(up){o.snd('levelUp');say(C.name+' reached level '+C.level+'!',3.5)}return up}
  function reward(gems,xp,why){
    if(gems>0){o.rewardGems?.(gems);o.snd('gem')}
    if(xp)addXp(xp);
    S.sub=(why?why+' ':'')+(gems?'+'+gems+' gem'+(gems>1?'s':'')+(xp?', ':''):'')+(xp?'+'+xp+' XP':'');
  }
  function finishQuest(id){if(completeQuest(C,id)){o.snd('ding');say('Job done: '+questOf(id).name+'. Collect it at the board.',3.5);drawBoard()}}
  const signed=()=>C.made;
  const purse=()=>o.gemCount?.()??0;

  // A panel is {title, who?, line?, body, rows:[{label, act, left?, right?, off?}]}; rows are walked with the nav keys, chosen with Use.
  const STATIONS={
    registry:{x:-2.45,z:-4,r:1.7,at:[-3.6,1.1,-4],who:scribe,voice:'bazaar_scribe',panel:registryPanel},
    board:{x:3.45,z:-3.6,r:1.7,at:[HW,1.6,-3.6],panel:boardPanel},
    ossi:{x:-2.45,z:-11,r:1.7,at:[-3.9,1.4,-11],who:ossi,voice:'bazaar_ossi',pid:'ossi',panel:()=>merchantPanel('ossi')},
    teb:{x:2.45,z:-15,r:1.7,at:[3.9,1.4,-15],who:teb,voice:'bazaar_teb',pid:'teb',panel:()=>merchantPanel('teb')},
    boxes:{x:-2.45,z:-18.4,r:1.7,at:[-3.6,1.1,-18.4],who:ketch,voice:'bazaar_ketch',pid:'ketch',panel:boxPanel},
    pit:{x:PIT.x-0.4,z:PIT.z,r:2.2,at:[gravel.x,1.4,gravel.z],who:gravel,voice:'bazaar_gravel',pid:'gravel',panel:pitPanel,inside:true},
  };
  function registryPanel(){
    const r=raceOf(C.race),j=jobOf(C.job);
    const statLine=STATS.map(s=>s+' '+stat(C,s)+' ('+fmtMod(mod(stat(C,s)))+')').join(' · ');
    if(!C.made){
      const cycle=(list,key,dir)=>()=>{const i=list.findIndex(x=>x.id===C[key]);C[key]=list[(i+dir+list.length)%list.length].id;save()};
      return {title:'Crawler Registry',line:'"Name, folk and trade, please. Sign at the bottom."',
        body:statLine+'<br><small>'+esc(j.name)+': '+j.hp+' hit points to start, '+esc(j.special.name)+' ('+esc(j.special.desc)+')</small>',
        rows:[
          {label:'Name: '+esc(C.name)+' ↻',act:()=>{C.name=randomName(dice);save()}},
          {label:'Folk: ◀ '+r.name+' ▶',left:cycle(RACES,'race',-1),right:cycle(RACES,'race',1)},
          {label:'Trade: ◀ '+j.name+' ▶',left:cycle(JOBS,'job',-1),right:cycle(JOBS,'job',1)},
          {label:C.rerolls>0?'Roll the stats again ('+C.rerolls+' left)':'No rerolls left',off:C.rerolls<=0,act:()=>{if(C.rerolls>0){C.rerolls--;C.base=rollStats(dice);o.snd('key');save()}}},
          {label:'Sign the registry',act:()=>{C.made=true;o.snd('seal');S.line='"Welcome to the market, '+C.name+'. Try not to die in the pit."';save();drawBoard()}},
        ]};
    }
    const next=C.level<MAX_LEVEL?LEVEL_XP[C.level]:null;
    const worn=Object.values(C.gear||{}).map(id=>itemOf(id)?.name).filter(Boolean);
    return {title:esc(C.name),line:S.line||'"All in order. The ink is still wet."',
      body:'Level '+C.level+' '+r.name+' '+j.name+' · '+C.xp+(next?' / '+next:'')+' XP<br>'+
        'Hit points '+maxHp(C)+' · Armor '+armorClass(C)+' · Bouts '+(C.bouts?.won|0)+' won, '+(C.bouts?.lost|0)+' lost<br>'+statLine+
        '<br><small>Wearing: '+(worn.length?esc(worn.join(', ')):'nothing special')+(C.pack?.length?' · In the pack: '+C.pack.length:'')+'</small>',
      rows:[
        {label:'Close the ledger',act:close},
        {label:S.confirmNew?'Really start over? Use again to tear out the page':'Start a new crawler',act:()=>{
          if(!S.confirmNew){S.confirmNew=true;return}
          D.crawler=newCrawler(dice);Object.assign(C,D.crawler);D.crawler=C;S.confirmNew=false;S.line='';o.snd('key');save();drawBoard();
        }},
      ]};
  }
  function boardPanel(){
    if(!signed())return {title:'Jobs',body:'Every note ends the same way: <i>crawlers in the registry only</i>.',rows:[{label:'Step back',act:close}]};
    const rows=QUESTS.map(q=>{
      const st=questState(C,q.id);
      return {label:(st==='paid'?'✓ ':st==='done'?'★ ':st==='taken'?'• ':'')+esc(q.name)+(st===undefined?' · take it':st==='done'?' · collect':st==='taken'?' · taken':' · paid'),
        off:st==='paid'||st==='taken',q,act:()=>{
          if(st===undefined){takeQuest(C,q.id);o.snd('key');S.sub='You pocket the note.';
            if(q.id==='lamp'&&S.lampHome){completeQuest(C,'lamp')}
            save();drawBoard()}
          else if(st==='done'){const p=payQuest(C,q.id);if(p){reward(p.gems,0,'Paid:');addXp(p.xp);S.got.add('bazaar');save();drawBoard()}}
        }};
    });
    rows.push({label:'Step back',act:close});
    const q=rows[S.sel]?.q;
    return {title:'Jobs',body:q?esc(q.desc)+'<br><small>Reward: '+q.gems+' gems and '+q.xp+' XP</small>':'Pinned notes flutter in the hot wind.',rows};
  }
  function merchantPanel(id){
    const m=MERCHANTS[id],feel=feelingOf(C,id),mood=feel<=-3?'cold':feel<0?'wary':feel<2?'polite':feel<4?'friendly':'like an old friend';
    const rows=[
      {label:'Chat',act:()=>{S.voiced='';S.line=talk(C,id,'chat',dice).line;save()}},
      {label:'Talk…',act:startTalk},
      {label:'Haggle (Charisma '+fmtMod(mod(stat(C,'CHA')))+')',act:()=>{
        const r=talk(C,id,'haggle',dice);S.voiced='';S.line=r.line;
        S.sub='You roll '+r.roll+' '+fmtMod(r.bonus)+' = '+r.total+' against '+r.dc+'. '+(r.ok?'A coin off your next loot box.':'No deal.');
        if(r.ok){D.discount=Math.min(3,D.discount+1);o.snd('ding');if(id==='ossi')finishQuest('haggle')}else o.snd('key');
        save();
      }},
      {label:'Ask what they are hiding',act:()=>{const r=talk(C,id,'secret',dice);S.voiced='';S.line=r.line;if(r.ok)finishQuest('secret');save()}},
    ];
    if(id==='teb'&&S.carry)rows.unshift({label:'Give back the brass lamp',act:()=>{
      S.carry=false;S.lampHome=true;C.npc??={};C.npc.teb??={feel:0,met:0,haggled:0,secret:false};C.npc.teb.feel=Math.min(5,(C.npc.teb.feel|0)+2);
      S.line='"My lamp! Oh, my lamp. You have a good heart, friend."';o.snd('shardHum');
      if(questState(C,'lamp')==='taken')finishQuest('lamp');else addXp(20);
      save();
    }});
    rows.push({label:'Goodbye',act:close});
    return {title:esc(m.name),who:m.trade,line:S.line,body:'<small>'+esc(m.name.split(' ')[0])+' seems '+mood+'.</small>',rows};
  }
  function boxPanel(){
    if(!signed())return {title:'Mother Ketch',line:'"Boxes are for registered crawlers, dear. Rules are rules."',body:'',rows:[{label:'Talk…',act:startTalk},{label:'Step back',act:close}]};
    const rows=BOXES.map((bx,i)=>{
      const cost=Math.max(1,bx.cost-D.discount);
      return {label:bx.name+' · '+cost+' gem'+(cost>1?'s':'')+(D.discount&&cost<bx.cost?' (haggled)':''),off:purse()<cost,act:()=>{
        if(!o.spendGems?.(cost)){S.sub='You do not have '+cost+' gems.';o.snd('key');return}
        D.discount=0;
        const got=rollLoot(dice,bx.id),said=[];let gems=0;
        for(const id of got){const it=itemOf(id),r=stowItem(C,id);gems+=r.gems;
          said.push(it.name+(it.gems?' ('+it.gems+' gems)':r.worn?' (you put it on: '+Object.entries(it.bonus).map(([k,v])=>'+'+v+' '+k).join(', ')+')':' (into the pack)'))}
        lootBoxes[i].open=1;lootBoxes[i].t=2.4;o.snd('shard');
        if(gems)o.rewardGems?.(gems);
        if(bx.id==='gold')S.got.add('bazaarGold');
        S.voiced='';S.line='"Ooh. Let us see."';S.sub=esc(bx.name)+': '+esc(said.join(', '))+'.';save();
      }};
    });
    rows.push({label:'Talk…',act:startTalk},{label:'Step back',act:close});
    return {title:'Mother Ketch',who:'loot boxes',line:S.line||'"Dirt, copper, silver, gold. Every box a surprise."',
      body:'<small>You have '+purse()+' gems.</small>',rows};
  }
  function pitPanel(){
    const B=S.bout;
    if(!signed())return {title:'Gravel',line:'"No name in the registry, no fight. I do not punch strangers."',body:'',rows:[{label:'Step back',act:close}]};
    if(!B||B.over){
      const after=B?.over==='won'?'"Good fight! Again?"':B?.over==='lost'?'"You will feel that tomorrow. Again?"':B?.over==='yielded'?'"No shame in it. Again?"':'"A friendly bout? To the first one down."';
      return {title:'Gravel',who:'the pit',line:after,body:B?'<small>'+B.log.slice(-2).map(esc).join('<br>')+'</small>':'',rows:[
        {label:'Fight Gravel',act:()=>{S.bout=startBout(C,dice);o.snd('clang');S.boutLog=0;react()}},
        {label:'Talk…',act:startTalk},
        {label:'Step back',act:close}]};
    }
    const j=jobOf(C.job);
    const bar=(n,m)=>'▮'.repeat(Math.max(0,Math.round(n/m*12)))+'<span style="opacity:.3">'+'▮'.repeat(12-Math.max(0,Math.round(n/m*12)))+'</span>';
    return {title:'Round '+B.round,who:'the pit',
      body:'You '+bar(B.you.hp,B.you.max)+' '+B.you.hp+'/'+B.you.max+'<br>Gravel '+bar(B.foe.hp,B.foe.max)+' '+B.foe.hp+'/'+B.foe.max+
        '<br><small>'+B.log.slice(-3).map(esc).join('<br>')+'</small>',
      rows:[
        {label:'Attack ('+j.atk+')',act:()=>act('attack')},
        {label:B.special?j.special.name:j.special.name+' (used)',off:!B.special,act:()=>act('special')},
        {label:'Dodge',act:()=>act('dodge')},
        {label:'Yield',act:()=>act('yield')},
      ]};
  }
  // talking: three topics, or the crawler's own words, answered by the host's local AI in the merchant's own voice.
  // Without the local AI (off, not running, or too slow) each topic has fixed lines instead, taken in turn.
  function startTalk(){S.talk=true;S.sel=0;S.sub='';S.typing=false;S.asking=null}
  function stopTalk(){S.talk=false;S.typing=false;S.asking=null;S.sel=0;S.sub=''}
  const shortName=pid=>pid==='ketch'?'Mother Ketch':PERSONAS[pid].name.split(' ')[0];
  function talkPanel(pid){
    const P=PERSONAS[pid],busy=!!S.asking;
    const rows=TALK_TOPICS.map(([topic,label])=>({label,off:busy,act:()=>ask(pid,{topic})}));
    rows.push({label:S.typing?'Send':'Say something…',off:busy,act:()=>{if(S.typing)sendTyped();else{S.typing=true;S.focusSay=true}}});
    rows.push({label:'Back',act:stopTalk});
    const body=(S.typing?'<input id="bzSay" class="bz-say" type="text" maxlength="140" autocomplete="off" spellcheck="false" placeholder="Say something, then press Enter">':'')+
      (busy?'<small class="bz-think">'+esc(shortName(pid))+' is thinking…</small>':'');
    return {title:esc(P.name),who:'talking',line:S.line,body,rows};
  }
  function ask(pid,q){
    if(S.asking||!PERSONAS[pid])return;
    const body=npcAsk(C,pid,q),said=q.say||TALK_TOPICS.find(t=>t[0]===q.topic)?.[2]||'';
    const token={};S.asking=token;S.sub=q.say?'You: '+esc(q.say):'';
    Promise.resolve(o.brain?.('/npc',body)).catch(()=>null).then(r=>{
      if(S.asking!==token)return;   // they walked off or went back; the answer is dropped
      S.asking=null;
      const line=cleanLine(r?.line);
      if(line)npcHeard(C,pid,said,line,r.warmth,S.visit[pid]??={});
      S.voiced='';S.line=line||npcFallback(C,pid,q.say?'unheard':q.topic);save();
    });
  }
  function sendTyped(){
    const el=typeof document!=='undefined'?document.getElementById?.('bzSay'):null;
    const text=String(el?.value??S.draft??'').replace(/\s+/g,' ').trim().slice(0,140);
    if(!text||!S.station||S.asking)return;
    if(el)el.value='';S.draft='';
    ask(STATIONS[S.station].pid,{say:text});
  }
  function act(a){
    const B=S.bout;if(!B||B.over)return;
    const before=B.you.hp;
    if(!boutAction(B,C,a,dice))return;
    react(before);
  }
  // sounds, Gravel's swing and the bout's ending, after any change to the bout
  function react(before){
    const B=S.bout;if(!B)return;
    const fresh=B.log.slice(S.boutLog||0);S.boutLog=B.log.length;
    if(fresh.some(l=>l.startsWith('You roll')&&l.includes('hit')))o.snd('hitSteel');
    if(fresh.some(l=>l.startsWith('Gravel')))gravel.attack=0.01;
    if(before!==undefined&&B.you.hp<before){o.snd('parry');o.hurtFx?.()}
    if(B.over==='won'){C.bouts.won=(C.bouts.won|0)+1;o.snd('bossWin');finishQuest('pit');addXp(30);S.got.add('bazaarPit');save()}
    else if(B.over==='lost'){C.bouts.lost=(C.bouts.lost|0)+1;save();
      // you wake by the well, none the worse for it outside this street
      setTimeout(()=>{if(S.bout===B&&!A.watching){walker.b.x=WELL.x-2;walker.b.z=WELL.z+1.5;S.yaw=Math.PI*0.75;close();say('You wake up by the well with sand in your ears.',3.5)}},900);
    }else if(B.over==='yielded'){C.bouts.lost=(C.bouts.lost|0)+1;save()}
  }
  function open(id){S.station=id;S.sel=0;S.line='';S.sub='';S.confirmNew=false;S.talk=false;S.typing=false;S.asking=null;
    const st=STATIONS[id];if(st.who)st.who.talk=1;
    if(id==='ossi'||id==='teb')S.line=talk(C,id,'hello',dice).line;
    o.snd('key');save();
  }
  function close(){
    if(!S.station)return;
    const st=STATIONS[S.station];if(st.who)st.who.talk=0;
    if(st.voice)stopSpeaker(st.voice);S.voiced='';
    if(S.bout&&!S.bout.over){boutAction(S.bout,C,'yield',dice);react()}
    S.station=null;S.sel=0;S.confirmNew=false;S.talk=false;S.typing=false;S.asking=null;
  }
  S.controlMode=()=>S.station?'choice':'walk';
  function rowsNow(){const st=S.station&&STATIONS[S.station];return !st?null:S.talk&&st.pid?talkPanel(st.pid):st.panel()}
  function runRow(row,dir){
    if(!row||row.off)return;
    if(dir<0&&row.left)row.left();else if(dir>0&&row.right)row.right();else if(!dir)(row.act||row.right)?.();
  }
  S.choose=i=>{
    if(A.watching||!S.station)return false;
    const p=rowsNow(),row=p.rows[i];if(!row)return false;
    S.sel=i;runRow(row,0);return true;
  };
  S.tap=()=>false;

  /* ---------- HUD ---------- */
  function hudHtml(){
    if(A.watching)return '<small>'+(A.label||'')+'</small>';
    if(S.warn){
      const press=o.control?o.control('press'):'E';
      return '<div class="bazaar-warn"><b>⚠ WARNING ⚠</b><span>You just stumbled upon an <em>ADHD side quest</em>.</span><span>This door room could take a while.</span>'+
        '<small>'+(o.inputDevice?.()==='touch'?'Tap Use':'Press '+esc(press))+' to carry on</small></div>';
    }
    if(!S.station)return '';
    const p=rowsNow();S.sel=clamp(S.sel,0,p.rows.length-1);
    const st=STATIONS[S.station];
    if(st.voice&&p.line&&p.line!==S.voiced){S.voiced=p.line;speak(p.line,{speaker:st.voice,pos:{x:st.who.x,z:st.who.z}})}
    const keys=o.inputDevice?.()==='touch'?'Tap a choice · walk away to leave':
      esc((o.control?.('navUp')||'↑')+'/'+(o.control?.('navDown')||'↓'))+' choose · '+esc(o.control?.('navLeft')||'←')+'/'+esc(o.control?.('navRight')||'→')+' change · '+esc(o.control?.('press')||'E')+' select · '+esc(o.control?.('back')||'Esc')+' step away';
    return '<div class="bazaar-panel"><b>'+p.title+'</b>'+(p.who?'<i>'+esc(p.who)+'</i>':'')+(p.line?'<p class="bz-line">'+esc(p.line)+'</p>':'')+
      (p.body?'<p>'+p.body+'</p>':'')+(S.sub?'<p class="bz-sub">'+S.sub+'</p>':'')+
      p.rows.map((r,i)=>'<button type="button" data-room-choice="'+i+'" aria-pressed="'+(i===S.sel)+'"'+(r.off?' class="bz-off"':'')+'>'+r.label+'</button>').join('')+
      '<small>'+keys+'</small></div>';
  }

  // the HUD is only rewritten when it changes, so a click lands and the text box keeps its words and focus
  function flushHud(){
    const h=hudHtml();if(h===S.lastHud)return;
    const doc=typeof document!=='undefined'?document:null,old=doc?.getElementById?.('bzSay');
    const draft=old?.value||'',had=!!old&&doc.activeElement===old;
    S.lastHud=h;o.hud(h);
    const el=doc?.getElementById?.('bzSay');if(!el)return;
    if(draft)el.value=draft;
    if(!el.dataset.wired){
      el.dataset.wired='1';
      // Enter sends, Escape puts the box away; neither reaches the game's own keys
      el.addEventListener('keydown',e=>{
        if(e.key==='Enter'){e.preventDefault();sendTyped()}
        else if(e.key==='Escape'){e.preventDefault();S.typing=false;el.blur()}
        e.stopPropagation();
      });
    }
    if(had||S.focusSay){S.focusSay=false;el.focus()}
  }

  /* ---------- each frame ---------- */
  const face=new THREE.Vector3();
  S.update=(dt,input)=>{
    S.t+=dt;
    const b=walker.b;
    if(!A.watching){
      const e=S.edge,edge=k=>{const on=!!input[k],hit=on&&!e[k];e[k]=on;return hit};
      const press=edge('press'),back=edge('back'),up=edge('navUp'),down=edge('navDown'),left=edge('navLeft'),right=edge('navRight');
      lookStep(S,dt,input.lx,input.ly,MOVE.roomPitch);
      walker.step(dt,input,S.yaw);
      face.set(Math.sin(S.yaw)*Math.cos(S.pitch),Math.sin(S.pitch),-Math.cos(S.yaw)*Math.cos(S.pitch));
      const looking=([x,y,z])=>{const dx=x-b.x,dy=y-(EYE+b.y),dz=z-b.z,d=Math.hypot(dx,dy,dz)||1;return (dx*face.x+dy*face.y+dz*face.z)/d};
      if(S.warn){
        if(press||Math.hypot(b.x-spawn.x,b.z-spawn.z)>3.5){S.warn=false;o.snd('key')}
      }else if(S.station){
        const st=STATIONS[S.station],p=rowsNow();
        const far=Math.hypot(b.x-st.x,b.z-st.z)>st.r+1.3||(st.inside&&Math.hypot(b.x-PIT.x,b.z-PIT.z)>PIT.r);
        if(back||far)close();
        else{
          if(up)S.sel=(S.sel-1+p.rows.length)%p.rows.length;
          if(down)S.sel=(S.sel+1)%p.rows.length;
          if(left)runRow(p.rows[S.sel],-1);
          if(right)runRow(p.rows[S.sel],1);
          if(press)runRow(p.rows[S.sel],0);
        }
      }else if(press){
        let best=null,bv=0.55;
        for(const [id,st] of Object.entries(STATIONS)){
          if(Math.hypot(b.x-st.x,b.z-st.z)>st.r)continue;
          if(st.inside&&Math.hypot(b.x-PIT.x,b.z-PIT.z)>PIT.r-0.2)continue;
          const v=looking(st.at);if(v>bv){bv=v;best=id}
        }
        if(best)open(best);
        else if(lamp.visible&&Math.hypot(b.x-lamp.position.x,b.z-lamp.position.z)<1.5){
          lamp.visible=false;S.carry=true;o.snd('shard');say('Brass, warm from the sun, and heavier than it looks.',3);
        }else if(Math.hypot(b.x-DOOR.x,b.z-(DOOR.z-0.4))<1.6&&looking([DOOR.x,1.2,DOOR.z])>0.4){
          save();
          finish({k:'leave',why:'bazaar',achieve:[...S.got]});return;
        }
      }
    }
    // the lamp glints until someone picks it up; a held lamp that never reached Teb is back in its spot next visit
    lamp.userData.pose(S.t,{glint:1});
    // the crowd
    const others=[[b.x,b.z]];
    for(const {pose} of o.roomPeers?.()?.values()||[])if(pose)others.push([pose[0],pose[2]]);
    for(const p of walkers)stepWalker(p,dt,others);
    for(const p of folk){
      if(p.attack>0){p.attack+=dt*2.2;if(p.attack>=1)p.attack=0}
      if(!p.walk&&p!==gravel){p.armUp=Math.max(0,Math.sin(S.t*0.6+p.seed)*2-1.6)}
      if(p===gravel){const want=Math.atan2(b.x-gravel.x,b.z-gravel.z);let df=want-p.face;df=Math.atan2(Math.sin(df),Math.cos(df));p.face+=df*Math.min(1,dt*3)}
      p.g.position.set(p.x,0,p.z);p.g.rotation.y=p.face;
      p.g.userData.pose(S.t+(p.seed|0),{speed:p.speed,talk:p.talk,attack:p.attack,armUp:p.armUp});
    }
    for(const L of lootBoxes){if(L.t>0){L.t-=dt;if(L.t<=0)L.open=0}L.m.userData.pose(S.t,{open:L.t>0?Math.min(1,(2.4-L.t)*3):0})}
    // dust drifts with the player
    const pa=dustGeo.attributes.position;
    for(let i=0;i<DN;i++){let x=pa.array[i*3]+dt*0.25,y=pa.array[i*3+1]+Math.sin(S.t+i)*dt*0.05;
      if(x>8)x-=16;pa.array[i*3]=x;pa.array[i*3+1]=y<0?5:y>5?0:y}
    pa.needsUpdate=true;dust.position.set(Math.round(b.x/16)*16,0,Math.round(b.z/16)*16);
    flushHud();
    cam.position.set(b.x,EYE+b.y+bobY(b,walker.scale)-crouchOffset(b,EYE),b.z);
    cam.rotation.set(S.pitch,-S.yaw,0,'YXZ');
  };
  // spectating: where the visitor stands is all a watcher needs; the street itself comes from the seed
  S.snap=()=>({x:+walker.b.x.toFixed(2),z:+walker.b.z.toFixed(2),y:+walker.b.y.toFixed(2),yw:+S.yaw.toFixed(2),sd:seed});
  S.apply=q=>{if(!q||typeof q!=='object')return;walker.watch(0.1,+q.x||0,+q.z||0,clamp(+q.y||0,0,3));if(Number.isFinite(q.yw))S.yaw=q.yw};
  onClear(()=>{scene.background=prevBg;scene.fog=null;boardTex?.dispose()});
  return S;
}
