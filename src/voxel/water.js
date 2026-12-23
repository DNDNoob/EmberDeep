// What lets water through (docs/voxel.md, "Water"): every material's porosity, worked out from how its grains hold together, and how fast a made
// vessel loses what is in it through its own walls. Pure data: runs in Node.
import {MATERIALS,MAT} from './materials.js';
import {cellAt,key,inVolume,BLOCK} from './objects.js';

export const SEEP_MIN=0.02;   // tighter than this, standing water in the world never gets through: rock and shore keep their pond
export const LEAK=0.0055;     // handfuls a second through one 5 cm face, at porosity 1
export const SOFTEN=20;       // seconds an unfired clay vessel holds water before it slumps to mud
const NAMED={glass:0,porcelain:0,obsidian:0,ice:0,terracotta:0.042,brick:0.05,concrete:0.012,clay:0.22,mud:0.1,sandstone:0.1,chalk:0.25,gravel:0.95};
const BY_GRIP={interlocked:0.004,adamant:0,welded:0,soft:0,fused:0,crystal:0.006,fiber:0.045,waxy:0,foliage:0.9,packed:0.8,contact:0.9,damp:0.6,film:0.1};
const cache=[];
// 0 (nothing gets through) .. 1 (runs straight out)
export function porosity(id){
  if(cache[id]!==undefined)return cache[id];
  const m=MATERIALS[id];
  const p=!id||m.hardness===Infinity||m.phase==='liquid'||m.phase==='gas'||m.bondType==='metallic'?0:NAMED[m.name]??BY_GRIP[m.grip]??0.01;
  return cache[id]=p;
}
// does a liquid soak through things? molten stuff does not: only what is cold and runny like water
export const soaks=id=>{const m=MATERIALS[id];return m.phase==='liquid'&&m.temp<=100&&!m.glow};

// The wet faces of a vessel holding `part` (0..1) of what it can: the liquid fills the cavity from the bottom. Returns {rate (handfuls a second
// out through the walls), faces, clay (some of them are unfired clay)}. `inside` is the cavity (objects.js).
export function leak(cells,inside,part){
  if(!(part>0)||!inside.length)return{rate:0,faces:0,clay:false};
  const deep=k=>cellAt(k)[1],low=inside.slice().sort((a,b)=>deep(a)-deep(b)||a-b).slice(0,Math.max(1,Math.ceil(part*inside.length-1e-6)));
  let sum=0,faces=0,clay=false;
  for(const k of low){
    const [x,y,z]=cellAt(k);
    for(const [i,j,l] of [[1,0,0],[-1,0,0],[0,-1,0],[0,0,1],[0,0,-1]]){
      if(!inVolume(x+i,y+j,z+l))continue;
      const name=cells.get(key(x+i,y+j,z+l));
      if(!name)continue;
      faces++;sum+=porosity(MAT[name]);if(name==='clay')clay=true;
    }
  }
  return{rate:sum*LEAK,faces,clay};
}

export const EVAPORATE=0.0006;   // handfuls a second from an open cup at noon
// One vessel for `dt` seconds. obj: {cells, fill:{name,amount}|null, seep, soak}. inside: its cavity; per: handfuls in one voxel of the world;
// sun: how hard the sun is on it (0 under a roof or at night). What comes through the walls gathers in obj.seep until it makes whole voxels, so
// nothing is lost or made on the way to the ground; only the sun takes any away.
// -> {out (handfuls through the walls now), voxels, name, slump (unfired clay has had all it can take)}
export function weep(obj,dt,{inside,per,sun=0}){
  const res={out:0,voxels:0,name:null,slump:false};
  const f=obj.fill;
  if(!f){if(obj.soak)obj.soak=Math.max(0,obj.soak-dt*0.2);return res}
  if(!soaks(MAT[f.name]))return res;
  const holds=inside.length*BLOCK.handfuls||1,w=leak(obj.cells,inside,Math.min(1,f.amount/holds));
  if(w.clay&&(obj.soak=(obj.soak||0)+dt)>=SOFTEN){res.slump=true;return res}
  res.name=f.name;
  const out=Math.min(f.amount,w.rate*dt);
  if(out>0){
    f.amount-=out;res.out=out;
    if(!obj.seep||obj.seep.name!==f.name)obj.seep={name:f.name,h:0};
    obj.seep.h+=out;
    const n=Math.floor(obj.seep.h/per+1e-6);
    if(n){res.voxels=n;obj.seep.h-=n*per}
  }
  if(sun>0)f.amount-=sun*EVAPORATE*dt;
  if(f.amount<=1e-4){if(obj.seep&&f.amount>0)obj.seep.h+=f.amount;obj.fill=null}
  return res;
}
