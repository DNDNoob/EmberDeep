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
import {mulberry32} from '../lib/rng.js';
import {marketPersonModel,ROBES,WRAPS,SKINS} from './market.js';

// The bodies a person can be built on. Both stand on the same skeleton, so one set of motions drives them; each file loads once, the
// first time a scene asks for someone on it.
//   man     the first body: shape and face morphs, robe, apron, wound wrap, beard
//   woman   a whole head from Google's GNM model, draped clothes, braid and jewelry; the face is the file's own, so of the shape
//           morphs below only `smile` and `browsUp` apply (docs/npc-base.md, "The woman")
export const NPC_BODIES={man:'models/npc-base.glb',woman:'models/npc-woman.glb'};

// The body's shape and face morphs (0..1 each), as the model file names them:
//   heavy, thin, muscular, old           build and age
//   african, asian, caucasian            face shape only (height and build stay)
//   noseBroad, noseLong, jawStrong, cheeksFull
//   mouthOpen, smile, blink, browsUp     expressions (the pose drives mouthOpen and blink)
export const NPC_SHAPES=['heavy','thin','muscular','old','african','asian','caucasian','noseBroad','noseLong','jawStrong','cheeksFull','smile','browsUp'];

// ---- loading a body's model file, once ----
const loaded={},waiting={};
function canLoad(){return typeof document!=='undefined'&&typeof location!=='undefined'&&/^https?:$/.test(location.protocol)}
function arrive(body,scene){loaded[body]=scene;for(const f of (waiting[body]||[]).splice(0))f(scene)}
function whenBody(body,fn){
  if(loaded[body]){fn(loaded[body]);return}
  const first=!waiting[body];(waiting[body]??=[]).push(fn);
  if(!first||!canLoad())return;
  new GLTFLoader().setMeshoptDecoder(MeshoptDecoder).loadAsync(NPC_BODIES[body]).then(g=>arrive(body,g.scene),
    e=>{waiting[body].length=0;console.warn('A shared NPC body did not load, so people keep their simple look:',e?.message||e)});
}

// Hands over an already loaded copy of a body's scene (for checks that run outside a browser, which load it themselves).
export function setNpcBody(body,scene){arrive(body,scene)}

// ---- the recipe: colors and shape for one person ----
// o: body ('man' by default, or 'woman'), seed, robe, wrap (false for none), skin, sash, apron (a color, or nothing for none), beard (true/false), beardColor,
// hair (a color; the beard's by default), trim (the hem and cuffs; a darker robe by default), shape {name:0..1}, scale.
// The colors are drawn from the seed exactly as the market person draws them, so a person keeps their colors when they switch.
function recipe(o){
  const r=mulberry32((o.seed|0)+7);
  const robe=o.robe??ROBES[Math.floor(r()*ROBES.length)],wrap=o.wrap??WRAPS[Math.floor(r()*WRAPS.length)],skin=o.skin??SKINS[Math.floor(r()*SKINS.length)];
  const sash=o.sash??WRAPS[Math.floor(r()*WRAPS.length)];
  // a gentle, seeded mix of build and face so no two people share a face
  const s=mulberry32((o.seed|0)*9301+49297),pick=a=>a*s();
  const shape={heavy:pick(0.5),thin:pick(0.3),muscular:pick(0.4),old:pick(0.5),african:pick(0.6),asian:pick(0.4),caucasian:pick(0.4),
    noseBroad:pick(0.6),noseLong:pick(0.5),jawStrong:pick(0.6),cheeksFull:pick(0.5),smile:0.15+pick(0.2),browsUp:0,...(o.shape||{})};
  const beard=o.beard??mulberry32((o.seed|0)+11)()<0.4,beardColor=o.beardColor??0x2a1c14;
  const trim=o.trim??new THREE.Color(robe).multiplyScalar(0.62).getHex();
  return {body:NPC_BODIES[o.body]?o.body:'man',robe,wrap,skin,sash,apron:o.apron,shape,beard,beardColor,hair:o.hair??beardColor,trim,wander:(o.seed|0)*1.7};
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
	irradiance = max( ( vec3( dot( geometryNormal, directLight.direction ) ) + bleed ) / ( 1.0 + bleed ), 0.0 ) * directLight.color;`);
const bleeds=sh=>{sh.fragmentShader=sh.fragmentShader.replace('#include <lights_physical_pars_fragment>',SKIN_BLEED)};
// Hair is cut out of its texture, and the smaller copies used at a distance average the strands away: raise the alpha with the distance.
const strands=sh=>{sh.fragmentShader=sh.fragmentShader.replace('#include <alphatest_fragment>',
  `#ifdef USE_MAP
	{ vec2 tx = vMapUv * vec2( textureSize( map, 0 ) ), ax = dFdx( tx ), ay = dFdy( tx );
	diffuseColor.a *= 1.0 + 0.3 * max( 0.0, 0.5 * log2( max( dot( ax, ax ), dot( ay, ay ) ) ) ); }
#endif
	#include <alphatest_fragment>`)};

// Every mesh gets its own copy of its materials, colored from the recipe, and the shape morphs set.
function dress(model,R){
  const colors={skin:R.skin,robe:R.robe,sash:R.sash,apron:R.apron??0xefe6d2,wrap:R.wrap||0xf3ecdc,trim:R.trim};
  // hair, beard and brows are eight stacked shells each (hair0..7, beard0..7, brow0..7); the inner ones darker, like the roots
  for(let k=0;k<8;k++){const f=0.62+0.38*k/7;colors['hair'+k]=new THREE.Color(R.hair).multiplyScalar(f).getHex();
    colors['beard'+k]=new THREE.Color(R.beardColor).multiplyScalar(f).getHex();colors['brow'+k]=colors['hair'+k]}
  // the woman's hair, trims, beads and brass keep their painted colors; her cloth is painted at 0.8 so folds can be lighter than its dye
  const woman=R.body==='woman',lift=woman?1.25:1;
  if(woman){delete colors.trim;Object.assign(colors,{handskin:R.skin,skirt:R.robe,tunic:0xd8c9a6,drape:R.wrap||0xf3ecdc,tails:R.sash})}
  const meshes=[],mats=[];
  model.traverse(m=>{
    if(!m.isMesh)return;
    const q=m.material=m.material.clone(),n=q.name,skin=n==='skin'||n==='handskin',hair=q.alphaTest>0;
    const c=colors[n];if(c!=null)q.color.setHex(c).multiplyScalar(lift);
    if(skin){q.roughness=q.roughnessMap?1:0.62;q.metalness=0}   // the map holds the skin's own roughness
    if(n==='eye'&&!woman)q.roughness=0.12;
    q.envMap=streetLight();q.envMapIntensity=n==='eye'?0.55:1;mats.push(q);
    if(skin||hair){q.onBeforeCompile=skin?bleeds:strands;q.customProgramCacheKey=()=>skin?'npc-skin':'npc-strands'}
    m.castShadow=!/^(hair|beard|brow)\d$/.test(n)&&n!=='lash'&&n!=='eye';   // the hair shells would cast a speckled shadow
    m.receiveShadow=true;m.frustumCulled=false;
    if(m.morphTargetDictionary)meshes.push(m);
  });
  // the glow turns with the person: ahead is where they face
  const ahead=new THREE.Vector3();
  model.userData.face=()=>{model.getWorldDirection(ahead);const a=Math.atan2(ahead.x,ahead.z);for(const q of mats)q.envMapRotation.y=a};
  // the apron, the wrap with its turban bands and the beard are worn only when the recipe has them
  const show=(name,on)=>{const o=model.getObjectByName(name);if(o)o.visible=on};
  show('Apron',R.apron!=null&&R.apron!==false);show('Wrap',R.wrap!==false);show('Turban',R.wrap!==false);show('Beard',!!R.beard);
  const morph=(name,v)=>{for(const m of meshes){const i=m.morphTargetDictionary[name];if(i!=null)m.morphTargetInfluences[i]=v}};
  for(const k of NPC_SHAPES)morph(k,R.shape[k]||0);
  return morph;
}

// ---- posing the bones ----
// Each turn is a rotation in the model's own frame (x to the person's left, y up, z forward), taken at the bone, so a
// child bone carries its parent's turn along. rest() records the current pose as the frame the turns start from.
const BONES=['pelvis','spine_01','spine_02','spine_03','neck_01','head','clavicle_l','clavicle_r','upperarm_l','upperarm_r','lowerarm_l','lowerarm_r',
  'hand_l','hand_r','eye_l','eye_r','thigh_l','thigh_r','calf_l','calf_r','foot_l','foot_r'];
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
  const reset=()=>{for(const n in J)J[n].b.quaternion.copy(J[n].rest)};
  const at=n=>J[n]?.b.getWorldPosition(new THREE.Vector3());
  return {J,rest,turn,reset,at};
}
const about=(axis,a)=>new THREE.Quaternion().setFromAxisAngle(axis,a);
const both=(...qs)=>qs.reduce((p,q)=>p.multiply(q),new THREE.Quaternion());

// The model file stands in MPFB's A-pose. Bring the arms down to the sides, the elbows a little bent and the fingers relaxed,
// and record that as the rest pose that every frame's motion starts from.
function relax(model,rig){
  rig.rest();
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
// gesture); attack 0..1 swings the right arm; armUp 0..1 raises the left arm (a seller calling out). Blinks on its own.
function animate(rig,morph,hips,R){
  let talkFrom=-1e9,wasTalk=0;
  return (t,speed=0,talk=0,attack=0,armUp=0)=>{
    rig.reset();
    const ph=t*7.5,idle=1-speed;
    // breathing and a slow weight shift
    const breath=sway(t,0.025,1.7);
    rig.turn('spine_02',about(X,-breath));rig.turn('spine_03',about(X,-breath*0.6));
    rig.turn('pelvis',about(Z,sway(t,0.03*idle,0.4)));rig.turn('spine_01',about(Z,-sway(t,0.03*idle,0.4)));
    // walking: hips swing the legs, knees bend on the way through, arms swing against the legs. The stride is short, as in a
    // long robe, so the legs stay inside the skirt
    const step=sway(ph,0.3*speed);
    rig.turn('thigh_l',about(X,-step));rig.turn('thigh_r',about(X,step));
    rig.turn('calf_l',about(X,Math.max(0,Math.sin(ph+1.4))*0.5*speed));rig.turn('calf_r',about(X,Math.max(0,Math.sin(ph+1.4+Math.PI))*0.5*speed));
    hips.position.y=hips.userData.y0+Math.abs(Math.sin(ph))*0.03*speed;
    // talking: nods and a slow look around, an open hand now and then
    if(talk>0&&!wasTalk)talkFrom=t;wasTalk=talk;
    const look=sway(t,0.28*idle*(1-talk*0.7),0.7);
    rig.turn('neck_01',about(Y,look*0.4));rig.turn('head',both(about(Y,look*0.6),about(X,talk?sway(t,0.07*talk,4.5)+0.05:sway(t,0.03,0.9))));
    const gesture=talk*Math.max(0,Math.sin(t*0.9))**2;
    // left arm: the swing, the seller's raised arm
    rig.turn('upperarm_l',both(about(X,step*1.2-armUp*2.5),about(Z,armUp*0.25)));
    rig.turn('lowerarm_l',about(X,-armUp*0.5));
    // right arm: the swing, the talking hand, the strike
    const strike=attack>0?Math.sin(Math.min(1,attack)*Math.PI):0;
    rig.turn('upperarm_r',both(about(X,-step*1.2-gesture*0.5-strike*2.3),about(Z,-gesture*0.2)));
    rig.turn('lowerarm_r',about(X,-gesture*1.1-strike*0.6));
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
    morph('blink',bt<0.035?Math.sin(bt/0.035*Math.PI):0);
  };
}

function build3D(R,file){
  const model=cloneSkinned(file);
  const morph=dress(model,R);
  const rig=rigOf(model);relax(model,rig);
  const hips=new THREE.Group();hips.add(model);hips.userData.y0=0;
  const pose=animate(rig,morph,hips,R);
  return {g:hips,pose:(...a)=>{pose(...a);model.userData.face()}};
}

// A person on the shared body. o: as recipe() above. pose(t,{speed,talk,attack,armUp}), the same as the market person's.
export function sharedPersonModel(o={}){
  const R=recipe(o);
  const root=new THREE.Group();root.scale.setScalar(o.scale||1);
  // the stand-in: the market person in the same colors
  const stand=marketPersonModel({...o,robe:R.robe,wrap:R.wrap||undefined,skin:R.skin,sash:R.sash,beard:R.beard,beardColor:R.beardColor,scale:1});
  root.add(stand);
  let live=null;
  root.userData.pose=(t,speed=0,talk=0,attack=0,armUp=0)=>{
    if(live)live.pose(t,speed,talk,attack,armUp);
    else stand.userData.pose(t,{speed,talk,attack,armUp});
  };
  whenBody(R.body,file=>{
    try{live=build3D(R,file);root.remove(stand);root.add(live.g)}
    catch(e){live=null;console.warn('The shared NPC body could not be dressed, so this person keeps the simple look:',e?.message||e)}
  });
  root.userData.shared=()=>!!live;   // true once the 3D body has replaced the stand-in
  return adaptPose(root,['speed','talk','attack','armUp']);
}
