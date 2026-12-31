// The animals of Setil's farms and woods and of Aritor's streets: the goat, the dog, the cat and the Attarian skotter, which go on the bones of
// aritor-beasts.js (one smooth skin sculpted once, hooves and paws that stand where they are set down); the two
// climbers of the woods, the flomgogem and the tree osk; and the vine bug with its hive. Kinds of aritor-life.js like the rest: lifeParts(kind,{seed,lod}).
// The rest of them (pig, rabbit, deer, donkey, the wild dragons) are in aritor-fauna-wild.js, made with what this exports.
//   goat, dog, cat (p,r,lod,{coat})   coat null leaves the color to each instance (PELTS, aritor-beasts.js)
//   FAUNA_POSE[kind](P,t,speed,state)
//     goat, dog, cat, skotter   'walk' | 'trot' | 'canter' (t: the share of a stride) | 'idle' | 'graze' (a dog sniffs) | 'sit' (dog, cat) | 'lie' | 'dead' (goat)
//     flomgogem, treeosk   'cling' (belly to a trunk at z=0, head up) | 'sleep' | 'call' | 'climb' (t: a round of all fours)
//     vinebug   'fly' (t: a beat) | 'rest' (wings shut: a leaf) | 'bask'
//   vineHive({seed,lod})   what the bugs build: plaited strands and leaf cells down a trunk whose face is at z=0, 1.5 m from top (y 0) to tip
// Where they live and what they do: src/aritor/fauna/.
import {TAU,clamp,lerp,smoothstep as ss} from '../lib/math.js';
import {sway,blink} from '../lib/anim.js';
import {smin,smax,noise} from '../sculpt.js';
import {mulberry32} from '../lib/rng.js';
import {Geo,loft,ball,sheet,hit,mix,tone,rgb,add,unit,dif} from './aritor-life.js';
import {FRAMES,GAITS,LEGS,PELTLOCKS,PELTHIDE,boneOf,hoofAt,peltColor,skeleton,bind,skinner,skin,hair,eyeball,lid,El,Co,stand,trunkAt} from './aritor-beasts.js';

const GLASS=7,LEAVES=10,SKIN=14,PAINT=15,FUR=19,HIDE=-0.5,LOCKS=1;
export {limb,furred,bodyAt};
const bodyAt=(p,F,ear,eye)=>{p.frame={...F,ear};const g=skeleton(p,p.frame);for(const s of ['L','R'])p.list.find(q=>q.name==='lid'+s).pivot=[(s==='L'?-1:1)*eye[0],eye[1],eye[2]];return g};
// everything since `from` gets the finish of fur in the animal's own color
const furred=(g,from,par)=>{for(let i=from;i<g.count;i++){g.m[i*4]=FUR;g.m[i*4+1]=par}};
// a leg of flesh and bone from the frame's joints: shoulder or haunch, two bones, a joint at each end, the foot
function limb(F,end,R){
  const J=F[end],m=R.mass,T=J[4];
  return (x,y,z)=>{const a=Math.abs(x);let d=El(a,y,z,m[0],m[1]);if(m[2])d=smin(d,El(a,y,z,m[2],m[3]),R.k);
    d=smin(d,Co(a,y,z,J[1],J[2],R.r[0],R.r[1]),R.k);d=smin(d,El(a,y,z,J[2],[R.r[1]*1.02,R.r[1]*1.45,R.r[1]*1.15]),R.k*0.5);
    d=smin(d,Co(a,y,z,J[2],J[3],R.r[2],R.r[3]),R.k*0.5);d=smin(d,El(a,y,z,J[3],[R.r[3]*1.12,R.r[3]*1.35,R.r[3]*1.25]),R.k*0.4);
    d=smin(d,Co(a,y,z,J[3],[J[3][0],R.foot[1]*0.9,T[2]+R.foot[2]*0.9],R.r[3]*0.95,R.foot[0]*0.9),R.k*0.4);
    return R.paw?smin(d,El(a,y,z,[T[0],R.foot[1]*0.75,T[2]+R.foot[2]*0.35],R.foot),R.k*0.4):d};
}

/* ---------- the goat: 0.72 m at the withers, horned, bearded, in four coats ---------- */
export function* goat(p,r,lod,{coat=null}={}){
  const hi=!lod,F=FRAMES.goat,EYE=[0.045,0.932,-0.580],R=0.0130,own=coat===null,paint=(pt,wh=0,sh=0.5)=>own?[pt,wh,sh]:peltColor(coat,[pt,wh,sh]),LK=own?PELTLOCKS:LOCKS,HD=own?PELTHIDE:HIDE;
  const fore=limb(F,'fore',{mass:[[0.080,0.57,-0.235],[0.052,0.145,0.095]],r:[0.036,0.0225,0.0180,0.0175],foot:[0.024,0.030,0.034],k:0.05}),hind=limb(F,'hind',{mass:[[0.070,0.60,0.27],[0.066,0.150,0.135],[0.088,0.49,0.205],[0.044,0.090,0.082]],r:[0.050,0.0240,0.0185,0.0180],foot:[0.024,0.030,0.034],k:0.05});
  const legs=(x,y,z,e)=>e==='fore'?fore(x,y,z):hind(x,y,z);
  const trunk=(x,y,z)=>{let d=El(x,y,z,[0,0.595,0.04],[0.158,0.170,0.345]);d=smin(d,El(x,y,z,[0,0.600,-0.225],[0.118,0.165,0.160]),0.08);d=smin(d,El(x,y,z,[0,0.672,0.285],[0.108,0.098,0.170]),0.08);d=smin(d,El(x,y,z,[0,0.525,0.10],[0.150,0.128,0.235]),0.08);
    d=smin(d,El(x,y,z,[0,0.722,-0.18],[0.040,0.055,0.150]),0.08);return smin(d,Co(x*1.32,y,z,[0,0.665,-0.285],[0,0.905,-0.475],0.112,0.066),0.09)};
  const face=(x,y,z)=>{const a=Math.abs(x);let d=El(x,y,z,[0,0.950,-0.535],[0.056,0.060,0.066]);d=smin(d,Co(x*1.12,y,z,[0,0.930,-0.560],[0,0.812,-0.690],0.052,0.0305),0.035);d=smin(d,El(x,y,z,[0,0.800,-0.700],[0.030,0.030,0.033]),0.02);d=smin(d,El(x,y,z,[0,0.783,-0.672],[0.021,0.017,0.030]),0.015);
    d=smin(d,El(a,y,z,[0.030,0.888,-0.560],[0.024,0.045,0.048]),0.025);d=smin(d,El(a,y,z,[0.043,0.955,-0.578],[0.013,0.010,0.020]),0.014);d=smax(d,-El(a,y,z,[0.013,0.806,-0.7285],[0.0050,0.0060,0.0110]),0.005);
    return smax(d,-Co(a,y,z,[0,0.786,-0.735],[0.030,0.800,-0.668],0.0022,0.0022),0.003)};
  EYE[0]=(hit(face,[0.2,EYE[1],EYE[2]],[-1,0,0],0.25)||[0.045])[0]-0.0050;
  const g=bodyAt(p,F,[0.046,0.972,-0.515],EYE),shag=(x,y,z)=>(noise(x*26,y*9,z*26)-0.5)*0.012*ss(0.30,0.42,y)*ss(-0.50,-0.42,z);
  const shape=(x,y,z)=>{let d=trunk(x,y,z);for(const e of ['fore','hind'])d=smin(d,legs(x,y,z,e),0.045);return smin(d,face(x,y,z),0.035)+shag(x,y,z)};
  const look=q=>{const [x,y,z]=q,a=Math.abs(x),head=z<-0.46&&y>0.74,n=noise(x*11,y*11,z*11),big=noise(x*4.1+3,y*4.1,z*4.1),stripe=ss(0.030,0.012,a)*ss(0.66,0.72,y)*(head?0:1),low=head?0:ss(0.30,0.18,y),bar=head?ss(0.016,0.007,Math.abs(a-0.030-(0.93-y)*-0.06))*ss(0.80,0.84,y)*ss(-0.54,-0.57,z):0;
    const pt=clamp(Math.max(low*0.9,stripe*0.8,bar*0.9,ss(0.56,0.66,big)*0.95*(head?0.4:1)),0,1),wh=Math.max(ss(0.47,0.41,y)*(head?0:0.62),head?ss(0.020,0.010,a)*0.72*ss(0.95,0.90,y):0,ss(0.52,0.60,noise(x*3.3+9,y*3.3,z*3.3))*0.9);
    return [paint(pt,wh,0.5*(0.80+0.42*n)),HD,FUR]};
  yield*skin(g,'goat'+lod,(x,y,z)=>smax(shape(x,y,z),0.018-y,0.004),[-0.22,0,-0.76,0.22,1.05,0.48],hi?0.0098:0.030,hi?7600:460,look,q=>q[1]<0.42?-q[1]:q[2]*0.8-q[1]*0.4,0.07);
  const mine=skinner(F,legs,(x,y,z)=>Math.min(trunk(x,y,z),face(x,y,z)),{soft:0.022,inner:0.045,blend:0.032,mouth:q=>q[2]<-0.63&&q[1]<0.791+Math.max(0,q[2]+0.735)*0.20});bind(g,mine);yield;
  // cloven feet
  for(const [sd,end] of LEGS){const s=sd==='L'?-1:1,T=F[end][4];for(const k of hi?[-1,1]:[0]){const x=s*T[0]+k*0.0125,z=T[2]+0.030,w=k?0.0125:0.024;loft(g,[[x,0.0005,z,w*1.1,0.032],[x,0.012,z+0.002,w*1.05,0.030],[x,0.034,z+0.011,w*0.86,0.023]],{seg:hi?8:4,color:tone(rgb(0x2c2622),0.9+0.3*r()),round:0.1})}bind(g,boneOf(sd,end,3))}
  // horns: up from the brow, back and a little apart, ridged
  for(const s of [-1,1]){const N=hi?16:4,st=[];for(let i=0;i<=N;i++){const t=i/N,a=t*1.75;st.push([s*(0.021+0.052*t*t+0.012*t),0.985+0.150*Math.sin(a*0.92),-0.520+0.150*(1-Math.cos(a)),lerp(0.0165,0.0030,Math.pow(t,0.85))*(1+(hi&&i&1?0.07:0)),lerp(0.0215,0.0030,Math.pow(t,0.85))])}
    loft(g,st,{seg:hi?9:4,color:i=>tone(mix(rgb(0x6d6152),rgb(0x2b241f),i/N),i&1?0.8:1.1),round:0.8});eyeball(g,s,EYE,R,rgb(0x9a7a2c),hi,[0.05,0,-0.02]);bind(g,'head');
    const n=s<0?'L':'R',E=p.frame.ear;if(hi){const from=g.count;lid(g,s,EYE,R,paint(0.5),paint(1,0,0.25));furred(g,from,HD);bind(g,'lid'+n)}
    // ears out to the side, a little below level
    const rows=[],m=hi?6:2,from=g.count;for(let i=0;i<=m;i++){const t=i/m,w=0.0225*Math.pow(Math.sin(Math.PI*Math.min(0.98,0.16+t*0.82)),0.8),row=[];for(let j=0;j<=4;j++){const a=(j/4-0.5)*2.2;row.push([s*(E[0]+0.118*t),E[1]-0.020*t-0.018*t*t+Math.sin(a)*w,E[2]+0.010*t+(1-Math.cos(a))*w*0.9])}rows.push(s>0?row:row.reverse())}
    sheet(g,rows,(u,v,k)=>k>0?paint(0.35,0,0.5):paint(0.2,0,0.34),{thick:0.0024});furred(g,from,HD);bind(g,'ear'+n)}
  // the beard, the fringe down the back, the longer hair of the flanks; and the flag of a tail
  if(hi){for(let i=0;i<16;i++){const x=(r()-0.5)*0.030,z=-0.660+r()*0.050,q=hit(shape,[x,0.60,z],[0,1,0],0.4);if(q)hair(g,q,[x*8,-0.4,-0.5],[x*2,-1,0.12],0.095+r()*0.050,0.024,paint(0.3,0.4,0.42),paint(0.5,0.5,0.62),{fall:0.1,strands:360,par:LK})}bind(g,'jaw');
    for(let i=0;i<54;i++){const z=-0.26+r()*0.66,x=(r()-0.5)*0.05,q=hit(shape,[x,1.1,z],[0,-1,0],0.7);if(q)hair(g,add(q,[0,-0.004,0]),[x*6,1,0.2],[x*5,0.12,0.9],0.060+r()*0.025,0.036,paint(0.7,0,0.42),paint(0.4,0,0.6),{fall:0.9,strands:300,par:LK})}yield;
    for(let i=0;i<120;i++){if(i%40===39)yield;const s=i&1?1:-1,z=lerp(-0.30,0.36,r()),y=lerp(0.46,0.64,r()),q=hit(shape,[s*0.4,y,z],[-s,0,0],0.5);if(q){const c=look(q)[0],n=unit([s,-0.1,0]);hair(g,add(q,n,-0.004),n,[s*0.35,-1,0.35],0.062+r()*0.030,0.042,own?[c[0],c[1],c[2]*0.86]:tone(c,0.86),own?[c[0],c[1],c[2]*1.1]:tone(c,1.1),{fall:0.2,strands:300,par:LK})}}
    bind(g,mine)}
  {const T=F.tail;let from=g.count;loft(g,[[...T[0],0.022],[...T[1],0.016],[...T[2],0.006]],{seg:hi?7:3,color:paint(0.6,0,0.45)});furred(g,from,HD);if(hi)for(let i=0;i<14;i++){const t=r(),q=[0,lerp(T[0][1],T[2][1],t),lerp(T[0][2],T[2][2],t)],a=r()*TAU;hair(g,q,[Math.cos(a),0,Math.sin(a)],[Math.cos(a)*0.5,-0.1,0.9],0.055,0.028,paint(0.7,0,0.4),paint(0.4,0.4,0.6),{fall:0.6,strands:320,par:LK})}bind(g,q=>['tail1','tail2',ss(0.52,0.48,q[2])])}
  return p.done('goat');
}

/* ---------- the dog: a rangy hound, 0.55 m at the shoulder, in four coats ---------- */
export function* dog(p,r,lod,{coat=null}={}){
  const hi=!lod,F=FRAMES.dog,EYE=[0.031,0.672,-0.448],R=0.0098,own=coat===null,paint=(pt,wh=0,sh=0.5)=>own?[pt,wh,sh]:peltColor(coat,[pt,wh,sh]),LK=own?PELTLOCKS:LOCKS,HD=own?PELTHIDE:HIDE;
  const fore=limb(F,'fore',{mass:[[0.064,0.435,-0.195],[0.040,0.105,0.075]],r:[0.029,0.0190,0.0170,0.0165],foot:[0.0235,0.0190,0.0340],k:0.035,paw:true}),hind=limb(F,'hind',{mass:[[0.058,0.445,0.205],[0.050,0.115,0.105],[0.072,0.365,0.150],[0.036,0.070,0.066]],r:[0.040,0.0175,0.0155,0.0150],foot:[0.0225,0.0185,0.0330],k:0.035,paw:true});
  const legs=(x,y,z,e)=>e==='fore'?fore(x,y,z):hind(x,y,z);
  const trunk=(x,y,z)=>{let d=El(x,y,z,[0,0.440,-0.090],[0.098,0.128,0.195]);d=smin(d,El(x,y,z,[0,0.470,0.125],[0.076,0.084,0.195]),0.08);d=smin(d,El(x,y,z,[0,0.420,-0.205],[0.070,0.100,0.080]),0.05);d=smin(d,El(x,y,z,[0,0.490,0.250],[0.062,0.060,0.095]),0.05);
    return smin(d,Co(x*1.14,y,z,[0,0.500,-0.225],[0,0.635,-0.345],0.076,0.056),0.06)};
  const face=(x,y,z)=>{const a=Math.abs(x);let d=El(x,y,z,[0,0.668,-0.392],[0.054,0.050,0.060]);d=smin(d,Co(x*1.05,y,z,[0,0.652,-0.425],[0,0.632,-0.532],0.0350,0.0205),0.024);d=smin(d,El(x,y,z,[0,0.6435,-0.548],[0.0150,0.0115,0.0125]),0.008);d=smin(d,Co(x,y,z,[0,0.624,-0.420],[0,0.612,-0.520],0.0190,0.0120),0.010);
    d=smin(d,El(a,y,z,[0.034,0.650,-0.405],[0.022,0.026,0.034]),0.018);d=smin(d,El(a,y,z,[0.024,0.692,-0.444],[0.015,0.009,0.014]),0.012);d=smin(d,El(a,y,z,[0.011,0.625,-0.527],[0.010,0.012,0.018]),0.008);d=smax(d,-El(a,y,z,[0.0068,0.6440,-0.5605],[0.0034,0.0030,0.0048]),0.002);
    return smax(d,-Co(a,y,z,[0,0.6125,-0.545],[0.022,0.6240,-0.455],0.0017,0.0017),0.003)};
  EYE[0]=(hit(face,[0.15,EYE[1],EYE[2]],[-1,0,0],0.2)||[0.031])[0]-0.0036;
  const g=bodyAt(p,F,[0.036,0.700,-0.385],EYE);
  const toes=(x,y,z)=>{if(y>0.05)return 0;const a=Math.abs(x),e=z<0?'fore':'hind',T=F[e][4];let c=0;for(const k of [-0.009,0,0.009])c=Math.max(c,Math.exp(-(((a-T[0]-k)/0.0022)**2)));return 0.0038*c*ss(T[2]+0.012,T[2]-0.012,z)};
  const shape=(x,y,z)=>{let d=trunk(x,y,z);for(const e of ['fore','hind'])d=smin(d,legs(x,y,z,e),0.035);return smin(d,face(x,y,z),0.024)+toes(x,y,z)+(noise(x*40,y*22,z*40)-0.5)*0.0035*ss(0.2,0.3,y)*ss(-0.36,-0.30,z)};
  const look=q=>{const [x,y,z]=q,a=Math.abs(x),head=z<-0.33&&y>0.56,n=noise(x*17,y*17,z*17);if(head&&z<-0.540&&y>0.632)return [rgb(0x0d0b0b),0,PAINT];
    const saddle=head?0:ss(0.44,0.53,y+0.05*(noise(x*8,y*8,z*8)-0.5))*0.85,muz=head?ss(-0.450,-0.500,z)*0.8:0,wh=Math.max(head?ss(0.010,0.004,a*(1+(0.7-y)*2))*0.8*ss(-0.40,-0.43,z)*ss(0.65,0.68,y):0,head?0:ss(0.36,0.31,y)*ss(-0.05,-0.18,z)*ss(0.09,0.05,a)*0.95,ss(0.10,0.05,y)*0.72);
    return [paint(clamp(Math.max(saddle,muz),0,1),wh,0.5*(0.84+0.32*n)),HD,FUR]};
  yield*skin(g,'dog'+lod,(x,y,z)=>smax(shape(x,y,z),0.002-y,0.003),[-0.14,-0.01,-0.60,0.14,0.75,0.38],hi?0.0068:0.021,hi?7600:460,look,q=>q[1]<0.32?-q[1]:q[2]*0.8-q[1]*0.4,0.05);
  const mine=skinner(F,legs,(x,y,z)=>Math.min(trunk(x,y,z),face(x,y,z)),{soft:0.016,inner:0.034,blend:0.024,mouth:q=>q[2]<-0.445&&q[1]<0.6165+Math.max(0,q[2]+0.545)*0.11});bind(g,mine);yield;
  for(const s of [-1,1]){const n=s<0?'L':'R',E=p.frame.ear;eyeball(g,s,EYE,R,rgb(0x3b1d0a),hi);bind(g,'head');if(hi){const from=g.count;lid(g,s,EYE,R,paint(0.3),paint(1,0,0.25));furred(g,from,HD);bind(g,'lid'+n)}
    // ears that stand at the root and fold over
    const rows=[],m=hi?7:3,from=g.count;for(let i=0;i<=m;i++){const t=i/m,w=0.030*Math.pow(Math.sin(Math.PI*Math.min(0.97,0.30+t*0.67)),0.75),row=[],a=t*2.2;for(let j=0;j<=4;j++){const u=(j/4-0.5)*2;row.push([s*(E[0]+0.010*t+0.036*Math.sin(Math.min(a,1.7))),E[1]+0.026*Math.sin(a)-0.070*t*t,E[2]+u*w-0.012*t+0.004*(1-u*u)])}rows.push(s<0?row:row.reverse())}
    sheet(g,rows,(u,v,k)=>k<0?paint(0.2,0,0.32):paint(0.7,0,0.46),{thick:0.0020});furred(g,from,HD);bind(g,'ear'+n)}
  // the tail, up in a curve with a feather under it
  {const T=F.tail;let from=g.count;loft(g,[[0,0.510,0.300,0.024],[...T[0],0.020],[0,0.530,0.395,0.0165],[...T[1],0.0145],[0,0.615,0.505,0.0115],[...T[2],0.005]],{seg:hi?8:3,color:paint(0.5,0,0.5)});furred(g,from,HD);
    if(hi)for(let i=0;i<34;i++){const t=0.1+r()*0.9,k=t<0.5?0:1,u=t<0.5?t*2:t*2-1,A=T[k],B=T[k+1],q=[0,lerp(A[1],B[1],u),lerp(A[2],B[2],u)],x=(r()-0.5);hair(g,q,[x,-0.6,0.5],[x*0.4,-0.55,0.55+t*0.3],0.055+r()*0.03,0.030,paint(0.5,0,0.42),paint(0.2,0.3,0.6),{fall:0.4,strands:320,par:LK})}
    bind(g,q=>q[2]<0.36?['body','tail1',ss(0.345,0.315,q[2])]:['tail1','tail2',ss(0.49,0.42,q[2])])}
  return p.done('dog');
}

/* ---------- the cat: 0.27 m at the shoulder, in four coats ---------- */
export function* cat(p,r,lod,{coat=null}={}){
  const hi=!lod,F=FRAMES.cat,EYE=[0.0175,0.3080,-0.2280],R=0.0066,own=coat===null,paint=(pt,wh=0,sh=0.5)=>own?[pt,wh,sh]:peltColor(coat,[pt,wh,sh]),HD=own?PELTHIDE:HIDE;
  const fore=limb(F,'fore',{mass:[[0.032,0.205,-0.105],[0.020,0.050,0.036]],r:[0.0150,0.0100,0.0095,0.0095],foot:[0.0125,0.0105,0.0170],k:0.018,paw:true}),hind=limb(F,'hind',{mass:[[0.030,0.210,0.105],[0.026,0.058,0.054],[0.038,0.175,0.080],[0.020,0.036,0.036]],r:[0.0215,0.0095,0.0088,0.0088],foot:[0.0122,0.0100,0.0170],k:0.018,paw:true});
  const legs=(x,y,z,e)=>e==='fore'?fore(x,y,z):hind(x,y,z);
  const trunk=(x,y,z)=>{let d=El(x,y,z,[0,0.205,-0.045],[0.048,0.057,0.095]);d=smin(d,El(x,y,z,[0,0.208,0.070],[0.047,0.052,0.090]),0.05);d=smin(d,El(x,y,z,[0,0.200,-0.110],[0.036,0.048,0.040]),0.03);return smin(d,Co(x,y,z,[0,0.228,-0.110],[0,0.282,-0.170],0.036,0.031),0.03)};
  const face=(x,y,z)=>{const a=Math.abs(x);let d=El(x,y,z,[0,0.302,-0.200],[0.0375,0.0335,0.0365]);d=smin(d,El(a,y,z,[0.020,0.291,-0.212],[0.0165,0.0150,0.0170]),0.010);d=smin(d,El(a,y,z,[0.0070,0.2885,-0.2385],[0.0090,0.0075,0.0085]),0.007);d=smin(d,El(x,y,z,[0,0.279,-0.226],[0.0100,0.0070,0.0130]),0.007);d=smin(d,Co(x,y,z,[0,0.312,-0.230],[0,0.2955,-0.2440],0.0075,0.0045),0.008);
    return smax(d,-Co(a,y,z,[0,0.2825,-0.2505],[0.012,0.2830,-0.2370],0.0009,0.0009),0.002)};
  EYE[0]=(hit(face,[0.09,EYE[1],EYE[2]],[-0.82,0,0.57],0.14)||[0.0175])[0]-0.0052;
  const g=bodyAt(p,F,[0.021,0.330,-0.196],EYE),shape=(x,y,z)=>{let d=trunk(x,y,z);for(const e of ['fore','hind'])d=smin(d,legs(x,y,z,e),0.018);return smin(d,face(x,y,z),0.014)};
  const stripes=(x,y,z)=>ss(0.12,0.62,Math.sin(z*165+Math.sin(y*40)*0.8+noise(x*30,y*30,z*30)*2.4));
  const look=q=>{const [x,y,z]=q,a=Math.abs(x),head=z<-0.155&&y>0.255,n=noise(x*32,y*32,z*32);if(head&&z<-0.2445&&y>0.2905&&a<0.0052)return [rgb(0x5a2a28),0,PAINT];
    const pt=head?Math.max(ss(0.35,0.75,Math.sin(a*430+0.6))*ss(0.318,0.326,y)*0.8,ss(0.004,0.0015,Math.abs(y-0.300-(a-0.024)*0.5))*ss(0.024,0.028,a)*0.8):Math.max(stripes(x,y,z)*0.85*ss(0.155,0.185,y),ss(0.012,0.006,a)*ss(0.24,0.25,y));
    const wh=Math.max(head?ss(0.2935,0.2875,y)*ss(-0.205,-0.222,z)*0.9:0,head?0:ss(0.205,0.180,y)*ss(-0.090,-0.125,z)*0.85,ss(0.040,0.028,y)*(x<0?0.78:0.60),ss(0.52,0.60,noise(x*9+3,y*9,z*9))*0.5);
    return [paint(clamp(pt,0,1),wh,0.5*(0.85+0.3*n)),HD,FUR]};
  yield*skin(g,'cat'+lod,(x,y,z)=>smax(shape(x,y,z),0.001-y,0.002),[-0.070,-0.006,-0.262,0.070,0.350,0.185],hi?0.0036:0.0105,hi?6400:380,look,q=>q[1]<0.15?-q[1]:q[2]*0.8-q[1]*0.4,0.026);
  bind(g,skinner(F,legs,(x,y,z)=>Math.min(trunk(x,y,z),face(x,y,z)),{soft:0.008,inner:0.016,blend:0.012}));yield;
  for(const s of [-1,1]){const n=s<0?'L':'R',E=p.frame.ear;
    // eyes that look forward, with a slit to them
    ball(g,[s*EYE[0],EYE[1],EYE[2]],[R,R,R],rgb(0x86903a),{seg:hi?12:4,rings:hi?8:3,mat:GLASS});if(hi)ball(g,[s*(EYE[0]+R*0.32),EYE[1],EYE[2]-R*0.44],[R*0.24,R*0.78,R*0.70],rgb(0x050403),{seg:8,rings:6,mat:GLASS});bind(g,'head');if(hi){const from=g.count;lid(g,s,EYE,R,paint(0.2),paint(1,0,0.25));furred(g,from,HD);bind(g,'lid'+n)}
    const rows=[],m=hi?5:2,from=g.count;for(let i=0;i<=m;i++){const t=i/m,w=0.0150*(1-Math.pow(t,1.25))+0.0008,row=[];for(let j=0;j<=4;j++){const a=(j/4-0.5)*2.4;row.push([s*(E[0]+0.006*t)+Math.sin(a)*w,E[1]-0.006+0.036*t,E[2]+0.004*t+(1-Math.cos(a))*-w*0.8+0.004])}rows.push(row)}
    sheet(g,rows,(u,v,k)=>k>0?rgb(0x6a4038):paint(0.5,0,0.46),{thick:0.0010});furred(g,from,HD);for(let i=from;i<g.count;i++)if(own&&g.c[i*3+1]===rgb(0x6a4038)[1])g.m[i*4+1]=HIDE;bind(g,'ear'+n);
    if(hi){for(let i=0;i<4;i++)loft(g,[[s*0.011,0.2895-i*0.0022,-0.2440,0.00035],[s*0.034,0.2920-i*0.0060,-0.2500,0.00028],[s*0.058,0.2870-i*0.0085,-0.2420,0.00012]],{seg:3,color:rgb(0xd8d2c6),cap0:false,cap1:false});bind(g,'head')}}
  {const T=F.tail,N=hi?14:4,st=[];for(let i=0;i<=N;i++){const t=i/N,k=t<0.5?0:1,u=t<0.5?t*2:t*2-1;st.push([0,lerp(T[k][1],T[k+1][1],u)-0.006*Math.sin(t*Math.PI),lerp(T[k][2],T[k+1][2],u)-0.012*(1-t),0.0128*(1-0.35*t)*(i===N?0.5:1),undefined,paint(hi&&(i%3===0||i>N-3)?0.9:0.15,0,0.5)])}
    const from=g.count;loft(g,st,{seg:hi?8:3,color:paint(0.3),round:0.8});furred(g,from,HD);bind(g,q=>q[2]<0.195?['body','tail1',ss(0.190,0.162,q[2])]:['tail1','tail2',ss(0.325,0.275,q[2])])}
  return p.done('cat');
}

/* ---------- the Attarian skotter: a leathery cousin of the woolly one, 1.5 m at the shoulder, with one great horn ---------- */
export function* skotter(p,r,lod){
  const hi=!lod,F=FRAMES.skotter,EYE=[0.175,0.900,-1.600],R=0.026,hide=rgb(0x5d5148),pale=rgb(0x8d7c69),mud=rgb(0x4a3526),dark=rgb(0x2b2420),horn=rgb(0x9b8a6e),tipc=rgb(0x2e251d),bristle=rgb(0x3a2415);
  const fore=limb(F,'fore',{mass:[[0.250,1.02,-0.58],[0.165,0.340,0.250]],r:[0.135,0.110,0.108,0.106],foot:[0.128,0.085,0.110],k:0.11}),hind=limb(F,'hind',{mass:[[0.225,1.00,0.68],[0.170,0.330,0.300],[0.265,0.80,0.55],[0.120,0.200,0.190]],r:[0.155,0.105,0.105,0.104],foot:[0.126,0.085,0.110],k:0.11});
  const legs=(x,y,z,e)=>e==='fore'?fore(x,y,z):hind(x,y,z);
  const trunk=(x,y,z)=>{let d=El(x,y,z,[0,0.96,0.12],[0.445,0.420,0.86]);d=smin(d,El(x,y,z,[0,1.24,-0.52],[0.230,0.250,0.360]),0.22);d=smin(d,El(x,y,z,[0,1.12,0.74],[0.330,0.310,0.400]),0.18);d=smin(d,El(x,y,z,[0,0.95,-0.66],[0.315,0.360,0.300]),0.16);d=smin(d,Co(x*0.95,y,z,[0,1.09,-0.76],[0,0.98,-1.22],0.310,0.225),0.18);return smin(d,El(x,y,z,[0,0.70,-0.86],[0.090,0.180,0.240]),0.13)};
  const face=(x,y,z)=>{const a=Math.abs(x);let d=El(x,y,z,[0,0.98,-1.36],[0.190,0.205,0.250]);d=smin(d,Co(x*0.95,y,z,[0,0.92,-1.50],[0,0.690,-1.92],0.165,0.112),0.11);d=smin(d,El(x,y,z,[0,0.640,-1.95],[0.140,0.090,0.105]),0.06);d=smin(d,El(x,y,z,[0,0.585,-1.82],[0.092,0.055,0.150]),0.05);d=smin(d,El(a,y,z,[0.115,0.84,-1.48],[0.085,0.140,0.150]),0.08);
    d=smin(d,El(a,y,z,[0.140,0.955,-1.605],[0.060,0.032,0.080]),0.04);d=smin(d,El(x,y,z,[0,0.800,-1.945],[0.095,0.070,0.100]),0.05);d=smax(d,-El(a,y,z,[0.090,0.690,-2.040],[0.022,0.026,0.036]),0.016);return smax(d,-Co(a,y,z,[0,0.598,-2.07],[0.135,0.640,-1.78],0.006,0.006),0.010)};
  // folds of hide: behind the shoulder, before the haunch, round the neck, and a fine net of cracks
  const fold=(v,w)=>Math.exp(-((v/w)**2)),armor=(x,y,z)=>{const a=Math.abs(x),n=noise(x*4,y*4,z*4)*0.05;return 0.030*fold(z+0.20-(y-0.9)*0.24+n,0.028)*ss(0.52,0.66,y)+0.028*fold(z-0.42+(y-0.9)*0.20+n,0.026)*ss(0.56,0.70,y)+0.022*fold(z+0.96-(y-1)*0.20+n,0.024)+0.018*fold(z+1.10-(y-1)*0.30+n,0.022)+0.016*fold(y-0.66-0.05*Math.sin(z*7),0.022)*ss(0.2,0.3,a)+(noise(x*13,y*13,z*13)-0.5)*0.014};
  EYE[0]=(hit(face,[0.5,EYE[1],EYE[2]],[-1,0,0],0.5)||[0.175])[0]-0.009;
  const g=bodyAt(p,F,[0.125,1.140,-1.335],EYE),shape=(x,y,z)=>{let d=trunk(x,y,z);for(const e of ['fore','hind'])d=smin(d,legs(x,y,z,e),0.09);return smin(d,face(x,y,z),0.10)+armor(x,y,z)*ss(0.10,0.25,y)*ss(-1.75,-1.45,z)};
  const look=q=>{const [x,y,z]=q,n=noise(x*7,y*7,z*7),m=noise(x*2.1,y*2.1,z*2.1),net=Math.min(1,Math.abs(noise(x*31,y*31,z*31)-0.5)*7);let c=mix(hide,pale,ss(0.42,0.8,m)*0.6+ss(1.3,1.6,y)*0.2);c=mix(c,mud,ss(0.62,0.30,y)*0.55*(0.6+0.8*n));c=mix(c,dark,ss(0.045,0.022,Math.hypot(Math.abs(x)-EYE[0],y-EYE[1],(z-EYE[2])*0.8))*0.7);return [tone(c,(0.72+0.48*n)*(0.80+0.20*net)),0.12,SKIN]};
  yield*skin(g,'skotter'+lod,(x,y,z)=>smax(shape(x,y,z),0.022-y,0.012),[-0.62,0,-2.10,0.62,1.62,1.26],hi?0.0265:0.080,hi?9800:560,look,null,0.20);
  const mine=skinner(F,legs,(x,y,z)=>Math.min(trunk(x,y,z),face(x,y,z)),{soft:0.075,inner:0.15,mouth:q=>q[2]<-1.68&&q[1]<0.608+Math.max(0,q[2]+2.07)*0.11&&q[1]>0.42});bind(g,mine);yield;
  // three broad nails to a foot
  for(const [sd,end] of LEGS){const s=sd==='L'?-1:1,T=F[end][4];if(hi)for(const k of [-1,0,1]){const a=k*0.72,x=s*T[0]+Math.sin(a)*0.112,z=T[2]+0.105-Math.cos(a)*0.128;ball(g,[x,0.040,z],[0.040,0.044,0.026],tone(rgb(0x7d6f5e),0.8+0.3*r()),{seg:8,rings:5})}else loft(g,[[s*T[0],0.002,T[2]+0.10,0.13,0.13],[s*T[0],0.05,T[2]+0.10,0.125,0.125]],{seg:5,color:dark});bind(g,boneOf(sd,end,3))}
  // the great horn, up and back from the snout, and a stub behind it
  const ringed=(i,n)=>tone(mix(horn,tipc,ss(n*0.35,n,i)),i&1?0.82:1.1);
  {const N=hi?20:5,st=[];for(let i=0;i<=N;i++){const t=i/N;st.push([0,0.845+0.70*t-0.10*t*t,-1.945-0.30*Math.sin(t*1.9)+0.20*t*t,lerp(0.092,0.010,Math.pow(t,0.72))*(1+(hi&&i&1?0.035:0)),lerp(0.120,0.010,Math.pow(t,0.72)),ringed(i,N)])}loft(g,st,{seg:hi?13:5,round:0.8})}
  {const N=hi?8:2,st=[];for(let i=0;i<=N;i++){const t=i/N;st.push([0,1.030+0.17*t,-1.705-0.045*t,lerp(0.062,0.012,t),lerp(0.078,0.012,t),ringed(i,N)])}loft(g,st,{seg:hi?10:4,round:0.8})}bind(g,'head');
  for(const s of [-1,1]){const n=s<0?'L':'R',E=p.frame.ear;eyeball(g,s,EYE,R,rgb(0x2c180a),hi);bind(g,'head');if(hi){lid(g,s,EYE,R,tone(hide,0.8),dark);bind(g,'lid'+n)}
    // ears: upright trumpets with a brush at the tip
    const rows=[],m=hi?6:2;for(let i=0;i<=m;i++){const t=i/m,w=0.062*Math.pow(Math.sin(Math.PI*Math.min(0.96,0.24+t*0.72)),0.8),row=[];for(let j=0;j<=6;j++){const a=(j/6-0.5)*3.6;row.push([s*(E[0]+0.070*t)+Math.sin(a)*w,E[1]+0.180*t,E[2]+0.020*t+(1-Math.cos(a))*-w*0.7+0.030])}rows.push(row)}
    sheet(g,rows,(u,v,k)=>k<0?tone(rgb(0x6d4d40),0.8):hide,{thick:0.006});if(hi)for(let i=0;i<9;i++){const a=(i/8-0.5)*2.6;hair(g,[s*(E[0]+0.070)+Math.sin(a)*0.022,E[1]+0.165,E[2]+0.030],[Math.sin(a),0.3,-0.4],[Math.sin(a)*0.4+s*0.1,1,0],0.070+r()*0.03,0.030,bristle,tone(bristle,1.6),{fall:0.1,strands:200})}bind(g,'ear'+n)}
  // a thin crest of bristles along the neck and back, all the hair it has; and the tail's brush
  if(hi){for(let i=0;i<60;i++){const z=-1.15+r()*1.05,x=(r()-0.5)*0.10,q=hit(shape,[x,2.0,z],[0,-1,0],1.2);if(q)hair(g,add(q,[0,-0.01,0]),[x*5,1,0.2],[x*5,0.75,0.55],0.085+r()*0.05,0.055,bristle,tone(bristle,1.5),{fall:0.7,strands:130})}bind(g,mine)}
  {const T=F.tail;loft(g,[[...T[0],0.055],[lerp(0,0,0.5),1.08,1.225,0.036],[...T[1],0.028],[...T[2],0.016]],{seg:hi?8:3,color:tone(hide,0.8)});bind(g,q=>q[1]>1.0?['body','tail1',ss(1.14,1.26,q[1])]:['tail1','tail2',ss(0.82,1.02,q[1])]);for(let i=0;i<(hi?14:2);i++){const a=r()*TAU,d=[Math.cos(a),0,Math.sin(a)];hair(g,add([0,0.76-r()*0.08,1.268],d,0.010),d,[d[0]*0.3,-1,d[2]*0.3],0.22+r()*0.06,hi?0.05:0.11,bristle,tone(bristle,1.5),{fall:0.1,rows:2})}bind(g,'tail2')}
  return p.done('skotter');
}

/* ---------- the climbers of the woods: built clinging to a trunk whose bark is at z=0, head up, belly to it ---------- */
const CLIMBER={
  // hairless, pink, wrinkled all over, broad in the face, 0.66 m
  flomgogem:{h:1,arm:[[0.100,0.385,0.120],[0.178,0.345,0.045],[0.150,0.440,-0.045]],leg:[[0.082,0.150,0.150],[0.175,0.205,0.050],[0.135,0.060,-0.030]],ra:[0.046,0.036,0.027],rl:[0.062,0.046,0.030],head:[0,0.545,0.115]},
  // fluffy, with ears as wide as its head and arms too short for it, 0.56 m
  treeosk:{h:0.9,arm:[[0.098,0.350,0.105],[0.142,0.330,0.050],[0.128,0.365,-0.015]],leg:[[0.080,0.130,0.140],[0.160,0.175,0.055],[0.128,0.050,-0.020]],ra:[0.048,0.042,0.034],rl:[0.064,0.050,0.034],head:[0,0.480,0.110]},
};
function* climber(kind,p,r,lod){
  const hi=!lod,K=CLIMBER[kind],bald=kind==='flomgogem',H=K.head,pink=rgb(0xc98078),rose=rgb(0xa8574f),pale=rgb(0xdfaa9b),coat=rgb(0x6b5a4a),cream=rgb(0xc9b694),umber=rgb(0x37291f),black=[0.012,0.010,0.010];
  // wrinkles: rings of slack skin that wander
  const wrinkle=(x,y,z,k)=>bald?k*(Math.pow(0.5+0.5*Math.sin(y*150+Math.sin(x*17+z*9)*1.6+noise(x*14,y*9,z*14)*5),2)-0.5)*0.0105+(noise(x*34,y*34,z*34)-0.5)*0.004*k:(noise(x*30,y*14,z*30)-0.5)*0.016*k;
  const skinned=(q,dark=0)=>{const [x,y,z]=q,n=noise(x*24,y*24,z*24),m=noise(x*7+3,y*7,z*7);if(!bald){const c=mix(mix(coat,umber,ss(0.55,0.8,m)*0.5+dark),cream,ss(0.12,0.03,z)*0.5);return tone(c,0.7+0.6*n)}
    const w=Math.pow(0.5+0.5*Math.sin(y*150+Math.sin(x*17+z*9)*1.6+noise(x*14,y*9,z*14)*5),2);return tone(mix(mix(pink,pale,m*0.8),rose,(1-w)*0.62+dark),0.82+0.3*n)};
  const MATS=bald?[SKIN,0.30]:[FUR,-1],body=p('body',[0,0.13,0.17]);
  const torso=(x,y,z)=>{const s=K.h;let d=El(x,y,z,[0,0.225*s,0.165],[0.128,0.135*s,0.112]);d=smin(d,El(x,y,z,[0,0.365*s,0.135],[0.108,0.125*s,0.092]),0.06);d=smin(d,Co(x,y,z,[0,0.40*s,0.125],[0,H[1]-0.05,H[2]],0.075,0.070),0.05);
    for(const [L,R,k] of [[K.arm,K.ra,0.03],[K.leg,K.rl,0.04]])d=smin(d,El(Math.abs(x),y,z,L[0],[R[0]*1.15,R[0]*1.3,R[0]*1.15]),k);return d+wrinkle(x,y,z,1)};
  yield*skin(body,kind+'-body'+lod,torso,[-0.20,-0.02,0.0,0.20,H[1]+0.04,0.31],hi?0.0088:0.030,hi?4200:150,q=>[skinned(q),MATS[1],MATS[0]],q=>-q[1],0.05);
  yield;
  const head=p('head',[0,H[1]-0.055,H[2]+0.015],'body'),k=bald?1:0.9,face=(x,y,z)=>{const a=Math.abs(x),Y=y-H[1],Z=z-H[2];let d=El(x,Y,Z,[0,0.012,0.004],[0.120*k,0.098*k,0.098*k]);d=smin(d,El(a,Y,Z,[0.062*k,-0.030,-0.036],[0.052*k,0.046*k,0.052*k]),0.04);d=smin(d,El(x,Y,Z,[0,-0.028,-0.075],[bald?0.052:0.034,0.040,bald?0.045:0.060]),0.035);
    d=smin(d,El(x,Y,Z,[0,0.000,-0.108*(bald?1:1.12)],[bald?0.027:0.019,bald?0.036:0.016,0.017]),0.012);d=smin(d,El(a,Y,Z,[0.046*k,0.034,-0.076],[0.024,0.011,0.018]),0.016);d=smax(d,-El(a,Y,Z,[bald?0.013:0.009,-0.018,-0.128],[0.0055,0.0045,0.012]),0.004);
    d=smax(d,-Co(a,Y,Z,[0,-0.052,-0.122],[0.050,-0.036,-0.082],0.0028,0.0026),0.004);return d+wrinkle(x,y,z,0.62*ss(-0.105,-0.055,Z))};
  const look=q=>{const Y=q[1]-H[1],Z=q[2]-H[2],a=Math.abs(q[0]),nose=ss(-0.101,-0.110,Z)*ss(-0.030,-0.018,Y)*ss(0.040,0.030,Y)*ss(bald?0.032:0.022,bald?0.024:0.016,a);if(nose>0.5)return [bald?tone(rose,0.55):black,bald?0.45:0,bald?SKIN:PAINT];const eye=ss(0.034,0.018,Math.hypot(a-0.047*k,Y-0.014,(Z+0.088)*0.6));let c=skinned(q,eye*0.5);if(!bald)c=mix(c,cream,ss(0.01,-0.03,Y)*ss(-0.03,-0.06,Z)*0.9);return [c,MATS[1],MATS[0]]};
  yield*skin(head,kind+'-head'+lod,face,[-0.15,H[1]-0.13,H[2]-0.145,0.15,H[1]+0.13,H[2]+0.125],hi?0.0062:0.026,hi?4600:150,look,q=>-q[1],0.035);
  yield;
  for(const s of [-1,1]){const x=0.047*k,e=hit(face,[s*x,H[1]+0.014,H[2]-0.3],[0,0,1],0.4)||[s*x,0,H[2]-0.09],E=[x,H[1]+0.014,e[2]+0.0058],R=bald?0.0115:0.0125;
    ball(head,[s*E[0],E[1],E[2]],[R,R,R],black,{seg:hi?10:4,rings:hi?7:3,mat:GLASS});const L=p('lid'+(s<0?'L':'R'),[s*E[0],E[1],E[2]],'head');if(hi){const rows=[];for(let i=0;i<=4;i++){const a=lerp(0.25,1.75,i/4),row=[];for(let j=0;j<=6;j++){const b=lerp(-1.4,1.4,j/6);row.push([s*E[0]+Math.sin(b)*R*1.15,E[1]+Math.sin(a)*R*1.12,E[2]-Math.cos(a)*Math.cos(b)*R*1.12])}rows.push(row)}sheet(L,rows,bald?rose:umber,{mat:SKIN,thick:0.0008})}
    // ears
    const n=s<0?'L':'R',B=[s*(bald?0.098:0.086),H[1]+(bald?0.052:0.060),H[2]+0.010],ear=p('ear'+n,B,'head'),W=bald?0.040:0.098,rows=[],m=hi?7:3,J=hi?8:4;
    for(let i=0;i<=m;i++){const t=i/m,w=W*Math.pow(Math.sin(Math.PI*Math.min(0.985,0.12+t*0.86)),0.62),row=[];for(let j=0;j<=J;j++){const v=(j/J-0.5)*2,c=bald?0.007*Math.sin(v*9+t*7)*t:0.006*Math.sin(v*5)*t;row.push([B[0]+s*(W*1.5*t*0.86+v*w*0.30),B[1]+W*1.5*t*0.52+v*w*0.95*(s>0?-1:1)*(s>0?-1:1),B[2]-0.012+0.020*t+(1-v*v)*0.022*(bald?1:1.3)+c])}rows.push(s>0?row:row.reverse())}
    const f=ear.count;sheet(ear,rows,(u,v,q)=>q<0?(bald?tone(rose,0.95):tone(cream,0.95)):(bald?pink:coat),{mat:SKIN,par:0.2,thick:0.0035});if(!bald){furred(ear,f,-1);
      if(hi)for(let i=0;i<96;i++){const t=0.12+0.86*r(),v=i%3?(i&1?1:-1)*(0.80+0.18*r()):(r()-0.5)*1.3,w=W*Math.pow(Math.sin(Math.PI*Math.min(0.985,0.12+t*0.86)),0.62),edge=Math.abs(v)>0.75||t>0.86,c=[B[0]+s*W*0.60,B[1]+W*0.38,B[2]],q=[B[0]+s*(W*1.5*t*0.86+v*w*0.30),B[1]+W*1.5*t*0.52+v*w*0.95,B[2]-0.012+0.020*t+(1-v*v)*0.028],out=unit(add(dif(q,c),[0,0,edge?0:(i&1?0.06:-0.06)]));
          hair(ear,add(q,out,-0.012),[0,0,i&1?1:-1],out,W*(0.40+r()*0.28),0.044,mix(coat,cream,r()*0.5),mix(cream,coat,r()*0.4),{fall:0.30,strands:260,par:LOCKS})}}
    yield;
    // limbs: two lengths and a hand with long fingers round the trunk
    for(const [J_,R_,a,b] of [[K.arm,K.ra,'arm','hand'],[K.leg,K.rl,'leg','foot']]){const A=[s*J_[0][0],J_[0][1],J_[0][2]],E2=[s*J_[1][0],J_[1][1],J_[1][2]],T=[s*J_[2][0],J_[2][1],J_[2][2]],up=p(a+n,A,'body'),lo=p(b+n,E2,a+n),st=(P0,P1,r0,r1,m)=>Array.from({length:m+1},(_,i)=>{const t=i/m,w=bald&&hi?1+0.07*Math.sin(i*2.6):1;return [lerp(P0[0],P1[0],t),lerp(P0[1],P1[1],t),lerp(P0[2],P1[2],t),lerp(r0,r1,t)*w]}),o={seg:hi?10:4,color:(i,an,q)=>skinned(q,(i&1)*(bald?0.25:0)),mat:MATS[0],par:MATS[1],round:0.9};
      loft(up,st(A,E2,R_[0],R_[1],hi?7:1),o);loft(lo,st(E2,T,R_[1],R_[2],hi?7:1),o);const d=unit(dif(T,E2)),fing=hi?4:0;ball(lo,T,[R_[2]*1.05,R_[2]*0.9,R_[2]*0.9],skinned(T,0.2),{seg:hi?8:4,rings:hi?6:3,mat:MATS[0],par:MATS[1]});
      for(let i=0;i<fing;i++){const u=(i-1.5)*0.013,q=[T[0]-s*0.004,T[1]+u,T[2]-0.006],l=bald?0.052:0.034;loft(lo,[[...q,0.0085],[q[0]-s*l*0.35,q[1]+u*0.5,q[2]-l*0.8,0.0072],[q[0]-s*l*0.95,q[1]+u*0.6,q[2]-l*1.25,0.0040]],{seg:6,color:bald?pale:umber,mat:SKIN,par:0.2})}
      if(!bald&&hi)for(let i=0;i<26;i++){const t=r(),q=add(A,dif(E2,A),t),an=r()*TAU,dd=unit([Math.cos(an),0.2,Math.sin(an)]);hair(up,add(q,dd,R_[0]*0.85),dd,[dd[0]*0.4,-1,dd[2]*0.5],0.060,0.036,skinned(q),mix(coat,cream,0.35),{fall:0.3,strands:260,par:LOCKS})}}
    yield}
  if(!bald&&hi){for(let i=0;i<150;i++){if(i%30===29)yield;const an=lerp(-0.5,Math.PI+0.5,r()),y=lerp(0.06,H[1]-0.04,r()),d=[Math.cos(an),0,Math.sin(an)],q=hit(torso,[d[0]*0.4,y,0.14+d[2]*0.4],[-d[0],0,-d[2]],0.5);if(q)hair(body,add(q,d,-0.006),d,[d[0]*0.55,-1,d[2]*0.55],0.075+r()*0.03,0.052,tone(skinned(q),0.9),mix(coat,cream,0.2+r()*0.35),{fall:0.25,strands:230,par:LOCKS})}
    for(let i=0;i<90;i++){const an=r()*TAU,e=lerp(-0.5,1.4,r()),d=unit([Math.cos(an)*Math.cos(e),Math.sin(e),Math.sin(an)*Math.cos(e)*0.8+0.35]);const q=hit(face,add(H,d,0.25),[-d[0],-d[1],-d[2]],0.3);if(q&&q[2]>H[2]-0.055)hair(head,add(q,d,-0.005),d,unit([d[0],d[1]*0.4-0.35,d[2]+0.35]),0.055+r()*0.02,0.042,tone(skinned(q),0.9),mix(coat,cream,0.2+r()*0.3),{fall:0.4,strands:240,par:LOCKS})}
    // the drop that never quite falls: what it bites with numbs a skotter
    ball(head,[0.012,H[1]-0.072,H[2]-0.108],[0.0045,0.0075,0.0045],[0.55,0.62,0.60],{seg:7,rings:5,mat:GLASS})}
  // the jaw, for whatever it has to say
  {const j=p('jaw',[0,H[1]-0.050,H[2]-0.040],'head');loft(j,[[0,H[1]-0.062,H[2]-0.045,0.045*k,0.018],[0,H[1]-0.064,H[2]-0.092,0.036*k,0.013],[0,H[1]-0.060,H[2]-0.112,0.016*k,0.007]],{seg:hi?9:4,color:bald?mix(pink,rose,0.3):cream,mat:MATS[0],par:bald?0.3:HIDE});if(hi)ball(j,[0,H[1]-0.053,H[2]-0.082],[0.030*k,0.004,0.028],[0.12,0.018,0.018],{seg:8,rings:4,mat:SKIN,par:0.3})}
  return p.done(kind);
}
export const flomgogem=(p,r,lod)=>climber('flomgogem',p,r,lod),treeosk=(p,r,lod)=>climber('treeosk',p,r,lod);

/* ---------- the vine bug: a butterfly that is a leaf when it shuts its wings, 0.15 m across; and its hive ---------- */
// a leaf as a grid: root at a, tip at b, w its half width; bent up toward the edges
function leaf(g,a,b,w,c,{fold=0.25,m=6,flip=false}={}){
  const d=dif(b,a),L=Math.hypot(...d),s=unit([-d[2],0,d[0]]),rows=[],vein=tone(c,1.9);for(let i=0;i<=m;i++){const t=i/m,k=w*Math.pow(Math.sin(Math.PI*Math.min(0.99,0.04+t*0.95)),0.75)*(1-0.25*t),row=[];for(let j=0;j<=4;j++){const v=(j/4-0.5)*2;row.push(add(add(add(a,d,t),s,v*k),[0,1,0],Math.abs(v)*k*fold+0.06*L*t*t))}rows.push(flip?row.reverse():row)}
  sheet(g,rows,(u,v)=>Math.abs(v-0.5)<0.05?vein:mix(tone(c,Math.abs(Math.sin(u*21+Math.abs(v-0.5)*9))>0.86?1.45:1),tone(c,0.55),ss(0.32,0.5,Math.abs(v-0.5))),{mat:LEAVES,thick:0.0006});
}
export function vinebug(p,r,lod){
  const hi=!lod,G1=[0.110,0.250,0.045],G2=[0.200,0.330,0.055],b=p('body',[0,0.012,0]),stem=rgb(0x4a3a1c);
  loft(b,[[0,0.013,-0.030,0.0035],[0,0.014,-0.016,0.0055],[0,0.013,0.004,0.0045],[0,0.011,0.030,0.0036],[0,0.010,0.046,0.0012]],{seg:hi?7:3,color:stem,mat:PAINT});
  if(hi)for(const s of [-1,1]){loft(b,[[s*0.002,0.015,-0.031,0.0006],[s*0.012,0.026,-0.052,0.0004],[s*0.020,0.027,-0.064,0.0009]],{seg:3,color:stem,mat:PAINT});for(const z of [-0.018,-0.008,0.002])loft(b,[[s*0.004,0.011,z,0.0007],[s*0.014,0.014,z,0.0006],[s*0.020,0.000,z+0.004,0.0004]],{seg:3,color:stem,mat:PAINT})}
  for(const s of [-1,1]){const w=p('wing'+(s<0?'L':'R'),[s*0.003,0.015,-0.004],'body');leaf(w,[s*0.004,0.015,-0.012],[s*0.078,0.017,-0.034],0.026,G1,{m:hi?6:2,flip:s>0});leaf(w,[s*0.004,0.0145,0.002],[s*0.058,0.016,0.036],0.022,G2,{m:hi?6:2,flip:s>0})}
  return p.done('vinebug');
}
export function vineHive({seed=1,lod=0}={}){
  const g=new Geo((seed*0.37)%1),r=mulberry32(seed*7919+3),hi=!lod,bark=rgb(0x5a4527),green=[0.105,0.215,0.040];g.low=!hi;
  // three strands plaited down the bark, frayed out at the ends
  for(let k=0;k<3;k++){const st=[],N=hi?26:5;for(let i=0;i<=N;i++){const t=i/N,a=t*9+k*TAU/3;st.push([Math.sin(a)*0.045*(1-t*0.4)+(k-1)*0.05*Math.pow(t,3),-0.02-1.45*t,0.045+Math.cos(a)*0.030,0.021*(1-t*0.55)])}loft(g,st,{seg:hi?7:3,color:(i)=>tone(bark,0.7+0.5*((i*7)%5)/5),mat:4})}
  // the swelling in the middle: cells under leaves laid like tiles
  const R=(y)=>0.045+0.120*Math.pow(Math.sin(Math.PI*clamp((-y-0.16)/0.95,0,1)),0.8);loft(g,Array.from({length:hi?11:3},(_,i)=>{const y=-0.16-0.95*i/(hi?10:2);return [0,y,0.05,R(y),R(y)*0.80]}),{seg:hi?14:6,color:rgb(0x3b2f18),mat:PAINT});
  const rows=hi?11:4,per=hi?9:4;for(let i=0;i<rows;i++)for(let j=0;j<per;j++){const y=-0.20-0.88*(i+0.2)/rows,a=lerp(-1.75,1.75,(j+(i&1)*0.5+r()*0.3)/(per-0.5)),q=R(y)+0.008,x=Math.sin(a)*q,z=0.05+Math.cos(a)*q*0.80,l=(hi?0.105:0.21)*(0.8+r()*0.5);
      if(hi&&r()<0.10){ball(g,[x,y,z],[0.014,0.018,0.010],[0.010,0.008,0.004],{seg:7,rings:4,mat:PAINT});continue}   // a way in
      const b=g.count;leaf(g,[0,0,0],[0,0.012,l],l*0.36,tone(r()<0.2?[0.24,0.26,0.05]:green,0.7+r()*0.7),{m:hi?4:2});
      // (laid flat it points along z: hung down the hive's side, its back outward)
      const c=Math.cos(a),s=Math.sin(a);for(let v=b;v<g.count;v++){for(const A of [g.p,g.n]){const X=A[v*3],Y=A[v*3+1],Z=A[v*3+2],o=Y+(A===g.p?Z*0.16:0);A[v*3]=X*c+o*s;A[v*3+1]=-Z;A[v*3+2]=-X*s+o*c}g.p[v*3]+=x;g.p[v*3+1]+=y;g.p[v*3+2]+=z}}
  if(hi)for(let i=0;i<14;i++){const t=0.6+r()*0.4,k=(r()*3|0)-1,x=k*0.05*Math.pow(t,3)+(r()-0.5)*0.05;leaf(g,[x,-1.45*t,0.05],[x+(r()-0.5)*0.12,-1.45*t-0.05,0.05+0.05+r()*0.04],0.024,tone(green,0.8+r()*0.7),{m:4})}
  return g.geometry();
}

/* ---------- motion ---------- */
// how low each of the walkers puts its head to the ground, how it lies and sits
// (the wild ones' too: aritor-fauna-wild.js)
export const BENDS={pig:{neck:-0.62,head:0.10,dip:-0.05,trot:0,run:-0.05,down:0.265},rabbit:{neck:-0.62,head:0.30,dip:-0.10,trot:0,run:-0.10,down:0.050},deer:{neck:-1.95,head:0.62,dip:-0.10,trot:0.05,run:-0.12,down:0.545},donkey:{neck:-1.62,head:0.85,dip:-0.08,trot:0,run:-0.12,down:0.50},goat:{neck:-1.86,head:0.42,dip:-0.10,trot:0.02,run:-0.10,down:0.405},dog:{neck:-1.35,head:0.45,dip:-0.10,trot:-0.10,run:-0.30,down:0.300},cat:{neck:-1.15,head:0.50,dip:-0.08,trot:-0.25,run:-0.45,down:0.140},skotter:{neck:-0.52,head:-0.02,dip:-0.03,trot:0,run:0,down:0.50}};
// sitting: how far it leans back, how far aft and how far down
const SIT={cat:[0.80,0.018,0.062],dog:[0.66,0.030,0.128],rabbit:[0.34,0.004,-0.014]};
// fallen on its left side: half its thickness, how far the neck and head hang to the ground, how far the legs are drawn up
const DEAD={goat:[0.150,0.16,0.20,1],pig:[0.180,0.08,0.10,0.8],deer:[0.150,0.15,0.16,1],rabbit:[0.050,0.20,0.22,1.4]},OVER=1.52;
function poseDead(kind,P){
  const F=FRAMES[kind],[half,neck,head,bent]=DEAD[kind],c=Math.cos(OVER),s=Math.sin(OVER),down=half-F.body[1];P.body={p:[0,down,0],r:[0,0,OVER]};
  for(const [side,end] of LEGS){
    // each leg hangs from the world, not from the trunk: it is carried round with it. The upper ones sag toward the ground
    const J=F[end][0],x=(side==='L'?-1:1)*J[0],y=J[1]-F.body[1],up=side==='R',k=end==='fore'?1:-1;P[boneOf(side,end,0)]={p:[x*c-y*s-x,half+x*s+y*c-J[1],0],r:[k*(up?-0.10:-0.34),0,OVER-(up?0.20:0.02)]};
    for(let i=1;i<4;i++)P[boneOf(side,end,i)]={r:[[0,0.30,-0.42,0.34][i]*k*bent*(up?1.25:0.7),0,0]};
  }
  P.neck={r:[kind==='deer'||kind==='goat'?-0.32:-0.06,neck,0]};P.head={r:[0.12,head,0]};P.jaw={r:[-0.10,0,0]};P.tail1={r:[-0.1,0.25,0]};P.tail2={r:[0,0.2,0]};P.earL={r:[0,0.1,0.1]};P.earR={r:[0,-0.1,0.25]};P.wool={};P.lidL={r:[0,0,0.85]};P.lidR={r:[0,0,-0.85]};
}
const _h=[0,0,0],_b={y:0,z:0,a:0};
export function poseWalker(kind,P,t,state){
  const F=FRAMES[kind],q=GAITS[kind][state],G=BENDS[kind],B=_b,small=kind==='cat'||kind==='dog'||kind==='rabbit',heavy=kind==='skotter';
  if(state==='dead')return poseDead(kind,P);
  if(q){
    const a=t*TAU,run=state==='canter'||q.hop,two=run?1:2;trunkAt(kind,state,t,B);P.body={p:[0,B.y,B.z],r:[B.a,q.roll*0.35*Math.sin(a),q.roll*Math.sin(a+0.5)]};
    for(const [s,end] of LEGS)stand(P,F,s,end,hoofAt(q,t-q.at[end+s],_h),B);
    const nod=q.nod*Math.sin(two*a+(state==='canter'?2.2:0.6));P.neck={r:[nod*0.6-B.a*0.8+(state==='canter'?G.run:state==='trot'?G.trot:kind==='cat'?-0.22:-0.06),0.02*Math.sin(a),0]};P.head={r:[-nod*0.5-P.neck.r[0]*0.55,0,0.015*Math.sin(a)]};
    P.tail1={r:[(kind==='cat'?-0.20:kind==='dog'?-0.05:0.05)+0.05*Math.sin(two*a+1)+(state==='canter'?-0.25:0),(small?0.16:0.05)*Math.sin(a*(kind==='dog'?2:1)+0.6),0.06*Math.sin(a)]};P.tail2={r:[(kind==='cat'?-0.30:0.06)+0.05*Math.sin(two*a),(small?0.22:0.05)*Math.sin(a*(kind==='dog'?2:1)-0.3),0]};
    P.wool={};P.jaw=kind==='dog'&&state!=='walk'?{r:[-0.16,0,0]}:{};const flap=kind==='dog'||kind==='goat'?0.12*Math.sin(two*a+1.8):0;P.earL={r:[0,0.10,flap]};P.earR={r:[0,-0.10,-flap]};
  }else{
    const g=state==='graze'?1:0,sit=state==='sit'?1:0,lie=state==='lie'?1:0,breath=Math.sin(t*(small?2.4:1.5))*(small?0.0022:0.003);
    B.a=G.dip*g+(sit?SIT[kind][0]:0);B.z=sit?SIT[kind][1]:0;B.y=breath-(small?0.003:0.008)-(sit?SIT[kind][2]:0)-lie*G.down;
    const rest=lie||sit?0.5:0.5+0.5*Math.tanh(4*Math.sin(t*0.131+0.8));P.body={p:[0,B.y,B.z],r:[B.a,0,0.012*(rest-0.5)+(lie&&!small?0.06:0)]};const U=F.fore[1][1];
    for(const [s,end] of LEGS){_h[0]=_h[1]=_h[2]=0;
      if(lie){// the legs folded under: forelegs along the ground before it (a goat's and a skotter's turned under the breast), hind ones drawn up beside it
        if(end==='fore'){_h[0]=small?-U*0.62:U*0.06;_h[2]=small?0.10:1.2;_h[1]=small?0:U*0.02}else{_h[0]=-U*0.62;_h[2]=0.05}}
      else if(sit){if(end==='hind')_h[0]=-U*0.30;else _h[0]=U*0.16}
      else if(end==='hind'){const k=s==='L'?rest:1-rest,u=ss(0.35,0.95,k)*(small?0.4:1);_h[0]=-U*0.13*u;_h[2]=0.55*u}
      stand(P,F,s,end,_h,B,lie&&end==='hind'?U*0.12:0)}
    const turn=sway(t,small?0.42:0.20,small?0.42:0.29)*(1-g),look=turn*(blink(t,0.21,0.3,0.3,0)?1:0.7),chew=(kind==='goat'||heavy)?Math.max(0,Math.sin(t*0.4+(g?1.5:0)))*(lie?1:0.8):0;
    P.neck={r:[G.neck*g-B.a*0.72+0.012*Math.sin(t*1.3)+(lie&&small?-0.18:0),look*0.6,0]};P.head={r:[G.head*g-(sit?B.a*0.30:0)+(lie&&small?0.12:0)+(kind==='dog'&&g?0.05*Math.sin(t*9):0),look*0.7,sway(t,small?0.10:0.03,0.6)]};
    P.jaw={r:[-(g?0.09*Math.max(0,Math.sin(t*6.8)):chew*0.09*Math.max(0,Math.sin(t*5.6)))-(kind==='dog'&&!g?0.13*ss(-0.2,0.4,Math.sin(t*0.33))*(0.75+0.25*Math.sin(t*13)):0),0,chew*0.05*Math.sin(t*5.6+1)]};
    if(kind==='dog'){const wag=ss(0.1,0.6,Math.sin(t*0.45));P.tail1={r:[sit||lie?0.55-B.a*0.2:0,0.45*wag*Math.sin(t*11),0]};P.tail2={r:[sit||lie?0.10:0,0.50*wag*Math.sin(t*11-0.7),0]}}
    else if(kind==='cat'){P.tail1={r:[sit?-0.62:lie?0.10:-0.25+0.12*Math.sin(t*0.6),sit||lie?0.75:0.20*Math.sin(t*0.8),0]};P.tail2={r:[sit?-0.12:lie?0.05:-0.35+0.15*Math.sin(t*0.6-1),(sit||lie?0.95:0.10)+0.22*Math.sin(t*0.9)*ss(0.2,0.8,Math.sin(t*0.31)),0]}}
    else{const sw=Math.pow(Math.max(0,Math.sin(t*0.62)),3)*Math.sin(t*(kind==='goat'?19:5.2));P.tail1={r:[kind==='rabbit'?-0.1:0.02,(kind==='goat'?0.5:0)*sw,0.35*sw]};P.tail2={r:[0.02,(kind==='goat'?0.3:0)*sw,0.45*sw]}}
    P.wool={};const fl=blink(t,0.21,0.2,0.07,0)?0:Math.sin(t*22)*0.35,fr=blink(t,0.17,0.7,0.06,0)?0:Math.sin(t*24)*0.35;P.earL={r:[0,0.12+fl*0.6,fl*0.4]};P.earR={r:[0,-0.12-fr*0.6,-fr*0.4]};
  }
  const drowsy=state==='lie'?ss(-0.3,0.3,Math.sin(t*0.17)):0,shut=Math.max(drowsy,blink(t,q?1:0.27,0.31,q?0.06:0.045,0)?0:1);P.lidL={r:[0,0,shut]};P.lidR={r:[0,0,-shut]};
}
function poseClimber(P,t,speed,state,kind){
  const br=Math.sin(t*1.7),call=state==='call'?ss(0,0.12,(t*0.22)%1)*ss(0.72,0.55,(t*0.22)%1):0,sleep=state==='sleep'?1:0,a=t*TAU;P.body={s:[1+0.010*br+0.05*call,1+0.006*br,1+0.016*br+0.07*call],p:[0,0,0]};
  P.head=sleep?{r:[-0.34+0.012*br,0.25,0.32],p:[0,-0.012,-0.006]}:{r:[0.05+0.95*call+0.05*sway(t,1,0.5),(sway(t,1.05,0.23)+sway(t,0.2,0.9))*(1-call),0.12*sway(t,1,0.31)]};
  P.jaw={r:[call*(0.55+0.05*Math.sin(t*31)),0,0]};const twitch=blink(t,0.23,0.1,0.06,0)?0:Math.sin(t*26)*0.18;P.earL={r:[0,0.1*call,twitch+0.10*sleep]};P.earR={r:[0,-0.1*call,-twitch*0.5-0.10*sleep]};
  const shut=sleep||!blink(t,0.25,0.4,0.05,0)?0:-1.15;P.lidL={r:[shut,0,0]};P.lidR={r:[shut,0,0]};
  if(state==='climb')for(const [n,s] of [['L',0],['R',Math.PI]]){const f=Math.sin(a+s),h=Math.sin(a+s+Math.PI);P['arm'+n]={p:[0,0.050*f,0],r:[0.45*f,0,0]};P['leg'+n]={p:[0,0.045*h,0],r:[0.40*h,0,0]};P.head={r:[0.25,0,0]};P.body.p=[0,0,0.012*Math.sin(a*2)];P.body.r=[0,0,0.07*Math.sin(a)]}
  else if(kind==='treeosk'&&!sleep){const w=ss(0.6,0.9,Math.sin(t*0.37));P.armR={r:[0.25*w*Math.sin(t*7),0,0.5*w]}}   // a short arm reached out, and drawn back
}
function poseBug(P,t,speed,state){
  if(state==='fly'){const a=t*TAU,f=Math.sin(a);P.body={p:[0,-0.012*f,0],r:[0.25,0,0]};P.wingL={r:[0,0,-(0.35+0.95*f)]};P.wingR={r:[0,0,0.35+0.95*f]};return}
  const open=state==='bask'?0.5+0.5*Math.sin(t*0.9):0,w=lerp(1.46,0.12,open);P.body={};P.wingL={r:[0,0,-w]};P.wingR={r:[0,0,w]};
}
export const FAUNA={goat,dog,cat,skotter,flomgogem,treeosk,vinebug};
export const FAUNA_POSE={...Object.fromEntries(['goat','dog','cat','skotter'].map(k=>[k,(P,t,speed,state)=>poseWalker(k,P,t,state==='walk'&&speed<=0?'idle':state||(speed>0?'walk':'idle'))])),
  vinebug:(P,t,speed,state)=>poseBug(P,t,speed,state||(speed>0?'fly':'bask')),
  flomgogem:(P,t,speed,state)=>poseClimber(P,t,speed,state||'cling','flomgogem'),treeosk:(P,t,speed,state)=>poseClimber(P,t,speed,state||'cling','treeosk')};
