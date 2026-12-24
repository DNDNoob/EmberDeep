// Spatial chunks for a static mesh that covers a whole floor, so each camera (the view, and above all the six faces of every point
// light's shadow cube) draws only the part it can see. chunkMesh() sorts the mesh's triangles, whole and in place, by the square of
// floor their middle stands on (within each material group, keeping their order), then hangs one child Mesh per square on it. The
// children share the parent's buffers and materials and differ only in draw range and bounds. The parent keeps its complete geometry,
// for anything that reads or clones it, but moves to a layer no camera draws.
// Call it again after rewriting the buffers (the maze decor): the same children are reused. Disposing the parent's geometry frees them.
// The mesh must not be indexed, and the parent's shape in a vertex shader may not move further than `pad`.
import * as THREE from 'three';

export const CHUNK_TILES=8;
const HIDDEN_LAYER=31,MIN_TRIANGLES=2000,SPAN=256,MID=128;
const state=new WeakMap(),counts=new Int32Array(SPAN*SPAN);

// every distinct array behind the attributes, with its numbers per vertex (an interleaved buffer only once)
function arraysOf(geometry){
  const out=new Map();
  for(const a of Object.values(geometry.attributes)){
    if(a.isInterleavedBufferAttribute)out.set(a.data.array,a.data.stride);
    else out.set(a.array,a.itemSize);
  }
  return out;
}
// Stable counting sort of the triangles in vertices [start,start+count) by chunk; returns [key, first vertex, vertex count] per chunk.
function sortSpan(arrays,position,start,count,cell){
  const n=count/3|0,keys=new Uint16Array(n),p=position.array??position.data.array;
  const stride=position.isInterleavedBufferAttribute?position.data.stride:position.itemSize,off=position.offset??0;
  let lo=SPAN*SPAN,hi=-1,sorted=true;
  for(let t=0;t<n;t++){
    const a=(start+t*3)*stride+off,b=a+stride,c=b+stride;
    const x0=p[a],x1=p[b],x2=p[c],z0=p[a+2],z1=p[b+2],z2=p[c+2];
    let key=0;   // a triangle wider than a chunk (a floor under a whole map) shares chunk 0, so it does not stretch a small one's bounds
    if(Math.max(x0,x1,x2)-Math.min(x0,x1,x2)<=cell&&Math.max(z0,z1,z2)-Math.min(z0,z1,z2)<=cell){
      const cx=Math.min(SPAN-1,Math.max(0,Math.floor((x0+x1+x2)/(3*cell))+MID)),cz=Math.min(SPAN-1,Math.max(0,Math.floor((z0+z1+z2)/(3*cell))+MID));
      key=cz*SPAN+cx;
    }
    keys[t]=key;counts[key]++;
    if(t&&key<keys[t-1])sorted=false;
    if(key<lo)lo=key;if(key>hi)hi=key;
  }
  const ranges=[];
  let at=0;
  for(let k=lo;k<=hi;k++){
    const c=counts[k];if(!c)continue;
    ranges.push([k,start+at*3,c*3]);counts[k]=at;at+=c;   // counts now holds where this chunk's next triangle goes
  }
  if(!sorted){
    // neighbours in the buffer mostly share a chunk (it was built tile by tile, object by object), so move them a run at a time
    const runs=[];
    for(let t=0;t<n;){const k=keys[t];let e=t+1;while(e<n&&keys[e]===k)e++;runs.push(t,e-t,counts[k]);counts[k]+=e-t;t=e}
    for(const [array,size] of arrays){
      const from=array.slice(start*size,(start+n*3)*size),len=size*3;
      for(let r=0;r<runs.length;r+=3)array.set(from.subarray(runs[r]*len,(runs[r]+runs[r+1])*len),start*size+runs[r+2]*len);
    }
  }
  for(let k=lo;k<=hi;k++)counts[k]=0;
  return ranges;
}
// Box and sphere of some vertex ranges, read straight from the array: this walks a whole floor's vertices twice.
function setBounds(geometry,position,ranges,pad){
  const box=geometry.boundingBox??=new THREE.Box3(),sphere=geometry.boundingSphere??=new THREE.Sphere();
  const interleaved=position.isInterleavedBufferAttribute,p=interleaved?position.data.array:position.array;
  const stride=interleaved?position.data.stride:position.itemSize,off=interleaved?position.offset:0;
  let x0=Infinity,y0=Infinity,z0=Infinity,x1=-Infinity,y1=-Infinity,z1=-Infinity,r=0;
  for(let q=0;q<ranges.length;q++){
    const first=ranges[q][0]*stride+off,end=first+ranges[q][1]*stride;
    for(let i=first;i<end;i+=stride){
      const x=p[i],y=p[i+1],z=p[i+2];
      if(x<x0)x0=x;if(x>x1)x1=x;if(y<y0)y0=y;if(y>y1)y1=y;if(z<z0)z0=z;if(z>z1)z1=z;
    }
  }
  box.min.set(x0,y0,z0);box.max.set(x1,y1,z1);box.getCenter(sphere.center);
  const {x:cx,y:cy,z:cz}=sphere.center;
  for(let q=0;q<ranges.length;q++){
    const first=ranges[q][0]*stride+off,end=first+ranges[q][1]*stride;
    for(let i=first;i<end;i+=stride){
      const dx=p[i]-cx,dy=p[i+1]-cy,dz=p[i+2]-cz,d=dx*dx+dy*dy+dz*dz;
      if(d>r)r=d;
    }
  }
  box.expandByScalar(pad);sphere.radius=Math.sqrt(r)+pad;
}

export function chunkMesh(mesh,{cell=CHUNK_TILES,pad=0.25}={}){
  if(!mesh.isMesh||mesh.isInstancedMesh||mesh.geometry.index)return mesh;
  const geometry=mesh.geometry,position=geometry.attributes.position;
  if(!position)return mesh;
  const range=geometry.drawRange,total=Math.min(position.count-range.start,range.count);
  let own=state.get(mesh);
  if(!own){
    if(total<MIN_TRIANGLES*3)return mesh;
    state.set(mesh,own=[]);
    mesh.layers.set(HIDDEN_LAYER);
    geometry.addEventListener('dispose',()=>{for(const c of own){c.geometry.dispose();c.removeFromParent()}own.length=0});
  }
  const grouped=Array.isArray(mesh.material),arrays=arraysOf(geometry),chunks=new Map();
  for(const g of grouped?geometry.groups:[{start:range.start,count:total,materialIndex:0}]){
    if(g.count<3)continue;
    for(const [key,first,count] of sortSpan(arrays,position,g.start,g.count,cell)){
      let list=chunks.get(key);if(!list)chunks.set(key,list=[]);
      list.push([first,count,g.materialIndex]);
    }
  }
  let i=0;
  for(const ranges of chunks.values()){
    let child=own[i];
    if(!child){
      const part=new THREE.BufferGeometry();
      for(const name in geometry.attributes)part.setAttribute(name,geometry.attributes[name]);
      child=own[i]=new THREE.Mesh(part,mesh.material);
      child.name='chunk';
      child.castShadow=mesh.castShadow;child.receiveShadow=mesh.receiveShadow;child.renderOrder=mesh.renderOrder;
      mesh.add(child);
    }
    const part=child.geometry;
    part.clearGroups();
    if(grouped){for(const [first,count,m] of ranges)part.addGroup(first,count,m);part.setDrawRange(0,Infinity)}
    else part.setDrawRange(ranges[0][0],ranges[0][1]);
    setBounds(part,position,ranges,pad);
    child.visible=true;i++;
  }
  for(;i<own.length;i++){own[i].visible=false;own[i].geometry.clearGroups();own[i].geometry.setDrawRange(0,0)}
  return mesh;
}
