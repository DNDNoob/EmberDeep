// The log cabin's inside: the seeded house plan, the space players walk, the self-closing passages and the hunting Rootwalker.
// Pure (no three meshes, no DOM). Everything is cabin-local; the models are in src/assets/cabin*.js, whose sizes are read from their tables.
import {CABIN} from './assets/cabin.js';
import {CABIN_PROPS,TRAPDOOR,HATCH} from './assets/cabin-rooms.js';
import {mulberry32} from './lib/rng.js';
import {clamp,lerp} from './lib/math.js';
import {spotted} from './room-mobs.js';

export const BODY=0.3,BEAST=0.55,HEIGHT=3,CELLAR_Y=-3;
export const KEEP_OPEN=1.6,SHUT_AFTER=2.2,REACH=2.3;
export const STRIKE={time:0.72,from:0.28,to:0.62,reach:1.9,start:1.5};
// LINGER: how long someone may stay in a new room before the beast may break in on them; SMASH: a passage with nobody new behind it
const OUTSIDE=11,BREACH=1.2,SMASH=3.4,LINGER=9.6,RECOIL=4;

/* ---------------------------------------------------------------- geometry on a wall: (lx along the wall, lz into the room), the models' own frame */
const RY={n:0,s:Math.PI,w:Math.PI/2,e:-Math.PI/2};
const AXIS={n:[1,0,0,1],s:[-1,0,0,-1],w:[0,-1,1,0],e:[0,1,-1,0]};   // lx -> (x,z), lz -> (x,z)
const OPPOSITE={n:'s',s:'n',e:'w',w:'e'};
function wp(side,ox,oz,lx,lz){const a=AXIS[side];return {x:ox+a[0]*lx+a[2]*lz,z:oz+a[1]*lx+a[3]*lz}}
function wr(side,ox,oz,x0,x1,z0,z1){
  const p=wp(side,ox,oz,x0,z0),q=wp(side,ox,oz,x1,z1);
  return [Math.min(p.x,q.x),Math.max(p.x,q.x),Math.min(p.z,q.z),Math.max(p.z,q.z)];
}
const hits=(a,b,m=0)=>a[0]<b[1]+m-1e-6&&a[1]>b[0]-m+1e-6&&a[2]<b[3]+m-1e-6&&a[3]>b[2]-m+1e-6;
const inside=(r,x,z,m=0)=>x>=r[0]-m&&x<=r[1]+m&&z>=r[2]-m&&z<=r[3]+m;
// s runs out of room a through the wall into the passage, t across it
function local(link,x,z){
  const a=AXIS[link.side],dx=x-link.x,dz=z-link.z;
  return {s:-(dx*a[2]+dz*a[3]),t:dx*a[0]+dz*a[1]};
}

// half width, depth, the spot to aim at (the passage model's userData.trigger) and the side pieces that stay once it is open
const PASS={
  bookcase:{half:.77,d:.3,trig:[.15,1.36,.3]},
  clock:{half:.77,d:.3,trig:[0,1,.28]},
  wardrobe:{half:.82,d:.62,trig:[0,1.12,.62],sides:[.675,.78]},
  fireplace:{half:1,d:.55,trig:[.78,1.78,.34],sides:[.6,1]},
  painting:{half:.73,d:.18,trig:[.62,1.15,.16]},
  panel:{half:1.02,d:.14,trig:[.93,1.5,.18]},
  trapdoor:{half:1,d:0,trig:[.72,.04,2.2]},
};
const DECOY={bookcase:[.77,.3],clock:[.77,.3],wardrobe:[.82,.62],painting:[.73,.18],fireplace:[1,.55],door:[.78,.2]};
const DECOY_TRIG={bookcase:[.15,1.36,.3],clock:[0,1,.28],wardrobe:[0,1.12,.62],painting:[0,1.15,.16],fireplace:[.78,1.78,.34],door:[0,1.1,.15]};
const HIDING=['bookcase','clock','wardrobe','fireplace','painting','panel'];

/* ---------------------------------------------------------------- the plan */
// [column, row] per room on a loose grid (row 0 is the parlor's, rows go back toward -z); the parlor is first, the cellar last
const LAYOUTS=[
  {at:[[0,0],[0,1],[1,1],[0,2],[1,2],[1,3],[0,3]],links:[[0,1],[1,2],[1,3],[2,4],[3,4],[4,5],[5,6]]},
  {at:[[0,0],[0,1],[-1,1],[0,2],[-1,2],[-1,3],[0,3],[1,3]],links:[[0,1],[1,2],[1,3],[2,4],[3,4],[4,5],[5,6],[6,7]]},
  {at:[[0,0],[-1,0],[-1,1],[0,1],[-1,2],[0,2],[1,2],[1,1]],links:[[0,1],[1,2],[2,3],[2,4],[3,5],[4,5],[5,6],[6,7]]},
  {at:[[0,0],[1,0],[1,1],[0,1],[1,2],[0,2],[-1,2]],links:[[0,1],[1,2],[2,3],[2,4],[3,5],[4,5],[5,6]]},
  {at:[[0,0],[0,1],[1,1],[1,2],[1,3],[0,3],[0,2],[-1,3]],links:[[0,1],[1,2],[2,3],[3,4],[4,5],[3,6],[6,5],[5,7]]},
];
const WALLED={
  parlor:['sideboard','coatrack','piano','bookshelf'],kitchen:['stove','dresser','shelf-jars','barrels'],
  study:['desk','bookshelf','trunk','sideboard'],bedroom:['bed','dresser','trunk','coatrack'],nursery:['cot','dresser','trunk','bookshelf'],
  trophy:['sideboard','coatrack','trunk','bookshelf'],workshop:['workbench','shelf-jars','crates','barrels'],
  attic:['crates','trunk','coatrack','bed'],cellar:['barrels','crates','shelf-jars','trunk'],
};
const MIDDLE={
  parlor:['table','armchair'],kitchen:['table','washstand'],study:['armchair','table'],bedroom:['rocker','washstand'],
  nursery:['rocking-horse','dollhouse'],trophy:['mount-bear','armchair'],workshop:['table','stool-pile'],
  attic:['stool-pile','rocking-horse','rocker'],cellar:['root-heap'],
};

function shuffle(R,list){const a=[...list];for(let i=a.length-1;i>0;i--){const j=R()*(i+1)|0;[a[i],a[j]]=[a[j],a[i]]}return a}
const between=(R,a,b)=>a+R()*(b-a);
const cm=v=>Math.round(v*100)/100;

function placeRooms(R,layout,mirror){
  const col={0:{w:8.36,x:0}},front=-CABIN.wall,rows=[{d:front-(-7.28),z1:front}];
  for(const s of [-1,1]){const w=between(R,7,8.2);col[s]={w,x:s*(4.18+between(R,1.6,1.9)+w/2)}}
  for(let i=1;i<4;i++){
    const d=between(R,6.4,7.2),prev=rows[i-1];
    rows.push({d,z1:prev.z1-prev.d-between(R,1.6,1.9)});
  }
  const kinds=shuffle(R,['kitchen','study','bedroom','nursery','trophy','workshop','attic']),n=layout.at.length;
  return layout.at.map(([c,r],id)=>{
    const C=col[mirror?-c:c],row=rows[r],cellar=id===n-1;
    let x0=-4.18,x1=4.18,z0=-7.28,z1=front;
    if(id){
      const w=cm(clamp(between(R,C.w-1,C.w),6,8.4)),d=cm(clamp(between(R,row.d-1,row.d),5.6,7.4)),mz=row.z1-row.d/2;
      x0=cm(C.x-w/2);x1=cm(x0+w);z0=cm(mz-d/2);z1=cm(Math.min(front,z0+d));
    }
    const y=cellar?CELLAR_Y:0;
    return {id,kind:id===0?'parlor':cellar?'cellar':kinds[id-1],x0,x1,z0,z1,y,h:HEIGHT,props:[],decoys:[],lights:[]};
  });
}

// the two walls that face each other across the gap from room a to room b
function facing(a,b){
  if(b.x0>=a.x1)return {side:'e',len:b.x0-a.x1};
  if(b.x1<=a.x0)return {side:'w',len:a.x0-b.x1};
  return b.z1<=a.z0?{side:'n',len:a.z0-b.z1}:{side:'s',len:b.z0-a.z1};
}

function makeLink(R,plan,id,a,b,type){
  const A=plan.rooms[a],B=plan.rooms[b];
  let {side,len}=facing(A,B);
  if(type==='trapdoor'){   // the cellar is a dead end, so it can be drawn up to the length the stair wants
    const want=cm(between(R,1.5,1.8)),a2=AXIS[side],move=len-want;
    B.x0=cm(B.x0+a2[2]*move);B.x1=cm(B.x1+a2[2]*move);B.z0=cm(B.z0+a2[3]*move);B.z1=cm(B.z1+a2[3]*move);
    len=want;
  }
  const P=PASS[type],ns=side==='n'||side==='s';
  const lo=Math.max(ns?A.x0:A.z0,ns?B.x0:B.z0),hi=Math.min(ns?A.x1:A.z1,ns?B.x1:B.z1);
  let at=between(R,lo+1.75,hi-1.75);
  if(a===0){   // clear of the parlor's side windows; the hearth stands where the chimney does
    if(side==='w')at=type==='fireplace'?-5.3:-1.75;
    else if(side==='e')at=R()<.5?-5.5:-1.75;
    else at=between(R,-2.2,2.2);
  }
  at=cm(at);len=cm(len);
  const x=ns?at:side==='e'?A.x1:A.x0,z=ns?(side==='n'?A.z0:A.z1):at;
  const o=wp(side,x,z,0,-len),far={x:cm(o.x),z:cm(o.z),side:OPPOSITE[side],ry:RY[OPPOSITE[side]]};
  const t=wp(side,x,z,P.trig[0],P.trig[2]),stair=type==='trapdoor';
  return {id,a,b,type,side,ry:RY[side],x,z,len,width:1.2,low:type==='fireplace',far,
    trigger:{x:t.x,y:A.y+P.trig[1],z:t.z},back:{x,y:stair?-.8:type==='fireplace'?.7:1.2,z}};
}

// floor footprints of the hiding furniture and of the clear way up to it, both sides of one link
function linkZones(plan,l){
  const P=PASS[l.type];
  if(l.type==='trapdoor')return [
    {room:l.a,solid:wr(l.side,l.x,l.z,-1,1,0,TRAPDOOR.front),clear:wr(l.side,l.x,l.z,-1,1,0,TRAPDOOR.front+1.3),stand:wp(l.side,l.x,l.z,0,TRAPDOOR.front+.65)},
    {room:l.b,clear:wr(l.far.side,l.far.x,l.far.z,-.85,.85,0,1.4),stand:wp(l.far.side,l.far.x,l.far.z,0,.75)}];
  const half=Math.max(.85,P.half);
  return [
    {room:l.a,solid:wr(l.side,l.x,l.z,-P.half,P.half,0,P.d),clear:wr(l.side,l.x,l.z,-half,half,0,P.d+1.3),stand:wp(l.side,l.x,l.z,0,P.d+.65)},
    {room:l.b,clear:wr(l.far.side,l.far.x,l.far.z,-.85,.85,0,1.4),stand:wp(l.far.side,l.far.x,l.far.z,0,.75)}];
}

// a free stretch of wall for something half*2 wide and d deep
function wallSlot(R,room,half,d,taken,keep,sides=['n','e','w','s']){
  if(room.id===0)sides=sides.filter(s=>s!=='s');
  for(let i=0;i<40;i++){
    const side=sides[R()*sides.length|0],ns=side==='n'||side==='s';
    const lo=(ns?room.x0:room.z0)+half+.08,hi=(ns?room.x1:room.z1)-half-.08;if(hi<lo)continue;
    const at=cm(between(R,lo,hi));
    const x=ns?at:side==='e'?room.x1:room.x0,z=ns?(side==='n'?room.z0:room.z1):at,box=wr(side,x,z,-half,half,0,d);
    if(taken.some(o=>hits(box,o,.04))||keep.some(o=>hits(box,o)))continue;
    return {side,x,z,ry:RY[side],box};
  }
}

function furnish(R,plan,path){
  const real=new Set(plan.links.map(l=>l.type));
  for(const room of plan.rooms){
    const taken=[],keep=[],cellar=room.id===plan.rooms.length-1;
    for(const l of plan.links)for(const z of linkZones(plan,l))if(z.room===room.id){if(z.solid)taken.push(z.solid);keep.push(z.clear)}
    if(room.id===0){
      keep.push([CABIN.doorX-1.1,CABIN.doorX+1.1,-2.8,-CABIN.wall]);
      if(!plan.links.some(l=>l.type==='fireplace'&&l.a===0&&l.side==='w')){   // the hearth under the chimney is always there
        const box=wr('w',room.x0,-5.3,-1,1,0,.55);
        if(taken.some(o=>hits(box,o))||keep.some(o=>hits(box,o)))return false;
        taken.push(box);room.decoys.push({type:'fireplace',side:'w',x:room.x0,z:-5.3,ry:RY.w});
      }
    }
    if(cellar){
      const stair=plan.links.find(l=>l.b===room.id),walls=['n','e','w','s'].filter(s=>s!==stair.far.side);
      const slot=wallSlot(R,room,HATCH.width/2+.27,HATCH.front,taken,keep,walls);if(!slot)return false;
      const t=wp(slot.side,slot.x,slot.z,0,.86);
      plan.exit={room:room.id,x:slot.x,z:slot.z,side:slot.side,ry:slot.ry,trigger:{x:t.x,y:room.y+2.16,z:t.z},presses:3};
      taken.push(slot.box);keep.push(wr(slot.side,slot.x,slot.z,-.95,.95,0,HATCH.front+1.3));
    }else{
      const have=room.decoys.length,want=(room.id===0?3:2)+(R()<.35?1:0);
      const like=Object.keys(DECOY).filter(t=>t!=='fireplace'&&real.has(t)),away=like.filter(t=>!plan.links.some(l=>l.type===t&&(l.a===room.id||l.b===room.id)));
      const first=shuffle(R,away.length?away:like);
      const types=[...first.slice(0,1),...shuffle(R,['bookcase','clock','wardrobe','painting','door','door'])];
      for(const type of types){
        if(room.decoys.length>=want)break;
        const [half,d]=DECOY[type],slot=wallSlot(R,room,half,d,taken,keep);
        if(!slot){if(type===first[0])return false;continue}
        taken.push(slot.box);room.decoys.push({type,side:slot.side,x:slot.x,z:slot.z,ry:slot.ry});
      }
      if(room.decoys.length<Math.max(2,have+1)||!room.decoys.some(k=>real.has(k.type)))return false;
    }
    // something in the middle to run circles around, with a beast's width of floor all about it
    let middles=0;
    for(const id of shuffle(R,MIDDLE[room.kind])){
      const P=CABIN_PROPS[id];
      for(let i=0;i<30;i++){
        const turn=R()<.5,w=turn?P.d:P.w,d=turn?P.w:P.d,m=1.2;
        const x0=room.x0+m+w/2,x1=room.x1-m-w/2,z0=room.z0+m+d/2,z1=room.z1-m-d/2;if(x1<x0||z1<z0)continue;
        const x=cm(between(R,x0,x1)),z=cm(between(R,z0,z1)),box=[x-w/2,x+w/2,z-d/2,z+d/2];
        if(taken.some(o=>hits(box,o,1.15))||keep.some(o=>hits(box,o)))continue;
        taken.push(box);room.props.push({id,x,z,ry:turn?Math.PI/2:0,w:P.w,d:P.d,h:P.h});middles++;break;
      }
      if(middles>=(room.id&&R()<.3?2:1))break;
    }
    if(!middles&&!cellar)return false;
    let wanted=2+(R()*2|0);
    for(const id of shuffle(R,WALLED[room.kind])){
      if(!wanted)break;
      const P=CABIN_PROPS[id],slot=wallSlot(R,room,P.w/2,P.d,taken,keep);if(!slot)continue;
      const c=wp(slot.side,slot.x,slot.z,0,P.d/2);
      taken.push(slot.box);room.props.push({id,x:c.x,z:c.z,ry:slot.ry,w:P.w,d:P.d,h:P.h});wanted--;
    }
    const cx=(room.x0+room.x1)/2,cz=(room.z0+room.z1)/2,y=room.y+2.35;
    room.lights=(room.x1-room.x0)*(room.z1-room.z0)>48?[[cx-1.6,y,cz],[cx+1.6,y,cz]]:[[cx,y,cz]];
  }
  return true;
}

// a beast can walk between every opening of every room, with the passages both open and shut
function walkable(plan){
  const space=createCabinSpace(plan),all=(1<<plan.links.length)-1;
  for(const room of plan.rooms){
    const stands=[];
    for(const l of plan.links)for(const z of linkZones(plan,l))if(z.room===room.id)stands.push(z.stand);
    if(plan.exit.room===room.id)stands.push(wp(plan.exit.side,plan.exit.x,plan.exit.z,0,HATCH.front+.7));
    if(room.id===0)stands.push({x:CABIN.doorX,z:-1.2});
    for(const mask of [all,0])if(!space.connected(room,stands,mask,BEAST))return false;
  }
  return true;
}

function attempt(seed,n){
  const R=mulberry32((seed>>>0)*7919+n*104729+17),which=R()*LAYOUTS.length|0,layout=LAYOUTS[which],mirror=R()<.5;
  const plan={seed,layout:which,mirror,rooms:placeRooms(R,layout,mirror),links:[],exit:null};
  const last=plan.rooms.length-1,path=route(layout.links.map(([a,b])=>({a,b})),0,last);
  const main=shuffle(R,HIDING),side=shuffle(R,HIDING);
  const types=layout.links.map(([,b])=>b===last?'trapdoor':null);
  // the parlor's only way out, on a side wall, is often the hearth itself
  const [p0,p1]=layout.links[0];
  if(facing(plan.rooms[p0],plan.rooms[p1]).side==='w'&&R()<.6){types[0]='fireplace';main.splice(main.indexOf('fireplace'),1)}
  for(const l of path)if(!types[l])types[l]=main.shift();
  types.forEach((t,i)=>{if(!t)types[i]=side.shift()});
  layout.links.forEach(([a,b],i)=>plan.links.push(makeLink(R,plan,i,a,b,types[i])));
  return furnish(R,plan,path)&&walkable(plan)?plan:null;
}

export function cabinPlan(seed){
  for(let n=0;n<400;n++){const plan=attempt(seed,n);if(plan)return plan}
  throw new Error('no cabin for seed '+seed);
}

// link ids along the shortest way between two rooms; cost(link) may be Infinity to bar one
export function route(links,from,to,cost=()=>1){
  const best=new Map([[from,0]]),via=new Map(),done=new Set();
  for(;;){
    let at=null,d=Infinity;
    for(const [r,v] of best)if(!done.has(r)&&v<d){at=r;d=v}
    if(at===null)return null;
    if(at===to)break;
    done.add(at);
    links.forEach((l,i)=>{
      const next=l.a===at?l.b:l.b===at?l.a:null;if(next===null)return;
      const v=d+cost(i);
      if(v<(best.get(next)??Infinity)){best.set(next,v);via.set(next,[i,at])}
    });
  }
  const out=[];
  for(let r=to;r!==from;r=via.get(r)[1])out.unshift(via.get(r)[0]);
  return out;
}

// what cabinRoomModel needs cut out of one room
export function roomOpenings(plan,id){
  const out=[],y=plan.rooms[id].y;
  for(const l of plan.links){
    const height=l.low?1.27:2.24;
    if(l.type==='trapdoor'&&l.a===id){
      const [x0,x1,z0,z1]=wr(l.side,l.x,l.z,-TRAPDOOR.width/2,TRAPDOOR.width/2,TRAPDOOR.front-TRAPDOOR.hatchL,TRAPDOOR.front);
      out.push({side:'floor',x0,x1,z0,z1});
    }else if(l.a===id||l.b===id){
      const end=l.a===id?l:l.far,side=l.a===id?l.side:l.far.side;
      out.push({side,at:side==='n'||side==='s'?end.x:end.z,width:l.width,height,y});
    }
  }
  return out;
}

/* ---------------------------------------------------------------- walkable space */
export function maskOf(state){
  if(!state)return 0;
  let m=0;
  for(const set of [state.open,state.broken]){
    if(typeof set==='number')m|=set;
    else if(set)for(const id of set)m|=1<<id;
  }
  return m;
}

// free = inner minus the blockers, as disjoint rectangles: the nearest point of their union is exact, so nothing can wedge
function carve(out,inner,blocks){
  const near=blocks.filter(b=>hits(b,inner));
  const zs=[...new Set([inner[2],inner[3],...near.flatMap(b=>[b[2],b[3]]).filter(v=>v>inner[2]&&v<inner[3])])].sort((a,b)=>a-b);
  for(let j=0;j<zs.length-1;j++){
    const z0=zs[j],z1=zs[j+1],mz=(z0+z1)/2;
    const cuts=near.filter(b=>b[2]<mz&&b[3]>mz).sort((a,b)=>a[0]-b[0]);
    let x=inner[0];
    for(const b of cuts){if(b[0]>x)out.push([x,Math.min(b[0],inner[1]),z0,z1]);x=Math.max(x,b[1])}
    if(x<inner[1])out.push([x,inner[1],z0,z1]);
  }
}
function nearestIn(rects,x,z){
  let bx=x,bz=z,best=Infinity;
  for(const r of rects){
    const cx=x<r[0]?r[0]:x>r[1]?r[1]:x,cz=z<r[2]?r[2]:z>r[3]?r[3]:z,d=(cx-x)**2+(cz-z)**2;
    if(d<best){best=d;bx=cx;bz=cz;if(!d)break}
  }
  return {x:bx,z:bz,d:best};
}

const CELL=0.22,SHUT_SHORT=1.2;
export function createCabinSpace(plan){
  const links=plan.links,stair=links.find(l=>l.type==='trapdoor'),cache=new Map(),grids=new Map();
  const bx0=Math.min(...plan.rooms.map(r=>r.x0)),bz0=Math.min(...plan.rooms.map(r=>r.z0));
  const W=Math.ceil((Math.max(...plan.rooms.map(r=>r.x1))-bx0)/CELL),D=Math.ceil((Math.max(...plan.rooms.map(r=>r.z1))-bz0)/CELL);
  const fixed=plan.rooms.map(room=>{
    const list=[];
    for(const p of room.props)if(p.h>0){
      const turn=Math.abs(Math.sin(p.ry))>.5,w=turn?p.d:p.w,d=turn?p.w:p.d;
      list.push([p.x-w/2,p.x+w/2,p.z-d/2,p.z+d/2]);
    }
    for(const k of room.decoys){const [half,d]=DECOY[k.type];list.push(wr(k.side,k.x,k.z,-half,half,0,d))}
    // the lowest two steps of the storm hatch can be stood on
    const e=plan.exit;if(e&&e.room===room.id)list.push(wr(e.side,e.x,e.z,-HATCH.width/2-.27,HATCH.width/2+.27,0,HATCH.front-.4));
    return list;
  });
  const grow=(b,R)=>[b[0]-R,b[1]+R,b[2]-R,b[3]+R];

  function rects(mask,R=BODY,stand=false){
    const key=mask+'/'+R+'/'+(stand?1:0);
    let out=cache.get(key);if(out)return out;
    out=[];
    for(const room of plan.rooms){
      const blocks=fixed[room.id].map(b=>grow(b,R));
      for(const l of links)if(l.a===room.id){
        const P=PASS[l.type],open=mask>>l.id&1;
        if(l.type==='trapdoor'){
          if(open)blocks.push(wr(l.side,l.x,l.z,-TRAPDOOR.width/2-R,TRAPDOOR.width/2+R,-R,TRAPDOOR.front));
        }else if(!open||l.low&&stand)blocks.push(grow(wr(l.side,l.x,l.z,-P.half,P.half,0,P.d),R));
        else if(P.sides)for(const k of [-1,1])blocks.push(grow(wr(l.side,l.x,l.z,k*P.sides[0],k*P.sides[1],0,P.d),R));
      }
      carve(out,[room.x0+R,room.x1-R,room.z0+R,room.z1-R],blocks);
    }
    for(const l of links){
      if(l.low&&stand)continue;
      // shut, a player can still come in from the far side, but stops well short of the opening: the floor on the two sides
      // is then so far apart that the nearest floor after even a boosted sprinting step is always the side it came from
      // open, it reaches past the furniture, so that even the beast's width gets through between a hearth's cheeks
      const half=l.width/2-BODY,into=(l.type==='trapdoor'?TRAPDOOR.front:PASS[l.type].d)+R+.05;
      out.push(wr(l.side,l.x,l.z,-half,half,-l.len-R-.05,mask>>l.id&1?into:-(R===BODY?Math.min(SHUT_SHORT,l.len-.2):R)));
    }
    cache.set(key,out);return out;
  }

  function room(x,z){
    for(const r of plan.rooms)if(x>=r.x0&&x<=r.x1&&z>=r.z0&&z<=r.z1)return r.id;
    return -1;
  }
  function link(x,z,y=0){
    for(const l of links){
      const {s,t}=local(l,x,z);
      if(Math.abs(t)>l.width/2)continue;
      if(s>0&&s<l.len||l===stair&&y<-.05&&s>-TRAPDOOR.front&&s<=0)return l.id;
    }
    return -1;
  }
  function ground(x,z,y=0,state=space.state){
    if(stair){
      const {s,t}=local(stair,x,z),run=TRAPDOOR.front+stair.len;
      if(Math.abs(t)<=TRAPDOOR.width/2&&s>-TRAPDOOR.front&&s<stair.len&&(s>0||y<-.05||maskOf(state)>>stair.id&1))
        return -TRAPDOOR.drop*clamp((s+TRAPDOOR.front)/run,0,1);
    }
    const id=room(x,z);
    if(id>=0){
      const e=plan.exit;
      if(e.room===id){
        const a=AXIS[e.side],dx=x-e.x,dz=z-e.z,lx=dx*a[0]+dz*a[1],lz=dx*a[2]+dz*a[3];
        if(Math.abs(lx)<HATCH.width/2&&lz<HATCH.front)return plan.rooms[id].y+HATCH.rise*clamp((HATCH.front-lz)/(HATCH.front-HATCH.top),0,1);
      }
      return plan.rooms[id].y;
    }
    for(const l of links)if(l!==stair){const {s,t}=local(l,x,z);if(Math.abs(t)<=l.width/2&&s>=0&&s<=l.len)return 0}
    return y<-1.5?CELLAR_Y:0;
  }
  function ceiling(x,z,y=0){
    const l=link(x,z,y);
    if(l>=0)return links[l]===stair?ground(x,z,Math.min(y,-.1))+2.2:links[l].low?1.25:2.24;
    const id=room(x,z);
    return id>=0?plan.rooms[id].y+plan.rooms[id].h:HEIGHT;
  }
  function canStand(body){
    for(const l of links)if(l.low){
      const {s,t}=local(l,body.x,body.z);
      if(Math.abs(t)<=l.width/2&&s>-BODY+.002&&s<l.len+BODY-.002)return false;
    }
    return true;
  }
  function push(body,state=space.state){
    space.state=state;
    const p=nearestIn(rects(maskOf(state),BODY,!body.crouched),body.x,body.z);
    if(p.d>0){body.x=p.x;body.z=p.z}
    return p.d>0;
  }
  const open=(x,z,y,state=space.state,R=BODY)=>rects(maskOf(state),R).some(r=>inside(r,x,z,1e-6));

  // the grid the beast (and the tests' bot) finds its way on
  function grid(mask,R){
    const key=mask+'/'+R;
    let g=grids.get(key);if(g)return g;
    g=new Uint8Array(W*D);
    for(const r of rects(mask,R)){
      const i0=Math.max(0,Math.ceil((r[0]-bx0)/CELL-.5-1e-6)),i1=Math.min(W-1,Math.floor((r[1]-bx0)/CELL-.5+1e-6));
      const j0=Math.max(0,Math.ceil((r[2]-bz0)/CELL-.5-1e-6)),j1=Math.min(D-1,Math.floor((r[3]-bz0)/CELL-.5+1e-6));
      for(let j=j0;j<=j1;j++)for(let i=i0;i<=i1;i++)g[j*W+i]=1;
    }
    grids.set(key,g);return g;
  }
  const cx=i=>bx0+(i+.5)*CELL,cz=j=>bz0+(j+.5)*CELL;
  function cellNear(g,x,z){
    const i=clamp(Math.floor((x-bx0)/CELL),0,W-1),j=clamp(Math.floor((z-bz0)/CELL),0,D-1);
    if(g[j*W+i])return j*W+i;
    for(let n=1;n<24;n++){
      let best=-1,d=Infinity;
      for(let b=Math.max(0,j-n);b<=Math.min(D-1,j+n);b++)for(let a=Math.max(0,i-n);a<=Math.min(W-1,i+n);a++){
        const v=(cx(a)-x)**2+(cz(b)-z)**2;
        if(v<d&&g[b*W+a]){d=v;best=b*W+a}
      }
      if(best>=0)return best;
    }
    return -1;
  }
  function clear(g,a,b){
    const d=Math.hypot(b.x-a.x,b.z-a.z),n=Math.ceil(d/(CELL*.5));
    for(let k=1;k<n;k++){
      const i=Math.floor((a.x+(b.x-a.x)*k/n-bx0)/CELL),j=Math.floor((a.z+(b.z-a.z)*k/n-bz0)/CELL);
      if(!g[j*W+i])return false;
    }
    return true;
  }
  // whether nothing stands between two spots: exact, so hugging the furniture does not hide anyone
  function sight(a,b,state=space.state,R=.1){
    const floor=rects(maskOf(state),R),n=Math.ceil(Math.hypot(b.x-a.x,b.z-a.z)/.1);
    for(let k=1;k<n;k++){
      const x=a.x+(b.x-a.x)*k/n,z=a.z+(b.z-a.z)*k/n;
      if(!floor.some(r=>inside(r,x,z,1e-6)))return false;
    }
    return true;
  }
  // waypoints from one point to another (A*, then straightened), or null when there is no way
  function path(from,to,state=space.state,R=BEAST){
    const g=grid(maskOf(state),R),s=cellNear(g,from.x,from.z),t=cellNear(g,to.x,to.z);
    if(s<0||t<0)return null;
    const cost=new Float32Array(W*D).fill(Infinity),prev=new Int32Array(W*D).fill(-1),heap=[];
    const h=c=>{const dx=Math.abs(c%W-t%W),dz=Math.abs((c/W|0)-(t/W|0));return Math.max(dx,dz)+.414*Math.min(dx,dz)};
    const add=(c,f)=>{let i=heap.length;heap.push([f,c]);while(i){const p=(i-1)>>1;if(heap[p][0]<=f)break;heap[i]=heap[p];i=p}heap[i]=[f,c]};
    const take=()=>{
      const top=heap[0],last=heap.pop();
      if(heap.length){let i=0;for(;;){let k=i*2+1;if(k>=heap.length)break;if(k+1<heap.length&&heap[k+1][0]<heap[k][0])k++;if(heap[k][0]>=last[0])break;heap[i]=heap[k];i=k}heap[i]=last}
      return top;
    };
    cost[s]=0;add(s,h(s));
    let end=s,short=Infinity;   // if the goal is in some sliver that cannot be got into, the nearest floor to it that can
    while(heap.length){
      const [f,c]=take();
      const i=c%W,j=c/W|0,off=(cx(i)-to.x)**2+(cz(j)-to.z)**2;
      if(off<short){short=off;end=c}
      if(c===t){end=t;break}
      if(f>cost[c]+h(c)+1e-3)continue;
      for(let b=-1;b<=1;b++)for(let a=-1;a<=1;a++){
        if(!a&&!b||i+a<0||i+a>=W||j+b<0||j+b>=D)continue;
        const n=c+a+b*W;
        if(!g[n]||a&&b&&(!g[c+a]||!g[c+b*W]))continue;
        const v=cost[c]+(a&&b?1.414:1);
        if(v<cost[n]){cost[n]=v;prev[n]=c;add(n,v+h(n))}
      }
    }
    const cells=[];for(let c=end;c>=0&&c!==s;c=prev[c])cells.push({x:cx(c%W),z:cz(c/W|0)});
    cells.reverse();
    if(end===t&&g[clamp(Math.floor((to.z-bz0)/CELL),0,D-1)*W+clamp(Math.floor((to.x-bx0)/CELL),0,W-1)])cells.push({x:to.x,z:to.z});
    const out=[];
    for(let i=0,at=from;i<cells.length;){
      let k=i;while(k+1<cells.length&&clear(g,at,cells[k+1]))k++;
      at=cells[k];out.push(at);i=k+1;
    }
    return out;
  }
  function connected(r,stands,mask,R){
    const g=grid(mask,R),seen=new Set(),start=cellNear(g,stands[0].x,stands[0].z),stack=[start];
    seen.add(start);
    while(stack.length){
      const c=stack.pop(),i=c%W,j=c/W|0;
      for(const [a,b] of [[1,0],[-1,0],[0,1],[0,-1]]){
        const n=c+a+b*W;
        if(seen.has(n)||!g[n]||!inside([r.x0,r.x1,r.z0,r.z1],cx(i+a),cz(j+b)))continue;
        seen.add(n);stack.push(n);
      }
    }
    return stands.every(p=>{const c=cellNear(g,p.x,p.z);return seen.has(c)&&Math.hypot(cx(c%W)-p.x,cz(c/W|0)-p.z)<.3});
  }
  const space={plan,state:{open:new Set(),broken:new Set()},rects,push,ground,ceiling,room,link,canStand,open,path,sight,connected};
  return space;
}

/* ---------------------------------------------------------------- passages that shut themselves */
export const createCabinState=()=>({open:new Set(),broken:new Set(),used:new Set(),idle:[]});
export function openLink(state,id){state.open.add(id);state.used.add(id);state.idle[id]=0}

function holds(l,p){
  const {s,t}=local(l,p.x,p.z),y=p.y??0,stair=l.type==='trapdoor';
  if(Math.abs(t)<=(stair?TRAPDOOR.width/2:l.width/2)&&s>(stair?-TRAPDOOR.front:-BODY)&&s<l.len+BODY)return true;
  const far=stair?CELLAR_Y:0;
  return Math.abs(y)<2&&Math.hypot(p.x-l.x,p.z-l.z)<KEEP_OPEN||Math.abs(y-far)<2&&Math.hypot(p.x-l.far.x,p.z-l.far.z)<KEEP_OPEN;
}
// Shuts an open, unbroken passage once nobody has been near it for a while. Returns the ids shut this step.
export function stepLinks(plan,state,dt,players,hunt){
  const shut=[];
  for(const l of plan.links){
    if(!state.open.has(l.id)||state.broken.has(l.id))continue;
    state.used.add(l.id);
    const beast=hunt&&(hunt.mode==='hunt'||hunt.mode==='strike'||hunt.mode==='recoil')&&(()=>{const {s,t}=local(l,hunt.x,hunt.z);return Math.abs(t)<l.width/2&&s>-(l.type==='trapdoor'?TRAPDOOR.front:BEAST)&&s<l.len+BEAST})();
    if(beast||players.some(p=>holds(l,p))){state.idle[l.id]=0;continue}
    state.idle[l.id]=(state.idle[l.id]||0)+dt;
    if(state.idle[l.id]>=SHUT_AFTER){state.open.delete(l.id);state.idle[l.id]=0;shut.push(l.id)}
  }
  return shut;
}

/* ---------------------------------------------------------------- what a press would do */
export function pickTrigger(plan,state,eye,dir,room){
  let best=null,score=-2;
  const len=Math.hypot(...dir)||1;
  const look=(t,hit)=>{
    const target=[t.x,t.y,t.z];
    if(!spotted(eye,dir,target,REACH,.86))return;
    const d=Math.hypot(t.x-eye[0],t.y-eye[1],t.z-eye[2]);
    const v=((t.x-eye[0])*dir[0]+(t.y-eye[1])*dir[1]+(t.z-eye[2])*dir[2])/(d*len);
    if(v>score){score=v;best=hit}
  };
  const open=maskOf(state);
  for(const l of plan.links){
    if(open>>l.id&1)continue;
    if(l.a===room)look(l.trigger,{kind:'link',id:l.id,back:false});
    else{
      const {s,t}=local(l,eye[0],eye[2]);
      if(l.b===room||Math.abs(t)<l.width/2&&s>0&&s<l.len+BODY)look(l.back,{kind:'link',id:l.id,back:true});
    }
  }
  if(room>=0){
    plan.rooms[room].decoys.forEach((k,id)=>{
      const [lx,y,lz]=DECOY_TRIG[k.type],p=wp(k.side,k.x,k.z,lx,lz);
      look({x:p.x,y:plan.rooms[room].y+y,z:p.z},{kind:'decoy',id,back:false});
    });
    if(plan.exit.room===room)look(plan.exit.trigger,{kind:'exit',id:0,back:false});
  }
  return best;
}

/* ---------------------------------------------------------------- the hunt */
export const HUNT_MODES=['outside','breach','hunt','smash','strike','recoil','gone'];
const wrap=a=>Math.atan2(Math.sin(a),Math.cos(a));

export function createHunt(plan,seed){
  return {plan,seed,mode:'outside',age:0,time:0,x:CABIN.doorX,y:0,z:1.2,yaw:Math.PI,speed:0,link:-1,
    mark:null,path:null,scan:0,beat:0,stride:0,alone:0,node:0,seen:{}};
}
export const huntPose=h=>[HUNT_MODES.indexOf(h.mode),h.x,h.y,h.z,h.yaw,h.speed,Math.min(90,h.age),h.link].map(v=>+v.toFixed(3));
export const validHuntPose=p=>Array.isArray(p)&&p.length===8&&p.every(Number.isFinite)&&Number.isInteger(p[0])&&p[0]>=0&&p[0]<HUNT_MODES.length&&
  Math.abs(p[1])<60&&Math.abs(p[2])<8&&Math.abs(p[3])<60&&Math.abs(p[4])<=Math.PI+.01&&p[5]>=0&&p[5]<=8&&p[6]>=0&&p[6]<=90&&Number.isInteger(p[7])&&p[7]>=-1&&p[7]<16;
export function applyHuntPose(h,p,dt=0){
  if(!validHuntPose(p))return;
  const mode=HUNT_MODES[p[0]],blend=!dt||Math.hypot(p[1]-h.x,p[3]-h.z)>6?1:Math.min(1,dt*12);
  if(!dt||mode!==h.mode)h.age=p[6];else h.age+=dt;
  h.mode=mode;
  h.x+=(p[1]-h.x)*blend;h.y+=(p[2]-h.y)*blend;h.z+=(p[3]-h.z)*blend;
  h.yaw=wrap(h.yaw+wrap(p[4]-h.yaw)*blend);
  h.speed=p[5];h.link=p[7];h.path=null;h.scan=0;
}
// whether the swing under way would land on this player right now (the caller does the damage, once per swing)
export function huntHits(h,p){
  return h.mode==='strike'&&h.age>=STRIKE.from&&h.age<=STRIKE.to&&Math.hypot(p.x-h.x,p.z-h.z)<=STRIKE.reach&&Math.abs((p.y??0)-h.y)<1.6;
}

function setMode(h,mode){h.mode=mode;h.age=0;h.path=null;h.scan=0;h.speed=0}
function face(h,p,dt){h.yaw=wrap(h.yaw+wrap(Math.atan2(p.x-h.x,p.z-h.z)-h.yaw)*Math.min(1,dt*9))}

function walk(h,dt,speed,space,state,say){
  let left=speed*dt,moved=0;
  while(h.path?.length&&left>1e-6){
    const p=h.path[0],dx=p.x-h.x,dz=p.z-h.z,d=Math.hypot(dx,dz);
    if(d<1e-3){h.path.shift();continue}
    const step=Math.min(d,left);
    h.x+=dx/d*step;h.z+=dz/d*step;left-=step;moved+=step;
    h.yaw=wrap(h.yaw+wrap(Math.atan2(dx,dz)-h.yaw)*Math.min(1,dt*10));
    if(step>=d)h.path.shift();
  }
  h.speed=moved/dt;h.y=space.ground(h.x,h.z,h.y,state);
  if((h.stride+=moved)>1.35){h.stride=0;say('step')}
}

// which room's side of things something is on; a shut passage belongs to its far room
function nodeOf(plan,space,mask,p,prefer){
  const id=space.link(p.x,p.z,p.y??0);
  if(id>=0){const l=plan.links[id];return mask>>id&1?(prefer===l.b?l.b:l.a):l.b}
  const r=space.room(p.x,p.z);
  return r>=0?r:prefer;
}

// seconds since each player last reached a room they had not been in: that is how far they are from being caught up with
function watch(h,dt,players,space){
  for(const p of players){
    const s=h.seen[p.id]||(h.seen[p.id]={rooms:[],wait:0}),r=space.room(p.x,p.z);
    if(r>=0&&!s.rooms.includes(r)){s.rooms.push(r);s.wait=0}else s.wait+=dt;
  }
}
const fresh=(h,p)=>(h.seen[p.id]?.wait??0)<LINGER;

function seek(h,dt,target,speed,space,state,say){
  const plan=h.plan,mask=maskOf(state);
  h.node=nodeOf(plan,space,mask,h,h.node);
  const goal=nodeOf(plan,space,mask,target,h.node);
  const way=route(plan.links,h.node,goal,i=>mask>>i&1?1:state.used.has(i)?20:100);   // the ways people used, if any lead there
  if(!way)return;
  // the last passage into the room of someone only just there is as far as it comes, until it has been broken
  const last=way[way.length-1];
  const held=way.length&&fresh(h,target)&&!state.broken.has(last)&&space.link(h.x,h.z,h.y)!==last?last:undefined;
  const shut=way.find(i=>!(mask>>i&1)||i===held);
  if(shut===undefined){
    if((h.scan-=dt)<=0||!h.path?.length){
      h.scan=.22;h.path=space.path(h,target,state,BEAST)||[];
      // somebody in a nook too tight for it, in the same room: it shoves through what is in the way
      const end=h.path[h.path.length-1]||h,r=space.room(h.x,h.z);
      if(r>=0&&r===space.room(target.x,target.z)&&Math.hypot(end.x-target.x,end.z-target.z)>STRIKE.start-.1)h.path.push({x:target.x,z:target.z});
    }
    walk(h,dt,speed,space,state,say);return;
  }
  // up to the shut thing, from whichever side it is on
  const l=plan.links[shut];
  let room=h.node;
  for(const i of way){if(i===shut)break;const k=plan.links[i];room=k.a===room?k.b:k.a}
  // (from the far side it smashes from inside the passage, but waits outside it while it is still open)
  const spot=wp(l.side,l.x,l.z,0,l.a===room?(l.type==='trapdoor'?TRAPDOOR.front:PASS[l.type].d)+BEAST+.1:-(mask>>l.id&1?l.len+BEAST+.1:BEAST+.1));
  if((h.scan-=dt)<=0||!h.path?.length){h.scan=.22;h.path=space.path(h,spot,state,BEAST)}
  if(Math.hypot(spot.x-h.x,spot.z-h.z)<.5){
    if(mask>>shut&1){h.speed=0;face(h,target,dt);return}   // still open: it waits at the mouth
    setMode(h,'smash');h.link=shut;h.beat=.2;face(h,l,1);return;
  }
  walk(h,dt,speed,space,state,say);
}

export function stepHunt(h,dt,{players,space,state}){
  const events=[],plan=h.plan;
  const say=(k,at=h,link)=>events.push({k,x:at.x,y:at.y??h.y,z:at.z,...link!==undefined&&{link}});
  const within=players.filter(p=>space.room(p.x,p.z)>=0||space.link(p.x,p.z,p.y??0)>=0);
  if(h.mode==='gone')return events;
  if(h.mode!=='outside'||h.age||within.length)watch(h,dt,within,space);
  if(h.mode==='outside'){
    if(!within.length&&!h.age)return events;
    const door={x:CABIN.doorX,y:1.1,z:0};
    if(!h.age){say('slam',door);h.beat=1.4}
    h.age+=dt;
    if((h.beat-=dt)<=0){say('pound',door);h.beat=lerp(2.1,.5,clamp(h.age/OUTSIDE,0,1))}
    if(h.age>=OUTSIDE){setMode(h,'breach');say('breach',door)}
    return events;
  }
  h.age+=dt;
  if(h.mode==='breach'){
    const k=clamp(h.age/BREACH,0,1);
    h.z=lerp(1.2,-1.5,k);h.speed=2.7/BREACH;h.yaw=Math.PI;
    if(k>=1){setMode(h,'hunt');say('roar')}
    return events;
  }
  h.time+=dt;
  h.alone=within.length?0:h.alone+dt;
  if(h.alone>4){setMode(h,'gone');say('lost');return events}
  const gap=p=>{
    const way=route(plan.links,h.node,nodeOf(plan,space,maskOf(state),p,h.node));
    return Math.hypot(p.x-h.x,p.z-h.z)+(way?way.length*9:99);
  };
  let target=within.find(p=>p.id===h.mark),near=target?gap(target)-3:Infinity;
  for(const p of within)if(p.id!==h.mark){const d=gap(p);if(d<near){near=d;target=p}}
  h.mark=target?.id??null;
  const speed=space.link(h.x,h.z,h.y)>=0?3.4:Math.min(6.2,5.2+h.time/60);
  if(h.mode==='strike'){
    h.speed=0;
    if(target&&h.age<STRIKE.from)face(h,target,dt);
    if(h.age>=STRIKE.time){
      setMode(h,'recoil');say('roar');
      if(target){
        const d=Math.hypot(h.x-target.x,h.z-target.z)||1;
        h.path=space.path(h,{x:h.x+(h.x-target.x)/d*2.4,z:h.z+(h.z-target.z)/d*2.4},state,BEAST);
      }
    }
  }else if(h.mode==='recoil'){
    if(h.age<1.2)walk(h,dt,2,space,state,say);else h.speed=0;
    if(target)face(h,target,dt);
    if(h.age>=RECOIL)setMode(h,'hunt');
  }else if(h.mode==='smash'){
    const l=plan.links[h.link];
    if(!l||state.open.has(l.id)||state.broken.has(l.id)){setMode(h,'hunt');return events}
    if((h.beat-=dt)<=0){h.beat=.62;say('smash',l,l.id)}
    // behind it is either the one it is after (it pounds until they have lingered) or only more house
    const behind=target&&fresh(h,target)&&[l.a,l.b].includes(nodeOf(plan,space,maskOf(state),target,h.node))&&nodeOf(plan,space,maskOf(state),target,h.node)!==h.node;
    if(h.age>=SMASH&&!behind){state.broken.add(l.id);say('broke',l,l.id);setMode(h,'hunt');h.link=-1}
  }else if(target){
    h.link=-1;
    if(Math.hypot(target.x-h.x,target.z-h.z)<STRIKE.start&&Math.abs((target.y??0)-h.y)<1.4&&
      (space.room(h.x,h.z)>=0&&space.room(h.x,h.z)===space.room(target.x,target.z)||space.sight(h,target,state))){   // it claws over furniture, not through walls
      setMode(h,'strike');face(h,target,.1);say('strike');
    }else seek(h,dt,target,speed,space,state,say);
  }else h.speed=0;
  return events;
}
