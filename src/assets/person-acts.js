// What a person on the shared skeleton (shared-person.js) does with their body besides walking and talking: sitting, the trades of a street,
// and how a load is carried. Each act turns some bones over the base motion, so breathing and a glance go on underneath; crowd-person.js
// bakes the same acts for its light copies. To add one: a row in PERSON_ACTS.
//
//   PERSON_ACTS[name] = {span, n, pose(t,A), carry?, hold?}   span: seconds one turn takes; n: frames baked for it; carry: it can be walked
//                                                            with; hold: what is in the hand meanwhile (held things, crowd-person.js)
//   createActor(rig,hips) -> act(name,t,weight)              rig: rigOf() of shared-person.js; weight 0..1 eases into the act
//
// In pose(t,A): arm(side,raise,elbow,out,in) (side 1 left, -1 right; radians, forward and bent are positive), lean(forward,twist),
// head(down,turn,tilt), leg(side,hip,knee,out), sit(seat) on a seat that high, kneel(), knees(bend).
import * as THREE from 'three';
import {smoothstep as ss,clamp} from '../lib/math.js';
import {sway} from '../lib/anim.js';

const sat=(t,k,a=0,b=1)=>ss(a,b,Math.sin(t*k));
export const PERSON_ACTS={
  // carried: these go with walking as well as standing
  basket:{span:8,n:16,carry:true,pose(t,A){A.arm(1,0.12,1.45,0.14)}},
  sack:{span:8,n:16,carry:true,pose(t,A){A.arm(-1,1.0,2.05,0.42,-0.25);A.lean(0.1)}},
  bread:{span:8,n:16,carry:true,pose(t,A){for(const s of [1,-1])A.arm(s,0.22,1.4,0.04,-0.35)}},
  stick:{span:8,n:16,carry:true,pose(t,A){A.arm(-1,0.28,0.55,0.12);A.lean(0.2);A.head(-0.1,0,0)}},
  // seated
  sit:{span:8,n:24,pose(t,A){A.sit(0.47);for(const s of [1,-1])A.arm(s,0.34,0.8,0.02,-0.12)}},
  bench:{span:8,n:24,pose(t,A){PERSON_ACTS.sit.pose(t,A);A.sit(0.56)}},   // a street bench stands higher than a tavern's
  drink:{span:7,n:32,hold:'mug',pose(t,A){const u=sat(t,0.9,0.55,0.95);A.sit(0.47);A.arm(1,0.5,1.05,0.05,-0.25);
    A.arm(-1,0.42+u*0.5,1.15+u*1.15,0.08,-0.1-u*0.28);A.head(-u*0.2+sway(t,0.05,1.4),sway(t,0.3,0.9),0)}},
  // at work
  hammer:{span:1.6,n:24,hold:'hammer',pose(t,A){const u=(t/1.6)%1,lift=u<0.6?ss(0,0.6,u):1-ss(0.6,0.72,u);
    A.arm(-1,0.35+lift*1.35,0.7+lift*0.8,0.14);A.arm(1,0.55,0.9,0.05,-0.2);A.lean(0.3-lift*0.14,-lift*0.16);A.head(0.2,0,0)}},
  sweep:{span:2.62,n:16,hold:'broom',pose(t,A){const u=Math.sin(t*2.4);A.lean(0.22,u*0.28);A.arm(-1,0.42+u*0.14,0.75,0.04,-0.45);A.arm(1,0.8-u*0.1,0.85,0.02,-0.55);A.head(0.25,0,0)}},
  draw:{span:3.31,n:16,hold:'bucket',pose(t,A){const u=(Math.sin(t*1.9)+1)/2;A.lean(0.36-u*0.22);A.knees(0.2-u*0.15);
    A.arm(-1,0.55+u*0.65,0.85-u*0.1,0.06,-0.3);A.arm(1,0.9-u*0.55,0.55+u*0.4,0.06,-0.3);A.head(0.2,0,0)}},
  perform:{span:1.57,n:16,hold:'lute',pose(t,A){const u=Math.sin(t*8)*0.12;A.arm(-1,0.22+u*0.3,1.35+u,0.2,-0.6);A.arm(1,0.5,1.35,0.3,0.35);A.head(0.08,sway(t,0.15,4),0.12)}},
  load:{span:4.19,n:20,pose(t,A){const u=(Math.sin(t*1.5)+1)/2;A.lean(0.2+u*0.7);A.knees(u*0.55);for(const s of [1,-1])A.arm(s,0.4+u*0.55,0.9-u*0.5,0.05,-0.2);A.head(-u*0.2,0,0)}},
  mend:{span:1.96,n:12,hold:'net',pose(t,A){const u=Math.sin(t*3.2);A.kneel();A.lean(0.42);A.arm(-1,0.62+u*0.14,0.75-u*0.2,0.06+u*0.08,-0.28);A.arm(1,0.6,0.8,0.03,-0.3);A.head(0.3,sway(t,0.1,3.2),0)}},
  read:{span:12,n:16,hold:'book',pose(t,A){A.arm(1,0.3,1.5,0.06,-0.42);A.arm(-1,0.28,1.45,0.04,-0.45);A.head(0.34,sway(t,0.08,0.52),0)}},
  keep:{span:7.85,n:24,pose(t,A){const g=Math.sin(t*0.8);A.lean(0.08);A.arm(-1,0.45+(g>0.6?Math.sin(t*4)*0.2:0),0.95,0.1);A.arm(1,0.4,0.9,0.1)}},
  browse:{span:10.5,n:24,pose(t,A){const g=sat(t,0.6,0.1,0.6);A.lean(0.16+g*0.1);A.arm(-1,0.12+g*0.75,0.25+g*0.5,0.06);A.head(0.3,sway(t,0.4,0.6),0)}},
  watch:{span:8,n:32,pose(t,A){const c=ss(0,0.25,Math.sin(t*0.785)),u=Math.abs(Math.sin(t*6.3));
    for(const s of [1,-1])A.arm(s,0.02+c*0.5,0.25+c*1.2,0.04,c*(-0.3-u*0.34));A.head(sway(t,0.06,3.1),sway(t,0.14,0.8),sway(t,0.08,1.55))}},
  lean:{span:9,n:12,pose(t,A){A.arm(-1,0.2,1.55,0.1,-0.95);A.arm(1,0.3,1.5,0.1,-1.0);A.leg(-1,0.22,0.45);A.lean(-0.06,sway(t,0.04,0.7))}},
  pray:{span:11.4,n:16,pose(t,A){const u=sat(t,0.55,0.2,0.9);A.lean(0.08+u*0.36);A.head(0.3+u*0.15,0,0);for(const s of [1,-1])A.arm(s,0.42,1.55,0.02,-0.55)}},
};

// skirt: a long skirt hangs from the hips and does not follow the legs, so seated or kneeling the whole person only sinks, legs and hem into
// the floor (bent legs would come through the cloth)
export function createActor(rig,hips,skirt=false){
  const q=new THREE.Quaternion(),e=new THREE.Euler();let w=1;
  const set=(bone,x,y=0,z=0,order='XYZ')=>rig.ease(bone,q.setFromEuler(e.set(x,y,z,order)),w);
  // the legs' own lengths, so feet come to the ground however a body is built
  const hip=rig.at('thigh_l'),knee=rig.at('calf_l'),ankle=rig.at('foot_l'),ok=hip&&knee&&ankle;
  const H=ok?hip.y:0.9,T=ok?hip.distanceTo(knee):0.42,S=ok?knee.distanceTo(ankle):0.42,a=ok?ankle.y:0.08;
  const names=n=>({thigh:'thigh_'+n,calf:'calf_'+n,foot:'foot_'+n,upper:'upperarm_'+n,lower:'lowerarm_'+n}),L=names('l'),R=names('r');   // named once, not every frame
  const leg=(s,up,bend,out=0)=>{const n=s>0?L:R;set(n.thigh,-up,out*s,0,'YXZ');set(n.calf,bend);set(n.foot,up-bend)};
  const sink=m=>{hips.position.y+=(hips.userData.y0-m-hips.position.y)*w};
  const A={
    arm(s,raise,elbow,out=0,into=0){const n=s>0?L:R;set(n.upper,-raise,0,out*s);set(n.lower,-(elbow-0.22),0,into*s)},
    lean(forward,twist=0){set('spine_01',forward*0.5);set('spine_02',forward*0.5,twist*0.5);set('spine_03',0,twist*0.5)},
    head(down,turn=0,tilt=0){set('neck_01',down*0.4,turn*0.4,tilt*0.4);set('head',down*0.6,turn*0.6,tilt*0.6)},
    leg,
    knees(k){if(k<=0)return;leg(1,k*0.6,k*1.2);leg(-1,k*0.6,k*1.2);sink((T+S)*(1-Math.cos(k*0.6)))},
    sit(seat){
      const y=seat+0.085;   // the hip joint over the seat
      // long shins: the thighs slope down to the feet. Short ones: the feet go forward
      if(skirt)return sink(H-y);
      let up=1.5,fwd=0;if(y-a>S)up=Math.acos(clamp((y-a-S)/T,0,1));else fwd=Math.acos(clamp((y-T*Math.cos(up)-a)/S,0,1));
      leg(1,up,up-fwd,0.09);leg(-1,up,up-fwd,0.09);sink(H-y);
    },
    kneel(){if(skirt)return sink(H-0.45);leg(1,1.45,1.45,0.14);leg(-1,0.08,1.66);sink(H-(T+0.09))},
  };
  return (name,t,weight=1)=>{const act=PERSON_ACTS[name];if(!act||weight<=0)return;w=Math.min(1,weight);act.pose(t,A)};
}
