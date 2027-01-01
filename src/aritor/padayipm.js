// What Aritor's padayipms get up to: they run along roof ridges, climb down a house wall head first, up a lamp post or a trunk, leap and glide
// from one to the next, groom, hang by their feet, squabble over a place, and by day drop onto a market stall, take something and make off with
// it to eat it somewhere high while the seller shakes a fist. Pure movement over the plan's houses, posts, trees and stalls; life.js draws them.
//   createPadayipm({P,ground,free,rand,inView,count,onTheft(stall)}) -> {list, update(dt,eye,{out,leapt,first}), reset()}
//   flee(p,x,z): it gets away from there. dead or puppet (street/hunt.js moves it): left as it is until nobody is looking
//   list: {on,x,y,z,yaw,rise,clip,f,was,wf,k,food,fx,fy,fz}: clip and frame (PADY_CLIPS), rise: how much lower the ground lies a meter behind,
//   food: what it holds is at fx,fy,fz
// A padayipm has a list of legs (ways to go and things to do); when it runs out, think() makes the next. No collision work in a frame.
import {roofOf} from './houses.js';
import {FLOOR} from './material.js';
import {LOT,TREE,TREE_KINDS,toWorld} from './plan.js';
import {chunkAt} from './config.js';
import {TAU,lerp,clamp} from '../lib/math.js';
import {hash2} from '../lib/rng.js';

// [name, frames, time of frame k, speed, state, last frames that lean into the first]; STRIDE: meters to a round of a moving clip
export const STRIDE={walk:0.34,run:0.95,climb:0.42,down:0.42};
const T0=TAU/11,C0=TAU/8;
export const PADY_CLIPS=[['sit',48,k=>k*0.3,0,'sit',6],['glide',16,k=>k*TAU/7/16,1,'glide'],['walk',16,k=>k/16*T0,1,'walk'],['run',16,k=>k/16,1,'run'],['climb',16,k=>k/16*C0,1,'climb'],['down',16,k=>k/16*C0,1,'down'],
  ['cling',32,k=>k*0.2,0,'climb',6],['clingdown',32,k=>k*0.2,0,'down',6],['groom',48,k=>k*0.1,0,'groom',6],['eat',32,k=>k*0.1,0,'eat',5],['hang',40,k=>k*0.12,0,'hang',6],['squab',32,k=>k*0.08,0,'squab',5],['snatch',12,k=>k/11,0,'snatch'],['leap',8,k=>k/7,0,'leap'],['dead',2,()=>0,0,'dead']];
const RATE={sit:3.33,glide:18,cling:5,clingdown:5,groom:10,eat:10,hang:8.33,squab:12.5},N=Object.fromEntries(PADY_CLIPS.map(c=>[c[0],c[1]]));
const FOOD=/^(food|veg|fish)$/,REACH=60;
export const TRUNK={oak:[0.70,4.2,()=>[0.05,0]],poplar:[0.33,2.5,y=>[0.012*y,0]],broad:[0.26,2.9,y=>[0.03*y,0.045*y*Math.max(0,y-0.4)*0.9]]};

export function createPadayipm({P,ground,free,rand,inView,count=10,onTheft=()=>{}}){
  const ra=(a,b)=>a+(b-a)*rand();
  const list=Array.from({length:count},(_,i)=>({i,on:false,x:0,y:0,z:0,yaw:0,rise:0,clip:'sit',f:0,was:null,wf:0,k:1,ph:0,food:false,fx:0,fy:0,fz:0,legs:[],leg:null,site:null,s:0,stole:30+rand()*40}));
  let roofs=[],posts=[],trees=[],stalls=[],at=[1e9,1e9],theft=8,now=0;

  /* ---------- the places near the eye ---------- */
  function survey(eye){
    at=[eye.x,eye.z];roofs=[];posts=[];trees=[];stalls=[];
    const l=P.lanterns;for(let i=0;i<l.length;i+=4)if(Math.abs(l[i]-eye.x)<REACH&&Math.abs(l[i+2]-eye.z)<REACH)posts.push({k:'post',id:'p'+i,x:l[i],z:l[i+2],y:l[i+1]+3.30,yaw:l[i+3],px:l[i]-Math.sin(l[i+3])*0.24,pz:l[i+2]-Math.cos(l[i+3])*0.24});
    const c=chunkAt(eye.x,eye.z);if(c<0)return;
    for(const dj of [-60,0,60])for(const di of [-1,0,1]){const cc=c+dj+di,[start,n]=P.lotsOf[cc]||[0,0],L=P.lots;
      for(let i=start;i<start+n;i++){const o=i*LOT;if(Math.abs(L[o]-eye.x)>REACH||Math.abs(L[o+1]-eye.z)>REACH)continue;
        const w=L[o+3],d=L[o+4],r=roofOf(L[o+7],L[o+8],L[o+11],w,d),rw=r.turn?d:w,rd=r.turn?w:d,H=L[o+2]+L[o+6]*FLOOR,len=r.flat?rw/2-0.3:rw/2-(r.hip?Math.min(rd/2,rw*0.45):-0.1);
        roofs.push({k:'roof',id:'r'+i,x:L[o],z:L[o+1],yaw:L[o+5],w,d,rw,rd,turn:r.turn,flat:r.flat,hip:r.hip,H,h:r.flat?0:r.h,len,y:H+(r.flat?0.86:r.h+0.22),R:Math.hypot(w,d)/2,walls:null})}
      for(const p of P.props[cc]||[])if(p.kind==='stall'&&FOOD.test(p.trade||'')&&Math.abs(p.x-eye.x)<REACH&&Math.abs(p.z-eye.z)<REACH)stalls.push(p)}
    const T=P.trees;for(let i=0;i<T.length;i+=TREE){if(Math.abs(T[i]-eye.x)>45||Math.abs(T[i+2]-eye.z)>45)continue;const kind=TREE_KINDS[T[i+4]],t=TRUNK[kind];if(!t||kind==='broad'&&hash2(i/TREE,17)>=0.5)continue;
      trees.push({k:'tree',id:'t'+i,x:T[i],z:T[i+2],g:T[i+1],s:T[i+3],a:T[i+5]*TAU,t,y:T[i+1]+t[1]*T[i+3]})}
  }
  // a point of a roof: s along the ridge, q across it (-1..1 of the half span)
  const onRoof=(r,s,q=0)=>{const px=s,pz=q*r.rd/2,[x,z]=toWorld(r,r.turn?pz:px,r.turn?-px:pz);return [x,r.flat?r.y-(Math.abs(q)<0.95?0.72:0):r.H+r.h*(1-Math.abs(q))+0.22-0.12*Math.min(1,Math.abs(q)*6),z]};
  // the ridge's own top; a flat roof's is the parapet at its long edge
  const ridge=(r,s)=>r.flat?onRoof(r,s,1):onRoof(r,s,0);
  const trunk=(t,y,a)=>{const h=(y-t.g)/t.s,[lx,lz]=t.t[2](h),c=Math.cos(t.a),s=Math.sin(t.a),r=t.t[0]*t.s*(1-0.05*h);return [t.x+c*lx+s*lz+Math.sin(a)*r,y,t.z+c*lz-s*lx+Math.cos(a)*r]};
  const spot=(site,s)=>site.k==='roof'?ridge(site,s):site.k==='tree'?trunk(site,site.y,s):[site.px,site.y,site.pz];   // (a post: on the arm its lantern hangs from)
  // where a wall may be climbed: near a corner, with open ground at its foot: {x,z (the wall's face), nx,nz (outward), s,q (the roof's edge above)}
  function walls(r){
    if(r.walls)return r.walls;const out=[];
    for(const [face,side] of [['u',1],['u',-1],['v',1],['v',-1]])for(const e of [0.36,-0.36]){
      if(face==='u'&&r.hip)continue;
      const u=face==='u'?side*r.rw/2:e*r.rw,v=face==='u'?e*r.rd*0.9:side*r.rd/2,W=(px,pz)=>toWorld(r,r.turn?pz:px,r.turn?-px:pz),[x,z]=W(u,v),[ox,oz]=W(face==='u'?u+side:u,face==='u'?v:v+side),nx=ox-x,nz=oz-z;
      if(!free(x+nx*0.55,z+nz*0.55,0.25)||!free(x+nx*1.4,z+nz*1.4,0.25))continue;const g=Math.max(ground(x+nx*0.4,z+nz*0.4),ground(x+nx*0.03,z+nz*0.03));if(r.H-g>19||r.H-g<2.4)continue;
      out.push({x:x+nx*0.03,z:z+nz*0.03,nx,nz,g,top:r.H-0.5,edge:face==='u'?onRoof(r,side*(r.rw/2-0.35),e*1.8*(r.flat?1:1)):onRoof(r,u,side*(r.flat?1:0.9))})}
    return r.walls=out;
  }
  // the highest roof under a way through the air
  const over=(a,b,skip)=>{const l=Math.hypot(b[0]-a[0],b[2]-a[2]);for(const r of roofs){if(r===skip[0]||r===skip[1])continue;for(let k=1;k<6;k++){const x=lerp(a[0],b[0],k/6)-r.x,z=lerp(a[2],b[2],k/6)-r.z;if(x*x+z*z>r.R*r.R)continue;const c=Math.cos(r.yaw),s=Math.sin(r.yaw);
    if(Math.abs(x*c-z*s)<r.w/2+0.3&&Math.abs(x*s+z*c)<r.d/2+0.3&&r.y>lerp(a[1],b[1],k/6)+l*0.04)return true}}return false};
  // (nothing in the way, and no terrace wall or quay's edge to drop off)
  const open=(a,b)=>{const d=Math.hypot(b[0]-a[0],b[2]-a[2]),n=Math.ceil(d/0.35);let g=ground(a[0],a[2]);for(let i=1;i<=n;i++){const x=lerp(a[0],b[0],i/n),z=lerp(a[2],b[2],i/n);if((i&1)===0&&i<n&&!free(x,z,0.16))return false;const h=ground(x,z);if(Math.abs(h-g)>0.3)return false;g=h}return true};

  /* ---------- legs ---------- */
  const run=(b,v=3.4)=>({t:'go',b,v,clip:v<1.2?'walk':'run'}),floor=(x,z,v=4.2)=>({t:'floor',b:[x,0,z],v,clip:'run'});
  const climb=(b,yaw,up,v=up?1.5:1.7)=>({t:'climb',b,yaw,v,clip:up?'climb':'down'});
  const leap=(b,far)=>({t:'leap',b,far}),rest=(clip,dur,o)=>({t:'rest',clip,dur,...o}),then=f=>({t:'then',f});
  const idle=(p,long=1)=>then(()=>p.legs.unshift(pastime(p,long))),pastime=(p,long)=>{const r=rand();return r<0.34?rest('sit',ra(3,9)*long):r<0.66?rest('groom',ra(3,7)*long):p.site?.k==='post'||p.site?.k==='tree'?rest(p.site.k==='tree'?'cling':'hang',ra(3,7)*long):rest('sit',ra(2,6)*long)};
  const here=p=>[p.x,p.y,p.z],toward=(w)=>Math.atan2(w.nx,w.nz);   // (facing the wall: its back is outward)
  // to a site through the air, from where it stands
  function flight(p,sites,hi=16,drop=1.2){
    const a=here(p);for(let k=0;k<10;k++){const q=sites[rand()*sites.length|0];if(!q||q===p.site||list.some(o=>o!==p&&o.on&&o.site===q))continue;
      const s=q.k==='roof'?clamp(q.turn?ra(-1,1)*q.len:ra(-1,1)*q.len,-q.len,q.len):q.k==='tree'?Math.atan2(p.x-q.x,p.z-q.z):0,b=spot(q,s),d=Math.hypot(b[0]-a[0],b[2]-a[2]);
      if(d<2.5||d>hi||b[1]>a[1]+drop-d*0.06||over(a,b,[p.site,q]))continue;return {q,s,b,d}}
    return null;
  }
  const land=(p,f)=>[leap(f.b,f.d>4.5),then(()=>{p.site=f.q;p.s=f.s})];
  // from wherever it is on the ground at (x,z): up something near
  function refuge(p,x,z){
    let best=null,b=1e9;const from=[x,0,z],like=rand()<0.7?0.35:1;   // (mostly for the roofs)
    for(const r of roofs)if(Math.hypot(r.x-x,r.z-z)<r.R+16)for(const w of walls(r)){const d=Math.hypot(w.x-x,w.z-z)*like;if(d<b&&d<18*like&&open(from,[w.x+w.nx*0.6,0,w.z+w.nz*0.6])){b=d;best={w,r}}}
    for(const q of [...trees,...posts]){const d=Math.hypot(q.x-x,q.z-z)*0.8;if(d<b&&d>1&&d<15){const a=Math.atan2(x-q.x,z-q.z),R=q.k==='tree'?q.t[0]*q.s+0.5:0.5;if(open(from,[q.x+Math.sin(a)*R,0,q.z+Math.cos(a)*R])){b=d;best={q,a}}}}
    if(!best)return null;
    if(best.w){const {w,r}=best;return [floor(w.x+w.nx*0.3,w.z+w.nz*0.3),climb([w.x,w.top,w.z],toward(w),true),leap(w.edge,false),then(()=>{p.site=r;p.s=0;const e=ridgeNear(r,w.edge);p.s=e.s;p.legs.unshift(run(e.b,2.6))})]}
    const {q,a}=best,foot=q.k==='tree'?trunk(q,q.g+0.1,a):[q.x+Math.sin(a)*0.06,0,q.z+Math.cos(a)*0.06],top=q.k==='tree'?trunk(q,q.y,a):[foot[0],q.y-0.75,foot[2]];
    return [floor(foot[0]+Math.sin(a)*0.25,foot[2]+Math.cos(a)*0.25),climb(top,a,true),...(q.k==='post'?[leap(spot(q),false)]:[]),then(()=>{p.site=q;p.s=a})];
  }
  // the point of a roof's ridge nearest b
  function ridgeNear(r,b){const c=Math.cos(r.yaw),s=Math.sin(r.yaw),x=b[0]-r.x,z=b[2]-r.z,lx=x*c-z*s,lz=x*s+z*c,u=clamp(r.turn?-lz:lx,-r.len,r.len);return {s:u,b:ridge(r,u)}}
  // down to the ground from a roof, a post or a trunk: the legs and where they end
  function descent(p){
    const q=p.site;if(!q)return null;
    if(q.k==='roof'){const W=walls(q);if(!W.length)return null;let w=W[0],b=1e9;for(const o of W){const d=Math.hypot(o.edge[0]-p.x,o.edge[2]-p.z);if(d<b){b=d;w=o}}const e=ridgeNear(q,w.edge);
      return {x:w.x+w.nx*0.5,z:w.z+w.nz*0.5,legs:[run(e.b,2.4),run(w.edge,1.6),leap([w.x,w.top,w.z],false),climb([w.x,w.g+0.12,w.z],toward(w),false),leap([w.x+w.nx*0.5,w.g,w.z+w.nz*0.5],false)]}}
    const a=q.k==='tree'?p.s:rand()*TAU,g=q.k==='tree'?q.g:ground(q.x,q.z),foot=q.k==='tree'?trunk(q,g+0.15,a):[q.x+Math.sin(a)*0.06,g+0.15,q.z+Math.cos(a)*0.06],R=q.k==='tree'?q.t[0]*q.s+0.55:0.6,x=q.x+Math.sin(a)*R,z=q.z+Math.cos(a)*R;if(!free(x,z,0.16))return null;
    return {x,z,legs:[...(q.k==='post'?[leap([foot[0],q.y-0.75,foot[2]],false)]:[]),climb(foot,a,false),leap([x,ground(x,z),z],false)]};
  }
  // onto a stall's awning, down to the counter, and away with something
  function raid(p,st){
    const y=st.y??ground(st.x,st.z),side=rand()<0.5?-1:1,P_=(lx,ly,lz)=>{const [x,z]=toWorld(st,lx,lz);return [x,y+ly,z]},roof=P_(side*0.9,2.62,0.15),front=P_(side*0.9,2.24,-0.62),board=P_(side*1.02,0.95,-0.42),off=P_(side*1.9,0,-1.5);off[1]=ground(off[0],off[2]);
    if(!free(off[0],off[2],0.16)||over(here(p),roof,[p.site,null]))return null;const away=refuge(p,off[0],off[2]);if(!away)return null;
    return [leap(roof,true),then(()=>{p.site=null}),rest('sit',ra(1,2.4)),run(front,1.0),rest('hang',0.9,{turn:0}),leap(board,false),rest('snatch',0.75,{yaw:st.yaw+(side>0?0.5:-0.5)+Math.PI}),then(()=>{p.food=true;p.stole=ra(70,140);onTheft(st)}),leap(off,false),...away,then(()=>{p.legs.unshift(rest('eat',ra(7,12)),then(()=>{p.food=false}),rest('groom',ra(2,5)))})];
  }
  function think(p,eye){
    const roll=rand(),q=p.site;
    if(!q){p.legs=refuge(p,p.x,p.z)||[rest('sit',2),then(()=>{if(!inView(p.x,p.z))p.on=false})];return}
    // two on one roof have words about it, and one of them leaves
    if(roll<0.32&&!(p.quarrel>now))for(const o of list){if(o===p||!o.on||o.dead||o.puppet||o.site?.k!=='roof'||o.quarrel>now||o.leg?.t!=='rest'||o.food||Math.hypot(o.x-p.x,o.z-p.z)>=28)continue;
      const r=o.site,own=r===q,s=clamp(o.s+(own?(p.s<o.s?-0.62:0.62):o.s>0?-0.62:0.62),-r.len,r.len),b=ridge(r,s),d=Math.hypot(b[0]-p.x,b[2]-p.z);
      if(!own&&(d<=2||b[1]>=p.y+1||over(here(p),b,[q,r])))continue;
      // (o is spoken for until then, whatever becomes of p on the way)
      const look=ra(3,5);p.quarrel=o.quarrel=now+20;
      p.legs=[own?run(b,2.8):leap(b,d>4.5),then(()=>{p.site=r;p.s=s;if(o.site!==r)return;o.legs=[rest('squab',look,{face:p}),then(()=>{o.quarrel=0}),rest('sit',ra(3,7))];o.leg=null}),rest('squab',look,{face:o}),then(()=>{const f=flight(p,[...roofs,...posts]);if(f)p.legs.unshift(...land(p,f),rest('groom',ra(3,6)));else p.legs.unshift(run(ridge(r,clamp(p.s*-1,-r.len,r.len)),3.6),then(()=>{p.s*=-1}))})];return}
    if(roll<0.42&&q.k==='roof'&&q.len>1.2){const s=ra(-1,1)*q.len;if(Math.abs(s-p.s)>1){p.legs=[run(ridge(q,s),rand()<0.3?0.8:ra(2.4,3.8)),then(()=>{p.s=s}),idle(p)];return}}
    if(roll<0.52){const d=descent(p);if(d){const up=refuge(p,d.x,d.z);let to=null;for(let k=0;k<6&&!to;k++){const a=rand()*TAU,l=ra(4,9),x=d.x+Math.sin(a)*l,z=d.z+Math.cos(a)*l;if(free(x,z,0.2)&&open([d.x,0,d.z],[x,0,z])){const u=refuge(p,x,z);if(u)to=[floor(x,z),rest(rand()<0.5?'sit':'groom',ra(1,3)),...u]}}
        if(to||up){p.legs=[...d.legs,then(()=>{p.site=null}),...(to||up),idle(p)];return}}}
    const f=flight(p,roll<0.74&&roofs.length?roofs:!trees.length?[...roofs,...posts]:[...trees,...posts]);
    p.legs=f?[...land(p,f),idle(p)]:[idle(p,0.6)];
  }
  function spawn(p,eye,first){
    const all=roofs.length&&rand()<0.62?roofs:rand()<0.6||!trees.length?posts:trees;for(let k=0;k<14;k++){const q=all[rand()*all.length|0];if(!q)return;const s=q.k==='roof'?ra(-1,1)*q.len:rand()*TAU,b=spot(q,s),d=Math.hypot(b[0]-eye.x,b[2]-eye.z);
      if(d<(first?5:18)||d>46||q.y-eye.y>16||list.some(o=>o!==p&&o.on&&o.site===q)||!first&&inView(b[0],b[2]))continue;
      Object.assign(p,{on:true,dead:false,taken:false,puppet:false,hp:undefined,haul:undefined,hid:undefined,x:b[0],y:b[1],z:b[2],site:q,s,yaw:q.k==='tree'?s:rand()*TAU,rise:0,k:1,was:null,f:rand()*48,food:false,quarrel:0,leg:null});p.clip=q.k==='tree'?'cling':'sit';p.legs=[rest(p.clip,ra(1,6))];return}
  }

  /* ---------- a frame ---------- */
  const show=(p,clip,ds,dt)=>{if(clip!==p.clip){p.was=p.clip;p.wf=p.f;p.k=0;p.clip=clip;p.f=STRIDE[clip]?0:clip==='sit'||clip==='groom'?rand()*N[clip]:0}
    p.f+=STRIDE[clip]?ds/STRIDE[clip]*16:dt*(RATE[clip]||0);if(p.k<1&&(p.k+=dt/0.16)>=1){p.k=1;p.was=null}};
  const turn=(p,want,q)=>{p.yaw+=Math.atan2(Math.sin(want-p.yaw),Math.cos(want-p.yaw))*Math.min(1,q)};
  function step(p,dt){
    let L=p.leg;while(!L){L=p.legs.shift();if(!L)return false;if(L.t==='then'){L.f();L=null;continue}L.a=here(p);L.u=0;if(L.t==='floor')L.b[1]=ground(L.b[0],L.b[2]);L.d=Math.max(1e-3,Math.hypot(L.b?L.b[0]-p.x:0,L.t==='floor'?0:L.b?L.b[1]-p.y:0,L.b?L.b[2]-p.z:0));if(L.t==='rest'&&p.site?.k==='post'&&!L.face)L.yaw=p.site.yaw+(L.clip==='hang'?Math.PI/2:0);p.leg=L}
    if(L.t==='rest'){L.u+=dt;p.rise*=Math.exp(-dt*12);if(L.face)turn(p,Math.atan2(p.x-L.face.x,p.z-L.face.z),dt*9);else if(L.yaw!==undefined)turn(p,L.yaw,dt*12);if(L.clip==='snatch'){show(p,'snatch',0,dt);p.f=Math.min(10.9,L.u/L.dur*11)}else show(p,L.clip,0,dt);if(L.u>=L.dur)p.leg=null;return true}
    if(L.t==='leap'){
      // a spring, then an arc; a long one is a glide, never faster than it falls: a steep drop takes longer
      const flat=Math.hypot(L.b[0]-L.a[0],L.b[2]-L.a[2]),dur=L.far?Math.max(0.6,flat/6.8,(L.a[1]-L.b[1])/6.5):0.26+L.d*0.09;L.u+=dt/dur;const k=Math.min(1,L.u);p.x=lerp(L.a[0],L.b[0],k);p.z=lerp(L.a[2],L.b[2],k);
      p.y=lerp(L.a[1],L.b[1],L.far?k*k*0.45+k*0.55:k)+(L.far?Math.max(0,1-k*6)*k*3-Math.sin(k*Math.PI)*0.25:Math.sin(k*Math.PI)*(0.16+flat*0.14));p.rise*=Math.exp(-dt*12);
      if(flat>0.35)turn(p,Math.atan2(L.a[0]-L.b[0],L.a[2]-L.b[2]),dt*14);if(L.far)show(p,'glide',0,dt);else{show(p,'leap',0,dt);p.f=k*6.9}if(k>=1)p.leg=null;return true}
    const ds=L.v*Math.min(1,0.3+L.u*L.d*2)*dt;L.u+=ds/L.d;const k=Math.min(1,L.u),to=L.t==='climb'?Math.min(1,L.u*L.d*3):k;p.x=lerp(L.a[0],L.b[0],to);p.z=lerp(L.a[2],L.b[2],to);
    if(L.t==='floor'){p.y=Math.max(ground(p.x,p.z),p.y-dt*6);const fx=(L.b[0]-L.a[0])/L.d*0.25,fz=(L.b[2]-L.a[2])/L.d*0.25,s=(ground(p.x-fx,p.z-fz)-ground(p.x+fx,p.z+fz))/0.5;p.rise+=(clamp(s,-0.6,0.6)-p.rise)*Math.min(1,dt*10)}
    else{p.y=lerp(L.a[1],L.b[1],k);const flat=Math.hypot(L.b[0]-L.a[0],L.b[2]-L.a[2]);p.rise+=((L.t==='climb'?0:clamp((L.a[1]-L.b[1])/Math.max(0.1,flat),-0.9,0.9))-p.rise)*Math.min(1,dt*10)}
    if(L.t==='climb')turn(p,L.yaw,dt*16);else turn(p,Math.atan2(L.a[0]-L.b[0],L.a[2]-L.b[2]),dt*12);
    show(p,L.clip,ds,dt);if(k>=1)p.leg=null;return true;
  }
  return {
    list,survey,raid:(p,st)=>raid(p,st),
    flee(p,x,z){
      let f=null,far=0;if(p.site)for(let k=0;k<6;k++){const q=flight(p,[...roofs,...posts,...trees],24);if(q){const e=Math.hypot(q.b[0]-x,q.b[2]-z);if(e>far){far=e;f=q}}}
      p.food=false;p.leg=null;p.legs=f?land(p,f):p.site?.k==='roof'?[run(ridge(p.site,p.s<0?p.site.len:-p.site.len),3.8),then(()=>{p.s=p.s<0?p.site.len:-p.site.len})]:!p.site&&refuge(p,p.x,p.z)||[rest('sit',1)];
    },get sites(){return {roofs,posts,trees,stalls}},
    reset(){for(const p of list)p.on=false;at=[1e9,1e9]},
    update(dt,eye,{out=4,leapt=false,first=false,day=true}={}){
      now+=dt;if(Math.hypot(eye.x-at[0],eye.z-at[1])>20)survey(eye);
      // by day, now and then, the nearest that can goes for a stall
      if(day&&(theft-=dt)<0){theft=5;const st=stalls.filter(s=>Math.hypot(s.x-eye.x,s.z-eye.z)<32);if(st.length){const s=st[rand()*st.length|0];
        for(const p of [...list].sort((a,b)=>Math.hypot(a.x-s.x,a.z-s.z)-Math.hypot(b.x-s.x,b.z-s.z))){if(!p.on||p.food||!p.site||p.leg?.t!=='rest'||p.y<(s.y??0)+2.8||Math.hypot(p.x-s.x,p.z-s.z)>30)continue;const L=raid(p,s);if(L){p.legs=L;p.leg=null;theft=ra(35,80)}break}}}
      for(const p of list){
        if(p.on&&(p.dead||p.puppet)){const d=Math.hypot(p.x-eye.x,p.z-eye.z);if(leapt||d>65||d>30&&!inView(p.x,p.z))p.on=false;continue}
        if(p.i>=out&&(!p.on||leapt||!inView(p.x,p.z))){p.on=false;continue}
        if(p.on&&Math.hypot(p.x-eye.x,p.z-eye.z)>65)p.on=false;
        if(!p.on){spawn(p,eye,first);if(!p.on)continue}
        if(!step(p,dt)){think(p,eye);step(p,dt)}
        // what it carries: in its jaws on the way, in its hands while it eats
        if(p.food){const up=p.clip==='eat'?0.28:p.clip==='climb'?0.66:p.clip==='down'?0.02:0.24,on=p.clip==='eat'?0.115:p.clip==='climb'||p.clip==='down'?-0.20:0.36;p.fx=p.x-Math.sin(p.yaw)*on;p.fz=p.z-Math.cos(p.yaw)*on;p.fy=p.y+up-p.rise*on}
      }
    },
  };
}
