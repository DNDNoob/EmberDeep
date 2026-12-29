// The page side of tools/aritor_shot.mjs: a stand-in sky and the real Aritor material, light, shadow cascades, exposure and film grade.
import * as THREE from 'three';
import {createLight,CASCADES} from '../src/island/light.js';
import {createPost} from '../src/island/post.js';
import {Pass} from '../src/island/gpu.js';
import {PANO} from '../src/island/sky.js';
import {createMaterials} from '../src/aritor/material.js';
import {Kit} from '../src/assets/aritor-kit.js';

// el, az of the light (azimuth 0 = from -z, the default viewing side), its color, sky colors (zenith, horizon, horizon toward the sun), night dials
const HOURS={
  noon:{el:56,az:-38,sun:[3.7,3.45,3.05],top:[0.13,0.27,0.62],hor:[0.55,0.66,0.82],glow:[0.85,0.85,0.85],ground:[0.22,0.19,0.14],disc:90,night:0},
  sunset:{el:11,az:-58,sun:[3.3,1.55,0.55],top:[0.10,0.16,0.38],hor:[0.48,0.34,0.42],glow:[1.7,0.66,0.22],ground:[0.10,0.065,0.05],disc:45,night:0},
  night:{el:38,az:35,sun:[0.055,0.045,0.11],top:[0.004,0.005,0.015],hor:[0.016,0.012,0.028],glow:[0.045,0.012,0.012],ground:[0.004,0.003,0.006],disc:6,night:1},
};
const smooth=(a,b,x)=>{const t=Math.min(1,Math.max(0,(x-a)/(b-a)));return t*t*(3-2*t)};
function skyColor(H,sun,d){
  const up=Math.max(d[1],0),k=Math.pow(1-up,4),az=Math.max(0,(d[0]*sun.x+d[2]*sun.z)/(Math.hypot(d[0],d[2])*Math.hypot(sun.x,sun.z)+1e-6));
  const m=Math.max(0,d[0]*sun.x+d[1]*sun.y+d[2]*sun.z),hor=H.hor.map((v,i)=>v+(H.glow[i]-v)*Math.pow(az,3));
  return H.top.map((v,i)=>v+(hor[i]-v)*k+H.sun[i]*(0.045*Math.pow(m,12)+0.02*Math.pow(m,3)));
}
function standInSky(H,U){
  const sun=U.uSunDir.value,W=256,Ht=128,data=new Uint16Array(W*Ht*4),h=THREE.DataUtils.toHalfFloat,c=Array.from({length:9},()=>[0,0,0]);
  const add=(d,L,w)=>{const [x,y,z]=d,b=[0.282095,0.488603*y,0.488603*z,0.488603*x,1.092548*x*y,1.092548*y*z,0.315392*(3*z*z-1),1.092548*x*z,0.546274*(x*x-y*y)];for(let i=0;i<9;i++)for(let k=0;k<3;k++)c[i][k]+=L[k]*b[i]*w};
  for(let j=0;j<Ht;j++)for(let i=0;i<W;i++){const v=(j+0.5)/Ht,a=((i+0.5)/W-0.5)*Math.PI*2,e=v*v*Math.PI/2,ce=Math.cos(e),d=[Math.sin(a)*ce,Math.sin(e),-Math.cos(a)*ce],L=skyColor(H,sun,d);
    data.set([h(L[0]),h(L[1]),h(L[2]),h(1)],(j*W+i)*4);add(d,L,ce*(2*v*Math.PI/2/Ht)*(Math.PI*2/W))}
  for(let j=0;j<16;j++)for(let i=0;i<32;i++){const y=-(j+0.5)/16,a=(i+0.5)/32*Math.PI*2,r=Math.sqrt(1-y*y);add([Math.sin(a)*r,y,Math.cos(a)*r],H.ground,Math.PI*2/512)}
  [1,2/3,2/3,2/3,0.25,0.25,0.25,0.25,0.25].forEach((k,i)=>U.uSH.value[i].set(c[i][0]*k,c[i][1]*k,c[i][2]*k));
  const t=new THREE.DataTexture(data,W,Ht,THREE.RGBAFormat,THREE.HalfFloatType);t.wrapS=THREE.RepeatWrapping;t.minFilter=THREE.LinearMipmapLinearFilter;t.magFilter=THREE.LinearFilter;t.generateMipmaps=true;t.needsUpdate=true;return t;
}
const SKY=`${PANO}uniform mat4 uInvVP;uniform sampler2D uEnv;uniform vec3 uCamPos,uSunDir,uDisc;
void main(){vec4 q=uInvVP*vec4(vUv*2.0-1.0,0.5,1.0);vec3 d=normalize(q.xyz/q.w-uCamPos),e=d;e.y=abs(e.y)*0.98+0.005;vec3 c=textureLod(uEnv,panoUV(normalize(e)),0.0).rgb;c+=uDisc*smoothstep(0.99996,0.99999,dot(d,uSunDir));o=vec4(c,1.0);}`;

// whatever the builder gave back, as meshes: a geometry, a Kit, an Object3D, instanced lots {template,iA,iB,iC}, or a list of these with x,y,z,yaw
function collect(v,out,M=new THREE.Matrix4()){
  if(!v)return out;
  if(Array.isArray(v)){for(const q of v)collect(q,out,M);return out}
  if(v instanceof Kit){out.push({geo:v.build(),M});return out}
  if(v.isBufferGeometry){if(v.attributes.mt)out.push({geo:v,M});else{const k=new Kit();k.mat(15,{color:[0.5,0.5,0.5]});k.add(v);out.push({geo:k.build(),M})}return out}
  if(v.template){out.push({lots:v,M});return out}
  if(v.isObject3D){v.updateMatrixWorld(true);v.traverse(m=>{if(!m.isMesh||!m.visible)return;const W=M.clone().multiply(m.matrixWorld);
    if(m.geometry.attributes.mt)out.push({geo:m.geometry,M:W,inst:m.isInstancedMesh?m:null});else{const k=new Kit();k.mat(15,{color:(m.material.color||new THREE.Color(0.5,0.5,0.5)).toArray()});k.add(m.geometry);out.push({geo:k.build(),M:W,inst:m.isInstancedMesh?m:null})}});return out}
  const g=v.geometry||v.object||v.mesh||v.model;
  if(g)return collect(g,out,M.clone().multiply(new THREE.Matrix4().compose(new THREE.Vector3(v.x||0,v.y||0,v.z||0),new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0,1,0),v.yaw||0),new THREE.Vector3().setScalar(v.scale||1))));
  for(const q of Object.values(v))if(q&&(q.isBufferGeometry||q.isObject3D||q instanceof Kit))collect(q,out,M);
  return out;
}

export async function shoot(model,o){
  const [w,h]=o.size,H=HOURS[o.hour]||HOURS.noon,canvas=document.createElement('canvas');canvas.width=w;canvas.height=h;document.body.appendChild(canvas);document.body.style.margin='0';
  const renderer=new THREE.WebGLRenderer({canvas,antialias:false,preserveDrawingBuffer:true});renderer.setPixelRatio(1);renderer.setSize(w,h,false);renderer.autoClear=false;renderer.toneMapping=THREE.NoToneMapping;
  const light=createLight(1024),U=light.U,el=(o.sun?o.sun[0]:H.el)*Math.PI/180,az=(o.sun?o.sun[1]:H.az)*Math.PI/180;
  U.uSunDir.value.set(Math.sin(az)*Math.cos(el),Math.sin(el),-Math.cos(az)*Math.cos(el));U.uSunCol.value.set(...H.sun);U.uShade.value=0;U.uHazeK.value=o.haze;U.uNight.value=H.night;U.uLampK.value=H.night;U.uTime.value=o.time;
  U.uEnv.value=standInSky(H,U);
  const one=v=>{const t=new THREE.DataTexture(new Uint8Array([v,0,0,255]),1,1);t.needsUpdate=true;return t},levels=new THREE.DataTexture(new Uint8Array(3600),60,60,THREE.RedFormat);levels.needsUpdate=true;
  const M=createMaterials({light,glow:one(H.night?o.glow*255:0),levels,quality:'high'});M.solid.defines.HAIR=1;M.U.uLit.value=o.lit??H.night;M.U.uGlowK.value=H.night;
  const items=collect(await model,[]);if(!items.length)throw new Error('nothing to draw: give a BufferGeometry, Kit, Object3D, lots or a list of them');
  const scene=new THREE.Scene(),shadows=new THREE.Scene(),box=new THREE.Box3(),lamps=[];let tris=0;
  const put=(geo,mat,sh,matrix,count)=>{for(const [s,m] of [[scene,mat],[shadows,sh]]){const q=count!==undefined&&!geo.isInstancedBufferGeometry?new THREE.InstancedMesh(geo,m,count):new THREE.Mesh(geo,m);q.matrixAutoUpdate=false;q.matrix.copy(matrix);q.frustumCulled=false;s.add(q)}};
  for(const it of items){
    if(it.lots){const L=it.lots,g=new THREE.InstancedBufferGeometry(),t=L.template;for(const k in t.attributes)g.setAttribute(k,t.attributes[k]);if(t.index)g.setIndex(t.index);
      for(const k of ['iA','iB','iC'])g.setAttribute(k,L[k].isBufferAttribute?L[k]:new THREE.InstancedBufferAttribute(L[k],4));g.instanceCount=g.attributes.iA.count;put(g,M.houses,M.houseShadow,it.M);
      const a=g.attributes.iA,b=g.attributes.iB;for(let i=0;i<a.count;i++){const r=Math.hypot(b.getX(i),b.getY(i))/2;box.expandByPoint(new THREE.Vector3(a.getX(i)-r,a.getY(i),a.getZ(i)-r));box.expandByPoint(new THREE.Vector3(a.getX(i)+r,a.getY(i)+b.getZ(i)*3.3+3,a.getZ(i)+r))}
      tris+=g.instanceCount*(t.index?t.index.count:t.attributes.position.count)/3;continue}
    const geo=it.geo;geo.computeBoundingBox();const n=geo.index?geo.index.count/3:geo.attributes.position.count/3;tris+=n*(it.inst?it.inst.count:1);
    if(it.inst){put(geo,M.solid,M.shadow,it.M,it.inst.count);const m=new THREE.Matrix4();for(const s of [scene,shadows]){const q=s.children.at(-1);for(let i=0;i<it.inst.count;i++){it.inst.getMatrixAt(i,m);q.setMatrixAt(i,m);box.union(geo.boundingBox.clone().applyMatrix4(m).applyMatrix4(it.M))}}}
    else{put(geo,M.solid,M.shadow,it.M);box.union(geo.boundingBox.clone().applyMatrix4(it.M))}
    const mt=geo.attributes.mt,p=geo.attributes.position,v=new THREE.Vector3();for(let i=0;i<p.count;i+=3)if(mt.getX(i)===8){v.fromBufferAttribute(p,i).applyMatrix4(it.M);const L=lamps.find(l=>l.p.distanceTo(v)<1.2);if(L)L.p.lerp(v,1/++L.n);else if(lamps.length<12)lamps.push({p:v.clone(),n:1})}
  }
  lamps.forEach((l,i)=>U.uLamp.value[i].set(l.p.x,l.p.y,l.p.z,2.2));
  const c=box.getCenter(new THREE.Vector3()),size=box.getSize(new THREE.Vector3()),fov=o.fov;
  // the ground and a 1.7 m post in a person's proportions for scale
  {if(o.ground){const k=new Kit(),E=3000,y=o.grid?-0.01:0;   // paving, or a 1 m checker with --grid
      if(o.grid)for(let i=-60;i<60;i++)for(let j=-60;j<60;j++){k.mat(15,{color:(i+j)&1?[0.22,0.22,0.22]:[0.34,0.34,0.34]});k.quad([i,0,j+1],[i+1,0,j+1],[i+1,0,j],[i,0,j])}
      k.mat(1,{color:[0.27,0.23,0.18],seed:0.61});k.quad([-E,y,E],[E,y,E],[E,y,-E],[-E,y,-E],{uv:[[-E,-E],[E,-E],[E,E],[-E,E]]});put(k.build(),M.solid,M.shadow,new THREE.Matrix4())}
    const p=new Kit(),[px,pz]=o.post||[box.min.x-0.8,Math.min(0,box.min.z)-0.6];p.mat(15,{color:[0.5,0.06,0.04]});p.cyl(px,0,pz,0.17,0.2,1.42,10);p.mat(14);p.sphere(px,1.56,pz,0.14,0.14,0.14);if(o.post!==null)put(p.build(),M.solid,M.shadow,new THREE.Matrix4())}
  const cam=new THREE.PerspectiveCamera(fov,w/h,0.15,20000);
  const yaw=o.yaw*Math.PI/180,pitch=o.pitch*Math.PI/180,T=o.target?new THREE.Vector3(...o.target):c.clone();
  const fit=Math.max(size.y/2/Math.tan(fov*Math.PI/360),Math.max(size.x,size.z)/2/Math.tan(fov*Math.PI/360)/(w/h))*1.25+Math.min(size.x,size.z)/2;
  const dist=o.dist??Math.max(3,fit);
  if(o.eye){cam.position.set(...o.eye);cam.lookAt(T)}else{cam.position.set(T.x+Math.sin(yaw)*Math.cos(pitch)*dist,Math.max(0.3,T.y+Math.sin(pitch)*dist),T.z-Math.cos(yaw)*Math.cos(pitch)*dist);cam.lookAt(T)}
  cam.updateMatrixWorld();cam.updateProjectionMatrix();U.uCamPos.value.copy(cam.position);
  const look=cam.getWorldDirection(new THREE.Vector3());
  renderer.setRenderTarget(light.target);renderer.clear(true,true,false);
  for(let i=0;i<CASCADES.length;i++){light.fit(i,cam.position,look);const s=light.size;light.target.viewport.set((i&1)*s,(i>>1)*s,s,s);light.target.scissor.copy(light.target.viewport);light.target.scissorTest=true;renderer.setRenderTarget(light.target);renderer.render(shadows,light.cams[i])}
  light.target.scissorTest=false;
  const hdr=new THREE.WebGLRenderTarget(w,h,{type:THREE.HalfFloatType,samples:4,minFilter:THREE.LinearFilter,magFilter:THREE.LinearFilter,generateMipmaps:false});
  const inv=new THREE.Matrix4().multiplyMatrices(cam.projectionMatrix,cam.matrixWorldInverse).invert();
  const sky=new Pass(SKY,{uInvVP:{value:inv},uEnv:U.uEnv,uCamPos:U.uCamPos,uSunDir:U.uSunDir,uDisc:{value:new THREE.Vector3(...H.sun).multiplyScalar(H.disc/3)}});
  renderer.setRenderTarget(hdr);renderer.clear(true,true,false);sky.render(renderer,hdr);renderer.setRenderTarget(hdr);renderer.render(scene,cam);
  // the island's own eye and film: exposure from the picture, then its grade
  const post=createPost(renderer,{light,ao:false,shaftSteps:4}),{pE,pF}=post.passes;
  const ex=new THREE.WebGLRenderTarget(1,1,{type:THREE.FloatType});pE.u.t.value=hdr.texture;pE.u.uPrev.value=null;pE.u.uReset.value=1;pE.render(renderer,ex);
  if(o.exposure){const d=new THREE.DataTexture(new Float32Array([o.exposure,0,0,1]),1,1,THREE.RGBAFormat,THREE.FloatType);d.needsUpdate=true;ex.texture=d}
  pF.u.t.value=hdr.texture;pF.u.uBloom.value=hdr.texture;pF.u.uExp.value=ex.texture;pF.u.uRes.value=new THREE.Vector2(w,h);pF.u.uSharp.value=0.4;pF.render(renderer,null);
  const gl=renderer.getContext(),err=gl.getError(),px=new Uint8Array(4);gl.readPixels(0,0,1,1,gl.RGBA,gl.UNSIGNED_BYTE,px);
  return {tris:Math.round(tris),size:[size.x,size.y,size.z].map(v=>+v.toFixed(2)),dist:+dist.toFixed(1),eye:cam.position.toArray().map(v=>+v.toFixed(1)),err,lamps:lamps.length};
}
