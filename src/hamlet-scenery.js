// The little village's scenery around its models: the sky, the ground and the hills that close it in, the wood, the far ridges,
// and the small moving things (mist, chimney smoke, fireflies, lamp pools). Models live in src/assets/; this file places and lights.
import * as THREE from 'three';
import {villageMaterial,stoneWallModel,nightThingModel,villagerModel} from './assets/hamlet.js';
import {villageMaps} from './assets/hamlet-kit.js';
import {getProp,natureMaterial} from './nature.js';
import {BOUNDS,WALL_Z,HOUSES,LAMPS,LAMP,ROLES,WELL} from './hamlet-rules.js';
import {mulberry32} from './lib/rng.js';
import {clamp,lerp,smoothstep,TAU} from './lib/math.js';
import {HASH21,VNOISE2} from './lib/glsl.js';

/* ---------- the wood: a few baked props, shared by every visit ---------- */
const PROPS={fir0:['fir',11],fir1:['fir',12],oak0:['oak',21],oak1:['oak',23],shrub0:['shrub',31]};
let baked=null;
export function hamletWarm(){
  baked??=(async()=>{
    for(const [kind,seed] of Object.values(PROPS))try{await getProp(kind,seed)}catch(e){console.warn('village wood',kind,e)}
    // and the sculpted folk, one at a time in idle moments, so opening the door has nothing left to carve
    const idle=()=>new Promise(res=>window.requestIdleCallback?window.requestIdleCallback(res,{timeout:600}):setTimeout(res,30));
    for(const bake of [villageMaps,nightThingModel,...ROLES.map(role=>()=>villagerModel({role,seed:1}))]){await idle();try{bake()}catch(e){console.warn('village folk',e)}}
  })();
  return baked;
}

/* ---------- the lie of the land ---------- */
const hash=(x,z)=>{const s=Math.sin(x*127.1+z*311.7)*43758.5453;return s-Math.floor(s)};
function vnoise(x,z){
  const i=Math.floor(x),j=Math.floor(z),f=x-i,g=z-j,u=f*f*(3-2*f),v=g*g*(3-2*g);
  return lerp(lerp(hash(i,j),hash(i+1,j),u),lerp(hash(i,j+1),hash(i+1,j+1),u),v);
}
const outX=x=>Math.max(0,BOUNDS.x0-1-x,x-BOUNDS.x1-1),outZ=z=>Math.max(0,BOUNDS.z0-2-z,z-BOUNDS.z1-2);
// flat where anyone walks; beyond the walls the bowl rises. The north-west stays low so the sun can set into it.
export function hillHeight(x,z){
  const d=Math.hypot(outX(x),outZ(z));
  if(d<=0)return 0;
  const notch=1-0.62*Math.exp(-(((Math.atan2(x,-(z+20))+0.42)/0.55)**2));
  return smoothstep(0,34,d)*(10+7*vnoise(x*0.06,z*0.06))*notch+(vnoise(x*0.3,z*0.3)-0.5)*Math.min(1,d/4)*0.8;
}
const distSeg=(x,z,ax,az,bx,bz)=>{const dx=bx-ax,dz=bz-az,t=clamp(((x-ax)*dx+(z-az)*dz)/(dx*dx+dz*dz),0,1);return Math.hypot(x-ax-dx*t,z-az-dz*t)};
const LANE=[[0,5],[0,3],[0.4,-4],[-0.3,-9],[0,-14],[0,-26],[0.3,-31],[0,-37]];
// signed distances in meters, positive inside the paving: smooth, so the shader can draw the worn edges itself
function paveDistance(x,z){
  let lane=99;
  for(let i=0;i+1<LANE.length;i++)lane=Math.min(lane,distSeg(x,z,...LANE[i],...LANE[i+1]));
  const square=Math.hypot(x,z+20)-6.6,court=Math.max(Math.abs(x)-3.4,Math.abs(z+35.6)-1.6);
  let path=99;
  for(const h of HOUSES)path=Math.min(path,distSeg(x,z,h.door.x,h.door.z,h.x>0?1:-1,h.z-(h.z<-28?0:1.5)));
  path=Math.min(path,Math.hypot(x-11.6,z+21)-1.8,Math.hypot(x-WELL.x,z-WELL.z)-1.9);
  return {cobble:-Math.min(lane-1.35,square,court),dirt:0.7-path};
}
export function paving(x,z){   // {cobble, dirt} 0..1
  const d=paveDistance(x,z),wob=(vnoise(x*1.3,z*1.3)-0.5)*0.7;
  return {cobble:smoothstep(-0.3,0.25,d.cobble+wob),dirt:smoothstep(-0.3,0.4,d.dirt+wob*0.8)};
}
function axis(lo,hi,a,b,fine,coarse){
  const out=[];
  for(let v=lo;v<hi-0.01;v+=v>=a-0.01&&v<b?fine:coarse)out.push(v);
  out.push(hi);return out;
}
export function groundMesh(low){
  const xs=axis(-72,72,-26,26,low?1.2:0.65,3),zs=axis(-108,44,-54,9,low?1.2:0.65,3);
  const n=xs.length*zs.length,pos=new Float32Array(n*3),col=new Float32Array(n*3),kind=new Float32Array(n).fill(7),pave=new Float32Array(n*3),idx=[];
  const grass=new THREE.Color(0x66802f),grass2=new THREE.Color(0x87933a),deep=new THREE.Color(0x2f4a26),c=new THREE.Color();
  let p=0;
  for(const z of zs)for(const x of xs){
    const h=hillHeight(x,z),d=h<0.01?paveDistance(x,z):null;
    pos.set([x,h,z],p*3);
    c.copy(grass).lerp(grass2,smoothstep(0.45,0.75,vnoise(x*0.13+7,z*0.13))).lerp(deep,clamp(h/9,0,1));
    // damp shade under the eaves
    let shade=1;
    for(const H of HOUSES){const e=Math.max(Math.abs(x-H.x)-2.2,Math.abs(z-H.z)-2.5);if(e<1.4)shade*=0.66+0.34*smoothstep(0,1.4,e)}
    c.multiplyScalar(shade);
    col.set([c.r,c.g,c.b],p*3);
    if(d)pave.set([clamp(0.5+d.cobble*0.5,0,1),clamp(0.5+d.dirt*0.5,0,1),shade],p*3);
    p++;
  }
  const W=xs.length;
  for(let j=0;j+1<zs.length;j++)for(let i=0;i+1<W;i++){const a=j*W+i;idx.push(a,a+W,a+1,a+1,a+W,a+W+1)}
  const g=new THREE.BufferGeometry();
  g.setAttribute('position',new THREE.BufferAttribute(pos,3));g.setAttribute('color',new THREE.BufferAttribute(col,3));
  g.setAttribute('aKind',new THREE.BufferAttribute(kind,1));g.setAttribute('aAxis',new THREE.BufferAttribute(new Float32Array(n*3),3));
  g.setAttribute('aPave',new THREE.BufferAttribute(pave,3));
  g.setIndex(idx);g.computeVertexNormals();
  const m=new THREE.Mesh(g,villageMaterial());m.receiveShadow=true;m.name='hamlet-ground';
  return m;
}

/* ---------- dry-stone walls and fences that keep a walker in ---------- */
export function boundaryWalls(group){
  const run=(x0,z0,x1,z1,seed)=>{
    const len=Math.hypot(x1-x0,z1-z0),n=Math.max(1,Math.round(len/6)),each=len/n;
    for(let i=0;i<n;i++){
      const m=stoneWallModel({length:each+0.15,seed:seed+i}),t=(i+0.5)/n;
      m.position.set(x0+(x1-x0)*t,0,z0+(z1-z0)*t);
      // walls run along their own x axis
      m.rotation.y=Math.atan2(-(z1-z0),x1-x0);
      group.add(m);
    }
  };
  run(-24.3,WALL_Z,-1.25,WALL_Z,1);run(1.25,WALL_Z,24.3,WALL_Z,11);
  run(-24.3,3.2,-24.3,-50.2,21);run(24.3,-50.2,24.3,3.2,41);run(-24.3,-50.3,24.3,-50.3,61);
  return group;
}

/* ---------- low trees of our own for the slopes: ragged fir skirts and clumped oak crowns, a few hundred triangles each ---------- */
function farTree(kind,seed){
  const rnd=mulberry32(seed),pos=[],nor=[],col=[],c=new THREE.Color(),v=new THREE.Vector3();
  const vert=(p,cx,cy,cz,hex,k,up=0.5)=>{pos.push(...p);v.set(p[0]-cx,(p[1]-cy)*0.7+up,p[2]-cz).normalize();nor.push(v.x,v.y,v.z);c.setHex(hex).multiplyScalar(k);col.push(c.r,c.g,c.b)};
  const trunk=(h,r)=>{for(let i=0;i<4;i++){const a=i/4*TAU,b=(i+1)/4*TAU,q=(t,y,k)=>[Math.sin(t)*r*k,y,Math.cos(t)*r*k];
    for(const p of [q(a,0,1),q(b,0,1),q(b,h,0.6),q(a,0,1),q(b,h,0.6),q(a,h,0.6)])vert(p,0,p[1],0,0x4a3624,0.8)}};
  if(kind==='fir'){
    trunk(1.6,0.2);
    const H=6.2+rnd()*1.2,tiers=7;
    for(let t=0;t<tiers;t++){
      const k=t/(tiers-1),y=1.0+(H-2.2)*k,r=(1.75-1.35*k)*(0.9+rnd()*0.2),top=[(rnd()-0.5)*0.1,y+1.25-0.35*k,(rnd()-0.5)*0.1],m=13,ph=rnd()*6,ring=[];
      for(let i=0;i<m;i++){const a=ph+i/m*TAU,q=r*(i%2?0.58+rnd()*0.14:0.92+rnd()*0.22);ring.push([Math.sin(a)*q,y+(i%2?0.2:-0.12-rnd()*0.14),Math.cos(a)*q])}
      for(let i=0;i<m;i++){const a=ring[i],b=ring[(i+1)%m],shade=0.8+0.35*k+rnd()*0.2;
        vert(a,0,y,0,0x27512f,shade*(i%2?0.7:1.05));vert(b,0,y,0,0x27512f,shade*((i+1)%2?0.7:1.05));vert(top,0,y,0,0x2f5c33,shade*0.85)}
    }
  }else{
    trunk(2.6,0.24);
    const ico=new THREE.IcosahedronGeometry(1,0).toNonIndexed().attributes.position;
    for(let i=0;i<15;i++){
      const a=rnd()*TAU,q=i?Math.sqrt(rnd())*1.55:0,cy=3.3+(rnd()-0.4)*1.9-q*0.25,cx=Math.sin(a)*q,cz=Math.cos(a)*q,r=(i?0.62:1.3)*(0.8+rnd()*0.45),hex=[0x4c6a2a,0x5d7a2c,0x3f5e27,0x75832f][rnd()*4|0],seen=new Map();
      for(let j=0;j<ico.count;j++){
        const key=ico.getX(j).toFixed(2)+ico.getY(j).toFixed(2)+ico.getZ(j).toFixed(2);
        let w=seen.get(key);if(!w){const s=r*(0.7+rnd()*0.65);w=[cx+ico.getX(j)*s,cy+ico.getY(j)*s*0.85,cz+ico.getZ(j)*s];seen.set(key,w)}
        vert(w,cx*0.6,cy-0.2,cz*0.6,hex,0.75+0.5*clamp((w[1]-2)/3,0,1)+(rnd()-0.5)*0.24,0.3);
      }
    }
  }
  return smallGeometry(pos,nor,col);
}
// a geometry the village material can draw: no surface kind, no grain
function smallGeometry(pos,nor,col){
  const g=new THREE.BufferGeometry(),n=pos.length/3;
  g.setAttribute('position',new THREE.Float32BufferAttribute(pos,3));g.setAttribute('normal',new THREE.Float32BufferAttribute(nor,3));g.setAttribute('color',new THREE.Float32BufferAttribute(col,3));
  g.setAttribute('aKind',new THREE.BufferAttribute(new Float32Array(n),1));g.setAttribute('aAxis',new THREE.BufferAttribute(new Float32Array(n*3),3));
  g.computeBoundingSphere();return g;
}
// a tuft of bent blades, or a clump of flowers with pale petals that take the instance's color
function tuftGeometry(flower){
  const rnd=mulberry32(flower?77:33),pos=[],nor=[],col=[],c=new THREE.Color();
  // both windings, lit as if facing the sky so no blade goes black
  const tri=(a,b,d,ca,cb,cd)=>{for(const [p,q] of [[a,ca],[b,cb],[d,cd],[a,ca],[d,cd],[b,cb]]){pos.push(...p);nor.push(0,1,0);c.setHex(q[0]).multiplyScalar(q[1]);col.push(c.r,c.g,c.b)}};
  const blade=(x,z,a,h,lean,w)=>{
    const sx=Math.cos(a)*w,sz=-Math.sin(a)*w,dx=Math.sin(a),dz=Math.cos(a),m=[x+dx*lean*0.35,h*0.62,z+dz*lean*0.35],t=[x+dx*lean,h,z+dz*lean];
    const lo=[0x44601f,0.7],mid=[0x5f7a2a,0.95],tip=[0x86913c,1];
    tri([x-sx,0,z-sz],[x+sx,0,z+sz],m,lo,lo,mid);tri([x-sx,0,z-sz],m,t,lo,mid,tip);
  };
  for(let i=0;i<(flower?5:11);i++){const a=rnd()*TAU,r=rnd()*0.1;blade(Math.sin(a)*r,Math.cos(a)*r,a+(rnd()-0.5),0.08+rnd()*0.14,0.04+rnd()*0.11,0.011+rnd()*0.008)}
  if(flower)for(let i=0;i<4;i++){
    const a=i*1.7+rnd(),r=0.04+rnd()*0.1,x=Math.sin(a)*r,z=Math.cos(a)*r,y=0.13+rnd()*0.11,s=0.036+rnd()*0.014;
    tri([x-0.006,0,z],[x+0.006,0,z],[x,y,z],[0x4c6624,1],[0x4c6624,1],[0x70872f,1]);
    for(let k=0;k<5;k++){const t=k/5*TAU,u=t+0.95;tri([x,y,z],[x+Math.sin(t)*s,y+0.012,z+Math.cos(t)*s],[x+Math.sin(u)*s,y+0.012,z+Math.cos(u)*s],[0xffd24a,1],[0xffffff,1],[0xffffff,1])}
  }
  return smallGeometry(pos,nor,col);
}
function instanced(group,geo,material,list,paint){
  const im=new THREE.InstancedMesh(geo,material,list.length),m4=new THREE.Matrix4(),q=new THREE.Quaternion(),p=new THREE.Vector3(),s=new THREE.Vector3(),Y=new THREE.Vector3(0,1,0),c=new THREE.Color();
  list.forEach((t,i)=>{m4.compose(p.set(t.x,t.y||0,t.z),q.setFromAxisAngle(Y,t.ry),s.setScalar(t.s));im.setMatrixAt(i,m4);im.setColorAt(i,paint(c,t))});
  im.computeBoundingSphere();im.userData.noAO=true;group.add(im);return im;
}
// tufts and flowers where feet do not wear them away: along the lane, the walls, the house fronts and the chapel
function createTufts(group,rnd,low){
  const tufts=[],flowers=[],open=(x,z)=>{const d=paveDistance(x,z);return d.cobble<-0.08&&d.dirt<0.1&&x>-23.9&&x<23.9&&z>-49.9&&z<3&&!(Math.abs(x)<3.6&&z<-36.8&&z>-47.4)&&!HOUSES.some(h=>Math.abs(x-h.x)<2.3&&Math.abs(z-h.z)<2.6)};
  const put=(x,z,bloom,s)=>{if(!open(x,z))return;(rnd()<bloom?flowers:tufts).push({x,z,ry:rnd()*TAU,s:s*(0.7+rnd()*0.7),r:rnd()})};
  const scatter=(n,f,bloom,s=1)=>{for(let i=0;i<n*(low?0.3:1);i++){const [x,z]=f();put(x,z,bloom,s)}};
  // the lane's two verges
  scatter(1100,()=>{for(let k=0;k<12;k++){const x=-9+18*rnd(),z=-37+42*rnd(),d=paveDistance(x,z).cobble;if(d>-1.1&&d<-0.08)return [x,z]}return [99,99]},0.14);
  // against the walls
  scatter(700,()=>{const t=rnd(),o=0.35+rnd()*rnd()*1.3,side=rnd()*4|0;return side<2?[side?23.9-o:-23.9+o,-49+51*t]:[-23+46*t,side===2?-49.9+o:WALL_Z-o+0.1]},0.12,1.25);
  // round the house footings and the chapel's
  for(const h of HOUSES)scatter(90,()=>{const a=rnd()*4|0,t=rnd()*2-1,o=rnd()*0.45;return a<2?[h.x+(a?1:-1)*(2.35+o),h.z+t*2.7]:[h.x+t*2.4,h.z+(a===2?1:-1)*(2.65+o)]},0.3,0.9);
  scatter(170,()=>{const s=rnd()<0.5?-1:1;return rnd()<0.7?[s*(3.75+rnd()*0.6),-37-rnd()*10]:[s*(1.4+rnd()*2.6),-36.5+rnd()*0.4]},0.3);
  // and loose over the grass
  scatter(600,()=>[-23+46*rnd(),-48+51*rnd()],0.06,0.85);
  const mat=villageMaterial(),out=[];
  const green=(c,t)=>c.setRGB(0.8+t.r*0.35,0.85+t.r*0.25,0.7+t.r*0.2);
  if(tufts.length)out.push(instanced(group,tuftGeometry(false),mat,tufts,green));
  if(flowers.length)out.push(instanced(group,tuftGeometry(true),mat,flowers,(c,t)=>c.setHex([0xfff4e0,0xf6c8d8,0xc9d4ff,0xffe27a,0xff9a7a][t.r*5|0])));
  return out;
}

/* ---------- the trees ---------- */
export function createWood(group,{low,seed,shadows}){
  const rnd=mulberry32((seed^0x77aa)>>>0),UT={value:0},Q=low?0:1;
  const mats={fir:natureMaterial({Q,UT,sway:0,bend:0.006,clump:0.02,dip:0.04,firDetail:!low}),oak:natureMaterial({Q,UT,sway:0,bend:0.005,clump:0.011,oakDetail:!low}),
    shrub:natureMaterial({Q,UT,sway:0.04,bend:0.04,shrubDetail:!low})};
  const spots={fir0:[],fir1:[],oak0:[],oak1:[],shrub0:[]},slopes={fir:[],oak:[]},close=[];
  const add=(id,x,z,s,d)=>{const t={x,z,y:hillHeight(x,z)-0.08,s,ry:rnd()*TAU,d};
    // (oaks only stay the baked kind where they are close enough to show their leaves: its light version turns blocky)
    if(d<(low?4:id[0]==='f'?7.5:3.6)){spots[id].push(t);if(!low&&d<3.6)close.push(t)}else slopes[id.slice(0,3)].push(t)};
  // the tree line, thick just past the walls and thinning up the slopes
  const step=low?4.6:3.1;
  for(let gz=-92;gz<=30;gz+=step)for(let gx=-60;gx<=60;gx+=step){
    const x=gx+(rnd()-0.5)*step*0.9,z=gz+(rnd()-0.5)*step*0.9,d=Math.hypot(outX(x),outZ(z));
    if(d<1||d>36||z>9&&Math.abs(x)<7&&z<22)continue;
    const west=Math.atan2(x,-(z+20)),sunward=west>-0.6&&west<0.35&&z<-50;
    if(sunward&&(d<9||rnd()<0.4))continue;
    if(d>22&&rnd()<0.45)continue;
    const fir=vnoise(x*0.09,z*0.09)>0.42;
    add((fir?'fir':'oak')+(rnd()<0.5?0:1),x,z,(fir?0.85:0.72)+rnd()*0.45-(sunward?0.3:0),d);
  }
  for(let i=0;i<(low?30:70);i++){
    const side=rnd()*4|0,t=rnd(),o=0.9+rnd()*1.6;
    const x=side<2?(side?24+o:-24-o):-24+48*t,z=side<2?-50+54*t:side===2?-50.6-o:WALL_Z+0.6+o*2;
    if(side===3&&Math.abs(x)<3)continue;
    spots.shrub0.push({x,z,y:hillHeight(x,z)-0.08,s:0.6+rnd()*0.7,ry:rnd()*TAU,d:1});
  }
  // the handful you can walk right up to get the full tree; the rest of the front row the lighter one
  for(const t of close.sort((a,b)=>a.d-b.d).filter((t,i)=>i%2===0).slice(0,8))t.near=true;
  let dead=false;const meshes=createTufts(group,rnd,low);
  const tint=(c,t)=>{const k=0.45+hash(t.x,t.z)*0.3;return c.setRGB(k,k,k*(0.9+hash(t.z,t.x)*0.2))};
  const far=villageMaterial(),warmth=(c,t)=>{const k=0.62+hash(t.x,t.z)*0.45;return c.setRGB(k*(0.9+hash(t.z,t.x)*0.3),k,k*0.92)};
  for(const kind of ['fir','oak'])for(const half of [0,1]){
    const list=slopes[kind].filter((t,i)=>i%2===half);
    if(list.length){const im=instanced(group,farTree(kind,91+half*7),far,list,warmth);im.receiveShadow=shadows;meshes.push(im)}
  }
  const place=(prop,id,kind)=>{
    for(const near of [true,false]){
      const list=spots[id].filter(t=>!!t.near===near);if(!list.length)continue;
      // the geometry is the bake's own, shared with every visit: hand out copies so leaving the room cannot dispose it
      const im=instanced(group,(near?prop.near:prop.far).clone(),mats[kind],list,tint);
      im.receiveShadow=shadows;   // they stand outside the walls: their shadows are not worth a pass of their own
      meshes.push(im);
    }
  };
  const done=Object.entries(PROPS).map(([id,[kind,sd]])=>getProp(kind,sd).then(prop=>{if(!dead)place(prop,id,kind)}).catch(e=>console.warn('village wood',id,e)));
  return {UT,ready:Promise.all(done),meshes,dispose(){dead=true}};
}

/* ---------- far ridges: two jagged rings that take the color of the air ---------- */
export function createRidges(group,seed){
  const rnd=mulberry32((seed^0x1234)>>>0),out=[];
  for(const [R,h,k] of [[92,13,0.55],[118,21,0.28]]){
    const n=200,pos=[],ph=rnd()*9;
    for(let i=0;i<=n;i++){
      const a=i/n*TAU,x=Math.sin(a)*R,z=-20+Math.cos(a)*R;
      const west=Math.atan2(x,-(z+20)),notch=1-0.5*Math.exp(-(((west+0.42)/0.5)**2));
      const y=(h+(vnoise(i*0.09+ph,k*7)-0.5)*h*0.9+(vnoise(i*0.31+ph,3)-0.5)*3+hash(i,R)*1.6)*notch;
      pos.push(x,-2,z,x,y,z);
    }
    const idx=[];for(let i=0;i<n;i++){const a=i*2;idx.push(a,a+2,a+1,a+1,a+2,a+3)}
    const g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.Float32BufferAttribute(pos,3));g.setIndex(idx);
    const m=new THREE.Mesh(g,new THREE.MeshBasicMaterial({fog:false,side:THREE.DoubleSide}));
    m.userData.k=k;group.add(m);out.push(m);
  }
  return out;
}

/* ---------- the sky ---------- */
export function createSky(group){
  const U={uTop:{value:new THREE.Color()},uHor:{value:new THREE.Color()},uSun:{value:new THREE.Vector3(0,0.2,-1)},uSunC:{value:new THREE.Color()},uGlow:{value:1},
    uStars:{value:0},uMoon:{value:new THREE.Vector3(0.4,0.5,-0.7).normalize()},uMoonK:{value:0},uCloud:{value:new THREE.Color()},uCloudD:{value:new THREE.Color()},uT:{value:0}};
  const mat=new THREE.ShaderMaterial({uniforms:U,side:THREE.BackSide,depthWrite:false,fog:false,
    vertexShader:'varying vec3 vD;void main(){vD=position;gl_Position=projectionMatrix*viewMatrix*vec4(position+cameraPosition,1.0);}',
    fragmentShader:`uniform vec3 uTop,uHor,uSun,uSunC,uMoon,uCloud,uCloudD;uniform float uGlow,uStars,uMoonK,uT;varying vec3 vD;
${HASH21}
${VNOISE2}
float fb(vec2 p){return 0.5*vnoise2(p)+0.27*vnoise2(p*2.1+3.0)+0.15*vnoise2(p*4.4+7.0)+0.08*vnoise2(p*9.1);}
void main(){
  vec3 d=normalize(vD);float h=clamp(d.y,0.0,1.0);
  vec3 col=mix(uHor,uTop,pow(smoothstep(0.0,0.75,h),0.7));
  float sd=max(dot(d,normalize(uSun)),0.0);
  col+=uSunC*(pow(sd,5.0)*0.32+pow(sd,40.0)*0.55)*uGlow;
  float disc=smoothstep(0.99925,0.99955,sd)*uGlow;
  col=mix(col,uSunC*3.2,disc);
  if(uStars>0.001){
    vec2 p=vec2(atan(d.x,d.z)*90.0,d.y*130.0),c=floor(p),f=fract(p)-0.5;
    float r=hash21(c);vec2 o=vec2(hash21(c+3.1),hash21(c+9.7))-0.5;
    float s=smoothstep(0.16,0.02,length(f-o*0.6))*step(0.9,r);
    col+=vec3(0.75,0.82,1.0)*s*uStars*(0.5+1.4*hash21(c+1.7))*(0.8+0.2*sin(uT*2.0+r*60.0))*smoothstep(0.03,0.25,h);
  }
  if(uMoonK>0.001){
    vec3 m=normalize(uMoon);float md=dot(d,m);
    col+=vec3(0.18,0.25,0.45)*pow(max(md,0.0),60.0)*uMoonK;
    float face=smoothstep(0.99935,0.99955,md);
    if(face>0.0){vec3 q=(d-m)*75.0;float cr=fb(q.xy*1.6+q.z*1.1+4.0);col=mix(col,vec3(1.25,1.3,1.45)*(0.6+0.55*cr),face*uMoonK);}
  }
  // long clouds, lit from under while the sun is low
  vec2 q=d.xz/(d.y+0.13);
  float n=fb(q*vec2(0.9,2.1)+vec2(uT*0.006,0.0));
  float cl=smoothstep(0.5,0.78,n)*smoothstep(0.015,0.12,d.y)*(1.0-smoothstep(0.45,0.8,d.y));
  float under=smoothstep(0.55,0.72,fb(q*vec2(0.9,2.1)+vec2(uT*0.006,0.09)));
  vec3 cc=mix(uCloudD,uCloud,clamp((1.0-under)*0.7+pow(sd,4.0)*0.8,0.0,1.0));
  col=mix(col,cc,cl*0.88);
  gl_FragColor=vec4(col,1.0);
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
}`});
  const dome=new THREE.Mesh(new THREE.SphereGeometry(150,32,20),mat);
  dome.frustumCulled=false;dome.renderOrder=-2;dome.name='hamlet-sky';group.add(dome);
  return U;
}

/* ---------- small moving things: mist, smoke, fireflies, lamp pools ---------- */
export function createMist(group,low){
  const U={uT:{value:0},uK:{value:0},uC:{value:new THREE.Color(0x3a4a70)}};
  const mat=new THREE.ShaderMaterial({uniforms:U,transparent:true,depthWrite:false,fog:false,
    vertexShader:'varying vec3 vW;void main(){vec4 w=modelMatrix*vec4(position,1.0);vW=w.xyz;gl_Position=projectionMatrix*viewMatrix*w;}',
    fragmentShader:`uniform float uT,uK;uniform vec3 uC;varying vec3 vW;
${HASH21}
${VNOISE2}
void main(){
  vec2 p=vW.xz*0.13+vec2(uT*0.025,uT*0.011)+vW.y*3.0;
  float n=0.6*vnoise2(p)+0.3*vnoise2(p*2.7-uT*0.04)+0.1*vnoise2(p*7.0);
  float edge=smoothstep(3.0,16.0,max(abs(vW.x),abs(vW.z+22.0)*0.8));
  float near=smoothstep(2.5,9.0,distance(vW.xz,cameraPosition.xz));
  float a=smoothstep(0.42,0.85,n)*(0.22+0.33*edge)*uK*near;
  gl_FragColor=vec4(uC,a);
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
}`});
  const out=[];
  for(const y of low?[0.45]:[0.22,0.55,0.95]){
    const m=new THREE.Mesh(new THREE.PlaneGeometry(90,96),mat);m.rotation.x=-Math.PI/2;m.position.set(0,y,-22);m.renderOrder=3;group.add(m);out.push(m);
  }
  return {U,meshes:out};
}
function points(group,n,fill,uniforms,vs,fs,blending){
  const pos=new Float32Array(n*3),ph=new Float32Array(n);
  for(let i=0;i<n;i++)ph[i]=fill(i,pos);
  const g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.BufferAttribute(pos,3));g.setAttribute('aPh',new THREE.BufferAttribute(ph,1));
  const m=new THREE.Points(g,new THREE.ShaderMaterial({uniforms,transparent:true,depthWrite:false,blending,fog:false,
    vertexShader:'attribute float aPh;uniform float uT;uniform float uH;varying float vA;'+vs,fragmentShader:fs+'\n'}));
  m.frustumCulled=false;group.add(m);return m;
}
export function createSmoke(group,chimneys,low){
  const U={uT:{value:0},uH:{value:720},uK:{value:1},uC:{value:new THREE.Color(0xcbb7b0)}},per=low?7:16;
  points(group,chimneys.length*per,(i,pos)=>{const c=chimneys[i/per|0];pos.set(c,i*3);return (i%per)/per+hash(i,3)*0.05},U,
    `void main(){float a=fract(uT*0.11+aPh);vec3 p=position+vec3(a*a*1.6+sin(a*9.0+aPh*40.0)*0.12,a*2.8,a*0.5+cos(a*7.0+aPh*11.0)*0.12);
     vec4 mv=viewMatrix*vec4(p,1.0);gl_Position=projectionMatrix*mv;gl_PointSize=(0.25+a*1.1)*uH/max(0.5,-mv.z);vA=smoothstep(0.0,0.08,a)*(1.0-a);}`,
    `uniform vec3 uC;uniform float uK;varying float vA;void main(){float d=length(gl_PointCoord-0.5);gl_FragColor=vec4(uC,smoothstep(0.5,0.1,d)*vA*0.34*uK);
     #include <tonemapping_fragment>
     #include <colorspace_fragment>
     }`,THREE.NormalBlending);
  return U;
}
export function createFireflies(group,seed,low){
  const rnd=mulberry32(seed^0xf1f1),U={uT:{value:0},uH:{value:720},uK:{value:0}};
  points(group,low?35:110,(i,pos)=>{
    const edge=rnd()<0.6;
    const x=edge?(rnd()<0.5?-1:1)*(12+rnd()*13):(rnd()-0.5)*20,z=-47+rnd()*49;
    pos.set([x,0.3+rnd()*1.5,z],i*3);return rnd();
  },U,
    `void main(){float t=uT*0.35+aPh*30.0;vec3 p=position+vec3(sin(t*1.3+aPh*9.0),sin(t*2.1)*0.35,cos(t))*0.6;
     vec4 mv=viewMatrix*vec4(p,1.0);gl_Position=projectionMatrix*mv;gl_PointSize=0.07*uH/max(0.5,-mv.z);vA=pow(0.5+0.5*sin(uT*2.3+aPh*50.0),3.0);}`,
    `uniform float uK;varying float vA;void main(){float d=length(gl_PointCoord-0.5);gl_FragColor=vec4(vec3(1.0,0.82,0.3)*2.2,smoothstep(0.5,0.0,d)*vA*uK);
     #include <tonemapping_fragment>
     #include <colorspace_fragment>
     }`,THREE.AdditiveBlending);
  return U;
}
// the lit ground under a lamp: its edge is where the thing stops
export function createPools(group){
  return LAMPS.map(([x,z],i)=>{
    const U={uK:{value:0},uT:{value:0}};
    const m=new THREE.Mesh(new THREE.PlaneGeometry(LAMP.r*2.3,LAMP.r*2.3),new THREE.ShaderMaterial({uniforms:U,transparent:true,depthWrite:false,blending:THREE.AdditiveBlending,fog:false,
      polygonOffset:true,polygonOffsetFactor:-2,
      vertexShader:'varying vec2 vP;void main(){vP=position.xy;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.0);}',
      fragmentShader:`uniform float uK,uT;varying vec2 vP;
void main(){float r=length(vP),a=atan(vP.y,vP.x);
  float fill=(1.0-smoothstep(0.3,${LAMP.r.toFixed(2)},r))*0.11;
  float e=r-${LAMP.r.toFixed(2)}-0.05*sin(a*9.0+uT*2.0)-0.04*sin(a*17.0-uT*3.1);
  float rim=exp(-e*e*(e<0.0?3.0:14.0))*0.115;
  gl_FragColor=vec4(vec3(1.0,0.6,0.22)*(fill+rim)*uK,1.0);
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
}`}));
    m.rotation.x=-Math.PI/2;m.position.set(x,0.015+i*0.001,z);m.renderOrder=2;group.add(m);
    return {U,mesh:m};
  });
}
// a puff of straw: what is left of the thing, and of anyone it folds away
export function createStraw(group,max=420){
  const g=new THREE.BoxGeometry(0.018,0.008,0.34);
  const im=new THREE.InstancedMesh(g,new THREE.MeshStandardMaterial({color:0xffffff,roughness:0.9}),max);
  im.instanceMatrix.setUsage(THREE.DynamicDrawUsage);im.frustumCulled=false;group.add(im);
  const bits=[],m4=new THREE.Matrix4(),q=new THREE.Quaternion(),p=new THREE.Vector3(),s=new THREE.Vector3(1,1,1),e=new THREE.Euler(),c=new THREE.Color(),zero=new THREE.Matrix4().makeScale(0,0,0);
  for(let i=0;i<max;i++){im.setMatrixAt(i,zero);im.setColorAt(i,c.setHex([0xc9a44a,0xa8842f,0x8a6a2a,0x5a4a2c][i%4]))}
  let next=0,moving=false;
  return {
    burst(x,y,z,n,spread,up){
      for(let k=0;k<n;k++){
        const a=Math.random()*TAU,r=Math.random()*spread;
        bits[next]={x:x+Math.cos(a)*r*0.4,y:y*(0.3+Math.random()*0.7),z:z+Math.sin(a)*r*0.4,vx:Math.cos(a)*r*1.4,vy:Math.random()*up,vz:Math.sin(a)*r*1.4,rx:Math.random()*6,ry:Math.random()*6,w:(Math.random()-0.5)*8};
        next=(next+1)%max;
      }
      moving=true;
    },
    update(dt){
      if(!moving)return;moving=false;
      bits.forEach((b,i)=>{
        if(!b||b.rest)return;
        b.vy-=5.5*dt;b.vx*=1-1.5*dt;b.vz*=1-1.5*dt;b.x+=b.vx*dt;b.y+=b.vy*dt;b.z+=b.vz*dt;b.rx+=b.w*dt;
        if(b.y<=0.02){b.y=0.01+(i%9)*0.002;b.rest=true;b.rx=0}else moving=true;
        m4.compose(p.set(b.x,b.y,b.z),q.setFromEuler(e.set(b.rx,b.ry,0,'YXZ')),s);im.setMatrixAt(i,m4);
      });
      im.instanceMatrix.needsUpdate=true;
    },
  };
}
