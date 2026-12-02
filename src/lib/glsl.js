// Shared GLSL source chunks. Splice them into a shader string with a template literal, e.g. `${HASH21}${VNOISE2}`.
// Import these, never paste a copy (see "Reuse, don't copy" in AGENTS.md). Each chunk has one canonical function name; a shader program
// must not define the same function twice, so include a chunk once per program (VNOISE2 needs HASH21 first, VNOISE3 needs HASH31, and so on).
//
//   HASH21   float hash21(vec2)     sin-hash, constants 127.1/311.7
//   VNOISE2  float vnoise2(vec2)    2D value noise on hash21
//   HASH31   float hash31(vec3)     sin-hash, constants 127.1/311.7/74.7
//   VNOISE3  float vnoise3(vec3)    3D value noise on hash31
//   HASH31C  float hash31c(vec3)    sin-hash, the classic 12.9898/78.233/37.719
//   VNOISE3C float vnoise3c(vec3)   3D value noise on hash31c
//
// Other noise in the codebase (textures.js tileable noise, the castle's 1D hash, the baby face and bird SDF hashes) uses different math and stays local.

const vnoise3Src=(name,hash)=>`float ${name}(vec3 p){
  vec3 i=floor(p),f=fract(p);f=f*f*(3.0-2.0*f);
  return mix(mix(mix(${hash}(i),${hash}(i+vec3(1,0,0)),f.x),mix(${hash}(i+vec3(0,1,0)),${hash}(i+vec3(1,1,0)),f.x),f.y),
             mix(mix(${hash}(i+vec3(0,0,1)),${hash}(i+vec3(1,0,1)),f.x),mix(${hash}(i+vec3(0,1,1)),${hash}(i+vec3(1,1,1)),f.x),f.y),f.z);
}`;

export const HASH21=`float hash21(vec2 p){return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453);}`;
export const VNOISE2=`float vnoise2(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.0-2.0*f);return mix(mix(hash21(i),hash21(i+vec2(1,0)),f.x),mix(hash21(i+vec2(0,1)),hash21(i+vec2(1,1)),f.x),f.y);}`;
export const HASH31=`float hash31(vec3 p){return fract(sin(dot(p,vec3(127.1,311.7,74.7)))*43758.5453);}`;
export const VNOISE3=vnoise3Src('vnoise3','hash31');
export const HASH31C=`float hash31c(vec3 p){return fract(sin(dot(p,vec3(12.9898,78.233,37.719)))*43758.5453);}`;
export const VNOISE3C=vnoise3Src('vnoise3c','hash31c');
