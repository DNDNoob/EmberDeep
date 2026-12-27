// Somebody going round with a pole: lifting the shades of the faddras lanterns as it gets dark, lowering them before an eclipse.
import {HOURS,hash,go,face} from './kit.js';

const near=(P,x,z,r)=>{const L=P.lanterns,out=[];for(let i=0;i<L.length;i+=4)if(Math.abs(L[i]-x)<r&&Math.abs(L[i+2]-z)<r)out.push({x:L[i],y:L[i+1],z:L[i+2]});return out};
export default {
  id:'lamplighter',weight:2,
  where(ctx,eye,hour,rand){
    if(hour!==HOURS.dusk&&hour!==HOURS.night)return null;
    const L=near(ctx.P,eye.x,eye.z,50).filter(q=>{const d=Math.hypot(q.x-eye.x,q.z-eye.z);return d>20&&d<50});if(!L.length)return null;
    const q=L[rand()*L.length|0];return {x:q.x,z:q.z};
  },
  start(ctx,p){
    const E=ctx.E,left=near(ctx.P,p.x,p.z,45);E.list=[];
    for(let at=p;left.length&&E.list.length<5;){left.sort((a,b)=>Math.hypot(a.x-at.x,a.z-at.z)-Math.hypot(b.x-at.x,b.z-at.z));at=left.shift();E.list.push(at)}
    let x=p.x+1.2,z=p.z;for(let i=0;i<8&&!ctx.free(x,z,0.3);i++){x=p.x+Math.cos(i)*1.3;z=p.z+Math.sin(i)*1.3}
    // (at dusk the shades are still down on the lamps of his round, until he gets to each)
    E.down=E.list.map(q=>({x:q.x,z:q.z,v:ctx.hour===HOURS.dusk?0.85:0}));ctx.shade(E.down);
    E.man=ctx.actor('servant',x,z,{seed:hash(ctx.seed,1)});E.pole=ctx.prop('pole');E.i=0;E.work=0;E.stuck=0;
  },
  tick(ctx,dt){
    const E=ctx.E,m=E.man,q=E.list[E.i],pole=E.pole;
    // lifted behind him
    for(let i=0;i<E.down.length;i++){const d=E.down[i];if((i<E.i||i===E.i&&E.work>1.6)&&d.v>0){d.v=Math.max(0,d.v-dt*0.9);ctx.shade(E.down)}}
    const hold=(lift,pitch)=>{pole.x=m.x+Math.cos(m.yaw)*0.28-Math.sin(m.yaw)*0.25;pole.z=m.z-Math.sin(m.yaw)*0.28-Math.cos(m.yaw)*0.25;pole.y=ctx.ground(m.x,m.z)+lift;pole.yaw=m.yaw;pole.pitch=pitch};
    if(!q){m.clip='stand';hold(0.1,0);return true}
    E.stuck+=dt;
    if(!go(ctx,m,q.x,q.z,1.15,dt,1.15)&&E.stuck<14){hold(0.25,0);return false}
    face(m,q.x,q.z);m.clip='draw';E.work+=dt;const k=Math.min(1,E.work/1.2);hold(0.25+k*0.3+Math.sin(E.work*5)*0.04,-0.28*k);
    if(E.work>1.6&&!E.clunk){E.clunk=true;ctx.sfx('aritorShade',q.x,q.z)}
    if(E.work>3.4){E.i++;E.work=0;E.stuck=0;E.clunk=false}
    return false;
  },
};
