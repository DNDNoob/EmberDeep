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
//   FUR_GLSL vec3 furStrand(vec2), float furCoat(vec2,float)   cards of hair and a coat of fur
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

// The Glass Forest's sky as a function of a world direction: the dome draws it, and the crystal glass reflects and refracts it.
export const GLASS_SKY=`vec3 glassSky(vec3 d){
  float h=clamp(d.y,-1.,1.);
  vec3 horizon=vec3(.34,.40,.56),rose=vec3(.46,.30,.47),top=vec3(.026,.030,.092);
  vec3 c=mix(horizon,rose,smoothstep(.0,.13,h));
  c=mix(c,top,smoothstep(.09,.66,h));
  c+=vec3(.05,.20,.20)*pow(max(0.,1.-abs(h-.24-.07*sin(atan(d.z,d.x)*3.))*4.2),2.)*(.5+.5*sin(atan(d.z,d.x)*5.+1.7));
  return h<0.?mix(horizon,vec3(.05,.07,.12),clamp(-h*5.,0.,1.)):c;
}`;

// Fur and hair (Aritor's beasts). furStrand: a card of hair, uv.x in strands across and uv.y 0 at the root to 1 at the tip -> (below 0: a gap,
// brightness, which way the strand leans). Strands gather into locks that come to a point. furCoat: brightness of a coat lying on the skin,
// uv in meters with y along the hair; kind 1 shaggy, 2 short.
export const FUR_GLSL=`float furHash(vec2 p){p=fract(p*vec2(0.1031,0.1137));p+=dot(p,p.yx+33.33);return fract((p.x+p.y)*p.x*7.13);}
float furNoise(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.0-2.0*f);return mix(mix(furHash(i),furHash(i+vec2(1,0)),f.x),mix(furHash(i+vec2(0,1)),furHash(i+vec2(1,1)),f.x),f.y);}
vec3 furStrand(vec2 uv){float bend=(furNoise(vec2(uv.x*0.17,uv.y*2.1))-0.5)*4.0*uv.y,X=uv.x+bend,L=X/5.5+0.35*(furNoise(vec2(X*0.09,1.0))-0.5),l=floor(L),s=floor(X),a=furHash(vec2(l,3.0)),b=furHash(vec2(s,7.0)),end=0.58+0.42*a,t=uv.y/end,f=fwidth(uv.x);
  float lock=0.56*(1.0-pow(min(t,1.0),1.5))-abs(fract(L)-0.5-0.22*(a-0.5)*uv.y),own=0.60*sqrt(max(1.0-uv.y/(end*(0.74+0.40*b)),0.0))+0.42*smoothstep(0.75,0.0,uv.y)-abs(fract(X)-0.5),fine=smoothstep(0.42,0.10,f);
  own=mix(0.3,own,fine);   // too fine to draw: the locks alone
  float n=furNoise(vec2(X*1.9,uv.y*3.0+l*7.0)),m=furNoise(vec2(X*0.45+9.0,uv.y*1.6));
  return vec3(t>1.0?-1.0:min(lock*6.0,own),0.58+(0.34*b+0.30*n)*(0.35+0.65*fine)+0.30*(1.0-fine)*0.6+0.22*m+0.10*a,(b-0.5)*fine+(a-0.5)*0.8);}
float furCoat(vec2 uv,float kind){vec2 k=kind>1.5?vec2(620.0,60.0):vec2(170.0,9.0);float w=furNoise(uv*vec2(9.0,4.0))*2.0;return kind>1.5?0.93+0.14*furNoise(uv*k+w):0.62+0.42*furNoise(uv*k+w)+0.34*furNoise(uv*k*0.31+w*2.0);}`;
