// Priests of Gado walking two by two with lamps at sunset or dusk; people stand aside and bow their heads.
import {HOURS,hash,face,openSpot,bestRoute,onRoute,along,routeLen} from './kit.js';

export default {
  id:'procession',weight:2,
  where(ctx,eye,hour,rand){if(hour!==HOURS.sunset&&hour!==HOURS.dusk)return null;const p=openSpot(ctx,eye,rand,2);return p&&bestRoute(ctx,p.x,p.z,50,0,0.9).length>12?p:null},
  start(ctx,p){
    const E=ctx.E;E.p=bestRoute(ctx,p.x,p.z,50,hash(ctx.seed,1)*6,0.9);const L=routeLen(E.p);
    E.men=Array.from({length:6},(_,i)=>{const a=ctx.actor('priest',p.x,p.z,{seed:hash(ctx.seed,2+i)});a.back=(i>>1)*1.6;a.side=i&1?0.6:-0.6;a.lamp=ctx.prop('lamp');return a});
    E.look=[];for(let i=0;i<4;i++){const q=along(E.p,L*(0.25+i*0.18)),s=i&1?2.1:-2.1,x=q.x+Math.cos(q.yaw)*s,z=q.z-Math.sin(q.yaw)*s;if(ctx.free(x,z,0.3)){const o=ctx.actor(['townswoman','townsman','elder','waterbearer'][i],x,z,{seed:hash(ctx.seed,20+i)});face(o,q.x,q.z);E.look.push(o)}}
    E.d=4;E.bell=0;
  },
  tick(ctx,dt){
    const E=ctx.E,L=routeLen(E.p),head=E.men[0];
    // they wait for whoever stands in the way
    const fx=-Math.sin(head.yaw),fz=-Math.cos(head.yaw),ex=ctx.me.x-head.x,ez=ctx.me.z-head.z,held=ex*fx+ez*fz>0&&ex*fx+ez*fz<2&&Math.abs(ex*fz-ez*fx)<1;
    const v=held?0:0.7;E.d+=v*dt;
    for(const m of E.men){onRoute(m,E.p,Math.max(0,E.d-m.back),v,m.side);const l=m.lamp;l.x=m.x+Math.cos(m.yaw)*0.28-Math.sin(m.yaw)*0.2;l.z=m.z-Math.sin(m.yaw)*0.28-Math.cos(m.yaw)*0.2;l.y=ctx.ground(m.x,m.z)+1.05}
    for(const o of E.look){const near=Math.hypot(head.x-o.x,head.z-o.z)<6;o.clip=near?'pray':'stand'}
    if((E.bell-=dt)<0){E.bell=4;ctx.sfx('aritorChime',head.x,head.z)}
    return E.d>L+6;
  },
};
