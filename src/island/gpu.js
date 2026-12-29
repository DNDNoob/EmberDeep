// Small GPU helpers for the island: full-screen passes, render targets, and the camera-following grid used by ground and sea.
import * as THREE from 'three';

const FSV='out vec2 vUv;void main(){vUv=uv;gl_Position=vec4(position.xy,0.0,1.0);}';
const tri=()=>{const g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.BufferAttribute(new Float32Array([-1,-1,0,3,-1,0,-1,3,0]),3));g.setAttribute('uv',new THREE.BufferAttribute(new Float32Array([0,0,2,0,0,2]),2));return g};
const cam=new THREE.OrthographicCamera(-1,1,1,-1,0,1);

export const HEAD='precision highp float;precision highp int;precision highp sampler2D;precision highp sampler3D;precision highp sampler2DArray;precision highp sampler2DShadow;\n';
// a full-screen pass: pass.render(renderer,target,layer)
const made=new Set();
export const livePasses=()=>[...made];   // every pass that exists now, so their shaders can be compiled ahead
export class Pass{
  constructor(frag,uniforms={},opt={}){
    this.mat=new THREE.ShaderMaterial({glslVersion:THREE.GLSL3,vertexShader:FSV,fragmentShader:HEAD+(opt.outs||'layout(location=0) out vec4 o;')+'\nin vec2 vUv;\n'+frag,uniforms,defines:opt.defines||{},depthTest:!!opt.depth,depthWrite:!!opt.depth,depthFunc:THREE.AlwaysDepth,
      blending:opt.blending??THREE.NoBlending,transparent:!!opt.blending,...(opt.blend||{})});
    this.u=uniforms;this.mesh=new THREE.Mesh(tri(),this.mat);this.mesh.frustumCulled=false;this.scene=new THREE.Scene();this.scene.add(this.mesh);this.scene.matrixWorldAutoUpdate=false;made.add(this);
  }
  render(r,target,layer=0,scissor=null){
    r.setRenderTarget(target,layer);
    if(target&&scissor){target.scissorTest=true;target.scissor.set(...scissor);r.setRenderTarget(target,layer)}
    r.render(this.scene,cam);
    if(target&&scissor){target.scissorTest=false}
  }
  dispose(){made.delete(this);this.mesh.geometry.dispose();this.mat.dispose()}
}
// resolves when the card has caught up with everything asked of it so far; any question put to it before that would hold up the page
export const settled=r=>new Promise(ok=>{
  const gl=r.getContext(),f=gl.fenceSync?.(gl.SYNC_GPU_COMMANDS_COMPLETE,0);if(!f)return ok();gl.flush();
  const look=()=>{if(gl.isContextLost()||gl.getSyncParameter(f,gl.SYNC_STATUS)===gl.SIGNALED){gl.deleteSync(f);ok()}else setTimeout(look,8)};setTimeout(look,8);
});
export const rt=(w,h,o={})=>new THREE.WebGLRenderTarget(w,h,{type:THREE.HalfFloatType,format:THREE.RGBAFormat,minFilter:THREE.LinearFilter,magFilter:THREE.LinearFilter,depthBuffer:false,stencilBuffer:false,...o});
export function dataTex(arr,w,h,format,type,o={}){
  const t=new THREE.DataTexture(arr,w,h,format,type);t.minFilter=t.magFilter=THREE.LinearFilter;t.wrapS=t.wrapT=THREE.ClampToEdgeWrapping;Object.assign(t,o);t.needsUpdate=true;return t;
}

// a big picture that never changes: once it is on the graphics card, the copy in memory is let go
export function onlyOnCard(t){t.onUpdate=()=>{const {width,height}=t.image;t.image={data:null,width,height};t.onUpdate=null};return t}

// Nested square rings around the camera, each twice as coarse as the one inside it. Vertices carry (x, z, cell) in grid units; the shader snaps
// each level to its own lattice and slides the last cells of a ring onto the next one, so there are no cracks or pops.
export function clipGrid(half,levels,cell){
  const pos=[],idx=[];
  for(let l=0;l<levels;l++){
    const c=cell*2**l,n=half,inner=l?half/2-1:0,map=new Map();
    const v=(i,j)=>{const k=(i+n+2)*(4*n)+j+n+2;let q=map.get(k);if(q===undefined){q=pos.length/3;map.set(k,q);pos.push(i,j,c)}return q};
    for(let j=-n;j<n;j++)for(let i=-n;i<n;i++){
      if(l&&i>=-inner&&i<inner&&j>=-inner&&j<inner)continue;
      const a=v(i,j),b=v(i+1,j),d=v(i,j+1),e=v(i+1,j+1);
      if((i+j)&1)idx.push(a,d,b,b,d,e);else idx.push(a,d,e,a,e,b);
    }
  }
  const g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.BufferAttribute(new Float32Array(pos),3));g.setIndex(new THREE.BufferAttribute(new Uint32Array(idx),1));
  g.boundingSphere=new THREE.Sphere(new THREE.Vector3(),1e9);return g;
}
// GLSL: world xz of a clip grid vertex. HALFN is the ring half size used to build the grid.
export const CLIP=n=>`
vec2 clipXZ(vec3 g,vec2 c,out float cell){
  cell=g.z;vec2 o=floor(c/(2.0*g.z))*2.0*g.z,p=o+g.xy*g.z;
  vec2 d=abs(p-c)/(g.z*${n.toFixed(1)});float m=smoothstep(0.72,0.92,max(d.x,d.y));
  vec2 f=fract(g.xy*0.5)*2.0;
  p-=f*g.z*m;cell=mix(g.z,g.z*2.0,m);return p;
}`;
