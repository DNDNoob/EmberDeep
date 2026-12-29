// The page side of tools/aritor_walk_test.mjs: people walk over a hill, and their soles are followed as the graphics card would draw them.
import * as THREE from 'three';
import {createCrowd} from '../src/assets/crowd-person.js';
import {aritorLook} from '../src/assets/aritor-people.js';
const wait=ms=>new Promise(q=>setTimeout(q,ms));let crowd;const DOWN=0.004;   // a point this near the ground bears weight
const v=new THREE.Vector3(),q=new THREE.Vector4();
// where the points `list` of a light copy (or of a held thing) are now: what the vertex shader of crowd-person.js does
function drawn(p,g,list,out){
  const {S,moves}=crowd.probe(p),d=moves.data,W=moves.width,half=THREE.DataUtils.fromHalfFloat,P=g.attributes.position,J=g.attributes.skinIndex,Wt=g.attributes.skinWeight,size=p.look.scale||1,c=Math.cos(S.yaw),s=Math.sin(S.yaw);
  list.forEach((i,n)=>{
    let x=0,y=0,z=0;q.set(P.getX(i),P.getY(i),P.getZ(i),1);
    for(let k=0;k<4;k++){const w=Wt.getComponent(i,k);if(w<=0)continue;const b=Math.round(J.getComponent(i,k));
      for(const [f,m] of [[S.a,1-S.k],[S.b,S.k]]){const o=(f*W+b*3)*4,e=j=>half(d[o+j]);
        x+=w*m*(e(0)*q.x+e(1)*q.y+e(2)*q.z+e(3));y+=w*m*(e(4)*q.x+e(5)*q.y+e(6)*q.z+e(7));z+=w*m*(e(8)*q.x+e(9)*q.y+e(10)*q.z+e(11))}}
    const u=Math.min(1,Math.max(0,(y-0.15)/0.65));y+=(S.slope.f*z+S.slope.s*x)*(1-u*u*(3-2*u));
    x*=size;y*=size;z*=size;(out[n]??=[0,0,0]);out[n][0]=x*c+z*s+p.x;out[n][1]=y+S.y;out[n][2]=-x*s+z*c+p.z});
  return out;
}
// the soles of a light copy: points low on the shoes, by foot
const soles=new Map();
function solesOf(p){
  const {mid}=crowd.probe(p);if(soles.has(mid))return soles.get(mid);const P=mid.attributes.position,out=[[],[]],n=P.count,J=mid.attributes.skinIndex,W=mid.attributes.skinWeight,shoe=crowd.shoes(p.look.body);
  const all=[...Array(n).keys()].filter(i=>{let w=0;for(let k=0;k<4;k++)if(shoe.includes(Math.round(J.getComponent(i,k))))w+=W.getComponent(i,k);return w>0.9&&Math.abs(P.getX(i))<0.4});
  let low=1e9;for(const i of all)low=Math.min(low,P.getY(i));for(const i of all)if(P.getY(i)<low+0.012)out[P.getX(i)>0?0:1].push(i);
  soles.set(mid,out);return out;
}
window.T={
  sole(o){const p={x:0,y:0,z:0,yaw:0,on:true,walk:0,look:aritorLook(5,{body:o.body})};for(let i=0;i<30;i++)crowd.update(1/30,[p],{x:3,y:1,z:0},{x:-1,y:0,z:0});const f=solesOf(p),d=drawn(p,crowd.probe(p).mid,f.flat(),[]).map(a=>a[1]),z=drawn(p,crowd.probe(p).mid,f[0],[]).map(a=>-a[2]);return {n:f.map(l=>l.length),lo:Math.min(...d),hi:Math.max(...d),z0:Math.min(...z),z1:Math.max(...z)}},
  async build(bodies,full){crowd=createCrowd({bodies,max:16,front:-1,cap:full?1:0,spare:0,near:60,ready:60,mid:90});const ok=await crowd.load({full});if(full)for(let i=0;i<400&&crowd.fullReady.size<bodies.length;i++)await wait(50);return ok},
  // o: {body,scale,speed,carry,gait,act,slope,side}; walks 3 s and says how far a planted sole slid in a step and how far it was from the ground
  walk(o){
    const full=!!o.full,p={x:0,y:0,z:0,yaw:o.yaw||0,on:true,walk:o.act?0:o.speed,talk:0,act:o.act||null,carry:o.carry||null,gait:o.gait,look:{...aritorLook(5,{body:o.body}),scale:o.scale||1},gx:o.side||0,gz:o.slope||0};
    const ground=(x,z)=>x*(o.side||0)+z*(o.slope||0),eye={x:3,y:1,z:0},fx=-Math.sin(p.yaw),fz=-Math.cos(p.yaw),dt=1/60;
    let worst=0,low=0,high=0,cane=0,caneLow=0,stood=0,bobLo=1e9,bobHi=-1e9;const old=[[],[]],now=[[],[]],slid=[new Map(),new Map()];let tip=null,tipSlid=0,rest=null;
    if(full){p.walk=0;const act=p.act;p.act=null;for(let n=0;n<40;n++)crowd.update(dt,[p],eye,{x:-1,y:0,z:0});const H=crowd.heroes.find(h=>h);if(!H?.model.userData.shared())return {none:true};H.model.updateMatrixWorld(true);const b=H.model.getObjectByName('ball_l').getWorldPosition(new THREE.Vector3());rest=(b.y-ground(b.x,b.z))/p.look.scale;p.walk=o.speed;p.act=act}
    for(let n=0;n<240;n++){
      p.x+=fx*o.speed*dt;p.z+=fz*o.speed*dt;p.y=ground(p.x,p.z);eye.x=p.x+3;eye.z=p.z;crowd.update(dt,[p],eye,{x:-1,y:0,z:0});if(n<60)continue;
      let least=1e9;
      if(full){   // the full person: the ankle and the ball of each foot
        const H=crowd.heroes.find(h=>h);if(!H||!H.model.userData.shared())return {none:true};H.model.updateMatrixWorld(true);
        for(const s of [0,1]){const e=s?'_r':'_l';now[s]=['foot','ball'].map(b=>H.model.getObjectByName(b+e).getWorldPosition(new THREE.Vector3()).toArray());
          // the ball rests at its own height; while it does, it must not move
          const b=now[s][1],h=b[1]-ground(b[0],b[2])-rest*p.look.scale;least=Math.min(least,h);const was=old[s][1];
          if(was&&h<DOWN&&was.h<DOWN){const d=Math.hypot(b[0]-was[0],b[2]-was[2]);const t=(slid[s].get(1)||0)+d;slid[s].set(1,t);worst=Math.max(worst,t)}else slid[s].delete(1);
          old[s]=now[s];old[s][1].h=h}
      }else{
        const feet=solesOf(p),g=crowd.probe(p).mid;
        for(const s of [0,1]){drawn(p,g,feet[s],now[s]);
          now[s].forEach((a,i)=>{const h=a[1]-ground(a[0],a[2]);least=Math.min(least,h);const was=old[s][i];
            if(was&&h<DOWN&&was[3]<DOWN){const t=(slid[s].get(i)||0)+Math.hypot(a[0]-was[0],a[2]-was[2]);slid[s].set(i,t);worst=Math.max(worst,t)}else slid[s].delete(i);
            old[s][i]=[a[0],a[1],a[2],h]})}
        if(o.carry==='stick'||o.carry==='staff'){const T=crowd.probe(p).things[o.carry],P=T.bound.attributes.position;
          const one=new THREE.BufferGeometry();one.setAttribute('position',P);const c=P.count,J=new Float32Array(c*4),Wt=new Float32Array(c*4);for(let i=0;i<c;i++){J[i*4]=T.index;Wt[i*4]=1}one.setAttribute('skinIndex',new THREE.BufferAttribute(J,4));one.setAttribute('skinWeight',new THREE.BufferAttribute(Wt,4));
          T.feet??=(()=>{const all=drawn(p,one,[...Array(c).keys()],[]);const m=Math.min(...all.map(a=>a[1]-ground(a[0],a[2])));return all.map((a,i)=>[a[1]-ground(a[0],a[2]),i]).filter(a=>a[0]<m+0.02).map(a=>a[1])})();
          const L=drawn(p,one,T.feet,[]),mx=L.reduce((a,b)=>a+b[0],0)/L.length,mz=L.reduce((a,b)=>a+b[2],0)/L.length,h=Math.min(...L.map(a=>a[1]-ground(a[0],a[2])));
          caneLow=Math.min(caneLow,h);if(h<0.008&&tip&&tip.h<0.008){tipSlid+=Math.hypot(mx-tip.x,mz-tip.z);cane=Math.max(cane,tipSlid);stood++}else tipSlid=0;tip={x:mx,z:mz,h}}
      }
      low=Math.min(low,least);high=Math.max(high,least);
    }
    return {slid:+(worst*100).toFixed(2),low:+(low*100).toFixed(2),high:+(high*100).toFixed(2),...(o.carry&&{cane:+(cane*100).toFixed(2),caneLow:+(caneLow*100).toFixed(2),stood:+(stood/180).toFixed(2)})};
  },
};
