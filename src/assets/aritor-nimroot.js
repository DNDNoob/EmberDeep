// Nimroot, the living plumbing of Aritor (docs/aritor.md "Nimroot"): a plant that is nearly all root, long hollow tubes trained along walls and
// ceilings by bronze rings, grafted where they part, with taps of bronze set in the cut ends. It lives from a seed the size of a melon, held
// still by a metal spike and kept in a cupboard out of heat and cold, a wiver stone beside it to help the water along.
// Drawn on the brush it is handed (aritor-interiors.js), like the furniture kits; whoever places it knows the walls (aritor/nimroot.js).
//   root(B,pts,{r,into,seed,lod,rings,tip,small})   a tube along pts [[x,y,z],..], its bends rounded. into: for each stretch the way to the wall it
//                                          lies along, [dx,dy,dz] with the distance as length, or null. small(f): what f draws is fine detail
//   knot, ring, bracket, tap, spout, collar      its joints and fittings, each at a point p, looking along a direction d
//   NIM      furniture: nimroot {pts,r,into,..}, nimseed (the cupboard)     taken with nimKit('nimroot',..)
//   streetRoot(B,o)    a run down a wall at z=0 to a tap, seen from -z          nimrootDraw(B)   one of each, for the catalog
import {TAU,clamp,lerp} from '../lib/math.js';
import {mulberry32,hashStr} from '../lib/rng.js';
const HONEY=[0.50,0.325,0.14],CREAM=[0.72,0.59,0.37],GREEN=[0.25,0.34,0.085],LEAF=[[0.07,0.135,0.035],[0.10,0.175,0.045],[0.05,0.105,0.035]],
  BRONZE=[0.46,0.285,0.10],DARKBRONZE=[0.27,0.165,0.065],CORD=[0.36,0.27,0.15],SEED=[0.050,0.016,0.012],MARBLE=[0.62,0.57,0.48],WATER=[0.24,0.40,0.41],BLUE=[0.28,0.40,0.55];
const add=(a,b,k=1)=>[a[0]+b[0]*k,a[1]+b[1]*k,a[2]+b[2]*k],sub=(a,b)=>[a[0]-b[0],a[1]-b[1],a[2]-b[2]],len=a=>Math.hypot(a[0],a[1],a[2]),norm=a=>{const l=len(a)||1;return [a[0]/l,a[1]/l,a[2]/l]},cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]],mix=(a,b,t)=>a.map((v,i)=>lerp(v,b[i],t));
// two ways across a direction
const across=d=>{const u=norm(cross(d,Math.abs(d[1])>0.9?[1,0,0]:[0,1,0]));return [u,cross(d,u)]};
const bark=B=>B.m(14,HONEY,0,0.74),metal=(B,c=BRONZE)=>B.m(5,c,0,0.78);

/* ---------- joints and fittings ---------- */
// a bronze ring round the root at p, lying across d; w how broad
export function ring(B,p,d,r,w=0.022,c=BRONZE,seg=10){metal(B,c);B.k.tube([-1,-0.7,0.7,1].map(t=>add(p,d,t*w)),t=>r*(t>0.05&&t<0.95?1.32:1.08),{seg,caps:true})}
// where one root was grafted to another: a swelling, bound with cord
export function knot(B,p,r,d=[1,0,0],{lod=0,cord=true,R=()=>0.5}={}){
  bark(B);const f=R()*9;B.k.mat(14,{color:mix(HONEY,CREAM,0.35),seed:B.seed,ao:B.k.ao});B.k.sphere(p[0],p[1],p[2],r*1.75,r*1.6,r*1.75,{seg:lod?6:10,rings:lod?4:7,noise:(a,b,c)=>1+0.10*Math.sin(a*5+f)*Math.sin(c*6-f)+0.07*Math.sin(b*7+f)});
  if(lod||!cord)return;B.m(6,CORD,0,0.75);const [u,v]=across(d);for(let i=0;i<4;i++)B.k.tube(Array.from({length:9},(_,j)=>{const a=j/8*TAU,o=(i-1.5)*r*0.26+j*r*0.03,q=Math.sqrt(Math.max(0.2,1-(o/(r*1.8))**2))*r*1.78;return add(add(add(p,d,o),u,Math.cos(a)*q),v,Math.sin(a)*q)}),r*0.11,{seg:4,caps:false})}
// a strap that holds it to the wall: a ring, a stem, a small plate. to: the way to the wall, as long as the way is
export function bracket(B,p,d,r,to){ring(B,p,d,r,0.013,DARKBRONZE,8);const n=norm(to),L=len(to);if(L<r)return;B.k.tube([add(p,n,r),add(p,n,L)],r*0.24,{seg:5,caps:false});B.k.tube([add(p,n,L-0.014),add(p,n,L)],r*0.95,{seg:8})}
// a collar where a root goes into a wall, a floor or a vessel: at p on the face of it, looking out along d
export function collar(B,p,d,r){metal(B);B.k.tube([p,add(p,d,0.016)],r*1.95,{seg:12});B.k.tube([add(p,d,0.012),add(p,d,0.05)],t=>r*(1.5-0.3*t),{seg:12});metal(B,DARKBRONZE);const [u,v]=across(d);for(let i=0;i<4;i++){const a=(i+0.5)/4*TAU,q=add(add(add(p,d,0.018),u,Math.cos(a)*r*1.72),v,Math.sin(a)*r*1.72);B.ball(q[0],q[1],q[2],r*0.16,r*0.16,r*0.16,5,3)}}
// a tap in a cut end at p: it looks along d (level); runs: water falls from it down to y
export function tap(B,p,d,r,{runs,key=true,reach=0.17}={}){
  const q=t=>add(p,d,t),drop=(o,y)=>{const a=q(o);return [a[0],a[1]+y,a[2]]};ring(B,p,d,r,0.026);metal(B);
  B.k.tube([p,q(0.05)],r*0.92,{seg:9});B.k.tube([q(0.03),q(reach*0.62),drop(reach*0.91,-0.018),drop(reach,-0.07)],t=>r*(0.62-0.12*t),{seg:8});B.k.tube([drop(reach,-0.066),drop(reach+0.001,-0.085)],r*0.62,{seg:8});
  if(key){const [u]=across(d),t=drop(reach*0.44,r*0.5);B.k.tube([t,add(t,[0,1,0],0.05)],r*0.3,{seg:6});const h=add(t,[0,1,0],0.052);B.k.tube([add(h,u,-0.05),h,add(h,u,0.05)],w=>r*(0.2+0.16*Math.abs(w*2-1)),{seg:6})}
  if(runs!==undefined)trickle(B,drop(reach+0.001,-0.085),runs,r*0.42)}
// water that falls straight down (mt.y below 0: it runs, material.js), and the ring where it lands
export function trickle(B,p,y,r=0.016){B.m(9,WATER,-1,0.85);const k=B.k,h=p[1]-y,n=6;const at=k.count;k.tube([p,[p[0],p[1]-h*0.5,p[2]],[p[0],y,p[2]]],t=>r*(1-0.35*t),{seg:n,caps:false});for(let i=at;i<k.count;i++){k.A[2][i*2]*=5;k.A[2][i*2+1]*=-1}
  B.paint([0.48,0.54,0.52],0.8);for(let j=0;j<6;j++){const a=j/6*TAU;B.ball(p[0]+Math.cos(a)*r*2.4,y+0.004,p[2]+Math.sin(a)*r*2.4,r*0.75,r*0.4,r*0.75,5,3)}}
// a small leaf at p, along d, l long
function leaf(B,p,d,l,R){const k=B.k,u=across(d)[0],up=cross(u,d),w=l*0.30,b=add(p,d,l*0.12),m=add(add(p,d,l*0.55),up,-l*0.05),t=add(add(p,d,l),up,-l*0.22),e=s=>add(add(add(p,d,l*0.5),u,s*w),up,l*0.12);
  B.m(10,LEAF[R()*3|0],0.012,0.85);for(const s of [-1,1]){const E=e(s);k.tri(b,m,E);k.tri(E,m,b);k.tri(m,t,E);k.tri(E,t,m)}}
// a young shoot from p: it curls up and out, green at its tip, a few leaves on it
function shoot(B,p,out,along,l,r,R){const a=add(p,out,l*0.35),b=add(add(a,along,l*0.45),[0,1,0],l*0.25),c=add(add(b,along,l*0.25),[0,1,0],l*0.35),t=add(add(c,along,-l*0.05),[0,1,0],l*0.16);
  tube(B,[p,a,b,c,t],q=>r*(1-0.8*q),q=>mix(CREAM,GREEN,clamp(q*1.6-0.2,0,1)),5);leaf(B,b,norm(add(add(along,out,0.7),[0,1,0],0.3)),l*0.42,R);leaf(B,c,norm(add(add(along,out,-0.5),[0,1,0],0.6)),l*0.38,R);leaf(B,t,norm(add([0,1,0],out,0.8)),l*0.30,R)}
// a tube whose color runs along it (Kit.tube has one color). lump: [how far, which way round, how dark] at each point, a swelling on one side
function tube(B,P,r,color,seg,lump){bark(B);const k=B.k,n=P.length;let side=null,v=0,base=k.count;
  for(let i=0;i<n;i++){const p=P[i],t=norm(sub(P[Math.min(n-1,i+1)],P[Math.max(0,i-1)]));if(!side)side=across(t)[0];else side=norm(add(side,t,-(side[0]*t[0]+side[1]*t[1]+side[2]*t[2])));const up=cross(t,side),f=i/(n-1),q=r(f,i),b=lump?.(i);if(i)v+=len(sub(p,P[i-1]));const c=color(f,i);
    for(let j=0;j<=seg;j++){const a=j/seg*TAU,x=Math.cos(a),y=Math.sin(a),d=[side[0]*x+up[0]*y,side[1]*x+up[1]*y,side[2]*x+up[2]*y],g=b?0.5+0.5*Math.cos(a-b[1]):0,s=0.90+0.10*Math.cos(a*2+v*3)-(b?b[2]*(0.12+0.36*g*g):0),h=b?q*(1+b[0]*(0.35+1.25*g*g)):q;k.color=[c[0]*s,c[1]*s,c[2]*s*(b?1-b[2]*0.15:1)];k.vert(p[0]+d[0]*h,p[1]+d[1]*h,p[2]+d[2]*h,d[0],d[1],d[2],j/seg*TAU*q,v)}}
  for(let i=0;i<n-1;i++)for(let j=0;j<seg;j++){const a=base+i*(seg+1)+j,b=a+seg+1;k.face(a,a+1,b);k.face(b,a+1,b+1)}}

/* ---------- the root itself ---------- */
export function root(B,pts,{r=0.05,into=[],seed=1,lod=0,rings=true,tip=false,ends=[],small=f=>f(),leaves=1}={}){
  const R=mulberry32(hashStr('nim'+seed+pts.length)),n=pts.length,seg=lod>1?4:lod?5:8,W=lod?0:0.013,D=[],L=[];
  for(let i=0;i<n-1;i++){const q=sub(pts[i+1],pts[i]);L.push(len(q));D.push(norm(q))}
  // stations along it: straight stretches with a knuckle every half meter or so, and an arc at each bend
  let turn=0;const S=[],put=(p,k=0,sh=0)=>S.push({p,k,sh,a:turn}),cut=i=>i<=0||i>=n-1?0:Math.min(0.16,L[i-1]*0.45,L[i]*0.45),knuckles=[];
  for(let i=0;i<n-1;i++){
    const a=cut(i),b=cut(i+1),l=L[i]-a-b,at=t=>add(pts[i],D[i],a+t),[u,v]=across(D[i]),ph=R()*9;
    const bend=t=>{const w=W*Math.sin(Math.min(1,Math.max(0,t/l))*Math.PI);return add(add(at(t),u,Math.sin(t*2.7+ph)*w),v,Math.cos(t*3.3+ph)*w)};
    put(at(0));if(!lod){let t=0.16+R()*0.25;while(t<l-0.12){const big=0.10+R()*0.17;turn=R()*TAU;put(bend(t-r*0.9));put(bend(t-r*0.25),big*0.7);put(bend(t+r*0.1),big,0.55);put(bend(t+r*0.4),big*0.7);put(bend(t+r*1.1));knuckles.push({p:bend(t),i,t});t+=0.34+R()*0.42}}
    else if(l>1.6)for(let t=1.2;t<l-0.5;t+=1.4)put(bend(t),0.1);
    put(at(l));
    if(i<n-2){const c=pts[i+1],p=add(c,D[i],-b),q=add(c,D[i+1],b),m=lod?1:4;for(let j=1;j<=m;j++){const t=j/(m+1);put(add(add(add([0,0,0],p,(1-t)**2),c,2*t*(1-t)),q,t*t),0.05)}}
  }
  let far=0;const run=S.map((s,i)=>far+=i?len(sub(s.p,S[i-1].p)):0),ph=R()*9;
  // honey to cream along its length, dark in the creases; a tip that still grows is thin and green
  tube(B,S.map(s=>s.p),(f,i)=>r*(1+0.05*Math.sin(run[i]*4.3+ph)+0.035*Math.sin(run[i]*9.7+ph*2))*(tip?1-0.75*Math.max(0,(run[i]-far+0.6)/0.6):1),(f,i)=>{let c=mix(HONEY,CREAM,0.62+0.38*Math.sin(run[i]*1.7+ph));c=mix(c,GREEN,0.30*Math.max(0,Math.sin(run[i]*0.9+ph*1.7))**2);return tip?mix(c,GREEN,clamp((run[i]-far+0.5)/0.45,0,1)):c},seg,i=>[S[i].k,S[i].a,S[i].sh]);
  if(lod>1)return;
  // rings that led it round the corners, brackets on the way
  small(()=>{
    for(let i=0;i<n-1;i++){const a=cut(i),b=cut(i+1),l=L[i]-a-b,w=into[i],at=t=>add(pts[i],D[i],a+t);if(l<0.06)continue;
      if(rings&&i>0&&L[i]>0.3)ring(B,at(0.01),D[i],r);if(rings&&i<n-2&&L[i]>0.3)ring(B,at(l-0.01),D[i],r);
      if(w){const m=Math.max(l>0.7?1:0,Math.round(l/1.5));for(let j=0;j<m;j++)bracket(B,at(l*(j+0.5)/m),D[i],r*1.05,w)}}
    if(lod)return;
    // a thin young root wound along it now and then, rootlets that hold on to the wall, leaves at the joints
    for(let i=0;i<n-1;i++){const w=into[i],l=L[i];if(l<0.9)continue;const [u,v]=across(D[i]),m=Math.ceil(l/1.5)+(R()<0.5?1:0);
      for(let j=0;j<m;j++){const s=0.6+R()*0.7,t0=0.15+R()*Math.max(0,l-s-0.3),turn=(0.7+R()*0.8)*TAU*(R()<0.5?-1:1),a0=R()*TAU,c=mix(CREAM,HONEY,R());tube(B,Array.from({length:13},(_,q)=>{const f=q/12,a=a0+turn*f,e=r*(1.08+0.12*Math.sin(f*Math.PI));return add(add(add(pts[i],D[i],t0+s*f),u,Math.cos(a)*e),v,Math.sin(a)*e)}),f=>r*0.24*Math.sin(Math.min(1,f*5,(1-f)*5)*1.57+0.02),()=>c,4)}}
    for(const q of knuckles){const w=into[q.i];
      if(w&&R()<0.8){const d=norm(w),h=len(w),s=D[q.i];for(let j=0,m=2+(R()*3|0);j<m;j++){const e=(R()-0.5)*0.22,o=cross(d,s),g=(j-(m-1)/2)*0.06+(R()-0.5)*0.03,a=add(add(q.p,d,r*0.7),o,Math.sign(g)*r*0.45),z=add(add(add(q.p,d,h-0.004),s,e),o,g*1.6),k=add(add(add(q.p,d,h*0.8),s,e*0.4),o,g);tube(B,[a,k,z,add(add(z,s,e*0.5),o,g*0.8)],f=>r*(0.21-0.17*f),()=>CREAM,4)}}
      if(leaves&&R()<0.30*leaves){const w2=w?norm(w).map(v=>-v):[0,1,0];if(R()<0.35)shoot(B,add(q.p,w2,r*0.8),w2,D[q.i],0.10+R()*0.08,r*0.22,R);else for(let j=0;j<2;j++)leaf(B,add(q.p,w2,r*0.9),norm(add(add(w2,D[q.i],(j?1:-1)*(0.5+R()*0.5)),[0,1,0],0.35)),0.075+R()*0.055,R)}}
  });
  for(const e of ends)small(()=>e(B));
}

/* ---------- the seed in its cupboard: stands on the floor against a wall, looks to -z ---------- */
export const SEEDTOP=1.22;   // where the root leaves it, above its middle, 0.1 before the wall
function*seedbox(B,it){
  const R=mulberry32(hashStr('seed'+(it.seed??1))),k=B.k,w=0.36,y0=0.50,y1=1.06,zb=0.19,zf=-0.19,c=it.m||MARBLE,back=it.c||[0.05,0.11,0.17];
  // a stone foot, two cheeks, a lintel with a little roof; dark blue within
  B.m(2,c,1,0.62).box(-w,0,zf+0.03,w,y0-0.07,zb);B.m(2,c,1,0.74);k.box(-w-0.03,y0-0.07,zf-0.03,w+0.03,y0,zb,{bevel:0.014});for(const s of [-1,1])k.box(s*(w-0.035)-0.035,y0,zf+0.01,s*(w-0.035)+0.035,y1,zb,{bevel:0.01});k.box(-w-0.03,y1,zf-0.02,w+0.03,y1+0.07,zb,{bevel:0.014});k.box(-w+0.03,y1+0.07,zf+0.02,w-0.03,y1+0.115,zb,{bevel:0.014});
  B.paint(back,0.42);k.quad([w-0.06,y0,zb-0.015],[-w+0.06,y0,zb-0.015],[-w+0.06,y1,zb-0.015],[w-0.06,y1,zb-0.015]);B.box(-w+0.07,y0,zf+0.02,-w+0.078,y1,zb,'e').box(w-0.078,y0,zf+0.02,w-0.07,y1,zb,'w');B.paint(back.map(v=>v*0.7),0.35).box(-w+0.07,y1-0.008,zf+0.02,w-0.07,y1,zb,'b');
  // carved on the foot: a root that parts in three
  B.m(2,c.map(v=>v*0.86),1,0.6);for(const s of [-1,0,1])k.tube([[0,0.38,zf+0.028],[s*0.05,0.28,zf+0.026],[s*0.16,0.19,zf+0.026],[s*0.19,0.09,zf+0.028]],t=>0.014-0.006*t,{seg:5});yield;
  // the bed: a bronze dish of dark earth and moss
  const X=-0.05,Y=y0;metal(B).turned(X,Y,-0.02,[[0.10,0],[0.17,0.02],[0.185,0.055],[0.175,0.062],[0.15,0.045]],20);B.paint([0.035,0.022,0.014],0.6);k.sphere(X,Y+0.045,-0.02,0.165,0.028,0.15,{seg:14,rings:5});for(let i=0;i<9;i++){const a=R()*TAU,q=0.09+R()*0.06;B.m(10,[0.06,0.12,0.03],0,0.75).ball(X+Math.cos(a)*q,Y+0.066,-0.02+Math.sin(a)*q*0.9,0.03+R()*0.015,0.014,0.03,6,3)}
  // the seed: dark, glossy, ribbed, a cleft at its crown like a heart's
  const s=it.s??1,sy=Y+0.075+0.13*s,rx=0.118*s,ry=0.138*s;B.paint(SEED,0.95);k.sphere(X,sy,-0.02,rx,ry,rx*0.95,{seg:28,rings:16,noise:(a,b,z)=>{const h=Math.atan2(z,a);return (1+0.030*Math.pow(Math.abs(Math.cos(h*3.5)),3))*(1-0.20*Math.exp(-(a*a*9+(1-b)*7))*Math.max(0,b)-0.10*Math.max(0,-b))}});yield;
  // the spike that holds it asleep: bright metal driven in at the crown, a ring for the hand
  const h=[0.30,0.90,-0.30],e=norm(h),p=[X+0.015,sy+ry*0.72,-0.04];B.m(13,[0.62,0.64,0.68],0,0.95);k.tube([add(p,e,-0.05),add(p,e,0.10)],t=>0.006+0.007*t,{seg:8});k.tube([add(p,e,0.095),add(p,e,0.112)],0.019,{seg:10});const u=norm(cross(e,[0,0,1])),o=add(p,e,0.138);k.tube(Array.from({length:13},(_,i)=>{const a=i/12*TAU;return add(add(o,u,Math.cos(a)*0.026),e,Math.sin(a)*0.026)}),0.006,{seg:6,caps:false});metal(B);k.tube([add(p,e,-0.004),add(p,e,0.006)],0.024,{seg:12});
  // its roots gather behind it into one, which goes up through the roof
  const T=[0,SEEDTOP-0.02,0.09];for(let i=0;i<6;i++){const a=(i/5-0.5)*2.6,x=X+Math.sin(a)*rx*0.95,z=-0.02+Math.cos(a)*rx*0.75;tube(B,[[X+Math.sin(a)*0.05,sy-ry*0.7,z*0.4],[x,sy-ry*0.55,z],[x*1.15+0.01,sy-ry*0.05,0.09],[x*0.45,sy+ry*0.9,0.115],[0,y1-0.07,0.10],[0,y1+0.03,0.09]],t=>(0.013+0.012*t)*(it.r??0.055)/0.055,t=>mix(CREAM,HONEY,t),6)}
  tube(B,[[0,y1-0.09,0.10],[0,y1,0.095],T],()=>(it.r??0.055)*0.98,()=>HONEY,8);for(let i=0;i<4;i++){const a=R()*TAU;tube(B,[[X+Math.cos(a)*rx*0.6,sy-ry*0.75,-0.02+Math.sin(a)*rx*0.6],[X+Math.cos(a)*0.13,Y+0.062,-0.02+Math.sin(a)*0.12],[X+Math.cos(a+0.4)*0.165,Y+0.058,-0.02+Math.sin(a+0.4)*0.15]],t=>0.010-0.007*t,()=>CREAM,5)}
  collar(B,[0,y1+0.115,0.09],[0,1,0],it.r??0.055);yield;
  // a leaf or two that found the daylight
  leaf(B,[X-0.06,sy-ry*0.3,0.04],norm([-0.9,0.5,-0.7]),0.10,R);leaf(B,[X+0.07,sy+0.02,0.07],norm([0.6,0.8,-0.5]),0.08,R);
  // the wiver stone in its cradle, blue and shining a little of itself
  const q=[0.185,Y+0.075,-0.045];metal(B).turned(q[0],Y,q[2],[[0.05,0],[0.055,0.012],[0.022,0.026],[0.03,0.036]],12);for(let i=0;i<3;i++){const a=i/3*TAU+0.5;k.tube([[q[0]+Math.cos(a)*0.02,Y+0.03,q[2]+Math.sin(a)*0.02],[q[0]+Math.cos(a)*0.052,Y+0.06,q[2]+Math.sin(a)*0.052],[q[0]+Math.cos(a)*0.045,Y+0.10,q[2]+Math.sin(a)*0.045]],0.006,{seg:5})}
  B.m(8,[0.16,0.42,0.72],-0.55,0.95);k.sphere(q[0],q[1]+0.012,q[2],0.046,0.058,0.046,{seg:7,rings:5});B.m(13,BLUE,0,0.9);k.tube(Array.from({length:13},(_,i)=>{const a=i/12*TAU;return [q[0]+Math.cos(a)*0.050,q[1]+0.012,q[2]+Math.sin(a)*0.050]}),0.007,{seg:5,caps:false})}

/* ---------- furniture ---------- */
const P=(w,d,h,draw)=>({size:[w,d,h],draw});
export const NIM={
  // a stretch in one room. from, to: what is at its ends: 'wall' (a collar; [kind,dx,dy,dz] looks that way), 'knot', 'spout', 'tap'; knots: grafts on the way
  nimroot:P(0.02,0.02,0,function*(B,it){
    const p=it.pts,r=it.r??0.05,n=p.length,R=mulberry32(hashStr('j'+it.seed)),way=(a,b)=>norm(sub(b,a));root(B,p,{r,into:it.into,seed:it.seed,leaves:it.leaves??1});yield;
    const end=(e,a,b)=>{if(!e)return;const d=way(a,b);if(e==='wall')collar(B,a,d,r);else if(e==='knot')knot(B,a,r*1.12,d,{R});else if(e==='spout')spout(B,a,it.look||[0,0,-1],r,it.runs)};
    end(it.from,p[0],p[1]);end(it.to,p[n-1],p[n-2]);for(const q of it.knots||[])knot(B,q.p,Math.max(r,q.r||0)*1.12,q.d,{R})}),
  nimseed:P(0.78,0.40,1.2,seedbox),
};
export const nimKit=(...n)=>Object.fromEntries((n.length?n:Object.keys(NIM)).map(q=>[q,NIM[q]]));
// a cut end that points down, capped with bronze, a lip turned out into the room
export function spout(B,p,look,r,runs){ring(B,p,[0,1,0],r,0.03);metal(B);const l=norm(look),a=add(p,[0,-1,0],0.03),b=add(add(a,[0,-1,0],0.05),l,0.03),c=add(add(a,[0,-1,0],0.07),l,0.10);B.k.tube([p,a,b,c],t=>r*(1.0-0.42*t),{seg:9});B.k.tube([add(c,l,-0.004),add(c,l,0.012)],r*0.72,{seg:9});if(runs!==undefined)trickle(B,add(c,l,0.006),runs,r*0.36)}

// a pail that stands under a tap, full nearly to its brim
function pail(B,x,g,z){B.wood([0.24,0.14,0.07]).turned(x,g,z,[[0.12,0],[0.155,0.28],[0.14,0.28],[0.125,0.2],[0.001,0.2]],10);B.iron().ring(x,g+0.07,z,0.131,0.008,10,true).ring(x,g+0.22,z,0.15,0.008,10,true);B.m(9,[0.05,0.15,0.16],0,0.8).k.disc(x,g+0.23,z,0.142,10)}
// indoors: from a hole in the wall along under the ceiling and down to a tap (nimroot-rooms.js says where)
export function roomRoot(B,o,seed){
  const p=o.pts,n=p.length,q=p[n-1],r=0.042,w=[0,0,0.085],R=mulberry32(hashStr('rr'+seed));B.k.push({x:o.x,z:o.z,yaw:o.yaw});
  root(B,p,{r,into:p.slice(1).map(()=>w),seed,leaves:1.4});collar(B,p[0],norm(sub(p[1],p[0])),r);knot(B,q,r*0.95,[0,1,0],{R,cord:false});tap(B,add(q,[0,0,-1],r*0.7),[0,0,-1],r*0.8,{reach:0.12,runs:o.use==='bucket'?0.24:undefined});
  if(o.use==='bucket')pail(B,q[0],0,q[2]-0.15);B.k.pop()}

/* ---------- out in the street: a run down a wall to a tap ---------- */
// x along the wall, the wall at z=0, seen from -z. o: {g the ground, top, at (the tap over the ground), from:'gutter'|'wall', use:'basin'|'bucket', seed, lod, off, small, mid}
export function streetRoot(B,o){
  const {g,top,at=0.98,from='wall',use='basin',seed=1,lod=0,off=0.16,r=0.056,small=f=>f(),mid=f=>f()}=o,k=B.k,y=g+at,z=-off,R=mulberry32(hashStr('st'+seed)),W=[0,0,off];
  // (whole as far up as one can look closely, plainer over that)
  const up=top-y>4?y+3:0,head=up||y,high=up?1:lod;
  mid(()=>{root(B,from==='wall'?[[0,top,-0.02],[0,top,z],[0,head,z]]:[[0,top,z],[0,head,z]],{r,into:from==='wall'?[null,W]:[W],seed,lod:high,small,leaves:2});if(up){root(B,[[0,up,z],[0,y,z]],{r,into:[W],seed:seed+1,lod,small,leaves:2});ring(B,[0,up,z],[0,1,0],r)}});
  small(()=>{
    if(from==='wall')collar(B,[0,top,0],[0,0,-1],r);else{metal(B,DARKBRONZE);k.lathe([[r*1.1,0],[r*1.3,0.05],[r*2.4,0.17],[r*2.5,0.20],[r*2.1,0.19]],8,{x:0,y:top-0.02,z});}
    knot(B,[0,y,z],r*0.95,[0,1,0],{R,lod,cord:false});tap(B,[0,y,z-r*0.8],[0,0,-1],r*0.8,{reach:0.125,runs:use==='basin'?g+0.47:use==='bucket'?g+0.24:undefined});
    if(use==='bucket')pail(B,0,g,z-0.165)});
  if(use==='basin')mid(()=>{ // half a round of stone on a foot
    const c=o.stone||[0.44,0.37,0.27],h=g+0.52,n=lod?5:9,Q=q=>Array.from({length:n+1},(_,i)=>{const a=Math.PI*(1+i/n);return [Math.cos(a)*q,Math.sin(a)*q*1.36-0.02]});B.m(1,c,0,0.8);k.box(-0.13,g-0.4,-0.24,0.13,h-0.2,0);
    const A=Q(0.34),I=Q(0.275),F=Q(0.16);for(let i=0;i<n;i++){k.quad([A[i+1][0],h-0.17,A[i+1][1]],[A[i][0],h-0.17,A[i][1]],[A[i][0],h,A[i][1]],[A[i+1][0],h,A[i+1][1]]);k.quad([F[i+1][0],h-0.27,F[i+1][1]],[F[i][0],h-0.27,F[i][1]],[A[i][0],h-0.17,A[i][1]],[A[i+1][0],h-0.17,A[i+1][1]]);
      k.quad([A[i+1][0],h,A[i+1][1]],[A[i][0],h,A[i][1]],[I[i][0],h,I[i][1]],[I[i+1][0],h,I[i+1][1]]);k.quad([I[i][0],h-0.06,I[i][1]],[I[i+1][0],h-0.06,I[i+1][1]],[I[i+1][0],h,I[i+1][1]],[I[i][0],h,I[i][1]])}
    B.m(9,[0.05,0.15,0.16],0,0.8).k.poly(I.map(([x,q])=>[x,h-0.05,q]),[0,1,0])});
}

// to a fountain with a wall of its own: out of the paving, up that wall and along it to the spout. On a bare Kit, as the wells are drawn
export function fountainRoot(k,pts,into,seed,lod=0){
  const n=pts.length,r=0.05,B={k,seed,m(id,color,y=0,ao=1){k.mat(id,{color,y,seed,ao});return B},ball(x,y,z,a,b,c,seg,rings){k.sphere(x,y,z,a,b,c,{seg,rings});return B}};
  root(B,pts,{r,into:pts.slice(1).map(()=>into),seed:'f'+seed,lod,leaves:2});if(lod)return;collar(B,[pts[0][0],0.02,pts[0][2]],[0,1,0],r);collar(B,pts[n-1],[0,1,0],r*0.9)}

/* ---------- the catalog ---------- */
// one of each on a bit of wall: the seed's cupboard, a run with its rings, a graft, a tap, and a street tap beside it
export function nimrootDraw(B){
  B.m(0,[0.55,0.46,0.33]).box(-1.6,0,0.2,3.4,2.9,0.35);
  B.k.push({x:0,z:0});for(const s of seedbox(B,{seed:3}))void s;B.k.pop();
  const w=[0,0,0.1];for(const s of NIM.nimroot.draw(B,{pts:[[0,SEEDTOP,0.1],[0,2.5,0.1],[-1.2,2.5,0.1],[-1.2,1.1,0.1]],into:[w,w,w],seed:4,r:0.055,to:'spout',knots:[{p:[0,2.5,0.1],d:[1,0,0]}]}))void s;
  for(const s of NIM.nimroot.draw(B,{pts:[[0,2.5,0.1],[1.5,2.5,0.1],[1.5,1.9,0.1]],into:[w,w],seed:5,r:0.05}))void s;
  B.k.push({x:2.5,z:0.2});streetRoot(B,{g:0,top:2.6,seed:6});B.k.pop();
}
