// Keep Siege, the rules: a one-road tower defense with a defender side and an attacker side. Pure (no Three.js): the scene is
// src/keep-siege.js, and tools/keep_siege_test.mjs plays whole matches headless. The party leader's copy is the real one: it steps the
// match and applies everyone's intents; guests only hold a copy rebuilt from serialize()/deserialize().
// Field coordinates in meters: x from the attacker's camp (west) to the keep (east), z from the far fence (north) to the door (south).
import {mulberry32} from './lib/rng.js';
import {clamp} from './lib/math.js';
import {arcTargets,validateRemoteSwing} from './lib/melee.js';

export const FIELD={hw:22,hd:13};
export const ROAD=[[-19,0],[-12.5,-5.5],[-5.5,-5.5],[-2,2.5],[4.5,4.5],[9,-3.5],[14,-3],[17.6,0]];
export const PLOTS=[{x:-10.5,z:-8.6},{x:-7.2,z:-2.9},{x:-6,z:.2},{x:-.4,z:-1.8},{x:2.2,z:7},{x:5.4,z:-1.2},{x:11.6,z:-6.2},{x:12.4,z:.2}];
export const PADS={atk:{x:-2.8,z:9.2},def:{x:2.8,z:9.2}};
export const BARRACKS={x:15.6,z:4.2};          // the defender's recruiting hut beside the keep
export const CAMP={x:-18,z:5.2};              // the attacker's war tent
export const TILE=2;

export const MATCH={seconds:240,countdown:3,keepHp:220};
export const REMATCH_AFTER=4;
export const ECON={gold:140,goldRate:3.4,mana:80,manaRate:5.4,manaRamp:2};   // the mana rate grows by manaRamp per minute
export const UNIT={
  grunt:{side:'atk',cost:20,hp:44,speed:1.7,dps:9,keep:9,bounty:5},
  runner:{side:'atk',cost:15,hp:24,speed:3.1,dps:5,keep:6,bounty:3},
  brute:{side:'atk',cost:55,hp:165,speed:1.05,dps:16,keep:26,bounty:13,wreck:9},
  guard:{side:'def',cost:40,hp:80,speed:1.6,dps:12},
};
export const KINDS=['grunt','runner','brute','guard'];
export const TOWER={
  arrow:{cost:60,hp:150,range:6,dmg:9,cd:0.85,splash:0},
  cannon:{cost:100,hp:200,range:5.4,dmg:24,cd:2.3,splash:1.8},
};
export const TOWER_KINDS=['arrow','cannon'];
export const TRAP={cost:30,charges:8,dmg:15,hp:30};
export const LIMIT={minions:28,guards:8,traps:10};
export const HERO={reach:2.4,minionDmg:16,guardDmg:18,structureDmg:14,cooldown:0.48};
export const BOT={speed:3.4,cooldown:0.95,power:0.7,think:1.4};
export const KNOCK={reach:0.8,stun:1.5,immune:3.5,push:1.1};
export const SIDES=['def','atk'];

// ---- the road ----------------------------------------------------------------------------------------------------------
const SEG=[];let acc=0;
for(let i=0;i<ROAD.length-1;i++){const [ax,az]=ROAD[i],[bx,bz]=ROAD[i+1],len=Math.hypot(bx-ax,bz-az);SEG.push({ax,az,dx:(bx-ax)/len,dz:(bz-az)/len,len,at:acc});acc+=len}
export const ROAD_LEN=acc;
export const GUARD_STOP=6;                    // guards march no closer to the camp than this
export const TILE_COUNT=Math.ceil(ROAD_LEN/TILE);
export const tileOk=i=>Number.isInteger(i)&&i*TILE>=4&&(i+1)*TILE<=ROAD_LEN-3;
export function pointAt(s,off=0){
  const q=SEG.find(g=>s<g.at+g.len)||SEG[SEG.length-1],d=clamp(s-q.at,0,q.len);
  return {x:q.ax+q.dx*d-q.dz*off,z:q.az+q.dz*d+q.dx*off,dx:q.dx,dz:q.dz};
}
export function nearestRoad(x,z){
  let best={s:0,d:Infinity};
  for(const q of SEG){const u=clamp((x-q.ax)*q.dx+(z-q.az)*q.dz,0,q.len),d=Math.hypot(x-q.ax-q.dx*u,z-q.az-q.dz*u);if(d<best.d)best={s:q.at+u,d}}
  return best;
}
export const tileCenter=i=>pointAt((i+0.5)*TILE);

// ---- state -------------------------------------------------------------------------------------------------------------
const bot=side=>({x:side==='def'?13:-15,z:2.5,yaw:side==='def'?-Math.PI/2:Math.PI/2,sw:0,stun:0,immune:0,cool:0,think:0,task:null,goal:0,moving:false});
export function newSiege(seed=1,round=0){
  return {seed,round,rand:mulberry32(((seed>>>0)+round*7919)||1),phase:'lobby',t:0,count:0,winner:'',hp:MATCH.keepHp,gold:ECON.gold,mana:ECON.mana,nextId:1,
    units:[],towers:PLOTS.map(()=>null),traps:{},roles:{},swings:{},bots:{def:bot('def'),atk:bot('atk')},rate:{swing:{},buy:{}}};
}
export function resetMatch(G){const n=newSiege(G.seed,G.round+1);delete G.over;Object.assign(G,n);return G}   // sides are picked again
export const humans=(G,side)=>Object.values(G.roles).filter(r=>r[0]===side).length;
export const botPlays=(G,side)=>G.phase!=='lobby'&&G.phase!=='count'&&humans(G,side)===0;
export const timeLeft=G=>Math.max(0,MATCH.seconds-G.t);

export function setRole(G,id,side,name){
  if(!SIDES.includes(side))return false;
  G.roles[id]=[side,String(name||'Player').slice(0,16)];
  return true;
}
// Lobby bookkeeping: forget people who left, and count down once everyone present has picked a side. Returns 'horn' when the match starts.
export function muster(G,dt,present){
  for(const id of Object.keys(G.roles))if(!present.includes(id)){delete G.roles[id];delete G.swings[id]}
  if(G.phase!=='lobby'&&G.phase!=='count')return '';
  const ready=present.length>0&&present.every(id=>G.roles[id]);
  if(!ready){G.phase='lobby';G.count=0;return ''}
  if(G.phase==='lobby'){G.phase='count';G.count=present.length>1?MATCH.countdown:1}
  G.count-=dt;
  if(G.count>0)return '';
  G.phase='play';G.t=0;G.count=0;
  return 'horn';
}

// ---- units -------------------------------------------------------------------------------------------------------------
const place=u=>{const p=pointAt(u.s,u.off);u.x=p.x;u.z=p.z;u.dx=p.dx;u.dz=p.dz;return u};
function addUnit(G,kind,s){
  const u=place({id:G.nextId++,k:kind,s,off:(G.rand()-0.5)*1.2,hp:UNIT[kind].hp,fight:false,tile:-1});
  G.units.push(u);return u;
}
const living=(G,side)=>G.units.filter(u=>UNIT[u.k].side===side&&u.hp>0);
export function send(G,kind){
  const d=UNIT[kind];
  if(G.phase!=='play'||!d||d.side!=='atk'||G.mana<d.cost||living(G,'atk').length>=LIMIT.minions)return false;
  G.mana-=d.cost;addUnit(G,kind,0.3);return true;
}
export function recruit(G){
  const d=UNIT.guard;
  if(G.phase!=='play'||G.gold<d.cost||living(G,'def').length>=LIMIT.guards)return false;
  G.gold-=d.cost;addUnit(G,'guard',ROAD_LEN-1);return true;
}
export function build(G,plot,type){
  const d=TOWER[type];
  if(G.phase!=='play'||!d||!Number.isInteger(plot)||plot<0||plot>=PLOTS.length||G.towers[plot]||G.gold<d.cost)return false;
  G.gold-=d.cost;G.towers[plot]={type,hp:d.hp,cd:0.5,n:0,tx:0,tz:0};return true;
}
export function layTrap(G,tile){
  if(G.phase!=='play'||!tileOk(tile)||G.traps[tile]||G.gold<TRAP.cost||Object.keys(G.traps).length>=LIMIT.traps)return false;
  G.gold-=TRAP.cost;G.traps[tile]={charges:TRAP.charges,hp:TRAP.hp};return true;
}
function reap(G){
  G.units=G.units.filter(u=>{
    if(u.hp>0)return true;
    if(UNIT[u.k].side==='atk'&&!u.through)G.gold+=UNIT[u.k].bounty;
    return false;
  });
}

// One swing by a hero of `side` standing at (x,z) facing yaw. The defender cuts minions; the attacker cuts guards, towers and traps.
// Returns how many things it hit.
export function strike(G,side,x,z,yaw,power=1){
  if(G.phase!=='play')return 0;
  let n=0;
  if(side==='def'){
    for(const u of arcTargets(x,z,yaw,living(G,'atk'),HERO.reach)){u.hp-=HERO.minionDmg*power;n++}
  }else{
    for(const u of arcTargets(x,z,yaw,living(G,'def'),HERO.reach)){u.hp-=HERO.guardDmg*power;n++}
    const towers=G.towers.map((tw,i)=>tw&&{x:PLOTS[i].x,z:PLOTS[i].z,i}).filter(Boolean);
    for(const q of arcTargets(x,z,yaw,towers,HERO.reach+0.6)){const tw=G.towers[q.i];tw.hp-=HERO.structureDmg*power;n++;if(tw.hp<=0)G.towers[q.i]=null}
    const traps=Object.keys(G.traps).map(k=>{const c=tileCenter(+k);return {x:c.x,z:c.z,k}});
    for(const q of arcTargets(x,z,yaw,traps,HERO.reach+0.3)){const tr=G.traps[q.k];tr.hp-=HERO.structureDmg*power;n++;if(tr.hp<=0)delete G.traps[q.k]}
  }
  reap(G);
  return n;
}
export const countSwing=(G,id)=>{G.swings[id]=(G.swings[id]||0)%999+1};

// A request from a player (the leader's own, or a guest's relayed one). pose = [x,y,z,yaw,...] of the sender as the leader knows it;
// now = the leader's clock in seconds. Everything is checked here: role, distance, cost and rate. Returns true when it was carried out.
export function applyIntent(G,id,kind,data,pose,now,name){
  if(!pose||![pose[0],pose[2],pose[3]].every(Number.isFinite))return false;
  const x=pose[0],z=pose[2],near=(p,r)=>Math.hypot(x-p.x,z-p.z)<=r;
  if(kind==='role'){
    if(!SIDES.includes(data)||!near(PADS[data],2.2))return false;
    // after a match, a pad starts the next one, once the result has had a moment on the board
    if(G.phase==='over'){if((G.over||0)<REMATCH_AFTER)return false;resetMatch(G)}
    // no changing sides in the middle of a match
    if(G.phase==='play'&&G.roles[id])return false;
    return setRole(G,id,data,name);
  }
  const role=G.roles[id]?.[0];
  if(!role)return false;
  if(G.phase!=='play')return false;
  if(kind==='swing'){
    if(!validateRemoteSwing(G.rate.swing[id],now,pose,{minGap:0.38}))return false;
    G.rate.swing[id]=now;countSwing(G,id);strike(G,role,x,z,pose[3]);return true;
  }
  const spend=fn=>{if(now-(G.rate.buy[id]??-9)<0.25)return false;const ok=fn();if(ok)G.rate.buy[id]=now;return ok};
  if(kind==='build')return role==='def'&&!!data&&!!PLOTS[data.plot]&&near(PLOTS[data.plot],4)&&spend(()=>build(G,data.plot,data.type));
  if(kind==='trap')return role==='def'&&tileOk(data)&&near(tileCenter(data),4.5)&&spend(()=>layTrap(G,data));
  if(kind==='recruit')return role==='def'&&near(BARRACKS,4.5)&&spend(()=>recruit(G));
  if(kind==='send')return role==='atk'&&near(CAMP,4.5)&&spend(()=>send(G,data));
  return false;
}
export const INTENTS=['role','swing','build','trap','recruit','send'];
// the shape check the relay runs before anything reaches the leader
export function validIntent(kind,data){
  if(!INTENTS.includes(kind))return false;
  if(data===undefined||data===null)return kind==='swing'||kind==='recruit';
  if(typeof data==='string')return data.length<=8;
  if(typeof data==='number')return Number.isInteger(data)&&data>=0&&data<200;
  return kind==='build'&&Number.isInteger(data.plot)&&TOWER_KINDS.includes(data.type);
}

// ---- one step of the match -----------------------------------------------------------------------------------------------
function stepUnits(G,dt){
  const minions=living(G,'atk'),guards=living(G,'def');
  for(const u of G.units)u.fight=false;
  // a guard and a minion that meet on the road stop and trade blows
  for(const g of guards){
    let foe=null,best=1.2;
    for(const m of minions){const d=Math.abs(m.s-g.s);if(m.hp>0&&d<best){best=d;foe=m}}
    if(!foe)continue;
    g.fight=true;foe.fight=true;foe.hp-=UNIT.guard.dps*dt;
    if(foe.foe===undefined)foe.foe=g;
  }
  for(const m of minions){if(m.foe){m.foe.hp-=UNIT[m.k].dps*dt;m.foe=undefined}}
  for(const u of G.units){
    const d=UNIT[u.k];
    if(u.hp<=0||u.fight)continue;
    u.s=d.side==='atk'?u.s+d.speed*dt:Math.max(GUARD_STOP,u.s-d.speed*dt);
    place(u);
  }
  for(const u of minions){
    if(u.hp<=0)continue;
    const d=UNIT[u.k];
    if(d.wreck)G.towers.forEach((tw,i)=>{if(tw&&Math.hypot(PLOTS[i].x-u.x,PLOTS[i].z-u.z)<3.4){tw.hp-=d.wreck*dt;if(tw.hp<=0)G.towers[i]=null}});
    const tile=Math.floor(u.s/TILE),tr=G.traps[tile];
    if(tr&&u.tile!==tile){u.tile=tile;u.hp-=TRAP.dmg;if(--tr.charges<=0)delete G.traps[tile]}
    if(u.hp>0&&u.s>=ROAD_LEN){G.hp=Math.max(0,G.hp-d.keep);u.hp=0;u.through=true}
  }
}
function stepTowers(G,dt){
  const minions=living(G,'atk');
  G.towers.forEach((tw,i)=>{
    if(!tw)return;
    const d=TOWER[tw.type],p=PLOTS[i];
    tw.cd-=dt;
    if(tw.cd>0)return;
    let target=null;
    for(const u of minions)if(u.hp>0&&Math.hypot(u.x-p.x,u.z-p.z)<=d.range&&(!target||u.s>target.s))target=u;
    if(!target)return;
    tw.cd=d.cd;tw.n=tw.n%999+1;tw.tx=target.x;tw.tz=target.z;
    if(d.splash){for(const u of minions)if(Math.hypot(u.x-target.x,u.z-target.z)<=d.splash)u.hp-=d.dmg}
    else target.hp-=d.dmg;
  });
}

// ---- the computer players ------------------------------------------------------------------------------------------------
const flat=(a,b)=>Math.hypot(a.x-b.x,a.z-b.z);
function walk(b,to,stop,dt){
  const dx=to.x-b.x,dz=to.z-b.z,d=Math.hypot(dx,dz);
  if(d>1e-3)b.yaw=Math.atan2(dx,-dz);
  if(d<=stop)return true;
  const k=Math.min(d-stop,BOT.speed*dt)/d;
  b.x=clamp(b.x+dx*k,-FIELD.hw+1,FIELD.hw-1);b.z=clamp(b.z+dz*k,-FIELD.hd+1,FIELD.hd-1);b.moving=true;
  return false;
}
function botSwing(G,side,b){
  if(b.cool>0)return;
  b.cool=BOT.cooldown;b.sw=b.sw%999+1;strike(G,side,b.x,b.z,b.yaw,BOT.power);
}
function botDefend(G,b,dt){
  const minions=living(G,'atk'),lead=minions.reduce((a,u)=>!a||u.s>a.s?u:a,null);
  if(b.think<=0){
    b.think=BOT.think*(0.8+G.rand()*0.6);
    const guards=living(G,'def').length;
    if(lead&&lead.s>ROAD_LEN-18&&guards<3&&G.gold>=UNIT.guard.cost)recruit(G);
    else if(lead&&G.gold>=TRAP.cost+40&&G.rand()<0.3){
      const tile=Math.floor((lead.s+5)/TILE);
      layTrap(G,tile);
    }
    const free=PLOTS.map((p,i)=>i).filter(i=>!G.towers[i]);
    if(!b.task&&free.length&&G.gold>=TOWER.arrow.cost){
      // towers go where the minions bunch, and lean toward the keep
      let best=-1,score=-1e9;
      for(const i of free){
        const p=PLOTS[i],v=minions.filter(u=>flat(u,p)<8).length*2+nearestRoad(p.x,p.z).s/ROAD_LEN*4+G.rand()*3-flat(b,p)*0.08;
        if(v>score){score=v;best=i}
      }
      const cannon=G.gold>=TOWER.cannon.cost&&minions.length>=3&&G.rand()<0.55;
      b.task={plot:best,type:cannon?'cannon':'arrow'};
    }
  }
  const near=minions.find(u=>flat(u,b)<HERO.reach-0.3);
  if(b.task){
    const p=PLOTS[b.task.plot];
    if(G.towers[b.task.plot])b.task=null;
    else if(walk(b,p,2.2,dt)){build(G,b.task.plot,b.task.type);b.task=null}
    if(near){b.yaw=Math.atan2(near.x-b.x,-(near.z-b.z));botSwing(G,'def',b)}
    return;
  }
  if(near){walk(b,near,1.4,dt);botSwing(G,'def',b)}
  else if(lead&&lead.s>ROAD_LEN*0.35)walk(b,lead,1.4,dt);
  else walk(b,{x:11,z:1},0.3,dt);
}
function botAttack(G,b,dt){
  if(b.think<=0){
    // save up, then send the lot
    if(!b.goal)b.goal=50+G.rand()*70;
    if(G.mana>=b.goal||b.task){
      b.task=true;
      const r=G.rand(),kind=G.mana>=UNIT.brute.cost&&r<0.35?'brute':r<0.68?'grunt':'runner';
      if(!send(G,kind)){b.task=null;b.goal=0}
      b.think=0.55;
    }else b.think=1;
  }
  let target=null,best=1e9,stop=2;
  G.towers.forEach((tw,i)=>{if(tw){const d=flat(b,PLOTS[i]);if(d<best){best=d;target=PLOTS[i]}}});
  for(const k of Object.keys(G.traps)){const c=tileCenter(+k),d=flat(b,c)+3;if(d<best){best=d;target=c;stop=1.5}}
  for(const g of living(G,'def')){const d=flat(b,g);if(d<HERO.reach+0.6&&d-4<best){best=d-4;target=g;stop=1.6}}
  if(target){if(walk(b,target,stop,dt))botSwing(G,'atk',b)}
  else{const lead=living(G,'atk').reduce((a,u)=>!a||u.s>a.s?u:a,null);walk(b,lead||{x:-12,z:1},1.6,dt)}
}
function stepBot(G,side,dt){
  const b=G.bots[side];
  b.moving=false;b.cool-=dt;b.think-=dt;
  if(b.immune>0)b.immune-=dt;
  if(b.stun>0){b.stun-=dt;return}
  // the other side's soldiers shove a computer player just as they shove a person
  if(b.immune<=0){
    const foe=living(G,side==='def'?'atk':'def').find(u=>flat(u,b)<KNOCK.reach);
    if(foe){
      const d=flat(foe,b)||1;
      b.x=clamp(b.x+(b.x-foe.x)/d*KNOCK.push,-FIELD.hw+1,FIELD.hw-1);b.z=clamp(b.z+(b.z-foe.z)/d*KNOCK.push,-FIELD.hd+1,FIELD.hd-1);
      b.stun=KNOCK.stun;b.immune=KNOCK.immune;return;
    }
  }
  if(side==='def')botDefend(G,b,dt);else botAttack(G,b,dt);
}

export function step(G,dt){
  if(G.phase==='over'){G.over=(G.over||0)+dt;return}
  if(G.phase!=='play')return;
  G.t+=dt;
  G.gold=Math.min(999,G.gold+ECON.goldRate*dt);
  G.mana=Math.min(999,G.mana+(ECON.manaRate+ECON.manaRamp*Math.floor(G.t/60))*dt);
  for(const side of SIDES)if(botPlays(G,side))stepBot(G,side,dt);
  stepUnits(G,dt);
  stepTowers(G,dt);
  reap(G);
  if(G.hp<=0){G.phase='over';G.winner='atk'}
  else if(G.t>=MATCH.seconds){G.phase='over';G.winner='def'}
}

// ---- the shared copy: small and rounded, sent about ten times a second -----------------------------------------------------
const PHASES=['lobby','count','play','over'];
const r1=v=>Math.round(v*10)/10,r2=v=>Math.round(v*100)/100;
export function serialize(G){
  return {p:PHASES.indexOf(G.phase),ro:G.round,t:r2(G.t),c:r2(G.count),w:G.winner,h:r1(G.hp),g:r1(G.gold),m:r1(G.mana),n:G.nextId,
    u:G.units.map(u=>[u.id,KINDS.indexOf(u.k),r2(u.s),r2(u.off),Math.ceil(u.hp),u.fight?1:0]),
    tw:G.towers.map(t=>t?[TOWER_KINDS.indexOf(t.type),Math.ceil(t.hp),t.n,r1(t.tx),r1(t.tz)]:0),
    tr:Object.entries(G.traps).map(([k,t])=>[+k,t.charges,Math.ceil(t.hp)]),
    r:G.roles,sw:G.swings,
    a:SIDES.map(s=>{const b=G.bots[s];return [r2(b.x),r2(b.z),r2(b.yaw),b.sw,r1(Math.max(0,b.stun)),b.moving?1:0]})};
}
export function deserialize(G,q){
  if(!q||typeof q!=='object'||!PHASES[q.p]||!Array.isArray(q.u)||!Array.isArray(q.tw))return false;
  const num=(v,a,b,d=0)=>Number.isFinite(v)?clamp(v,a,b):d;
  if(Number.isInteger(q.ro)&&q.ro!==G.round){G.round=q.ro;G.rand=mulberry32(((G.seed>>>0)+q.ro*7919)||1)}
  G.phase=PHASES[q.p];G.t=num(q.t,0,999);G.count=num(q.c,0,9);G.winner=q.w==='atk'||q.w==='def'?q.w:'';
  G.hp=num(q.h,0,MATCH.keepHp);G.gold=num(q.g,0,999);G.mana=num(q.m,0,999);G.nextId=num(q.n,1,1e9,1);
  const old=new Map(G.units.map(u=>[u.id,u]));
  G.units=q.u.slice(0,48).filter(a=>Array.isArray(a)&&KINDS[a[1]]).map(a=>{
    const s=num(a[2],0,ROAD_LEN),u=old.get(a[0])||{tile:-1};
    // remember the tile a unit stands on, so a new leader does not spring the same trap twice
    return place(Object.assign(u,{id:a[0]|0,k:KINDS[a[1]],s,off:num(a[3],-1,1),hp:num(a[4],0,999),fight:!!a[5],tile:Math.floor(s/TILE)}));
  });
  G.towers=PLOTS.map((p,i)=>{const a=q.tw[i];return Array.isArray(a)&&TOWER_KINDS[a[0]]?
    {type:TOWER_KINDS[a[0]],hp:num(a[1],0,999),cd:G.towers[i]?.cd??0.5,n:a[2]|0,tx:num(a[3],-30,30),tz:num(a[4],-30,30)}:null});
  G.traps={};for(const a of Array.isArray(q.tr)?q.tr.slice(0,LIMIT.traps):[])if(tileOk(a?.[0]))G.traps[a[0]]={charges:num(a[1],0,99),hp:num(a[2],0,999)};
  G.roles={};for(const [id,v] of Object.entries(q.r||{}).slice(0,16))if(Array.isArray(v)&&SIDES.includes(v[0]))G.roles[id]=[v[0],String(v[1]).slice(0,16)];
  G.swings={};for(const [id,v] of Object.entries(q.sw||{}).slice(0,16))G.swings[id]=v|0;
  SIDES.forEach((s,i)=>{const a=q.a?.[i],b=G.bots[s];if(Array.isArray(a)){b.x=num(a[0],-FIELD.hw,FIELD.hw);b.z=num(a[1],-FIELD.hd,FIELD.hd);b.yaw=num(a[2],-7,7);b.sw=a[3]|0;b.stun=num(a[4],0,9);b.moving=!!a[5]}});
  return true;
}
