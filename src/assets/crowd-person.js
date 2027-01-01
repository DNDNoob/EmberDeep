// A crowd of lifelike people: everyone is the same person at every distance, drawn as richly as their distance deserves.
//
//   full  the shared 3D person (shared-person.js): own face, strands of hair, moving mouth and eyes. At most `cap` at once, the nearest first
//   mid   one mesh of about 7,000 triangles with pictures taken from the full person, all of a body's people in one draw
//   far   one mesh of about 800 triangles in the same clothes and colors, also one draw a body
// src/crowd/levels.js decides who is what and how far a change has melted; aritor-people.js decides what everyone looks like. All three levels
// take their colors from the same look and their steps from the same motion, so a change is hard to see.
//
//   const crowd=createCrowd({island:{U,taps}})     island: draw with the island's light (src/island/standard.js); leave it out for three.js lights
//   scene.add(crowd.group); shadowScene?.add(crowd.shadowGroup)      (with three.js lights the group casts its own shadows)
//   compile:(object)=>Promise                      compiles an object's shaders for the scene in the background, so nobody waits for them
//   await crowd.load()                             fetches the light copies, then the full ones; false if there are none (a page from disk)
//   crowd.update(dt,people,eye,heading[,edge])     people: plain objects the scene keeps, {x,y,z,yaw,look,walk:0..1 or a speed in m/s,talk:0..1,on,lite (never in full)}
//                                                  (walk says that they are walking; the steps follow the ground they really cover) and gait (one of
//                                                  person-gait.js), gx,gz (how the ground rises along x and z), march (meters marched, to keep step),
//                                                  and for what they are doing: act (a name in person-acts.js, at: its clock in seconds) and
//                                                  carry (a load: basket, sack, bread or stick), arm (a weapon in the hand whatever they do,
//                                                  in place of the one an act would give them); and for one a scene directs: gaze (a yaw they turn
//                                                  their head toward, full copy only) and chat (they may talk as they walk); near: their distance counts
//                                                  as this many times what it is (under 1 keeps them in full farther off); lean: a quaternion that
//                                                  tips the full person (a rider)
//   island.inside: {U,glsl} lights whoever is indoors by the room's own light (islandLit)
//   crowd.stats                                    {full,ready,mid,far,...}
// The models face +z at yaw 0; `front:-1` turns them for a scene whose people face -z.
import * as THREE from 'three';
import {GLTFLoader} from 'three/addons/loaders/GLTFLoader.js';
import {MeshoptDecoder} from 'three/addons/libs/meshopt_decoder.module.js';
import {mergeGeometries} from 'three/addons/utils/BufferGeometryUtils.js';
import {createLevels} from '../crowd/levels.js';
import {islandLit} from '../island/standard.js';
import {PERSON_ACTS} from './person-acts.js';
import {GAITS} from './person-gait.js';
import {heldThing,HELD_NAMES} from './held-things.js';
import {longHairShape} from './figure-hair.js';
import {wearGeometrySteps,WEAR_IDS} from './aritor-wear.js';
import {sliced} from '../lib/slices.js';
import {sharedPersonModel,personMotion,loadBody,releaseBody,giveBack,canLoad,NPC_FACES} from './shared-person.js';
import {ARITOR_BODIES,personRecipe,aritorLook} from './aritor-people.js';
import {DERIVED,deriveBody,STRIPE_GLSL,WORN,stripes} from './aritor-bodies.js';

export const CROWD_BODIES=Object.keys(ARITOR_BODIES);
const fileOf=body=>`models/npc-aritor-${body}-crowd.glb`;
const read=body=>{if(!files.has(body))files.set(body,new GLTFLoader().setMeshoptDecoder(MeshoptDecoder).loadAsync(fileOf(body)).then(g=>g.scene));return files.get(body)};
const made=new Map();
const files=new Map();   // body: its light copies, fetched once for every scene
// the other bodies are made from the four files, once
const fetchBody=body=>{const D=DERIVED[body];if(!D)return read(body);if(!made.has(body))made.set(body,read(D.base).then(s=>deriveBody(body,s,true)));return made.get(body)};

// ---- the motion, as pictures of bones ----
// each frame is a row, each bone three texels (the rows of its matrix). Walking, standing and talking run on one clock (PACE seconds are one
// pair of steps); every act of person-acts.js has its own, and a load is baked both standing and walking
const PACE=2*Math.PI/7.5,CLIPS=[['stand',56,PACE*14,0,0,null],['talk',56,PACE*14,0,1,null]],WALKING={},STILL={};
for(const g in GAITS)CLIPS.push(['gait:'+g,g==='place'?16:32,PACE,1,0,null,g]);
// (what only some bodies do comes last, so the others' pictures end before it)
for(const [name,A] of Object.entries(PERSON_ACTS).sort((a,b)=>(a[1].only?9-a[1].only.length:0)-(b[1].only?9-b[1].only.length:0))){
  if(A.same){WALKING[name]='walk:'+A.same;STILL[name]='stand:'+A.same;continue}
  if(GAITS[name])continue;   // (running is a way of going, not a thing done on the spot)
  if(A.carry){CLIPS.push(['walk:'+name,28,PACE,1,0,name,A.gait||'walk'],['stand:'+name,A.n,A.span,0,0,name]);WALKING[name]='walk:'+name;STILL[name]='stand:'+name}
  else{CLIPS.push([name,A.n,A.span,0,0,name]);STILL[name]=name}
}
// (the arena's fighters do little else, so little else is baked for them)
const FEW=new Set(['sit','lie','lean','watch','floor','clap','cheer','drink','run','throw','crouch','draw','sulk','point','spear','sword','quarterstaff','armband','fall','fists','punch','struck','pocket','shoot','cut','swing','drop','borne','bear','shielded','victor','spearwall','wallwalk','archer','saddle','callout','sick','clutch','bars']),LIMITED={fighter:FEW,brute:FEW};
const doneBy=(body,act)=>(!PERSON_ACTS[act]?.only||PERSON_ACTS[act].only.includes(body))&&(!act||!LIMITED[body]||LIMITED[body].has(act));
const rowsOf=body=>{let n=0,all=0;for(const c of CLIPS){all+=c[1];if(doneBy(body,c[5]))n=all}return n};
function bakeMotion(scene,body){
  const model=scene.clone(true);let skin=null;scene.traverse(m=>{if(m.isSkinnedMesh)skin??=m});
  const names=skin.skeleton.bones.map(b=>b.name),inv=skin.skeleton.boneInverses,bones=names.map(n=>model.getObjectByName(n));
  const {root,pose,gait}=personMotion(model,'aritor-'+body),W=names.length*3,ROWS=rowsOf(body),data=new Float32Array(W*ROWS*4),M=new THREE.Matrix4();
  const set=(t,speed,talk,act,style)=>{pose(t,speed,talk,0,0,act,1,0,style);root.updateMatrixWorld(true)};
  const row=(t,speed,talk,act,out,k,style)=>{set(t,speed,talk,act,style);bones.forEach((b,i)=>{const e=M.multiplyMatrices(b.matrixWorld,inv[i]).elements,o=i*12;for(let r=0;r<3;r++)for(let c=0;c<4;c++)out[o+r*4+c]+=e[c*4+r]*k})};
  let at=0;
  for(const [,n,span,speed,talk,act,style] of CLIPS)if(!doneBy(body,act))at+=n;else for(let k=0;k<n;k++,at++){
    const line=new Float32Array(W*4),t=k/n*span,f=speed||PERSON_ACTS[act]?.exact?0:Math.max(0,(t-span*0.86)/(span*0.14));   // the last stretch of a clip leans into its start
    row(t+span,speed,talk,act,line,1-f*f*(3-2*f),style);if(f>0)row(t,speed,talk,act,line,f*f*(3-2*f),style);data.set(line,at*W*4);
  }
  // half floats: a millimeter at arm's length is plenty for the copies that are drawn from this, at half the memory
  const half=Uint16Array.from(data,THREE.DataUtils.toHalfFloat),tex=new THREE.DataTexture(half,W,ROWS,THREE.RGBAFormat,THREE.HalfFloatType);tex.needsUpdate=true;
  const strides={};for(const g in GAITS)strides[g]=gait.stride(g);
  return {tex,strides,shoes:names.flatMap((n,i)=>/^(foot|ball)_/.test(n)?[i]:[]),things:bakeThings(model,set,names,inv)};
}
// Held things on this body: each is fitted in the pose that uses it, and then rides one bone. `local` hangs on the full person's bone;
// `bound` is the same shape in the skin's own space, so the light copies' pictures of bones move it.
function bakeThings(model,set,names,inv){
  const things={},a=new THREE.Vector3(),b=new THREE.Vector3(),c=new THREE.Vector3(),M=new THREE.Matrix4();
  for(const name of HELD_NAMES){
    const T=heldThing(name),i=names.indexOf(T?.bone);if(i<0)continue;const bone=model.getObjectByName(T.bone);
    set(T.t,0,0,T.act);
    // where it goes: the hand's grip (toward the knuckles), a shoulder, or between both hands
    a.set(0,T.lift,0);
    for(const n of T.holds){const h=model.getObjectByName(n),tip=n.startsWith('hand')&&model.getObjectByName(n.replace('hand','middle_01'));h.getWorldPosition(b);if(tip)b.lerp(tip.getWorldPosition(c),0.7);a.addScaledVector(b,1/T.holds.length)}
    const local=T.at(a.y);
    if(T.along){const [p,q]=T.along.map(n=>model.getObjectByName(n).getWorldPosition(new THREE.Vector3()));a.lerpVectors(p,q,0.62);local.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(c.set(0,-1,0),q.sub(p).normalize()))}   // round a limb
    if(!T.worn)local.translate(a.x,a.y,a.z);
    local.applyMatrix4(M.copy(bone.matrixWorld).invert());
    const bound=local.clone().applyMatrix4(M.copy(inv[i]).invert());
    things[name]={bone:T.bone,index:i,local,bound,with:T.with};T.dispose();
  }
  return things;
}
// where in the picture a person's clock is: two rows and how far between them
const START={};{let r=0;for(const c of CLIPS){START[c[0]]=[r,c[1],c[2]];r+=c[1]}}
const frameOf=(clip,clock,out)=>{const [r,n,span]=START[clip],f=((clock/span)%1+1)%1*n,i=Math.floor(f)%n;out[0]=r+i;out[1]=r+(i+1)%n;out[2]=f-Math.floor(f);return out};
// all of a body's held things as one shape, each point knowing which thing it is of; a person draws only the points of what they hold
function thingsGeometry(things){
  // (what goes with a thing, the pen with the ledger, is of it too, on its own bone)
  const names=Object.keys(things).flatMap(k=>[[k,things[k]],...(things[things[k].with]?[[k,things[things[k].with]]]:[])]),count=names.reduce((n,[,T])=>n+T.bound.attributes.position.count,0),g=new THREE.InstancedBufferGeometry(),index=[];
  const P=new Float32Array(count*3),N=new Float32Array(count*3),C=new Float32Array(count*3),part=new Float32Array(count),J=new Float32Array(count*4),Wt=new Float32Array(count*4);
  let at=0;
  for(const [name,T] of names){
    const q=T.bound,n=q.attributes.position.count;
    P.set(q.attributes.position.array,at*3);N.set(q.attributes.normal.array,at*3);C.set(q.attributes.color.array,at*3);
    part.fill(OWN_SLOT|(HELD_NAMES.indexOf(name)+1)<<4,at,at+n);
    for(let i=at;i<at+n;i++){J[i*4]=T.index;Wt[i*4]=1}
    for(const j of q.index.array)index.push(at+j);at+=n;
  }
  const attr=(n,a,k)=>g.setAttribute(n,new THREE.BufferAttribute(a,k));
  attr('position',P,3);attr('normal',N,3);attr('color',C,3);attr('aPart',part,1);attr('skinIndex',J,4);attr('skinWeight',Wt,4);g.setIndex(index);
  return g;
}

// a picked long hairstyle on the light copies (figure-hair.js): drawn the way a held thing is, dyed by the look's hair
function locksGeometry(skin){
  const src=longHairShape(skin.skeleton.bones.map(b=>b.name),skin.skeleton.boneInverses),g=new THREE.InstancedBufferGeometry();
  for(const n in src.attributes)g.setAttribute(n,src.attributes[n]);g.setIndex(src.index);
  g.setAttribute('aPart',new THREE.BufferAttribute(new Float32Array(src.attributes.position.count).fill(SLOTS.indexOf('hair')|1<<4),1));
  return g;
}

// ---- everybody's looks, a row a person ----
const FINE_SHADOW=7,CAST=42,OUT=0.3;   // meters; meters; how far round behind the camera somebody is out of any picture (a cosine)
const SLOTS=['skin','cloth','second','over','trouser','sash','hair','beard','own'],LOOK_W=SLOTS.length+3,OWN_SLOT=SLOTS.indexOf('own');
// what each slot is dyed with: the same multipliers the full person gets, by the name of a material in that slot
const DYE=[['skin'],['tunic','gown'],['apron','shawl'],['coat','jerkin'],['trousers2'],['sash'],['hair'],['beard']];
function writeLook(data,row,look){
  const T=personRecipe(look).tint,o=row*LOOK_W*4;
  for(let s=0;s<SLOTS.length;s++){const k=DYE[s]?.find(n=>T[n]),c=k?T[k]:[1,1,1];data[o+s*4]=c[0];data[o+s*4+1]=c[1];data[o+s*4+2]=c[2];data[o+s*4+3]=1}
  NPC_FACES.forEach((f,i)=>{data[o+SLOTS.length*4+(i/3|0)*4+i%3]=look.face?.[f]||0});
  data[o+3]=look.head||1;data[o+7]=look.stripe||0;   // a child's head size; whose stripes are on the cloth
}

// ---- the shaders ----
// a pattern of dots that never lines up with itself: each level shows on its own share of them, so a change melts instead of popping
const DOTS='fract(52.9829189*fract(dot(gl_FragCoord.xy,vec2(0.06711056,0.00583715))))';
const PERSON=`attribute vec4 iA,iB,iC;attribute vec2 iD;attribute float aPart;attribute vec4 skinIndex,skinWeight;uniform highp sampler2D uMoves,uLooks;varying vec2 vShow;varying vec3 vDye;varying vec4 vRest;
#ifdef CHILD
attribute float aHead;uniform vec3 uNeck;
#endif
#ifdef FACES
attribute float aFace;uniform highp sampler2D uFaces;
#endif
vec4 boneRow(int b,int r,int f){return texelFetch(uMoves,ivec2(b*3+r,f),0);}
void person(out vec3 P,out mat3 R){
  int part=int(aPart+0.5),slot=part&15,worn=part>>4,row=int(iC.z+0.5),wears=int(iC.w+0.5);
  vDye=texelFetch(uLooks,ivec2(slot,row),0).rgb;vShow=iC.xy;P=position;
#ifdef FACES
  if(aFace>=0.0){int k=int(aFace+0.5);ivec2 w=ivec2(textureSize(uFaces,0).x,0);
    for(int j=0;j<3;j++){vec3 a=texelFetch(uLooks,ivec2(${SLOTS.length}+j,row),0).rgb;for(int i=0;i<3;i++){int t=k*9+j*3+i;P+=a[i]*texelFetch(uFaces,ivec2(t%w.x,t/w.x),0).xyz;}}}
#endif
  vRest=vec4(position,slot>0&&slot<4?texelFetch(uLooks,ivec2(1,row),0).a*(slot==2?-1.0:1.0):0.0);   // below 0: the stripes are the apron's
#ifdef CHILD
  P=uNeck+(P-uNeck)*mix(1.0,texelFetch(uLooks,ivec2(0,row),0).a,aHead);
#endif
  vec4 a0=vec4(0.0),a1=a0,a2=a0;ivec4 J=ivec4(skinIndex+0.5);int f0=int(iB.x+0.5),f1=int(iB.y+0.5);
  for(int i=0;i<4;i++){float w=skinWeight[i];if(w<=0.0)continue;int b=J[i];
    a0+=w*mix(boneRow(b,0,f0),boneRow(b,0,f1),iB.z);a1+=w*mix(boneRow(b,1,f0),boneRow(b,1,f1),iB.z);a2+=w*mix(boneRow(b,2,f0),boneRow(b,2,f1),iB.z);}
  vec4 q=vec4(P,1.0);P=vec3(dot(a0,q),dot(a1,q),dot(a2,q));P.y+=dot(iD,P.zx)*(1.0-smoothstep(0.15,0.8,P.y));P*=iB.w;float c=cos(iA.w),s=sin(iA.w);
  mat3 Y=mat3(c,0.0,-s,0.0,1.0,0.0,s,0.0,c);P=Y*P+iA.xyz;R=Y*transpose(mat3(a0.xyz,a1.xyz,a2.xyz));
#ifdef THINGS
  if(worn!=wears)P=vec3(0.0,-1.0e5,0.0);   // of all the things, only the one in their hands
#elif defined(WEARS)
  if((wears&(1<<(worn-1)))==0)P=vec3(0.0,-1.0e5,0.0);   // a player's own things, by their bits
#else
#ifdef CASTS
  if((wears&4)==0)P=vec3(0.0,-1.0e5,0.0);
#endif
  if((worn==1&&(wears&1)==0)||(worn==2&&(wears&2)==0)||(worn>2&&worn!=9&&(wears&(1<<worn))==0)||(worn==9&&(wears&64)!=0))P=vec3(0.0,-1.0e5,0.0);   // what this one does not wear
#endif
}
`;
function drawnAs(material,{moves,looks,faces,far,normals,shadow,things,wear,neck}){
  material.onBeforeCompile=sh=>{
    Object.assign(sh.uniforms,{uMoves:{value:moves},uLooks:{value:looks},...(faces?{uFaces:{value:faces}}:{}),...(normals?{uShape:{value:normals}}:{}),...(neck?{uNeck:{value:new THREE.Vector3(...neck)}}:{})});
    const V=(faces?'#define FACES\n':'')+(things?'#define THINGS\n':'')+(wear?'#define WEARS\n':'')+(shadow?'#define CASTS\n':'')+(neck?'#define CHILD\n':'')+PERSON+(normals?'varying mat3 vTurn;\n':'');
    sh.vertexShader=sh.vertexShader.replace('void main() {',V+'void main() {\nvec3 pP;mat3 pR;person(pP,pR);')
      .replace('#include <beginnormal_vertex>','vec3 objectNormal=normalize(pR*normal);').replace('#include <begin_vertex>','vec3 transformed=pP;'+(shadow?'':'if(vShow.y<=vShow.x)transformed=vec3(0.0,-1.0e5,0.0);')+(normals?'vTurn=normalMatrix*pR;':''));
    if(shadow)return;
    sh.fragmentShader=sh.fragmentShader.replace('void main() {',`varying vec2 vShow;varying vec3 vDye;varying vec4 vRest;\n${STRIPE_GLSL}${normals?'varying mat3 vTurn;uniform sampler2D uShape;':''}\nvoid main() {\n{float d=${DOTS};if(d<vShow.x||d>=vShow.y)discard;}`)
      // what was modeled onto a light copy has no place in its pictures: its color is the point's own
      .replace('#include <map_fragment>','#ifdef USE_MAP\n\tif(vMapUv.x>-0.5)diffuseColor*=texture2D(map,vMapUv);\n#endif')
      .replace('#include <color_fragment>','#include <color_fragment>\n\tdiffuseColor.rgb=aritorStripes(diffuseColor.rgb*vDye,vRest.xyz,vRest.w);');
    if(normals)sh.fragmentShader=sh.fragmentShader.replace('#include <normal_fragment_maps>','if(vMapUv.x>-0.5)normal=normalize(vTurn*(texture2D(uShape,vMapUv).xyz*2.0-1.0))*faceDirection;');
  };
  material.customProgramCacheKey=()=>'crowd'+(wear?'-wear':things?'-things':far?'-far':'-mid')+(shadow?'-shadow':'')+(neck?'-child':'');
  return material;
}

// the ways faces differ, from the file's morphs to a picture the vertex shader reads: nine texels for each point that moves
function faceTexture(g){
  const M=g.morphAttributes.position;if(!M?.length)return null;const n=g.attributes.position.count,id=new Float32Array(n).fill(-1),L=[];
  for(let i=0;i<n;i++)if(M.some(a=>Math.abs(a.getX(i))+Math.abs(a.getY(i))+Math.abs(a.getZ(i))>1e-4)){id[i]=L.length;L.push(i)}
  const W=1026,H=Math.max(1,Math.ceil(L.length*9/W)),d=new Float32Array(W*H*4);L.forEach((i,k)=>M.forEach((a,m)=>{const o=(k*9+m)*4;d[o]=a.getX(i);d[o+1]=a.getY(i);d[o+2]=a.getZ(i)}));
  g.setAttribute('aFace',new THREE.BufferAttribute(id,1));const t=new THREE.DataTexture(d,W,H,THREE.RGBAFormat,THREE.FloatType);t.needsUpdate=true;return t;
}

export function createCrowd({island=null,compile=null,max=128,front=1,fineShadow=FINE_SHADOW,shadowLayer=3,bodies=CROWD_BODIES,...levelOptions}={}){
  const group=new THREE.Group(),shadowGroup=new THREE.Group();group.name='crowd';
  const casters=[];   // (the batches that cast, for a scene that leaves out those with nobody in a shadow map: aritor/shade.js)
  const own=[],sources=[],kinds=new Map(),state=new Map(),rows=[];for(let i=max-1;i>=0;i--)rows.push(i);
  const lookData=new Float32Array(LOOK_W*max*4),looks=new THREE.DataTexture(lookData,LOOK_W,max,THREE.RGBAFormat,THREE.FloatType);looks.needsUpdate=true;own.push(looks);
  const stats={people:0,full:0,ready:0,mid:0,far:0,draws:0,dressMs:0};
  let gone=false,fullReady=new Set();

  /* ---------- the light copies ---------- */
  function addKind(body,scene){
    const {tex:moves,things,strides,shoes}=bakeMotion(scene,body),K={};scenes[body]=scene;own.push(moves);sources.push(scene);thingsOf[body]=things;stridesOf[body]=strides;movesOf[body]=moves;shoesOf[body]=shoes;
    for(const k in things)own.push(things[k].local,things[k].bound);
    scene.traverse(m=>{
      if(!m.isSkinnedMesh)return;const far=/^Far/i.test(m.name),src=m.geometry,g=new THREE.InstancedBufferGeometry();
      const ours=!!DERIVED[body];   // a made body has colors of its own on what was added to it
      for(const n of ['position','normal','uv','color','skinIndex','skinWeight','aHead'])if(src.attributes[n]&&!(n==='color'&&!far&&!ours))g.setAttribute(n,src.attributes[n]);
      const part=src.attributes._part||src.attributes._PART;g.setAttribute('aPart',part);g.setIndex(src.index);g.morphAttributes.position=src.morphAttributes.position;
      const faces=far?null:faceTexture(g);g.morphAttributes={};if(faces)own.push(faces);
      const at=(n,k=4)=>{const a=new THREE.InstancedBufferAttribute(new Float32Array(max*k),k);a.setUsage(THREE.DynamicDrawUsage);g.setAttribute(n,a);return a};
      const o={moves,looks,faces,far,normals:far?null:m.material.normalMap,neck:g.attributes.aHead?scene.userData.neck:null},base={side:THREE.DoubleSide};
      const mat=drawnAs(new THREE.MeshStandardMaterial({...base,roughness:0.86,metalness:0,map:far?null:m.material.map,vertexColors:far||ours}),o);
      if(island)islandLit(mat,island.U,{taps:island.taps,inside:island.inside});
      const dark=drawnAs(island?new THREE.MeshBasicMaterial({...base,colorWrite:true}):new THREE.MeshDepthMaterial({...base,depthPacking:THREE.RGBADepthPacking}),{...o,shadow:true,normals:null});
      // what casts is not quite what shows, so the shadow has a count of its own over the same buffers
      const B={g,n:0,cast:0,show:0,A:at('iA'),B:at('iB'),C:at('iC'),D:at('iD',2),mesh:new THREE.Mesh(g,mat)};B.meshes=[B.mesh];B.gs=g;
      if(island){B.gs=new THREE.InstancedBufferGeometry();for(const n in g.attributes)B.gs.setAttribute(n,g.attributes[n]);B.gs.setIndex(g.index);own.push(B.gs);const s=new THREE.Mesh(B.gs,dark);s.layers.set(shadowLayer);shadowGroup.add(s);B.meshes.push(s);casters.push({m:s,A:B.A,r:1.4,y:0.9})}else{B.mesh.castShadow=B.mesh.receiveShadow=true;B.mesh.customDepthMaterial=dark}
      group.add(B.mesh);for(const q of B.meshes){q.frustumCulled=false;q.matrixAutoUpdate=false;q.visible=false}
      g.instanceCount=0;own.push(g,mat,dark);K[far?'far':'mid']=B;
    });
    // what they hold: one more draw a body, without a shadow (too small to miss)
    const g=thingsGeometry(things),at=n=>{const a=new THREE.InstancedBufferAttribute(new Float32Array(max*4),4);a.setUsage(THREE.DynamicDrawUsage);g.setAttribute(n,a);return a};
    const mat=drawnAs(new THREE.MeshStandardMaterial({side:THREE.DoubleSide,roughness:0.8,metalness:0,vertexColors:true}),{moves,looks,faces:null,far:true,things:true});
    if(island)islandLit(mat,island.U,{taps:island.taps,inside:island.inside});
    const B={g,n:0,cast:0,show:0,A:at('iA'),B:at('iB'),C:at('iC'),D:at('iD',2),mesh:new THREE.Mesh(g,mat)};B.meshes=[B.mesh];B.gs=g;
    group.add(B.mesh);B.mesh.frustumCulled=false;B.mesh.matrixAutoUpdate=false;B.mesh.visible=false;B.mesh.receiveShadow=!island;g.instanceCount=0;own.push(g,mat);K.held=B;
    // long hair on the light copies, for a player who picked it: one more draw a body only while one is seen
    {let skin=null;scene.traverse(m=>{if(m.isSkinnedMesh)skin??=m});const g=locksGeometry(skin),at=(n,k=4)=>{const a=new THREE.InstancedBufferAttribute(new Float32Array(max*k),k);a.setUsage(THREE.DynamicDrawUsage);g.setAttribute(n,a);return a};
      const L={g,gs:g,n:0,cast:0,show:0,A:at('iA'),B:at('iB'),C:at('iC'),D:at('iD',2),mesh:new THREE.Mesh(g,mat)};L.meshes=[L.mesh];
      group.add(L.mesh);L.mesh.frustumCulled=false;L.mesh.matrixAutoUpdate=false;L.mesh.visible=false;L.mesh.receiveShadow=!island;g.instanceCount=0;own.push(g);K.locks=L}
    kinds.set(body,K);
  }
  // a player's own things over their outfit (aritor-wear.js): one more draw a body, only while somebody wears one. Measured and built a few ms at
  // a time in idle moments the first time it is asked for, and compiled before it is shown; townspeople never need it
  const wears=new Map(),scenes={};
  function wearOf(body){
    let W=wears.get(body);if(W)return W.ready?W.B:null;
    wears.set(body,W={B:null,ready:false});
    sliced(wearGeometrySteps(scenes[body],body,OWN_SLOT),()=>gone).then(g=>{
      if(gone||!g)return;
        const at=(n,k=4)=>{const a=new THREE.InstancedBufferAttribute(new Float32Array(max*k),k);a.setUsage(THREE.DynamicDrawUsage);g.setAttribute(n,a);return a};
        const mat=drawnAs(new THREE.MeshStandardMaterial({side:THREE.DoubleSide,roughness:0.84,metalness:0,vertexColors:true}),{moves:movesOf[body],looks,faces:null,far:true,wear:true});
        if(island)islandLit(mat,island.U,{taps:island.taps,inside:island.inside});
        const B={g,gs:g,n:0,cast:0,show:0,A:at('iA'),B:at('iB'),C:at('iC'),D:at('iD',2),mesh:new THREE.Mesh(g,mat)};B.meshes=[B.mesh];
        B.mesh.frustumCulled=false;B.mesh.matrixAutoUpdate=false;B.mesh.visible=false;B.mesh.receiveShadow=!island;g.instanceCount=0;own.push(g,mat);
        const show=()=>{if(gone)return;group.add(B.mesh);kinds.get(body).wear=B;W.B=B;W.ready=true};
        group.add(B.mesh);Promise.resolve(compile?.(B.mesh)).catch(e=>console.warn('What a player wears was not compiled ahead:',e?.message||e)).then(show);
    }).catch(e=>console.warn('What a player wears could not be made:',e));
    return null;
  }
  const bitsOf=items=>items.reduce((w,id)=>WEAR_IDS.includes(id)?w|1<<WEAR_IDS.indexOf(id):w,0);
  // the full person holds a mesh of their own on the bone, in the same light
  const thingsOf={},stridesOf={},movesOf={},shoesOf={};
  const held=new THREE.MeshStandardMaterial({vertexColors:true,roughness:0.8,metalness:0,side:THREE.DoubleSide});own.push(held);
  if(island)islandLit(held,island.U,{taps:island.taps,inside:island.inside});
  function handOver(H,body,name){
    if(H.holding===name)return;H.holding=name;
    for(const k in H.things)H.things[k].visible=false;
    if(!name||!thingsOf[body]?.[name]||!H.model.userData.shared())return void(H.holding=undefined);
    for(const n of [name,thingsOf[body][name].with]){const T=thingsOf[body][n];if(!T)continue;
      let m=H.things[n];if(!m){const bone=H.model.getObjectByName(T.bone);if(!bone)return;m=H.things[n]=new THREE.Mesh(T.local,held);m.receiveShadow=!island;bone.add(m)}
      m.visible=true}
  }
  /* ---------- the full copies ---------- */
  const heroes=[];
  function heroOf(look){
    const show={value:new THREE.Vector2(-1,0)};
    const striped=stripes(look.stripe);
    const model=sharedPersonModel({...personRecipe(look),finish:(q,m,{skin})=>{
      striped(q,m);
      if(look.iris&&q.name==='eye')paleIris(q,look.iris);
      const before=q.onBeforeCompile,key=q.customProgramCacheKey.bind(q);
      q.onBeforeCompile=(sh,r)=>{before.call(q,sh,r);sh.uniforms.uShow=show;sh.fragmentShader=sh.fragmentShader.replace('void main() {',`uniform vec2 uShow;\nvoid main() {\n{float d=${DOTS};if(d<uShow.x||d>=uShow.y)discard;}`)};
      q.customProgramCacheKey=()=>key()+'|melt';
      if(island)islandLit(q,island.U,{taps:island.taps,skin,inside:island.inside});
    }});
    model.traverse(m=>{if(m.isMesh)m.castShadow=false});return {model,show,things:{},holding:null,head:look.head||1,ok:!compile,busy:null};   // the light copy casts for all
  }
  // A person is two dozen meshes; those of one stuff (cuffs, belt and hems of one braid) are joined into one draw. A set is joined once a body.
  const joins=new Map(),MOUTH=/^(teeth|gum|lash)$/;
  const form=m=>Object.entries(m.geometry.attributes).map(([k,a])=>k+a.array.constructor.name+a.itemSize+a.normalized).sort().join();
  function join(H,body){
    H.joined=true;H.mouth=[];const by=new Map();
    H.model.traverse(m=>{if(!m.isSkinnedMesh)return;m.castShadow=false;   // (a person built late, waiting for a hairstyle, too)
     if(MOUTH.test(m.material.name))H.mouth.push(m);
      if(m.visible&&!m.geometry.morphAttributes.position?.length){const k=m.material.name+form(m);(by.get(k)||by.set(k,[]).get(k)).push(m)}});
    for(const [k,L] of by){
      if(L.length<2)continue;const key=body+k+L.map(m=>m.name),inv=L[0].skeleton.boneInverses;
      if(!joins.has(key))joins.set(key,L.every(m=>m.material.color.equals(L[0].material.color)&&m.skeleton.boneInverses.length===inv.length&&m.skeleton.boneInverses.every((q,i)=>q.equals(inv[i])))?mergeGeometries(L.map(m=>m.geometry)):null);
      const g=joins.get(key);if(!g)continue;L[0].geometry=g;for(const m of L.slice(1)){m.removeFromParent();m.material.dispose();m.skeleton.dispose()}
    }
  }
  // eyes of another color than the brown they are painted: whatever of the eye is darker than its white and lighter than its pupil takes it
  function paleIris(q,hex){
    const color={value:new THREE.Color(hex)},before=q.onBeforeCompile,key=q.customProgramCacheKey.bind(q);
    q.onBeforeCompile=(sh,r)=>{before.call(q,sh,r);sh.uniforms.uIris=color;sh.fragmentShader=sh.fragmentShader.replace('void main() {','uniform vec3 uIris;\nvoid main() {')
      .replace('#include <color_fragment>','#include <color_fragment>\n{float l=dot(diffuseColor.rgb,vec3(0.3,0.6,0.1)),k=smoothstep(0.004,0.02,l)*(1.0-smoothstep(0.09,0.22,l));diffuseColor.rgb=mix(diffuseColor.rgb,uIris*clamp(l*9.0,0.35,1.0),k);}')};
    q.customProgramCacheKey=()=>key()+'|iris';
  }
  // A full person is drawn by a dozen big shaders, and a graphics card can take seconds over them. So nobody is shown in full before theirs are
  // compiled in the background (`compile`, from the scene; the light copy stands in), and one material of each kind is kept for as long as the
  // crowd is, because three.js throws a shader away with its last material and the next person met would wait for it all over again.
  const kept=new Map();
  const signOf=m=>{const q=m.material,g=m.geometry;return [q.type,q.customProgramCacheKey(),q.side,q.alphaTest>0,q.transparent,q.vertexColors,...['map','normalMap','roughnessMap','metalnessMap','aoMap','alphaMap','envMap'].map(k=>q[k]?1:0),...['sheen','clearcoat','iridescence','transmission','anisotropy'].map(k=>q[k]>0?1:0),
    ...Object.keys(g.attributes).sort(),g.morphAttributes.position?.length|0,m.isSkinnedMesh?1:0].join()};
  const hold=model=>model.traverse(m=>{if(!m.isMesh||m.material===held)return;const k=signOf(m);if(!kept.has(k))kept.set(k,m.material)});
  const known=model=>{let all=true;model.traverse(m=>{if(all&&m.isMesh&&m.material!==held&&!kept.has(signOf(m)))all=false});return all};
  let heldAsked=false;
  function ready(H){
    if(!H?.model.userData.shared())return false;
    if(H.ok||H.busy)return H.ok;
    if(!H.joined)join(H,H.body);   // (before the shaders are asked for: joining throws materials away)
    if(known(H.model))return H.ok=true;
    const jobs=[compile(H.model)];
    // and what is in their hands, once
    if(!heldAsked){const T=Object.values(thingsOf).flatMap(o=>Object.values(o))[0];if(T){heldAsked=true;jobs.push(compile(new THREE.Mesh(T.local,held)))}}
    H.busy=Promise.all(jobs).catch(e=>console.warn('A person of Aritor was not compiled ahead:',e?.message||e)).then(()=>{H.busy=null;H.ok=true;if(!gone)hold(H.model);if(gone||H.gone)drop(H.model)});
    return false;
  }
  const drop=(model,all=gone)=>{model.removeFromParent();const bones=new Set(),keep=all?null:new Set(kept.values());model.traverse(m=>{if(m.isMesh&&m.material!==held&&!keep?.has(m.material))m.material.dispose();if(m.skeleton)bones.add(m.skeleton)});for(const b of bones)b.dispose()};
  // (one still compiling is thrown away when that is done: three.js looks at its materials until then)
  const letGo=H=>{H.model.removeFromParent();H.gone=true;H.model.userData.gone=true;if(!H.busy)drop(H.model)};
  const levels=createLevels({...levelOptions,isReady:s=>ready(heroes[s]),onSlot(s,p){
    const was=heroes[s];if(was){letGo(was);heroes[s]=null}
    if(!p)return;const t0=performance.now(),H=heroes[s]=heroOf(p.look);H.body=p.look.body;H.model.visible=false;group.add(H.model);stats.dressMs=Math.max(stats.dressMs,performance.now()-t0);
  }});

  const fa=[0,0,0],fb=[0,0,0];
  function put(B,p,S,y,lo,hi,casts){
    if(!B||B.n>=max)return;const o=B.n++*4,a=B.A.array,b=B.B.array,c=B.C.array,L=p.look;
    a[o]=p.x;a[o+1]=y;a[o+2]=p.z;a[o+3]=S.yaw;b[o]=S.a;b[o+1]=S.b;b[o+2]=S.k;b[o+3]=L.scale||1;B.D.array[o/2]=S.slope.f;B.D.array[o/2+1]=S.slope.s;c[o]=lo;c[o+1]=hi;c[o+2]=S.row;
    let w=(L.extra?1:0)+(L.beard?2:0)+(casts?4:0);if(L.wear)for(const n of L.wear)if(WORN[n])w|=1<<WORN[n];if(L.body==='royal')w|=1<<WORN.Cloak;if(L.body==='royal'||L.body==='guard')w|=1<<WORN.Sword;c[o+3]=w;
  }
  // close by, the finer copy casts the shadow, so it fits the face it falls on; farther off the simple one does
  const fine=[],rest=[],behind=[];
  function putBoth(p,round){
    const S=state.get(p),at=levels.of(p),K=kinds.get(p.look.body),y=S.y,mid=at.full>0||at.mid>0,far=at.far>0,edge=at.full+at.mid;
    if(round===1||round===2){if(mid)put(K.mid,p,S,y,at.full,far?edge:2,round===1);if(round===1){K.mid.cast=K.mid.n;if(far){put(K.far,p,S,y,edge,2,false);K.far.show=K.far.n}}else if(far){put(K.far,p,S,y,edge,2,at.d<CAST);K.far.show=K.far.n}}
    else if((round===4||!far)&&at.d<CAST)put(K.far,p,S,y,0,0,true);
  }
  // Steps go by the ground somebody has really covered, whatever moved them, so a foot that is down stays where it is. They start and stop with
  // the feet passing each other, turn on the spot by stepping, and set their feet on the slope they are on.
  const near=(a,b)=>Math.atan2(Math.sin(a-b),Math.cos(a-b)),passing=c=>{const f=c-Math.floor(c),n=[0.3,0.8,1.3].find(q=>q>=f-1e-6);return n-f};
  function stepOf(p,S,dt){
    const run=GAITS[p.act]?p.act:null,size=p.look.scale||1,strides=stridesOf[p.look.body];S.yaw=(p.yaw||0)+(front<0?Math.PI:0);
    let dx=p.x-S.px,dz=p.z-S.pz;const far=Math.hypot(dx,dz),leapt=far>Math.max(0.6,dt*9),turned=near(p.yaw||0,S.py);S.px=p.x;S.pz=p.z;S.py=p.yaw||0;
    if(leapt){dx=dz=0;S.y=p.y||0}
    const sin=Math.sin(S.yaw),cos=Math.cos(S.yaw),on=dx*sin+dz*cos,v=dt>0&&!leapt?Math.hypot(dx,dz)/dt:S.v;S.v+=(v-S.v)*Math.min(1,dt*10);
    const spin=dt>0?Math.abs(turned)/dt:0;S.turning=Math.max(0,spin>0.45&&!leapt?0.3:S.turning-dt);
    const free=!p.act&&!p.still,going=(p.walk>0.05||run)&&(S.v>0.06||dt<=0),nudged=!going&&free&&(S.v>0.12||S.turning>0),goal=going||nudged?1:0;
    // how they go: as they are told, as their load asks, or by how fast it is
    const pace=(S.walk<1&&p.walk||S.v)/(strides.walk*size),own=S.style&&Math.abs(pace-S.pace)<0.12?S.style:null;
    const style=nudged?'place':run||PERSON_ACTS[p.carry]?.gait||p.gait||(p.carry&&WALKING[p.carry]?'walk':own&&own!=='place'&&!GAITS_FIXED.has(own)?own:pace<0.76?'stroll':pace>1.8?'run':pace>1.2?'brisk':'walk');
    if(goal&&(style!==S.style||!S.gait)){S.style=style;S.pace=pace}
    const clip=!run&&!nudged&&WALKING[p.carry]||'gait:'+(S.style||'walk');
    if(S.gait!==clip&&(goal||!S.gait)){S.gaitWas=S.gait||clip;S.gx=S.walk>0&&S.gait?0:1;S.gait=clip}else if(S.gx<1)S.gx=Math.min(1,S.gx+dt/0.25);
    if(goal&&S.walk<=0)S.step=p.march!==undefined?p.march/(strides[S.style||'walk']*size||1):Math.floor(S.step)+(S.step%1<0.5?0.3:0.8);
    if(goal){const C=strides[S.style||'walk']*size;S.step+=nudged?dt*Math.min(1.5,0.9+spin*0.25):C>0?on/C:0;
      // in step with whoever marches the same way: a little sooner or later each stride, never at the cost of a planted foot
      if(p.march!==undefined&&going&&C>0){const off=p.march/C-S.step;S.step+=Math.max(-0.1*dt,Math.min(0.1*dt,off-Math.round(off)))}}
    else if(S.walk>0){const rest=passing(S.step);S.step+=Math.min(rest,rest*dt/Math.max(dt,S.walk*0.28))}
    S.walk+=Math.max(-dt/0.28,Math.min(dt/0.24,goal-S.walk));
    // up a curb in a moment instead of at once; on a slope exactly
    const y=p.y||0,rise=y-S.y,most=dt*(1+S.v);S.y=Math.abs(rise)>0.7||!goal&&S.walk<=0?y:S.y+Math.max(-most,Math.min(most,rise));
    // the way the ground lies under them, in their own frame (gx,gz: how it rises along x and z)
    const stands=p.act&&!run?0:1,f=((p.gx||0)*sin+(p.gz||0)*cos)*stands,s=((p.gx||0)*cos-(p.gz||0)*sin)*stands,k=Math.min(1,dt*9);S.slope.f+=(Math.max(-0.4,Math.min(0.4,f))-S.slope.f)*k;S.slope.s+=(Math.max(-0.3,Math.min(0.3,s))-S.slope.s)*k;
  }
  const seen=new Set(),GAITS_FIXED=new Set(['old','load','run','skip','creep','place']);
  // edge: the cosine of the angle from the heading to the picture's corner, when the scene knows it: whoever is wholly outside is not drawn
  function update(dt,people,eye,heading,edge=0){
    if(gone||!kinds.size)return stats;let fresh=false;;
    const here=people.length>max?[...people].filter(p=>p.on!==false).sort((a,b)=>(a.x-eye.x)**2+(a.z-eye.z)**2-(b.x-eye.x)**2-(b.z-eye.z)**2).slice(0,max):people;
    seen.clear();for(const p of here)if(p.on!==false&&p.look&&kinds.has(p.look.body))seen.add(p);
    for(const [p,S] of state)if(!seen.has(p)){rows.push(S.row);state.delete(p)}
    levels.update(dt,seen,eye,heading);
    for(const K of kinds.values())for(const n in K)K[n].n=K[n].cast=K[n].show=0;fine.length=rest.length=behind.length=0;
    const hl=heading?Math.hypot(heading.x,heading.y||0,heading.z)||1:1,hy=heading?.y||0;
    for(const p of seen){
      let S=state.get(p);if(!S){S={row:rows.pop(),clock:(p.look.seed*0.618%1)*PACE*14,step:p.look.seed*0.618%1,walk:p.walk>0||GAITS[p.act]?1:0,talk:p.talk||0,look:null,a:0,b:0,k:0,yaw:0,still:null,was:'stand',x:1,gaze:0,
        px:p.x,pz:p.z,py:p.yaw||0,v:p.walk||0,y:p.y||0,gone:p.gone,turning:0,gait:null,gaitWas:null,gx:1,slope:{f:0,s:0}};state.set(p,S)}
      if(S.look!==p.look){S.look=p.look;writeLook(lookData,S.row,p.look);fresh=true}
      stepOf(p,S,dt);
      S.talk+=Math.max(-dt/0.28,Math.min(dt/0.28,(p.talk?1:0)-S.talk));
      // the head comes round to whoever they look at, as far as a neck goes
      const turn=p.gaze===undefined||p.gaze===null?0:Math.max(-1.15,Math.min(1.15,Math.atan2(Math.sin(p.gaze-(p.yaw||0)),Math.cos(p.gaze-(p.yaw||0)))));S.gaze+=(turn-S.gaze)*Math.min(1,dt*5);
      S.clock+=dt;
      // what they do when not walking: their act, else standing with whatever they carry, else standing or talking
      const act=p.act&&!GAITS[p.act]&&!PERSON_ACTS[p.act]?.carry&&doneBy(p.look.body,p.act)?STILL[p.act]:undefined,still=act||STILL[p.carry]||(S.talk>0.5?'talk':'stand'),walking=S.gait,own=act&&p.at!==undefined?p.at:S.clock;
      if(S.still!==still){S.was=S.still||still;S.x=S.still?0:1;S.still=still}else if(S.x<1)S.x=Math.min(1,S.x+dt/0.35);
      if(S.walk>=1&&S.gx<1){frameOf(S.gaitWas,S.step*PACE,fa);frameOf(walking,S.step*PACE,fb);S.a=fa[fa[2]>0.5?1:0];S.b=fb[fb[2]>0.5?1:0];S.k=S.gx}
      else if(S.walk>=1){frameOf(walking,S.step*PACE,fa);S.a=fa[0];S.b=fa[1];S.k=fa[2]}
      else if(S.walk>0){frameOf(still,own,fa);frameOf(walking,S.step*PACE,fb);S.a=fa[fa[2]>0.5?1:0];S.b=fb[fb[2]>0.5?1:0];S.k=S.walk}
      else if(S.x<1){frameOf(S.was,own,fa);frameOf(still,own,fb);S.a=fa[fa[2]>0.5?1:0];S.b=fb[fb[2]>0.5?1:0];S.k=S.x}
      else{frameOf(still,own,fa);S.a=fa[0];S.b=fa[1];S.k=fa[2]}
      const at=levels.of(p),y=S.y;
      // nobody sees who stands behind the camera: only their shadow is drawn, the simple one
      const out=heading&&at.d>3&&((p.x-eye.x)*heading.x+(y+0.9-eye.y)*hy+(p.z-eye.z)*heading.z)/hl<(edge>OUT?Math.max(OUT*at.d,edge*at.d-1.1):OUT*at.d);
      (out?behind:at.d<fineShadow?fine:rest).push(p);
      // what is in their hands: a tool while at work, else what they carry
      if(p.look.items?.length&&at.full<0.5&&!out){const W=wearOf(p.look.body);if(W){put(W,p,S,y,0,2,false);if(W.n)W.C.array[W.n*4-1]=bitsOf(p.look.items);W.show=W.n}}
      if(p.look.hairStyle==='long'&&!p.look.shaved&&!p.look.items?.includes('hood')&&at.full<0.5&&!out){const L=kinds.get(p.look.body).locks;put(L,p,S,y,0,2,false);if(L.n)L.C.array[L.n*4-1]=1;L.show=L.n}
      const thing=(S.walk<0.5&&act&&PERSON_ACTS[p.act].hold&&(p.arm||PERSON_ACTS[p.act].hold))||(!act||S.walk>=0.5||p.act==='run'?p.arm||p.carry:null)||null,H=at.slot>=0?heroes[at.slot]:null;
      if(thing&&at.full<0.5&&!out){const K=kinds.get(p.look.body);put(K.held,p,S,y,0,2,false);if(K.held.n)K.held.C.array[K.held.n*4-1]=HELD_NAMES.indexOf(thing)+1;K.held.show=K.held.n}
      if(H){H.model.visible=at.full>0&&!out;if(!H.joined&&H.model.userData.shared())join(H,p.look.body);
        // past a few meters nobody sees teeth or lashes; teeth stay behind the lips of someone who is not talking
        if(H.joined){const near=at.d<4.5,see=near?S.talk>0?2:1:0;if(H.near!==see){H.near=see;for(const m of H.mouth)m.visible=m.material.name==='lash'?near:see===2}}
        H.show.value.set(-1,at.full>=1?2:at.full);
        if(H.model.visible){
          if(H.head!==1)H.model.getObjectByName('head')?.scale.setScalar(H.head);
          const moving=S.walk>0.5,doing=moving?p.carry:act?p.act:p.carry;
          handOver(H,p.look.body,at.full>=0.5?thing:null);
          H.model.position.set(p.x,y,p.z);H.model.rotation.set(0,S.yaw,0);if(p.lean)H.model.quaternion.premultiply(p.lean);H.model.userData.poseRaw(own,S.walk,S.talk*(p.chat?1:1-S.walk),0,0,doing||null,moving?1:act?S.x:1,S.gaze,S.style,S.slope,S.step)}}
    }
    // the fine copies that cast come first in their batch, the simple ones that only cast come last in theirs
    for(const p of fine)putBoth(p,1);for(const p of rest)putBoth(p,2);for(const p of rest)putBoth(p,3);for(const p of behind)putBoth(p,4);
    let draws=0;
    for(const K of kinds.values())for(const n in K){const B=K[n],far=n==='far',seenN=far?B.show:B.n,castN=far?B.n:n==='held'||n==='locks'||n==='wear'?0:B.cast;
      B.g.instanceCount=island?seenN:B.n;if(B.gs!==B.g)B.gs.instanceCount=castN;B.meshes[0].visible=(island?seenN:B.n)>0;if(B.meshes[1])B.meshes[1].visible=castN>0;for(const m of B.meshes)if(m.visible)draws++;
      if(B.n)for(const a of [B.A,B.B,B.C,B.D]){a.clearUpdateRanges();a.addUpdateRange(0,B.n*a.itemSize);a.needsUpdate=true}}
    if(fresh)looks.needsUpdate=true;
    Object.assign(stats,levels.stats);stats.people=seen.size;stats.draws=draws;return stats;
  }
  // the light copies first, so streets fill at once; then the full ones, one file at a time
  async function load({full=true,pause}={}){
    if(!canLoad())return false;
    try{for(const b of bodies){const s=await fetchBody(b);if(gone)return false;addKind(b,s);await pause?.()}}catch(e){console.warn('The people of Aritor did not load, so the old ones walk on:',e?.message||e);return false}
    if(full)(async()=>{for(const b of bodies){if(gone)return;if(await loadBody('aritor-'+b))fullReady.add(b)}})();
    return true;
  }
  // One full person of each body, unseen, so a scene that compiles and draws everything in it ahead of time (Aritor's W.warm) has their shaders and
  // pictures on the card before anyone comes near. They stay in the scene until it says that is done (`primed`), and are kept, so nothing is
  // thrown away again.
  const primers=[];
  async function prime(pause=()=>new Promise(r=>setTimeout(r)),wait=8000){
    const t0=performance.now();while(!gone&&fullReady.size<bodies.length&&performance.now()-t0<wait)await pause();
    for(const b of fullReady){if(gone)return;const m=heroOf(aritorLook(1,{body:b}));m.model.visible=false;group.add(m.model);primers.push(m.model);await pause()}
  }
  function primed(){for(const m of primers)if(m.parent){m.removeFromParent();hold(m)}}
  function dispose(){gone=true;for(const H of heroes)if(H)H.model.userData.gone=true;levels.clear();for(const m of primers)drop(m);for(const m of kept.values())m.dispose();kept.clear();for(const o of own)o.dispose();for(const g of joins.values())g?.dispose();for(const s of sources)giveBack(s);for(const b of fullReady)releaseBody('aritor-'+b);for(const H of heroes)if(H)H.things={};group.removeFromParent();shadowGroup.removeFromParent()}
  // for checks: how somebody is drawn now, and the picture of bones it is read from
  const probe=p=>({S:state.get(p),moves:movesOf[p.look.body]?.image,mid:kinds.get(p.look.body)?.mid?.g,things:thingsOf[p.look.body]});
  return {group,shadowGroup,casters,probe,shoes:b=>shoesOf[b],load,prime,primed,update,dispose,stats,levels,heroes,get ready(){return kinds.size===bodies.length},fullReady};
}
