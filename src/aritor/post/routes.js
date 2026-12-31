// The Dragon Post's flights (docs/aritor.md "Dragon Post"): the offices with their perches and ledges in the world, and where every post
// dragon is at a moment. Pure, and a function of the city's clock alone (days), like ferryAt (ferry.js), so a party sees the same dragon in
// the same place with no messages. A day's flights are worked out from that day's number; every dragon starts and ends it on its own perch.
//   layoutPosts(P) -> offices (also P.post), after layoutCivic: one for each civic building whose descriptor has `aerie`
//     offices[i]: {id,name,x,z,y,n,perches:[{x,y,z,yaw}],ledges:[...],by (each perch's ledge)}; offices.dragons: [{k,office,perch,name,tint,scale}]
//     offices.prepare()   an iterator: the heights to fly over, worked out in pieces (mailAt does it all at once if nobody has)
//     offices.plan(day)   an iterator: that day's flights (likewise)
//   mailAt(offices,k,t,out,near) -> out: {x,y,z,yaw,rise,bank,clip,f,state:'perch'|'hop'|'ledge'|'fly',office,perch,ledge,cry,wing,far}
//     near {x,z,r}: a dragon farther off than r gets x, z and far:true and no more (its height is not worked out)
import {toWorld,LOT,TREE} from '../plan.js';
import {WORLD,DAY_MINUTES} from '../config.js';
import {eclipseOn} from '../hours.js';
import {mulberry32,hash2} from '../../lib/rng.js';
import {clamp,lerp,smoothstep,TAU} from '../../lib/math.js';

const DAY=DAY_MINUTES*60;                 // seconds of ours in a day of the city
export const FLY={speed:13,off:2.8,on:5.2,hop:2.6,wait:1.4,from:0.29,till:0.78,sleep:[0.82,0.28]};
const CELL=8,SPAN=WORLD.size/CELL,STEP=3,LIP=9,TURN=22,CLIMB=0.45,OVER=7,END=22,JOIN=46;
const RATE={fly:0.62/16,glide:0.12,perch:0.09,preen:0.09,call:0.087,sleep:0.12},FRAMES={fly:16,glide:36,perch:80,preen:72,call:36,sleep:64};
const SLOT=9;                             // seconds a perched dragon keeps to one thing

// how high over its own ground each great thing stands (measured off the models; aritor_post_test.mjs flies every route over air.js's)
const TALL={palace:98,sercie:104,library:74,college:60,quad:50,hillmark:44,barbitseum:46,belltower:33,wall:31,quay:30,bridge:29,gate:28,
  market:27,walltower:26,square:24,tega:22,school:22,well:20,fountain:20,oboras:19,mosaic:19,townmark:13};

/* ---------- what is in the way ---------- */
function* raise(P){
  const H=new Float32Array(SPAN*SPAN).fill(-1000);
  const box=(x,z,rx,rz,top)=>{const i0=Math.max(0,(x-rx-WORLD.x0)/CELL|0),i1=Math.min(SPAN-1,(x+rx-WORLD.x0)/CELL|0),j0=Math.max(0,(z-rz-WORLD.z0)/CELL|0),j1=Math.min(SPAN-1,(z+rz-WORLD.z0)/CELL|0);
    for(let j=j0;j<=j1;j++)for(let i=i0;i<=i1;i++){const k=j*SPAN+i;if(top>H[k])H[k]=top}};
  const L=P.lots||[];for(let i=0;i<L.length;i+=LOT){const r=Math.hypot(L[i+3],L[i+4])/2+1;box(L[i],L[i+1],r,r,L[i+2]+L[i+6]*3.2+5);if(i%(LOT*1500)===0)yield}
  const T=P.trees||[];for(let i=0;i<T.length;i+=TREE){box(T[i],T[i+2],3,3,T[i+1]+10*T[i+3]);if(i%(TREE*3000)===0)yield}
  for(const p of P.places){if(p.id==='civic'||p.id==='door'||p.id==='dial'||p.id==='setil')continue;const r=Math.max(p.w||0,p.d||0,(p.r||0)*2)/2;if(r)box(p.x,p.z,r,r,(p.y||0)+(TALL[p.id]??12));yield}
  // (the post's own buildings are not in it: heights() keeps clear of their towers itself, and lets a dragon that lives there leave)
  const post=new Set((P.civic||[]).filter(b=>b.def.aerie).flatMap(b=>b.solids||[]));
  let n=0;for(const s of P.solids||[]){if(post.has(s))continue;if(Number.isFinite(s.top)){const r=s.r??Math.hypot(s.w,s.d)/2;box(s.x,s.z,r,r,s.top+1)}if(++n%2000===0)yield}
  for(const b of P.civic||[]){if(b.def.aerie)continue;const top=b.F+Math.max(4,...(b.def.blocks||[]).map(q=>q.h))+12,c=Math.abs(Math.cos(b.yaw)),s=Math.abs(Math.sin(b.yaw)),w=b.w/2,d=b.d/2;box(b.x,b.z,w*c+d*s,w*s+d*c,top)}
  return H;
}

export function layoutPosts(P){
  const offices=[];
  for(const b of P.civic||[]){
    const A=b.def.aerie;if(!A)continue;
    const world=q=>{const [x,z]=toWorld(b.p,q.x,q.z);return {x,y:b.F+q.y,z,yaw:b.yaw+(q.yaw||0)}};
    const perches=A.perches.map(world),ledges=A.ledges.map(world),mean=k=>perches.reduce((a,q)=>a+q[k],0)/perches.length;
    // the ledge a dragon on each perch goes by: the nearest, and one on its own level before one above or below
    const by=perches.map((q,n)=>{if(A.perches[n].by!==undefined)return A.perches[n].by;let best=0,c=1e9;ledges.forEach((e,i)=>{const v=Math.hypot(e.x-q.x,e.z-q.z)+3*Math.abs(e.y-q.y);if(v<c){c=v;best=i}});return best});
    offices.push({id:b.id,name:b.p.name||b.def.name,x:b.x,z:b.z,y:b.F,perches,ledges,by,mid:{x:mean('x'),z:mean('z')},tip:Math.max(...perches.map(q=>q.y))+7,n:Math.min(A.dragons,perches.length),names:A.names||[]});
  }
  offices.dragons=[];
  for(const [o,O] of offices.entries())for(let i=0;i<O.n;i++){const k=offices.dragons.length;offices.dragons.push({k,office:o,perch:i,name:O.names[i]||'',tint:hash2(k,3,77)*0.999,scale:0.95+0.12*hash2(k,5,77)})}
  let G=null,making=null;
  offices.prepare=function*(){if(!G){making??=raise(P);const got=yield*making;G??=got}};
  const cell=(x,z)=>{if(!G)for(const _ of offices.prepare());const i=(x-WORLD.x0)/CELL|0,j=(z-WORLD.z0)/CELL|0;return i<0||j<0||i>=SPAN||j>=SPAN?-1000:G[j*SPAN+i]};
  const obstacle=(x,z)=>Math.max(cell(x,z),P.heightAt(x,z),0);
  const flights=new Map(),days=new Map();
  Object.assign(offices,{obstacle,
    flight:(a,i,b,j)=>{const key=((a*16+i)*64+b)*16+j;let F=flights.get(key);if(!F)flights.set(key,F=flightOf(offices[a],i,offices[b],j));return F},
    plan:function*(day){let D=days.get(day);if(!D){D=yield*planDay(offices,day);if(days.size>3)days.delete(days.keys().next().value);days.set(day,D)}return D},
    planned:day=>days.get(day)});
  P.post=offices;
  return offices;
}

/* ---------- one flight from a ledge to a ledge: its line over the ground, and (once somebody is near) its height ---------- */
function flightOf(from,i,to,j){
  const A=from.ledges[i],B=to.ledges[j];
  // straight out over the lip, round in a wide turn, straight across the city, and round again to come in facing the other ledge: the shortest of the four
  // ways there are to do that (left or right at either end)
  const dir=(Q,s)=>Math.atan2(-Math.cos(Q.yaw)*s,-Math.sin(Q.yaw)*s),a0=dir(A,1),a1=dir(B,-1),out=(Q)=>[Q.x-Math.sin(Q.yaw)*LIP,Q.z-Math.cos(Q.yaw)*LIP],P0=out(A),P1=out(B),full=v=>(v%TAU+TAU)%TAU;
  let best=null;for(const l of [1,-1])for(const m of [1,-1]){
    const cx=P0[0]-Math.sin(a0)*l*TURN,cz=P0[1]+Math.cos(a0)*l*TURN,ex=P1[0]-Math.sin(a1)*m*TURN,ez=P1[1]+Math.cos(a1)*m*TURN,D=Math.hypot(ex-cx,ez-cz);if(l!==m&&D<2*TURN+1)continue;
    const f=Math.atan2(ez-cz,ex-cx)+(l===m?0:Math.asin(2*TURN*l/D)),u=full(l*(f-a0)),v=full(m*(a1-f)),w=l===m?D:Math.sqrt(D*D-4*TURN*TURN),sum=(u+v)*TURN+w;if(!best||sum<best.sum)best={sum,l,m,cx,cz,ex,ez,f,u:u*TURN,v:v*TURN,w}}
  const {l,m,cx,cz,ex,ez,f,u,v,w}=best,len=best.sum+2*LIP,M=Math.max(64,Math.ceil(len/STEP)),xs=new Float32Array(M+1),zs=new Float32Array(M+1),ss=new Float32Array(M+1);
  for(let i=0;i<=M;i++){let s=ss[i]=len*i/M,x,z;
    if(s<=LIP){x=A.x+Math.cos(a0)*s;z=A.z+Math.sin(a0)*s}
    else if((s-=LIP)<=u){const h=a0+l*s/TURN;x=cx+Math.sin(h)*l*TURN;z=cz-Math.cos(h)*l*TURN}
    else if((s-=u)<=w){x=cx+Math.sin(f)*l*TURN+Math.cos(f)*s;z=cz-Math.cos(f)*l*TURN+Math.sin(f)*s}
    else if((s-=w)<=v){const h=f+m*s/TURN;x=ex+Math.sin(h)*m*TURN;z=ez-Math.cos(h)*m*TURN}
    else{s=LIP-(s-v);x=B.x-Math.cos(a1)*s;z=B.z-Math.sin(a1)*s}
    xs[i]=x;zs[i]=z}
  const go=len/FLY.speed+(FLY.off+FLY.on)/2;
  return {A,B,from,to,xs,zs,ss,len,go,ys:null};
}
// how far along it is t seconds after leaving, and how fast: quickly off the ledge, and slowing for longer before the other
const _go={s:0,v:0},part=x=>x*x*x-x*x*x*x/2;
function stride(F,t){
  const {speed:V,off,on}=FLY,left=F.go-t;
  if(t<off){const x=clamp(t/off,0,1);_go.s=V*off*part(x);_go.v=V*x*x*(3-2*x)}
  else if(left<on){const x=clamp(left/on,0,1);_go.s=F.len-V*on*part(x);_go.v=V*x*x*(3-2*x)}
  else{_go.s=V*(t-off/2);_go.v=V}
  return _go;
}
// the point s meters along it: index and share
const find=(F,s)=>{let a=0,b=F.ss.length-1;while(b-a>1){const m=a+b>>1;if(F.ss[m]<=s)a=m;else b=m}return [a,clamp((s-F.ss[a])/(F.ss[a+1]-F.ss[a]||1),0,1)]};
const along=(F,arr,s)=>{const [i,k]=find(F,s);return lerp(arr[i],arr[i+1],k)};
// its heights. Off the ledge it drops a hand's breadth as the wings take hold, and climbs away no steeper than a bird with a letter does; level a few
// meters over the higher of the two ledges, or over whatever stands in the way; a long glide down, a little under the ledge, and up onto it
const ease=(x,k)=>x>0?x*x/(x+k):0,sag=(x,w)=>Math.sin(Math.PI*clamp((x-0.9)/w,0,1));
const leave=a=>0.30*ease(a-4,6)-0.40*sag(a,7),arrive=b=>0.24*ease(b-6,8)-0.60*sag(b,10);
export function heights(O,F){
  if(F.ys)return F.ys;
  const M=F.xs.length-1,{A,B,ss,len}=F,need=new Float32Array(M+1);
  for(let i=0;i<=M;i++){const s=ss[i],x=F.xs[i],z=F.zs[i];need[i]=-1000;if(s<END||s>len-END)continue;
    let top=O.obstacle(x,z);for(const [u,v] of [[3,0],[-3,0],[0,3],[0,-3]])top=Math.max(top,O.obstacle(x+u,z+v));need[i]=top+OVER;
    for(const q of O)if(Math.hypot(q.mid.x-x,q.mid.z-z)<(q===F.from||q===F.to?9:16))need[i]=Math.max(need[i],q.tip+3)}
  for(let i=1;i<=M;i++)need[i]=Math.max(need[i],need[i-1]-CLIMB*(ss[i]-ss[i-1]));
  for(let i=M-1;i>=0;i--)need[i]=Math.max(need[i],need[i+1]-CLIMB*(ss[i+1]-ss[i]));
  const level=Math.max(A.y,B.y)+8;let ys=new Float32Array(M+1);
  for(let i=0;i<=M;i++)ys[i]=Math.max(need[i],Math.min(level,A.y+0.30*ss[i],B.y+0.24*(len-ss[i])));
  const R=Math.max(2,Math.round(16/(len/M)));
  for(let pass=0;pass<2;pass++){const sum=new Float64Array(M+2);for(let i=0;i<=M;i++)sum[i+1]=sum[i]+ys[i];const out=new Float32Array(M+1);
    for(let i=0;i<=M;i++){const r=Math.min(R,i,M-i);out[i]=(sum[i+r+1]-sum[i-r])/(2*r+1)}ys=out}
  for(let i=0;i<=M;i++){const a=ss[i],b=len-ss[i];if(a<JOIN)ys[i]=lerp(A.y+leave(a),ys[i],smoothstep(14,JOIN,a));if(b<JOIN)ys[i]=lerp(B.y+arrive(b),ys[i],smoothstep(14,JOIN,b))}
  return F.ys=ys;
}
// between two of its points the ends are finer than the points are: the first and last few meters are asked of the profile itself
function heightAt(O,F,s){const ys=heights(O,F),b=F.len-s;return s<14?F.A.y+leave(s):b<14?F.B.y+arrive(b):along(F,ys,s)}

/* ---------- a day's flights ---------- */
// per dragon, its segments in order, in seconds of the day: {t0,t1,k:'hop'|'ledge'|'fly'|'rest', ...}; between them it sits on its own perch
function* planDay(O,day){
  const rand=mulberry32((day*2654435761+0x6d61696c)>>>0),ra=(a,b)=>a+(b-a)*rand(),dark=eclipseOn(day),none=dark?[(dark.from-day)*DAY-30,(dark.to-day)*DAY+30]:null;
  const held=new Map(),free=(key,a,b)=>!(held.get(key)||[]).some(([c,d])=>a<d&&b>c),take=(key,a,b)=>(held.get(key)||held.set(key,[]).get(key)).push([a,b]);
  const D=O.dragons.map(()=>[]),end=FLY.till*DAY,{hop,wait}=FLY;
  const at=O.dragons.map(()=>FLY.from*DAY+ra(0,170));
  // round and round, one flight each, so that no office's dragons have all the good times
  for(let round=0;round<6&&O.length>1;round++)for(const g of O.dragons){
    const home=O[g.office];
    for(let tries=0;tries<12;tries++){
      yield;
      let t=at[g.k];
      // somewhere else, the nearer the likelier
      const w=O.map((q,i)=>i===g.office?0:1/(0.25+Math.hypot(q.x-home.x,q.z-home.z)/1000));let r=rand()*w.reduce((a,b)=>a+b,0),to=0;while(to<O.length-1&&(r-=w[to])>0)to++;
      if(to===g.office)to=(to+1)%O.length;const dest=O[to];
      const la=home.by[g.perch],rest=ra(25,75),spare=dest.perches.length-dest.n,from=rand()*spare|0;
      // a spare perch there whose ledge, and the one at home, are free when wanted
      let perch=-1,lb,out,back,uses,T1,T2,T3,T4,T5,T6,T7,T8,T9,T10,T11,late=false,dim=false;
      for(let n=0;n<spare&&perch<0;n++){
        const p=dest.n+(from+n)%spare;lb=dest.by[p];out=O.flight(g.office,la,to,lb);back=O.flight(to,lb,g.office,la);
        T1=t+hop;T2=T1+wait;T3=T2+out.go;T4=T3+wait;T5=T4+hop;T6=T5+rest;T7=T6+hop;T8=T7+wait;T9=T8+back.go;T10=T9+wait;T11=T10+hop;
        if(T11>end){late=true;continue}
        if(none&&t<none[1]&&T11>none[0]){dim=true;break}
        // one to a ledge at a time, and one to a perch
        uses=[['l'+g.office+'.'+la,t,T2+2],['l'+to+'.'+lb,T3-2,T5],['l'+to+'.'+lb,T6,T8+2],['l'+g.office+'.'+la,T9-2,T11],['p'+to+'.'+p,T4-4,T7+4]];
        if(uses.every(([key,a,b])=>free(key,a,b)))perch=p;
      }
      if(dim){at[g.k]=none[1]+ra(5,90);continue}
      if(perch<0){if(!late)at[g.k]+=ra(8,30);continue}
      for(const u of uses)take(...u);
      const P0={office:g.office,perch:g.perch,ledge:la},P1={office:to,perch,ledge:lb},L=D[g.k];
      L.push({t0:t,t1:T1,k:'hop',...P0,up:false},{t0:T1,t1:T2,k:'ledge',...P0,land:false},{t0:T2,t1:T3,k:'fly',F:out,from:g.office,to},
        {t0:T3,t1:T4,k:'ledge',...P1,land:true},{t0:T4,t1:T5,k:'hop',...P1,up:true},{t0:T5,t1:T6,k:'rest',...P1},
        {t0:T6,t1:T7,k:'hop',...P1,up:false},{t0:T7,t1:T8,k:'ledge',...P1,land:false},{t0:T8,t1:T9,k:'fly',F:back,from:to,to:g.office},
        {t0:T9,t1:T10,k:'ledge',...P0,land:true},{t0:T10,t1:T11,k:'hop',...P0,up:true});
      at[g.k]=T11+ra(50,170);break;
    }
  }
  return D;
}

/* ---------- where dragon k is ---------- */
const wrap=a=>Math.atan2(Math.sin(a),Math.cos(a));
const set=(out,x,y,z,yaw,clip,sec)=>{out.x=x;out.y=y;out.z=z;out.yaw=yaw;out.clip=clip;out.f=(sec/RATE[clip])%FRAMES[clip];return out};
const clear=(out,far,dx,dz)=>far&&Math.hypot(dx-far.x,dz-far.z)>far.r;
// from a perch (w 0) to its ledge (w 1), round the middle of the aerie and not through it, in a low arc
const _h={x:0,y:0,z:0};
export function round(c,q,e,w){
  const a0=Math.atan2(q.x-c.x,q.z-c.z),da=wrap(Math.atan2(e.x-c.x,e.z-c.z)-a0),r0=Math.hypot(q.x-c.x,q.z-c.z),r1=Math.hypot(e.x-c.x,e.z-c.z),arc=Math.sin(Math.PI*w),r=lerp(r0,r1,w)+0.8*arc*Math.min(1,Math.abs(da)),a=a0+da*w;
  _h.x=c.x+Math.sin(a)*r;_h.z=c.z+Math.cos(a)*r;_h.y=lerp(q.y,e.y,w)+0.6*arc;return _h;
}
// what one does on a perch: preens, calls, naps, looks about; asleep through the night
function perched(out,O,k,t,day,u,office,perch){
  const Q=O[office].perches[perch],sec=day*DAY+u,n=Math.floor((sec+k*4.3)/SLOT),into=sec+k*4.3-n*SLOT,h=hash2(n%100000,k,311),frac=u/DAY;
  const dark=eclipseOn(day),night=frac>FLY.sleep[0]||frac<FLY.sleep[1];
  let clip=night?'sleep':h<0.5?'perch':h<0.78?'preen':h<0.87?'call':h<0.93?'sleep':'perch';
  if(dark&&day+frac>dark.from&&day+frac<dark.to)clip='perch';
  if(clip==='call'&&into>3.1)clip='perch';
  out.state='perch';out.office=office;out.perch=perch;out.rise=0;out.bank=0;if(clip==='call')out.cry=day*1000+n%1000+1;
  return set(out,Q.x,Q.y,Q.z,Q.yaw,clip,clip==='call'?into:sec);
}
export function mailAt(O,k,t,out={},near=null){
  const g=O.dragons[k],day=Math.floor(t),u=(t-day)*DAY;
  let D=O.planned(day);if(!D){const it=O.plan(day);let r;do r=it.next();while(!r.done);D=r.value}
  const L=D[k];let s=null;for(const q of L)if(u>=q.t0&&u<q.t1){s=q;break}
  out.k=k;out.cry=0;out.wing=0;out.far=false;out.ledge=-1;out.perch=-1;
  if(!s||s.k==='rest'){const office=s?s.office:g.office,perch=s?s.perch:g.perch,Q=O[office].perches[perch];
    perched(out,O,k,t,day,u,office,perch);out.far=clear(out,near,Q.x,Q.z);return out}
  const id=day*1000+L.indexOf(s)+1,v=clamp((u-s.t0)/(s.t1-s.t0),0,1);
  if(s.k!=='fly'){
    const home=O[s.office],Q=home.perches[s.perch],E=home.ledges[s.ledge],face=s.land?E.yaw+Math.PI:E.yaw;out.office=s.office;out.ledge=s.ledge;out.rise=0;out.bank=0;
    out.far=clear(out,near,E.x,E.z);
    if(s.k==='ledge'){out.state='ledge';return set(out,E.x,E.y,E.z,face,'perch',u)}
    // between perch and ledge: a flutter in a low arc. up: from the ledge it has landed on to its perch
    out.state='hop';out.perch=s.perch;const w=smoothstep(0,1,v),ya=s.up?E.yaw+Math.PI:Q.yaw,yb=s.up?Q.yaw:E.yaw,h=round(home.mid,Q,E,s.up?1-w:w);
    return set(out,h.x,h.y,h.z,ya+wrap(yb-ya)*w,v<0.04||v>0.96?'perch':'fly',u);
  }
  const F=s.F,since=u-s.t0,left=s.t1-u,{s:gone,v:pace}=stride(F,since),d=clamp(gone,0,F.len);
  const x=along(F,F.xs,d),z=along(F,F.zs,d);
  out.state='fly';out.office=d<F.len/2?s.from:s.to;out.along=d;out.of=F;
  if(clear(out,near,x,z)){out.far=true;out.x=x;out.z=z;return out}
  const y=heightAt(O,F,d);
  // which way it heads, how steeply it goes, and how it leans into the turn: from a little before and after
  const head=q=>{const a=Math.max(0,q-3),b=Math.min(F.len,q+3);return Math.atan2(-(along(F,F.xs,b)-along(F,F.xs,a)),-(along(F,F.zs,b)-along(F,F.zs,a)))};
  const line=head(d),yaw=d<4?line+wrap(F.A.yaw-line)*smoothstep(4,0,d):F.len-d<4?line+wrap(F.B.yaw+Math.PI-line)*smoothstep(4,0,F.len-d):line;
  // it noses along its path, up as it springs, and rears back with its wings spread to stop
  const a=Math.max(0,d-3),b=Math.min(F.len,d+3),slope=(heightAt(O,F,b)-heightAt(O,F,a))/(b-a||1),e=F.len-d;
  out.slope=slope;out.rise=clamp(-slope*0.95,-0.5,0.5)*smoothstep(0,5,Math.min(d,e))-0.30*smoothstep(0,1.2,d)*smoothstep(9,2,d)-0.50*smoothstep(0,1.6,e)*smoothstep(11,2.5,e);
  out.bank=clamp(wrap(head(Math.min(F.len,d+14))-head(Math.max(0,d-14)))/28*pace*pace/9.8,-0.55,0.55)*smoothstep(0,30,Math.min(d,F.len-d));
  // beating to climb, to get going and to stop; sailing down; on the level a few beats and a glide, by turns
  const beat=since<4||left<3.2||slope>0.05||slope>-0.05&&((u+k*2.7)%8)<4.6;
  out.wing=(since<2.5?id*2:left<2.5?id*2+1:0);
  // (the beat is counted from the ledge, so that it leaves with its wings up and the first stroke is the one that lifts it; down, it folds them)
  return set(out,x,y,z,yaw,left<0.6?'perch':beat?'fly':'glide',since+0.12);
}
