// The living things of Aritor: the tidewalker, the padayipm, the basodor, the jecooth, the bruskav and the city's silent people. They face -z, stand on
// y=0 and are built in meters in the mesh format of docs/aritor.md (position, normal, uv, color, mt, fc).
//
// Each one is a set of rigid parts, so the room can draw crowds with instancing and the catalog Group is put together from the same parts:
//   lifeParts(kind,{seed,lod}) / citizenParts({role,seed,lod,sex}) -> [{name,geometry,pivot:[x,y,z],parent,glow}]   (also .kind and .info)
//     pivot is in model space at rest; a part's vertices are relative to its own pivot; parent is a part name or null. Cached: do not dispose.
//   poseParts(parts,t,{speed,state}) -> {partName:{r:[rx,ry,rz],p:[dx,dy,dz],s:[sx,sy,sz]}, root:{...}}   (missing entries are at rest)
//   partMatrices(parts,pose,out) -> one Matrix4 per part in model space: multiply by the creature's world matrix and set the instance.
// A part with `glow` (eyes that catch light) should be drawn with that much of its own color as emission.
import * as THREE from 'three';
import {TAU,clamp,lerp,smoothstep as ss} from '../lib/math.js';
import {mulberry32} from '../lib/rng.js';
import {adaptPose,sway,bob,blink} from '../lib/anim.js';
import {sdEllipsoid,sdRoundCone,smin,smax,noise,setSeed,getSeed,sculptIndexed,simplify} from '../sculpt.js';

/* ---------- mesh building ---------- */
const rgb=h=>{const c=new THREE.Color(h);return [c.r,c.g,c.b]};
const mix=(a,b,k)=>{k=clamp(k,0,1);return [a[0]+(b[0]-a[0])*k,a[1]+(b[1]-a[1])*k,a[2]+(b[2]-a[2])*k]};
const tone=(c,k)=>[c[0]*k,c[1]*k,c[2]*k];
const add=(a,b,k=1)=>[a[0]+b[0]*k,a[1]+b[1]*k,a[2]+b[2]*k],dif=(a,b)=>[a[0]-b[0],a[1]-b[1],a[2]-b[2]];
const cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]],unit=a=>{const l=Math.hypot(a[0],a[1],a[2])||1;return [a[0]/l,a[1]/l,a[2]/l]};
// material ids of the mesh format; GLASS with a parameter glows at night, which only the padayipm's eyes want
const TIMBER=4,GOLD=5,CLOTH=6,GLASS=7,SKIN=14,PAINT=15;

class Geo{
  constructor(seed=0){this.p=[];this.n=[];this.u=[];this.c=[];this.m=[];this.i=[];this.seed=seed}
  get count(){return this.p.length/3}
  v(q,n,u,v,c,mat,par,ao){this.p.push(q[0],q[1],q[2]);this.n.push(n[0],n[1],n[2]);this.u.push(u,v);this.c.push(c[0],c[1],c[2]);this.m.push(mat,par,this.seed,ao);return this.count-1}
  // smooth normals of everything added since vertex `b` and index `f`; `weld` lists vertex pairs that are the same point
  smooth(b,f,weld=[]){const P=this.p,N=this.n;for(let i=b*3;i<N.length;i++)N[i]=0;
    for(let i=f;i<this.i.length;i+=3){const [x,y,z]=[this.i[i]*3,this.i[i+1]*3,this.i[i+2]*3],n=cross([P[y]-P[x],P[y+1]-P[x+1],P[y+2]-P[x+2]],[P[z]-P[x],P[z+1]-P[x+1],P[z+2]-P[x+2]]);for(const k of [x,y,z])for(let q=0;q<3;q++)N[k+q]+=n[q]}
    for(const [a,c] of weld)for(let q=0;q<3;q++){const s=N[a*3+q]+N[c*3+q];N[a*3+q]=N[c*3+q]=s}
    for(let i=b*3;i<N.length;i+=3){const l=Math.hypot(N[i],N[i+1],N[i+2])||1;N[i]/=l;N[i+1]/=l;N[i+2]/=l}}
  geometry(pivot=[0,0,0]){
    const g=new THREE.BufferGeometry(),A=(a,s)=>new THREE.BufferAttribute(new Float32Array(a),s),p=this.p.slice();for(let i=0;i<p.length;i++)p[i]-=pivot[i%3];
    g.setAttribute('position',A(p,3));g.setAttribute('normal',A(this.n,3));g.setAttribute('uv',A(this.u,2));g.setAttribute('color',A(this.c,3));g.setAttribute('mt',A(this.m,4));g.setAttribute('fc',A(new Float32Array(this.count*4),4));
    g.setIndex(this.count>65535?new THREE.Uint32BufferAttribute(this.i,1):new THREE.Uint16BufferAttribute(this.i,1));g.computeBoundingBox();g.computeBoundingSphere();return g}
}
// A tube through stations [x,y,z,rx,ry=rx,color]: rx is across, ry up (or front to back on an upright limb). Two stations in one place make a sharp
// change of color. o: seg, color (rgb or f(i,angle,point)), mat, par, ao (number or f(point,normalAngle)), round (how far the end caps bulge), shape(angle,i) radius factor
function loft(g,st,{seg=8,color,mat=SKIN,par=0,ao=1,round=0.45,cap0=true,cap1=true,shape}={}){
  // far models: three stations at most and open ends
  if(g.low){if(st.length>3)st=[st[0],st[st.length>>1],st[st.length-1]];cap0=cap1=false}
  const b=g.count,f=g.i.length,N=st.length,weld=[],same=(a,c)=>Math.hypot(a[0]-c[0],a[1]-c[1],a[2]-c[2])<1e-6;let along=0;
  const col=(i,a,q)=>st[i][5]||(typeof color==='function'?color(i,a,q):color),shade=(q,a)=>typeof ao==='function'?ao(q,a):ao,ax=[];
  for(let i=0;i<N;i++){let a=i-1,c=i+1;while(a>=0&&same(st[a],st[i]))a--;while(c<N&&same(st[c],st[i]))c++;const s=st[i],p=a<0?s:st[a],n=c>=N?s:st[c];
    const T=unit(dif(n,p)),ref=Math.abs(T[1])>0.8?[0,0,1]:[0,1,0],side=unit(cross(ref,T)),up=cross(T,side),ry=s[4]??s[3];ax.push({T,side,up});
    if(i)along+=Math.hypot(s[0]-st[i-1][0],s[1]-st[i-1][1],s[2]-st[i-1][2]);
    for(let j=0;j<=seg;j++){const an=j/seg*TAU,k=shape?shape(an,i):1,q=add(add(s,side,Math.cos(an)*s[3]*k),up,Math.sin(an)*ry*k);g.v(q,up,j/seg*TAU*(s[3]+ry)/2,along,col(i,an,q),mat,par,shade(q,an))}
    weld.push([b+i*(seg+1),b+i*(seg+1)+seg])}
  for(let i=0;i<N-1;i++){if(same(st[i],st[i+1])&&st[i][3]===st[i+1][3])continue;for(let j=0;j<seg;j++){const k=b+i*(seg+1)+j;g.i.push(k,k+1,k+seg+2,k,k+seg+2,k+seg+1)}}
  g.smooth(b,f,weld);
  for(const [on,i,dir] of [[cap0,0,-1],[cap1,N-1,1]]){if(!on||st[i][3]<0.0015)continue;const s=st[i],T=ax[i].T,q=add(s,T,dir*Math.min(s[3],s[4]??s[3])*round),m=g.v(q,[T[0]*dir,T[1]*dir,T[2]*dir],0,along,col(i,0,q),mat,par,shade(q,0));
    for(let j=0;j<seg;j++){const k=b+i*(seg+1)+j;if(dir>0)g.i.push(k,k+1,m);else g.i.push(k+1,k,m)}}
}
// a limb or rod between points with radii: tube(g,[[x,y,z,r,ry],...]) with fewer words
const tube=(g,st,color,o)=>loft(g,st,{color,...o});
// a box with flat faces: center and half sizes
function box(g,c,[x,y,z],color,mat){for(let a=0;a<3;a++)for(const s of [-1,1]){const n=[0,0,0],u=(a+1)%3,v=(a+2)%3,h=[x,y,z],b=g.count;n[a]=s;for(const [i,j] of [[-1,-1],[1,-1],[1,1],[-1,1]]){const q=c.slice();q[a]+=s*h[a];q[u]+=i*h[u]*s;q[v]+=j*h[v];g.v(q,n,i*h[u],j*h[v],color,mat,0,0.9+0.1*j)}g.i.push(b,b+1,b+2,b,b+2,b+3)}}
// an ellipsoid
function ball(g,c,r,color,{seg=8,rings=5,...o}={}){const [rx,ry,rz]=r,st=[];for(let i=0;i<=rings;i++){const e=-Math.PI/2+Math.PI*(i+0.02*(i?i===rings?-1:0:1))/rings,k=Math.max(0.02,Math.cos(e));st.push([c[0],c[1]+Math.sin(e)*ry,c[2],rx*k,rz*k])}loft(g,st,{seg,color,round:0,...o})}
// a thin two-sided sheet through a grid P[i][j] of points
function sheet(g,P,color,{mat=SKIN,par=0,ao=1,thick=0.002}={}){
  const R=P.length,C=P[0].length;
  for(const side of [1,-1]){const b=g.count,f=g.i.length;for(let i=0;i<R;i++)for(let j=0;j<C;j++)g.v(P[i][j],[0,1,0],i/(R-1),j/(C-1),typeof color==='function'?color(i/(R-1),j/(C-1),side):color,mat,par,ao);
    for(let i=0;i<R-1;i++)for(let j=0;j<C-1;j++){const k=b+i*C+j;if(side>0)g.i.push(k,k+1,k+C+1,k,k+C+1,k+C);else g.i.push(k,k+C+1,k+1,k,k+C,k+C+1)}
    g.smooth(b,f);for(let v=b;v<g.count;v++)for(let q=0;q<3;q++)g.p[v*3+q]+=g.n[v*3+q]*thick}
}
// a lock of hair or fur: a tapering blade from root through mid to tip, w wide
function lock(g,root,mid,tip,w,c0,c1,o={}){
  const from=g.count,d=unit(dif(tip,root)),out=unit(dif(mid,add(root,dif(tip,root),0.5))),a=unit(cross(d,Math.hypot(...out)>0.1?out:[0,0,1]));
  sheet(g,[[add(root,a,-w/2),add(root,a,w/2)],[add(mid,a,-w*0.36),add(mid,a,w*0.36)],[add(tip,a,-w*0.04),add(tip,a,w*0.04)]],(u)=>mix(c0,c1,u*u),o);
  // o.n: shade the whole lock as part of the body it hangs from, whichever way the blade happens to face
  if(o.n)for(let v=from;v<g.count;v++)g.n.splice(v*3,3,...unit(o.n));
}
// A smooth body from a signed distance field, meshed once and kept (by key) as plain points, then colored per vertex: color(point,normal) -> rgb.
const SHAPES=new Map();
function sculpted(g,key,sdf,bounds,cell,target,color,{mat=SKIN,par=0,ao=0}={}){
  let S=SHAPES.get(key);
  if(!S){const seed=getSeed();setSeed(911);const raw=sculptIndexed(sdf,bounds,cell),m=simplify(raw,target),e=cell*0.5,n=m.P.length/3,N=new Float32Array(n*3),A=new Float32Array(n);
    for(let i=0;i<n;i++){const x=m.P[i*3],y=m.P[i*3+1],z=m.P[i*3+2],d=unit([sdf(x+e,y,z)-sdf(x-e,y,z),sdf(x,y+e,z)-sdf(x,y-e,z),sdf(x,y,z+e)-sdf(x,y,z-e)]);N.set(d,i*3);
      let occ=0,w=1;const R=ao||cell*9;for(let k=1;k<=4;k++){const h=R*k/4;occ+=w*Math.max(0,h-sdf(x+d[0]*h,y+d[1]*h,z+d[2]*h))/R;w*=0.7}A[i]=clamp(1-0.75*occ,0.35,1)}
    setSeed(seed);S={P:m.P,T:m.T,N,A};SHAPES.set(key,S)}
  const b=g.count,{P,T,N,A}=S;
  for(let i=0;i<P.length/3;i++){const q=[P[i*3],P[i*3+1],P[i*3+2]],n=[N[i*3],N[i*3+1],N[i*3+2]];g.v(q,n,q[0]+q[2],q[1],color(q,n),mat,par,A[i])}
  for(let i=0;i<T.length;i++)g.i.push(b+T[i]);
}
// a sculpted body drawn at a place and scale (heads and hair are meshed about their own center)
function stamped(g,at,s,key,sdf,bounds,cell,target,color,o){
  const m=new Geo(0);sculpted(m,key,sdf,bounds,cell,target,color,o);const b=g.count;
  for(let i=0;i<m.count;i++)g.v(add(at,[m.p[i*3],m.p[i*3+1],m.p[i*3+2]],s),m.n.slice(i*3,i*3+3),m.u[i*2],m.u[i*2+1],m.c.slice(i*3,i*3+3),m.m[i*4],m.m[i*4+1],m.m[i*4+3]);
  for(const k of m.i)g.i.push(b+k);
}
// where a ray from outside meets a field: used to root hair and to wrap straps around a body
function hit(sdf,from,dir,max=3){let s=0;for(let i=0;i<80&&s<max;i++){const q=add(from,dir,s),d=sdf(q[0],q[1],q[2]);if(d<0.002)return q;s+=Math.max(0.003,d*0.8)}return null}
// signed distance helpers: ellipsoid at a center, cone between points
const El=(x,y,z,c,r)=>sdEllipsoid(x-c[0],y-c[1],z-c[2],r[0],r[1],r[2]),Co=(x,y,z,a,b,r1,r2)=>sdRoundCone(x,y,z,a[0],a[1],a[2],b[0],b[1],b[2],r1,r2);

// parts in order of creation; p(name,pivot,parent) returns the Geo to draw into
function partSet(seed,low){const list=[];const p=(name,pivot,parent=null,extra)=>{const g=new Geo(seed);g.low=low;list.push({name,pivot,parent,g,...extra});return g};
  p.list=list;p.done=(kind,info={})=>{const out=list.map(({g,...q})=>({...q,geometry:g.geometry(q.pivot)}));out.kind=kind;out.info=info;return out};return p}

/* ---------- tidewalker: a shellfish 35 cm across ---------- */
function tidewalker(p,r,lod){
  const hi=!lod,brown=rgb(0x55301a),slate=rgb(0x33454f),pale=rgb(0x8f7c62),deep=rgb(0x25180f),leg=rgb(0x6a4730),tip=rgb(0x2b1d14),black=rgb(0x0a0908);
  const hue=r(),shellA=mix(brown,slate,hue*0.5),shellB=mix(slate,brown,hue*0.3);
  const body=p('shell',[0,0.075,0]);
  {const R=hi?14:3,S=hi?48:10,rx=0.108,rz=0.086,top=[],col=[];
    for(let i=0;i<=R;i++){const t=Math.max(0.03,i/R),row=[],cr=[];for(let j=0;j<=S;j++){const a=j/S*TAU,rib=hi?Math.pow(Math.abs(Math.sin(a*9)),0.5):0.6,ring=hi?0.5+0.5*Math.sin(t*26+Math.sin(a*3)):0.5,
      k=1+(rib-0.6)*0.09*t+(i===R?0.02:0),h=0.066*Math.pow(Math.max(0,1-t*t),0.55)*(1+(rib-0.6)*0.22*ss(0.1,0.6,t))+(ring-0.5)*0.0035*t+(t>0.92?0.004:0);
      row.push([Math.cos(a)*rx*t*k,0.072+h,Math.sin(a)*rz*t*k*(Math.sin(a)<0?0.92:1.06)+0.004*Math.sin(a*14)*ss(0.8,1,t)*(Math.sin(a)<0?1:0)]);
      let c=mix(shellA,shellB,ss(0.25,0.8,t));c=tone(c,0.55+0.6*rib+0.25*(ring-0.5));c=mix(c,pale,ss(0.92,1,t)*0.45+(noise(a*9,t*14,3)>0.8&&t>0.45?0.3:0));cr.push(c)}top.push(row);col.push(cr)}
    sheet(body,top,(u,v)=>col[Math.round(u*R)][Math.round(v*S)],{par:0.75,thick:0.0015});
    // the underside and the face plate
    ball(body,[0,0.07,0.004],[0.096,0.022,0.074],mix(pale,brown,0.45),{seg:hi?16:6,rings:hi?6:3,par:0.5,ao:0.7});
    if(hi){ball(body,[0,0.068,-0.065],[0.045,0.016,0.018],deep,{seg:10,rings:4,par:0.8});for(const s of [-1,1])tube(body,[[s*0.012,0.064,-0.078,0.006],[s*0.006,0.052,-0.092,0.004],[s*0.002,0.046,-0.094,0.002]],leg,{seg:5,par:0.8})}}
  for(const s of [-1,1]){const n=s<0?'L':'R';
    const e=p('eye'+n,[s*0.028,0.09,-0.068],'shell');tube(e,[[s*0.028,0.09,-0.068,0.0075],[s*0.035,0.116,-0.082,0.005],[s*0.040,0.138,-0.090,0.0055]],leg,{seg:hi?6:3,par:0.7});
    if(hi){ball(e,[s*0.041,0.146,-0.091],[0.011,0.012,0.011],black,{seg:8,rings:5,mat:GLASS});ball(e,[s*0.044,0.151,-0.0995],[0.0028,0.0028,0.0022],rgb(0xd8e4e0),{seg:5,rings:3})}
    else ball(e,[s*0.041,0.145,-0.091],[0.011,0.012,0.011],black,{seg:4,rings:2,mat:GLASS});
    const big=s>0?1.25:0.95,c=p('claw'+n,[s*0.068,0.062,-0.055],'shell');
    tube(c,[[s*0.068,0.062,-0.055,0.011],[s*0.108,0.052,-0.088,0.0095],[s*0.086,0.048,-0.118,0.010]],leg,{seg:hi?7:3,par:0.7});
    tube(c,[[s*0.090,0.048,-0.112,0.012*big],[s*0.070,0.050,-0.130,0.020*big,0.016*big],[s*0.048,0.050,-0.142,0.010*big]],(i)=>mix(shellA,pale,i*0.2),{seg:hi?8:3,par:0.8});
    if(hi){tube(c,[[s*0.053,0.057,-0.141,0.007*big],[s*0.034,0.061,-0.156,0.0045*big],[s*0.018,0.052,-0.158,0.001]],pale,{seg:6,par:0.8});tube(c,[[s*0.055,0.040,-0.140,0.006*big],[s*0.037,0.037,-0.154,0.0035*big],[s*0.022,0.045,-0.157,0.001]],tip,{seg:6,par:0.8})}
    for(let i=0;i<3;i++){const z=-0.022+i*0.040,out=[0.160,0.175,0.158][i],zz=z+(i-1)*0.038,root=[s*0.078,0.068,z],g=p('leg'+n+i,root,'shell');
      tube(g,[[...root,0.012],[s*0.125,0.100-i*0.004,(z+zz)/2,0.0095]],leg,{seg:hi?6:3,par:0.7,cap1:hi});
      tube(g,[[s*0.125,0.100-i*0.004,(z+zz)/2,0.0105],[s*(out-0.010),0.052,zz,0.0075],[s*out,0.003,zz+(i-1)*0.006,0.0015]],(k)=>k>1?tip:mix(leg,slate,k*0.35),{seg:hi?6:3,par:0.7,cap0:hi,cap1:false})}
  }
  return p.done('tidewalker');
}

/* ---------- padayipm: black, masked, ringed tail, gliding skin ---------- */
function padayipm(p,r,lod){
  const hi=!lod,fur=rgb(0x17161c),sheen=rgb(0x2b2d3c),silver=rgb(0x8d8b90),pale=rgb(0xb7b3ae),skin=rgb(0x55504f),black=rgb(0x050506),inner=rgb(0x5a3d42);
  const grain=(q,n,c)=>tone(c,0.82+0.45*noise(q[0]*160,q[1]*160,q[2]*70)+(n[1]>0.6?0.12:0));
  const torso=(x,y,z)=>smin(smin(El(x,y,z,[0,0.195,-0.075],[0.078,0.080,0.11]),El(x,y,z,[0,0.200,0.11],[0.095,0.098,0.115]),0.07),Co(x,y,z,[0,0.215,-0.10],[0,0.265,-0.175],0.062,0.050),0.035)+(noise(x*70,y*70,z*40)-0.5)*0.006;
  const body=p('body',[0,0.19,0.12]);
  sculpted(body,'pady-body'+lod,torso,[-0.14,0.06,-0.26,0.14,0.34,0.26],hi?0.009:0.02,hi?1300:56,(q,n)=>grain(q,n,mix(mix(fur,sheen,ss(0.2,0.9,n[1])),silver,ss(-0.4,-0.9,n[1])*0.55+ss(-0.13,-0.2,q[2])*ss(0.22,0.19,q[1])*0.4)));
  if(hi)for(let i=0;i<90;i++){const a=r()*Math.PI,z=-0.14+r()*0.33,d=[-Math.cos(a),-Math.sin(a),0],q=hit(torso,[Math.cos(a)*0.3,0.19+Math.sin(a)*0.3,z],d,0.4);if(q)lock(body,add(q,d,0.006),add(add(q,d,-0.006),[0,0,1],0.022),add(add(q,d,-0.004),[0,-0.008,1],0.045),0.015,fur,sheen)}
  const head=p('head',[0,0.255,-0.165],'body'),HC=[0,0.29,-0.215];
  {const sdf=(x,y,z)=>{const ax=Math.abs(x);let d=El(x,y,z,HC,[0.078,0.070,0.072]);d=smin(d,El(ax,y,z,[0.052,0.268,-0.205],[0.040,0.032,0.038]),0.028);d=smin(d,Co(x,y,z,[0,0.274,-0.255],[0,0.262,-0.322],0.040,0.015),0.022);d=smin(d,El(ax,y,z,[0.030,0.318,-0.262],[0.026,0.012,0.016]),0.016);
      return smax(d,-sdEllipsoid(ax-0.036,y-0.299,z+0.292,0.020,0.018,0.016),0.008)};
    sculpted(head,'pady-head'+lod,sdf,[-0.12,0.2,-0.36,0.12,0.39,-0.12],hi?0.0042:0.012,hi?3400:84,(q,n)=>{const ax=Math.abs(q[0]),[x,y,z]=q;let c=mix(fur,sheen,ss(0.3,0.9,n[1]));
      const brow=ss(0.015,0,Math.abs(y-0.329+ax*0.22))*ss(0.008,0.016,ax)*ss(0.075,0.055,ax)*ss(-0.23,-0.25,z),cheek=ss(0.018,0.004,Math.abs(y-0.258))*ss(0.02,0.035,ax)*ss(-0.20,-0.23,z),muz=ss(-0.283,-0.298,z)*ss(0.285,0.268,y);
      c=mix(c,pale,Math.max(brow,cheek*0.85,muz));const mask=ss(0.022,0.012,Math.abs(y-0.296+ax*0.16))*ss(0.072,0.058,ax)*ss(-0.235,-0.255,z);c=mix(c,black,mask);
      c=mix(c,fur,ss(0.012,0.004,ax)*ss(0.284,0.292,y));return grain(q,n,c)})}
  ball(head,[0,0.266,-0.337],[0.012,0.010,0.009],black,{seg:hi?8:4,rings:hi?4:2,mat:GLASS});
  for(const s of [-1,1]){
    const E=[s*0.052,0.340,-0.205],T=[s*0.084,0.415,-0.196];
    tube(head,[[...E,0.030,0.013],[s*0.070,0.378,-0.200,0.024,0.009],[...T,0.003]],fur,{seg:hi?8:3,par:0});
    if(hi){tube(head,[[s*0.055,0.350,-0.214,0.017,0.004],[s*0.069,0.376,-0.212,0.014,0.003],[s*0.079,0.398,-0.204,0.002]],inner,{seg:8});for(let i=0;i<5;i++)lock(head,add(T,[-s*0.004,-0.012,0],1),[s*(0.088+i*0.004),0.43,-0.197+i*0.003],[s*(0.09+i*0.008),0.445+r()*0.02,-0.19],0.009,fur,sheen);
      for(let i=0;i<8;i++){const y=0.248+i*0.006;lock(head,[s*0.070,y+0.012,-0.205],[s*0.093,y,-0.19],[s*0.11,y-0.018+r()*0.01,-0.17],0.016,fur,silver)}
      for(let i=0;i<3;i++)tube(head,[[s*0.018,0.258-i*0.006,-0.316,0.0007],[s*0.070,0.262-i*0.016,-0.31,0.0005],[s*0.11,0.252-i*0.022,-0.292,0.0002]],pale,{seg:3,cap0:false,cap1:false})}
  }
  const eyes=p('eyes',[0,0.299,-0.28],'head',{glow:0.85});
  for(const s of [-1,1]){ball(eyes,[s*0.0345,0.2985,-0.2805],[0.0116,0.0112,0.011],rgb(0xc9d84a),{seg:hi?10:4,rings:hi?6:2,mat:GLASS,par:1});
    if(hi){ball(head,[s*0.0360,0.2985,-0.2912],[0.0048,0.0068,0.0018],black,{seg:6,rings:4,mat:GLASS});ball(head,[s*0.0326,0.3025,-0.2924],[0.0024,0.0024,0.0014],rgb(0xffffff),{seg:5,rings:3,mat:PAINT})}}
  for(const s of [-1,1]){const n=s<0?'L':'R';
    const S=[s*0.066,0.185,-0.095],El_=[s*0.095,0.108,-0.072],W=[s*0.088,0.034,-0.125];
    const a=p('arm'+n,S,'body');tube(a,[[...S,0.042],[s*0.088,0.145,-0.078,0.032],[...El_,0.023]],fur,{seg:hi?8:3});
    const f=p('fore'+n,El_,'arm'+n);tube(f,[[...El_,0.024],[s*0.093,0.070,-0.100,0.019],[...W,0.013]],fur,{seg:hi?8:3});
    tube(f,[[...W,0.012],[s*0.088,0.020,-0.134,0.011]],skin,{seg:hi?8:3,cap0:false});
    ball(f,[s*0.088,0.018,-0.136],[0.016,0.010,0.020],skin,{seg:hi?8:3,rings:hi?4:2});
    if(hi)for(let k=0;k<4;k++){const u=(k-1.5)*0.010;tube(f,[[s*0.088+u*0.8,0.018,-0.146,0.0045],[s*0.088+u*1.5,0.017,-0.163,0.0036],[s*0.088+u*1.9,0.004,-0.174,0.0022]],skin,{seg:5})}
    const H=[s*0.072,0.180,0.115],K=[s*0.110,0.108,0.050],A=[s*0.098,0.040,0.150];
    const th=p('leg'+n,H);tube(th,[[...H,0.050,0.058],[s*0.102,0.138,0.075,0.038,0.042],[...K,0.022]],fur,{seg:hi?9:3});
    const sh=p('shin'+n,K,'leg'+n);tube(sh,[[...K,0.022],[s*0.102,0.072,0.112,0.016],[...A,0.012]],fur,{seg:hi?7:3});
    tube(sh,[[...A,0.013],[s*0.100,0.014,0.120,0.015,0.011],[s*0.102,0.010,0.075,0.016,0.008]],(i)=>i?skin:fur,{seg:hi?7:3});
    if(hi)for(let k=0;k<4;k++){const u=(k-1.5)*0.009;tube(sh,[[s*0.102+u,0.010,0.078,0.0042],[s*0.102+u*1.7,0.008,0.052,0.0034],[s*0.102+u*2,0.002,0.040,0.0016]],skin,{seg:4})}
    // the gliding skin, from wrist to ankle; drawn spread, the pose tucks it away
    const m=p('mem'+n,[s*0.066,0.175,0.01],'body'),N=hi?10:2,rows=[];
    for(let i=0;i<=N;i++){const t=i/N,z=lerp(-0.115,0.175,t),x=0.215-0.075*Math.sin(t*Math.PI)+0.03*t,row=[];for(let j=0,J=hi?3:2;j<=J;j++){const v=j/J;row.push([s*lerp(0.062,x,v),0.175-Math.sin(v*Math.PI)*0.012-0.006*v,z])}rows.push(row)}
    sheet(m,rows,(u,v)=>mix(fur,v>0.9?silver:sheen,v>0.9?0.5:v*0.8),{par:0.1,thick:0.0016});
  }
  // the tail: three bushy lengths, ringed
  const L=[[0,0.205,0.195],[0,0.200,0.395],[0,0.225,0.585],[0,0.285,0.76]],rad=[0.036,0.088,0.092,0.006],per=hi?3:1;
  for(let k=0;k<3;k++){const g=p('tail'+(k+1),L[k],k?'tail'+k:'body'),st=[],n=per*2;let was=null;
    for(let i=0;i<=n;i++){const t=i/n,u=(k+t)/3,q=add(L[k],dif(L[k+1],L[k]),t),R=u<0.4?lerp(rad[0],rad[1],ss(0,0.4,u)):u<0.7?lerp(rad[1],rad[2],(u-0.4)/0.3):lerp(rad[2],0.014,Math.pow((u-0.7)/0.3,1.8)),band=(k*n+i)%(hi?4:2)<(hi?2:1),c=u>0.88?black:band?silver:fur;
      if(was&&was!==c)st.push([...q,R,R,was]);st.push([...q,R,R,c]);was=c}
    loft(g,st,{seg:hi?14:4,color:fur,shape:(a,i)=>1+(hi?0.14*Math.sin(a*7+i*2.3+k)+0.08*Math.sin(a*13+i):0),round:0.8});
    if(hi)for(let i=0;i<44;i++){const t=r(),u=(k+t)/3,q=add(L[k],dif(L[k+1],L[k]),t),a=r()*TAU,R=(u<0.4?lerp(rad[0],rad[1],ss(0,0.4,u)):u<0.7?lerp(rad[1],rad[2],(u-0.4)/0.3):lerp(rad[2],0.014,(u-0.7)/0.3)),d=[Math.cos(a),Math.sin(a),0],c=u>0.88?black:Math.floor((k+t)*6)%4<2?silver:fur;
      lock(g,add(q,d,R*0.8),add(add(q,d,R*1.12),[0,0.006,0.028],1),add(add(q,d,R*1.18),[0,0.012,0.062],1),0.022,c,tone(c,1.25))}}
  return p.done('padayipm');
}

/* ---------- basodor: an armored swimmer with great rayed fins, 5 m long, 14 m across ---------- */
function basodor(p,r,lod){
  const hi=!lod,shell=rgb(0x2c4d55),deep=rgb(0x122830),rust=rgb(0xa9643f),sand=rgb(0xcbb592),web=rgb(0x3d6d78),rose=rgb(0xc07a62),ray=rgb(0x1e3540),black=rgb(0x040607),strap=rgb(0x4a2614),gold=rgb(0xc9a14a),rope=rgb(0x8a7050);
  const hue=r()*0.35,armor=mix(shell,rgb(0x3a3f5c),hue);
  const mottle=(q,c)=>tone(mix(c,deep,ss(0.55,0.72,noise(q[0]*3,q[1]*3,q[2]*3))*0.7),0.85+0.35*noise(q[0]*11,q[1]*11,q[2]*11));
  // one plate of armor: a shell open underneath whose back edge flares over the next
  const plate=(g,z0,z1,w0,w1,h0,h1,y,n,rim)=>{const M=hi?26:4,rows=[],N=hi?n:1;
    for(let i=0;i<=N;i++){const t=i/N,z=lerp(z0,z1,t),flare=1+0.07*ss(0.6,1,t),w=lerp(w0,w1,t)*flare,h=lerp(h0,h1,t)*flare,row=[];
      for(let j=0;j<=M;j++){const a=-0.42+(Math.PI+0.84)*j/M,c=Math.cos(a),s=Math.sin(a),ridge=hi?Math.exp(-Math.pow((a-Math.PI/2)*7,2))*0.09+Math.exp(-Math.pow((Math.abs(a-Math.PI/2)-0.72)*9,2))*0.04:0,k=1+ridge;
        row.push([Math.sign(c)*Math.pow(Math.abs(c),0.8)*w*k,y+Math.sign(s)*Math.pow(Math.abs(s),0.85)*h*k,z+(rim?0.10*ss(0.5,1,t)*Math.abs(c):0)])}rows.push(row)}
    sheet(g,rows,(u,v)=>{const q=rows[Math.round(u*N)][Math.round(v*M)],c=mix(armor,deep,ss(0.35,0,u)*0.6);return mottle(q,u>0.86?mix(c,rust,0.85):v<0.12||v>0.88?mix(c,sand,0.6):c)},{par:0.55,thick:0.008});
  };
  const core=p('body',[0,0.95,0]);
  plate(core,-2.45,-1.75,0.20,0.66,0.14,0.50,0.95,6);plate(core,-1.85,-0.85,0.70,0.84,0.53,0.64,0.95,7,true);plate(core,-0.95,-0.15,0.80,0.80,0.57,0.60,0.95,5,true);
  // the soft belly and the small paddling legs under it
  loft(core,[[0,0.84,-2.35,0.12,0.09],[0,0.80,-1.6,0.56,0.36],[0,0.82,-0.6,0.70,0.45],[0,0.86,0.4,0.55,0.38],[0,0.92,1.4,0.34,0.25],[0,0.98,2.2,0.12,0.10]],{seg:hi?18:5,color:(i,a,q)=>mottle(q,Math.sin(a)<-0.3?sand:mix(sand,deep,0.75)),ao:0.75});
  for(let i=0;i<(hi?6:2);i++)for(const s of [-1,1]){const z=-1.45+i*(hi?0.46:1.4);tube(core,[[s*0.38,0.62,z,0.09],[s*0.56,0.28,z+0.14,0.055],[s*0.50,0.03,z+0.40,0.012]],(k)=>mix(rust,sand,k*0.4),{seg:hi?6:3})}
  // head: rostrum, eyes on stalks, jaw feelers
  tube(core,[[0,1.12,-2.30,0.10,0.07],[0,1.19,-2.62,0.055,0.04],[0,1.30,-2.92,0.006]],mix(armor,rust,0.5),{seg:hi?8:4});
  if(hi)for(let i=0;i<4;i++)tube(core,[[0,1.22+i*0.04,-2.55+i*0.22,0.035],[0,1.34+i*0.055,-2.62+i*0.22,0.004]],rust,{seg:5});
  for(const s of [-1,1]){tube(core,[[s*0.28,1.12,-2.12,0.11],[s*0.44,1.22,-2.36,0.075],[s*0.52,1.27,-2.46,0.08]],armor,{seg:hi?8:4});ball(core,[s*0.56,1.29,-2.50],[0.13,0.13,0.13],black,{seg:hi?14:5,rings:hi?9:3,mat:GLASS});
    if(hi){ball(core,[s*0.61,1.35,-2.605],[0.026,0.026,0.02],rgb(0xbfe4dc),{seg:6,rings:4,mat:PAINT});for(let i=0;i<4;i++)tube(core,[[s*(0.08+i*0.06),0.80,-2.25+i*0.03,0.035],[s*(0.13+i*0.09),0.60,-2.55,0.02],[s*(0.10+i*0.11),0.42+r()*0.1,-2.62+r()*0.15,0.004]],(k)=>mix(sand,rust,k*0.5),{seg:5})}
    // long trailing feelers, in three lengths
    const F=[[s*0.20,1.14,-2.34],[s*1.00,1.62,-1.90],[s*1.55,1.66,-0.20],[s*1.80,1.40,1.70],[s*1.90,1.10,3.20]],n=s<0?'L':'R';
    const a=p('feelA'+n,F[0],'body'),b=p('feelB'+n,F[2],'feelA'+n),c=p('feelC'+n,F[3],'feelB'+n),fc=mix(rust,sand,0.25);
    tube(a,[[...F[0],0.06],[s*0.55,1.50,-2.36,0.045],[...F[1],0.038],[...F[2],0.030]],fc,{seg:hi?6:3});tube(b,[[...F[2],0.030],[...F[3],0.020]],fc,{seg:hi?6:3});tube(c,[[...F[3],0.020],[...F[4],0.004]],mix(fc,sand,0.6),{seg:hi?5:3});
  }
  // the abdomen, segment by segment, and the tail fan
  const Z=[-0.25,0.35,0.90,1.40,1.85,2.25],W=[0.76,0.66,0.55,0.43,0.32,0.22],H=[0.56,0.48,0.40,0.32,0.24,0.17];let above='body';
  for(let i=0;i<5;i++){const name='seg'+(i+1),g=p(name,[0,0.95,Z[i]+0.05],above);plate(g,Z[i]-0.06,Z[i+1]+0.04,W[i],W[i]*0.93,H[i],H[i]*0.93,0.95+i*0.012,4,true);
    if(i)loft(g,[[0,0.90+i*0.015,Z[i]-0.08,W[i]*0.78,H[i]*0.72],[0,0.93+i*0.015,Z[i+1],W[i+1]*0.8,H[i+1]*0.7]],{seg:hi?12:3,color:(k,a,q)=>mottle(q,Math.sin(a)<-0.2?sand:deep)});above=name}
  // fins: rays from a root, a web between them, cut into hinged lengths along x
  const tail=p('tail',[0,1.0,2.22],above);
  {const rays=hi?7:3,N=hi?5:1;for(let k=0;k<rays;k++){const a=(k/(rays-1)-0.5)*1.9,L=1.35-Math.abs(a)*0.25,tipP=[Math.sin(a)*L,1.0+0.05*Math.cos(a*2),2.22+Math.cos(a)*L];
      tube(tail,[[Math.sin(a)*0.12,1.0,2.22,0.045],[...tipP,0.006]],ray,{seg:hi?5:3});
      if(k){const a0=((k-1)/(rays-1)-0.5)*1.9,L0=1.35-Math.abs(a0)*0.25,rows=[];for(let i=0;i<=N;i++){const t=i/N,row=[];for(let j=0;j<=4;j++){const v=j/4,aa=lerp(a0,a,v),R=lerp(0.1,lerp(L0,L,v)*(1-0.13*Math.sin(v*Math.PI)),t);row.push([Math.sin(aa)*R,1.0+0.05*Math.cos(aa*2)*t,2.22+Math.cos(aa)*R])}rows.push(row)}sheet(tail,rows,(u)=>mix(web,rose,u*u),{par:0.35,thick:0.006})}}}
  // fin(name, side, root chord, reach, sweep, cuts)
  const fin=(name,s,x0,z0,z1,x1,tipz,cuts,nRay,y)=>{
    const lead=u=>[lerp(x0,x1,u),lerp(z0,tipz,Math.pow(u,1.7))-Math.sin(u*Math.PI)*0.28*(x1-x0)/6],trail=u=>[lerp(x0,x1*0.985,u),lerp(z1,tipz+0.12,Math.pow(u,0.8))+Math.sin(u*Math.PI)*0.42*(x1-x0)/6];
    // the outer edge is scalloped between the rays
    const at=(u,v)=>{const a=lead(u),b=trail(u),sc=1-ss(0.6,1,v)*0.16*Math.abs(Math.sin(u*Math.PI*nRay))*Math.sin(u*Math.PI*0.95);return [s*a[0],y+0.05*Math.sin(v*Math.PI)*(1-u)+(hi?0.012*Math.sin(v*11)*u:0),lerp(a[1],lerp(a[1],b[1],sc),v)]};
    let parent='body';
    for(let k=0;k<cuts.length-1;k++){const a=cuts[k],b=cuts[k+1],g=p(name+(k+1),[s*lerp(x0,x1,a),y,(z0+z1)/2],parent),N=hi?9:1,M=hi?8:2,rows=[];parent=name+(k+1);
      for(let i=0;i<=N;i++){const u=lerp(a,b,i/N),row=[];for(let j=0;j<=M;j++)row.push(s>0?at(u,j/M):at(u,1-j/M));rows.push(row)}
      sheet(g,rows,(uu,vv)=>{const u=lerp(a,b,uu),v=s>0?vv:1-vv;let c=mix(web,rose,ss(0.45,1,v)*0.8+ss(0.7,1,u)*0.6);c=mix(c,deep,ss(0.35,0,u)*0.5+(Math.sin(u*34+v*5)>0.75&&v>0.25?0.3:0));return tone(c,0.85+0.3*noise(u*30,v*14,s*4))},{par:0.35,thick:0.007});
      // the leading spine and the rays fanning out to the back edge
      const spine=[];for(let i=0;i<=(hi?6:1);i++){const u=lerp(a,b,i/(hi?6:1)),q=at(u,0);spine.push([q[0],q[1],q[2],lerp(0.13,0.015,Math.pow(u,0.6))*(x1/7+0.15)])}tube(g,spine,(i,an,q)=>mottle(q,armor),{seg:hi?7:3,par:0.5});
      for(let m=1;m<nRay;m+=hi?1:2){const ue=m/nRay,us=ue*0.55,lo=Math.max(a,us),up=Math.min(b,ue);if(up-lo<0.02)continue;const st=[];for(let i=0;i<=(hi?4:1);i++){const u=lerp(lo,up,i/(hi?4:1)),v=Math.pow(clamp((u-us)/(ue-us),0,1),0.65),q=at(u,v);st.push([q[0],q[1]+0.012,q[2],lerp(0.042,0.008,v)*(x1/7+0.2)])}tube(g,st,mix(ray,rust,0.25),{seg:hi?5:3,cap0:false,cap1:false})}}
  };
  for(const s of [-1,1]){const n=s<0?'L':'R';fin('fin'+n,s,0.66,-1.65,-0.05,7.0,1.35,[0,0.34,0.67,1],8,0.90);fin('hind'+n,s,0.55,0.75,1.60,3.6,2.95,[0,0.5,1],5,0.84)}
  // harness: two bands round the fore body, a ring on top, reins going up and back to the boat
  const har=p('harness',[0,0.95,0],'body');
  for(const [z,w,h] of hi?[[-1.55,0.82,0.62],[-0.55,0.85,0.64]]:[[-1.55,0.82,0.62]]){const st=[],n=hi?22:6;for(let i=0;i<=n;i++){const a=i/n*TAU,c=Math.cos(a),s=Math.sin(a),k=s>0?1.05:0.95;st.push([Math.sign(c)*Math.pow(Math.abs(c),0.8)*w*k,0.95+Math.sign(s)*Math.pow(Math.abs(s),0.85)*h*k*(s<0?0.82:1),z,0.04,0.075])}tube(har,st,strap,{seg:4,mat:SKIN,cap0:false,cap1:false});
    for(const s of [-1,1])ball(har,[s*w*0.80,0.95+h*0.66,z],[0.07,0.07,0.085],gold,{seg:hi?8:4,rings:hi?5:2,mat:GOLD})}
  if(hi)tube(har,[[0,1.66,-1.55,0.05],[0,1.70,-1.0,0.045],[0,1.68,-0.55,0.05]],strap,{seg:5});
  if(hi){const ring=[];for(let i=0;i<=16;i++){const a=i/16*TAU;ring.push([Math.cos(a)*0.17,1.83+Math.sin(a)*0.17,-1.05,0.033])}tube(har,ring,gold,{seg:6,mat:GOLD})}
  for(const s of [-1,1])tube(har,[[s*0.14,1.86,-1.05,0.028],[s*0.45,1.95,-0.2,0.026],[s*0.62,2.30,1.0,0.026],[s*0.66,2.85,2.0,0.026]],rope,{seg:hi?6:3,mat:CLOTH});
  return p.done('basodor');
}

/* ---------- bruskav: woolly rhino crossed with buffalo, 1.9 m at the hump ---------- */
function bruskav(p,r,lod){
  const hi=!lod,coat=rgb(0x6a472c),rust=rgb(0x9a6638),tips=rgb(0xb4925f),dark=rgb(0x35231a),hide=rgb(0x7a6354),muz=rgb(0x8a7468),horn=rgb(0xd2c3a0),hornD=rgb(0x55422e),hoof=rgb(0x1f1813),black=rgb(0x070504),strap=rgb(0x2a140a),gold=rgb(0xd0a448),wood=rgb(0x8a6136),red=rgb(0x8c1a16),ochre=rgb(0xc9932c);
  const roan=r(),base=mix(coat,roan<0.33?rgb(0x4a3e36):roan>0.66?rgb(0x8a5830):coat,0.75);
  const woolly=(q,c=base)=>{const k=noise(q[0]*9,q[1]*3.5,q[2]*9);return tone(mix(c,rust,ss(1.45,1.85,q[1])*0.75+ss(0.62,0.8,noise(q[0]*4,q[1]*4,q[2]*4))*0.25),0.72+0.62*k)};
  const fuzz=(x,y,z)=>(noise(x*13,y*5,z*13)-0.5)*0.045+(noise(x*31,y*12,z*31)-0.5)*0.016;
  const torso=(x,y,z)=>{let d=El(x,y,z,[0,1.12,0.22],[0.56,0.53,0.98]);d=smin(d,El(x,y,z,[0,1.48,-0.44],[0.40,0.44,0.52]),0.26);d=smin(d,El(x,y,z,[0,1.08,0.86],[0.50,0.46,0.50]),0.2);d=smin(d,El(x,y,z,[0,1.06,-0.62],[0.53,0.55,0.48]),0.2);d=smin(d,Co(x,y,z,[0,1.25,-0.72],[0,1.04,-1.32],0.40,0.27),0.16);return d+fuzz(x,y,z)};
  const body=p('body',[0,1.1,0.1]);
  sculpted(body,'brus-body'+lod,torso,[-0.66,0.45,-1.68,0.66,1.98,1.45],hi?0.042:0.14,hi?2600:64,q=>woolly(q),{ao:0.4});
  // the shaggy skirt: rows of long locks hung from the flanks, the chest and the rump, and a mane over the hump
  const skirt=(n,y0,y1,z0,z1,len,w,c0,c1)=>{for(let i=0;i<n;i++){const s=i%2?1:-1,z=lerp(z0,z1,(Math.floor(i/2)+r())/Math.ceil(n/2)),y=lerp(y0,y1,r());const q=hit(torso,[s*1.2,y,z],[-s,0,0],1.6);if(!q)continue;
    const L=len*(0.7+0.6*r()),a=woolly(q),out=0.045+r()*0.03;lock(body,add(q,[s*-0.02,0.05,0],1),add(q,[s*out,-L*0.45,0.03],1),add(q,[s*(out*0.6+(r()-0.5)*0.07),-L,0.07+(r()-0.5)*0.1],1),w*(0.7+0.6*r()),mix(a,c0,0.35),c1,{n:[q[0],(q[1]-1.05)*0.8+0.25,(q[2]-0.1)*0.25]})}};
  if(hi){skirt(170,0.78,0.98,-0.95,1.22,0.40,0.13,base,tips);skirt(150,0.98,1.22,-1.0,1.25,0.36,0.12,base,rust);skirt(110,1.22,1.48,-0.95,1.20,0.26,0.11,rust,tips)}else skirt(14,0.85,1.1,-0.85,1.1,0.46,0.42,base,tips);
  for(let i=0;i<(hi?120:4);i++){const x=(r()-0.5)*0.55,z=-1.0+r()*0.9,q=hit(torso,[x,2.5,z],[0,-1,0]);if(!q)continue;const L=0.2+r()*0.16;lock(body,add(q,[0,-0.03,0],1),add(q,[x*0.2,0.07,L*0.45],1),add(q,[x*0.5+(r()-0.5)*0.08,0.01,L],1),hi?0.11:0.2,rust,tips,{n:[x,1,0]})}
  if(hi){for(let i=0;i<60;i++){const s=i%2?1:-1,x=s*r()*0.42,y=0.95+r()*0.25,q=hit(torso,[x,y,-2],[0,0,1]);if(q&&q[2]>-1.45)lock(body,q,add(q,[0,-0.14,-0.04],1),add(q,[(r()-0.5)*0.08,-0.30-r()*0.14,-0.01],1),0.11,base,tips,{n:[x,-0.1,-1]})}
    for(let i=0;i<44;i++){const x=(r()-0.5)*0.7,y=0.85+r()*0.6,q=hit(torso,[x,y,2.4],[0,0,-1]);if(q)lock(body,q,add(q,[0,-0.14,0.07],1),add(q,[(r()-0.5)*0.06,-0.32-r()*0.15,0.06],1),0.12,base,rust,{n:[x,0.1,1]})}}
  // harness: breast collar, belly band, traces, a red saddle cloth edged in gold, and a timber yoke
  const over=(z,a,lift)=>{const d=[-Math.cos(a),-Math.sin(a),0],q=hit(torso,[Math.cos(a)*1.4,1.15+Math.sin(a)*1.4,z],d,2);return q&&add(q,d,-lift)};
  for(const z of hi?[-0.80,0.62]:[]){const st=[],n=30;for(let i=0;i<=n;i++){const q=over(z,i/n*TAU,0.035);if(q)st.push([...q,0.02,0.05])}tube(body,st,strap,{seg:4,cap0:false,cap1:false});
    if(hi)for(let i=0;i<7;i++){const q=over(z,0.15+i*0.47,0.062);if(q)ball(body,q,[0.026,0.026,0.026],gold,{seg:6,rings:4,mat:GOLD})}}
  {const R=hi?14:1,C=hi?28:4,rows=[];for(let i=0;i<=R;i++){const z=lerp(-0.18,0.50,i/R),row=[];for(let j=0;j<=C;j++)row.push(over(z,lerp(0.32,Math.PI-0.32,j/C),0.05+(j===0||j===C?0.04:0))||[0,1.7,z]);rows.push(row)}
    sheet(body,rows,(u,v)=>u<0.12||u>0.88||v<0.07||v>0.93?ochre:hi&&Math.abs(u-0.5)<0.13&&Math.abs(v-0.5)<0.34?rgb(0x14265c):red,{mat:CLOTH,par:0.05,thick:0.008});
    if(hi)for(const j of [0,C])for(let i=0;i<=8;i++){const q=add(rows[0][j],dif(rows[R][j],rows[0][j]),i/8);lock(body,q,add(q,[j?-0.02:0.02,-0.08,0],1),add(q,[j?-0.02:0.02,-0.16,0],1),0.035,ochre,gold,{mat:CLOTH})}}
  for(const s of hi?[-1,1]:[]){const st=[];for(let i=0;i<=10;i++){const t=i/10,z=lerp(-0.80,1.15,t),q=hit(torso,[s*1.4,1.16-0.06*Math.sin(t*Math.PI),z],[-s,0,0],2);st.push([q?q[0]+s*0.07:s*0.45,1.16-0.06*Math.sin(t*Math.PI),z,0.022,0.045])}
    st.push([s*0.52,1.06,1.45,0.022,0.04]);tube(body,st,strap,{seg:4});}
  // the yoke
  tube(body,[[-0.82,1.60,-1.02,0.05],[-0.60,1.70,-0.98,0.075],[-0.25,1.80,-0.96,0.085],[0,1.77,-0.96,0.075],[0.25,1.80,-0.96,0.085],[0.60,1.70,-0.98,0.075],[0.82,1.60,-1.02,0.05]],(i,a,q)=>tone(wood,0.8+0.4*noise(q[0]*3,a*5,0)),{seg:hi?8:3,mat:TIMBER});
  for(const s of hi?[-1,1]:[]){tube(body,[[s*0.50,1.72,-0.98,0.034],[s*0.60,1.30,-1.06,0.032],[s*0.50,0.90,-1.12,0.032],[s*0.20,0.72,-1.14,0.032],[0,0.69,-1.14,0.032]],wood,{seg:hi?6:3,mat:TIMBER});
    ball(body,[s*0.80,1.61,-1.02],[0.075,0.075,0.075],gold,{seg:hi?9:4,rings:hi?5:2,mat:GOLD});if(hi){const ring=[];for(let i=0;i<=12;i++){const a=i/12*TAU;ring.push([s*0.66+Math.cos(a)*0.065,1.585+Math.sin(a)*0.065,-1.00,0.016])}tube(body,ring,gold,{seg:5,mat:GOLD})}}
  // the head
  const head=p('head',[0,1.14,-1.30],'body');
  {const sdf=(x,y,z)=>{const ax=Math.abs(x);let d=El(x,y,z,[0,1.07,-1.55],[0.27,0.29,0.31]);d=smin(d,Co(x,y,z,[0,1.04,-1.68],[0,0.76,-2.06],0.23,0.165),0.12);d=smin(d,El(x,y,z,[0,0.73,-2.08],[0.215,0.15,0.16]),0.09);d=smin(d,El(x,y,z,[0,0.66,-1.98],[0.15,0.09,0.15]),0.06);
      d=smin(d,El(ax,y,z,[0.19,0.93,-1.55],[0.13,0.17,0.19]),0.1);d=smin(d,El(ax,y,z,[0.20,1.19,-1.70],[0.10,0.055,0.11]),0.06);d=smin(d,El(x,y,z,[0,1.30,-1.53],[0.24,0.13,0.20]),0.09);
      d=smin(d,Co(x,y,z,[0,1.04,-1.34],[0,1.10,-1.52],0.27,0.24),0.08);
      d=smax(d,-El(ax,y,z,[0.105,0.775,-2.23],[0.045,0.038,0.07]),0.025);d=smax(d,-El(ax,y,z,[0.262,1.115,-1.73],[0.055,0.045,0.06]),0.02);
      d=smax(d,-Co(ax,y,z,[0.0,0.665,-2.26],[0.20,0.70,-2.0],0.012,0.012),0.012);
      return d+(noise(x*24,y*14,z*24)-0.5)*0.02*ss(-1.85,-1.65,z)};
    sculpted(head,'brus-head'+lod,sdf,[-0.42,0.5,-2.32,0.42,1.52,-1.0],hi?0.022:0.08,hi?3200:52,q=>{const [x,y,z]=q,m=ss(-1.82,-1.98,z-(y-0.8)*0.3);let c=mix(woolly(q),tone(muz,0.8+0.4*noise(x*30,y*30,z*30)),m);c=mix(c,hide,ss(0.07,0.035,Math.hypot(Math.abs(x)-0.255,y-1.115,z+1.73)-0.03));
      c=mix(c,black,ss(0.06,0.04,Math.hypot(Math.abs(x)-0.105,y-0.775,(z+2.235)*0.6)));return mix(c,dark,ss(0.012,0.004,Math.abs(y-0.668-Math.abs(x)*0.17))*ss(-1.95,-2.05,z))},{ao:0.14})}
  const hornC=(n)=>(i)=>tone(mix(hornD,horn,ss(0,n,i)),i%2?0.9:1.05);
  tube(head,hi?[[0,0.93,-2.00,0.115],[0,0.98,-2.08,0.098],[0,1.05,-2.19,0.082],[0,1.15,-2.27,0.066],[0,1.27,-2.31,0.052],[0,1.38,-2.30,0.037],[0,1.43,-2.28,0.018]]:[[0,0.93,-2.0,0.11],[0,1.14,-2.27,0.07],[0,1.43,-2.29,0.02]],hornC(hi?5:2),{seg:hi?10:4,mat:SKIN,round:0.9});
  tube(head,[[0,1.10,-1.87,0.075],[0,1.20,-1.93,0.052],[0,1.29,-1.945,0.024]],hornC(2),{seg:hi?8:3,mat:SKIN,round:0.8});
  for(const s of [-1,1]){const n=s<0?'L':'R';
    tube(head,hi?[[s*0.14,1.33,-1.52,0.090],[s*0.30,1.30,-1.51,0.076],[s*0.45,1.22,-1.52,0.062],[s*0.57,1.20,-1.58,0.050],[s*0.65,1.28,-1.68,0.036],[s*0.66,1.39,-1.75,0.012]]:[[s*0.14,1.33,-1.52,0.085],[s*0.52,1.19,-1.55,0.055],[s*0.66,1.39,-1.75,0.012]],hornC(hi?4:1),{seg:hi?9:3,mat:SKIN,round:0.8});
    ball(head,[s*0.232,1.115,-1.715],[0.045,0.038,0.045],black,{seg:hi?10:3,rings:hi?6:2,mat:GLASS});
    if(hi){ball(head,[s*0.262,1.128,-1.748],[0.009,0.009,0.009],rgb(0xfff2d8),{seg:5,rings:3,mat:PAINT});
      tube(head,[[s*0.19,1.135,-1.80,0.012],[s*0.265,1.168,-1.745,0.022,0.015],[s*0.30,1.145,-1.66,0.01]],tone(base,0.8),{seg:6});
      for(let i=0;i<5;i++)lock(head,[s*(0.24+i*0.004),1.165,-1.77+i*0.025],[s*(0.285+i*0.004),1.155,-1.775+i*0.025],[s*(0.30+i*0.004),1.12,-1.78+i*0.025],0.012,dark,dark)}
    const e=p('ear'+n,[s*0.25,1.27,-1.36],'head');
    tube(e,[[s*0.25,1.27,-1.36,0.045,0.04],[s*0.37,1.30,-1.34,0.040,0.085],[s*0.47,1.33,-1.33,0.028,0.055],[s*0.54,1.36,-1.32,0.004]],(i)=>mix(base,dark,i*0.15),{seg:hi?9:3});
    if(hi){tube(e,[[s*0.31,1.285,-1.385,0.02,0.035],[s*0.40,1.31,-1.375,0.018,0.050],[s*0.49,1.34,-1.352,0.004]],hide,{seg:7});for(let i=0;i<5;i++)lock(e,[s*(0.3+i*0.045),1.27+i*0.012,-1.33],[s*(0.33+i*0.048),1.22+i*0.014,-1.32],[s*(0.34+i*0.05),1.17+i*0.02,-1.31],0.035,base,tips)}
  }
  if(hi){for(let i=0;i<46;i++){const x=(r()-0.5)*0.36,z=-1.62+r()*0.22,y=1.40-x*x*1.6-(-1.45-z)*0.05;lock(head,[x,y-0.03,z],[x*1.25,y+0.05,z-0.11-r()*0.05],[x*1.5+(r()-0.5)*0.07,y-0.08-r()*0.08,z-0.22-r()*0.07],0.07,rust,tips,{n:[x,1,-0.6]})}
    for(let i=0;i<50;i++){const x=(r()-0.5)*0.3,z=-1.92+r()*0.5,y=0.66+(z+1.92)*0.30;lock(head,[x,y+0.04,z],[x*1.1,y-0.10,z+0.03],[x*1.2+(r()-0.5)*0.05,y-0.20-r()*0.16,z+0.05],0.07,base,tips,{n:[x,-0.2,-1]})}}
  else for(let i=0;i<3;i++)lock(head,[(i-2)*0.06,0.74,-1.7],[(i-2)*0.07,0.55,-1.66],[(i-2)*0.07,0.40,-1.62],0.09,base,tips);
  // legs: thick, with shaggy upper halves and broad three-toed feet
  for(const [n,x,z,hy,back] of [['FL',-0.34,-0.66,0.98,0],['FR',0.34,-0.66,0.98,0],['HL',-0.33,0.82,1.02,1],['HR',0.33,0.82,1.02,1]]){
    const s=Math.sign(x),hip=[x,hy,z],knee=[x*1.04,0.48,z+(back?0.10:-0.04)],foot=[x*1.05,0.075,z+(back?0.02:-0.02)];
    const up=p('leg'+n,hip),lo=p('shin'+n,knee,'leg'+n);
    tube(up,[[...hip,0.19,0.23],[x*1.03,0.74,(z+knee[2])/2+(back?-0.05:0),0.165,0.19],[...knee,0.135,0.14]],(i,a,q)=>woolly(q),{seg:hi?12:3});
    tube(lo,[[...knee,0.135],[x*1.05,0.28,(knee[2]+foot[2])/2,0.115],[x*1.05,0.16,foot[2],0.125],[...foot,0.155]],(i,a,q)=>i<2?woolly(q):mix(hide,dark,0.3),{seg:hi?12:3,cap1:false});
    tube(lo,[[x*1.05,0.11,foot[2],0.152],[x*1.05,0.004,foot[2],0.172]],hoof,{seg:hi?12:4,round:0.05,mat:SKIN,cap1:true});
    if(hi){for(let k=-1;k<=1;k++)ball(lo,[x*1.05+k*0.095,0.052,foot[2]-0.14+Math.abs(k)*0.035],[0.052,0.052,0.045],tone(horn,0.45),{seg:8,rings:5,mat:SKIN});
      for(let i=0;i<26;i++){const a=i/26*TAU,d=[Math.cos(a),0,Math.sin(a)],y=0.80+r()*0.2;lock(up,add([x*1.02,y,z],d,0.16),add([x*1.03,y-0.2,z],d,0.20),add([x*1.04,y-0.38-r()*0.1,z],d,0.17+r()*0.04),0.10,woolly([x,y,z]),tips,{n:[d[0],0.25,d[2]]})}
      for(let i=0;i<20;i++){const a=i/20*TAU,d=[Math.cos(a),0,Math.sin(a)];lock(lo,add([x*1.05,0.45,knee[2]],d,0.12),add([x*1.05,0.32,knee[2]],d,0.16),add([x*1.05,0.19-r()*0.07,foot[2]],d,0.17),0.09,base,rust,{n:[d[0],0.25,d[2]]})}}
  }
  const tail=p('tail',[0,1.34,1.30],'body');
  tube(tail,[[0,1.34,1.28,0.085],[0,1.18,1.46,0.05],[0,0.86,1.52,0.035],[0,0.66,1.52,0.03]],base,{seg:hi?8:3});
  for(let i=0;i<(hi?28:3);i++){const a=r()*TAU,c=Math.cos(a)*0.05,s=Math.sin(a)*0.05;lock(tail,[c*0.5,0.74,1.52+s*0.5],[c*1.8,0.55,1.53+s*1.8],[c,0.28+r()*0.12,1.53+s],hi?0.045:0.11,dark,base)}
  return p.done('bruskav');
}

/* ---------- people ---------- */
export const CITIZEN_ROLES=['carter','vendor','porter','sailor','farmhand','noble','priest','scholar','sercie',
  'guard','lampguard','royal','smith','townsman','townswoman','waterbearer','servant','elder','pauper','boy','girl','bard','keeper'];
// human skin and hair carry a mark in mt.y (the shader tints each person's own and keeps them smooth); NODYE cloth keeps its color: uniforms and faction robes
const FLESH=1,HAIR=2,NODYE=-0.002;
const GUARDS=['guard','lampguard','royal'],CHILD={boy:0.66,girl:0.64};
// who has which tool about them: shown only by the clip that uses it
const TOOLS={hammer:['smith'],broom:['townswoman','servant','keeper'],bucket:['townswoman','waterbearer','servant','farmhand'],lute:['bard'],net:['sailor']};
// a hand at the wrist w (s: which side), fingers curled toward the body by \'curl\' and a thumb in front
function hand(g,w,s,skin,curl=0.5,k=1){
  const [x,y,z]=w,o={mat:SKIN,par:FLESH},at=(dx,dy,dz)=>[x+s*dx*k,y+dy*k,z+dz*k];
  tube(g,[[...at(0,0.012,0),0.019*k,0.026*k],[...at(0.002,-0.038,-0.004),0.018*k,0.041*k],[...at(0.002,-0.078,-0.006),0.015*k,0.040*k]],skin,{seg:8,...o});
  for(let i=0;i<4;i++){const u=(i-1.5)*0.019,len=(i===1||i===2?1:0.86)*0.044,a=curl*1.5,p0=at(0.002,-0.074,-0.006+u),p1=at(0.002-Math.sin(a*0.6)*len*0.8,-0.074-Math.cos(a*0.6)*len*0.8,-0.006+u),p2=[p1[0]-s*Math.sin(a*1.5)*len*0.7*k,p1[1]-Math.cos(a*1.5)*len*0.7*k,p1[2]];
    tube(g,[[...p0,0.0095*k],[...p1,0.0085*k],[...p2,0.0068*k]],tone(skin,i&1?0.97:1.02),{seg:5,round:0.9,...o})}
  tube(g,[[...at(-0.004,-0.012,-0.030),0.014*k],[...at(-0.016,-0.050,-0.049),0.0105*k],[...at(-0.026-curl*0.008,-0.078,-0.046+curl*0.008),0.0075*k]],skin,{seg:6,round:0.9,...o});
}
const SKINS=[0xf0c8a4,0xdca57e,0xc48a62,0xa8704a,0x8a5636,0x6a3f28,0xe3b48e,0xb57c52],HAIRS=[0x130d0a,0x2a1a10,0x4a2c16,0x7a4a22,0xa87838,0x8e8a86,0x6e2a14];
const DRESS=[0x5a2430,0x274a52,0x6b5330,0x3d3160,0x7a4022,0x2f4a2a,0x8a2a1c,0x39465c,0x704a5c,0x9a8462],TUNIC=[0x8d6b3a,0x5d6b42,0x9a4a2c,0x3f5a6b,0xb09a70,0x6e3550,0x77492a,0x7a7266],LEATHER=[0x4a2e1a,0x2e1d12,0x5e3c22,0x3a2a20,0x6b4a2a];
// A head 23 cm tall about its center at [0,0,0], facing -z. v picks one of the faces; k is a woman's softer one.
function headShape(v,k){
  const jaw=[1,1.1,0.9,1.02][v],nose=[1,0.85,1.15,1.3][v],cheek=[1,1.08,0.95,0.9][v],soft=k?0.9:1;
  return (x,y,z)=>{const ax=Math.abs(x);
    let d=El(x,y,z,[0,0.022,0.008],[0.0755,0.092,0.093]);
    d=smin(d,El(x,y,z,[0,-0.042,-0.026],[0.061*jaw*soft,0.058,0.058]),0.030);
    d=smin(d,El(x,y,z,[0,-0.082,-0.062],[0.024*jaw*soft,0.020*soft,0.022]),0.022);
    d=smin(d,El(ax,y,z,[0.041*cheek,-0.018,-0.053],[0.027,0.028,0.022]),0.016);
    d=smin(d,El(ax,y,z,[0.030,0.022,-0.078],[0.028,k?0.008:0.011,0.012]),0.012);
    d=smax(d,-El(ax,y,z,[0.031,0.004,-0.0955],[0.018,0.012,0.0155]),0.01);
    d=smin(d,Co(x,y,z,[0,0.008,-0.079],[0,-0.028,-0.0915-0.0055*nose],0.0058,0.0088*(0.85+0.15*nose)*soft),0.009);
    d=smin(d,El(ax,y,z,[0.010,-0.031,-0.087],[0.0085,0.007,0.008]),0.006);
    d=smin(d,El(x,y,z,[0,-0.0485,-0.0805],[0.022,0.0055*(k?1.2:1),0.0085]),0.007);
    d=smin(d,El(x,y,z,[0,-0.0605,-0.0765],[0.019,0.0058*(k?1.15:1),0.0085]),0.006);
    d=smin(d,El(ax,y,z,[0.076,-0.004,0.008],[0.008,0.027,0.017]),0.006);
    return d};
}
function citizen(p,r,lod,{role,sex,seed=0}){
  const hi=!lod,pick=a=>a[Math.floor(r()*a.length)];
  const guard=GUARDS.includes(role),child=CHILD[role],elder=role==='elder';
  const woman=['townswoman','waterbearer','girl'].includes(role)?true:['townsman','smith','boy'].includes(role)||role==='royal'?false:sex?sex==='f':guard||role==='sercie'||role==='carter'?r()<0.1:role==='porter'||role==='sailor'?r()<0.18:r()<0.5;
  const skin=rgb(pick(SKINS)),age=child?r()*0.5:elder?1:r(),hairC=rgb(age>0.9?0x9a968f:pick(HAIRS)),wide=(woman?0.93:1)*(0.93+r()*0.16),H=(woman?1.63:1.76)*(0.95+r()*0.09),h=H/1.75;
  const face=Math.floor(r()*4),dark=rgb(0x1a120c),leather=rgb(pick(LEATHER)),boot=tone(leather,0.55),white=rgb(0xd8d2c4);
  const robed=role==='priest'||role==='scholar',dress=(woman&&!guard)||robed||(role==='noble'&&r()<0.4),long=dress;
  const main=rgb(role==='guard'||role==='lampguard'?0x6e675c:role==='royal'?0xd9d4c6:role==='smith'?0x5a4a3c:role==='pauper'?pick([0x6a5c48,0x55503f,0x70604a]):role==='priest'?0xd7a81f:role==='scholar'?0x2c6436:role==='sercie'?0x14254e:role==='noble'?pick([0x6a1c34,0x1f2f6a,0x2a1c4c,0x8e8676]):role==='sailor'?pick([0xb8ad94,0x3f5a6b,0x9a4a2c]):pick(woman?DRESS:TUNIC));
  const second=rgb(pick(woman?DRESS:TUNIC)),dye=guard||robed||role==='sercie'?NODYE:0,accent=role==='noble'?rgb(0xc9a14a):rgb(pick([0xc9a14a,0x8a2a1c,0x274a52,0xb09a70,0x3d3160]));
  // stripes of the faction robes, by height (or by ring along a sleeve)
  const STRIPE=role==='priest'?[rgb(0x141008)]:role==='scholar'?[rgb(0x1c3f9a),rgb(0xd8b428)]:role==='sercie'?[rgb(0xd8dce2)]:null;
  const bandStations=(pts,n,c)=>{ // pts [[x,y,z,rx,ry]...] subdivided into n bands, striped
    const at=t=>{const u=t*(pts.length-1),i=Math.min(pts.length-2,Math.floor(u)),f=u-i;return pts[i].map((v,q)=>lerp(v,pts[i+1][q],f))};
    if(!STRIPE||!hi)return pts.map(q=>[...q,c]);
    const st=[],cuts=[0];for(let i=1;i<=n;i++){const a=i/(n+1);cuts.push(a-0.028,a+0.028)}cuts.push(1);for(let i=1;i<pts.length-1;i++)cuts.push(i/(pts.length-1));
    cuts.sort((a,b)=>a-b);for(let i=0;i<cuts.length-1;i++){const m=(cuts[i]+cuts[i+1])/2,band=Math.floor(m*(n+1)+0.5),inStripe=band>0&&band<=n&&Math.abs(m-band/(n+1))<0.028,col=inStripe?STRIPE[(band-1)%STRIPE.length]:c;st.push([...at(cuts[i]),col],[...at(cuts[i+1]),col])}
    return st};
  const hipY=0.93*h,waistY=1.03*h,shY=1.445*h,neckY=1.488*h,sw=(woman?0.172:0.205)*wide,hw=(woman?0.10:0.092)*wide,headY=H-0.122;
  const hipW=(woman?0.165:0.15)*wide,waistW=(woman?0.125:0.14)*wide,seg=hi?14:4;
    const body=p('body',[0,hipY,0]);
  if(!long)loft(body,[[0,hipY-0.10,0,hipW*0.82,0.085*wide,leather],[0,hipY,0,hipW,0.115*wide,leather],[0,waistY+0.01,0,waistW*1.02,0.10*wide,leather]],{seg,color:leather,par:0.2});
  const torso=p('torso',[0,waistY,0],'body');
  loft(torso,bandStations([[0,waistY-0.03,0,waistW,0.098*wide],[0,1.15*h,0,waistW*1.04,0.105*wide],[0,1.27*h,-0.006,(woman?0.142:0.17)*wide,(woman?0.122:0.122)*wide],[0,1.37*h,0,(woman?0.15:0.18)*wide,0.108*wide],[0,shY+0.012,0.006,sw*0.88,0.080*wide],[0,neckY,0.01,woman?0.075:0.098,0.064],[0,neckY+0.022,0.012,woman?0.048:0.060,0.052]],STRIPE&&role==='sercie'?3:2,main),{seg,color:main,mat:CLOTH,par:dye});
  // neck, collar and belt
  if(hi)tube(torso,[[0,neckY-0.03,0.008,woman?0.044:0.058],[0,headY-0.05,0.008,woman?0.041:0.054]],skin,{seg:hi?9:4,cap0:false,cap1:false,ao:0.8,par:FLESH});
  if(hi)tube(torso,[[0,neckY+0.012,0.012,0.068,0.062],[0,neckY+0.036,0.012,0.056,0.056]],accent,{seg,mat:CLOTH,cap0:false,cap1:false});
  if(hi)loft(torso,[[0,waistY-0.015,0,waistW*1.09,0.108*wide],[0,waistY+0.05,0,waistW*1.09,0.110*wide]],{seg,color:role==='noble'?accent:dress?accent:boot,mat:role==='noble'?GOLD:SKIN,cap0:false,cap1:false});
  if(hi&&!dress&&role!=='sercie')ball(torso,[0,waistY+0.017,-0.113*wide],[0.026,0.022,0.008],rgb(0xc9a14a),{seg:8,rings:4,mat:GOLD});
  if(!woman&&(role==='carter'||role==='porter')&&hi){const vest=r()<0.5?tone(leather,1.15):second;for(const s of [-1,1]){const rows=[];for(let i=0;i<=4;i++){const t=i/4,y=lerp(waistY+0.05,shY-0.005,t),w=lerp(waistW*1.06,sw*0.86,t),d=lerp(0.112,0.13,Math.sin(t*2.4))*wide,row=[];for(let j=0;j<=5;j++){const a=lerp(0.22,1.25,j/5);row.push([s*w*Math.sin(a),y,-d*Math.cos(a)-0.006])}rows.push(row)}sheet(torso,rows,vest,{par:0})}}
  // the lower garment: a long dress or robe in two lengths, or a short tunic over trousers
  const folds=(a,i)=>1+(hi?(0.05*Math.sin(a*11+i)+0.025*Math.sin(a*5+1))*Math.min(1,i*0.45):0);
  if(long){
    const kneeY=0.50*h,lap=p('lap',[0,hipY+0.02,0],'body'),hem=p('hem',[0,kneeY+0.03,0],'lap');
    loft(lap,bandStations([[0,waistY,0,waistW*1.03,0.10*wide],[0,0.91*h,0.008,hipW*1.06,0.135*wide],[0,0.72*h,0.008,0.175*wide,0.150*wide],[0,kneeY,0.006,0.19*wide,0.165*wide]],1,main),{seg:hi?22:5,color:main,mat:CLOTH,par:dye||0.004,shape:folds,ao:(q,a)=>1-(hi?0.22*Math.max(0,-Math.sin(a*11+1)):0),cap0:false,round:0.15});
    loft(hem,bandStations([[0,kneeY+0.05,0.006,0.186*wide,0.162*wide],[0,0.28*h,0.008,0.215*wide,0.19*wide],[0,0.055,0.01,0.26*wide,0.235*wide]],2,main),{seg:hi?22:5,color:main,mat:CLOTH,par:dye||0.025,shape:(a,i)=>folds(a,i+1),ao:(q,a)=>(1-(hi?0.3*Math.max(0,-Math.sin(a*11+2)):0))*(0.8+0.2*ss(0.05,0.3,q[1])),round:0.15,cap1:false});
    if(hi)loft(hem,[[0,0.115,0.01,0.253*wide,0.228*wide],[0,0.052,0.01,0.265*wide,0.24*wide]],{seg:22,color:accent,mat:CLOTH,par:0.03,shape:(a)=>folds(a,3)*1.012,cap0:false,cap1:false});
  }else{
    const lap=p('lap',[0,hipY+0.02,0],'body');
    loft(lap,bandStations([[0,waistY,0,waistW*1.05,0.105*wide],[0,0.92*h,0.006,hipW*1.22,0.14*wide],[0,(role==='noble'?0.55:0.70)*h,0.008,0.20*wide,0.150*wide]],1,main),{seg:hi?18:5,color:main,mat:CLOTH,par:dye||0.01,shape:folds,ao:(q,a)=>1-(hi?0.25*Math.max(0,-Math.sin(a*11+2)):0),cap0:false,cap1:false});
  }
  if(role==='vendor'&&hi){const rows=[];for(let i=0;i<=6;i++){const t=i/6,y=lerp(waistY+0.01,0.42*h,t),w=lerp(0.11,0.15,t)*wide,row=[];for(let j=0;j<=6;j++){const a=(j/6-0.5)*2;row.push([a*w,y,-(long?lerp(0.118,0.20,t):lerp(0.12,0.175,t))*wide-0.014+Math.pow(a,2)*0.035])}rows.push(row)}sheet(torso,rows,(u,v)=>v<0.08||v>0.92||u>0.9?tone(white,0.7):white,{mat:CLOTH,par:0.008})}
  // arms and legs
  const sleeve=role==='sailor'&&!woman?0:1;
  for(const s of [-1,1]){const n=s<0?'L':'R',S=[s*sw,shY-0.035,0.006],E=[s*(sw+0.038),1.09*h,0.012],W=[s*(sw+0.055),0.84*h,-0.016],ar=(woman?0.84:1)*wide;
    const a=p('arm'+n,S,'torso');loft(a,bandStations([[s*(sw-0.04),shY-0.022,0.006,0.040*ar,0.046*ar],[s*(sw+0.004),shY-0.065,0.008,0.053*ar,0.055*ar],[s*(sw+0.024),1.24*h,0.01,0.044*ar,0.046*ar],[...E,0.038*ar,0.040*ar]],1,main),{seg:hi?10:3,color:main,mat:CLOTH,par:dye});
    const f=p('fore'+n,E,'arm'+n),bare=!sleeve||role==='farmhand'||role==='porter'||role==='smith',wideCuff=robed||role==='noble'?1.7:woman?1.15:1;
    loft(f,bare?[[...E,0.040*ar],[s*(sw+0.047),0.98*h,0.002,0.037*ar],[...W,0.025*ar]]:bandStations([[...E,0.040*ar,0.042*ar],[s*(sw+0.047),0.97*h,0.0,0.036*ar*wideCuff,0.040*ar*wideCuff],[W[0],W[1]+0.02,W[2],0.032*ar*wideCuff,0.035*ar*wideCuff]],1,main),{seg:hi?10:3,color:bare?skin:main,mat:bare?SKIN:CLOTH,par:bare?FLESH:dye});
    if(!bare&&hi)tube(f,[[...W,0.022],[W[0],W[1]+0.06,W[2]+0.003,0.024]],skin,{seg:8,par:FLESH});
    if(hi)hand(f,W,s,skin,role==='royal'||(s>0&&(guard||role==='sercie'||role==='carter'||role==='elder'))?1:guard?0.8:0.45,woman?0.9:1.02);
    else tube(f,[[...W,0.022,0.03],[W[0],W[1]-0.11,W[2],0.008,0.015]],skin,{seg:3,par:FLESH});
    const hx=s*hw,kneeY=0.50*h;
    if(long){const g=p('leg'+n,[hx,0.09,0],'body');tube(g,[[hx,0.075,0.02,0.038,0.045],[hx,0.042,-0.03,0.047,0.040],[hx,0.030,-0.135,0.040,0.026]],boot,{seg:hi?9:3,mat:SKIN});}
    else{const pants=role==='sailor'?tone(second,0.8):leather,g=p('leg'+n,[hx,hipY-0.02,0],'body');
      tube(g,[[hx*0.95,hipY+0.01,0.004,0.072*wide],[hx,0.76*h,0,0.075*wide],[hx,kneeY,-0.006,0.056*wide]],pants,{seg:hi?10:3,par:0.15});
      const sh=p('shin'+n,[hx,kneeY,-0.006],'leg'+n),bareShin=role==='sailor'||role==='farmhand';
      if(hi){tube(sh,[[hx,kneeY,-0.006,0.053*wide],[hx,0.38*h,0.006,0.052*wide],[hx,bareShin?0.29:0.20,0.004,0.042*wide]],pants,{seg:hi?10:4,par:0.15});
      tube(sh,[[hx,bareShin?0.31:0.34,0.006,bareShin?0.044:0.056],[hx,0.17,0.006,bareShin?0.036:0.048],[hx,0.075,0.012,0.040]],bareShin?skin:boot,{seg:hi?10:4,cap0:false});
      tube(sh,[[hx,0.070,0.030,0.046,0.048],[hx,0.043,-0.04,0.052,0.040],[hx,0.028,-0.155,0.044,0.026]],boot,{seg:hi?9:4});}
      else tube(sh,[[hx,kneeY,-0.006,0.055*wide],[hx,0.17,0.006,0.045],[hx,0.02,-0.05,0.045]],boot,{seg:3});}
  }
  // head, face and hair
  const head=p('head',[0,headY-0.06,0.01],'torso'),at=q=>[q[0],q[1]+headY,q[2]],hs=woman?0.985:1.035;
  {const sdf=headShape(face,woman),lip=mix(skin,rgb(woman?0x9a3c40:0x7a3c38),0.6),beard=!woman&&r()<0.45;
    const tint=q=>{const x=q[0],y=q[1],z=q[2],ax=Math.abs(x);let c=tone(skin,0.96+0.08*noise(x*40,y*40,z*40));
      c=mix(c,[c[0]*1.1,c[1]*0.75,c[2]*0.72],ss(0.035,0.008,Math.hypot(ax-0.043,y+0.022,z+0.075))*0.6);
      c=mix(c,lip,ss(0.0135,0.008,Math.hypot(x*0.45,y+0.0545,(z+0.084)*0.6))*(z<-0.07?1:0)*(woman?0.8:0.5));
      c=mix(c,tone(skin,0.5),ss(0.0028,0.0012,Math.abs(y+0.0548))*ss(0.028,0.018,ax)*(z<-0.07?1:0));
      c=mix(c,tone(skin,0.6),ss(0.0055,0.002,Math.hypot(ax-0.008,y+0.036,z+0.092)));   // nostrils
      c=mix(c,tone(skin,0.88),ss(0.02,0.012,Math.hypot((ax-0.031)*0.8,y-0.006,z+0.082))*0.5);   // the sockets
      if(beard)c=mix(c,hairC,ss(-0.036,-0.052,y+ax*0.25)*ss(0.02,-0.02,z)*(Math.hypot(x*0.5,y+0.054)<0.012?0:0.7));return c};
    stamped(head,at([0,0,0]),hs,(hi?'head2':'headfar')+face+(woman?'f':'m'),sdf,[-0.095,-0.115,-0.125,0.095,0.125,0.11],hi?0.0050:0.03,hi?1600:36,tint,{ao:0.02,par:FLESH});
    if(hi){
      const S=(x,y,z)=>at([x*hs,y*hs,z*hs]),eyeC=rgb(pick([0x2a1608,0x3a2410,0x274a52,0x1a1008,0x4a5a2a]));
      for(const s of [-1,1]){
        ball(head,S(s*0.031,0.003,-0.0750),[0.0112,0.0076,0.0095],tone(white,0.92),{seg:10,rings:6,mat:PAINT,ao:0.85});
        ball(head,S(s*0.0303,0.0025,-0.0840),[0.0060,0.0060,0.0022],eyeC,{seg:10,rings:4,mat:GLASS});ball(head,S(s*0.0303,0.0025,-0.0858),[0.0030,0.0032,0.0012],rgb(0x050302),{seg:6,rings:3,mat:GLASS});
        ball(head,S(s*0.0285,0.0048,-0.0872),[0.0012,0.0012,0.0008],white,{seg:5,rings:3,mat:PAINT});
        // lids and lash line
        tube(head,[[...S(s*0.0175,0.0055,-0.0845),0.0022],[...S(s*0.031,0.0098,-0.0875),0.0028],[...S(s*0.0455,0.0052,-0.079),0.0016]],tone(skin,0.82),{seg:6,par:FLESH});
        tube(head,[[...S(s*0.0182,0.0042,-0.0866),0.0007],[...S(s*0.031,0.0078,-0.0892),0.0011],[...S(s*0.0448,0.0042,-0.0806),0.0006]],tone(hairC,0.45),{seg:4,cap0:false,cap1:false});
        tube(head,[[...S(s*0.019,-0.0032,-0.0848),0.0012],[...S(s*0.031,-0.0055,-0.0864),0.0017],[...S(s*0.044,-0.002,-0.0792),0.001]],tone(skin,0.9),{seg:4,par:FLESH});
        tube(head,[[...S(s*0.011,0.0245,-0.0922),0.0026,0.0018],[...S(s*0.031,0.0288,-0.0932),0.0030,0.0019],[...S(s*0.051,0.0243,-0.080),0.0011]],tone(hairC,0.8),{seg:6,par:HAIR})}
      if(beard){   // a beard with a body to it, and a moustache
        const long=age>0.7?0.075:0.03+r()*0.03,bs=(x,y,z)=>{const ax=Math.abs(x);let d=El(x,y,z,[0,-0.083,-0.052],[0.046,0.030,0.036]);d=smin(d,El(ax,y,z,[0.046,-0.055,-0.035],[0.020,0.032,0.028]),0.02);d=smin(d,Co(x,y,z,[0,-0.085,-0.052],[0,-0.09-long,-0.058],0.028,0.008),0.025);return smax(d,-El(x,y,z,[0,-0.052,-0.092],[0.025,0.014,0.03]),0.006)+(noise(x*190,y*50,z*190)-0.5)*0.008};
        stamped(head,at([0,0,0]),hs,'beard'+(long>0.06?'long':long>0.045?'mid':'short'),bs,[-0.09,-0.19,-0.11,0.09,-0.01,0.02],0.006,320,q=>tone(hairC,0.7+0.7*noise(q[0]*300,q[1]*40,q[2]*100)),{ao:0.02,par:HAIR});
        for(const s of [-1,1])tube(head,[[...S(0,-0.043,-0.096),0.0055,0.0042],[...S(s*0.018,-0.048,-0.091),0.0050,0.0038],[...S(s*0.034,-0.064,-0.076),0.0012]],hairC,{seg:6,par:HAIR})}
    }}
  // hats first decide how the hair is worn
  const hat=role==='guard'?(seed&1?'cap2':'kettle'):role==='lampguard'?'kettle':role==='royal'?'plume':role==='smith'?'none':child?(r()<0.3?'cap':'none'):role==='elder'&&woman?'veil':role==='pauper'&&r()<0.6?'scarf':role==='farmhand'?'broad':role==='sailor'?'scarf':role==='sercie'?'helm':role==='carter'&&r()<0.7?'cap':role==='priest'?'none':woman&&r()<0.3?'veil':'none';
  const style=child?(woman?pick(['long','braid']):'short'):woman?pick(['long','bun','braid','long','bun']):role==='priest'&&r()<0.5?'bald':age>0.9?'bald':pick(['short','short','crop','long','short']);
  if(style!=='bald'){
    // the cap of hair: a shell over the skull, cut away in front of the hairline
    const low=woman||style==='long',shellSdf=(x,y,z)=>{const ax=Math.abs(x);let d=El(x,y,z,[0,0.028,0.012],[0.086,0.098,0.102])+(noise(x*90,y*40,z*90)-0.5)*0.006;
      if(low)d=smin(d,El(x,y,z,[0,-0.035,0.045],[0.086,0.09,0.06]),0.03);
      if(style==='long')d=smin(d,Co(x*0.62,y,z,[0,-0.02,0.05],[0,-0.17,0.065],0.05,0.038),0.03);
      // the face: everything forward of a line from the brow past the ears
      d=smax(d,-Math.max(z-(-0.040+(y<0.02?(0.02-y)*0.75:0)),y-(woman?0.060:0.066)+ax*0.22),0.008);
      if(!low&&style!=='long')d=smax(d,-(y+0.02+(z<0.03?-0.02:0)),0.01);
      return d},key='hair'+style+(woman?'f':'m');
    const col=q=>tone(hairC,0.6+0.9*noise(q[0]*190,q[1]*22,q[2]*60)+(q[1]>0.09?0.15:0));
    stamped(head,at([0,0,0]),hs,hi?key:key+'far',style==='crop'?(x,y,z)=>smax(shellSdf(x,y,z),El(x,y,z,[0,0.024,0.009],[0.0795,0.096,0.097]),0.004):shellSdf,[-0.12,-0.23,-0.11,0.12,0.14,0.14],hi?0.0072:0.035,hi?700:24,col,{mat:SKIN,ao:0.03,par:HAIR});
    // loose locks over the crown so the hair is not a cap
    if(hi&&style!=='crop'&&hat==='none'||hi&&style!=='crop'&&hat==='veil')for(let i=0;i<34;i++){const a=r()*TAU,u=r()*0.6,x=Math.cos(a)*u*0.089,z=0.012+Math.sin(a)*u*0.102,y=0.030+0.104*Math.sqrt(Math.max(0,1-u*u)),front=z<-0.02;
      lock(head,at([x*hs,y-0.006,z]),at([x*1.35*hs,y-(front?0.008:0.02),z*1.2+0.004]),at([x*1.6*hs,y-(front?0.024:0.05+r()*0.03),front?z*1.12:z*1.4]),0.024,tone(hairC,0.8+r()*0.5),tone(hairC,1.1),{par:HAIR,n:[x,0.08,z]})}
    if(style==='bun'&&hat!=='broad')ball(head,at([0,0.045,0.11]),[0.048,0.045,0.040],hairC,{seg:hi?12:4,rings:hi?7:2,par:HAIR});
    if(style==='braid')for(let i=0;i<(hi?7:2);i++)ball(head,at([0.006*(i%2?1:-1),-0.05-i*(hi?0.042:0.14),0.095+Math.min(i,3)*0.012]),[0.030-i*0.002,0.030,0.026],tone(hairC,i%2?1.15:0.9),{seg:hi?8:3,rings:hi?5:2});
  }else if(hi&&age>0.5)for(const s of [-1,1])tube(head,[[...at([s*0.072,0.02,-0.01]),0.008,0.02],[...at([s*0.07,0.0,0.05]),0.012,0.026],[...at([0,-0.005,0.095]),0.012,0.026]],hairC,{seg:6});
  const crown=(st,c,mat,sg=hi?18:5)=>loft(head,st.map(([y,rx,rz,z])=>[0,headY+y,z??0.012,rx,rz]),{seg:sg,color:c,mat,round:0.5,cap0:false});
  if(hat==='broad'){const straw=rgb(0xc9a355);crown([[0.052,0.215,0.215],[0.072,0.150,0.150],[0.080,0.092,0.104],[0.125,0.078,0.090],[0.148,0.045,0.052]],(i,a,q)=>tone(i===2?leather:straw,0.85+0.3*noise(q[0]*90,q[1]*90,q[2]*90)),SKIN);
    loft(head,[[0,headY+0.049,0.012,0.215,0.215],[0,headY+0.066,0.012,0.094,0.105]],{seg:hi?18:6,color:tone(straw,0.55),cap0:false,cap1:false,shape:()=>1})}
  if(hat==='scarf'){const c=rgb(pick([0x8a2a1c,0x1f2f6a,0xb09a70]));crown([[0.040,0.092,0.107],[0.085,0.083,0.097],[0.122,0.040,0.048]],c,CLOTH);if(hi)lock(head,at([0,0.045,0.11]),at([0.03,-0.02,0.145]),at([0.04,-0.10,0.13]),0.07,c,c,{mat:CLOTH})}
  if(hat==='cap')crown([[0.044,0.094,0.108],[0.085,0.092,0.102],[0.118,0.052,0.06]],tone(leather,0.9),SKIN);
  if(hat==='helm'){const steel=rgb(0x5a6a88);crown([[0.040,0.096,0.112],[0.052,0.092,0.107],[0.100,0.078,0.092],[0.135,0.042,0.05],[0.172,0.006,0.008]],(i)=>i<2?rgb(0xc9a14a):steel,GOLD);if(hi)for(const s of [-1,1])tube(head,[[...at([s*0.088,0.04,0.0]),0.008,0.028],[...at([s*0.078,-0.03,-0.005]),0.006,0.022]],steel,{seg:6,mat:GOLD})}
  if(hat==='kettle'){const st=rgb(0x8c929c);crown([[0.040,0.150,0.158],[0.055,0.100,0.114],[0.105,0.088,0.100],[0.140,0.052,0.060],[0.152,0.012,0.014]],i=>i?st:tone(st,0.75),GOLD)}
  if(hat==='cap2'){const st=rgb(0x80868f);crown([[0.034,0.097,0.113],[0.048,0.095,0.111],[0.105,0.080,0.094],[0.140,0.044,0.052],[0.156,0.008,0.01]],i=>i<1?tone(st,0.65):st,GOLD);if(hi)tube(head,[[...at([0,0.05,-0.104]),0.006,0.004],[...at([0,-0.022,-0.108]),0.005,0.003]],st,{seg:5,mat:GOLD})}
  if(hat==='plume'){const w=rgb(0xe4e0d4),gd=rgb(0xd9ac45);crown([[0.028,0.101,0.117],[0.046,0.097,0.113],[0.108,0.082,0.096],[0.156,0.048,0.058],[0.186,0.008,0.01]],i=>i<1?gd:w,GOLD);
    for(let i=0;i<(hi?22:4);i++){const t=i/(hi?22:4),x=(r()-0.5)*0.02;lock(head,at([x,0.178,-0.02+t*0.06]),at([x*2,0.30-t*0.07,0.03+t*0.09]),at([x*3,0.22-t*0.13,0.11+t*0.09]),hi?0.04:0.11,rgb(0x2a56b8),rgb(0x6f93dc),{mat:CLOTH,par:NODYE})}
    if(hi)for(const s of [-1,1])tube(head,[[...at([s*0.092,0.035,0.0]),0.008,0.030],[...at([s*0.08,-0.04,-0.02]),0.006,0.024]],gd,{seg:6,mat:GOLD})}
  if(hat==='veil'){const c=rgb(pick([0xd8d2c4,0x9a4a44,0x39465c])),rows=[];for(let i=0;i<=(hi?7:2);i++){const t=i/(hi?7:2),row=[];for(let j=0;j<=(hi?12:4);j++){const a=lerp(-0.62,Math.PI+0.62,j/(hi?12:4)),y=lerp(0.122,-0.16,t),w=t<0.35?lerp(0.035,0.096,Math.sin(t/0.35*Math.PI/2)):lerp(0.096,0.15,(t-0.35)/0.65);row.push(at([Math.cos(a)*w,y-(t>0.6?0.012*Math.sin(j*2.6):0),0.018+Math.sin(a)*w*1.18]))}rows.push(row)}sheet(head,rows,c,{mat:CLOTH,par:0.008})}
  if(role==='noble'){const gold=rgb(0xe0b552),st=[];for(let i=0;i<=(hi?20:6);i++){const a=i/(hi?20:6)*TAU;st.push([Math.cos(a)*0.089,headY+0.052+Math.sin(a)*0.012,0.010+Math.sin(a)*0.103,0.0065,0.009])}tube(head,st,gold,{seg:hi?6:3,mat:GOLD});if(hi)ball(head,at([0,0.042,-0.094]),[0.012,0.016,0.006],rgb(0x2a6fa8),{seg:8,rings:5,mat:GLASS})}
  // what they carry or wear
  let carry=null;const wx=sw+0.055;
  if(role==='noble'){const c=p('cloak',[0,shY,0.06],'torso'),R=hi?10:3,C=hi?14:5,rows=[],cc=rgb(pick([0x7a1420,0x10245a,0x3a1a4a,0x14402c]));
    for(let i=0;i<=R;i++){const t=i/R,y=lerp(shY+0.04,0.16,t),w=lerp(sw*0.8,0.34*wide,Math.pow(t,0.7))+(t<0.12?0:0.03),row=[];for(let j=0;j<=C;j++){const a=(j/C-0.5)*2;row.push([Math.sin(a*1.45)*w,y-(t<0.05?Math.abs(a)*0.03:0),0.02+Math.cos(a*1.45)*lerp(0.12,0.27,t)*wide+(hi?Math.sin(j*2.4)*0.016*t:0)])}rows.push(row)}
    sheet(c,rows,(u,v)=>v<0.07||v>0.93||u>0.93?rgb(0xc9a14a):cc,{mat:CLOTH,par:0.03,thick:0.004});
    if(hi)for(const s of [-1,1])ball(c,[s*sw*0.62,shY+0.02,-0.075],[0.028,0.028,0.015],rgb(0xe0b552),{seg:8,rings:5,mat:GOLD})}
  if(role==='porter'){
    if(r()<0.55){carry='sack';const g=p('prop',[sw,shY+0.05,0.02],'torso'),sx=sw+0.035,jute=rgb(0x9a7f52),c=(i,a,q)=>tone(jute,0.75+0.5*noise(q[0]*50,q[1]*50,q[2]*50));
      loft(g,[[sx-0.04,shY+0.16,-0.24,0.05,0.05],[sx-0.02,shY+0.19,-0.17,0.12,0.11],[sx,shY+0.19,0.02,0.155,0.14],[sx+0.01,shY+0.11,0.22,0.19,0.165],[sx+0.02,shY+0.0,0.34,0.11,0.09]],{seg:hi?14:5,color:c,mat:CLOTH,shape:(a,i)=>1+(hi?0.11*Math.sin(a*3+i*2)+0.06*Math.sin(a*7-i):0)});
      tube(g,[[sx-0.045,shY+0.155,-0.25,0.028],[sx-0.065,shY+0.13,-0.31,0.05]],jute,{seg:hi?8:3,mat:CLOTH})}
    else{carry='crate';const g=p('prop',[0,1.05*h,-0.30],'torso'),wd=rgb(0x8a6136),y=1.06*h,z=-0.34;
      for(let i=0;i<(hi?3:1);i++)box(g,[0,y-0.11+i*0.11+(hi?0:0.11),z],[0.23,hi?0.049:0.16,0.14],tone(wd,0.82+i*0.16),TIMBER);
      if(hi)for(const s of [-1,1])for(const k of [-1,1])box(g,[s*0.215,y,z+k*0.135],[0.024,0.17,0.014],tone(wd,0.55),TIMBER)}
  }
  if(role==='vendor'){carry='tray';const g=p('prop',[0,1.05*h,-0.28],'torso'),y=1.05*h,wd=rgb(0x8a6136);
    loft(g,[[0,y-0.02,-0.30,0.25,0.15],[0,y+0.015,-0.30,0.27,0.165]],{seg:hi?16:6,color:wd,mat:TIMBER,round:0.05});
    for(let i=0;i<(hi?16:3);i++){const x=(r()-0.5)*0.36,z=-0.30+(r()-0.5)*0.2,R=hi?0.034+r()*0.01:0.07;ball(g,[x,y+0.015+R*0.8,z],[R,R,R],rgb(pick([0xc4721a,0x6a2a6a,0x5f8a2a,0xa8321c,0xd8a828])),{seg:hi?8:3,rings:hi?5:2})}}
  if(role==='sercie'){carry='spear';const g=p('prop',[wx,0.84*h-0.06,-0.02],'foreR'),x=wx,z=-0.03;
    tube(g,[[x,0.06,z,0.016],[x,2.0*h,z,0.015]],rgb(0x6a4a28),{seg:hi?8:3,mat:TIMBER});
    loft(g,[[x,2.0*h-0.01,z,0.020,0.020],[x,2.0*h+0.06,z,0.050,0.012],[x,2.0*h+0.24,z,0.002,0.002]],{seg:hi?8:4,color:rgb(0xaab4c4),mat:GOLD});
    if(hi){tube(g,[[x,2.0*h-0.05,z,0.024],[x,2.0*h,z,0.022]],rgb(0xc9a14a),{seg:8,mat:GOLD});const rows=[[[x,2.0*h-0.05,z],[x,2.0*h-0.17,z]],[[x+0.15,2.0*h-0.07,z+0.02],[x+0.15,2.0*h-0.15,z+0.02]],[[x+0.27,2.0*h-0.11,z-0.01],[x+0.27,2.0*h-0.12,z-0.01]]];sheet(g,rows,(u,v)=>v>0.4&&v<0.6?STRIPE[0]:main,{mat:CLOTH,par:0.04})}}
  if(role==='carter'){carry='goad';const g=p('prop',[wx,0.84*h-0.06,-0.02],'foreR'),x=wx,y=0.84*h-0.06;
    tube(g,[[x,y-0.14,0.10,0.014],[x,y+0.35,-0.28,0.009],[x,y+0.72,-0.55,0.005]],rgb(0x6a4a28),{seg:hi?6:3,mat:TIMBER});if(hi)tube(g,[[x,y+0.72,-0.55,0.004],[x+0.02,y+0.55,-0.72,0.003],[x+0.03,y+0.25,-0.74,0.002]],boot,{seg:4})}
  if(role==='scholar'){carry='book';const g=p('prop',[-(sw+0.02),1.05*h,-0.1],'torso'),c=rgb(pick([0x6a1c34,0x1f2f4a,0x4a2e1a])),y=1.12*h,x=-(sw-0.015),z=-0.13;
    for(const [dx,w,col] of [[-0.028,0.012,c],[0,0.020,rgb(0xd8cfae)],[0.028,0.012,c]])box(g,[x+dx,y,z],[w,col===c?0.12:0.112,col===c?0.088:0.08],col,SKIN)}
  if(woman&&!robed&&!guard&&role!=='noble'&&role!=='sercie'&&carry!=='sack'&&r()<0.45){
    const R=hi?6:2,C=hi?24:8,rows=[],c=rgb(pick([0xb09a70,0x9a4a2c,0x39465c,0xd8d2c4,0x5d6b42,0x7a1f2a]));
    for(let i=0;i<=R;i++){const t=i/R,row=[];for(let j=0;j<=C;j++){const a=j/C*TAU,c_=Math.cos(a),s_=Math.sin(a),drop=t*(0.13+0.13*Math.max(0,s_)+0.10*Math.max(0,-s_)*Math.abs(Math.cos(a)));
        row.push([c_*lerp(0.070,sw+0.078,Math.pow(t,0.55)),neckY+0.028-drop*Math.pow(t,0.6),0.008+s_*lerp(0.065,0.158*wide+0.012,Math.pow(t,0.6))])}rows.push(row)}
    sheet(torso,rows,(u,v)=>u>0.84?accent:c,{mat:CLOTH,par:0.012,thick:0.003})}
  if(!carry&&woman&&!robed&&!child&&!guard&&!['noble','sercie','keeper','bard','elder','servant','townswoman'].includes(role)||role==='townswoman'&&seed&1){
    // a basket of fruit and greens on the arm
    carry='basket';const g=p('prop',[-(sw+0.055),0.84*h,-0.016],'foreL'),x=-(sw+0.075),y=0.84*h-0.2,z=-0.03,wick=rgb(0x8a6330),sg=hi?14:5;
    loft(g,[[x,y,z,0.085,0.11],[x,y+0.09,z,0.12,0.155],[x,y+0.11,z,0.128,0.165]],{seg:sg,color:(i,a)=>tone(wick,(Math.floor(a*7)+i)&1?1.15:0.75),mat:TIMBER,cap1:false});
    tube(g,[[x,y+0.1,z-0.14,0.008],[x,y+0.19,z-0.07,0.008],[x,y+0.215,z,0.008],[x,y+0.19,z+0.07,0.008],[x,y+0.1,z+0.14,0.008]],wick,{seg:hi?5:3,mat:TIMBER});
    if(hi)for(let i=0;i<9;i++){const a=i*2.4,q=Math.sqrt(i/9);ball(g,[x+Math.cos(a)*q*0.085,y+0.105+(1-q)*0.025,z+Math.sin(a)*q*0.115],[0.032,0.03,0.032],rgb([0xb8321c,0xd98a1a,0x4f7a24,0x6a2a5c][i%4]),{seg:6,rings:4,mat:PAINT})}
  }
  const gold=rgb(0xd9ac45),steel=rgb(0x9aa2ad),wood=rgb(0x6a4a28),red=rgb(0x7c1a1c),gray=rgb(0x8d8b86),wr=[wx,0.84*h-0.06,-0.02],sg=hi?8:3;
  // a panel hung down the front or back of the body, colored by quarter
  const panel=(g,dir,y0,y1,w0,w1,color,o={})=>{const R=hi?10:3,C=hi?8:2,rows=[];for(let i=0;i<=R;i++){const t=i/R,y=lerp(y0,y1,t),w=lerp(w0,w1,t)*wide,row=[];for(let j=0;j<=C;j++){const a=(j/C-0.5)*2*dir;
      const d=(y>waistY?lerp(0.118,0.138,Math.sin(clamp((y-waistY)/(shY-waistY),0,1)*2.2))-ss(shY-0.09,shY,y)*0.04:lerp(0.122,0.17,ss(waistY,0.6*h,y)))*wide+0.012;row.push([a*w,y,dir*-d*(1-0.16*a*a)+0.006])}rows.push(row)}sheet(g,rows,color,{mat:CLOTH,par:NODYE,...o})};
  if(role==='guard'||role==='lampguard'){
    // a quilted coat under a quartered tabard of deep red and gray, a short sword, a small round shield, a spear or the lamp on its pole
    for(const d of [1,-1]){panel(torso,d,shY+0.005,waistY,0.125,0.14,(u,v)=>(u<0.5)!==(v<0.5)?red:gray);panel(p.list.find(q=>q.name==='lap').g,d,waistY,0.56*h,0.14,0.165,(u,v)=>(u<0.5)!==(v<0.5)?gray:red,{par:0.004})}
    tube(body,[[-sw-0.02,waistY,0.0,0.018,0.03],[-sw-0.06,0.56*h,0.13,0.012,0.026]],rgb(0x2e1d12),{seg:sg});tube(body,[[-sw-0.01,waistY+0.02,-0.02,0.012],[-sw+0.0,waistY+0.13,-0.05,0.013]],steel,{seg:sg,mat:GOLD});
    const sh=p('shield',[-(sw+0.075),0.99*h,-0.01],'foreL'),cx=-(sw+0.10),cy=0.95*h,disc=(dx,rad,c,m)=>loft(sh,[[cx-dx+0.012,cy,-0.01,rad,rad],[cx-dx,cy,-0.01,rad*0.96,rad*0.96]],{seg:hi?18:6,color:c,mat:m,round:0.12});
    disc(0,0.21,steel,GOLD);disc(0.012,0.18,red,TIMBER);disc(0.028,0.065,steel,GOLD);
    const g=p('prop',wr,'foreR'),x=wx+0.004,z=-0.035,top=role==='guard'?2.06*h:2.16*h;tube(g,[[x,0.05,z,0.017],[x,top,z,0.015]],wood,{seg:sg,mat:TIMBER});
    if(role==='guard'){loft(g,[[x,top-0.01,z,0.02,0.02],[x,top+0.07,z,0.046,0.012],[x,top+0.25,z,0.002,0.002]],{seg:hi?8:4,color:steel,mat:GOLD})}
    else{const y=top-0.04;tube(g,[[x,y,z,0.012],[x,y+0.06,z-0.2,0.01]],wood,{seg:sg,mat:TIMBER});const l=[x,y-0.09,z-0.2];
      box(g,l,[0.075,0.11,0.075],rgb(0xff3a14),8);for(const dy of [-0.12,0.12])box(g,[l[0],l[1]+dy,l[2]],[0.092,0.014,0.092],rgb(0x3a2a18),GOLD);
      for(const a of [-1,1])for(const b of [-1,1])box(g,[l[0]+a*0.08,l[1],l[2]+b*0.08],[0.008,0.12,0.008],gold,GOLD)}
  }
  if(role==='royal'){
    // white and gold plate, a blue cloak, a long halberd
    const w=rgb(0xe2ded2);loft(torso,[[0,waistY-0.02,0,waistW*1.14,0.118*wide],[0,1.2*h,0,0.170*wide,0.138*wide],[0,1.34*h,-0.006,0.197*wide,0.140*wide],[0,shY-0.01,0.004,sw*0.95,0.10*wide]],{seg:hi?18:5,color:w,mat:GOLD,cap0:false,cap1:false});
    for(const y of [waistY,1.34*h])loft(torso,[[0,y,0,y>1.2*h?0.201*wide:waistW*1.18,y>1.2*h?0.145*wide:0.124*wide],[0,y+0.035,0,y>1.2*h?0.203*wide:waistW*1.18,y>1.2*h?0.146*wide:0.124*wide]],{seg:hi?18:5,color:gold,mat:GOLD,cap0:false,cap1:false});
    if(hi)ball(torso,[0,1.26*h,-0.138*wide],[0.036,0.05,0.012],gold,{seg:10,rings:5,mat:GOLD});
    for(const s of [-1,1]){const n=s<0?'L':'R',a=p.list.find(q=>q.name==='arm'+n).g;ball(a,[s*(sw+0.008),shY-0.045,0.006],[0.082,0.062,0.085],w,{seg:hi?12:5,rings:hi?7:3,mat:GOLD});ball(a,[s*(sw+0.018),shY-0.095,0.006],[0.07,0.03,0.072],gold,{seg:hi?12:4,rings:3,mat:GOLD});
      const f=p.list.find(q=>q.name==='fore'+n).g;tube(f,[[s*(sw+0.042),1.05*h,0.006,0.047],[s*(sw+0.052),0.88*h,-0.012,0.034]],w,{seg:sg,mat:GOLD});
      const sh=p.list.find(q=>q.name==='shin'+n)?.g;if(sh)tube(sh,[[s*hw,0.52*h,-0.012,0.064],[s*hw,0.30*h,0.0,0.060],[s*hw,0.09,0.01,0.050]],w,{seg:sg,mat:GOLD})}
    const c=p('cloak',[0,shY,0.08],'torso'),R=hi?10:3,C=hi?14:4,rows=[],blue=rgb(0x1c3f8e);
    for(let i=0;i<=R;i++){const t=i/R,y=lerp(shY+0.02,0.14,t),row=[];for(let j=0;j<=C;j++){const a=(j/C-0.5)*2;row.push([a*lerp(sw*0.85,0.33,t),y,0.13+0.14*t-a*a*0.05+(hi?Math.sin(j*2.4)*0.018*t:0)])}rows.push(row)}
    sheet(c,rows,(u,v)=>u>0.93?gold:blue,{mat:CLOTH,par:NODYE,thick:0.004});
    const g=p('prop',wr,'foreR'),x=wx+0.004,z=-0.035,top=2.25*h;tube(g,[[x,0.05,z,0.019],[x,top,z,0.017]],rgb(0x3a2a20),{seg:sg,mat:TIMBER});
    loft(g,[[x,top,z,0.024,0.024],[x,top+0.08,z,0.05,0.011],[x,top+0.32,z,0.002,0.002]],{seg:hi?8:4,color:steel,mat:GOLD});
    sheet(g,[[[x,top-0.01,z],[x,top-0.17,z]],[[x,top+0.04,z-0.13],[x,top-0.21,z-0.15]],[[x,top+0.01,z-0.19],[x,top-0.17,z-0.20]]],steel,{mat:GOLD,thick:0.004});box(g,[x,top-0.06,z+0.07],[0.008,0.012,0.06],steel,GOLD);box(g,[x,top-0.02,z],[0.03,0.03,0.03],gold,GOLD);
  }
  if(role==='smith'){const lc=rgb(0x4a2c1a);for(const [g,y0,y1,w0,w1] of [[torso,1.33*h,waistY,0.10,0.14],[p.list.find(q=>q.name==='lap').g,waistY,0.46*h,0.15,0.17]])panel(g,1,y0,y1,w0,w1,lc,{mat:SKIN,par:0})}
  if(role==='keeper'){const c=rgb(0xcfc6ae);panel(torso,1,1.18*h,waistY,0.12,0.135,c);panel(p.list.find(q=>q.name==='lap').g,1,waistY,0.46*h,0.14,0.16,c)}
  if(role==='pauper'){for(let i=0;i<(hi?9:3);i++){const s=r()<0.5?-1:1,y=waistY+r()*0.32,a=r()*1.1*s,c=rgb(pick([0x7a6248,0x4a4a40,0x8a7458,0x3a3228]));box(torso,[Math.sin(a)*waistW*1.08,y,-Math.cos(a)*0.108*wide-0.004],[0.028+r()*0.02,0.03+r()*0.02,0.004],c,CLOTH)}}
  if(role==='elder'){carry='stick';const g=p('prop',wr,'foreR');tube(g,[[wx+0.01,0.02,-0.17,0.012],[wx,0.84*h-0.08,-0.035,0.017],[wx,0.84*h,-0.02,0.022]],wood,{seg:sg,mat:TIMBER})}
  if(role==='waterbearer'){carry='jar';const g=p('prop',[0,H-0.02,0.01],'head'),clay=rgb(0xa8603a),y=H-0.005;
    loft(g,[[0,y,0.012,0.065,0.065],[0,y+0.07,0.012,0.135,0.135],[0,y+0.19,0.012,0.11,0.11],[0,y+0.24,0.012,0.05,0.05],[0,y+0.29,0.012,0.068,0.068]],{seg:hi?14:5,color:(i,a,q)=>tone(clay,i===3?0.7:0.85+0.3*noise(q[0]*30,q[1]*30,q[2]*30)),mat:SKIN,round:0.1})}
  if(role==='servant'&&r()<0.8){carry='bread';const g=p('prop',[0,1.05*h,-0.24],'torso'),c=rgb(0xb47a36),y=1.10*h;
    for(const [dx,dy] of [[-0.07,0],[0.06,0.01],[0,0.06]])loft(g,[[dx-0.02,y+dy-0.02,-0.20,0.02],[dx,y+dy,-0.26,0.052,0.042],[dx+0.03,y+dy+0.02,-0.33,0.018]],{seg:sg,color:tone(c,0.9+dy*3),mat:SKIN});box(g,[0,y-0.05,-0.26],[0.17,0.014,0.11],rgb(0xc9bfa6),CLOTH)}
  if(role==='bard'){const g=p('lute',[0,1.1*h,-0.2],'torso'),w=rgb(0x9a6a30),y=1.08*h,z=-0.20;
    loft(g,[[0.19,y-0.09,z+0.01,0.03,0.03],[0.14,y-0.06,z,0.05,0.115],[0.04,y-0.03,z,0.055,0.13],[-0.05,y+0.0,z,0.03,0.06],[-0.09,y+0.015,z,0.014,0.022]],{seg:hi?16:5,color:(i,a)=>tone(w,Math.sin(a)<0?1.15:0.6),mat:TIMBER});
    tube(g,[[-0.07,y+0.01,z-0.015,0.018,0.012],[-0.34,y+0.10,z-0.02,0.014,0.01],[-0.39,y+0.09,z+0.03,0.01]],tone(w,0.55),{seg:sg,mat:TIMBER});ball(g,[0.07,y-0.04,z-0.056],[0.026,0.026,0.004],rgb(0x1a0e08),{seg:8,rings:3})}
  // tools: each on its own part, hidden unless the work calls for it
  if(!guard&&!child){const g=p('mug',wr,'foreR'),x=wx-0.035,y=0.84*h-0.14,z=-0.03;loft(g,[[x,y,z,0.034,0.034],[x,y+0.10,z,0.04,0.04]],{seg:sg,color:rgb(0x8a6a44),mat:TIMBER,round:0.05});loft(g,[[x,y+0.092,z,0.036,0.036],[x,y+0.106,z,0.03,0.03]],{seg:sg,color:rgb(0xd8cdb0),mat:CLOTH,round:0.1})}
  if(TOOLS.hammer.includes(role)){const g=p('hammer',wr,'foreR'),x=wx-0.01,y=0.84*h-0.11,z=-0.03;tube(g,[[x,y,z+0.07,0.016],[x,y,z-0.25,0.014]],wood,{seg:sg,mat:TIMBER});box(g,[x,y,z-0.27],[0.035,0.075,0.04],rgb(0x4a4c52),GOLD);
    const sp=p('spark',[0,0.9*h,-0.58],'body');for(let i=0;i<(hi?16:5);i++){const a=r()*TAU,e=r()*1.2,L=0.07+r()*0.2,d=[Math.cos(a)*Math.cos(e),Math.sin(e),Math.sin(a)*Math.cos(e)];tube(sp,[[...add([0,0.9*h,-0.58],d,L*0.35),0.005],[...add([0,0.9*h,-0.58],d,L),0.001]],rgb(0xffc040),{seg:3,mat:8,cap0:false,cap1:false})}}
  if(TOOLS.broom.includes(role)){const g=p('broom',wr,'foreR'),x=wx-0.08,z=-0.3,y=0.84*h;tube(g,[[x+0.04,y+0.25,z+0.22,0.015],[x-0.08,0.22,z-0.2,0.015]],wood,{seg:sg,mat:TIMBER});loft(g,[[x-0.08,0.26,z-0.19,0.03,0.025],[x-0.11,0.02,z-0.29,0.14,0.045]],{seg:hi?12:4,color:(i,a)=>tone(rgb(0xb08c48),0.75+0.4*noise(a*20,i*3,1)),mat:TIMBER,round:0.1})}
  if(TOOLS.bucket.includes(role)){const g=p('bucket',[0,0.8*h,-0.34],'body'),y=0.62*h;loft(g,[[0,y,-0.36,0.095,0.095],[0,y+0.2,-0.36,0.12,0.12]],{seg:hi?14:5,color:(i,a)=>tone(wood,0.9+0.3*(Math.floor(a*4)&1)),mat:TIMBER,round:0.05});tube(g,[[-0.11,y+0.2,-0.36,0.008],[0,y+0.31,-0.36,0.008],[0.11,y+0.2,-0.36,0.008]],rgb(0x2a2a2e),{seg:sg});tube(g,[[0,y+0.3,-0.36,0.006],[0,y+0.66,-0.36,0.006]],rgb(0x9a8460),{seg:4,mat:CLOTH,cap0:false,cap1:false})}
  if(TOOLS.net.includes(role)){const g=p('net',[0,0.6,-0.35],'body'),c=rgb(0x8a7a58),n=hi?9:4,at_=(u,v)=>[(u-0.5)*0.75,0.70-v*0.55+Math.sin(u*9+v*7)*0.035,-0.24-Math.sin(v*2.2)*0.24-v*0.1];
    for(let i=0;i<=n;i++)for(const flip of [0,1]){const st=[];for(let j=0;j<=4;j++){const u=i/n,v=j/4;st.push([...(flip?at_(v,u):at_(u,v)),0.004])}tube(g,st,c,{seg:3,mat:CLOTH,cap0:false,cap1:false})}}
  if(child){const k=child;for(const q of p.list){const big=q.name==='head'?1.3:1,g=q.g,pv=q.pivot;for(let i=0;i<g.count*3;i++){const a=i%3;g.p[i]=pv[a]*k+(g.p[i]-pv[a])*k*big}
      }for(const q of p.list)q.pivot=q.pivot.map(v=>v*k)}
  if(hi)for(const {g} of p.list)for(let i=0;i<g.count;i++){const m=g.m[i*4];if(m!==CLOTH&&!(m===SKIN&&g.m[i*4+1]<0.5&&g.p[i*3+1]<1.1*h))continue;const k=0.86+0.28*noise(g.p[i*3]*23,g.p[i*3+1]*9,g.p[i*3+2]*23);for(let q=0;q<3;q++)g.c[i*3+q]*=k}
  const k=child||1;
  return p.done('citizen',{role,woman,long,carry,H:H*k,h:h*k,child:!!child,elder,phase:guard?0:r()*TAU,pace:guard?0.95:(0.9+r()*0.2)/(child?0.75:1)});
}

/* ---------- parts and poses ---------- */
/* ---------- jecooth: a lake fish 0.6 m long, deep in the shoulder, with a mouth full of sharp teeth ---------- */
function jecooth(p,r,lod){
  const hi=!lod,back=mix(rgb(0x24382f),rgb(0x2b3550),r()*0.5),side=rgb(0x7f8f6a),belly=rgb(0xd8c9a0),bar=rgb(0x15201c),fin=mix(rgb(0x9a3b22),rgb(0xb8862c),r()*0.6),tooth=rgb(0xefe6cf),gum=rgb(0x5a1c1c),black=rgb(0x050506);
  const skin=(i,a,q)=>{const v=Math.sin(a);let c=v>0.35?mix(side,back,ss(0.35,0.8,v)):mix(belly,side,ss(-0.75,0.1,v));c=mix(c,bar,ss(0.62,0.95,Math.sin(q[2]*46+Math.sin(q[1]*30)*0.6))*ss(-0.2,0.3,v)*0.75);return tone(c,0.82+0.36*noise(q[0]*60,q[1]*60,q[2]*60))};
  const o={seg:hi?16:6,color:skin,par:0.8},b=p('body',[0,0,0]);
  loft(b,[[0,0.012,-0.262,0.020,0.022],[0,0.016,-0.235,0.034,0.036],[0,0.020,-0.185,0.044,0.056],[0,0.020,-0.11,0.052,0.078],[0,0.014,-0.02,0.050,0.086],[0,0.010,0.06,0.042,0.074]],o);
  // the lower jaw juts, and the teeth stand outside the lips
  const j=p('jaw',[0,-0.014,-0.165],'body');loft(j,[[0,-0.030,-0.150,0.030,0.020],[0,-0.030,-0.215,0.030,0.017],[0,-0.022,-0.272,0.020,0.013],[0,-0.013,-0.292,0.008,0.008]],{...o,seg:hi?10:4,color:(i,a)=>Math.sin(a)>0.4?gum:tone(belly,0.85)});
  const n=hi?8:3;for(let i=0;i<n;i++)for(const s of [-1,1]){const u=i/(n-1),z=-0.275+u*0.085,x=s*(0.011+0.021*Math.sqrt(u)),l=(i%3===1?0.034:0.021)*(1-u*0.35);tube(j,[[x,-0.018-u*0.004,z,0.0042],[x*1.12,-0.018+l,z-0.005,0.0007]],tooth,{seg:hi?5:3,mat:PAINT});if(hi||i===1)tube(b,[[x*0.95,-0.002,z+0.014,0.0038],[x*1.08,-0.002-l*0.85,z+0.010,0.0007]],tooth,{seg:hi?5:3,mat:PAINT})}
  for(const s of [-1,1]){ball(b,[s*0.037,0.042,-0.205],[0.010,0.015,0.015],rgb(0xd9a520),{seg:hi?10:4,rings:hi?6:3,mat:PAINT});ball(b,[s*0.0435,0.042,-0.206],[0.006,0.010,0.009],black,{seg:hi?8:4,rings:hi?5:3,mat:GLASS});
    // gill edge and the paddle behind it
    if(hi)tube(b,[[s*0.045,0.062,-0.128,0.004],[s*0.055,0.018,-0.112,0.005],[s*0.042,-0.034,-0.130,0.004]],tone(back,0.7),{seg:5});
    const w=p('pec'+(s<0?'L':'R'),[s*0.050,-0.016,-0.085],'body'),R=[];for(let i=0;i<=(hi?4:1);i++){const t=i/(hi?4:1),row=[];for(let k=0;k<=(hi?4:1);k++){const v=(k/(hi?4:1)-0.5)*1.3;row.push([s*(0.048+Math.cos(v)*0.085*t*(1-0.1*(k%2))),-0.018-0.035*t,-0.085+Math.sin(v)*0.06*(0.25+t)+0.045*t])}R.push(s>0?row:row.reverse())}sheet(w,R,(u)=>mix(tone(side,0.7),fin,u),{par:0.5,thick:0.001})}
  // spines along the back, a web between
  const crest=(g,z0,z1,y0,h)=>{const N=hi?9:2,R=[[],[]];for(let i=0;i<=N;i++){const t=i/N,z=lerp(z0,z1,t),y=y0(z),q=h*Math.sin(Math.PI*(0.18+t*0.78))*(hi&&i%2?0.8:1);R[0].push([0,y-0.006,z]);R[1].push([0,y+q,z+q*0.55])}sheet(g,R,u=>mix(tone(back,0.8),fin,u),{par:0.5,thick:0.0012})};
  crest(b,-0.12,0.055,z=>0.095-Math.pow((z+0.03)*2.6,2)*0.16,0.062);
  const a1=p('seg1',[0,0.01,0.055],'body');loft(a1,[[0,0.010,0.045,0.043,0.076],[0,0.012,0.115,0.030,0.050],[0,0.014,0.165,0.021,0.034]],o);crest(a1,0.075,0.150,z=>0.075-(z-0.06)*0.42,0.040);
  {const R=[[],[]];for(let i=0;i<=3;i++){const z=0.055+i*0.028,y=-0.062+(z-0.05)*0.36;R[0].push([0,y+0.008,z]);R[1].push([0,y-0.042*Math.sin(Math.PI*(0.3+i*0.2)),z+0.028])}sheet(a1,R,u=>mix(tone(belly,0.7),fin,u),{par:0.5,thick:0.001})}
  const a2=p('seg2',[0,0.014,0.160],'seg1');loft(a2,[[0,0.014,0.152,0.022,0.036],[0,0.016,0.205,0.013,0.022],[0,0.016,0.235,0.009,0.026]],o);
  const t=p('tail',[0,0.016,0.228],'seg2'),R=[],M=hi?8:2;for(let i=0;i<=(hi?3:1);i++){const u=i/(hi?3:1),row=[];for(let k=0;k<=M;k++){const v=k/M*2-1;row.push([0,0.016+v*(0.020+0.098*u),0.226+(0.050+0.075*Math.abs(v)**1.4-(hi&&k%2?0.012:0))*u])}R.push(row)}sheet(t,R,u=>mix(tone(back,0.9),fin,ss(0,0.8,u)),{par:0.5,thick:0.001});
  return p.done('jecooth');
}

const MAKE={tidewalker,padayipm,basodor,bruskav,jecooth};
export const LIFE_KINDS=Object.keys(MAKE);
const CACHE=new Map();
const cached=(key,f)=>{let v=CACHE.get(key);if(!v){v=f();CACHE.set(key,v)}return v};
const kindName=k=>k.replace(/^aritor-/,'');
export const lifeParts=(kind,{seed=0,lod=0}={})=>{kind=kindName(kind);return cached(`${kind}/${seed|0}/${lod}`,()=>MAKE[kind](partSet((seed%97)/97,!!lod),mulberry32((seed|0)*7919+kind.length),lod?1:0))};
export const citizenParts=({role,seed=0,lod=0,sex}={})=>{const ro=role&&CITIZEN_ROLES.includes(role)?role:CITIZEN_ROLES[Math.floor(mulberry32((seed|0)+5)()*CITIZEN_ROLES.length)];
  return cached(`citizen/${ro}/${seed|0}/${lod}/${sex||''}`,()=>citizen(partSet((seed%97)/97,!!lod),mulberry32((seed|0)*2654435761+CITIZEN_ROLES.indexOf(ro)*101+17),lod?1:0,{role:ro,sex,seed}))};

const POSE={
  // state: 'walk' (sideways, when speed>0) or idle
  tidewalker(P,t,speed){
    for(const [n,s] of [['L',-1],['R',1]]){
      for(let i=0;i<3;i++){const f=t*11+i*Math.PI+(s>0?Math.PI:0),lift=Math.max(0,Math.sin(f))*speed;P['leg'+n+i]={r:[0,Math.sin(t*0.7+i)*0.03*(1-speed),s*(lift*0.38-Math.cos(f)*0.14*speed)],p:[0,0,0]}}
      P['eye'+n]={r:[sway(t,0.08,1.3,s),0,s*sway(t,0.14,0.8,s*2)]};
      P['claw'+n]={r:[sway(t,0.10,1.7,s*1.4)-0.04,s*sway(t,0.12,0.9,s),0]};
    }
    P.shell={p:[0,bob(t,0.006*speed,11),0],r:[sway(t,0.015,1.1),0,sway(t,0.05*speed,11)]};
  },
  // state: 'walk' | 'sit' | 'climb' (belly to a wall that stands at z=0, head up) | 'glide'
  padayipm(P,t,speed,state){
    const flick=blink(t,0.23,0.1,0.06,0)?0:Math.sin(t*25)*0.2;
    P.head={r:[sway(t,0.04,1.3),sway(t,0.45,0.55)*(speed?0.3:1),flick*0.2]};
    for(const s of ['L','R'])P['mem'+s]={s:[0.14,1,0.9],p:[0,-0.035,0]};
    P.tail1={r:[-0.15,sway(t,0.12,1.4),0]};P.tail2={r:[-0.2,sway(t,0.16,1.4,-0.8),0]};P.tail3={r:[-0.25,sway(t,0.2,1.4,-1.6),0]};
    if(state==='sit'){
      // up on the haunches, hands together, tail curled over the back
      const a=0.95,nib=Math.sin(t*7)*0.08*(Math.sin(t*0.7)>0.2?1:0);P.body={r:[a,0,0],p:[0,-0.085,0]};P.head.r[0]=-a+0.1+nib*0.5;
      for(const [n,s] of [['L',-1],['R',1]]){P['arm'+n]={r:[-0.35+nib*0.3,0,-s*0.12]};P['fore'+n]={r:[0.85+nib,0,-s*0.38]};P['leg'+n]={r:[0.25,0,0],p:[0,-0.085,0]};P['shin'+n]={r:[-0.2,0,0],p:[0,0,0]}}
      P.tail1.r=[-1.9,sway(t,0.06,1),0];P.tail2.r=[-0.75,0,0];P.tail3.r=[0.45+sway(t,0.1,1.2),0,0];
    }else if(state==='glide'){
      const w=sway(t,0.05,7);P.root={p:[0,0,0],r:[sway(t,0.06,1.1),0,sway(t,0.1,0.8)]};P.head.r=[-0.05,sway(t,0.25,0.5),0];
      for(const [n,s] of [['L',-1],['R',1]]){P['arm'+n]={r:[0.75,0,s*1.25+w*s]};P['fore'+n]={r:[0.2,0,s*0.15]};P['leg'+n]={r:[-0.9,s*0.5,s*1.15+w*s],p:[0,0,0]};P['shin'+n]={r:[0.2,0,0]};P['mem'+n]={s:[0.9,1,1.02],p:[0,0,0]}}
      P.tail1.r=[0.05,sway(t,0.08,2),0];P.tail2.r=[-0.05,sway(t,0.12,2,-1),0];P.tail3.r=[-0.1,sway(t,0.16,2,-2),0];
    }else{
      const climbing=state==='climb',w=climbing?Math.max(speed,0):speed,f=t*(climbing?8:11);
      for(const [n,s] of [['L',-1],['R',1]]){const a=Math.sin(f+(s>0?Math.PI:0)),b=Math.sin(f+(s>0?0:Math.PI));
        P['arm'+n]={r:[a*0.55*w+(climbing?0.55:0),0,climbing?s*0.55:0]};P['fore'+n]={r:[Math.max(0,Math.cos(f+(s>0?Math.PI:0)))*0.6*w-(climbing?0.2:0),0,0]};
        P['leg'+n]={r:[b*0.45*w-(climbing?0.3:0),0,climbing?s*0.45:0]};P['shin'+n]={r:[-Math.max(0,Math.cos(f+(s>0?0:Math.PI)))*0.5*w,0,0]};
        if(climbing)P['mem'+n]={s:[0.35,1,0.95],p:[0,-0.03,0]}}
      P.body={r:[sway(t,0.02*w,22),0,0],p:[0,bob(f,0.012*w),0]};
      if(climbing){P.root={r:[Math.PI/2,0,sway(f,0.05*w)],p:[0,0.34,0.215]};P.head.r=[-0.6,sway(t,0.5,0.6),0];P.tail1.r=[0.05,sway(t,0.1,1.4),0];P.tail2.r=[0,sway(t,0.14,1.4,-1),0];P.tail3.r=[-0.3,0,0]}
    }
  },
  // state: 'still' (caught) or swimming, faster with speed
  jecooth(P,t,speed,state){
    if(state==='still'){P.jaw={r:[-0.30,0,0]};P.seg1={r:[0,0.18,0]};P.seg2={r:[0,0.22,0]};P.tail={r:[0,0.15,0]};return}
    const w=t*(3.2+speed*9),k=0.10+0.10*speed;P.root={p:[0,bob(t,0.012,0.9),0],r:[0,sway(w,k*0.35,1,1.2),sway(t,0.04,0.7)]};
    P.seg1={r:[0,sway(w,k,1),0]};P.seg2={r:[0,sway(w,k*1.6,1,-0.9),0]};P.tail={r:[0,sway(w,k*2.4,1,-1.8),0]};
    P.jaw={r:[-0.10-0.10*Math.max(0,Math.sin(t*1.1))-0.25*Math.max(0,Math.sin(t*0.37)-0.85)/0.15,0,0]};for(const [n,s] of [['L',-1],['R',1]])P['pec'+n]={r:[0,s*0.15,s*sway(t,0.35*(1-speed*0.6),3.1,s*0.6)]};
  },
  // slow undulating fins; speed quickens them
  basodor(P,t,speed){
    const w=t*(0.9+speed*1.1),amp=0.7+0.3*speed;
    P.root={p:[0,sway(w,0.12,1,0.6),0],r:[sway(w,0.025),0,0]};
    for(const [n,s] of [['L',-1],['R',1]]){
      for(let k=1;k<=3;k++)P['fin'+n+k]={r:[k>1?0:sway(w,0.05,1,-1),0,s*amp*(sway(w,[0.16,0.19,0.24][k-1],1,-(k-1)*0.95)+[0.05,0.03,0.02][k-1])]};
      for(let k=1;k<=2;k++)P['hind'+n+k]={r:[0,0,s*amp*sway(w,[0.18,0.25][k-1],1,-1.9-(k-1)*0.95)]};
      P['feelA'+n]={r:[sway(w,0.035,0.8,s),s*sway(w,0.05,0.6),0]};P['feelB'+n]={r:[sway(w,0.09,0.8,s-1),s*sway(w,0.11,0.6,-1),0]};P['feelC'+n]={r:[sway(w,0.14,0.8,s-2),s*sway(w,0.16,0.6,-2),0]};
    }
    for(let i=1;i<=5;i++)P['seg'+i]={r:[sway(w,0.035*amp,1,-i*0.7),0,0]};P.tail={r:[sway(w,0.22*amp,1,-4.6),0,0]};
  },
  // state: 'walk' | 'idle' | 'graze'
  bruskav(P,t,speed,state){
    const f=t*(3.6+speed*1.6),graze=state==='graze'?1:0;
    for(const [n,ph] of [['HL',0],['FL',0.25],['HR',0.5],['FR',0.75]]){const a=f+ph*TAU,lift=Math.max(0,Math.cos(a));
      P['leg'+n]={r:[Math.sin(a)*0.30*speed,0,0],p:[0,lift*0.035*speed,0]};P['shin'+n]={r:[(n[0]==='F'?-1:-0.65)*lift*0.6*speed,0,0]}}
    P.body={p:[0,bob(f,0.022*speed,2),0],r:[sway(f,0.012*speed,2),0,sway(f,0.02*speed)]};
    const flickL=blink(t,0.21,0.2,0.07,0)?0:Math.sin(t*22)*0.45,flickR=blink(t,0.17,0.7,0.06,0)?0:Math.sin(t*24)*0.45;
    P.head={r:[sway(f,0.05*speed,2,1)+sway(t,0.025,0.8)-graze*(0.34+sway(t,0.03,3)),sway(t,0.12,0.37)+sway(f,0.05*speed),sway(t,0.02,0.6)],p:[0,-graze*0.04,0]};
    P.earL={r:[0,flickL,flickL*0.5+sway(t,0.06,0.9)]};P.earR={r:[0,-flickR,-flickR*0.5-sway(t,0.06,1.1)]};
    P.tail={r:[0.05*speed,0,sway(t,0.28,1.7)+sway(t,0.08,4.3)]};
  },
  // state: 'walk' | 'idle' | 'carry' (with speed) | 'sit' (seat 46 cm high) | 'talk' | a piece of work (CITIZEN_WORK) | 'turn' (t: head yaw)
  citizen(P,t,speed,state,info){
    const {long,carry,h,phase,pace,elder}=info,sit=state==='sit'||state==='drink'||state==='mend'||state==='read',w=sit?0:speed,f=t*6.6*pace+phase,br=Math.sin(t*1.7+phase);
    const idle=1-w,hidden={s:[0,0,0]};
    P.body={p:[0,sit?0.51-0.93*h:bob(f,0.026*w)-0.012*w,sit?0.05:0],r:[0,sway(f,0.07*w),sway(t,0.012*idle,0.5,phase)]};
    P.torso={r:[-0.04*w+br*0.008-(sit?0.05:0)-(elder?0.22:0),-sway(f,0.1*w),0]};
    P.head={r:[sway(t,0.05*idle,0.63,phase)+0.02*w+(elder?0.2:0),sway(t,0.5*idle,0.37,phase*2)+sway(f,0.03*w),0]};
    const arm=(n,ax,ex,az=0,ez=0,ay=0)=>{const s=n==='L'?-1:1;P['arm'+n]={r:[ax,ay*s,az*s]};P['fore'+n]={r:[ex,0,ez*s]}};
    for(const [n,s] of [['L',-1],['R',1]]){
      const a=Math.sin(f+(s>0?Math.PI:0)),knee=Math.max(0,Math.cos(f+(s>0?Math.PI:0)));
      if(long){P['leg'+n]={p:[0,knee*0.045*w,-a*0.17*w+(sit?-0.38:0)],r:[-knee*0.2*w,0,0]}}
      else{P['leg'+n]={r:[sit?1.5:a*0.42*w,0,sit?s*0.07:0]};P['shin'+n]={r:[sit?-1.45:-knee*0.75*w-0.03,0,0]}}
      let ax=-a*0.38*w+br*0.01,az=s*(0.02+br*0.008),ex=0.12+Math.max(0,-a)*0.25*w,ez=0;
      if(sit){ax=0.42;ex=0.75;az=s*0.03}
      if(carry==='crate'){ax=0.30;ex=1.20;az=-s*0.05;ez=-s*0.12}
      else if(carry==='tray'){ax=0.22;ex=1.25;az=s*0.02;ez=-s*0.05}
      else if(carry==='basket'&&s<0){ax=0.16;ex=1.45;az=-0.1}
      else if(carry==='sack'&&s>0){ax=1.15;az=0.55;ex=1.75;ez=-0.3}
      else if(carry==='jar'&&s>0){ax=2.2;az=0.45;ex=1.25;ez=-0.35}
      else if(carry==='bread'){ax=0.25;ex=1.35;az=s*0.02;ez=-s*0.2}
      else if((carry==='spear'||info.role==='guard'||info.role==='lampguard'||info.role==='royal')&&s>0){ax=0.12-a*0.06*w;ex=0.55;az=0.08}
      else if((info.role==='guard'||info.role==='lampguard')&&s<0){ax=0.12+a*0.08*w;ex=0.5;az=-0.14}
      else if(carry==='stick'&&s>0){ax=0.22-a*0.25*w;ex=0.35;az=0.04}
      else if(carry==='goad'&&s>0){ax=0.25-a*0.1*w+sway(t,0.12,1.1,phase)*idle;ex=0.55;az=0.05}
      else if(carry==='book'&&s<0){ax=0.10;ex=1.45;az=-0.04;ez=0.20}
      else if(state==='carry'&&!carry){ax=0.45;ex=1.15;ez=-s*0.15}
      P['arm'+n]={r:[ax,0,az]};P['fore'+n]={r:[ex,0,ez]};
    }
    const bend=(a,y=0)=>{P.torso.r[0]=-a;P.torso.r[1]=y;P.head.r[0]=a*0.5};
    for(const n of ['mug','hammer','spark','broom','bucket','net'])P[n]=hidden;
    if(carry==='book')P.prop={};
    if(state==='hammer'){   // a slow lift and a quick fall, sparks at the strike
      const u=(t/1.6)%1,lift=u<0.6?ss(0,0.6,u):1-ss(0.6,0.72,u),hit_=u>0.71&&u<0.8;
      arm('R',0.25+lift*1.5,0.75+lift*0.7,0.1);arm('L',0.55,0.9,0.02,-0.2);bend(0.28-lift*0.12,lift*0.18);P.hammer={};if(hit_)P.spark={s:[1,1,1],r:[0,t*9,0]};
    }else if(state==='sweep'){const u=Math.sin(t*2.4);bend(0.22,u*0.3);arm('R',0.45+u*0.12,0.75,0.05,-0.35);arm('L',0.85-u*0.1,0.85,0.0,-0.55);P.broom={r:[-0.35,u*0.45,0]};
    }else if(state==='draw'){const u=(Math.sin(t*1.9)+1)/2;bend(0.34-u*0.2);arm('R',0.55+u*0.75,0.9-u*0.2,0.03,-0.3);arm('L',0.95-u*0.6,0.55+u*0.4,0.03,-0.3);P.bucket={p:[0,u*0.3,0]};
    }else if(state==='drink'){const u=ss(0.55,0.95,Math.sin(t*0.9+phase));arm('R',0.45+u*0.55,0.95+u*1.15,0.05,-0.25*u);arm('L',0.35,1.15,0.02,-0.25);P.head.r=[u*0.22+sway(t,0.06,1.4),sway(t,0.35,0.5,phase),sway(t,0.05,1.1)];P.mug={};
    }else if(state==='perform'){const u=Math.sin(t*8)*0.12;arm('R',0.32+u*0.3,1.35+u,0.12,-0.55);arm('L',0.55,1.3,0.28,0.35);P.head.r=[0.06+sway(t,0.07,3),sway(t,0.3,0.6),0.12+sway(t,0.08,1.5)];P.torso.r[2]=sway(t,0.06,1.5);
    }else if(state==='watch'){const c=Math.sin(t*0.4+phase)>0.1,u=c?Math.abs(Math.sin(t*6.3)):0;if(c){arm('R',0.55,1.45,0.05,-0.35-u*0.3);arm('L',0.55,1.45,0.05,-0.35-u*0.3)}P.head.r=[sway(t,0.08,3.1),sway(t,0.15,0.7,phase),sway(t,0.1,1.55,phase)];P.body.r[2]=sway(t,0.04,1.55,phase);
    }else if(state==='load'){const u=(Math.sin(t*1.5)+1)/2;bend(0.15+u*0.7);arm('R',0.4+u*0.5,0.9-u*0.5,0.03,-0.2);arm('L',0.4+u*0.5,0.9-u*0.5,0.03,-0.2);
    }else if(state==='mend'){const u=Math.sin(t*3.2);P.torso.r[0]=-0.25;P.head.r=[-0.35+sway(t,0.05,0.7),sway(t,0.12,0.5),0];arm('R',0.6+u*0.14,1.0-u*0.2,0.05+u*0.08,-0.3);arm('L',0.6,1.0,0.03,-0.35);P.net={};
    }else if(state==='read'){P.head.r=[-0.28+sway(t,0.04,0.4),sway(t,0.1,0.33),0];arm('R',0.45,1.45,0.02,-0.45);arm('L',0.45,1.45,0.02,-0.45);if(carry==='book')P.prop={p:[info.woman?0.17:0.2,-0.06,-0.16],r:[-0.9,1.57,0]};
    }else if(state==='lean'){P.body.r=[0.12,0,0.02];P.body.p=[0,-0.03,0.06];if(!carry){arm('R',0.2,1.5,0.0,-0.75);arm('L',0.3,1.4,0.0,-0.8)}if(!long){P.legR={r:[0.3,0,0]};P.shinR={r:[-0.55,0,0]};P.legL={r:[-0.06,0,0]}}
    }else if(state==='pray'){const u=ss(0.2,0.9,Math.sin(t*0.55+phase));bend(0.1+u*0.4);P.head.r=[-0.3-u*0.15,0,0];arm('R',0.45,1.55,0.02,-0.55);arm('L',0.45,1.55,0.02,-0.55);
    }else if(state==='keep'){const g=Math.sin(t*0.8+phase);bend(0.08);arm('R',0.5+(g>0.6?Math.sin(t*4)*0.2:0),0.95,0.08);arm('L',0.45,0.9,0.08);
    }else if(state==='browse'){const g=Math.sin(t*0.6+phase);bend(0.16+g*0.08);if(g>0.2){arm('R',0.55+g*0.4,0.7,0.05)}P.head.r=[-0.25,sway(t,0.45,0.45,phase),0];
    }else if(state==='run'){P.torso.r[0]=-0.22;for(const [n,s] of [['L',-1],['R',1]]){const a=Math.sin(f+(s>0?Math.PI:0));arm(n,-a*0.9,1.4,0.18);if(!long){P['leg'+n]={r:[a*0.85,0,0]};P['shin'+n]={r:[-Math.max(0,Math.cos(f+(s>0?Math.PI:0)))*1.4,0,0]}}else P['leg'+n]={p:[0,Math.max(0,a)*0.06,-a*0.16]}}P.body.p=[0,Math.abs(Math.sin(f))*0.05,0];
    }else if(state==='guard'){const u=Math.sin(t*0.35+phase);P.body.r=[0,0,u*0.025];P.body.p=[u*0.02,-0.004*Math.abs(u),0];P.head.r=[0,sway(t,0.55,0.23,phase)*ss(0,0.4,Math.abs(Math.sin(t*0.11+phase))),0];
    }else if(state==='turn'){P.head.r=[0,t,0];P.torso.r[1]=t*0.18;
    }else if(state==='lookL'||state==='lookR'){P.head.r[1]=state==='lookL'?0.75:-0.75;
    }
    P.lap={r:[sit?1.5:sway(f,0.05*w,2)+w*0.03+(P.torso.r[0]<-0.3?0.04:0),0,sway(f,0.025*w)]};
    if(long)P.hem={r:[sit?-1.42:-w*0.07+sway(f,0.07*w,2,1),0,-sway(f,0.035*w,1,-0.6)]};
    // what stands upright stays upright whatever the arm does
    if(carry==='spear'||carry==='stick'||GUARDS.includes(info.role))P.prop={r:[-(P.armR.r[0]+P.foreR.r[0]+P.torso.r[0]),0,-P.armR.r[2]]};
    if(info.role==='guard'||info.role==='lampguard')P.shield={r:[-(P.armL.r[0]+P.foreL.r[0]),0,0]};
    P.cloak={r:[sit?-0.1:-w*0.2+sway(f,0.04*w,2)-br*0.006,0,sway(t,0.02,1.3,phase)]};
    if(state==='talk'){
      // a hand that makes the point, a nod
      const g=t*1.7;if(!carry||carry==='basket'){P.armR={r:[0.35+Math.sin(g*2)*0.16,Math.sin(g)*0.2,0.14]};P.foreR={r:[1.25+Math.sin(g*3)*0.35,0,Math.sin(g*2+1)*0.2]}}
      P.head={r:[Math.sin(g*3)*0.07,Math.sin(g)*0.16,Math.sin(g*2)*0.05]};P.torso.r[1]=Math.sin(g)*0.09;
    }
  },
};
export function poseParts(parts,t,{speed=0,state}={}){
  const P={},sp=state==='walk'&&!speed?0.6:state==='idle'||state==='sit'?0:clamp(speed,0,1);
  POSE[parts.kind](P,t,sp,state,parts.info);return P;
}
const _e=new THREE.Euler(),_q=new THREE.Quaternion(),_v=new THREE.Vector3(),_s=new THREE.Vector3(),ZERO=[0,0,0],ONE=[1,1,1];
const local=(q,base,m)=>{const p=q?.p||ZERO,r=q?.r||ZERO,s=q?.s||ONE;_q.setFromEuler(_e.set(r[0],r[1],r[2]));return m.compose(_v.set(base[0]+p[0],base[1]+p[1],base[2]+p[2]),_q,_s.set(s[0],s[1],s[2]))};
const _root=new THREE.Matrix4(),_m=new THREE.Matrix4(),_tmp=[];
export function partMatrices(parts,pose={},out=[]){
  local(pose.root,ZERO,_root);
  for(let i=0;i<parts.length;i++){const q=parts[i],j=q.parent?parts.findIndex(o=>o.name===q.parent):-1,up=j<0?ZERO:parts[j].pivot;
    local(pose[q.name],dif(q.pivot,up),_m);const w=out[i]||(out[i]=new THREE.Matrix4());w.multiplyMatrices(j<0?_root:_tmp[j],_m);_tmp[i]=w}
  return out;
}

/* ---------- catalog models ---------- */
// vertex color, baked shade from mt.w, and a finish picked by the material id
const MATS=new Map();
function material(glow=0){
  let m=MATS.get(glow);if(m)return m;
  m=new THREE.MeshStandardMaterial({vertexColors:true,roughness:0.82,metalness:0});
  m.onBeforeCompile=s=>{
    s.vertexShader='attribute vec4 mt;\nvarying vec4 vMt;\n'+s.vertexShader.replace('#include <begin_vertex>','#include <begin_vertex>\nvMt=mt;');
    s.fragmentShader='varying vec4 vMt;\n'+s.fragmentShader.replace('#include <color_fragment>','#include <color_fragment>\ndiffuseColor.rgb*=mix(1.0,vMt.w,0.85);\nfloat id=floor(vMt.x+0.5);')
      .replace('#include <roughnessmap_fragment>','float roughnessFactor=id==7.0?0.12:id==5.0?0.34:id==14.0?mix(0.82,0.28,vMt.y):id==6.0?0.93:0.8;')
      .replace('#include <metalnessmap_fragment>','float metalnessFactor=id==5.0?0.65:0.0;')
      .replace('#include <emissivemap_fragment>',`#include <emissivemap_fragment>\ntotalEmissiveRadiance+=diffuseColor.rgb*${glow.toFixed(2)};`)};
  m.customProgramCacheKey=()=>'aritor-life-'+glow.toFixed(2);MATS.set(glow,m);return m;
}
export function assemble(parts,defaults={}){
  const root=new THREE.Group(),rig=new THREE.Group(),nodes={},pivot=Object.fromEntries(parts.map(q=>[q.name,q.pivot]));root.add(rig);
  for(const q of parts){const n=new THREE.Group(),mesh=new THREE.Mesh(q.geometry,material(q.glow||0));n.name=q.name;mesh.castShadow=true;n.add(mesh);(q.parent?nodes[q.parent]:rig).add(n);nodes[q.name]=n}
  const set=(n,q,base)=>{const p=q?.p||ZERO,r=q?.r||ZERO,s=q?.s||ONE;n.position.set(base[0]+p[0],base[1]+p[1],base[2]+p[2]);n.rotation.set(r[0],r[1],r[2]);n.scale.set(s[0],s[1],s[2])};
  root.userData.pose=(t,speed=defaults.speed??0,state=defaults.state)=>{const P=poseParts(parts,t,{speed,state});set(rig,P.root,ZERO);for(const q of parts)set(nodes[q.name],P[q.name],q.parent?dif(q.pivot,pivot[q.parent]):q.pivot)};
  root.userData.parts=nodes;root.userData.pose(0);
  return adaptPose(root,['speed','state']);
}
export const lifeModel=(kind,o={})=>assemble(lifeParts(kind,o));
export const citizenModel=(o={})=>assemble(citizenParts(o));
