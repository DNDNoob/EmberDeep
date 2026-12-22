// The Glass Forest: maze walls of crystal trees under an evening sky. You can see through them, but you cannot walk through them,
// so what tells the two apart is on the ground: paths are pale frost, wall tiles are dark mirror glass with a lit edge and a bed of
// shards along it. The trees and shards are models from src/assets/props.js, instanced in chunks so what is behind you is culled.
// Every position comes from a hash of the floor's look seed and the tile, so rebuilding a floor puts every tree back where it was.
import * as THREE from 'three';
import {glassTreeGeometry,glassShardGeometry,GLASS_TREE_KINDS,GLASS_HUES} from './assets/props.js';
import {glass,stone,glow} from './lib/materials.js';
import {mulberry32,hashStr} from './lib/rng.js';
import {GLASS_SKY,HASH21,VNOISE2} from './lib/glsl.js';

const DIRS=[[1,0],[-1,0],[0,1],[0,-1]];
const CHUNK=9,REACH=18,DETAIL=8,RIM=7;   // tiles per chunk, how far chunks are drawn (the haze has them by then) and drawn in full, the outer belt
const HUES=['aqua','aqua','ice','lilac','mint','lilac','rose'];

/* ---------- placement: a pure function of the grid ---------- */
export function placeGlass(F){
  const {W,H,g}=F,seed=(F.variant?.seed??1)*1000|0;
  const tile=(x,y,s)=>mulberry32(hashStr(seed+'#glass'+s+':'+x+','+y));
  const wall=(x,y)=>x<0||y<0||x>=W||y>=H||g[y*W+x]===1;
  const dock=F.lift,behind=(x,y)=>dock&&(dock.fx?y===dock.tz&&(x-dock.tx)*dock.fx<0:x===dock.tx&&(y-dock.tz)*dock.fz<0);   // the lift's way in
  const trees=[],shards=[],lamps=[];
  // patches of frosted trees: a coarse checker of the hash, so clear and milky stretches run a few tiles each
  const frosted=(x,y)=>tile(x>>2,y>>2,'frost')()<.3?1:0;
  const hue=(x,y)=>(tile((x+2)/6|0,(y+3)/6|0,'hue')()*HUES.length)|0;
  for(let y=-RIM;y<H+RIM;y++)for(let x=-RIM;x<W+RIM;x++){
    const outside=x<0||y<0||x>=W||y>=H;
    if(!wall(x,y)||behind(x,y))continue;
    const R=tile(x,y,'t'),fr=frosted(x,y),h=hue(x,y);
    if(outside){
      const d=Math.max(-x,x-W+1,-y,y-H+1);
      if(R()<(d<3?.62:.2))trees.push({x:x+.2+R()*.6,z:y+.2+R()*.6,rot:R()*6.283,s:.95+R()*.5+d*.035,v:(R()*3)|0,fr,h});
      continue;
    }
    const open=DIRS.filter(([dx,dz])=>!wall(x+dx,y+dz));
    // the main tree, a little off center
    trees.push({x:x+.5+(R()-.5)*.24,z:y+.5+(R()-.5)*.24,rot:R()*6.283,s:.95+R()*.38,v:(R()*3)|0,fr,h});
    // saplings stand along every side that faces a path, and bridge the joint to a neighboring wall
    for(const [dx,dz] of open){
      const ax=dz?1:0,az=dx?1:0;
      const a=(R()<.5?-.33:.31)+(R()-.5)*.12,b=.31+(R()-.5)*.07;
      trees.push({x:x+.5+dx*b+ax*a,z:y+.5+dz*b+az*a,rot:R()*6.283,s:.68+R()*.55,v:3,fr,h});
      shards.push({x:x+.5+dx*.37,z:y+.5+dz*.37,rot:dx?Math.PI/2:0,s:.9+R()*.2,v:(R()*2)|0,fr,h});
    }
    for(const [dx,dz] of [[1,0],[0,1]])if(x+dx<W&&y+dz<H&&wall(x+dx,y+dz))
      trees.push({x:x+.5+dx*.5+(R()-.5)*.16,z:y+.5+dz*.5+(R()-.5)*.16,rot:R()*6.283,s:.7+R()*.4,v:3,fr,h});
  }
  // glow-crystals: a lit cluster at the foot of the wall, well apart, so there is something to steer by
  const spots=[];
  for(let y=1;y<H-1;y++)for(let x=1;x<W-1;x++){
    if(g[y*W+x]!==0||F.safeMask?.[y*W+x])continue;
    const walls=DIRS.filter(([dx,dz])=>g[(y+dz)*W+x+dx]===1);
    if(!walls.length)continue;
    const R=tile(x,y,'lamp'),[dx,dz]=walls[(R()*walls.length)|0];
    spots.push({x:x+.5+dx*.43,z:y+.5+dz*.43,rot:dx?Math.PI/2:0,order:R()+(walls.length<2?.5:0)});
  }
  spots.sort((a,b)=>a.order-b.order);
  for(const q of spots)if(lamps.every(p=>Math.hypot(p.x-q.x,p.z-q.z)>6))lamps.push(q);
  return {trees,shards,lamps};
}

/* ---------- the ground: one sheet that reads the grid from a texture ---------- */
function groundSheet(F,time){
  const {W,H,g}=F,data=new Uint8Array(W*H*4);
  for(let i=0;i<W*H;i++){data[i*4]=g[i]===1?255:0;data[i*4+1]=F.safe?.room&&F.safeMask[i]?255:0;data[i*4+3]=255}
  const grid=new THREE.DataTexture(data,W,H);grid.magFilter=grid.minFilter=THREE.NearestFilter;grid.needsUpdate=true;
  const M=RIM+26,geo=new THREE.PlaneGeometry(W+M*2,H+M*2);geo.rotateX(-Math.PI/2);geo.translate(W/2,0,H/2);
  const mat=stone({color:0xffffff,roughness:.8,unique:true});
  mat.onBeforeCompile=sh=>{
    Object.assign(sh.uniforms,{uGrid:{value:grid},uSize:{value:new THREE.Vector2(W,H)},uTime:time});
    sh.vertexShader=sh.vertexShader.replace('#include <common>','#include <common>\nvarying vec2 vGp;')
      .replace('#include <begin_vertex>','#include <begin_vertex>\nvGp=position.xz;');
    sh.fragmentShader=sh.fragmentShader.replace('#include <common>',`#include <common>
      uniform sampler2D uGrid;uniform vec2 uSize;uniform float uTime;varying vec2 vGp;
      ${HASH21}
      ${VNOISE2}
      float gWall(vec2 t){return t.x<0.||t.y<0.||t.x>=uSize.x||t.y>=uSize.y?1.:texture2D(uGrid,(t+.5)/uSize).r;}
      float gMirror;vec3 gLit;`)
      .replace('#include <color_fragment>',`#include <color_fragment>
      {
        vec2 t=floor(vGp),f=fract(vGp);
        if(t.x>=0.&&t.y>=0.&&t.x<uSize.x&&t.y<uSize.y&&texture2D(uGrid,(t+.5)/uSize).g>.5)discard;
        float w=gWall(t),n=vnoise2(vGp*3.1),n2=vnoise2(vGp*14.);
        // how far to the nearest edge between a path and a wall
        float d=9.;
        for(int i=-1;i<=1;i++)for(int j=-1;j<=1;j++){
          vec2 o=vec2(float(i),float(j));
          if(abs(gWall(t+o)-w)<.5)continue;
          vec2 q=max(max(o-f,f-o-1.),0.);d=min(d,length(q));
        }
        vec3 frost=mix(vec3(.17,.21,.31),vec3(.31,.36,.47),n)+(n2-.5)*.06;
        float ripple=sin((vGp.x+vnoise2(vGp*.9)*1.6)*17.)*.5+.5;
        frost*=.94+.09*ripple;
        vec3 mirror=vec3(.012,.020,.045)+vec3(.02,.05,.08)*smoothstep(.45,.9,vnoise2(vGp*vec2(7.,1.4)));
        diffuseColor.rgb=mix(frost,mirror,w);
        gMirror=w;
        float edge=(1.-smoothstep(.015,.06,d));
        diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.55,.8,.9),edge*.7);
        // slow light through the branches, and a few grains of frost that catch it
        vec2 c=vGp*2.2;float ca=abs(sin(c.x+sin(c.y*1.3+uTime*.35))+sin(c.y*1.1-sin(c.x*.9-uTime*.27)));
        float caus=pow(max(0.,1.-ca),5.);
        float spark=step(.985,hash21(floor(vGp*38.)))*(.5+.5*sin(uTime*2.+hash21(floor(vGp*38.))*400.));
        gLit=vec3(.14,.40,.60)*edge*(w>.5?.5:.28)+vec3(.05,.14,.17)*caus*(1.-w*.6)+vec3(.45,.55,.7)*spark*(1.-w)*.5
          +vec3(.020,.060,.085)*w*(1.-smoothstep(0.,.5,d));
      }`)
      .replace('#include <roughnessmap_fragment>','#include <roughnessmap_fragment>\nroughnessFactor=mix(.82,.12,gMirror);')
      .replace('#include <emissivemap_fragment>','#include <emissivemap_fragment>\ntotalEmissiveRadiance+=gLit;');
  };
  mat.customProgramCacheKey=()=>'glass-ground';
  const mesh=new THREE.Mesh(geo,mat);mesh.receiveShadow=true;mesh.name='glass-ground';mesh.userData.landing=true;mesh.userData.own=[grid,mat];
  return mesh;
}

/* ---------- sky ---------- */
// A dome drawn at the far plane from the view direction alone, so it needs no size and no following.
let skyGeo=null,skyMat=null;
function sky(){
  if(!skyMat){
    skyGeo=new THREE.SphereGeometry(1,24,16);
    skyMat=new THREE.ShaderMaterial({side:THREE.BackSide,depthWrite:false,fog:false,
      vertexShader:`varying vec3 vD;void main(){vD=position;vec4 p=projectionMatrix*vec4(mat3(viewMatrix)*position,1.);gl_Position=p.xyww;}`,
      fragmentShader:`varying vec3 vD;${GLASS_SKY}${HASH21}
        void main(){
          vec3 d=normalize(vD);vec3 c=glassSky(d);
          vec2 s=vec2(atan(d.z,d.x)*120.,asin(clamp(d.y,-1.,1.))*160.);
          float h=hash21(floor(s));
          c+=vec3(.8,.85,1.)*step(.988,h)*smoothstep(.55,.15,length(fract(s)-.5))*smoothstep(.12,.45,d.y)*(.3+h*h*.7);
          float m=dot(d,normalize(vec3(.45,.5,-.74)));
          c+=vec3(.95,.97,1.)*smoothstep(.99915,.99945,m)*1.3+vec3(.22,.3,.45)*pow(max(m,0.),90.);
          gl_FragColor=vec4(c,1.);
          #include <tonemapping_fragment>
          #include <colorspace_fragment>
        }`});
  }
  const mesh=new THREE.Mesh(skyGeo,skyMat);mesh.frustumCulled=false;mesh.renderOrder=-10;mesh.name='glass-sky';mesh.userData.landing=true;
  return mesh;
}

/* ---------- the scenery ---------- */
export function decorateGlass(F,world,{Q,UT}){
  if(!F.seen)return;   // a passing look of this floor keeps the plain walls
  const P=placeGlass(F),own=[],meshes=[];
  const clear=glass({crystal:true,opacity:.13,time:UT,unique:true}),milk=glass({crystal:true,opacity:.26,frost:1,time:UT,unique:true});
  const bed=glass({crystal:true,opacity:.34,frost:.3,time:UT,unique:true});
  own.push(clear,milk,bed);
  const make=f=>{const g=f();own.push(g);return g};
  const trees=GLASS_TREE_KINDS.map((kind,v)=>[0,1].map(lod=>make(()=>glassTreeGeometry({kind,seed:v+3,lod:Q===0?1:lod}))));
  const shards=[0,1].map(v=>make(()=>glassShardGeometry({seed:v+1,count:Q===0?5:7,tall:.34})));
  const dummy=new THREE.Object3D(),tint=new THREE.Color();
  // one instanced mesh for each chunk, shape and material
  const batches=new Map();
  const add=(q,near,far,mat,order)=>{
    const cx=Math.floor(q.x/CHUNK),cz=Math.floor(q.z/CHUNK),key=cx+','+cz+':'+near.id+':'+mat.id;
    let b=batches.get(key);if(!b)batches.set(key,b={near,far,mat,order,list:[],cx:(cx+.5)*CHUNK,cz:(cz+.5)*CHUNK});
    b.list.push(q);
  };
  for(const q of P.trees)add(q,trees[q.v][0],trees[q.v][1],q.fr?milk:clear,2);
  for(const q of P.shards)add(q,shards[q.v],shards[q.v],bed,1);
  for(const b of batches.values()){
    const mesh=new THREE.InstancedMesh(b.near,b.mat,b.list.length);
    b.list.forEach((q,i)=>{
      dummy.position.set(q.x,0,q.z);dummy.rotation.set(0,q.rot,0);dummy.scale.setScalar(q.s);dummy.updateMatrix();
      mesh.setMatrixAt(i,dummy.matrix);
      mesh.setColorAt(i,tint.setRGB(...GLASS_HUES[HUES[q.h]]).multiplyScalar(.82+((i*37)%11)/28));
    });
    mesh.computeBoundingSphere();mesh.renderOrder=b.order;mesh.name='glass-trees';
    mesh.userData={landing:true,cx:b.cx,cz:b.cz,near:b.near,far:b.far};
    meshes.push(mesh);world.add(mesh);
  }
  // the glow-crystals: brighter shards with a soft core, each one a pool light (lamps, in src/floors/glass.js)
  const lampGeo=make(()=>glassShardGeometry({seed:91,count:6,spread:.17,tall:.56,glow:1.1}));
  const lampMat=glass({crystal:true,color:new THREE.Color(.55,.9,1),opacity:.6,frost:.2,time:UT,unique:true});own.push(lampMat);
  if(P.lamps.length){
    const mesh=new THREE.InstancedMesh(lampGeo,lampMat,P.lamps.length);
    const coreGeo=make(()=>new THREE.OctahedronGeometry(.05,0)),core=new THREE.InstancedMesh(coreGeo,glow({color:new THREE.Color(1.1,2.3,2.7)}),P.lamps.length);
    P.lamps.forEach((q,i)=>{
      dummy.position.set(q.x,0,q.z);dummy.rotation.set(0,q.rot,0);dummy.scale.setScalar(1);dummy.updateMatrix();mesh.setMatrixAt(i,dummy.matrix);
      dummy.position.y=.2;dummy.scale.set(1,2.4,1);dummy.updateMatrix();core.setMatrixAt(i,dummy.matrix);
    });
    for(const m of [mesh,core]){m.computeBoundingSphere();m.userData.landing=true;m.name='glass-lamps';world.add(m)}
    mesh.renderOrder=3;
  }
  F.glassLamps=P.lamps.map(q=>({x:q.x,y:.62,z:q.z}));
  world.add(groundSheet(F,UT));
  const dome=sky();
  // the sky is drawn every frame, so it decides which chunks are near enough to draw
  dome.onBeforeRender=(renderer,scene,camera)=>{
    const e=camera.matrixWorld.elements,m=world.matrixWorld.elements;
    if(Math.abs(m[0]-1)>1e-6||Math.abs(m[12])>1e-6)return;   // the lift's scaled view shows the whole floor
    for(const c of meshes){
      const u=c.userData,d=Math.hypot(u.cx-e[12],u.cz-e[14])-CHUNK*.6;
      c.visible=camera.position.y>6||d<REACH;
      c.geometry=d<DETAIL&&camera.position.y<=6?u.near:u.far;
    }
  };
  world.add(dome);
  world.userData.glassForest={own,stats:{trees:P.trees.length,shards:P.shards.length,lamps:P.lamps.length,chunks:meshes.length,
    tris:meshes.reduce((n,c)=>n+c.count*c.geometry.attributes.position.count/3,0),
    farTris:meshes.reduce((n,c)=>n+c.count*c.userData.far.attributes.position.count/3,0)}};
}

export function disposeGlass(world){
  for(const c of world.children){
    if(c.isInstancedMesh)c.dispose();
    for(const r of c.userData.own||[])r.dispose();
    if(c.name==='glass-ground')c.geometry.dispose();
  }
  for(const r of world.userData.glassForest.own)r.dispose();
  world.clear();world.geometry.dispose();
}

// evening light from the whole sky, and a haze the color of the horizon
export function glassAir(F){
  const k=F.fogK||1;
  return {amb:[.040,.052,.098],fog:[.27,.27,.42],density:.058*k};
}
