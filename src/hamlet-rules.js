// The little village's rules, apart from anything drawn: the clock, seven villagers, six lamps, the bell, the thing and its limbs.
// Pure and seeded (no THREE, no page), so node can run whole nights. The authoritative visitor (solo, or the party lead) calls
// step() and act(); everyone else loads that visitor's snapshots with load(). See tools/hamlet_room_test.mjs.
import {mulberry32} from './lib/rng.js';
import {clamp} from './lib/math.js';
import {inArc,validateRemoteSwing} from './lib/melee.js';

// the wall with the way-home gate in it closes the south side; only the doorway itself leads past z = 3.35
export const BOUNDS={x0:-24,x1:24,z0:-50,z1:6};
export const WALL_Z=3.35;
export const NIGHT_AT=80,GO_HOME_AT=60,DAWN=10;
export const LAMP={r:4.2,guard:9,light:0.6,relight:6,prey:7,siege:14,reach:2.6};
export const LAMPS=[[-2.4,-6.5],[2.6,-13],[-6.6,-18],[6.6,-23],[-3,-30.5],[3.2,-35.6]];
export const WELL={x:-3.6,z:-20,r:1.25};
export const ROPE={x:-2.2,z:-38.6,reach:2.2,again:5};
export const ALTAR={x:0,z:-45.5,reach:2.4};
export const HOUSE={w:5,d:4.4};
// face: +1 the front looks toward +x, -1 toward -x
export const HOUSES=[[-9.5,-7,1],[10,-9.5,-1],[-14,-20,1],[14,-21,-1],[-11.5,-32,1],[12.5,-33,-1]].map(([x,z,face],i)=>({
  id:'h'+i,x,z,face,smithy:i===3,door:{x:x+face*(HOUSE.d/2+0.75),z},sill:{x:x+face*(HOUSE.d/2+0.1),z}}));
export const CHAPEL={x:0,z:-37,hw:3.5,back:-47};
// the chapel's inside counts as lit while its candles burn
export const inChapel=(x,z)=>Math.abs(x)<3.3&&z<-36.7&&z>-47.2;

export const ROLES=['smith','baker','farmer','widow','priest','boy','girl'];
export const DAWDLERS=new Set([0,2,5]);   // the smith, the farmer and the boy stay out unless the bell is rung
// the dawdlers live across the village from where they linger, so the run home is a long one
const HOMES=[4,0,5,2,3,1,1];
const SPOTS=[
  [[10.6,-20.2],[10.4,-22.3],[8,-20]],            // smith: forge and anvil
  [[-3.8,-16],[-3.7,-17.6],[-5,-9.6]],              // baker: the market table
  [[-5.6,-12.6],[-8.5,-23.6],[-4,-27]],                  // farmer: cart and garden
  [[-2,-19.4],[-3.8,-21.9],[-6,-30]],               // widow: the well
  [[1.6,-34.6],[-1.4,-33],[1,-26]],                // priest: by the chapel
  [[3.5,-17],[-3,-23],[2,-8],[4,-27]],             // boy: all over
  [[4.6,-15],[3,-24.5],[-2,-13]],                  // girl
];
export const SQUARE_SPOTS=[[-2.6,-18],[2.6,-18],[-2.2,-22],[3,-21.5],[-1.6,-23.4],[1.6,-23.4],[0,-16.4]];
export const SPAWNS=[[-22.5,-46],[-22.5,-27],[-22.5,-3],[-15,1.5],[15,1.5],[22.5,-3],[22.5,-27],[22.5,-46],[-11,-48.5],[11,-48.5]];

export const SPEED={run:5.5,dawdle:2.8,stroll:1.6,both:9,one:6.0,none:3.6,prowl:4.6,flee:11};
// again: a blow that lands on someone who never moved is followed by another, its arms still up, with no opening between
export const ATTACK={wind:0.55,strike:0.15,recover:0.9,reach:1.9,start:2.5,bite:1.5,again:0.65};
// a swing reaches farther while it is busy or catching its breath; in the wind-up its raised arms turn a blade aside from the front
export const CUT={range:2.2,open:2.9,gap:0.35,guard:0.55};
export const POUND=9,TAKE=2.6;
// after a cut it comes back spiteful: for whoever is farthest from the blades, and only steel this close turns it aside
export const RAID={near:2,turn:2.2,pound:6,open:30,alone:6};   // open: how much it prefers someone still out of doors
export const FLEE={run:1.6,away:2.4,emerge:1.1};
export const ALL_LIMBS=15,LIMB_BITS={armL:1,armR:2,legL:4,legR:8};

export const legsOf=m=>(m&4?1:0)+(m&8?1:0);
export const armsOf=m=>(m&1?1:0)+(m&2?1:0);
export const limbCount=m=>legsOf(m)+armsOf(m);

/* ---------- ground the walkers can use ---------- */
// the smithy's front is an open porch 1.75 m deep, with its anvil and posts in it
// carts, the market table, the washing line and barrels: [x, z, half width, half depth], in the order the scene places them
export const DRESSING=[[-7.4,-12.6,1.0,1.3],[-4.9,-16.4,0.55,0.9],[-8,-26.4,0.2,1.3],[8.2,-27.5,0.35,0.35],[-3.1,-4.1,0.2,0.2],[11.2,-18.4,0.7,0.7],[-7,-4.2,0.7,0.7],[8,-14.5,1.0,1.2]];
export const BLOCKS=[
  ...HOUSES.map(h=>h.smithy?{x:h.x-h.face*0.875,z:h.z,hw:HOUSE.d/2-0.875,hd:HOUSE.w/2}:{x:h.x,z:h.z,hw:HOUSE.d/2,hd:HOUSE.w/2}),
  {x:-12.9,z:WALL_Z,hw:11.7,hd:0.3},{x:12.9,z:WALL_Z,hw:11.7,hd:0.3},
  {x:0,z:(CHAPEL.z+CHAPEL.back)/2,hw:CHAPEL.hw+0.1,hd:(CHAPEL.z-CHAPEL.back)/2+0.1},
  {x:WELL.x,z:WELL.z,hw:1.05,hd:1.05},
  ...DRESSING.map(([x,z,hw,hd])=>({x,z,hw,hd})),
];
const GW=48,GH=56;
const cellX=i=>BOUNDS.x0+i+0.5,cellZ=j=>BOUNDS.z0+j+0.5;
const hitsBlock=(x,z,pad)=>{for(const b of BLOCKS)if(Math.abs(x-b.x)<b.hw+pad&&Math.abs(z-b.z)<b.hd+pad)return true;return false};
const SOLID=new Uint8Array(GW*GH);
for(let j=0;j<GH;j++)for(let i=0;i<GW;i++)SOLID[j*GW+i]=hitsBlock(cellX(i),cellZ(j),0.4)?1:0;
const poolAt=(pools,x,z,pad)=>{for(const p of pools)if((x-p[0])**2+(z-p[1])**2<(LAMP.r+pad)**2)return true;return false};
function clearLine(ax,az,bx,bz,pools){
  const d=Math.hypot(bx-ax,bz-az),n=Math.ceil(d/0.45);
  for(let k=1;k<=n;k++){const x=ax+(bx-ax)*k/n,z=az+(bz-az)*k/n;if(hitsBlock(x,z,0.35)||pools&&poolAt(pools,x,z,0.2))return false}
  return true;
}
// A* over 1 m cells; returns the next few waypoints (or the closest it can get when the goal is sealed off)
export function findPath(ax,az,bx,bz,pools){
  const ci=x=>clamp(Math.floor(x-BOUNDS.x0),0,GW-1),cj=z=>clamp(Math.floor(z-BOUNDS.z0),0,GH-1);
  const start=cj(az)*GW+ci(ax),goal=cj(bz)*GW+ci(bx);
  const g=new Float32Array(GW*GH).fill(Infinity),from=new Int32Array(GW*GH).fill(-1),done=new Uint8Array(GW*GH);
  const h=c=>Math.hypot(c%GW-goal%GW,(c/GW|0)-(goal/GW|0));
  const open=[[h(start),start]];g[start]=0;
  let best=start,bh=h(start);
  const push=e=>{open.push(e);let i=open.length-1;while(i>0){const p=(i-1)>>1;if(open[p][0]<=e[0])break;open[i]=open[p];i=p}open[i]=e};
  const pop=()=>{const top=open[0],e=open.pop();if(open.length){let i=0;for(;;){let c=2*i+1;if(c>=open.length)break;if(c+1<open.length&&open[c+1][0]<open[c][0])c++;if(open[c][0]>=e[0])break;open[i]=open[c];i=c}open[i]=e}return top};
  while(open.length){
    const c=pop()[1];if(done[c])continue;done[c]=1;
    if(h(c)<bh){bh=h(c);best=c}
    if(c===goal)break;
    const x=c%GW,y=c/GW|0;
    for(let dy=-1;dy<=1;dy++)for(let dx=-1;dx<=1;dx++){
      if(!dx&&!dy)continue;
      const nx=x+dx,ny=y+dy;if(nx<0||ny<0||nx>=GW||ny>=GH)continue;
      const n=ny*GW+nx;
      if(done[n]||SOLID[n]||dx&&dy&&(SOLID[y*GW+nx]||SOLID[ny*GW+x]))continue;
      if(pools&&poolAt(pools,cellX(nx),cellZ(ny),0.3))continue;
      const cost=g[c]+(dx&&dy?1.414:1);
      if(cost<g[n]){g[n]=cost;from[n]=c;push([cost+h(n),n])}
    }
  }
  const path=[];
  for(let c=best;c>=0&&c!==start;c=from[c])path.push([cellX(c%GW),cellZ(c/GW|0)]);
  path.reverse();
  if(best===goal&&path.length)path[path.length-1]=[bx,bz];
  return path;
}
// push a round body out of walls and keep it in bounds
export function pushOut(e,r,blocks=BLOCKS){
  for(const c of blocks){
    const x=clamp(e.x,c.x-c.hw,c.x+c.hw),z=clamp(e.z,c.z-c.hd,c.z+c.hd);
    let dx=e.x-x,dz=e.z-z,d=Math.hypot(dx,dz);
    if(d>=r)continue;
    if(d<1e-5){   // inside: out the nearest face
      const l=e.x-(c.x-c.hw),rr=c.x+c.hw-e.x,n=e.z-(c.z-c.hd),f=c.z+c.hd-e.z,m=Math.min(l,rr,n,f);
      if(m===l)e.x=c.x-c.hw-r;else if(m===rr)e.x=c.x+c.hw+r;else if(m===n)e.z=c.z-c.hd-r;else e.z=c.z+c.hd+r;
    }else{e.x=x+dx/d*r;e.z=z+dz/d*r}
  }
  e.x=clamp(e.x,BOUNDS.x0+r,BOUNDS.x1-r);e.z=clamp(e.z,BOUNDS.z0+r,BOUNDS.z1-r);
}
// walk e toward (tx,tz); returns the distance still to go
function go(e,tx,tz,speed,dt,pools,r=0.35){
  const d=Math.hypot(tx-e.x,tz-e.z);
  if(d<0.05)return d;
  let wx=tx,wz=tz;
  if(!clearLine(e.x,e.z,tx,tz,pools)){
    e.pt=(e.pt||0)-dt;
    if(!e.path||e.pt<=0||Math.hypot(tx-e.gx,tz-e.gz)>1.5){e.path=findPath(e.x,e.z,tx,tz,pools);e.pt=0.4;e.gx=tx;e.gz=tz}
    while(e.path.length>1&&Math.hypot(e.path[0][0]-e.x,e.path[0][1]-e.z)<0.6)e.path.shift();
    if(e.path.length)[wx,wz]=e.path[0];
    else{wx=e.x;wz=e.z}
  }else e.path=null;
  const dx=wx-e.x,dz=wz-e.z,l=Math.hypot(dx,dz);
  if(l>1e-4){
    const s=Math.min(l,speed*dt);
    e.x+=dx/l*s;e.z+=dz/l*s;e.f=Math.atan2(dx,dz);
  }
  pushOut(e,r);
  return Math.hypot(tx-e.x,tz-e.z);
}

/* ---------- the night's swing test, shared by every visitor for their own skin ---------- */
// does the thing's strike reach (x,z)?
export function strikeHits(th,x,z){
  const bite=!armsOf(th.mask),reach=bite?ATTACK.bite:ATTACK.reach;
  const dx=x-th.x,dz=z-th.z,d=Math.hypot(dx,dz);
  if(d>reach)return false;
  return d<0.7||(Math.sin(th.f)*dx+Math.cos(th.f)*dz)/d>0.4;
}
// which limb a cut takes: low takes a leg, the side is the side of the creature the crosshair is on; a missing one passes to the nearest
export function pickLimb(th,pose){
  const [x,,z,yaw,pitch=0]=pose,d=Math.hypot(th.x-x,th.z-z);
  const lx=Math.cos(th.f),lz=-Math.sin(th.f);   // the creature's own left
  let side=(x+Math.sin(yaw)*d-th.x)*lx+(z-Math.cos(yaw)*d-th.z)*lz;
  if(Math.abs(side)<0.06)side=(x-th.x)*lx+(z-th.z)*lz;
  const low=pitch<-0.12,s=side>=0?'L':'R',o=s==='L'?'R':'L',a=low?'leg':'arm',b=low?'arm':'leg';
  for(const name of [a+s,a+o,b+s,b+o])if(th.mask&LIMB_BITS[name])return name;
  return null;
}
export const CUTTABLE=new Set(['hunt','attack','recover','circle','scream','pound','take','flinch','lure']);

/* ---------- the simulation ---------- */
export function createHamlet(seed=7){
  const rnd=mulberry32((seed>>>0)||1);
  const S={seed,t:0,night:false,bellT:-99,deadT:-1,cuts:0,
    lamps:LAMPS.map(()=>({on:0,lit:false,cool:0,siege:0})),
    folks:ROLES.map((role,i)=>{
      const sp=SPOTS[i][(rnd()*SPOTS[i].length)|0];
      return {i,role,x:sp[0]+rnd()*0.6-0.3,z:sp[1]+rnd()*0.6-0.3,f:rnd()*6.28,st:'work',wait:2+rnd()*5,sp:null,home:HOMES[i],
        leave:DAWDLERS.has(i)?Infinity:GO_HOME_AT+rnd()*9};
    }),
    th:{x:SPAWNS[0][0],z:SPAWNS[0][1],f:0,st:'none',t:0,mask:ALL_LIMBS,tk:'',ti:-1,atk:0,prey:0,pound:0,spawn:0,lamp:-1,raid:false},
  };
  const th=S.th,swings=new Map();
  let landed=-1,followed=false;
  let emit=()=>{};
  const pools=()=>{const p=[];S.lamps.forEach((l,i)=>{if(l.lit)p.push(LAMPS[i])});return p};
  const lampOver=(x,z,pad=0)=>S.lamps.findIndex((l,i)=>l.lit&&(x-LAMPS[i][0])**2+(z-LAMPS[i][1])**2<(LAMP.r+pad)**2);
  const lit=(x,z)=>inChapel(x,z)||lampOver(x,z)>=0;
  const occupants=h=>S.folks.filter(f=>f.st==='in'&&f.home===h);
  const guard=h=>S.lamps.findIndex((l,i)=>l.lit&&Math.hypot(LAMPS[i][0]-HOUSES[h].door.x,LAMPS[i][1]-HOUSES[h].door.z)<LAMP.guard);
  const outside=f=>f.st!=='in'&&f.st!=='caught';
  const set=(st,t=0)=>{th.st=st;th.t=t;th.path=null};
  S.lit=lit;S.guarded=h=>guard(h)>=0;S.occupants=occupants;
  S.alive=()=>S.folks.filter(f=>f.st!=='caught').length;
  S.dead=()=>th.st==='dead';

  /* ---- what a visitor does ---- */
  const near=(pose,x,z,r)=>Math.hypot(pose[0]-x,pose[2]-z)<r;
  S.canLamp=i=>{const l=S.lamps[i];return !!l&&!l.lit&&!l.on&&l.cool<=0};
  S.canBell=()=>S.t-S.bellT>=ROPE.again;
  S.act=(kind,data,pose,id='me')=>{
    if(!pose||![pose[0],pose[2],pose[3]].every(Number.isFinite))return false;
    if(kind==='lamp'){
      const i=data&&data.i;
      if(!Number.isInteger(i)||!S.canLamp(i)||!near(pose,LAMPS[i][0],LAMPS[i][1],LAMP.reach+0.5))return false;
      S.lamps[i].on=1e-3;emit({k:'lamp',i,by:id});return true;
    }
    if(kind==='bell'){
      if(!S.canBell()||!near(pose,ROPE.x,ROPE.z,ROPE.reach+0.6))return false;
      S.bellT=S.t;
      if(th.st!=='dead'){
        for(const f of S.folks)if(outside(f)){f.st='home';f.path=null}
        if(S.night&&['hunt','circle','pound','flinch','recover'].includes(th.st))set('lure');
      }
      emit({k:'bell',by:id});return true;
    }
    if(kind==='cut'){
      if(!S.night||!CUTTABLE.has(th.st))return false;
      if(!validateRemoteSwing(swings.get(id),S.t,pose,{minGap:CUT.gap}))return false;
      const winding=th.st==='attack'&&th.atk<ATTACK.wind+ATTACK.strike,open=winding||!['hunt','lure'].includes(th.st);
      if(!inArc(pose[0],pose[2],pose[3],th.x,th.z,open?CUT.open:CUT.range,0.35)||(pose[1]||0)>1.5)return false;
      if(winding){
        const dx=pose[0]-th.x,dz=pose[2]-th.z,d=Math.hypot(dx,dz)||1;
        if((Math.sin(th.f)*dx+Math.cos(th.f)*dz)/d>CUT.guard){swings.set(id,S.t);emit({k:'parry',by:id});return false}
      }
      swings.set(id,S.t);
      const limb=pickLimb(th,pose);if(!limb)return false;
      th.mask&=~LIMB_BITS[limb];S.cuts++;th.atk=0;th.pound=0;th.prey=0;th.raid=true;
      emit({k:'cut',limb,by:id,x:th.x,z:th.z});
      if(!th.mask){set('dead');S.deadT=S.t;emit({k:'die',by:id})}
      else{
        // bound off into the dark, to come back from another side
        let best=-1,bs=-1e9;
        SPAWNS.forEach((s,i)=>{if(i===th.spawn)return;const v=Math.min(24,Math.hypot(s[0]-pose[0],s[1]-pose[2]))-0.25*Math.hypot(s[0]-th.x,s[1]-th.z)+rnd()*8;if(v>bs){bs=v;best=i}});
        th.spawn=best;set('flee');
      }
      return true;
    }
    return false;
  };

  /* ---- villagers ---- */
  function folk(f,dt){
    if(f.st==='caught')return;
    if(f.st==='cheer'){const s=SQUARE_SPOTS[f.i];const d=go(f,s[0],s[1],SPEED.stroll*1.6,dt);if(d<0.4){f.f=Math.atan2(-f.x,-20-f.z)}f.moving=d>0.4;return}
    f.moving=false;
    const home=HOUSES[f.home];
    const danger=S.night&&th.st!=='dead'&&th.st!=='away'&&th.st!=='none';
    const td=danger?Math.hypot(f.x-th.x,f.z-th.z):99;
    if(f.st==='in'){
      if(th.st==='dead'&&S.t>S.deadT+3+f.i*0.35){f.st='cheer';f.x=home.door.x;f.z=home.door.z;f.path=null}
      return;
    }
    if(th.st==='dead'){if(S.t>S.deadT+1.2+f.i*0.2){f.st='cheer';f.path=null}return}
    if(f.st==='cower')return;   // frozen under its raised arm; released when the attack is over
    if(f.st!=='home'&&f.st!=='shelter'&&(S.t>=f.leave||td<(DAWDLERS.has(f.i)?2.5:14))){f.st='home';f.path=null}
    if(f.st==='home'||f.st==='shelter'){
      // shelter in the light when the thing is between them and their door
      let tx=home.door.x,tz=home.door.z,shelter=-1;
      const hd=Math.hypot(f.x-tx,f.z-tz);
      if(danger&&td<14&&hd>3&&Math.hypot(th.x-tx,th.z-tz)<hd){
        let bd=1e9;
        S.lamps.forEach((l,i)=>{if(!l.lit)return;const d=Math.hypot(f.x-LAMPS[i][0],f.z-LAMPS[i][1]);if(d<bd){bd=d;shelter=i}});
        if(shelter>=0&&bd<Math.max(12,hd)){tx=LAMPS[shelter][0]+(f.i%3-1)*0.7;tz=LAMPS[shelter][1]+1+(f.i%2)*0.6}else shelter=-1;
      }
      f.st=shelter>=0?'shelter':'home';
      const d=go(f,tx,tz,DAWDLERS.has(f.i)&&S.bellT<0?SPEED.dawdle:SPEED.run,dt);
      f.moving=d>0.25;
      if(shelter<0&&d<0.45){f.st='in';f.moving=false;emit({k:'door',i:f.home,v:f.i})}
      return;
    }
    if(f.st==='walk'){
      const d=go(f,f.sp[0],f.sp[1],SPEED.stroll,dt);f.moving=true;
      if(d<0.35){f.st=rnd()<0.4?'chat':'work';f.wait=3+rnd()*7;f.moving=false}
    }else{
      if(f.st==='chat'){const o=S.folks.find(o=>o!==f&&outside(o)&&Math.hypot(o.x-f.x,o.z-f.z)<3);if(o)f.f=Math.atan2(o.x-f.x,o.z-f.z);else f.st='work'}
      f.wait-=dt;
      if(f.wait<=0){const list=SPOTS[f.i];f.sp=list[(rnd()*list.length)|0];f.st='walk';f.path=null}
    }
  }

  /* ---- the thing ---- */
  const hidden=()=>th.st==='none'||th.st==='away'||th.st==='dead';
  // the villager in the open, or the unlit house with someone in it, that the blades are farthest from
  function raid(players){
    const away=(x,z)=>{let m=60;for(const p of players)if(p.alive!==false)m=Math.min(m,Math.hypot(x-p.x,z-p.z));return m};
    let best=null,bs=-1;
    const consider=(k,i,x,z)=>{const s=away(x,z)+(k==='v'?RAID.open:0);if(s>bs){bs=s;best={k,i,x,z}}};
    for(const f of S.folks)if(outside(f)&&!lit(f.x,f.z))consider('v',f.i,f.x,f.z);
    HOUSES.forEach((H,i)=>{if(occupants(i).length&&guard(i)<0)consider('h',i,H.door.x,H.door.z)});
    return best;
  }
  // out of the trees beside what it wants, if no blade is waiting there
  function spawnBy(t,players){
    let best=0,bd=1e9;
    SPAWNS.forEach((s,i)=>{const d=Math.hypot(s[0]-t.x,s[1]-t.z)+(players.some(p=>p.alive!==false&&Math.hypot(s[0]-p.x,s[1]-p.z)<10)?60:0);if(d<bd){bd=d;best=i}});
    return best;
  }
  // the dawdler still out in the dark who is farthest from every blade
  function exposed(players){
    let best=null,bs=RAID.alone;
    for(const f of S.folks)if(DAWDLERS.has(f.i)&&outside(f)&&!lit(f.x,f.z)){
      let m=60;for(const p of players)if(p.alive!==false)m=Math.min(m,Math.hypot(f.x-p.x,f.z-p.z));
      if(m>bs){bs=m;best=f}
    }
    return best;
  }
  function pick(players){
    const d=(x,z)=>Math.hypot(x-th.x,z-th.z);
    if(th.raid){
      // a blade right on top of it still has to be answered
      const i=players.findIndex(p=>p.alive!==false&&!lit(p.x,p.z)&&d(p.x,p.z)<RAID.near);
      if(i>=0)return {k:'p',i,x:players[i].x,z:players[i].z};
      const r=raid(players);if(r)return r;
    }
    let best=null,bs=1e9;
    const consider=(k,i,x,z,bias)=>{const s=d(x,z)+bias;if(s<bs){bs=s;best={k,i,x,z}}};
    for(const f of S.folks)if(outside(f))consider('v',f.i,f.x,f.z,lit(f.x,f.z)?30:0);
    players.forEach((p,i)=>{if(!p.alive&&p.alive!==undefined)return;const L=lit(p.x,p.z),dd=d(p.x,p.z);
      // villagers come first; a visitor close by, or one swinging in its face, takes its attention
      consider('p',i,p.x,p.z,L?32:dd<4.5?-3:14)});
    const someoneOut=S.folks.some(outside);
    if(!someoneOut||bs>=25){
      let hb=1e9,h=-1;
      HOUSES.forEach((H,i)=>{if(!occupants(i).length)return;const s=d(H.door.x,H.door.z)+(guard(i)>=0?40:0);if(s<hb){hb=s;h=i}});
      if(h>=0){
        const playerNear=best&&best.k==='p'&&!lit(best.x,best.z)&&d(best.x,best.z)<9;
        if(!playerNear&&(hb<40||bs>=25))return {k:'h',i:h,x:HOUSES[h].door.x,z:HOUSES[h].door.z};
      }
    }
    return best;
  }
  const speedNow=(far)=>{const n=legsOf(th.mask);return far?(n===2?SPEED.prowl:n===1?3.8:3):(n===2?SPEED.both:n===1?SPEED.one:SPEED.none)};
  function gutter(i){const l=S.lamps[i];l.lit=false;l.on=0;l.cool=LAMP.relight;l.siege=0;emit({k:'gutter',i})}
  // circle the rim of lamp i, flinching; long enough and it screams the flame out
  function circle(i,dt,limit){
    const [lx,lz]=LAMPS[i],a=Math.atan2(th.x-lx,th.z-lz),d=Math.hypot(th.x-lx,th.z-lz),R=LAMP.r+0.55;
    if(d>R+1.6){go(th,lx+Math.sin(a)*R,lz+Math.cos(a)*R,speedNow(false),dt,pools(),0.6);return}
    const na=a+dt*speedNow(true)/R*0.7;
    go(th,lx+Math.sin(na)*R,lz+Math.cos(na)*R,speedNow(true),dt,null,0.6);
    th.f=Math.atan2(lx-th.x,lz-th.z);
    th.prey+=dt;
    if(th.prey>=limit){th.lamp=i;th.prey=0;set('scream');emit({k:'scream'})}
  }
  function thing(dt,players){
    if(th.st==='dead'||th.st==='none')return;
    th.t+=dt;
    // light lit under it: it recoils out of the pool
    const over=lampOver(th.x,th.z,0.1);
    if(over>=0&&!hidden()&&th.st!=='flee'&&th.st!=='emerge'&&th.st!=='flinch'){th.lamp=over;th.atk=0;th.pound=0;release();set('flinch')}
    switch(th.st){
    case 'emerge':if(th.t>=FLEE.emerge)set('hunt');break;
    case 'flee':{
      const s=SPAWNS[th.spawn];go(th,s[0],s[1],SPEED.flee*(legsOf(th.mask)===2?1:0.75),dt,null,0.6);
      if(th.t>=FLEE.run)set('away');break;}
    case 'away':if(th.t>=FLEE.away){
      const r=th.raid&&raid(players);
      if(r)th.spawn=spawnBy(r,players);
      const s=SPAWNS[th.spawn];th.x=s[0];th.z=s[1];th.f=Math.atan2(-th.x,-20-th.z);set('emerge');emit({k:'emerge'})}break;
    case 'flinch':{
      const l=LAMPS[th.lamp]||LAMPS[0],dx=th.x-l[0],dz=th.z-l[1],d=Math.hypot(dx,dz)||1;
      if(d<LAMP.r+0.6){const sp=Math.max(5,speedNow(false));th.x+=(d<0.1?1:dx/d)*sp*dt;th.z+=(d<0.1?0:dz/d)*sp*dt;pushOut(th,0.6)}
      th.f=Math.atan2(-dx,-dz);
      if(th.t>=1.1)set('hunt');break;}
    case 'scream':if(th.t>=1.4){if(th.lamp>=0&&S.lamps[th.lamp].lit)gutter(th.lamp);set('hunt')}break;
    case 'lure':{
      go(th,0,-33.5,speedNow(false)*0.8,dt,pools(),0.6);
      if(S.t-S.bellT>8)set('hunt');
      // anyone it blunders into on the way
      for(let i=0;i<players.length;i++){const p=players[i];if(p.alive!==false&&!lit(p.x,p.z)&&Math.hypot(p.x-th.x,p.z-th.z)<4){set('hunt');break}}
      break;}
    case 'attack':{
      const was=th.atk;th.atk+=dt;
      if(th.atk<0.3){const v=victim(players);if(v)th.f=Math.atan2(v.x-th.x,v.z-th.z)}   // then the blow is committed
      else if(th.atk>ATTACK.wind-0.2&&th.atk<ATTACK.wind+0.06){   // then it throws itself the last of the way
        const v=victim(players),lunge=!legsOf(th.mask)||!armsOf(th.mask)?5.5:3;
        if(!v||Math.hypot(v.x-th.x,v.z-th.z)>1.1){th.x+=Math.sin(th.f)*lunge*dt;th.z+=Math.cos(th.f)*lunge*dt;pushOut(th,0.6)}
      }
      if(was<ATTACK.wind&&th.atk>=ATTACK.wind){
        emit({k:'strike'});
        landed=players.findIndex(p=>p.alive!==false&&!inChapel(p.x,p.z)&&strikeHits(th,p.x,p.z));
        const f=th.tk==='v'&&S.folks[th.ti];
        if(f&&(f.st==='cower')&&strikeHits(th,f.x,f.z)){f.st='caught';th.raid=false;emit({k:'take',v:f.i,x:f.x,z:f.z})}
      }
      if(th.atk>=ATTACK.wind+ATTACK.strike){
        release();
        if(landed>=0&&!followed){followed=true;th.tk='p';th.ti=landed;th.atk=-ATTACK.again;landed=-1;emit({k:'attack'})}
        else set('recover');
      }
      break;}
    case 'recover':if(th.t>=ATTACK.recover){th.atk=0;set('hunt')}break;
    case 'take':if(th.t>=TAKE)set('hunt');break;
    case 'pound':{
      const h=th.ti,H=HOUSES[h];
      if(!occupants(h).length||guard(h)>=0){th.pound=0;set('hunt');break}
      // someone steps up to it: it turns
      let turned=false;
      for(const p of players)if(p.alive!==false&&!lit(p.x,p.z)&&Math.hypot(p.x-th.x,p.z-th.z)<(th.raid?RAID.turn:3.2))turned=true;
      if(S.folks.some(f=>outside(f)&&!lit(f.x,f.z)&&Math.hypot(f.x-th.x,f.z-th.z)<5))turned=true;
      if(turned){set('hunt');break}
      th.f=Math.atan2(H.x-th.x,H.z-th.z);th.pound+=dt;
      if(Math.floor(th.pound/1.5)!==Math.floor((th.pound-dt)/1.5))emit({k:'pound',i:h});
      if(th.pound>=(th.raid?RAID.pound:POUND)){
        const v=occupants(h)[0];v.st='caught';v.x=H.door.x;v.z=H.door.z+0.4;th.raid=false;
        th.pound=0;set('take');emit({k:'take',v:v.i,x:v.x,z:v.z});
      }
      break;}
    case 'circle':{
      const t=pick(players);
      if(!t){set('hunt');break}
      th.tk=t.k;th.ti=t.i;
      let lamp=-1,limit=LAMP.prey;
      if(t.k==='h'){lamp=guard(t.i);limit=LAMP.siege}
      else lamp=lampOver(t.x,t.z);
      if(lamp<0){set('hunt');break}
      circle(lamp,dt,limit);
      break;}
    default:{   // hunt
      const t=pick(players);
      if(!t){th.prey=0;go(th,0,-28,speedNow(true),dt,pools(),0.6);break}
      th.tk=t.k;th.ti=t.i;
      if(t.k==='h'){
        const g=guard(t.i);
        if(g>=0){th.lamp=g;if(Math.hypot(th.x-LAMPS[g][0],th.z-LAMPS[g][1])<LAMP.r+2.5){set('circle');break}
          go(th,LAMPS[g][0],LAMPS[g][1],speedNow(true),dt,pools(),0.6);break}
        const d=go(th,t.x,t.z,speedNow(false),dt,pools(),0.6);
        if(d<0.7){th.pound=Math.max(th.pound,0);set('pound')}
        break;
      }
      const li=lampOver(t.x,t.z);
      if(li>=0){if(Math.hypot(th.x-LAMPS[li][0],th.z-LAMPS[li][1])<LAMP.r+2.5){set('circle');break}
        go(th,t.x,t.z,speedNow(false),dt,pools(),0.6);break}
      if(inChapel(t.x,t.z)){go(th,0,-34.8,speedNow(true),dt,pools(),0.6);th.f=Math.atan2(t.x-th.x,t.z-th.z);break}
      const d=Math.hypot(t.x-th.x,t.z-th.z);
      th.prey=Math.max(0,th.prey-dt*0.4);
      if(d<(armsOf(th.mask)?ATTACK.start:ATTACK.bite+0.4)&&th.t>0.25&&clearLine(th.x,th.z,t.x,t.z)){
        th.atk=0;followed=false;th.f=Math.atan2(t.x-th.x,t.z-th.z);set('attack');
        if(t.k==='v'){S.folks[t.i].st='cower';S.folks[t.i].moving=false}
        emit({k:'attack'});break;
      }
      go(th,t.x,t.z,speedNow(d>13&&!th.raid),dt,pools(),0.6);   // no prowling on a raid
    }}
  }
  const victim=players=>th.tk==='v'?S.folks[th.ti]:th.tk==='p'?players[th.ti]:null;
  // whoever was cowering gets to run again
  function release(){for(const f of S.folks)if(f.st==='cower'){f.st='home';f.path=null}}

  S.step=(dt,players=[],onEvent)=>{
    emit=onEvent||(()=>{});
    const n=Math.max(1,Math.ceil(dt/0.05)),h=dt/n;
    for(let k=0;k<n;k++){
      S.t+=h;
      S.lamps.forEach((l,i)=>{
        if(l.cool>0)l.cool=Math.max(0,l.cool-h);
        if(l.on&&!l.lit){l.on+=h;if(l.on>=LAMP.light){l.lit=true;l.on=1;
          if(th.st==='pound'&&guard(th.ti)===i){th.pound=0;th.lamp=i;set('flinch')}}}
      });
      if(!S.night&&S.t>=NIGHT_AT&&th.st!=='dead'){
        S.night=true;
        let best=0,bs=-1e9;
        SPAWNS.forEach((s,i)=>{let m=60;for(const p of players)m=Math.min(m,Math.hypot(s[0]-p.x,s[1]-p.z));const v=m+rnd()*3;if(v>bs){bs=v;best=i}});
        // the first time it comes for whoever dawdled, if no blade is beside them
        const prey=exposed(players);th.raid=!!prey;
        if(prey)best=spawnBy(prey,players);
        th.spawn=best;th.x=SPAWNS[best][0];th.z=SPAWNS[best][1];th.f=Math.atan2(-th.x,-20-th.z);set('emerge',-1.4);emit({k:'emerge'});
      }
      thing(h,players);
      if(th.st!=='attack')release();
      for(const f of S.folks)folk(f,h);
    }
    emit=()=>{};
  };
  // S.act emits through the same hook as the last step
  const act=S.act;S.act=(kind,data,pose,id,onEvent)=>{const keep=emit;if(onEvent)emit=onEvent;try{return act(kind,data,pose,id)}finally{emit=keep}};

  /* ---- snapshots: enough to watch, to follow, or to take over as the new lead ---- */
  const FS=['work','walk','chat','home','in','shelter','caught','cheer','cower'];
  const TS=['none','emerge','hunt','attack','recover','circle','scream','pound','take','flinch','lure','flee','away','dead'];
  const r2=v=>Math.round(v*100)/100;
  S.save=()=>({t:r2(S.t),n:S.night?1:0,bt:r2(S.bellT),dt:r2(S.deadT),cu:S.cuts,dead:th.st==='dead'?1:0,
    la:S.lamps.map(l=>[l.lit?1:0,r2(l.on),r2(l.cool)]),
    fo:S.folks.map(f=>[r2(f.x),r2(f.z),r2(f.f),FS.indexOf(f.st),f.moving?1:0]),
    th:[r2(th.x),r2(th.z),r2(th.f),TS.indexOf(th.st),r2(th.t),th.mask,th.tk,th.ti,r2(th.atk),r2(th.prey),r2(th.pound),th.spawn,th.lamp,th.raid?1:0]});
  const num=v=>Number.isFinite(v)?v:0,xz=(v,a,b)=>clamp(num(v),a,b);
  S.load=q=>{
    if(!q||!Number.isFinite(q.t)||!Array.isArray(q.th)||!Array.isArray(q.fo)||!Array.isArray(q.la))return false;
    S.t=q.t;S.night=!!q.n;S.bellT=num(q.bt);S.deadT=num(q.dt);S.cuts=q.cu|0;
    S.lamps.forEach((l,i)=>{const a=q.la[i];if(!Array.isArray(a))return;l.lit=!!a[0];l.on=num(a[1]);l.cool=num(a[2])});
    S.folks.forEach((f,i)=>{const a=q.fo[i];if(!Array.isArray(a))return;
      f.x=xz(a[0],-24,24);f.z=xz(a[1],-50,6);f.f=num(a[2]);f.st=FS[a[3]]||f.st;f.moving=!!a[4];f.path=null;
      if(f.st==='walk'&&!f.sp)f.sp=SPOTS[f.i][0]});
    const a=q.th;
    th.x=xz(a[0],-24,24);th.z=xz(a[1],-50,6);th.f=num(a[2]);th.st=TS[a[3]]||'none';th.t=num(a[4]);th.mask=a[5]&15;
    th.tk=['v','p','h'].includes(a[6])?a[6]:'';th.ti=a[7]|0;th.atk=num(a[8]);th.prey=num(a[9]);th.pound=num(a[10]);th.spawn=clamp(a[11]|0,0,SPAWNS.length-1);th.lamp=clamp(a[12]|0,-1,5);th.raid=!!a[13];th.path=null;
    return true;
  };
  return S;
}
