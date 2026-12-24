// node tools/chunks_test.mjs  -- src/lib/chunks.js: the chunks of a whole-floor mesh hold every triangle once, their bounds contain them. No browser.
import * as THREE from 'three';
import {chunkMesh} from '../src/lib/chunks.js';
let fails=0;const ok=(c,m)=>{if(c)console.log('ok  ',m);else{fails++;console.log('FAIL',m)}};
let seed=7;const rnd=()=>(seed=(seed*16807)%2147483647)/2147483647;
// triangles scattered over a 40x48 floor, two material groups, plus one triangle under the whole map
function soup(n){
  const pos=new Float32Array(n*9),tag=new Float32Array(n*3);
  for(let t=0;t<n;t++){const x=rnd()*40,z=rnd()*48,wide=t===0?40:0.5;
    for(let c=0;c<3;c++)pos.set([x+(c===1?wide:0),rnd()*3,z+(c===2?wide:0)],t*9+c*3);
    tag.fill(t,t*3,t*3+3)}
  const g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.BufferAttribute(pos,3));g.setAttribute('tag',new THREE.BufferAttribute(tag,1));
  return g;
}
// each triangle as one string, keyed by the number it carries, with the material it is drawn with
function triangles(g,ranges){
  const p=g.attributes.position,tag=g.attributes.tag,out=[];
  for(const [first,count,m] of ranges)for(let i=first;i<first+count;i+=3){
    const v=[];for(let c=0;c<3;c++)v.push(p.getX(i+c),p.getY(i+c),p.getZ(i+c),tag.getX(i+c));
    out.push(m+':'+v.join());
  }
  return out;
}
const rangesOf=(part,grouped)=>grouped?part.groups.map(g=>[g.start,g.count,g.materialIndex]):[[part.drawRange.start,part.drawRange.count,0]];
function check(name,mesh,grouped,whole){
  const g=mesh.geometry,parts=mesh.children.filter(c=>c.visible);
  const got=parts.flatMap(c=>triangles(g,rangesOf(c.geometry,grouped)));
  ok(parts.length>1,`${name}: ${parts.length} chunks`);
  ok(got.length===whole.length&&got.sort().join('|')===[...whole].sort().join('|'),`${name}: the chunks' ${got.length} triangles are the original ${whole.length}, each with its material`);
  let out=0;const v=new THREE.Vector3();
  for(const c of parts)for(const [first,count] of rangesOf(c.geometry,grouped))for(let i=first;i<first+count;i++){
    v.fromBufferAttribute(g.attributes.position,i);
    if(!c.geometry.boundingBox.containsPoint(v)||!c.geometry.boundingSphere.containsPoint(v))out++;
  }
  ok(out===0,`${name}: every corner is inside its chunk's box and sphere`);
  ok(parts.every(c=>c.frustumCulled&&c.geometry.attributes.position===g.attributes.position),`${name}: chunks are culled and share the parent's buffers`);
}
{ // a grouped mesh, like the walls
  const g=soup(4000);g.addGroup(0,6000,0);g.addGroup(6000,6000,1);
  const mesh=new THREE.Mesh(g,[new THREE.MeshBasicMaterial(),new THREE.MeshBasicMaterial()]);
  const whole=triangles(g,g.groups.map(q=>[q.start,q.count,q.materialIndex]));
  chunkMesh(mesh);check('grouped',mesh,true,whole);
  ok(!mesh.layers.test(new THREE.Layers()),'the whole mesh is no longer drawn by a camera');
  const n=mesh.children.length;let freed=0;for(const c of mesh.children)c.geometry.addEventListener('dispose',()=>freed++);
  g.dispose();ok(freed===n&&!mesh.children.length,'disposing the mesh geometry frees the chunks');
}
{ // one buffer refilled, like the maze decor
  const g=soup(4000),mesh=new THREE.Mesh(g,new THREE.MeshBasicMaterial());
  for(const [name,n] of [['refilled, full',4000],['refilled, shorter',900]]){
    const fresh=soup(n);for(const k of ['position','tag'])g.attributes[k].array.set(fresh.attributes[k].array);
    g.setDrawRange(0,n*3);
    const whole=triangles(g,[[0,n*3,0]]),before=mesh.children.slice();
    chunkMesh(mesh);check(name,mesh,false,whole);
    ok(before.every((c,i)=>mesh.children[i]===c),`${name}: chunk meshes are reused`);
  }
}
{ // too small to be worth it
  const mesh=new THREE.Mesh(soup(20),new THREE.MeshBasicMaterial());chunkMesh(mesh);
  ok(!mesh.children.length&&mesh.layers.test(new THREE.Layers()),'a small mesh is left alone');
}
console.log(fails?fails+' failed':'all passed');process.exit(fails?1:0);
