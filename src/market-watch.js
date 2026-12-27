// The Market Watch in the desert market (src/bazaar.js builds the guards and hears what happens): the post in the plaza, the two
// guards' spears, the patrol, recognizing a wanted crawler and walking after them, and the WANTED posters on the walls. The rules
// for who is wanted are src/reputation.js; see docs/reputation.md.
import * as THREE from 'three';
import * as mats from './lib/materials.js';
import {batch} from './lib/batch.js';
import {ASSETS} from './assets/index.js';
import {MOVE} from './movement.js';
import {recognizeChance} from './reputation.js';
import {drawWanted} from './art/wanted-poster.js';

export const POST={x:7.4,z:-23.5};                  // where the captain stands, in the north-east corner of the plaza
export const POST_DESK=[6.5,8.3,-24.55,-24.05];     // her table (a box you bump into)
export const SET_DOWN={x:7.4,z:-26.1};              // where a caught crawler is put down, facing the post
// the patrol's round: up the street, round the plaza between the well and the pit, and back
export const ROUND=[[-1.2,-4.5],[-1.2,-19.5],[-4.5,-26],[-6,-34],[-1.5,-37],[1.8,-35.5],[1.8,-26],[0.5,-23.8],[0.9,-19.5],[1.2,-4.5]];
// poster spots [x,z,facing]: each on a house or town wall, a little proud of its doors
export const POSTER_SPOTS=[[4.41,-5.8,-Math.PI/2],[-7,-22.09,Math.PI],[-20,-29.09,Math.PI],[-4.41,-51.3,Math.PI/2]];
const RANGE=12,LOSE=16,GIVE_UP=8,REACH=1.3,HOLD=1.5,GRACE=5,WALK_PACE=1.4;
const UNIFORM={model:'shared-person',robe:0x1f3560,wrap:0x1f3560,sash:0xd8a83a,stole:0xd8a83a,apron:null,skin:0xa86f48};
export const GUARD_LOOK={sabra:{...UNIFORM,body:'woman',seed:31,sash:0xd8a83a,scale:1.07},dorrin:{...UNIFORM,body:'man',seed:44,beard:false,scale:1.02}};
// a spear held upright at the right side
export function arm(p){const s=ASSETS['weapon-spear'].build();s.scale.setScalar(0.86);s.position.set(-0.31,0.59,0.08);p.g.add(s)}

// the post: a table with the ledger and a lamp, and the Watch's banner on the wall behind
export function buildPost(group,sign){
  const b=batch(mats.painted({roughness:0.9})),cx=(POST_DESK[0]+POST_DESK[1])/2,cz=(POST_DESK[2]+POST_DESK[3])/2;
  b.box(0x6a4a2a,cx,0.86,cz,1.8,0.08,0.5);
  for(const k of[-0.82,0.82])b.box(0x5b3f26,cx+k,0.41,cz,0.1,0.82,0.42);
  b.box(0x1f3560,cx,0.56,cz-0.262,1.5,0.5,0.02);b.box(0xd8a83a,cx,0.56,cz-0.276,0.18,0.18,0.02,0);     // the cloth on its front
  b.box(0x7a2a1c,cx-0.45,0.93,cz,0.42,0.05,0.3);b.box(0xf3ead6,cx-0.45,0.962,cz,0.38,0.012,0.27);       // the ledger
  b.pipe(0xc89a3a,[cx+0.6,0.9,cz],[cx+0.6,1.12,cz],0.025);b.ellipsoid(0xc89a3a,cx+0.6,1.16,cz,0.08,0.05,0.08);
  for(const k of[-1.35,1.35]){b.pipe(0x5b3f26,[POST.x+k,0,-22.3],[POST.x+k,3.1,-22.3],0.05);b.ellipsoid(0xd8a83a,POST.x+k,3.16,-22.3,0.08,0.08,0.08);
    b.box(0x1f3560,POST.x+k,2.45,-22.3,0.4,1.1,0.03);b.box(0xd8a83a,POST.x+k,2.6,-22.32,0.2,0.2,0.02)}
  group.add(b.mesh());
  sign('THE MARKET WATCH',2.2,0.42,POST.x,3.0,-22.14,Math.PI,{bg:'#1f3560',fg:'#f3d27a'});
}

// is there a clear line from a to b: inside the streets all the way (so not through a house) and past every box
export function clearLine(ax,az,bx,bz,walk,boxes){
  const d=Math.hypot(bx-ax,bz-az),n=Math.max(1,Math.ceil(d/0.3));
  for(let i=1;i<n;i++){
    const x=ax+(bx-ax)*i/n,z=az+(bz-az)*i/n;
    if(!walk.some(([x0,x1,z0,z1])=>x>=x0&&x<=x1&&z>=z0&&z<=z1))return false;
    if(boxes.some(([x0,x1,z0,z1])=>x>x0&&x<x1&&z>z0&&z<z1))return false;
  }
  return true;
}

// the guards' minds. sabra and dorrin are the scene's people; solve(b) pushes a body out of walls and things.
// say(line) speaks on screen; caught() is what happens when Dorrin has held the crawler long enough.
export function guardMinds({sabra,dorrin,rng,walk,boxes,solve,say,caught,scale}){
  const G={chase:false,unseen:0,held:0,leg:1,trail:[],crumbs:[],eye:-1e9,calm:0};
  const names={sabra:'Captain Sabra',dorrin:'Dorrin'};
  const pace=MOVE.walk*scale*1.18;       // faster than a walk, slower than a sprint
  function stepTo(tx,tz,speed,dt){
    const dx=tx-dorrin.x,dz=tz-dorrin.z,d=Math.hypot(dx,dz);if(d<1e-4)return 0;
    const k=Math.min(d,speed*dt)/d,b={x:dorrin.x+dx*k,z:dorrin.z+dz*k};solve(b);dorrin.x=b.x;dorrin.z=b.z;
    const want=Math.atan2(dx,dz),df=Math.atan2(Math.sin(want-dorrin.face),Math.cos(want-dorrin.face));dorrin.face+=df*Math.min(1,dt*8);
    dorrin.speed=Math.min(1,dorrin.speed+dt*4);
    return d;
  }
  const stand=dt=>{dorrin.speed=Math.max(0,dorrin.speed-dt*4)};
  function end(line){if(!G.chase)return;G.chase=false;G.held=0;G.unseen=0;G.crumbs=[];G.calm=6;if(line)say(line)}
  // t: seconds in the room; level: the crawler's wanted level; pos: theirs; paused: a panel, a bout or another reason to hold;
  // away: no chase at all (inside an episode's place, or just arrived); cover 0..1; talking: Dorrin is in a talk
  function update(dt,{t,level,pos,paused=false,away=false,cover=0,talking=false}){
    G.calm=Math.max(0,G.calm-dt);
    if(G.chase&&(level<2||away))end();
    if(!paused&&!away&&level>=1&&t>=GRACE&&!G.chase&&!G.calm){
      for(const [id,g] of[['sabra',sabra],['dorrin',dorrin]]){
        const dist=Math.hypot(pos.x-g.x,pos.z-g.z);
        if(dist>=RANGE||!clearLine(g.x,g.z,pos.x,pos.z,walk,boxes))continue;
        if(rng()>=recognizeChance(level,{dist,range:RANGE,cover})*dt)continue;
        if(level===1){if(t-G.eye>30){G.eye=t;say(names[id]+': "I have my eye on you."')}continue}
        if(Math.hypot(pos.x-dorrin.x,pos.z-dorrin.z)<=LOSE){
          G.chase=true;G.unseen=0;G.held=0;G.crumbs=[];if(!G.trail.length)G.trail=[[dorrin.x,dorrin.z]];
          say(names[id]+': "Stop right there! You are on the wall!"');break;
        }
        if(t-G.eye>30){G.eye=t;say(names[id]+': "I know that face."')}
      }
    }
    if(G.chase){
      if(paused){stand(dt);G.held=0;return}
      const dist=Math.hypot(pos.x-dorrin.x,pos.z-dorrin.z),sees=clearLine(dorrin.x,dorrin.z,pos.x,pos.z,walk,boxes);
      // the crawler's way is remembered, so a corner does not stop him
      const last=G.crumbs[G.crumbs.length-1];if(!last||Math.hypot(pos.x-last[0],pos.z-last[1])>0.8){G.crumbs.push([pos.x,pos.z]);if(G.crumbs.length>60)G.crumbs.shift()}
      G.unseen=sees?0:G.unseen+dt;
      if(dist>LOSE||G.unseen>GIVE_UP){end('Dorrin has lost sight of you.');return}
      if(dist>0.9){
        let to=[pos.x,pos.z];
        if(sees)G.crumbs=G.crumbs.slice(-1);
        else{while(G.crumbs.length>1&&Math.hypot(G.crumbs[0][0]-dorrin.x,G.crumbs[0][1]-dorrin.z)<0.6)G.crumbs.shift();to=G.crumbs[0]||to}
        stepTo(to[0],to[1],pace,dt);
        const t0=G.trail[G.trail.length-1];if(Math.hypot(dorrin.x-t0[0],dorrin.z-t0[1])>0.8)G.trail.push([dorrin.x,dorrin.z]);
      }else{stand(dt);dorrin.face=Math.atan2(pos.x-dorrin.x,pos.z-dorrin.z)}
      G.held=Math.hypot(pos.x-dorrin.x,pos.z-dorrin.z)<REACH&&sees?G.held+dt:0;
      if(G.held>=HOLD){end();G.trail=[];dorrin.x=ROUND[G.leg=1][0];dorrin.z=ROUND[1][1];caught()}
      return;
    }
    if(talking){stand(dt);dorrin.face=Math.atan2(pos.x-dorrin.x,pos.z-dorrin.z);return}
    // back the way he came, then on round the patrol
    const to=G.trail.length?G.trail[G.trail.length-1]:ROUND[G.leg];
    if(Math.hypot(to[0]-dorrin.x,to[1]-dorrin.z)<0.4){if(G.trail.length)G.trail.pop();else G.leg=(G.leg+1)%ROUND.length;return}
    stepTo(to[0],to[1],WALK_PACE,dt);
  }
  return {G,update,end};
}

// WANTED posters: one canvas and texture shared by every spot, drawn again only when what they say changes
export function wantedPosters(group,owned){
  const canvas=document.createElement('canvas');canvas.width=96;canvas.height=128;
  const tex=new THREE.CanvasTexture(canvas);tex.colorSpace=THREE.SRGBColorSpace;tex.magFilter=tex.minFilter=THREE.NearestFilter;tex.generateMipmaps=false;
  const geo=new THREE.PlaneGeometry(0.6,0.8);
  const mat=new THREE.MeshStandardMaterial({map:tex,alphaTest:0.5,roughness:0.95,emissive:0xffffff,emissiveMap:tex,emissiveIntensity:0.18});
  owned.push(tex,geo,mat);
  // made now and hidden, so showing one later compiles nothing new
  const sheets=POSTER_SPOTS.map(([x,z,ry])=>{const m=new THREE.Mesh(geo,mat);m.position.set(x,1.6,z);m.rotation.y=ry;m.visible=false;group.add(m);return m});
  let key='',text='',asked=null;
  // info: null when nothing should be up, or {face, name, crimes (words), bounty, enemy}
  function show(info){
    const next=info?JSON.stringify([info.name,info.crimes,info.bounty,info.enemy]):'';
    if(next===key)return;key=next;asked=null;
    for(const m of sheets)m.visible=!!info;
    if(!info){text='';return}
    text=(info.enemy?'ENEMY OF THE STATE. ':'')+'WANTED: '+info.name+(info.crimes.length?', for '+info.crimes.join(', '):'')+'. Reward: '+info.bounty+' gem'+(info.bounty===1?'':'s')+'.';
    try{drawWanted(info,canvas);tex.needsUpdate=true}catch(e){console.warn('The wanted poster could not be drawn:',e?.message||e)}
  }
  // the poster the crawler is standing at and looking at, or null
  const at=(b,looking)=>sheets.find(m=>m.visible&&Math.hypot(b.x-m.position.x,b.z-m.position.z)<1.7&&looking([m.position.x,m.position.y,m.position.z])>0.8)||null;
  // use: read it; use it again soon after to tear it down (until the notice changes)
  function use(m,t){
    if(asked&&asked.m===m&&t-asked.t<8){m.visible=false;asked=null;return {torn:true,line:'You tear the poster down.'}}
    asked={m,t};return {torn:false,line:text};
  }
  return {sheets,show,at,use,canvas,get text(){return text}};
}
