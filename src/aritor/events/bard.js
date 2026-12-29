// One of the Bard's later evenings, after his first (bardshow/): telling a story without a word one can catch: a ring of listeners, a fire bowl, and balls of blue, red and gold light above it.
import {HOURS,hash,face,openSpot,yawTo} from './kit.js';
import {TAU} from '../../lib/math.js';
import {bardLook} from '../bardshow/show.js';

export default {
  id:'bard',weight:2,
  where:(ctx,eye,hour,rand)=>hour===HOURS.eclipse?null:openSpot(ctx,eye,rand,3.2),
  start(ctx,p){
    const E=ctx.E,y=ctx.ground(p.x,p.z),a0=hash(ctx.seed,1)*TAU;E.c=p;E.y=y;
    const bowl=ctx.prop('firebowl');Object.assign(bowl,{x:p.x,y,z:p.z});ctx.wall(p.x,p.z,0.5);
    const at=(a,d)=>[p.x+Math.sin(a)*d,p.z+Math.cos(a)*d];
    const [bx,bz]=at(a0,1.3);E.bard=ctx.actor('bard',bx,bz,{seed:hash(ctx.seed,2),yaw:yawTo(bx,bz,p.x,p.z)});if(E.bard.folk){E.bard.folk={...E.bard.folk,look:bardLook(),from:null};E.bard.arms=null}
    E.ring=[];for(let i=0;i<7;i++){const [x,z]=at(a0+1.1+i*0.68,2.2+(i&1)*0.5);if(!ctx.free(x,z,0.25))continue;
      const o=ctx.actor(['townswoman','boy','townsman','girl','elder','servant','porter'][i],x,z,{seed:hash(ctx.seed,3+i),yaw:yawTo(x,z,p.x,p.z)});E.ring.push(o)}
    E.lights=[0x4a7cff,0xff4030,0xffc648,0x4a7cff,0xffc648].map(c=>ctx.light(c));E.t=0;E.note=1;
  },
  tick(ctx,dt){
    const E=ctx.E,p=E.c;E.t+=dt;const t=E.t,swell=0.5+0.5*Math.sin(t*0.37);
    E.bard.clip=t%11<7?'talk':'strum';
    for(const [i,o] of E.ring.entries())o.clip=swell>0.93&&i%2?'talk':'watch';
    E.lights.forEach((l,i)=>{const a=t*(0.5+i*0.13)*(i&1?-1:1)+i*1.3,r=0.25+swell*0.8+0.15*Math.sin(t*1.7+i);l.x=p.x+Math.cos(a)*r;l.z=p.z+Math.sin(a)*r;l.y=E.y+1.35+Math.sin(t*0.9+i*2)*0.35+swell*0.9;l.scale=0.75+0.35*Math.sin(t*3+i*4)});
    if((E.note-=dt)<0){E.note=2+hash(ctx.seed,t|0)*2;ctx.sfx('aritorStory',p.x,p.z)}
    return t>110;
  },
};
