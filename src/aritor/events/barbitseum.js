// The Barbitseum: deep horns and a crowd's roar from its direction, and near it people hurrying for the gates.
import {HOURS,hash,go} from './kit.js';

export default {
  id:'barbitseum',weight:1,far:true,   // heard, not seen: it needs no hiding place
  where(ctx,eye,hour){const a=ctx.P.place('barbitseum');if(!a||hour===HOURS.night||hour===HOURS.eclipse||Math.hypot(a.x-eye.x,a.z-eye.z)>1800)return null;return {x:eye.x,z:eye.z}},
  start(ctx,p){
    const E=ctx.E,a=ctx.P.place('barbitseum');E.a=a;E.t=0;E.men=[];
    if(Math.hypot(a.x-p.x,a.z-p.z)<380){const h=Math.atan2(p.x-a.x,p.z-a.z);
      for(let i=0;i<8;i++){const x=p.x+Math.sin(h)*(6+i*2)+Math.cos(h)*(hash(ctx.seed,i)-0.5)*8,z=p.z+Math.cos(h)*(6+i*2)-Math.sin(h)*(hash(ctx.seed,i)-0.5)*8;
        if(ctx.free(x,z,0.3))E.men.push(ctx.actor(['townsman','townswoman','porter','boy','sailor','girl','carter','vendor'][i],x,z,{seed:hash(ctx.seed,10+i)}))}}
  },
  tick(ctx,dt){
    const E=ctx.E,was=E.t;E.t+=dt;const at=s=>was<s&&E.t>=s;
    if(at(0.5)||at(3.2))ctx.from('aritorHorn',E.a.x,E.a.z);
    if(at(6)||at(13.5)||at(19))ctx.from('aritorRoar',E.a.x,E.a.z);
    for(const [i,m] of E.men.entries())go(ctx,m,E.a.x,E.a.z,2.2+i%3*0.3,dt,100);
    return E.t>24;
  },
};
