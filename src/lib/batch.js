// A tiny primitive batcher for merged, vertex-colored models: box, ellipsoid, pipe (a capsule-less tube between two points) and cone, each painted one
// hex color, then merged into one THREE.Mesh. The haunted house and the Groundskeeper are built with it. Import it, never paste a copy
// (see "Reuse, don't copy" in AGENTS.md).
//   const m=batch(material);  m.box(hex,x,y,z,sx,sy,sz,yaw|quaternion)  m.ellipsoid(...same)  m.pipe(hex,[x,y,z],[x,y,z],radius)  m.cone(...like box)
//   m.mesh(material=default)  merges what was painted into one Mesh (the parts are disposed)
import * as THREE from 'three';
import {mergeGeometries} from 'three/addons/utils/BufferGeometryUtils.js';

const unitBox=new THREE.BoxGeometry();
const unitSphere=new THREE.IcosahedronGeometry(1,1);
const unitPipe=new THREE.CylinderGeometry(1,1,1,8);
const unitCone=new THREE.ConeGeometry(1,1,7);
const axisY=new THREE.Vector3(0,1,0);
const color=new THREE.Color();
/** A new batch whose mesh() defaults to `defaultMaterial`. */
export function batch(defaultMaterial){
  const parts=[];
  function paint(geometry,c,x,y,z,sx,sy,sz,rotation){
    const g=geometry.index?geometry.toNonIndexed():geometry.clone();
    g.scale(sx,sy,sz);
    if(typeof rotation==='number')g.rotateY(rotation);
    else if(rotation)g.applyQuaternion(rotation);
    g.translate(x,y,z);
    color.setHex(c);
    const colors=new Float32Array(g.attributes.position.count*3);
    for(let i=0;i<colors.length;i+=3)color.toArray(colors,i);
    g.setAttribute('color',new THREE.BufferAttribute(colors,3));
    parts.push(g);
  }
  const box=(c,x,y,z,sx,sy,sz,angle)=>paint(unitBox,c,x,y,z,sx,sy,sz,angle);
  const ellipsoid=(c,x,y,z,sx,sy,sz,angle)=>paint(unitSphere,c,x,y,z,sx,sy,sz,angle);
  const pipe=(c,a,b,r)=>{
    const from=new THREE.Vector3(...a),to=new THREE.Vector3(...b),v=to.clone().sub(from);
    const l=v.length(),m=from.addScaledVector(v,.5);
    if(l>0)paint(unitPipe,c,m.x,m.y,m.z,r,l,r,new THREE.Quaternion().setFromUnitVectors(axisY,v.normalize()));
  };
  return {box,ellipsoid,pipe,cone:(...args)=>paint(unitCone,...args),mesh(material=defaultMaterial){
    const geometry=mergeGeometries(parts);
    for(const p of parts)p.dispose();
    return new THREE.Mesh(geometry,material);
  }};
}
