// The Majan panther of the mountains north of Kosh: a black cat as high at the ear as a grown man's eye, heavy in the shoulder, long teeth standing out
// below its jaw. It goes on the bones of aritor-beasts.js like the animals of aritor-fauna.js, but moves as big cats do. A kind of aritor-life.js:
// lifeParts('panther',{lod}).
//   poses: 'walk' | 'trot' | 'canter' (t is then the stride, 0..1) | 'idle' | 'eat' | 'stalk' (low, ready) | 'leap' (t 0..1: off the ground to down
//   again) | 'hurt' (reared back from a wound) | 'dead' (on its side) | 'roar'
import {TAU,clamp,lerp,smoothstep as ss} from '../lib/math.js';
import {sway,blink} from '../lib/anim.js';
import {smin,smax,noise} from '../sculpt.js';
import {loft,ball,sheet,hit,mix,tone,rgb} from './aritor-life.js';
import {FRAMES,GAITS,LEGS,boneOf,hoofAt,bind,skinner,skin,lid,El,Co,stand,trunkAt} from './aritor-beasts.js';
import {limb,bodyAt,furred} from './aritor-fauna.js';

const GLASS=7,PAINT=15,FUR=19,HIDE=-0.5;
export function* panther(p,r,lod){
  const hi=!lod,F=FRAMES.panther,EYE=[0.070,1.468,-1.215],R=0.0245;
  const fore=limb(F,'fore',{mass:[[0.165,1.02,-0.56],[0.125,0.290,0.215]],r:[0.122,0.088,0.082,0.068],foot:[0.100,0.060,0.122],k:0.08,paw:true}),
    hind=limb(F,'hind',{mass:[[0.150,1.02,0.52],[0.140,0.290,0.270],[0.190,0.84,0.38],[0.110,0.195,0.195]],r:[0.128,0.076,0.060,0.060],foot:[0.090,0.056,0.116],k:0.08,paw:true}),legs=(x,y,z,e)=>e==='fore'?fore(x,y,z):hind(x,y,z);
  const trunk=(x,y,z)=>{let d=El(x,y,z,[0,1.00,-0.28],[0.260,0.325,0.50]);d=smin(d,El(x,y,z,[0,1.03,0.34],[0.225,0.250,0.46]),0.22);d=smin(d,El(x,y,z,[0,0.99,-0.60],[0.215,0.275,0.230]),0.14);d=smin(d,El(x,y,z,[0,1.235,-0.46],[0.120,0.095,0.230]),0.12);
    return smin(d,Co(x*1.06,y,z,[0,1.13,-0.64],[0,1.365,-0.985],0.225,0.170),0.13)};
  // the head: a broad skull, heavy cheeks, a deep square muzzle
  const face=(x,y,z)=>{const a=Math.abs(x);let d=El(x,y,z,[0,1.450,-1.080],[0.166,0.146,0.172]);d=smin(d,El(a,y,z,[0.098,1.395,-1.125],[0.080,0.088,0.096]),0.05);d=smin(d,Co(x,y,z,[0,1.440,-1.190],[0,1.412,-1.310],0.078,0.060),0.05);
    d=smin(d,El(a,y,z,[0.044,1.370,-1.312],[0.050,0.045,0.055]),0.03);d=smin(d,El(a,y,z,[0.066,1.505,-1.165],[0.042,0.022,0.060]),0.035);d=smin(d,El(x,y,z,[0,1.312,-1.262],[0.056,0.036,0.085]),0.03);
    return smax(d,-Co(a,y,z,[0,1.338,-1.390],[0.080,1.352,-1.225],0.0055,0.0045),0.008)};
  EYE[0]=(hit(face,[0.40,EYE[1],EYE[2]],[-0.86,0,0.51],0.6)||[0.070])[0]-0.0265;
  const g=bodyAt(p,F,[0.112,1.575,-1.045],EYE),shape=(x,y,z)=>{let d=trunk(x,y,z);for(const e of ['fore','hind'])d=smin(d,legs(x,y,z,e),0.075);return smin(d,face(x,y,z),0.06)};
  const BLACK=[0.0105,0.0098,0.0112],SHEEN=[0.030,0.028,0.034],PALE=[0.060,0.054,0.052],IVORY=rgb(0xd9cba4),NOSE=rgb(0x241a1c);
  // rosettes that only show where the light lies along them
  const spots=(x,y,z)=>{const u=Math.sin(z*17+Math.sin(y*9)*1.1),v=Math.sin(y*19+Math.sin(z*7)*1.3+Math.abs(x)*9),w=u*v;return ss(0.30,0.55,w)*ss(0.95,0.72,w)};
  const look=q=>{const [x,y,z]=q,a=Math.abs(x),n=noise(x*7,y*7,z*7),head=z<-0.98;if(head&&z<-1.352&&y>1.395&&a<0.032)return [NOSE,0,PAINT];
    const lip=head?ss(1.352,1.320,y)*ss(-1.18,-1.26,z):0,under=head?0:ss(0.90,0.74,y)*ss(0.16,0.05,a)*0.6;return [tone(mix(mix(BLACK,SHEEN,(head?0.25:1)*spots(x,y,z)*0.85+0.18*n),PALE,Math.max(lip*0.8,under)),0.86+0.3*n),HIDE,FUR]};
  yield*skin(g,'panther'+lod,(x,y,z)=>smax(shape(x,y,z),0.004-y,0.008),[-0.36,-0.02,-1.44,0.36,1.62,0.90],hi?0.0180:0.052,hi?9200:560,look,q=>q[1]<0.7?-q[1]:q[2]*0.85-q[1]*0.35,0.13);
  bind(g,skinner(F,legs,(x,y,z)=>Math.min(trunk(x,y,z),face(x,y,z)),{soft:0.045,inner:0.045,blend:0.055,mouth:q=>q[2]<-1.17&&q[1]<1.345&&Math.abs(q[0])<0.085}));yield;
  for(const s of [-1,1]){const n=s<0?'L':'R',E=p.frame.ear;
    ball(g,[s*EYE[0],EYE[1],EYE[2]],[R,R,R],rgb(0xd8b23a),{seg:hi?14:5,rings:hi?9:4,mat:GLASS});if(hi)ball(g,[s*(EYE[0]+R*0.44),EYE[1],EYE[2]-R*0.40],[R*0.40,R*0.62,R*0.62],rgb(0x040303),{seg:9,rings:7,mat:GLASS});bind(g,'head');if(hi){const from=g.count;lid(g,s,EYE,R,tone(BLACK,1.4),BLACK);furred(g,from,HIDE);bind(g,'lid'+n)}
    // round ears
    const rows=[],m=hi?7:3,from=g.count;for(let i=0;i<=m;i++){const t=Math.sin(i/m*Math.PI/2),w=0.056*Math.sqrt(Math.max(0,1-Math.pow(t,2.4)))+0.004,row=[];for(let j=0;j<=5;j++){const a=(j/5-0.5)*2.5;row.push([s*(E[0]+0.018*t)+Math.sin(a)*w,E[1]-0.022+0.098*t,E[2]+0.012*t+(1-Math.cos(a))*-w*0.7+0.012])}rows.push(row)}
    sheet(g,rows,(u,v,k)=>k>0?tone(PALE,0.8):tone(BLACK,1.5),{thick:0.005});furred(g,from,HIDE);bind(g,'ear'+n);
    // the long teeth, out from under the lip and down past the jaw; a short one below
    const st=[],N=hi?9:3;for(let i=0;i<=N;i++){const t=i/N;st.push([s*(0.043+0.004*Math.sin(t*3)),1.366-0.205*t,-1.342-0.016*Math.sin(t*2.6)+0.040*t*t,lerp(0.0165,0.0016,Math.pow(t,1.25)),lerp(0.0225,0.0022,Math.pow(t,1.15)),tone(IVORY,lerp(0.78,1.06,ss(0,0.35,t)))])}loft(g,st,{seg:hi?8:4,round:0.9});bind(g,'head');
    if(hi){loft(g,[[s*0.030,1.312,-1.325,0.0085],[s*0.032,1.345,-1.330,0.0060],[s*0.032,1.368,-1.326,0.0010]],{seg:6,color:IVORY});bind(g,'jaw');for(let i=0;i<5;i++)loft(g,[[s*0.056,1.386-i*0.008,-1.340,0.0013],[s*0.120,1.392-i*0.018,-1.350,0.0010],[s*0.175,1.376-i*0.028,-1.322,0.0005]],{seg:3,color:rgb(0xb9b2a6),cap0:false,cap1:false});bind(g,'head')}
    // claws
    if(hi)for(const [end,k] of [['fore',1],['hind',0.9]]){const T=F[end][4];for(let i=0;i<4;i++){const a=(i-1.5)*0.40,x=s*T[0]+Math.sin(a)*0.080*k,z=T[2]+0.012-Math.cos(a)*0.075*k;loft(g,[[x,0.046,z,0.0095],[x+Math.sin(a)*0.018,0.034,z-0.026,0.0070],[x+Math.sin(a)*0.024,0.010,z-0.038,0.0012]],{seg:5,color:rgb(0x8a7a5c)})}bind(g,boneOf(n,end,3))}}
  {const T=F.tail,N=hi?22:6,st=[];for(let i=0;i<=N;i++){const t=i/N,k=t<0.5?0:1,u=t<0.5?t*2:t*2-1;st.push([0,lerp(T[k][1],T[k+1][1],u)-0.02*Math.sin(t*Math.PI),lerp(T[k][2],T[k+1][2],u)-0.05*(1-t),0.056*(1-0.36*t)*(i===N?0.45:1)])}
    const from=g.count;loft(g,st,{seg:hi?9:4,color:tone(BLACK,1.3),round:0.8});furred(g,from,HIDE);bind(g,q=>q[2]<T[1][2]-0.42?['body','tail1',ss(0.98,0.78,q[2])]:['tail1','tail2',ss(T[1][2]+0.44,T[1][2]-0.40,q[2])])}
  return p.done('panther');
}

/* ---------- motion ---------- */
const _h=[0,0,0],_b={y:0,z:0,a:0};
export function posePanther(P,t,speed,state){
  if(!state||state==='walk'&&speed<=0&&!t)state=speed>0?'walk':'idle';const F=FRAMES.panther,q=GAITS.panther[state],B=_b;let shut=blink(t,q?1:0.23,0.31,q?0.06:0.04,0)?0:1;P.wool={};
  if(q){
    const a=t*TAU,run=state==='canter',two=run?1:2;trunkAt('panther',state,t,B);B.y-=run?0.06:state==='trot'?0.04:0.03;P.body={p:[0,B.y,B.z],r:[B.a,q.roll*0.5*Math.sin(a),q.roll*Math.sin(a+0.5)]};
    for(const [s,end] of LEGS)stand(P,F,s,end,hoofAt(q,t-q.at[end+s],_h),B);
    // the shoulders roll, the head goes low and level
    const nod=q.nod*Math.sin(two*a+(run?2.2:0.6));P.neck={r:[nod*0.6-B.a*0.85-(run?0.34:state==='trot'?0.30:0.24),0.03*Math.sin(a),0]};P.head={r:[-nod*0.5-P.neck.r[0]*0.72,0,0.015*Math.sin(a)]};P.jaw={r:[run?-0.20:-0.05,0,0]};
    P.tail1={r:[-0.05+0.05*Math.sin(two*a+1)-(run?0.38:0),0.14*Math.sin(a+0.6),0]};P.tail2={r:[-0.38+0.06*Math.sin(two*a),0.22*Math.sin(a-0.4),0]};P.earL={r:[0,0.1,run?0.3:0]};P.earR={r:[0,-0.1,run?-0.3:0]};
  }else{
    const eat=state==='eat',stalk=state==='stalk',leap=state==='leap',hurt=state==='hurt',dead=state==='dead',roar=state==='roar',br=Math.sin(t*(stalk?2.6:1.5));let neck=0,nz=0,head=0,jaw=-0.03,tw=0.22*Math.sin(t*0.9),low=0,ears=0;
    B.a=0;B.y=0.004*br;B.z=0;const L={foreL:[0,0,0],foreR:[0,0,0],hindL:[0,0,0],hindR:[0,0,0]};let roll=0;
    if(eat){low=0.26;B.a=-0.20;neck=-0.80+0.05*Math.sin(t*2.1);head=0.10+0.10*Math.sin(t*2.1+0.6);jaw=-0.16-0.14*Math.max(0,Math.sin(t*5.2));nz=0.14*Math.sin(t*1.05);L.foreL[0]=-0.20;L.foreR[0]=-0.10;ears=0.15}
    else if(stalk){low=0.30;B.a=-0.10+0.015*br;neck=-0.38;head=0.42;jaw=-0.12-0.10*ss(0.1,0.8,Math.sin(t*0.8));nz=sway(t,0.10,0.7);tw=0.55*Math.sin(t*2.7);ears=0.55;L.hindL[0]=-0.10;L.hindR[0]=0.14;L.foreL[0]=-0.10}
    else if(leap){const u=clamp(t,0,1),up=Math.sin(u*Math.PI);B.a=lerp(0.62,-0.48,u);B.y=0.10*up;neck=-0.30;head=0.25;jaw=-0.62;ears=0.7;for(const s of ['L','R']){L['fore'+s]=[-0.42*up-0.10,0.55*up+(1-u)*0.28,0.3];L['hind'+s]=[0.52*up*(1-u*0.6),0.34*up+u*0.10,0.9*up]}tw=0;P.tail2={r:[0.2,0,0]}}
    else if(hurt){const u=ss(0,0.4,t)*(1-ss(0.7,1.5,t)*0.75);B.a=0.55*u;B.y=0.06*u-0.10;roll=0.16*Math.sin(t*9)*(1-ss(0,1.6,t)*0.6);neck=0.25*u;head=0.45*u;jaw=-0.70*u-0.1;ears=0.8;L.foreL=[-0.30*u,0.62*u,0.4];L.foreR=[-0.12*u,0.44*u,0.4];tw=0.8*Math.sin(t*8)}
    else if(roar){const u=ss(0,0.15,(t*0.4)%1)*(1-ss(0.6,0.8,(t*0.4)%1));neck=0.10*u;head=0.40*u;jaw=-0.75*u-0.03;ears=0.6*u;low=0.05;shut=shut*(1-u)+0.4*u}
    if(dead){P.body={p:[0,-0.80,0],r:[0,0,1.50]};for(const [s,end] of LEGS){const k=s==='L'?1:0.7;P[boneOf(s,end,0)]={r:[end==='fore'?-0.25*k:0.25*k,0,1.50],p:[0.02,-0.80+(s==='L'?0.0:0.0),0]};
        // (each leg hangs from the world, not from the trunk: it is turned over with it)
        const J=F[end][0],x=(s==='L'?-1:1)*J[0],y=J[1]-F.body[1];const c=Math.cos(1.50),q=Math.sin(1.50);P[boneOf(s,end,0)].p=[x*c-y*q-x,F.body[1]-0.80+x*q+y*c-J[1],0];for(let i=1;i<4;i++)P[boneOf(s,end,i)]={r:[[0,0.25,-0.35,0.3][i]*k*(end==='fore'?1:-0.8),0,0]}}
      P.neck={r:[-0.12,0.10,0]};P.head={r:[0.1,0.18,0]};P.jaw={r:[-0.32,0,0]};P.tail1={r:[0.1,0.5,0]};P.tail2={r:[0,0.6,0]};P.earL=P.earR={r:[0,0,0]};P.lidL={r:[0,0,-0.4]};P.lidR={r:[0,0,0.4]};return}
    B.y-=low;P.body={p:[0,B.y,B.z],r:[B.a,0,roll+0.01*Math.sin(t*0.5)]};for(const [s,end] of LEGS){const e=L[end+s];_h[0]=e[0];_h[1]=e[1];_h[2]=e[2];stand(P,F,s,end,_h,B)}
    const lookY=state==='idle'?sway(t,0.45,0.35):0;P.neck={r:[neck-B.a*0.7+(state==='idle'?-0.10:0)+0.01*br,lookY*0.5+nz,0]};P.head={r:[head+(state==='idle'?0.08:0),lookY*0.6,eat?0.25*Math.sin(t*1.05):0]};P.jaw={r:[jaw,0,0]};
    P.tail1={r:[leap?-0.1:-0.02+0.04*Math.sin(t*0.7),tw*0.4,0]};P.tail2??={r:[-0.45+0.12*Math.sin(t*0.6-1),tw,0]};P.earL={r:[-ears*0.4,0.1,ears]};P.earR={r:[-ears*0.4,-0.1,-ears]};if(hurt)shut=0.3;
  }
  P.lidL={r:[0,0,shut]};P.lidR={r:[0,0,-shut]};
}
