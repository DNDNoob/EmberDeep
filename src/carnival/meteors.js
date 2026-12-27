// With the moon in pieces, the pieces come down. Every so often one streaks in and hits the carnival: a red glow on the ground warns you where, then a
// bang, a crater, smoke, and whoever stood too close goes flying (you included; nobody is hurt). start() begins it, update() runs it.
import * as THREE from 'three';
import {clamp,smoothstep} from '../lib/math.js';
import {glow} from '../lib/materials.js';
import {mulberry32} from '../lib/rng.js';
import {meteorModel,craterModel} from '../assets/carnival-yard.js';
import {BOOTHS,BOUND,toWorld} from './layout.js';
import {MOON} from './grounds.js';

const FALL=2.2,MAX=3,PITS=9;
/** hit(x,y,z,size,booth): one has landed. booth is the stand it struck, or ''. */
export function createMeteors({group,booths,seed,low,snd,hit}){
  const dice=mulberry32(seed^0x6d37),from=new THREE.Vector3(),to=new THREE.Vector3(),v=new THREE.Vector3();
  let flying=[],pits=[],puffs=null,built=false,pit=0,next=0,on=false;const shaken=new Map(),q=new THREE.Quaternion(),m4=new THREE.Matrix4(),one=new THREE.Vector3();
  const N=low?40:90,smoke=Array.from({length:N},()=>({life:0}));let sm=0;
  const build=()=>{
    built=true;
    flying=Array.from({length:MAX},()=>{const m=meteorModel(),ring=new THREE.Mesh(new THREE.RingGeometry(0.72,1,36).rotateX(-Math.PI/2),glow({color:0xff3010,transparent:true,opacity:0,depthWrite:false,blending:THREE.AdditiveBlending,unique:true})),disc=new THREE.Mesh(new THREE.CircleGeometry(1,32).rotateX(-Math.PI/2),glow({color:0xff5a20,transparent:true,opacity:0,depthWrite:false,blending:THREE.AdditiveBlending,unique:true}));m.visible=ring.visible=disc.visible=false;group.add(m,ring,disc);return {m,ring,disc,t:-1}});
    pits=Array.from({length:PITS},()=>{const m=craterModel();m.visible=false;group.add(m);const f=[0,1,2].map(i=>{const c=new THREE.Mesh(new THREE.ConeGeometry(0.16-0.03*i,0.6,7).translate(0,0.3,0),glow({color:new THREE.Color(2.6,1.0-0.25*i,0.2),transparent:true,opacity:0.8,depthWrite:false,blending:THREE.AdditiveBlending,unique:true}));c.position.set(Math.sin(i*2.1)*0.28,0.02,Math.cos(i*2.1)*0.28);m.add(c);return c});return {m,f,t:99}});
    puffs=new THREE.InstancedMesh(new THREE.IcosahedronGeometry(1,1),glow({color:0x8a7a72,transparent:true,opacity:0.3,depthWrite:false,unique:true}),N);puffs.frustumCulled=false;group.add(puffs);
  };
  const puff=(x,y,z,s,up)=>{const p=smoke[sm++%N];Object.assign(p,{x,y,z,s,life:2.4+dice()*1.6,age:0,vx:(dice()-0.5)*s*2.4,vy:up*(0.6+dice()),vz:(dice()-0.5)*s*2.4})};
  function send(player,at){
    const f=flying.find(f=>f.t<0);if(!f)return;let booth='';
    if(at)to.set(at.x,0,at.z);
    else{
      const r=dice();
      if(r<0.3){const ids=Object.keys(BOOTHS).filter(id=>id!=='wall'&&Math.hypot(BOOTHS[id].x-player.x,BOOTHS[id].z-player.z)<42);booth=ids[Math.floor(dice()*ids.length)]||'';if(booth){const w=toWorld(BOOTHS[booth],0,-1.7);to.set(w.x,3.6,w.z)}}
      if(!booth){const a=dice()*6.283,d=r<0.85?5+dice()*15:22+dice()*16;to.set(clamp(player.x+Math.sin(a)*d,BOUND.x0+1,BOUND.x1-1),0,clamp(player.z+Math.cos(a)*d,BOUND.z0+1,BOUND.z1-1))}
    }
    f.size=0.45+dice()*0.6;f.t=0;f.to=to.clone();f.booth=booth;f.from=from.set(MOON.x,MOON.y,MOON.z).multiplyScalar(0.42).add(v.set((dice()-0.5)*70,30+dice()*40,(dice()-0.5)*90)).clone();f.said=false;
  }
  return {
    start(delay=5){if(!built)build();on=true;next=delay},active:()=>on,send,
    update(dt,t,player,quiet){
      if(!on)return;
      if(!quiet&&(next-=dt)<=0){next=5+dice()*10;send(player);if(dice()<0.22)next=0.8}
      for(const f of flying){
        if(f.t<0)continue;f.t+=dt;const u=f.t/FALL,on2=u<1;f.m.visible=on2;f.ring.visible=f.disc.visible=on2&&!f.booth;
        if(!f.said&&f.t>FALL-1.25){f.said=true;snd('carnWhistle',{v:clamp(1.15-Math.hypot(f.to.x-player.x,f.to.z-player.z)/40,0.1,1)})}
        if(on2){const k=u*u;f.m.position.lerpVectors(f.from,f.to,k);v.copy(f.from).sub(f.to);f.m.lookAt(v.add(f.m.position));f.m.scale.setScalar(f.size*(1+2.6*(1-u)));f.m.userData.pose(t,{fire:1});
          const w=smoothstep(0.2,1,u);for(const m of [f.ring,f.disc])m.position.set(f.to.x,0.06,f.to.z);f.ring.scale.setScalar(f.size*(4.2-1.8*u));f.ring.material.opacity=w*(0.6+0.4*Math.sin(t*22));f.disc.scale.setScalar(f.size*2.2*w+0.01);f.disc.material.opacity=0.5*w}
        else{
          f.t=-1;f.m.visible=f.ring.visible=f.disc.visible=false;const s=f.size;
          if(f.booth)shaken.set(f.booth,1.6);else{const p=pits[pit++%PITS];p.m.visible=true;p.m.position.set(f.to.x,0.02,f.to.z);p.m.scale.setScalar(s*1.35);p.m.rotation.y=t;p.t=0}
          for(let i=0;i<(low?7:14);i++)puff(f.to.x+(dice()-0.5)*s,f.to.y+0.3,f.to.z+(dice()-0.5)*s,0.22+dice()*0.36*s,2.4);hit(f.to.x,f.to.y,f.to.z,s,f.booth);
        }
      }
      for(const p of pits){if(!p.m.visible)continue;p.t+=dt;const k=1-smoothstep(9,16,p.t);p.f.forEach((c,i)=>{c.visible=k>0;c.scale.set(k,k*(0.8+0.35*Math.sin(t*(13+i*4)+i)),k)});if(p.t<13&&dice()<dt*2.2)puff(p.m.position.x,0.5,p.m.position.z,0.22,1.1)}
      for(const [id,k] of shaken){const g=booths[id],n=k-dt;if(n<=0){g.rotation.z=g.rotation.x=0;shaken.delete(id)}else{shaken.set(id,n);g.rotation.z=Math.sin(t*31)*0.05*n;g.rotation.x=Math.sin(t*27)*0.03*n}}
      let live=0;smoke.forEach((p,i)=>{if(p.life<=0){puffs.setMatrixAt(i,m4.makeScale(0,0,0));return}p.age+=dt;p.life-=dt;p.vx*=1-dt;p.vz*=1-dt;p.vy*=1-dt*0.5;p.x+=p.vx*dt;p.y+=p.vy*dt;p.z+=p.vz*dt;const s=p.s*(0.6+p.age*0.7)*Math.min(1,p.life*1.2);puffs.setMatrixAt(i,m4.compose(v.set(p.x,p.y,p.z),q.identity(),one.setScalar(s)));live++});
      puffs.visible=live>0;puffs.instanceMatrix.needsUpdate=true;
    }};
}
