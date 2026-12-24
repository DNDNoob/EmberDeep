// Two at dice over a barrel top in a tavern, with people leaning in to see.
import {hash,face,yawTo} from './kit.js';
import {storePlan,storeToWorld} from '../stores.js';
import {TAU} from '../../lib/math.js';

// room for the barrel and two either side of it, just inside the door
function corner(ctx,s){
  const p=storePlan(s);
  for(const lz of [1.4,1.9,2.6,3.4])for(const lx of [1.6,-1.6,2.4,-2.4,0.9,-0.9]){const [x,z]=storeToWorld(s,p.doorX+lx,-p.hd+lz);
    if(ctx.free(x,z,0.5)&&[0,1,2,3].filter(i=>ctx.free(x+Math.cos(i*TAU/4)*0.85,z+Math.sin(i*TAU/4)*0.85,0.2)).length>=3)return {x,z}}
  return null;
}
export default {
  id:'tavern',weight:2,
  where(ctx,eye){
    for(const s of ctx.P.stores||[]){if(s.kind!=='tavern')continue;const d=Math.hypot(s.x-eye.x,s.z-eye.z);if(d<14||d>55)continue;const q=corner(ctx,s);if(q)return {x:q.x,z:q.z}}
    return null;
  },
  start(ctx,p){
    const E=ctx.E,y=ctx.ground(p.x,p.z),t=ctx.prop('table');Object.assign(t,{x:p.x,y,z:p.z});ctx.wall(p.x,p.z,0.46);E.c=p;
    const sit=[];for(let i=0;i<8&&sit.length<5;i++){const a=i*TAU/8+hash(ctx.seed,1),x=p.x+Math.sin(a)*0.85,z=p.z+Math.cos(a)*0.85;if(ctx.free(x,z,0.2)&&!sit.some(o=>Math.hypot(o.x-x,o.z-z)<0.6))sit.push({x,z})}
    E.all=sit.map((q,i)=>ctx.actor(['carter','porter','townsman','sailor','townswoman'][i],q.x,q.z,{seed:hash(ctx.seed,2+i),yaw:yawTo(q.x,q.z,p.x,p.z)}));E.t=0;E.round=2;E.n=0;
  },
  tick(ctx,dt){
    const E=ctx.E;E.t+=dt;E.round-=dt;const won=E.round<2.2;
    E.all.forEach((o,i)=>{o.clip=i<2?(won?(i===E.n%2?'talk':'pray'):E.round>4.5&&i===E.n%2?'hammer':'keep'):won?'talk':'watch';o.lift=won&&i===E.n%2?Math.max(0,Math.sin(E.t*9))*0.06:0});
    if(E.round<2.2&&!E.called){E.called=true;ctx.sfx(E.n%3?'aritorLaugh':'aritorCheer',E.c.x,E.c.z,{v:0.6})}
    if(E.round<0){E.round=6+hash(ctx.seed,++E.n)*3;E.called=false;ctx.sfx('aritorDice',E.c.x,E.c.z)}
    return E.t>120;
  },
};
