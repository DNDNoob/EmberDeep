// Hands and feet put where they are wanted, for a person on the shared skeleton (shared-person.js): the hips, back and head are bent, then legs
// and arms are solved so that each foot stands and each hand holds at a point. person-acts.js uses it for what cannot be told as angles of
// joints: a fight, where two people's blades have to meet (the moves are fight-moves.js). Pure posing; no loading, no scene.
//
//   createLimbs(rig,hips,{sole}) -> apply(P)
//     P: {hip:[x,down,z], yaw, twist, lean, side, down, turn, l:{x,z,y,yaw,pitch}, r:{...}, hold?:{p,dir,edge}, off?:{p,dir,edge}|{p}}
//     hip: how far the hips go from where they stand; yaw: they turn (and twist the shoulders on top); l and r: the ankles, on the ground at y 0
//     hold: the right hand round a hilt or a shaft: p where the grip is, dir which way the thing points from the thumb side, edge which way its
//     edge looks. off: the left hand, round a shaft like that or (without dir) open
//     without hip only the hands named are put somewhere, and the rest stays as it is
// Model frame: x to the person's left, y up, z ahead. Meters and radians.
import * as THREE from 'three';
import {clamp} from '../lib/math.js';

const X=new THREE.Vector3(1,0,0),Y=new THREE.Vector3(0,1,0),Z=new THREE.Vector3(0,0,1);
const V=(...a)=>new THREE.Vector3(...a),Q=()=>new THREE.Quaternion();
const FINGERS=['index','middle','ring','pinky'],CURL=[1.05,1.35,0.85];

export function createLimbs(rig,hips,{sole=0}={}){
  const at={};for(const n in rig.J)at[n]=rig.at(n);
  if(!at.thigh_l||!at.calf_l||!at.foot_l||!at.hand_r||!at.middle_01_r)return null;
  const M=new THREE.Matrix4(),a=V(),b=V(),c=V(),frame=(dir,pole,out)=>{a.copy(dir).normalize();b.copy(pole).addScaledVector(a,-pole.dot(a)).normalize();c.crossVectors(a,b);return out.setFromRotationMatrix(M.makeBasis(a,b,c))};
  const restOf=(from,to,pole)=>frame(V().subVectors(at[to],at[from]),pole,Q()).invert(),BACK=V(0,0,-1);
  const T=at.thigh_l.distanceTo(at.calf_l),S=at.calf_l.distanceTo(at.foot_l),A=at.foot_l.y-sole,ball=at.ball_l?at.ball_l.z-at.foot_l.z:0.13;
  const UP=at.upperarm_r.distanceTo(at.lowerarm_r),LOW=at.lowerarm_r.distanceTo(at.hand_r);
  // how a fist lies on what it holds (thing: z along it, -y its edge): the hand's length goes down across it, the back of the hand looks outward
  const SLANT=0.95;
  const side=s=>{const e=s>0?'_l':'_r',f0=V().subVectors(at['middle_01'+e],at['hand'+e]),p0=V(-s,0,0);
    const fist=frame(V(0,-Math.sin(SLANT),Math.cos(SLANT)),V(-s,0,0),Q()).multiply(frame(f0,p0,Q()).invert());
    return {s,e,thigh:'thigh'+e,calf:'calf'+e,foot:'foot'+e,ball:'ball'+e,upper:'upperarm'+e,lower:'lowerarm'+e,hand:'hand'+e,
      t0:restOf('thigh'+e,'calf'+e,Z),c0:restOf('calf'+e,'foot'+e,Z),u0:restOf('upperarm'+e,'lowerarm'+e,BACK),l0:restOf('lowerarm'+e,'hand'+e,BACK),
      fist,grip:f0.clone().multiplyScalar(0.72).add(V(-s*0.018,0,0)),chain:['pelvis','spine_01','spine_02','spine_03','clavicle'+e]}};
  const L=side(1),R=side(-1),q1=Q(),q2=Q(),own=Q(),abs=Q(),qA=Q(),qB=Q(),qP=Q(),W=Q(),pos=V(),u=V(),k=V(),t=V(),h=V(),pole=V(),dir=V(),edge=V(),off=V();
  // two bones from `from` to `to`, bending toward pole: the turns of the first and the second
  function solve(from,to,A1,A2,pole,r1,r2){
    u.subVectors(to,from);const d=clamp(u.length(),Math.abs(A1-A2)+0.02,(A1+A2)*0.9992);u.normalize();
    const ca=clamp((A1*A1+d*d-A2*A2)/(2*A1*d),-1,1),sa=Math.sqrt(1-ca*ca);k.copy(pole).addScaledVector(u,-pole.dot(u)).normalize();
    t.copy(u).multiplyScalar(A1*ca).addScaledVector(k,A1*sa);frame(t,pole,qA).multiply(r1);t.multiplyScalar(-1).addScaledVector(u,d);frame(t,pole,qB).multiply(r2);
  }
  function leg(o,F){
    h.subVectors(at[o.thigh],at.pelvis).applyQuaternion(qP).add(at.pelvis);h.x+=hips.position.x;h.y+=hips.position.y-hips.userData.y0;h.z+=hips.position.z;
    // over the ball of the foot as the heel comes up
    const e=F.pitch||0,y=F.yaw||0,go=e>0?ball-ball*Math.cos(e)+A*Math.sin(e):0;
    pos.set(F.x+Math.sin(y)*go,(F.y||0)+(e>0?ball*Math.sin(e):0)+A*Math.cos(e),F.z+Math.cos(y)*go);
    pos.y+=hips.userData.y0;pole.set(Math.sin(y)+o.s*0.06,0,Math.cos(y));solve(h,pos,T,S,pole,o.t0,o.c0);
    rig.turn(o.thigh,q1.copy(qP).invert().multiply(qA));rig.turn(o.calf,q1.copy(qA).invert().multiply(qB));
    q2.setFromAxisAngle(Y,y).multiply(q1.setFromAxisAngle(X,e));rig.turn(o.foot,q1.copy(qB).invert().multiply(q2));
    if(rig.J[o.ball])rig.turn(o.ball,q1.setFromAxisAngle(X,-Math.max(0,Math.min(0.95,e))));
  }
  function arm(o,H){
    // the shoulder, wherever the back has it
    abs.identity();pos.copy(at.pelvis).add(hips.position);pos.y-=hips.userData.y0;let was='pelvis';
    for(const n of o.chain){if(n!==was){pos.add(t.subVectors(at[n],at[was]).applyQuaternion(abs));was=n}abs.multiply(rig.turned(n,own))}
    pos.add(t.subVectors(at[o.upper],at[was]).applyQuaternion(abs));
    h.fromArray(H.p);
    if(H.dir){dir.fromArray(H.dir).normalize();edge.fromArray(H.edge);b.copy(edge).addScaledVector(dir,-edge.dot(dir));if(b.lengthSq()<1e-4)b.set(0.3,0,1);b.normalize().negate();a.crossVectors(b,dir);
      W.setFromRotationMatrix(M.makeBasis(a.normalize(),b,dir)).multiply(o.fist);h.sub(off.copy(o.grip).applyQuaternion(W))}
    pole.fromArray(H.pole||[-0.0,-0.75,-0.65]);pole.x+=o.s*0.42;solve(pos,h,UP,LOW,pole,o.u0,o.l0);
    rig.turn(o.upper,q1.copy(abs).invert().multiply(qA));rig.turn(o.lower,q1.copy(qA).invert().multiply(qB));
    if(H.dir){rig.turn(o.hand,q1.copy(qB).invert().multiply(W));
      for(const f of FINGERS)for(let i=0;i<3;i++)rig.turn(f+'_0'+(i+1)+o.e,q1.setFromAxisAngle(Z,-o.s*CURL[i]));
      rig.turn('thumb_01'+o.e,q1.setFromAxisAngle(Y,-o.s*0.35));rig.turn('thumb_02'+o.e,q1.setFromAxisAngle(Z,-o.s*0.55));rig.turn('thumb_03'+o.e,q1.setFromAxisAngle(Z,-o.s*0.6))}
    else rig.turn(o.hand,q1.setFromAxisAngle(X,H.wrist||0));
  }
  const bend=(n,x,y,z)=>rig.turn(n,q1.setFromEuler(E.set(x,y,z,'YXZ'))),E=new THREE.Euler();
  return P=>{
    if(P.hip)body(P);if(P.hold)arm(R,P.hold);if(P.off)arm(L,P.off);
  };
  function body(P){
    hips.position.set(P.hip[0],hips.userData.y0-sole-P.hip[1],P.hip[2]);
    qP.setFromEuler(E.set(P.lean*0.25,P.yaw,P.side*0.4,'YXZ'));rig.turn('pelvis',qP);
    bend('spine_01',P.lean*0.2,P.twist*0.3,P.side*0.2);bend('spine_02',P.lean*0.3,P.twist*0.35,P.side*0.2);bend('spine_03',P.lean*0.25,P.twist*0.35,P.side*0.2);
    // the head keeps to where the body faces, whatever the shoulders do
    bend('neck_01',(P.down-P.lean)*0.4,(P.turn-P.yaw-P.twist)*0.45,-P.side*0.5);bend('head',(P.down-P.lean)*0.6,(P.turn-P.yaw-P.twist)*0.55,-P.side*0.5);
    leg(L,P.l);leg(R,P.r);
  }
}
