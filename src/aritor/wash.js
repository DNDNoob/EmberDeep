// Washing hands at a public restroom's basin (docs/aritor.md "Public restrooms"), or a drink from a house's tap in the street ("Nimroot"): stand at the rim, look at the water and press. A handful of drops
// goes up and rings spread on the water, with the sound of it. Nothing is kept and nothing is told to anybody else.
//   createWash({P,scene,snd}) -> {aimed, label, used, update(dt,me,off), dispose()}      me: {x,y,z,fx,fz,press}
//   basinAt(P,me,list) -> the basin of the list (P.basins) within an arm's reach and in front, or null (pure). q.h: how high its water stands
import * as THREE from 'three';
import {TAU} from '../lib/math.js';
import {tapsNear} from './nimroot-houses.js';
const REACH=0.85,DROPS=36,RINGS=3,LAST=1.9;
export function basinAt(P,me,list=P.basins||[]){
  let best=null,near=1e9;
  for(const q of list){const dx=q.x-me.x,dz=q.z-me.z,d=Math.hypot(dx,dz);if(d>q.r+REACH||Math.abs(q.y-me.y-(q.h??0.8))>0.8||(dx*me.fx+dz*me.fz)/(d||1)<0.5)continue;if(d<near){near=d;best=q}}
  return best;
}
export function createWash({P,scene,snd}){
  const g=new THREE.BufferGeometry(),at=new THREE.BufferAttribute(new Float32Array(DROPS*3),3),drops=Array.from({length:DROPS},()=>({x:0,y:-999,z:0,vx:0,vy:0,vz:0,from:0,floor:0}));at.setUsage(THREE.DynamicDrawUsage);g.setAttribute('position',at);
  const pm=new THREE.PointsMaterial({color:0xcfe6ea,size:0.022,transparent:true,opacity:0.8,depthWrite:false}),mist=new THREE.Points(g,pm);
  const rg=new THREE.RingGeometry(0.86,1,28).rotateX(-Math.PI/2),rings=Array.from({length:RINGS},()=>new THREE.Mesh(rg,new THREE.MeshBasicMaterial({color:0xbfdde0,transparent:true,opacity:0,depthWrite:false})));
  const all=new THREE.Group();all.name='wash';all.add(mist,...rings);for(const o of [mist,...rings])o.frustumCulled=false;all.visible=false;scene.add(all);
  let here=null,t=LAST,taps=[],look=0;
  const api={aimed:false,used:false,get label(){return api.aimed?here.tap?'drink from the tap':'wash your hands':''},
    update(dt,me,off){
      api.used=false;if((look-=dt)<0){look=0.4;taps=P.lots&&!P.homeIn&&!P.storeAt?.(me.x,me.z)?tapsNear(P,me.x,me.z):[]}
      here=off?null:basinAt(P,me)||(P.homeIn?null:basinAt(P,me,taps));api.aimed=!!here;
      if(here&&me.press&&t>0.8){api.used=true;t=0;snd(here.tap?'potionSip':'washFace');
        // the hands go in at the near side of the bowl
        const d=Math.hypot(here.x-me.x,here.z-me.z)||1,r=Math.min(d-0.15,Math.max(0.12,here.r*0.45)),x=here.x+(me.x-here.x)/d*r,z=here.z+(me.z-here.z)/d*r;
        for(const [i,q] of drops.entries()){const a=Math.random()*TAU,v=0.15+Math.random()*0.5;Object.assign(q,{x:x+Math.cos(a)*0.05,y:-999,z:z+Math.sin(a)*0.05,vx:Math.cos(a)*v,vz:Math.sin(a)*v,vy:0.8+Math.random()*1.1,from:i%3*0.3+Math.random()*0.1,floor:here.y})}
        for(const m of rings)m.position.set(x,here.y+0.012,z)}
      if(t>=LAST){all.visible=false;return}
      t+=dt;all.visible=true;
      for(const [i,q] of drops.entries()){if(t>=q.from&&q.from>=0){q.from=-1;q.y=q.floor+0.02}if(q.from<0){q.vy-=6.5*dt;q.x+=q.vx*dt;q.z+=q.vz*dt;q.y+=q.vy*dt;if(q.y<q.floor)q.y=-999}at.setXYZ(i,q.x,q.y,q.z)}
      at.needsUpdate=true;
      for(const [i,m] of rings.entries()){const u=(t-i*0.3)/1.1,on=u>0&&u<1;m.visible=on;if(on){m.scale.setScalar(0.05+u*0.24);m.material.opacity=0.45*(1-u)}}
    },
    dispose(){scene.remove(all);g.dispose();pm.dispose();rg.dispose();for(const m of rings)m.material.dispose()}};
  return api;
}
