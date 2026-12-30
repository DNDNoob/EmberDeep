// Nimroot indoors (docs/aritor.md "Nimroot"): in some homes it comes out of a wall under the ceiling and runs along to the washstand, the water
// jar or the kitchen table; in most taverns along the back of the bar to a tap over a bucket. Pure, with dice of its own.
//   homeTap(plan,h) -> {x,z,yaw,pts,tap,use} or null    pts in the frame of what it feeds (its back toward +z), tap: how high
//   tavernTap(plan,seed) -> the same, in the store's frame
import {fract} from './nimroot-houses.js';
const FEEDS={washstand:[1.14,[0,0.18,-0.18]],waterbutt:[0.98,[0,0.1,-0.1]],kitchentable:[1.16,[0.52,-0.52,0.3,-0.3]]},WALLS=new Set(['back','left','right']);
const FULL=new Set(['stairs','hearth','kiln','drape','loft','shutdoor','statue','column','banner']);   // what reaches up to where it would run
export function homeTap(p,h){
  if(fract(h.seed*71.3+0.41)>0.5)return null;
  const y=h.C-0.17;
  for(const it of p.items){
    const F=FEEDS[it.kind],r=it.room;if(!F||!WALLS.has(it.side)||!r)continue;
    // along the wall, in the item's own frame
    const c=Math.round(Math.cos(it.yaw)),s=Math.round(Math.sin(it.yaw)),t=o=>(o.x-it.x)*c-(o.z-it.z)*s,ends=[[r.x0,r.z0],[r.x1,r.z1]].map(([x,z])=>t({x,z})).sort((a,b)=>a-b);
    const wall=it.side==='back'?r.z1-it.z:it.side==='left'?it.x-r.x0:r.x1-it.x,z=wall-0.085,on=p.items.filter(o=>o!==it&&o.room===r&&o.side===it.side);
    for(const x of F[1])for(const e of h.seed*7%1<0.5?[0,1]:[1,0]){
      const x1=ends[e];if(Math.abs(x)>it.w/2-0.05||Math.abs(x1-x)<0.35)continue;
      if(on.some(o=>Math.abs(t(o)-x)<o.w/2+0.1&&(!o.top||o.top>1)||FULL.has(o.kind)&&t(o)+o.w/2>Math.min(x,x1)&&t(o)-o.w/2<Math.max(x,x1)))continue;
      return {x:it.x,z:it.z,yaw:it.yaw,pts:[[x1,y,z],[x,y,z],[x,F[0],z]],tap:F[0],use:it.kind,item:it};
    }
  }
  return null;
}
export function tavernTap(p,seed){
  const bar=p.items.find(i=>i.k==='kegs'),r=p.rooms?.[0];if(!bar||fract(seed*43.7+0.2)>0.75)return null;
  const s=bar.x>(r.x0+r.x1)/2?1:-1,z=r.z1-0.1,y=p.H-0.3,x1=s>0?r.x1:r.x0;
  for(const q of [0.28,0.45,0.62]){const x=bar.x-s*(bar.w/2+q);
    if(x<r.x0+0.3||x>r.x1-0.3||(p.doors||[]).some(d=>d.axis==='x'&&Math.abs(d.z-r.z1)<0.4&&Math.abs(d.x-x)<d.w/2+0.35)||p.items.some(i=>i!==bar&&Math.abs(i.x-x)<i.w/2+0.2&&Math.abs(i.z-(z-0.15))<i.d/2+0.2))continue;
    return {x:0,z:0,yaw:0,pts:[[x1,y,z],[x,y,z],[x,1.0,z]],tap:1.0,use:'bucket'}}
  return null;
}
