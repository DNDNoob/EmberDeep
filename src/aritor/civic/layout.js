// The one generic module that turns a civic descriptor (index.js) and its place in the plan into what the city needs: solids, decks, people's
// spots, seats, the rooms' light and the cells of the jail. Pure: the walk, the drawing and the test all read it.
//   layoutCivic(P,defs) -> P.civic=[b]; adds P.civicAt(x,z), P.seats (more of them) and P.jail          (safe to call again)
//   openCell(P,i) / shutCell(P,i)   the i-th cell door of the jail, its solid with it
import {CIVIC_DEFS,HALL_DEFS,DEEP_DEFS} from './index.js';
import {openFront} from '../palace-front.js';
import {openArena} from '../arena/shape.js';
import {toWorld} from '../plan.js';
import {chunkAt} from '../config.js';

// a room marked `air` is an open deck over the rooms (the aeries of civic/posts.js): walked on and walled like any upstairs, but drawn by the outside and lit by
// the sky. inAir(def,o): whether an item, spot or lamp of that level stands on it
export const inAir=(def,o)=>o.lv!==undefined&&def.rooms.some(r=>r.air&&r.y===o.lv);
export const RISE=0.15;   // the floor over the site's level
export const UPPER=2.5;   // a room whose floor is this high or more is an upstairs, one may walk under it
// footprint [w, d, height; 0 = walked over or on a wall]
export const ITEMS={desk:[1.5,0.75,1],table:[2.6,0.95,0.9],bench:[2.2,0.4,0.5],chair:[0.5,0.5,0.6],stool:[0.4,0.4,0.5],bunk:[1,2.1,2],cot:[0.95,2,0.55],
  rack:[2,0.45,1.8],shields:[2,0.2,0],shelf:[2,0.45,2],chest:[1,0.55,0.6],stand:[0.6,0.6,1.8],hearth:[2.4,0.8,2.2],barrel:[0.7,0.7,1],brazier:[0.6,0.6,1],
  wanted:[2.4,0.08,0],map:[1.8,0.08,0],banner:[0.9,0.08,0],torch:[0.2,0.2,0],bucket:[0.35,0.35,0],straw:[1.2,0.9,0],puddle:[1.2,0.8,0],chain:[0.4,0.1,0],
  altar:[1.6,0.7,1.1],candles:[0.8,0.4,0],goods:[1.8,0.5,1.6],dummy:[0.7,0.7,1.8],butt:[1.5,0.5,1.8],cart:[1.9,3.4,2],bars:[1,0.1,3],partition:[4,0.16,3],stall:[3,2.4,2.2],trough:[2,0.6,0.7],hay:[1.4,1.1,0.9]};
const SEATS={bench:[-0.6,0.6],chair:[0],stool:[0]};   // where one sits, along the item

const hit=(a,x,z,g=0)=>x>a.x0-g&&x<a.x1+g&&z>a.z0-g&&z<a.z1+g;
export const doorRect=d=>{const t=(d.t??0.6)/2+0.02,w=d.w/2;return d.axis==='x'?{x0:d.x-w,x1:d.x+w,z0:d.z-t,z1:d.z+t}:{x0:d.x-t,x1:d.x+t,z0:d.z-w,z1:d.z+w}};
// the floor under a point of the building's frame: a room's, a doorway's, or the ground's. lv: the floor meant, where one is over another
export const levelAt=(def,x,z,lv)=>{const on=q=>lv===undefined?(q.y||0)<UPPER:(q.y||0)===lv;
  return (def.rooms.find(r=>on(r)&&hit(r,x,z,0.05))||def.doors.find(d=>on(d)&&hit(doorRect(d),x,z)))?.y??lv??0};
// the flights that go up to an upstairs, as rectangles: the floors and ceilings are open over them
export const wells=def=>(def.steps||[]).filter(s=>Math.max(s.y0,s.y1)>=UPPER).map(s=>({x0:s.x-s.w/2,x1:s.x+s.w/2,z0:s.z-s.d/2,z1:s.z+s.d/2,y0:Math.min(s.y0,s.y1),y1:Math.max(s.y0,s.y1)}));
// a block less its rooms and doorways (those of one level, if `on` says), as boxes
export const wallBoxes=(def,B,on=()=>true)=>cutRect(B,[...def.rooms.filter(on),...def.doors.filter(on).map(doorRect)]);
// a rectangle less other rectangles, as boxes
export function cutRect(B,holes){
  const open=holes.filter(o=>o.x0<B.x1&&o.x1>B.x0&&o.z0<B.z1&&o.z1>B.z0),out=[];
  const cut=(k,a,b)=>[...new Set([a,b,...open.flatMap(o=>[o[k+'0'],o[k+'1']]).filter(v=>v>a&&v<b)].map(v=>+v.toFixed(3)))].sort((p,q)=>p-q);
  const X=cut('x',B.x0,B.x1),Z=cut('z',B.z0,B.z1);
  for(let j=0;j<Z.length-1;j++){let run=null;const z=(Z[j]+Z[j+1])/2;
    for(let i=0;i<X.length-1;i++){const x=(X[i]+X[i+1])/2;
      if(Z[j+1]-Z[j]<0.03||open.some(o=>hit(o,x,z))){run=null;continue}
      if(run)run.x1=X[i+1];else out.push(run={x0:X[i],x1:X[i+1],z0:Z[j],z1:Z[j+1]})}}
  return out;
}
export const roomBase=p=>1+(Math.abs(Math.round(p.x*0.19)+Math.round(p.z*0.23)*2))%4;

// how much lower a pool's bed is than the floor round it, and its water; one step, so that whoever wades in can step out anywhere
export const POOL=0.5,WATER=0.14;
function lay(P,def,p){
  const F=p.y+RISE,b={id:def.id,def,p,x:p.x,z:p.z,y:p.y,F,yaw:p.yaw,w:p.w,d:p.d,base:def.deep?roomBase(p)%4+1:roomBase(p),   // (not the number of the building over it)
    solids:[],decks:[],upper:[],spots:[],seats:[],cells:[],floors:[]};
  b.world=(x,z)=>toWorld(p,x,z);
  b.local=(x,z)=>{const c=Math.cos(p.yaw),s=Math.sin(p.yaw),dx=x-p.x,dz=z-p.z;return [dx*c-dz*s,dx*s+dz*c]};
  b.roomId=i=>b.base+8*(i+1);
  const solid=(r,top,bot)=>{const [x,z]=b.world((r.x0+r.x1)/2,(r.z0+r.z1)/2),o={x,z,yaw:p.yaw,w:r.x1-r.x0,d:r.z1-r.z0,top,bot};b.solids.push(o);if(!def.deep)P.addSolid(o);return o};
  const deck=(r,y0,y1=y0)=>{const [x,z]=b.world((r.x0+r.x1)/2,(r.z0+r.z1)/2),o={kind:'civicfloor',x,z,yaw:p.yaw,w:r.x1-r.x0,d:r.z1-r.z0,y0,y1,rail:false};b.decks.push(o);P.addDeck(o)};
  const box=(x,z,w,d)=>({x0:x-w/2,x1:x+w/2,z0:z-d/2,z1:z+d/2});
  const holes=wells(def),up=o=>(o.y||0)>=UPPER,walls=(B,on,top,bot)=>{for(const r of wallBoxes(def,B,on))if(r.x1-r.x0>0.02)solid(r,top,bot)};
  for(const B of def.blocks){
    // where a block has an upstairs, its walls are in two: the ones below end under the upper floor
    const over=def.rooms.filter(r=>up(r)&&r.x0<B.x1&&r.x1>B.x0&&r.z0<B.z1&&r.z1>B.z0);
    if(!over.length){walls(B,undefined,F+B.h);continue}
    const s=Math.min(...over.map(r=>r.y));walls(B,o=>!up(o),F+s-0.3);walls(B,up,F+B.h,F+s);
  }
  for(const w of def.walls||[]){const t=(w.t??0.6)/2;
    // one that runs aslant
    if(w.x0!==w.x1&&w.z0!==w.z1){const [x,z]=b.world((w.x0+w.x1)/2,(w.z0+w.z1)/2),o={x,z,yaw:p.yaw-Math.atan2(w.z1-w.z0,w.x1-w.x0),w:Math.hypot(w.x1-w.x0,w.z1-w.z0),d:t*2,top:p.y+w.h};b.solids.push(o);P.addSolid(o);continue}
    solid({x0:Math.min(w.x0,w.x1)-t,x1:Math.max(w.x0,w.x1)+t,z0:Math.min(w.z0,w.z1)-t,z1:Math.max(w.z0,w.z1)+t},p.y+w.h)}
  // an upstairs floor is not the plan's: walk.js finds it by the height one stands at (P.deckAt below)
  // (less what is sunk in it: pools, and the holes one goes down by)
  const sunk=[...(def.pools||[]),...(def.holes||[])];
  const floor=(r,y)=>{if(def.deep)for(const q of cutRect(r,sunk))b.floors.push({...q,y0:F+y,y1:F+y});else if(y<UPPER)for(const q of cutRect(r,sunk))deck(q,F+y);else for(const q of cutRect(r,holes.filter(h=>h.y1>=y-0.1&&h.y0<y-0.5)))b.upper.push({...q,y})};
  for(const r of def.rooms)floor(r,r.y||0);
  for(const d of def.doors){floor(doorRect(d),d.y||0);
    // a step up to a door from the open
    if(d.out&&!d.y){const [nx,nz]=d.out,r={...box(d.x+nx*((d.t??0.6)/2+0.3),d.z+nz*((d.t??0.6)/2+0.3),nz?d.w+0.4:0.6,nz?0.6:d.w+0.4)};
      const c=Math.cos(p.yaw),s=Math.sin(p.yaw),[x,z]=b.world((r.x0+r.x1)/2,(r.z0+r.z1)/2),yaw=p.yaw+Math.atan2(-nx,-nz);void c;void s;
      const o={kind:'civicstep',x,z,yaw,w:d.w+0.4,d:0.6,y0:p.y,y1:F,rail:false};b.decks.push(o);P.addDeck(o)}}
  // raised floors, and the wall of a round room: a ring of blocks, open at its doors
  for(const q of def.platforms||[]){if((q.lv??0)>=UPPER){b.upper.push({...box(q.x,q.z,q.w,q.d),y:q.y});continue}const [x,z]=b.world(q.x,q.z),o={kind:'civicfloor',x,z,yaw:p.yaw+(q.yaw||0),w:q.w,d:q.d,y0:F+q.y,y1:F+q.y,rail:false};b.decks.push(o);P.addDeck(o)}
  for(const r of def.rooms)if(r.round){const R=(r.x1-r.x0)/2,cx=(r.x0+r.x1)/2,cz=(r.z0+r.z1)/2,n=48,w=2*Math.PI*(R+0.8)/n;
    const block=(lx,lz,yaw,w,d)=>{const [x,z]=b.world(lx,lz),o={x,z,yaw:p.yaw+yaw,w,d,top:F+r.h};b.solids.push(o);if(!def.deep)P.addSolid(o)};
    for(let i=0;i<n;i++){const a=(i+0.5)/n*Math.PI*2,x=cx+Math.cos(a)*(R+0.4),z=cz+Math.sin(a)*(R+0.4);if(!def.doors.some(d=>Math.hypot(d.x-x,d.z-z)<d.w/2+w/2+0.4))block(x,z,Math.PI/2-a,w,0.8)}
    for(const d of def.doors)if(d.axis==='x'&&Math.abs(Math.hypot(d.x-cx,d.z-cz)-R)<1)for(const s of [-1,1])block(d.x+s*(d.w/2+0.65),d.z+(d.z<cz?0.1:-0.1),0,1.3,0.9)}
  for(const q of def.pools||[])(def.deep?(r,y)=>b.floors.push({...r,y0:y,y1:y}):deck)(q,F+(q.y??levelAt(def,(q.x0+q.x1)/2,(q.z0+q.z1)/2))-POOL);
  for(const s of def.steps||[])if(def.deep)b.floors.push({...box(s.x,s.z,s.w,s.d),y0:F+s.y0,y1:F+s.y1});else if((s.lv??0)>=UPPER)b.upper.push({...box(s.x,s.z,s.w,s.d),y:s.y0,y1:s.y1});else deck(box(s.x,s.z,s.w,s.d),F+s.y0,F+s.y1);
  b.items=def.items.map(it=>{const [w0,d0,h]=def.furniture?.[it.k]?.size||ITEMS[it.k],L=it.w??w0,D=it.d??d0,q=Math.abs(Math.sin(it.yaw||0))>0.7,o={yaw:0,...it,L,D,h,w:q?D:L,d:q?L:D,y:(it.y??0)+(it.out?-RISE:levelAt(def,it.x,it.z,it.lv))};
    if(h&&it.solid!==false)solid(box(o.x,o.z,o.w,o.d),F+o.y+h,(it.lv??0)>=UPPER?F+it.lv:undefined);return o});
  // people
  const spot=(q,i)=>{const [x,z]=b.world(q.x,q.z),y=F+(q.out?-RISE:levelAt(def,q.x,q.z,q.lv))+(q.y||0);
    const o={kind:'spot',act:q.act,say:q.say,x,y,z,yaw:p.yaw+(q.yaw||0),seed:(0.137+i*0.381+p.x*0.01)%1,who:q.who,as:q.as,chance:q.chance,civic:def.id};o.seed=Math.abs(o.seed);
    b.spots.push(o);const c=chunkAt(x,z);if(c>=0)P.props[c].push(o)};
  def.spots.forEach(spot);
  // seats nobody has taken
  for(const it of b.items)for(const a of def.furniture?.[it.k]?.seats||SEATS[it.k]||[]){
    const c=Math.cos(it.yaw),s=Math.sin(it.yaw),lx=it.x+a*c*(it.L/2.2),lz=it.z-a*s*(it.L/2.2);
    if(def.spots.some(q=>(q.lv||0)===(it.lv||0)&&Math.hypot(q.x-lx,q.z-lz)<0.45))continue;
    const [x,z]=b.world(lx,lz),o={x,z,y:F+it.y,seat:0.47,yaw:p.yaw+it.yaw,civic:def.id};b.seats.push(o);P.seats.push(o)}
  // and those the building itself offers: a tier of stone, a ledge
  for(const q of def.perches||[]){if(def.spots.some(s=>Math.hypot(s.x-q.x,s.z-q.z)<0.5))continue;const [x,z]=b.world(q.x,q.z),o={x,z,y:F+q.y,seat:q.seat??0.44,yaw:p.yaw+(q.yaw||0),civic:def.id};b.seats.push(o);P.seats.push(o)}
  // where one can wash one's hands (room.js)
  for(const q of def.basins||[]){const [x,z]=b.world(q.x,q.z);P.basins.push({x,z,y:F+q.y,r:q.r,civic:def.id})}
  // lamps out of doors, which light the ground as the street's lanterns do (places.js)
  for(const [x,y,z,k=1] of def.yardlamps||[]){const [wx,wz]=b.world(x,z);P.yardLamps.push([wx,F+y,wz,k])}
  // cells: the door's solid is in while it is shut
  for(const c of def.cells||[]){
    const [x,z]=b.world(c.x,c.z),[dx,dz]=b.world(c.door.x,c.door.z),side=c.door.axis==='z',r=side?box(c.door.x,c.door.z,0.14,c.door.w):box(c.door.x,c.door.z,c.door.w,0.14);
    const door={x:dx,z:dz,yaw:p.yaw+(side?Math.PI/2:0),w:c.door.w,open:true,solid:null};
    const cell={x,y:F+levelAt(def,c.x,c.z),z,yaw:p.yaw+(c.yaw||0),door,empty:!!c.empty,
      shut(){if(!door.open)return;door.open=false;door.solid=solid(r,cell.y+2.6)},
      open(){if(door.open)return;door.open=true;P.removeSolid(door.solid);b.solids.splice(b.solids.indexOf(door.solid),1);door.solid=null}};
    if(!c.open)cell.shut();
    b.cells.push(cell);
  }
  if(def.release){
    const R=def.release,[x,z]=b.world(R.x,R.z),cells=[...b.cells].sort((a,c)=>c.empty-a.empty);
    P.jail={cells,release:{x,z,yaw:p.yaw+(R.yaw||0)},openCell:i=>openCell(P,i),shutCell:i=>shutCell(P,i)};
  }
  return b;
}
export const openCell=(P,i)=>P.jail?.cells[i]?.open();
export const shutCell=(P,i)=>P.jail?.cells[i]?.shut();

export function layoutCivic(P,defs=CIVIC_DEFS){
  if(P.civic)return P.civic;
  P.seats||=[];P.yardLamps||=[];P.basins=[];P.civic=[];
  for(const p of P.places)if(p.id==='civic'&&defs[p.site])P.civic.push(lay(P,defs[p.site],p));
  // the rooms inside the palace: its front is opened, and they stand on its own floor
  const pal=openFront(P);if(pal)for(const def of Object.values(HALL_DEFS))if(def.at==='palace'){const [x,z]=toWorld(pal.p,0,-7.5);P.civic.push(lay(P,def,{x,z,yaw:pal.p.yaw,y:pal.F-RISE,w:def.size[0]+2,d:def.size[1]+1}))}
  // and those under the seats of the Barbitseum
  const ar=openArena(P);if(ar)for(const def of Object.values(HALL_DEFS))if(def.at==='barbitseum')P.civic.push(lay(P,def,{...ar.halls[def.id],w:def.size[0]+2,d:def.size[1]+1}));
  // the school keeps the ground the plan gave it, walls and all
  const tega=P.places.find(p=>p.id==='tega');if(tega)for(const def of Object.values(HALL_DEFS))if(def.at==='tega')P.civic.push(lay(P,def,tega));
  // what lies under a building: its own list of solids and floors, which only somebody down there meets (P.under)
  P.deep=[];for(const def of Object.values(DEEP_DEFS)){const top=P.civic.find(b=>b.id===def.at);if(!top)continue;const b=lay(P,def,{x:top.x,z:top.z,yaw:top.yaw,y:top.p.y-def.down,w:def.size[0]+2,d:def.size[1]+2});b.top=top;P.deep.push(b);P.civic.push(b)}
  // the floor under the ground at a point, for feet at `foot`: {b,y}, or null for whoever is above it
  P.under=(x,z,foot)=>{
    if(foot===undefined)return null;
    for(const b of P.deep){
      if(Math.abs(x-b.x)>70||Math.abs(z-b.z)>70)continue;const [lx,lz]=b.local(x,z),open=b.top.def.holes?.some(h=>hit(h,lx,lz));
      if(!open&&foot>Math.min(b.top.F,P.heightAt(x,z))-0.6)continue;let y=null;
      for(const q of b.floors)if(hit(q,lx,lz)){const h=q.y0+(q.y1-q.y0)*(lz-q.z0)/(q.z1-q.z0);if(h<=foot+0.55&&(y===null||h>y))y=h}
      if(y!==null)return {b,y}}
    return null;
  };
  // the building whose ground holds the point; with a height, the one under it for whoever is down there
  P.civicAt=(x,z,y)=>{if(y!==undefined&&P.deep.length){for(const b of P.deep)if(Math.abs(x-b.x)<70&&Math.abs(z-b.z)<70&&y<Math.min(b.top.F,P.heightAt(x,z))+0.9){const [lx,lz]=b.local(x,z);if((y<Math.min(b.top.F,P.heightAt(x,z))-0.1||!b.top.def.rooms.some(r=>hit(r,lx,lz,0.3)))&&b.floors.some(q=>hit(q,lx,lz,0.4)))return b}}
    for(const b of P.civic)if(!b.def.deep){if(Math.abs(x-b.x)>50||Math.abs(z-b.z)>50)continue;const [lx,lz]=b.local(x,z);if(Math.abs(lx)<b.w/2&&Math.abs(lz)<b.d/2)return b}return null};
  if(P.civic.some(b=>b.upper.length)){
    // foot: the height one stands at. Without it, the floor at the bottom answers
    const under=P.deckAt;
    P.deckAt=(x,z,foot)=>{
      let y=under(x,z);if(foot===undefined)return y;
      const b=P.civicAt(x,z);if(!b?.upper.length)return y;
      const [lx,lz]=b.local(x,z);
      for(const u of b.upper){const q=b.F+(u.y1===undefined?u.y:u.y+(u.y1-u.y)*(lz-u.z0)/(u.z1-u.z0));if(q<=foot+0.55&&(y===null||q>y)&&hit(u,lx,lz))y=q}
      return y;
    };
  }
  P.stale=true;
  return P.civic;
}
