// The long window of the lab, and what a good hammer does to it: three blows of cracks, and a fourth that takes the glass out. The same for everybody on the visit.
import * as THREE from 'three';
import {handOn} from '../assets/classic-hand.js';
import {clamp} from '../lib/math.js';
import {glow} from '../lib/materials.js';
import {hash2} from '../lib/rng.js';
import {canvasArt} from '../assets/carnival-kit.js';
import {showHammerModel} from '../assets/show.js';
import {GALLERY,SILL} from './plan.js';

export const BLOWS=4;
/** parts: planBelow's (pane, rail, gallery). root: where the hammer in your hand is drawn. */
export function createWindow({parts,cam,root,snd,rumble,me}){
  const q=GALLERY.glass,W=q.x1-q.x0,H=q.y1-q.y0,cx=(q.x0+q.x1)/2,cy=(q.y0+q.y1)/2,z=GALLERY.z1+0.1;let hits=[],swing=9,due=null,fell=-1,crack=null,shards=null,bits=[];
  const M=new THREE.Matrix4(),V=new THREE.Vector3(),Q=new THREE.Quaternion(),E=new THREE.Euler(),ONE=new THREE.Vector3(1,1,1),hammer=showHammerModel();hammer.visible=false;root.add(hammer);hammer.add(handOn({at:[0,0.12,0],dir:[0,1,0],along:[-1,0.15,-0.15],me}));
  function paint(){
    if(!crack){const art=canvasArt(2048,436,()=>{});crack=new THREE.Mesh(new THREE.PlaneGeometry(W,H),new THREE.MeshBasicMaterial({map:art.tex,transparent:true,depthWrite:false,side:THREE.DoubleSide}));crack.position.set(cx,cy,z);crack.rotation.y=Math.PI;crack.renderOrder=7;crack.userData.art=art;parts.gallery.add(crack)}
    crack.userData.art.redraw((g,w,h)=>{const k=w/W;g.lineCap='round';hits.forEach((x0,n)=>{const X=(q.x1-x0)*k,Y=h*(0.42+0.12*hash2(n,1,3));for(let i=0;i<26;i++){const a=i*0.2417+hash2(i,n,1)*0.2,L=(60+260*hash2(i,n,2))*(1+0.35*n);let x=X,y=Y,b=a;g.strokeStyle='rgba(235,250,255,'+(0.5+0.4*hash2(i,n,5))+')';g.lineWidth=2.6-1.4*hash2(i,n,4);g.beginPath();g.moveTo(x,y);for(let s=0;s<6;s++){b+=(hash2(i*7+s,n,6)-0.5)*0.5;x+=Math.cos(b)*L/6;y+=Math.sin(b)*L/6;g.lineTo(x,y)}g.stroke()}
      g.strokeStyle='rgba(235,250,255,.45)';g.lineWidth=1.6;for(const r of [16,38,70,112]){g.beginPath();for(let i=0;i<=20;i++){const a=i*Math.PI/10,s=r*(0.8+0.4*hash2(i%20,r,n));g.lineTo(X+Math.cos(a)*s,Y+Math.sin(a)*s)}g.stroke()}const d=g.createRadialGradient(X,Y,1,X,Y,40);d.addColorStop(0,'rgba(255,255,255,.95)');d.addColorStop(1,'rgba(255,255,255,0)');g.fillStyle=d;g.beginPath();g.arc(X,Y,40,0,7);g.fill()})});
  }
  function out(quiet){
    fell=0;parts.pane.visible=parts.rail.visible=false;if(crack)crack.visible=false;if(quiet)return;const N=220,g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.Float32BufferAttribute([-0.09,-0.1,0,0.12,-0.05,0,-0.02,0.13,0],3));shards=new THREE.InstancedMesh(g,glow({color:new THREE.Color(0.75,1,1.1),transparent:true,opacity:0.6,side:THREE.DoubleSide,depthWrite:false}),N);shards.frustumCulled=false;parts.gallery.add(shards);const x0=hits.at(-1)??cx;
    bits=Array.from({length:N},(_,i)=>{const x=q.x0+W*hash2(i,1,1),y=q.y0+H*hash2(i,2,1),d=Math.abs(x-x0);return {x,y,z,vx:(hash2(i,3,1)-0.5)*2,vy:1.6*hash2(i,4,1),vz:(hash2(i,5,1)-0.35)*(i%4?3.4:-2.4),s:0.6+1.5*hash2(i,6,1),a:hash2(i,7,1)*6,w:(hash2(i,8,1)-0.5)*12,wait:d*0.035}});
    snd('showShatter');rumble(900,1,1);
  }
  function strike(x){if(fell>=0)return;hits.push(clamp(x,q.x0+0.4,q.x1-0.4));if(hits.length>=BLOWS)out();else{paint();snd('showCrack',{n:hits.length});rumble(260,0.8,0.7)}}
  return {broken:()=>fell>=0,hits:()=>hits.length,strike,
    /** The player swings; the blow lands a moment later. Returns false while the last one is still on its way. */
    swing(x,then){if(due||swing<0.45||fell>=0)return false;swing=0;due={x,then};snd('showSwish');return true},
    reachable:x=>x>q.x0&&x<q.x1,gap:x=>x>SILL.x0&&x<SILL.x1,
    /** held: is the hammer out? */
    draw(dt,held){
      swing+=dt;if(due&&swing>0.2){const d=due;due=null;strike(d.x);d.then?.()}hammer.visible=held||swing<0.4;
      if(hammer.visible){const u=clamp(swing/0.42,0,1),h=u<1?Math.sin(u*Math.PI):0;hammer.position.copy(cam.position).add(V.set(0.38-0.22*h,-0.66+0.2*h,-0.7-0.2*h).applyQuaternion(cam.quaternion));hammer.quaternion.copy(cam.quaternion).multiply(Q.setFromEuler(E.set(0.2-1.35*h,0,-0.1+0.25*h)))}
      if(fell>=0&&shards&&fell<30){fell+=dt;if(fell<5)bits.forEach((p,i)=>{if((p.wait-=dt)>0)return;if(p.y>0.02){p.vy-=9.8*dt;p.x+=p.vx*dt;p.y=Math.max(0.015,p.y+p.vy*dt);p.z+=p.vz*dt;p.a+=p.w*dt}});if(fell<5.2){bits.forEach((p,i)=>shards.setMatrixAt(i,M.compose(V.set(p.x,p.y,p.z),Q.setFromEuler(E.set(p.y>0.02?p.a:Math.PI/2,p.a*0.7,p.a)),ONE.setScalar(p.wait>0?0:p.s))));shards.instanceMatrix.needsUpdate=true}}
    },
    /** For somebody who comes in late. */
    set(n){while(hits.length<n&&fell<0)hits.push(q.x0+W*(0.3+0.13*hits.length));if(n>=BLOWS){if(fell<0)out(true)}else if(n)paint()},
    clear(){hammer.removeFromParent()}};
}
