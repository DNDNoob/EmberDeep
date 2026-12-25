// Aritor's mesh builder: everything solid in the city (a palace, a bucket) is collected here in "The mesh format" of docs/aritor.md and
// comes out as one indexed BufferGeometry: position, normal, uv (meters), color (linear), mt (material, parameter, seed, ao), fc (windows).
//   const k=new Kit();k.mat(0,{color:[0.6,0.5,0.35],seed:0.3}).win({bay:2.6,floor:3.3,wall:9.9,kind:1});k.box(-4,0,-3,4,9.9,3);const g=k.build();
// Coordinates: y up, outward normals. push()/pop() keep a transform stack (move, turn about y, scale). Shapes are emitted with the current
// material, window spec and transform. catalogMesh(g) wraps a geometry in a plain material for the asset catalog.
import * as THREE from 'three';
import {TAU} from '../lib/math.js';
import {adaptPose} from '../lib/anim.js';

export const MAT={PLASTER:0,STONE:1,MARBLE:2,TILE:3,TIMBER:4,GADINIUM:5,CLOTH:6,GLASS:7,FADDRAS:8,WATER:9,LEAVES:10,LEAD:11,ROCK:12,WIVER:13,SKIN:14,PAINT:15};
// default linear albedo per material id, when mat() is given no color
const BASE=[[0.60,0.48,0.33],[0.42,0.36,0.28],[0.74,0.71,0.65],[0.42,0.13,0.055],[0.18,0.11,0.06],[0.86,0.68,0.33],[0.45,0.03,0.035],[0.03,0.04,0.05],[1.0,0.16,0.07],[0.02,0.09,0.11],[0.07,0.14,0.03],[0.22,0.25,0.31],[0.28,0.25,0.21],[0.28,0.40,0.55],[0.35,0.20,0.12],[0.10,0.22,0.20]];
const KEYS=[['position',3],['normal',3],['uv',2],['color',3],['mt',4],['fc',4]];
const sub=(a,b)=>[a[0]-b[0],a[1]-b[1],a[2]-b[2]],cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];
const len=a=>Math.hypot(a[0],a[1],a[2]),norm=a=>{const l=len(a)||1;return [a[0]/l,a[1]/l,a[2]/l]},dist=(a,b)=>Math.hypot(a[0]-b[0],a[1]-b[1],a[2]-b[2]);
const CHUNK=120000;
const ID=[1,0,0,0, 0,1,0,0, 0,0,1,0];

export class Kit{
  constructor(){this.cap=0;this.icap=0;this._grow(1024);this._growI(2048);this.reset()}
  reset(){this.count=0;this.ni=0;this.M=ID.slice();this.stack=[];this._xf();this.id=0;this.color=BASE[0];this.y=0;this.seed=0.37;this.ao=1;this.W=null;return this}
  get tris(){return this.ni/3}
  _grow(n){this.cap=n;this.A=KEYS.map(([,s],k)=>{const a=new Float32Array(n*s);if(this.A)a.set(this.A[k]);return a})}
  _growI(n){const a=new Uint32Array(n);if(this.I)a.set(this.I);this.I=a;this.icap=n}
  // ---- state ----
  mat(id,o={}){this.id=id;this.color=o.color||BASE[id]||BASE[0];this.y=o.y??0;if(o.seed!==undefined)this.seed=o.seed;this.ao=o.ao??1;return this}
  win(w){this.W=w&&w.bay>0?w:null;return this}
  // ---- transforms ----
  push(t){this.stack.push(this.M.slice());if(t){if(t.isMatrix4){const e=t.elements;this._mul([e[0],e[4],e[8],e[12],e[1],e[5],e[9],e[13],e[2],e[6],e[10],e[14]])}
      else{this.move(t.x||0,t.y||0,t.z||0);if(t.yaw)this.turn(t.yaw);if(t.scale!==undefined)this.scale(...[].concat(t.scale))}}return this}
  pop(){this.M=this.stack.pop()||ID.slice();this._xf();return this}
  move(x,y,z){return this._mul([1,0,0,x,0,1,0,y,0,0,1,z])}
  turn(a){const c=Math.cos(a),s=Math.sin(a);return this._mul([c,0,s,0,0,1,0,0,-s,0,c,0])}   // as THREE's rotation.y
  scale(x,y=x,z=x){return this._mul([x,0,0,0,0,y,0,0,0,0,z,0])}
  _mul(b){const a=this.M,o=new Array(12);for(let r=0;r<3;r++){const q=r*4;for(let c=0;c<4;c++)o[q+c]=a[q]*b[c]+a[q+1]*b[4+c]+a[q+2]*b[8+c]+(c===3?a[q+3]:0)}this.M=o;this._xf();return this}
  _xf(){const m=this.M,c0=[m[0],m[4],m[8]],c1=[m[1],m[5],m[9]],c2=[m[2],m[6],m[10]];
    this.det=c0[0]*(c1[1]*c2[2]-c1[2]*c2[1])+c0[1]*(c1[2]*c2[0]-c1[0]*c2[2])+c0[2]*(c1[0]*c2[1]-c1[1]*c2[0]);
    const s=Math.sign(this.det)||1,n0=cross(c1,c2),n1=cross(c2,c0),n2=cross(c0,c1);this.N=[n0[0]*s,n1[0]*s,n2[0]*s,n0[1]*s,n1[1]*s,n2[1]*s,n0[2]*s,n1[2]*s,n2[2]*s];
    this.su=(len(c0)+len(c2))/2;this.sv=len(c1)}
  // ---- raw vertices and faces ----
  // one vertex in local coordinates; returns its index
  vert(x,y,z,nx,ny,nz,u=0,v=0,fc=null,wind){
    let i=this.count;if(i>=this.cap)this._grow(this.cap*2);
    const m=this.M,N=this.N,[P,Nn,U,C,T,F]=this.A,a=i*3;
    P[a]=m[0]*x+m[1]*y+m[2]*z+m[3];P[a+1]=m[4]*x+m[5]*y+m[6]*z+m[7];P[a+2]=m[8]*x+m[9]*y+m[10]*z+m[11];
    const X=N[0]*nx+N[1]*ny+N[2]*nz,Y=N[3]*nx+N[4]*ny+N[5]*nz,Z=N[6]*nx+N[7]*ny+N[8]*nz,l=Math.sqrt(X*X+Y*Y+Z*Z)||1;Nn[a]=X/l;Nn[a+1]=Y/l;Nn[a+2]=Z/l;
    U[i*2]=u*this.su;U[i*2+1]=v*this.sv;C[a]=this.color[0];C[a+1]=this.color[1];C[a+2]=this.color[2];
    const b=i*4;T[b]=this.id;T[b+1]=wind??this.y;T[b+2]=this.seed;T[b+3]=this.ao;
    if(fc){F[b]=fc[0]*this.su;F[b+1]=fc[1]*this.sv;F[b+2]=fc[2]*this.sv;F[b+3]=fc[3]}else{F[b]=F[b+1]=F[b+2]=F[b+3]=0}
    this.count=i+1;return i;
  }
  face(a,b,c){if(this.ni+3>this.icap)this._growI(this.icap*2);const I=this.I,n=this.ni;I[n]=a;if(this.det<0){I[n+1]=c;I[n+2]=b}else{I[n+1]=b;I[n+2]=c}this.ni=n+3}
  // flat triangle and quad, corners counterclockwise seen from outside
  tri(a,b,c,uv){const n=cross(sub(b,a),sub(c,a));if(len(n)<1e-10)return this;const P=[a,b,c],t=uv||planarUV(P,norm(n));
    const i=P.map((p,k)=>this.vert(p[0],p[1],p[2],n[0],n[1],n[2],t[k][0],t[k][1]));this.face(i[0],i[1],i[2]);return this}
  quad(a,b,c,d,o={}){const n=cross(sub(c,a),sub(d,b));if(len(n)<1e-10)return this;const P=[a,b,c,d],t=o.uv||planarUV(P,norm(n)),m=norm(n);
    const i=P.map((p,k)=>this.vert(p[0],p[1],p[2],m[0],m[1],m[2],t[k][0],t[k][1],o.fc));this.face(i[0],i[1],i[2]);this.face(i[0],i[2],i[3]);return this}
  // a flat polygon (may be concave): pts in 3D, n its outward normal
  poly(pts,n,o={}){const m=norm(n),ax=Math.abs(m[1])>0.7?[0,2]:Math.abs(m[0])>Math.abs(m[2])?[2,1]:[0,1],flat=pts.map(p=>new THREE.Vector2(p[ax[0]],p[ax[1]]));
    const uv=o.uv||planarUV(pts,m,true),i=pts.map((p,k)=>this.vert(p[0],p[1],p[2],m[0],m[1],m[2],uv[k][0],uv[k][1]));
    for(const f of THREE.ShapeUtils.triangulateShape(flat,[])){const [a,b,c]=f,g=cross(sub(pts[b],pts[a]),sub(pts[c],pts[a]));if(g[0]*m[0]+g[1]*m[1]+g[2]*m[2]>0)this.face(i[a],i[b],i[c]);else this.face(i[a],i[c],i[b])}return this}
  // one upright wall from (x0,z0) to (x1,z1), seen with x0 on the left. Windows are fitted: a whole number of bays and floors
  wall(x0,z0,x1,z1,y0,y1,u0=0,uvy=0){
    const L=Math.hypot(x1-x0,z1-z0),H=y1-y0;if(L<1e-5||H<1e-5)return this;const nx=-(z1-z0)/L,nz=(x1-x0)/L,W=this.W;let fc=[0,0,H,0];
    if(W){const wh=W.wall??H,n=Math.round(L/W.bay),fl=Math.max(1,Math.round(wh/(W.floor||3.3)));u0=0;if(L>W.bay*0.7&&n>0)fc=[L/n,wh/fl,wh,W.kind||0];else fc=[0,0,wh,0]}
    const a=this.vert(x0,y0,z0,nx,0,nz,u0,uvy,fc),b=this.vert(x1,y0,z1,nx,0,nz,u0+L,uvy,fc),c=this.vert(x1,y1,z1,nx,0,nz,u0+L,uvy+H,fc),d=this.vert(x0,y1,z0,nx,0,nz,u0,uvy+H,fc);
    this.face(a,b,c);this.face(a,c,d);return this;
  }
  // ---- solids ----
  // faces: w -x, e +x, n -z, s +z, t top, b bottom. bevel: width of a chamfer on every edge
  box(x0,y0,z0,x1,y1,z1,o={}){
    if(x1<x0)[x0,x1]=[x1,x0];if(y1<y0)[y0,y1]=[y1,y0];if(z1<z0)[z0,z1]=[z1,z0];
    if(o.bevel)return this._bevel(x0,y0,z0,x1,y1,z1,Math.min(o.bevel,(x1-x0)/2,(y1-y0)/2,(z1-z0)/2));
    const f=o.faces||'wenstb';
    if(f.includes('n'))this.wall(x1,z0,x0,z0,y0,y1);if(f.includes('s'))this.wall(x0,z1,x1,z1,y0,y1);
    if(f.includes('e'))this.wall(x1,z1,x1,z0,y0,y1);if(f.includes('w'))this.wall(x0,z0,x0,z1,y0,y1);
    const w=x1-x0,d=z1-z0;
    if(f.includes('t'))this.quad([x0,y1,z1],[x1,y1,z1],[x1,y1,z0],[x0,y1,z0],{uv:[[0,0],[w,0],[w,d],[0,d]]});
    if(f.includes('b'))this.quad([x0,y0,z0],[x1,y0,z0],[x1,y0,z1],[x0,y0,z1],{uv:[[0,0],[w,0],[w,d],[0,d]]});
    return this;
  }
  _bevel(x0,y0,z0,x1,y1,z1,b){
    // the eight corners each give three points, one on each face that meets there
    const X=[x0,x1],Y=[y0,y1],Z=[z0,z1],p=(i,j,k,ax)=>[X[i]+(ax===0?0:i?-b:b),Y[j]+(ax===1?0:j?-b:b),Z[k]+(ax===2?0:k?-b:b)];
    const out=(P,c)=>{const n=cross(sub(P[2],P[0]),sub(P[P.length-1],P[1])),m=P[0];if(n[0]*(m[0]-c[0])+n[1]*(m[1]-c[1])+n[2]*(m[2]-c[2])<0)P.reverse();P.length===3?this.tri(...P):this.quad(...P)};
    const c=[(x0+x1)/2,(y0+y1)/2,(z0+z1)/2];
    for(const s of [0,1]){out([p(s,0,0,0),p(s,1,0,0),p(s,1,1,0),p(s,0,1,0)],c);out([p(0,s,0,1),p(1,s,0,1),p(1,s,1,1),p(0,s,1,1)],c);out([p(0,0,s,2),p(1,0,s,2),p(1,1,s,2),p(0,1,s,2)],c)}
    for(const a of [0,1])for(const d of [0,1]){out([p(0,a,d,1),p(1,a,d,1),p(1,a,d,2),p(0,a,d,2)],c);out([p(a,0,d,0),p(a,1,d,0),p(a,1,d,2),p(a,0,d,2)],c);out([p(a,d,0,0),p(a,d,1,0),p(a,d,1,1),p(a,d,0,1)],c)}
    for(const i of [0,1])for(const j of [0,1])for(const k of [0,1])out([p(i,j,k,0),p(i,j,k,1),p(i,j,k,2)],c);
    return this;
  }
  // walls of any polygon [[x,z],...] (either winding) from y0 to y1. cap: true/'top', 'bottom', 'both', false
  prism(pts,y0,y1,o={}){
    const cap=o.cap??true;let area=0;const n=pts.length;for(let i=0;i<n;i++){const a=pts[i],b=pts[(i+1)%n];area+=a[0]*b[1]-b[0]*a[1]}
    const P=area>0?pts.slice().reverse():pts;let u=0;   // walk with the outside on the wall's front
    for(let i=0;i<n;i++){const a=P[i],b=P[(i+1)%n];this.wall(a[0],a[1],b[0],b[1],y0,y1,u);u+=Math.hypot(b[0]-a[0],b[1]-a[1])}
    if(cap===true||cap==='top'||cap==='both')this.poly(P.map(p=>[p[0],y1,p[1]]),[0,1,0]);
    if(cap==='bottom'||cap==='both')this.poly(P.map(p=>[p[0],y0,p[1]]),[0,-1,0]);
    return this;
  }
  // a profile [[r,y],...] turned about the y axis; list it from the bottom up and the outside faces out. Corners sharper than ~35° stay hard.
  // ribs: count of ribs (depth>0 raised, <0 fluted); arc: [from,to] angles
  lathe(profile,seg=24,o={}){
    const {ribs=0,ribDepth=0.05,x=0,y=0,z=0,arc=[0,TAU],smooth=true}=o,pr=profile,n=pr.length;if(n<2)return this;
    const per=ribs?Math.max(1,Math.ceil(seg/ribs/6))*6*ribs:seg,S=Math.max(3,o.ribs?per:seg),full=arc[1]-arc[0]>TAU-1e-6;
    const rib=a=>!ribs?1:ribDepth>0?1+ribDepth*Math.pow(Math.abs(Math.cos(a*ribs/2)),14):1+ribDepth*Math.pow(Math.abs(Math.sin(a*ribs/2)),0.6);
    const seq=[];for(let i=0;i<n-1;i++){const dr=pr[i+1][0]-pr[i][0],dy=pr[i+1][1]-pr[i][1],l=Math.hypot(dr,dy);if(l>1e-6)seq.push({a:pr[i],b:pr[i+1],n:[dy/l,-dr/l],l})}
    const join=(p,q)=>smooth&&p&&q&&p.n[0]*q.n[0]+p.n[1]*q.n[1]>0.82&&dist([...p.b,0],[...q.a,0])<1e-5?norm([p.n[0]+q.n[0],p.n[1]+q.n[1],0]):null;
    let R=0;for(const p of pr)R=Math.max(R,p[0]);let v=0;
    const fcOf=s=>{if(!this.W||Math.abs(s.n[1])>0.3)return null;const L=(arc[1]-arc[0])*s.a[0],H=s.l,nb=Math.round(L/this.W.bay),fl=Math.max(1,Math.round(H/(this.W.floor||3.3)));return nb>2?[L/nb,H/fl,H,this.W.kind||0]:null};
    seq.forEach((s,i)=>{
      const na=join(seq[i-1],s)||s.n,nb=join(s,seq[i+1])||s.n,fc=fcOf(s),ur=fc?s.a[0]:R,base=this.count;
      for(let j=0;j<=S;j++){const a=arc[0]+(arc[1]-arc[0])*j/S,c=Math.cos(a),sn=Math.sin(a),k=rib(a),dk=ribs?(rib(a+1e-3)-rib(a-1e-3))/2e-3/k:0;
        for(const [p,m,vv] of [[s.a,na,fc?0:v],[s.b,nb,fc?s.l:v+s.l]]){
          // turning toward growing a runs around +x -> +z: seen from outside that is right to left, so u counts down
          this.vert(x+p[0]*k*c,y+p[1],z+p[0]*k*sn, m[0]*(c+dk*sn),m[1],m[0]*(sn-dk*c), (arc[1]-a)*ur,vv,fc)}}
      for(let j=0;j<S;j++){const q=base+j*2;if(s.a[0]>1e-6)this.face(q,q+1,q+2);if(s.b[0]>1e-6)this.face(q+2,q+1,q+3)}
      v+=s.l;
    });
    if(!full&&o.sides!==false)for(const [a,dir] of [[arc[0],-1],[arc[1],1]]){const c=Math.cos(a),sn=Math.sin(a),pts=pr.map(p=>[x+p[0]*c,y+p[1],z+p[0]*sn]);if(pr[0][0]>1e-6)pts.unshift([x,y+pr[0][1],z]);if(pr[n-1][0]>1e-6)pts.push([x,y+pr[n-1][1],z]);this.poly(pts,[-sn*dir,0,c*dir])}
    return this;
  }
  // a flat disc or ring facing up or down; uv meters from the center
  disc(x,y,z,r,seg=24,o={}){const {inner=0,down=false}=o,ny=down?-1:1,base=this.count;
    for(let j=0;j<=seg;j++){const a=TAU*j/seg,c=Math.cos(a),s=Math.sin(a);for(const q of [inner,r])this.vert(x+c*q,y,z+s*q,0,ny,0,c*q,s*q)}
    for(let j=0;j<seg;j++){const q=base+j*2;if(down){if(inner>0)this.face(q,q+1,q+2);this.face(q+2,q+1,q+3)}else{if(inner>0)this.face(q,q+2,q+1);this.face(q+2,q+3,q+1)}}return this}
  cyl(x,y0,z,r0,r1,h,seg=16,o={}){const caps=o.caps??true,smooth=o.smooth??seg>8;
    if(smooth)this.lathe([[r0,0],[r1,h]],seg,{x,y:y0,z});
    else{const p=(r,j,y)=>{const a=TAU*j/seg+(o.phase||0);return [x+Math.cos(a)*r,y,z+Math.sin(a)*r]};let u=0;
      for(let j=0;j<seg;j++){const A=p(r0,j+1,y0),B=p(r0,j,y0),C=p(r1,j,y0+h),D=p(r1,j+1,y0+h),L=dist(A,B);
        if(r0===r1)this.wall(A[0],A[2],B[0],B[2],y0,y0+h,u);else this.quad(A,B,C,D,{uv:[[u,0],[u+L,0],[u+L,h],[u,h]]});u+=L}}
    if(caps===true||caps==='top'){if(r1>1e-4)this.disc(x,y0+h,z,r1,seg)}if(caps===true||caps==='bottom'){if(r0>1e-4)this.disc(x,y0,z,r0,seg,{down:true})}return this}
  dome(r,h=r,seg=32,rings=10,o={}){const pr=[];for(let i=0;i<=rings;i++){const a=i/rings*Math.PI/2;pr.push([Math.max(0,Math.cos(a)*r),Math.sin(a)*h])}pr[rings]=[0,h];return this.lathe(pr,seg,o)}
  // ellipsoid; noise(nx,ny,nz) -> radius factor bends it into rocks and leaf clumps
  sphere(x,y,z,rx,ry=rx,rz=rx,o={}){const {seg=12,rings=8,noise=null,wind}=o,base=this.count;
    const at=(a,b)=>{const c=Math.cos(b),d=[Math.cos(a)*c,Math.sin(b),Math.sin(a)*c],k=noise?noise(d[0],d[1],d[2]):1;return [x+d[0]*rx*k,y+d[1]*ry*k,z+d[2]*rz*k]};
    for(let i=0;i<=rings;i++){const b=(i/rings-0.5)*Math.PI;for(let j=0;j<=seg;j++){const a=TAU*j/seg,p=at(a,b),c=Math.cos(b);let n=[Math.cos(a)*c/rx,Math.sin(b)/ry,Math.sin(a)*c/rz];
      if(noise&&i>0&&i<rings){const e=0.12,m=cross(sub(at(a,b+e),at(a,b-e)),sub(at(a+e,b),at(a-e,b)));if(len(m)>1e-9)n=m}
      this.vert(p[0],p[1],p[2],n[0],n[1],n[2],(1-j/seg)*TAU*rx,i/rings*Math.PI*ry,null,wind)}}
    for(let i=0;i<rings;i++)for(let j=0;j<seg;j++){const q=base+i*(seg+1)+j,u=q+seg+1;if(i>0)this.face(q,u,q+1);if(i<rings-1)this.face(q+1,u,u+1)}return this}
  // a tube along points; r a number or f(t 0..1)
  tube(pts,r,o={}){const {seg=6,caps=true,wind}=o,n=pts.length;if(n<2)return this;const R=typeof r==='function'?r:()=>r;let side=null,v=0;const base=this.count,ends=[];
    for(let i=0;i<n;i++){const p=pts[i],t=norm(sub(pts[Math.min(n-1,i+1)],pts[Math.max(0,i-1)]));
      if(!side)side=norm(cross(t,Math.abs(t[1])>0.9?[1,0,0]:[0,1,0]));else{const d=side[0]*t[0]+side[1]*t[1]+side[2]*t[2];side=norm([side[0]-t[0]*d,side[1]-t[1]*d,side[2]-t[2]*d])}
      const up=cross(t,side),q=R(i/(n-1));if(i)v+=dist(p,pts[i-1]);ends.push({p,t,side,up,q});
      for(let j=0;j<=seg;j++){const a=TAU*j/seg,c=Math.cos(a),s=Math.sin(a),d=[side[0]*c+up[0]*s,side[1]*c+up[1]*s,side[2]*c+up[2]*s];this.vert(p[0]+d[0]*q,p[1]+d[1]*q,p[2]+d[2]*q,d[0],d[1],d[2],j/seg*TAU*q,v,null,wind)}}
    for(let i=0;i<n-1;i++)for(let j=0;j<seg;j++){const q=base+i*(seg+1)+j,u=q+seg+1;this.face(q,q+1,u);this.face(u,q+1,u+1)}
    if(caps)for(const [e,dir] of [[ends[0],-1],[ends[n-1],1]]){if(e.q<1e-4)continue;const P=[];for(let j=0;j<seg;j++){const a=TAU*j/seg*dir,c=Math.cos(a),s=Math.sin(a);P.push([0,1,2].map(k=>e.p[k]+(e.side[k]*c+e.up[k]*s)*e.q))}this.poly(P,e.t.map(v=>v*dir))}
    return this}
  // cloth from a grid of points (rows of [x,y,z]), both sides; wind: number or f(u,v in 0..1) stored in mt.y
  sheet(rows,o={}){const {double=true,wind}=o,R=rows.length,C=rows[0].length;
    const V=[0],U=[0];for(let i=1;i<R;i++)V[i]=V[i-1]+dist(rows[i][0],rows[i-1][0]);for(let j=1;j<C;j++)U[j]=U[j-1]+dist(rows[0][j],rows[0][j-1]);
    const nr=rows.map((r,i)=>r.map((p,j)=>norm(cross(sub(r[Math.min(C-1,j+1)],r[Math.max(0,j-1)]),sub(rows[Math.min(R-1,i+1)][j],rows[Math.max(0,i-1)][j])))));
    for(const s of double?[1,-1]:[1]){const base=this.count;
      rows.forEach((r,i)=>r.forEach((p,j)=>{const n=nr[i][j];this.vert(p[0]+n[0]*s*0.004,p[1]+n[1]*s*0.004,p[2]+n[2]*s*0.004,n[0]*s,n[1]*s,n[2]*s,U[j],V[i],null,typeof wind==='function'?wind(j/(C-1),i/(R-1)):wind)}));
      for(let i=0;i<R-1;i++)for(let j=0;j<C-1;j++){const q=base+i*C+j,u=q+C;if(s>0){this.face(q,q+1,u);this.face(u,q+1,u+1)}else{this.face(q,u,q+1);this.face(u,u+1,q+1)}}}
    return this}
  // ---- roofs (set the roof material first; end:{id,color} paints gable ends) ----
  // a pitched roof over a rectangle whose walls top out at y; the ridge runs along `axis` (default the longer side)
  gable(x0,z0,x1,z1,y,h,o={}){
    const {over=0.4,axis=(x1-x0>=z1-z0?'x':'z'),end=null,ends=true,ridge=true,thick=0.1}=o;
    if(axis==='z'){this.push();this.move((x0+x1)/2,0,(z0+z1)/2).turn(Math.PI/2);const w=(z1-z0)/2,d=(x1-x0)/2;this.gable(-w,-d,w,d,y,h,{...o,axis:'x'});return this.pop()}
    const zm=(z0+z1)/2,D=(z1-z0)/2,k=h/D,ye=y-over*k,a=x0-over*0.6,b=x1+over*0.6,L=b-a,sl=Math.hypot(D+over,h+over*k),t=thick;
    for(const s of [-1,1]){const ze=zm+s*(D+over),P=s<0?[[b,ye+t,ze],[a,ye+t,ze],[a,y+h+t,zm],[b,y+h+t,zm]]:[[a,ye+t,ze],[b,ye+t,ze],[b,y+h+t,zm],[a,y+h+t,zm]];
      this.quad(...P,{uv:[[0,0],[L,0],[L,sl],[0,sl]]});
      const Q=P.map(p=>[p[0],p[1]-t,p[2]]);this._lining(()=>this.quad(Q[1],Q[0],Q[3],Q[2]));
      this.quad(Q[0],Q[1],P[1],P[0],{uv:[[0,0],[L,0],[L,t],[0,t]]});   // eave edge
      this.quad(Q[1],Q[2],P[2],P[1]);this.quad(Q[3],Q[0],P[0],P[3]);   // barge edges
    }
    if(ridge){const n=Math.max(2,Math.ceil(L/0.45)),p=[];for(let i=0;i<=n;i++)p.push([a+L*i/n,y+h+t+0.02,zm]);this.tube(p,q=>0.11+((q*n+0.001)%1)*0.012,{seg:6})}
    if(ends){const keep=[this.id,this.color,this.y,this.ao],W=this.W;if(end)this.mat(end.id,{color:end.color});this.W=null;
      this.tri([x0,y,z0],[x0,y,z1],[x0,y+h,zm],[[0,y],[2*D,y],[D,y+h]]);this.tri([x1,y,z1],[x1,y,z0],[x1,y+h,zm],[[0,y],[2*D,y],[D,y+h]]);
      [this.id,this.color,this.y,this.ao]=keep;this.W=W}
    return this;
  }
  _lining(fn){const keep=[this.id,this.color,this.y,this.ao];this.id=MAT.TIMBER;this.color=BASE[4];this.ao*=0.6;fn();[this.id,this.color,this.y,this.ao]=keep}
  hip(x0,z0,x1,z1,y,h,o={}){
    const {over=0.4,thick=0.1,ridge=true}=o,w=x1-x0,d=z1-z0;
    if(d>w){this.push();this.move((x0+x1)/2,0,(z0+z1)/2).turn(Math.PI/2);this.hip(-d/2,-w/2,d/2,w/2,y,h,o);return this.pop()}
    const k=h/(d/2),ye=y-over*k,t=thick,a=x0-over,b=x1+over,c=z0-over,e=z1+over,zm=(z0+z1)/2,in_=d/2+over,r0=a+in_,r1=b-in_,H=y+h+t,sl=Math.hypot(d/2+over,h+over*k),E=ye+t;
    const A=[a,E,c],B=[b,E,c],C=[b,E,e],Dd=[a,E,e],R0=[r0,H,zm],R1=[Math.max(r0,r1),H,zm];
    const side=(p,q,s,t2)=>{const L=dist(p,q),u=(r)=>((r[0]-p[0])*(q[0]-p[0])+(r[2]-p[2])*(q[2]-p[2]))/L;
      if(t2&&dist(s,t2)>0.01)this.quad(p,q,s,t2,{uv:[[0,0],[L,0],[u(s),sl],[u(t2),sl]]});else this.tri(p,q,s,[[0,0],[L,0],[u(s),sl]])};
    side(B,A,R0,R1);side(Dd,C,R1,R0);side(A,Dd,R0);side(C,B,R1);
    const down=p=>[p[0],p[1]-t,p[2]];
    for(const [p,q] of [[B,A],[Dd,C],[A,Dd],[C,B]])this.quad(down(p),down(q),q,p);
    this._lining(()=>this.quad(down(A),down(B),down(C),down(Dd)));
    if(ridge)for(const [p,q] of [[R0,R1],[A,R0],[Dd,R0],[B,R1],[C,R1]])if(dist(p,q)>0.05){const n=Math.max(2,Math.ceil(dist(p,q)/0.45)),P=[];for(let i=0;i<=n;i++)P.push(p.map((v,j)=>v+(q[j]-v)*i/n+(j===1?0.015:0)));this.tube(P,f=>0.095+((f*n+0.001)%1)*0.012,{seg:6})}
    return this;
  }
  // a roof deck at y with a parapet wall and coping stones around it. cap: {id,color} for the deck
  flatRoof(x0,z0,x1,z1,y,o={}){
    const {parapet=0.9,thick=0.3,deck=null,coping={id:MAT.STONE},over=0.07}=o,t=thick;
    const keep=[this.id,this.color,this.y,this.ao],W=this.W;this.W=null;
    if(deck)this.mat(deck.id,{color:deck.color});else{this.id=MAT.STONE;this.color=[0.33,0.27,0.20]}
    this.quad([x0+t,y+0.02,z1-t],[x1-t,y+0.02,z1-t],[x1-t,y+0.02,z0+t],[x0+t,y+0.02,z0+t]);
    [this.id,this.color,this.y,this.ao]=keep;
    if(parapet>0){const Y=y+parapet;
      this.box(x0,y,z0,x1,Y,z0+t,{faces:'nsew'});this.box(x0,y,z1-t,x1,Y,z1,{faces:'nsew'});this.box(x0,y,z0+t,x0+t,Y,z1-t,{faces:'ew'});this.box(x1-t,y,z0+t,x1,Y,z1-t,{faces:'ew'});
      if(coping){this.mat(coping.id,{color:coping.color});const q=over,c=0.12;
        this.box(x0-q,Y,z0-q,x1+q,Y+c,z0+t+q);this.box(x0-q,Y,z1-t-q,x1+q,Y+c,z1+q);this.box(x0-q,Y,z0+t+q,x0+t+q,Y+c,z1-t-q);this.box(x1-t-q,Y,z0+t+q,x1+q,Y+c,z1-t-q)}}
    [this.id,this.color,this.y,this.ao]=keep;this.W=W;return this;
  }
  // ---- architecture ----
  // a column standing at (x,y,z): base, shaft with entasis (fluted), capital. order: tuscan, doric, ionic, corinthian
  column(o={}){
    const {x=0,y=0,z=0,h=6,r=0.4,order='doric',flutes=order==='tuscan'?0:order==='doric'?16:20,seg=18}=o,hb=r*0.9,hc=order==='corinthian'?r*2.2:order==='ionic'?r*1.1:r*0.95,hs=h-hb-hc;
    const keep=[this.W];this.W=null;this.push();this.move(x,y,z);
    this.box(-r*1.42,0,-r*1.42,r*1.42,hb*0.38,r*1.42,{faces:'wenst'});
    this.lathe([[r*1.36,hb*0.38],[r*1.4,hb*0.52],[r*1.32,hb*0.66],[r*1.14,hb*0.7],[r*1.12,hb*0.8],[r*1.22,hb*0.87],[r*1.18,hb*0.96],[r*1.02,hb]],seg);
    const sh=[];for(let i=0;i<=5;i++){const t=i/5;sh.push([r*(1-0.16*t*t+0.025*Math.sin(t*Math.PI)),hb+hs*t])}
    this.lathe(sh,flutes?flutes*3:seg,flutes?{ribs:flutes,ribDepth:-0.07}:{});
    const r1=r*0.84,t0=hb+hs;
    this.lathe([[r1,t0],[r1*1.12,t0+0.02*r],[r1*1.12,t0+0.12*r],[r1,t0+0.14*r]],seg);
    if(order==='corinthian'){this.lathe([[r1,t0+0.14*r],[r1*1.08,t0+hc*0.3],[r1*1.14,t0+hc*0.55],[r1*1.34,t0+hc*0.8],[r1*1.6,t0+hc*0.86]],32,{ribs:8,ribDepth:0.16});
      for(let row=0;row<2;row++)for(let i=0;i<8;i++){const a=TAU*(i+row*0.5)/8,c=Math.cos(a),s=Math.sin(a),yb=t0+hc*(0.12+row*0.26);this.tube([[c*r1,yb,s*r1],[c*r1*1.14,yb+hc*0.2,s*r1*1.14],[c*r1*1.34,yb+hc*0.3,s*r1*1.34],[c*r1*1.44,yb+hc*0.26,s*r1*1.44]],f=>r*0.13*(1-f*0.6),{seg:5})}
      this.box(-r*1.5,h-hc*0.14,-r*1.5,r*1.5,h,r*1.5,{bevel:r*0.07})}
    else if(order==='ionic'){this.lathe([[r1,t0+0.14*r],[r1*1.25,t0+hc*0.55],[r1*1.2,t0+hc*0.7]],seg);
      this.box(-r*1.3,t0+hc*0.5,-r*0.95,r*1.3,t0+hc*0.8,r*0.95);
      for(const s of [-1,1])for(const f of [-1,1]){const cx=s*r*1.18,cy=t0+hc*0.42,p=[];for(let i=0;i<=22;i++){const a=i/22*Math.PI*3.4,q=r*0.42*(1-i/26);p.push([cx+s*Math.sin(a)*q,cy+Math.cos(a)*q,f*r*0.96])}this.tube(p,r*0.07,{seg:5})}
      this.box(-r*1.45,h-hc*0.2,-r*1.15,r*1.45,h,r*1.15,{bevel:r*0.07})}
    else{this.lathe([[r1,t0+0.14*r],[r1,t0+hc*0.3],[r1*1.3,t0+hc*0.55],[r1*1.5,t0+hc*0.68]],seg);this.box(-r*1.34,h-hc*0.32,-r*1.34,r*1.34,h,r*1.34,{bevel:r*0.05})}
    this.pop();this.W=keep[0];return this;
  }
  // a wall piece with an arched opening, centered on x=0 and z=0, standing on y=0. w,h: the opening (h to the crown), depth along z,
  // thick: masonry beside and above it. o: {top: wall height, voussoirs, keystone, seg, stone:{id,color}, spring: springing height}
  arch(w,h,depth,thick,o={}){
    const {voussoirs=true,seg=14,stone=null}=o,R=w/2,rise=Math.min(o.rise??R,h),sp=h-rise,H=o.top??h+thick,X=R+thick,d=depth/2;
    const curve=[];for(let i=0;i<=seg;i++){const a=Math.PI*(1-i/seg);curve.push([Math.cos(a)*R,sp+Math.sin(a)*rise])}
    const W=this.W;this.W=null;
    for(const s of [1,-1]){const z=s*d,n=[0,0,s],F=(x,y)=>[x,y,z],uvOf=P=>P.map(p=>[(p[0]*s+X),p[1]]);
      for(const sx of [-1,1]){const P=[F(sx*X,0),F(sx*R,0),F(sx*R,sp),F(sx*X,sp)];if(sx*s>0)P.reverse();this.quad(...P,{uv:uvOf(P),fc:[0,0,H,0]})}
      // the spandrels and the wall over the crown, in strips from the curve to the top
      const xs=[-X,...curve.map(p=>p[0]),X],ys=[sp,...curve.map(p=>p[1]),sp];
      for(let i=0;i<xs.length-1;i++){const P=[F(xs[i],ys[i]),F(xs[i+1],ys[i+1]),F(xs[i+1],H),F(xs[i],H)];if(s<0)P.reverse();if(xs[i+1]-xs[i]>1e-5)this.quad(...P,{uv:uvOf(P),fc:[0,0,H,0]})}}
    this.box(-X,0,-d,X,H,d,{faces:'wet'});
    for(const sx of [-1,1])this.quad(...(sx<0?[[-R,0,d],[-R,0,-d],[-R,sp,-d],[-R,sp,d]]:[[R,0,-d],[R,0,d],[R,sp,d],[R,sp,-d]]));   // jambs
    let u=0;for(let i=0;i<seg;i++){const a=curve[i],b=curve[i+1],l=Math.hypot(b[0]-a[0],b[1]-a[1]);this.quad([a[0],a[1],d],[a[0],a[1],-d],[b[0],b[1],-d],[b[0],b[1],d],{uv:[[u,0],[u,depth],[u+l,depth],[u+l,0]]});u+=l}
    if(voussoirs){const keep=[this.id,this.color,this.y,this.ao,this.seed];if(stone)this.mat(stone.id,{color:stone.color});
      const n=Math.max(5,Math.round(Math.PI*R/0.42))|1,t=Math.min(thick*0.8,Math.max(0.22,w*0.14)),out=0.06;
      for(let i=0;i<n;i++){const a0=Math.PI*(1-i/n)-0.008,a1=Math.PI*(1-(i+1)/n)+0.008,key=i===(n-1)/2&&o.keystone!==false,tt=key?t*1.3:t,q=d+out+(key?0.04:0);this.seed=(keep[4]+i*0.137)%1;
        const p=(a,k,z)=>[Math.cos(a)*(R+k),sp+Math.sin(a)*(rise+k),z];
        for(const s of [1,-1]){const z=s*q,z0=s*(d-0.01),P=[p(a0,0,z),p(a1,0,z),p(a1,tt,z),p(a0,tt,z)];if(s<0)P.reverse();this.quad(...P);
          const side=(A,B,C,D)=>s<0?this.quad(A,B,C,D):this.quad(D,C,B,A);
          side(p(a0,tt,z),p(a0,tt,z0),p(a1,tt,z0),p(a1,tt,z));side(p(a0,0,z0),p(a0,0,z),p(a1,0,z),p(a1,0,z0));side(p(a0,0,z0),p(a0,tt,z0),p(a0,tt,z),p(a0,0,z));side(p(a1,0,z),p(a1,tt,z),p(a1,tt,z0),p(a1,0,z0));}}
      // impost blocks where the arch springs
      for(const sx of [-1,1])this.box(sx*R-(sx>0?0:t),sp-0.16,-d-out-0.02,sx*R+(sx>0?t:0),sp,d+out+0.02);
      [this.id,this.color,this.y,this.ao,this.seed]=keep}
    this.W=W;return this;
  }
  // steps climbing toward +z from z=0, centered on x, solid down to y
  stairs(w,rise,run,n,o={}){const {x=0,y=0,z=0}=o,W=this.W;this.W=null;const a=x-w/2,b=x+w/2;
    for(let i=0;i<n;i++){const z0=z+i*run,z1=z0+run,top=y+(i+1)*rise;
      this.wall(b,z0,a,z0,top-rise,top);this.quad([a,top,z1],[b,top,z1],[b,top,z0],[a,top,z0],{uv:[[0,0],[w,0],[w,run],[0,run]]});
      this.wall(b,z1,b,z0,y,top);this.wall(a,z0,a,z1,y,top)}
    this.wall(a,z+n*run,b,z+n*run,y,y+n*rise);this.W=W;return this}
  // a molding swept along a path [[x,y,z],...] (or [[x,z]] at o.y). profile [[out,up],...] bottom to top; out is to the right of travel
  // seen as (dz,-dx): for a closed loop it always points away from the inside. side:-1 flips an open one
  cornice(path,profile,o={}){
    const {closed=false,y=0,caps=true}=o;let P=path.map(p=>p.length===2?[p[0],y,p[1]]:p);const n=P.length;if(n<2)return this;
    let side=o.side??1;if(closed){let area=0;for(let i=0;i<n;i++){const a=P[i],b=P[(i+1)%n];area+=a[0]*b[2]-b[0]*a[2]}side=area>0?1:-1}
    const segs=closed?n:n-1,nm=[];for(let i=0;i<segs;i++){const a=P[i],b=P[(i+1)%n],dx=b[0]-a[0],dz=b[2]-a[2],l=Math.hypot(dx,dz)||1;nm.push([dz/l*side,-dx/l*side])}
    const miter=i=>{const a=nm[closed?(i+segs-1)%segs:Math.max(0,i-1)],b=nm[closed?i%segs:Math.min(segs-1,i)],k=Math.max(0.25,1+a[0]*b[0]+a[1]*b[1]);return [(a[0]+b[0])/k,(a[1]+b[1])/k]};
    const at=(i,q)=>{const p=P[i%n],m=miter(i%n);return [p[0]+m[0]*q[0],p[1]+q[1],p[2]+m[1]*q[0]]};
    let v=0;for(let j=0;j<profile.length-1;j++){const a=profile[j],b=profile[j+1],l=Math.hypot(b[0]-a[0],b[1]-a[1]);if(l<1e-6)continue;let u=0;
      for(let i=0;i<segs;i++){const A=at(i,a),B=at(i+1,a),C=at(i+1,b),D=at(i,b),L=dist(P[i],P[(i+1)%n]),uv=[[u,v],[u+L,v],[u+L,v+l],[u,v+l]];
        if(side>0)this.quad(B,A,D,C,{uv:[uv[1],uv[0],uv[3],uv[2]]});else this.quad(A,B,C,D,{uv});u+=L}v+=l}
    if(!closed&&caps)for(const [i,d] of [[0,-1],[n-1,1]]){const s=nm[i?segs-1:0],t=[-s[1]*side*d,0,s[0]*side*d],Q=profile.map(q=>at(i,q));Q.push(at(i,[0,profile[profile.length-1][1]]),at(i,[0,profile[0][1]]));
      const C=Q.filter((p,k)=>dist(p,Q[(k+1)%Q.length])>1e-5);if(C.length>2)this.poly(C,t)}
    return this}
  // a balustrade or railing along a path (as for cornice). style: 'baluster' (stone), 'rail' (timber posts), 'iron'
  rail(path,o={}){
    const {h=1,style='baluster',spacing=style==='baluster'?0.34:style==='iron'?0.16:1.4,closed=false,y=0}=o,P=path.map(p=>p.length===2?[p[0],y,p[1]]:p),n=P.length,W=this.W;this.W=null;
    if(style==='baluster'){this.cornice(P,[[-0.01,0],[0.14,0],[0.14,0.12],[-0.14,0.12],[-0.14,0]].map(([a,b])=>[-a,b]).reverse(),{closed,y});this.cornice(P,[[-0.15,h-0.13],[0.15,h-0.13],[0.17,h-0.05],[0.17,h],[-0.17,h],[-0.17,h-0.05],[-0.15,h-0.13]],{closed,y})}
    const posts=[];for(let i=0;i<(closed?n:n-1);i++){const a=P[i],b=P[(i+1)%n],L=dist(a,b),m=Math.max(1,Math.round(L/spacing));for(let k=0;k<m;k++){const t=(k+(style==='baluster'?0.5:0))/m;posts.push(a.map((v,j)=>v+(b[j]-v)*t))}
      if(style!=='baluster'){const top=[[a[0],a[1]+h,a[2]],[b[0],b[1]+h,b[2]]];this.tube(top,style==='iron'?0.028:0.06,{seg:6});this.tube([[a[0],a[1]+h*(style==='iron'?0.12:0.55),a[2]],[b[0],b[1]+h*(style==='iron'?0.12:0.55),b[2]]],style==='iron'?0.018:0.045,{seg:5})}}
    if(style!=='baluster'&&!closed)posts.push(P[n-1]);
    for(const p of posts){if(style==='baluster'){const g=h-0.25;this.lathe([[0.085,0],[0.085,0.06*g],[0.05,0.12*g],[0.105,0.33*g],[0.085,0.48*g],[0.04,0.78*g],[0.055,0.9*g],[0.085,0.93*g],[0.085,g]],7,{x:p[0],y:p[1]+0.12,z:p[2]})}
      else if(style==='iron')this.cyl(p[0],p[1],p[2],0.014,0.014,h,4,{caps:false});else this.box(p[0]-0.07,p[1],p[2]-0.07,p[0]+0.07,p[1]+h+0.06,p[2]+0.07,{bevel:0.02})}
    this.W=W;return this}
  balustrade(path,o){return this.rail(path,o)}
  // another geometry, moved by t (a Matrix4 or {x,y,z,yaw,scale}). Without its own mt it takes the current material and color
  // room: it stands in that inner room (material.js, mt.w)
  add(geo,t,{room=0}={}){
    this.push(t);const a=geo.attributes,p=a.position,nr=a.normal,u=a.uv,c=a.color,m=a.mt,f=a.fc,base=this.count,keep=[this.id,this.color,this.y,this.seed,this.ao],col=[0,0,0];
    for(let i=0;i<p.count;i++){
      if(m){this.id=m.getX(i);this.y=m.getY(i);this.seed=m.getZ(i);this.ao=room?2*room+Math.max(0.05,Math.min(0.95,m.getW(i))):m.getW(i)*keep[4]}
      if(c){col[0]=c.getX(i);col[1]=c.getY(i);col[2]=c.getZ(i);this.color=col}
      this.vert(p.getX(i),p.getY(i),p.getZ(i),nr?nr.getX(i):0,nr?nr.getY(i):1,nr?nr.getZ(i):0,u?u.getX(i):0,u?u.getY(i):0,f?[f.getX(i),f.getY(i),f.getZ(i),f.getW(i)]:null)}
    const ix=geo.index,n=ix?ix.count:p.count;for(let i=0;i<n;i+=3)this.face(base+(ix?ix.getX(i):i),base+(ix?ix.getX(i+1):i+1),base+(ix?ix.getX(i+2):i+2));
    [this.id,this.color,this.y,this.seed,this.ao]=keep;return this.pop();
  }
  build(){const it=this.buildSteps();for(;;){const r=it.next();if(r.done)return r.value}}
  // the same, a little at a time: a great building's arrays are too much to copy and measure in one frame
  *buildSteps(){
    const g=new THREE.BufferGeometry(),n=this.count;
    for(let i=0;i<KEYS.length;i++){const [k,s]=KEYS[i],src=this.A[i],out=new Float32Array(n*s);for(let a=0;a<n*s;a+=CHUNK){out.set(src.subarray(a,Math.min(n*s,a+CHUNK)),a);if(n*s>CHUNK)yield}g.setAttribute(k,new THREE.BufferAttribute(out,s))}
    g.setIndex(new THREE.BufferAttribute(this.I.slice(0,this.ni),1));
    const P=g.attributes.position.array,box=new THREE.Box3(),lo=box.min,hi=box.max;
    for(let i=0;i<P.length;i+=3){const x=P[i],y=P[i+1],z=P[i+2];if(x<lo.x)lo.x=x;if(y<lo.y)lo.y=y;if(z<lo.z)lo.z=z;if(x>hi.x)hi.x=x;if(y>hi.y)hi.y=y;if(z>hi.z)hi.z=z;if(i%60000===59997)yield}
    g.boundingBox=box;g.boundingSphere=box.getBoundingSphere(new THREE.Sphere());return g;
  }
}
// uv in meters for a flat face: along the horizontal of the face, then up it (x,z on floors)
function planarUV(P,n,world){
  let t,b;if(Math.abs(n[1])>0.999){t=[1,0,0];b=[0,0,-Math.sign(n[1])]}else{t=norm([n[2],0,-n[0]]);b=cross(n,t)}
  const q=P.map(p=>[p[0]*t[0]+p[1]*t[1]+p[2]*t[2],p[0]*b[0]+p[1]*b[1]+p[2]*b[2]]);if(world)return q;
  const u0=Math.min(...q.map(v=>v[0])),v0=Math.min(...q.map(v=>v[1]));return q.map(v=>[v[0]-u0,v[1]-v0]);
}

// A mesh-format geometry in a plain three.js material, for the asset catalog and glass cases (the city itself uses src/aritor/material.js).
// pose(t,{state}) lets faddras flicker; state 'dim' covers it.
export function catalogMesh(geometry){
  const U={uFad:{value:1}},m=new THREE.MeshStandardMaterial({vertexColors:true,roughness:0.75,metalness:0});
  m.onBeforeCompile=s=>{Object.assign(s.uniforms,U);
    s.vertexShader='attribute vec4 mt;flat out float vMat;\n'+s.vertexShader.replace('#include <begin_vertex>','#include <begin_vertex>\nvMat=mt.x;');
    s.fragmentShader='uniform float uFad;flat in float vMat;\n'+s.fragmentShader
      .replace('#include <roughnessmap_fragment>','int mk=int(vMat+0.5);float roughnessFactor=mk==2?0.3:mk==7||mk==9?0.12:mk==5||mk==13?0.32:roughness;')
      .replace('#include <metalnessmap_fragment>','float metalnessFactor=mk==5||mk==13?0.75:metalness;')
      .replace('#include <emissivemap_fragment>','#include <emissivemap_fragment>\nif(mk==8)totalEmissiveRadiance+=vColor.rgb*1.6*uFad;');};
  m.customProgramCacheKey=()=>'aritor-catalog';
  const root=new THREE.Group(),mesh=new THREE.Mesh(geometry,m);mesh.castShadow=mesh.receiveShadow=true;root.add(mesh);
  root.userData.pose=(t,state)=>{U.uFad.value=state==='dim'?0.15:0.92+0.08*Math.sin(t*5.3)+0.05*Math.sin(t*11.7)};
  return adaptPose(root,['state']);
}
