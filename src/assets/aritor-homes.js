// The insides of Aritor's ordinary houses (floor plans: src/aritor/homes.js), and the two leaves of a house door.
//   yield* homeModel(day,night,home)  room, windows, furniture into kit `day`; whoever sleeps there at night into kit `night`
//   doorLeaf(home,side) -> geometry   one leaf, hinged at its origin (side -1 the low-x jamb, 1 the high), y from the floor
// Indoor faces carry mt.w = 2*room + shade, as the stores do.
import {Kit,MAT} from './aritor-kit.js';
import {brush,ware,barrel,WOODS,IRON} from './aritor-interiors.js';
import {thing,THINGS} from './aritor-housewares.js';
import {homePlan,T} from '../aritor/homes.js';
import {homeTap} from '../aritor/nimroot-rooms.js';
import {roomRoot} from './aritor-nimroot.js';
import {lotLook,DISTRICT_LOOK} from '../aritor/material.js';
import {mulberry32} from '../lib/rng.js';
import {clamp,TAU} from '../lib/math.js';

const CREAM=[0.62,0.54,0.39],RED=[0.26,0.058,0.040],BLUE=[0.058,0.100,0.175],GOLD=[0.40,0.245,0.068],GREEN=[0.100,0.135,0.058],PURPLE=[0.130,0.064,0.082],STRAW=[0.48,0.34,0.12];
const CLOTHS=[RED,BLUE,GOLD,GREEN,PURPLE,CREAM,[0.29,0.115,0.052],[0.19,0.145,0.09]];
const WASH={oneroom:[[0.42,0.30,0.18],[0.36,0.27,0.19],[0.46,0.36,0.22]],other:[[0.64,0.55,0.39],[0.55,0.40,0.22],[0.42,0.44,0.30],[0.52,0.35,0.26],[0.43,0.45,0.45],[0.70,0.65,0.53],[0.46,0.28,0.17]]};

export function doorLeaf(h,side){
  const f=h.front,frac=v=>v-Math.floor(v),dark=h.style===4||frac(h.seed*5.1)<0.45,old=DISTRICT_LOOK[h.district].paint[frac(h.seed*17.3)*2|0],grey=(old[0]+old[1]+old[2])/3,col=dark?[0.17,0.10,0.05]:old.map((v,i)=>(v*0.45+grey*0.55)*0.55+[0.035,0.022,0.01][i]);   // old paint, gone dull
  const k=new Kit(),w=h.open/2,x0=side<0?0:-w,x1=side<0?w:0,H=f.oh-0.02;
  k.mat(dark?MAT.TIMBER:MAT.PAINT,{color:col,seed:h.seed});k.box(x0+0.008,0,0,x1-0.008,H,0.03,{faces:'wentb'});k.mat(MAT.TIMBER,{color:[0.24,0.14,0.065],seed:h.seed});k.box(x0+0.008,0,0.03,x1-0.008,H,0.06,{faces:'westb'});
  k.mat(MAT.PAINT,{color:IRON,seed:h.seed});for(const y of [0.45,H-0.75]){k.box(x0+0.02,y,-0.022,x1-0.02,y+0.07,0);k.box(x0+0.02,y,0.06,x1-0.02,y+0.07,0.075)}
  k.mat(MAT.PAINT,{color:[0.34,0.22,0.06],seed:h.seed});const kx=side<0?x1-0.09:x0+0.09;k.box(kx-0.022,1.05,-0.05,kx+0.022,1.1,0.09);
  return k.build();
}

const HAND=new Set(['table','smalltable','kitchentable','bigtable','sideboard','dresser','desk','sacks','jars','urn','chest','crate','washstand']);
export function*homeModel(k,night,h){
  const p=homePlan(h),s={seed:h.seed,x:h.x,z:h.z},B=brush(k,s,true),R=mulberry32(((h.seed*4294967296)>>>0)^0xf0012),pick=A=>A[R()*A.length|0],ra=(a,b)=>a+(b-a)*R();
  const {x0,x1,z0,z1,C,rooms,inner,windows,name,household:who}=p,doorX=h.doorX,open=h.open,oh=h.oh,WT=0.12,DH=2.2;
  const rough=name==='oneroom'||name==='warehouse'||name==='stable'||name==='tenement'||who==='lodgers',grand=name==='noble',rich=grand||who==='merchant';
  const lot=lotLook(h.style,h.seed,h.district),washes=grand?[[0.72,0.68,0.58],[0.66,0.54,0.40],[0.50,0.56,0.52],[0.62,0.40,0.34],[0.46,0.50,0.62]]:name==='warehouse'||name==='stable'?[[0.40,0.33,0.23],[0.34,0.29,0.22],[0.46,0.39,0.28]]:WASH[rough?'oneroom':'other'];
  const wood=pick(WOODS),top=pick(WOODS),beam=WOODS[2],dado=pick(rough?WOODS:[WOODS[0],WOODS[4],[0.10,0.16,0.14],[0.22,0.07,0.04]]),cloth=pick(CLOTHS),cloth2=pick(CLOTHS);
  const win=name==='warehouse'||name==='stable'?MAT.STONE:MAT.PLASTER,first=R()*washes.length|0;
  const washOf=new Map(rooms.map((r,i)=>[r,washes[(first+i)%washes.length]]));
  const T=(n,x,y,z,sc=1,yaw=0)=>thing(B,n,R,x,y,z,sc,yaw);
  k.push({x:h.x,y:h.floorY,z:h.z,yaw:h.yaw});

  // ---- floors, room by room: boards, flags or earth; darker where feet go, paler where the day comes in ----
  const worn=[[doorX,z0+0.5,1.4]];for(const w of inner)for(const d of w.doors)worn.push(w.ax==='x'?[w.at,(d.a+d.b)/2,1.0]:[(d.a+d.b)/2,w.at,1.0]);
  for(const it of p.items)if(it.kind==='hearth'||it.kind==='stove'||it.kind==='kiln')worn.push([it.x-Math.sin(it.yaw)*0.6,it.z-Math.cos(it.yaw)*0.6,1.1]);
  const boards=pick([[0.20,0.11,0.05],[0.28,0.16,0.07],[0.14,0.08,0.04]]);
  for(const r of rooms){
    const kind=p.floor!=='earth'&&(r.kind==='kitchen'||r.kind==='pantry'||r.kind==='passage'||r.kind==='cookroom')?'stone':p.floor,
      sx=kind==='boards'?0.3:kind==='earth'?0.55:0.75,sz=kind==='boards'?1.4:sx,base=kind==='boards'?boards:kind==='earth'?[0.17,0.11,0.06]:kind==='marble'?[0.62,0.59,0.54]:[0.26,0.23,0.19];
    const light=(x,z)=>{let v=Math.max(0,1-Math.hypot(x-doorX,(z-z0)*0.7)/2.2);for(const w of windows)v=Math.max(v,1-Math.hypot((x-w.x)*1.3,(z-z0-0.9)*0.8)/1.9);return v};
    for(let x=r.x0,i=0;x<r.x1-0.01;x+=sx,i++){const xb=Math.min(r.x1,x+sx);
      for(let z=r.z0-(kind==='boards'?(i%3)*0.45:0),j=0;z<r.z1-0.01;z+=sz,j++){const za=Math.max(r.z0,z),zb=Math.min(r.z1,z+sz);if(zb-za<0.02)continue;
        const mx=(x+xb)/2,mz=(za+zb)/2;let wear=0;for(const [a,b,c] of worn)wear=Math.max(wear,1-Math.hypot(mx-a,mz-b)/c);
        const v=(kind==='earth'?ra(0.9,1.08):ra(0.82,1.14))*(kind==='marble'&&(i+j)%2?0.42:1)*(1-wear*(kind==='boards'?0.22:0.3));
        B.m(kind==='boards'?MAT.TIMBER:kind==='marble'?MAT.MARBLE:kind==='earth'?MAT.PAINT:MAT.STONE,base.map(c=>c*v),0,0.42+0.54*light(mx,mz));
        k.quad([x,0,zb],[xb,0,zb],[xb,0,za],[x,0,za]);}}
  }
  // thresholds
  B.m(MAT.STONE,[0.34,0.29,0.22],0,0.9);k.quad([doorX-open/2,0.004,z0],[doorX+open/2,0.004,z0],[doorX+open/2,0.004,-h.d/2],[doorX-open/2,0.004,-h.d/2]);
  for(const w of inner)for(const d of w.doors){B.m(MAT.TIMBER,WOODS[2],0,0.6);const q=WT/2;if(w.ax==='x')k.quad([w.at-q,0.006,d.b],[w.at+q,0.006,d.b],[w.at+q,0.006,d.a],[w.at-q,0.006,d.a]);else k.quad([d.a,0.006,w.at+q],[d.b,0.006,w.at+q],[d.b,0.006,w.at-q],[d.a,0.006,w.at-q])}
  yield;
  // ---- walls ----
  let wash=washes[0],panels=false;
  const face=(ax,az,bx,bz,y0,y1,shade)=>{
    const L=Math.hypot(bx-ax,bz-az);if(L<0.02||y1-y0<0.02)return;
    B.m(win,wash,0,shade);k.wall(ax,az,bx,bz,y0,y1,0,y0);
    if(y0>0.05)return;
    const ux=(bx-ax)/L,uz=(bz-az)/L,off=q=>[-uz*q,ux*q],H=Math.min(y1,rough?0.35:0.95),[nx,nz]=off(0.012);
    B.m(rough?MAT.PLASTER:MAT.TIMBER,rough?wash.map(c=>c*0.55):dado,0,shade*0.9);k.wall(ax+nx,az+nz,bx+nx,bz+nz,0,H);
    // skirting, and the rail over the wainscot
    B.wood(beam,0.45);const [sx,sz]=off(0.024);k.wall(ax+sx,az+sz,bx+sx,bz+sz,0,0.09);
    if(!rough){k.tube([[ax+nx*2,H,az+nz*2],[bx+nx*2,H,bz+nz*2]],0.028,{seg:3,caps:false})}
    if(panels){const n=Math.max(1,Math.round(L/1.3)),[px,pz]=off(0.02),P_=(t,y)=>[ax+ux*t+px,y,az+uz*t+pz];B.gold();
      for(let i=0;i<n;i++){const a=L*i/n+0.12,b=L*(i+1)/n-0.12;if(b-a<0.25)continue;for(const [lo,hi] of [[0.2,0.8],[1.2,Math.min(y1,C-0.35)]])if(hi>lo){k.tube([P_(a,lo),P_(b,lo),P_(b,hi),P_(a,hi),P_(a,lo)],0.012,{seg:3,caps:false})}}}
  };
  // a stretch of wall with holes cut in it, running from a to b
  const holed=(at,a,b,holes,put,shade)=>{let x=a;for(const o of holes.sort((p,q)=>p.a-q.a)){const l=Math.max(x,o.a),r=Math.min(b,o.b);if(r<=l)continue;put(x,l,0,C);put(l,r,0,o.y0);put(l,r,o.y1,C);x=r}put(x,b,0,C)};
  for(const r of rooms){
    wash=washOf.get(r);panels=grand&&r.kind!=='passage';
    for(const [side,ax,at] of [['front','z',r.z0],['back','z',r.z1],['left','x',r.x0],['right','x',r.x1]]){
      const edge=side==='front'?at<z0+0.01:side==='back'?at>z1-0.01:side==='left'?at<x0+0.01:at>x1-0.01,low=side==='back'||side==='right';
      const w=!edge&&inner.find(w=>w.ax===ax&&Math.abs(w.at+(low?-WT/2:WT/2)-at)<0.02&&(low?w.low:w.high).includes(r));if(!edge&&!w)continue;
      const holes=w?w.doors.map(d=>({a:d.a,b:d.b,y0:0,y1:DH})):side==='front'?[{a:doorX-open/2,b:doorX+open/2,y0:0,y1:oh},...windows.map(q=>({a:q.x-q.half,b:q.x+q.half,y0:q.y0,y1:q.y1}))]:[];
      const [a,b]=ax==='z'?[r.x0,r.x1]:[r.z0,r.z1],shade=side==='front'?0.5:side==='back'?0.68:0.6;
      holed(at,a,b,holes,(u,v,y0,y1)=>{if(v-u<0.02)return;
        if(side==='front')face(u,at,v,at,y0,y1,shade);else if(side==='back')face(v,at,u,at,y0,y1,shade);else if(side==='left')face(at,v,at,u,y0,y1,shade);else face(at,u,at,v,y0,y1,shade)},shade);
    }
    // ceiling and beams
    B.m(grand?MAT.PLASTER:MAT.TIMBER,grand?[0.7,0.66,0.56]:WOODS[2].map(c=>c*1.3),0,0.5);k.quad([r.x0-WT/2,C,r.z0-WT/2],[r.x1+WT/2,C,r.z0-WT/2],[r.x1+WT/2,C,r.z1+WT/2],[r.x0-WT/2,C,r.z1+WT/2]);
    B.wood(beam,0.55);for(let z=r.z0+0.75;z<r.z1-0.3;z+=grand?2.4:1.3)B.box(r.x0,C-0.14,z-0.08,r.x1,C,z+0.08);
    if(grand){B.m(MAT.GADINIUM,[0.6,0.45,0.2],0,0.8).box(r.x0,C-0.2,r.z0,r.x0+0.05,C-0.14,r.z1).box(r.x1-0.05,C-0.2,r.z0,r.x1,C-0.14,r.z1).box(r.x0,C-0.2,r.z1-0.05,r.x1,C-0.14,r.z1)}
  }
  // ---- doorways: the frame, and a curtain or a door standing open ----
  for(const w of inner){const X=w.ax==='x',box=(a,b,y0,y1,q)=>X?B.box(w.at-q,y0,a,w.at+q,y1,b):B.box(a,y0,w.at-q,b,y1,w.at+q);
    for(const d of w.doors){
      B.wood(beam,0.6);box(d.a-0.02,d.a+0.06,0,DH,0.09);box(d.b-0.06,d.b+0.02,0,DH,0.09);box(d.a-0.1,d.b+0.1,DH-0.02,DH+0.12,0.095);
      if(d.type==='curtain'){const c=pick(CLOTHS),e=d.end?d.b-0.07:d.a+0.07,dir=d.end?-1:1,at=(u,y,q)=>X?[w.at+q,y,u]:[u,y,w.at+q];
        B.iron().rod([at(d.a,DH-0.07,0),at(d.b,DH-0.07,0)],0.012);B.cloth(c,0.7);
        for(let i=0;i<5;i++){const u=e+dir*(0.02+i*0.04),q=(i&1?0.04:-0.04);k.tube([at(u,DH-0.07,q*0.5),at(u+dir*0.015,1.1,q),at(e+dir*(0.01+i*0.012),0.98,q*0.5),at(u,0.06,q*1.2)],0.028,{seg:4,caps:false})}
        B.cloth(GOLD);box(Math.min(e,e+dir*0.11),Math.max(e,e+dir*0.11),0.95,1.02,0.075)}
      if(d.leaf){const l=d.leaf,m=w.at+l.side*(l.len/2+0.07),b2=(u0,u1,y0,y1,t)=>X?B.box(u0,y0,l.e-t,u1,y1,l.e+t):B.box(l.e-t,y0,u0,l.e+t,y1,u1);
        B.wood(pick(WOODS),0.7);b2(m-l.len/2,m+l.len/2,0.02,DH-0.06,0.025);B.iron();for(const y of [0.4,DH-0.5])b2(m-l.len/2,m+l.len/2-0.12,y,y+0.06,0.033);B.gold();b2(m+l.side*(l.len/2-0.12),m+l.side*(l.len/2-0.07),1.02,1.08,0.055)}
    }
  }
  yield;
  // ---- the front door's depth and the windows ----
  wash=washOf.get(p.entry);
  {const dl=doorX-open/2,dr=doorX+open/2,zo=-h.d/2+0.26;
    B.m(MAT.PLASTER,wash,0,0.7);k.quad([dl,0,zo],[dl,0,z0],[dl,oh,z0],[dl,oh,zo]);k.quad([dr,0,z0],[dr,0,zo],[dr,oh,zo],[dr,oh,z0]);k.quad([dl,oh,zo],[dl,oh,z0],[dr,oh,z0],[dr,oh,zo]);
    B.wood(beam,0.6).box(dl-0.09,0,z0,dl,oh,z0+0.05).box(dr,0,z0,dr+0.09,oh,z0+0.05).box(dl-0.16,oh,z0,dr+0.16,oh+0.13,z0+0.07);
  }
  const sills=who==='sailor'?['modelboat','shells','potplant','candle']:who==='scholar'?['bookstack','candle','potplant','scrolls']:['potplant','herbpot','flowerjar','candle','jug','herbpot'];
  for(const w of windows){
    const a=w.x-w.half,b=w.x+w.half,{y0,y1}=w,zg=z0-0.16;
    B.m(MAT.GLASS,[0.05,0.06,0.08],-1,0.99);k.wall(a,zg,b,zg,y0,y1);
    B.m(MAT.PLASTER,wash,0,0.95);k.quad([a,y0,zg],[a,y0,z0],[a,y1,z0],[a,y1,zg]);k.quad([b,y0,z0],[b,y0,zg],[b,y1,zg],[b,y1,z0]);k.quad([a,y1,zg],[a,y1,z0],[b,y1,z0],[b,y1,zg]);
    B.wood(WOODS[3],0.9).box(a-0.08,y0-0.07,z0-0.16,b+0.08,y0,z0+0.09);
    const n=w.shop?Math.max(2,Math.round((b-a)/0.55)):2;
    B.wood(WOODS[2],0.4);for(let i=0;i<=n;i++){const x=a+0.03+(b-a-0.06)*i/n;k.quad([x-0.02,y0+0.002,z0+0.085],[x+0.035,y0+0.002,z0+0.085],[x+0.005,y0+0.002,zg+0.01],[x-0.05,y0+0.002,zg+0.01])}
    k.quad([a,y0+0.0015,zg+0.035],[b,y0+0.0015,zg+0.035],[b,y0+0.0015,zg],[a,y0+0.0015,zg]);
    B.wood(beam,0.55);for(let i=1;i<n;i++){const x=a+(b-a)*i/n;B.box(x-0.022,y0,zg,x+0.022,y1,zg+0.04)}
    B.box(a,y0+(y1-y0)*0.6,zg,b,y0+(y1-y0)*0.6+0.045,zg+0.045).box(a-0.07,y0,z0-0.02,a,y1,z0+0.03).box(b,y0,z0-0.02,b+0.07,y1,z0+0.03).box(a-0.1,y1,z0-0.02,b+0.1,y1+0.09,z0+0.035);
    if(!rough&&!w.shop&&R()<0.75){const c=pick(CLOTHS);B.wood(beam).box(a-0.3,y1+0.09,z0+0.03,b+0.3,y1+0.13,z0+0.09);B.cloth(c,0.8);for(const [e,d] of [[a,-1],[b,1]])for(let i=0;i<4;i++)k.tube([[e+d*(0.03+i*0.065),y1+0.1,z0+0.07+(i&1)*0.03],[e+d*(0.05+i*0.055),y0-0.28,z0+0.07+(i&1)*0.04]],0.035,{seg:4,caps:false})}
    for(let x=a+0.14;x<b-0.1;x+=0.34)if(R()<(w.shop?0.5:0.8))T(pick(sills),x,y0,z0-0.06,0.62);
    yield;
  }
  // ---- what stands in the rooms ----
  const meal=(x,y,z)=>{T('plate',x,y,z);T(pick(['bowl','loaf','cheese','mug','fishplate']),x+ra(-0.02,0.02),y+0.022,z,0.8)};
  for(const it of p.items){
    const {kind,w,d,room}=it,a=-w/2,b=w/2,f=-d/2,g=d/2;
    B.shade=clamp(0.5+0.35*(1-(it.z-z0)/p.depth),0.48,0.85);
    B.fine=HAND.has(kind);
    k.push({x:it.x,z:it.z,yaw:it.yaw});
    const legs=(W,D,H,t=0.07)=>{B.wood(wood);for(const i of [-1,1])for(const j of [-1,1])B.at(i*(W/2-t),0,j*(D/2-t),t,H,t)};
    const board=(y,W,D,t=0.06,col=top)=>{B.wood(col).box(-W/2,y,-D/2,W/2,y+t,D/2)};
    const chestAt=(x,W,D)=>{B.wood(wood).box(x-W/2,0.04,-D/2,x+W/2,0.42,D/2);B.wood(top).box(x-W/2-0.02,0.42,-D/2-0.02,x+W/2+0.02,0.55,D/2+0.02);B.iron();for(const q of [-W/2+0.12,W/2-0.17])B.box(x+q,0.02,-D/2-0.025,x+q+0.05,0.57,D/2+0.025);B.gold().box(x-0.04,0.36,-D/2-0.04,x+0.04,0.48,-D/2)};
    // a blanket with folds in it, falling a little over the sides
    const cover=(x0_,x1_,y,za,zb,col,drop)=>{B.cloth(col);const nx=6,nz=5,ph=R()*6,pt=(i,j)=>{const u=i/nx,v=j/nz,x=x0_+(x1_-x0_)*u,edge=i===0||i===nx;return [edge?x+(i?0.03:-0.03):x,edge?y-drop:y+Math.sin(u*9+ph+v*3)*0.014+Math.sin(v*11+ph)*0.009,za+(zb-za)*v]};
      for(let i=0;i<nx;i++)for(let j=0;j<nz;j++)k.quad(pt(i,j+1),pt(i+1,j+1),pt(i+1,j),pt(i,j))};
    switch(kind){
      case 'bed':case 'cot':case 'childbed':case 'pallet':{const low=kind==='pallet',y=low?0.07:kind==='childbed'?0.27:0.32,col=low?[0.28,0.19,0.12]:pick(CLOTHS);
        if(!low){B.wood(wood).box(a,0.14,f,b,y,g);for(const i of [-1,1])for(const j of [-1,1])B.at(i*(b-0.05),0,j*(g-0.05),0.1,j>0?(grand?1.6:1.02):0.62,0.1);B.box(a+0.05,0.5,g-0.07,b-0.05,grand?1.3:0.9,g-0.03)}
        else B.cloth(STRAW).box(a,0,f,b,y,g);
        B.cloth(CREAM).box(a+0.04,y,f+0.03,b-0.04,y+0.12,g-0.08);
        cover(a+0.02,b-0.02,y+0.15,f+0.02,g-0.58,col,0.13);B.cloth(CREAM).box(a+0.02,y+0.145,g-0.62,b-0.02,y+0.175,g-0.5);
        for(const x of kind==='bed'?[-0.36,0.36]:[0])T('pillow',x,y+0.11,g-0.3,kind==='childbed'?0.8:1);
        if(low&&R()<0.7){B.cloth(pick(CLOTHS));k.quad([a+0.15,y+0.168,f+0.5],[a+0.45,y+0.168,f+0.5],[a+0.45,y+0.168,f+0.2],[a+0.15,y+0.168,f+0.2])}
        else if(R()<0.6)T('blanket',0,y+0.15,f+0.22,0.9);
        if(kind==='childbed'&&R()<0.8)T('doll',0.2,y+0.17,0.1,0.9);
        break}
      case 'cradle':B.wood(wood).box(a,0.22,f,b,0.3,g);for(const j of [f,g-0.05])B.box(a,0.3,j,b,0.55,j+0.05);for(const i of [a,b-0.05])B.box(i,0.3,f,i+0.05,0.55,g);B.cloth(CREAM).ball(0,0.36,0,w*0.4,0.09,d*0.34,8,5);B.m(MAT.SKIN,[0.5,0.3,0.19]).ball(w*0.22,0.45,0,0.07,0.065,0.07,8,6);cover(a+0.07,w*0.1,0.45,f+0.07,g-0.07,cloth,0.06);
        B.wood(beam);for(const i of [a+0.1,b-0.1])B.rod([[i,0.2,f-0.05],[i,0.04,0],[i,0.2,g+0.05]],0.035,4);break;
      case 'hearth':{const st=grand?[0.62,0.58,0.5]:pick([[0.34,0.27,0.19],[0.30,0.16,0.10]]),id=grand?MAT.MARBLE:MAT.STONE;
        // soot up the wall round it
        B.m(MAT.PAINT,[0.06,0.045,0.035],0,0.35);k.quad([b+0.06,1.44,g-0.004],[a-0.06,1.44,g-0.004],[a+0.35,C-0.01,g-0.004],[b-0.35,C-0.01,g-0.004]);
        B.m(id,st).box(a,0,f,a+0.34,1.3,g).box(b-0.34,0,f,b,1.3,g).box(a,0,f-0.18,b,0.08,g);B.m(MAT.STONE,[0.07,0.045,0.035],0,0.3).box(a+0.34,0.08,g-0.06,b-0.34,1.1,g,'n');
        B.m(id,st).box(a,1.08,f,b,1.34,g);B.wood(beam).box(a-0.1,1.34,f-0.08,b+0.1,1.44,g);B.m(id,st.map(v=>v*0.85)).turned(0,1.44,g-0.2,[[0.62,0],[0.36,0.5],[0.34,C-1.44]],4);
        B.wood(beam);for(const [q,e] of [[-0.35,0.25],[-0.2,-0.3],[0.15,0.05]])k.tube([[q,0.14,0.02+e*0.2],[e+0.1,0.25,-0.05]],0.06,{seg:5});
        for(let i=0;i<10;i++){const q=ra(-0.36,0.36),H=ra(0.18,0.5)*(1-Math.abs(q)),r=ra(0.05,0.11);B.glow(i%3?[1,0.45,0.08]:[1,0.75,0.2]).turned(q,0.14,ra(-0.08,0.08),[[r,0],[r*0.7,H*0.45],[0.004,H]],5)}
        B.iron().rod([[-0.6,0.9,-0.04],[0.6,0.9,-0.04]],0.014).rod([[0,0.9,-0.04],[0,0.74,-0.04]],0.008);T('cookpot',0,0.5,-0.04);T('ladle',0.3,1.44,-0.08);
        for(const q of [-0.66,-0.4,0.45,0.7])T(pick(['jug','candle','bowl','oillamp','bottle','mug']),q,1.44,-0.06,0.85);
        if(!grand){T('kettle',-0.55,0.08,f-0.02,0.9);T('bellows',0.62,0.08,f-0.05)}break}
      case 'stove':B.m(MAT.STONE,[0.34,0.17,0.10]).box(a,0,f,b,0.85,g);B.m(MAT.STONE,[0.05,0.03,0.02],0,0.3).box(-0.2,0.15,f-0.012,0.2,0.45,f);B.glow([1,0.4,0.08]).box(-0.14,0.18,f-0.016,0.14,0.3,f-0.012);T('cookpot',-0.3,0.85,0);T('pan',0.3,0.85,0);break;
      case 'table':case 'smalltable':case 'kitchentable':case 'bigtable':{legs(w,d,0.72);board(0.72,w,d,0.07);const y=0.79;
        if(kind==='bigtable'){B.cloth(cloth).box(-0.2,y,f-0.01,0.2,y+0.006,g+0.01).box(a-0.02,0.62,-0.2,a-0.006,y+0.004,0.2).box(b+0.006,0.62,-0.2,b+0.02,y+0.004,0.2);T('candlestick',0,y,0);T('fruitbowl',-0.6,y,0);T('roast',0.6,y,0);
          for(const x of [-0.95,-0.4,0.35,0.95])for(const z of [-0.3,0.3]){T('plate',x,y,z,1.1);T('mug',x+0.17,y,z*0.8,0.8)}}
        else if(kind==='kitchentable'){T('board',-0.3,y,0);T('cookpot',0.4,y,0.05,0.8);T(pick(['fishplate','roast','loaf']),0.05,y,-0.12,0.8);T('mortar',0.1,y,0.15,0.8);T('basket',-0.3,0,0.02,0.9)}
        else if(kind==='table'){for(const [x,z] of [[-0.38,-0.22],[0.38,0.22],[0.38,-0.22],[-0.38,0.22]])if(R()<0.8)meal(x,y,z);T(who==='scholar'?'openbook':pick(['loaf','jug','fruitbowl','rolls']),0,y,0);T(pick(['candle','candlestick','oillamp','jug']),ra(-0.1,0.1),y,0.27,0.85)}
        else{T(pick(['candle','oillamp','candlestick']),0.15,y,0.1);T(who==='old'||who==='widow'?'knitting':who==='scholar'?'openbook':'mug',-0.14,y,-0.05)}
        break}
      case 'desk':legs(w,d,0.72);board(0.72,w,d,0.07);B.wood(wood).box(a+0.05,0.5,f+0.08,b-0.05,0.72,g-0.05,'we');T('openbook',-0.15,0.79,-0.06);T('inkwell',0.25,0.79,0.1);T('scrolls',0.45,0.79,-0.1,0.8);T('candle',-0.55,0.79,0.15);T('bookstack',-0.45,0.79,-0.1);if(who==='goods')T('scales',0.5,0.79,0.16,0.8);break;
      case 'stool':B.wood(top).cyl(0,0.43,0,0.18,0.18,0.05,10);for(let i=0;i<3;i++){const q=i*TAU/3;B.wood(wood).rod([[Math.cos(q)*0.15,0,Math.sin(q)*0.15],[Math.cos(q)*0.08,0.43,Math.sin(q)*0.08]],0.026)}break;
      case 'chair':legs(0.48,0.46,0.44,0.055);board(0.44,0.5,0.48,0.05);B.wood(wood);for(const q of [-0.22,0.17])B.box(q,0.44,0.19,q+0.05,1.05,0.24);B.box(-0.22,0.82,0.19,0.22,1.02,0.235);B.cloth(cloth).box(-0.22,0.49,-0.22,0.22,0.52,0.18);break;
      case 'armchair':{const c=pick(CLOTHS);B.wood(wood);for(const i of [-1,1])for(const j of [-1,1])B.at(i*0.3,0,j*0.26,0.07,0.34,0.07);B.cloth(c).box(-0.34,0.3,-0.32,0.34,0.47,0.3).box(-0.34,0.45,0.2,0.34,1.12,0.32).box(-0.37,0.45,-0.3,-0.25,0.68,0.22).box(0.25,0.45,-0.3,0.37,0.68,0.22);B.ball(0,1.1,0.26,0.34,0.08,0.07,8,4);T('pillow',0,0.45,0.13,0.55);
        if(R()<0.6){B.cloth(pick(CLOTHS));k.quad([-0.33,1.0,0.335],[0.33,1.0,0.335],[0.33,0.5,0.335],[-0.33,0.5,0.335])}break}
      case 'bench':board(0.4,w,d,0.07);B.wood(wood);for(const q of [a+0.14,b-0.2])B.box(q,0,f+0.03,q+0.06,0.4,g-0.03);if(grand)B.cloth(cloth).box(a+0.03,0.47,f+0.02,b-0.03,0.51,g-0.02);else if(R()<0.6)T(pick(['basket','linen','knitting']),a+0.28,0.47,0,0.8);break;
      case 'chest':chestAt(0,w,d);if(who==='merchant'){T('scales',-0.2,0.55,0);T('coins',0.2,0.55,0)}else if(R()<0.7)T(pick(who==='sailor'?['modelboat','shells','ropecoil']:who==='scholar'?['bookstack','scrolls']:['linen','candle','basket','blanket','jug','bowl']),ra(-0.15,0.15),0.55,0,0.85);break;
      case 'strongbox':chestAt(0,w*0.9,d);B.iron();for(const y of [0.14,0.3])B.box(a+0.04,y,f-0.01,b-0.04,y+0.04,f);T('strongbox',-0.18,0.55,0,0.8);T('coins',0.22,0.55,-0.04);break;
      case 'dresser':case 'sideboard':{B.wood(wood).box(a,0,f,b,0.88,g);board(0.88,w+0.04,d,0.06);for(const q of [-1,0,1]){B.wood(top).box(q*w/3-w/6+0.04,0.12,f-0.02,q*w/3+w/6-0.04,0.78,f);B.gold().ball(q*w/3,0.52,f-0.035,0.022)}
        if(kind==='dresser'){B.wood(wood).box(a,0.94,g-0.035,b,1.98,g,'n');for(const y of [1.32,1.72]){B.wood(top).box(a,y,g-0.24,b,y+0.035,g);for(let q=a+0.16;q<b-0.1;q+=0.27){const n=pick(['plate','plate','jug','bowl','mug','bottle']);if(n==='plate'){B.paint(pick([CREAM,[0.08,0.18,0.24],[0.45,0.17,0.07]])).ball(q,y+0.15,g-0.07,0.115,0.115,0.014,10,4)}else T(n,q,y+0.035,g-0.13,0.8)}}for(const q of [a,b-0.05])B.wood(wood).box(q,0.94,g-0.24,q+0.05,1.98,g);T('cheese',-0.35,0.94,-0.02,0.9);T(pick(['jug','basket','loaf']),0.3,0.94,-0.02,0.9)}
        else if(rich){B.m(MAT.WIVER,[0.7,0.72,0.78]);for(const [q,r] of [[-0.62,0.17],[0.62,0.17]])B.ball(q,1.1,g-0.06,r,r,0.02,12,4);B.turned(-0.3,0.94,0,[[0.06,0],[0.11,0.12],[0.04,0.22],[0.07,0.3],[0.05,0.3]],9).turned(0.3,0.94,0,[[0.08,0],[0.02,0.06],[0.13,0.16],[0.12,0.16]],9);T('candlestick',0,0.94,0.02);T('candlestick',-0.66,0.94,-0.05,0.8)}
        else{T('fruitbowl',-0.4,0.94,0);T('jug',0.15,0.94,0);T('candle',0.55,0.94,0)}break}
      case 'shelves':{B.wood(wood);for(const q of [a,b-0.05])B.box(q,0,f,q+0.05,2.0,g);B.box(a,0,g-0.02,b,2.0,g,'n');for(const y of [0.12,0.68,1.24,1.8]){board(y,0,0,0);B.wood(top).box(a,y,f,b,y+0.04,g);
          for(let q=a+0.22;q<b-0.14;q+=0.36){const n=pick(name==='warehouse'?['ropecoil','waterjar','linen','basket','strongbox','bottle']:['jug','basket','cheese','loaf','bottle','bowl','mortar','linen','cookpot','sausages','rolls','waterjar']);if(n==='sausages')continue;T(n,q,y+0.04,0,n==='waterjar'?0.55:n==='basket'?0.75:0.9)}}break}
      case 'washstand':legs(w,d,0.78,0.05);board(0.78,w,d,0.04);T('basin',-0.1,0.82,0);T('jug',0.22,0.82,0.05,0.9);T('bucket',0,0,0,0.8);break;
      case 'waterbutt':T('waterjar',0,0,0);T('ladle',0,0.69,0,0.9);break;
      case 'logs':T('firewood',0,0,0);break;
      case 'corner':T('broom',-0.14,0,g-0.02);T('bucket',0.12,0,-0.02);T('brush',0.05,0,f+0.05);break;
      case 'jars':T('waterjar',-0.3,0,0,0.85);T('waterjar',0.08,0,0.04,0.65);T('jug',0.36,0,-0.05,1.2);break;
      case 'barrels':barrel(B,-w/4,0,0,0.29,0.88);barrel(B,w/4,0,0.0,0.25,0.72);T(pick(['mug','bottle','bowl','ropecoil']),-w/4,0.88,0);break;
      case 'crates':{const n=R();for(const [x,y,z,q] of [[-0.34,0,0,0.66],[0.34,0,0.02,0.6],[n<0.5?-0.3:0.05,0.66,0,0.5]]){const qy=y===0.66&&x>-0.1?0.6:y;B.wood(pick(WOODS)).box(x-q/2,qy,z-q/2,x+q/2,qy+q,z+q/2);B.wood(beam);for(const e of [qy+0.04,qy+q-0.09])B.box(x-q/2-0.012,e,z-q/2-0.012,x+q/2+0.012,e+0.05,z+q/2+0.012)}break}
      case 'sacks':for(const [x,z,q] of [[-0.3,0.02,1],[0.2,-0.03,0.9],[0.02,0.12,0.75]]){const c=pick([[0.29,0.21,0.11],[0.23,0.17,0.095],[0.33,0.26,0.15]]);B.cloth(c).turned(x,0,z,[[0.2*q,0],[0.27*q,0.24*q],[0.2*q,0.55*q],[0.06*q,0.66*q],[0.11*q,0.76*q]],12);B.cloth(beam).ring(x,0.67*q,z,0.065*q,0.012,8,true)}break;
      case 'rack':{B.wood(wood);for(const q of [a,-0.03,b-0.06])for(const z of [f,g-0.06])B.box(q,0,z,q+0.06,2.05,z+0.06);for(const y of [0.1,0.78,1.46]){B.wood(top).box(a,y,f,b,y+0.05,g);
          for(let q=a+0.3;q<b-0.2;q+=0.48){const n=R(),yy=y+0.05;if(n<0.35){const e=ra(0.34,0.46);B.wood(pick(WOODS)).box(q-e/2,yy,-e/2,q+e/2,yy+e,e/2);B.wood(beam).box(q-e/2-0.01,yy+e-0.07,-e/2-0.01,q+e/2+0.01,yy+e-0.03,e/2+0.01)}else if(n<0.55){B.cloth([0.45,0.33,0.16]).ball(q,yy+0.19,0,0.2,0.21,0.21,8,5)}else if(n<0.75)T('waterjar',q,yy,0,0.6);else if(n<0.88){T('linen',q,yy,0,1.1)}else T('ropecoil',q,yy,0,1.1)}}break}
      case 'workbench':{legs(w,d,0.8,0.1);board(0.8,w,d,0.1);B.wood(wood).box(a+0.1,0.2,f+0.1,b-0.1,0.24,g-0.1);T('hammertool',-0.3,0.9,-0.1);T('saw',0.25,1.03,0.1);T('shears',0.0,0.9,0.18);T('mortar',0.6,0.9,0.1,0.8);B.iron().at(b-0.2,0.9,f+0.12,0.16,0.12,0.14);for(let i=0;i<4;i++){B.wood(WOODS[3]).at(ra(a+0.2,b-0.3),0.9,ra(-0.2,0.2),ra(0.1,0.3),0.025,0.05)}T('firewood',-0.3,0.24,0,0.8);break}
      case 'loom':{B.wood(wood);for(const x of [a,b-0.08])for(const z of [f,g-0.08])B.box(x,0,z,x+0.08,z>0?1.5:0.8,z+0.08);B.box(a,1.42,g-0.08,b,1.5,g);B.box(a,0.72,f,b,0.8,f+0.1);
        for(let q=a+0.12,i=0;q<b-0.1;q+=0.09,i++){B.cloth(i%4<2?CREAM:cloth2).rod([[q,0.8,f+0.05],[q,1.43,g-0.04]],0.006)}B.cloth(cloth);k.quad([a+0.1,0.83,f+0.12],[b-0.1,0.83,f+0.12],[b-0.1,0.815,f+0.01],[a+0.1,0.815,f+0.01]);k.quad([a+0.1,1.06,0.05],[b-0.1,1.06,0.05],[b-0.1,0.83,f+0.12],[a+0.1,0.83,f+0.12]);T('yarn',b-0.2,0,f+0.1,0.9);break}
      case 'wheel':B.wood(wood).box(-0.3,0.35,-0.1,0.3,0.42,0.1);for(const x of [-0.25,0.25])B.rod([[x,0,0],[x*0.8,0.36,0]],0.025);B.wood(top).ring(-0.14,0.75,0,0.27,0.022,16);for(let i=0;i<6;i++){const q=i*TAU/6;B.rod([[-0.14,0.75,0],[-0.14+Math.cos(q)*0.27,0.75+Math.sin(q)*0.27,0]],0.01)}B.rod([[-0.14,0.42,0],[-0.14,0.75,0]],0.02);B.rod([[0.28,0.42,0],[0.28,0.78,0]],0.02);B.cloth(CREAM).ball(0.28,0.8,0,0.07,0.1,0.07);T('yarn',0.05,0,-0.12,0.7);break;
      case 'kiln':B.m(MAT.STONE,[0.36,0.15,0.08]).box(a,0,f,b,0.7,g);B.turned(0,0.7,0,[[0.62,0],[0.56,0.45],[0.34,0.75],[0.17,0.85],[0.17,C-0.7]],10);B.m(MAT.STONE,[0.05,0.03,0.02],0,0.3).box(-0.28,0.78,f+0.0,0.28,1.15,f+0.1);B.glow([1,0.42,0.07]).box(-0.2,0.8,f-0.006,0.2,1.0,f);for(const q of [-0.45,0.4])T('waterjar',q,0.7,f+0.14,0.4);break;
      case 'books':{B.wood(wood);for(const q of [a,b-0.05])B.box(q,0,f,q+0.05,2.15,g);B.box(a,0,g-0.02,b,2.15,g,'n');for(let y=0.08;y<2.1;y+=0.4){B.wood(top).box(a,y,f,b,y+0.035,g);if(y<1.9)for(let q=a+0.24;q<b-0.2;q+=0.4)if(R()<0.9)ware(B,'books',R,q,y+0.035,0,1.05)}break}
      case 'bookpile':T('bookstack',-0.1,0,0,1.4);T('bookstack',0.16,0,0.05,1.1);T(pick(['scrolls','openbook','candle']),0.12,0.3,0.03,0.7);break;
      case 'globe':B.wood(wood).cyl(0,0,0,0.22,0.2,0.05,10).cyl(0,0.05,0,0.04,0.04,0.72,6);B.gold().ring(0,1.05,0,0.29,0.012,18).ring(0,1.05,0,0.28,0.01,18,true);B.m(MAT.WIVER,[0.12,0.25,0.42]).ball(0,1.05,0,0.2,0.2,0.2,14,10);break;
      case 'nets':B.wood(wood);for(const x of [a+0.04,b-0.04]){B.rod([[x,0,0],[x,1.15,0]],0.03);B.rod([[x,0,-0.18],[x,0.3,0]],0.02)}T('net',0,1.12,0.04,0.78);T('ropecoil',-0.3,0,-0.02,1);T('basket',0.35,0,-0.02,0.9);break;
      case 'statue':B.m(MAT.MARBLE,[0.6,0.56,0.5]).box(a,0,f,b,0.75,g);B.m(MAT.MARBLE,[0.74,0.71,0.65]).turned(0,0.75,0,[[0.28,0],[0.18,0.55],[0.14,0.85],[0.21,1.1],[0.08,1.22]],10).ball(0,2.12,0,0.13,0.15,0.13,10,7);B.rod([[0.18,1.8,0],[0.36,1.6,-0.05],[0.3,2.05,-0.1]],0.05,6);B.gold().ring(0,2.3,0,0.16,0.016,14,true);break;
      case 'column':B.m(MAT.MARBLE,[0.66,0.60,0.52]).box(a,0,f,b,0.2,g);B.turned(0,0.2,0,[[0.2,0],[0.16,0.1],[0.14,C-0.55],[0.2,C-0.45]],12);B.gold().box(a,C-0.25,f,b,C-0.14,g);break;
      case 'urn':B.m(MAT.MARBLE,[0.45,0.4,0.34]).box(-0.22,0,-0.22,0.22,0.25,0.22);B.m(MAT.GADINIUM,[0.55,0.34,0.14]).turned(0,0.25,0,[[0.1,0],[0.27,0.28],[0.24,0.48],[0.11,0.62],[0.18,0.74],[0.14,0.74]],12);break;
      case 'plant':T('potplant',0,0,0,rich?2:1.7);break;
      case 'trough':B.wood(wood).box(a,0.22,f,b,0.3,g);B.box(a,0.3,f,b,0.55,f+0.06).box(a,0.3,g-0.06,b,0.55,g).box(a,0,f,a+0.09,0.55,g).box(b-0.09,0,f,b,0.55,g);B.m(MAT.WATER,[0.03,0.09,0.11]).box(a+0.08,0.3,f+0.05,b-0.08,0.47,g-0.05,'t');break;
      case 'stall':B.wood(wood);B.at(0,0,f+0.07,0.12,1.7,0.12).at(0,0,g-0.07,0.12,1.45,0.12);for(const y of [0.28,0.68,1.08])B.wood(top).box(-0.035,y,f+0.1,0.035,y+0.2,g-0.1);B.wood(beam).box(-0.05,1.34,f,0.05,1.42,g);break;
      case 'hay':{const tint=()=>STRAW.map((v,i)=>v*[0.8,0.82,0.9][i]*ra(0.75,1.1));for(const [x,y,z,q] of [[-0.3,0,0,0.04],[0.32,0,0.03,-0.07],[0.02,0.34,0,0.1]]){B.cloth(tint());k.push({x,y,z,yaw:q});k.box(-0.3,0,-0.22,0.3,0.34,0.22,{bevel:0.07});B.cloth([0.2,0.13,0.05]);for(const e of [-0.15,0.15])k.box(e-0.012,-0.002,-0.226,e+0.012,0.345,0.226,{faces:'nst'});k.pop()}}
        for(let i=0;i<24;i++){const x=ra(a,b),z=ra(f,g);B.cloth(STRAW.map(v=>v*ra(0.8,1.3))).k.tri([x,ra(0.1,0.5),z],[x+ra(-0.2,0.2),ra(0.3,0.7),z+ra(-0.1,0.1)],[x+0.02,ra(0.1,0.5),z+0.01])}break;
      case 'cart':{B.wood(wood).box(a+0.12,0.55,f+0.55,b-0.12,0.62,g);for(const x of [a+0.12,b-0.16]){B.wood(top).box(x,0.62,f+0.55,x+0.04,1.0,g);B.wood(wood).rod([[x+0.02,0.6,f+0.55],[x+(x<0?0.12:-0.12),0.2,f]],0.035)}B.box(a+0.12,0.62,g-0.04,b-0.12,0.95,g);
        for(const x of [a+0.04,b-0.04]){const P_=[],c=0.45;for(let i=0;i<=16;i++){const q=i/16*TAU;P_.push([x,c+Math.cos(q)*0.42,0.35+Math.sin(q)*0.42])}B.iron().rod(P_,0.03,4);B.wood(beam);for(let i=0;i<8;i++){const q=i/8*TAU;B.rod([[x,c,0.35],[x,c+Math.cos(q)*0.41,0.35+Math.sin(q)*0.41]],0.02)}}
        T('basket',0,0.62,0.4,1.1);for(const q of [-0.2,0.25])B.cloth([0.45,0.33,0.16]).ball(q,0.8,0.85,0.22,0.19,0.26,8,5);break}
      case 'tack':B.wood(beam).box(a,1.55,g-0.05,b,1.65,g);for(let q=a+0.2,i=0;q<b-0.1;q+=0.34,i++){B.wood(WOODS[1]).rod([[q,1.6,g-0.04],[q,1.6,g-0.11]],0.015);if(i%3===2){B.m(MAT.SKIN,[0.14,0.07,0.03]).ball(q,1.25,g-0.1,0.14,0.11,0.09,8,4);B.iron().ring(q,1.02,g-0.08,0.055,0.01,8)}else{B.m(MAT.SKIN,[0.1,0.05,0.025]).rod([[q-0.08,1.6,g-0.1],[q-0.13,1.1,g-0.08],[q,0.92,g-0.07],[q+0.13,1.1,g-0.08],[q+0.08,1.6,g-0.1]],0.017,4);B.iron().ring(q,0.9,g-0.07,0.045,0.008,8)}}break;
      case 'loft':{const y=Math.max(1.98,C-0.72);B.wood(wood).box(a,y,f,b,y+0.07,g);B.wood(beam).box(a,y-0.14,f,b,y,f+0.1);for(const x of [a,b-0.09])B.box(x,0,f,x+0.09,y,f+0.09);
        for(let i=0;i<6;i++){B.cloth(STRAW.map(v=>v*ra(0.7,1.2))).ball(ra(a+0.4,b-0.4),y+0.14,ra(-0.2,0.3),ra(0.3,0.45),ra(0.12,Math.max(0.13,C-y-0.2)),ra(0.3,0.4),7,4)}
        B.wood(top);for(const x of [b-0.55,b-0.18])B.rod([[x,0,f-0.35],[x,y+0.3,f+0.04]],0.025);for(let t=0.15;t<0.95;t+=0.14)B.rod([[b-0.55,y*t,f-0.35+0.39*t*y/(y+0.3)],[b-0.18,y*t,f-0.35+0.39*t*y/(y+0.3)]],0.018);break}
      case 'hoist':{const y=Math.max(1.95,C-1.0);B.wood(beam).box(-0.9,C-0.26,-0.09,0.9,C-0.12,0.09);B.iron().ring(0,C-0.34,0,0.09,0.02,10);B.cloth([0.45,0.32,0.13]).rod([[0,C-0.4,0],[0,y+0.45,0]],0.014);B.rod([[-0.2,y+0.3,-0.2],[0,y+0.46,0],[0.2,y+0.3,0.2]],0.01).rod([[0.2,y+0.3,-0.2],[0,y+0.46,0],[-0.2,y+0.3,0.2]],0.01);B.wood(top).box(-0.22,y,-0.22,0.22,y+0.3,0.22);break}
      case 'stairs':{const n=11,run=w/n,rise=Math.min(0.2,(C-0.75)/n),q=it.side==='left'?1:-1,at=i=>q*(a+i*run);
        for(let i=0;i<n;i++){B.wood(wood).box(Math.min(at(i),at(i+1)),0,f,Math.max(at(i),at(i+1)),(i+1)*rise-0.04,g);B.wood(top).box(Math.min(at(i),at(i+1))-0.015,(i+1)*rise-0.05,f-0.02,Math.max(at(i),at(i+1))+0.015,(i+1)*rise,g)}
        B.wood(beam).rod([[at(0),0.9,f+0.05],[at(n),0.9+n*rise,f+0.05]],0.04,5);for(let i=0;i<n;i+=2)B.rod([[at(i+0.5),(i+1)*rise,f+0.05],[at(i+0.5),(i+1)*rise+0.86,f+0.05]],0.022);
        // the door at the head of the flight, shut
        const y=n*rise,xa=Math.min(at(n-3.6),at(n)),xb=Math.max(at(n-3.6),at(n));B.wood(beam).box(xa,y,g-0.03,xb,C,g);B.paint(dado,0.4).box(xa+0.07,y,g-0.045,xb-0.07,C-0.06,g-0.03);B.gold().ball((xa+xb)/2+0.15,Math.min(C-0.1,y+0.5),g-0.06,0.03);break}
      case 'shutdoor':{const H=Math.min(2.25,C-0.15);B.wood(beam).box(a,0,g-0.06,b,H+0.1,g);B.paint(dado,0.45).box(a+0.09,0,g-0.085,b-0.09,H,g-0.06);B.iron();for(const y of [0.4,H-0.45])B.box(a+0.09,y,g-0.095,b-0.28,y+0.06,g-0.085);B.gold().ball(b-0.2,1.05,g-0.11,0.038);break}
      case 'banner':{const c=pick(CLOTHS);B.wood(beam).box(a,C-0.42,g-0.05,b,C-0.36,g);B.cloth(c).box(a+0.08,0.9,g-0.025,b-0.08,C-0.42,g);B.cloth(GOLD);for(const y of [1.05,C-0.65])B.box(a+0.08,y,g-0.032,b-0.08,y+0.1,g-0.02);B.gold().ball(0,(C+0.5)/2,g-0.03,0.2,0.2,0.025,14,6);break}
      case 'rug':case 'carpet':{const y=kind==='carpet'?0.012:0.009,c=pick(CLOTHS),c2=pick(CLOTHS);B.shade=0.75;B.cloth(c).at(0,y,0,w,0.008,d);B.cloth(GOLD).at(0,y+0.002,0,w-0.2,0.008,d-0.2);B.cloth(c).at(0,y+0.004,0,w-0.32,0.008,d-0.32);B.cloth(c2);
        for(let z=f+0.4;z<g-0.3;z+=0.55){k.quad([-0.2,y+0.014,z],[0,y+0.014,z+0.2],[0.2,y+0.014,z],[0,y+0.014,z-0.2])}B.cloth(CREAM);for(let x=a+0.04;x<b;x+=0.09)for(const [z,e] of [[f,-1],[g,1]])k.tri([x,y,z],[x+0.03,y,z],[x+0.015,y,z+e*0.07]),k.tri([x,y,z],[x+0.015,y,z+e*0.07],[x+0.03,y,z]);break}
      case 'mat':T('mat',0,0,0);if(it.room!==p.entry||Math.hypot(it.x-doorX,it.z-z0)>1.2){T('toyhorse',ra(-0.2,0),0.015,-0.35);T('blocks',0.35,0.015,0.05);T(pick(['ball','top','doll']),-0.38,0.015,0.1)}break;
      case 'crate':B.wood(pick(WOODS)).box(a,0,f,b,0.46,g);B.wood(beam);for(const y of [0.03,0.39])B.box(a-0.012,y,f-0.012,b+0.012,y+0.05,g+0.012);T('candle',-0.14,0.46,0.1);T('bowl',0.1,0.46,-0.08);T('loaf',0.08,0.46,0.14,0.7);T('cookpot',0.0,0,f-0.14,0.7);break;
      case 'toys':T('toyhorse',-0.16,0,0);T('ball',0.14,0,0.08);T('blocks',0.12,0,-0.1,0.8);break;
      case 'cats':T('catbasket',0,0,0);break;
      case 'knit':T('yarn',0,0,0,1.2);T('knitting',0.02,0.13,-0.02);break;
      case 'shoes':T('boots',-0.04,0,0,0.85);T('shoes',0.0,0,0.14,0.8);if(it.kids){T('smallshoes',-0.18,0,0.12);T('smallshoes',-0.3,0,0.02,0.85)}break;
      case 'laundry':T('laundry',0,Math.min(2.4,C-0.3),f-0.08,Math.min(1,(x1-x0)/3));break;
      case 'sconce':B.gold().box(-0.07,1.62,g-0.02,0.07,1.9,g).rod([[0,1.7,g-0.02],[0,1.66,g-0.11],[0,1.72,g-0.14]],0.012).cyl(0,1.72,g-0.14,0.045,0.035,0.02,10);B.paint(CREAM).cyl(0,1.74,g-0.14,0.017,0.017,0.12,8);B.glow([1,0.6,0.18]).ball(0,1.9,g-0.14,0.018,0.04,0.018);break;
      case 'drape':{const c=pick([RED,GREEN,BLUE,PURPLE]),y=Math.min(C-0.3,2.6);B.wood(beam).rod([[a,y,g-0.08],[b,y,g-0.08]],0.022,6);B.gold().ball(a,y,g-0.08,0.04).ball(b,y,g-0.08,0.04);B.cloth(c,0.75);
        for(const [e,dir] of [[a+0.05,1],[b-0.05,-1]])for(let i=0;i<4;i++){const x=e+dir*i*0.075;k.tube([[x,y,g-0.07-(i&1)*0.04],[x-dir*i*0.012,1.05,g-0.06-(i&1)*0.05],[x+dir*i*0.005,0.05,g-0.07-(i&1)*0.05]],0.046,{seg:6,caps:false})}
        B.cloth(GOLD).box(a+0.02,1.0,g-0.135,a+0.28,1.07,g-0.02).box(b-0.28,1.0,g-0.135,b-0.02,1.07,g-0.02);break}
      case 'shrine':T('shrine',0,1.05,g);break;
      case 'chalk':T('chalk',0,ra(0.6,0.8),g);break;
      default:if(THINGS[kind]){const Y={painting:1.6,portrait:1.6,starchart:1.6,mirror:1.45,disc:1.65,shelf:1.45,racks:1.55,pegs:1.55,net:2.05,towel:1.35,saw:1.4}[kind]??1.4;
        T(kind,0,Y,g-0.004);if(kind==='shelf')for(let q=-0.4;q<0.5;q+=0.3)if(R()<0.4)T('herbs',q,Y-0.04,g-0.14,0.7)}
    }
    k.pop();yield;
  }
  B.shade=0.7;B.fine=false;
  {const n=homeTap(p,h);if(n){roomRoot(B,n,h.seed);yield}}
  if(p.straw){for(let i=0;i<150;i++){const x=ra(x0+0.1,x1-0.1),z=ra(z0+0.1,z1-0.1),q=ra(0,TAU),L=ra(0.1,0.28);B.cloth(STRAW.map(v=>v*ra(0.6,1.2)));k.tri([x,0.012,z],[x+Math.cos(q)*L,0.014,z+Math.sin(q)*L],[x+0.03,0.012,z+0.02]);k.tri([x,0.012,z],[x+0.03,0.012,z+0.02],[x+Math.cos(q)*L,0.014,z+Math.sin(q)*L])}}
  // things hung from the beams, toward the back where the fire is
  for(const r of rooms){
    const list=r.kind==='kitchen'||r.kind==='cookroom'?['onions','herbs','herbs','sausages','onions','herbs']:r.kind==='pantry'?['onions','sausages','herbs','onions']:r.kind==='living'&&!grand&&who!=='merchant'?['herbs','onions','herbs']:null;if(!list)continue;
    list.forEach((n,i)=>T(n,r.x0+(r.x1-r.x0)*(i+0.6)/(list.length+0.2),C-0.14,r.z1-0.75-(i&1)*0.3,0.85));
  }
  // the lamps (the fire is its own)
  for(const [x,y,z,,fire] of p.lamps){if(fire)continue;B.shade=0.9;B.iron().rod([[x,C,z],[x,y+0.22,z]],0.008,3);
    if(grand){B.gold().ring(x,y+0.05,z,0.42,0.022,16,true).ring(x,y+0.3,z,0.2,0.016,12,true);for(let i=0;i<8;i++){const q=i*TAU/8,c=Math.cos(q)*0.42,sn=Math.sin(q)*0.42;B.gold().rod([[x,y+0.34,z],[x+c,y+0.05,z+sn]],0.008);B.paint(CREAM).cyl(x+c,y+0.06,z+sn,0.016,0.016,0.08,5);B.glow([1,0.6,0.18]).ball(x+c,y+0.18,z+sn,0.018,0.04,0.018,5,3);B.m(MAT.WIVER,[0.7,0.8,0.9]).turned(x+c*0.7,y-0.08,z+sn*0.7,[[0.001,0],[0.022,0.05],[0.001,0.09]],5)}}
    else{B.gold().turned(x,y+0.12,z,[[0.15,0],[0.03,0.1]],6);B.glow([1,0.45,0.12]).at(x,y-0.09,z,0.13,0.2,0.13);B.gold().at(x,y-0.12,z,0.17,0.03,0.17)}}
  // ---- after dark: the covers drawn up over whoever sleeps ----
  for(const q of p.spots){if(q.act!=='lie')continue;const N=brush(night,s,true),child=q.bed==='childbed',low=q.bed==='pallet';N.shade=0.6;
    night.push({x:h.x,y:h.floorY,z:h.z,yaw:h.yaw});night.push({x:q.x,z:q.z,yaw:q.yaw});
    const base=low?0.24:child?0.43:0.48,crest=low?0.27:0.31,za=child?-0.6:-0.92,zb=child?0.18:0.36,w=child?0.34:0.4,col=low?[0.28,0.19,0.12]:pick(CLOTHS),nx=6,nz=6;N.cloth(col);
    const pt=(i,j)=>{const u=i/nx*2-1,v=j/nz;return [u*w,base+(1-u*u)*crest*(0.65+0.35*v)+Math.sin(u*5+v*9)*0.012,za+(zb-za)*v]};
    for(let i=0;i<nx;i++)for(let j=0;j<nz;j++)night.quad(pt(i,j+1),pt(i+1,j+1),pt(i+1,j),pt(i,j));
    N.cloth(CREAM);for(let i=0;i<nx;i++){const a=pt(i,nz),b=pt(i+1,nz),up=v=>[v[0],v[1]+0.015,v[2]-0.1];night.quad([a[0],a[1]+0.012,a[2]],[b[0],b[1]+0.012,b[2]],up(b),up(a))}
    night.pop();night.pop()}
  k.pop();
}

/* ---------- the asset catalog ---------- */
export function houseInside({style=0,district=0,seed=0.37}={}){
  const h={i:0,x:0,z:0,y:0,w:8.5,d:9,yaw:0,floors:3,style,seed,district,flags:0,C:3,g:0.2,floorY:0,oh:2.45,open:1.3,doorX:1.4,front:{nb:3,bw:2.83,shop:false,types:['window','door','window'],oh:2.45}};
  const k=new Kit();for(const it=homeModel(k,new Kit(),h);!it.next().done;);return k.build();
}
