// The ordinary houses one can walk into (docs/aritor.md "Homes"). Pure: the drawing (houses.js, assets/aritor-homes.js), the streaming
// (home-stream.js) and the tests read the same front and floor plan here. Nothing is planned for the city up front: homeOf(P,i) is a
// cheap test of one lot, run when somebody comes near it, and everything else is made from it and forgotten again.
//   frontOf(lot)     -> the bays of a house front: what the facade draws           lotAt(P,i) -> the lot as an object
//   homeOf(P,i)      -> the home record of lot i, or null where its door stays shut
//   homePlan(h)      -> {layout, room, C, walls, items, windows, lamps, spots, ...} in the lot's frame, y from its floor
//   homePhysics(h,P) -> {solids,decks,spots} in the world            openHome(P,h,phys) / closeHome(P,h,phys) put them in and take them out
import {LOT,FLAG} from './plan.js';
import {lotLook} from './material.js';
import {mulberry32} from '../lib/rng.js';
import {clamp} from '../lib/math.js';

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
  const doorX=w/2-(f.door+f.span/2)*f.bw;
  // the floor: at the facade's doorstep, raised where the land inside stands higher
  let g=0;for(let j=0;j<f.span;j++)g=Math.max(g,at(w/2-(f.door+j+0.5)*f.bw,-d/2-0.3)-y);
  let inside=-1e9;const nx=Math.ceil(w/3),nz=Math.ceil(d/3);
  for(let a=0;a<=nx;a++)for(let b=0;b<=nz;b++)inside=Math.max(inside,at((a/nx-0.5)*w,(b/nz-0.5)*d)-y);
  g=Math.max(g,inside+0.04);
  const floorY=y+g+0.02,rise=floorY-at(doorX,-d/2-1.3),H=l.floors*FLOOR_H,C=Math.min(3.05,H-g-0.08);
  if(rise>1.05||floorY-at(doorX,-d/2-0.3)>1.05||C<2.5)return null;
  return {...l,front:f,doorX,open:f.open,g,floorY,C,oh:Math.min(f.oh,C-0.05)};
}

/* ---------- floor plans as data ---------- */
// what can stand in a room: [along its wall, out from it, solid to this height (0: walk through)]
export const PIECES={
  bed:[1.15,2.0,0.7],pallet:[0.95,1.9,0.35],cradle:[0.9,0.55,0.6],hearth:[1.9,0.6,2.2],table:[1.8,0.85,0.8],smalltable:[0.85,0.75,0.8],stool:[0.38,0.38,0],
  chair:[0.55,0.55,0],bench:[1.6,0.36,0.45],chest:[1.0,0.5,0.6],dresser:[1.5,0.45,2],jars:[1.0,0.45,0.7],barrels:[1.3,0.6,0.9],crates:[1.5,0.9,1.4],sacks:[1.3,0.8,0.8],
  workbench:[2.1,0.75,0.95],loom:[1.5,1.1,1.5],kiln:[1.3,1.1,1.6],desk:[1.5,0.75,0.8],books:[1.8,0.4,2.2],globe:[0.7,0.7,1.2],sideboard:[1.8,0.5,0.95],
  statue:[0.8,0.8,2.2],column:[0.5,0.5,3],urn:[0.6,0.6,1],trough:[1.8,0.55,0.6],stall:[0.14,2.2,1.3],hay:[1.6,1.1,0.8],tack:[1.4,0.2,0],bucket:[0.45,0.45,0],
  stairs:[2.7,0.95,2.5],shutdoor:[1.15,0.1,0],banner:[1.0,0.06,0],hanging:[1.6,0.06,0],rug:[2.0,1.4,0],carpet:[1.3,4,0],
};
// each piece: [kind or 'a|b', u, v, spot]. u -1..1 across the room (+-1: against that side wall), v 0 front .. 1 back wall; v '*' repeats
// it down the wall. A spot is [act, along, out, turn] from the piece: who is there and which way they face (0: toward the room).
const LAYOUTS={
  oneroom:{w:6.5,d:7,floor:'earth',lamps:1,pieces:[
    ['hearth',0.3,1,['stand',0.3,0.75,Math.PI]],['pallet',-1,0.85],['pallet|chest',-1,0.2],['smalltable',0.55,0.45,['sit',0,0.6,0]],['stool',0.55,0.62],['stool',0.85,0.45],
    ['jars',1,0.9],['chest|sacks',1,0.1],['bucket',0.7,1],['rug',0,0.4]]},
  craftsman:{w:8.5,d:8.5,floor:'boards',lamps:2,pieces:[
    ['workbench',1,0.3,['hammer',0,0.8,Math.PI]],['tack',1,0.3],['hearth',-0.25,1,['sit',0.8,0.9,2.3]],['bed',-1,0.95],['dresser',1,0.95],['table',-0.5,0.45,['sit',-0.4,0.75,0]],
    ['bench',-0.5,0.62],['barrels|crates',-1,0.1],['sacks|jars',1,0.7],['stool',0.1,0.85],['shutdoor',0.65,1]]},
  family:{w:9,d:9,floor:'boards',lamps:2,pieces:[
    ['hearth',-1,0.6,['stand',0.2,0.8,Math.PI]],['table',0.2,0.55,['sit',-0.5,0.75,0]],['bench',0.2,0.7],['bench',0.2,0.4,['sit',0.4,0,Math.PI]],
    ['dresser',-0.45,1],['bed',1,1],['bed|chest',0.55,1],['cradle',1,0.6],['jars',-1,0.95],['chest',1,0.25],['sacks|barrels',-1,0.1],['rug',-0.45,0.62],['shutdoor',0.1,1],['hanging',-1,0.2]]},
  parlor:{w:11,d:10,floor:'boards',lamps:3,hall:true,pieces:[
    ['hearth',1,0.55,['sit',0.9,1.0,2.4]],['chair',0.6,0.42],['chair',0.6,0.7,['sit',0,0,-0.6]],['smalltable',0.62,0.56],['sideboard',0.55,1],['rug',0.55,0.56],
    ['stairs',-1,0.9],['bench',-1,0.2,['sit',0,0,0]],['chest',-1,0.45],['urn',0.1,1],['dresser',1,0.95],['books|chest',1,0.12],['hanging',1,0.28],['shutdoor',-0.35,1]]},
  noble:{w:15,d:13,floor:'marble',lamps:4,pieces:[
    ['carpet',0,0.45],['stairs',-1,0.95],['stairs',1,0.95],['statue',0,1,['stand',1.3,0.3,0]],['column',-0.45,0.35],['column',0.45,0.35],['column',-0.45,0.68],['column',0.45,0.68],
    ['bench',-1,0.3,['sit',0,0,0]],['bench',1,0.3],['urn',-1,0],['urn',1,0],['sideboard',1,0.55,['stand',0.3,0.8,Math.PI]],['banner',-0.55,1],['banner',0.55,1],['hanging',-1,0.55],['shutdoor',-0.3,1],['shutdoor',0.3,1]]},
  warehouse:{w:12,d:12,floor:'stone',lamps:2,pieces:[
    ['crates|barrels',-0.45,0.7],['crates',0.45,0.78],['sacks|barrels',0.5,0.35],['crates',-0.55,0.22],
    ['crates|barrels',-1,'*'],['sacks|crates|barrels',1,'*'],['crates',-0.3,1],['barrels',0.3,1],['sacks',0,0.75],['desk',0.55,0.12,['read',0,0.6,Math.PI]],['stool',0.55,0.02],
    ['crates',-0.35,0.45,['stand',1.2,0,1.57]],['barrels|sacks',0.4,0.55],['shutdoor',0,1]]},
  stable:{w:10,d:11,floor:'earth',lamps:2,straw:true,pieces:[
    ['stall',-1,0.2],['stall',-1,0.47],['stall',-1,0.74],['stall',-1,1],['trough',-1,0.33],['hay',-1,0.62,['stand',0,1.4,0]],['trough',-1,0.88],['stall',1,0.6],['stall',1,0.85],['hay',1,0.74],['hay',1,1],['hay',0.35,1],
    ['tack',1,0.38],['barrels',1,0.18],['sacks',-0.2,1],['bench',1,0,['sit',0,0,0]],['bucket',0.2,0.75],['bucket',-0.25,0.25],['crates',0.15,0.5]]},
  workshop:{w:11,d:10,floor:'stone',lamps:3,pieces:[
    ['kiln',1,1,['stand',0,1.0,Math.PI]],['workbench',-1,0.3,['hammer',0,0.8,Math.PI]],['tack',-1,0.3],['workbench',-1,0.75,['stand',0.4,0.8,Math.PI]],['loom|workbench',1,0.45,['sit',0,0.9,Math.PI]],
    ['crates',-0.35,1],['barrels',0.3,1],['jars|sacks',1,0.1],['smalltable',0.15,0.55],['stool',0.15,0.68],['sacks',-1,0],['shutdoor',-0.05,1]]},
  tenement:{w:3.6,d:15,floor:'boards',lamps:3,pieces:[
    ['shutdoor',-1,0.22],['shutdoor',1,0.38],['shutdoor',-1,0.55],['shutdoor',1,0.7],['shutdoor',-1,0.88],['stairs',1,1],['bucket',-1,0.4],['jars',-1,0.04],['bench',1,0.12,['sit',0,0,0]],
    ['shutdoor',0,1],['hanging',-1,0.72]]},
  scholar:{w:9.5,d:9,floor:'boards',lamps:3,pieces:[
    ['books',-1,'*'],['books',-0.45,1],['books',0.25,1],['desk',0.45,0.55,['read',0,0.65,Math.PI]],['chair',0.45,0.68],['globe',0.8,0.8],['bed',1,1],['hearth',1,0.35,['sit',0.7,1.0,2.4]],
    ['chair',0.62,0.3],['chest',1,0.02],['rug',0.35,0.55],['smalltable',-0.3,0.4],['stool',-0.3,0.28]]},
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

const cache=new WeakMap();
export function homePlan(h){
  let p=cache.get(h);if(p)return p;
  const name=layoutFor(h),L=LAYOUTS[name],R=rng(h.seed,0x40de),f=h.front,hw=h.w/2,hd=h.d/2,C=h.C,doorX=h.doorX,open=h.open;
  const zf=f.shop?SHOP_DEPTH:T,z0=-hd+zf,depth=Math.min(hd-T-z0,L.d),z1=z0+depth;
  // the room is as wide as the layout wants, round the door, and no wider than the house
  const width=Math.min(h.w-2*T,Math.max(L.w,open+1.4)),x0=clamp(doorX-width/2,-hw+T,hw-T-width),x1=x0+width,cx=(x0+x1)/2,rx=width/2;
  const mirror=R()<0.5?-1:1,walls=[],items=[],spots=[],solids=[];
  const rect=(x,z,w,d)=>({x,z,w,d}),hit=(a,b,gap=0.02)=>Math.abs(a.x-b.x)<(a.w+b.w)/2+gap&&Math.abs(a.z-b.z)<(a.d+b.d)/2+gap;
  // the walls, as boxes a walker meets; the front stands either side of the door
  const wall=(a,b,c,d)=>{if(b-a>0.02&&d-c>0.02)walls.push(rect((a+b)/2,(c+d)/2,b-a,d-c))};
  wall(x0-T,doorX-open/2,-hd,z0);wall(doorX+open/2,x1+T,-hd,z0);wall(x0-T,x0,z0,z1);wall(x1,x1+T,z0,z1);wall(x0-T,x1+T,z1,z1+T);
  // a partition from front to back with a doorway: a hall and a room off it
  let part=null;
  if(L.hall&&width>6.5){const q=x1-doorX>doorX-x0?1:-1,px=doorX+q*(open/2+0.75);
    if((q>0?x1-px:px-x0)>2.8){const at=z0+depth*0.42;part={x:px,side:q,a:at,b:at+1.5};wall(px-0.07,px+0.07,z0,part.a);wall(px-0.07,px+0.07,part.b,z1)}}
  const door=rect(doorX,z0+0.8,open+0.3,1.7);
  const free=r=>!walls.some(o=>hit(r,o,-0.01))&&!(part&&hit(r,rect(part.x,(part.a+part.b)/2,1.6,part.b-part.a),0));
  const place=(kind,u,v,spot)=>{
    const [len,out,top]=PIECES[kind],side=Math.abs(u)===1?u:0,back=!side&&v===1;
    let w=side?out:len,d=side?len:out;if(kind==='carpet'){d=Math.min(depth-1.2,len*5);w=len}
    if(w>width-0.1||d>depth-0.1)return false;
    let ax=cx+u*(rx-w/2),az=z0+d/2+v*(depth-d);
    if(part&&!side&&!back&&Math.abs(ax-part.x)<w/2+0.3){ax=part.x+part.side*(w/2+0.6);if(ax+w/2>x1||ax-w/2<x0)return false}
    const flat=kind==='rug'||kind==='carpet',hung=kind==='banner'||kind==='hanging'||kind==='tack';
    const r=rect(ax,az,w,d);
    if(!flat&&(hit(r,door,0)||!free(r)||solids.some(o=>hit(r,o))))return false;
    // yaw turns the piece so that its back (+z of its own frame) is to its wall
    const yaw=side?side*Math.PI/2:back?0:v===0?Math.PI:0;
    const it={kind,x:ax,z:az,w:len,d:kind==='carpet'?d:out,yaw,side,top};items.push(it);
    if(!flat&&!hung&&kind!=='shutdoor')solids.push({...r,top});
    if(spot){const [act,along,o,turn]=spot,c=Math.cos(yaw),n=Math.sin(yaw),lx=along,lz=-o;
      spots.push({act,x:ax+lx*c+lz*n,z:az-lx*n+lz*c,yaw:yaw+turn,y:0})}
    return true;
  };
  for(const [kinds,u,v,spot] of L.pieces){
    const list=kinds.split('|'),m=u*mirror;
    if(v==='*'){let s=0.06;for(let n=0;n<6&&s<0.96;n++){const k=list[R()*list.length|0];place(k,m,s);s+=(PIECES[k][0]+0.35)/Math.max(2,depth-PIECES[k][0])}}
    else{const k=list[R()*list.length|0];place(k,m,clamp(v+(v>0&&v<1?(R()-0.5)*0.08:0),0,1),spot)}
  }
  // small things along what wall is left
  if(name!=='noble'&&name!=='tenement')for(let n=0,got=0;n<14&&got<2+width*depth/30;n++){const q=R()<0.5?-1:1;if(place(['jars','bucket','sacks','stool','chest','barrels'][R()*6|0],q,R()))got++}
  // windows where the front shows them: one in the middle of each bay, at the height the facade has it
  const windows=[];
  for(let b=0;b<f.nb;b++){
    const t=f.types[b];if(t!=='window'&&t!=='shop')continue;
    const x=hw-(b+0.5)*f.bw,half=t==='shop'?f.bw/2-0.25:Math.min(0.46,f.bw*0.2);
    if(x-half<x0+0.1||x+half>x1-0.1||Math.abs(x-doorX)<open/2+half+0.05)continue;
    windows.push({x,half,y0:t==='shop'?0.85:1.0,y1:Math.min(t==='shop'?2.3:2.15,C-0.3),shop:t==='shop'});
  }
  const lamps=[];
  for(const it of items)if(it.kind==='hearth'){const c=Math.cos(it.yaw),n=Math.sin(it.yaw);lamps.push([it.x-0.75*n,0.7,it.z-0.75*c,1.5,true])}
  for(let k=0;k<L.lamps&&lamps.length<4;k++)lamps.push([cx+(L.lamps>2&&width>7?(k%2?0.3:-0.3)*width:0),C-0.55,z0+depth*(k+0.6)/(L.lamps+0.2),name==='oneroom'?0.6:0.95]);
  // somebody at home where the layout named nobody who fits
  const stand={act:'stand',x:cx+(R()-0.5)*width*0.4,z:z0+depth*0.55,yaw:R()*6.28,y:0};
  const clear=q=>Math.abs(q.x-cx)<rx-0.2&&q.z>z0+0.2&&q.z<z1-0.2&&!solids.some(o=>o.top>0.6&&hit(rect(q.x,q.z,0.35,0.35),o,0));
  let who=spots.filter(clear);if(!who.length&&clear(stand))who=[stand];
  // most homes have one or two about
  const most=name==='noble'||name==='family'||name==='workshop'?2+(R()*2|0):1+(R()*2|0);while(who.length>most)who.splice(R()*who.length|0,1);
  p={name,floor:L.floor,straw:!!L.straw,x0,x1,z0,z1,zf,C,cx,width,depth,part,walls,items,solids,windows,lamps,spots:who,mirror};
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
  p.spots.forEach((q,i)=>{const [x,z]=lotToWorld(h,q.x,q.z);spots.push({kind:'spot',act:q.act,x,y:F+q.y,z,yaw:h.yaw+q.yaw,seed:(h.seed*13.7+i*0.37)%1,home:true,who:(h.seed*7+i)%2<1?'townswoman':'townsman'})});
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
