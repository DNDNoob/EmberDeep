// What lies along Aritor's shore, its woods path and its stream: the ruins of an older road (columns, drums, a lintel still up, the head and
// the hand of a colossus), worn flags, gate piers with lamps, milestones, driftwood, the ribs of a boat, and the stones that edge the water.
//   WAYSIDE[kind](k,it,R,lod)   emits one piece into a Kit at its own place, front -z, y 0 the ground   (placed by src/aritor/wayside.js)
//   waysideSteps(parts,lod)     a cluster of parts {kind,x,y,z,yaw,seed,..} in world meters, as a generator   waysidePiece({kind,seed,lod}) one alone
//   leaves(), blades()          sprays of leaves and tufts of grass for stonework
import {Kit,MAT} from './aritor-kit.js';
import {colossusSteps} from './aritor-monuments.js';
import {mulberry32} from '../lib/rng.js';
import {TAU,lerp,clamp} from '../lib/math.js';

export const GREENS=[[0.06,0.11,0.025],[0.085,0.13,0.03],[0.05,0.085,0.03]];
export const tone=(c,v)=>c.map(a=>a*v);
const OLD=[0.50,0.455,0.37],WHITE=[0.60,0.565,0.48],MOSS=[0.085,0.105,0.035],ASH=[0.36,0.315,0.235],WOOD=[0.36,0.32,0.26],IRON=[0.035,0.033,0.032];

// a spray of leaves: small tilted quads round a middle, `n` of them; face: flat against a wall that looks -z
export function leaves(k,R,cx,cy,cz,rx,ry,rz,n,size,col,face){
  k.mat(MAT.LEAVES,{color:col,y:0.012,seed:R()});
  for(let i=0;i<n;i++){const a=R()*TAU,q=Math.sqrt(R()),x=cx+Math.cos(a)*q*rx,z=cz+Math.sin(a)*q*rz,y=cy+(R()*2-1)*ry,s=size*(0.7+R()*0.7),t=R()*TAU,c=Math.cos(t)*s,d=Math.sin(t)*s,l=(R()-0.3)*s;
    if(face)k.quad([x+c*0.5,y+d*0.5,z],[x-d*0.4,y+c*0.4,z-l*0.4-0.03],[x-c*0.5,y-d*0.5,z],[x+d*0.4,y-c*0.4,z-l*0.3]);
    else k.quad([x+c*0.5,y,z+d*0.5],[x+d*0.4,y+l*0.6,z-c*0.4],[x-c*0.5,y+l*0.2,z-d*0.5],[x-d*0.4,y-l*0.3,z+c*0.4])}
}
export function blades(k,R,x,y,z,n,h,col){k.mat(MAT.LEAVES,{color:col,y:0.01,seed:R()});for(let i=0;i<n;i++){const a=R()*TAU,c=Math.cos(a),s=Math.sin(a),l=h*(0.5+R()*0.6),w=0.014+h*0.02,b=l*(0.25+R()*0.4);
  k.tri([x-s*w,y,z+c*w],[x+s*w,y,z-c*w],[x+c*b,y+l,z+s*b]);k.tri([x+s*w,y,z-c*w],[x-s*w,y,z+c*w],[x+c*b,y+l,z+s*b])}}

// lean: turned about x, then about z
const lean=(k,a,b)=>{const c=Math.cos(a),s=Math.sin(a),d=Math.cos(b),t=Math.sin(b);k._mul([1,0,0,0,0,c,-s,0,0,s,c,0]);k._mul([d,-t,0,0,t,d,0,0,0,0,1,0])};
// what the years do to the vertices since `from`: moss and damp up from the ground, streaks, the lit top bleached
const age=(k,from,y0,h,o=0)=>{const P=k.A[0],C=k.A[3];for(let i=from;i<k.count;i++){const x=P[i*3],y=P[i*3+1]-y0,z=P[i*3+2],n=Math.sin(x*2.3+z*1.7+y*0.9)*0.5+Math.sin(x*5.1-z*4.3+y*2.2)*0.3,m=clamp((h-y)/h+n*0.5-0.25+o,0,1)*0.8,v=0.88+n*0.16;for(let c=0;c<3;c++)C[i*3+c]=lerp(C[i*3+c]*v,MOSS[c]*(1+n*0.3),m)}};
const stoneMat=(k,R,c=OLD)=>k.mat(MAT.MARBLE,{color:tone(c,0.86+R()*0.26),seed:R(),ao:0.95});
// a broken end: a low jagged cap
const broken=(k,R,r,y,n=9)=>{const q=Array.from({length:n},(_,i)=>{const a=TAU*i/n;return [Math.cos(a)*r,y,Math.sin(a)*r]}),t=q.map(p=>[p[0]*0.86,y+0.05+R()*r*0.55,p[2]*0.86]),m=[0,y+R()*r*0.35,0];for(let i=0;i<n;i++){const j=(i+1)%n;k.quad(q[j],q[i],t[i],t[j]);k.tri(t[j],t[i],m)}};
const shaft=(k,R,r,y0,y1,lod)=>{const n=lod?2:Math.max(2,Math.round((y1-y0)/0.9)),p=[];for(let i=0;i<=n;i++)p.push([r*(1-0.03*(lerp(y0,y1,i/n))),lerp(y0,y1,i/n)]);k.lathe(p,lod?10:32,lod?{}:{ribs:16,ribDepth:-0.055})};

export const WAYSIDE={
  // a column of the old road, whole ({top:true}) or snapped at h
  column(k,it,R,lod){const r=it.r??0.62,h=it.h??4,f=k.count,y=it.y??0;lean(k,it.tx??0,it.tz??0);stoneMat(k,R);k.box(-r*1.45,-0.7,-r*1.45,r*1.45,0.26,r*1.45,{bevel:lod?0:0.05});k.lathe([[r*1.36,0.26],[r*1.42,0.36],[r*1.36,0.47],[r*1.12,0.52],[r*1.06,0.6]],lod?10:22);
    stoneMat(k,R,WHITE);let a=0.6;while(a<h-0.05){const b=Math.min(h,a+1.35+R()*0.4);shaft(k,R,r*(1-R()*0.02),a,b-0.015,lod);if(R()<0.5)stoneMat(k,R,WHITE);a=b}
    if(it.top){stoneMat(k,R,WHITE);const q=r*0.86;k.lathe([[q,h],[q*1.05,h+0.06],[q*1.02,h+0.14],[q*1.5,h+0.4],[q*1.52,h+0.48]],lod?10:22);k.box(-q*1.62,h+0.48,-q*1.62,q*1.62,h+0.74,q*1.62,{bevel:lod?0:0.03})}else broken(k,R,r*(1-0.03*h),h-0.015);
    age(k,f,y,1.5);if(!lod){for(let i=0;i<5;i++)blades(k,R,(R()-0.5)*r*3.4,0,(R()-0.5)*r*3.4,6,0.34,GREENS[R()*3|0]);if(it.ivy)for(let i=0;i<46;i++){const t=R()*R(),a=it.ivy+t*2.8+(R()-0.5)*(1.3-t),q=r*1.03;leaves(k,R,Math.cos(a)*q,0.55+t*h*0.8,Math.sin(a)*q,0.10,0.26,0.10,20,0.12,GREENS[R()*3|0])}}},
  // a drum of one, on its side and half sunk
  drum(k,it,R,lod){const r=it.r??0.6,l=it.l??1.3,f=k.count;k._mul([1,0,0,0,0,1,0,r*(it.up??0.55),0,0,1,0]);lean(k,Math.PI/2,(R()-0.5)*0.3);stoneMat(k,R,WHITE);k.push({y:-l/2});shaft(k,R,r,0,l,lod);const n=lod?10:20,c=y=>Array.from({length:n},(_,i)=>{const a=TAU*i/n;return [Math.cos(a)*r*0.985,y,Math.sin(a)*r*0.985]});k.poly(c(l),[0,1,0]);k.poly(c(0),[0,-1,0]);k.pop();age(k,f,it.y??0,0.7)},
  // two columns still carrying their beam
  lintel(k,it,R,lod){const w=it.w??3.4,h=it.h??4.6;for(const s of [-1,1]){k.push({x:s*w/2});WAYSIDE.column(k,{...it,h,top:true,tx:0,tz:s*0.012,ivy:s>0?2.2:0},R,lod);k.pop()}
    const f=k.count,y=h+0.74;stoneMat(k,R,WHITE);k.box(-w/2-0.9,y,-0.52,w/2+0.75,y+0.62,0.52,{bevel:lod?0:0.05});stoneMat(k,R);k.box(-w/2-1.05,y+0.62,-0.68,w/2*0.35,y+0.9,0.68,{bevel:lod?0:0.04});age(k,f,(it.y??0)+y,0.3,-0.15);
    if(!lod){for(let i=0;i<9;i++)leaves(k,R,-w/2+R()*w,y+0.7+R()*0.3,(R()-0.5)*0.9,0.4,0.16,0.3,18,0.14,GREENS[R()*3|0]);for(let i=0;i<4;i++){const x=(R()-0.5)*w,l=0.6+R()*1.2;for(let q=0;q<l;q+=0.25)leaves(k,R,x,y+0.4-q,-0.56,0.16,0.14,0.03,9,0.1,GREENS[R()*3|0],true)}}},
  // a capital that came down
  capital(k,it,R,lod){const f=k.count;k._mul([1,0,0,0,0,1,0,0.42,0,0,1,0]);lean(k,2.4,0.3);stoneMat(k,R,WHITE);const q=0.56;k.lathe([[0.001,-0.35],[q,-0.35],[q*1.05,-0.29],[q*1.02,-0.2],[q*1.5,0.08],[q*1.52,0.16]],lod?10:22);k.box(-q*1.62,0.16,-q*1.62,q*1.62,0.42,q*1.62,{bevel:lod?0:0.04});age(k,f,it.y??0,0.6)},
  // the flags of the old road: it.stones [[x,y,z,w,d,yaw,gx,gz]..] in world meters
  *flags(k,it,R,lod){let n=0;for(const [x,y,z,w,d,yaw,gx,gz] of it.stones){k.push({x,y,z,yaw});const c=Math.cos(yaw),s=Math.sin(yaw),sx=gx*c-gz*s+(R()-0.5)*0.07,sz=gx*s+gz*c+(R()-0.5)*0.07,h=0.035+R()*0.035,q=R();
      k.mat(q<0.35?MAT.MARBLE:MAT.STONE,{color:tone(q<0.35?OLD:[0.39,0.345,0.265],0.74+R()*0.4),seed:R()});
      const cut=()=>R()<0.22?0.5+R()*0.25:0.86+R()*0.17,mid=()=>(R()-0.5)*0.3,P=[[-w/2*cut(),-d/2*cut()],[w*mid(),-d/2],[w/2*cut(),-d/2*cut()],[w/2,d*mid()],[w/2*cut(),d/2*cut()],[w*mid(),d/2],[-w/2*cut(),d/2*cut()],[-w/2,d*mid()]],top=P.map(([a,b])=>[a,h+a*sx+b*sz,b]);
      k.poly(top,[0,1,0]);if(!lod)for(let i=0;i<8;i++){const a=top[i],b=top[(i+1)%8];k.quad([b[0]*1.03,b[1]-0.16,b[2]*1.03],[a[0]*1.03,a[1]-0.16,a[2]*1.03],a,b)}
      if(!lod&&it.green&&R()<0.7)blades(k,R,w/2+0.04,0,(R()-0.5)*d,4,0.17+R()*0.12,GREENS[R()*3|0]);k.pop();if(++n%24===0)yield}},
  // low piers where a gate was, each with a lamp in it
  pier(k,it,R,lod){const f=k.count,h=it.h??1.7;k.mat(MAT.STONE,{color:ASH,seed:R()});for(let y=-0.6,i=0;y<h-0.02;i++){const e=Math.min(h,y+(i?0.36:0.8)),q=0.52-(i%2)*0.012+R()*0.01;k.mat(MAT.STONE,{color:tone(ASH,0.9+R()*0.35),seed:R()});k.box(-q,y,-q,q,e-0.012,q,{bevel:lod?0:0.025});y=e}
    stoneMat(k,R);k.box(-0.62,h,-0.62,0.62,h+0.14,0.62,{bevel:0.03});age(k,f,it.y??0,0.9);k.mat(MAT.PAINT,{color:IRON,seed:0.3});for(const a of [-1,1])for(const b of [-1,1])k.box(a*0.17-0.018,h+0.14,b*0.17-0.018,a*0.17+0.018,h+0.56,b*0.17+0.018,{faces:'wens'});k.lathe([[0.3,h+0.56],[0.06,h+0.78],[0.001,h+0.88]],4);k.mat(MAT.FADDRAS,{color:[1,0.42,0.1],y:0.8,seed:0.5});k.box(-0.11,h+0.16,-0.11,0.11,h+0.5,0.11);
    if(!lod)for(let i=0;i<9;i++){const t=R();leaves(k,R,(it.side??1)*0.5,t*h,(R()-0.5)*0.8,0.12,0.2,0.24,16,0.12,GREENS[R()*3|0])}},
  milestone(k,it,R,lod){const f=k.count;lean(k,(R()-0.5)*0.12,(R()-0.5)*0.16);k.mat(MAT.STONE,{color:tone(ASH,1.2),seed:R()});const w=0.27,P=[[-w,-0.5],[w,-0.5]];for(let i=0;i<=8;i++){const a=Math.PI*i/8;P.push([Math.cos(a)*w,0.72+Math.sin(a)*w])}k.poly(P.map(p=>[p[0],p[1],-0.13]),[0,0,-1]);k.poly(P.map(p=>[p[0],p[1],0.13]),[0,0,1]);for(let i=0;i<P.length;i++){const a=P[i],b=P[(i+1)%P.length];k.quad([a[0],a[1],-0.13],[b[0],b[1],-0.13],[b[0],b[1],0.13],[a[0],a[1],0.13])}
    age(k,f,it.y??0,0.7);if(!lod){k.mat(MAT.STONE,{color:tone(ASH,0.45),seed:0.2});for(let i=0;i<8;i++){const a=TAU*i/8;k.tube([[Math.cos(a)*0.07,0.74+Math.sin(a)*0.07,-0.133],[Math.cos(a)*0.15,0.74+Math.sin(a)*0.15,-0.133]],0.011,{seg:4})}for(let i=0;i<it.n%5+1;i++)k.box(-0.13+i*0.06,0.34,-0.14,-0.105+i*0.06,0.5,-0.12);for(let i=0;i<4;i++)blades(k,R,(R()-0.5)*0.7,0,(R()-0.5)*0.5,6,0.3,GREENS[R()*3|0])}},
  // a trunk the lake gave back
  driftwood(k,it,R,lod){const l=it.l??3.4,r=it.r??0.17,p=[],n=lod?4:8;for(let i=0;i<=n;i++){const t=i/n;p.push([(t-0.5)*l,r*0.55+Math.sin(t*5+it.seed*9)*0.09+t*t*0.25,Math.sin(t*3.1+it.seed*5)*l*0.1])}k.mat(MAT.TIMBER,{color:tone(WOOD,0.85+R()*0.3),seed:R()});k.tube(p,t=>r*(1.15-0.75*t)*(1+0.12*Math.sin(t*17)),{seg:lod?5:8});
    if(!lod)for(let i=0;i<5;i++){const t=0.15+R()*0.75,b=p[Math.round(t*n)],a=R()*TAU,e=0.4+R()*0.8;k.tube([b,[b[0]+Math.cos(a)*e*0.5,b[1]+0.2+R()*0.2,b[2]+Math.sin(a)*e*0.5],[b[0]+Math.cos(a)*e,b[1]+0.25+R()*0.5,b[2]+Math.sin(a)*e]],q=>r*0.42*(1.05-q),{seg:5})}},
  // what is left of a boat: her keel and ribs standing out of the sand
  wreck(k,it,R,lod){const L=it.l??8,n=9,t0=[0.17,0.135,0.10];lean(k,0.02,0.13);k.mat(MAT.TIMBER,{color:t0,seed:R()});const K=[];for(let i=0;i<=10;i++){const t=i/10*2-1;K.push([0,0.05+Math.pow(Math.abs(t),3)*(t<0?1.9:1.2),t*L/2])}k.tube(K,0.13,{seg:lod?4:6});
    for(let i=0;i<n;i++){const t=(i+0.5)/n*2-1,w=1.5*Math.sqrt(1-t*t*0.86),y=0.1+Math.pow(Math.abs(t),3)*1.5;for(const s of [-1,1]){const top=(0.55+R()*1.15)*(s>0?0.75:1);k.mat(MAT.TIMBER,{color:tone(t0,0.8+R()*0.7),seed:R()});k.tube([[0,y,t*L/2],[s*w*0.62,y+0.14,t*L/2],[s*w*0.95,y+0.55,t*L/2],[s*w*1.04,y+0.55+top,t*L/2]],q=>0.075*(1.1-q*0.35),{seg:lod?4:5})}}
    // a few strakes still hold
    for(const [s,h,a,b] of [[-1,0.42,-0.8,0.75],[-1,0.74,-0.75,0.2],[1,0.34,-0.4,0.85],[-1,1.06,-0.5,-0.05]]){const m=lod?4:10,at=(t,q)=>{const w=1.5*Math.sqrt(1-t*t*0.86)*(0.86+q*0.14)+0.08;return [s*w,0.1+Math.pow(Math.abs(t),3)*1.5+q,t*L/2]};k.mat(MAT.TIMBER,{color:tone(t0,0.9+R()*0.5),seed:R()});for(let i=0;i<m;i++){const t=lerp(a,b,i/m),u=lerp(a,b,(i+1)/m),Q=[at(t,h),at(u,h),at(u,h+0.27),at(t,h+0.27)];k.quad(...Q);k.quad(...Q.slice().reverse())}}},
  // stones, big and small, sunk in their bed; wet to the line of the water
  stones(k,it,R,lod){for(const [x,y,z,r] of it.list){const s=R()*9;k.mat(MAT.ROCK,{color:tone([0.25,0.225,0.175],0.75+R()*0.5),seed:R()});const f=k.count;k.sphere(x,y,z,r*(0.9+R()*0.5),r*0.66,r*(0.8+R()*0.4),{seg:lod||r<0.3?6:9,rings:lod||r<0.3?4:6,noise:(a,b,c)=>1+0.17*Math.sin(a*4+s)*Math.sin(c*4.6-s)+0.10*Math.sin(b*7+a*3+s)});age(k,f,y-r*0.2,r*0.8,it.wet??-0.1)}},
  // the built edge of the stream in the town: it.run [[x,y,z],..] along the water, land on the left of the way it runs
  *edge(k,it,R,lod){const P=it.run,w=it.water;for(let i=1;i<P.length;i++){const a=P[i-1],b=P[i],l=Math.hypot(b[0]-a[0],b[2]-a[2]);if(l<0.05)continue;const dx=(b[0]-a[0])/l,dz=(b[2]-a[2])/l,nx=dz,nz=-dx,m=lod?1:Math.max(1,Math.round(l/0.85)),f=k.count,at=(t,q,y)=>[a[0]+dx*t*l+nx*q,y,a[2]+dz*t*l+nz*q];
      for(let j=0;j<m;j++){const t0=j/m+(lod?0:0.012),t1=(j+1)/m-(lod?0:0.012),h=w+0.34+(R()-0.5)*(lod?0:0.09),q0=-0.12-R()*0.1,q1=0.5+R()*0.12;k.mat(MAT.STONE,{color:tone(ASH,0.85+R()*0.45),seed:R()});
        const A=at(t0,q0,h),B=at(t1,q0,h),C=at(t1,q1,h+0.01),D=at(t0,q1,h+0.01),low=p=>[p[0],w-1.1,p[2]];k.quad(A,B,C,D);k.quad(low(A),low(B),B,A);k.quad(low(C),low(D),D,C);if(!lod){k.quad(low(D),low(A),A,D);k.quad(low(B),low(C),C,B)}}
      age(k,f,w-0.12,0.42,0.05);if(!lod){for(let j=0;j<3;j++){const p=at(R(),0.62,w+0.2);blades(k,R,...p,6,0.42,GREENS[R()*3|0])}if(R()<0.5){const p=at(R(),-0.12,w+0.28);leaves(k,R,...p,0.4,0.12,0.16,16,0.13,GREENS[R()*3|0])}}yield}},
  // steps down to the water, for washing and for filling jars
  steps(k,it,R,lod){const n=5,f=k.count;for(let i=0;i<n;i++){k.mat(MAT.STONE,{color:tone([0.43,0.38,0.29],0.85+R()*0.3),seed:R()});k.box(-1.3,-1.4,i*0.36-0.9,1.3,(i-1.6)*0.19,1.4,{faces:'wnet',bevel:0})}for(const s of [-1,1]){stoneMat(k,R);k.box(s*1.3-0.2,-1.4,-0.9,s*1.3+0.2,0.72,1.4,{bevel:lod?0:0.04})}age(k,f,(it.y??0)-0.25,0.5)},
  // before the lake villas: a garden wall with a pierced rail, w long; {steps:true}: an opening with steps down to the sand and an urn on each side
  gardenwall(k,it,R,lod){const w=(it.w??6)/2,f=k.count,c=[0.52,0.46,0.355],seed=R(),wall=(a,b)=>{k.mat(MAT.STONE,{color:tone(c,0.86),seed});const n=lod?1:Math.max(1,Math.round((b-a)/1.2));for(let i=0;i<n;i++){const u=lerp(a,b,i/n),v=lerp(a,b,(i+1)/n);for(const [y0,y1] of lod?[[-0.7,0.42]]:[[-0.7,0],[0,0.42]]){k.quad([v,y0,-0.24],[u,y0,-0.24],[u,y1,-0.24],[v,y1,-0.24]);k.quad([u,y0,0.24],[v,y0,0.24],[v,y1,0.24],[u,y1,0.24])}}
      stoneMat(k,R,WHITE);k.box(a,0.42,-0.3,b,0.52,0.3,{faces:'nstb'});k.box(a,0.98,-0.22,b,1.1,0.22,{faces:'nstb'});if(lod)k.box(a,0.52,-0.05,b,0.98,0.05,{faces:'ns'});else for(let x=a+0.2;x<b-0.1;x+=0.33)k.lathe([[0.06,0.52],[0.085,0.66],[0.045,0.8],[0.04,0.9],[0.065,0.98]],6,{x})};
    const post=x=>{k.mat(MAT.STONE,{color:tone(c,0.95+R()*0.12),seed:R()});k.box(x-0.27,-0.7,-0.31,x+0.27,1.12,0.31,{bevel:lod?0:0.02});stoneMat(k,R,WHITE);k.box(x-0.34,1.12,-0.38,x+0.34,1.22,0.38,{bevel:lod?0:0.02})};
    const urn=x=>{k.mat(MAT.TILE,{color:tone([0.46,0.19,0.085],0.85+R()*0.3),seed:R()});k.lathe([[0.12,1.22],[0.09,1.3],[0.25,1.5],[0.29,1.7],[0.25,1.74],[0.001,1.7]],lod?7:12,{x});if(!lod){leaves(k,R,x,1.92,0,0.34,0.26,0.34,46,0.15,GREENS[R()*3|0]);leaves(k,R,x,2.02,0,0.32,0.18,0.32,16,0.1,[[0.55,0.05,0.05],[0.68,0.27,0.36],[0.7,0.5,0.08],[0.42,0.14,0.42]][R()*4|0])}};
    if(it.steps){wall(-w,-1.35);wall(1.35,w);post(-1.35);post(1.35);urn(-1.35);urn(1.35);for(let i=0;i<4;i++){k.mat(MAT.STONE,{color:tone([0.47,0.41,0.31],0.86+R()*0.25),seed:R()});k.box(-1.1,-0.9,-1.25+i*0.36,1.1,-0.42+i*0.15,0.5,{faces:'wnet'})}}
    else{wall(-w,w);if(R()<0.5)urn(-w)}post(-w);age(k,f,it.y??0,0.5,-0.1);
    if(!lod){if(R()<0.6){const x=(R()-0.5)*w;for(let i=0;i<16;i++){const u=R();leaves(k,R,x+(R()-0.5)*2.2,1.05-u*0.9,-0.3-(1-u)*0.06,0.28,0.2,0.05,14,0.13,i%5?GREENS[R()*3|0]:[0.5,0.06,0.28],true)}}for(let i=0;i<5;i++)blades(k,R,(R()*2-1)*w,-0.02,-0.4,6,0.34,GREENS[R()*3|0])}},
  // a landing of planks on piles, out over the water toward -z: l long, its top at y 0
  jetty(k,it,R,lod){const l=it.l??16,w=it.w??2,wood=[0.24,0.185,0.125];if(lod){k.mat(MAT.TIMBER,{color:wood,seed:0.4});k.box(-w/2,-0.14,-l,w/2,0,0)}else for(let z=0;z<l;){const d=Math.min(l-z,0.2+R()*0.07);k.mat(MAT.TIMBER,{color:tone(wood,0.75+R()*0.6),seed:R()});k.box(-w/2-R()*0.07,-0.06,-z-d+0.015,w/2+R()*0.07,R()*0.012,-z,{faces:'nwest'});z+=d}
    k.mat(MAT.TIMBER,{color:tone(wood,0.7),seed:R()});for(const s of [-1,1]){k.box(s*w*0.38-0.07,-0.24,-l+0.05,s*w*0.38+0.07,-0.06,0,{faces:'nweb'});for(let z=1.2;z<=l;z+=(l-1.4)/4){const h=z>l-2||R()<0.35?0.75:0.05;k.cyl(s*(w/2+0.06),-3.2,-z,0.12,0.105,3.2+h,lod?5:8);if(!lod&&h>0.5){k.mat(MAT.CLOTH,{color:[0.35,0.27,0.16],seed:0.3});for(const y of [0.36,0.43])k.tube(Array.from({length:9},(_,i)=>[s*(w/2+0.06)+Math.cos(TAU*i/8)*0.125,y,-z+Math.sin(TAU*i/8)*0.125]),0.03,{seg:4,caps:false});k.mat(MAT.TIMBER,{color:tone(wood,0.7),seed:R()})}}}},
  // a striped awning on four poles over a rug, a couch and a low table
  awning(k,it,R,lod){const c=[[0.42,0.045,0.04],[0.05,0.14,0.32],[0.55,0.33,0.05],[0.06,0.22,0.16]][it.seed*4|0],cream=[0.62,0.55,0.40],w=1.7,d=1.4,h=2.35,n=10,m=lod?2:5,P=(u,v)=>[(u*2-1)*w*1.08,h+0.22*Math.sin(v*Math.PI)-0.16*Math.sin(u*Math.PI)*Math.sin(v*Math.PI)+(v>0.5?0.18:0),(v*2-1)*d*1.1];
    k.mat(MAT.TIMBER,{color:[0.20,0.13,0.07],seed:0.2});for(const a of [-1,1])for(const b of [-1,1])k.cyl(a*w,-0.4,b*d,0.045,0.04,h+0.45+(b>0?0.18:0),6);
    for(let i=0;i<n;i++){k.mat(MAT.CLOTH,{color:i&1?cream:c,seed:0.3});for(let j=0;j<m;j++){const a=P(i/n,j/m),b=P((i+1)/n,j/m),e=P((i+1)/n,(j+1)/m),g=P(i/n,(j+1)/m);k.quad(a,g,e,b);k.quad(b,e,g,a)}const a=P(i/n,0),b=P((i+1)/n,0),D=q=>[q[0],q[1]-0.26,q[2]-0.02];k.quad(b,a,D(a),D(b));k.quad(a,b,D(b),D(a))}
    k.mat(MAT.CLOTH,{color:tone(c,0.8),seed:0.6});k.box(-1.3,0.005,-1,1.3,0.03,1,{faces:'nwest'});if(lod)return;k.mat(MAT.CLOTH,{color:cream,seed:0.6});for(const s of [-1,1])k.box(-1.3,0.031,s*0.86-0.05,1.3,0.034,s*0.86+0.05,{faces:'t'});
    k.mat(MAT.TIMBER,{color:[0.22,0.13,0.065],seed:0.7});for(const a of [-0.85,0.75])for(const b of [0.15,0.75])k.box(a-0.04,0,b-0.04,a+0.04,0.34,b+0.04,{faces:'nswe'});k.box(-0.95,0.3,0.1,0.85,0.38,0.82);k.mat(MAT.CLOTH,{color:tone(cream,0.95),seed:0.1});k.box(-0.93,0.38,0.12,0.83,0.5,0.8,{bevel:0.05});k.mat(MAT.CLOTH,{color:c,seed:0.8});k.sphere(-0.72,0.58,0.45,0.2,0.13,0.3,{seg:10,rings:6});
    k.mat(MAT.TIMBER,{color:[0.22,0.13,0.065],seed:0.9});k.cyl(0.2,0,-0.45,0.05,0.05,0.36,6);k.cyl(0.2,0.36,-0.45,0.36,0.36,0.04,12);k.mat(MAT.TILE,{color:[0.40,0.17,0.08],seed:R()});k.lathe([[0.05,0.4],[0.1,0.5],[0.04,0.64],[0.06,0.7]],8,{x:0.1,z:-0.5});k.mat(MAT.PAINT,{color:[0.55,0.12,0.05]});for(let i=0;i<4;i++)k.sphere(0.34+0.05*(i%2),0.44,-0.4+0.05*(i>>1),0.04,0.04,0.04,{seg:6,rings:4})},
  // a skiff drawn up on the sand, keel up
  skiff(k,it,R,lod){const L=3.9,W=0.72,c=[[0.10,0.20,0.24],[0.34,0.07,0.045],[0.42,0.36,0.24],[0.10,0.20,0.10]][it.seed*4|0],n=lod?6:12,m=lod?3:6;lean(k,0.02,0.09);const P=(i,j)=>{const t=i/n*2-1,e=Math.sqrt(Math.max(0,1-Math.pow(Math.abs(t),2.6))),a=Math.PI*j/m;return [-Math.cos(a)*W*e,0.04+Math.pow(Math.sin(a),0.75)*0.6*(0.35+0.65*e),t*L/2]};
    for(let j=0;j<m;j++){k.mat(MAT.TIMBER,{color:tone(j===0||j===m-1?[0.5,0.44,0.32]:c,0.85+R()*0.3),seed:R()});for(let i=0;i<n;i++)k.quad(P(i,j),P(i+1,j),P(i+1,j+1),P(i,j+1))}
    k.mat(MAT.TIMBER,{color:[0.17,0.11,0.06],seed:0.4});k.tube(Array.from({length:9},(_,i)=>{const p=P(i/8*n,m/2);return [0,p[1]+0.03,p[2]]}),0.04,{seg:5});for(const s of [-1,1])k.tube([[1.0,0.06,s*0.2-1.2],[1.1,0.06,s*0.24+1.3]],0.025,{seg:5})},
  *head(k,it,R,lod){lean(k,it.tx??0,it.tz??0);yield*colossusSteps(k,{part:'head',s:it.s??17,seed:it.seed,lod})},
  *hand(k,it,R,lod){lean(k,it.tx??0,it.tz??0);yield*colossusSteps(k,{part:'hand',s:it.s??17,seed:it.seed,lod})},
};
export function*waysideSteps(parts,lod=0){const k=new Kit();for(const it of parts){k.push(it.world?null:{x:it.x,y:it.y,z:it.z,yaw:it.yaw||0});const g=WAYSIDE[it.kind](k,it,mulberry32((it.seed*1e6)>>>0),lod);if(g?.next)yield*g;k.pop();yield}return yield*k.buildSteps()}
const ALONE={flags:{world:true,stones:Array.from({length:15},(_,i)=>[(i%3-1)*0.75,0,(i/3|0)*0.7-1.4,0.72,0.66,0.1*(i%2),0,0])},stones:{world:true,list:[[0,0.2,0,0.6],[0.9,0.1,0.3,0.35],[-0.7,0.05,0.4,0.25]]},edge:{world:true,water:0,run:[[-3,0,0],[0,0,0.2],[3,0,0]]},milestone:{n:3}};
export const waysidePiece=({kind='column',seed=0.4,lod=0}={})=>{const g=waysideSteps([{kind,x:0,y:0,z:0,seed,...ALONE[kind]}],lod);for(;;){const s=g.next();if(s.done)return s.value}};
