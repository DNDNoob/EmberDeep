// Who sits in a kart. A player is their own Delver, the same avatar as everywhere else in the game, put into a tracksuit and sat down; the computer's drivers
// are the carnival's (kartDriverModel). Both answer to paint and own, and seatPose(driver) is how
// either is moved. This is also where hats, capes and the rest are hung on an
// avatar, on foot or in a kart: dress().
import * as THREE from 'three';
import {wearModel} from '../assets/kart-wear.js';
import {openHelmetModel} from '../assets/kart.js';
import {PAINTS} from './look.js';
import {WEAR} from './shop.js';

const UNIT=1/0.84*0.9,M=new THREE.Matrix4(),N=new THREE.Matrix4(),TURN=new THREE.Matrix4().makeRotationY(-Math.PI/2),C=new THREE.Color();
// how far behind the spine each thing on a back sits
const BEHIND={cape:0.036,wings:0.036,jetpack:0.03,teddy:0.03,shell:0.03,key:0.036,scarf:0.012,bow:0};
/** Hang what `on` names on an avatar, by the frames it was last posed with. s: {t, go, boost, steer, lid}. Call it after every pose. */
export function dress(avatar,on,s){
  const f=avatar.userData.frames,gear=avatar.userData.gear??={};
  for(const slot of ['lid','head','face','back']){
    const id=slot==='lid'?(s.lid&&!on.head?'lid'+s.lid:''):on[slot]||'';let g=gear[slot];
    if((g?.id||'')!==id){if(g){avatar.remove(g.m);delete gear[slot];g=null}if(id){const m=slot==='lid'?openHelmetModel(PAINTS[s.lid-1]):wearModel(id);m.userData.noAO=true;m.userData.cam=true;m.matrixAutoUpdate=false;avatar.add(m);g=gear[slot]={id,m}}}
    if(!g)continue;const q=slot==='back'?f?.chest:f?.head;g.m.visible=!!q&&!avatar.userData.inside;if(!g.m.visible)continue;
    M.set(q.R[0],q.R[1],q.R[2],q.p[0],q.R[3],q.R[4],q.R[5],q.p[1],q.R[6],q.R[7],q.R[8],q.p[2],0,0,0,1);
    if(slot==='back')M.multiply(N.makeTranslation(0,0.205*UNIT,0)).multiply(TURN).multiply(N.makeScale(UNIT,UNIT,UNIT)).multiply(N.makeTranslation(0,0,BEHIND[id]||0));
    else M.multiply(N.makeTranslation(-0.012,0.09,0)).multiply(TURN);
    g.m.userData.pose?.(s.t,{go:s.go||0,boost:s.boost||0,steer:s.steer||0});g.m.matrix.copy(M);g.m.matrixWorldNeedsUpdate=true;
  }
}
const rgb=i=>{C.setHex(PAINTS[i]);return [C.r*1.25,C.g*1.25,C.b*1.25]};
/** A tracksuit for an avatar: avatar.userData.suit. */
export const suitOf=look=>({a:rgb(look.suit),b:rgb(look.suit2),pattern:look.cut,hat:!!look.on.head||!!look.lid});
const SIT=1.27;
export const seatPose=d=>d.userData.sit||d.userData.pose;
/** A player at the wheel. avatar: from the room's createAvatar. */
export function playerDriver(avatar,look0){
  const g=new THREE.Group(),body={x:0,y:-0.1,z:0.02,vx:0,vz:0,bob:0,crouchBlend:0},act={turn:0,lean:0,bend:0,crouch:0.86,lift:0,legs:[1.25,1.25],bare:true,L:[0.2,0.07,-0.09],R:[0.2,0.07,0.09],head:0};let look=look0;
  avatar.visible=true;avatar.userData.noAO=true;avatar.userData.act=act;g.add(avatar);
  g.userData.paint=q=>{look=q;avatar.userData.suit=suitOf(q)};g.userData.own=on=>{avatar.userData.inside=on};
  g.userData.sit=(t,steer=0,lean=0,cheer=0,back=0,s={})=>{
    act.lean=lean*0.2+steer*0.05;act.head=back*1.5-steer*0.35;
    const turn=steer*0.9,rim=Math.sin(turn)*0.0955;act.grip=cheer>0?null:[0.605,0.795,0];if(cheer>0){const u=0.03*Math.sin(t*11);act.L=[0.03,0.5+u,-0.17];act.R=[0.03,0.5-u,0.17]}else{const at=(k,z)=>[0.224+0.605*k,0.112+0.795*k,z*0.0955*Math.cos(turn)];act.L=at(rim,-1);act.R=at(-rim,1)}   // on the wheel's rim, a quarter to three, and round with it
    avatar.userData.pose(t,body,0,0,SIT*0.9);dress(avatar,look.on,{t,steer,lid:look.lid,...s});
  };
  g.userData.paint(look0);return g;
}
/** The same player on their feet, for trying things on: userData.sit(t,...) as above, only s matters. */
export function playerStanding(avatar,look0){
  const g=new THREE.Group(),body={x:0,y:0,z:0,vx:0,vz:0,bob:0,crouchBlend:0},act={turn:0,lean:0,bend:0,crouch:0,lift:0,legs:[0,0],bare:true,L:[0.06,0.03,-0.17],R:[0.06,0.03,0.17],head:0};let look=look0;
  avatar.visible=true;avatar.userData.noAO=true;avatar.userData.act=act;g.add(avatar);g.userData.paint=q=>{look=q;avatar.userData.suit=suitOf(q)};
  g.userData.sit=(t,s={})=>{act.lean=0.03*Math.sin(t*0.9);act.head=0.12*Math.sin(t*0.5);avatar.userData.pose(t,body,0,0,1.6);dress(avatar,look.on,{t,lid:look.lid,...s})};g.userData.paint(look0);return g;
}
