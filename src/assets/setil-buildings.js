// The working buildings and yard things of Setil Island's farms and estates (src/aritor/country/sites.js says where): barn, stable, open
// shed, gate pier, and in the yards fences, walls, hay stacks, troughs, rows of greens, nets and racks of fish. The mesh format of
// docs/aritor.md: front -z, y 0 the ground, meters. lod 0 close by, 1 a field away, 2 the skyline.
import {Kit,MAT} from './aritor-kit.js';
import {TAU,lerp} from '../lib/math.js';
import {mulberry32,valueNoise2} from '../lib/rng.js';

const {PLASTER,STONE,TILE,TIMBER,GADINIUM,CLOTH,WATER,LEAVES,PAINT}=MAT;
const WOOD=[.2,.125,.065],OLD=[.235,.19,.14],DARK=[.085,.055,.034],RUBBLE=[.42,.36,.27],PALE=[.62,.53,.39],THATCH=[.36,.27,.13],ROOF=[.4,.15,.075],HAY=[.4,.31,.155],IRON=[.05,.046,.043];
const tint=(c,k)=>c.map(v=>v*k),rng=s=>mulberry32((s|0)*7919+29);
// stones standing a little proud of a wall's face: from (x0,z0) to (x1,z1), seen with x0 on the left
function proud(k,R,x0,z0,x1,z1,y0,y1,n,color=RUBBLE){const L=Math.hypot(x1-x0,z1-z0);k.push({x:x0,z:z0,yaw:Math.atan2(-(z1-z0),x1-x0)});for(let i=0;i<n;i++){const w=.16+R()*.26,h=.09+R()*.13,x=w+R()*(L-2*w),y=y0+h+R()*(y1-y0-2*h);k.mat(STONE,{color:tint(color,.7+R()*.55),seed:R()});k.box(x-w,y-h,-.02,x+w,y+h,.045,{faces:'wset'})}k.pop()}
// a roof of tiles or thatch over the box, with the timber that shows at its ends
function roof(k,x0,z0,x1,z1,y,h,o){const {thatch,lod,end}=o;k.mat(thatch?LEAVES:TILE,{color:thatch?THATCH:ROOF,seed:.4});k.gable(x0,z0,x1,z1,y,h,{over:thatch?.7:.5,thick:thatch?.32:.12,ridge:lod<2,end});}

// w across the front, d deep, h to the eaves. The great doorway (3.6 m) stands open; inside: posts, a loft of hay, stalls, a cart's worth of clutter
export function barn({seed=1,lod=0,w=10.4,d=16,h=4.4}={}){
  const k=new Kit(),R=rng(seed),L=lod,W=w/2,D=d/2,t=.4,G=1.8,T=3.7,stone=seed%3!==0,rise=w*.36,face=stone?{id:STONE,c:RUBBLE}:{id:PLASTER,c:PALE},thatch=seed%4===1;
  const wall=()=>k.mat(face.id,{color:tint(face.c,.92+(seed%5)*.04),seed:.3});wall();
  if(L>1){k.box(-W,-1,-D,W,h,D,{faces:'nsew'});k.mat(TIMBER,{color:DARK});k.box(-G,0,-D-.03,G,T,-D,{faces:'n'});roof(k,-W,-D,W,D,h,rise,{thatch,lod,end:{id:face.id,color:face.c}});return k.build()}
  // outside, inside, and the doorway through the front
  for(const s of [-1,1]){k.box(s*W,-1,-D,s*(W-t),h,D,{faces:'nsew'});k.box(s*G,-1,-D,s*(W-t),h,-D+t,{faces:'nsew'})}
  k.box(-W+t,-1,D-t,W-t,h,D,{faces:'ns'});k.box(-G,T,-D,G,h,-D+t,{faces:'nsb'});
  for(const s of [-1,1]){const z=s*D;for(const q of [1,-1]){const zz=q>0?z:z-s*t,n=s*q;if(n<0)k.tri([W,h,zz],[-W,h,zz],[0,h+rise,zz]);else k.tri([-W,h,zz],[W,h,zz],[0,h+rise,zz])}}
  roof(k,-W,-D,W,D,h,rise,{thatch,lod,end:{id:face.id,color:face.c}});
  // lintel, jambs, the two leaves turned back against the wall, a loading door in the gable
  k.mat(TIMBER,{color:tint(OLD,.8),seed:.7});k.box(-G-.35,T-.05,-D-.07,G+.35,T+.32,-D+.12);for(const s of [-1,1])k.box(s*G,0,-D-.05,s*(G+.2),T,-D+.1);
  for(const s of [-1,1]){k.push({x:s*(G+.18),z:-D-.09,yaw:s*-.16});k.mat(TIMBER,{color:tint(WOOD,.9+R()*.3),seed:R()});if(L)k.box(0,.06,-.08,s*1.75,T-.1,0);else for(let i=0;i<6;i++){k.mat(TIMBER,{color:tint(WOOD,.75+R()*.5),seed:R()});k.box(s*(i*.292+.01),.06,-.07,s*(i*.292+.28),T-.1-R()*.03,0)}
    if(!L){k.mat(TIMBER,{color:DARK});for(const y of [.5,T-.7])k.box(s*.03,y,-.11,s*1.72,y+.17,-.07);k.tube([[s*.08,.62,-.09],[s*1.68,T-.6,-.09]],.05,{seg:4})}k.pop()}
  k.mat(TIMBER,{color:DARK,seed:.5});k.box(-.75,h+.2,-D-.05,.75,h+1.75,-D-.01);
  if(L)return k.build();
  k.mat(TIMBER,{color:OLD});k.box(-.12,h+rise*.86,-D-1.1,.12,h+rise*.86+.22,-D+.4);k.mat(PAINT,{color:IRON});k.tube([[0,h+rise*.86,-D-.95],[0,h+rise*.86-.45,-D-.95]],.025,{seg:5});
  if(stone){proud(k,R,W,-D,W-G-.9,-D,0,h-.1,26);proud(k,R,-G-.4,-D,-W,-D,0,h-.1,26);proud(k,R,-W,D,W,D,0,h,70);proud(k,R,W,D,W,-D,0,h,95);proud(k,R,-W,-D,-W,D,0,h,95)}
  // slits for air down the sides
  k.mat(TIMBER,{color:[.012,.01,.008]});for(let i=0;i<4;i++)for(const s of [-1,1]){const z=lerp(-D+2,D-2,i/3);k.box(s*W,2,z-.09,s*(W+.052),3.1,z+.09,{faces:'nsewt'})}
  // the frame, the loft across the back with its hay, and the stalls under it
  const post=(x,z,y=h)=>k.box(x-.13,0,z-.13,x+.13,y,z+.13);k.mat(TIMBER,{color:OLD,seed:.2});
  for(let i=1;i<4;i++){const z=lerp(-D,D,i/4);for(const s of [-1,1])post(s*(W-t-.3),z);k.box(-W+t,h-.3,z-.13,W-t,h,z+.13);k.box(-.1,h,z-.1,.1,h+rise*.95,z+.1);for(const s of [-1,1])k.tube([[s*(W-t-.3),h-1.2,z],[s*(W-t-1.5),h-.15,z]],.075,{seg:4})}
  const lz=D*.28;k.box(-W+t,2.75,lz,W-t,2.92,D-t);for(let i=0;i<=3;i++)k.box(lerp(-W+t+.1,W-t-.1,i/3)-.1,0,lz,lerp(-W+t+.1,W-t-.1,i/3)+.1,2.75,lz+.2);
  for(let i=1;i<3;i++){const x=lerp(-W+t,W-t,i/3);k.box(x-.05,0,lz+.2,x+.05,1.35,D-t)}
  k.tube([[-W+t+.8,0,lz-1],[-W+t+.8,3.6,lz-.05]],.045,{seg:5});k.tube([[-W+t+1.35,0,lz-1],[-W+t+1.35,3.6,lz-.05]],.045,{seg:5});for(let i=1;i<10;i++)k.tube([[-W+t+.8,i*.36,lz-1+i*.095],[-W+t+1.35,i*.36,lz-1+i*.095]],.026,{seg:4});
  const heap=(x,y,z,a,b,c)=>{k.mat(LEAVES,{color:tint(HAY,.75+R()*.4),seed:R(),y:0});k.sphere(x,y,z,a,b,c,{seg:12,rings:7,noise:(p,q,r)=>q<-.05?.1:1+.24*(valueNoise2(p*4+x,r*4+q*3+z,5)-.5)})};
  heap(-1.4,2.95,D-2.4,2.6,1.35,2);heap(2,2.95,D-2.1,2.1,1.1,1.8);heap(W-t-1.3,0,-D+3.6,1.2,.8,1.3);heap(-W/2,.0,D-1.8,1.1,.35,1);
  k.mat(TIMBER,{color:[.34,.23,.12],seed:.8});for(const [x,y,z,s] of [[-W+t+.65,0,-D+1.7,.42],[-W+t+.6,.72,-D+1.66,.34],[-W+t+1.55,0,-D+1.4,.36]])k.box(x-s,y,z-s,x+s,y+s*1.7,z+s,{bevel:.02});
  k.mat(TIMBER,{color:OLD});for(let i=0;i<3;i++){const x=W-t-.12,z=-D+6+i*.32;k.tube([[x,.05,z],[x-.08,1.75,z+.05]],.022,{seg:4})}
  k.mat(STONE,{color:[.2,.155,.1]});k.box(-W+t,-.4,-D+t,W-t,.03,D-t,{faces:'t'});
  return k.build();
}
// w along, d deep: a row of open stalls under a tiled roof, half doors, tack on pegs, hay in the racks
export function stable({seed=1,lod=0,w=22,d=8,h=4.2}={}){
  const k=new Kit(),R=rng(seed),L=lod,W=w/2,D=d/2,n=6,f=-D+2.2,rise=2.1,wall=()=>k.mat(PLASTER,{color:tint([.66,.55,.38],.92+(seed%4)*.05),seed:.35});wall();
  if(L>1){k.box(-W,-1,-D+1.6,W,h,D,{faces:'nsew'});roof(k,-W,-D,W,D,h,rise,{lod,end:{id:PLASTER,color:PALE}});return k.build()}
  k.box(-W,-1,D-.4,W,h,D,{faces:'nsew'});for(const s of [-1,1])k.box(s*W,-1,-D,s*(W-.4),h,D,{faces:'nsew'});roof(k,-W,-D,W,D,h,rise,{lod,end:{id:PLASTER,color:tint(PALE,.95)}});
  // the front of the stalls stands back under the roof; posts carry the eave
  for(let i=0;i<=n;i++){const x=lerp(-W+.4,W-.4,i/n);k.mat(STONE,{color:RUBBLE});if(i&&i<n)k.box(x-.24,0,-D+.05,x+.24,.55,-D+.55);k.mat(TIMBER,{color:OLD,seed:.3});if(i&&i<n)k.box(x-.13,.55,-D+.17,x+.13,h,-D+.43);wall();k.box(x-.18,0,f,x+.18,h,f+.3,{faces:'nsew'});if(i&&i<n)k.box(x-.1,0,f+.3,x+.1,2.2,D-.4,{faces:'ewt'})}
  k.mat(TIMBER,{color:OLD});k.box(-W+.2,h-.34,-D+.12,W-.2,h-.05,-D+.48);wall();k.box(-W+.4,3,f,W-.4,h,f+.3,{faces:'nsb'});
  for(let i=0;i<n;i++){const a=lerp(-W+.4,W-.4,i/n)+.18,b=lerp(-W+.4,W-.4,(i+1)/n)-.18,m=(a+b)/2,open=(seed+i)%4===0;
    wall();k.box(a,0,f,m-.7,1.25,f+.25,{faces:'nst'});k.box(m+.7,0,f,b,1.25,f+.25,{faces:'nst'});
    k.push({x:m-.7,z:f+.1,yaw:open?1.3:0});k.mat(TIMBER,{color:tint([.13,.19,.17],.8+R()*.4),seed:R()});k.box(.02,.08,-.04,1.38,1.3,.04);if(!L){k.mat(PAINT,{color:IRON});for(const y of [.3,1.05])k.box(.02,y,-.055,.9,y+.06,-.04)}k.pop();
    if(!L){k.mat(LEAVES,{color:tint(HAY,.8+R()*.3),y:0,seed:R()});k.sphere(m,.05,1.6,1.1,.22,1.3,{seg:8,rings:5});k.mat(TIMBER,{color:OLD});for(let q=0;q<6;q++)k.tube([[m-.8+q*.32,1.1,D-.5],[m-.8+q*.32,1.9,D-1]],.025,{seg:4});
      k.mat(CLOTH,{color:[[.35,.05,.04],[.06,.1,.3],[.4,.27,.1]][(seed+i)%3],seed:R(),y:0});if(R()<.6)k.box(a+.2,1.27,f-.05,a+.85,1.34,f+.32)}}
  if(!L){k.mat(STONE,{color:[.23,.18,.12]});k.box(-W+.4,-.4,-D,W-.4,.03,D-.4,{faces:'t'});k.mat(GADINIUM);k.push({x:0,y:h+rise+.2});k.tube([[0,0,0],[0,1.3,0]],.035,{seg:5});k.sphere(0,1.4,0,.12);k.box(-.55,1,-.012,.45,1.09,.012);k.tri([-.55,1.2,0],[-.55,.9,0],[-.95,1.05,0]);k.tri([-.55,.9,0],[-.55,1.2,0],[-.95,1.05,0]);k.pop()}
  return k.build();
}
// a lean-to on posts, open in front, full of split wood and tools
export function shed({seed=1,lod=0,w=6.4,d=4.6,h=2.8}={}){
  const k=new Kit(),R=rng(seed),W=w/2,D=d/2,L=lod;k.mat(L>1?TIMBER:STONE,{color:L>1?OLD:RUBBLE});k.box(-W,-1,D-.35,W,h-.5,D,{faces:'nsewt'});
  k.mat(TIMBER,{color:OLD,seed:.6});for(const s of [-1,1]){k.box(s*(W-.35),0,-D+.1,s*(W-.12),h+.3,-D+.33);k.box(s*W,-.5,-D+1.4,s*(W-.1),h-.4,D,{faces:'nsewt'})}
  if(!L)k.box(-.12,0,-D+.1,.12,h+.3,-D+.33);k.box(-W+.1,h+.12,-D+.1,W-.1,h+.34,-D+.33);
  k.mat(TILE,{color:ROOF,seed:.2});{const a=-W-.35,b=W+.35,z0=-D-.5,z1=D+.3,y0=h+.42,y1=h-.42;k.quad([b,y0,z0],[a,y0,z0],[a,y1,z1],[b,y1,z1],{uv:[[0,0],[b-a,0],[b-a,z1-z0],[0,z1-z0]]});k.mat(TIMBER,{color:DARK});k.quad([a,y0-.12,z0],[b,y0-.12,z0],[b,y1-.12,z1],[a,y1-.12,z1]);k.quad([a,y0,z0],[b,y0,z0],[b,y0-.12,z0],[a,y0-.12,z0]);k.quad([b,y1,z1],[a,y1,z1],[a,y1-.12,z1],[b,y1-.12,z1]);k.quad([a,y1,z1],[a,y0,z0],[a,y0-.12,z0],[a,y1-.12,z1]);k.quad([b,y0,z0],[b,y1,z1],[b,y1-.12,z1],[b,y0-.12,z0])}
  if(L>1)return k.build();
  if(L){k.mat(TIMBER,{color:[.28,.2,.12]});k.box(-W+.3,0,D-1.4,.4,1.5,D-.4,{faces:'nswet'});return k.build()}
  for(let y=0;y<7;y++)for(let i=0;i<11;i++){const x=-W+.5+i*.255+(y&1)*.12,r=.085+R()*.045;k.mat(TIMBER,{color:tint([.32,.225,.13],.7+R()*.6),seed:R()});k.tube([[x,.11+y*.2,D-1.35-R()*.08],[x,.11+y*.2,D-.45]],r,{seg:5})}
  k.mat(TIMBER,{color:OLD});for(let i=0;i<4;i++)k.tube([[W-1.8+i*.36,.03,D-.55],[W-1.76+i*.36,1.7+R()*.2,D-.42]],.022,{seg:4});k.cyl(W-1.1,0,-.4,.3,.27,.62,9);
  return k.build();
}
// one of the two at an estate's gate: rough stone in courses, a cap, and a gadinium pine cone
export function gatepier({seed=1,lod=0,h=4.4}={}){
  const k=new Kit(),R=rng(seed),L=lod;k.mat(STONE,{color:tint(RUBBLE,1.15),seed:.2});
  if(L)k.box(-.75,-1,-.75,.75,h,.75,{faces:'nsew'});else for(let y=-.6,i=0;y<h-.02;i++){const q=.5+((i*37)%5)*.05,j=.72+((i*53)%4)*.02;k.mat(STONE,{color:tint([.5,.43,.33],.78+R()*.4),seed:R()});k.box(-j,y,-j,j,Math.min(h,y+q)-.025,j,{bevel:.045});y+=q}
  k.mat(STONE,{color:[.62,.56,.45]});k.box(-1,h,-1,1,h+.26,1,L?{}:{bevel:.06});k.box(-.7,h+.26,-.7,.7,h+.44,.7);k.mat(GADINIUM);k.lathe([[.2,0],[.12,.14],[.34,.38],[.3,.62],[.12,.92],[0,1.05]],L>1?5:L?8:14,{y:h+.44});
  return k.build();
}

/* ---------- the yard's things ---------- */
const block=(k,R,x0,y0,z0,x1,y1,z1,c)=>{k.mat(STONE,{color:tint(c,.7+R()*.55),seed:R()});k.box(x0,y0,z0,x1,y1,z1)};
// w long along x. high: an estate's plastered wall under a tile coping; wall: dry stone; fence: split rails
export function yardFence({form='fence',w=4.4,lod=0,seed=1}={}){
  const k=new Kit(),R=rng(seed),W=w/2,L=lod;
  if(form==='fence'){for(const x of L?[-W]:[-W,0]){k.mat(TIMBER,{color:tint(OLD,.8+R()*.4),seed:R()});k.box(x-.07,-.5,-.07,x+.07,1.22,.07)}for(const y of [.38,.7,1.02]){k.mat(TIMBER,{color:tint(OLD,.8+R()*.4),seed:R()});k.tube([[-W-.1,y+R()*.05-.02,.03],[W+.1,y+R()*.05-.02,-.03]],.045,{seg:L?3:5,caps:!L})}return k.build()}
  if(form==='wall'){if(L){k.mat(STONE,{color:RUBBLE});k.box(-W-.02,-.8,-.25,W+.02,1.02,.25,{faces:'nsewt'});return k.build()}
    for(let y=-.5,c=0;c<6;c++){const h=.25;for(let x=-W-(c&1)*.2;x<W;){const l=.3+R()*.35;for(const s of [-1,1])block(k,R,Math.max(-W,x),y,s<0?-.27+c*.012:.02,Math.min(W+.03,x+l-.015),y+h-.015,s<0?-.02:.27-c*.012,[.42,.38,.3]);x+=l}y+=h}
    for(let x=-W;x<W-.05;){const l=.13+R()*.1;block(k,R,x,.98,-.22,x+l-.012,1.14+R()*.1,.22,[.42,.38,.3]);x+=l}return k.build()}
  k.mat(STONE,{color:RUBBLE});k.box(-W-.02,-1.2,-.29,W+.02,.42,.29,{faces:'nsewt'});k.mat(PLASTER,{color:tint([.68,.57,.4],.95+R()*.1),seed:R()});k.box(-W-.02,.42,-.24,W+.02,2.02,.24,{faces:'nsew'});if(!L)proud(k,R,-W,.29,W,.29,-.2,.4,9),proud(k,R,W,-.29,-W,-.29,-.2,.4,9);
  k.mat(TILE,{color:ROOF,seed:.5});for(const s of [-1,1]){const a=s<0?W+.03:-W-.03,b=-a;k.quad([a,2,s*.4],[b,2,s*.4],[b,2.22,0],[a,2.22,0],{uv:[[0,0],[w,0],[w,.46],[0,.46]]});k.quad([b,1.99,s*.4],[a,1.99,s*.4],[a,1.99,0],[b,1.99,0])}
  if(!L)k.tube([[-W,2.24,0],[W,2.24,0]],.075,{seg:6});return k.build();
}
export function hayStack({seed=1,lod=0}={}){
  const k=new Kit(),R=rng(seed),n=lod?9:20;k.mat(LEAVES,{color:HAY,y:0,seed:.3});k.lathe([[1.35,-.1],[1.6,.5],[1.55,1.2],[1.1,2],[.45,2.7],[.05,3.05]].map(([r,y])=>[r*(1+(R()-.5)*.06),y]),n);
  k.mat(TIMBER,{color:OLD});k.tube([[0,2.7,0],[.03,3.6,.02]],.045,{seg:5});if(!lod){k.mat(LEAVES,{color:tint(HAY,.8),y:0});for(let i=0;i<46;i++){const a=R()*TAU,y=R()*2.3,r=y<1.2?1.6:1.6-(y-1.2)*.75,x=Math.cos(a)*r,z=Math.sin(a)*r;k.tube([[x*.98,y+.2,z*.98],[x*1.08,y-.12,z*1.08]],.012,{seg:3,caps:false})}for(let i=0;i<9;i++){const a=R()*TAU,r=1.6+R()*.5;k.sphere(Math.cos(a)*r,.02,Math.sin(a)*r,.4,.07,.3,{seg:6,rings:4})}}
  return k.build();
}
export function trough({seed=1,lod=0}={}){
  const k=new Kit();k.mat(STONE,{color:tint(RUBBLE,1.1),seed:(seed%7)/7});k.box(-1.3,0,-.42,1.3,.7,-.28);k.box(-1.3,0,.28,1.3,.7,.42);k.box(-1.3,0,-.28,-1.14,.7,.28);k.box(1.14,0,-.28,1.3,.7,.28);k.mat(WATER,{color:[.02,.07,.07],y:0});k.quad([-1.14,.6,.28],[1.14,.6,.28],[1.14,.6,-.28],[-1.14,.6,-.28]);
  if(!lod){k.mat(STONE,{color:tint(RUBBLE,.8)});for(const x of [-.9,.9])k.box(x-.18,-.2,-.5,x+.18,.12,.5)}return k.build();
}
// a drill of cabbages and one of climbing beans on their sticks, along z
export function greens({seed=1,lod=0,w=7}={}){
  const k=new Kit(),R=rng(seed),beans=seed%2;k.mat(STONE,{color:[.13,.085,.05]});k.box(-.42,-.1,-w/2,.42,.1,w/2,{faces:'nsewt'});
  for(let z=-w/2+.35;z<w/2-.2;z+=beans?.62:.52){if(beans){k.mat(TIMBER,{color:OLD});for(const s of [-1,1])k.tube([[s*.28,0,z],[-s*.05,1.75,z]],.017,{seg:3});k.mat(LEAVES,{color:tint([.06,.13,.03],.8+R()*.5),y:.03,seed:R()});for(let i=0;i<(lod?2:7);i++)k.sphere((R()-.5)*.35,.3+i*(lod?.7:.2),z+(R()-.5)*.2,.16,.13,.17,{seg:5,rings:4})}
    else{k.mat(LEAVES,{color:tint([.085,.17,.075],.8+R()*.5),y:.02,seed:R()});k.sphere(0,.2,z,.21,.17,.21,{seg:lod?5:8,rings:lod?3:5});if(!lod)for(let i=0;i<6;i++){const a=i*TAU/6+R(),c=Math.cos(a),s=Math.sin(a);k.sphere(c*.2,.15,z+s*.2,.14,.05,.14,{seg:5,rings:4})}}}
  return k.build();
}
// nets hung over a rail to dry, with their floats
export function nets({seed=1,lod=0,w=6}={}){
  const k=new Kit(),R=rng(seed),W=w/2;k.mat(TIMBER,{color:OLD});for(const x of [-W,0,W])k.tube([[x,-.4,0],[x+.03,1.9,0]],.055,{seg:5});k.tube([[-W-.3,1.78,0],[W+.3,1.8,0]],.04,{seg:5});
  for(let i=0;i<3;i++){const a=-W+.15+i*w/3,b=a+w/3-.35,c=[[.19,.165,.1],[.1,.15,.14],[.23,.14,.08]][(seed+i)%3];k.mat(CLOTH,{color:c,y:.06,seed:R()});
    for(const s of [-1,1]){const rows=[];for(let v=0;v<5;v++){const row=[];for(let u=0;u<7;u++){const t=u/6;row.push([lerp(a,b,t),1.84-v*.34*(1+.18*Math.sin(t*9+i)),s*(.05+v*.055+.05*Math.sin(t*14+v))])}rows.push(row)}k.sheet(rows,{wind:(u,v)=>v*.12})}
    if(!lod){k.mat(TIMBER,{color:[.42,.2,.09]});for(let q=0;q<6;q++)k.sphere(lerp(a,b,q/5),.42+.06*Math.sin(q*2),.3,.07,.05,.07,{seg:6,rings:4})}}
  return k.build();
}
// split fish drying on a rack
export function fishRack({seed=1,lod=0,w=4}={}){
  const k=new Kit(),R=rng(seed),W=w/2;k.mat(TIMBER,{color:OLD});for(const x of [-W,W])for(const s of [-1,1])k.tube([[x,-.3,s*.45],[x,1.95,s*-.06]],.05,{seg:5});for(const [y,z] of [[1.8,0],[1.25,.17],[1.25,-.17]])k.tube([[-W-.2,y,z],[W+.2,y,z]],.03,{seg:4});
  for(const [y,z] of [[1.8,0],[1.25,.17],[1.25,-.17]])for(let x=-W+.15;x<W-.1;x+=lod?.36:.21){if(R()<.12)continue;const l=.3+R()*.12;k.mat(PAINT,{color:tint([.45,.36,.25],.7+R()*.5),seed:R()});k.push({x,y,z,yaw:(R()-.5)*.7});if(lod)k.box(-.05,-l,-.012,.05,0,.012);else{k.poly([[0,0,.02],[-.07,-.09,.02],[-.055,-l*.75,.02],[-.075,-l,.02],[.075,-l,.02],[.055,-l*.75,.02],[.07,-.09,.02]],[0,0,1]);k.poly([[0,0,-.02],[-.07,-.09,-.02],[-.055,-l*.75,-.02],[-.075,-l,-.02],[.075,-l,-.02],[.055,-l*.75,-.02],[.07,-.09,-.02]],[0,0,-1])}k.pop()}
  return k.build();
}
export const WORKS={barn,stable,shed,gatepier};
export const YARD={fence:o=>yardFence({...o,form:'fence'}),wall:o=>yardFence({...o,form:'wall'}),high:o=>yardFence({...o,form:'high'}),stack:hayStack,trough,greens,nets,rack:fishRack};
