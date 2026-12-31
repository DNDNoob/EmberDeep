// The Dragon Post as it is seen (docs/aritor.md "Dragon Post"): routes.js says where each post dragon is by the city's clock, and those near
// enough to be seen go among the animals' guests (fauna/index.js), drawn in their `dragon` batch. No model or draw of its own, so they carry
// nothing to be seen.
//   createPost({P,fauna}) -> {offices, warm(), update(dt,t,eye), dispose()}      t: the city's clock in days; call it after layoutCivic
import {layoutPosts,mailAt} from './routes.js';
import {KINDS} from '../fauna/minds.js';
import {fresh,spend} from '../herd.js';

const SEE=440,KEEP=470,MS=2;
const FRAMES=Object.fromEntries(KINDS.dragon.clips.map(c=>[c[0],c[1]])),STILL={};

export function createPost({P,fauna}){
  const O=layoutPosts(P),near={x:0,z:0,r:KEEP},at={},making=new Map(),shown=new Set();
  const birds=O.dragons.map(g=>({a:{kind:'dragon',on:false,x:0,y:0,z:0,yaw:0,rise:0,scale:g.scale,tint:g.tint,variant:0,gait:fresh()},cry:0,wing:0}));
  if(O.length)fauna.ask('dragon');   // sculpted ahead, a couple of milliseconds a frame
  const drop=B=>{if(shown.delete(B))fauna.guests.delete(B.a);B.a.on=false};
  // a day's flights, a few milliseconds a frame: ready or not
  function plan(day){
    if(O.planned(day))return true;let it=making.get(day);if(!it)making.set(day,it=O.plan(day));
    for(const end=performance.now()+MS;performance.now()<end;)if(it.next().done){making.delete(day);return true}
    return false;
  }
  function heard(name,x,z){if(fauna.calls.length<12)fauna.calls.push({name,x,z})}
  return {
    offices:O,
    *warm(){yield*O.prepare()},
    update(dt,t,eye){
      if(!O.length)return;
      const day=Math.floor(t);if(!plan(day))return;
      if(t-day>0.9)plan(day+1);   // (tomorrow's, before it is wanted)
      near.x=eye.x;near.z=eye.z;
      for(const [k,B] of birds.entries()){
        const q=mailAt(O,k,t,at,near),a=B.a,d=q.far?KEEP+1:Math.hypot(q.x-eye.x,q.z-eye.z);
        if(d>(a.on?KEEP:SEE)){drop(B);continue}
        const fresh_=!a.on;a.on=true;a.x=q.x;a.y=q.y;a.z=q.z;a.yaw=q.yaw;a.rise=q.rise;
        spend(a.gait,STILL,FRAMES,q.clip,0,dt,KINDS.dragon.rest);a.gait.f=q.f;if(fresh_)a.gait.k=1;
        // what is heard, as it begins (not on coming upon it, nor after a leap of the clock)
        if(!fresh_&&dt<0.5){if(q.cry&&q.cry!==B.cry)heard('aritorDragon',q.x,q.z);if(q.wing&&q.wing!==B.wing)heard('aritorDragonWing',q.x,q.z)}
        B.cry=q.cry;B.wing=q.wing;
        if(!shown.has(B)){shown.add(B);fauna.guests.add(a)}
      }
    },
    dispose(){for(const B of [...shown])drop(B)},
  };
}
