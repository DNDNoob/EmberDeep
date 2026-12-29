// Many geometries of the city's mesh format made into one, a slice at a time.
import * as THREE from 'three';

const KEYS=['position','normal','uv','color','mt','fc'];
export const STEP=14000;   // vertices touched between two yields
// one geometry out of many already in world space, or placed by [geometry,x,y,z,yaw,scale]; a generator, one part a step
export function*merge(parts){
  if(parts.length===1&&!parts[0][0]){const g=parts[0];return g}
  let nv=0,ni=0;for(const p of parts){const g=p[0]||p;nv+=g.attributes.position.count;ni+=g.index.count}
  if(!nv)return null;
  const size=parts.length?KEYS.map(k=>(parts[0][0]||parts[0]).attributes[k].itemSize):[],out=[],box=new THREE.Box3();
  for(let j=0;j<KEYS.length;j++){out.push(new Float32Array(nv*size[j]));if(nv>STEP)yield}
  const I=new Uint32Array(ni);let v=0,i=0,since=0;
  for(const p of parts){
    const g=p[0]||p,n=g.attributes.position.count,src=g.index.array;
    for(let a=0;a<n;a+=STEP){
      const m=Math.min(STEP,n-a);KEYS.forEach((k,j)=>out[j].set(g.attributes[k].array.subarray(a*size[j],(a+m)*size[j]),(v+a)*size[j]));
      move(out[0],out[1],v+a,m,p[0]?p[1]:0,p[0]?p[2]:0,p[0]?p[3]:0,p[0]&&p[4]||0,p[0]?p[5]??1:1,box);
      if((since+=m)>=STEP){since=0;yield}
    }
    for(let a=0;a<src.length;a+=STEP*3){const end=Math.min(src.length,a+STEP*3);for(let q=a;q<end;q++)I[i+q]=src[q]+v;if(src.length>STEP*3)yield}
    v+=n;i+=src.length;
  }
  const m=new THREE.BufferGeometry();KEYS.forEach((k,j)=>m.setAttribute(k,new THREE.BufferAttribute(out[j],size[j])));m.setIndex(new THREE.BufferAttribute(I,1));
  m.boundingBox=box;m.boundingSphere=box.getBoundingSphere(new THREE.Sphere());return m;
}
export function move(P,N,v,n,x,y,z,yaw,s,box){
  const c=Math.cos(yaw),q=Math.sin(yaw),lo=box.min,hi=box.max;
  for(let i=v*3;i<(v+n)*3;i+=3){const a=P[i]*s,b=P[i+2]*s,d=N[i],e=N[i+2],X=P[i]=a*c+b*q+x,Y=P[i+1]=P[i+1]*s+y,Z=P[i+2]=b*c-a*q+z;N[i]=d*c+e*q;N[i+2]=e*c-d*q;
    if(X<lo.x)lo.x=X;if(Y<lo.y)lo.y=Y;if(Z<lo.z)lo.z=Z;if(X>hi.x)hi.x=X;if(Y>hi.y)hi.y=Y;if(Z>hi.z)hi.z=Z}
}
