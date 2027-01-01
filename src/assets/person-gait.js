// How a person on the shared skeleton (shared-person.js) walks and runs: the feet are put on the ground and stay there while it passes under
// them, and the legs, hips, back and arms follow from that. Pure posing; no loading, no scene.
//
//   GAITS[style]                      walk, stroll, brisk, old, load, run, skip, creep (bent low), and place (stepping on the spot, to turn)
//   strideOf(L,style)                 meters of ground one pair of steps covers, for legs L long: whoever moves the person runs its clock by it
//   createGait(rig,hips,{skirt,sole}) -> G
//     G.pose(cycle,weight,style,slope)  cycle: pairs of steps since the start (a left heel comes down at each whole number); weight 0 stands,
//                                     1 walks; slope {f,s}: how the ground rises ahead and to the left, for feet on a hill
//     G.cane(cycle,weight,kind,slope)   a stick or staff in the right hand: it comes down with the left foot, stands still while that foot does,
//                                     and swings on. Called after everything else that bends the back
// Model frame: x to the person's left, y up, z ahead. Angles in radians.
import * as THREE from 'three';
import {smoothstep as ss,lerp,clamp,TAU} from '../lib/math.js';

// stride: a pair of steps, in leg lengths. duty: share of it a foot is down. heel, toe: how far the foot is tipped as it comes down and goes.
// lift: how high it clears the ground. bob, list, twist, shift: the hips' rise, tip, turn and sway. arm, elbow: the arms' swing and bend.
// wide: how far apart the feet go (1: as standing). sag: knees kept bent. lean: the back
export const GAITS={
  walk:{stride:1.36,duty:0.61,heel:0.30,toe:0.85,lift:0.028,bob:0.026,list:0.050,twist:0.10,shift:0.020,arm:0.33,elbow:0.24,wide:0.62,sag:0,lean:0.025},
  stroll:{stride:1.14,duty:0.64,heel:0.22,toe:0.7,lift:0.024,bob:0.020,list:0.055,twist:0.08,shift:0.026,arm:0.25,elbow:0.18,wide:0.66,sag:0,lean:0.0},
  brisk:{stride:1.52,duty:0.59,heel:0.36,toe:0.95,lift:0.034,bob:0.032,list:0.042,twist:0.13,shift:0.016,arm:0.48,elbow:0.5,wide:0.55,sag:0,lean:0.07},
  old:{stride:0.80,duty:0.68,heel:0.08,toe:0.36,lift:0.016,bob:0.007,list:0.045,twist:0.05,shift:0.032,arm:0.14,elbow:0.4,wide:0.86,sag:0.022,lean:0.15},
  load:{stride:1.14,duty:0.66,heel:0.18,toe:0.50,lift:0.024,bob:0.012,list:0.040,twist:0.05,shift:0.034,arm:0.18,elbow:0.3,wide:0.80,sag:0.018,lean:0.05},
  run:{stride:2.05,duty:0.32,heel:0.06,toe:0.95,lift:0.16,bob:-0.034,list:0.040,twist:0.16,shift:0.010,arm:0.80,elbow:1.45,wide:0.45,sag:0.008,lean:0.17,ahead:-0.10},
  skip:{stride:1.70,duty:0.36,heel:0,toe:0.90,lift:0.15,bob:-0.065,list:0.035,twist:0.14,shift:0.012,arm:0.62,elbow:0.6,wide:0.5,sag:0.02,lean:0.06},
  creep:{stride:0.86,duty:0.66,heel:0.05,toe:0.42,lift:0.035,bob:0.006,list:0.040,twist:0.06,shift:0.030,arm:0.12,elbow:1.05,wide:0.86,sag:0.15,lean:0.44},
  place:{stride:0,duty:0.62,heel:0,toe:0.24,lift:0.035,bob:0.006,list:0.040,twist:0,shift:0.026,arm:0.05,elbow:0.2,wide:0.85,sag:0.008,lean:0.02},
};
// (a long skirt lets the legs reach less far)
export const strideOf=(L,style='walk',skirt=false)=>{const s=GAITS[style].stride*L;return skirt?Math.min(s,style==='run'?1.7*L:1.2*L):s};

const X=new THREE.Vector3(1,0,0),Y=new THREE.Vector3(0,1,0),Z=new THREE.Vector3(0,0,1);
const V=()=>new THREE.Vector3(),Q=()=>new THREE.Quaternion();
const hermite=(a,b,m,n,u)=>{const v=u*u,w=v*u;return (2*w-3*v+1)*a+(w-2*v+u)*m+(3*v-2*w)*b+(w-v)*n};
// where a stick's tip is in the cycle, for how long, and how the hand holds it
const CANES={stick:{x:0.12,down:0.60,early:0.03,lift:0.07,grip:{fingers:[0.12,-0.42,0.9],palm:[0.1,-1,-0.42]},curl:0.75,ahead:0.10},
  staff:{x:0.16,down:0.62,early:0.02,lift:0.09,turn:1.02,curl:0.85,ahead:0.20}};

export function createGait(rig,hips,{skirt=false,sole=0,heel:back=0.061}={}){   // sole: how far over the ground the shoes stand in the file, taken out here; heel: how far behind the ankle they reach
  const R=n=>rig.J[n]?rig.at(n):null,at={};for(const n in rig.J)at[n]=R(n);
  if(!at.thigh_l||!at.calf_l||!at.foot_l)return null;
  const T=at.thigh_l.distanceTo(at.calf_l),S=at.calf_l.distanceTo(at.foot_l),A=at.foot_l.y-sole,LEG=at.thigh_l.y-at.foot_l.y;
  const ball=at.ball_l?at.ball_l.z-at.foot_l.z:0.13*LEG/0.9,heel=back;   // ahead of and behind the ankle, where the sole turns
  // ---- turns ----
  const M=new THREE.Matrix4(),a=V(),b=V(),c=V(),q1=Q(),q2=Q();
  const frame=(dir,pole,out)=>{a.copy(dir).normalize();b.copy(pole).addScaledVector(a,-pole.dot(a)).normalize();c.crossVectors(a,b);return out.setFromRotationMatrix(M.makeBasis(a,b,c))};
  const restOf=(from,to,pole)=>frame(V().subVectors(at[to],at[from]),pole,Q()).invert(),BACK=V().set(0,0,-1);
  const side=s=>{const e=s>0?'_l':'_r';return {s,thigh:'thigh'+e,calf:'calf'+e,foot:'foot'+e,ball:'ball'+e,skirt:'skirtP'+e,shin:'skirtPK'+e,shin2:'skirtTK'+e,upper:'upperarm'+e,lower:'lowerarm'+e,
    t0:restOf('thigh'+e,'calf'+e,Z),c0:restOf('calf'+e,'foot'+e,Z),x:at['foot'+e].x,z:at['foot'+e].z}};
  const L=side(1),Rr=side(-1),sides=[L,Rr],qThigh=Q(),qCalf=Q(),qPelvis=Q(),qPi=Q(),t=V(),h=V(),u=V(),k=V(),pole=V();
  // ---- one foot: where its ankle is and how it is tipped ----
  const F={z:0,y:0,pitch:0,toes:0,down:false};
  function foot(G,C,p,F){
    p-=Math.floor(p);const D=G.duty,z0=C*D/2+(G.ahead||0),off=D*0.54,rock=0.13*D/0.62;
    if(p<D){
      const z=z0-C*p;F.down=true;F.toes=0;
      if(p<rock&&G.heel){const e=G.heel*(1-ss(0,1,p/rock));F.pitch=e;F.z=z-heel+heel*Math.cos(e)-A*Math.sin(e);F.y=heel*Math.sin(e)+A*Math.cos(e)}   // over the heel
      else if(p>off){const e=G.toe*((p-off)/(D-off))**1.45;F.pitch=-e;F.z=z+ball-ball*Math.cos(e)+A*Math.sin(e);F.y=ball*Math.sin(e)+A*Math.cos(e);F.toes=e}   // over the ball
      else{F.pitch=0;F.z=z;F.y=A}
      return F;
    }
    foot(G,C,D-1e-6,F);const az=F.z;foot(G,C,0,F);const bz=F.z,v=(p-D)/(1-D),m=-C*(1-D);
    F.down=false;F.pitch=lerp(-G.toe,G.heel,ss(0,0.8,v));F.toes=G.toe*(1-ss(0,0.35,v));F.z=hermite(az,bz,m*0.95,m,v);
    const e=F.pitch,low=e<0?ball*Math.sin(-e)+A*Math.cos(e)+0.075*LEG/0.9*Math.max(0,Math.sin(-e-F.toes)):heel*Math.sin(e)+A*Math.cos(e);F.y=low+G.lift*LEG/0.9*Math.sin(Math.PI*v)**(C>1.6*LEG?1:0.75)+0.022*LEG/0.9*ss(0,0.1,v)*(1-ss(0.3,0.9,v));return F;
  }
  // how high the hips may ride in each gait so that both legs always reach
  const rides=new Map();
  function rideOf(style){
    if(rides.has(style))return rides.get(style);
    const G=GAITS[style],C=strideOf(LEG,style,skirt),most=(T+S)*0.996;let top=1e9;
    for(let i=0;i<64;i++){const p=i/64;let y=1e9;for(const o of [0,0.5]){foot(G,C,p+o,F);if(!F.down)continue;const w=Math.abs(at.foot_l.x*(1-G.wide));y=Math.min(y,F.y+Math.sqrt(Math.max(0.01,most*most-(F.z-at.thigh_l.z)**2-w*w)))}
      top=Math.min(top,y+G.bob*Math.cos(2*TAU*(p-0.05)))}
    const r={G,C,drop:Math.min(0,top-at.thigh_l.y+sole)-G.sag*LEG/0.9};rides.set(style,r);return r;
  }
  const restZ=at.foot_l.z;
  function leg(o,target,pitch,yaw,hipDrop,roll){
    // the hip joint, moved by the hips
    h.subVectors(at[o.thigh],at.pelvis).applyQuaternion(qPelvis).add(at.pelvis);h.x+=hips.position.x;h.y+=hipDrop;
    u.subVectors(target,h);let d=u.length();const most=(T+S)*0.9992;if(d>most){d=most}u.normalize();
    pole.set(Math.sin(yaw)*1.0+o.s*0.10,0,1);const ca=clamp((T*T+d*d-S*S)/(2*T*d),-1,1),sa=Math.sqrt(1-ca*ca);
    k.copy(pole).addScaledVector(u,-pole.dot(u)).normalize();const kx=u.x*T*ca+k.x*T*sa,ky=u.y*T*ca+k.y*T*sa,kz=u.z*T*ca+k.z*T*sa;
    frame(t.set(kx,ky,kz),pole,qThigh).multiply(o.t0);
    frame(t.set(u.x*d-kx,u.y*d-ky,u.z*d-kz),pole,qCalf).multiply(o.c0);
    const up=Math.atan2(kz,-ky),low=Math.atan2(u.z*d-kz,-(u.y*d-ky));   // how far thigh and shin swing ahead
    rig.turn(o.thigh,q1.copy(qPi).multiply(qThigh));
    rig.turn(o.calf,q1.copy(qThigh).invert().multiply(qCalf));
    q2.setFromAxisAngle(Z,roll).multiply(q1.setFromAxisAngle(Y,yaw)).multiply(q1.setFromAxisAngle(X,-pitch));rig.turn(o.foot,q1.copy(qCalf).invert().multiply(q2));
    // a skirt's cloth goes with the thigh, and below the knee hangs between it and the shin
    if(rig.J[o.skirt]){
      const hang=low<up?lerp(up,low,0.62):up*0.8;
      rig.turn(o.skirt,q1.copy(qPi).multiply(q2.setFromAxisAngle(X,-up*0.92)));rig.turn(o.shin,q2.setFromAxisAngle(X,-(hang-up*0.92)));
      rig.turn(o.shin2,q1.copy(qThigh).invert().multiply(q2.setFromAxisAngle(X,-hang)));
    }
  }
  const turns={yaw:0,back:0,list:0};
  function pose(cycle,w,style='walk',slope=null,idle=null){
    const {G,C,drop}=rideOf(style),p=cycle-Math.floor(cycle),c1=Math.cos(TAU*p),s1=Math.sin(TAU*(p-0.03)),sf=slope?.f||0,sl=slope?.s||0;
    const size=LEG/0.9,yaw=-G.twist*c1*w,list=G.list*s1*w+(idle?.list||0)*(1-w);
    hips.position.x=G.shift*size*s1*w+(idle?.x||0)*(1-w);
    const fall=(drop-G.bob*size*Math.cos(2*TAU*(p-0.05)))*w-Math.abs(sf)*(C*0.2*w+0.03)-(idle?.sink||0)*(1-w)-Math.abs(sl)*0.19-sole;
    hips.position.y=hips.userData.y0+fall;
    qPelvis.setFromAxisAngle(Y,yaw).multiply(q1.setFromAxisAngle(Z,list));qPi.copy(qPelvis).invert();rig.turn('pelvis',qPelvis);
    for(const o of sides){
      foot(G,C,p+(o.s>0?0:0.5),F);const x=o.x*lerp(1,G.wide,w),z=lerp(restZ,F.z,w),y=lerp(A,F.y,w),out=o.s*lerp(0.02,0.09,w);
      const tip=Math.atan(sf);t.set(x,y*Math.cos(tip)+sf*z+sl*x,z-y*Math.sin(tip));const e=F.pitch*w;leg(o,k2.copy(t),e+tip,out,fall,Math.atan(sl));
      if(rig.J[o.ball])rig.turn(o.ball,q1.setFromAxisAngle(X,-Math.min(0.95,F.toes)*w));
    }
    // the shoulders turn against the hips and the head keeps its way
    turns.yaw=-yaw*1.55;turns.list=-list*0.85;turns.back=G.lean*w;turns.head=yaw*0.55;turns.nod=-G.lean*w*0.8;
    // each arm goes with the other side's leg, the elbow bending as it comes forward
    for(const o of sides){const f=-Math.cos(TAU*(p-0.04))*o.s,swing=(G.arm*(f*0.9-0.06))*w,bend=G.elbow*(0.5+0.5*f+(G.elbow>1?0.4:0))*w;
      o.swing=swing;o.bend=bend}
    return turns;
  }
  const k2=V();
  const arms=(left,right)=>{for(const o of sides){const e=o.s>0?left:right;rig.turn(o.upper,q1.setFromAxisAngle(X,-(o.swing*e)).multiply(q2.setFromAxisAngle(Z,o.s*0.03)));rig.turn(o.lower,q1.setFromAxisAngle(X,-o.bend*e))}};

  // ---- the cane ----
  const chain=['pelvis','spine_01','spine_02','spine_03','clavicle_r','upperarm_r'],own=Q(),abs=Q(),pos=V(),tip=V(),head=V(),grip=V(),tilt=Q();
  const hold={};
  if(at.upperarm_r&&at.lowerarm_r&&at.hand_r&&at.middle_01_r){
    const f0=V().subVectors(at.middle_01_r,at.hand_r).normalize(),p0=V().set(1,0,0);   // hanging, the right palm faces the leg
    for(const n in CANES){const K=CANES[n];let q;
      if(K.grip)q=frame(V().fromArray(K.grip.fingers),V().fromArray(K.grip.palm),Q()).multiply(frame(f0,p0,Q()).invert());else q=Q().setFromAxisAngle(X,-K.turn);
      hold[n]={q,off:V().subVectors(at.middle_01_r,at.hand_r).multiplyScalar(0.7).applyQuaternion(q)}}
  }
  const u0=at.lowerarm_r&&restOf('upperarm_r','lowerarm_r',BACK),l0=at.hand_r&&restOf('lowerarm_r','hand_r',BACK);
  const UP=at.lowerarm_r?at.upperarm_r.distanceTo(at.lowerarm_r):0.26,LOW=at.hand_r?at.lowerarm_r.distanceTo(at.hand_r):0.26;
  const reach=kind=>kind==='stick'?at.upperarm_r.y-(UP+LOW)*0.95:at.upperarm_r.y*0.70;   // from the ground to the hand
  function cane(cycle,w,kind,style='old',slope=null){
    const K=CANES[kind],H=hold[kind];if(!H)return;const {G,C}=rideOf(style),p=cycle+K.early-Math.floor(cycle+K.early),size=LEG/0.9,len=reach(kind);
    const x=Rr.x-K.x*size,z0=C*G.duty/2+K.ahead*size*0.6,down=K.down;let z,y=0;
    if(p<down)z=z0-C*p;else{const v=(p-down)/(1-down),m=-C*(1-down);z=hermite(z0-C*down,z0,m*0.95,m,v);y=K.lift*size*Math.sin(Math.PI*v)**0.8}
    const stand=(kind==='stick'?0.13:0.2)*size;z=lerp(stand,z,w);y*=w;tip.set(x,y+(slope?(slope.f*z+slope.s*x):0),z);
    // the hand goes less far than the tip, so the stick rocks over its foot
    head.set(x+0.02*w*size,0,lerp(z,stand*1.25+(z-stand)*0.38,w));const dz=head.z-tip.z,dx=head.x-tip.x;head.y=tip.y+Math.sqrt(Math.max(0.01,len*len-dz*dz-dx*dx));
    // the shoulder, wherever the back has it
    abs.identity();pos.copy(at.pelvis);pos.x+=hips.position.x;pos.y+=hips.position.y-hips.userData.y0;let was='pelvis';
    for(const n of chain){if(n!==was){pos.add(t.subVectors(at[n],at[was]).applyQuaternion(abs));was=n}if(n!=='upperarm_r')abs.multiply(rig.turned(n,own))}
    tilt.setFromUnitVectors(Y,t.subVectors(head,tip).normalize());
    grip.copy(H.off).applyQuaternion(tilt);u.copy(head).sub(grip).sub(pos);let d=u.length();const most=(UP+LOW)*0.998;
    if(d>most)d=most;u.normalize();
    pole.set(-0.35,0.1,-1);const ca=clamp((UP*UP+d*d-LOW*LOW)/(2*UP*d),-1,1),sa=Math.sqrt(1-ca*ca);k.copy(pole).addScaledVector(u,-pole.dot(u)).normalize();
    const kx=u.x*UP*ca+k.x*UP*sa,ky=u.y*UP*ca+k.y*UP*sa,kz=u.z*UP*ca+k.z*UP*sa;
    frame(t.set(kx,ky,kz),pole,qThigh).multiply(u0);frame(t.set(u.x*d-kx,u.y*d-ky,u.z*d-kz),pole,qCalf).multiply(l0);
    rig.turn('upperarm_r',q1.copy(abs).invert().multiply(qThigh));rig.turn('lowerarm_r',q1.copy(qThigh).invert().multiply(qCalf));
    rig.turn('hand_r',q1.copy(qCalf).invert().multiply(tilt).multiply(H.q));
    for(const f of ['index','middle','ring','pinky'])for(const [n,e] of [['01',0.7],['02',1],['03',0.7]])rig.turn(`${f}_${n}_r`,q1.setFromAxisAngle(Z,K.curl*e));
    rig.turn('thumb_02_r',q1.setFromAxisAngle(Z,0.3));
  }
  return {pose,arms,cane,foot,leg:LEG,stride:style=>strideOf(LEG,style,skirt),reach,sides,turns};
}
