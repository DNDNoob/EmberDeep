// What is at the bottom of the way down: an old elevator, facing +z, its threshold at the origin; and the frame round the gap in the hay.
import * as THREE from 'three';
import {adaptPose} from '../lib/anim.js';
import {glow} from '../lib/materials.js';
import {pivot} from './siege-kit.js';
import {shape,lone,canvasArt,GOLD,DARK} from './carnival-kit.js';

const BRASS=0xc89a48,DEEP=0x6a4a22,WALNUT=0x4a2c1a,RED=0x8a1f2a;
/** pose(t,{open,lit,dial,shake}): the doors 0 shut .. 1 open, the button's lamp, the hand over the doors -1 (as far off as it goes) .. 1 (here), and how much
 *  the whole thing trembles. userData.box: half sizes of all of it, about [0,2.19,-0.85]. */
export function oldElevatorModel(){
  const g=new THREE.Group(),body=new THREE.Group();g.add(body);
  body.add(lone(b=>{
    // the surround, stepped the way they built them
    for(const s of [-1,1]){b.box(WALNUT,s*1.95,1.75,-0.1,0.9,3.5,0.5);b.box(BRASS,s*1.5,1.6,0.14,0.1,3.2,0.12);b.box(BRASS,s*2.4,1.75,0.14,0.08,3.5,0.12);for(let i=0;i<5;i++)b.box(DEEP,s*1.95,0.5+i*0.62,0.16,0.56,0.5,0.03);b.box(0x2a1a12,s*1.95,0.09,0.02,1.0,0.18,0.62)}
    b.box(WALNUT,0,3.75,-0.1,4.8,1.1,0.5);b.box(BRASS,0,3.24,0.16,3.1,0.08,0.12);b.box(BRASS,0,4.3,0.02,5.0,0.1,0.62);b.box(WALNUT,0,4.45,-0.1,3.4,0.26,0.44);b.box(BRASS,0,4.6,-0.02,3.5,0.06,0.52);
    // the dial over the doors
    b.add(new THREE.CircleGeometry(0.62,30,0,Math.PI),0xf0e4c4,0,3.36,0.17);b.ring(BRASS,0,3.36,0.18,0.63,0.035,undefined,Math.PI);for(let i=0;i<=8;i++){const a=Math.PI*i/8;b.bar(i===0?RED:DARK,[Math.cos(a)*0.48,3.36+Math.sin(a)*0.48,0.185],[Math.cos(a)*0.57,3.36+Math.sin(a)*0.57,0.185],i%4?0.007:0.013,5)}
    // the car behind them
    b.box(0x3a2418,0,1.6,-1.9,2.7,3.2,0.08);for(const s of [-1,1]){b.box(0x4a2e1e,s*1.36,1.6,-1.05,0.08,3.2,1.7);b.box(BRASS,s*1.28,1.02,-1.05,0.05,0.06,1.6)}b.box(RED,0,0.02,-1.05,2.7,0.05,1.7);b.box(0x2a1a12,0,3.2,-1.05,2.7,0.06,1.7);b.box(BRASS,0,0.03,-0.12,2.9,0.05,0.2);b.box(BRASS,0,1.02,-1.84,2.5,0.06,0.05);
    b.box(BRASS,1.95,1.3,0.2,0.26,0.62,0.05);
  },true));
  const lampM=glow({color:new THREE.Color(2.4,1.7,0.9),unique:true}),bulb=new THREE.Mesh(new THREE.CylinderGeometry(0.34,0.34,0.05,20),lampM);bulb.position.set(0,3.14,-1.05);body.add(bulb);
  const plate=canvasArt(512,128,c=>{c.fillStyle='#b8862f';c.fillRect(0,0,512,128);c.strokeStyle='#5a3c14';c.lineWidth=5;c.strokeRect(9,9,494,110);c.fillStyle='#2a1a0c';c.textAlign='center';c.textBaseline='middle';c.font='900 74px Georgia, serif';c.letterSpacing='14px';c.fillText('XY489',262,68)}),name=new THREE.Mesh(new THREE.PlaneGeometry(1.15,0.29),new THREE.MeshStandardMaterial({map:plate.tex,roughness:0.4,metalness:0.4}));name.position.set(0,4.08,0.16);body.add(name);
  const doors=[-1,1].map(s=>pivot(body,s*0.74,0,-0.02,shape('oldlift-door',b=>{b.box(BRASS,0,1.62,0,1.46,3.2,0.07);for(let k=0;k<3;k++)b.box(DEEP,0,0.62+k*1.02,0.04,1.16,0.86,0.02);for(let k=0;k<3;k++)for(let i=0;i<5;i++)b.box(BRASS,-0.44+i*0.22,0.62+k*1.02,0.055,0.03,0.8,0.02);b.box(GOLD,0,0.06,0.045,1.46,0.1,0.02)},true)));
  const hand=pivot(body,0,3.36,0.2,shape('oldlift-hand',b=>{b.limb(0x1a1210,[0,-0.06,0],[0,0.5,0],0.016);b.ball(BRASS,0,0,0.01,0.05)})),btn=glow({color:0x4a2a10,unique:true}),button=new THREE.Mesh(new THREE.CylinderGeometry(0.065,0.065,0.05,18).rotateX(Math.PI/2),btn);button.position.set(1.95,1.36,0.24);body.add(button);
  const off=new THREE.Color(0x4a2a10),on=new THREE.Color(3,1.6,0.5);
  g.userData.box=[2.47,2.15,1.3];
  g.userData.pose=(t,open=0,lit=0,dial=-1,shake=0)=>{doors.forEach((d,i)=>{d.position.x=(i?1:-1)*(0.74+1.3*open)});hand.rotation.z=-dial*Math.PI*0.5;btn.color.copy(off).lerp(on,lit*(0.75+0.25*Math.sin(t*6)));lampM.color.setRGB(2.4,1.7,0.9).multiplyScalar(0.8+0.2*Math.sin(t*2.3)*Math.sin(t*7.1));body.position.x=Math.sin(t*67)*0.012*shake;body.position.y=Math.sin(t*53)*0.008*shake};
  return adaptPose(g,['open','lit','dial','shake']);
}
/** The gap in the hay, 9 wide: a thin frame and a dark that does not end. Faces +z. */
export const deepGateModel=()=>{const g=new THREE.Group();g.add(lone(b=>{for(const s of [-1,1])b.box(DARK,s*4.85,1.7,-0.2,0.16,3.6,0.3);b.box(DARK,0,3.5,-0.2,9.8,0.16,0.3)}));const m=new THREE.Mesh(new THREE.PlaneGeometry(9.6,3.8),glow({color:0x000000,side:THREE.DoubleSide,unique:true}));m.position.set(0,1.6,-0.6);g.add(m);return g};
