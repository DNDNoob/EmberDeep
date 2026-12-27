// What the second street's stands look like: the dunk tank, the moles, the pie eating, the gallery, the knife wheel, the guesser and Madame Cassia.
// Same shape as stage-aim.js. (The hall of mirrors has a file of its own, stage-hall.js.)
import * as THREE from 'three';
import {clamp,lerp,ease,smoothstep} from '../lib/math.js';
import {glow} from '../lib/materials.js';
import {baseballModel} from '../assets/carnival-booths.js';
import {dunkTankModel,moleBoardModel,moleModel,moleMalletModel,eatTableModel,eatPieModel,tinRangeModel,tinModel,rifleModel,knifeWheelModel,throwingKnifeModel,bigScaleModel,crystalTableModel} from '../assets/carnival-yard.js';
import {carnivalPersonModel} from '../assets/carnival-people.js';
import {DUNK,MOLE,EAT,RANGE,KNIFE,tins} from './rules-row.js';
import {reticle} from './stage-aim.js';

const place=(root,m,x=0,y=0,z=0)=>{m.position.set(x,y,z);root.add(m);return m};
const person=(root,o,x,y,z,ry=0)=>{const m=place(root,carnivalPersonModel(o),x,y,z);m.rotation.y=ry;m.userData.noAO=true;return m};

export function dunkStage(root,{friendAt}={}){
  const Z=-3.0,Y=1.2,tank=place(root,dunkTankModel(),0,0,Z),{seat}=tank.userData,clown=person(root,{role:'clown',seed:1},0,0,0),aim=place(root,reticle(0.09),0,0,Z+0.35),ball=place(root,baseballModel()),spare=Array.from({length:DUNK.balls},(_,i)=>place(root,baseballModel(),-0.9+i*0.12,1.03,-0.16)),S=0.93;
  clown.scale.multiplyScalar(S);const drops=Array.from({length:26},(_,i)=>{const m=new THREE.Mesh(new THREE.SphereGeometry(0.05,6,5),glow({color:0xc8f0ff}));m.visible=false;m.userData.d=[Math.sin(i*2.4)*(0.4+(i%4)*0.35),2.2+(i%5)*0.6,Math.cos(i*2.4)*(0.4+(i%4)*0.35)];root.add(m);return m});let since=9,drop=0,taunt=0;
  return {
    /** Somebody is dropped in from outside the game: a friend on the seat. */
    splash(){since=0},sinceSplash:()=>since,seat:{x:0,y:1.55,z:Z-0.35},
    draw(G,t,dt){
      since+=dt;if(G?.splash!==undefined&&G.t-G.splash<dt*1.5)since=0;const down=since<2.3;drop+=((since<1.9?1:0)-drop)*Math.min(1,dt*(since<1?18:4));
      tank.userData.pose(t,{x:G?G.tx:1.25,y:Y+(G?G.ty:0.75),drop});
      const u=since,fall=down?(u<0.35?u*u*9:1.05):0,back=smoothstep(1.7,2.3,u);clown.visible=!friendAt?.();
      clown.position.set(0,seat.position.y-0.78*S-(down?lerp(Math.min(1.05,fall),0,back):0),Z+seat.position.z+0.22);clown.rotation.y=down?u*2*(1-back):0;
      taunt=(taunt+dt)%6;clown.userData.pose(t,{state:down?(u>0.4?'cheer':'sit'):taunt>3.4&&taunt<5?'point':'sit'});
      drops.forEach(m=>{const d=m.userData.d,q=u-0.32;m.visible=q>0&&q<0.95;if(m.visible)m.position.set(d[0]*q,1.5+d[1]*q-4.6*q*q,Z+d[2]*q)});
      spare.forEach((b,i)=>{b.visible=!G||i<G.left-(G.phase==='aim'?1:0)});aim.visible=!!G&&G.phase==='aim'&&G.wet<=0;ball.visible=!!G&&(G.phase==='aim'||G.phase==='fly');if(!G)return;
      aim.position.set(G.x,Y+G.y,Z+0.35);
      if(G.phase==='fly'){const k=G.ft/DUNK.fly,s=G.shot;ball.position.set(lerp(0.3,s.x,k),lerp(1.4,Y+s.y,k)+DUNK.drop*1.7*4*k*(1-k)*0.6,lerp(0.1,Z+0.15,k));ball.rotation.x=k*15}else ball.position.set(0.32,1.2,-0.05);
    },
    mark:(x,y)=>[x,Y+y,Z+0.35],
    cam(G,c){c.p.set(0.15,1.66,0.4);c.look.set(0.25,1.72,-3);c.fov=64},
  };
}

const V=new THREE.Vector3();
export function moleStage(root){
  const board=place(root,moleBoardModel()),{deck,hole}=board.userData,kinds=['plain','helmet','gold','dodger','boxer'],pool=Array.from({length:9},(_,i)=>{const g=new THREE.Group(),h=hole(i),set={};for(const k of kinds){set[k]=moleModel({kind:k});set[k].visible=false;g.add(set[k])}g.position.set(h.x,-0.4,h.z);deck.add(g);return {g,set}}),mallet=new THREE.Group();mallet.add(moleMalletModel());deck.add(mallet);
  const star=place(deck,new THREE.Mesh(new THREE.OctahedronGeometry(0.05),glow({color:new THREE.Color(3,2.4,0.8)})));star.visible=false;let jolt=0,seen=0,mx=0,mz=0;
  return {
    enter(){jolt=0;seen=0},
    draw(G,t,dt){
      const by={};if(G)for(const m of G.up)by[m.hole]=m;else{const i=Math.floor(t*0.7)%9;by[i]={kind:kinds[Math.floor(t*0.7*1.7)%5],t:(t*0.7%1)*1.4,stay:9,show:Math.sin((t*0.7%1)*Math.PI)}}
      pool.forEach(({g,set},i)=>{const m=by[i];for(const k of kinds)set[k].visible=m?.kind===k;if(!m){g.position.y=-0.4;return}
        const up=m.show??(m.out?1-smoothstep(1,m.whacked?1.1:1.2,m.out):ease(Math.min(1,m.t/0.12))),dent=m.dent&&G.t-m.dent<0.15?-0.05:0;g.position.y=lerp(-0.3,0.02,up)+dent;g.scale.set(1.25*(m.whacked?1.2:1),1.25*(m.whacked?0.55:1),1.25);set[m.kind].userData.pose(t+i,{punch:m.kind==='boxer'&&m.out&&m.punched?Math.sin(Math.min(1,(m.out-1)/0.2)*Math.PI):0})});
      mallet.visible=!!G&&G.phase!=='done';star.visible=!!G?.last&&G.last.pts>0&&G.t-G.last.at<0.25;jolt=Math.max(0,jolt-dt*1.4);if(!G)return;
      if(G.bonk&&G.bonk!==seen){seen=G.bonk;jolt=1}
      const h=hole(G.hole),k=Math.min(1,dt*26);mx+=(h.x-mx)*k;mz+=(h.z-mz)*k;const s=G.swing>=0?Math.min(1,G.swing/MOLE.swing):G.cool>0?Math.max(0,G.cool/MOLE.cool-0.2):0;
      mallet.position.set(mx,lerp(0.5,0.16,s),mz+0.03);mallet.rotation.set(lerp(0.5,-0.09,s),0,0);mallet.position.z+=lerp(0.12,0,s);
      if(star.visible){const q=hole(G.last.hole),u=(G.t-G.last.at)/0.25;star.position.set(q.x,0.3+u*0.25,q.z);star.rotation.set(t*9,t*7,0);star.scale.setScalar(1.6*(1-u)+0.2)}
    },
    mark(n){const h=hole(n);board.updateWorldMatrix(true,true);V.set(h.x,0.3,h.z);deck.localToWorld(V);root.worldToLocal(V);return [V.x,V.y,V.z,1]},
    cam(G,c,t){c.p.set(Math.sin(t*40)*0.05*jolt,2.05+jolt*0.12,0.42+jolt*0.3);c.look.set(0,0.98+jolt*0.5,-0.78);c.roll=Math.sin(t*23)*0.12*jolt;c.fov=58},
  };
}

export function eatStage(root){
  const Z=-0.85;place(root,eatTableModel(),0,0,Z);const seats=[-1.62,-0.84,0.86],kids=seats.map((x,i)=>person(root,{role:'kid',seed:i+3},x,0.28,Z-0.72));
  const pies=[0,...seats].map(x=>{const g=place(root,new THREE.Group(),x,0.868,Z),q=[0,1,2,3,4].map(k=>{const m=eatPieModel(k);m.scale.setScalar(x?0.8:1.12);m.visible=false;g.add(m);return m});return {g,q}}),judge=person(root,{role:'worker',seed:4},1.7,0,Z-1.1);
  const crumbs=Array.from({length:16},()=>{const m=new THREE.Mesh(new THREE.SphereGeometry(0.014,5,4),glow({color:0x7a4ac0}));m.visible=false;root.add(m);return m});let down=0,bite=0,seen=0;
  const show=(p,frac)=>{const k=frac>=1?0:clamp(4-Math.floor((frac*EAT.pies%1)*4),1,4);p.q.forEach((m,i)=>{m.visible=i===k})};
  return {
    enter(){down=0;seen=0},
    draw(G,t,dt){
      const all=EAT.pies*EAT.bites,go=G?.phase==='eat';show(pies[0],G?G.eaten/all:0);
      kids.forEach((k,i)=>{const p=G?.rivals[i].p||0;show(pies[i+1],p);k.visible=!G?.rivals[i].friend;k.userData.pose(t*1.1+i*3,{state:go&&p<1?'munch':G&&p>=1?'cheer':''})});judge.userData.pose(t,{state:G?.phase==='ready'?'cheer':'point'});judge.rotation.y=-0.6;
      down+=((go&&!G.up&&G.cough<=0?1:0)-down)*Math.min(1,dt*10);bite=Math.max(0,bite-dt*9);if(G?.bit&&G.bit!==seen){seen=G.bit;bite=1}
      crumbs.forEach((m,i)=>{const u=(t*3+i*0.31)%1;m.visible=go&&down>0.8&&G.t-(G.bit||-9)<0.25;if(m.visible)m.position.set(Math.sin(i*2.4)*0.3*u,0.95+u*0.35-u*u*0.4,Z+Math.cos(i*2.4)*0.24*u)});
    },
    seats,z:Z,body(){return {x:0,y:0,z:Z-0.75}},
    cam(G,c,t){const co=G.cough>0?1:0;c.p.set(Math.sin(t*31)*0.02*co,lerp(1.5,1.27,down)-bite*0.045+Math.sin(t*19)*0.03*co,lerp(Z-0.82,Z-0.34,down));c.look.set(Math.sin(t*0.9)*0.5*(1-down),lerp(1.36,0.82,down),lerp(3.5,Z+0.03,down));c.fov=lerp(78,68,down);c.roll=bite*0.02*Math.sin(t*20)},
  };
}

export function rangeStage(root){
  const back=place(root,tinRangeModel(RANGE)),{y0,z}=back.userData,made={duck:7,rabbit:4,plate:5},pool={};for(const k in made)pool[k]=Array.from({length:made[k]},()=>{const g=place(root,new THREE.Group(),0,0,z),m=tinModel(k);g.add(m);m.scale.setScalar(1.12);g.visible=false;return g});
  const aim=place(root,reticle(0.07),0,0,z+0.3),gun=place(root,rifleModel()),line=(c)=>{const m=new THREE.Mesh(new THREE.BoxGeometry(0.008,0.008,1),glow({color:c,transparent:true,opacity:0.9,unique:true}));m.visible=false;root.add(m);return m},trace=[line(0xfff0a0),line(0xffb040)],a=new THREE.Vector3(),b=new THREE.Vector3(),to=new THREE.Vector3();let kick=0,seen=null;
  const lay=(m,p,q,o)=>{m.visible=o>0;if(o<=0)return;m.position.copy(p).lerp(q,0.5);m.scale.z=p.distanceTo(q);m.lookAt(root.localToWorld(to.copy(q)));m.material.opacity=o};
  const idle={t:0,down:{},plates:[]};
  return {
    enter(){kick=0;seen=null},
    draw(G,t,dt){
      idle.t+=dt;const q=G||idle,n={duck:0,rabbit:0,plate:0};for(const k in pool)for(const g of pool[k])g.visible=false;
      for(const s of tins(q)){const g=pool[s.kind][n[s.kind]++];if(!g)continue;const hit=s.plate?s.plate.hit:q.down[s.id],u=hit!==undefined&&q.t-hit<2.2?Math.min(1,(q.t-hit)/0.12):0,rise=s.plate?smoothstep(0,0.14,s.plate.t)*(1-smoothstep(1.36,1.5,s.plate.t)):1;g.visible=true;g.position.set(s.x,y0+s.y-(1-rise)*0.2,z+(s.kind==='rabbit'?0.02:0));g.rotation.x=-1.5*u;g.scale.y=Math.max(0.01,rise)}
      kick=Math.max(0,kick-dt*7);aim.visible=gun.visible=!!G&&G.phase==='go';back.userData.pose(t,G?.rung?Math.max(0,1-(G.t-G.rung)/1.2):0);if(!G){trace.forEach(m=>{m.visible=false});return}
      const s=G.last;if(s&&s!==seen){seen=s;kick=1}
      aim.position.set(G.ax??G.x,y0+(G.ay??G.y),z+0.3);aim.scale.setScalar(1+kick*0.5);gun.position.set(0.16+G.x*0.1,1.42+G.y*0.05+kick*0.02,-0.1+kick*0.07);root.updateWorldMatrix(true,false);to.copy(aim.position);gun.lookAt(root.localToWorld(to));gun.rotateY(Math.PI);gun.rotateX(kick*0.06);
      if(s){const o=Math.max(0,1-(G.t-s.at)/0.16);a.set(0.17+G.x*0.1,1.44,-0.7);b.set(s.x,y0+s.y,z+0.12);lay(trace[0],a,b,o);if(s.to){a.set(s.to.x,y0+s.to.y,z);lay(trace[1],b,a,Math.max(0,1-(G.t-s.at)/0.35))}else trace[1].visible=false}
    },
    mark:(x,y)=>[x,y0+y,z+0.3],
    cam(G,c){c.p.set(0,1.68,0.5);c.look.set(G.x*0.06,1.72,-2.7);c.fov=58},
  };
}

export function knifeStage(root){
  const Z=-3.0,Y=1.86,rig=place(root,knifeWheelModel({r:1.15,gold:KNIFE.gold}),0,Y,Z),{wheel,r}=rig.userData,her=person(wheel,{role:'goer',seed:8},0,-0.93,0.03);her.scale.multiplyScalar(0.98);
  const stuck=Array.from({length:KNIFE.knives},()=>{const m=throwingKnifeModel();m.scale.setScalar(1.7);m.visible=false;wheel.add(m);return m}),spare=Array.from({length:KNIFE.knives},(_,i)=>place(root,throwingKnifeModel(),-0.75+i*0.09,1.0,-0.12)),fly=place(root,throwingKnifeModel()),mark=place(root,new THREE.Mesh(new THREE.ConeGeometry(0.06,0.2,4).rotateZ(Math.PI/2),glow({color:0xffe070})),1.5,Y,Z+0.1),bounce={t:9,x:0};
  spare.forEach(m=>{m.rotation.x=0.15});let seen=null,yelp=0,idle=0;const R=r*0.8;fly.scale.setScalar(1.35);
  return {
    enter(){seen=null;yelp=0},
    draw(G,t,dt){
      idle+=dt*0.35;const turn=G?G.turn:idle;wheel.rotation.z=-turn;yelp=Math.max(0,yelp-dt);
      if(G?.last&&G.last!==seen){seen=G.last;if(seen.what==='her')yelp=1.2;if(seen.pts<=0)bounce.t=0}bounce.t+=dt;
      her.userData.pose(t*(yelp>0?3:1),{state:'spread'});her.userData.mad(yelp>0);
      stuck.forEach((m,i)=>{const k=G?.stuck[i];m.visible=!!k;if(k){m.position.set(Math.sin(k.a)*R,Math.cos(k.a)*R,0.24);m.rotation.set(0.06,0,-k.a)}});
      spare.forEach((m,i)=>{m.visible=!G||i<G.left-(G.shot?0:1)});mark.position.x=r+0.42+Math.sin(t*6)*0.03;
      const at=[R,Y,Z+0.2];fly.visible=!!G&&(!!G.shot||bounce.t<0.6||G.left>0&&G.phase==='go');if(!fly.visible)return;
      if(G.shot){const u=G.shot.ft/KNIFE.fly;fly.position.set(lerp(0.45,at[0],u),lerp(1.45,at[1],u)+Math.sin(u*Math.PI)*0.06,lerp(-0.3,at[2],u));fly.rotation.set(-u*Math.PI*2,0,0)}
      else if(bounce.t<0.6&&G.last?.pts<=0){const u=bounce.t;fly.position.set(at[0]+u*0.6,at[1]+u*1.4-u*u*6,at[2]+u*2);fly.rotation.set(u*14,u*5,0)}
      else{fly.position.set(0.45,1.42+Math.sin(t*3)*0.01,-0.35);fly.rotation.set(0.5,0,0)}
    },
    cam(G,c,t){c.p.set(0.1,1.72,0.35);c.look.set(0.28,1.8,-3);c.fov=60;if(yelp>0.9)c.p.x+=Math.sin(t*50)*0.02},
  };
}

export function guessStage(root){
  const scale=place(root,bigScaleModel(),-0.75,0,-1.5),man=person(root,{role:'worker',seed:3},0.62,0,-1.45,-0.15);let dial=0.1;
  return {
    mood:on=>man.userData.mad(on),
    draw(G,t,dt){const tell=G?.phase==='tell';dial+=((G?(tell?0.75:0.2+0.13*Math.sin(t*2.1)):0.08)-dial)*Math.min(1,dt*4);scale.userData.pose(t,{dial});man.userData.pose(t,{state:!G?(Math.sin(t*0.5)>0.5?'wave':''):G.phase==='pick'?'arms':G.phase==='say'?'point':G.last?.won?'reach':'cheer'})},
    cam(G,c){c.p.set(0,1.62,0.55);c.look.set(0.1,1.45,-1.5);c.fov=58},
  };
}

export function fortuneStage(root){
  const table=place(root,crystalTableModel(),0,0,-1.35),seer=person(root,{role:'seer',seed:1},0,0,-2.2);let k=0;
  return {
    mood:on=>seer.userData.mad(on),
    draw(G,t,dt){k+=((G&&G.phase==='gaze'?Math.min(1,G.t/2.6):G?0.6:0.12)-k)*Math.min(1,dt*3);table.userData.pose(t,{glow:k});seer.userData.pose(t,{state:G?'conjure':''})},
    cam(G,c){const u=ease(clamp(G.t/3.4,0,1));c.p.set(0,lerp(1.6,1.36,u),lerp(0.35,-0.55,u));c.look.set(0,lerp(1.25,1.16,u),-1.7);c.fov=lerp(62,52,u)},
  };
}
