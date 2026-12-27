// Keep Siege, the rules: a tower defense with a defender side and an attacker side on one of several maps (src/keep-siege-maps.js).
// Pure (no Three.js): the scene is src/keep-siege.js, ranks and stars are src/keep-siege-progress.js, and tools/keep_siege_test.mjs plays
// whole matches headless. The party leader's copy is the real one: it steps the match and applies everyone's intents; guests only hold a
// copy rebuilt from serialize()/deserialize().
import {mulberry32} from './lib/rng.js';
import {clamp} from './lib/math.js';
import {inArc,validateRemoteSwing} from './lib/melee.js';
import {FIELD,PADS,TABLE,MAPS,MAP_IDS,pointAt,nearestRoad,tileAt} from './keep-siege-maps.js';

export * from './keep-siege-maps.js';

export const MATCH={seconds:240,countdown:3,keepHp:260};
export const REMATCH_AFTER=4;
export const ECON={gold:140,goldRate:3.3,goldRamp:0.6,mana:120,manaRate:8,manaRamp:2.4};   // rates grow by their ramp per minute
// Comebacks: the defender earns up to `gold` more as the keep is worn down; after `after` seconds with the keep still above `healthy`,
// the attacker earns `mana` more.
export const COMEBACK={gold:0.3,mana:0.15,after:110,healthy:0.75};
export const MAX_RANK=10;
export const SIDES=['def','atk'];

// ---- soldiers ------------------------------------------------------------------------------------------------------------
// rank = the Siege Rank that unlocks it. Behavior comes from the flags: fly, front (multiplier on towers' single-target shots),
// heavy (ballistas hit harder), heal, sapper, split, boss, haste, wreck, ranged, cleave, armor, max (alive at once), cooldown.
export const UNIT={
  grunt:{side:'atk',rank:1,name:'Grunt',blurb:'A plain imp with a club',cost:20,hp:42,speed:1.7,dps:9,keep:8,bounty:5},
  runner:{side:'atk',rank:1,name:'Runner',blurb:'Quick and frail',cost:15,hp:22,speed:3,dps:5,keep:5,bounty:3},
  brute:{side:'atk',rank:1,name:'Brute',blurb:'Slow, tough, breaks towers',cost:60,hp:134,speed:1.05,dps:15,keep:21,bounty:12,heavy:true,wreck:{dps:3,r:3.2}},
  shield:{side:'atk',rank:2,name:'Shieldbearer',blurb:'Shrugs off arrows and bolts',cost:40,hp:80,speed:1.35,dps:8,keep:13,bounty:8,heavy:true,front:0.4},
  sapper:{side:'atk',rank:4,name:'Sapper',blurb:'Blows up a tower by the road',cost:35,hp:28,speed:2.3,dps:4,keep:6,bounty:6,sapper:{reach:4.2,dmg:120}},
  bat:{side:'atk',rank:5,name:'Cinder Bat',blurb:'Flies over traps and cannons',cost:22,hp:30,speed:2.7,dps:0,keep:9,bounty:4,fly:true},
  shaman:{side:'atk',rank:6,name:'Shaman',blurb:'Heals the imps nearby',cost:40,hp:55,speed:1.5,dps:3,keep:6,bounty:9,heal:{r:3,hps:7}},
  magma:{side:'atk',rank:7,name:'Magma Slug',blurb:'Splits in three when it dies',cost:65,hp:110,speed:1.2,dps:10,keep:12,bounty:9,split:{kind:'maglet',n:3}},
  maglet:{side:'atk',rank:7,name:'Maglet',blurb:'A spat-out bit of slug',cost:0,hp:18,speed:2.3,dps:5,keep:4,bounty:2,sendable:false},
  warlord:{side:'atk',rank:9,name:'Warlord',blurb:'Boss: hastens imps, wrecks towers',cost:270,hp:700,speed:0.95,dps:28,keep:70,bounty:60,heavy:true,boss:true,max:1,
    cooldown:55,haste:{r:3.6,k:1.3},wreck:{dps:18,r:3.6}},
  guard:{side:'def',rank:1,name:'Guard',blurb:'Holds the road with a spear',cost:40,hp:80,speed:1.6,dps:12},
  archer:{side:'def',rank:3,name:'Archer',blurb:'Shoots imps and bats',cost:55,hp:50,speed:1.5,dps:4,ranged:{range:5.5,dmg:9,cd:1}},
  champion:{side:'def',rank:8,name:'Champion',blurb:'Armored knight, cleaves imps',cost:150,hp:210,speed:1.3,dps:12,armor:0.3,cleave:3,max:2},
};
export const KINDS=Object.keys(UNIT);
export const SEND_KINDS=KINDS.filter(k=>UNIT[k].side==='atk'&&UNIT[k].sendable!==false);
export const GUARD_KINDS=KINDS.filter(k=>UNIT[k].side==='def');

// ---- towers: levels[0] is what you build, each later level costs its own `cost` to upgrade to --------------------------------
// shot: 'single' (one target), 'splash' (around the target), 'cone' (everything in a short cone), 'chain' (lightning that jumps),
// 'line' (pierces everything along the bolt's way).
export const TOWER={
  arrow:{rank:1,name:'Arrow Tower',blurb:'Fast shots at one imp',shot:'single',air:true,levels:[
    {cost:60,hp:150,range:6,dmg:9,cd:0.93},{cost:50,hp:200,range:6.4,dmg:11,cd:0.85},{cost:80,hp:260,range:6.8,dmg:14,cd:0.75}]},
  cannon:{rank:1,name:'Cannon',blurb:'Splash damage, cannot hit bats',shot:'splash',air:false,levels:[
    {cost:100,hp:200,range:5.4,dmg:25,cd:2.2,splash:1.8},{cost:80,hp:260,range:5.8,dmg:34,cd:2.2,splash:2},{cost:120,hp:330,range:6.2,dmg:45,cd:2,splash:2.2}]},
  frost:{rank:3,name:'Frost Tower',blurb:'Slows a whole bunch of imps',shot:'splash',air:true,levels:[
    {cost:70,hp:160,range:5.2,dmg:3,cd:1.5,splash:2,slow:0.65,slowT:1.8},{cost:60,hp:210,range:5.6,dmg:5,cd:1.4,splash:2.2,slow:0.58,slowT:2},
    {cost:100,hp:270,range:6,dmg:8,cd:1.3,splash:2.4,slow:0.5,slowT:2.2}]},
  flame:{rank:4,name:'Flame Tower',blurb:'Short range, burns all in a cone',shot:'cone',air:true,levels:[
    {cost:110,hp:200,range:4.2,dmg:3,cd:0.5,cone:0.8,burn:3.5,burnT:2},{cost:70,hp:260,range:4.6,dmg:4,cd:0.5,cone:0.8,burn:4.5,burnT:2},
    {cost:120,hp:330,range:5,dmg:5,cd:0.5,cone:0.8,burn:5.5,burnT:2.5}]},
  storm:{rank:6,name:'Storm Spire',blurb:'Lightning leaps through four',shot:'chain',air:true,levels:[
    {cost:120,hp:170,range:5.5,dmg:15,cd:1.6,chain:4,jump:2.8,keep:0.75},{cost:100,hp:220,range:6,dmg:22,cd:1.5,chain:4,jump:3,keep:0.78},
    {cost:150,hp:280,range:6.5,dmg:29,cd:1.4,chain:4,jump:3.2,keep:0.8}]},
  ballista:{rank:8,name:'Ballista',blurb:'Huge range, skewers big imps',shot:'line',air:true,levels:[
    {cost:185,hp:170,range:8.2,dmg:28,cd:4.3,width:0.75,pierce:2,heavy:1.6},{cost:120,hp:220,range:9.2,dmg:39,cd:3.9,width:0.85,pierce:3,heavy:1.6},
    {cost:170,hp:280,range:10.2,dmg:56,cd:3.7,width:0.9,pierce:3,heavy:1.7}]},
};
export const TOWER_KINDS=Object.keys(TOWER);
export const MAX_LEVEL=3;
export const towerStats=tw=>TOWER[tw.type].levels[tw.lv-1];

// ---- traps: on a road tile, for imps on the ground. charges = how many imps it takes before it is gone. -----------------------
export const TRAP={
  spikes:{rank:1,name:'Spikes',blurb:'Stabs each imp that crosses',cost:30,charges:8,hp:30,dmg:15},
  tar:{rank:2,name:'Tar Pit',blurb:'Slows imps for a long time',cost:35,charges:36,hp:40,slow:0.45,slowT:3},
  mine:{rank:5,name:'Fire Mine',blurb:'One blast that hits a crowd',cost:45,charges:1,hp:25,dmg:75,splash:2.2},
  snare:{rank:7,name:'Snare',blurb:'Holds the first few imps fast',cost:40,charges:4,hp:30,root:3.5},
};
export const TRAP_KINDS=Object.keys(TRAP);

export const LIMIT={minions:28,spill:36,guards:8,traps:10,events:6};   // spill: the most alive once slugs have split
export const WARBAND={costs:[110,180,260],hp:0.12,dmg:0.12,name:'Warband',blurb:'Imps get tougher and hit harder'};

// ---- the computer's difficulty -------------------------------------------------------------------------------------------
// think = seconds between decisions (x), eco = its income (x), waste = chance it buys something without thinking, cool/power = its blade
export const DIFF={
  recruit:{name:'Recruit',blurb:'A slow and careless foe',think:2,eco:0.75,waste:0.45,cool:1.3,power:0.6,speed:3},
  veteran:{name:'Veteran',blurb:'A fair fight',think:1,eco:0.98,waste:0.12,cool:1,power:1,speed:3.4},
  warlord:{name:'Warlord',blurb:'Quick, rich and ruthless',think:0.82,eco:1,defEco:0.85,waste:0,cool:0.94,power:1.02,speed:3.6},
};
export const DIFF_IDS=Object.keys(DIFF);
// The balance knob: the attacker's mana (start and rate) on each map, per difficulty, at each kit rank 1-9 (rank 10 adds only a banner),
// tuned by computer-against-computer play.
export const BALANCE={
  meadow:{recruit:[1.61,1.93,1.71,1.57,1.58,1.53,1.59,1.69,1.49],veteran:[1.38,1.62,1.59,1.65,1.65,1.6,1.65,1.67,1.47],warlord:[1.41,1.62,1.62,1.62,1.65,1.61,1.62,1.68,1.49]},
  pass:{recruit:[1.48,1.7,1.46,1.32,1.32,1.38,1.4,1.42,1.31],veteran:[1.26,1.38,1.4,1.41,1.39,1.4,1.39,1.46,1.23],warlord:[1.29,1.45,1.43,1.47,1.44,1.48,1.46,1.41,1.21]},
  canyon:{recruit:[3.3,3.58,3.23,2.1,2.2,2.23,2.34,2.21,2.09],veteran:[2.02,2.47,2.57,2.56,2.42,2.21,2.29,2.36,2.13],warlord:[2.02,2.41,2.58,2.52,2.4,2.25,2.34,2.32,2.07]},
  marsh:{recruit:[1.21,1.24,1.3,1.28,1.27,1.33,1.38,1.39,1.32],veteran:[1.25,1.36,1.4,1.41,1.42,1.42,1.41,1.48,1.34],warlord:[1.24,1.34,1.39,1.38,1.38,1.45,1.4,1.4,1.28]},
};
export const manaScale=G=>BALANCE[G.map][G.diff][Math.min(G.kit,9)-1];

export const KNOCK={reach:0.8,stun:1.5,immune:3.5,push:1.1};
export const GUARD_STOP=6;                    // defenders march no closer to a gate than this
export const BOT_THINK=1.4;

// ---- the heroes' weapons ---------------------------------------------------------------------------------------------------
// The room's numbers: hp damage = weapon dmg*8 (towers and traps *7), melee reach = range*1.92, the weapon's own cooldown and arc.
export const HERO={dmgK:8,structK:7,reachK:1.92,dpsCap:2,shotRange:14,cooldown:0.45};
// level-1 numbers of each Blacksmith weapon (src/items/weapons): the leader's fairness cap is measured from these, never a guest's word
export const WEAPON_BASE={
  sword:{dmg:2,cd:0.45,range:1.25,arc:100,multi:true,kb:0.15,stun:0.25},
  hammer:{dmg:4,cd:1.1,range:1.2,arc:80,multi:true,kb:0.9,stun:1.2},
  spear:{dmg:2.6,cd:0.7,range:1.9,arc:25,multi:false,kb:0.3,stun:0.3},
  censer:{dmg:1.6,cd:0.6,range:1.55,arc:140,multi:true,kb:0.25,stun:0.3},
  crossbow:{dmg:3,cd:0.9,range:14,kb:0.1,stun:0.2,shot:{speed:18,pierce:0,blast:0}},
  mallet:{dmg:1.4,cd:0.55,range:1.1,arc:80,multi:true,kb:0.7,stun:1.3},
};
const OWN_BLADE={dmg:2,cd:0.45,range:1.25,arc:100,multi:true};   // the room's sword (def) and cleaver (atk)
const fin=(v,a,b,d=0)=>Number.isFinite(v)?clamp(v,a,b):d;
// Rebuild a weapon's numbers from anything at all: known fields only, each clamped. Returns null for junk.
export function safeWeapon(st){
  if(!st||typeof st!=='object'||!(Number.isFinite(st.dmg)&&Number.isFinite(st.cd)&&st.dmg>0&&st.cd>0))return null;
  const out={dmg:fin(st.dmg,0,40),cd:fin(st.cd,0.25,2),range:fin(st.range,0.5,14,1.25),arc:fin(st.arc,10,180,100),multi:!!st.multi,
    kb:fin(st.kb,0,2),stun:fin(st.stun,0,2),bleed:fin(st.bleed,0,3),burn:fin(st.burn,0,3),root:fin(st.root,0,1),rootT:fin(st.rootT,0,3),
    shatter:fin(st.shatter,1,2.5,1),spin:fin(st.spin,0,0.6),quakeR:fin(st.quakeR,0,2),quakeT:fin(st.quakeT,0,2)};
  if(st.shot&&typeof st.shot==='object')out.shot={pierce:Math.round(fin(st.shot.pierce,0,5)),blast:fin(st.shot.blast,0,1.5),blastFrac:fin(st.shot.blastFrac,0,0.6,0.4)};
  return out;
}
// weapon damage per second, counting what bleeds and burns on
const dps=w=>(w.dmg+(w.bleed||0)*4+(w.burn||0)*3)/w.cd;
// The numbers a hero fights with in this room. weaponStats = the weapon's stats() (null: the room's own blade), baseStats = that weapon's
// level-1 stats, against which upgrades are capped at twice the damage per second.
export function heroStats(weaponStats,side,baseStats){
  const w=safeWeapon(weaponStats)||safeWeapon(OWN_BLADE),base=safeWeapon(weaponStats?baseStats:OWN_BLADE)||safeWeapon(OWN_BLADE);
  w.range=Math.min(w.range,(base.range||1.25)+1.5);w.arc=Math.min(w.arc,(base.arc||100)+75);
  if(baseStats?.shot&&!w.shot)w.shot={pierce:0,blast:0,blastFrac:0.4};
  const scale=Math.min(1,HERO.dpsCap*dps(base)/dps(w)),dmg=w.dmg*scale,shot=!!w.shot;
  return {side,kind:shot?'shot':'melee',dmg:dmg*HERO.dmgK,struct:dmg*HERO.structK,cd:w.cd,reach:shot?HERO.shotRange:w.range*HERO.reachK,
    minDot:Math.min(0.97,Math.cos(w.arc*Math.PI/360)*0.5),multi:w.multi,kb:w.kb,stun:w.stun,bleed:w.bleed*HERO.dmgK*scale,burn:w.burn*HERO.dmgK*scale,
    root:w.root,rootT:w.rootT||1.5,shatter:Math.max(1,Math.min(w.shatter,HERO.dpsCap*dps(base)/(dps(w)*scale))),spin:w.spin,quakeR:w.quakeR,quakeT:w.quakeT,
    pierce:w.shot?.pierce||0,blast:w.shot?.blast||0,blastFrac:w.shot?.blastFrac||0};
}
export const gearStats=(gear,side)=>gear&&WEAPON_BASE[gear.w]&&gear.st?heroStats(gear.st,side,WEAPON_BASE[gear.w]):heroStats(null,side);
export const heroFor=(G,id,side)=>gearStats(G.gear[id],side);

// ---- state -------------------------------------------------------------------------------------------------------------
export const mapOf=G=>MAPS[G.map];
const botStart=(map,side)=>side==='def'?{x:13,z:2.5,yaw:-Math.PI/2}:{x:map.camp.x+2,z:map.camp.z-2.5,yaw:Math.PI/2};
const bot=(map,side)=>({...botStart(map,side),sw:0,stun:0,immune:0,cool:0,think:0,task:null,plan:[],goal:0,moving:false});
// opts: {map, diff, kit, pilot} (pilot: a computer profile per side, used by the balance tests)
export function newSiege(seed=1,round=0,opts={}){
  const map=MAPS[opts.map]?opts.map:'meadow',diff=DIFF[opts.diff]?opts.diff:'veteran';
  const G={seed,round,rand:mulberry32(((seed>>>0)+round*7919)||1),map,diff,kit:opts.kit||1,pilot:opts.pilot||null,phase:'lobby',t:0,count:0,winner:'',
    hp:MATCH.keepHp,gold:ECON.gold,mana:ECON.mana,wb:0,bossCd:0,lane:0,nextId:1,evn:0,events:[],
    acc:0,units:[],towers:MAPS[map].plots.map(()=>null),traps:{},roles:{},gear:{},dealt:{},swings:{},aim:{},
    bots:{def:bot(MAPS[map],'def'),atk:bot(MAPS[map],'atk')},rate:{swing:{},buy:{}}};
  G.mana=ECON.mana*manaScale(G);
  return G;
}
export function resetMatch(G,opts={}){   // sides are picked again; the map, difficulty and everyone's gear stay
  const n=newSiege(G.seed,G.round+1,{map:opts.map||G.map,diff:opts.diff||G.diff,kit:kitRank(G),pilot:G.pilot});
  n.gear=G.gear;delete G.over;Object.assign(G,n);return G;
}
export const kitRank=G=>Object.values(G.gear).reduce((a,g)=>Math.max(a,g.rank||1),1);
export const unlockedIn=(G,def)=>!!def&&def.rank<=G.kit;
export const humans=(G,side)=>Object.values(G.roles).filter(r=>r[0]===side).length;
export const botPlays=(G,side)=>G.phase!=='lobby'&&G.phase!=='count'&&humans(G,side)===0;
export const timeLeft=G=>Math.max(0,MATCH.seconds-G.t);
const profile=(G,side)=>G.pilot?.[side]||DIFF[G.diff];
const inLobby=G=>G.phase==='lobby'||G.phase==='count';

export function setRole(G,id,side,name){
  if(!SIDES.includes(side))return false;
  G.roles[id]=[side,String(name||'Player').slice(0,16)];
  return true;
}
export function setMap(G,map){
  if(!inLobby(G)||!MAPS[map])return false;
  const b=newSiege(G.seed,G.round,{map,diff:G.diff,kit:G.kit,pilot:G.pilot});
  Object.assign(G,{map,towers:b.towers,traps:b.traps,bots:b.bots,mana:b.mana,phase:'lobby',count:0});
  return true;
}
export function setDiff(G,diff){
  if(!inLobby(G)||!DIFF[diff])return false;
  G.diff=diff;G.phase='lobby';G.count=0;G.mana=ECON.mana*manaScale(G);return true;
}
// data: {rank, id?, stats?}. Anything unknown or broken leaves the room's own blade.
export function setGear(G,id,data){
  if(!data||typeof data!=='object')return false;
  const w=typeof data.id==='string'&&Object.hasOwn(WEAPON_BASE,data.id)?data.id:'',st=w?safeWeapon(data.stats):null;
  if(st&&WEAPON_BASE[w].shot&&!st.shot)st.shot={pierce:0,blast:0,blastFrac:0.4};
  if(st&&!WEAPON_BASE[w].shot)delete st.shot;
  G.gear[id]={w:st?w:'',rank:Math.round(fin(data.rank,1,MAX_RANK,1)),st};
  G.kit=inLobby(G)?kitRank(G):Math.max(G.kit,kitRank(G));
  if(inLobby(G))G.mana=ECON.mana*manaScale(G);
  return true;
}
// Lobby bookkeeping: forget people who left, and count down once everyone present has picked a side. Returns 'horn' when the match starts.
export function muster(G,dt,present){
  for(const k of ['roles','gear','swings','aim','dealt'])for(const id of Object.keys(G[k]))if(!present.includes(id))delete G[k][id];
  if(!inLobby(G))return '';
  G.kit=kitRank(G);
  const ready=present.length>0&&present.every(id=>G.roles[id]);
  if(!ready){G.phase='lobby';G.count=0;return ''}
  if(G.phase==='lobby'){G.phase='count';G.count=present.length>1?MATCH.countdown:1}
  G.count-=dt;
  if(G.count>0)return '';
  G.phase='play';G.t=0;G.count=0;G.acc=0;G.mana=ECON.mana*manaScale(G);G.dealt={};
  return 'horn';
}

// ---- what happened, for effects ------------------------------------------------------------------------------------------
export const EVENTS=['boom','mine','split','crumble','boss'];   // sapper blast, fire mine, slug split, tower down, warlord arrives
function event(G,kind,x,z){
  G.evn=G.evn%999+1;G.events.push([G.evn,EVENTS.indexOf(kind),Math.round(x*10)/10,Math.round(z*10)/10]);
  if(G.events.length>LIMIT.events)G.events.shift();
}

// ---- units -------------------------------------------------------------------------------------------------------------
const roadLen=(G,r)=>MAPS[G.map].roads[r].len;
export const toGo=(G,u)=>roadLen(G,u.r)-u.s;       // meters still to the keep
export const maxHp=u=>UNIT[u.k].hp*(UNIT[u.k].side==='atk'?1+WARBAND.hp*u.w:1);
const hitK=u=>UNIT[u.k].side==='atk'?1+WARBAND.dmg*u.w:1;
function place(G,u){
  const map=MAPS[G.map],p=pointAt(map,u.r,u.s,u.off);
  u.dx=p.dx;u.dz=p.dz;
  if(u.run>=0&&map.plots[u.run]){
    const q=map.plots[u.run];u.x=p.x+(q.x-p.x)*u.rt;u.z=p.z+(q.z-p.z)*u.rt;
    const d=Math.hypot(q.x-p.x,q.z-p.z)||1;u.dx=(q.x-p.x)/d;u.dz=(q.z-p.z)/d;
  }else{u.x=p.x;u.z=p.z}
  return u;
}
const blank=()=>({w:0,fight:false,tile:-1,run:-1,rt:0,cd:0,stun:0,si:0,root:0,slow:0,slowK:1,burn:0,burnD:0,burnBy:'',bleed:0,bleedD:0,bleedBy:'',hasted:false,healed:false,n:0,tx:0,tz:0});
function addUnit(G,kind,r,s,w=0){
  const u={...blank(),id:G.nextId++,k:kind,r,s,off:(G.rand()-0.5)*1.2,w,tile:tileAt(MAPS[G.map],r,s)};
  u.hp=maxHp(u);G.units.push(place(G,u));return u;
}
const living=(G,side)=>G.units.filter(u=>UNIT[u.k].side===side&&u.hp>0);
export const aliveOf=(G,kind)=>G.units.reduce((n,u)=>n+(u.k===kind&&u.hp>0?1:0),0);
// the road with the imp nearest the keep (the defenders march out along it)
export function threatRoad(G){
  let best=null,d=Infinity;
  for(const u of G.units)if(u.hp>0&&UNIT[u.k].side==='atk'&&toGo(G,u)<d){d=toGo(G,u);best=u}
  return best?best.r:-1;
}
// why an imp cannot be sent right now: '' when it can
export function sendBlock(G,kind){
  const d=UNIT[kind];
  if(!d||d.side!=='atk'||d.sendable===false)return 'no';
  if(!unlockedIn(G,d))return 'locked';
  if(d.max&&aliveOf(G,kind)>=d.max)return 'alive';
  if(d.cooldown&&G.bossCd>0)return 'cooldown';
  if(living(G,'atk').length>=LIMIT.minions)return 'full';
  return G.mana<d.cost?'cost':'';
}
// road: which way it takes; anything else alternates between the roads
export function send(G,kind,road){
  if(G.phase!=='play'||sendBlock(G,kind))return false;
  const d=UNIT[kind],n=MAPS[G.map].roads.length;
  let r=road;
  if(!(Number.isInteger(r)&&r>=0&&r<n)){r=G.lane%n;G.lane=(G.lane+1)%n}
  G.mana-=d.cost;
  const u=addUnit(G,kind,r,0.3,G.wb);
  if(d.cooldown)G.bossCd=d.cooldown;
  if(d.boss)event(G,'boss',u.x,u.z);
  return true;
}
// A standing army is dear: each living soldier beyond the first `free` adds `each` gold to the next one.
export const MUSTER={free:2,each:18};
export const recruitCost=(G,kind)=>UNIT[kind].cost+MUSTER.each*Math.max(0,living(G,'def').length-MUSTER.free);
export function recruit(G,kind='guard',road){
  const d=UNIT[kind];
  if(G.phase!=='play'||!d||d.side!=='def'||!unlockedIn(G,d)||G.gold<recruitCost(G,kind)||living(G,'def').length>=LIMIT.guards||d.max&&aliveOf(G,kind)>=d.max)return false;
  G.gold-=recruitCost(G,kind);
  const n=MAPS[G.map].roads.length,t=threatRoad(G);
  let r=Number.isInteger(road)&&road>=0&&road<n?road:t;
  if(r<0){r=G.lane%n;G.lane=(G.lane+1)%n}
  addUnit(G,kind,r,roadLen(G,r)-1);
  return true;
}
export function build(G,plot,type){
  const d=TOWER[type],map=MAPS[G.map];
  if(G.phase!=='play'||!Object.hasOwn(TOWER,type)||!unlockedIn(G,d)||!Number.isInteger(plot)||plot<0||plot>=map.plots.length||G.towers[plot]||G.gold<d.levels[0].cost)return false;
  G.gold-=d.levels[0].cost;G.towers[plot]={type,lv:1,hp:d.levels[0].hp,cd:0.5,n:0,tx:0,tz:0,pts:[]};return true;
}
export const upgradeCost=tw=>tw&&tw.lv<MAX_LEVEL?TOWER[tw.type].levels[tw.lv].cost:0;
export function upgrade(G,plot){
  const tw=G.towers[plot];
  if(G.phase!=='play'||!tw||tw.lv>=MAX_LEVEL||G.gold<upgradeCost(tw))return false;
  G.gold-=upgradeCost(tw);
  const was=towerStats(tw).hp;tw.lv++;tw.hp+=towerStats(tw).hp-was;return true;
}
export const tileOk=(G,i)=>Number.isInteger(i)&&!!MAPS[G.map].tiles[i]?.ok;
export function layTrap(G,tile,type='spikes'){
  const d=Object.hasOwn(TRAP,type)?TRAP[type]:null;
  if(G.phase!=='play'||!unlockedIn(G,d)||!tileOk(G,tile)||G.traps[tile]||G.gold<d.cost||Object.keys(G.traps).length>=LIMIT.traps)return false;
  G.gold-=d.cost;G.traps[tile]={type,charges:d.charges,hp:d.hp};return true;
}
export function warband(G){
  const cost=WARBAND.costs[G.wb];
  if(G.phase!=='play'||cost===undefined||G.mana<cost)return false;
  G.mana-=cost;G.wb++;return true;
}
function towerDown(G,i){const p=MAPS[G.map].plots[i];G.towers[i]=null;event(G,'crumble',p.x,p.z)}
function hurtTower(G,i,dmg){const tw=G.towers[i];if(tw&&(tw.hp-=dmg)<=0)towerDown(G,i)}

// Take hp off a unit; a player's blows are added to their tally.
function hurt(G,u,dmg,by){
  if(u.hp<=0||!(dmg>0))return;
  if(UNIT[u.k].armor)dmg*=1-UNIT[u.k].armor;
  if(by)G.dealt[by]=(G.dealt[by]||0)+Math.min(dmg,u.hp);
  u.hp-=dmg;
}
// status effects; a boss shrugs most of them off, and nothing can be stunned again right after waking
function stun(u,t){if(t>0&&u.si<=0){if(UNIT[u.k].boss)t=Math.min(t,0.25);u.stun=Math.max(u.stun,t);u.si=u.stun+1}}
function root(u,t){if(!UNIT[u.k].fly)u.root=Math.max(u.root,UNIT[u.k].boss?t*0.3:t)}
function slow(u,k,t){u.slowK=u.slow>0?Math.min(u.slowK,UNIT[u.k].boss?(1+k)/2:k):UNIT[u.k].boss?(1+k)/2:k;u.slow=Math.max(u.slow,t)}
function burn(u,d,t,by=''){if(d>0){if(u.burn<=0||d>=u.burnD){u.burnD=d;u.burnBy=by}u.burn=Math.max(u.burn,t)}}
function bleed(u,d,t,by=''){if(d>0){if(u.bleed<=0||d>=u.bleedD){u.bleedD=d;u.bleedBy=by}u.bleed=Math.max(u.bleed,t)}}
export const EFFECTS={stun:1,root:2,slow:4,burn:8,bleed:16,hasted:32,healed:64};

function reap(G){
  const born=[];
  G.units=G.units.filter(u=>{
    if(u.hp>0)return true;
    const d=UNIT[u.k];
    if(d.side==='atk'&&!u.through){
      G.gold=Math.min(999,G.gold+d.bounty);
      if(d.split){born.push(u);event(G,'split',u.x,u.z)}
    }
    return false;
  });
  for(const u of born){
    const sp=UNIT[u.k].split;
    for(let i=0;i<sp.n&&living(G,'atk').length<LIMIT.spill;i++)addUnit(G,sp.kind,u.r,Math.max(0.3,u.s-0.4*i),u.w);
  }
}

// ---- a hero's blow -------------------------------------------------------------------------------------------------------
// One swing (or bolt) by a hero of `side` standing at (x,z) facing yaw with `hero` = heroStats(...). The defender hurts imps; the
// attacker hurts defenders, towers and traps. `by` = the player's id (for XP), `power` scales the computer's blows.
// Returns how many things it hit. A bolt's end point is left in G.aim[by].
export function strike(G,side,x,z,yaw,hero=heroStats(null,side),by='',power=1){
  if(G.phase!=='play')return 0;
  const map=MAPS[G.map],shot=hero.kind==='shot';
  const targets=[];
  for(const u of G.units)if(u.hp>0&&UNIT[u.k].side!==side)targets.push({x:u.x,z:u.z,u,rad:UNIT[u.k].boss?0.6:0});
  if(side==='atk'){
    G.towers.forEach((tw,i)=>{if(tw)targets.push({x:map.plots[i].x,z:map.plots[i].z,plot:i,rad:0.6})});
    for(const k of Object.keys(G.traps)){const c=map.tiles[k];targets.push({x:c.x,z:c.z,trap:k,rad:0.3})}
  }
  const full=(t,dmg,frac)=>{
    if(t.u){
      const u=t.u,dazed=u.stun>0||u.root>0;
      hurt(G,u,dmg*(dazed?hero.shatter:1)*frac*power,by);
      if(frac<1){stun(u,0.4);burn(u,hero.burn*power,3,by);return}
      stun(u,hero.stun*0.5);bleed(u,hero.bleed*power,4,by);burn(u,hero.burn*power,3,by);
      if(hero.root&&G.rand()<hero.root)root(u,hero.rootT);
      if(hero.kb&&!UNIT[u.k].boss&&u.run<0){u.s=clamp(u.s+(UNIT[u.k].side==='atk'?-1:1)*hero.kb*0.6,0.3,roadLen(G,u.r)-0.1);u.tile=tileAt(map,u.r,u.s);place(G,u)}
      if(hero.quakeR)for(const o of G.units)if(o!==u&&o.hp>0&&UNIT[o.k].side!==side&&Math.hypot(o.x-t.x,o.z-t.z)<=hero.quakeR)stun(o,hero.quakeT);
    }else{
      const amount=hero.struct*frac*power;
      const thing=t.plot!==undefined?G.towers[t.plot]:G.traps[t.trap];
      if(by&&thing)G.dealt[by]=(G.dealt[by]||0)+Math.min(amount,thing.hp);
      if(t.plot!==undefined)hurtTower(G,t.plot,amount);
      else{const tr=G.traps[t.trap];if(tr&&(tr.hp-=amount)<=0)delete G.traps[t.trap]}
    }
  };
  let n=0;
  if(shot){
    const fx=Math.sin(yaw),fz=-Math.cos(yaw),line=[];
    for(const t of targets){
      const along=(t.x-x)*fx+(t.z-z)*fz,side2=Math.abs((t.x-x)*fz-(t.z-z)*fx);
      if(along>0&&along<=hero.reach&&side2<=0.45+t.rad)line.push({t,along});
    }
    line.sort((a,b)=>a.along-b.along);
    const struck=line.slice(0,1+hero.pierce);
    const end=struck.length===1+hero.pierce?struck[struck.length-1].along:hero.reach;
    const ex=clamp(x+fx*end,-FIELD.hw,FIELD.hw),ez=clamp(z+fz*end,-FIELD.hd,FIELD.hd);
    if(by)G.aim[by]=[Math.round(ex*10)/10,Math.round(ez*10)/10];
    for(const q of struck){full(q.t,hero.dmg,1);n++}
    if(hero.blast){
      const centers=struck.length?struck.map(q=>q.t):[{x:ex,z:ez}];
      for(const t of targets)if(!struck.some(q=>q.t===t)&&centers.some(c=>Math.hypot(t.x-c.x,t.z-c.z)<=hero.blast+t.rad))full(t,hero.dmg,hero.blastFrac);
    }
  }else{
    const spin=hero.spin&&G.rand()<hero.spin;
    let hit=targets.filter(t=>spin?Math.hypot(t.x-x,t.z-z)<hero.reach+t.rad:inArc(x,z,yaw,t.x,t.z,hero.reach+t.rad,hero.minDot));
    hit.sort((a,b)=>Math.hypot(a.x-x,a.z-z)-Math.hypot(b.x-x,b.z-z));
    if(!hero.multi&&!spin)hit=hit.slice(0,1);
    for(const t of hit){full(t,hero.dmg,1);n++}
  }
  reap(G);
  return n;
}
export const countSwing=(G,id)=>{G.swings[id]=(G.swings[id]||0)%999+1};

// ---- what players ask for ------------------------------------------------------------------------------------------------
export const INTENTS=['role','gear','map','diff','swing','build','upgrade','trap','recruit','send','warband'];
// A request from a player (the leader's own, or a guest's relayed one). pose = [x,y,z,yaw,...] of the sender as the leader knows it;
// now = the leader's clock in seconds. Everything is checked here: role, unlocks, distance, cost, limits and rate.
// Returns true when it was carried out.
export function applyIntent(G,id,kind,data,pose,now,name){
  if(!validIntent(kind,data))return false;
  if(kind==='gear')return setGear(G,id,data);
  if(!pose||![pose[0],pose[2],pose[3]].every(Number.isFinite))return false;
  const x=pose[0],z=pose[2],near=(p,r)=>Math.hypot(x-p.x,z-p.z)<=r;
  // after a match, a pad or the table starts the next one, once the result has had a moment on the board
  const again=()=>{if(G.phase!=='over')return true;if((G.over||0)<REMATCH_AFTER)return false;resetMatch(G);return true};
  if(kind==='role'){
    if(!near(PADS[data],2.2)||!again())return false;
    // no changing sides in the middle of a match
    if(G.phase==='play'&&G.roles[id])return false;
    return setRole(G,id,data,name);
  }
  if(kind==='map'||kind==='diff'){
    if(!near(TABLE,3.2)||!again())return false;
    return kind==='map'?setMap(G,data):setDiff(G,data);
  }
  const role=G.roles[id]?.[0];
  if(!role||G.phase!=='play')return false;
  const map=MAPS[G.map];
  if(kind==='swing'){
    const hero=heroFor(G,id,role);
    if(!validateRemoteSwing(G.rate.swing[id],now,pose,{minGap:hero.cd*0.8}))return false;
    G.rate.swing[id]=now;countSwing(G,id);strike(G,role,x,z,pose[3],hero,id);return true;
  }
  const spend=fn=>{if(now-(G.rate.buy[id]??-9)<0.25)return false;const ok=fn();if(ok)G.rate.buy[id]=now;return ok};
  if(kind==='build')return role==='def'&&!!map.plots[data.plot]&&near(map.plots[data.plot],4)&&spend(()=>build(G,data.plot,data.type));
  if(kind==='upgrade')return role==='def'&&!!map.plots[data.plot]&&near(map.plots[data.plot],4)&&spend(()=>upgrade(G,data.plot));
  if(kind==='trap')return role==='def'&&tileOk(G,data.tile)&&near(map.tiles[data.tile],4.5)&&spend(()=>layTrap(G,data.tile,data.type));
  if(kind==='recruit')return role==='def'&&near(map.barracks,4.5)&&spend(()=>recruit(G,data.kind));
  if(kind==='send')return role==='atk'&&near(map.camp,4.5)&&spend(()=>send(G,data.kind,data.road));
  if(kind==='warband')return role==='atk'&&near(map.camp,4.5)&&spend(()=>warband(G));
  return false;
}
// the shape check the relay runs before anything reaches the leader
export function validIntent(kind,data){
  if(!INTENTS.includes(kind))return false;
  if(kind==='swing'||kind==='warband')return data===undefined||data===null;
  if(kind==='role')return SIDES.includes(data);
  if(kind==='map')return MAP_IDS.includes(data);
  if(kind==='diff')return DIFF_IDS.includes(data);
  if(!data||typeof data!=='object'||Array.isArray(data))return false;
  const int=(v,b)=>Number.isInteger(v)&&v>=0&&v<b;
  if(kind==='gear')return Number.isInteger(data.rank)&&data.rank>=1&&data.rank<=MAX_RANK&&(data.id===undefined||data.id===null||typeof data.id==='string'&&data.id.length<=12)
    &&(data.stats===undefined||data.stats===null||typeof data.stats==='object'&&Object.keys(data.stats).length<=40);
  if(kind==='build')return int(data.plot,32)&&TOWER_KINDS.includes(data.type);
  if(kind==='upgrade')return int(data.plot,32);
  if(kind==='trap')return int(data.tile,256)&&TRAP_KINDS.includes(data.type);
  if(kind==='recruit')return GUARD_KINDS.includes(data.kind);
  return SEND_KINDS.includes(data.kind)&&(data.road===undefined||data.road===null||Number.isInteger(data.road)&&data.road>=-1&&data.road<4);
}

// ---- one step of the match -----------------------------------------------------------------------------------------------
function stepEffects(G,dt){
  for(const u of G.units){
    if(u.hp<=0)continue;
    if(u.burn>0){u.burn-=dt;hurt(G,u,u.burnD*dt,u.burnBy)}
    if(u.bleed>0){u.bleed-=dt;hurt(G,u,u.bleedD*dt,u.bleedBy)}
    if(u.slow>0)u.slow-=dt;
    if(u.stun>0)u.stun-=dt;
    if(u.si>0)u.si-=dt;
    if(u.root>0)u.root-=dt;
    u.fight=false;u.hasted=false;u.healed=false;
  }
  // support: shamans mend, the warlord drives the others on (neither stacks)
  for(const a of G.units){
    const d=UNIT[a.k];
    if(a.hp<=0||a.stun>0||!d.heal&&!d.haste)continue;
    for(const u of G.units){
      if(u===a||u.hp<=0||UNIT[u.k].side!=='atk')continue;
      const far=Math.hypot(u.x-a.x,u.z-a.z);
      if(d.haste&&far<=d.haste.r)u.hasted=d.haste.k;
      if(d.heal&&far<=d.heal.r&&!u.healed&&u.hp<maxHp(u)){u.healed=true;u.hp=Math.min(maxHp(u),u.hp+d.heal.hps*dt)}
    }
  }
}
function stepUnits(G,dt){
  const map=MAPS[G.map];
  stepEffects(G,dt);
  const minions=living(G,'atk'),guards=living(G,'def'),threat=threatRoad(G);
  const ground=minions.filter(m=>!UNIT[m.k].fly&&m.run<0);
  // a defender on a stretch that the most threatened road shares switches over to it
  if(threat>=0)for(const g of guards){
    if(g.r===threat)continue;
    const tile=tileAt(map,g.r,g.s),a=map.roads[g.r].tiles.find(t=>t.id===tile),b=map.roads[threat].tiles.find(t=>t.id===tile);
    if(b){g.s=b.s0+(g.s-a.s0);g.r=threat}
  }
  // and one with nothing left ahead of it, while another road is far worse off, walks back to where the roads meet
  const lead=map.roads.map(()=>Infinity);
  for(const m of minions)lead[m.r]=Math.min(lead[m.r],toGo(G,m));
  const back=g=>threat>=0&&g.r!==threat&&lead[g.r]-lead[threat]>8;
  const blows=new Map();   // imp -> the defender it turns on
  for(const g of guards){
    const d=UNIT[g.k];
    if(g.stun>0)continue;
    if(d.ranged){
      g.cd-=dt;
      let best=null,left=Infinity;
      for(const m of minions)if(m.hp>0&&toGo(G,m)<left&&Math.hypot(m.x-g.x,m.z-g.z)<=d.ranged.range){left=toGo(G,m);best=m}
      if(best){
        g.fight=true;
        if(g.cd<=0){g.cd=d.ranged.cd+Math.max(-dt,g.cd);g.n=g.n%999+1;g.tx=best.x;g.tz=best.z;hurt(G,best,d.ranged.dmg*(UNIT[best.k].front??1))}
      }
    }
    const near=ground.filter(m=>m.hp>0&&Math.hypot(m.x-g.x,m.z-g.z)<(d.cleave?1.7:1.2)).sort((a,b)=>toGo(G,a)-toGo(G,b));
    if(!near.length)continue;
    g.fight=true;
    for(const m of near.slice(0,d.cleave||1)){m.fight=true;if(!blows.has(m))blows.set(m,g);hurt(G,m,d.dps*dt)}
  }
  for(const [m,g] of blows)if(m.stun<=0)hurt(G,g,UNIT[m.k].dps*hitK(m)*dt);
  for(const u of G.units){
    const d=UNIT[u.k];
    if(u.hp<=0||u.fight||u.stun>0)continue;
    const speed=d.speed*(u.slow>0?u.slowK:1)*(u.hasted||1)*(u.root>0?0:1);
    if(d.side==='def'){u.s=back(u)?Math.min(roadLen(G,u.r)-1,u.s+speed*dt):Math.max(Math.min(u.s,GUARD_STOP),u.s-speed*dt);place(G,u);continue}
    if(d.sapper){
      if(u.run<0){
        const p=pointAt(map,u.r,u.s,u.off);
        let best=-1,far=d.sapper.reach;
        G.towers.forEach((tw,i)=>{if(tw){const f=Math.hypot(map.plots[i].x-p.x,map.plots[i].z-p.z);if(f<far){far=f;best=i}}});
        if(best>=0){u.run=best;u.rt=0}
      }
      if(u.run>=0){
        const p=pointAt(map,u.r,u.s,u.off),q=map.plots[u.run],far=Math.max(0.5,Math.hypot(q.x-p.x,q.z-p.z));
        if(G.towers[u.run]){
          u.rt=Math.min(1,u.rt+speed*dt/far);place(G,u);
          if((1-u.rt)*far<=1.1){event(G,'boom',u.x,u.z);hurtTower(G,u.run,d.sapper.dmg*hitK(u));u.hp=0;u.through=true}
          continue;
        }
        u.rt-=speed*dt/far;
        if(u.rt<=0){u.rt=0;u.run=-1}
        place(G,u);continue;
      }
    }
    u.s+=speed*dt;place(G,u);
  }
  for(const u of minions){
    if(u.hp<=0)continue;
    const d=UNIT[u.k];
    if(d.wreck&&u.stun<=0)G.towers.forEach((tw,i)=>{if(tw&&Math.hypot(map.plots[i].x-u.x,map.plots[i].z-u.z)<d.wreck.r)hurtTower(G,i,d.wreck.dps*hitK(u)*dt)});
    if(!d.fly&&u.run<0)spring(G,u);
    if(u.hp>0&&u.run<0&&u.s>=roadLen(G,u.r)){G.hp=Math.max(0,G.hp-d.keep*hitK(u));u.hp=0;u.through=true}
  }
}
// a ground imp steps onto a new tile
function spring(G,u){
  const map=MAPS[G.map],tile=tileAt(map,u.r,u.s),tr=G.traps[tile];
  if(u.tile===tile){if(tr?.type==='tar')slow(u,TRAP.tar.slow,TRAP.tar.slowT);return}
  u.tile=tile;
  if(!tr)return;
  const d=TRAP[tr.type],c=map.tiles[tile];
  if(d.slow)slow(u,d.slow,d.slowT);
  if(d.root)root(u,d.root);
  if(d.splash){event(G,'mine',c.x,c.z);for(const o of G.units)if(UNIT[o.k].side==='atk'&&!UNIT[o.k].fly&&Math.hypot(o.x-c.x,o.z-c.z)<=d.splash)hurt(G,o,d.dmg)}
  else if(d.dmg)hurt(G,u,d.dmg);
  if(--tr.charges<=0)delete G.traps[tile];
}
function stepTowers(G,dt){
  const map=MAPS[G.map],minions=living(G,'atk');
  G.towers.forEach((tw,i)=>{
    if(!tw)return;
    const d=TOWER[tw.type],L=towerStats(tw),p=map.plots[i];
    tw.cd-=dt;
    if(tw.cd>1e-9)return;
    let target=null,left=Infinity;
    for(const u of minions){
      if(u.hp<=0||!d.air&&UNIT[u.k].fly||Math.hypot(u.x-p.x,u.z-p.z)>L.range)continue;
      const g=toGo(G,u);
      if(g<left){left=g;target=u}
    }
    if(!target)return;
    tw.cd=L.cd+Math.max(-dt,Math.min(0,tw.cd));tw.n=tw.n%999+1;tw.tx=target.x;tw.tz=target.z;tw.pts=[];
    const shielded=u=>d.shot==='single'||d.shot==='chain'?UNIT[u.k].front??1:1;
    const ok=u=>u.hp>0&&(d.air||!UNIT[u.k].fly);
    if(d.shot==='single')hurt(G,target,L.dmg*shielded(target));
    else if(d.shot==='splash'){
      for(const u of minions)if(ok(u)&&Math.hypot(u.x-tw.tx,u.z-tw.tz)<=L.splash){hurt(G,u,L.dmg);if(L.slow)slow(u,L.slow,L.slowT)}
    }else if(d.shot==='cone'){
      const dx=target.x-p.x,dz=target.z-p.z,l=Math.hypot(dx,dz)||1;
      for(const u of minions){
        const ux=u.x-p.x,uz=u.z-p.z,far=Math.hypot(ux,uz);
        if(ok(u)&&far<=L.range&&(far<1e-6||(ux*dx+uz*dz)/(far*l)>=L.cone)){hurt(G,u,L.dmg);burn(u,L.burn,L.burnT)}
      }
    }else if(d.shot==='chain'){
      const hit=new Set();let at=target,dmg=L.dmg;
      while(at&&hit.size<L.chain){
        hit.add(at);tw.pts.push([at.x,at.z]);hurt(G,at,dmg*shielded(at));dmg*=L.keep;
        let next=null,far=L.jump;
        for(const u of minions)if(ok(u)&&!hit.has(u)){const f=Math.hypot(u.x-at.x,u.z-at.z);if(f<=far){far=f;next=u}}
        at=next;
      }
    }else{   // line: everything along the bolt, out to full range
      const dx=target.x-p.x,dz=target.z-p.z,l=Math.hypot(dx,dz)||1,fx=dx/l,fz=dz/l;
      const along=u=>(u.x-p.x)*fx+(u.z-p.z)*fz;
      const lined=minions.filter(u=>ok(u)&&along(u)>0&&along(u)<=L.range&&Math.abs((u.x-p.x)*fz-(u.z-p.z)*fx)<=L.width).sort((a,b)=>along(a)-along(b)).slice(0,L.pierce);
      for(const u of lined)hurt(G,u,L.dmg*(UNIT[u.k].heavy?L.heavy:1));
      const end=lined.length===L.pierce?along(lined[L.pierce-1]):L.range;
      tw.tx=p.x+fx*end;tw.tz=p.z+fz*end;
    }
  });
}

// ---- the computer players ------------------------------------------------------------------------------------------------
const flat=(a,b)=>Math.hypot(a.x-b.x,a.z-b.z);
function walk(b,to,stop,dt,speed){
  const dx=to.x-b.x,dz=to.z-b.z,d=Math.hypot(dx,dz);
  if(d>1e-3)b.yaw=Math.atan2(dx,-dz);
  if(d<=stop)return true;
  const k=Math.min(d-stop,speed*dt)/d;
  b.x=clamp(b.x+dx*k,-FIELD.hw+1,FIELD.hw-1);b.z=clamp(b.z+dz*k,-FIELD.hd+1,FIELD.hd-1);b.moving=true;
  return false;
}
function botSwing(G,side,b,pro){
  if(b.cool>1e-9)return;
  b.cool=pro.cool+Math.max(-b.dt,b.cool);b.sw=b.sw%999+1;strike(G,side,b.x,b.z,b.yaw,heroStats(null,side),'',pro.power);
}
const choose=(G,list)=>{   // list of [item, weight]
  let sum=0;for(const [,w] of list)sum+=Math.max(0,w);
  if(!(sum>0))return null;
  let r=G.rand()*sum;
  for(const [v,w] of list)if((r-=Math.max(0,w))<=0)return v;
  return list[list.length-1][0];
};
// how much road a tower at this plot reaches: meters for each road, with the stretch near the keep counting a little more
const COVER=new Map();
export function coverage(mapId,plot,range){
  const key=mapId+plot+':'+range;
  let c=COVER.get(key);
  if(!c){
    const map=MAPS[mapId],p=map.plots[plot];
    c=map.roads.map((road,r)=>{
      let m=0;
      for(let s=0.5;s<road.len;s+=1){const q=pointAt(map,r,s);if(Math.hypot(q.x-p.x,q.z-p.z)<=range)m+=0.8+0.4*s/road.len}
      return m;
    });
    COVER.set(key,c);
  }
  return c;
}
const covered=(G,plot,range)=>{const c=coverage(G.map,plot,range);return c.reduce((a,v)=>a+v,0)/c.length+0.5*Math.min(...c)};
// what the attacker has been fielding, as shares
function foeMix(G){
  let air=0.05,heavy=0.2,swarm=0.4,all=0.65;
  for(const u of G.units){
    const d=UNIT[u.k];
    if(d.side!=='atk'||u.hp<=0)continue;
    const w=1+d.cost/40;all+=w;
    if(d.fly)air+=w;else if(d.heavy)heavy+=w*(d.boss?2:1);else swarm+=w;
  }
  return {air:air/all,heavy:heavy/all,swarm:swarm/all};
}
const TOWER_WORTH={
  arrow:m=>1+0.4*m.air-0.3*m.heavy,
  cannon:m=>1.05+0.7*m.swarm+0.2*m.heavy-0.8*m.air,
  frost:()=>0.6,
  flame:m=>1.05+0.7*m.swarm+0.4*m.air,
  storm:m=>0.85+0.6*m.swarm+0.4*m.air,
  ballista:m=>1.5+1.5*m.heavy-1.1*m.swarm,
};
function towerPlan(G,b,pro){
  const map=MAPS[G.map],mix=foeMix(G),count={};
  let total=0;
  for(const tw of G.towers)if(tw){count[tw.type]=(count[tw.type]||0)+1;total++}
  const kinds=(pro.only&&TOWER[pro.only]?[pro.only]:TOWER_KINDS).filter(k=>unlockedIn(G,TOWER[k]));
  const opts=[];
  const noise=()=>0.8+G.rand()*0.4;
  map.plots.forEach((p,i)=>{
    const tw=G.towers[i];
    if(!tw){
      for(const k of kinds){
        const L=TOWER[k].levels[0];
        let worth=TOWER_WORTH[k](mix)/(1+0.4*(count[k]||0));
        if(k==='frost'&&(total<2||count.frost>=2))worth*=pro.only?1:0.15;
        const reach=Math.min(covered(G,i,L.range),k==='ballista'?20:15);
        opts.push({act:'build',plot:i,type:k,cost:L.cost,score:worth*(3+reach)*Math.pow(70/L.cost,0.6)*noise()-flat(b,p)*0.05});
      }
    }else if(tw.lv<MAX_LEVEL){
      const cost=upgradeCost(tw),reach=Math.min(covered(G,i,towerStats(tw).range),tw.type==='ballista'?20:15);
      const crowd=total>=Math.min(map.plots.length,4)?1.4:0.8;
      opts.push({act:'up',plot:i,type:tw.type,lv:tw.lv,cost,score:TOWER_WORTH[tw.type](mix)/(1+0.15*(count[tw.type]-1))*(3+reach)*Math.pow(70/cost,0.2)*crowd*noise()});
    }
  });
  if(!opts.length)return null;
  if(G.rand()<pro.waste)return opts[G.rand()*opts.length|0];
  return opts.reduce((a,o)=>o.score>a.score?o:a);
}
function botRecruit(G,pro,mix,lead){
  const list=[];
  for(const k of GUARD_KINDS){
    const d=UNIT[k];
    if(!unlockedIn(G,d)||d.max&&aliveOf(G,k)>=d.max||G.gold<recruitCost(G,k))continue;
    list.push([k,k==='guard'?1:k==='archer'?0.7+2*mix.air:1.2+mix.heavy]);
  }
  const k=choose(G,list);
  return !!k&&recruit(G,k,lead?.r);
}
function botTrap(G,pro,mix,lead){
  const map=MAPS[G.map],road=map.roads[lead.r];
  const ahead=road.tiles.filter(t=>t.s0>lead.s+2.5&&t.s0<lead.s+11&&map.tiles[t.id].ok&&!G.traps[t.id]);
  if(!ahead.length||Object.keys(G.traps).length>=LIMIT.traps)return false;
  const t=ahead[G.rand()*ahead.length|0];
  const list=[];
  for(const k of TRAP_KINDS)if(unlockedIn(G,TRAP[k]))list.push([k,{spikes:1,tar:0.5+mix.heavy,mine:0.6+1.5*mix.swarm,snare:0.5+mix.heavy}[k]]);
  const k=choose(G,list);
  return !!k&&layTrap(G,t.id,k);
}
function botDefend(G,b,dt,pro){
  const map=MAPS[G.map],minions=living(G,'atk');
  let lead=null,left=Infinity;
  for(const u of minions){const g=toGo(G,u);if(g<left){left=g;lead=u}}
  if(b.think<=0&&pro.only==='guards'){   // the balance tests' soldiers-only defender: no towers or traps, recruits whenever it can
    b.think=BOT_THINK*pro.think*(0.8+G.rand()*0.6);
    botRecruit(G,pro,foeMix(G),lead);
  }
  if(b.think<=0){
    b.think=BOT_THINK*pro.think*(0.8+G.rand()*0.6);
    const guards=living(G,'def').length,mix=foeMix(G),built=G.towers.filter(Boolean).length;
    const want=left<12?5:left<22?3:G.t>100?2:0;
    let bought=false;
    if(minions.length&&guards<want&&(built>=2||left<18))bought=botRecruit(G,pro,mix,lead);
    else if(lead&&built>=2&&G.gold>=75&&G.rand()<(left<20?0.4:0.25))bought=botTrap(G,pro,mix,lead);
    if(b.task&&(b.task.act==='build'?G.towers[b.task.plot]:G.towers[b.task.plot]?.lv!==b.task.lv||G.towers[b.task.plot]?.type!==b.task.type))b.task=null;
    if(!b.task){b.task=towerPlan(G,b,pro);if(b.task)b.task.at=G.t}
    // something that stays out of reach is given up after a while
    else if(G.t-b.task.at>30&&G.gold<b.task.cost)b.task=null;
    // a full treasury is spent on defenders
    if(!bought&&!b.task&&G.gold>150)botRecruit(G,pro,mix,lead);
  }
  const near=minions.find(u=>flat(u,b)<2.1);
  const fight=()=>{b.yaw=Math.atan2(near.x-b.x,-(near.z-b.z));botSwing(G,'def',b,pro)};
  const task=b.task;
  if(task&&G.gold>=task.cost){
    const p=map.plots[task.plot];
    if(walk(b,p,2.2,dt,pro.speed)){if(task.act==='build')build(G,task.plot,task.type);else upgrade(G,task.plot);b.task=null}
    if(near)fight();
    return;
  }
  if(near){walk(b,near,1.4,dt,pro.speed);fight()}
  else if(lead&&left<map.roads[lead.r].len*0.65)walk(b,lead,1.4,dt,pro.speed);
  else walk(b,{x:11,z:1},0.3,dt,pro.speed);
}
// how strongly each road is held: the reach of every tower over it
function roadThreat(G){
  const map=MAPS[G.map],t=map.roads.map(()=>0);
  G.towers.forEach((tw,i)=>{if(tw)coverage(G.map,i,towerStats(tw).range).forEach((m,r)=>{t[r]+=m*tw.lv})});
  for(const k of Object.keys(G.traps))for(const r of new Set(map.tiles[k].roads))t[r]+=6;
  return t;
}
// what the computer sends against a field of mostly one tower
const COUNTER={arrow:['shield','brute'],storm:['shield','brute'],cannon:['bat','runner'],flame:['brute','shield'],ballista:['runner','grunt','grunt'],frost:['brute','shield','grunt']};
function planWave(G,pro){
  const open=k=>unlockedIn(G,UNIT[k]);
  const count={};let towers=0;
  for(const tw of G.towers)if(tw){count[tw.type]=(count[tw.type]||0)+1;towers++}
  const single=(count.arrow||0)+(count.storm||0),splash=(count.cannon||0)+(count.flame||0),anti=towers-(count.cannon||0);
  const threat=roadThreat(G);
  let road=0;
  threat.forEach((v,r)=>{if(v+G.rand()*14<threat[road]+G.rand()*14)road=r});
  if(pro.only)return {road,list:[pro.only,pro.only,pro.only]};
  if(G.rand()<pro.waste){
    const any=SEND_KINDS.filter(k=>open(k)&&!UNIT[k].boss);
    return {road:-1,list:[any[G.rand()*any.length|0],any[G.rand()*any.length|0]]};
  }
  if(open('warlord')&&!sendBlockIgnoringCost(G,'warlord')&&G.t>80&&G.rand()<0.45)return {road,list:['warlord',open('shaman')?'shaman':'grunt','grunt','grunt']};
  // a field of one kind of tower gets the answer to it
  const only=towers>=2&&Object.keys(count).find(k=>count[k]>=towers*0.7);
  const counter=only&&COUNTER[only].filter(k=>open(k));
  if(counter?.length&&G.rand()<(only==='ballista'?0.85:0.4)){
    const kind=counter[G.rand()*counter.length|0],n=Math.max(2,Math.round((110+G.rand()*90)/UNIT[kind].cost));
    const wave=Array(n).fill(kind);
    if(open('shaman')&&kind!=='bat'&&G.rand()<0.4)wave.push('shaman');
    return {road,list:wave};
  }
  const list=[];
  const lead=choose(G,[['brute',1],[open('shield')&&'shield',0.6+single*0.5],[open('magma')&&'magma',splash?0.5:1.4],['',0.6]].filter(([k])=>k));
  if(lead)list.push(lead);
  const body=choose(G,[['grunt',1],['runner',0.9],[open('bat')&&'bat',towers?0.3+1.4*(1-anti/towers):0.5],[open('shield')&&'shield',0.2+single*0.2]].filter(([k])=>k));
  const n=2+(G.rand()*3|0)+(G.t>120?1:0);
  for(let i=0;i<n;i++)list.push(body);
  if(open('shaman')&&lead&&G.rand()<0.45)list.push('shaman');
  if(open('sapper')&&towers>=2&&G.rand()<0.5){list.push('sapper');if(towers>=5&&G.rand()<0.5)list.push('sapper')}
  if(G.rand()<0.4)list.push(G.rand()<0.5?'runner':'grunt');
  return {road:G.rand()<0.2?-1:road,list};
}
const sendBlockIgnoringCost=(G,k)=>{const why=sendBlock(G,k);return why==='cost'?'':why};
function botAttack(G,b,dt,pro){
  const map=MAPS[G.map];
  if(b.think<=0){
    b.think=0.9*pro.think;
    const wb=WARBAND.costs[G.wb];
    if(!b.plan.length){
      if(wb!==undefined&&G.t>40+45*G.wb&&G.mana>=wb&&G.rand()<0.5*(1-pro.waste))warband(G);
      const w=planWave(G,pro);
      b.plan=w.list;b.road=w.road;
      b.goal=Math.min(330,b.plan.reduce((a,k)=>a+UNIT[k].cost,0))*(0.65+G.rand()*0.35);
      b.sending=false;
    }
    if(G.mana>=b.goal)b.sending=true;
    if(b.sending&&b.plan.length){
      const kind=b.plan[0],why=sendBlock(G,kind);
      if(!why){send(G,kind,b.road);b.plan.shift();b.think=0.5}
      else if(why!=='cost'&&why!=='full')b.plan.shift();
      else if(why==='cost'){b.sending=false;b.goal=Math.min(999,b.plan.reduce((a,k)=>a+UNIT[k].cost,0))*0.8}
    }
  }
  let target=null,best=1e9,stop=2;
  G.towers.forEach((tw,i)=>{if(tw){const d=flat(b,map.plots[i]);if(d<best){best=d;target=map.plots[i]}}});
  for(const k of Object.keys(G.traps)){const c=map.tiles[k],d=flat(b,c)+3;if(d<best){best=d;target=c;stop=1.5}}
  for(const g of living(G,'def')){const d=flat(b,g);if(d<3&&d-4<best){best=d-4;target=g;stop=1.6}}
  if(target){if(walk(b,target,stop,dt,pro.speed))botSwing(G,'atk',b,pro)}
  else{const lead=living(G,'atk')[0];walk(b,lead||{x:-12,z:1},1.6,dt,pro.speed)}
}
function stepBot(G,side,dt){
  const b=G.bots[side],pro=profile(G,side);
  b.moving=false;b.dt=dt;b.cool-=dt;b.think-=dt;
  if(b.immune>0)b.immune-=dt;
  if(b.stun>0){b.stun-=dt;return}
  // the other side's soldiers shove a computer player just as they shove a person
  if(b.immune<=0){
    const foe=living(G,side==='def'?'atk':'def').find(u=>!UNIT[u.k].fly&&flat(u,b)<KNOCK.reach);
    if(foe){
      const d=flat(foe,b)||1;
      b.x=clamp(b.x+(b.x-foe.x)/d*KNOCK.push,-FIELD.hw+1,FIELD.hw-1);b.z=clamp(b.z+(b.z-foe.z)/d*KNOCK.push,-FIELD.hd+1,FIELD.hd-1);
      b.stun=KNOCK.stun;b.immune=KNOCK.immune;return;
    }
  }
  if(side==='def')botDefend(G,b,dt,pro);else botAttack(G,b,dt,pro);
}

export const TICK=0.1;
// The match moves in fixed ticks whatever the frame rate, so it plays the same everywhere (the scene smooths between ticks).
export function step(G,dt){
  if(G.phase==='over'){G.over=(G.over||0)+dt;return}
  if(G.phase!=='play'){G.acc=0;return}
  for(G.acc+=Math.min(1,dt);G.acc>TICK-1e-9&&G.phase==='play';G.acc-=TICK)tick(G,TICK);
}
function tick(G,dt){
  G.t+=dt;
  // the computer's difficulty scales its income; a person's side always earns the plain rate
  // (the Warlord defends with a little less than it attacks with: a defender that sharp needs no extra gold)
  const eco=side=>humans(G,side)?1:(side==='def'?profile(G,side).defEco:undefined)??profile(G,side).eco,min=Math.floor(G.t/60);
  const worn=1-G.hp/MATCH.keepHp,stalled=G.t>COMEBACK.after&&G.hp>MATCH.keepHp*COMEBACK.healthy;
  G.gold=Math.min(999,G.gold+(ECON.goldRate+ECON.goldRamp*min)*eco('def')*(1+COMEBACK.gold*worn)*dt);
  G.mana=Math.min(999,G.mana+(ECON.manaRate+ECON.manaRamp*min)*manaScale(G)*eco('atk')*(stalled?1+COMEBACK.mana:1)*dt);
  if(G.bossCd>0)G.bossCd=Math.max(0,G.bossCd-dt);
  for(const side of SIDES)if(botPlays(G,side))stepBot(G,side,dt);
  stepUnits(G,dt);
  stepTowers(G,dt);
  reap(G);
  if(G.hp<=0){G.phase='over';G.winner='atk'}
  else if(G.t>=MATCH.seconds){G.phase='over';G.winner='def'}
}
// What a finished match was for one player, in the shape src/keep-siege-progress.js reads. quit = they left before the end.
export function matchResult(G,id){
  const side=G.roles[id]?.[0];
  if(!side)return null;
  return {map:G.map,side,diff:DIFF_IDS.indexOf(G.diff),won:G.winner===side,seconds:G.t,quit:G.phase!=='over',vsBot:humans(G,side==='def'?'atk':'def')===0,
    damage:Math.round(G.dealt[id]||0)};
}

// ---- the shared copy: small and rounded, sent about ten times a second -----------------------------------------------------
const PHASES=['lobby','count','play','over'];
const r1=v=>Math.round(v*10)/10,r2=v=>Math.round(v*100)/100;
const fxMask=u=>(u.stun>0?1:0)|(u.root>0?2:0)|(u.slow>0?4:0)|(u.burn>0?8:0)|(u.bleed>0?16:0)|(u.hasted?32:0)|(u.healed?64:0);
// the order a weapon's numbers travel in
const GEAR=['dmg','cd','range','arc','multi','kb','stun','bleed','burn','root','rootT','shatter','spin','quakeR','quakeT'],SHOT=['pierce','blast','blastFrac'];
const trim=a=>{while(a.length>6&&!a[a.length-1])a.pop();return a};
export function serialize(G){
  const q={p:PHASES.indexOf(G.phase),ro:G.round,mp:MAP_IDS.indexOf(G.map),df:DIFF_IDS.indexOf(G.diff),k:G.kit,t:r2(G.t),c:r2(G.count),w:G.winner,
    h:r1(G.hp),g:r1(G.gold),m:r1(G.mana),wb:G.wb,bc:r1(G.bossCd),n:G.nextId,
    // [id,kind,road,s,off,hp, fight,warband,effects,plot run at+1,run 0..1,shots,tx,tz] (trailing zeros left off)
    u:G.units.map(u=>trim([u.id,KINDS.indexOf(u.k),u.r,r2(u.s),r2(u.off),Math.ceil(u.hp),u.fight?1:0,u.w,fxMask(u),u.run+1,r2(u.rt),u.n,r1(u.tx),r1(u.tz)])),
    // 0, or [type,level,hp,shots,tx,tz, x,z of every imp a chain jumped to]
    tw:G.towers.map(t=>t?[TOWER_KINDS.indexOf(t.type),t.lv,Math.ceil(t.hp),t.n,r1(t.tx),r1(t.tz),...t.pts.flatMap(p=>[r1(p[0]),r1(p[1])])]:0),
    tr:Object.entries(G.traps).map(([k,t])=>[+k,TRAP_KINDS.indexOf(t.type),t.charges,Math.ceil(t.hp)]),
    ev:G.events.map(e=>e.slice()),r:G.roles,sw:G.swings,
    a:SIDES.map(s=>{const b=G.bots[s];return [r2(b.x),r2(b.z),r2(b.yaw),b.sw,r1(Math.max(0,b.stun)),b.moving?1:0]})};
  const ge=Object.entries(G.gear).map(([id,g])=>[id,[g.w,g.rank,...(g.st?[GEAR.map(f=>r2(+g.st[f])),...(g.st.shot?[SHOT.map(f=>r2(g.st.shot[f]))]:[])]:[])]]);
  if(ge.length)q.ge=Object.fromEntries(ge);
  if(Object.keys(G.aim).length)q.am=G.aim;
  if(Object.keys(G.dealt).length)q.dm=Object.fromEntries(Object.entries(G.dealt).map(([id,v])=>[id,Math.round(v)]));
  return q;
}
export function deserialize(G,q){
  if(!q||typeof q!=='object'||!PHASES[q.p]||!Array.isArray(q.u)||!Array.isArray(q.tw))return false;
  const num=(v,a,b,d=0)=>Number.isFinite(v)?clamp(v,a,b):d;
  if(Number.isInteger(q.ro)&&q.ro!==G.round){G.round=q.ro;G.rand=mulberry32(((G.seed>>>0)+q.ro*7919)||1)}
  const mapId=MAP_IDS[q.mp]||G.map;
  if(mapId!==G.map){G.map=mapId;G.units=[];G.towers=[];G.bots={def:bot(MAPS[mapId],'def'),atk:bot(MAPS[mapId],'atk')}}
  const map=MAPS[G.map];
  G.diff=DIFF_IDS[q.df]||G.diff;G.kit=Math.round(num(q.k,1,MAX_RANK,1));
  G.phase=PHASES[q.p];if(G.phase!=='over')delete G.over;G.t=num(q.t,0,999);G.count=num(q.c,0,9);G.winner=q.w==='atk'||q.w==='def'?q.w:'';
  G.hp=num(q.h,0,MATCH.keepHp);G.gold=num(q.g,0,999);G.mana=num(q.m,0,999);G.wb=Math.round(num(q.wb,0,WARBAND.costs.length));G.bossCd=num(q.bc,0,999);
  G.nextId=num(q.n,1,1e9,1);
  const old=new Map(G.units.map(u=>[u.id,u]));
  G.units=q.u.slice(0,LIMIT.spill+LIMIT.guards+4).filter(a=>Array.isArray(a)&&KINDS[a[1]]).map(a=>{
    const r=map.roads[a[2]]?a[2]:0,u=old.get(a[0])||blank(),mask=a[8]|0;
    Object.assign(u,{id:a[0]|0,k:KINDS[a[1]],r,s:num(a[3],0,map.roads[r].len),off:num(a[4],-1,1),hp:num(a[5],0,9999),fight:!!a[6],
      w:Math.round(num(a[7],0,WARBAND.costs.length)),run:map.plots[(a[9]|0)-1]?(a[9]|0)-1:-1,rt:num(a[10],0,1),n:a[11]|0,tx:num(a[12],-30,30),tz:num(a[13],-30,30)});
    // remember the tile a unit stands on, so a new leader does not spring the same trap twice
    u.tile=tileAt(map,r,u.s);
    // effects travel only as "on or off": a new leader gives each a short remainder
    for(const [f,bit] of [['stun',1],['root',2],['slow',4],['burn',8],['bleed',16]])u[f]=mask&bit?u[f]>0?u[f]:0.6:0;
    if(u.slow>0&&!(u.slowK<1))u.slowK=0.55;
    if(u.burn>0&&!u.burnD)u.burnD=5;
    if(u.bleed>0&&!u.bleedD)u.bleedD=3;
    u.hasted=mask&32?u.hasted||1.3:false;u.healed=!!(mask&64);
    return place(G,u);
  });
  G.towers=map.plots.map((p,i)=>{
    const a=q.tw[i];
    if(!Array.isArray(a)||!TOWER_KINDS[a[0]])return null;
    const pts=[];
    for(let k=6;k+1<a.length&&pts.length<4;k+=2)pts.push([num(a[k],-30,30),num(a[k+1],-30,30)]);
    return {type:TOWER_KINDS[a[0]],lv:Math.round(num(a[1],1,MAX_LEVEL,1)),hp:num(a[2],0,999),cd:G.towers[i]?.cd??0.5,n:a[3]|0,tx:num(a[4],-30,30),tz:num(a[5],-30,30),pts};
  });
  G.traps={};
  for(const a of Array.isArray(q.tr)?q.tr.slice(0,LIMIT.traps):[])if(tileOk(G,a?.[0])&&TRAP_KINDS[a[1]])G.traps[a[0]]={type:TRAP_KINDS[a[1]],charges:num(a[2],0,99),hp:num(a[3],0,999)};
  G.events=(Array.isArray(q.ev)?q.ev.slice(-LIMIT.events):[]).filter(e=>Array.isArray(e)&&EVENTS[e[1]]).map(e=>[e[0]|0,e[1],num(e[2],-30,30),num(e[3],-30,30)]);
  G.evn=G.events.length?G.events[G.events.length-1][0]:G.evn;
  const entries=o=>o&&typeof o==='object'?Object.entries(o).filter(([id])=>id!=='__proto__').slice(0,16):[];
  G.roles={};for(const [id,v] of entries(q.r))if(Array.isArray(v)&&SIDES.includes(v[0]))G.roles[id]=[v[0],String(v[1]).slice(0,16)];
  G.swings={};for(const [id,v] of entries(q.sw))G.swings[id]=v|0;
  G.aim={};for(const [id,v] of entries(q.am))if(Array.isArray(v))G.aim[id]=[num(v[0],-30,30),num(v[1],-30,30)];
  G.dealt={};for(const [id,v] of entries(q.dm))G.dealt[id]=num(v,0,1e6);
  G.gear={};
  for(const [id,v] of entries(q.ge)){
    if(!Array.isArray(v))continue;
    const data={id:v[0],rank:v[1]};
    if(Array.isArray(v[2])){
      data.stats=Object.fromEntries(GEAR.map((f,i)=>[f,v[2][i]]));
      if(Array.isArray(v[3]))data.stats.shot=Object.fromEntries(SHOT.map((f,i)=>[f,v[3][i]]));
    }
    const kit=G.kit;setGear(G,id,data);G.kit=kit;
  }
  if(inLobby(G))G.mana=num(q.m,0,999);
  SIDES.forEach((s,i)=>{const a=q.a?.[i],b=G.bots[s];if(Array.isArray(a)){b.x=num(a[0],-FIELD.hw,FIELD.hw);b.z=num(a[1],-FIELD.hd,FIELD.hd);b.yaw=num(a[2],-7,7);b.sw=a[3]|0;b.stun=num(a[4],0,9);b.moving=!!a[5]}});
  return true;
}
