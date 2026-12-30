// What the Tega School's courtyard needs drawn that is not a person: the rope of the duel in every state of it (duel.js), swords let fall, and the
// arispring's water standing up out of the well while it fills at night (docs/aritor.md "The Tega School").
//   createYard({H,P,materials,light,scene}) -> {rope(state|null), swords([[x,z]..]), well(on), update(dt,eye), dispose()}      places in the school's own frame
import * as THREE from 'three';
import {Kit} from '../../assets/aritor-kit.js';
import {arispringJets} from '../../assets/aritor-props.js';
import {armModel} from '../../assets/held-things.js';
import {islandLit} from '../../island/standard.js';
import {ROOM_GLSL} from '../material.js';
import {WELL} from '../civic/tegaschool.js';
import {TAU} from '../../lib/math.js';

const SEG=64;
export function createYard({H,P,materials,light,scene}){
  const group=new THREE.Group(),own=[],solid=materials.solid;group.name='tega-yard';scene?.add(group);const g0=P.heightAt(...H.world(0,0));group.position.set(H.x,g0+0.015,H.z);group.rotation.y=H.yaw;group.visible=false;
  const add=(g,m=solid)=>{own.push(g);const q=new THREE.Mesh(g,m);group.add(q);q.visible=false;return q},hemp=[0.42,0.33,0.19];
  // the coil as it lies, and as it is thrown
  const coil=add((()=>{const k=new Kit();k.mat(6,{color:hemp});for(let r=0;r<3;r++){const p=[];for(let i=0;i<=30;i++){const a=i/30*TAU*1.02;p.push([Math.cos(a)*(0.30-r*0.035)+(r&1)*0.03,0.03+r*0.045+i*0.0006,Math.sin(a)*(0.27-r*0.03)])}k.tube(p,0.022,{seg:6})}k.tube([[0.28,0.03,0],[0.44,0.022,0.12],[0.52,0.022,0.30]],0.022,{seg:6});return k.build()})());
  const seg=(()=>{const k=new Kit();k.mat(6,{color:hemp});k.tube([[0,0,-0.5],[0,0,0.5]],0.019,{seg:6,caps:true});return k.build()})();own.push(seg);
  const line=new THREE.InstancedMesh(seg,solid,SEG);own.push(line);line.frustumCulled=false;line.count=0;group.add(line);
  const ring=add((()=>{const k=new Kit();k.mat(6,{color:hemp});const p=[];for(let i=0;i<=28;i++){const a=i/28*TAU;p.push([Math.cos(a),0,Math.sin(a)])}k.tube(p,0.055,{seg:6});return k.build()})());
  // wooden swords on the ground
  const wood=new THREE.MeshStandardMaterial({vertexColors:true,roughness:0.8,side:THREE.DoubleSide}),sg=armModel('woodsword');sg.rotateZ(Math.PI/2);own.push(wood);if(light)islandLit(wood,light.U,{taps:4,inside:materials.U&&{U:materials.U,glsl:ROOM_GLSL}});const swords=[0,1].map(i=>{const q=add(i?sg.clone():sg,wood);q.position.y=0.03;q.rotation.y=i*1.9+0.6;return q});
  const dish=add(armModel('platter'),wood);dish.geometry.computeBoundingBox();dish.geometry.boundingBox.max.y+=0.3;   // (indoors.js leaves out what lies lower than a hand over a floor)
  const water=add(arispringJets({lod:0}));water.scale.set(0.52,0.62,0.52);water.position.set(WELL.x,0.42,WELL.z);let on=0,want=0,t=0;
  const M=new THREE.Matrix4(),Q=new THREE.Quaternion(),A=new THREE.Vector3(),B=new THREE.Vector3(),D=new THREE.Vector3(),S=new THREE.Vector3(),Z=new THREE.Vector3(0,0,1);
  return {
    group,
    rope(r){
      coil.visible=!!r?.lie;if(r?.lie){coil.position.set(r.lie[0],r.lie[2]||0,r.lie[1]);coil.rotation.set(r.lie[2]?t*5:0,t*(r.lie[2]?7:0),0)}
      ring.visible=!!r?.loop;if(r?.loop){ring.position.set(r.loop[0],r.loop[1],r.loop[2]);ring.scale.set(r.loop[3],1,r.loop[3]);ring.rotation.set(r.loop[1]>1?0.25:0.06,0,0.05)}
      const L=r?.pts;let n=0;if(L)for(let i=0;i<L.length-1&&n<SEG;i++){A.set(...L[i]);B.set(...L[i+1]);const d=D.subVectors(B,A).length();if(d<1e-3)continue;Q.setFromUnitVectors(Z,D.divideScalar(d));M.compose(A.add(B).multiplyScalar(0.5),Q,S.set(1,1,d*1.04));line.setMatrixAt(n++,M)}
      if(n||line.count){line.count=n;line.instanceMatrix.needsUpdate=true}},
    // a plate somebody has set down on the floor of the barracks
    plate(p){dish.visible=!!p;if(p)dish.position.set(p[0],H.F-g0+0.012,p[1])},
    swords(L){swords.forEach((q,i)=>{q.visible=!!L[i];if(L[i]){q.position.x=L[i][0];q.position.z=L[i][1]}})},
    well(w){want=w?1:0},
    update(dt,eye){t+=dt;group.visible=Math.hypot(eye.x-H.x,eye.z-H.z)<120;if(!group.visible)return;on+=(want-on)*Math.min(1,dt*0.8);water.visible=on>0.03;if(water.visible){const k=on*(1+0.05*Math.sin(t*7)+0.03*Math.sin(t*11.3));water.scale.set(0.52*(0.6+0.4*on),0.62*k,0.52*(0.6+0.4*on));water.rotation.y=t*0.4}},
    dispose(){group.removeFromParent();for(const o of own)o.dispose?.()},
  };
}
