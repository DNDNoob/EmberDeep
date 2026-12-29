// The painted glass and murals of the Celestion temples and the council chamber (docs/aritor.md "Temples"): what lies where on two canvases, and
// the drawing of them, piece by piece, while the city is being prepared (docs/procedural-art.md; nothing is shipped as a picture). material.js
// wraps the canvases in textures: material id STAINED draws the glass (day through it, a lamp behind it by night, its colors laid on the floor
// by roomlight.js), id MURAL the painted vaults and carved reliefs.
//   PANES[name] -> index      paneRect(i) / muralRect(name) -> [u0,v0,u1,v1]      paneFace(k,name,..)  muralUV(name,s,t) -> [u,v]
//   *paintGlass(canvas) / *paintMurals(canvas)   generators: a few milliseconds a step
// The seven Celestial Kings and Queens are the seven of the hymn ("Gado as his light. Tega as his strength. Kalon as his fury. Ari as his mercy.
// Vando as his foresight. Fraya as his freedom. Tomah as his promises."); Eloyan, their maker, has the round window. The figures stand as the
// statues in assets/aritor-monuments.js do. Koshid: only lines that are in Andrew's texts.
import {mulberry32} from '../lib/rng.js';
import {TAU,clamp} from '../lib/math.js';

export const STAINED=17,MURAL=18;
export const GODS7=['gado','tega','kalon','ari','vando','tomah','fraya'];
export const LANCET=1/3;   // width over height of a god's window
const S=2048,LW=341,LH=1023;
// the tall side lights of a god's own house: one pale window (painted once), each time in that god's color. A name 'light-<god>'
export const LIGHTS={gado:[1.12,0.74,0.26],tega:[0.24,0.48,1.1],kalon:[1.15,0.17,0.06],ari:[0.42,1.0,0.40],vando:[0.62,0.90,1.12],tomah:[0.70,0.42,1.12],fraya:[1.12,0.90,0.42]};
export const paneTint=name=>LIGHTS[name.slice(6)]||[1,1,1];
const PANE=[...GODS7.map((id,i)=>[id,(i%6)*LW,i<6?0:1024,LW,LH]),['eloyan',1024,1024,1024,1024],['tinted',342,1024,681,681],['plain',342,1706,228,342],['plain2',570,1706,228,342],...GODS7.map(id=>['light-'+id,798,1706,226,342])];
export const PANES=Object.fromEntries(PANE.map(([id],i)=>[id,i]));
const MURALS={vault:[0,0,2048,1024],dome:[0,1024,1024,1024],origin:[1024,1024,1024,400],notes:[1024,1424,512,400],hymn:[1024,1828,1024,72],hymn2:[1024,1902,1024,72],glory:[1024,1976,640,70],wing:[1536,1424,512,400]};
const rect=([x,y,w,h])=>[(x+1)/S,1-(y+h-1)/S,(x+w-1)/S,1-(y+1)/S];
export const paneRect=i=>rect(PANE[i].slice(1));
export const muralRect=name=>rect(MURALS[name]);
export const muralUV=(name,s,t)=>{const r=muralRect(name);return [r[0]+(r[2]-r[0])*clamp(s,0,1),r[1]+(r[3]-r[1])*clamp(t,0,1)]};
// the mean color of each pane (linear), for whoever is lit by it and cannot read the glass
export const PANE_MEAN=[[0.62,0.36,0.10],[0.10,0.22,0.50],[0.50,0.07,0.04],[0.14,0.40,0.16],[0.28,0.46,0.60],[0.30,0.12,0.46],[0.55,0.44,0.16],[0.55,0.38,0.22],[0.60,0.38,0.16],[0.45,0.36,0.20],[0.24,0.34,0.36],...GODS7.map(g=>LIGHTS[g].map(v=>v*0.52))];

// a pointed arch over a w x h opening centered at x 0, from y 0: [[x,y]..] going round; the drawing in the glass has the same outline
export function lancet(w,h,n=9){const r=w*0.92,cx=w/2-r,p=[[-w/2,0],[w/2,0]],top=Math.acos(-cx/r),sp=h-Math.sin(top)*r;for(let i=0;i<=n;i++){const a=top*i/n;p.push([cx+Math.cos(a)*r,sp+Math.sin(a)*r])}for(let i=n-1;i>=0;i--){const a=top*i/n;p.push([-cx-Math.cos(a)*r,sp+Math.sin(a)*r])}return p}
// lay a pane in a mesh: the arch (or, for the round ones, a disc) at (x,y,z), looking -z; flip: seen from the street. par: how bright
export function paneFace(k,name,x,y,z,w,h,{par=1,ao=k.ao,flip=false,shape='lancet'}={}){
  const [u0,v0,u1,v1]=paneRect(PANES[name]),pts=shape==='round'?Array.from({length:32},(_,i)=>[Math.cos(i/32*TAU)*w/2,h/2+Math.sin(i/32*TAU)*h/2]):shape==='box'?[[-w/2,0],[w/2,0],[w/2,h],[-w/2,h]]:lancet(w,h);
  k.win(null).mat(STAINED,{color:paneTint(name),y:par,ao});
  // (looking at the face from -z, +x is on the left: the drawing is turned so that it reads right from there)
  const P=pts.map(([a,b])=>[x+a,y+b,z]),s=flip?-1:1,uv=pts.map(([a,b])=>[u0+(u1-u0)*(0.5-s*a/w),v0+(v1-v0)*b/h]);
  k.poly(P,[0,0,-1],{uv});
  return k;
}
export function muralFace(k,name,x,y,z,w,h,{par=0,ao=k.ao,color=[1,1,1]}={}){
  const [u0,v0,u1,v1]=muralRect(name);k.win(null).mat(MURAL,{color,y:par,ao});
  k.quad([x+w/2,y,z],[x-w/2,y,z],[x-w/2,y+h,z],[x+w/2,y+h,z],{uv:[[u0,v0],[u1,v0],[u1,v1],[u0,v1]]});return k;
}

/* ================================================= the glass ================================================= */
const LEAD='#0b0a0c';
const hsl=(h,s,l)=>`hsl(${h} ${s}% ${l}%)`;
// a color pushed about: every piece of glass is its own melt
const melt=(R,[h,s,l],q=1)=>[h+(R()-0.5)*10*q,clamp(s+(R()-0.5)*12*q,0,100),clamp(l+(R()-0.5)*13*q,3,97)];
const C={ruby:[352,88,36],flame:[14,94,48],orange:[27,96,54],amber:[38,96,56],gold:[45,96,63],straw:[49,84,76],milk:[44,58,88],white:[205,45,93],ice:[196,72,77],sky:[203,80,58],cobalt:[219,88,38],night:[231,82,24],ink:[238,70,14],teal:[176,76,34],emerald:[148,78,31],leaf:[108,62,42],lime:[78,66,56],violet:[272,66,40],plum:[288,62,25],lilac:[268,60,71],rose:[338,64,64],earth:[26,58,30],umber:[20,55,18],steel:[212,18,62],iron:[218,16,34],skin:[26,62,74],skin2:[24,52,63],tan:[23,50,52]};

function glazier(g,R){
  const path=pts=>{if(typeof pts==='function'){g.beginPath();pts(g)}else{g.beginPath();pts.forEach(([x,y],i)=>i?g.lineTo(x,y):g.moveTo(x,y));g.closePath()}};
  // a closed curve through points (Catmull-Rom), for everything that is not straight
  const soft=(pts,open=false,t=0.5)=>g_=>{const n=pts.length,at=i=>open?pts[clamp(i,0,n-1)]:pts[(i+n)%n];g_.moveTo(...pts[0]);
    for(let i=0;i<(open?n-1:n);i++){const a=at(i-1),b=at(i),c=at(i+1),d=at(i+2);g_.bezierCurveTo(b[0]+(c[0]-a[0])*t/3,b[1]+(c[1]-a[1])*t/3,c[0]-(d[0]-b[0])*t/3,c[1]-(d[1]-b[1])*t/3,c[0],c[1])}if(!open)g_.closePath()};
  const Z={g,R,soft,path,lead:5,
    // one piece: its melt, a gradient of light across it, streaks and seeds in the glass, the paint on it, and the lead round it
    piece(shape,color,{lead=Z.lead,flat=false,glow=1,q=1,paint}={}){
      const c=melt(R,color,q);g.save();path(shape);g.fillStyle=hsl(...c);g.fill();g.clip();
      const m=g.getTransform();void m;
      if(!flat){const a=R()*TAU,d=140,x=Z.cx??0,y=Z.cy??0,q_=g.createLinearGradient(x+Math.cos(a)*d,y+Math.sin(a)*d,x-Math.cos(a)*d,y-Math.sin(a)*d);
        q_.addColorStop(0,hsl(c[0]+6,c[1],Math.min(97,c[2]+13*glow))+'');q_.addColorStop(1,hsl(c[0]-7,c[1],Math.max(2,c[2]-10)));g.globalAlpha=0.6;g.fillStyle=q_;g.fillRect(-3000,-3000,6000,6000);g.globalAlpha=1}
      paint?.(c);g.restore();
      if(lead){path(shape);g.lineJoin=g.lineCap='round';g.strokeStyle=LEAD;g.lineWidth=lead;g.stroke()}
      return Z},
    line(pts,w=Z.lead,color=LEAD,alpha=1){g.save();g.globalAlpha=alpha;g.beginPath();soft(pts,true)(g);g.lineCap=g.lineJoin='round';g.strokeStyle=color;g.lineWidth=w;g.stroke();g.restore();return Z},
    // a painted stroke that swells and thins, as the glass painter's brush makes it
    stroke(pts,w=3,alpha=0.75,color='#1c0d08'){g.save();g.globalAlpha=alpha;g.strokeStyle=color;g.lineCap='round';const n=16,P=[];g.beginPath();
      const at=t=>{const q=t*(pts.length-1),i=Math.min(pts.length-2,q|0),u=q-i,a=pts[Math.max(0,i-1)],b=pts[i],c=pts[i+1],d=pts[Math.min(pts.length-1,i+2)];return [0,1].map(j=>0.5*(2*b[j]+(c[j]-a[j])*u+(2*a[j]-5*b[j]+4*c[j]-d[j])*u*u+(3*b[j]-a[j]-3*c[j]+d[j])*u*u*u))};
      for(let i=0;i<=n;i++)P.push(at(i/n));for(let i=0;i<n;i++){g.beginPath();g.moveTo(...P[i]);g.lineTo(...P[i+1]);g.lineWidth=w*(0.25+0.95*Math.sin((i+0.5)/n*Math.PI));g.stroke()}g.restore();return Z},
    dot(x,y,r,c,ry=r,rot=0){g.fillStyle=c;g.beginPath();g.ellipse(x,y,r,ry,rot,0,TAU);g.fill();return Z},
    circle:(x,y,r,ry=r)=>g_=>{g_.moveTo(x+r,y);g_.ellipse(x,y,r,ry,0,0,TAU);g_.closePath()},
    wedge:(x,y,r0,r1,a,b)=>g_=>{g_.arc(x,y,r1,a,b);g_.arc(x,y,Math.max(0.01,r0),b,a,true);g_.closePath()},
  };
  return Z;
}

// where a figure's joints are, in heads from the crown of its head: x right, y down. A head is about an eighth of it
const ARM={down:[[1.12,2.55],[1.2,3.75]],up:[[1.5,1.62],[1.42,0.22]],over:[[1.3,0.62],[0.5,-0.62]],out:[[1.55,2.2],[1.98,1.25]],flame:[[1.42,2.35],[1.72,1.45]],open:[[1.36,2.55],[1.88,1.95]],fore:[[1.08,2.6],[0.28,2.72]],bowl:[[1.05,2.65],[0.34,2.62]],guard:[[1.2,2.55],[0.95,3.55]]};
const FIGS={
  gado:{robe:C.milk,trim:C.gold,cloak:C.flame,line:C.amber,hair:C.amber,cut:'short',beard:0.35,L:'down',R:'up',hold:{R:'sun'},crown:'rays',halo:[C.gold,C.straw]},
  tega:{bare:true,robe:C.cobalt,trim:C.steel,cloak:C.night,line:C.sky,hair:C.umber,cut:'short',beard:0.55,L:'over',R:'over',hold:{both:'rock'},halo:[C.sky,C.ice],ring:true},
  kalon:{war:true,robe:C.ruby,trim:C.iron,cloak:C.ruby,line:C.umber,hair:[14,48,15],cut:'long',beard:0.3,L:'flame',R:'up',hold:{L:'flame',R:'sword'},wound:true,halo:[C.ruby,C.flame]},
  ari:{fem:true,robe:C.emerald,trim:C.gold,cloak:C.sky,line:C.lime,hair:C.umber,cut:'long',L:'bowl',R:'bowl',hold:{both:'bowl'},wreath:true,halo:[C.leaf,C.lime]},
  vando:{fem:true,hood:true,robe:C.white,trim:C.ice,cloak:C.cobalt,line:C.ice,hair:C.steel,cut:'long',L:'fore',R:'open',hold:{L:'orb'},halo:[C.ice,C.white]},
  tomah:{robe:C.violet,trim:C.steel,cloak:C.plum,line:C.lilac,hair:C.steel,cut:'long',L:'open',R:'guard',hold:{L:'moon',R:'shield'},halo:[C.violet,C.lilac]},
  fraya:{fem:true,wings:true,robe:C.straw,trim:C.orange,cloak:C.rose,line:C.gold,hair:C.orange,cut:'loose',L:'out',R:'up',hold:{R:'bird'},halo:[C.straw,C.sky]},
};
const mirror=(pts,s)=>pts.map(([x,y])=>[x*s,y]);

function hand(Z,x,y,a,s,skin,o='open'){
  const {g}=Z;g.save();g.translate(x,y);g.rotate(a);g.scale(s,s);   // the hand points to -y, about 1 long
  Z.cx=0;Z.cy=0;
  const shape=o==='fist'?[[-0.3,0.1],[-0.36,-0.3],[-0.16,-0.56],[0.2,-0.54],[0.38,-0.26],[0.3,0.12]]:[[-0.24,0.14],[-0.33,-0.28],[-0.56,-0.5],[-0.5,-0.66],[-0.28,-0.52],[-0.25,-0.98],[-0.1,-1.02],[-0.03,-0.66],[0.02,-1.1],[0.16,-1.08],[0.16,-0.62],[0.27,-0.96],[0.39,-0.9],[0.33,-0.3],[0.24,0.14]];
  Z.piece(Z.soft(shape),skin,{lead:0.13,q:0.4});
  if(o==='fist')for(const q of [-0.14,0.02,0.18])Z.stroke([[q,-0.5],[q+0.02,-0.2]],0.06,0.7);else{for(const [a0,b0] of [[-0.03,-0.62],[0.16,-0.6]])Z.stroke([[a0,b0],[a0-0.02,-0.36]],0.06,0.7);Z.stroke([[-0.2,-0.1],[0.02,-0.22],[0.22,-0.14]],0.05,0.5)}
  g.restore();
}
function face(Z,o,skin){
  const f=o.fem;
  // neck, then the face itself: shade down one side, brow, eyes that look at you, a long nose, the mouth
  Z.piece(Z.soft([[-0.2,0.8],[-0.2,1.3],[-0.42,1.52],[0.42,1.52],[0.2,1.3],[0.2,0.8]]),C.skin2,{lead:0.05,q:0.3});
  const w=f?0.33:0.37,j=f?0.17:0.24;
  Z.piece(Z.soft([[0,0.02],[w*0.8,0.13],[w,0.46],[w*0.93,0.7],[j,0.95],[0,f?1.05:1.08],[-j,0.95],[-w*0.93,0.7],[-w,0.46],[-w*0.8,0.13]]),skin,{lead:0.05,q:0.3,paint(){
    const g=Z.g;g.globalAlpha=0.28;g.fillStyle='#7a2c12';g.beginPath();g.moveTo(0.05,0);g.quadraticCurveTo(w*0.55,0.5,j*0.6,1.1);g.lineTo(1,1.1);g.lineTo(1,0);g.fill();g.globalAlpha=0.2;g.fillStyle='#b43a1c';for(const s of [-1,1]){g.beginPath();g.ellipse(s*w*0.6,0.66,0.09,0.07,0,0,TAU);g.fill()}g.globalAlpha=1}});
  for(const s of [-1,1]){
    Z.stroke([[s*0.075,0.405],[s*0.17,0.355],[s*(w-0.055),0.42]],f?0.035:0.055,0.95);
    const g=Z.g;g.fillStyle='#fbf3df';g.beginPath();g.moveTo(s*0.065,0.5);g.quadraticCurveTo(s*0.15,0.43,s*0.255,0.505);g.quadraticCurveTo(s*0.15,0.56,s*0.065,0.5);g.fill();
    Z.dot(s*0.157,0.495,0.043,'#1a0d0a');Z.dot(s*0.17,0.48,0.012,'#fff');Z.stroke([[s*0.05,0.505],[s*0.15,0.44],[s*0.275,0.51]],0.034,1);Z.stroke([[s*0.09,0.55],[s*0.16,0.565],[s*0.23,0.545]],0.015,0.7)}
  Z.stroke([[0.045,0.42],[0.04,0.58],[0.075,0.68],[0.0,0.705],[-0.055,0.68]],0.028,0.8);
  Z.stroke([[-0.12,0.81],[-0.04,0.795],[0,0.806],[0.04,0.795],[0.12,0.81]],0.034,0.95,f?'#8a1f1a':'#3a120c');Z.stroke([[-0.07,0.85],[0,0.865],[0.07,0.85]],0.02,0.55);
}
function hairOf(Z,o,back){
  const c=o.hair,L=o.cut==='long'||o.cut==='loose';
  if(back){
    if(L){const w=o.cut==='loose'?1.15:0.66,h=o.cut==='loose'?2.5:1.95,s0=o.cut==='loose'?0.55:0;
      Z.piece(Z.soft([[0,-0.14],[0.45,0.05],[0.56,0.6],[0.5+s0*0.4,1.3],[w,h-0.4],[w*0.72+s0*0.5,h],[0.3,1.7],[-0.3,1.7],[-w*0.72,h],[-w,h-0.4],[-0.5,1.3],[-0.56,0.6],[-0.45,0.05]]),c,{lead:0.05,paint(){for(let i=0;i<13;i++){const s=(i-6)/6;Z.stroke([[s*0.25,-0.05],[s*0.56,0.6],[s*(0.52+s0*0.2),1.3],[s*w*0.92,h-0.1]],0.035,0.55)}}})}
    else Z.piece(Z.soft([[0,-0.13],[0.4,0.02],[0.48,0.42],[0.38,0.82],[-0.38,0.82],[-0.48,0.42],[-0.4,0.02]]),c,{lead:0.05});
    return}
  // the front of it: a parting and locks down both sides of the brow
  const front=L||o.fem?[[0,-0.14],[0.34,-0.04],[0.47,0.3],[0.45,0.74],[0.35,0.62],[0.33,0.32],[0.05,0.13],[-0.05,0.13],[-0.33,0.32],[-0.35,0.62],[-0.45,0.74],[-0.47,0.3],[-0.34,-0.04]]:[[0,-0.15],[0.33,-0.06],[0.45,0.24],[0.41,0.56],[0.33,0.4],[0.29,0.24],[0.12,0.19],[-0.06,0.24],[-0.29,0.24],[-0.33,0.4],[-0.41,0.56],[-0.45,0.24],[-0.33,-0.06]];
  Z.piece(Z.soft(front),c,{lead:0.045,paint(){for(const s of [-1,1])for(let i=0;i<5;i++)Z.stroke([[s*0.02,-0.12+i*0.02],[s*(0.2+i*0.03),0.02+i*0.05],[s*(0.38-i*0.01),0.28+i*0.09]],0.028,0.6)}});
  if(o.beard){const b=o.beard;Z.piece(Z.soft([[-0.34,0.6],[-0.24,0.76],[-0.1,0.745],[0,0.77],[0.1,0.745],[0.24,0.76],[0.34,0.6],[0.33,0.95],[0.2,1.08+b*0.7],[0,1.12+b],[-0.2,1.08+b*0.7],[-0.33,0.95]]),c,{lead:0.045,paint(){for(let i=-3;i<=3;i++)Z.stroke([[i*0.09,0.86],[i*0.085,1.05],[i*0.035,1.08+b*0.85]],0.03,0.6)}});Z.stroke([[-0.1,0.835],[0,0.82],[0.1,0.835]],0.035,1,'#4a1410')}
}
// a sleeve: a tapering run of cloth from the shoulder over the elbow to a wide mouth, folds across it; or the bare arm
function arm(Z,o,side,pose,skin){
  const s=side==='L'?-1:1,[[ex,ey],[hx,hy]]=ARM[pose],sh=[s*0.78,1.72],el=[s*ex,ey],hd=[(pose==='fore'||pose==='bowl'||pose==='over'?s:s)*hx,hy],n=(a,b,w)=>{const dx=b[0]-a[0],dy=b[1]-a[1],l=Math.hypot(dx,dy)||1;return [-dy/l*w,dx/l*w]};
  const n1=n(sh,el,1),n2=n(el,hd,1),nm=[(n1[0]+n2[0])/2,(n1[1]+n2[1])/2],bare=o.bare||o.war,W=bare?[0.27,0.23,0.13]:[0.36,0.34,0.42],wr=bare?0.97:0.9,wx=el[0]+(hd[0]-el[0])*wr,wy=el[1]+(hd[1]-el[1])*wr;
  const P=(p,q,w)=>[p[0]+q[0]*w,p[1]+q[1]*w],a=Math.atan2(hd[0]-el[0],-(hd[1]-el[1]));Z.cx=el[0];Z.cy=el[1];
  if(!bare){   // the forearm shows in the sleeve's mouth
    Z.piece([P([wx,wy],n2,0.12),P(hd,n2,0.09),P(hd,n2,-0.09),P([wx,wy],n2,-0.12)],skin,{lead:0.045,q:0.3})}
  const drop=!bare&&hy<ey?0.32:0;   // cloth hangs from a raised arm
  const shape=[P(sh,n1,W[0]),P(el,nm,W[1]),P([wx,wy],n2,W[2]*0.8),P([wx,wy],n2,-W[2]*0.8),[el[0]-nm[0]*(W[1]+drop*0.6),el[1]-nm[1]*(W[1])+drop*0.5],P(sh,n1,-W[0]*1.15)];
  Z.piece(Z.soft(shape,false,0.42),bare?skin:o.robe,{lead:0.05,q:bare?0.3:1,paint(){if(bare){Z.stroke([P(sh,n1,-0.05),P(el,nm,0.06),P([wx,wy],n2,0.02)],0.05,0.45);Z.stroke([P(sh,n1,0.12),P([(sh[0]+el[0])/2,(sh[1]+el[1])/2],n1,0.16),P(el,nm,0.1)],0.04,0.4)}
    else for(let i=0;i<4;i++){const t=0.15+i*0.24;const p=[sh[0]+(el[0]-sh[0])*t,sh[1]+(el[1]-sh[1])*t],q=[el[0]+(wx-el[0])*t,el[1]+(wy-el[1])*t];Z.stroke([P(p,n1,0.26),P(p,n1,-0.05),[p[0]-n1[0]*0.2+0.06*s,p[1]+0.16]],0.045,0.5);Z.stroke([P(q,n2,0.26),P(q,n2,0),[q[0]-n2[0]*0.28,q[1]-n2[1]*0.28+0.05]],0.045,0.5)}}});
  if(bare){const c=[el[0]+(wx-el[0])*0.62,el[1]+(wy-el[1])*0.62],d=[el[0]+(wx-el[0])*0.86,el[1]+(wy-el[1])*0.86];Z.piece([P(c,n2,0.18),P(d,n2,0.15),P(d,n2,-0.15),P(c,n2,-0.18)],o.war?C.steel:C.gold,{lead:0.045})}
  else{const c=[wx-(wx-el[0])*0.12,wy-(wy-el[1])*0.12];Z.piece([P(c,n2,0.37),P([wx,wy],n2,0.35),P([wx,wy],n2,-0.35),P(c,n2,-0.37)],o.trim,{lead:0.045})}
  return {hd,a,s};
}
const HOLD={
  sun(Z,x,y){for(let i=0;i<16;i++){const a=i/16*TAU,b=(i+1)/16*TAU,m=(a+b)/2,r=i&1?0.72:1.02;Z.piece([[x+Math.cos(a)*0.4,y+Math.sin(a)*0.4],[x+Math.cos(m)*r,y+Math.sin(m)*r],[x+Math.cos(b)*0.4,y+Math.sin(b)*0.4]],i&1?C.orange:C.gold,{lead:0.045})}Z.piece(Z.circle(x,y,0.42),C.straw,{lead:0.06});for(const [r,al] of [[0.3,0.5],[0.18,0.4]])Z.stroke(Array.from({length:9},(_,i)=>[x+Math.cos(i/8*TAU)*r,y+Math.sin(i/8*TAU)*r]),0.03,al,'#b4600c')},
  moon(Z,x,y){const r=0.52;Z.piece(Z.circle(x,y,r),C.plum,{lead:0.06});Z.piece(g=>{g.arc(x,y,r,0.6,TAU-1.0+0.0);g.arc(x+0.22,y-0.06,r*0.72,-1.25,0.95,true);g.closePath()},C.lilac,{lead:0.05,paint(){for(const [a,b,c] of [[-0.3,-0.12,0.07],[-0.26,0.2,0.1],[-0.05,0.38,0.06]])Z.dot(x+a,y+b,c,'rgba(60,20,90,0.35)')}})},
  orb(Z,x,y){for(let i=0;i<10;i++){const a=i/10*TAU;Z.piece([[x+Math.cos(a-0.16)*0.4,y+Math.sin(a-0.16)*0.4],[x+Math.cos(a)*0.86,y+Math.sin(a)*0.86],[x+Math.cos(a+0.16)*0.4,y+Math.sin(a+0.16)*0.4]],i&1?C.white:C.ice,{lead:0.04})}Z.piece(Z.circle(x,y,0.42),C.white,{lead:0.06,paint(){const g=Z.g,q=g.createRadialGradient(x-0.1,y-0.12,0.02,x,y,0.42);q.addColorStop(0,'#ffffff');q.addColorStop(0.5,'#bfeaff');q.addColorStop(1,'#3f8fd8');g.fillStyle=q;g.fillRect(x-1,y-1,2,2);
      // an eye in it, for what she sees
      Z.stroke([[x-0.26,y],[x,y-0.17],[x+0.26,y]],0.04,0.8,'#0d2a5c');Z.stroke([[x-0.26,y],[x,y+0.15],[x+0.26,y]],0.04,0.8,'#0d2a5c');Z.dot(x,y-0.005,0.085,'#123a86')}})},
  rock(Z){Z.cx=0;Z.cy=-1;const P=[[-1.12,-0.72],[-0.98,-1.25],[-0.5,-1.62],[0.2,-1.68],[0.85,-1.4],[1.1,-0.86],[0.66,-0.55],[0,-0.6],[-0.62,-0.52]],m=[-0.05,-1.08];P.forEach((p,i)=>Z.piece([p,P[(i+1)%P.length],m],[C.steel,C.iron,[208,26,46]][i%3],{lead:0.05}));Z.stroke([[-0.7,-1.1],[-0.4,-1.25],[-0.2,-1.0]],0.04,0.6)},
  bowl(Z){Z.cx=0;Z.cy=2.6;
    // the heart of life over the water, and the water running from the rim
    for(let i=0;i<9;i++){const a=-Math.PI+i/8*Math.PI;Z.piece([[Math.cos(a-0.12)*0.3,2.0+Math.sin(a-0.12)*0.3],[Math.cos(a)*(i&1?0.62:0.8),2.0+Math.sin(a)*(i&1?0.62:0.8)],[Math.cos(a+0.12)*0.3,2.0+Math.sin(a+0.12)*0.3]],i&1?C.lime:C.straw,{lead:0.035})}
    Z.piece(Z.soft([[0,2.36],[-0.32,2.05],[-0.28,1.8],[-0.1,1.76],[0,1.88],[0.1,1.76],[0.28,1.8],[0.32,2.05]]),C.rose,{lead:0.05});
    for(const s of [-1,1])Z.piece(Z.soft([[s*0.5,2.5],[s*0.68,2.7],[s*0.6,3.6],[s*0.7,4.5],[s*0.56,4.5],[s*0.46,3.6],[s*0.5,2.8]]),C.ice,{lead:0.04});
    Z.piece(Z.soft([[-0.66,2.42],[0,2.32],[0.66,2.42],[0,2.52]]),C.sky,{lead:0.05});Z.piece(Z.soft([[-0.68,2.44],[0,2.54],[0.68,2.44],[0.42,2.92],[0,3.02],[-0.42,2.92]]),C.gold,{lead:0.055,paint(){Z.stroke([[-0.5,2.66],[0,2.76],[0.5,2.66]],0.04,0.6)}})},
  flame(Z,x,y){for(const [q,h,w,c] of [[-0.24,0.8,0.2,C.ruby],[0.26,0.72,0.2,C.ruby],[0,1.25,0.3,C.flame],[-0.02,0.78,0.17,C.gold]])Z.piece(Z.soft([[x+q-w,y-0.05],[x+q-w*0.9,y-h*0.42],[x+q+w*0.25,y-h*0.66],[x+q+w*0.1,y-h],[x+q+w*0.9,y-h*0.5],[x+q+w,y-0.05],[x+q,y+0.08]]),c,{lead:0.045})},
  sword(Z,x,y){Z.piece([[x-0.1,y-0.3],[x-0.085,y-2.0],[x,y-2.25],[x+0.085,y-2.0],[x+0.1,y-0.3]],C.steel,{lead:0.05,paint(){Z.line([[x,y-0.3],[x,y-2.1]],0.03,'#20242c',0.8)}});Z.piece([[x-0.42,y-0.36],[x+0.42,y-0.36],[x+0.36,y-0.2],[x-0.36,y-0.2]],C.gold,{lead:0.05});Z.piece(Z.circle(x,y+0.45,0.11),C.ruby,{lead:0.05})},
  shield(Z,x,y){Z.cx=x;Z.cy=y;Z.piece(Z.circle(x,y+0.75,0.98),C.steel,{lead:0.06});for(let i=0;i<8;i++){const a=i/8*TAU;Z.piece(Z.wedge(x,y+0.75,0.3,0.8,a,a+TAU/8),i&1?C.violet:C.lilac,{lead:0.045})}Z.piece(Z.circle(x,y+0.75,0.3),C.milk,{lead:0.05});
    // the promise: two rings that hold each other
    for(const q of [-0.085,0.085])Z.stroke(Array.from({length:9},(_,i)=>[x+q+Math.cos(i/8*TAU)*0.13,y+0.75+Math.sin(i/8*TAU)*0.13]),0.04,0.95,'#3a1660')},
  bird(Z,x,y){for(const s of [-1,1])for(let i=0;i<3;i++)Z.piece(Z.soft([[x,y-0.25],[x+s*(0.3+i*0.22),y-0.85+i*0.16],[x+s*(0.78+i*0.06),y-1.0+i*0.3],[x+s*0.36,y-0.3+i*0.05]]),i&1?C.ice:C.white,{lead:0.04});Z.piece(Z.soft([[x-0.12,y-0.62],[x+0.12,y-0.62],[x+0.17,y-0.25],[x+0.2,y+0.16],[x-0.2,y+0.16],[x-0.17,y-0.25]]),C.white,{lead:0.045});Z.piece([[x-0.03,y-0.68],[x+0.2,y-0.6],[x+0.02,y-0.53]],C.orange,{lead:0.035});Z.dot(x-0.01,y-0.6,0.025,'#111')},
};
function*figure(Z,id){
  const o=FIGS[id],skin=id==='kalon'?C.tan:id==='tega'?C.skin2:C.skin;Z.lead=0.05;
  // wings first, then the cloak behind everything
  if(o.wings)for(const s of [-1,1]){for(let row=2;row>=0;row--){const n=8-row;for(let i=n-1;i>=0;i--){const t=(i+0.5)/n,rx=s*(0.45+t*(1.15-row*0.1)),ry=1.75-Math.sin(t*2.2)*0.95+row*0.34,len=(2.5-row*0.72)*(0.45+0.75*Math.sin(t*2.3+0.3)),a=s*(0.18+t*0.75),dx=Math.sin(a),dy=Math.cos(a),w=0.17;Z.cx=rx;Z.cy=ry;
    Z.piece(Z.soft([[rx-dy*w,ry+dx*w],[rx+dx*len*0.55-dy*w*1.1,ry+dy*len*0.55+dx*w],[rx+dx*len,ry+dy*len],[rx+dx*len*0.55+dy*w*1.1,ry+dy*len*0.55-dx*w],[rx+dy*w,ry-dx*w]]),[C.white,C.ice,C.straw][row],{lead:0.04,paint(){Z.stroke([[rx,ry],[rx+dx*len*0.9,ry+dy*len*0.9]],0.035,0.45,'#2a4a78')}})}yield}}
  Z.cx=0;Z.cy=4;
  if(o.cloak)for(const s of [-1,1]){const w=[[0.2,1.45],[0.95,1.62],[1.3,2.9],[1.42,4.6],[1.75,6.4],[1.82,7.55],[1.25,7.75],[0.9,6.2],[0.5,3.6]].map(([x,y])=>[x*s,y]);
    Z.piece(Z.soft(w),o.cloak,{paint(){for(let i=0;i<5;i++)Z.stroke([[s*(0.75+i*0.09),1.9+i*0.2],[s*(0.85+i*0.13),4],[s*(1.0+i*0.19),7.5]],0.08,0.5)}});
    Z.piece(Z.soft([[1.36,7.1],[1.8,6.95],[1.86,7.5],[1.28,7.72]].map(([x,y])=>[x*s,y]),false,0.3),o.trim,{lead:0.045})}
  yield;
  hairOf(Z,o,true);
  // feet
  for(const s of [-1,1])Z.piece(Z.soft([[s*0.16,7.45],[s*0.56,7.4],[s*0.72,7.88],[s*0.42,8.02],[s*0.14,7.92]]),skin,{lead:0.045,paint(){for(let i=0;i<4;i++)Z.stroke([[s*(0.3+i*0.1),7.98],[s*(0.29+i*0.09),7.86]],0.025,0.8)}});
  // the skirt in long gores, each its own glass, over the feet
  const wA=o.fem?0.42:0.5,hip=o.fem?0.68:0.62,hem=o.war?0.95:1.2,yH=o.war?5.3:7.62,top=o.bare||o.war?3.1:3.05,nG=7;
  if(o.war){for(const s of [-1,1]){Z.piece(Z.soft([[s*0.1,5.0],[s*0.66,5.0],[s*0.56,6.2],[s*0.52,7.5],[s*0.2,7.5],[s*0.16,6.2]],false,0.4),C.iron,{paint(){Z.stroke([[s*0.36,5.4],[s*0.38,6.2],[s*0.35,7.3]],0.05,0.6)}});Z.piece(Z.circle(s*0.38,6.15,0.26),C.steel);}}
  for(let i=0;i<nG;i++){const a=i/nG*2-1,b=(i+1)/nG*2-1,q=t=>Math.sign(t)*Math.pow(Math.abs(t),0.9),wob=0.1*Math.sin(i*2.1+id.length);Z.cx=a*hem;Z.cy=5+wob*8;
    Z.piece(Z.soft([[q(a)*wA,top],[q(b)*wA,top],[q(b)*hip,top+0.95],[q(b)*hem*0.92,yH-0.6],[q(b)*hem,yH],[(q(a)+q(b))/2*hem,yH+0.12],[q(a)*hem,yH],[q(a)*hem*0.92,yH-0.6],[q(a)*hip,top+0.95]],false,0.28),i%3===1&&!o.war?o.line:o.robe,{paint(){const m=(a+b)/2;for(const e of [-0.06,0.05])Z.stroke([[m*wA+e,top+0.1],[m*hip+e,top+1.2],[(m+e)*hem*0.95,yH-0.2]],0.06,0.42)}})}
  yield;
  if(!o.war)for(let i=0;i<nG;i++){const a=i/nG*2-1,b=(i+1)/nG*2-1;Z.piece([[a*hem*1.0,yH-0.42],[b*hem*1.0,yH-0.42],[b*hem*1.04,yH-0.06],[a*hem*1.04,yH-0.06]],o.trim,{lead:0.045,paint(){Z.dot((a+b)/2*hem,yH-0.24,0.055,'rgba(40,10,0,0.55)')}})}
  // the body
  const sh=o.fem?0.74:0.92,chest=[[0,1.42],[sh*0.7,1.45],[sh,1.7],[sh*0.86,2.3],[wA,3.1],[0,3.2],[-wA,3.1],[-sh*0.86,2.3],[-sh,1.7],[-sh*0.7,1.45]];Z.cx=0;Z.cy=2.2;
  if(o.bare)Z.piece(Z.soft(chest,false,0.42),skin,{q:0.3,paint(){for(const s of [-1,1]){Z.stroke([[s*0.04,1.72],[s*0.08,2.12],[s*0.42,2.22],[s*0.7,2.0]],0.06,0.6);Z.stroke([[s*0.06,1.6],[s*0.4,1.52],[s*0.72,1.62]],0.05,0.55);Z.dot(s*0.4,2.02,0.035,'rgba(90,30,16,0.8)');for(let i=0;i<3;i++)Z.stroke([[s*0.05,2.42+i*0.2],[s*0.17,2.46+i*0.2],[s*0.25,2.4+i*0.2]],0.04,0.5);Z.stroke([[s*0.62,2.2],[s*0.46,2.7],[s*0.4,3.05]],0.05,0.45)}Z.stroke([[0,1.66],[0.01,2.4],[0,3.02]],0.05,0.55)}});
  else if(o.war){Z.piece(Z.soft(chest,false,0.42),C.iron,{paint(){for(const s of [-1,1]){Z.stroke([[s*0.04,2.16],[s*0.42,2.2],[s*0.72,1.9]],0.07,0.8);for(let i=0;i<3;i++)Z.stroke([[s*0.04,2.42+i*0.21],[s*0.3,2.45+i*0.21],[s*0.5,2.36+i*0.21]],0.05,0.7)}Z.stroke([[0,1.6],[0,3.1]],0.05,0.8)}});
    for(const s of [-1,1])for(let i=2;i>=0;i--)Z.piece(Z.soft([[s*0.5,1.48+i*0.16],[s*0.98,1.42+i*0.17],[s*(1.2+i*0.02),1.74+i*0.2],[s*0.84,1.84+i*0.17]]),i&1?C.ruby:C.steel,{lead:0.045});
    // where Tega struck him
    if(o.wound){Z.piece([[-0.62,2.2],[-0.24,2.62],[-0.44,2.6],[-0.3,2.95],[-0.62,2.62],[-0.5,2.6]],C.orange,{lead:0.045});}}
  else{Z.piece(Z.soft(chest,false,0.42),o.robe,{paint(){for(const s of [-1,1])for(let i=0;i<4;i++)Z.stroke([[s*(0.66-i*0.13),1.56],[s*(0.44-i*0.08),2.2],[s*(0.1+i*0.07),3.0]],0.06,0.45)}});
    // the stole, down over the shoulders to the girdle
    for(const s of [-1,1])Z.piece(Z.soft([[s*0.3,1.4],[s*0.55,1.46],[s*0.34,2.3],[s*0.16,3.1],[0,3.1],[s*0.02,2.4]],false,0.35),o.trim,{lead:0.045,paint(){for(let i=0;i<4;i++)Z.dot(s*(0.36-i*0.075),1.72+i*0.36,0.05,'rgba(50,16,0,0.6)')}})}
  Z.piece([[-wA-0.04,2.98],[wA+0.04,2.98],[wA+0.08,3.28],[-wA-0.08,3.28]],o.war?C.gold:o.trim,{lead:0.05});Z.piece(Z.circle(0,3.13,0.17),o.halo[0],{lead:0.05});
  if(!o.war&&!o.bare){Z.piece(Z.soft([[-0.12,3.28],[0.12,3.28],[0.17,4.6],[0.2,6.4],[-0.2,6.4],[-0.17,4.6]],false,0.2),o.trim,{lead:0.045,paint(){for(let i=0;i<6;i++)Z.stroke([[-0.12,3.6+i*0.46],[0,3.74+i*0.46],[0.12,3.6+i*0.46]],0.045,0.6)}})}
  yield;
  // arms that pass behind the head go first
  const doArm=side=>{const pose=o[side],q=arm(Z,o,side,pose,skin),h=o.hold?.[side];Z.cx=q.hd[0];Z.cy=q.hd[1];
    if(h==='sword')HOLD.sword(Z,q.hd[0],q.hd[1]);
    if(h==='shield')HOLD.shield(Z,q.hd[0]+0.1,q.hd[1]);
    hand(Z,q.hd[0],q.hd[1],pose==='fore'||pose==='bowl'?-q.s*1.2:q.a,0.36,skin,h==='sword'||h==='shield'?'fist':'open');
    if(h&&h!=='sword'&&h!=='shield')HOLD[h](Z,q.hd[0]+(h==='orb'?0.3:0),q.hd[1]-(h==='flame'?0.25:h==='sun'?0.95:h==='moon'?0.85:h==='bird'?0.42:0.62))};
  const high=p=>p==='over'||p==='up';
  for(const side of ['L','R'])if(high(o[side]))doArm(side);
  if(o.hold?.both==='rock')HOLD.rock(Z);
  yield;
  if(o.hood)Z.piece(Z.soft([[0,-0.3],[0.5,-0.08],[0.68,0.5],[0.72,1.2],[1.0,1.62],[0.5,1.75],[0,1.62],[-0.5,1.75],[-1.0,1.62],[-0.72,1.2],[-0.68,0.5],[-0.5,-0.08]]),o.cloak,{paint(){for(const s of [-1,1])for(let i=0;i<3;i++)Z.stroke([[s*(0.1+i*0.12),-0.2+i*0.05],[s*(0.52+i*0.04),0.5],[s*(0.5+i*0.14),1.55]],0.06,0.5)}});
  face(Z,o,skin);hairOf(Z,o,false);
  if(o.hood)Z.piece(g=>{Z.soft([[0,-0.22],[0.42,-0.04],[0.54,0.5],[0.5,1.1],[0.62,1.5],[0.47,1.42],[0.4,1.0],[0.42,0.5],[0.3,0.08],[0,-0.08],[-0.3,0.08],[-0.42,0.5],[-0.4,1.0],[-0.47,1.42],[-0.62,1.5],[-0.5,1.1],[-0.54,0.5],[-0.42,-0.04]])(g)},o.trim,{lead:0.04});
  if(o.crown==='rays'){for(let i=0;i<9;i++){const a=-Math.PI*(0.12+0.76*i/8),r=i&1?0.8:1.0;Z.piece([[Math.cos(a-0.1)*0.5,0.36+Math.sin(a-0.1)*0.5],[Math.cos(a)*r,0.36+Math.sin(a)*r],[Math.cos(a+0.1)*0.5,0.36+Math.sin(a+0.1)*0.5]],i&1?C.orange:C.gold,{lead:0.035})}Z.piece(Z.soft([[-0.46,0.2],[0,0.03],[0.46,0.2],[0.44,0.06],[0,-0.12],[-0.44,0.06]]),C.gold,{lead:0.045})}
  if(o.wreath)for(let i=0;i<9;i++){const a=-Math.PI*(0.06+0.88*i/8),x=Math.cos(a)*0.46,y=0.36+Math.sin(a)*0.46;Z.piece(Z.circle(x,y,0.12,0.09),i%3===1?C.rose:C.leaf,{lead:0.03})}
  if(o.war)Z.piece(Z.soft([[-0.46,0.24],[0,0.1],[0.46,0.24],[0.5,-0.02],[0.3,0.02],[0,-0.26],[-0.3,0.02],[-0.5,-0.02]],false,0.2),C.iron,{lead:0.045});
  yield;
  for(const side of ['L','R'])if(!high(o[side]))doArm(side);
  if(o.hold?.both==='bowl')HOLD.bowl(Z);
}
// what each window holds at its foot, in a round: the world the god is, over its sign
function roundel(Z,id,x,y,r){
  const {g}=Z;g.save();g.translate(x,y);g.scale(r,r);Z.lead=0.08;Z.cx=Z.cy=0;const o=FIGS[id];
  for(let i=0;i<12;i++)Z.piece(Z.wedge(0,0,0.74,1,i/12*TAU,(i+1)/12*TAU),i&1?o.halo[0]:o.trim,{lead:0.05});
  Z.piece(Z.circle(0,0,0.74),C.ink,{lead:0.06});
  const ball=(c,rr=0.4,ex)=>Z.piece(Z.circle(0,0,rr),c,{lead:0.05,paint(){const q=g.createRadialGradient(-rr*0.35,-rr*0.4,0,0,0,rr*1.1);q.addColorStop(0,'rgba(255,255,255,0.75)');q.addColorStop(0.5,'rgba(255,255,255,0)');q.addColorStop(1,'rgba(0,0,20,0.6)');g.fillStyle=q;g.fillRect(-1,-1,2,2);ex?.()}});
  if(id==='gado'){for(let i=0;i<12;i++){const a=i/12*TAU;Z.piece([[Math.cos(a-0.16)*0.34,Math.sin(a-0.16)*0.34],[Math.cos(a)*0.68,Math.sin(a)*0.68],[Math.cos(a+0.16)*0.34,Math.sin(a+0.16)*0.34]],i&1?C.flame:C.gold,{lead:0.035})}Z.piece(Z.circle(0,0,0.36),C.straw,{lead:0.05});Z.stroke([[-0.24,0],[0,-0.16],[0.24,0]],0.05,1);Z.stroke([[-0.24,0],[0,0.14],[0.24,0]],0.05,1);Z.dot(0,-0.01,0.085,'#3a1404')}
  else if(id==='tega'){ball(C.cobalt,0.4,()=>{for(let i=-2;i<3;i++)Z.stroke([[-0.4,i*0.13],[0,i*0.13+0.05],[0.4,i*0.13]],0.05,0.35,'#bfe0ff')});g.save();g.rotate(-0.35);g.strokeStyle='#e9d9a0';g.lineWidth=0.09;g.beginPath();g.ellipse(0,0,0.68,0.19,0,-0.55,Math.PI+0.55);g.stroke();g.restore()}
  else if(id==='kalon')ball(C.ruby,0.46,()=>{for(let i=0;i<6;i++)Z.stroke([[-0.4+i*0.13,-0.42],[-0.28+i*0.12,0],[-0.42+i*0.17,0.42]],0.045,0.8,'#ffb040')});
  else if(id==='ari')ball(C.sky,0.44,()=>{g.fillStyle='#2f9a48';for(const p of [[[-0.4,-0.2],[-0.1,-0.34],[0.02,-0.1],[-0.12,0.1],[-0.3,0.06]],[[0.08,0.02],[0.32,-0.08],[0.4,0.14],[0.18,0.36],[0.06,0.2]],[[-0.24,0.2],[-0.06,0.24],[-0.1,0.4],[-0.26,0.34]]]){g.beginPath();Z.soft(p)(g);g.fill()}});
  else if(id==='vando'){for(let i=0;i<8;i++){const a=i/8*TAU,l=i&1?0.45:0.7;Z.piece([[Math.cos(a-0.3)*0.16,Math.sin(a-0.3)*0.16],[Math.cos(a)*l,Math.sin(a)*l],[Math.cos(a+0.3)*0.16,Math.sin(a+0.3)*0.16]],i&1?C.sky:C.white,{lead:0.035})}Z.piece(Z.circle(0,0,0.19),C.white,{lead:0.04})}
  else if(id==='tomah'){Z.piece(Z.circle(0.16,-0.1,0.26),C.emerald,{lead:0.045});Z.piece(Z.circle(-0.22,0.18,0.24),C.lilac,{lead:0.045});g.strokeStyle='#cbb0ff';g.lineWidth=0.035;g.setLineDash([0.1,0.08]);g.beginPath();g.ellipse(0.1,-0.04,0.52,0.42,-0.5,0,TAU);g.stroke();g.setLineDash([])}
  else HOLD.bird(Z,0,0.28);
  g.restore();
}
const halfWidth=(w,h,y)=>{   // of the lancet's outline at height y from its foot
  const r=w*0.92,cx=w/2-r,top=Math.acos(-cx/r),sp=h-Math.sin(top)*r;return y<=sp?w/2:Math.max(0,cx+Math.sqrt(Math.max(0,r*r-(y-sp)**2)))};
// one god's window, w x h pixels
function*godWindow(g,id,x0,y0,w,h,R){
  const o=FIGS[id],Z=glazier(g,R);g.save();g.beginPath();g.rect(x0,y0,w,h);g.clip();g.fillStyle='#000';g.fillRect(x0,y0,w,h);
  g.translate(x0+w/2,y0);const out=lancet(w-6,h-6).map(([x,y])=>[x,h-3-y]);g.save();Z.path(out);g.clip();
  // ---- the ground: broken rays from behind the head, ring by ring, dark at the edge and bright round the figure
  const cy=h*0.285,rings=[0.2,0.33,0.47,0.62,0.8,1.0,1.24,1.5,1.8,2.15].map(v=>v*w),deep=id==='gado'?C.cobalt:id==='tega'?C.ink:id==='kalon'?C.umber:id==='ari'?C.teal:id==='vando'?C.night:id==='tomah'?C.ink:C.cobalt,mid=id==='kalon'?C.ruby:id==='gado'?C.sky:id==='vando'?C.cobalt:id==='fraya'?C.sky:id==='tega'?C.night:id==='ari'?C.emerald:C.plum;
  Z.lead=3.2;
  for(let j=rings.length-1;j>=0;j--){const n=j<3?14:j<6?20:28,off=R();for(let i=0;i<n;i++){const a=(i+off)/n*TAU,b=(i+1+off)/n*TAU,my=cy+Math.sin((a+b)/2)*rings[j];if(my<-w*0.3||my>h*1.06||Math.abs(Math.cos((a+b)/2)*rings[j])>w*0.95)continue;
      const q=j/(rings.length-1),pick=R();Z.cx=Math.cos(a)*rings[j];Z.cy=my;Z.piece(Z.wedge(0,cy,j?rings[j-1]:0,rings[j],a,b),j<2?o.halo[1]:pick<0.12?o.halo[0]:pick<0.42+q*0.25?deep:mid,{q:1.6})}yield}
  // ---- a border of small panes along the edge, and the canopy over the head
  const bw=w*0.085,cell=w*0.15;
  for(const s of [-1,1])for(let y=0,i=0;y<h;y+=cell,i++){const a=halfWidth(w-6,h-6,y)*s,b=halfWidth(w-6,h-6,y+cell)*s;if(Math.abs(b)<bw*0.6)break;const ia=a-s*bw,ib=(Math.abs(b)>bw?b-s*bw:0);Z.cx=a;Z.cy=h-y;Z.piece([[a,h-3-y],[b,h-3-y-cell],[ib,h-3-y-cell],[ia,h-3-y]],i%3===0?o.trim:i%3===1?o.robe[2]>70?o.cloak:o.robe:deep,{lead:3.4,paint(){if(i%3===0)Z.dot((a+ia)/2,h-3-y-cell/2,3.4,'rgba(30,8,0,0.6)')}})}
  yield;
  // ---- the ground it stands on, the round at the foot
  const fy=h*0.762;Z.lead=3.6;
  for(let i=0;i<6;i++){const a=-w/2+bw+i*(w-2*bw)/6,b=a+(w-2*bw)/6;Z.cx=a;Z.cy=fy;Z.piece([[a,fy-6+4*Math.sin(i*1.7)],[b,fy-6+4*Math.sin(i*1.7+1.7)],[b,fy+20],[a,fy+20]],id==='kalon'?C.umber:id==='vando'?C.ice:id==='tega'?C.iron:id==='tomah'?C.plum:C.leaf,{})}
  // ---- a halo with its worlds' colors, then the god
  const u=h*0.0705,hy=h*0.232-u*0.6;g.save();g.translate(0,hy+u*0.42);
  const hr=u*1.12;for(let i=0;i<14;i++)Z.piece(Z.wedge(0,0,hr*0.74,hr,i/14*TAU,(i+1)/14*TAU),i&1?o.halo[0]:o.halo[1],{lead:2.6});Z.piece(Z.circle(0,0,hr*0.74),o.halo[1],{lead:3});
  if(o.ring){g.save();g.rotate(-0.25);g.strokeStyle=LEAD;g.lineWidth=u*0.26;g.beginPath();g.ellipse(0,0,hr*1.62,hr*0.42,0,0,TAU);g.stroke();g.strokeStyle=hsl(...C.ice);g.lineWidth=u*0.17;g.stroke();g.restore()}
  g.restore();yield;
  // painted folds and leads go by the head, so the drawing is made in heads
  g.save();g.translate(0,hy);g.scale(u*0.985,u*0.985);for(const s of figure(Z,id)){void s;yield}g.restore();
  // ---- the name on its scroll, and the round
  const ny=h*0.826;Z.lead=3.6;Z.cx=0;Z.cy=ny;
  for(const s of [-1,1])Z.piece([[s*w*0.27,ny-9],[s*w*0.4,ny-3],[s*w*0.36,ny+9],[s*w*0.4,ny+22],[s*w*0.27,ny+24]],o.trim);
  Z.piece(Z.soft([[-w*0.32,ny-15],[0,ny-20],[w*0.32,ny-15],[w*0.32,ny+17],[0,ny+13],[-w*0.32,ny+17]],false,0.3),C.milk,{q:0.3});
  letter(g,id==='ari'?'ARI':id.toUpperCase(),0,ny-1,w*0.52,27,'#2a1006');
  roundel(Z,id,0,h*0.92,w*0.185);
  for(const s of [-1,1]){Z.lead=3;Z.cx=s*w*0.3;Z.cy=h*0.93;Z.piece([[s*w*0.215,h*0.9],[s*w*0.4,h*0.872],[s*w*0.4,h*0.935]],o.halo[0]);Z.piece([[s*w*0.215,h*0.94],[s*w*0.4,h*0.945],[s*w*0.4,h*0.985]],o.cloak)}
  g.restore();
  finish(g,-w/2,0,w,h,R);
  g.strokeStyle='#050505';g.lineWidth=7;Z.path(out);g.stroke();
  // the iron bars that carry the leads
  g.fillStyle='rgba(6,6,8,0.92)';for(const t of [0.2,0.4,0.6,0.8])g.fillRect(-w/2,h*t-2,w,4);
  g.restore();yield;
}
// seeds, streaks and grime over the lot, and more light in the middle than at the edge
function finish(g,x,y,w,h,R){
  g.save();g.beginPath();g.rect(x,y,w,h);g.clip();
  for(let i=0;i<w*h/1100;i++){const a=x+R()*w,b=y+R()*h;g.fillStyle=R()<0.55?`rgba(255,255,255,${0.04+R()*0.09})`:`rgba(20,8,0,${0.04+R()*0.1})`;g.beginPath();g.ellipse(a,b,0.7+R()*R()*3,2+R()*13,(R()-0.5)*0.6,0,TAU);g.fill()}
  g.globalCompositeOperation='soft-light';const q=g.createRadialGradient(x+w/2,y+h*0.36,w*0.1,x+w/2,y+h*0.42,h*0.66);q.addColorStop(0,'rgba(255,250,235,0.55)');q.addColorStop(0.5,'rgba(255,250,235,0.08)');q.addColorStop(1,'rgba(0,0,10,0.6)');g.fillStyle=q;g.fillRect(x,y,w,h);g.restore();
}
// cut or painted capitals, spaced as an old hand spaces them, fitted to a width
function letter(g,text,x,y,w,size,fill,{spread=0.16,light=null}={}){
  g.save();g.font=`700 ${size}px Georgia,'Palatino Linotype','Book Antiqua','DejaVu Serif',serif`;g.textAlign='left';g.textBaseline='alphabetic';const cs=[...text],W=cs.map(c=>g.measureText(c).width+size*spread),tot=W.reduce((a,b)=>a+b,0)-size*spread,k=Math.min(1,w/tot);
  g.translate(x-tot*k/2,y+size*0.34);g.scale(k,1);let q=0;cs.forEach((c,i)=>{if(light){g.fillStyle=light;g.fillText(c,q+size*0.03,size*0.045)}g.fillStyle=fill;g.fillText(c,q,0);q+=W[i]});g.restore();
}
// Eloyan's rose: the maker with open arms at its heart, his seven children round him, each in a petal as the world they are
function*rose(g,x0,y0,s,R){
  const Z=glazier(g,R),r=s/2-4;g.save();g.beginPath();g.rect(x0,y0,s,s);g.clip();g.fillStyle='#000';g.fillRect(x0,y0,s,s);g.translate(x0+s/2,y0+s/2);
  Z.lead=6;for(let i=0;i<28;i++){const a=i/28*TAU;Z.cx=Math.cos(a)*r;Z.cy=Math.sin(a)*r;Z.piece(Z.wedge(0,0,r*0.88,r,a,a+TAU/28),i%4===0?C.gold:i&1?C.night:C.ruby)}yield;
  Z.piece(Z.circle(0,0,r*0.88),C.ink);
  for(let i=0;i<56;i++){const a=i/56*TAU,b=(i+1)/56*TAU,q=R();Z.cx=Math.cos(a)*r*0.7;Z.cy=Math.sin(a)*r*0.7;Z.piece(Z.wedge(0,0,r*0.3,r*0.88,a,b),q<0.5?C.cobalt:q<0.75?C.night:C.violet,{lead:3,q:1.5});if(i%14===13)yield}
  // seven petals
  GODS7.forEach((id,i)=>{const a=-Math.PI/2+i/7*TAU,d=r*0.61;g.save();g.rotate(a+Math.PI/2);Z.lead=6;Z.cx=0;Z.cy=-d;Z.piece(Z.soft([[0,-r*0.87],[r*0.12,-r*0.78],[r*0.205,-r*0.62],[r*0.18,-r*0.47],[r*0.08,-r*0.36],[0,-r*0.32],[-r*0.08,-r*0.36],[-r*0.18,-r*0.47],[-r*0.205,-r*0.62],[-r*0.12,-r*0.78]]),FIGS[id].halo[0],{});
    Z.piece(Z.soft([[0,-r*0.82],[r*0.1,-r*0.745],[r*0.172,-r*0.61],[r*0.15,-r*0.485],[r*0.07,-r*0.395],[0,-r*0.36],[-r*0.07,-r*0.395],[-r*0.15,-r*0.485],[-r*0.172,-r*0.61],[-r*0.1,-r*0.745]]),FIGS[id].halo[1],{lead:4});g.restore();
    roundel(Z,id,Math.cos(a)*r*0.6,Math.sin(a)*r*0.6,r*0.15);
    // a small star between the petals
    const b=a+TAU/14,X=Math.cos(b)*r*0.76,Y=Math.sin(b)*r*0.76;for(let k=0;k<8;k++){const c=k/8*TAU,l=(k&1?0.045:0.085)*r;Z.piece([[X+Math.cos(c-0.4)*r*0.02,Y+Math.sin(c-0.4)*r*0.02],[X+Math.cos(c)*l,Y+Math.sin(c)*l],[X+Math.cos(c+0.4)*r*0.02,Y+Math.sin(c+0.4)*r*0.02]],C.straw,{lead:2})}});
  yield;
  // the heart
  Z.lead=6;for(let i=0;i<24;i++){const a=i/24*TAU;Z.cx=Math.cos(a)*r*0.2;Z.cy=Math.sin(a)*r*0.2;Z.piece(Z.wedge(0,0,0,r*0.31,a,a+TAU/24),i&1?C.gold:C.straw,{lead:3})}
  Z.piece(Z.circle(0,0,1),C.gold,{lead:0});
  g.save();g.beginPath();g.arc(0,0,r*0.31,0,TAU);g.clip();const u=r*0.128;g.translate(0,-u*1.42);g.scale(u,u);Z.lead=0.055;
  FIGS.eloyan={robe:C.white,trim:C.gold,cloak:C.rose,line:C.milk,hair:C.white,cut:'long',beard:0.9,L:'open',R:'open',halo:[C.gold,C.milk]};
  for(let i=0;i<16;i++)Z.piece(Z.wedge(0,0.42,0.62,0.95,i/16*TAU,(i+1)/16*TAU),i&1?C.orange:C.gold,{lead:0.045});Z.piece(Z.circle(0,0.42,0.64),C.milk,{lead:0.045});
  for(const q of figure(Z,'eloyan')){void q}delete FIGS.eloyan;g.restore();
  g.strokeStyle='#070708';g.lineWidth=9;g.beginPath();g.arc(0,0,r*0.31,0,TAU);g.stroke();
  finish(g,-s/2,-s/2,s,s,R);g.lineWidth=10;g.beginPath();g.arc(0,0,r,0,TAU);g.stroke();g.restore();yield;
}
// the council's dome from below: panes in rings, honey and rose at the crown, sea-blue at the rim, the ribs of gadinium between
function*tinted(g,x0,y0,s,R){
  const Z=glazier(g,R),r=s/2-3;g.save();g.beginPath();g.rect(x0,y0,s,s);g.clip();g.fillStyle='#000';g.fillRect(x0,y0,s,s);g.translate(x0+s/2,y0+s/2);
  const cols=[C.straw,C.gold,C.amber,C.straw,C.rose,C.amber,C.gold,C.teal,C.sky,C.cobalt];
  for(let j=9;j>=0;j--){const n=j<2?12:j<5?24:48;for(let i=0;i<n;i++){const a=i/n*TAU,b=(i+1)/n*TAU;Z.cx=Math.cos(a)*r*j/10;Z.cy=Math.sin(a)*r*j/10;Z.piece(Z.wedge(0,0,r*j/10,r*(j+1)/10,a,b),R()<0.12?cols[(j+3)%10]:cols[j],{lead:2.4,q:1.3})}yield}
  // twelve long leaves over the rings, tip to the rim
  for(let i=0;i<12;i++){g.save();g.rotate(i/12*TAU);Z.cx=0;Z.cy=-r*0.5;Z.piece(Z.soft([[0,-r*0.9],[r*0.075,-r*0.68],[r*0.05,-r*0.42],[0,-r*0.26],[-r*0.05,-r*0.42],[-r*0.075,-r*0.68]]),i&1?C.milk:C.gold,{lead:3});Z.stroke([[0,-r*0.86],[0,-r*0.3]],2.4,0.6);g.restore()}
  Z.piece(Z.circle(0,0,r*0.13),C.milk,{lead:4});finish(g,-s/2,-s/2,s,s,R);
  for(let i=0;i<24;i++){const a=(i+0.5)/24*TAU;g.strokeStyle='#080706';g.lineWidth=i&1?3:6;g.beginPath();g.moveTo(Math.cos(a)*r*(i&1?0.5:0.14),Math.sin(a)*r*(i&1?0.5:0.14));g.lineTo(Math.cos(a)*r,Math.sin(a)*r);g.stroke()}
  g.restore();yield;
}
// plain quarry lights for chapels and priests' rooms: small lozenges, a colored one here and there
function quarry(g,x0,y0,w,h,R,cool){
  const Z=glazier(g,R);g.save();g.beginPath();g.rect(x0,y0,w,h);g.clip();g.fillStyle='#000';g.fillRect(x0,y0,w,h);g.translate(x0+w/2,y0);const out=lancet(w-6,h-6).map(([x,y])=>[x,h-3-y]);g.save();Z.path(out);g.clip();const a=w/7,b=a*1.4;
  for(let j=-1;j<h/b+1;j++)for(let i=-5;i<6;i++)for(const q of [0,1]){const x=i*a+q*a/2,y=j*b+q*b/2,c=R();Z.cx=x;Z.cy=y;Z.piece([[x,y-b/2],[x+a/2,y],[x,y+b/2],[x-a/2,y]],c<0.08?C.ruby:c<0.16?C.cobalt:c<0.22?C.leaf:cool?(c<0.6?C.white:C.ice):(c<0.6?C.milk:C.straw),{lead:2.2,q:1.3})}
  g.restore();finish(g,-w/2,0,w,h,R);g.strokeStyle='#060606';g.lineWidth=6;Z.path(out);g.stroke();g.restore();
}
// the pale one: long lozenges, clear down the middle, a chain of round pieces up it, darker toward the lead. No arch is drawn: it is laid in any
function pale(g,x0,y0,w,h,R){
  const Z=glazier(g,R);g.save();g.beginPath();g.rect(x0,y0,w,h);g.clip();g.fillStyle='#000';g.fillRect(x0,y0,w,h);g.translate(x0+w/2,y0);const a=w/5,b=a*0.86;
  for(let j=-1;j<h/b+1;j++)for(let i=-3;i<4;i++)for(const q of [0,1]){const x=i*a+q*a/2,y=j*b+q*b/2,d=Math.abs(x)/(w/2);Z.cx=x;Z.cy=y;Z.piece([[x,y-b/2],[x+a/2,y],[x,y+b/2],[x-a/2,y]],[48,8+R()*10,(d>0.75?44:d>0.4?66:82)+(R()<0.18?-20:0)],{lead:2.6,q:1})}
  for(let j=0;j<5;j++){const y=h*(j+0.5)/5;Z.cx=0;Z.cy=y;Z.piece(Z.circle(0,y,a*0.62,a*0.36),[48,10,90],{lead:3.4});Z.piece(Z.circle(0,y,a*0.26,a*0.15),[44,30,60],{lead:2.4})}
  g.restore();
}
export function*paintGlass(c,size=S){
  c.width=c.height=size;const g=c.getContext('2d');g.scale(size/S,size/S);g.fillStyle='#000';g.fillRect(0,0,S,S);let i=0;
  for(const [id,x,y,w,h] of PANE){const R=mulberry32(71+i++*13);if(id.startsWith('light-')&&id!=='light-gado')continue;
    if(FIGS[id]&&w<h)yield*godWindow(g,id,x,y,w,h,R);else if(id==='eloyan')yield*rose(g,x,y,w,R);else if(id==='tinted')yield*tinted(g,x,y,w,R);else if(id==='light-gado')pale(g,x,y,w,h,R);else quarry(g,x,y,w,h,R,id==='plain2');yield}
  return c;
}

/* ================================================= the murals ================================================= */
// (what is gilded is painted in one yellow, which material.js knows and gives a leaf's shine)
const GILT='#f2b230',GILT2='#c9861c';
const star=(g,x,y,r,n=8,k=0.36,rot=0)=>{g.beginPath();for(let i=0;i<n*2;i++){const a=rot+i/(n*2)*TAU,q=i&1?r*k:r;g[i?'lineTo':'moveTo'](x+Math.cos(a)*q,y+Math.sin(a)*q)}g.closePath()};
function*heavens(g,w,h,R,{dome=false}={}){
  // the old deep blue, laid on in many thin washes, with the pale river of dust across it
  const q=dome?g.createRadialGradient(w/2,h/2,w*0.06,w/2,h/2,w*0.6):g.createLinearGradient(0,0,0,h);
  if(dome){q.addColorStop(0,'#2a4f9c');q.addColorStop(0.4,'#16306f');q.addColorStop(1,'#0a1440')}else{q.addColorStop(0,'#0d1a4c');q.addColorStop(0.5,'#1d3f8c');q.addColorStop(1,'#0d1a4c')}
  g.fillStyle=q;g.fillRect(0,0,w,h);
  const river=t=>dome?[w*(0.5+0.42*Math.cos(t*4.2+0.6)),h*(0.5+0.42*Math.sin(t*4.2+0.6))]:[t*w,h*(0.5+0.2*Math.sin(t*7+0.6))];
  for(let i=0;i<900;i++){const [x,y]=river(R()),d=(R()+R()+R()-1.5)*h*0.24,rr=8+R()*R()*70;g.fillStyle=['rgba(150,170,235,0.028)','rgba(200,150,220,0.024)','rgba(90,190,215,0.026)','rgba(8,12,50,0.05)'][R()*4|0];g.beginPath();g.ellipse(x+(dome?d:0),y+d,rr*1.5,rr*0.7,R()*3,0,TAU);g.fill();if(i%300===299)yield}
  for(let i=0;i<1300;i++){g.fillStyle=R()<0.5?'rgba(5,8,36,0.07)':'rgba(120,150,230,0.04)';g.beginPath();g.ellipse(R()*w,R()*h,4+R()*26,1+R()*5,R()*3,0,TAU);g.fill()}yield;
  // the stars themselves: dust, small ones, and the great gilt ones, thickest along the river
  for(let i=0;i<2600;i++){const on=R()<0.5,[x0,y0]=on?river(R()):[R()*w,R()*h],x=x0+(on&&dome?(R()-0.5)*w*0.2:0),y=y0+(on?(R()+R()-1)*h*0.22:0),r=0.5+R()*R()*2;g.fillStyle=R()<0.6?GILT:R()<0.6?'#dfe8ff':'#ffe2a8';g.globalAlpha=0.45+R()*0.55;g.beginPath();g.arc(x,y,r,0,TAU);g.fill()}g.globalAlpha=1;yield;
  for(let i=0;i<210;i++){const x=R()*w,y=R()*h,r=4+R()*R()*13;g.fillStyle=R()<0.86?GILT:'#eef2ff';star(g,x,y,r,r>9?8:R()<0.5?4:6,r>9?0.34:0.28,R()*0.7);g.fill();if(r>9){g.fillStyle='#fff3c8';g.beginPath();g.arc(x,y,r*0.2,0,TAU);g.fill()}}yield;
}
const ORB={gado:['#ffe9a0','#f6a21c'],tega:['#7fb4ff','#143a9a'],kalon:['#ff7a4a','#7c0f10'],ari:['#8fe0c8','#17608c'],vando:['#ffffff','#58b4f4'],tomah:['#d8b8ff','#58289c'],fraya:['#fff2a0','#d09a2a'],eloyan:['#fff','#ffe0a0']};
function world(g,id,x,y,r,R){
  // a halo of fine gilt rays, then the body itself with its light and shade
  g.strokeStyle=GILT;for(let i=0;i<48;i++){const a=i/48*TAU,l=r*(i%4===0?1.75:i%2?1.24:1.42);g.lineWidth=i%4===0?2.6:1.2;g.beginPath();g.moveTo(x+Math.cos(a)*r*1.1,y+Math.sin(a)*r*1.1);g.lineTo(x+Math.cos(a)*l,y+Math.sin(a)*l);g.stroke()}
  if(id==='tega'){g.strokeStyle=GILT2;g.lineWidth=r*0.16;g.beginPath();g.ellipse(x,y,r*1.85,r*0.5,-0.3,0,TAU);g.stroke()}
  g.fillStyle=GILT;g.beginPath();g.arc(x,y,r*1.09,0,TAU);g.fill();
  const [a,b]=ORB[id],q=g.createRadialGradient(x-r*0.35,y-r*0.4,r*0.05,x,y,r);q.addColorStop(0,a);q.addColorStop(0.75,b);q.addColorStop(1,'#0a0c28');g.save();g.beginPath();g.arc(x,y,r,0,TAU);g.clip();g.fillStyle=q;g.fillRect(x-r,y-r,2*r,2*r);
  if(id==='ari'){g.fillStyle='rgba(52,132,52,0.8)';for(let i=0;i<7;i++){g.beginPath();g.ellipse(x+(R()-0.5)*r*1.5,y+(R()-0.5)*r*1.5,r*(0.15+R()*0.25),r*(0.1+R()*0.18),R()*3,0,TAU);g.fill()}}
  else for(let i=0;i<14;i++){g.fillStyle=R()<0.5?'rgba(255,255,255,0.10)':'rgba(0,0,20,0.10)';g.beginPath();g.ellipse(x+(R()-0.5)*r*2,y+(R()-0.5)*r*2,r*(0.2+R()*0.5),r*(0.05+R()*0.12),0.2,0,TAU);g.fill()}
  g.restore();
  if(id==='tega'){g.strokeStyle=GILT;g.lineWidth=r*0.16;g.beginPath();g.ellipse(x,y,r*1.85,r*0.5,-0.3,0.12,Math.PI-0.12);g.stroke()}
}
const orbit=(g,x,y,r,ry=r,dash)=>{g.strokeStyle=GILT;g.lineWidth=2.4;g.setLineDash(dash||[]);g.beginPath();g.ellipse(x,y,r,ry,0,0,TAU);g.stroke();g.setLineDash([])};
// lines between stars, as a book of the old sky would have them
function figures(g,w,h,R,n){for(let c=0;c<n;c++){let x=R()*w,y=R()*h,a=R()*TAU;const P=[[x,y]];for(let i=0;i<4+R()*3;i++){a+=(R()-0.5)*1.9;x+=Math.cos(a)*(46+R()*60);y+=Math.sin(a)*(40+R()*40);P.push([x,y])}g.strokeStyle='rgba(242,190,80,0.55)';g.lineWidth=1.6;g.beginPath();P.forEach((p,i)=>g[i?'lineTo':'moveTo'](...p));g.stroke();for(const p of P){g.fillStyle=GILT;star(g,p[0],p[1],7+R()*6,8,0.32,R());g.fill()}}}
function band(g,x,y,w,h,vertical){g.fillStyle=GILT2;g.fillRect(x,y,w,h);g.fillStyle='#5a1420';vertical?g.fillRect(x+w*0.18,y,w*0.64,h):g.fillRect(x,y+h*0.18,w,h*0.64);
  const L=vertical?h:w,T=vertical?w:h,n=Math.round(L/(T*1.1));for(let i=0;i<n;i++){const p=(i+0.5)*L/n,X=vertical?x+w/2:x+p,Y=vertical?y+p:y+h/2;g.fillStyle=GILT;if(i&1){g.beginPath();g.arc(X,Y,T*0.15,0,TAU);g.fill()}else{star(g,X,Y,T*0.29,4,0.4,Math.PI/4*0);g.fill()}}}
function*vaultMural(g,w,h,R){
  yield*heavens(g,w,h,R);figures(g,w,h,R,15);yield;
  // down the crown of the vault the Kings and Queens in their places about Gado; the stars go round them all
  const cx=w*0.5,cy=h*0.5;for(const [r,d] of [[190,0],[330,0],[520,[14,10]],[760,0]])orbit(g,cx,cy,r,r*0.44,d||undefined);
  const at=(r,a)=>[cx+Math.cos(a)*r,cy+Math.sin(a)*r*0.44];
  world(g,'gado',cx,cy,92,R);yield;
  const A=at(330,0.5);world(g,'ari',...A,42,R);world(g,'kalon',A[0]+100,A[1]-62,36,R);world(g,'tomah',A[0]-34,A[1]+92,20,R);world(g,'tega',...at(520,3.7),58,R);world(g,'fraya',...at(190,2.6),20,R);world(g,'vando',...at(760,2.75),30,R);yield;
  for(const x of [0,w-44])band(g,x,0,44,h,true);for(const y of [0,h-40])band(g,0,y,w,40);yield;
}
function*domeMural(g,w,h,R){
  yield*heavens(g,w,h,R,{dome:true});figures(g,w,h,R,9);const c=w/2;
  for(const [r,d] of [[150,0],[238,0],[322,[12,9]],[404,0]])orbit(g,c,c,r,r,d||undefined);yield;
  const at=(r,a)=>[c+Math.cos(a)*r,c+Math.sin(a)*r];world(g,'fraya',...at(150,0.4),15,R);const A=at(238,2.2);world(g,'ari',...A,32,R);world(g,'kalon',A[0]-62,A[1]+34,27,R);world(g,'tomah',A[0]+22,A[1]+58,15,R);world(g,'tega',...at(322,5.1),40,R);world(g,'vando',...at(404,3.6),20,R);world(g,'gado',c,c,58,R);yield;
}
// the Origin Point as the palace's marble hall has it, painted as height (light stands out): a lone mountain over three lakes, swift rivers
// running down to each, flowers along the shores
function originRelief(g,w,h,R){
  const q=g.createLinearGradient(0,0,0,h);q.addColorStop(0,'#5a5a5a');q.addColorStop(1,'#4a4a4a');g.fillStyle=q;g.fillRect(0,0,w,h);
  g.filter='blur(1.2px)';
  // sky: long clouds, the sun over the peak
  g.lineCap='round';for(let i=0;i<30;i++){const x=R()*w,y=18+R()*h*0.36,l=30+R()*90;g.strokeStyle=`rgba(${150+R()*40},0,0,1)`.replace(/\((\d+\.?\d*),0,0/,(_,v)=>`(${v|0},${v|0},${v|0}`);g.lineWidth=2+R()*3;g.beginPath();g.moveTo(x,y);g.bezierCurveTo(x+l*0.3,y-9,x+l*0.7,y+7,x+l,y);g.stroke()}
  g.strokeStyle='#a8a8a8';for(let i=0;i<40;i++){const a=i/40*TAU;g.lineWidth=2;g.beginPath();g.moveTo(w/2+Math.cos(a)*42,52+Math.sin(a)*42);g.lineTo(w/2+Math.cos(a)*(i&1?62:84),52+Math.sin(a)*(i&1?62:84));g.stroke()}g.fillStyle='#c8c8c8';g.beginPath();g.arc(w/2,52,34,0,TAU);g.fill();
  // the mountain: facets, lighter toward the ridges
  const peak=[w/2,62],base=h*0.66,ridge=(s,k)=>{const p=[[...peak]];for(let i=1;i<=9;i++)p.push([w/2+s*(i/9)*w*k+(R()-0.5)*14,62+(base-62)*Math.pow(i/9,0.82)+(R()-0.5)*8]);return p};
  const L=ridge(-1,0.3),Q=ridge(1,0.32);g.fillStyle='#8d8d8d';g.beginPath();[...L,...Q.slice().reverse()].forEach((p,i)=>g[i?'lineTo':'moveTo'](...p));g.fill();
  for(let i=0;i<46;i++){const t=0.1+R()*0.8,s=R()*2-1,x=w/2+s*t*w*0.29,y=62+(base-62)*Math.pow(t,0.82);g.strokeStyle=R()<0.55?'#c9c9c9':'#686868';g.lineWidth=2+R()*5;g.beginPath();g.moveTo(x,y);g.lineTo(x+(s*18+(R()-0.5)*22),y+16+R()*34);g.stroke()}
  // the three lakes and the rivers down to them, each a braid of lines
  const lakes=[[w*0.17,h*0.82,w*0.14,h*0.10],[w*0.5,h*0.86,w*0.13,h*0.09],[w*0.83,h*0.82,w*0.14,h*0.10]];
  lakes.forEach(([x,y,rx,ry],n)=>{g.fillStyle='#4e4e4e';g.beginPath();g.ellipse(x,y,rx,ry,0,0,TAU);g.fill();g.strokeStyle='#b9b9b9';g.lineWidth=5;g.stroke();g.lineWidth=2.4;for(let i=0;i<9;i++){const yy=y-ry*0.7+i*ry*0.17,ww=rx*0.8*Math.sqrt(Math.max(0,1-((yy-y)/ry)**2));g.strokeStyle='#8c8c8c';g.beginPath();for(let k=0;k<=20;k++)g[k?'lineTo':'moveTo'](x-ww+k/10*ww,yy+Math.sin(k*1.3+i)*2.2);g.stroke()}
    for(let i=0;i<6;i++){const o=(i-2.5)*4,sx=w/2+(n-1)*22+o*0.4;g.strokeStyle=i&1?'#d6d6d6':'#6a6a6a';g.lineWidth=2.6;g.beginPath();g.moveTo(sx,h*0.3);g.bezierCurveTo(sx+(n-1)*60,h*0.45,x-(n-1)*110+o,h*0.6,x-(n-1)*rx*0.6+o,y-ry*0.85);g.stroke()}});
  // hills, trees and the flowers along the shores
  for(let i=0;i<34;i++){const x=R()*w,y=h*(0.66+R()*0.1);if(lakes.some(l=>Math.abs(x-l[0])<l[2]&&Math.abs(y-l[1])<l[3]*1.3))continue;g.fillStyle='#a6a6a6';g.beginPath();g.ellipse(x,y-11,7+R()*5,12+R()*6,0,0,TAU);g.fill();g.fillStyle='#7c7c7c';g.fillRect(x-1.5,y-2,3,10)}
  for(let i=0;i<86;i++){const l=lakes[i%3],a=R()*TAU,x=l[0]+Math.cos(a)*l[2]*1.09,y=l[1]+Math.sin(a)*l[3]*1.16+4,r=4+R()*4;g.strokeStyle='#9a9a9a';g.lineWidth=2;g.beginPath();g.moveTo(x,y+12);g.quadraticCurveTo(x+4,y+6,x,y);g.stroke();for(let k=0;k<6;k++){g.fillStyle='#dcdcdc';g.beginPath();g.ellipse(x+Math.cos(k/6*TAU)*r*0.7,y+Math.sin(k/6*TAU)*r*0.7,r*0.45,r*0.3,k/6*TAU,0,TAU);g.fill()}g.fillStyle='#707070';g.beginPath();g.arc(x,y,r*0.3,0,TAU);g.fill()}
  g.filter='none';g.fillStyle='#b4b4b4';g.fillRect(0,0,w,9);g.fillRect(0,h-12,w,12);g.fillStyle='#6a6a6a';for(let x=6;x<w;x+=22){g.beginPath();g.arc(x+8,h-6,4,0,TAU);g.fill()}
}
// a scholar's page as the council's great mirror shows it: circles within circles and the worlds upon them, notes down the side
function notes(g,w,h,R){
  g.fillStyle='#e8d9b0';g.fillRect(0,0,w,h);for(let i=0;i<260;i++){g.fillStyle=`rgba(${120+R()*60|0},${80+R()*40|0},30,0.05)`;g.beginPath();g.ellipse(R()*w,R()*h,5+R()*40,3+R()*14,R()*3,0,TAU);g.fill()}
  g.strokeStyle='rgba(120,80,30,0.35)';g.lineWidth=2;for(const x of [w/3,w*2/3]){g.beginPath();g.moveTo(x,0);g.lineTo(x+2,h);g.stroke()}
  const cx=w*0.36,cy=h*0.47;g.strokeStyle='#3a2210';for(const r of [34,66,104,146])for(let k=0;k<2;k++){g.lineWidth=1.6;g.beginPath();g.ellipse(cx+(R()-0.5)*2,cy+(R()-0.5)*2,r*1.05,r*0.98,0.1,0,TAU);g.stroke()}
  for(const [r,a,q] of [[0,0,16],[34,1,5],[66,2.4,9],[66,2.75,7],[104,5.2,12],[146,3.9,6]]){const x=cx+Math.cos(a)*r*1.05,y=cy+Math.sin(a)*r*0.98;g.fillStyle=r?'#6e3a1a':'#b4701c';g.beginPath();g.arc(x,y,q,0,TAU);g.fill();g.strokeStyle='#2a1608';g.stroke();if(!r)for(let i=0;i<12;i++){const b=i/12*TAU;g.beginPath();g.moveTo(x+Math.cos(b)*20,y+Math.sin(b)*20);g.lineTo(x+Math.cos(b)*27,y+Math.sin(b)*27);g.stroke()}}
  g.setLineDash([6,5]);g.beginPath();g.moveTo(cx,cy);g.lineTo(cx+146,cy-104);g.moveTo(cx,cy);g.lineTo(cx-104,cy+138);g.stroke();g.setLineDash([]);
  // handwriting, too far off and too quick to read
  g.strokeStyle='#2c190c';const write=(x,y,l)=>{g.lineWidth=1.7;for(let p=x;p<x+l;){const n=16+R()*40;g.beginPath();g.moveTo(p,y);for(let i=0;i<n;i+=3)g.lineTo(p+i,y+Math.sin(i*1.1+R()*2)*3.4-(R()<0.18?6:0));g.stroke();p+=n+9}};
  for(let i=0;i<15;i++)write(w*0.69,38+i*21,w*0.24*(i%5===4?0.5:1));for(let i=0;i<2;i++)write(40,h-36+i*17,w*0.5);
}
export function*paintMurals(c,size=S){
  c.width=c.height=size;const g=c.getContext('2d');g.scale(size/S,size/S);const R=mulberry32(907),cell=function*(name,f){const [x,y,w,h]=MURALS[name];g.save();g.beginPath();g.rect(x,y,w,h);g.clip();g.translate(x,y);const it=f(g,w,h,R);if(it?.next)for(const s of it){void s;yield}g.restore();yield};
  yield*cell('vault',vaultMural);yield*cell('dome',domeMural);yield*cell('origin',originRelief);yield*cell('notes',notes);
  // the two lines of Koshid the texts give us, in gilt on a dark band
  const line=text=>(g,w,h)=>{g.fillStyle='#2a0c14';g.fillRect(0,0,w,h);g.fillStyle=GILT2;g.fillRect(0,4,w,3);g.fillRect(0,h-7,w,3);letter(g,text,w/2,h/2,w-20,h*0.52,GILT,{spread:0.12})};
  yield*cell('hymn',line('SHEMI SERCIAL ELOVOST · RASTER BEMIA ELGADON'));yield*cell('hymn2',line("LODEN GADO SHEMI ALA'OS VAID · ELGADON VADRASSA TOL SUCUM"));
  yield*cell('glory',line('RA DUOA SHEMI KOSHA'));
  // the palace's crest hanging: the sun over water, for its walls
  yield*cell('wing',(g,w,h)=>{g.fillStyle='#14245e';g.fillRect(0,0,w,h);band(g,0,0,w,26);band(g,0,h-26,w,26);world(g,'gado',w/2,h*0.42,56,R);g.strokeStyle=GILT;g.lineWidth=6;for(let i=0;i<4;i++){g.beginPath();for(let x=20;x<=w-20;x+=8)g[x>20?'lineTo':'moveTo'](x,h*0.74+i*20+Math.sin(x*0.05+i)*7);g.stroke()}});
  return c;
}
