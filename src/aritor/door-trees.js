// No tree stands before a front door. A filter over the finished plan's trees (their colliders are only filed after it, by planQueries), so no
// die is rolled and nothing else moves. Run on the page, not in buildPlan: a house front (homes.js) reaches the drawing code, which the
// plan's worker does not carry.
import {LOT,TREE,FLAG,heightOf,lineDist} from './plan.js';
import {lotAt,lotToWorld,frontOf,doorstep} from './homes.js';

export const DOOR_CLEAR=2.6,ON_LINE=.5;   // a trunk this near the line from door to foot of the steps; a bush only on the line itself
const BUSH=4,CELL=8,REACH=1.3+DOOR_CLEAR;   // (no flight of doorstep's runs out farther than 1.3 m)

export function clearDoorTrees(P){
  const T=P.trees,grid=new Map(),gone=new Set(),key=(u,v)=>u*65536+v,Q={lots:P.lots,heightAt:heightOf(P)};
  for(let i=0;i<T.length;i+=TREE){const k=key(Math.floor(T[i]/CELL),Math.floor(T[i+2]/CELL));(grid.get(k)||grid.set(k,[]).get(k)).push(i)}
  // the trees within `r` of a spot, into `near`
  const near=[],around=(x,z,r)=>{near.length=0;
    for(let u=Math.floor((x-r)/CELL);u<=Math.floor((x+r)/CELL);u++)for(let v=Math.floor((z-r)/CELL);v<=Math.floor((z+r)/CELL);v++)for(const t of grid.get(key(u,v))||[])if((T[t]-x)**2+(T[t+2]-z)**2<r*r)near.push(t);
    return near.length};
  for(let i=0,L=P.lots;i<L.length/LOT;i++){
    const o=i*LOT;if(!around(L[o],L[o+1],(L[o+3]+L[o+4])/2+REACH))continue;   // most lots have none about: their fronts are never worked out
    const l=lotAt(P,i);if(l.flags&FLAG.store)continue;const f=frontOf(l);if(f.door<0)continue;
    const x=l.w/2-(f.door+f.span/2)*f.bw,a=lotToWorld(l,x,-l.d/2);if(!around(a[0],a[1],REACH))continue;
    const s=doorstep(Q,i,f),line=[a,lotToWorld(l,x,-l.d/2-s.landing-s.n*s.tread)];
    for(const t of near)if(lineDist(T[t],T[t+2],line)[0]<(T[t+4]===BUSH?ON_LINE:DOOR_CLEAR))gone.add(t);
  }
  if(gone.size){const keep=[];for(let i=0;i<T.length;i+=TREE)if(!gone.has(i))for(let k=0;k<TREE;k++)keep.push(T[i+k]);P.trees=Float32Array.from(keep)}
  return P;
}
