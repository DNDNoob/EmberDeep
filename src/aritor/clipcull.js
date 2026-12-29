// The lake's and the land's clip grids cut into eight wedges round the player, so that only the wedges in sight are drawn (the grids
// are centered on the eye, and most of each lies behind it). cullGrid(mesh,{y0,y1,half,was,wet}) -> {cull(frustum,x,z), meshes, dispose}
//   half/was: rebuild the grid with rings of this half size (the shader that morphs between rings is told)
//   wet(x0,z0,x1,z1): for the lake, whether there is any water in that square; a wedge showing none is left out
import * as THREE from 'three';
import {clipGrid} from '../island/gpu.js';
import {N,CELL,WORLD} from './config.js';

export function cullGrid(mesh,{y0,y1,half,was,cell,levels,wet,force=false}){
  if(half&&(half!==was||force)){
    mesh.geometry.dispose();mesh.geometry=clipGrid(half,levels,cell);
    const m=mesh.material;m.vertexShader=m.vertexShader.replace(`(g.z*${was.toFixed(1)})`,`(g.z*${half.toFixed(1)})`);
  }
  const geo=mesh.geometry,P=geo.attributes.position.array,I=geo.index.array,bins=Array.from({length:8},()=>[]),bounds=Array.from({length:8},()=>new Map());
  for(let t=0;t<I.length;t+=3){
    const a=I[t]*3,b=I[t+1]*3,c=I[t+2]*3,k=(Math.floor(Math.atan2(P[a+1]+P[b+1]+P[c+1],P[a]+P[b]+P[c])/(Math.PI/4))+8)%8,size=P[a+2];
    (bins[k][Math.round(Math.log2(size/cell))]??=[]).push(I[t],I[t+1],I[t+2]);
    let B=bounds[k].get(size);if(!B)bounds[k].set(size,B=[Infinity,Infinity,-Infinity,-Infinity]);
    for(const q of [a,b,c]){B[0]=Math.min(B[0],P[q]);B[1]=Math.min(B[1],P[q+1]);B[2]=Math.max(B[2],P[q]);B[3]=Math.max(B[3],P[q+1])}
  }
  // coarse rings first in each wedge's index, so that a stretch of dry inner rings can be left off its end
  const ends=[];
  const meshes=bins.map((rings,k)=>{
    const index=[],end=ends[k]=new Map();for(let l=rings.length-1;l>=0;l--){for(const v of rings[l]||[])index.push(v);end.set(cell*2**l,index.length)}
    const g=new THREE.BufferGeometry();g.setAttribute('position',geo.attributes.position);g.setIndex(new THREE.BufferAttribute(new Uint32Array(index),1));g.boundingSphere=geo.boundingSphere;
    const m=k?new THREE.Mesh(g,mesh.material):mesh;if(!k)mesh.geometry=g;m.frustumCulled=false;return m;
  });
  for(const m of meshes.slice(1))mesh.parent.add(m);
  const box=new THREE.Box3();
  const api={cull,meshes,finest:0,dispose:()=>{for(const m of meshes)m.geometry.dispose()}};   // finest: the cell of the finest ring in sight, Infinity for none
  function cull(frustum,x,z){
    api.finest=Infinity;
    for(let k=0;k<8;k++){
      let seen=false,finest=0,coarsest=0;
      for(const [size,B] of bounds[k]){
        // the ring snaps to steps of two cells; the margin covers that, the morph and the waves or ledges pushed sideways
        const s=2*size,ox=Math.floor(x/s)*s,oz=Math.floor(z/s)*s,pad=2*size+6;
        box.min.set(ox+B[0]*size-pad,y0,oz+B[1]*size-pad);box.max.set(ox+B[2]*size+pad,y1,oz+B[3]*size+pad);
        if(!frustum.intersectsBox(box)||wet&&!wet(box.min.x,box.min.z,box.max.x,box.max.z))continue;
        if(!seen||size<finest)finest=size;if(!seen||size>coarsest)coarsest=size;seen=true;
      }
      // (of a wedge behind the eye only the rings underfoot reach into sight)
      meshes[k].visible=seen;if(seen){api.finest=Math.min(api.finest,finest);const from=ends[k].get(coarsest*2)??0;meshes[k].geometry.setDrawRange(from,ends[k].get(finest)-from)}
    }
  }
  return api;
}
// whether a square of the plan has any water in it, from its height map (a summed table over 64 m squares; beyond the map is lake)
export function waterIn(height){
  const S=16,n=N/S,sum=new Int32Array((n+1)*(n+1));
  for(let j=0;j<n;j++)for(let i=0;i<n;i++){
    let w=0;for(let y=j*S;!w&&y<(j+1)*S;y++)for(let x=i*S;x<(i+1)*S;x++)if(height[y*N+x]<1.5){w=1;break}
    sum[(j+1)*(n+1)+i+1]=w+sum[j*(n+1)+i+1]+sum[(j+1)*(n+1)+i]-sum[j*(n+1)+i];
  }
  const size=S*CELL,at=(i,j)=>sum[j*(n+1)+i];
  return (x0,z0,x1,z1)=>{
    const a=Math.floor((x0-WORLD.x0)/size),b=Math.floor((z0-WORLD.z0)/size),c=Math.floor((x1-WORLD.x0)/size)+1,d=Math.floor((z1-WORLD.z0)/size)+1;
    if(a<0||b<0||c>n||d>n)return true;
    return at(c,d)-at(a,d)-at(c,b)+at(a,b)>0;
  };
}
