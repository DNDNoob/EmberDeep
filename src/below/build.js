// The gallery, the lab behind its glass, the stairs and the room at the foot of them, as they look. Placement only: the plan is plan.js, the models are src/assets/below.js, what is
// behind the windows is scenes.js. Built in steps (each a function), so that it can be done a piece a frame while the elevator is on its way.
import * as THREE from 'three';
import {glow,painted,glass} from '../lib/materials.js';
import {hash2,valueNoise2} from '../lib/rng.js';
import {lone,canvasArt,board,rot} from '../assets/carnival-kit.js';
import {oldElevatorModel} from '../assets/kart-deep.js';
import {brainJarsModel,openJarModel,coldCabinetsModel,jarSpots,CABINET,labRobotModel,brainScannerModel,labScreenModel,labBenchModel,labTankModel,followerModel} from '../assets/below.js';
import {cabZ,CABS,STOP,GALLERY,LAB,SCANNER,BENCH,TANK,STAIRS,FOOT,SHOW,onStairs} from './plan.js';

const Q90=Math.PI/2,TILE=0xe9eff1;
// ---- surfaces: painted once, a few hundred pixels each
const tex=(w,h,draw,rx,ry)=>{const t=canvasArt(w,h,draw).tex;t.wrapS=t.wrapT=THREE.RepeatWrapping;t.repeat.set(rx,ry);return t};
const tiles=(rx,ry)=>tex(256,256,(g,w)=>{for(let j=0;j<4;j++)for(let i=0;i<4;i++){const v=232+Math.round(14*hash2(i,j,2));g.fillStyle=`rgb(${v-6},${v},${v+2})`;g.fillRect(i*64,j*64,64,64)}g.strokeStyle='#a9b6ba';g.lineWidth=2.5;for(let i=0;i<=4;i++){g.beginPath();g.moveTo(i*64,0);g.lineTo(i*64,w);g.moveTo(0,i*64);g.lineTo(w,i*64);g.stroke()}},rx,ry);
const concrete=()=>tex(512,512,(g,w)=>{
  const d=g.createImageData(w,w);for(let j=0;j<w;j++)for(let i=0;i<w;i++){const n=0.4*valueNoise2(i/60,j/75,1)+0.25*valueNoise2(i/17,j/21,2)+0.15*valueNoise2(i/4,j/4,3)+0.14*hash2(i,j,4),run=0.22*Math.max(0,valueNoise2(i/9,j/160,7)-0.5)*(1-j/w),v=(0.66+0.4*n-run)*196;d.data.set([v*0.96,v*0.98,v,255],(j*w+i)*4)}g.putImageData(d,0,0);
  g.strokeStyle='rgba(12,14,17,.75)';g.lineWidth=5;g.strokeRect(0,0,w,w);g.strokeStyle='rgba(12,14,17,.4)';g.lineWidth=2;g.beginPath();g.moveTo(0,w/2);g.lineTo(w,w/2);g.stroke();g.fillStyle='rgba(10,11,13,.7)';for(const x of [56,w-56])for(const y of [56,w/2-56,w/2+56,w-56]){g.beginPath();g.arc(x,y,9,0,7);g.fill()}},1,1);
/** A mesh from quads [a,b,c,d] (corners in turn) with uvs. */
function skin(quads,mat){
  const pos=[],uv=[],idx=[];for(const [P,U] of quads){const o=pos.length/3;for(const p of P)pos.push(...p);for(const u of U)uv.push(...u);idx.push(o,o+1,o+2,o,o+2,o+3)}
  const g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.Float32BufferAttribute(pos,3));g.setAttribute('uv',new THREE.Float32BufferAttribute(uv,2));g.setIndex(idx);g.computeVertexNormals();return new THREE.Mesh(g,mat);
}
const plane=(w,h,mat,x,y,z,rx,ry=0)=>{const m=new THREE.Mesh(new THREE.PlaneGeometry(w,h),mat);m.position.set(x,y,z);m.rotation.set(rx,ry,0,'YXZ');return m};

export const WINDOW={w:3.5,y0:0.3,y1:2.3,out:STAIRS.r1+0.16};
/** {group, gallery, lab, stairs, foot, steps:[fn...], and the parts that move once their step has run}. low: a plainer one. name: whose jar is waiting. */
export function planBelow({low=false,name=''}={}){
  const g=new THREE.Group(),gallery=new THREE.Group(),lab=new THREE.Group(),shaft=new THREE.Group(),foot=new THREE.Group(),out={group:g,gallery,lab,stairs:shaft,foot,panes:[],bulbs:[],rows:[]};g.add(gallery,lab,shaft,foot);lab.position.set(LAB.at.x,0,LAB.at.z);
  const lamp=new THREE.PointLight(0xffd9a0,0,16,1.6);lamp.position.set(STOP.x,4.3,STOP.z+1.2);g.add(lamp);out.lamp=lamp;   // as many lamps as the hall above has, so nothing has to be compiled again
  const {w,l:L,h}=LAB,mid=L/2,G=GALLERY,door=G.door,z1=G.z1;
  // where the cabinets stand: down both sides and across the far end, and all of it again on top
  const cabs=[],put=(x,z,ry)=>cabs.push([x,z,ry]);for(const s of [-1,1])for(let i=0;i<CABS;i++)put(s*(w-CABINET.d/2),cabZ(i),-s*Q90);for(let i=0;i<7;i++)put((i-3)*2.16,L-CABINET.d/2,Math.PI);
  const row=(y,q=cabs)=>q.map(([x,z,ry])=>({x,y,z,ry})),UP=2.95,sides=[Q90,-Q90,Math.PI];
  out.steps=[
    ()=>{ // the shell of the lab
      const floor=new THREE.MeshStandardMaterial({map:tiles(w,L/2),roughness:0.16,metalness:0.02}),wall=painted({roughness:0.6,color:TILE,vertexColors:false}),lid=painted({roughness:0.9,color:0xdfe7ea,vertexColors:false});
      lab.add(plane(2*w,L,floor,0,0,mid,-Q90),plane(2*w,L,lid,0,h,mid,Q90),plane(L,h,wall,-w,h/2,mid,0,Q90),plane(L,h,wall,w,h/2,mid,0,-Q90),plane(2*w,h,wall,0,h/2,L,0,Math.PI));
      lab.add(lone(b=>{   // the walk along the upper cabinets, its rail, the lines on the floor
        for(const s of [-1,1]){b.box(0xc2cdd2,s*(w-0.6),2.8,mid,1.2,0.07,L);b.box(0x9aa6ad,s*(w-1.22),3.75,mid,0.035,0.035,L);for(let i=0;i<=8;i++)b.box(0x9aa6ad,s*(w-1.22),3.3,0.1+(L-0.2)*i/8,0.03,0.95,0.03);b.box(0x2f8f96,s*6.05,0.003,mid,0.07,0.006,L-2);b.box(0x2f8f96,s*5.92,0.003,mid,0.03,0.006,L-2)}
        b.box(0xc2cdd2,0,2.8,L-0.6,2*w-2.4,0.07,1.2);b.box(0x9aa6ad,0,3.75,L-1.22,2*w-2.4,0.035,0.035);b.ring(0x2f8f96,SCANNER.x,0.004,SCANNER.z,1.62,0.02,rot(Q90));
        for(const x of [-2.9,2.9])for(let i=0;i<4;i++)b.box(0xf4f8fa,x,h-0.03,3+i*6,1.5,0.06,2.9);
      }));
      const light=glow({color:new THREE.Color(1.55,1.7,1.78)});for(const x of [-2.9,2.9])for(let i=0;i<4;i++)lab.add(plane(1.3,2.7,light,x,h-0.065,3+i*6,Q90));
    },
    ()=>{out.cabinets=coldCabinetsModel(row(0));lab.add(out.cabinets,coldCabinetsModel(row(UP)))},
    ...[0,UP].flatMap(y=>sides.map(side=>()=>{const spots=row(y,cabs.filter(q=>q[2]===side)).flatMap(jarSpots),m=brainJarsModel(spots,{detail:y||low?0:1,lit:0.36});lab.add(m);if(!y)out.rows.push({m,spots})})),
    ()=>{
      const at=(m,q,ry=0,y=0)=>{m.position.set(q.x,y,q.z);m.rotation.y=ry;lab.add(m);return m};
      out.scanner=at(brainScannerModel(),SCANNER);at(labBenchModel({name}),BENCH);out.tank=at(labTankModel(),TANK);out.screens=['map','wave'].map((kind,i)=>{const m=at(labScreenModel({kind}),{x:i?-3.7:3.7,z:8.2},i?-0.3:0.3,3.85);m.rotation.order='YXZ';m.rotation.x=0.1;return m});
    },
    ()=>{out.robot=labRobotModel();lab.add(out.robot);out.jar=openJarModel();lab.add(out.jar);out.held=openJarModel();out.held.position.y=-0.22;out.held.rotation.y=Math.PI;out.robot.userData.hold.add(out.held);out.lift=oldElevatorModel();out.lift.position.set(STOP.x,0,STOP.z);gallery.add(out.lift)},
    ()=>{ // the gallery: dark, so that all there is to look at is through the glass
      const {x0,x1,z0,h:H,glass:q}=G,mx=(x0+x1)/2,WX=x1-x0,dark=c=>painted({color:c,vertexColors:false,roughness:0.55}),cx=(q.x0+q.x1)/2,QW=q.x1-q.x0,QH=q.y1-q.y0;
      gallery.add(plane(WX,z1-z0,new THREE.MeshStandardMaterial({color:0x101418,roughness:0.24,metalness:0.1}),mx,0,(z0+z1)/2,-Q90),plane(WX,z1-z0,dark(0x0a0c0e),mx,H,(z0+z1)/2,Q90),plane(z1-z0,H,dark(0x14191d),x0,H/2,(z0+z1)/2,0,Q90),plane(z1-z0,H,dark(0x14191d),x1,H/2,(z0+z1)/2,0,-Q90));
      gallery.add(lone(b=>{
        const C=0x20272d,T=0.3,wall=(a,c,y0,y1,z)=>{if(c-a>0.01&&y1-y0>0.01)b.box(C,(a+c)/2,(y0+y1)/2,z,c-a,y1-y0,T)},zw=z1+T/2;
        wall(x0,-door.w,0,H,zw);wall(-door.w,door.w,door.h,H,zw);wall(door.w,q.x0,0,H,zw);wall(q.x0,q.x1,0,q.y0,zw);wall(q.x0,q.x1,q.y1,H,zw);wall(q.x1,x1,0,H,zw);
        wall(x0,STOP.x-2.42,0,H,z0-T/2);wall(STOP.x+2.42,x1,0,H,z0-T/2);wall(STOP.x-2.42,STOP.x+2.42,4.4,H,z0-T/2);
        // the frame, the sill, a rail to lean on, ribs down the back wall, a bench to sit and watch from
        const F=0x3b444b;b.box(F,cx,q.y0-0.03,z1-0.02,QW+0.3,0.09,0.4);b.box(F,cx,q.y1+0.03,z1+0.1,QW+0.3,0.09,0.34);for(const [u,k] of [[0,0.14],[0.2,0.07],[0.8,0.07],[1,0.14]])b.box(F,q.x0+QW*u,(q.y0+q.y1)/2,z1+0.12,k,QH,0.12);
        
        for(let x=x0+1.4;x<x1;x+=1.9)if(Math.abs(x-STOP.x)>2.7)b.box(0x1d2328,x,H/2,z0+0.03,0.12,H,0.06);for(const x of [11.4,22.4]){b.box(0x2a2422,x,0.46,z0+0.2,2.3,0.07,0.38);for(const s of [-1,1])b.box(0x1d2328,x+s*0.95,0.22,z0+0.2,0.07,0.44,0.34)}
      }));
      const pane=new THREE.Mesh(new THREE.PlaneGeometry(QW,QH),glass({basic:true,color:0xbfe4ee,opacity:0.035,side:THREE.DoubleSide}));pane.position.set(cx,(q.y0+q.y1)/2,z1+0.12);pane.renderOrder=6;gallery.add(pane);out.pane=pane;
      out.rail=lone(b=>{for(let i=0;i<=8;i++)b.bar(0x2a3036,[q.x0+0.2+(QW-0.4)*i/8,0,z1-0.32],[q.x0+0.2+(QW-0.4)*i/8,1.02,z1-0.32],0.02,8);b.bar(0x59636b,[q.x0,1.04,z1-0.32],[q.x1,1.04,z1-0.32],0.032,10)});gallery.add(out.rail);
      const small=glow({color:new THREE.Color(0.5,0.95,1.05)});for(let x=door.w+0.9;x<q.x0;x+=1.5)gallery.add(plane(0.5,0.035,small,x,0.16,z1-0.004,0,Math.PI));   // a line of little lights to the door, and light round the door
      for(const s of [-1,1])gallery.add(plane(0.03,door.h,small,s*(door.w+0.07),door.h/2,z1-0.004,0,Math.PI));gallery.add(plane(2*door.w+0.17,0.03,small,0,door.h+0.05,z1-0.004,0,Math.PI));
    },
    ()=>{ // cold air, lying along the floor in front of the cabinets
      const t=canvasArt(128,64,(c,W,H)=>{const q=c.createRadialGradient(W/2,H/2,2,W/2,H/2,W/2);q.addColorStop(0,'rgba(255,255,255,.5)');q.addColorStop(1,'rgba(255,255,255,0)');c.fillStyle=q;c.fillRect(0,0,W,H)}).tex,m=new THREE.MeshBasicMaterial({map:t,color:0xd8f2fa,transparent:true,opacity:0.3,depthWrite:false}),N=low?14:30;
      const fog=out.fog=new THREE.InstancedMesh(new THREE.PlaneGeometry(3.4,1.6).rotateX(-Q90),m,N);fog.frustumCulled=false;fog.renderOrder=4;lab.add(fog);
    },
    ()=>{ // the shaft: one tall round wall with holes in it for the windows and the two doors
      const R=STAIRS.r1,rise=STAIRS.rise,top=4.2,low0=FOOT.y-0.2,cuts=[0,9,13,21,29,37,45,53,61,69,77,81],cols=[];for(let q=0;q<4;q++)for(const c of cuts)cols.push((q*90+c)*Math.PI/180);
      const holes=k=>{const list=[];for(let i=0;i<=STAIRS.n;i++)if(i%4===k)list.push(i===0?[0,STAIRS.exit.h,9]:i===STAIRS.n?[-i*rise,-i*rise+STAIRS.exit.h,9]:[-i*rise+WINDOW.y0,-i*rise+WINDOW.y1,13]);return list};
      const quads=[],P=(a,y)=>[Math.sin(a)*R,y,STAIRS.z-Math.cos(a)*R],U=(a,y)=>[a*R/3.2,y/3.2];
      cols.forEach((a,i)=>{const b=i<cols.length-1?cols[i+1]:2*Math.PI,m=(a+b)/2*180/Math.PI,k=Math.round(m/90),off=Math.abs(m-k*90),open=holes(k%4).filter(q=>off<q[2]).sort((x,y)=>y[0]-x[0]);let y=top;
        for(const [y0,y1] of [...open,[low0-1,low0]]){if(y>y1)for(let v=y;v>y1+1e-3;v-=7.2){const e=Math.max(y1,v-7.2);quads.push([[P(a,e),P(a,v),P(b,v),P(b,e)],[U(a,e),U(a,v),U(b,v),U(b,e)]])}y=y0}});
      const stone=new THREE.MeshStandardMaterial({map:concrete(),roughness:0.86,metalness:0,side:THREE.DoubleSide});shaft.add(skin(quads,stone));out.stone=stone;
      const lidTex=new THREE.Mesh(new THREE.CircleGeometry(R,40).rotateX(Q90),painted({color:0x23272b,vertexColors:false,roughness:1}));lidTex.position.set(0,top,STAIRS.z);shaft.add(lidTex);
      // the way in from the gallery, and the two halves of the door that slides across it
      out.slide=[-1,1].map(s=>{const m=lone(b=>{b.box(0x4a545b,s*door.w/2,door.h/2,0,door.w,door.h,0.07);b.box(0x9aa6ad,s*0.02,door.h/2,0,0.04,door.h,0.09);b.box(0x2f8f96,s*door.w/2,1.15,0,door.w,0.05,0.08)});m.position.z=z1+0.16;m.userData.s=s;gallery.add(m);return m});
      const D=door,y=[0,D.h];for(const s of [-1,1])shaft.add(skin([[[[s*D.w,0,z1],[s*D.w,D.h,z1],[s*D.w,D.h,8.2],[s*D.w,0,8.2]],[[0,0],[0,1],[1,1],[1,0]]]],stone));shaft.add(skin([[[[-D.w,0.004,z1],[D.w,0.004,z1],[D.w,0.004,8.2],[-D.w,0.004,8.2]],[[0,0],[1,0],[1,1],[0,1]]],[[[-D.w,D.h,z1],[D.w,D.h,z1],[D.w,D.h,8.2],[-D.w,D.h,8.2]],[[0,0],[1,0],[1,1],[0,1]]]],stone));
    },
    ()=>{ // the steps, the landings, the rail
      const {r0,r1,flat,n:N,steps:K}=STAIRS,wedge=(b,c,a0,a1,y,t)=>{const s=new THREE.Shape(),A=a=>a-Q90,k=4;s.absarc(0,0,r1+0.02,A(a0),A(a1),false);s.absarc(0,0,r0,A(a1),A(a0),true);const G=new THREE.ExtrudeGeometry(s,{depth:t,bevelEnabled:false,curveSegments:k});G.rotateX(Q90);b.add(G,c,0,y,STAIRS.z)};
      const turn=Q90,EDGE=0x8f9396,SLAB=0x54585c;
      for(let part=0;part<4;part++)shaft.add(lone(b=>{for(let i=part*4;i<part*4+4||part===3&&i===N;i++){
        wedge(b,SLAB,i*turn-flat,i*turn+flat,-i*STAIRS.rise,0.22);if(i===N)continue;const f=(turn-2*flat)/K,d=STAIRS.rise/K;
        for(let s=0;s<K-1;s++){const a=i*turn+flat+s*f,y=-i*STAIRS.rise-(s+1)*d;wedge(b,s%2?SLAB:0x5b5f63,a,a+f,y,0.2);wedge(b,EDGE,a+f*0.88,a+f,y+0.006,0.012)}wedge(b,SLAB,i*turn+flat+(K-1)*f,(i+1)*turn-flat,-(i+1)*STAIRS.rise,0.2)}}));
      const M=(N*turn+2*flat)/0.105;shaft.add(lone(b=>{let was=null;for(let i=0;i<=M;i++){const a=-flat+i*0.105,q=onStairs(a,r0+0.06),p=[q.x,q.y+1.02,q.z],o=[q.x,q.y+0.55,q.z];if(i%3===0)b.bar(0x2c3034,[q.x,q.y-0.05,q.z],p,0.022,5);if(was){b.bar(0x3a3f44,was[0],p,0.034,6);b.bar(0x2c3034,was[1],o,0.014,4)}was=[p,o]}}));
      // a caged lamp over each landing, most of them out
      for(let i=0;i<=N;i++){const q=onStairs(i*turn,r1-0.16);out.bulbs.push({x:q.x*0.985,y:q.y+3.0,z:q.z,i})}
      const live=out.bulbs.filter(q=>q.i<=STAIRS.windows);out.bulbM=glow({color:new THREE.Color(1.7,1.9,2.1),unique:true});const B=new THREE.InstancedMesh(new THREE.SphereGeometry(0.07,10,8),out.bulbM,live.length),m4=new THREE.Matrix4();live.forEach((q,i)=>B.setMatrixAt(i,m4.makeTranslation(q.x,q.y,q.z)));B.frustumCulled=false;shaft.add(B);
      shaft.add(lone(b=>{for(const q of out.bulbs){b.cyl(0x2a2e32,q.x,q.y+0.11,q.z,0.1,0.13,0.08,undefined,12);b.ring(0x2a2e32,q.x,q.y,q.z,0.1,0.008,rot(Q90));b.ring(0x2a2e32,q.x,q.y-0.06,q.z,0.08,0.008,rot(Q90))}}));
    },
    ()=>{ // the windows: a steel frame round each, a pane, a plate under it. The ones farther down are dark, and there is somebody at the glass
      const {w:W,y0,y1}=WINDOW,H=y1-y0,frame=lone(b=>{for(const s of [-1,1]){b.box(0x3b4247,s*(W/2+0.05),(y0+y1)/2,0,0.16,H+0.3,0.5);b.box(0x3b4247,0,s>0?y1+0.05:y0-0.05,0,W+0.2,0.16,0.5)}b.box(0x262b2f,0,y0-0.02,0.27,W+0.3,0.06,0.16)}),pane=glass({basic:true,color:0x9fc4d4,opacity:0.03}),shine=new THREE.PlaneGeometry(W,H),night=new THREE.BoxGeometry(13.4,3.5,12.4),black=glow({color:0x000000,side:THREE.BackSide,fog:false});   // night: what is round a stage where the maze stops
      const M=new THREE.Matrix4(),R=new THREE.Matrix4(),all=[];for(let i=1;i<STAIRS.n;i++)all.push(i);
      const inst=new THREE.InstancedMesh(frame.geometry,frame.material,all.length);all.forEach((i,k)=>{const a=i*Q90,q=onStairs(a,STAIRS.r1-0.1);inst.setMatrixAt(k,M.makeTranslation(q.x,q.y,q.z).multiply(R.makeRotationY(-a)))});inst.frustumCulled=false;shaft.add(inst);
      for(let i=1;i<=STAIRS.windows;i++){const a=i*Q90,q=onStairs(a,STAIRS.r1-0.06),p=new THREE.Group();p.position.set(q.x,q.y,q.z);p.rotation.y=-a;shaft.add(p);
        const dark=new THREE.Mesh(night,black);dark.position.set(0,1.45,-6.4);p.add(dark);
        const gl=new THREE.Mesh(shine,pane);gl.position.y=(y0+y1)/2;gl.renderOrder=5;p.add(gl);
        const art=canvasArt(512,72,()=>{}),plate=board(art,0.98,0.138);plate.position.set(0,y0-0.17,0.2);plate.material.color.setScalar(0.75);p.add(plate);
        out.panes.push({group:p,i,a,label(text){art.redraw((c,w2,h2)=>{c.fillStyle='#1b2024';c.fillRect(0,0,w2,h2);c.strokeStyle='#59636a';c.lineWidth=3;c.strokeRect(4,4,w2-8,h2-8);c.fillStyle='#c9d6dc';c.textAlign='center';c.textBaseline='middle';c.font='600 34px monospace';c.fillText(text,w2/2,h2/2+2)})}});out.panes.at(-1).label('');
      }
      const dark=all.filter(i=>i>STAIRS.windows),back=new THREE.InstancedMesh(new THREE.PlaneGeometry(W+0.4,H+0.4),glow({color:new THREE.Color(0.022,0.032,0.04)}),dark.length),who=lone(b=>{for(const [x,s] of [[-0.95,1],[-0.1,1.08],[0.8,0.94]]){b.ball(0,x,0.95*s,0,0.24,0.62,0.05,14);b.ball(0,x,1.62*s,0,0.17,0.21,0.05,14);for(const k of [-1,1]){b.limb(0,[x+k*0.2,1.3*s,0],[x+k*0.31,1.52*s,0.24],0.055);b.ball(0,x+k*0.31,1.6*s,0.28,0.055,0.085,0.02,8)}}}),folk=new THREE.InstancedMesh(who.geometry,glow({color:0x010203}),dark.length);
      dark.forEach((i,k)=>{const a=i*Q90;for(const [m,r,y] of [[back,STAIRS.r1+0.62,(y0+y1)/2],[folk,STAIRS.r1+0.34,0]]){const q=onStairs(a,r);m.setMatrixAt(k,M.makeTranslation(q.x,q.y+y,q.z).multiply(R.makeRotationY(-a)))}});for(const m of [back,folk]){m.frustumCulled=false;shaft.add(m)}
    },
    ()=>{ // the last door and the room behind it: a shutter that is down, and a way back up
      const {y,z0:a,z1:b0,w:W,h:H}=FOOT,D=STAIRS.exit,c=(a+b0)/2,F=b0-a,wall=out.stone;const face=(P,s,t)=>[P,[[0,0],[0,t],[s,t],[s,0]]];
      foot.add(skin([face([[-W,y,a],[-W,y+H,a],[-W,y+H,b0],[-W,y,b0]],3,1.1),face([[W,y,a],[W,y+H,a],[W,y+H,b0],[W,y,b0]],3,1.1),...[-1,1].map(s=>face([[s*W,y,a],[s*W,y+H,a],[s*SHOW.aisle,y+H,a],[s*SHOW.aisle,y,a]],0.8,1.1)),face([[-SHOW.aisle,y+SHOW.door,a],[-SHOW.aisle,y+H,a],[SHOW.aisle,y+H,a],[SHOW.aisle,y+SHOW.door,a]],1.4,0.12),face([[-W,y,b0-0.3],[-W,y+H,b0-0.3],[-D.w,y+H,b0-0.3],[-D.w,y,b0-0.3]],1,1.1),face([[W,y,b0-0.3],[W,y+H,b0-0.3],[D.w,y+H,b0-0.3],[D.w,y,b0-0.3]],1,1.1),face([[-D.w,y+D.h,b0-0.3],[-D.w,y+H,b0-0.3],[D.w,y+H,b0-0.3],[D.w,y+D.h,b0-0.3]],1,0.3),face([[-W,y+H,a],[-W,y+H,b0],[W,y+H,b0],[W,y+H,a]],3,3)],wall));
      foot.add(lone(q=>{for(let i=0;i<9;i++)for(let j=0;j<9;j++)q.box((i+j)%2?0x5a2a30:0x8a8478,-W+(i+0.5)*2*W/9,y-0.03,a+(j+0.5)*F/9,2*W/9,0.06,F/9);
        for(const s of [-1,1])q.box(0x3b4247,s*3.32,y+1.6,a+0.18,0.22,3.2,0.24);q.box(0x3b4247,0,y+3.24,a+0.2,6.9,0.3,0.3);}));
      // the shutter fills the far wall; it is painted in stripes, and the paint is old. It rolls up from the bottom
      const roll=out.shutter=new THREE.Group();roll.position.y=y+3.1;foot.add(roll);roll.add(lone(q=>{const y=-3.1;for(let i=0;i<16;i++)q.box(i%2?0x8e3436:0xb9ad96,-3.0+i*0.4,y+1.62,a+0.16,0.4,2.96,0.06);for(let i=0;i<15;i++)q.box(0x4a3a36,0,y+0.24+i*0.2,a+0.195,6.4,0.022,0.02);q.box(0x3b4247,0,y+0.1,a+0.18,6.5,0.09,0.12);q.box(0x24282b,0,y+0.42,a+0.23,0.5,0.07,0.07);q.ring(0x9a8a5a,0,y+0.36,a+0.27,0.05,0.014);q.box(0x9a8a5a,0,y+0.27,a+0.27,0.13,0.11,0.05)}));
      out.gap=glow({color:new THREE.Color(2.2,1.2,0.5),unique:true});out.gapM=plane(6.3,0.055,out.gap,0,y+0.028,a+0.2,0);foot.add(out.gapM);
      const door=out.door=new THREE.Group();door.position.set(0,y,b0-0.12);door.add(lone(q=>{for(const s of [-1,1]){q.box(0x59626a,s*D.w/2,D.h/2,0,D.w-0.02,D.h,0.12);q.box(0x3b4247,s*D.w/2,D.h/2,0.065,D.w-0.3,D.h-0.4,0.02);q.box(0x3b4247,s*D.w/2,D.h/2,-0.065,D.w-0.3,D.h-0.4,0.02)}for(const k of [-1,1])q.box(0xd8b23a,0,1.1,k*0.1,2*D.w-0.2,0.09,0.06)}));foot.add(door);
      const lift=out.up=oldElevatorModel();lift.position.set(FOOT.lift[0]+0.12,y,FOOT.lift[1]);lift.rotation.y=Q90;foot.add(lift);
    },
    ()=>{out.follower=followerModel();out.follower.visible=false;out.follower.traverse(m=>{m.frustumCulled=false});g.add(out.follower)},
  ];
  return out;
}
