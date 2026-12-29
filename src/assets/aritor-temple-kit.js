// What the Celestion temples and the council chamber are made of (src/aritor/civic/temples.js, council.js). Pure, like aritor-civic-kit.js:
// everything draws on the kit or brush it is handed, so the plan may read a descriptor without a renderer.
//   stained(k,mat,d,o)      a window of painted glass in a wall's opening: spandrels, a deep splay, its molding, the glass (sacred.js)
//   vaultOver(k,B,r,y,def)  a room's painted barrel vault, its ribs and end walls     domeOver(k,B,r,y)  a painted or glazed dome
//   roundWall(k,B,r,y0,y1,doors)   the wall of a circular room
//   archFill(k,w,h,pts)     what is left of a rectangle over an arch           TEMPLE  furniture, taken with sacredKit('pew',..)
import {lancet,paneFace,paneRect,muralFace,muralUV,PANES,GODS7,STAINED,MURAL} from '../aritor/sacred.js';
const TAU=Math.PI*2,PI=Math.PI;
const MARBLE=[0.66,0.62,0.54],WHITE=[0.74,0.71,0.65],OAK=[0.20,0.11,0.05],DARK=[0.11,0.062,0.03],LINEN=[0.62,0.57,0.46],GOLDC=[0.86,0.68,0.33],YELLOW=[0.62,0.36,0.03],BLACK=[0.02,0.016,0.012],BLUE=[0.035,0.07,0.24],WAX=[0.72,0.64,0.46];

/* ---------- openings ---------- */
const circle=(r,cy,n=28)=>Array.from({length:n},(_,i)=>{const a=-PI/2+i/n*TAU;return [Math.cos(a)*r,cy+Math.sin(a)*r]});
export const roundArch=(w,h,n=12)=>{const r=w/2,p=[[-r,0],[r,0]];for(let i=0;i<=n;i++){const a=i/n*PI;p.push([Math.cos(a)*r,h-r+Math.sin(a)*r])}return p};
// the face, at z looking -z, between a rectangle (w x h, foot at y 0) and an outline inside it
export function archFill(k,w,h,pts,z=0){
  const out=([x,y],cy)=>{const dx=x,dy=y-cy,t=Math.min(Math.abs(dx)>1e-6?w/2/Math.abs(dx):1e9,dy>1e-6?(h-cy)/dy:dy<-1e-6?-cy/dy:1e9);return [dx*t,cy+dy*t]},cy=h/2,n=pts.length;
  for(let i=0;i<n;i++){const a=pts[i],b=pts[(i+1)%n],A=out(a,cy),B=out(b,cy);const P=[a,A];
    // the corner of the rectangle, where the two rays land on different sides
    if(Math.abs(A[0]-B[0])>1e-4&&Math.abs(A[1]-B[1])>1e-4)P.push([Math.sign(A[0]+B[0])*w/2,(A[1]+B[1])/2>cy?h:0]);P.push(B,b);
    const Q=P.filter((p,j)=>{const q=P[(j+1)%P.length];return Math.hypot(p[0]-q[0],p[1]-q[1])>1e-4});if(Q.length>2)k.poly(Q.map(([x,y])=>[x,y,z]),[0,0,-1])}
}
const strip=(k,A,B,za,zb)=>{for(let i=0,n=A.length;i<n;i++){const j=(i+1)%n;k.quad([A[i][0],A[i][1],za],[B[i][0],B[i][1],zb],[B[j][0],B[j][1],zb],[A[j][0],A[j][1],za]);}};
const isRound=d=>d.pane==='eloyan'||d.round;
// stands in the wall face's own frame (x along it, -z out of it, y 0 the sill). mat(q): the stone, q times as light. lod>0: the glass alone
export function stained(k,mat,d,{inside=false,lod=0,ao,fill=true}={}){
  const w=d.w,h=d.head-d.sill,round=isRound(d),deep=inside?0.28:0.16;
  if(lod){paneFace(k,d.pane,0,0,-0.03,w,h,{par:d.glow??1,ao,flip:!inside,shape:round?'round':'lancet'});return}
  const outer=round?circle(w/2,h/2):lancet(w,h),s=0.90,inner=outer.map(([x,y])=>[x*s,h*(1-s)/2+y*s]);
  if(fill){mat(1);archFill(k,w,h,outer);
    // a lap of stone behind the joint between this panel and the wall, so that no daylight shows through it
    const x=w/2,e=0.05,z=0.012;for(const [x0,y0,x1,y1] of [[-x-e,h-0.01,x+e,h+e],[-x-e,-e,x+e,0.01],[-x-e,0,-x+0.01,h],[x-0.01,0,x+e,h]])k.poly([[x0,y0,z],[x1,y0,z],[x1,y1,z],[x0,y1,z]],[0,0,-1])}
  mat(0.8);strip(k,outer,inner,0,deep);
  paneFace(k,d.pane,0,h*(1-s)/2,deep,w*s,h*s,{par:d.glow??1,ao,flip:!inside,shape:round?'round':'lancet'});
  // a roll of stone round it, and a sill
  mat(1.3);const ring=outer.map(([x,y])=>[x,y,-0.02]);ring.push(ring[0],ring[1]);k.tube(ring,inside?0.075:0.10,{seg:6,caps:false});
  if(!round){k.box(-w/2-0.16,-0.17,-0.16,w/2+0.16,0,0.02);if(!inside)k.tube(outer.slice(2).map(([x,y])=>[x*1.16,y*1.03+0.05,-0.05]),0.09,{seg:5})}
}

/* ---------- ceilings ---------- */
// a smooth skin over a grid: f(u,v) -> {p,n,uv}, seen from the side n points to
export function skin(k,nu,nv,f){
  const I=[];for(let j=0;j<=nv;j++)for(let i=0;i<=nu;i++){const q=f(i/nu,j/nv);I.push([k.vert(...q.p,...q.n,...q.uv),q])}
  const tri=(a,b,c)=>{const [p,q,r]=[a,b,c].map(i=>I[i][1].p),u=q.map((v,i)=>v-p[i]),w=r.map((v,i)=>v-p[i]),g=[u[1]*w[2]-u[2]*w[1],u[2]*w[0]-u[0]*w[2],u[0]*w[1]-u[1]*w[0]],n=I[a][1].n,m=I[c][1].n;if(Math.hypot(...g)<1e-9)return;
    g[0]*(n[0]+m[0])+g[1]*(n[1]+m[1])+g[2]*(n[2]+m[2])>0?k.face(I[a][0],I[b][0],I[c][0]):k.face(I[a][0],I[c][0],I[b][0])};
  for(let j=0;j<nv;j++)for(let i=0;i<nu;i++){const a=j*(nu+1)+i;tri(a,a+1,a+nu+2);tri(a,a+nu+2,a+nu+1)}
}
// a barrel along z that springs from the side walls at y
export function*vaultOver(k,B,r,y,def){
  const xc=(r.x0+r.x1)/2,hw=(r.x1-r.x0)/2,H=r.vault,at=(a,q=1)=>[xc+Math.cos(a)*hw*q,y+Math.sin(a)*H*q];
  // bare: no paint, the vault's own plaster, brick or stone
  const L=r.z1-r.z0,arc=hw*2.4;if(r.bare)B.m(r.bare.mat??0,r.bare.color||r.wall,0,0.6);else B.m(MURAL,r.tint||[1,1,1],0,0.8);
  skin(k,18,10,(u,v)=>{const a=PI*(1-u),[x,yy]=at(a),n=[-Math.cos(a)/hw,-Math.sin(a)/H],l=Math.hypot(...n);return {p:[x,yy,r.z0+(r.z1-r.z0)*v],n:[n[0]/l,n[1]/l,0],uv:r.bare?[v*L,u*arc]:muralUV('vault',v,u)}});yield;
  // the walls that close it, each with its round window if it has one
  for(const [z,dir] of [[r.z0,1],[r.z1,-1]]){
    const win=(def.windows||[]).find(d=>d.pane&&d.axis==='x'&&d.sill>=y-0.01&&Math.abs(d.z-z)<0.5),edge=[];for(let i=0;i<=20;i++){const a=PI*i/20;edge.push(at(a))}
    k.push({x:xc,y,z,yaw:dir>0?PI:0});B.m(r.wmat??1,r.wall,0,0.6);
    const loc=edge.map(([x,yy])=>[x-xc,yy-y]);
    if(!win)k.poly(loc.map(([a,b])=>[a,b,0]),[0,0,-1]);
    else{const R=win.w/2,cy=(win.sill+win.head)/2-y,C=circle(R,cy,28),ray=([x,yy])=>{const dx=x,dy=yy-cy;let t=1;for(let q=1;q<60;q+=0.02){const X=dx*q,Y=cy+dy*q;if(Y<0||(X/hw)**2+(Y/H)**2>1)break;t=q}return [dx*t,Math.max(0,cy+dy*t)]};
      for(let i=0;i<28;i++){const a=C[i],b=C[(i+1)%28],A=ray(a),E=ray(b),P=[a,A];if((A[1]<0.02)!==(E[1]<0.02))P.push([Math.sign(A[0]+E[0])*hw,0]);P.push(E,b);k.poly(P.map(([p,q])=>[p,q,0]),[0,0,-1])}
      k.push({x:win.x-xc,y:win.sill-y});stained(k,q=>B.m(r.wmat??1,r.wall.map(v=>v*q),0,0.62),win,{inside:true,ao:2*B.room+0.8,fill:false});k.pop()}
    k.pop();yield}
  // ribs, and the piers they spring from
  for(const z of r.ribs||[]){B.gold();const p=[];for(let i=0;i<=20;i++){const [x,yy]=at(PI*i/20,0.985);p.push([x,yy,z])}k.tube(p,0.075,{seg:6});
    B.m(2,r.pier||WHITE,0,0.62);for(const s of [-1,1]){const p2=[];for(let i=0;i<=10;i++){const [x,yy]=at(s>0?PI/2*i/10:PI-PI/2*i/10,0.965);p2.push([x,yy,z])}k.tube(p2,0.17,{seg:6});
      const x=xc+s*hw;k.box(x-(s>0?0.2:0),0,z-0.24,x+(s>0?0:0.2),y-0.5,z+0.24);k.box(x-(s>0?0.28:0),0,z-0.32,x+(s>0?0:0.28),0.5,z+0.32);B.m(2,WHITE,0,0.7);k.box(x-(s>0?0.34:0),y-0.5,z-0.36,x+(s>0?0:0.34),y-0.12,z+0.36);B.gold();k.box(x-(s>0?0.30:0),y-0.62,z-0.31,x+(s>0?0:0.30),y-0.55,z+0.31);B.m(2,r.pier||WHITE,0,0.62)}yield}
  // the cornice under the spring, with the hymn running along it
  if(r.verse!==false)for(const s of [-1,1]){const x=xc+s*hw;B.m(2,WHITE,0,0.62);k.box(x-(s>0?0.24:0),y-0.1,r.z0,x+(s>0?0:0.24),y+0.06,r.z1);k.box(x-(s>0?0.12:0),y-0.66,r.z0,x+(s>0?0:0.12),y-0.58,r.z1);
    const cuts=[r.z0,...(r.ribs||[]),r.z1].sort((a,b)=>a-b);k.push({x:x-s*0.05,yaw:s*PI/2});for(let i=0;i<cuts.length-1;i++){const a=cuts[i]+0.36,b=cuts[i+1]-0.36;if(b-a<1.5)continue;B.m(MURAL,[1,1,1],0,0.7);const mid=(a+b)/2;muralFace(k,(i+(s>0))%2?'hymn':'hymn2',-s*mid,y-0.56,0,Math.min(b-a,6.4),0.44,{ao:k.ao})}k.pop()}
}
// a dome over a square or a round room: corners flat, a drum, then the shell. r.dome its rise, r.paint 'dome' | 'tinted', r.eye {r,pane}
export function*domeOver(k,B,r,y){
  const cx=(r.x0+r.x1)/2,cz=(r.z0+r.z1)/2,rx=(r.x1-r.x0)/2,rz=(r.z1-r.z0)/2,D=r.drum??0.9,seg=48,Y=y+D,q0=r.eye?r.eye.r/rx:0,glass=r.paint==='tinted';
  const ring=(i,q=1)=>{const a=i/seg*TAU;return [cx+Math.cos(a)*rx*q,cz+Math.sin(a)*rz*q]};
  if(!r.round){B.m(r.wmat??1,r.wall.map(v=>v*0.8),0,0.55);const box=(x,z)=>{const dx=x-cx,dz=z-cz,t=Math.min(rx/Math.max(1e-6,Math.abs(dx)),rz/Math.max(1e-6,Math.abs(dz)));return [cx+dx*t,cz+dz*t]};
    for(let i=0;i<seg;i++){const a=ring(i),b=ring(i+1),A=box(...a),C=box(...b);k.poly([a,A,C,b].map(([x,z])=>[x,y,z]),[0,-1,0]);if(i%16===15)yield}}
  // the drum, with a line of the hymn four times round it
  const bare=r.bare;   // no painting: plain plaster, brick or stone
  if(bare)B.m(bare.mat??0,bare.color||r.wall,0,0.6);else B.m(MURAL,[1,1,1],0,0.75);for(let h=0;h<4;h++)skin(k,seg/4,1,(t,v)=>{const a=(h+t)/4*TAU,uv=muralUV(h%2?'hymn2':'hymn',t,v);return {p:[cx+Math.cos(a)*rx,y+D*v,cz+Math.sin(a)*rz],n:[-Math.cos(a),0,-Math.sin(a)],uv:bare?[a*rx,y+D*v]:uv}});
  B.gold();for(const v of [y+0.02,Y])k.tube(Array.from({length:seg+1},(_,i)=>{const [x,z]=ring(i,0.99);return [x,v,z]}),0.07,{seg:6,caps:false});yield;
  const R=paneRect(PANES.tinted);if(glass)B.m(STAINED,[1,1,1],r.glow??1,0.8);else if(bare)B.m(bare.mat??0,bare.color||r.wall,0,0.62);else B.m(MURAL,r.tint||[1,1,1],0,0.8);
  for(let h=0;h<4;h++){skin(k,seg/4,12,(t,v)=>{const a=(h+t)/4*TAU,q=q0+(1-q0)*v,e=Math.sqrt(Math.max(0,1-q*q)),n=[-Math.cos(a)*q/rx,-e/r.dome,-Math.sin(a)*q/rz],l=Math.hypot(...n);
    const s=0.5+Math.cos(a)*q*0.498,w=0.5+Math.sin(a)*q*0.498;return {p:[cx+Math.cos(a)*rx*q,Y+e*r.dome,cz+Math.sin(a)*rz*q],n:n.map(v=>v/l),uv:bare?[a*rx*0.6,q*rx]:glass?[R[0]+(R[2]-R[0])*s,R[1]+(R[3]-R[1])*w]:muralUV('dome',s,w)}});yield}
  const top=q=>Y+Math.sqrt(Math.max(0,1-q*q))*r.dome;
  if(r.eye){const h=top(q0),n=28;B.gold();k.tube(Array.from({length:n+1},(_,i)=>[cx+Math.cos(i/n*TAU)*r.eye.r,h-0.02,cz+Math.sin(i/n*TAU)*r.eye.r]),0.09,{seg:6,caps:false});
    const e=paneRect(PANES[r.eye.pane]);B.m(STAINED,[1,1,1],1.25,0.8);k.poly(Array.from({length:n},(_,i)=>[cx+Math.cos(i/n*TAU)*r.eye.r,h+0.06,cz+Math.sin(i/n*TAU)*r.eye.r]),[0,-1,0],{uv:Array.from({length:n},(_,i)=>[(e[0]+e[2])/2+(e[2]-e[0])/2*Math.cos(i/n*TAU),(e[1]+e[3])/2+(e[3]-e[1])/2*Math.sin(i/n*TAU)])})}
  if(r.domeRibs){B.gold();for(let i=0;i<r.domeRibs;i++){const a=i/r.domeRibs*TAU,p=[];for(let j=0;j<=14;j++){const q=Math.max(q0,0.13)+(0.985-Math.max(q0,0.13))*j/14;p.push([cx+Math.cos(a)*rx*q,top(q)-0.03,cz+Math.sin(a)*rz*q])}k.tube(p,0.07,{seg:5})}
    for(const q of [0.13,0.5]){const p=[];for(let i=0;i<=40;i++){const a=i/40*TAU;p.push([cx+Math.cos(a)*rx*q,top(q)-0.03,cz+Math.sin(a)*rz*q])}k.tube(p,0.06,{seg:5,caps:false})}yield}
}
// a circular room's wall: smooth marble between engaged columns, open where its doors are
export function*roundWall(k,B,r,y0,y1,doors){
  const cx=(r.x0+r.x1)/2,cz=(r.z0+r.z1)/2,R=(r.x1-r.x0)/2,seg=72;
  const gap=(a,b)=>doors.find(d=>{const x=cx+Math.cos((a+b)/2)*R,z=cz+Math.sin((a+b)/2)*R;return Math.abs((d.axis==='x'?x:z)-(d.axis==='x'?d.x:d.z))<d.w/2+0.05&&Math.hypot(x-d.x,z-d.z)<d.w});
  for(const [lo,hi,id,c,par] of [[y0,y0+0.5,2,[0.13,0.10,0.09],0],[y0+0.5,y1-1.3,2,r.wall,0],[y1-1.3,y1-0.6,2,WHITE,2],[y1-0.6,y1,2,r.wall,0]]){
    for(let i=0;i<seg;i++){const a=i/seg*TAU,b=(i+1)/seg*TAU,d=gap(a,b),lo2=d?Math.max(lo,y0+d.h):lo;if(lo2>=hi)continue;B.m(id,c,par,0.62);
      const n=[a,b].map(q=>[-Math.cos(q),0,-Math.sin(q)]),P=[a,b].map(q=>[cx+Math.cos(q)*R,cz+Math.sin(q)*R]);
      const v=[k.vert(P[0][0],lo2,P[0][1],...n[0],a*R,lo2,[0,0,hi-lo,0]),k.vert(P[1][0],lo2,P[1][1],...n[1],b*R,lo2,[0,0,hi-lo,0]),k.vert(P[1][0],hi,P[1][1],...n[1],b*R,hi,[0,0,hi-lo,0]),k.vert(P[0][0],hi,P[0][1],...n[0],a*R,hi,[0,0,hi-lo,0])];k.face(v[0],v[1],v[2]);k.face(v[0],v[2],v[3])}yield}
  B.gold();for(const y of [y1-1.3,y1-0.58])k.tube(Array.from({length:73},(_,i)=>[cx+Math.cos(i/72*TAU)*(R-0.03),y,cz+Math.sin(i/72*TAU)*(R-0.03)]),0.06,{seg:5,caps:false});yield;
  const n=r.columns||0;for(let i=0;i<n;i++){const a=(i+0.5)/n*TAU,x=cx+Math.cos(a)*(R-0.32),z=cz+Math.sin(a)*(R-0.32);if(gap(a-0.02,a+0.02)||doors.some(d=>Math.hypot(x-d.x,z-d.z)<d.w/2+0.6))continue;B.m(2,WHITE,0,0.7);k.column({x,y:y0,z,h:y1-1.32-y0,r:0.3,order:'corinthian',seg:12,flutes:12});yield}
}

/* ---------- furniture ---------- */
const P=(w,d,h,draw,seats)=>({size:[w,d,h],draw,seats});
const wood2=(B,c=OAK)=>B.wood(c);
const candle=(B,x,y,z,h=0.16,r=0.02)=>{B.paint(WAX).cyl(x,y,z,r,r*0.95,h,6);B.glow([1,0.55,0.12]).ball(x,y+h+0.035,z,0.014,0.035,0.014,5,4)};
// a lamp of another color than faddras: cold, or violet
const cold=(B,c)=>B.m(8,c,-1,0.9);
const COLD=[0.42,0.72,1],VIOLET=[0.42,0.20,0.85];
const stick=(B,x,y,z,h=0.55)=>{B.gold().turned(x,y,z,[[0.10,0],[0.09,0.03],[0.025,0.08],[0.04,h*0.45],[0.02,h*0.55],[0.022,h*0.9],[0.06,h]],10);candle(B,x,y+h,z,0.22,0.022)};
const sun=(B,x,y,z,r,rays=16)=>{B.gold().ball(x,y,z,r*0.52,r*0.52,r*0.10,18,8);B.ring(x,y,z,r*0.62,r*0.035,28);for(let i=0;i<rays;i++){const a=i/rays*TAU,q=i&1?0.86:1;B.k.tube([[x+Math.cos(a)*r*0.62,y+Math.sin(a)*r*0.62,z],[x+Math.cos(a)*r*q,y+Math.sin(a)*r*q,z]],t=>r*0.045*(1-t*0.75),{seg:4})}};
const flowers=(B,x,y,z,c=[0.7,0.45,0.05],s=1)=>{B.m(15,[0.30,0.10,0.05]).turned(x,y,z,[[0.06*s,0],[0.11*s,0.12*s],[0.07*s,0.24*s],[0.085*s,0.27*s]],10);for(let i=0;i<13;i++){const a=i*2.4,r=0.035*Math.sqrt(i)*s,h=y+(0.42-0.02*i+0.05*Math.sin(i*3))*s;B.m(10,[0.04,0.10,0.025]).rod([[x,y+0.24*s,z],[x+Math.cos(a)*r*1.2,h,z+Math.sin(a)*r*1.2]],0.006*s,3);B.paint(i%3?c:[0.75,0.7,0.62]).ball(x+Math.cos(a)*r*1.3,h,z+Math.sin(a)*r*1.3,0.042*s,0.034*s,0.042*s,6,4)}};
// a carved wall or altar panel: three gods' suns in low arches
export const TEMPLE={
  pew:P(3,0.6,1,(B,it)=>{const L=it.L,c=it.c||OAK;wood2(B,c);B.at(0,0.40,0.02,L-0.1,0.055,0.42);B.k.push({z:0.24});B.k.quad([L/2-0.06,0.46,0],[-L/2+0.06,0.46,0],[-L/2+0.06,0.98,0.09],[L/2-0.06,0.98,0.09]);B.k.quad([-L/2+0.06,0.46,0.035],[L/2-0.06,0.46,0.035],[L/2-0.06,0.98,0.125],[-L/2+0.06,0.98,0.125]);B.k.pop();B.wood(DARK).box(-L/2+0.02,0.96,0.30,L/2-0.02,1.02,0.39);
    for(const s of [-1,1]){B.wood(DARK).box(s*L/2-0.04,0,-0.24,s*L/2+0.04,0.62,0.36).box(s*L/2-0.045,0.62,0.12,s*L/2+0.045,1.08,0.38);if(it.rich)B.gold().ball(s*(L/2+0.045),0.84,0.25,0.012,0.08,0.08,10,6)}B.at(0,0.14,0.18,L-0.1,0.05,0.05)},[-0.72,0,0.72]),
  highaltar:P(3.4,1.3,1.1,(B,it)=>{const L=it.L,D=it.D,m=it.m||WHITE;B.m(2,m.map(v=>v*0.8)).at(0,0,0,L,0.16,D);B.m(2,m).at(0,0.16,0,L-0.5,0.74,D-0.45).at(0,0.90,0,L-0.24,0.12,D-0.22);
    const n=3,w=(L-0.8)/n;for(let i=0;i<n;i++){const x=(i-1)*w;B.gold();B.k.tube(lancet(w*0.72,0.62).map(([a,b])=>[x+a,0.22+b,-(D-0.45)/2-0.01]).concat([[x-w*0.36,0.22,-(D-0.45)/2-0.01]]),0.018,{seg:5});sun(B,x,0.52,-(D-0.45)/2-0.02,0.15,12)}
    B.cloth(LINEN,0.8).at(0,1.02,0,L*0.6,0.012,D-0.18).at(0,0.72,-(D-0.2)/2-0.005,L*0.6,0.31,0.012);B.cloth(YELLOW,0.8).at(0,0.80,-(D-0.2)/2-0.014,L*0.6,0.05,0.012);B.cloth(BLACK,0.8).at(0,0.75,-(D-0.2)/2-0.016,L*0.6,0.025,0.012);
    for(const x of [-L*0.4,-L*0.29,L*0.29,L*0.4])stick(B,x,1.02,0.12,0.62-Math.abs(x)*0.12);flowers(B,-L*0.18,1.03,0.2);flowers(B,L*0.18,1.03,0.2,[0.62,0.12,0.05]);
    B.gold().turned(0,1.02,0.15,[[0.20,0],[0.18,0.05],[0.05,0.12],[0.04,0.5],[0.08,0.56]],14);sun(B,0,1.02+0.56+(it.sun??0.5),0.15,it.sun??0.5,20);
    B.gold().turned(-0.42,1.03,-0.1,[[0.05,0],[0.02,0.05],[0.12,0.13],[0.13,0.17],[0.10,0.16]],12)}),
  // tiers of votive lights
  votives:P(1.2,0.6,1.1,(B,it)=>{const L=it.L;B.iron();for(const s of [-1,1])B.k.tube([[s*(L/2-0.08),0,-0.2],[s*(L/2-0.08),0.95,0.18]],0.02,{seg:5});for(const s of [-1,1])B.rod([[s*(L/2-0.08),0,0.24],[s*(L/2-0.08),0.9,0.17]],0.02,5);
    for(let j=0;j<4;j++){const y=0.45+j*0.17,z=-0.18+j*0.12;B.iron().at(0,y,z,L,0.02,0.11);for(let x=-L/2+0.08;x<L/2-0.04;x+=0.105){if(B.R()<0.16)continue;const h=0.03+B.R()*0.09;candle(B,x,y+0.02,z,h,0.018)}}B.iron().at(0,0.38,-0.05,L,0.03,0.5)}),
  // a lamp of faddras in a gilt cage on its chain; y where it hangs, drop the chain
  lamp:P(0.7,0.7,0,(B,it)=>{const s=it.s??1,d=it.drop??2;B.iron().rod([[0,0.62*s,0],[0,d,0]],0.013,4);for(let i=0;i<3;i++){const a=i/3*TAU;B.rod([[Math.cos(a)*0.3*s,0.06*s,Math.sin(a)*0.3*s],[0,0.62*s,0]],0.009,3)}
    B.gold().turned(0,-0.22*s,0,[[0.001,0],[0.05*s,0.02*s],[0.16*s,0.09*s],[0.30*s,0.24*s],[0.33*s,0.27*s],[0.28*s,0.27*s],[0.12*s,0.16*s]],16);for(let i=0;i<8;i++){const a=i/8*TAU;B.ball(Math.cos(a)*0.32*s,0.06*s,Math.sin(a)*0.32*s,0.03*s,0.05*s,0.03*s,6,4)}
    (it.c?cold(B,it.c):B.glow([1,0.30,0.09])).at(0,0.02*s,0,0.2*s,0.24*s,0.2*s);B.gold().ball(0,-0.26*s,0,0.03*s,0.05*s,0.03*s,6,4)}),
  // a carved god on a plinth (aritor-monuments.js), candles at the feet
  god:P(1.3,1.3,3,function*(B,it,H){const s=it.s??0.5,ph=it.ph??0.7;B.m(2,it.m||WHITE).at(0,0,0,1.25,0.14,1.25).at(0,0.14,0,1.0,ph-0.24,1.0).at(0,ph-0.1,0,1.16,0.1,1.16);B.gold();B.ring(0,ph/2+0.02,-0.51,0.13,0.018,18);yield*H.statue(B,it.g,0,ph,0,s,it.m||WHITE,it.sink);for(const x of [-0.42,-0.24,0.26,0.44])candle(B,x,ph,-0.46,0.08+0.05*Math.abs(Math.sin(x*9)),0.024)}),
  // the other gods, small, side by side in their niches on the wall with a light before each: every house keeps all seven (it.own: whose it is;
  // it.from: only those from that one on)
  kindred:P(2.6,0.1,0,function*(B,it,H){const m=it.m||WHITE,all=GODS7.filter(g=>g!==it.own),L=it.L,half=L<1.8,who=half?all.slice(it.from||0,(it.from||0)+3):all,n=who.length,w=L/n,h=0.86,s=Math.min(0.135,w*0.35);
    B.m(2,m,0,0.72).box(-L/2-0.10,-0.09,-0.34,L/2+0.10,0,0).box(-L/2-0.05,-0.17,-0.24,L/2+0.05,-0.09,0).box(-L/2-0.10,h+0.02,-0.30,L/2+0.10,h+0.12,0);B.paint(it.back||BLUE).box(-L/2,0,-0.05,L/2,h+0.02,0);
    for(let i=0;i<=n;i++){B.m(2,m,0,0.72).at(-L/2+i*w,0,-0.15,0.055,h+0.02,0.26)}B.gold().box(-L/2-0.11,h+0.12,-0.31,L/2+0.11,h+0.145,0).box(-L/2-0.11,-0.012,-0.352,L/2+0.11,0.004,-0.338);
    for(const [i,g] of who.entries()){const x=-L/2+(i+0.5)*w;B.gold();B.k.tube(Array.from({length:9},(_,j)=>{const a=j/8*PI;return [x+Math.cos(a)*(w/2-0.05),h-w/2+0.03+Math.sin(a)*(w/2-0.05),-0.285]}),0.012,{seg:4});B.m(2,m,0,0.72).at(x,0,-0.17,0.19,0.05,0.19);yield*H.statue(B,g,x,0.05,-0.16,s,m,1.5);candle(B,x+0.085,0,-0.29,0.05+0.03*(i%3),0.013)}}),
  pillar:P(0.95,0.95,6,(B,it)=>{B.m(2,it.m||WHITE);B.k.column({h:it.hh??6,r:it.r??0.34,order:it.order||'corinthian',seg:14,flutes:it.flutes??14})}),
  font:P(1,1,1,(B)=>{B.m(2,WHITE).turned(0,0,0,[[0.42,0],[0.4,0.1],[0.16,0.2],[0.14,0.6],[0.42,0.82],[0.48,0.98],[0.40,0.98],[0.32,0.88]],24);B.gold().ring(0,0.97,0,0.455,0.022,28,true);B.m(9,[0.03,0.12,0.14]);B.k.disc(0,0.93,0,0.39,20)}),
  posy:P(0.4,0.4,0.6,(B,it)=>{flowers(B,0,0,0,it.c||[[0.72,0.42,0.05],[0.62,0.10,0.12],[0.40,0.16,0.55]][B.R()*3|0],it.s??1.4)}),
  // robes on pegs, yellow striped with black
  vestments:P(2.2,0.4,1.9,(B,it)=>{const L=it.L;B.wood(DARK).at(0,0,0.12,L,0.1,0.35);for(const s of [-1,1])B.at(s*(L/2-0.04),0,0.12,0.08,1.9,0.12);B.at(0,1.8,0.12,L,0.07,0.07);for(let i=0,n=Math.round(L/0.42);i<n;i++){const x=-L/2+0.3+i*(L-0.6)/(n-1);B.cloth(YELLOW,0.7).turned(x,0.42,0.1,[[0.17,0],[0.15,0.5],[0.13,1.0],[0.15,1.2],[0.04,1.34]],10);B.cloth(BLACK,0.7);for(let a=0;a<6;a++){const c=a/6*TAU;B.rod([[x+Math.cos(c)*0.172,0.42,0.1+Math.sin(c)*0.172],[x+Math.cos(c)*0.152,0.92,0.1+Math.sin(c)*0.152],[x+Math.cos(c)*0.133,1.42,0.1+Math.sin(c)*0.133]],0.016,4)}}}),
  hanging:P(1.2,0.1,0,(B,it)=>{const w=it.L,h=it.hh??3.2,c=it.c||YELLOW,c2=it.c2||BLACK;B.gold().rod([[-w/2-0.1,h,-0.06],[w/2+0.1,h,-0.06]],0.025,6).ball(-w/2-0.12,h,-0.06,0.045).ball(w/2+0.12,h,-0.06,0.045);B.cloth(c,0.7).box(-w/2,0.35,-0.05,w/2,h,-0.03);B.cloth(c2,0.7);for(const x of [-w*0.36,-w*0.2,w*0.2,w*0.36])B.box(x-w*0.035,0.35,-0.056,x+w*0.035,h,-0.05);B.cloth(c,0.7);B.k.tri([w/2,0.35,-0.04],[-w/2,0.35,-0.04],[0,0,-0.04]);sun(B,0,h*0.62,-0.075,w*0.2,12)}),
  // small thanks: tin hearts and hands, ribbons, candles stuck on the wall
  thanks:P(1.8,0.1,0,(B,it)=>{for(let i=0;i<22;i++){const x=(B.R()-0.5)*it.L,y=1.0+B.R()*1.3,q=B.R();if(q<0.4)B.m(13,[0.45,0.42,0.38]).ball(x,y,-0.03,0.055,0.065,0.012,8,5);else if(q<0.6)B.gold().ball(x,y,-0.03,0.04,0.05,0.012,8,5);else{B.cloth([[0.5,0.05,0.05],[0.6,0.4,0.05],[0.05,0.12,0.4],[0.1,0.3,0.1]][B.R()*4|0],0.7).box(x-0.018,y-0.22,-0.025,x+0.018,y,-0.015);B.ball(x,y,-0.03,0.03,0.022,0.015,6,4)}}}),
  verse:P(4,0.1,0,(B,it)=>{muralFace(B.k,it.t||'glory',0,0,-0.03,it.L,it.L*(it.t==='glory'||!it.t?70/640:72/1024),{ao:2*B.room+0.75});B.gold();const h=it.L*(it.t==='glory'||!it.t?70/640:72/1024);for(const y of [0,h])B.box(-it.L/2,y-0.03,-0.05,it.L/2,y+0.03,0)}),
  // the marble wall cut with the Origin Point: a lone mountain over three lakes
  relief:P(6,0.1,0,(B,it)=>{const h=it.L*400/1024;muralFace(B.k,'origin',0,0,-0.04,it.L,h,{par:1,color:it.c||[0.60,0.55,0.47],ao:2*B.room+0.75});B.m(2,WHITE,0,0.7);B.box(-it.L/2-0.18,-0.18,-0.14,it.L/2+0.18,0,0).box(-it.L/2-0.18,h,-0.14,it.L/2+0.18,h+0.18,0);for(const s of [-1,1])B.box(s*(it.L/2+0.09)-0.09,0,-0.12,s*(it.L/2+0.09)+0.09,h,0)}),
  rail:P(3,0.25,0.9,(B,it)=>{B.m(2,WHITE,0,0.7);B.k.rail([[-it.L/2,0,0],[it.L/2,0,0]],{h:0.9,spacing:0.3})}),
  // a lighter table of the poor: soup and bread
  soup:P(2.2,0.8,0.9,(B,it,H)=>{H.draw.table(B,{L:it.L,D:it.D});B.iron().turned(-0.6,0.83,0,[[0.14,0],[0.24,0.1],[0.22,0.3],[0.25,0.32]],14);B.paint([0.32,0.17,0.05]);B.k.disc(-0.6,1.1,0,0.215,14);for(let i=0;i<6;i++)H.thing(B,i&1?'bowl':'loaf',B.R,0+i*0.17,0.83,(i%3-1)*0.2)}),
  throne:P(1.0,0.95,1.2,(B,it)=>{const c=it.c||BLUE,m=it.m||WHITE;B.m(2,m,0,0.75).at(0,0,0.02,0.98,0.12,0.92).at(0,0.12,0.06,0.86,0.28,0.72);for(const s of [-1,1]){B.m(2,m,0,0.75).at(s*0.42,0.40,0.04,0.13,0.27,0.70);B.gold().ball(s*0.42,0.70,-0.30,0.075,0.075,0.075,10,6);B.m(2,m,0,0.75).at(s*0.42,0.12,0.40,0.14,1.75,0.14);B.gold().ball(s*0.42,1.94,0.40,0.075,0.10,0.075,10,6)}
    B.m(2,m,0,0.75).at(0,0.40,0.41,0.74,1.30,0.10);B.k.poly(lancet(0.84,0.62).map(([x,y])=>[x,1.62+y*0.75,0.35]),[0,0,-1]);B.k.poly(lancet(0.84,0.62).map(([x,y])=>[x,1.62+y*0.75,0.47]),[0,0,1]);sun(B,0,1.80,0.33,0.17,12);
    B.cloth(c,0.8).at(0,0.40,0.0,0.66,0.085,0.60).box(-0.31,0.55,0.30,0.31,1.48,0.36);B.cloth(it.c2||GOLDC,0.8);for(const x of [-0.18,0.18])B.box(x-0.025,0.55,0.292,x+0.025,1.48,0.30)},[0]),
  // the mirror projector: papers go on its table of gadinium-washed mirror, a string of mirrors carries them up, a lens throws them
  gadosplay:P(1.3,1.1,1.3,(B,it)=>{B.wood(DARK);for(const s of [-1,1])for(const z of [-1,1])B.k.tube([[s*0.55,0,z*0.42],[s*0.45,0.86,z*0.34]],0.035,{seg:6});B.wood(OAK).at(0,0.84,0,1.15,0.06,0.9);B.gold();for(const [a,b,c,d] of [[-0.5,-0.38,0.5,-0.34],[-0.5,0.34,0.5,0.38],[-0.5,-0.38,-0.46,0.38],[0.46,-0.38,0.5,0.38]])B.box(a,0.90,b,c,0.95,d);
    const [u0,v0]=muralUV('notes',0,0),[u1,v1]=muralUV('notes',1,1);B.m(MURAL,[0.9,0.8,0.6],2,0.8);B.k.quad([-0.44,0.925,0.32],[0.44,0.925,0.32],[0.44,0.925,-0.32],[-0.44,0.925,-0.32],{uv:[[u1,v0],[u0,v0],[u0,v1],[u1,v1]]});
    const mir=(x,y,z,tilt,r)=>{B.k.push({x,y,z});const c=Math.cos(tilt),q=Math.sin(tilt),pt=(a,b,e)=>[a,b*c-e*q,b*q+e*c];B.gold();B.k.tube(Array.from({length:21},(_,i)=>pt(Math.cos(i/20*TAU)*r,Math.sin(i/20*TAU)*r,0)),0.022,{seg:5,caps:false});B.m(5,[0.92,0.88,0.74],0,0.85);for(const e of [1,-1])B.k.poly(Array.from({length:20},(_,i)=>pt(Math.cos(i/20*TAU)*r,Math.sin(i/20*TAU)*r,0.004*e)),[0,-q*e,c*e]);B.k.pop()};
    B.gold();for(const s of [-1,1])B.k.tube([[s*0.52,0.9,0.36],[s*0.52,1.85,0.40],[s*0.30,2.25,0.10]],0.022,{seg:6});mir(0,1.62,0.28,-0.7,0.34);mir(0,2.18,-0.02,0.5,0.26);B.gold();B.k.tube([[0,2.02,0.30],[0,2.10,0.62]],t=>0.13+0.05*t,{seg:14});B.glow([1,0.72,0.35]).ball(0,2.105,0.64,0.13,0.13,0.03,12,6);B.glow([1,0.35,0.1]).at(0.42,0.97,-0.18,0.12,0.14,0.12)}),
  // the great last mirror on the wall behind the council, and what it shows
  greatmirror:P(4.6,0.2,0,(B,it)=>{const w=it.L,h=w*400/512;muralFace(B.k,'notes',0,0,-0.10,w,h,{par:2,color:[1.05,0.86,0.58],ao:2*B.room+0.8});B.gold();for(const y of [0,h])B.box(-w/2-0.16,y-0.09,-0.17,w/2+0.16,y+0.09,0);for(const s of [-1,1])B.box(s*w/2-0.09,-0.09,-0.17,s*w/2+0.09,h+0.09,0);for(const s of [-1,1])for(const y of [0,h])B.ball(s*w/2,y,-0.15,0.17,0.17,0.08,10,6);sun(B,0,h+0.42,-0.14,0.42,20)}),
  rostrum:P(1.6,1.6,0,(B)=>{B.m(2,[0.13,0.10,0.09],0,0.7);B.k.cyl(0,0.0,0,1.55,1.5,0.05,40);B.gold().ring(0,0.05,0,1.42,0.02,48,true)}),
};
export const sacredKit=(...n)=>Object.fromEntries(n.map(q=>[q,TEMPLE[q]]));

/* ---------- the outside ---------- */
// a gilt sun on its stem, the sign of the temples
export const sunSign=(X,x,y,z,r=0.7)=>{const {k,B}=X;k.mat(5);k.cyl(x,y,z,0.06,0.05,r*1.3,6);if(X.lod>1){k.sphere(x,y+r*1.9,z,r*0.7,r*0.7,r*0.12,{seg:8,rings:4});return}sun(B,x,y+r*2.1,z,r,X.lod?8:16)};
// a pointed or round-headed doorway of several orders, leaves of studded oak swung back into the dark; x,z the middle of the wall face
export const portal=(X,x,z,w,h,c=[0.55,0.5,0.42],id=2)=>{const {k}=X;if(X.lod>1)return;for(let i=0;i<(X.lod?1:3);i++){const q=0.22+i*0.24,p=roundArch(w+q*2,h+q);k.mat(id,{color:c.map(v=>v*(1.15-i*0.12)),seed:0.2+i*0.2});k.tube(p.slice(1).concat([p[0]]).map(([a,b])=>[x+a,b+0.12,z-0.02-i*0.10]).slice(0,-1).concat([[x-(w/2+q),0.12,z-0.02-i*0.10]]),0.13,{seg:X.lod?4:7,caps:false})}};
Object.assign(TEMPLE,{
  marblebench:P(2,0.5,0.5,(B,it)=>{B.m(2,WHITE).at(0,0.38,0,it.L,0.09,0.5);for(const s of [-1,1])B.at(s*(it.L/2-0.28),0,0,0.22,0.38,0.42)},[-0.5,0.5]),
  councilchair:P(0.62,0.62,0.6,(B)=>{B.wood(DARK);for(const a of [-1,1])for(const b of [-1,1])B.at(a*0.25,0,b*0.23,0.06,b>0?1.15:0.66,0.06);B.wood(OAK).at(0,0.38,0,0.54,0.05,0.52);for(const a of [-1,1])B.at(a*0.25,0.66,0,0.07,0.04,0.54);B.cloth([0.20,0.03,0.035],0.8).at(0,0.43,-0.01,0.46,0.05,0.44).at(0,0.62,0.23,0.44,0.42,0.045);B.gold();for(const a of [-1,1])B.ball(a*0.25,1.18,0.23,0.035,0.04,0.035,6,4)},[0]),
});

/* ---------- what belongs to one god's house (civic/temple-*.js) ---------- */
// a leafy ball or two, and fruit or flowers in it
const leaf=(B,x,y,z,r,c=[0.05,0.10,0.025])=>B.m(10,c).ball(x,y,z,r,r*0.86,r,9,6);
const dove=(B,x,y,z,a=0,s=1)=>{B.k.push({x,y,z,yaw:a,scale:s});B.paint([0.78,0.76,0.72]).ball(0,0.10,0.01,0.055,0.055,0.10,8,5).ball(0,0.175,-0.075,0.034,0.036,0.036,7,5).box(-0.03,0.09,0.09,0.03,0.105,0.21);B.paint([0.62,0.30,0.05]).ball(0,0.17,-0.115,0.008,0.008,0.018,5,3);B.k.pop()};
const boulder=(B,x,y,z,rx,ry,rz,c=[0.27,0.28,0.29],n=14)=>{B.m(12,c);const q=B.R()*9;B.k.sphere(x,y,z,rx,ry,rz,{seg:n,rings:Math.round(n*0.6),noise:(a,b,d)=>1+0.10*Math.sin(a*5+q)*Math.sin(d*4-q)+0.07*Math.sin(b*7+a*3+q)})};
Object.assign(TEMPLE,{
  // Tega: a boulder no one man could lift, borne on two blocks
  stonealtar:P(3,1.5,1.4,(B,it)=>{const L=it.L;B.m(1,[0.33,0.33,0.33]);for(const s of [-1,1])B.at(s*L*0.30,0,0,L*0.24,0.62,it.D*0.72);boulder(B,0,0.94,0,L*0.5,0.40,it.D*0.5,[0.25,0.27,0.30],20);
    B.gold();B.k.tube(Array.from({length:25},(_,i)=>[Math.cos(i/24*TAU)*L*0.508,0.96+0.05*Math.sin(i),Math.sin(i/24*TAU)*it.D*0.515]),0.026,{seg:6,caps:false});for(const x of [-0.32,0.32])candle(B,x*L,1.24,-0.1,0.18,0.03)}),
  // stones brought by hand and piled, the small on the great
  cairn:P(0.9,0.9,1,(B,it)=>{let y=0;const s=it.s??1;for(let i=0;i<6;i++){const r=(0.40-i*0.058)*s,h=r*0.42;boulder(B,(B.R()-0.5)*0.05,y+h,(B.R()-0.5)*0.05,r,h,r*0.86,[0.24+B.R()*0.12,0.25+B.R()*0.10,0.26+B.R()*0.10],9);y+=h*1.82}for(let i=0;i<5;i++){const a=i*1.3+0.4;boulder(B,Math.cos(a)*0.44*s,0.06,Math.sin(a)*0.44*s,0.10,0.07,0.09,[0.30,0.29,0.27],7)}}),
  // Vando: black still water in a white bowl, to look into
  starbasin:P(2.6,2.6,0.95,(B,it)=>{const r=it.L/2;B.m(2,WHITE).turned(0,0,0,[[r*0.86,0],[r*0.86,0.14],[r*0.52,0.20],[r*0.46,0.52],[r*0.94,0.76],[r,0.94],[r*0.92,0.94],[r*0.80,0.80]],36);B.m(9,[0.006,0.018,0.05]);B.k.disc(0,0.885,0,r*0.90,32);
    B.m(5,[0.80,0.88,0.98]);B.ring(0,0.95,0,r*0.965,0.024,40,true);if(!it.bare)for(let i=0;i<8;i++){const a=(i+0.5)/8*TAU,x=Math.cos(a)*r*0.965,z=Math.sin(a)*r*0.965;B.m(5,[0.80,0.88,0.98]).cyl(x,0.95,z,0.045,0.03,0.07,8);cold(B,COLD).ball(x,1.06,z,0.030,0.045,0.030,6,5)}}),
  // a flock of small cold lamps on threads of unlike length: y where they hang, drop the longest thread
  stars:P(4,4,0,(B,it)=>{const n=it.n??15,w=it.L,d=it.D,top=it.drop??3;for(let i=0;i<n;i++){const x=(((i*0.618)%1)-0.5)*w,z=((i+0.5)/n-0.5)*d,y=(0.5+0.5*Math.sin(i*2.7))*(it.fall??1.3);B.iron().rod([[x,y+0.10,z],[x,top,z]],0.005,3);B.m(5,[0.80,0.88,0.98]);for(let q=0;q<4;q++){const a=q/4*Math.PI;B.rod([[x-Math.cos(a)*0.13,y-Math.sin(a)*0.13,z],[x+Math.cos(a)*0.13,y+Math.sin(a)*0.13,z]],0.007,3)}cold(B,COLD).ball(x,y,z,0.05,0.05,0.05,7,5)}}),
  // Ari: a table of living green round a bowl of water, bread and fruit on it
  greenaltar:P(2.4,1.1,1,(B,it)=>{const L=it.L,D=it.D,m=it.m||WHITE;B.m(2,m).at(0,0,0,L-0.3,0.80,D-0.3).at(0,0.80,0,L,0.12,D);for(let i=0;i<11;i++){const x=-L/2+0.1+i*(L-0.2)/10;leaf(B,x,0.80-0.12*(i%3),-D/2-0.02,0.10+0.03*(i%2));if(i%2)B.paint([[0.62,0.10,0.18],[0.72,0.55,0.60],[0.66,0.42,0.04]][i%3]).ball(x,0.80-0.10*(i%3),-D/2-0.12,0.042,0.042,0.035,6,4)}
    B.gold().turned(0,0.92,0,[[0.13,0],[0.05,0.07],[0.05,0.13],[0.30,0.27],[0.33,0.33],[0.29,0.33]],20);B.m(9,[0.03,0.16,0.18]);B.k.disc(0,1.225,0,0.29,20);for(const s of [-1,1]){leaf(B,s*L*0.38,1.10,0.05,0.17);leaf(B,s*L*0.44,1.02,-0.12,0.12,[0.07,0.13,0.03]);for(let i=0;i<4;i++)B.paint(i&1?[0.62,0.20,0.03]:[0.50,0.05,0.04]).ball(s*(L*0.20+i*0.075),0.965,-0.12+0.1*(i&1),0.045,0.045,0.045,7,5);candle(B,s*L*0.30,0.92,0.22,0.2,0.026)}}),
  // a tub with a small tree in it
  tub:P(0.8,0.8,1.2,(B,it)=>{const s=it.s??1,c=it.c||[0.62,0.28,0.03];B.m(15,[0.32,0.12,0.06]).turned(0,0,0,[[0.24,0],[0.36,0.46],[0.38,0.52],[0.32,0.52]],14);B.paint([0.06,0.04,0.025]);B.k.disc(0,0.47,0,0.33,14);B.wood([0.16,0.10,0.05]).rod([[0,0.4,0],[0.03,0.95*s,0.02],[0,1.35*s,0]],0.038,6);
    for(let i=0;i<9;i++){const a=i*2.4,r=0.24*Math.sqrt(i/8);leaf(B,Math.cos(a)*r*s,(1.55+0.24*Math.sin(i*1.9))*s,Math.sin(a)*r*s,0.25*s,[0.04+B.R()*0.03,0.09+B.R()*0.03,0.022])}for(let i=0;i<9;i++){const a=i*2.1;B.paint(c).ball(Math.cos(a)*0.38*s,(1.36+0.05*i)*s,Math.sin(a)*0.38*s,0.045,0.045,0.045,6,4)}}),
  // Kalon: a bowl of fire on black stone, the stone riven down one side
  firealtar:P(2.8,2.8,1.25,(B,it)=>{const r=it.L/2,K=[0.055,0.05,0.05];B.m(12,K);B.k.cyl(0,0,0,r,r*0.96,0.20,12);B.k.cyl(0,0.20,0,r*0.74,r*0.62,0.62,10);
    B.glow([1,0.24,0.03]);for(let i=0;i<5;i++){const y=0.20+i*0.125,a=-PI/2+0.16*Math.sin(i*2.3),q=r*(0.745-0.03*i);B.ball(Math.cos(a)*q,y+0.06,Math.sin(a)*q,0.030,0.075,0.03,5,4)}
    B.m(13,[0.34,0.16,0.07]).turned(0,0.80,0,[[0.24*r,0],[0.30*r,0.03],[0.62*r,0.24],[0.68*r,0.36],[0.60*r,0.36],[0.50*r,0.25],[0.001,0.18]],28);
    B.m(12,[0.05,0.035,0.03]);for(let i=0;i<14;i++){const a=i*2.4,q=r*0.13*Math.sqrt(i);boulder(B,Math.cos(a)*q,1.10,Math.sin(a)*q,0.11,0.08,0.10,[0.05,0.03,0.025],6)}
    for(let i=0;i<16;i++){const a=i*2.4,q=r*0.12*Math.sqrt(i),h=0.62-q*0.55+0.12*Math.sin(i*3);B.glow(i%3?[1,0.27,0.03]:[1,0.58,0.12]).ball(Math.cos(a)*q,1.12+h*0.5,Math.sin(a)*q,0.10-0.03*(i%2),h*0.62,0.10-0.03*(i%2),7,6)}}),
  // red stones with a smooth foot and jagged tips, standing in a ring of iron
  embers:P(1.1,0.6,0.9,(B,it)=>{const L=it.L;B.iron().at(0,0,0,L,0.50,it.D);for(const x of [-1,1])B.at(x*(L/2-0.05),0.50,0,0.05,0.12,it.D);for(let i=0;i<Math.round(L/0.2);i++){const x=-L/2+0.13+i*0.2,h=0.16+B.R()*0.2;B.glow([0.85,0.05,0.03]).cyl(x,0.50,(B.R()-0.5)*0.2,0.06,0.001,h,5);B.paint([0.42,0.02,0.02]).cyl(x+0.07,0.50,(B.R()-0.5)*0.2,0.045,0.001,h*0.7,5)}}),
  // Tomah: two silver rings that hold each other, over a drum where hands are laid
  oathaltar:P(2,1.1,1.05,(B,it)=>{const V=[0.40,0.36,0.50];B.m(2,WHITE).turned(0,0,0,[[0.62,0],[0.62,0.12],[0.46,0.18],[0.44,0.80],[0.60,0.92],[0.62,1.02],[0.001,1.02]],28);B.m(2,V);for(const s of [-1,1])B.at(s*0.92,0,0.12,0.24,1.9,0.30).at(s*0.92,1.9,0.12,0.34,0.12,0.40);
    const S=[0.78,0.78,0.92],R=0.52,y=2.02;B.m(5,S);B.k.tube(Array.from({length:41},(_,i)=>{const a=i/40*TAU;return [-0.27+Math.cos(a)*R,y+Math.sin(a)*R,0.12+Math.cos(a)*0.09]}),0.055,{seg:8,caps:false});B.k.tube(Array.from({length:41},(_,i)=>{const a=i/40*TAU;return [0.27+Math.cos(a)*R,y+Math.sin(a)*R,0.12+Math.cos(a)*0.09]}),0.055,{seg:8,caps:false});
    B.cloth([0.16,0.05,0.30]).at(0,1.02,0,0.5,0.012,1.26);for(const s of [-1,1])candle(B,s*0.92,2.02,0.12,0.2,0.03)}),
  // a rail with ribbons knotted on it, two and two
  ribbons:P(2.4,0.3,1.2,(B,it)=>{const L=it.L;B.iron();for(const s of [-1,1])B.rod([[s*(L/2-0.04),0,0],[s*(L/2-0.04),1.15,0]],0.022,6);for(const y of [0.62,1.12])B.rod([[-L/2,y,0],[L/2,y,0]],0.016,5);
    for(let i=0,n=Math.round(L/0.075);i<n;i++){const x=-L/2+0.08+(i+0.5)*(L-0.16)/n,y=i%3?1.12:0.62,h=0.20+B.R()*0.26,c=[[0.20,0.06,0.36],[0.42,0.32,0.56],[0.55,0.52,0.60],[0.09,0.05,0.22]][B.R()*4|0];B.cloth(c,0.8).ball(x,y,0,0.022,0.026,0.026,5,4).box(x-0.018,y-h,-0.024,x-0.002,y,-0.012).box(x+0.004,y-h*0.86,0.010,x+0.020,y,0.022)}}),
  // the moon he is, on a stand: lit on one side
  moonstand:P(1,1,1.6,(B,it)=>{B.m(5,[0.78,0.78,0.92]).turned(0,0,0,[[0.36,0],[0.34,0.05],[0.06,0.14],[0.05,0.85],[0.16,0.98]],16);cold(B,VIOLET).ball(0,1.32,0,0.36,0.36,0.36,18,12);B.m(5,[0.78,0.78,0.92]);B.ring(0,1.32,0,0.46,0.018,32,true)}),
  // Fraya: a stand of cages with their doors open, and those who came back anyway
  cages:P(1.8,0.6,1.9,(B,it)=>{const L=it.L,W=[0.40,0.25,0.10];B.wood(W);for(const s of [-1,1])B.at(s*(L/2-0.05),0,0,0.07,2.0,0.07);B.at(0,1.96,0,L+0.1,0.07,0.09);const n=Math.max(2,Math.round(L/0.6));
    for(let i=0;i<n;i++){const x=-L/2+(i+0.5)*L/n,y=1.02+(i%2)*0.28,r=0.17;B.iron().rod([[x,y+0.52,0],[x,1.96,0]],0.006,3);B.gold();for(let q=0;q<9;q++){if(q===6||q===7)continue;const a=q/9*TAU;B.rod([[x+Math.cos(a)*r,y,Math.sin(a)*r],[x+Math.cos(a)*r,y+0.30,Math.sin(a)*r],[x,y+0.52,0]],0.006,3)}B.ring(x,y,0,r,0.012,14,true).ring(x,y+0.30,0,r,0.009,14,true);B.wood(W).cyl(x,y-0.02,0,r,r,0.02,12);if(i%2)dove(B,x,y,0,i*1.7)}
    dove(B,-L*0.2,2.03,0,0.8);dove(B,L*0.31,2.03,0,-0.6)}),
  // a wide sill of white stone under the sky, wings to either side
  wingaltar:P(2.6,1.0,1,(B,it)=>{const L=it.L;B.m(2,WHITE).at(0,0,0,L*0.42,0.82,it.D*0.6).at(0,0.82,0,L,0.12,it.D);for(const s of [-1,1])for(let i=0;i<6;i++){const t=i/5;B.m(2,[0.74,0.70,0.60]);B.k.tube([[s*0.20*L,0.80-t*0.22,-it.D*0.32],[s*(0.30+t*0.10)*L,0.70-t*0.34,-it.D*0.36],[s*(0.46-t*0.10)*L,0.60-t*0.52,-it.D*0.34]],u=>0.07*(1-u*0.75),{seg:6})}
    B.cloth([0.62,0.44,0.08],0.8).at(0,0.945,0,L*0.34,0.012,it.D+0.04).at(0,0.64,-it.D/2-0.02,L*0.34,0.31,0.012);flowers(B,-L*0.32,0.94,0.1,[0.72,0.50,0.05]);flowers(B,L*0.32,0.94,0.1,[0.66,0.28,0.30]);for(const s of [-1,1])stick(B,s*L*0.22,0.94,0.16,0.42);dove(B,L*0.44,0.94,-0.2,0.7,1.15)}),
  perch:P(0.6,0.6,1.6,(B)=>{B.wood([0.30,0.19,0.08]).rod([[0,0,0],[0,1.75,0]],0.04,7);for(const [y,a] of [[1.70,0.2],[1.36,1.7]])B.rod([[-Math.cos(a)*0.42,y,-Math.sin(a)*0.42],[Math.cos(a)*0.42,y,Math.sin(a)*0.42]],0.022,5);dove(B,0.24,1.72,0.05,0.4);dove(B,-0.30,1.72,-0.05,2.6);dove(B,0.02,1.38,0.28,1.4)}),
});
export {dove,leaf,boulder};
