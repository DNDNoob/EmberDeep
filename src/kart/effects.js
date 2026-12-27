// What flies off the karts and lies on the road: sparks, dust, the trails that are sold at the paddock, and the items in use (src/kart/items.js) with what
// they do to a kart. Everything small is one draw a kind.
import * as THREE from 'three';
import {glow} from '../lib/materials.js';
import {spillModel,flossCloudModel,jackTrapModel,itemModel} from '../assets/kart-wear.js';
import {shape} from '../assets/carnival-kit.js';

const V=new THREE.Vector3(),W=new THREE.Vector3(),Q=new THREE.Quaternion(),E=new THREE.Euler(),M=new THREE.Matrix4(),S=new THREE.Vector3(),C=new THREE.Color(),FWD=new THREE.Vector3(0,0,1);
/** n of one small thing. add({x,y,z,vx,vy,vz,s,life,color,...}); shape(p,u) sets S and Q for a piece u of the way through its life. */
function pool(group,geometry,material,n,g,fall){
  const mesh=new THREE.InstancedMesh(geometry,material,n),P=Array.from({length:n},()=>({life:0}));let at=0;mesh.frustumCulled=false;mesh.userData.noAO=true;mesh.visible=false;for(let i=0;i<n;i++){mesh.setColorAt(i,C.setHex(0xffffff));mesh.setMatrixAt(i,M.makeScale(0,0,0))}group.add(mesh);
  return {mesh,add(p,bright=1){const i=at++%n;Object.assign(P[i],{vx:0,vy:0,vz:0,s:1,a:0,w:0,yaw:0,...p,full:p.life});mesh.setColorAt(i,C.setHex(p.color??0xffffff).multiplyScalar(bright));mesh.instanceColor.needsUpdate=true},
    step(dt){let on=false;P.forEach((p,i)=>{if(p.life<=0){if(p.shown){p.shown=false;mesh.setMatrixAt(i,M.makeScale(0,0,0))}return}on=p.shown=true;p.life-=dt;p.vy-=g*dt;p.x+=p.vx*dt;p.y+=p.vy*dt;p.z+=p.vz*dt;p.a+=p.w*dt;fall(p,1-Math.max(0,p.life)/p.full);mesh.setMatrixAt(i,M.compose(V.set(p.x,p.y,p.z),Q,S))});if(on||mesh.visible)mesh.instanceMatrix.needsUpdate=true;mesh.visible=on}};
}
const RAINBOW=[0xf03a3a,0xff8a2c,0xffe03a,0x4ad05a,0x3aa0f0,0x4a50d8,0x9a4ad8],PAPER=[0xff5a4a,0xffd23f,0x5fb8ff,0x7fe08a,0xf59ad0,0xffffff],HOT=[0xfff0a0,0xffc02c,0xff7a1c,0xff4a1c],r=k=>(Math.random()-0.5)*k;
export function createEffects({group}){
  const sparks=pool(group,new THREE.BoxGeometry(0.035,0.035,0.2),glow({}),90,13,(p,u)=>{Q.setFromUnitVectors(FWD,W.set(p.vx,p.vy,p.vz).normalize());S.setScalar(Math.max(0.01,1-u))}),
    dust=pool(group,new THREE.IcosahedronGeometry(1,1),glow({transparent:true,opacity:0.34,depthWrite:false,unique:true}),110,0,(p,u)=>{Q.identity();S.setScalar(p.s*(0.6+u*2.2)*(1-u*u))}),
    paper=pool(group,new THREE.PlaneGeometry(0.09,0.14),glow({side:THREE.DoubleSide,unique:true}),150,2.2,(p,u)=>{p.vx*=0.97;p.vz*=0.97;if(p.vy<-0.7)p.vy=-0.7;Q.setFromEuler(E.set(p.a,p.a*0.7,p.yaw));S.setScalar(Math.min(1,(1-u)*4))}),
    ribbon=pool(group,new THREE.BoxGeometry(1,0.02,1),glow({transparent:true,opacity:0.82,depthWrite:false,unique:true}),420,0,(p,u)=>{Q.setFromEuler(E.set(0,p.yaw,0));S.set(0.13*(1-u*0.4),1,p.s*(1-u*0.2));p.y+=Math.sin(u*9+p.x)*0.002}),
    soap=pool(group,new THREE.SphereGeometry(1,12,8),glow({color:0xffffff,transparent:true,opacity:0.42,depthWrite:false,unique:true}),70,-0.5,(p,u)=>{Q.identity();S.setScalar(p.s*Math.min(1,u*6)*(u>0.95?1.4:1))}),
    fire=pool(group,new THREE.IcosahedronGeometry(1,1),glow({transparent:true,opacity:0.8,depthWrite:false,blending:THREE.AdditiveBlending,unique:true}),130,-2,(p,u)=>{Q.identity();S.setScalar(p.s*(1-u))});
  const all=[sparks,dust,paper,ribbon,soap,fire],lying=new Map(),sprung=[],dressed=new WeakMap();
  const make=k=>k==='popcorn'?spillModel():k==='floss'?flossCloudModel():k==='jack'?jackTrapModel():itemModel('pie');
  const fx={
    spark:(x,y,z,vx,vz,color)=>sparks.add({x,y,z,vx:vx+r(3.4),vy:1.4+Math.random()*2.6,vz:vz+r(3.4),life:0.36,color},2.4),
    puff:(x,y,z,s,color,life=0.7)=>dust.add({x,y,z,vx:r(1),vy:0.7,vz:r(1),s,life,color}),
    /** A burst of something over a kart. */
    burst(k,x,y,z){if(k==='popcorn')for(let i=0;i<16;i++)dust.add({x,y:y+0.3,z,vx:r(5),vy:1+Math.random()*3,vz:r(5),s:0.09,life:0.7,color:0xfff0c0});else if(k==='pie')for(let i=0;i<14;i++)dust.add({x:x+r(0.6),y:y+0.9+r(0.4),z:z+r(0.6),vx:r(4),vy:r(3)+1,vz:r(4),s:0.16,life:0.6,color:0xfffaf0});else if(k==='floss')for(let i=0;i<10;i++)dust.add({x:x+r(1),y:y+0.4,z:z+r(1),vx:r(2),vy:1,vz:r(2),s:0.24,life:0.8,color:0xff9acb});else if(k==='pop')for(let i=0;i<14;i++)soap.add({x:x+r(1.6),y:y+0.8+r(1.2),z:z+r(1.6),vx:r(5),vy:r(4),vz:r(5),s:0.07,life:0.5,color:0xc8f0ff});else if(k==='jack')for(let i=0;i<26;i++)paper.add({x,y:y+0.6,z,vx:r(7),vy:2+Math.random()*4,vz:r(7),a:r(6),w:r(16),yaw:r(6),life:1.8,color:PAPER[i%6]});else for(let i=0;i<8;i++)dust.add({x:x+r(1),y:y+0.5,z:z+r(1),vx:r(3),vy:1,vz:r(3),s:0.16,life:0.5,color:0xffe45a})},
    /** What a kart leaves behind it because it can. id: a trail from the shop; back: the point between the rear wheels; go 0..1. */
    trail(id,k,back,dt,go){
      if(!id||go<0.15||k.air&&id==='rainbow')return;const yaw=-(k.a+k.slide),[x,y,z]=back,sx=Math.cos(-yaw),sz=Math.sin(-yaw),n=rate=>{const v=rate*dt;return Math.floor(v)+(Math.random()<v%1?1:0)};
      if(id==='confetti')for(let i=n(26*go);i-->0;)paper.add({x:x+r(1),y:y+0.35+Math.random()*0.4,z:z+r(1),vx:r(2),vy:1.4+Math.random()*1.6,vz:r(2),a:r(6),w:r(14),yaw:r(6),life:1.5,color:PAPER[Math.floor(Math.random()*6)]});
      else if(id==='bubbles')for(let i=n(11*go);i-->0;)soap.add({x:x+r(0.9),y:y+0.45,z:z+r(0.9),vx:r(0.9),vy:0.3,vz:r(0.9),s:0.05+Math.random()*0.12,life:1.4+Math.random(),color:[0xbfeaff,0xffd8f4,0xd8ffe8][i%3]});
      else if(id==='flames')for(const s of [-1,1])for(let i=n(26*go);i-->0;)fire.add({x:x+sx*s*0.26+r(0.1),y:y+0.42,z:z+sz*s*0.26+r(0.1),vx:-Math.sin(k.a)*1.4,vy:0.6,vz:Math.cos(k.a)*1.4,s:0.1+Math.random()*0.07,life:0.36,color:HOT[Math.floor(Math.random()*4)]},1.6);
      else if(id==='rainbow'){const at=k.ribbon||=[x,z],d=Math.hypot(x-at[0],z-at[1]);if(d<0.32)return;k.ribbon=[x,z];if(d<4)for(let i=0;i<7;i++){const o=(i-3)*0.13;ribbon.add({x:(x+at[0])/2+sx*o,y:y+0.1,z:(z+at[1])/2+sz*o,yaw,s:d+0.04,life:0.95,color:RAINBOW[i]})}}
    },
    /** What is on a kart just now: a bubble round it, cream on a face, a magnet out in front. */
    wear(m,k,t,inside){
      let q=dressed.get(m.kart);if(!q){if(!(k.shield>0||k.blind>0||k.pull))return;q={};dressed.set(m.kart,q);
        q.ball=new THREE.Mesh(new THREE.SphereGeometry(1.42,26,18),glow({color:0x9ae0ff,transparent:true,opacity:0.2,depthWrite:false,unique:true}));q.ball.position.y=0.75;q.shine=shape('kart-shine',b=>{b.ball(0xffffff,-0.62,1.72,-0.62,0.18,0.24,0.06,10);b.ball(0xffffff,-0.3,1.98,-0.5,0.07);b.ball(0xffc0ec,0.78,0.36,-0.72,0.22,0.07,0.06,10)});q.ball.userData.noAO=true;
        q.cream=shape('kart-cream',b=>{for(let i=0;i<7;i++)b.ball(0xfffaf0,Math.sin(i*2.4)*0.1,Math.cos(i*1.9)*0.1,-0.02*(i%3),0.09,0.09,0.06,9);b.ball(0xd8202c,0.02,0.05,-0.08,0.03)});q.cream.position.set(0,1.3,-0.1);q.pull=itemModel('magnet');q.pull.scale.setScalar(2.2);q.pull.rotation.x=-Math.PI/2;m.kart.add(q.ball,q.shine);m.kart.userData.chassis.add(q.cream,q.pull)}
      q.ball.visible=k.shield>0;q.shine.visible=q.ball.visible&&!inside;if(k.shield>0){const s=1+0.03*Math.sin(t*5);q.ball.scale.set(s,2-s,s);q.ball.material.opacity=k.shield<2&&Math.sin(t*22)>0?0.05:0.15}q.cream.visible=k.blind>0&&!inside;q.pull.visible=!!k.pull;if(k.pull)q.pull.position.set(0,0.62+0.05*Math.sin(t*9),-1.15);
    },
    /** What lies on the road and flies along it. */
    things(R,t,dt){
      const seen=new Set();for(const q of R.things){seen.add(q.id);let m=lying.get(q.id);if(!m){m=make(q.k);m.userData.noAO=true;m.scale.setScalar(0.1);group.add(m);lying.set(q.id,m)}
        const s=Math.min(1,(R.t-q.born)*4+0.1)*(q.k==='pie'?1.9:1);m.scale.setScalar(s);m.position.set(q.x,q.y+0.03,q.z);if(q.k==='pie'){m.rotation.set(-1.2,-t*7,0,'YXZ');if(Math.random()<dt*20)fx.puff(q.x,q.y,q.z,0.07,0xfffaf0,0.4)}else{m.userData.pose?.(t,{out:0});m.rotation.y=q.id}m.userData.k=q.k}
      for(const [id,m] of lying)if(!seen.has(id)){lying.delete(id);if(m.userData.k==='jack')sprung.push({m,age:0});else group.remove(m)}
      for(let i=sprung.length-1;i>=0;i--){const q=sprung[i];q.age+=dt;q.m.userData.pose(t,{out:q.age<0.1?q.age*10:Math.max(0,1+0.25*Math.sin(q.age*24)*Math.exp(-q.age*4))});if(q.age>1.3){group.remove(q.m);sprung.splice(i,1)}}
    },
    step(dt){for(const p of all)p.step(dt)},
    clear(){for(const m of lying.values())group.remove(m);lying.clear();for(const q of sprung.splice(0))group.remove(q.m)},
  };
  return fx;
}
