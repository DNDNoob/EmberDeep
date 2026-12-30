// The census goes from door to door in the back streets: a clerk with a ledger, and a helper who carries the rest of them. He knocks, somebody
// opens or nobody does, he asks, writes it down, sighs and goes on. What is said is census-script.js. Stopped by the player he has a word to say, waits while
// they talk, and may know what a job wants to know (ctx.lead). The clock is the party's.
import {HOURS,hash,route,turnTo,r2,yawTo} from './kit.js';
import {censusPlan,TAKER,HELPER,ASIDES,PACE,KNOCK} from './census-script.js';
import {homeOf,lotToWorld,doorstep} from '../homes.js';
import {CHUNK,CHUNKS,WORLD} from '../config.js';
import {LOT} from '../plan.js';
import {inLanes} from '../carriages.js';

const HOUR=[HOURS.midday,HOURS.late,HOURS.morning],QUARTERS=['common','old','slum'],MOST=5;
const WHO={slum:['pauper','elder','townswoman','townsman'],common:['townswoman','elder','townsman','porter','servant'],old:['townswoman','elder','servant','townsman']};
let last=null;

// before a door: where he knocks, where the helper waits, where the street is and where whoever opens stands (and comes from)
const spots=h=>{const at=(x,out)=>lotToWorld(h,h.doorX+x,-h.d/2-out);return {knock:at(0,0.68),wait:at(1.15,1.35),street:at(0.2,2.3),sill:at(0,-0.12),back:at(0,-1.5)}};
const clearWay=(ctx,a,b)=>{const d=Math.hypot(b[0]-a[0],b[1]-a[1]),n=Math.ceil(d/0.7);for(let i=0;i<=n;i++){const x=a[0]+(b[0]-a[0])*i/n,z=a[1]+(b[1]-a[1])*i/n;if(!ctx.free(x,z,0.4))return false;if(inLanes(ctx.P,x,z,5))return false}return true};
// can one call here: the threshold low enough to knock from the street, and room before it
function calls(ctx,i){
  const h=homeOf(ctx.P,i);if(!h)return null;const [x,z]=lotToWorld(h,h.doorX,-h.d/2);if(!QUARTERS.includes(ctx.P.districtAt?.(x,z)))return null;
  const s=doorstep(ctx.P,i,h.front,h);if(s.n>0||s.sill-s.ground>0.26)return null;
  const q=spots(h);return ctx.free(...q.knock,0.25)&&ctx.free(...q.wait,0.3)&&ctx.free(...q.street,0.4)&&Math.abs(ctx.ground(...q.street)-s.ground)<0.5?{i,h,q,x,z}:null;
}
function around(ctx,eye,r){
  const out=[],P=ctx.P;
  for(let j=Math.max(0,Math.floor((eye.z-r-WORLD.z0)/CHUNK));j<=Math.min(CHUNKS-1,(eye.z+r-WORLD.z0)/CHUNK);j++)for(let i=Math.max(0,Math.floor((eye.x-r-WORLD.x0)/CHUNK));i<=Math.min(CHUNKS-1,(eye.x+r-WORLD.x0)/CHUNK);i++){
    const [start,n]=P.lotsOf?.[j*CHUNKS+i]||[0,0];for(let q=start;q<start+n;q++){const o=q*LOT;if(Math.hypot(P.lots[o]-eye.x,P.lots[o+1]-eye.z)<r)out.push(q)}}
  return out;
}
const length=pts=>pts.slice(1).reduce((n,p,i)=>n+Math.hypot(p[0]-pts[i][0],p[1]-pts[i][1]),0);
// where d meters along a way is
function on(pts,d){for(let i=1;i<pts.length;i++){const a=pts[i-1],b=pts[i],l=Math.hypot(b[0]-a[0],b[1]-a[1]);if(d<=l||i===pts.length-1){const k=Math.min(1,l?d/l:1);return {x:a[0]+(b[0]-a[0])*k,z:a[1]+(b[1]-a[1])*k,yaw:yawTo(...a,...b)}}d-=l}return {x:pts[0][0],z:pts[0][1],yaw:0}}

export default {
  id:'census',weight:1.6,
  where(ctx,eye,hour,rand){
    if(!HOUR.includes(hour)||!QUARTERS.includes(ctx.P.districtAt?.(eye.x,eye.z)))return null;
    const near=around(ctx,eye,75),first=near.filter(i=>{const o=i*LOT,d=Math.hypot(ctx.P.lots[o]-eye.x,ctx.P.lots[o+1]-eye.z);return d>14&&d<48});
    for(let k=0;k<5&&first.length;k++){
      const a=calls(ctx,first.splice(Math.floor(rand()*first.length),1)[0]);if(!a||a.i===last)continue;
      const chain=[a],tried=new Set([a.i]);
      while(chain.length<MOST){
        const p=chain.at(-1),next=near.filter(i=>!tried.has(i)).map(i=>[Math.hypot(ctx.P.lots[i*LOT]-p.x,ctx.P.lots[i*LOT+1]-p.z),i]).filter(q=>q[0]<26).sort((x,y)=>x[0]-y[0]);let found=null;
        for(const [,i] of next.slice(0,9)){const c=calls(ctx,i);if(!c){tried.add(i);continue}if(Math.hypot(c.x-a.x,c.z-a.z)<55&&clearWay(ctx,p.q.street,c.q.street)){found=c;break}}
        if(!found)break;tried.add(found.i);chain.push(found);
      }
      if(chain.length>=3)return {x:r2(a.x),z:r2(a.z),doors:chain.map(c=>c.i)};
    }
    return null;
  },
  start(ctx,p){
    const E=ctx.E,s=ctx.seed,D=E.doors=p.doors.map(i=>{const h=homeOf(ctx.P,i);return {i,h,q:spots(h)}});last=p.doors[0];
    // the way to the first door, from door to door, and off at the end
    const come=route(ctx,...D[0].q.street,hash(s,1)*6.28,10).reverse(),go=route(ctx,...D.at(-1).q.street,hash(s,2)*6.28,26);
    E.ways=[[...come,D[0].q.knock],...D.slice(1).map((d,k)=>[D[k].q.knock,D[k].q.street,d.q.street,d.q.knock]),[D.at(-1).q.knock,...go]];
    E.plan=censusPlan(s,E.ways.map(length));E.t=0;E.k=0;E.hold=0;E.told=0;E.held=0;E.knocked=new Set();E.open=-1;
    E.taker=ctx.actor('townsman',...E.ways[0][0],{seed:hash(s,5),dress:{role:'clerk',body:'robe'},as:TAKER});E.helper=ctx.actor('servant',...E.ways[0][0],{seed:hash(s,6),dress:{role:'town',body:'carter'},as:HELPER});
    E.taker.arms=E.helper.arms=null;E.helper.held='ledgers';E.mate={x:E.ways[0][0][0]+0.8,z:E.ways[0][0][1]+0.5};
    E.home=D.map((d,i)=>{const kind=WHO[ctx.P.districtAt(...d.q.street)]||WHO.common,a=ctx.actor(kind[Math.floor(hash(s,20+i)*kind.length)],...d.q.back,{seed:hash(s,30+i),yaw:yawTo(...d.q.back,...d.q.knock)});a.on=false;a.arms=null;return a});
  },
  tick(ctx,dt){
    const E=ctx.E,Q=E.plan,T=E.taker,H=E.helper,me=ctx.me,D=E.doors;
    // he waits while somebody talks with him, and not for ever
    const dx=T.x-me.x,dz=T.z-me.z,off=Math.hypot(dx,dz),facing=off<0.6||(dx*me.fx+dz*me.fz)/off>0.55;
    E.hold=Math.max(0,E.hold-dt);if(E.told&&off<2.9&&facing&&E.held<45)E.hold=Math.max(E.hold,0.3);
    const paused=E.hold>0&&(E.held+=dt)<60;if(!paused){E.t+=dt;if(off>5)E.held=0}
    const t=E.t;let c=Q.calls.findIndex(q=>t<q.leave);const leaving=c<0;if(leaving)c=Q.calls.length-1;const C=Q.calls[c],d=D[c];
    const cue=paused?null:Q.cues.find(q=>t>=q.at&&t<q.at+q.for);
    /* the two of them */
    const walking=leaving||t<C.at,way=E.ways[leaving?D.length:c],run=(leaving?t-Q.off:t-C.from)*PACE,full=length(way),face=(a,x,z)=>turnTo(a,yawTo(a.x,a.z,x,z),dt,5);
    T.at=null;T.chat=false;H.chat=false;
    if(walking&&run>0&&run<full&&!paused){const q=on(way,run);T.x=q.x;T.z=q.z;turnTo(T,q.yaw,dt,7);T.clip='walk';T.speed=PACE;T.held='book'}
    else{
      if(!walking){T.x=d.q.knock[0];T.z=d.q.knock[1]}
      T.speed=0;T.held='book';if(paused)face(T,me.x,me.z);else face(T,...d.q.sill);
      const knock=!paused&&(t>=C.knock&&t<C.knock+KNOCK?C.knock:C.again&&t>=C.again&&t<C.again+KNOCK?C.again:0),write=cue?.write||!paused&&C.write&&t>=C.write-0.3&&t<C.write+2.5;
      if(knock){T.clip='knock';T.at=t-knock;const key=c+(knock===C.again?'b':'a');if(!E.knocked.has(key)&&t-knock>0.45){E.knocked.add(key);if(t-knock<1)ctx.sfx('aritorDoorKnock',T.x,T.z)}}
      else if(write){T.clip='write';T.held=null}else T.clip=paused&&E.hold>0.4||cue?.who==='taker'?'talk':'stand';
      T.chat=cue?.who==='taker';
    }
    // the helper keeps a pace and a half behind, or waits beside the door
    const goal=walking?(()=>{const q=on(way,Math.max(0,run-1.5));return [q.x+Math.cos(q.yaw)*0.5,q.z-Math.sin(q.yaw)*0.5]})():d.q.wait,gx=goal[0]-H.x,gz=goal[1]-H.z,gd=Math.hypot(gx,gz);
    if(gd>30){H.x=goal[0];H.z=goal[1]}
    else if(gd>(H.speed?0.12:0.5)){const v=Math.min(1.7,0.5+gd),l=Math.min(gd,v*dt);H.x+=gx/gd*l;H.z+=gz/gd*l;H.speed=v;H.clip='walk';turnTo(H,yawTo(0,0,gx,gz),dt,6)}
    else{H.speed=0;H.chat=cue?.who==='helper';H.clip=H.chat?'talk':'stand';if(paused||H.chat)face(H,T.x,T.z);else face(H,...d.q.sill)}
    /* the doors */
    const now=C.open!==null&&t>=C.open&&t<C.shut?c:-1;
    if(now!==E.open){if(E.open>=0){ctx.P.answering?.delete(D[E.open].i)}if(now>=0)ctx.P.answering?.add(D[now].i);E.open=now}
    E.home.forEach((a,i)=>{
      const q=Q.calls[i],s=D[i].q,k=q.open===null?0:t<q.open+0.3?0:t<q.shut?Math.min(1,(t-q.open-0.3)/0.9):Math.max(0,1-(t-q.shut+0.6)/0.9);
      a.on=q.open!==null&&t>q.open&&t<q.shut+0.7;if(!a.on)return;
      a.x=s.back[0]+(s.sill[0]-s.back[0])*k;a.z=s.back[1]+(s.sill[1]-s.back[1])*k;a.lift=Math.max(0,D[i].h.floorY-ctx.ground(a.x,a.z));a.yaw=yawTo(...s.back,...s.knock);
      const mine=cue?.who==='door';a.speed=k>0&&k<1?1.2:0;a.clip=a.speed?'walk':mine?'talk':'stand';
    });
    /* what is said */
    for(;E.k<Q.cues.length&&Q.cues[E.k].at<=t;E.k++){const q=Q.cues[E.k];if(t-q.at>1.5)continue;ctx.say(q.who==='taker'?'Census taker':q.who==='helper'?'Helper':'Neighbor',q.line,q.who==='taker'?T:q.who==='helper'?H:E.home[q.call],{hold:q.for,far:13})}
    /* stopped by the player: first what helps them, then his troubles; after that he is anybody to talk with */
    if(E.told<=ASIDES.length&&ctx.target(T,2.3,0.4)){
      ctx.label('talk to the census taker');
      if(ctx.use()){
        const known=ctx.lead('census'),line=known||ASIDES[E.told];
        if(line){ctx.say(TAKER.name,line,T,{hold:3+line.length*0.05,mine:true});E.hold=Math.max(6,3+line.length*0.05);if(!known)E.told++;else E.told=Math.max(1,E.told);if(E.told===ASIDES.length)E.told++;ctx.act('talk')}
      }
    }
    return t>=Q.end;
  },
  end(ctx){for(const d of ctx.E.doors||[])ctx.P.answering?.delete(d.i)},
  snap:ctx=>({t:r2(ctx.E.t),h:r2(ctx.E.hold)}),
  apply(ctx,s){
    const E=ctx.E;if(!Number.isFinite(s?.t))return;
    if(Math.abs(s.t-E.t)>0.6){E.t=Math.max(0,Math.min(E.plan.end+60,s.t));E.k=E.plan.cues.findIndex(c=>c.at>E.t-0.2);if(E.k<0)E.k=E.plan.cues.length}
    if(s.h>0)E.hold=Math.min(12,s.h);
  },
};
