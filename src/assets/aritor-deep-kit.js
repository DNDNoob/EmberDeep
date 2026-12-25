// Rock and old bones: what the rooms under the city are made of (src/aritor/civic/under.js). Pure, like aritor-civic-kit.js.
//   caveSkin(k,B,r,openings)   the inside of a cave over a room's box: floor, walls and roof in one skin, true to the box at its openings
//   DEEP   furniture, taken with deepKit('niches',..)
import {muralUV,MURAL} from '../aritor/sacred.js';
import {TAU,clamp,smoothstep} from '../lib/math.js';
import {valueNoise2} from '../lib/rng.js';
const PI=Math.PI,STONE=1,MARBLE=2,ROCK=12;
const DIRT=[0.115,0.085,0.055],BRICK=[0.21,0.135,0.09],OLD=[0.25,0.22,0.17],BONE=[0.50,0.42,0.28],IRON=[0.035,0.033,0.032],DARK=[0.09,0.052,0.028],OAK=[0.17,0.10,0.05];
const n3=(x,y,z)=>valueNoise2(x+y*0.73,z-y*0.61,7)*0.62+valueNoise2(x*2.3-y*1.7+9,z*2.3+y*1.1,13)*0.38;   // 0..1
// a color that shines by itself, whatever the light: the bright paper of the scholar's page on the mural atlas (mt.y 2)
const PAPER=muralUV('notes',0.985,0.5),INK=[0.80,0.69,0.43];
export const shine=(B,c)=>B.m(MURAL,c.map((v,i)=>v/INK[i]),2,0.9);
const flatUV=(k,from)=>{const U=k.A[2];for(let i=from;i<k.count;i++){U[i*2]=PAPER[0];U[i*2+1]=PAPER[1]}};
export const glowBlob=(B,c,x,y,z,rx,ry=rx,rz=rx,seg=6,rings=4)=>{const n=B.k.count;shine(B,c);B.k.sphere(x,y,z,rx,ry,rz,{seg,rings});flatUV(B.k,n);return B};
export const LICHEN=[[0.10,0.85,0.55],[0.06,0.62,0.68],[0.30,0.90,0.38]];

/* ---------- caves ---------- */
export function*caveSkin(k,B,r,open){
  const {x0,x1,z0,z1}=r,cx=(x0+x1)/2,cz=(z0+z1)/2,H=r.h,R=r.vault||1.2,c=r.wall,out=r.rough??0.85,step=0.55;
  // round the box once: every opening's edges are points of the ring
  const ring=[],side=(name,a,b,at,nx,nz)=>{
    const L=open.filter(o=>o[0]===name).map(o=>[Math.min(o[1],o[2]),Math.max(o[1],o[2]),o[3]]),cut=[Math.min(a,b),Math.max(a,b),...L.flatMap(o=>[o[0],o[1]])].sort((p,q)=>p-q),V=[];
    for(let i=0;i<cut.length-1;i++){const n=Math.max(1,Math.round((cut[i+1]-cut[i])/step));for(let j=0;j<n;j++)V.push(cut[i]+(cut[i+1]-cut[i])*j/n)}V.push(cut.at(-1));if(a>b)V.reverse();V.pop();
    for(const v of V){let q=9,head=0;for(const o of L){const d=v<o[0]?o[0]-v:v>o[1]?v-o[1]:0;if(d<q){q=d;head=o[2]}}ring.push({x:nx?at:v,z:nx?v:at,nx,nz,q,head,name})}
    return L};
  const doors={n:side('n',x0,x1,z0,0,-1),e:side('e',z0,z1,x1,1,0),s:side('s',x1,x0,z1,0,1),w:side('w',z1,z0,x0,-1,0)},N=ring.length;
  // corners look outward both ways
  ring.forEach((p,i)=>{const a=ring[(i+N-1)%N];if(a.name!==p.name){p.nx=(a.nx+p.nx)*0.7;p.nz=(a.nz+p.nz)*0.7}});
  const rows=[0,0.35,0.8,1.3,1.8],top=Math.max(2.2,H);for(let y=2.4;y<top-0.15;y+=0.6)rows.push(y);rows.push(top);const caps=7;
  const at=(i,j)=>{const p=ring[((i%N)+N)%N];
    if(j<rows.length){const y=rows[j],n=n3(p.x*0.55+3,y*0.7,p.z*0.55),free=smoothstep(0.0,0.9,p.q),d=free*(0.12+out*n*(0.65+0.35*Math.sin(clamp(y/top,0,1)*PI)));return [p.x+p.nx*d,y,p.z+p.nz*d]}
    const t=(j-rows.length+1)/caps,s=Math.cos(t*PI/2),A=at(i,rows.length-1),x=cx+(A[0]-cx)*s,z=cz+(A[2]-cz)*s;
    return [x,top+R*Math.sin(t*PI/2)+(n3(x*0.8,3,z*0.8)-0.5)*0.9*Math.min(1,t*3),z]};
  const J=rows.length+caps,P=[];for(let j=0;j<=J-1;j++){P.push(Array.from({length:N},(_,i)=>at(i,j)));if(j%3===2)yield}
  const cap=[cx,top+R+(n3(cx*0.8,3,cz*0.8)-0.5)*0.9,cz];for(let i=0;i<N;i++)P[J-1][i]=cap.slice();
  const normal=(i,j)=>{const a=P[j][(i+1)%N],b=P[j][(i+N-1)%N],u=P[Math.min(J-1,j+1)][i],v=P[Math.max(0,j-1)][i],p=[a[0]-b[0],a[1]-b[1],a[2]-b[2]],q=[u[0]-v[0],u[1]-v[1],u[2]-v[2]],n=[p[1]*q[2]-p[2]*q[1],p[2]*q[0]-p[0]*q[2],p[0]*q[1]-p[1]*q[0]],l=Math.hypot(...n);
    if(l<1e-6)return [0,-1,0];const s=(n[0]*(cx-P[j][i][0])+n[2]*(cz-P[j][i][2])+n[1]*(1.2-P[j][i][1]))<0?-1/l:1/l;return n.map(w=>w*s)};
  const base=k.count;for(let j=0;j<J;j++){for(let i=0;i<=N;i++){const q=i%N,p=P[j][q],n=normal(q,j),v=n3(p[0]*0.3+5,p[1]*0.4,p[2]*0.3+1);
      // damp and dark below, paler where it is dry
      B.m(ROCK,c.map((w,e)=>w*(0.62+0.75*v)*(p[1]<0.4?0.7:1)*(e===2&&v>0.6?0.9:1)),0,0.35+0.35*Math.min(1,p[1]));k.vert(...p,...n,p[0]+p[2],p[1])}if(j%2)yield}
  const face=(a,b,d,ref)=>{const A=k.A[0],g=i=>[A[i*3],A[i*3+1],A[i*3+2]],p=g(a),q=g(b),s=g(d),u=q.map((v,i)=>v-p[i]),w=s.map((v,i)=>v-p[i]),n=[u[1]*w[2]-u[2]*w[1],u[2]*w[0]-u[0]*w[2],u[0]*w[1]-u[1]*w[0]],M=k.A[1],m=[M[ref*3],M[ref*3+1],M[ref*3+2]];n[0]*m[0]+n[1]*m[1]+n[2]*m[2]>0?k.face(a,b,d):k.face(a,d,b)};
  for(let j=0;j<J-1;j++){for(let i=0;i<N;i++){
      const p=ring[i],q=ring[(i+1)%N],y0=rows[j]??top,gone=p.name===q.name||q.q<1e-6?doors[p.name].some(o=>{const a=p.name==='n'||p.name==='s'?p.x:p.z,b=p.name==='n'||p.name==='s'?q.x:q.z,m=(a+b)/2;return m>o[0]&&m<o[1]&&y0<o[2]-0.25}):false;
      if(gone&&j<rows.length-1)continue;const a=base+j*(N+1)+i,u=a+N+1;face(a,a+1,u+1,a);face(a,u+1,u,a)}if(j%2)yield}
  // over an opening, what the rows leave between its head and the rock
  for(const s in doors)for(const [a,b,h] of doors[s]){const y=rows.find(v=>v>=h-0.25)??top;if(y<=h)continue;B.m(ROCK,c.map(v=>v*0.7),0,0.4);const X=s==='n'||s==='s',w=s==='n'?z0:s==='s'?z1:s==='w'?x0:x1,Q=X?[[a,h,w],[b,h,w],[b,y,w],[a,y,w]]:[[w,h,a],[w,h,b],[w,y,b],[w,y,a]];k.quad(...Q);k.quad(Q[1],Q[0],Q[3],Q[2])}
  // the floor: packed earth and rock, hardly uneven, running out under the walls; it dips where a pool lies (its bed is layout.js's)
  const g=0.6,X0=x0-0.95,Z0=z0-0.95,nx=Math.ceil((x1-x0+1.9)/g),nz=Math.ceil((z1-z0+1.9)/g),dx=(x1-x0+1.9)/nx,dz=(z1-z0+1.9)/nz,fl=k.count,pools=r.pools||[];
  const deep=(x,z)=>{let y=0;for(const q of pools){const u=Math.abs((x-(q.x0+q.x1)/2)/((q.x1-q.x0)/2)),w=Math.abs((z-(q.z0+q.z1)/2)/((q.z1-q.z0)/2)),e=Math.pow(u**2.6+w**2.6,1/2.6)+(n3(x*0.9,5,z*0.9)-0.5)*0.22;y=Math.min(y,-0.5*smoothstep(1.02,0.82,e))}return y};
  for(let j=0;j<=nz;j++){for(let i=0;i<=nx;i++){const x=X0+i*dx,z=Z0+j*dz,y=deep(x,z),v=n3(x*0.7,1,z*0.7),in_=x>x0+0.3&&x<x1-0.3&&z>z0+0.3&&z<z1-0.3;
    B.m(ROCK,DIRT.map((w,q)=>(w*(0.6+0.9*v)+c[q]*0.12)*(y<-0.05?0.55:1)),0,in_?0.62:0.36);k.vert(x,y+(in_?(v-0.5)*0.05:-0.012),z,(deep(x-0.2,z)-deep(x+0.2,z))*2+(n3(x*2,4,z*2)-0.5)*0.35,1,(deep(x,z-0.2)-deep(x,z+0.2))*2+(n3(x*2,9,z*2)-0.5)*0.35,x,z)}if(j%14===13)yield}
  for(let j=0;j<nz;j++)for(let i=0;i<nx;i++){const a=fl+j*(nx+1)+i,u=a+nx+1;k.face(a,u,a+1);k.face(a+1,u,u+1)}
  yield;
}

/* ---------- pieces ---------- */
const P=(w,d,h,draw,seats)=>({size:[w,d,h],draw,seats});
const skull=(B,x,y,z,s=1,yaw=0,lo=0)=>{const q=0.75+B.R()*0.4;B.k.push({x,y,z,yaw,scale:s});B.paint(BONE.map(v=>v*q)).ball(0,0.10,0.01,0.075,0.085,0.095,lo?6:8,lo?4:6).at(0,0.0,-0.045,0.085,0.055,0.075);B.paint([0.02,0.015,0.01]).ball(-0.03,0.095,-0.075,0.021,0.024,0.016,lo?4:5,lo?2:3).ball(0.03,0.095,-0.075,0.021,0.024,0.016,lo?4:5,lo?2:3).ball(0,0.062,-0.083,0.009,0.015,0.01,4,lo?2:3);B.k.pop()};
// the end of a bone seen from in front: a low knob of six faces
const knob=(B,x,y,z,r)=>{const p=a=>[x+Math.cos(a)*r,y+Math.sin(a)*r*0.95,z];for(let i=0;i<6;i++)B.k.tri(p((i+1)/6*TAU),p(i/6*TAU),[x+r*0.12,y+r*0.1,z-0.045])};
const longbone=(B,a,b,r=0.017)=>{const q=0.7+B.R()*0.4;B.paint(BONE.map(v=>v*q)).rod([a,b],r,5);for(const p of [a,b])B.ball(...p,r*1.9,r*1.7,r*1.9,5,3)};
const candle=(B,x,y,z,h=0.12)=>{B.paint([0.62,0.54,0.38]).cyl(x,y,z,0.024,0.02,h,7);B.paint([0.62,0.54,0.38]).ball(x,y,z,0.05,0.012,0.045,7,3);B.glow([1,0.55,0.12]).ball(x,y+h+0.035,z,0.014,0.036,0.014,5,4)};
const stones=(B,n,rx,rz,s,c)=>{for(let i=0;i<n;i++){const a=B.R()*TAU,q=Math.sqrt(B.R()),e=s*(0.4+B.R()*0.8),o=B.R()*9;B.m(ROCK,c.map(v=>v*(0.7+B.R()*0.6)),0,0.6);B.k.sphere(Math.cos(a)*q*rx,e*0.25,Math.sin(a)*q*rz,e,e*0.7,e*0.85,{seg:7,rings:5,noise:(u,v,w)=>1+0.22*Math.sin(u*4+o)*Math.sin(w*5-o)+0.12*Math.sin(v*7+o)})}};
export const DEEP={
  // a wall of niches, two or three high, each with somebody long at rest. L along the wall, the back at +z
  niches:P(6,0.5,2.2,function*(B,it){const L=it.L,rows=it.rows||[0.25,0.95,1.65],n=Math.max(1,Math.round(L/2.05)),w=L/n;
    // the wall between: courses and piers of old brick standing out from the room's own wall
    B.m(STONE,it.c||BRICK,0,0.5);B.box(-L/2,0,-0.25,L/2,rows[0],0.25);for(let j=0;j<rows.length;j++){const y=rows[j]+0.52,y1=rows[j+1]??it.top??2.4;B.box(-L/2,y,-0.25,L/2,y1,0.25)}
    for(let i=0;i<=n;i++){const x=-L/2+i*w;B.box(Math.max(-L/2,x-0.09),rows[0],-0.25,Math.min(L/2,x+0.09),rows.at(-1)+0.55,0.25)}yield;
    for(let j=0;j<rows.length;j++){for(let i=0;i<n;i++){const x=-L/2+(i+0.5)*w,y=rows[j],q=B.R();
      B.paint([0.02,0.016,0.012],0.2).box(x-w/2,y,0.2,x+w/2,y+0.52,0.25);
      if(q<0.12)continue;
      if(q<0.26){B.m(MARBLE,[0.36,0.33,0.27],0,0.6).box(x-w/2+0.09,y,-0.2,x+w/2-0.09,y+0.52,-0.12);B.m(STONE,[0.09,0.08,0.06],0,0.6);for(let e=0;e<3;e++)B.box(x-0.42+B.R()*0.1,y+0.36-e*0.1,-0.208,x+0.3+B.R()*0.12,y+0.375-e*0.1,-0.2);continue}
      if(q<0.55){B.cloth([0.30,0.25,0.17].map(v=>v*(0.6+B.R()*0.5)),0.5);const s=B.R()<0.5?-1:1;B.ball(x,y+0.10,0.02,w*0.36,0.10,0.15,10,5).ball(x+s*w*0.33,y+0.12,0.02,0.11,0.10,0.10,8,5);B.cloth([0.16,0.12,0.08],0.5);for(const e of [-0.28,0,0.26])B.k.tube([[x+e,y+0.02,-0.13],[x+e,y+0.205,0.02],[x+e,y+0.02,0.16]],0.014,{seg:4});continue}
      if(q<0.8){const s=B.R()<0.5?-1:1;skull(B,x+s*w*0.32,y,-0.02,1,s*1.2+B.R()*0.5);for(let e=0;e<5;e++)B.paint(BONE.map(v=>v*0.8)).ring(x+s*(w*0.2-e*0.05),y+0.05,0.02,0.10,0.009,9);longbone(B,[x+s*0.05,y+0.03,-0.06],[x-s*0.36,y+0.03,-0.08]);longbone(B,[x+s*0.05,y+0.03,0.08],[x-s*0.37,y+0.03,0.07]);longbone(B,[x+s*0.25,y+0.05,-0.13],[x-s*0.02,y+0.04,-0.16],0.012);continue}
      for(let e=0;e<4;e++)skull(B,x-0.42+e*0.28+(B.R()-0.5)*0.06,y,-0.04+(B.R()-0.5)*0.1,0.95,(B.R()-0.5)*0.9);if(B.R()<0.6)for(let e=0;e<5;e++)longbone(B,[x-0.45,y+0.2+e*0.045,0.1],[x+0.4,y+0.21+e*0.045,0.1]);
    }yield}
  }),
  // bones laid in courses like firewood, skulls let in between them. L along, hh high
  bonewall:P(3,0.4,1.6,function*(B,it){const L=it.L,H=it.hh??1.6;B.paint([0.05,0.038,0.024],0.3).box(-L/2,0,0,L/2,H,0.2);let y=0;
    while(y<H-0.1){const sk=(y/0.42|0)%2===1&&y+0.2<H;if(sk){for(let x=-L/2+0.12;x<L/2-0.05;x+=0.185)skull(B,x,y,-0.03,1.05,(B.R()-0.5)*0.3,1);y+=0.19}else for(let q=0;q<4&&y<H;q++){for(let x=-L/2+0.05+(q%2)*0.05;x<L/2-0.03;x+=0.098){const c=BONE.map(v=>v*(0.55+B.R()*0.5));B.paint(c,0.55);knob(B,x,y+0.042,-0.025,0.05)}y+=0.075}yield}}),
  skulls:P(0.8,0.5,0,(B,it)=>{const n=it.n??6;for(let i=0;i<n;i++)skull(B,(B.R()-0.5)*it.L,i>n*0.7?0.15:0,(B.R()-0.5)*it.D*0.6,1,(B.R()-0.5)*2.6);for(let i=0;i<n;i++){const x=(B.R()-0.5)*it.L*1.2,z=(B.R()-0.5)*it.D*1.2,a=B.R()*TAU;longbone(B,[x,0.02,z],[x+Math.cos(a)*0.35,0.025,z+Math.sin(a)*0.35])}}),
  candles:P(0.5,0.3,0,(B,it)=>{for(let i=0;i<(it.n??5);i++)candle(B,(B.R()-0.5)*it.L,0,(B.R()-0.5)*it.D,0.05+B.R()*0.15)}),
  // a stone chest, its lid a little aside or whole
  tomb:P(2.3,1.1,1,(B,it)=>{const L=it.L,D=it.D,m=it.c||OLD;B.m(STONE,m,0,0.6).at(0,0,0,L,0.14,D).at(0,0.14,0,L-0.2,0.66,D-0.2);B.m(STONE,m.map(v=>v*1.25),0,0.65);B.k.push({x:it.ajar?0.06:0,z:it.ajar?-0.12:0,yaw:it.ajar?0.09:0});B.k.box(-L/2+0.04,0.80,-D/2+0.04,L/2-0.04,0.95,D/2-0.04,{bevel:0.05});B.k.pop();
    B.m(STONE,m.map(v=>v*0.7),0,0.6);for(let i=0;i<3;i++){const x=(i-1)*(L-0.3)/3;B.k.tube([[x-0.25,0.24,-D/2+0.095],[x-0.25,0.5,-D/2+0.095],[x,0.68,-D/2+0.095],[x+0.25,0.5,-D/2+0.095],[x+0.25,0.24,-D/2+0.095]],0.022,{seg:4})}}),
  // a fighter's place: his shield and helmet over a low chest of stone
  fighter:P(1.9,0.9,1,(B,it,H)=>{const c=it.c||[0.25,0.02,0.02];B.m(STONE,OLD,0,0.6).at(0,0,0,1.9,0.42,0.8);B.m(STONE,OLD.map(v=>v*1.2),0,0.65);B.k.box(-0.95,0.42,-0.42,0.95,0.54,0.42,{bevel:0.04});
    B.k.push({x:-0.35,y:0.54,z:0.36});H.shield(B,0,0.42,0,c);B.k.pop();B.m(13,[0.14,0.13,0.12]).turned(0.3,0.54,0,[[0.15,0],[0.16,0.13],[0.12,0.25],[0.001,0.3]],14);B.paint(c).at(0.3,0.80,0,0.035,0.12,0.26);B.paint([0.02,0.015,0.01]).box(0.21,0.60,-0.165,0.39,0.66,-0.13);
    B.m(13,[0.13,0.125,0.12]).box(-0.62,0.545,-0.24,0.12,0.56,-0.19);B.wood(DARK).box(0.12,0.54,-0.235,0.28,0.57,-0.195);candle(B,0.72,0.54,-0.2,0.06+B.R()*0.1);candle(B,0.8,0.54,-0.05,0.04)}),
  pillar:P(1,1,3,(B,it)=>{const h=it.hh??2.6,c=it.c||OLD;B.m(STONE,c,0,0.6).at(0,0,0,1.0,0.22,1.0);B.k.cyl(0,0.22,0,0.40,0.36,h-0.6,14,{caps:false});B.m(STONE,c.map(v=>v*1.15),0,0.6).at(0,h-0.4,0,0.86,0.16,0.86).at(0,h-0.24,0,1.05,0.28,1.05)}),
  // roof ribs of cut stone over a vaulted room: hw half its width, rise
  rib:P(1,0.4,0,(B,it)=>{const hw=it.hw,h=it.hh,r=it.rise,p=[];for(let i=0;i<=16;i++){const a=PI*i/16;p.push([Math.cos(a)*(hw-0.05),h+Math.sin(a)*(r-0.05),0])}B.m(STONE,it.c||OLD,0,0.55);B.k.tube(p,0.15,{seg:6});for(const s of [-1,1])B.box(s*(hw-0.16)-0.16,0,-0.2,s*(hw-0.16)+0.16,h,0.2)}),
  // cave: stone teeth from the roof and the floor
  teeth:P(1.6,1.6,0,(B,it)=>{const top=it.top??3.4;for(let i=0;i<(it.n??5);i++){const x=(B.R()-0.5)*it.L,z=(B.R()-0.5)*it.D,h=0.4+B.R()*(it.long??1.1),r=0.07+h*0.10,w=B.R()*9;B.m(ROCK,[0.19,0.17,0.135].map(v=>v*(0.8+B.R()*0.4)),0,0.5);
      B.k.tube([[x,top+0.35,z],[x+0.02,top-h*0.25,z],[x+Math.sin(w)*0.05,top-h*0.7,z],[x+Math.sin(w)*0.07,top-h,z+0.03]],t=>Math.max(0.006,r*Math.pow(1-t,0.75)*(1+0.12*Math.sin(t*23+w))),{seg:8,caps:false});
      if(i%2===0&&it.up!==false)B.k.tube([[x,-0.05,z],[x+0.02,h*0.2,z],[x+Math.sin(w)*0.05,h*0.5,z]],t=>Math.max(0.01,r*1.5*Math.pow(1-t,0.7)*(1+0.10*Math.sin(t*19+w))),{seg:8,caps:false})}}),
  column:P(1.1,1.1,3,(B,it)=>{const top=it.top??3.6,w=it.x*3;B.m(ROCK,[0.20,0.18,0.14],0,0.55);B.k.tube(Array.from({length:12},(_,i)=>[Math.sin(i*0.9+w)*0.05,-0.1+i/11*(top+0.5),Math.cos(i*1.1+w)*0.05]),t=>0.17+0.42*Math.pow(Math.abs(t*2-1.1),2.2)+0.03*Math.sin(t*40+w),{seg:11,caps:false})}),
  rocks:P(1.6,1.2,0.6,(B,it)=>stones(B,it.n??7,it.L/2,it.D/2,it.s??0.36,it.c||[0.17,0.15,0.115])),
  // the roof come down across a tunnel
  fall:P(3,2.4,3,function*(B,it){for(let j=0;j<4;j++){B.k.push({y:j*0.62,z:j*0.34});stones(B,8-j,it.L/2*(1-j*0.05),it.D/2*0.8,0.62-j*0.05,[0.16,0.135,0.10]);B.k.pop();yield}B.wood(DARK).rod([[-1.1,0.1,-1.2],[0.7,1.9,0.2]],0.11,6).rod([[1.2,0,-0.9],[0.9,2.5,0.3]],0.12,6).rod([[-1.3,2.2,0],[1.4,2.35,0.1]],0.12,6)}),
  // lichen that gives its own light: scales and fringes on the wall behind it (+z), or on the floor and rocks (flat)
  lichen:P(1.6,0.3,0,function*(B,it){const n=it.n??60,w=it.L/2,h=it.hh??1.5,c0=it.tone??0,k=B.k;
    for(let i=0;i<n;i++){const a=B.R()*TAU,q=Math.pow(B.R(),0.7),x=Math.cos(a)*q*w,v=Math.sin(a)*q*h/2,c=LICHEN[(c0+(B.R()<0.25?1:0))%3],b=(0.10+0.55*B.R()*(1.15-q))*(it.g??1),s=(0.025+0.075*B.R())*(1.25-q*0.6),col=c.map(t=>t*b);
      if(it.flat)glowBlob(B,col,x,0.03+0.05*B.R(),v,s,s*0.5,s,6,3);
      else{const y=(it.y0??1.2)+v,z=0.02-0.10*n3(x*2+it.x,y*2,it.z);glowBlob(B,col,x,y,z,s,s*(0.7+B.R()*0.5),s*0.45,6,3);if(B.R()<0.2){const m=k.count;shine(B,col.map(t=>t*0.7));k.tube([[x,y,z-0.02],[x+0.02,y-0.10-B.R()*0.25,z-0.05]],0.006,{seg:3,caps:false});flatUV(k,m)}}
      if(i%30===29)yield}}),
  // caps on stalks among the stones, faintly lit
  caps:P(0.9,0.6,0,(B,it)=>{for(let i=0;i<(it.n??9);i++){const x=(B.R()-0.5)*it.L,z=(B.R()-0.5)*it.D,h=0.06+B.R()*0.22,r=0.03+h*0.28;B.paint([0.42,0.40,0.30]).rod([[x,0,z],[x+0.01,h,z]],0.012,5);const c=LICHEN[(it.tone??1)%3].map(v=>v*(0.12+B.R()*0.25));glowBlob(B,c,x+0.01,h,z,r,r*0.55,r,8,4)}}),
  bench:P(1.8,0.45,0.45,(B,it)=>{B.m(STONE,OLD,0,0.6).at(0,0,0,it.L-0.3,0.36,0.32).at(0,0.36,0,it.L,0.09,0.45)},[-0.5,0.5]),
  // plain strokes scratched in a wall, bout after bout
  tally:P(1.6,0.1,0,(B,it)=>{B.paint([0.45,0.40,0.31],0.7);for(let j=0;j<4;j++)for(let i=0,x=-it.L/2;x<it.L/2;i++,x+=0.045+(i%5===4?0.05:0)){if(B.R()<0.1*j)break;const y=1.7-j*0.22;if(i%5===4)B.k.quad([x+0.01,y,-0.012],[x-0.2,y+0.09,-0.012],[x-0.2,y+0.102,-0.012],[x+0.01,y+0.012,-0.012]);else B.k.quad([x+0.01,y,-0.012],[x,y,-0.012],[x,y+0.12,-0.012],[x+0.01,y+0.12,-0.012])}}),
  // wooden shoring where the roof is not trusted
  prop:P(2.4,0.2,0,(B,it)=>{const w=it.L/2,h=it.hh??2.3;B.wood(DARK,0.6);for(const s of [-1,1])B.rod([[s*w,0,0],[s*(w-0.08),h,0]],0.09,7);B.rod([[-w-0.1,h,0],[w+0.1,h+0.03,0]],0.10,7);B.rod([[-w+0.05,h-0.5,0],[-w+0.55,h,0]],0.05,5)}),
  chestold:P(1,0.55,0.6,(B)=>{B.wood(OAK,0.6).at(0,0,0,1,0.45,0.55);B.paint(IRON);for(const a of [-0.32,0.32])B.at(a,0,0,0.06,0.47,0.58);B.wood(DARK,0.6);B.k.push({y:0.45,z:0.26});B.k.quad([0.5,0,0],[-0.5,0,0],[-0.5,0.5,0.2],[0.5,0.5,0.2]);B.k.quad([-0.5,0,0.05],[0.5,0,0.05],[0.5,0.5,0.25],[-0.5,0.5,0.25]);B.k.pop()}),
};
export const deepKit=(...n)=>Object.fromEntries(n.map(q=>[q,DEEP[q]]));

