// How a mount goes (docs/aritor.md "Mounts"): it walks out the way the rider looks, runs with the sprint, turns no faster than its weight lets it, feels
// its way round posts and people, and leaps a fence. It may stand only where somebody on foot may (walk.js), with more room about it, so
// whoever gets down is never shut in; the way it came is always open again. Pure: tools/aritor_mounts_test.mjs rides it all over the city.
//   createMover(K (a row of kinds.js),{walk,barred(x,z,y),people(x,z,r,f)}) -> {b:{x,y,z,h,v,vy,air}, place(q), step(dt,{go,turn,run,leap},want) -> {bump,leapt,landed,moved,shut}}
//   h: the way it faces, as the player's yaw is (0: -z). go: 1 on, -1 back, 0 let it stop; want: the way to go. shut: it would not go in somewhere (barred)
import {clamp} from '../../lib/math.js';

export const G=15,BACK=1.7;
const EASE=1.22,FEEL=[0,0.16,-0.16,0.34,-0.34,0.56,-0.56,0.82,-0.82,1.12,-1.12];
const near=a=>Math.atan2(Math.sin(a),Math.cos(a));

export function createMover(K,{walk,barred=()=>false,people=()=>{}}){
  const b={x:0,y:0,z:0,h:0,v:0,vy:0,air:false},good=[0,0,0],R=K.r,ev={};let over=0,wait=0,hang=0;
  // may its middle go from (ax,az) to (x,z)? y: how high its feet are, in the air
  const may=(x,z,ax,az,r=R)=>{
    const foot=walk.ground(ax,az,b.y),at=walk.ground(x,z,foot);
    return walk.inside(x,z)&&walk.land(x,z,foot,EASE)&&Math.abs(at-foot)<=0.55&&!barred(x,z,at)&&!walk.blocked(x,z,b.air?Math.max(at,b.y):at,r);
  };
  const crowded=(x,z,r)=>{let hit=false;people(x,z,r+0.3,()=>{hit=true});return hit};
  // is the way ahead open, looking h, for `far` meters? 2: yes, 1: only people in it, 0: no
  const open=(h,far)=>{
    const s=Math.sin(h),c=-Math.cos(h);let px=b.x,pz=b.z,some=false;const foot=b.y;
    for(let d=0.45;d<=far+0.01;d+=0.45){const x=b.x+s*d,z=b.z+c*d,a=walk.ground(px,pz,foot),y=walk.ground(x,z,a);
      if(!walk.inside(x,z)||!walk.land(x,z,a,EASE)||Math.abs(y-a)>0.62||barred(x,z,y))return 0;
      if(walk.blocked(x,z,b.air?Math.max(y,b.y):y,d<K.nose?0.3:R*0.9))return 0;
      if(!some&&crowded(x,z,0.35))some=true;px=x;pz=z}
    return some?1:2;
  };
  const place=q=>{Object.assign(b,{x:q.x,z:q.z,y:q.y??walk.ground(q.x,q.z),h:q.h??b.h,v:0,vy:0,air:false});good[0]=b.x;good[1]=b.y;good[2]=b.z;over=0};
  // out of whatever has come to stand where it is (a cart, a gate): a little at a time, or back to where it last stood well
  const free=()=>{
    const y=walk.ground(b.x,b.z,b.y);if(!walk.blocked(b.x,b.z,y,R*0.8))return true;
    for(let r=0.3;r<2.6;r+=0.3)for(let i=0;i<12;i++){const a=b.h+i*Math.PI/6,x=b.x+Math.sin(a)*r,z=b.z-Math.cos(a)*r,g=walk.ground(x,z,y);
      if(Math.abs(g-y)<0.8&&walk.inside(x,z)&&walk.land(x,z,y)&&!barred(x,z,g)&&!walk.blocked(x,z,g,R)){b.x=x;b.z=z;b.y=g;return true}}
    b.x=good[0];b.y=good[1];b.z=good[2];return false;
  };
  function slice(dt,I,want){
    const top=I.run?K.run:K.go,quick=clamp(b.v/K.run,0,1),rate=K.turn[0]+(K.turn[1]-K.turn[0])*quick;let h=want,lim=1e9;
    if(I.go>0){
      // round what stands in the way, if there is a way round
      const far=Math.max(K.nose+0.2,Math.min(5.2,K.nose+b.v*0.17));let best=null,folk=null;
      if((wait-=dt)<=0||over){let found=null;for(const a of FEEL){const q=open(want+a,far);if(q===2){best=a;break}if(q===1&&folk===null)folk=a}
        if(best===null&&folk===null)for(const a of FEEL){const q=open(want+a,K.nose);if(q===2){best=a;break}if(q===1&&folk===null)folk=a}
        found=best??folk;over=found===null?9:found||0;lim=best===null&&folk!==null?3.2:1e9;b.lim=lim;wait=0.03}
      if(over===9){lim=0;h=b.h}else{h=want+over;lim=Math.min(b.lim??1e9,over?Math.max(2.4,top*Math.cos(over)**2):1e9)}
    }else over=0;
    const off=near(h-b.h),most=rate*(I.go>0?1.5:1)*dt;
    if(I.go>0||I.turn){b.h+=clamp(off,-most,most)}
    // the less it faces its way, the slower it goes till it does
    const face=I.go>0?clamp(Math.cos(off)*1.25,0.12,1):1,aim=I.go>0?Math.min(top*I.go*face,lim):I.go<0?(b.v>0.6?0:-BACK):0;
    if(!b.air)b.v=aim>b.v?Math.min(aim,b.v+K.accel*dt*(b.v<0?2:1)):Math.max(aim,b.v-(I.go<0?17:lim===0?26:I.go>0?12:5.5)*dt);
    if(Math.abs(b.v)<0.02&&!aim)b.v=0;
    // wading is slow going, and so is a hill
    const g0=walk.ground(b.x,b.z,b.y),slow=(g0<0?1-0.45*clamp(-g0/0.9,0,1):1);
    if(I.leap&&!b.air&&K.leap){b.air=true;b.vy=K.leap;ev.leapt=true}
    const v=b.v*slow,s=Math.sin(b.h),c=-Math.cos(b.h),len=v*dt;let moved=0;
    if(len){
      const ax=b.x,az=b.z;let done=false;
      for(const a of [0,0.5,-0.5,1.0,-1.0]){const l=len*Math.cos(a),x=ax+Math.sin(b.h+a)*l,z=az-Math.cos(b.h+a)*l;if(may(x,z,ax,az)){b.x=x;b.z=z;moved=Math.abs(l);done=true;break}}
      if(!done){ev.bump=Math.max(ev.bump||0,Math.abs(b.v)/K.run);if(barred(ax+s*(R+0.8),az+c*(R+0.8),b.y))ev.shut=true;b.v*=b.air?0.6:0.2;if(!b.air)free()}
    }else if(I.go>0&&lim===0&&barred(b.x+s*(K.nose+0.3),b.z+c*(K.nose+0.3),b.y))ev.shut=true;
    const g=walk.ground(b.x,b.z,b.y);
    if(b.air){b.vy-=G*dt;const y=Math.max(g,b.y+b.vy*dt);
      // coming down on top of a wall, it scrambles on over
      if(b.vy<0&&walk.blocked(b.x,b.z,y,R*0.8)&&!walk.blocked(b.x,b.z,b.y,R*0.8)){hang+=dt;b.vy=0;b.v=Math.max(b.v,3);
        if(hang>0.7){b.x=good[0];b.y=good[1];b.z=good[2];b.v=hang=b.vy=0;b.air=false;ev.landed=true}}
      else{b.y=y;if(y<=g){b.air=false;b.vy=hang=0;ev.landed=true;free()}}}
    else{b.y=g;if(!walk.blocked(b.x,b.z,g,R*0.9)){good[0]=b.x;good[1]=g;good[2]=b.z}else if(walk.blocked(b.x,b.z,g,R*0.7))free()}
    ev.moved+=moved;
  }
  return {b,place,free,open,
    get high(){return b.y-walk.ground(b.x,b.z,b.y)},
    step(dt,I,want=b.h){
      ev.bump=0;ev.leapt=ev.landed=ev.shut=false;ev.moved=0;
      // small enough that even the fastest cannot step through a thin wall
      const n=Math.max(1,Math.ceil(dt/0.05),Math.ceil(Math.abs(b.v)*dt/0.3));let J=I;
      for(let i=0;i<n;i++){slice(dt/n,J,want);if(i===0&&I.leap)J={...I,leap:false}}
      return ev;
    }};
}
// where one who gets down stands: beside it, on the side they get down on first
export function besideOf(K,b,walk){
  for(const [f,r] of [[0,-0.95],[0,0.95],[-0.5,-1],[-0.5,1],[0.5,-1],[0.5,1],[0,-1.35],[0,1.35],[-1.6,0],[-1.7,-0.7],[-1.7,0.7],[1.9,0],[2.3,-0.6],[2.3,0.6],[-2.6,0]]){
    const s=Math.sin(b.h),c=Math.cos(b.h),k=Math.max(1,K.r/0.44),x=b.x+s*f+c*r*k,z=b.z-c*f+s*r*k,y=walk.ground(x,z,b.y);
    if(Math.abs(y-b.y)<0.6&&walk.allowed(x,z,x,z,y)&&walk.allowed(b.x+(x-b.x)/2,b.z+(z-b.z)/2,b.x,b.z,b.y)&&walk.allowed(x,z,b.x+(x-b.x)/2,b.z+(z-b.z)/2,b.y)&&!walk.blocked(x,z,y))return {x,z,y}}
  // (it stands only where somebody on foot may, so its own place always will do)
  return {x:b.x,z:b.z,y:walk.ground(b.x,b.z,b.y)};
}
// a clear run-up for one that is called: the longest open way to (x,z), out of sight first; {x,z,h (toward the caller),far} or null
export function comingFrom(K,{walk,barred},x,z,y,yaw,most=26){
  let best=null,score=0;
  for(let i=0;i<28;i++){const a=yaw+Math.PI+i/28*Math.PI*2,s=Math.sin(a),c=-Math.cos(a);let far=0,px=x,pz=z,foot=y;
    for(let d=0.5;d<=most;d+=0.5){const u=x+s*d,w=z+c*d,g=walk.ground(u,w,foot);if(!walk.inside(u,w)||!walk.land(u,w,foot)||Math.abs(g-foot)>0.55||barred(u,w,g)||d>1.2&&walk.blocked(u,w,g,K.r+0.12))break;far=d;px=u;pz=w;foot=g}
    const behind=-Math.cos(a-yaw),v=far*(1+0.35*behind);if(far>=2.4&&v>score){score=v;best={x:px,z:pz,y:foot,h:a+Math.PI,far}}}
  return best;
}
