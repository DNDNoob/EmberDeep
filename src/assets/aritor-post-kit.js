// What the Dragon Post is made of (src/aritor/civic/posts.js). Pure, like aritor-latrine-kit.js: it draws on the brush it is handed.
//   POST        furniture, taken with postKit('pigeonholes','postcounter',..)
//   letterDragon(B,s,{body,wing,letter,both})   the mark of the post: a small dragon on the wing with a letter, s across, in the plane z 0 looking -z
//   aerie(X,A,lod)      a generator: the open deck, its posts, roof, upper loft, ledges and perches over a tower, from A (posts.js aeriePlan)
//   shaft, roundel      the tower's walls from storey to storey, and the mark in a round of stone
//   pentRoof, saddle    a lean roof over a door, a ridged roof along the street that dies into the tower
import {TAU} from '../lib/math.js';
const PI=Math.PI,OAK=[0.20,0.11,0.05],DARK=[0.11,0.062,0.03],PINE=[0.33,0.21,0.10],PAPER=[0.66,0.58,0.42],PAPERS=[PAPER,[0.70,0.64,0.51],[0.56,0.45,0.28],[0.62,0.55,0.44]],WAX=[0.40,0.03,0.02],WAXES=[WAX,[0.05,0.10,0.26],[0.05,0.16,0.07],[0.36,0.22,0.03]],
  LEATHER=[[0.22,0.10,0.04],[0.15,0.065,0.03],[0.27,0.05,0.03],[0.07,0.09,0.05]],STRAW=[0.50,0.38,0.12],BRONZE=[0.42,0.27,0.10],JUTE=[0.29,0.215,0.115],LINEN=[0.55,0.50,0.40],MEAT=[0.30,0.05,0.04],WORN=[0.36,0.27,0.17],CLAY=[0.40,0.155,0.07],MESS=[0.52,0.50,0.42];
const P=(w,d,h,draw,seats)=>({size:[w,d,h],draw,seats}),of=(B,L)=>L[B.R()*L.length|0],ra=(B,a,b)=>a+(b-a)*B.R();
const legs=(B,L,D,h,t=0.08)=>{for(const a of [-1,1])for(const b of [-1,1])B.at(a*(L/2-t),0,b*(D/2-t),t,h,t)};

/* ---------- small things ---------- */
// a folded letter lying flat with its drop of wax; one rolled and tied, its end toward -z
function letter(B,x,y,z,yaw=0,s=1){B.k.push({x,y,z,yaw});B.paint(of(B,PAPERS),0.75).at(0,0,0,0.17*s,0.008,0.115*s);B.paint(of(B,WAXES),0.8).ball(0,0.010,0.01*s,0.017*s,0.006,0.017*s,7,3);B.k.pop()}
function roll(B,x,y,z,l=0.2,r=0.022){B.paint(of(B,PAPERS),0.7);B.k.tube([[x,y,z],[x,y,z+l]],r,{seg:7});B.paint(of(B,WAXES),0.8).k.tube([[x,y,z+l*0.42],[x,y,z+l*0.52]],r*1.12,{seg:7,caps:false})}
// a tube of leather with a cap and a strap, as a dragon carries it under its breast; along x
function tubeCase(B,x,y,z,l=0.24,r=0.032){B.paint(of(B,LEATHER),0.75);B.k.tube([[x-l/2,y,z],[x+l/2,y,z]],r,{seg:9});B.m(5,BRONZE,0,0.8);for(const s of [-1,1])B.k.tube([[x+s*l/2-0.018,y,z],[x+s*l/2+0.006,y,z]],r*1.1,{seg:9});B.paint([0.06,0.03,0.015],0.7);B.k.tube(Array.from({length:7},(_,i)=>{const a=i/6*PI;return [x+Math.cos(a)*l*0.3,y+r+Math.sin(a)*0.07,z]}),0.007,{seg:4,caps:false})}
function parcel(B,x,y,z,w,h,d,yaw=0){B.k.push({x,y,z,yaw});B.cloth(of(B,[JUTE,LINEN,[0.36,0.27,0.16],[0.24,0.17,0.10]]),0.7).k.box(-w/2,0,-d/2,w/2,h,d/2,{bevel:0.018});B.paint([0.10,0.06,0.03],0.7).at(0,-0.002,0,0.014,h+0.008,d+0.01).at(0,-0.002,0,w+0.01,h+0.008,0.014);B.paint(of(B,WAXES),0.8).ball(0,h+0.006,0,0.022,0.01,0.022,7,3);B.k.pop()}
const flame=(B,x,y,z)=>B.glow([1,0.5,0.1]).ball(x,y+0.03,z,0.014,0.036,0.014,6,4);
const straws=(B,n,r0,r1,y0,y1)=>{for(let i=0;i<n;i++){const a=B.R()*TAU,r=ra(B,r0,r1),y=ra(B,y0,y1),t=a+ra(B,-0.7,0.7),l=ra(B,0.10,0.24);B.k.tube([[Math.cos(a)*r,y,Math.sin(a)*r],[Math.cos(a)*r+Math.cos(t)*l,y+ra(B,-0.05,0.07),Math.sin(a)*r+Math.sin(t)*l]],0.005,{seg:3,caps:false})}};

/* ---------- the mark of the post ---------- */
export function letterDragon(B,s,{body=[0.05,0.15,0.08],wing=[0.42,0.10,0.04],letter=true,both=false,gilt=false}={}){
  const k=B.k,S=s,face=(pts,z)=>{const p=pts.map(([x,y])=>[-x*S,y*S,z*S]);k.poly(p,[0,0,-1]);if(both)k.poly(p,[0,0,1])},tone=c=>gilt?B.m(5,[0.62,0.46,0.16],0,0.85):B.paint(c,0.8);
  const line=(pts,r)=>k.tube(pts.map(([x,y,z=0])=>[-x*S,y*S,z*S]),t=>(typeof r==='function'?r(t):r)*S,{seg:7});
  // the far wing, then the near one, each three fingers and a scalloped edge
  tone(wing.map(v=>v*0.72));face([[-0.06,0.02],[-0.17,0.26],[-0.36,0.38],[-0.32,0.24],[-0.38,0.13],[-0.24,0.11],[-0.19,-0.02]],0.012);
  tone(wing);face([[0.05,0.05],[0.03,0.30],[0.15,0.47],[0.19,0.34],[0.32,0.29],[0.22,0.17],[0.17,0.04]],-0.03);
  tone(body);line([[-0.06,0.02,0.01],[-0.17,0.26,0.01],[-0.36,0.38,0.01]],0.012);line([[0.05,0.05,-0.04],[0.03,0.30,-0.04],[0.15,0.47,-0.04]],0.013);line([[0.04,0.28,-0.04],[0.19,0.34,-0.04]],0.008);line([[0.03,0.27,-0.04],[0.31,0.285,-0.04]],0.008);
  line([[-0.50,0.06],[-0.45,-0.05],[-0.33,-0.10],[-0.20,-0.045],[-0.05,0.0],[0.10,0.03],[0.20,0.12],[0.28,0.17]],t=>t<0.5?0.012+0.12*t:0.072-0.075*(t-0.5));
  k.sphere(-0.33*S,0.17*S,0,0.062*S,0.045*S,0.036*S,{seg:9,rings:6});k.sphere(-0.41*S,0.15*S,0,0.05*S,0.024*S,0.026*S,{seg:8,rings:5});face([[-0.47,0.11],[-0.56,0.05],[-0.47,0.02]],0);
  tone([0.55,0.38,0.12]);line([[0.30,0.20],[0.22,0.29]],0.013);B.paint([0.02,0.015,0.01]);k.sphere(-0.345*S,0.183*S,-0.034*S,0.010*S,0.010*S,0.006*S,{seg:6,rings:4});
  tone(body);for(const x of [-0.05,0.10])line([[x,-0.02,-0.02],[x+0.01,-0.13,-0.03]],0.016);
  if(letter){B.paint([0.72,0.66,0.52],0.85);k.box(-0.19*S,-0.36*S,-0.05*S,0.15*S,-0.12*S,-0.02*S);B.paint([0.30,0.22,0.12],0.7);line([[0.18,-0.13,-0.054],[0.02,-0.25,-0.054],[-0.14,-0.13,-0.054]],0.007);B.paint(WAX,0.85);k.sphere(-0.02*S,-0.255*S,-0.055*S,0.035*S,0.035*S,0.014*S,{seg:9,rings:4})}
}

/* ---------- indoors ---------- */
export const POST={
  // the wall of pigeonholes: a hole for every street and house, letters in most of them, a small painted mark under each row for those who cannot read
  pigeonholes:P(4,0.42,2.3,function*(B,it){
    const L=it.L,H=it.hh??2.35,D=0.38,y0=0.62,n=Math.max(3,Math.round(L/0.27)),w=(L-0.12)/n,m=Math.round((H-y0-0.16)/0.235),h=(H-y0-0.16)/m,zb=D/2-0.02;
    B.wood(DARK,0.6).box(-L/2,0,-D/2+0.03,L/2,y0,D/2);B.wood(OAK,0.7);for(let i=0,q=Math.round(L/0.8);i<q;i++){const a=-L/2+(i+0.5)*L/q;B.k.box(a-L/q/2+0.05,0.1,-D/2,a+L/q/2-0.05,y0-0.07,-D/2+0.04,{bevel:0.012});B.m(5,BRONZE).ball(a,y0-0.17,-D/2-0.012,0.018,0.018,0.018,6,4);B.wood(OAK,0.7)}
    B.at(0,y0,-0.03,L+0.06,0.05,D+0.10);B.wood(DARK,0.35).box(-L/2,y0,zb,L/2,H,D/2);yield;
    B.wood(OAK,0.62);for(let i=0;i<=n;i++){const x=-L/2+0.06+i*w;B.box(x-0.011,y0+0.05,-D/2+0.05,x+0.011,H-0.1,zb,'nwe')}for(let j=0;j<=m;j++){const y=y0+0.05+j*h;B.box(-L/2+0.04,y-0.011,-D/2+0.045,L/2-0.04,y+0.011,zb,'ntb')}
    B.wood(DARK,0.8);for(const s of [-1,1])B.at(s*(L/2-0.03),y0,-0.01,0.09,H-y0,D+0.02);B.k.box(-L/2-0.07,H-0.1,-D/2-0.05,L/2+0.07,H+0.03,D/2,{bevel:0.02});yield;
    for(let j=0;j<m;j++){for(let i=0;i<n;i++){const x=-L/2+0.06+(i+0.5)*w,y=y0+0.065+j*h,q=B.R();
        if(q<0.20)continue;
        if(q<0.50)for(let e=0,N=1+B.R()*3|0;e<N;e++)roll(B,x+(e-(N-1)/2)*0.05,y+0.024+(e===1&&N>2?0.035:0),-D/2+0.06+B.R()*0.05,0.2,0.021);
        else if(q<0.90){let a=x-w/2+0.03;while(a<x+w/2-0.03){const t=ra(B,0.008,0.02),u=ra(B,0.13,Math.min(0.19,h-0.03));B.paint(of(B,PAPERS),0.62).box(a,y,-D/2+0.07+B.R()*0.04,a+t,y+u,zb-0.03);if(B.R()<0.28)B.paint(of(B,WAXES),0.8).ball(a+t/2,y+u*0.6,-D/2+0.072,0.011,0.013,0.008,5,3);a+=t+ra(B,0.002,0.03)}}
        else parcel(B,x,y,-0.03,w*0.62,h*0.55,0.18)}yield}
    // the marks: a fish, a wheel, a flower.. a dab of color each will do from across the counter
    const C=[[0.40,0.05,0.03],[0.05,0.14,0.32],[0.50,0.34,0.06],[0.07,0.20,0.09],[0.62,0.56,0.42]];for(let i=0;i<n;i++){const x=-L/2+0.06+(i+0.5)*w;B.paint(C[i%5],0.8);const r=0.024,s=i%4;if(s===0)B.ball(x,y0+0.026,-D/2-0.035,r,r,0.006,8,3);else if(s===1)B.k.box(x-r,y0+0.004,-D/2-0.042,x+r,y0+0.048,-D/2-0.03);else if(s===2)B.k.poly([[x+r,y0+0.006,-D/2-0.04],[x-r,y0+0.006,-D/2-0.04],[x,y0+0.05,-D/2-0.04]],[0,0,-1]);else for(const d of [-0.016,0.016])B.ball(x+d,y0+0.026,-D/2-0.035,0.013,0.02,0.006,6,3)}
  }),
  // the counter: paneled, its top worn pale; scales for the weight, wax over a flame, the seal, and a bowl of treats
  postcounter:P(3.4,0.72,1.08,function*(B,it,H){
    const L=it.L,h=1.02,t=it.trim||[0.30,0.05,0.03];B.wood(DARK,0.6).box(-L/2+0.05,0,-0.26,L/2-0.05,h,0.28);B.wood(OAK,0.75);const n=Math.max(2,Math.round(L/0.85)),w=(L-0.1)/n;
    for(let i=0;i<n;i++){const x=-L/2+0.05+(i+0.5)*w;B.wood(OAK,0.75).k.box(x-w/2+0.03,0.05,-0.30,x+w/2-0.03,h-0.05,-0.26,{bevel:0.015});B.paint(t,0.75).box(x-w/2+0.12,0.16,-0.306,x+w/2-0.12,h-0.18,-0.30,'n');if(i===(n>>1)||n%2===0&&i===n/2-1){B.k.push({x,y:0.52,z:-0.325});letterDragon(B,Math.min(0.62,w*0.72),{gilt:true});B.k.pop()}}
    B.wood(WORN,0.85).k.box(-L/2-0.04,h,-0.38,L/2+0.04,h+0.065,0.34,{bevel:0.018});yield;const y=h+0.065,a=it.flip?-1:1;
    // brass scales with a letter in one pan
    B.k.push({x:-a*L*0.30,y,z:-0.02});B.m(5,BRONZE,0,0.8).turned(0,0,0,[[0.11,0],[0.10,0.02],[0.03,0.05],[0.018,0.12],[0.022,0.34],[0.03,0.36],[0.001,0.39]],12);B.k.tube([[-0.24,0.325,0],[0,0.355,0],[0.24,0.365,0]],0.010,{seg:5});for(const [x,q] of [[-0.24,0.325],[0.24,0.365]]){for(let i=0;i<3;i++){const b=i/3*TAU;B.rod([[x,q,0],[x+Math.cos(b)*0.085,q-0.22,Math.sin(b)*0.085]],0.003,3)}B.turned(x,q-0.235,0,[[0.03,0],[0.09,0.015],[0.095,0.022],[0.001,0.012]],14)}letter(B,-0.24,0.112,0,0.5,0.8);for(let i=0;i<4;i++){const r=0.03-i*0.005;B.m(5,BRONZE,0,0.8).cyl(-0.02+i*0.075,0,-0.17,r,r*0.85,r*1.8,9)}B.m(5,BRONZE).cyl(0.24,0.15,0,0.026,0.022,0.04,9);B.k.pop();yield;
    // wax: a ladle over a candle, sticks, the seal with its handle, a spill of red
    B.k.push({x:a*L*0.04,y,z:0.04});B.iron();for(const q of [-0.07,0.07])B.rod([[q,0,0],[q,0.15,0]],0.006,4);B.rod([[-0.07,0.15,0],[0.07,0.15,0]],0.006,4);B.paint([0.72,0.66,0.5]).cyl(0,0,0,0.024,0.024,0.06,8);flame(B,0,0.06,0);B.m(5,BRONZE).turned(0,0.155,0,[[0.03,0],[0.05,0.02],[0.055,0.04],[0.045,0.035]],12);B.paint(WAX,0.8).k.disc(0,0.185,0,0.045,10);B.m(5,BRONZE).k.tube([[0.05,0.19,0],[0.19,0.21,0.03]],0.007,{seg:5});for(let i=0;i<3;i++)B.paint(WAXES[i],0.75).k.box(-0.24+i*0.035,0,-0.11,-0.215+i*0.035,0.02,0.06);B.paint(WAX,0.8).ball(0.13,0.003,-0.10,0.045,0.006,0.035,9,3);B.wood(DARK).turned(0.20,0.02,-0.12,[[0.012,0],[0.018,0.03],[0.028,0.07],[0.001,0.10]],9);B.m(5,BRONZE).cyl(0.20,0,-0.12,0.024,0.018,0.025,10);B.k.pop();
    for(let i=0;i<5;i++)letter(B,a*L*0.21+ra(B,-0.02,0.02),y+i*0.009,-0.08+ra(B,-0.02,0.02),ra(B,-0.3,0.3));for(const [q,z] of [[0.27,0.12],[0.24,0.16]])letter(B,a*L*q,y,z,ra(B,-0.8,0.8));H.thing(B,'inkwell',B.R,a*L*0.14,y,0.16);
    B.paint(CLAY,0.8).turned(a*L*0.38,y,-0.10,[[0.05,0],[0.10,0.03],[0.125,0.075],[0.11,0.07],[0.001,0.03]],14);for(let i=0;i<9;i++){const r=0.075*Math.sqrt(B.R()),b=B.R()*TAU;B.paint(of(B,[MEAT,[0.36,0.16,0.07],[0.26,0.09,0.04]]),0.8).k.box(a*L*0.38+Math.cos(b)*r-0.016,y+0.045,-0.10+Math.sin(b)*r-0.012,a*L*0.38+Math.cos(b)*r+0.016,y+0.075,-0.10+Math.sin(b)*r+0.012)}
  }),
  // the sorting table: low rails make a tray for each quarter; what came in this morning lies in a heap in the middle
  sorttable:P(2.8,1.2,0.95,function*(B,it){const L=it.L,D=it.D,h=0.84;B.wood(DARK,0.6);legs(B,L,D,h,0.11);B.at(0,0.22,0,L-0.3,0.07,0.09);B.wood(OAK,0.75).k.box(-L/2,h,-D/2,L/2,h+0.06,D/2,{bevel:0.012});const y=h+0.06,n=Math.round(L/0.46),w=(L-0.06)/n;
    B.wood(PINE,0.75);for(const s of [-1,1]){B.box(-L/2+0.02,y,s*(D/2-0.03)-0.012,L/2-0.02,y+0.09,s*(D/2-0.03)+0.012);B.box(-L/2+0.02,y,s*D*0.2-0.01,L/2-0.02,y+0.07,s*D*0.2+0.01);for(let i=0;i<=n;i++){const x=-L/2+0.03+i*w;B.box(x-0.01,y,Math.min(s*D*0.2,s*(D/2-0.03)),x+0.01,y+0.08,Math.max(s*D*0.2,s*(D/2-0.03)))}}yield;
    for(const s of [-1,1])for(let i=0;i<n;i++){const x=-L/2+0.03+(i+0.5)*w;for(let e=0,N=B.R()*6|0;e<N;e++)letter(B,x+ra(B,-0.07,0.07),y+0.002+e*0.009,s*D*0.34+ra(B,-0.05,0.05),ra(B,-1,1))}yield;
    for(let i=0;i<34;i++){const r=ra(B,0,1);B.k.push({x:ra(B,-0.7,0.7)*(L*0.36)*(0.4+r*0.6),y:y+0.005+0.08*(1-r)*B.R()+i*0.0006,z:ra(B,-0.13,0.13),yaw:B.R()*6});letter(B,0,0,0,0,ra(B,0.8,1.15));B.k.pop()}for(let i=0;i<4;i++)tubeCase(B,-L*0.3+i*L*0.2,y+0.075,ra(B,-0.08,0.08))}),
  // on the wall: pegs with tubes and pouches ready to be buckled on
  letterpegs:P(2,0.16,0,(B,it)=>{const L=it.L,n=Math.round(L/0.34);for(const y of [1.32,1.86]){B.wood(OAK,0.75).k.box(-L/2,y,-0.035,L/2,y+0.10,0,{bevel:0.012});for(let i=0;i<n;i++){const x=-L/2+(i+0.5)*L/n;B.wood(DARK).rod([[x,y+0.05,-0.03],[x,y+0.075,-0.12]],0.012,5);if(B.R()<0.18)continue;
      if(B.R()<0.6){tubeCase(B,x,y-0.055,-0.085,0.23,0.030)}else{B.paint(of(B,LEATHER),0.75).k.box(x-0.10,y-0.21,-0.12,x+0.10,y-0.02,-0.045,{bevel:0.022});B.paint([0.06,0.03,0.015],0.7).box(x-0.095,y-0.11,-0.128,x+0.095,y-0.02,-0.118);B.m(5,BRONZE).ball(x,y-0.115,-0.13,0.012,0.012,0.006,6,3);B.paint([0.06,0.03,0.015],0.7).rod([[x-0.09,y-0.03,-0.08],[x,y+0.075,-0.09],[x+0.09,y-0.03,-0.08]],0.007,4)}}}}),
  // a wooden dragon's breast on a stand, with the harness on it, for mending straps
  harness:P(0.6,0.5,1.1,(B)=>{B.wood(DARK).at(0,0,0,0.42,0.05,0.36);B.wood(OAK).rod([[0,0.04,0],[0,0.78,0]],0.028,7);B.wood(PINE,0.7);B.k.push({y:0.86});B.k.tube([[0,-0.02,0.30],[0,0.0,0.12],[0,0.02,-0.06],[0,0.10,-0.20],[0,0.20,-0.27]],t=>0.09-0.055*Math.abs(t-0.35)*1.5,{seg:10});
    B.paint(LEATHER[2],0.8);for(const [z,r] of [[-0.06,0.10],[0.10,0.092]])B.k.tube(Array.from({length:13},(_,i)=>{const a=i/12*TAU;return [Math.cos(a)*r,Math.sin(a)*r+0.012,z]}),0.012,{seg:4,caps:false});B.rod([[0,0.11,-0.06],[0,0.10,0.10]],0.013,4).rod([[0,-0.085,-0.06],[0,-0.085,0.10]],0.013,4);B.m(5,BRONZE).ball(0,0.118,0.02,0.016,0.008,0.02,6,3);B.k.pop();tubeCase(B,0,0.735,0.02,0.22,0.03)}),
  // who is in and who is out: a painted board, a wooden dragon for each on its peg, the empty pegs, and a round of paint for the way it went
  flightboard:P(1.8,0.12,0,function*(B,it){const L=it.L,n=it.n??4,w=L/n,c=it.c||[[0.05,0.20,0.10],[0.45,0.10,0.04],[0.06,0.13,0.34],[0.46,0.32,0.05],[0.24,0.07,0.26]];B.wood(DARK,0.8).k.box(-L/2-0.07,1.20,-0.05,L/2+0.07,2.32,0,{bevel:0.02});B.paint([0.56,0.48,0.33],0.8).box(-L/2,1.27,-0.056,L/2,2.25,-0.05,'n');
    B.paint([0.24,0.05,0.03],0.8).box(-L/2,1.745,-0.06,L/2,1.765,-0.056,'n');for(let i=1;i<n;i++)B.box(L/2-i*w-0.005,1.27,-0.06,L/2-i*w+0.005,2.25,-0.056,'n');
    for(let i=0;i<n;i++){const x=L/2-(i+0.5)*w,out=i%3===1,y=out?1.50:2.0;B.wood(DARK).rod([[x,(out?2.0:1.5)+0.1,-0.055],[x,(out?2.0:1.5)+0.11,-0.11]],0.010,5);B.k.push({x,y,z:-0.085});letterDragon(B,Math.min(0.40,w*0.86),{body:c[i%5],wing:c[i%5].map(v=>Math.min(0.6,v*1.6+0.05)),letter:out});B.k.pop();yield}}),
  // where the scribe sits: a sloped board, quills, ink, a pile of clean sheets, one half written, a candle
  scribedesk:P(1.4,0.8,1.1,(B,it,H)=>{const L=it.L;B.wood(DARK,0.65);legs(B,L,0.7,0.76,0.08);B.wood(OAK,0.75).k.box(-L/2,0.74,-0.38,L/2,0.79,0.38,{bevel:0.012});B.at(0,0.58,-0.32,L-0.2,0.16,0.03);
    B.wood(PINE,0.8);B.k.poly([[0.32,0.80,0.30],[-0.32,0.80,0.30],[-0.32,0.96,-0.14],[0.32,0.96,-0.14]].reverse(),[0,0.94,0.34]);B.k.poly([[0.32,0.80,0.30],[0.32,0.80,-0.14],[0.32,0.96,-0.14]],[1,0,0]);B.k.poly([[-0.32,0.80,0.30],[-0.32,0.80,-0.14],[-0.32,0.96,-0.14]],[-1,0,0]);B.box(-0.32,0.79,-0.16,0.32,0.96,-0.14);
    B.paint(PAPERS[1],0.85);const at=(u,v)=>[u,0.804+(0.30-v)/0.44*0.16,v-0.003];B.k.quad(at(-0.14,0.25),at(0.12,0.25),at(0.12,-0.09),at(-0.14,-0.09));B.paint([0.06,0.045,0.05],0.8);for(let i=0;i<6;i++){const v=-0.055+i*0.035,q=i===5?0.0:0.09-B.R()*0.02;const a=at(-0.115,v),b=at(q,v),c=at(q,v+0.007),d=at(-0.115,v+0.007);for(const p of [a,b,c,d])p[1]+=0.002;B.k.quad(d,c,b,a)}
    for(let i=0;i<4;i++)letter(B,-L/2+0.17,0.79+i*0.009,0.12,0.2*i);B.paint(PAPER,0.8).at(-L/2+0.20,0.79,-0.18,0.24,0.045,0.30);H.thing(B,'inkwell',B.R,L/2-0.22,0.79,-0.05);H.thing(B,'candlestick',B.R,L/2-0.20,0.79,-0.24);roll(B,L/2-0.12,0.815,0.08,0.24,0.024)}),
  parcels:P(1.8,0.5,1.75,function*(B,it){const L=it.L;B.wood(DARK,0.65);for(const a of [-1,1])for(const z of [-0.2,0.2])B.at(a*(L/2-0.04),0,z,0.07,1.75,0.07);for(const y of [0.12,0.62,1.12,1.62]){B.wood(OAK,0.7).at(0,y,0,L,0.04,0.48);for(let x=-L/2+0.16;x<L/2-0.14;){const w=ra(B,0.18,0.34),h=ra(B,0.12,0.32);if(B.R()<0.84)parcel(B,x+w/2-0.08,y+0.04,ra(B,-0.05,0.05),w,h,ra(B,0.2,0.34),ra(B,-0.12,0.12));x+=w+0.05}yield}}),

  /* ---------- up in the aerie ---------- */
  // a perch on a foot, its bar wrapped in cord and worn, a tray of sand under it
  standperch:P(0.9,0.5,1.0,(B,it)=>{const h=it.hh??0.95;B.wood(DARK).at(0,0,0,0.6,0.05,0.10).at(0,0,0,0.10,0.05,0.44);B.wood([0.24,0.19,0.13],0.7).k.box(-0.42,0,-0.22,0.42,0.035,0.22,{bevel:0.01});B.paint(STRAW.map(v=>v*0.6),0.7).box(-0.39,0.036,-0.19,0.39,0.038,0.19,'t');B.wood(OAK).rod([[0,0.04,0],[0,h-0.05,0]],0.035,8);for(const s of [-1,1])B.wood(OAK).rod([[0,h-0.3,0],[s*0.22,h-0.05,0]],0.018,5);
    B.wood(WORN);B.k.tube([[-0.42,h-0.04,0],[0.42,h-0.04,0]],0.038,{seg:9});B.cloth(JUTE,0.8);B.k.tube([[-0.24,h-0.04,0],[0.24,h-0.04,0]],0.044,{seg:9,caps:false});B.paint(MESS,0.9);for(let i=0;i<7;i++)B.ball(ra(B,-0.36,0.36),0.04,ra(B,-0.17,0.17),ra(B,0.015,0.045),0.004,ra(B,0.015,0.04),7,3)}),
  // a nest: a broad ring of woven withies, straw and old cloth in it, a few cast scales
  nest:P(1.2,1.2,0.38,function*(B,it){const s=it.L/1.2;B.k.push({scale:s});for(let j=0;j<5;j++){B.wood([[0.24,0.15,0.07],[0.17,0.10,0.045],[0.30,0.20,0.10]][j%3],0.75);const r=0.40+j*0.035-(j===4?0.03:0),y=0.05+j*0.062,p=[];for(let i=0;i<=30;i++){const a=i/30*TAU,q=r+0.018*Math.sin(a*15+j*PI);p.push([Math.cos(a)*q,y+0.012*Math.sin(a*8+j),Math.sin(a)*q])}B.k.tube(p,0.034,{seg:5,caps:false})}yield;
    B.wood([0.20,0.12,0.055],0.7);for(let i=0;i<16;i++){const a=i/16*TAU,r=0.44;B.k.tube([[Math.cos(a)*(r-0.03),0.0,Math.sin(a)*(r-0.03)],[Math.cos(a)*(r+0.06),0.18,Math.sin(a)*(r+0.06)],[Math.cos(a)*(r+0.05),0.36+B.R()*0.05,Math.sin(a)*(r+0.05)]],0.014,{seg:4,caps:false})}
    B.cloth(STRAW.map(v=>v*0.62),0.6);B.k.disc(0,0.13,0,0.42,18);B.cloth(it.c||[0.26,0.06,0.04],0.7);B.k.tube(Array.from({length:9},(_,i)=>{const a=i/8*4.2+0.6;return [Math.cos(a)*0.27,0.16+0.02*Math.sin(i*2),Math.sin(a)*0.27]}),0.065,{seg:6});B.cloth(STRAW,0.8);straws(B,34,0.05,0.42,0.14,0.20);straws(B,22,0.42,0.52,0.24,0.37);
    for(let i=0;i<5;i++){B.m(5,[0.20,0.34,0.16],0,0.8).ball(ra(B,-0.2,0.2),0.155,ra(B,-0.2,0.2),0.016,0.004,0.022,6,3)}B.k.pop()}),
  // a trough of stone and oak: cut meat and fish at one end, water at the other
  feedtrough:P(1.6,0.5,0.5,(B,it)=>{const L=it.L;B.wood(DARK,0.7);for(const s of [-1,1])B.at(s*(L/2-0.2),0,0,0.12,0.2,0.42);B.wood(OAK,0.75).at(0,0.2,0,L,0.06,0.44);for(const s of [-1,1])B.at(0,0.26,s*0.20,L,0.2,0.045);for(const x of [-L/2+0.025,0.08,L/2-0.025])B.at(x,0.26,0,0.05,0.2,0.38);B.m(9,[0.05,0.15,0.16],0,0.8);B.k.quad([0.1,0.40,0.18],[L/2-0.05,0.40,0.18],[L/2-0.05,0.40,-0.18],[0.1,0.40,-0.18]);
    B.paint([0.16,0.05,0.03],0.6).box(-L/2+0.05,0.26,-0.18,0.05,0.30,0.18,'t');for(let i=0;i<10;i++){const x=ra(B,-L/2+0.12,0.0),z=ra(B,-0.12,0.12);if(i%3){B.paint(of(B,[MEAT,[0.38,0.09,0.06],[0.24,0.05,0.03]]),0.8).ball(x,0.325+B.R()*0.03,z,0.055,0.03,0.04,7,4)}else{B.m(13,[0.32,0.40,0.46],0,0.85).ball(x,0.335,z,0.085,0.022,0.03,8,4);B.k.tri([x+0.07,0.335,z],[x+0.13,0.337,z+0.035],[x+0.13,0.337,z-0.035])}}}),
  // the basket that goes up and down the outside with what the office sends to the deck, on its rope and wheel (hung from y 0 down)
  letterbasket:P(0.6,0.5,0,(B,it)=>{const d=it.drop??2.4;B.wood(DARK).box(-0.05,-0.03,-0.95,0.05,0.07,0.25);B.iron().ring(0,-0.12,-0.80,0.075,0.016,14);B.rod([[0,-0.03,-0.80],[0,-0.12,-0.80]],0.012,4);B.cloth(JUTE,0.9);for(const x of [-0.07,0.07])B.rod([[x,-0.12,-0.80],[x*0.3,-d+0.5,-0.80]],0.009,4);B.k.push({y:-d,z:-0.80});B.cloth([0.34,0.22,0.10],0.85).turned(0,0,0,[[0.13,0],[0.17,0.10],[0.19,0.24],[0.20,0.26],[0.175,0.25],[0.15,0.08],[0.001,0.05]],14);for(const y of [0.06,0.14,0.22])B.cloth([0.22,0.13,0.055],0.85).ring(0,y,0,0.158+y*0.15,0.011,18,true);for(let i=0;i<3;i++){const a=i/3*TAU;B.cloth(JUTE,0.9).rod([[Math.cos(a)*0.19,0.25,Math.sin(a)*0.19],[0,0.52,0]],0.008,4)}for(let i=0;i<6;i++){B.paint(of(B,PAPERS),0.85).k.tube([[ra(B,-0.08,0.08),0.12,ra(B,-0.08,0.08)],[ra(B,-0.11,0.11),0.34,ra(B,-0.11,0.11)]],0.02,{seg:6})}B.k.pop()}),
  // what a deck full of dragons looks like by noon, and the broom that has not caught up
  leavings:P(2,2,0,(B,it)=>{for(let i=0;i<(it.n??16);i++){const x=(B.R()-0.5)*it.L,z=(B.R()-0.5)*it.D;B.paint(B.R()<0.7?MESS:[0.10,0.08,0.05],0.85).ball(x,0.004,z,ra(B,0.02,0.07),0.005,ra(B,0.02,0.06),8,3)}B.cloth(STRAW,0.8);for(let i=0;i<(it.n??16)*2;i++){const x=(B.R()-0.5)*it.L,z=(B.R()-0.5)*it.D,a=B.R()*TAU;B.k.tube([[x,0.008,z],[x+Math.cos(a)*0.17,0.012,z+Math.sin(a)*0.17]],0.005,{seg:3,caps:false})}}),
  // the turn of the stair: a mass of stone with a landing on it
  landing:P(2.8,1.1,0,(B,it)=>{const h=it.hh;B.m(1,[0.19,0.175,0.15],0,0.6).box(-it.L/2,0,-it.D/2,it.L/2,h,it.D/2,'nwest')}),
  // the cloth of the post on a wall, hung from a rod: c its color; its y the foot of it
  postcloth:P(1.3,0.06,0,(B,it)=>{const w=it.L,y=0,h=1.75,c=it.c||[0.30,0.05,0.03];B.wood(OAK,0.7);B.k.tube([[-w/2-0.12,y+h,0],[w/2+0.12,y+h,0]],0.026,{seg:6});B.cloth(c.map(v=>v*1.3),0.95);B.box(-w/2,y,-0.012,w/2,y+h,0.012);B.cloth([0.55,0.42,0.14],0.95);for(const v of [0.05,h-0.13])B.box(-w/2,y+v,-0.018,w/2,y+v+0.06,-0.010);B.k.push({y:y+h*0.5,z:-0.03});letterDragon(B,w*0.72,{body:[0.62,0.48,0.17],wing:[0.62,0.48,0.17]});B.k.pop()}),
  // a handrail up an open stair: pts, its foot on the treads
  stairrail:P(1,0.1,0,(B,it)=>{const p=it.pts,h=0.95;B.wood(OAK,0.75);B.k.tube(p.map(([x,y,z])=>[x,y+h,z]),0.042,{seg:7});B.k.tube(p.map(([x,y,z])=>[x,y+h*0.52,z]),0.024,{seg:5});for(let i=0;i<p.length;i++){const a=p[i],b=p[i+1],n=b?Math.max(1,Math.round(Math.hypot(b[0]-a[0],b[1]-a[1],b[2]-a[2])/0.9)):1;for(let j=0;j<n;j++){const t=j/n,q=b?a.map((v,m)=>v+(b[m]-v)*t):a;B.box(q[0]-0.035,q[1]-0.12,q[2]-0.035,q[0]+0.035,q[1]+h+0.03,q[2]+0.035)}}}),
  // the turn of an open stair of timber, a storey of it, over the floor it stands on: f1 the first flight and f2 the second, each from its foot to its
  // head, land the corners of the landing between them, fw how wide. The floor is open under f2 where the storey below comes up: edged, and railed at the end
  timberstair:P(1,0.1,0,function*(B,it){const {f1,f2,land,fw}=it,k=B.k,out=Math.sign(f1[0][0]-f2[0][0]),h=0.95,rail=pts=>{B.wood(OAK,0.75);for(const [q,r] of [[h,0.04],[h*0.52,0.023]])k.tube(pts.map(([x,y,z])=>[x,y+q,z]),r,{seg:6});for(let i=0;i<pts.length-1;i++){const a=pts[i],b=pts[i+1],n=Math.max(1,Math.round(Math.hypot(b[0]-a[0],b[2]-a[2])/0.85));for(let j=i?1:0;j<=n;j++){const [x,y,z]=a.map((v,m)=>v+(b[m]-v)*j/n);B.box(x-0.032,y-0.1,z-0.032,x+0.032,y+h+0.02,z+0.032)}}};
    for(const [a,b] of [f1,f2]){const n=Math.ceil((b[1]-a[1])/0.19),dz=(b[2]-a[2])/n,dy=(b[1]-a[1])/n,s=Math.sign(dz);B.wood(OAK,0.8);for(let i=0;i<n;i++){const y=a[1]+(i+1)*dy,z=a[2]+i*dz;B.box(a[0]-fw/2,y-0.055,Math.min(z-s*0.03,z+dz),a[0]+fw/2,y,Math.max(z-s*0.03,z+dz))}
      B.wood(DARK,0.7);for(const e of [-1,1]){const x=a[0]+e*(fw/2-0.03),u=x-0.03,v=x+0.03,P=(X,t,y)=>[X,a[1]+(b[1]-a[1])*t+y,a[2]+(b[2]-a[2])*t];for(const [X,f] of [[u,s],[v,-s]]){const Q=[P(X,0,-0.22),P(X,0,0.03),P(X,1,0.03),P(X,1,-0.22)];f>0?k.quad(...Q):k.quad(...Q.reverse())}const U=[P(v,0,-0.22),P(u,0,-0.22),P(u,1,-0.22),P(v,1,-0.22)];s>0?k.quad(...U.reverse()):k.quad(...U)}yield}
    const [[lx0,ly,lz0],[lx1,,lz1]]=land,x0=Math.min(lx0,lx1),x1=Math.max(lx0,lx1);B.wood(OAK,0.8);for(let i=0,n=Math.round((lz1-lz0)/0.23);i<n;i++)B.box(x0,ly-0.06,lz0+i*(lz1-lz0)/n+0.004,x1,ly,lz0+(i+1)*(lz1-lz0)/n-0.004);B.wood(DARK,0.7).box(x0,ly-0.24,lz0,x1,ly-0.06,lz0+0.1).box(x0,ly-0.24,lz1-0.1,x1,ly-0.06,lz1);
    const px=out>0?x1-0.06:x0+0.06;for(const z of [lz0+0.05,lz1-0.06])B.box(px-0.06,0,z-0.05,px+0.06,ly-0.06,z+0.05);yield;
    const o=f1[0][0]+out*(fw/2-0.03);rail([[o,f1[0][1],f1[0][2]+0.05],[o,ly,lz0+0.03],[o,ly,lz1-0.06]]);const q=f2[0][0]+out*(fw/2-0.03);rail([[q,f2[0][1],f2[0][2]],[q,f2[1][1]-0.55,f2[1][2]+(f2[0][2]-f2[1][2])*0.17]]);
    const a=f2[0][0]-fw/2,b=f2[0][0]+fw/2,z0=f2[1][2],z1=f2[0][2];rail([[a+0.03,0,z1+0.04],[b-0.03,0,z1+0.04]]);B.wood(DARK,0.6).box(a-0.03,-0.36,z0,a,0.012,z1).box(b,-0.36,z0,b+0.03,0.012,z1).box(a,-0.36,z0-0.03,b,0.012,z0).box(a,-0.36,z1,b,0.012,z1+0.03)}),
  // painted on the plaster of the stair by somebody with time: the city from up there, the lake, and the dragons of the house going out with the morning's letters
  postmural:P(3.2,0.04,0,function*(B,it){const L=it.L,k=B.k,y0=0.75,H=1.75,X=u=>-L/2+u*L,Y=v=>y0+v*H;let z=-0.006;const box=(c,u0,v0,u1,v1)=>{B.paint(c,0.85);k.box(X(u0),Y(v0),z,X(u1),Y(v1),z+0.004,{faces:'n'})},poly=(c,p)=>{B.paint(c,0.85);const q=p.map(([u,v])=>[X(u),Y(v),z]);k.poly(q,[0,0,-1])};
    [[0.62,0.40,0.22],[0.60,0.46,0.32],[0.46,0.46,0.42],[0.31,0.41,0.47],[0.20,0.33,0.46]].forEach((c,i)=>box(c,0,0.36+i*0.128,1,0.36+(i+1)*0.128));box([0.10,0.24,0.29],0,0.24,1,0.36);z-=0.003;
    B.paint([0.66,0.44,0.14],0.95);k.poly(Array.from({length:20},(_,i)=>[X(0.72)+Math.cos(i/20*TAU)*0.17,Y(0.47)+Math.sin(i/20*TAU)*0.17,z]),[0,0,-1]);z-=0.003;poly([0.27,0.27,0.30],[[1,0.34],[0,0.34],[0,0.45],[0.12,0.52],[0.22,0.44],[0.36,0.49],[0.5,0.40],[0.64,0.36],[0.82,0.42],[1,0.38]]);z-=0.003;box([0.13,0.29,0.33],0,0.25,1,0.345);for(let i=0;i<9;i++)box([0.30,0.42,0.42],0.05+i*0.105,0.27+(i%3)*0.022,0.10+i*0.105,0.275+(i%3)*0.022);yield;
    const W=[[0.50,0.40,0.26],[0.42,0.31,0.20],[0.55,0.46,0.33],[0.44,0.26,0.17]],R=[[0.34,0.10,0.05],[0.27,0.08,0.045],[0.12,0.16,0.19]];
    for(let row=0;row<3;row++){z-=0.003;for(let u=-0.02+row*0.02;u<0.99;){const w=ra(B,0.05,0.10),b=0.20-row*0.10,h=ra(B,0.08,0.15),e=Math.min(1,u+w),a=Math.max(0,u);if(e-a>0.02){const c=of(B,W).map(v=>v*(0.78+row*0.13));box(c,a,Math.max(0,b-0.1),e,b+h);poly(of(B,R),[[e,b+h],[a,b+h],[a+(e-a)*0.25,b+h+0.05],[e-(e-a)*0.25,b+h+0.05]]);z-=0.001;for(let i=0;i<3;i++)box([0.07,0.05,0.04],a+(e-a)*(0.2+i*0.25),b+h*0.45,a+(e-a)*(0.2+i*0.25)+0.007,b+h*0.45+0.035);z+=0.001}u+=w+0.004}yield}
    // the tower of the post among them, and a green dome
    z-=0.004;box([0.60,0.51,0.37],0.30,0,0.37,0.52);box([0.20,0.11,0.05],0.29,0.52,0.38,0.57);for(const u of [0.297,0.332,0.367])box([0.20,0.11,0.05],u,0.57,u+0.007,0.67);poly([0.10,0.23,0.20],[[0.395,0.67],[0.275,0.67],[0.335,0.83]]);poly([0.10,0.27,0.22],Array.from({length:12},(_,i)=>[0.60+Math.cos(i/11*PI)*0.045,0.26+Math.sin(i/11*PI)*0.13]));
    const C=[[[0.05,0.20,0.10],[0.45,0.14,0.05]],[[0.42,0.09,0.05],[0.55,0.30,0.08]],[[0.06,0.14,0.36],[0.20,0.30,0.45]],[[0.48,0.34,0.07],[0.52,0.44,0.20]],[[0.25,0.08,0.28],[0.42,0.20,0.34]]];[[0.16,0.74,0.42],[0.47,0.86,0.30],[0.58,0.66,0.52],[0.83,0.80,0.36],[0.90,0.60,0.22]].forEach(([u,v,s],i)=>{k.push({x:X(u),y:Y(v),z:z-0.03});letterDragon(B,s,{body:C[i][0],wing:C[i][1]});k.pop()});yield;
    B.paint([0.34,0.09,0.05],0.8);for(const v of [-0.03,1])B.box(-L/2-0.05,Y(v),-0.02,L/2+0.05,Y(v+0.03),0);for(const u of [-L/2-0.05,L/2])B.box(u,Y(-0.03),-0.02,u+0.05,Y(1.03),0)}),
};
export const postKit=(...n)=>Object.fromEntries(n.map(q=>[q,POST[q]]));
// for the catalog: one of each, in rows
export const postDraw=(B,H)=>Object.keys(POST).map((n,i)=>({n,x:(i%5)*3.2-6.4,z:(i/5|0)*2.8,y:n==='letterbasket'?2.6:0,draw:()=>POST[n].draw(B,{L:n==='pigeonholes'?2.6:n==='nest'?1.2:Math.min(2.6,POST[n].size[0]),D:POST[n].size[1],y:0,hh:n==='landing'?0.6:undefined,pts:[[-1,0,0],[0,0.7,0],[1,0.7,0]],f1:[[-0.5,0,-0.9],[-0.5,0.8,0.3]],f2:[[0.4,0.8,0.3],[0.4,1.6,-0.9]],land:[[-0.9,0.8,0.3],[0.8,0.8,1.0]],fw:0.8},H)}));

/* ---------- outside ---------- */
// The tower's shaft between the roofs and the aerie, a storey at a time: a molded course and a painted band at each floor, pilasters that meet in round
// arches under the deck, bands of colored stone (deco 'stripes'), hoods and shutters to the front windows. T: {r,D,S,n,trim,deco,stripe,wins:[x..],foot}, foot:
// how high the houses' roofs hide it. A generator; from afar only the courses and the dark of the windows are left
export function*shaft(X,T,lod){
  const {k,B}=X,{r,D,S,n,trim}=T,F=0.15,wx=r.x1-r.x0,wz=r.z1-r.z0,cx=(r.x0+r.x1)/2,cz=(r.z0+r.z1)/2,sides=[[cx,r.z0,0,wx],[cx,r.z1,PI,wx],[r.x0,cz,PI/2,wz],[r.x1,cz,-PI/2,wz]];
  const ring=(y0,y1,o)=>{if(lod>1){k.box(r.x0-o,y0,r.z0-o,r.x1+o,y1,r.z1+o,{faces:'nsewt'});return}k.box(r.x0-o,y0,r.z0-o,r.x1+o,y1,r.z0);k.box(r.x0-o,y0,r.z1,r.x1+o,y1,r.z1+o);k.box(r.x0-o,y0,r.z0,r.x0,y1,r.z1);k.box(r.x1,y0,r.z0,r.x1+o,y1,r.z1)};
  for(let i=1;i<n;i++){const y=F+i*S;X.stone(1.2);ring(y-0.12,y+0.10,0.11);if(lod<2){X.stone(1.05);ring(y+0.10,y+0.17,0.05);B.paint(trim,0.9);ring(y-0.50,y-0.12,0.018)}yield}
  if(lod>1){k.mat(15,{color:[0.05,0.042,0.035],seed:0.2});for(const [x,z,yaw,w] of sides){k.push({x,z,yaw});for(let i=1;i<n;i++)for(const s of [-1,1])k.box(s*w*0.25-0.32,F+i*S+1.15,-0.015,s*w*0.25+0.32,F+i*S+2.65,0,{faces:'n'});k.pop()}return}
  if(T.deco==='stripes'){k.mat(1,{color:T.stripe||[0.42,0.19,0.12],seed:0.31});for(let y=T.foot;y<D-2.6;y+=1.35){const q=(y-F)%S;if(q<0.6||q>S-0.9)continue;ring(y,y+0.32,0.012)}yield}
  // pilasters at the corners and up the middle of each side, and the arches they carry
  const top=F+D-1.25;for(const [x,z,yaw,w] of sides){k.push({x,z,yaw});const half=w/2-0.42,rad=half/2-0.13,spring=top-rad-0.12,mid=0.15;X.stone(1.1);
    for(const [a,b] of [[-w/2,-w/2+0.42],[-mid,mid],[w/2-0.42,w/2]])k.box(a,T.foot,-0.085,b,spring,0,{faces:'new'});
    for(const s of [-1,1]){const c=s*(mid+(w/2-0.42))/2,R=(w/2-0.42-mid)/2,m=lod?5:10;k.push({x:c});for(let i=0;i<m;i++){const p=i/m*PI,q=(i+1)/m*PI,P=(t,e)=>[Math.cos(t)*(R+e),spring+Math.sin(t)*Math.min(R,1.0)*(1+e/R),-0.085],A=P(p,0),C=P(q,0),E=[C[0],top,-0.085],G=[A[0],top,-0.085];k.quad(A,C,E,G);k.quad([A[0],A[1],0],[C[0],C[1],0],C,A)}k.pop()}
    k.box(-mid,spring,-0.085,mid,top,0,{faces:'n'});for(const s of [-1,1]){const a=s>0?w/2-0.42:-w/2;k.box(a,spring,-0.085,a+0.42,top,0,{faces:'new'})}
    X.stone(1.2);k.box(-w/2-0.06,top,-0.14,w/2+0.06,top+0.14,0);if(!lod){for(const c of [-w/2+0.21,0,w/2-0.21])k.box(c-0.25,spring-0.10,-0.13,c+0.25,spring+0.03,0)}k.pop();yield}
  // the front windows: a hood of stone and shutters in the color of the house
  if(!lod)for(let i=1;i<n;i++)for(const x of T.wins){const y=F+i*S;k.push({x,z:r.z0});X.stone(1.22);k.tube(Array.from({length:9},(_,j)=>{const a=j/8*PI;return [Math.cos(a)*0.52,y+2.72+Math.sin(a)*0.30,-0.05]}),0.07,{seg:5});for(const s of [-1,1]){const q=s*0.62;B.wood(trim.map(v=>v*0.7+0.03),0.9);k.box(q-0.19,y+1.16,-0.07,q+0.19,y+2.58,-0.01);B.wood(DARK);for(const h of [1.35,2.3])k.box(q-0.19,y+h,-0.085,q+0.19,y+h+0.06,-0.07)}k.pop()}
}
// the mark of the post in a round of stone, s across, looking -z
export function roundel(X,x,y,z,s,trim){const {k,B,lod}=X;k.push({x,y,z,scale:s});k.mat(2,{color:[0.68,0.64,0.56],seed:0.3});const n=lod?14:26,g=(q,d=-0.03)=>Array.from({length:n},(_,i)=>{const a=i/n*TAU;return [Math.cos(a)*q,Math.sin(a)*q,d]});k.poly(g(0.62),[0,0,-1]);B.m(5,[0.50,0.34,0.12]);k.tube([...g(0.62),g(0.62)[0],g(0.62)[1]],0.05,{seg:5,caps:false});B.paint(trim,0.9);k.poly(g(0.54,-0.035),[0,0,-1]);k.push({y:-0.02,z:-0.07});letterDragon(B,0.92,{gilt:true});k.pop();k.pop()}
// a lean roof of tile on two brackets over a door
export function pentRoof(X,x,z,w,y,roof,wood=DARK,depth=0.95){
  const {k,B}=X;k.mat(roof[0],{color:roof[1],seed:0.5});k.quad([x+w/2,y,z-depth],[x-w/2,y,z-depth],[x-w/2,y+0.5,z],[x+w/2,y+0.5,z]);B.wood(wood);k.quad([x-w/2,y-0.02,z-depth],[x+w/2,y-0.02,z-depth],[x+w/2,y+0.48,z],[x-w/2,y+0.48,z]);k.box(x-w/2,y-0.1,z-depth,x+w/2,y,z-depth+0.1);
  if(!X.lod)for(const s of [-1,1])B.rod([[x+s*(w/2-0.2),y-0.62,z],[x+s*(w/2-0.2),y-0.06,z-depth*0.86]],0.05,6);
}
// a ridged roof with its ridge along x. ends: which gables are shown ('w','e'); an end left out dies into a taller wall. back: no eave behind
export function saddle(X,x0,x1,z0,z1,y,rise,roof,stone,{ends='we',back=true,e=0.5}={}){
  const {k,B}=X,m=(z0+z1)/2,W=ends.includes('w')?x0-0.35:x0,E=ends.includes('e')?x1+0.35:x1,s=rise/((z1-z0)/2),f=z0-e,b=back?z1+e:z1,yf=y-e*s*0.55,yb=back?y-e*s*0.55:y,r=y+rise,L=X.lod>1?1:2;
  const slope=(z,yy,flip)=>{const mid=[(z+m)/2,(yy+r)/2-(L>1?0.07:0)],P=L>1?[[z,yy],mid,[m,r]]:[[z,yy],[m,r]];k.mat(roof[0],{color:roof[1],seed:0.5});for(let i=0;i<P.length-1;i++){const [a,p]=P[i],[c,q]=P[i+1];flip?k.quad([W,p,a],[E,p,a],[E,q,c],[W,q,c]):k.quad([E,p,a],[W,p,a],[W,q,c],[E,q,c])}
    if(X.lod<2){B.wood(DARK,0.4);flip?k.quad([E,yy-0.1,z],[W,yy-0.1,z],[W,r-0.12,m],[E,r-0.12,m]):k.quad([W,yy-0.1,z],[E,yy-0.1,z],[E,r-0.12,m],[W,r-0.12,m]);k.box(W,yy-0.14,z-0.05,E,yy+0.01,z+0.05)}};
  slope(f,yf,false);slope(b,yb,true);k.mat(roof[0],{color:roof[1].map(v=>v*0.8),seed:0.2});if(X.lod<2)k.tube([[W,r+0.03,m],[E,r+0.03,m]],0.12,{seg:6});
  stone();if(ends.includes('w'))k.tri([x0,y,z0],[x0,y,z1],[x0,r-0.1,m]);if(ends.includes('e'))k.tri([x1,y,z1],[x1,y,z0],[x1,r-0.1,m]);
  if(X.lod<2)for(const [q,on] of [[W,ends.includes('w')],[E,ends.includes('e')]])if(on){B.wood(DARK,0.7);for(const [z,yy] of [[f,yf],[b,yb]])k.tube([[q,yy-0.02,z],[q,r-0.02,m]],0.075,{seg:4})}
}
// one roof of four sides from the rectangle a at height ya in to b at yb, swept like a bell by `sweep`
function skirt(k,a,ya,b,yb,rows,sweep,down){
  const at=t=>{const u=Math.pow(t,sweep),l=(p,q)=>p+(q-p)*t;return {x0:l(a.x0,b.x0),x1:l(a.x1,b.x1),z0:l(a.z0,b.z0),z1:l(a.z1,b.z1),y:ya+(yb-ya)*u}};
  for(let i=0;i<rows;i++){const p=at(i/rows),q=at((i+1)/rows),A=[[p.x0,p.y,p.z0],[p.x1,p.y,p.z0],[p.x1,p.y,p.z1],[p.x0,p.y,p.z1]],C=[[q.x0,q.y,q.z0],[q.x1,q.y,q.z0],[q.x1,q.y,q.z1],[q.x0,q.y,q.z1]];
    for(let j=0;j<4;j++){const n=(j+1)&3;if(down)k.quad(A[j],A[n],C[n],C[j]);else k.quad(A[n],A[j],C[j],C[n])}}
  return at;
}
const grow=(r,d)=>({x0:r.x0-d,x1:r.x1+d,z0:r.z0-d,z1:r.z1+d});
// the frame of one storey: posts round a rectangle, the beam on them, braces, a rail
function*frame(X,r,y0,y1,A,{nx,nz,rail=0,t=0.24}){
  const {k,B,lod}=X,W=()=>B.wood(A.oak,0.8),posts=[],h=t/2,L=(a,b,n)=>Array.from({length:n+1},(_,i)=>a+(b-a)*i/n);
  for(const x of L(r.x0,r.x1,nx))for(const z of [r.z0,r.z1])posts.push([x,z]);for(const z of L(r.z0,r.z1,nz).slice(1,-1))for(const x of [r.x0,r.x1])posts.push([x,z]);
  W();for(const [x,z] of posts)k.box(x-h,y0,z-h,x+h,y1-0.2,z+h,{faces:'wens'});
  k.box(r.x0-h-0.05,y1-0.24,r.z0-h-0.04,r.x1+h+0.05,y1,r.z0+h+0.04);k.box(r.x0-h-0.05,y1-0.24,r.z1-h-0.04,r.x1+h+0.05,y1,r.z1+h+0.04);for(const x of [r.x0,r.x1])k.box(x-h-0.04,y1-0.24,r.z0,x+h+0.04,y1,r.z1);yield;
  if(lod>1)return;
  // knee braces in the plane of each side, curved a little, as shipwrights leave them
  const q=Math.min(0.72,(y1-y0)*0.32),brace=(x,z,dx,dz)=>{W();k.tube([[x+dx*0.06,y1-0.24-q,z+dz*0.06],[x+dx*q*0.32,y1-0.24-q*0.42,z+dz*q*0.32],[x+dx*q,y1-0.22,z+dz*q]],0.06,{seg:lod?4:5,caps:false})};
  if(!lod){for(const z of [r.z0,r.z1])L(r.x0,r.x1,nx).forEach((x,i)=>{if(i<nx)brace(x,z,1,0);if(i)brace(x,z,-1,0)});yield;for(const x of [r.x0,r.x1])L(r.z0,r.z1,nz).forEach((z,i)=>{if(i<nz)brace(x,z,0,1);if(i)brace(x,z,0,-1)});yield}
  else for(const [x,z] of [[r.x0,r.z0],[r.x1,r.z0],[r.x0,r.z1],[r.x1,r.z1]]){brace(x,z,x===r.x0?1:-1,0);brace(x,z,0,z===r.z0?1:-1)}
  if(rail){W();for(const y of lod?[y0+rail]:[y0+rail,y0+rail*0.5])for(const [a,b] of [[[r.x0,r.z0],[r.x1,r.z0]],[[r.x0,r.z1],[r.x1,r.z1]],[[r.x0,r.z0],[r.x0,r.z1]],[[r.x1,r.z0],[r.x1,r.z1]]])k.tube([[a[0],y,a[1]],[b[0],y,b[1]]],y>y0+rail*0.7?0.055:0.035,{seg:5,caps:false})}
}
const vane=(X,x,y,z,s,yaw)=>{const {k,B,lod}=X;B.iron();k.cyl(x,y-0.1,z,0.05,0.025,1.0*s+0.35,lod?4:7,{caps:false});B.m(5,[0.70,0.52,0.20],0,0.9);k.sphere(x,y+0.08,z,0.13*s,0.13*s,0.13*s,{seg:lod?6:10,rings:lod?4:7});if(lod>1)return;k.push({x,y:y+1.0*s+0.42,z,yaw});letterDragon(B,1.05*s,{gilt:true,both:true,letter:true});k.pop()};

export function*aerie(X,A,lod){
  const {k,B}=X,{r,D,E,loft}=A,F=0.15,y=F+D,top=F+D+1.0,wood=(q=1)=>B.wood(A.oak.map(v=>v*q),0.8),roof=(q=1)=>k.mat(A.roof[0],{color:A.roof[1].map(v=>v*q),seed:0.5}),far=lod>1,in_=0.3,out=0.17;k.win(null);
  // the stone under it: corner stones, a course, brackets that carry the deck out over the wall
  if(!far){X.stone(1.2);for(const x of [r.x0,r.x1])for(const z of [r.z0,r.z1]){if(lod)continue;for(let i=0,h=0.42;(i+1)*h<y-0.5;i++){const a=i&1?0.48:0.34,b=i&1?0.34:0.48,sx=x===r.x0?1:-1,sz=z===r.z0?1:-1;k.box(Math.min(x-sx*0.045,x+sx*a),i*h+0.02,Math.min(z-sz*0.045,z+sz*b),Math.max(x-sx*0.045,x+sx*a),(i+1)*h-0.02,Math.max(z-sz*0.045,z+sz*b))}}
    yield;const n=(a,b)=>Math.max(2,Math.round((b-a)/(lod?1.6:0.85))),br=(x,z,yaw)=>{k.push({x,y:y-0.2,z,yaw});wood(0.9);k.box(-0.08,-0.16,-out-0.06,0.08,0,0.02);if(!lod)k.tube([[0,-0.62,0],[0,-0.36,-0.07],[0,-0.12,-out-0.0]],0.06,{seg:5});k.pop()};
    for(let i=0,m=n(r.x0,r.x1);i<m;i++){const x=r.x0+(i+0.5)*(r.x1-r.x0)/m;br(x,r.z0,0);br(x,r.z1,PI)}for(let i=0,m=n(r.z0,r.z1);i<m;i++){const z=r.z0+(i+0.5)*(r.z1-r.z0)/m;br(r.x0,z,PI/2);br(r.x1,z,-PI/2)}yield}
  // the breastwork of boards, waist high, with a broad worn rail that dragons like to sit on
  {const o=grow(r,out),i=grow(r,-in_),ring=(a,b,y0,y1)=>{k.box(a.x0,y0,a.z0,a.x1,y1,b.z0);k.box(a.x0,y0,b.z1,a.x1,y1,a.z1);k.box(a.x0,y0,b.z0,b.x0,y1,b.z1);k.box(b.x1,y0,b.z0,a.x1,y1,b.z1)};
    wood();ring(o,i,y-0.2,top);B.wood(WORN,0.85);ring(grow(r,out+0.09),grow(r,-in_-0.05),top,top+0.08);yield;
    if(!lod){wood(0.72);const n=Math.round((o.x1-o.x0)/0.42),m=Math.round((o.z1-o.z0)/0.42);for(let j=0;j<=n;j++){const x=o.x0+j*(o.x1-o.x0)/n;for(const z of [o.z0,o.z1])k.box(x-0.022,y-0.2,z-0.018,x+0.022,top,z+0.018,{faces:'wens'})}for(let j=0;j<=m;j++){const z=o.z0+j*(o.z1-o.z0)/m;for(const x of [o.x0,o.x1])k.box(x-0.018,y-0.2,z-0.022,x+0.018,top,z+0.022,{faces:'wens'})}
      // the painted band, and what runs down from a rail they like
      B.paint(A.trim,0.85);ring(grow(r,out+0.012),grow(r,out-0.02),y+0.06,y+0.24);B.paint(MESS,0.8);for(let j=0;j<18;j++){const s=B.R()*4|0,t=B.R(),l=ra(B,0.12,0.5),w=ra(B,0.012,0.03),q=out+0.02,x=s<2?r.x0+t*(r.x1-r.x0):s===2?r.x0-q:r.x1+q,z=s===0?r.z0-q:s===1?r.z1+q:r.z0+t*(r.z1-r.z0);s<2?k.box(x-w,top-l,z-0.004,x+w,top,z+0.004,{faces:'nsb'}):k.box(x-0.004,top-l,z-w,x+0.004,top,z+w,{faces:'web'})}yield}}
  if(!far){
    // the deck, its boards, and the way down through it
    const d=grow(r,-in_),w=A.well,Q=(x0,z0,x1,z1)=>{if(x1-x0>0.01&&z1-z0>0.01)k.quad([x0,y,z1],[x1,y,z1],[x1,y,z0],[x0,y,z0])};B.wood([0.25,0.175,0.10],0.75);Q(d.x0,d.z0,w.x0,d.z1);Q(w.x1,d.z0,d.x1,d.z1);Q(w.x0,d.z0,w.x1,w.z0);Q(w.x0,w.z1,w.x1,d.z1);
    wood(0.7);const c=y-0.42;k.quad([w.x0,c,w.z1],[w.x0,c,w.z0],[w.x0,y,w.z0],[w.x0,y,w.z1]);k.quad([w.x1,c,w.z0],[w.x1,c,w.z1],[w.x1,y,w.z1],[w.x1,y,w.z0]);k.quad([w.x0,c,w.z0],[w.x1,c,w.z0],[w.x1,y,w.z0],[w.x0,y,w.z0]);k.quad([w.x1,c,w.z1],[w.x0,c,w.z1],[w.x0,y,w.z1],[w.x1,y,w.z1]);
    if(!lod){B.paint([0.05,0.035,0.02],0.5);for(let x=d.x0+0.21;x<d.x1;x+=0.21){const cut=x>w.x0&&x<w.x1;for(const [a,b] of cut?[[d.z0,w.z0],[w.z1,d.z1]]:[[d.z0,d.z1]])k.quad([x-0.006,y+0.002,b],[x+0.006,y+0.002,b],[x+0.006,y+0.002,a],[x-0.006,y+0.002,a])}
      // a rail round the stairhead, open where one steps off
      wood();const rl=[[w.x0-0.05,w.z0+0.1],[w.x0-0.05,w.z1+0.05],[w.x1+0.04,w.z1+0.05]];for(const h of [0.5,0.98])k.tube(rl.map(([a,b])=>[a,y+h,b]),h>0.9?0.045:0.03,{seg:6});for(const [a,b] of [...rl,[rl[0][0],(w.z0+w.z1)/2+0.05]])k.box(a-0.05,y,b-0.05,a+0.05,y+1.04,b+0.05);
      if(w.x1<d.x1-0.12){k.tube([[w.x1+0.04,y+0.98,w.z0+0.1],[w.x1+0.04,y+0.98,w.z1+0.05]],0.045,{seg:6})}}
    yield}
  const e=F+E,ov=A.over??0.75;yield*frame(X,r,far?top:top+0.05,e,A,{nx:A.nx??2,nz:A.nz??3});
  // the roof over it
  if(A.style==='saddle'){
    const al=A.along==='z',R=al?{a0:r.z0,a1:r.z1,b0:r.x0,b1:r.x1}:{a0:r.x0,a1:r.x1,b0:r.z0,b1:r.z1},pt=(a,yy,b)=>al?[b,yy,a]:[a,yy,b],bm=(R.b0+R.b1)/2,rise=A.rise,a0=R.a0-0.95,a1=R.a1+0.95,ridge=e+rise,rows=far?1:3,q4=(p,q,s,t,f)=>(al===f)?k.quad(p,q,s,t):k.quad(q,p,t,s),half=u=>((R.b1-R.b0)/2+ov)*(1-Math.pow(Math.max(0,(u-e+0.22)/(ridge-e+0.22)),1/1.22))-0.2;   // half: how wide it is inside at a height
    for(const s of [-1,1]){const b=bm+s*((R.b1-R.b0)/2+ov),yb=e-0.22,at=t=>[b+(bm-b)*t,yb+(ridge-yb)*Math.pow(t,1.22)];
      for(let i=0;i<rows;i++){const [p,u]=at(i/rows),[q,v]=at((i+1)/rows);roof();q4(pt(a0,u,p),pt(a1,u,p),pt(a1,v,q),pt(a0,v,q),s<0);if(!far){wood(0.55);q4(pt(a1,u-0.09,p),pt(a0,u-0.09,p),pt(a0,v-0.09,q),pt(a1,v-0.09,q),s<0)}}
      if(!far){wood();const g=[0,0.33,0.67,1].map(at);for(const a of [a0,a1])k.tube(g.map(([p,u])=>pt(a,u-0.03,p)),0.10,{seg:5});if(!lod)for(let a=R.a0;a<=R.a1+0.01;a+=(R.a1-R.a0)/5)k.tube(g.map(([p,u])=>pt(a,u-0.15,p)),0.055,{seg:4,caps:false})}yield}
    roof(0.8);k.tube([pt(a0,ridge+0.04,bm),pt(a1,ridge+0.04,bm)],0.13,{seg:far?4:6});if(!far){wood();k.tube([pt(a0-0.75,ridge-0.12,bm),pt(a1+0.75,ridge-0.12,bm)],0.085,{seg:6});
      // open gables: a collar beam, a king post, slats above
      for(const a of [R.a0,R.a1]){const h=e+rise*0.42,hw=half(h+0.09);k.box(...pt(a-0.07,h-0.09,bm-hw),...pt(a+0.07,h+0.09,bm+hw));k.box(...pt(a-0.08,e-0.1,bm-0.08),...pt(a+0.08,ridge-0.2,bm+0.08));if(!lod)for(const s of [-1,1])k.tube([pt(a,e,bm+s*hw*0.55),pt(a,h,bm+s*0.1)],0.05,{seg:5});
        if(!lod){for(let j=0;j<4;j++){const u=h+0.2+j*0.27,wd=half(u+0.16);if(wd>0.15)k.box(...pt(a-0.03,u,bm-wd),...pt(a+0.03,u+0.16,bm+wd))}}}}
    const v=pt((a0+a1)/2,ridge+0.1,bm);vane(X,v[0],v[1],v[2],0.95,A.turn??0.5);yield;
  }else{
    const c={x:(r.x0+r.x1)/2,z:(r.z0+r.z1)/2},L=loft.half,lr={x0:c.x-L,x1:c.x+L,z0:c.z-L,z1:c.z+L},ly=F+loft.y,eave=grow(r,ov),rows=far?2:5,lift=A.style==='tiers'?1.9:1.35;
    roof();skirt(k,eave,e-0.3,grow(lr,0.12),ly-0.05,rows,lift);yield;
    if(!far){wood(0.5);skirt(k,grow(eave,-0.02),e-0.42,lr,ly-0.2,2,lift,true);wood();for(const [a,b] of [[eave.z0,1],[eave.z1,-1]])k.box(eave.x0,e-0.44,Math.min(a,a+b*0.09),eave.x1,e-0.27,Math.max(a,a+b*0.09));for(const [a,b] of [[eave.x0,1],[eave.x1,-1]])k.box(Math.min(a,a+b*0.09),e-0.44,eave.z0,Math.max(a,a+b*0.09),e-0.27,eave.z1);
      // hips
      roof(0.75);const at=t=>Math.pow(t,lift);for(const sx of [0,1])for(const sz of [0,1])k.tube(Array.from({length:rows+1},(_,i)=>{const t=i/rows,p=(a,b)=>a+(b-a)*t;return [p(sx?eave.x1:eave.x0,sx?lr.x1:lr.x0),e-0.27+(ly-e+0.25)*at(t),p(sz?eave.z1:eave.z0,sz?lr.z1:lr.z0)]}),0.085,{seg:lod?4:6});
      if(A.style==='tiers'){B.m(5,[0.62,0.45,0.15],0,0.85);for(const x of [eave.x0,eave.x1])for(const z of [eave.z0,eave.z1]){const sx=x<c.x?-1:1,sz=z<c.z?-1:1;k.tube([[x,e-0.27,z],[x+sx*0.22,e-0.16,z+sz*0.22],[x+sx*0.34,e+0.16,z+sz*0.34]],t=>0.085-0.05*t,{seg:5})}}yield}
    // the upper loft: a floor, posts, a rail, and its own cap
    wood();k.box(lr.x0-0.28,ly-0.12,lr.z0-0.28,lr.x1+0.28,ly,lr.z1+0.28);const le=ly+loft.h;yield*frame(X,lr,ly,le,A,{nx:loft.n??1,nz:loft.n??1,rail:0.42,t:0.17});
    if(A.style==='bell'){const q=L*1.42+0.35,H=loft.cap,seg=far?8:lod?14:24;roof();k.lathe([[q,-0.18],[q*0.93,0.06],[q*0.86,H*0.16],[q*0.80,H*0.32],[q*0.64,H*0.50],[q*0.40,H*0.66],[q*0.20,H*0.80],[q*0.08,H*0.94],[0,H]],seg,{x:c.x,y:le,z:c.z});if(!far){wood(0.5);k.disc(c.x,le-0.17,c.z,q,seg,{down:true});B.m(5,[0.62,0.45,0.15],0,0.85);k.tube(Array.from({length:seg+1},(_,i)=>{const a=i/seg*TAU;return [c.x+Math.cos(a)*q,le-0.17,c.z+Math.sin(a)*q]}),0.05,{seg:4,caps:false})}}
    else{const ce=grow(lr,loft.over??0.42),pt={x0:c.x-0.03,x1:c.x+0.03,z0:c.z-0.03,z1:c.z+0.03};roof();skirt(k,ce,le-0.16,pt,le+loft.cap,far?2:4,lift);if(!far){wood(0.5);k.quad([ce.x0,le-0.17,ce.z0],[ce.x1,le-0.17,ce.z0],[ce.x1,le-0.17,ce.z1],[ce.x0,le-0.17,ce.z1]);if(A.style==='tiers'){B.m(5,[0.62,0.45,0.15],0,0.85);for(const x of [ce.x0,ce.x1])for(const z of [ce.z0,ce.z1])k.tube([[x,le-0.15,z],[x+Math.sign(x-c.x)*0.2,le,z+Math.sign(z-c.z)*0.2],[x+Math.sign(x-c.x)*0.26,le+0.24,z+Math.sign(z-c.z)*0.26]],t=>0.06-0.035*t,{seg:5})}}}
    yield;vane(X,c.x,le+loft.cap,c.z,loft.half>1.5?1.35:1,A.turn??0.5);
    // a ladder for the keeper
    if(!lod){wood();const x=c.x-0.35,z=c.z+L*0.4;for(const s of [-0.2,0.2])k.tube([[x+s,y,z-0.9],[x+s,ly,z]],0.032,{seg:5});for(let i=1;i<(ly-y)/0.32;i++){const t=i*0.32/(ly-y);k.tube([[x-0.2,y+t*(ly-y),z-0.9+0.9*t],[x+0.2,y+t*(ly-y),z-0.9+0.9*t]],0.02,{seg:4,caps:false})}}
    yield}
  // ledges to come down on: planks on two struts, pale where claws have been, a round bar at the lip
  for(const q of A.ledges){const w=q.w??1.5,b=q.back??0.6;k.push({x:q.x,y:F+q.y,z:q.z,yaw:q.yaw});B.wood(far?A.oak:WORN,0.9);k.box(-w/2,-0.08,-0.72,w/2,0,b);if(!far){wood();k.tube([[-w/2-0.08,-0.03,-0.74],[w/2+0.08,-0.03,-0.74]],0.055,{seg:lod?4:7});for(const s of [-1,1])k.tube([[s*(w/2-0.18),-(q.strut??0.95),q.strut?0.14:b],[s*(w/2-0.18),-0.08,-0.5]],0.06,{seg:lod?4:6,caps:false});
      if(!lod){B.paint([0.06,0.04,0.025],0.5);for(let x=-w/2+0.22;x<w/2-0.1;x+=0.22)k.box(x-0.006,0,-0.70,x+0.006,0.003,b,{faces:'t'});B.paint([0.50,0.42,0.29],0.9);for(let i=0;i<9;i++){const x=ra(B,-0.4,0.4),z=ra(B,-0.6,0);k.box(x-0.008,0.001,z,x+0.008,0.005,z+ra(B,0.1,0.25),{faces:'t'})}B.paint(MESS,0.85);for(let i=0;i<4;i++)B.ball(ra(B,-0.5,0.5),0.003,ra(B,-0.5,0.3),ra(B,0.03,0.07),0.005,ra(B,0.02,0.06),7,3)}}k.pop()}yield;
  // poles that reach out from the corners
  if(!far)for(const q of A.perches){if(q.on!=='pole')continue;const s=Math.sin(q.yaw),c=Math.cos(q.yaw),b=q.back??0.75;k.push({x:q.x,y:F+q.y,z:q.z,yaw:q.yaw});wood();k.tube([[0,-0.06,b],[0,-0.05,-0.30]],0.055,{seg:lod?4:7});k.tube([[0,-0.62,b],[0,-0.08,0.05]],0.04,{seg:lod?4:5,caps:false});B.wood(WORN,0.9);k.tube([[-0.30,-0.04,0],[0.30,-0.04,0]],0.042,{seg:lod?4:8});if(!lod){B.cloth(JUTE,0.9);k.tube([[-0.12,-0.04,0],[0.12,-0.04,0]],0.05,{seg:8,caps:false})}k.pop();void s;void c}
  if(lod)return;yield;
  // a pennant in the office's color
  {const q=A.flag;if(q){B.iron();k.cyl(q.x,F+q.y,q.z,0.035,0.025,2.2,6);B.cloth(A.trim.map(v=>Math.min(0.6,v*1.3)),0.95);const fy=F+q.y+2.05,n=8,P=(i,s)=>[q.x+(q.dx??1)*i/n*1.5,fy-0.32+s*0.32*(1-i/n*0.75),q.z+Math.sin(i*0.9)*0.05];for(let i=0;i<n;i++){k.quad(P(i,-1),P(i+1,-1),P(i+1,1),P(i,1));k.quad(P(i+1,-1),P(i,-1),P(i,1),P(i+1,1))}}}
}
