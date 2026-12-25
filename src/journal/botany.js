// How the journal's studio (studio.js) sees the city's foliage. Its leaves and petals are cards cut out of one painted sheet
// (assets/aritor-plants.js): the studio's plain normal and depth passes would draw them as solid squares, and the plants' own material
// writes finished screen colors. These three materials read the same geometry and cut the leaves out in every pass.
import * as THREE from 'three';

export const isLeafy=m=>!!(m.geometry?.attributes.aux&&[m.material].flat()[0]?.uniforms?.uLeaf);

const VS=`in vec2 aux;in vec3 color;out vec3 vC,vN,vV,vP;out vec2 vT;out float vK;
void main(){vec4 q=vec4(position,1.0);vec3 n=normal;
#ifdef USE_INSTANCING
  q=instanceMatrix*q;n=mat3(instanceMatrix)*n;
#endif
  vC=color;vT=uv;vK=aux.x;vN=normalize(mat3(modelMatrix)*n);vV=normalize(mat3(viewMatrix*modelMatrix)*n);vP=(modelMatrix*q).xyz;gl_Position=projectionMatrix*viewMatrix*vec4(vP,1.0);}`;
// al: the color of this bit of the plant, in linear light; cards are cut out of the sheet
const CUT=`uniform sampler2D uLeaf;uniform vec3 uPetal;in vec3 vC,vN,vV,vP;in vec2 vT;in float vK;out vec4 o;
vec3 albedo(){vec3 al=vC;
  if(vK>0.5){vec4 t=texture(uLeaf,vT);if(t.a<0.4)discard;
    if(vK>1.5){vec3 petal=uPetal,green=vC;if(vK>2.5){petal=mix(vec3(0.84,0.86,0.86),vec3(0.34,0.52,0.92),step(0.5,fract(vP.x*1.3+vP.z*0.7+vP.y*0.9)));green=vec3(0.055,0.12,0.03);}al=mix(green,petal,t.g);}
    al*=0.45+t.r;}
  return al;}`;
const PASS={
  // lit as the studio lights everything: from high on the left, with the leaves letting a little through
  // (a bloom or a berry is lit less hard than the leaves, or the strong light bleaches its color to nothing)
  color:'void main(){vec3 al=albedo(),n=normalize(vN);float d=dot(n,normalize(vec3(-0.5,0.68,0.54)));float lit=0.75+1.5*max(d,0.0)+0.25*max(-d,0.0)+0.35*max(n.y,0.0);'+
    'if(vK>0.5&&max(al.r,al.b)>al.g*1.2)lit=0.7+0.4*max(d,0.0);o=vec4(al*lit,1.0);}',
  normal:'void main(){albedo();o=vec4(normalize(vV)*0.5+0.5,1.0);}',
  depth:'void main(){albedo();vec3 e=fract(vec3(1.0,255.0,65025.0)*gl_FragCoord.z);e-=e.yzz*vec3(1.0/255.0,1.0/255.0,0.0);o=vec4(e,1.0);}',
};
// the material that draws this mesh's leaves in one pass ('color', 'normal' or 'depth'); give it back with dispose()
export function leafPass(mesh,pass){
  const {uLeaf,uPetal}=[mesh.material].flat()[0].uniforms;
  return new THREE.ShaderMaterial({glslVersion:THREE.GLSL3,vertexShader:VS,fragmentShader:CUT+PASS[pass],side:THREE.DoubleSide,uniforms:{uLeaf,uPetal}});
}
