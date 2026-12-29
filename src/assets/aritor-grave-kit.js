// The burial ground's pieces (src/aritor/civic/cemetery.js), out of doors and in the chapel. Pure, like aritor-civic-kit.js.
//   letters(B,text,x,y,z,h,{w})   words cut in stone, stroke by stroke, looking -z, x their middle, y their foot
//   GRAVES   furniture, taken with graveKit('headstone',..)
import {TAU} from '../lib/math.js';
import {blades,GREENS} from './aritor-wayside.js';
const PI=Math.PI,OLD=[0.27,0.255,0.21],PALE=[0.42,0.39,0.33],WHITE=[0.62,0.59,0.53],TURF=[0.055,0.088,0.022],SOIL=[0.085,0.055,0.033],OAK=[0.20,0.12,0.06],DARK=[0.11,0.062,0.03],LINEN=[0.55,0.50,0.40],MOSS=[0.075,0.10,0.025];
// capitals on a 4 x 6 grid
const F={A:'0,0 2,6 4,0|0.8,2.3 3.2,2.3',B:'0,0 0,6 2.6,6 3.4,5 2.6,3.2 0,3.2|2.6,3.2 3.9,1.8 2.8,0 0,0',C:'4,5 2.6,6 0.8,5.3 0,3 0.8,0.7 2.6,0 4,1',D:'0,0 0,6 2.2,6 4,4 4,2 2.2,0 0,0',E:'3.6,6 0,6 0,0 3.6,0|0,3.2 2.8,3.2',F:'3.6,6 0,6 0,0|0,3.2 2.8,3.2',G:'4,5 2.6,6 0.8,5.3 0,3 0.8,0.7 2.6,0 4,0.9 4,2.7 2.4,2.7',H:'0,0 0,6|4,0 4,6|0,3.1 4,3.1',I:'1,0 1,6',J:'3,6 3,1.2 2,0 0.6,0.3 0,1.4',K:'0,0 0,6|3.8,6 0,2.6|1.2,3.6 4,0',L:'0,6 0,0 3.4,0',M:'0,0 0.4,6 2.3,2 4.2,6 4.6,0',N:'0,0 0,6 4,0 4,6',O:'2,0 0.4,1.3 0,3 0.4,4.7 2,6 3.6,4.7 4,3 3.6,1.3 2,0',P:'0,0 0,6 2.6,6 3.6,4.7 2.6,3 0,3',Q:'2,0 0.4,1.3 0,3 0.4,4.7 2,6 3.6,4.7 4,3 3.6,1.3 2,0|2.4,1.6 4.2,-0.4',R:'0,0 0,6 2.6,6 3.6,4.7 2.6,3 0,3|1.8,3 4,0',S:'3.7,5 2.2,6 0.5,5.2 0.6,3.8 3.4,2.5 3.8,1.1 2.2,0 0,0.9',T:'0,6 4,6|2,6 2,0',U:'0,6 0,1.5 1.4,0 2.7,0 4,1.5 4,6',V:'0,6 2,0 4,6',W:'0,6 1.2,0 2.5,4.4 3.8,0 5,6',X:'0,0 4,6|0,6 4,0',Y:'0,6 2,3 4,6|2,3 2,0',Z:'0,6 4,6 0,0 4,0','&':'4,0 0.8,4.4 1.6,6 2.7,4.8 0.3,2 1.4,0 4,2.2'};
const WIDE={I:2,M:4.6,W:5,' ':2.6};
const STROKES=Object.fromEntries(Object.entries(F).map(([c,s])=>[c,s.split('|').map(l=>l.split(' ').map(p=>p.split(',').map(Number)))]));
export function letters(B,text,x,y,z,h,{w=9,color=[0.05,0.045,0.036]}={}){
  const T=text.toUpperCase(),adv=[...T].map(c=>(WIDE[c]??4)+1.7),L=adv.reduce((a,b)=>a+b,0)-1.7,s=Math.min(h/6,w/L),t=s*0.36,k=B.k;let u=x+L*s/2;   // read from -z, the line runs toward -x
  B.paint(color,0.6);
  [...T].forEach((c,i)=>{for(const l of STROKES[c]||[])for(let j=1;j<l.length;j++){const a=[u-l[j-1][0]*s,y+l[j-1][1]*s],b=[u-l[j][0]*s,y+l[j][1]*s],q=Math.hypot(b[0]-a[0],b[1]-a[1])||1,dx=(b[0]-a[0])/q*t*0.4,dy=(b[1]-a[1])/q*t*0.4,nx=-(b[1]-a[1])/q*t/2,ny=(b[0]-a[0])/q*t/2;
      const P=[[a[0]-dx+nx,a[1]-dy+ny,z],[a[0]-dx-nx,a[1]-dy-ny,z],[b[0]+dx-nx,b[1]+dy-ny,z],[b[0]+dx+nx,b[1]+dy+ny,z]],o=(P[1][0]-P[0][0])*(P[2][1]-P[0][1])-(P[1][1]-P[0][1])*(P[2][0]-P[0][0]);
      o<0?k.quad(...P):k.quad(P[3],P[2],P[1],P[0])}u-=adv[i]*s});
}
const P=(w,d,h,draw,seats)=>({size:[w,d,h],draw,seats});
const stoneOf=(B,c,q=1)=>B.m(1,c.map(v=>v*q),0,0.75);
const candle=(B,x,y,z,h=0.1)=>{B.paint([0.68,0.60,0.44]).cyl(x,y,z,0.026,0.024,h,7);B.glow([1,0.55,0.12]).ball(x,y+h+0.035,z,0.016,0.038,0.016,5,4)};
// a light in a little cage of tin and red glass
const gravelamp=(B,x,y,z,s=1)=>{B.iron().cyl(x,y,z,0.075*s,0.075*s,0.025*s,6).cyl(x,y+0.20*s,z,0.085*s,0.02*s,0.07*s,6);for(let i=0;i<4;i++){const a=i*PI/2+0.7;B.rod([[x+Math.cos(a)*0.065*s,y,z+Math.sin(a)*0.065*s],[x+Math.cos(a)*0.065*s,y+0.21*s,z+Math.sin(a)*0.065*s]],0.006*s,3)}B.glow([1,0.4,0.1]).cyl(x,y+0.03*s,z,0.05*s,0.05*s,0.15*s,6)};
const COL=[[0.72,0.42,0.05],[0.62,0.10,0.12],[0.40,0.16,0.55],[0.72,0.68,0.60],[0.66,0.30,0.36]];
const bunch=(B,x,y,z,s=1,c=COL[B.R()*5|0])=>{for(let i=0;i<7;i++){const a=i*2.4,r=0.034*Math.sqrt(i)*s;B.m(10,[0.045,0.10,0.025]).rod([[x,y+0.02,z],[x+Math.cos(a)*r*1.6,y+0.14*s,z+Math.sin(a)*r*1.6]],0.006,3);B.paint(i%4?c:[0.75,0.7,0.62]).ball(x+Math.cos(a)*r*1.8,y+0.15*s+0.02*Math.sin(i*3),z+Math.sin(a)*r*1.8,0.038*s,0.030*s,0.038*s,5,3)}};
const wreath=(B,x,y,z,r=0.2)=>{for(let i=0;i<12;i++){const a=i/12*TAU;B.m(10,[0.04,0.09,0.022]).ball(x+Math.cos(a)*r,y+Math.sin(a)*r,z,0.06,0.06,0.04,5,3);if(i%3===0)B.paint(COL[i%5]).ball(x+Math.cos(a)*r,y+Math.sin(a)*r,z-0.035,0.03,0.03,0.02,6,4)}};
// the sun of the temples, small
const sun=(B,x,y,z,r,c)=>{c?B.m(1,c,0,0.75):B.gold();B.ball(x,y,z,r*0.45,r*0.45,0.018,8,4);for(let i=0;i<9;i++){const a=i/9*TAU;B.rod([[x+Math.cos(a)*r*0.6,y+Math.sin(a)*r*0.6,z],[x+Math.cos(a)*r,y+Math.sin(a)*r,z]],r*0.07,3)}};
// what lies over the dead: sods laid on heaped earth, sunk with the years, its edges crumbling into the grass; fresh: bare clods and no grass yet
const mound=(B,L=1.9,h=0.2,fresh=false,w=0.42)=>{const k=B.k,R=B.R,o=R()*9,o2=R()*9,nx=6,nz=10,sink=(R()-0.35)*0.35,id=fresh?-2:-1,at=(i,j)=>{const u=i/nx*2-1,v=j/nz*2-1,e=1+0.09*Math.sin(v*5+o)+0.06*Math.sin(v*11-o2),r=Math.pow(Math.abs(u),2.6)+Math.pow(Math.abs(v),4),y=Math.pow(Math.max(0,1-r),0.62);
    return [u*w*1.12*e,-0.05+(h+0.05)*y*(1+0.14*Math.sin(v*4+o2)*Math.sin(u*3+o)-sink*Math.exp(-v*v*5-u*u*3))+(fresh?0.035*Math.sin(i*2.7+o)*Math.sin(j*3.1+o2)*y:0),-L/2-0.12+v*L/2*(1+0.05*Math.sin(u*4+o))]};
  k.mat(12,{color:fresh?[0.06,0.085,0.025]:[0.072+R()*0.03,0.105+R()*0.02,0.03],y:id,seed:R()});const base=k.count;for(let j=0;j<=nz;j++)for(let i=0;i<=nx;i++){const p=at(i,j),q=at(Math.min(nx,i+1),j),l=at(Math.max(0,i-1),j),f=at(i,Math.min(nz,j+1)),g=at(i,Math.max(0,j-1)),dx=(q[1]-l[1])/(q[0]-l[0]||1),dz=(f[1]-g[1])/(f[2]-g[2]||1),n=Math.hypot(dx,1,dz);k.vert(...p,-dx/n,1/n,-dz/n,p[0],p[2])}
  for(let j=0;j<nz;j++)for(let i=0;i<nx;i++){const a=base+j*(nx+1)+i,b=a+1,c=a+nx+1,d=c+1;k.face(a,c,b);k.face(b,c,d)}
  const tuft=(x,y,z,n,g)=>blades(k,R,x,y,z,n,g,GREENS[R()*3|0]);
  if(fresh){for(let i=0;i<7;i++){const p=at(1+R()*(nx-2)|0,1+R()*(nz-2)|0),r=0.035+R()*0.05;k.mat(12,{color:[0.06,0.085,0.025],y:-2,seed:R()});k.sphere(p[0],p[1]+r*0.3,p[2],r*1.3,r,r,{seg:5,rings:3})}}
  else for(let i=0;i<15;i++){const p=at(R()*(nx+1)|0,R()*(nz+1)|0);tuft(p[0],p[1]-0.01,p[2],4,0.10+R()*0.10)}
  for(let i=0;i<7;i++){const s=R()<0.5?-1:1;tuft(s*(w*1.08+R()*0.08),-0.01,-0.1-R()*L,5,0.16+R()*0.14)}};
const dress=(B,q)=>{if(q<0.22)bunch(B,0.18,0.04,-0.32,1.2);else if(q<0.4){bunch(B,-0.2,0.04,-0.34,1.1);gravelamp(B,0.2,0.02,-0.3)}else if(q<0.55)gravelamp(B,0,0.02,-0.32);else if(q<0.63)wreath(B,0,0.34,-0.13)};
export const GRAVES={
  // form: 'round' | 'gable' | 'sun' | 'tall' | 'worn' (no name left to read). The stone at z 0 looking -z, the grave before it
  headstone:P(0.8,0.25,1,(B,it)=>{const f=it.form||'round',q=B.R(),lean=(f==='worn'?0.16:0.035)*(B.R()-0.5)*2,c=(it.c||(f==='worn'?OLD:q<0.35?PALE:q<0.6?WHITE:OLD)).map(v=>v*(0.85+B.R()*0.3)),w=0.62+B.R()*0.16,h=(f==='tall'?1.25:f==='worn'?0.55+B.R()*0.25:0.8+B.R()*0.2);
    if(it.mound!==false)mound(B,it.short?1.2:1.9,f==='worn'?0.09:0.17+B.R()*0.07);
    const A=Math.sin(lean),C=Math.cos(lean),tip=(x,y,z)=>[x*C-y*A,x*A+y*C-(f==='worn'?0.08:0),z+(f==='worn'?y*0.12*(q-0.4):0)],T=0.075,pts=[[-w/2,-0.15],[w/2,-0.15]];
    if(f==='gable')pts.push([w/2,h-0.18],[0,h+0.04],[-w/2,h-0.18]);else if(f==='tall')pts.push([w/2,h-0.1],[w/2-0.1,h-0.1],[w/2-0.1,h],[-w/2+0.1,h],[-w/2+0.1,h-0.1],[-w/2,h-0.1]);else for(let i=0;i<=10;i++){const a=i/10*PI;pts.push([Math.cos(a)*w/2,h-w*0.42+Math.sin(a)*w*0.42*(f==='worn'?0.7+0.3*Math.sin(i*2+q*9):1)])}
    stoneOf(B,c);B.k.poly(pts.map(([x,y])=>tip(x,y,-T)),[0,0,-1]);B.k.poly(pts.map(([x,y])=>tip(x,y,T)),[0,0,1]);for(let i=0;i<pts.length;i++){const a=pts[i],b=pts[(i+1)%pts.length];B.k.quad(tip(...a,-T),tip(...b,-T),tip(...b,T),tip(...a,T));B.k.quad(tip(...b,-T),tip(...a,-T),tip(...a,T),tip(...b,T))}
    if(f==='worn'){B.m(10,MOSS,0,0.7).ball(tip(0,0,0)[0]-w*0.2,0.04,-T,0.2,0.09,0.06,7,4).ball(tip(0.1,h-0.05,0)[0],h-0.12,0,0.16,0.05,0.09,7,4);return}
    stoneOf(B,c,0.85).at(0,-0.1,0,w+0.2,0.17,0.32);if(f==='sun'||q>0.7)sun(B,0,h-0.22,-T-0.01,0.13,c.map(v=>v*1.3));else B.k.tube([[-w*0.3,h-0.26,-T-0.004],[0,h-0.19,-T-0.004],[w*0.3,h-0.26,-T-0.004]],0.012,{seg:4});
    if(it.name){const [a,b]=it.name.split(' ');letters(B,a,0,h-0.46,-T-0.006,0.075,{w:w-0.12});letters(B,b,0,h-0.59,-T-0.006,0.075,{w:w-0.12})}dress(B,it.bare?1:B.R())}),
  // a slab lying flat on a low curb
  ledger:P(0.95,2,0.25,(B,it)=>{const c=(it.c||PALE).map(v=>v*(0.85+B.R()*0.25));stoneOf(B,c,0.8).at(0,-0.1,0,1.0,0.24,2.05);stoneOf(B,c);B.k.box(-0.44,0.14,-0.96,0.44,0.24,0.96,{bevel:0.03});if(it.name){B.k.push({y:0.246,z:0});const M=B.k;M._mul([1,0,0,0, 0,0,-1,0, 0,1,0,0]);const [a,b]=it.name.split(' ');letters(B,a,0,0.42,0,0.10,{w:0.74});letters(B,b,0,0.25,0,0.10,{w:0.74});sun(B,0,0.70,0,0.14,c.map(v=>v*1.3));M.pop()}if(B.R()<0.6)gravelamp(B,0.28,0.24,-0.7);if(B.R()<0.6)bunch(B,-0.15,0.24,-0.6,1.3)}),
  // a post or two boards for those who could not pay a mason
  marker:P(0.5,0.2,0.8,(B,it)=>{mound(B,1.8,0.2,it.fresh);const l=(B.R()-0.5)*0.12;B.wood([0.24,0.17,0.10]).rod([[0,-0.1,0],[l,0.85,0]],0.035,6);B.k.push({x:l*0.7,y:0.52,yaw:0});B.wood([0.30,0.21,0.12]).box(-0.3,0,-0.055,0.3,0.24,-0.03);if(it.name){const [a,b]=it.name.split(' ');letters(B,a,0,0.135,-0.059,0.06,{w:0.5});letters(B,b,0,0.04,-0.059,0.06,{w:0.5})}B.k.pop();if(it.fresh||B.R()<0.4)bunch(B,0.1,0.08,-0.4,1.2);if(it.fresh)candle(B,-0.15,0.05,-0.35)}),
  // stone chest, its name on the long side
  chesttomb:P(1.1,2.1,1,(B,it)=>{const c=it.c||PALE;stoneOf(B,c,0.8).at(0,-0.1,0,1.2,0.25,2.2);stoneOf(B,c).at(0,0.15,0,0.92,0.6,1.9);stoneOf(B,c,1.12);B.k.box(-0.54,0.75,-1.05,0.54,0.88,1.05,{bevel:0.03});stoneOf(B,c,0.75);for(const s of [-1,1])for(const z of [-0.62,0,0.62])B.box(s*0.465-0.012,0.24,z-0.2,s*0.465+0.012,0.66,z+0.2);if(it.name){B.k.push({z:-0.952});const [a,b]=it.name.split(' ');letters(B,a,0,0.50,-0.004,0.09,{w:0.75});letters(B,b,0,0.34,-0.004,0.09,{w:0.75});B.k.pop()}if(B.R()<0.7)gravelamp(B,0.2,0.88,-0.7);wreath(B,0,0.93,0.1,0)}),
  // a broken column, a life cut short
  brokencolumn:P(0.9,0.9,1.8,(B,it)=>{const c=WHITE;B.m(2,c,0,0.75).at(0,-0.1,0,0.95,0.3,0.95).at(0,0.2,0,0.75,0.42,0.75);B.k.lathe([[0.26,0.62],[0.24,0.72],[0.21,1.3],[0.2,1.72]],24,{ribs:12,ribDepth:-0.07});B.k.push({y:1.72});for(let i=0;i<7;i++){const a=i/7*TAU;B.k.tri([0,0.10,0],[Math.cos(a+0.9)*0.2,0.12*Math.sin(i*2.3),Math.sin(a+0.9)*0.2],[Math.cos(a)*0.2,0.12*Math.sin(i*2.3-2.3),Math.sin(a)*0.2])}B.k.pop();if(it.name){B.k.push({z:-0.378});const [a,b]=it.name.split(' ');letters(B,a,0,0.44,0,0.075,{w:0.6});letters(B,b,0,0.30,0,0.075,{w:0.6});B.k.pop()}wreath(B,0,1.05,-0.25,0.19)}),
  obelisk:P(1,1,3,(B,it)=>{const c=it.c||PALE;stoneOf(B,c,0.85).at(0,-0.1,0,1.15,0.32,1.15);stoneOf(B,c).at(0,0.22,0,0.85,0.7,0.85);stoneOf(B,c,1.1);const t=0.27,u=0.17,h=3.0;for(let i=0;i<4;i++){B.k.push({yaw:i*PI/2});B.k.quad([t,0.92,-t],[-t,0.92,-t],[-u,h,-u],[u,h,-u]);B.k.tri([u,h,-u],[-u,h,-u],[0,h+0.32,0]);B.k.pop()}sun(B,0,2.5,-0.215,0.12);if(it.name){const [a,b]=it.name.split(' ');letters(B,a,0,0.62,-0.43,0.1,{w:0.7});letters(B,b,0,0.44,-0.43,0.1,{w:0.7})}}),
  // a family's house of stone: a gable on two columns, a bronze door that stays shut, the name over it
  familytomb:P(3.4,3.6,3.4,function*(B,it){const c=it.c||WHITE,L=it.L,D=it.D,x=L/2,z=D/2,m=(q=1)=>B.m(it.m??2,c.map(v=>v*q),0,0.75);m(0.85).at(0,-0.3,0,L+0.3,0.5,D+0.3);m().box(-x,0.2,-z+0.75,x,2.7,z);m(1.1).box(-x-0.12,2.7,-z-0.05,x+0.12,3.0,z+0.12);
    for(const s of [-1,1]){B.m(it.m??2,c,0,0.8);B.k.column({x:s*(x-0.3),y:0.2,z:-z+0.3,h:2.5,r:0.17,order:it.order||'doric',seg:9});}yield;
    m(1.05);B.k.tri([x+0.12,3.0,-z-0.05],[-x-0.12,3.0,-z-0.05],[0,3.0+L*0.27,-z-0.05]);B.k.tri([-x-0.12,3.0,z+0.12],[x+0.12,3.0,z+0.12],[0,3.0+L*0.27,z+0.12]);B.m(it.tile?3:11,it.tile?[0.28,0.08,0.04]:[0.13,0.17,0.16],0,0.8);const r=3.04+L*0.27;for(const s of [-1,1]){const P=[[s*(x+0.28),2.93,-z-0.2],[s*(x+0.28),2.93,z+0.25],[0,r,z+0.25],[0,r,-z-0.2]];s<0?B.k.quad(...P):B.k.quad(P[1],P[0],P[3],P[2])}
    B.m(5,[0.20,0.13,0.06],0,0.7);for(const s of [-1,1]){B.box(s*0.01,0.22,-z+0.68,s*0.52,2.1,-z+0.75);for(const y of [0.4,1.0,1.55])B.m(5,[0.30,0.20,0.09],0,0.7).box(s*0.08,y,-z+0.655,s*0.45,y+0.42,-z+0.68)}m(1.15);for(const s of [-1,1])B.box(s*0.52,0.2,-z+0.62,s*0.68,2.25,-z+0.76);B.box(-0.72,2.1,-z+0.62,0.72,2.3,-z+0.76);
    sun(B,0,3.0+L*0.10,-z-0.07,0.17);if(it.name)letters(B,it.name,0,2.765,-z-0.056,0.17,{w:L-0.3});yield;gravelamp(B,-0.85,0.2,-z+0.25,1.3);gravelamp(B,0.85,0.2,-z+0.25,1.3);bunch(B,0,0.2,-z+0.4,1.8)}),
  // earth thrown up beside a pit cut this morning, planks across it, spades
  opengrave:P(1.6,2.6,0.4,(B)=>{B.paint([0.018,0.012,0.008],0.2).box(-0.42,0.015,-1.05,0.42,0.03,1.05,'t');B.paint(SOIL,0.6);for(const [x,z,w,d] of [[-0.5,0,0.16,2.3],[0.5,0,0.16,2.3],[0,-1.14,1,0.16],[0,1.14,1,0.16]])B.at(x,-0.02,z,w,0.07,d);const o=3;B.k.sphere(1.05,-0.05,0,0.62,0.55,1.15,{seg:16,rings:10,noise:(a,b,c)=>1+0.13*Math.sin(a*9+o)*Math.sin(c*8)+0.05*Math.sin(b*21+a*13)});B.wood([0.30,0.20,0.10]).at(0,0.05,-0.5,1.5,0.05,0.22).at(0,0.05,0.55,1.5,0.05,0.22);
    B.wood(OAK).rod([[1.2,0.3,0.2],[1.45,1.45,0.3]],0.02,6);B.iron().at(1.18,0.18,0.18,0.2,0.26,0.03);B.wood(OAK).rod([[0.9,0.35,-0.5],[0.7,1.5,-0.75]],0.02,6)}),
  gravelamp:P(0.3,0.3,0,(B,it)=>gravelamp(B,0,0,0,it.s??1.4)),
  // a tray of sand where candles stand
  candlebed:P(1.8,0.7,0.8,(B,it)=>{stoneOf(B,OLD).at(0,0,0,it.L-0.3,0.55,it.D-0.25).at(0,0.55,0,it.L,0.12,it.D);B.paint([0.45,0.37,0.23]).box(-it.L/2+0.08,0.67,-it.D/2+0.08,it.L/2-0.08,0.68,it.D/2-0.08,'t');for(let i=0;i<34;i++)candle(B,(B.R()-0.5)*(it.L-0.3),0.67,(B.R()-0.5)*(it.D-0.25),0.04+B.R()*0.13)}),
  // (the trunk of a tree of the plan: solid, but trees.js draws it)
  trunk:P(0.6,0.6,3,()=>{}),
  // flagged way, its stones uneven, grass between
  way:P(2,6,0,(B,it)=>{const n=Math.round(it.L/0.7),m=Math.round(it.D/0.62),w=it.L/n,d=it.D/m;for(let j=0;j<m;j++)for(let i=0;i<n;i++){if(B.R()<0.05)continue;const s=(j&1?0.25:0)*w,x=-it.L/2+(i+0.5)*w+s*0.4,z=-it.D/2+(j+0.5)*d,q=0.8+B.R()*0.4,h=0.045+B.R()*0.02;B.m(1,[0.30,0.275,0.22].map(v=>v*q),0,0.8);B.box(x-w*0.47+B.R()*0.03,-0.1,z-d*0.46,x+w*0.46-B.R()*0.03,h,z+d*0.46-B.R()*0.03,'wenst')}}),
  gravel:P(2,6,0,(B,it)=>{B.paint([0.30,0.25,0.17],0.8).box(-it.L/2,-0.05,-it.D/2,it.L/2,0.022,it.D/2,'t')}),
  // ---- in the chapel
  // somebody under linen on a bier, waiting until all the family can come; sprigs and a lamp by the head
  bier:P(0.9,2.2,0.9,(B,it)=>{B.wood(DARK);for(const a of [-1,1])for(const b of [-1,1])B.at(a*0.36,0,b*0.92,0.08,0.66,0.08);B.wood(OAK).at(0,0.6,0,0.86,0.08,2.1);B.cloth([0.10,0.05,0.12],0.7).at(0,0.68,0,0.80,0.03,2.0);if(it.empty)return;B.cloth(LINEN,0.75);B.k.sphere(0,0.79,0.72,0.13,0.13,0.15,{seg:12,rings:8});B.k.sphere(0,0.76,0.22,0.27,0.15,0.46,{seg:14,rings:8});B.k.sphere(0,0.74,-0.42,0.20,0.12,0.56,{seg:14,rings:8});B.k.sphere(0,0.80,-0.88,0.12,0.13,0.08,{seg:10,rings:6});B.cloth([0.42,0.05,0.05],0.75);for(const z of [0.45,-0.05,-0.5])B.k.tube([[-0.29,0.70,z],[-0.2,0.86,z],[0,0.915,z],[0.2,0.86,z],[0.29,0.70,z]],0.02,{seg:4});bunch(B,0.05,0.90,0.18,1);B.m(8,[1,1,1]);}),
  // blue clay jars of what keeps them, and a slab to work at
  keepjars:P(1.6,0.4,1,(B,it)=>{for(let i=0,n=Math.round(it.L/0.42);i<n;i++)B.m(15,[[0.05,0.12,0.24],[0.32,0.12,0.06],[0.06,0.20,0.20]][i%3]).turned(-it.L/2+0.22+i*0.42,0,0,[[0.1,0],[0.18,0.18],[0.17,0.4],[0.08,0.52],[0.1,0.58],[0.001,0.6]],12)}),
  boards:P(1.7,0.3,2.4,(B,it)=>{for(let i=0,n=Math.round(it.L/0.24);i<n;i++){B.wood([DARK,OAK,[0.26,0.17,0.09]][i%3]);B.k.push({x:-it.L/2+0.12+i*0.24,z:(i%2)*0.05});B.k.quad([0.11,0,-0.08],[-0.11,0,-0.08],[-0.11,2.35,0.06],[0.11,2.35,0.06]);B.k.quad([-0.11,0,0.04],[0.11,0,0.04],[0.11,2.35,0.11],[-0.11,2.35,0.11]);B.k.pop()}B.wood(DARK).box(-it.L/2,0,0.06,it.L/2,2.4,0.13)}),
};
export const graveKit=(...n)=>Object.fromEntries(n.map(q=>[q,GRAVES[q]]));
