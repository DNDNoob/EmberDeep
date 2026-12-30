// Pies: bought at the pie stand, carried in one hand, and thrown at whoever is in the way. This file is the flying, the splatting and the hand;
// who gets upset about it is crowd.js, and what your friends see is relayed by the room (src/door-rooms/carnival.js).
import * as THREE from 'three';
import {gloveModel,pieModel,pieSplatModel} from '../assets/carnival-booths.js';
import {BOOTHS,POLES,ROUND,KIOSKS,toLocal} from './layout.js';

const COUNTER=['darts','bottles','rings','cups','range','knives','dunk'];
const OPEN=['striker','hang','ladder','pigs','sack','bull','pole','tug','rope','cannon','log','bumper'];
/** What a pie at (x,y,z) has run into: the way back out {x,z}, or null. The stands are open at the front, so there is no hiding behind a counter. */
export function blocked(x,y,z){
  if(y>2.7)return Math.hypot(x-BOOTHS.wall.x,z-(BOOTHS.wall.z-2.4))<2.3?{x:0,z:1}:null;
  for(const id in BOOTHS){
    const b=BOOTHS[id],p=toLocal(b,x,z);if(OPEN.includes(id)||Math.abs(p.x)>b.w||p.z>b.front||p.z<b.back)continue;
    const c=Math.cos(b.ry),s=Math.sin(b.ry),out=(lx,lz)=>({x:lx*c+lz*s,z:-lx*s+lz*c});
    if(id==='wall'||id==='hall'?p.z<0:p.z<b.back+0.35||y<0.95&&(COUNTER.includes(id)?p.z>-0.4:Math.abs(p.x)<1.1&&p.z<-0.35&&p.z>-1.1))return out(0,1);
    if(y<1.05&&Math.abs(p.x)>b.w-0.15)return out(Math.sign(p.x),0);
  }
  for(const q of KIOSKS){const d=Math.hypot(x-q.x,z-q.z);if(d<1.05)return {x:(x-q.x)/d,z:(z-q.z)/d}}
  for(const q of POLES)if(Math.hypot(x-q.x,z-q.z)<0.12)return {x:x-q.x,z:z-q.z};
  for(const q of ROUND.slice(KIOSKS.length))if(y<1.1&&Math.hypot(x-q.x,z-q.z)<q.r)return {x:x-q.x,z:z-q.z};
  return null;
}
const SPEED=11.5,FALL=9,MAX=8;
/** hit(kind, what, pie): kind is 'person', 'friend', 'me' or 'thud'. friends(): [{id,x,y,z}]. */
export function createPies({group,crowd,friends,hit}){
  const flying=Array.from({length:MAX},()=>{const m=pieModel();m.visible=false;group.add(m);return {m,on:false}}),marks=Array.from({length:14},()=>{const m=pieSplatModel();m.visible=false;group.add(m);return m});
  const held=new THREE.Group(),hand=gloveModel({pose:'open'});held.add(pieModel());hand.position.set(0.01,-0.012,0.05);hand.quaternion.set(0,Math.SQRT1_2,-Math.SQRT1_2,0);hand.scale.set(-1,1,1);held.add(hand);held.scale.setScalar(0.72);held.visible=false;group.add(held);
  const right=new THREE.Vector3(),up=new THREE.Vector3(),fwd=new THREE.Vector3(),q=new THREE.Quaternion(),e=new THREE.Euler();let mark=0,swing=9;
  const splat=(x,y,z,nx,nz)=>{const m=marks[mark++%marks.length];m.visible=true;m.position.set(x,y,z);m.rotation.set(0,mark*1.7,0);if(nx||nz)m.quaternion.setFromUnitVectors(up.set(0,1,0),fwd.set(nx,0,nz).normalize())};
  return {
    /** at the player: {x,y,z} is where it leaves from, dir the way it goes; mine is false for one thrown at you. */
    throw(p,dir,mine=true,speed=SPEED){
      const f=flying.find(f=>!f.on)||flying[0];Object.assign(f,{on:true,mine,x:p.x,y:p.y,z:p.z,vx:dir.x*speed,vy:dir.y*speed+1.1,vz:dir.z*speed,age:0});f.m.visible=true;if(mine)swing=0;
    },
    update(dt,t,me,cam,carrying){
      for(const f of flying){
        if(!f.on)continue;f.age+=dt;const end=(kind,what)=>{f.on=false;f.m.visible=false;hit(kind,what,f)};
        for(let i=0;i<3&&f.on;i++){
          const h=dt/3;f.vy-=FALL*h;f.x+=f.vx*h;f.y+=f.vy*h;f.z+=f.vz*h;
          if(f.y<0.03){splat(f.x,0.045,f.z);end('thud');break}
          if(!f.mine){if(Math.hypot(f.x-me.x,f.z-me.z)<0.4&&f.y>0.3&&f.y<me.y+1.9){end('me');break}}
          else{
            const p=crowd.at(f.x,f.y,f.z);if(p){end('person',p);break}
            const friend=friends().find(q=>Math.hypot(q.x-f.x,q.z-f.z)<0.42&&f.y>q.y+0.1&&f.y<q.y+1.95);if(friend){end('friend',friend);break}
          }
          const n=blocked(f.x,f.y,f.z);if(n){splat(f.x-f.vx*h,f.y,f.z-f.vz*h,n.x,n.z);end('thud');break}
          if(f.age>5)end('gone');
        }
        f.m.position.set(f.x,f.y,f.z);f.m.rotation.set(1.25,Math.atan2(f.vx,f.vz),0,'YXZ');f.m.rotateY(f.age*5);
      }
      swing+=dt;const k=swing<0.18?swing/0.18:Math.max(0,1-(swing-0.18)/0.35);
      held.visible=carrying||swing<0.3;held.children[0].visible=carrying&&swing>0.35;
      if(held.visible){
        fwd.set(0,0,-1).applyQuaternion(cam.quaternion);right.set(1,0,0).applyQuaternion(cam.quaternion);up.set(0,1,0).applyQuaternion(cam.quaternion);
        held.position.copy(cam.position).addScaledVector(fwd,0.52+0.24*k).addScaledVector(right,0.27-0.16*k).addScaledVector(up,-0.31+0.16*k+Math.sin(t*2)*0.004);
        held.quaternion.copy(cam.quaternion).multiply(q.setFromEuler(e.set(0.25+0.9*k,-0.25,0)));
      }
    }};
}
