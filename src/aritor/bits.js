// Dust thrown up by a blow or, with the setting for it on, blood: small balls that fly, slow and settle. The arena's sand (arena/things.js) and the
// street (street/view.js) use the same.
//   createBits({group,solid,floor(x,z),n}) -> {hit(x,y,z,blood,n,size), update(dt), clear(), dispose()}   solid: materials.solid; floor: what they come to rest on
import * as THREE from 'three';
import {Kit} from '../assets/aritor-kit.js';
import {TAU} from '../lib/math.js';

export function createBits({group,solid,floor,n:max=48}){
  const own=[],bits=[],M=new THREE.Matrix4(),Q=new THREE.Quaternion(),P=new THREE.Vector3(),S=new THREE.Vector3();
  const many=color=>{const k=new Kit();k.mat(15,{color,ao:1});k.sphere(0,0,0,1,1,1,{seg:7,rings:5});const g=k.build(),q=new THREE.InstancedMesh(g,solid,max);own.push(g,q);q.count=0;q.visible=false;q.frustumCulled=false;group.add(q);return q};
  const dust=many([0.55,0.44,0.28]),blood=many([0.20,0.006,0.006]),set=(q,i,b,s,h)=>q.setMatrixAt(i,M.compose(P.set(b.x,b.y,b.z),Q,S.set(s,s*h,s)));
  const show=(q,n)=>{q.visible=n>0;q.count=n;if(n)q.instanceMatrix.needsUpdate=true};
  return {
    hit(x,y,z,red,n=5,size=1){for(let i=0;i<n;i++){if(bits.length>=max*2)break;const a=Math.random()*TAU,v=0.6+Math.random()*1.6;bits.push({x,y,z,floor:floor(x,z),vx:Math.cos(a)*v,vy:red?0.6+Math.random()*1.6:0.4+Math.random()*0.8,vz:Math.sin(a)*v,t:0,red,s:size*(red?0.018+Math.random()*0.026:0.05+Math.random()*0.09),life:red?0.6:0.8+Math.random()*0.5})}},
    update(dt){
      let i=0,j=0;for(let k=bits.length-1;k>=0;k--){const b=bits[k];b.t+=dt;if(b.t>b.life){bits.splice(k,1);continue}
        b.vy-=dt*(b.red?6:0.9);b.x+=b.vx*dt;b.y=Math.max(b.floor,b.y+b.vy*dt);b.z+=b.vz*dt;if(!b.red){b.vx*=1-dt*2;b.vz*=1-dt*2}
        const u=b.t/b.life,s=b.red?b.s:b.s*(1+u*1.6)*(1-u*u);if(b.red){if(i<max)set(blood,i++,b,s,1.3)}else if(j<max)set(dust,j++,b,s,0.7)}
      show(blood,i);show(dust,j);
    },
    clear(){bits.length=0;show(blood,0);show(dust,0)},
    dispose(){for(const o of own){o.removeFromParent?.();o.dispose()}},
  };
}
