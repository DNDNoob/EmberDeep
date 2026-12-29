// The Bard's fire show (docs/aritor.md "The Bard's first appearance"): flames, and the smoke and light over them that takes shape. Everything is
// worked out from a seed at load; the drawing is three calls: the flames, the figures (one cloud of soft motes, each belonging to one of the
// bodies of bardshow/script.js), and the leaves he goes away in.
//   fireShow({seed,quality}) -> {node,set({t,bodies,fire,burst,leaves,bard}),dispose()}   bard: {x,y,z} his head, which nothing hides
//     bodies: stageAt(t); fire: fireAt(t); burst: {age,kind,x,y,z}|null; leaves: {age,x,z}|null; all in the node's frame, y 0 the fire's foot
//   fireShowModel(): one of them for the catalog, playing the telling through
import * as THREE from 'three';
import {BODIES,stageAt,fireAt,THROWS,END} from '../aritor/bardshow/script.js';
import {adaptPose} from '../lib/anim.js';
import {TAU,clamp,lerp} from '../lib/math.js';
import {mulberry32} from '../lib/rng.js';

const N=BODIES.length,SPARK=N;
// who is what: motes, shape, two colors
const LOOK={eloyan:[2300,'maker',[1,0.95,0.84],[0.75,0.85,1]],gado:[1500,'ball',[1,0.72,0.22],[1,0.93,0.66]],tega:[1900,'king',[0.06,0.2,1],[0.3,0.55,1]],vando:[1500,'queen',[0.35,0.72,1],[0.85,0.96,1]],
  kalon:[1900,'king',[1,0.015,0.015],[1,0.12,0.02]],ari:[1900,'queen',[0.04,0.8,0.2],[0.05,0.3,1.7]],tomah:[1200,'keeper',[0.62,0.14,1],[0.85,0.5,1]],first:[260,'ball',[1,0.45,0.75],[1,0.8,0.7]],second:[320,'ball',[0.2,0.9,0.85],[0.8,1,0.6]],third:[380,'ball',[1,0.6,0.15],[0.95,0.3,0.5]],song:[260,'ball',[0.6,0.85,1],[1,1,1]]};
const SPARKS=900;

// a mote's place in a standing figure about 1.9 high, its middle at 0; limb 1 and 2 are the arms, hanging (they turn at the shoulder in the shader)
export const SHOULDER=[0.2,0.44];
function figure(kind,r){
  const u=r(),v=r(),a=r()*TAU,q=kind==='queen',m=kind==='maker',tomah=kind==='keeper',ring=(R,D,y,edge=0.55)=>{// more of them near the outline, so that it reads
    const b=r()<edge?(r()<0.5?0:Math.PI)+(r()-0.5)*0.9:a;return [Math.cos(b)*R,y,Math.sin(b)*D,0]};
  if(u<0.13){const y=2*r()-1,k=Math.sqrt(1-y*y);return [Math.cos(a)*k*0.105,0.70+y*0.135,Math.sin(a)*k*0.11,0]}   // the head
  if(u<0.21){// what it wears on it
    if(m){const R=0.27+0.02*r();return [Math.cos(a)*R,0.74+Math.sin(a)*R,-0.05,0]}
    if(tomah){const y=r();return ring(0.13+0.05*(1-y),0.13,0.62+y*0.27,0.7)}
    const n=q?3:5,i=Math.floor(r()*n),h=v,x=(i-(n-1)/2)/(n-1)*0.27,w=(1-h)*0.03;return [x*(1+h*0.45)+(r()-0.5)*w*2,0.80+h*(q?(i===1?0.27:0.13):i%2?0.17:0.25),(r()-0.5)*0.06,0]}
  if(u<0.29&&q){const y=r();return [(r()<0.5?-1:1)*(0.1+0.05*Math.sin(y*5)+0.03*r()),0.74-y*0.55,-0.05,0]}   // hair to the waist
  if(u<0.5){const s=r()<0.5?-1:1,l=v,sleeve=(m?0.12:tomah?0.10:q?0.05:0.065)*l*l+0.034,b=r()*TAU;return [s*(SHOULDER[0]+Math.cos(b)*sleeve),SHOULDER[1]-l*0.64,Math.sin(b)*sleeve*0.7,s<0?1:2]}
  if(u<0.66){const y=r(),R=q?lerp(0.105,0.185,Math.abs(y-0.25)**0.7):lerp(0.15,0.235,y);return ring(R,R*0.55,lerp(0.02,0.52,y))}   // the trunk
  // robe or gown to the ground, folds in it
  const y=r()<0.16?0.02*v:v,flare=q?0.12+0.42*(1-y)**1.5:m?0.18+0.26*(1-y):0.16+0.2*(1-y),fold=1+0.09*Math.sin(a*9+y*3),b=r()<0.22?(r()<0.5?0:Math.PI)+(r()-0.5)*0.7:a;
  if(!q&&!m&&r()<0.3){const w=0.3+0.24*(1-y);return [(r()*2-1)*w,lerp(-0.92,0.46,y),-0.16-0.12*(1-y),0]}   // a cloak behind
  return [Math.cos(b)*flare*fold,lerp(-0.95,0.03,y),Math.sin(b)*flare*fold*0.7,0];
}
const MOTE_VS=`precision highp float;
uniform vec4 uP[${N+1}],uC[${N+1}],uA[${N+1}],uV[${N+1}];uniform float uTime,uBurst;uniform vec4 uBurstAt,uFireK,uBard;uniform vec3 uBurstA,uBurstB;
in vec3 aFig,aBall,aCol;in vec4 aK;   // aK: whose, which limb, a number of its own, its size class
out vec2 vQ;out vec4 vC;
vec3 h3(float n){return fract(sin(vec3(n,n+7.13,n+17.7)*vec3(43.7,71.3,57.9))*vec3(4375.85,2222.17,3131.7));}
void main(){
  int w=int(aK.x+0.5);float R=aK.z,cls=aK.w;vec3 q=position;vQ=q.xy*2.0;vec3 hh=h3(R*91.0+aK.x);
  vec3 right=normalize(vec3(viewMatrix[0][0],viewMatrix[1][0],viewMatrix[2][0])*mat3(modelMatrix)),p;float size,al;vec3 col=aCol;
  if(w==${SPARK}){
    // sparks off the logs, and the powder going up
    if(R<0.3||uBurst<0.0){float T=1.5+hh.y*2.0,k=fract(uTime/T+hh.z);float a=hh.x*6.283+k*2.0;p=vec3(cos(a)*(0.18+k*0.35),0.35+k*(1.2+uFireK.x*1.3),sin(a)*(0.18+k*0.35))+vec3(sin(uTime*3.0+R*40.0),0.0,cos(uTime*2.6+R*31.0))*0.09*k;size=0.022;al=(1.0-k)*(1.0-k)*uFireK.y;col=vec3(1.0,0.45,0.1);if(uBurst<0.0&&R>=0.3)al*=0.25;}
    else{float a=hh.x*6.283,up=0.35+hh.y*0.9,g=uBurst,drag=1.0-exp(-g*2.2);p=uBurstAt.xyz+vec3(cos(a)*hh.z*(0.5+1.9*up*up),up*4.3,sin(a)*hh.z*(0.5+1.9*up*up))*drag*uBurstAt.w;p.y-=g*g*0.16*hh.y;p+=vec3(sin(g*4.0+R*50.0),0.0,cos(g*3.5+R*44.0))*0.12*drag;
      size=mix(0.10,0.028,min(1.0,g*1.4))*(0.7+hh.z);al=5.0*min(1.0,uBurstAt.w*uBurstAt.w*1.6)*exp(-g*1.3)*step(0.0,g);col=mix(uBurstA,uBurstB,step(0.5,hh.x));if(uBurstAt.w<0.0){al=0.0;}}
  }else{
    vec4 P=uP[w],A=uA[w],V=uV[w];float f=A.x,sc=P.w,big=step(0.86,cls);
    vec3 g=aFig;
    // the arms, turned at the shoulder
    if(aK.y>0.5){float s=aK.y<1.5?-1.0:1.0,an=aK.y<1.5?A.y:A.z;vec2 o=vec2(s*${SHOULDER[0].toFixed(2)},${SHOULDER[1].toFixed(2)}),d=g.xy-o;d.x*=s;float c=cos(an),n=sin(an);d=vec2(d.x*c-d.y*n,d.x*n+d.y*c);d.x*=s;g.xy=o+d;g.z+=0.2*sin(min(an,1.6))*length(d);}
    float cy=cos(V.w),sy=sin(V.w);g=vec3(g.x*cy+g.z*sy,g.y,g.z*cy-g.x*sy);
    // cloth and hair stir; some of it goes up in licks of flame
    float lick=fract(uTime*(0.45+hh.x*0.5)+R),li=step(0.72,cls)*(1.0-big);
    g.x+=sin(uTime*2.1+g.y*4.0+P.x)*0.03*(0.6-g.y);g+=li*vec3(sin(uTime*3.0+R*30.0)*0.07*lick,lick*0.42,cos(uTime*2.7+R*21.0)*0.05*lick);
    vec3 back=cross(right,vec3(0.0,1.0,0.0)),fig=right*g.x+vec3(0.0,g.y,0.0)+back*g.z;
    // a ball: a turning skin of smoke round a bright heart
    float sp=uTime*(0.5+0.25*aK.x)+aBall.y*2.4;vec3 b=vec3(aBall.x*cos(sp)-aBall.z*sin(sp),aBall.y,aBall.x*sin(sp)+aBall.z*cos(sp));b+=li*vec3(sin(uTime*2.0+R*25.0)*0.12,lick*0.75,cos(uTime*1.7+R*31.0)*0.12)*lick;
    float grow=smoothstep(R*0.35,0.65+R*0.35,f);vec3 mid=mix(b,fig,grow);mid+=sin(grow*3.1416)*vec3(sin(R*70.0+uTime*3.0),cos(R*50.0),sin(R*90.0))*0.22;
    p=P.xyz+mid*sc;
    // what it leaves behind as it goes
    float lag=step(0.55,hh.y)*(1.0-0.6*f);p-=V.xyz*lag*hh.z*1.1;p.y+=lag*hh.z*min(1.0,length(V.xyz))*0.25;
    // loose dust, slowly turning over the whole fire
    float da=hh.x*6.283+uTime*(0.12+0.1*hh.y),dr=0.4+4.6*hh.y*(0.45+0.55*fract(R*17.3)),lift=fract(R*29.7)*fract(R*53.1);vec3 dust=vec3(cos(da)*dr,1.0+3.2*hh.z*(1.0-0.35*hh.y)+2.6*lift+0.35*sin(uTime*0.6+R*60.0),sin(da)*dr);float loose=smoothstep(R*0.4,0.6+R*0.4,A.w);
    p=mix(p,dust,loose);
    float smoke=big;size=mix(mix(0.045,0.034,f)*(0.6+0.6*sc),0.05,loose)*(0.75+0.5*hh.x)*mix(1.0,5.5,smoke);
    al=uC[w].w*mix(0.95,0.07,smoke)*mix(1.0,0.35+0.65*(1.0-hh.z),lag*min(1.0,length(V.xyz)))*(1.0-li*lick*0.85)*(0.75+0.25*sin(uTime*(3.0+hh.y*5.0)+R*80.0));
    // the heart of a ball burns brighter than its skin
    col=mix(col,vec3(1.0),0.5*(1.0-f)*smoothstep(0.5,0.05,length(aBall)));col=mix(col,vec3(0.42,0.38,0.40),loose*0.92);al*=mix(1.0,0.5,loose);
    al*=mix(0.62+0.5*sin(b.y*5.0+atan(b.z,b.x)*2.0+R*2.0),1.0,f)*step(0.001,uC[w].w);
  }
  vec4 mv=viewMatrix*modelMatrix*vec4(p,1.0);
  // never smaller than a point or so, and none in the eye
  float px=max(size,-mv.z*0.0016);al*=(size/px)*(size/px)*smoothstep(0.4,1.6,-mv.z);
  // the teller's face stays clear: what drifts between it and the eye thins out (uBard: his head, and whether he is there)
  if(uBard.w>0.0){vec3 hd=(viewMatrix*modelMatrix*vec4(uBard.xyz,1.0)).xyz;if(mv.z>hd.z&&mv.z<-0.1){float k=hd.z/mv.z;vec2 off=max(abs(mv.xy*k-hd.xy)-px*k*0.8,0.0)/vec2(0.52,0.68);al*=1.0-uBard.w*0.97*(1.0-smoothstep(0.45,1.0,length(off)));}}
  mv.xy+=q.xy*2.0*px*step(0.0005,al);gl_Position=projectionMatrix*mv;vC=vec4(col,al);
}`;
const MOTE_FS=`precision highp float;in vec2 vQ;in vec4 vC;uniform float uGain;layout(location=0) out vec4 o;void main(){float r=dot(vQ,vQ);if(r>1.0)discard;float a=(1.0-r);o=vec4(vC.rgb*uGain,a*a*vC.a*0.5);}`;
const FLAME_VS=`precision highp float;uniform vec4 uFireK;uniform float uTime;in vec4 aF;out vec2 vQ;out float vS;
void main(){vec3 right=normalize(vec3(viewMatrix[0][0],viewMatrix[1][0],viewMatrix[2][0])*mat3(modelMatrix));vQ=uv;vS=aF.w;float h=uFireK.x*(0.62+0.5*aF.z)*(0.88+0.12*sin(uTime*(5.0+aF.w*4.0)+aF.w*20.0)),w=uFireK.z*(0.5+0.35*aF.z);
  vec3 p=vec3(aF.x*uFireK.z,0.24,aF.y*uFireK.z)+right*(position.x*w*2.0)+vec3(0.0,uv.y*h*1.25,0.0);gl_Position=projectionMatrix*viewMatrix*modelMatrix*vec4(p,1.0);}`;
const FLAME_FS=`precision highp float;in vec2 vQ;in float vS;uniform float uTime,uGain;uniform vec4 uFireK;layout(location=0) out vec4 o;
float h(vec2 p){return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453);}float n(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.0-2.0*f);return mix(mix(h(i),h(i+vec2(1,0)),f.x),mix(h(i+vec2(0,1)),h(i+vec2(1,1)),f.x),f.y);}
void main(){vec2 q=vec2(vQ.x*2.0-1.0,vQ.y);float t=uTime*1.9+vS*30.0,a=n(vec2(q.x*2.2+vS*9.0,q.y*2.6-t)),b=n(vec2(q.x*5.0-vS*5.0,q.y*5.5-t*1.7));
  q.x+=((a-0.5)*1.15+(b-0.5)*0.45)*(0.12+q.y);float w=0.8*pow(max(0.0,1.0-q.y),0.8)*pow(clamp(q.y*5.0+0.12,0.0,1.0),0.6),d=1.0-abs(q.x)/max(w,1e-3);float f=smoothstep(0.0,0.85,d+(b-0.5)*0.9*q.y)*smoothstep(1.0,0.45,q.y+(a-0.5)*0.8);
  float heat=clamp(f*(1.15-q.y*0.9),0.0,1.0);vec3 c=mix(vec3(0.5,0.035,0.002),vec3(1.0,0.26,0.02),smoothstep(0.08,0.55,heat));c=mix(c,vec3(1.0,0.66,0.22),smoothstep(0.6,1.0,heat));
  vec3 war=fract(vS*7.3)<0.5?vec3(0.05,0.2,1.0):vec3(1.0,0.05,0.02);c=mix(c,war*(0.5+heat),uFireK.w);o=vec4(c*uGain*1.5,f*0.34);}`;
const LEAF_VS=`precision highp float;uniform vec3 uLeaf;uniform float uAge;in vec4 aL,aM;in vec3 aCol;out vec3 vC;out vec2 vQ;
void main(){vec2 q=position.xy;vQ=q;float a0=aL.x*6.283,R=0.08+0.2*aL.y,y0=0.06+1.78*aL.z;
  // from the head down he comes loose; each leaf drops, turns over, and is carried off a little by the wind
  float t=max(0.0,uAge-(1.0-aL.z)*1.5-aL.w*0.9),v=0.26+0.3*aM.x,fall=y0/v,k=min(t,fall),on=smoothstep(0.0,0.05,uAge)*(1.0-smoothstep(16.0+aM.y*6.0,22.0+aM.y*8.0,uAge));
  float sw=sin(t*2.6+aM.z*20.0),burst=1.0-exp(-k*1.6);vec3 p=vec3(cos(a0)*R,y0,sin(a0)*R)+vec3(cos(a0)*burst*(0.35+aM.y*1.1)+k*(0.35+0.25*aM.w)+sw*0.16*burst,-v*k+0.10*cos(t*5.2+aM.z*20.0)*burst*step(t,fall),sin(a0)*burst*(0.35+aM.y*1.1)+k*0.12+cos(t*2.2+aM.z*15.0)*0.14*burst);p.y=max(p.y,0.012+aM.x*0.01);
  float land=step(fall,t),ax=k*(3.0+3.0*aM.y)+aM.z*6.0,ay=aM.w*6.283+k*1.7;ax=mix(ax,1.5708,land);
  float s=(0.042+0.03*aM.x)*on;vec3 l=vec3(q.x*s,q.y*s,0.0);float c=cos(ax),n=sin(ax);l=vec3(l.x,l.y*c,l.y*n);vec3 N=vec3(0.0,-n,c);c=cos(ay);n=sin(ay);l=vec3(l.x*c+l.z*n,l.y,l.z*c-l.x*n);N=vec3(N.z*n,N.y,N.z*c);
  vC=aCol*(0.55+0.45*abs(N.y));gl_Position=projectionMatrix*viewMatrix*modelMatrix*vec4(p+vec3(uLeaf.x,uLeaf.y,uLeaf.z)+l,1.0);}`;
const LEAF_FS=`precision highp float;in vec3 vC;in vec2 vQ;uniform float uDay;layout(location=0) out vec4 o;void main(){float w=0.62*pow(max(0.0,1.0-abs(vQ.y)),0.6)*(1.0+0.35*sin(vQ.y*14.0));if(abs(vQ.x)>w)discard;o=vec4(vC*uDay*(abs(vQ.x)<0.05?0.6:1.0),1.0);}`;
const WHITE=[[1,0.98,0.92],[0.9,0.94,1]],KINDS=[WHITE,[[1,0.4,0.6],[0.3,0.9,1]],[[0.1,0.25,1],[1,0.08,0.03]],[[1,0.06,0.02],[1,0.4,0.1]],[[1,0.85,0.5],[1,0.98,0.9]]];

export function fireShow({seed=7,quality='high'}={}){
  const r=mulberry32(seed*7919+5),node=new THREE.Group(),own=[],share=quality==='low'?0.5:quality==='medium'?0.75:0.9;
  const V=()=>Array.from({length:N+1},()=>new THREE.Vector4(0,-999,0,0)),U={uP:{value:V()},uC:{value:V().map(v=>v.set(1,1,1,0))},uA:{value:V().map(v=>v.set(0,0,0,0))},uV:{value:V().map(v=>v.set(0,0,0,0))},uTime:{value:0},uBurst:{value:-1},uBurstAt:{value:new THREE.Vector4(0,0,0,0)},uBurstA:{value:new THREE.Vector3(1,1,1)},uBurstB:{value:new THREE.Vector3(1,1,1)},
    uFireK:{value:new THREE.Vector4(1,1,0.5,0)},uGain:{value:1.5},uBard:{value:new THREE.Vector4()},uLeaf:{value:new THREE.Vector3()},uAge:{value:-1},uDay:{value:0.55}};
  const quad=(attrs,count,mat)=>{const g=new THREE.InstancedBufferGeometry(),b=new THREE.PlaneGeometry(1,1);g.setAttribute('position',b.attributes.position);g.setAttribute('uv',b.attributes.uv);g.setIndex(b.index);for(const [k,[a,n]] of Object.entries(attrs))g.setAttribute(k,new THREE.InstancedBufferAttribute(new Float32Array(a),n));g.instanceCount=count;const m=new THREE.Mesh(g,mat);m.frustumCulled=false;own.push(g,mat);node.add(m);return m};
  const mat=(vs,fs,o)=>new THREE.ShaderMaterial({glslVersion:THREE.GLSL3,vertexShader:vs.replace('precision highp float;','precision highp float;\n'),fragmentShader:fs,uniforms:U,side:THREE.DoubleSide,...o}),light={transparent:true,depthWrite:false,blending:THREE.AdditiveBlending};
  // ---- the motes
  const F=[],B=[],C=[],K=[];let n=0;
  for(const [i,id] of BODIES.entries()){const [count,kind,c1,c2]=LOOK[id];for(let j=0,m=Math.round(count*share);j<m;j++,n++){const f=kind==='ball'?[0,0,0,0]:figure(kind,r),y=2*r()-1,a=r()*TAU,k=Math.sqrt(1-y*y),R=r()<0.3?0.5*Math.cbrt(r()):0.8+0.2*r(),c=r()<0.5?c1:c2,g=0.8+0.4*r();
      F.push(f[0],f[1],f[2]);B.push(Math.cos(a)*k*R,y*R,Math.sin(a)*k*R);C.push(c[0]*g,c[1]*g,c[2]*g);K.push(i,f[3],r(),r())}}
  for(let j=0;j<SPARKS*share;j++,n++){F.push(0,0,0);B.push(0,0,0);C.push(1,0.5,0.1);K.push(SPARK,0,j<220*share?r()*0.29:0.31+r()*0.69,r())}
  const motes=quad({aFig:[F,3],aBall:[B,3],aCol:[C,3],aK:[K,4]},n,mat(MOTE_VS,MOTE_FS,light));motes.name='motes';motes.renderOrder=6;
  // ---- the flames
  const A=[];for(let i=0;i<13;i++){const a=i*2.4,q=0.62*Math.sqrt(i/13);A.push(Math.cos(a)*q,Math.sin(a)*q,1-i/16,r())}
  const flames=quad({aF:[A,4]},13,mat(FLAME_VS,FLAME_FS,light));flames.name='flames';flames.renderOrder=5;
  // ---- the leaves
  const L=[],M=[],D=[];const m=Math.round(420*share);for(let i=0;i<m;i++){L.push(r(),r(),r(),r());M.push(r(),r(),r(),r());const c=[[0.95,0.62,0.05],[0.85,0.38,0.03],[0.72,0.05,0.02],[0.9,0.12,0.03],[1,0.78,0.16]][r()*5|0],g=0.75+r()*0.5;D.push(c[0]*g,c[1]*g,c[2]*g)}
  const leaves=quad({aL:[L,4],aM:[M,4],aCol:[D,3]},m,mat(LEAF_VS,LEAF_FS,{}));leaves.name='leaves';
  leaves.geometry.attributes.position=new THREE.BufferAttribute(new Float32Array([-1,1,0,1,1,0,-1,-1,0,1,-1,0]),3);
  return {node,uniforms:U,count:n,
    set({t,time=t,bodies,fire,burst=null,leaves:gone=null,day,bard=null}){
      U.uBard.value.set(bard?.x??0,bard?.y??1.62,bard?.z??0,bard?1:0);
      U.uTime.value=time;if(day!==undefined)U.uDay.value=day;
      for(let i=0;i<N;i++){const b=bodies[i];U.uP.value[i].set(b.x,b.y+0.4,b.z,b.s);U.uC.value[i].w=b.k;U.uA.value[i].set(clamp(b.f,0,1),b.l,b.r,b.d);const v=Math.hypot(b.vx,b.vy,b.vz),q=v>2.4?2.4/v:1;U.uV.value[i].set(b.vx*q,b.vy*q,b.vz*q,b.yaw)}
      U.uFireK.value.set(fire.h,Math.min(1.6,fire.glow),fire.w,fire.mix);
      if(burst){U.uBurst.value=burst.age;U.uBurstAt.value.set(burst.x||0,burst.y??0.5,burst.z||0,burst.size??1);const c=KINDS[burst.kind]||WHITE;U.uBurstA.value.set(...c[0]);U.uBurstB.value.set(...c[1])}else U.uBurst.value=-1;
      leaves.visible=!!gone;if(gone){U.uAge.value=gone.age;U.uLeaf.value.set(gone.x,gone.y||0,gone.z)}
    },
    dispose(){node.removeFromParent();for(const o of own)o.dispose()}};
}
// the burst that is going up at time t, or null
export function burstAt(t){let q=null;for(const b of THROWS)if(t>=b.t&&t<b.t+3.5)q={age:t-b.t,kind:b.kind};return q}
export function fireShowModel({seed}={}){const S=fireShow({seed}),out=[];S.node.userData.dispose=S.dispose;S.node.userData.pose=t=>{const q=t%END;S.set({t:q,bodies:stageAt(q,out),fire:fireAt(q),burst:burstAt(q)})};S.node.userData.pose(30);return adaptPose(S.node,[])}
