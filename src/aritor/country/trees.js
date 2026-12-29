// The country's trees as they are drawn: full ones close by, lighter ones farther out, three leaf cards each to where the ground's own canopy
// takes over (ground.js CANOPY). growth.js says where they stand, a square at a time, and the cards come in a few squares a frame.
// createCountryTrees({P,trees,growth,quality}) -> {update(eye,cam),flush(eye),stats,dispose}; trees: createTrees() of ../trees.js, whose
// leaves, materials, shapes and groups these share.
import * as THREE from 'three';
import {TREE_KINDS} from '../plan.js';
import {WORLD,LAND} from '../config.js';
import {CANOPY} from './ground.js';
import {CELL,key} from './growth.js';
import {fruitTree,FRUIT} from '../../assets/setil-plants.js';
import {farGeometry,setDense} from '../../assets/aritor-plants.js';
import {hash2} from '../../lib/rng.js';
import {TAU} from '../../lib/math.js';

const QUAL={low:{near:34,mid:110,shadow:24,far:.7,dense:.9},medium:{near:50,mid:150,shadow:30,far:.85,dense:1.2},high:{near:62,mid:185,shadow:38,far:1,dense:1.7}};
const FAR_KIND={broad:0,pine:1,cypress:2,olive:3,bush:4,froughter:5,oak:6,umbrella:7,gobum:8,apple:9,poplar:10,spire:11},TILE=4,TS=TILE*CELL;   // a tile of cards: 4 squares a side

export function createCountryTrees({P,trees,growth,quality='high'}){
  const Q=QUAL[quality]||QUAL.medium,{kit:K,shapes,group:G,shadowGroup:S}=trees,{U,mat,depth,batch}=K,geos=[],stats={near:0,mid:0,cards:0,tiles:0};
  const group=new THREE.Group(),shadow=new THREE.Group();group.name='country trees';group.matrixAutoUpdate=shadow.matrixAutoUpdate=false;G.add(group);S.add(shadow);
  // a shape for every kind growth.js knows
  const names=[...TREE_KINDS,...FRUIT],sets=names.map(k=>{
    let list=shapes.filter(s=>s.k===k);if(!list.length){setDense(Q.dense);const g0=fruitTree(k,0);setDense(1);const g1=fruitTree(k,1);geos.push(g0,g1);list=[{g0,g1}]}
    return {k,list,big:['oak','umbrella','poplar','spire','skideram','trestocur','froughter'].includes(k),lod:null}});
  // (a kind that is never planted out here costs nothing: its batches are made when the first one comes near)
  const ready=s=>s.lod||(s.lod={near:s.list.map(l=>batch(l.g0,mat,s.k==='broad'||s.k==='pine'?420:160,group)),mid:batch(s.list[0].g1,mat,s.k==='broad'||s.k==='pine'?2600:900,group),cast:batch(s.list[0].g1,depth,700,shadow)});
  const farMat=K.countryFar();farMat.uniforms={...U,uNear:{value:new THREE.Vector3(0,0,Q.mid)},uFar:{value:new THREE.Vector2(...CANOPY)}};

  /* ---------- close by ---------- */
  const center=new THREE.Vector2(1e9,1e9),data=new Float32Array(8),fr=new THREE.Frustum(),pm=new THREE.Matrix4(),sp=new THREE.Sphere();let near=[];
  const out=(x,z,m)=>x>WORLD.x0+m&&z>WORLD.z0+m&&z<WORLD.z0+WORLD.size-m||x>WORLD.x0+WORLD.size;   // deep in the city, or off the island's far side
  const rec=(T,i,k)=>{const x=T[i],z=T[i+2],r=T[i+5],b=sets[k].big;data[0]=x;data[1]=T[i+1]-.06;data[2]=z;data[3]=T[i+3];data[4]=r*TAU*7;data[5]=(r*13.7)%1;data[6]=b?.92+.16*((r*5.3)%1):.85+.3*((r*5.3)%1);data[7]=0};
  const gather=eye=>{
    center.set(eye.x,eye.z);farMat.uniforms.uNear.value.set(eye.x,eye.z,Q.mid);near=[];for(const s of sets)if(s.lod){s.lod.cast.n=0;s.lod.mid.n=0}
    if(!out(eye.x,eye.z,Q.mid))for(let i=Math.floor((eye.x-Q.mid)/CELL);i<=(eye.x+Q.mid)/CELL;i++)for(let j=Math.floor((eye.z-Q.mid)/CELL);j<=(eye.z+Q.mid)/CELL;j++){
      const T=growth.trees(i,j);for(let t=0;t<T.length;t+=6){const d=Math.hypot(T[t]-eye.x,T[t+2]-eye.z);if(d>=Q.mid)continue;const k=T[t+4],s=ready(sets[k]);
        if(d<Q.near)near.push(T,t);else{rec(T,t,k);s.mid.push(data,0)}if(d<Q.near+Q.shadow&&k!==4){rec(T,t,k);s.cast.push(data,0)}}}
    for(const s of sets)if(s.lod){s.lod.cast.end();s.lod.mid.end()}
  };

  /* ---------- the cards ---------- */
  const card=farGeometry(),tiles=new Map(),want=[],tkey=(i,j)=>(j+128)*512+i+256;geos.push(card);let job=null,at=[1e9,1e9];
  const REACH=CANOPY[1]+30,TX0=Math.floor(LAND.x0/TS),TX1=Math.floor((WORLD.x0+WORLD.size)/TS),TZ0=Math.floor(Math.min(LAND.z0,WORLD.z0)/TS),TZ1=Math.floor(LAND.z1/TS);
  const away=(i,j,x,z)=>Math.hypot(Math.max(i*TS-x,0,x-(i+1)*TS),Math.max(j*TS-z,0,z-(j+1)*TS));
  const build=function*(i,j){
    const parts=[];let n=0;for(let v=0;v<TILE;v++)for(let u=0;u<TILE;u++){const T=growth.trees(i*TILE+u,j*TILE+v);parts.push(T);n+=T.length/6;yield}
    const t={i,j,m:null,g:null,n:0,low:1e9,top:0};if(!n)return t;
    const A=new Float32Array(n*4),B=new Float32Array(n*4),all=[];for(const T of parts)for(let k=0;k<T.length;k+=6)if(hash2(T[k]*8|0,T[k+2]*8|0)<=Q.far)all.push([T,k]);
    // hash order, so that a tile thins evenly far away
    all.sort((a,b)=>a[0][a[1]+5]*977%1-b[0][b[1]+5]*977%1);
    for(const [q,[T,k]] of all.entries()){const kind=T[k+4],r=T[k+5];A[q*4]=T[k];A[q*4+1]=T[k+1]-.05;A[q*4+2]=T[k+2];A[q*4+3]=T[k+3];B[q*4]=r*TAU*7;B[q*4+1]=(r*13.7)%1;B[q*4+2]=1;B[q*4+3]=FAR_KIND[names[kind]]??0;t.low=Math.min(t.low,T[k+1]);t.top=Math.max(t.top,T[k+1]+19)}
    const g=t.g=new THREE.InstancedBufferGeometry();for(const k in card.attributes)g.setAttribute(k,card.attributes[k]);g.setIndex(card.index);
    g.setAttribute('iA',new THREE.InstancedBufferAttribute(A,4));g.setAttribute('iB',new THREE.InstancedBufferAttribute(B,4));g.instanceCount=t.n=all.length;
    g.boundingBox=new THREE.Box3(new THREE.Vector3(i*TS-8,t.low,j*TS-8),new THREE.Vector3((i+1)*TS+8,t.top,(j+1)*TS+8));g.boundingSphere=g.boundingBox.getBoundingSphere(new THREE.Sphere());
    const m=t.m=new THREE.Mesh(g,farMat);m.matrixAutoUpdate=false;group.add(m);return t;
  };
  const drop=(k,t)=>{if(t.g){t.g.dispose();t.m.removeFromParent()}tiles.delete(k)};
  const look=eye=>{
    at=[eye.x,eye.z];want.length=0;for(const [k,t] of tiles)if(away(t.i,t.j,eye.x,eye.z)>REACH+TS*.75)drop(k,t);
    for(let i=Math.max(TX0,Math.floor((eye.x-REACH)/TS));i<=Math.min(TX1,Math.floor((eye.x+REACH)/TS));i++)for(let j=Math.max(TZ0,Math.floor((eye.z-REACH)/TS));j<=Math.min(TZ1,Math.floor((eye.z+REACH)/TS));j++){
      const d=away(i,j,eye.x,eye.z);if(d>REACH||tiles.has(tkey(i,j))||job&&job.k===tkey(i,j))continue;want.push([i,j,d])}
    want.sort((a,b)=>b[2]-a[2]);
  };
  // ms: how long it may take over it now
  const come=ms=>{const t0=performance.now();for(;;){if(!job){const w=want.pop();if(!w)return true;job={k:tkey(w[0],w[1]),it:build(w[0],w[1])}}
      const r=job.it.next();if(r.done){tiles.set(job.k,r.value);job=null}if(performance.now()-t0>ms)return false}};
  const update=(eye,cam)=>{
    if(Math.hypot(eye.x-center.x,eye.z-center.y)>6)gather(eye);
    if(Math.hypot(eye.x-at[0],eye.z-at[1])>32)look(eye);
    if(want.length||job)come(want.length>12?1.6:.9);
    if(cam){pm.multiplyMatrices(cam.projectionMatrix,cam.matrixWorldInverse);fr.setFromProjectionMatrix(pm)}
    for(const s of sets)if(s.lod)for(const b of s.lod.near)b.n=0;
    for(let q=0;q<near.length;q+=2){const T=near[q],t=near[q+1],k=T[t+4],s=sets[k],c=T[t+3];if(cam){sp.center.set(T[t],T[t+1]+(s.big?9:5)*c,T[t+2]);sp.radius=(s.big?13:7)*c;if(!fr.intersectsSphere(sp))continue}
      rec(T,t,k);const L=s.lod.near;L[L.length>1?(T[t+5]*31|0)%L.length:0].push(data,0)}
    stats.near=near.length/2;stats.mid=0;for(const s of sets)if(s.lod){stats.mid+=s.lod.mid.n;for(const b of s.lod.near)b.end()}
    // a tile thins with distance, and its flat third card is only drawn for whoever looks down on it
    stats.cards=0;stats.tiles=tiles.size;for(const t of tiles.values()){if(!t.g)continue;const d=away(t.i,t.j,eye.x,eye.z);t.m.visible=d<REACH;t.g.instanceCount=d>420?Math.ceil(t.n*.72):t.n;t.g.drawRange.count=eye.y-t.low<Math.max(d,Q.mid)*.2?12:Infinity;stats.cards+=t.g.instanceCount}
  };
  return {group,update,flush(eye){gather(eye);look(eye);come(1e9)},stats,get waiting(){return want.length+(job?1:0)},
    dispose(){for(const [k,t] of [...tiles])drop(k,t);for(const g of geos)g.dispose();group.removeFromParent();shadow.removeFromParent()}};
}
export {key};
