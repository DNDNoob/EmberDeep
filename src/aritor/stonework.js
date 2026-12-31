// What holds the hillsides up, built near the player by houses.js into its chunk: dry-stone terraces behind the houses (P.walls) and the
// stair lanes (P.stairs) with their side walls, worn treads, handrails, pots and weeds. terrace(k,q) and flight(k,q,heightAt) fill a Kit.
import {MAT} from '../assets/aritor-kit.js';
import {mulberry32,valueNoise2} from '../lib/rng.js';
import {TAU,clamp,lerp,smoothstep} from '../lib/math.js';
import {leaves,blades,GREENS,tone} from '../assets/aritor-wayside.js';
import {archPanel} from '../assets/aritor-masonry.js';
import {FACE,BACK,LEAN,APRON,STAIR} from './quaywall.js';

const RUBBLE=[0.36,0.30,0.215],TREAD=[0.47,0.405,0.305],COPE=[0.45,0.385,0.285],IRON=[0.035,0.033,0.032],BLOOMS=[[0.55,0.05,0.05],[0.68,0.27,0.36],[0.7,0.5,0.08],[0.42,0.14,0.42]];
const dice=q=>mulberry32(((q.x*73.1+q.z*37.7+q.y0*11.3)*1000)>>>0);

function pot(k,R,x,y,z,s){k.mat(MAT.TILE,{color:tone([0.44,0.18,0.08],0.8+R()*0.4),seed:R()});k.lathe([[0.001,0],[0.12*s,0],[0.19*s,0.26*s],[0.215*s,0.27*s],[0.215*s,0.32*s],[0.17*s,0.32*s],[0.001,0.28*s]],8,{x,y,z});
  leaves(k,R,x,y+0.5*s,z,0.24*s,0.2*s,0.24*s,30,0.12*s,GREENS[R()*3|0]);if(R()<0.7)leaves(k,R,x,y+0.62*s,z,0.22*s,0.12*s,0.22*s,9,0.085*s,BLOOMS[R()*4|0])}

// a dry-stone terrace against the slope: a battered face of rough stone, uneven coping, plants in the bed and hanging down
export function terrace(k,q){
  const R=dice(q),hw=q.w/2,hd=q.d/2,h=q.y1-q.y0,lean=Math.min(0.3,h*0.075),seed=R(),f=-hd,at=y=>f-lean*(1-clamp(y/h,0,1));
  k.push({x:q.x,y:q.y0,z:q.z,yaw:q.yaw});
  k.mat(MAT.STONE,{color:tone(RUBBLE,0.9),seed});k.quad([hw,-0.7,at(0)],[-hw,-0.7,at(0)],[-hw,h,f],[hw,h,f],{uv:[[0,-0.7],[q.w,-0.7],[q.w,h],[0,h]]});
  for(const s of [-1,1])k.quad(...(s>0?[[hw,-0.7,hd],[hw,-0.7,at(0)],[hw,h,f],[hw,h,hd]]:[[-hw,-0.7,at(0)],[-hw,-0.7,hd],[-hw,h,hd],[-hw,h,f]]));k.box(-hw,-0.7,hd-0.05,hw,h,hd,{faces:'s'});
  // stones standing proud of the face, the biggest at the foot
  const n=Math.min(46,Math.round(q.w*h*1.5));
  for(let i=0;i<n;i++){const y=R()**1.3*(h-0.25),big=1-y/h*0.5,a=(0.16+R()*0.24)*big+0.05,b=(0.09+R()*0.10)*big+0.03,x=lerp(-hw+a,hw-a,R()),z=at(y+b),o=0.03+R()*0.06;
    k.mat(MAT.ROCK,{color:tone(RUBBLE,0.72+R()*0.7),seed:R()});k.box(x-a,y,z-o,x+a,y+b*2,z+0.12,{faces:'wentb'})}
  // here and there a buttress carries the wall
  if(h>2.2)for(let x=-hw+1.2+R()*2;x<hw-0.8;x+=4.2+R()*2.4){k.mat(MAT.STONE,{color:tone(RUBBLE,1.02),seed:R()});const w=0.34,o=0.62,t=h*0.78;k.quad([x+w,-0.6,f-o-lean],[x-w,-0.6,f-o-lean],[x-w,t,f-0.12],[x+w,t,f-0.12]);
    k.quad([x-w,-0.6,f-o-lean],[x-w,-0.6,f],[x-w,t,f],[x-w,t,f-0.12]);k.quad([x+w,-0.6,f],[x+w,-0.6,f-o-lean],[x+w,t,f-0.12],[x+w,t,f]);k.quad([x+w,t,f-0.12],[x-w,t,f-0.12],[x-w,t+0.2,f],[x+w,t+0.2,f])}
  // coping: slabs of every length, one now and then gone
  for(let x=-hw-0.05;x<hw;){const l=Math.min(0.5+R()*0.75,hw+0.05-x),t=0.09+R()*0.07;if(R()>0.06&&l>0.12){k.mat(MAT.STONE,{color:tone(COPE,0.8+R()*0.35),seed:R()});k.box(x+0.01,h-0.02,f-0.09-R()*0.05,x+l-0.01,h+t,f+0.34+R()*0.06,{faces:'wentb'})}x+=l}
  k.mat(MAT.PLASTER,{color:[0.085,0.075,0.04],seed});k.box(-hw,h-0.05,f+0.3,hw,h+0.04,hd,{faces:'t'});
  for(let x=-hw+0.4;x<hw-0.3;x+=0.55+R()*0.9){const g=R(),z=f+0.75+R()*(q.d-1.2);if(g<0.35)leaves(k,R,x,h+0.28,z,0.42,0.24,0.36,40,0.13,GREENS[R()*3|0]);else if(g<0.5){leaves(k,R,x,h+0.2,z,0.3,0.14,0.3,24,0.11,GREENS[1]);leaves(k,R,x,h+0.33,z,0.28,0.1,0.28,12,0.08,BLOOMS[R()*4|0])}else blades(k,R,x,h+0.02,z,9,0.42,GREENS[1])}
  // what hangs over the edge, and weeds in the joints and at the foot
  for(let x=-hw+R()*2;x<hw-0.4;x+=1.6+R()*3.4){const l=Math.min(h*0.85,0.5+R()*1.5),col=GREENS[R()*3|0];for(let y=0;y<l;y+=0.3)leaves(k,R,x+(R()-0.5)*0.2,h-y,at(h-y)-0.09,0.34*(1-y/l*0.6),0.2,0.03,18,0.105,col,true)}
  for(let i=0;i<q.w*0.7;i++)blades(k,R,lerp(-hw,hw,R()),R()<0.5?0:R()*h*0.8,at(0.4)-0.06,5,0.24,GREENS[R()*3|0]);
  k.pop();
}

// a flight of stone steps (or a landing) with its stringers: local z climbs from y0 to y1
export function flight(k,q,heightAt,deckAt=()=>null){
  const R=dice(q),hw=q.w/2,hd=q.d/2,n=Math.max(1,Math.round(q.rise/0.17)),run=q.d/n,c=Math.cos(q.yaw),s=Math.sin(q.yaw),flat=q.rise<0.05,seed=R();
  const land=(x,z)=>heightAt(q.x+x*c+z*s,q.z-x*s+z*c)-q.y0,step=z=>q.rise*clamp((z+hd)/q.d,0,1);
  k.push({x:q.x,y:q.y0,z:q.z,yaw:q.yaw});
  // treads: each its own slab, dished where feet fall, the riser in its shadow
  for(let j=0;j<n;j++){const z=-hd+j*run,top=q.rise*(j+1)/n,g=Math.min(land(0,z+run/2),top)-0.4,v=0.78+R()*0.3,e=top-0.035,m=hw*(0.42+R()*0.12),off=(R()-0.5)*0.2;
    k.mat(MAT.STONE,{color:tone(RUBBLE,0.62+R()*0.12),seed:R()});k.quad([hw,g,z],[-hw,g,z],[-hw,top-0.05,z],[hw,top-0.05,z]);
    k.mat(MAT.STONE,{color:tone(TREAD,v),seed:R()});const zn=z-(flat?0:0.035),zf=z+run,d=flat?0:0.026,P=[[-hw,top],[-m+off,top-d],[m+off,top-d],[hw,top]];
    for(let i=0;i<3;i++){const [a,ya]=P[i],[b,yb]=P[i+1];if(i===1)k.color=tone(TREAD,v*1.13);else k.color=tone(TREAD,v*0.92);k.quad([b,yb,zn],[a,ya,zn],[a,ya,zf],[b,yb,zf]);if(!flat)k.quad([b,e-0.03,zn],[a,e-0.03,zn],[a,ya,zn],[b,yb,zn])}
    if(!flat&&R()<0.3)blades(k,R,(R()<0.5?-1:1)*(hw-0.08-R()*0.2),top,zf-0.03,5,0.17,GREENS[1])}
  // a landing or a foot step is closed at the back too, where it stands over the lane
  if(flat){const g=Math.min(land(0,hd),land(hw,hd),land(-hw,hd),0)-0.4;k.mat(MAT.STONE,{color:tone(RUBBLE,0.7),seed});k.quad([-hw,g,hd],[hw,g,hd],[hw,0,hd],[-hw,0,hd])}
  if(q.foot){for(const e of [-1,1])k.box(e>0?hw:-hw-0.26,Math.min(land(e*hw,0),0)-0.4,-hd,e>0?hw+0.26:-hw,0.02,hd,{faces:'wenst'});k.pop();return}
  // side walls: a curb along the steps, taller where the hill stands over them, down to the ground where it falls away
  const N=Math.max(2,Math.ceil(q.d/1.2)),W=0.26;
  for(const e of [-1,1]){const row=[];let drop=0;
    for(let i=0;i<=N;i++){const z=lerp(-hd,hd,i/N),y=step(z),g=Math.max(land(e*(hw+0.3),z),land(e*(hw+0.9),z)-0.25),lo=Math.min(land(e*(hw+W),z),y);drop=Math.max(drop,y-land(e*(hw+0.9),z));row.push([z,Math.max(y+0.2,Math.min(g+0.16,y+2.6)),lo-0.5,y])}
    const a=e*hw,b=e*(hw+W);
    // (where another flight runs into this one the side is open)
    const open=row.map((r,i)=>i<N&&[0.2,0.8].some(t=>{const z=lerp(r[0],row[i+1][0],t),x=e*(hw+0.2),y=deckAt(q.x+x*c+z*s,q.z-x*s+z*c);return y!==null&&Math.abs(y-q.y0-step(z))<2.2}));
    for(let i=0;i<N;i++){if(open[i])continue;const [z0,t0,l0]=row[i],[z1,t1,l1]=row[i+1];k.mat(MAT.STONE,{color:tone(RUBBLE,0.88+R()*0.16),seed});
      const inn=[[a,l0,z0],[a,l1,z1],[a,t1,z1],[a,t0,z0]],out=[[b,l1,z1],[b,l0,z0],[b,t0,z0],[b,t1,z1]];
      if(e>0){k.quad(...inn);k.quad(...out)}else{k.quad(inn[1],inn[0],inn[3],inn[2]);k.quad(out[1],out[0],out[3],out[2])}
      k.mat(MAT.STONE,{color:tone(COPE,0.82+R()*0.3),seed:R()});const p=e*(hw-0.03),r=e*(hw+W+0.05),u=0.09,z0_=z0+(i?0.012:0),z1_=z1-0.012,A=[[p,t0,z0_],[r,t0,z0_],[r,t1,z1_],[p,t1,z1_]],B=A.map(v=>[v[0],v[1]+u,v[2]]),Q=(i0,i1,i2,i3)=>e>0?k.quad(i3,i2,i1,i0):k.quad(i0,i1,i2,i3);
      Q(...B);Q(A[0],A[3],B[3],B[0]);Q(A[2],A[1],B[1],B[2]);Q(A[1],A[0],B[0],B[1])}
    if(!open[0]){const [z,t,l]=row[0];k.mat(MAT.STONE,{color:tone(RUBBLE,0.9),seed});e>0?k.quad([b,l,z],[a,l,z],[a,t,z],[b,t,z]):k.quad([a,l,z],[b,l,z],[b,t,z],[a,t,z])}
    // an iron rail where one could fall, or on the one side of a steep flight
    if(drop>0.9||(!flat&&q.rise>1&&e===(seed<0.5?-1:1)&&seed*7%1<0.7)){k.mat(MAT.PAINT,{color:IRON,seed});const x=e*(hw+W/2),pts=row.map(r=>[x,Math.max(r[3]+1.02,r[1]+0.4),r[0]]);for(let i=0;i<N;i++)if(!open[i])k.tube([pts[i],pts[i+1]],0.022,{seg:5});
      row.forEach((r,i)=>{const o=i===0?0.05:i===N?-0.05:0;if(!open[Math.min(i,N-1)])k.box(x-0.014,r[1]+0.05,r[0]-0.014+o,x+0.014,pts[i][1],r[0]+0.014+o,{faces:'wens'})})}
    else if(R()<0.5){const i=R()*N|0,r=row[i];if(!open[i])leaves(k,R,e*(hw+W+0.2),Math.min(r[1],r[2]+0.75)+0.1,r[0]+0.4,0.3,0.24,0.5,44,0.1,GREENS[R()*3|0])}
    if(flat&&R()<0.45)pot(k,R,e*(hw-0.26),0,hd-0.35-R()*0.4,0.85+R()*0.4);
    for(let i=0;i<3;i++){const z=lerp(-hd,hd,R());blades(k,R,e*(hw+W+0.1),land(e*(hw+W+0.1),z)-0.02,z,6,0.34,GREENS[R()*3|0])}}
  k.pop();
}

// The wall that holds the town over a quay (quaywall.js): courses leaning back from a heavy foot, buttresses between the bays, vaults with
// plank doors, mooring rings, weep holes with their long stains, a walk with its parapet on top and a stair up the face. Behind, the walk
// steps with risers and slopes down to the ground; shoulders and a turned corner carry it on to the bank. Faces -z
export function quayWall(k,q,lod=0){
  const R=dice({...q,y0:q.y}),Y=q.y,ASH=[0.40,0.345,0.255],seed=R(),fz=(y,top)=>FACE+(y-Y)*LEAN,S=q.stair;
  // damp and dirt over the vertices added since `from`: green black at the foot, runs of it from above, the sheltered top pale
  const weather=(from,top)=>{const P=k.A[0],C=k.A[3];for(let i=from;i<k.count;i++){const x=P[i*3],y=P[i*3+1]-Y,z=P[i*3+2],u=(x-q.x)*Math.cos(q.yaw)-(z-q.z)*Math.sin(q.yaw),n=valueNoise2(u*0.35+seed*9,y*0.3,5),run=valueNoise2(u*1.9,y*0.12+seed*7,7),foot=1-smoothstep(0.15,1.7,y+(n-0.5)*1.3),wet=smoothstep(0.56,0.78,run)*smoothstep(top-Y,1,y)*0.5;
    const a=clamp(foot*0.62+wet*0.7,0,0.8),v=0.86+0.3*n;for(let c=0;c<3;c++)C[i*3+c]=lerp(C[i*3+c]*v,[0.055,0.062,0.040][c],a)}};
  // the face, in lifts so that it can be stained
  const face=(x0,x1,top,nx)=>{const w=x1-x0,H=top-Y,ny=lod?3:7,from=k.count;k.mat(MAT.STONE,{color:tone(ASH,0.92+R()*0.12),seed});
    for(let j=0;j<ny;j++)for(let i=0;i<nx;i++){const a=x0+w*i/nx,b=x0+w*(i+1)/nx,y0=j?Y+H*j/ny:Y-0.9,y1=Y+H*(j+1)/ny,z0=fz(Math.max(y0,Y)),z1=fz(y1);k.quad([b,y0,z0],[a,y0,z0],[a,y1,z1],[b,y1,z1],{uv:[[-b,y0],[-a,y0],[-a,y1],[-b,y1]]})}
    weather(from,top)};
  // the plinth it stands on, courses of long blocks, each its own shade
  const plinth=(x0,x1,top,cx=0,open=0)=>{const from=k.count;for(const [y,h,o] of [[Y-0.05,0.5,0.24],[Y+0.45,0.42,0.12]])for(let x=x0;x<x1-0.02;){if(open&&x>cx-open-0.01&&x<cx+open-0.01){x=cx+open;continue}const l=Math.min(0.9+R()*0.9,(open&&x<cx-open?cx-open:x1)-x);k.mat(MAT.STONE,{color:tone(ASH,0.78+R()*0.4),seed:R()});k.box(x+0.008,y,fz(y+h)-o-R()*0.03,x+l-0.008,y+h,fz(y)+0.2,{faces:'wnet',bevel:0});x+=l}weather(from,top)};
  // the string course, the parapet and its coping
  const parapet=(a,b,top,ft)=>{if(b-a<0.1)return;
    k.mat(MAT.STONE,{color:tone(ASH,1.24),seed:R()});k.box(a,top-0.34,ft-0.2,b,top-0.06,ft+0.1,{faces:'wnetb'});
    k.mat(MAT.STONE,{color:tone(ASH,1.04),seed:R()});k.box(a,top-0.06,ft,b,top+0.86,ft+0.44,{faces:'wenst'});
    for(let x=a;x<b-0.02;){const l=lod?b-a:Math.min(1.1+R()*0.5,b-x);k.mat(MAT.STONE,{color:tone(COPE,0.95+R()*0.3),seed:R()});k.box(x+0.006,top+0.86,ft-0.09,x+l-0.006,top+1.02,ft+0.53,{faces:'wenstb',bevel:0});x+=l}};
  const PAVE=[0.35,0.305,0.235],flat=(pts,col)=>{k.mat(MAT.STONE,{color:col,seed:R()});k.quad(...pts,{uv:pts.map(p=>[p[0],p[2]])})};
  // the walk and the apron that brings it down to the ground
  const walk=({x0,x1,top,foot})=>{const ft=FACE+(top-Y)*LEAN,z=BACK+APRON;
    flat([[x0,top,BACK],[x1,top,BACK],[x1,top,ft],[x0,top,ft]],PAVE);flat([[x0,foot,z],[x1,foot,z],[x1,top,BACK],[x0,top,BACK]],tone(PAVE,0.9));k.quad([x0,top-1.4,BACK],[x1,top-1.4,BACK],[x1,top,BACK],[x0,top,BACK])};
  // the side of a length of walk and of its apron, down to another's profile; `to` is the way it faces along x
  const side=(x,to,lo,hi)=>{const Q=(a,b,c,d)=>to<0?k.quad(a,b,c,d):k.quad(b,a,d,c),z=BACK+APRON,f=y=>[x,y,FACE+(y-Y)*LEAN];
    k.mat(MAT.STONE,{color:tone(ASH,0.9),seed});if(hi.top-lo.top>0.005)Q(f(lo.top),[x,lo.top,BACK],[x,hi.top,BACK],f(hi.top));Q([x,lo.top,BACK],[x,lo.foot,z],[x,hi.foot,z],[x,hi.top,BACK])};
  k.push({x:q.x,y:0,z:q.z,yaw:q.yaw});
  const nb=q.bays.length,run=[...q.bays,...q.ends||[]].sort((a,b)=>a.x0-b.x0);
  // every length of walk, a riser at each step with a nosing to show it, and the two outer sides
  for(const [i,B] of run.entries()){walk(B);const N=run[i+1];if(!N)continue;
    const up=N.top>B.top,lo=up?B:N,hi=up?N:B,x=N.x0;side(x,up?-1:1,lo,hi);
    if(hi.top-lo.top>0.005){const a=up?x:x-0.32,b=a+0.32,y=hi.top+0.006;flat([[a,y,BACK],[b,y,BACK],[b,y,FACE+(y-Y)*LEAN+0.44],[a,y,FACE+(y-Y)*LEAN+0.44]],tone(COPE,1.2))}}
  for(const [e,to,B] of [[run[0].x0,-1,run[0]],[run.at(-1).x1,1,run.at(-1)]])side(e,to,{top:B.top-1.2,foot:B.foot-1.2},B);
  // the shoulders' own face, outer end and parapet
  for(const E of q.ends||[]){const {x0,x1,top}=E,ft=FACE+(top-Y)*LEAN,e=E.side<0?x0:x1;face(x0,x1,top,lod?1:3);if(!lod)plinth(x0,x1,top);parapet(x0,x1,top,ft);
    const from=k.count;k.mat(MAT.STONE,{color:tone(ASH,0.94),seed});const A=[e,Y-0.9,FACE],B=[e,Y-0.9,BACK],C=[e,top,BACK],D=[e,top,ft];E.side<0?k.quad(A,B,C,D):k.quad(B,A,D,C);weather(from,top)}
  for(const [bi,B] of q.bays.entries()){const {x0,x1,top}=B,w=x1-x0,H=top-Y,cx=(x0+x1)/2,ft=FACE+H*LEAN,inStair=S&&cx>Math.min(S.x0,S.x1)-2.6&&cx<Math.max(S.x0,S.x1)+2.6;
    face(x0,x1,top,lod?2:6);let from;
    if(bi===0||bi===nb-1){from=k.count;k.mat(MAT.STONE,{color:tone(ASH,0.94),seed});for(const [e,on] of [[x0,bi===0],[x1,bi===nb-1]])if(on){const A=[e,Y-0.9,FACE],B_=[e,Y-0.9,BACK],C=[e,top,BACK],D=[e,top,ft];e===x0?k.quad(A,B_,C,D):k.quad(B_,A,D,C)}weather(from,top)}
    const vault=!inStair&&w>4&&(bi+(seed*7|0))%2===0,open=vault?1.62:0;
    if(!lod){plinth(x0,x1,top,cx,open);
      // stones standing a finger proud, others worn back
      from=k.count;for(let i=0;i<w*H*0.42;i++){const y=Y+1+R()*(H-1.7),l=0.3+R()*0.5,x=x0+l+R()*(w-2*l),h=0.24+R()*0.12;k.mat(MAT.STONE,{color:tone(ASH,0.7+R()*0.62),seed:R()});k.box(x-l,y,fz(y)-0.035-R()*0.03,x+l,y+h,fz(y)+0.1,{faces:'wentb'})}weather(from,top)}
    const gap=S&&S.at>x0&&S.at<x1;for(const [a,b] of gap?[[x0,S.at-1.05],[S.at+1.05,x1]]:[[x0,x1]])parapet(a,b,top,ft);
    // what is in the bay: a vault with plank doors, or a mooring ring; and always a weep hole or two with its stain
    if(!inStair&&w>4){const dw=2.3,dh=Math.min(3,H-1.6);
      if(vault){const z=fz(Y+0.1)-0.27;
        // the frame of dressed stone comes forward plumb out of the leaning wall
        k.mat(MAT.STONE,{color:tone(ASH,1.2),seed:R()});const Rr=dw/2,sp=Y+dh-Rr,na=lod?6:11,rim=0.46;
        for(const s of [-1,1])for(let y=Y-0.05,j=0;y<sp-0.02;j++){const h=Math.min(lod?sp-y:0.42+R()*0.1,sp-y),l=rim+(j&1?0.14:0);k.mat(MAT.STONE,{color:tone(ASH,1.05+R()*0.3),seed:R()});k.box(s>0?cx+Rr:cx-Rr-l,y+0.006,z,s>0?cx+Rr+l:cx-Rr,y+h-0.006,fz(y+h)+0.1,{faces:'wentb'});y+=h}
        for(let i=0;i<na;i++){const a0=Math.PI*i/na,a1=Math.PI*(i+1)/na,key=i===(na-1)/2,o=rim+(key?0.16:0),pt=(a,r,d)=>[cx+Math.cos(a)*r,sp+Math.sin(a)*r,d];k.mat(MAT.STONE,{color:tone(ASH,key?1.45:1.08+R()*0.3),seed:R()});const zf=z-(key?0.06:0),e=0.008;
          k.quad(pt(a1-e,Rr,zf),pt(a1-e,Rr+o,zf),pt(a0+e,Rr+o,zf),pt(a0+e,Rr,zf));k.quad(pt(a0,Rr+o,zf),pt(a1,Rr+o,zf),pt(a1,Rr+o,zf+1),pt(a0,Rr+o,zf+1));k.quad(pt(a1,Rr,zf),pt(a0,Rr,zf),pt(a0,Rr,zf+0.5),pt(a1,Rr,zf+0.5))}
        k.mat(MAT.STONE,{color:tone(ASH,0.6),seed});for(const s of [-1,1])s>0?k.quad([cx+Rr,Y,z],[cx+Rr,Y,z+0.5],[cx+Rr,sp,z+0.5],[cx+Rr,sp,z]):k.quad([cx-Rr,Y,z+0.5],[cx-Rr,Y,z],[cx-Rr,sp,z],[cx-Rr,sp,z+0.5]);
        // the doors, set back in it (the wall behind is hidden by them)
        const zd=Math.min(z+0.24,FACE-0.03);k.mat(MAT.TIMBER,{color:[[0.13,0.085,0.05],[0.055,0.095,0.10],[0.15,0.05,0.035]][R()*3|0],seed:R()});archPanel(k,cx,Y,zd,dw,dh,lod?6:12);
        if(!lod){k.mat(MAT.PAINT,{color:IRON,seed});for(const s of [-1,1]){for(const y of [0.5,1.55]){k.box(cx+s*0.08,Y+y,zd-0.035,cx+s*(Rr-0.04),Y+y+0.09,zd,{faces:'wentb'})}k.tube(Array.from({length:9},(_,i)=>[cx+s*0.17+Math.cos(TAU*i/8)*0.08,Y+1.12+Math.sin(TAU*i/8)*0.08,zd-0.06]),0.014,{seg:4,caps:false})}k.box(cx-0.018,Y,zd-0.02,cx+0.018,Y+dh-0.05,zd,{faces:'wen'})}}
      else if(!lod)for(const x of [cx-w*0.22,cx+w*0.22]){const y=Y+1.15,z=fz(y)-0.05;k.mat(MAT.PAINT,{color:IRON,seed});k.box(x-0.13,y-0.02,z-0.03,x+0.13,y+0.26,z+0.1,{faces:'wentb'});k.tube(Array.from({length:13},(_,i)=>[x+Math.sin(TAU*i/12)*0.21,y-0.10+Math.cos(TAU*i/12)*0.21,z-0.08-0.05*(1-Math.cos(TAU*i/12))]),0.028,{seg:5,caps:false});
        // rust run down from it
        k.mat(MAT.STONE,{color:[0.20,0.095,0.04],seed});k.quad([x+0.07,Y+0.95,fz(Y+0.95)-0.008-0.12],[x-0.06,Y+0.95,fz(Y+0.95)-0.008-0.12],[x-0.10,y-0.02,z-0.012],[x+0.10,y-0.02,z-0.012])}}
    if(!lod)for(const x of [cx-w*0.3+R()*0.6,cx+w*0.3-R()*0.6]){const y=Y+H*(0.62+R()*0.12);k.mat(MAT.PAINT,{color:[0.012,0.011,0.01],seed});k.quad([x+0.09,y,fz(y)-0.075],[x-0.09,y,fz(y)-0.075],[x-0.09,y+0.22,fz(y+0.22)-0.075],[x+0.09,y+0.22,fz(y+0.22)-0.075]);
      k.mat(MAT.STONE,{color:tone(ASH,1.15),seed:R()});k.box(x-0.2,y+0.22,fz(y)-0.10,x+0.2,y+0.34,fz(y)+0.1,{faces:'wentb'});
      const l=0.9+R()*1.3;k.mat(MAT.STONE,{color:[0.15,0.14,0.095],seed});k.tri([x,y-l,fz(y-l)-0.07],[x-0.075,y,fz(y)-0.072],[x+0.075,y,fz(y)-0.072])}
    // green: a caper bush out of the joints, something hanging over the parapet
    if(!lod){for(let i=0;i<2;i++)if(R()<0.75){const x=x0+0.6+R()*(w-1.2),y=Y+1.8+R()*(H-2.6);leaves(k,R,x,y,fz(y)-0.12,0.30,0.22,0.10,26,0.10,GREENS[R()*3|0],true)}
      if(R()<0.45){const x=x0+0.8+R()*(w-1.6),l=0.8+R()*1.6,col=GREENS[R()*3|0];for(let y=0;y<l;y+=0.28)leaves(k,R,x+(R()-0.5)*0.25,top+0.9-y,ft-0.13,0.42*(1-y/l*0.6),0.22,0.04,20,0.11,col,true)}
      for(let i=0;i<3;i++)blades(k,R,x0+R()*w,Y,FACE-0.3,5,0.26,GREENS[R()*3|0])}
    // buttresses at the bay's edges, stepped and weathered
    for(const [x,on,T] of [[x0,true,Math.min(top,q.bays[bi-1]?.top??top)],[x1,bi===nb-1,top]]){if(!on||S&&x>Math.min(S.x0,S.x1,S.at-1.2)-0.7&&x<Math.max(S.x0,S.x1,S.at+1.2)+0.7)continue;
      const b=0.56,h=T-Y,from=k.count;for(const [y0,y1,o0,o1] of [[-0.9,h*0.5,0.95,0.72],[h*0.5,h*0.86,0.52,0.38]]){const a0=fz(Y+y0)-o0,a1=fz(Y+y1)-o1,c0=fz(Y+y1)+0.05;k.mat(MAT.STONE,{color:tone(ASH,1.0+R()*0.12),seed:R()});
        const n=lod?1:3;for(let i=0;i<n;i++){const u=i/n,v=(i+1)/n,ya=Y+lerp(y0,y1,u),yb=Y+lerp(y0,y1,v),za=lerp(a0,a1,u),zb=lerp(a0,a1,v);k.quad([x+b,ya,za],[x-b,ya,za],[x-b,yb,zb],[x+b,yb,zb]);k.quad([x-b,ya,za],[x-b,ya,c0],[x-b,yb,c0],[x-b,yb,zb]);k.quad([x+b,ya,c0],[x+b,ya,za],[x+b,yb,zb],[x+b,yb,c0])}
        // its weathering: a sloped cap
        k.mat(MAT.STONE,{color:tone(COPE,1.05),seed:R()});const e=b+0.07,yc=Y+y1,o=a1-0.08,cz=fz(Y+y1+0.42)+0.02;k.quad([x+e,yc,o],[x-e,yc,o],[x-e,yc+0.42,cz],[x+e,yc+0.42,cz]);k.quad([x+e,yc-0.13,o],[x-e,yc-0.13,o],[x-e,yc,o],[x+e,yc,o]);k.tri([x-e,yc,o],[x-e,yc,cz],[x-e,yc+0.42,cz]);k.tri([x+e,yc,cz],[x+e,yc,o],[x+e,yc+0.42,cz])}
      weather(from,T);
      if(!lod){k.mat(MAT.STONE,{color:tone(COPE,1.1),seed:R()});k.box(x-0.42,T+0.9,fz(T)-0.16,x+0.42,T+1.22,fz(T)+0.6,{faces:'wenstb',bevel:0.03})}}
  }
  // the wedge where the next wall turns away (quaywall.js): its floor, its face and a parapet across it
  if(q.corner){const {top,low:[a0,b0],high:[a1,b1],back:[u,v]}=q.corner,at=(p,y)=>[p[0],y,p[1]],mix=(p,r,t)=>[lerp(p[0],r[0],t),lerp(p[1],r[1],t),lerp(p[2],r[2],t)];
    flat([at(u,top),at(v,top),b1,a1],PAVE);
    const from=k.count,nx=lod?2:4,ny=lod?3:6;k.mat(MAT.STONE,{color:tone(ASH,0.96),seed});
    const pt=(i,j)=>mix(mix(a0,a1,j/ny),mix(b0,b1,j/ny),i/nx),len=Math.hypot(b1[0]-a1[0],b1[2]-a1[2]);
    for(let j=0;j<ny;j++)for(let i=0;i<nx;i++){const c=[pt(i+1,j),pt(i,j),pt(i,j+1),pt(i+1,j+1)];k.quad(...c,{uv:c.map((p,n)=>[-len*(i+(n===0||n===3))/nx,p[1]])})}
    weather(from,top);
    k.push({x:a1[0],y:0,z:a1[2],yaw:Math.atan2(a1[2]-b1[2],b1[0]-a1[0])});parapet(0,len,top,0);k.pop()}
  // where the bank stands beside the end of the quay, the wall turns the corner and steps down with it
  for(const g of q.wings||[]){for(const [i,e] of g.segs.entries()){const {z0,z1,top}=e,X=g.x,o=g.side*0.9,fx=y=>X+g.side*((y-Y)*LEAN-0.02);let f=k.count;k.mat(MAT.STONE,{color:tone(ASH,0.9+R()*0.14),seed});
      const face=(y0,y1,u0,u1,d=0)=>{const a=[fx(y0)-g.side*d,y0,u0],b=[fx(y0)-g.side*d,y0,u1],c=[fx(y1)-g.side*d,y1,u1],h=[fx(y1)-g.side*d,y1,u0],uv=[[u0,y0],[u1,y0],[u1,y1],[u0,y1]];g.side<0?k.quad(b,a,h,c,{uv:[uv[1],uv[0],uv[3],uv[2]]}):k.quad(a,b,c,h,{uv})};
      const n=lod?2:5;for(let j=0;j<n;j++)for(let m=0;m<2;m++)face(Y-0.9+(top-Y+0.9)*j/n,Y-0.9+(top-Y+0.9)*(j+1)/n,lerp(z0,z1,m/2),lerp(z0,z1,(m+1)/2));
      if(!lod)for(let j=0;j<(z1-z0)*(top-Y)*0.5;j++){const y=Y+0.4+R()*Math.max(0.1,top-Y-0.9),l=0.3+R()*0.4,z=z0+l+R()*Math.max(0,z1-z0-2*l);k.mat(MAT.STONE,{color:tone(ASH,0.7+R()*0.6),seed:R()});face(y,y+0.3,Math.max(z0,z-l),Math.min(z1,z+l),0.035)}
      weather(f,top);const xi=fx(top);k.mat(MAT.STONE,{color:tone(COPE,0.95+R()*0.25),seed:R()});k.box(Math.min(xi-g.side*0.1,xi+o),top-0.02,z0-(i===g.segs.length-1?0.1:0),Math.max(xi-g.side*0.1,xi+o),top+0.2,z1,{faces:'wenstb',bevel:0.03});
      k.mat(MAT.STONE,{color:tone(ASH,0.9),seed});k.box(Math.min(fx(Y),xi+o),Y-0.9,z0,Math.max(xi+0.02*g.side,xi+o),top,z0+0.3,{faces:'n'})}}
  // the stair: solid masonry against the wall, treads worn in the middle, an iron rail on the side of the drop
  if(S){const n=lod?8:Math.max(6,Math.round((S.top-Y)/0.17)),run=S.x1-S.x0,zi=FACE+0.65,zo=FACE-STAIR.w-0.1,rise=S.top-Y,d=S.dir;
    for(let i=0;i<n;i++){const a=S.x0+run*i/n,b=S.x0+run*(i+1)/n,y=Y+rise*(i+1)/n,l=Math.min(a,b),r=Math.max(a,b),from=k.count;
      k.mat(MAT.STONE,{color:tone(ASH,1.05),seed});k.quad([r,Y-0.3,zo],[l,Y-0.3,zo],[l,y-0.13,zo],[r,y-0.13,zo],{uv:[[-r,Y],[-l,Y],[-l,y],[-r,y]]});weather(from,S.top);
      k.mat(MAT.STONE,{color:tone(TREAD,0.86+R()*0.3),seed:R()});k.box(l-(d>0?0.03:0),y-0.15,zo-0.06,r+(d<0?0.03:0),y,zi,{faces:'wnet'})}
    const e=S.at+d*1.1,l=Math.min(S.x1,e),r=Math.max(S.x1,e),from=k.count;k.mat(MAT.STONE,{color:tone(ASH,1.02),seed});k.quad([r,Y-0.3,zo],[l,Y-0.3,zo],[l,S.top,zo],[r,S.top,zo],{uv:[[-r,Y],[-l,Y],[-l,S.top],[-r,S.top]]});d>0?k.quad([e,Y-0.3,zi],[e,Y-0.3,zo],[e,S.top,zo],[e,S.top,zi]):k.quad([e,Y-0.3,zo],[e,Y-0.3,zi],[e,S.top,zi],[e,S.top,zo]);weather(from,S.top);
    k.mat(MAT.STONE,{color:tone(TREAD,1.05),seed:R()});k.box(l,S.top-0.16,zo-0.06,r,S.top,FACE+rise*LEAN+0.6,{faces:'wenst'});
    if(!lod){k.mat(MAT.PAINT,{color:IRON,seed});const zr=zo+0.1,pts=[[S.x0,Y+0.95,zr],[S.x1,S.top+0.95,zr],[e-d*0.1,S.top+0.95,zr],[e-d*0.1,S.top+0.95,FACE+rise*LEAN]];for(let i=1;i<4;i++)k.tube([pts[i-1],pts[i]],0.026,{seg:5});
      const m=Math.round(Math.abs(run)/1.3);for(let i=0;i<=m;i++){const x=lerp(S.x0,S.x1,i/m),y=lerp(Y,S.top,i/m);k.box(x-0.016,y,zr-0.016,x+0.016,y+0.95,zr+0.016,{faces:'wens'})}for(const z of [zr,FACE-0.6])k.box(e-d*0.1-0.016,S.top,z-0.016,e-d*0.1+0.016,S.top+0.95,z+0.016,{faces:'wens'})}}
  k.pop();
}

// what grows and lies about where the paving gives out and nobody builds: tufts, weeds in flower, stones, a few stalks along the walls.
// One chunk's worth, a row at a time: free(x,z) says whether a spot is clear. Yields after each row with something in the kit
export function*verge(k,P,{x0,z0,size,detail=1,free}){
  const R=mulberry32(((x0*13.7+z0*7.3)*10)>>>0),step=[4.2,2.1,1.8][detail]??2.1,cv=[0,0,0,0];
  for(let z=z0+step/2;z<z0+size;z+=step){let any=0;
    for(let x=x0+step/2;x<x0+size;x+=step){
      const px=x+(R()-0.5)*step,pz=z+(R()-0.5)*step,v=R();P.coverAt(px,pz,cv);const [paved,green,wood]=cv;
      // thickest along the ragged edge of the paving, thinner over the open ground, almost none in gardens and streets
      const edge=paved>0.06&&paved<0.62?1:0,q=edge?0.8:paved>=0.62?0.018:green>0.4?0.10:0.3+0.55*(Math.sin(px*0.21+Math.sin(pz*0.13)*2)*Math.sin(pz*0.17)>-0.1);
      if(v>q*(1-wood*0.6)||P.shoreAt(px,pz)<16||!free(px,pz))continue;
      const y=P.heightAt(px,pz),dx=P.heightAt(px+0.5,pz)-P.heightAt(px-0.5,pz),dz=P.heightAt(px,pz+0.5)-P.heightAt(px,pz-0.5);if(Math.hypot(dx,dz)>1)continue;any++;
      const kind=R(),n=2+(R()*4|0);
      if(kind<0.68){const dry=R(),col=dry<0.35?[0.20,0.165,0.065]:tone(GREENS[R()*3|0],0.8+R()*0.6),h=0.16+R()*0.26;
        for(let i=0;i<n;i++){const a=(R()-0.5)*0.9,b=(R()-0.5)*0.9;blades(k,R,px+a,y+a*dx+b*dz-0.02,pz+b,5+(R()*4|0),h*(0.7+R()*0.6),col)}}
      else if(kind<0.80){const h=0.13+R()*0.12;leaves(k,R,px,y+h*0.7,pz,0.24,h*0.7,0.24,14,0.085,GREENS[R()*3|0]);if(R()<0.5)leaves(k,R,px,y+h*1.6,pz,0.2,0.05,0.2,5,0.045,BLOOMS[R()*4|0])}
      else for(let i=0;i<n;i++){const s=0.05+R()*R()*0.24,a=(R()-0.5)*1.1,b=(R()-0.5)*1.1,g=y+a*dx+b*dz;k.mat(MAT.ROCK,{color:tone(COPE,0.62+R()*0.5),seed:R()});
        k.sphere(px+a,g+s*0.12,pz+b,s,s*(0.45+R()*0.3),s*(0.7+R()*0.3),{seg:6,rings:4,noise:(u,v_,w)=>0.85+0.22*Math.sin(u*5+w*4+px)+0.1*Math.sin(v_*7+pz)});
        if(i===0&&s>0.14)blades(k,R,px+a+s*0.7,g-0.02,pz+b,5,0.2,GREENS[1])}
    }
    if(any)yield}
}
