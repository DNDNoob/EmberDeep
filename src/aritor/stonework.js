// What holds the hillsides up, built near the player by houses.js into its chunk: dry-stone terraces behind the houses (P.walls) and the
// stair lanes (P.stairs) with their side walls, worn treads, handrails, pots and weeds. terrace(k,q) and flight(k,q,heightAt) fill a Kit.
import {MAT} from '../assets/aritor-kit.js';
import {mulberry32} from '../lib/rng.js';
import {TAU,clamp,lerp} from '../lib/math.js';

const RUBBLE=[0.36,0.30,0.215],TREAD=[0.47,0.405,0.305],COPE=[0.45,0.385,0.285],IRON=[0.035,0.033,0.032],GREENS=[[0.06,0.11,0.025],[0.085,0.13,0.03],[0.05,0.085,0.03]],BLOOMS=[[0.55,0.05,0.05],[0.68,0.27,0.36],[0.7,0.5,0.08],[0.42,0.14,0.42]];
const dice=q=>mulberry32(((q.x*73.1+q.z*37.7+q.y0*11.3)*1000)>>>0);
const tone=(c,v)=>c.map(a=>a*v);

// a spray of leaves: small tilted quads round a middle, `n` of them; hang: drawn out downward
function leaves(k,R,cx,cy,cz,rx,ry,rz,n,size,col,face){
  k.mat(MAT.LEAVES,{color:col,y:0.012,seed:R()});
  for(let i=0;i<n;i++){const a=R()*TAU,q=Math.sqrt(R()),x=cx+Math.cos(a)*q*rx,z=cz+Math.sin(a)*q*rz,y=cy+(R()*2-1)*ry,s=size*(0.7+R()*0.7),t=R()*TAU,c=Math.cos(t)*s,d=Math.sin(t)*s,l=(R()-0.3)*s;
    if(face)k.quad([x+c*0.5,y+d*0.5,z],[x-d*0.4,y+c*0.4,z-l*0.4-0.03],[x-c*0.5,y-d*0.5,z],[x+d*0.4,y-c*0.4,z-l*0.3]);
    else k.quad([x+c*0.5,y,z+d*0.5],[x+d*0.4,y+l*0.6,z-c*0.4],[x-c*0.5,y+l*0.2,z-d*0.5],[x-d*0.4,y-l*0.3,z+c*0.4])}
}
function blades(k,R,x,y,z,n,h,col){k.mat(MAT.LEAVES,{color:col,y:0.01,seed:R()});for(let i=0;i<n;i++){const a=R()*TAU,c=Math.cos(a),s=Math.sin(a),l=h*(0.5+R()*0.6),w=0.014+h*0.02,b=l*(0.25+R()*0.4);
  k.tri([x-s*w,y,z+c*w],[x+s*w,y,z-c*w],[x+c*b,y+l,z+s*b]);k.tri([x+s*w,y,z-c*w],[x-s*w,y,z+c*w],[x+c*b,y+l,z+s*b])}}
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
