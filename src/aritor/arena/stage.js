// What is built on the sand for one game and taken away after it (docs/aritor.md "Made to Suffer", "The Fourth Battle"): the barricades that make a
// valley, and the timber tower. Pure numbers, in the arena's own frame (shape.js); stage-things.js draws them.
//   STAGES[kind] {boxes: solid timber one can stand on, ramps: ways up, rails: what one cannot walk through}
//   stageFloor(kind) -> f(x,z): the height of the ground there, hills and all
//   openStage(A) -> gives the arena A.setStage(kind|null), A.stage (its kind) and A.floor(x,z), and lets its ground() and near() know
import {floorAt,SAND_Y,SAND} from './shape.js';

/* ---------- the valley: two L's of scaffold round a pen against the wall, open in front ---------- */
export const PEN={x0:-43.4,x1:-20,z:11.6,gap:3.2,h:2.6,w:1.8,ramp:6.2};
const P=PEN,X=P.x1+P.w,Z=P.z+P.w,RZ=[8.2,10.0];
const both=f=>[...f(1),...f(-1)],span=(s,a,b)=>s>0?[a,b]:[-b,-a];
const box=(x0,x1,z0,z1,h)=>({x0,x1,z0,z1,h});
/* ---------- the tower: a deck on legs, a ramp to either side of it along x ---------- */
export const TIMBER={x:-28,z:0,half:2.7,h:3.0,ramp:7.0,w:1.15};
const T=TIMBER;
export const STAGES={
  valley:{boxes:both(s=>{const [a,b]=span(s,P.gap,Z),[c,d]=span(s,P.z,Z);return [box(P.x1,X,a,b,P.h),box(P.x0,P.x1,c,d,P.h)]}),
    ramps:both(s=>{const [a,b]=span(s,...RZ);return [{x0:X,x1:X+P.ramp,z0:a,z1:b,h0:P.h,h1:0}]}),
    // breast high on the side of the pen, hip high outside but for the way up
    rails:both(s=>{const [a,b]=span(s,P.gap,P.z+0.1),[c,d]=span(s,P.z,P.z+0.16),[e,f]=span(s,Z-0.12,Z),[g,h]=span(s,P.gap,RZ[0]),[i,j]=span(s,RZ[1],Z),[k,l]=span(s,P.gap,P.gap+0.14);
      return [box(P.x1,P.x1+0.16,a,b,P.h+1.0),box(P.x0,P.x1+0.1,c,d,P.h+1.0),box(P.x0,X,e,f,P.h+0.9),box(X-0.12,X,g,h,P.h+0.9),box(X-0.12,X,i,j,P.h+0.9),box(P.x1,X,k,l,P.h+0.9)]})},
  tower:{boxes:[box(T.x-T.half,T.x+T.half,-T.half,T.half,T.h)],
    ramps:[{x0:T.x+T.half,x1:T.x+T.half+T.ramp,z0:-T.w,z1:T.w,h0:T.h,h1:0},{x0:T.x-T.half-T.ramp,x1:T.x-T.half,z0:-T.w,z1:T.w,h0:0,h1:T.h}],
    rails:[box(T.x-T.half,T.x+T.half,-T.half,-T.half+0.12,T.h+0.9),box(T.x-T.half,T.x+T.half,T.half-0.12,T.half,T.h+0.9)]},
};
const inside=(q,x,z)=>x>=q.x0&&x<=q.x1&&z>=q.z0&&z<=q.z1;
export function stageFloor(kind){
  const G=STAGES[kind];if(!G)return (x,z)=>floorAt(x,z)??SAND_Y;
  return (x,z)=>{for(const b of G.boxes)if(inside(b,x,z))return b.h;for(const r of G.ramps)if(inside(r,x,z))return Math.max(SAND_Y,r.h0+(r.h1-r.h0)*(x-r.x0)/(r.x1-r.x0));return floorAt(x,z)??SAND_Y};
}

export function openStage(A){
  if(A.setStage)return A;const kinds={},ground=A.ground,near=A.near;let on=null;A.stage=null;A.floor=(x,z)=>floorAt(x,z);
  // (what stands on the ground is as solid as it is high; the sides of the ramps too)
  const solid=(q,top,bot)=>{const [x,z]=A.at((q.x0+q.x1)/2,(q.z0+q.z1)/2);return {x,z,yaw:A.yaw,w:q.x1-q.x0,d:q.z1-q.z0,top:A.y+top,bot:bot===undefined?undefined:A.y+bot}};
  A.setStage=kind=>{if(kind===A.stage)return;A.stage=STAGES[kind]?kind:null;on=A.stage?kinds[kind]??={floor:stageFloor(kind),solids:STAGES[kind].rails.map(q=>solid(q,q.h,q.h-1.2))}:null;A.floor=on?on.floor:(x,z)=>floorAt(x,z)};
  A.ground=(x,z,foot)=>{if(on){const [lx,lz]=A.local(x,z);if(Math.hypot(lx,lz)<SAND)return A.y+on.floor(lx,lz)}return ground(x,z,foot)};
  A.near=(x,z,f)=>{near(x,z,f);if(on&&Math.abs(x-A.x)<SAND+4&&Math.abs(z-A.z)<SAND+4)for(const s of on.solids)if(Math.hypot(s.x-x,s.z-z)<Math.hypot(s.w,s.d)/2+2)f(s)};
  return A;
}
