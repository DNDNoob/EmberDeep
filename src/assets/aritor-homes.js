// The insides of Aritor's ordinary houses (floor plans: src/aritor/homes.js), and the two leaves of a house door.
//   yield* homeModel(day,night,home)  room, windows, furniture into kit `day`; whoever sleeps there at night into kit `night`
//   doorLeaf(home,side) -> geometry   one leaf, hinged at its origin (side -1 the low-x jamb, 1 the high), y from the floor
// Indoor faces carry mt.w = 2*room + shade, as the stores do.
import {Kit,MAT} from './aritor-kit.js';
import {brush,ware,barrel,tankard,WOODS,IRON} from './aritor-interiors.js';
import {homePlan,T} from '../aritor/homes.js';
import {lotLook,DISTRICT_LOOK} from '../aritor/material.js';
import {mulberry32} from '../lib/rng.js';
import {clamp,TAU} from '../lib/math.js';

const CREAM=[0.70,0.62,0.45],RED=[0.40,0.035,0.035],BLUE=[0.05,0.09,0.30],GOLD=[0.66,0.42,0.08],GREEN=[0.06,0.19,0.09],PURPLE=[0.16,0.04,0.20],STRAW=[0.55,0.38,0.10];
const CLOTHS=[RED,BLUE,GOLD,GREEN,PURPLE,CREAM,[0.36,0.12,0.05],[0.07,0.20,0.25]];
const WASH={oneroom:[[0.42,0.30,0.18],[0.36,0.27,0.19],[0.46,0.36,0.22]],other:[[0.68,0.57,0.39],[0.64,0.43,0.22],[0.44,0.52,0.34],[0.60,0.36,0.27],[0.40,0.47,0.56],[0.74,0.68,0.54],[0.55,0.29,0.14]]};

export function doorLeaf(h,side){
  const f=h.front,frac=v=>v-Math.floor(v),dark=h.style===4||frac(h.seed*5.1)<0.45,col=dark?[0.17,0.10,0.05]:DISTRICT_LOOK[h.district].paint[frac(h.seed*17.3)*2|0];
  const k=new Kit(),w=h.open/2,x0=side<0?0:-w,x1=side<0?w:0,H=f.oh-0.02;
  k.mat(dark?MAT.TIMBER:MAT.PAINT,{color:col,seed:h.seed});k.box(x0+0.008,0,0,x1-0.008,H,0.06);
  k.mat(MAT.PAINT,{color:IRON,seed:h.seed});for(const y of [0.45,H-0.75]){k.box(x0+0.02,y,-0.022,x1-0.02,y+0.07,0);k.box(x0+0.02,y,0.06,x1-0.02,y+0.07,0.075)}
  k.mat(MAT.PAINT,{color:[0.34,0.22,0.06],seed:h.seed});const kx=side<0?x1-0.09:x0+0.09;k.box(kx-0.022,1.05,-0.05,kx+0.022,1.1,0.09);
  return k.build();
}

export function*homeModel(k,night,h){
  const p=homePlan(h),s={seed:h.seed,x:h.x,z:h.z},B=brush(k,s,true),R=mulberry32(((h.seed*4294967296)>>>0)^0xf0012),pick=A=>A[R()*A.length|0],ra=(a,b)=>a+(b-a)*R();
  const {x0,x1,z0,z1,C,cx,width,depth,part,windows,name}=p,doorX=h.doorX,open=h.open,oh=h.oh;
  const rough=name==='oneroom'||name==='warehouse'||name==='stable'||name==='tenement',grand=name==='noble';
  const lot=lotLook(h.style,h.seed,h.district),wash=grand?pick([[0.72,0.68,0.58],[0.66,0.54,0.40]]):name==='warehouse'||name==='stable'?lot.wall.color:pick(WASH[name==='oneroom'?'oneroom':'other']);
  const wood=pick(WOODS),top=pick(WOODS),beam=WOODS[2],dado=pick(rough?WOODS:[WOODS[0],WOODS[4],[0.10,0.16,0.14],[0.22,0.07,0.04]]),cloth=pick(CLOTHS),cloth2=pick(CLOTHS);
  const win=name==='warehouse'||name==='stable'?MAT.STONE:MAT.PLASTER;
  k.push({x:h.x,y:h.floorY,z:h.z,yaw:h.yaw});

  // ---- floor: boards or flags, paler where the windows and the door let the day in ----
  {const kind=p.floor,sx=kind==='boards'?0.3:kind==='earth'?0.55:0.9,sz=kind==='boards'?1.5:kind==='earth'?0.55:0.9;
    const base=kind==='boards'?pick([[0.20,0.11,0.05],[0.28,0.16,0.07],[0.14,0.08,0.04]]):kind==='earth'?[0.17,0.11,0.06]:kind==='marble'?[0.62,0.59,0.54]:[0.26,0.23,0.19];
    const day=(x,z)=>{let v=0;for(const w of windows)v=Math.max(v,1-Math.hypot((x-w.x)*1.3,(z-z0-0.9)*0.8)/1.9);return Math.max(v,1-Math.hypot(x-doorX,(z-z0)*0.7)/2.2,0)};
    for(let x=x0,i=0;x<x1-0.01;x+=sx,i++){const xb=Math.min(x1,x+sx);
      for(let z=z0-(kind==='boards'?(i%3)*0.5:0),j=0;z<z1-0.01;z+=sz,j++){const za=Math.max(z0,z),zb=Math.min(z1,z+sz);if(zb-za<0.02)continue;
        const v=(kind==='earth'?ra(0.9,1.08):ra(0.84,1.14))*(kind==='marble'&&(i+j)%2?0.42:1);
        B.m(kind==='boards'?MAT.TIMBER:kind==='marble'?MAT.MARBLE:kind==='earth'?MAT.PAINT:MAT.STONE,base.map(c=>c*v),0,0.45+0.54*day((x+xb)/2,(za+zb)/2));
        k.quad([x,0,zb],[xb,0,zb],[xb,0,za],[x,0,za]);}}
    // the threshold under the door
    B.m(MAT.STONE,[0.34,0.29,0.22],0,0.9);k.quad([doorX-open/2,0.004,z0],[doorX+open/2,0.004,z0],[doorX+open/2,0.004,-h.d/2],[doorX-open/2,0.004,-h.d/2]);
  }
  yield;
  // ---- walls ----
  const face=(ax,az,bx,bz,y0=0,y1=C,shade=0.62)=>{
    if(Math.hypot(bx-ax,bz-az)<0.02||y1-y0<0.02)return;
    B.m(win,wash,0,shade);k.wall(ax,az,bx,bz,y0,y1,0,y0);
    // a wainscot, or in a bare room a band of dirt
    if(y0<0.05){const L=Math.hypot(bx-ax,bz-az),nx=-(bz-az)/L*0.012,nz=(bx-ax)/L*0.012,H=Math.min(y1,rough?0.35:0.95);
      B.m(rough?MAT.PLASTER:MAT.TIMBER,rough?wash.map(c=>c*0.55):dado,0,shade*0.9);k.wall(ax+nx,az+nz,bx+nx,bz+nz,0,H);
      if(!rough){B.wood(beam,0.6);k.tube([[ax+nx*2,H,az+nz*2],[bx+nx*2,H,bz+nz*2]],0.028,{seg:4,caps:false})}}
  };
  const dl=doorX-open/2,dr=doorX+open/2;
  // the front: either side of the door, under, over and between the windows
  {const holes=[{a:dl,b:dr,y0:0,y1:oh},...windows.map(w=>({a:w.x-w.half,b:w.x+w.half,y0:w.y0,y1:w.y1}))].sort((a,b)=>a.a-b.a);
    let x=x0;for(const o of holes){const a=Math.max(x,o.a);face(x,z0,a,z0,0,C,0.5);face(a,z0,o.b,z0,0,o.y0,0.5);face(a,z0,o.b,z0,o.y1,C,0.5);x=Math.max(x,o.b)}face(x,z0,x1,z0,0,C,0.5);
    // the depth of the doorway
    B.m(MAT.PLASTER,wash,0,0.7);const zo=-h.d/2+0.26;k.quad([dl,0,zo],[dl,0,z0],[dl,oh,z0],[dl,oh,zo]);k.quad([dr,0,z0],[dr,0,zo],[dr,oh,zo],[dr,oh,z0]);k.quad([dl,oh,zo],[dl,oh,z0],[dr,oh,z0],[dr,oh,zo]);
    B.wood(beam,0.6).box(dl-0.09,0,z0,dl,oh,z0+0.05).box(dr,0,z0,dr+0.09,oh,z0+0.05).box(dl-0.16,oh,z0,dr+0.16,oh+0.13,z0+0.07);
  }
  for(const w of windows){
    const a=w.x-w.half,b=w.x+w.half,{y0,y1}=w,zg=z0-0.16;
    B.m(MAT.GLASS,[0.05,0.06,0.08],-1,0.99);k.wall(a,zg,b,zg,y0,y1);
    B.m(MAT.PLASTER,wash,0,0.95);k.quad([a,y0,zg],[a,y0,z0],[a,y1,z0],[a,y1,zg]);k.quad([b,y0,z0],[b,y0,zg],[b,y1,zg],[b,y1,z0]);k.quad([a,y1,zg],[a,y1,z0],[b,y1,z0],[b,y1,zg]);
    B.wood(WOODS[3],0.9).box(a-0.08,y0-0.07,z0-0.16,b+0.08,y0,z0+0.09);
    B.wood(beam,0.55);const n=w.shop?Math.max(2,Math.round((b-a)/0.55)):2;for(let i=1;i<n;i++){const x=a+(b-a)*i/n;B.box(x-0.022,y0,zg,x+0.022,y1,zg+0.04)}
    B.box(a,y0+(y1-y0)*0.6,zg,b,y0+(y1-y0)*0.6+0.045,zg+0.045).box(a-0.07,y0,z0-0.02,a,y1,z0+0.03).box(b,y0,z0-0.02,b+0.07,y1,z0+0.03).box(a-0.1,y1,z0-0.02,b+0.1,y1+0.09,z0+0.035);
    if(!rough&&!w.shop&&R()<0.7){B.cloth(cloth,0.8);for(const [e,d] of [[a,-1],[b,1]])B.box(e+d*0.02,y0-0.25,z0+0.04,e+d*0.24,y1+0.05,z0+0.08);B.wood(beam).box(a-0.3,y1+0.09,z0+0.03,b+0.3,y1+0.13,z0+0.09)}
    else if(R()<0.6&&!w.shop)ware(B,R()<0.5?'potter':'flowers',R,w.x+ra(-0.2,0.2),y0,z0-0.03,0.8);
  }
  face(x0,z1,x0,z0);face(x1,z0,x1,z1);face(x1,z1,x0,z1,0,C,0.7);
  if(part){
    const {x,a,b}=part,t=0.07;
    for(const [c,d] of [[z0,a],[b,z1]]){face(x-t,d,x-t,c);face(x+t,c,x+t,d);B.m(MAT.PLASTER,wash,0,0.6);k.wall(x-t,c===b?c:d,x+t,c===b?c:d,0,C);k.wall(x+t,c===b?c:d,x-t,c===b?c:d,0,C)}
    face(x-t,b,x-t,a,2.3,C);face(x+t,a,x+t,b,2.3,C);B.wood(beam,0.6).box(x-0.11,0,a-0.08,x+0.11,2.34,a+0.03).box(x-0.11,0,b-0.03,x+0.11,2.34,b+0.08).box(x-0.11,2.26,a,x+0.11,2.4,b);
  }
  // ---- ceiling and beams ----
  B.m(grand?MAT.PLASTER:MAT.TIMBER,grand?[0.7,0.66,0.56]:WOODS[2].map(c=>c*1.3),0,0.5);k.quad([x0,C,z0],[x1,C,z0],[x1,C,z1],[x0,C,z1]);
  B.wood(beam,0.55);for(let z=z0+0.75;z<z1-0.3;z+=grand?2.6:1.35)B.box(x0,C-0.14,z-0.08,x1,C,z+0.08);
  if(grand){B.m(MAT.GADINIUM,[0.6,0.45,0.2],0,0.8).box(x0,C-0.2,z0,x0+0.05,C-0.14,z1).box(x1-0.05,C-0.2,z0,x1,C-0.14,z1).box(x0,C-0.2,z1-0.05,x1,C-0.14,z1)}
  yield;

  // ---- what stands in it ----
  for(const it of p.items){
    const {kind,w,d}=it,a=-w/2,b=w/2,f=-d/2,g=d/2;
    B.shade=clamp(0.45+0.4*(1-(it.z-z0)/depth),0.45,0.85);
    k.push({x:it.x,z:it.z,yaw:it.yaw});
    const legs=(W,D,H,t=0.07)=>{B.wood(wood);for(const i of [-1,1])for(const j of [-1,1])B.at(i*(W/2-t),0,j*(D/2-t),t,H,t)};
    const board=(y,W,D,t=0.06,col=top)=>{B.wood(col).box(-W/2,y,-D/2,W/2,y+t,D/2)};
    const jar=(x,y,z,sc=1)=>ware(B,'potter',R,x,y,z,sc);
    switch(kind){
      case 'bed':case 'pallet':{const low=kind==='pallet',y=low?0.08:0.32;
        if(!low){B.wood(wood).box(a,0.14,f,b,y,g);for(const i of [-1,1])for(const j of [-1,1])B.at(i*(b-0.05),0,j*(g-0.05),0.1,j>0?1.05:0.62,0.1);B.box(a+0.05,0.5,g-0.07,b-0.05,0.9,g-0.03)}
        else B.cloth(STRAW).box(a,0,f,b,y,g);
        B.cloth(CREAM).box(a+0.04,y,f+0.03,b-0.04,y+0.13,g-0.08);B.cloth(low?[0.28,0.19,0.12]:cloth).box(a+0.02,y+0.1,f+0.02,b-0.02,y+0.16,g-0.62);B.cloth(cloth2).box(a+0.02,y+0.155,g-0.75,b-0.02,y+0.17,g-0.62);
        B.cloth([0.75,0.7,0.58]).ball(0,y+0.18,g-0.3,w*0.32,0.08,0.18,8,5);
        // whoever sleeps here, after dark
        if(night.count===0&&(kind==='bed'||name==='oneroom')){const N=brush(night,s,true),c=Math.cos(it.yaw),sn=Math.sin(it.yaw);N.shade=B.shade;
          night.push({x:h.x,y:h.floorY,z:h.z,yaw:h.yaw});night.push({x:it.x,z:it.z,yaw:it.yaw});
          N.cloth(low?[0.28,0.19,0.12]:cloth).ball(0,y+0.16,-0.12,w*0.27,0.17,d*0.34,10,6).ball(0.02,y+0.17,0.22,w*0.3,0.18,0.28,10,6);
          N.m(MAT.SKIN,pick([[0.45,0.26,0.15],[0.28,0.14,0.08],[0.55,0.34,0.22]]),0,0.8).ball(0,y+0.3,g-0.33,0.11,0.105,0.12,10,7);
          N.cloth(pick([[0.03,0.02,0.015],[0.10,0.05,0.02],[0.35,0.33,0.3]])).ball(0,y+0.33,g-0.28,0.125,0.11,0.12,10,6);night.pop();night.pop()}
        break}
      case 'cradle':B.wood(wood).box(a,0.22,f,b,0.3,g);for(const j of [f,g-0.05])B.box(a,0.3,j,b,0.55,j+0.05);for(const i of [a,b-0.05])B.box(i,0.3,f,i+0.05,0.55,g);B.cloth(CREAM).ball(0,0.36,0,w*0.4,0.09,d*0.34,8,5);
        B.wood(beam);for(const i of [a+0.1,b-0.1])B.rod([[i,0.2,f-0.05],[i,0.04,0],[i,0.2,g+0.05]],0.035,5);break;
      case 'hearth':{const st=grand?[0.62,0.58,0.5]:pick([[0.34,0.27,0.19],[0.30,0.16,0.10]]),id=grand?MAT.MARBLE:MAT.STONE;
        B.m(id,st).box(a,0,f,a+0.34,1.3,g).box(b-0.34,0,f,b,1.3,g).box(a,0,f-0.18,b,0.1,g);B.m(MAT.STONE,[0.07,0.045,0.035],0,0.3).box(a+0.34,0.1,g-0.06,b-0.34,1.1,g,'n');
        B.m(id,st).box(a,1.08,f,b,1.34,g);B.wood(beam).box(a-0.1,1.34,f-0.08,b+0.1,1.44,g);B.m(id,st.map(v=>v*0.85)).turned(0,1.44,g-0.2,[[0.62,0],[0.36,0.5],[0.34,C-1.44]],4);
        B.wood(beam);for(const [q,e] of [[-0.35,0.25],[-0.2,-0.3],[0.15,0.05]])k.tube([[q,0.16,0.02+e*0.2],[e+0.1,0.27,-0.05]],0.06,{seg:5});
        for(let i=0;i<10;i++){const q=ra(-0.36,0.36),H=ra(0.18,0.5)*(1-Math.abs(q)),r=ra(0.05,0.11);B.glow(i%3?[1,0.45,0.08]:[1,0.75,0.2]).turned(q,0.16,ra(-0.08,0.08),[[r,0],[r*0.7,H*0.45],[0.004,H]],5)}
        B.iron().rod([[-0.5,0.85,-0.04],[0.5,0.85,-0.04]],0.014);B.turned(0.05,0.5,-0.04,[[0.001,0],[0.17,0.05],[0.19,0.2],[0.14,0.23]],9);B.rod([[0.05,0.73,-0.04],[0.05,0.85,-0.04]],0.008);
        for(const q of [-0.65,-0.35,0.6])jar(q,1.44,-0.05,ra(0.55,0.85));
        if(!grand){B.wood(WOODS[1]);for(let i=0;i<5;i++)k.tube([[b-0.3,0.14+(i%2)*0.11,f-0.02+(i>>1)*0.04],[b+0.05,0.14+(i%2)*0.11,f-0.02+(i>>1)*0.04]],0.055,{seg:5})}
        break}
      case 'table':case 'smalltable':case 'desk':{legs(w,d,0.72);board(0.72,w,d,0.07);if(kind==='desk'){B.wood(wood).box(a+0.05,0.5,f+0.08,b-0.05,0.72,g-0.05,'we');
          B.paint(CREAM);k.quad([-0.3,0.805,-0.12],[0,0.81,-0.12],[0,0.81,0.18],[-0.3,0.805,0.18]);k.quad([-0.3,0.805,0.18],[0,0.81,0.18],[0,0.81,-0.12],[-0.3,0.805,-0.12]);B.paint(CREAM).box(-0.02,0.79,-0.14,0.3,0.81,0.18);
          ware(B,'books',R,a+0.3,0.79,g-0.18,1);B.paint(CREAM).cyl(b-0.25,0.79,0.15,0.028,0.028,0.16,6);B.glow([1,0.6,0.15]).ball(b-0.25,0.99,0.15,0.02,0.045,0.02,5,3);B.iron().turned(b-0.5,0.79,0.1,[[0.05,0],[0.06,0.07],[0.03,0.09]],8);break}
        for(let q=a+0.25;q<b-0.1;q+=0.45)if(R()<0.8){const z=ra(-d*0.22,d*0.22),n=R();if(n<0.3)tankard(B,q,0.79,z);else if(n<0.75){B.wood(WOODS[3]).cyl(q,0.79,z,0.11,0.12,0.02,9);ware(B,'baker',R,q,0.81,z,0.65)}else jar(q,0.79,z,0.8)}
        break}
      case 'stool':B.wood(top).cyl(0,0.43,0,0.18,0.18,0.06,10);for(let i=0;i<3;i++){const q=i*TAU/3;B.wood(wood).rod([[Math.cos(q)*0.15,0,Math.sin(q)*0.15],[Math.cos(q)*0.08,0.43,Math.sin(q)*0.08]],0.028)}break;
      case 'chair':legs(0.48,0.46,0.44,0.055);board(0.44,0.5,0.48,0.05);B.wood(wood);for(const q of [-0.22,0.17])B.box(q,0.44,0.19,q+0.05,1.05,0.24);B.box(-0.22,0.82,0.19,0.22,1.02,0.235);B.cloth(cloth).box(-0.22,0.49,-0.22,0.22,0.52,0.18);break;
      case 'bench':board(0.4,w,d,0.07);B.wood(wood);for(const q of [a+0.14,b-0.2])B.box(q,0,f+0.03,q+0.06,0.4,g-0.03);if(grand)B.cloth(cloth).box(a+0.03,0.47,f+0.02,b-0.03,0.51,g-0.02);break;
      case 'chest':B.wood(wood).box(a,0.04,f,b,0.42,g);B.wood(top).box(a-0.02,0.42,f-0.02,b+0.02,0.55,g+0.02);B.iron();for(const q of [a+0.12,b-0.17])B.box(q,0.02,f-0.025,q+0.05,0.57,g+0.025);B.gold().box(-0.04,0.36,f-0.04,0.04,0.48,f);break;
      case 'dresser':case 'sideboard':{B.wood(wood).box(a,0,f,b,0.88,g);board(0.88,w+0.08,d+0.06,0.06);B.wood(top);for(const q of [-1,0,1]){B.wood(top).box(q*w/3-w/6+0.04,0.12,f-0.02,q*w/3+w/6-0.04,0.78,f);B.gold().ball(q*w/3,0.52,f-0.04,0.022)}
        if(kind==='dresser'){B.wood(wood).box(a,0.94,g-0.04,b,2.0,g,'n');for(const y of [1.32,1.72]){board(y,0,0,0);B.wood(top).box(a,y,g-0.24,b,y+0.04,g);for(let q=a+0.18;q<b-0.1;q+=0.27)if(R()<0.75)jar(q,y+0.04,g-0.13,ra(0.55,0.8))}for(const q of [a,b-0.05])B.wood(wood).box(q,0.94,g-0.24,q+0.05,2.0,g)}
        else{for(const q of [-0.55,0,0.55]){if(q)jar(q,0.94,0,1.2);else{B.gold().turned(0,0.94,0,[[0.1,0],[0.03,0.05],[0.03,0.2],[0.16,0.28],[0.14,0.3]],10)}}}
        break}
      case 'jars':for(let i=0;i<3;i++){const x=a+0.18+i*0.32,H=ra(0.4,0.72),r=H*0.3;B.paint(pick([[0.42,0.15,0.05],[0.28,0.09,0.04],[0.48,0.28,0.11],[0.07,0.16,0.19]]));B.turned(x,0,ra(-0.05,0.05),[[r*0.5,0],[r,H*0.35],[r*0.85,H*0.7],[r*0.35,H*0.86],[r*0.55,H],[r*0.35,H]],8)}break;
      case 'barrels':barrel(B,a+0.32,0,0,0.29,ra(0.75,0.95));barrel(B,b-0.3,0,0.02,0.26,ra(0.6,0.8));if(R()<0.5)barrel(B,a+0.32,0.92,0,0.2,0.45);break;
      case 'crates':for(const [x,y,z,q] of [[a+0.38,0,0.05,0.36],[b-0.38,0,0,0.34],[a+0.45,0.72,0.08,0.3],[0.1,0,f+0.3,0.22]]){B.wood(WOODS[R()<0.5?1:3].map(v=>v*ra(0.8,1.2))).box(x-q,y,z-q,x+q,y+q*2,z+q);B.wood(beam);for(const e of [0.03,q*2-0.08])B.box(x-q-0.012,y+e,z-q-0.012,x+q+0.012,y+e+0.05,z+q+0.012,'wens');if(R()<0.3&&y)break}break;
      case 'sacks':for(const [x,y,z,r] of [[a+0.28,0,0.1,0.26],[0.05,0,0,0.29],[b-0.28,0,0.12,0.24],[-0.2,0.42,0.12,0.2]]){B.cloth([0.38,0.29,0.15].map(v=>v*ra(0.75,1.2)));B.turned(x,y,z,[[0.01,0],[r*0.95,r*0.3],[r,r*1.1],[r*0.6,r*1.9],[r*0.22,r*2.15],[r*0.38,r*2.4],[0.01,r*2.3]],8)}break;
      case 'workbench':{legs(w,d,0.82,0.11);board(0.82,w,d,0.11);B.wood(wood).box(a+0.1,0.22,f+0.08,b-0.1,0.28,g-0.08);for(let i=0;i<4;i++)jar(a+0.35+i*0.45,0.28,0,0.7);
        B.iron().box(a+0.15,0.93,f,a+0.33,1.06,f+0.14);for(let i=0;i<6;i++)ware(B,pick(['smith','smith','potter','secondhand']),R,ra(a+0.45,b-0.25),0.93,ra(-0.2,0.2),ra(0.55,0.8));
        B.wood(WOODS[3]);for(let i=0;i<3;i++)B.box(b-0.6,0.93+i*0.05,-0.1+i*0.03,b+0.05,0.97+i*0.05,0.04+i*0.03);
        break}
      case 'tack':{B.wood(beam).box(a,1.6,g-0.05,b,1.7,g);for(let i=0;i<6;i++){const x=a+0.12+i*(w-0.24)/5;B.iron().rod([[x,1.65,g-0.05],[x,1.62,g-0.1]],0.012);
          if(name==='stable'&&i%2===0){B.cloth([0.18,0.09,0.04]).ring(x,1.32,g-0.09,0.17,0.028,12)}else{const L=ra(0.25,0.55);B.wood(WOODS[3]).rod([[x,1.6,g-0.09],[x,1.6-L,g-0.09]],0.016);if(i%2)B.iron().box(x-0.08,1.6-L-0.07,g-0.13,x+0.08,1.6-L,g-0.06);else B.iron().ring(x,1.55-L,g-0.09,0.07,0.014,9)}}
        break}
      case 'loom':B.wood(wood);for(const q of [a+0.04,b-0.04])for(const e of [f+0.1,g-0.1])B.at(q,0,e,0.08,1.5,0.08);B.box(a,1.45,f+0.06,b,1.53,f+0.14).box(a,1.45,g-0.14,b,1.53,g-0.06).box(a,0.72,f+0.06,b,0.8,f+0.14);
        B.cloth(CREAM);for(let x=a+0.14;x<b-0.1;x+=0.09)k.tube([[x,0.8,f+0.1],[x,1.45,g-0.1]],0.007,{seg:3});B.cloth(cloth);k.quad([a+0.12,0.8,f+0.1],[b-0.12,0.8,f+0.1],[b-0.12,1.05,f+0.42],[a+0.12,1.05,f+0.42]);k.quad([a+0.12,1.05,f+0.42],[b-0.12,1.05,f+0.42],[b-0.12,0.8,f+0.1],[a+0.12,0.8,f+0.1]);break;
      case 'kiln':B.m(MAT.STONE,[0.36,0.15,0.08]).box(a,0,f+0.1,b,0.8,g);B.turned(0,0.8,0.05,[[0.6,0],[0.55,0.3],[0.34,0.55],[0.001,0.64]],12);B.paint([0.01,0.008,0.006],0.2).ball(0,0.95,f+0.12,0.26,0.24,0.06,10,6);B.glow([1,0.42,0.08]).ball(0,0.98,f+0.06,0.19,0.1,0.04);
        B.m(MAT.STONE,[0.28,0.12,0.07]).box(-0.14,1.35,0.1,0.14,C,0.38);break;
      case 'books':{B.wood(wood);for(const q of [a,b-0.06])B.box(q,0,f,q+0.06,2.2,g);B.box(a,0,g-0.02,b,2.2,g,'n').box(a,2.2,f-0.01,b,2.27,g);
        for(let y=0.1;y<2.0;y+=0.48){B.wood(top).box(a,y,f,b,y+0.04,g);for(let x=a+0.09;x<b-0.12;){const W=ra(0.04,0.085),H=ra(0.24,0.38);if(R()<0.86){B.paint(pick([RED,BLUE,GREEN,PURPLE,CREAM,[0.2,0.1,0.04],[0.3,0.18,0.06]])).box(x,y+0.04,f+0.05,x+W-0.008,y+0.04+H,g-0.05);x+=W}else{B.paint(CREAM);for(let i=0;i<3;i++)k.tube([[x+0.05+i*0.07,y+0.075,f+0.05],[x+0.05+i*0.07,y+0.075,g-0.05]],0.033,{seg:5});x+=0.26}}
          yield}
        break}
      case 'globe':B.wood(wood).cyl(0,0,0,0.22,0.2,0.05,10).cyl(0,0.05,0,0.04,0.04,0.72,6);B.gold().ring(0,1.05,0,0.29,0.012,18).ring(0,1.05,0,0.28,0.01,18,true);B.m(MAT.WIVER,[0.12,0.25,0.42]).ball(0,1.05,0,0.2,0.2,0.2,14,10);break;
      case 'statue':B.m(MAT.MARBLE,[0.6,0.56,0.5]).box(a,0,f,b,0.75,g);B.m(MAT.MARBLE,[0.74,0.71,0.65]).turned(0,0.75,0,[[0.28,0],[0.18,0.55],[0.14,0.85],[0.21,1.1],[0.08,1.22]],10).ball(0,2.12,0,0.13,0.15,0.13,10,7);B.rod([[0.18,1.8,0],[0.36,1.6,-0.05],[0.3,2.05,-0.1]],0.05,6);B.gold().ring(0,2.3,0,0.16,0.016,14,true);break;
      case 'column':B.m(MAT.MARBLE,[0.66,0.60,0.52]).box(a,0,f,b,0.2,g);B.turned(0,0.2,0,[[0.22,0],[0.17,0.1],[0.15,C-0.55],[0.21,C-0.45]],12);B.gold().box(a,C-0.25,f,b,C-0.14,g);break;
      case 'urn':B.m(MAT.MARBLE,[0.45,0.4,0.34]).box(-0.22,0,-0.22,0.22,0.25,0.22);B.m(MAT.GADINIUM,[0.55,0.34,0.14]).turned(0,0.25,0,[[0.1,0],[0.27,0.28],[0.24,0.48],[0.11,0.62],[0.18,0.74],[0.14,0.74]],12);break;
      case 'trough':B.wood(wood).box(a,0.22,f,b,0.3,g);B.box(a,0.3,f,b,0.55,f+0.06).box(a,0.3,g-0.06,b,0.55,g).box(a,0,f,a+0.09,0.55,g).box(b-0.09,0,f,b,0.55,g);B.cloth(STRAW).ball(0,0.33,0,w*0.42,0.13,d*0.34,10,5);break;
      case 'stall':B.wood(wood);B.at(0,0,f+0.07,0.14,1.7,0.14).at(0,0,g-0.07,0.14,1.45,0.14);for(const y of [0.28,0.68,1.08])B.wood(top).box(-0.035,y,f+0.1,0.035,y+0.2,g-0.1);B.wood(beam).box(-0.05,1.34,f,0.05,1.42,g);break;
      case 'hay':for(let i=0;i<5;i++){B.cloth(STRAW.map(v=>v*ra(0.7,1.25))).ball(ra(a*0.55,b*0.55),ra(0.1,0.4),ra(f*0.3,g*0.3),ra(0.35,0.55),ra(0.18,0.36),ra(0.3,0.45),7,4)}break;
      case 'bucket':B.wood(WOODS[1]).turned(0,0,0,[[0.13,0],[0.17,0.3],[0.15,0.3]],9);B.iron().ring(0,0.22,0,0.17,0.012,10,true);B.wood(WOODS[3]).rod([[0.1,0.05,0.12],[0.28,1.25,0.2]],0.018);B.cloth(STRAW).turned(0.1,0.02,0.12,[[0.1,0],[0.02,0.25]],7);break;
      case 'stairs':{   // a flight along the wall, rising toward the back of the house to a shut door
        k.pop();const q=it.side||1,n=11,run=w/n,rise=Math.min(0.22,(C-0.75)/n),sw=d,wx=it.x+q*sw/2,fx=wx-q*sw,at=i=>it.z-w/2+i*run;k.push({});
        for(let i=0;i<n;i++){B.wood(wood).box(Math.min(wx,fx),0,at(i),Math.max(wx,fx),(i+1)*rise-0.04,at(i+1));B.wood(top).box(Math.min(wx,fx)-0.02,(i+1)*rise-0.05,at(i)-0.03,Math.max(wx,fx)+0.02,(i+1)*rise,at(i+1))}
        B.wood(beam).rod([[fx+q*0.05,0.9,at(0)],[fx+q*0.05,0.9+n*rise,at(n)]],0.04,6);for(let i=0;i<n;i+=2)B.rod([[fx+q*0.05,(i+1)*rise,at(i)+run/2],[fx+q*0.05,(i+1)*rise+0.86,at(i)+run/2]],0.022);
        const y=n*rise;B.wood(beam).box(wx-q*0.06-0.03,y,at(n-4),wx-q*0.06+0.03,C,at(n-4)+0.09).box(wx-q*0.06-0.03,y,at(n)-0.09,wx-q*0.06+0.03,C,at(n));B.paint(dado,0.35).box(wx-q*0.04-0.015,at(n-4)<0?y:y,at(n-4)+0.09,wx-q*0.04+0.015,C-0.02,at(n)-0.09);B.gold().ball(wx-q*0.09,y+0.25,at(n-4)+0.2,0.035);
        break}
      case 'shutdoor':{const H=Math.min(2.25,C-0.15);B.wood(beam).box(a,0,g-0.06,b,H+0.1,g);B.paint(dado,0.45).box(a+0.09,0,g-0.085,b-0.09,H,g-0.06);B.iron();for(const y of [0.4,H-0.45])B.box(a+0.09,y,g-0.095,b-0.28,y+0.06,g-0.085);B.gold().ball(b-0.2,1.05,g-0.11,0.038);break}
      case 'banner':B.wood(beam).box(a,C-0.42,g-0.05,b,C-0.36,g);B.cloth(cloth).box(a+0.08,0.9,g-0.025,b-0.08,C-0.42,g);B.cloth(GOLD);for(const y of [1.05,C-0.65])B.box(a+0.08,y,g-0.032,b-0.08,y+0.1,g-0.02);B.gold().ball(0,(C+0.5)/2,g-0.03,0.22,0.22,0.025,14,8);break;
      case 'hanging':B.wood(beam).box(a,2.1,g-0.04,b,2.16,g);B.cloth(cloth).box(a+0.05,1.15,g-0.02,b-0.05,2.1,g);B.cloth(cloth2);for(const y of [1.25,1.95])B.box(a+0.05,y,g-0.028,b-0.05,y+0.07,g-0.015);for(let q=a+0.3;q<b-0.2;q+=0.36){B.cloth(pick(CLOTHS));k.tri([q-0.14,1.65,g-0.027],[q,1.45,g-0.027],[q+0.14,1.65,g-0.027]);k.tri([q-0.14,1.65,g-0.027],[q+0.14,1.65,g-0.027],[q,1.85,g-0.027])}break;
      case 'rug':case 'carpet':{const y=kind==='carpet'?0.012:0.009;B.shade=0.75;B.cloth(cloth).at(0,y,0,w,0.008,d);B.cloth(GOLD).at(0,y+0.002,0,w-0.2,0.008,d-0.2);B.cloth(cloth).at(0,y+0.004,0,w-0.32,0.008,d-0.32);B.cloth(cloth2);for(let z=f+0.5;z<g-0.3;z+=0.7)k.quad([-0.22,y+0.014,z],[0,y+0.014,z+0.25],[0.22,y+0.014,z],[0,y+0.014,z-0.25]);break}
    }
    k.pop();yield;
  }
  B.shade=0.7;
  if(p.straw){for(let i=0;i<120;i++){const x=ra(x0+0.1,x1-0.1),z=ra(z0+0.1,z1-0.1),q=ra(0,TAU),L=ra(0.1,0.28);B.cloth(STRAW.map(v=>v*ra(0.6,1.2)));k.tri([x,0.012,z],[x+Math.cos(q)*L,0.014,z+Math.sin(q)*L],[x+0.03,0.012,z+0.02]);k.tri([x,0.012,z],[x+0.03,0.012,z+0.02],[x+Math.cos(q)*L,0.014,z+Math.sin(q)*L])}}
  // things hung from the beams
  if(name==='oneroom'||name==='family'||name==='craftsman')for(let i=0;i<9;i++){const x=ra(x0+0.5,x1-0.5),z=ra(z0+depth*0.55,z1-0.5),L=ra(0.2,0.4),n=R();B.wood(beam).rod([[x,C-0.14,z],[x,C-0.14-L,z]],0.005,3);
    if(n<0.4){B.m(MAT.LEAVES,[0.12,0.15,0.04]);B.turned(x,C-0.14-L-0.2,z,[[0.01,0],[0.09,0.06],[0.05,0.17],[0.01,0.2]],6)}else if(n<0.7){B.paint([0.6,0.5,0.34]);for(let j=0;j<5;j++)B.ball(x+(j&1?0.03:-0.03),C-0.14-L-j*0.045,z,0.036,0.036,0.036,5,3)}else B.iron().turned(x,C-0.14-L-0.14,z,[[0.02,0],[0.12,0.03],[0.13,0.13],[0.02,0.14]],8)}
  // the lamps (the hearth is its own)
  for(const [x,y,z,,fire] of p.lamps){if(fire)continue;B.shade=0.9;B.iron().rod([[x,C,z],[x,y+0.22,z]],0.008,3);
    if(grand){B.gold().ring(x,y+0.05,z,0.38,0.022,16,true);for(let i=0;i<6;i++){const q=i*TAU/6;B.gold().rod([[x,y+0.22,z],[x+Math.cos(q)*0.38,y+0.05,z+Math.sin(q)*0.38]],0.008);B.glow([1,0.6,0.18]).ball(x+Math.cos(q)*0.38,y+0.13,z+Math.sin(q)*0.38,0.028,0.06,0.028,5,3)}}
    else{B.gold().turned(x,y+0.12,z,[[0.15,0],[0.03,0.1]],6);B.glow([1,0.45,0.12]).at(x,y-0.09,z,0.14,0.21,0.14);B.gold().at(x,y-0.12,z,0.18,0.03,0.18)}}
  k.pop();
}

/* ---------- the asset catalog ---------- */
export function houseInside({style=0,district=0,seed=0.37}={}){
  const h={i:0,x:0,z:0,y:0,w:8.5,d:9,yaw:0,floors:3,style,seed,district,flags:0,C:3,g:0.2,floorY:0,oh:2.45,open:1.3,doorX:1.4,front:{nb:3,bw:2.83,shop:false,types:['window','door','window'],oh:2.45}};
  const k=new Kit();for(const it=homeModel(k,new Kit(),h);!it.next().done;);return k.build();
}
