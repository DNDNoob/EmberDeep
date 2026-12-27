// What is under the hall at the bottom of the way down (src/kart/deep.js): the elevator's next stop, as a plan. Data and arithmetic only (no THREE).
// Everything here is in the hall's own space (x to the right, z toward the tunnel), with y counted from the floor of the gallery; toHall and fromHall in
// deep.js turn it into the room's. From the elevator: a dark gallery with one long window, and the lab on the other side of the glass, where nobody can go;
// a door at the end of the gallery, the stairs round an open shaft with a window at each of the first landings, and a last room at the foot of them.
import {clamp,smoothstep} from '../lib/math.js';
import {hash2} from '../lib/rng.js';

export const DROP=60;   // how far below the hall the gallery is
/** The elevator: its threshold in the hall, and at the gallery. */
export const CAR={x:0,z:-19,w:0.95,in:1.42},STOP={x:17,z:1.3};
export const GALLERY={x0:-1.25,x1:25,z0:1.3,z1:5,h:4.9,door:{w:1.25,h:2.7},glass:{x0:9.6,x1:24.4,y0:0.55,y1:3.7}};
/** The lab has a space of its own: x across, z away from the glass, its corner of the world at `at`. */
export const LAB={at:{x:17,z:5.3},w:8.5,l:24,h:6.2};
// ---- the stairs: a is how far round one has come, in radians, 0 at the door from the gallery and growing all the way down
const TURN=Math.PI/2;
export const STAIRS={z:16,r0:5,r1:8,mid:6.5,rise:3.6,flat:15*Math.PI/180,n:16,windows:6,steps:20,exit:{w:1.3,h:2.7}};
export const stairY=a=>{const i=clamp(Math.floor(a/TURN+0.5),0,STAIRS.n),off=a-i*TURN,f=STAIRS.flat,k=clamp((Math.abs(off)-f)/(TURN-2*f),0,0.5);return -STAIRS.rise*clamp(i+Math.sign(off)*k,0,STAIRS.n)};
export const onStairs=(a,r=STAIRS.mid)=>({x:Math.sin(a)*r,z:STAIRS.z-Math.cos(a)*r,y:stairY(a)});
/** Which way round somebody at p is, given how high up they are: the turns are far apart, so the height settles it. */
export function roundAt(p){
  const a=Math.atan2(p.x,STAIRS.z-p.z);let best=a,b=1e9;for(let k=0;k<=STAIRS.n/4;k++){const q=a+k*2*Math.PI,d=Math.abs(stairY(q)-p.y);if(d<b-1e-6){b=d;best=q}}return best;
}
export const END=STAIRS.n*TURN,MAX=END+STAIRS.flat*0.95;
/** The room at the foot of the stairs, behind the last door. */
export const FOOT={y:-STAIRS.rise*STAIRS.n,z1:STAIRS.z-STAIRS.r1,z0:-1.5,w:4.6,h:3.6,lift:[-4.6,3.4]};
/** Behind the shutter: the middle of the stage of the show (src/show/), and the way from the shutter to it. */
export const SHOW={x:0,z:-20.4,r:8.75,aisle:2.3,door:3.2};
/** Once the lab's window is broken: how high the sill is, and where one can climb over it. */
export const SILL={y:0.55,x0:GALLERY.glass.x0+3.2,x1:GALLERY.glass.x1-3.2};

// ---- where one can stand: shapes that overlap at the doors. From one of them you can only go on into another
const box=(x0,x1,z0,z1)=>({fit:(p,r)=>p.x>=x0+r&&p.x<=x1-r&&p.z>=z0+r&&p.z<=z1-r,pull(p,r){p.x=clamp(p.x,x0+r,x1-r);p.z=clamp(p.z,z0+r,z1-r)}});
const SHAPES={
  car:box(STOP.x-1.29,STOP.x+1.29,STOP.z-CAR.in-0.34,STOP.z+0.9),
  gallery:box(GALLERY.x0,GALLERY.x1,GALLERY.z0+0.2,GALLERY.z1-0.25),
  way:box(-GALLERY.door.w,GALLERY.door.w,GALLERY.z1-1.2,STAIRS.z-STAIRS.r1+0.9),
  stairs:{fit(p,r){const d=Math.hypot(p.x,p.z-STAIRS.z),a=roundAt(p);return d>=STAIRS.r0+r&&d<=STAIRS.r1-r&&a>=-STAIRS.flat*0.95&&a<=MAX},
    pull(p,r){const d=Math.hypot(p.x,p.z-STAIRS.z)||1,q=clamp(d,STAIRS.r0+r,STAIRS.r1-r),a=clamp(roundAt(p),-STAIRS.flat*0.95,MAX);p.x=Math.sin(a)*q;p.z=STAIRS.z-Math.cos(a)*q}},
  exit:box(-STAIRS.exit.w,STAIRS.exit.w,FOOT.z1-1.2,FOOT.z1+0.9),
  foot:box(-FOOT.w,FOOT.w,FOOT.z0,FOOT.z1-0.3),
  aisle:box(-SHOW.aisle,SHOW.aisle,SHOW.z+7.6,FOOT.z0+0.9),
  stage:{fit:(p,r)=>Math.hypot(p.x-SHOW.x,p.z-SHOW.z)<=SHOW.r-r,pull(p,r){const x=p.x-SHOW.x,z=p.z-SHOW.z,k=Math.min(1,(SHOW.r-r)/(Math.hypot(x,z)||1));p.x=SHOW.x+x*k;p.z=SHOW.z+z*k}},
  sill:box(SILL.x0,SILL.x1,GALLERY.z1-1.4,LAB.at.z+1.3),
  lab:{fit:(p,r)=>{const q={x:p.x,z:p.z};SHAPES.lab.pull(q,r);return Math.hypot(q.x-p.x,q.z-p.z)<1e-6},pull(p,r){let x=clamp(p.x-LAB.at.x,-LAB.w+0.8+r,LAB.w-0.8-r),z=clamp(p.z-LAB.at.z,0.25+r,LAB.l-1.3-r);
    for(const [ox,oz,d] of [[SCANNER.x,SCANNER.z,1.15],[BENCH.x-0.6,BENCH.z,0.72],[BENCH.x+0.6,BENCH.z,0.72],[TANK.x,TANK.z,0.75]]){const dx=x-ox,dz=z-oz,l=Math.hypot(dx,dz),m=d+r;if(l<m&&l>1e-4){x=ox+dx/l*m;z=oz+dz/l*m}}p.x=x+LAB.at.x;p.z=Math.max(z,0.25+r)+LAB.at.z}},
};
export const SEALED=['sill','lab','aisle','stage'];   // until somebody breaks the glass, or raises the shutter
/** Keep p where one can walk. was: the shape they were last in; shut: names of the ones closed off. Returns the shape they are in now. */
export function walkIn(p,was,shut=SEALED,r=0.34){
  const low=p.y<-STAIRS.rise*(STAIRS.n-1),ok=low?['stairs','exit','foot','aisle','stage']:['car','gallery','way','stairs','sill','lab'],open=ok.filter(k=>!shut.includes(k));
  if(open.includes(was)&&SHAPES[was].fit(p,r))return was;for(const k of open)if(SHAPES[k].fit(p,r))return k;
  const k=open.includes(was)?was:open[0];SHAPES[k].pull(p,r);return k;
}
/** The floor under p. */
export const floorAt=(p,shape='')=>shape==='lab'?0:shape==='sill'?SILL.y*smoothstep(0,1,1-Math.abs(p.z-GALLERY.z1-0.15)/0.95):p.y>-2&&p.z<STAIRS.z-STAIRS.r1+0.1?0:p.z<STAIRS.z-STAIRS.r1+0.1&&p.y<FOOT.y+2?FOOT.y:stairY(roundAt(p));

// ---- the lab, in its own space, and what the robot does in it all day: take a brain off a shelf, put it on the plate, scan it, put it back where it was,
// and go for another. n counts the brains.
export const SCANNER={x:0,z:3.9,plate:0.96},BENCH={x:3.9,z:0.95},TANK={x:6,z:20.5},CABS=11;
export const cabZ=i=>LAB.l/CABS*(i+0.5);
const PITCH=0.4,SHELF=[0.13,0.73,1.33,1.93],NEAR=1.36,W=Math.PI/2,STAND={x:0,z:SCANNER.z+1.16,yaw:0};
/** Which brain is the n-th: {side, cab, x, y, z, ry} of its place, and where the robot stands for it. */
export function pick(n){
  const one=k=>{const h=j=>hash2(k,j,41),side=h(1)<0.5?-1:1,cab=1+Math.floor(h(2)*4),shelf=1+Math.floor(h(3)*2),col=Math.floor(h(4)*5);return {side,cab,shelf,col}};
  const q=one(n),was=one(n-1);if(q.side===was.side&&q.cab===was.cab)q.cab=1+q.cab%4;const z=cabZ(q.cab)+q.side*(q.col-2)*PITCH;
  return {side:q.side,cab:q.cab,x:q.side*(LAB.w-0.36+0.02),y:SHELF[q.shelf],z,ry:-q.side*W,at:{x:q.side*(LAB.w-NEAR),z,yaw:q.side*W}};
}
const PLAN=[['go',9],['take',3.6],['carry',6],['place',2.8],['scan',13],['lift',2.6],['back',6],['store',3.6]];
export const ROUND_TIME=PLAN.reduce((t,q)=>t+q[1],0);
const wrapA=a=>((a+Math.PI)%(2*Math.PI)+2*Math.PI)%(2*Math.PI)-Math.PI,cruise=u=>{const e=0.16,v=1/(1-e);return u<e?v*u*u/(2*e):u>1-e?1-v*(1-u)*(1-u)/(2*e):v*(u-e/2)};
/** Between two stands, round the back of the scanner. */
function drive(A,B,u){
  const via=[];if(A!==STAND&&B!==STAND){if(Math.sign(A.x)!==Math.sign(B.x))via.push([Math.sign(A.x)*3,6.7],[Math.sign(B.x)*3,6.7]);else via.push([Math.sign(A.x)*6.3,(A.z+B.z)/2])}else{const s=Math.sign(A===STAND?B.x:A.x);via.push([s*2.3,6])}
  const P=[[A.x,A.z],...via,[B.x,B.z]],len=[0];for(let i=1;i<P.length;i++)len.push(len[i-1]+Math.hypot(P[i][0]-P[i-1][0],P[i][1]-P[i-1][1]));
  const D=len.at(-1),d=cruise(clamp((u-0.09)/0.82,0,1))*D;let k=1;while(k<len.length-1&&len[k]<d)k++;const f=(d-len[k-1])/Math.max(1e-6,len[k]-len[k-1]),[ax,az]=P[k-1],[bx,bz]=P[k],way=Math.atan2(bx-ax,-(bz-az));
  return {x:ax+(bx-ax)*f,z:az+(bz-az)*f,yaw:way+wrapA(A.yaw-way)*(1-smoothstep(0,0.09,u))+wrapA(B.yaw-way)*smoothstep(0.91,1,u),go:Math.min(1,D/6)*smoothstep(0.09,0.2,u)*(1-smoothstep(0.8,0.91,u))};
}
/** The robot at clock T: {n, what, k (0..1 through it), x, z, yaw, go (how fast), jar: 'shelf', 'hand' or 'plate', slot: pick(n)}. */
export function robotAt(T){
  const n=Math.floor(T/ROUND_TIME),slot=pick(n);let t=T-n*ROUND_TIME,i=0;while(i<PLAN.length-1&&t>=PLAN[i][1])t-=PLAN[i++][1];const what=PLAN[i][0],k=clamp(t/PLAN[i][1],0,1);
  const at=what==='go'?drive(pick(n-1).at,slot.at,k):what==='carry'?drive(slot.at,STAND,k):what==='back'?drive(STAND,slot.at,k):{...(what==='take'||what==='store'?slot.at:STAND),go:0};
  return {n,what,k,slot,x:at.x,z:at.z,yaw:at.yaw,go:at.go,jar:what==='go'||what==='take'&&k<0.5||what==='store'&&k>=0.55?'shelf':what==='place'&&k>=0.55||what==='scan'||what==='lift'&&k<0.5?'plate':'hand'};
}

// ---- what comes down the stairs behind you. It keeps up with a walk, gains on anybody who stops, and falls back from a run
export const CHASE={lead:15,catch:1.25,slow:0.78};
export const chaseStep=(gap,dt)=>gap-clamp(4+0.55*(gap-2.9),3.6,7.7)*dt;
