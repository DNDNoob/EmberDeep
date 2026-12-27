// What happens when the High Striker's puck goes clean through the bell: it flies to the moon, and there is no more moon. Then the man at the booth
// has something to say. One short film, seen by whoever did it: a flight, a bang, a look, and everybody else looking too.
// play() starts it; update(dt) returns the shot {p, look, fov, shake} while it runs and null when it is over. Lines go to say(), sounds to snd().
import * as THREE from 'three';
import {clamp,ease,lerp,smoothstep} from '../lib/math.js';
import {cometModel} from '../assets/carnival-booths.js';
import {BOOTHS,stand,toWorld} from './layout.js';
import {MOON} from './grounds.js';
import {BARKERS} from './crowd.js';

export const LINE="What's wrong with you?";
const FLY=3.5,BANG=3.9,LOOK=4.6,ALL=4.4;   // seconds: the flight, the moon, the man, everyone else
export const MOONSHOT_SECS=FLY+BANG+LOOK+ALL,BLAST_AT=FLY;
export function createMoonshot({group,ground,crowd,snd,rumble}){
  const V=(x,y,z)=>new THREE.Vector3(x,y,z),comet=cometModel();comet.visible=false;group.add(comet);
  const b=BOOTHS.striker,you=stand('striker'),start=V(b.x,7,b.z),mid=V(b.x+44,150,b.z+6),end=V(MOON.x,MOON.y,MOON.z),at=V(0,0,0),ahead=V(0,0,0),dir=V(0,0,0),shot={p:V(0,0,0),look:V(0,0,0),fov:72,shake:0};
  const path=(u,out)=>{const a=(1-u)**2,q=2*u*(1-u),c=u*u;return out.set(start.x*a+mid.x*q+end.x*c,start.y*a+mid.y*q+end.y*c,start.z*a+mid.z*q+end.z*c)};
  const man=crowd.barkers.striker,face=toWorld(b,...BARKERS.striker),toYou=Math.atan2(you.x-face.x,you.z-face.z),toMoon=Math.atan2(end.x-face.x,end.z-face.z),home=man.home;
  let t=-1,done={};
  const once=(k,f)=>{if(!done[k]){done[k]=true;f()}};
  const S={
    playing:()=>t>=0,line:'',
    /** The organ has stopped. */
    hush:()=>t>FLY,
    play(){t=0;done={};S.line='';snd('carnWhoosh')},
    update(dt,time){
      if(t<0)return null;t+=dt;shot.shake=0;
      if(t<FLY){   // up through the clouds behind it
        const u=Math.pow(t/FLY,1.7)*0.955;path(u,at);path(Math.min(1,u+0.012),ahead);dir.copy(ahead).sub(at).normalize();
        comet.visible=true;comet.position.copy(at);comet.lookAt(at.x-dir.x,at.y-dir.y,at.z-dir.z);comet.userData.pose(time);   // an Object3D looks along +z, and the tail trails that way
        const back=lerp(5,9.5,smoothstep(0,0.6,t/FLY));shot.p.copy(at).addScaledVector(dir,-back);shot.p.y+=1.6;shot.p.z+=1.2;shot.look.copy(at).addScaledVector(dir,30);shot.fov=lerp(66,88,t/FLY);shot.shake=0.05+0.05*t/FLY;return shot;
      }
      comet.visible=false;let k=t-FLY;
      if(k<BANG){   // back on the ground, looking up at where it was
        once('blast',()=>{ground.shootMoon(0)});if(k>0.55)once('boom',()=>{snd('carnBoom');rumble?.(1400,1,1)});
        shot.p.set(7.9,1.75,10.7);shot.look.copy(end);shot.look.y-=26;shot.fov=lerp(44,37,ease(clamp(k/BANG,0,1)));shot.shake=k>0.55?0.06*Math.exp(-(k-0.55)*1.6):0;return shot;
      }
      k-=BANG;
      if(k<LOOK){   // he looks up. He looks at you
        once('man',()=>{man.fixed=true;man.pose='up';man.home=man.ry=toMoon;crowd.setMood(true)});
        if(k>1.5)once('turn',()=>{man.home=toYou;man.pose='arms'});
        if(k>2.3)once('line',()=>{S.line=LINE;snd('carnMutter')});
        const d=lerp(1.5,1.02,ease(clamp((k-1.3)/2.2,0,1))),fx=Math.sin(toYou),fz=Math.cos(toYou);
        shot.p.set(face.x+fx*d+fz*0.16,1.52,face.z+fz*d-fx*0.16);shot.look.set(face.x,1.5,face.z);shot.fov=50;return shot;
      }
      k-=LOOK;
      if(k<ALL){   // and so does everyone else
        const yaw=-b.ry+Math.PI;
        once('all',()=>{S.line='';crowd.gather(you.x,you.z,yaw);crowd.stareAt(ALL+2.5)});if(k>1.5)once('boo',()=>snd('carnBoo'));
        const a=yaw+lerp(-0.75,0.5,ease(clamp(k/(ALL-0.6),0,1)));shot.p.set(you.x,1.6,you.z);shot.look.set(you.x+Math.sin(a)*5,1.42,you.z-Math.cos(a)*5);shot.fov=64;return shot;
      }
      t=-1;man.fixed=false;man.pose='';man.home=home;return null;
    }};
  return S;
}
