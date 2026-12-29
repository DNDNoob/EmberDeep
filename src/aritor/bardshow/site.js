// Where in the Public Square the fire is: the open paving nearest the middle, outside the statue's ring of benches (14 m), with room for a ring of people. Pure; the same for everybody.
import {freeAt} from '../events/kit.js';
import {TAU} from '../../lib/math.js';
import {chunkAt} from '../config.js';
const kept=new WeakMap();
export function siteOf(P){
  let s=kept.get(P);if(s)return s;const q=P.places.find(p=>p.id==='square'),ground=(x,z)=>P.heightAt(x,z);
  // whoever stands and talks there every day keeps their place
  const stand=[];for(const [i,j] of [[-1,-1],[0,-1],[1,-1],[-1,0],[0,0],[1,0],[-1,1],[0,1],[1,1]]){const c=chunkAt(q.x+i*128,q.z+j*128);if(c>=0)for(const p of P.props[c])if(/chat|flock|spot|bench|stall/.test(p.kind)&&Math.hypot(p.x-q.x,p.z-q.z)<90)stand.push(p)}
  for(const R of [8.5,7.2,6]){let best=1e9;
    for(let i=0;i<900;i++){const a=i*2.399963,d=22.5+1.1*Math.sqrt(i),x=q.x+Math.cos(a)*d,z=q.z+Math.sin(a)*d;if(d>=best||P.coverAt(x,z)[0]<0.6||!freeAt(P,x,z,1.2))continue;const h=ground(x,z);let ok=stand.every(p=>Math.hypot(p.x-x,p.z-z)>R-0.6);
      for(const f of [0.35,0.6,0.8,1])for(let k=0;k<14&&ok;k++){const b=k*TAU/14,u=x+Math.cos(b)*R*f,v=z+Math.sin(b)*R*f;ok=freeAt(P,u,v,0.45)&&Math.abs(ground(u,v)-h)<0.35}
      if(ok){best=d;s={x,z,y:h,r:R,yaw:Math.atan2(x-q.x,z-q.z)}}}
    if(s)break}
  s=s||{x:q.x+14,z:q.z,y:ground(q.x+14,q.z),r:5,yaw:Math.PI/2};kept.set(P,s);return s;
}
