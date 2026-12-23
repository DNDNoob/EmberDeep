// More animals of the island: humpback whale, dolphin, reef manta, ghost crab, jungle fowl, macaw and fruit bat. Same rules as island-life.js: they
// face -z, are built in meters, and use the tropical.js vertex format. aux.w is the surface (2 thin wing, 3 skin and feather, 4 wet skin); what
// aux.x and aux.y mean is written above each animal, and MOVES has the GLSL that reads them.
import * as THREE from 'three';
import {TAU,clamp,lerp,smoothstep as ss} from '../lib/math.js';
import {adaptPose} from '../lib/anim.js';
import {mulberry32} from '../lib/rng.js';
import {Mesher,V,tint,mixc,limb} from './tropical.js';
import {body,sheet} from './island-life.js';

const BLACK=[0.02,0.02,0.024];
// smooth reading of a table [[t,value],...]
const along=(T,t)=>{let i=0;while(i<T.length-2&&t>T[i+1][0])i++;const [a,p]=T[i],[b,q]=T[i+1],k=clamp((t-a)/(b-a),0,1);const l=i?(q-T[i-1][1])/(b-T[i-1][0]):(q-p)/(b-a),r=i<T.length-2?(T[i+2][1]-p)/(T[i+2][0]-a):(q-p)/(b-a),w=b-a,k2=k*k,k3=k2*k;return p*(2*k3-3*k2+1)+l*w*(k3-2*k2+k)+q*(3*k2-2*k3)+r*w*(k3-k2)};
// rewrites aux for every vertex added since `from`
const mark=(m,from,f)=>{for(let i=from;i<m.count;i++){const a=f(m.p[i*3],m.p[i*3+1],m.p[i*3+2]);for(let k=0;k<4;k++)m.a[i*4+k]=a[k]}};
// an upright fin: outline [z,y] fanned from its first point, a little thickness at the root
function fin(m,pts,x,col,kind){for(const s of [-1,1]){const b=m.count;pts.forEach(([z,y],i)=>m.v(V(x+s*(i===0?0.02:0.004),y,z),V(s,0.05,0),0,0,col(i/(pts.length-1)),0,0,0,kind));for(let i=1;i<pts.length-1;i++)s>0?m.tri(b,b+i,b+i+1):m.tri(b,b+i+1,b+i)}}
const spot=(x,y,z,f)=>Math.sin(x*f*1.7+1.3)*Math.sin(y*f*2.1+z*f*0.6)*Math.sin(z*f*1.3+0.7);

// aux.x: how far out along a flipper (the sign is the side). The body bends by its z in the shader.
export function whale(){   // 13 m humpback
  const m=new Mesher(),L=13,W=[[0,0.10],[0.03,0.42],[0.10,0.86],[0.22,1.30],[0.36,1.52],[0.50,1.36],[0.64,0.92],[0.78,0.48],[0.90,0.24],[1,0.10]],H=[[0,0.10],[0.03,0.30],[0.10,0.66],[0.22,1.12],[0.36,1.42],[0.50,1.36],[0.64,1.00],[0.78,0.62],[0.90,0.36],[1,0.08]],Y=[[0,-0.10],[0.1,-0.02],[0.3,-0.10],[0.6,0.10],[0.85,0.28],[1,0.30]];
  const top=[0.026,0.031,0.038],mid=[0.055,0.064,0.074],pale=[0.62,0.63,0.62];
  const a=m.count;body(m,64,36,t=>[lerp(-L/2,L/2,t),along(W,t),along(H,t),along(Y,t)],(t,s,c)=>{const an=Math.atan2(s,c),pl=t<0.56&&s<-0.05?0.5+0.5*Math.sin(an*46):1,be=ss(-0.10,-0.42,s+0.10*Math.sin(t*23+an*3))*ss(0.68,0.50,t);let q=mixc(top,mid,0.5+0.5*spot(c*2,s*2,t*9,2.1));q=mixc(q,tint(pale,0.35+0.65*pl),be*0.92);if(t<0.34){const b=spot(c*2.1+0.4,s*2.7,t*13,2.9)*0.6+spot(c*5.3,s*4.1+1,t*29+0.5,1.7)*0.6;q=mixc(q,[0.34,0.34,0.31],ss(0.42,0.72,b)*0.75)}return q},4);
  // pleats under the throat and knobs on the snout
  for(let i=a;i<m.count;i++){const x=m.p[i*3],y=m.p[i*3+1],z=m.p[i*3+2],t=(z+L/2)/L,an=Math.atan2(y-along(Y,t),x);if(t<0.56&&t>0.03&&Math.sin(an)<-0.05){const k=1+0.018*Math.sin(an*46);m.p[i*3]*=k;m.p[i*3+1]=along(Y,t)+(y-along(Y,t))*k}else if(t<0.16&&t>0.02){const k=1+0.05*Math.max(0,spot(x*3,y*3,z*2.2,1.9)*2);m.p[i*3]*=k;m.p[i*3+1]*=k}}
  // the raised blowhole ridge
  body(m,8,8,t=>[lerp(-4.7,-3.3,t),0.16*Math.sin(t*Math.PI)+0.01,0.13*Math.sin(t*Math.PI)+0.01,0.74+0.34*t],()=>top,4);
  for(const s of [-1,1]){
    const R=[];for(let i=0;i<=14;i++){const t=i/14,x=1.05+3.35*t,sw=-2.55+0.35*t+1.55*t*t,w=0.98*Math.pow(1-t*t*0.93,0.7)*(0.75+0.25*Math.min(1,t*5)),kn=0.05*Math.sin(t*31)*(1-t*0.5);R.push([s*x,sw+kn,sw+w,-0.70-0.75*t])}
    sheet(m,R,(t,v)=>mixc(pale,top,clamp(0.42+0.9*spot(t*1.9+0.3,v*1.3,s,2.1)+0.5*(v-0.35),0,1)),t=>[s*t,t*t],4);
    const F=[];for(let i=0;i<=12;i++){const t=i/12;F.push([s*2.25*t,5.75+1.05*Math.pow(t,1.35),lerp(6.75,6.95,t)+0.34*Math.sin(t*Math.PI)-0.10*Math.cos(t*20)*t*0.3,0.30])}
    sheet(m,F,(t,v)=>mixc(top,mid,0.3+0.5*v*t),()=>[0,0],4);
  }
  fin(m,[[2.05,1.02],[1.15,1.24],[1.62,1.50],[1.98,1.62],[2.20,1.52],[2.32,1.05]],0,()=>top,4);
  return m.build();
}
// aux as the whale
export function dolphin(){   // 2.5 m
  const m=new Mesher(),L=2.5,W=[[0,0.018],[0.06,0.035],[0.10,0.052],[0.16,0.125],[0.28,0.205],[0.42,0.225],[0.60,0.165],[0.80,0.070],[0.95,0.030],[1,0.012]],H=[[0,0.014],[0.06,0.026],[0.10,0.048],[0.16,0.135],[0.28,0.215],[0.42,0.245],[0.60,0.195],[0.80,0.095],[0.95,0.045],[1,0.012]],Y=[[0,-0.045],[0.10,-0.040],[0.18,0.0],[1,0.02]],T=[0.10,0.115,0.135],S=[0.22,0.245,0.27],B=[0.62,0.62,0.62];
  body(m,44,20,t=>[lerp(-L/2,L/2,t),along(W,t),along(H,t),along(Y,t)],(t,s,c)=>{let q=mixc(S,T,ss(0.15,0.55,s+0.12*Math.sin(t*7)));q=mixc(q,B,ss(-0.15,-0.55,s)*ss(0.92,0.7,t));if(t>0.165&&t<0.185&&Math.abs(s-0.12)<0.2&&Math.abs(c)>0.7)q=BLACK;return q},4);
  for(const s of [-1,1]){const R=[],F=[];for(let i=0;i<=7;i++){const t=i/7;R.push([s*(0.15+0.36*t),-0.52+0.26*t*t+0.06*t,-0.52+0.26*t*t+0.06*t+0.17*Math.pow(1-t*0.95,0.7),-0.10-0.12*t]);F.push([s*0.30*t,1.10+0.17*Math.pow(t,1.3),1.25+0.06*Math.sin(t*Math.PI)+0.07*t,0.02])}sheet(m,R,()=>T,t=>[s*t,t*t],4);sheet(m,F,()=>T,()=>[0,0],4)}
  fin(m,[[0.22,0.20],[-0.14,0.22],[-0.02,0.36],[0.10,0.45],[0.20,0.475],[0.17,0.38],[0.18,0.28]],0,()=>T,4);
  return m.build();
}
// aux.x: out along a wing, 0..1 (the sign is the side)
export function ray(){   // reef manta, 3.2 m across
  const m=new Mesher(),T=[0.028,0.032,0.040],B=[0.66,0.67,0.66];
  for(const top of [1,-1])for(const s of [-1,1]){const R=[];for(let i=0;i<=14;i++){const t=i/14,a=-0.70+0.10*t+0.72*t*t,b=lerp(0.56,0.14,Math.pow(t,0.55))+0.10*t*t;R.push([s*1.6*t,a,Math.max(a+0.02,b),0])}
    const f=m.count;sheet(m,R,(t,v)=>top>0?mixc(T,[0.42,0.43,0.44],ss(0.30,0.12,Math.abs(t-0.24-0.35*v))*ss(0.45,0.18,v)*0.8):mixc(B,T,clamp(ss(0.80,0.98,t)+ss(0.90,1,v)*0.7+0.6*ss(0.35,0.75,spot(t*3,v*3,1,3.7)),0,1)),t=>[s*t,t*t],4,V(0,top,0));
    for(let i=f;i<m.count;i++){const t=Math.abs(m.a[i*4]),v=clamp((m.p[i*3+2]+0.7)/1.3,0,1);m.p[i*3+1]=top*(0.13*Math.pow(1-t,1.6)*Math.sin(clamp(v,0.02,0.98)*Math.PI)+0.003)}}
  for(const s of [-1,1]){const f=m.count;limb(m,[V(s*0.24,0,-0.62),V(s*0.27,-0.02,-0.78),V(s*0.22,-0.05,-0.93)],t=>0.055*(1-t*0.6),6,{col:()=>T});mark(m,f,()=>[0,0,0,4])}
  {const f=m.count;limb(m,[V(0,0.01,0.5),V(0,0,1.0),V(0,0,1.7)],t=>0.030*(1-t)+0.004,6,{col:()=>T});mark(m,f,()=>[0,0,0,4])}
  return m.build();
}
// aux.x: a leg's number 1..4 with the side as its sign, aux.y: how far down the leg
export function crab(){   // ghost crab, shell 6 cm across
  const m=new Mesher(),C=[0.68,0.58,0.42],D=[0.50,0.40,0.27],Wt=[0.80,0.74,0.62];
  {const N=10,M=16,b=m.count;for(let j=0;j<=N;j++)for(let i=0;i<=M;i++){const e=j/N*Math.PI,a=i/M*TAU,sq=k=>Math.sign(k)*Math.pow(Math.abs(k),0.72),x=Math.sin(e)*sq(Math.cos(a)),z=Math.sin(e)*sq(Math.sin(a)),y=Math.cos(e);m.v(V(x*0.032,0.026+y*0.0125,z*0.024*(1+0.12*x*x)),V(x,y*1.8,z).normalize(),0,0,y<-0.2?Wt:mixc(C,D,clamp(0.45+0.8*spot(x*2,y,z*2,3.3)+0.2*y,0,1)),0,0,0,3)}for(let j=0;j<N;j++)for(let i=0;i<M;i++){const k=b+j*(M+1)+i;m.quad(k,k+1,k+M+2,k+M+1)}}
  for(const s of [-1,1]){
    for(let i=0;i<4;i++){const z=-0.012+i*0.0095,sp=-0.030+i*0.022,f=m.count;limb(m,[V(s*0.026,0.024,z),V(s*0.044,0.036,z+sp*0.35),V(s*0.064,0.020,z+sp*0.8),V(s*0.074,0.0,z+sp)],t=>0.0036*(1-t*0.72),5,{col:t=>mixc(C,Wt,t)});mark(m,f,x=>[s*(i+1),clamp((Math.abs(x)-0.026)/0.048,0,1),0,3])}
    const big=s>0?1.35:0.85,f=m.count;limb(m,[V(s*0.026,0.024,-0.016),V(s*0.038,0.026,-0.030),V(s*0.030,0.022,-0.044)],t=>0.0042*big*(0.8+0.5*t),6,{col:()=>C});limb(m,[V(s*0.030,0.022,-0.043),V(s*0.022,0.022,-0.053),V(s*0.010,0.021,-0.056)],t=>0.0062*big*(1-t*0.85),6,{col:t=>mixc(Wt,C,t*0.4)});limb(m,[V(s*0.030,0.027,-0.044),V(s*0.021,0.030,-0.052),V(s*0.011,0.024,-0.055)],t=>0.0030*big*(1-t*0.8),5,{col:()=>Wt});mark(m,f,()=>[0,0,0,3]);
    limb(m,[V(s*0.011,0.034,-0.019),V(s*0.0125,0.046,-0.021)],()=>0.0018,5,{col:()=>C,kind:3});limb(m,[V(s*0.0125,0.044,-0.021),V(s*0.0127,0.050,-0.0212),V(s*0.0128,0.054,-0.0214)],t=>0.0034*Math.sin((t*0.8+0.15)*Math.PI),6,{col:()=>BLACK,kind:3});
  }
  return m.build();
}
// aux.x: how far down a leg (the sign is the side), aux.y: how far up the neck, 0 body to 1 head
export function fowl(kind=0){   // red jungle fowl: 0 rooster, 1 hen
  const m=new Mesher(),hen=kind%2===1,B=hen?[0.20,0.115,0.050]:[0.055,0.040,0.050],W=hen?[0.26,0.16,0.075]:[0.36,0.060,0.018],N=hen?[0.42,0.25,0.085]:[0.72,0.28,0.030],K=hen?[0.10,0.060,0.035]:[0.012,0.055,0.042],R=[0.62,0.025,0.020],LG=[0.32,0.30,0.22];
  body(m,20,14,t=>{const p=Math.pow(Math.sin(Math.min(1,t*0.90+0.07)*Math.PI),0.72);return [lerp(-0.155,0.165,t),0.075*p+0.003,0.088*p+0.003,0.265+0.055*(t-0.35)]},(t,s,c)=>{const q=mixc(B,W,ss(0.0,0.45,s)*ss(0.95,0.55,t));return tint(q,0.85+0.3*Math.abs(Math.sin(t*34+c*5)))});
  for(const s of [-1,1]){   // folded wing
    const f=m.count;body(m,10,8,t=>[lerp(-0.085,0.135,t),0.018*Math.sin(Math.min(1,t*0.9+0.08)*Math.PI)+0.002,0.058*Math.sin(Math.min(1,t*0.85+0.12)*Math.PI)+0.002,0.285-0.02*t],(t,q)=>q<-0.2?mixc(K,B,0.3):tint(W,0.8+0.4*Math.abs(Math.sin(t*26+q*3))));for(let i=f;i<m.count;i++)m.p[i*3]+=s*0.066}
  {const f=m.count;limb(m,[V(0,0.285,-0.105),V(0,0.345,-0.150),V(0,0.415,-0.160),V(0,0.462,-0.172)],t=>lerp(hen?0.050:0.058,hen?0.020:0.026,Math.pow(t,hen?0.55:0.7)),12,{col:(t,a)=>tint(N,0.72+0.4*Math.abs(Math.sin(a*7+t*4)))});
    body(m,8,10,t=>[lerp(-0.222,-0.140,t),0.026*Math.pow(Math.sin(Math.min(1,t*0.8+0.18)*Math.PI),0.6),0.029*Math.pow(Math.sin(Math.min(1,t*0.8+0.18)*Math.PI),0.6),0.474],(t,s,c)=>Math.abs(c)>0.75&&t>0.28&&t<0.42&&s>0?BLACK:t<0.55?mixc(R,N,hen?0.5:0.12):N);
    limb(m,[V(0,0.472,-0.215),V(0,0.468,-0.236),V(0,0.458,-0.250)],t=>0.0095*(1-t*0.85),6,{col:()=>[0.42,0.32,0.16]});
    const C=hen?0.35:1;fin(m,[[-0.176,0.492],[-0.224,0.500],[-0.222,0.494+0.026*C],[-0.208,0.496+0.018*C],[-0.200,0.498+0.042*C],[-0.188,0.496+0.024*C],[-0.176,0.498+0.044*C],[-0.166,0.496+0.020*C],[-0.146,0.496+0.030*C],[-0.140,0.488]],0,()=>R,3);
    if(!hen)for(const s of [-1,1])fin(m,[[-0.200,0.462],[-0.214,0.452],[-0.206,0.424],[-0.192,0.430],[-0.186,0.456]],s*0.012,()=>R,3);
    mark(m,f,(x,y,z)=>[0,ss(0.29,0.44,y),0,3])}
  // tail: a rooster's sickles arch over, a hen's stands in a short fan
  const r=mulberry32(5);for(let i=0;i<(hen?9:15);i++){const s=(i%2?1:-1)*(0.4+r())*0.030,L=hen?0.10+0.03*r():0.20+0.15*r(),b=m.count,n=8,up=hen?0.9:1.15+0.35*r(),w=hen?0.016:0.013;for(let j=0;j<=n;j++){const t=j/n,z=0.145+L*(t*0.55+(hen?0:0.55*t*t)),y=0.305+L*(up*t-(hen?0.1:1.25)*t*t),x=s*(1+t*2.2);for(const q of [-1,1])m.v(V(x+q*w*0.35,y+q*0.3*w,z+q*w*(1-t*0.7)),V(Math.sign(s),0.35,0).normalize(),0,0,tint(i%4===0&&!hen?W:K,0.8+0.7*t),0,0,0,3)}for(let j=0;j<n;j++){const k=b+j*2;m.quad(k,k+1,k+3,k+2)}}
  for(const s of [-1,1]){const f=m.count;limb(m,[V(s*0.038,0.235,0.0),V(s*0.042,0.150,0.012),V(s*0.044,0.115,0.022)],t=>0.030*(1-t*0.75),7,{col:()=>B});limb(m,[V(s*0.044,0.120,0.021),V(s*0.044,0.010,0.0)],()=>0.0062,6,{col:()=>LG});for(const [dx,dz] of [[0,-0.060],[0.024,-0.048],[-0.024,-0.048],[0,0.028]])limb(m,[V(s*0.044,0.010,0),V(s*0.044+dx*0.6,0.010,dz*0.6),V(s*0.044+dx,0.002,dz)],t=>0.0050*(1-t*0.6),5,{col:()=>LG});mark(m,f,(x,y)=>[s*ss(0.235,0.0,y),0,0,3])}
  return m.build();
}
// aux.x: out along a wing 0..1 (the sign is the side), aux.y: the outer joint
export function macaw(){   // scarlet macaw, 0.85 m with its tail
  const m=new Mesher(),R=[0.66,0.030,0.016],Y=[0.82,0.52,0.03],B=[0.020,0.10,0.48];
  body(m,20,12,t=>{const p=Math.pow(Math.sin(Math.min(1,t*0.94+0.05)*Math.PI),0.7);return [lerp(-0.21,0.19,t),(t<0.26?0.044:0.058)*p+0.002,(t<0.26?0.048:0.056)*p+0.002,0]},(t,s,c)=>t<0.20&&t>0.06&&Math.abs(c)>0.5&&s<0.5?(t>0.11&&t<0.145&&s>0.0?BLACK:[0.80,0.76,0.70]):t>0.8?mixc(R,B,ss(0.8,0.95,t)):tint(R,0.85+0.3*Math.abs(Math.sin(t*40+c*4))));
  {const f=m.count;limb(m,[V(0,0.012,-0.198),V(0,0.004,-0.236),V(0,-0.028,-0.244)],t=>0.026*(1-t*0.9)+0.001,8,{col:t=>mixc([0.75,0.70,0.60],BLACK,ss(0.3,0.8,t))});mark(m,f,()=>[0,0,0,3])}
  for(const s of [-1,1]){const W=[];for(let i=0;i<=11;i++){const t=i/11,x=0.045+t*0.47,sw=t<0.4?-0.03*t/0.4:-0.03+0.16*Math.pow((t-0.4)/0.6,1.5);W.push([s*x,-0.105+sw,-0.105+sw+lerp(0.185,0.045,Math.pow(t,1.6)),0.015])}sheet(m,W,(t,v)=>{const k=v+0.28*t;return tint(k<0.42?R:k<0.68?Y:B,0.85+0.3*Math.abs(Math.sin(t*30)))},t=>[s*t,s*clamp((t-0.4)/0.6,0,1)],3)}
  for(let i=0;i<5;i++){const x=(i-2)*0.012,L=0.46-Math.abs(i-2)*0.09;sheet(m,[[x-0.015,0.15,0.15+L*0.93,-0.004*Math.abs(i-2)],[x,0.15,0.15+L,0.003],[x+0.015,0.15,0.15+L*0.93,-0.004*Math.abs(i-2)]],(t,v)=>v<0.5?R:mixc(R,B,ss(0.5,0.9,v)*(Math.abs(i-2)/2)),()=>[0,0],3)}
  return m.build();
}
// aux as the macaw
export function bat(){   // 0.5 m across
  const m=new Mesher(),F=[0.060,0.034,0.020],M=[0.030,0.020,0.018];
  body(m,12,10,t=>[lerp(-0.075,0.065,t),0.026*Math.pow(Math.sin(Math.min(1,t*0.9+0.08)*Math.PI),0.7),0.026*Math.pow(Math.sin(Math.min(1,t*0.9+0.08)*Math.PI),0.7),0],(t)=>t<0.3?[0.16,0.075,0.030]:F);
  for(const s of [-1,1]){limb(m,[V(s*0.012,0.014,-0.052),V(s*0.017,0.038,-0.056)],t=>0.009*(1-t*0.8),5,{col:()=>M,kind:2});
    const W=[];for(let i=0;i<=16;i++){const t=i/16,sc=Math.abs(Math.sin(t*Math.PI*3.0));W.push([s*(0.016+0.25*t),-0.035-0.045*Math.sin(Math.min(1,t*2.2)*Math.PI*0.5)+0.10*Math.pow(t,2.2),0.055-0.02*t+0.030*sc*(1-t*0.4),0.004])}for(const w of W)w[2]=Math.max(w[1]+0.003,w[2]*(1-0.35*Math.abs(w[0])/0.27));sheet(m,W,(t,v)=>v<0.09?F:tint(M,0.8+0.6*Math.abs(Math.sin(t*Math.PI*3))),t=>[s*t,s*clamp((t-0.35)/0.65,0,1)],2)}
  return m.build();
}
export const ISLAND_FAUNA={whale,dolphin,ray,crab,fowl,macaw,bat};
// How each animal moves a vertex, shared by the island's shaders and, line for line, by the catalog pose below. t is the clock in radians of
// its own rhythm, k how hard it is trying (0 at rest).
export const BEAT={
  whale:(p,a,t,k)=>{const q=clamp((p[2]+2)/8.5,0,1);p[1]+=Math.sin(t-p[2]*0.28)*q*q*0.95*k+Math.sin(t*0.5)*Math.abs(a[1])*0.35},
  dolphin:(p,a,t,k)=>{const q=clamp((p[2]+0.4)/1.65,0,1);p[1]+=Math.sin(t-p[2]*1.5)*q*q*0.20*k},
  ray:(p,a,t,k)=>{const q=Math.abs(a[0]);p[1]+=(Math.sin(t-q*1.3)*q*q*0.62+q*q*0.10)*k},
  crab:(p,a,t,k)=>{if(a[0]){const f=t+Math.abs(a[0])*1.9+(a[0]>0?1.6:0);p[1]+=Math.max(0,Math.sin(f))*0.012*a[1]*k;p[0]+=Math.cos(f)*0.012*a[1]*k}},
  fowl:(p,a,t,k)=>{if(a[0]){const f=t+(a[0]>0?Math.PI:0),q=Math.abs(a[0]);p[2]-=Math.cos(f)*0.075*q*k;p[1]+=Math.max(0,Math.sin(f))*0.045*q*k}p[2]-=Math.sin(t*2)*0.020*a[1]*k},
  macaw:(p,a,t,k)=>{const w=Math.abs(a[0]);p[1]+=(Math.sin(t)*w*0.30+Math.sin(t-1.0)*Math.abs(a[1])*0.18)*k+w*w*0.05},
  bat:(p,a,t,k)=>{const w=Math.abs(a[0]);p[1]+=(Math.sin(t)*w*0.16+Math.sin(t-1.1)*Math.abs(a[1])*0.10)*k},
};
const RATE={whale:1.5,dolphin:5,ray:1.7,crab:16,fowl:8,macaw:15,bat:22};
export function islandBeast(kind,{seed=0}={}){
  const geo=ISLAND_FAUNA[kind](seed),g=new THREE.Group(),mesh=new THREE.Mesh(geo,new THREE.MeshStandardMaterial({vertexColors:true,roughness:kind==='whale'||kind==='dolphin'||kind==='ray'?0.35:0.8,side:THREE.DoubleSide})),p=geo.attributes.position,aux=geo.attributes.aux,rest=p.array.slice(),v=[0,0,0],a=[0,0];mesh.castShadow=true;g.add(mesh);
  g.userData.pose=(t,o={})=>{const k=(o.speed??1)>0?1:0.15;for(let i=0;i<p.count;i++){for(let q=0;q<3;q++)v[q]=rest[i*3+q];a[0]=aux.getX(i);a[1]=aux.getY(i);BEAT[kind](v,a,t*RATE[kind],k);p.setXYZ(i,v[0],v[1],v[2])}p.needsUpdate=true};
  return adaptPose(g,['speed']);
}
