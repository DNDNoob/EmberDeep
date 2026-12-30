// What the second street's big games look like: the bull, the cannon, tug of war, the log, the tightrope, the greased pole and the bumper cars.
// Same shape as stage-aim.js: {draw(G,t,dt), cam(G,c,t), body?(G), enter?(G)}, in the stand's own space (x across, z toward the player).
import * as THREE from 'three';
import {clamp,lerp,ease,smoothstep} from '../lib/math.js';
import {glow} from '../lib/materials.js';
import {RED,GOLD,BLUE,GREEN,PURPLE,PINK} from '../assets/carnival-kit.js';
import {gloveModel} from '../assets/carnival-booths.js';
import {bullModel,cannonModel,landingModel,skyHoopModel,windsockModel,tugPitModel,logPondModel,wireWalkModel,balancePoleModel,pigeonModel,greasedPoleModel,greaseModel,bumperArenaModel,bumperCarModel} from '../assets/carnival-yard.js';
import {carnivalPersonModel} from '../assets/carnival-people.js';
import {BULL,CANNON,cannon,ROPE,POLE,BUMP} from './rules-yard.js';

const place=(root,m,x=0,y=0,z=0)=>{m.position.set(x,y,z);root.add(m);return m};
const gloves=(root,o={},second=o)=>[-1,1].map(s=>{const g=place(root,gloveModel(s<0?o:second));g.scale.x=-s;g.visible=false;return g});
const person=(root,o,x,y,z,ry=0)=>{const m=place(root,carnivalPersonModel(o),x,y,z);m.rotation.y=ry;m.userData.noAO=true;return m};

// arms and backs of your own avatar, seen from outside (the shapes of src/emotes.js)
const HELD={turn:0,lean:0,bend:0,crouch:0,lift:0,legs:[0,0],bare:true},WHOOP=t=>({...HELD,lift:0.05*Math.abs(Math.sin(t*6)),L:[0.02,0.5,-0.2],R:[0.02,0.5,0.2]}),FLAT={...HELD,L:[0.05,0.42,-0.24],R:[0.05,0.42,0.24]},DRIVE=(s,dizzy)=>({...HELD,crouch:0.75,bend:0.05,lean:dizzy?0.2*Math.sin(dizzy*20):0,L:[0.24,0.14+0.05*s,-0.08],R:[0.24,0.14-0.05*s,0.08]});
const TIP=new THREE.Quaternion(),TURN=new THREE.Euler();
export function bullStage(root){
  const Z=-2.55,bull=place(root,bullModel(),0,0,Z),{saddle,tilt}=bull.userData,hands=gloves(tilt,{},{pose:'open'}),v=new THREE.Vector3();let yaw=0,roll=0,pitch=0;
  const base=G=>Math.PI+(G?G.spin:0);
  return {
    enter(){roll=pitch=0},
    draw(G,t,dt){
      let dip=0,side=0,r=0,p=0;const b=G?.buck;
      if(b){const u=clamp(b.t/BULL.tell,0,1),k=b.t>BULL.tell?Math.sin(clamp((b.t-BULL.tell)/BULL.buck,0,1)*Math.PI):0;side=b.d[0];dip=(b.d[1]>0?-0.8:1)*smoothstep(0,0.45,u)*(1-k);r=-b.d[0]*0.5*k;p=b.d[1]*0.55*k}
      else if(!G){r=Math.sin(t*0.9)*0.06;p=Math.sin(t*1.3)*0.05}
      const q=Math.min(1,dt*22);roll+=(r-roll)*q;pitch+=(p-pitch)*q;yaw=base(G)+(G?0:Math.sin(t*0.3)*0.7);
      bull.userData.pose(t,yaw,pitch+(G?.phase==='ride'?Math.sin(t*7)*0.04:0),roll,dip,side);
      const on=!!G&&G.phase!=='done'&&G.phase!=='fall';hands.forEach((g,i)=>{g.visible=on;if(!on)return;if(i){g.position.set(0.42+0.25*G.x,1.35+0.1*Math.sin(t*5),-0.42);g.rotation.set(-0.3,0,-0.5-G.x*0.5)}else{g.position.set(-0.03,0.8,-0.2);g.rotation.set(-1.0,0,0)}});
    },
    body(G){return {x:G.x*0.3,y:G.phase==='fall'?0.2:0.7,z:Z}},
    /** A friend on the same bull, up by its neck: their feet into p, the way they lean into q (facing -z). */
    behind(lean,back,p,q){saddle.updateWorldMatrix(true,false);saddle.getWorldQuaternion(q);q.multiply(TIP.setFromEuler(TURN.set(back*0.4,0,-lean*0.5)));p.set(0,-0.62,-0.62);return saddle.localToWorld(p)},
    cam(G,c){
      const Y=yaw,f=[-Math.sin(Y),-Math.cos(Y)],s=[Math.cos(Y),-Math.sin(Y)],fall=G.phase==='fall'||G.phase==='done'&&G.tickets<10?ease(Math.min(1,(G.ft??2)/0.55)):0,d=Math.hypot(G.x,G.z)||1;
      saddle.getWorldPosition(v);const up=v.y;const ox=G.x*0.42+(G.x/d)*1.3*fall,oz=G.z*0.42+(G.z/d)*1.3*fall;   // where your body has got to, over the saddle
      c.p.set(s[0]*ox-f[0]*oz,lerp(up+0.78-0.18*Math.hypot(G.x,G.z)-pitch*0.1,0.55,fall),Z+s[1]*ox-f[1]*oz);
      c.look.set(c.p.x+f[0]*4,lerp(c.p.y-0.85+pitch*2.4-G.z*0.9,3.2,fall),c.p.z+f[1]*4);c.roll=-G.x*0.55+roll*0.7-fall*Math.sign(G.x||1)*0.9;c.fov=80;
    },
  };
}

export function cannonStage(root,{self}){
  const gun=place(root,cannonModel()),marks=CANNON.targets.map(q=>place(root,landingModel(q.id),0,0,q.z)),hoops=[0,1,2].map(i=>place(root,skyHoopModel(),i*3-3,6,-12-i*4)),sock=place(root,windsockModel(),2.1,0,-6.4);
  const you=self(root),hands=gloves(root,{pose:'open'}),dots=Array.from({length:16},()=>{const m=new THREE.Mesh(new THREE.SphereGeometry(0.07,8,6),glow({color:0xffe070,transparent:true,opacity:0.8,unique:true,fog:false}));m.visible=false;root.add(m);return m});
  const idle=CANNON.targets.map((q,i)=>[0,3.6,-1.5][i]);marks.forEach((m,i)=>{m.position.x=idle[i]});let kick=0,cloud=0;
  const puffs=Array.from({length:14},(_,i)=>{const m=new THREE.Mesh(new THREE.SphereGeometry(0.3,8,6),glow({color:0xe8e0d8,transparent:true,opacity:0.7,depthWrite:false,unique:true}));m.visible=false;m.userData.d=[Math.sin(i*2.4)*0.6,Math.cos(i*1.7)*0.5,(i%5)*0.25];root.add(m);return m}),fwd=new THREE.Vector3();
  return {
    enter(G){marks.forEach((m,i)=>{m.position.x=G.targets[i].x});kick=0;cloud=0},
    draw(G,t,dt){
      kick=Math.max(0,kick-dt*2.5);cloud=Math.max(0,cloud-dt*0.8);if(G?.phase==='fly'&&G.ft<dt*1.5){kick=1;cloud=1;const a=cannon.aim(G);puffs.forEach(p=>{p.userData.o=[a.x,a.y,a.z]})}
      gun.userData.pose(t,G?G.yaw:Math.sin(t*0.2)*0.3,G?G.pitch:0.7,kick,G?.phase==='fuse'?G.ft/CANNON.fuse:0);sock.userData.pose(t,G?G.wind:Math.sin(t*0.3));
      puffs.forEach(p=>{p.visible=cloud>0;if(cloud<=0)return;const k=1-cloud,o=p.userData.o||[0,2,-3],d=p.userData.d;p.position.set(o[0]+d[0]*k*3,o[1]+d[1]*k*2+k,o[2]-d[2]*3*k);p.scale.setScalar(0.5+k*3);p.material.opacity=0.65*cloud});
      hoops.forEach((h,i)=>{const q=G?.hoops[i];h.visible=!!G&&!q.got;if(q){h.position.set(q.x,q.y,q.z);h.rotation.z=t*0.5}});
      const show=!!G&&G.phase==='load';dots.forEach((d,i)=>{d.visible=show;if(!show)return;const a=cannon.aim(G),v=lerp(...CANNON.v,G.powder),s=0.16*(i+1);d.position.set(a.x+Math.sin(G.yaw)*Math.cos(G.pitch)*v*s,a.y+Math.sin(G.pitch)*v*s-CANNON.g*s*s/2,a.z-Math.cos(G.yaw)*Math.cos(G.pitch)*v*s);d.visible=d.position.y>0;d.scale.setScalar(1.2-i*0.045)});
      const fly=!!G&&G.phase==='fly';hands.forEach((g,i)=>{g.visible=fly;if(!fly)return;const b=G.b;fwd.set(b.vx,b.vy,b.vz).normalize();g.position.set(b.x+fwd.x*0.72+(i?0.3:-0.3),b.y+fwd.y*0.72-0.2+Math.sin(t*22+i*2)*0.014,b.z+fwd.z*0.72);g.rotation.set(-1.25+fwd.y*0.7,-Math.atan2(fwd.x,-fwd.z),(i?-1:1)*0.15,'YXZ')});
      const down=!!G&&(G.phase==='land'||G.phase==='done')&&!!G.b;if(!down)you.hide();else{const good=G.last.id!=='dirt',hop=good?Math.abs(Math.sin(G.ft*5))*Math.exp(-G.ft*1.6)*0.9:0,h={net:0.62,pool:0.1,cup:0.5,dirt:0.12}[G.last.id];you.at(t,G.b.x,h+hop,G.b.z,good?Math.PI:0,{act:good?WHOOP(t):FLAT,tip:good?0:-1.45})}
    },
    body(G){return G.b?{x:G.b.x,y:Math.max(0,G.b.y-0.8),z:G.b.z}:{x:0,y:0,z:0.6}},
    cam(G,c,t){
      const sx=Math.sin(G.yaw),cz=Math.cos(G.yaw);
      if(G.phase==='fly'){const b=G.b,n=Math.hypot(b.vx,b.vy,b.vz);c.p.set(b.x,b.y,b.z);c.look.set(b.x+b.vx/n*6,b.y+b.vy/n*6-0.4,b.z+b.vz/n*6);c.roll=-b.vx*0.04;c.fov=88;return}
      if(G.phase==='land'||G.phase==='done'&&G.b){const b=G.b;c.p.set(b.x+1.2,2.3,b.z+4.8);c.look.set(b.x,0.8,b.z);c.fov=62;return}
      if(G.phase==='fuse'){const k=ease(Math.min(1,G.ft/0.5)),a=cannon.aim(G);c.p.set(lerp(-sx*3.6,a.x*0.55,k),lerp(3.5,1.6+(a.y-1.6)*0.55,k),lerp(-1.7+cz*3.9,-1.7+(a.z+1.7)*0.55,k));c.look.set(a.x*8,1.6+(a.y-1.6)*8,-1.7+(a.z+1.7)*8);c.fov=lerp(68,62,k);c.p.x+=Math.sin(t*60)*0.008*k;return}
      c.p.set(-sx*3.6,3.5+(G.pitch-0.7)*-0.5,-1.7+cz*3.9);c.look.set(sx*14,3.2+(G.pitch-0.7)*6,-1.7-cz*14);c.fov=68;
    },
  };
}

export function tugStage(root){
  const pit=place(root,tugPitModel()),z0=pit.userData.z0,man=person(root,{role:'strong',seed:1},0,0.05,z0-2.7),hands=gloves(root,{pose:'cup'}),hold=[-1,1].map(s=>{const f=new THREE.Vector3(0.8,0.42,-0.42).normalize(),x=new THREE.Vector3(0,0,-1).addScaledVector(f,f.z).normalize(),q=new THREE.Quaternion().setFromRotationMatrix(new THREE.Matrix4().makeBasis(x,f,x.clone().cross(f)));return s<0?q:q.set(q.x,-q.y,-q.z,q.w)});let lean=0,y=0;
  return {
    enter(){y=0},
    draw(G,t,dt){
      const p=G?G.p:Math.sin(t*0.4)*0.05,heave=G?.phase==='pull'&&G.mode==='heave',tell=!!G?.tell,ended=G&&(G.phase==='end'||G.phase==='done');pit.userData.pose(t,p);
      // he goes red and leans back when he heaves, and folds in half to breathe
      lean+=((heave?-0.42:tell?-0.2:G?.phase==='pull'?0.3:0)-lean)*Math.min(1,dt*9);
      const flop=ended&&G.won?ease(Math.min(1,(G.ft??1)/0.6)):0;man.visible=!G?.duel;man.position.set(0,0.05,z0-2.75+p*1.7+flop*1.5);man.rotation.set(lean+flop*(1.45-lean),0,0);man.userData.pose(t,{state:ended?(G.won?'':'cheer'):heave||tell?'heave':'haul'});
      const on=!!G&&!ended;y+=((G?.pulled!==undefined&&G.t-G.pulled<0.16?-0.16:0)-y)*Math.min(1,dt*16);
      hands.forEach((g,i)=>{g.visible=on;if(on){g.position.set(0,1.02,z0+2.75+p*1.7-(i?0.25:0)-y+(G.dig?0.12:0)+(heave&&!G.dig?-0.2:0));g.quaternion.copy(hold[i])}});
    },
    z0,body(G){return {x:0,y:0,z:z0+3.4+G.p*1.7}},
    cam(G,c,t){
      const lost=(G.phase==='end'||G.phase==='done')&&!G.won&&G.p<=-0.99?ease(Math.min(1,(G.ft??2)/0.6)):0,heave=G.mode==='heave'&&G.phase==='pull';
      c.p.set((heave&&!G.dig?Math.sin(t*40)*0.02:0),lerp(1.5-(G.dig?0.22:0),0.42,lost),z0+3.55+G.p*1.7-y*0.6+(G.dig?0.3:0)-lost*2.4);c.look.set(0,lerp(1.25,0.1,lost),z0-2.6);c.fov=62;c.roll=lost*0.5;
    },
  };
}

export function logStage(root){
  const pond=place(root,logPondModel()),{z,top}=pond.userData,clown=person(root,{role:'clown',seed:3},1.25,top,z,-Math.PI/2);let ya=0;
  const drops=Array.from({length:24},(_,i)=>{const m=new THREE.Mesh(new THREE.SphereGeometry(0.06,6,5),glow({color:0xc8f0ff}));m.visible=false;m.userData.d=[Math.sin(i*2.4)*(0.6+(i%4)*0.4),2.4+(i%5)*0.7,Math.cos(i*2.4)*(0.6+(i%4)*0.4)];root.add(m);return m});let splash=9,sx=0;
  return {
    enter(){ya=0;splash=9},
    draw(G,t,dt){
      pond.userData.pose(t,G?G.turn:Math.sin(t*0.5)*0.6);const him=G?G.him:Math.sin(t*0.9)*0.2,win=G&&(G.phase==='win'||G.phase==='done'&&G.tickets===10),f=win?Math.min(1,(G.ft??2)/0.5):0;
      if(G&&(G.phase==='win'||G.phase==='fall')){const at=G.ft-0.42;if(at>=0&&at<dt*1.5){splash=0;sx=G.phase==='win'?1.25:-1.25}}splash+=dt;
      clown.position.set(1.25,top-f*f*1.6+(win?Math.sin(f*Math.PI)*0.3:0),z+him*0.3+f*0.9);clown.rotation.set(him*0.5+f*1.3,-Math.PI/2,0,'XYZ');clown.visible=f<1&&!G?.duel;clown.userData.pose(t,{speed:G&&G.phase==='roll'?Math.min(1.3,G.w/3.4):0.1,state:win||Math.abs(him)>0.6?'cheer':''});
      drops.forEach(m=>{const d=m.userData.d;m.visible=splash<1;if(m.visible)m.position.set(sx+d[0]*splash,0.5+d[1]*splash-4.6*splash*splash,z+0.8+d[2]*splash)});
      ya+=((G?.stepAt!==undefined&&G.t-G.stepAt<0.09?0.05:0)-ya)*Math.min(1,dt*20);
    },
    at:{z,top},body(G){return {x:-1.25,y:G.phase==='fall'?0:top,z:z+G.a*0.3}},
    cam(G,c){
      const f=G.phase==='fall'||G.phase==='done'&&G.tickets<10?ease(Math.min(1,(G.ft??2)/0.5)):0,s=Math.sign(G.a||1);
      c.p.set(-1.5,lerp(top+1.52+ya-Math.abs(G.a)*0.1,0.62,f),z+G.a*0.34+s*f*1.1);c.look.set(1.2,lerp(top+0.62,2.4,f),z+G.a*0.1+s*f*0.5);c.roll=G.a*0.42+s*f*0.8;c.fov=74;
    },
  };
}

export function ropeStage(root){
  const walk=place(root,wireWalkModel({len:ROPE.length})),h=walk.userData.h,pole=place(root,balancePoleModel(),0,h+1.05,0),hands=gloves(pole),flock=Array.from({length:10},(_,i)=>{const b=pigeonModel({big:i%4===3});b.visible=false;root.add(b);return b});
  hands.forEach((g,i)=>{g.position.set(i?0.34:-0.34,0.0,0.03);g.rotation.set(-1.1,0,0)});pole.rotation.z=0.03;
  const perch=new THREE.Vector3();
  return {
    draw(G,t){
      const on=!!G&&G.phase!=='done';hands.forEach(g=>{g.visible=on});const fall=G?.phase==='fall';
      if(!G){pole.position.set(0.2,h+0.06,0.6);pole.rotation.set(0,0.1,0);flock.forEach(b=>{b.visible=false});return}
      const z=-ROPE.length*G.p;pole.position.set(Math.sin(G.tilt)*0.12,fall?h+1.05-G.ft*G.ft*9:h+1.08,z-0.62);pole.rotation.set(0,0,-G.tilt*0.62+(fall?G.ft*2:0));pole.updateMatrix();pole.visible=pole.position.y>0;
      flock.forEach((b,i)=>{
        const q=G.birds[i];b.visible=!!q;if(!q)return;const n=G.birds.slice(0,i).filter(o=>o.side===q.side&&!o.off).length;b.scale.setScalar(q.big?1.7:1.1);
        perch.set(q.side*(1.95-n*0.24),0.025,0).applyMatrix4(pole.matrix);
        if(q.off){const u=G.t-q.off;b.position.set(perch.x+q.side*u*3,perch.y+u*2.6,perch.z-u*1.5);b.rotation.y=q.side*1.2;b.userData.pose(t,{fly:1})}
        else{const u=smoothstep(0,1,Math.min(1,q.t/ROPE.fly));b.position.set(lerp(perch.x+q.side*6,perch.x,u),lerp(perch.y+3.4,perch.y,u),lerp(perch.z-5,perch.z,u));b.rotation.y=u<1?-q.side*0.8:0.3*q.side;b.userData.pose(t+i,{fly:u<1?1:0})}
      });
    },
    h,body(G){return {x:0,y:G.phase==='fall'?1.6:h,z:-ROPE.length*G.p}},
    cam(G,c,t){
      const fall=G.phase==='fall'?Math.min(1,G.ft/0.95):0,z=-ROPE.length*G.p,net=2.0+Math.abs(Math.sin(Math.max(0,G.ft-0.95)*4))*0.7*Math.exp(-(G.ft||0)),s=Math.sign(G.tilt||1),end=G.phase==='done'&&G.tickets<10&&G.best<1;
      if(end){c.p.set(0,2.1,z);c.look.set(s*0.4,h,z-3);c.fov=74;return}
      c.p.set(Math.sin(G.tilt)*0.34+s*fall*0.6,fall?Math.max(net,h+1.62-(G.ft*G.ft)*8.2):h+1.62+Math.sin(t*3.7)*0.012,z+0.12);
      c.look.set(c.p.x*0.5+s*fall*1.5,lerp(h+0.72,fall?c.p.y+1.5:h+0.72,fall),z-4.4);c.roll=-G.tilt*0.5-s*fall*1.1;c.fov=80;
    },
  };
}

export function poleStage(root){
  const rig=place(root,greasedPoleModel({h:POLE.height})),{turn,ham}=rig.userData,hands=gloves(root,{pose:'cup'}),H=POLE.height/POLE.rows,streaks=Array.from({length:POLE.rows*4},(_,i)=>{const m=greaseModel();m.visible=false;m.position.y=Math.floor(i/4)*H+1.0;m.rotation.y=(i%4)*Math.PI/2;m.scale.y=H;turn.add(m);return m});
  let a=0,reach=0,which=0,seen=0,eye=0;
  return {
    enter(G){streaks.forEach((m,i)=>{m.visible=G.grease[Math.floor(i/4)][i%4]});a=0;reach=0;seen=0;eye=0;ham.visible=true},
    draw(G,t,dt){
      a+=((G?-G.turn*Math.PI/2:0)-a)*Math.min(1,dt*12);turn.rotation.y=a;ham.visible=!(G&&G.phase==='done'&&G.tickets===10);
      const on=!!G&&G.phase!=='done';hands.forEach(g=>{g.visible=on});if(!on)return;
      if(G.pulled!==undefined&&G.pulled!==seen){seen=G.pulled;which^=1;reach=1}reach=Math.max(0,reach-dt*8);eye+=(G.h-eye)*Math.min(1,dt*14);
      const slip=G.weak>0?Math.sin(t*50)*0.012:0;hands.forEach((g,i)=>{const lead=i===which;g.position.set((i?0.075:-0.075)+slip,eye+1.42+(lead?0.2+0.06*reach:-0.02),0.19);g.rotation.set(-0.25,(i?-1:1)*0.35,(i?1:-1)*(G.hug?0.5:0.15))});
    },
    body(G){return {x:0,y:G.h,z:0.35}},
    cam(G,c,t){const shake=G.arms<20?Math.sin(t*37)*0.006:0;if(G.phase==='done'&&G.tickets===10){c.p.set(0.6,POLE.height+1.9,1.2);c.look.set(-2,POLE.height-1,-8);c.fov=78;c.free=2.8;return}c.p.set(0.05+shake,eye+1.36,0.98);c.look.set(0,eye+2.0,-0.12);c.fov=78},
  };
}

export function bumperStage(root,{self}){
  place(root,bumperArenaModel({hw:BUMP.hw,back:BUMP.back}));const C=[GOLD,RED,BLUE,GREEN,PURPLE,PINK,0xe8813c],R=[['goer',6],['kid',1],['kid',3],['clown',2],['goer',4],['kid',5],['goer',9]];
  const cars=C.map((c,i)=>{const m=place(root,bumperCarModel({color:c}),i?-3+((i-1)%3)*3:0,0.04,i?-4.6-Math.floor((i-1)/3)*3.4:-1.6),d=carnivalPersonModel({role:R[i][0],seed:R[i][1]});d.position.set(0,R[i][0]==='kid'?-0.18:-0.42,0.2);d.rotation.y=Math.PI;d.userData.noAO=true;m.add(d);m.userData.driver=d;return m}),spark=new THREE.InstancedMesh(new THREE.BoxGeometry(0.03,0.03,0.12),glow({color:new THREE.Color(3,2.2,0.8)}),24),m4=new THREE.Matrix4();spark.frustumCulled=false;spark.visible=false;root.add(spark);
  const you=self(root);let cx=0,cz=1.6,ca=0,jolt=0,seen=null,burst=9,bx=0,bz=0;
  return {
    enter(){cx=0;cz=1.6;ca=0;seen=null;jolt=0},
    draw(G,t,dt){
      cars.forEach((m,i)=>{const c=G?.cars[i];if(c){m.position.set(c.x,0.04,c.z);m.rotation.y=-c.a}else{m.position.set(i?-3+((i-1)%3)*3:0,0.04,i?-4.6-Math.floor((i-1)/3)*3.4:-1.6);m.rotation.y=i*1.3}
        m.userData.pose(t,{steer:c?.steer||0});const d=m.userData.driver;d.userData.pose(t+i,{state:c?.dizzy>0.3?'cheer':'drive'});d.rotation.z=c?.dizzy>0?Math.sin(t*20)*0.2:0;d.visible=!c?.friend&&!(G&&!i)});
      if(G){const c=G.cars[0];you.at(t,c.x-Math.sin(c.a)*0.1,-0.14,c.z+Math.cos(c.a)*0.1,c.a,{act:DRIVE(c.steer||0,c.dizzy>0.3?t:0)})}else you.hide();
      jolt=Math.max(0,jolt-dt*3);burst+=dt;if(!G)return;
      if(G.thud&&G.thud!==seen){seen=G.thud;jolt=Math.min(1,G.thud.v/6);if(G.thud.v>2.2){burst=0;bx=G.cars[0].x;bz=G.cars[0].z}}
      spark.visible=burst<0.5;if(spark.visible){for(let i=0;i<24;i++){const a=i*2.4,r=0.6+burst*(3+(i%5));m4.makeRotationY(a).setPosition(bx+Math.sin(a)*r,0.5+burst*(2+(i%3))-burst*burst*9,bz+Math.cos(a)*r);spark.setMatrixAt(i,m4)}spark.instanceMatrix.needsUpdate=true}
      const c=G.cars[0],k=Math.min(1,dt*7);let d=((c.a-ca+Math.PI)%6.2832+6.2832)%6.2832-Math.PI;ca+=d*Math.min(1,dt*4.5);
      cx=lerp(cx,c.x-Math.sin(ca)*2.9,k);cz=lerp(cz,c.z+Math.cos(ca)*2.9,k);
    },
    body(G){const c=G.cars[0];return {x:c.x,y:0,z:c.z}},
    cam(G,c,t){const m=G.cars[0];c.p.set(cx+Math.sin(t*61)*jolt*0.09,2.15+Math.sin(t*53)*jolt*0.09,cz);c.look.set(m.x+Math.sin(ca)*2.4,0.75,m.z-Math.cos(ca)*2.4);c.roll=Math.sin(t*44)*jolt*0.03;c.fov=78},
  };
}
