// Buying, riding and calling a mount in Aritor (docs/aritor.md "Mounts"). What there is to buy is kinds.js, where yards.js, how one goes move.js,
// and how the animals look and move their legs the city's own horses, donkeys and skizats (herd.js and fauna/, `guests`).
//   raiseYards(P) -> {list,dispose()}          the yards as solid things, before anybody plans a way through them
//   createMounts({...}) -> {
//     update(dt,S,input,press,watching) -> true while the rider's body is the mount's to move      call(S)   the whistle
//     draw(dt,eye), camera(dt,S,main) -> the camera behind it or null, toggleView(), fov, label, riding, aimed(yaw), drop(), save()
//     recv(m,id), tell(), peer(id) -> where a friend in the saddle is, rides(id) -> {yaw} | null, near(x,z,f), aside(x,z), snap(), apply(q),
//     where() -> {x,z,name} of one's own, standing somewhere, for the map}
// A purchase is one press to ask and a second to pay. One of each kind can be owned; the one that is out stays where it was left, and comes when
// it is called. Everybody's own game moves their own mount: a friend's is told ({k,c,r:1} ridden, {k,c,at} standing) and follows their pose.
import * as THREE from 'three';
import {KINDS,ORDER,SAVE_KEY,cleanMounts,validMount} from './kinds.js';
import {createMover,besideOf,comingFrom} from './move.js';
import {yardsOf} from './yards.js';
import {coinWords} from '../trade/coins.js';
import {spend,fresh,gaitFor,HERD_FRAMES} from '../herd.js';
import {KINDS as BEASTS} from '../fauna/minds.js';
import {STRIDES,saddleAt} from '../../assets/aritor-beasts.js';
import {mountYard,LAMP_AT,STALLS} from '../../assets/aritor-stables.js';
import {toWorld} from '../plan.js';
import {clamp,lerp,smoothstep as ss} from '../../lib/math.js';
import {angDiff} from '../../lib/anim.js';

const HIP=0.915;                        // how high a rider's hips are over the ground they are given (herd.js)
const CADENCE=2.8;                      // strides a second at most: past that the legs would only blur
const SEEN=170,STAFFED=80,REACH=2.5,ASK=8,STALE=4000,TELL=3;
const damp=(a,b,k,dt)=>a+(b-a)*(1-Math.exp(-k*dt));
// who sells them. The people and what they say are ours: his books name no stable
export const DEALERS={
  north:{kind:'farmhand',seed:0.37,as:{name:'Dessa Marl',short:'Dessa',role:'a dealer in donkeys and horses',work:'I sell donkeys and horses to people who are tired of walking.',
    details:['A donkey is slow to start and slow to quit. I sell more of them than horses.','The road from the beach is where people find out how large this city is. So this is where I stand.']}},
  arena:{kind:'keeper',seed:0.61,dress:{people:'reshavi',role:'merchant',body:'merchant'},as:{name:'Tamrik',short:'Tamrik',role:'a dealer in warhorses and skizats',work:'I bring skizats over the water from Reshav and sell them beside horses that are afraid of them.',
    details:['In Reshav we ride skizats where you ride horses. Hold the yacaks, lean, and do not scream.','A warhorse has heard the crowd in the Barbitseum all its life. Nothing in the street will frighten it.']}},
};
const SAID={
  sold:{donkey:'"Feed it, thank it, and it will outlive your boots."',horse:'"A good choice. Whistle and it comes."',warhorse:'"Sit deep. It is stronger than you are, and it knows."',skizat:'"Hold the yacaks. Not the neck. The yacaks."'},
  poor:(K,cost,has)=>`"${K.a[0].toUpperCase()+K.a.slice(1)} is ${coinWords(cost)}, friend. You have ${has>0?coinWords(has):'no coin'}."`,
  swap:K=>`"Here is your ${K.name}, fed and brushed. I will keep the other for you."`,out:K=>`"Here is your ${K.name}, fed and brushed."`,
  shut:'It will not go in there.',here:'It cannot get to you here.',
};
const cap=s=>s[0].toUpperCase()+s.slice(1);

export function raiseYards(P){
  const list=yardsOf(P),solids=[];
  const add=(y,u,v,w,d,top)=>{const [x,z]=toWorld(y,u,v),o={x,z,yaw:y.yaw,w,d,top:P.heightAt(x,z)+top};P.addSolid(o);solids.push(o)};
  for(const y of list){const W=y.w/2,S=STALLS;add(y,0,(S.rail-0.1+S.back)/2,y.w+0.3,S.back-S.rail+0.2,2.6);add(y,W+1.1,2.05,1.5,1.5,1.5);add(y,-W-1,2.05,0.8,2.3,0.65);add(y,W+S.lamp[0],S.lamp[1],0.2,0.2,3);add(y,-W-1.1,-0.02,0.2,0.2,4.5)}
  return {list,dispose(){for(const s of solids)P.removeSolid(s)}};
}

export function createMounts({P,yards,walk,o,b,last,life,W=null,materials,scene,shadowScene,snd=()=>{},say=()=>{},purse=()=>null,standing=()=>1,willTrade=()=>true,load=()=>null,save=()=>{},watching=()=>false,send=()=>{},achieve=()=>{},cut=()=>{}}){
  const own=cleanMounts(load(SAVE_KEY)),sites=yards.list;
  // where a mount never goes: indoors, under the ground, on the arena's sand and stands, and on anything that floats
  const barred=(x,z,y)=>!!(P.storeAt?.(x,z)||P.civicAt?.(x,z,y)||P.arena?.holds(x,z)||P.homeAt?.(x,z)||P.under?.(x,z,y)||P.float&&P.float.at(x,z)!==null);
  let near=[],heard=0,ask=null,wary=0,hop=0,back=6,saddle=false,ridden=0,stopping=false,helped=0,sinceTold=0,watched=null;
  const folk=(x,z,r,f)=>{for(const q of near)if((q.x-x)**2+(q.z-z)**2<r*r)f(q)};

  /* ---------- one animal: where it is drawn, and its legs ---------- */
  const frames=Object.fromEntries(ORDER.map(k=>{const K=KINDS[k];return [k,K.draw==='herd'?HERD_FRAMES.horse:Object.fromEntries(BEASTS[K.kind].clips.map(c=>[c[0],c[1]]))]}));
  const setOf=K=>K.draw==='herd'?life.herd?.guests:life.fauna?.guests,shown=new Set();
  function animal(k,c,still='stand'){
    const K=KINDS[k],g={kind:K.kind,on:false,x:0,y:0,z:0,yaw:0,gait:Object.assign(fresh(),{seed:Math.random(),clip:still,f:Math.random()*60}),scale:K.scale,rise:0,tint:c,variant:0};
    setOf(K)?.add(g);
    const A={k,c,K,g,h:0,v:0,set:false,beat:0,
      // to where it is now, dt on: {x,y,z,h}, in the air or not
      to(q,dt,{air=false,vy=0,vol=1,quiet=false}={}){
        const ds=A.set?Math.hypot(q.x-g.x,q.z-g.z):0,far=!A.set||ds>6,v=far||dt<=0?0:ds/dt;A.v=far?0:damp(A.v,v,14,dt);A.h=q.h;
        const s=Math.sin(q.h),n=-Math.cos(q.h),L=0.75*K.scale;let y=q.y,rise=0;
        if(!air){const a=walk.ground(q.x+s*L,q.z+n*L,q.y),e=walk.ground(q.x-s*L,q.z-n*L,q.y);if(Math.abs(a-e)<1.1){y=(a+e)/2;rise=(e-a)/(2*L)}}else rise=-clamp(vy*0.05,-0.3,0.3);
        g.x=q.x;g.z=q.z;g.y=far||air&&y>g.y?y:damp(g.y,y,air?30:16,dt);g.rise=far?rise:damp(g.rise,rise,9,dt);g.yaw=-q.h;A.set=true;
        const S=STRIDES[K.kind],want=A.v>0.12?gaitFor('horse',A.v/K.scale,g.gait.clip):still,was=g.gait.ph,most=(S[want]||1)*CADENCE*dt;
        spend(g.gait,S,frames[k],want,air?Math.min(far?0:ds,most)*0.45:Math.min(far?0:ds/K.scale,most),dt,K.draw==='herd'?0.35:BEASTS[K.kind].rest);
        // its feet, for the ear
        if(S[want]&&!air&&!quiet){const run=want==='canter',half=Math.floor(g.gait.ph*(run?1:2))!==Math.floor(was*(run?1:2))||g.gait.ph<was;if(half){
          const hard=P.roadAt?.(g.x,g.z)>0||P.deckAt(g.x,g.z)!==null;if(run)snd('aritorHooves',{vol:0.62*vol});if(hard&&k!=='skizat')snd('aritorTrot',{vol:(run?0.55:0.75)*vol,fast:A.v>2.2})}}
      },
      hide(){g.on=false;A.set=false;A.v=0},
      // where the saddle is: how high over its feet it rides just now
      seat(out){const [up,off]=K.seat,q=out;let y=0,z=0;if(K.draw==='herd'){saddleAt(g.gait.clip,g.gait.ph,bounce);y=bounce[0];z=-bounce[1]}else if(S_(g))y=0.03*Math.sin(g.gait.ph*Math.PI*4);
        const zz=(off+z)*K.scale;q.x=g.x-Math.sin(A.h)*zz;q.z=g.z+Math.cos(A.h)*zz;q.y=g.y+(up+y)*K.scale-HIP;q.h=A.h;return q},
      remove(){setOf(K)?.delete(g);shown.delete(A)}};
    const S_=g=>!!STRIDES[K.kind][g.gait.clip];shown.add(A);return A;
  }
  const bounce=[0,0,0],seat={x:0,y:0,z:0,h:0};

  /* ---------- one's own ---------- */
  // st: 'none' has none, 'away' waits for the call, 'stand', 'come' on its way, 'ride'
  let me=null,st='none',M=null,toward=null;
  const fits=(x,z,y,K,r=K.r)=>walk.inside(x,z)&&walk.land(x,z,y,1.25)&&!barred(x,z,y)&&!walk.blocked(x,z,y,r);
  function have(k){if(me&&me.k===k&&me.c===own.own[k])return;me?.remove();me=animal(k,own.own[k]);M=createMover(KINDS[k],{walk,barred,people:folk});st='away'}
  const at=()=>[M.b.x,M.b.y,M.b.z,M.b.h].map(v=>+v.toFixed(2));
  const persist=()=>{if(watching())return;own.at=st==='stand'||st==='come'||st==='ride'?at():own.at;save(SAVE_KEY,{v:1,own:own.own,out:own.out,at:own.at})};
  const stand=q=>{M.place(q);st='stand';me.set=false;own.at=at()};
  if(own.out){have(own.out);const q=own.at;if(q){const y=walk.ground(q[0],q[2],q[1]);if(Math.abs(y-q[1])<0.8&&fits(q[0],q[2],y,KINDS[own.out],KINDS[own.out].r*0.7))stand({x:q[0],y,z:q[2],h:q[3]});else own.at=null}}
  const state=()=>st==='none'||st==='away'?null:st==='ride'?{k:me.k,c:me.c,r:1}:{k:me.k,c:me.c,at:at()};
  const tell=()=>{sinceTold=0;if((o.roomPeers?.()?.size||0)>0&&!watching())send(state())};

  const sit=()=>{const q=me.seat(seat);Object.assign(b,{x:q.x,y:q.y,z:q.z,vx:0,vy:0,vz:0,bob:0,stepPh:0,crouchBlend:0,crouched:false,jumpQ:0});last.x=b.x;last.z=b.z};
  function mount(S){
    st='ride';stopping=false;ridden=0;hop=0;S.yaw=M.b.h;S.pitch=Math.min(0.05,Math.max(-0.12,S.pitch));back=3.4;me.to(M.b,0,{quiet:true});sit();snd('aritorSaddle');if(me.k==='skizat')snd('aritorSkizat',{vol:0.35});else snd('aritorSnort',{vol:0.5});
    achieve('aritorRider');tell();cut();
  }
  function down(){
    const q=besideOf(me.K,M.b,walk);st='stand';stopping=false;M.b.v=0;Object.assign(b,{x:q.x,y:q.y,z:q.z,vx:0,vy:0,vz:0});last.x=q.x;last.z=q.z;snd('aritorSaddle');persist();tell();cut();
  }

  /* ---------- the yards ---------- */
  const price=k=>Math.max(1,Math.round(KINDS[k].price*clamp(standing()||1,0.5,2)));
  for(const [n,y] of sites.entries()){
    y.seen=false;y.stock=y.stalls.map((s,i)=>{const K=KINDS[s.kind],T=K.tints;let c=T[(i+n*2)%T.length];return {...s,c,a:null}});
    const g=[0,1].map(lod=>mountYard({n:y.n,seed:n+1,lod}));y.node=new THREE.Group();y.node.position.set(y.x,y.y,y.z);y.node.rotation.y=y.yaw;
    y.meshes=g.map(q=>{const m=new THREE.Mesh(q,materials?.solid);y.node.add(m);return m});y.node.updateMatrixWorld(true);scene?.add(y.node);y.geo=g;
    if(shadowScene&&materials?.shadow){y.shade=new THREE.Mesh(g[1],materials.shadow);y.shade.layers.set(3);y.shade.matrixAutoUpdate=false;y.shade.matrix.copy(y.node.matrixWorld);y.shade.matrixWorldNeedsUpdate=true;shadowScene.add(y.shade)}
    const [lx,lz]=toWorld(y,y.w/2+LAMP_AT[0],LAMP_AT[2]);y.lamp=[lx,P.heightAt(lx,lz)+LAMP_AT[1],lz,1];if(W)(W.movingLamps||=[]).push(y.lamp);
  }
  // one in a stall never looks just like the one its buyer has
  const lookOf=q=>{const T=KINDS[q.kind].tints;return own.own[q.kind]===q.c?T[(T.indexOf(q.c)+1)%T.length]:q.c};
  function keep(dt,eye){
    for(const y of sites){
      const d=Math.hypot(y.x-eye.x,y.z-eye.z),on=d<SEEN;y.node.visible=d<900;y.meshes[0].visible=d<34;y.meshes[1].visible=d>=34;if(y.shade)y.shade.visible=d<150;
      for(const q of y.stock){const c=lookOf(q);if(!on||q.a&&q.a.c!==c){q.a?.remove();q.a=null}if(!on)continue;
        if(!q.a)q.a=animal(q.kind,c,KINDS[q.kind].draw==='herd'?'tied':'stand');q.a.g.on=true;q.a.to({x:q.x,y:q.y,z:q.z,h:q.heading},dt,{quiet:true})}
      const D=DEALERS[y.id];if(d<STAFFED&&!y.man&&D)y.man=life.actor({id:'stables:'+y.id,kind:D.kind,seed:D.seed,x:y.dealer.x,z:y.dealer.z,yaw:-y.dealer.heading,dress:D.dress,as:D.as});
      else if(d>STAFFED+20&&y.man){y.man.remove();y.man=null}
      if(y.man){const px=b.x-y.man.x,pz=b.z-y.man.z,near=px*px+pz*pz<30;y.man.yaw+=clamp(angDiff(y.man.yaw,near?Math.atan2(-px,-pz):-y.dealer.heading),-2.4*dt,2.4*dt)}
    }
  }
  const stallAt=(fx,fz)=>{let best=null,score=0.78;for(const y of sites){if(Math.abs(y.x-b.x)>16||Math.abs(y.z-b.z)>16)continue;
    const c=Math.cos(y.yaw),s=Math.sin(y.yaw),v=(b.x-y.x)*s+(b.z-y.z)*c;if(v>0.9)continue;   // (from the street, not over the back wall)
    for(const q of y.stock){const dx=q.x-b.x,dz=q.z-b.z,d=Math.hypot(dx,dz);if(d>4.1)continue;const f=(dx*fx+dz*fz)/(d||1);if(f>score){score=f;best={y,q}}}}return best};
  // the mount that is out now goes back to the stables, and this one stands before them
  function bring(k,y){
    const other=own.out&&own.out!==k&&st!=='away'&&st!=='none';own.out=k;have(k);const K=KINDS[k],p=y.out;let q=null;
    for(const [f,r] of [[0,0],[1.6,0],[-1.6,0],[3.2,0],[-3.2,0],[0,1.4],[0,2.6],[2.4,1.6],[-2.4,1.6],[0,-1]]){const s=Math.sin(p.heading),c=Math.cos(p.heading),x=p.x+s*f+c*r,z=p.z-c*f+s*r,g=walk.ground(x,z,p.y);if(fits(x,z,g,K)&&Math.hypot(x-b.x,z-b.z)>1.1){q={x,z,y:g,h:p.heading};break}}
    q||=comingFrom(K,{walk,barred},b.x,b.z,b.y,b.yaw||0,8);if(q)stand(q);else{st='away';own.at=null}
    persist();tell();return other;
  }
  function deal(y,q){
    const K=KINDS[q.kind],k=q.kind;
    if(own.own[k]!==undefined){ask=null;if(own.out===k&&st!=='away'&&Math.hypot(M.b.x-b.x,M.b.z-b.z)<14){snd('aritorSnort',{vol:0.5});return}const other=bring(k,y);snd('aritorSnort',{vol:0.6});say(other?SAID.swap(K):SAID.out(K),4);return}
    if(!willTrade()){say('"Not to you."',3);return}
    const cost=price(k),t=purse(),has=t?.account?.setil??0;
    if(has<cost){ask=null;say(SAID.poor(K,cost,has),5);snd('aritorSnort',{vol:0.4});return}
    if(ask?.q!==q){ask={q,left:ASK};return}
    ask=null;if(!t?.pay(cost))return;own.own[k]=lookOf(q);bring(k,y);snd('aritorCoin');snd(k==='donkey'?'aritorBray':k==='skizat'?'aritorSkizat':'aritorSnort',{vol:0.7});say(SAID.sold[k]+' The '+K.name+' is yours.',5.5);
  }

  /* ---------- the call ---------- */
  function call(S){
    if(st==='none'||st==='ride'||watching())return false;snd('aritorWhistle');
    if(barred(b.x,b.z,b.y)||b.y>walk.ground(b.x,b.z,b.y)+1.5){say(SAID.here,3);return true}
    const K=me.K,d=st==='away'?1e9:Math.hypot(M.b.x-b.x,M.b.z-b.z);
    if(d<3.4&&st==='stand'){snd('aritorSnort',{vol:0.5});return true}
    // from where it is, if the way is open; else it comes into sight along the longest clear way there is
    let straight=false;if(d<42&&st!=='away'){const h=Math.atan2(b.x-M.b.x,-(b.z-M.b.z));straight=M.open(h,Math.max(1,d-2.2))===2}
    if(!straight){const q=comingFrom(K,{walk,barred},b.x,b.z,b.y,S.yaw,28);if(!q){say(SAID.here,3);return true}M.place(q);me.set=false}
    st='come';toward={left:9,x:b.x,z:b.z};heard=0;tell();return true;
  }
  // left standing in the road, it walks out of the way of a carriage or the village's cart, which waits for it to (carriages.js); where there is
  // no way out of it, nobody is held up for long
  let pressed=0,stuck=false;
  function giveWay(dt){
    const p=P.coaches?.aside(M.b.x,M.b.z,2.9,true);
    if(p){pressed=Math.max(0,pressed)+dt;if(pressed>6)stuck=true;const x=M.b.x,z=M.b.z;M.step(dt,{go:0.7,turn:0},Math.atan2(p[0],-p[1]));if(Math.hypot(M.b.x-x,M.b.z-z)>0.6*dt)pressed-=dt*0.8;return}
    if(M.b.v>0){M.step(dt,{go:0,turn:0},M.b.h);if(!M.b.v){persist();tell()}}
    if(pressed>-8&&(pressed=Math.min(0,pressed)-dt)<=-8)stuck=false;
  }
  function come(dt){
    const q=M.b,d=Math.hypot(b.x-q.x,b.z-q.z),h=Math.atan2(b.x-q.x,-(b.z-q.z));toward.left-=dt;
    if(d<2.3+q.v*0.08+q.v*q.v/34||toward.left<0||barred(b.x,b.z,b.y)){M.step(dt,{go:q.v>0.8?-1:0,turn:0},h);if(q.v<0.8&&!q.air){
      // (held up somewhere: it is simply there, a little way off)
      if(d>7){const n=comingFrom(me.K,{walk,barred},b.x,b.z,b.y,-q.h,5);if(n&&!barred(b.x,b.z,b.y)){M.place(n);me.set=false}}
      st='stand';persist();tell();snd('aritorSnort',{vol:0.5})}return}
    M.step(dt,{go:1,turn:0,run:d>12},h);if((heard+=dt)>0.4){heard=0;tell()}
  }

  /* ---------- riding ---------- */
  function ride(dt,S,input,press){
    const B=M.b,mx=input.mx||0,my=input.my||0;ridden+=dt;
    if(press)stopping=true;   // (in the air: as soon as it is down)
    if(stopping&&!B.air&&Math.abs(B.v)<1.3){down();return}
    // the stick turns the way one looks, and the mount goes there
    const K=me.K,q=clamp(B.v/K.run,0,1);S.yaw+=mx*lerp(2.3,1.35,q)*dt;
    const go=stopping?-1:my<-0.12?Math.min(1,-my*1.12):my>0.3?-1:0,leap=!!input.jump&&!hop&&!stopping;hop=input.jump?1:0;
    const ev=M.step(dt,{go,turn:Math.abs(mx)>0.2,run:!!input.sprint&&go>0.9,leap},go<0?B.h:S.yaw);
    if(ev.leapt)snd('aritorWhoosh',{vol:0.5});if(ev.landed){snd('aritorHooves',{vol:1});o.rumble?.(0.25,90)}
    if(ev.bump>0.3)snd('aritorSnort',{vol:0.6});if((wary-=dt)<0&&ev.shut&&go>0){wary=7;say(SAID.shut,2.4)}
    me.to(B,dt,{air:B.air,vy:B.vy});sit();
  }

  /* ---------- friends' ---------- */
  const peers=new Map();
  function recv(m,id){
    if(!validMount(m))return;const key=String(id);let p=peers.get(key);if(m===null){p?.a.remove();peers.delete(key);return}
    if(p&&(p.a.k!==m.k||p.a.c!==m.c)){p.a.remove();p=null}
    if(!p){p={a:animal(m.k,m.c),r:false,at:null,q:null,since:0};peers.set(key,p)}
    p.r=m.r===1;p.since=performance.now();if(!p.r){p.at=m.at.slice();if(p.q){p.q.vx=p.q.vz=0}}
  }
  function follow(dt,eye){
    const now=performance.now(),poses=o.roomPeers?.();
    for(const [id,p] of peers){
      const rec=poses&&[...poses].find(([k])=>String(k)===id)?.[1],vol=ss(46,3,Math.hypot((p.q?.x??1e9)-eye.x,(p.q?.z??1e9)-eye.z)),K=p.a.K;
      if(rec)p.since=now;else if(now-p.since>20000){p.a.remove();peers.delete(id);continue}
      if(!p.r){
        // standing, or on its way to where it was last said to be
        const T=p.at,q=p.q||={x:T[0],y:T[1],z:T[2],h:T[3],v:0};const dx=T[0]-q.x,dz=T[2]-q.z,d=Math.hypot(dx,dz);
        if(d>30||d<0.05){q.x=T[0];q.z=T[2];q.h+=angDiff(q.h,T[3])*Math.min(1,dt*6);q.y=T[1];q.v=0}
        else{q.v=Math.min(K.run,Math.max(1.4,d*2.6));const k=Math.min(1,q.v*dt/d);q.x+=dx*k;q.z+=dz*k;q.y=walk.ground(q.x,q.z,T[1]);if(d>0.8)q.h+=angDiff(q.h,Math.atan2(dx,-dz))*Math.min(1,dt*7)}
        p.a.g.on=true;p.a.to(q,dt,{vol,quiet:vol<0.05});continue}
      if(!rec?.pose||now-rec.at>STALE){p.a.hide();continue}
      const s=rec.pose,lift=K.seat[0]*K.scale-HIP;if(![s[0],s[1],s[2],s[3]].every(Number.isFinite))continue;
      const q=p.q?.ride?p.q:(p.q={ride:true,x:s[0],y:s[1]-lift,z:s[2],px:s[0],pz:s[2],py:s[1],vx:0,vz:0,at:rec.at,h:s[3],vy:0});
      if(rec.at!==q.at){const t=Math.max(0.05,(rec.at-q.at)/1000),k=clamp(t*7,0,1);q.vx+=(clamp((s[0]-q.px)/t,-40,40)-q.vx)*k;q.vz+=(clamp((s[2]-q.pz)/t,-40,40)-q.vz)*k;q.vy=(s[1]-q.py)/t;q.px=s[0];q.pz=s[2];q.py=s[1];q.at=rec.at}
      const age=Math.min(0.25,(now-rec.at)/1000),k=1-Math.exp(-11*dt),tx=q.px+q.vx*age,tz=q.pz+q.vz*age,far=Math.hypot(tx-q.x,tz-q.z)>25;
      q.x+=(tx-q.x)*(far?1:k);q.z+=(tz-q.z)*(far?1:k);const flat=Math.hypot(q.vx,q.vz),g=walk.ground(q.x,q.z,q.py-lift),up=q.py-lift-g>0.45;q.y=up?damp(q.y,q.py-lift,12,dt):g;
      q.h+=angDiff(q.h,flat>1.2?Math.atan2(q.vx,-q.vz):q.h)*Math.min(1,dt*7);p.a.g.on=true;p.a.to(q,dt,{air:up,vy:q.vy,vol,quiet:vol<0.05});
    }
  }

  /* ---------- the camera behind it ---------- */
  const cam=new THREE.PerspectiveCamera(),dir=new THREE.Vector3(),pivot=new THREE.Vector3();
  function camera(dt,S,main){
    if(st!=='ride'||saddle)return null;
    const K=me.K,cp=Math.cos(S.pitch),q=clamp(M.b.v/26,0,1),far=4.1+K.nose*0.5+q*1.9;dir.set(Math.sin(S.yaw)*cp,Math.sin(S.pitch),-Math.cos(S.yaw)*cp);
    pivot.set(me.g.x,me.g.y+K.tall+0.62,me.g.z);let free=far;
    // no further back than there is room for it, among walls and under arches, and never into a shop
    for(let s=0.9;s<=far+0.3;s+=0.3){const x=pivot.x-dir.x*s,z=pivot.z-dir.z*s,y=pivot.y-dir.y*s+0.45*s/far;if(barred(x,z,y)||walk.blocked(x,z,y-0.35,0.24)||walk.ground(x,z,y-0.3)>y-0.3){free=Math.max(1.3,s-0.55);break}}
    back=free<back?damp(back,free,22,dt):damp(back,free,2.6,dt);
    cam.copy(main,false);cam.position.copy(pivot).addScaledVector(dir,-back);cam.position.y+=0.45*back/far;cam.position.y=Math.max(cam.position.y,walk.ground(cam.position.x,cam.position.z,cam.position.y)+0.4);
    cam.rotation.set(S.pitch-0.10,-S.yaw,0,'YXZ');cam.updateMatrixWorld();return cam;
  }

  const push=[0,0],node=new THREE.Matrix4();
  const A={
    label:'',fov:0,used:false,
    // for the picture's smoothing (post.follow): how it stands and how big it is with its rider
    get matrix(){const g=me.g;return node.makeRotationY(g.yaw).setPosition(g.x,g.y,g.z)},get box(){return [0.7*me.K.scale,me.K.tall+1.1,1.9*me.K.scale,0.1]},
    get riding(){return st==='ride'},get owns(){return own.out!==null},get state(){return st},get mount(){return me},get mover(){return M},get record(){return own},yards:sites,
    // what a press would be for, looking (yaw) from where one stands
    aimed(yaw){
      if(watching()||st==='ride')return null;const fx=Math.sin(yaw),fz=-Math.cos(yaw);
      if(st==='stand'){const B=M.b,s=Math.sin(B.h),c=-Math.cos(B.h),t=clamp((b.x-B.x)*s+(b.z-B.z)*c,-0.9,0.9),dx=B.x+s*t*0.5-b.x,dz=B.z+c*t*0.5-b.z,d=Math.hypot(dx,dz);if(d<REACH&&Math.abs(B.y-b.y)<1.2&&(dx*fx+dz*fz)/(d||1)>0.35)return {ride:true}}
      return stallAt(fx,fz);
    },
    update(dt,S,input,press,watch){
      A.label='';A.used=false;sinceTold+=dt;if(sinceTold>TELL)tell();if(ask&&(ask.left-=dt)<0)ask=null;b.yaw=S.yaw;
      if(watching())return false;
      if(st==='ride'||st==='come'){near=[];const B=M.b;for(const q of life.standing?.()||[])if(Math.abs(q.x-B.x)<9&&Math.abs(q.z-B.z)<9)near.push(q)}
      if(st==='come')come(dt);else if(st==='stand')giveWay(dt);
      if(watch)return false;   // (sitting somewhere: it may still be on its way)
      const c=k=>o.control?.(k)||'';
      if(st==='ride'){ride(dt,S,input,press);if(st==='ride'){helped+=dt;if(helped<16)A.label=`${c('press')} get down, ${o.inputDevice?.()==='touch'?'push the stick all the way to gallop':c('sprint')+' gallop'}${me.K.leap?', '+c('jump')+' leap':''}${c('camera')?', '+c('camera')+' view':''}`;return true}A.used=true;return true}
      const a=A.aimed(S.yaw);if(!a){ask=null;return false}if(ask&&ask.q!==a.q)ask=null;
      if(press){if(a.ride){mount(S);return true}deal(a.y,a.q);A.used=true}
      const n=A.aimed(S.yaw);if(n?.ride)A.label=c('press')+' ride';
      else if(n){const k=n.q.kind,K=KINDS[k];A.label=own.own[k]!==undefined?own.out===k&&st!=='away'&&Math.hypot(M.b.x-b.x,M.b.z-b.z)<14?'':`${c('press')} take out your ${K.name}`:ask?`${c('press')} pay ${coinWords(price(k))} for ${K.a}`:`${c('press')} buy ${K.a}, ${coinWords(price(k))}`}
      return false;
    },
    call,
    // once the rider and everything else has moved, and before the city's animals are drawn
    draw(dt,eye){
      keep(dt,eye);
      if(me){const on=st==='stand'||st==='come'||st==='ride';me.g.on=on;me.g.own=st==='ride';if(on&&st!=='ride')me.to(M.b,dt,{air:M.b.air,vy:M.b.vy,vol:ss(46,3,Math.hypot(M.b.x-eye.x,M.b.z-eye.z))});else if(!on)me.set=false}
      follow(dt,eye);
      if(watched){const w=watched;if(!w.a||w.a.k!==w.k||w.a.c!==w.c){w.a?.remove();w.a=animal(w.k,w.c)}const K=w.a.K;w.a.g.on=true;w.a.to({x:b.x,y:b.y-(K.seat[0]*K.scale-HIP),z:b.z,h:w.h},dt)}
      A.fov=damp(A.fov,st==='ride'?10*ss(9,26,M.b.v):0,3,dt);
    },
    camera,
    toggleView(){if(st!=='ride')return '';saddle=!saddle;back=3.4;cut();return saddle?'From the saddle':'From behind'},
    get behind(){return st==='ride'&&!saddle},
    // the rider is taken somewhere else (a fight, the door): the mount stays where it is
    drop(){if(st==='ride'){st='stand';M.b.v=0;stopping=false;persist();tell()}},
    save:persist,recv,tell,
    peer(id){const p=peers.get(String(id));if(!p?.r||!p.q?.ride||!p.a.g.on)return null;const q=p.a.seat(seat);return {x:q.x,y:q.y,z:q.z,yaw:q.h,step:0,crouch:0}},
    rides(id){if(id===undefined)return st==='ride'?{yaw:me.h}:null;const p=peers.get(String(id));return p?.r&&p.a.g.on?{yaw:p.a.h}:null},
    near(x,z,f){
      const one=(a,q)=>{if(Math.abs(q.x-x)>4||Math.abs(q.z-z)>4)return;const l=a.K.nose*0.5,s=Math.sin(q.h)*l,c=-Math.cos(q.h)*l,top=a.g.y+a.K.tall,r=a.K.r*0.9;
        // (whoever is already in it, as after getting down in a narrow place, is let out)
        if(Math.min(Math.hypot(b.x-q.x-s,b.z-q.z-c),Math.hypot(b.x-q.x+s,b.z-q.z+c))<r+0.29)return;f({x:q.x+s,z:q.z+c,r,top});f({x:q.x-s,z:q.z-c,r,top})};
      if(st==='stand')one(me,M.b);for(const p of peers.values())if(!p.r&&p.q&&p.q.v===0)one(p.a,p.q);
    },
    // somebody on foot at (x,z) in the way of one that is coming: which way, and how far, to step aside (or null)
    aside(x,z){
      for(const a of shown){if(a.v<3||!a.g.on)continue;const dx=x-a.g.x,dz=z-a.g.z,s=Math.sin(a.h),c=-Math.cos(a.h),f=dx*s+dz*c,l=dz*s-dx*c;if(f<-1||f>3+a.v*0.85||Math.abs(l)>1.25)continue;
        const k=(l<0?-1:1)*(1.5-Math.abs(l));push[0]=-c*k;push[1]=s*k;return push}
      return null;
    },
    snap:()=>st==='ride'?[ORDER.indexOf(me.k),+me.c.toFixed(4),+me.h.toFixed(3)]:null,
    apply(q){const k=Array.isArray(q)&&q.length===3&&q.every(Number.isFinite)&&q[1]>=0&&q[1]<1?ORDER[q[0]]:null;if(!k){watched?.a?.remove();watched=null}else watched=Object.assign(watched||{},{k,c:q[1],h:q[2]})},
    where:()=>st==='stand'||st==='come'?{x:M.b.x,z:M.b.z,name:'Your '+me.K.name}:null,
    // what the carriages wait for in the road: one's own, standing or on its way
    get road(){return (st==='stand'||st==='come')&&!stuck?{x:M.b.x,z:M.b.z,more:me.K.nose}:null},
    // (tests) one bought without a coin
    give(k,y=sites[0]){own.own[k]=KINDS[k].tints[0];bring(k,y)},
    dispose(){
      persist();for(const a of [...shown])a.remove();for(const y of sites){y.man?.remove();y.man=null;y.node.removeFromParent();y.shade?.removeFromParent();for(const g of y.geo)g.dispose();for(const q of y.stock)q.a=null;const i=W?.movingLamps?.indexOf(y.lamp)??-1;if(i>=0)W.movingLamps.splice(i,1)}
      if(P.mounts===A)P.mounts=null;yards.dispose();
    },
  };
  P.mounts=A;return A;
}
