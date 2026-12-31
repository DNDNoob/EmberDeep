// Aritor's trees and undergrowth. The plan's trees are instances: full ones around the player, lighter ones farther out (both picked on the
// CPU), and a clump of three leaf cards each for the rest of the city, one draw per tile. Ferns, saplings, grass and flowers grow from the
// plan's cover around the player. createTrees() -> {group,shadowGroup,update(eye,cam),addTo(scene,shadowScene),dispose,stats}.
// createGroves() draws what the palace gardens plant (froughter trees, broadleaves, cypresses, flowers, tomalt vine) with the same leaves.
import * as THREE from 'three';
import {HEAD} from '../island/gpu.js';
import {LIGHT,NOISE,BODY_DEFS} from '../island/light.js';
import {TREE,TREE_KINDS,toWorld} from './plan.js';
import {quadTrees} from './quad-trees.js';
import {paintAtlas,treeGeometry,froughterGeometry,vineGeometry,flowerGeometry,smallGeometry,farGeometry,setDense,GREEN,BLOOMS,AW,AH,islandPlant,TALL_KINDS} from '../assets/aritor-plants.js';
import {createGreenery} from './greenery.js';
import {WORLD,PALETTE} from './config.js';
import {GROUND_GLSL,GLOW_OF} from './country/glsl.js';
import {hash2,valueNoise2} from '../lib/rng.js';
import {TAU,clamp} from '../lib/math.js';

/* ---------- shaders ---------- */
const COMMON=`uniform vec3 uWindV,uCamPos;uniform float uTime;`;
const SWAY=`vec3 sway(vec3 root,vec3 p,float k,float ph){float g=in2(root.xz*0.03-uWindV.xz*uTime*0.2),a=uTime*1.7+ph*6.28+root.x*0.1;
  vec3 o=uWindV*k*(0.05+0.11*g)*(0.7+0.5*sin(a));o.x+=sin(uTime*4.3+p.y*2.1+p.x*1.7)*0.018*k;o.z+=cos(uTime*3.7+p.y*1.9+p.z*1.5)*0.018*k;return o;}`;
const VS=`${NOISE}${COMMON}${SWAY}
uniform vec3 uBloom[8];
in vec3 color;in vec2 aux;in vec4 iA,iB;out vec3 vP,vN,vC;out vec2 vT;out vec4 vA;
void main(){float c=cos(iB.x),s=sin(iB.x);vec3 q=position*iA.w;q.y*=iB.z;q.xz=vec2(c*q.x+s*q.z,c*q.z-s*q.x);vec3 n=normal;n.xz=vec2(c*n.x+s*n.z,c*n.z-s*n.x);
  // undergrowth shrinks into the ground at the edge of its reach (iB.w), so none of it pops
  if(iB.w>7.5)q*=1.0-smoothstep(iB.w*0.68,iB.w,distance(iA.xz,uCamPos.xz));
  vec3 p=iA.xyz+q;p+=sway(iA.xyz,p,aux.y,iB.y);vP=p;vN=n;vC=color*mix(vec3(0.76,0.85,0.95),vec3(1.14,1.10,0.9),iB.y);
  if(aux.x>1.5&&aux.x<2.5)vC=uBloom[int(iB.w+0.5)];vT=uv;vA=vec4(aux.x,iB.y,position.y,0.0);
  gl_Position=projectionMatrix*viewMatrix*vec4(p,1.0);}`;
// far: three cards, shaped and colored by kind; instances near the player are left to the full meshes
const FAR_VS=`${NOISE}${COMMON}uniform vec3 uNear;uniform vec2 uFar;uniform vec4 uShape[12];uniform vec3 uTint[12];
in vec4 iA,iB;out vec3 vP,vN,vC;out vec2 vT;out vec4 vA;
void main(){float away=distance(iA.xz,uNear.xy),keep=1.0;
#ifdef COUNTRY
  keep=1.0-smoothstep(uFar.x,uFar.y,away+(iB.y-0.5)*(uFar.y-uFar.x)*0.5);
#endif
  if(away<uNear.z||keep<0.02){gl_Position=vec4(2.0,2.0,2.0,1.0);return;}
  int k=int(iB.w+0.5);vec4 S=uShape[k];float a=iB.x+position.z,c=cos(a),s=sin(a);vec3 q;
  if(position.z<9.0){q=vec3(c*position.x*S.x,S.z+position.y*S.y,-s*position.x*S.x);}else{q=vec3(position.x*S.x*0.95,S.z+S.y*0.52,(position.y-0.5)*S.x*0.95);}
  q*=iA.w*mix(0.4,1.0,keep);vec3 p=iA.xyz+q;vec3 out_=vec3(q.x,(q.y-(S.z+S.y*0.45)*iA.w)*1.2,q.z);vN=normalize(out_+vec3(0.0,0.6,0.0));
  vP=p;vC=uTint[k]*mix(0.8,1.2,iB.y);vT=k==5?vec2((1.0+uv.x)*0.25,(2.0+uv.y)/3.0):vec2((3.0+uv.x)*0.25,(1.0+uv.y)/3.0);vA=vec4(k==5?3.0:1.0,iB.y,position.y*6.0,1.0);gl_Position=projectionMatrix*viewMatrix*vec4(p,1.0);}`;
const FS=`layout(location=0) out vec4 o;${NOISE}${LIGHT}
uniform sampler2D uLeaf,uGlow,uHeight;uniform float uGlowK;${GROUND_GLSL}${GLOW_OF}
in vec3 vP,vN,vC;in vec2 vT;in vec4 vA;
void main(){
  vec3 N=normalize(vN),V=normalize(uCamPos-vP),al=vC,c;float dith=ign(gl_FragCoord.xy);
  float hg=vP.y-groundH(vP.xz);
  if(vA.x>0.5){
    vec4 t=texture(uLeaf,vT);vec2 du=dFdx(vT)*vec2(${AW}.0,${AH}.0),dv=dFdy(vT)*vec2(${AW}.0,${AH}.0);float lod=max(0.5*log2(max(max(dot(du,du),dot(dv,dv)),1e-6)),0.0);
    if(t.a*(1.0+lod*0.3)<0.4)discard;
    // a card seen edge-on is a long shard of smeared leaf: thin it out (not the grass underfoot)
    if(hg>1.0&&abs(dot(normalize(cross(dFdx(vP),dFdy(vP))),V))<0.2+0.12*dith)discard;
    // petals (the texture's green): a flower's own color, or a froughter's white and pale blue, a bough of each
    vec3 green=al;if(vA.x>1.5){vec3 petal=vC;if(vA.x>2.5)petal=mix(vec3(0.84,0.86,0.86),vec3(0.34,0.52,0.92),smoothstep(0.52,0.62,in2(vP.xz*1.3+vP.y*0.9)));else green=vec3(0.055,0.12,0.03);al=mix(green,petal,t.g);}
    al*=mix(0.45+t.r*1.0,0.35+t.r*0.75,t.g*step(1.5,vA.x));
    float vis=sunVis(vP,V*0.5+uSunDir*0.5,dith)*cloudShade(vP),ao=mix(0.45,1.0,smoothstep(0.0,3.5,hg))*(0.75+0.25*t.r);
    c=shadeLeaf(al,al*mix(vec3(1.15,1.35,0.6),vec3(0.55),t.g*step(1.5,vA.x)),N,V,0.6,ao,vis);
  }else if(vA.x<-0.5){
    // modeled leaves and petals (the island's plants), seen from either side
    if(dot(N,V)<0.0)N=-N;al*=1.15;float vis=sunVis(vP,V*0.5+uSunDir*0.5,dith)*cloudShade(vP),ao=mix(0.5,1.0,smoothstep(0.0,0.9,hg));
    c=shadeLeaf(al,al*(vA.x<-1.5?vec3(0.8):vec3(1.3,1.45,0.6)),N,V,0.55,ao,vis);
  }else{
    float st=in2(vec2(vT.x*23.0,vT.y*2.3+vA.y*9.0)),sc=ifb(vec2(vT.x*9.0,vT.y*5.0));al*=0.45+0.8*st+0.35*sc;al=mix(al,vec3(0.07,0.09,0.025),smoothstep(0.55,0.75,ifb(vP.xz*1.7+vP.y))*smoothstep(2.5,0.3,hg)*0.7);
    float vis=sunVis(vP,N,dith)*cloudShade(vP);c=shade(al,N,V,0.9,0.02,mix(0.5,1.0,smoothstep(0.0,1.6,hg)),vis);
  }
  c+=al*vec3(${PALETTE.faddras.map(v=>v.toFixed(3))})*glowOf(uGlow,vP.xz)*uGlowK*exp(-max(hg,0.0)/6.5)*0.9;
  o=vec4(min(haze(c,vP),vec3(200.0)),1.0);}`;
const DEPTH_FS=`layout(location=0) out vec4 o;uniform sampler2D uLeaf;in vec2 vT;in vec4 vA;void main(){if(vA.x>0.5&&texture(uLeaf,vT).a<0.4)discard;o=vec4(1.0);}`;

// far clump per kind: half width, height, foot; and its color. From 6 on: the country's (country/trees.js FAR_KIND)
const SHAPE=[[3.9,6.6,2.6],[3.9,4.2,6.4],[1.15,10.2,0.2],[2.8,3.8,1.0],[1.15,1.6,-0.1],[4.6,4.4,1.1],[7.6,11.4,4.2],[6.2,4.4,11.2],[2.3,2.9,1.3],[2.2,2.8,1.2],[2.3,17.5,1.6],[1.5,17.6,0.4]];
const FARTINT=['broad','pine','cypress','olive','bush','froughter','broad2','pine','olive','broad2','broad2','cypress'];
// the atlas, the materials and instanced draws that both the city's trees and the gardens' are made of
function leafKit(materials){
  const atlas=paintAtlas(),mats=[],geos=[],U={...materials.U,uLeaf:{value:atlas},uNear:{value:new THREE.Vector3(0,0,-1)},uBloom:{value:BLOOMS.map(c=>new THREE.Vector3(...c))},
    uShape:{value:SHAPE.map(s=>new THREE.Vector4(...s,0))},uFar:{value:new THREE.Vector2(1e6,1e6)},uTint:{value:FARTINT.map(k=>new THREE.Vector3(...(GREEN[k]||[0.085,0.15,0.055])))}};
  const mk=(vs,fs,D={})=>{const m=new THREE.ShaderMaterial({glslVersion:THREE.GLSL3,vertexShader:HEAD+vs,fragmentShader:HEAD+fs,uniforms:U,defines:{...BODY_DEFS,...D},side:THREE.DoubleSide});mats.push(m);return m};
  const mat=mk(VS,FS),depth=mk(VS,DEPTH_FS),farMat=mk(FAR_VS,FS),countryFar=()=>mk(FAR_VS,FS,{COUNTRY:1});
  const casters=[];   // (shade.js)
  // an instanced draw with its own buffers over a shared mesh
  const batch=(g,material,cap,into)=>{
    const ig=new THREE.InstancedBufferGeometry();for(const k in g.attributes)ig.setAttribute(k,g.attributes[k]);ig.setIndex(g.index);
    const A=new THREE.InstancedBufferAttribute(new Float32Array(cap*4),4),B=new THREE.InstancedBufferAttribute(new Float32Array(cap*4),4);A.setUsage(THREE.DynamicDrawUsage);B.setUsage(THREE.DynamicDrawUsage);
    ig.setAttribute('iA',A);ig.setAttribute('iB',B);ig.instanceCount=0;const m=new THREE.Mesh(ig,material);m.frustumCulled=false;m.matrixAutoUpdate=false;m.visible=false;into.add(m);geos.push(ig);
    // (a tree may be drawn out up to a quarter taller than its shape)
    if(material===depth){if(!g.boundingSphere)g.computeBoundingSphere();const {center:c,radius:r}=g.boundingSphere;casters.push({m,A,y:c.y,r:r*1.3+Math.hypot(c.x,c.z),scaled:true})}
    return {m,ig,A,B,n:0,cap,tris:g.index.count/3,
      push(d,o){if(this.n>=cap)return;const k=this.n++*4;for(let i=0;i<4;i++){A.array[k+i]=d[o+i];B.array[k+i]=d[o+4+i]}},
      end(){m.visible=this.n>0;ig.instanceCount=this.n;if(this.n){for(const a of [A,B]){a.clearUpdateRanges();a.addUpdateRange(0,this.n*4);a.needsUpdate=true}}}};
  };
  return {atlas,U,countryFar,mat,depth,farMat,mats,geos,batch,casters,dispose(){for(const g of geos)g.dispose();for(const m of mats)m.dispose();atlas.dispose()}};
}

/* ---------- the palace gardens' planting ---------- */
// list: [{kind:'froughter'|'broad'|'cypress'|'vine'|'daisy'|'spike',x,y,z,yaw,s,v}] (v: a flower's color in BLOOMS).
// Trees keep a full, a light and a card form; vines and flowers two, and flowers are gone past 55 m (their beds keep the color)
export function createGroves({materials,quality='medium',list}){
  const K=leafKit(materials),{U,mat,depth,farMat,geos,batch}=K,DENSE={low:0.9,medium:1.45,high:2.1}[quality]||1.45,q={low:0.7,medium:1,high:1.3}[quality]||1;
  const group=new THREE.Group(),shadowGroup=new THREE.Group();group.name='groves';group.matrixAutoUpdate=shadowGroup.matrixAutoUpdate=false;
  const KIND={froughter:{n:2,near:26*q,mid:100*q,cap:[60,500],geo:(v,l)=>froughterGeometry(v,l),far:5,h:1},
    broad:{n:2,near:26*q,mid:100*q,cap:[60,700],geo:(v,l)=>treeGeometry('broad',v,l),far:0,h:0.8},
    cypress:{n:1,near:34*q,mid:120*q,cap:[120,900],geo:(v,l)=>treeGeometry('cypress',v,l),far:2,h:0.72},
    vine:{n:2,near:28*q,mid:170*q,cap:[260,900],geo:(v,l)=>vineGeometry(v,l),h:1},
    daisy:{n:1,near:20*q,mid:52*q,cap:[2600,5000],geo:(v,l)=>flowerGeometry(false,l),h:1,flat:true},
    spike:{n:1,near:20*q,mid:52*q,cap:[1500,3000],geo:(v,l)=>flowerGeometry(true,l),h:1,flat:true}};
  const HC=32,hash=new Map(),far=[];
  for(const [i,t] of list.entries()){
    const d=KIND[t.kind],s=(t.s||1)*d.h,o={k:t.kind,x:t.x,y:t.y,z:t.z,v:(t.v||0)%d.n,rec:[t.x,t.y,t.z,s,t.yaw,hash2(i,5),d.flat?0.85+0.3*hash2(i,9):1,d.flat?t.v:0]};
    if(d.far!==undefined)far.push([t.x,t.y,t.z,s,t.yaw,hash2(i,5),1,d.far]);
    const key=Math.floor(t.x/HC)*4096+Math.floor(t.z/HC);(hash.get(key)||hash.set(key,[]).get(key)).push(o);
  }
  const B={},reach=Math.max(...Object.values(KIND).map(d=>d.mid));
  // the meshes, one at a time
  function*build(){
    for(const [name,d] of Object.entries(KIND)){
      if(!list.some(t=>t.kind===name))continue;B[name]=[];
      for(let v=0;v<d.n;v++){
        setDense(DENSE);const g0=d.geo(v,0);setDense(1);const g1=d.geo(v,1);geos.push(g0,g1);
        B[name][v]=[batch(g0,mat,d.cap[0],group),batch(g1,mat,d.cap[1],group),d.flat?null:batch(g1,depth,400,shadowGroup)];B[name][v][2]?.m.layers.set(3);yield;   // (shadows within 70 m: the near maps)
      }
    }
    // the trees beyond reach: cards, one draw
    if(far.length){const g=farGeometry(),ig=new THREE.InstancedBufferGeometry();for(const k in g.attributes)ig.setAttribute(k,g.attributes[k]);ig.setIndex(g.index);
      const A=new Float32Array(far.length*4),Bf=new Float32Array(far.length*4);far.forEach((r,i)=>{A.set(r.slice(0,4),i*4);Bf.set(r.slice(4),i*4)});
      ig.setAttribute('iA',new THREE.InstancedBufferAttribute(A,4));ig.setAttribute('iB',new THREE.InstancedBufferAttribute(Bf,4));ig.instanceCount=far.length;geos.push(g,ig);
      const m=new THREE.Mesh(ig,farMat);m.frustumCulled=false;m.matrixAutoUpdate=false;group.add(m)}
  }
  const last=new THREE.Vector3(1e9,0,0);let built=false;
  const update=eye=>{
    if(!built||last.distanceTo(eye)<3)return;last.copy(eye);
    // the card trees stand aside within the light meshes' reach (the flat reach of the shortest tree kind)
    U.uNear.value.set(eye.x,eye.z,100*q);
    for(const k in B)for(const set of B[k])for(const b of set)if(b)b.n=0;
    for(let i=Math.floor((eye.x-reach)/HC);i<=(eye.x+reach)/HC;i++)for(let j=Math.floor((eye.z-reach)/HC);j<=(eye.z+reach)/HC;j++)for(const t of hash.get(i*4096+j)||[]){
      const d=KIND[t.k],flat=Math.hypot(t.x-eye.x,t.z-eye.z),dist=Math.hypot(flat,t.y-eye.y),set=B[t.k]?.[t.v];if(!set)continue;
      // trees hand over to their cards by the same flat distance the shader uses
      if(d.far!==undefined?flat>=100*q:dist>d.mid)continue;
      set[dist<d.near?0:1].push(t.rec,0);if(set[2]&&dist<55)set[2].push(t.rec,0);
    }
    for(const k in B)for(const set of B[k])for(const b of set)b?.end();
  };
  return {group,shadowGroup,update,build,casters:K.casters,reset(){last.x=1e9},get ready(){return built},done(){built=true},
    dispose(){K.dispose();group.removeFromParent();shadowGroup.removeFromParent();group.clear();shadowGroup.clear()}};
}

// the plan's trees, and those that stand in the squares' planters, the market rings and the college quad (the models draw only the stone)
function withPlanted(P){
  const add=[],olive=TREE_KINDS.indexOf('olive'),broad=TREE_KINDS.indexOf('broad'),put=(x,y,z,s,k)=>add.push(x,y,z,s,k,hash2(x*7|0,z*7|0));
  for(const list of P.props||[])for(const p of list){if(p.kind==='planter'&&(p.seed*997|0)%3)put(p.x,p.y+0.55,p.z,0.74,olive);else if(p.mark==='marketree')put(p.x,p.y+0.4,p.z,0.72,broad)}
  for(const p of P.places||[])if(p.id==='square')for(let i=0;i<8;i+=2){const a=TAU*i/8-(p.yaw||0);put(p.x+Math.cos(a)*14,p.y+0.55,p.z+Math.sin(a)*14,0.74,olive)}
  for(const p of P.places||[])if(p.id==='quad')for(const t of quadTrees(p)){const [x,z]=toWorld(p,t.x,t.z);put(x,p.y+0.1,z,t.scale,TREE_KINDS.indexOf(t.kind))}
  const T=new Float32Array(P.trees.length+add.length);T.set(P.trees);T.set(add,P.trees.length);return T;
}
const QUAL={low:{near:38,mid:150,under:22,grass:20,far:0.6},medium:{near:60,mid:240,under:36,grass:30,far:0.85},high:{near:85,mid:320,under:48,grass:40,far:1}};

export function createTrees({P,materials,quality='high'}){
  const DENSE={low:0.9,medium:1.45,high:2.1}[quality]||1.45,Q=QUAL[quality]||QUAL.medium,K=leafKit(materials),{U,mat,depth,farMat,geos,batch}=K;
  const group=new THREE.Group(),shadowGroup=new THREE.Group();group.name='trees';group.matrixAutoUpdate=shadowGroup.matrixAutoUpdate=false;
  // the plan's trees as records: x,y,z,scale, yaw,tint,stretch,kind, then the mesh they use
  const T=withPlanted(P),count=T.length/TREE,D=new Float32Array(count*8),V=new Uint8Array(count);
  const VAR={broad:2,pine:2,cypress:1,olive:1,bush:2},base=[];let nv=0;for(const k of TREE_KINDS){VAR[k]??=1;base.push(nv);nv+=VAR[k]}
  const tall=TREE_KINDS.map(k=>TALL_KINDS.includes(k));
  const HC=64,hash=new Map(),hkey=(i,j)=>i*4096+j;
  for(let i=0;i<count;i++){
    const o=i*TREE,k=T[i*TREE+4],s=T[o+5],h=hash2(i,17);D.set([T[o],T[o+1]-0.05,T[o+2],T[o+3],s*TAU,hash2(i,5),tall[k]?0.92+0.16*hash2(i,9):0.85+0.3*hash2(i,9),tall[k]?0:k],i*8);
    V[i]=base[k]+(VAR[TREE_KINDS[k]]>1?(h<0.5?0:1):0);
    const key=hkey(Math.floor(T[o]/HC),Math.floor(T[o+2]/HC));if(!hash.has(key))hash.set(key,[]);hash.get(key).push(i);
  }
  const nearB=[],midB=[],shadowB=[],shapes=[];   // (shapes: country/trees.js plants its own with them)
  for(const k of TREE_KINDS)for(let v=0;v<VAR[k];v++){
    setDense(DENSE);const g0=treeGeometry(k,v,0);setDense(1);const g1=treeGeometry(k,v,1);geos.push(g0,g1);shapes.push({k,v,g0,g1});
    nearB.push(batch(g0,mat,700,group));shadowB.push(v?shadowB.at(-1):batch(g1,depth,1800,shadowGroup));
    if(!v&&(k==='bush'||k==='olive'))shadowB.at(-1).m.layers.set(3);
    midB.push(v?midB.at(-1):batch(g1,mat,3500,group));   // past the near ring one shape a kind: turn, size and tint tell them apart
  }
  // the tall ones keep their shape to the far side of the city: a mesh of their own for each kind, all of them in one draw
  const farTall=TREE_KINDS.map((k,i)=>{if(!tall[i])return null;const g=treeGeometry(k,0,2);geos.push(g);let n=0;for(let t=0;t<count;t++)if(T[t*TREE+4]===i)n++;return batch(g,mat,Math.max(1,n),group)});
  const tallList=[];for(let i=0;i<count;i++)if(tall[T[i*TREE+4]])tallList.push(i);
  // ferns and wildflowers are the island's own; the grass is greenery.js's
  const small=[islandPlant('fern',{lod:1}),smallGeometry(1),islandPlant('wild',{seed:4})].map((g,k)=>{geos.push(g);return batch(g,mat,[500,600,120][k],group)});
  const green=createGreenery({P,K,group,shadowGroup,quality});
  // the rest of the city: one draw per tile, over the whole plan
  const far=farGeometry(),TS=1920,tiles=new Map();geos.push(far);
  for(let i=0;i<count;i++){if(tall[T[i*TREE+4]])continue;const k=hkey(Math.floor((D[i*8]-WORLD.x0)/TS),Math.floor((D[i*8+2]-WORLD.z0)/TS));if(!tiles.has(k))tiles.set(k,[]);tiles.get(k).push(i)}
  const cardTiles=[];
  for(const list of tiles.values()){
    list.sort((a,b)=>hash2(a,3)-hash2(b,3));
    const g=new THREE.InstancedBufferGeometry();for(const k in far.attributes)g.setAttribute(k,far.attributes[k]);g.setIndex(far.index);
    const A=new Float32Array(list.length*4),B=new Float32Array(list.length*4),box=new THREE.Box3(),p=new THREE.Vector3();
    list.forEach((i,j)=>{A.set(D.subarray(i*8,i*8+4),j*4);B.set(D.subarray(i*8+4,i*8+8),j*4);box.expandByPoint(p.set(D[i*8]-6,D[i*8+1],D[i*8+2]-6));box.expandByPoint(p.set(D[i*8]+6,D[i*8+1]+16,D[i*8+2]+6))});
    g.setAttribute('iA',new THREE.InstancedBufferAttribute(A,4));g.setAttribute('iB',new THREE.InstancedBufferAttribute(B,4));g.instanceCount=Math.ceil(list.length*Q.far);
    g.userData.all=g.instanceCount;g.boundingBox=box;g.boundingSphere=box.getBoundingSphere(new THREE.Sphere());const m=new THREE.Mesh(g,farMat);m.matrixAutoUpdate=false;group.add(m);geos.push(g);cardTiles.push(g);
  }
  // the flat third card of a far clump is edge-on (and thrown away) seen from anywhere but well above: not drawn then
  const flatCards=eye=>{for(const g of cardTiles){const b=g.boundingBox,d=Math.max(Q.mid,Math.hypot(Math.max(b.min.x-eye.x,0,eye.x-b.max.x),Math.max(b.min.z-eye.z,0,eye.z-b.max.z)));g.drawRange.count=eye.y-b.min.y<d*0.18?12:Infinity;
    g.instanceCount=d>800?Math.ceil(g.userData.all*0.65):g.userData.all}};   // (hash order, so a far tile thins evenly)

  // ---- around the player ----
  const center=new THREE.Vector2(1e9,1e9),nearList=[],midList=[];let under=[];
  const path=P.path||[],pathDist=(x,z)=>{let best=1e9;for(let i=2;i<path.length;i+=2){const ax=path[i-2],az=path[i-1],dx=path[i]-ax,dz=path[i+1]-az,t=clamp(((x-ax)*dx+(z-az)*dz)/(dx*dx+dz*dz||1),0,1);best=Math.min(best,Math.hypot(x-ax-dx*t,z-az-dz*t))}return best};
  const cv=[0,0,0,0],rec=new Float32Array(9);
  const pal=P.places?.find(p=>p.id==='palace'),pc=Math.cos(pal?.yaw||0),ps=Math.sin(pal?.yaw||0);
  const inGardens=(x,z)=>{if(!pal)return false;const dx=x-pal.x,dz=z-pal.z,lx=dx*pc-dz*ps,lz=dx*ps+dz*pc;return Math.abs(lx)<430&&lz>-150&&lz<320};
  // one cell of undergrowth, the same every time: appends [x,y,z,s,yaw,tint,stretch,0,kind]
  const grow=(i,j,size,out,cx,cz)=>{
    const h=hash2(i,j*3+1),x=(i+hash2(i,j+11))*size,z=(j+hash2(i+7,j))*size,d=Math.hypot(x-cx,z-cz);
    const c=P.coverAt(x,z,cv),wood=c[2]>0.55,green=c[1]>0.55&&c[0]<0.35;if(!wood&&!green)return;
    const y=P.heightAt(x,z);if(y<1.3||P.deckAt(x,z)!==null)return;   // nothing grows up through stairs or a floor
    if(P.roadAt(x,z)>190||P.sownAt?.(x,z))return;if(wood&&pathDist(x,z)<(size===4?3.4:1.9))return;
    let kind,s;
    let fade=0;
    if(size===4){   // bigger things
      if(!wood||d>Q.under)return;kind=h<0.6?0:h<0.72?1:-1;if(kind<0)return;s=0.6+hash2(i+3,j+5)*(kind?0.7:0.9);
    }else{
      const reach=Q.grass*0.8;if(d>reach)return;const patch=valueNoise2(x/9,z/9,77),mown=inGardens(x,z);
      if(wood){if(h>0.6)return;if(h>0.05)return;kind=0;s=0.6}
      else if(mown)return;
      else{if(patch<=0.66||h>=0.04)return;kind=2;s=0.65+hash2(i+1,j+1)*0.35}
      fade=reach;
    }
    out.push([x,y-0.02,z,s,h*40,hash2(i,j+31),1,fade,kind]);
  };
  const gather=(cx,cz)=>{
    nearList.length=midList.length=0;center.set(cx,cz);U.uNear.value.set(cx,cz,Q.mid);
    const r=Math.ceil(Q.mid/HC),a=Math.floor(cx/HC),b=Math.floor(cz/HC);
    for(let i=a-r;i<=a+r;i++)for(let j=b-r;j<=b+r;j++)for(const t of hash.get(hkey(i,j))||[]){const d=Math.hypot(D[t*8]-cx,D[t*8+2]-cz);if(d<Q.near)nearList.push(t);else if(d<Q.mid)midList.push(t)}
    for(const B of shadowB)B.n=0;
    for(const t of nearList)shadowB[V[t]].push(D,t*8);
    for(const t of midList)if(Math.hypot(D[t*8]-cx,D[t*8+2]-cz)<Q.near+45)shadowB[V[t]].push(D,t*8);
    for(const B of shadowB)B.end();
    for(const B of farTall)if(B)B.n=0;
    for(const t of tallList){const d=Math.hypot(D[t*8]-cx,D[t*8+2]-cz);if(d>=Q.mid&&d<2400)farTall[T[t*TREE+4]].push(D,t*8)}
    for(const B of farTall)B?.end();
    under=[];
    for(const [size,R] of [[4,Q.under],[0.85,Q.grass*0.8]])for(let i=Math.floor((cx-R)/size);i<=(cx+R)/size;i++)for(let j=Math.floor((cz-R)/size);j<=(cz+R)/size;j++)grow(i,j,size,under,cx,cz);
  };
  const fr=new THREE.Frustum(),pm=new THREE.Matrix4(),sp=new THREE.Sphere();
  const stats={near:0,mid:0,under:0,tris:0};
  const update=(eye,cam)=>{
    green.update(eye,cam);flatCards(eye);
    if(Math.hypot(eye.x-center.x,eye.z-center.y)>6)gather(eye.x,eye.z);
    if(cam){pm.multiplyMatrices(cam.projectionMatrix,cam.matrixWorldInverse);fr.setFromProjectionMatrix(pm)}
    const seen=(x,y,z,r)=>!cam||(sp.center.set(x,y,z),sp.radius=r,fr.intersectsSphere(sp));
    for(const B of nearB)B.n=0;for(const B of midB)B.n=0;for(const B of small)B.n=0;   // (a shared mid batch is in midB twice)
    for(const [list,batches] of [[nearList,nearB],[midList,midB]])for(const t of list){const o=t*8,s=D[o+3];const big=tall[T[t*TREE+4]];if(seen(D[o],D[o+1]+(big?9:5)*s,D[o+2],(big?13:7)*s))batches[V[t]].push(D,o)}
    for(const u of under)if(seen(u[0],u[1]+0.6,u[2],2)){rec.set(u);small[u[8]].push(rec,0)}
    stats.tris=0;stats.near=stats.mid=stats.under=0;
    for(const [batches,key] of [[nearB,'near'],[new Set(midB),'mid'],[small,'under']])for(const B of batches){B.end();stats[key]+=B.n;stats.tris+=B.n*B.tris}
  };
  return {
    group,shadowGroup,update,stats,green,kit:K,shapes,casters:K.casters,materials:[mat,farMat],records:T,get under(){return under},
    addTo(scene,shadowScene){scene.add(group);shadowScene.add(shadowGroup)},
    dispose(){green.dispose();K.dispose();group.removeFromParent();shadowGroup.removeFromParent()},
  };
}
