// Character models: the player-facing people. Import them from here, never from the kit files directly.
//   rangerModel()                       a ranger as a plain THREE.Group of primitives (src/ranger-model.js)
//   KEEPER + bakeRecipe(KEEPER) ...     the Keeper, a sculpted NPC recipe (src/npc_recipes.js) baked by the NPC kit (src/npc_kit.js);
//                                       posing is in src/characters/keeper.js, so the catalog entry hands back the baked parts
//   personModel(o)                      the Wheel's toy person: a parametric humanoid rig of rounded parts; pose(t,{armL,armR,head,chest,mouth,sit}) (src/wheel-breaks.js)
//   groundskeeperModel()                the haunted house's Groundskeeper: a merged, vertex-colored model that stalks the courtyard;
//                                       pose(t,{state,x,z,face}) places it and bobs it while it chases (src/characters/groundskeeper.js decides when)
//   blockIslanderModel({seed})         the blocky island's squat cube islanders; pose(t,{speed,state,attack,fallen})
// npc_*.js and sculpt.js stay where they are: build.mjs hashes them (and src/assets/props.js) into the bake-cache key.
export {rangerModel} from '../ranger-model.js';
export {KEEPER} from '../npc_recipes.js';
export {bakeRecipe,bakeRecipeIdle,bakeIsDone,bakeStarted,bakeExport,bakePrime,KIT_HASH} from '../npc_kit.js';

// The Groundskeeper (haunted house): the courtyard's guard, in a green coat and a wide hat, with a bone-pale face, glowing eyes and a long pole in one hand.
// Built from the batcher in src/lib/batch.js, vertex-colored, one body mesh plus a glow child for the eyes.
import {batch} from '../lib/batch.js';
import {painted,glow} from '../lib/materials.js';
import {adaptPose,bob} from '../lib/anim.js';
import * as THREE from 'three';
import {TAU} from '../lib/math.js';
import {mat,part,grp,limb} from './toy.js';
export function groundskeeperModel(){
  const coat=0x37483e,hide=0x524a44,bone=0xb5a691,iron=0x303638,gold=0xbb8f53,brown=0x6c3e31;
  const b=batch(painted({roughness:.89})),g=batch();
  b.ellipsoid(coat,0,.53,0,.27,.37,.21);
  for(const x of [-.11,.11]){
    b.box(hide,x,.18,0,.13,.35,.13);
    b.box(iron,x,.065,.041,.16,.13,.24);
  }
  b.ellipsoid(bone,0,.87,.034,.135,.145,.123);
  b.box(hide,0,.97,.027,.34,.047,.30);
  b.ellipsoid(hide,0,1.02,.014,.13,.10,.116);
  b.box(iron,0,.47,.16,.43,.059,.12);
  b.box(gold,0,.47,.23,.082,.066,.022);
  for(const x of [-.05,.05])g.ellipsoid(0xf5a55d,x,.873,.145,.023,.018,.014);
  b.pipe(coat,[-.19,.69,.01],[-.26,.46,.21],.075);
  b.pipe(coat,[.19,.69,.04],[.34,.61,.22],.077);
  b.ellipsoid(bone,.34,.60,.24,.062,.059,.067);
  b.pipe(brown,[.34,.3,.24],[.34,1.43,.28],.025);
  b.pipe(iron,[.23,1.40,.27],[.45,1.40,.27],.026);
  for(const x of [.23,.34,.45])b.pipe(iron,[x,1.40,.27],[x,1.59,.30],.015);
  const mesh=b.mesh();
  mesh.add(g.mesh(glow({vertexColors:true})));
  // state 1 = chasing: it bobs on every stride; face is the heading in the maze's x/z plane
  mesh.userData.pose=(t,state=0,x=0,z=0,face=0)=>{mesh.position.set(x,state?bob(t,.05,13):0,z);mesh.rotation.y=Math.PI/2-face};
  return adaptPose(mesh,['state','x','z','face']);
}


// The toy person (the Wheel's breaks, the glitch park set): a parametric humanoid of rounded parts in the maze NPCs' toy proportions. Returns the rig
// {g,legL,legR,chest,armL,armR,head,mouth} (each limb {hip,knee} or {sh,el,hand}); g is the THREE.Group to add to a scene.
// o: skin, top, bottom, shoes, hair, style ('curls','short','pomp','bun'), w (girth), h (height), topMap (texture), sleeve, forearm, eye, brow, browTilt,
// belly, smile, glasses, scale.
export function personModel(o={}){
  const g=new THREE.Group(),S=o.h||1,W=o.w||1,skin=mat(o.skin||0xe8b896,{roughness:0.55}),top=o.topMap?new THREE.MeshStandardMaterial({map:o.topMap,roughness:0.8}):mat(o.top),
        sleeve=mat(o.sleeve||o.top),bottom=mat(o.bottom),shoes=mat(o.shoes||0x2a2420),hair=mat(o.hair||0x3a2414,{roughness:0.9});
  const P={g};
  // legs
  for(const s of[-1,1]){const hip=grp(g,s*0.1*W,0.92*S,0);limb(hip,0.08*W,0.44*S,bottom);const knee=grp(hip,0,-0.44*S,0);limb(knee,0.065*W,0.42*S,bottom);
    part(knee,'box',shoes,0,-0.44*S,0.05,0.1*W,0.07,0.24);P[s<0?'legL':'legR']={hip,knee}}
  // body
  const ch=grp(g,0,0.92*S,0);P.chest=ch;
  part(ch,'ball',bottom,0,0.04,0,0.2*W,0.14,0.15*W);
  part(ch,'cap',top,0,0.3*S,0,0.19*W,0.18*S,0.15*W);
  if(o.belly)part(ch,'ball',top,0,0.2*S,0.08*W,0.2*W,0.2*S,0.16*W);
  part(ch,'ball',top,0,0.5*S,0,0.25*W,0.1,0.15*W);                                       // shoulders
  // arms
  for(const s of[-1,1]){const sh=grp(ch,s*0.24*W,0.5*S,0);limb(sh,0.06*W,0.3*S,sleeve);const el=grp(sh,0,-0.3*S,0);limb(el,0.052*W,0.26*S,o.forearm?mat(o.forearm):skin);
    const hand=part(el,'ball',skin,0,-0.3*S,0.01,0.05,0.06,0.04);P[s<0?'armL':'armR']={sh,el,hand}}
  // head
  part(ch,'cyl',skin,0,0.6*S,0,0.055,0.12,0.055);
  const hd=grp(ch,0,0.74*S,0);P.head=hd;
  part(hd,'ball',skin,0,0,0,0.125,0.14,0.13);
  for(const s of[-1,1]){part(hd,'ball',0xf6f4ee,s*0.045,0.025,0.105,0.026,0.026,0.016);part(hd,'ball',o.eye||0x2a1c12,s*0.045,0.025,0.118,0.012,0.014,0.008);
    part(hd,'ball',skin,s*0.125,0,0,0.025,0.04,0.02);
    const b=part(hd,'box',o.brow||hair,s*0.045,0.065,0.112,0.05,0.012,0.012);b.rotation.z=-s*(o.browTilt||0.08)}
  part(hd,'ball',skin,0,-0.01,0.128,0.022,0.03,0.025);                                     // nose
  P.mouth=part(hd,'box',0x7a2a26,0,-0.065,0.112,0.05,0.012,0.01);
  if(o.smile)part(hd,'box',0xf8f6f0,0,-0.06,0.116,0.042,0.008,0.006);
  if(o.glasses)for(const s of[-1,1]){const r=new THREE.Mesh(new THREE.TorusGeometry(0.03,0.005,6,16),mat(0x2a1e14));r.position.set(s*0.045,0.025,0.125);hd.add(r)}
  const st=o.style||'short';
  if(st==='curls'){for(let i=0;i<34;i++){const a=i/34*TAU*2.3,yy=0.02+(i%5)*0.03,r=0.125-(i%5)*0.012;part(hd,'ball',hair,Math.cos(a)*r,yy+0.04,Math.sin(a)*r*0.95-0.01,0.042)}
    part(hd,'ball',hair,0,0.1,-0.01,0.12,0.07,0.12);part(hd,'ball',hair,0,0.17,-0.06,0.06)}
  else if(st==='pomp'){part(hd,'ball',hair,0,0.08,-0.01,0.13,0.08,0.13);part(hd,'ball',hair,0,0.15,0.05,0.1,0.07,0.09)}
  else if(st==='bun'){part(hd,'ball',hair,0,0.06,-0.02,0.132,0.11,0.13);part(hd,'ball',hair,0,0.12,-0.11,0.06)}
  else{part(hd,'ball',hair,0,0.06,-0.02,0.13,0.1,0.135)}
  g.scale.setScalar(o.scale||1);
  // pose(t,{armL,armR,head,chest,mouth,sit}): each option is applied when given and left alone otherwise, so a scene can mix it with its own motion.
  //   armL/armR [swing x, out z, elbow x] (the limb helper in wheel-breaks.js), head [x,y,z] and chest [x,z] rotations, mouth = its y scale, sit = true folds both legs.
  g.userData.pose=(t,armL,armR,head,chest,mouth,sit)=>{
    for(const [A,v] of [[P.armL,armL],[P.armR,armR]])if(Array.isArray(v)){A.sh.rotation.x=v[0];A.sh.rotation.z=v[1]||0;A.el.rotation.x=v[2]||0}
    if(Array.isArray(head)){P.head.rotation.x=head[0]||0;P.head.rotation.y=head[1]||0;P.head.rotation.z=head[2]||0}
    if(Array.isArray(chest)){P.chest.rotation.x=chest[0]||0;P.chest.rotation.z=chest[1]||0}
    if(mouth!=null)P.mouth.scale.y=mouth;
    if(sit)for(const L of [P.legL,P.legR]){L.hip.rotation.x=-1.5;L.knee.rotation.x=1.5}
  };
  adaptPose(g,['armL','armR','head','chest','mouth','sit']);
  return P;
}

// The blocky island's islanders: squat cube folk in a wide straw hat and a bright wrap, five colorways picked by seed. Feet at y=0, facing +z.
// pose(t,{speed,state,attack,fallen}): speed 0..1 steps and bobs, state 'hide' crouches and peeks, fallen 0..1 tips them over.
const ISLANDER_WRAPS=[0xe0603c,0x2fa39a,0x8a62c8,0xe2a72e,0x3f7fd0];
export function blockIslanderModel({seed=0}={}){
  const i=Math.abs(seed|0)%ISLANDER_WRAPS.length,wrap=ISLANDER_WRAPS[i];
  const M=painted({roughness:0.9}),skin=[0x9a6a48,0xc98f62,0x7a4e34,0xe0ab7c,0xb07a52][i],straw=0xd9bd6a,band=0x6a4a24,pale=0xf2e6c8,ink=0x20160e;
  const root=new THREE.Group(),body=new THREE.Group();root.add(body);
  const t0=batch(M);
  t0.box(wrap,0,0.56,0,0.62,0.46,0.42);                       // the wrap
  t0.box(pale,0,0.68,0,0.64,0.08,0.44);t0.box(pale,0,0.4,0,0.64,0.05,0.44);
  for(const x of [-0.2,-0.07,0.07,0.2])t0.box(pale,x,0.77,0.22,0.06,0.06,0.04);   // shell necklace
  body.add(t0.mesh());
  const head=new THREE.Group();head.position.y=0.79;body.add(head);
  const h=batch(M);
  h.box(skin,0,0.17,0,0.46,0.34,0.38);
  for(const x of [-0.11,0.11]){h.box(pale,x,0.2,0.192,0.11,0.09,0.012);h.box(ink,x+(x<0?0.02:-0.02),0.19,0.2,0.055,0.065,0.012)}
  h.box(0x8a3a2a,0,0.07,0.194,0.14,0.035,0.012);
  h.box(straw,0,0.36,0,0.86,0.06,0.78);h.box(band,0,0.42,0,0.5,0.08,0.44);h.box(straw,0,0.51,0,0.46,0.11,0.4);h.box(straw,0,0.59,0,0.24,0.06,0.22);
  head.add(h.mesh());
  const limb=(x,y,w,len,color,end)=>{
    const g=new THREE.Group();g.position.set(x,y,0);
    const b=batch(M);b.box(color,0,-len/2,0,w,len,w);b.box(end,0,-len-0.04,0.02,w+0.03,0.09,w+0.07);g.add(b.mesh());body.add(g);return g;
  };
  const legs=[-0.16,0.16].map(x=>limb(x,0.34,0.17,0.27,skin,band));
  const arms=[-0.39,0.39].map(x=>limb(x,0.73,0.13,0.3,wrap,skin));
  root.userData.pose=(t,speed=0,state='idle',attack=0,fallen=0)=>{
    const hide=state==='hide',step=Math.sin(t*11)*Math.min(1,speed);
    legs[0].rotation.x=step*0.8;legs[1].rotation.x=-step*0.8;
    arms[0].rotation.x=-step*0.7;arms[1].rotation.x=step*0.7-attack*1.6;
    body.position.y=hide?-0.26:bob(t,0.05,11)*Math.min(1,speed)+Math.sin(t*1.8+i)*0.006;
    for(const l of legs)l.scale.y=hide?0.35:1;
    for(const l of legs)l.position.y=hide?0.34+0.0:0.34;
    body.rotation.x=hide?0.18:0;
    head.rotation.y=hide?Math.sin(t*0.9+i*2)*0.6:Math.sin(t*0.5+i)*0.15;
    root.rotation.z=fallen*1.4;
  };
  return adaptPose(root,['speed','state','attack','fallen']);
}
