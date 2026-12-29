// The lifelike head: Google's GNM head model (Apache 2.0) cut down to what a player can change, with painted skin, live eyes, hair in locks
// and a jacket collar. docs/lifelike-head.md says how the files in models/lifelike/ are made and what is in them.
//
//   loadLifelikeHead()            fetches and unpacks the files once (about 1.5 MB); resolves to the shared parts
//   lifelikeHeadModel(face)       a head wearing a face from src/player-face.js. The group's userData has
//                                   setFace(face)    reshapes and recolors it (a few milliseconds)
//                                   pose(t,{look})   breathing, blinking and wandering eyes; look [x,y] is where it looks, -1..1
//                                   setCloth(hex)    the jacket's color
// The shape is worked out on the CPU when the face changes, so a finished head is one plain mesh per part and costs nothing extra to draw.
// Units are meters, +z is ahead, y=0 is Google's origin: the chin is near 0.19 and the crown near 0.41.
import * as THREE from 'three';
import {mulberry32} from '../lib/rng.js';
import {HASH21,VNOISE2} from '../lib/glsl.js';
import {adaptPose} from '../lib/anim.js';
import {smoothstep as smooth} from '../lib/math.js';
import {defaultFace,FACE_SLIDERS,HAIR_STYLES,BEARDS,SKIN_TONES,HAIR_COLORS,EYE_COLORS} from '../player-face.js';

const DIR='models/lifelike/';
let parts=null,loading=null;
/** True where the files can be fetched: a page served over http(s), not one opened from disk or a Node check. */
export const canLoadLifelike=()=>typeof document!=='undefined'&&typeof location!=='undefined'&&/^https?:$/.test(location.protocol)&&typeof DecompressionStream!=='undefined';
export const lifelikeReady=()=>!!parts;
/** The unpacked files once loaded, else null: figure-hair.js dresses the full-length person from the same hair. */
export const lifelikeParts=()=>parts;

// ---- the packed file (tools/lifelike/pack.py) ----
function unpack(buffer){
  const size=new DataView(buffer).getUint32(0,true),bytes=new Uint8Array(buffer,4+size),head=JSON.parse(new TextDecoder().decode(new Uint8Array(buffer,4,size))),A={};
  for(const [name,n,c,step,off] of head.arrays){
    const m=n*c,out=step?new Float32Array(m):new Int32Array(m);
    for(let j=0,k=off;j<c;j++)for(let i=0,sum=0;i<n;i++,k++){
      const z=bytes[k]|bytes[k+m]<<8;sum+=z>>1^-(z&1);out[i*c+j]=step?sum*step:sum;
    }
    A[name]=out;
  }
  return {...head,A};
}
const file=async name=>{const r=await fetch(DIR+name);if(!r.ok)throw new Error(name+' '+r.status);return r};
const packed=name=>file(name).then(r=>new Response(r.body.pipeThrough(new DecompressionStream('gzip'))).arrayBuffer()).then(unpack);
async function fetchParts(){
  const texture=async(name,srgb)=>{
    const image=await createImageBitmap(await (await file(name)).blob(),{imageOrientation:'flipY',colorSpaceConversion:'none'});
    const t=new THREE.Texture(image);t.flipY=false;t.anisotropy=8;t.generateMipmaps=true;t.minFilter=THREE.LinearMipmapLinearFilter;
    if(srgb)t.colorSpace=THREE.SRGBColorSpace;t.needsUpdate=true;return t;
  };
  const [head,skin,relief,stubble,masks]=await Promise.all([
    packed('head.bin'),
    texture('skin.webp',true),texture('relief.webp'),texture('stubble.webp'),texture('masks.webp')]);
  return prepare(head,{skin,relief,stubble,masks});
}
export function loadLifelikeHead(){
  if(!loading){
    loading=(canLoadLifelike()?fetchParts():Promise.reject(new Error('needs a page served over http'))).then(p=>parts=p);
    loading.catch(()=>{loading=null});   // a failed download can be tried again
  }
  return loading;
}

// ---- shapes ----
// Something worn on the head, ready for a mesh.
function wearable(H,name){
  const A=H.A,pos=A[name+':pos'],n=pos.length/3,list=(key,per,size)=>A[name+key]&&new THREE.BufferAttribute(Float32Array.from(A[name+key],v=>v/per),size);
  return {...H.worn?.[name],n,pos,at:A[name+':at'],w:A[name+':w'],index:new THREE.BufferAttribute(Uint16Array.from(A[name+':tri']),1),uv:list(':uv',1,2),nor:list(':nor',127,3),col:list(':col',255,2)};
}
// A hairstyle or beard is a file of its own, fetched when a face first wears it.
const hairFiles={};
export function loadLifelikeHair(name){
  if(!hairFiles[name]){
    hairFiles[name]=packed('hair-'+name+'.bin').then(H=>{parts.worn[name]=wearable(H,name)});
    hairFiles[name].catch(()=>{delete hairFiles[name]});
  }
  return hairFiles[name];
}
function prepare(H,textures){
  const {A,half,left,middle}=H,points=half+left,index=q=>{const t=new Uint16Array(q.length/4*6);for(let i=0,k=0;i<q.length;i+=4)t.set([q[i],q[i+1],q[i+2],q[i],q[i+2],q[i+3]],k),k+=6;return t};
  const worn={lash:wearable(H,'lash'),jacket:wearable(H,'jacket')};
  const base=new Float32Array(points*3);spread(A.base,base,1,half,left,middle);
  const eyeAt=A.eyePoint,eyeDir=new Float32Array(eyeAt.length*3);
  for(let i=0;i<eyeAt.length;i++){const p=eyeAt[i]*3,c=H.eyes[base[p]>0?0:1];for(let k=0;k<3;k++)eyeDir[i*3+k]=base[p+k]-c[k]}
  return {...H,textures,points,base,worn,skinIndex:new THREE.BufferAttribute(index(A.skinQuad),1),eyeIndex:new THREE.BufferAttribute(index(A.eyeQuad),1),
    skinUv:new THREE.BufferAttribute(Float32Array.from(A.skinUv),2),eyeDir:new THREE.BufferAttribute(eyeDir,3)};
}
// Only the left half and the middle line of a shape are stored; the right is their mirror image. Adds k times the shape to out.
function spread(from,out,k,half,left,middle){
  for(let i=0;i<half*3;i++)out[i]+=from[i]*k;
  for(let i=0;i<left;i++){const a=i*3,b=(left+middle+i)*3;out[b]-=from[a]*k;out[b+1]+=from[a+1]*k;out[b+2]+=from[a+2]*k}
}
// The young end of the age slider is a grown-up already: a trace of every fold is always there.
const years=face=>.2+.8*face.age;
/** Every point of the head for a face, in meters. */
function shaped(face){
  const {base,A,half,left,middle}=parts,out=Float32Array.from(base),add=(name,k)=>{if(k)spread(A['shape:'+name],out,k,half,left,middle)};
  add('start'+face.start,1);
  for(const s of FACE_SLIDERS)if(s.shape)add(s.shape,s.key==='age'?years(face):face[s.key]*2-1);
  add('smile',.35);
  if(face.ears)pointed(out);
  return out;
}
// Pointed ears: the upper rim of each ear is drawn up, out and back to a tip. Which points, and how far each goes, is read once off the base head.
let tips=null;
function pointed(out){
  if(!tips){const {base}=parts;tips=[];for(let i=0;i<base.length;i+=3){const x=base[i],y=base[i+1],z=base[i+2],ax=Math.abs(x);
    if(ax<.074||y<.262||y>.31||z<-.022||z>.045)continue;
    const w=smooth(.074,.084,ax)*smooth(.262,.295,y)*Math.exp(-(((z-.006)/.013)**2));if(w>.01)tips.push([i,w,Math.sign(x)])}}
  for(const [i,w,side] of tips){out[i]+=side*w*w*.006;out[i+1]+=w*w*.024;out[i+2]-=w*w*.009}
}
const scratch=new THREE.Vector3();
function skinNormals(p){
  const q=parts.A.skinPointQuad,n=new Float32Array(p.length);
  for(let i=0;i<q.length;i+=4){
    const a=q[i]*3,b=q[i+1]*3,c=q[i+2]*3,d=q[i+3]*3,ux=p[c]-p[a],uy=p[c+1]-p[a+1],uz=p[c+2]-p[a+2],vx=p[d]-p[b],vy=p[d+1]-p[b+1],vz=p[d+2]-p[b+2];
    const x=uy*vz-uz*vy,y=uz*vx-ux*vz,z=ux*vy-uy*vx;
    for(const k of [a,b,c,d]){n[k]+=x;n[k+1]+=y;n[k+2]+=z}
  }
  for(let i=0;i<n.length;i+=3)scratch.fromArray(n,i).normalize().toArray(n,i);
  return n;
}
const pick=(from,at,out)=>{for(let i=0;i<at.length;i++){const a=i*3,b=at[i]*3;out[a]=from[b];out[a+1]=from[b+1];out[a+2]=from[b+2]}};
// Hair, lashes and clothes move with the three points of the head they sit nearest to.
function follow(W,p,out){
  const {base}=parts,{pos,at,w,n}=W;
  for(let i=0;i<n;i++){
    const a=at[i*3]*3,b=at[i*3+1]*3,c=at[i*3+2]*3,wa=w[i*2]/255,wb=w[i*2+1]/255,wc=1-wa-wb;
    for(let k=0;k<3;k++)out[i*3+k]=pos[i*3+k]+(p[a+k]-base[a+k])*wa+(p[b+k]-base[b+k])*wb+(p[c+k]-base[c+k])*wc;
  }
}

// The shade hair and beards put on the face, neck and jacket. They cast nothing into the shadow map: locks are thin cut-outs, and their
// shadows came out as dark stripes down the cheek and neck. Instead the hair is counted into a coarse box of space, and each point of skin or
// cloth looks a few steps through it toward the key light (and a little way straight out, for contact shade). Smooth by construction; a few
// milliseconds when the face changes, nothing per frame and no extra draw.
const CELL=.009,BOX=[50,64,50],LOW=[-.225,-.05,-.225],KEY=[-.47,.50,.72];   // KEY: toward the studio's key light (face-studio.js)
const STEPS=[[.007,1],[.016,.9],[.028,.7],[.043,.5]];
let density=null;
function hairBox(locks){
  density??=new Float32Array(BOX[0]*BOX[1]*BOX[2]);density.fill(0);
  for(const p of locks)for(let i=0;i<p.length;i+=3){
    const x=(p[i]-LOW[0])/CELL-.5,y=(p[i+1]-LOW[1])/CELL-.5,z=(p[i+2]-LOW[2])/CELL-.5,a=Math.floor(x),b=Math.floor(y),c=Math.floor(z);
    if(a<0||b<0||c<0||a>BOX[0]-2||b>BOX[1]-2||c>BOX[2]-2)continue;
    for(let k=0;k<8;k++){const dx=k&1,dy=k>>1&1,dz=k>>2;density[a+dx+BOX[0]*(b+dy+BOX[1]*(c+dz))]+=(dx?x-a:1-x+a)*(dy?y-b:1-y+b)*(dz?z-c:1-z+c)}
  }
}
// how full of hair a place is, 0..1
function hairAt(px,py,pz){
  const x=(px-LOW[0])/CELL-.5,y=(py-LOW[1])/CELL-.5,z=(pz-LOW[2])/CELL-.5,a=Math.floor(x),b=Math.floor(y),c=Math.floor(z);
  if(a<0||b<0||c<0||a>BOX[0]-2||b>BOX[1]-2||c>BOX[2]-2)return 0;
  let v=0;for(let k=0;k<8;k++){const dx=k&1,dy=k>>1&1,dz=k>>2;v+=density[a+dx+BOX[0]*(b+dy+BOX[1]*(c+dz))]*(dx?x-a:1-x+a)*(dy?y-b:1-y+b)*(dz?z-c:1-z+c)}
  return Math.min(1,v/1.3);
}
function hairShade(pos,nor,worn,out){
  if(!worn)return void out.fill(0);
  for(let i=0,j=0;i<pos.length;i+=3,j++){
    const x=pos[i],y=pos[i+1],z=pos[i+2],nx=nor[i],ny=nor[i+1],nz=nor[i+2];let open=1;
    for(const [t,w] of STEPS)open*=1-.7*w*hairAt(x+KEY[0]*t+nx*.003,y+KEY[1]*t+ny*.003,z+KEY[2]*t+nz*.003);
    open*=1-.5*hairAt(x+nx*.012,y+ny*.012,z+nz*.012);
    out[j]=1-open;
  }
}

// Which way each point's hair runs: a lock is a strip of point pairs, root to tip.
function along({pos,n,uv}){
  const out=new Float32Array(n*3),u=uv.array;
  for(let i=0;i<n;i++){
    const a=i>1&&u[i*2-4]<u[i*2]?i-2:i,b=i+2<n&&u[i*2+4]>u[i*2]?i+2:i;
    scratch.set(pos[b*3]-pos[a*3],pos[b*3+1]-pos[a*3+1],pos[b*3+2]-pos[a*3+2]).normalize().toArray(out,i*3);
  }
  return new THREE.BufferAttribute(out,3);
}

// ---- materials ----
// Light bleeds through skin: the edge of a shadow on it is soft and red. Direct light wraps a little past the edge, red the furthest.
const BLEED=THREE.ShaderChunk.lights_physical_pars_fragment.replace('vec3 irradiance = dotNL * directLight.color;',`vec3 irradiance = dotNL * directLight.color;
	vec3 bleed = vec3( 0.30, 0.115, 0.07 );
	irradiance = max( ( vec3( dot( geometryNormal, directLight.direction ) ) + bleed ) / ( 1.0 + bleed ), 0.0 ) * directLight.color;`);
// At a silhouette the smoothed edge samples can land just off a triangle and come out as white sparks: hold every sample to a sane brightness.
const calm=src=>src.replace('#include <opaque_fragment>','outgoingLight=clamp(outgoingLight,0.,1.6);if(!(outgoingLight.r+outgoingLight.g+outgoingLight.b>=0.))outgoingLight=vec3(0.);\n#include <opaque_fragment>');
function skinMaterial(){
  const {skin,relief,stubble,masks}=parts.textures,m=new THREE.MeshPhysicalMaterial({map:skin,roughness:.5,specularIntensity:.62,sheen:.25,sheenRoughness:.45});
  const u=m.userData.u={relief:{value:relief},short:{value:stubble},masks:{value:masks},freckles:{value:0},age:{value:0},brow:{value:.5},browColor:{value:new THREE.Color()},hairColor:{value:new THREE.Color()},stubble:{value:0},
    scalp:{value:new THREE.Vector2(0,.3)},lipColor:{value:new THREE.Color()},redness:{value:1}};
  m.onBeforeCompile=sh=>{
    for(const k in u)sh.uniforms['f_'+k]=u[k];
    sh.vertexShader=sh.vertexShader.replace('#include <common>','#include <common>\nattribute float shade;varying float vShade;').replace('#include <begin_vertex>','#include <begin_vertex>\n  vShade=shade;');
    sh.fragmentShader=sh.fragmentShader.replace('#include <common>',`#include <common>
varying float vShade;
uniform sampler2D f_relief,f_short,f_masks;uniform float f_freckles,f_age,f_brow,f_stubble,f_redness;uniform vec3 f_browColor,f_hairColor,f_lipColor;uniform vec2 f_scalp;
float mask(vec2 at,vec2 uv){return texture2D(f_masks,vec2((at.x+clamp(uv.x,.002,.998))/3.,(1.-at.y+clamp(uv.y,.002,.998))/2.)).r;}
float height(vec2 uv){return (texture2D(f_relief,uv).r-.5)*(1.+.5*f_age)-mask(vec2(1.,1.),uv)*f_age*f_age*3.2;}
float hairs=0.,lips=0.;`)
    .replace('#include <map_fragment>',`
  vec3 worn=texture2D(map,vMapUv).rgb/.8;                       // around 1: the tone is the material's own color
  worn=mix(vec3(dot(worn,vec3(.33))),worn,f_redness);
  float dots=texture2D(f_short,vMapUv).r,folds=mask(vec2(1.,1.),vMapUv);lips=mask(vec2(2.,1.),vMapUv);
  vec3 c=diffuseColor.rgb*worn;
  c*=mix(vec3(1.),vec3(.60,.42,.32),clamp(mask(vec2(0.,0.),vMapUv)*f_freckles*1.15,0.,.9));
  c*=1.-folds*f_age*f_age*.34;c=mix(c,vec3(dot(c,vec3(.3,.6,.1))),f_age*f_age*.16);
  c=mix(c,f_lipColor*worn,lips*.80);
  float beard=mask(vec2(2.,0.),vMapUv)*f_stubble,crown=mask(vec2(0.,1.),vMapUv),scalp=f_scalp.x*smoothstep(.02,.10,crown)*smoothstep(f_scalp.y,f_scalp.y+.30,crown+(dots-.35)*.24);
  hairs=max(beard*(.40+.52*dots),scalp*(.62+.38*dots));
  c=mix(c,f_hairColor*.55,hairs);
  float b=mask(vec2(1.,0.),vMapUv),brow=smoothstep(.62-.60*f_brow,1.16-.52*f_brow,b)*min(1.,.62+.6*f_brow);
  c=mix(c,f_browColor*.85,brow*.86);hairs=max(hairs,brow);
  diffuseColor.rgb=c*(1.-vShade*vec3(.48,.56,.60));`)   // under hair: soft, and a little warm
    .replace('#include <roughnessmap_fragment>',`float roughnessFactor=roughness+.10*(texture2D(f_relief,vMapUv).r-.5)-.13*lips+.22*hairs+.05*f_age;`)
    .replace('#include <normal_fragment_maps>',`{
  vec3 smoothN=normal;float facing=dot(smoothN,normalize(vViewPosition));vec2 tx=vec2(1./2048.,0.);float h=height(vMapUv),hx=height(vMapUv+tx.xy),hy=height(vMapUv+tx.yx);
  mat3 tbn=getTangentFrame(-vViewPosition,normal,vMapUv);
  normal=normalize(tbn*vec3(-(hx-h)*.95,-(hy-h)*.95,1.));
  if(!(dot(normal,normal)>.5)||facing<.10)normal=smoothN;   // at the very edge the frame is guesswork
}`)
    .replace('#include <lights_physical_pars_fragment>',BLEED)
    .replace('#include <lights_fragment_end>',`#include <lights_fragment_end>
  { float edge=smoothstep(.0,.16,dot(normalize(vNormal),normalize(vViewPosition)));reflectedLight.directSpecular*=edge;reflectedLight.indirectSpecular*=edge;sheenSpecularDirect*=edge;sheenSpecularIndirect*=edge; }`);
    // the tangent frame three keeps for normal maps
    sh.fragmentShader=calm(sh.fragmentShader).replace('#include <normalmap_pars_fragment>',`mat3 getTangentFrame(vec3 eye_pos,vec3 surf_norm,vec2 uv){
  vec3 q0=dFdx(eye_pos.xyz),q1=dFdy(eye_pos.xyz);vec2 st0=dFdx(uv.st),st1=dFdy(uv.st);vec3 N=surf_norm,q1perp=cross(q1,N),q0perp=cross(N,q0);
  vec3 T=q1perp*st0.x+q0perp*st1.x,B=q1perp*st0.y+q0perp*st1.y;float det=max(dot(T,T),dot(B,B)),scale=det==0.?0.:inversesqrt(det);return mat3(T*scale,B*scale,N);}`);
  };
  m.customProgramCacheKey=()=>'lifelike-skin';
  return m;
}
function eyeMaterial(){
  const m=new THREE.MeshPhysicalMaterial({color:0xffffff,roughness:.32,clearcoat:1,clearcoatRoughness:.13,specularIntensity:.4});
  const u=m.userData.u={iris:{value:new THREE.Color()},gaze:{value:new THREE.Vector2()},age:{value:0}};
  m.onBeforeCompile=sh=>{
    for(const k in u)sh.uniforms['f_'+k]=u[k];
    sh.vertexShader=sh.vertexShader.replace('#include <common>','#include <common>\nattribute vec3 eyeDir;varying vec3 vEye;varying vec3 vToEye;').replace('#include <begin_vertex>',`#include <begin_vertex>
  vEye=eyeDir;vToEye=(inverse(modelViewMatrix)*vec4(0.,0.,0.,1.)).xyz-position;`);
    sh.fragmentShader=sh.fragmentShader.replace('#include <common>',`#include <common>
uniform vec3 f_iris;uniform vec2 f_gaze;uniform float f_age;varying vec3 vEye,vToEye;
${HASH21}${VNOISE2}`)
    .replace('#include <map_fragment>',`
  vec3 d=normalize(vEye),g=normalize(vec3(f_gaze.x,f_gaze.y,1.)),gx=normalize(cross(vec3(0.,1.,0.),g)),gy=cross(g,gx),v=normalize(vToEye);
  vec2 p=vec2(dot(d,gx),dot(d,gy))*step(0.,dot(d,g))+step(dot(d,g),0.)*9.;
  float r=length(p);
  vec2 deep=p-vec2(dot(v,gx),dot(v,gy))*.10*(1.-smoothstep(.36,.50,r));   // the iris sits behind the clear front of the eye
  float q=length(deep)/.475,a=atan(deep.y,deep.x);
  float vein=pow(1.-abs(vnoise2(vec2(vEye.y*1900.+3.*vnoise2(vEye.xy*600.),vEye.x*260.))*2.-1.),7.)*smoothstep(.55,.95,abs(d.x));
  vec3 white=mix(vec3(.66,.62,.58),vec3(.62,.36,.31),clamp(vein*.5+.35*smoothstep(.7,1.05,abs(d.x)),0.,.7));white=mix(white,vec3(.62,.54,.42),f_age*.35);
  float fib=vnoise2(vec2(a*14.,q*3.))*.6+vnoise2(vec2(a*37.,q*2.+7.))*.4;
  vec3 ir=f_iris*(.45+1.05*fib)*(.55+.75*smoothstep(.25,.8,q));ir+=f_iris.grb*vec3(.55,.35,.08)*exp(-pow((q-.48-.06*fib)/.12,2.));
  ir*=1.-.82*smoothstep(.80,1.02,q);ir=mix(ir,vec3(.004),smoothstep(.41,.36,q+.02*fib));
  vec3 c=mix(white,ir,smoothstep(1.06,.94,q));
  c*=1.-.62*smoothstep(-.02,.42,d.y);c*=1.-.25*smoothstep(-.25,-.5,d.y);c*=1.-.35*smoothstep(.55,1.,abs(d.x));
  diffuseColor.rgb=c;`)
    .replace('#include <opaque_fragment>',`
  { // the window and the lamp every portrait has in its eyes, bent by the clear bulge over the iris
    vec3 n=normalize(normal),R=reflect(-normalize(vViewPosition),n);
    vec2 a=(R.xy-vec2(-.42,.46))/vec2(.17,.13),b=(R.xy-vec2(.50,.22))/vec2(.09,.12);
    outgoingLight+=vec3(1.,.96,.90)*.95*smoothstep(1.,.72,max(abs(a.x),abs(a.y)))*step(0.,R.z)+vec3(.75,.86,1.)*.16*smoothstep(1.,.5,length(b))*step(0.,R.z);
  }
  #include <opaque_fragment>`);
  };
  m.customProgramCacheKey=()=>'lifelike-eye';
  return m;
}
// Single hairs drawn on a canvas once: rgb is their light and dark, alpha where there is hair. Four locks stacked, root at the left.
let strands=null,lashes=null;
const canvasTexture=(w,h,draw)=>{const c=document.createElement('canvas');c.width=w;c.height=h;draw(c.getContext('2d'),w,h);const t=new THREE.CanvasTexture(c);t.anisotropy=8;t.wrapS=THREE.RepeatWrapping;return t};
function lashTexture(){
  return lashes??=canvasTexture(512,256,(g,w,h)=>{
    const r=mulberry32(5);g.strokeStyle='#000';g.lineCap='round';
    for(const [y0,count,wide] of [[h,84,2.6],[h/2,46,1.6]])for(let i=0;i<count;i++){
      const x=(i+r())/count*w,len=h*(.33+.16*r()),lean=(r()-.5)*14;
      for(let k=0;k<6;k++){g.lineWidth=wide*(1-k/6.5);g.beginPath();g.moveTo(x+lean*(k/6)**1.5,y0-len*k/6);g.lineTo(x+lean*((k+1)/6)**1.5,y0-len*(k+1)/6);g.stroke()}
    }
  });
}
export function strandTexture(){
  return strands??=canvasTexture(1024,512,(g,w,h)=>{
    const r=mulberry32(9),lane=h/4;g.lineCap='round';
    for(let k=0;k<4;k++){
      const clumps=Array.from({length:7},()=>[(r()-.5)*.84,.62+.36*r(),(r()-.5)*16]);
      for(let i=0;i<78+k*6;i++){
        const [at,reach,bend]=clumps[i%7],off=Math.max(-.47,Math.min(.47,at+(r()-.5)*.24)),end=Math.min(.985,reach*(.78+.24*r())),light=84+r()*171|0,wave=r()*6;
        let x=0,y=k*lane+lane/2+off*lane;const wide=1+r()*1.35;
        for(let j=1;j<=16;j++){
          const u=j/16*end,x2=u*w,y2=k*lane+lane/2+(off+(at-off)*u*u*.75)*lane+bend*u*u+Math.sin(u*5+wave)*2.4*u;
          g.lineWidth=wide*(1-.55*u/end);g.strokeStyle=`rgb(${light},${light},${light})`;g.beginPath();g.moveTo(x,y);g.lineTo(x2,y2);g.stroke();x=x2;y=y2;
        }
      }
    }
  });
}
// Hair shines along its length: a white streak near the root side and a wider one in the hair's own color, both sliding with the light
// (Kajiya and Kay's model, shifted per lock).
const SHINE=THREE.ShaderChunk.lights_physical_pars_fragment.replace('vec3 irradiance = dotNL * directLight.color;',`vec3 irradiance = ( dotNL * .75 + .25 * saturate( dot( geometryNormal, directLight.direction ) * .5 + .5 ) ) * directLight.color;
	{ vec3 hh = normalize( directLight.direction + geometryViewDir ), t1 = normalize( hairT + geometryNormal * ( hairShift - .10 ) ), t2 = normalize( hairT + geometryNormal * ( hairShift + .16 ) );
	float a = dot( t1, hh ), b = dot( t2, hh ), lit = smoothstep( -.15, .45, dot( geometryNormal, directLight.direction ) );
	reflectedLight.directSpecular += directLight.color * lit * hairAo * ( vec3( .075 ) * pow( max( 0., 1. - a * a ), 60. ) + ( material.diffuseColor * .9 + .012 ) * pow( max( 0., 1. - b * b ), 14. ) ); }`)
  .replace('reflectedLight.directSpecular += irradiance * BRDF_GGX','reflectedLight.directSpecular += 0. * irradiance * BRDF_GGX');
function hairMaterial(){
  const m=new THREE.MeshStandardMaterial({map:strandTexture(),alphaTest:.38,alphaToCoverage:true,side:THREE.DoubleSide,roughness:.62,envMapIntensity:.8});
  m.onBeforeCompile=sh=>{
    sh.vertexShader=sh.vertexShader.replace('#include <common>','#include <common>\nattribute vec2 lock;attribute vec3 along;varying vec2 vLock;varying vec3 vAlong;').replace('#include <begin_vertex>','#include <begin_vertex>\n  vLock=lock;vAlong=normalMatrix*along;');
    sh.fragmentShader=calm(sh.fragmentShader).replace('#include <common>','#include <common>\nvarying vec2 vLock;varying vec3 vAlong;vec3 hairT;float hairShift,hairAo;')
    .replace('#include <map_fragment>',`
  vec4 hair=texture2D(map,vMapUv);
  { vec2 tx=vMapUv*vec2(textureSize(map,0)),ax=dFdx(tx),ay=dFdy(tx);hair.a*=1.+.28*max(0.,.5*log2(max(dot(ax,ax),dot(ay,ay))));}   // smaller copies average the strands away
  hairAo=vLock.x*vLock.x;hairShift=(vLock.y-.5)*.22+(hair.r-.6)*.25;
  diffuseColor.rgb*=(.45+.85*hair.r)*(.82+.36*vLock.y)*mix(.42,1.,hairAo);diffuseColor.a*=hair.a;`)
    .replace('#include <normal_fragment_begin>',`vec3 normal=normalize(vNormal),nonPerturbedNormal=normal;float faceDirection=1.;   // both sides of a lock are lit the same way
  hairT=normalize(vAlong);`)
    .replace('#include <lights_physical_pars_fragment>',SHINE);
  };
  m.customProgramCacheKey=()=>'lifelike-hair';
  return m;
}
// The jacket and shirt: a woven cloth, the jacket in the player's color, the trim darker, the shirt pale.
let weave=null;
function clothMaterial(){
  weave??=canvasTexture(128,128,(g,w,h)=>{
    const r=mulberry32(21);g.fillStyle='#808080';g.fillRect(0,0,w,h);
    for(let y=0;y<h;y+=4)for(let x=0;x<w;x+=4){const up=(x+y)/4%4<2,l=(up?150:96)+r()*40|0;g.fillStyle=`rgb(${l},${l},${l})`;g.fillRect(x,y,4,4)}
  });
  weave.wrapT=THREE.RepeatWrapping;
  const m=new THREE.MeshStandardMaterial({color:0x537077,roughness:.86,map:weave,side:THREE.DoubleSide,envMapIntensity:.9});
  m.onBeforeCompile=sh=>{
    sh.vertexShader=sh.vertexShader.replace('#include <common>','#include <common>\nattribute vec2 lock;attribute float shade;varying vec2 vLock;varying float vShade;').replace('#include <begin_vertex>','#include <begin_vertex>\n  vLock=lock;vShade=shade;');
    sh.fragmentShader=calm(sh.fragmentShader).replace('#include <common>','#include <common>\nvarying vec2 vLock;varying float vShade;')
    .replace('#include <map_fragment>',`
  float thread=texture2D(map,vMapUv*5.).r,shirt=1.-smoothstep(.1,.4,vLock.y),trim=smoothstep(.6,.9,vLock.y);
  diffuseColor.rgb=mix(mix(diffuseColor.rgb,diffuseColor.rgb*.62+vec3(.004),trim),vec3(.40,.37,.32),shirt)*(.72+.56*thread)*vLock.x*(1.-.5*vShade);`);
  };
  m.customProgramCacheKey=()=>'lifelike-cloth';
  return m;
}
const tmp=new THREE.Color();
/** Empty until the files are in, then the head; everything asked of it in the meantime is kept. */
export function lifelikeHeadModel(face=defaultFace()){
  const root=new THREE.Group();root.name='Lifelike head';
  let live=null,cloth=null;
  const fill=()=>{live=build(root,face);if(cloth!==null)live.setCloth(cloth)};
  if(parts)fill();else loadLifelikeHead().then(fill,()=>{});
  root.userData.setFace=f=>{face=f;live?.setFace(f)};
  root.userData.setCloth=hex=>{cloth=hex;live?.setCloth(hex)};
  root.userData.pose=(t,look)=>live?.pose(t,look);
  return adaptPose(root,['look']);
}
function build(root,face){
  const P=parts;
  const geometry=(n,index,uv)=>{const g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.BufferAttribute(new Float32Array(n*3),3));g.setIndex(index);if(uv)g.setAttribute('uv',uv);return g};
  const skin=new THREE.Mesh(geometry(P.A.skinPoint.length,P.skinIndex,P.skinUv),skinMaterial());
  skin.geometry.setAttribute('normal',new THREE.BufferAttribute(new Float32Array(P.A.skinPoint.length*3),3));
  const eyes=new THREE.Mesh(geometry(P.A.eyePoint.length,P.eyeIndex),eyeMaterial());eyes.geometry.setAttribute('eyeDir',P.eyeDir);
  const lash=new THREE.Mesh(geometry(P.worn.lash.n,P.worn.lash.index,P.worn.lash.uv),new THREE.MeshStandardMaterial({color:0x0c0807,map:lashTexture(),transparent:true,depthWrite:false,side:THREE.DoubleSide,roughness:.8}));
  for(const m of [skin,eyes,lash]){m.frustumCulled=false;m.receiveShadow=m===skin;m.castShadow=m===skin;root.add(m)}
  const cloth=new THREE.Mesh(geometry(P.worn.jacket.n,P.worn.jacket.index,P.worn.jacket.uv),clothMaterial());cloth.name='jacket';
  for(const m of [skin,cloth])m.geometry.setAttribute('shade',new THREE.BufferAttribute(new Float32Array(m.geometry.attributes.position.count),1));
  cloth.geometry.setAttribute('normal',P.worn.jacket.nor);cloth.geometry.setAttribute('lock',P.worn.jacket.col);cloth.frustumCulled=false;cloth.castShadow=cloth.receiveShadow=true;root.add(cloth);
  // the lids close on a morph; everything else is already in the mesh
  const blinkOf=(mesh,at)=>{const full=new Float32Array(P.points*3);spread(P.A['shape:blink'],full,1,P.half,P.left,P.middle);const d=new Float32Array(at.length*3);pick(full,at,d);
    mesh.geometry.morphAttributes.position=[new THREE.BufferAttribute(d,3)];mesh.geometry.morphTargetsRelative=true;mesh.updateMorphTargets()};
  blinkOf(skin,P.A.skinPoint);blinkOf(lash,P.worn.lash.at.filter((_,i)=>i%3===0));
  // hair and beard: the style's locks, made the first time it is worn
  const hairMat=hairMaterial(),beardMat=hairMaterial(),made={};
  function wear(slot,name,p,material){
    for(const k in made)if(made[k].userData.slot===slot)made[k].visible=k===name;
    if(!name)return;
    const W=P.worn[name];let mesh=made[name];
    if(!W){loadLifelikeHair(name).then(()=>{if(current)setFace(current)},e=>console.warn('A hairstyle did not load:',e?.message||e));return}
    if(!mesh){
      mesh=made[name]=new THREE.Mesh(geometry(W.n,W.index,W.uv),material);mesh.name=name;mesh.userData.slot=slot;
      mesh.geometry.setAttribute('normal',W.nor);mesh.geometry.setAttribute('lock',W.col);mesh.geometry.setAttribute('along',W.along??=along(W));mesh.frustumCulled=false;mesh.receiveShadow=true;root.add(mesh);   // (casts nothing: hairShade)
    }
    follow(W,p,mesh.geometry.attributes.position.array);mesh.geometry.attributes.position.needsUpdate=true;
  }
  function setFace(f){
    const p=shaped(f),n=skinNormals(p);
    pick(p,P.A.skinPoint,skin.geometry.attributes.position.array);pick(n,P.A.skinPoint,skin.geometry.attributes.normal.array);
    pick(p,P.A.eyePoint,eyes.geometry.attributes.position.array);follow(P.worn.lash,p,lash.geometry.attributes.position.array);
    for(const m of [skin,lash])m.geometry.attributes.position.needsUpdate=true;
    skin.geometry.attributes.normal.needsUpdate=true;eyes.geometry.attributes.position.needsUpdate=true;eyes.geometry.computeVertexNormals();lash.geometry.computeVertexNormals();
    current=f;follow(P.worn.jacket,p,cloth.geometry.attributes.position.array);cloth.geometry.attributes.position.needsUpdate=true;
    const tone=SKIN_TONES[f.skin],hair=HAIR_COLORS[f.hairColor],u=skin.material.userData.u;
    skin.material.color.setHex(tone.color);u.lipColor.value.setHex(tone.lips);u.redness.value=tone.red;
    u.hairColor.value.setHex(hair.color);u.browColor.value.setHex(hair.color).lerp(tmp.setHex(0x120b08),.45);
    u.freckles.value=f.freckles;u.age.value=years(f);u.brow.value=f.brows;u.stubble.value=BEARDS[f.beard].stubble||0;
    const s=HAIR_STYLES[f.hair].scalp||[0,.3];u.scalp.value.set(...s);
    eyes.material.userData.u.iris.value.setHex(EYE_COLORS[f.eyeColor].color);eyes.material.userData.u.age.value=years(f);
    hairMat.color.setHex(hair.color).multiplyScalar(1.6);beardMat.color.copy(hairMat.color).multiplyScalar(.82);
    wear('hair',HAIR_STYLES[f.hair].mesh,p,hairMat);wear('beard',BEARDS[f.beard].mesh,p,beardMat);
    const worn=Object.values(made).filter(m=>m.visible);hairBox(worn.map(m=>m.geometry.attributes.position.array));
    for(const m of [skin,cloth]){const a=m.geometry.attributes;hairShade(a.position.array,a.normal.array,worn.length,a.shade.array);a.shade.needsUpdate=true}
  }
  setFace(face);
  function pose(t,look){
    const beat=(t*.29+.35*Math.sin(t*.17))%1,close=beat<.045?Math.sin(beat/.045*Math.PI):0;
    skin.morphTargetInfluences[0]=lash.morphTargetInfluences[0]=close;
    const k=Math.floor(t*.8),flick=a=>Math.sin(k*a)*.5+Math.sin(k*a*2.7)*.5,g=eyes.material.userData.u.gaze.value;
    g.set((look?.[0]||0)+flick(12.9898)*.05,(look?.[1]||0)+flick(4.1414)*.025);
  }
  return {setFace,pose,setCloth:hex=>cloth.material.color.setHex(hex)};
}
