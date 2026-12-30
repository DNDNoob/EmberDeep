// The skizat of the Reshavi desert, ridden and raced there in place of horses: on two legs, scaled, 1.9 m at the back with its head carried at 2.5,
// a tail as long as the rest of it, thick plates down the neck, and the two yacaks, long thin feelers from the back of the skull that a rider holds
// like reins. The bull is a hand taller, marked in blue and red, with two short horns over its eyes. A kind of aritor-life.js like the animals of
// aritor-fauna-wild.js: lifeParts('skizat',{lod,coat,bull}); coat null leaves the color to each instance (PELTS, aritor-beasts.js).
//   poses: 'walk' | 'trot' | 'canter' (t is then the stride, 0..1) | 'idle' | 'graze' | 'lie' | 'call' | 'dead' (down, its neck along the ground) |
//   'headless' (the same, for the bull of Vreh's Valley)
//   SKIZAT_GAITS: meters a stride, as GAITS there; SKIZAT_SEAT: where a rider sits, [up, back]
// A foot is planted and the leg solved from it up: hock from the foot, then hip and knee.
import {TAU,clamp,lerp,smoothstep as ss} from '../lib/math.js';
import {sway,blink} from '../lib/anim.js';
import {smin,smax,noise} from '../sculpt.js';
import {loft,ball,sheet,hit,mix,tone,rgb} from './aritor-life.js';
import {PELTSKIN,peltColor,bind,skin,El,Co} from './aritor-beasts.js';

const SKIN=14,GLASS=7;
export const SKIZAT_GAITS={walk:{stride:2.0,duty:0.62,lift:0.20,bob:0.030,lean:0,tilt:0.42},trot:{stride:3.4,duty:0.42,lift:0.32,bob:0.055,lean:0.05,tilt:0.55},canter:{stride:6.0,duty:0.26,lift:0.42,bob:0.085,lean:0.13,tilt:0.68}};
export const SKIZAT_SEAT=[1.80,-0.12];
// side view, [y,z]; z is negative toward the head. x is how far out from the middle
const HIP=[1.42,0.14],KNEE=[1.02,-0.24],HOCK=[0.52,0.20],BALL=[0.075,-0.03],SPINE=[[1.50,0.46],[1.38,0.96],[1.28,1.50],[1.22,2.05],[1.22,2.62]],TR=[0.245,0.185,0.125,0.072,0.018],X=0.235;
const N1=[1.62,-0.56],N2=[1.98,-0.80],HEAD=[2.32,-0.92],EYE=[0.095,2.42,-1.085];

export function* skizat(p,r,lod,{coat=null,bull=false}={}){
  const hi=!lod,own=coat===null&&!bull,FL=own?PELTSKIN:0.4,claw=rgb(0x1b1712),horn=rgb(0x3a3128);
  // the bull's own colors: slate, blue along the back in bars, red down the throat and round the eyes
  const BASE=[0.115,0.125,0.118],BLUE=[0.026,0.060,0.115],RED=[0.125,0.030,0.020],PALE=[0.420,0.370,0.270];
  const paint=(pt,wh=0,sh=0.5)=>own?[pt,wh,sh]:bull?tone(mix(mix(BASE,BLUE,pt),PALE,wh),sh*2):peltColor(coat,[pt,wh,sh]);
  const g=p('body',[0,1.50,0.05]);p('neck1',[0,...N1],'body');p('neck2',[0,...N2],'neck1');p('head',[0,...HEAD],'neck2');p('jaw',[0,2.31,-1.00],'head');
  SPINE.slice(0,4).forEach((q,i)=>p('tail'+(i+1),[0,...q],i?'tail'+i:'body'));
  for(const s of [-1,1]){const n=s<0?'L':'R';p('lid'+n,[s*EYE[0],EYE[1],EYE[2]],'head');p('yac'+n,[s*0.055,2.47,-0.855],'head');p('yad'+n,[s*0.085,2.36,-0.50],'yac'+n);
    p('thigh'+n,[s*0.17,...HIP],'body');p('shin'+n,[s*X,...KNEE],'thigh'+n);p('cannon'+n,[s*X,...HOCK],'shin'+n);p('foot'+n,[s*X,...BALL],'cannon'+n);p('arm'+n,[s*0.19,1.36,-0.46],'body');p('hand'+n,[s*0.21,1.13,-0.40],'arm'+n)}
  g.rig=[];g.names=p.list.map(q=>q.name);
  const scale=(x,y,z,k=1)=>(Math.abs(Math.sin(z*62+Math.abs(x)*24)*Math.sin(y*62+Math.abs(x)*34))-0.4)*0.0050*k,V=(a)=>[0,...a];
  const torso=(x,y,z)=>{const a=Math.abs(x);let d=El(x,y,z,[0,1.44,0.02],[0.245,0.285,0.52]);d=smin(d,El(x,y,z,[0,1.44,-0.36],[0.225,0.275,0.30]),0.14);d=smin(d,El(x,y,z,[0,1.50,0.34],[0.215,0.235,0.32]),0.14);
    d=smin(d,Co(x*1.12,y,z,[0,1.50,-0.42],V(N2),0.205,0.118),0.12);d=smin(d,Co(x*1.08,y,z,V(N2),[0,HEAD[0]+0.02,HEAD[1]+0.02],0.118,0.092),0.06);
    for(let i=0;i<4;i++)d=smin(d,Co(x,y,z,V(SPINE[i]),V(SPINE[i+1]),TR[i],TR[i+1]),0.05);
    // haunch and breast
    d=smin(d,El(a,y,z,[0.165,1.33,0.10],[0.125,0.265,0.235]),0.07);d=smin(d,Co(a,y,z,[0.20,1.26,0.02],[X,KNEE[0]+0.03,KNEE[1]],0.140,0.092),0.06);d=smin(d,El(a,y,z,[0.135,1.36,-0.47],[0.085,0.135,0.115]),0.06);return d+scale(x,y,z)};
  const skull=(x,y,z)=>{const a=Math.abs(x);let d=El(x,y,z,[0,2.405,-0.985],[0.106,0.098,0.150]);d=smin(d,Co(x*1.05,y,z,[0,2.385,-1.06],[0,2.315,-1.375],0.088,0.052),0.06);d=smin(d,El(a,y,z,[0.034,2.335,-1.395],[0.030,0.026,0.036]),0.025);
    d=smin(d,El(a,y,z,[0.070,2.468,-1.055],[0.036,0.022,0.075]),0.030);d=smin(d,El(a,y,z,[0.072,2.355,-0.965],[0.044,0.060,0.085]),0.035);d=smin(d,El(x,y,z,[0,2.485,-0.875],[0.070,0.050,0.100]),0.05);   // brow, cheek, the back of the skull
    d=smax(d,-El(a,y,z,[0.028,2.352,-1.432],[0.0075,0.010,0.013]),0.008);return smax(d,-Co(a,y,z,[0,2.297,-1.44],[0.085,2.318,-1.06],0.0045,0.0045),0.007)+scale(x,y,z,0.45)};
  const body=(x,y,z)=>smin(torso(x,y,z),skull(x,y,z),0.05);
  const line=z=>z<HEAD[1]?2.40:z<-0.5?lerp(1.52,2.30,clamp((-0.5-z)/0.40,0,1)):z>0.46?(()=>{for(let i=0;i<4;i++)if(z<SPINE[i+1][1])return lerp(SPINE[i][0],SPINE[i+1][0],(z-SPINE[i][1])/(SPINE[i+1][1]-SPINE[i][1]));return 1.22})():1.46;
  const thick=z=>z<-0.85?0.09:z<-0.5?0.14:z>0.46?lerp(0.22,0.03,clamp((z-0.46)/2.1,0,1)):0.27;
  const look=q=>{const [x,y,z]=q,a=Math.abs(x),n=noise(x*11,y*11,z*11),m=noise(x*3.1+4,y*3.1,z*3.1),up=(y-line(z))/thick(z),head=z<-0.90&&y>2.2,bars=ss(0.15,0.65,Math.sin(z*13.5+y*3+m*4.5))*ss(-0.35,0.35,up),under=ss(-0.45,-0.85,up)*(a<0.17?1:0.4),plate=Math.abs(Math.sin(z*26-y*9))>0.22?1:0.76;
    const cell=0.80+0.26*Math.abs(Math.sin(z*62+a*24)*Math.sin(y*62+a*34)),sh=0.5*(0.76+0.44*n)*cell*(under>0.5?plate:1);
    if(bull){const red=head?ss(0.075,0.045,Math.hypot(a-EYE[0],y-EYE[1],(z-EYE[2])*0.7))+ss(2.335,2.30,y):z<-0.42&&y>1.45?ss(-0.25,-0.75,up):0;return [tone(mix(mix(mix(BASE,BLUE,clamp(ss(0.3,0.9,up)*0.75+bars,0,1)),PALE,under*0.35),RED,clamp(red,0,1)*0.9),sh*2),FL,SKIN]}
    return [paint(clamp(ss(0.35,1.0,up)*0.70+bars*0.75+(head?0.12:0),0,1),under*0.62,sh),FL,SKIN]};
  yield*skin(g,'skizat'+lod,body,[-0.42,0.86,-1.50,0.42,2.62,2.68],hi?0.0225:0.062,hi?9800:620,look,null,0.12);
  const spine=q=>{const [x,y,z]=q,a=Math.abs(x),s=x<0?'L':'R';
    if(z>-0.36&&z<0.36&&y<1.42&&a>0.10){const k=ss(1.44,1.22,y)*ss(0.10,0.20,a)*(y<1.10?1:ss(0.36,0.24,Math.abs(z)));if(k>0.02)return y<1.02?['shin'+s,'thigh'+s,ss(1.05,0.96,y)*0.5]:['thigh'+s,'body',k]}
    if(z<-0.80&&y>2.20)return ['head','neck2',ss(-0.84,-0.97,z)];if(z<-0.40&&y>1.42){const t=(y-1.55)*0.80+(-0.42-z)*0.60;return t<0.24?['neck1','body',ss(-0.06,0.15,t)]:['neck2','neck1',ss(0.30,0.46,t)]}
    if(z>0.34){for(let i=0;i<4;i++){const a=SPINE[i][1];if(i===3||z<SPINE[i+1][1]-0.16)return ['tail'+(i+1),i?'tail'+i:'body',ss(a-0.14,a+0.16,z)]}}return ['body','body',1]};bind(g,spine);yield;
  // thick plates lapping down the back of the neck to the shoulders, and a low ridge on to the tail
  {const n=hi?13:5;for(let i=0;i<n;i++){const t=i/(n-1),z0=lerp(-0.86,-0.20,t),y0=lerp(2.38,1.68,Math.pow(t,0.82)),w=lerp(0.074,0.150,Math.sin(Math.min(1,t*1.15)*Math.PI*0.62)),q=hit(torso,[0,y0+0.42,z0+0.42],[0,-0.7071,-0.7071],1.2);if(!q)continue;
      const rows=[],m=hi?4:2,k=hi?6:2,b=spine(q),D=[0,lerp(-0.80,-0.42,t),lerp(0.60,0.91,t)];for(let j=0;j<=m;j++){const v=j/m,row=[];for(let c=0;c<=k;c++){const u=(c/k-0.5)*2,ww=w*(1-0.42*v*v)*(1-0.10*Math.abs(u)),x=u*ww,h=hit(torso,[x*1.35,q[1]+D[1]*v*0.150+0.45,q[2]+D[2]*v*0.150+0.45],[-x*0.25,-0.70,-0.70],1.4)||q;row.push([x*1.35,h[1]+0.012+0.018*v,h[2]+0.012+0.022*v])}rows.push(row)}
      sheet(g,rows,(u,v)=>bull?tone(mix(BLUE,BASE,ss(0.2,0.9,u)),1.05-0.3*Math.abs(v-0.5)):paint(clamp(0.92-0.55*u,0,1),0,0.42+0.22*u),{mat:SKIN,par:FL,thick:0.010});bind(g,()=>b)}
    if(hi)for(let i=0;i<30;i++){const z=lerp(-0.08,2.45,i/29),q=hit(torso,[0,2.0,z],[0,-1,0],1.2);if(!q)continue;const l=lerp(0.050,0.014,i/29);loft(g,[[0,q[1]-0.008,q[2]-0.02,0.010,0.034],[0,q[1]+l*0.7,q[2]+l*0.5,0.006,0.018],[0,q[1]+l,q[2]+l*1.2,0.0015]],{seg:5,color:bull?tone(BLUE,0.8):paint(1,0,0.36),mat:SKIN,par:FL});const b=spine(q);bind(g,()=>b)}}
  yield;
  // the head: eyes with a slit, the jaw, the yacaks
  for(const s of [-1,1]){const n=s<0?'L':'R',M=q=>[s*q[0],q[1],q[2]];
    ball(g,M(EYE),[0.0195,0.0205,0.0225],bull?rgb(0xd8a01c):rgb(0xb8852a),{seg:hi?12:5,rings:hi?8:4,mat:GLASS});if(hi)ball(g,[s*(EYE[0]+0.0105),EYE[1],EYE[2]-0.002],[0.0095,0.0170,0.0042],rgb(0x050302),{seg:8,rings:6,mat:GLASS});bind(g,'head');
    if(hi){const rows=[];for(let i=0;i<=3;i++){const a=lerp(0.15,1.9,i/3),row=[];for(let j=0;j<=6;j++){const b=lerp(-1.35,1.35,j/6);row.push([s*(EYE[0]+Math.cos(a)*Math.cos(b)*0.0245),EYE[1]+Math.sin(a)*0.0245,EYE[2]+Math.sin(b)*0.0265])}rows.push(s>0?row:row.reverse())}sheet(g,rows,bull?tone(RED,0.8):paint(0.6,0,0.42),{mat:SKIN,par:FL,thick:0.0018});bind(g,'lid'+n)}
    const st=[],N=hi?20:6;for(let i=0;i<=N;i++){const t=i/N;st.push([s*(0.055+0.075*Math.sin(t*2.4)),2.475+0.045*Math.sin(t*3.0)-0.40*t*t,-0.855+0.92*t-0.12*t*t,lerp(0.0165,0.0050,Math.pow(t,0.7))*(i&1&&hi?1.10:1),undefined,bull?tone(mix(BLUE,RED,ss(0.55,1,t)),0.9):paint(clamp(0.35+t*0.8,0,1),0,0.46)])}loft(g,st,{seg:hi?7:4,round:0.7,mat:SKIN,par:FL});bind(g,q=>q[2]<-0.62?['yac'+n,'head',ss(-0.87,-0.80,q[2])]:['yad'+n,'yac'+n,ss(-0.60,-0.36,q[2])]);
    if(bull){const N=hi?7:3,h=[];for(let i=0;i<=N;i++){const t=i/N;h.push([s*(0.066+0.030*t),2.475+0.120*t,-1.075-0.050*t+0.070*t*t,lerp(0.0225,0.0030,Math.pow(t,0.9)),undefined,tone(horn,i&1?0.85:1.25)])}loft(g,h,{seg:hi?8:4,round:0.6});bind(g,'head')}}
  {loft(g,[[0,2.290,-1.00,0.072,0.030],[0,2.280,-1.16,0.060,0.026],[0,2.276,-1.30,0.044,0.020],[0,2.280,-1.395,0.026,0.015],[0,2.285,-1.425,0.010,0.009]],{seg:hi?10:5,color:bull?tone(RED,0.75):paint(0.15,0.55,0.46),mat:SKIN,par:FL});if(hi)ball(g,[0,2.300,-1.20],[0.045,0.007,0.15],[0.17,0.03,0.03],{seg:8,rings:4,mat:SKIN,par:0.3});bind(g,'jaw')}
  yield;
  // legs from the knee down, three heavy toes and a short one behind; and the small arms, held against the breast
  for(const s of [-1,1]){const n=s<0?'L':'R',c=bull?tone(mix(BASE,BLUE,0.25),0.95):paint(0.42,0,0.46),d=bull?tone(BASE,0.8):paint(0.75,0,0.40),o={seg:hi?10:5,color:c,mat:SKIN,par:FL},x=s*X,L=(a,b,t)=>[lerp(a[0],b[0],t),lerp(a[1],b[1],t)];
    loft(g,[[x,KNEE[0]+0.06,KNEE[1]-0.01,0.078,0.090],[x,KNEE[0]-0.02,KNEE[1]+0.01,0.083,0.098],[x,...L(KNEE,HOCK,0.30),0.080,0.100],[x,...L(KNEE,HOCK,0.62),0.052,0.066],[x,...L(KNEE,HOCK,0.90),0.042,0.054],[x,HOCK[0],HOCK[1]+0.008,0.043,0.052]],o);bind(g,q=>q[1]>KNEE[0]+0.0?['shin'+n,'thigh'+n,ss(KNEE[0]+0.09,KNEE[0]-0.02,q[1])]:['shin'+n,'shin'+n,1]);
    loft(g,[[x,HOCK[0]+0.035,HOCK[1]+0.030,0.034,0.044],[x,HOCK[0]-0.01,HOCK[1]+0.006,0.043,0.052],[x,...L(HOCK,BALL,0.35),0.035,0.042],[x,...L(HOCK,BALL,0.75),0.034,0.038],[x,BALL[0]+0.015,BALL[1],0.044,0.046]],{...o,color:d});bind(g,'cannon'+n);
    for(const [a,l,w] of hi?[[-0.42,0.185,0.030],[0,0.225,0.034],[0.42,0.185,0.030],[Math.PI-0.25*1,0.085,0.022]]:[[-0.35,0.20,0.036],[0.35,0.20,0.036]]){const e=[Math.sin(a),-Math.cos(a)],P=t=>[x+e[0]*l*t,BALL[1]+e[1]*l*t];
      loft(g,[[...[P(-0.05)[0]],0.060,P(-0.05)[1],w*1.05],[P(0.45)[0],0.046,P(0.45)[1],w],[P(0.80)[0],0.033,P(0.80)[1],w*0.90],[P(0.98)[0],0.028,P(0.98)[1],w*0.62]],{seg:hi?7:4,color:d,mat:SKIN,par:FL});
      loft(g,[[P(0.90)[0],0.034,P(0.90)[1],w*0.62],[P(1.12)[0],0.030,P(1.12)[1],w*0.42],[P(1.34)[0],0.003,P(1.34)[1],0.002]],{seg:hi?6:3,color:claw})}bind(g,'foot'+n);
    loft(g,[[s*0.185,1.375,-0.475,0.056],[s*0.205,1.25,-0.435,0.043],[s*0.21,1.13,-0.40,0.034]],o);bind(g,q=>['arm'+n,'body',ss(1.39,1.31,q[1])]);loft(g,[[s*0.21,1.14,-0.40,0.034],[s*0.195,1.08,-0.50,0.026],[s*0.180,1.055,-0.585,0.026]],{...o,color:d});
    for(const a of hi?[-0.4,0,0.4]:[0]){const e=[Math.sin(a),-Math.cos(a)];loft(g,[[s*0.180,1.050,-0.590,0.015],[s*0.180+e[0]*0.05,1.030,-0.590+e[1]*0.05,0.011],[s*0.180+e[0]*0.075,0.995,-0.590+e[1]*0.082,0.002]],{seg:hi?5:3,color:mix(claw,horn,0.4)})}bind(g,'hand'+n)}
  return p.done('skizat');
}

/* ---------- motion ---------- */
const ang=(y,z)=>Math.atan2(z,y),len=(a,b)=>Math.hypot(a[0]-b[0],a[1]-b[1]),dir=(a,b)=>ang(b[0]-a[0],b[1]-a[1]),near=a=>Math.atan2(Math.sin(a),Math.cos(a));
const LT=len(HIP,KNEE),LS=len(KNEE,HOCK),LC=len(HOCK,BALL),AT=dir(HIP,KNEE),AS=dir(KNEE,HOCK),AC=dir(HOCK,BALL);
// the leg that has its ball at [y,z] with the cannon turned `c` from how it is at rest; the trunk has gone b (y,z) and turned ba
function leg(P,n,y,z,c,toe,b){
  const cy=1.50,cz=0.05,co=Math.cos(b.a),si=Math.sin(b.a),hy=cy+b.y+(HIP[0]-cy)*co-(HIP[1]-cz)*si,hz=cz+b.z+(HIP[0]-cy)*si+(HIP[1]-cz)*co;   // the hip, where the trunk has taken it
  const ca=AC+c;let ky=y-Math.cos(ca)*LC,kz=z-Math.sin(ca)*LC,D=Math.hypot(ky-hy,kz-hz);const M=(LT+LS)*0.995;if(D>M){const k=M/D;ky=hy+(ky-hy)*k;kz=hz+(kz-hz)*k;D=M}
  const to=ang(ky-hy,kz-hz),q=Math.acos(clamp((LT*LT+D*D-LS*LS)/(2*LT*D),-1,1)),ta=to-q,ny=hy+Math.cos(ta)*LT,nz=hz+Math.sin(ta)*LT,sa=ang(ky-ny,kz-nz),da=near(ta-AT),sb=near(sa-AS),dc=near(ang(y-ky,z-kz)-AC);
  P['thigh'+n]={r:[da-b.a,0,0]};P['shin'+n]={r:[sb-da,0,0]};P['cannon'+n]={r:[dc-sb,0,0]};P['foot'+n]={r:[toe-dc,0,0]};
}
export function poseSkizat(P,t,speed,state){
  if(!state||state==='walk'&&speed<=0&&!t)state=speed>0?'walk':'idle';const G=SKIZAT_GAITS[state],sides=[['L',-1,0],['R',1,0.5]];
  if(G){
    const a=t*TAU,b={y:-0.045-G.lean*0.5+G.bob*Math.cos(a*2+0.6),z:0,a:-G.lean*0.6+0.012*Math.sin(a*2)},roll=0.045*Math.sin(a)*(state==='canter'?0.5:1),fast=state==='canter';
    P.body={p:[0,b.y,b.z],r:[b.a,0,roll]};
    // the neck goes out with speed and takes up the bob, the head stays level; the tail counters the hips
    const out=G.lean*3.4;P.neck1={r:[-out*0.62-G.bob*0.8*Math.cos(a*2+0.2),0,-roll*0.4]};P.neck2={r:[-out*0.55+G.bob*0.9*Math.cos(a*2),0,-roll*0.3]};P.head={r:[out*1.05-b.a,0,-roll*0.3]};P.jaw={r:[fast?-0.10:-0.02,0,0]};
    for(let i=1;i<5;i++)P['tail'+i]={r:[(i===1?-b.a*0.6+0.03:-0.015)+0.03*Math.cos(a*2-i*0.7),(fast?0.05:0.09)*Math.sin(a-i*0.75),0]};
    for(const [n,s,at] of sides){const u=((t-at)%1+1)%1,H=G.stride*G.duty/2,B=BALL[1]+0.10;let y=BALL[0],z,c,toe=0;
      if(u<G.duty){const k=u/G.duty;z=B-H+2*H*k;c=lerp(-0.16,G.tilt,Math.pow(k,1.4));const off=ss(0.66,1,k);y+=0.055*off;toe=0.75*off*(1)}
      else{const k=(u-G.duty)/(1-G.duty),e=ss(0,1,k);z=B+H-2*H*e;y+=G.lift*Math.sin(Math.PI*Math.pow(k,0.85))+0.055*(1-ss(0,0.3,k));c=lerp(G.tilt,-0.16,ss(0.25,1,k))+0.75*Math.sin(Math.PI*Math.min(1,k*1.15))*(fast?1:0.8);toe=lerp(0.75,0,ss(0,0.35,k))+0.55*Math.sin(Math.PI*k)}
      leg(P,n,y,z,c,toe,b);P['arm'+n]={r:[-0.25-0.25*G.lean+0.10*Math.sin(a+s),0,s*-0.06]};P['hand'+n]={r:[-0.30,0,0]};
      P['yac'+n]={r:[-out*0.25+0.05*Math.cos(a*2-1),s*0.05,0]};P['yad'+n]={r:[0.10*G.bob*10*Math.cos(a*2-1.8)+out*0.2,s*0.04*Math.sin(a),0]};P['lid'+n]={r:[0,0,0]}}
    return;
  }
  const dead=state==='dead'||state==='headless',lie=state==='lie'||dead,down=state==='graze'?1:0,call=state==='call'?ss(0,0.12,(t*0.30)%1)*ss(0.70,0.50,(t*0.30)%1):0,br=Math.sin(t*(lie?1.0:1.6)),b={y:lie?-0.93:-0.02-0.10*down,z:lie?0.05:0,a:lie?0.02:-0.16*down+0.06*call},lk=sway(t,0.62,0.31)*(1-down)*(1-call)*(lie?0.5:1);
  P.body={p:[0,b.y+0.004*br,b.z],r:[b.a,0,0],s:[1+0.011*br,1+0.006*br,1]};
  const reach=down*(1+0.035*Math.sin(t*3.1));P.neck1={r:[-0.98*reach+0.12*call-(lie?0.18:0)+0.012*br,lk*0.34,0]};P.neck2={r:[-0.98*reach+0.14*call+(lie?0.10:0),lk*0.34+down*sway(t,0.12,0.5),0]};P.head={r:[1.02*reach+0.34*call+(lie?0.05:0)+sway(t,0.05,0.8),lk*0.50,sway(t,0.12,0.45)*(1-down)]};
  P.jaw={r:[-(0.42*call+0.07*down*Math.max(0,Math.sin(t*6.5))+0.015),0,0]};
  for(let i=1;i<5;i++)P['tail'+i]={r:[(lie?[0.07,0.03,-0.04,-0.05][i-1]:[-0.10,-0.04,0.02,0.05][i-1])+0.01*br,(lie?0.30:0.02)+(0.09+0.035*i)*Math.sin(t*0.55-i*0.65),0]};
  for(const [n,s] of sides){const shift=lie?0:0.02*Math.sin(t*0.4)*s;
    if(lie){P['thigh'+n]={r:[-0.62,0,s*0.10]};P['shin'+n]={r:[1.02,0,0]};P['cannon'+n]={r:[-1.28,0,0]};P['foot'+n]={r:[0.86,0,0]}}else leg(P,n,BALL[0],BALL[1]+0.07+s*0.11,0.02,0,{...b,y:b.y+shift*0.3});
    P['arm'+n]={r:[-0.10+0.03*br,0,0]};P['hand'+n]={r:[-0.15+0.10*sway(t,0.5,0.9,s),0,0]};P['yac'+n]={r:[0.05*Math.sin(t*0.9+s)-0.25*call,s*(0.06+0.05*Math.sin(t*0.6)),0]};P['yad'+n]={r:[0.10*Math.sin(t*1.1-0.9+s*0.5)-(down?0.5:0),s*0.08*Math.sin(t*0.7),0]};
    P['lid'+n]={r:[0,0,blink(t,0.22,0.35,0.06,0)?0:-s*1.15]}}
  if(dead){P.body={p:[0,-0.98,0],r:[0,0,0.42]};P.neck1={r:[-0.92,0.10,-0.2]};P.neck2={r:[-0.30,0.16,0]};P.head=state==='headless'?{s:[0,0,0]}:{r:[0.86,0.2,0.5]};P.jaw={r:[-0.22,0,0]};for(let i=1;i<5;i++)P['tail'+i]={r:[0.05,0.16,0]};
    for(const [n,s] of sides){P['thigh'+n]={r:[-0.40-0.3*(s>0?1:0),0,s*0.24]};P['shin'+n]={r:[0.80,0,0]};P['cannon'+n]={r:[-0.95,0,0]};P['foot'+n]={r:[0.55,0,0]};P['lid'+n]={r:[0,0,-s*0.3]};P['yac'+n]=state==='headless'?{s:[0,0,0]}:{r:[-0.5,s*0.4,0]};P['yad'+n]={r:[-0.3,0,0]};P['arm'+n]={r:[0.3,0,0]};P['hand'+n]={r:[-0.6,0,0]}}}
}
