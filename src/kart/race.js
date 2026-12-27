// The go-kart race: how a kart drives, drifts and bumps, the computer's drivers, laps and places. Rules only (no THREE, no page).
//   const R=createRace({seed,drivers:[{kind:'you'},{kind:'cpu',skill}...]});  stepRace(R,dt,{gas,steer,drift});  R.karts, R.phase, placeOf(R,kart)
// What a kart is fitted with is c.mod (modsOf in shop.js); what it carries is c.pack, and what that does is items.js.
// A drift: hold the button in a bend and the back steps out. The longer you hold it the better the shove when you let go, in three steps.
import {clamp,smoothstep} from '../lib/math.js';
import {mulberry32} from '../lib/rng.js';
import {modsOf} from './shop.js';
import {stepItems,plan,dodge,CPU_ITEMS} from './items.js';
import {DEEP,intoMouth} from './deep.js';
import {TRACK,ROAD,vergeAt,PADS,PAD,locate,road,roadY,wrapS} from './track.js';

export const LAPS=3,KARTS=8;
export const KART={top:16.5,acc:9.5,brake:17,back:5,turn:1.34,grass:0.5,r:0.92,g:21};
/** Seconds of drift for each step, and the seconds of boost it buys. */
export const DRIFT={from:8,steps:[0.8,1.9,3.3],boost:[0.7,1.35,2.2],push:1.34};
/** Tickets by place. */
export const PRIZE=[30,12,6];
// the road a kart is on: the course, or the way down
const MAIN={...TRACK,road,locate,roadY,vergeAt,wrapS};export const wayOf=c=>c.under?DEEP:MAIN;
const {N,ds}=TRACK,TAU=Math.PI*2,turnTo=(a,b)=>((b-a+Math.PI)%TAU+TAU)%TAU-Math.PI;

function kart(d,slot){
  const i=-(5+slot*3.4)/ds,side=slot%2?1.9:-1.9,q=road(wrapS(i),side);
  return {...d,mod:modsOf(d.fit||[]),pack:[...(d.pack||[])],pick:0,shield:0,blind:0,sticky:0,drag:0,fright:0,fizz:0,pull:null,lucky:false,tow:0,slot,x:q.x,y:q.y,z:q.z,i:wrapS(i),d:side,p:i,a:Math.atan2(q.tx,-q.tz),v:0,vy:0,air:false,slide:0,drift:0,charge:0,boost:0,bx:0,bz:0,steer:0,gas:0,under:false,lap:0,done:0,time:0,best:0,lapAt:0,spin:0,off:false,laps:[],lane:0,think:0,pad:0,hits:0};
}
export function createRace({seed=1,drivers}){
  const rng=mulberry32(seed),parts=Math.max(0,...drivers.map(d=>(d.fit||[]).length));for(const d of drivers)if(d.kind==='cpu'){const a=rng(),b=rng();d.pack=a<0.7?[CPU_ITEMS[Math.floor(b*CPU_ITEMS.length)]]:[];d.quick=1+parts*0.006}
  return {things:[],events:[],laid:0,phase:'count',wait:4,t:0,rng,karts:drivers.map((d,i)=>({...kart(d,i),lane:(rng()-0.5)*2.6,mood:rng()*6})),order:[],over:false};
}
export const stepOf=charge=>{let k=0;while(k<3&&charge>=DRIFT.steps[k])k++;return k};
/** Everyone, first to last. */
export function standing(R){return [...R.karts].sort((a,b)=>(b.done?1e7-b.done:b.p)-(a.done?1e7-a.done:a.p))}
export const placeOf=(R,k)=>standing(R).indexOf(k)+1;

/** One kart, one step. I: {gas, steer, drift}. */
function drive(R,c,dt,I){
  const way=wayOf(c),j=Math.floor(c.i),{steep}=way.road(c.i,0),fwd=Math.cos(turnTo(Math.atan2(way.tx[j],-way.tz[j]),c.a));
  const off=c.off=!c.air&&Math.abs(c.d)>ROAD+0.35;const mod=c.mod;let top=KART.top*(c.pace||1)*mod.top*(off&&c.boost<=0?mod.grass||KART.grass:1)*(c.drift?0.975:1)*(1+0.08*c.tow)*(c.drag>0?0.84:1),acc=KART.acc*mod.acc;
  if(c.boost>0){c.boost-=dt;top*=c.fizz>0?1.46:DRIFT.push;acc=30}else if(c.pull){top*=1.3;acc=24}
  if(c.sticky>0){top*=0.55;c.boost=0}
  if(c.under){const left=DEEP.N-c.i;if(left<34){top=Math.min(top,1.5+left*0.42);c.boost=0;if(c.v>top)c.v-=(c.v-top)*Math.min(1,dt*3)}}   // nobody arrives at a wall at full speed
  // tucked in behind somebody, with the scoop on
  let tow=0;if(mod.scoop&&!c.air&&c.v>9)for(const o of R.karts){const gap=(o.p-c.p)*ds;if(o!==c&&gap>2.5&&gap<14&&Math.abs(o.d-c.d)<1.5)tow=1}c.tow+=(tow-c.tow)*Math.min(1,dt*(tow?1.6:3));
  c.gas=I.gas;c.steer+=(I.steer-c.steer)*Math.min(1,dt*(c.kind==='you'?9:7));
  if(c.spin>0){c.spin-=dt;I={gas:0,steer:0,drift:false}}
  if(!c.air){
    if(c.v>top)c.v=Math.max(top,c.v-(off||c.sticky>0?22:9)*dt);
    else if(I.gas>0.05||c.boost>0)c.v=Math.min(top,c.v+acc*Math.max(I.gas,c.boost>0?1:0)*(1.12-c.v/top)*dt);
    else if(I.gas<-0.05)c.v=Math.max(-KART.back,c.v-(c.v>0?KART.brake:6)*dt);
    else c.v*=Math.exp(-0.7*dt);
    c.v-=steep*fwd*5.4*dt;
  }
  // the drift
  const s=c.steer,quick=c.v>DRIFT.from;
  if(!c.drift&&I.drift&&!c.held&&quick&&!c.air&&Math.abs(I.steer)>0.25){c.drift=Math.sign(I.steer);c.charge=0;c.hop=R.t}
  c.held=!!I.drift;
  if(c.drift){
    const lost=c.v<DRIFT.from*0.8||c.spin>0;
    if(!I.drift||lost){const k=lost?0:stepOf(c.charge);if(k){c.boost=Math.max(c.boost,DRIFT.boost[k-1]*mod.boost);c.shoved=R.t;c.shove=k}c.drift=0;c.charge=0}
    else if(!c.air&&!off)c.charge+=dt*mod.charge*(0.62+0.62*Math.max(0,s*c.drift));
  }
  const grip=smoothstep(0,5,Math.abs(c.v))*(c.air?0.25:1),w=c.drift?c.drift*(0.86+0.72*s*c.drift):s*KART.turn*mod.turn*(1-0.16*smoothstep(12,24,c.v));
  c.a+=w*grip*Math.sign(c.v||1)*dt;c.slide+=((c.drift?c.drift*0.44:s*0.05)-c.slide)*Math.min(1,dt*7);
  const m=c.a-c.slide*0.32;c.bx*=Math.exp(-4*dt);c.bz*=Math.exp(-4*dt);
  c.x+=(Math.sin(m)*c.v+c.bx)*dt;c.z+=(-Math.cos(m)*c.v+c.bz)*dt;
  settle(R,c,dt);
}
/** Where that leaves it: on the road, over a hop, or in the hay. */
function settle(R,c,dt){
  const way=wayOf(c),was=c.i,q=way.locate(c.x,c.z,c.i);let di=q.i-was;if(di>N/2)di-=N;if(di<-N/2)di+=N;c.i=q.i;c.d=q.d;if(!c.under)c.p+=di;
  if(R.glitch&&c.kind==='you'&&!c.under&&!c.done&&intoMouth(c.i,c.d)){   // the hay that is not there
    const l=DEEP.locate(c.x,c.z,-1),r=DEEP.road(Math.max(2,l.i),clamp(l.d,-3.6,3.6));Object.assign(c,{under:true,i:Math.max(2,l.i),d:clamp(l.d,-3.6,3.6),x:r.x,z:r.z,y:r.y,vy:0,air:false,drift:0,charge:0,bx:0,bz:0,v:Math.max(c.v,9),fell:0});c.a+=turnTo(c.a,Math.atan2(r.tx,-r.tz))*0.8;R.events.push({type:'under',slot:c.slot,far:true});return;
  }
  const lim=way.vergeAt(c.i)-0.75;
  if(Math.abs(c.d)>lim){
    const r=way.road(c.i,Math.sign(c.d)*lim);c.x=r.x;c.z=r.z;c.d=Math.sign(c.d)*lim;const along=Math.atan2(r.tx,-r.tz),t=turnTo(c.a,along),face=Math.abs(t)<Math.PI/2?t:turnTo(c.a,along+Math.PI),hard=Math.abs(Math.sin(face))*Math.abs(c.v);
    c.a+=face*Math.min(1,dt*7);if(hard>2.2&&R.t-(c.wall||-9)>0.35){c.wall=R.t;c.hit=hard;c.v*=1-(c.mod.bull?0.16:0.42)*Math.min(1,hard/12);if(c.drift){c.drift=0;c.charge=0}}c.v*=Math.exp(-0.9*dt);
  }
  const g=way.roadY(c.i,c.d);
  if(c.air){c.vy-=KART.g*dt;c.y+=c.vy*dt;c.up=(c.up||0)+dt;if(c.y<=g){c.y=g;c.air=false;c.land=R.t;c.fell=c.up;c.vy=0;if(c.pogo||c.mod.springs&&c.up>0.25){c.boost=Math.max(c.boost,(c.pogo?1.1:0.75)*c.mod.boost);c.pogo=false;c.shoved=R.t;c.shove=1}}}
  else{
    const vy=(g-c.y)/Math.max(dt,1e-4);if(vy<(c.vy||0)-KART.g*dt*2.2&&c.vy>1.6&&c.v>9){c.air=true;c.up=0;if(c.mod.springs)c.vy=c.vy*1.18+1.1;c.y+=c.vy*dt}else{c.y=g;c.vy+=(vy-c.vy)*Math.min(1,dt*18)}
  }
  if(!c.air&&!c.under){for(const p of PADS){const from=(c.i-p.s*N+N/2+N)%N-N/2;if(Math.abs(from*ds)<PAD.len/2&&Math.abs(c.d-p.d)<PAD.half+0.4&&R.t-(c.pad||-9)>1){c.pad=R.t;c.boost=Math.max(c.boost,1.05*c.mod.boost);c.shoved=R.t;c.shove=0}}}
}
/** What the computer does with the wheel. */
function think(R,c,dt){
  const v=Math.max(4,c.v),ahead=c.i+(5+v*0.62)/ds,far=c.i+(8+v*1.15)/ds;let bend=0;for(let j=0;j<5;j++)bend+=TRACK.k[Math.floor(wrapS(c.i+(4+j*v*0.32)/ds))]/5;
  // keep to the inside of what is coming, a little to one side of everybody else
  let lane=clamp(bend*74,-2.9,2.9)+c.lane*(1-Math.min(1,Math.abs(bend)*14));
  for(const o of R.karts){if(o===c)continue;const gap=(o.p-c.p)*ds;if(gap>0.5&&gap<9&&Math.abs(o.d-c.d)<1.7&&o.v<c.v+1)lane+=(o.d>c.d?-1:1)*2.2}
  lane+=dodge(R,c);if(c.blind>0)lane+=Math.sin(R.t*4.3+c.slot)*3.2;
  const q=road(wrapS(ahead),clamp(lane,-ROAD+1,ROAD-1)),want=Math.atan2(q.x-c.x,-(q.z-c.z)),e=turnTo(c.a-c.slide*0.32,want),steer=clamp(e*2.6,-1,1),k=Math.abs(TRACK.k[Math.floor(wrapS(far))]);
  // they drift too, the better ones for longer
  if(c.ai){const keep=Math.sign(bend)===c.ai&&Math.abs(bend)>0.018&&stepOf(c.charge)<(c.skill>0.97?2:1);if(!keep&&c.charge>0.3||c.drift===0&&R.t-c.aiAt>0.4)c.ai=0}
  else if(Math.abs(bend)>0.036&&c.v>11&&Math.abs(steer)>0.3&&Math.sign(steer)===Math.sign(bend)&&R.t-(c.aiAt||-9)>1.6&&(c.think=R.rng())<0.5){c.ai=Math.sign(bend);c.aiAt=R.t}
  const quick=Math.sqrt(KART.turn*0.86/Math.max(0.02,k))*3.3;
  return {gas:c.v>quick*1.35?0:1,steer:c.ai?clamp(e*2.2,-1,1):steer,drift:!!c.ai};
}
/** dt seconds; I is your input. Karts of kind 'friend' (and all but yours when R.net) are moved by the caller. */
export function stepRace(R,dt,I){
  if(R.phase==='count'){
    R.wait-=dt;for(const c of R.karts)if(c.kind==='you'){c.gas=I.gas;c.steer+=(I.steer-c.steer)*Math.min(1,dt*9);if(I.gas>0.3){if(c.rev===undefined)c.rev=R.wait}else c.rev=undefined}
    if(R.wait<=0){R.phase='race';for(const c of R.karts){if(c.kind==='you'&&c.rev!==undefined&&c.rev<1.05&&c.rev>0){c.boost=0.9;c.shoved=0;c.shove=1}else if(c.kind==='cpu'&&R.rng()<0.3)c.boost=0.4}}return;
  }
  R.t+=dt;const lead=Math.max(...R.karts.filter(c=>c.kind!=='cpu').map(c=>c.p),-1e9);
  for(const c of R.karts){
    if(c.kind==='friend'||R.net&&c.kind==='cpu'){glide(R,c,dt);count(R,c);continue}
    if(c.kind==='cpu'){const gap=(lead-c.p)/N;plan(R,c);c.pace=c.skill*(c.quick||1)*(1+clamp(gap*0.42,-0.055,0.05));drive(R,c,dt,c.done?{gas:0.55,steer:think(R,c,dt).steer,drift:false}:think(R,c,dt))}
    else drive(R,c,dt,c.done?{gas:0.5,steer:think(R,c,dt).steer,drift:false}:I);
    count(R,c);
  }
  bumps(R);stepItems(R,dt);
}
function count(R,c){
  if(c.done)return;c.time=R.t;const lap=Math.floor(c.p/N);
  if(lap>c.lap){const T=R.t-c.lapAt;c.lapAt=R.t;c.laps.push(T);c.best=c.best?Math.min(c.best,T):T;c.lap=lap;c.lapped=R.t;if(lap>=LAPS){c.done=R.t;R.order.push(c)}}
}
/** A kart somebody else is driving: glide to where they say they are. net: {x,z,y,a,v,p,at}. */
function glide(R,c,dt){
  const q=c.net;if(!q)return;q.age=(q.age||0)+dt;const u=Math.min(0.3,q.age),tx=q.x+Math.sin(q.a)*q.v*u,tz=q.z-Math.cos(q.a)*q.v*u,far=Math.hypot(tx-c.x,tz-c.z)>9?1:Math.min(1,dt*11);
  c.x+=(tx-c.x)*far;c.z+=(tz-c.z)*far;c.y+=(q.y-c.y)*far;c.a+=turnTo(c.a,q.a)*far;c.v=q.v;c.slide+=((q.slide||0)-c.slide)*Math.min(1,dt*9);c.steer=q.steer||0;c.drift=Math.sign(q.slide||0)*(Math.abs(q.slide||0)>0.2?1:0);{const f=q.boost|0,on=k=>f&k?0.2:0;c.boost=on(1);c.spin=on(2);c.shield=on(4);c.blind=on(8);c.sticky=on(16);const u=!!(f&64);if(u!==c.under){c.under=u;c.i=wayOf(c).locate(c.x,c.z,-1).i}c.mod.bull=f&32?1:0}
  const l=wayOf(c).locate(c.x,c.z,far===1?-1:c.i);c.i=l.i;c.d=l.d;c.p=q.p+(q.v*u)/ds;
}
function bumps(R){
  const K=R.karts;for(let i=0;i<K.length;i++)for(let j=i+1;j<K.length;j++){
    const a=K[i],b=K[j],dx=b.x-a.x,dz=b.z-a.z,d=Math.hypot(dx,dz)||1e-4;if(d>=KART.r*2||Math.abs(a.y-b.y)>1.2)continue;
    const nx=dx/d,nz=dz/d,push=(KART.r*2-d)/2,fixed=c=>c.kind==='friend'||R.net&&c.kind==='cpu',ka=fixed(a)?0:fixed(b)?2:1,kb=fixed(b)?0:fixed(a)?2:1;a.x-=nx*push*ka;a.z-=nz*push*ka;b.x+=nx*push*kb;b.z+=nz*push*kb;
    const va=Math.sin(a.a)*a.v*nx-Math.cos(a.a)*a.v*nz,vb=Math.sin(b.a)*b.v*nx-Math.cos(b.a)*b.v*nz,s=va-vb;if(s<=0)continue;const kick=Math.min(5,s*0.55+0.8),A=a.mod.bull,B=b.mod.bull,ga=(ka?1:0)*kick*(A&&!B?0.35:B&&!A?2:1),gb=(kb?1:0)*kick*(B&&!A?0.35:A&&!B?2:1);a.bx-=nx*ga;a.bz-=nz*ga;b.bx+=nx*gb;b.bz+=nz*gb;
    // the one behind loses a little, the one in front gets a nudge
    const ahead=Math.sin(a.a)*nx-Math.cos(a.a)*nz;if(ahead>0.6&&ka)a.v-=Math.min(2.2,s*0.35);else if(ahead<-0.6&&kb)b.v-=Math.min(2.2,s*0.35);
    if(s>1.4)for(const c of [a,b]){c.hits++;c.bump=R.t;c.hit=s}
  }
}
/** Facing the wrong way for this long, in seconds. */
export function wrongWay(R,c,dt){const q=wayOf(c).road(c.i,0),back=Math.sin(c.a)*q.tx-Math.cos(c.a)*q.tz<-0.35&&c.v>2;c.wrong=back?(c.wrong||0)+dt:0;return c.wrong>0.8}
/** Lift a kart that is stuck back onto the road, facing the right way. */
export function rescue(c){const q=wayOf(c).road(c.i,clamp(c.d,-2,2));Object.assign(c,{x:q.x,y:q.y,z:q.z,d:clamp(c.d,-2,2),a:Math.atan2(q.tx,-q.tz),v:0,vy:0,air:false,drift:0,charge:0,slide:0,bx:0,bz:0,spin:0})}
/** The numbers the others need: how this kart is, in one. */
export const flagsOf=c=>(c.boost>0?1:0)|(c.spin>0?2:0)|(c.shield>0?4:0)|(c.blind>0?8:0)|(c.sticky>0?16:0)|(c.mod.bull?32:0)|(c.under?64:0);
/** Somebody else's kart becomes the computer's: back on the course with it, wherever it had got to. */
export function surface(c){if(!c.under)return;c.under=false;c.i=wrapS(c.p);c.d=0;rescue(c)}
export const CPU_SKILL=[1.0,0.985,0.97,0.955,0.94,0.925,0.91];
