// The High Meadow (the floor in src/floors/meadow.js): where things stand, how the ground rolls, and the open-air mesh.
// Grid units, x east and z south, like every floor. The walkable meadow is [1,W-1] x [1,H-1]; the hills rise outside it.
import * as THREE from 'three';
import {mulberry32,hashStr,valueNoise2 as vnoise} from './lib/rng.js';
import {clampMM as clamp,lerp,TAU} from './lib/math.js';
import {daylit} from './lib/materials.js';
import {mountainRangeModel,skyDomeModel,grassTuftModel,flowerTuftModel,butterflyModel} from './assets/landscape.js';
import {stillwoodProp,stillwoodPlaceholder} from './assets/props.js';

export const MEADOW={half:12,start:[12,19],exit:[12,11],shards:[[10,11],[14,11],[11,9]],
  sky:0xbcd9ee,zenith:0x3f7cca};
const SIZE=MEADOW.half*2+1;
const sm=t=>{t=clamp(t,0,1);return t*t*(3-2*t)};
export const meadowData=seed=>({seed:hashStr(seed+'#meadow'),W:SIZE,H:SIZE});

// ground height: gentle rolls inside (flat round the way down, the start and the lift), hills and crags outside
export function meadowHeight(M,x,z){
  const {W,H,seed}=M,ex=MEADOW.exit[0]+.5,ez=MEADOW.exit[1]+.5;
  const flat=sm((Math.hypot(x-ex,z-ez)-2.6)/3)*sm((Math.hypot(x-12.5,z-(H-2))-2.5)/3);
  let h=(sm((vnoise(x/4.6,z/4.6,seed)-.32)/.55)*.38+vnoise(x/2.1,z/2.1,seed^91)*.05)*flat;
  const d=Math.hypot(Math.max(0,1-x,x-(W-1)),Math.max(0,1-z,z-(H-1)));
  if(d>0){
    // the lift comes in from the south: leave a level cut through the hills for it
    const cut=z>H-2?sm((Math.abs(x-12.5)-2.6)/2.5):1;
    h+=sm(d/7)*(.5+2.6*vnoise(x/6.5,z/6.5,seed^0x51)**2)*cut;
  }
  return h;
}

// Trees and boulders standing in the meadow, away from the line from the start to the way down. {kind,x,z,s,r,rad}
export function meadowScatter(M){
  const R=mulberry32(M.seed^0x9e37),out=[],ex=MEADOW.exit[0]+.5,ez=MEADOW.exit[1]+.5;
  const want=[['fir0',.55,.8,.2],['fir1',.5,.75,.2],['fir2',.45,.65,.18],['fir0',.4,.6,.16],['fir1',.55,.7,.2],
    ['bigrock0',.3,.42,.5],['boulder0',.8,1.3,.3],['boulder0',.6,1,.25],['mossrock0',.6,1,.28],['mossrock0',.5,.8,.22],['shrub0',.8,1.1,0],['shrub0',.7,1,0],['shrub1',.7,1,0]];
  for(const [kind,a,b,rad] of want)for(let tries=0;tries<40;tries++){
    const x=2+R()*(M.W-4),z=2+R()*(M.H-4),s=a+R()*(b-a);
    if(Math.abs(x-12.5)<4.2&&z>ez-4||Math.hypot(x-ex,z-ez)<5||out.some(q=>Math.hypot(q.x-x,q.z-z)<2.2))continue;
    out.push({kind,x,z,s,r:R()*TAU,rad:rad*s/b});break;
  }
  return out;
}
// the ring of low stones round the way down: {x,z,rad}. It has a gap due south, so the walk straight up from the start goes in
export const exitStones=()=>Array.from({length:7},(_,i)=>{const a=Math.PI/2+(i+.5)/7*TAU;
  const back=Math.sin(a)<0;   // the far stones stand tall, the near ones stay low so you can see in
  return {x:MEADOW.exit[0]+.5+Math.cos(a)*.95,z:MEADOW.exit[1]+.5+Math.sin(a)*.95,rad:.09,r:a*3,s:back?.42+(i%3)*.04:.3,h:back?3:1.5}});

// Bake the meadow's trees and rocks ahead of time (from the floor before), one at a time in idle time, so they are
// standing when you arrive instead of their stand-ins. The bakes are cached, so calling this again costs nothing.
const PROP_IDS=['fir0','fir1','fir2','bigrock0','bigrock1','bigmoss0','boulder0','mossrock0','mossrock1','shrub0','shrub1','slab0'];
let warming=null;
export function warmMeadow(){
  const idle=()=>new Promise(done=>window.requestIdleCallback?requestIdleCallback(done,{timeout:2000}):setTimeout(done,200));
  return warming||=(async()=>{for(const id of PROP_IDS){await idle();await stillwoodProp(id).catch(e=>console.warn('meadow prop',id,e))}})();
}

/* ---------- the mesh ---------- */
const col=h=>new THREE.Color(h);
function terrain(M){
  const {W}=M,line=[];
  for(let v=-30;v<W+30;v+=v<-3||v>=W+3?1.8:.5)line.push(v);
  line.push(W+30);
  const n=line.length,pos=new Float32Array(n*n*3),nor=new Float32Array(n*n*3),cl=new Float32Array(n*n*3),idx=[];
  const g1=col(0x5f8f35),g2=col(0x86a93f),g3=col(0x4a7a33),dry=col(0xb5ad62),dirt=col(0x9c8660),rock=col(0x8b8a84),rock2=col(0x6f7275),c=new THREE.Color();
  const sx=12.5,z0=MEADOW.exit[1]+.5,z1=MEADOW.start[1]+2.5,e=.25;
  for(let j=0;j<n;j++)for(let i=0;i<n;i++){
    const x=line[i],z=line[j],y=meadowHeight(M,x,z),o=(j*n+i)*3;
    const dx=(meadowHeight(M,x+e,z)-meadowHeight(M,x-e,z))/(2*e),dz=(meadowHeight(M,x,z+e)-meadowHeight(M,x,z-e))/(2*e),l=Math.hypot(dx,1,dz);
    pos.set([x,y,z],o);nor.set([-dx/l,1/l,-dz/l],o);
    c.copy(g1).lerp(g2,sm((vnoise(x/3.1,z/3.1,M.seed^7)-.35)/.4)).lerp(g3,sm((vnoise(x/1.7,z/1.7,M.seed^13)-.5)/.3))
      .lerp(dry,sm((vnoise(x/5,z/5,M.seed^29)-.66)/.25)*.35);
    // a faint trodden path up to the way down
    const path=Math.abs(x-sx-Math.sin(z*.55)*.55*sm((z-z0)/3)*sm((z1-2-z)/3));
    if(z>z0&&z<z1)c.lerp(dirt,sm((.62-path)/.45)*.75);
    const crag=sm((Math.hypot(dx,dz)-.34)/.3)*sm((y-.7)/.6);
    c.lerp(vnoise(x/1.3,z/1.3,M.seed^41)>.5?rock:rock2,crag);
    cl.set([c.r,c.g,c.b],o);
  }
  for(let j=0;j<n-1;j++)for(let i=0;i<n-1;i++){const a=j*n+i;idx.push(a,a+n,a+1,a+1,a+n,a+n+1)}
  const g=new THREE.BufferGeometry();
  g.setAttribute('position',new THREE.BufferAttribute(pos,3));g.setAttribute('normal',new THREE.BufferAttribute(nor,3));g.setAttribute('color',new THREE.BufferAttribute(cl,3));g.setIndex(idx);
  return g;
}
// the flat stone the stair opens under
function paving(){
  const pos=[],nor=[],cl=[],cx=MEADOW.exit[0]+.5,cz=MEADOW.exit[1]+.5,N=18,a=col(0xaaa69a),b=col(0x8f8d84);
  for(let ring=0;ring<2;ring++)for(let i=0;i<N;i++){
    const r0=ring?.36:0,r1=ring?.68:.35,t0=(i+ring*.5)/N*TAU,t1=(i+.94+ring*.5)/N*TAU,c=(i+ring)%2?a:b,y=.012+ring*.001;
    const p=(r,t)=>[cx+Math.cos(t)*r,y,cz+Math.sin(t)*r];
    for(const q of[p(r0,t0),p(r1,t1),p(r1,t0),p(r0,t0),p(r0,t1),p(r1,t1)]){pos.push(...q);nor.push(0,1,0);cl.push(c.r,c.g,c.b)}
  }
  const g=new THREE.BufferGeometry();
  g.setAttribute('position',new THREE.Float32BufferAttribute(pos,3));g.setAttribute('normal',new THREE.Float32BufferAttribute(nor,3));g.setAttribute('color',new THREE.Float32BufferAttribute(cl,3));
  return g;
}

const M4=new THREE.Matrix4(),Q4=new THREE.Quaternion(),V=new THREE.Vector3(),S=new THREE.Vector3(),UP=new THREE.Vector3(0,1,0);
function instanced(geo,mat,list){
  const m=new THREE.InstancedMesh(geo,mat,list.length);
  list.forEach((q,i)=>m.setMatrixAt(i,M4.compose(V.set(q.x,q.y,q.z),Q4.setFromAxisAngle(UP,q.r),S.set(q.s,q.s*(q.h||1),q.s))));
  m.frustumCulled=false;return m;
}

export function buildMeadow(F,{Q=1}={}){
  const M=F.meadow,group=new THREE.Group(),R=mulberry32(M.seed^0x1234),time={value:0},own=[];
  const mat=daylit({time,grain:.34}),soft=daylit({time,side:THREE.DoubleSide});own.push(mat,soft);
  const mine=g=>{own.push(g);return g};
  const sky=skyDomeModel({zenith:MEADOW.zenith,horizon:MEADOW.sky}),mtn=mountainRangeModel({seed:M.seed%997,fog:MEADOW.sky});
  own.push(sky.geometry,sky.material,mtn.geometry,mtn.material);group.add(sky,mtn);
  const ground=new THREE.Mesh(mine(terrain(M)),mat);ground.frustumCulled=false;group.add(ground);
  group.add(new THREE.Mesh(mine(paving()),mat));

  const lift=F.lift,inLift=(x,z)=>lift&&Math.abs((x-lift.x)*lift.fz-(z-lift.z)*lift.fx)<2.4&&(x-lift.x)*lift.fx+(z-lift.z)*lift.fz<.7;
  const stand=(x,z,s,sink=0)=>({x,z,s,y:meadowHeight(M,x,z)-sink*s,r:R()*TAU});
  // grass and flowers
  const ex=MEADOW.exit[0]+.5,ez=MEADOW.exit[1]+.5;
  const spot=(pad)=>{for(;;){const x=1-pad+R()*(M.W-2+pad*2),z=1-pad+R()*(M.H-2+pad*2);if(Math.hypot(x-ex,z-ez)>.75&&!inLift(x,z))return [x,z]}};
  const nGrass=Q?3300:1800;
  for(let v=0;v<3;v++){
    const tuft=grassTuftModel({seed:v+1,time,...[{},{base:0x4f7a2a,tip:0xd3cf6a},{base:0x356128,tip:0x8fbc4c}][v]});own.push(tuft.geometry,tuft.material);
    const list=[];
    for(let i=0;i<nGrass/3;i++){const [x,z]=spot(3),s=.65+R()*.75;list.push(stand(x,z,Math.abs(x-12.5)<.6&&z>ez?s*.55:s,.01))}
    group.add(instanced(tuft.geometry,tuft.material,list));
  }
  const PETALS=[[0xfdfbf0,0xf2b81f],[0xffd21f,0xe08a10],[0xa86be0,0xffe27a],[0x3f78e8,0xf4f1d0],[0xf27aa6,0xffe27a]];
  const patches=PETALS.map(()=>[]);
  for(let i=0;i<(Q?70:40);i++){
    const [cx,cz]=i<8?[ex+(i%2?1:-1)*(1.4+R()*2.4),ez-1.5+R()*6]:spot(1),k=i%PETALS.length;
    for(let j=0;j<12;j++){const x=cx+(R()-.5)*2.4*R(),z=cz+(R()-.5)*2.4*R();if(Math.hypot(x-ex,z-ez)>.9&&!inLift(x,z))patches[k].push(stand(x,z,.7+R()*.55))}
  }
  PETALS.forEach(([petal,heart],k)=>{const f=flowerTuftModel({seed:k+2,time,petal,heart});own.push(f.geometry,f.material);group.add(instanced(f.geometry,f.material,patches[k]))});

  // trees and rocks: a stand-in at once, the baked Still Wood meshes when they are ready
  const lists={},add=(key,q)=>{(lists[key]||=[]).push(q)};
  for(const q of meadowScatter(M))add(q.kind+':near',{...stand(q.x,q.z,q.s,.03),r:q.r});
  for(const q of exitStones())add('boulder0:near',{...stand(q.x,q.z,q.s,.02),r:q.r,h:q.h});
  for(const [x,z] of MEADOW.shards.map(c=>[c[0]+.5,c[1]+.5]))add('slab0:near',stand(x,z,.3,.05));
  // the rim: crags and pines all round, thinning out up the hills
  const rim=(count,d0,d1,keys,a,b,sink)=>{for(let i=0,made=0;made<count&&i<count*4;i++){
    const t=R()*4,side=t|0,u=-d1+(t-side)*(M.W+d1*2),d=d0+R()*(d1-d0),x=side<2?u:side===2?1-d:M.W-1+d,z=side===0?1-d:side===1?M.H-1+d:u;
    if(x>1-d0&&x<M.W-1+d0&&z>1-d0&&z<M.H-1+d0||inLift(x,z)||z>M.H-2&&Math.abs(x-12.5)<3)continue;
    add(keys[(R()*keys.length)|0]+':far',stand(x,z,a+R()*(b-a),sink));made++}};
  rim(Q?26:18,.35,1.6,['bigrock0','bigrock1','bigmoss0'],.22,.5,.25);
  rim(Q?60:36,.1,.9,['boulder0','mossrock0','mossrock1'],.6,1.7,.08);
  rim(30,.1,1.4,['shrub0','shrub1'],.8,1.4,.03);
  rim(Q?58:34,1.2,7,['fir0','fir1','fir2'],.4,.85,.05);
  rim(Q?28:16,7,16,['fir0','fir1'],.55,1,.05);
  rim(14,3,12,['bigrock0','bigrock1'],.55,1.1,.4);
  // the cut for the lift is faced with rock on both sides
  for(const side of[-1,1])for(let k=0;k<5;k++)add('bigrock'+(k%2)+':far',stand(12.5+side*(3.1+R()*.5),M.H-.6+k*1.3,.42+R()*.2,.2));
  // the lift stands in a crag: rock shouldering its sides and roofing the back of the car
  if(lift)for(const [side,back,y,s] of [[-1.55,.5,0,.62],[1.55,.6,0,.55],[-1.6,1.9,0,.7],[1.6,2,0,.75],[0,3.4,.2,1],[-.5,2.6,1.75,.45],[.55,3,1.8,.5]]){
    const x=lift.x-lift.fx*back-lift.fz*side,z=lift.z-lift.fz*back+lift.fx*side;
    add('bigrock'+(R()*2|0)+':far',{x,z,y:y-.1,s:s*.62,r:R()*TAU});
  }
  const meshes=[];let pending=0;
  for(const [key,list] of Object.entries(lists)){
    const [id,lod]=key.split(':'),kind=id.replace(/\d+$/,'');
    const mesh=instanced(mine(stillwoodPlaceholder(kind)),soft,list);group.add(mesh);meshes.push(mesh);
    pending++;
    stillwoodProp(id).then(p=>{if(!group.userData.disposed)mesh.geometry=p[lod]},e=>console.warn('meadow prop',id,e)).finally(()=>{if(--pending===0)group.userData.ready=true});
  }

  // butterflies wander over the flowers
  const flies=Array.from({length:Q?14:8},(_,i)=>{
    const b=butterflyModel({color:[0xffb52e,0xfff6d8,0x7fb6ff,0xff8a4c][i%4]});
    own.push(b.children[0].material,...b.children.map(w=>w.geometry));group.add(b);
    const home=i<5?[ex+(R()-.5)*5,ez+1+R()*6]:spot(0);
    return {b,x:home[0],z:home[1],p:R()*TAU,sp:.35+R()*.35};
  });
  ground.onBeforeRender=()=>{
    const t=performance.now()/1000;time.value=t;sky.userData.pose(t);
    for(const f of flies){
      const a=t*f.sp+f.p,x=f.x+Math.sin(a)*1.1+Math.sin(a*2.3)*.4,z=f.z+Math.cos(a*.8)*1.1+Math.cos(a*1.9)*.4;
      f.b.position.set(x,meadowHeight(M,x,z)+.32+Math.sin(a*3.1)*.12,z);
      f.b.rotation.y=Math.atan2(Math.cos(a)+.8*Math.cos(a*2.3),-.8*Math.sin(a*.8)-.7*Math.sin(a*1.9));
      f.b.userData.pose(t+f.p,1);
    }
  };
  group.userData.meadow={own,meshes};
  return group;
}
export function disposeMeadow(group){
  group.userData.disposed=true;
  for(const o of group.userData.meadow.own)o.dispose();
  group.traverse(o=>{if(o.isInstancedMesh)o.dispose()});   // instance buffers only: baked geometry is shared
}
