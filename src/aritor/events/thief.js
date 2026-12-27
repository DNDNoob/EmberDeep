// A thief with a purse and two of the city guard after them: caught, or gone round a corner.
import {hash,face,openSpot,bestRoute,onRoute,along,routeLen} from './kit.js';

export default {
  id:'thief',weight:2,
  where(ctx,eye,hour,rand){const p=openSpot(ctx,eye,rand,1.5);return p&&bestRoute(ctx,p.x,p.z,60).length>14?p:null},
  start(ctx,p){
    const E=ctx.E;E.p=bestRoute(ctx,p.x,p.z,60,hash(ctx.seed,1)*6);E.caught=hash(ctx.seed,2)<0.55;
    E.man=ctx.actor('pauper',p.x,p.z,{seed:hash(ctx.seed,3)});E.guards=[0,1].map(i=>ctx.actor('guard',p.x,p.z,{seed:hash(ctx.seed,4+i)}));E.purse=ctx.prop('purse');E.t=0;
  },
  tick(ctx,dt){
    const E=ctx.E,L=routeLen(E.p),m=E.man,stop=E.caught?Math.min(L,36):L;E.t+=dt;
    const d=Math.min(stop,3+E.t*3.8),gd=Math.min(stop-1.1,Math.max(0,3+(E.t-1.4)*(E.caught?4.1:3.4)));
    onRoute(m,E.p,d,d<stop?3.8:0);
    E.guards.forEach((g,i)=>{onRoute(g,E.p,gd-i*0.5,gd<stop-1.1?3.6:0,i?0.55:-0.55);if(gd>=stop-1.1){face(g,m.x,m.z);g.clip=i?'talk':'guard'}});
    if(E.caught&&gd>=stop-1.2&&d>=stop){E.held=(E.held||0)+dt;face(m,E.guards[0].x,E.guards[0].z);m.clip=E.held<5?'pray':'stand';
      // marched off between them
      if(E.held>6){E.back=(E.back??stop)-dt*1.1;onRoute(m,E.p,E.back,1.1);m.yaw+=Math.PI;E.guards.forEach((g,i)=>{onRoute(g,E.p,E.back+(i?-0.9:0.9),1.1);g.yaw+=Math.PI})}}
    const hand=E.caught&&E.held>2?E.guards[0]:m;Object.assign(E.purse,{x:hand.x+Math.cos(hand.yaw)*0.28,z:hand.z-Math.sin(hand.yaw)*0.28,y:ctx.ground(hand.x,hand.z)+0.85});
    if(!E.caught&&d>=L){m.on=false;E.purse.visible=false}
    if((E.yell=(E.yell||0)-dt)<0&&gd<stop-1.1){E.yell=2;ctx.sfx('aritorShout',E.guards[0].x,E.guards[0].z);ctx.sfx('aritorBoots',E.guards[0].x,E.guards[0].z)}
    return E.caught?E.t>40:E.t>L/3.4+9;
  },
};
