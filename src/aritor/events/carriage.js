// A noble's carriage behind a bruskav, with an escort on foot; people make way and watch it pass.
import {hash,face,openSpot,bestRoute,onRoute,along,routeLen} from './kit.js';

export default {
  id:'carriage',weight:2,
  // (never on the great road itself: the carriage service has its sides, carriages.js)
  where(ctx,eye,hour,rand){const p=openSpot(ctx,eye,rand,3);if(!p)return null;const way=bestRoute(ctx,p.x,p.z,70,0,1.25);return way.length>14&&!way.some(([x,z])=>{const q=ctx.P.coach?.project(x,z);return q&&Math.abs(q.off)<6})?p:null},
  start(ctx,p){
    const E=ctx.E;E.p=bestRoute(ctx,p.x,p.z,70,0,1.25);const L=routeLen(E.p);
    E.team=ctx.team({x:p.x,z:p.z,yaw:0,v:0,cx:p.x,cz:p.z,cyaw:0,seed:hash(ctx.seed,1)});E.v=0;
    E.men=[[5,0],[1,1.6],[1,-1.6],[-3,1.3],[-3,-1.3]].map(([ahead,side],i)=>{const a=ctx.actor(i?'royal':'servant',p.x,p.z,{seed:hash(ctx.seed,2+i)});a.ahead=ahead;a.side=side;return a});
    E.look=[];for(let i=0;i<5;i++){const q=along(E.p,L*(0.2+i*0.15)),s=i&1?2.8:-2.8,x=q.x+Math.cos(q.yaw)*s,z=q.z-Math.sin(q.yaw)*s;if(ctx.free(x,z,0.3)){const o=ctx.actor(['townswoman','porter','vendor','townsman','girl'][i],x,z,{seed:hash(ctx.seed,20+i)});face(o,q.x,q.z);E.look.push(o)}}
    E.d=6;E.cart=0;
  },
  tick(ctx,dt){
    const E=ctx.E,L=routeLen(E.p),B=E.team,me=ctx.me,lead=E.men[0];
    const fx=-Math.sin(lead.yaw),fz=-Math.cos(lead.yaw),ex=me.x-lead.x,ez=me.z-lead.z,f=ex*fx+ez*fz,want=f>-6&&f<2.5&&Math.abs(ex*fz-ez*fx)<1.3?0:0.95;E.v+=Math.max(-1.6*dt,Math.min(0.8*dt,want-E.v));const v=E.v<0.02&&!want?0:E.v;E.d+=v*dt;
    const q=along(E.p,E.d),c=along(E.p,Math.max(0,E.d-3));
    Object.assign(B,{x:q.x,z:q.z,yaw:q.yaw,v,cx:c.x,cz:c.z,cyaw:Math.atan2(c.x-q.x,c.z-q.z)});
    for(const m of E.men)onRoute(m,E.p,Math.max(0,E.d+m.ahead),v,m.side);
    for(const o of E.look){const d=Math.hypot(B.x-o.x,B.z-o.z);if(d<6){face(o,B.cx,B.cz);o.clip=d<4?'pray':'watch'}else o.clip='stand'}
    if((E.cart-=dt)<0&&v){E.cart=0.45;ctx.sfx('aritorCart',B.x,B.z)}
    return E.d>L+4;
  },
};
