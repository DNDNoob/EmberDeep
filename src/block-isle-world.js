// The blocky island's voxel terrain: seeded generation, collision queries, line of sight and paths. Pure (no three.js).
// A cell (cx,cz) covers x in [cx-HALF, cx-HALF+1); layer j covers y in [j, j+1]. The beach is one layer (walk height 1),
// the sea is every column with no block, and the water surface sits at SEA.
import {mulberry32} from './lib/rng.js';
import {clamp} from './lib/math.js';

export const SIZE=48,HALF=24,TOP=13,SEA=0.72,RADIUS=0.3,BODY=1.75;
export const AIR=0,GRASS=1,DIRT=2,SAND=3,LOG=4,PLANK=6,STONE=7,DECK=8,TRUNK=9,THATCH=10;
// a palm trunk is slimmer than its cell: half its width, and how far each of its four levels leans
export const PALM_HALF=0.36;
const LEAN=[0,0.03,0.07,0.11];

// the dock, the fenced pen beside it, the door back out, the stump and where you arrive (all in meters)
export const DOCK={x0:-2,x1:2,z0:11,z1:22};
export const PEN={x0:2,x1:7,z0:14,z1:19,gate0:15.6,gate1:17.4};
export const DOOR={x:0,z:21.3};
export const STUMP={x:-1.1,z:15.2};
export const START={x:0,z:19};
export const SIGN_POSTS=0.68;   // the sign's two posts, either side of the stump

const BIG={x:-8,z:-9,r:8,h:5.6},SMALL={x:9,z:-13,r:5.5,h:3.2},HUT={x0:5,x1:11,z0:-4,z1:1,door:7};
const CENTER={x:0,z:-5,r:16};
export const ROOF=3;   // the hut roof's stepped layers, each inset one block

// a box the body cannot pass: fences, the stump and the door frame (top = the height that clears it)
const thin=(x0,x1,z0,z1,top)=>({x0,x1,z0,z1,top});
export const PROPS=[
  thin(PEN.x0,PEN.x1,PEN.z0-0.09,PEN.z0+0.09,2.1),thin(PEN.x0,PEN.x1,PEN.z1-0.09,PEN.z1+0.09,2.1),thin(PEN.x1-0.09,PEN.x1+0.09,PEN.z0,PEN.z1,2.1),
  thin(PEN.x0-0.09,PEN.x0+0.09,PEN.z0,PEN.gate0,2.1),thin(PEN.x0-0.09,PEN.x0+0.09,PEN.gate1,PEN.z1,2.1),
  thin(STUMP.x-0.4,STUMP.x+0.4,STUMP.z-0.4,STUMP.z+0.4,1.62),
  ...[-1,1].map(s=>thin(STUMP.x+s*SIGN_POSTS-0.08,STUMP.x+s*SIGN_POSTS+0.08,STUMP.z-0.66,STUMP.z-0.5,5)),
  thin(DOOR.x-1,DOOR.x+1,DOOR.z-0.25,DOOR.z+0.25,3.5),
];

export function islandWorld(seed){
  const rnd=mulberry32((seed>>>0)^0x1517);
  const grid=new Uint8Array(SIZE*SIZE*TOP);
  const at=(cx,j,cz)=>cx<0||cz<0||cx>=SIZE||cz>=SIZE||j<0||j>=TOP?AIR:grid[(j*SIZE+cz)*SIZE+cx];
  const set=(cx,j,cz,t)=>{if(cx>=0&&cz>=0&&cx<SIZE&&cz<SIZE&&j>=0&&j<TOP)grid[(j*SIZE+cz)*SIZE+cx]=t};
  const cell=v=>Math.floor(v)+HALF;
  const fill=(x,z,j,t)=>set(x+HALF,j,z+HALF,t);
  const get=(x,z,j)=>at(x+HALF,j,z+HALF);

  // ground: a lumpy disc with a sand ring, two hills and a little seeded noise
  const lumps=Array.from({length:9},()=>rnd()*6.283),noise=Array.from({length:14*14},()=>rnd());
  const vn=(x,z)=>{const u=(x+28)/4.2,v=(z+28)/4.2,i=Math.floor(u),j=Math.floor(v),a=u-i,b=v-j,n=(p,q)=>noise[((q%14)*14)+(p%14)];
    return (n(i,j)*(1-a)+n(i+1,j)*a)*(1-b)+(n(i,j+1)*(1-a)+n(i+1,j+1)*a)*b};
  const height=new Int8Array(SIZE*SIZE);
  for(let z=-HALF;z<HALF;z++)for(let x=-HALF;x<HALF;x++){
    const dx=x+0.5-CENTER.x,dz=z+0.5-CENTER.z,a=Math.atan2(dz,dx),d=Math.hypot(dx,dz);
    const R=CENTER.r+Math.sin(a*3+lumps[0])*0.8+Math.sin(a*5+lumps[1])*0.6;
    const landing=Math.abs(x+0.5)<5&&z>=4&&z<11;
    if(d>R&&!landing)continue;
    let h=1;
    if(!landing&&d<R-3){
      for(const m of [BIG,SMALL]){const k=1-Math.hypot(x+0.5-m.x,z+0.5-m.z)/m.r;if(k>0)h=Math.max(h,1+Math.round(Math.min(1,k*1.7)*m.h))}
      if(vn(x,z)>0.66)h=Math.max(h,2);
    }
    if(x>=HUT.x0-2&&x<HUT.x1+2&&z>=HUT.z0-1&&z<HUT.z1+4)h=1;
    height[(z+HALF)*SIZE+x+HALF]=h;
    const beach=d>R-3&&!landing||landing&&z>=8;
    for(let j=0;j<h;j++)fill(x,z,j,beach?SAND:j===h-1?GRASS:h-1-j<=2?DIRT:STONE);
  }
  // the tunnel clean through the big hill: two wide, two high
  const tunnel=[];
  for(let x=BIG.x-BIG.r-1;x<=BIG.x+BIG.r+1;x++)for(const z of [BIG.z-1,BIG.z]){
    if(height[(z+HALF)*SIZE+x+HALF]<2)continue;
    fill(x,z,1,AIR);fill(x,z,2,AIR);
    if(get(x,z,3)){fill(x,z,3,STONE);tunnel.push([x,z])}
    fill(x,z,0,STONE);
  }
  // the beach hut: a doorway on the south side, a window on the east, a stepped thatch roof
  for(let x=HUT.x0;x<HUT.x1;x++)for(let z=HUT.z0;z<HUT.z1;z++){
    fill(x,z,0,PLANK);
    const wall=x===HUT.x0||x===HUT.x1-1||z===HUT.z0||z===HUT.z1-1;
    if(wall)for(let j=1;j<4;j++)fill(x,z,j,(x===HUT.x0||x===HUT.x1-1)&&(z===HUT.z0||z===HUT.z1-1)?LOG:PLANK);
    for(let k=0;k<ROOF;k++)if(x>=HUT.x0+k&&x<HUT.x1-k&&z>=HUT.z0+k&&z<HUT.z1-k)fill(x,z,4+k,THATCH);
  }
  fill(HUT.door,HUT.z1-1,1,AIR);fill(HUT.door,HUT.z1-1,2,AIR);fill(HUT.x1-1,-2,2,AIR);
  // the dock and the pen's deck
  for(let x=DOCK.x0;x<PEN.x1;x++)for(let z=DOCK.z0;z<DOCK.z1;z++){
    if(x>=DOCK.x1&&!(z>=PEN.z0&&z<PEN.z1))continue;
    fill(x,z,0,DECK);
  }
  // palms: a slim four-level trunk, away from the hut, the tunnel mouths, the landing and each other. The fronds are overhead
  // scenery and no block; the trunk's cells collide only where the wood is drawn.
  const trees=[],trunks=new Map();
  const clear=(x,z)=>!(x>=HUT.x0-3&&x<HUT.x1+3&&z>=HUT.z0-3&&z<HUT.z1+4)&&!(Math.abs(z-BIG.z+0.5)<3&&Math.abs(x-BIG.x)>4&&Math.abs(x-BIG.x)<12)&&!(Math.abs(x)<5&&z>3);
  for(let n=0;n<600&&trees.length<10;n++){
    const x=Math.floor(CENTER.x+(rnd()*2-1)*12),z=Math.floor(CENTER.z+(rnd()*2-1)*12),h=height[(z+HALF)*SIZE+x+HALF];
    if(!h||!clear(x,z)||get(x,z,h-1)!==GRASS||trees.some(t=>Math.hypot(t.x-x,t.z-z)<4.6))continue;
    const [lx,lz]=[[1,0],[-1,0],[0,1],[0,-1]][(rnd()*4)|0],steps=LEAN.map(k=>[lx*k,lz*k]);
    trees.push({x,z,h,steps,seed:(rnd()*1e9)|0});
    steps.forEach((o,k)=>{fill(x,z,h+k,TRUNK);trunks.set(((h+k)*SIZE+z+HALF)*SIZE+x+HALF,o)});
  }
  // tall grass in patches (scenery you can stand in)
  const tufts=new Set();
  const floorOf=(x,z)=>height[(z+HALF)*SIZE+x+HALF];
  const patches=[[-7,2],[2,-12],[11,-7],[-13,0],[-1,-17]];
  for(const [px,pz] of patches)for(let dx=-2;dx<=2;dx++)for(let dz=-2;dz<=2;dz++){
    const x=px+dx,z=pz+dz,h=floorOf(x,z);
    if(!h||Math.abs(dx)+Math.abs(dz)>3||(dx||dz)&&rnd()<0.18||get(x,z,h-1)!==GRASS&&get(x,z,h-1)!==SAND||get(x,z,h))continue;
    tufts.add(x+','+z);
  }

  // is the point (x,z) of layer j inside something solid: a whole block, or the slim part of a trunk cell
  const solid=(x,j,z)=>{
    const cx=cell(x),cz=cell(z),t=at(cx,j,cz);
    if(t!==TRUNK)return t!==AIR;
    const [ox,oz]=trunks.get((j*SIZE+cz)*SIZE+cx);
    return Math.abs(x-Math.floor(x)-0.5-ox)<PALM_HALF&&Math.abs(z-Math.floor(z)-0.5-oz)<PALM_HALF;
  };
  // the cells a body of radius RADIUS at (x,z) rests over or bumps
  const corners=(x,z)=>[[x,z],[x-RADIUS,z-RADIUS],[x+RADIUS,z-RADIUS],[x-RADIUS,z+RADIUS],[x+RADIUS,z+RADIUS]];
  // the highest top under the body that is not above `y` (a hair of give)
  function groundAt(x,z,y){
    let g=-1;
    for(const [px,pz] of corners(x,z)){
      for(let j=Math.min(TOP-1,Math.floor(y+0.05)-1);j>=0;j--)if(solid(px,j,pz)){g=Math.max(g,j+1);break}
    }
    return g<0?Math.min(y,1):g;
  }
  // how high the feet may go before the head meets a block
  function ceilingAt(x,z,y){
    let c=Infinity;
    for(const [px,pz] of corners(x,z)){
      for(let j=Math.max(0,Math.ceil(y+1.2));j<TOP;j++)if(solid(px,j,pz)){c=Math.min(c,j-BODY-0.02);break}
    }
    return c;
  }
  // may a body with its feet at height y stand at (x,z): over land, not inside a block or a prop
  function blocked(x,z,y){
    if(!at(cell(x),0,cell(z)))return true;   // the sea
    for(const [px,pz] of corners(x,z)){
      for(let j=Math.max(0,Math.floor(y+0.05));j<=Math.floor(y+BODY);j++)if(solid(px,j,pz))return true;
    }
    for(const p of PROPS)if(y<p.top-0.05&&x>p.x0-RADIUS&&x<p.x1+RADIUS&&z>p.z0-RADIUS&&z<p.z1+RADIUS)return true;
    return false;
  }
  // clear line between two points, sampled every quarter meter
  function sees(a,b){
    const dx=b[0]-a[0],dy=b[1]-a[1],dz=b[2]-a[2],n=Math.ceil(Math.hypot(dx,dy,dz)/0.25);
    for(let i=1;i<n;i++){const k=i/n;if(solid(a[0]+dx*k,Math.floor(a[1]+dy*k),a[2]+dz*k))return false}
    return true;
  }

  // ---- paths for the islanders: places to stand are (cell, walk height) pairs, joined by one step up or two down
  const nodes=new Map(),key=(cx,cz,y)=>(y*SIZE+cz)*SIZE+cx;
  for(let cz=0;cz<SIZE;cz++)for(let cx=0;cx<SIZE;cx++){
    const x=cx-HALF,z=cz-HALF;
    if(z>=DOCK.z0-1)continue;
    for(let y=1;y<TOP-1;y++){
      const under=at(cx,y-1,cz);
      if(under&&under!==TRUNK&&!at(cx,y,cz)&&!at(cx,y+1,cz))nodes.set(key(cx,cz,y),{x:x+0.5,y,z:z+0.5,cx,cz});
    }
  }
  const nearestNode=(x,z,y=1)=>{
    let best=null,d=1e9;
    for(const n of nodes.values()){const k=(n.x-x)**2+(n.z-z)**2+(n.y-y)**2*0.6;if(k<d){d=k;best=n}}
    return best;
  };
  // breadth-first; returns the nodes after the start, or [] when there is no way
  function path(from,to){
    if(!from||!to||from===to)return [];
    const prev=new Map([[from,null]]),queue=[from];
    for(let h=0;h<queue.length;h++){
      const n=queue[h];
      for(const [ox,oz] of [[1,0],[-1,0],[0,1],[0,-1]]){
        for(const dy of [0,1,-1,-2]){
          const m=nodes.get(key(n.cx+ox,n.cz+oz,n.y+dy));
          if(!m||prev.has(m))continue;
          // headroom for the hop up or the drop down
          if(dy>0&&at(n.cx,n.y+1,n.cz)||dy<0&&at(m.cx,n.y+1,m.cz))continue;
          prev.set(m,n);
          if(m===to){const out=[];for(let q=m;q!==from;q=prev.get(q))out.unshift(q);return out}
          queue.push(m);
        }
      }
    }
    return [];
  }

  // where an islander might hide: indoors, in the tunnel, behind trunks and hills, in the grass
  const hides=[];
  const hide=(x,z,y)=>{const n=nearestNode(x,z,y);if(n&&!hides.includes(n)&&path(nearestNode(0,6),n).length)hides.push(n)};
  hide(HUT.x0+1.5,HUT.z0+1.5,1);hide(HUT.x1-1.5,HUT.z0+1.5,1);
  if(tunnel.length){const [x,z]=tunnel[Math.floor(tunnel.length*(0.35+rnd()*0.3))];hide(x+0.5,z+0.5,1)}
  for(const t of trees)hide(t.x+0.5,t.z-0.5,t.h);
  for(const [px,pz] of patches)if(tufts.has(px+','+pz))hide(px+0.5,pz+0.5,floorOf(px,pz));
  hide(BIG.x+0.5,BIG.z-BIG.r+0.5,1);hide(SMALL.x+0.5,SMALL.z-SMALL.r+0.5,1);hide((HUT.x0+HUT.x1)/2,HUT.z0-0.5,1);

  return {at,solid,groundAt,ceilingAt,blocked,sees,nodes,nearestNode,path,hides,trees,tunnel,tufts,floorOf,hut:HUT,
    clampPen(b){
      // a tagged visitor keeps to the pen and the dock beside it
      b.z=clamp(b.z,PEN.z0+0.4,DOCK.z1-0.35);
      b.x=clamp(b.x,DOCK.x0+0.35,b.z<PEN.z1-0.35?PEN.x1-0.4:DOCK.x1-0.35);
    }};
}
