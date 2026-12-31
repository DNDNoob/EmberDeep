// The one material every building, landmark and prop of Aritor is drawn with (the mesh format of docs/aritor.md), lit by the island's
// light (src/island/light.js). No textures: every material id is a procedural response, detail fading out by pixel footprint.
//
// createMaterials({light,glow,height,levels,quality}) -> {solid,houses,shadow,houseShadow,U,instanced,housesAt,rigged,ahead,dispose}
//   light    createLight() of the island        glow    the plan's faddras light over WORLD (red channel 0..1)
//   height   the plan's height map over WORLD (red = meters)      levels   60x60 R8, the level each chunk is drawn at
//   U        set U.uShutter 0..1 to pull the lantern shades down (painted vertices with mt.y<0 drop by -mt.y)
//   U        set U.uLit (0 day .. 1 night windows) and U.uGlowK (faddras brightness); uTime, uWindV, the sun etc. are light.U's own
//   solid    draws the mesh format; it also works on a THREE.InstancedMesh as is. instanced(1) / instanced(2) -> {mat,shadow} for
//            own instance attributes: 1 = iM (mat4), 2 = iA (x,y,z,scale) and iB (yaw, seed offset, 0, 0)
//   houses   instanced lots over a template mesh (collapses chunks whose level >= define LEVEL, default 2; housesAt(n) -> {mat,shadow})
//
// TEMPLATE MESHES for `houses` (attributes position, normal, color, mt, optional off; instanced iA, iB, iC):
//   iA = x, y (ground), z, yaw        iB = w, d, floors, style        iC = seed, level lookup u, v (0..1 in `levels`), flags
//   position is in the unit box: x,z -0.5..0.5 (times w and d), y 0..1 the walls (times floors*3.3 m), y 1..2 the roof (wallH+(y-1)*roofH,
//   roofH = roofHeight(w,d)). `off` (vec3, meters) is added after that scaling: overhangs, chimneys, parapets of fixed size.
//   The front faces -z; world = iA.xyz + turn(yaw)*local, as THREE's rotation.y. Normals are given in unit space.
//   mt.x = 0: "the lot's wall" (material, color and windows come from style and seed); mt.x = 3: "the lot's roof". For both, `color` is a
//   multiplier (usually 1). Any other id is drawn as given. mt.y parameter, mt.w ambient shade; mt.z is ignored (the lot's seed is used).
//   mt.z > 0.5 marks a part of a shared template (roof, chimney, parapet, awning) shaped per lot from iC.w: see HOUSE_VS.
//   uv and fc are computed here. lotLook(style,seed) gives the same materials and colors to meshes built by hand (near houses):
//   build them with mat(look.wall.id,{color:look.wall.color,seed}) and win({bay:look.bay,floor:3.3,kind:look.kind}).
import {GROUND_GLSL,GLOW_OF} from './country/glsl.js';
import * as THREE from 'three';
import {HEAD} from '../island/gpu.js';
import {LIGHT,NOISE,NOISE_PIC,BODY_DEFS} from '../island/light.js';
import {WORLD,PALETTE} from './config.js';
import {signCanvas} from './signs.js';
import {FUR_GLSL} from '../lib/glsl.js';
import {COAT_GLSL,PELT_GLSL} from '../assets/aritor-beasts.js';
import {paintGlass,paintMurals,paneRect,PANES,PANE_MEAN,paneTint} from './sacred.js';

export const FLOOR=3.3;
export const ROOM_LISTS={uBld:3,uBldR:3,uCell:16,uCellI:16,uOpen:14,uOpenB:14,uFoot:20,uFeet:8};
export const roofHeight=(w,d)=>Math.min(4.5,Math.max(1.2,0.3*Math.min(w,d)));
// per lot style: wall material and colors, roof material and colors, window kinds (seed picks), bay width
const STYLES=[
  {wall:[0,PALETTE.plaster],roof:[3,PALETTE.roof],kinds:[1,1,1,0],bay:2.6},        // common plaster
  {wall:[1,PALETTE.stone.map(c=>c.map(v=>v*1.18))],roof:[3,PALETTE.roof],kinds:[2,0,2,1],bay:2.8},   // stone
  {wall:[2,PALETTE.marble],roof:[11,PALETTE.lead],kinds:[3,3,2,3],bay:3.2},        // noble marble
  {wall:[4,PALETTE.slum],roof:[3,PALETTE.roof.map(c=>c.map((v,i)=>v*0.55+[0.05,0.04,0.03][i]))],kinds:[0,0,1,0],bay:2.2},   // slum timber
  {wall:[1,PALETTE.stone],roof:[3,PALETTE.roof],kinds:[4,4,0,4],bay:3.0},          // warehouse
  {wall:[0,[[0.72,0.60,0.42],[0.70,0.48,0.30],[0.74,0.68,0.55]]],roof:[3,PALETTE.roof],kinds:[2,2,1,2],bay:3.0},   // villa
  {wall:[1,PALETTE.marble.map(c=>c.map((v,i)=>v*[0.82,0.78,0.72][i]))],roof:[11,PALETTE.lead],kinds:[3,2,3,3],bay:2.8},   // ministry tower
  {wall:[0,PALETTE.plaster],roof:[3,PALETTE.roof],kinds:[5,5,5,5],bay:3.2},        // workshop
];
// each quarter's own colors, in the order of plan.js KIND_NAMES: washes, roof tiles, painted shutters and doors, cloth (awnings and banners)
// (paint and cloth have stood in the sun: some of their color is gone)
const faded=(L,q)=>L.map(c=>{const g=(c[0]*0.35+c[1]*0.5+c[2]*0.15)*1.1+0.012;return c.map((v,i)=>v+(g*[1.06,1,0.9][i]-v)*q)});
const DL=(walls,roofs,paint,cloth)=>({walls:faded(walls,0.12),roofs:faded(roofs,0.12),paint:faded(paint,0.46),cloth:faded(cloth,0.24)});
export const DISTRICT_LOOK=[
  DL([[.55,.395,.215],[.61,.475,.295],[.54,.35,.25],[.66,.6,.47],[.6,.435,.305]],[[.42,.11,.04],[.50,.16,.05]],[[.045,.15,.085],[.14,.07,.03]],[[.33,.10,.055],[.50,.36,.13]]),        // old: ochre, red tile, green
  DL([[.55,.43,.28],[.47,.365,.25],[.63,.54,.39],[.58,.42,.3],[.66,.61,.5]],[[.22,.11,.055],[.31,.16,.08]],[[.30,.18,.05],[.11,.06,.035]],[[.45,.16,.04],[.52,.45,.30]]),       // gate: sand, brown
  DL([[.69,.68,.63],[.64,.6,.5],[.5,.54,.53],[.6,.46,.33],[.7,.66,.56]],[[.10,.15,.27],[.17,.20,.29]],[[.025,.10,.28],[.55,.57,.55]],[[.04,.14,.36],[.66,.66,.60]]),        // harbor: whitewash and blue
  DL([[.24,.16,.1],[.34,.225,.135],[.43,.32,.21],[.48,.41,.3],[.3,.25,.19]],[[.085,.065,.055],[.16,.09,.06]],[[.26,.055,.025],[.07,.05,.035]],[[.46,.37,.22],[.30,.08,.04]]),    // shipyard: tar and sailcloth
  DL([[.74,.69,.59],[.72,.50,.38],[.69,.67,.62],[.70,.54,.30],[.48,.56,.47]],[[.09,.25,.20],[.14,.20,.30]],[[.13,.025,.11],[.03,.11,.08]],[[.20,.03,.24],[.62,.46,.10]]),        // noble: cream, rose, honey and green marble under verdigris, plum
  DL([[.6,.54,.39],[.66,.58,.41],[.5,.51,.42],[.68,.62,.49],[.57,.43,.3]],[[.08,.12,.32],[.13,.18,.34]],[[.035,.13,.07],[.42,.31,.10]],[[.04,.22,.09],[.07,.12,.45]]),        // college: the scholars' green, blue, yellow
  DL([[.51,.3,.2],[.58,.39,.26],[.46,.29,.21],[.62,.49,.34],[.55,.42,.3]],[[.20,.04,.02],[.30,.065,.035]],[[.27,.025,.015],[.045,.035,.035]],[[.48,.025,.02],[.05,.04,.04]]),  // arena: terracotta and blood red
  DL([[.61,.42,.32],[.64,.5,.31],[.52,.53,.44],[.66,.58,.45],[.57,.36,.25]],[[.52,.19,.045],[.42,.13,.045]],[[.035,.16,.17],[.21,.05,.075]],[[.48,.05,.17],[.04,.25,.26]]),       // market: rose, saffron, turquoise
  DL([[.24,.21,.17],[.36,.25,.14],[.17,.22,.205],[.40,.34,.25],[.30,.155,.10]],[[.13,.095,.07],[.21,.14,.085]],[[.10,.13,.13],[.16,.10,.06]],[[.22,.17,.11],[.13,.15,.11]]),        // slum: faded boards and rags
  DL([[.2,.175,.16],[.31,.24,.19],[.16,.15,.15],[.26,.2,.15],[.35,.29,.23]],[[.05,.048,.055],[.11,.07,.055]],[[.03,.03,.035],[.20,.07,.02]],[[.12,.10,.09],[.45,.15,.02]]),     // smith: soot and iron
  DL([[.69,.52,.36],[.71,.63,.47],[.63,.45,.35],[.66,.57,.44],[.72,.67,.56]],[[.60,.23,.055],[.50,.17,.045]],[[.04,.21,.17],[.50,.45,.32]],[[.70,.25,.30],[.20,.36,.12]]),       // villa: apricot
  DL([[.67,.59,.42],[.7,.66,.54],[.61,.54,.37],[.64,.48,.32],[.66,.55,.46]],[[.37,.22,.06],[.46,.29,.09]],[[.035,.17,.20],[.16,.20,.05]],[[.62,.42,.06],[.05,.25,.28]]),        // south: lemon and gold
  DL([[.6,.49,.34],[.5,.37,.265],[.6,.56,.47],[.57,.4,.29],[.64,.54,.37]],[[.42,.13,.055],[.30,.12,.075]],[[.055,.135,.115],[.20,.055,.035]],[[.45,.035,.035],[.05,.10,.34]]),  // common
];
const KINDS=['old','gate','harbor','shipyard','noble','college','arena','market','slum','smith','villa','south','common'];
// how strongly a style takes its quarter's wash (the ministries keep their own)
const WASH=[1,0.4,0.55,0.6,0.3,0.65,0,1],TILED=[1,1,0,1,1,1,0,1];
const frac=v=>v-Math.floor(v);
export function lotLook(style,seed,district=-1){
  if(typeof district==='string')district=KINDS.indexOf(district);
  const S=STYLES[style]||STYLES[0],tint=0.92+0.16*frac(seed*13.7),pick=(L,k)=>L[Math.floor(frac(seed*k)*L.length)].map(v=>v*tint);
  const wall=pick(S.wall[1],7.31),roof=pick(S.roof[1],3.77),D=DISTRICT_LOOK[district];
  if(D){const w=pick(D.walls,11.17),q=WASH[style]??0;for(let i=0;i<3;i++)wall[i]+=(w[i]-wall[i])*q;if(TILED[style]){const r=pick(D.roofs,5.93);for(let i=0;i<3;i++)roof[i]=style===3?roof[i]*0.4+r[i]*0.6:r[i]}}
  // a window kind carries the quarter with it (8 per step), for the color of its shutters
  return {wall:{id:S.wall[0],color:wall},roof:{id:S.roof[0],color:roof},kind:S.kinds[Math.floor(frac(seed*5.19)*4)]+8*(district+1),bay:S.bay};
}
const f=v=>Number(v).toFixed(4),v3=c=>`vec3(${c.map(f)})`,pickGL=(L,k)=>L.map((c,i)=>i<L.length-1?`t<${f((i+1)/L.length)}?${v3(c)}:`:v3(c)).join('').replace(/^/,`(t=fract(seed*${f(k)}),`)+')';
const DGL=(name,k,n)=>`const vec3 ${name}[${DISTRICT_LOOK.length*n}]=vec3[](${DISTRICT_LOOK.flatMap(d=>d[k].map(v3)).join(',')});`;
const LOT_GL=`${DGL('dWall','walls',5)}${DGL('dRoof','roofs',2)}${DGL('dCloth','cloth',2)}
void lotLook(int style,float seed,out float wid,out vec3 wc,out float rid,out vec3 rc,out float kind,out float bay){float t;int k=int(fract(seed*5.19)*4.0);
${STYLES.map((S,i)=>`${i?'else ':''}${i<STYLES.length-1?`if(style==${i})`:''}{wid=${f(S.wall[0])};wc=${pickGL(S.wall[1],7.31)};rid=${f(S.roof[0])};rc=${pickGL(S.roof[1],3.77)};kind=vec4(${S.kinds.map(f)})[k];bay=${f(S.bay)};}`).join('\n')}
  float tint=0.92+0.16*fract(seed*13.7);wc*=tint;rc*=tint;}
void districtLook(int style,int dk,float seed,inout vec3 wc,inout vec3 rc){float tint=0.92+0.16*fract(seed*13.7);
  float q=style==0||style==7?1.0:style==1?0.4:style==4?0.3:style==5?0.65:style==2?0.55:style==3?0.6:0.0;wc=mix(wc,dWall[dk*5+int(fract(seed*11.17)*5.0)]*tint,q);
  if(style!=2&&style!=6){vec3 r=dRoof[dk*2+int(fract(seed*5.93)*2.0)]*tint;rc=style==3?mix(rc,r,0.6):r;}}`;

const OUT=`out vec3 vP,vN,vC;out vec2 vUv;flat out vec4 vM,vF;`;
const WIND=`void sway(inout vec3 p,float id,float amp,float seed){int k=int(id+0.5);if((k==6||k==10)&&amp>0.0){float g=in2(p.xz*0.07-uWindV.xz*uTime*0.25),a=uTime*(k==6?3.1:1.9)+p.x*1.7+p.z*1.3+p.y*2.3+seed*6.28;
  p+=uWindV*amp*(0.25+g)*(0.55+0.45*sin(a))+vec3(sin(a*1.9),sin(a*2.7)*0.5,cos(a*1.6))*amp*0.18;}}`;
const VS=`${NOISE}uniform vec3 uWindV;uniform float uTime,uShutter;uniform vec3 uDown[6];uniform vec4 uGone[8];in vec3 color;in vec4 mt,fc;${OUT}
#if INST==1
in mat4 iM;
#elif INST==2
in vec4 iA,iB;
#elif INST==3
// the living things (life.js): rigid parts posed by a baked animation, three texels a part (matrix rows), one row a frame
in vec4 iA,iB;in float iC;in vec4 aRig;uniform highp sampler2D uAnim;uniform float uClips;
// (aRig: part, variant, and for a soft skin its other bone and the share of the first; without them that is 0, 1)
vec4 animRow(float frame,int k){vec4 a=texelFetch(uAnim,ivec2(int(aRig.x+0.5)*3+k,int(frame)),0);return aRig.w>0.999?a:mix(texelFetch(uAnim,ivec2(int(aRig.z+0.5)*3+k,int(frame)),0),a,aRig.w);}
${COAT_GLSL}
${PELT_GLSL}
#endif
${WIND}
void main(){
  vec4 q=vec4(position,1.0);vec3 n=normal;float seed=mt.z;
  if(mt.x>14.5&&mt.x<18.5&&mt.y<0.0){float sh=uShutter;   // the lanterns' pull-down shades (not the beasts' hides)
#if INST==2
    for(int i=0;i<6;i++)if(abs(iA.x-uDown[i].x)+abs(iA.z-uDown[i].y)<0.5)sh=max(sh,uDown[i].z);   // the ones a lamplighter has yet to lift
#endif
    q.y+=mt.y*sh;}
#ifdef USE_INSTANCING
  q=instanceMatrix*q;n=mat3(instanceMatrix)*n;seed=fract(seed+instanceMatrix[3].x*0.131+instanceMatrix[3].z*0.077);
#elif INST==1
  q=iM*q;n=mat3(iM)*n;seed=fract(seed+iM[3].x*0.131+iM[3].z*0.077);
#elif INST==3
  vec3 c0=color;
  {vec4 m0=mix(animRow(iB.x,0),animRow(iB.y,0),iB.z),m1=mix(animRow(iB.x,1),animRow(iB.y,1),iB.z),m2=mix(animRow(iB.x,2),animRow(iB.y,2),iB.z);
  q=vec4(dot(m0,q),dot(m1,q),dot(m2,q),1.0);n=vec3(dot(m0.xyz,n),dot(m1.xyz,n),dot(m2.xyz,n));
  // (iC: the tint, and in whole 512ths how the ground rises behind)
  q.y+=q.z*floor(iC)/512.0;
  float c=cos(iA.w),s=sin(iA.w);q.xyz*=iB.w;q.xz=vec2(c*q.x+s*q.z,c*q.z-s*q.x);n.xz=vec2(c*n.x+s*n.z,c*n.z-s*n.x);q.xyz+=iA.xyz;
  if(int(mt.x+0.5)==19)c0=abs(mt.y)>2.5?beastPelt(c0,iC):abs(mt.y)>1.5?beastCoat(c0,iC):c0*mix(vec3(0.70,0.68,0.70),vec3(1.22,1.14,1.02),fract(iC*5.17));
  // cloth takes a dye of its own; a far batch holds every kind of person and each one shows only its own
  if(int(mt.x+0.5)==6&&mt.y>-0.001)c0*=0.72+0.56*fract(iC*vec3(7.31,13.7,23.9));
  // each person's own skin and hair (mt.y 1 and 2)
  if(int(mt.x+0.5)==14&&mt.y>2.5)c0=beastPelt(c0,iC);
  else if(int(mt.x+0.5)==14&&mt.y>0.5)c0*=mt.y<1.5?mix(vec3(1.10,1.07,1.05),vec3(0.68,0.62,0.58),fract(iC*31.7)):mix(vec3(1.25,1.2,1.15),vec3(0.5,0.48,0.5),fract(iC*47.3));
  if(abs(floor(iB.x/uClips)-aRig.y)>0.5)q=vec4(0.0,-1.0e5,0.0,1.0);}
#elif INST==2
  {float c=cos(iB.x),s=sin(iB.x);q.xyz*=iA.w;q.xz=vec2(c*q.x+s*q.z,c*q.z-s*q.x);n.xz=vec2(c*n.x+s*n.z,c*n.z-s*n.x);q.xyz+=iA.xyz;seed=fract(seed+iB.y);}
#endif
  q=modelMatrix*q;sway(q.xyz,mt.x,mt.y,seed);
  // the leaves of a house door that is swinging: gone from the merged house (home-stream.js draws them)
  if(fc.x<-0.5)for(int i=0;i<8;i++)if(distance(q.xz,uGone[i].xz)<uGone[i].w&&abs(q.y-uGone[i].y-1.5)<2.0){q=vec4(0.0,-1.0e5,0.0,1.0);break;}
  vP=q.xyz;vN=mat3(modelMatrix)*n;
#if INST==3
  vC=c0;
#else
  vC=color;
#endif
  vUv=uv;vM=vec4(mt.x,mt.y,seed,mt.w);vF=fc;gl_Position=projectionMatrix*(viewMatrix*q);}`;
const HOUSE_VS=`${NOISE}uniform vec3 uWindV;uniform float uTime;uniform sampler2D uLevels;in vec3 color,off;in vec4 mt,iA,iB,iC;${OUT}
${WIND}${LOT_GL}
void main(){
  if(texelFetch(uLevels,ivec2(iC.yz*vec2(textureSize(uLevels,0))),0).r*255.0>float(LEVEL)-0.5){gl_Position=vec4(2.0,2.0,2.0,1.0);return;}
  float w=iB.x,d=iB.y,wallH=iB.z*${f(FLOOR)},roofH=clamp(0.3*min(w,d),1.2,4.5),seed=iC.x;
  float wid,rid,kind,bay;vec3 wc,rc;lotLook(int(iB.w+0.5),seed,wid,wc,rid,rc,kind,bay);
  int dk=int(iC.w+0.5)/16;districtLook(int(iB.w+0.5),dk,seed,wc,rc);
  float id=mt.x,y=position.y<=1.0?position.y*wallH:wallH+(position.y-1.0)*roofH;vec3 L=vec3(position.x*w,y,position.z*d)+off;
  vec3 n=normalize(normal/vec3(w,abs(normal.y)>0.01?roofH:wallH,d)),col=color;
  // parts of a shared template (mt.z): 1 roof, 2 chimney, 3 parapet (flat lots), 4 awning (shops). flags: 1 shop, 2 flat, 4 hipped
  int part=int(mt.z+0.5),fl=int(iC.w+0.5)&15;bool flatR=(fl&2)!=0,hip=(fl&4)!=0;
  if((part==3&&!flatR)||(part==4&&(fl&1)==0)){gl_Position=vec4(2.0,2.0,2.0,1.0);return;}
  if(part==1||part==2){   // the roof turns so its ridge runs along the longer side
    bool turn=d>w;float pw=turn?d:w,pd=turn?w:d,rh=flatR?0.0:roofH,ins=hip&&!flatR?min(pd*0.5,pw*0.45):0.0;
    L=vec3(position.x*pw,y,position.z*pd)+(part==1&&(flatR||!hip&&abs(normal.x)>0.5)?vec3(0.0):off);
    if(part==1){
      if(position.y>1.5){L.y=wallH+rh+(flatR?0.06:off.y);L.x-=sign(position.x)*ins;}
      else if(flatR)L.y=wallH+0.06;
      if(abs(normal.x)>0.5){n=normalize(vec3(sign(normal.x)*max(rh,0.001),ins,0.0));if(hip)id=3.0;}
      else{n=normalize(vec3(0.0,pd*0.5,sign(normal.z)*rh));}
      if(flatR&&id>2.5){id=1.0;col=vec3(0.36,0.30,0.22);n=vec3(0.0,1.0,0.0);}
    }else{if(position.y>1.5)L.y=wallH+rh+off.y;}
    if(turn){L.xz=vec2(L.z,-L.x);n.xz=vec2(n.z,-n.x);}
  }
  if(part==4){float t=fract(seed*23.1);col=t<0.82?dCloth[dk*2+(t<0.45?0:1)]:vec3(0.55,0.47,0.33);}
  vec2 st;vec4 F=vec4(0.0);bool roof=abs(id-3.0)<0.5,wall=id<0.5;
  if(abs(n.y)<0.3){bool side=abs(n.x)>abs(n.z);float len=side?d:w;st=vec2(side?(n.x>0.0?0.5*d-L.z:L.z+0.5*d):(n.z>0.0?L.x+0.5*w:0.5*w-L.x),L.y);
    if(wall&&part==0){float nb=floor(len/bay+0.5);F=vec4(position.y<=1.001&&off.x==0.0&&off.z==0.0&&len>0.7*bay?len/nb:0.0,${f(FLOOR)},wallH,kind+float(8*(dk+1)));}}
  else{vec3 t=cross(vec3(0.0,1.0,0.0),n);t=length(t)<0.01?vec3(1.0,0.0,0.0):normalize(t);st=vec2(dot(L,t),dot(L,cross(n,t)));}
  if(wall){id=wid;col*=wc;}else if(roof){id=rid;col*=rc;}
  float c=cos(iA.w),s=sin(iA.w);vec3 p=vec3(iA.x+c*L.x+s*L.z,iA.y+L.y,iA.z-s*L.x+c*L.z);sway(p,id,mt.y,seed);
  vP=p;vN=vec3(c*n.x+s*n.z,n.y,c*n.z-s*n.x);vC=col;vUv=st;vM=vec4(id,mt.y,seed,mt.w);vF=F;gl_Position=projectionMatrix*(viewMatrix*vec4(p,1.0));}`;

const SHADOW_FS=`layout(location=0) out vec4 o;void main(){o=vec4(1.0);}`;
// the rooms' light, shared with whatever else is drawn indoors. roomlight.js fills the lists with the buildings round the player:
// uBld (x, floor y, z, 1 underground), uBldR (cos, sin, door x, front z), uCell/uCellI an inner room's box in its building's frame and (id, building,
// ceiling), uOpen/uOpenB a window or door (center, base id) and (inward x, z, half width, half height), uFoot furniture, uFeet people.
// A stained window (sacred.js) adds 0.04*(pane+1) to its opening's id and lays its picture on the floor; one with no inward direction is
// overhead and round.
const ROOM_BOX=`uniform vec4 uRoomLamp[12],uRoomBox,uRoomAt,uBld[3],uBldR[3],uCell[16],uCellI[16],uOpen[14],uOpenB[14],uFoot[20],uFeet[8];uniform int uCellN,uOpenN,uFootN,uFeetN;
float roomAt(vec3 p){
  if(uRoomAt.w<0.5)return 0.0;
  vec3 d=p-uRoomAt.xyz;vec2 q=vec2(d.x*uRoomBox.x-d.z*uRoomBox.y,d.x*uRoomBox.y+d.z*uRoomBox.x);
  return abs(q.x)<uRoomBox.z&&abs(q.y)<uRoomBox.w&&d.y>-0.1&&d.y<3.2?uRoomAt.w:0.0;
}
// where a point of room \'room\' lies: its building\'s frame q, its inner room\'s box, building, ceiling and id (base+8k). A face marked with
// the base id alone is placed by position (ask a little way off the face, into the room it looks into).
struct Cell{vec2 q;vec4 box;int b;float h,id,front;};
Cell cellAt(vec3 p,vec3 gn,float room,bool person){
  vec3 a=person?p:p+gn*0.2;
  for(int pass=0;pass<2;pass++){float m=pass==0?0.04:0.55;
    for(int i=0;i<uCellN;i++){vec4 I=uCellI[i];if(!person&&room>8.5?abs(I.x-room)>0.5:mod(I.x-room,8.0)>0.5)continue;
      int b=int(I.y);vec3 d=a-uBld[b].xyz;vec2 r=uBldR[b].xy,q=vec2(d.x*r.x-d.z*r.y,d.x*r.y+d.z*r.x);vec4 o=uCell[i];
      if(q.x>o.x-m&&q.x<o.y+m&&q.y>o.z-m&&q.y<o.w+m){d=p-uBld[b].xyz;return Cell(vec2(d.x*r.x-d.z*r.y,d.x*r.y+d.z*r.x),o,b,I.z,I.x,I.w);}}}
  float dark=1.0;for(int b=0;b<3;b++)if(uBld[b].w>0.5&&p.y<uBld[b].y+4.4&&distance(p.xz,uBld[b].xz)<60.0)dark=2.4;
  return Cell(vec2(0.0),vec4(0.0),-1,3.0,room,dark);   // between two rooms underground no day either
}`;
// The light of a room: day through the windows and door (a sun patch that follows the sun, cool sky fill, a shaft of dust), bounce off
// floor and walls, the room\'s own lamps and fire, and the shade of corners, furniture and feet. No shadow map is read indoors.
const NP=Object.keys(PANES).length;
const ROOM_LIGHT=`const vec3 paneMean[${NP}]=vec3[](${PANE_MEAN.map(v3).join(',')});
#ifdef GLASS
const vec4 paneBox[${NP}]=vec4[](${Object.values(PANES).map(i=>`vec4(${paneRect(i).map(v=>v.toFixed(5))})`).join(',')});const vec3 paneHue[${NP}]=vec3[](${Object.keys(PANES).map(n=>v3(paneTint(n))).join(',')});uniform sampler2D uGlass;
vec3 paneLight(int p,vec2 q,float soft,float w){vec4 r=paneBox[p];return textureLod(uGlass,mix(r.xy,r.zw,clamp(q,0.0,1.0)),clamp(log2(max(soft*(r.z-r.x)*2048.0/w,1.0)),0.0,5.0)).rgb*paneHue[p]*1.25;}
#else
vec3 paneLight(int p,vec2 q,float soft,float w){return paneMean[p];}
#endif
const vec3 OIL=vec3(1.0,0.64,0.31),FIRE=vec3(1.0,0.47,0.16);
vec3 roomLight(Cell C,vec3 p,vec3 n,vec3 gn,vec3 v,vec3 al,float ro,vec3 spec,float ao,float room,bool person){
  float base=mod(room-1.0,8.0)+1.0,day=1.0-uLit;bool tav=base>4.5,front=C.front>0.5;room=C.id;
  // ---- corners, the edges of floor and ceiling, under furniture and round feet
  float occ=1.0,hf=1.0;
  if(C.b>=0){
    vec2 r=uBldR[C.b].xy,nl=abs(vec2(gn.x*r.x-gn.z*r.y,gn.x*r.y+gn.z*r.x)),e=min(C.q-C.box.xz,C.box.yw-C.q);hf=p.y-uBld[C.b].y;
    e=mix(max(e,0.0),vec2(9.0),smoothstep(0.5,0.9,nl));float up=abs(gn.y);
    float eh=mix(max(hf,0.0),9.0,step(0.5,up)),ec=mix(max(C.h-hf,0.0),9.0,step(0.5,up));
    occ=(1.0-0.48*exp(-e.x*2.4))*(1.0-0.48*exp(-e.y*2.4))*(1.0-0.38*exp(-eh*4.0))*(1.0-0.30*exp(-ec*3.0));
    if(!person&&gn.y>0.7&&hf<0.1){for(int i=0;i<uFootN;i++){vec4 f=uFoot[i];if(int(f.z/16.0)!=C.b)continue;
        vec2 d=abs(C.q-f.xy)-vec2(mod(f.z,16.0),f.w);occ*=mix(0.44,1.0,smoothstep(-0.12,0.28,max(d.x,d.y)+0.4*min(max(d.x,0.0),max(d.y,0.0))));}
      for(int i=0;i<uFeetN;i++){vec2 d=p.xz-uFeet[i].xz;if(abs(p.y-uFeet[i].y)<0.15)occ*=1.0-0.5*exp(-dot(d,d)/(uFeet[i].w*uFeet[i].w));}}
  }
  float open=ao*occ;
  // ---- the day
  // a room lit by its glass (front 2) keeps the plain day out
  float still=C.front>2.25?0.0:C.front>1.5?0.16:1.0;bool moss=C.front>2.75;
  // the lamps of two halls are not of oil: cold and blue where front is 2.1, violet at 2.2, and red at 2.24
  float hue=C.front<2.05||C.front>2.25?0.0:C.front<2.15?1.0:C.front<2.22?2.0:3.0;vec3 oil=hue<0.5?OIL:hue<1.5?vec3(0.46,0.74,1.0):hue<2.5?vec3(0.80,0.67,1.0):vec3(1.0,0.20,0.085),spill=hue<0.5?vec3(1.0,0.66,0.40):oil;
  vec3 sky=skyLight(vec3(0.0,1.0,0.0)),sunC=uSunCol,light=sky*still*open*(0.46+0.20*max(n.y,0.0)+0.16*abs(n.z)+0.06*n.x);
  light+=(sunC*vec3(0.110,0.090,0.066)+sky*0.16)*day*still*open*(front?1.0:0.6)*(1.0+0.35*max(-n.y,0.0));
  vec3 direct=vec3(0.0),fill=vec3(0.0),shaft=vec3(0.0);
  for(int i=0;i<uOpenN;i++){
    vec4 o=uOpen[i],k=uOpenB[i];int pane=int(fract(o.w)*25.0+0.5)-1;bool up=k.x*k.x+k.y*k.y<0.01;if(abs(floor(o.w)-base)>0.5||pane<0&&!front)continue;vec3 d=p-o.xyz;if(dot(d,d)>(pane<0?110.0:520.0))continue;
    if(C.b>=0){vec3 w=o.xyz-uBld[C.b].xyz;vec2 r=uBldR[C.b].xy,ol=vec2(w.x*r.x-w.z*r.y,w.x*r.y+w.z*r.x);float m=pane<0?0.05:0.4;if(ol.x<C.box.x-m||ol.x>C.box.y+m||pane>=0&&(ol.y<C.box.z-m||ol.y>C.box.w+m))continue;}
    vec3 in_=up?vec3(0.0,-1.0,0.0):vec3(k.x,0.0,k.y),tint=pane<0?vec3(1.0):paneMean[pane]*1.7;vec2 side=vec2(k.y,-k.x);float depth=dot(d,in_),through=-dot(uSunDir,in_),area=4.0*k.z*k.w;if(depth<-0.3)continue;
    // sky fill: what the opening looks like from here
    float d2=dot(d,d),id=inversesqrt(d2+0.04);fill+=tint*(area/(d2*1.3+area+0.35)*(0.35+0.65*max(depth*id,0.0))*max((0.35-dot(n,d)*id)/1.35,0.0));
    if(through<0.02||day<0.05)continue;
    // the sun: back along its ray to the opening\'s plane
    float t=depth/through;if(t>0.0){vec3 h=d+uSunDir*t;float soft=0.045+0.035*t;
      if(up&&pane<0){if(C.b>=0){vec2 r=uBldR[C.b].xy,e=abs(vec2(h.x*r.x-h.z*r.y,h.x*r.y+h.z*r.x));direct=max(direct,vec3(smoothstep(k.z+soft,k.z-soft,e.x)*smoothstep(k.w+soft,k.w-soft,e.y)));}}   // a roof left open: the sun\'s own rectangle
      else if(up){float m=smoothstep(k.z+soft,k.z-soft,length(h.xz));if(m>0.0)direct=max(direct,paneLight(pane,h.xz/(2.0*k.z)+0.5,soft,2.0*k.z)*m*exp(-t*0.02)*1.5);}
      else{float lat=dot(h.xz,side),m=smoothstep(k.z+soft,k.z-soft,abs(lat))*smoothstep(k.w+soft,k.w-soft,abs(h.y));
        if(pane>=0){if(m>0.0)direct=max(direct,paneLight(pane,vec2(lat/(2.0*k.z),h.y/(2.0*k.w))+0.5,soft*0.8,2.0*k.z)*m*exp(-t*0.02)*1.5);}
        else{if(k.w<0.9)m*=smoothstep(0.012,0.012+soft,abs(lat))*smoothstep(0.015,0.015+soft,abs(h.y-k.w*0.25));direct=max(direct,vec3(m*exp(-t*0.05)));}}}
#ifdef SHAFTS
    if(!person){vec3 eye=uCamPos-o.xyz,ray=d-eye;float acc=0.0,reach=pane<0?6.0:16.0,thin=pane<0?0.35:0.13;
      for(int s=0;s<4;s++){vec3 q=eye+ray*((float(s)+0.5)*0.25);float qd=dot(q,in_),qt=qd/through;if(qd<0.0||qt>reach)continue;vec3 h=q+uSunDir*qt;
        acc+=(up?smoothstep(k.z+0.3,k.z-0.3,length(h.xz)):smoothstep(k.z+0.12,k.z-0.12,abs(dot(h.xz,side)))*smoothstep(k.w+0.12,k.w-0.12,abs(h.y)))*exp(-qt*thin);}
      if(acc>0.0)shaft+=sunC*tint*0.006*acc*min(length(ray),7.0)*0.25*(0.65+0.7*in2((p.xy+p.zz)*5.0+vec2(uTime*0.11,-uTime*0.07)));}
#endif
  }
  light+=(sky*1.35+sunC*vec3(0.11,0.105,0.10))*min(fill,vec3(1.1))*day*mix(1.0,open,0.6);
  light+=sunC*max(dot(n,uSunDir),0.0)*direct*0.85+sunC*vec3(1.0,0.8,0.55)*direct*0.04;
  // evening: a little warm spill so that corners are dim, not black
  light+=(still==0.0?vec3(0.45,0.60,0.62)*0.35:spill)*open*open*(0.022+uLit*(tav?0.022:0.0));
  // ---- lamps and fire, their gloss, the soot they leave, and their bounce off floor and walls
  vec3 lit=vec3(0.0),gloss=vec3(0.0);float soot=0.0,bounce=0.0,a2=max(ro*ro,0.05);
  for(int i=0;i<12;i++){
    float w=uRoomLamp[i].w,id=floor(w/16.0);if(person?mod(id-room,8.0)>0.5:abs(id-room)>0.5)continue;
    vec3 l=uRoomLamp[i].xyz-p;float d2=dot(l,l);if(d2>90.0)continue;float s=mod(w,16.0);bool fire=s>7.999;if(fire)s-=8.0;
    float fl=fire?0.84+0.09*sin(uTime*9.3+float(i)*2.1)+0.07*sin(uTime*15.7+sin(uTime*4.1)*2.0+float(i)):0.96+0.04*sin(uTime*3.0+float(i)*2.1);
    if(!person&&gn.y<0.6&&(fire||!moss)){float dy=-l.y;if(dy>0.45){float rr=fire?0.55+0.28*dy:0.20+0.05*dy,q=dot(l.xz,l.xz)*(fire?0.55:1.0);soot=max(soot,exp(-q/(rr*rr))*smoothstep(0.45,fire?0.9:0.7,dy)*(fire?smoothstep(3.6,1.2,dy):smoothstep(1.3,0.6,dy)));}}
    vec3 col=fire?FIRE:moss?vec3(0.10,0.62,0.42):oil;float win=smoothstep(90.0,26.0,d2),k=s*fl*win/(d2*(0.7+0.5*uLit)+0.7);bounce+=s*fl*win/(d2*0.12+4.0);
    l*=inversesqrt(d2+1e-4);float nl=max((dot(n,l)+0.22)/1.22,0.0);lit+=col*nl*k;
    gloss+=col*min(ggx(max(dot(n,normalize(l+v)),0.0),a2),14.0)*k*step(0.0,dot(n,l));
  }
  light+=lit*(0.30+0.70*open)*(still==0.0?0.9:mix(0.55,1.05,uLit))+(moss?vec3(0.12,0.60,0.44):hue<0.5?vec3(1.0,0.60,0.34):oil)*bounce*0.075*open*open;
  return al*light*(1.0-0.55*soot)+gloss*spec*(0.5+0.5*ao)+shaft*day;
}`;
const FS=`layout(location=0) out vec4 o;${NOISE}${LIGHT}${NOISE_PIC}
// what a program can never draw is left out of it, so the compiler has less to chew: people and beasts (INST 3) carry no street windows (fc is
// zero) and are never a shop's own surface (mt.w under 1.5, though the rooms still light them), and the far houses' templates are all street
#if INST!=3
#define WINDOWS
#ifndef HOUSES
#define INDOORS
#endif
#endif
uniform sampler2D uGlow,uHeight,uSign,uMural;${GROUND_GLSL}${GLOW_OF}
uniform float uGlowK,uLit;in vec3 vP,vN,vC;in vec2 vUv;flat in vec4 vM,vF;
#ifdef HAIR
${FUR_GLSL}
#endif
const vec3 FAD=${v3(PALETTE.lamplight)},AMBER=vec3(1.0,0.50,0.15);
// what surface() hands to the light: mode 0 opaque, 1 cloth and leaves, 2 metal
struct Surf{vec3 al,n,em;float ro,f0,ao,sun;int mode;};
vec3 T,B,N,V;float fw,fm,hg;
float det(float s){return 1.0-smoothstep(0.22*s,0.8*s,fw);}   // 1 while a feature of size s still covers pixels
float detG(float s){return 1.0-smoothstep(0.22*s,0.8*s,fm);}   // the same by the pixel's long side: for bumps, which glitter along a wall seen edge on
float h2(float a,float b){return ih(vec2(a,b)*1.37+19.19);}
float box1(float x,float h){return clamp((h-abs(x))/max(fw,0.002)+0.5,0.0,1.0);}
float band(float x,float a,float b){return clamp((min(x-a,b-x))/max(fw,0.002)+0.5,0.0,1.0);}
void bumpG(inout Surf S,vec2 g){S.n=normalize(S.n-T*g.x-B*g.y);}
vec2 grad2(vec2 p,float e){return vec2(in2(p+vec2(e,0.0))-in2(p-vec2(e,0.0)),in2(p+vec2(0.0,e))-in2(p-vec2(0.0,e)));}
// a course of blocks: returns distance to the nearest joint, its direction, and the block's id
float blocks(vec2 uv,float ch,float bw,float seed,out vec2 dir,out vec2 id){
  float row=floor(uv.y/ch),w=bw*(0.75+0.55*h2(row,seed*61.0)),x=(uv.x+h2(row,seed*97.0+3.0)*3.0)/w;id=vec2(floor(x),row);
  vec2 q=vec2(fract(x)*w,fract(uv.y/ch)*ch),d=min(q,vec2(w,ch)-q);
  if(d.x<d.y){dir=vec2(q.x<w*0.5?1.0:-1.0,0.0);return d.x;}dir=vec2(0.0,q.y<ch*0.5?1.0:-1.0);return d.y;}

void plaster(inout Surf S,vec2 uv,float seed,bool upright){
  vec2 p=uv+seed*vec2(37.0,91.0);float big=ifb(p*0.31);S.al*=0.84+0.32*big;S.al*=mix(vec3(1.0),vec3(1.07,0.98,0.90),smoothstep(0.45,0.7,in2(p*0.7+8.0)));
  S.al*=1.0+(in2(p*2.3)-0.5)*0.18*det(0.45)+(in2(p*11.0)-0.5)*0.14*det(0.09);
  {vec2 t=mat2(0.8,0.6,-0.6,0.8)*p;bumpG(S,grad2(t*23.0,0.5)*0.055*detG(0.05)+grad2(t*vec2(2.1,3.4),0.45)*0.10*det(0.4)+grad2(p.yx*0.9,0.4)*0.10*det(0.9));}S.ro=0.88;
  if(!upright)return;
  // lime wash bleached by the sun up high, warmer and grubbier where people pass; older coats show through; mended places paler and smooth
  S.al*=mix(vec3(0.89,0.855,0.80),vec3(1.05,1.045,1.03),smoothstep(0.2,7.5,hg+(big-0.5)*5.0));
  {float old_=smoothstep(0.52,0.66,ifb(p*vec2(0.55,0.38)+27.0)+(in2(p*5.3)-0.5)*0.07);S.al=mix(S.al,S.al*mix(vec3(1.12,0.93,0.76),vec3(0.86,0.91,0.92),step(0.5,fract(seed*8.9))),old_*0.55);
    float mn=ifb(p*vec2(0.36,0.52)+61.0),me=smoothstep(0.672,0.680+fw*0.3,mn+(in2(p*2.9)-0.5)*0.05);S.al=mix(S.al,mix(S.al,vec3(0.60,0.545,0.445),0.55)*(0.95+0.1*in2(p*vec2(3.0,9.0))),me*0.85);S.al*=1.0-0.16*smoothstep(0.655,0.674,mn)*(1.0-me)*det(0.2);}
  float H=vF.z,top=H>2.0?H-uv.y:9.0,st=in2(vec2(p.x*3.3,p.y*0.33))*0.65+mix(0.5,in2(vec2(p.x*11.0,p.y*0.9)),det(0.09))*0.35;
  S.al*=1.0-smoothstep(0.46,0.82,st)*(0.10+0.34*smoothstep(2.6,0.1,top))*vec3(0.8,0.95,1.1);
  // plaster fallen away: brick or rubble stone under a broken lip
  float pn=ifb(p*0.42+3.0)+(in2(p*4.3)-0.5)*0.09*det(0.23)+(in2(p*13.0)-0.5)*0.035*det(0.08),lim=0.750-0.065*smoothstep(2.8,0.2,hg)-0.03*smoothstep(1.2,0.0,top);
  float m=smoothstep(lim-0.004,lim+0.004+fw*0.25,pn),lip=smoothstep(lim-0.030,lim-0.004,pn)*(1.0-m)*det(0.1);
  S.al*=1.0+0.28*lip;
  if(m>0.0){vec2 dir,id;bool brick=fract(seed*4.7)<0.6;float d=blocks(uv,brick?0.085:0.19,brick?0.24:0.30,seed,dir,id)+(in2(uv*23.0)-0.5)*(brick?0.006:0.03);
    vec3 c=(brick?vec3(0.30,0.105,0.055):vec3(0.25,0.20,0.14))*(0.65+0.7*h2(id.x,id.y));c=mix(c,vec3(0.36,0.30,0.22),(1.0-smoothstep(0.004,0.008+fw,d))*det(0.05));c=mix(brick?vec3(0.29,0.14,0.085):vec3(0.26,0.21,0.15),c,det(0.1));
    float under=smoothstep(0.05,0.0,pn-lim)*det(0.15);S.al=mix(S.al,c*(1.0-0.42*under),m);bumpG(S,dir*(d<0.012?0.5:0.0)*m*det(0.03));}
  // hairline cracks
  float cr=abs(in2(p*1.15+vec2(in2(p*3.1),in2(p*3.1+9.0))*1.3+(vec2(in2(p*11.0),in2(p*11.0+3.0))-0.5)*0.28)-0.5),line=(1.0-smoothstep(0.003,0.005+fw*1.4,cr))*smoothstep(0.62,0.78,in2(p*0.8+5.0))*det(0.035)*(1.0-m);S.al*=1.0-0.55*line;
  float damp=smoothstep(1.35,0.15,hg+(in2(p*1.4)-0.5)*1.0+(in2(p*6.0)-0.5)*0.3)*step(2.0,H);S.al*=mix(vec3(1.0),vec3(0.54,0.54,0.47),damp*0.85);S.ro-=0.2*damp;
}
void ashlar(inout Surf S,vec2 uv,float seed){
  vec2 dir,id;float d=blocks(uv,0.36,0.74,seed,dir,id)+((in2(uv*11.0)-0.5)*0.009+(in2(uv*31.0)-0.5)*0.004)*det(0.08),k=det(0.45),t=h2(id.x+seed*7.0,id.y);
  S.al*=mix(1.0,0.88+0.24*t,k)*mix(vec3(1.0),vec3(1.04,1.0,0.94),h2(id.y,id.x+3.0)*k);   // each block its own tone
  vec2 p=uv+vec2(t,h2(id.y,id.x))*13.0;S.al*=1.0+(ifb(p*1.3)-0.5)*0.14*det(0.4)+(in2(p*9.0)-0.5)*0.07*det(0.11);   // soft weathering
  if(abs(N.y)<0.5){float big=ifb(uv*0.23+seed*11.0),run=in2(vec2(uv.x*3.1,uv.y*0.27)+seed*5.0)*0.6+in2(vec2(uv.x*9.0,uv.y*0.7))*0.4;S.al=mix(S.al,S.al*mix(vec3(1.13,0.95,0.76),vec3(0.80,0.79,0.76),step(0.62,t)),step(0.70,h2(id.x*3.0+1.0,id.y+seed*13.0))*0.6*k);
    S.al*=mix(vec3(1.0),vec3(0.70,0.655,0.585),smoothstep(0.54,0.82,run+(big-0.5)*0.4)*0.6);S.al*=mix(vec3(1.05,1.03,1.0),vec3(0.93,0.87,0.78),smoothstep(0.35,0.65,big));
    S.al=mix(S.al,vec3(0.13,0.135,0.075),smoothstep(0.9,0.0,hg+(big-0.5)*1.6+(t-0.5)*0.5)*0.42);}
  S.al*=1.0-0.2*smoothstep(0.80,0.9,in2(p*29.0))*smoothstep(0.07,0.01,d)*det(0.035);   // small chips along the joints
  float j=1.0-smoothstep(0.004,0.008+fw,d);S.al=mix(S.al,S.al*0.74,j*det(0.16));S.al*=1.0-0.04*(1.0-det(0.16));
  bumpG(S,(d<0.022?dir*0.3:vec2(0.0))*det(0.07)+grad2(mat2(0.8,0.6,-0.6,0.8)*p*7.0,0.45)*0.20*det(0.14)+grad2(mat2(0.6,-0.8,0.8,0.6)*p*27.0,0.5)*0.07*detG(0.045));S.ro=0.84;S.ao*=1.0-0.18*j*det(0.08);
}
// running ornament for a frieze, height 0..1: a scroll of leaves and, every other place, a rosette (q: x along in band heights, y 0..1)
float frieze(vec2 q){float i=floor(q.x*0.5),x=q.x-i*2.0-1.0,y=q.y-0.5;float r=length(vec2(x,y)),a=atan(y,x),ros=smoothstep(0.03,-0.03,r-0.25-0.07*abs(cos(a*4.0)))*(0.55+0.45*smoothstep(0.05,0.12,abs(r-0.12)));
  float s=x>0.0?1.0:-1.0,ax=abs(x),w=y-0.20*sin((ax-0.30)*7.0)*s,vine=smoothstep(0.07,0.02,abs(w))*step(0.34,ax);
  vec2 c=vec2(ax-0.62,y-0.14*s);float rr=length(c),curl=smoothstep(0.045,0.0,abs(fract(rr*5.0-atan(c.y,c.x)*0.159)-0.5)/5.0)*step(rr,0.26);
  float leaf=smoothstep(0.03,-0.02,length(vec2(fract(ax*4.0)-0.5,(abs(w)-0.12)*4.0)*vec2(0.25,0.6))-0.07)*step(0.36,ax);return max(max(ros,vine),max(curl,leaf*0.8));}
// marble. Walls and floors are laid in blocks; anything else (moldings, shafts, rails) is one piece. mt.y: 0..1 a fluted shaft whose
// flutes are that wide, 2 a carved frieze with gadinium behind the relief, 3 laid out: inlaid floors, coffered ceilings
void marble(inout Surf S,vec2 uv,float seed,float par){
  bool up_=abs(N.y)<0.5,laid=par<0.001&&(vF.z>2.2||abs(N.y)>0.97);vec2 dir=vec2(0.0),id=vec2(seed*7.0,3.0);float d=1.0;if(laid)d=blocks(uv,0.62,1.35,seed,dir,id);
  vec2 p=uv+vec2(h2(id.x,id.y),h2(id.y,id.x+5.0))*31.0;vec3 raw=S.al;
  float w=ifb(p*0.85),w2=ifb(p*2.7+4.0);S.al*=0.86+0.24*ifb(p*0.55+11.0)+(h2(id.x,id.y+9.0)-0.5)*0.10*det(0.7);
  float wig=ifb(p*7.0),v=1.0-abs(sin(p.x*1.1+p.y*2.2+w*7.0+w2*2.5+wig*1.6)),show=smoothstep(0.42,0.68,in2(p*1.7+5.0)),vein=(pow(v,14.0)*0.8+pow(v,3.0)*0.22)*show,fine=pow(1.0-abs(sin(p.x*4.0-p.y*3.0+w2*13.0+wig*5.0)),18.0)*0.4*smoothstep(0.5,0.75,in2(p*2.9));
  S.al=mix(S.al,S.al*vec3(0.55,0.52,0.52),vein*0.7*det(0.1)+fine*det(0.05));S.al=mix(S.al,S.al*vec3(1.03,0.95,0.84),smoothstep(0.50,0.72,in2(p*1.3+2.0)*0.6+ifb(uv*0.21+3.0)*0.45)*0.6);
  S.al*=1.0-0.04*(1.0-det(0.1));
  float j=laid?1.0-smoothstep(0.003,0.005+fw,d):0.0;S.al*=1.0-0.34*j*det(0.09);if(laid)bumpG(S,(d<0.015?dir*0.3:vec2(0.0))*det(0.03));S.ro=0.24+0.14*w2+0.3*j;S.f0=0.045;
  if(up_){ // honey where the rain never reaches, gray runs where it does, a green-brown foot
    vec2 q=vec2(vP.x*0.8+vP.z*0.6+N.x*3.0,vP.y);float run=in2(vec2(q.x*2.3+vP.z*1.1,q.y*0.21))*0.55+in2(vec2(q.x*8.0-vP.z*3.0,q.y*0.5))*0.45,big=ifb(q*0.13+9.0);
    S.al*=mix(vec3(1.0),vec3(0.70,0.65,0.57),smoothstep(0.52,0.80,run+(big-0.5)*0.5)*0.55*(vF.z<1.3?0.22:1.0));S.al*=mix(vec3(1.05,1.05,1.05),vec3(1.0,0.945,0.85),smoothstep(0.40,0.66,big));
    S.al*=mix(vec3(1.0),vec3(0.66,0.63,0.52),smoothstep(1.3,0.0,hg+(w-0.5)*1.4)*0.7);}
  if(par>0.001&&par<0.999){float x=fract(uv.x/par)-0.5,q=clamp(x/0.41,-1.0,1.0),in_=step(abs(x),0.41),k=det(par*0.7);bumpG(S,vec2(q*in_*1.15,0.0)*k);S.ao*=1.0-0.42*(1.0-q*q)*in_*k-0.16*(1.0-k);S.al*=mix(vec3(1.0),vec3(0.80,0.74,0.66),(1.0-q*q)*in_*k*0.75);
    float sx=dot(uSunDir,T)/max(dot(uSunDir,N),0.12);S.sun*=1.0-k*in_*smoothstep(0.25,1.0,clamp(-q*sign(sx),-1.0,1.0)*0.5+min(abs(sx),2.0)*0.45)*0.8;}
  if(par>0.001&&par<0.999)S.em=S.al*vec3(1.0,0.50,0.20)*uLit*0.62*exp(-uv.y/5.5)*(0.35+0.65*max(0.0,1.0-uv.y/16.0));
  if(par>1.5&&par<2.5&&up_){float H=max(vF.z,0.2);vec2 q=uv/H;float k=det(H*0.22),e=0.02,m=band(uv.y,H*0.10,H*0.90),y=(q.y-0.5)*1.32+0.5,a=frieze(vec2(q.x,y));
    vec2 g=vec2(frieze(vec2(q.x+e,y))-a,frieze(vec2(q.x,y+e))-a)*k;float rel=mix(0.42,smoothstep(0.2,0.55,a),k);vec3 gilt=${v3(PALETTE.gadinium)}*(0.62+0.5*w);
    S.al=mix(S.al,mix(gilt*0.62,S.al*1.06,rel),m);bumpG(S,-g*m*2.2);S.ao*=1.0-0.34*(1.0-rel)*k*m;if(rel<0.5&&m>0.5&&k>0.5){S.ro=0.42;S.mode=2;}}
  else if(par>2.5&&N.y<-0.5){ // coffers: three steps in, a gilded rosette at the bottom
    vec2 c=fract(uv/2.35)-0.5,a=abs(c)*2.35;float e=max(a.x,a.y),k=det(0.5),st=floor(clamp((0.98-e)/0.16,0.0,2.99))*step(e,0.98),s=step(e,0.98),f=fract((0.98-e)/0.16);vec2 dr=a.x>a.y?vec2(sign(c.x),0.0):vec2(0.0,sign(c.y));
    S.al*=mix(0.84,1.0-0.19*st,k);S.ao*=1.0-0.15*st*k;bumpG(S,dr*(s*step(f,0.25)*step(e,0.98)*step(0.5,e))*0.9*k);float r=length(c)*2.35,ro=smoothstep(0.02+fw,0.0,r-0.24-0.07*abs(cos(atan(c.y,c.x)*4.0)));S.al=mix(S.al,${v3(PALETTE.gadinium)},ro*k);if(ro*k>0.5){S.mode=2;S.ro=0.4;}S.em=S.al*vec3(1.0,0.50,0.20)*uLit*0.42;}
  else if(par>2.5&&N.y>0.5){ // a floor laid out in panels: pale squares framed in rose and dark stone, a gadinium line, a lozenge at each middle
    vec2 c=fract(uv/4.8)-0.5,a=abs(c)*4.8;float e=max(a.x,a.y),k=smoothstep(2.4,0.6,fw),lo=a.x+a.y,g=(1.0-smoothstep(0.004,0.008+fw,min(abs(fract(uv.x/0.8)-0.5),abs(fract(uv.y/0.8)-0.5))*0.0+min(0.4-abs(fract(uv.x/0.8)-0.5)*0.8,0.4-abs(fract(uv.y/0.8)-0.5)*0.8)))*det(0.08);
    vec3 rose=raw*vec3(0.78,0.56,0.45),dk=raw*vec3(0.52,0.47,0.43);S.al=mix(S.al,rose*(0.85+0.3*w),band(e,2.02,2.41)*k);S.al=mix(S.al,dk*(0.8+0.5*w2),band(lo,-1.0,1.15)*k);S.al=mix(S.al,rose*(0.9+0.3*w),band(lo,-1.0,0.78)*k);
    float gl=max(band(e,1.90,1.97),band(lo,1.2,1.28))*k;S.al=mix(S.al,${v3(PALETTE.gadinium)}*0.7,gl*0.85);S.al*=1.0-0.3*g;S.ro=0.18+0.2*w2;}
}
// carved in one piece and out in the weather for ages: statues, their plinths, old bronze (mt.y below zero). Read in space, not along uv.
// Rain keeps the high places pale and draws dark streaks down from every ledge; soot and moss sit in the folds; lichen in rings; birds
void carved(inout Surf S,float seed,bool bronze,bool gilt){
  vec3 p=vP;float deep=1.0-smoothstep(0.42,0.94,S.ao),up=N.y,off=seed*31.0;vec2 h=vec2(p.x+p.z*0.63,p.z-p.x*0.63);
  float big=ifb(vec2(h.x,p.y*0.8+h.y*0.4)*1.4+off),mid=ifb(vec2(h.x+h.y*0.7,p.y+h.y*0.5)*6.5+off),grit=in2(vec2(h.x+h.y*0.8,p.y-h.y*0.6)*64.0);
  float run=in2(vec2(h.x*4.0+h.y*3.0+mid*0.5,p.y*0.6)+off)*0.6+in2(vec2(h.x*13.0-h.y*9.0+mid,p.y*0.9)+off)*0.4,streak=smoothstep(0.55,0.82,run+(0.5-big)*0.4)*smoothstep(0.75,0.15,up)*smoothstep(-0.95,-0.25,up);
  float foot=smoothstep(0.75,0.0,hg+(mid-0.5)*0.6);
  if(gilt){
    // leaf laid over bronze: rubbed through on the edges of the folds, dull and brown in them, a little green where water stands
    float worn=clamp(deep*0.95+streak*0.5+smoothstep(0.58,0.70,mid*0.7+big*0.35)*0.75,0.0,1.0),gr=smoothstep(0.6,0.9,deep*0.6+streak*0.5+big*0.35);
    S.al=mix(S.al*vec3(0.92,0.86,0.76)*(0.72+0.4*mid),vec3(0.17,0.095,0.045),worn*0.85);S.al=mix(S.al,vec3(0.10,0.19,0.14),gr*0.6);S.ro=mix(0.54+0.14*mid,0.76,max(worn,gr));S.mode=2;
    S.n=normalize(S.n+(vec3(mid,ifb(h*6.5+9.0),big)-0.5)*0.3*det(0.12)+(vec3(grit,in2(h*61.0),big)-0.5)*0.12*det(0.015));return;}
  if(bronze){
    // brown metal rubbed bright on what stands out, green where the wet sits and runs
    float green=clamp(deep*0.9+streak*0.75+smoothstep(0.35,0.9,up)*0.5+smoothstep(0.52,0.72,big)*0.55-smoothstep(0.55,0.35,mid)*0.35,0.0,1.0);green=smoothstep(0.12,0.55,green+0.08);
    vec3 metal=S.al*(0.75+0.5*mid);metal=mix(metal,vec3(0.46,0.29,0.12),smoothstep(0.55,0.75,mid)*(1.0-deep)*(1.0-green)*0.7);
    S.al=mix(metal,vec3(0.12,0.27,0.19)*(0.6+0.8*mid)*(1.0-0.35*deep),green*0.88);S.ro=mix(0.36+0.2*mid,0.8,green);S.mode=2;
    S.n=normalize(S.n+(vec3(mid,ifb(h*6.5+9.0),big)-0.5)*0.22*det(0.12));return;}
  S.al*=(0.84+0.3*big)*(0.9+0.2*mid);S.al*=1.0+(grit-0.5)*0.16*det(0.015);
  S.al=mix(S.al,S.al*vec3(1.08,0.95,0.78),smoothstep(0.45,0.7,big)*0.6);
  S.al*=mix(vec3(1.0),vec3(0.34,0.31,0.27),deep*0.92);S.al*=mix(vec3(1.0),vec3(0.42,0.40,0.36),streak*0.6);
  // lichen: pale gray-green and a little ocher, in patches with a ragged edge
  float li=ifb(vec2(h.x+p.y*0.5,h.y-p.y*0.8)*3.1+off+5.0)+(mid-0.5)*0.35,lm=smoothstep(0.6,0.66,li)*smoothstep(-0.5,0.4,up+0.35)*det(0.4);S.al=mix(S.al,mix(vec3(0.33,0.35,0.24),vec3(0.42,0.29,0.09),smoothstep(0.55,0.62,ifb(h*2.3+21.0)))*(0.75+0.5*mid),lm*0.6);
  S.al=mix(S.al,vec3(0.075,0.105,0.03)*(0.7+0.7*mid),clamp(foot*0.75*smoothstep(0.35,0.6,big+deep*0.4)+deep*smoothstep(0.1,0.7,up)*0.35,0.0,0.85));
  // birds: white on the crown and shoulders, and a run or two down from there
  float bd=smoothstep(0.70,0.76,in2(h*9.0+off)+0.12*mid)*smoothstep(0.55,0.85,up)+smoothstep(0.80,0.86,in2(vec2(h.x*17.0+h.y*13.0,p.y*1.6)+off))*smoothstep(0.7,0.2,abs(up))*0.7;S.al=mix(S.al,vec3(0.72,0.71,0.66),bd*0.6*smoothstep(1.7,2.4,hg)*det(0.06));
  S.n=normalize(S.n+(vec3(mid,ifb(vec2(h.y,p.y)*6.5+13.0),ifb(h*7.0+3.0))-0.5)*0.3*det(0.12)+(vec3(grit,in2(h*61.0),in2(vec2(h.y,p.y)*57.0))-0.5)*0.22*det(0.015));
  S.ro=0.78+0.12*mid;S.f0=0.035;
}
// half-round tiles in courses: covers over pans, each with its own firing
void tiles(inout Surf S,vec2 uv,float seed){
  float x=uv.x/0.30,row=floor(uv.y/0.38+(in2(vec2(uv.x*1.3,seed*9.0))-0.5)*0.10),y=fract(uv.y/0.38+(in2(vec2(uv.x*1.3,seed*9.0))-0.5)*0.10),cx=floor(x),fx=fract(x);
  bool pan=fx>0.58;float s=pan?(fx-0.79)/0.21:(fx-0.29)/0.29,r=sqrt(max(1.0-s*s*0.94,0.03)),k=det(0.22),t=h2(cx*2.0+(pan?1.0:0.0)+seed*53.0,row),t2=h2(row,cx+seed*11.0);
  vec3 base=S.al,c=base*(0.72+0.60*t);if(t2>0.86)c=mix(c,vec3(0.50,0.33,0.17),0.55);else if(t2<0.12)c*=0.55;
  c*=0.86+0.28*ifb(uv*vec2(14.0,9.0)+t*31.0)*det(0.1)+0.14*(1.0-det(0.1));
  float shadow=smoothstep(0.74,0.97,y+(pan?0.0:0.08*s*s));c*=1.0-0.58*shadow;                  // under the course above
  c*=pan?0.55:1.0;c*=1.0-0.30*smoothstep(0.72,1.0,abs(s));c*=1.0+0.22*(1.0-smoothstep(0.02,0.11,y))*(pan?0.3:1.0);
  float row2=h2(row,seed*29.0);S.al=mix(base*(0.66+0.14*in2(uv*0.9+seed*9.0))*(1.0+(row2-0.5)*0.22*det(0.38))*(1.0-0.16*smoothstep(0.6,1.0,y)*det(0.38))*(1.0+0.20*(t-0.5)*det(0.35)),c,k);
  float lich=smoothstep(0.60,0.78,ifb(uv*1.15+seed*13.0)+(in2(uv*19.0)-0.5)*0.12*det(0.06));S.al=mix(S.al,vec3(0.23,0.21,0.11)*(0.8+0.6*t),lich*0.55);
  S.al*=1.0-0.3*smoothstep(0.55,0.8,in2(vec2(uv.x*2.1,uv.y*0.28)+seed*3.0));
  float gu=(pan?0.62:-1.0)*s/r*(pan?0.55:0.75);bumpG(S,vec2(clamp(gu,-1.6,1.6)*k,-0.14*k+((y<0.05?-0.8:0.0))*det(0.08))+grad2(uv*24.0,0.4)*0.18*det(0.05));
  float sx=dot(uSunDir,T)/max(dot(uSunDir,N),0.12);if(pan){float e=fx-0.58;S.sun*=1.0-k*smoothstep(0.0,0.05,(sx<0.0?-sx*0.2-e:-sx*0.2-(0.42-e))+0.02)*0.85;}
  S.ro=0.72+0.2*t;S.ao*=1.0-0.3*k*(pan?1.0:smoothstep(0.75,1.0,abs(s)));
}
void timber(inout Surf S,vec2 uv,float seed,bool flat_){
  vec2 q=flat_?uv.yx:uv;float x=q.x/0.21,i=floor(x),fx=fract(x),t=h2(i,seed*31.0);vec2 p=vec2(q.x,q.y+t*17.0);
  float kn=exp(-60.0*length((vec2(fx-0.5,fract(p.y*0.55)-0.5))*vec2(0.21,1.8))*length((vec2(fx-0.5,fract(p.y*0.55)-0.5))*vec2(0.21,1.8))*6.0)*step(0.55,h2(i,floor(p.y*0.55)));
  float g=in2(vec2(p.x*52.0+in2(p*vec2(3.0,1.2))*3.0+kn*5.0,p.y*2.2)),g2=in2(vec2(p.x*140.0,p.y*6.0));
  S.al*=(0.70+0.6*t*det(0.2)+0.3*(1.0-det(0.2)))*(1.0+(g-0.5)*0.75*det(0.04)+(g2-0.5)*0.35*det(0.015));S.al*=1.0-0.6*kn*det(0.06);
  float d=min(fx,1.0-fx)*0.21,gap=1.0-smoothstep(0.004,0.007+fw,d);S.al*=1.0-0.65*gap*det(0.07);S.al=mix(S.al,vec3(dot(S.al,vec3(0.4)))*vec3(1.05,1.0,0.94),smoothstep(0.45,0.75,ifb(uv*0.8+seed*7.0))*0.6);
  bumpG(S,vec2((d<0.018?sign(0.5-fx)*0.5:0.0)*det(0.05)+(g-0.5)*0.25*det(0.04),0.0));S.ro=0.78;
}
void leadRoof(inout Surf S,vec2 uv,float seed){
  float x=uv.x/0.55+0.5,u=(fract(x)-0.5)*0.55,k=det(0.12),rib=exp(-u*u/0.0007),sh=floor(x);
  float t=h2(sh,floor(uv.y/1.9+h2(sh,3.0))+seed*9.0),pa=ifb(uv*vec2(3.0,0.9)+seed*21.0);S.al*=(0.86+0.28*t*det(0.5))*(0.80+0.4*pa);
  S.al=mix(S.al,vec3(0.36,0.41,0.42),smoothstep(0.55,0.75,ifb(uv*vec2(5.0,1.3)+4.0))*0.45);
  float lap=1.0-smoothstep(0.01,0.02+fw,abs(fract(uv.y/1.9+h2(sh,3.0))-0.5)*1.9);S.al*=1.0-0.35*lap*det(0.15);S.al*=1.0+0.25*rib*k;S.al*=1.0-0.25*exp(-pow(abs(u)-0.04,2.0)/0.0002)*k;
  bumpG(S,vec2(clamp(-u/0.00035*0.03*rib,-1.2,1.2)*k,lap*0.3*det(0.08))+grad2(uv*7.0,0.4)*0.12*det(0.14));S.ro=0.46+0.2*pa;S.f0=0.09;
}
void rock(inout Surf S,float seed,float par){   // par 1: the stone brings its own tide band (aritor-tiderocks.js)
  vec2 p=vec2(vP.x+vP.z*0.8+seed*9.0,vP.y*2.6+in2(vP.xz*0.21)*3.0),q=vec2(vP.x-vP.z*0.9,vP.z*0.7+vP.y);float a=ifb(p*0.45),b=ifb(q*1.7);
  S.al*=par>0.5?0.85+0.3*a:0.55+0.9*a;S.al*=mix(vec3(1.0),vec3(0.55,0.34,0.20),(par>0.5?0.0:smoothstep(0.55,0.2,abs(vP.y-0.3+0.3*(b-0.5)))));S.al*=1.0+(b-0.5)*0.5*det(0.3);S.al=mix(S.al,S.al*vec3(1.2,1.02,0.82),smoothstep(0.5,0.7,in2(p*vec2(0.1,0.9))));
  float cr=abs(in2(q*1.3+a*2.0)-0.5);S.al*=1.0-(par>0.5?0.15:0.5)*(1.0-smoothstep(0.01,0.03+fw,cr))*det(0.1);bumpG(S,grad2(q*2.2,0.4)*0.55*det(0.3)+grad2(p*3.0,0.4)*0.35*det(0.25)+grad2(q*11.0,0.4)*0.25*det(0.08));S.ro=0.88;
}
// shutters, doors: a painted or plain board with battens and louvres
${DGL('dPaint','paint',2)}
vec3 paintOf(float t){return t<0.24?vec3(0.055,0.135,0.115):t<0.44?vec3(0.05,0.11,0.21):t<0.62?vec3(0.20,0.055,0.035):t<0.80?vec3(0.33,0.21,0.075):t<0.90?vec3(0.11,0.16,0.07):vec3(0.14,0.075,0.04);}

#ifdef WINDOWS
// the opening of one window: half width, sill and head, rise of the arched head (0 = flat)
float open_(vec2 p,vec4 o){float sp=o.z-o.w;if(o.w>0.0&&p.y>sp){vec2 e=vec2(p.x,(p.y-sp)*o.x/o.w);return min((1.0-length(e)/o.x)*min(o.x,o.w),p.y-o.y);}return min(o.x-abs(p.x),min(p.y-o.y,o.z-p.y));}
void windows(inout Surf S,vec2 uv,float seed,vec3 Lt,vec3 Vt){
  float bay=vF.x,fh=vF.y,H=vF.z;int kind=int(vF.w+0.5)&7,dk=(int(vF.w+0.5)>>3)-1;float i=floor(uv.x/bay),j=floor(uv.y/fh);vec2 p=vec2(uv.x-(i+0.5)*bay,uv.y-j*fh);
  float sunUp=Lt.z>0.03?1.0:0.0,drop=clamp(Lt.y/max(Lt.z,0.05),0.0,3.5);vec2 lean=Lt.xy/max(Lt.z,0.05);
  vec3 wallAl=S.al,trim=mix(vec3(0.66,0.58,0.45),wallAl*1.25,0.25)*(0.85+0.3*in2(uv*7.0));
  // the poor quarter has no dressed stone: its frames and bands are boards
  bool rough=dk==8;if(rough)trim=mix(vec3(0.135,0.092,0.058),vec3(0.24,0.17,0.11),fract(seed*31.7))*(0.75+0.5*in2(uv*vec2(5.0,9.0)));
  // string courses between floors and a band under the eaves
  if((kind!=4&&!rough&&fract(seed*9.7)<0.75)||kind==3){
    float course=j>0.5&&uv.y<H-0.3?band(p.y,-0.02,0.15):0.0,eave=band(uv.y,H-0.2,H+0.05),m=max(course,eave);
    S.al=mix(S.al,trim,m);S.sun*=1.0-sunUp*max(j<floor(H/fh-0.5)?band(p.y,fh-0.02-0.10*drop,fh-0.02):0.0,band(uv.y,H-0.2-0.12*drop,H-0.2))*det(0.08);
    if(m>0.5)bumpG(S,vec2(0.0,(course>0.5?(p.y>0.10?-0.8:p.y<0.03?0.8:0.0):0.0))*det(0.04));}
  S.ao*=1.0-0.28*smoothstep(H-0.7,H,uv.y);
  if(uv.y>H-0.05||j<0.0)return;
  float face=floor(atan(N.z,N.x)*2.31+8.37),hw_=h2(i+seed*211.0+face*13.0,j+seed*67.0),hb=h2(j+face,i+seed*101.0),hc=h2(i*3.0+j,face+seed*43.0),hl=h2(j*7.0+seed*19.0,i+face*5.0);
  bool ground=j<0.5,door=false,shop=false,bars=false;
  vec4 oW=vec4(min(0.50,bay*0.22),fh*0.29,fh*0.80,0.0);float D=0.22;
  if(kind==1||kind==5)oW=vec4(min(0.48,bay*0.20),fh*0.28,fh*0.80,0.0);
  if(kind==2){oW=vec4(min(0.55,bay*0.24),fh*0.24,fh*0.86,0.0);oW.w=oW.x*0.95;}
  if(kind==3){oW=vec4(min(0.66,bay*0.23),fh*0.16,fh*0.82,0.0);D=0.3;}
  if(kind==4){oW=vec4(0.15,fh*0.34,fh*0.76,0.0);D=0.32;}
  bool grand=kind==3&&fh>4.6;   // the palace and its like: tall lights, round-headed on the first floor
  if(grand){oW=vec4(min(0.98,bay*0.215),fh*0.17,fh*0.77,0.0);D=0.42;if(j>0.5&&j<1.5)oW.w=oW.x;}
  if(ground){
    if(kind==5){shop=h2(i,seed*5.0+face)<0.85;if(shop){oW=vec4(bay*0.5-0.24,0.04,fh*0.80,hc<0.5?min(bay*0.5-0.24,0.7):0.0);D=0.34;}else door=true;}
    else if(h2(i,seed*83.0+face*3.0)<(kind==4?0.45:0.27)){door=true;}
    else if(kind!=3){bars=kind!=4;oW.x*=0.82;oW.y=fh*0.38;oW.z=fh*0.76;oW.w=min(oW.w,oW.x);}
    if(door){oW=vec4(min(kind==4?1.05:0.62,bay*0.5-0.2),-0.05,min(2.55,fh*0.80),0.0);if(kind==2||kind==3||hc<0.45)oW.w=oW.x*0.8;D=0.28;}}
  if(!ground&&kind!=4&&kind!=3){
    // no two houses keep one grid: columns of their own width and place, small attic lights, now and then a floor of arches
    float cw=h2(i+face*3.0,seed*19.0+face),co=h2(face+seed*7.0,i);oW.x*=0.74+0.46*cw;p.x-=(co-0.5)*clamp(bay*0.5-oW.x-0.2,0.0,0.6);
    if(j>floor(H/fh+0.5)-1.5&&fract(seed*11.9)<0.55){oW.y=fh*0.42;oW.z=fh*0.72;oW.x*=0.8;oW.w=0.0;}
    else if(j<1.5&&fract(seed*29.3)<0.4){oW.z=fh*0.87;oW.w=oW.x*0.9;}
    oW.w=min(oW.w,oW.x);}
  if(kind==3){
    // pale pilasters between the bays of the great houses, and a carved frieze of running scrolls under the eaves
    float pl=ground?0.0:band(bay*0.5-abs(p.x),-0.01,0.2),fr_=band(uv.y,H-0.78,H-0.22);
    if(pl>0.0){S.al=mix(S.al,vec3(0.72,0.69,0.62)*(1.0-0.3*box1(abs(fract((bay*0.5-abs(p.x))/0.07)-0.5),0.16)*det(0.05)),pl);S.sun*=1.0-0.5*sunUp*band(bay*0.5-abs(p.x),0.2,0.26)*det(0.08);}
    if(fr_>0.0){vec2 q=vec2(fract(uv.x/0.62)-0.5,(uv.y-H+0.5)/0.62);float rr=length(q),sc=abs(fract(rr*4.2-atan(q.y,q.x)*0.16)-0.5),cut=step(rr,0.44)*smoothstep(0.34,0.16,sc)*det(0.07);
      S.al=mix(S.al,vec3(0.70,0.66,0.57)*(1.0-0.45*cut),fr_);bumpG(S,q*cut*1.6*fr_);}
    wallAl=S.al;}
  bool blank=!ground&&((kind==0||kind==4)&&hb<0.10||kind<3&&h2(i*5.0+face,seed*71.0)<0.09);
  // brackets under the eaves, and between the floors of some a painted band
  if(kind!=4&&kind!=3&&H>5.0&&fract(seed*2.3)>=0.55){float bx=fract(uv.x/0.46)-0.5,yb=H-0.20,m=box1(bx*0.46,0.085)*band(uv.y,yb-0.24,yb),sh_=box1((bx+clamp(lean.x*0.05,-0.12,0.12)/0.46)*0.46,0.095)*band(uv.y,yb-0.24-0.10*drop,yb)*(1.0-m)*sunUp,k=det(0.14);
    S.al=mix(S.al,trim*(0.72+0.5*smoothstep(yb-0.24,yb,uv.y)),m*k);S.sun*=1.0-sh_*k;S.ao*=1.0-0.35*band(uv.y,yb-0.30,yb)*(1.0-m)*k;S.al*=1.0-0.10*band(uv.y,yb-0.24,yb)*(1.0-k);bumpG(S,vec2(bx>0.13?-0.7:bx<-0.13?0.7:0.0,uv.y<yb-0.18?0.9:0.0)*m*k*0.8);}
  if(blank){
    // a blind arch keeps the place of the window that is not there
    if(kind==2){float sd_=open_(p,vec4(oW.xy,oW.z,oW.x));S.al*=1.0-0.16*clamp(sd_/max(fw,0.003),0.0,1.0)*det(0.3);S.al*=1.0+0.2*band(sd_,-0.14,0.0)*det(0.1);}
    return;}
  // ---- what the far view keeps: the share of wall that is window, and which of them are lit ----
  float area=clamp(2.0*oW.x*(oW.z-max(oW.y,0.0))/(bay*fh),0.0,1.0),lit=step(hl,(shop?0.55:door?0.0:0.42)*(0.2+0.8*smoothstep(0.45,0.95,uLit))),far=smoothstep(0.45*oW.x,1.5*oW.x,fw);
  float lampT=clamp(fract(seed*41.3)*0.55+hc*0.55,0.0,1.0),lampK=h2(i,j+hw_*9.0);vec3 warm=mix(vec3(1.0,0.36,0.085),mix(vec3(1.0,0.54,0.18),vec3(1.0,0.74,0.42),smoothstep(0.55,0.95,lampT)),smoothstep(0.05,0.5,lampT))*(0.22+1.35*lampK*lampK)*(kind==4?0.5:1.0);
  float shutW=min(oW.x*0.98,bay*0.5-oW.x-0.04);bool shutters=(kind==1||(kind==5&&!ground)||(kind==0&&fract(seed*3.3)<0.4))&&!ground&&shutW>0.18;
  vec3 paint=dk<0?paintOf(fract(seed*17.3)):dPaint[dk*2+int(fract(seed*17.3)*2.0)];
  Surf W=S;W.em=vec3(0.0);
  // ---- on the wall plane: surround, sill, hood ----
  float sd=open_(p,oW),fsty=fract(seed*7.7),stoneFrame=(kind==3||kind==2||door||shop||(fsty<0.40&&kind!=4))?1.0:kind==4?0.6:0.0;
  if(stoneFrame>0.0&&sd<0.02){float wdt=(grand?0.30:kind==3?0.19:0.13)*stoneFrame,m=band(-sd,-0.01,wdt)*step(0.02,p.y);
    float key=oW.w>0.0||kind==3?1.0:0.0,vou=oW.w>0.0&&p.y>oW.z-oW.w?abs(fract(atan(p.x,p.y-(oW.z-oW.w))*3.2)-0.5):abs(fract(p.y/0.34)-0.5);
    vec3 c=trim*(1.0-0.35*(1.0-smoothstep(0.02,0.04+fw*3.0,0.5-vou))*det(0.06));W.al=mix(W.al,c,m*(0.6+0.4*key));if(m>0.5){vec2 g=vec2(open_(p+vec2(0.01,0.0),oW)-open_(p-vec2(0.01,0.0),oW),open_(p+vec2(0.0,0.01),oW)-open_(p-vec2(0.0,0.01),oW))*50.0;float e=-sd;bumpG(W,g*((e<0.03?0.6:e>wdt-0.03?-0.7:0.0))*det(0.04));W.ro=0.75;}
    W.sun*=1.0-sunUp*band(open_(p-vec2(0.0,-0.05*drop),oW),-wdt-0.001,-wdt+0.001)*det(0.05);}
  else if(!ground&&sd<0.0&&kind!=4){
    if(fsty<0.68){   // a band of paler wash run round the opening, its edge a little unsure of itself
      float m=band(-sd+(in2(uv*9.0)-0.5)*0.012,-0.01,0.155);W.al=mix(W.al,mix(rough?trim:vec3(0.68,0.62,0.50),wallAl,0.18)*(0.9+0.2*in2(uv*5.0)),m*0.88);W.al*=1.0-0.22*band(-sd,0.150,0.166)*det(0.04);}
    else{   // a flat arch of bricks over it, where the plaster has been left off
      float y0=oW.z,fan=p.x/(1.0+0.45*(p.y-y0)),m=band(p.y,y0,y0+0.25)*box1(fan,oW.x+0.10),b=fract(fan/0.082),jn=band(b,0.10,0.90);W.al=mix(W.al,mix(vec3(0.36,0.31,0.23),(rough?trim:vec3(0.33,0.135,0.075))*(0.7+0.6*h2(floor(fan/0.082),j+i)),mix(0.8,jn,det(0.05))),m);W.ao*=1.0-0.2*m*(1.0-jn)*det(0.05);}}
  // on some houses a shelf of stone on two brackets over every window
  if(!ground&&kind<2&&stoneFrame>0.5&&fract(seed*21.3)<0.45){float hy=p.y-oW.z-0.17,hw3=oW.x+0.24,hood=box1(p.x,hw3)*band(hy,0.0,0.11),br=box1(abs(p.x)-oW.x-0.10,0.05)*band(hy,-0.20,0.0);
    W.sun*=1.0-sunUp*box1(p.x+lean.x*0.10,hw3)*band(hy,-0.16*drop,0.0)*(1.0-br)*det(0.09);W.ao*=1.0-0.35*box1(p.x,hw3)*band(hy,-0.22,0.0);W.al=mix(W.al,trim*(hy>0.075?1.15:0.92),max(hood,br*0.9));if(hood>0.5)bumpG(W,vec2(0.0,hy<0.03?0.9:hy>0.08?-0.9:0.0)*det(0.05));}
  if(!ground&&!blank){
    float sw=oW.x+0.14,sill=box1(p.x,sw)*band(p.y,oW.y-0.10,oW.y+0.005),sh=box1(p.x-clamp(-lean.x*0.11,-0.1,0.1),sw)*band(p.y,oW.y-0.10-0.14*drop,oW.y-0.10)*sunUp;
    W.sun*=1.0-sh*det(0.09);W.ao*=1.0-0.3*box1(p.x,sw)*band(p.y,oW.y-0.3,oW.y-0.1);
    W.al*=1.0-0.22*box1(p.x,sw*0.8)*smoothstep(oW.y-1.0,oW.y-0.1,p.y)*step(p.y,oW.y-0.1)*smoothstep(0.35,0.7,in2(vec2(uv.x*13.0,uv.y*1.3)))*det(0.1);   // drip stains
    if(sill>0.0){W.al=mix(W.al,trim*1.08,sill);W.sun=mix(W.sun,S.sun,sill);if(sill>0.5&&p.y>oW.y-0.03)bumpG(W,vec2(0.0,-1.4)*det(0.05));}}
  if(kind==3&&!ground&&!door){float hy=p.y-oW.z-0.16,hwid=oW.x+0.3,ped=mod(i+j,2.0)<0.5?0.22*max(0.0,1.0-abs(p.x)/hwid):0.0,hood=box1(p.x,hwid)*band(hy,0.0,0.09+ped),mould=box1(p.x,hwid)*(band(hy,0.0,0.05)+band(hy,ped+0.04,ped+0.09));
    W.al=mix(W.al,trim*(0.8+0.35*min(mould,1.0)),hood);W.sun*=1.0-sunUp*box1(p.x,hwid)*band(hy,-0.16*drop,0.0)*det(0.09);W.ao*=1.0-0.35*box1(p.x,hwid)*band(hy,-0.2,0.0);}
  // ---- inside the opening: reveal and the recessed pane ----
  float inside=clamp(sd/max(fw,0.002)+0.5,0.0,1.0);
  if(inside>0.0&&fw<oW.x*1.6){
    vec2 slide=Vt.xy/max(Vt.z,0.10);vec2 q=p-slide*D;float sq=open_(q,oW);Surf R=W;R.sun=S.sun;R.ao=S.ao;R.em=vec3(0.0);
    float hit=clamp(sq/max(fw,0.002)+0.5,0.0,1.0);
    if(hit<1.0){   // the side of the hole the eye runs into
      float d=D*clamp(max(sd,0.0)/max(max(sd,0.0)-sq,0.001),0.0,1.0);vec2 r=p-slide*d;vec2 g=vec2(open_(r+vec2(0.012,0.0),oW)-open_(r-vec2(0.012,0.0),oW),open_(r+vec2(0.0,0.012),oW)-open_(r-vec2(0.0,0.012),oW));g=normalize(g+1e-6);
      vec2 s=r+lean*d;R.n=normalize(T*g.x+B*g.y);R.al=(stoneFrame>0.5?trim:wallAl*1.12)*(g.y>0.7?1.1:1.0);R.ro=0.85;R.f0=0.035;
      R.sun*=sunUp*smoothstep(-0.02,0.02+fw,open_(s,oW))*step(0.0,dot(R.n,uSunDir));R.ao*=1.0-0.5*d/D;}
    Surf G=W;G.n=N;G.sun=S.sun*sunUp*smoothstep(-0.012,0.012+fw,open_(q+lean*D,oW));G.ao=S.ao*(0.45+0.55*smoothstep(0.0,0.3,sq));G.em=vec3(0.0);G.f0=0.035;G.ro=0.7;
    float ex=oW.x-abs(q.x),frame=1.0-smoothstep(0.05,0.05+fw,min(ex,sq));
    if(door){   // planked doors with iron straps in a deep frame
      vec3 wood=fract(seed*5.1+hc)<0.55?vec3(0.13,0.07,0.035):paint*0.9;float plank=abs(fract(q.x/0.16)-0.5),strap=band(q.y,0.42,0.50)+band(q.y,1.52,1.60);
      G.al=wood*(0.7+0.6*in2(vec2(q.x*40.0,q.y*2.0)+hw_*9.0)*det(0.04)+0.3*(1.0-det(0.04)));G.al*=1.0-0.6*(1.0-smoothstep(0.01,0.02+fw*4.0,0.5-plank))*det(0.04);G.al*=1.0-0.5*box1(q.x,0.008)*det(0.03);
      if(strap>0.0){G.al=mix(G.al,vec3(0.035,0.032,0.030),min(strap,1.0));G.ro=0.45;G.f0=0.12;}G.al=mix(G.al,vec3(0.45,0.33,0.13),box1(length(q-vec2(0.13,1.05))-0.0,0.045)*det(0.05));
      bumpG(G,vec2((plank>0.46?sign(fract(q.x/0.16)-0.5)*-0.7:0.0)*det(0.03),0.0));G.al=mix(G.al,wood*0.7,frame);}
    else if(shop){   // an open shop: counter, shelves of goods, a lamp within
      float counter=band(q.y,0.0,0.92),shelf=band(fract(q.y/0.52),0.0,0.09)*step(1.0,q.y);vec2 cell=floor(vec2(q.x/0.17+h2(floor(q.y/0.52),hw_),q.y/0.52));
      float item=h2(cell.x+hw_*31.0,cell.y),ih_=fract(q.y/0.52);vec3 goods=paintOf(fract(item*3.7))*(1.0+2.0*step(0.7,item));
      G.al=vec3(0.025,0.018,0.012);G.al=mix(G.al,goods,step(1.0,q.y)*step(ih_,0.25+0.55*h2(cell.y,cell.x))*box1(fract(q.x/0.17+h2(cell.y,hw_))-0.5,0.38)*step(0.3,item)*det(0.12));G.al=mix(G.al,vec3(0.12,0.075,0.04),shelf);
      G.al=mix(G.al,vec3(0.17,0.095,0.045)*(0.75+0.5*in2(vec2(q.x*3.0,q.y*30.0))),counter);G.al*=1.0-0.45*counter*(1.0-smoothstep(0.01,0.03+fw,abs(fract(q.x/0.42)-0.5)*0.42))*det(0.05);
      float top=smoothstep(oW.z-1.1,oW.z-0.2,q.y);G.ao*=mix(1.0,0.45,top*(1.0-counter));G.em=warm*lit*uLit*(1.0-counter)*(0.10+G.al*2.2)*(0.5+0.8*smoothstep(0.9,2.2,q.y));
      // a striped awning cloth hung across the head
      float aw=oW.z-0.42-0.09*abs(sin(q.x*10.0)),cl=clamp((p.y-aw)/max(fw,0.003),0.0,1.0)*step(0.4,hc);if(cl>0.0){R.al=W.al=mix(paint*1.4,vec3(0.6,0.52,0.38),step(0.5,fract(p.x/0.28)));G.al=R.al;G.em*=0.15;G.sun=S.sun;G.ao=S.ao;G.n=normalize(N+B*0.6);R=G;hit=1.0;}}
    else{   // glass, wooden frame, mullions, curtains
      vec3 wood=fract(seed*2.9)<0.5?vec3(0.55,0.50,0.40):paint*1.1+0.02;
      float mw=kind==4?0.0:0.028,mull=max(box1(q.x,mw),kind==3||kind==2?box1(q.y-(oW.z-max(oW.w,oW.x*0.9)),mw):box1(q.y-mix(oW.y,oW.z,0.62),mw*0.8));
      if(kind==3)mull=max(mull,max(box1(q.y-mix(oW.y,oW.z,0.34),0.015),box1(abs(q.x)-oW.x*0.5,0.012)));
      float fr=max(frame,mull)*(kind==4?0.0:1.0);vec2 pane=floor(vec2(q.x/max(oW.x,0.1),q.y*1.7))+vec2(i,j)*7.0;
      G.n=normalize(N+T*(h2(pane.x,pane.y+seed)-0.5)*0.10+B*(h2(pane.y,pane.x)-0.5)*0.10);G.al=vec3(0.012,0.016,0.022);G.ro=0.05;G.f0=0.10;
      float curtain=step(0.35,hb)*smoothstep(0.30,0.34,abs(q.x)/oW.x+0.10*(oW.z-q.y)/(oW.z-oW.y)-0.22),folds=0.65+0.35*sin(q.x*46.0+hw_*9.0+sin(q.y*3.0));
      vec3 cloth=mix(vec3(0.40,0.30,0.18),paintOf(fract(hb*7.0))*1.5,step(0.75,hb))*folds;G.al=mix(G.al,cloth*0.35,curtain);
      vec3 room=warm*uLit*lit*(0.60+0.55*smoothstep(oW.y,oW.z,q.y))*(0.8+0.4*in2(q*5.0+hw_*20.0));G.em=mix(room,room*cloth*1.7,curtain);
      if(bars){float b=max(box1(abs(fract(q.x/0.16+0.5)-0.5)*0.16,0.011),box1(q.y-mix(oW.y,oW.z,0.5),0.012))*det(0.035);G.al=mix(G.al,vec3(0.03),b);G.ro=mix(G.ro,0.5,b);G.em*=1.0-b;G.n=mix(G.n,N,b);}
      if(fr>0.0){G.al=mix(G.al,wood,fr);G.ro=mix(G.ro,0.6,fr);G.f0=mix(G.f0,0.035,fr);G.n=normalize(mix(G.n,N,fr));G.em*=1.0-fr*0.93;}
      if(kind==4){G.al=vec3(0.006);G.f0=0.02;G.ro=0.5;G.em*=0.6;}}
    Surf I=R;I.al=mix(R.al,G.al,hit);I.n=normalize(mix(R.n,G.n,hit));I.em=G.em*hit;I.ro=mix(R.ro,G.ro,hit);I.f0=mix(R.f0,G.f0,hit);I.sun=mix(R.sun,G.sun,hit);I.ao=mix(R.ao,G.ao,hit);
    W.al=mix(W.al,I.al,inside);W.n=normalize(mix(W.n,I.n,inside));W.em=I.em*inside;W.ro=mix(W.ro,I.ro,inside);W.f0=mix(W.f0,I.f0,inside);W.sun=mix(W.sun,I.sun,inside);W.ao=mix(W.ao,I.ao,inside);
  }else if(inside>0.0){W.al=mix(W.al,door?paint*0.6:vec3(0.02,0.025,0.035),inside);W.em=warm*uLit*lit*inside*(door?0.0:0.9);W.ro=mix(W.ro,0.3,inside);}
  // ---- shutters on the wall: thrown open, pushed to, or one of each ----
  if(shutters){
    float st=h2(hw_*37.0,j+i*3.0);bool cl=st>0.82,one=st>0.68&&!cl;
    for(int s=-1;s<=1;s+=2){
      bool shut=cl||(one&&(s<0)==(hb<0.5));float w_=shut?oW.x:shutW,c=shut?float(s)*oW.x*0.5:float(s)*(oW.x+0.02+w_*0.5);if(shut)w_*=0.5;else w_*=0.5;
      vec2 r=p-vec2(c,(oW.y+oW.z)*0.5);float hh=(oW.z-oW.y)*0.5,m=box1(r.x,w_)*box1(r.y,hh);
      if(!shut){float sh=box1(r.x+lean.x*0.07,w_)*box1(r.y+drop*0.07,hh)*(1.0-m)*sunUp;W.sun*=1.0-sh*det(0.06);}
      if(m<=0.0)continue;
      float border=max(1.0-box1(r.x,w_-0.055),max(1.0-box1(r.y,hh-0.07),box1(r.y,0.035))),sl=fract(r.y/0.085);
      vec3 c_=paint*(0.85+0.3*in2(vec2(r.x*30.0,r.y*3.0)+hw_*7.0))*(1.0+0.35*smoothstep(0.55,0.8,ifb(uv*3.0+seed)));
      vec3 lou=c_*mix(0.82,sl<0.3?0.35:0.75+0.45*sl,det(0.07));W.al=mix(W.al,mix(lou,c_,border),m);
      vec2 g=vec2(0.0,(1.0-border)*(sl<0.3?0.0:-0.7)*det(0.07));W.n=normalize(mix(W.n,N-T*g.x-B*g.y+(shut?vec3(0.0):T*float(s)*-0.12),m));W.ro=mix(W.ro,0.55,m);W.f0=mix(W.f0,0.04,m);W.sun=mix(W.sun,S.sun,m);W.ao=mix(W.ao,S.ao*0.95,m);W.em*=1.0-m;}
  }
  // ---- a guard of wrought iron across the foot of some windows, standing a hand off the wall ----
  if(!ground&&!blank&&kind!=4&&h2(i*7.0+seed*3.0,j+face*2.0)<(kind==3?0.0:0.24)&&fw<0.07){
    vec2 q=p+Vt.xy/max(Vt.z,0.2)*0.12;float gw=oW.x+0.09,y0=oW.y-0.02,y1=oW.y+0.50,in_=box1(q.x,gw)*band(q.y,y0,y1),rail=max(band(q.y,y1-0.03,y1),band(q.y,y0+0.03,y0+0.055)),bx=fract(q.x/0.115)-0.5,bar=box1(bx*0.115,0.0085);
    float cy=y0+0.27,sc_=length(vec2((fract(q.x/0.23)-0.5)*0.23,q.y-cy)),scr=box1(sc_-0.075,0.009),iron=in_*max(rail,max(bar,scr));
    vec2 r=p+lean*0.12;float shd=box1(r.x,gw)*band(r.y,y0,y1)*max(band(r.y,y1-0.03,y1),box1((fract(r.x/0.115)-0.5)*0.115,0.0085))*sunUp*(1.0-iron);W.sun*=1.0-0.75*shd*detG(0.035);
    float ik=iron*mix(0.35,1.0,det(0.03));W.al=mix(W.al,vec3(0.030,0.029,0.028),ik);W.em*=1.0-ik;W.ro=mix(W.ro,0.5,ik);W.f0=mix(W.f0,0.08,ik);W.sun=mix(W.sun,S.sun,ik);W.n=normalize(mix(W.n,N,ik));}
  // ---- blend to the average when a window is only a pixel or two ----
  float share=door?area*0.6:area;
  vec3 farAl=mix(wallAl,shutters?mix(vec3(0.03,0.035,0.045),paint,0.5):shop||door?vec3(0.06,0.035,0.02):vec3(0.035,0.040,0.052),clamp(share*(shutters?1.5:1.0),0.0,0.8));
  float each=smoothstep(bay*0.35,bay*0.9,fw);vec3 farEm=uLit*mix(warm*lit*share*1.1,AMBER*0.34*area,each);
  W.al=mix(W.al,farAl,far);W.em=mix(W.em,farEm,far);W.n=normalize(mix(W.n,N,far));W.sun=mix(W.sun,S.sun,far);W.ao=mix(W.ao,S.ao,far);W.ro=mix(W.ro,S.ro,far);W.f0=mix(W.f0,S.f0,far);
  S=W;
}
#endif

// ---- inside the shops, taverns and houses (mt.w = 2*room + shade). No street light, no haze, only that room\'s lamps, so nothing
// shows through a wall. uRoomBox/uRoomAt: the one building whose living things (no mt.w of their own) are indoors.
${ROOM_BOX}
float roomOf(){return vM.w>1.5?floor(vM.w*0.5):roomAt(vP);}
${ROOM_LIGHT}
vec3 indoor(Surf S,Cell C,float room){
  vec3 spec=S.mode==2?S.al*1.1:vec3(S.f0*0.55);
  vec3 c=roomLight(C,vP,S.n,N,V,S.al,S.ro,spec,S.ao,room,vM.w<1.5);
  return c+S.em+(S.mode==2?S.al*(0.06+0.08*(1.0-uLit)):vec3(0.0));
}
#ifdef INDOORS
// ---- indoor surfaces: fewer noise calls than the weathered ones outside, detail fading by footprint so nothing crawls ----
// floors: q in the room\'s frame (x across, y in from the front), wear 0..1 where feet go
void planks(inout Surf S,vec2 q,float seed,float wear){
  float x=q.x/0.19+0.22*sin(q.x*7.3+seed*40.0),i=floor(x),fx=fract(x),t0=h2(i,seed*31.0),L=(q.y+t0*7.0)/1.9,j=floor(L),t=h2(i+j*17.0,seed*13.0),k=det(0.19);
  S.al*=mix(1.0,0.66+0.68*t,k)*mix(vec3(1.0),mix(vec3(1.08,0.98,0.90),vec3(0.93,1.0,1.05),h2(j,i)),k);
  float g=in2(vec2(x*7.0+t*31.0,q.y*1.7+t*19.0));S.al*=1.0+(g-0.5)*0.34*det(0.07)+sin(x*38.0+g*14.0)*0.11*det(0.02);
  float ex=min(fx,1.0-fx)*0.19,ey=min(fract(L),1.0-fract(L))*1.9,gap=1.0-smoothstep(0.0025,0.0045+fw,min(ex,ey));
  S.al*=1.0-0.68*gap*det(0.05)-0.05*(1.0-det(0.05));
#ifdef FINE
  vec2 nh=vec2((abs(fx-0.5)-0.30)*0.19,ey-0.055);S.al*=1.0-0.7*smoothstep(0.011,0.005,length(nh))*det(0.014);
#endif
  S.al=mix(S.al,S.al*1.35+vec3(0.022,0.017,0.011),wear*(0.55+0.45*g));S.ro=0.62-0.2*wear;bumpG(S,vec2(ex<0.012?sign(0.5-fx)*0.4*det(0.03):0.0,0.0));
}
void flags(inout Surf S,vec2 q,float seed,float wear,bool tile){
  vec2 dir=vec2(0.0),id;float d;
  if(tile){vec2 c=q/0.27,f=fract(c),e=min(f,1.0-f)*0.27;id=floor(c);d=min(e.x,e.y);}
  else{float row=floor(q.y/0.56),w=0.42+0.4*h2(row,seed*5.0),x=(q.x+h2(row,seed)*3.0)/w;id=vec2(floor(x),row);vec2 f=vec2(fract(x),fract(q.y/0.56)),e=min(f,1.0-f)*vec2(w,0.56);
    d=min(e.x,e.y);dir=e.x<e.y?vec2(sign(0.5-f.x),0.0):vec2(0.0,sign(0.5-f.y));}
  float m=in2(q*3.1+seed*9.0),t=h2(id.x+seed*7.0,id.y),k=det(0.27);d+=(m-0.5)*0.012*det(0.05);
  S.al*=mix(1.0,0.74+0.52*t,k)*(0.84+0.32*m)*mix(vec3(1.0),vec3(1.07,0.99,0.90),h2(id.y,id.x)*k);
  float j=1.0-smoothstep(0.004,0.008+fw,d);S.al=mix(S.al,vec3(0.10,0.080,0.055),j*0.75*det(0.07));
  S.al=mix(S.al,S.al*1.28+0.015,wear*(0.5+m*0.5));S.al*=1.0+(in2(q*19.0)-0.5)*0.22*det(0.05);
  bumpG(S,dir*(d<0.022?-0.35:0.0)*det(0.05));S.ro=(tile?0.45:0.74)-0.22*wear+0.2*j;S.f0=0.035;
}
vec2 cr_q=vec2(0.0);vec4 cr_box=vec4(0.0);
void indoorPlaster(inout Surf S,vec2 p,float seed,float h,float ny){
  p+=seed*vec2(37.0,91.0);float a=in2(p*0.62);
  vec2 q=vec2(p.x*2.7+a*3.4,p.y*3.6+in2(p*1.6)*3.0);float tr=in2(q),tr2=in2(q+vec2(0.22,0.30));
  S.al*=0.84+0.32*a;S.al*=1.0+(tr-tr2)*0.08*det(0.14)+(smoothstep(0.35,0.65,tr)-0.5)*0.09*det(0.3);S.al*=mix(vec3(1.0),vec3(1.05,0.985,0.91),smoothstep(0.45,0.75,tr2)*0.6);
  S.al*=1.0+(in2(p*34.0)-0.5)*0.11*det(0.03);S.ro=0.9;
  if(abs(ny)>0.5)return;
  // scuffs at hand and chair height, damp creeping up from the floor
  float sc=smoothstep(0.55,0.85,in2(p*vec2(1.7,5.5)+4.0))*smoothstep(1.3,0.5,h);S.al*=1.0-0.16*sc;
  float damp=smoothstep(0.62,0.04,h+(a-0.5)*0.55+(tr-0.5)*0.22);S.al*=mix(vec3(1.0),vec3(0.62,0.60,0.52),damp*0.8);S.ro-=0.2*damp;
  // years of hearth smoke under the ceiling, a coat of wash that stopped short of the last one, and mends in a newer plaster
  float smoke=smoothstep(1.7,3.0,h+(a-0.5)*1.1+(tr-0.5)*0.35);S.al*=mix(vec3(1.0),vec3(0.60,0.52,0.43),smoke*0.62);
  {float co=in2(vec2(p.x*0.42+3.0,p.y*0.75+9.0))+(tr-0.5)*0.12,e=smoothstep(0.55,0.56+fw,co);S.al*=mix(1.0,1.13,e*(1.0-smoke));S.al*=1.0-0.16*band(co,0.543,0.556)*det(0.03);
    vec2 mc=vec2(1.9,1.5),mi=floor(p/mc),mf=(fract(p/mc)-0.5)*mc;float mr=h2(mi.x+seed*23.0,mi.y);if(mr>0.76){vec2 c0=(vec2(h2(mi.y,mi.x),h2(mi.x+7.0,mi.y))-0.5)*0.7;float d=length((mf-c0)*vec2(1.0,1.4))-0.16-0.18*fract(mr*17.0)+(in2(p*6.0)-0.5)*0.16,m=1.0-smoothstep(0.0,0.012+fw,d);S.al=mix(S.al,vec3(dot(S.al,vec3(0.36)))*vec3(1.08,1.0,0.86)*(0.88+0.24*in2(p*21.0)),m*0.40);S.al*=1.0-0.08*band(d,-0.012,0.012)*det(0.04);}}
  // short hairlines, rare, only by a room's corners or above its openings; in poor houses a patch fallen to the brick
  float poor=step(fract(seed*3.9),0.45);
  {vec2 cs=vec2(0.55,0.6),id=floor(p/cs),f=(fract(p/cs)-0.5)*cs;float r=h2(id.x,id.y+seed*17.0);
    if(r>0.80-0.1*poor){float a=1.0+(h2(id.y,id.x)-0.5)*1.3;vec2 d=vec2(cos(a),sin(a)),l=vec2(dot(f,d),dot(f,vec2(-d.y,d.x)));
      l.y+=(in2(vec2(l.x*24.0,r*40.0))-0.5)*0.022;float len=0.07+0.13*h2(id.x+3.0,id.y),taper=smoothstep(len,len*0.3,abs(l.x));
      float line=(1.0-smoothstep(0.0012*taper,0.0012*taper+0.0012+fw,abs(l.y)))*taper*det(0.02),near=smoothstep(1.85,2.15,h);
      if(cr_box.x<cr_box.y){float cd=max(min(cr_q.x-cr_box.x,cr_box.y-cr_q.x),min(cr_q.y-cr_box.z,cr_box.w-cr_q.y));near=max(near,smoothstep(0.75,0.35,cd));}
      S.al*=1.0-0.38*line*near;}}
  if(poor>0.5){float pn=in2(p*0.55+17.0)+(tr-0.5)*0.10+(tr2-0.5)*0.06,pl=0.855+0.12*smoothstep(0.35,0.9,h),m=smoothstep(pl,pl+0.005+fw*0.2,pn);
    S.al*=1.0+0.2*smoothstep(pl-0.03,pl,pn)*(1.0-m)*det(0.1);
    if(m>0.0){vec2 dir,id;float d=blocks(p,0.085,0.24,seed,dir,id);vec3 c=vec3(0.28,0.11,0.06)*(0.7+0.6*h2(id.x,id.y));c=mix(c,vec3(0.34,0.28,0.20),(1.0-smoothstep(0.004,0.009+fw,d))*det(0.05));
      S.al=mix(S.al,c*(1.0-0.35*smoothstep(pl+0.04,pl+0.005,pn)),m);}}
}
// boards: paneling on walls, boards overhead and on furniture
void boards(inout Surf S,vec2 uv,float seed){
  float x=uv.x/0.16,i=floor(x),fx=fract(x),t=h2(i,seed*31.0),g=in2(vec2(x*6.0+t*23.0,uv.y*2.1+t*17.0));
  S.al*=mix(1.0,0.76+0.48*t,det(0.16))*(1.0+(g-0.5)*0.42*det(0.06)+sin(x*44.0+g*16.0)*0.13*det(0.015));
  float d=min(fx,1.0-fx)*0.16;S.al*=1.0-0.55*(1.0-smoothstep(0.002,0.004+fw,d))*det(0.05);
  bumpG(S,vec2(d<0.014?sign(0.5-fx)*0.45*det(0.035):0.0,0.0));S.ro=0.55+0.2*g;S.f0=0.04;
}
// rugs: a woven field of medallions, a border of teeth; flat cloth elsewhere: weave, stripes at the hem
void weave(inout Surf S,vec2 uv,float seed,bool rug){
  float px=fw*700.0,w=sin(uv.x*700.0)*sin(uv.y*640.0)*(1.0-smoothstep(0.5,1.2,px));S.al*=1.0+0.16*w;
  S.al*=0.86+0.28*in2(uv*vec2(23.0,3.0)+seed*7.0)*det(0.05)+0.14*(1.0-det(0.05));S.al*=0.9+0.2*in2(uv*1.7+seed*3.0);
  vec3 alt=mix(S.al.gbr,vec3(dot(S.al,vec3(0.333))),0.7)*0.7+vec3(0.15,0.11,0.06);
  if(rug){vec2 c=abs(fract(uv/0.34)-0.5);float m=c.x+c.y,dia=smoothstep(0.02,-0.02,abs(m-0.34)-0.055)+smoothstep(0.13,0.09,m);
    float edge=step(min(uv.x,uv.y),0.09),teeth=step(abs(fract((uv.x+uv.y)/0.09)-0.5),0.25)*edge;
    S.al=mix(S.al,alt,min(dia,1.0)*0.75*det(0.06));S.al=mix(S.al,alt*1.2,teeth*det(0.035));S.al=mix(S.al,(S.al+alt)*0.5,(1.0-det(0.06))*0.3);}
  else{float st=smoothstep(0.02,0.012,abs(fract(uv.y/0.62)-0.2)*0.62)+smoothstep(0.012,0.006,abs(fract(uv.y/0.62)-0.29)*0.62);S.al=mix(S.al,alt,min(st,1.0)*0.6*det(0.04));bumpG(S,vec2(sin(uv.x*14.0+in2(uv*2.0)*3.0)*0.22*det(0.2),0.0));}
  S.ro=0.94;S.f0=0.02;S.mode=0;
}
// everything indoors that has a look of its own; false leaves it to surface()
bool indoorSurface(inout Surf S,vec2 uv,float seed,int id,float par,Cell C){
  float h=C.b>=0?vP.y-uBld[C.b].y:hg-0.3;bool floor_=N.y>0.7&&h<0.09;vec2 q=C.b>=0?C.q:uv;
  if(floor_){
    // the worn way: from the door into the room, and round its middle
    float wear=0.0;
    if(C.b>=0){vec4 R=uBldR[C.b];float zc=(C.box.z+C.box.w)*0.5,xc=(C.box.x+C.box.y)*0.5;
      float a=C.q.x-mix(R.z,xc,smoothstep(R.w,zc,C.q.y))-0.22*sin(C.q.y*1.7+seed*9.0);wear=exp(-a*a/0.28)*smoothstep(zc+1.6,zc-0.3,C.q.y);
      wear=max(wear,0.55*exp(-dot(C.q-vec2(xc,zc),C.q-vec2(xc,zc))/1.6));wear*=smoothstep(0.3,0.7,in2(C.q*1.9+7.0))*0.7+0.45;}
    if(id==4){planks(S,q,seed,wear);return true;}
    if(id==1){flags(S,q,seed,wear,vC.r>vC.g*1.7);return true;}
    if(id==6){weave(S,uv,seed,true);return true;}
    if(id==15&&par>0.5){float a=in2(q*1.7+seed*9.0),b=in2(q*21.0);S.al*=0.88+0.2*a;S.al*=1.0+(b-0.5)*0.16*det(0.05);S.ro=0.30+0.22*a;S.f0=0.045;return true;}   // little glazed stones (a mosaic)
    if(id==15){float a=in2(q*2.3+seed*9.0),b=in2(q*13.0);S.al*=0.72+0.56*a;S.al*=1.0+(b-0.5)*0.4*det(0.08);S.al=mix(S.al,S.al*1.45,wear);S.ro=0.95-0.25*wear;S.f0=0.02;
      // trodden earth: a few flat stones sunk in it, cracks where it dried, straw and crumbs
      {vec2 fc=q/vec2(0.74,0.62),fi=floor(fc),ff=fract(fc)-0.5;float fr=h2(fi.x+seed*31.0,fi.y);if(fr>0.60){vec2 sz=vec2(0.30,0.33)*(0.75+0.35*h2(fi.y,fi.x)),e=abs(ff+(in2(q*5.0+fi)-0.5)*0.10)-sz;float d=max(max(e.x,e.y),(e.x+e.y)*0.7+0.09)*0.66,m=1.0-smoothstep(-0.004,0.006+fw,d);
        S.al=mix(S.al,vec3(0.235,0.20,0.155)*(0.72+0.55*fract(fr*37.0))*(0.8+0.4*in2(q*17.0)),m*0.85);S.al*=1.0-0.4*band(d,-0.004,0.026)*det(0.04);S.ro=mix(S.ro,0.66,m);}}
      {float cr=abs(in2(q*2.1+vec2(in2(q*5.3),in2(q*5.3+9.0))*0.6+3.0)-0.5);S.al*=1.0-0.35*(1.0-smoothstep(0.004,0.012+fw*2.0,cr))*det(0.03)*(1.0-wear);}
      for(int n=0;n<2;n++){vec2 g=q*(n==0?7.0:11.0)+float(n)*5.0,gi=floor(g),gf=fract(g)-0.5;float r1=h2(gi.x+seed*7.0,gi.y);if(r1>0.72){float an=r1*61.0;vec2 dv=vec2(cos(an),sin(an));float al_=dot(gf,dv),ac=dot(gf,vec2(-dv.y,dv.x))+al_*al_*0.25,st=(1.0-smoothstep(0.018,0.03+fw*9.0,abs(ac)))*step(abs(al_),0.36);S.al=mix(S.al,vec3(0.42,0.31,0.13)*(0.6+0.6*fract(r1*91.0)),st*0.8*det(0.02));}}
      return true;}
    return false;
  }
  if(id==0){if(C.b>=0){cr_q=C.q;cr_box=C.box;}indoorPlaster(S,uv,seed,h,N.y);return true;}
  if(id==4){boards(S,abs(N.y)>0.5&&C.b>=0?q:uv,seed);return true;}
  if(id==6){weave(S,uv,seed,false);return true;}
  if(id==15){float a=in2(uv*9.0+vP.y*4.0+seed*9.0);S.al*=0.84+0.32*a;S.al*=1.0+(in2(uv*47.0)-0.5)*0.16*det(0.03);S.ro=0.24+0.2*a;S.f0=0.055;return true;}   // glaze and paint
  return false;
}
#endif
Surf surface(vec3 Vt,vec3 Lt,bool inside,Cell C){
  int id=int(vM.x+0.5);float par=vM.y,seed=vM.z;vec2 uv=vUv;bool upright=abs(N.y)<0.5;
  Surf S=Surf(vC,N,vec3(0.0),0.7,0.035,vM.w>1.5?mod(vM.w,2.0):vM.w,1.0,0);
#ifdef INDOORS
  if(inside&&indoorSurface(S,uv,seed,id,par,C))return S;
#endif
  if(par<0.0&&(id==1||id==2||id==5||id==13))carved(S,seed,id==13,id==5);
  else if(id==0)plaster(S,uv,seed,upright);
  else if(id==1)ashlar(S,uv,seed);
  else if(id==2)marble(S,uv,seed,par);
  else if(id==3)tiles(S,uv,seed);
  else if(id==4)timber(S,uv,seed,par>0.5);
  else if(id==5){float t=smoothstep(0.45,0.8,ifb(uv*2.3+seed*9.0+vP.y*0.7));S.al=mix(S.al,S.al*vec3(0.45,0.52,0.45),t*0.55);S.ro=mix(0.24,0.52,t)+(in2(uv*40.0)-0.5)*0.1*det(0.03);
    float sm=1.0-smoothstep(0.003,0.006+fw,abs(fract(uv.y/0.6)-0.5)*0.6);S.al*=1.0-0.35*sm*det(0.05);bumpG(S,grad2(uv*9.0,0.4)*0.10*det(0.1));S.mode=2;}
  else if(id==6){float wv=sin(uv.x*900.0)*sin(uv.y*820.0),px=max(fwidth(uv.x),fwidth(uv.y))*900.0;S.al*=1.0+0.12*wv*(1.0-smoothstep(0.5,1.3,px));/* gone before it can beat against the pixels */S.al*=0.84+0.32*ifb(uv*vec2(2.2,0.7)+seed*17.0);S.al*=1.0+(in2(uv*vec2(60.0,6.0))-0.5)*0.2*det(0.03);bumpG(S,grad2(uv*vec2(4.0,1.2)+seed*5.0,0.4)*0.25*det(0.3));S.ro=0.92;S.mode=1;}
  else if(id==7){vec2 c=floor(uv*1.4);S.al=S.al*0.6+0.004;S.ro=0.04;S.f0=0.14;S.n=normalize(N+T*(h2(c.x,c.y)-0.5)*0.07+B*(h2(c.y,c.x)-0.5)*0.07);S.em=AMBER*uLit*par*(0.5+h2(c.x,c.y+seed*9.0));
    // a window seen from indoors: the day outside, or the dark
    if(par<0.0){S.al=vec3(0.015);S.f0=0.02;
      // across the street: sky over uneven roofs, a sunlit wall with a dark window or two below (uv runs from the sill up)
      vec3 sky=skyLight(vec3(0.0,1.0,0.0));float bx=floor(uv.x/0.37+seed*7.0),roof=0.36+0.30*h2(bx,seed*5.0),v=uv.y;
      vec3 up=mix(sky*1.45+vec3(0.20,0.18,0.14),sky*1.05+vec3(0.02,0.05,0.10),smoothstep(0.35,1.15,v));
      vec3 lum=sky*0.45+vec3(0.20,0.17,0.12),wall=mix(vec3(0.95,0.72,0.46),vec3(0.72,0.55,0.40),h2(bx,3.0))*lum;
      vec2 wq=vec2(fract(uv.x/0.19),fract(v/0.24));wall*=1.0-0.6*step(0.3,wq.x)*step(wq.x,0.68)*step(0.3,wq.y)*step(wq.y,0.75)*step(0.45,h2(floor(uv.x/0.19),floor(v/0.24)+seed));
      wall=mix(wall,vec3(0.55,0.24,0.13)*lum,step(roof-0.07,v));wall*=0.7+0.3*smoothstep(0.0,0.3,v);
      vec3 day=mix(wall,up,smoothstep(roof-0.006,roof+0.006,v));S.em=mix(day,vec3(0.008,0.011,0.024),uLit)*(0.92+0.08*h2(c.x,c.y));}}
  else if(id==8&&par<0.0){   // cut faddras tiles and jewels: their own color, lit from within after dark
    float t=ifb(vP.xz*3.0+vP.y*2.0+seed*9.0);S.al*=0.55*(0.8+0.4*t);S.ro=0.24;S.f0=0.05;S.em=vC*(-par)*(0.06+uGlowK*(0.8+0.25*sin(uTime*1.3+seed*40.0))*(0.7+0.6*t));}
  else if(id==8){   // faddras: red-hot metal seen through a glass cube; mt.y is the cube's edge when its faces start uv at a corner
    float core;vec2 q=uv;if(par>0.0){q=uv-par*0.5-Vt.xy/max(Vt.z,0.25)*par*0.42;core=smoothstep(0.40,0.22,max(abs(q.x),abs(q.y))/par+(in2(q*46.0/max(par,0.05)*0.3+seed*9.0)-0.5)*0.16);}else core=pow(max(dot(N,V),0.0),2.0);
    float heat=in2(q*26.0+vec2(uTime*0.35,seed*9.0))*0.6+in2(q*71.0-uTime*0.23)*0.4;vec3 hot=mix(vec3(0.75,0.035,0.008),vec3(1.0,0.30,0.055),core*smoothstep(0.35,0.75,heat));
    float flick=0.93+0.07*sin(uTime*3.1+seed*40.0)*sin(uTime*7.3+seed*11.0);S.em=hot*(0.18+core*(0.55+1.1*heat))*(1.0+2.2*uGlowK)*flick*(vC.r*0.8+0.2);
    S.al=vec3(0.02,0.008,0.006);S.ro=0.05;S.f0=0.08;if(par>0.0){float e=min(min(uv.x,par-uv.x),min(uv.y,par-uv.y));float rim=1.0-smoothstep(0.012,0.016+fw,e);S.al=mix(S.al,vec3(0.30,0.22,0.10),rim*det(0.05));S.em*=1.0-0.85*rim*det(0.05);}}
  else if(id==9){   // water: still pools ripple, wiverwells (mt.y) circle for ever
    vec2 g;if(par<0.0){   // falling water: white streaks running down (+v)
      float a=in2(vec2(uv.x*5.0+seed*9.0,uv.y*0.9-uTime*3.1)),b=in2(vec2(uv.x*15.0,uv.y*2.4-uTime*7.0)+in2(uv*2.0)*2.0),s=smoothstep(0.3,0.8,a*0.6+mix(0.5,b,det(0.07))*0.4);
      S.al=mix(vec3(0.05,0.14,0.17),vec3(0.82,0.88,0.9),s);S.ro=0.3;S.mode=1;}
    else{if(par>0.0){float r=length(uv),a=atan(uv.y,uv.x),ph=a*5.0+r*11.0-uTime*3.4*par,ph2=a*9.0-r*19.0-uTime*5.1*par;vec2 er=uv/max(r,0.02),ea=vec2(-er.y,er.x);g=(er*(cos(ph)*11.0-cos(ph2)*9.0)+ea*(cos(ph)*5.0+cos(ph2)*4.0)/max(r,0.15))*0.0042*smoothstep(0.05,0.3,r);
      S.al+=vec3(0.10,0.16,0.18)*smoothstep(0.7,1.0,sin(ph+in2(uv*3.0)*3.0))*0.6*det(0.1);}
    else g=grad2(uv*2.1+vec2(uTime*0.35,uTime*0.21),0.35)*0.09+grad2(uv*5.3-vec2(uTime*0.4,-uTime*0.3),0.35)*0.06;
    bumpG(S,g*det(0.25));S.ro=0.03+0.2*(1.0-det(0.25));S.f0=0.03;}}
  else if(id==10){vec3 q=vP*7.0;float a=in2(q.xz+q.y*0.73+seed*9.0),b=in2(q.xy*2.7+q.z*1.9);S.al*=mix(1.0,0.35+1.3*a*(0.5+b),det(0.14));S.al*=mix(vec3(1.0),vec3(1.35,1.15,0.6),smoothstep(0.6,0.8,in2(vP.xz*1.3+vP.y+seed))*0.7);
    S.n=normalize(S.n+(vec3(in2(q.yz*1.9),in2(q.zx*1.9+4.0),in2(q.xy*1.9+9.0))-0.5)*1.5*det(0.14));S.ro=0.55;S.mode=1;}
  else if(id==11)leadRoof(S,uv,seed);
  else if(id==12&&par<-2.5){   // a farm island's mat (isle-view.js): uv is meters on the island, vC how much of a field, trodden, of the edge
    vec2 q=uv;float far1=det(0.25),a=ifb(q*0.32+seed*9.0),b=in2(q*2.3+seed*5.0),c=in2(q*vec2(41.0,37.0)+b*3.0),m=ifb(q*1.15+7.0);
    // roots: three layers of strands that cross, each rounded and lying over the next
    float hi=0.0;vec2 gr=vec2(0.0);float dark=1.0;
    for(int i=0;i<3;i++){float an=float(i)*1.05+0.35,k=i==0?0.62:i==1?0.95:1.7;vec2 d=vec2(cos(an),sin(an)),t=vec2(-d.y,d.x);float w=dot(q,t)*k+0.55*sin(dot(q,d)*0.9+float(i)*2.0)+1.5*in2(q*0.45+float(i)*7.0),l=fract(w)-0.5,r=1.0-smoothstep(0.10,0.30,abs(l)),on=smoothstep(0.35,0.6,in2(vec2(floor(w)*3.7,dot(q,d)*0.35)));
      r*=on;if(r>hi*0.9){hi=max(hi,r);gr=t*l*r*6.0;dark=0.75+0.5*in2(vec2(floor(w)*7.1,float(i)));}}
    vec3 bark=vec3(0.115,0.072,0.040)*dark*(0.7+0.6*b),peat=vec3(0.050,0.036,0.022)*(0.6+0.8*b),moss=vec3(0.060,0.112,0.022)*(0.55+0.95*c*b+0.35*a)*mix(vec3(1.0),vec3(1.6,1.25,0.7),smoothstep(0.5,0.75,m));
    float green=smoothstep(0.30,0.52,a*0.55+m*0.45+(c-0.5)*0.12*det(0.04)-vC.b*0.35-hi*0.12);
    vec3 al=mix(mix(peat,bark,hi),moss,green*0.92);vec3 bump=vec3(gr.x,0.0,gr.y)*far1*(1.0-green*0.6);
    // rows: turned earth between the stalks, wet in the furrow, leaves fallen under the plants
    vec2 g=q/17.0;ivec2 pl=ivec2(floor(g));float across=((pl.x+pl.y)&1)==1?fract(g.x)*17.0-8.5:fract(g.y)*17.0-8.5,ro=fract(across/2.3)-0.5,ridge=0.5+0.5*cos((ro+0.0)*6.2832),inrow=step(abs(across),8.05);
    vec3 soil=mix(vec3(0.062,0.040,0.024),vec3(0.115,0.078,0.046),ridge)*(0.65+0.6*b)*(0.85+0.3*c*det(0.04));soil=mix(soil,vec3(0.070,0.135,0.028)*(0.6+0.8*b),smoothstep(0.55,0.95,ridge)*0.75);
    float f=smoothstep(0.35,0.7,vC.r+(b-0.5)*0.25)*inrow;al=mix(al,soil,f);
    // trodden: pressed earth and straw
    float tr=smoothstep(0.25,0.75,vC.g+(b-0.5)*0.3);vec3 straw=vec3(0.165,0.122,0.070)*(0.6+0.55*b)*(0.75+0.5*in2(vec2(dot(q,vec2(9.0,3.0)),dot(q,vec2(-14.0,40.0)))));al=mix(al,straw,tr*0.85);bump*=(1.0-f)*(1.0-tr*0.8);
    S.al=al*(1.0-0.35*vC.b);S.n=normalize(S.n+bump*0.55+(vec3(in2(q*11.0),in2(q*11.0+5.0),in2(q*11.0+9.0))-0.5)*0.75*det(0.09));S.ro=mix(0.96,0.6,(1.0-green)*(1.0-hi)*(1.0-tr)*0.5);S.f0=0.018;}
  else if(id==12&&par<-0.5){   // turf and earth laid by hand (mt.y -1 sods, -2 bare soil): clods, roots and thin grass over it, never a shine
    vec2 q=vP.xz+vP.y*vec2(0.31,0.47);float a=ifb(q*2.1+seed*9.0),b=in2(q*9.0+seed*5.0),c=in2(q*vec2(61.0,47.0)+b*3.0),e=ifb(q*5.3+41.0);vec3 soil=vec3(0.150,0.108,0.070)*(0.55+0.75*b)*(0.8+0.4*c*det(0.03));
    float g=par<-1.5?smoothstep(0.74,0.86,a*0.6+e*0.5)*0.6:smoothstep(0.34,0.56,a*0.55+e*0.45+(c-0.5)*0.16*det(0.03)+(N.y-0.75)*0.35);
    vec3 blade=S.al*(0.45+0.95*c*b+0.35*a)*mix(vec3(1.0),vec3(1.55,1.28,0.72),smoothstep(0.55,0.8,e));
    S.al=mix(soil,blade,g);S.n=normalize(S.n+(vec3(in2(q*13.0),in2(q*13.0+5.0),in2(q*13.0+9.0))-0.5)*mix(1.1,0.8,g)*det(0.08));S.ro=0.97;S.f0=0.015;}
  else if(id==12)rock(S,seed,par);
  else if(id==13){float t=ifb(uv*3.0+vP.y+seed*7.0);S.al*=0.8+0.4*t;S.al=mix(S.al,vec3(0.45,0.30,0.55),pow(1.0-max(dot(N,V),0.0),2.0)*0.6);S.al*=1.0+0.25*sin(uv.x*18.0+t*9.0-uTime*0.4)*det(0.15);S.ro=0.20+0.2*t;S.mode=2;}
  else if(id==14&&par>0.5){S.al*=0.95+0.1*ifb(uv*40.0+seed*9.0);S.ro=par<1.5?0.56:0.6;if(par>1.5)bumpG(S,grad2(uv*vec2(260.0,40.0),0.4)*0.3*det(0.012));}
  else if(id==14){S.al*=0.82+0.36*ifb(uv*9.0+vP.y*3.0+seed*9.0);S.al*=1.0+(in2(uv*90.0)-0.5)*0.2*det(0.015);bumpG(S,grad2(uv*55.0,0.4)*0.2*det(0.02));S.ro=0.66;}
  else if(id==16){   // lettering from the sign atlas (signs.js): uv is atlas coordinates, mt.y 1 is gilt or enamel
    vec4 t=texture(uSign,uv);vec2 q=vec2(vP.x+vP.z,vP.y);S.al=mix(S.al,t.rgb,t.a)*(0.80+0.40*ifb(q*2.3+seed*9.0));S.al*=1.0+(in2(q*40.0)-0.5)*0.2*det(0.02);S.ro=par>0.5?0.42:0.7;S.f0=par>0.5?0.07:0.03;
    if(par>0.7&&par<0.9){S.ro=0.6;S.f0=0.03;S.em=S.al*vec3(1.0,0.76,0.52)*0.09*uLit;}   // a hanging board: some lamp or window always finds it after dark
    if(par>1.5){S.ro=0.85;S.f0=0.02;S.em=S.al*vec3(1.0,0.82,0.62)*(0.06+0.34*uLit);}}   // a paper to be read: it keeps a little lamplight
  else if(id==17){   // stained glass (sacred.js): the day behind it, or a lamp-lit nave seen from the dark street; mt.y how bright
    vec3 t=texture(uGlass,uv).rgb*vC;float lead=smoothstep(0.03,0.10,max(t.r,max(t.g,t.b))),rough=in2(uv*vec2(420.0,300.0));vec3 sky=skyLight(vec3(0.0,1.0,0.0));S.ro=0.12;S.f0=0.06*lead;
    S.n=normalize(N+T*(rough-0.5)*0.10+B*(in2(uv*vec2(300.0,420.0)+9.0)-0.5)*0.10);
    if(inside){float th=max(dot(uSunDir,-N),0.0);S.al=t*0.25;S.em=t*par*mix(sky*1.7+uSunCol*(0.10+0.34*smoothstep(0.0,0.5,th)),vec3(0.012,0.016,0.035),uLit)*(0.88+0.24*rough);}
    else{S.al=t*0.16+0.004;S.em=t*par*vec3(1.0,0.72,0.42)*(0.012+0.62*uLit)*(0.85+0.3*rough);}}
  else if(id==18){   // the painted vaults and carved reliefs (sacred.js). mt.y 0 paint and gold leaf, 1 a relief cut in the stone of vC, 2 a picture made of light
    vec3 t=texture(uMural,uv).rgb;
    if(par>1.5){S.al=t*0.1;S.em=t*vC*(0.93+0.07*in2(vec2(uv.y*900.0,uTime*7.0)));S.ro=0.6;}
    else if(par>0.5){vec2 e=vec2(1.5/2048.0,0.0);float a=texture(uMural,uv+e.xy).g-texture(uMural,uv-e.xy).g,b=texture(uMural,uv+e.yx).g-texture(uMural,uv-e.yx).g;
      S.al=vC*(0.62+1.1*pow(t.g,1.2))*(0.9+0.2*ifb(uv*60.0));S.n=normalize(N-T*a*5.0-B*b*5.0);S.ro=0.34;S.f0=0.045;}
    else{float g=smoothstep(0.10,0.30,t.r-t.b*1.3)*smoothstep(0.22,0.5,t.r);vec2 q=uv*2048.0;float leaf=in2(q*0.13),tw=pow(in2(q*0.045+vec2(uTime*0.22,-uTime*0.17)),3.0)*in2(q*0.31+uTime*0.5);
      S.al=t*vC*mix(0.86+0.28*ifb(uv*26.0),1.0,g);S.al=mix(S.al,S.al*vec3(1.1,0.92,0.6),g);S.ro=mix(0.7,0.24+0.2*leaf,g);S.f0=mix(0.03,0.55,g);S.n=normalize(N+(T*(leaf-0.5)+B*(in2(q*0.13+7.0)-0.5))*0.35*g);
      // leaf catches whatever light moves below it
      S.em=t*vC*(0.030+g*(0.10+2.4*tw))*mix(vec3(1.0),vec3(1.0,0.74,0.42),0.5+0.5*uLit);}}
  else{S.al*=0.90+0.20*ifb(uv*2.6+seed*9.0);S.al=mix(S.al,S.al*0.55+0.06,smoothstep(0.70,0.74,ifb(uv*4.0+seed*3.0))*det(0.1)*0.7);bumpG(S,grad2(uv*18.0,0.4)*0.12*det(0.06));S.ro=0.55;}
  if(upright&&id==0&&vF.z>2.0){
    float kd=fract(seed*5.7);
    if(kd<0.34){ // a rusticated stone foot
      float m=1.0-smoothstep(1.05,1.07+fw,hg);if(m>0.0){Surf R=S;R.al=vec3(0.34,0.29,0.22)*(0.85+0.3*fract(seed*3.1));ashlar(R,vec2(uv.x,hg),seed+0.3);S.al=mix(S.al,R.al,m);S.n=normalize(mix(S.n,R.n,m));}
      S.al=mix(S.al,vec3(0.55,0.48,0.36),band(hg,1.05,1.18));}
    else if(kd<0.6){ // a painted dado, scuffed
      vec3 c=paintOf(fract(seed*9.1))*1.5+0.06;float m=(1.0-smoothstep(1.0,1.02+fw,hg))*(1.0-0.85*smoothstep(0.62,0.78,ifb(uv*2.7+seed*5.0)));S.al=mix(S.al,c,m*0.85);S.al*=1.0-0.45*band(hg,1.01,1.07)*det(0.06);}
  }
  if(upright&&id==4&&vF.z>4.5){   // house walls, not posts and carts
    // old paint on runs of boards (each ends where it ends, flaked and faded), and a sheet of old roofing here and there
    float row=floor(uv.y/1.15),pl=floor(uv.x/0.21),fx=fract(uv.x/0.21),fy=fract(uv.y/1.15),g=floor((pl+floor(h2(row,seed*9.0)*7.0))/6.0),k=h2(g+seed*31.0,row);
    if(k>0.66){float t=h2(row,g+seed*13.0),j=h2(pl,row+seed*5.0),j2=h2(row+7.0,pl),rag=(in2(vec2(uv.x*31.0,uv.y*9.0))-0.5)*0.09;
      if(k>0.9){float m=band(fx+pl,floor((pl+floor(h2(row,seed*9.0)*7.0))/6.0)*6.0-floor(h2(row,seed*9.0)*7.0)+0.6,(g+1.0)*6.0-floor(h2(row,seed*9.0)*7.0)-0.5)*band(fy+rag*0.3,0.08+0.1*t,0.9);
        float rib=sin(uv.x*48.0)*det(0.06);vec3 pc=vec3(0.15,0.17,0.18)*(1.0+0.3*rib);pc=mix(pc,vec3(0.20,0.09,0.04),smoothstep(0.45,0.7,ifb(uv*2.0+9.0)));
        S.al=mix(S.al,pc,m);bumpG(S,vec2(rib*0.5*m,0.0));S.ro=mix(S.ro,0.55,m);S.sun*=1.0-0.5*band(fy,0.0,0.07)*det(0.05);}
      else{float m=band(fy+rag,0.04+0.3*j*j,0.96-0.34*j2*j2)*band(fx,0.04,0.96)*step(0.14,h2(pl,row+seed*3.0));
        float flake=smoothstep(0.46,0.62,ifb(vec2(uv.x*11.0,uv.y*3.5)+seed*7.0)+(in2(uv*37.0)-0.5)*0.22*det(0.03));m*=1.0-flake*0.9*det(0.05)-0.3*(1.0-det(0.05));
        vec3 pc=t<0.25?vec3(0.10,0.16,0.17):t<0.45?vec3(0.20,0.10,0.07):t<0.62?vec3(0.15,0.17,0.10):t<0.8?vec3(0.27,0.21,0.11):vec3(0.22,0.20,0.16);
        float grain=clamp(dot(S.al,vec3(0.33))/max(dot(vC,vec3(0.33)),0.01),0.4,1.6);S.al=mix(S.al,pc*grain,m*(0.55+0.2*j));}}
  }
#ifdef WINDOWS
  if(upright&&vF.x>0.0)windows(S,uv,seed,Lt,Vt);
#endif
  return S;
}
void main(){
#ifdef HAIR
  // cards of hair (the beasts' alone: a discard costs everything drawn with it)
  vec3 hair=vec3(1.0,1.0,0.0);if(vM.x>18.5&&vM.y>0.0){hair=furStrand(vUv);if(hair.x<0.0)discard;}
#endif
  V=normalize(uCamPos-vP);N=normalize(vN);
#ifdef HAIR
  if(!gl_FrontFacing&&vM.x<18.5)N=-N;
#else
  if(!gl_FrontFacing)N=-N;
#endif
  vec3 dp1=dFdx(vP),dp2=dFdy(vP);vec2 du1=dFdx(vUv),du2=dFdy(vUv);
  vec3 c2=cross(dp2,N),c1=cross(N,dp1);T=c2*du1.x+c1*du2.x;B=c2*du1.y+c1*du2.y;T*=inversesqrt(max(dot(T,T),1e-20));B*=inversesqrt(max(dot(B,B),1e-20));
  float lx=length(du1),ly=length(du2);fm=max(max(lx,ly),1e-4);fw=max(max(min(lx,ly),fm*0.30),1e-4);
  // noise on position needs the true footprint where uv is missing
  if(lx+ly<1e-7)fw=fm=length(fwidth(vP));
  hg=vP.y-groundH(vP.xz);
  float room=roomOf();Cell C=Cell(vec2(0.0),vec4(0.0),-1,3.0,room,1.0);if(room>0.5)C=cellAt(vP,N,room,vM.w<1.5);
  Surf S=surface(vec3(dot(V,T),dot(V,B),dot(V,N)),vec3(dot(uSunDir,T),dot(uSunDir,B),dot(uSunDir,N)),vM.w>1.5,C);
#ifdef HAIR
  if(vM.x>18.5){bool wool=vM.y<-0.55&&vM.y>-1.5||vM.y>0.0&&vM.y<1.5;S.ro=wool?0.82:0.56;S.f0=wool?0.018:0.030;if(vM.y>0.0){S.al*=hair.y;S.n=normalize(S.n+T*hair.z*0.7);}
    else{float k=vM.y>-0.75||vM.y<-1.5?2.0:1.0,e=k>1.5?0.0012:0.006,h=furCoat(vUv,k),d=det(k>1.5?0.003:0.02);S.al*=mix(1.0,h,d);bumpG(S,vec2(furCoat(vUv+vec2(e,0.0),k)-h,0.0)*(k>1.5?0.5:1.3)*d);}
    float g=dot(S.n,V);if(g<0.12)S.n=normalize(S.n+V*(0.12-g));}   // (hair has no far side: a shine off a turned normal is only sky)
#endif
  if(room>0.5){o=vec4(min(indoor(S,C,room),vec3(200.0)),1.0);return;}
  float upr=1.0-smoothstep(0.3,0.7,abs(N.y));
  S.ao*=mix(1.0,(0.56+0.44*smoothstep(0.0,6.5,hg))*(1.0-0.42*exp(-max(hg,0.0)*4.5)),upr);
  float vis=sunVis(vP,N,ign(gl_FragCoord.xy))*cloudShade(vP)*S.sun;
  // past the shadow maps (and for the far city, which casts none) the streets shade the foot of each wall as the sun sinks
#ifdef HOUSES
  float outK=1.0;
#else
  vec3 q3=(uShM[3]*vec4(vP,1.0)).xyz;float outK=smoothstep(0.43,0.485,max(abs(q3.x-0.5),abs(q3.y-0.5)));
#endif
  float sh=mix(13.0,-3.0,smoothstep(0.08,0.75,uSunDir.y));vis*=mix(1.0,smoothstep(sh-2.5,sh+2.5,hg+(vM.z-0.5)*5.0),outK*upr);
  vec3 c;
  if(S.mode==1)c=shadeLeaf(S.al,S.al*(int(vM.x+0.5)==10?vec3(1.5,1.5,0.5):vec3(0.7)),S.n,V,S.ro,S.ao,vis);
  else if(S.mode==2){vec3 r=reflect(-V,S.n),H=normalize(uSunDir+V),F=S.al+(1.0-S.al)*pow(1.0-max(dot(S.n,V),0.0),5.0);float nl=max(dot(S.n,uSunDir),0.0),ls;vec3 lm=lamps(S.n,V,S.ro,0.0,ls);
    c=F*(mix(envAt(r,S.ro),skyLight(r),0.3)*S.ao*(0.45+0.55*smoothstep(-0.9,0.3,r.y))+skyLight(S.n)*0.3*S.ao)+S.al*uSunCol*vis*nl*(min(ggx(max(dot(S.n,H),0.0),S.ro*S.ro)*0.8,30.0)+0.15)+S.al*(lm*0.3+vec3(1.0,0.50,0.17)*uLampK*ls*6.0);}
  else c=shade(S.al,S.n,V,S.ro,S.f0,S.ao,vis);
  // light bouncing off the sunlit street, and faddras light pooled below the lanterns
  c+=S.al*uSunCol*vec3(1.12,0.96,0.74)*(max(uSunDir.y,0.0)*0.95+0.05)*(0.060*upr+0.05*max(-N.y,0.0))*S.ao*cloudShade(vP);
  // (squared, so each pool keeps to its lantern and leaves the night between; amber in the red, so walls keep their own color)
  float g=glowOf(uGlow,vP.xz),glow=g*(0.2+0.8*g)*uGlowK*exp(-max(hg,0.0)/4.2);
  c+=(S.al+0.008)*mix(FAD,AMBER,0.45)*glow*(0.6+0.4*max(N.y,0.0))*10.0*S.ao;
  o=vec4(min(haze(c+S.em,vP),vec3(200.0)),1.0);
}`;

// The same room light for materials that are not this one (the lifelike people: islandLit's `inside`).
export const ROOM_GLSL=`uniform float uLit;
${ROOM_BOX}
${ROOM_LIGHT}
vec3 roomLit(vec3 p,vec3 n,vec3 v,vec3 al,float ro,float room){return roomLight(cellAt(p,n,room,true),p,n,n,v,al,ro,vec3(0.02),1.0,room,true);}
`;

const blank=()=>{const t=new THREE.DataTexture(new Uint8Array(4),1,1);t.needsUpdate=true;return t};
export function createMaterials({light,glow,height,levels,quality='high'}){
  const own=[],empty=()=>{const t=blank();own.push(t);return t},taps=(typeof quality==='object'?quality.taps:{low:5,medium:8,high:11}[quality])||BODY_DEFS.SHTAPS;
  const U={...light.U,uGlow:{value:glow||empty()},uHeight:{value:height||empty()},uLevels:{value:levels||empty()},uGlowK:{value:0},uLit:{value:0},uShutter:{value:0},uDown:{value:Array.from({length:6},()=>new THREE.Vector3(0,0,0))},
    uGone:{value:Array.from({length:8},()=>new THREE.Vector4(0,-999,0,0))},
    uRoomLamp:{value:Array.from({length:12},()=>new THREE.Vector4(0,-99,0,0))},uRoomBox:{value:new THREE.Vector4()},uRoomAt:{value:new THREE.Vector4()},
    ...Object.fromEntries(Object.entries(ROOM_LISTS).map(([k,n])=>[k,{value:Array.from({length:n},()=>new THREE.Vector4())}])),uCellN:{value:0},uOpenN:{value:0},uFootN:{value:0},uFeetN:{value:0}};
  if(typeof document==='undefined')U.uSign={value:empty()};
  else{const t=new THREE.CanvasTexture(signCanvas(document,{low:0.5,medium:0.75}[quality]||1));t.colorSpace=THREE.SRGBColorSpace;t.anisotropy=8;own.push(t);U.uSign={value:t}}
  U.uGlass={value:empty()};U.uMural={value:empty()};
  const fine=quality==='low'?{GLASS:1}:{FINE:1,SHAFTS:1,GLASS:1};
  const make=(vs,defines,shadow=false)=>{const m=new THREE.ShaderMaterial({glslVersion:THREE.GLSL3,vertexShader:HEAD+vs,fragmentShader:HEAD+(shadow?SHADOW_FS:FS),uniforms:U,defines:{SHTAPS:taps,INST:0,...fine,...defines},side:shadow?THREE.DoubleSide:THREE.FrontSide});own.push(m);return m};
  const cache=new Map(),pair=(key,vs,defines)=>{let p=cache.get(key);if(!p)cache.set(key,p={mat:make(vs,defines),shadow:make(vs,defines,true)});return p};
  const solid=pair('solid',VS,{}),housesAt=level=>pair('houses'+level,HOUSE_VS,{LEVEL:level,HOUSES:1}),h=housesAt(2);
  const instanced=kind=>pair('inst'+kind,VS,{INST:kind});
  // a batch of the living: its own animation texture, everything else shared
  // (hair: it wears fur, material 19)
  function rigged(anim,clips,hair=false){const uniforms={...U,uAnim:{value:anim},uClips:{value:clips}},mk=shadow=>{const m=new THREE.ShaderMaterial({glslVersion:THREE.GLSL3,vertexShader:HEAD+VS,fragmentShader:HEAD+(shadow?SHADOW_FS:FS),uniforms,defines:{SHTAPS:taps,INST:3,...fine,...(hair&&!shadow&&{HAIR:1})},side:shadow?THREE.DoubleSide:THREE.FrontSide});own.push(m);return m};return {mat:mk(false),shadow:mk(true)}}
  return {solid:solid.mat,shadow:solid.shadow,houses:h.mat,houseShadow:h.shadow,U,housesAt,instanced,rigged,
    // the city's programs, each on a mesh that wears it as the city's own will, to be compiled ahead (city.js): the plain and the instanced
    // mesh format, the far houses, the lots' instances and the living, haired and not
    ahead(){const g=new THREE.BufferGeometry(),G=new THREE.Group();
      for(const p of [solid,h,instanced(2),rigged(null,1),rigged(null,1,true)])for(const m of [p.mat,p.shadow])G.add(new THREE.Mesh(g,m));
      for(const m of [solid.mat,solid.shadow])G.add(new THREE.InstancedMesh(g,m,1));return G},
    // the temples' glass and murals, painted and sent to the card a piece at a time while the city is prepared (city.js)
    *paintSacred(renderer){if(typeof document==='undefined')return;const size=quality==='low'?1024:2048;
      for(const [u,paint] of [['uGlass',paintGlass],['uMural',paintMurals]]){const c=document.createElement('canvas');yield*paint(c,size);
        const t=new THREE.CanvasTexture(c);t.colorSpace=THREE.SRGBColorSpace;t.anisotropy=8;own.push(t);renderer?.initTexture(t);U[u].value=t;yield}},
    dispose(){for(const x of own)x.dispose()}};
}
