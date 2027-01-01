// More of Setil's animals, made as aritor-fauna.js makes the first ones: the pig, the rabbit, the red deer (a stag has antlers) and the donkey on
// the bones of aritor-beasts.js, and the small wild dragon, no bigger than an eagle, on bones of its own. Kinds of aritor-life.js:
// lifeParts(kind,{seed,lod,coat}); coat null leaves the color to each instance (PELTS, aritor-beasts.js).
//   deer   {antlers}   a stag
//   poses: pig, deer, donkey 'walk' | 'trot' | 'canter' | 'idle' | 'graze' | 'lie'; rabbit 'walk' (it hops) | 'canter' | 'idle' | 'graze' | 'sit' | 'lie'; every one 'dead'
//          dragon 'fly' (t: a beat) | 'glide' | 'perch' | 'preen' | 'call' | 'sleep'
import {TAU,clamp,lerp,smoothstep as ss} from '../lib/math.js';
import {sway,blink} from '../lib/anim.js';
import {smin,smax,noise} from '../sculpt.js';
import {loft,ball,sheet,hit,mix,tone,rgb,add,unit,dif} from './aritor-life.js';
import {FRAMES,LEGS,PELTLOCKS,PELTHIDE,PELTSKIN,boneOf,peltColor,bind,skinner,skin,hair,eyeball,lid,El,Co} from './aritor-beasts.js';
import {limb,furred,bodyAt,poseWalker} from './aritor-fauna.js';

const SKIN=14,PAINT=15,FUR=19,HIDE=-0.5,LOCKS=1;
const painter=coat=>{const own=coat===null;return {own,paint:(pt,wh=0,sh=0.5)=>own?[pt,wh,sh]:peltColor(coat,[pt,wh,sh]),LK:own?PELTLOCKS:LOCKS,HD:own?PELTHIDE:HIDE}};

// A four-footed body from what sets it apart: o = {eye,R,iris,ear, trunk,face (fields), fore,hind (limb()'s), look(q) -> [points,white,shade] or a
// finished [color,par,material], extra(x,y,z) laid on the whole, bounds, cell,tris: [near,far], k: how softly legs and head join, split (the height
// where the map of the fur turns), reach, skinOf: skinner()'s, ears(s,E) -> rows of points}
function* quad(kind,p,lod,F,Q,o){
  const hi=!lod,{paint,HD}=Q,fore=limb(F,'fore',o.fore),hind=limb(F,'hind',o.hind),legs=(x,y,z,e)=>e==='fore'?fore(x,y,z):hind(x,y,z),face=o.face,E=o.eye,side=o.gaze||[-1,0,0];
  E[0]=(hit(face,[E[0]*4,E[1],E[2]-side[2]*E[0]*4],side,E[0]*8)||[E[0]])[0]-o.R*(o.sunk??0.36);
  const g=bodyAt(p,F,o.ear,E),shape=(x,y,z)=>{let d=o.trunk(x,y,z);for(const e of ['fore','hind'])d=smin(d,legs(x,y,z,e),o.k);return smin(d,face(x,y,z),o.k*0.7)+(o.extra?o.extra(x,y,z):0)};
  yield*skin(g,kind+lod,(x,y,z)=>smax(shape(x,y,z),(o.floor??0.002)-y,0.003),o.bounds,hi?o.cell[0]:o.cell[1],hi?o.tris[0]:o.tris[1],q=>{const c=o.look(q);return c.length===3&&typeof c[0]==='number'?[paint(...c),HD,FUR]:c},q=>q[1]<o.split?-q[1]:q[2]*0.8-q[1]*0.4,o.reach);
  const mine=skinner(F,legs,(x,y,z)=>Math.min(o.trunk(x,y,z),face(x,y,z)),o.skinOf);bind(g,mine);yield;
  for(const s of [-1,1]){const n=s<0?'L':'R';eyeball(g,s,E,o.R,o.iris,hi);bind(g,'head');if(hi){const from=g.count;lid(g,s,E,o.R,paint(0.3),paint(1,0,0.25));furred(g,from,HD);bind(g,'lid'+n)}
    const from=g.count;sheet(g,o.ears(s,p.frame.ear,hi?7:3),(u,v,k)=>(k>0)===(s>0)?paint(0.05,0.2,0.60):paint(o.earPt??0.5,0,0.40),{thick:o.thin});furred(g,from,HD);bind(g,'ear'+n)}
  return {g,shape,mine,legs};
}
// hooves in pairs of toes, set on whatever foot the frame gives
const toes=(g,hi,F,s,w,l,h,color)=>{for(const [sd,end] of LEGS){const k_=sd==='L'?-1:1,T=F[end][4];for(const k of hi?[-1,1]:[0]){const x=k_*T[0]+k*w*0.56,z=T[2]+l*0.9,q=k?w*0.56:w;loft(g,[[x,0.0005,z,q*1.08,l],[x,h*0.4,z+l*0.06,q*1.02,l*0.94],[x,h,z+l*0.32,q*0.84,l*0.72]],{seg:hi?8:4,color,round:0.1})}bind(g,boneOf(sd,end,3))}};
// a pointed ear: from its root out along `d`, w wide at its broadest, cupped forward
const pointed=(d,w,cup=0.9,peak=0.35)=>(s,E,m)=>{const rows=[];for(let i=0;i<=m;i++){const t=i/m,k=w*Math.pow(Math.sin(Math.PI*Math.min(0.985,peak*0.5+t*(1-peak*0.5))),0.8),row=[];for(let j=0;j<=4;j++){const a=(j/4-0.5)*2.3;row.push([s*(E[0]+d[0]*t)+Math.sin(a)*k*(1-Math.abs(d[0])*2),E[1]+d[1]*t+(Math.abs(d[0])>0.06?Math.sin(a)*k*s*0.6:0),E[2]+d[2]*t+(1-Math.cos(a))*-k*cup+k*0.3])}rows.push(row)}return rows};

/* ---------- the pig of the farmyards, 0.62 m at the shoulder ---------- */
export function* pig(p,r,lod,{coat=null}={}){
  const hi=!lod,F=FRAMES.pig,Q=painter(coat),{paint,LK,HD}=Q;
  const trunk=(x,y,z)=>{let d=El(x,y,z,[0,0.415,0.06],[0.185,0.200,0.385]);d=smin(d,El(x,y,z,[0,0.445,-0.25],[0.155,0.185,0.200]),0.08);d=smin(d,El(x,y,z,[0,0.450,0.30],[0.158,0.170,0.205]),0.08);d=smin(d,Co(x*1.05,y,z,[0,0.475,-0.34],[0,0.490,-0.50],0.150,0.118),0.07);return smin(d,El(x,y,z,[0,0.335,-0.40],[0.090,0.085,0.140]),0.07)};
  const face=(x,y,z)=>{const a=Math.abs(x);let d=El(x,y,z,[0,0.500,-0.540],[0.108,0.108,0.110]);d=smin(d,Co(x,y,z,[0,0.470,-0.600],[0,0.420,-0.725],0.074,0.047),0.045);d=smin(d,El(a,y,z,[0.062,0.425,-0.565],[0.052,0.060,0.085]),0.045);d=smin(d,Co(x,y,z,[0,0.385,-0.600],[0,0.378,-0.690],0.044,0.026),0.025);d=smin(d,El(a,y,z,[0.066,0.538,-0.622],[0.030,0.016,0.030]),0.020);
    // the flat of the snout, with its two holes
    d=smin(d,smax(El(x,y,z,[0,0.420,-0.748],[0.056,0.046,0.040]),-(z+0.768),0.008),0.012);d=smax(d,-El(a,y,z,[0.019,0.421,-0.770],[0.0095,0.0125,0.020]),0.004);
    return smax(d,-Co(a,y,z,[0,0.392,-0.735],[0.060,0.410,-0.610],0.0035,0.0035),0.005)};
  const {g,shape,mine}=yield*quad('pig',p,lod,F,Q,{eye:[0.076,0.512,-0.632],R:0.0115,iris:rgb(0x3a2412),ear:[0.070,0.585,-0.520],trunk,face,k:0.055,floor:0.018,split:0.30,reach:0.09,thin:0.0024,
    fore:{mass:[[0.108,0.440,-0.285],[0.066,0.150,0.110]],r:[0.054,0.038,0.033,0.031],foot:[0.034,0.034,0.036],k:0.05},hind:{mass:[[0.096,0.450,0.310],[0.082,0.160,0.150],[0.118,0.370,0.235],[0.062,0.095,0.095]],r:[0.066,0.037,0.032,0.031],foot:[0.034,0.034,0.036],k:0.055},
    extra:(x,y,z)=>0.006*Math.exp(-(((z+0.43-(y-0.45)*0.25)/0.016)**2))*ss(0.02,0.08,Math.abs(x))+(noise(x*20,y*20,z*20)-0.5)*0.004,
    look:q=>{const [x,y,z]=q,a=Math.abs(x),n=noise(x*13,y*13,z*13),big=noise(x*4.6+5,y*4.6,z*4.6),head=z<-0.50;if(z<-0.755)return [paint(0.9,0,0.40),hi?PELTSKIN*(Q.own?1:0)+(Q.own?0:0.3):HD,hi?SKIN:FUR];
      const spot=ss(0.55,0.60,big)*(head?0.6:1),belt=head?0:ss(-0.13,-0.155,z)*ss(-0.335,-0.305,z);return [clamp(spot+ss(0.12,0.05,y)*0.5+(head?ss(-0.66,-0.72,z)*0.5:0),0,1),Math.max(belt*0.27,ss(0.10,0.06,y)*0.26),0.5*(0.84+0.32*n)*(1-0.18*ss(0.33,0.24,y)*(head?0:1))]},
    bounds:[-0.25,0,-0.82,0.25,0.70,0.56],cell:[0.0098,0.030],tris:[6600,420],skinOf:{soft:0.030,inner:0.06,blend:0.042,mouth:q=>q[2]<-0.62&&q[1]<0.396+Math.max(0,q[2]+0.735)*0.14&&q[1]>0.33},
    // ears that lean out over the eyes
    ears:(s,E,m)=>{const rows=[];for(let i=0;i<=m;i++){const t=i/m,w=0.058*Math.pow(Math.sin(Math.PI*Math.min(0.985,0.30+t*0.69)),0.8),row=[];for(let j=0;j<=4;j++){const u=(j/4-0.5)*2;row.push([s*(E[0]+0.062*t+u*w*0.62),E[1]+0.055*Math.sin(t*2.0)-0.028*t*t-u*w*0.20,E[2]-0.105*t*t-0.020*t+u*w*0.45+0.010*(1-u*u)])}rows.push(row)}return rows}});
  toes(g,hi,F,1,0.030,0.038,0.040,tone(rgb(0x3a2e27),1));
  // bristles down the back, and a tail with a turn in it
  if(hi){for(let i=0;i<46;i++){const z=-0.46+r()*0.80,x=(r()-0.5)*0.09,q=hit(shape,[x,1.0,z],[0,-1,0],0.8);if(q)hair(g,add(q,[0,-0.005,0]),[x*4,1,0.2],[x*3,0.35,0.85],0.045+r()*0.02,0.045,paint(0.6,0,0.42),paint(0.3,0,0.62),{fall:0.8,strands:200,par:LK})}bind(g,mine)}
  {const st=[],N=hi?12:3,from=g.count;for(let i=0;i<=N;i++){const t=i/N,a=t*7.2;st.push([Math.sin(a)*0.024*t,0.580-0.020*t+(1-Math.cos(a))*-0.020*t,0.485+0.090*t,0.013*(1-0.65*t)])}loft(g,st,{seg:hi?6:3,color:paint(0.4,0,0.45)});furred(g,from,HD);bind(g,q=>['tail1','body',ss(0.490,0.515,q[2])])}
  return p.done('pig');
}

/* ---------- the rabbit, 0.24 m to its back and 0.13 m of ears ---------- */
export function* rabbit(p,r,lod,{coat=null}={}){
  const hi=!lod,F=FRAMES.rabbit,Q=painter(coat),{paint,LK}=Q;
  const trunk=(x,y,z)=>{let d=El(x,y,z,[0,0.118,0.055],[0.056,0.066,0.092]);d=smin(d,El(x,y,z,[0,0.120,-0.030],[0.043,0.052,0.070]),0.04);return smin(d,Co(x,y,z,[0,0.140,-0.060],[0,0.168,-0.096],0.034,0.030),0.03)};
  const face=(x,y,z)=>{const a=Math.abs(x);let d=El(x,y,z,[0,0.184,-0.122],[0.0300,0.0310,0.0400]);d=smin(d,El(x,y,z,[0,0.174,-0.152],[0.0200,0.0195,0.0230]),0.014);d=smin(d,El(a,y,z,[0.0125,0.168,-0.150],[0.0125,0.0120,0.0145]),0.010);d=smin(d,El(a,y,z,[0.0215,0.1985,-0.130],[0.0100,0.0060,0.0130]),0.008);return smax(d,-Co(a,y,z,[0,0.1625,-0.178],[0.011,0.1610,-0.160],0.0009,0.0009),0.002)};
  const {g}=yield*quad('rabbit',p,lod,F,Q,{eye:[0.0270,0.1885,-0.1340],R:0.0072,iris:rgb(0x2a1407),ear:[0.0130,0.2080,-0.1020],trunk,face,k:0.020,split:0.08,reach:0.024,thin:0.0009,earPt:0.35,
    fore:{mass:[[0.030,0.118,-0.055],[0.0190,0.038,0.030]],r:[0.0125,0.0085,0.0080,0.0078],foot:[0.0092,0.0075,0.0155],k:0.014,paw:true},hind:{mass:[[0.038,0.112,0.072],[0.0290,0.052,0.056],[0.046,0.088,0.045],[0.0200,0.034,0.044]],r:[0.0185,0.0090,0.0085,0.0082],foot:[0.0105,0.0080,0.0330],k:0.016,paw:true},
    look:q=>{const [x,y,z]=q,a=Math.abs(x),n=noise(x*46,y*46,z*46),m=noise(x*13,y*13,z*13),head=z<-0.085&&y>0.145,eye=Math.hypot(a-0.027,y-0.1885,z+0.134),back=head?0.35:ss(0.115,0.165,y);
      return [clamp(back*(0.55+0.6*n)+(m-0.5)*0.4,0,1),Math.max(head?ss(0.0135,0.0095,eye)*0.45+ss(0.170,0.160,y)*0.5:ss(0.092,0.075,y)*ss(0.045,0.030,a)*0.55,z>0.125&&y>0.1?0.55:0,ss(0.012,0.006,y)*0.30),0.5*(0.80+0.42*n)]},
    bounds:[-0.080,-0.006,-0.190,0.080,0.225,0.165],cell:[0.0030,0.0090],tris:[5200,320],skinOf:{soft:0.008,inner:0.016,blend:0.012},
    ears:pointed([0.020,0.096,0.030],0.0205,0.75,0.62)});
  // the scut: a puff of white
  {const T=F.tail[0],n=hi?16:4,w=paint(0,1,0.62);for(let i=0;i<n;i++){const a=r()*TAU,e=lerp(-0.3,1.5,r()),d=unit([Math.cos(a)*Math.cos(e),Math.sin(e)*0.8+0.2,Math.abs(Math.sin(a))*Math.cos(e)+0.3]);hair(g,add([0,T[1]+0.004,T[2]+0.006],d,0.004),d,d,hi?0.030:0.036,hi?0.022:0.036,w,w,{fall:0.1,strands:520,par:LK,rows:2})}bind(g,'tail1')}
  if(hi){for(const s of [-1,1])for(let i=0;i<4;i++)loft(g,[[s*0.012,0.170-i*0.0022,-0.167,0.00035],[s*0.032,0.174-i*0.006,-0.172,0.00028],[s*0.052,0.171-i*0.009,-0.162,0.00012]],{seg:3,color:rgb(0xc9c2b4),cap0:false,cap1:false});ball(g,[0,0.1735,-0.1745],[0.0042,0.0026,0.0030],rgb(0x7a4a44),{seg:6,rings:4,mat:PAINT});bind(g,'head')}
  return p.done('rabbit');
}

/* ---------- the red deer of the woods, 1.05 m at the shoulder; a stag's antlers go up another 0.6 ---------- */
export function* deer(p,r,lod,{coat=null,antlers=false}={}){
  const hi=!lod,F=FRAMES.deer,Q=painter(coat),{paint,LK,HD}=Q;
  const trunk=(x,y,z)=>{let d=El(x,y,z,[0,0.825,0.06],[0.158,0.182,0.405]);d=smin(d,El(x,y,z,[0,0.815,-0.27],[0.128,0.190,0.200]),0.09);d=smin(d,El(x,y,z,[0,0.905,0.335],[0.126,0.120,0.205]),0.09);d=smin(d,El(x,y,z,[0,0.940,-0.22],[0.050,0.080,0.170]),0.09);
    return smin(d,Co(x*1.3,y,z,[0,0.890,-0.345],[0,1.250,-0.545],antlers?0.150:0.132,antlers?0.088:0.072),0.10)};
  const face=(x,y,z)=>{const a=Math.abs(x);let d=El(x,y,z,[0,1.310,-0.605],[0.062,0.064,0.076]);d=smin(d,Co(x*1.12,y,z,[0,1.290,-0.640],[0,1.190,-0.790],0.057,0.031),0.035);d=smin(d,El(x,y,z,[0,1.180,-0.803],[0.031,0.030,0.032]),0.018);d=smin(d,El(x,y,z,[0,1.160,-0.770],[0.022,0.018,0.036]),0.015);d=smin(d,El(a,y,z,[0.036,1.255,-0.635],[0.026,0.048,0.058]),0.028);d=smin(d,El(a,y,z,[0.052,1.325,-0.655],[0.015,0.012,0.024]),0.016);
    d=smax(d,-El(a,y,z,[0.015,1.184,-0.834],[0.0060,0.0080,0.0120]),0.005);return smax(d,-Co(a,y,z,[0,1.164,-0.835],[0.031,1.178,-0.760],0.0024,0.0024),0.004)};
  const {g,shape,mine}=yield*quad(antlers?'stag':'deer',p,lod,F,Q,{eye:[0.056,1.312,-0.657],R:0.0155,iris:rgb(0x2c1608),ear:[0.050,1.352,-0.560],trunk,face,k:0.060,floor:0.022,split:0.62,reach:0.09,thin:0.0024,earPt:0.4,
    fore:{mass:[[0.088,0.845,-0.285],[0.056,0.195,0.125]],r:[0.042,0.0255,0.0190,0.0185],foot:[0.025,0.032,0.034],k:0.06},hind:{mass:[[0.080,0.860,0.340],[0.076,0.205,0.180],[0.104,0.715,0.250],[0.052,0.125,0.110]],r:[0.060,0.0270,0.0200,0.0190],foot:[0.025,0.032,0.034],k:0.06},
    look:q=>{const [x,y,z]=q,a=Math.abs(x),n=noise(x*9,y*9,z*9),head=z<-0.54&&y>1.12,neck=!head&&z<-0.30&&y>0.90,nose=head&&z<-0.812&&y>1.172;if(nose)return [rgb(0x0f0c0b),0,PAINT];
      const spine=head?0:ss(0.045,0.018,a)*ss(0.88,0.95,y),low=head?0:ss(0.60,0.30,y)*0.65,rump=ss(0.42,0.47,z)*ss(0.70,0.78,y)*ss(0.125,0.095,a),belly=head||neck?0:ss(0.70,0.65,y)*ss(-0.35,-0.15,z)*ss(0.12,0.06,a);
      return [clamp(Math.max(spine,low,neck&&antlers?0.55*ss(1.16,0.95,y):0,head?ss(-0.72,-0.80,z)*0.6:0),0,1),Math.max(rump*0.50,belly*0.44,head?ss(1.20,1.175,y)*0.44:0),0.5*(0.84+0.32*n)]},
    bounds:[-0.21,0,-0.86,0.21,1.42,0.58],cell:[0.0132,0.040],tris:[7600,460],skinOf:{soft:0.030,inner:0.060,blend:0.042,mouth:q=>q[2]<-0.71&&q[1]<1.168+Math.max(0,q[2]+0.835)*0.18&&q[1]>1.10},
    ears:pointed([0.120,0.090,0.030],0.042,0.8,0.5)});
  toes(g,hi,F,1,0.023,0.036,0.040,rgb(0x221c19));
  // the tail, and a stag's mane down the throat
  {const T=F.tail,from=g.count;loft(g,[[...T[0],0.020],[...T[1],0.016],[...T[2],0.005]],{seg:hi?6:3,color:paint(0.5,0,0.5)});furred(g,from,HD);bind(g,q=>['tail1','body',ss(0.985,0.93,q[1])])}
  if(antlers){
    if(hi){for(let i=0;i<90;i++){const t=r(),a=lerp(-0.5,Math.PI+0.5,r()),c=[0,lerp(0.90,1.20,t),lerp(-0.36,-0.52,t)],d=unit([Math.cos(a),-Math.sin(a)*0.55,-Math.sin(a)*0.85]),q=hit(shape,add(c,d,0.4),[-d[0],-d[1],-d[2]],0.5);if(q)hair(g,add(q,d,-0.008),d,[d[0]*0.3,-1,d[2]*0.25+0.12],0.095+r()*0.04,0.055,paint(0.8,0,0.40),paint(0.45,0,0.55),{fall:0.3,strands:220,par:LK})}bind(g,mine)}
    // antlers: a beam out, back and up, a pair of tines low in front, one halfway, a crown of three
    const bone=(i,n)=>mix(rgb(0x4a3524),rgb(0xc9b592),ss(n*0.55,n,i));
    for(const s of [-1,1]){const at=t=>[s*(0.026+0.235*Math.sin(t*1.75)*(1-0.12*t)),1.365+0.560*t-0.02*Math.sin(t*6),-0.590+0.150*Math.sin(t*2.6)-0.060*t],N=hi?14:4,st=[];for(let i=0;i<=N;i++){const t=i/N;st.push([...at(t),lerp(0.0190,0.0105,t)*(i===0?1.25:1),undefined,bone(i,N*1.15)])}loft(g,st,{seg:hi?8:4,round:0.6});
      const tine=(t,d,l,w=0.0115)=>{const a=at(t),n=hi?6:2,q=[];for(let i=0;i<=n;i++){const k=i/n;q.push([a[0]+s*d[0]*l*k,a[1]+d[1]*l*k+0.10*l*k*k,a[2]+d[2]*l*k,lerp(w,0.0025,Math.pow(k,1.3)),undefined,bone(i+n*0.3,n)])}loft(g,q,{seg:hi?7:3,round:0.5})};
      tine(0.04,[0.18,0.30,-0.94],0.22);if(hi)tine(0.13,[0.30,0.42,-0.86],0.16);tine(0.45,[0.35,0.45,-0.82],0.19);tine(0.98,[0.55,0.80,-0.25],0.15);tine(0.98,[-0.35,0.90,0.10],0.17);if(hi)tine(0.90,[0.10,0.70,-0.72],0.13)}bind(g,'head')}
  return p.done('deer');
}

/* ---------- the donkey, 1.05 m at the shoulder: the cross on its back, a mane that stands up, ears a third as long as its head ---------- */
export function* donkey(p,r,lod,{coat=null}={}){
  const hi=!lod,F=FRAMES.donkey,Q=painter(coat),{paint,LK,HD}=Q;
  const trunk=(x,y,z)=>{const a=Math.abs(x);let d=El(x,y,z,[0,0.785,0.06],[0.205,0.215,0.430]);d=smin(d,El(x,y,z,[0,0.790,-0.30],[0.155,0.210,0.205]),0.10);d=smin(d,El(x,y,z,[0,0.905,0.355],[0.148,0.140,0.250]),0.10);d=smin(d,El(x,y,z,[0,0.925,-0.24],[0.055,0.095,0.190]),0.10);d=smin(d,El(a,y,z,[0.062,0.775,-0.475],[0.066,0.085,0.065]),0.06);
    return smin(d,Co(x*1.5,y,z,[0,0.865,-0.385],[0,1.160,-0.680],0.172,0.098),0.09)};
  const face=(x,y,z)=>{const a=Math.abs(x);let d=El(x,y,z,[0,1.195,-0.750],[0.078,0.080,0.090]);d=smin(d,Co(x*1.12,y,z,[0,1.175,-0.790],[0,1.010,-0.955],0.078,0.046),0.04);d=smin(d,El(a,y,z,[0.038,1.115,-0.770],[0.036,0.075,0.078]),0.04);d=smin(d,Co(x,y,z,[0,1.100,-0.800],[0,0.985,-0.915],0.050,0.038),0.045);d=smin(d,El(x,y,z,[0,0.994,-0.976],[0.050,0.052,0.050]),0.036);d=smin(d,El(x,y,z,[0,0.955,-0.938],[0.037,0.030,0.046]),0.024);d=smin(d,El(a,y,z,[0.060,1.195,-0.828],[0.019,0.014,0.028]),0.020);d=smin(d,El(a,y,z,[0.026,1.004,-1.008],[0.017,0.020,0.017]),0.012);
    d=smax(d,-El(a,y,z,[0.032,1.006,-1.024],[0.0075,0.0125,0.0170]),0.008);return smax(d,-Co(a,y,z,[0,0.972,-1.030],[0.044,0.996,-0.930],0.0032,0.0032),0.005)};
  const {g,shape,mine}=yield*quad('donkey',p,lod,F,Q,{eye:[0.062,1.178,-0.830],R:0.0170,iris:rgb(0x2a1408),ear:[0.040,1.262,-0.715],trunk,face,k:0.065,floor:0.030,split:0.62,reach:0.10,thin:0.0032,earPt:0.45,
    fore:{mass:[[0.112,0.810,-0.310],[0.068,0.200,0.135]],r:[0.054,0.037,0.0265,0.0260],foot:[0.036,0.046,0.040],k:0.07},hind:{mass:[[0.090,0.830,0.375],[0.090,0.210,0.190],[0.118,0.690,0.270],[0.062,0.120,0.115]],r:[0.074,0.037,0.0280,0.0270],foot:[0.036,0.046,0.040],k:0.07},
    look:q=>{const [x,y,z]=q,a=Math.abs(x),head=z<-0.70&&y>0.92,n=noise(x*8,y*8,z*8),eye=Math.hypot(a-0.062,y-1.178,(z+0.830)*0.8);if(y<0.045&&!head)return [0.9,0,0.30];
      const spine=head?0:ss(0.026,0.014,a)*ss(0.86,0.92,y),cross=head?0:ss(0.026,0.014,Math.abs(z+0.285+(0.95-y)*0.12))*ss(0.66,0.72,y),bars=head?0:ss(0.35,0.8,Math.sin(y*78+z*8))*ss(0.46,0.38,y)*ss(0.13,0.20,y)*0.55,muz=head?ss(1.040,1.010,y):0,belly=head?0:ss(0.655,0.610,y)*ss(-0.42,-0.30,z)*ss(0.16,0.10,a);
      return [clamp(Math.max(spine,cross,bars,ss(0.12,0.05,y)*0.6),0,1),Math.max(muz,ss(0.042,0.028,eye),belly)*0.42,0.5*(0.82+0.36*n)]},
    bounds:[-0.26,0,-1.06,0.26,1.32,0.68],cell:[0.0142,0.042],tris:[7600,480],skinOf:{soft:0.034,inner:0.072,blend:0.052,mouth:q=>q[2]<-0.90&&q[1]<0.974+Math.max(0,q[2]+1.03)*0.24&&q[1]>0.90},
    ears:pointed([0.042,0.245,0.020],0.0330,0.85,0.34)});
  for(const [sd,end] of LEGS){const s=sd==='L'?-1:1,T=F[end][4],x=s*T[0],z=T[2]+0.040;loft(g,[[x,0.001,z,0.038,0.045],[x,0.045,z+0.008,0.034,0.038],[x,0.066,z+0.014,0.029,0.031]],{seg:hi?12:5,color:tone(rgb(0x2e2722),0.9+0.3*r()),round:0.05});bind(g,boneOf(sd,end,3))}
  // the mane stands up; the tail hangs bare to a tuft
  {const N=hi?56:7;for(let i=0;i<N;i++){const t=(i+r()*0.6)/N,c=[0,lerp(0.985,1.285,Math.pow(t,0.9)),lerp(-0.300,-0.690,t)],q=hit(shape,add(c,[0,0.3,0.08]),unit([0,-1,-0.28]),0.7)||c;hair(g,add(q,[(r()-0.5)*0.012,-0.012,0]),[i&1?1:-1,0.2,0],[(r()-0.5)*0.35,1,0.42],0.085+r()*0.02,hi?0.060:0.13,paint(1,0,0.42),paint(1,0,0.65),{fall:0.15,strands:230,par:LK});const b=mine(q);bind(g,()=>b)}
    const T=F.tail,from=g.count;loft(g,[[...T[0],0.026],[...T[1],0.017],[...T[2],0.011]],{seg:hi?7:3,color:paint(0.4,0,0.45)});furred(g,from,HD);const tb=q=>q[1]>0.80?['body','tail1',ss(0.93,0.985,q[1])]:['tail1','tail2',ss(0.70,0.82,q[1])];bind(g,tb);
    for(let i=0;i<(hi?16:3);i++){const a=r()*TAU,d=[Math.cos(a),0,Math.sin(a)];hair(g,add([0,lerp(0.68,0.60,r()),0.692],d,0.008),d,[d[0]*0.2,-1,d[2]*0.2],0.17+r()*0.05,hi?0.045:0.09,paint(1,0,0.4),paint(1,0,0.6),{fall:0.1,strands:230,par:LK})}bind(g,'tail2')}
  return p.done('donkey');
}

/* ---------- the wild dragon: an eagle's size, 0.42 m at the shoulder when it perches, 2 m across the wings ---------- */
// its wing: root, elbow, wrist, the tips of three long fingers, and where the last of the skin meets the flank
const WING={root:[0.052,0.330,-0.065],elbow:[0.250,0.352,-0.005],wrist:[0.440,0.360,-0.120],tips:[[0.985,0.338,-0.030],[0.850,0.330,0.225],[0.610,0.326,0.330]],heel:[0.300,0.330,0.265],flank:[0.045,0.300,0.170]};
export function* dragon(p,r,lod,{coat=null}={}){
  const hi=!lod,Q=painter(coat),own=Q.own,paint=Q.paint,W=WING,FL=own?PELTSKIN:0.4,horn=rgb(0x2a2320),claw=rgb(0x17130f);
  const g=p('body',[0,0.270,0.02]);p('neck1',[0,0.310,-0.125],'body');p('neck2',[0,0.400,-0.205],'neck1');p('head',[0,0.475,-0.245],'neck2');p('jaw',[0,0.466,-0.262],'head');p('tail1',[0,0.265,0.185],'body');p('tail2',[0,0.215,0.370],'tail1');p('tail3',[0,0.185,0.560],'tail2');
  for(const s of [-1,1]){const n=s<0?'L':'R',M=q=>[s*q[0],q[1],q[2]];p('lid'+n,M([0.0245,0.4905,-0.2905]),'head');p('wing'+n,M(W.root),'body');p('arm'+n,M(W.elbow),'wing'+n);for(let i=0;i<3;i++)p('f'+i+n,M(W.wrist),'arm'+n);
    p('thigh'+n,M([0.056,0.235,0.115]),'body');p('shin'+n,M([0.080,0.140,0.050]),'thigh'+n);p('foot'+n,M([0.076,0.055,0.110]),'shin'+n);p('fore'+n,M([0.054,0.240,-0.095]),'body');p('hand'+n,M([0.072,0.125,-0.055]),'fore'+n)}
  g.rig=[];g.names=p.list.map(q=>q.name);
  const scale=(x,y,z,k=1)=>(Math.abs(Math.sin(z*170+Math.abs(x)*60)*Math.sin(y*170+Math.abs(x)*90))-0.4)*0.0014*k;
  const torso=(x,y,z)=>{let d=El(x,y,z,[0,0.265,0.030],[0.066,0.074,0.165]);d=smin(d,El(x,y,z,[0,0.272,-0.075],[0.069,0.080,0.090]),0.05);d=smin(d,El(x,y,z,[0,0.255,0.135],[0.058,0.060,0.090]),0.05);d=smin(d,El(Math.abs(x),y,z,[0.040,0.312,-0.065],[0.034,0.034,0.060]),0.03);
    d=smin(d,Co(x,y,z,[0,0.300,-0.120],[0,0.385,-0.195],0.050,0.033),0.035);d=smin(d,Co(x,y,z,[0,0.385,-0.195],[0,0.470,-0.240],0.033,0.027),0.02);d=smin(d,Co(x,y,z,[0,0.262,0.190],[0,0.215,0.370],0.047,0.027),0.03);d=smin(d,Co(x,y,z,[0,0.215,0.370],[0,0.185,0.560],0.027,0.015),0.02);d=smin(d,Co(x,y,z,[0,0.185,0.560],[0,0.190,0.735],0.015,0.005),0.012);
    const a=Math.abs(x);d=smin(d,El(a,y,z,[0.056,0.215,0.105],[0.030,0.062,0.054]),0.022);d=smin(d,Co(a,y,z,[0.066,0.190,0.085],[0.080,0.138,0.052],0.031,0.021),0.015);d=smin(d,El(a,y,z,[0.056,0.222,-0.092],[0.026,0.048,0.036]),0.02);return d+scale(x,y,z)};
  const skull=(x,y,z)=>{const a=Math.abs(x);let d=El(x,y,z,[0,0.487,-0.262],[0.0335,0.0305,0.0420]);d=smin(d,Co(x*1.1,y,z,[0,0.482,-0.290],[0,0.468,-0.362],0.0245,0.0140),0.018);d=smin(d,El(a,y,z,[0.0110,0.4745,-0.3700],[0.0085,0.0070,0.0100]),0.007);d=smin(d,El(a,y,z,[0.0225,0.5040,-0.2830],[0.0110,0.0070,0.0210]),0.010);d=smin(d,El(a,y,z,[0.0260,0.4700,-0.2650],[0.0120,0.0160,0.0220]),0.012);d=smax(d,-El(a,y,z,[0.0088,0.4770,-0.3790],[0.0024,0.0030,0.0040]),0.002);return d+scale(x,y,z,0.6)};
  const body=(x,y,z)=>smin(torso(x,y,z),skull(x,y,z),0.018);
  const look=q=>{const [x,y,z]=q,a=Math.abs(x),n=noise(x*30,y*30,z*30),m=noise(x*9+4,y*9,z*9),head=z<-0.235&&y>0.44;
    // darker along the back and barred, pale beneath in broad plates
    const mid=head?0.478:z<-0.13?lerp(0.300,0.450,clamp((-0.13-z)/0.10,0,1)):z>0.19?lerp(0.255,0.182,clamp((z-0.19)/0.37,0,1)):0.255,up=(y-mid)/(head?0.03:z>0.19?0.03:0.075),bars=ss(0.2,0.7,Math.sin(z*62+m*5))*0.55*ss(-0.1,0.5,up),under=ss(-0.35,-0.65,up),plate=Math.abs(Math.sin(z*95))>0.25?1:0.72;
    return [paint(clamp(ss(0.35,0.95,up)*0.8+bars,0,1),under*0.62,0.5*(0.74+0.5*n)*(under>0.5?plate:1)),FL,SKIN]};
  yield*skin(g,'dragon'+lod,body,[-0.115,0.110,-0.395,0.115,0.530,0.750],hi?0.0052:0.0165,hi?8200:520,look,null,0.03);
  // which bone moves what: by how far along the spine, out of the legs' own flesh
  const spine=q=>{const [x,y,z]=q,a=Math.abs(x),s=x<0?'L':'R';if(y<0.245&&a>0.030&&z>0.02&&z<0.165){const k=ss(0.245,0.205,y)*ss(0.030,0.052,a);return y<0.165?['shin'+s,'thigh'+s,ss(0.158,0.132,y)]:['thigh'+s,'body',k]}if(y<0.225&&a>0.034&&z<-0.045&&z>-0.135)return ['fore'+s,'body',ss(0.225,0.195,y)*ss(0.034,0.052,a)];
    if(z<-0.215&&y>0.435)return ['head','neck2',ss(-0.222,-0.252,z)];if(z<-0.115&&y>0.29){const t=(y-0.310)*0.75+(-0.125-z)*0.66;return t<0.055?['neck1','body',ss(-0.030,0.035,t)]:['neck2','neck1',ss(0.075,0.125,t)]}
    if(z>0.150){if(z<0.29)return ['tail1','body',ss(0.150,0.225,z)];if(z<0.47)return ['tail2','tail1',ss(0.315,0.425,z)];return ['tail3','tail2',ss(0.500,0.620,z)]}return ['body','body',1]};bind(g,spine);yield;
  // the head: horns swept back, a row of small spines down to the tail, eyes that shine
  for(const s of [-1,1]){const n=s<0?'L':'R',N=hi?9:3,st=[];for(let i=0;i<=N;i++){const t=i/N;st.push([s*(0.0175+0.022*t),0.512+0.030*Math.sin(t*2.2),-0.255+0.098*t,lerp(0.0088,0.0012,Math.pow(t,0.8)),undefined,tone(horn,i&1?0.8:1.4)])}loft(g,st,{seg:hi?7:3,round:0.6});if(hi)for(const [y,z,l] of [[0.478,-0.240,0.034],[0.462,-0.245,0.026]])loft(g,[[s*0.033,y,z,0.0045],[s*0.040,y+0.003,z+l*0.5,0.0032],[s*0.045,y+0.004,z+l,0.0008]],{seg:5,color:horn});
    ball(g,[s*0.0245,0.4905,-0.2905],[0.0068,0.0070,0.0076],rgb(0xc98a1e),{seg:hi?10:4,rings:hi?7:3,mat:7});if(hi)ball(g,[s*0.0290,0.4905,-0.2915],[0.0030,0.0062,0.0018],rgb(0x050302),{seg:8,rings:6,mat:7});bind(g,'head');
    if(hi){const rows=[];for(let i=0;i<=3;i++){const a=lerp(0.2,1.9,i/3),row=[];for(let j=0;j<=5;j++){const b=lerp(-1.3,1.3,j/5);row.push([s*(0.0245+Math.cos(a)*Math.cos(b)*0.0082),0.4905+Math.sin(a)*0.0082,-0.2905+Math.sin(b)*0.0090])}rows.push(s>0?row:row.reverse())}sheet(g,rows,paint(0.5,0,0.4),{mat:SKIN,par:FL,thick:0.0006});bind(g,'lid'+n)}}
  {loft(g,[[0,0.4600,-0.262,0.0190,0.0085],[0,0.4565,-0.310,0.0155,0.0070],[0,0.4545,-0.358,0.0095,0.0055],[0,0.4560,-0.368,0.0040,0.0030]],{seg:hi?9:4,color:paint(0.2,0.55,0.45),mat:SKIN,par:FL});if(hi)ball(g,[0,0.4635,-0.315],[0.0120,0.0022,0.042],[0.16,0.02,0.02],{seg:8,rings:4,mat:SKIN,par:0.3});bind(g,'jaw')}
  if(hi)for(let i=0;i<26;i++){const t=i/25,z=t<0.22?lerp(-0.225,-0.125,t/0.22):lerp(-0.125,0.640,(t-0.22)/0.78),q=hit(body,[0,0.62,z],[0,-1,0],0.6);if(!q)continue;const l=0.018*(1-0.55*Math.abs(t-0.3)*1.3);loft(g,[[0,q[1]-0.003,q[2]-0.004,0.0026,0.0070],[0,q[1]+l*0.6,q[2]+l*0.35,0.0018,0.0040],[0,q[1]+l,q[2]+l*0.9,0.0005]],{seg:4,color:tone(horn,1.2)});const b=spine(q);bind(g,()=>b)}
  // a leaf of skin at the tail's end
  {const rows=[],m=hi?6:2;for(let i=0;i<=m;i++){const t=i/m,w=0.052*Math.pow(Math.sin(Math.PI*Math.min(0.99,0.02+t*0.97)),0.8),row=[];for(let j=0;j<=4;j++){const v=(j/4-0.5)*2;row.push([v*w,0.190+0.003*(1-v*v),0.655+0.150*t+0.030*v*v*(1-t)])}rows.push(row)}sheet(g,rows,(u,v)=>paint(1,0,0.42+0.25*Math.abs(v-0.5)),{mat:SKIN,par:FL,thick:0.0009});bind(g,'tail3')}
  yield;
  // legs from the knee down, feet with three toes before and one behind
  for(const s of [-1,1]){const n=s<0?'L':'R',c=paint(0.5,0,0.44),o={seg:hi?7:4,color:c,mat:SKIN,par:FL};
    loft(g,[[s*0.080,0.140,0.050,0.0185],[s*0.079,0.100,0.082,0.0120],[s*0.076,0.055,0.110,0.0098]],o);bind(g,'shin'+n);loft(g,[[s*0.076,0.055,0.110,0.0098],[s*0.076,0.030,0.088,0.0082],[s*0.076,0.013,0.064,0.0095]],o);
    for(const [a,l] of hi?[[-0.5,0.040],[0,0.046],[0.5,0.040],[2.9,0.024]]:[[0,0.050]]){const d=[Math.sin(a)*s,-Math.cos(a)];loft(g,[[s*0.076,0.011,0.064,0.0070],[s*0.076+d[0]*l*0.7,0.010,0.064+d[1]*l*0.7,0.0058]],{...o,seg:hi?6:4});loft(g,[[s*0.076+d[0]*l*0.68,0.011,0.064+d[1]*l*0.68,0.0046],[s*0.076+d[0]*l*1.0,0.010,0.064+d[1]*l*1.0,0.0032],[s*0.076+d[0]*l*1.25,0.001,0.064+d[1]*l*1.25,0.0006]],{seg:4,color:claw})}bind(g,'foot'+n);
    loft(g,[[s*0.058,0.200,-0.088,0.0190],[s*0.066,0.160,-0.070,0.0140],[s*0.072,0.125,-0.055,0.0120]],o);bind(g,'fore'+n);loft(g,[[s*0.072,0.125,-0.055,0.0118],[s*0.070,0.070,-0.080,0.0085],[s*0.068,0.014,-0.098,0.0085]],o);
    for(const a of hi?[-0.5,0,0.5]:[0]){const d=[Math.sin(a)*s,-Math.cos(a)];loft(g,[[s*0.068,0.011,-0.098,0.0062],[s*0.068+d[0]*0.024,0.009,-0.098+d[1]*0.024,0.0048],[s*0.068+d[0]*0.040,0.001,-0.098+d[1]*0.040,0.0006]],{seg:hi?5:4,color:mix(rgb(0x3a3029),claw,0.6)})}bind(g,'hand'+n)}
  yield;
  // the wings: arm and fingers, and the skin between them, thin enough to pucker at its edge
  for(const s of [-1,1]){const n=s<0?'L':'R',M=q=>[s*q[0],q[1],q[2]],o={seg:hi?7:3,color:paint(0.35,0,0.44),mat:SKIN,par:FL},wing='wing'+n,arm='arm'+n,f=i=>'f'+i+n;
    loft(g,[[...M(W.root),0.0220],[...M([0.150,0.345,-0.032]),0.0150],[...M(W.elbow),0.0115]],o);bind(g,q=>[wing,'body',ss(0.045,0.085,Math.abs(q[0]))]);loft(g,[[...M(W.elbow),0.0120],[...M([0.345,0.360,-0.060]),0.0100],[...M(W.wrist),0.0090]],o);bind(g,arm);
    loft(g,[[...M(W.wrist),0.0050],[...M([0.462,0.372,-0.150]),0.0040],[...M([0.462,0.368,-0.176]),0.0006]],{seg:hi?5:3,color:claw});bind(g,arm);
    W.tips.forEach((T,i)=>{const st=[],N=hi?6:2;for(let k=0;k<=N;k++){const t=k/N;st.push([...M([lerp(W.wrist[0],T[0],t),lerp(W.wrist[1],T[1],t)+0.018*Math.sin(t*Math.PI),lerp(W.wrist[2],T[2],t)-(i?0:0.030)*Math.sin(t*Math.PI)]),lerp(0.0066,0.0014,t)])}loft(g,st,{...o,seg:hi?6:3});bind(g,f(i))});
    const web=(A,B,ba,bb,m,k,sag,edge)=>{   // between the lines A(t) and B(t), t from the wrist out; ba and bb: their bones
      const rows=[];for(let i=0;i<=m;i++){const t=i/m,row=[];for(let j=0;j<=k;j++){const v=j/k,T=t*(1-edge*Math.sin(Math.PI*v)),a=A(T),b=B(T);row.push(M([lerp(a[0],b[0],v),lerp(a[1],b[1],v)-sag*Math.sin(Math.PI*v)*t,lerp(a[2],b[2],v)]))}rows.push(s>0?row:row.reverse())}
      const from=g.count;sheet(g,rows,(u,v)=>{const e=noise(u*9+ba.length,v*7,s*3+k),q=Math.abs(v-0.5)*2;return paint(1,0,0.36+0.22*e+0.10*(1-q))},{mat:SKIN,par:FL,thick:0.0007});
      // (each vertex goes with both its edges, by how far across it is)
      const C=k+1,R_=(m+1)*C;for(let v=from;v<g.count;v++){const j=((v-from)%R_)%C,c=(s>0?j:k-j)/k,i=((v-from)%R_)/C|0,x=ba(i/m),y=bb(i/m);g.rig.push(g.names.indexOf(x),g.names.indexOf(y),1-c)}};
    const line=(a,b,bow=0,back=0)=>t=>[lerp(a[0],b[0],t),lerp(a[1],b[1],t)+bow*Math.sin(t*Math.PI),lerp(a[2],b[2],t)-back*Math.sin(t*Math.PI)],F0=line(W.wrist,W.tips[0],0.018,0.030),F1=line(W.wrist,W.tips[1],0.018),F2=line(W.wrist,W.tips[2],0.018),H=line(W.wrist,W.heel),m=hi?6:2,k=hi?6:2;
    web(F0,F1,()=>f(0),()=>f(1),m,k,0.012,0.16);web(F1,F2,()=>f(1),()=>f(2),m,k,0.012,0.16);web(F2,H,()=>f(2),()=>arm,m,k,0.014,0.14);
    // the inner sail: from the arm back to a line between the heel of the hand and the flank
    const lead=t=>t<0.5?line(W.wrist,W.elbow)(t*2):line(W.elbow,W.root)(t*2-1),trail=t=>t<0.12?H(1):line(W.heel,W.flank)((t-0.12)/0.88),q=hi?10:3;
    {const rows=[];for(let i=0;i<=q;i++){const t=i/q,a=lead(t),b=i?trail(t):W.heel,row=[];for(let j=0;j<=k;j++){const v=j/k;row.push(M([lerp(a[0],b[0],v),lerp(a[1],b[1],v)-0.016*Math.sin(Math.PI*v)*Math.sin(Math.PI*t),lerp(a[2],b[2],v)-(t>0.1?0.030*Math.sin(Math.PI*Math.min(1,(t-0.1)/0.9))*v*v:0)]))}rows.push(s>0?row.reverse():row)}
      const from=g.count;sheet(g,rows,(u,v)=>paint(1,0,0.36+0.22*noise(u*7,v*6,s*5)),{mat:SKIN,par:FL,thick:0.0007});const C=k+1,R_=(q+1)*C,id=x=>g.names.indexOf(x);
      for(let v=from;v<g.count;v++){const i=((v-from)%R_)/C|0,t=i/q;if(t<0.5)g.rig.push(id(arm),id(wing),ss(0.62,0.38,t));else g.rig.push(id(wing),id('body'),ss(1.0,0.72,t))}}
    yield}
  return p.done('dragon');
}

/* ---------- motion ---------- */
function poseDragon(P,t,state){
  // brought down: on its side, neck along the ground, the wing it fell on folded under and the other spread over the grass
  if(state==='dead'){P.root={r:[0,0,0],p:[0,0,0]};P.body={p:[0,-0.115,0],r:[0.03,0,-0.42]};P.neck1={r:[-0.95,0.28,0.10]};P.neck2={r:[-0.20,0.34,0]};P.head={r:[0.92,0.20,0.55]};P.jaw={r:[-0.28,0,0]};P.tail1={r:[0.05,-0.30,0]};P.tail2={r:[-0.02,-0.42,0]};P.tail3={r:[-0.04,-0.50,0]};
    P.wingL={r:[0.10,1.12,-0.34]};P.armL={r:[0,-2.25,-0.06]};for(let i=0;i<3;i++)P['f'+i+'L']={r:[0,2.42-0.42*i,0]};
    P.wingR={r:[0.05,-0.10,0.20]};P.armR={r:[0,0.30,0.16]};for(let i=0;i<3;i++)P['f'+i+'R']={r:[0,-0.20-0.10*i,0.05]};
    for(const [n,s] of [['L',-1],['R',1]]){P['thigh'+n]={r:[0.80,0,s*0.25]};P['shin'+n]={r:[-1.10,0,0]};P['foot'+n]={r:[0.35,0,0]};P['fore'+n]={r:[0.95,0,s*0.2]};P['hand'+n]={r:[-0.25,0,0]};P['lid'+n]={r:[0,0,-s*1.2]}}return}
  const up=state==='fly'||state==='glide',sides=[['L',-1],['R',1]];
  if(up){const beat=state==='fly',a=t*TAU,f=beat?Math.sin(a):0.10+0.05*Math.sin(t*1.1),lag=beat?Math.sin(a-0.8):0.05,late=beat?Math.sin(a-1.5):0;P.body={p:[0,-0.050*(beat?f:0),0],r:[beat?0.10+0.06*Math.cos(a):-0.02,0,0]};
    P.neck1={r:[-0.42-0.05*(beat?Math.cos(a):0),0,0]};P.neck2={r:[-0.34,sway(t,0.25,0.5)*(beat?0:1),0]};P.head={r:[0.62,sway(t,0.35,0.6)*(beat?0:1),0]};P.jaw={r:[-0.03,0,0]};P.tail1={r:[0.02+0.10*(beat?Math.cos(a-0.6):0),0.10*Math.sin(t*0.9)*(beat?0:1),0]};P.tail2={r:[-0.06+0.12*(beat?Math.cos(a-1.3):0),0.14*Math.sin(t*0.9-0.7)*(beat?0:1),0]};P.tail3={r:[-0.10+0.14*(beat?Math.cos(a-2):0),0.18*Math.sin(t*0.9-1.4)*(beat?0:1),0]};
    for(const [n,s] of sides){const fold=beat?Math.max(0,-Math.cos(a))*0.5:0;P['wing'+n]={r:[0.06*(beat?Math.cos(a):0),-s*0.18*fold,s*(0.12+0.72*f)]};P['arm'+n]={r:[0,s*0.45*fold,s*(beat?0.34*lag-0.10:-0.06)]};for(let i=0;i<3;i++)P['f'+i+n]={r:[0,-s*fold*(0.42-0.10*i),s*(beat?0.26*late:-0.05)*(1-i*0.2)]};
      // legs drawn up under it, feet trailing
      P['thigh'+n]={r:[-0.95,0,0]};P['shin'+n]={r:[-0.45,0,0]};P['foot'+n]={r:[-0.70,0,0]};P['fore'+n]={r:[-1.05,0,0]};P['hand'+n]={r:[0.10,0,0]};P['lid'+n]={r:[0,0,-s*1.2]}}return}
  // on the ground or a wall: up on all fours, wings folded along its back
  const sleep=state==='sleep',preen=state==='preen'?ss(-0.2,0.3,Math.sin(t*0.5)):0,call=state==='call'?ss(0,0.10,(t*0.32)%1)*ss(0.62,0.45,(t*0.32)%1):0,br=Math.sin(t*(sleep?1.1:1.9)),down=sleep?0.105:0,look=sleep?0:sway(t,0.75,0.33)*(1-preen)*(1-call);
  P.body={p:[0,-down+0.0016*br,0],r:[sleep?0:0.10+0.05*call,0,0],s:[1+0.012*br,1+0.008*br,1]};
  P.neck1={r:[sleep?-0.95:0.10+0.16*call-0.10*preen,look*0.35+(sleep?0.55:0)+preen*0.9,0]};P.neck2={r:[sleep?-0.35:0.18+0.10*call-0.35*preen,look*0.35+(sleep?0.70:0)+preen*1.0,0]};P.head={r:[sleep?0.95:-0.30+0.42*call-0.35*preen+0.05*Math.sin(t*9)*preen,look*0.6+(sleep?0.25:0)+preen*0.5,sway(t,0.18,0.7)*(sleep?0:1)]};P.jaw={r:[-(0.55*call+0.10*preen*Math.max(0,Math.sin(t*9))),0,0]};
  const c=sleep?0.75:0.28;P.tail1={r:[(sleep?0.05:0.22)+0.02*br,c+0.10*Math.sin(t*0.6),0]};P.tail2={r:[(sleep?-0.02:0.02),c+0.14*Math.sin(t*0.6-0.8),0]};P.tail3={r:[-0.06,c*1.1+0.30*Math.sin(t*0.9-1.6)*(sleep?0.1:1),0]};
  const flick=!sleep&&!blink(t,0.13,0.4,0.10,0)?0.25*Math.sin(t*20):0;
  for(const [n,s] of sides){
    // upper arm back along the flank, forearm forward again, the fingers shut together behind
    P['wing'+n]={r:[0.10,-s*(1.12+0.05*call),s*(0.34+0.10*flick)]};P['arm'+n]={r:[0,s*2.25,s*0.06]};for(let i=0;i<3;i++)P['f'+i+n]={r:[0,-s*(2.42-0.42*i+0.06*flick),s*0.05*i]};
    P['thigh'+n]={r:[sleep?0.95:0,0,0],p:[s*(sleep?0.012:0),0,0]};P['shin'+n]={r:[sleep?-1.35:0,0,0]};P['foot'+n]={r:[sleep?0.45:-0.10,0,0]};P['fore'+n]={r:[sleep?1.05:-0.06,0,0]};P['hand'+n]={r:[sleep?-0.30:-0.02,0,0]};
    const shut=sleep||!blink(t,0.24,0.3,0.05,0)?0:1.2;P['lid'+n]={r:[0,0,-s*shut]}}
}
export const WILD={pig,rabbit,deer,donkey,dragon};
export const WILD_POSE={...Object.fromEntries(['pig','rabbit','deer','donkey'].map(k=>[k,(P,t,speed,state)=>poseWalker(k,P,t,state==='walk'&&speed<=0?'idle':state||(speed>0?'walk':'idle'))])),dragon:(P,t,speed,state)=>poseDragon(P,t,state||(speed>0?'fly':'perch'))};
