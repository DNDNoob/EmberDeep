// A tiny primitive batcher for merged, vertex-colored models: box, ellipsoid, pipe (a capsule-less tube between two points) and cone, each painted one
// hex color, then merged into one THREE.Mesh. The haunted house and the Groundskeeper are built with it. Import it, never paste a copy
// (see "Reuse, don't copy" in AGENTS.md).
//   const m=batch(material);  m.box(hex,x,y,z,sx,sy,sz,yaw|quaternion)  m.ellipsoid(...same)  m.pipe(hex,[x,y,z],[x,y,z],radius)  m.cone(...like box)
//   batch(material,{sides:3,open:true,detail:0})  cheaper shapes for small or many-times-repeated scenery: pipe sides (8), open pipe ends, ellipsoid
//                                                subdivisions (1; 0 is a 20-triangle one)
//   m.mesh(material=default)  merges what was painted into one Mesh (the parts are disposed)
import * as THREE from 'three';
import {mergeGeometries} from 'three/addons/utils/BufferGeometryUtils.js';

const unitBox=new THREE.BoxGeometry();
const unitSphere=new THREE.IcosahedronGeometry(1,1);
const unitPipe=new THREE.CylinderGeometry(1,1,1,8);
const unitCone=new THREE.ConeGeometry(1,1,7);
const axisY=new THREE.Vector3(0,1,0);
const color=new THREE.Color();
const SIZED=new Map();
const sized=(key,make)=>SIZED.get(key)||SIZED.set(key,make()).get(key);
/** A new batch whose mesh() defaults to `defaultMaterial`. */
export function batch(defaultMaterial,{sides=8,open=false,detail=1}={}){
  const parts=[];
  const sphere=detail===1?unitSphere:sized('s'+detail,()=>new THREE.IcosahedronGeometry(1,detail));
  const tube=sides===8&&!open?unitPipe:sized('p'+sides+open,()=>new THREE.CylinderGeometry(1,1,1,sides,1,open));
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
  const ellipsoid=(c,x,y,z,sx,sy,sz,angle)=>paint(sphere,c,x,y,z,sx,sy,sz,angle);
  const pipe=(c,a,b,r)=>{
    const from=new THREE.Vector3(...a),to=new THREE.Vector3(...b),v=to.clone().sub(from);
    const l=v.length(),m=from.addScaledVector(v,.5);
    if(l>0)paint(tube,c,m.x,m.y,m.z,r,l,r,new THREE.Quaternion().setFromUnitVectors(axisY,v.normalize()));
  };
  return {box,ellipsoid,pipe,cone:(...args)=>paint(unitCone,...args),mesh(material=defaultMaterial){
    const geometry=mergeGeometries(parts);
    for(const p of parts)p.dispose();
    return new THREE.Mesh(geometry,material);
  }};
}

/** For a hand-built model: under each group of `root`, merges the meshes that share a material into one, so a posed figure costs a few draw calls per
 *  joint instead of one per part. Groups still move as before; meshes in `keep` (ones posed on their own), meshes with children are left. */
export function mergeStatic(root,keep=new Set()){
  const groups=[],used=new Set();
  root.traverse(o=>{if(!o.isMesh)groups.push(o)});
  for(const group of groups){
    const byMaterial=new Map();
    for(const o of group.children){
      if(!o.isMesh||o.isInstancedMesh||o.children.length||keep.has(o))continue;
      if(!byMaterial.has(o.material))byMaterial.set(o.material,[]);
      byMaterial.get(o.material).push(o);
    }
    for(const [material,meshes] of byMaterial){
      if(meshes.length<2)continue;
      const parts=meshes.map(o=>{
        o.updateMatrix();used.add(o.geometry);
        const g=o.geometry.index?o.geometry.toNonIndexed():o.geometry.clone();
        return g.applyMatrix4(o.matrix);
      });
      const geometry=mergeGeometries(parts);
      for(const g of parts)g.dispose();
      if(!geometry)continue;
      group.remove(...meshes);
      group.add(new THREE.Mesh(geometry,material));
    }
    const clusters=new Map();   // instanced meshes of one shape and material become one cluster
    for(const o of group.children){
      if(!o.isInstancedMesh||o.children.length||o.instanceColor||keep.has(o))continue;
      const key=o.geometry.uuid+o.material.uuid;
      if(!clusters.has(key))clusters.set(key,[]);
      clusters.get(key).push(o);
    }
    for(const list of clusters.values()){
      if(list.length<2)continue;
      const all=new THREE.InstancedMesh(list[0].geometry,list[0].material,list.reduce((n,o)=>n+o.count,0));
      const own=new THREE.Matrix4(),matrix=new THREE.Matrix4();
      let at=0;
      for(const o of list){
        o.updateMatrix();own.copy(o.matrix);
        for(let i=0;i<o.count;i++){o.getMatrixAt(i,matrix);all.setMatrixAt(at++,matrix.premultiply(own))}
        o.dispose();
      }
      group.remove(...list);group.add(all);
    }
  }
  root.traverse(o=>{if(o.isMesh)used.delete(o.geometry)});
  for(const g of used)g.dispose();
}
