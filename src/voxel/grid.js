// The voxel grid (docs/voxel.md): material ids, per-voxel flags, life timers and temperatures in typed arrays, the active set the sim works from, dirty chunks
// for the mesher, sphere carving, and the support pass that lets unsupported pieces come loose. Pure data: no THREE, runs in Node.
// Cells are (x,y,z) integers; index = x + sx*(z + sz*y), so sorting indices sorts bottom-up. World position = origin + cell*vs (meters).
import {MATERIALS,AIR,AMBIENT} from './materials.js';

export const CHUNK=16;
export const LOOSE=1;    // came loose: falls like rubble even though its material holds a shape
export const THROWN=2;   // placed by the player
export const SETTLED=4;  // came to rest as part of a fallen piece: it holds together, so resting anywhere holds all of it up (bodies.js)
const SPAN_CAP=250;

export function createGrid({sx,sy,sz,vs,ox=0,oy=0,oz=0}){
  const n=sx*sy*sz,cx=Math.ceil(sx/CHUNK),cy=Math.ceil(sy/CHUNK),cz=Math.ceil(sz/CHUNK),nc=cx*cy*cz;
  const G={sx,sy,sz,vs,ox,oy,oz,n,cx,cy,cz,nc,
    ids:new Uint16Array(n),flags:new Uint8Array(n),timer:new Uint8Array(n),
    temp:new Float32Array(n).fill(AMBIENT),   // deg C
    mark:new Uint8Array(n),active:[],
    dirty:new Set(),count:new Int32Array(nc),opaque:new Int32Array(nc),
    loosened:[],     // cells where a solid vanished or changed, waiting for a support pass
    changed:null};   // a Set while a shared visit has listeners: cells whose material or flags changed (share.js)
  const X=1,Z=sx,Y=sx*sz;
  G.step={x:X,y:Y,z:Z};
  G.idx=(x,y,z)=>x+sx*(z+sz*y);
  G.xyz=i=>{const y=i/Y|0,r=i-y*Y,z=r/sx|0;return[r-z*sx,y,z]};
  G.inBounds=(x,y,z)=>x>=0&&y>=0&&z>=0&&x<sx&&y<sy&&z<sz;
  G.get=(x,y,z)=>G.inBounds(x,y,z)?G.ids[x+sx*(z+sz*y)]:AIR;
  G.cellOf=(wx,wy,wz)=>[Math.floor((wx-ox)/vs),Math.floor((wy-oy)/vs),Math.floor((wz-oz)/vs)];
  G.center=(x,y,z)=>[ox+(x+0.5)*vs,oy+(y+0.5)*vs,oz+(z+0.5)*vs];
  const chunkOf=(x,y,z)=>(x/CHUNK|0)+cx*((z/CHUNK|0)+cz*(y/CHUNK|0));
  const solidLook=id=>id!==AIR&&!MATERIALS[id].clear;
  const touch=(x,y,z)=>{
    G.dirty.add(chunkOf(x,y,z));
    const lx=x%CHUNK,ly=y%CHUNK,lz=z%CHUNK;
    if(lx===0&&x>0)G.dirty.add(chunkOf(x-1,y,z));else if(lx===CHUNK-1&&x<sx-1)G.dirty.add(chunkOf(x+1,y,z));
    if(ly===0&&y>0)G.dirty.add(chunkOf(x,y-1,z));else if(ly===CHUNK-1&&y<sy-1)G.dirty.add(chunkOf(x,y+1,z));
    if(lz===0&&z>0)G.dirty.add(chunkOf(x,y,z-1));else if(lz===CHUNK-1&&z<sz-1)G.dirty.add(chunkOf(x,y,z+1));
  };
  const push=i=>{if(!G.mark[i]){G.mark[i]=1;G.active.push(i)}};
  G.push=push;
  // wake a cell and everything that could now move because of it: its six neighbors and the four that could slide down into it
  G.wake=(x,y,z)=>{
    const i=x+sx*(z+sz*y);push(i);
    if(x>0){push(i-X);if(y<sy-1)push(i-X+Y)}
    if(x<sx-1){push(i+X);if(y<sy-1)push(i+X+Y)}
    if(z>0){push(i-Z);if(y<sy-1)push(i-Z+Y)}
    if(z<sz-1){push(i+Z);if(y<sy-1)push(i+Z+Y)}
    if(y>0)push(i-Y);
    if(y<sy-1)push(i+Y);
  };
  G.write=(x,y,z,id,flags=0,timer=0)=>{
    const i=x+sx*(z+sz*y),old=G.ids[i];
    if(G.changed&&(old!==id||G.flags[i]!==flags)){G.changed.add(i);G.record?.add(i)}
    G.flags[i]=flags;G.timer[i]=timer;
    if(old===id)return i;
    G.ids[i]=id;
    const c=chunkOf(x,y,z);
    G.count[c]+=(id!==AIR)-(old!==AIR);G.opaque[c]+=solidLook(id)-solidLook(old);
    touch(x,y,z);
    return i;
  };
  // write and wake: what gameplay and the sim use. A new voxel with a life starts its timer (tenths of a second).
  G.set=(x,y,z,id,flags=0,rnd=Math.random)=>{
    if(!G.inBounds(x,y,z))return false;
    const m=MATERIALS[id],L=m.life;
    G.temp[x+sx*(z+sz*y)]=m.temp;
    G.write(x,y,z,id,flags,L?Math.min(255,Math.round((L[0]+rnd()*(L[1]-L[0]))*10)):0);
    G.wake(x,y,z);
    return true;
  };
  // world-building helper (no waking): call G.recount() after writing G.ids directly
  G.fill=(x0,y0,z0,x1,y1,z1,id)=>{
    for(let y=Math.max(0,y0);y<Math.min(sy,y1);y++)for(let z=Math.max(0,z0);z<Math.min(sz,z1);z++)for(let x=Math.max(0,x0);x<Math.min(sx,x1);x++)G.ids[x+sx*(z+sz*y)]=id;
  };
  G.recount=()=>{
    G.count.fill(0);G.opaque.fill(0);G.dirty.clear();
    for(let y=0,i=0;y<sy;y++)for(let z=0;z<sz;z++)for(let x=0;x<sx;x++,i++){const id=G.ids[i];G.temp[i]=MATERIALS[id].temp;if(!id)continue;const c=chunkOf(x,y,z);G.count[c]++;if(!MATERIALS[id].clear)G.opaque[c]++}
    for(let c=0;c<nc;c++)if(G.count[c])G.dirty.add(c);
  };
  // the voxels of a ball (world coordinates): visit(x,y,z,distance)
  G.ball=(wx,wy,wz,r,visit)=>{
    const x0=Math.max(0,Math.floor((wx-r-ox)/vs)),x1=Math.min(sx-1,Math.floor((wx+r-ox)/vs));
    const y0=Math.max(0,Math.floor((wy-r-oy)/vs)),y1=Math.min(sy-1,Math.floor((wy+r-oy)/vs));
    const z0=Math.max(0,Math.floor((wz-r-oz)/vs)),z1=Math.min(sz-1,Math.floor((wz+r-oz)/vs));
    for(let y=y0;y<=y1;y++)for(let z=z0;z<=z1;z++)for(let x=x0;x<=x1;x++){
      const d=Math.hypot(ox+(x+0.5)*vs-wx,oy+(y+0.5)*vs-wy,oz+(z+0.5)*vs-wz);
      if(d<=r)visit(x,y,z,d);
    }
  };
  // break a ball of voxels with `power` swings' worth of damage, or whichever of them `power(x,y,z,id)` says (tools.js). Returns
  // {counts:{materialId:voxels}, removed:[index], total}
  G.carve=(wx,wy,wz,r,power=Infinity,also=null)=>{
    const counts={},removed=[],thrown={};   // (thrown: how many of each a player had put there)
    const chosen=new Set();
    const take=(x,y,z)=>{
      const i=x+sx*(z+sz*y),id=G.ids[i],m=MATERIALS[id];
      if(id===AIR||m.hardness===Infinity||(typeof power==='function'?!power(x,y,z,id):m.hardness>power))return;
      chosen.add(i);
    };
    G.ball(wx,wy,wz,r,take);
    if(also&&G.inBounds(...also))take(...also);   // the cell that was aimed at, however small the ball is at this resolution
    // all judged first, then taken: a trunk does not become a twig while the same bite is eating it
    for(const i of chosen){const id=G.ids[i];counts[id]=(counts[id]||0)+1;if(G.flags[i]&THROWN)thrown[id]=(thrown[id]||0)+1;removed.push(i);G.set(...G.xyz(i),AIR)}
    for(const i of removed){
      G.loosened.push(i);
      // liquid around the hole gets restless again, so a scoop out of a pool closes over
      for(const j of [i-X,i+X,i-Z,i+Z,i+Y,i+Y-X,i+Y+X,i+Y-Z,i+Y+Z,i-Y])if(j>=0&&j<n&&G.ids[j]&&MATERIALS[G.ids[j]].phase==='liquid'){G.timer[j]=120;push(j)}
    }
    return{counts,removed,thrown,total:removed.length};
  };

  /* ---------- support ---------- */
  const leafy=id=>MATERIALS[id].grip==='foliage';
  const holds=id=>id!==AIR&&(MATERIALS[id].phase==='solid'||MATERIALS[id].phase==='powder');
  // how many cells of each column stand unbroken on the floor: those need no checking
  const columnTop=(cache,x,z)=>{
    const k=x+sx*z;let t=cache.get(k);
    if(t===undefined){t=0;while(t<sy&&holds(G.ids[k%sx+sx*((k/sx|0)+sz*t)]))t++;cache.set(k,t)}
    return t;
  };
  const spanOf=id=>Math.min(SPAN_CAP,Math.round(MATERIALS[id].bond/vs));
  // Flood the solids next to `seeds` that do not stand on their own column, and turn loose whatever cannot trace a short enough path back to the ground.
  // The flood is capped: what it cannot finish is assumed to hold. Returns how many voxels came loose.
  G.support=(seeds,cap=60000,building=false)=>{
    const cols=new Map(),region=new Map();   // cell index -> best cost found (Infinity until reached)
    const queue=[];
    const consider=(x,y,z)=>{
      const i=x+sx*(z+sz*y),id=G.ids[i];
      if(id===AIR||MATERIALS[id].phase!=='solid'||(G.flags[i]&LOOSE)||region.has(i))return;
      if(y<columnTop(cols,x,z))return;
      region.set(i,Infinity);queue.push(i);
    };
    const around=(i,visit)=>{
      const [x,y,z]=G.xyz(i);
      if(x>0)visit(x-1,y,z,0);if(x<sx-1)visit(x+1,y,z,0);
      if(z>0)visit(x,y,z-1,0);if(z<sz-1)visit(x,y,z+1,0);
      if(y>0)visit(x,y-1,z,-1);if(y<sy-1)visit(x,y+1,z,1);
    };
    for(const i of seeds){const [x,y,z]=G.xyz(i);consider(x,y,z);around(i,consider)}
    let head=0;
    while(head<queue.length&&region.size<cap)around(queue[head++],consider);
    const buckets=[[]];
    const reach=(i,cost)=>{if(cost<region.get(i)){region.set(i,cost);(buckets[cost]||(buckets[cost]=[])).push(i)}};
    // held from the side by a standing column, or (past the cap) simply trusted
    for(let q=0;q<queue.length;q++){
      const i=queue[q],span=spanOf(G.ids[i]);
      around(i,(x,y,z,dy)=>{
        const j=x+sx*(z+sz*y),jid=G.ids[j];
        if(!holds(jid)||region.has(j))return;
        if(dy<0&&(G.flags[i]&SETTLED)){reach(i,0);return}
        if(y<columnTop(cols,x,z)){if(dy<0)reach(i,0);else if(span>=1)reach(i,1)}
        else if(q>=head&&MATERIALS[jid].phase==='solid'&&!(G.flags[j]&LOOSE))reach(i,0);
      });
    }
    for(let c=0;c<buckets.length;c++){
      const b=buckets[c];if(!b)continue;
      for(let k=0;k<b.length;k++){
        const i=b[k];if(region.get(i)!==c)continue;
        const bond=MATERIALS[G.ids[i]].bond;
        around(i,(x,y,z,dy)=>{
          const j=x+sx*(z+sz*y);if(!region.has(j))return;
          if(G.flags[i]&G.flags[j]&SETTLED){reach(j,c);return}   // one fallen piece
          // leaves stay with their tree: joined to wood or to other leaves that hold, they hold, however far out
          if(!building&&leafy(G.ids[j])&&(leafy(G.ids[i])||MATERIALS[G.ids[i]].grip==='fiber')){reach(j,c);return}
          const nb=MATERIALS[G.ids[j]].bond,fresh=nb<bond;
          if(dy===1){reach(j,fresh?0:c);return}   // resting on something that holds
          const cost=fresh?1:c+1;
          if(cost<=spanOf(G.ids[j]))reach(j,cost);
        });
      }
    }
    const fell=[];
    for(const [i,cost] of region){
      if(cost!==Infinity)continue;
      const [x,y,z]=G.xyz(i);
      G.flags[i]=(G.flags[i]|LOOSE)&~SETTLED;G.wake(x,y,z);fell.push(i);G.changed?.add(i);
    }
    G.fallen=fell;
    return fell.length;
  };
  // world building: of `seeds` (by default every solid), the ones nothing holds up. Changes nothing.
  G.unsupported=(seeds=null)=>{
    const all=seeds||[];
    if(!seeds)for(let i=0;i<n;i++)if(G.ids[i])all.push(i);
    const before=G.flags.slice();
    G.support(all,n+1,true);   // (building: leaves are trimmed to their reach, so the canopies keep their shape)
    const out=all.filter(i=>(G.flags[i]&LOOSE)&&!(before[i]&LOOSE));
    G.flags.set(before);
    for(const i of G.active)G.mark[i]=0;G.active.length=0;
    return out;
  };
  // run the pending support pass, if any
  G.settle=()=>{
    if(!G.loosened.length)return 0;
    const seeds=G.loosened.splice(0,4000),n=G.support(seeds);
    if(n)G.onLoose?.(G.fallen,seeds);   // rigid bodies take what holds together (bodies.js); the rest crumbles
    return n;
  };
  return G;
}
