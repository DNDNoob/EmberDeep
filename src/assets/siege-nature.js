// The landscape of the Keep Siege fields beyond the meadow (src/keep-siege-scenery.js places them): a snow-laden pine, a red mesa, a
// cluster of ice splinters, a black bog pool with a glowing rim, a dead tree, a clump of reeds
// and the war camp's way post. Merged, vertex-colored meshes; base at y=0,
// meters. Each model is one mesh under its root (the post has two boards), so a field can instance root.children[0].
import * as THREE from 'three';
import {painted,glow} from '../lib/materials.js';
import {adaptPose} from '../lib/anim.js';
import {mulberry32} from '../lib/rng.js';
import {TAU} from '../lib/math.js';
import {part,turn,tint,TIMBER,DARK,GOLD,EMBER} from './siege-kit.js';

const model=(...meshes)=>{const root=new THREE.Group();root.add(...meshes);root.userData.pose=()=>{};return adaptPose(root,[])};

/** A tall pine with snow lying on every tier, about 4.6 m. */
export const siegePineModel=()=>model(part('siege-pine',b=>{
  b.pipe(0x4a3426,[0,0,0],[0,1.2,0],0.17);
  for(let i=0;i<5;i++){
    const y=0.8+i*0.72,r=1.45-i*0.24,h=1.25-i*0.08;
    b.cone(i%2?0x274a46:0x1f3f40,0,y+h/2,0,r,h,r,i*0.7);
    b.cone(0xe8f2fa,0,y+h*0.72,0,r*0.56,h*0.56,r*0.56,i*0.7);
    for(let j=0;j<5;j++){const a=j/5*TAU+i;b.ellipsoid(0xdcebf6,Math.sin(a)*r*0.72,y+0.16,Math.cos(a)*r*0.72,r*0.21,0.065,r*0.21)}
  }
},painted({roughness:0.9,flatShading:true}),{detail:0}));   // a field holds over a hundred, so the snow clumps are 20 triangles

/** A flat-topped tower of banded red rock, about 8 m tall and 6 m across. seed varies its shape. */
export function siegeMesaModel(seed=0){
  const variant=((seed|0)%3+3)%3;
  return model(part('siege-mesa:'+variant,()=>{
    const r=mulberry32(variant+91),out=[],bands=[0x8e3f2a,0xb0573a,0x9a4630,0xc46e45,0xa34c33,0xd08a58];
    let y=0,R=3.2;
    for(let i=0;i<9;i++){
      const h=i?0.55+r()*0.65:1.5,top=R*(i%3===2?0.9:0.985);
      out.push(tint(new THREE.CylinderGeometry(top,R,h,7+variant),bands[(i+variant)%bands.length],{y:y+h/2,x:(r()-0.5)*0.35,z:(r()-0.5)*0.35,q:turn(0,r()*TAU,0)}));
      y+=h;R=top*(i%3===2?1.04:1);
    }
    out.push(tint(new THREE.CylinderGeometry(R*0.85,R,0.3,7+variant),0xd8a06a,{y:y+0.15}));
    // fallen blocks round the foot
    for(let i=0;i<7;i++){const a=r()*TAU,s=0.4+r()*0.8;out.push(tint(new THREE.DodecahedronGeometry(s,0),bands[i%3],{x:Math.sin(a)*3.3,y:s*0.4,z:Math.cos(a)*3.3}))}
    return out;
  },painted({roughness:0.95,flatShading:true})));
}

/** Splinters of blue ice standing out of the snow, about 1 m. */
export const siegeIceShardsModel=()=>model(part('siege-ice',b=>{
  b.ellipsoid(0xdcebf6,0,0.02,0,0.62,0.14,0.55);
  [[0,0,1,0],[0.28,0.12,0.62,-0.4],[-0.3,0.05,0.72,0.35],[0.08,-0.3,0.48,0.1],[-0.14,0.28,0.4,-0.15]].forEach(([x,z,h,lean],i)=>
    b.cone(i%2?0x9fd8f4:0x6ab8e6,x,h/2,z,0.13+h*0.06,h,0.13+h*0.06,turn(z*0.6,0,lean)));
},painted({roughness:0.14,metalness:0.15,flatShading:true,emissive:0x0c2c44})));

/** A bleached dead tree with bare forked limbs, about 5 m tall. seed varies the limbs. */
export function siegeDeadTreeModel(seed=0){
  const variant=((seed|0)%3+3)%3;
  return model(part('siege-deadtree:'+variant,b=>{
    const r=mulberry32(variant+47),bark=0x8a7468,pale=0xb4a092;
    const limb=(from,dir,len,rad,depth)=>{
      const to=[from[0]+dir[0]*len,from[1]+dir[1]*len,from[2]+dir[2]*len];
      b.pipe(depth>1?bark:pale,from,to,rad);
      if(depth<=0)return;
      for(let i=0;i<2;i++){
        const a=r()*TAU,out=0.55+r()*0.5,up=0.45+r()*0.6,n=Math.hypot(out,up);
        limb(i?to:[(from[0]+to[0]*2)/3,(from[1]+to[1]*2)/3,(from[2]+to[2]*2)/3],[Math.cos(a)*out/n,up/n,Math.sin(a)*out/n],len*(0.62+r()*0.12),rad*0.6,depth-1);
      }
    };
    limb([0,0,0],[0.04,1,0.02],2.4,0.24,3);
    for(let i=0;i<5;i++){const a=i/5*TAU+variant;b.pipe(bark,[0,0.35,0],[Math.cos(a)*0.55,0,Math.sin(a)*0.55],0.08)}
  },painted({roughness:0.95,flatShading:true,emissive:0x1c100c}),{sides:5}));
}

/** A clump of dark marsh reeds with cattail heads, about 1.2 m tall and 0.6 m across. */
export const siegeReedsModel=()=>model(part('siege-reeds',b=>{
  const r=mulberry32(12);
  for(let i=0;i<16;i++){
    const a=r()*TAU,d=r()*0.26,x=Math.cos(a)*d,z=Math.sin(a)*d,h=0.55+r()*0.65,tip=[x*1.7,h,z*1.7];
    b.pipe(i%3?0x55603a:0x7c7446,[x,0,z],tip,0.022);
    if(i%3===0)b.ellipsoid(0x6a3420,tip[0],tip[1]+0.07,tip[2],0.05,0.13,0.05);
  }
},painted({roughness:0.9,flatShading:true,emissive:0x141006}),{sides:3,open:true,detail:0}));   // hundreds of clumps: thin three-sided stalks

/** A round pool of black water about 2 m across with a smoldering rim: flat, to lie on the ground. */
export function siegeBogPoolModel(){
  const water=part('siege-bog:water',()=>[tint(new THREE.CircleGeometry(1,18),0x1c1824,{q:turn(-TAU/4),y:0.012})],painted({roughness:0.08,metalness:0.55,emissive:0x4a1e14}));
  const rim=part('siege-bog:rim',b=>{
    const out=[tint(new THREE.TorusGeometry(1,0.02,3,24),0xc4521a,{q:turn(TAU/4),y:0.014})];
    for(const [x,z,s] of [[0.35,0.2,0.05],[-0.45,-0.1,0.035],[0.05,-0.5,0.03],[-0.2,0.45,0.045]])b.ellipsoid(0xffa040,x,0.018,z,s,s*0.5,s);
    return out;
  },glow({vertexColors:true,toneMapped:false}),{detail:0});
  return model(water,rim);
}

/** The war camp's way post: two pointing boards on a horned stake. */
export const siegeWayPostModel=()=>model(part('siege-waypost',b=>{
  b.pipe(TIMBER,[0,0,0],[0,1.5,0],0.07);b.cone(DARK,0,1.6,0,0.12,0.22,0.12);
  for(const [y,z] of [[1.3,-0.22],[0.98,0.22]]){
    b.box(TIMBER,0.12,y,z*0.55,0.62,0.2,0.06,z*0.5);b.box(EMBER,0.12,y,z*0.55+Math.sign(z)*0.034,0.4,0.05,0.012,z*0.5);
    b.cone(GOLD,0.5,y,z*0.55-z*0.12,0.1,0.18,0.04,turn(0,z*0.5,-TAU/4));
  }
  for(let i=0;i<4;i++){const a=i/4*TAU;b.ellipsoid(0x77726a,Math.sin(a)*0.18,0.05,Math.cos(a)*0.18,0.12,0.09,0.12)}
},painted({roughness:0.85,flatShading:true})));
