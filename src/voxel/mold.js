// Clay molds (docs/voxel.md, "Molds"). A mold is a made thing (objects.js) built of nothing but clay with somewhere to hold a melt. It is soft
// until fired; fired, it takes molten metal or glass, which sets into one solid piece the shape of the hollow. Pure data: runs in Node.
import {MATERIALS,MAT} from './materials.js';
import {N,BLOCK,key,cellAt,inVolume,cavity,trim} from './objects.js';

export const FIRE_AT=500;       // deg C: a wood fire, embers or the forge will do
export const FIRE_TIME=6;       // seconds in that heat
export const MOLD_MELTS=1750;   // clay's melting point: nothing hotter may be poured in
export const CASTINGS=8;        // what a fresh mold has in it; hotter melts use more of it
export const SET_TIME=7,QUENCH_TIME=1;   // seconds for a casting to set, in air and in water
const CLAY=new Set(['clay','terracotta']);
const order=(a,b)=>{const p=cellAt(a),q=cellAt(b);return p[1]-q[1]||p[2]-q[2]||p[0]-q[0]};

export const isMoldShape=cells=>cells.size>0&&[...cells.values()].every(m=>CLAY.has(m))&&cavity(cells).length>0;
export const newMold=(cells,hollow=cavity(cells).sort(order),out=hollow)=>
  ({fired:[...cells.values()].every(m=>m==='terracotta'),baked:0,uses:CASTINGS,cavity:hollow,out,fill:null});

// Wrap a pattern in clay: laid down on its flattest side, a floor under it and a wall around it, open at the top. The cavity keeps which block of
// the pattern each space came from, so a casting comes out standing the way the pattern was built. null if there is no room for the clay.
export function wrapPattern(pattern){
  if(!pattern.size)return null;
  const cells=[...pattern.keys()].map(cellAt),span=a=>Math.max(...cells.map(c=>c[a]))-Math.min(...cells.map(c=>c[a]))+1;
  const thin=[1,2,0].reduce((best,a)=>span(a)<span(best)?a:best,1);
  const flat=c=>{const p=c.slice();[p[1],p[thin]]=[p[thin],p[1]];return p};
  const laid=cells.map(flat),lo=[0,1,2].map(i=>Math.min(...laid.map(c=>c[i]))),size=[0,1,2].map(i=>Math.max(...laid.map(c=>c[i]))-lo[i]+1);
  if(size[0]>N-2||size[2]>N-2||size[1]>N-1)return null;
  const shift=[(N-size[0]>>1)-lo[0],1-lo[1],(N-size[2]>>1)-lo[2]];
  const spots=new Map(laid.map((c,i)=>[key(c[0]+shift[0],c[1]+shift[1],c[2]+shift[2]),key(...cells[i])]));
  const shell=new Map();
  for(const k of spots.keys()){
    const [x,y,z]=cellAt(k);
    for(let dz=-1;dz<=1;dz++)for(let dx=-1;dx<=1;dx++)for(const dy of [-1,0]){
      const at=[x+dx,y+dy,z+dz];
      if(inVolume(...at)&&!spots.has(key(...at)))shell.set(key(...at),'clay');
    }
  }
  trim(shell);   // clay shut inside the shape (the core of a bowl) hangs on nothing, so it is not part of the mold
  const hollow=[...spots.keys()].sort(order);
  return{shell,cavity:hollow,out:hollow.map(k=>spots.get(k))};
}

// can this be cast? molten metal and molten glass; returns the name of what it sets into, or null
export function castsInto(id){
  const m=MATERIALS[id];
  if(m.phase!=='liquid'||!m.down)return null;
  const to=MATERIALS[MAT[m.down.to]];
  return to.phase==='solid'&&(to.bondType==='metallic'||to.name==='glass')?to.name:null;
}
// time in the heat: after FIRE_TIME of it the clay is fired (returns true the moment that happens)
export function bake(obj,T,dt){
  const m=obj.mold;
  if(!m||m.fired||T<FIRE_AT)return false;
  m.baked+=dt;
  if(m.baked<FIRE_TIME)return false;
  for(const k of obj.cells.keys())obj.cells.set(k,'terracotta');
  return m.fired=true;
}
// what pouring material `id` into the mold does: 'pour', 'crack' (unfired, or a melt hotter than clay stands), or null (not a melt, or full)
export function takes(mold,id){
  const name=castsInto(id);
  if(!name||mold.fill)return null;
  return!mold.fired||(meltPoint(name)??0)>MOLD_MELTS?'crack':'pour';
}
export const meltPoint=name=>MATERIALS[MAT[name]].up?.at??null;
export const room=mold=>mold.cavity.length*BLOCK.handfuls;   // handfuls it holds
export const fillPart=mold=>mold.fill?Math.min(1,mold.fill.amount/room(mold)):0;
// water sets a casting fast; the shock cracks a glass casting (metal takes it)
export const quenchCracks=name=>MATERIALS[MAT[name]].bondType!=='metallic';
export const pour=(molten,name,amount)=>({molten,name,amount,t:0,wet:false});
// how much of the mold one casting uses up: the hotter the melt, the more
export const strain=name=>{const t=meltPoint(name)??MOLD_MELTS;return t<700?1:t<1200?1.5:t<1500?2:3};
// what it looks like as it sets: the melt's own color, then the solid's, glowing until it is nearly set
export const fillLook=f=>({name:f.t<0.4?f.molten:f.name,glow:f.t<0.8&&!!MATERIALS[MAT[f.molten]].glow});

// The casting knocked out of a filled mold: {cells, solid, left (handfuls over)}. Partly filled, it has only the lower part of the shape; what is
// not joined to the rest of it comes away as supply.
export function knockOut(mold){
  const {name,amount}=mold.fill,n=Math.min(mold.cavity.length,Math.floor(amount/BLOCK.handfuls+1e-6));
  let rest=new Set(mold.out.slice(0,n)),best=new Set();
  while(rest.size){
    const piece=new Set([rest.values().next().value]);
    for(const k of piece){
      rest.delete(k);
      const [x,y,z]=cellAt(k);
      for(const [i,j,l] of [[1,0,0],[-1,0,0],[0,1,0],[0,-1,0],[0,0,1],[0,0,-1]]){const q=key(x+i,y+j,z+l);if(inVolume(x+i,y+j,z+l)&&rest.has(q))piece.add(q)}
    }
    if(piece.size>best.size)best=piece;
  }
  const cells=new Map([...best].map(k=>[k,name]));
  return{cells,solid:new Set(best),left:amount-best.size*BLOCK.handfuls};
}
