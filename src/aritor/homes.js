// The ordinary houses one can walk into (docs/aritor.md "Homes"), each a set of two to five rooms with a household in it. Pure: the drawing (houses.js, assets/aritor-homes.js), the streaming
// (home-stream.js) and the tests read the same front and floor plan here. Nothing is planned for the city up front: homeOf(P,i) is a
// cheap test of one lot, run when somebody comes near it, and everything else is made from it and forgotten again.
//   frontOf(lot)     -> the bays of a house front: what the facade draws           lotAt(P,i) -> the lot as an object
//   homeOf(P,i)      -> the home record of lot i, or null where its door stays shut
//   homePlan(h)      -> {layout, room, C, walls, items, windows, lamps, spots, ...} in the lot's frame, y from its floor
//   homePhysics(h,P) -> {solids,decks,spots} in the world            openHome(P,h,phys) / closeHome(P,h,phys) put them in and take them out
import {LOT,FLAG} from './plan.js';
import {lotLook} from './material.js';
import {mulberry32} from '../lib/rng.js';
import {clamp,TAU} from '../lib/math.js';

export const FLOOR_H=3.2,T=0.24,SHOP_DEPTH=0.95;
const rng=(seed,salt)=>mulberry32((((seed*4294967296)>>>0)^salt)>>>0);
export function lotAt(P,i){
  const L=P.lots,o=i*LOT;
  return {i,x:L[o],z:L[o+1],y:L[o+2],w:L[o+3],d:L[o+4],yaw:L[o+5],floors:L[o+6],style:L[o+7],seed:L[o+8],district:L[o+9],chunk:L[o+10],flags:L[o+11]};
}
export const lotToWorld=(s,lx,lz)=>{const c=Math.cos(s.yaw),n=Math.sin(s.yaw);return [s.x+lx*c+lz*n,s.z-lx*n+lz*c]};
export const lotLocal=(s,x,z)=>{const c=Math.cos(s.yaw),n=Math.sin(s.yaw),dx=x-s.x,dz=z-s.z;return [dx*c-dz*n,dx*n+dz*c]};

// bay b stands s=(b+0.5)*bw from the viewer's left, at local x=w/2-s
export function frontOf(l){
  const {w,style,seed,flags,district}=l,bay=lotLook(style,seed,district).bay,nb=Math.max(1,Math.round(w/bay)),bw=w/nb,R=rng(seed,0x0f207);
  const frac=v=>v-Math.floor(v),shop=!!(flags&FLAG.shop)&&style!==2&&style!==5&&style!==6||style===7;
  const types=new Array(nb).fill('window');
  let door=Math.floor(frac(seed*31.7)*nb),span=1;
  if(style===2||style===6||style===5)door=(nb-1)>>1;
  if(style===4){span=Math.min(2,nb);door=Math.min(door,nb-span)}
  if(shop){for(let b=0;b<nb;b++)types[b]='shop';if(nb>1)door=frac(seed*5.3)<0.5?0:nb-1;else door=-1}
  const stair=flags&FLAG.stair?(frac(seed*61.7)<0.5?-1:1):0;
  if(door>=0&&flags&(FLAG.doorA|FLAG.doorB))door=flags&FLAG.doorA?0:nb-span;
  if(door>=0&&flags&FLAG.doorM)door=(nb-span)>>1;
  if(stair&&door>=0)door=stair<0?nb-span:0;
  if(door>=0){types[door]='door';if(span>1)for(let j=1;j<span;j++)types[door+j]='skip'}
  for(let b=0;b<nb;b++){
    let t=types[b];if(t==='skip'||t==='door')continue;const s0=b*bw,s1=s0+bw;
    if(t==='window'&&R()<(style===4?0.45:0.2))t='blank';
    if(stair&&(stair<0?s0<w*0.55:s1>w*0.45))t='blank';
    if(t==='shop'&&(bw<1.9||R()<0.12))t='window';
    types[b]=t;
  }
  const open=style===4?Math.min(3.2,bw*span-0.7):style===2||style===6?Math.min(2.1,bw-0.4):Math.min(1.35,bw-0.6);
  const oh=style===4||style===2||style===6?3.0:2.45;
  return {nb,bw,shop,types,door,span,stair,open,oh};
}

/* ---------- may this house be entered? ---------- */
export function homeOf(P,i){
  let m=P.homeCache;if(!m)m=P.homeCache=new Map();
  let h=m.get(i);if(h===undefined){if(m.size>6000)m.clear();m.set(i,h=test(P,i))}
  return h;
}
function test(P,i){
  const l=lotAt(P,i);if(l.flags&FLAG.store)return null;
  const f=frontOf(l);if(f.door<0||f.open<0.95)return null;
  const {w,d,y}=l,at=(lx,lz)=>{const [x,z]=lotToWorld(l,lx,lz);return P.heightAt(x,z)};
  const doorX=w/2-(f.door+f.span/2)*f.bw;if(Math.abs(doorX)>w/2-0.6)return null;
  // the floor: at the facade's doorstep, raised where the land inside stands higher
  let g=-1e9;for(let j=0;j<f.span;j++)g=Math.max(g,at(w/2-(f.door+j+0.5)*f.bw,-d/2-0.3)-y);
  let inside=-1e9;const nx=Math.ceil(w/3),nz=Math.ceil(d/3);
  for(let a=0;a<=nx;a++)for(let b=0;b<=nz;b++)inside=Math.max(inside,at((a/nx-0.5)*w,(b/nz-0.5)*d)-y);
  g=Math.max(g,inside+0.04);
  const floorY=y+g+0.02,rise=floorY-at(doorX,-d/2-1.3),H=l.floors*FLOOR_H,C=Math.min(3.05,H-g-0.08);
  if(rise>1.05||floorY-at(doorX,-d/2-0.3)>1.05||C<2.5)return null;
  for(const q of [-1,1])if(floorY-Math.min(at(doorX+q*(f.open/2+0.2),-d/2-1.3),at(doorX+q*(f.open/2+0.2),-d/2-0.5))>1.18)return null;
  return {...l,front:f,doorX,open:f.open,g,floorY,C,oh:Math.min(f.oh,C-0.05)};
}

// where the door of any house meets the street: its sill, the lowest ground before it, and the steps between them (n of them `rise` high under
// the landing, `tread` deep), all in the world's heights. A house one enters has its sill at its floor, the others at the street
export function doorstep(P,i,front,home=homeOf(P,i)){
  const l=lotAt(P,i),f=front||frontOf(l),x=l.w/2-(f.door+f.span/2)*f.bw,h=f.open/2,at=(lx,out)=>{const [a,b]=lotToWorld(l,lx,-l.d/2-out);return P.heightAt(a,b)};
  let hi=-1e9;for(const q of [-h,0,h])for(const o of [.1,.6])hi=Math.max(hi,at(x+q,o));
  const landing=.36,sill=home?home.floorY:hi+.04,low=o=>Math.min(at(x-h-.2,o),at(x,o),at(x+h+.2,o));
  let ground=Math.min(sill-.02,low(.5));const drop=sill-ground;if(drop>.3)ground=Math.min(ground,low(1.3));
  const n=Math.max(0,Math.ceil((sill-ground)/.175-.3)-(sill-ground<.24?1:0)),rise=n?(sill-ground)/(n+1):.17,tread=n?Math.min(.28,(1.3-landing)/n):.28;
  return {x,sill,ground,n,rise,tread,landing,open:f.open};
}

/* ---------- floor plans as data ---------- */
// what can stand in a room: [along its wall, out from it, solid to this height (0: walk through)]
export const PIECES={
  bed:[1.5,2.05,0.6],cot:[1.0,2.0,0.55],childbed:[0.8,1.5,0.5],pallet:[0.95,1.9,0.3],cradle:[0.9,0.55,0.6],hearth:[1.9,0.6,2.2],stove:[1.3,0.65,1.0],
  table:[1.5,0.85,0.8],bigtable:[2.6,1.0,0.8],smalltable:[0.8,0.7,0.8],kitchentable:[1.4,0.6,0.85],stool:[0.38,0.38,0],chair:[0.5,0.48,0.45],bench:[1.5,0.36,0.45],armchair:[0.75,0.7,0.5],
  chest:[0.9,0.5,0.6],dresser:[1.4,0.42,2],sideboard:[1.8,0.5,0.95],shelves:[1.4,0.34,2],washstand:[0.7,0.45,0.85],waterbutt:[0.55,0.55,0.75],logs:[0.6,0.4,0.4],corner:[0.55,0.4,1.4],
  jars:[1.0,0.45,0.7],barrels:[1.3,0.6,0.9],crates:[1.4,0.75,1.3],sacks:[1.2,0.7,0.8],rack:[2.0,0.6,2.1],workbench:[1.8,0.7,0.95],loom:[1.5,1.1,1.5],wheel:[0.8,0.5,1.1],kiln:[1.3,1.1,1.6],
  desk:[1.4,0.7,0.8],books:[1.6,0.38,2.2],bookpile:[0.55,0.4,0.6],globe:[0.6,0.6,1.2],nets:[1.4,0.45,1.2],
  statue:[0.7,0.7,2.2],column:[0.45,0.45,3],urn:[0.55,0.55,1],plant:[0.45,0.45,0.9],trough:[1.6,0.5,0.6],stall:[0.12,1.7,1.3],hay:[1.3,0.9,0.8],cart:[1.3,2.3,1.0],tack:[1.4,0.2,0],
  stairs:[2.6,0.9,2.5],shutdoor:[1.1,0.08,0],banner:[0.9,0.06,0],rug:[2.0,1.4,0],carpet:[1.4,3.6,0],mat:[0.8,0.5,0],loft:[2.6,1.2,0],hoist:[0.6,0.6,0],
  // on the walls: the things of aritor-housewares.js (above a man's reach or over low furniture)
  painting:[1.05,0.1,0],portrait:[0.66,0.1,0],starchart:[1.1,0.1,0],chalk:[1.1,0.05,0],mirror:[0.55,0.1,0],disc:[0.6,0.1,0],shrine:[0.6,0.22,0],shelf:[1.15,0.26,0],racks:[1.05,0.14,0],pegs:[1.1,0.2,0],net:[1.8,0.14,0],towel:[0.55,0.1,0],saw:[0.6,0.05,0],laundry:[2.3,0.1,0],sconce:[0.3,0.18,0],drape:[0.9,0.14,0],
};
export const WALLTHINGS=['painting','portrait','starchart','chalk','mirror','disc','shrine','shelf','racks','pegs','net','towel','saw','laundry','tack','banner','sconce','drape'];
// each layout: the floor, the footprint it may take of its lot (the rest stays the neighbor's), and its rooms, the first one behind the
// door: [kind, share of the space]
const LAYOUTS={
  oneroom:{maxW:7,maxD:6.5,floor:'earth',rooms:[['living',1.5],['alcove',1]]},
  craftsman:{maxW:9,maxD:8.5,floor:'boards',rooms:[['work',1.4],['kitchen',1],['bedroom',1],['pantry',0.6]]},
  family:{maxW:10,maxD:9,floor:'boards',rooms:[['living',1.5],['bedroom',1],['kitchen',1],['nursery',0.9],['pantry',0.55]]},
  parlor:{maxW:11,maxD:9.5,floor:'boards',rooms:[['hall',0.8],['parlor',1.4],['kitchen',1],['bedroom',1],['study',0.8]]},
  noble:{maxW:15,maxD:13,floor:'marble',rooms:[['greathall',1.9],['salon',1.2],['dining',1.2],['passage',0.6],['chamber',1]]},
  warehouse:{maxW:12,maxD:12,floor:'stone',rooms:[['goods',2.6],['office',0.7],['store',1]]},
  stable:{maxW:11,maxD:11,floor:'earth',straw:true,rooms:[['stalls',2.4],['tackroom',0.8],['hayroom',1]]},
  workshop:{maxW:11,maxD:10,floor:'stone',rooms:[['shop',1.7],['kiln',1],['store',0.7],['kitchen',0.9]]},
  tenement:{maxW:7,maxD:13,floor:'boards',rooms:[['passage',0.6],['lodging',1],['lodging',1],['cookroom',0.9],['lodging',1]]},
  scholar:{maxW:9.5,maxD:9,floor:'boards',rooms:[['study',1.4],['library',1],['bedroom',0.9],['kitchen',0.8]]},
};
export const LAYOUT_NAMES=Object.keys(LAYOUTS);
// district numbers: old gate harbor shipyard noble college arena market slum smith villa south common (plan.js KIND_NAMES)
export function layoutFor(h){
  const R=rng(h.seed,0x1a70)(),area=h.w*h.d,s=h.style,dk=h.district,pick=(...a)=>a[R*a.length|0];
  if(s===2||s===6)return dk===5?pick('scholar','noble','parlor'):'noble';
  if(s===3||dk===8)return pick('oneroom','oneroom','oneroom','tenement','tenement','craftsman');
  if(s===4||dk===2||dk===3)return area>130?pick('warehouse','warehouse','stable','workshop','tenement'):pick('craftsman','family','oneroom');
  if(s===7||dk===9)return pick('workshop','craftsman','craftsman','family');
  if(dk===4)return pick('noble','parlor','parlor','scholar');
  if(dk===5)return pick('scholar','scholar','parlor','family');
  if(s===5||dk===10)return pick('parlor','family','stable','scholar');
  if(dk===11)return pick('family','family','stable','craftsman','oneroom');
  return area>220?pick('parlor','tenement','tenement','family','workshop','warehouse'):area>110?pick('family','craftsman','parlor','tenement','scholar','oneroom'):pick('oneroom','craftsman','family');
}
// who lives here: [first adult, second adult]
const HOUSEHOLDS={family:['townswoman','townsman'],old:['elder','elder'],sailor:['sailor','townswoman'],weaver:['townswoman','townsman'],scholar:['scholar','scholar'],carter:['carter','townswoman'],
  widow:['elder','townswoman'],lodgers:['pauper','porter'],merchant:['keeper','servant'],noble:['noble','servant'],goods:['porter','porter'],stable:['farmhand','carter']};
export function householdFor(h,name=layoutFor(h)){
  const R=rng(h.seed,0x40a5e)(),pick=(...a)=>a[R*a.length|0],port=h.district===2||h.district===3;
  return name==='family'?'family':name==='scholar'?'scholar':name==='noble'?'noble':name==='tenement'?'lodgers':name==='warehouse'?'goods':name==='stable'?'stable'
    :name==='parlor'?pick('merchant','merchant','widow','old','family'):name==='workshop'?pick('weaver','carter')
    :name==='craftsman'?(port?pick('sailor','sailor','carter'):pick('weaver','weaver','carter','old','sailor')):port?pick('sailor','lodgers','widow'):pick('lodgers','old','widow');
}

/* ---------- cutting the footprint into rooms ---------- */
const WT=0.12,DOOR_W=1.15,MIN=2.2,HALLS=new Set(['hall','passage']);
// split a rectangle among kinds; rooms and the walls between come out in out
function cut(r,list,door,R,out){
  if(list.length===1){const room={kind:list[0][0],x0:r.x0,x1:r.x1,z0:r.z0,z1:r.z1};out.rooms.push(room);return [room]}
  const total=list.reduce((n,q)=>n+q[1],0);let k=1,wa=list[0][1];while(k<list.length-1&&wa+list[k][1]/2<total/2)wa+=list[k++][1];
  const A=list.slice(0,k),B=list.slice(k),frac=wa/total,W=r.x1-r.x0,D=r.z1-r.z0,front=door&&r.z0<=door.z+0.01&&door.x>r.x0&&door.x<r.x1;
  for(const ax of W>D?['x','z']:['z','x']){
    let at,aLow;
    if(ax==='x'){
      if(W<MIN*2)continue;aLow=front?door.x<(r.x0+r.x1)/2:R()<0.5;at=aLow?r.x0+W*frac:r.x1-W*frac;
      if(front)at=aLow?Math.max(at,door.x+door.half+0.5):Math.min(at,door.x-door.half-0.5);
      at=clamp(at,r.x0+MIN,r.x1-MIN);if(front&&Math.abs(at-door.x)<door.half+0.45)continue;
    }else{
      const near=front?2.9:MIN;if(D<near+MIN)continue;aLow=front||R()<0.5;at=clamp(aLow?r.z0+D*frac:r.z1-D*frac,r.z0+(aLow?near:MIN),r.z1-MIN);
    }
    const low={...r},high={...r};if(ax==='x'){low.x1=at-WT/2;high.x0=at+WT/2}else{low.z1=at-WT/2;high.z0=at+WT/2}
    const a=cut(aLow?low:high,A,door,R,out),b=cut(aLow?high:low,B,door,R,out);
    out.walls.push({ax,at,a:ax==='x'?r.z0:r.x0,b:ax==='x'?r.z1:r.x1,low:aLow?a:b,high:aLow?b:a,doors:[]});
    return [...a,...b];
  }
  // no way to fit them: one room fewer
  return cut(r,list.slice(0,-1),door,R,out);
}
// a tenement: a passage from the door to the back, rooms off it
function passageCut(r,list,door,R,out){
  const W=r.x1-r.x0,D=r.z1-r.z0,pw=1.7,x=clamp(door.x,r.x0+pw/2,r.x1-pw/2),left=x-pw/2-r.x0-WT,right=r.x1-x-pw/2-WT,sides=[];
  if(left>=1.9)sides.push([r.x0,x-pw/2-WT,-1]);if(right>=1.9)sides.push([x+pw/2+WT,r.x1,1]);
  if(!sides.length||D<MIN*2)return cut(r,[['living',1],['alcove',1]],door,R,out);
  const P={kind:'passage',x0:sides.some(q=>q[2]<0)?x-pw/2:r.x0,x1:sides.some(q=>q[2]>0)?x+pw/2:r.x1,z0:r.z0,z1:r.z1};out.rooms.push(P);
  const rooms=list.slice(1),per=Math.min(Math.ceil(rooms.length/sides.length),Math.floor(D/2.5));let n=0;
  for(const [x0,x1,side] of sides){
    const mine=[],count=Math.min(per,rooms.length-n);
    for(let i=0;i<count;i++){const q={kind:rooms[n++][0],x0,x1,z0:r.z0+D*i/count+(i?WT/2:0),z1:r.z0+D*(i+1)/count-(i<count-1?WT/2:0)};out.rooms.push(q);mine.push(q);
      if(i)out.walls.push({ax:'z',at:r.z0+D*i/count,a:x0,b:x1,low:[mine[i-1]],high:[q],doors:[],blind:true})}
    if(count)out.walls.push({ax:'x',at:side<0?x-pw/2-WT/2:x+pw/2+WT/2,a:r.z0,b:r.z1,low:side<0?mine:[P],high:side<0?[P]:mine,doors:[]});
    else{P.x0=side<0?r.x0:P.x0;P.x1=side>0?r.x1:P.x1}
  }
}
// a doorway in every wall (one to each room off a hall), so that every room is reached
function doorways(out,R){
  for(const w of out.walls){
    if(w.blind)continue;const pairs=[];
    for(const a of w.low)for(const b of w.high){
      const touch=(q,low)=>Math.abs((low?(w.ax==='x'?q.x1:q.z1):(w.ax==='x'?q.x0:q.z0))-(w.at+(low?-WT/2:WT/2)))<0.02;
      if(!touch(a,true)||!touch(b,false))continue;const lo=Math.max(w.ax==='x'?a.z0:a.x0,w.ax==='x'?b.z0:b.x0),hi=Math.min(w.ax==='x'?a.z1:a.x1,w.ax==='x'?b.z1:b.x1);
      if(hi-lo>=1.15)pairs.push({a,b,lo,hi,hall:HALLS.has(a.kind)||HALLS.has(b.kind)});
    }
    pairs.sort((p,q)=>(q.hall-p.hall)||(q.hi-q.lo)-(p.hi-p.lo));
    const halls=pairs.filter(q=>q.hall),use=halls.length?halls:pairs.slice(0,1);
    if(!use.length){w.gone=true;continue}
    for(const q of use){const wide=Math.min(DOOR_W,q.hi-q.lo-0.06),c=clamp((q.lo+q.hi)/2+(R()-0.5)*(q.hi-q.lo-wide),q.lo+wide/2+0.03,q.hi-wide/2-0.03),t=R();
      w.doors.push({a:c-wide/2,b:c+wide/2,rooms:[q.a,q.b],type:t<0.34?'open':t<0.67?'curtain':'door',end:R()<0.5?0:1,into:R()<0.5?-1:1})}
  }
  out.walls=out.walls.filter(w=>!w.gone);
}

/* ---------- furnishing ---------- */
// what goes in each kind of room: 'piece where [spot] [chance]'. where: back, side, wall, front, mid, door (beside the front door).
// spot: act:who (a, b: the adults, k: a child)
const ROOMS={
  living:['hearth back keep:a','table mid','chair @table sit:b','stool @table','stool @table','bench @table .6','dresser wall','chest wall .7','logs wall','corner wall','rug mid .7','shelf wall','mat door','pegs wall','shrine wall .7','waterbutt wall .5'],
  alcove:['cot back lie:a','pallet side lie:b .6','chest wall','basin wall .0','washstand wall .7','pegs wall','crates wall .5','sacks wall','mat mid .6','shelf wall'],
  kitchen:['hearth back keep:a','kitchentable wall keep:b .9','dresser wall','waterbutt wall','jars wall','barrels wall .7','sacks wall','corner wall','logs wall','shelf wall','racks wall','racks wall .5','table mid .5','stool @table sit:b'],
  bedroom:['bed back lie:a','chest wall','washstand wall','dresser wall','chair wall .7 sit:b','chest wall .6','mat mid','rug mid','pegs wall','mirror wall .6','shelf wall','disc wall .4','painting wall .4','shrine wall .3','corner wall .5','crates wall .4'],
  chamber:['bed back lie:a','chest wall','dresser wall','washstand wall','armchair wall sit:a','rug mid','mirror wall','painting wall','plant wall','portrait wall'],
  nursery:['childbed back lie:k','childbed back lie:k .7','cradle wall','chest wall','rug mid','stool mid .7 sit:b','chalk wall','chalk wall .6','shelf wall','pegs wall'],
  pantry:['shelves back','shelves side','barrels wall','sacks wall','jars wall','crates wall .6','racks wall .5'],
  work:['workbench side hammer:a','shelves wall','table mid .6','stool @table sit:b','chest wall','crates wall','corner wall','mat door','pegs wall','saw wall','racks wall','logs wall .5'],
  hall:['bench wall sit:b','pegs wall','chest wall','urn wall .7','mat door','mirror wall','stairs side','shutdoor back','portrait wall .6','plant wall','rug mid'],
  parlor:['hearth back','armchair mid sit:a','armchair mid sit:b','smalltable mid','sideboard wall','books wall .6','chest wall','rug mid','painting wall','portrait wall','plant wall','shrine wall .5'],
  study:['desk side read:a','chair @desk','books wall','chest wall','rug mid','table mid','chair @table sit:b','chair @table .6','globe mid .7','armchair mid','bookpile wall','bookpile wall','starchart wall .5','painting wall','shelf wall','sconce wall','plant wall .5'],
  greathall:['carpet mid','column mid','column mid','column mid','column mid','statue back','statue back .6','stairs side','bench wall sit:b','urn wall','urn wall','sconce wall','sconce wall','drape wall','sideboard wall keep:b','plant wall','plant wall','painting wall','painting wall','portrait wall','banner wall','banner wall','shutdoor back'],
  salon:['hearth back','drape wall','sconce wall','sconce wall','armchair mid sit:a','armchair mid sit:b .7','smalltable mid','sideboard wall','books wall','rug mid','painting wall','portrait wall','portrait wall','mirror wall','plant wall','plant wall','statue wall .5','chest wall'],
  dining:['bigtable mid','chair @bigtable sit:a','chair @bigtable','chair @bigtable','chair @bigtable','chair @bigtable','chair @bigtable','chair @bigtable .8','sideboard wall keep:b','dresser wall','sideboard wall','carpet mid','drape wall','drape wall','drape wall','sconce wall','sconce wall','sconce wall','sconce wall','painting wall','portrait wall','painting wall','chair wall','chair wall','plant wall','plant wall','urn wall'],
  passage:['bench wall .5','pegs wall','pegs wall .6','shelf wall','mat door'],
  goods:['desk front read:b','rack mid','rack mid','rack mid','rack mid','rack mid','rack mid','rack side','rack side','crates wall load:a','crates wall','barrels wall','barrels wall','sacks wall','sacks wall','crates mid','hoist mid','shutdoor back'],
  office:['desk wall read:b','chair @desk','chest wall','shelves wall','shelf wall','pegs wall','bookpile wall'],
  store:['shelves back','crates wall','barrels wall load:b','sacks wall','jars wall','crates wall','shelves side .6'],
  stalls:['cart mid','stall side','stall side','stall side','stall side','stall side','stall side','trough side','trough side','hay wall load:a','hay wall','barrels wall','bench front sit:b','tack wall','tack wall','corner wall','corner wall','hay wall','sacks wall','sacks wall','crates wall','logs wall','pegs wall','saw wall','net wall .4','shelf wall'],
  tackroom:['tack wall','tack wall','workbench wall mend:b','chest wall','saw wall','pegs wall','barrels wall','stool mid sit:b'],
  hayroom:['loft back','hay wall','hay wall','hay wall load:a','sacks wall','corner wall','trough wall .5'],
  shop:['workbench side hammer:a','workbench side','table mid','stool @table sit:b','crates wall','barrels wall','shelves wall','tack wall','saw wall','mat door','logs wall'],
  kiln:['kiln back keep:b','logs wall','jars wall','jars wall','workbench wall','sacks wall','corner wall'],
  lodging:['pallet side lie:a','pallet side lie:b .8','smalltable mid','stool @smalltable sit:a','crate wall','chest wall','washstand wall','laundry back .8','pegs wall','pegs wall .6','shelf wall','shelf wall .6','corner wall','logs wall .7','jars wall .7','mat mid .7','sacks wall .4','crates wall .6','chalk wall .2'],
  cookroom:['hearth back keep:b','kitchentable wall','waterbutt wall','table mid','stool @table sit:b','stool @table','jars wall','shelf wall','racks wall','corner wall','laundry back'],
  library:['books back','books side','books side','books wall','desk mid .0','armchair wall sit:b','smalltable mid','bookpile wall','bookpile wall','globe mid .6','rug mid','starchart wall'],
};
// what each household brings, to the room behind the door or to the first room of a kind: the signs of who lives there
const BRINGS={
  family:[['*','mat mid floor:k'],['*','toys wall'],['*','chalk wall'],['*','laundry back .5'],['kitchen','laundry back .7']],
  old:[['*','armchair wall knit:a'],['*','knit wall'],['*','armchair wall sit:b'],['*','portrait wall']],
  sailor:[['*','nets wall mend:a'],['*','net wall'],['*','shelf wall'],['*','net wall .6']],
  weaver:[['*','loom mid sit:a'],['*','wheel wall sit:b'],['*','sacks wall']],
  scholar:[['*','starchart wall'],['*','bookpile wall'],['*','bookpile wall'],['bedroom','books wall'],['kitchen','bookpile wall']],
  carter:[['*','tack wall'],['*','sacks wall'],['*','barrels wall .6']],
  widow:[['*','armchair wall knit:a'],['*','cats wall'],['*','cats wall .6'],['*','knit wall'],['*','portrait wall'],['*','shrine wall']],
  lodgers:[['*','laundry back'],['*','sacks wall']],
  merchant:[['*','sideboard wall'],['*','chest wall'],['*','chest wall'],['study','strongbox wall'],['*','rug mid']],
};
Object.assign(PIECES,{strongbox:[0.9,0.5,0.6],crate:[0.55,0.55,0.5],cats:[0.55,0.5,0],knit:[0.4,0.4,0],toys:[0.6,0.4,0]});
const hit=(a,b,gap=0.02)=>Math.abs(a.x-b.x)<(a.w+b.w)/2+gap&&Math.abs(a.z-b.z)<(a.d+b.d)/2+gap;
const rect=(x,z,w,d)=>({x,z,w,d});
// can a walker still get between all the ways into the room?
function reaches(r,solids,ways){
  const S=0.12,x0=r.x0+0.38,z0=r.z0+0.38,nx=Math.max(1,Math.floor((r.x1-0.38-x0)/S)+1),nz=Math.max(1,Math.floor((r.z1-0.38-z0)/S)+1),g=new Uint8Array(nx*nz);
  const ci=x=>clamp(Math.round((x-x0)/S),0,nx-1),cj=z=>clamp(Math.round((z-z0)/S),0,nz-1),m=0.45;
  for(const o of solids)for(let j=Math.max(0,Math.ceil((o.z-o.d/2-m-z0)/S));j<nz&&z0+j*S<o.z+o.d/2+m;j++)for(let i=Math.max(0,Math.ceil((o.x-o.w/2-m-x0)/S));i<nx&&x0+i*S<o.x+o.w/2+m;i++)g[j*nx+i]=1;
  if(!ways.length)return true;const start=cj(ways[0][1])*nx+ci(ways[0][0]);if(g[start])return false;const q=[start];g[start]=2;
  for(let h=0;h<q.length;h++){const c=q[h],i=c%nx;for(const n of [i>0?c-1:-1,i<nx-1?c+1:-1,c-nx,c+nx])if(n>=0&&n<g.length&&!g[n]){g[n]=2;q.push(n)}}
  return ways.every(([x,z])=>g[cj(z)*nx+ci(x)]===2);
}

const cache=new WeakMap();
export function homePlan(h){
  let p=cache.get(h);if(p)return p;
  const name=layoutFor(h),L=LAYOUTS[name],who=householdFor(h,name),R=rng(h.seed,0x40de),f=h.front,hw=h.w/2,hd=h.d/2,C=h.C,doorX=h.doorX,open=h.open;
  const zf=f.shop?SHOP_DEPTH:T,z0=-hd+zf,depth=Math.min(hd-T-z0,L.maxD),z1=z0+depth,width=Math.min(h.w-2*T,Math.max(L.maxW,open+1.4));
  const x0=clamp(doorX-width*(0.25+0.5*R()),Math.max(-hw+T,doorX+open/2+0.35-width),Math.min(hw-T-width,doorX-open/2-0.35)),X0=clamp(x0,-hw+T,hw-T-width),x1=X0+width,cx=(X0+x1)/2;
  const mirror=R()<0.5?-1:1,door={x:doorX,z:z0,half:open/2},out={rooms:[],walls:[]},foot={x0:X0,x1,z0,z1};
  // as many rooms as there is space for, two to five
  const count=clamp(Math.floor(width*depth/(name==='noble'?22:name==='warehouse'||name==='stable'?24:11.5)),2,L.rooms.length),list=L.rooms.slice(0,count);
  if(name==='tenement')passageCut(foot,L.rooms.slice(0,clamp(count+1,3,5)),door,R,out);else cut(foot,list,door,R,out);
  doorways(out,R);
  const rooms=out.rooms,inner=out.walls;
  const entry=rooms.find(r=>doorX>r.x0&&doorX<r.x1&&r.z0<z0+0.01)||rooms[0];
  // ---- windows where the front shows them: one in the middle of each bay, at the height the facade has it ----
  const windows=[];
  for(let b=0;b<f.nb;b++){
    const t=f.types[b];if(t!=='window'&&t!=='shop')continue;
    const x=hw-(b+0.5)*f.bw,half=t==='shop'?f.bw/2-0.25:Math.min(0.46,f.bw*0.2);
    if(x-half<X0+0.1||x+half>x1-0.1||Math.abs(x-doorX)<open/2+half+0.05)continue;
    if(rooms.some(r=>r.z0<z0+0.01&&x+half>r.x0-0.12&&x-half<r.x1+0.12&&(x-half<r.x0+0.08||x+half>r.x1-0.08)))continue;
    windows.push({x,half,y0:t==='shop'?0.85:1.0,y1:Math.min(t==='shop'?2.3:2.15,C-0.3),shop:t==='shop'});
  }
  // ---- walls as boxes a walker meets; the front stands either side of the door ----
  const walls=[],wall=(a,b,c,d)=>{if(b-a>0.02&&d-c>0.02)walls.push(rect((a+b)/2,(c+d)/2,b-a,d-c))};
  wall(X0-T,doorX-open/2,-hd,z0);wall(doorX+open/2,x1+T,-hd,z0);wall(X0-T,X0,z0,z1);wall(x1,x1+T,z0,z1);wall(X0-T,x1+T,z1,z1+T);
  const solids=[],items=[],keep=new Map(rooms.map(r=>[r,[]])),ways=new Map(rooms.map(r=>[r,[]]));
  for(const w of inner){
    const piece=(a,b)=>w.ax==='x'?wall(w.at-WT/2,w.at+WT/2,a,b):wall(a,b,w.at-WT/2,w.at+WT/2);
    let at=w.a;w.doors.sort((a,b)=>a.a-b.a);
    for(const d of w.doors){piece(at,d.a);at=d.b;const c=(d.a+d.b)/2,wide=d.b-d.a;
      for(const r of d.rooms){const low=(w.ax==='x'?(r.x0+r.x1)/2:(r.z0+r.z1)/2)<w.at,side=low?-1:1,off=w.at+side*0.55;
        keep.get(r).push(w.ax==='x'?rect(off,c,1.15,wide+0.15):rect(c,off,wide+0.15,1.15));
        const off2=w.at+side*0.5;ways.get(r).push(w.ax==='x'?[off2,c]:[c,off2]);
      }
    }
    piece(at,w.b);
  }
  const hall_=rect(doorX,z0+0.75,open+0.5,1.7);keep.get(entry).push(hall_);ways.get(entry).unshift([doorX,z0+0.45]);
  // inner doors standing open against their jambs, where they are in nobody's way
  for(const w of inner)for(const d of w.doors){
    if(d.type!=='door')continue;d.leaf=null;
    const r=d.rooms.find(r=>((w.ax==='x'?(r.x0+r.x1)/2:(r.z0+r.z1)/2)<w.at?-1:1)===d.into),e=d.end?d.b-0.09:d.a+0.09,len=d.b-d.a-0.2,m=w.at+d.into*(len/2+0.07);
    const box=w.ax==='x'?rect(m,e,len,0.05):rect(e,m,0.05,len),c=(d.a+d.b)/2,mine=w.ax==='x'?rect(w.at+d.into*0.55,c,1.15,d.b-d.a+0.15):rect(c,w.at+d.into*0.55,d.b-d.a+0.15,1.15);
    if(r&&r.kind!=='passage'&&e>(w.ax==='x'?r.z0:r.x0)&&e<(w.ax==='x'?r.z1:r.x1)&&!hit(box,hall_,0.05)&&!keep.get(r).some(k=>(Math.abs(k.x-mine.x)>0.01||Math.abs(k.z-mine.z)>0.01)&&hit(box,k,0))&&reaches(r,[...solids.filter(o=>o.room===r),box],ways.get(r))){
      d.leaf={e,side:d.into,len};solids.push({...box,top:2.2,room:r,leaf:true})}
    else d.type='open';
  }
  // ---- what stands in each room ----
  const spots=[],hung=[];
  const touches=(r,side)=>side==='front'?r.z0<z0+0.01:false;
  const tallOK=(r,side,it,top)=>!touches(r,side)||!windows.some(w=>top>w.y0-0.05&&Math.abs(w.x-it.x)<w.half+it.w/2+0.05);
  const fits=(r,it,flat,m=0.02)=>it.x-it.w/2>=r.x0-0.001&&it.x+it.w/2<=r.x1+0.001&&it.z-it.d/2>=r.z0-0.001&&it.z+it.d/2<=r.z1+0.001&&(flat||(!keep.get(r).some(k=>hit(it,k,0))&&!solids.some(o=>o.room===r&&hit(it,o,m))));
  const take=(r,kind,x,z,yaw,side,top,len,out)=>{
    const turned=Math.abs(Math.sin(yaw))>0.7,box={x,z,w:turned?out:len,d:turned?len:out};
    if(!fits(r,box,false))return null;
    if(top>0){solids.push({...box,top,room:r});if(!reaches(r,solids.filter(o=>o.room===r),ways.get(r))){solids.pop();return null}}
    const it={kind,x,z,w:len,d:out,yaw,side,top,room:r};items.push(it);return it;
  };
  const sideOf={back:['back'],front:['front'],side:['left','right'],wall:['left','right','back','front']};
  const along=(r,s,kind,len,out,top)=>{
    const horiz=s==='back'||s==='front',a=(horiz?r.x0:r.z0)+len/2+0.01,b=(horiz?r.x1:r.z1)-len/2-0.01;if(b<a)return null;
    const yaw=s==='back'?0:s==='front'?Math.PI:s==='left'?-Math.PI/2:Math.PI/2,wallThing=WALLTHINGS.includes(kind),start=R();
    for(let i=0;i<9;i++){
      const t=a+(b-a)*((start+i*0.381966)%1),x=horiz?t:s==='left'?r.x0+out/2:r.x1-out/2,z=horiz?(s==='back'?r.z1-out/2:r.z0+out/2):t;
      const box={x,z,w:horiz?len:out,d:horiz?out:len};
      if(!tallOK(r,s,box,wallThing?9:top))continue;
      if(wallThing){
        // clear of the doorways, of other hangings and of anything taller than a table
        if(keep.get(r).some(k=>hit(box,rect(k.x,k.z,k.w-0.5,k.d-0.5),0.2))||hung.some(o=>o.r===r&&o.s===s&&Math.abs(o.t-t)<(o.len+len)/2+0.08))continue;
        if(solids.some(o=>o.room===r&&o.top>1.15&&hit(box,o,0.03)))continue;
        hung.push({r,s,t,len});items.push({kind,x,z,w:len,d:out,yaw,side:s,top:0,room:r});return items[items.length-1];
      }
      if(top>1.15&&hung.some(o=>o.r===r&&o.s===s&&Math.abs(o.t-t)<(o.len+len)/2+0.04))continue;
      const it=take(r,kind,x,z,yaw,s,top,len,out);if(it)return it;
    }
    return null;
  };
  const roles=HOUSEHOLDS[who],kids=()=>(R()<0.5?'boy':'girl');
  const spot=(it,sp,ex=0,ez=0)=>{
    if(!sp)return;const [act,w]=sp.split(':'),c=Math.cos(it.yaw),n=Math.sin(it.yaw);
    let lx=0,lz=0,y=0,turn=0;
    if(act==='lie'){lz=0.06;y=it.kind==='pallet'?-0.28:it.kind==='childbed'?-0.06:0;if(it.kind==='bed')lx=-0.36}
    else if(act==='keep'||act==='hammer'||act==='load'||act==='read'||act==='mend'){lz=-(it.d/2+(act==='mend'?0.55:0.42));turn=Math.PI;if(it.kind==='desk'){lz=-(it.d/2+0.2)}}
    else if(act==='floor'){turn=R()*TAU;y=0.01}
    else if(act==='sit'){if(it.kind==='loom'||it.kind==='wheel'){lz=-(it.d/2+0.25);turn=Math.PI}else if(it.kind==='armchair')lz=-0.05}
    spots.push({act,who:w==='k'?kids():roles[w==='b'?1:0],x:it.x+lx*c+lz*n,z:it.z-lx*n+lz*c,yaw:it.yaw+turn,y,room:it.room,bed:it.kind});
  };
  const furnish=(r,line)=>{
    const [kind,where,...rest]=line.split(' ');let sp=null,chance=1;for(const q of rest)if(q[0]==='.')chance=+q;else sp=q;
    const roll=R();if(roll>=chance||!PIECES[kind])return;let [len,out,top]=PIECES[kind];
    const W=r.x1-r.x0,D=r.z1-r.z0;let it=null;
    if(where[0]==='@'){
      // seats drawn up to the table just set down
      const T_=items.findLast(q=>q.room===r&&q.kind===where.slice(1));if(!T_)return;const cs=Math.cos(T_.yaw),sn=Math.sin(T_.yaw);
      // places in the table's own frame: [along it, which long side], then its ends
      const e=T_.w>2?0.3:0.24,places=T_.kind==='desk'?[[0,-1]]:[[-e,-1],[e,1],[e,-1],[-e,1],...(T_.w>2?[[0,-1],[0,1]]:[]),[1,0],[-1,0]],first=T_.kind==='desk'?0:R()*4|0;
      for(let i=0;i<places.length&&!it;i++){const [u,v]=places[(first+i)%places.length],lx=v?u*T_.w:u*(T_.w/2+0.27),lz=T_.kind==='desk'?-(T_.d/2+0.2):v*(T_.d/2+0.28);
        const x=T_.x+lx*cs+lz*sn,z=T_.z-lx*sn+lz*cs,yaw=T_.yaw+(T_.kind==='desk'?Math.PI:v?(v<0?Math.PI:0):u*Math.PI/2);
        const box=rect(x,z,len,out);if(T_.kind!=='desk'&&(items.some(q=>q.room===r&&(q.kind==='chair'||q.kind==='stool'||q.kind==='bench')&&hit(rect(q.x,q.z,0.45,0.45),box,0))))continue;
        if(T_.kind==='desk'){if(fits(r,box,true))items.push(it={kind,x,z,w:len,d:out,yaw,side:0,top:0,room:r})}
        else it=take(r,kind,x,z,yaw,0,top,len,out);
      }
    }else if(where==='door'){
      for(const s of [1,-1]){const x=doorX+s*(open/2+len/2+0.1),box=rect(x,r.z0+out/2+0.08,len,out);if(r===entry&&fits(r,box,true)&&!solids.some(o=>o.room===r&&hit(box,o))){items.push(it={kind,x,z:box.z,w:len,d:out,yaw:0,side:0,top:0,room:r});break}}
      if(!it&&r!==entry)it=along(r,'back',kind,len,out,0);
    }else if(where==='mid'){
      if(kind==='rug'){len=Math.min(len,W-0.8);out=Math.min(out,D-0.8)}
      if(kind==='carpet'){len=Math.min(len,W-1);out=clamp(D-1.4,1.4,6)}
      const cx_=(r.x0+r.x1)/2,cz=(r.z0+r.z1)/2;
      if(top===0){const box=rect(cx_+(kind==='mat'?(R()-0.5)*(W-len-0.6):0),cz+(kind==='mat'?(R()-0.5)*(D-out-0.6):0),len,out);if(len>0.4&&out>0.4&&fits(r,box,true)&&(kind!=='hoist'&&sp!=='floor:k'||!solids.some(o=>o.room===r&&hit(box,o,0.1))))items.push(it={kind,x:box.x,z:box.z,w:len,d:out,yaw:0,side:0,top:0,room:r})}
      else if(kind==='column'){const n=items.filter(q=>q.room===r&&q.kind==='column').length;it=take(r,kind,cx_+(n&1?1:-1)*W*0.26,r.z0+D*(n<2?0.36:0.68),0,0,top,len,out)}
      else if(kind==='rack'){
        // rows with aisles between, running back from the front
        const n=items.filter(q=>q.room===r&&q.kind==='rack').length,cols=Math.max(1,Math.floor((W-2.4)/1.9)),rows=Math.max(1,Math.floor((D-2.2)/2.5));
        for(let i=n;i<cols*rows&&!it;i++)it=take(r,kind,r.x0+W*((i%cols)+1)/(cols+1),r.z0+2.2+(i/cols|0)*2.5,Math.PI/2,0,top,len,out);
      }else for(let i=0;i<12&&!it;i++){const q=i?0.35+i*0.05:0,a=i*2.4+R(),turn=kind==='armchair'?0:R()<0.5&&kind!=='loom'&&kind!=='cart'?Math.PI/2:0;
        let x=cx_+Math.cos(a)*q*(W/2-0.6),z=cz+Math.sin(a)*q*(D/2-0.6),yaw=turn;
        if(kind==='armchair'){const fire=items.find(o=>o.room===r&&o.kind==='hearth');if(fire){const n=items.filter(o=>o.room===r&&o.kind==='armchair').length,s=n&1?1:-1;x=fire.x+s*(0.85+i*0.05);z=fire.z-1.15-(i%3)*0.2;yaw=-s*0.75}}
        it=take(r,kind,x,z,yaw,0,top,len,out)}
    }else{
      const sides=sideOf[where].slice(),k=R()*sides.length|0;for(let i=0;i<sides.length&&!it;i++){const s=sides[(i+k)%sides.length];if(s==='front'&&(kind==='hearth'||kind==='stairs'||kind==='books'))continue;it=along(r,s,kind,len,out,top)}
    }
    if(it){spot(it,sp);if(kind==='bed'&&sp){const c=Math.cos(it.yaw),n=Math.sin(it.yaw),a=spots[spots.length-1];if(R()<0.6)spots.push({...a,who:roles[1],x:a.x+0.72*c,z:a.z-0.72*n})}}
  };
  const bring=BRINGS[who]||[],given=new Set();
  for(const r of rooms){
    const main=ROOMS[r.kind]||ROOMS.pantry;
    // beds, fires and benches of the trade first, then what the household brings, then the rest
    const head=main.slice(0,2),tail=main.slice(2);for(const l of head)furnish(r,l);
    bring.forEach(([k,line],i)=>{if(given.has(i))return;const mine=k==='*'?(HALLS.has(entry.kind)?!HALLS.has(r.kind):r===entry):r.kind===k;if(mine){given.add(i);furnish(r,line)}});
    for(const l of tail)furnish(r,l);
  }
  // shoes by the door; a child's smaller ones where there are children
  items.push({kind:'shoes',x:doorX-open/2-0.2,z:z0+0.16,w:0.3,d:0.3,yaw:0,top:0,room:entry,kids:who==='family'});
  // ---- light: each fire, and a lamp or candle's worth in each room ----
  const lamps=[];
  for(const it of items)if((it.kind==='hearth'||it.kind==='stove')&&lamps.length<3){const c=Math.cos(it.yaw),n=Math.sin(it.yaw);lamps.push([it.x-0.75*n,0.7,it.z-0.75*c,1.3,true])}
  const big=[...rooms].sort((a,b)=>(b===entry)-(a===entry)||(b.x1-b.x0)*(b.z1-b.z0)-(a.x1-a.x0)*(a.z1-a.z0));
  for(const r of big){if(lamps.length>=7)break;const a=(r.x1-r.x0)*(r.z1-r.z0);lamps.push([(r.x0+r.x1)/2,C-0.55,(r.z0+r.z1)/2,clamp(a/30,0.45,1.1)])}
  // somebody at home where nothing named anybody
  if(!spots.some(q=>q.act!=='lie'))spots.push({act:'stand',who:roles[0],x:doorX,z:z0+1.7,yaw:R()*TAU,y:0,room:entry});
  // a few about by day; everybody who has a bed at night
  const up=spots.filter(q=>q.act!=='lie'),most=name==='noble'||name==='family'||name==='workshop'?3+(R()*2|0):2+(R()*2|0);
  while(up.length>most)up.splice(R()*up.length|0,1);const who_=[...up,...spots.filter(q=>q.act==='lie').slice(0,4)];
  p={name,household:who,floor:L.floor,straw:!!L.straw,x0:X0,x1,z0,z1,zf,C,cx,width,depth,rooms,entry,inner,walls,items,solids,windows,lamps,spots:who_,mirror};
  cache.set(h,p);return p;
}

/* ---------- what the walk needs ---------- */
export function homePhysics(h,P){
  const p=homePlan(h),F=h.floorY,solids=[],decks=[],spots=[],hw=h.w/2,hd=h.d/2;
  const solid=(r,top)=>{const [x,z]=lotToWorld(h,r.x,r.z);solids.push({x,z,yaw:h.yaw,w:r.w,d:r.d,top})};
  for(const r of p.walls)solid(r,F+4);
  for(const r of p.solids)if(r.top>0)solid(r,F+r.top);
  // the rest of the house behind the room stays solid
  const fill=(a,b,c,d)=>{if(b-a>0.3&&d-c>0.3)solid({x:(a+b)/2,z:(c+d)/2,w:b-a,d:d-c},F+4)};
  fill(-hw,p.x0-T,-hd,hd);fill(p.x1+T,hw,-hd,hd);fill(p.x0-T,p.x1+T,p.z1+T,hd);
  const deck=(lx,lz,w,d,y0,y1)=>{const [x,z]=lotToWorld(h,lx,lz);decks.push({kind:'homefloor',x,z,yaw:h.yaw,w,d,y0,y1,rail:false})};
  deck(0,0,h.w,h.d,F,F);
  const [ax,az]=lotToWorld(h,h.doorX,-hd-1.3),low=Math.min(F,P.heightAt(ax,az));
  deck(h.doorX,-hd-0.65,h.open+0.4,1.3,low,F);
  p.spots.forEach((q,i)=>{const [x,z]=lotToWorld(h,q.x,q.z);spots.push({kind:'spot',act:q.act,x,y:F+q.y,z,yaw:h.yaw+q.yaw,seed:(h.seed*13.7+i*0.37)%1,home:true,who:q.who})});
  return {solids,decks,spots};
}
// the lot's one solid box steps aside for the walls, all in one go
export function openHome(P,h,phys){
  const box=P.lotSolid.get(h.i);if(box)box.off=true;
  for(const s of phys.solids)P.addSolid(s);for(const d of phys.decks)P.addDeck(d);
}
export function closeHome(P,h,phys){
  for(const s of phys.solids)P.removeSolid(s);for(const d of phys.decks)P.removeDeck(d);
  const box=P.lotSolid.get(h.i);if(box)box.off=false;
}
