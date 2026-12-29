// Where in the plan's textures a spot of the island lies (docs/aritor.md "The country"). The city's square (4 m cells) and the country
// round it (16 m cells) share one picture for the heights and one for the shore: the city's rows first, the country's block under them.
// Every shader that asks how high the ground is, or how far the water, asks through these. No THREE here.
import {N,WORLD,LAND} from '../config.js';

export const ATLAS={w:N,h:N+LAND.nz};
const f=v=>{const s=String(v),q=/[.e]/.test(s)?s:s+'.0';return v<0?'('+q+')':q},SIZE=WORLD.size,SEAM=64;
// the city's square in the picture, and the country's block: [x0,z0,width,depth] in meters, [u,v,width,height] of the picture
export const LAND_BOX=[LAND.x0,LAND.z0,LAND.nx*LAND.cell,LAND.nz*LAND.cell],LAND_UV=[0,N/ATLAS.h,LAND.nx/ATLAS.w,LAND.nz/ATLAS.h];
const UV=`
bool inCity(vec2 p){vec2 a=p-vec2(${f(WORLD.x0)},${f(WORLD.z0)});return a.x>=0.0&&a.y>=0.0&&a.x<${f(SIZE)}&&a.y<${f(SIZE)};}
bool inLand(vec2 p){vec2 a=p-vec2(${f(LAND.x0)},${f(LAND.z0)});return a.x>=0.0&&a.y>=0.0&&a.x<${f(LAND_BOX[2])}&&a.y<${f(LAND_BOX[3])};}
vec2 cityUV(vec2 p){vec2 u=clamp((p-vec2(${f(WORLD.x0)},${f(WORLD.z0)}))/${f(SIZE)},${f(.5/N)},${f(1-.5/N)});return vec2(u.x,u.y*${f(N/ATLAS.h)});}
vec2 landUV(vec2 p){vec2 q=clamp((p-vec2(${f(LAND.x0)},${f(LAND.z0)}))/${f(LAND.cell)},vec2(0.5),vec2(${f(LAND.nx-.5)},${f(LAND.nz-.5)}));return vec2(q.x/${f(ATLAS.w)},(q.y+${f(N)})/${f(ATLAS.h)});}`;
// groundH(p): how high the land is anywhere, and the lake's bed where there is no more plan. Needs uHeight
export const GROUND_GLSL=`${UV}
float groundH(vec2 p){
  bool city=inCity(p);float h=0.0;
  if(city){h=textureLod(uHeight,cityUV(p),0.0).r;if(p.x>=${f(WORLD.x0+SEAM)})return h;}
  if(!inLand(p))return city?h:-30.0;float c=textureLod(uHeight,landUV(p),0.0).r;
  return city?mix(c,h,smoothstep(0.0,1.0,(p.x-${f(WORLD.x0)})/${f(SEAM)})):c;}`;
// the lantern light pooled on the ground is only laid in the city: glowOf(tex,p)
export const GLOW_OF=`
float glowOf(sampler2D t,vec2 p){return inCity(p)?textureLod(t,(p-vec2(${f(WORLD.x0)},${f(WORLD.z0)}))/${f(SIZE)},0.0).r:0.0;}`;
export {SEAM};
