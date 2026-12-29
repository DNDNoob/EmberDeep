// What stands in rows out in the country: vines, hedges, dry stone walls and rail fences, a length at a time where growth.js puts them.
// Past the reach of these the ground draws its own (ground.js). createCrops({P,trees,growth,quality}) -> {update(eye),stats,dispose}
import * as THREE from 'three';
import {WORLD} from '../config.js';
import {CELL} from './growth.js';
import {FARM} from '../../assets/setil-plants.js';
import {setDense} from '../../assets/aritor-plants.js';

const REACH={low:{near:20,mid:90},medium:{near:30,mid:130},high:{near:40,mid:170}},CAP={vine:[900,15000],hedge:[260,3200],wall:[140,1800],fence:[140,1800]};
export function createCrops({trees,growth,quality='high'}){
  const Q=REACH[quality]||REACH.medium,{kit:K,group:G,shadowGroup:S}=trees,{mat,depth,batch}=K,geos=[],group=new THREE.Group(),shadow=new THREE.Group();
  group.name='crops';group.matrixAutoUpdate=shadow.matrixAutoUpdate=false;G.add(group);S.add(shadow);
  const sets=Object.entries(FARM).map(([k,make])=>{setDense(1);const g0=make(0),g1=make(1),c=CAP[k],set={k,near:batch(g0,mat,c[0],group),mid:batch(g1,mat,c[1],group),cast:batch(g1,depth,c[0]*2,shadow)};geos.push(g0,g1);set.cast.m.layers.set(3);return set});
  const last=new THREE.Vector2(1e9,1e9),data=new Float32Array(8),stats={near:0,mid:0};
  const update=eye=>{
    if(Math.hypot(eye.x-last.x,eye.z-last.y)<4)return;last.set(eye.x,eye.z);for(const s of sets)s.near.n=s.mid.n=s.cast.n=0;
    // (from high up it is all the ground's)
    if(!(eye.x>WORLD.x0+Q.mid&&eye.z>WORLD.z0+Q.mid&&eye.z<WORLD.z0+WORLD.size-Q.mid))for(let i=Math.floor((eye.x-Q.mid)/CELL);i<=(eye.x+Q.mid)/CELL;i++)for(let j=Math.floor((eye.z-Q.mid)/CELL);j<=(eye.z+Q.mid)/CELL;j++){
      const R=growth.rows(i,j);for(const s of sets){const L=R[s.k];for(let k=0;k<L.length;k+=5){const d=Math.hypot(L[k]-eye.x,L[k+2]-eye.z,(L[k+1]-eye.y)*.8);if(d>Q.mid)continue;
        const r=L[k+4];data[0]=L[k];data[1]=L[k+1]-.03;data[2]=L[k+2];data[3]=1;data[4]=L[k+3]+(r>.5?Math.PI:0);data[5]=(r*17.3)%1;data[6]=s.k==='wall'?.88+.24*r:.9+.25*((r*7.1)%1);data[7]=d<Q.near?0:Q.mid;
        s[d<Q.near?'near':'mid'].push(data,0);if(d<Q.near*1.6){data[7]=0;s.cast.push(data,0)}}}}
    stats.near=stats.mid=0;for(const s of sets){s.near.end();s.mid.end();s.cast.end();stats.near+=s.near.n;stats.mid+=s.mid.n}
  };
  return {group,update,stats,dispose(){for(const g of geos)g.dispose();group.removeFromParent();shadow.removeFromParent()}};
}
