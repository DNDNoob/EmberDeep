// The glitched course: black and green, everything on it spelled out in characters. It is on for everybody while somebody in the visit has the right plate
// on their kart (CODE). Two ways of drawing it, one alphabet:
//   createMatrixView   the whole frame, for whoever is racing or underneath: the scene is drawn small and hidden, then written out a cell at a time, each
//                      character picked by how bright that bit of the scene is, outlines by its depth. One box of the world can be left as it really is.
//   matrixSkin         the course alone, seen from the midway or the big wheel: its materials change for ones that draw the same characters.
import * as THREE from 'three';

export const CODE='XY489';
/** Is it on? looks: what everybody present drives, yours too. */
export const glitchedBy=looks=>looks.some(q=>q?.plate===CODE);
const RAMP=" .':-=+*?cxXY489#%@",G=RAMP.length,CELL=32;
let sheet=null;
/** The characters, faint to full, in one row. */
export function glyphs(){
  if(sheet)return sheet;const c=document.createElement('canvas');c.width=G*CELL;c.height=CELL*2;const g=c.getContext('2d');g.fillStyle='#000';g.fillRect(0,0,c.width,c.height);g.fillStyle='#fff';g.textAlign='center';g.textBaseline='middle';g.font='700 50px "Courier New", Consolas, monospace';
  [...RAMP].forEach((ch,i)=>g.fillText(ch,(i+0.5)*CELL,CELL*(ch==='\''||ch==='.'?0.92:1.04)));sheet=new THREE.CanvasTexture(c);sheet.minFilter=sheet.magFilter=THREE.LinearFilter;sheet.generateMipmaps=false;return sheet;
}
// what both share: a cell's character and its glow. cell: which one, f: where in it, L: 0..1. Streams run down the columns and brighten what they pass
const WRITE=`uniform sampler2D uGlyph;uniform float uT;
float h1(vec2 p){p=fract(p*vec2(.1031,.1173));p+=dot(p,p.yx+33.33);return fract((p.x+p.y)*p.x);}
float stream(vec2 c){float h=h1(vec2(c.x,7.)),y=c.y*.021+uT*(.10+.22*h)+h*9.;return pow(fract(y),7.)*step(.35,h1(vec2(c.x,floor(y))));}
vec3 write(vec2 cell,vec2 f,float L,float edge){
  float r=stream(cell),k=floor(clamp(L,0.,.999)*${G}.);float swap=step(.93-.5*r,h1(cell+floor(uT*(5.+6.*h1(cell))+h1(cell.yx)*9.)*3.1));
  if(L>.05&&swap>.5)k=5.+floor(h1(cell*1.7+floor(uT*7.))*${G-6}.);if(edge>.5)k=max(k,${G-4}.);if(L<=.05&&r>.3)k=3.+floor(h1(cell+floor(uT*9.))*9.);
  float m=texture2D(uGlyph,vec2((k+clamp(f.x,.03,.97))/${G}.,f.y)).r;float b=.2+.95*L+.7*edge+1.1*r*(.25+L);
  return mix(vec3(.05,1.,.28),vec3(.72,1.,.8),clamp(r*r*1.3+edge*.35+max(0.,L-.8)*2.,0.,1.))*m*b+vec3(.0,.26,.075)*L*L+vec3(0.,.012,.004);
}`;
/** Everything on screen, written. draw(cam,{t,flash,keep}): keep, a box {m: world to box, h: half size} drawn as it is. */
export function createMatrixView({renderer,scene}){
  let rt=null,q=null,u=null;const cam2=new THREE.OrthographicCamera(-1,1,1,-1,0,1),stage=new THREE.Scene(),was=new THREE.Color();
  function make(){
    rt=new THREE.WebGLRenderTarget(4,4,{type:THREE.HalfFloatType,depthTexture:new THREE.DepthTexture(4,4)});rt.texture.minFilter=THREE.LinearFilter;
    u={uScene:{value:rt.texture},uDepth:{value:rt.depthTexture},uGlyph:{value:glyphs()},uT:{value:0},uRes:{value:new THREE.Vector2()},uCell:{value:new THREE.Vector2()},uInv:{value:new THREE.Matrix4()},uWorld:{value:new THREE.Matrix4()},uNear:{value:0.06},uFar:{value:760},uFlash:{value:0},uKeep:{value:new THREE.Matrix4()},uHalf:{value:new THREE.Vector3()}};
    q=new THREE.Mesh(new THREE.PlaneGeometry(2,2),new THREE.ShaderMaterial({uniforms:u,depthTest:false,depthWrite:false,fog:false,toneMapped:false,
      vertexShader:`varying vec2 vU;flat varying float vE;uniform sampler2D uScene;void main(){vU=uv;gl_Position=vec4(position.xy,0.,1.);
        float s=0.;for(int i=0;i<6;i++)for(int j=0;j<5;j++){vec3 c=min(texture2DLodEXT(uScene,vec2((float(i)+.5)/6.,(float(j)+.5)/7.),0.).rgb,vec3(3.));s+=dot(c,vec3(.3,.5,.2));}vE=clamp(.42/max(.012,s/30.),.5,12.);}`.replace('texture2DLodEXT','textureLod'),
      fragmentShader:`varying vec2 vU;flat varying float vE;uniform sampler2D uScene,uDepth;uniform vec2 uRes,uCell;uniform mat4 uInv,uWorld,uKeep;uniform vec3 uHalf;uniform float uNear,uFar,uFlash;${WRITE}
        float lin(float d){float z=d*2.-1.;return 2.*uNear*uFar/(uFar+uNear-z*(uFar-uNear));}
        float deep(vec2 uv){return lin(texture2D(uDepth,uv).r);}
        void main(){
          vec2 px=vU*uRes;float raw=texture2D(uDepth,vU).r;
          if(uHalf.x>0.){vec4 v=uInv*vec4(vU*2.-1.,raw*2.-1.,1.);vec3 p=(uKeep*(uWorld*vec4(v.xyz/v.w,1.))).xyz;
            if(raw<1.&&all(lessThan(abs(p),uHalf))){vec3 c=texture2D(uScene,vU).rgb;c=(c*(2.51*c+.03))/(c*(2.43*c+.59)+.14);gl_FragColor=vec4(pow(clamp(c,0.,1.),vec3(1./2.2)),1.);return;}}
          if(uFlash>0.){float row=floor(px.y/uCell.y);px.x+=(h1(vec2(row,floor(uT*24.)))-.5)*uFlash*uRes.x*.22;}
          vec2 cell=floor(px/uCell),mid=(cell+.5)*uCell/uRes,d=uCell/uRes*.27;mid=clamp(mid,vec2(.001),vec2(.999));
          vec3 c=(texture2D(uScene,mid).rgb*2.+texture2D(uScene,mid+d).rgb+texture2D(uScene,mid-d).rgb+texture2D(uScene,mid+vec2(d.x,-d.y)).rgb+texture2D(uScene,mid+vec2(-d.x,d.y)).rgb)/6.;
          float z=deep(mid),s=uCell.x/uRes.x,w=uCell.y/uRes.y,far=step(uFar*.6,z);float zx=max(deep(mid+vec2(s,0.)),deep(mid-vec2(s,0.))),zy=max(deep(mid+vec2(0.,w)),deep(mid-vec2(0.,w)));
          float edge=(1.-far)*step(.16,(max(zx,zy)-z)/z)*step(z,120.);
          float L=1.-exp(-dot(c,vec3(.3,.5,.2))*vE*1.7);L*=1.+.55*smoothstep(16.,4.,z);L=pow(L,1.05);L=mix(L,L*.13,far);   // the sky is nearly nothing: just the streams
          vec3 o=write(cell,fract(px/uCell),L,edge);
          if(uFlash>0.)o=mix(o,vec3(.1,1.,.35)*step(.5,h1(floor(px/uCell.y)+floor(uT*30.))),uFlash*uFlash*.75);
          gl_FragColor=vec4(pow(clamp(o,0.,1.),vec3(1./1.35)),1.);
        }`}));
    q.frustumCulled=false;stage.add(q);
  }
  return {
    draw(cam,{t,flash=0,keep=null},w,h){
      if(!q)make();const k=h>1200?0.6:0.85,W=Math.max(2,Math.round(w*k)),H=Math.max(2,Math.round(h*k));if(rt.width!==W||rt.height!==H)rt.setSize(W,H);
      const ch=Math.max(9,Math.round(h/66)),auto=renderer.autoClear;u.uCell.value.set(Math.max(5,Math.round(ch*0.62)),ch);u.uRes.value.set(w,h);u.uT.value=t%900;u.uFlash.value=flash;u.uNear.value=cam.near;u.uFar.value=cam.far;u.uInv.value.copy(cam.projectionMatrixInverse);
      if(keep){u.uKeep.value.copy(keep.m);u.uHalf.value.copy(keep.h)}else u.uHalf.value.set(0,0,0);
      renderer.autoClear=true;renderer.setRenderTarget(rt);renderer.render(scene,cam);u.uWorld.value.copy(cam.matrixWorld);renderer.setRenderTarget(null);renderer.render(stage,cam2);renderer.autoClear=auto;
    },
    dispose(){rt?.dispose();rt?.depthTexture?.dispose();q?.material.dispose();q?.geometry.dispose();rt=q=null},
  };
}
/** Dress a group in characters, or undress it again. */
export function matrixSkin(root){
  const twins=new Map(),bare=new Map(),uT={value:0},uCell={value:new THREE.Vector2(7,12)};
  const twin=m=>{
    let q=twins.get(m);if(q)return q;const map=m.map||null,u={uT,uCell,uGlyph:{value:glyphs()},uTint:{value:m.color||new THREE.Color(1,1,1)},uMap:{value:map}};
    q=new THREE.ShaderMaterial({uniforms:u,side:m.side,vertexColors:!!m.vertexColors,fog:false,toneMapped:false,
      vertexShader:`varying vec3 vC;varying vec2 vU;varying float vL;void main(){vU=uv;vC=vec3(1.);
        #ifdef USE_COLOR
        vC*=color;
        #endif
        vec3 n=normal;vec4 p=vec4(position,1.);
        #ifdef USE_INSTANCING
        p=instanceMatrix*p;n=mat3(instanceMatrix)*n;
        #endif
        #ifdef USE_INSTANCING_COLOR
        vC*=instanceColor;
        #endif
        vL=.45+.55*max(0.,dot(normalize(mat3(modelMatrix)*n+1e-5),normalize(vec3(-.4,.8,-.35))));gl_Position=projectionMatrix*modelViewMatrix*p;}`,
      fragmentShader:`varying vec3 vC;varying vec2 vU;varying float vL;uniform vec3 uTint;uniform vec2 uCell;${map?'uniform sampler2D uMap;':''}${WRITE}
        void main(){vec3 c=vC*uTint;${map?'vec4 t=texture2D(uMap,vU);if(t.a<.4)discard;c*=t.rgb;':''}float L=pow(1.-exp(-dot(c,vec3(.3,.5,.2))*vL*4.2),1.2);vec2 cell=floor(gl_FragCoord.xy/uCell);gl_FragColor=vec4(write(cell,fract(gl_FragCoord.xy/uCell),L,0.),1.);
        #include <colorspace_fragment>
        }`});q.color=m.color;twins.set(m,q);return q;   // what lights up and blinks goes on doing so: the color is the same object
  };
  let on=false;
  return {on:()=>on,
    set(v){if(v===on)return;on=v;if(v)root.traverse(o=>{if(o.isMesh&&!Array.isArray(o.material)){bare.set(o,o.material);o.material=twin(o.material)}});else{for(const [o,m] of bare)o.material=m;bare.clear()}},
    tick(t,h){uT.value=t%900;uCell.value.set(Math.max(5,Math.round(h/74*0.62)),Math.max(9,Math.round(h/74)))},
    dispose(){for(const q of twins.values())q.dispose();twins.clear()}};
}
