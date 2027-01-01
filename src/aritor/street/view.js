// What a blow or a shot in the street needs drawn that is not a person or an animal: the arrow on its way (and standing where it struck a wall or
// the ground), and dust or, with the setting for it on, blood. And the marks a hurt animal leaves behind it on the ground: drops with
// that setting on, otherwise torn turf and hoof scuffs.
//   createStreetView({scene,light,materials,ground(x,z)}) -> {arrow(from,to,seconds,stays), puff(x,y,z,blood), mark(x,y,z,blood), update(dt), dispose()}   from, to: {x,y,z}
import * as THREE from 'three';
import {arrowShape} from '../../assets/held-things.js';
import {islandLit} from '../../island/standard.js';
import {ROOM_GLSL} from '../material.js';
import {createBits} from '../bits.js';
import {smoothstep as ss} from '../../lib/math.js';

const ARROWS=8,LEN=0.7,STAY=25,MARKS=96,BLOBS=6,RIM=7,LAST=100;
// The marks lie on the ground as it is: every point of every one is set down on it by itself, so they bend over stones and banks. One mesh in the
// world's own places (the island's light reads those), the oldest mark written over first.
function createMarks({group,material,ground}){
  const per=BLOBS*(RIM+1),n=MARKS*per,g=new THREE.BufferGeometry(),pos=new Float32Array(n*3),col=new Float32Array(n*3),nor=new Float32Array(n*3),idx=[];
  for(let i=0;i<n;i++)nor[i*3+1]=1;
  for(let b=0;b<MARKS*BLOBS;b++){const o=b*(RIM+1);for(let i=0;i<RIM;i++)idx.push(o,o+1+i,o+1+(i+1)%RIM)}
  for(const [k,a] of [['position',pos],['color',col],['normal',nor]])g.setAttribute(k,new THREE.BufferAttribute(a,3).setUsage(THREE.DynamicDrawUsage));
  g.setIndex(idx);const mesh=new THREE.Mesh(g,material);mesh.frustumCulled=false;mesh.visible=false;mesh.receiveShadow=true;group.add(mesh);
  const born=new Float32Array(MARKS).fill(-1e9);let next=0,t=0,px=0,pz=0;
  const gone=m=>{pos.fill(0,m*per*3,(m+1)*per*3);born[m]=-1e9;g.attributes.position.needsUpdate=true};
  return {
    add(x,y,z,red){
      const m=next++%MARKS,way=Math.atan2(x-px,z-pz),sn=Math.sin(way),cs=Math.cos(way);px=x;pz=z;born[m]=t;mesh.visible=true;
      for(let b=0;b<BLOBS;b++){
        const big=b<2,side=big?(b?1:-1)*(0.07+Math.random()*0.04):(Math.random()-0.5)*0.42,on=(Math.random()-0.5)*(big?0.22:0.6),r=red?(big?0.045+Math.random()*0.04:0.012+Math.random()*0.022):(big?0.062:0.014+Math.random()*0.02),long=red?1+Math.random()*0.5:big?1.7:1.1;
        const cx=x+sn*on+cs*side,cz=z+cs*on-sn*side,shade=0.75+Math.random()*0.4,c=red?[0.10,0.004,0.003]:[0.20,0.125,0.062];
        for(let i=0;i<=RIM;i++){
          const a=i/RIM*Math.PI*2,q=i?r*(0.78+Math.random()*0.4):0,u=Math.cos(a)*q*long,v=Math.sin(a)*q,vx=cx+sn*u+cs*v,vz=cz+cs*u-sn*v,k=((m*BLOBS+b)*(RIM+1)+i)*3,h=ground(vx,vz);
          pos[k]=vx;pos[k+1]=(Math.abs(h-y)<0.6?h:y)+0.014+b*0.0006;pos[k+2]=vz;for(let j=0;j<3;j++)col[k+j]=c[j]*shade*(i?1.15:0.8);
        }
      }
      g.attributes.position.needsUpdate=g.attributes.color.needsUpdate=true;
    },
    update(dt){if(!mesh.visible)return;t+=dt;let any=false;for(let m=0;m<MARKS;m++){if(born[m]<-1e8)continue;if(t-born[m]>LAST)gone(m);else any=true}mesh.visible=any},
    dispose(){mesh.removeFromParent();g.dispose()},
  };
}
export function createStreetView({scene,light=null,materials,ground=()=>0}){
  const group=new THREE.Group();group.name='street-view';scene?.add(group);
  const bits=createBits({group,solid:materials.solid,floor:(x,z)=>ground(x,z)+0.01,n:24}),shape=arrowShape(),mat=new THREE.MeshStandardMaterial({vertexColors:true,roughness:0.6,side:THREE.DoubleSide}),wet=new THREE.MeshStandardMaterial({vertexColors:true,roughness:0.9,polygonOffset:true,polygonOffsetFactor:-2,polygonOffsetUnits:-2});
  if(light)for(const m of [mat,wet])islandLit(m,light.U,{taps:4,inside:materials.U&&{U:materials.U,glsl:ROOM_GLSL}});
  const Z=new THREE.Vector3(0,0,1),D=new THREE.Vector3(),all=Array.from({length:ARROWS},()=>{const m=new THREE.Mesh(shape,mat);m.visible=false;m.castShadow=false;group.add(m);return {m,t:1e9,from:new THREE.Vector3(),to:new THREE.Vector3(),secs:1,stays:false}});
  const marks=createMarks({group,material:wet,ground});let next=0;
  return {
    group,
    arrow(from,to,secs,stays=false){
      const a=all[next++%ARROWS];a.from.copy(from);a.to.copy(to);a.t=0;a.secs=Math.max(0.03,secs);a.stays=stays;
      D.subVectors(a.to,a.from).normalize();a.m.quaternion.setFromUnitVectors(Z,D);
      // the point goes a little way in
      a.to.addScaledVector(D,-LEN+0.09);a.m.position.copy(a.from);a.m.visible=true;
    },
    puff(x,y,z,blood=false){bits.hit(x,y,z,blood,blood?7:10,blood?0.8:0.13)},
    mark(x,y,z,blood=false){marks.add(x,y,z,blood)},
    update(dt){
      bits.update(dt);marks.update(dt);
      for(const a of all){if(!a.m.visible)continue;a.t+=dt;const u=a.t/a.secs;
        if(u<1){a.m.position.lerpVectors(a.from,a.to,u);a.m.scale.set(1.5,1.5,1);continue}
        if(!a.stays||a.t>a.secs+STAY){a.m.visible=false;continue}
        // it shivers as it strikes, and is gone in the end
        const s=a.t-a.secs;a.m.position.copy(a.to);D.subVectors(a.to,a.from).normalize();a.m.quaternion.setFromUnitVectors(Z,D);a.m.rotateX(Math.sin(s*70)*0.05*Math.exp(-s*7));a.m.scale.setScalar(1-ss(STAY-1,STAY,s)*0.99);
      }
    },
    dispose(){group.removeFromParent();bits.dispose();marks.dispose();shape.dispose();mat.dispose();wet.dispose()},
  };
}
