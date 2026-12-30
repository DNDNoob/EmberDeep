// What the public restrooms are made of (src/aritor/civic/latrines.js). Pure, like aritor-bath-kit.js: it draws on the brush it is handed.
//   LATRINE   furniture, taken with latrineKit('keybench','gutter',..)
//   SEAT      how far apart the seats of a bench are, its height and depth; seatsOf(w) -> where they are along a bench w long
//   scratch(B,text,x,y,z,h)   letters scratched into plaster, looking -z          scratchWidth(text,h)
import {TAU} from '../lib/math.js';
import {mulberry32,hashStr} from '../lib/rng.js';
const PI=Math.PI,MARBLE=[0.60,0.55,0.46],WHITE=[0.68,0.64,0.56],WORN=[0.50,0.45,0.37],DEEP=[0.012,0.016,0.017],WATER=[0.05,0.17,0.17],CLAY=[0.40,0.155,0.07],OAK=[0.20,0.11,0.05],DARK=[0.11,0.062,0.03],BRONZE=[0.42,0.27,0.10],SPONGE=[0.52,0.36,0.11],LINEN=[0.60,0.55,0.44];
export const SEAT={pitch:0.8,h:0.47,d:0.62};
export const seatsOf=w=>{const n=Math.max(1,Math.floor((w-0.1)/SEAT.pitch));return Array.from({length:n},(_,i)=>(i-(n-1)/2)*SEAT.pitch)};
const P=(w,d,h,draw,seats)=>({size:[w,d,h],draw,seats});

/* ---------- scratched letters: strokes on a grid 4 wide and 6 high ---------- */
const FACE={A:['0 0 2 6 4 0','.8 2.4 3.2 2.4'],B:['0 0 0 6 3 5.6 3.2 4 0 3.2 3.6 2.6 3.6 .6 0 0'],C:['4 5.2 2 6 0 4 0 2 2 0 4 .8'],D:['0 0 0 6 2.6 5.4 4 3 2.6 .6 0 0'],E:['4 0 0 0 0 6 4 6','0 3.1 3 3.1'],F:['0 0 0 6 4 6','0 3.1 3 3.1'],
  G:['4 5.2 2 6 0 4 0 2 2 0 4 .8 4 2.6 2.4 2.6'],H:['0 0 0 6','4 0 4 6','0 3 4 3'],I:['2 0 2 6'],J:['3 6 3 1 1.6 0 .2 1'],K:['0 0 0 6','4 6 0 2.8 4 0'],L:['0 6 0 0 3.6 0'],M:['0 0 .4 6 2 2 3.6 6 4 0'],N:['0 0 0 6 4 0 4 6'],O:['2 0 0 1.8 0 4.2 2 6 4 4.2 4 1.8 2 0'],
  P:['0 0 0 6 3.4 5.6 3.6 3.8 0 3'],Q:['2 0 0 1.8 0 4.2 2 6 4 4.2 4 1.8 2 0','2.4 1.6 4.2 -.6'],R:['0 0 0 6 3.4 5.6 3.6 3.9 0 3.1 4 0'],S:['4 5.2 2 6 .2 4.8 3.8 1.6 2 0 0 .8'],T:['0 6 4 6','2 6 2 0'],U:['0 6 0 1.4 2 0 4 1.4 4 6'],V:['0 6 2 0 4 6'],W:['0 6 .8 0 2 4 3.2 0 4 6'],X:['0 0 4 6','0 6 4 0'],Y:['0 6 2 3 4 6','2 3 2 0'],Z:['0 6 4 6 0 0 4 0'],
  '.':['1 0 1.4 .3'],',':['1.4 .4 .8 -.8'],"'":['1.4 6 1.1 4.8'],'!':['1.4 6 1.4 1.8','1.3 .1 1.5 .5'],'?':['.4 5 2 6 3.6 4.8 2 3 2 1.8','1.9 .1 2.1 .5'],'-':['.8 3 3.2 3'],1:['1 4.8 2 6 2 0'],2:['.2 4.8 2 6 3.8 4.6 0 0 4 0'],3:['.2 5.4 2 6 3.6 4.6 1.6 3.2 3.8 1.6 2 0 .2 .8'],4:['3 0 3 6 0 2 4 2'],5:['3.8 6 .6 6 .4 3.4 3 3.6 3.8 1.6 2 0 .2 .8'],6:['3.4 6 .4 3 .4 1 2 0 3.8 1.4 2 3 .5 2.2'],7:['0 6 4 6 1.4 0'],8:['2 3.2 .4 4.6 2 6 3.6 4.6 2 3.2 0 1.6 2 0 4 1.6 2 3.2'],9:['.6 0 3.6 3 3.6 5 2 6 .2 4.6 2 3 3.5 3.8'],0:['2 0 0 1.8 0 4.2 2 6 4 4.2 4 1.8 2 0']};
const LINES=Object.fromEntries(Object.entries(FACE).map(([k,v])=>[k,v.map(s=>{const n=s.split(' ').map(Number);return Array.from({length:n.length/2},(_,i)=>[n[i*2],n[i*2+1]])})]));
const wide=c=>c===' '?3:c==='I'?3.4:/[.,'!]/.test(c)?2.6:5.4;
export const scratchWidth=(text,h)=>[...text].reduce((w,c)=>w+wide(c),0)*h/6;
export function scratch(B,text,x,y,z,h,{R=()=>0.5,t=0.09,wild=1}={}){
  const u=h/6,W=scratchWidth(text,h);let at=W/2;   // seen from -z, x runs right to left
  for(const c of text){
    const w=wide(c)*u,tilt=(R()-0.5)*0.14*wild,dy=(R()-0.5)*u*0.9*wild,k=1+(R()-0.5)*0.16*wild;
    for(const L of LINES[c]||[])for(let i=1;i<L.length;i++){
      const [[a,b],[p,q]]=[L[i-1],L[i]].map(([m,n])=>[x+at-(m*k+n*tilt)*u,y+dy+n*k*u]),l=Math.hypot(p-a,q-b)||1,nx=-(q-b)/l*u*t*2,ny=(p-a)/l*u*t*2,e=0.25*u*wild/l,A=[a-(p-a)*e,b-(q-b)*e],C=[p+(p-a)*e,q+(q-b)*e];
      B.k.quad([A[0]+nx,A[1]+ny,z],[C[0]+nx*0.6,C[1]+ny*0.6,z],[C[0]-nx*0.6,C[1]-ny*0.6,z],[A[0]-nx,A[1]-ny,z]);B.k.quad([A[0]-nx,A[1]-ny,z],[C[0]-nx*0.6,C[1]-ny*0.6,z],[C[0]+nx*0.6,C[1]+ny*0.6,z],[A[0]+nx,A[1]+ny,z])}
    at-=w}
}

/* ---------- pictures for painted walls ---------- */
const flat=(B,pts,z)=>B.k.poly(pts.map(([x,y])=>[x,y,z]),[0,0,-1]);
const blob=(B,x,y,rx,ry,z,n=10,a=0)=>flat(B,Array.from({length:n},(_,i)=>{const t=i/n*TAU,c=Math.cos(t)*rx,s=Math.sin(t)*ry;return [x+c*Math.cos(a)-s*Math.sin(a),y+c*Math.sin(a)+s*Math.cos(a)]}),z);
const PAINTED={
  // a dolphin over two waves
  dolphin(B,x,y,s,z){B.paint([0.06,0.17,0.24],0.8);const c=Array.from({length:9},(_,i)=>{const t=i/8,a=PI*(0.93-t*0.86);return [x+Math.cos(a)*0.34*s,y+Math.sin(a)*0.24*s-0.06*s,0.075*s*Math.sin(Math.min(1,t*1.25+0.12)*PI*0.92)+0.008*s]});
    flat(B,[...c.map(([a,b,r])=>[a,b+r]),...c.slice().reverse().map(([a,b,r])=>[a,b-r*0.8])],z);const [tx,ty]=c[8],[hx,hy]=c[0];flat(B,[[tx,ty+0.02*s],[tx+0.12*s,ty+0.03*s],[tx+0.03*s,ty-0.03*s],[tx+0.05*s,ty-0.14*s],[tx-0.03*s,ty-0.02*s]],z);flat(B,[[hx,hy+0.02*s],[hx-0.09*s,hy-0.05*s],[hx,hy-0.03*s]],z);flat(B,[[x-0.02*s,y+0.24*s],[x+0.06*s,y+0.34*s],[x+0.10*s,y+0.21*s]],z);B.paint(WHITE,0.8);blob(B,c[1][0],c[1][1]+0.012*s,0.011*s,0.011*s,z-0.002,6);
    B.paint([0.08,0.26,0.27],0.8);for(const [j,o] of [[0,0],[1,0.5]])for(let i=-4;i<4;i++){const a=x+(i+o)*0.1*s,b=y-(0.27+j*0.07)*s;flat(B,[[a,b],[a+0.05*s,b+0.035*s],[a+0.1*s,b],[a+0.05*s,b+0.016*s]],z)}},
  // a small wild dragon on a twig with fruit (Setil has no birds, docs/aritor.md "The animals")
  whelp(B,x,y,s,z){B.paint([0.13,0.16,0.05],0.8);flat(B,[[x-0.36*s,y-0.16*s],[x+0.36*s,y-0.12*s],[x+0.36*s,y-0.135*s],[x-0.36*s,y-0.18*s]],z);for(let i=0;i<7;i++){const a=x+(i/6-0.5)*0.66*s;blob(B,a,y-0.145*s+(i&1?0.055:-0.055)*s,0.055*s,0.02*s,z-0.001,6,i&1?0.9:-0.9)}
    const G=[0.10,0.27,0.30],F=(z,...pts)=>flat(B,pts.map(([a,b])=>[x+a*s,y+b*s]),z);
    // the wing behind, raised: three ribs with a scalloped edge
    B.paint([0.45,0.20,0.06],0.8);F(z-0.002,[0.03,0.02],[-0.06,0.34],[-0.13,0.20],[-0.08,0.04]);F(z-0.002,[-0.06,0.34],[-0.28,0.27],[-0.23,0.15],[-0.13,0.20]);F(z-0.002,[-0.13,0.20],[-0.23,0.15],[-0.25,0.06],[-0.08,0.04]);
    // body, tail with its barb, neck, long head with a horn, two feet
    B.paint(G,0.8);blob(B,x,y,0.14*s,0.075*s,z-0.003,12,0.4);F(z-0.003,[-0.08,0.0],[-0.24,-0.10],[-0.34,-0.05],[-0.335,-0.075],[-0.24,-0.145],[-0.05,-0.07]);F(z-0.003,[-0.32,-0.075],[-0.39,-0.02],[-0.33,0.005]);
    F(z-0.004,[0.06,0.06],[0.13,0.20],[0.19,0.19],[0.13,0.0]);F(z-0.004,[0.12,0.21],[0.17,0.235],[0.29,0.175],[0.285,0.155],[0.17,0.155]);F(z-0.004,[0.13,0.21],[0.07,0.29],[0.165,0.235]);F(z-0.003,[0.0,-0.05],[0.05,-0.05],[0.04,-0.14],[0.01,-0.14]);F(z-0.003,[0.07,-0.03],[0.11,-0.01],[0.12,-0.13],[0.09,-0.13]);
    B.paint([0.55,0.34,0.05],0.8);blob(B,x+0.175*s,y+0.203*s,0.011*s,0.011*s,z-0.006,6);
    B.paint([0.50,0.08,0.04],0.8);for(const q of [-0.28,-0.2,0.27])blob(B,x+q*s,y-0.22*s,0.032*s,0.034*s,z-0.003,8)},
  // a jug between two sprigs
  jug(B,x,y,s,z){B.paint([0.36,0.12,0.05],0.8);const r=[[0.05,-0.22],[0.13,-0.10],[0.15,0.02],[0.09,0.13],[0.045,0.17],[0.045,0.23],[0.075,0.26]];flat(B,[...r.map(([a,b])=>[x+a*s,y+b*s]),...r.slice().reverse().map(([a,b])=>[x-a*s,y+b*s])],z-0.002);B.paint([0.02,0.02,0.02],0.8);flat(B,[[x-0.148*s,y+0.0],[x+0.148*s,y],[x+0.15*s,y+0.03*s],[x-0.15*s,y+0.03*s]],z-0.004);
    B.paint([0.11,0.17,0.06],0.8);for(const e of [-1,1])for(let i=0;i<6;i++){const t=i/5,a=x+e*(0.2+t*0.12)*s,b=y+(-0.2+t*0.42)*s;blob(B,a+e*0.025*s,b,0.05*s,0.017*s,z,6,e*0.7);blob(B,a-e*0.03*s,b+0.03*s,0.05*s,0.017*s,z,6,PI-e*0.6)}},
};
const sponge=(B,x,y,z,dx,dz,l=0.52)=>{B.wood([0.34,0.22,0.10]).rod([[x,y,z],[x+dx*l,y+l*0.95,z+dz*l]],0.011,5);B.cloth(SPONGE.map(v=>v*(0.8+B.R()*0.4)));B.ball(x,y,z,0.05,0.062,0.05,8,6).ball(x+0.018,y+0.03,z-0.012,0.036,0.036,0.036,6,4)};
const flame=(B,x,y,z)=>{B.glow([1,0.5,0.1]).ball(x,y+0.03,z,0.016,0.038,0.016,6,4)};

export const LATRINE={
  // the long marble bench: keyholes in the seat and down its face, the dark and the running water under it. end: 'l' 'r' 'lr' a carved end piece
  // (marble in one piece: mark 1 leaves out the joints of laid blocks, aritor/material.js)
  keybench:P(4,SEAT.d,SEAT.h,function*(B,it){
    const L=it.L,h=SEAT.h,D=SEAT.d,at=seatsOf(L),c=it.m||WHITE,edge=[-L/2,...at.slice(1).map((v,i)=>(v+at[i])/2),L/2],zf=-D/2,r=0.115,zc=-0.015,slot=0.046,T=0.07;
    // the channel under it
    B.m(1,DEEP,0,0.12).box(-L/2,0.03,-D/2+0.05,L/2,0.05,D/2,'t');B.m(9,WATER,0,0.3).box(-L/2,0.05,-D/2+0.16,L/2,0.115,D/2-0.12,'t');B.m(1,DEEP,0,0.1);B.k.quad([L/2,0,D/2-0.07],[-L/2,0,D/2-0.07],[-L/2,h-T/2,D/2-0.07],[L/2,h-T/2,D/2-0.07]);
    const cut=z=>{const q=z-zc;return Math.max(q<-r*0.75?slot:0,Math.abs(q)<r?Math.sqrt(r*r-q*q):0)},Z=[zf,-0.2,zc-r*0.93,...[-0.75,-0.5,-0.2,0.1,0.4,0.65,0.85,0.97,1].map(q=>zc+q*r),D/2];
    for(const [i,x] of at.entries()){
      const a=edge[i],b=edge[i+1],v=0.93+B.R()*0.10,m=c.map(q=>q*v);B.m(2,m,1,0.8);
      // the top, round the hole; its lip and the thickness of the slab
      for(let j=0;j<Z.length-1;j++){const z0=Z[j],z1=Z[j+1],w0=j===Z.length-2?0:Math.max(cut(z0),j<2?slot:0),w1=j>=Z.length-3?0:Math.max(cut(z1),j<1?slot:0);
        B.m(2,m,1,0.8);B.k.quad([a,h,z1],[x-w1,h,z1],[x-w0,h,z0],[a,h,z0]);B.k.quad([x+w1,h,z1],[b,h,z1],[b,h,z0],[x+w0,h,z0]);
        if(w0||w1){B.m(2,WORN,1,0.55);B.k.quad([x-w1,h-T,z1],[x-w0,h-T,z0],[x-w0,h,z0],[x-w1,h,z1]);B.k.quad([x+w0,h-T,z0],[x+w1,h-T,z1],[x+w1,h,z1],[x+w0,h,z0])}}
      B.m(2,m,1,0.76);const y0=0.13,f=(p,q,lo,hi)=>B.k.quad([q,lo,zf],[p,lo,zf],[p,hi,zf],[q,hi,zf]);
      f(a,x-slot,0,h-0.05);f(x+slot,b,0,h-0.05);f(x-slot,x+slot,0,y0);B.m(2,WORN,1,0.4);B.k.quad([x-slot,y0,zf+T],[x-slot,y0,zf],[x-slot,h,zf],[x-slot,h,zf+T]);B.k.quad([x+slot,y0,zf],[x+slot,y0,zf+T],[x+slot,h,zf+T],[x+slot,h,zf]);
      // a molding under the front edge, and a joint between two slabs
      B.m(2,m,1,0.8);B.box(a,h-0.055,zf-0.028,x-slot,h,zf).box(x+slot,h-0.055,zf-0.028,b,h,zf);if(i){B.m(1,[0.16,0.14,0.11],0,0.4).box(a-0.003,0,zf-0.0295,a+0.003,h+0.001,D/2)}
      if(i%3===2)yield}
    B.m(2,MARBLE,0,0.6).box(-L/2,h,D/2-0.045,L/2,h+0.13,D/2);
    for(const s of [-1,1]){const x=s*L/2;B.m(2,MARBLE,0,0.66).box(Math.min(x,x-s*0.03),0,zf,Math.max(x,x-s*0.03),h-0.01,D/2);
      // a carved end: a dolphin nose down, its tail for an armrest
      if((it.end||'').includes(s<0?'l':'r')){B.m(2,WHITE,0,0.74);B.k.tube([[x,0.10,zf+0.02],[x,0.30,zf-0.045],[x,0.50,zf+0.03],[x,0.63,zf+0.20],[x,0.66,zf+0.40],[x,0.72,D/2-0.06]],t=>0.075-0.045*t,{seg:9});B.ball(x,0.115,zf+0.03,0.07,0.09,0.09,9,6).ball(x,0.05,zf-0.02,0.035,0.05,0.045,7,5);B.ball(x,0.55,zf-0.03,0.02,0.06,0.05,6,4);for(const e of [-1,1])B.ball(x+e*0.065,0.15,zf-0.02,0.012,0.012,0.012,5,3);B.ball(x,0.77,D/2-0.06,0.10,0.03,0.05,8,4)}}
  }),
  // the small channel at the feet: two low curbs of stone, the water between them is civic/water.js's (def.runs)
  gutter:P(4,0.3,0,(B,it)=>{const L=it.L;B.m(1,[0.05,0.06,0.055],0,0.4);B.k.quad([-L/2,0.004,0.09],[L/2,0.004,0.09],[L/2,0.004,-0.09],[-L/2,0.004,-0.09]);B.m(2,MARBLE,0,0.66);for(const s of [-1,1])B.k.box(-L/2,0,s*0.115-0.03,L/2,0.028,s*0.115+0.03,{bevel:0.008})}),
  // painted plaster along a wall: a dark foot, tall panels in thin frames with a little picture in each, a band of waves, a red line above
  // (bare: the panels left without a picture, where somebody has written)
  fresco:P(4,0.05,0,function*(B,it){
    const L=it.L,H=it.hh??2.5,n=Math.max(1,Math.round(L/(it.pw??1.5))),w=L/n,R=mulberry32(hashStr('fresco'+(it.seed??1)+L)),[F,G,E]=({red:[[0.30,0.045,0.025],[0.52,0.33,0.09],[0.055,0.05,0.05]],blue:[[0.045,0.10,0.15],[0.50,0.43,0.29],[0.24,0.05,0.03]],green:[[0.055,0.12,0.075],[0.53,0.40,0.19],[0.22,0.055,0.03]],ocher:[[0.46,0.27,0.06],[0.30,0.05,0.03],[0.05,0.05,0.05]]})[it.t||'red'],y0=it.y0??0.62,z=-0.012,Q=(a,b,lo,hi,c,e=0)=>{B.paint(c,0.7);B.k.quad([b,lo,z-e*2],[a,lo,z-e*2],[a,hi,z-e*2],[b,hi,z-e*2])},nm=Object.keys(PAINTED);
    Q(-L/2,L/2,0.18,y0,E);Q(-L/2,L/2,y0,y0+0.045,WHITE,0.001);Q(-L/2,L/2,y0+0.045,H-0.30,G);
    for(let i=0;i<n;i++){const a=-L/2+i*w+0.09,b=a+w-0.18,lo=y0+0.13,hi=H-0.40;Q(a,b,lo,hi,F.map(v=>v*(0.93+R()*0.14)),0.002);for(const [p,q,m,o] of [[a+0.05,b-0.05,lo+0.05,lo+0.063],[a+0.05,b-0.05,hi-0.063,hi-0.05],[a+0.05,a+0.063,lo+0.05,hi-0.05],[b-0.063,b-0.05,lo+0.05,hi-0.05]])Q(p,q,m,o,it.t==='ocher'?F.map(v=>v*0.35):[0.60,0.50,0.30],0.004);
      const s=Math.min(w-0.5,hi-lo-0.35,1.0);if(s>0.3&&!it.bare?.includes(i)){B.paint(G.map(v=>Math.min(0.7,v*1.12)),0.7);const X=(a+b)/2,Y=lo+(hi-lo)*0.54,fw=s*0.46,fh=s*0.44;Q(X-fw,X+fw,Y-fh,Y+fh,[0.58,0.52,0.39],0.005);PAINTED[it.pic||nm[(i+(it.seed??0))%nm.length]](B,X,Y+0.02*s,s*0.98,z-0.014)}yield}
    // the band of running waves
    Q(-L/2,L/2,H-0.30,H,[0.60,0.54,0.41],0.001);B.paint(F.map(v=>v*0.9),0.7);const m=Math.round(L/0.24),d=L/m;for(let i=0;i<m;i++){const x=-L/2+i*d,y=H-0.255,s=d;flat(B,[[x,y],[x+s,y],[x+s*0.97,y+0.05],[x+s*0.72,y+0.12],[x+s*0.42,y+0.16],[x+s*0.12,y+0.13],[x+s*0.06,y+0.075],[x+s*0.26,y+0.085],[x+s*0.36,y+0.055],[x+s*0.2,y+0.02]],z-0.006)}
    Q(-L/2,L/2,H-0.265,H-0.25,F,0.004);B.m(2,WHITE,0,0.7).k.box(-L/2,H,-0.05,L/2,H+0.055,0,{bevel:0.012});
    for(let i=0;i<L*0.6;i++){const x=(R()-0.5)*L*0.96,y=y0+R()*R()*(H-y0-0.4),s=0.025+R()*R()*0.08;B.paint([0.44,0.38,0.28],0.6);flat(B,Array.from({length:11},(_,j)=>{const a=j/11*TAU,q=s*(j&1?0.35+R()*0.5:0.7+R()*0.7);return [x+Math.cos(a)*q,y+Math.sin(a)*q*0.7]}),z-0.020)}   // where the plaster has chipped
  }),
  // something written on the wall
  scrawl:P(1,0.02,0,(B,it)=>{const R=mulberry32(hashStr(it.t)),lines=it.t.split('/'),h=it.s??0.075;B.paint(it.c||[0.66,0.60,0.47],0.75);lines.forEach((l,i)=>scratch(B,l,(R()-0.5)*0.06,-i*h*1.65,-0.028,h,{R}))}),
  // painted over a door: a word in red capitals on a white board of plaster
  lettered:P(1.4,0.04,0,(B,it)=>{const h=it.s??0.17,w=scratchWidth(it.t,h);B.m(2,WHITE,0,0.75).k.box(-w/2-0.12,-0.08,-0.035,w/2+0.10,h+0.08,0,{bevel:0.01});B.paint([0.36,0.035,0.02],0.75);scratch(B,it.t,-0.02,0,-0.038,h,{t:0.19,wild:0.12})}),
  // a round basin on a fluted foot, a bronze spout in its middle; the water in it is still, what falls into it is not
  laver:P(1.5,1.5,1,function*(B,it){const s=it.s??1;B.m(2,MARBLE,0,0.6);B.k.cyl(0,0,0,0.62*s,0.58*s,0.13,24);B.m(2,WHITE,0,0.72).turned(0,0.13,0,[[0.34*s,0],[0.30*s,0.06],[0.20*s,0.13],[0.17*s,0.40],[0.24*s,0.50],[0.60*s,0.62],[0.74*s,0.72],[0.76*s,0.76],[0.72*s,0.775],[0.66*s,0.70],[0.2*s,0.62]],32);yield;
    for(let i=0;i<16;i++){const a=i/16*TAU;B.k.tube([[Math.cos(a)*0.20*s,0.28,Math.sin(a)*0.20*s],[Math.cos(a)*0.175*s,0.52,Math.sin(a)*0.175*s]],0.018,{seg:5})}
    for(const [i,r] of [0.70,0.56,0.42,0.28].entries()){B.m(9,[[0.13,0.24,0.23],[0.085,0.20,0.20],[0.055,0.165,0.17],[0.04,0.135,0.145]][i],0,0.8);B.k.disc(0,0.845+i*0.0012,0,r*s,32)}yield;
    B.m(5,BRONZE,0,0.75).turned(0,0.8,0,[[0.10,0],[0.07,0.05],[0.045,0.12],[0.05,0.24],[0.10,0.30],[0.11,0.33],[0.06,0.36],[0.001,0.40]],14);
    for(let i=0;i<4;i++){const a=(i+0.5)/4*TAU,c=Math.cos(a),n=Math.sin(a);B.m(5,BRONZE,0,0.75);B.ball(c*0.10,1.10,n*0.10,0.035,0.035,0.035,7,5);B.m(9,[0.24,0.40,0.41],0,0.85);B.k.tube([[c*0.12,1.10,n*0.12],[c*0.22,1.09,n*0.22],[c*0.33,0.99,n*0.33],[c*0.38,0.85,n*0.38]],t=>0.016-0.005*t,{seg:6,caps:false});B.paint([0.48,0.54,0.52],0.8);for(let j=0;j<6;j++){const b=j/6*TAU;B.ball(c*0.38+Math.cos(b)*0.045,0.853,n*0.38+Math.sin(b)*0.045,0.014,0.008,0.014,5,3)}}}),
  // against a wall: a lion's face of bronze, a long trough of stone under it
  washtrough:P(1.8,0.55,0.8,function*(B,it){const L=it.L,D=0.5;B.m(2,MARBLE,0,0.66).k.box(-L/2,0.95,0.17,L/2,1.95,0.27,{bevel:0.02});B.m(2,WHITE,0,0.72).k.box(-L/2-0.05,1.95,0.10,L/2+0.05,2.04,0.27,{bevel:0.02});
    B.m(2,WHITE,0,0.7);for(const s of [-1,1])B.k.box(s*(L/2-0.28)-0.10,0,-0.14,s*(L/2-0.28)+0.10,0.45,0.2,{bevel:0.02});B.k.box(-L/2,0.45,-D/2,L/2,0.58,0.27,{bevel:0.025});B.k.box(-L/2,0.58,-D/2,L/2,0.80,-D/2+0.07,{bevel:0.02});for(const s of [-1,1])B.k.box(s*L/2-(s>0?0.08:0),0.58,-D/2,s*L/2+(s>0?0:0.08),0.80,0.2,{bevel:0.02});B.m(9,[0.06,0.16,0.165],0,0.8);B.k.quad([-L/2+0.06,0.74,0.2],[L/2-0.06,0.74,0.2],[L/2-0.06,0.74,-D/2+0.05],[-L/2+0.06,0.74,-D/2+0.05]);yield;
    for(const x of L>1.5?[-0.45,0.45]:[0]){B.m(5,BRONZE,0,0.7);for(let i=0;i<12;i++){const a=i/12*TAU;B.ball(x+Math.cos(a)*0.145,1.42+Math.sin(a)*0.145,0.14,0.05,0.05,0.045,6,4)}B.ball(x,1.42,0.12,0.145,0.145,0.085,12,8).ball(x,1.38,0.035,0.065,0.055,0.05,8,5).ball(x-0.055,1.475,0.045,0.02).ball(x+0.055,1.475,0.045,0.02);B.paint([0.03,0.025,0.02]).ball(x,1.355,0.005,0.032,0.02,0.03,7,4);
      B.m(9,[0.24,0.40,0.41],0,0.85);B.k.tube([[x,1.355,-0.01],[x,1.30,-0.055],[x,1.05,-0.08],[x,0.745,-0.085]],t=>0.02-0.006*t,{seg:6,caps:false});B.paint([0.48,0.54,0.52],0.8);for(let j=0;j<7;j++){const b=j/7*TAU;B.ball(x+Math.cos(b)*0.05,0.748,-0.085+Math.sin(b)*0.05,0.016,0.009,0.016,5,3)}}
    if(it.linen){B.wood(OAK).rod([[-L/2+0.08,1.80,0.10],[L/2-0.08,1.80,0.10]],0.016,6);for(const x of [-L*0.36,L*0.36])B.cloth(LINEN,0.75).k.box(x-0.13,1.32,0.075,x+0.13,1.815,0.125,{bevel:0.02})}}),
  // sponges on sticks, standing in a trough of water with vinegar
  sponges:P(0.75,0.34,0.5,(B,it)=>{B.m(2,MARBLE,0,0.66).k.box(-0.36,0,-0.15,0.36,0.10,0.15,{bevel:0.015});B.m(2,WHITE,0,0.7);B.k.box(-0.36,0.10,-0.15,0.36,0.34,-0.10,{bevel:0.012});B.k.box(-0.36,0.10,0.10,0.36,0.34,0.15,{bevel:0.012});for(const s of [-1,1])B.k.box(s>0?0.31:-0.36,0.10,-0.10,s>0?0.36:-0.31,0.34,0.10,{bevel:0.012});B.m(9,[0.10,0.15,0.11],0,0.7).k.quad([-0.32,0.27,0.11],[0.32,0.27,0.11],[0.32,0.27,-0.11],[-0.32,0.27,-0.11]);for(let i=0;i<5;i++){const x=-0.25+i*0.125;sponge(B,x,0.27,(i%2-0.5)*0.06,(B.R()-0.5)*0.3,0.30)}}),
  // fresh ones in a tall jar
  spongejar:P(0.36,0.36,0.6,(B)=>{B.paint(CLAY,0.7).turned(0,0,0,[[0.10,0],[0.15,0.18],[0.155,0.32],[0.10,0.46],[0.12,0.50],[0.095,0.50],[0.08,0.40]],14);B.paint([0.03,0.025,0.02],0.6).ring(0,0.33,0,0.156,0.008,18,true);for(let i=0;i<5;i++){const a=i/5*TAU+0.4;B.wood([0.34,0.22,0.10]).rod([[Math.cos(a)*0.03,0.2,Math.sin(a)*0.03],[Math.cos(a)*0.12,0.74+i*0.02,Math.sin(a)*0.12]],0.010,5);B.cloth(SPONGE.map(v=>v*(0.85+B.R()*0.4))).ball(Math.cos(a)*0.125,0.77+i*0.02,Math.sin(a)*0.125,0.048,0.06,0.048,8,6)}}),
  // the attendant's bowl on its stand, with what people thought it was worth
  tipbowl:P(0.42,0.42,0.8,(B)=>{B.m(2,MARBLE,0,0.66).turned(0,0,0,[[0.20,0],[0.19,0.05],[0.09,0.12],[0.075,0.52],[0.13,0.62],[0.20,0.66],[0.20,0.70],[0.001,0.70]],14);B.m(5,BRONZE,0,0.75).turned(0,0.70,0,[[0.05,0],[0.11,0.02],[0.155,0.07],[0.165,0.085],[0.145,0.08],[0.001,0.035]],18);B.m(13,[0.55,0.52,0.42]);for(let i=0;i<11;i++){const a=i*2.4,r=0.028*Math.sqrt(i);B.k.push({x:Math.cos(a)*r,y:0.742+(i%3)*0.008,z:Math.sin(a)*r,yaw:a});B.m(i%3?13:5,i%3?[0.55,0.52,0.42]:[0.62,0.46,0.14]);B.k.cyl(0,0,0,0.021,0.021,0.006,9);B.k.pop()}}),
  // mop and bucket, a rag over the rim
  mop:P(0.5,0.4,0,(B)=>{B.wood([0.24,0.14,0.07]).turned(-0.05,0,-0.02,[[0.13,0],[0.17,0.30],[0.155,0.30],[0.14,0.22],[0.001,0.21]],14);B.iron().ring(-0.05,0.08,-0.02,0.141,0.009,16,true).ring(-0.05,0.24,-0.02,0.164,0.009,16,true);B.m(9,[0.14,0.22,0.21],0,0.7).k.disc(-0.05,0.24,-0.02,0.145,16);B.iron();B.k.tube(Array.from({length:9},(_,i)=>{const a=i/8*PI;return [-0.05+Math.cos(a)*0.165,0.29+Math.sin(a)*0.15,-0.02]}),0.007,{seg:5});B.cloth(LINEN,0.7).k.box(-0.17,0.17,-0.20,-0.02,0.315,-0.175,{bevel:0.012});
    B.wood([0.36,0.24,0.12]).rod([[0.26,0.12,-0.10],[0.30,1.48,0.13]],0.014,6);B.cloth([0.50,0.46,0.37],0.7);for(let i=0;i<13;i++){const a=i/13*TAU;B.k.tube([[0.26,0.17,-0.10],[0.26+Math.cos(a)*0.09,0.11,-0.10+Math.sin(a)*0.08],[0.26+Math.cos(a)*0.14,0.018,-0.10+Math.sin(a)*0.12]],0.017,{seg:5})}}),
  // rosemary and thyme in a pot
  herbs:P(0.42,0.42,0.6,(B,it)=>{const s=it.s??1;B.paint(CLAY,0.7).turned(0,0,0,[[0.12*s,0],[0.17*s,0.20*s],[0.18*s,0.27*s],[0.20*s,0.28*s],[0.20*s,0.33*s],[0.165*s,0.33*s],[0.15*s,0.28*s]],14);B.m(4,[0.05,0.03,0.018],0,0.5).k.disc(0,0.30*s,0,0.165*s,12);
    for(let i=0;i<22;i++){const a=B.R()*TAU,l=(0.24+B.R()*0.26)*s,o=0.06+B.R()*0.17,x=Math.cos(a)*0.07*s,z=Math.sin(a)*0.07*s,X=x+Math.cos(a)*o*s,Z=z+Math.sin(a)*o*s;B.m(10,[[0.06,0.12,0.045],[0.10,0.16,0.09],[0.045,0.10,0.03]][i%3],0,0.8);B.k.tube([[x,0.30*s,z],[(x+X)/2,0.30*s+l*0.6,(z+Z)/2],[X,0.30*s+l,Z]],t=>(0.024-0.017*t)*s,{seg:4});for(let j=1;j<5;j++){const t=j/5;B.ball(x+(X-x)*t+(B.R()-0.5)*0.05*s,0.30*s+l*t,z+(Z-z)*t+(B.R()-0.5)*0.05*s,0.034*s,0.018*s,0.034*s,5,3)}if(i%5===0)B.paint([0.36,0.28,0.55],0.8).ball(X,0.31*s+l,Z,0.022*s,0.03*s,0.022*s,5,3)}}),
  // a bronze lamp of two flames on a wall arm, or hung on three chains (drop)
  oilamp:P(0.4,0.4,0,(B,it)=>{const hang=it.drop;B.iron();if(hang){for(let i=0;i<3;i++){const a=i/3*TAU;B.rod([[Math.cos(a)*0.13,0.04,Math.sin(a)*0.13],[0,0.42,0]],0.006,4)}B.rod([[0,0.42,0],[0,hang,0]],0.007,4)}else{B.k.tube([[0,-0.12,0.02],[0,-0.16,-0.10],[0,-0.06,-0.22],[0,0,-0.24]],0.014,{seg:6});B.m(5,BRONZE,0,0.7).ball(0,-0.12,0.0,0.06,0.09,0.02,9,5)}
    const z=hang?0:-0.24;B.m(5,BRONZE,0,0.75).turned(0,-0.03,z,[[0.03,0],[0.11,0.02],[0.135,0.055],[0.10,0.085],[0.03,0.095],[0.02,0.13],[0.001,0.14]],14);for(const s of [-1,1]){B.m(5,BRONZE,0,0.75).ball(s*0.15,0.03,z,0.055,0.024,0.034,8,5);flame(B,s*0.185,0.045,z)}}),
  // the niche in the wall and who stands in it: form one of aritor-monuments.js
  niche:P(1.1,0.5,0,function*(B,it,H){const s=it.s??0.36,y=0.95,r=0.42,top=y+1.0,A=Array.from({length:13},(_,i)=>{const a=i/12*PI;return [Math.cos(a)*r,top+Math.sin(a)*r]});
    // a shell-headed hollow drawn on the wall's face: its back dark blue, ribs of plaster, columns at the sides, a little roof
    B.paint([0.05,0.11,0.17],0.45);flat(B,[[r,y],[-r,y],[-r,top],...A.slice().reverse(),[r,top]],0.0);B.m(2,WHITE,0,0.6);for(let i=1;i<12;i+=1){const a=i/12*PI;B.k.tube([[0,top,-0.012],[Math.cos(a)*r,top+Math.sin(a)*r,-0.025]],t=>0.008+0.03*t,{seg:4})}
    B.m(2,WHITE,0,0.72).k.box(-0.62,y-0.10,-0.42,0.62,y,0.02,{bevel:0.015});for(const e of [-1,1]){B.k.box(e*0.38-0.05,y-0.32,-0.30,e*0.38+0.05,y-0.10,0,{bevel:0.02});B.k.column({h:top-y+0.1,r:0.052,order:'corinthian',seg:10,flutes:0,x:e*0.52,y,z:-0.10})}
    B.k.box(-0.64,top+0.10,-0.18,0.64,top+0.20,0.02,{bevel:0.01});B.k.tube(A.map(([a,b])=>[a,b,-0.03]),0.04,{seg:6,caps:false});B.k.poly([[0.66,top+0.46,-0.16],[-0.66,top+0.46,-0.16],[0,top+0.78,-0.16]],[0,0,-1]);B.k.box(-0.68,top+0.42,-0.19,0.68,top+0.48,0.02);for(const e of [-1,1])B.k.quad(...(e>0?[[0.70,top+0.47,0.02],[0.70,top+0.47,-0.2],[0,top+0.83,-0.2],[0,top+0.83,0.02]]:[[-0.70,top+0.47,-0.2],[-0.70,top+0.47,0.02],[0,top+0.83,0.02],[0,top+0.83,-0.2]]));yield;
    if(it.form)yield*H.statue(B,it.form,0,y,-0.20,s,it.m||[0.62,0.57,0.48],it.sink??1.35);
    // what people leave: a lamp, a coin or two, some flowers
    B.paint(CLAY,0.7).turned(-0.36,y,-0.33,[[0.03,0],[0.05,0.015],[0.03,0.035],[0.001,0.04]],10);flame(B,-0.36,y+0.035,-0.36);B.gold();for(const [a,b] of [[0.30,-0.35],[0.35,-0.31]])B.cyl(a,y,b,0.02,0.02,0.007,8);for(let i=0;i<5;i++)B.paint([[0.60,0.10,0.10],[0.65,0.42,0.06]][i&1],0.8).ball(0.42+(i%3)*0.03,y+0.03,-0.36+i*0.02,0.025,0.02,0.025,5,3)}),
  // where the water goes: a round grate of iron in a stone, in the ground outside
  grate:P(1.1,1.1,0,(B)=>{B.m(1,[0.33,0.29,0.22],0,0.8).k.box(-0.52,-0.3,-0.52,0.52,0.045,0.52,{bevel:0.03});B.paint([0.008,0.01,0.01],0.3).k.disc(0,0.047,0,0.40,20);B.iron().ring(0,0.055,0,0.40,0.022,22,true);for(let i=-3;i<=3;i++){const x=i*0.105,w=Math.sqrt(0.16-x*x);B.box(x-0.018,0.045,-w,x+0.018,0.068,w)}B.box(-0.39,0.045,-0.02,0.39,0.066,0.02)}),
  // a slim column that carries the edge of an open roof
  slim:P(0.34,0.34,3.4,(B,it)=>{B.m(2,it.m||WHITE,0,0.75);B.k.column({h:it.hh??3.4,r:it.r??0.13,order:it.order||'doric',seg:14,flutes:it.flutes??12});if(it.band){B.paint(it.band,0.7).cyl(0,0.14,0,(it.r??0.13)*1.03,(it.r??0.13)*1.02,0.85,14,false)}}),
};
export const latrineKit=(...n)=>Object.fromEntries(n.map(q=>[q,LATRINE[q]]));
// for the catalog: one of each, in rows
export const latrineDraw=(B,H)=>Object.keys(LATRINE).map((n,i)=>({n,x:(i%5)*2.6-5.2,z:(i/5|0)*2.6,draw:()=>LATRINE[n].draw(B,{L:n==='fresco'||n==='keybench'?2.4:n==='gutter'?2:LATRINE[n].size[0],D:LATRINE[n].size[1],y:0,end:'lr',t:n==='fresco'?'red':n==='scrawl'?'HANDS/FIRST':'WOMEN',form:'scholar'},H)}));
