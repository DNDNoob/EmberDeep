// The island's light on ordinary three.js materials, so a model made of MeshStandardMaterial (a person with skin, cloth and hair pictures) can
// stand in a scene that is lit by light.js instead of three.js lights: the same sun and shadows, sky, lamps, clouds and haze as the ground
// under them. islandLit(material,U,{taps,skin}) changes the material it is given and keeps whatever its own onBeforeCompile already did.
//   U     createLight().U      taps   shadow samples      skin   1 for skin: the edge of a shadow on it is soft and red
//   inside {U,glsl}: rooms with light of their own. glsl declares float roomAt(vec3 p) (0 outdoors) and
//          vec3 roomLit(vec3 p,vec3 n,vec3 v,vec3 albedo,float rough,float room), which stands in for sun, sky and haze
import {LIGHT,NOISE,BODY_DEFS} from './light.js';

export function islandLit(material,U,{taps=BODY_DEFS.SHTAPS,skin=0,inside=null}={}){
  const before=material.onBeforeCompile,key=material.customProgramCacheKey?.bind(material);
  material.envMap=null;
  material.onBeforeCompile=(sh,r)=>{
    before?.call(material,sh,r);Object.assign(sh.uniforms,U,inside?.U);
    sh.vertexShader=sh.vertexShader.replace('void main() {','varying vec3 vLitAt;\nvoid main() {').replace('#include <project_vertex>','#include <project_vertex>\n\tvLitAt=(modelMatrix*vec4(transformed,1.0)).xyz;');
    sh.fragmentShader=sh.fragmentShader.replace('void main() {',`#define SHTAPS ${taps}\nvarying vec3 vLitAt;\n${NOISE}${LIGHT}${inside?.glsl||''}\nvoid main() {`)
      .replace('#include <opaque_fragment>',`{
	vec3 litN=normalize((vec4(normal,0.0)*viewMatrix).xyz),flatN=normalize((vec4(nonPerturbedNormal,0.0)*viewMatrix).xyz),litV=normalize(uCamPos-vLitAt);
	float litVis=sunVis(vLitAt,flatN,ign(gl_FragCoord.xy))*cloudShade(vLitAt);
	vec3 litA=diffuseColor.rgb*(1.0-0.35*metalnessFactor);
	outgoingLight=shade(litA,litN,litV,roughnessFactor,mix(0.035,0.35,metalnessFactor),1.0,litVis);
${skin?`	{float d=dot(litN,uSunDir);const vec3 b=vec3(0.15,0.055,0.035);outgoingLight+=litA*uSunCol*litVis*(max((vec3(d)+b)/(1.0+b),0.0)-max(d,0.0));}\n`:''}	// sun off the paving, on what faces down
	outgoingLight+=litA*uSunCol*max(uSunDir.y,0.0)*0.06*(0.5-0.5*litN.y)*cloudShade(vLitAt);
	outgoingLight=min(haze(outgoingLight+totalEmissiveRadiance,vLitAt),vec3(200.0));
${inside?'	{float room=roomAt(vLitAt);if(room>0.5)outgoingLight=min(roomLit(vLitAt,litN,litV,litA,roughnessFactor,room),vec3(200.0));}\n':''}	}
	#include <opaque_fragment>`);
  };
  material.customProgramCacheKey=()=>(key?key():'')+'|island'+taps+(skin?'s':'')+(inside?'r':'');
  return material;
}
