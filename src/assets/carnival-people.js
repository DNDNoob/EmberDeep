// The carnival's people and animals (the carnival door room, src/carnival.js). Feet at y=0, facing +z, meters.
//   carnivalPersonModel({role:'goer'|'kid'|'worker'|'clown'|'strong'|'seer',seed,hold})   pose(t,{speed,state,attack,armUp})
//       hold: 'balloon', 'candy', 'popcorn', 'feather', 'mallet' or nothing. state: 'wave', 'cheer', 'juggle', 'point', 'reach', 'fume', 'arms', 'bow', 'throw', 'tickle', 'up' or nothing
//       userData.mad(on) puts a scowl on, userData.pied(on) a faceful of cream
//   racingPigModel({color})  pose(t,{speed})      duckyModel({kind})  a floating duck: 0 yellow, 1 pink, 2 gold with a top hat
//   sackModel()              the burlap sack a racer stands in
import * as THREE from 'three';
import {adaptPose,sway,bob} from '../lib/anim.js';
import {mulberry32} from '../lib/rng.js';
import {pivot} from './siege-kit.js';
import {shape,rot,RED,CREAM,GOLD,BLUE,GREEN,PURPLE,PINK,DARK} from './carnival-kit.js';

const SKIN=[0xf0c4a0,0xd9a074,0xb0744c,0x7a4a30,0xe6b48c,0x5e3a26],HAIR=[0x2a1a12,0x5a3520,0x8a5a2c,0xc9a05a,0x1a1614,0x9a3f22,0x8c8680];
const SHIRT=[0xd8493c,0x3d7fc0,0x52a06a,0xe6b645,0x8c5fb4,0xf2f0ea,0x2f3d55,0xe8813c,0x4bb0b0,0xe28aa8],PANTS=[0x2f4468,0x4a4a52,0x7a6a50,0x26313f,0x8a7a5c,0x5a3a3a];
const CLOWN=[[0xf2c230,0x3a6fd0,0xe23b3b],[0x4fb867,0xf07a2a,0x8c46c4],[0xf26aa0,0x35b5c4,0xf5d03a],[0x4a78e0,0xf5d03a,0xe8453c]];
const pick=(r,a)=>a[Math.floor(r()*a.length)];

function look(role,seed){
  const r=mulberry32(seed*977+role.length*131+5),q={role,skin:pick(r,SKIN),hair:pick(r,HAIR),shirt:pick(r,SHIRT),pants:pick(r,PANTS),style:Math.floor(r()*4),hat:r()<0.26,dress:r()<0.22,wide:0.94+r()*0.18,tall:0.95+r()*0.1,shoe:pick(r,[0x2a2420,0xe8e4da,0x7a3a2a])};
  if(role==='worker')Object.assign(q,{shirt:CREAM,pants:0x2b2b33,dress:false,hat:false,shoe:0x1c1614});
  if(role==='clown'){const c=CLOWN[seed%CLOWN.length];Object.assign(q,{skin:0xf7efe6,suit:c,shirt:c[0],pants:c[1],hair:c[2],dress:false,hat:false,wide:1.1})}
  if(role==='kid')Object.assign(q,{hat:r()<0.35,wide:1.02});
  if(role==='strong')Object.assign(q,{skin:0xe0a880,hair:0x1a1210,shirt:0xe0a030,pants:0xc8282e,dress:false,hat:false,wide:1.5,tall:1.14,shoe:0x1a1210,style:3});
  if(role==='seer')Object.assign(q,{skin:0xb0744c,hair:0x1a1210,shirt:0x5a2a8a,pants:0x3a1a5a,dress:true,hat:false,wide:1.05,style:1});
  return q;
}
function headPaint(b,q){
  const {skin,hair,role}=q,ink=0x1c1410;
  b.cyl(skin,0,-0.02,0,0.05,0.048,0.12);
  b.ball(skin,0,0.13,0.004,0.108,0.13,0.112,20);
  for(const s of [-1,1]){
    b.ball(skin,s*0.107,0.125,-0.004,0.018,0.032,0.022,8);
    b.ball(0xfaf7f0,s*0.041,0.148,0.094,0.023,0.021,0.014,10);b.ball(ink,s*0.041,0.147,0.106,0.011,0.013,0.007,8);
    b.box(role==='clown'?ink:hair,s*0.042,0.186,0.1,0.045,0.009,0.012,rot(0.1,0,-s*0.12));
  }
  if(role==='clown'){
    b.ball(RED,0,0.122,0.122,0.034,0.033,0.03,14);
    b.ball(RED,0,0.058,0.092,0.058,0.024,0.018,12);b.ball(0xf7efe6,0,0.074,0.098,0.05,0.016,0.018,12);b.box(0x5a1218,0,0.056,0.108,0.06,0.008,0.006);
    for(const s of [-1,1]){b.ball(q.suit[1],s*0.041,0.182,0.088,0.026,0.036,0.012,10);b.ball(0xf59a9a,s*0.072,0.098,0.078,0.022,0.018,0.012,8)
      for(let i=0;i<9;i++)b.ball(hair,s*(0.105+0.035*Math.sin(i*2.1)),0.09+(i%5)*0.036,-0.05+0.05*Math.cos(i*1.7),0.052,0.052,0.052,8)}
    b.ball(q.suit[1],0,0.262,0,0.052,0.012,0.052,12);b.cyl(q.suit[0],0.03,0.312,0,0.05,0.006,0.11,rot(0,0,-0.25));b.ball(CREAM,0.05,0.366,0,0.018);
    return;
  }
  b.ball(skin,0,0.115,0.112,0.016,0.024,0.02,8);
  b.box(0x9a4038,0,0.066,0.1,0.045,0.009,0.008);
  if(role==='worker'){   // a straw boater with a red band, and a neat mustache on some
    b.ball(hair,0,0.17,-0.03,0.112,0.098,0.108,14);
    b.cyl(0xe8d6a0,0,0.222,0,0.19,0.19,0.016,undefined,22);b.cyl(0xe8d6a0,0,0.266,0,0.112,0.108,0.075,undefined,20);b.cyl(RED,0,0.246,0,0.1145,0.114,0.03,undefined,20);
    if(q.style%2)for(const s of [-1,1])b.ball(hair,s*0.026,0.083,0.108,0.03,0.011,0.012,8);
    return;
  }
  if(role==='strong'){b.ball(hair,0,0.17,-0.03,0.112,0.09,0.108,14);b.box(hair,0,0.19,0.105,0.17,0.02,0.02);for(const s of [-1,1]){b.limb(hair,[s*0.01,0.085,0.118],[s*0.075,0.088,0.108],0.014);b.limb(hair,[s*0.075,0.088,0.108],[s*0.105,0.125,0.095],0.009)}return}
  if(role==='seer'){b.ball(0xc8282e,0,0.185,-0.02,0.122,0.095,0.122,16);b.ball(0xc8282e,0,0.12,-0.075,0.1,0.11,0.07,12);for(let i=0;i<9;i++)b.ball(GOLD,(i-4)*0.024,0.196-0.0012*(i-4)**2,0.1-0.0022*(i-4)**2,0.011);for(const s of [-1,1]){b.ring(GOLD,s*0.112,0.075,0,0.026,0.005);b.limb(hair,[s*0.09,0.1,-0.04],[s*0.1,-0.12,0.0],0.03)}return}
  if(q.hat){b.ball(q.pants,0,0.19,-0.006,0.118,0.085,0.12,16);b.box(q.pants,0,0.19,0.14,0.14,0.012,0.11);b.ball(hair,0,0.13,-0.05,0.106,0.1,0.085,12);return}
  b.ball(hair,0,0.185,-0.018,0.116,0.088,0.116,16);b.ball(hair,0,0.13,-0.05,0.112,0.12,0.086,14);
  if(q.style===1){b.ball(hair,0,0.02,-0.07,0.1,0.15,0.055,12)}                       // long
  else if(q.style===2){b.ball(hair,0,0.19,-0.13,0.05);b.ball(hair,0,0.1,-0.17,0.035,0.09,0.035,10)}   // ponytail
  else if(q.style===3)for(let i=0;i<12;i++)b.ball(hair,Math.cos(i*0.53)*0.1,0.2+0.035*Math.sin(i*2),Math.sin(i*0.53)*0.1-0.02,0.045,0.045,0.045,8);   // curls
}
const TAU12=Math.PI/6;
function bodyPaint(b,q){
  const w=q.wide;
  b.ball(q.pants,0,0.02,0,0.158*w,0.11,0.118*w,16);
  if(q.dress){b.cyl(q.shirt,0,-0.12,0,0.27*w,0.14*w,0.36,undefined,18)}
  b.cyl(q.shirt,0,0.2,0,0.145*w,0.165*w,0.3,undefined,18);b.ball(q.shirt,0,0.345,0,0.19*w,0.115,0.168*w,16);b.ball(q.shirt,0,0.06,0,0.15*w,0.07,0.116*w,14);
  if(q.role==='worker'){   // a striped waistcoat and a bow tie
    for(let i=0;i<9;i++){const a=-1.25+i*0.3125;b.box(i%2?CREAM:RED,Math.sin(a)*0.168*w,0.2,Math.cos(a)*0.158*w,0.056,0.34,0.02,rot(0,a,0))}
    for(let i=0;i<5;i++){const a=2.3+i*0.42;b.box(i%2?CREAM:RED,Math.sin(a)*0.165*w,0.2,Math.cos(a)*0.158*w,0.075,0.34,0.02,rot(0,a,0))}
    for(const s of [-1,1])b.cyl(RED,s*0.035,0.43,0.115,0.006,0.03,0.055,rot(0,0,s*Math.PI/2),8);b.ball(GOLD,0.09,0.29,0.165*w,0.018,0.018,0.008,8);
  }else if(q.role==='clown'){
    for(let i=0;i<12;i++){const a=i*0.55;b.ball(i%2?q.suit[2]:q.suit[1],Math.sin(a)*0.172*w,0.06+(i*0.37%1)*0.32,Math.cos(a)*0.162*w,0.032,0.032,0.018,8)}
    for(let i=0;i<14;i++){const a=i*Math.PI/7;b.ball(i%2?0xffffff:q.suit[2],Math.sin(a)*0.13,0.455,Math.cos(a)*0.12,0.052,0.022,0.052,8)}   // the ruff
  }else if(q.role==='strong'){for(let i=0;i<16;i++){const a=i*0.9;b.ball(0x5a3410,Math.sin(a)*0.17*w,0.1+(i*0.37%1)*0.2,Math.cos(a)*0.16*w,0.03,0.024,0.02,7)}b.ball(q.skin,0,0.37,0.05,0.15*w,0.09,0.12*w,14);b.cyl(0x3a2a20,0,0.06,0,0.156*w,0.156*w,0.07,undefined,20);b.box(GOLD,0,0.06,0.15*w,0.11,0.07,0.02)
  }else if(q.role==='seer'){for(let i=0;i<10;i++){const a=-1+i*0.22;b.ball(GOLD,Math.sin(a)*0.13,0.36-0.05*Math.cos(a*1.4),0.13+0.03*Math.cos(a),0.014)}for(let i=0;i<12;i++){const a=i*TAU12;b.ball(0xe0a030,Math.sin(a)*0.25,-0.28,Math.cos(a)*0.25,0.02)}
  }else if(q.style===0&&!q.dress)for(const y of [0.14,0.22,0.3])b.cyl(CREAM,0,y,0,0.162*w,0.165*w,0.026,undefined,18);
}
const HOLD={
  balloon(b,q){b.bar(0xe8e4da,[0,-0.56,0.04],[0.1,0.75,0.1],0.004);b.ball([RED,BLUE,GOLD,GREEN,PURPLE,PINK][q%6],0.1,0.95,0.1,0.165,0.2,0.165,16);b.cyl([RED,BLUE,GOLD,GREEN,PURPLE,PINK][q%6],0.1,0.745,0.1,0.02,0.006,0.03,undefined,8)},
  candy(b,q){b.bar(0xf2ece0,[0,-0.6,0.05],[0,-0.3,0.12],0.009);const c=q%2?0xf7a8cc:0xa8d8f5;b.ball(c,0,-0.18,0.15,0.1,0.13,0.1,12);b.ball(c,0.05,-0.12,0.17,0.07,0.08,0.07,10);b.ball(c,-0.05,-0.13,0.13,0.07,0.08,0.07,10)},
  popcorn(b){for(let i=0;i<8;i++){const a=i*Math.PI/4;b.box(i%2?CREAM:RED,Math.sin(a)*0.058,-0.5,0.09+Math.cos(a)*0.058,0.046,0.17,0.008,rot(0,a,0))}for(let i=0;i<9;i++)b.ball(0xfbf0c8,Math.sin(i*2.4)*0.04,-0.4+0.012*(i%3),0.09+Math.cos(i*2.4)*0.04,0.026,0.024,0.026,7)},
  feather(b){b.bar(0xf4f0e6,[0,-0.58,0.04],[0,-0.62,0.5],0.008);for(let i=0;i<9;i++)b.ball([0xff7ab0,0xffd23f][i%2],0,-0.6,0.2+i*0.04,0.05-0.003*Math.abs(i-4),0.014,0.035,7)},
  mallet(b){b.bar(0x8a5a34,[0,-0.6,-0.1],[0,-0.6,0.8],0.02);b.cyl(0x6e3f22,0,-0.6,0.86,0.095,0.095,0.3,rot(0,0,Math.PI/2));for(const s of [-1,1])b.cyl(0xb7b0a4,s*0.15,-0.6,0.86,0.1,0.1,0.03,rot(0,0,Math.PI/2))},
};
export function carnivalPersonModel({role='goer',seed=0,hold=null}={}){
  const q=look(role,seed|0),key=role+(seed|0),root=new THREE.Group(),all=new THREE.Group();root.add(all);
  const torso=pivot(all,0,0.86,0,shape(key+':body',b=>bodyPaint(b,q)));
  const head=pivot(torso,0,0.5,0,shape(key+':head',b=>headPaint(b,q)));
  const big=role==='clown';
  const legs=[-1,1].map(s=>pivot(all,s*0.082,0.86,0,shape(key+':leg',b=>{
    const c=q.dress?q.skin:q.pants;
    b.limb(c,[0,-0.06,0],[0,-0.42,0.012],0.068);b.limb(c,[0,-0.42,0.012],[0,-0.74,0],big?0.075:0.052);
    if(big){b.cyl(q.suit[2],0,-0.72,0,0.1,0.075,0.05);b.ball(q.suit[2],0,-0.81,0.11,0.082,0.055,0.2,14);b.ball(CREAM,0,-0.79,0.26,0.07,0.045,0.07,10)}
    else b.ball(q.shoe,0,-0.815,0.05,0.056,0.045,0.12,12);
  })));
  const sleeve=q.role==='goer'||q.role==='kid'?0.45:1,bare=q.role==='strong';
  const arms=[-1,1].map(s=>pivot(torso,s*0.205*q.wide,0.4,0,shape(key+':arm',b=>{
    if(bare){b.ball(q.skin,0,-0.02,0,0.1,0.1,0.1,12);b.limb(q.skin,[0,-0.04,0],[0,-0.25,0],0.082);b.limb(q.skin,[0,-0.27,0],[0,-0.48,0.03],0.064);b.ball(q.skin,0,-0.57,0.04,0.062,0.068,0.055,10);b.cyl(0x3a2a20,0,-0.49,0.032,0.064,0.064,0.05);return}
    b.limb(q.shirt,[0,0,0],[0,-0.27*sleeve,0],0.052);if(sleeve<1)b.limb(q.skin,[0,-0.1,0],[0,-0.27,0],0.04);
    b.limb(sleeve<1?q.skin:q.shirt,[0,-0.27,0],[0,-0.5,0.03],sleeve<1?0.036:0.045);
    b.ball(big?0xffffff:q.skin,0,-0.57,0.04,big?0.055:0.04,big?0.06:0.05,big?0.045:0.035,10);
  })));
  if(hold&&HOLD[hold])arms[1].add(shape('hold:'+hold+(seed%6),b=>HOLD[hold](b,seed)));
  // tempers and pie: a scowl to wear over the face, and a faceful of cream; both are made the first time they are needed
  let scowl=null,cream=null,mood=0;
  root.userData.mad=on=>{mood=on?1:0;if(on&&!scowl){scowl=shape('scowl'+(role==='clown'?1:0),b=>{for(const s of [-1,1])b.box(0x1a0e0a,s*0.043,0.184,0.113,0.062,0.017,0.012,rot(0.1,0,s*0.5));b.box(0x5a1218,0,0.057,0.112,0.056,0.011,0.012);for(const s of [-1,1])b.box(0x5a1218,s*0.032,0.05,0.109,0.02,0.01,0.012,rot(0,0,-s*0.7))});head.add(scowl)}if(scowl)scowl.visible=!!on};
  root.userData.pied=on=>{if(on&&!cream){cream=shape('creamface',b=>{b.ball(0xfff8ea,0,0.12,0.075,0.118,0.125,0.062,14);for(let i=0;i<8;i++){const a=i*0.8;b.ball(0xfffdf6,Math.cos(a)*0.09,0.12+Math.sin(a)*0.1,0.1,0.042,0.04,0.034,8)}b.ball(0xfff8ea,0.03,-0.03,0.1,0.03,0.07,0.03,8);b.ball(0xfff8ea,-0.05,-0.01,0.1,0.022,0.05,0.026,8);for(const s of [-1,1])b.ball(0x1c1410,s*0.042,0.15,0.133,0.017,0.017,0.009,8);b.ball(RED,-0.02,0.245,0.09,0.02)});head.add(cream)}if(cream)cream.visible=!!on};
  const juggle=role==='clown'?[0,1,2].map(i=>{const m=shape('ball'+i,b=>b.ball([RED,GOLD,BLUE][i],0,0,0,0.055),true);m.visible=false;all.add(m);return m}):[];
  const S=(role==='kid'?0.72:1)*q.tall;root.scale.setScalar(S);
  root.userData.parts={head,torso,arms,legs};
  root.userData.pose=(t,speed=0,state='',attack=0,armUp=0)=>{
    const ph=t*8.4,sw=sway(ph,0.62*speed);
    legs[0].rotation.set(sw,0,0);legs[1].rotation.set(-sw,0,0);all.position.y=bob(ph,0.03*speed);
    torso.rotation.set(0.05*speed,sway(ph,0.08*speed),sway(t*1.1+seed,0.015));
    head.rotation.set(sway(t*0.9+seed*2,0.05),sway(t*0.45+seed,0.32*(1-speed)),0);
    let l=-sw*0.8,r=sw*0.8,lz=-0.1,rz=0.1;
    if(hold==='balloon')r=-0.15;else if(hold==='candy'||hold==='popcorn')r=-1.15+sway(t*1.3+seed,0.12);
    if(state==='wave'){r=-2.75;rz=0.2+sway(t*7,0.35)}
    else if(state==='cheer'){l=-2.8+sway(t*9,0.25);r=-2.8-sway(t*9+1,0.25);all.position.y+=bob(t*5,0.08)}
    else if(state==='point'){r=-1.5;rz=0.35+sway(t*2,0.08);l=-0.3}
    else if(state==='fume'){r=-2.5+sway(t*13,0.28);rz=0.25;l=-0.5;lz=-0.55;torso.rotation.x=0.12}      // a shaken fist
    else if(state==='arms'){l=-0.95;r=-0.95;lz=0.62;rz=-0.62}                                              // arms folded
    else if(state==='bow'){const d=0.62+0.2*Math.sin(t*1.5);torso.rotation.set(d,0,0);head.rotation.set(-0.3*d,0,0);r=-1.0;rz=-0.95;l=0.75;lz=-0.5;legs[0].rotation.x=-0.18}
    else if(state==='throw'){r=-2.7+2.9*Math.min(1,Math.max(0,(t%1.2)-0.5)*4);l=-0.4}
    else if(state==='haul'){l=r=-1.32+sway(t*2.2,0.1);lz=0.3;rz=-0.3;torso.rotation.x=0.18}                 // both hands on a rope
    else if(state==='heave'){l=r=-1.5+sway(t*23,0.05);lz=0.3;rz=-0.3;torso.rotation.x=-0.12;head.rotation.x=-0.3}
    else if(state==='spread'){l=r=0;lz=-2.2+sway(t*9,0.05);rz=2.2-sway(t*8,0.05);legs[0].rotation.z=-0.42;legs[1].rotation.z=0.42;head.rotation.set(sway(t*7,0.1),sway(t*5,0.35),0)}   // strapped to a wheel
    else if(state==='sit'){legs[0].rotation.x=legs[1].rotation.x=-1.45;l=-0.5;r=-0.5+sway(t*3,0.1)}
    else if(state==='conjure'){l=-1.25+sway(t*2,0.14);r=-1.25-sway(t*2.3,0.14);lz=0.35+sway(t*1.7,0.1);rz=-0.35-sway(t*1.7,0.1);head.rotation.x=0.22}
    else if(state==='drive'){legs[0].rotation.x=legs[1].rotation.x=-1.3;l=-1.15;r=-1.15;lz=0.22;rz=-0.22}
    else if(state==='munch'){l=r=0.5;torso.rotation.x=0.85+sway(t*15,0.08);head.rotation.set(0.5+sway(t*17,0.12),0,0)}
    else if(state==='tickle'){r=-1.55+sway(t*17,0.22);rz=sway(t*21,0.18);l=-1.2+sway(t*15,0.2)}
    else if(state==='reach'){l=-1.35+sway(t*3,0.1);r=-1.35-sway(t*3+1,0.1)}
    else if(state==='juggle'){l=-1.15+sway(t*9,0.25);r=-1.15-sway(t*9,0.25);head.rotation.x=-0.25}
    juggle.forEach((m,i)=>{m.visible=state==='juggle';const u=((t*0.95+i/3)%1),x=(u<0.5?-1:1)*(0.22-Math.abs(((u*2)%1)-0.5)*0.0);const k=(u*2)%1,side=u<0.5?1:-1;m.position.set(side*(0.22-0.44*k),1.18+1.5*k*(1-k)*1.6,0.38)});
    if(mood){head.rotation.x=0.1;if(state!=='up')head.rotation.y*=0.3}
    if(state==='up')head.rotation.x=-0.75;
    if(armUp){l+=(-2.6-l)*armUp;r+=(-2.6-r)*armUp}
    if(attack>0){const a=attack<0.55?-2.7*(attack/0.55):-2.7+2.3*((attack-0.55)/0.45);l=r=a;lz=0.28;rz=-0.28;torso.rotation.x=attack>0.55?0.35:-0.1}
    arms[0].rotation.set(l,0,lz);arms[1].rotation.set(r,0,rz);
  };
  return adaptPose(root,['speed','state','attack','armUp']);
}

export function racingPigModel({color=0}={}){
  const bib=[RED,BLUE,GOLD,GREEN][color&3],skin=0xf2a6a8,deep=0xdc8488,root=new THREE.Group(),all=new THREE.Group();root.add(all);
  const body=pivot(all,0,0.34,0,shape('pig'+(color&3),b=>{
    b.ball(skin,0,0,0,0.19,0.18,0.31,20);b.ball(skin,0,0.02,-0.12,0.18,0.18,0.2,16);
    b.cyl(bib,0,0.0,0.03,0.194,0.194,0.26,rot(Math.PI/2,0,0),24);b.box(0xffffff,0,0.193,0.03,0.12,0.012,0.14);
    b.ring(deep,0,0.09,-0.33,0.035,0.012,rot(0,Math.PI/2,0),5);
  }));
  const head=pivot(body,0,0.06,0.3,shape('pighead',b=>{
    b.ball(skin,0,0.02,0.05,0.135,0.13,0.13,18);b.cyl(deep,0,-0.02,0.17,0.062,0.056,0.08,rot(Math.PI/2,0,0));
    for(const s of [-1,1]){b.ball(0x6a2c30,s*0.022,-0.02,0.212,0.011,0.015,0.006,8);b.ball(0x1c1012,s*0.062,0.07,0.15,0.016,0.019,0.012,8);b.ball(0xffffff,s*0.058,0.077,0.16,0.005,0.005,0.005,6);
      b.ball(deep,s*0.092,0.135,0.02,0.045,0.06,0.02,10)}
  }));
  const goggles=shape('piggoggles',b=>{for(const s of [-1,1]){b.ring(DARK,s*0.062,0.07,0.16,0.036,0.012);b.ball(0x7fd6f0,s*0.062,0.07,0.158,0.03,0.03,0.008,10)}b.cyl(DARK,0,0.06,0.03,0.139,0.139,0.022,rot(0.2,0,0),20)},true);
  goggles.visible=false;head.add(goggles);
  const legs=[[-0.1,0.19],[0.1,0.19],[-0.1,-0.19],[0.1,-0.19]].map(([x,z])=>pivot(all,x,0.24,z,shape('pigleg',b=>{b.limb(skin,[0,0,0],[0,-0.14,0],0.042);b.cyl(0x5a3436,0,-0.21,0,0.038,0.04,0.055)})));
  root.userData.goggles=on=>{goggles.visible=!!on};
  root.userData.pose=(t,speed=0)=>{
    const ph=t*19+color;legs.forEach((l,i)=>{l.rotation.x=Math.sin(ph+(i>1?1.9:0)+(i%2)*0.5)*0.95*speed});
    all.position.y=Math.abs(Math.sin(ph*0.5))*0.09*speed;body.rotation.x=Math.sin(ph)*0.09*speed;head.rotation.set(-Math.sin(ph)*0.1*speed+sway(t*1.4+color,0.06),sway(t*0.8+color*2,0.25*(1-speed)),0);
  };
  return adaptPose(root,['speed']);
}

export function duckyModel({kind=0}={}){
  const c=[0xf8d02c,0xf59ab8,0xe8a520][kind%3],root=new THREE.Group();
  root.add(shape('ducky'+kind%3,b=>{
    b.ball(c,0,0.05,0,0.085,0.062,0.11,16);b.ball(c,0,0.08,-0.1,0.035,0.03,0.05,10);b.ball(c,0,0.155,0.055,0.055,0.055,0.055,16);
    for(const s of [-1,1]){b.ball(c,s*0.078,0.07,-0.01,0.022,0.035,0.065,10);b.ball(0x16120e,s*0.026,0.172,0.1,0.009,0.011,0.007,8)}
    b.ball(0xf07a1e,0,0.148,0.113,0.026,0.011,0.026,10);
    if(kind%3===2){b.cyl(0x1c1a22,0,0.208,0.05,0.055,0.055,0.008);b.cyl(0x1c1a22,0,0.243,0.05,0.036,0.038,0.065);b.cyl(RED,0,0.219,0.05,0.0375,0.0375,0.014)}
  },true));
  root.userData.pose=(t,phase=0)=>{root.children[0].rotation.set(sway(t*2.1+phase,0.09),0,sway(t*1.7+phase,0.12));root.children[0].position.y=sway(t*2.4+phase,0.008)};
  return adaptPose(root,['phase']);
}
export const sackModel=()=>shape('sack',b=>{b.cyl(0xb08a55,0,0.36,0,0.2,0.25,0.72,undefined,16);b.ball(0xa67f4b,0,0.05,0,0.21,0.07,0.2,14);b.ring(0x8a6636,0,0.72,0,0.25,0.022,rot(Math.PI/2,0,0));b.box(0x7a3a2a,0,0.42,0.235,0.2,0.14,0.01)});
