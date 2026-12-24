// For tests and pictures only: a civic site the plan has not placed yet gets a flat pad on open ground near where it would stand.
import {storeQueries} from '../src/aritor/stores.js';
import {CIVIC} from '../src/aritor/civic-sites.js';
import {toWorld} from '../src/aritor/plan.js';
import {N,CELL,WORLD} from '../src/aritor/config.js';
export function testPads(P,defs){
  const made=[];
  for(const s of CIVIC){
    if(!defs[s.id]||P.places.some(p=>p.id==='civic'&&p.site===s.id))continue;
    const y=Math.max(2,P.heightAt(s.x,s.z)),o={id:'civic',site:s.id,x:s.x,z:s.z,y,yaw:0,w:s.w,d:s.d};
    for(let j=0;j<N;j++){const z=WORLD.z0+(j+0.5)*CELL,dz=Math.abs(z-o.z)-s.d/2-4;if(dz>14)continue;
      for(let i=0;i<N;i++){const x=WORLD.x0+(i+0.5)*CELL,dx=Math.abs(x-o.x)-s.w/2-4;if(dx>14)continue;const k=j*N+i,q=Math.min(1,Math.max(0,Math.max(dx,dz))/12);P.height[k]=y+(P.height[k]-y)*q}}
    // what the plan stood there is moved out of the way
    const inside=(x,z,m=4)=>Math.abs(x-o.x)<s.w/2+m&&Math.abs(z-o.z)<s.d/2+m;
    for(let c=0;c<P.props.length;c++)if(P.props[c])P.props[c]=P.props[c].filter(p=>!inside(p.x,p.z,2));
    for(let c=0;c<3600;c++)for(const q of [...P.solidsOf(c)])if(inside(q.x,q.z,2))P.removeSolid(q);
    for(let i=0;i<P.trees.length;i+=6)if(inside(P.trees[i],P.trees[i+2],2))P.trees[i+3]=0;
    for(let i=0;i<P.lots.length;i+=12)if(inside(P.lots[i],P.lots[i+1],Math.max(P.lots[i+3],P.lots[i+4])/2+14)){P.lots[i+3]=P.lots[i+4]=0.01;P.lots[i+6]=0;P.lots[i+2]=-50}
    if(P.stores)P.stores=P.stores.filter(q=>!inside(q.x,q.z,14));
    for(let i=0;i<P.lanterns.length;i+=4)if(inside(P.lanterns[i],P.lanterns[i+2],1))P.lanterns[i+1]=-50;
    P.places.push(o);made.push(s.id);
  }
  if(made.length)storeQueries(P);
  return made;
}
