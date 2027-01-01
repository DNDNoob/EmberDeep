// The street and the hunt in a party (docs/aritor.md "Crime and hunting", docs/multiplayer.md): everybody sees what everybody else does. What your
// own body does; arrows and puffs; those you have hold of and the guards after you (friends draw stand-ins: the same somebody, never two); a blow
// of theirs on one of yours; what has been picked and taken today; the places standing empty; and the animals, moved for both by whoever has the
// smaller id. What concerns one player (purse, skills, reputation, being wanted) stays theirs. All of it by the room event 'street'; nothing is
// sent to an empty party, and nothing received is trusted. crime, hunt and watch are null for a visitor who only watches. No THREE, no page.
//   createStreetParty({life,hunt,crime,watch,view,snd,say,send,me,id,peers,gore,now}) -> {update(dt), recv(id,data), actOf(id), dispose()}
//   me() -> {x,y,z}; id: your own id, or a function; peers() -> [{id,x,y,z,yaw}] with id the others' own; now(): seconds, the same for all
//   actOf(id) -> {act,at,arm} or null (self/bodies.js doing)
import {CITIZEN_ROLES} from '../../assets/aritor-life.js';
import {ARITOR_BODIES} from '../../assets/aritor-people.js';
import {ARMS} from '../arena/script.js';
import {KINDS} from '../fauna/minds.js';
import {ANIMALS} from './quarry.js';
import {BOW,strikeOf} from './rules.js';
import {PERSON_ACTS} from '../../assets/person-acts.js';
import {clamp,TAU} from '../../lib/math.js';

// how often (s) each thing is told, and how long after the last word it is let go
const FOLK=1/6,RESTING=2,FULL=1.2,HERD=0.25,DEAD_LIST=20,DROP=1.5,DROP_RESTING=4.5,NEAR=120,TOGETHER=150,CRY=25;
const MOST={folk:12,stands:48,herd:24,haunts:4,dead:60,keys:200};
const KEY=/^[^<>]{1,80}$/,LIFE=/^[\w.,#:\-]{1,40}$/,WORD=/^[a-zA-Z]{1,16}$/;
// the same somebody to every player, by id (a passer-by's id is only their own street's)
const SHARED=/^(at|beat|urchin)/;
const ACT_SECS={punch:0.6,shoot:1.5,pocket:1.2,crouch:1.2,struck:0.6,fall:1},BLADES={sword:'cut',quarterstaff:'swing'};   // (and the act each is drawn as)
// bent low: told over and over while it lasts
const CREEP=1.1,CREPT=1.8;
const SWING={punch:'swingSteel',sword:'swingSteel',quarterstaff:'swingSteel',shoot:'aritorBow',crouch:'voxelLeaf',struck:'hurt',fall:'aritorThud'};
const num=(v,most=3e4)=>Number.isFinite(v)&&Math.abs(v)<=most;
const point=p=>Array.isArray(p)&&p.length===3&&p.every(v=>num(v));
const r2=v=>Math.round(v*100)/100,r1=v=>Math.round(v*10)/10;
const armed=a=>typeof a==='string'&&(a==='fists'||a==='bow'||Object.prototype.hasOwnProperty.call(ARMS,a));
const own=(o,k)=>Object.prototype.hasOwnProperty.call(o,k);

export function createStreetParty({life,hunt=null,crime=null,watch=null,view=null,snd=()=>{},say=()=>{},send=()=>{},me,id,peers=()=>[],gore=()=>false,now=()=>Date.now()/1000}){
  const myId=()=>String(typeof id==='function'?id():id);
  // mine: life id -> {c (since when), told, full}; stands: stand id -> one of a friend's; acts: friend -> what they are doing
  const mine=new Map(),stands=new Map(),acts=new Map(),creeps=new Map(),theirs=new Map(),beasts=new Map(),hurt=new Map(),said=new Map();
  const seen={picked:new Set(),dead:new Map(),day:null},taken=new Set(),known=new Set();
  let clock=0,folkIn=0,herdIn=0,deadIn=0,cried=-9,creeping=false,creepAt=0,party=[],gone=false,first=true;
  const out=m=>{if(!gone&&party.length)send(m)};
  const dist=(a,b)=>Math.hypot(a.x-b.x,a.z-b.z),nearAny=(a,r)=>party.some(p=>dist(a,p)<=r);
  const peer=q=>party.find(p=>p.id===q),tally=()=>crime?.tally.now();
  // the earlier claim stands; on a tie the smaller id
  const before=(c,who,c2,who2)=>c<c2||c===c2&&who<who2;
  const sound=(name,at,far=30)=>{const v=1-dist(at,me())/far;if(v>0.03)snd(name,{vol:r2(v)})};

  /* ---------- what one's own body does ---------- */
  function act(kind,arm){
    const style=kind==='strike'&&armed(arm)&&arm!=='bow'&&arm!=='fists'?(ARMS[arm].style==='staff'?'quarterstaff':'sword'):null;
    const name=kind!=='strike'?kind:arm==='bow'?'shoot':style||'punch';
    out({op:'act',act:name,...((style||name==='shoot')&&{arm})});
  }
  function actOf(q){
    const A=acts.get(String(q));if(!A||A.t>A.dur)return clock<creeps.get(String(q))?{act:'crouch',at:clock,arm:null,creep:true}:null;
    let at=A.t;
    if(own(BLADES,A.act)){const act=BLADES[A.act];return {act,at:A.t*PERSON_ACTS[act].span/A.dur,arm:A.arm}}
    else if(A.act==='fall')at=Math.min(A.t,1.17);
    return {act:A.act,at,arm:A.arm};
  }

  /* ---------- ours, told: those we have hold of and those after us ---------- */
  function tellFolk(){
    const list=[];
    for(const q of crime?.owned()||[]){
      let m=mine.get(q.id);if(!m)mine.set(q.id,m={c:r1(now()),told:-9,full:-9});
      const a=q.a,resting=q.state==='dead'||q.state==='down'&&q.t>1.5;
      if(!LIFE.test(q.id)||resting&&m.state===q.state&&clock-m.told<RESTING||!nearAny(a,NEAR))continue;   // (a change is told at once)
      list.push({q,m,resting,d:Math.min(...party.map(p=>dist(a,p)))});
    }
    // (too many for one message: those told longest ago first, then the nearest)
    list.sort((a,b)=>a.m.told-b.m.told||a.d-b.d);
    if(!list.length)return;
    out({op:'folk',list:list.slice(0,MOST.folk).map(({q,m,resting})=>{
      const a=q.a;m.told=clock;m.state=q.state;
      const e={id:q.id,c:m.c,x:r2(a.x),z:r2(a.z),yaw:r2(a.yaw),clip:a.clip,state:q.state};
      if(a.at!==null&&a.at!==undefined)e.at=r2(a.at);if(a.speed>0.05)e.speed=r1(a.speed);if(Math.abs(a.lift||0)>0.05)e.up=r2(a.lift);
      if(resting||clock-m.full>FULL){m.full=clock;if(a.folk?.from){const [n,role,people,body,old,dull]=a.folk.from;e.f=[n,role,people,body,old,r2(dull)]}e.k=a.kind;e.scale=r2(a.scale);const held=a.held||a.arms;if(held)e.arms=held}
      return e;
    })});
  }

  /* ---------- theirs, standing in ---------- */
  const goodFolk=f=>Array.isArray(f)&&f.length===6&&Number.isInteger(f[0])&&f[0]>=0&&f[0]<=1e6&&[f[1],f[2]].every(s=>typeof s==='string'&&s.length<24)&&own(ARITOR_BODIES,f[3])&&(f[4]===0||f[4]===1)&&num(f[5],2);
  const sidOf=(rid,who)=>SHARED.test(rid)?rid:rid+'~'+who;
  function release(S){
    stands.delete(S.sid);const a=S.a;a.busy=false;
    if(S.borrowed){a.at=null;a.giveBack()}else{a.remove();if(S.claimed)life.unclaim(S.sid)}
  }
  // a body for one a friend has: our own of that name where there is one, else one made as theirs is
  function make(sid,rid,e){
    if(stands.size>=MOST.stands)return null;
    let a=SHARED.test(rid)?life.borrow(rid):null;const borrowed=!!a;let claimed=false;
    if(!a){
      if(!goodFolk(e.f)||!CITIZEN_ROLES.includes(e.k))return null;
      if(SHARED.test(rid)){claimed=life.claim(rid);if(!claimed)return null}
      const [n,role,people,body,old,dull]=e.f;
      try{a=life.actor({id:sid,kind:e.k,seed:(n+0.5)/1e6,x:e.x,z:e.z,yaw:e.yaw,dress:{role,people,body,old,dull},person:SHARED.test(rid)?life.personOf?.(rid):undefined})}
      catch{if(claimed)life.unclaim(rid);return null}
      if(num(e.scale,2)&&e.scale>0.4)a.scale=e.scale;
    }
    a.x=e.x;a.z=e.z;a.yaw=e.yaw;
    const S={sid,rid,a,borrowed,claimed};stands.set(sid,S);return S;
  }
  function folk(from,list){
    if(!Array.isArray(list)||list.length>MOST.folk)return;
    for(const e of list){
      if(!e||typeof e.id!=='string'||!LIFE.test(e.id)||!num(e.c,1e11)||!num(e.x)||!num(e.z)||!num(e.yaw,100)||typeof e.clip!=='string'||!WORD.test(e.clip)||typeof e.state!=='string'||e.state.length>8)continue;
      const rid=e.id,sid=sidOf(rid,from),m=SHARED.test(rid)?mine.get(rid)||(crime?.owned().some(q=>q.id===rid)?{c:r1(now())}:null):null;
      if(m){   // we both have hold of them: one of us lets go
        if(!before(e.c,from,m.c,myId()))continue;
        crime.yield(rid);mine.delete(rid);
      }
      let S=stands.get(sid);
      if(S&&S.owner!==from&&!before(e.c,from,S.c,S.owner))continue;
      if(!S&&!(S=make(sid,rid,e)))continue;
      const a=S.a;
      Object.assign(S,{owner:from,c:e.c,state:e.state,heard:0,tx:e.x,tz:e.z,yaw:e.yaw});
      a.clip=e.clip;a.at=num(e.at,1e4)?e.at:null;a.speed=num(e.speed,30)?e.speed:0;a.lift=num(e.up,50)?e.up:0;
      if(typeof e.arms==='string'&&WORD.test(e.arms))a.arms=e.arms;
      // (a child, a passer-by: nobody's to pocket while they run, fight or lie)
      a.busy=!(e.state==='back'||e.state==='chase'||e.state==='');a.shy=e.state==='flee';
    }
  }
  function ease(dt){
    for(const S of stands.values()){
      const a=S.a,rest=S.state==='dead'||S.state==='down';if((S.heard+=dt)>(rest?DROP_RESTING:DROP)){release(S);continue}
      const far=Math.hypot(S.tx-a.x,S.tz-a.z)>4,k=far?1:Math.min(1,dt*10);
      a.x+=(S.tx-a.x)*k;a.z+=(S.tz-a.z)*k;a.yaw+=Math.atan2(Math.sin(S.yaw-a.yaw),Math.cos(S.yaw-a.yaw))*Math.min(1,dt*10);
      if(a.at!==null)a.at=a.clip==='fall'&&rest?Math.min(1.17,a.at+dt):a.at+dt;
    }
  }

  /* ---------- the dead, what has been picked and taken ---------- */
  function sendDead(){
    const t=tally();if(!t)return;
    const list=[...t.dead].filter(([,e])=>e.d>=t.day-1).slice(-MOST.dead).map(([k,e])=>[k,e.d,e.n]);if(list.length)out({op:'dead',list});
  }
  function deaths(from,list){
    if(!Array.isArray(list)||list.length>MOST.dead)return;const day=tally()?.day;let fresh=false;
    for(const e of list){
      if(!Array.isArray(e)||e.length!==3||typeof e[0]!=='string'||!KEY.test(e[0])||!Number.isInteger(e[1])||e[1]<0||day!==undefined&&Math.abs(e[1]-day)>1||!Number.isInteger(e[2])||e[2]<1||e[2]>999)continue;
      const was=theirs.get(e[0]),d=Math.max(e[1],was?.d??0),n=Math.max(e[2],was?.n??0);
      if(was?.d===d&&was.n===n||!was&&theirs.size>=MOST.keys)continue;
      theirs.set(e[0],{d,n});fresh=true;
    }
    if(fresh)crime?.settle();
  }
  // what is new in our own tally since it was last looked at
  function watchTally(){
    const t=tally();if(!t)return;
    if(seen.day!==t.day){seen.day=t.day;seen.picked.clear();taken.clear()}
    for(const k of t.picked)if(!seen.picked.has(k)){seen.picked.add(k);out({op:'picked',key:k})}
    let fresh=false;
    for(const [k,e] of t.dead){const s=e.d+':'+e.n;if(seen.dead.get(k)!==s){seen.dead.set(k,s);if(e.d>=t.day-1)fresh=true}}
    if(fresh)sendDead();
  }

  /* ---------- the animals ---------- */
  const wild=()=>hunt&&life.fauna;
  // the haunts we move for both: awake, near us and near somebody whose id is greater, and nobody smaller is moving them
  function leading(){
    const F=wild(),eye=me(),after=party.filter(p=>myId()<p.id&&dist(p,eye)<=TOGETHER),L=[];
    if(!F||!after.length)return L;
    for(const H of F.live.values()){
      const q=H.haunt;if(q.kind==='tree'||q.kind==='roost'||H.told>0||!H.beasts.some(a=>a.on&&ANIMALS[a.kind]))continue;
      // (by where the beasts are: a herd on the beach races far from its haunt's middle)
      let d=1e9;for(const a of H.beasts)if(a.on)d=Math.min(d,dist(a,eye));
      if(d<=TOGETHER&&after.some(p=>H.beasts.some(a=>a.on&&dist(a,p)<=TOGETHER)))L.push({H,d});
    }
    return L.sort((a,b)=>a.d-b.d).slice(0,MOST.haunts).map(q=>q.H);
  }
  function tellHerds(haunts){
    for(const H of haunts){
      const list=[];let s=said.get(H.haunt.id);if(!s)said.set(H.haunt.id,s={at:-9,beasts:new Map()});
      // (only those that have moved or changed, and all of them again every two seconds)
      for(const a of H.beasts){
        if(!a.on||!ANIMALS[a.kind])continue;
        const sig=r1(a.x)+','+r1(a.z)+','+a.gait.clip+(a.hp===undefined?'':','+r1(a.hp))+(a.dead?'d':''),was=s.beasts.get(a.i);
        if(was&&was.sig===sig&&clock-was.at<2)continue;
        list.push({a,sig,at:was?.at??-9});
      }
      list.sort((p,q)=>p.at-q.at);
      const send_=list.slice(0,MOST.herd).map(({a,sig})=>{s.beasts.set(a.i,{sig,at:clock});const e=[a.i,r1(a.x),r1(a.z),r2(a.yaw%TAU),a.gait.clip,r1(a.v||0)];if(a.hp!==undefined||a.dead)e.push(r1(a.hp??0),a.dead?1:0);return e});
      if(send_.length||clock-s.at>1){s.at=clock;out({op:'herd',h:H.haunt.id,list:send_})}
    }
  }
  function herd(from,h,list){
    const F=wild();if(!F||!(from<myId())||typeof h!=='string'&&typeof h!=='number'||!Array.isArray(list)||list.length>MOST.herd)return;
    const H=F.live.get(h);if(!H||H.haunt.kind==='tree'||H.haunt.kind==='roost'||H.told>0&&H.leader<from)return;
    H.told=DROP;H.leader=from;
    for(const e of list){
      if(!Array.isArray(e)||!Number.isInteger(e[0])||!num(e[1])||!num(e[2])||!num(e[3],100)||typeof e[4]!=='string'||!WORD.test(e[4])||!num(e[5],60))continue;
      const a=H.beasts.find(q=>q.i===e[0]);if(!a?.on||Math.hypot(e[1]-me().x,e[2]-me().z)>600)continue;
      a.tell={x:e[1],z:e[2],yaw:e[3],clip:e[4],v:e[5]};
      if(num(e[6],1e4)&&!a.dead&&e[6]<(a.hp??ANIMALS[a.kind]?.hp??0))a.hp=e[6];
      if(e[7]===1&&!a.dead)hunt.apply(H.haunt.id+':'+a.i,{dead:true,kind:a.kind});
    }
  }
  // those we have hurt that nobody's herd tells of: the beasts in harness, ridden and tied, padayipms and tidewalkers, a haunt nobody leads
  function tellHurt(haunts){
    for(const [key,h] of hurt){
      const t=hunt.find(key);
      if(!t||!t.a.dead&&clock-h.since>120){hurt.delete(key);continue}
      const a=t.a;if(t.src==='haunt'&&haunts.includes(t.L)||a.dead&&h.dead&&clock-h.told<RESTING||!nearAny(a,NEAR))continue;
      h.told=clock;h.dead=!!a.dead;out({op:'was',key,s:{x:r2(a.x),y:r2(a.y),z:r2(a.z),yaw:r2(a.yaw),hp:r1(a.hp??0),dead:!!a.dead,kind:t.kind}});
    }
  }
  function was(key,s){
    if(!wild()||typeof key!=='string'||!KEY.test(key)||!s||typeof s!=='object'||!own(ANIMALS,s.kind)||![s.x,s.y,s.z].every(v=>num(v))||!num(s.yaw,100)||!num(s.hp,1e4)||typeof s.dead!=='boolean')return;
    if(!beasts.has(key)&&beasts.size>=MOST.stands)return;
    hunt.apply(key,{x:s.x,y:s.y,z:s.z,yaw:s.yaw,hp:s.hp,dead:s.dead,kind:s.kind});beasts.set(key,{heard:clock,dead:s.dead});
  }

  /* ---------- a blow on somebody or something a friend has ---------- */
  function struckOurs(from,m){
    const p=peer(from),q=crime?.owned().find(o=>o.id===m.id);
    if(!p||!q||!num(m.dmg,400)||!(m.dmg>0)||!armed(m.arm)||dist(p,q.a)>BOW.reach+5)return;
    const r=crime.remote(m.id,m.dmg,m.arm,m.behind===true,p);if(r)out({op:'hitdone',id:m.id,down:r.down,dead:r.dead,first:r.first,to:from});
  }
  function done(from,m){
    const S=typeof m.id==='string'&&LIFE.test(m.id)?stands.get(sidOf(m.id,from)):null,at=S&&S.owner===from&&clock-(S.hit??-99)<3?S:null;if(!at)return;
    if(m.dead===true){at.state='dead';at.hit=-99}
    crime?.landed(life.near(at.a.x,at.a.z,0.5).find(o=>o.id===at.sid)||{id:at.sid,x:at.a.x,y:at.a.y,z:at.a.z},m.id,{down:m.down===true,dead:m.dead===true,first:m.first===true});
  }
  function beast(from,m){
    const p=peer(from),t=p&&hunt&&typeof m.key==='string'&&KEY.test(m.key)?hunt.find(m.key):null;
    if(!t||t.a.dead||!num(m.dmg,400)||!(m.dmg>0)||!Array.isArray(m.from)||!num(m.from[0])||!num(m.from[1])||dist(p,t.a)>BOW.reach+8)return;
    const r=hunt.hit(t,m.dmg,{x:m.from[0],z:m.from[1]},{rank:clamp(Number.isInteger(m.rank)?m.rank:0,0,5)});
    out({op:'beasthit',key:m.key,killed:r.killed,wild:r.wild,kind:r.kind,xp:r.xp,to:from});
  }
  const asked=new Map();   // what we have struck at and not yet heard of: key -> when
  function beastDone(m){
    if(typeof m.key!=='string'||clock-(asked.get(m.key)??-99)>3||m.killed!==true)return;
    asked.delete(m.key);
    if(num(m.xp,100)&&m.xp>0)hunt.reward(Math.round(m.xp));
    const t=hunt.find(m.key);if(m.wild===false&&t&&own(ANIMALS,m.kind))crime?.stolen(t.a,m.kind);
  }

  /* ---------- what crime.js and hunt.js ask of us ---------- */
  const forCrime={
    has:sid=>stands.has(sid),state:sid=>stands.get(sid)?.state,
    hit(o,dmg,arm,behind){const S=stands.get(o.id);if(!S)return;S.hit=clock;out({op:'hit',id:S.rid,dmg:r2(dmg),arm,behind,to:S.owner})},
    *lying(){for(const S of stands.values())if(S.state==='down'||S.state==='dead')yield {id:S.sid,key:SHARED.test(S.rid)?S.rid:S.rid+':'+(S.a.folk?.from?.[0]??''),state:S.state,a:S.a}},
    deadOf:key=>theirs.get(key),deadKeys:()=>theirs.keys(),
    act,arrow:(from,to,stays)=>out({op:'arrow',from:[r2(from.x),r2(from.y),r2(from.z)],to:[r2(to.x),r2(to.y),r2(to.z)],stays}),
    puff:(x,y,z,red)=>out({op:'puff',x:r2(x),y:r2(y),z:r2(z),red:!!red}),
    cry:(o,text)=>out({op:'cry',text,x:r2(o.x),z:r2(o.z)}),
  };
  const forHunt={
    lead:t=>t.src==='haunt'&&t.L.told>0&&!!peer(t.L.leader),
    beast(key,dmg,from,rank){const t=hunt.find(key);if(!t)return;asked.set(key,clock);out({op:'beast',key,dmg:r2(dmg),from:[r2(from.x),r2(from.z)],rank,to:t.L.leader})},
    hurt:key=>{if(party.length&&!hurt.has(key)&&hurt.size<24)hurt.set(key,{since:clock,told:-9})},
    took:key=>{taken.add(key);out({op:'taken',key})},
  };
  crime?.join(forCrime);hunt?.join(forHunt);

  /* ---------- all of it ---------- */
  function recv(from,m){
    if(gone||!m||typeof m!=='object'||typeof m.op!=='string')return;
    from=String(from);if(from===myId())return;
    if(m.op!=='arrow'&&m.to!==undefined&&m.to!==myId())return;   // (an arrow's `to` is where it went)
    if(m.op==='folk')folk(from,m.list);
    else if(m.op==='creep'){if(peer(from)){if(m.on===false)creeps.delete(from);else creeps.set(from,clock+CREPT)}}
    else if(m.op==='act'){
      const p=peer(from);if(!p||typeof m.act!=='string'||!own(ACT_SECS,m.act)&&!own(BLADES,m.act))return;
      const arm=armed(m.arm)&&m.arm!=='fists'?m.arm:null;
      acts.set(from,{act:m.act,arm,t:0,dur:own(BLADES,m.act)?strikeOf(arm||'sword').wait:ACT_SECS[m.act]});
      if(SWING[m.act])sound(m.act==='sword'&&arm==='warhammer'?'swingHammer':SWING[m.act],p);
    }
    else if(m.op==='arrow'){if(point(m.from)&&point(m.to)){const [a,b]=[m.from,m.to].map(([x,y,z])=>({x,y,z})),d=Math.hypot(b.x-a.x,b.y-a.y,b.z-a.z);if(d<=BOW.reach+5)view?.arrow(a,b,d/BOW.speed,m.stays===true)}}
    else if(m.op==='puff'){if(num(m.x)&&num(m.y)&&num(m.z)){view?.puff(m.x,m.y,m.z,m.red===true&&gore());sound('aritorKick',m)}}
    else if(m.op==='cry'){
      if(typeof m.text!=='string'||m.text.length>80||/[<>&]/.test(m.text)||!num(m.x)||!num(m.z)||dist(m,me())>CRY||clock-cried<1)return;
      cried=clock;say(m.text,2.5);sound('aritorShout',m,CRY+10);
    }
    else if(m.op==='hit'){if(m.to===myId())struckOurs(from,m)}
    else if(m.op==='hitdone'){if(m.to===myId())done(from,m)}
    else if(m.op==='picked'){const t=tally();if(t&&typeof m.key==='string'&&KEY.test(m.key)&&t.picked.size<MOST.keys){t.picked.add(m.key);seen.picked.add(m.key)}}
    else if(m.op==='taken'){if(typeof m.key==='string'&&KEY.test(m.key))hunt?.apply(m.key,{gone:true})}
    else if(m.op==='dead')deaths(from,m.list);
    else if(m.op==='herd')herd(from,m.h,m.list);
    else if(m.op==='was')was(m.key,m.s);
    else if(m.op==='beast'){if(m.to===myId())beast(from,m)}
    else if(m.op==='beasthit'){if(m.to===myId())beastDone(m)}
  }
  // nobody else here any more: all that was theirs goes
  function alone(){
    for(const S of [...stands.values()])release(S);
    for(const key of beasts.keys())hunt?.release(key);
    beasts.clear();acts.clear();creeps.clear();mine.clear();hurt.clear();said.clear();asked.clear();
    if(theirs.size){theirs.clear();crime?.settle()}
  }
  function update(dt){
    if(gone)return;
    clock+=dt;party=peers();
    if(!crime)view?.update(dt);   // (a visitor's arrows and puffs: nobody else moves them)
    if(!party.length){if(!first){first=true;alone();known.clear()}return}
    first=false;
    const here=new Set(party.map(p=>p.id));let newcomer=false;
    for(const p of here)if(!known.has(p)){known.add(p);newcomer=true}
    for(const q of known)if(!here.has(q)){
      known.delete(q);acts.delete(q);creeps.delete(q);
      for(const S of [...stands.values()])if(S.owner===q)release(S);
    }
    for(const A of acts.values())A.t+=dt;
    {const low=!!crime&&!!me().crouched;if(low!==creeping||low&&clock>=creepAt){creeping=low;creepAt=clock+CREEP;out(low?{op:'creep'}:{op:'creep',on:false})}}
    ease(dt);
    for(const [key,b] of beasts)if(clock-b.heard>(b.dead?DROP_RESTING*2:DROP*2)){beasts.delete(key);hunt.release(key)}
    // (who we have hold of, so that the earlier claim is known before anything of theirs is heard)
    const owned=crime?.owned()||[],ids=new Set(owned.map(q=>q.id));
    for(const q of owned)if(!mine.has(q.id))mine.set(q.id,{c:r1(now()),told:-9,full:-9});
    for(const k of mine.keys())if(!ids.has(k))mine.delete(k);
    watchTally();
    // a late comer is told the day so far
    if(newcomer){for(const m of mine.values())m.full=-9;sendDead();for(const k of [...seen.picked].slice(-30))out({op:'picked',key:k});for(const k of [...taken].slice(-30))out({op:'taken',key:k});said.clear()}
    if((deadIn-=dt)<=0){deadIn=DEAD_LIST;sendDead()}
    if((folkIn-=dt)<=0){folkIn=Math.max(0,folkIn+FOLK);tellFolk()}
    if(hunt&&(herdIn-=dt)<=0){herdIn=Math.max(0,herdIn+HERD);const haunts=leading();tellHerds(haunts);tellHurt(haunts)}
  }
  function dispose(){
    if(gone)return;alone();gone=true;crime?.join(null);hunt?.join(null);
    if(!crime){hunt?.dispose();view?.dispose()}   // (a visitor's were made for this alone)
  }
  return {update,recv,actOf,dispose};
}
