// Aritor's ordinary buildings. Every lot of the plan is an instance in a tile mesh (mid and far templates, always loaded); near chunks are
// one merged mesh each with real doors, shop fronts, balconies, roofs and clutter. Colors, roof shape and chimney agree between the two, so
// the swap is not noticed. createHouses() -> {group,nearGroup,shadowGroup,near(chunk),show,hide,dispose,setLevel,update,hooks,levels,stats}.
import {terrace,flight,verge} from './stonework.js';
import * as THREE from 'three';
import {Kit,MAT} from '../assets/aritor-kit.js';
import {lotLook,roofHeight,FLOOR,DISTRICT_LOOK} from './material.js';
import {CHUNKS,CHUNK,ALL_CHUNKS,WORLD,PALETTE,chunkI,chunkJ,chunkX,chunkZ} from './config.js';
import {LOT,FLAG} from './plan.js';
import {chunkAt} from './config.js';
import {storeTop} from './stores.js';
import {frontOf,homeOf,doorstep} from './homes.js';
import {partyOf} from './links.js';
import {link} from './links-build.js';
import {rootOf} from './nimroot-houses.js';
import {streetRoot} from '../assets/aritor-nimroot.js';
import {storeGround,brush} from '../assets/aritor-interiors.js';
import {mulberry32} from '../lib/rng.js';
import {clamp,TAU} from '../lib/math.js';

const fract=v=>v-Math.floor(v);
const TILE=4,TSIZE=TILE*CHUNK,ROWS=Math.ceil(ALL_CHUNKS/CHUNKS);   // chunks per tile side
// the roof of a lot: the same answers here and (through the flags) in the template shader
export function roofOf(style,seed,flags,w,d){
  const flat=!!(flags&FLAG.flat)||style===6,hip=!flat&&(style===2||style===5||fract(seed*11.3)<0.28);
  return {flat,hip,turn:d>w,h:roofHeight(w,d)};
}
// where the first chimney stands, as fractions of the roof's length and span
const CHIM=[0.24,0.14];

/* ---------- templates ---------- */
function template(build){
  const P=[],N=[],C=[],M=[],O=[],I=[];
  // four corners counterclockwise from outside; each [x,y,z,ox,oy,oz]
  const quad=(pts,n,id=0,part=0,color=[1,1,1],ao=1)=>{const b=P.length/3;for(const p of pts){P.push(p[0],p[1],p[2]);N.push(...n);C.push(...color);M.push(id,0,part,ao);O.push(p[3]||0,p[4]||0,p[5]||0)}
    I.push(b,b+1,b+2);if(pts.length===4)I.push(b,b+2,b+3)};
  build(quad);
  const g=new THREE.BufferGeometry(),a=(k,v,s)=>g.setAttribute(k,new THREE.Float32BufferAttribute(v,s));
  a('position',P,3);a('normal',N,3);a('color',C,3);a('mt',M,4);a('off',O,3);g.setIndex(I);return g;
}
// the four sides of a box in unit space: y0,y1 as position.y; o pushes it out (meters), lift adds meters to the two heights
function sides(quad,{y0=0,y1=1,o=0,lift=[0,0],id=0,part=0,color,ao,inward=false}={}){
  const a=-0.5,b=0.5,[l0,l1]=lift,F=[[[b,a],[a,a],[0,0,-1]],[[a,b],[b,b],[0,0,1]],[[b,b],[b,a],[1,0,0]],[[a,a],[a,b],[-1,0,0]]];
  for(const [p,q,n] of F){const v=(c,y,l)=>[c[0],y,c[1],Math.sign(c[0])*o,l,Math.sign(c[1])*o];
    const pts=[v(p,y0,l0),v(q,y0,l0),v(q,y1,l1),v(p,y1,l1)];
    quad(inward?pts.reverse():pts,inward?n.map(x=>-x):n,id,part,color,ao)}
}
function roofPart(quad,over){
  const e=over,dy=over?-0.16:0;
  // two slopes: eave at y=1, ridge at y=2
  quad([[0.5,1,-0.5,e,dy,-e],[-0.5,1,-0.5,-e,dy,-e],[-0.5,2,0,-e,0,0],[0.5,2,0,e,0,0]],[0,0.45,-0.9],3,1);
  quad([[-0.5,1,0.5,-e,dy,e],[0.5,1,0.5,e,dy,e],[0.5,2,0,e,0,0],[-0.5,2,0,-e,0,0]],[0,0.45,0.9],3,1);
  // the ends: gables of wall, or hips
  // (a hip reaches out to the eaves like the slopes; the shader leaves that out for a gable)
  quad([[0.5,1,0.5,e,dy,e],[0.5,1,-0.5,e,dy,-e],[0.5,2,0,e,0,0]],[1,0,0],0,1);
  quad([[-0.5,1,-0.5,-e,dy,-e],[-0.5,1,0.5,-e,dy,e],[-0.5,2,0,-e,0,0]],[-1,0,0],0,1);
}
// (the skirt: houses on a slope stand on their pads, and the ground falls away below some of them)
const skirt=q=>sides(q,{y0:0,y1:0,o:0.05,lift:[-4,0],color:[0.62,0.58,0.52]});
const farTemplate=()=>template(q=>{sides(q);roofPart(q,0);skirt(q)});
const skylineTemplate=()=>template(q=>{sides(q);roofPart(q,0)});   // (a street away from its foot nobody sees one)
const midTemplate=()=>template(q=>{
  sides(q);roofPart(q,0.42);skirt(q);
  // a cornice under the eaves and a plinth course
  sides(q,{y0:1,y1:1,o:0.14,lift:[-0.32,-0.02],color:[1.12,1.1,1.06],part:0});
  // chimney
  const s=0.32,[cx,cz]=CHIM,c=(sx,y,sz,oy)=>[cx,y,cz,sx*s,oy,sz*s];
  for(const [a,b,n] of [[[1,-1],[-1,-1],[0,0,-1]],[[-1,1],[1,1],[0,0,1]],[[1,1],[1,-1],[1,0,0]],[[-1,-1],[-1,1],[-1,0,0]]])
    q([c(a[0],1,a[1],0),c(b[0],1,b[1],0),c(b[0],2,b[1],0.85),c(a[0],2,a[1],0.85)],n,1,2,[0.9,0.8,0.7]);
  q([c(-1,2,1,0.85),c(1,2,1,0.85),c(1,2,-1,0.85),c(-1,2,-1,0.85)],[0,1,0],4,2,[0.08,0.06,0.05]);
  // a shop's awning over the street
  q([[0.46,0,-0.5,0,2.55,-1.25],[-0.46,0,-0.5,0,2.55,-1.25],[-0.46,0,-0.5,0,3.1,-0.02],[0.46,0,-0.5,0,3.1,-0.02]].reverse(),[0,0.92,-0.4],6,4);
});
// (a template of its own, over the flat lots only: in the mid template it was a third of every pitched house, all folded away)
const parapetTemplate=()=>template(q=>{
  // parapet of a flat roof: outer face, inner face, coping
  sides(q,{y0:1,y1:1,lift:[0,0.95],part:3});sides(q,{y0:1,y1:1,o:-0.3,lift:[0,0.95],part:3,inward:true,ao:0.8});
  const a=0.5,t=0.3,top=(x,z,ox,oz)=>[x,1,z,ox,0.95,oz];
  for(const [p,r,dx,dz] of [[[a,-a],[-a,-a],0,1],[[-a,a],[a,a],0,-1],[[a,a],[a,-a],-1,0],[[-a,-a],[-a,a],1,0]])
    q([top(p[0],p[1],0,0),top(r[0],r[1],0,0),top(r[0],r[1],dx?dx*t:-Math.sign(r[0])*t,dz?dz*t:-Math.sign(r[1])*t),top(p[0],p[1],dx?dx*t:-Math.sign(p[0])*t,dz?dz*t:-Math.sign(p[1])*t)].reverse(),[0,1,0],1,3,[1.0,0.9,0.74]);
});
// the crown of a ministry tower: a drum, a lead spire and a gadinium point
const crownTemplate=()=>template(q=>{
  const s=0.3,drum=(y1,o)=>{for(const [a,b,n] of [[[1,-1],[-1,-1],[0,0,-1]],[[-1,1],[1,1],[0,0,1]],[[1,1],[1,-1],[1,0,0]],[[-1,-1],[-1,1],[-1,0,0]]])
    q([[a[0]*s,1,a[1]*s,0,0,0],[b[0]*s,1,b[1]*s,0,0,0],[b[0]*s,1,b[1]*s,0,y1,0],[a[0]*s,1,a[1]*s,0,y1,0]],n,0,0)};
  drum(3.6);
  const e=s*1.16,tip=[0,1,0,0,10.5,0];
  for(const [a,b,n] of [[[1,-1],[-1,-1],[0,0.5,-0.87]],[[-1,1],[1,1],[0,0.5,0.87]],[[1,1],[1,-1],[0.87,0.5,0]],[[-1,-1],[-1,1],[-0.87,0.5,0]]])
    q([[a[0]*e,1,a[1]*e,0,3.6,0],[b[0]*e,1,b[1]*e,0,3.6,0],tip],n,11,0,PALETTE.lead[0]);
  for(const [a,b,n] of [[[1,-1],[-1,-1],[0,0,-1]],[[-1,1],[1,1],[0,0,1]],[[1,1],[1,-1],[1,0,0]],[[-1,-1],[-1,1],[-1,0,0]]])
    q([[0,1,0,a[0]*0.3,10.2,a[1]*0.3],[0,1,0,b[0]*0.3,10.2,b[1]*0.3],[0,1,0,0,12.4,0]],n,5,0,PALETTE.gadinium);
});

/* ---------- near houses, built by hand ---------- */
const CLOTHS=[PALETTE.kosh[0],PALETTE.kosh[0],PALETTE.kosh[1],PALETTE.kosh[2],[0.52,0.45,0.32],[0.10,0.22,0.16],[0.38,0.12,0.05]];
const PAINTS=[[0.33,0.21,0.075],[0.14,0.035,0.09],[0.10,0.17,0.18],[0.42,0.36,0.24],[0.055,0.135,0.115],[0.05,0.11,0.21],[0.20,0.055,0.035],[0.16,0.09,0.04],[0.12,0.075,0.04],[0.11,0.16,0.07]];
const TRIM=[0.62,0.55,0.42],IRON=[0.035,0.033,0.032],WOOD=[0.17,0.10,0.05],LEAF=[[0.06,0.13,0.025],[0.09,0.16,0.03],[0.045,0.10,0.03]];
const BLOOM=[[0.55,0.03,0.04],[0.7,0.25,0.35],[0.75,0.55,0.08],[0.65,0.62,0.55],[0.35,0.08,0.4]];

// one lot into kit k (cleared by the caller)
// what the shops of a quarter deal in (houses.js shopFront), where it is not the common mix
const TRADES={2:[8,3,8,0,4],3:[8,5,8,6,5],4:[1,3,1,7,0],5:[7,7,1,7,2],7:[1,4,1,0,3],8:[0,6,3,2,0],9:[5,6,5,5,6]};
function* emitLot(k,P,i,detail,store,home){
  const L=P.lots,o=i*LOT,x=L[o],z=L[o+1],y=L[o+2],w=L[o+3],d=L[o+4],yaw=L[o+5],floors=L[o+6],style=L[o+7],seed=L[o+8],flags=L[o+11];
  const R=mulberry32((seed*4294967296)>>>0),ra=(a,b)=>a+(b-a)*R(),pick=A=>A[R()*A.length|0],chance=p=>R()<p;
  const district=L[o+9],DL=DISTRICT_LOOK[district],look=lotLook(style,seed,district),H=floors*FLOOR,roof=roofOf(style,seed,flags,w,d),hw=w/2,hd=d/2;
  const c=Math.cos(yaw),sn=Math.sin(yaw),ground=(lx,lz)=>P.heightAt(x+lx*c+lz*sn,z-lx*sn+lz*c)-y;
  const wallMat=(tint=1)=>k.mat(look.wall.id,{color:look.wall.color.map(v=>v*tint),seed}),trim=(tint=1)=>k.mat(style===2?MAT.MARBLE:MAT.STONE,{color:(style===2?PALETTE.marble[2]:TRIM).map(v=>v*tint),seed});
  const wood=(col=WOOD)=>k.mat(MAT.TIMBER,{color:col,seed}),paint=col=>k.mat(MAT.PAINT,{color:col,seed}),cloth=(col,wind=0)=>k.mat(MAT.CLOTH,{color:col,y:wind,seed});
  const windows=(wallH,kind=look.kind)=>k.win({bay:look.bay,floor:FLOOR,wall:wallH,kind});
  const paintCol=DL.paint[fract(seed*17.3)*2|0],clothCol=DL.cloth[fract(seed*23.1)*2|0],awnings=[DL.cloth[0],DL.cloth[1],CLOTHS[4]];
  k.push({x,y,z,yaw});
  // the small things (leaves, goods, jars, rails): noted by index range, so that a house a street or two off is drawn without them
  // and the middling ones (rails, corner stones, rafters, shop fittings), left out a few streets off
  k.fine=[];k.mid=[];let deep=0;const middling=f=>(...a)=>{const from=k.ni;f(...a);if(k.ni>from)k.mid.push(from,k.ni)};
  const small=f=>(...a)=>{const from=k.ni;deep++;f(...a);if(!--deep&&k.ni>from)k.fine.push(from,k.ni)};
  leaves=small(leaves);pot=small(pot);barrel=small(barrel);crate=small(crate);bench=small(bench);
  balcony=middling(balcony);lantern=middling(lantern);sign=middling(sign);hoist=middling(hoist);loggiaHood=middling(loggiaHood);pavement=small(pavement);
  // front coordinates: s along the front from the viewer's left, out away from the wall
  let J=0;   // how far the upper floors jut out over the street (set once the ground floor is done)
  const F=(s,out=0)=>[hw-s,-hd-out-J];
  // a box in front coordinates
  const fb=(s0,y0,out0,s1,y1,out1,faces='wentb')=>k.box(hw-s1,y0,-hd-out1-J,hw-s0,y1,-hd-out0-J,{faces});
  // a flat panel facing the street
  const panel=(s0,s1,y0,y1,out,u0=0)=>k.wall(hw-s0,-hd-out-J,hw-s1,-hd-out-J,y0,y1,u0,0);
  const front=frontOf({w,style,seed,flags,district}),{nb,bw,shop,types,door,span,stair}=front;
  // the street: how high the ground stands along the front
  // (each bay stands on its own bit of street, above the house's level or below it; the door on its step)
  const sat=new Set(),gAt=[];for(let b=0;b<nb;b++)gAt.push(Math.max(ground(...F((b+0.5)*bw,0.3)),store?0:-6));
  // a house one can enter has its door at its floor
  const step=store||door<0?null:doorstep(P,i,front,home),party=partyOf(P,i),SHUT=party.shut,SIDES=[-1,1].filter(q=>(q<0?SHUT.left:SHUT.right)<0.35),backOpen=SHUT.back<0.5;
  if(step)for(let j=0;j<span;j++)gAt[door+j]=step.sill-y-0.02;
  const gMax=Math.max(...gAt),GT=Math.min(H,store?storeTop(store)-y:Math.ceil((gMax+2.75)/FLOOR-0.05)*FLOOR);

  // ---- the plinth: stone under whatever stands out over falling ground ----
  const under=(P.foot?P.foot[i]:y)-y;
  if(under<-0.55){const b=under-0.35,o_=0.06;trim(0.6);
    k.wall(-hw-o_,hd+o_,hw+o_,hd+o_,b,0.05,0,b);k.wall(hw+o_,hd+o_,hw+o_,-hd-o_,b,0.05,0,b);k.wall(-hw-o_,-hd-o_,-hw-o_,hd+o_,b,0.05,0,b);if(store)k.wall(hw+o_,-hd-o_,-hw-o_,-hd-o_,b,0.05,0,b);
    trim(0.75);for(const s_ of [-1,1]){if(s_>0||store)k.box(-hw-0.12,0,s_*hd-0.1,hw+0.12,0.12,s_*hd+0.1,{faces:'wentb'});k.box(s_*hw-0.1,0,-hd,s_*hw+0.1,0.12,hd,{faces:'wentb'})}}

  // ---- the shell ----
  wallMat();windows(H);
  const low=store?GT:-0.8;   // a store's ground floor is its own (storeGround)
  // (a party wall is only built where it stands over the neighbor's)
  const over=(runs,wall)=>{for(const [a,b,h] of runs){const y0=h>1?Math.max(low,h-0.25):low;if(y0<H)wall(a,b,y0)}};
  over(party.back,(a,b,y0)=>k.wall(-hw+a,hd,-hw+b,hd,y0,H,0,y0));over(party.right,(a,b,y0)=>k.wall(hw,-hd+b,hw,-hd+a,y0,H,0,y0));over(party.left,(a,b,y0)=>k.wall(-hw,-hd+a,-hw,-hd+b,y0,H,0,y0));
  if(GT<H)k.wall(hw,-hd,-hw,-hd,GT,H,0,GT);
  k.win(null);

  // ---- the ground floor, bay by bay ----
  for(let b=0;b<nb&&!store;b++){
    let t=types[b];if(t==='skip')continue;
    if(b)yield;
    const s0=b*bw,sp=t==='door'?span:1,s1=s0+bw*sp,sc=(s0+s1)/2,g=Math.max(gAt[b],gAt[b+sp-1]);
    // below the sill: a footing of stone wherever the hill drops away
    trim(0.62);fb(s0,Math.min(-0.8,g-0.6,under-0.35),-0.05,s1,g+(t==='door'?0:0.34),0.09,t==='door'?'wen':'went');
    if(t==='window'||t==='blank'){
      wallMat();
      // uv starts a floor up: the material then cuts a window here and no door
      if(t==='window')k.win({bay:bw,floor:FLOOR,wall:FLOOR*4,kind:8*(district+1)+(style===2?3:style===4?4:style===3?((look.kind&7)||1):(look.kind&7)===0?1:(look.kind&7)===5?2:look.kind&7)});
      panel(s0,s1,g+0.3,GT,0,0);if(t==='window'){const n=k.count;for(let v=n-4;v<n;v++)k.A[2][v*2+1]+=FLOOR+0.3}k.win(null);
      if(t==='window'&&detail>1&&chance(0.25)){wood();fb(sc-0.5,g+0.95,0,sc+0.5,g+1.12,0.24);flowers(sc,g+1.2,0.14,0.45,0.12)}
      if(t==='blank'&&chance(0.5)){bench(sc,g);sat.add(b)}
      continue;
    }
    const open=t==='door'?front.open:bw-0.42;
    const oh=t==='door'?(style===4||style===2||style===6?3.0:2.45):2.62,top=GT-g;
    const arched=t==='door'&&(style===1||style===2||style===4||style===5||style===6||fract(seed*7.7)<0.45)||(t==='shop'&&fract(seed*4.9)<0.4&&style!==7);
    const depth=t==='shop'?0.85:0.22;
    // the wall round the opening
    if(style===3&&t==='door'){   // a slum door: rough posts and a lintel
      wallMat();panel(s0,sc-open/2,g,g+oh,0);panel(sc+open/2,s1,g,g+oh,0);panel(s0,s1,g+oh,GT,0);wood([0.12,0.075,0.04]);for(const q of [-1,1])fb(sc+q*open/2-0.07,g,-0.02,sc+q*open/2+0.07,g+oh+0.02,0.08);fb(sc-open/2-0.2,g+oh,-0.02,sc+open/2+0.2,g+oh+0.18,0.12);
      if(chance(0.4)){cloth(pick(CLOTHS).map((v,j)=>v*0.3+[0.09,0.065,0.04][j]),0.05);panel(sc-open/2+0.08,sc-open/2+ra(0.45,0.7),g+ra(0.5,1.1),g+oh,0.1)}
    }else if(arched){
      const thick=(bw*sp-open)/2,H0=Math.min(top,oh+thick);wallMat();k.push({x:hw-sc,y:g,z:-hd});
      k.arch(open,oh,0.26,thick,{top:H0,voussoirs:t==='door'||detail>0,seg:detail>1?12:8,rise:t==='shop'?open*0.28:undefined,stone:{id:style===2?MAT.MARBLE:MAT.STONE,color:style===2?PALETTE.marble[0]:TRIM}});k.pop();
      if(top>H0){wallMat();panel(s0,s1,g+H0,GT,0)}
    }else{
      wallMat();panel(s0,sc-open/2,g,g+oh,0);panel(sc+open/2,s1,g,g+oh,0);panel(s0,s1,g+oh,GT,0);
      if(t==='shop'){wood();fb(sc-open/2-0.12,g+oh-0.04,-0.02,sc+open/2+0.12,g+oh+0.22,0.13);fb(sc-open/2-0.14,g,-0.02,sc-open/2+0.02,g+oh,0.1);fb(sc+open/2-0.02,g,-0.02,sc+open/2+0.14,g+oh,0.1)}
      else{trim();fb(sc-open/2-0.17,g,-0.02,sc-open/2,g+oh,0.1);fb(sc+open/2,g,-0.02,sc+open/2+0.17,g+oh,0.1);fb(sc-open/2-0.26,g+oh,-0.02,sc+open/2+0.26,g+oh+0.26,0.15);if(detail>1)fb(sc-open/2-0.34,g+oh+0.26,-0.02,sc+open/2+0.34,g+oh+0.34,0.24)}
    }
    // reveals
    const a=sc-open/2,z1=sc+open/2;
    wallMat(0.85);k.quad([hw-a,g,-hd],[hw-a,g,-hd+depth],[hw-a,g+oh,-hd+depth],[hw-a,g+oh,-hd]);k.quad([hw-z1,g,-hd+depth],[hw-z1,g,-hd],[hw-z1,g+oh,-hd],[hw-z1,g+oh,-hd+depth]);
    k.quad([hw-z1,g+oh,-hd],[hw-a,g+oh,-hd],[hw-a,g+oh,-hd+depth],[hw-z1,g+oh,-hd+depth]);
    // threshold and steps down to the street
    trim(0.85);const gr=t==='door'?step.ground-y:Math.min(ground(...F(a,0.8)),ground(...F(z1,0.8)),g);
    k.quad([hw-z1,g+0.02,-hd+depth],[hw-a,g+0.02,-hd+depth],[hw-a,g+0.02,-hd-0.14],[hw-z1,g+0.02,-hd-0.14]);
    if(t==='door'){const {n,rise,tread}=step,far=step.landing+n*tread;for(let j=0;j<=n;j++)fb(a-0.2,Math.min(g-rise*(j+1),gr)-0.25,0,z1+0.2,g-rise*j,step.landing+j*tread,'wentb');
      // cheeks up both sides of a proper flight
      if(g-gr>0.3){trim(0.95);for(const [c0,c1] of [[a-0.4,a-0.2],[z1+0.2,z1+0.4]]){const X0=hw-c1,X1=hw-c0,lo=gr-0.3,A=g+0.14,B=gr+0.2,zf=-hd-far-0.04,zt=-hd-step.landing;
        k.quad([X1,B,zf],[X0,B,zf],[X0,A,zt],[X1,A,zt]);k.quad([X1,A,zt],[X0,A,zt],[X0,A,-hd],[X1,A,-hd]);k.quad([X1,lo,zf],[X0,lo,zf],[X0,B,zf],[X1,B,zf]);
        k.quad([X0,lo,zf],[X0,lo,zt],[X0,A,zt],[X0,B,zf]);k.quad([X0,lo,zt],[X0,lo,-hd],[X0,A,-hd],[X0,A,zt]);k.quad([X1,lo,zt],[X1,lo,zf],[X1,B,zf],[X1,A,zt]);k.quad([X1,lo,-hd],[X1,lo,zt],[X1,A,zt],[X1,A,-hd])}}}
    else fb(a,gr-0.3,0,z1,g+0.02,0.1,'went');
    if(t==='door'){
      // the leaves of the door
      const dz=depth,dcol=style===4||fract(seed*5.1)<0.45?WOOD:paintCol;
      const leaf=k.count;
      if(dcol===WOOD)wood(dcol);else paint(dcol);
      panel(a,sc-0.01,g,g+oh,-dz,0);panel(sc+0.01,z1,g,g+oh,-dz,open/2);
      paint(IRON);for(const sy of [0.45,oh-0.75])fb(a+0.02,g+sy,-dz,z1-0.02,g+sy+0.07,-dz+0.025,'ntb');
      fb(sc-0.012,g,-dz,sc+0.012,g+oh,-dz+0.03,'nwe');
      k.mat(MAT.GADINIUM,{seed,color:[0.30,0.19,0.075]});for(const s of [-0.10,0.10])fb(sc+s-0.022,g+1.0,-dz,sc+s+0.022,g+1.13,-dz+0.06,'wentb');
      // marked, so the shader can take them away while the door swings open (home-stream.js)
      if(home)for(let v=leaf;v<k.count;v++)k.A[5][v*4]=-1;
      if(style!==4&&(shop||chance(0.7)))lantern(a-0.42<s0+0.05?z1+0.3:a-0.42,g+2.45);
      if(style===4){for(let j=0;j<3&&detail>0;j++)if(chance(0.6))(chance(0.5)?barrel:crate)(chance(0.5)?a-0.45:z1+0.45,g,0.45)}
      else if(style!==2&&detail>0&&chance(0.35))pot(chance(0.5)?a-0.38:z1+0.38,gr,0.32,1);
      if(style===5||style===6&&detail>0)for(const s of [a-0.55,z1+0.55])pot(s,gr,0.4,2);
    }else shopFront(s0,s1,a,z1,g,oh,depth,gr,b);
  }
  yield;
  // ---- the footway: a course or two of flags along the wall, dark with damp and shade where they meet it ----
  pavement();
  yield;
  // string course over the ground floor, carried round the sides
  const band=(y0,h,out,tint=1,all=true)=>{trim(tint);fb(-out,y0,0,w+out,y0+h,out,'wentb');if(all){if(SHUT.left<0.8)k.box(-hw-out,y0,-hd,-hw,y0+h,hd,{faces:'wtbs'});if(SHUT.right<0.8)k.box(hw,y0,-hd,hw+out,y0+h,hd,{faces:'etbs'});if(SHUT.back<0.8)k.box(-hw-out,y0,hd,hw+out,y0+h,hd+out,{faces:'stbwe'})}};
  if(stair&&!store)outsideStair(stair);
  // the upper floors of some older houses jut out over the street, on the ends of their joists
  if(!store&&(style===0||style===1||style===3)&&floors>=3&&H-GT>2&&fract(seed*37.9)<(district===0||district===8?0.55:district===12||district===1?0.25:0.08)){
    J=0.45;wood();const from=k.ni;for(let s=0.12;s<w;s+=0.62){fb(s-0.07,GT-0.2,-J-0.05,s+0.07,GT,0.06,'wentb')}k.mid.push(from,k.ni);
    wallMat();windows(H);k.wall(hw,-hd-J,-hw,-hd-J,GT,H,0,GT);k.wall(-hw,-hd-J,-hw,-hd,GT,H,0,GT);k.wall(hw,-hd,hw,-hd-J,GT,H,0,GT);k.win(null);
    wood();fb(-0.04,GT-0.02,-J,w+0.04,GT+0.14,0.04,'wentb');
  }
  if(GT<H-0.5&&style!==3&&fract(seed*9.7)<0.8&&!J)band(GT-0.08,0.2,0.1,1,style===2||style===6||fract(seed*3.9)<0.5);
  if(style===6)for(let f=3;f<floors;f+=2)band(f*FLOOR-0.1,0.24,0.14);
  // corner stones up the front
  if(detail>0&&(style===1||style===6||style===2||(style===0&&fract(seed*6.1)<0.25))){
    const from=k.ni;trim(style===2?1:0.95);const step=detail>1?0.38:0.62;let n=0;
    for(let yy=(store||J?GT:gMax)+0.34;yy<H-0.45;yy+=step,n++){const len=n&1?0.34:0.56,in_=home?Math.min(len,0.18):len;fb(-0.05,yy,-in_,len,yy+step-0.03,0.05,'wentb');fb(w-len,yy,-in_,w+0.05,yy+step-0.03,0.05,'wentb')}
    k.mid.push(from,k.ni);
  }

  yield;
  // ---- the upper floors ----
  const first=Math.round(GT/FLOOR);
  if(style===3){   // timber frame and patches
    wood([0.13,0.08,0.045]);
    for(let b=0;b<=nb;b++){const s=clamp(b*bw,0.1,w-0.1);fb(s-0.09,GT,0,s+0.09,H,0.07,'wen')}
    for(let f=first;f<=floors;f++)fb(-0.05,f*FLOOR-0.16,0,w+0.05,f*FLOOR,0.11,'wentb');
    const from=k.ni;for(let b=0;b<=nb;b++)for(let f=first;f<floors;f++)if(chance(0.4)){const u=clamp(b*bw,0.1,w-0.1),q=b===0?1:b===nb?-1:chance(0.5)?1:-1,Y=f*FLOOR;   // knee braces
      k.tube([[hw-u,Y+0.9,-hd-0.05],[hw-u-q*0.55,Y+0.02,-hd-0.05]],0.05,{seg:4,caps:false})}
    for(let j=0;j<3;j++)if(chance(0.55)){const s=ra(0.2,Math.max(0.3,w-2)),y0=ra(0.6,H-1.6),pw=ra(0.6,1.5),ph=ra(0.4,1.1);
      if(y0<GT-0.2)continue;wood([0.26,0.17,0.09].map(v=>v*ra(0.6,1.3)));for(let q=0;q<pw;q+=0.24)fb(s+q,y0+ra(-0.08,0.08),0,s+q+0.22,y0+ph+ra(-0.1,0.1),0.035,'wentb')}
    if(k.ni>from)k.mid.push(from,k.ni);
  }
  // a street's board hangs at one end of some fronts (street-signs.js): nothing else reaches out beside it
  const end=P.signEnds?.get(i)||0,byBoard=(s0,s1)=>end>0?s0<1.4:end<0&&s1>w-1.4;
  const nim=store?null:rootOf(P,i),rails=[];   // nimroot down a wall (nimroot-houses.js)
  const balc=style===3||style===4||style===7?0:style===2?0.6:style===5?0.45:0.55;
  if(floors>first&&fract(seed*13.1)<balc){
    const mode=R()*3|0;   // one long balcony, a stack, or a scatter
    if(mode===0&&nb>=2){const f=first+(R()*(floors-first)|0),b0=R()*(nb-1)|0,b1=Math.min(nb,b0+2+(R()*nb|0));balcony(b0*bw+0.1,b1*bw-0.1,f,b0,b1)}
    else if(mode===1){const b=R()*nb|0;for(let f=first;f<floors;f++){balcony(b*bw+0.15,(b+1)*bw-0.15,f,b,b+1);yield}}
    else for(let f=first;f<floors;f++,yield)for(let b=0;b<nb;b++)if(chance(0.14))balcony(b*bw+0.18,(b+1)*bw-0.18,f,b,b+1);
  }else if(detail>0)for(let f=first;f<floors;f++)for(let b=0;b<nb;b++)if(chance(0.15)){const sc=(b+0.5)*bw,yy=f*FLOOR+0.62;wood();fb(sc-0.52,yy,0,sc+0.52,yy+0.16,0.26);flowers(sc,yy+0.25,0.15,0.45,0.13)}
  yield;
  // vines climbing, washing hooks
  if(detail>0&&!store&&!J&&!stair&&fract(seed*19.3)<(style===5?0.55:style===3||style===4?0.12:0.30)){
    const q=shop?ra(0.08,0.2):ra(0.1,0.8),s=chance(0.5)?q:w-q,top=ra(FLOOR,H);
    wood([0.10,0.065,0.035]);const from=k.ni,path=[[hw-s,0,-hd-0.05]];for(let yy=1;yy<=top;yy+=1)path.push([hw-clamp(s+ra(-1,1)*(shop?0.08:0.35),0.05,w-0.05),yy,-hd-0.07]);if(path.length>2)k.tube(path,t=>0.06*(1-t*0.7),{seg:4,caps:false});if(k.ni>from)k.fine.push(from,k.ni);
    const col=pick(LEAF);for(let j=1;j<path.length;j++)leaves(path[j][0],path[j][1],-hd-0.12,shop?0.24:0.62,0.6,0.14,detail>1?34:12,0.095,col,true);
    if(chance(0.6)){leaves(hw-s,top,-hd-0.16,1.3,0.6,0.18,detail>1?80:26,0.11,col,true);if(chance(0.5))leaves(hw-s,top,-hd-0.24,1.2,0.5,0.18,detail>1?16:8,0.09,pick(BLOOM),true)}
  }
  if(detail>0&&!store&&!J&&!stair){livedIn();yield}
  if(detail>1&&(style===0||style===3)&&chance(0.3)&&H>GT){paint(IRON);const yy=ra(GT+1.5,H-0.6);for(const s of [ra(0.3,w*0.4),ra(w*0.6,w-0.3)])fb(s-0.02,yy,0,s+0.02,yy+0.03,0.4,'wentb');cloth(pick(CLOTHS),0.08);const q=ra(0.5,w-1.4);panel(q,q+0.8,yy-1.0,yy,0.38);cloth([0.6,0.55,0.44],0.08);panel(q+0.95,q+1.35,yy-0.6,yy,0.38)}
  // banners of Kosh on the great fronts
  if((style===6||style===2&&chance(0.3))&&floors>=3){
    for(const s of style===6?[bw*0.5+0.0,w-bw*0.5]:[w*0.5]){const y1=H-0.9,y0=Math.max(GT+0.4,y1-ra(5,8));paint(IRON);fb(s-0.6,y1,0,s+0.6,y1+0.07,0.42,'wentb');
      cloth(style===6?PALETTE.kosh[0]:DL.cloth[0],0.12);k.sheet([[[hw-s+0.52,y1,-hd-0.4],[hw-s-0.52,y1,-hd-0.4]],[[hw-s+0.52,(y0+y1)/2,-hd-0.43],[hw-s-0.52,(y0+y1)/2,-hd-0.43]],[[hw-s+0.52,y0,-hd-0.4],[hw-s-0.52,y0,-hd-0.4]]],{wind:(u,v)=>0.14*v});
      cloth(PALETTE.kosh[2],0.12);k.sheet([[[hw-s+0.53,y1-0.9,-hd-0.425],[hw-s-0.53,y1-0.9,-hd-0.425]],[[hw-s+0.53,y1-1.15,-hd-0.428],[hw-s-0.53,y1-1.15,-hd-0.428]]],{wind:0.03})}
  }
  washing();
  if(!store)sideWorks();
  if(nim)living();
  if(style===4&&!store)hoist();
  if(style===2&&!store)portico();
  if(style===5&&!store&&!stair)loggiaHood();

  yield;
  // ---- the roof ----
  eaves();
  const chimneyAt=(u,v,base,top,s=0.32)=>{   // in the roof's frame (turned with the ridge)
    const rw=roof.turn?d:w,rd=roof.turn?w:d,px=u*rw,pz=v*rd,X=roof.turn?pz:px,Z=roof.turn?-px:pz;
    wallMat(0.8);k.box(X-s,base,Z-s,X+s,top,Z+s,{faces:'wens'});trim(0.8);k.box(X-s-0.08,top,Z-s-0.08,X+s+0.08,top+0.14,Z+s+0.08);
    k.mat(MAT.TILE,{color:look.roof.color,seed});if(detail>0){const from=k.ni;k.cyl(X-0.13,top+0.14,Z,0.1,0.08,0.34,6,{caps:false});k.cyl(X+0.14,top+0.14,Z,0.1,0.08,0.24,6,{caps:false});k.mid.push(from,k.ni)}
  };
  if(roof.flat)flatTop();else pitched();
  if(style===6)crown();
  k.pop();
  if(store){yield;storeGround(k,store);k.win(null)}

  /* ----- parts ----- */
  function living(){
    const s=nim.side,g=nim.g-y,over=s?[]:rails.filter(q=>q[0]<nim.at+0.3&&q[1]>nim.at-0.3).map(q=>q[2]*FLOOR-0.5),free=J&&!s?GT-0.4:H-(roof.flat?0.5:style===5?0.45:0.3),top=Math.min(free,...over);if(top-g<2)return;
    const mid=f=>{const a=k.ni;f();if(k.ni>a)k.mid.push(a,k.ni)},fine=f=>{const a=k.ni;f();if(k.ni>a)k.fine.push(a,k.ni)};
    k.push(s?{x:s*hw,z:-hd+nim.at,yaw:-s*Math.PI/2}:{x:hw-nim.at,z:-hd});streetRoot(brush(k,{seed,x,z},false),{g,top,from:top===free&&!roof.flat&&!(J&&!s)?'gutter':'wall',use:nim.use,seed,lod:detail<1?1:0,mid,small:fine});k.pop();
  }
  // what each trade of house has on its other walls, by a dice of its own (so nothing else about the house changes)
  function sideWorks(){
    const Q=mulberry32((fract(seed*77.7)*4294967296)>>>0),qa=(a,b)=>a+(b-a)*Q(),of=A=>A[Q()*A.length|0],nd=Math.max(1,Math.round(d/look.bay)),bd=d/nd,first=Math.round(GT/FLOOR);
    // side coordinates: q which side, t along it from the front, out away from the wall
    const sb=(q,t0,y0,o0,t1,y1,o1,faces='wensb')=>k.box(Math.min(q*(hw+o0),q*(hw+o1)),y0,-hd+t0,Math.max(q*(hw+o0),q*(hw+o1)),y1,-hd+t1,{faces}),gs=(q,t,o=0.3)=>ground(q*(hw+o),-hd+t);
    const bk=(s0,y0,o0,s1,y1,o1,faces='wetsb')=>backOpen&&k.box(-hw+s0,y0,hd+o0,-hw+s1,y1,hd+o1,{faces}),gb=s=>ground(-hw+s,hd+0.3);   // and the back wall, from its left
    // a double door for loads, high on a wall, with its beam, rope and block: at(a0,y0,o0,a1,y1,o1) draws a box on that wall, to(a,out) a point before it
    const loft=(t,y0,at,to)=>{paint(IRON);at(t-0.86,y0-0.1,0,t+0.86,y0+2.25,0.03);wood([0.21,0.13,0.07]);for(const e of [-1,1])at(t+(e<0?-0.76:0.02),y0,0.03,t+(e<0?-0.02:0.76),y0+2.15,0.06);paint(IRON);for(const h of [0.4,1.7])at(t-0.72,y0+h,0.06,t+0.72,y0+h+0.06,0.075);wood();at(t-0.95,y0-0.18,0,t+0.95,y0-0.06,0.5);at(t-0.09,y0+2.45,-0.1,t+0.09,y0+2.67,1.3);
      const [X,Z]=to(t,1.15);k.tube([[X,y0+2.5,Z],[X,y0+qa(0.4,1.3),Z]],0.018,{seg:3,caps:false});paint(IRON);k.cyl(X,y0+2.3,Z,0.12,0.12,0.12,6)};
    const from=k.ni,keep=()=>[k.ni,k.fine.length],give=(q,t,r,a)=>{if(nim&&nim.side===q&&Math.abs(nim.at-t)<r){k.ni=a[0];k.fine.length=a[1]}};   // (give: nothing else stands or grows where nimroot runs)
    if(style===4||style===1&&district===5){   // stone buttresses, stepping back as they rise
      const tall=style===1,top=tall?H-0.5:Math.min(H-0.8,H*0.72);trim(tall?0.86:0.72);
      for(const q of SIDES)for(let b=tall?0:1;b<nd+(tall?1:0);b+=tall?2:1+(nd>7)){const t=clamp(b*bd,0.3,d-0.3),g=gs(q,t)-0.6;if(g<-6)continue;sb(q,t-0.24,g,0,t+0.24,top*0.55,0.42,'wenst');sb(q,t-0.19,top*0.55,0,t+0.19,top,0.24,'wenst');
        if(tall&&!roof.flat){sb(q,t-0.16,H-0.1,-0.3,t+0.16,H+0.8,0.1,'wens');k.push({x:q*(hw-0.1),y:H+0.8,z:-hd+t});k.cyl(0,0,0,0.24,0.02,0.85,4);k.pop()}}
      if(tall)for(let b=0;b<=nb;b+=2){const s=clamp(b*bw,0.3,w-0.3),g=gb(s)-0.6;if(g<-6)continue;bk(s-0.24,g,0,s+0.24,top*0.55,0.42);bk(s-0.19,top*0.55,0,s+0.19,top,0.24)}
      if(!tall){for(let b=1;b<nb;b++)if(types[b]!=='door'&&!(types[b-1]==='door'&&span>1)&&!(b===door+1&&span>1)){const s=b*bw,g=Math.min(gAt[b],gAt[b-1])-0.4;fb(s-0.24,g,0,s+0.24,top*0.55,0.34,'went');fb(s-0.19,top*0.55,0,s+0.19,top,0.2,'went')}
        for(let b=1;b<nb;b++){const s=b*bw,g=gb(s)-0.6;if(g<-6)continue;bk(s-0.24,g,0,s+0.24,top*0.55,0.42);bk(s-0.19,top*0.55,0,s+0.19,top,0.24)}
        if(floors>1&&backOpen&&Q()<0.75){const y0=FLOOR*(floors-1)+0.1;if(y0+2.4<H-0.3)loft((Math.floor(nb*qa(0.2,0.8))+0.5)*bw,y0,bk,(t,o)=>[-hw+t,hd+o])}
        // a loading door high on the long side, with its beam
        if(floors>1&&d>7)for(const q of SIDES)if(Q()<0.6){const t=(Math.floor(nd*qa(0.3,0.7))+0.5)*bd,y0=Math.round(Math.max(GT,FLOOR)/FLOOR)*FLOOR+0.1;if(y0+2.4>H-0.4)continue;
          loft(t,y0,(...a)=>sb(q,...a),(t,o)=>[q*(hw+o),-hd+t])}}
    }
    if(style===3){   // daub where the boards gave out, a room hung on the wall, and braces to hold it all
      const daub=[[.40,.31,.205],[.33,.24,.15],[.46,.41,.32],[.36,.245,.17],[.30,.325,.295]],mud=of(daub);
      const patch=(ax,az,bx,bz,u0,y0,y1)=>{k.mat(MAT.PLASTER,{color:mud.map(v=>v*(0.8+0.4*Q())),seed});k.win({bay:ax===bx?bd:bw,floor:FLOOR,wall:H,kind:look.kind});k.wall(ax,az,bx,bz,y0,y1,u0,y0);k.win(null)};
      for(let f=first;f<floors;f++)for(let b=0;b<nb;b++)if(Q()<0.42)patch(hw-b*bw,-hd-J-0.02,hw-(b+1)*bw,-hd-J-0.02,b*bw,f*FLOOR,(f+1)*FLOOR-0.16);
      for(let f=1;f<floors;f++)for(let b=0;b<nd;b++){if(SHUT.right<0.35&&Q()<0.45)patch(hw+0.02,hd-b*bd,hw+0.02,hd-(b+1)*bd,b*bd,f*FLOOR,(f+1)*FLOOR);if(SHUT.left<0.35&&Q()<0.45)patch(-hw-0.02,-hd+b*bd,-hw-0.02,-hd+(b+1)*bd,b*bd,f*FLOOR,(f+1)*FLOOR)}
      for(let f=1;f<floors;f++)for(let b=0;b<nb;b++)if(backOpen&&Q()<0.4)patch(-hw+b*bw,hd+0.02,-hw+(b+1)*bw,hd+0.02,b*bw,f*FLOOR,(f+1)*FLOOR);
      wood([0.13,0.085,0.05]);for(let b=1;b<nb;b++)bk(b*bw-0.08,Math.max(-0.4,gb(b*bw)-0.3),0,b*bw+0.08,H,0.06,'wes');for(let f=1;f<=floors;f++)bk(0,f*FLOOR-0.15,0,w,f*FLOOR,0.075);
      for(const q of SIDES){for(let b=0;b<=nd;b++){const t=clamp(b*bd,0.09,d-0.09);sb(q,t-0.08,Math.max(-0.4,gs(q,t)-0.3),0,t+0.08,H,0.06,'wens')}for(let f=1;f<=floors;f++)sb(q,0,f*FLOOR-0.15,0,d,f*FLOOR,0.075)}
      if(floors>=2&&nb>1&&Q()<0.55&&!stair){const b=Q()*nb|0,f=Math.min(floors-1,first+(Q()*(floors-first)|0)),a=b*bw+0.12,e=a+bw-0.24,Y=f*FLOOR+0.35,T=Math.min(H-0.45,Y+2.35),o_=0.85;if(f>=first&&T-Y>1.6){
        k.mat(MAT.TIMBER,{color:of([[.27,.19,.115],[.15,.20,.19],[.235,.125,.085],[.34,.28,.20]]),seed:Q()});fb(a,Y,0,e,T,o_,'wensb');wood([0.10,0.065,0.04]);for(const s of [a,e-0.09])fb(s,Y-0.05,o_-0.06,s+0.09,T,o_+0.03,'wensb');
        for(const s of [a+0.1,e-0.1])k.tube([[hw-s,Y-0.85,-hd-J-0.02],[hw-s,Y,-hd-J-o_+0.1]],0.05,{seg:4,caps:false});const m=(a+e)/2;paint([0.02,0.022,0.028]);panel(m-0.34,m+0.34,Y+0.95,Y+1.75,o_+0.012);wood([0.20,0.14,0.085]);fb(m-0.42,Y+0.87,o_,m+0.42,Y+0.95,o_+0.09,'wentb');fb(m-0.03,Y+0.95,o_,m+0.03,Y+1.75,o_+0.03,'wen');
        k.push({x:hw-(m+0.55),y:Y+0.92,z:-hd-J-o_-0.02,yaw:0.35});k.box(-0.18,0,-0.03,0.2,0.86,0.01);k.pop();
        k.mat(MAT.LEAD,{color:of([[.16,.12,.095],[.13,.135,.14],[.20,.105,.06]]),seed:Q()});const A=[hw-a+0.14,T+0.4,-hd-J],B=[hw-e-0.14,T+0.4,-hd-J],C=[hw-e-0.14,T-0.02,-hd-J-o_-0.28],D=[hw-a+0.14,T-0.02,-hd-J-o_-0.28];k.quad(A,B,C,D);k.quad(D,C,B,A)}}
      if(detail>0&&Q()<0.5){const s=qa(0.3,w-0.3),g=ground(...F(s,1.0));if(H>4)k.mat(MAT.TIMBER,{color:[0.17,0.11,0.07],seed:Q()}),k.tube([[hw-s,g-0.1,-hd-0.55],[hw-s,Math.min(H-1,GT+1.4),-hd-J-0.04]],0.075,{seg:5,caps:false})}   // a prop against the lean of it
    }
    if(style===2){   // the flanks of a great house: flat piers of another marble, a banner of its colors
      for(const q of SIDES){for(let b=0;b<=nd;b++){const t=clamp(b*bd,0.3,d-0.3),g=gs(q,t);k.mat(MAT.MARBLE,{color:PALETTE.marble[b&1?0:2],seed});sb(q,t-0.26,g-0.4,0,t+0.26,H-0.3,0.09,'wens');sb(q,t-0.34,g-0.4,0,t+0.34,g+0.75,0.16,'wenst');sb(q,t-0.34,H-0.75,0,t+0.34,H-0.3,0.17,'wenstb')}
        if(q>0&&backOpen)for(let b=0;b<=nb;b++){const t=clamp(b*bw,0.3,w-0.3),g=gb(t);k.mat(MAT.MARBLE,{color:PALETTE.marble[b&1?0:2],seed});bk(t-0.26,g-0.4,0,t+0.26,H-0.3,0.09,'wes');bk(t-0.34,g-0.4,0,t+0.34,g+0.75,0.16);bk(t-0.34,H-0.75,0,t+0.34,H-0.3,0.17)}
        if(detail>0&&nd>1&&Q()<0.5){const t=(1+(Q()*(nd-1)|0))*bd,y1=H-1.0,y0=Math.max(GT+0.2,y1-4.2);paint(IRON);sb(q,t-0.5,y1,0.1,t+0.5,y1+0.06,0.3);cloth(DL.cloth[Q()*2|0],0.08);k.sheet([0,0.5,1].map(v=>[-0.42,0,0.42].map(e=>[q*(hw+0.26),y1-(y1-y0)*v-(v===1&&!e?0.35:0),-hd+t+e])),{wind:(u,v)=>v*0.1})}}}
    // iron ties through the floors, a drainpipe, and vines where nobody passes
    if(style!==3&&style!==2&&style!==6&&fract(seed*53.3)<0.6){paint([0.055,0.04,0.034]);for(const q of SIDES)for(let f=1+(floors>4);f<=floors-1;f+=1+(floors>3))for(let b=1;b<nd;b+=2){const t=b*bd,y1=f*FLOOR;sb(q,t-0.035,y1-0.36,0,t+0.035,y1+0.36,0.05,'wens');sb(q,t-0.1,y1-0.1,0,t+0.1,y1+0.1,0.035,'wenstb')}
      for(let f=1+(floors>4);f<=floors-1;f+=1+(floors>3))for(let b=1;b<nb;b+=2){const t=b*bw,y1=f*FLOOR;bk(t-0.035,y1-0.36,0,t+0.035,y1+0.36,0.05);bk(t-0.1,y1-0.1,0,t+0.1,y1+0.1,0.035)}}
    if(k.ni>from)k.mid.push(from,k.ni);
    if(detail>0&&style!==6){const at=k.ni,plain=style!==2;
      for(const q of SIDES){if(plain&&Q()<0.55){const t=Q()<0.5?0.35:d-0.35,g=gs(q,t,0.15);paint([0.075,0.07,0.062]);k.cyl(q*(hw+0.12),g+0.1,-hd+t,0.05,0.05,H-g-0.25,5,{caps:false})}
        if(style!==3&&style!==4&&Q()<(style===5||district===5?0.5:0.24)){const was=keep(),b=1+Q()*(nd-1)|0,t=nd>1?b*bd:0.5,g=gs(q,t),top=Math.min(H-0.4,qa(3,8)),col=of(LEAF),stem=[];for(let y1=g-0.1;y1<top;y1+=0.7)stem.push([q*(hw+0.06),y1,-hd+t+Math.sin(y1*1.1+seed*9)*0.28]);
          if(stem.length>2){wood([0.10,0.065,0.035]);k.tube(stem,u=>0.05*(1-u*0.7),{seg:4,caps:false});for(const [n,p] of stem.entries())if(n)leaves(p[0]+q*0.05,p[1],p[2],0.1,0.46,(n>stem.length*0.55?0.75:0.34),detail>1?(n>stem.length*0.55?52:26):10,0.085,col)}give(q,t,1.4,was)}
        if(q>0&&backOpen&&style!==3&&style!==4&&nb>1&&Q()<(style===5||district===5?0.7:0.3)){const t=(1+(Q()*(nb-1)|0))*bw,g=gb(t),top=Math.min(H-0.4,qa(4,9)),col=of(LEAF),stem=[];for(let y1=g-0.1;y1<top;y1+=0.7)stem.push([-hw+t+Math.sin(y1*1.1+seed*9)*0.28,y1,hd+0.06]);
          if(stem.length>2){wood([0.10,0.065,0.035]);k.tube(stem,u=>0.05*(1-u*0.7),{seg:4,caps:false});for(const [n,p] of stem.entries())if(n)leaves(p[0],p[1],p[2]+0.05,n>stem.length*0.55?0.75:0.34,0.46,0.1,detail>1?(n>stem.length*0.55?52:26):10,0.085,col)}}
        // what stands by a side wall: old jars, a ladder, planks
        if(Q()<0.6&&d>5){const was=keep(),t=qa(1,d-1.5),g=gs(q,t,0.4),kind=Q()*3|0;if(g>-1.2){if(kind===0){wood([0.24,0.165,0.095]);for(const e of [0,0.42])k.tube([[q*(hw+0.75),g,-hd+t+e],[q*(hw+0.04),g+3.1,-hd+t+e]],0.032,{seg:4});for(let r=1;r<9;r++)k.tube([[q*(hw+0.75-r*0.079),g+r*0.345,-hd+t],[q*(hw+0.75-r*0.079),g+r*0.345,-hd+t+0.42]],0.02,{seg:3,caps:false})}
          else if(kind===1)for(let j=0;j<5;j++){wood([0.22,0.15,0.09].map(v=>v*qa(0.6,1.4)));k.tube([[q*(hw+0.45),g,-hd+t+j*0.2],[q*(hw+0.05),g+qa(1.3,2.5),-hd+t+j*0.2+qa(-0.1,0.1)]],0.06,{seg:4})}
          else for(let j=0;j<3;j++){const h=qa(0.5,0.85);paint(of([[0.34,0.13,0.06],[0.24,0.09,0.05],[0.38,0.24,0.12]]));k.lathe([[h*0.16,0],[h*0.34,h*0.3],[h*0.3,h*0.66],[h*0.12,h*0.8],[h*0.18,h],[h*0.11,h]],9,{x:q*(hw+0.32),y:g,z:-hd+t+j*0.5})}}give(q,t+0.45,1.2,was)}}
      if(k.ni>at)k.fine.push(at,k.ni)}
  }
  // a stone stair along the front to a door upstairs (the plan gives it its solid)
  function outsideStair(side){
    const n=12,run=w*0.42,top=Math.min(GT,H-0.5),at=j=>side<0?0.15+j*run/n:w-0.15-j*run/n;
    trim(0.75);for(let j=0;j<n;j++){const a=at(j),b=at(j+1);fb(Math.min(a,b),-0.6,0,Math.max(a,b)+0.01,top*(j+1)/n,0.7,'wentb')}
    const e=at(n),f=e+(side<0?1.1:-1.1);fb(Math.min(e,f),top-0.2,0,Math.max(e,f),top,0.72,'wentsb');
    paint([0.14,0.07,0.03]);panel(Math.min(e,f)+0.1,Math.max(e,f)-0.1,top,Math.min(H-0.2,top+2.2),0.04);
    paint(IRON);k.tube([[hw-at(0),0.95,-hd-0.66],[hw-e,top+0.95,-hd-0.66],[hw-f,top+0.95,-hd-0.66]],0.03,{seg:4,caps:false});
    for(let j=0;j<=n;j+=3){const a=at(j);fb(a-0.02,top*j/n,0.64,a+0.02,top*j/n+0.95,0.68,'wen')}
  }
  function leaves(cx,cy,cz,rx,ry,rz,n,size,col,wall=false){
    k.mat(MAT.LEAVES,{color:col,y:0.015,seed:fract(seed+cx*0.1)});
    for(let j=0;j<n;j++){
      let dx,dy,dz,q;do{dx=R()*2-1;dy=R()*2-1;dz=R()*2-1;q=dx*dx+dy*dy+dz*dz}while(q>1||q<0.05);
      const px=cx+dx*rx,py=cy+dy*ry,pz=cz+dz*rz;
      let nx=dx+(R()-0.5),ny=dy+0.4+(R()-0.5),nz=wall?-1.2+(R()-0.5):dz+(R()-0.5);const l=Math.hypot(nx,ny,nz)||1;nx/=l;ny/=l;nz/=l;
      // two edges across the leaf
      let ax=ny,ay=-nx,az=0;const al=Math.hypot(ax,ay)||1;ax/=al;ay/=al;const bx=ny*az-nz*ay,by=nz*ax-nx*az,bz=nx*ay-ny*ax,s=size*(0.7+R()*0.6),t=s*0.6;
      const v=[k.vert(px-ax*s,py-ay*s,pz-az*s,nx,ny,nz,0,0),k.vert(px+bx*t,py+by*t,pz+bz*t,nx,ny,nz,s,0),k.vert(px+ax*s,py+ay*s,pz+az*s,nx,ny,nz,s,s),k.vert(px-bx*t,py-by*t,pz-bz*t,nx,ny,nz,0,s)];
      k.face(v[0],v[2],v[1]);k.face(v[0],v[3],v[2]);
    }
  }
  // what people leave about their fronts: pipes and gutters, a hood over the door, things by the wall
  function livedIn(){
    const from=k.ni,plain=style!==2&&style!==6;deep++;
    // gutter and drainpipe
    const ps=chance(0.5)?0.16:w-0.16,pipe=plain?[0.06,0.075,0.07]:[0.20,0.16,0.09];
    paint(pipe);if(!roof.flat)fb(-0.05,H-0.14,0,w+0.05,H-0.04,0.16,'wentsb');
    if(chance(0.7)){const gy=Math.max(-0.1,ground(...F(ps,0.2))),[X,Z]=F(ps,0.13);k.cyl(X,gy+0.25,Z,0.05,0.05,H-gy-0.35,5,{caps:false});for(let yy=gy+1.2;yy<H-0.5;yy+=2.6)fb(ps-0.075,yy,0,ps+0.075,yy+0.06,0.2,'wentsb');k.tube([[X,gy+0.28,Z],[X,gy+0.07,Z-0.26]],0.05,{seg:5,caps:false})}
    // a timber or cloth hood over the door
    const dg=door>=0?gAt[door]:0;
    if(door>=0&&plain&&style!==4&&chance(style===3?0.6:0.4)){
      const a=(door+0.5)*bw-0.95,b=a+1.9,y0=dg+2.78;if(y0+0.35<GT+0.2&&!byBoard(a,b)){
        if(style===3||chance(0.3))cloth(pick(CLOTHS).map(v=>v*0.6+0.05),0.03);else if(chance(0.5))k.mat(MAT.TILE,{color:look.roof.color,seed});else wood([0.20,0.12,0.06]);
        const A=[hw-a,y0+0.32,-hd-0.02],B=[hw-b,y0+0.32,-hd-0.02],C=[hw-b,y0,-hd-0.62],D=[hw-a,y0,-hd-0.62];k.quad(A,B,C,D);k.quad(D,C,B,A);
        wood();for(const s of [a+0.08,b-0.08]){fb(s-0.035,y0-0.06,0,s+0.035,y0,0.6,'wensb');k.tube([[hw-s,y0-0.55,-hd-0.04],[hw-s,y0-0.04,-hd-0.45]],0.028,{seg:4,caps:false})}}}
    // things set down along the wall, one kind to a bay
    const free_=[];for(let b=0;b<nb;b++)if((types[b]==='window'||types[b]==='blank')&&!sat.has(b))free_.push(b);
    for(let n=0;n<2&&free_.length;n++){
      if(!chance(n?0.4:style===2||style===6?0.25:0.88))continue;
      const b=free_.splice(R()*free_.length|0,1)[0],sc=(b+0.5)*bw,[X0,Z0]=F(sc,0.3),gy=Math.max(ground(X0,Z0),Math.min(gAt[b],gAt[b]-0.05));
      const what=style===2||style===5||style===6?(chance(0.5)?0:6):style===3?[2,3,7,7,1,4][R()*6|0]:style===4?[1,3,4,2][R()*4|0]:R()*7|0;
      const jar=(s,out,h,col)=>{const [X,Z]=F(s,out);paint(col);k.lathe([[h*0.16,0],[h*0.34,h*0.3],[h*0.3,h*0.66],[h*0.12,h*0.8],[h*0.18,h],[h*0.11,h]],6,{x:X,y:gy,z:Z})};
      if(what===0){for(let j=0;j<3;j++)jar(sc-0.5+j*0.42+ra(-0.05,0.05),0.28+ra(0,0.06),ra(0.38,0.72),pick([[0.40,0.14,0.05],[0.28,0.09,0.04],[0.45,0.25,0.10],[0.07,0.17,0.20]]))}
      else if(what===1){for(let j=0;j<3;j++){const [X,Z]=F(sc-0.45+j*0.4,0.26+(j&1)*0.06),s=ra(0.17,0.24);cloth([0.36,0.27,0.14].map(v=>v*ra(0.7,1.2)));k.lathe([[0.01,0],[s,s*0.2],[s,s*0.9],[s*0.7,s*1.65],[s*0.25,s*1.95],[s*0.4,s*2.2],[0.01,s*2.1]],6,{x:X,y:gy,z:Z})}}
      else if(what===2){   // firewood stacked under a plank
        wood([0.24,0.15,0.08]);for(let r=0;r<4;r++)for(let j=0;j<6-(r&1);j++){const s=sc-0.6+j*0.22+(r&1)*0.11,[X,Z]=F(s,0.06);k.tube([[X,gy+0.11+r*0.18,Z],[X,gy+0.11+r*0.18,Z-ra(0.34,0.42)]],0.095,{seg:5})}
        wood([0.14,0.09,0.05]);fb(sc-0.76,gy+0.8,0,sc+0.66,gy+0.85,0.5,'wentsb')}
      else if(what===3){for(const [s,y0,q] of [[-0.3,0,0.3],[0.34,0,0.26],[-0.26,0.6,0.22]]){const [X,Z]=F(sc+s,0.32);wood([0.30,0.20,0.10].map(v=>v*ra(0.7,1.2)));k.push({x:X,y:gy+y0,z:Z,yaw:ra(-0.15,0.15)});k.box(-q,0,-q,q,q*2,q);wood([0.12,0.075,0.04]);for(const e of [0.04,q*2-0.09])k.box(-q-0.012,e,-q-0.012,q+0.012,e+0.05,q+0.012,{faces:'wens'});k.pop()}}
      else if(what===4){   // a handcart stood on end against the wall
        wood([0.22,0.14,0.07]);fb(sc-0.45,gy+0.3,0.14,sc+0.45,gy+1.55,0.2,'wentsb');for(const s of [-0.45,0.39])fb(sc+s,gy,0.2,sc+s+0.06,gy+1.95,0.28,'wentsb');
        for(const s of [-0.53,0.53]){const [X,Z]=F(sc+s,0.3),P_=[];for(let j=0;j<=12;j++){const a=j/12*TAU;P_.push([X,gy+0.42+Math.sin(a)*0.38,Z+Math.cos(a)*0.24])}wood([0.10,0.06,0.03]);k.tube(P_,0.035,{seg:4,caps:false});for(let j=0;j<3;j++)k.tube([P_[j*2],P_[j*2+6]],0.018,{seg:3,caps:false})}}
      else if(what===5&&n===0){   // a street shrine: a niche under a little roof, the gadinium disc, a lamp and flowers
        const y0=gy+1.15;trim();fb(sc-0.42,y0-0.1,0,sc+0.42,y0,0.3);for(const s of [-0.34,0.28])fb(sc+s,y0,0,sc+s+0.06,y0+0.78,0.12,'wentsb');paint([0.05,0.09,0.22]);panel(sc-0.28,sc+0.28,y0,y0+0.78,0.015);
        k.mat(MAT.TILE,{color:look.roof.color,seed});const [X,Z]=F(sc,0);k.tri([X+0.5,y0+0.78,Z-0.2],[X-0.5,y0+0.78,Z-0.2],[X,y0+1.08,Z-0.2]);k.quad([X+0.5,y0+0.78,Z],[X+0.5,y0+0.78,Z-0.2],[X,y0+1.08,Z-0.2],[X,y0+1.08,Z]);k.quad([X,y0+1.08,Z],[X,y0+1.08,Z-0.2],[X-0.5,y0+0.78,Z-0.2],[X-0.5,y0+0.78,Z]);
        k.mat(MAT.GADINIUM,{seed});k.sphere(X,y0+0.46,Z-0.05,0.15,0.15,0.035,{seg:10,rings:5});for(let j=0;j<8;j++){const a=j/8*TAU;k.tube([[X+Math.cos(a)*0.18,y0+0.46+Math.sin(a)*0.18,Z-0.04],[X+Math.cos(a)*0.27,y0+0.46+Math.sin(a)*0.27,Z-0.04]],t=>0.016*(1-t)+0.003,{seg:3,caps:false})}
        k.mat(MAT.FADDRAS,{y:0.08,color:[1,0.16,0.07],seed});fb(sc-0.3,y0,0.12,sc-0.22,y0+0.09,0.2,'wentsb');flowers(sc+0.18,y0+0.06,0.18,0.16,0.07)}
      else if(what===6){bench(sc,gy);for(const s of [-0.95,0.95])if(bw>2.3)pot(sc+s,gy,0.2,1)}
      else if(what===7){   // old boards leaning on the wall, and a sagging cloth over them
        for(let j=0;j<6;j++){const s=sc-0.6+j*0.23,[X,Z]=F(s,0.42),top=ra(1.2,2.1);wood(pick([[0.2,0.13,0.07],[0.07,0.15,0.17],[0.22,0.07,0.04],[0.12,0.13,0.09]]));k.tube([[X,gy,Z],[X+ra(-0.08,0.08),gy+top,Z+0.36]],0.07,{seg:4})}
        cloth(pick(CLOTHS).map(v=>v*0.45+0.07),0.05);const y0=gy+2.45;k.sheet([0,1,2].map(i=>[0,1,2,3].map(j=>[hw-(sc-0.8+j*0.53),y0-i*0.22-(j%3&&i?0.09:0),-hd-0.02-i*0.33])),{wind:(u,v)=>v*0.03});
        wood();for(const s of [sc-0.8,sc+0.79])k.tube([[hw-s,y0-1,-hd-0.03],[hw-s,y0-0.44,-hd-0.66]],0.025,{seg:4,caps:false})}
    }
    // pots on the sills upstairs
    for(let f=Math.round(GT/FLOOR);f<floors;f++)for(let b=0;b<nb;b++)if(chance(style===2||style===6?0.02:0.07)){const sc=(b+0.5)*bw,yy=f*FLOOR+0.9;trim(0.9);fb(sc-0.42,yy-0.08,0,sc+0.42,yy,0.22);
      for(const s of [-0.22,0.2]){const [X,Z]=F(sc+s,0.11);k.mat(MAT.TILE,{color:[0.42,0.16,0.07],seed});k.lathe([[0.06,0],[0.11,0.17],[0.08,0.17]],5,{x:X,y:yy,z:Z});leaves(X,yy+0.27,Z,0.13,0.12,0.1,detail>1?8:5,0.07,pick(chance(0.6)?LEAF:BLOOM))}}
    deep--;if(k.ni>from)k.fine.push(from,k.ni);
  }
  function flowers(s,yy,out,rx,ry){const [X,Z]=F(s,out);leaves(X,yy,Z,rx,ry,0.14,detail>1?16:7,0.085,pick(LEAF));if(detail>0)leaves(X,yy+0.07,Z-0.02,rx*0.9,ry,0.14,detail>1?9:4,0.055,pick(BLOOM))}
  function pot(s,gy,r,kind){   // kind 1 a jar of flowers, 2 a clipped tree
    const [X,Z]=F(s,r+0.08);paint([0.36,0.14,0.065]);if(style===2||style===6)trim();
    k.lathe([[r*0.55,0],[r*0.95,r*0.7],[r*0.8,r*1.5],[r,r*1.55],[r,r*1.7],[r*0.7,r*1.7]],detail>1?12:7,{x:X,y:gy,z:Z});
    if(kind===2){wood();k.cyl(X,gy+r*1.6,Z,0.05,0.04,0.7,4,{caps:false});leaves(X,gy+r*1.7+1.0,Z,0.36,0.62,0.36,detail>1?130:48,0.095,pick(LEAF))}
    else{leaves(X,gy+r*2.1,Z,r*1.2,r,r*1.2,detail>1?22:10,0.1,pick(LEAF));leaves(X,gy+r*2.5,Z,r,r*0.6,r,detail>1?8:4,0.06,pick(BLOOM))}
  }
  function barrel(s,gy,out){const [X,Z]=F(s,out);wood([0.20,0.12,0.06]);k.lathe([[0.27,0],[0.36,0.3],[0.37,0.45],[0.34,0.7],[0.27,0.92]],9,{x:X,y:gy,z:Z});k.disc(X,gy+0.9,Z,0.27,9);paint(IRON);for(const h of [0.16,0.72])k.cyl(X,gy+h,Z,0.358,0.362,0.05,9,{caps:false,smooth:true})}
  function crate(s,gy,out){const [X,Z]=F(s,out);wood([0.30,0.20,0.10]);k.push({x:X,y:gy,z:Z,yaw:ra(-0.4,0.4)});k.box(-0.32,0,-0.32,0.32,0.6,0.32);if(chance(0.4))k.box(-0.24,0.6,-0.2,0.22,1.0,0.24);k.pop()}
  function bench(s,gy){if(detail<1)return;trim(0.8);fb(s-0.75,gy+0.42,0.02,s+0.75,gy+0.52,0.46);fb(s-0.65,gy-0.3,0.08,s-0.45,gy+0.42,0.4,'wen');fb(s+0.45,gy-0.3,0.08,s+0.65,gy+0.42,0.4,'wen')}
  function lantern(s,yy){
    paint(IRON);fb(s-0.025,yy+0.2,0,s+0.025,yy+0.25,0.34,'wentb');fb(s-0.16,yy+0.14,0.2,s+0.16,yy+0.2,0.52,'wentsb');
    k.mat(MAT.FADDRAS,{y:0.22,color:[1,0.16,0.07],seed});fb(s-0.11,yy-0.14,0.25,s+0.11,yy+0.12,0.47,'wensb');
    paint(IRON);fb(s-0.13,yy-0.18,0.23,s+0.13,yy-0.14,0.49,'wentb');
  }
  function awning(a,b,yy,drop,reach,col,striped){
    const n=striped?Math.max(3,Math.round((b-a)/0.34)):1,q=(b-a)/n;
    for(let j=0;j<n;j++){cloth(striped&&j&1?[0.62,0.55,0.40]:col,0.025);
      const s0=a+j*q,s1=s0+q,A=[hw-s0,yy,-hd-0.04],B=[hw-s1,yy,-hd-0.04],C=[hw-s1,yy-drop,-hd-reach],D=[hw-s0,yy-drop,-hd-reach];
      k.quad(A,B,C,D);k.quad(D,C,B,A);
      const E=[hw-s0,yy-drop-0.2,-hd-reach-0.01],G=[hw-s1,yy-drop-0.2,-hd-reach-0.01],m=[hw-(s0+s1)/2,yy-drop-0.3,-hd-reach-0.012];
      k.quad(D,C,G,E);k.quad(E,G,C,D);k.tri(E,G,m);k.tri(G,E,m);}
    paint(IRON);for(const s of [a+0.05,b-0.05])k.tube([[hw-s,yy-0.75,-hd-0.02],[hw-s,yy-drop-0.02,-hd-reach+0.05]],0.018,{seg:4,caps:false});
  }
  function sign(s,yy){
    paint(IRON);fb(s-0.02,yy+0.34,0,s+0.02,yy+0.38,0.95,'wentb');k.tube([[hw-s,yy-0.05,-hd],[hw-s,yy+0.34,-hd-0.6]],0.015,{seg:4,caps:false});
    paint(pick(PAINTS).map(v=>v*1.3));fb(s-0.035,yy-0.28,0.34,s+0.035,yy+0.26,0.9,'wentsb');k.mat(MAT.GADINIUM,{seed});const [X,Z]=F(s,0.62),e=fract(seed*61.3)*4|0;
    for(const q of [-0.045,0.045]){if(e===0)k.sphere(X+q,yy,Z,0.012,0.14,0.14,{seg:8,rings:5});else if(e===1){k.sphere(X+q,yy,Z-0.03,0.012,0.09,0.17,{seg:8,rings:4});k.tri([X+q,yy,Z+0.12],[X+q,yy-0.1,Z+0.22],[X+q,yy+0.1,Z+0.22]);k.tri([X+q,yy,Z+0.12],[X+q,yy+0.1,Z+0.22],[X+q,yy-0.1,Z+0.22])}
      else if(e===2){fb(s+q-0.008,yy-0.16,0.57,s+q+0.008,yy+0.14,0.67,'we');fb(s+q-0.008,yy+0.02,0.47,s+q+0.008,yy+0.09,0.77,'we')}else for(const [dy,dz] of [[0.09,0],[-0.07,-0.11],[-0.07,0.11]])k.sphere(X+q,yy+dy,Z+dz,0.012,0.075,0.075,{seg:6,rings:4})}
  }
  function shopFront(s0,s1,a,b,g,oh,depth,gr,bay){
    const sc=(a+b)/2,open=b-a,own=TRADES[district],r5=Math.floor(fract(seed*41.3)*5+(bay%2)*2)%5,trade=own?own[r5]:r5,edible=trade===2||trade===4||trade===0;
    k.mat(MAT.TIMBER,{color:[0.085,0.055,0.034],seed,ao:0.6});panel(a,b,g,g+oh,-depth);k.mat(MAT.TIMBER,{color:[0.12,0.07,0.035],seed});
    k.quad([hw-b,g+0.02,-hd+depth],[hw-a,g+0.02,-hd+depth],[hw-a,g+0.02,-hd],[hw-b,g+0.02,-hd]);
    // shelves of goods against the back
    const fit=k.ni;
    for(let sh=0;sh<3;sh++){const yy=g+1.05+sh*0.45;wood();fb(a+0.08,yy,-depth+0.02,b-0.08,yy+0.05,-depth+0.3,'ntb');
      const from=k.ni;
      if(detail>0)for(let s=a+0.2;s<b-0.2;s+=ra(0.2,0.36)){const h=ra(0.14,0.34),r=ra(0.06,0.11);
        if(trade===0){k.mat(MAT.TILE,{color:pick([[0.45,0.18,0.08],[0.12,0.22,0.30],[0.55,0.42,0.22]]),seed});const [X,Z]=F(s,-depth+0.17);k.lathe([[r*0.7,0],[r,h*0.55],[r*0.4,h*0.85],[r*0.55,h]],5,{x:X,y:yy+0.05,z:Z})}
        else if(trade===1){for(let j=0,at=yy+0.05;j<2+(h>0.24);j++){cloth(pick(CLOTHS).map(v=>v*0.7+0.04));const t=ra(0.06,0.1);fb(s-r*ra(1,1.6),at,-depth+0.05,s+r*ra(1,1.6),at+t,-depth+0.3,'went');at+=t}s+=0.12}
        else if(trade===2){   // loaves, long and round, a few leaning on one another
          const [X,Z]=F(s,-depth+0.18),q=chance(0.5);k.mat(MAT.SKIN,{color:pick([[0.40,0.215,0.085],[0.33,0.16,0.06],[0.48,0.29,0.13]]),seed});for(let j=0;j<(q?1:2);j++)k.sphere(X-j*0.03,yy+0.115+j*0.10,Z,q?0.115:0.15,q?0.085:0.055,q?0.11:0.065,{seg:7,rings:4});s+=0.07}
        else if(trade===3){   // cups and bowls in stacks, bottles between them
          const [X,Z]=F(s,-depth+0.17);if(h>0.24){paint(pick([[0.045,0.085,0.05],[0.12,0.075,0.035],[0.05,0.08,0.11]]));k.lathe([[r*0.62,0],[r*0.62,h*0.55],[r*0.2,h*0.78],[r*0.22,h*1.05]],6,{x:X,y:yy+0.05,z:Z})}
          else{k.mat(MAT.TILE,{color:pick([[0.42,0.30,0.18],[0.50,0.45,0.34],[0.34,0.16,0.09],[0.16,0.22,0.24]]),seed});for(let j=0;j<3;j++)k.lathe([[r*0.6,0],[r*1.25,0.07],[r*1.1,0.075]],7,{x:X,y:yy+0.05+j*0.052,z:Z})}}
        else if(trade===5){   // ironware: pans and kettles on the shelf, horseshoes and tools on nails above
          const [X,Z]=F(s,-depth+0.18),q=R();if(q<0.4){k.mat(chance(0.35)?MAT.GADINIUM:MAT.PAINT,{color:pick([[0.30,0.12,0.05],[0.07,0.068,0.07],[0.13,0.125,0.125]]),seed});k.lathe([[r*0.8,0],[r*1.35,h*0.3],[r*1.15,h*0.6],[r*1.25,h*0.66]],7,{x:X,y:yy+0.05,z:Z})}
          else if(q<0.7){paint([0.10,0.10,0.105]);k.sphere(X,yy+0.2,Z+0.06,0.12,0.12,0.02,{seg:12,rings:4});fb(s-0.014,yy-0.06,-depth+0.05,s+0.014,yy+0.1,-depth+0.075,'wen')}
          else{paint(pick([[0.16,0.16,0.17],[0.08,0.075,0.075]]));for(let j=0;j<3;j++)fb(s-0.09+j*0.07,yy+0.06,-depth+0.03,s-0.06+j*0.07,yy+0.36-j*0.04,-depth+0.05,'went')}}
        else if(trade===6){   // hides: rolled on the shelf, belts and boots
          const [X,Z]=F(s,-depth+0.16);k.mat(MAT.CLOTH,{color:pick([[0.26,0.13,0.06],[0.36,0.23,0.12],[0.15,0.085,0.05],[0.40,0.30,0.18]]),seed});if(h>0.2)k.tube([[X,yy+0.12,Z+0.12],[X,yy+0.12,Z-0.16]],0.075,{seg:6});else fb(s-0.1,yy+0.05,-depth+0.05,s+0.1,yy+0.05+h*0.8,-depth+0.28,'went')}
        else if(trade===7){   // books, standing and lying
          let at=s-0.13;while(at<s+0.12){const t=ra(0.03,0.06),q=ra(0.2,0.31);paint(pick([[0.20,0.035,0.025],[0.035,0.12,0.06],[0.045,0.065,0.20],[0.28,0.17,0.06],[0.13,0.08,0.05]]));fb(at,yy+0.05,-depth+0.04,at+t-0.004,yy+0.05+q,-depth+0.25,'went');at+=t}s+=0.05}
        else if(trade===8){   // rope in coils, blocks and floats
          const [X,Z]=F(s,-depth+0.18);if(h>0.18){cloth(pick([[0.42,0.32,0.17],[0.30,0.22,0.12]]));for(let j=0;j<3;j++)k.lathe([[0.075,0],[0.12,0.03],[0.075,0.06]],8,{x:X,y:yy+0.05+j*0.055,z:Z});s+=0.05}else{wood([0.32,0.19,0.09]);k.sphere(X,yy+0.13,Z,0.08,0.09,0.06,{seg:6,rings:4})}}
        else{   // little sacks and lidded boxes of spice, herbs hung from the shelf above
          const [X,Z]=F(s,-depth+0.17);if(chance(0.55)){cloth(pick([[0.36,0.28,0.17],[0.42,0.34,0.22],[0.30,0.20,0.12]]));k.lathe([[r*0.9,0],[r*1.15,h*0.3],[r*0.8,h*0.62],[r*0.35,h*0.72],[r*0.6,h*0.86]],6,{x:X,y:yy+0.05,z:Z})}
          else{wood(pick([[0.30,0.17,0.08],[0.20,0.12,0.06],[0.36,0.24,0.13]]));fb(s-r,yy+0.05,-depth+0.08,s+r,yy+0.05+h*0.5,-depth+0.27,'went');fb(s-r-0.012,yy+0.05+h*0.5,-depth+0.07,s+r+0.012,yy+0.075+h*0.5,-depth+0.285,'wentb')}
          if(sh===2&&chance(0.6))leaves(X,yy+0.46,Z-0.08,0.07,0.13,0.05,detail>1?9:6,0.05,pick([[0.10,0.13,0.05],[0.16,0.13,0.05],[0.24,0.08,0.05]]))}}
      if(k.ni>from)k.fine.push(from,k.ni)}
    // the counter and what is set out on it
    if(style!==7){
      wood([0.24,0.15,0.075]);fb(a+0.04,g,-0.02,b-0.04-Math.min(0.75,open*0.35),g+0.86,0.12,'wentb');wood([0.32,0.21,0.11]);fb(a-0.02,g+0.86,-0.2,b+0.02-Math.min(0.75,open*0.35),g+0.93,0.3,'wentb');
      const ce=b-Math.min(0.75,open*0.35);
      const from=k.ni;
      for(let s=a+0.24;s<ce-0.18;s+=0.46){wood([0.36,0.24,0.11]);const [X,Z]=F(s,0.05);k.lathe([[0.13,0],[0.2,0.14],[0.18,0.15]],7,{x:X,y:g+0.93,z:Z});
        const col=pick(edible?[[0.55,0.10,0.03],[0.62,0.36,0.04],[0.16,0.30,0.05],[0.55,0.34,0.14],[0.22,0.04,0.12]]:trade===5?[[0.11,0.11,0.115],[0.26,0.12,0.06]]:[[0.30,0.19,0.10],[0.42,0.34,0.22],[0.16,0.10,0.07],[0.10,0.15,0.17]]);paint(col);
        for(let j=0;j<(detail>1?6:detail?3:1);j++)k.sphere(X+ra(-0.11,0.11),g+1.08+(j>3?0.08:0),Z+ra(-0.1,0.1),detail?0.075:0.17,detail?0.07:0.08,detail?0.075:0.17,{seg:5,rings:3})}
      if(k.ni>from)k.fine.push(from,k.ni);
    }else{   // a workshop: bench, tools, and the forge's glow
      wood();fb(a+0.1,g+0.75,-depth+0.3,sc,g+0.85,-0.1,'wentb');fb(a+0.15,g,-depth+0.35,a+0.25,g+0.75,-depth+0.45,'wens');
      paint(IRON);const [X,Z]=F(sc+open*0.2,-0.15);k.box(X-0.2,g,Z-0.15,X+0.2,g+0.45,Z+0.15);k.box(X-0.33,g+0.45,Z-0.12,X+0.33,g+0.62,Z+0.12);
      if(bay%2===0){trim(0.6);fb(b-0.75,g,-depth,b-0.1,g+0.9,-depth+0.5,'went');k.mat(MAT.FADDRAS,{seed,color:[1,0.16,0.07]});fb(b-0.65,g+0.9,-depth+0.05,b-0.2,g+1.02,-depth+0.4,'wnt')}
      for(let s=a+0.3;s<b-0.3;s+=0.3){paint(IRON);fb(s,g+oh-0.8-ra(0,0.3),-depth,s+0.04,g+oh-0.25,-depth+0.05,'wenb')}
    }
    k.mat(MAT.FADDRAS,{y:0.16,color:[1,0.16,0.07],seed:fract(seed+bay*0.3)});fb(sc-0.08,g+oh-0.42,-0.42,sc+0.08,g+oh-0.23,-0.26,'wensb');paint(IRON);fb(sc-0.005,g+oh-0.23,-0.345,sc+0.005,g+oh,-0.335,'wens');
    k.mid.push(fit,k.ni);
    const aw=fract(seed*8.3+bay*0.01);
    if(aw<0.72&&g+oh+0.45<GT+0.3)awning(s0+0.08,s1-0.08,g+oh+0.34,ra(0.4,0.6),ra(1.0,1.45),awnings[Math.floor(fract(seed*23.1+(aw<0.2?bay*0.37:0))*3)],fract(seed*29.9)<0.65);
    else if(detail>0&&chance(0.85))sign(s0+0.12,g+2.6);
    if(detail>0&&chance(0.35))(chance(0.6)?barrel:crate)(b-0.3,gr,0.45);
    if(detail>1&&chance(0.25)){cloth(pick(CLOTHS),0.02);for(let j=0;j<3;j++){const [X,Z]=F(a+0.25+j*0.14,0.5);k.sphere(X,gr+0.22,Z,0.2,0.3,0.2,{seg:6,rings:4})}}
  }
  // flags beside the wall, laid to the lie of the land; the wall's own shade is in their color, so the house sits on the street
  function pavement(){
    if(under<-0.9)return;
    const out=0.62+0.35*fract(seed*3.3),tone=district===8||district===3||district===9?0.62:1,C=[0.36,0.315,0.245].map(v=>v*tone*(0.9+0.25*fract(seed*6.7))),Y=(lx,lz)=>ground(lx,lz)+0.05;
    k.mat(MAT.STONE,{color:C,seed:fract(seed*1.7)});
    // a strip from a to b [lx,lz] reaching `o` out along [nx,nz]
    const strip=(a,b,nx,nz,o,n)=>{
      const mx=(a[0]+b[0])/2+nx*o,mz=(a[1]+b[1])/2+nz*o,cv=P.coverAt(x+mx*c+mz*sn,z-mx*sn+mz*c);if(cv[0]<0.45)return;
      const L_=Math.hypot(b[0]-a[0],b[1]-a[1]);let prev=null;
      for(let i=0;i<=n;i++){const t=i/n,px=a[0]+(b[0]-a[0])*t,pz=a[1]+(b[1]-a[1])*t,y0=Y(px,pz),y1=Y(px+nx*o,pz+nz*o),row=[];
        if(Math.abs(y1-y0)>0.22){prev=null;continue}
        for(const [q,yy,f,v] of [[-0.02,y0,0.40,0],[0.24,y0+(y1-y0)*0.24/o,0.86,0.24],[o,y1,1.0,o]]){k.color=C.map(u=>u*f);row.push(k.vert(px+nx*q,yy,pz+nz*q,0,1,0,t*L_,v+0.05))}
        k.color=C.map(u=>u*0.72);row.push(k.vert(px+nx*o,y1,pz+nz*o,nx,0.2,nz,t*L_,0.3),k.vert(px+nx*(o+0.01),y1-0.3,pz+nz*(o+0.01),nx,0.2,nz,t*L_,0));
        if(prev)for(const j of [0,1,3]){k.face(prev[j],prev[j+1],row[j]);k.face(row[j],prev[j+1],row[j+1])}
        prev=row}
    };
    strip([hw,-hd],[-hw,-hd],0,-1,out,Math.max(2,Math.round(w/3)));
    if(SHUT.left<0.2)strip([-hw,-hd-out],[-hw,hd],-1,0,0.4,3);if(SHUT.right<0.2)strip([hw,hd],[hw,-hd-out],1,0,0.4,3);
  }
  // washing on a line across a narrow lane, from an upper window to the house opposite
  function washing(){
    if(style===2||style===6||style===4||floors<3||fract(seed*31.7)>0.42)return;
    const s=clamp((0.3+0.4*fract(seed*12.9))*w,0.6,w-0.6),yy=GT+1.4+fract(seed*7.9)*Math.max(0,Math.min(3.2,H-GT-2.4)),[X,Z]=F(s,0),N_=L.length/LOT;let far=0;
    for(let q=2.4;q<8.5&&!far;q+=0.2){const wx=x+X*c+(Z-q)*sn,wz=z-X*sn+(Z-q)*c,ch=chunkAt(wx,wz);if(ch<0)break;const [a0,n0]=P.lotsOf[ch]||[0,0];
      for(let j=a0;j<a0+n0&&j<N_;j++){if(j===i)continue;const e=j*LOT,dx=wx-L[e],dz=wz-L[e+1],cc=Math.cos(L[e+5]),ss=Math.sin(L[e+5]);
        if(Math.abs(dx*cc-dz*ss)<L[e+3]/2&&Math.abs(dx*ss+dz*cc)<L[e+4]/2){if(y+yy<L[e+2]+L[e+6]*FLOOR-0.6)far=q;else far=-1;break}}}
    if(far<=0)return;
    const from=k.ni,sag=0.05*far,at=t=>[X,yy-sag*4*t*(1-t),Z-far*t],pts=[];for(let j=0;j<=6;j++)pts.push(at(j/6));wood([0.30,0.25,0.17]);k.tube(pts,0.011,{seg:3,caps:false});
    const cols=[[0.62,0.58,0.49],[0.60,0.55,0.45],DL.cloth[0].map(v=>v*0.9+0.05),[0.52,0.47,0.38],DL.cloth[1].map(v=>v*0.9+0.04),[0.20,0.25,0.31]];
    let t=0.12+R()*0.08;while(t<0.86){const wd=ra(0.35,0.95)/far,h=ra(0.5,1.15),a=at(t),b=at(Math.min(0.93,t+wd)),m=[X+ra(-0.05,0.05),(a[1]+b[1])/2,(a[2]+b[2])/2];cloth(pick(cols),0.05);
      const row=(d,e)=>[a,m,b].map((p,j)=>[p[0]+e*(j-1)*0.4,p[1]-d+(j===1?-0.03:0),p[2]]);k.sheet([row(0,0),row(h*0.5,0.05),row(h,ra(-0.08,0.08))],{wind:(u,v)=>0.07*v});t+=wd+ra(0.03,0.12)}
    k.fine.push(from,k.ni);
  }
  function balcony(s0,s1,f,b0,b1){
    if(byBoard(s0,s1)&&f*FLOOR<GT+2)return;
    rails.push([s0,s1,f]);
    if(store&&f*FLOOR<GT+1)return;   // nothing hangs low over a store's sign
    const yy=f*FLOOR+0.08,out=style===2?0.95:0.8;
    // tall doors onto it, over the window
    for(let b=b0;b<b1;b++){const sc=(b+0.5)*bw,hw2=Math.min(0.62,bw*0.24+0.06);trim();fb(sc-hw2-0.12,yy,0,sc+hw2+0.12,yy+2.72,0.045,'wentb');paint(paintCol);panel(sc-hw2,sc+hw2,yy+0.08,yy+2.6,0.052);
      k.mat(MAT.GLASS,{y:fract(seed*7+b*0.37+f*0.61)<0.3?0.8:0,color:[0.05,0.06,0.08],seed});for(const q of [-1,1])panel(sc+q*hw2*0.5-hw2*0.36,sc+q*hw2*0.5+hw2*0.36,yy+0.95,yy+2.45,0.058)}
    trim();fb(s0,yy-0.14,0,s1,yy+0.02,out);for(const s of [s0+0.2,s1-0.2]){fb(s-0.09,yy-0.36,0,s+0.09,yy-0.14,out*0.55,'wenb');fb(s-0.09,yy-0.56,0,s+0.09,yy-0.36,out*0.25,'wenb')}
    const iron=style!==2&&style!==6;
    if(iron){paint(IRON);const sp=detail>1?0.15:detail?0.24:0.45,n=Math.max(2,Math.round((s1-s0)/sp));
      const from=k.ni;for(let j=0;j<=n;j++){const s=s0+0.03+(s1-s0-0.06)*j/n;fb(s-0.012,yy,out-0.05,s+0.012,yy+0.95,out-0.026,'wen')}
      for(const e of [s0+0.03,s1-0.03])for(let q=0.2;q<out-0.1;q+=sp*1.3)fb(e-0.012,yy,q,e+0.012,yy+0.95,q+0.024,'wen');
      if(k.ni>from)k.fine.push(from,k.ni);
      fb(s0,yy+0.93,out-0.07,s1,yy+0.99,out);fb(s0,yy+0.93,0,s0+0.06,yy+0.99,out-0.07);fb(s1-0.06,yy+0.93,0,s1,yy+0.99,out-0.07);
    }else{trim();const n=Math.max(2,Math.round((s1-s0)/(detail>1?0.3:0.55)));for(let j=0;j<=n;j++){const s=s0+0.08+(s1-s0-0.16)*j/n;fb(s-0.05,yy,out-0.14,s+0.05,yy+0.82,out-0.05,'wens')}fb(s0,yy+0.82,out-0.18,s1,yy+0.96,out+0.02);fb(s0,yy+0.82,0,s0+0.14,yy+0.96,out-0.18);fb(s1-0.14,yy+0.82,0,s1,yy+0.96,out-0.18)}
    if(detail>0){if(chance(0.7))flowers(s0+0.3,yy+0.3,out-0.28,0.25,0.3);if(chance(0.45))flowers(s1-0.3,yy+0.3,out-0.28,0.25,0.3);
      if(chance(0.3)){cloth(pick(CLOTHS),0.06);panel(s0+0.1,s0+0.1+ra(0.5,1.1),yy+0.3,yy+0.98,out+0.03)}}
  }
  function hoist(){
    const s=w*0.5;if(floors<2)return;const yy=H-0.45;
    paint(IRON);fb(s-0.8,yy-2.75,0,s+0.8,yy-0.55,0.03,'wentb');wood([0.20,0.12,0.06]);panel(s-0.68,s-0.02,yy-2.65,yy-0.65,0.045);panel(s+0.02,s+0.68,yy-2.65,yy-0.65,0.045,0.7);
    wood();fb(s-0.1,yy,0,s+0.1,yy+0.22,1.5);k.tube([[hw-s,yy-1.1,-hd-0.05],[hw-s,yy,-hd-0.95]],0.07,{seg:4});paint(IRON);const [X,Z]=F(s,1.3);k.cyl(X,yy-0.2,Z,0.14,0.14,0.12,6);
    const low=ra(3.2,Math.max(3.3,yy-1.6));wood([0.42,0.32,0.17]);k.tube([[X,yy-0.15,Z],[X,low+0.55,Z]],0.016,{seg:4,caps:false});if(chance(0.6)){k.push({x:X,y:low,z:Z,yaw:ra(0,1)});wood([0.3,0.2,0.1]);k.box(-0.3,0,-0.3,0.3,0.55,0.3);k.pop()}
  }
  function portico(){
    const sc=(door+0.5)*bw,half=Math.min(w*0.42,Math.max(bw*0.5+1.4,w*0.26)),g=gAt[Math.max(0,door)],top=Math.min(H-0.9,g+(floors>2?6.6:4.2)),n=half>3.5?6:4,r=0.26,out=0.95;
    k.mat(MAT.MARBLE,{color:PALETTE.marble[2],seed});
    for(let j=0;j<n;j++){const s=sc-half+2*half*j/(n-1);if(Math.abs(s-sc)<1.2)continue;const [X,Z]=F(s,out-0.3),h=top-g-0.5;
      fb(s-r*1.5,g-0.8,out-0.3-r*1.5,s+r*1.5,g+0.3,out-0.3+r*1.5);
      k.lathe([[r*1.3,0.3],[r*1.34,0.42],[r,0.52],[r*0.97,h*0.4],[r*0.82,h-0.4],[r*0.86,h-0.3],[r*0.82,h-0.26],[r*1.02,h-0.14],[r*1.45,h-0.02]],detail>1?12:7,{x:X,y:g,z:Z});
      fb(s-r*1.5,g+h-0.04,out-0.3-r*1.5,s+r*1.5,g+h+0.12,out-0.3+r*1.5);}
    fb(sc-half-0.45,top-0.38,0,sc+half+0.45,top+0.12,out+0.05);k.mat(MAT.MARBLE,{color:PALETTE.marble[0],seed});fb(sc-half-0.6,top+0.12,0,sc+half+0.6,top+0.34,out+0.22);
    // pediment
    const h=Math.min(1.5,half*0.34),A=[hw-(sc-half-0.5),top+0.34,-hd-out],B=[hw-(sc+half+0.5),top+0.34,-hd-out],C=[hw-sc,top+0.34+h,-hd-out];
    k.tri(A,B,C);const back=p=>[p[0],p[1],-hd];k.mat(MAT.LEAD,{color:PALETTE.lead[0],seed});k.quad(A,C,back(C),back(A));k.quad(C,B,back(B),back(C));
    k.mat(MAT.MARBLE,{color:PALETTE.marble[2],seed});for(const [p,q] of [[A,C],[C,B]])k.tube([[p[0],p[1]+0.04,p[2]-0.02],[q[0],q[1]+0.04,q[2]-0.02]],0.09,{seg:4});
    k.mat(MAT.GADINIUM,{seed});k.sphere(hw-sc,top+0.34+h*0.42,-hd-out,0.3,0.3,0.08,{seg:8,rings:5});
  }
  function loggiaHood(){   // villas: a tiled porch on stone posts
    if(floors<2)return;const g=gMax,yy=g+3.0;if(yy>H-1.2)return;
    k.mat(MAT.TILE,{color:look.roof.color,seed});const A=[hw+0.1,yy+0.75,-hd],B=[-hw-0.1,yy+0.75,-hd],C=[-hw-0.1,yy,-hd-1.35],D=[hw+0.1,yy,-hd-1.35];
    k.quad(A,B,C,D,{uv:[[0,1.6],[w,1.6],[w,0],[0,0]]});wood();k.quad(D,C,B,A);fb(-0.1,yy-0.16,1.2,w+0.1,yy+0.01,1.34);
    trim();for(let b=0;b<=nb;b++){const s=clamp(b*bw,0.16,w-0.16);if(Math.abs(s-(door+0.5)*bw)<bw*0.6)continue;const [X,Z]=F(s,1.18);k.lathe([[0.19,0],[0.19,0.3],[0.12,0.38],[0.1,yy-0.16-g-0.18],[0.19,yy-0.16-g]],detail>1?9:6,{x:X,y:g,z:Z});fb(s-0.2,g-1.2,1.0,s+0.2,g+0.02,1.36)}
  }
  function eaves(){
    if(style===6){band(H-0.45,0.45,0.28,1);if(detail>0)for(let s=0.2;s<w;s+=0.55)fb(s,H-0.72,0,s+0.2,H-0.45,0.2,'wenb');return}
    if(roof.flat){band(H-0.22,0.22,0.16,style===3?0.7:1);if((style===2||style===4)&&detail>0)for(let s=0.25;s<w-0.3;s+=detail>1?0.55:1.1)fb(s,H-0.42,0,s+0.2,H-0.22,0.13,'wenb');return}
    if(style===2||style===5){band(H-0.3,0.3,0.2,1);return}
    // rafter ends under the tiles
    if(detail>0&&(style===3||fract(seed*2.3)<0.55)){const from=k.ni;wood();const sp=detail>1?0.62:1.2;
      if(!roof.turn||roof.hip)for(let s=0.3;s<w-0.2;s+=sp){fb(s-0.06,H-0.2,0,s+0.06,H-0.06,0.34,'wenb');k.box(hw-s-0.06,H-0.2,hd,hw-s+0.06,H-0.06,hd+0.34,{faces:'wesb'})}
      if(roof.turn||roof.hip)for(let t=0.3;t<d-0.2;t+=sp){k.box(hw,H-0.2,-hd+t-0.06,hw+0.34,H-0.06,-hd+t+0.06,{faces:'nseb'});k.box(-hw-0.34,H-0.2,-hd+t-0.06,-hw,H-0.06,-hd+t+0.06,{faces:'nswb'})}
      if(k.ni>from)k.mid.push(from,k.ni);
    }else band(H-0.2,0.2,0.12,style===3?0.7:1);
  }
  function pitched(){
    k.mat(MAT.TILE,{color:look.roof.color,seed});
    if(roof.hip)k.hip(-hw,-hd-J,hw,hd,H,roof.h,{over:0.45,ridge:false});else k.gable(-hw,-hd-J,hw,hd,H,roof.h,{over:0.45,ridge:false,axis:roof.turn?'z':'x',end:{id:look.wall.id,color:look.wall.color}});
    // ridge and hip caps
    const rw=roof.turn?d:w,rd=roof.turn?w:d,ins=roof.hip?Math.min(rd/2,rw*0.45):-0.26,len=rw/2-ins,T=(px,py,pz)=>roof.turn?[pz,py,-px]:[px,py,pz];
    k.mat(MAT.TILE,{color:look.roof.color.map(v=>v*0.8),seed});
    if(len>0.1)k.tube([T(-len,H+roof.h+0.1,0),T(len,H+roof.h+0.1,0)],0.13,{seg:5});
    if(roof.hip)for(const sx of [-1,1])for(const sz of [-1,1])k.tube([T(sx*(rw/2+0.45),H+0.02-0.45*roof.h/(rd/2)+0.14,sz*(rd/2+0.45)),T(sx*len,H+roof.h+0.1,0)],0.11,{seg:5,caps:false});
    chimneyAt(CHIM[0],CHIM[1],H,H+roof.h+0.85);if(chance(0.45))chimneyAt(-ra(0.18,0.32),-ra(0.1,0.25),H,H+roof.h*0.8+0.5,0.25);
    // dormers on the slope that faces the street
    if(!roof.turn&&roof.h>2&&fract(seed*14.7)<0.35&&style!==3){
      const n=Math.max(1,Math.floor(w/6)),zf=-hd*0.55,base=H+roof.h*0.45;
      for(let j=0;j<n;j++){const X=hw-(j+0.5)*w/n;wallMat();k.box(X-0.55,base-0.5,zf-0.25,X+0.55,base+0.85,zf+1.2,{faces:'we'});k.wall(X+0.55,zf-0.25,X-0.55,zf-0.25,base-0.3,base+0.85);
        paint(paintCol);k.wall(X+0.36,zf-0.27,X-0.36,zf-0.27,base-0.02,base+0.72);k.mat(MAT.GLASS,{y:chance(0.3)?0.8:0,color:[0.05,0.06,0.08],seed});k.wall(X+0.26,zf-0.29,X-0.26,zf-0.29,base+0.07,base+0.63);
        k.mat(MAT.TILE,{color:look.roof.color,seed});k.gable(X-0.55,zf-0.25,X+0.55,zf+1.45,base+0.85,0.45,{over:0.16,axis:'z',ridge:false,end:{id:look.wall.id,color:look.wall.color}})}
    }
    if(style===3&&detail>0)for(let j=0;j<2;j++)if(chance(0.6)){   // patched roof: boards and stones laid on
      const u=ra(-0.3,0.2),v=ra(0.55,0.85),sz=chance(0.5)?1:-1,pw=ra(1,2.2),Y=q=>H+roof.h*(1-q)+0.2;
      if(chance(0.5))wood([0.2,0.14,0.08]);else cloth([0.30,0.24,0.16]);const A=T(u*rw,Y(v),sz*v*rd/2),B=T(u*rw+pw,Y(v),sz*v*rd/2),C=T(u*rw+pw,Y(v-0.3),sz*(v-0.3)*rd/2),D=T(u*rw,Y(v-0.3),sz*(v-0.3)*rd/2);
      if((sz<0)!==false)k.quad(B,A,D,C);if(sz>0)k.quad(A,B,C,D)}
  }
  function flatTop(){
    const stone={id:MAT.STONE,color:style===2?PALETTE.marble[0]:TRIM};
    const balus=(style===2||style===5&&chance(0.5))&&detail>0;
    wallMat();k.flatRoof(-hw,-hd-J,hw,hd,H,{parapet:balus?0.22:0.95,coping:stone});
    if(balus){trim();const sp=detail>1?0.42:0.8,Y=H+0.34;
      for(const [ax,az,bx,bz] of [[-hw,-hd,hw,-hd],[hw,-hd,hw,hd],[hw,hd,-hw,hd],[-hw,hd,-hw,-hd]]){const len=Math.hypot(bx-ax,bz-az),ux=(bx-ax)/len,uz=(bz-az)/len,ix=-uz*0.15,iz=ux*0.15;
        for(let s=0.3;s<len;s+=sp){const X=ax+ux*s+ix,Z=az+uz*s+iz;k.box(X-0.07,Y,Z-0.07,X+0.07,Y+0.62,Z+0.07,{faces:'wens'})}
        k.box(Math.min(ax,bx)+Math.min(0,2*ix),Y+0.62,Math.min(az,bz)+Math.min(0,2*iz),Math.max(ax,bx)+Math.max(0,2*ix),Y+0.76,Math.max(az,bz)+Math.max(0,2*iz))}}
    // what people do with a roof
    const T=H+0.04,from=k.ni;
    if(style!==4&&style!==6&&w>7&&d>7&&chance(0.55)){   // a pergola with vine or cloth
      const pw=ra(2.6,Math.min(6,w-2)),pd=ra(2.4,Math.min(4.5,d-2)),px=ra(-hw+0.6,hw-0.6-pw),pz=-hd+0.7,cl=chance(0.4);
      wood();for(const [a,b] of [[0,0],[pw,0],[0,pd],[pw,pd]])k.box(px+a-0.08,T,pz+b-0.08,px+a+0.08,T+2.5,pz+b+0.08,{faces:'wens'});
      for(const b of [0,pd])k.box(px-0.25,T+2.4,pz+b-0.07,px+pw+0.25,T+2.56,pz+b+0.07);for(let a=0;a<=pw;a+=0.55)k.box(px+a-0.04,T+2.56,pz-0.3,px+a+0.04,T+2.66,pz+pd+0.3);
      if(cl){cloth(pick(CLOTHS),0.05);const rows=[0,0.5,1].map(q=>[[px,T+2.7-(q===0.5?0.12:0),pz+pd*q],[px+pw*0.5,T+2.72-(q===0.5?0.2:0),pz+pd*q],[px+pw,T+2.7-(q===0.5?0.12:0),pz+pd*q]]);k.sheet(rows,{wind:0.04})}
      else{const col=pick(LEAF);for(let j=0;j<(detail>1?9:5);j++)leaves(px+ra(0,pw),T+2.72,pz+ra(0,pd),0.8,0.2,0.8,detail>1?22:9,0.16,col);leaves(px,T+1.4,pz,0.25,1.2,0.25,detail>1?24:10,0.13,col)}
    }
    if(chance(0.5)&&w>6&&d>6){   // the stair's little house
      const bx=hw-2.6,bz=hd-2.8;wallMat();k.box(bx,T,bz,bx+2,T+2.2,bz+2.2,{faces:'wens'});trim(0.9);k.box(bx-0.12,T+2.2,bz-0.12,bx+2.12,T+2.36,bz+2.32);wood();k.wall(bx+1.45,bz-0.02,bx+0.55,bz-0.02,T,T+1.85);
    }
    if(detail>0)for(let j=ra(0,4)|0;j>0;j--){const px=ra(-hw+0.8,hw-0.8),pz=ra(-hd+0.8,hd-0.8);if(chance(0.5)){k.mat(MAT.TILE,{color:[0.42,0.16,0.07],seed});k.lathe([[0.2,0],[0.34,0.35],[0.14,0.7],[0.18,0.8]],7,{x:px,y:T,z:pz})}else{leaves(px,T+0.6,pz,0.45,0.45,0.45,detail>1?26:10,0.12,pick(LEAF));k.mat(MAT.TILE,{color:[0.42,0.16,0.07],seed});k.cyl(px,T,pz,0.22,0.3,0.35,7)}}
    if(k.ni>from)k.mid.push(from,k.ni);
    if(style!==6&&chance(0.7))chimneyAt(CHIM[0],CHIM[1],H,H+ra(1.3,1.9));
  }
  function crown(){   // as the far template: a drum with arched lights, a lead spire, a gadinium point
    const a=w*0.3,b=d*0.3,Y=H+0.06;
    wallMat();k.win({bay:Math.max(1.6,a*0.66),floor:3.6,wall:3.6,kind:3});k.box(-a,Y,-b,a,Y+3.6,b,{faces:'wens'});k.win(null);
    trim();k.box(-a-0.3,Y+3.4,-b-0.3,a+0.3,Y+3.7,b+0.3);
    for(const [sx,sz] of [[-1,-1],[1,-1],[1,1],[-1,1]]){trim();k.box(sx*hw-sx*0.9-0.35,Y,sz*hd-sz*0.9-0.35,sx*hw-sx*0.9+0.35,Y+1.9,sz*hd-sz*0.9+0.35);k.mat(MAT.GADINIUM,{seed});k.cyl(sx*(hw-0.9),Y+1.9,sz*(hd-0.9),0.28,0.02,1.3,6)}
    const e=1.16,tip=[0,Y+10.5,0];k.mat(MAT.LEAD,{color:PALETTE.lead[0],seed});
    const C=[[a*e,-b*e],[-a*e,-b*e],[-a*e,b*e],[a*e,b*e]];for(let j=0;j<4;j++){const p=C[j],q=C[(j+1)%4];k.tri([p[0],Y+3.66,p[1]],[q[0],Y+3.66,q[1]],tip)}
    k.mat(MAT.GADINIUM,{seed});for(const p of C)k.tube([[p[0],Y+3.7,p[1]],tip],0.09,{seg:4,caps:false});k.lathe([[0.1,0],[0.42,0.45],[0.12,0.9],[0.28,1.2],[0.02,2.3]],8,{y:Y+10.2});
  }
}

/* ---------- a chunk's geometry, packed small and filled lot by lot ---------- */
function packer(){
  let cap=0,icap=0,n=0,ni=0,pos,nor,uv,col,mt,fc,idx,tier=new Uint8Array(65536);
  // three runs of the index: what always shows, the middling things, the small ones
  const later=()=>({a:new Uint32Array(4096),n:0,put(v){if(this.n===this.a.length){const B=new Uint32Array(this.n*2);B.set(this.a);this.a=B}this.a[this.n++]=v}}),late=[later(),later()];
  const half=THREE.DataUtils.toHalfFloat;
  const grow=(v,i)=>{
    if(v>cap){cap=Math.max(v,cap*1.5|0);const g=(A,T,s)=>{const B=new T(cap*s);if(A)B.set(A.subarray(0,n*s));return B};pos=g(pos,Float32Array,3);nor=g(nor,Int8Array,4);uv=g(uv,Float32Array,2);col=g(col,Uint16Array,4);mt=g(mt,Uint16Array,4);fc=g(fc,Uint16Array,4)}
    if(i>icap){icap=Math.max(i,icap*1.5|0);const B=new Uint32Array(icap);if(idx)B.set(idx.subarray(0,ni));idx=B}
  };
  return {
    reserve:grow,
    add(k){
      const m=k.count,[P,N,U,C,T,F]=k.A;grow(n+m,ni+k.ni);
      pos.set(P.subarray(0,m*3),n*3);uv.set(U.subarray(0,m*2),n*2);
      for(let i=0;i<m;i++){const o=(n+i)*4,a=i*3,b=i*4;
        nor[o]=N[a]*127;nor[o+1]=N[a+1]*127;nor[o+2]=N[a+2]*127;
        col[o]=half(C[a]);col[o+1]=half(C[a+1]);col[o+2]=half(C[a+2]);
        mt[o]=half(T[b]);mt[o+1]=half(T[b+1]);mt[o+2]=half(T[b+2]);mt[o+3]=half(T[b+3]);
        if(F[b]||F[b+2]){fc[o]=half(F[b]);fc[o+1]=half(F[b+1]);fc[o+2]=half(F[b+2]);fc[o+3]=half(F[b+3])}else fc[o]=fc[o+1]=fc[o+2]=fc[o+3]=0}
      const I=k.I;if(k.ni>tier.length)tier=new Uint8Array(k.ni*1.5);tier.fill(0,0,k.ni);
      for(const [t,A] of [[1,k.mid],[2,k.fine]])for(let r=0;A&&r<A.length;r+=2)tier.fill(t,A[r],A[r+1]);
      for(let i=0;i<k.ni;i++)tier[i]?late[tier[i]-1].put(I[i]+n):idx[ni++]=I[i]+n;
      n+=m;
    },
    geometry(box){
      const [A,B]=late;if(!ni&&!A.n&&!B.n)return null;
      const base=ni;grow(n,ni+A.n+B.n);idx.set(A.a.subarray(0,A.n),ni);ni+=A.n;const mid=ni;idx.set(B.a.subarray(0,B.n),ni);ni+=B.n;
      const g=new THREE.BufferGeometry(),drop=function(){this.array=null};
      const set=(name,A,size,opt)=>{const a=new THREE.BufferAttribute(A.subarray(0,n*size),size,opt===true);if(opt==='half')a.isFloat16BufferAttribute=true;a.onUpload(drop);g.setAttribute(name,a)};
      set('position',pos,3);set('normal',nor,4,true);set('uv',uv,2);set('color',col,4,'half');set('mt',mt,4,'half');set('fc',fc,4,'half');
      g.setIndex(new THREE.BufferAttribute(idx.subarray(0,ni),1).onUpload(drop));
      g.boundingBox=box;g.boundingSphere=box.getBoundingSphere(new THREE.Sphere());g.userData.tris=ni/3;g.userData.base=base;g.userData.mid=mid;g.userData.bytes=n*48+ni*4;return g;
    }
  };
}

export function createHouses({P,materials,quality='high',detail}){
  detail??={low:0,medium:1,high:2}[quality]??1;
  const L=P.lots,count=L.length/LOT;
  const levels=new THREE.DataTexture(new Uint8Array(CHUNKS*ROWS),CHUNKS,ROWS,THREE.RedFormat,THREE.UnsignedByteType);levels.needsUpdate=true;
  materials.U.uLevels.value=levels;
  const mat=materials.houses;
  const group=new THREE.Group(),nearGroup=new THREE.Group(),shadowGroup=new THREE.Group();group.name='houses';
  for(const g of [group,nearGroup,shadowGroup])g.matrixAutoUpdate=false;

  // ---- tiles: one set of instance data, drawn with the mid or the far template ----
  const bins=new Map(),crowns=[];
  for(let i=0;i<count;i++){const c=L[i*LOT+10],k=Math.floor(chunkJ(c)/TILE)*1000+Math.floor(chunkI(c)/TILE);(bins.get(k)||bins.set(k,[]).get(k)).push(i);if(L[i*LOT+7]===6)crowns.push(i)}
  const instances=list=>{
    const A=new Float32Array(list.length*4),B=new Float32Array(list.length*4),C=new Float32Array(list.length*4),box=new THREE.Box3(),p=new THREE.Vector3();
    list.forEach((i,j)=>{
      const o=i*LOT,[x,z,y,w,d,yaw,floors,style,seed]=L.subarray(o,o+9),c=L[o+10],flags=L[o+11],r=roofOf(style,seed,flags,w,d);
      A.set([x,y,z,yaw],j*4);B.set([w,d,floors,style],j*4);C.set([seed,(c%CHUNKS+0.5)/CHUNKS,((c/CHUNKS|0)+0.5)/ROWS,(flags&1)|(r.flat?2:0)|(r.hip?4:0)|16*L[o+9]],j*4);
      const R=Math.hypot(w,d)/2+2;box.expandByPoint(p.set(x-R,y-1,z-R));box.expandByPoint(p.set(x+R,y+floors*FLOOR+(style===6?14:6),z+R));
    });
    const at=a=>new THREE.InstancedBufferAttribute(a,4);return {iA:at(A),iB:at(B),iC:at(C),box,n:list.length};
  };
  const made=[];
  const tileMesh=(t,d)=>{
    const g=new THREE.InstancedBufferGeometry();for(const k in t.attributes)g.setAttribute(k,t.attributes[k]);g.setIndex(t.index);g.setAttribute('iA',d.iA);g.setAttribute('iB',d.iB);g.setAttribute('iC',d.iC);g.instanceCount=d.n;
    g.boundingBox=d.box;g.boundingSphere=d.box.getBoundingSphere(new THREE.Sphere());
    const m=new THREE.Mesh(g,mat);m.matrixAutoUpdate=false;group.add(m);made.push(g);return m;
  };
  const tpl={mid:midTemplate(),far:farTemplate(),skyline:skylineTemplate(),crown:crownTemplate(),parapet:parapetTemplate()};
  const tiles=[];
  for(const list of bins.values()){
    const c0=L[list[0]*LOT+10],out=list[0]>=(P.country?.firstLot??count);   // (out: in the country, where a house stands alone and far off is not drawn at all)
    list.sort((a,b)=>L[b*LOT+3]*L[b*LOT+4]*L[b*LOT+6]-L[a*LOT+3]*L[a*LOT+4]*L[a*LOT+6]);   // biggest first: Low drops the tail far off
    const d=instances(list),x0=WORLD.x0+Math.floor(chunkI(c0)/TILE)*TSIZE,z0=WORLD.z0+Math.floor(chunkJ(c0)/TILE)*TSIZE;
    const mid=tileMesh(tpl.mid,d),far=tileMesh(tpl.far,d);mid.visible=false;
    tiles.push({x0,z0,mid,far,n:d.n,isMid:false,list,d:0,out});
  }
  if(crowns.length)tileMesh(tpl.crown,instances(crowns));
  // far off, a square of four tiles is one draw of the far template instead of four
  const supers=[],parapets=[],vast=[],bySize=(a,b)=>L[b*LOT+3]*L[b*LOT+4]*L[b*LOT+6]-L[a*LOT+3]*L[a*LOT+4]*L[a*LOT+6];
  {const m=new Map();for(const T of tiles){if(T.out)continue;const k=Math.floor((T.x0-WORLD.x0)/(TSIZE*2)+0.01)+','+Math.floor((T.z0-WORLD.z0)/(TSIZE*2)+0.01);(m.get(k)||m.set(k,[]).get(k)).push(T)}
    for(const four of m.values()){if(four.length<2)continue;const d=instances(four.flatMap(T=>T.list).sort(bySize));
      const mesh=tileMesh(tpl.skyline,d);mesh.visible=false;supers.push({four,mesh,n:d.n,on:false})}
    // the parapets of the flat roofs, a draw for each square of four
    for(const four of m.values()){const flat=four.flatMap(T=>T.list).filter(i=>roofOf(L[i*LOT+7],L[i*LOT+8],L[i*LOT+11],L[i*LOT+3],L[i*LOT+4]).flat);if(!flat.length)continue;const mesh=tileMesh(tpl.parapet,instances(flat));mesh.visible=false;parapets.push({four,mesh})}}
  // and at the far side of the city four of those squares are one
  {const m=new Map();for(const S of supers){const T=S.four[0],k=Math.floor((T.x0-WORLD.x0)/(TSIZE*4)+0.01)+','+Math.floor((T.z0-WORLD.z0)/(TSIZE*4)+0.01);(m.get(k)||m.set(k,[]).get(k)).push(S)}
    for(const four of m.values()){if(four.length<2)continue;const d=instances(four.flatMap(S=>S.four.flatMap(T=>T.list)).sort(bySize)),mesh=tileMesh(tpl.skyline,d);mesh.visible=false;vast.push({four,mesh,n:d.n,on:false})}}
  for(const T of tiles)delete T.list;
  const midR={low:200,medium:460,high:400}[quality]??460,oneR=midR+200,thin={low:[1500,0.6],medium:[2800,0.8],high:[1200,0.68]}[quality];
  // pick each tile's template by how far its nearest edge is
  const update=eye=>{
    for(const T of tiles){
      const dx=Math.max(T.x0-eye.x,0,eye.x-T.x0-TSIZE),dz=Math.max(T.z0-eye.z,0,eye.z-T.z0-TSIZE),d=Math.hypot(dx,dz,Math.max(0,eye.y-120));
      const near=d<midR+(T.isMid?60:0);if(near!==T.isMid){T.isMid=near;T.mid.visible=near;T.far.visible=!near}
      T.far.geometry.instanceCount=!near&&d>thin[0]?Math.ceil(T.n*thin[1]):T.n;T.mid.geometry.instanceCount=T.n;T.d=d;if(T.out)T.far.visible=!near&&d<5200;
    }
    for(const S of supers){
      const d=S.d=Math.min(...S.four.map(T=>T.d)),on=d>oneR-(S.on?60:0);
      S.mesh.visible=on;if(on)S.mesh.geometry.instanceCount=d>thin[0]?Math.ceil(S.n*thin[1]):S.n;
      if(on||S.on)for(const T of S.four)T.far.visible=!on&&!T.isMid;S.on=on;
    }
    for(const V of vast){V.on=Math.min(...V.four.map(S=>S.d))>thin[0]-(V.on?60:0);V.mesh.visible=V.on;if(V.on){V.mesh.geometry.instanceCount=Math.ceil(V.n*thin[1]);for(const S of V.four)S.mesh.visible=false}}
    for(const S of parapets)S.mesh.visible=S.four.some(T=>T.isMid);
  };

  const storeOf=new Map((P.stores||[]).map(s=>[s.lot,s]));
  // ---- what holds the hillside: by chunk ----
  const land=new Map();
  {const file=it=>{const c=chunkAt(it.x,it.z);if(c>=0)(land.get(c)||land.set(c,[]).get(c)).push(it)};
    for(const q of P.walls||[])file(q);for(const q of P.stairs||[])file({...q,rise:q.y1-q.y0});for(const q of P.links||[])file(q)}
  // ---- near chunks ----
  // a chunk comes in up to four quarters, each with its own bounds (out of sight is out of the draw) and its own distance
  function*near(chunk){
    const [start,n]=P.lotsOf[chunk]||[0,0];if(!n&&!land.has(chunk))return null;
    const mx=chunkX(chunk)+0.5*CHUNK,mz=chunkZ(chunk)+0.5*CHUNK,whole=new THREE.Box3(),p=new THREE.Vector3();
    const est=Math.ceil(Math.max(n,4)/4)*[1400,2400,3400][detail],Q4=[0,1,2,3].map(()=>({pk:null,box:new THREE.Box3()}));
    const kit=new Kit();kit._grow(16384);kit._growI(32768);
    for(let i=start;i<start+n;i++){
      const o=i*LOT,q=Q4[(L[o]<mx?0:1)+(L[o+1]<mz?0:2)];
      if(!q.pk){q.pk=packer();q.pk.reserve(est,est*2);yield}
      kit.reset();yield* emitLot(kit,P,i,detail,L[o+11]&FLAG.store?storeOf.get(i):null,homeOf(P,i));q.pk.add(kit);
      const R=Math.hypot(L[o+3],L[o+4])/2+2;
      for(const box of [q.box,whole]){box.expandByPoint(p.set(L[o]-R,L[o+2]-1,L[o+1]-R));box.expandByPoint(p.set(L[o]+R,L[o+2]+L[o+6]*FLOOR+(L[o+7]===6?14:7),L[o+1]+R))}
      yield;
    }
    {let q=0;for(const it of land.get(chunk)||[]){
      const t=Q4[(it.x<mx?0:1)+(it.z<mz?0:2)];if(!t.pk){t.pk=packer();t.pk.reserve(est,est*2)}
      kit.reset();kit.fine=[];kit.mid=[];if(it.kind&&it.look)link(kit,it);else if(it.rise===undefined)terrace(kit,it);else flight(kit,it,P.heightAt,P.deckAt);t.pk.add(kit);
      const R=Math.hypot(it.w,it.d)/2+1;for(const box of [t.box,whole]){box.expandByPoint(p.set(it.x-R,it.y0-4,it.z-R));box.expandByPoint(p.set(it.x+R,it.y1+1,it.z+R))}
      if(++q%2===0)yield}}
    // the untrodden ground between the houses: all of it small things, drawn within a street or two
    if(n){const x0=chunkX(chunk),z0=chunkZ(chunk),S=P.solidsOf?.(chunk)||[];
      const free=(x,z)=>{for(const s of S){const dx=x-s.x,dz=z-s.z;if(s.r!==undefined){if(dx*dx+dz*dz<(s.r+0.25)**2)return false;continue}const c=Math.cos(s.yaw),t=Math.sin(s.yaw);if(Math.abs(dx*c-dz*t)<s.w/2+0.2&&Math.abs(dx*t+dz*c)<s.d/2+0.2)return false}return P.deckAt(x,z)===null};
      for(const half of [0,1])for(const side of [0,1]){const q=Q4[side+half*2];if(!q.pk)continue;kit.reset();kit.fine=[];kit.mid=[];
        for(const _ of verge(kit,P,{x0:x0+side*CHUNK/2,z0:z0+half*CHUNK/2,size:CHUNK/2,detail,free}))yield;
        if(kit.ni){kit.fine=[0,kit.ni];q.pk.add(kit);q.box.expandByPoint(p.set(x0+side*CHUNK/2,q.box.min.y,z0+half*CHUNK/2));q.box.expandByPoint(p.set(x0+(side+1)*CHUNK/2,q.box.max.y,z0+(half+1)*CHUNK/2));whole.union(q.box);yield}}}
    const parts=[];for(const q of Q4){const g=q.pk?.geometry(q.box);if(g){parts.push(g);yield}}
    return {parts,proxy:proxy(start,n,whole),dispose(){for(const g of parts)g.dispose();this.proxy.dispose()}};
  }
  // what the wider shadow maps are drawn from: each lot as a block and its roof, a little inside the real walls
  function proxy(start,n,box){
    const pos=[],idx=[];
    for(let i=start;i<start+n;i++){
      const o=i*LOT,c=Math.cos(L[o+5]),sn=Math.sin(L[o+5]),w=L[o+3]/2-0.18,d=L[o+4]/2-0.18,y=L[o+2],h=y+L[o+6]*FLOOR-0.12,along=w>=d,roof=roofOf(L[o+7],L[o+8],L[o+11],L[o+3],L[o+4]),flat=roof.flat,rh=flat?0:roof.h-0.2,b=pos.length/3,
        ins=roof.hip?Math.min(Math.min(w,d),Math.max(w,d)*0.9)+0.1:0;   // (a hipped end slopes in, or it would lie in its own shadow)
      const v=(x,yy,z)=>pos.push(L[o]+x*c+z*sn,yy,L[o+1]-x*sn+z*c),q=(a,e,f,g)=>idx.push(b+a,b+e,b+f,b+a,b+f,b+g);
      for(const yy of [y-0.5,h]){v(-w,yy,-d);v(w,yy,-d);v(w,yy,d);v(-w,yy,d)}
      for(let k=0;k<4;k++)q(k,(k+1)%4,(k+1)%4+4,k+4);
      if(flat){q(4,5,6,7);continue}
      const ox=w+0.35,oz=d+0.35;v(-ox,h,-oz);v(ox,h,-oz);v(ox,h,oz);v(-ox,h,oz);   // 8..11: the eaves
      if(along){v(ins-w,h+rh,0);v(w-ins,h+rh,0);q(8,9,13,12);q(10,11,12,13);idx.push(b+8,b+12,b+11,b+9,b+10,b+13)}
      else{v(0,h+rh,ins-d);v(0,h+rh,d-ins);q(9,10,13,12);q(11,8,12,13);idx.push(b+8,b+9,b+12,b+10,b+11,b+13)}
    }
    const g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.Float32BufferAttribute(pos,3));g.setIndex(idx);g.boundingBox=box.clone();g.boundingSphere=box.getBoundingSphere(new THREE.Sphere());return g;
  }
  const shown=new Map();
  // the shadow of a house reads the same buffers, but leaves the small things out sooner than the picture does
  const shadeOf=g=>{const q=new THREE.BufferGeometry();q.setAttribute('position',g.attributes.position);for(const n of ['uv','color','normal','mt','fc'])q.setAttribute(n,g.attributes[n]);q.setIndex(g.index);q.boundingBox=g.boundingBox;q.boundingSphere=g.boundingSphere;return g.userData.shade=q};
  const setLevel=(chunk,level)=>{if(levels.image.data[chunk]!==level){levels.image.data[chunk]=level;levels.needsUpdate=true}};
  const show=(chunk,made)=>{
    if(!made||shown.has(chunk))return;const meshes=[],shade=[];
    for(const g of made.parts){const m=new THREE.Mesh(g,materials.solid),s=new THREE.Mesh(shadeOf(g),materials.shadow);s.layers.set(2);nearGroup.add(m);shade.push(s);meshes.push(m)}
    const x=new THREE.Mesh(made.proxy,materials.shadow);x.layers.set(1);shade.push(x);   // the whole house in the nearest shadow map only, the block of it in the wider ones (world.js)
    for(const q of [...meshes,...shade]){q.matrixAutoUpdate=false}shadowGroup.add(...shade);shown.set(chunk,{meshes,shade,made});
  };
  const hide=chunk=>{const e=shown.get(chunk);if(!e)return;nearGroup.remove(...e.meshes);shadowGroup.remove(...e.shade);shown.delete(chunk)};
  // the small things of a quarter are drawn only within a street or two, the middling ones a few streets farther
  const fineR={low:30,medium:32,high:33}[quality]??32,midR_={low:85,medium:92,high:96}[quality]??115;
  const trim=eye=>{for(const e of shown.values())for(const m of e.meshes){const u=m.geometry.userData,d=m.geometry.boundingBox.distanceToPoint(eye),t=d<fineR+(u.tier===2?6:0)?2:d<midR_+(u.tier>=1?8:0)?1:0;if(t!==u.tier){u.tier=t;m.geometry.setDrawRange(0,t===2?Infinity:t?u.mid:u.base)}
    const s=d<6?2:d<24?1:0;if(u.shade&&s!==u.cast){u.cast=s;u.shade.setDrawRange(0,s===2?Infinity:s?u.mid:u.base)}}};
  return {
    group,nearGroup,shadowGroup,levels,near,show,hide,setLevel,update:eye=>{update(eye);trim(eye)},tiles,detail,
    has:chunk=>land.has(chunk)||(P.lotsOf[chunk]||[0,0])[1]>0,
    // what createStream needs, ready made
    hooks:{has:chunk=>land.has(chunk)||(P.lotsOf[chunk]||[0,0])[1]>0,build:near,show,hide,dispose:made=>made?.dispose(),setLevel},
    addTo(scene,shadowScene){scene.add(group,nearGroup);shadowScene.add(shadowGroup)},
    dispose(){for(const c of [...shown.keys()]){const {made}=shown.get(c);hide(c);made.dispose()}for(const g of made)g.dispose();for(const k in tpl)tpl[k].dispose();levels.dispose();group.removeFromParent();nearGroup.removeFromParent();shadowGroup.removeFromParent()},
  };
}
