// Sercie Tower: the seat of the stone wielders on its crag in the bay, and the bridge to it. Everything is laid out in src/aritor/sercie.js, in
// the tower's own frame (y 0 the terrace, -z toward the city). Blue-black ashlar with paired pale courses, as the white stripes on their robes.
// sercie({section:'rock'|'bridge'|'tower'|'halls' (all if left out),lod 0 close, 1 mid, 2 skyline, y: terrace over the lake, head: the forecourt over it})
import {Kit} from './aritor-kit.js';
import {COL,drain,banner,molding,archPanel,rectPath,circlePath} from './aritor-masonry.js';
import {TERRACE,BRIDGE,GATE,TOWER,HALLS,APSE,TURRET,PORTAL,RISE,foot,edge,stairs,ledge} from '../aritor/sercie.js';
import {mulberry32,valueNoise2} from '../lib/rng.js';
import {TAU,clamp,lerp,smoothstep} from '../lib/math.js';

const DARK=[0.158,0.188,0.262],PALE=[0.56,0.585,0.61],SLATE=[0.075,0.088,0.135],DOOR=[0.040,0.048,0.078],ICE=[0.50,0.74,1.0],PI=Math.PI;
const BANDS=[];for(let y=-46.4;y<80;y+=10.5)BANDS.push([y,y+.62],[y+1.24,y+1.86]);   // the paired stripes, at one height all over
const dark=(k,ao=1)=>k.mat(1,{color:DARK,ao}),pale=(k,ao=1)=>k.mat(1,{color:PALE,ao}),lead=k=>k.mat(11,{color:SLATE}),ice=(k,g=.55)=>k.mat(8,{color:ICE,y:-g}),hollow=k=>k.mat(15,{color:[0.018,0.02,0.028],ao:.5}),iron=k=>k.mat(13,{color:[0.13,0.095,0.06]});

/* ---------- walls ---------- */
// (one laying of the courses over a whole wall, however it is cut up)
const flat=(...p)=>({uv:p.map(q=>[-q[0],q[1]])});
// a flat piece of wall facing -z at z, from x0 to x1 and y0 to y1 (y1 may be [at x0, at x1]), with the stripes laid through it
function face(k,x0,x1,y0,y1,z,o={}){
  const [ya,yb]=Array.isArray(y1)?y1:[y1,y1],top=Math.min(ya,yb),q=(a,b,c=b)=>{if(Math.min(b,c)-a>1e-4||Math.max(b,c)-a>1e-4)k.quad([x1,a,z],[x0,a,z],[x0,b,z],[x1,c,z],flat([x1,a],[x0,a],[x0,b],[x1,c]))};
  if(x1-x0<1e-4)return;let y=y0;
  if(!o.plain)for(const [a,b] of BANDS){if(b<=y||a>=top)continue;if(a>y){dark(k,o.ao);q(y,a)}pale(k,o.ao);q(Math.max(y,a),Math.min(top,b));y=Math.min(top,b)}
  if(Math.max(ya,yb)>y){dark(k,o.ao);q(y,ya,yb)}
}
// the outline of a pointed arch: half width a, springing at s, crown at p, from the left foot over to the right
function lancet(a,s,p,n){const r=p-s,R=Math.max(a,(a*a+r*r)/(2*a)),top=Math.asin(Math.min(1,r/R)),o=[];
  for(let i=0;i<=n;i++){const t=top*i/n;o.push([-a+R-Math.cos(t)*R,s+Math.sin(t)*R])}o[n]=[0,p];for(let i=n-1;i>=0;i--)o.push([-o[i][0],o[i][1]]);return o}
const spring=o=>o.p-(o.r??o.a*2.1);
// a wall with openings [{c middle, a half width, s sill, p crown, r rise, d depth, back:'glass'|'ice'|'dark'|'wall'|null}], left to right
function pierced(k,x0,x1,y0,y1,z,ops,L){
  const top=typeof y1==='function'?y1:()=>y1,n=L?3:7;
  if(L>1){face(k,x0,x1,y0,[top(x0),top(x1)],z);for(const o of ops){if(o.back==='ice')ice(k);else if(o.back==='wall')dark(k,.6);else hollow(k);k.poly([[o.c+o.a,o.s,z-.05],[o.c-o.a,o.s,z-.05],[o.c-o.a,spring(o),z-.05],[o.c,o.p,z-.05],[o.c+o.a,spring(o),z-.05]],[0,0,-1])}return}
  let x=x0;
  for(const o of ops){const P=lancet(o.a,spring(o),o.p,n),l=o.c-o.a,r=o.c+o.a,d=o.d??.5;
    face(k,x,l,y0,[top(x),top(l)],z);face(k,l,r,y0,o.s,z);x=r;
    for(let i=0;i<P.length-1;i++){const a=o.c+P[i][0],b=o.c+P[i+1][0],m=Math.max(P[i][1],P[i+1][1]);dark(k);k.quad([b,P[i+1][1],z],[a,P[i][1],z],[a,m,z],[b,m,z],flat([b,P[i+1][1]],[a,P[i][1]],[a,m],[b,m]));face(k,a,b,m,[top(a),top(b)],z)}
    // the reveal
    dark(k,.78);const S=spring(o);k.quad([l,o.s,z+d],[l,o.s,z],[l,S,z],[l,S,z+d]);k.quad([r,o.s,z],[r,o.s,z+d],[r,S,z+d],[r,S,z]);
    for(let i=0;i<P.length-1;i++){const [a,b]=P[i],[c,e]=P[i+1];k.quad([o.c+a,b,z+d],[o.c+a,b,z],[o.c+c,e,z],[o.c+c,e,z+d])}
    pale(k,.9);k.quad([r,o.s,z],[l,o.s,z],[l,o.s+.12,z+d],[r,o.s+.12,z+d]);
    if(o.back!==null){const B=[[o.c+o.a,o.s,z+d],[o.c-o.a,o.s,z+d],...P.map(q=>[o.c+q[0],q[1],z+d])];
      if(o.back==='wall')dark(k,.72);else if(o.back==='ice')ice(k,o.glow);else if(o.back==='glass')k.mat(7,{color:[.03,.045,.07],y:o.glow??.4});else hollow(k);k.poly(B,[0,0,-1]);
      // a blind lancet keeps a slit of light in it, a wide one gets a mullion and bars
      if(o.slit){const w=o.slit;k.mat(7,{color:[.03,.045,.07],y:.55});const m=(o.s+S)/2;for(const c of o.slits||[m]){k.poly([[o.c+w,c-1.5,z+d-.03],[o.c-w,c-1.5,z+d-.03],[o.c-w,c+1.2,z+d-.03],[o.c,c+1.9,z+d-.03],[o.c+w,c+1.2,z+d-.03]],[0,0,-1]);if(!L){pale(k);k.box(o.c-w-.16,c-1.72,z+d-.14,o.c+w+.16,c-1.5,z+d);k.mat(7,{color:[.03,.045,.07],y:.55})}}}
      if(!L&&(o.back==='ice'||o.back==='glass')){pale(k,.85);if(o.a>.7){k.box(o.c-.1,o.s,z+d-.22,o.c+.1,o.p-.3,z+d,{faces:'nwe'});for(let y=o.s+2.4;y<S;y+=2.4)k.box(l,y,z+d-.12,r,y+.12,z+d,{faces:'ntb'})}else for(let y=o.s+1.6;y<S;y+=1.6)k.box(l,y,z+d-.08,r,y+.07,z+d,{faces:'ntb'})}}
    if(!L&&o.hood!==false){pale(k);const H=lancet(o.a+.2,S,o.p+.32,6);k.tube([[o.c-o.a-.2,S-.4,z-.04],...H.map(q=>[o.c+q[0],q[1],z-.04]),[o.c+o.a+.2,S-.4,z-.04]],.13,{seg:4,caps:false})}
  }
  face(k,x,x1,y0,[top(x),top(x1)],z);
}
// a flat ring between two arches, facing -z, and the soffit of the inner one back to z+d
function order(k,c,o1,o2,z,d,n){
  const A=[[-o1.a,o1.f],...lancet(o1.a,o1.s,o1.p,n),[o1.a,o1.f]],B=[[-o2.a,o2.f],...lancet(o2.a,o2.s,o2.p,n),[o2.a,o2.f]];
  for(let i=0;i<A.length-1;i++){const [a,b,e,g]=[A[i],A[i+1],B[i+1],B[i]];k.quad([c+g[0],g[1],z],[c+a[0],a[1],z],[c+b[0],b[1],z],[c+e[0],e[1],z]);if(d)k.quad([c+g[0],g[1],z+d],[c+g[0],g[1],z],[c+e[0],e[1],z],[c+e[0],e[1],z+d])}
}
// a buttress standing out from a wall that faces -z: stages [[y top, how far out]], drawing in over a slope at each; w wide
function buttress(k,x,z,w,y0,stages,L){
  const h=w/2;let y=y0;
  stages.forEach(([t,out],i)=>{const nx=stages[i+1]?.[1]??0,s=Math.max(.9,(out-nx)*1.9),yt=t-s;
    face(k,x-h,x+h,y,yt,z-out);
    for(const q of [-1,1]){k.push({x:x+q*h,z,yaw:-q*PI/2});const a=q<0?0:0;face(k,q<0?0:-out,q<0?out:0,y,yt,0);
      dark(k);const P=q<0?[[0,yt,0],[out,yt,0],[nx,t,0],[0,t,0]]:[[-out,yt,0],[0,yt,0],[0,t,0],[-nx,t,0]];k.poly(P,[0,0,-1]);k.pop()}
    // the weathering, in pale stone with a drip
    pale(k);const e=L?0:.12;k.quad([x+h+e,yt,z-out-e],[x-h-e,yt,z-out-e],[x-h-e,t,z-nx],[x+h+e,t,z-nx]);if(!L)k.quad([x+h+e,yt-.22,z-out-e],[x-h-e,yt-.22,z-out-e],[x-h-e,yt,z-out-e],[x+h+e,yt,z-out-e]);
    y=t});
}
const N4=[0,PI/2,PI,-PI/2];
// a square course round the tower: sloping stone between two stages
function setoff(k,cz,a,b,y0,y1){pale(k);for(const t of N4){k.push({z:cz,yaw:t});k.quad([a,y0,-a],[-a,y0,-a],[-b,y1,-b],[b,y1,-b]);k.pop()}}
// an eight-sided spire, a little hollow in its lines, with rolls on its edges and a finial that holds a stone
function spire(k,x,y,z,r,h,L,o={}){
  const seg=o.seg||8,pr=L?[[r*1.06,0],[r*.72,h*.2],[0.05,h]]:[[r*1.1,0],[r*.94,h*.05],[r*.72,h*.18],[r*.5,h*.4],[r*.24,h*.7],[.06,h]],at=(p,j)=>{const a=TAU*(j+.5)/seg;return [x+Math.cos(a)*p[0],y+p[1],z+Math.sin(a)*p[0]]};
  lead(k);for(let i=0;i<pr.length-1;i++)for(let j=0;j<seg;j++)k.quad(at(pr[i],j+1),at(pr[i],j),at(pr[i+1],j),at(pr[i+1],j+1));
  if(!L){for(let j=0;j<seg;j++)k.tube(pr.map(p=>at([p[0]*1.012,p[1]],j)),f=>Math.max(.035,.11*(1-f)*(r/3+.4)),{seg:4,caps:false})}
  if(L<2){const s=o.fin??r*.16;pale(k);k.lathe([[.06,h-s*2.4],[s*.9,h-s*1.9],[s*.35,h-s*1.2],[s*.3,h-s*.3],[s*.95,h+s*.2],[s*.7,h+s*.5]],L?5:8,{x,y,z});if(o.stone){ice(k,1.3);k.sphere(x,y+h+s*1.35,z,s*.85,s*1.15,s*.85,{seg:L?5:10,rings:L?4:7})}else{pale(k);k.lathe([[s*.5,h+s*.4],[s*.75,h+s],[0,h+s*2.6]],L?4:7,{x,y,z})}}
}
// a pinnacle: a slim eight-sided shaft with a pale collar and its own spire
function pinnacle(k,x,y,z,r,h,sh,L){
  const P=[];for(let j=0;j<8;j++){const a=TAU*(j+.5)/8;P.push([x+Math.cos(a)*r,z+Math.sin(a)*r])}
  dark(k);k.prism(P,y,y+h,{cap:false});if(L<2){pale(k);for(const t of L?[1]:[.0,.55,1])k.lathe([[r*1.02,-.3],[r*1.22,-.1],[r*1.22,.12],[r,.3]],8,{x,y:y+h*t,z,smooth:false})}
  if(!L){hollow(k);for(let j=0;j<8;j++){k.push({x,z,yaw:TAU*j/8});k.poly([[r*.2,y+h*.62,-r*.94],[-r*.2,y+h*.62,-r*.94],[-r*.2,y+h*.86,-r*.94],[0,y+h*.93,-r*.94],[r*.2,y+h*.86,-r*.94]],[0,0,-1]);k.pop()}}
  spire(k,x,y+h,z,r*1.15,sh,L);
}
// a parapet of pierced panels between two points, its foot on y
function parapet(k,ax,az,bx,bz,y,L,o={}){
  const {h=1.15,t=.42,ya=0,yb=0}=o,len=Math.hypot(bx-ax,bz-az);if(len<.2)return;k.push({x:ax,z:az,yaw:Math.atan2(-(bz-az),bx-ax)});
  const Y=x=>y+lerp(ya,yb,x/len),bar=(x0,x1,h0,h1,w,skirt)=>{const p=(x,q,z)=>[x,Y(x)+q,z];k.quad(p(x1,h0,-w),p(x0,h0,-w),p(x0,h1,-w),p(x1,h1,-w));k.quad(p(x0,h0,w),p(x1,h0,w),p(x1,h1,w),p(x0,h1,w));k.quad(p(x0,h1,w),p(x1,h1,w),p(x1,h1,-w),p(x0,h1,-w));if(skirt)k.quad(p(x0,h0,-w),p(x1,h0,-w),p(x1,h0,w),p(x0,h0,w));
      k.quad(p(x0,h0,-w),p(x0,h0,w),p(x0,h1,w),p(x0,h1,-w));k.quad(p(x1,h0,w),p(x1,h0,-w),p(x1,h1,-w),p(x1,h1,w))};
  if(L){dark(k);bar(0,len,-.1,h-.16,t/2);pale(k);bar(0,len,h-.16,h,t/2+.06)}
  else{dark(k);bar(0,len,-.15,.34,t/2);pale(k);bar(0,len,h-.17,h,t/2+.09,true);dark(k);const n=Math.max(1,Math.round(len/2.6));
    for(let i=0;i<n;i++){const a=len*i/n,b=len*(i+1)/n;bar(a,a+.5,.34,h-.17,t/2);if(i===n-1)bar(b-.5,b,.34,h-.17,t/2);dark(k,.7);bar(a+.5,b-(i===n-1?.5:0),.34,h-.17,t/2-.13);
      // three small lancets sunk in each panel, both sides
      const u0=a+.5,u1=b-(i===n-1?.5:0);dark(k);for(let j=1;j<3;j++){const x=lerp(u0,u1,j/3);bar(x-.09,x+.09,.34,h-.17,t/2-.03)}}}
  k.pop();
}

/* ---------- the crag ---------- */
function*rock(k,L,H){
  const st=stairs(H),at=ledge(st),n=[288,80,24][L],n1=[24,7,3][L],n2=[17,5,2][L],rows=n1+n2+4,low=-H-5,rnd=mulberry32(77),N=(x,z)=>valueNoise2(x,z,4801)-.5;
  // beds of rock that dip to one side, each standing out over the one below, and cracks from top to bottom
  const cell=(u,v,s)=>{const i=Math.floor(u),j=Math.floor(v),f=u-i,g=v-j,e=.1,t=smoothstep(0,e,Math.min(f,1-f))*smoothstep(0,e,Math.min(g,1-g));return (valueNoise2(i*7.31+.5,j*5.17+.5,s)-.5)*lerp(.35,1,t)-.22*(1-t)};
  const bed=(a,y)=>a>TAU-.6?lerp(bed0(a,y),bed0(a-TAU,y),smoothstep(TAU-.6,TAU,a)):bed0(a,y);
  const bed0=(a,y)=>{const u=a*(28/TAU)+1.1*N(a*5+3,y*.07),d=y+8*Math.sin(a+.6)+3*N(a*2.2+40,y*.04),w=d/5.2,f=w-Math.floor(w),big=d/13.7,g=big-Math.floor(big);
    // (blocks stand proud or have fallen out, great ones and small)
    // spurs and gullies, deeper toward the water
    const low_=smoothstep(-6,-H+4,y),spur=Math.pow(Math.abs(N(a*2.7+17,y*.02+3))*2,.8);
    return low_*(spur*7.5-2.2)+(smoothstep(0,.14,g)*(1-g)-.3)*2.0+(smoothstep(0,.16,f)*(1-f)-.3)*.7+cell(u*.5,big+.3*N(a*9,2),91)*4.6+cell(u*1.6+.4,w+.37*Math.floor(u*1.6),92)*2.3+N(a*31,y*.42+9)*.9-1.7*Math.pow(1-Math.abs(Math.sin(a*9+1.6*N(a*4,y*.06)+.5)),7)};
  const top=a=>-3.2-5.5*valueNoise2(Math.cos(a)*1.6+5,Math.sin(a)*1.6+5,33),brow=a=>edge(a)+1.1+1.6*valueNoise2(Math.cos(a)*3+9,Math.sin(a)*3,35);
  // a point of the face: row j. Below the stairs, the ledge they lie on, above them, and the shoulder under the terrace
  const point=(i,j)=>{const a=TAU*i/n,S=at(a),t0=top(a),t=S?Math.min(-.6,Math.max(t0,S[0]+.5)):t0;let y,r;
    let sy=S?Math.min(S[0]-.12,t-.1):lerp(-H,t0,.62),ro=S?S[1]+1.75:lerp(foot(a),brow(a),.62)+.7,ri=S?S[1]-1.55:ro-1.3;
    if(!S)for(const s of [-1,1])for(let d=.03;d<.6;d+=.03){const E=at(a+s*d);if(E){const w=1-smoothstep(0,.55,d);sy=lerp(sy,Math.min(E[0]-.12,t-.1),w);ro=lerp(ro,E[1]+1.75,w);ri=lerp(ri,E[1]-1.55,w);break}}
    if(j<=n1){const q=j/n1;y=lerp(low,sy,Math.pow(q,.9));const u=clamp((y+H)/(sy+H||1),-.2,1);r=lerp(foot(a),ro,u)+(y<-H?(-H-y)*.45:0)+bed(a,y)*smoothstep(0,.12,1-q)*(S?.75:1)*(y<-H?.6:1);if(S)r=Math.max(r,j===n1?ro:Math.min(ro,r+9))}
    else if(j<=n1+1){y=sy+(S?0:.25);r=ri}
    else if(j<=n1+1+n2){const q=(j-n1-1)/n2;y=lerp(sy,t,q);r=lerp(ri,Math.min(brow(a),S?ri:99),Math.pow(q,1.15))+bed(a,y)*smoothstep(0,.25,q)*.8;if(S)r=Math.min(r,lerp(ri,ri+1,smoothstep(3,8,y-sy)));r=Math.max(r,edge(a)-.3)}
    else{const q=(j-n1-1-n2)/2;r=lerp(Math.max(edge(a)-.3,brow(a)),20,q);y=t-q*2}
    return [Math.cos(a)*r,y,Math.sin(a)*r]};
  const V=[];for(let j=0;j<rows;j++){const R=[];for(let i=0;i<=n;i++)R.push(point(i%n,j));V.push(R);if(!L)yield}
  const id=[];
  for(let j=0;j<rows;j++){const R=[];for(let i=0;i<=n;i++){
      const p=V[j][i],l=V[j][(i+n-1)%n],r=V[j][(i+1)%n],d=V[Math.max(0,j-1)][i],u=V[Math.min(rows-1,j+1)][i],e=[r[0]-l[0],r[1]-l[1],r[2]-l[2]],f=[u[0]-d[0],u[1]-d[1],u[2]-d[2]];
      let nx=f[1]*e[2]-f[2]*e[1],ny=f[2]*e[0]-f[0]*e[2],nz=f[0]*e[1]-f[1]*e[0];const m=Math.hypot(nx,ny,nz)||1;ny/=m;
      // black and weedy where the lake wets it, a pale line of dried salt over that, lichen higher up, birds on every shelf
      const w=p[1]+H,big=valueNoise2(p[0]*.13+p[1]*.1,p[2]*.13,51),fine=valueNoise2(p[0]*.5,p[2]*.5+p[1]*.7,52);let c=[.080,.082,.094].map(v=>v*(.7+.6*big)*(.8+.4*fine));
      const mix=(b,t)=>{c=c.map((v,q)=>lerp(v,b[q],t))};mix([.27,.235,.11],smoothstep(.65,.9,fine)*smoothstep(5,14,w)*.3);mix([.52,.51,.47],smoothstep(.35,.8,ny)*smoothstep(.45,.75,big)*smoothstep(6,10,w)*.55);
      mix([.075,.11,.035],smoothstep(.45,.85,ny)*smoothstep(.55,.35,big)*smoothstep(14,20,w)*.5);mix([.25,.245,.23],smoothstep(1.4,2,w)*smoothstep(3.6,2.4,w)*.6);mix([.030,.034,.024],smoothstep(1.9,1.1,w));
      k.mat(12,{color:c,seed:.37,ao:clamp(.72+.28*ny+.12*(Math.hypot(p[0],p[2])-Math.hypot((l[0]+r[0]+d[0]+u[0])/4,(l[2]+r[2]+d[2]+u[2])/4)),.35,1)});
      R.push(k.vert(p[0],p[1],p[2],nx/m,ny,nz/m,TAU*i/n*40,p[1]))}
    id.push(R);if(!L)yield}
  for(let j=0;j<rows-1;j++)for(let i=0;i<n;i++){const a=id[j][i],b=id[j][i+1],c=id[j+1][i+1],d=id[j+1][i];if((i+j)&1){k.face(a,c,b);k.face(a,d,c)}else{k.face(a,d,b);k.face(b,d,c)}}
  if(L>1)return;yield;
  // skerries at its foot
  const boulder=(x,y,z,r,s)=>{k.mat(12,{color:y+H<1.4?[.045,.047,.042]:[.12,.12,.125],seed:s});k.sphere(x,y,z,r,r*(.6+.4*s),r*(.8+.3*s),{seg:L?6:11,rings:L?4:8,noise:(a,b,c)=>1+.34*(valueNoise2(a*2.1+s*40,c*2.1+b*1.7,61)-.5)*2*.8})};
  for(const [a,d,r,h] of [[2.35,4,3.4,13],[2.52,8.5,2.2,7.5],[.35,4.5,3.1,10],[.18,8,1.9,5],[5.6,4,2.6,8]]){const x=Math.cos(a)*(foot(a)+d),z=Math.sin(a)*(foot(a)+d),m=L?8:18,q=L?5:12,G=[],v=(i,j)=>{const t=TAU*(i%m)/m,f=j/q,y=lerp(-H-4,-H+h,f),w=r*(1.5-1.15*Math.pow(f,1.6))*(.55+.95*valueNoise2(Math.cos(t)*1.9+a*9,Math.sin(t)*1.9+Math.floor(f*4+.8*Math.sin(t+a))*.7,95))*(j===q?.05:1);return [x+Math.cos(t)*w+f*f*Math.cos(a+1)*1.6,y,z+Math.sin(t)*w+f*f*Math.sin(a+1)*1.6]};
    for(let j=0;j<q;j++)for(let i=0;i<m;i++){const A=v(i,j),w=A[1]+H,c=w<1.4?[.03,.034,.024]:w<3?[.12,.12,.115]:w>h-.7?[.22,.22,.2]:[.075,.077,.088];k.mat(12,{color:c,seed:.37,ao:.6+.4*j/q});k.quad(v(i+1,j),A,v(i,j+1),v(i+1,j+1))}}
  for(let i=0;i<(L?14:34);i++){const a=rnd()*TAU,r=foot(a)+rnd()*rnd()*9,q=.7+rnd()*rnd()*3;if(Math.abs(Math.cos(a)*r)<7&&Math.sin(a)<0||Math.hypot(Math.cos(a)*r-st.stage.x,Math.sin(a)*r-st.stage.z)<11)continue;boulder(Math.cos(a)*r,-H-.3+q*.1,Math.sin(a)*r,q,rnd())}
  yield;
  // gorse and thrift on the shelves
  if(!L)for(let n_=0,g=0;n_<900&&g<150;n_++){const i=rnd()*n|0,j=n1+1+(rnd()*(n2+1)|0),p=V[Math.min(rows-3,j)][i],q=V[Math.min(rows-2,j+1)][i],l=Math.hypot(p[0],p[2]),a=TAU*i/n;if(at(a)&&j<n1+5||p[1]<-34||valueNoise2(p[0]*.12,p[2]*.12+p[1]*.1,71)<.42)continue;
      const s=.35+rnd()*.75,f=rnd()*.8,x=lerp(p[0],q[0],f)*(1+.15/l),y=lerp(p[1],q[1],f),z=lerp(p[2],q[2],f)*(1+.15/l),bloom=rnd()<.55;g++;
      k.mat(10,{color:[.045,.075,.028],y:.05,seed:rnd()});k.sphere(x,y+s*.2,z,s,s*.62,s*.9,{seg:8,rings:5,wind:.05,noise:(a,b,c)=>1+.3*Math.sin(a*9+x)*Math.sin(b*8+z)*Math.sin(c*9)});
      if(bloom){k.mat(10,{color:[.62,.42,.03],y:.05,seed:rnd()});for(let u=0;u<9;u++){const t=rnd()*TAU,v=.35+rnd()*.6,e=s*.17;k.sphere(x+Math.cos(t)*s*v*.95,y+s*(.24+.6*Math.sqrt(1-v*v)),z+Math.sin(t)*s*v*.85,e,e*.6,e,{seg:5,rings:3,wind:.05})}}if((g&15)===0)yield}
  // the stairs, cut and laid, with their wall on the open side
  yield;
  st.pieces.forEach((p,i)=>{k.push({x:p.x,y:0,z:p.z,yaw:p.yaw});const out=p.x*Math.cos(p.yaw)-p.z*Math.sin(p.yaw)>0?1:-1,w=p.w/2,d=p.d/2,drop=p.y0-p.y1,b=Math.min(p.y0,p.y1)-2.4;
    if(p.flat||L){k.mat(1,{color:[.24,.25,.265],ao:.9});k.quad([-w-.3,p.y1,d],[w+.3,p.y1,d],[w+.3,p.y0,-d],[-w-.3,p.y0,-d]);dark(k)}
    else{const m=Math.round(drop/.19);k.mat(1,{color:[.24,.25,.265],ao:.85});for(let s=0;s<m;s++){const z=-d+2*d*s/m,z1=-d+2*d*(s+1)/m,y=p.y0-drop*(s+.5)/m+.02;k.quad([-w-.3,y,z1],[w+.3,y,z1],[w+.3,y,z],[-w-.3,y,z]);k.quad([-w-.3,y-drop/m,z1],[w+.3,y-drop/m,z1],[w+.3,y,z1],[-w-.3,y,z1])}}
    // the low wall, its top following the flight
    const x0=out*(w+.02),x1=out*(w+.36),Y=(z,h)=>lerp(p.y0,p.y1,(z+d)/(2*d))+h,e=p.flat?.45:0,W=(x,s,h0,h1,z0=-d+e,z1=d-e)=>{const P=[[x,Y(z0,h0),z0],[x,Y(z1,h0),z1],[x,Y(z1,h1),z1],[x,Y(z0,h1),z0]];if(s>0)P.reverse();k.quad(...P)};
    dark(k);W(x0,-out,-.3,.86);W(x1,out,-2.6,.86);pale(k);const a=x0-out*.07,c=x1+out*.07;W(a,-out,.86,1.02);W(c,out,.86,1.02);const lo=Math.min(a,c),hi=Math.max(a,c);k.quad([lo,Y(d-e,1.02),d-e],[hi,Y(d-e,1.02),d-e],[hi,Y(-d+e,1.02),-d+e],[lo,Y(-d+e,1.02),-d+e]);
    if(p.flat){dark(k);for(const z of [-d+e,d-e]){k.box(out*(w-.02),p.y0-2.6,z-.3,out*(w+.5),p.y0+1.24,z+.3);pale(k);k.box(out*(w-.1),p.y0+1.24,z-.38,out*(w+.58),p.y0+1.4,z+.38);dark(k)}}
    k.pop()});
  yield;
  // the landing stage: a mole of big blocks with steps into the water, bollards and rings
  const g=st.stage;k.push({x:g.x,y:g.y,z:g.z,yaw:g.yaw});dark(k,.9);k.box(-g.w/2,-7,-g.d/2,g.w/2,-.3,g.d/2);pale(k,.85);k.box(-g.w/2-.12,-.3,-g.d/2-.12,g.w/2+.12,0,g.d/2+.12);
  const o=g.x*Math.cos(g.yaw)-g.z*Math.sin(g.yaw)>0?1:-1;if(!L){dark(k);for(let i=0;i<9;i++)k.box(o*(g.w/2),-7,-1.6+i*.42,o*(g.w/2+1.5),-.25-i*.26,-1.6+(i+1)*.42);
    for(const [x,z] of [[o*(g.w/2-.5),-3.4],[o*(g.w/2-.5),3.6],[-o*1.2,3.6]]){pale(k);k.lathe([[.2,0],[.17,.35],[.26,.5],[.26,.62],[.1,.74],[0,.74]],9,{x,z})}
    k.mat(4,{color:[.10,.07,.045],seed:.3});k.box(-o*2.2-.5,0,-2.6,-o*2.2+.5,.75,-1.7,{bevel:.04});k.box(-o*2.1-.4,0,-1.4,-o*2.1+.4,.6,-.6,{bevel:.04});k.cyl(-o*1.1,0,-2.3,.34,.34,.85,10)}
  k.pop();yield;
  // the terrace's own walls, built up from the rock, battered, with piers
  for(let i=0;i<8;i++){const A=TERRACE[i],B=TERRACE[(i+1)%8],len=Math.hypot(B[0]-A[0],B[1]-A[1]);k.push({x:A[0],z:A[1],yaw:Math.atan2(-(B[1]-A[1]),B[0]-A[0])});
    const bat=.09,D=-11,z=y=>y*bat;   // (negative y: the foot stands out)
    for(const [a,b,c] of [[D,-1.9,0],[-1.9,-1.28,1],[-1.28,-.66,0],[-.66,0,1]]){c?pale(k):dark(k);k.quad([len-b*0-z(a),a,z(a)],[z(a),a,z(a)],[z(b),b,z(b)],[len-z(b),b,z(b)])}
    if(!L){const m=Math.max(1,Math.round(len/7));for(let q=0;q<=m;q++)buttress(k,clamp(len*q/m,.6,len-.6),.1,1.2,D,[[-3.4,1.15]],0)}
    k.pop()}
}
// paving, parapet and the arch where the bridge comes in
function*court(k,L){
  dark(k);k.id=1;k.color=[.20,.215,.245];k.poly(TERRACE.map(([x,z])=>[x,0,z]),[0,1,0]);
  if(!L){pale(k,.95);const strip=(x0,z0,x1,z1)=>k.quad([x0,.015,z1],[x1,.015,z1],[x1,.015,z0],[x0,.015,z0]);
    for(const s of [-1,1]){strip(s>0?2.5:-2.9,-31,s>0?2.9:-2.5,PORTAL.z-1);strip(s>0?3.3:-3.7,-31,s>0?3.7:-3.3,PORTAL.z-1)}for(const z of [-25,-19.6,-14.2]){strip(-22,z,-3.7,z+.4);strip(3.7,z,22,z+.4)}
    // a ring of stones let into the court, that glow after dark
    for(let i=0;i<16;i++){const a=TAU*(i+.5)/16;ice(k,.8);k.disc(Math.cos(a)*6.4,.03,-17.2+Math.sin(a)*6.4,.2,8)}pale(k);k.disc(0,.02,-17.2,6.05,48,{inner:5.6})}
  const st0=stairs(44).pieces[0];
  for(let i=0;i<8;i++){const [ax,az]=TERRACE[i],[bx,bz]=TERRACE[(i+1)%8],l=Math.hypot(bx-ax,bz-az),ux=(bx-ax)/l,uz=(bz-az)/l;
    if(i===0){parapet(k,ax,az,-GATE.x,az,0,L);parapet(k,GATE.x,az,bx,bz,0,L)}
    else if(i===7){const t=(st0.x-ax)*ux+(st0.z-az)*uz;for(const [a,b] of [[0,t-1.5],[t+1.5,l]]){parapet(k,ax+ux*a,az+uz*a,ax+ux*b,az+uz*b,0,L)}for(const s of [-1,1]){const x=ax+ux*(t+s*1.7),z=az+uz*(t+s*1.7);dark(k);k.box(x-.32,-.5,z-.32,x+.32,1.55,z+.32);pale(k);k.box(x-.42,1.55,z-.42,x+.42,1.75,z+.42);if(!L)k.lathe([[.3,1.75],[.36,1.95],[0,2.6]],8,{x,z})}}
    else parapet(k,ax,az,bx,bz,0,L);
    if(L<2){dark(k);k.box(bx-.4,-.6,bz-.4,bx+.4,1.5,bz+.4);pale(k);k.box(bx-.52,1.5,bz-.52,bx+.52,1.72,bz+.52);if(!L)k.lathe([[.34,1.72],[.4,1.95],[0,2.9]],8,{x:bx,z:bz})}}
  yield;
  // the gate: two piers, a pointed arch, a steep gable, and a stone in it
  const G=GATE,top=x=>8.6+(1-Math.min(1,Math.abs(x)/G.x))*5.2;
  for(const t of [0,PI]){k.push({z:G.z,yaw:t});pierced(k,-G.x,G.x,0,top,-G.d/2,[{c:0,a:G.a,s:-.02,p:7.4,r:5,d:G.d/2,back:null}],Math.min(1,L));
    if(L<2)for(const s of [-1,1])buttress(k,s*4.55,-G.d/2,1.5,0,[[4.2,.9],[8.2,.5]],L);
    if(L<2){pale(k);const o=.16;for(const s of [-1,1]){const P=[[s*(G.x+.3),8.0],[0,13.55],[0,14.35],[s*(G.x+.3),8.8]].map(p=>[p[0],p[1],-G.d/2-o]);if(s<0)P.reverse();k.quad(...P)}ice(k,1);if(!L){k.disc(0,0,0,0,3);k.push({y:10.3,z:-G.d/2-.05}).turn(0);const P=[];for(let i=0;i<14;i++){const a=-TAU*i/14;P.push([Math.cos(a)*.62,Math.sin(a)*.62,0])}k.poly(P,[0,0,-1]);pale(k);k.tube([...P,P[0]].map(p=>[p[0]*1.15,p[1]*1.15,-.05]),.13,{seg:5});k.pop()}}
    k.pop()}
  for(const s of [-1,1]){k.push({x:s*G.x,z:G.z,yaw:-s*PI/2});face(k,-G.d/2,G.d/2,0,8.6,0);k.pop();lead(k);const e=.35;const P=[[0,14.5],[s*(G.x+.35),8.6]];const q=[[P[0][0],P[0][1],G.z-G.d/2-e],[P[1][0],P[1][1],G.z-G.d/2-e],[P[1][0],P[1][1],G.z+G.d/2+e],[P[0][0],P[0][1],G.z+G.d/2+e]];if(s>0)q.reverse();k.quad(...q)}
  if(L<2)for(const s of [-1,1]){pinnacle(k,s*(G.x-.2),8.4,G.z,.62,2.4,3.6,L);banner(k,s*4.55,7.6,G.z-G.d/2-1.15,1.35,4.6,0,[.014,.021,.075],[.66,.66,.66],L)}
  yield;
}

/* ---------- the great tower ---------- */
function*tower(k,L){
  const cz=TOWER.z;
  if(L>1){
    for(const t of N4){k.push({z:cz,yaw:t});for(const [y0,y1,a] of [[-2,7,8.4],[7,27,7.7],[27,49,7.1],[49,72,6.5]])face(k,-a,a,y0,y1,-a);for(const c of [-2,2]){ice(k,.5);k.quad([c+.8,52,-6.6],[c-.8,52,-6.6],[c-.8,67,-6.6],[c+.8,67,-6.6])}
      // the corners' buttresses as one thin fin a side
      for(const s of [-1,1]){dark(k);k.quad([s*7.4+.9,-1,-9.9],[s*7.4-.9,-1,-9.9],[s*6.4-.5,70,-7],[s*6.4+.5,70,-7])}k.pop()}
    k.push({z:cz});pale(k);k.box(-7,72,-7,7,73.4,7,{faces:'nsewt'});for(const x of [-6.4,6.4])for(const z of [-6.4,6.4]){dark(k);k.cyl(x,70,z,1.1,1.1,7,4,{caps:false});spire(k,x,77,z,1.3,9,2,{seg:4})}
    dark(k);k.cyl(0,72,0,4.6,4.5,12.5,8,{caps:false});ice(k,.8);k.cyl(0,75,0,4.72,4.66,6.5,8,{caps:false});spire(k,0,84.5,0,4.9,25,2);k.pop();return}
  k.push({z:cz});
  // a battered plinth, then three stages, each a little narrower
  const St=[[6.6,26.4,7.6],[26.4,48.6,7.05],[48.6,71,6.5]];
  for(const t of N4){k.push({yaw:t});for(const [y0,y1,a0,a1] of [[-2,3.6,8.7,8.2],[3.6,4.3,8.36,8.36],[4.3,6,8.2,7.95]]){y1===4.3?pale(k):dark(k);k.quad([a0,y0,-a0],[-a0,y0,-a0],[-a1,y1,-a1],[a1,y1,-a1])}k.pop()}
  setoff(k,0,8.1,7.6,6,6.6);yield;
  for(const [f,t] of N4.entries()){k.push({yaw:t});
    const [A,B,C]=St.map(q=>q[2]);
    // first stage: over the portal a great round window, elsewhere three blind lancets with slits of light
    if(f===0)pierced(k,-A,A,St[0][0],St[0][1],-A,[{c:-4.4,a:.62,s:14.5,p:24.6,d:.7,back:'wall',slit:.2},{c:4.4,a:.62,s:14.5,p:24.6,d:.7,back:'wall',slit:.2}],L);
    else pierced(k,-A,A,St[0][0],St[0][1],-A,[-3,0,3].map((c,i)=>({c,a:.95,s:9.2,p:i===1?24.8:23.4,d:.7,back:'wall',slit:.24,slits:[12.4+i*1.6,19.6-i*.8]})),L);
    pierced(k,-B,B,St[1][0],St[1][1],-B,[-2.1,2.1].map((c,i)=>({c,a:1.25,s:29.2,p:46.6,d:.8,back:'wall',slit:.3,slits:[32.2+i*2,41.4+i*.6]})),L);
    // the chamber of the stones: tall open lights, and what is kept in there shining between the mullions
    pierced(k,-C,C,St[2][0],St[2][1],-C,[-2.15,2.15].map(c=>({c,a:1.3,s:51.6,p:67.6,d:1.1,back:'ice',glow:.8})),L);
    if(!L){for(const c of [-2.1,2.1]){pale(k);k.box(c-1.5,28.9,-B-.22,c+1.5,29.2,-B)}pale(k);k.box(-3.8,51.2,-C-.26,3.8,51.6,-C)}
    yield;
    for(const s of [-1,1])buttress(k,s*(A-.85),-A+.3,1.9,-1,[[9.5,2.2],[25.4,1.75],[36,1.75],[47.6,1.5],[59,1.35],[69.4,1.1]].map(([y,o],i)=>[y,o+(i>1?-.15*(i-1):0)]),L);
    k.pop();yield}
  setoff(k,0,7.72,7.05,26.4,27.3);setoff(k,0,7.17,6.5,48.6,49.5);
  // the rose over the portal
  k.push({y:19.4,z:-7.6});{const P=r=>{const o=[];for(let i=0;i<24;i++){const a=-TAU*i/24;o.push([Math.cos(a)*r,Math.sin(a)*r])}return o};ice(k,.6);k.poly(P(2.25).map(p=>[...p,-.06]),[0,0,-1]);
    if(!L){pale(k);const ring=(r,t,z)=>{const o=P(r).map(p=>[...p,z]);k.tube([...o,o[0]],t,{seg:6,caps:false})};ring(2.45,.26,-.1);ring(2.05,.09,-.16);ring(.62,.1,-.16);for(let i=0;i<8;i++){const a=TAU*i/8,c=Math.cos(a),s=Math.sin(a);k.tube([[c*.62,s*.62,-.16],[c*1.45,s*1.45,-.16]],.075,{seg:4,caps:false});
        const o=[];for(let j=0;j<=8;j++){const b=a+PI/8+(-PI/2+PI*j/8);o.push([Math.cos(a+PI/8)*1.5+Math.cos(b)*.52,Math.sin(a+PI/8)*1.5+Math.sin(b)*.52,-.16])}k.tube(o,.075,{seg:4,caps:false})}
      const h=P(2.95).map(p=>[...p,-.02]);k.tube([...h,h[0]],.12,{seg:4,caps:false})}}k.pop();
  yield;
  // the crown: a corbel table, a parapet, pinnacles at the corners and flyers to the lantern
  const c=6.5;for(const t of N4){k.push({yaw:t});pale(k);k.quad([c+.75,71.4,-c-.75],[-c-.75,71.4,-c-.75],[-c-.75,72.2,-c-.75],[c+.75,72.2,-c-.75]);k.quad([c,70.5,-c],[-c,70.5,-c],[-c-.75,71.4,-c-.75],[c+.75,71.4,-c-.75]);
    if(!L){dark(k);for(let i=0;i<13;i++){const x=-c+.5+i*(2*c-1)/12;k.box(x-.2,69.9,-c-.62,x+.2,71.1,-c,{faces:'nweb'})}}
    parapet(k,c+.45,-c-.45,-c-.45,-c-.45,72.2,L,{h:1.6});k.pop()}
  lead(k);k.quad([-7.2,72.25,7.2],[7.2,72.25,7.2],[7.2,72.25,-7.2],[-7.2,72.25,-7.2]);
  for(const x of [-1,1])for(const z of [-1,1]){pinnacle(k,x*6.5,66,z*6.5,1.2,12.4,9.6,L);
    if(!L){dark(k);const P=[];for(let i=0;i<=8;i++){const f=i/8,r=lerp(5.9*Math.SQRT2-.6,4.5,f);P.push([x*r*Math.SQRT1_2,lerp(76.4,81.6,Math.sin(f*PI/2)),z*r*Math.SQRT1_2])}k.tube(P,.27,{seg:4});pale(k);k.tube(P.map(p=>[p[0],p[1]+.32,p[2]]),.13,{seg:4})}}
  yield;
  // the lantern: eight tall lights under little gables, and the spire
  const R=4.55,ap=R*Math.cos(PI/8),hw=R*Math.sin(PI/8);
  for(let i=0;i<8;i++){k.push({yaw:TAU*i/8});pierced(k,-hw,hw,72.2,84.6,-ap,[{c:0,a:.82,s:74.6,p:82.6,d:.45,back:'ice',glow:1.7}],L);
    pale(k);k.box(-hw,84.2,-ap-.3,hw,84.8,-ap,{faces:'nwetb'});if(!L){const z=-ap-.12;for(const s of [-1,1]){const P=[[s*hw*.94,82.4],[0,86.6],[0,87.05],[s*hw*.94,82.85]].map(p=>[p[0],p[1],z-.12]);if(s<0)P.reverse();k.quad(...P)}dark(k);k.tri([hw*.9,84.6,z],[-hw*.9,84.6,z],[0,86.7,z]);lead(k);for(const s of [-1,1]){const P=[[s*hw*.94,82.8,z-.12],[0,87,z-.12],[0,87,z+1.9],[s*hw*.94,84.4,z+.6]];if(s>0)P.reverse();k.quad(...P)}}
    k.pop();const a=TAU*(i+.5)/8;pale(k);k.cyl(Math.cos(a)*R,72.2,Math.sin(a)*R,.26,.22,12.4,L?4:7,{caps:false});if(!L)spire(k,Math.cos(a)*R*1.03,84.6,Math.sin(a)*R*1.03,.36,3.1,1)}
  spire(k,0,84.8,0,4.75,24.4,L,{stone:true,fin:.62});
  if(!L){pale(k);for(const [y,r] of [[89.6,3.36],[90.7,3.17],[97.6,2.02],[98.5,1.88]]){const o=[];for(let j=0;j<=8;j++){const a=TAU*(j+.5)/8;o.push([Math.cos(a)*r,y,Math.sin(a)*r])}k.tube(o,.13,{seg:4,caps:false})}
    for(const t of N4){k.push({yaw:t});dark(k);k.box(-.55,88.6,-3.9,.55,90.4,-2.6,{faces:'nwe'});ice(k,.9);archPanel(k,0,88.9,-3.93,.6,1.4,5);lead(k);for(const s of [-1,1]){const P=[[s*.72,90.2,-4.05],[0,91.9,-4.05],[0,91.9,-2.3],[s*.72,90.2,-2.3]];if(s>0)P.reverse();k.quad(...P)}dark(k);k.tri([.6,90.4,-3.9],[-.6,90.4,-3.9],[0,91.8,-3.9]);k.pop()}}
  k.pop();yield;
  yield*portal(k,L);
}
// the great door, in five orders of dark and pale stone under a steep gable
function*portal(k,L){
  const P=PORTAL,n=L?4:10,z=P.z,top=x=>10.8+(1-Math.min(1,Math.abs(x)/P.hw))*5.6,F=P.floor;
  pierced(k,-P.hw,P.hw,-.5,top,z,[{c:0,a:P.a,s:-.5,p:9.6,r:5.4,d:.01,back:null,hood:false}],Math.min(L,1));
  for(const s of [-1,1]){k.push({x:s*P.hw,z,yaw:-s*PI/2});face(k,s<0?z-1:0,s<0?0:1-z,-.5,10.8,0);k.pop()}
  let o={a:P.a,s:4.2,p:9.6,f:F-1},y=z;const step=.36,deep=(P.door-z-.25)/5;
  for(let i=0;i<5;i++){const q={a:o.a-step*(L&&i>0?0:1)*(L?4.6:.92),s:4.2,p:o.p-(L?i?0:2.6:.56),f:F-1};if(L&&i)break;i&1?dark(k):pale(k);order(k,0,o,q,y+.02,L?deep*5:deep,n);
    // a slim shaft in each angle
    if(!L){(i&1?pale:dark)(k);for(const s of [-1,1]){k.cyl(s*(o.a-.1),F,y-.02,.1,.1,3.35,7,{caps:false});k.lathe([[.1,3.35],[.12,3.5],[.19,3.72],[.19,3.86],[.0,3.86]],7,{x:s*(o.a-.1),y:F-.0,z:y-.02});k.lathe([[.2,0],[.2,.12],[.12,.3]],7,{x:s*(o.a-.1),y:F,z:y-.02})}}
    o=q;y+=L?deep*5:deep}
  // the back wall: a stone tympanum with a single stone in it, and the two leaves, shut
  const D=P.door-.2,A=o.a+.1;dark(k,.85);const T=lancet(A,4.2,o.p+.1,n);k.poly([[A,4.95,D],[-A,4.95,D],...T.filter(q=>q[1]>4.96).map(q=>[q[0],q[1],D])],[0,0,-1]);
  pale(k);k.box(-A,4.72,D-.14,A,4.98,D+.05,{faces:'ntb'});
  k.mat(4,{color:DOOR,seed:.62,ao:.9});k.quad([A,F,D],[-A,F,D],[-A,4.75,D],[A,4.75,D]);
  if(!L){for(const s of [-1,1]){k.mat(4,{color:DOOR,seed:.3+s*.1});const x0=s<0?-A+.06:.03,x1=s<0?-.03:A-.06;for(let i=0;i<4;i++){const a=lerp(x0,x1,i/4)+.015,b=lerp(x0,x1,(i+1)/4)-.015;k.box(a,F+.03,D-.1,b,4.68,D,{faces:'nwe'})}
      iron(k);for(const yy of [1.25,2.55,3.9]){k.box(x0,F+yy-.09-.4,D-.14,x1,F+yy+.09-.4,D-.1,{faces:'ntbwe'});for(let i=0;i<5;i++)k.sphere(lerp(x0,x1,(i+.5)/5),F+yy-.4,D-.15,.055,.055,.04,{seg:6,rings:4});
          // the straps end in a curl
          const e=s<0?x1:x0,c=[];for(let i=0;i<=9;i++){const t=i/9*PI*1.5;c.push([e-s*0+(s<0?-1:1)*(.18+Math.sin(t)*.16),F+yy-.4+.14+(1-Math.cos(t))*.14,D-.13])}k.tube(c,.035,{seg:4})}
      const r=[];for(let i=0;i<=14;i++){const t=TAU*i/14;r.push([s*.34+Math.sin(t)*.15,F+1.12+Math.cos(t)*.15,D-.2])}k.tube(r,.028,{seg:5});k.sphere(s*.34,F+1.28,D-.16,.075,.075,.07,{seg:8,rings:6})}
    iron(k);k.box(-.05,F+.03,D-.15,.05,4.68,D-.08,{faces:'nwe'});
    // the tympanum: rays cut in the stone about the one that shines
    k.push({y:6.05,z:D-.03});pale(k,.85);for(let i=0;i<9;i++){const a=PI*i/8,c=Math.cos(a),s=Math.sin(a);k.tube([[c*.55,s*.55,0],[c*(.95+.1*(i%2)),s*(.95+.1*(i%2)),0]],.045,{seg:4})}ice(k,1.5);k.sphere(0,0,-.02,.36,.36,.16,{seg:16,rings:9});iron(k);const g=[];for(let i=0;i<=18;i++){const t=TAU*i/18;g.push([Math.cos(t)*.41,Math.sin(t)*.41,-.03])}k.tube(g,.05,{seg:5,caps:false});k.pop()}
  yield;
  // the gable, its roof, and the shafts that carry it
  lead(k);for(const s of [-1,1]){const e=s*(P.hw+.35),q=[[0,16.6,z-.3],[e,10.6,z-.3],[e,10.6,-2.6],[0,16.6,-2.6]];if(s>0)q.reverse();k.quad(...q)}
  if(L<2){pale(k);for(const s of [-1,1]){const q=[[s*(P.hw+.35),10.3],[0,16.3],[0,16.95],[s*(P.hw+.35),10.95]].map(p=>[p[0],p[1],z-.32]);if(s<0)q.reverse();k.quad(...q);
      if(!L){const a=[s*(P.hw+.35),10.95],b=[0,16.95];for(let i=1;i<6;i++){const f=i/6.2;k.sphere(lerp(a[0],b[0],f),lerp(a[1],b[1],f)+.14,z-.22,.2,.26,.2,{seg:6,rings:4})}}
      buttress(k,s*(P.hw-.35),z,1.1,-.5,[[5.2,1.0],[10.6,.6]],L);pinnacle(k,s*(P.hw-.35),10.4,z-.2,.5,1.9,3.2,L)}
    ice(k,.7);k.push({y:12.6,z:z-.03});const q=[];for(let i=0;i<12;i++){const a=-TAU*i/12;q.push([Math.cos(a)*.6,Math.sin(a)*.6,0])}k.poly(q,[0,0,-1]);pale(k);if(!L)k.tube([...q,q[0]].map(p=>[p[0]*1.14,p[1]*1.14,-.04]),.11,{seg:5,caps:false});k.pop();
    pale(k);k.lathe([[.2,0],[.12,.5],[.34,.9],[.12,1.3],[0,1.9]],L?4:8,{y:16.8,z:z-.1})}
  // four broad steps
  if(L<2){pale(k,.9);for(let i=0;i<4;i++)k.box(-4.1+i*.2,-.2,z-1.5+i*.37,4.1-i*.2,F*(i+1)/4,z+(L?.1:.1),{faces:'nwet'});dark(k,.9);k.quad([-P.a,F+.004,P.door],[P.a,F+.004,P.door],[P.a,F+.004,z],[-P.a,F+.004,z])}
}

/* ---------- the lower halls, the apse and the stair turret ---------- */
function*halls(k,L){
  for(const [n,H] of HALLS.entries()){const {x0,x1,z0,z1,eaves:E,ridge:R,bays}=H,cx=(x0+x1)/2,hw=(x1-x0)/2,len=z1-z0;
    if(L>1){for(const [t,x,w] of [[PI/2,x0,len],[-PI/2,x1,len]]){k.push({x,z:(z0+z1)/2,yaw:t});face(k,-w/2,w/2,-1,E,0);k.pop()}for(const [t,z] of [[0,z0],[PI,z1]]){k.push({x:cx,z,yaw:t});face(k,-hw,hw,-1,E,0);dark(k);k.tri([hw,E,0],[-hw,E,0],[0,R,0]);k.pop()}
      lead(k);k.quad([x0,E,z0],[x0,E,z1],[cx,R,z1],[cx,R,z0]);k.quad([x1,E,z1],[x1,E,z0],[cx,R,z0],[cx,R,z1]);continue}
    const bay=len/bays;
    // the long walls: a tall pair of lights to a bay, a buttress between
    for(const [t,x] of [[PI/2,x0],[-PI/2,x1]]){if(x===(n?x0:x1))continue;k.push({x,z:(z0+z1)/2,yaw:t});
      pierced(k,-len/2,len/2,-1,E,0,Array.from({length:bays},(_,i)=>({c:-len/2+(i+.5)*bay,a:n?.62:.85,s:n?2.4:2.8,p:E-(n?1.5:1.4),d:.55,back:'glass',glow:i%3===1?.15:.5})),L);
      for(let i=0;i<=bays;i++)buttress(k,clamp(-len/2+i*bay,-len/2+.5,len/2-.5),0,.95,-1,[[E*.5,.85],[E-.5,.5]],L);
      pale(k);k.box(-len/2,E-.3,-.28,len/2,E+.12,.05,{faces:'nweb'});k.pop();yield}
    // the gable ends: three lancets, the middle one taller, a little round light over them, a coped verge
    for(const [t,z] of [[0,z0],[PI,z1]]){k.push({x:cx,z,yaw:t});const s=(R-E+1.1)/hw,g=x=>R+1.1-Math.abs(x)*s;
      pierced(k,-hw,hw,-1,x=>g(x),0,(n?[-1.7,1.7]:[-2.5,0,2.5]).map(c=>({c,a:n?.6:.72,s:n?2.6:3.2,p:c?E+(n?.2:.6):E+3.4,d:.6,back:'glass',glow:.6})),L);
      dark(k);const e=.7;for(const q of [-1,1]){const P=[[q*hw,g(hw),0],[0,g(0),0],[0,g(0),e],[q*hw,g(hw),e]];if(q>0)P.reverse();pale(k);k.quad(...P.map(p=>[p[0]*1.03,p[1]+.02,p[2]-.12]));const Q=[[q*hw*1.03,g(hw)-.42],[0,g(0)-.42],[0,g(0)+.02],[q*hw*1.03,g(hw)+.02]].map(p=>[...p,-.12]);if(q<0)Q.reverse();k.quad(...Q);
        dark(k);const B=[[q*hw,g(hw)-1.2,e],[0,g(0)-1.2,e],[0,g(0),e],[q*hw,g(hw),e]];if(q>0)B.reverse();k.quad(...B);
        buttress(k,q*(hw-.5),0,1,-1,[[E*.55,.95],[E-.2,.55]],L);if(L<2)pinnacle(k,q*(hw-.3),E-.4,.35,.46,2.2,3,L)}
      ice(k,.5);const o=[];for(let i=0;i<10;i++){const a=-TAU*i/10;o.push([Math.cos(a)*.5,(n?E+3.2:E+6.6)+Math.sin(a)*.5,-.03])}k.poly(o,[0,0,-1]);if(!L){pale(k);k.tube([...o,o[0]],.1,{seg:4,caps:false});k.lathe([[.16,0],[.1,.5],[.3,.85],[.1,1.2],[0,1.8]],7,{y:g(0),z:.3})}k.pop();yield}
    // the roof, steep and leaded, with a crest and two rows of little lights
    lead(k);const o=.35,y=E-.1;for(const [a,b,c,d] of [[[x0-o,y,z0+.5],[x0-o,y,z1-.5],[cx,R,z1-.5],[cx,R,z0+.5]],[[x1+o,y,z1-.5],[x1+o,y,z0+.5],[cx,R,z0+.5],[cx,R,z1-.5]]])k.quad(a,b,c,d,{uv:[[0,0],[len,0],[len,R-E],[0,R-E]]});
    if(!L){k.tube([[cx,R+.05,z0+.6],[cx,R+.05,z1-.6]],.14,{seg:5});for(let z=z0+1.4;z<z1-1;z+=1.1)k.lathe([[.05,0],[.14,.22],[0,.55]],5,{x:cx,y:R+.12,z});
      const s=n?1:-1,wx=n?x1:x0;for(let i=0;i<bays-1;i++){const z=z0+(i+1)*bay,f=.34,X=lerp(wx,cx,f),Y=lerp(E,R,f);k.push({x:X-s*0,y:Y,z,yaw:-s*PI/2});dark(k);k.box(-.55,-.9,-.55,.55,.7,1.6,{faces:'nwe'});k.tri([.6,.7,-.55],[-.6,.7,-.55],[0,1.9,-.55]);k.mat(7,{color:[.03,.045,.07],y:.6});archPanel(k,0,-.35,-.58,.6,1.15,5);lead(k);for(const q of [-1,1]){const P=[[q*.75,.5,-.75],[0,2,-.75],[0,2,2],[q*.75,.5,1.2]];if(q>0)P.reverse();k.quad(...P)}k.pop()}}
    yield}
  // the apse behind the tower
  {const r=APSE.r,ap=r*Math.cos(PI/8),w=r*Math.sin(PI/8);k.push({z:APSE.z});for(let i=2;i<=6;i++){k.push({yaw:TAU*i/8});if(L>1)face(k,-w,w,-1,15,-ap);else{pierced(k,-w,w,-1,15,-ap,[{c:0,a:1.05,s:3.4,p:12.8,d:.6,back:'glass',glow:.55}],L);pale(k);k.box(-w,14.6,-ap-.3,w,15.1,-ap,{faces:'nweb'})}k.pop();
      if(L<2&&i<6){k.push({yaw:TAU*(i+.5)/8});buttress(k,0,-r+.35,1.1,-1,[[7,1.3],[14.2,.75]],L);k.pop()}yield}
    spire(k,0,15,0,r*.98,12,L,{fin:.4});k.pop()}
  // the stair turret
  {const T=TURRET,r=T.r,E=47.5,ap=r*Math.cos(PI/8),w=r*Math.sin(PI/8);k.push({x:T.x,z:T.z});for(let i=0;i<8;i++){k.push({yaw:TAU*i/8});const sl=[];if(L<2)for(let y=6+i*1.15;y<42;y+=9.2)sl.push(y);
      if(L>1)face(k,-w,w,-1,E,-ap);else{face(k,-w,w,-1,E-5.4,-ap);pierced(k,-w,w,E-5.4,E,-ap,[{c:0,a:.42,s:E-4.4,p:E-.9,d:.3,back:'ice',glow:.6,hood:false}],L);for(const y of sl){k.mat(7,{color:[.03,.045,.07],y:.7});k.quad([.13,y,-ap-.03],[-.13,y,-ap-.03],[-.13,y+1.5,-ap-.03],[.13,y+1.5,-ap-.03]);if(!L){pale(k);k.box(-.3,y-.2,-ap-.12,.3,y,-ap,{faces:'nwetb'});k.box(-.3,y+1.5,-ap-.12,.3,y+1.7,-ap,{faces:'nwetb'})}}}k.pop()}
    if(L<2){pale(k);for(const y of [E-5.6,E])k.lathe([[r,-.3],[r*1.12,0],[r*1.12,.25],[r,.4]],8,{y,arc:[PI/8,TAU+PI/8],smooth:false})}spire(k,0,E+.2,0,r*1.1,13,L,{fin:.34});k.pop()}
}

/* ---------- the bridge ---------- */
function*bridge(k,L,H,rise){
  const B=BRIDGE,W=B.w/2,yb=z=>-rise*(B.z1-z)/(B.z1-B.z0),low=-H-9,sp=-H+13.5,crown=z=>yb(z)-3.1;
  for(const s of [1,-1]){k.push({yaw:s*PI/2});   // facing -x, then +x
    const ops=B.arches.map(z=>({c:-s*z,a:B.a,s:low,p:crown(z),r:crown(z)-sp,d:s>0?B.w:.4,back:null,hood:false})).sort((a,b)=>a.c-b.c),x0=s>0?-B.z1:B.z0,x1=s>0?-B.z0:B.z1;
    if(L>1){for(const o of ops)o.d=B.w}
    // (the far face shares the near one's soffits)
    const top=x=>yb(-s*x)-.02;
    let x=x0;const n=L===2?2:L?5:14;
    for(const o of ops){const P=lancet(o.a,sp,o.p,n),l=o.c-o.a,r=o.c+o.a;face(k,x,l,low,[top(x),top(l)],-W);x=r;
      for(let i=0;i<P.length-1;i++){const a=o.c+P[i][0],b=o.c+P[i+1][0],m=Math.max(P[i][1],P[i+1][1]);dark(k);k.quad([b,P[i+1][1],-W],[a,P[i][1],-W],[a,m,-W],[b,m,-W],flat([b,P[i+1][1]],[a,P[i][1]],[a,m],[b,m]));face(k,a,b,m,[top(a),top(b)],-W)}
      if(s>0){dark(k,.72);k.quad([l,low,W],[l,low,-W],[l,sp,-W],[l,sp,W]);k.quad([r,low,-W],[r,low,W],[r,sp,W],[r,sp,-W]);for(let i=0;i<P.length-1;i++){const [a,b]=P[i],[c,e]=P[i+1];k.quad([o.c+a,b,W],[o.c+a,b,-W],[o.c+c,e,-W],[o.c+c,e,W])}
        // ribs under the vault, pale
        if(!L){pale(k,.8);for(const z of [-W+.25,0,W-.25])k.tube(P.map(q=>[o.c+q[0]*.985,q[1]-.12,z]),.24,{seg:4,caps:false})}}
      if(L<2){pale(k);order(k,o.c,{a:o.a+.62,s:sp,p:o.p+.95,f:sp-.6},{a:o.a+.004,s:sp,p:o.p-.004,f:sp-.6},-W-.12,.12,n);if(!L){dark(k);const q=lancet(o.a+.98,sp,o.p+1.5,n);k.tube(q.map(p=>[o.c+p[0],p[1],-W-.06]),.16,{seg:4,caps:false})}}
      yield}
    face(k,x,x1,low,[top(x),top(x1)],-W);
    // the course under the parapet on its corbels
    if(L<2){pale(k);const m=L?1:12;for(let i=0;i<m;i++){const a=lerp(x0,x1,i/m),b=lerp(x0,x1,(i+1)/m);k.quad([b,top(b)-.55,-W-.3],[a,top(a)-.55,-W-.3],[a,top(a)+.02,-W-.3],[b,top(b)+.02,-W-.3]);k.quad([b,top(b)-.95,-W],[a,top(a)-.95,-W],[a,top(a)-.55,-W-.3],[b,top(b)-.55,-W-.3]);k.quad([a,top(a)+.02,-W],[b,top(b)+.02,-W],[b,top(b)+.02,-W-.3],[a,top(a)+.02,-W-.3])}
      if(!L){dark(k);for(let a=x0+.6;a<x1;a+=1.3)k.box(a-.16,top(a)-1.35,-W-.26,a+.16,top(a)-.6,-W,{faces:'nweb'})}}
    // the piers: a cutwater to the springing, a pilaster over it to a pedestal at the parapet
    if(L<2)for(const z of B.piers){const c=-s*z,h=B.pier/2,t=yb(z);k.push({x:c,z:-W});const A=[[-h,0],[0,-2.9],[h,0]],y1=-H+8.6;
        for(const [a,b] of [[A[1],A[0]],[A[2],A[1]]]){const l=Math.hypot(a[0]-b[0],a[1]-b[1]);k.push({x:b[0],z:b[1],yaw:Math.atan2(-(a[1]-b[1]),a[0]-b[0])});face(k,0,l,low,y1,0);k.pop()}
        pale(k);k.tri([A[1][0],y1,A[1][1]],[A[0][0],y1,0],[0,y1+4.6,0]);k.tri([A[2][0],y1,0],[A[1][0],y1,A[1][1]],[0,y1+4.6,0]);
        buttress(k,0,0,2.5,y1-1,[[-14.5,1.5],[t-1.2,.95]],L);
        dark(k);k.box(-1,t-1.3,-.62,1,t+1.15,.3,{faces:'nwetb'});pale(k);k.box(-1.15,t+1.12,-.75,1.15,t+1.36,.5);if(!L){k.lathe([[.62,t+1.36],[.46,t+1.7],[.3,t+2.0],[.34,t+2.2],[0,t+3.3]],8,{z:-.1})}
        // a tall blind lancet on the pier's face either side of it would be lost: a shield of pale stone instead
        k.pop()}
    k.pop();yield}
  // the way over it
  k.mat(1,{color:[.20,.215,.245]});k.quad([-W,yb(B.z1),B.z1],[W,yb(B.z1),B.z1],[W,yb(B.z0),B.z0],[-W,yb(B.z0),B.z0]);
  const strip=(a,b,dy)=>k.quad([a,yb(B.z1)+dy,B.z1],[b,yb(B.z1)+dy,B.z1],[b,yb(B.z0)+dy,B.z0],[a,yb(B.z0)+dy,B.z0]);if(!L){pale(k,.95);for(const s of [-1,1]){strip(Math.min(s*2.5,s*2.9),Math.max(s*2.5,s*2.9),.015);strip(Math.min(s*1.75,s*2.1),Math.max(s*1.75,s*2.1),.015)}}
  if(L>1){dark(k);for(const s of [-1,1]){const x=s*W;for(const q of [-1,1]){const P=[[x,yb(B.z0),B.z0],[x,yb(B.z1),B.z1],[x,yb(B.z1)+1.15,B.z1],[x,yb(B.z0)+1.15,B.z0]];if(q>0)P.reverse();k.quad(...P)}}}
  else for(const s of [-1,1]){const E=[B.z0,...B.piers,B.z1];for(let i=0;i<E.length-1;i++){const a=E[i]+(i?1:0),b=E[i+1]-(i<E.length-2?1:0);s>0?parapet(k,s*(W-.2),a,s*(W-.2),b,0,L,{ya:yb(a),yb:yb(b)}):parapet(k,s*(W-.2),b,s*(W-.2),a,0,L,{ya:yb(b),yb:yb(a)});yield}}
  // the bridge head: the abutment, wing walls and two gate piers with the order's banners
  if(L<2)for(const s of [-1,1]){const y=-rise,c=s*(W+1),z=B.z0-.1;
    for(const t of N4){k.push({x:c,z,yaw:t});face(k,-1.1,1.1,y-4,y+7.4,-1.1);if(!L){pale(k);k.box(-1.28,y-.2,-1.28,1.28,y+.5,-1.1,{faces:'nwet'});pierced(k,-.7,.7,y+1.2,y+6.6,-1.13,[{c:0,a:.42,s:y+1.6,p:y+6.1,d:.2,back:'wall',hood:false}],0)}k.pop()}
    pale(k);k.box(c-1.4,y+7.4,z-1.4,c+1.4,y+7.8,z+1.4);k.box(c-1.2,y+7.8,z-1.2,c+1.2,y+8.1,z+1.2);lead(k);const q=[[-1.1,-1.1],[1.1,-1.1],[1.1,1.1],[-1.1,1.1]];for(let i=0;i<4;i++){const [a,b]=[q[i],q[(i+1)%4]];k.tri([c+b[0],y+8.1,z+b[1]],[c+a[0],y+8.1,z+a[1]],[c,y+11.2,z])}
    ice(k,1.4);k.sphere(c,y+11.6,z,.3,.42,.3,{seg:L?5:10,rings:L?4:7});if(!L){iron(k);for(let i=0;i<4;i++){const a=TAU*i/4;k.tube([[c+Math.cos(a)*.1,y+11,z+Math.sin(a)*.1],[c+Math.cos(a)*.36,y+11.5,z+Math.sin(a)*.36],[c+Math.cos(a)*.2,y+12,z+Math.sin(a)*.2]],.045,{seg:4})}}
    banner(k,c,y+6.7,z-1.35,1.5,4.7,0,[.014,.021,.075],[.66,.66,.66],L);
    const w0=s*(W+2.1),w1=s*17;for(const [a,b] of [[[w0,B.z0],[w1,B.z0-1]],[[w1,B.z0-1],[w1,B.z0-15]]])for(const f of [0]){const [p,r]=s>0?[a,b]:[b,a];dark(k);const len=Math.hypot(r[0]-p[0],r[1]-p[1]);k.push({x:p[0],z:p[1],yaw:Math.atan2(-(r[1]-p[1]),r[0]-p[0])});for(const [x0,x1,z0,q] of [[0,len,-.3,0],[0,len,.3,1]]){k.push(q?{x:len,yaw:PI}:{});face(k,x0,x1,y-7,y+.1,-.3,{plain:true});k.pop()}k.pop();parapet(k,p[0],p[1],r[0],r[1],y,L)}yield}
}

export const SERCIE_SECTIONS=['rock','bridge','halls','tower'];
export function*sercieSteps({lod=0,section,y=44.2,head=y-RISE}={}){
  const k=new Kit(),L=lod|0,on=s=>!section||section===s;k.mat(1,{seed:.41});
  if(on('rock')){yield*rock(k,L,y);yield*court(k,L)}
  if(on('bridge'))yield*bridge(k,L,y,y-head);
  if(on('halls'))yield*halls(k,L);
  if(on('tower'))yield*tower(k,L);
  return yield*k.buildSteps();
}
export const sercie=o=>drain(sercieSteps(o));sercie.steps=sercieSteps;
