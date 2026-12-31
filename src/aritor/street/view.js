// What a blow or a shot in the street needs drawn that is not a person or an animal: the arrow on its way (and standing where it struck a wall or
// the ground), and dust or, with the setting for it on, blood.
//   createStreetView({scene,light,materials,ground(x,z)}) -> {arrow(from,to,seconds,stays), puff(x,y,z,blood), update(dt), dispose()}   from, to: {x,y,z}
import * as THREE from 'three';
import {arrowShape} from '../../assets/held-things.js';
import {islandLit} from '../../island/standard.js';
import {ROOM_GLSL} from '../material.js';
import {createBits} from '../bits.js';
import {smoothstep as ss} from '../../lib/math.js';

const ARROWS=8,LEN=0.7,STAY=25;
export function createStreetView({scene,light=null,materials,ground=()=>0}){
  const group=new THREE.Group();group.name='street-view';scene?.add(group);
  const bits=createBits({group,solid:materials.solid,floor:(x,z)=>ground(x,z)+0.01,n:24}),shape=arrowShape(),mat=new THREE.MeshStandardMaterial({vertexColors:true,roughness:0.6,side:THREE.DoubleSide});
  if(light)islandLit(mat,light.U,{taps:4,inside:materials.U&&{U:materials.U,glsl:ROOM_GLSL}});
  const Z=new THREE.Vector3(0,0,1),D=new THREE.Vector3(),all=Array.from({length:ARROWS},()=>{const m=new THREE.Mesh(shape,mat);m.visible=false;m.castShadow=false;group.add(m);return {m,t:1e9,from:new THREE.Vector3(),to:new THREE.Vector3(),secs:1,stays:false}});
  let next=0;
  return {
    group,
    arrow(from,to,secs,stays=false){
      const a=all[next++%ARROWS];a.from.copy(from);a.to.copy(to);a.t=0;a.secs=Math.max(0.03,secs);a.stays=stays;
      D.subVectors(a.to,a.from).normalize();a.m.quaternion.setFromUnitVectors(Z,D);
      // the point goes a little way in
      a.to.addScaledVector(D,-LEN+0.09);a.m.position.copy(a.from);a.m.visible=true;
    },
    puff(x,y,z,blood=false){bits.hit(x,y,z,blood,blood?7:10,blood?0.8:0.13)},
    update(dt){
      bits.update(dt);
      for(const a of all){if(!a.m.visible)continue;a.t+=dt;const u=a.t/a.secs;
        if(u<1){a.m.position.lerpVectors(a.from,a.to,u);a.m.scale.set(1.5,1.5,1);continue}
        if(!a.stays||a.t>a.secs+STAY){a.m.visible=false;continue}
        // it shivers as it strikes, and is gone in the end
        const s=a.t-a.secs;a.m.position.copy(a.to);D.subVectors(a.to,a.from).normalize();a.m.quaternion.setFromUnitVectors(Z,D);a.m.rotateX(Math.sin(s*70)*0.05*Math.exp(-s*7));a.m.scale.setScalar(1-ss(STAY-1,STAY,s)*0.99);
      }
    },
    dispose(){group.removeFromParent();bits.dispose();shape.dispose();mat.dispose()},
  };
}
