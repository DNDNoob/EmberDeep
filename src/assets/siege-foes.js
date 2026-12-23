// Keep Siege, the later units: shieldbearer, ember shaman, powder sapper, cinder bat, magma slug and maglet, warlord (attackers), archer and
// champion (keep). Each is told apart by its outline. pose(t,{speed,state,attack,fallen}); state 1 is the unit's special moment (the
// shaman healing, the sapper's lit run, the warlord's rally). Feet (or the ground under a flyer) at y=0, meters, facing +z.
import * as THREE from 'three';
import {adaptPose,sway,bob} from '../lib/anim.js';
import {TAU} from '../lib/math.js';
import {EMBER,SOOT,HORN,HIDE,IRON,EMBEREYE,BLUE,PALEBLUE,STEEL,GOLD,FACE,LEATHER,TIMBER,DARK,
  eyes,shiny,turn,tint,plate,part,pivot,soldier,swingAngle,impBody,impEyes,impLeg,impArm} from './siege-kit.js';

const RUST=0x8a4a24,SCRAP=0x6f7480,SCRAPD=0x454952,BONE=0xe8ddc0,PLUM=0x43264f,PLUMD=0x2a1834,POWDER=0x7a5230,HOT=0xff6a14,CRUST=0x2e2422,CRUSTL=0x4a3a34,CRIMSON=0x5e0f18,WHITE=0xe8eef6;

// ---- shieldbearer: a door-sized shield of bolted scrap, horns peeking over it -----------------------------------------------
export function siegeShieldModel(){
  const o={s:1.15,w:1.3,horn:1.25,leg:0.34};
  return soldier('siege-shield',{legY:o.leg,hipX:0.15,shoulderX:0.33,shoulderY:0.34,stride:0.55,lean:0.1,
    extend({torso,arms,all}){
      const shield=pivot(all,0,0,0.38,part('siege-shield:shield',b=>{
        const out=[plate(SCRAP,[[-0.4,0.06],[0.36,0.04],[0.42,0.55],[0.38,0.84],[0.24,0.78],[0.12,0.9],[-0.02,0.8],[-0.18,0.88],[-0.3,0.78],[-0.43,0.82]],0.06)];
        b.box(RUST,-0.17,0.62,0.04,0.4,0.24,0.03,turn(0,0,0.14));b.box(SCRAPD,0.17,0.27,0.04,0.36,0.34,0.03,turn(0,0,-0.1));
        b.box(RUST,-0.2,0.22,0.045,0.26,0.2,0.03,turn(0,0,-0.2));
        b.box(IRON,0,0.45,0.065,0.86,0.075,0.03,turn(0,0,0.04));
        b.ellipsoid(IRON,0.02,0.46,0.08,0.14,0.14,0.08);b.cone(HORN,0.02,0.46,0.2,0.06,0.16,0.06,turn(TAU/4));
        for(const x of [-0.33,-0.17,0.19,0.34])b.ellipsoid(GOLD,x,0.455,0.09,0.028,0.028,0.02);
        for(const [x,y] of [[-0.33,0.71],[-0.02,0.69],[0.3,0.68],[-0.33,0.12],[0.05,0.11],[0.3,0.13]])b.ellipsoid(SCRAPD,x,y,0.055,0.028,0.028,0.02);
        for(const x of [-1,1])b.cone(STEEL,x*0.47,0.5,0,0.045,0.17,0.045,turn(0,0,-x*TAU/4));
        return out;
      },shiny()));
      return (t,speed,state,attack,fallen)=>{
        arms[0].rotation.x=-0.9;shield.position.set(0,bob(t*9,0.03*speed),0.38+Math.sin(attack*Math.PI)*0.16);
        shield.rotation.x=attack*0.12;
      };
    }},
    b=>{impBody(b,o);for(const x of [-1,1])b.ellipsoid(SCRAPD,x*0.3,0.38,0,0.13,0.1,0.13)},
    b=>impEyes(b,o), b=>impLeg(b,o), b=>impArm(b,o),
    b=>{impArm(b,o);b.pipe(TIMBER,[0.03,-0.37,0],[0.03,-0.37,0.3],0.032);b.box(SCRAP,0.03,-0.37,0.34,0.12,0.2,0.12);
      b.cone(HORN,0.03,-0.22,0.34,0.035,0.12,0.035)});
}

// ---- ember shaman: tall pointed hood, long bone mask, robe to the floor, a staff with a live ember ---------------------------
export function siegeShamanModel(){
  return soldier('siege-shaman',{legY:0.34,hipX:0.08,shoulderX:0.2,shoulderY:0.36,stride:0.35,
    extend({arms,all}){
      // the staff stands on its own, held out to the side, so it stays upright
      const staff=pivot(all,0.38,0,0.14,part('siege-shaman:staff',b=>{
        b.pipe(TIMBER,[0,0.04,0],[0,1.3,0],0.028);
        for(const x of [-1,1]){b.pipe(BONE,[0,1.28,0],[x*0.14,1.38,0],0.028);b.cone(BONE,x*0.15,1.49,0,0.03,0.22,0.03,turn(0,0,x*0.25))}
        b.ellipsoid(BONE,0,1.24,0.02,0.055,0.06,0.05);
        b.pipe(HIDE,[0.14,1.37,0],[0.17,1.14,0],0.012);b.ellipsoid(BONE,0.17,1.11,0,0.03,0.045,0.03);
      }));
      const ember=pivot(staff,0,1.47,0,part('siege-shaman:ember',b=>{
        b.ellipsoid(HOT,0,0,0,0.095,0.11,0.095);b.ellipsoid(0xffd060,0,0,0,0.06,0.075,0.11);b.cone(HOT,0,0.14,0,0.055,0.14,0.055);
      },eyes()));
      return (t,speed,state,attack,fallen)=>{
        const cast=Math.max(state?1:0,attack>0?1:0);
        arms[1].rotation.x=-1.0-cast*0.25;arms[1].rotation.z=0.52;
        arms[0].rotation.x=cast?-2.1+sway(t*6,0.2):sway(t*2,0.12);arms[0].rotation.z=-cast*0.35;
        staff.position.y=cast*0.12+bob(t*9,0.03*speed);
        ember.scale.setScalar(1+sway(t*7,0.1)+cast*(0.45+sway(t*11,0.15)));
        staff.rotation.x=-fallen*0.3;
      };
    }},
    b=>{
      const out=[tint(new THREE.CylinderGeometry(0.15,0.29,0.6,9),PLUM,{y:0.02})];
      out.push(tint(new THREE.CylinderGeometry(0.3,0.31,0.07,9),HIDE,{y:-0.27}));
      b.ellipsoid(PLUM,0,0.34,0,0.2,0.14,0.16);
      // the hood: a deep cowl and a tall peak that flops back
      b.ellipsoid(PLUMD,0,0.58,-0.03,0.2,0.2,0.18);b.cone(PLUMD,0,0.86,-0.09,0.15,0.46,0.14,turn(-0.3));
      b.cone(HIDE,0,0.4,0.01,0.25,0.16,0.21);
      // the mask: long, pale, with dark sockets and a tusked chin
      b.ellipsoid(BONE,0,0.57,0.13,0.11,0.145,0.06);b.cone(BONE,0,0.4,0.15,0.055,0.13,0.035,turn(Math.PI));
      for(const x of [-1,1]){b.ellipsoid(DARK,x*0.045,0.6,0.182,0.036,0.03,0.012);b.cone(BONE,x*0.09,0.72,0.13,0.028,0.17,0.025,turn(0,0,-x*0.5))}
      b.box(EMBER,0,0.68,0.187,0.02,0.07,0.01);b.box(DARK,0,0.5,0.19,0.07,0.012,0.008);
      for(const x of [-0.1,0,0.1])b.ellipsoid(BONE,x,0.33-Math.abs(x)*-0.4,0.165,0.028,0.035,0.022);
      return out;
    },
    b=>{for(const x of [-0.045,0.045])b.ellipsoid(EMBEREYE,x,0.597,0.193,0.017,0.015,0.008)},
    b=>{b.pipe(SOOT,[0,0,0],[0,-0.3,0],0.05);b.box(HIDE,0,-0.305,0.05,0.11,0.07,0.18)},
    b=>{b.cone(PLUM,0,-0.14,0,0.09,0.32,0.09);b.ellipsoid(EMBER,0,-0.33,0,0.05,0.05,0.05)},
    b=>{b.cone(PLUM,0,-0.14,0,0.09,0.32,0.09);b.ellipsoid(EMBER,0,-0.33,0,0.05,0.05,0.05)});
}

// ---- powder sapper: a little imp bent under a keg bigger than its head, fuse spitting ----------------------------------------
export function siegeSapperModel(){
  const o={s:0.95,w:0.9,horn:0.55,leg:0.285,head:0.06};
  return soldier('siege-sapper',{legY:o.leg,hipX:0.1,shoulderX:0.23,shoulderY:0.29,stride:0.85,lean:0.22,
    extend({torso,arms}){
      const keg=pivot(torso,0,0.41,-0.31,part('siege-sapper:keg',b=>{
        const out=[tint(new THREE.CylinderGeometry(0.215,0.215,0.18,10),POWDER),
          tint(new THREE.CylinderGeometry(0.175,0.215,0.17,10),POWDER,{y:0.175}),
          tint(new THREE.CylinderGeometry(0.215,0.175,0.17,10),POWDER,{y:-0.175})];
        for(const [y,r] of [[0.19,0.21],[-0.19,0.21],[0.085,0.228],[-0.085,0.228]])out.push(tint(new THREE.CylinderGeometry(r,r,0.035,10),IRON,{y}));
        b.pipe(DARK,[0,0.26,0],[0,0.29,0],0.05);
        b.box(BONE,0,0,-0.222,0.14,0.1,0.012);b.box(EMBER,0,0,-0.232,0.035,0.085,0.008);
        b.pipe(BONE,[0,0.28,0],[0.04,0.38,0.0],0.016);b.pipe(BONE,[0.04,0.38,0],[0.13,0.42,0.02],0.016);b.pipe(BONE,[0.13,0.42,0.02],[0.19,0.49,0.05],0.016);
        // the carrying board between the keg and the imp's back
        b.box(TIMBER,0,-0.17,0.19,0.26,0.09,0.1);b.box(TIMBER,0,0.08,0.19,0.26,0.09,0.1);
        return out;
      }));
      keg.rotation.x=-0.1;
      const spark=pivot(keg,0.2,0.5,0.055,part('siege-sapper:spark',b=>{
        b.ellipsoid(0xffe080,0,0,0,0.04,0.04,0.04);
        for(let i=0;i<6;i++){const a=i/6*TAU;b.cone(i%2?HOT:0xffc040,Math.sin(a)*0.07,Math.cos(a)*0.07,0,0.018,0.09,0.018,turn(0,0,-a))}
      },eyes()));
      return (t,speed,state,attack,fallen)=>{
        // both hands reach back to steady the keg
        arms[0].rotation.x=2.45;arms[1].rotation.x=2.45;arms[0].rotation.z=-0.04;arms[1].rotation.z=0.04;
        spark.scale.setScalar((0.8+Math.abs(Math.sin(t*23))*0.5)*(state?1.7:1)*(1-fallen));spark.rotation.z=t*9;
        keg.scale.setScalar(1+attack*0.3);
      };
    }},
    b=>{impBody(b,o);for(const x of [-1,1])b.box(LEATHER,x*0.11,0.2,0.145,0.04,0.34,0.025,turn(0,0,x*0.25));
      b.box(LEATHER,0,0.56,0.215,0.3,0.04,0.02);for(const x of [-0.065,0.065])b.pipe(GOLD,[x,0.475,0.21],[x,0.475,0.232],0.048)},
    b=>{for(const x of [-0.065,0.065])b.ellipsoid(EMBEREYE,x,0.475,0.234,0.034,0.034,0.01)},
    b=>impLeg(b,o), b=>impArm(b,o), b=>impArm(b,o));
}

// ---- cinder bat: flies, wide scalloped wings, big ears -----------------------------------------------------------------------
export function siegeBatModel(){
  const root=new THREE.Group(),all=new THREE.Group();root.add(all);
  const body=pivot(all,0,1.28,0,part('siege-bat:body',b=>{
    b.ellipsoid(CRUST,0,0,0,0.15,0.19,0.13);b.ellipsoid(EMBER,0,-0.02,0.06,0.105,0.13,0.09);
    b.ellipsoid(CRUST,0,0.2,0.05,0.13,0.12,0.11);
    for(const x of [-1,1]){
      b.cone(CRUST,x*0.11,0.39,0.02,0.065,0.25,0.035,turn(0,0,-x*0.4));b.cone(EMBER,x*0.11,0.37,0.043,0.035,0.17,0.02,turn(0,0,-x*0.4));
      b.cone(BONE,x*0.035,0.11,0.15,0.016,0.075,0.016,turn(Math.PI));
      b.pipe(CRUSTL,[x*0.06,-0.14,0],[x*0.09,-0.27,0.03],0.025);
      for(const k of [-0.025,0.025])b.cone(BONE,x*0.09+k,-0.3,0.045,0.012,0.06,0.012,turn(Math.PI-0.4));
    }
    b.pipe(CRUST,[0,-0.14,-0.06],[0,-0.3,-0.22],0.025);
  }));
  body.add(part('siege-bat:glow',b=>{
    for(const x of [-0.055,0.055])b.ellipsoid(EMBEREYE,x,0.225,0.148,0.033,0.025,0.015);
    b.box(HOT,0,0.02,0.15,0.018,0.11,0.008);b.box(HOT,-0.035,-0.05,0.14,0.06,0.016,0.008,turn(0,0,0.6));b.box(HOT,0.04,0.03,0.142,0.06,0.016,0.008,turn(0,0,0.7));
    b.ellipsoid(HOT,0,-0.34,-0.26,0.045,0.055,0.045);
  },eyes()));
  const wings=[-1,1].map(s=>pivot(body,s*0.11,0.07,-0.03,part('siege-bat:wing'+s,b=>{
    const P=(x,y)=>[s*x,y];
    const out=[plate(0x8a2416,[P(0,0.04),P(0.3,0.3),P(0.76,0.26),P(0.66,0.04),P(0.6,-0.2),P(0.47,-0.05),P(0.36,-0.27),P(0.22,-0.08),P(0.1,-0.21),P(0,-0.09)],0.014)];
    b.pipe(CRUST,[0,0.03,0],[s*0.3,0.29,0],0.032);b.pipe(CRUST,[s*0.3,0.29,0],[s*0.76,0.26,0],0.024);
    for(const [x,y] of [[0.6,-0.2],[0.36,-0.27]])b.pipe(CRUST,[s*0.3,0.29,0],[s*x,y,0],0.014);
    b.cone(BONE,s*0.31,0.36,0,0.022,0.11,0.022);
    return out;
  })));
  root.userData.pose=(t,speed=0,state=0,attack=0,fallen=0)=>{
    const flap=Math.sin(t*(11+speed*4))*(1-fallen);
    wings.forEach((w,i)=>{const s=i?1:-1;w.rotation.set(-0.3,s*(0.15-flap*0.25),s*(flap*0.6+0.08-fallen*1.1))});
    body.position.y=1.28-flap*0.06+sway(t*2,0.05)-Math.sin(attack*Math.PI)*0.25-fallen*1.1;
    body.position.z=Math.sin(attack*Math.PI)*0.2;
    body.rotation.x=0.12*speed+attack*0.4-fallen*1.2;
  };
  return adaptPose(root,['speed','state','attack','fallen']);
}

// ---- magma slug: a low crust of black rock over a molten body; maglet, the lump it breaks into --------------------------------
const rock=(b,out,x,y,z,sx,sy,sz,i)=>out.push(tint(new THREE.DodecahedronGeometry(1,0).scale(sx,sy,sz),i%2?CRUSTL:CRUST,{x,y,z,q:turn(i*0.7,i*1.9,i*0.4)}));
function segment(key,r,h,len,spikes){
  const g=new THREE.Group();
  g.add(part(key+':core',b=>{b.ellipsoid(HOT,0,h*0.55,0,r*0.9,h*0.55,len);b.ellipsoid(0xc4300c,0,h*0.2,0,r,h*0.2,len*1.05)},eyes()));
  g.add(part(key+':crust',b=>{
    const out=[];
    rock(b,out,0,h*1.01,0,r*0.5,h*0.3,len*0.55,1);
    [[-0.66,0.82,0.45],[0.68,0.8,-0.45],[-0.66,0.76,-0.56],[0.64,0.78,0.55],[-0.95,0.34,0.02],[0.96,0.36,0.08]].forEach(([x,y,z],i)=>rock(b,out,x*r,y*h,z*len,r*0.47,h*0.33,len*0.5,i));
    if(spikes){b.cone(CRUST,0,h*1.36,-len*0.1,r*0.2,h*0.55,r*0.2,turn(-0.4));}
    return out;
  }));
  return g;
}
export function siegeMagmaModel(){
  const root=new THREE.Group(),all=new THREE.Group();root.add(all);
  const tail=segment('siege-magma-tail',0.21,0.25,0.21,true),mid=segment('siege-magma-mid',0.33,0.43,0.29,true),front=segment('siege-magma-front',0.27,0.36,0.23,false);
  tail.position.z=-0.43;front.position.z=0.34;all.add(tail,mid,front);
  const head=pivot(front,0,0.29,0.14,part('siege-magma:head',b=>{
    const out=[];
    rock(b,out,0,0.1,0.03,0.18,0.15,0.16,2);rock(b,out,0,0.22,0.02,0.15,0.07,0.14,3);
    for(const x of [-1,1]){b.pipe(CRUSTL,[x*0.08,0.2,0.06],[x*0.17,0.46,0.11],0.035);b.ellipsoid(CRUST,x*0.175,0.485,0.11,0.07,0.07,0.065)}
    return out;
  }));
  head.add(part('siege-magma:face',b=>{
    for(const x of [-1,1])b.ellipsoid(EMBEREYE,x*0.175,0.49,0.165,0.042,0.042,0.025);
    b.ellipsoid(HOT,0,0.06,0.18,0.095,0.045,0.035);b.box(0xffd060,0,0.06,0.21,0.11,0.018,0.012);
  },eyes()));
  root.userData.pose=(t,speed=0,state=0,attack=0,fallen=0)=>{
    const ph=t*5;
    [front,mid,tail].forEach((s,i)=>{s.scale.set(1,1+Math.sin(ph-i*1.4)*0.09*(0.3+speed),1-Math.sin(ph-i*1.4)*0.07*speed)});
    front.position.z=0.34+Math.sin(ph)*0.035*speed;tail.position.z=-0.43-Math.sin(ph-2)*0.035*speed;
    head.position.z=0.14+Math.sin(attack*Math.PI)*0.16;head.rotation.x=sway(t*1.7,0.06)+Math.sin(attack*Math.PI)*0.5;
    all.scale.set(1+fallen*0.3,1-fallen*0.75,1+fallen*0.3);
  };
  return adaptPose(root,['speed','state','attack','fallen']);
}
export function siegeMagletModel(){
  const root=new THREE.Group(),all=new THREE.Group();root.add(all);
  all.add(segment('siege-maglet',0.17,0.25,0.18,false));
  const face=pivot(all,0,0.14,0.13,part('siege-maglet:head',b=>{
    for(const x of [-1,1]){b.pipe(CRUSTL,[x*0.05,0.08,0],[x*0.11,0.27,0.05],0.024);b.ellipsoid(CRUST,x*0.115,0.29,0.05,0.048,0.048,0.045)}
    b.ellipsoid(CRUST,0,0.04,0.06,0.11,0.08,0.06);
  }));
  face.add(part('siege-maglet:face',b=>{for(const x of [-1,1])b.ellipsoid(EMBEREYE,x*0.115,0.292,0.09,0.03,0.03,0.018);b.ellipsoid(HOT,0,0.03,0.115,0.055,0.025,0.015)},eyes()));
  root.userData.pose=(t,speed=0,state=0,attack=0,fallen=0)=>{
    const hop=Math.abs(Math.sin(t*8));
    all.position.y=hop*0.14*speed*(1-fallen);all.position.z=Math.sin(attack*Math.PI)*0.18;
    all.scale.set(1+(1-hop)*0.1*speed+fallen*0.3,1+hop*0.12*speed-fallen*0.7,1+fallen*0.3);
  };
  return adaptPose(root,['speed','state','attack','fallen']);
}

// ---- warlord: a mountain of an imp in a horned helm, a ragged cape and a two-bitted axe ---------------------------------------
export function siegeWarlordModel(){
  return soldier('siege-warlord',{legY:0.62,hipX:0.21,shoulderX:0.47,shoulderY:0.54,stride:0.45,lean:0.06,
    extend({torso,arms}){
      const cape=pivot(torso,0,0.66,-0.26,part('siege-warlord:cape',()=>[
        plate(CRIMSON,[[-0.34,0],[0.34,0],[0.56,-1.02],[0.4,-0.9],[0.24,-1.14],[0.06,-0.94],[-0.12,-1.16],[-0.3,-0.94],[-0.44,-1.1],[-0.56,-0.98]],0.035)]));
      const axe=pivot(arms[1],0.03,-0.56,0,part('siege-warlord:axe',b=>{
        b.pipe(TIMBER,[0,-0.3,0],[0,0.98,0],0.045);b.ellipsoid(GOLD,0,-0.33,0,0.065,0.065,0.065);
        for(const y of [-0.06,0.08])b.pipe(HIDE,[0,y,0],[0,y+0.08,0],0.055);
        b.box(IRON,0,0.8,0,0.14,0.26,0.1);b.cone(STEEL,0,1.1,0,0.05,0.22,0.05);
        const out=[];
        for(const s of [-1,1]){
          out.push(plate(SCRAPD,[[s*0.05,0.9],[s*0.26,1.08],[s*0.38,0.95],[s*0.42,0.8],[s*0.38,0.65],[s*0.26,0.52],[s*0.05,0.7]],0.05));
          out.push(plate(STEEL,[[s*0.26,1.08],[s*0.38,0.95],[s*0.42,0.8],[s*0.38,0.65],[s*0.26,0.52],[s*0.33,0.68],[s*0.35,0.8],[s*0.33,0.92]],0.056));
        }
        return out;
      },shiny()));
      axe.rotation.order='YXZ';
      return (t,speed,state,attack,fallen,swing)=>{
        if(!(attack>0))arms[1].rotation.x=-0.45+swing*0.2;
        arms[1].rotation.z=0.16;arms[0].rotation.z=state?-0.9:-0.14;if(state)arms[0].rotation.x=-2.4;
        axe.rotation.set(swingAngle(attack,0.3)-arms[1].rotation.x-0.06,0.35,attack>0?0:-0.12);
        cape.rotation.x=0.1+speed*0.28+sway(t*3,0.05)-fallen*0.25;
      };
    }},
    b=>{
      b.ellipsoid(EMBER,0,0.34,0,0.37,0.36,0.25);b.ellipsoid(SOOT,0,0.04,0,0.29,0.15,0.21);
      b.ellipsoid(IRON,0,0.38,0.08,0.32,0.27,0.21);
      // a gold flame riveted to the breastplate
      for(const [x,y,h] of [[0,0.42,0.22],[-0.08,0.37,0.14],[0.08,0.37,0.14]])b.cone(GOLD,x,y,0.29,0.05,h,0.025);
      b.box(GOLD,0,0.29,0.285,0.24,0.05,0.035);
      b.box(LEATHER,0,0.07,0,0.6,0.11,0.44);b.ellipsoid(BONE,0,0.07,0.23,0.09,0.09,0.06);
      for(const x of [-0.035,0.035])b.ellipsoid(DARK,x,0.085,0.285,0.022,0.022,0.012);
      b.box(HIDE,0,-0.1,0.19,0.24,0.28,0.04);
      for(const s of [-1,1]){
        b.ellipsoid(IRON,s*0.43,0.62,0,0.22,0.17,0.22);b.ellipsoid(GOLD,s*0.45,0.56,0,0.21,0.06,0.215);
        for(const [x,z,a] of [[0.45,0,0.35],[0.55,-0.08,0.8],[0.55,0.1,0.8]])b.cone(HORN,s*x,0.81,z,0.05,0.24,0.05,turn(0,0,-s*a));
      }
      // head and horned helm
      b.ellipsoid(EMBER,0,0.83,0.08,0.16,0.14,0.15);b.ellipsoid(SOOT,0,0.73,0.19,0.11,0.06,0.07);
      for(const x of [-0.07,0.07])b.cone(BONE,x,0.77,0.25,0.025,0.1,0.025);
      b.ellipsoid(SCRAPD,0,0.93,0.06,0.19,0.13,0.18);b.box(SCRAPD,0,0.9,0.2,0.34,0.07,0.07);b.box(SCRAPD,0,0.85,0.23,0.035,0.1,0.04);
      b.box(GOLD,0,1.02,0.14,0.05,0.09,0.1);
      for(const s of [-1,1]){
        b.pipe(HORN,[s*0.15,0.94,0.05],[s*0.35,0.99,0.05],0.065);b.pipe(HORN,[s*0.34,0.985,0.05],[s*0.47,1.12,0.05],0.048);
        b.cone(HORN,s*0.51,1.24,0.05,0.045,0.24,0.045,turn(0,0,-s*0.28));
        b.pipe(GOLD,[s*0.19,0.95,0.05],[s*0.23,0.96,0.05],0.076);
      }
      return [];
    },
    b=>{for(const x of [-0.075,0.075])b.ellipsoid(EMBEREYE,x,0.85,0.228,0.045,0.02,0.018)},
    b=>{b.pipe(SOOT,[0,0.02,0],[0,-0.54,0],0.13);b.box(IRON,0,-0.36,0.05,0.22,0.24,0.18);b.box(DARK,0,-0.56,0.07,0.27,0.13,0.36)},
    b=>{b.pipe(EMBER,[0,0,0],[0,-0.52,0.02],0.11);b.pipe(IRON,[0,-0.28,0.01],[0,-0.48,0.02],0.135);b.ellipsoid(SOOT,0,-0.56,0.02,0.125,0.125,0.125)},
    b=>{b.pipe(EMBER,[0,0,0],[0,-0.52,0.02],0.11);b.pipe(IRON,[0,-0.28,0.01],[0,-0.48,0.02],0.135);b.ellipsoid(SOOT,0.02,-0.56,0.02,0.125,0.125,0.125)});
}

// ---- keep archer: hooded, a long feather, a quiver over the shoulder and a tall bow -------------------------------------------
export function siegeArcherModel(){
  let drawn,loose;
  return soldier('siege-archer',{legY:0.46,hipX:0.095,shoulderX:0.22,shoulderY:0.36,stride:0.65,
    extend({torso,arms}){
      const bow=pivot(arms[0],-0.03,-0.39,0.05);
      const limbs=[[0,0.52,-0.12],[0,0.42,0.0],[0,0.25,0.085],[0,0.08,0.05],[0,-0.08,0.05],[0,-0.22,0.075],[0,-0.32,0.02],[0,-0.38,-0.08]];
      bow.add(part('siege-archer:bow',b=>{
        for(let i=1;i<limbs.length;i++)b.pipe(i===4?LEATHER:0xc08a44,limbs[i-1],limbs[i],i===1||i===7?0.022:0.032);
        b.ellipsoid(GOLD,0,0.52,-0.12,0.032,0.032,0.032);b.ellipsoid(GOLD,0,-0.38,-0.08,0.032,0.032,0.032);
      }));
      loose=part('siege-archer:string',b=>b.pipe(WHITE,[0,0.51,-0.12],[0,-0.37,-0.08],0.007));
      drawn=part('siege-archer:drawn',b=>{
        b.pipe(WHITE,[0,0.51,-0.12],[0,0,-0.4],0.007);b.pipe(WHITE,[0,0,-0.4],[0,-0.37,-0.08],0.007);
        b.pipe(TIMBER,[0,0,-0.4],[0,0,0.22],0.012);b.cone(STEEL,0,0,0.27,0.032,0.11,0.032,turn(TAU/4));
        b.box(PALEBLUE,0,0,-0.34,0.008,0.07,0.11);
      });
      bow.add(loose,drawn);
      return (t,speed,state,attack,fallen,swing)=>{
        const aim=attack>0?Math.min(1,attack*4):0,pull=attack>0&&attack<0.75;
        arms[0].rotation.x=-0.45+swing*-0.2-aim*1.12;arms[0].rotation.z=-0.22+aim*0.14;
        arms[1].rotation.x=aim?-aim*(pull?1.45:1.9):swing*0.8;arms[1].rotation.z=aim*(pull?-0.45:0);
        // upright in the hand, canted while carried so the curve shows from the front
        bow.rotation.set(-arms[0].rotation.x,-0.7*(1-aim),-0.2*(1-aim));
        drawn.visible=pull;loose.visible=!pull;
        torso.rotation.y=-aim*0.18;
      };
    }},
    b=>{
      b.box(BLUE,0,0.2,0,0.3,0.4,0.2);b.box(LEATHER,0,0.01,0,0.32,0.07,0.22);b.box(LEATHER,0,0.23,0.11,0.05,0.42,0.02,turn(0,0,-0.6));
      const out=[tint(new THREE.CylinderGeometry(0.17,0.21,0.16,8),BLUE,{y:-0.04})];
      b.ellipsoid(FACE,0,0.53,0.02,0.105,0.115,0.105);
      // the hood and its feather
      b.ellipsoid(BLUE,0,0.58,-0.035,0.14,0.14,0.13);b.cone(BLUE,0,0.71,-0.04,0.12,0.2,0.12,turn(-0.35));
      b.box(BLUE,0,0.615,0.09,0.2,0.04,0.07);
      b.pipe(GOLD,[0.09,0.65,0.0],[0.17,0.86,-0.1],0.012);out.push(plate(0xf2c14a,[[0,0],[0.07,0.1],[0.09,0.27],[0.01,0.2]],0.018,{x:0.14,y:0.76,z:-0.07}));
      // the quiver, leaning over the shoulder
      b.pipe(LEATHER,[-0.04,0.07,-0.17],[0.19,0.5,-0.17],0.08);b.pipe(GOLD,[0.17,0.46,-0.17],[0.2,0.52,-0.17],0.088);
      for(const [dx,dz] of [[-0.06,0],[0.01,-0.035],[0.07,0.02]]){
        b.pipe(TIMBER,[0.19+dx*0.5,0.5,-0.17+dz],[0.31+dx,0.74,-0.17+dz],0.011);
        b.box(WHITE,0.32+dx,0.76,-0.17+dz,0.06,0.11,0.014,turn(0,0,-0.47));
      }
      return out;
    },
    b=>{for(const x of [-0.04,0.04])b.ellipsoid(0x26364f,x,0.545,0.12,0.015,0.018,0.008)},
    b=>{b.pipe(0x2d3346,[0,0,0],[0,-0.4,0],0.06);b.box(LEATHER,0,-0.42,0.04,0.13,0.09,0.2)},
    b=>{b.pipe(BLUE,[0,0,0],[0,-0.36,0.04],0.055);b.pipe(LEATHER,[0,-0.24,0.027],[0,-0.34,0.038],0.065);b.ellipsoid(FACE,0,-0.39,0.05,0.05,0.05,0.05)},
    b=>{b.pipe(BLUE,[0,0,0],[0,-0.36,0.04],0.055);b.ellipsoid(FACE,0,-0.39,0.05,0.05,0.05,0.05)});
}

// ---- champion: tall plate armor, a swept plume and a greatsword ---------------------------------------------------------------
export function siegeChampionModel(){
  return soldier('siege-champion',{legY:0.64,hipX:0.15,shoulderX:0.36,shoulderY:0.52,stride:0.5,
    extend({torso,arms}){
      const sword=pivot(arms[1],0.02,-0.47,0.01,part('siege-champion:sword',b=>{
        b.pipe(LEATHER,[0,-0.2,0],[0,0.12,0],0.032);b.ellipsoid(GOLD,0,-0.23,0,0.055,0.055,0.055);
        b.box(GOLD,0,0.14,0,0.4,0.06,0.09);for(const x of [-0.21,0.21])b.ellipsoid(GOLD,x,0.14,0,0.045,0.06,0.055);
        const out=[plate(0xdfe6ee,[[-0.075,0.16],[0.075,0.16],[0.065,1.06],[0,1.22],[-0.065,1.06]],0.028)];
        b.box(PALEBLUE,0,0.62,0,0.024,0.86,0.036);
        return out;
      },shiny()));
      return (t,speed,state,attack,fallen,swing)=>{
        if(!(attack>0))arms[1].rotation.x=-0.55+swing*0.2;
        arms[1].rotation.z=0.17;arms[0].rotation.z=-0.16;
        sword.rotation.set(swingAngle(attack,0.3)-arms[1].rotation.x,0,attack>0?0:-0.16);
        // the cleave sweeps across as it comes down
        torso.rotation.y=attack>0?(attack<0.55?0.55*(attack/0.55):0.55-1.2*((attack-0.55)/0.45)):0;
      };
    }},
    b=>{
      b.ellipsoid(STEEL,0,0.36,0,0.27,0.29,0.19);b.box(STEEL,0,0.14,0,0.36,0.24,0.25);
      b.box(LEATHER,0,0.04,0,0.42,0.08,0.3);b.box(GOLD,0,0.04,0.155,0.09,0.09,0.02);
      b.box(BLUE,0,-0.17,0.15,0.22,0.38,0.035);b.box(BLUE,0,-0.17,-0.15,0.3,0.38,0.035);b.box(GOLD,0,-0.34,0.172,0.22,0.035,0.012);
      b.box(BLUE,0,0.3,0.19,0.22,0.34,0.02);
      // the keep tower on the chest
      b.box(GOLD,0,0.29,0.205,0.09,0.15,0.012);for(const x of [-0.047,0,0.047])b.box(GOLD,x,0.385,0.205,0.028,0.045,0.012);b.box(GOLD,0,0.21,0.205,0.14,0.028,0.012);
      for(const s of [-1,1]){
        b.ellipsoid(STEEL,s*0.36,0.6,0,0.18,0.13,0.18);b.ellipsoid(GOLD,s*0.38,0.545,0,0.17,0.04,0.175);b.ellipsoid(STEEL,s*0.4,0.49,0,0.14,0.08,0.15);
      }
      b.pipe(STEEL,[0,0.6,0],[0,0.72,0],0.085);
      const out=[tint(new THREE.CylinderGeometry(0.135,0.145,0.24,10),STEEL,{y:0.8,z:0.01})];
      b.ellipsoid(STEEL,0,0.92,0.01,0.137,0.08,0.137);b.box(DARK,0,0.83,0.15,0.2,0.034,0.02);b.box(GOLD,0,0.79,0.155,0.028,0.18,0.02);b.box(GOLD,0,0.87,0.145,0.25,0.03,0.025);
      b.pipe(GOLD,[0,0.96,0.02],[0,1.05,0.0],0.035);
      // the plume rises and sweeps back
      for(const [y,z,r] of [[1.09,0.01,0.075],[1.18,-0.04,0.1],[1.21,-0.14,0.105],[1.16,-0.24,0.092],[1.07,-0.31,0.076],[0.96,-0.34,0.056],[0.87,-0.345,0.036]])
        b.ellipsoid(PALEBLUE,0,y,z,r*0.65,r,r);
      return out;
    },
    b=>{for(const x of [-0.055,0.055])b.ellipsoid(0x9fd4ff,x,0.83,0.163,0.022,0.012,0.006)},
    b=>{b.pipe(SCRAPD,[0,0,0],[0,-0.56,0],0.09);b.pipe(STEEL,[0,-0.3,0.01],[0,-0.55,0.01],0.105);b.ellipsoid(GOLD,0,-0.28,0.07,0.07,0.07,0.06);b.box(STEEL,0,-0.585,0.06,0.18,0.11,0.29)},
    b=>{b.pipe(SCRAPD,[0,0,0],[0,-0.44,0.01],0.075);b.pipe(STEEL,[0,-0.24,0],[0,-0.42,0.01],0.095);b.ellipsoid(SCRAP,0,-0.47,0.01,0.09,0.09,0.09)},
    b=>{b.pipe(SCRAPD,[0,0,0],[0,-0.44,0.01],0.075);b.pipe(STEEL,[0,-0.24,0],[0,-0.42,0.01],0.095);b.ellipsoid(SCRAP,0.02,-0.47,0.01,0.09,0.09,0.09)});
}
