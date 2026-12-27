// A padayipm takes a loaf off a baker's table and the baker chases it down the street with a broom.
import {HOURS,hash,go,face,openSpot,bestRoute,onRoute,along,routeLen,r2} from './kit.js';

export default {
  id:'snatch',weight:2,
  where(ctx,eye,hour,rand){
    if(hour===HOURS.eclipse)return null;
    // in front of a baker's door if one is about, else wherever a table can stand
    for(const s of ctx.P.stores||[]){if(s.trade!=='baker')continue;const d=Math.hypot(s.x-eye.x,s.z-eye.z);if(d<18||d>55)continue;
      const c=Math.cos(s.yaw),n=Math.sin(s.yaw),lz=-s.d/2-1.3,lx=s.w/2-1,x=s.x+lx*c+lz*n,z=s.z-lx*n+lz*c;if(ctx.free(x,z,0.6))return {x:r2(x),z:r2(z)}}
    return openSpot(ctx,eye,rand,2);
  },
  start(ctx,p){
    const E=ctx.E;E.p=bestRoute(ctx,p.x,p.z,44,hash(ctx.seed,1)*6);
    const t=ctx.prop('bread');t.x=p.x;t.z=p.z;t.y=ctx.ground(p.x,p.z);t.yaw=along(E.p,0).yaw+Math.PI/2;
    E.loaf=ctx.prop('loaf');Object.assign(E.loaf,{x:p.x,y:t.y+1,z:p.z});
    E.baker=ctx.actor('keeper',p.x+0.9,p.z+0.6,{seed:hash(ctx.seed,2)});E.thief=ctx.creature('padayipm',p.x-1.6,p.z-0.4);E.t=0;E.d=0;E.bd=0;
  },
  tick(ctx,dt){
    const E=ctx.E,T=E.thief,B=E.baker,L=routeLen(E.p),was=E.t;E.t+=dt;const t=E.t,at=(s)=>was<s&&t>=s;
    if(t<2.2){go(ctx,T,E.p[0][0],E.p[0][1],1.1,dt,0.5);T.state='walk';face(B,T.x,T.z);B.clip='keep'}
    else{
      if(at(2.2)){ctx.sfx('aritorChirp',T.x,T.z);ctx.sfx('aritorShout',B.x,B.z)}
      E.d=Math.min(L,E.d+dt*4.2);const chase=t>2.9;if(chase)E.bd=Math.min(Math.max(0,L-2.5),E.bd+dt*3.4);
      if(E.d<L){const q=along(E.p,E.d);T.x=q.x;T.z=q.z;T.yaw=q.yaw;T.state='walk';T.lift=Math.abs(Math.sin(E.d*3))*0.12}
      else{T.state='sit';T.lift=Math.min(3.2,T.lift+dt*5);face(T,B.x,B.z)}
      E.loaf.x=T.x-Math.sin(T.yaw)*0.35;E.loaf.z=T.z-Math.cos(T.yaw)*0.35;E.loaf.y=ctx.ground(T.x,T.z)+T.lift+0.3;E.loaf.yaw=T.yaw+Math.PI/2;
      if(chase&&E.bd<L-2.5){onRoute(B,E.p,E.bd,3.4);B.held='broom';if((E.yell=(E.yell||0)-dt)<0){E.yell=2.5;ctx.sfx('aritorShout',B.x,B.z)}}
      else if(chase){face(B,T.x,T.z);B.clip='talk';B.held='broom';
        // gives up and walks home
        if((E.wait=(E.wait||0)+dt)>5){E.bd2=(E.bd2??E.bd)-dt*1.1;onRoute(B,E.p,E.bd2,1.1);B.yaw+=Math.PI;B.clip=E.bd2>0?'walk':'stand'}}
    }
    return E.t>45||(E.bd2??1)<=0;
  },
};
