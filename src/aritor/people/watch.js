// The guards' minds in Aritor: who recognizes a wanted crawler, the warning, the chase and the catch. No THREE, no page: it reads the city's
// plan and life.near, borrows guards from life (life.borrow) to run after the player, and gives them back. people/society.js owns it and the
// law itself (src/reputation.js). Only the player being chased sees it: each visitor's guards are their own.
import {recognizeChance} from '../../reputation.js';
import {MOVE,scaleFor} from '../../movement.js';
import {freeAt,go,face,dist,HOURS} from '../events/kit.js';
import {chunkAt} from '../config.js';
import {STEALTH} from '../street/perks.js';

// faster than a walk, slower than a sprint (as the market's watch)
export const PACE=MOVE.walk*scaleFor(1.6)*1.18;
export const WATCH={range:14,rangeEnemy:20,lose:45,unseen:10,reach:1.4,hold:1.5,grace:8,calm:20,check:0.25};
const BACK=2.4,CRUMB=1.2;

// is there a clear line between two people at eye height: past every wall and house, and both under the same roof or both under none
export function clearLine(P,ax,az,bx,bz){
  if(P.storeAt?.(ax,az)!==P.storeAt?.(bx,bz))return false;
  const d=Math.hypot(bx-ax,bz-az),n=Math.ceil(d/0.8),y=Math.max(P.heightAt(ax,az),P.deckAt(ax,az)??-1e9)+1.5;
  for(let i=1;i<n;i++){
    const x=ax+(bx-ax)*i/n,z=az+(bz-az)*i/n,c=chunkAt(x,z);if(c<0)continue;
    for(const s of P.solidsOf(c)){
      if(s.top!==undefined&&s.top<y)continue;const dx=x-s.x,dz=z-s.z;
      // posts and trunks hide nobody
      if(s.r!==undefined){if(s.r>=0.8&&dx*dx+dz*dz<s.r*s.r)return false;continue}
      const co=Math.cos(s.yaw),si=Math.sin(s.yaw);if(Math.abs(dx*co-dz*si)<s.w/2&&Math.abs(dx*si+dz*co)<s.d/2)return false;
    }
  }
  return true;
}

// say(line); shout(x,z); nameOf(person) a display name; caught() when a guard has held on long enough; lost() when a chase is shaken off;
// stealth() -> the player's rank of it
export function createWatch({P,life,rng=Math.random,say=()=>{},shout=()=>{},nameOf=()=>'',caught=()=>{},lost=()=>{},stealth=()=>0}){
  const ctx={free:(x,z,r)=>freeAt(P,x,z,r)};
  const W={chase:false,provoked:false,unseen:0,held:0,calm:0,eye:-1e9,next:0,chasers:[],back:[],crumbs:[]};
  const title=o=>(o.person&&nameOf(o.person))||(o.faction==='royal'?'King\'s Guard':'Guard');

  function release(c){c.a.giveBack?c.a.giveBack():c.a.remove()}
  // give every borrowed guard back at once
  function stop(){for(const c of W.chasers)release(c);for(const c of W.back)release(c);W.chasers=[];W.back=[];W.chase=false;W.provoked=false;W.held=W.unseen=0;W.crumbs=[]}
  // the chase is over: they walk back the way they came
  function end(line){
    if(!W.chase)return;W.chase=false;W.provoked=false;W.held=W.unseen=0;W.crumbs=[];W.calm=WATCH.calm;
    W.back.push(...W.chasers);W.chasers=[];if(line)say(line);
  }
  function walkBack(dt,me){
    for(let i=W.back.length-1;i>=0;i--){
      const c=W.back[i],to=c.trail[c.trail.length-1];
      if(!to||Math.hypot(c.a.x-me.x,c.a.z-me.z)>80||(c.lost=(c.lost||0)+dt)>40){release(c);W.back.splice(i,1);continue}
      if(go(ctx,c.a,to[0],to[1],BACK,dt,0.5))c.trail.pop();
    }
  }
  function start(first,level,me){
    const want=level>=3?2:1;
    // the one who saw, then whoever of the guard is nearest
    const list=life.near(me.x,me.z,45).filter(o=>o.faction&&!o.busy&&(o.faction!=='royal'||level>=3)&&!o.id.startsWith('ev'))
      .sort((a,b)=>(a.id===first.id?-1:0)-(b.id===first.id?-1:0)||dist(a,me)-dist(b,me));
    for(const o of list){
      if(W.chasers.length>=want)break;const a=life.borrow(o.id);if(!a)continue;
      W.chasers.push({a,id:o.id,at:0,trail:[[a.x,a.z]]});
    }
    if(!W.chasers.length)return false;
    W.chase=true;W.unseen=W.held=0;W.crumbs=[[me.x,me.z]];shout(first.x,first.z);
    say(title(first)+': "'+(level>=3?'There! The enemy of the state! Take them!':'Stop right there! Your face is on the boards!')+'"',3.5);
    return true;
  }
  /* ---------- a blow or a theft a guard has seen (../street/crime.js) ---------- */
  // this one gives chase whatever the wanted level, or joins the chase that is on
  function provoke(id,me){
    if(W.chasers.some(c=>c.id===id)){W.provoked=true;return true}
    if(W.chasers.length>=4)return false;
    let c=null;const i=W.back.findIndex(q=>q.id===id);
    if(i>=0)c=W.back.splice(i,1)[0];
    else{const o=life.near(me.x,me.z,60).find(q=>q.id===id&&q.faction),a=o&&life.borrow(id);if(!a)return false;c={a,id,at:0,trail:[[a.x,a.z]],o}}
    c.at=0;W.chasers.push(c);
    if(!W.chase){W.chase=true;W.unseen=W.held=0;W.crumbs=[[me.x,me.z]];shout(c.a.x,c.a.z);say(title(c.o||{})+': "Stop! Hands off!"',3.5)}
    else c.at=W.crumbs.length-1;
    return W.provoked=true;
  }
  const actorOf=id=>(W.chasers.find(c=>c.id===id)||W.back.find(c=>c.id===id))?.a||null;
  // a blow staggers a chaser, and whatever hold there was is lost
  function stagger(id){const c=W.chasers.find(q=>q.id===id);if(c){c.stun=0.8;W.held=0}}
  // knocked out: their actor is handed over to whoever asks
  function fell(id){
    for(const list of [W.chasers,W.back]){const i=list.findIndex(c=>c.id===id);if(i<0)continue;const [c]=list.splice(i,1);
      if(!W.chasers.length){W.chase=W.provoked=false;W.held=W.unseen=0;W.crumbs=[]}c.a.speed=0;return c.a}
    return null;
  }
  // t: seconds into the visit; level: wanted 0..3; off: no chase at all just now (flying, watching, leaving)
  function update(dt,me,{t,level,off=false,hour=0}){
    W.calm=Math.max(0,W.calm-dt);
    if(off||level<2&&W.chase&&!W.provoked){if(W.chase||W.back.length)stop();return}
    walkBack(dt,me);
    if(!W.chase){
      if(level<1||t<WATCH.grace||W.calm||(W.next-=dt)>0)return;W.next=WATCH.check;
      const range=level>=3?WATCH.rangeEnemy:WATCH.range,cover=(me.crouch?0.5:0)+(hour===HOURS.night||hour===HOURS.eclipse?0.3:0);
      for(const o of life.near(me.x,me.z,range)){
        if(!o.faction||o.busy||o.id.startsWith('ev'))continue;const d=dist(o,me);
        if(!clearLine(P,o.x,o.z,me.x,me.z))continue;
        if(rng()>=recognizeChance(level,{dist:d,range,cover})*(1-STEALTH.seen*stealth())*WATCH.check)continue;
        if(level>=2&&!(o.faction==='royal'&&level<3)&&start(o,level,me))return;
        if(t-W.eye>30){W.eye=t;say(title(o)+': "'+(level===1?'I have my eye on you.':o.faction==='royal'?'I know that face. Not on the King\'s ground.':'I know that face.')+'"',3.5)}
      }
      return;
    }
    let sees=false,near=1e9,holding=false;
    // the player's way is remembered, so a corner does not stop them
    const last=W.crumbs[W.crumbs.length-1];if(Math.hypot(me.x-last[0],me.z-last[1])>CRUMB){W.crumbs.push([me.x,me.z]);if(W.crumbs.length>90){W.crumbs.shift();for(const c of W.chasers)c.at=Math.max(0,c.at-1)}}
    for(const [i,c] of W.chasers.entries()){
      const a=c.a,d=dist(a,me),see=clearLine(P,a.x,a.z,me.x,me.z);near=Math.min(near,d);
      if(see){sees=true;c.at=W.crumbs.length-1}
      if(c.stun>0){c.stun-=dt;a.clip='struck';a.at=Math.min(0.6,0.8-c.stun);a.speed=0;if(c.stun<=0){a.clip='stand';a.at=null}continue}
      if(d>1+i*0.6){
        let to=[me.x,me.z];
        if(!see){while(c.at<W.crumbs.length-1&&Math.hypot(a.x-W.crumbs[c.at][0],a.z-W.crumbs[c.at][1])<0.9)c.at++;to=W.crumbs[c.at]}
        go(ctx,a,to[0],to[1],PACE,dt,0.4);
        const b=c.trail[c.trail.length-1];if(Math.hypot(a.x-b[0],a.z-b[1])>1.5)c.trail.push([a.x,a.z]);
      }else{a.clip='stand';a.speed=0;face(a,me.x,me.z)}
      if(see&&dist(a,me)<WATCH.reach)holding=true;
    }
    W.unseen=sees?0:W.unseen+dt;
    if(near>WATCH.lose||W.unseen>WATCH.unseen){end('The guard has lost sight of you.');lost();return}
    W.held=holding?W.held+dt:0;
    if(W.held>=WATCH.hold){stop();W.calm=WATCH.calm;caught()}
  }
  // another player's to move (street/party.js): let this one go
  function yield_(id){for(const list of [W.chasers,W.back]){const i=list.findIndex(c=>c.id===id);if(i>=0)release(list.splice(i,1)[0])}}
  return {W,update,end,stop,provoke,actorOf,stagger,fell,yield:yield_};
}
