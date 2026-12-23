// What breaks what (docs/voxel.md, "Hardness and tools"). A tool is nothing but an object's stats (objects.js): how well its shape chops, cracks and
// digs, how hard the part that does it is, and how heavy it is. Bare hands are no tool at all. The same functions run on the player's copy and on
// the leader of a shared visit, so both agree on what a swing takes. Pure data: runs in Node.
import {MATERIALS} from './materials.js';
import {LOOSE,THROWN,SETTLED} from './grid.js';
import {mohs,breakKind} from './hardness.js';
import {clamp} from '../lib/math.js';

export const HAND_REACH=0.22,MAX_REACH=0.4;   // the radius of one bite, meters
export const HOPELESS=40;   // swings past which a thing simply does not give
// the widest cross-section, m2, that still counts as a branch or a twig rather than a trunk
export const THIN=0.13;
const LOOK=0.45;   // how far around the voxel the cross-section is measured, meters

// Is this piece of wood a branch or a twig? The smallest of its cross-sections (in the three planes through it) says how thick it is here; a bump on
// the side of something thick counts as part of it.
function slim(G,x,y,z){
  const R=Math.max(1,Math.round(LOOK/G.vs)),most=THIN/(G.vs*G.vs)+1e-6;
  const wood=p=>G.inBounds(...p)&&MATERIALS[G.ids[G.idx(...p)]].grip==='fiber';
  for(const [a,b] of [[1,2],[0,2],[0,1]]){
    const from=[x,y,z],seen=new Set([0]),queue=[[0,0]];
    let n=1;
    for(let h=0;h<queue.length&&n<=most;h++)for(const [i,j] of [[1,0],[-1,0],[0,1],[0,-1]]){
      const u=queue[h][0]+i,v=queue[h][1]+j,k=u*64+v;
      if(Math.abs(u)>R||Math.abs(v)>R||seen.has(k))continue;
      const p=from.slice();p[a]+=u;p[b]+=v;
      if(!wood(p))continue;
      seen.add(k);queue.push([u,v]);n++;
    }
    if(n<=most)return true;
  }
  return false;
}
export function thinWood(G,x,y,z){
  if(!slim(G,x,y,z))return false;
  return[[1,0,0],[-1,0,0],[0,1,0],[0,-1,0],[0,0,1],[0,0,-1]].every(([i,j,k])=>{
    const p=[x+i,y+j,z+k];
    return!G.inBounds(...p)||MATERIALS[G.ids[G.idx(...p)]].grip!=='fiber'||slim(G,...p);
  });
}

// How one swing goes against a voxel: {per, need}. `per` is what the swing does, `need` what the voxel takes; per 0 is a dull knock.
// st: the tool's stats, or null for bare hands. thin: wood thin here. loose: a piece lying about (rubble, something set or thrown down).
export function bite(st,id,{thin=false,loose=false}={}){
  const m=MATERIALS[id],kind=breakKind(id),h=m.hardness,t=mohs(id);
  const out=(per,need)=>({per:per>0&&need/per<=HOPELESS?per:0,need,kind});
  if(kind==='never')return out(0,1);
  if(kind==='fluid')return out(m.temp>100&&!st?0:1,h);
  if(loose)return out(1,1);
  if(kind==='weak')return out(1,h);
  if(kind==='dig')return out(st?0.5+st.dig:1,h);
  // how much of the blow gets in: nothing from a head far softer than what it hits, all of it from a harder one
  const into=(mode,give)=>st&&st.hard[mode]>=t-give?clamp(0.6+0.2*(st.hard[mode]-t),0.3,1.4):0;
  if(kind==='wood'){
    const edge=st?st.power/2*st.chop*into('chop',1.5):0;
    return thin?out(Math.max(2/3,edge),h):out(edge,h*3);
  }
  if(!st)return out(0,h);
  return out(st.power/2*st.crack*into('crack',2.5),h*2);
}
export const isLoose=flags=>!!(flags&(LOOSE|THROWN))&&!(flags&SETTLED&&!(flags&THROWN));
export const biteAt=(G,st,x,y,z)=>{
  const i=G.idx(x,y,z),id=G.ids[i];
  return bite(st,id,{loose:isLoose(G.flags[i]),thin:MATERIALS[id].grip==='fiber'&&thinWood(G,x,y,z)});
};
// for grid.carve: does the `swings`-th swing on this spot take this voxel?
export const breaker=(G,st,swings)=>(x,y,z)=>{const b=biteAt(G,st,x,y,z);return b.per>0&&swings*b.per>=b.need-1e-6};
// the radius of one bite: a broad flat face moves loose ground in bigger scoops
export const reachOf=(st,id)=>!st?HAND_REACH:breakKind(id)==='dig'?Math.min(MAX_REACH,st.radius+0.18*Math.max(0,st.dig-0.3)):Math.min(MAX_REACH,st.radius);
// what one swing against `id` takes out of the tool (objects.js stats): harder targets and softer heads wear it faster
export function wearOf(st,id){
  const t=mohs(id),kind=breakKind(id),mode=kind==='wood'?'chop':kind==='dig'?'dig':'crack';
  if(kind==='fluid')return 0;
  return(0.3+0.1*Math.max(0,t-1))*st.dull+0.3*Math.max(0,t-st.hard[mode]);
}
