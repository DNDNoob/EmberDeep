// Sitting down in Aritor: every bench, stool, chair and settle the city draws, found from the plan and the floor plans, and the small state of
// being on one. Pure: no DOM, no THREE (tools/aritor_sit_test.mjs runs it in node). room.js hands it the walker's body and the camera's position.
// While seated the body is moved to the seat (so others see you there) and nothing steps it; standing puts it back where you stood.
import {storePlan,storeToWorld} from './stores.js';
import {homePlan,lotToWorld} from './homes.js';
import {toWorld} from './plan.js';
import {smoothstep} from '../lib/math.js';

export const EYE_SEATED=1.15,REACH=1.9;
const CELL=8,STALE=10,BEAT=3,TIME=0.55;   // hash cell (m); a party member's claim lapses; how often ours is sent; seconds down or up
const TABLES=new Set(['table','round','bar','counter','desk','island','bigtable','smalltable','kitchentable']);
// seat heights over the floor, as the models have them
const STORE_SEATS={stool:0.49,bench:0.49,settle:0.5,booth:0.54,nook:0.5,outseat:0,barberchair:0.52,waitbench:0.52},HOME_SEATS={stool:0.48,chair:0.52,armchair:0.47,bench:0.47};
const turned=s=>s==='settle'||s==='chair'||s==='armchair'||s==='nook'||s==='barberchair';   // these have a back: they face the way they were put

// the seats among a floor plan's items, in that plan's frame: {a,b (where), dx,dz (which way the sitter looks), h, kind}
export function itemSeats(items,heights){
  const out=[],tables=items.filter(t=>TABLES.has(t.k??t.kind));
  for(const it of items){
    const kind=it.k??it.kind;if(!(kind in heights))continue;
    const L=it.L??it.w,D=it.D??it.d,c=Math.cos(it.yaw||0),n=Math.sin(it.yaw||0),at=(a,b)=>[it.x+a*c+b*n,it.z-a*n+b*c];
    const add=(a,b,dx,dz)=>{const [x,z]=at(a,b);out.push({x,z,dx,dz,h:heights[kind],kind})};
    const front=[-n,-c];
    if(kind==='booth'){for(const q of [-1,1])for(const e of [-0.36,0.36])add(e,q*(D/2-0.22),n*-q,c*-q);continue}
    const alongZ=D>L,len=Math.max(L,D),places=kind!=='armchair'&&kind!=='nook'&&len>=1?[-len/4,len/4]:[kind==='nook'?-0.18:0];
    for(const p of places){
      const a=alongZ?0:p,b=alongZ?p:0,[x,z]=at(a,b);let [dx,dz]=front;
      if(!turned(kind)&&kind!=='outseat'){
        let best=null,bd=0.75;for(const t of tables){const w=(t.w??t.L)/2,d=(t.d??t.D)/2,q=Math.hypot(Math.max(0,Math.abs(x-t.x)-w),Math.max(0,Math.abs(z-t.z)-d));if(q<bd){bd=q;best=t}}
        if(best){const tx=best.x-x,tz=best.z-z;
          if(kind==='bench'){const ax=alongZ?c:n,az=alongZ?-n:c,s=Math.sign(tx*ax+tz*az)||1;dx=ax*s;dz=az*s}   // square to the bench
          else{const l=Math.hypot(tx,tz)||1;dx=tx/l;dz=tz/l}}
      }
      add(a,b,dx,dz);
    }
  }
  return out;
}

export function createSeats(P,{walk,homes=null,taken=null,send=null,afloat=null}={}){   // afloat() -> seats that go about (ferry-ride.js), kept where they are by their owner
  const cells=new Map(),keys=new Set(),storeCells=new Map(),done=new Set(),homeSeats=new WeakMap(),remote=new Map();
  const cell=(x,z)=>Math.floor(x/CELL)*65536+Math.floor(z/CELL);
  const file=(map,x,z,o)=>{const k=cell(x,z);(map.get(k)||map.set(k,[]).get(k)).push(o)};
  const ground=(x,z)=>walk.ground(x,z);
  const seat=(kind,x,z,y,h,wx,wz)=>({key:x.toFixed(2)+','+z.toFixed(2),kind,x,z,y,h,yaw:Math.atan2(wx,-wz)});
  const add=s=>{if(keys.has(s.key))return;keys.add(s.key);file(cells,s.x,s.z,s)};
  // ---- out of doors: the plan's benches, the gardens', the statue's ring, the curios
  const benches=(o,y,kind)=>{for(const e of [-0.45,0.45]){const [x,z]=toWorld(o,e,0);add(seat(kind,x,z,y??ground(x,z),0.52,-Math.sin(o.yaw),-Math.cos(o.yaw)))}};
  for(const list of P.props)for(const p of list||[]){
    if(p.kind==='bench')benches(p,p.y,'bench');
    else if(p.kind==='seat')add(seat('seat',p.x,p.z,p.y??ground(p.x,p.z),p.h??0.5,-Math.sin(p.yaw||0),-Math.cos(p.yaw||0)));   // anything else that wants one: stands alone, faces -z
  }
  for(const s of P.seats||[])add(seat('civic seat',s.x,s.z,s.y,s.seat??0.47,-Math.sin(s.yaw),-Math.cos(s.yaw)));   // in the civic buildings (civic/layout.js)
  for(const g of P.garden||[])if(g.kind==='bench')benches(g,g.y,'garden bench');
  for(const p of P.places)if(p.id==='square')for(let i=1;i<8;i+=2){const a=i*Math.PI/4,[x,z]=toWorld(p,Math.cos(a)*14,Math.sin(a)*14);benches({x,z,yaw:(p.yaw||0)-a-Math.PI/2},p.y,'square bench')}
  for(const c of P.curios||[]){
    const at=(lx,lz,h,fx,fz,kind)=>{const [x,z]=toWorld(c,lx,lz),co=Math.cos(c.yaw),si=Math.sin(c.yaw);add(seat(kind,x,z,c.y??ground(x,z),h,fx*co+fz*si,-fx*si+fz*co))};
    if(c.kind==='gametable')for(const s of [-1,1])at(0,s*1.05,0.5,0,-s,'game stool');
    if(c.kind==='puppets')for(const [bx,bz] of [[-1.2,-2.2],[1.2,-2.2],[0,-3.1]])for(const e of [-0.42,0.42])at(bx+e,bz,0.42,0,1,'puppet bench');
  }
  // ---- stores and taverns: each one's floor plan is read the first time somebody comes near
  for(const s of P.stores||[])file(storeCells,s.x,s.z,s);
  const openStore=s=>{if(done.has(s))return;done.add(s);
    for(const q of itemSeats(storePlan(s).items,STORE_SEATS)){
      const [x,z]=storeToWorld(s,q.x,q.z),c=Math.cos(s.yaw),n=Math.sin(s.yaw);let y=s.floorY,h=q.h;
      if(q.kind==='outseat'){y=ground(x,z);h=s.floorY-0.05-y;if(h<0.25||h>0.75)continue}
      add(seat(q.kind,x,z,y,h,q.dx*c+q.dz*n,-q.dx*n+q.dz*c));
    }};
  // ---- homes: only the open ones have a floor to sit over
  const inHome=h=>{let L=homeSeats.get(h);if(!L){const c=Math.cos(h.yaw),n=Math.sin(h.yaw);
    L=itemSeats(homePlan(h).items,HOME_SEATS).map(q=>{const [x,z]=lotToWorld(h,q.x,q.z);return seat('home '+q.kind,x,z,h.floorY,q.h,q.dx*c+q.dz*n,-q.dx*n+q.dz*c)});homeSeats.set(h,L)}return L};
  const around=(x,z,out=[])=>{
    for(let i=-4;i<=4;i++)for(let j=-4;j<=4;j++)for(const s of storeCells.get(cell(x+i*CELL,z+j*CELL))||[])if(Math.hypot(s.x-x,s.z-z)<Math.hypot(s.w,s.d)/2+REACH+1)openStore(s);
    for(let i=-1;i<=1;i++)for(let j=-1;j<=1;j++)for(const s of cells.get(cell(x+i*CELL,z+j*CELL))||[])if(Math.abs(s.x-x)<CELL&&Math.abs(s.z-z)<CELL)out.push(s);
    for(const e of homes?.made.values()||[])if(Math.abs(e.h.x-x)<16&&Math.abs(e.h.z-z)<16)out.push(...inHome(e.h));
    for(const s of afloat?.()||[])if(Math.abs(s.x-x)<CELL&&Math.abs(s.z-z)<CELL)out.push(s);
    return out;
  };

  let on=null,exit=null,k=0,last=null,beat=0,label=null;
  const claimed=(x,z,r=0.5)=>{for(const {x:a,z:c,on:s} of remote.values())if(Math.hypot((s?s.x:a)-x,(s?s.z:c)-z)<r)return true;return false};
  // nothing taller than a table between, and the same roof over both
  const reach=(x,z,s)=>{
    if((P.storeAt?.(x,z)||null)!==(P.storeAt?.(s.x,s.z)||null)||(homes?.at(x,z)||null)!==(homes?.at(s.x,s.z)||null))return false;
    const dx=s.x-x,dz=s.z-z,d=Math.hypot(dx,dz);for(let t=0.2;t<d-0.65;t+=0.2)if(walk.blocked(x+dx*t/d,z+dz*t/d,s.y+1.2,0.02))return false;return true;
  };
  const api={
    around,
    get seat(){return on},get k(){return smoothstep(0,1,k)},get moving(){return k>0&&k<1},
    // the seat in front of somebody standing at (x,z) looking (fx,fz): close, looked at, free
    near(x,z,fx,fz,pitch=0,at){
      if(on||pitch>0.35)return null;let best=null,bs=0;const foot=at??ground(x,z);
      for(const s of around(x,z)){
        if(s.cab!==undefined)continue;   // a carriage's seats are taken by boarding (carriage-ride.js)
        const dx=s.x-x,dz=s.z-z,d=Math.hypot(dx,dz);if(d>REACH||Math.abs(s.y-foot)>0.9)continue;
        const look=d<0.05?1:(dx*fx+dz*fz)/d;if(look<0.8)continue;
        const score=look-d*0.12;if(score>bs&&!claimed(s.x,s.z)&&!taken?.(s.x,s.z)&&reach(x,z,s)){bs=score;best=s}
      }
      return best;
    },
    // somebody (the townspeople's drawing) asking whether a place is held
    reserved:(x,z)=>!!on&&Math.hypot(on.x-x,on.z-z)<0.6||claimed(x,z,0.6),
    sit(s,b){
      if(on||claimed(s.x,s.z))return false;
      exit={x:b.x,y:b.y,z:b.z};on=last=s;beat=0;Object.assign(b,{x:s.x,z:s.z,y:s.y,vx:0,vz:0,vy:0,crouchBlend:0});send?.(s.key,s);return true;
    },
    // up again, to where you stood, or the nearest free ground if something has come to be there
    stand(b){
      if(!on)return;const floor=(x,z)=>walk.ground(x,z,exit.y),free=(x,z)=>!walk.blocked(x,z,floor(x,z))&&walk.inside(x,z);let {x,z}=exit;
      if(!free(x,z))search:for(let r=0.3;r<6;r+=0.3)for(let i=0;i<16;i++){const a=i*Math.PI/8,px=exit.x+Math.sin(a)*r,pz=exit.z+Math.cos(a)*r;if(free(px,pz)&&Math.abs(floor(px,pz)-floor(exit.x,exit.z))<0.6){x=px;z=pz;break search}}
      Object.assign(b,{x,z,y:floor(x,z),vx:0,vz:0,vy:0});exit={x,y:b.y,z};on=null;send?.(null);
    },
    // what one sits on has gone on: so has the place one would stand up in
    moved(x,z,y){if(exit){exit.x=x;exit.z=z;exit.y=y}},
    // gone somewhere else altogether (a teleport): forget the seat
    drop(){if(on)send?.(null);on=last=null;exit=null;k=0},
    update(dt){
      k=Math.max(0,Math.min(1,k+(on?dt:-dt)/TIME));
      if(on&&send&&(beat+=dt)>BEAT){beat=0;send(on.key,on)}
      for(const [id,q] of remote)if((q.left-=dt)<=0)remote.delete(id);
    },
    // p: the standing camera's position, turned into the seated one by how far down we are
    view(p){
      if(!k||!last)return false;const t=smoothstep(0,1,k);
      p.x+=(last.x-exit.x)*(on?t-1:t);p.z+=(last.z-exit.z)*(on?t-1:t);p.y+=(last.y+EYE_SEATED-p.y)*t;return true;
    },
    // a party member took (seat:{x,z}) or left (null) a seat
    remote(id,q){if(q&&Number.isFinite(q.x)&&Number.isFinite(q.z))remote.set(id,{x:q.x,z:q.z,left:STALE,on:Array.isArray(q.fb)?(afloat?.()||[]).find(s=>s.fb[0]===q.fb[0]&&s.fb[1]===q.fb[1]):null});else remote.delete(id)},
    takenBy:(x,z)=>claimed(x,z,0.35),
  };
  return api;
}
