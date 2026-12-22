// Tropical plants and rocks grown from rules: coconut palms, jungle trees, tree ferns, banana, taro, ferns, flowering shrubs, vines and boulders.
// tropicalGeometry(kind,{seed,lod}) returns a BufferGeometry in meters with its foot at y=0:
//   position, normal, uv
//   color  linear albedo (leaves, bark)
//   aux    x how far wind bends this point (0 foot .. 1 tip), y leaf flutter, z phase, w surface: 0 bark, 1 leaf, 2 petal, 3 husk
// lod 0 is for arm's length, 1 for the middle distance, 2 for a hillside. Lods 1 and 2 of the trees and shrubs use leaf-cluster cards
// (geometry.userData.cards) that need the leaf atlas in uv. tropicalModel(kind) wraps one in a plain three.js material for the asset catalog.
import * as THREE from 'three';
import {mulberry32} from '../lib/rng.js';
import {clamp,lerp,TAU} from '../lib/math.js';
import {adaptPose} from '../lib/anim.js';

const V=(x=0,y=0,z=0)=>new THREE.Vector3(x,y,z),UP=V(0,1,0);
class Mesher{
  constructor(){this.p=[];this.n=[];this.t=[];this.c=[];this.a=[];this.i=[]}
  get count(){return this.p.length/3}
  v(p,n,u,v,c,b,f,ph,k){this.p.push(p.x,p.y,p.z);this.n.push(n.x,n.y,n.z);this.t.push(u,v);this.c.push(c[0],c[1],c[2]);this.a.push(b,f,ph,k);return this.count-1}
  tri(a,b,c){this.i.push(a,b,c)}
  quad(a,b,c,d){this.i.push(a,b,c,a,c,d)}
  build(cards=false){
    const g=new THREE.BufferGeometry(),A=(n,a,s,T=Float32Array)=>g.setAttribute(n,new THREE.BufferAttribute(new T(a),s));
    A('position',this.p,3);A('normal',this.n,3);A('uv',this.t,2);A('color',this.c,3);A('aux',this.a,4);g.setIndex(this.count>65535?new THREE.BufferAttribute(new Uint32Array(this.i),1):new THREE.BufferAttribute(new Uint16Array(this.i),1));
    g.computeBoundingSphere();g.userData.cards=cards;return g;
  }
}
const tint=(c,k,r=0,g=0)=>[c[0]*k*(1+r),c[1]*k*(1+g),c[2]*k];
const mixc=(a,b,t)=>[lerp(a[0],b[0],t),lerp(a[1],b[1],t),lerp(a[2],b[2],t)];

// a round limb along a list of points; r(t) radius, bend(t) wind weight
function limb(m,pts,r,sides,{col=()=>[0.3,0.25,0.2],bend=()=>0,phase=0,kind=0,uk=1,vk=1,lump=null}={}){
  const T=V(),N=V(),B=V(),q=V(),nn=V();let first=0,len=0;N.set(1,0,0.01);
  for(let i=0;i<pts.length;i++){
    const t=i/(pts.length-1);T.subVectors(pts[Math.min(pts.length-1,i+1)],pts[Math.max(0,i-1)]).normalize();B.crossVectors(T,N).normalize();N.crossVectors(B,T).normalize();if(i)len+=pts[i].distanceTo(pts[i-1]);
    const base=m.count;
    for(let s=0;s<=sides;s++){const a=s/sides*TAU,c=Math.cos(a),d=Math.sin(a);nn.set(0,0,0).addScaledVector(N,c).addScaledVector(B,d);const R=r(t)*(lump?lump(t,a):1);q.copy(pts[i]).addScaledVector(nn,R);m.v(q,nn,s/sides*uk,len*vk,col(t,a),bend(t),0,phase,kind)}
    if(i)for(let s=0;s<sides;s++){const a=first+s,b=base+s;m.quad(a,a+1,b+1,b)}
    first=base;
  }
}
// a blade with a folded midrib that arches over: w(t) half width, along `dir`, facing `up`
function blade(m,o,dir,up,L,w,seg,{droop=0.4,fold=0.25,twist=0,col,bend0=0.5,bend1=1,flut=1,phase=0,kind=1,soft=null,curl=0}){
  const d=dir.clone().normalize(),side=V().crossVectors(d,up).normalize(),n=V().crossVectors(side,d).normalize(),p=o.clone(),nl=V(),nr=V(),q=V(),st=L/seg;let last=-1;
  for(let i=0;i<=seg;i++){
    const t=i/seg,W=w(t),b=lerp(bend0,bend1,t),c=col(t),f=fold+curl*t;
    nl.copy(n).addScaledVector(side,f*0.9).normalize();nr.copy(n).addScaledVector(side,-f*0.9).normalize();if(soft){nl.lerp(soft,0.45).normalize();nr.lerp(soft,0.45).normalize()}
    const k=m.count;q.copy(p).addScaledVector(side,-W).addScaledVector(n,W*f);m.v(q,nl,0,t,c,b,flut*(0.3+0.7*t),phase,kind);
    m.v(p,soft?V().copy(n).lerp(soft,0.45).normalize():n,0.5,t,tint(c,1.12),b,flut*0.3*t,phase,kind);
    q.copy(p).addScaledVector(side,W).addScaledVector(n,W*f);m.v(q,nr,1,t,c,b,flut*(0.3+0.7*t),phase,kind);
    if(last>=0){m.quad(last,last+1,k+1,k);m.quad(last+1,last+2,k+2,k+1)}last=k;
    p.addScaledVector(d,st);d.y-=droop*st/L*(0.6+t);d.normalize();if(twist)side.applyAxisAngle(d,twist/seg);side.addScaledVector(d,-side.dot(d)).normalize();n.crossVectors(side,d).normalize();
  }
}
// a feather leaf: a stem that arches under its weight with leaflets hanging off both sides
function frond(m,o,dir,L,pairs,rand,{droop=0.9,leaf=0.7,width=0.032,colA,colB,hang=0.5,seg=2,phase=0,stem=0.022,stemCol=[0.20,0.22,0.06],bend=1,vee=0.35,dead=0,stemSides=4}){
  const n=14,pts=[],d=dir.clone().normalize(),p=o.clone();for(let i=0;i<=n;i++){pts.push(p.clone());p.addScaledVector(d,L/n);d.y-=droop/n*(0.45+1.3*i/n);d.normalize()}
  limb(m,pts,t=>stem*(1-0.82*t),stemSides,{col:t=>mixc(stemCol,colA,t*0.7),bend:t=>bend*(0.15+0.85*t*t),phase,kind:dead?0:1});
  const T=V(),S=V(),N=V(),q=V(),ld=V(),at=t=>{const f=clamp(t*n,0,n-0.001),i=f|0;q.lerpVectors(pts[i],pts[i+1],f-i);T.subVectors(pts[i+1],pts[i]).normalize();S.crossVectors(T,UP);if(S.lengthSq()<1e-4)S.set(1,0,0);S.normalize();N.crossVectors(S,T).normalize()};
  const roll=(rand()-0.5)*0.7;
  for(let k=0;k<pairs;k++)for(const s of [-1,1]){
    const t=0.13+0.87*(k+0.5*rand()+(s>0?0.25:0))/pairs;at(Math.min(t,0.995));const prof=Math.pow(Math.sin(Math.min(1,(t*0.93+0.07))*Math.PI),0.55)*(1-0.30*t),l=leaf*Math.max(0.16,prof)*(0.88+0.24*rand());
    ld.copy(S).multiplyScalar(s).applyAxisAngle(T,roll*0.6).addScaledVector(T,0.45+0.75*t).addScaledVector(N,vee*(1-t*0.5)+(rand()-0.5)*0.16);if(dead)ld.y-=0.8;ld.normalize();
    const c=mixc(colA,colB,clamp(rand()*0.7+t*0.35,0,1)),b=bend*(0.15+0.85*t*t);
    blade(m,q,ld,N,l,u=>width*(1-Math.pow(u,1.7))*(0.55+Math.min(1,u*5)*0.45),seg,{droop:hang*(0.7+0.6*rand()),fold:0.5,col:u=>tint(c,0.85+0.25*u),bend0:b,bend1:b+0.10,flut:1,phase:phase+k*0.37,kind:dead?3:1});
  }
}
const LEAF_A=[0.050,0.120,0.018],LEAF_B=[0.115,0.205,0.034];

function palm(seed,lod){
  const r=mulberry32(seed*977+11),m=new Mesher(),H=6.4+r()*4.6,lean=0.10+r()*0.42,az=r()*TAU,pts=[],n=lod===2?5:lod?9:18;
  for(let i=0;i<=n;i++){const t=i/n,k=lean*H*(1-Math.pow(1-t,2.2))*0.62+Math.sin(t*3.1)*0.12;pts.push(V(Math.cos(az)*k,H*t*(1-lean*0.12)-0.25*(1-t),Math.sin(az)*k))}
  limb(m,pts,t=>(0.125+0.05*(1-t))*(1+1.05*Math.exp(-t*H*2.0)),lod===2?4:lod?7:12,{col:t=>[0.31,0.27,0.22].map(c=>c*(0.85+0.25*t)),bend:t=>0.16*t*t,kind:0,uk:1,vk:0.34});
  const top=pts[n],fr=lod===2?17:23+(r()*5|0);
  for(let i=0;i<fr;i++){
    const u=(i+0.4)/fr,a=i*2.39996+r()*0.35,el=lerp(1.32,-0.62,Math.pow(u,0.86))+(r()-0.5)*0.22,L=lerp(3.0,4.7,Math.min(1,u*2.4))*(0.9+0.2*r());
    const d=V(Math.cos(a)*Math.cos(el),Math.sin(el),Math.sin(a)*Math.cos(el)),old=clamp((u-0.80)/0.2,0,1),A=mixc(LEAF_A,[0.13,0.14,0.032],old*0.7),B=mixc(LEAF_B,[0.22,0.20,0.05],old*0.7);
    frond(m,top.clone().addScaledVector(d,0.10),d,L,lod===2?11:lod?24:50,r,{droop:lerp(0.55,1.35,u),leaf:lerp(0.6,1.0,Math.min(1,u*2)),width:lod===2?0.17:lod?0.085:0.038,colA:A,colB:B,hang:lerp(0.35,1.5,u),seg:lod?1:3,phase:a,stem:lod===2?0.04:0.034,stemSides:lod?3:5,bend:1,vee:lerp(0.5,0.2,u)});
  }
  if(lod<2){for(let i=0;i<3+r()*4;i++){const a=r()*TAU,d=V(Math.cos(a)*0.45,-0.75,Math.sin(a)*0.45);frond(m,top.clone().add(V(0,-0.12,0)),d,2.9+r(),lod?12:26,r,{droop:0.5,leaf:0.6,width:lod?0.06:0.026,colA:[0.24,0.165,0.085],colB:[0.34,0.25,0.14],hang:1.4,seg:lod?1:2,phase:a,stem:0.03,stemCol:[0.22,0.15,0.08],bend:0.5,dead:1,stemSides:3})}
    const nuts=4+(r()*6|0);for(let i=0;i<nuts;i++){const a=i/nuts*TAU+r()*0.6,c=top.clone().add(V(Math.cos(a)*0.25,-0.22-r()*0.2,Math.sin(a)*0.25)),rip=r();ball(m,c,0.115+r()*0.035,1.18,lod?6:10,mixc([0.13,0.19,0.03],[0.33,0.21,0.08],rip),0.18,3)}}
  return m.build();
}
function ball(m,c,R,sy,seg,col,bend,kind){
  const n=V(),q=V(),rows=Math.max(4,seg*0.6|0),b0=m.count;
  for(let j=0;j<=rows;j++)for(let i=0;i<=seg;i++){const a=i/seg*TAU,e=j/rows*Math.PI;n.set(Math.sin(e)*Math.cos(a),Math.cos(e),Math.sin(e)*Math.sin(a));q.copy(c).add(V(n.x*R,n.y*R*sy,n.z*R));m.v(q,n,i/seg,j/rows,tint(col,0.8+0.3*(1-j/rows)),bend,0,0,kind)}
  for(let j=0;j<rows;j++)for(let i=0;i<seg;i++){const a=b0+j*(seg+1)+i;m.quad(a,a+1,a+seg+2,a+seg+1)}
}
// a leaf-cluster card: a square of the leaf atlas (column `cell` of 4) turned any way, its shading borrowed from the crown it sits on
function card(m,c,n,roll,S,cell,col,soft,bend,phase){
  const s=V().crossVectors(n,Math.abs(n.y)>0.9?V(1,0,0):UP).normalize().applyAxisAngle(n,roll),t=V().crossVectors(n,s),q=V(),k=m.count,sn=n.clone().multiplyScalar(n.dot(soft)<0?-1:1).lerp(soft,0.55).normalize();
  for(const [x,y] of [[-1,-1],[1,-1],[1,1],[-1,1]]){q.copy(c).addScaledVector(s,x*S).addScaledVector(t,y*S);const nn=sn.clone().addScaledVector(s,x*0.30).addScaledVector(t,y*0.30).normalize();m.v(q,nn,(cell+0.5+x*0.49)/4,0.5+y*0.49,col,bend,0.6,phase,1)}
  m.quad(k,k+1,k+2,k+3);
}
// a jungle tree: buttressed trunk, forking limbs, and a crown of leaves gathered in clumps
const TREES={
  canopy:{H:[11,16],crown:[4.8,2.6],trunk:0.34,clumps:27,leaf:[0.30,0.10],A:[0.040,0.098,0.014],B:[0.105,0.185,0.028],cell:0,bare:0.60},
  round:{H:[6.5,10],crown:[3.3,2.9],trunk:0.22,clumps:24,leaf:[0.26,0.115],A:[0.045,0.110,0.022],B:[0.115,0.205,0.040],cell:1,bare:0.42},
  feather:{H:[8,13],crown:[4.4,1.6],trunk:0.24,clumps:24,leaf:[0.17,0.050],A:[0.060,0.128,0.020],B:[0.150,0.225,0.040],cell:2,bare:0.68},
  plumeria:{H:[3.6,5],crown:[2.2,1.4],trunk:0.15,clumps:14,leaf:[0.30,0.075],A:[0.055,0.125,0.022],B:[0.110,0.200,0.045],cell:0,bare:0.50,flower:[[0.86,0.80,0.66],[0.90,0.58,0.08]]},
};
function tree(kind,seed,lod){
  const K=TREES[kind],r=mulberry32(seed*1319+kind.length*77),m=new Mesher(),H=lerp(...K.H,r()),R=K.crown[0]*(0.85+0.3*r()),Ry=K.crown[1]*(0.85+0.3*r()),top=H-Ry*0.55,C=V((r()-0.5)*H*0.14,top,(r()-0.5)*H*0.14);
  const n=lod===2?3:lod?6:12,pts=[],w1=r()*TAU,wob=0.10+0.18*r();for(let i=0;i<=n;i++){const t=i/n;pts.push(V(C.x*t*t+Math.sin(t*4+w1)*wob*t,(H*K.bare)*t-0.3*(1-t),C.z*t*t+Math.cos(t*3.3+w1)*wob*t))}
  const bark=[0.235,0.19,0.145],butt=5,bp=r()*TAU;
  limb(m,pts,t=>K.trunk*(1-0.42*t)*(1+0.9*Math.exp(-t*H*0.9)),lod===2?4:lod?6:14,{col:t=>tint(bark,0.75+0.35*t),bend:t=>0.06*t*t,uk:2,vk:0.5,lump:lod?null:(t,a)=>1+0.75*Math.exp(-t*H*0.8)*Math.pow(Math.abs(Math.cos(a*butt*0.5+bp)),5)});
  const fork=pts[n],clumps=[];
  for(let i=0;i<K.clumps;i++){const u=(i+0.5)/K.clumps,a=i*2.39996+r()*0.5,y=1-u*1.25,s=Math.sqrt(Math.max(0,1-y*y))*(0.55+0.55*r());clumps.push({p:V(C.x+Math.cos(a)*R*s,C.y+y*Ry*(0.7+0.5*r()),C.z+Math.sin(a)*R*s),s:(0.60+0.75*r())*R*0.36,ph:r()*TAU,k:0.82+0.36*r()})}
  if(lod<2)for(let i=0;i<clumps.length;i+=lod?3:1){const c=clumps[i].p,mid=fork.clone().lerp(c,0.45).add(V((r()-0.5)*0.5,0.35*Ry*(0.4+r()*0.4),(r()-0.5)*0.5)),P=[];for(let k=0;k<=5;k++){const t=k/5;P.push(fork.clone().multiplyScalar((1-t)*(1-t)).addScaledVector(mid,2*t*(1-t)).addScaledVector(c,t*t))}limb(m,P,t=>K.trunk*0.40*(1-0.84*t),lod?3:6,{col:()=>bark,bend:t=>0.06+0.22*t,phase:clumps[i].ph,vk:0.5})}
  const nr=V(),q=V(),soft=V();
  for(const c of clumps){
    const cnt=lod===2?5:lod?30:Math.round(118*(kind==='feather'?1.35:1));
    for(let i=0;i<cnt;i++){
      nr.set(r()*2-1,r()*2-1,r()*2-1);if(nr.lengthSq()>1){i--;continue}const l=nr.length();nr.multiplyScalar(1/Math.max(l,0.01));q.copy(nr).multiplyScalar(c.s*(lod===2?0.55:0.35+0.65*Math.pow(l,0.5)));q.y*=0.62;const inner=clamp(q.length()/c.s,0,1);q.add(c.p);
      soft.subVectors(q,C);soft.x/=R;soft.y=soft.y/Ry+0.35;soft.z/=R;const out=clamp(soft.length(),0,1.2);soft.normalize();
      const shade=clamp(0.42+0.40*out*(0.5+0.5*soft.y)+0.22*inner,0.35,1.08)*c.k,col=tint(mixc(K.A,K.B,r()),shade*(lod?1.05:1)),bend=0.22+0.25*inner;
      if(lod){const s=lod===2?c.s*(0.80+0.3*r()):c.s*0.42;card(m,q,V(nr.x,nr.y*0.8+0.25,nr.z).normalize(),r()*TAU,s,lod===2?3:K.cell,col,soft,bend,c.ph+i)}
      else{const d=V(nr.x+(r()-0.5)*0.9,nr.y*0.5-0.1+(r()-0.5)*0.6,nr.z+(r()-0.5)*0.9).normalize();const L=K.leaf[0]*(0.75+0.5*r()),W=K.leaf[1]*(0.8+0.4*r());
        blade(m,q,d,V((r()-0.5)*0.9,1,(r()-0.5)*0.9).normalize(),L,u=>W*Math.pow(Math.sin(Math.min(1,u*0.94+0.06)*Math.PI),0.8),2,{droop:0.7,fold:0.28,col:()=>col,bend0:bend,bend1:bend+0.05,flut:0.8,phase:c.ph+i*0.7,soft})}
    }
    if(K.flower&&lod<2)for(let k=0;k<(lod?2:4);k++){const o=c.p.clone().add(V((r()-0.5)*c.s,c.s*0.55,(r()-0.5)*c.s));flower(m,o,V((r()-0.5)*0.6,1,(r()-0.5)*0.6).normalize(),0.085,K.flower,lod?1:2,5,0.35)}
  }
  return m.build(lod>0);
}
function flower(m,o,up,R,[c0,c1],seg,petals,bend,cup=0.5){
  const s=V().crossVectors(up,Math.abs(up.y)>0.95?V(1,0,0):UP).normalize(),t=V().crossVectors(up,s);
  for(let i=0;i<petals;i++){const a=i/petals*TAU,d=V().addScaledVector(s,Math.cos(a)).addScaledVector(t,Math.sin(a)).addScaledVector(up,cup).normalize();blade(m,o,d,up,R,u=>R*0.46*Math.sin(Math.min(1,u*0.86+0.12)*Math.PI),seg,{droop:0.8,fold:0.15,twist:0.25,col:u=>mixc(c1,c0,clamp(u*2.2-0.35,0,1)),bend0:bend,bend1:bend+0.02,flut:0.4,phase:i,kind:2})}
}
function fern(seed,lod){
  const r=mulberry32(seed*613+5),m=new Mesher(),n=lod?9:12+(r()*6|0),S=0.75+0.5*r();
  for(let i=0;i<n;i++){const a=i*2.39996+r()*0.5,u=i/n,el=lerp(1.25,0.45,u)+(r()-0.5)*0.2,d=V(Math.cos(a)*Math.cos(el),Math.sin(el),Math.sin(a)*Math.cos(el)),k=mixc([0.055,0.13,0.018],[0.13,0.235,0.038],r());
    frond(m,V(Math.cos(a)*0.03,0,Math.sin(a)*0.03),d,S*(0.75+0.45*r()),lod?9:26,r,{droop:1.35,leaf:0.22*S,width:lod?0.032:0.0135,colA:tint(k,0.85),colB:tint(k,1.2),hang:0.35,seg:lod?1:2,phase:a,stem:0.006,stemCol:[0.10,0.09,0.03],bend:0.55,vee:0.15,stemSides:3})}
  return m.build();
}
function treefern(seed,lod){
  const r=mulberry32(seed*271+3),m=new Mesher(),H=2.4+r()*2.4,pts=[],lx=(r()-0.5)*0.8,lz=(r()-0.5)*0.8;for(let i=0;i<=8;i++){const t=i/8;pts.push(V(lx*t*t,H*t-0.2*(1-t),lz*t*t))}
  limb(m,pts,t=>0.105+0.05*Math.exp(-t*5),lod?5:9,{col:()=>[0.105,0.07,0.045],bend:t=>0.1*t*t,uk:1,vk:1.4});const n=lod?13:19;
  for(let i=0;i<n;i++){const a=i*2.39996,u=i/n,el=lerp(1.1,-0.12,u),d=V(Math.cos(a)*Math.cos(el),Math.sin(el),Math.sin(a)*Math.cos(el)),k=mixc([0.05,0.125,0.018],[0.12,0.22,0.036],r());frond(m,pts[8].clone(),d,1.9+0.7*r(),lod===2?9:lod?16:40,r,{droop:1.1,leaf:0.50,width:lod===2?0.11:lod?0.055:0.026,colA:tint(k,0.85),colB:tint(k,1.15),hang:0.5,seg:lod?1:2,phase:a,stem:0.014,stemCol:[0.09,0.07,0.025],bend:0.8,vee:0.12,stemSides:3})}
  return m.build();
}
function banana(seed,lod){
  const r=mulberry32(seed*431+9),m=new Mesher(),H=1.5+r()*1.3,pts=[];for(let i=0;i<=5;i++)pts.push(V(Math.sin(i*0.4)*0.05,H*i/5-0.15,0));limb(m,pts,t=>0.12*(1-0.45*t),lod?6:10,{col:t=>mixc([0.23,0.20,0.09],[0.16,0.24,0.06],t),bend:t=>0.12*t,kind:1});
  const n=8+(r()*3|0);for(let i=0;i<n;i++){const a=i*2.39996+r()*0.3,u=i/n,el=lerp(1.38,0.55,u),d=V(Math.cos(a)*Math.cos(el),Math.sin(el),Math.sin(a)*Math.cos(el)),L=1.9+0.9*r(),W=0.27+0.08*r(),old=u>0.86,c=old?[0.26,0.22,0.06]:mixc([0.065,0.150,0.018],[0.135,0.245,0.035],r()),ph=r()*9;
    blade(m,pts[5].clone(),d,UP,L,t=>W*(t<0.14?0.10+0.1*t:Math.pow(Math.sin(clamp((t-0.12)/0.9,0,1)*Math.PI),0.55)*(lod?1:1-0.16*Math.max(0,Math.sin(t*41+ph))*(t>0.3?1:0))+0.01),lod?6:18,{droop:lerp(0.9,1.9,u),fold:0.34,curl:-0.25,twist:(r()-0.5)*0.9,col:t=>tint(c,0.88+0.2*t),bend0:0.25,bend1:1.1,flut:1.2,phase:ph})}
  return m.build();
}
function taro(seed,lod){
  const r=mulberry32(seed*733+1),m=new Mesher(),n=9+(r()*7|0);
  for(let i=0;i<n;i++){const a=i*2.39996+r(),u=i/n,L=0.75+0.65*r()*(1-u*0.4),el=lerp(1.35,0.75,u),d=V(Math.cos(a)*Math.cos(el),Math.sin(el),Math.sin(a)*Math.cos(el)),P=[],p=V();for(let k=0;k<=5;k++){P.push(p.clone());p.addScaledVector(d,L/5);d.y-=0.06}
    limb(m,P,()=>0.012,3,{col:()=>[0.12,0.16,0.045],bend:t=>0.5*t,kind:1,phase:a});const o=P[5],W=0.19+0.10*r(),dn=V(Math.cos(a),-0.50,Math.sin(a)).normalize(),c=mixc([0.032,0.095,0.018],[0.105,0.21,0.036],r());
    blade(m,o.clone().addScaledVector(dn,-W*0.55),dn,UP,W*2.6,t=>W*(t<0.22?0.62+1.7*t:Math.pow(1-(t-0.22)/0.78,0.72)),lod?3:9,{droop:0.55,fold:0.22,col:t=>tint(c,0.95+0.15*t),bend0:0.5,bend1:0.75,flut:1,phase:a})}
  return m.build();
}
// low flowering shrub (hibiscus red, bougainvillea magenta, or plain)
const BLOOM={hibiscus:[[0.74,0.030,0.028],[0.32,0.008,0.03]],bougain:[[0.70,0.035,0.33],[0.80,0.12,0.45]],plain:null};
function shrub(seed,lod,bloom='plain'){
  const r=mulberry32(seed*877+bloom.length),m=new Mesher(),R=0.85+0.6*r(),Hh=0.8+0.6*r(),B=BLOOM[bloom],A=[0.042,0.105,0.018],C=[0.115,0.205,0.036],soft=V(),q=V();
  const cnt=lod===2?9:lod?52:620;
  if(!lod)for(let i=0;i<9;i++){const a=r()*TAU,e=V(Math.cos(a)*R*0.7,Hh*(0.5+0.5*r()),Math.sin(a)*R*0.7);limb(m,[V(0,-0.1,0),e.clone().multiplyScalar(0.5).add(V(0,0.12,0)),e],t=>0.022*(1-0.7*t),4,{col:()=>[0.17,0.13,0.09],bend:t=>0.3*t})}
  for(let i=0;i<cnt;i++){const a=r()*TAU,y=r(),s=Math.sqrt(1-y*y*0.92)*(0.45+0.55*Math.sqrt(r()));q.set(Math.cos(a)*R*s,0.10+y*Hh*(0.65+0.35*r()),Math.sin(a)*R*s);soft.set(q.x/R,q.y/Hh+0.25,q.z/R).normalize();const col=tint(mixc(A,C,r()),0.50+0.55*clamp(q.length()/R,0,1)),b=0.15+0.35*y;
    if(lod)card(m,q,V(soft.x+(r()-0.5),soft.y,soft.z+(r()-0.5)).normalize(),r()*TAU,(lod===2?0.62:0.33)*R,1,col,soft,b,i);
    else blade(m,q,V(soft.x+(r()-0.5)*0.9,soft.y*0.6-0.1,soft.z+(r()-0.5)*0.9).normalize(),V((r()-0.5)*0.6,1,(r()-0.5)*0.6).normalize(),0.13+0.07*r(),u=>0.048*Math.pow(Math.sin(Math.min(1,u*0.93+0.07)*Math.PI),0.75),2,{droop:0.6,fold:0.25,col:()=>col,bend0:b,bend1:b+0.04,phase:i,soft})}
  if(B){const n=lod===2?7:bloom==='bougain'?(lod?46:150):(lod?12:17);for(let i=0;i<n;i++){const a=r()*TAU,y=0.25+0.75*r(),s=Math.sqrt(1-y*y*0.9);q.set(Math.cos(a)*R*s*1.0,0.14+y*Hh*1.03,Math.sin(a)*R*s*1.0);soft.set(q.x/R,q.y/Hh*0.8,q.z/R).normalize();const k=lod===2?2.6:1;
    if(bloom==='bougain')flower(m,q,soft,0.055*k*(lod?1.35:1),[mixc(B[0],B[1],r()),B[0]],1,3,0.45,1.0);else{flower(m,q,soft,0.082*k,B,lod?1:3,5,0.45,0.35);if(!lod)limb(m,[q.clone(),q.clone().addScaledVector(soft,0.085)],()=>0.004,3,{col:t=>t>0.5?[0.85,0.6,0.1]:[0.75,0.15,0.12],bend:()=>0.45,kind:2})}}}
  return m.build(lod>0);
}
// a red heliconia: paddle leaves with hanging lobster-claw bracts
function heliconia(seed,lod){
  const r=mulberry32(seed*389+2),m=new Mesher(),n=6+(r()*4|0);
  for(let i=0;i<n;i++){const a=i*2.39996,el=1.15-0.25*r(),d=V(Math.cos(a)*Math.cos(el),Math.sin(el),Math.sin(a)*Math.cos(el)),c=mixc([0.045,0.125,0.02],[0.11,0.215,0.036],r());blade(m,V(d.x*0.05,0,d.z*0.05),d,UP,1.35+0.6*r(),t=>t<0.35?0.012:0.125*Math.pow(Math.sin(clamp((t-0.33)/0.68,0,1)*Math.PI),0.6)+0.002,lod?5:12,{droop:0.8,fold:0.3,col:()=>c,bend0:0.05,bend1:0.9,phase:a})}
  for(let i=0;i<2+(r()*2|0);i++){const a=r()*TAU,P=[],d=V(Math.cos(a)*0.25,1,Math.sin(a)*0.25).normalize(),p=V(),h=1.1+0.4*r();for(let k=0;k<=6;k++){P.push(p.clone());p.addScaledVector(d,h/6);d.x+=Math.cos(a)*0.09;d.z+=Math.sin(a)*0.09;d.y-=0.10*(k>3?2.2:0.3);d.normalize()}
    limb(m,P,()=>0.012,4,{col:t=>mixc([0.12,0.18,0.04],[0.5,0.04,0.03],t),bend:t=>0.5*t,kind:1});const side=V(-Math.sin(a),0,Math.cos(a));for(let k=0;k<(lod?5:9);k++){const t=0.62+0.38*k/9,o=P[4].clone().lerp(P[6],clamp((t-0.6)/0.4,0,1));blade(m,o,V().copy(side).multiplyScalar(k&1?1:-1).add(V(0,0.35,0)).normalize(),V(Math.cos(a),0.2,Math.sin(a)),0.17-0.008*k,u=>0.026*(1-u)*(0.6+u),lod?1:3,{droop:-0.6,fold:0.7,col:u=>mixc([0.66,0.018,0.012],[0.80,0.52,0.05],clamp(u*2-1.1,0,1)),bend0:0.5,bend1:0.52,flut:0.1,kind:2})}}
  return m.build();
}
// vines that hang down a cliff or a branch
function vine(seed,lod){
  const r=mulberry32(seed*557+4),m=new Mesher(),n=lod?5:9;for(let i=0;i<n;i++){const x=(r()-0.5)*1.8,L=2.2+4.2*r(),z=r()*0.25,s=lod?7:26*L/4|0;limb(m,[V(x,0,z),V(x+(r()-0.5)*0.3,-L*0.5,z+0.05),V(x+(r()-0.5)*0.4,-L,z)],()=>0.008,3,{col:()=>[0.12,0.10,0.05],bend:t=>0.35*t});
    for(let k=0;k<s;k++){const t=k/s,a=r()*TAU,o=V(x+(r()-0.5)*0.14,-L*t,z+0.06),c=mixc([0.04,0.10,0.018],[0.11,0.205,0.036],r());blade(m,o,V(Math.cos(a)*0.6,-0.8,Math.abs(Math.sin(a))*0.7+0.1).normalize(),V(0,0.3,1),(lod?0.36:0.14)*(1.1-0.5*t),u=>(lod?0.15:0.055)*Math.sin(Math.min(1,u*0.9+0.09)*Math.PI),lod?1:2,{droop:0.3,fold:0.2,col:()=>c,bend0:0.35*t,bend1:0.35*t+0.05,phase:k})}}
  return m.build();
}
// a boulder: a sphere cut by random planes, then roughened
function rock(seed,lod){
  const r=mulberry32(seed*199+17),g0=new THREE.IcosahedronGeometry(1,lod===2?4:lod?11:26),src=g0.attributes.position,key=new Map(),m=new Mesher(),cuts=[];
  for(let i=0;i<17;i++){const n=V(r()*2-1,(r()*2-1)*0.9,r()*2-1).normalize();cuts.push([n,0.58+0.36*r()])}
  const sx=0.85+0.45*r(),sy=0.62+0.3*r(),sz=0.85+0.35*r(),ph=r()*20,p=V(),h=(x,y,z)=>Math.sin(x*1.7+ph)*Math.sin(y*1.9+ph*1.3)*Math.sin(z*1.6+ph*0.7),idx=[];
  for(let i=0;i<src.count;i++){p.fromBufferAttribute(src,i);const k=(p.x*4096|0)+','+(p.y*4096|0)+','+(p.z*4096|0);let q=key.get(k);
    if(q===undefined){let R=1.05;for(const [n,d] of cuts){const c=p.dot(n);if(c>0.05){const t=d/c;if(t<R)R=R-(R-t)*0.93}}R+=0.035*h(p.x*3,p.y*3,p.z*3)+0.018*h(p.x*8,p.y*8,p.z*8)+0.008*h(p.x*19,p.y*21,p.z*18);q=m.v(V(p.x*R*sx,p.y*R*sy+sy*0.45,p.z*R*sz),p,0,0,[0.3,0.28,0.26],0,0,0,0);key.set(k,q)}idx.push(q)}
  m.i=idx;const g=m.build();g.computeVertexNormals();g0.dispose();return g;
}
export const TROPICAL={
  palm,fern,treefern,banana,taro,heliconia,vine,rock,
  canopy:(s,l)=>tree('canopy',s,l),round:(s,l)=>tree('round',s,l),feather:(s,l)=>tree('feather',s,l),plumeria:(s,l)=>tree('plumeria',s,l),
  shrub:(s,l)=>shrub(s,l),hibiscus:(s,l)=>shrub(s,l,'hibiscus'),bougain:(s,l)=>shrub(s,l,'bougain'),
};
export const tropicalGeometry=(kind,{seed=1,lod=0}={})=>TROPICAL[kind](seed,lod);
export function tropicalModel(kind,{seed=1}={}){
  const g=new THREE.Group(),m=new THREE.Mesh(tropicalGeometry(kind,{seed}),new THREE.MeshStandardMaterial({vertexColors:true,roughness:0.75,side:THREE.DoubleSide}));m.castShadow=m.receiveShadow=true;g.add(m);
  g.userData.pose=t=>{m.rotation.z=Math.sin(t*0.9)*0.012;m.rotation.x=Math.sin(t*0.7+1)*0.010};return adaptPose(g,[]);
}
