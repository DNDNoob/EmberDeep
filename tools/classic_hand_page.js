// The browser side of tools/classic_hand_bake.mjs: the hand of a shared body, its fingers closed as own-arms.js closes them, as plain meshes.
import * as THREE from 'three';
import {sharedArms} from '../src/assets/shared-person.js';
import {measures,gripOf,detail,fingerTips} from '../src/assets/own-arms.js';
import {simplify} from '../src/sculpt.js';

const K=0.608,X=new THREE.Vector3(1,0,0),Z=new THREE.Vector3(0,0,1),q=new THREE.Quaternion(),E=new THREE.Euler();
// from the hanging left hand to the classic frame: fingers along +x, the back up, the thumb on +z; figure meters
const turn=v=>[-v.y*K,v.x*K,v.z*K];
window.bakeHands=async(body,poses)=>{
  const out={},grips={};
  for(const [name,p] of Object.entries(poses)){
    const A=await sharedArms({body}),R=A.rig;A.root.updateMatrixWorld(true);const tips=fingerTips(A),H=measures(R,tips,'l'),mesh=A.arms.l.find(m=>m.material.name==='handskin');detail(mesh,'l',R,tips);
    const g=gripOf(H,p.r||0.0135,p.slant||1.3);R.reset();
    for(const f of ['index','middle','ring','pinky'])for(let i=0;i<3;i++){const b=p.bend?p.bend[f==='index'?0:f==='middle'?1:f==='ring'?2:3]*[1,1.25,0.8][i]:g.turns[f][i];
      R.turn(f+'_0'+(i+1)+'_l',i||p.bend?q.setFromAxisAngle(Z,-b):g.turns[f].first)}
    if(!p.bend)for(let i=0;i<3;i++)R.turn('thumb_0'+(i+1)+'_l',q.setFromEuler(E.set(...g.thumb.slice(i*3,i*3+3))));
    A.root.updateMatrixWorld(true);
    const G=mesh.geometry,S=G.attributes.aSkin,n=G.attributes.position.count,v=new THREE.Vector3(),P=[],from=[],seen=new Map(),of=[],T=[],h=R.at('hand_l');
    for(let i=0;i<n;i++){mesh.getVertexPosition(i,v).applyMatrix4(mesh.matrixWorld);v.sub(h);const k=v.toArray().map(q=>q.toFixed(5)).join();if(!seen.has(k)){seen.set(k,P.length/3);P.push(...turn(v));from.push(i)}of[i]=seen.get(k)}
    const I=G.index;for(let i=0;i<I.count;i+=3){const t=[0,1,2].map(k=>of[I.getX(i+k)]);if(t[0]!==t[1]&&t[1]!==t[2]&&t[0]!==t[2]&&t.every(v=>P[v*3]>-0.052))T.push(...t)}   // (the rest of the arm is a sleeve's)
    grips[name]=p.bend?null:{p:turn(g.at).map(q=>+q.toFixed(5)),d:turn(g.axis).map(q=>+(q/K).toFixed(5))};
    let M={P:new Float32Array(P),T:new Int32Array(T)};
    out[name]=p.tris.map(want=>{
      M=simplify(M,want);const g2=new THREE.BufferGeometry();g2.setAttribute('position',new THREE.BufferAttribute(new Float32Array(M.P),3));g2.setIndex([...M.T]);g2.computeVertexNormals();
      const tint=[];for(let i=0;i<M.P.length/3;i++){let b=0,bd=1e9;for(let j=0;j<from.length;j++){const d=(P[j*3]-M.P[i*3])**2+(P[j*3+1]-M.P[i*3+1])**2+(P[j*3+2]-M.P[i*3+2])**2;if(d<bd){bd=d;b=from[j]}}
        const along=S.getW(b)*1000,crease=S.getY(b)*Math.exp(-along*along*0.12);tint.push(S.getZ(b),crease,S.getX(b))}
      return {pos:[...M.P],nor:[...g2.attributes.normal.array],tint,idx:[...M.T]}});
  }
  return {out,grips};
};
