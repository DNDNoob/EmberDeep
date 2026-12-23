// Objects built from blocks (docs/voxel.md, "Made things"). An object is nothing but its blocks: a Map of cell -> material name in a 10x10x10 volume,
// held by its lowest layer. What it does is computed from that shape and those materials, never looked up by what it looks like. Pure data: no
// THREE, runs in Node (tools/voxel_test.mjs).
import {MATERIALS,MAT} from './materials.js';
import {clamp} from '../lib/math.js';

export const N=10;
// One block: drawn and weighed as a 5 cm cube; it takes (and gives back) a sixteenth of a handful of supply.
export const BLOCK={size:0.05,liters:0.125,handfuls:1/16};
export const key=(x,y,z)=>x+N*(z+N*y);
export const cellAt=k=>[k%N,k/(N*N)|0,(k/N|0)%N];
export const inVolume=(x,y,z)=>x>=0&&y>=0&&z>=0&&x<N&&y<N&&z<N;
const SIDES=[[1,0,0],[-1,0,0],[0,1,0],[0,-1,0],[0,0,1],[0,0,-1]];
const matOf=name=>MATERIALS[MAT[name]];

// what holds a shape at all: solids and loose stuff (which falls apart when made)
export const buildable=name=>{const m=name&&matOf(name);return!!m&&(m.phase==='solid'||m.phase==='powder')&&m.hardness!==Infinity};
const lowest=cells=>Math.min(...[...cells.keys()].map(k=>cellAt(k)[1]));
const highest=cells=>Math.max(...[...cells.keys()].map(k=>cellAt(k)[1]));

// the blocks joined face to face with the lowest layer (the grip), or with `start`
function reach(cells,start){
  const seen=new Set(start),queue=[...seen];
  for(let h=0;h<queue.length;h++){
    const [x,y,z]=cellAt(queue[h]);
    for(const [dx,dy,dz] of SIDES){
      if(!inVolume(x+dx,y+dy,z+dz))continue;
      const k=key(x+dx,y+dy,z+dz);
      if(cells.has(k)&&!seen.has(k)){seen.add(k);queue.push(k)}
    }
  }
  return seen;
}
export const connected=cells=>cells.size>0&&reach(cells,[cells.keys().next().value]).size===cells.size;
// take away whatever is no longer joined to the grip; returns what came off
export function trim(cells){
  const off=new Map();
  if(!cells.size)return off;
  const y0=lowest(cells),held=reach(cells,[...cells.keys()].filter(k=>cellAt(k)[1]===y0));
  for(const [k,m] of cells)if(!held.has(k)){off.set(k,m);cells.delete(k)}
  return off;
}

// The empty cells that would keep a liquid: from them there is no way out sideways or down. Flooded backward from outside, sideways and up.
export function cavity(cells){
  const out=new Set(),queue=[];
  const leak=(x,y,z)=>{if(!inVolume(x,y,z))return;const k=key(x,y,z);if(!cells.has(k)&&!out.has(k)){out.add(k);queue.push(k)}};
  for(let y=0;y<N;y++)for(let i=0;i<N;i++){leak(0,y,i);leak(N-1,y,i);leak(i,y,0);leak(i,y,N-1)}
  for(let x=0;x<N;x++)for(let z=0;z<N;z++)leak(x,0,z);
  for(let h=0;h<queue.length;h++){
    const [x,y,z]=cellAt(queue[h]);
    leak(x+1,y,z);leak(x-1,y,z);leak(x,y,z+1);leak(x,y,z-1);leak(x,y+1,z);
  }
  const inside=[];
  for(let k=0;k<N*N*N;k++)if(!cells.has(k)&&!out.has(k))inside.push(k);
  return inside;
}

// how well a material bites when it is the part that lands: a covalent network keeps an edge, soft and brittle stuff less, loose grains hardly
function bite(m){
  if(m.phase==='powder')return 0.25;
  const h=Number.isFinite(m.hardness)?m.hardness:1;
  return m.bondType==='network'&&m.grip!=='fiber'?h+1:m.bondType==='metallic'?h:h*0.75;
}
// hits a part takes before it gives, by how its grains hold on to each other (chem/bonds.js grips)
const LASTS={adamant:300,welded:90,soft:35,interlocked:30,fiber:14,waxy:4,fused:3,crystal:3,foliage:2,packed:0,contact:0,damp:0,film:0};
const BRITTLE=new Set(['fused','crystal']);
const MELT_FLOOR=65;   // nothing in the open air of the valley melts in your hand (ice included): it takes a heat source

// How much the object as a whole can take: the weakest blocks it cannot do without. Going up from the weakest grade, the first one whose loss (with
// all weaker ones) would leave no way from the grip to the working end is the limit. Weaker blocks off that path are only trimmings.
function loadPath(cells,y0,y1){
  const lasts=name=>LASTS[matOf(name).grip]??4;
  for(const t of [...new Set([...cells.values()].map(lasts))].sort((a,b)=>a-b)){
    const strong=new Map([...cells].filter(([,m])=>lasts(m)>t));
    const held=strong.size?reach(strong,[...strong.keys()].filter(k=>cellAt(k)[1]===y0)):new Set();
    if([...held].some(k=>cellAt(k)[1]>=y1-1))continue;
    return{tough:t,brittle:[...cells.values()].some(m=>lasts(m)===t&&BRITTLE.has(matOf(m).grip)),
      weak:[...cells].filter(([,m])=>lasts(m)<t).map(([k,name])=>({k,name,lasts:lasts(name)}))};
  }
  return{tough:0,brittle:false,weak:[]};
}

// One swing's wear on the trimmings: now and then the farthest weak block chips off (the weaker it is, the sooner), with whatever hung on it.
// Changes `obj.cells`; returns what came off.
export function wear(obj,s){
  obj.used=(obj.used||0)+1;
  const due=s.weak.filter(w=>obj.cells.has(w.k)&&obj.used%Math.max(1,w.lasts)===0);
  if(!due.length)return new Map();
  due.sort((a,b)=>cellAt(b.k)[1]-cellAt(a.k)[1]||a.k-b.k);
  const off=new Map([[due[0].k,due[0].name]]);
  obj.cells.delete(due[0].k);
  for(const [k,m] of trim(obj.cells))off.set(k,m);
  return off;
}

// Everything an object does, from its blocks alone.
export function stats(cells){
  const n=cells.size;
  if(!n)return{blocks:0,mass:0,height:0,power:0,edge:0,swing:0.3,reach:2.8,radius:0.2,hits:0,sharp:0,brittle:false,crumbles:false,flammable:false,melts:null,holds:0,weak:[],word:'nothing',head:null,label:'Nothing'};
  const y0=lowest(cells),y1=highest(cells),height=y1-y0+1;
  let mass=0,head=null,best=-1,flammable=false,melts=null;
  const {tough,brittle,weak}=loadPath(cells,y0,y1);
  const layers=new Array(height).fill(0),end=[];
  for(const [k,name] of cells){
    const m=matOf(name),[x,y,z]=cellAt(k);
    mass+=m.density*BLOCK.liters;
    layers[y-y0]++;
    if(m.flammable)flammable=true;
    if(m.up&&MATERIALS[MAT[m.up.to]].phase!=='solid'&&MATERIALS[MAT[m.up.to]].phase!=='powder'){const at=Math.max(m.up.at,MELT_FLOOR);if(melts==null||at<melts)melts=at}
    // the working end: the top two layers, away from the grip
    if(y>=y1-1){end.push([x,y,z]);const b=bite(m);if(b>best){best=b;head=name}}
  }
  // thin: open on both sides in x, or on both in z
  const has=(x,y,z)=>inVolume(x,y,z)&&cells.has(key(x,y,z));
  const sharp=end.filter(([x,y,z])=>!has(x-1,y,z)&&!has(x+1,y,z)||!has(x,y,z-1)&&!has(x,y,z+1)).length/end.length;
  const span=i=>Math.max(...end.map(c=>c[i]))-Math.min(...end.map(c=>c[i]))+1,width=Math.max(span(0),span(2));
  const heft=clamp(0.6+mass/2.2,0.6,1.8);
  const power=heft*(1+best*(0.1+0.2*sharp));
  // the thinnest layer below the top is where it gives way
  const neck=Math.min(...layers.slice(0,Math.max(1,height-1)));
  const crumbles=tough===0,hits=crumbles?0:Math.max(1,Math.round(tough*clamp(0.9+0.15*neck,1,1.6)));
  const holds=cavity(cells).length;
  const word=holds>=8?'vessel':holds?'scoop':sharp>=0.6?(height<5?'shard':width>=4?'pick':'blade'):height>=4?'club':'lump';
  return{blocks:n,mass,height,power,edge:best,swing:clamp(0.18+mass*0.025,0.18,0.95),reach:2.8+height*0.17,radius:0.2+0.035*Math.min(3,width),
    hits,sharp,brittle,crumbles,flammable,melts,holds,weak,word,head,label:matOf(head).label+' '+word};
}

// supplies the blocks are made of: {material: handfuls}
export function cost(cells){
  const out={};
  for(const m of cells.values())out[m]=(out[m]||0)+BLOCK.handfuls;
  return out;
}

// quarter turns: 'left'/'right' on the spot, 'up'/'down' tips it away or toward you. What is left in the air drops to the floor of the volume.
export function turn(cells,way){
  const F={left:(x,y,z)=>[z,y,N-1-x],right:(x,y,z)=>[N-1-z,y,x],up:(x,y,z)=>[x,N-1-z,y],down:(x,y,z)=>[x,z,N-1-y]}[way];
  const moved=[...cells].map(([k,m])=>[F(...cellAt(k)),m]),floor=Math.min(...moved.map(([p])=>p[1]));
  return new Map(moved.map(([[x,y,z],m])=>[key(x,y-floor,z),m]));
}

/* ---------- starter shapes: somewhere to begin, not a list of what can be made ---------- */
const box=(x0,y0,z0,x1,y1,z1)=>{const out=[];for(let y=y0;y<=y1;y++)for(let z=z0;z<=z1;z++)for(let x=x0;x<=x1;x++)out.push([x,y,z]);return out};
const SHAPES={
  blade:[...box(4,0,4,4,2,4),...box(3,3,4,6,3,4),...box(4,4,4,5,7,4),...box(4,8,4,4,9,4)],
  club:[...box(4,0,4,4,4,4),...box(3,5,3,5,7,5)],   // 32 blocks: the workbench's two handfuls of wood
  pick:[...box(4,0,4,4,6,4),...box(1,7,4,7,7,4),[1,6,4],[7,6,4]],
  bowl:[...box(3,0,3,5,0,5),...box(3,0,2,5,2,2),...box(3,0,6,5,2,6),...box(2,0,3,2,2,5),...box(6,0,3,6,2,5)],
};
export const STARTERS=Object.keys(SHAPES);
export const starter=(name,mat)=>new Map(SHAPES[name].map(([x,y,z])=>[key(x,y,z),mat]));

// where the blocks are, wherever they sit in the volume and however the piece is turned on the spot
const signature=cells=>{
  const p=[...cells.keys()].map(cellAt),min=[0,1,2].map(i=>Math.min(...p.map(c=>c[i])));
  return p.map(c=>c.map((v,i)=>v-min[i]).join()).sort().join(';');
};
export function ownDesign(cells){
  if(cells.size<3)return false;
  const mine=signature(cells);
  return!STARTERS.some(name=>{let s=starter(name,'wood');for(let i=0;i<4;i++){if(signature(s)===mine)return true;s=turn(s,'left')}return false});
}

// Make the blocks into a thing. Returns {why:'empty'|'pieces'} or {object,stats}. The object owns a copy of the blocks.
export function makeObject(cells){
  if(!cells.size)return{why:'empty'};
  if(!connected(cells))return{why:'pieces'};
  const copy=new Map(cells),s=stats(copy);
  return{object:{cells:copy,hits:s.hits,fill:null,burning:false},stats:s};
}

// The next block to go to heat: the one farthest from the grip that melts (or boils) at `T`. Returns {k,name,into} or null.
export function melting(cells,T){
  let found=null,top=-1;
  for(const [k,name] of cells){
    const m=matOf(name),y=cellAt(k)[1];
    if(y<=top||!m.up||T<Math.max(m.up.at,MELT_FLOOR))continue;
    let into=matOf(m.up.to);
    if(into.phase==='solid'||into.phase==='powder')continue;
    if(into.up&&T>=into.up.at&&matOf(into.up.to).phase==='gas')into=matOf(into.up.to);
    found={k,name,into:into.name};top=y;
  }
  return found;
}
// ...and to a flame: the farthest block that burns
export function burning(cells){
  let found=null,top=-1;
  for(const [k,name] of cells){const y=cellAt(k)[1];if(y>top&&matOf(name).flammable){found={k,name};top=y}}
  return found;
}

// How an object comes apart into the world's voxels (edge `vs`, one handful = `handful` cubic meters): lying down with its length along +z, each
// material as many whole voxels as its supply fills. Returns {voxels:[{x,y,z,mat}] (offsets in voxels), left:{material:handfuls not placed}}.
export function layOut(cells,vs,handful){
  const s=Math.cbrt(BLOCK.handfuls*handful),p=[...cells.keys()].map(cellAt);
  const min=[0,1,2].map(i=>Math.min(...p.map(c=>c[i]))),mid=(Math.min(...p.map(c=>c[0]))+Math.max(...p.map(c=>c[0]))+1)/2;
  const taken=new Set(),voxels=[],left={};
  for(const [mat,h] of Object.entries(cost(cells))){
    const n=Math.floor(h*handful/vs**3+1e-6),rest=h-n*vs**3/handful;
    if(rest>1e-9)left[mat]=rest;
    const spots=[],seen=new Set();
    for(const [k,m] of cells){
      if(m!==mat)continue;
      const [x,y,z]=cellAt(k),a=[Math.floor((x+0.5-mid)*s/vs),Math.floor((z-min[2]+0.5)*s/vs),Math.floor((y-min[1]+0.5)*s/vs)];   // across, up, along
      const id=a.join();
      if(!seen.has(id)&&!taken.has(id)){seen.add(id);spots.push(a)}
    }
    spots.sort((a,b)=>a[2]-b[2]||a[1]-b[1]||a[0]-b[0]);
    // too many spots: take them evenly along the length; too few: pile the rest on top
    const chosen=n<spots.length?Array.from({length:n},(_,i)=>spots[Math.floor(i*spots.length/n)]):spots.slice();
    for(const a of chosen)taken.add(a.join());
    for(let up=1,i=0;chosen.length<n;i++){
      if(i>=spots.length){i=0;up++}
      const from=spots[i]||[0,0,0],a=[from[0],from[1]+up,from[2]];
      if(!taken.has(a.join())){taken.add(a.join());chosen.push(a)}
    }
    for(const [x,y,z] of chosen)voxels.push({x,y,z,mat});
  }
  return{voxels,left};
}

/* ---------- aiming into the block volume ---------- */
// Walk a ray (in blocks: the volume spans 0..N on each axis) through the volume. Returns {dist (same unit), remove: key of the first block hit or
// null, place: key of the empty cell a new block would go in, or null}, or null if the ray misses the volume. A new block goes against what the ray
// hit, on the floor of the volume, or in the last cell along the ray that has something to stick to.
export function pickCell(cells,o,d){
  let t0=0,t1=Infinity;
  for(let a=0;a<3;a++){
    if(!d[a]){if(o[a]<0||o[a]>N)return null;continue}
    const p=-o[a]/d[a],q=(N-o[a])/d[a];
    t0=Math.max(t0,Math.min(p,q));t1=Math.min(t1,Math.max(p,q));
  }
  if(t0>=t1)return null;
  const at=o.map((v,a)=>v+d[a]*(t0+1e-6)),c=at.map(v=>clamp(Math.floor(v),0,N-1)),step=d.map(Math.sign);
  const next=d.map((v,a)=>v>0?(c[a]+1-o[a])/v:v<0?(c[a]-o[a])/v:Infinity),delta=d.map(v=>v?Math.abs(1/v):Infinity);
  const sticks=(x,y,z)=>y===0||SIDES.some(([i,j,k])=>inVolume(x+i,y+j,z+k)&&cells.has(key(x+i,y+j,z+k)));
  let dist=t0,last=null,stuck=null;
  while(inVolume(...c)){
    const k=key(...c);
    if(cells.has(k))return{dist,remove:k,place:last};
    last=k;if(sticks(...c))stuck=k;
    const a=next[0]<next[1]?(next[0]<next[2]?0:2):(next[1]<next[2]?1:2);
    dist=next[a];next[a]+=delta[a];c[a]+=step[a];
  }
  return{dist:t0,remove:null,place:stuck};
}
