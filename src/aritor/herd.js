// The hoofed beasts on Aritor's streets and the people who go with them: carters' and nobles' bruskav with somebody on the box or a drover at the
// head, the carriage service's teams, the City Guard's mounted patrols of two on their set routes, private riders, and saddle horses at the
// hitching rails. life.js makes the batches and calls update once a frame; street-life.js lays out routes and rails.
//   herdJobs(batch)                      the jobs that sculpt and bake every body and cart, a slice at a time
//   (team({x,z,yaw,v,cx,cz,cyaw}): a noble's carriage somebody else moves, an event's; it only has to be told where beast and body are)
//   createHerd(ctx) -> {update(dt,eye,{halt,dark,share,leapt,first,gate}),near(x,z,f),list,beasts,mounts,tied,guests,reset(),dispose()}
//   guests: saddle horses somebody else moves (mounts/), drawn as fauna/'s guests are: {on,x,y,z,yaw,gait:{clip,f},scale,rise,tint,own: the one ridden here, drawn even with the camera backed into a shop}
// A hoof stands still because a stride is spent only by ground covered (go()).
// Hunted (street/hunt.js): a beast, mount or tied horse may be dead (lies there), taken, or hurrying (spur, toss). gone(key) is set by it: killed
// today, so a tied horse or a rider ('tied:…', 'rider:…') is not there again. A dead one's slot is used anew once nobody is looking.
import {lifePartsJob} from '../assets/aritor-life.js';
import {STRIDES,saddleAt,SEAT} from '../assets/aritor-beasts.js';
import * as PROPS from '../assets/aritor-props.js';
import {TAU,clamp,lerp} from '../lib/math.js';
import {hash2} from '../lib/rng.js';

const REST=0.35;   // seconds a frame of standing still
const gaits={walk:['walk',32,k=>k/32,1,'walk'],trot:['trot',24,k=>k/24,1,'trot'],canter:['canter',24,k=>k/24,1,'canter']};
const rest=(name,state,n=64)=>[name,n,k=>k*REST,0,state,10];   // (the last ten frames lean into the first)
export const HERD_CLIPS={bruskav:[...Object.values(gaits),['led',32,k=>k/32,1,'led'],rest('stand','harnessed'),rest('idle','idle'),['dead',2,()=>0,0,'dead']],
  horse:[...Object.values(gaits),rest('stand','idle'),rest('graze','graze',48),rest('tied','tied'),['toss',16,k=>k*1.34/16,0,'toss'],['dead',2,()=>0,0,'dead']]};
export const HERD_FRAMES=Object.fromEntries(Object.entries(HERD_CLIPS).map(([k,L])=>[k,Object.fromEntries(L.map(c=>[c[0],c[1]]))]));
// which gait for a speed, with a little give either way
export const gaitFor=(kind,v,was)=>{const [a,b]=kind==='horse'?[2.2,4.4]:[1.8,4.6];return v<a+(was==='walk'?0.25:-0.25)?'walk':v<b+(was==='canter'?-0.4:0.4)?'trot':'canter'};

// how many of each are drawn near and far, and what casts their shadow
export const NEAR_CAP={bruskav:3,horse:5},FAR_CAP={bruskav:24,horse:18},NEAR_BEAST=26;
// jobs for life.js: each returns an iterator that is walked a slice at a time
export function herdJobs(batch){
  const jobs=[];
  for(const kind of ['bruskav','horse']){let near=null,far=null;const o={seed:1};
    jobs.push(function*(){far=yield*lifePartsJob(kind,{...o,lod:1})},()=>batch(kind+'1',FAR_CAP[kind],[far],HERD_CLIPS[kind],false,true),
      function*(){near=yield*lifePartsJob(kind,{...o,lod:0})},()=>batch(kind+'0',NEAR_CAP[kind],[near],HERD_CLIPS[kind],[far],true))}
  // a cart and a coach on wheels that turn: the axles are parts of their own
  const roll=(body,axles)=>{const parts=[{name:'all',geometry:body,pivot:[0,0,0],parent:null},...axles.map((a,i)=>({name:'axle'+i,geometry:moved(a.geo,a.y,a.z),pivot:[0,a.y,a.z],parent:null}))];return Object.assign(parts,{kind:'rolling',info:{},pose:t=>Object.fromEntries(axles.map((a,i)=>['axle'+i,{r:[-t*TAU*a.turns,0,0]}]))})};
  const moved=(g,y,z)=>{const p=g.attributes.position;for(let i=0;i<p.count;i++)p.setXYZ(i,p.getX(i),p.getY(i)-y,p.getZ(i)-z);return g};
  const [cy,cz]=PROPS.CART_AXLE,W=PROPS.CARRIAGE_WHEELS,turning=(n)=>[['roll',n,k=>k/n,1,'roll']];
  const cart=lod=>roll(PROPS.cart({seed:2,lod,wheels:false,box:true}),[{geo:PROPS.cartWheels({lod}),y:cy,z:cz,turns:1}]);
  const coach=lod=>roll(PROPS.carriage({seed:2,lod,wheels:false}),['back','front'].map((end,i)=>({geo:PROPS.carriageAxle({end,lod}),y:W[end][1],z:W[end][2],turns:2+i})));
  jobs.push(()=>batch('cart',9,[cart(0)],turning(24),[cart(1)]),()=>batch('carriage',5,[coach(0)],turning(48),[coach(1)]),()=>batch('rail',6,[Object.assign([{geometry:PROPS.hitchrail({seed:1}),pivot:[0,0,0],name:'all',parent:null}],{kind:'still',info:{}})],null,true));
  return jobs;
}
const CART_TURN=TAU*PROPS.CART_AXLE[0],COACH_TURN=TAU*PROPS.CARRIAGE_WHEELS.back[1]*2;   // meters to one round of the clip

export const fresh=()=>({clip:'stand',f:0,was:null,wf:0,k:1,ph:0});
// spend ds meters on the ground in the clip asked for (S: meters to a stride of each gait, F: frames of each clip), or stand in it at `rest`
// seconds a frame; from one clip to the next in 0.4 s. For everything that walks on hooves or paws (fauna/ too)
export function spend(o,S,F,want,ds,dt,rest=REST){
  if(want!==o.clip){const walks=S[want]&&S[o.clip];o.was=o.clip;o.wf=o.f;o.k=0;o.clip=want;if(!walks){if(S[want])o.ph=0.12;else o.f=(o.seed||0)*F[want]}}
  if(S[o.clip]){o.ph=(o.ph+ds/S[o.clip])%1;o.f=o.ph*F[o.clip]}else o.f=(o.f+dt/rest)%F[o.clip];
  if(o.k<1){o.k=Math.min(1,o.k+dt/0.4);if(o.was&&S[o.was]&&ds>0)o.wf=(o.wf+ds/S[o.was]*F[o.was])%F[o.was];if(o.k>=1)o.was=null}
}
export function createHerd({P,quality,R,put,batches,ground,free,roads,along,stationsNear,actor,streets,inView,rand,ra,hourOf}){
  const list=[];   // everything with hooves drawn this frame: {x,y,z,yaw,kind,on}
  let n=0;const seen=(x,y,z,yaw,kind)=>{const o=list[n]||(list[n]={});n++;o.x=x;o.y=y;o.z=z;o.yaw=yaw;o.kind=kind;o.on=true};
  const go=(o,kind,ds,v,dt,still='stand')=>{const want=v>0.05?gaitFor(kind,v,o.clip):still;spend(o,STRIDES[kind],HERD_FRAMES[kind],want,ds,dt,want==='toss'?1.34/16:REST)};
  const lie=g=>{if(g.clip!=='dead')Object.assign(g,{clip:'dead',f:0,k:1,was:null})};
  const whole=o=>{o.dead=o.taken=false;o.hp=o.haul=o.hid=undefined;o.spur=o.toss=0};
  const unseen=(o,eye)=>{const d=Math.hypot(o.x-eye.x,o.z-eye.z);return d>BR*1.15||d>25&&!inView(o.x,o.z)};
  // somebody got down and standing by, a step to the side of (x,z)
  const stand=(m,x,z,yaw,eye)=>{if(!m)return;m.x=x+Math.cos(yaw)*1.3;m.z=z-Math.sin(yaw)*1.3;m.coach=false;m.lift=0;m.clip='stand';m.arms=null;m.speed=0;m.yaw=yaw;m.gaze=Math.hypot(eye.x-m.x,eye.z-m.z)<8?Math.atan2(m.x-eye.x,m.z-eye.z):null};
  const LED={walk:'led',stand:'idle'};   // (a drover's beast has no reins on)
  function show(o,kind,x,z,yaw,eye,tint,gate,led){
    const fx=-Math.sin(yaw),fz=-Math.cos(yaw),L=0.75,a=ground(x+fx*L,z+fz*L),b=ground(x-fx*L,z-fz*L),flat=Math.abs(a-b)>0.6?ground(x,z):null,y=flat??(a+b)/2,rise=flat===null?(b-a)/(2*L):0;
    seen(x,y,z,yaw,kind);if(gate&&!gate.person(x,y,z))return y;
    const d=Math.hypot(x-eye.x,z-eye.z),near=batches[kind+'0'],B=d<NEAR_BEAST&&near&&near.n<near.cap?near:batches[kind+'1'];
    const from=o.k<1&&o.was?o:null;put(B,x,y,z,yaw,led&&LED[o.clip]||o.clip,o.f,1,Math.round(rise*512)+tint*0.999,0,from&&led&&LED[from.was]?{was:LED[from.was],wf:from.wf,k:from.k}:from);return y;
  }

  const guests=new Set();
  function guest(g,eye,gate){
    seen(g.x,g.y,g.z,g.yaw,'horse');if(gate&&!g.own&&!gate.person(g.x,g.y,g.z))return;const d=Math.hypot(g.x-eye.x,g.z-eye.z);if(d>260)return;
    const near=batches.horse0;put(d<NEAR_BEAST&&near&&near.n<near.cap?near:batches.horse1,g.x,g.y,g.z,g.yaw,g.gait.clip,g.gait.f,g.scale,Math.round(g.rise*512)+g.tint*0.999,0,g.gait.k<1&&g.gait.was?g.gait:null);
  }

  /* ---------- carts and noble carriages, all with somebody in charge ---------- */
  const beasts=Array.from({length:quality==='low'?3:quality==='medium'?5:7},(_,i)=>({i,on:false,road:0,d:0,dir:1,off:0,x:0,y:0,z:0,yaw:0,cyaw:0,cx:0,cy:0,cz:0,carriage:false,v:0,odo:0,tint:0,gait:fresh(),man:null}));
  const BR=150,near=[],at=[0,0,0,0];
  const leave=b=>{b.man?.remove();b.man=null};
  function spawn(b,eye,first){
    stationsNear(eye.x,eye.z,BR,near);if(!near.length)return;
    let s=null;for(let k=0;k<6;k++){s=near[rand()*near.length|0];if(roads[s[0]].ring)break}   // mostly on the ring
    const r=roads[s[0]];if(r.w<5)return;const d=Math.hypot(s[2]-eye.x,s[3]-eye.z);if(d<(first?14:BR*0.55))return;
    for(const o of beasts)if(o.on&&Math.hypot(o.x-s[2],o.z-s[3])<12)return;
    b.road=s[0];b.d=s[1];b.dir=r.ring||r.cart?1:rand()<0.5?1:-1;b.off=b.dir*ra(1.8,Math.max(2,Math.min(r.w/2-1.4,4)));b.carriage=rand()<0.28;
    // (on the great road the sides are the carriage service's, and on Harbor Road and Gate Road the village cart's: carriers' carts go down the middle, all one way)
    if(r.ring||r.cart){b.off=0;b.carriage=false}
    leave(b);whole(b);b.on=true;b.tint=rand();b.led=!b.carriage&&b.off!==0&&rand()<0.55;b.v=0.85;b.yaw=NaN;b.odo=rand()*20;b.gait=fresh();b.gait.ph=rand();drive(b,0,eye);
  }
  function drive(b,dt,eye){
    const r=roads[b.road],fx=-Math.sin(b.yaw),fz=-Math.cos(b.yaw),ex=eye.x-b.x,ez=eye.z-b.z,front=ex*fx+ez*fz,side=Math.abs(ex*fz-ez*fx);
    // waits while someone stands in the way; weight takes time to start and to stop
    if(b.spur>0)b.spur-=dt;const want=front>0&&front<4.6&&side<1.6?0:b.spur>0?2.6:0.85;b.v+=clamp(want-b.v,-1.5*dt,0.5*dt);const ds=b.v*dt;b.moving=b.v>0.05;
    b.d+=ds*b.dir;if(r.ring)b.d=(b.d%r.len+r.len)%r.len;else if(b.d<6||b.d>r.len-6){b.on=b.d>=0&&b.d<=r.len&&Math.hypot(ex,ez)<40;if(!b.on){leave(b);return}}
    along(r,b.d,at);b.x=at[0]-at[3]*b.off;b.z=at[1]+at[2]*b.off;const yaw=Math.atan2(-at[2]*b.dir,-at[3]*b.dir);b.yaw=Number.isFinite(b.yaw)?b.yaw+Math.atan2(Math.sin(yaw-b.yaw),Math.cos(yaw-b.yaw))*Math.min(1,dt*2.5):yaw;
    // the cart follows on the road behind
    const back=b.carriage?3.0:2.6;let cd=b.d-back*b.dir;cd=r.ring?(cd%r.len+r.len)%r.len:clamp(cd,0,r.len);
    along(r,cd,at);b.cx=at[0]-at[3]*b.off;b.cz=at[1]+at[2]*b.off;b.cy=ground(b.cx,b.cz);b.cyaw=Math.atan2(b.cx-b.x,b.cz-b.z);b.odo+=ds;go(b.gait,'bruskav',ds,b.v,dt);
  }
  // the one in charge: on the box with the reins, or walking at the beast's head with a goad
  function mind(b,eye){
    if(Math.hypot(b.x-eye.x,b.z-eye.z)>R*1.1){leave(b);return}
    const m=b.man||(b.man=actor({id:'carter'+b.i+'.'+(b.tint*1e4|0),kind:'carter',seed:(b.tint*7.13)%1}));
    if(b.led){const c=Math.cos(b.yaw),s=Math.sin(b.yaw),lx=-0.98,lz=-1.15;m.x=b.x+lx*c+lz*s;m.z=b.z-lx*s+lz*c;m.yaw=b.yaw+(b.moving?0:-0.9);m.clip=b.moving?'walk':'stand';m.speed=b.v;m.arms='goad';m.gaze=b.moving?undefined:Math.atan2(m.x-eye.x,m.z-eye.z)}
    else box(m,b.cx,b.cy,b.cz,b.cyaw,b.carriage?-0.95:-0.80,b.carriage?1.34:1.37);
  }
  function box(m,x,y,z,yaw,lz,seat){m.x=x+lz*Math.sin(yaw);m.z=z+lz*Math.cos(yaw);m.yaw=yaw;m.clip='drive';m.arms=null;m.coach=true;m.lift=y+seat-0.47-ground(m.x,m.z)}

  /* ---------- horses under riders: the watch in twos, and people with somewhere to be ---------- */
  const mounts=Array.from({length:quality==='low'?6:quality==='medium'?10:14},(_,i)=>({i,on:false,key:'',x:0,y:0,z:0,yaw:0,v:0,gait:fresh(),man:null,tint:0,kind:''}));
  const parties=new Map(),out=[0,0,0,0],ahead_=[0,0,0,0];let clock=0,riding=0;
  const onWay=(w,d,o)=>{d=((d%w.len)+w.len)%w.len;let lo=0,hi=w.m;while(hi-lo>1){const k=(lo+hi)>>1;if(w.s[k]<=d)lo=k;else hi=k}
    const a=lo*2,c=((lo+1)%w.m)*2,l=w.s[lo+1]-w.s[lo]||1,k=(d-w.s[lo])/l,p=w.pts;o[0]=lerp(p[a],p[c],k);o[1]=lerp(p[a+1],p[c+1],k);o[2]=(p[c]-p[a])/l;o[3]=(p[c+1]-p[a+1])/l;return o};
  const dismount=m=>{m.on=false;m.key='';m.man?.remove();m.man=null;whole(m)};
  function ride(dt,eye,dark){
    clock+=dt;let used=0;const reach=R*1.05,gone=new Set(mounts.filter(m=>m.on&&!m.dead).map(m=>m.key));
    for(const w of streets.rides){
      if(eye.x<w.x0-reach||eye.x>w.x1+reach||eye.z<w.z0-reach||eye.z>w.z1+reach)continue;
      const count=Math.max(1,Math.round(w.len/w.gap));
      for(let i=0;i<count;i++){
        const id=w.id+'.'+i,u=hash2(w.n*17+3,i*5+1,71);if(w.kind==='private'&&dark&&u>0.15)continue;
        let q=parties.get(id);if(!q){q={d:i*w.len/count+clock*1.5+u*40,v:1.5,go:1,next:10+u*40,pace:1.5,stop:0};parties.set(id,q)}
        onWay(w,q.d,out);const far=Math.hypot(out[0]-eye.x,out[1]-eye.z);
        if(far>reach+12){q.d+=dt*1.7;continue}
        // at a walk, now and then a stretch at the trot, and a halt to look about
        if(q.stop>0){q.stop-=dt;if(q.stop<=0)q.pace=1.5}else if((q.next-=dt)<0){const k=rand();q.next=ra(14,34);if(k<0.28&&w.kind==='guard'){q.stop=ra(4,8);q.pace=0}else q.pace=k<0.62?(w.kind==='guard'?3.0:3.3):1.5}
        const fx=out[2],fz=out[3],ex=eye.x-out[0],ez=eye.z-out[1],ahead=ex*fx+ez*fz,lat=Math.abs(ex*fz-ez*fx);let want=q.stop>0?0:q.pace*w.bend(q.d);const spur=q.spur>0;if(spur){q.spur-=dt;want=5.5*w.bend(q.d)}if(ahead>-1&&ahead<5.5&&lat<1.9)want=0;
        // turning across the great road, they let a carriage go by first
        if(want&&w.ring&&P.coaches){const off=x=>Math.abs(x),here=P.coach.project(out[0],out[1]);if(here&&off(here.off)>4.1){onWay(w,q.d+4.5,ahead_);const next=P.coach.project(ahead_[0],ahead_[1]);if(next&&off(next.off)<4&&P.coaches.list.some(c=>c.near&&Math.hypot(c.x-ahead_[0],c.z-ahead_[1])<18))want=0}}
        q.v+=clamp(want-q.v,-2.2*dt,(spur?3:0.9)*dt);if(q.v<0.03&&want===0)q.v=0;const ds=q.v*dt;q.d+=ds;
        for(let j=0;j<w.two;j++){const key=id+'.'+j;let m=mounts.find(o=>o.key===key);
          if(m?.dead||!m&&api.gone?.('rider:'+key))continue;
          if(!m){if(far>reach-4&&!inView(out[0],out[1])||far<reach){m=mounts.find(o=>!o.on);if(!m)continue;Object.assign(m,{on:true,key,kind:w.kind,yaw:NaN,tint:(w.kind==='guard'?[0.04,0.36][j]:hash2(i+w.n*31,j,29)),gait:fresh()});m.gait.ph=(u+j*0.37)%1;m.gait.seed=(u+j*0.5)%1}else continue}
          gone.delete(key);const side=w.abreast?(j?0.75:-0.75):0,d=q.d-(w.abreast?0:j*3.1);onWay(w,d,out);const px=m.x,pz=m.z,first_=!Number.isFinite(m.yaw);m.x=out[0]-out[3]*side;m.z=out[1]+out[2]*side;
          const yaw=Math.atan2(-out[2],-out[3]);m.yaw=first_?yaw:m.yaw+Math.atan2(Math.sin(yaw-m.yaw),Math.cos(yaw-m.yaw))*Math.min(1,dt*3);m.v=q.v;const real=first_?ds:Math.hypot(m.x-px,m.z-pz);
          if(!q.v&&m.gait.clip==='stand'&&m.gait.k>=1&&hash2(m.i,Math.floor(clock/1.34),7)<0.06)m.toss=1.34;if(m.toss>0)m.toss-=dt;
          go(m.gait,'horse',Math.min(real,ds*2+0.02),q.v,dt,m.toss>0?'toss':'stand');used++}
      }
    }
    for(const m of mounts)if(m.on&&(m.dead?unseen(m,eye):gone.has(m.key)))dismount(m);riding=used;
  }
  const seat=[0,0,0];
  function sitUp(m,y,eye){
    if(m.dead){stand(m.man,m.x,m.z,m.yaw,eye);return}
    const G=m.kind==='guard',a=m.man||(m.man=Object.assign(actor({id:'rider.'+m.key,kind:G?'guard':m.tint<0.4?'noble':m.tint<0.75?'townsman':'keeper',seed:(m.tint*3.7+m.i*0.13+0.05)%1}),{coach:true}));
    saddleAt(m.gait.clip,m.gait.ph,seat);const f=SEAT[2]-seat[1];a.x=m.x+Math.sin(m.yaw)*f;a.z=m.z+Math.cos(m.yaw)*f;a.yaw=m.yaw;a.clip='ride';a.arms=null;a.lift=y+SEAT[1]+seat[0]-0.915-ground(a.x,a.z);
    const px=eye.x-a.x,pz=eye.z-a.z;a.gaze=px*px+pz*pz<64?Math.atan2(-px,-pz):null;
  }

  /* ---------- saddle horses at the rails ---------- */
  // (the rails are laid out by a job of life.js, so this list comes once they are)
  let tied=[],railsAt=-1;const tie=()=>{railsAt=streets.rails.length;tied=streets.rails.flatMap(r=>r.stalls.map((s,i)=>({...s,rail:r,key:`tied:${r.x|0},${r.z|0}:${i}`,seed:hash2(r.x|0,i,13),gait:Object.assign(fresh(),{clip:'tied',seed:hash2(r.z|0,i,5),f:hash2(r.x|0,i,5)*60})})))};

  // a carriage an event drives: beast, body, wheels and the coachman are drawn like the rest
  const teams=new Set();
  function team(o){const b={v:0,...o,i:'e'+teams.size,on:true,led:false,carriage:true,odo:0,px:o.x,pz:o.z,tint:o.seed??0.5,gait:fresh(),man:null,remove(){leave(b);teams.delete(b)}};teams.add(b);return b}

  const api={
    team,list,beasts,mounts,guests,gone:null,get tied(){return tied},get riding(){return riding},
    // a rider's horse that has been hurt gets on
    spur(m){const q=parties.get(m.key.slice(0,m.key.lastIndexOf('.')));if(q){q.spur=6;q.stop=0}},
    reset(){for(const b of beasts){b.on=false;leave(b);whole(b)}for(const m of mounts)if(m.on)dismount(m)},
    update(dt,eye,{halt=false,dark=false,share=1,leapt=false,first=false,gate=null}={}){
      n=0;if(railsAt!==streets.rails.length)tie();for(const g of guests)if(g.on)guest(g,eye,gate);
      for(let i=0;i<beasts.length;i++){const b=beasts[i];
        if(b.on&&b.dead){
          if(leapt||unseen(b,eye)){b.on=false;leave(b);whole(b);continue}
          lie(b.gait);if(!b.taken)b.y=show(b.gait,'bruskav',b.x,b.z,b.yaw,eye,b.tint,gate,b.led);stand(b.man,b.cx,b.cz,b.cyaw,eye);
          if(!gate||gate.person(b.cx,b.cy,b.cz))put(batches[b.carriage?'carriage':'cart'],b.cx,b.cy,b.cz,b.cyaw,'roll',(b.odo/(b.carriage?COACH_TURN:CART_TURN)%1)*(b.carriage?48:24),1,b.tint);continue}
        if(i>=Math.ceil(beasts.length*share)&&(!b.on||leapt||!inView(b.x,b.z))){b.on=false;leave(b);continue}
        if(b.on&&Math.hypot(b.x-eye.x,b.z-eye.z)>BR*1.15){b.on=false;leave(b)}
        if(!b.on){spawn(b,eye,first);if(!b.on)continue}else if(halt){b.moving=false;b.v=0;go(b.gait,'bruskav',0,0,dt)}else drive(b,dt,eye);   // the traffic halts too
        if(!b.on)continue;b.y=show(b.gait,'bruskav',b.x,b.z,b.yaw,eye,b.tint,gate,b.led);mind(b,eye);if(gate&&!gate.person(b.x,b.y,b.z))continue;
        const round=b.carriage?COACH_TURN:CART_TURN,N=b.carriage?48:24;put(batches[b.carriage?'carriage':'cart'],b.cx,b.cy,b.cz,b.cyaw,'roll',(b.odo/round%1)*N,1,b.tint)}
      for(const b of teams){const ds=Math.min(1,Math.hypot(b.x-b.px,b.z-b.pz));b.px=b.x;b.pz=b.z;b.odo+=ds;go(b.gait,'bruskav',ds,b.v,dt);b.cy=ground(b.cx,b.cz);b.y=show(b.gait,'bruskav',b.x,b.z,b.yaw,eye,b.tint,gate);mind(b,eye);put(batches.carriage,b.cx,b.cy,b.cz,b.cyaw,'roll',(b.odo/COACH_TURN%1)*48,1,b.tint)}
      // the carriage service's own beasts, moved by carriages.js and drawn with the rest
      for(const c of P.coaches?.list||[]){if(!c.near)continue;const g=c.hooves||(c.hooves=Object.assign(fresh(),{was_:c.odo,ph:(c.k*0.31)%1}));let ds=c.odo-g.was_;g.was_=c.odo;if(ds<0||ds>12)ds=0;if(c.beast.taken)continue;if(c.beast.dead)lie(g);else go(g,'bruskav',ds,c.v,dt);show(g,'bruskav',c.bx,c.bz,c.byaw,eye,(c.k*0.37)%1,gate)}
      if(first)for(const m of mounts)if(m.on)dismount(m);
      ride(halt?0:dt,eye,dark);for(const m of mounts)if(m.on){if(m.dead)lie(m.gait);if(!m.taken)m.y=show(m.gait,'horse',m.x,m.z,m.yaw,eye,m.tint,gate);sitUp(m,m.y,eye)}
      for(const r of streets.rails)if(Math.hypot(r.x-eye.x,r.z-eye.z)<R*1.1&&!(gate&&!gate.person(r.x,r.y,r.z)))put(batches.rail,r.x,r.y,r.z,r.yaw,null,0,1,0);
      for(const h of tied){h.shown=false;if(Math.hypot(h.x-eye.x,h.z-eye.z)>R)continue;
        const lost=api.gone?.(h.key);if(h.dead&&!lost)whole(h);   // (a new day)
        if(h.taken||(h.dead?false:lost||h.seed>dayShare(hourOf())))continue;h.shown=true;
        if(h.dead)lie(h.gait);else{if(h.toss>0)h.toss-=dt;go(h.gait,'horse',0,0,dt,h.toss>0?'toss':'tied')}h.y=show(h.gait,'horse',h.x,h.z,h.yaw,eye,(h.seed*7.7)%1,gate)}
      for(let i=n;i<list.length;i++)list[i].on=false;
    },
    // every hoofed solid within a pace of (x,z), for the walker (walk.js). The carriage service's are its own (carriages.js)
    near(x,z,f){
      const body=(o,front,back,r)=>{if(Math.abs(o.x-x)>6||Math.abs(o.z-z)>6)return;const s=Math.sin(o.yaw),c=Math.cos(o.yaw);f({x:o.x-s*front,z:o.z-c*front,r,top:o.y+1.7});f({x:o.x+s*back,z:o.z+c*back,r,top:o.y+1.7})};
      for(const b of [...beasts,...teams])if(b.on){if(!b.dead)body(b,0.8,0.6,0.62);if(Math.abs(b.cx-x)<4&&Math.abs(b.cz-z)<4)f({x:b.cx,z:b.cz,yaw:b.cyaw,w:1.7,d:2.4,top:b.cy+1.5})}
      for(const m of mounts)if(m.on&&!m.dead)body(m,0.55,0.45,0.36);
      for(const h of tied)if(!h.dead&&!h.taken&&!api.gone?.(h.key)&&h.seed<=dayShare(hourOf()))body(h,0.55,0.45,0.36);
      for(const r of streets.rails)if(Math.abs(r.x-x)<5&&Math.abs(r.z-z)<5)f({x:r.x,z:r.z,yaw:r.yaw,w:r.w+0.3,d:0.25,top:r.y+1.1});
    },
    dispose(){for(const b of [...beasts,...teams])leave(b);for(const m of mounts)if(m.on)dismount(m)},
  };
  return api;
}
// how many of the rail horses are there by the named hour (Sunset, Dusk, Night, Eclipse, Midday, Late afternoon, Morning)
const dayShare=h=>[0.9,0.8,0.55,0.9,0.95,1,0.8][h]??0.9;
