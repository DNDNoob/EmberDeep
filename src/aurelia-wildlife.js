import * as THREE from 'three';
import {cloudbackModel,glowbellModel,razorfinModel} from './assets/creatures.js';

const {clamp,smoothstep,euclideanModulo}=THREE.MathUtils;
const huntPeriod=38,catchTime=4.5,releaseTime=7.15;

function drift(out,time,{side,i,phase}){
  const a=time*.153+phase;
  return out.set(side*(69+3.7*Math.sin(a)+i*.52),
    i<3?13+3.1*i+2.1*Math.cos(a):-12-5.4*(i-3)+2.6*Math.sin(a),
    88+11.3*i+(side>0?3:0)+8.4*Math.sin(a*.78));
}

function huntAge(time,razorfin){
  return euclideanModulo(time-razorfin.huntStart,huntPeriod);
}

function catchReach(hunter){
  return 3.85*hunter.model.scale.x+1.38*hunter.prey.scale;
}

function flightPoint(out,target,time,hunter){
  const {side,phase,y,z,prey}=hunter;
  const a=time*.122+phase;
  out.set(side*(70+6*Math.cos(a)),y+5.5*Math.sin(a*2-.4),z+95*Math.sin(a));
  const age=huntAge(time,hunter);
  if(age>=9.4)return;
  const blend=smoothstep(age,0,3.72)*(1-smoothstep(age,6.12,9.4));
  const reach=age-catchTime;
  drift(target,time,prey);
  target.x+=side*.27*reach;
  target.y+=.55+(reach<0?1.22:.88)*reach*reach;
  target.z+=side*(reach*7.25-catchReach(hunter));
  out.lerp(target,blend);
}

export function createAureliaWildlife(parent){
  const cloudbacks=[
    // Center, loop radii, altitude, angular speed and phase.
    [-24,87,126,103,74,.027,2.67],
    [81,124,119,129,105,-.022,.93],
    [-158,137,101,92,88,.025,4.13]
  ].map(([x,z,rx,rz,y,speed,phase],i)=>{
    const model=cloudbackModel();
    model.name='Aurelia cloudback';
    model.scale.setScalar([1.43,1.10,1.26][i]);
    parent.add(model);
    return {model,x,z,rx,rz,y,speed,phase};
  });

  const razorfins=[],glowbells=[];
  for(const side of [-1,1]){
    for(let i=0;i<5;i++){
      const model=glowbellModel();
      const scale=[1.43,.86,1.10,.72,1.24][i];
      model.name='Aurelia glowbell';
      parent.add(model);
      const prey={model,scale,side,i,phase:(side<0?.23:1.24)+i*1.17,hunter:null};
      glowbells.push(prey);
      if(i>=3)continue;

      const flier=razorfinModel();
      flier.name='Aurelia razorfin';
      flier.scale.setScalar([1.14,.82,.93][i]);
      parent.add(flier);
      const hunter={model:flier,prey,side,phase:(side>0?.55:2.6)+i*.21,
        huntStart:3.8+i*11+(side<0?5.5:0),y:28+i*9,z:108+i*11};
      prey.hunter=hunter;
      razorfins.push(hunter);
    }
  }

  const before=new THREE.Vector3(),after=new THREE.Vector3(),target=new THREE.Vector3(),bill=new THREE.Vector3();

  function advance(time){
    for(const {model,x,z,rx,rz,y,speed,phase} of cloudbacks){
      const a=time*speed+phase,c=Math.cos(a),s=Math.sin(a);
      model.position.set(x+rx*c,y+Math.sin(a*2+phase)*5.2,z+rz*s);
      model.rotation.set(.075*Math.sin(a*2+phase),Math.atan2(-rz*c*speed,-rx*s*speed),.046*Math.cos(a*2+phase),'YXZ');
      model.userData.pose(time+phase);
    }
    for(const hunter of razorfins){
      const {model,side,phase}=hunter,age=huntAge(time,hunter);
      flightPoint(model.position,target,time,hunter);
      flightPoint(before,target,time-.045,hunter);
      flightPoint(after,target,time+.045,hunter);
      after.sub(before);
      const strike=smoothstep(age,3.63,4.45)*(1-smoothstep(age,4.7,5.17));
      const pitch=clamp(Math.atan2(after.y,Math.hypot(after.x,after.z)),-.60,.60);
      model.rotation.set(side*(.083+.18*Math.cos(time*.122+phase))*(1-strike),
        Math.atan2(-after.z,after.x),pitch,'YXZ');
      const dive=smoothstep(age,2.32,3.8)*(1-smoothstep(age,4.65,5.77));
      model.userData.pose(time+phase*2,strike,dive);
    }
    for(const prey of glowbells){
      const {model,scale,phase,hunter}=prey,a=time*.153+phase;
      const age=hunter?huntAge(time,hunter):0;
      if(age>=catchTime&&age<releaseTime){
        const flier=hunter.model;
        bill.set(catchReach(hunter),.34*flier.scale.x,0).applyQuaternion(flier.quaternion);
        model.position.copy(flier.position).add(bill);
        model.position.y-=.19;
        model.rotation.set(.27*Math.cos(a),a*.37,.65*Math.sin(a*1.08));
        model.scale.setScalar(scale*(1-.97*smoothstep(age,catchTime,releaseTime)));
        model.visible=true;
      }else{
        drift(model.position,time,prey);
        model.rotation.set(.14*Math.cos(a),a*.37,.19*Math.sin(a*1.08));
        model.visible=age<releaseTime||age>=12.1;
        const returnSize=age>=12.1?smoothstep(age,12.1,14.45):1;
        model.scale.setScalar(scale*returnSize);
      }
      model.userData.pose(time+phase);
    }
  }

  advance(0);
  return advance;
}
