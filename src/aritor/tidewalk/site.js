// Where the tidewalkers' rocks stand and the way Oboras and Janadine come to them (docs/aritor.md "Oboras's tide walk"). Pure: the last touch
// of the plan. P.tideRocks {x,z,stand:[x,z],sand:[x,z],route:[[x,z],...]}: the route runs from the north avenue down the woods path, out on to
// the sand and along it to the rocks.
import {chunkAt} from '../config.js';
export const ROCK_SOLIDS=[[0,0,1.4],[-2.15,0.35,0.75],[2.05,-0.25,0.9],[1.15,1,0.45],[-1.1,-1.15,0.6]];

export function tideSite(P,{heightAt}){
  const door=P.places.find(p=>p.id==='door');if(!door||!P.path)return;
  const x=door.x+38;
  // the rocks stand out in the shallows, so the whole band shows when the water is down
  let z=door.z;while(z>door.z-60&&heightAt(x,z)>-0.56)z-=0.25;
  const stand=[x-0.3,z+2.7],sand=[door.x+6,door.z-6],way=[[x-6,z+4.6],stand];
  const path=[];for(let i=0;i<P.path.length;i+=2)path.push([P.path[i],P.path[i+1]]);
  const route=[...path.slice().reverse(),sand,[door.x+14,door.z-11],...way];
  const T=P.tideRocks={x,z,stand,sand,route};
  // nothing else lies on the rocks or across the way along the sand
  const seg=(px,pz,a,b)=>{const dx=b[0]-a[0],dz=b[1]-a[1],t=Math.max(0,Math.min(1,((px-a[0])*dx+(pz-a[1])*dz)/(dx*dx+dz*dz||1)));return Math.hypot(px-a[0]-dx*t,pz-a[1]-dz*t)};
  const tail=route.slice(path.length-2),inWay=(px,pz,r)=>Math.hypot(px-x,pz-z)<6.5+r||tail.some((a,i)=>i&&seg(px,pz,tail[i-1],a)<1.6+r);
  // (nor between the two who watch from the sand and the moon coming up in the east)
  const view=(px,pz,r)=>[-.3,0,.3].some(k=>seg(px,pz,[stand[0],stand[1]+5],[stand[0]+9,stand[1]+5+9*k])<1+r);
  const gone=[];
  for(const list of P.props)for(let i=list.length;i--;){const p=list[i];if(p.kind==='rock'&&(inWay(p.x,p.z,p.r)||view(p.x,p.z,p.r))){gone.push(p);list.splice(i,1)}}
  P.solids=P.solids.filter(s=>!(s.r!==undefined&&gone.some(p=>p.x===s.x&&p.z===s.z)));
  // drawn with the chunk's other things (places.js); its own y 0 is the lake, not the ground
  P.props[chunkAt(x,z)].push({kind:'tiderocks',x,y:0,z,yaw:0,seed:0.5});
  for(const [dx,dz,r] of ROCK_SOLIDS)P.solids.push({x:x+dx,z:z+dz,r,top:1.3});
  return T;
}
