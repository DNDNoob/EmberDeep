// The shared 3D person: one rigged, skinned human body that every 3D NPC is dressed and shaped from, so they all match.
// The bodies, clothes and hair were made in Blender with MPFB 2 (MakeHuman's CC0 body) and Google's GNM head; docs/npc-base.md says how
// to rebuild them. They ship as models/*.glb next to index.html and load once, the first time a scene asks for a person.
// Until it arrives, and anywhere it can't load (the Node checks, a page opened from disk, an old browser), the person shows as
// the batched market person (market.js) with the same colors, so nothing waits on it and nothing breaks without it.
// Units are meters, feet at y=0, facing +z. The scene only places and drives it.
import * as THREE from 'three';
import {GLTFLoader} from 'three/addons/loaders/GLTFLoader.js';
import {MeshoptDecoder} from 'three/addons/libs/meshopt_decoder.module.js';
import {clone as cloneSkinned} from 'three/addons/utils/SkeletonUtils.js';
import {adaptPose,sway} from '../lib/anim.js';
import {smoothstep as ss} from '../lib/math.js';
import {mulberry32} from '../lib/rng.js';
import {marketPersonModel,ROBES,WRAPS,SKINS} from './market.js';
import {createActor,PERSON_ACTS} from './person-acts.js';
import {createGait} from './person-gait.js';
import {createLimbs} from './person-limbs.js';
import {DERIVED,deriveBody,scalpSteps,releaseScalp} from './aritor-bodies.js';
import {wearMeshes,headCover,releaseWear,prepareWear} from './aritor-wear.js';
import {run,sliced} from '../lib/slices.js';
import {HAIR_CUTS,figureHairSteps,figureHairMaterial,figureHairReady,loadFigureHair,releaseFigureHair} from './figure-hair.js';

// The bodies a person can be built on. Both stand on the same skeleton, so one set of motions drives them; each file loads once, the
// first time a scene asks for someone on it. Each has its own whole head from Google's GNM model and its own draped clothes.
//   man     old: robe, striped stole, sash with a brass lamp, turban, full beard and brows
//   woman   middle-aged: robe, apron, sash, head wrap with a loose end, braid and jewelry
//   aritea  sixteen: a red gown sewn with white blossoms, a storybook hem, long fair hair, a thin circlet
//   ezonai  seventeen: linen tunic, belt, leather trousers and boots, short ruddy curls
//   aritor-carter, -merchant, -weaver, -matron   the four townspeople the crowds of Aritor are made from (aritor-people.js picks each one's
//           people, face, hair, clothes and colors and hands them over as `tint`, `hide` and `face`)
// Aritea and Ezonai are from Andrew's novel (docs/npc-base.md, "Aritea and Ezonai"). Everything on them is painted in its own color, so of a
// recipe's colors only `skin` applies, and it has a default.
// Next to each file is a light copy, NAME-far.glb (an eighth of the triangles, no expressions), shown from FAR meters off.
export const NPC_BODIES={man:'models/npc-man.glb',woman:'models/npc-woman.glb',aritea:'models/npc-aritea.glb',ezonai:'models/npc-ezonai.glb',
  'aritor-carter':'models/npc-aritor-carter.glb','aritor-merchant':'models/npc-aritor-merchant.glb','aritor-weaver':'models/npc-aritor-weaver.glb','aritor-matron':'models/npc-aritor-matron.glb'};
// The rest of Aritor is made from those four once they are here (aritor-bodies.js): children, guards, robes and gowns. A woman's file is
// remade the same way, for the bones that let her skirt sit.
for(const b in DERIVED)NPC_BODIES['aritor-'+b]??='models/npc-aritor-'+DERIVED[b].base+'.glb';
// legs: how far each leg turns in from the model's wide stance, for a person whose legs show. stride: shorter steps, for feet that stay inside a skirt. smile: the face at rest. sole: how far
// over the ground the shoes stand in the file. heel: how far they reach behind the ankle.
// crowd: the light copies are drawn by crowd-person.js, so there is no NAME-far.glb
const OWN={aritea:{skin:0xe8ba9a,stride:0.45,smile:0.06},ezonai:{skin:0xdba888,legs:0.06,smile:0.04},
  'aritor-boy':{heel:0.05,sole:0.0125,legs:0.075,stride:0.95,crowd:true},'aritor-girl':{heel:0.028,stride:0.7,crowd:true},'aritor-guard':{sole:0.016,legs:0.075,stride:0.85,crowd:true},'aritor-royal':{sole:0.016,legs:0.075,stride:0.8,crowd:true},
  'aritor-robe':{sole:0.016,legs:0.075,stride:0.45,skirt:true,crowd:true},'aritor-gown':{heel:0.042,stride:0.45,skirt:true,crowd:true},
  'aritor-sage':{sole:0.016,legs:0.075,stride:0.5,skirt:true,crowd:true},'aritor-linguist':{heel:0.042,stride:0.45,skirt:true,crowd:true},
  'aritor-carter':{sole:0.016,legs:0.075,stride:0.85,crowd:true},'aritor-merchant':{sole:0.016,legs:0.075,stride:0.55,crowd:true},'aritor-weaver':{heel:0.042,stride:0.45,skirt:true,crowd:true},'aritor-bard':{sole:0.016,stride:0.5,skirt:true,crowd:true},'aritor-matron':{heel:0.045,stride:0.42,skirt:true,crowd:true}};

// The face's morphs a recipe can set (0..1 each). The files also hold mouthOpen, pucker and blink, which the motion drives.
export const NPC_SHAPES=['smile','browsUp'];
// The ways the faces of Aritor's townspeople differ, about -1..1 each. The eyes and the hairline never move.
export const NPC_FACES=['heavy','bones','nose','nostrils','jaw','long','lips','brow','ears'];

// ---- loading a body's model file, once ----
const loaded={},waiting={},raw={};
export function canLoad(){return typeof document!=='undefined'&&typeof location!=='undefined'&&/^https?:$/.test(location.protocol)}
// Most of the files are missing a coin of skin at the root or the tip of each thumb, which nobody sees across a street and everybody sees on their
// own hand. It is closed once a file: a cap as round as the skin at its rim says, all of it on the bones of the rim.
function mendHands(scene){
  scene?.traverse(m=>{
    if(!m.isSkinnedMesh||m.material.name!=='handskin'||m.geometry.userData.mended||m.geometry.morphAttributes.position)return;
    const g=m.geometry,A=g.attributes;let P=A.position;const I=Array.from(g.index.array),n=P.count,one=new Map(),same=[],edges=new Map(),next=new Map();g.userData.mended=true;
    for(let i=0;i<n;i++){const k=[P.getX(i),P.getY(i),P.getZ(i)].map(v=>v.toFixed(5)).join();if(!one.has(k))one.set(k,i);same[i]=one.get(k)}
    for(let i=0;i<I.length;i+=3){const t=[same[I[i]],same[I[i+1]],same[I[i+2]]];if(t[0]!==t[1]&&t[1]!==t[2]&&t[0]!==t[2])for(let k=0;k<3;k++)edges.set(t[k]*n+t[(k+1)%3],[t[k],t[(k+1)%3]])}
    for(const [a,b] of edges.values())if(!edges.has(b*n+a))next.set(b,a);
    const loops=[],at=(a,i)=>new THREE.Vector3().fromBufferAttribute(a,i);
    while(next.size){let c=next.keys().next().value;const l=[];while(next.has(c)){const b=next.get(c);next.delete(c);l.push(c);c=b}if(l.length>4)loops.push(l)}
    // (the longest on each side is the wrist, open under the sleeve)
    const side=l=>Math.sign(P.getX(l[0])),wide=l=>{const b=new THREE.Box3();for(const i of l)b.expandByPoint(at(P,i));return b.getSize(new THREE.Vector3()).length()};
    const holes=loops.filter(l=>loops.some(o=>o!==l&&side(o)===side(l)&&wide(o)>wide(l)));if(!holes.length)return;
    const rows=[],RINGS=[0.72,0.44,0.18];   // each new corner: which corner it takes its bones and color from, its place, its normal
    // (a corner of the rim that strayed from its neighbors comes back between them)
    const stray=new Map();
    for(const l of holes){const step=l.reduce((q,i,k)=>q+at(P,i).distanceTo(at(P,l[(k+1)%l.length]))/l.length,0);
      l.forEach((i,k)=>{const a=l[(k+l.length-1)%l.length],b=l[(k+1)%l.length],m=at(P,a).lerp(at(P,b),0.5);if(m.distanceTo(at(P,i))>1.6*step)stray.set(i,[m,at(A.normal,a).add(at(A.normal,b)).normalize()])})}
    if(stray.size){const move=(a,k)=>{const q=new THREE.BufferAttribute(new Float32Array(n*3),3);for(let i=0;i<n;i++){const v=stray.get(same[i])?.[k]||at(a,i);q.setXYZ(i,v.x,v.y,v.z)}return q};A.position=P=move(P,0);A.normal=move(A.normal,1)}
    for(const l of holes){
      const c=new THREE.Vector3(),axis=new THREE.Vector3();for(const i of l){c.addScaledVector(at(P,i),1/l.length);axis.add(at(A.normal,i))}axis.normalize();
      let lean=0;for(const i of l)lean+=Math.acos(Math.min(1,Math.max(-1,at(A.normal,i).normalize().dot(axis))))/l.length;lean=Math.min(1.45,Math.max(0.05,lean));
      let rim=l.slice();
      for(const t of RINGS){const ring=l.map(i=>{const b=at(P,i).sub(c),r=b.length(),R=r/Math.sin(lean);rows.push([i,b.multiplyScalar(Math.sin(lean*t)/Math.sin(lean)).add(c).addScaledVector(axis,R*(Math.cos(lean*t)-Math.cos(lean))),at(A.normal,i).multiplyScalar(t).addScaledVector(axis,1-t).normalize()]);return n+rows.length-1});
        for(let k=0;k<l.length;k++){const q=(k+1)%l.length;I.push(rim[k],rim[q],ring[q],rim[k],ring[q],ring[k])}rim=ring}
      const top=rim.reduce((v,i)=>v.addScaledVector(rows[i-n][1],1/rim.length),new THREE.Vector3());rows.push([l[0],top,axis.clone()]);for(let k=0;k<rim.length;k++)I.push(rim[k],rim[(k+1)%rim.length],n+rows.length-1);
    }
    for(const [name,a] of Object.entries(A)){
      const s=a.itemSize,own=name==='position',out=new THREE.BufferAttribute(own?new Float32Array((n+rows.length)*s):new a.array.constructor((n+rows.length)*s),s,own?false:a.normalized);
      for(let i=0;i<n+rows.length;i++)for(let k=0;k<s;k++){const q=rows[i-n];out.setComponent(i,k,q&&own?q[1].getComponent(k):q&&name==='normal'?q[2].getComponent(k):a.getComponent(q?q[0]:i,k))}
      g.setAttribute(name,out);
    }
    g.setIndex(I);
  });
}
function arrive(body,file){try{mendHands(file.near)}catch(e){console.warn('Hands left as they came:',e?.message||e)}loaded[body]=file;for(const f of (waiting[body]||[]).splice(0))f(file)}
function whenBody(body,fn){
  if(loaded[body]){fn(loaded[body]);return}
  const first=!waiting[body];(waiting[body]??=[]).push(fn);
  if(!first||!canLoad())return;
  const load=url=>new GLTFLoader().setMeshoptDecoder(MeshoptDecoder).loadAsync(url).then(g=>g.scene),url=NPC_BODIES[body];
  if(body.startsWith('aritor-')){
    // each shipped body of Aritor is read once, however many are made from it, so they share its pictures
    const d=DERIVED[body.slice(7)],base=d?.base||body.slice(7);
    const made=file=>{try{arrive(body,{near:d?deriveBody(body.slice(7),file,false):file,far:null})}catch(e){console.warn('A body of Aritor could not be made:',e)}};
    (raw[base]??=load(url)).then(made,e=>{waiting[body].length=0;raw[base]=null;console.warn('A shared NPC body did not load:',e?.message||e)});return;
  }
  Promise.all([load(url),OWN[body]?.crowd?null:load(url.replace('.glb','-far.glb')).catch(()=>null)]).then(([near,far])=>arrive(body,{near,far}),
    e=>{waiting[body].length=0;console.warn('A shared NPC body did not load, so people keep their simple look:',e?.message||e)});
}

// Fetches a body's file ahead of time; resolves true once people on it can be built.
export const loadBody=body=>new Promise(ok=>{if(!canLoad()&&!loaded[body])ok(false);else whenBody(body,()=>ok(true))});

// Gives a body's place on the graphics card back once a scene full of its people is gone. The file stays loaded, so it can return at once.
export function releaseBody(body){releaseFigureHair(body);releaseWear(body.replace('aritor-',''));releaseScalp(body);for(const s of Object.values(loaded[body]||{}))if(s)giveBack(s)}
export function giveBack(scene){scene.traverse(m=>{if(!m.isMesh)return;m.geometry.dispose();for(const k of ['map','normalMap','roughnessMap','metalnessMap'])m.material[k]?.dispose()})}

// Hands over already loaded copies of a body's scenes (for checks that run outside a browser, which load them themselves).
export function setNpcBody(body,near,far=null){arrive(body,{near,far})}

// ---- the recipe: colors and shape for one person ----
// o: body ('man' by default, or another of NPC_BODIES), seed, robe, wrap, skin, sash, apron (the woman's; a color, or nothing for none), beard (the man's;
// true/false), beardColor, stole (the man's), shape {smile,browsUp}, scale, ears ('pointed').
// The colors are drawn from the seed exactly as the market person draws them, so a person keeps their colors when they switch.
function recipe(o){
  const r=mulberry32((o.seed|0)+7);
  const robe=o.robe??ROBES[Math.floor(r()*ROBES.length)],wrap=o.wrap??WRAPS[Math.floor(r()*WRAPS.length)],skin=o.skin??OWN[o.body]?.skin??SKINS[Math.floor(r()*SKINS.length)];
  const sash=o.sash??WRAPS[Math.floor(r()*WRAPS.length)];
  const shape={smile:OWN[o.body]?.smile??0.15+0.2*mulberry32((o.seed|0)*9301+49297)(),browsUp:0,...(o.shape||{})};
  const beard=o.beard??mulberry32((o.seed|0)+11)()<0.4,beardColor=o.beardColor??0x2a1c14;
  return {body:NPC_BODIES[o.body]?o.body:'man',robe,wrap,skin,sash,apron:o.apron,shape,beard,beardColor,stole:o.stole??0xe6d8ba,tint:o.tint,hide:o.hide,face:o.face,finish:o.finish,ears:o.ears,...(o.items?.length&&String(o.body).startsWith('aritor-')?{items:o.items}:{}),...(HAIR_CUTS.includes(o.hairStyle)?{hairStyle:o.hairStyle}:{}),...(o.bare?{bare:true}:{}),wander:(o.seed|0)*1.7};
}

// ---- light ----
// People stand under awnings, where a scene's own lights leave a face almost black. In life the open street in front of them lights
// it: a broad warm glow off the sunlit walls and paving, sky from above, a little bounce from below, and shade behind. That is
// painted here as a tiny environment map, shared by everyone and turned with each person, so it also puts a glint in the eyes and
// on brass. The scene's own sun and lamps still add to it.
let glow=null;
function streetLight(){
  if(glow)return glow;
  const w=64,h=32,d=new Uint16Array(w*h*4),H=THREE.DataUtils.toHalfFloat,v=new THREE.Vector3(),mix=(a,b,t)=>a+(b-a)*t;
  // each lobe: a direction in the person's own frame (x to their left, y up, z ahead), how tight it is, and its color
  const lobes=[[[-0.66,0.50,0.56],6,[1.75,1.32,0.86]],[[0.80,0.15,0.58],3,[0.20,0.21,0.25]],[[0.1,-0.75,0.65],3,[0.20,0.135,0.075]],[[0.62,0.45,-0.64],8,[0.60,0.56,0.52]],[[-0.50,0.50,0.70],90,[5,4.2,3.2]]]
    .map(([p,k,c])=>[new THREE.Vector3(...p).normalize(),k,c]);
  for(let y=0;y<h;y++)for(let x=0;x<w;x++){
    const el=((y+0.5)/h-0.5)*Math.PI,az=((x+0.5)/w-0.5)*2*Math.PI,i=(y*w+x)*4;
    v.set(Math.cos(el)*Math.cos(az),Math.sin(el),Math.cos(el)*Math.sin(az));
    const up=v.y*0.5+0.5,c=[mix(0.045,0.085,up),mix(0.033,0.093,up),mix(0.021,0.112,up)];
    for(const [p,k,q] of lobes){const f=Math.max(0,v.dot(p))**k;for(let j=0;j<3;j++)c[j]+=q[j]*f}
    for(let j=0;j<3;j++)d[i+j]=H(c[j]);d[i+3]=H(1);
  }
  glow=new THREE.DataTexture(d,w,h,THREE.RGBAFormat,THREE.HalfFloatType,THREE.EquirectangularReflectionMapping);
  glow.magFilter=glow.minFilter=THREE.LinearFilter;glow.colorSpace=THREE.LinearSRGBColorSpace;glow.needsUpdate=true;
  return glow;
}
// Light bleeds through skin: the edge of a shadow on it is soft and red. Direct light wraps a little past the edge, red the furthest.
const SKIN_BLEED=THREE.ShaderChunk.lights_physical_pars_fragment.replace('vec3 irradiance = dotNL * directLight.color;',
  `vec3 irradiance = dotNL * directLight.color;
	vec3 bleed = vec3( 0.32, 0.13, 0.08 );
	vec3 soft = max( ( vec3( dot( geometryNormal, directLight.direction ) ) + bleed ) / ( 1.0 + bleed ), 0.0 ) * directLight.color;`)
  // the shine keeps the plain light: past the shadow's edge the shine's own math divides by almost nothing, which made red sparks in the sun
  .replace('reflectedLight.directDiffuse += irradiance * BRDF_Lambert( material.diffuseColor );','reflectedLight.directDiffuse += soft * BRDF_Lambert( material.diffuseColor );');
const bleeds=sh=>{sh.fragmentShader=sh.fragmentShader.replace('#include <lights_physical_pars_fragment>',SKIN_BLEED)};
// Hair is cut out of its texture, and the smaller copies used at a distance average the strands away: raise the alpha with the distance.
const strands=sh=>{sh.fragmentShader=sh.fragmentShader.replace('#include <alphatest_fragment>',
  `#ifdef USE_MAP
	{ vec2 tx = vMapUv * vec2( textureSize( map, 0 ) ), ax = dFdx( tx ), ay = dFdy( tx );
	diffuseColor.a *= 1.0 + 0.3 * max( 0.0, 0.5 * log2( max( dot( ax, ax ), dot( ay, ay ) ) ) ); }
#endif
	#include <alphatest_fragment>`)};

// The beard's locks carry normals of their own, taken from the beard's whole round shape, so it lights as one soft mass. Keep them as they
// are on both sides of a lock instead of turning them over on its back.
const whiskers=sh=>{strands(sh);sh.fragmentShader=sh.fragmentShader.replace('#include <normal_fragment_begin>',
  THREE.ShaderChunk.normal_fragment_begin.replace('gl_FrontFacing ? 1.0 : - 1.0','1.0'))};

// A shaved head: where the picture is painted with the roots of the hair it takes the clean skin at userData.shave instead (aritor-bodies.js).
function shaven(q){
  const before=q.onBeforeCompile,key=q.customProgramCacheKey.bind(q),clean={value:new THREE.Vector2().fromArray(q.userData.shave)};
  q.onBeforeCompile=(sh,r)=>{before.call(q,sh,r);sh.uniforms.uClean=clean;sh.vertexShader=sh.vertexShader.replace('void main() {','attribute float aShave;varying float vShave;\nvoid main() {\nvShave=aShave;');
    sh.fragmentShader=sh.fragmentShader.replace('void main() {','uniform vec2 uClean;varying float vShave;\nvoid main() {').replace('#include <map_fragment>','#include <map_fragment>\n#ifdef USE_MAP\n\tdiffuseColor.rgb=mix(diffuseColor.rgb,diffuse*texture2D(map,uClean).rgb,vShave);\n#endif')};
  q.customProgramCacheKey=()=>key()+'|shaven';
}

// Every part is culled by the whole person, any way they stand or reach, not by its own points, which move with the bones.
const AROUND=new THREE.Sphere(new THREE.Vector3(0,0.85,0),1.25);

// Every mesh gets its own copy of its materials, colored from the recipe, and the shape morphs set.
function dress(model,R){
  // cloth and hair are painted at 0.8 so folds and strands can be lighter than their dye; trims, brass, leather and the woman's own hair keep
  // their painted colors
  const lift=1.25,wrap=R.wrap||0xf3ecdc;
  const colors={skin:R.skin,handskin:R.skin,robe:R.robe,skirt:R.robe,sash:R.sash,tails:R.sash,apron:R.apron??0xefe6d2,wrap,drape:wrap,tunic:0xd8c9a6,
    stole:R.stole,beard:R.beardColor,bcap:R.beardColor};
  if(OWN[R.body])for(const k in colors)if(!k.endsWith('skin'))delete colors[k];
  if(R.tint)Object.assign(colors,R.tint);   // material name: a color, or [r,g,b] that its painted color is multiplied by
  const meshes=[],mats=[];
  model.traverse(m=>{
    if(!m.isMesh)return;
    const q=m.material=m.material.clone(),n=q.name,skin=n==='skin'||n==='handskin',hair=q.alphaTest>0;
    const c=colors[n];if(Array.isArray(c))q.color.fromArray(c);else if(c!=null)q.color.setHex(c).multiplyScalar(lift);
    if(skin){q.roughness=q.roughnessMap?1:0.62;q.metalness=0}   // the map holds the skin's own roughness
    q.envMap=streetLight();q.envMapIntensity=n==='eye'?0.55:1;mats.push(q);
    if(skin||hair){const own=n==='beard'||n==='bcap'||!!q.userData.soft;q.onBeforeCompile=skin?bleeds:own?whiskers:strands;q.customProgramCacheKey=()=>skin?'npc-skin':own?'npc-whiskers':'npc-strands'}
    if(q.userData.shave)shaven(q);
    R.finish?.(q,m,{skin,hair});   // a scene with a light of its own, or a crowd that melts people in, has its say last
    m.castShadow=!/^(lash|eye|beard|bcap)$/.test(n)&&!q.userData.soft;   // whiskers and loose locks would cast a speckled shadow on the face under them
    m.receiveShadow=true;m.boundingSphere=AROUND;
    if(m.morphTargetDictionary)meshes.push(m);
  });
  // the glow turns with the person: ahead is where they face
  const ahead=new THREE.Vector3();
  model.userData.face=()=>{model.getWorldDirection(ahead);const a=Math.atan2(ahead.x,ahead.z);for(const q of mats)q.envMapRotation.y=a};
  // the apron and the beard are worn only when the recipe has them
  const show=(name,on)=>model.traverse(o=>{if(o.isMesh&&o.name.replace(/_\d+$/,'')===name)o.visible=on});
  if(R.hide)for(const n of R.hide)show(n,false);
  else{show('Apron',R.apron!=null&&R.apron!==false);for(const n of['Beard','BeardCap','Mustache'])show(n,!!R.beard)}
  const morph=(name,v)=>{for(const m of meshes){const i=m.morphTargetDictionary[name];if(i!=null)m.morphTargetInfluences[i]=v}};
  for(const k of NPC_SHAPES)morph(k,R.shape[k]||0);
  for(const k of NPC_FACES)morph(k,R.face?.[k]||0);
  return morph;
}

// ---- posing the bones ----
// Each turn is a rotation in the model's own frame (x to the person's left, y up, z forward), taken at the bone, so a
// child bone carries its parent's turn along. rest() records the current pose as the frame the turns start from.
const BONES=['pelvis','spine_01','spine_02','spine_03','neck_01','head','clavicle_l','clavicle_r','upperarm_l','upperarm_r','lowerarm_l','lowerarm_r',
  'hand_l','hand_r','eye_l','eye_r','thigh_l','thigh_r','calf_l','calf_r','foot_l','foot_r','ball_l','ball_r',
  'skirtP_l','skirtP_r','skirtPK_l','skirtPK_r','skirtTK_l','skirtTK_r'];
const FINGERS=['index','middle','ring','pinky'];
const qa=new THREE.Quaternion(),qb=new THREE.Quaternion(),X=new THREE.Vector3(1,0,0),Y=new THREE.Vector3(0,1,0),Z=new THREE.Vector3(0,0,1);
function rigOf(model){
  const J={};
  for(const n of BONES)J[n]={b:model.getObjectByName(n)};
  for(const side of['l','r'])for(const f of FINGERS)for(const k of['01','02','03'])J[f+'_'+k+'_'+side]={b:model.getObjectByName(f+'_'+k+'_'+side)};
  for(const k of['01','02','03'])for(const side of['l','r'])J['thumb_'+k+'_'+side]={b:model.getObjectByName('thumb_'+k+'_'+side)};
  for(const n in J)if(!J[n].b)delete J[n];
  const rest=()=>{model.updateMatrixWorld(true);for(const n in J){const j=J[n];j.rest=j.b.quaternion.clone();j.w=j.b.getWorldQuaternion(new THREE.Quaternion());j.wi=j.w.clone().invert()}};
  const turn=(n,q)=>{const j=J[n];if(!j)return;qb.copy(j.wi).multiply(q).multiply(j.w);j.b.quaternion.copy(j.rest).multiply(qb)};
  const eased=new THREE.Quaternion();
  const ease=(n,q,w)=>{const j=J[n];if(!j)return;qb.copy(j.wi).multiply(q).multiply(j.w);j.b.quaternion.slerp(eased.copy(j.rest).multiply(qb),w)};   // turn(), but only w of the way from how it is
  const reset=()=>{for(const n in J)J[n].b.quaternion.copy(J[n].rest)};
  const turnOn=(n,q)=>{const j=J[n];if(!j)return;qb.copy(j.wi).multiply(q).multiply(j.w);j.b.quaternion.multiply(qb)};   // turn() on top of how it is
  const turned=(n,out)=>{const j=J[n];if(!j)return out.identity();return out.copy(j.rest).invert().multiply(j.b.quaternion).premultiply(j.w).multiply(j.wi)};   // the turn a bone has now, as turn() takes it
  const at=n=>J[n]?.b.getWorldPosition(new THREE.Vector3());
  return {J,rest,turn,turnOn,turned,ease,reset,at};
}
const about=(axis,a)=>new THREE.Quaternion().setFromAxisAngle(axis,a);
const both=(...qs)=>qs.reduce((p,q)=>p.multiply(q),new THREE.Quaternion());

// The model file stands in MPFB's A-pose. Bring the arms down to the sides, the elbows a little bent and the fingers relaxed,
// and record that as the rest pose that every frame's motion starts from.
function relax(model,rig,legs=0){
  rig.rest();
  if(legs){for(const side of['l','r']){const q=about(Z,side==='l'?-legs:legs);rig.turn('thigh_'+side,q)}model.updateMatrixWorld(true);rig.rest();
    for(const side of['l','r'])rig.turn('foot_'+side,about(Z,side==='l'?legs:-legs));model.updateMatrixWorld(true);rig.rest()}
  for(const side of['l','r']){
    const s=rig.at('upperarm_'+side),e=rig.at('lowerarm_'+side);if(!s||!e)continue;
    const sign=Math.sign(e.x-s.x)||1;
    const from=e.clone().sub(s).normalize(),to=new THREE.Vector3(sign*0.16,-1,0.02).normalize();
    rig.turn('upperarm_'+side,new THREE.Quaternion().setFromUnitVectors(from,to));
  }
  model.updateMatrixWorld(true);rig.rest();
  // the A-pose's elbow bend and wrist angle would point the forearm and hand forward once the arm hangs: straighten them
  // along the upper arm first, so the hand hangs by the thigh
  for(const side of['l','r']){
    const s=rig.at('upperarm_'+side),e=rig.at('lowerarm_'+side),h=rig.at('hand_'+side);if(!s||!e||!h)continue;
    rig.turn('lowerarm_'+side,new THREE.Quaternion().setFromUnitVectors(h.clone().sub(e).normalize(),e.clone().sub(s).normalize()));
    model.updateMatrixWorld(true);
    const e2=rig.at('lowerarm_'+side),h2=rig.at('hand_'+side),m=rig.at('middle_01_'+side);if(!m)continue;
    rig.turn('hand_'+side,new THREE.Quaternion().setFromUnitVectors(m.clone().sub(h2).normalize(),h2.clone().sub(e2).normalize()));
    model.updateMatrixWorld(true);
  }
  rig.rest();
  for(const side of['l','r']){
    const sign=side==='l'?1:-1;
    rig.turn('lowerarm_'+side,about(X,-0.22));
    // a loose, gentle curl of the fingers toward the palm, which faces the leg
    for(const f of FINGERS)for(const k of['01','02','03'])rig.turn(f+'_'+k+'_'+side,about(Z,-sign*(k==='01'?0.12:0.2)));
  }
  model.updateMatrixWorld(true);rig.rest();
}

// The motion. t seconds; speed 0..1 walks; talk 0..1 is a person in conversation (moving mouth while they speak, nods, a hand
// gesture); attack 0..1 swings the right arm; armUp 0..1 raises the left arm (a seller calling out). Blinks on its own. act names one of
// person-acts.js (sitting, a trade, a load), eased in by weight. For the people of Aritor: style is one of GAITS (person-gait.js), slope how the
// ground lies, step the pairs of steps taken so far (else the clock counts them).
function animate(rig,morph,hips,R){
  let talkFrom=-1e9,wasTalk=0;const stride=OWN[R.body]?.stride??1,actor=createActor(rig,hips,OWN[R.body]?.skirt,()=>limbs);
  // the people of Aritor put their feet down (person-gait.js); one clock drives both ways of walking
  const gait=R.body.startsWith('aritor-')?createGait(rig,hips,{skirt:!!OWN[R.body]?.skirt,sole:OWN[R.body]?.sole,heel:OWN[R.body]?.heel}):null,limbs=gait?createLimbs(rig,hips,{sole:OWN[R.body]?.sole}):null,stance={x:0,list:0,sink:0};
  return (t,speed=0,talk=0,attack=0,armUp=0,act=null,weight=1,gaze=0,style=null,slope=null,step=null)=>{
    rig.reset();
    const ph=t*7.5,idle=1-speed,cycle=step??ph/(2*Math.PI);
    // breathing and a slow weight shift
    const breath=sway(t,0.025,1.7);
    rig.turn('spine_02',about(X,-breath));rig.turn('spine_03',about(X,-breath*0.6));
    rig.turn('pelvis',about(Z,sway(t,0.03*idle,0.4)));rig.turn('spine_01',about(Z,-sway(t,0.03*idle,0.4)));
    // walking: hips swing the legs, knees bend on the way through, arms swing against the legs. The stride is short, as in a
    // long robe, so the legs stay inside the skirt
    const swing=gait?0:sway(ph,0.3*speed);let walk=null;
    if(gait){
      const A=PERSON_ACTS[act],still=act&&!A?.carry?1-weight:1,s=sway(t,1,0.4);style??=A?.gait||'walk';   // (standing, the weight goes slowly from foot to foot over planted feet)
      stance.x=s*0.022*still;stance.list=s*0.03*still;stance.sink=0.004*still;
      walk=gait.pose(cycle,speed,style,slope,stance);
      rig.turn('spine_01',both(about(X,walk.back*0.25),about(Y,walk.yaw*0.3),about(Z,walk.list)));rig.turn('spine_02',both(about(X,walk.back*0.45-breath),about(Y,walk.yaw*0.35)));rig.turn('spine_03',both(about(X,walk.back*0.3-breath*0.6),about(Y,walk.yaw*0.35)));
    }else{
    rig.turn('thigh_l',about(X,-swing*stride));rig.turn('thigh_r',about(X,swing*stride));
    rig.turn('calf_l',about(X,Math.max(0,Math.sin(ph+1.4))*0.5*speed*stride));rig.turn('calf_r',about(X,Math.max(0,Math.sin(ph+1.4+Math.PI))*0.5*speed*stride));
    hips.position.y=hips.userData.y0+Math.abs(Math.sin(ph))*0.03*speed;
    }
    // talking: nods and a slow look around, an open hand now and then
    if(talk>0&&!wasTalk)talkFrom=t;wasTalk=talk;
    const look=sway(t,0.28*idle*(1-talk*0.7),0.7);
    const keep=walk?walk.head:0,nod=walk?walk.nod:0;
    rig.turn('neck_01',both(about(Y,look*0.4+keep*0.5),about(X,nod*0.5)));rig.turn('head',both(about(Y,look*0.6+keep*0.5),about(X,nod*0.5+(talk?sway(t,0.07*talk,4.5)+0.05:sway(t,0.03,0.9)))));
    const gesture=talk*Math.max(0,Math.sin(t*0.9))**2;
    if(gait)gait.arms(1-armUp,1-gesture);
    // left arm: the swing, the seller's raised arm
    if(!gait||armUp)rig.turn('upperarm_l',both(about(X,swing*1.2-armUp*2.5),about(Z,armUp*0.25)));
    if(!gait||armUp)rig.turn('lowerarm_l',about(X,-armUp*0.5));
    // right arm: the swing, the talking hand, the strike
    const strike=attack>0?Math.sin(Math.min(1,attack)*Math.PI):0;
    if(!gait||gesture>0||strike){const own=gait?gait.sides[1]:null,k=1-gesture;
      rig.turn('upperarm_r',both(about(X,-swing*1.2-(own?own.swing*k:0)-gesture*0.5-strike*2.3),about(Z,-gesture*0.2)));
      rig.turn('lowerarm_r',about(X,-(own?own.bend*k:0)-gesture*1.1-strike*0.6))}
    rig.turn('hand_r',about(Z,gesture*0.6));
    // eyes that move on their own: they lead the head a little, flick to something new every second or so, and settle ahead in talk
    const tick=t*0.9+R.wander,beat=Math.floor(tick),flick=k=>Math.sin(beat*k)*0.5+Math.sin(beat*k*2.7)*0.5,
      ex=(look*0.35+flick(12.9898)*0.11)*(1-talk*0.6),ey=flick(4.1414)*0.05*(1-talk*0.6);
    for(const n of['eye_l','eye_r'])rig.turn(n,both(about(Y,ex),about(X,ey)));
    // the face: speaking for a few seconds after a conversation starts, then now and then; and blinking
    const since=t-talkFrom,speaking=talk*(since<4?1:Math.max(0,Math.sin(t*0.5))**8);
    const mouth=speaking*Math.abs(Math.sin(t*11.3)*0.6+Math.sin(t*7.1)*0.4);
    morph('mouthOpen',mouth*0.55);morph('pucker',speaking*Math.max(0,Math.sin(t*5.3+1))*0.35);
    const bt=(t*0.31+0.37*Math.sin(t*0.13))%1;
    morph('blink',act==='lie'||act==='fall'&&t>0.7&&t<=1.2?1:bt<0.035?Math.sin(bt/0.035*Math.PI):0);
    if(act)actor(act,t,weight,walk?speed:0);
    if(gait&&(act==='stick'||act==='staff'))gait.cane(cycle,speed,act,style,slope);
    // the head turned toward somebody (radians, + to their left), over whatever else they are doing
    if(gaze){rig.turnOn('neck_01',about(Y,gaze*0.4));rig.turnOn('head',about(Y,gaze*0.6))}
  };
}

// The same motion for another copy of a body on this skeleton (the light copies a crowd is drawn from): pose(t,speed,talk,...) moves the bones of
// `model`, which hangs on `root`.
export function personMotion(model,body,wander=0){
  const rig=rigOf(model),root=new THREE.Group();relax(model,rig,OWN[body]?.legs);root.add(model);root.userData.y0=0;
  return {root,pose:animate(rig,()=>{},root,{body,wander}),gait:createGait(rig,root,{skirt:!!OWN[body]?.skirt,sole:OWN[body]?.sole,heel:OWN[body]?.heel})};
}

// Pointed ears for one person: the tips of the skin's ears are drawn up and back. That person's skin gets a geometry of its own (marked
// userData.own, for whoever throws the person away to dispose); everybody else keeps the shared one.
function pointEars(model){
  model.updateMatrixWorld(true);const eye=model.getObjectByName('eye_l');if(!eye)return;
  const E=eye.getWorldPosition(new THREE.Vector3()),p=new THREE.Vector3(),D=new THREE.Matrix4(),Di=new THREE.Matrix4();
  model.traverse(m=>{
    if(!m.isSkinnedMesh||m.material.name!=='skin')return;
    D.copy(m.skeleton.bones[0].matrixWorld).multiply(m.skeleton.boneInverses[0]).multiply(m.bindMatrix);Di.copy(D).invert();
    const from=m.geometry.attributes.position,all=[];let wide=0,top=0;
    for(let i=0;i<from.count;i++){const q=p.fromBufferAttribute(from,i).applyMatrix4(D).clone();all.push(q);if(Math.abs(q.y-E.y)<0.035&&Math.abs(q.x)<0.11)wide=Math.max(wide,Math.abs(q.x))}
    for(const q of all)if(Math.abs(q.y-E.y)<0.06&&Math.abs(q.x)>wide-0.012&&Math.abs(q.x)<=wide)top=Math.max(top,q.y);
    if(!top)return;
    const to=new Float32Array(from.count*3);
    all.forEach((q,i)=>{const ax=Math.abs(q.x),w=ax>wide+0.001?0:ss(wide-0.018,wide-0.004,ax)*ss(top-0.024,top-0.002,q.y)*(q.y<top+0.004?1:0);
      q.x+=Math.sign(q.x)*w*w*0.006;q.y+=w*w*0.022;q.z-=w*w*0.009;q.applyMatrix4(Di).toArray(to,i*3)});
    const g=m.geometry.clone();g.setAttribute('position',new THREE.BufferAttribute(to,3));g.userData.own=true;m.geometry=g;
  });
}

// ---- only the arms, for a view from a person's own eyes (own-arms.js) ----
// The same mesh, dyes and bones as the whole person, cut down to what hangs on one arm; a cut is made once a body and shared.
const ARM=/^(upperarm|lowerarm|hand|thumb|index|middle|ring|pinky)_/,cuts=new WeakMap();
function cutArm(m,side){
  const g=m.geometry;let C=cuts.get(g);if(!C)cuts.set(g,C={});if(side in C)return C[side];
  const names=m.skeleton.bones.map(b=>ARM.test(b.name)&&b.name.endsWith('_'+side)),J=g.attributes.skinIndex,W=g.attributes.skinWeight,I=g.index,map=new Map(),index=[],n=g.attributes.position.count,on=new Uint8Array(n);
  for(let i=0;i<n;i++){let w=0;for(let k=0;k<4;k++)if(names[J.getComponent(i,k)])w+=W.getComponent(i,k);on[i]=w>0.5?1:0}
  for(let i=0;i<I.count;i+=3){const t=[I.getX(i),I.getX(i+1),I.getX(i+2)];if(t.every(v=>on[v]))for(const v of t){if(!map.has(v))map.set(v,map.size);index.push(map.get(v))}}
  if(!index.length)return C[side]=null;
  const out=new THREE.BufferGeometry(),from=[...map.keys()];
  for(const [name,a] of Object.entries(g.attributes)){const s=a.itemSize,b=new Float32Array(from.length*s);from.forEach((v,i)=>{for(let k=0;k<s;k++)b[i*s+k]=a.getComponent(v,k)});out.setAttribute(name,new THREE.BufferAttribute(b,s))}
  // what the shoulder and the chest pull at too goes with the upper arm alone, or it would stretch as the arm goes out
  const top=m.skeleton.bones.findIndex(b=>b.name==='upperarm_'+side),Jo=out.attributes.skinIndex,Wo=out.attributes.skinWeight;
  for(let i=0;i<from.length;i++)for(let k=0;k<4;k++)if(Wo.getComponent(i,k)&&!names[Jo.getComponent(i,k)])Jo.setComponent(i,k,top);
  out.setIndex(index);g.addEventListener('dispose',()=>out.dispose());return C[side]=out;
}
// o: a recipe as sharedPersonModel takes it. Resolves to {root,arms:{l:[meshes],r:[meshes]},rig,eye} in the model's own frame (x to the person's
// left, y up, z ahead), or null where bodies can't load. Nothing moves it but its owner.
export const sharedArms=o=>new Promise(ok=>{
  const R=recipe({...o,items:[]});if(!canLoad()&&!loaded[R.body])return ok(null);
  whenBody(R.body,file=>{try{
    const model=cloneSkinned(file.near),root=new THREE.Group(),arms={l:[],r:[]},all=[];root.add(model);model.traverse(m=>{if(m.isSkinnedMesh)all.push(m)});
    dress(model,R);const rig=rigOf(model);relax(model,rig);
    const l=rig.at('eye_l'),r=rig.at('eye_r'),eye=l&&r?l.add(r).multiplyScalar(0.5):new THREE.Vector3(0,1.6,0.08);
    for(const m of all){
      if(m.visible)for(const side of ['l','r']){const g=cutArm(m,side);if(!g)continue;
        const q=new THREE.SkinnedMesh(g,m.material);q.name=m.name+'_'+side;q.position.copy(m.position);q.quaternion.copy(m.quaternion);q.scale.copy(m.scale);m.parent.add(q);q.updateMatrixWorld(true);q.bind(m.skeleton,m.bindMatrix);
        q.frustumCulled=false;q.castShadow=false;q.receiveShadow=true;arms[side].push(q)}
      m.removeFromParent()}
    for(const m of all)if(![...arms.l,...arms.r].some(q=>q.material===m.material))m.material.dispose();
    ok({root,arms,rig,eye});
  }catch(e){console.warn('A pair of arms could not be made:',e?.message||e);ok(null)}});
});

const FAR=6;   // meters from the camera; the switch back is a little nearer, so nobody flickers on the line
function* build3D(R,file){
  const model=cloneSkinned(file.near),skinned=o=>{const l=[];o.traverse(m=>{if(m.isSkinnedMesh)l.push(m)});return l};
  const near=skinned(model),far=[];
  // the parts share one set of bones: one skeleton updated a frame, not one for each part
  const one=near[0].skeleton,same=k=>k.bones.every((b,i)=>b===one.bones[i])&&k.boneInverses.every((m,i)=>m.equals(one.boneInverses[i]));
  for(const m of near)if(m.skeleton!==one&&same(m.skeleton)){m.skeleton.dispose();m.skeleton=one}
  // the light copy hangs on those same bones, so one pose moves both
  if(file.far){
    let bones=null;
    for(const f of skinned(cloneSkinned(file.far))){
      bones??=new THREE.Skeleton(f.skeleton.bones.map(b=>model.getObjectByName(b.name)),f.skeleton.boneInverses);
      f.bind(bones,f.bindMatrix);near[0].parent.add(f);far.push(f);
    }
  }
  if(R.ears==='pointed')pointEars(model);
  yield;
  // what a player has put on over their outfit (aritor-wear.js), on the same bones
  if(R.items){const m=near[0];for(const w of wearMeshes(model,R.body.slice(7),R.items)){
    const q=new THREE.SkinnedMesh(w.geometry,w.material);q.name=w.name;q.position.copy(m.position);q.quaternion.copy(m.quaternion);q.scale.copy(m.scale);m.parent.add(q);q.updateMatrixWorld(true);q.bind(one,m.bindMatrix);near.push(q)}}
  if(R.hairStyle&&figureHairReady(R.hairStyle)){
    const m=near[0],hair=new THREE.SkinnedMesh(yield* figureHairSteps(model,R.body,R.hairStyle,R.ears==='pointed',headCover(R.items)),figureHairMaterial());
    hair.name='HairStyle';hair.position.copy(m.position);hair.quaternion.copy(m.quaternion);hair.scale.copy(m.scale);m.parent.add(hair);hair.updateMatrixWorld(true);hair.bind(one,m.bindMatrix);near.push(hair);
  }
  // without hair the crown is closed with skin
  if(R.bare&&R.body.startsWith('aritor-')){const s=yield* scalpSteps(model,R.body);if(s){const m=s.head,q=new THREE.SkinnedMesh(s.geometry,s.material);q.name='Scalp';
    q.position.copy(m.position);q.quaternion.copy(m.quaternion);q.scale.copy(m.scale);m.parent.add(q);q.updateMatrixWorld(true);q.bind(one,m.bindMatrix);m.geometry=s.bare;m.material=m.material.clone();m.material.userData.shave=s.clean;near.push(q)}}
  yield;
  const morph=dress(model,R);
  yield;
  const rig=rigOf(model);relax(model,rig,OWN[R.body]?.legs);
  // the renderer asks every LOD, for each camera, what to show
  const hips=new THREE.LOD(),at=new THREE.Vector3(),eye=new THREE.Vector3(),groups=[near,far].map(l=>l.filter(m=>m.visible));let isFar=null;
  hips.update=cam=>{
    const d=eye.setFromMatrixPosition(cam.matrixWorld).distanceTo(at.setFromMatrixPosition(hips.matrixWorld))/(cam.zoom||1),f=far.length>0&&d>(isFar?FAR*0.92:FAR);
    if(f!==isFar){isFar=f;for(const m of groups[0])m.visible=!f;for(const m of groups[1])m.visible=f}
  };
  hips.add(model);hips.userData.y0=0;hips.update(new THREE.PerspectiveCamera());
  const pose=animate(rig,morph,hips,R);
  return {g:hips,pose:(...a)=>{pose(...a);model.userData.face()}};
}

// A person on the shared body. o: as recipe() above. pose(t,{speed,talk,attack,armUp}), the same as the market person's.
export function sharedPersonModel(o={}){
  const R=recipe(o);
  const root=new THREE.Group();root.scale.setScalar(o.scale||1);root.userData.skin=R.skin;
  // the stand-in: the market person in the same colors
  const stand=marketPersonModel({...o,robe:R.robe,wrap:R.wrap||undefined,skin:R.skin,sash:R.sash,beard:R.beard,beardColor:R.beardColor,scale:1});
  root.add(stand);
  let live=null;
  root.userData.pose=(t,speed=0,talk=0,attack=0,armUp=0,act=null,weight=1,gaze=0,style=null,slope=null,step=null)=>{
    if(live)live.pose(t,speed,talk,attack,armUp,act,weight,gaze,style,slope,step);
    else stand.userData.pose(t,{speed,talk,attack,armUp});
  };
  const failed=e=>{live=null;console.warn('The shared NPC body could not be dressed, so this person keeps the simple look:',e?.message||e)};
  const show=made=>{if(made){live=made;root.remove(stand);root.add(live.g)}};
  // Somebody with a player's own things, or without their hair, takes a while to build the first time: that is done a few ms at a time, and the
  // simple look (or whoever is shown meanwhile) stands until it is done. userData.gone: thrown away, so nothing more is built.
  const make=file=>{
    const gone=()=>!!root.userData.gone;
    if(!R.items&&!R.bare){try{show(run(build3D(R,file)))}catch(e){failed(e)}return}
    (R.items?prepareWear(file.near,R.body.slice(7),R.items):Promise.resolve()).then(()=>gone()?undefined:sliced(build3D(R,file),gone)).then(show).catch(failed);
  };
  // (a picked hairstyle is waited for; should it not load, the body keeps the hair it came with)
  whenBody(R.body,file=>{
    if(!R.hairStyle||figureHairReady(R.hairStyle))return make(file);
    loadFigureHair(R.hairStyle).then(()=>make(file),e=>{console.warn('A hairstyle did not load:',e?.message||e);R.hairStyle=undefined;R.hide=R.hide?.filter(n=>n!=='Hair'&&n!=='Twists'&&n!=='HairPin');make(file)});
  });
  root.userData.shared=()=>!!live;   // true once the 3D body has replaced the stand-in
  return adaptPose(root,['speed','talk','attack','armUp','act','weight','gaze','style','slope','step']);
}
