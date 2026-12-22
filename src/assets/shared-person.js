// The shared 3D person: one rigged, skinned human body that every 3D NPC is dressed and shaped from, so they all match.
// The body, robe, apron, head wrap, turban bands, hair and beard were made once in Blender with MPFB 2 (MakeHuman's CC0 body); docs/npc-base.md says how
// to rebuild it. It ships as models/npc-base.glb next to index.html and loads once, the first time a scene asks for a person.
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

export const NPC_BASE_URL='models/npc-base.glb';

// The body's shape and face morphs (0..1 each), as the model file names them:
//   heavy, thin, muscular, old           build and age
//   african, asian, caucasian            face shape only (height and build stay)
//   noseBroad, noseLong, jawStrong, cheeksFull
//   mouthOpen, smile, blink, browsUp     expressions (the pose drives mouthOpen and blink)
export const NPC_SHAPES=['heavy','thin','muscular','old','african','asian','caucasian','noseBroad','noseLong','jawStrong','cheeksFull','smile','browsUp'];

// ---- loading the model file, once ----
let base=null,pending=null;
const waiting=[];
function canLoad(){return typeof document!=='undefined'&&typeof location!=='undefined'&&/^https?:$/.test(location.protocol)}
function whenBase(fn){
  if(base){fn(base);return}
  waiting.push(fn);
  if(pending||!canLoad())return;
  pending=new GLTFLoader().setMeshoptDecoder(MeshoptDecoder).loadAsync(NPC_BASE_URL).then(g=>{
    base=g.scene;for(const f of waiting.splice(0))f(base);
  },e=>{waiting.length=0;console.warn('The shared NPC body did not load, so people keep their simple look:',e?.message||e)});
}

// Hands over an already loaded copy of the model file's scene (for checks that run outside a browser, which load it themselves).
export function setNpcBase(scene){base=scene;for(const f of waiting.splice(0))f(base)}

// ---- the recipe: colors and shape for one person ----
// o: seed, robe, wrap (false for none), skin, sash, apron (a color, or nothing for none), beard (true/false), beardColor,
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
  return {robe,wrap,skin,sash,apron:o.apron,shape,beard,beardColor,hair:o.hair??beardColor,trim};
}

// Every mesh gets its own copy of its materials, colored from the recipe, and the shape morphs set.
function dress(model,R){
  const colors={skin:R.skin,robe:R.robe,sash:R.sash,apron:R.apron??0xefe6d2,wrap:R.wrap||0xf3ecdc,trim:R.trim};
  // hair, beard and brows are eight stacked shells each (hair0..7, beard0..7, brow0..7); the inner ones darker, like the roots
  for(let k=0;k<8;k++){const f=0.62+0.38*k/7;colors['hair'+k]=new THREE.Color(R.hair).multiplyScalar(f).getHex();
    colors['beard'+k]=new THREE.Color(R.beardColor).multiplyScalar(f).getHex();colors['brow'+k]=colors['hair'+k]}
  const meshes=[];
  model.traverse(m=>{
    if(!m.isMesh)return;
    m.material=m.material.clone();
    const c=colors[m.material.name];if(c!=null)m.material.color.setHex(c);
    if(m.material.name==='skin'){m.material.roughness=m.material.roughnessMap?1:0.62;m.material.metalness=0}   // the map holds the skin's own roughness
    if(m.material.name==='eye'){m.material.roughness=0.12}
    m.castShadow=!/^(hair|beard|brow)\d$/.test(m.material.name);   // the hair shells would cast a speckled shadow
    m.receiveShadow=true;m.frustumCulled=false;
    if(m.morphTargetDictionary)meshes.push(m);
  });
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
  'hand_l','hand_r','thigh_l','thigh_r','calf_l','calf_r','foot_l','foot_r'];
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
function animate(rig,morph,hips){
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
    // the face: speaking for a few seconds after a conversation starts, then now and then; and blinking
    const since=t-talkFrom,speaking=talk*(since<4?1:Math.max(0,Math.sin(t*0.5))**8);
    morph('mouthOpen',speaking*Math.abs(Math.sin(t*11.3)*0.6+Math.sin(t*7.1)*0.4)*0.55);
    const bt=(t*0.31+0.37*Math.sin(t*0.13))%1;
    morph('blink',bt<0.035?Math.sin(bt/0.035*Math.PI):0);
  };
}

function build3D(o,R){
  const model=cloneSkinned(base);
  const morph=dress(model,R);
  const rig=rigOf(model);relax(model,rig);
  const hips=new THREE.Group();hips.add(model);hips.userData.y0=0;
  return {g:hips,pose:animate(rig,morph,hips)};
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
  whenBase(()=>{
    try{live=build3D(o,R);root.remove(stand);root.add(live.g)}
    catch(e){live=null;console.warn('The shared NPC body could not be dressed, so this person keeps the simple look:',e?.message||e)}
  });
  root.userData.shared=()=>!!live;   // true once the 3D body has replaced the stand-in
  return adaptPose(root,['speed','talk','attack','armUp']);
}
