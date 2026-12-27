// The wingsuit as you see and hear it: your own arms and canopy, the hoops and the target, the wind, and the friends up there with you. The flight itself is
// src/carnival/wingsuit.js. Nothing is built until somebody first reaches the top of Cloud Peak.
import * as THREE from 'three';
import {clamp,ease,lerp,smoothstep} from '../lib/math.js';
import {wingsuitArmsModel,wingsuitClothModel,parachuteModel,bullseyeModel,flightHoopModel} from '../assets/carnival-yard.js';
import {HOOPS,hoopYaw,SUIT,TARGET,startFlight,stepFlight} from './wingsuit.js';

const SPREAD={turn:0,lean:0,bend:0,crouch:0,lift:0,legs:[0,0],bare:true,L:[0,0.27,-0.43],R:[0,0.27,0.43]},HOLD={turn:0,lean:0,bend:0,crouch:0,lift:0,legs:[0.12,-0.12],bare:true,L:[0.03,0.47,-0.14],R:[0.03,0.47,0.14]};
export function createFlying({group,snd,rumble}){
  let kit=null,F=null,gust=0,flap=0;const V=new THREE.Vector3(),D=new THREE.Vector3(),UP=new THREE.Vector3(0,1,0),E=new THREE.Euler(),Q=new THREE.Quaternion(),mates=new Map();
  function build(){
    if(kit)return kit;const add=m=>{m.userData.noAO=true;group.add(m);return m};
    const arms=add(wingsuitArmsModel()),chute=add(parachuteModel()),hoops=HOOPS.map((h,i)=>{const m=add(flightHoopModel({r:SUIT.hoop}));m.position.set(...h);m.rotation.y=-hoopYaw[i];return m}),target=add(bullseyeModel(TARGET.r));target.position.set(TARGET.x,0,TARGET.z);arms.visible=chute.visible=false;
    const beam=add(new THREE.Mesh(new THREE.CylinderGeometry(0.5,0.5,46,14,1,true).translate(0,23,0),new THREE.MeshBasicMaterial({color:0xffd860,transparent:true,opacity:0.16,depthWrite:false,side:THREE.DoubleSide,blending:THREE.AdditiveBlending})));beam.position.set(TARGET.x,0,TARGET.z);
    kit={arms,chute,hoops,target,beam,pop:HOOPS.map(()=>9)};return kit;
  }
  return {
    now:()=>F,
    /** Hang the hoops: somebody is about to jump. */
    ready(){build()},
    /** Off the edge: from (x,y,z), the way you face. */
    jump(x,y,z,yaw){build();F=startFlight(x,y,z,yaw);kit.pop.fill(9);gust=0;snd('carnWhoosh');return F},
    end(){F=null;if(kit){kit.arms.visible=kit.chute.visible=false}},
    /** One frame of it; I is the rules' input. */
    step(dt,I){
      const was=F.phase,n=F.n;stepFlight(F,dt,I);
      if(F.n>n){const i=F.got.findIndex((g,k)=>g&&kit.pop[k]>=9);if(i>=0)kit.pop[i]=0;snd('carnRingOn');snd('carnCount');rumble?.(160,0.4,0.6)}
      if(was==='fly'&&F.phase==='chute'){snd('carnChute');rumble?.(260,0.8,0.7)}
      if(F.hitRock===F.t){snd('carnThud');rumble?.(300,1,0.7)}
      if(was!=='down'&&F.phase==='down')snd(was==='chute'?'carnStep':'carnFall');
      if(F.phase==='fly'&&(gust-=dt)<0){gust=0.55;snd('carnWindRush',{v:clamp((F.v-6)/20,0.1,1)})}
      if(F.phase==='chute'&&(flap-=dt)<0){flap=1.6;snd('carnCreak',{v:0.25})}
    },
    /** The camera, into p and q; returns the field of view. yaw, pitch: where you look. */
    eye(t,yaw,pitch,p,q){
      const down=F.phase==='down'?ease(Math.min(1,F.ft/0.5)):0,fly=F.phase==='fly',k=fly?1:1-Math.min(1,F.ct*2),shake=fly?0.012*smoothstep(12,30,F.v)+0.05*F.bump:0;
      p.set(F.x+Math.sin(t*41)*shake,Math.max(F.y,0)+lerp(1.45,1.6,down),F.z+Math.sin(t*37+1)*shake);
      q.setFromEuler(E.set(pitch,-yaw,-F.bank*(0.55*k+0.45)*(1-down),'YXZ'));return 74+k*18*smoothstep(8,28,F.v)*(1-down);
    },
    /** After the camera is set. */
    draw(t,dt,cam){
      if(!kit)return;const on=!!F&&F.phase!=='down';
      kit.arms.visible=on&&(F.phase==='fly'||F.ct<0.35);if(kit.arms.visible){kit.arms.position.copy(cam.position);kit.arms.quaternion.copy(cam.quaternion);kit.arms.userData.pose(t,clamp(F.v/14,0.2,2),F.bank,F.phase==='fly'?1-smoothstep(0.1,0.9,F.t):F.ct/0.35)}
      kit.chute.visible=!!F&&(F.phase==='chute'||F.phase==='down'&&F.ct>0.7&&F.ft<1);if(kit.chute.visible){kit.chute.position.set(F.x,Math.max(F.y,0)+1.35,F.z);kit.chute.rotation.set(0,-F.yaw,-F.bank*0.7);kit.chute.userData.pose(t,F.phase==='down'?1-F.ft:Math.min(1,F.ct/0.7))}
      const seen=!!F||cam.position.y>55||mates.size>0;kit.hoops.forEach((h,i)=>{const got=!!F&&F.got[i];if(got)kit.pop[i]+=dt;h.visible=seen&&(!got||kit.pop[i]<0.5);if(h.visible)h.userData.pose(t+i,got?0.02+kit.pop[i]*1.6:0)});
      kit.beam.visible=on;if(on)kit.beam.material.opacity=0.1+0.05*Math.sin(t*3);
      for(const [id,m] of mates)if((m.old+=dt)>1.5){m.cloth.visible=m.chute.visible=false;mates.delete(id);group.remove(m.cloth,m.chute)}
    },
    /** A friend in a suit: chute or not, their last pose [x,y,z,yaw,pitch] and what S.peerPlace should answer. */
    place(id,open,pose,dt,out){
      build();let m=mates.get(id);if(!m){m={x:pose[0],y:pose[1],z:pose[2],bank:0,yaw:pose[3],cloth:wingsuitClothModel(),chute:parachuteModel(),ct:0};m.cloth.userData.noAO=m.chute.userData.noAO=true;group.add(m.cloth,m.chute);mates.set(id,m)}
      m.old=0;const k=Math.hypot(pose[0]-m.x,pose[2]-m.z)>25?1:Math.min(1,dt*7),dx=(pose[0]-m.x)*k,dy=(pose[1]-m.y)*k,dz=(pose[2]-m.z)*k;m.x+=dx;m.y+=dy;m.z+=dz;m.ct=open?m.ct+dt:0;
      const turn=((pose[3]-m.yaw+Math.PI)%6.28319+6.28319)%6.28319-Math.PI;m.yaw+=turn*Math.min(1,dt*5);m.bank+=(clamp(turn*1.6,-0.7,0.7)-m.bank)*Math.min(1,dt*4);
      D.set(Math.sin(m.yaw),0,-Math.cos(m.yaw));const lie=open?0:1;out.yaw=m.yaw;out.crouch=0;out.act=open?HOLD:SPREAD;out.vx=out.vz=0;
      // lying on the air: up turns to point ahead of them, a little nose down
      V.copy(D).multiplyScalar(0.97*lie).addScaledVector(UP,lie?0.2+0.5*clamp(pose[4]||0,-1,0.6):1).normalize();Q.setFromUnitVectors(UP,V);out.tilt=Q;out.x=m.x-(lie?V.x*1.3:0);out.y=m.y+(lie?1.45-V.y*1.3:0);out.z=m.z-(lie?V.z*1.3:0);
      m.cloth.visible=!open;if(!open){m.cloth.position.set(out.x,out.y,out.z);m.cloth.quaternion.setFromEuler(E.set(0,-m.yaw,0,'YXZ')).premultiply(Q)}
      m.chute.visible=!!open;if(open){m.chute.position.set(m.x,m.y+1.35,m.z);m.chute.rotation.set(0,-m.yaw,-m.bank*0.7);m.chute.userData.pose(performance.now()/1000,Math.min(1,m.ct/0.7))}
      return out;
    }};
}
