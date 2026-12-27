// What the weather over the carnival looks like: rain, snow and blown leaves round the camera, splashes, umbrellas, wet and white ground, lightning,
// and the fireworks of a clear night. What the weather is, and when, comes from src/carnival/sky.js. Everything that falls is moved on the graphics card,
// one draw call a kind, and nothing falls under a roof.
import * as THREE from 'three';
import {clamp,smoothstep} from '../lib/math.js';
import {mulberry32} from '../lib/rng.js';
import {HASH21,VNOISE2} from '../lib/glsl.js';
import {umbrellaModel} from '../assets/carnival-booths.js';
import {BOOTHS,KIOSKS,PADDOCK,toWorld} from './layout.js';

// ---- the roofs, as a picture seen from above: how high the lowest roof over each spot is
const MAP={x0:-32,z0:-40,w:64,d:136,n:4},W=MAP.w*MAP.n,D=MAP.d*MAP.n;
const TENTS={skee:[2.45,4.1],darts:[2.3,3.2],bottles:[2.3,3.6],rings:[2.3,3.2],cups:[2.3,3.2],ducks:[2.3,3.1],claw:[2.3,3],pusher:[2.3,3],pies:[2.3,3.2],mole:[2.3,3.2],range:[2.3,3.4],knives:[2.3,3.6],eat:[2.3,3.2],guess:[2.3,3.2],dunk:[2.3,4.3],fortune:[2.3,3.2]};
const roofs=[...Object.entries(TENTS).map(([id,[w,d]])=>({b:BOOTHS[id],x:w+0.12,z0:-d-0.5,z1:0.5,y:2.86})),{b:BOOTHS.hall,x:2.7,z0:-5.9,z1:0.3,y:3},{b:BOOTHS.bumper,x:5,z0:-11.5,z1:0.3,y:3.5},{b:PADDOCK,x:6.4,z0:-5.6,z1:5.6,y:3.4},...KIOSKS.map(q=>({b:{x:q.x,z:q.z,ry:0},x:1.7,z0:-1.7,z1:1.7,y:2.5}))];
/** How high the roof over (x,z) is, or 0 under the open sky. */
export function roofAt(x,z){for(const r of roofs){const dx=x-r.b.x,dz=z-r.b.z,c=Math.cos(r.b.ry),s=Math.sin(r.b.ry),lx=dx*c-dz*s,lz=dx*s+dz*c;if(Math.abs(lx)<r.x&&lz>r.z0&&lz<r.z1)return r.y}return 0}
function roofMap(){
  const px=new Uint8Array(W*D*4);
  for(const r of roofs){const p=[[-r.x,r.z0],[r.x,r.z0],[-r.x,r.z1],[r.x,r.z1]].map(([x,z])=>toWorld(r.b,x,z)),lo=k=>Math.min(...p.map(q=>q[k])),hi=k=>Math.max(...p.map(q=>q[k]));
    for(let j=Math.max(0,Math.floor((lo('z')-MAP.z0)*MAP.n));j<Math.min(D,(hi('z')-MAP.z0)*MAP.n);j++)for(let i=Math.max(0,Math.floor((lo('x')-MAP.x0)*MAP.n));i<Math.min(W,(hi('x')-MAP.x0)*MAP.n);i++)px[(j*W+i)*4]=r.y*50}
  const t=new THREE.DataTexture(px,W,D);t.magFilter=t.minFilter=THREE.LinearFilter;t.needsUpdate=true;return t;
}
const ROOF=`uniform sampler2D uRoof;float roofY(vec2 p){vec2 q=(p-vec2(${MAP.x0}.,${MAP.z0}.))/vec2(${MAP.w}.,${MAP.d}.);return q.x<0.||q.y<0.||q.x>1.||q.y>1.?0.:texture2D(uRoof,q).r*5.1;}`;

// ---- what falls. spec: the box round the eye, how fast it goes down and along, and how each piece is drawn
const FALLS={
  rain:{n:3600,low:1200,box:[26,15,26],v:[0,-15,0],wind:5,paint:'float a=smoothstep(1.,.2,abs(vU.x))*smoothstep(0.,.3,vU.y)*smoothstep(1.,.7,vU.y);gl_FragColor=vec4(uTint,a*.46*uK);',
    shape:'vec3 along=normalize(uV+vec3(.0001));vec3 side=normalize(cross(along,cameraPosition-c)+vec3(.0001));p=c+side*position.x*.011+along*(position.y+.5)*(.5+.35*s.x);'},
  snow:{near:'.6',n:3600,low:1200,box:[22,12,22],v:[0,-1.15,0],wind:1.6,paint:'float r=length(vU*2.-1.);gl_FragColor=vec4(uTint,smoothstep(1.,.15,r)*.92*uK);',
    shape:'c.x+=sin(uT*(.7+s.x)+s.z*20.)*.35;c.z+=cos(uT*(.6+s.y)+s.x*20.)*.35;float z=(.022+.04*s.y*s.y);p=c+(right*position.x+up*position.y)*z*2.;'},
  leaf:{n:300,low:110,box:[30,7,30],v:[0,-.5,0],wind:6.5,paint:'vec2 q=vU*2.-1.;float r=length(q*vec2(1.+.7*abs(q.y),1.));if(r>.95)discard;gl_FragColor=vec4(vC*uTint*(.75+.25*step(.07,abs(q.x))),1.);',
    shape:'c.y+=sin(uT*(1.5+s.x*2.)+s.z*20.)*.5;float a=uT*(3.+5.*s.x)+s.y*40.,b=uT*(2.+4.*s.z);vec3 e1=vec3(cos(a),sin(a)*.6,sin(a)*.8),e2=normalize(cross(e1,vec3(sin(b),cos(b),.4)));p=c+(e1*position.x+e2*position.y*1.5)*.13;vC=mix(vec3(.62,.20,.05),vec3(.80,.52,.10),s.z)*(.7+.4*s.x);'},
};
function falling({n,box,v,wind,shape,paint,near='1.4'},roof){
  const g=new THREE.InstancedBufferGeometry(),q=new THREE.PlaneGeometry(1,1),r=mulberry32(n),s=new Float32Array(n*3);for(let i=0;i<n*3;i++)s[i]=r();
  g.index=q.index;g.attributes.position=q.attributes.position;g.attributes.uv=q.attributes.uv;g.setAttribute('aS',new THREE.InstancedBufferAttribute(s,3));g.instanceCount=n;
  const u={uT:{value:0},uK:{value:0},uV:{value:new THREE.Vector3(...v)},uEye:{value:new THREE.Vector3()},uOff:{value:new THREE.Vector3()},uTint:{value:new THREE.Color()},uRoof:{value:roof}},leaf=shape.includes('vC=');
  const m=new THREE.Mesh(g,new THREE.ShaderMaterial({uniforms:u,transparent:!leaf,depthWrite:leaf,side:THREE.DoubleSide,fog:false,
    vertexShader:`attribute vec3 aS;varying vec2 vU;varying vec3 vC;uniform float uT,uK;uniform vec3 uV,uEye,uOff;${ROOF}
    void main(){vU=uv;vC=vec3(1.);vec3 s=aS,box=vec3(${box.map(b=>b.toFixed(1)).join()});vec3 c=mod(s*box+uOff-uEye,box)-box*.5+uEye;c.y+=${(box[1]*0.22).toFixed(2)};
      vec3 right=vec3(viewMatrix[0][0],viewMatrix[1][0],viewMatrix[2][0]),up=vec3(viewMatrix[0][1],viewMatrix[1][1],viewMatrix[2][1]),p;${shape}
      float ro=roofY(c.xz);if(c.y<ro||c.y<.02||fract(s.x*17.+s.y*5.)>uK||distance(c,cameraPosition)<${near})p=vec3(0.,-99.,0.);gl_Position=projectionMatrix*viewMatrix*vec4(p,1.);}`,
    fragmentShader:`varying vec2 vU;varying vec3 vC;uniform vec3 uTint;uniform float uK;void main(){${paint}\n#include <tonemapping_fragment>\n#include <colorspace_fragment>\n}`}));
  m.frustumCulled=false;m.visible=false;m.userData.noAO=true;m.userData.cam=true;m.renderOrder=6;
  // uOff is where the wind has carried the lot by now; kept small so floats stay sharp
  m.userData.step=(t,dt,k,eye,gust,tint,dir)=>{m.visible=k>0.02;u.uV.value.set(dir[0]*wind*gust,v[1],dir[1]*wind*gust);const o=u.uOff.value.addScaledVector(u.uV.value,dt);o.set(o.x%box[0],o.y%box[1],o.z%box[2]);if(!m.visible)return;u.uT.value=t%3600;u.uK.value=k;u.uEye.value.copy(eye);u.uTint.value.copy(tint)};
  return m;
}
/** Rings where drops hit the ground, all in one draw. */
function splashes(n,roof){
  const g=new THREE.InstancedBufferGeometry(),q=new THREE.PlaneGeometry(1,1).rotateX(-Math.PI/2),r=mulberry32(77),s=new Float32Array(n*3);for(let i=0;i<n*3;i++)s[i]=r();
  g.index=q.index;g.attributes.position=q.attributes.position;g.attributes.uv=q.attributes.uv;g.setAttribute('aS',new THREE.InstancedBufferAttribute(s,3));g.instanceCount=n;
  const u={uT:{value:0},uK:{value:0},uEye:{value:new THREE.Vector3()},uTint:{value:new THREE.Color()},uRoof:{value:roof}};
  const m=new THREE.Mesh(g,new THREE.ShaderMaterial({uniforms:u,transparent:true,depthWrite:false,fog:false,vertexShader:`attribute vec3 aS;varying vec2 vU;varying float vA;uniform float uT,uK;uniform vec3 uEye;${ROOF}${HASH21}
    void main(){vU=uv*2.-1.;float t=uT*2.6+aS.z*9.,n=floor(t);vA=fract(t);vec2 h=vec2(hash21(aS.xy*91.+mod(n,97.)),hash21(aS.yx*57.+mod(n,89.)));vec2 c=uEye.xz+(h-.5)*22.;float ro=roofY(c);vec3 p=vec3(c.x,.045,c.y)+position*(.05+.2*vA);if(ro>0.||aS.x>uK)p.y=-99.;gl_Position=projectionMatrix*viewMatrix*vec4(p,1.);}`,
    fragmentShader:'varying vec2 vU;varying float vA;uniform vec3 uTint;void main(){float r=length(vU);gl_FragColor=vec4(uTint,smoothstep(.55,.8,r)*smoothstep(1.,.85,r)*(1.-vA)*.5);\n#include <tonemapping_fragment>\n#include <colorspace_fragment>\n}'}));
  m.frustumCulled=false;m.visible=false;m.userData.noAO=true;m.userData.cam=true;m.renderOrder=2;
  m.userData.step=(t,k,eye,tint)=>{m.visible=k>0.05&&eye.y<14;if(!m.visible)return;u.uT.value=t%600;u.uK.value=k;u.uEye.value.copy(eye);u.uTint.value.copy(tint)};return m;
}

export const LIFT=1.15,BLOOMS=7;
/** Where the shells of the show are at s seconds in: [{i, age, x, y, z, hue, kind}], the same for everyone. */
export function shellsAt(s){const out=[];for(let i=Math.floor(s/1.15);i>=0&&i>s/1.15-6;i--){const at=i*1.15+0.5*((i*37%10)/10),age=s-at;if(age<0||age>5||at>43)continue;out.push({i,age,x:-34+((i*53)%23)*3.2,y:62+((i*31)%9)*4,z:-84-((i*17)%5)*7,hue:((i*0.381966)%1),kind:i%4})}return out}
function fireworks(low){
  const N=low?70:150,S=5,g=new THREE.BufferGeometry(),dir=new Float32Array(N*S*3),sh=new Float32Array(N*S*2),r=mulberry32(4411);
  for(let k=0;k<S;k++)for(let i=0;i<N;i++){const y=1-2*(i+0.5)/N,a=i*2.39996,q=Math.sqrt(1-y*y),j=k*N+i;dir.set([Math.cos(a)*q,y,Math.sin(a)*q],j*3);sh.set([k,r()],j*2)}
  g.setAttribute('position',new THREE.BufferAttribute(dir,3));g.setAttribute('aS',new THREE.BufferAttribute(sh,2));
  const u={uC:{value:Array.from({length:S},()=>new THREE.Vector4(0,0,0,-1))},uH:{value:Array.from({length:S},()=>new THREE.Vector4())},uPx:{value:1}};
  const m=new THREE.Points(g,new THREE.ShaderMaterial({uniforms:u,transparent:true,depthWrite:false,fog:false,blending:THREE.AdditiveBlending,vertexShader:`attribute vec2 aS;uniform vec4 uC[${S}],uH[${S}];uniform float uPx;varying vec3 vC;
    void main(){int k=int(aS.x+.5);vec4 c=uC[0],h=uH[0];${Array.from({length:S-1},(_,i)=>`if(k==${i+1}){c=uC[${i+1}];h=uH[${i+1}];}`).join('')}
      float a=c.w-${LIFT.toFixed(2)};vec3 d=position;if(h.w>.5&&h.w<1.5)d=normalize(d*vec3(1.,.12,1.));if(h.w>1.5&&h.w<2.5)d*=.55+.45*step(.5,aS.y);
      vec3 p;float s,l;if(a<0.){float u=1.+a/${LIFT.toFixed(2)};p=vec3(c.x,mix(2.,c.y,1.-(1.-u)*(1.-u))-aS.y*3.*(1.-u),c.z);s=1.6;l=.8*step(aS.y,.12);vC=vec3(1.,.7,.35)*l;}
      else{float r=(20.+8.*fract(h.r*7.))*(1.-exp(-a*2.1));p=c.xyz+d*r;p.y-=(h.w>2.5?2.6:1.5)*a*a;l=smoothstep(${(5-LIFT).toFixed(2)},.6,a)*(1.-.5*step(.6,a)*step(.5,fract(a*9.+aS.y*7.)));s=2.4;vC=mix(vec3(1.6,1.5,1.3),h.rgb*1.9,smoothstep(0.,.35,a))*l;}
      if(c.w<0.||l<.01)p=vec3(0.,-999.,0.);vec4 v=viewMatrix*vec4(p,1.);gl_Position=projectionMatrix*v;gl_PointSize=s*uPx*800./max(1.,-v.z);}`,
    fragmentShader:'varying vec3 vC;void main(){float r=length(gl_PointCoord*2.-1.);gl_FragColor=vec4(vC*pow(max(0.,1.-r),1.5)*1.6,1.);\n#include <tonemapping_fragment>\n#include <colorspace_fragment>\n}'}));
  m.frustumCulled=false;m.visible=false;m.userData.noAO=true;const c=new THREE.Color();
  m.userData.step=(s,px)=>{m.visible=s>=0;if(!m.visible)return 0;u.uPx.value=px;const L=shellsAt(s);let light=0;for(let k=0;k<S;k++)u.uC.value[k].w=-1;for(const q of L){const k=q.i%S;u.uC.value[k].set(q.x,q.y,q.z,q.age);c.setHSL(q.hue,0.85,0.58);u.uH.value[k].set(c.r,c.g,c.b,q.kind);if(q.age>LIFT)light+=Math.exp(-(q.age-LIFT)*2.4)}return light};
  return m;
}
/** A fork of lightning, far off over the fence. strike(n,side,far) shapes a new one; pose(age) lights and fades it. */
function lightning(){
  const g=new THREE.BufferGeometry(),MAXQ=90,pos=new Float32Array(MAXQ*18);g.setAttribute('position',new THREE.BufferAttribute(pos,3));
  const mat=new THREE.MeshBasicMaterial({color:new THREE.Color(2.2,2.4,3.4),transparent:true,opacity:0,depthWrite:false,fog:false,blending:THREE.AdditiveBlending,side:THREE.DoubleSide}),m=new THREE.Mesh(g,mat);m.frustumCulled=false;m.visible=false;m.userData.noAO=true;m.userData.cam=true;let was=-1;
  const shape=(n,side,far)=>{
    const r=mulberry32(n*7919+3),R=190+far*150,cx=Math.cos(side)*R,cz=26+Math.sin(side)*R,ux=-Math.sin(side),uz=Math.cos(side);let q=0;pos.fill(0);
    const seg=(a,b,w)=>{if(q>=MAXQ)return;const P=(p,s)=>[cx+ux*(p[0]+s),p[1],cz+uz*(p[0]+s)];pos.set([...P(a,-w),...P(a,w),...P(b,-w),...P(b,-w),...P(a,w),...P(b,w)],q++*18)};
    const run=(x,y,w,len,lean)=>{for(let i=0;i<len&&y>0;i++){const x2=x+(r()-0.5)*17+lean,y2=y-6-r()*8;seg([x,y],[x2,y2],w*(1-0.5*i/len));if(w>0.5&&r()<0.32)run(x2,y2,w*0.42,5+r()*6,(r()-0.5)*18);x=x2;y=y2}};
    run((r()-0.5)*40,150,0.9,26,0);g.attributes.position.needsUpdate=true};
  m.userData.step=b=>{m.visible=!!b&&b.age<0.7;if(!m.visible)return;if(b.n!==was){was=b.n;shape(b.n,b.side,b.far)}mat.opacity=smoothstep(0,0.05,b.age)*Math.exp(-b.age*4.5)};
  return m;
}

/** hits: how loud thunder is, etc., is left to the caller; this only draws. */
export function createWeather({group,low}){
  const roof=roofMap(),wet={uWet:{value:0},uWhite:{value:0},uRoof:{value:roof},uSkyLow:{value:new THREE.Color()},uSkyTop:{value:new THREE.Color()},uRipple:{value:0},uTw:{value:0}};
  const falls={};for(const k in FALLS)group.add(falls[k]=falling({...FALLS[k],n:low?FALLS[k].low:FALLS[k].n},roof));
  const drops=splashes(low?120:360,roof),show=fireworks(low),bolt=lightning();group.add(drops,show,bolt);
  let umbrellas=null;const tint=new THREE.Color(),m4=new THREE.Matrix4(),q=new THREE.Quaternion(),e=new THREE.Euler(),sc=new THREE.Vector3(),at=new THREE.Vector3(),open=[];
  const kept=new Map();
  /** A material's twin that gets wet and gathers snow. pool: it is the ground, and puddles form on it. */
  function weathered(mat,pool=false){
    const old=kept.get(mat);if(old)return old;
    const m=mat.clone();delete m.userData.shared;kept.set(mat,m);kept.set(m,m);
    m.onBeforeCompile=sh=>{
      Object.assign(sh.uniforms,wet);
      sh.vertexShader=sh.vertexShader.replace('#include <common>','#include <common>\nvarying vec3 vWp,vWn;').replace('#include <project_vertex>',`#include <project_vertex>
      {vec4 wp=vec4(transformed,1.);vec3 wn=normal;
      #ifdef USE_INSTANCING
      wp=instanceMatrix*wp;wn=mat3(instanceMatrix)*wn;
      #endif
      vWp=(modelMatrix*wp).xyz;vWn=mat3(modelMatrix)*wn;}`);
      sh.fragmentShader=sh.fragmentShader.replace('#include <common>',`#include <common>\nvarying vec3 vWp,vWn;uniform float uWet,uWhite,uRipple,uTw;uniform vec3 uSkyLow,uSkyTop;${ROOF}${HASH21}${VNOISE2}float pud=0.;`)
        .replace('#include <metalnessmap_fragment>',`#include <metalnessmap_fragment>
        if(uWet+uWhite>.003){float wy=normalize(vWn).y,ro=roofY(vWp.xz),open=smoothstep(ro-.35,ro-.02,vWp.y+step(ro,.01));
          ${pool?'open*=1.-smoothstep(0.,.3,ro);':''}
          float w=uWet*open;diffuseColor.rgb*=1.-${pool?'.42':'.2'}*w;roughnessFactor=mix(roughnessFactor,${pool?'.62':'.34'},w*.85);
          ${pool?'pud=smoothstep(.86-.42*uWet,.94-.42*uWet,vnoise2(vWp.xz*.33)*.62+vnoise2(vWp.xz*1.1+7.)*.38)*open*smoothstep(.1,.5,uWet)*(1.-uWhite);diffuseColor.rgb*=1.-.55*pud;roughnessFactor=mix(roughnessFactor,.09,pud);':''}
          float n=vnoise2(vWp.xz*${pool?'1.3':'5.'}+vWp.y)*.6+vnoise2(vWp.xz*7.)*.4,sn=smoothstep(1.02-1.08*uWhite,1.2-1.08*uWhite,n*.75+.25)*smoothstep(.35,.75,wy)*open;
          diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.86,.90,.97)*(.93+.07*n),sn*.96);roughnessFactor=mix(roughnessFactor,.9,sn);metalnessFactor*=1.-sn;}`)
        .replace('#include <emissivemap_fragment>',`#include <emissivemap_fragment>
        ${pool?`if(pud>.01){vec3 vd=normalize(vWp-cameraPosition);vec2 c=floor(vWp.xz*3.),f=fract(vWp.xz*3.)-.5;float ph=fract(uTw*1.6+hash21(c)),rr=length(f+(vec2(hash21(c+3.),hash21(c+9.))-.5)*.5),rd=rr-ph*.6,rip=uRipple*sin(rd*46.)*exp(-rd*rd*169.)*(1.-ph);
          float fr=.05+.95*pow(1.-clamp(-vd.y+rip*.25,0.,1.),4.);totalEmissiveRadiance+=mix(uSkyLow,uSkyTop,clamp(-vd.y*1.2+rip*.4,0.,1.))*fr*pud*.85;}`:''}`);
    };
    m.customProgramCacheKey=()=>'weathered'+pool;return m;
  }
  /** Swap every lit, solid material under root for its weathered twin. skip(object): leave this one and all it holds alone. */
  function dress(root,floor,skip=()=>false){const visit=o=>{if(skip(o))return;if(o.isMesh&&!Array.isArray(o.material)&&o.material.isMeshStandardMaterial&&!o.material.transparent&&o.material.onBeforeCompile===THREE.Material.prototype.onBeforeCompile)o.material=weathered(o.material,o===floor||!!o.userData.pool);for(const c of o.children)visit(c)};visit(root)}
  return {roofAt,dress,wet,
    /** t: this screen's clock. w, look, ground, bolt, show from sky.js. eye: the camera. px: screen height over 900. */
    update(t,dt,{w,look,soil,strike,showing,px=1,below=false},eye){
      wet.uWet.value=soil.wet;wet.uWhite.value=soil.white;wet.uSkyLow.value.fromArray(look.horizon);wet.uSkyTop.value.fromArray(look.mid);wet.uRipple.value=w.rain;wet.uTw.value=t%600;
      const under=eye.y>55||below?0:1,dir=[0.82,-0.57],gust=w.wind*(0.75+0.25*Math.sin(t*0.7)+0.15*Math.sin(t*2.3)),lum=0.18+0.5*look.hemiI*(look.hemi[0]*0.3+look.hemi[1]*0.5+look.hemi[2]*0.2);
      tint.setRGB(0.8,0.9,1.05).multiplyScalar(lum);falls.rain.userData.step(t,dt,w.rain*under,eye,gust,tint,dir);drops.userData.step(t,w.rain*under,eye,tint);
      tint.setRGB(1,1.02,1.08).multiplyScalar(lum*1.15);falls.snow.userData.step(t,dt,w.snow*under,eye,gust,tint,dir);tint.setRGB(1,1,1).multiplyScalar(lum*1.4);falls.leaf.userData.step(t,dt,w.leaves*under,eye,gust,tint,dir);
      bolt.userData.step(strike);return show.userData.step(showing,px);
    },
    /** Umbrellas over everybody out in it. people: the crowd's list. */
    umbrellas(people,k,t,dt){
      if(k<0.05&&!umbrellas?.visible)return;
      if(!umbrellas){umbrellas=umbrellaModel(people.length);umbrellas.visible=false;group.add(umbrellas)}
      let any=false;people.forEach((p,i)=>{const want=k>0.12+0.4*((i*37%11)/11)&&!p.staff&&!p.clown&&!(p.knock>0)&&p.m.visible&&!roofAt(p.x,p.z)?1:0,o=open[i]=clamp((open[i]||0)+(want?1:-1)*dt*1.8,0,1);
        if(o>0.01)any=true;const kid=p.tall<1.5,s=(kid?0.72:1);at.set(p.x+Math.cos(p.ry)*0.16*s,p.tall+(kid?-0.36:-0.42)+Math.abs(Math.sin(t*5+i))*0.012*p.speed,p.z-Math.sin(p.ry)*0.16*s);umbrellas.setMatrixAt(i,m4.compose(at,q.setFromEuler(e.set(0.08+0.04*Math.sin(t*1.7+i),p.ry,-0.1+0.03*Math.sin(t*1.3+i*2))),o>0.01?sc.set(s*(0.12+0.88*o),s,s*(0.12+0.88*o)):sc.set(0,0,0)))});
      umbrellas.visible=any;umbrellas.instanceMatrix.needsUpdate=true;
    }};
}
