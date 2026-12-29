// What makes a courtyard house of Aritor out of its three plain houses (src/aritor/courts.js): the wall to the street with its arched gate
// or its railing, the arcade before the back house, the pergola and the clipped trees. The mesh format of docs/aritor.md; y 0 the paving, -z the street.
import {Kit,MAT} from './aritor-kit.js';
import {TAU} from '../lib/math.js';
import {mulberry32} from '../lib/rng.js';
import {column,marble,COL} from './aritor-masonry.js';
import {strew} from './aritor-gardens.js';
import {inner,GATE_W,ARCADE,WALL_T,arcadeColumns,pergolaPosts} from '../aritor/courts.js';
import {lotLook} from '../aritor/material.js';

const COPE=[.56,.49,.38],IRON=[.028,.028,.032],HEDGE=[.04,.1,.03],LEAF=[[.05,.12,.03],[.07,.15,.035],[.035,.085,.028]],BLOOM=[[.42,.06,.4],[.7,.1,.28],[.75,.6,.2],[.55,.6,.8]];
const lumpy=p=>(x,y,z)=>1+.05*Math.sin(x*9+p)*Math.sin(z*8+p*2)+.04*Math.sin(y*11+p);

export function* courtSteps(c,lod=0){
  const k=new Kit(),r=mulberry32(c.seed*7919|0),{hw,z0,z1}=inner(c),noble=c.kind==='noble',look=lotLook(noble?1:5,c.seed,c.district??-1),zw=-c.d/2+WALL_T/2,g=GATE_W/2,near=lod===0;
  const wall=(v=1)=>k.mat(look.wall.id,{color:look.wall.color.map(q=>q*v),seed:c.seed}),stone=(v=1)=>k.mat(MAT.STONE,{color:COPE.map(q=>q*v),seed:c.seed}),iron=()=>k.mat(MAT.PAINT,{color:IRON,seed:.5}),timber=()=>k.mat(MAT.TIMBER,{color:[.17,.105,.06],seed:c.seed});
  /* the wall to the street */
  const H=noble?3.1:1.05,GH=noble?3.75:3.1,jamb=.62;
  for(const s of [-1,1]){const a=s<0?-hw:g+jamb,b=s<0?-g-jamb:hw;
    wall(.97);const m=(a+b)/2,w=.62,za=zw-WALL_T/2,zb=zw+WALL_T/2;
    // (an opening with a grate in it either side of the gate, for whoever passes to look in)
    if(noble){k.box(a,-1.2,za,b,1.3,zb,{faces:'nst'});k.box(a,2.42,za,b,H,zb,{faces:'nsb'});k.box(a,1.3,za,m-w,2.42,zb,{faces:'nse'});k.box(m+w,1.3,za,b,2.42,zb,{faces:'nsw'})}else k.box(a,-1.2,za,b,H,zb,{faces:'ns'});stone(.72);k.box(a,-1.2,zw-WALL_T/2-.06,b,.42,zw+WALL_T/2+.06,{faces:'nst'});
    if(noble){k.mat(MAT.TILE,{color:look.roof.color,seed:c.seed});if(look.roof.id===MAT.LEAD)k.mat(MAT.TILE,{color:[.42,.13,.055],seed:c.seed});
      k.quad([b,H,zw-.42],[a,H,zw-.42],[a,H+.3,zw],[b,H+.3,zw]);k.quad([a,H,zw+.42],[b,H,zw+.42],[b,H+.3,zw],[a,H+.3,zw]);wall(.7);k.quad([a,H,zw-.42],[b,H,zw-.42],[b,H,zw+.42],[a,H,zw+.42]);
      if(near){stone();for(const e of [-1,1]){const z=zw+e*(WALL_T/2+.03);k.box(m-w-.16,1.15,z-.05,m+w+.16,1.3,z+.05);k.box(m-w-.16,2.42,z-.05,m+w+.16,2.57,z+.05);k.box(m-w-.16,1.3,z-.05,m-w,2.42,z+.05);k.box(m+w,1.3,z-.05,m+w+.16,2.42,z+.05);
        iron();for(let i=1;i<6;i++)k.cyl(m-w+2*w*i/6,1.3,z,.017,.017,1.12,5,{caps:false});stone()}}}
    else{stone();k.box(a,H,zw-WALL_T/2-.07,b,H+.14,zw+WALL_T/2+.07);if(lod<2){iron();k.rail([[a,H+.14,zw],[b,H+.14,zw]],{h:.95,style:'iron',spacing:near?.17:.5})}
      const n=2;for(let i=0;i<=n;i++){const x=a+(b-a)*i/n;stone(.95);k.box(x-.2,-1,zw-.33,x+.2,H+1.2,zw+.33,{bevel:near?.03:0});k.box(x-.27,H+1.2,zw-.4,x+.27,H+1.34,zw+.4)}}}
  /* the gate */
  wall();k.push({x:0,y:0,z:zw});k.arch(GATE_W,2.75,WALL_T+.16,jamb,{top:GH,voussoirs:near,seg:near?16:7,stone:{id:MAT.STONE,color:COPE}});k.pop();
  const X=g+jamb;if(noble){stone();k.box(-X-.12,GH-.2,zw-.5,X+.12,GH-.04,zw+.5);marble(k,COL.warm);const y=GH-.04;k.poly([[X+.18,y,zw-.42],[-X-.18,y,zw-.42],[0,y+.85,zw-.42]],[0,0,-1]);k.poly([[-X-.18,y,zw+.42],[X+.18,y,zw+.42],[0,y+.85,zw+.42]],[0,0,1]);
    stone(.9);for(const s of [1,-1]){const P=[[0,y+.85,zw+.5],[s*(X+.24),y,zw+.5],[s*(X+.24),y,zw-.5],[0,y+.85,zw-.5]];if(s<0)P.reverse();k.quad(...P)}if(near){marble(k,COL.warm);k.sphere(0,y+1.03,zw,.2,.24,.2,{seg:10,rings:7})}}
  else{k.mat(MAT.TILE,{color:look.roof.color,seed:c.seed});k.gable(-X,zw-.36,X,zw+.36,GH,.42,{over:.2,ridge:near,axis:'x',end:{id:look.wall.id,color:look.wall.color}})}
  if(lod<2){iron();   // the grille: two leaves, shut, or folded back against the jambs
    for(const s of [-1,1]){k.push(c.open?{x:s*(g-.05),y:0,z:zw+.1,yaw:s*1.45}:{x:s*(g-.05),y:0,z:zw});const w=g-.08,n=near?7:3,top=t=>1.38+Math.sqrt(Math.max(0,1-(1-t)*(1-t)))*(c.open?.55:.92)+.05;
      for(let i=0;i<=n;i++){const t=i/n,x=-s*w*t;k.cyl(x,.08,0,.017,.017,top(t),5,{caps:false});if(near)k.sphere(x,.1+top(t),0,.03,.055,.03,{seg:5,rings:3})}
      for(const y of [.14,1.05,1.42])k.box(Math.min(0,-s*w),y,-.02,Math.max(0,-s*w),y+.045,.02);k.pop()}}
  yield;
  /* the arcade before the back house: arches on columns under a lean-to roof */
  const zf=z1-ARCADE,xs=[-hw,...arcadeColumns(c),hw],Y=3.12,R=3.72;
  for(const x of arcadeColumns(c))column(k,x,0,zf,2.05,.17,lod,{color:noble?COL.white:COL.warm,flutes:0});
  for(let i=0;i<xs.length-1;i++){const a=xs[i],b=xs[i+1],w=b-a,side=.13;wall();k.push({x:(a+b)/2,y:2.05,z:zf});k.arch(w-side*2,.86,.34,side,{top:Y-2.05,voussoirs:false,seg:near?14:6,rise:.86});k.pop()}
  if(near)for(const x of [xs[0]+.1,xs.at(-1)-.1]){stone();k.box(x-.1,0,zf-.17,x+.1,2.05,zf+.17,{faces:'nsew'})}
  stone();k.box(-hw,Y,zf-.26,hw,Y+.1,zf+.17,{faces:'nstb'});
  k.mat(MAT.TILE,{color:look.roof.id===MAT.LEAD?[.42,.13,.055]:look.roof.color,seed:c.seed});k.quad([hw,Y+.1,zf-.42],[-hw,Y+.1,zf-.42],[-hw,R,z1+.02],[hw,R,z1+.02]);
  timber();k.quad([-hw,Y+.04,zf-.4],[hw,Y+.04,zf-.4],[hw,R-.05,z1],[-hw,R-.05,z1]);
  if(near)for(let x=-hw+.4;x<hw-.2;x+=.75)k.tube([[x,Y,zf+.1],[x,R-.13,z1]],.05,{seg:4,caps:false});
  // one lamp in the middle bay
  if(lod<2){iron();k.cyl(0,2.72,zf+1.2,.01,.01,.55,4,{caps:false});k.box(-.13,2.68,zf+1.07,.13,2.73,zf+1.33);k.box(-.13,2.34,zf+1.07,.13,2.38,zf+1.33);k.mat(MAT.FADDRAS,{y:.16,color:[1,.16,.07],seed:c.seed});k.box(-.09,2.38,zf+1.11,.09,2.68,zf+1.29)}
  yield;
  /* the pergola over the walk */
  if(c.form==='pergola'){const P=pergolaPosts(c),a=P[0][1],b=P.at(-1)[1];
    for(const [x,z] of P){marble(k,COL.warm);k.box(x-.2,0,z-.2,x+.2,.4,z+.2,{faces:'nswet'});k.cyl(x,.4,z,.13,.11,1.95,near?10:5,{caps:false})}
    timber();for(const s of [-1,1])k.box(s*1.35-.07,2.35,a-.45,s*1.35+.07,2.51,b+.45);
    if(lod<2)for(let z=a-.3;z<=b+.31;z+=near?.55:1.1)k.box(-1.85,2.51,z-.04,1.85,2.63,z+.04);
    k.mat(MAT.LEAVES,{color:HEDGE,y:.03,seed:.3});if(lod){k.quad([-1.6,2.7,b+.4],[1.6,2.7,b+.4],[1.6,2.7,a-.4],[-1.6,2.7,a-.4]);k.quad([1.6,2.62,b+.4],[-1.6,2.62,b+.4],[-1.6,2.62,a-.4],[1.6,2.62,a-.4])}
    else for(let z=a-.2;z<b+.3;z+=.5){for(const x of [-1.2,-.4,.4,1.2])if(r()<.8)strew(k,r,[x+(r()-.5)*.4,2.62,z],.42,.17,20,.11,LEAF);if(r()<.5)strew(k,r,[(r()<.5?-1:1)*(1.3+r()*.3),2.35,z],.16,.4,10,.08,c.seed<.5?[BLOOM[0],BLOOM[1]]:[BLOOM[3],BLOOM[2]],MAT.PAINT)}
    if(near)for(const [x,z] of P)if(r()<.7){k.mat(MAT.TIMBER,{color:[.09,.065,.04],seed:r()});k.tube(Array.from({length:12},(_,i)=>{const q=i/11,t=q*6;return [x+Math.cos(t)*.16,q*2.5,z+Math.sin(t)*.16]}),.025,{seg:5});strew(k,r,[x,1.7,z],.24,.8,26,.08,LEAF)}
    yield}
  /* clipped trees: a ball, or two, on a straight stem */
  for(const [x,z,s] of c.trees||[]){const two=c.pitch&&s>1,R0=.62*s;k.mat(MAT.TIMBER,{color:[.12,.08,.05],seed:s});k.cyl(x,.1,z,.07,.055,2.1*s,near?7:4,{caps:false});
    for(const [y,q] of two?[[1.35*s,R0*.85],[2.45*s,R0*.6]]:[[1.95*s,R0]]){k.mat(MAT.LEAVES,{color:HEDGE,y:.02,seed:s});k.sphere(x,y,z,q,q,q,{seg:near?16:lod?6:9,rings:near?11:lod?4:6,noise:near?lumpy(x):null});
      if(near){strew(k,r,[x,y,z],q*.97,q*.97,150,.06,LEAF,MAT.LEAVES,{wind:.02});if(c.seed>.6)strew(k,r,[x,y,z],q,q,16,.05,[[.8,.38,.04]],MAT.PAINT)}}yield}
  return yield*k.buildSteps();
}
export function courtyard({seed=1,kind='noble',form='fountain',open=true,lod=0}={}){
  const s=kind==='noble'?{w:33,d:33,back:9.5,side:7.2}:{w:34,d:31,back:9,side:7},it=courtSteps({...s,kind,form,open,pitch:seed%2,seed:(seed*.37)%1,trees:[[-5,-9,1],[5,-9,1.05],[-5,0,1],[5,0,1.1]]},lod);for(;;){const q=it.next();if(q.done)return q.value}
}
