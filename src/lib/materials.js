// Shared material factories, one per family. Import these, never paste a copy (see "Reuse, don't copy" in AGENTS.md).
//
//   stone(o)    MeshStandardMaterial, defaults roughness .95   walls, floors, ground, plaster, rock
//   wood(o)     MeshStandardMaterial, defaults roughness .8    timber, furniture, trunks
//   metal(o)    MeshStandardMaterial, defaults roughness .5, metalness .6   steel, iron, brass, painted hull plates
//   cloth(o)    MeshStandardMaterial, defaults roughness .9    velvet, carpet, clothing, skin, leaves
//   painted(o)  MeshStandardMaterial with vertexColors, roughness .85   merged models that carry their color per vertex
//   lamp(o)     MeshStandardMaterial that glows (set emissive/emissiveIntensity); lit, so it still shades
//   glow(o)     MeshBasicMaterial: unlit lamps, screens, neon, sky, additive haze; pass fog/toneMapped/blending as needed
//   glass(o)    transparent glass. glass({basic:true,color,opacity,side}) is the flat MeshBasicMaterial pane; without basic it is the
//               MeshStandardMaterial pane with a fresnel rim and reflection streaks: glass({color,opacity,rim,streak,tint,side}).
//               glass({crystal:true,color,opacity,frost,time}) is faceted cut crystal for vertex-colored geometry (see crystalGlass)
//   daylit(o)   unlit vertex-color material with baked-in sun and sky and wind sway, for open-air scenery: daylit({time,grain,side})
//
// Every factory takes ONE options object. Keys are passed straight to the three.js material constructor (color, roughness, metalness,
// emissive, side, transparent, opacity, flatShading, fog, toneMapped...), so a call reads the same as the `new THREE.Mesh*Material`
// it replaced. The family only supplies defaults for what you leave out. `color` may be a hex number or a THREE.Color (HDR values
// such as new THREE.Color(2.4,1.5,0.7) are fine). Migrating a material must keep the look: pass every value the old code passed, and
// when the old code omitted roughness or metalness on a standard material, pass `roughness:1` (three's own default), not the family default.
//
// CACHE AND DISPOSE RULE
//   An identical options object returns the SAME instance (key = family + sorted options). That is what makes the lib safe to adopt:
//     - Only share what nobody changes. If code ever writes to the material (color, opacity, emissiveIntensity, map, visible, needsUpdate,
//       uniforms) or a room's teardown disposes it, pass `unique:true` and you get a fresh instance every call, never cached.
//     - Anything with a texture or any other object-valued option (map, bumpMap, emissiveMap, a Vector or Matrix) is never cached: it
//       cannot be keyed, so it is always fresh. Room textures are per room and are disposed with it.
//     - A shared instance has its dispose() turned into a no-op, so a room that disposes "its" materials on teardown cannot pull
//       a program out from under another room. Dispose of a `unique:true` material as usual.
//     - A shared material is also shared between meshes of the same scene: do not tweak it "just for this one"; make it unique.
//
// SHADER VARIANTS
//   Any material that sets onBeforeCompile must also set customProgramCacheKey naming the variant (three otherwise keys the program on
//   the function's source text, so two variants with different baked-in constants would collide). glass() does this.
//
// ADDING A FAMILY
//   Write a plain function `name(o={})` that calls make('name',build,o) with a build(opts) returning the material, document it in the
//   list above, and add the name to FAMILY_FACTORIES in tools/dup_check.mjs so no file defines its own copy. Prefer an option on an
//   existing family to a new family.

import * as THREE from 'three';
import {GLASS_SKY,HASH21,VNOISE2} from './glsl.js';

const cache=new Map();

// stable key for an options object, or null when it holds something that cannot be keyed (a texture, a vector...)
function keyOf(family,o){
  const parts=[];
  for(const k of Object.keys(o).sort()){
    const v=o[k];
    if(v===undefined)continue;
    const t=typeof v;
    if(t==='number'||t==='string'||t==='boolean'||v===null)parts.push(k+':'+v);
    else if(v.isColor)parts.push(k+':c'+v.r+','+v.g+','+v.b);
    else return null;
  }
  return family+'|'+parts.join('|');
}

function make(family,build,o){
  const {unique,...opt}=o;
  const key=unique?null:keyOf(family,opt);
  if(key===null)return build(opt);
  let m=cache.get(key);
  if(!m){
    m=build(opt);
    m.userData.shared=true;
    m.dispose=()=>{};   // see the dispose rule above
    cache.set(key,m);
  }
  return m;
}

const standard=(family,def)=>(o={})=>make(family,opt=>new THREE.MeshStandardMaterial({...def,...opt}),o);
const basic=(family,def)=>(o={})=>make(family,opt=>new THREE.MeshBasicMaterial({...def,...opt}),o);

export const stone=standard('stone',{roughness:0.95});
export const wood=standard('wood',{roughness:0.8});
export const metal=standard('metal',{roughness:0.5,metalness:0.6});
export const cloth=standard('cloth',{roughness:0.9});
export const painted=standard('painted',{vertexColors:true,roughness:0.85});
export const lamp=standard('lamp',{});

// Unlit daylight for open-air scenery: sun and sky are worked out from the normal in the shader, so no scene lights are needed
// (and the maze torch does not color it). Options: time ({value:seconds}, drives wind sway on vertices with an aSw attribute),
// grain (0..1 ground mottling in world space), side. Instanced meshes are lit by their own rotation.
export function daylit(o={}){return make('daylit',opt=>{
  const {time={value:0},grain=0,...rest}=opt;
  const m=new THREE.MeshBasicMaterial({vertexColors:true,...rest});
  m.onBeforeCompile=sh=>{
    sh.uniforms.uTime=time;
    sh.vertexShader=sh.vertexShader.replace('#include <common>','#include <common>\nuniform float uTime;attribute float aSw;varying vec2 vDayXZ;')
      .replace('#include <color_vertex>',`#include <color_vertex>
      {vec3 dn=normal;
      #ifdef USE_INSTANCING
      dn=mat3(instanceMatrix)*dn;
      #endif
      dn=normalize(mat3(modelMatrix)*dn);
      vec3 li=mix(vec3(0.42,0.40,0.30),vec3(0.66,0.78,1.0),dn.y*0.5+0.5)*0.9+vec3(1.0,0.88,0.62)*0.95*max(dot(dn,normalize(vec3(0.45,0.72,0.35))),0.0);
      vColor.rgb*=li;}`)
      .replace('#include <begin_vertex>',`#include <begin_vertex>
      {vec4 dw=vec4(transformed,1.0);
      #ifdef USE_INSTANCING
      dw=instanceMatrix*dw;
      #endif
      dw=modelMatrix*dw;vDayXZ=dw.xz;
      float ph=dw.x*0.9+dw.z*0.6;
      transformed.x+=aSw*(sin(uTime*1.4+ph)*0.6+sin(uTime*2.7+ph*2.1)*0.25)*0.055;}`);
    if(grain)sh.fragmentShader=sh.fragmentShader.replace('#include <common>',`#include <common>\nvarying vec2 vDayXZ;\n${HASH21}\n${VNOISE2}`)
      .replace('#include <color_fragment>',`#include <color_fragment>\n  diffuseColor.rgb*=1.0+${(+grain).toFixed(3)}*(vnoise2(vDayXZ*5.0)*0.6+vnoise2(vDayXZ*17.0)*0.4-0.5);`);
  };
  m.customProgramCacheKey=()=>'daylit'+grain;
  return m;
},o)}
export const glow=basic('glow',{});

const flatGlass=basic('glass:basic',{transparent:true,depthWrite:false});

// Glass with a fresnel rim and a couple of faint reflection streaks (moved here from hangar.js, same shader).
// tint is a uniform, so it is not baked into the program; rim and streak are, so they are part of the program cache key.
function ribbedGlass(opt){
  const {color,opacity,roughness=.08,metalness=0,rim=0.5,streak=0.1,tint=new THREE.Color(0x7fd0e0),side=THREE.FrontSide}=opt;
  const m=new THREE.MeshStandardMaterial({color,roughness,metalness,transparent:true,opacity,depthWrite:false,side});
  if(rim===0&&streak===0)return m;
  m.onBeforeCompile=sh=>{
    sh.uniforms.uTint={value:tint};
    sh.vertexShader=sh.vertexShader.replace('#include <common>','#include <common>\nvarying vec2 vGl;').replace('#include <begin_vertex>','#include <begin_vertex>\nvGl=position.xy;');
    sh.fragmentShader=sh.fragmentShader.replace('#include <common>','#include <common>\nvarying vec2 vGl;\nuniform vec3 uTint;')
      .replace('#include <opaque_fragment>',`
        float fr=pow(1.0-abs(dot(normalize(normal),normalize(vViewPosition))),3.0);
        float band=smoothstep(0.0,0.06,fract(vGl.x*0.22+vGl.y*0.34))*(1.0-smoothstep(0.06,0.16,fract(vGl.x*0.22+vGl.y*0.34)));
        float band2=smoothstep(0.0,0.03,fract(vGl.x*0.22+vGl.y*0.34+0.37))*(1.0-smoothstep(0.03,0.06,fract(vGl.x*0.22+vGl.y*0.34+0.37)));
        float k=${rim.toFixed(2)}*fr+${streak.toFixed(2)}*(band+0.6*band2);
        outgoingLight+=uTint*k;
        diffuseColor.a=clamp(diffuseColor.a+k*0.9,0.0,1.0);
        #include <opaque_fragment>`);
  };
  m.customProgramCacheKey=()=>'ribbedGlass:'+rim.toFixed(2)+':'+streak.toFixed(2);
  return m;
}

// Cut crystal for faceted geometry (the Glass Forest): see-through, premultiplied so overlapping pieces need no sorting, with a fresnel
// rim, a fake reflection and refraction of an analytic sky (no transmission pass), glints and a slow caustic shimmer. The geometry carries
// a color per vertex and `aG`, its inner-glow weight. opacity is the body's; frost (0..1) makes it milky; time is a shared uniform object.
function crystalGlass(opt){
  const {color=0xffffff,opacity=.14,frost=0,time={value:0},roughness=.1,metalness=0,side=THREE.FrontSide}=opt;
  const m=new THREE.MeshStandardMaterial({color,roughness,metalness,side,vertexColors:true,transparent:true,opacity,premultipliedAlpha:true,depthWrite:false});
  m.onBeforeCompile=sh=>{
    sh.uniforms.uTime=time;
    sh.vertexShader=sh.vertexShader.replace('#include <common>','#include <common>\nattribute float aG;varying float vGw;varying vec3 vCp;')
      .replace('#include <begin_vertex>','#include <begin_vertex>\nvGw=aG;\n#ifdef USE_INSTANCING\nvCp=(instanceMatrix*vec4(position,1.)).xyz;\n#else\nvCp=position;\n#endif');
    sh.fragmentShader=sh.fragmentShader.replace('#include <common>',`#include <common>
      uniform float uTime;varying float vGw;varying vec3 vCp;
      ${GLASS_SKY}`)
      .replace('#include <opaque_fragment>',`
        {
        vec3 V=normalize(vViewPosition),Nn=normalize(normal);
        float ndv=abs(dot(Nn,V)),fr=pow(1.-ndv,2.4);
        vec3 R=inverseTransformDirection(reflect(-V,Nn),viewMatrix),T=inverseTransformDirection(refract(-V,Nn,.72),viewMatrix);
        vec3 tint=diffuseColor.rgb,refl=glassSky(normalize(R+vec3(0.,.12,0.))),thru=glassSky(normalize(T+vec3(0.,.3,0.)));
        float glint=pow(max(0.,dot(R,normalize(vec3(.45,.62,-.6)))),38.)+pow(max(0.,dot(R,normalize(vec3(-.6,.3,.5)))),60.);
        float ca=sin(vCp.y*23.+vCp.x*9.-uTime*.9)*sin(vCp.y*11.-vCp.z*13.+uTime*.6);
        float ca2=smoothstep(.55,1.,ca);
        vec3 glow=tint*vGw*(.55+.25*sin(uTime*.8+vCp.x*1.7+vCp.z*2.3));
        outgoingLight=outgoingLight*.12+tint*thru*.55+refl*fr*1.2+tint*fr*.55+glint*vec3(1.3,1.45,1.7)+tint*ca2*.28+glow;
        diffuseColor.a=clamp(diffuseColor.a+fr*.6+glint+vGw*.3+ca2*.07+${frost.toFixed(2)}*.36,0.,.96);
        outgoingLight=mix(outgoingLight,tint*(.2+.2*ndv)+refl*.16+glow*.5,${frost.toFixed(2)}*.6);
        }
        #include <opaque_fragment>`);
  };
  m.customProgramCacheKey=()=>'crystalGlass:'+frost.toFixed(2);
  return m;
}

export function glass(o={}){
  if(o.crystal){const {crystal:_,...rest}=o;return make('glass:crystal',crystalGlass,rest)}
  if(o.basic){const {basic:_,...rest}=o;return flatGlass(rest)}
  return make('glass',ribbedGlass,o);
}
