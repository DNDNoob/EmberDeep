// The carnival's stands and game fixtures (the carnival door room). Origins: booths at the middle of the counter's front edge, floor level;
// everything else at its base. Fronts face +z. Models only: src/carnival/stage-*.js moves the pieces.
import * as THREE from 'three';
import {adaptPose,sway} from '../lib/anim.js';
import {glass,glow} from '../lib/materials.js';
import {shape,lone,rot,bulbs,frameDots,signArt,board,canvasArt,showText,STRIPES,RED,CREAM,GOLD,BLUE,GREEN,PURPLE,PINK,WOOD,DARK,STEEL} from './carnival-kit.js';
import {classicHandModel} from './classic-hand.js';

const css=n=>'#'+n.toString(16).padStart(6,'0');

/** A striped game stand. o: w, d, c (stripe pair 0-5), name, sub, counter (false for an open front), back (false: no back wall), prizes, y (roof height) */
export function carnivalBoothModel({w=4.6,d=3.4,c=0,name='Game',sub='1 COIN',counter=true,back=true,prizes=true,y=2.95,seed=0}={}){
  const [c1,c2]=STRIPES[c%STRIPES.length],g=new THREE.Group();
  g.add(lone(b=>{
    b.box(WOOD,0,0.03,-d/2,w,0.06,d);
    for(const x of [-w/2+0.07,w/2-0.07])for(const z of [-0.07,-d+0.07]){b.box(CREAM,x,y/2,z,0.13,y,0.13);b.ball(GOLD,x,y+0.02,z,0.1)}
    if(back){const n=Math.round(w/0.42);for(let i=0;i<n;i++)b.box(i%2?c1:c2,-w/2+(i+0.5)*w/n,y/2,-d+0.03,w/n+0.002,y,0.05)}
    const m=Math.round(d/0.42);
    for(const s of [-1,1])for(let i=0;i<m;i++)b.box(i%2?c1:c2,s*(w/2-0.03),counter||back?0.55:0.4,-(i+0.5)*d/m,0.05,counter||back?1.1:0.8,d/m+0.002);
    if(counter){
      const n=Math.round(w/0.42);for(let i=0;i<n;i++)b.box(i%2?c2:c1,-w/2+(i+0.5)*w/n,0.46,-0.06,w/n+0.002,0.92,0.06);
      b.box(WOOD,0,0.95,-0.16,w+0.1,0.06,0.42);b.box(GOLD,0,0.9,-0.02,w,0.035,0.02);
    }
    // the canvas: two pitched slopes in stripes, scallops along the front and the sides
    const n=Math.round(w/0.46),rise=0.85,run=d/2+0.45,len=Math.hypot(run,rise),a=Math.atan2(rise,run);
    for(let i=0;i<n;i++){
      const x=-w/2-0.12+(i+0.5)*(w+0.24)/n,ww=(w+0.24)/n+0.002,col=i%2?c1:c2;
      b.box(col,x,y+0.1+rise/2,0.45-run/2,ww,0.04,len,rot(a,0,0));b.box(col,x,y+0.1+rise/2,-d-0.45+run/2,ww,0.04,len,rot(-a,0,0));
      for(const z of [0.46,-d-0.46]){b.box(col,x,y+0.02,z,ww,0.18,0.025);b.cyl(col,x,y-0.07,z,ww/2,ww/2,0.025,rot(Math.PI/2,0,0),14)}
    }
    b.bar(GOLD,[-w/2-0.14,y+0.1+rise,-d/2],[w/2+0.14,y+0.1+rise,-d/2],0.04);
    b.bar(0x8a5a34,[0,y+rise,-d/2],[0,y+rise+1.1,-d/2],0.025);
  }));
  if(prizes)g.add(lone(b=>{   // plush along a shelf at the back, and a few hanging
    const P=[PINK,0x7fb6e8,0xf2d05a,0x9ad08a,0xc79ae0,0xf0905a];
    b.box(WOOD,0,2.12,-d+0.2,w-0.2,0.05,0.32);
    for(let i=0;i<Math.floor((w-0.4)/0.42);i++){
      const x=-w/2+0.42+i*0.42,k=P[(i*5+seed)%6],z=-d+0.22;
      b.ball(k,x,2.3,z,0.13,0.15,0.11,10);b.ball(k,x,2.5,z+0.02,0.105,0.1,0.1,10);
      for(const s of [-1,1]){b.ball(k,x+s*0.08,2.59,z,(i+seed)%2?0.035:0.045,(i+seed)%2?0.09:0.045,0.025,8);b.ball(0x1c1410,x+s*0.036,2.52,z+0.11,0.012,0.012,0.008,6);b.ball(k,x+s*0.09,2.2,z+0.09,0.045,0.045,0.05,8)}
      b.ball(CREAM,x,2.48,z+0.105,0.034,0.028,0.024,8);
    }
  }));
  const flag=lone(b=>{b.box(c1,0.24,0,0,0.48,0.26,0.01)});flag.position.set(0.02,y+0.85+0.95,-d/2);g.add(flag);
  const bw=Math.min(w+0.1,4.4),bh=0.86,sign=new THREE.Group();sign.position.set(0,y+0.62,0.56);g.add(sign);
  sign.add(lone(b=>{b.box(DARK,0,0,-0.04,bw+0.16,bh+0.16,0.07)}));
  if(typeof document!=='undefined'){const s=board(signArt([name.toUpperCase(),sub],{bg:c1,ink:c2===CREAM?CREAM:c2,trim:c1===GOLD?RED:GOLD}),bw,bh);s.position.z=0.002;sign.add(s)}
  sign.add(bulbs(frameDots(bw+0.1,bh+0.1,0.24,0.02),0.042));
  g.add(bulbs(Array.from({length:Math.round(w/0.3)},(_,i,n=Math.round(w/0.3))=>[-w/2+0.1+(w-0.2)*i/(n-1),y-0.18,0.42]),0.032));
  g.userData.pose=t=>{flag.rotation.y=sway(t*1.6+seed,0.35);flag.scale.x=1+sway(t*5+seed,0.05)};
  return adaptPose(g,[]);
}

/** The ticket booth: a round striped kiosk with an open window on +z, a counter and a cone roof. */
export function ticketBoothModel(){
  const g=new THREE.Group(),R=1.55,N=20;
  g.add(lone(b=>{
    b.cyl(WOOD,0,0.05,0,R+0.25,R+0.2,0.1,undefined,28);
    for(let i=0;i<N;i++){
      const a=(i+0.5)/N*Math.PI*2,x=Math.sin(a)*R,z=Math.cos(a)*R,open=Math.cos(a)>0.62,c=i%2?RED:CREAM,ww=2*Math.PI*R/N+0.01;
      if(open){b.box(c,x,0.52,z,ww,0.95,0.07,rot(0,a,0));b.box(c,x,2.62,z,ww,0.5,0.07,rot(0,a,0))}
      else b.box(c,x,1.46,z,ww,2.83,0.07,rot(0,a,0));
      const len=1.95;b.box(c,Math.sin(a)*0.92,3.32,Math.cos(a)*0.92,0.62,0.04,len,rot(0.62,a,0));
      b.box(c,Math.sin(a)*1.86,2.76,Math.cos(a)*1.86,0.6,0.2,0.03,rot(0,a,0));b.cyl(c,Math.sin(a)*1.86,2.66,Math.cos(a)*1.86,0.29,0.29,0.03,rot(Math.PI/2,a,0),12);
    }
    b.box(WOOD,0,1.02,1.52,2.5,0.07,0.55);b.box(GOLD,0,0.97,1.78,2.5,0.04,0.02);
    b.ball(GOLD,0,3.98,0,0.16);b.bar(0x8a5a34,[0,3.9,0],[0,4.9,0],0.025);
    // a brass till and a wheel of tickets on the counter
    b.box(0xb98a3c,-0.75,1.18,1.42,0.34,0.26,0.26);b.box(0x2a2018,-0.75,1.36,1.38,0.3,0.12,0.05,rot(-0.3,0,0));
    b.cyl(0xf0913c,0.78,1.24,1.45,0.17,0.17,0.09,rot(0,0,Math.PI/2),20);b.cyl(CREAM,0.78,1.24,1.45,0.05,0.05,0.12,rot(0,0,Math.PI/2),12);
  }));
  const sign=new THREE.Group();sign.position.set(0,3.35,1.72);g.add(sign);
  sign.add(lone(b=>b.box(DARK,0,0,-0.04,3.1,0.86,0.07)));
  if(typeof document!=='undefined'){const s=board(signArt('TICKETS',{bg:BLUE,w:1024,h:260}),2.95,0.72);s.position.z=0.004;sign.add(s)}
  sign.add(bulbs(frameDots(3.05,0.82,0.22,0.02),0.045));
  const flag=lone(b=>b.box(RED,0.3,0,0,0.6,0.32,0.01));flag.position.set(0.02,4.7,0);g.add(flag);
  g.userData.pose=t=>{flag.rotation.y=sway(t*1.4,0.4)};
  return adaptPose(g,[]);
}

/** The way out: two striped towers and an arch. The inside (+z) says EXIT in lights, the outside says CARNIVAL. */
export function carnivalGateModel({w=4.4}={}){
  const g=new THREE.Group();
  g.add(lone(b=>{
    for(const s of [-1,1]){
      for(let i=0;i<7;i++)b.cyl(i%2?CREAM:RED,s*w/2,0.25+i*0.5,0,0.42,0.42,0.5,undefined,20);
      b.cyl(GOLD,s*w/2,3.56,0,0.5,0.5,0.1,undefined,20);b.cyl(BLUE,s*w/2,4.1,0,0.52,0.02,1,undefined,20);b.ball(GOLD,s*w/2,4.64,0,0.09);
    }
    b.box(DARK,0,3.25,0,w-0.7,1.05,0.16);
  }));
  if(typeof document!=='undefined'){
    const front=board(signArt('EXIT',{bg:GREEN,w:768,h:220}),w-0.86,0.9);front.position.set(0,3.25,0.085);
    const rear=board(signArt('CARNIVAL',{w:1024,h:260}),w-0.86,0.9);rear.position.set(0,3.25,-0.085);rear.rotation.y=Math.PI;g.add(front,rear);
  }
  const d=frameDots(w-0.76,1.0,0.22,0.1);g.add(bulbs(d.concat(d.map(([x,y])=>[x,y,-0.1])).map(([x,y,z])=>[x,y+3.25,z]),0.045));
  return g;
}
/** A post with a lit arrow board; dir -1 points to -x, 1 to +x, 0 straight ahead (up). */
export function exitSignModel({dir=1}={}){
  const g=new THREE.Group();
  g.add(lone(b=>{b.bar(0x8a5a34,[0,0,0],[0,2.9,0],0.05);b.ball(GOLD,0,2.95,0,0.09);b.box(DARK,0,2.45,0,1.42,0.62,0.07)}));
  if(typeof document!=='undefined')for(const s of [1,-1]){
    const k=dir*s,art=canvasArt(512,200,(c,w,h)=>{
      c.fillStyle=css(GREEN);c.fillRect(0,0,w,h);c.strokeStyle=css(CREAM);c.lineWidth=8;c.strokeRect(10,10,w-20,h-20);
      showText(c,'EXIT',k?w/2-k*52:w/2-50,h/2+4,104,css(CREAM));
      c.save();c.translate(k?w/2+k*170:w-86,h/2);if(k<0)c.scale(-1,1);if(!k)c.rotate(-Math.PI/2);
      c.fillStyle=css(GOLD);c.beginPath();c.moveTo(46,0);c.lineTo(-4,-50);c.lineTo(-4,-20);c.lineTo(-48,-20);c.lineTo(-48,20);c.lineTo(-4,20);c.lineTo(-4,50);c.closePath();c.fill();c.restore();
    });
    const m=board(art,1.32,0.52);m.position.set(0,2.45,s*0.04);if(s<0)m.rotation.y=Math.PI;g.add(m);
  }
  g.add(bulbs(frameDots(1.38,0.58,0.2,0.045).map(([x,y,z])=>[x,y+2.45,z]),0.032));
  return g;
}

/** The High Striker: a 6 m tower with a bell. The puck and the lever are children: userData.puck (base y 0.42, bell at userData.top), userData.lever. */
export function highStrikerModel(){
  const g=new THREE.Group(),H=6.4;
  g.add(lone(b=>{
    b.box(RED,0,0.14,0,1.9,0.28,1.5);b.box(GOLD,0,0.29,0,1.7,0.03,1.3);b.box(CREAM,0,H/2+0.2,-0.42,0.62,H,0.16);
    const C=[0x3d7fc0,0x3d7fc0,GREEN,GREEN,GOLD,GOLD,0xe8813c,0xe8813c,RED,RED];
    for(let i=0;i<10;i++){b.box(C[i],0,0.62+i*0.58,-0.335,0.54,0.54,0.02);for(const s of [-1,1])b.box(0xffffff,s*0.2,0.9+i*0.58,-0.322,0.1,0.025,0.01)}
    b.bar(STEEL,[0,0.4,-0.28],[0,H+0.2,-0.28],0.018);
    for(const s of [-1,1])b.bar(0x8a5a34,[s*0.28,3.4,-0.5],[s*1.1,0.1,-1.2],0.04);
  }));
  const bell=lone(b=>{b.ball(GOLD,0,0.12,0,0.3,0.26,0.3,20);b.cyl(GOLD,0,0,0,0.36,0.29,0.12,undefined,24);b.ball(DARK,0,-0.06,0,0.06)},true);bell.position.set(0,H+0.35,-0.28);g.add(bell);
  const puck=lone(b=>{b.cyl(0xe23b3b,0,0,0,0.11,0.11,0.12,undefined,18);b.cyl(GOLD,0,0.07,0,0.07,0.1,0.03,undefined,18)},true);puck.position.set(0,0.42,-0.28);g.add(puck);
  const lever=new THREE.Group();lever.position.set(0,0.36,0.1);g.add(lever);lever.add(lone(b=>{b.box(STEEL,0,0,0,0.16,0.05,0.8);b.cyl(DARK,0,0.06,0.42,0.2,0.2,0.09,undefined,20);b.cyl(RED,0,0.11,0.42,0.17,0.17,0.03,undefined,20)}));
  if(typeof document!=='undefined'){const s=board(signArt(['HIGH STRIKER','1 COIN'],{bg:PURPLE,w:900,h:260}),2.5,0.72);s.position.set(0,H+1.35,-0.36);g.add(s)}
  g.add(bulbs([...frameDots(2.6,0.82,0.22).map(([x,y])=>[x,y+H+1.35,-0.37]),...Array.from({length:18},(_,i)=>[i%2?0.36:-0.36,0.7+Math.floor(i/2)*0.66,-0.34])],0.045));
  g.add(lone(b=>{b.box(DARK,0,H+1.35,-0.41,2.7,0.92,0.06);b.bar(CREAM,[0,H,-0.45],[0,H+1.2,-0.45],0.06)}));
  Object.assign(g.userData,{puck,lever,bell,top:H+0.12,base:0.42});
  g.userData.pose=(t,ring=0)=>{bell.rotation.z=ring*Math.sin(t*34)*0.35};
  return adaptPose(g,['ring']);
}

/** Skee-ball alley, player end at z=0. hoops: [{x,y,r,pts,hole:{x,y,r}}], ten: the bottom pocket. userData.target is the board's own frame: x across, y up it. */
export function skeeAlleyModel({hoops,ten}){
  const g=new THREE.Group(),L=2.7,W=0.86;
  g.add(shape('skee-lane',b=>{
    b.box(0x6e2430,0,0.4,-L/2,W+0.3,0.8,L);b.box(0xc89a5c,0,0.815,-L/2+0.05,W,0.03,L-0.1);
    for(let i=1;i<6;i++)b.box(0xa87c44,-W/2+i*W/6,0.832,-L/2+0.05,0.006,0.004,L-0.1);
    for(const s of [-1,1]){b.box(RED,s*(W/2+0.09),0.9,-L/2,0.1,0.2,L);b.box(GOLD,s*(W/2+0.09),1.005,-L/2,0.1,0.015,L);b.box(0x6e2430,s*(W/2+0.09),1.35,-L-0.5,0.08,1.5,1.2)}
    b.cyl(0xc89a5c,0,0.8,-L+0.06,0.13,0.13,W,rot(0,0,Math.PI/2),18);b.box(0x3a1218,0,0.6,-L-0.5,W+0.2,1.0,1.1);b.box(0x6e2430,0,2.16,-L-1.0,W+0.26,0.24,0.14);
  }));
  const target=new THREE.Group();target.position.set(0,1.0,-L-0.16);target.rotation.x=-0.62;g.add(target);
  target.add(shape('skee-board',b=>{
    b.box(0xd8b070,0,0.58,-0.03,W+0.02,1.3,0.04);
    const pocket=(h,c)=>{b.cyl(0x140c0a,h.x,h.y,-0.004,h.r,h.r,0.014,rot(Math.PI/2,0,0),24);b.ring(c,h.x,h.y,0.006,h.r,0.007)};
    const C={20:0x4a90d0,30:GREEN,40:GOLD,50:RED,100:PURPLE};
    for(const h of hoops){b.ring(C[h.pts],h.x,h.y,0.03,h.r,0.011);b.ring(C[h.pts],h.x,h.y,0.012,h.r,0.011);pocket(h.hole,CREAM)}
    pocket(ten,CREAM);b.ring(CREAM,0,0.41,0.02,0.41,0.014,rot(0,0,Math.PI),Math.PI);for(const s of [-1,1])b.box(CREAM,s*0.41,0.79,0.02,0.026,0.76,0.03);
  }));
  if(typeof document!=='undefined')for(const h of [...hoops,{...ten,pts:10,hole:ten}]){
    const big=h.pts===20,m=board(canvasArt(128,64,(c,w,q)=>showText(c,''+h.pts,w/2,q/2,52,'#fff4d0')),0.12,0.06);m.material.transparent=true;m.material.depthWrite=false;
    m.position.set(h.x+(h.pts===10?0.12:big?0.1:0),h.pts===10?h.hole.y+0.01:big?h.hole.y+0.02:h.y+h.r*0.42,0.02);target.add(m);
  }
  g.userData.target=target;g.userData.length=L;
  return g;
}

/** The river the ducks ride: an oval trough with moving water. userData.water is its surface height. */
export function duckPondModel({hw,r}){
  const g=new THREE.Group(),y=0.86,out=r+0.3,inn=r-0.26,oval=(q,n=14)=>{const s=new THREE.Shape();s.absarc(hw,0,q,-Math.PI/2,Math.PI/2);s.absarc(-hw,0,q,Math.PI/2,Math.PI*1.5);s.closePath();return s};
  const wall=oval(out+0.09);wall.holes.push(oval(out));
  g.add(lone(b=>{
    const q=rot(-Math.PI/2,0,0),ex=(s,h,c,yy)=>{const e=new THREE.ExtrudeGeometry(s,{depth:h,bevelEnabled:false,curveSegments:16});b.add(e,c,0,yy,0,q)};
    ex(wall,0.95,BLUE,0);ex(oval(out),0.05,0x1c5f86,0.6);ex(oval(inn),0.42,GREEN,0.6);
    for(let i=0;i<9;i++)b.ball([PINK,GOLD,CREAM][i%3],-hw+i*hw/4,1.05,Math.sin(i*2)*0.05,0.06,0.05,0.06,8);
    for(let i=0;i<7;i++)b.ball(0x3f9a58,-hw+0.2+i*hw/3.3,1.02,Math.cos(i*3)*0.06,0.1,0.07,0.08,8);
  }));
  const water=new THREE.Mesh(new THREE.ShapeGeometry(oval(out),16).rotateX(-Math.PI/2),new THREE.MeshStandardMaterial({color:0x3fb0d8,roughness:0.16,metalness:0.1,transparent:true,opacity:0.86}));water.position.y=y;
  const uT={value:0};
  water.material.onBeforeCompile=s=>{s.uniforms.uT=uT;s.vertexShader=s.vertexShader.replace('#include <common>','#include <common>\nvarying vec2 vWx;').replace('#include <begin_vertex>','#include <begin_vertex>\nvWx=position.xz;');
    s.fragmentShader=s.fragmentShader.replace('#include <common>','#include <common>\nvarying vec2 vWx;uniform float uT;').replace('#include <color_fragment>','#include <color_fragment>\nfloat dw=sign(vWx.y)*uT*0.42;float rp=sin((vWx.x-dw)*21.0+sin(vWx.y*17.0+uT)*1.6)*sin(vWx.y*26.0+uT*1.3);diffuseColor.rgb+=vec3(0.32,0.38,0.36)*smoothstep(0.62,0.95,rp);')};
  g.add(water);
  g.userData.water=y;g.userData.pose=t=>{uT.value=t};
  return adaptPose(g,[]);
}

/** A claw machine cabinet, bed at userData.bed (y), glass all round. userData.claw({open,y}) poses the grabber; children carriage, claw. */
export function clawMachineModel({hx=0.74,hz=0.44}={}){
  const g=new THREE.Group(),W=hx*2+0.3,D=hz*2+0.34,bed=0.95,top=2.2;
  g.add(lone(b=>{
    b.box(0x9a2a72,0,bed/2-0.03,0,W+0.1,bed-0.06,D+0.1);b.box(GOLD,0,bed-0.04,0,W+0.14,0.05,D+0.14);b.box(0x9a2a72,0,top+0.28,0,W+0.1,0.5,D+0.1);b.box(GOLD,0,top+0.02,0,W+0.14,0.05,D+0.14);
    for(const x of [-1,1])for(const z of [-1,1])b.box(STEEL,x*W/2,(bed+top)/2,z*D/2,0.05,top-bed,0.05);
    b.box(0x5a1846,0,bed-0.02,0,W-0.04,0.04,D-0.04);b.box(0x2f6fae,0,(bed+top)/2,-D/2+0.01,W-0.06,top-bed,0.02);
    b.box(0x2a2030,0,0.86,D/2+0.17,W*0.7,0.08,0.3,rot(0.25,0,0));b.bar(DARK,[-0.2,0.88,D/2+0.18],[-0.2,1.03,D/2+0.2],0.014);b.ball(RED,-0.2,1.05,D/2+0.2,0.035);b.cyl(GREEN,0.18,0.915,D/2+0.18,0.045,0.045,0.03);
    b.box(0x140a12,-0.5,0.42,D/2+0.06,0.5,0.34,0.02);
  }));
  if(typeof document!=='undefined'){const s=board(signArt(['THE CLAW','TOTALLY FAIR'],{bg:0x9a2a72,w:900,h:250}),W-0.05,0.42);s.position.set(0,top+0.28,D/2+0.056);g.add(s)}
  g.add(bulbs(frameDots(W,0.46,0.18,D/2+0.06).map(([x,y,z])=>[x,y+top+0.28,z]),0.03));
  const pane=glass({basic:true,color:0xbfe6ff,opacity:0.04,side:THREE.DoubleSide});
  for(const [w,x,z,r] of [[W,0,D/2,0],[D,W/2,0,Math.PI/2],[D,-W/2,0,Math.PI/2]]){const p=new THREE.Mesh(new THREE.PlaneGeometry(w,top-bed),pane);p.position.set(x,(bed+top)/2,z);p.rotation.y=r;g.add(p)}
  const carriage=new THREE.Group();carriage.position.y=top-0.05;g.add(carriage);carriage.add(lone(b=>{b.box(STEEL,0,0,0,0.16,0.07,0.16)},true));
  const cable=lone(b=>b.bar(0x2a2a2e,[0,0,0],[0,-1,0],0.006));carriage.add(cable);
  const claw=new THREE.Group();carriage.add(claw);claw.add(lone(b=>{b.cyl(STEEL,0,0,0,0.05,0.035,0.08);b.ball(GOLD,0,0.05,0,0.03)},true));
  const prongs=[0,1,2].map(i=>{const p=new THREE.Group();p.rotation.y=i*Math.PI*2/3;const q=new THREE.Group();q.position.set(0,-0.02,0.035);p.add(q);q.add(shape('prong',b=>{b.bar(0xc8ccd2,[0,0,0],[0,-0.09,0.05],0.009);b.bar(0xc8ccd2,[0,-0.09,0.05],[0,-0.17,0.01],0.008)},true));claw.add(p);return q});
  Object.assign(g.userData,{bed,carriage,claw,size:{W,D},chuteZ:D/2});
  // drop: 0 up under the roof .. 1 all the way down (userData.depth: how far that is); open: 0..1; ox, oz: how far the cable swings
  g.userData.depth=top-bed-0.34;
  g.userData.pose=(t,drop=0,open=1,ox=0,oz=0)=>{
    const len=0.16+drop*g.userData.depth;claw.position.set(ox,-len,oz);cable.scale.y=len;cable.rotation.set(-Math.atan2(oz,len),0,Math.atan2(ox,len));
    claw.rotation.set(oz*1.5,0,-ox*1.5);for(const q of prongs)q.rotation.x=-0.75*open+0.12;
  };
  return adaptPose(g,['drop','open','ox','oz']);
}
const ROLL={5:0xf2ead2,10:0x8fd0f0,25:0x8ad58a,50:0xf0b04a,100:0xf06a6a};
/** What a heap of ticket rolls is drawn with: {body, label} meshes for one value, to be instanced. The roll's center is the origin. */
export function ticketRollParts({value=5,r=0.05}={}){
  const g=ticketRollModel({value,r}),out={body:g.children[0],label:g.children[1]||null};out.body.geometry=out.body.geometry.clone().translate(0,-r,0);
  if(out.label){out.label.updateMatrix();out.label.geometry=out.label.geometry.clone().applyMatrix4(out.label.matrix).translate(0,-r,0)}
  return out;
}
/** A roll of tickets lying on its side, axis along x, resting on y=0; r is its radius. */
export function ticketRollModel({value=5,r=0.07}={}){
  const g=new THREE.Group();
  g.add(shape('roll'+value,b=>{const w=r*0.95;b.cyl(ROLL[value]||CREAM,0,r,0,r,r,w,rot(0,0,Math.PI/2),26);for(const k of [0.8,0.6,0.42])b.cyl(DARK,0,r,0,r*k,r*k,w+0.004,rot(0,0,Math.PI/2),22),b.cyl(ROLL[value]||CREAM,0,r,0,r*(k-0.03),r*(k-0.03),w+0.006,rot(0,0,Math.PI/2),22);b.cyl(0x140c0a,0,r,0,r*0.2,r*0.2,w+0.012,rot(0,0,Math.PI/2),14)}));
  if(typeof document!=='undefined'){const m=board(canvasArt(128,96,(c,w,h)=>showText(c,''+value,w/2,h/2,value>99?66:80,'#fff')),r*1.25,r*0.94);m.material.transparent=true;m.position.set(0,r*1.62,r*0.82);m.rotation.x=-0.5;g.add(m)}
  return g;
}
export const milkBottleModel=()=>shape('milk',b=>{b.cyl(0xf4f1ea,0,0.085,0,0.066,0.07,0.17,undefined,18);b.cyl(0xf4f1ea,0,0.2,0,0.068,0.032,0.06,undefined,18);b.cyl(0xf4f1ea,0,0.245,0,0.03,0.034,0.04,undefined,14);b.cyl(RED,0,0.1,0,0.0705,0.0705,0.035,undefined,18)},true);
export const glassBottleModel=(c=0x3f9a5a)=>shape('soda'+c,b=>{b.cyl(c,0,0.1,0,0.048,0.05,0.2,undefined,14);b.cyl(c,0,0.23,0,0.049,0.02,0.07,undefined,14);b.cyl(c,0,0.29,0,0.019,0.021,0.07,undefined,12);b.cyl(CREAM,0,0.11,0,0.0505,0.0505,0.06,undefined,14)},true);
export const balloonModel=(c=RED)=>shape('balloon'+c,b=>{b.ball(c,0,0,0,0.105,0.122,0.09,16);b.cyl(c,0,-0.128,0,0.022,0.006,0.02,undefined,8)},true);
export const dartModel=()=>shape('dart',b=>{b.bar(STEEL,[0,0,-0.09],[0,0,0],0.004);b.bar(0xb98a3c,[0,0,0],[0,0,0.07],0.009);b.bar(DARK,[0,0,0.07],[0,0,0.13],0.005);b.box(RED,0,0,0.15,0.05,0.002,0.05);b.box(RED,0,0,0.15,0.002,0.05,0.05)},true);
export const baseballModel=()=>shape('baseball',b=>{b.ball(0xf6f2e8,0,0,0,0.05,0.05,0.05,18);b.ring(RED,0,0,0,0.0495,0.0025,rot(0.5,0.4,0));},true);
export const skeeBallModel=()=>shape('skeeball',b=>b.ball(0x7a3a24,0,0,0,0.046,0.046,0.046,18),true);
export const tossRingModel=({r=0.085,color=RED}={})=>shape('ring'+r+color,b=>b.ring(color,0,0,0,r,r*0.13,rot(Math.PI/2,0,0)),true);
export const cupModel=()=>shape('cup',b=>{b.cyl(0xc23a30,0,0.1,0,0.088,0.064,0.2,undefined,24);b.cyl(GOLD,0,0.012,0,0.094,0.092,0.024,undefined,24);b.cyl(GOLD,0,0.2,0,0.066,0.063,0.012,undefined,24)},true);
export const cupBallModel=()=>shape('cupball',b=>b.ball(0xf5d03a,0,0.042,0,0.042,0.042,0.042,16),true);

/** The rope ladder: len meters along -z, climbing from h0 to h1. userData.spin turns the rungs about the rope's line. */
export function ropeLadderModel({len=12,h0=0.5,h1=2.6}={}){
  const g=new THREE.Group(),spin=new THREE.Group(),pitch=Math.atan2(h1-h0,len),L=Math.hypot(len,h1-h0);
  g.add(lone(b=>{
    b.box(BLUE,0,h0/2,0.55,1.5,h0,1.1);b.box(GOLD,0,h0+0.01,0.55,1.5,0.03,1.1);
    b.cyl(RED,0,h1/2+0.5,-len-0.1,0.09,0.09,h1+1,undefined,14);b.box(CREAM,0,h1+1,-len-0.1,0.9,0.1,0.1);
    for(const s of [-1,1])b.bar(0x8a5a34,[0,h1+0.6,-len-0.1],[s*1.7,0,-len-0.9],0.05);
    // the crash mat: fat pillows in stripes
    for(let i=0;i<8;i++)b.box(i%2?RED:GOLD,0,0.16,-0.8-i*1.45,3,0.32,1.4);
  }));
  const bell=lone(b=>{b.ball(GOLD,0,0,0,0.17,0.16,0.17,18);b.cyl(GOLD,0,-0.09,0,0.21,0.17,0.08,undefined,20)},true);bell.position.set(0,h1+0.78,-len-0.1);g.add(bell);
  spin.position.set(0,h0,0);spin.rotation.order='YXZ';g.add(spin);const tilt=new THREE.Group();tilt.rotation.x=pitch;spin.add(tilt);const roll=new THREE.Group();tilt.add(roll);
  roll.add(lone(b=>{
    for(const s of [-1,1]){b.bar(0xc8a868,[s*0.05,0,0],[s*0.3,0,-0.8],0.022);b.bar(0xc8a868,[s*0.3,0,-0.8],[s*0.3,0,-L+0.8],0.022);b.bar(0xc8a868,[s*0.3,0,-L+0.8],[s*0.05,0,-L],0.022)}
    for(let z=0.8;z<=L-0.79;z+=0.42)b.bar(0x9a6a3e,[-0.34,0,-z],[0.34,0,-z],0.026,8);
  }));
  Object.assign(g.userData,{roll,bell,len,h0,h1,pitch});
  g.userData.pose=(t,tilting=0,ring=0)=>{roll.rotation.z=-tilting*1.1;bell.rotation.z=ring*Math.sin(t*30)*0.5};
  return adaptPose(g,['tilt','ring']);
}
/** The dead hang frame: a bar at 2.75 m over a mat, with a big lit clock face board at userData.face. */
export function hangBarModel(){
  const g=new THREE.Group();
  g.add(lone(b=>{
    for(const s of [-1,1]){b.bar(RED,[s*1.1,0,0],[s*1.1,2.9,0],0.07,12);b.box(DARK,s*1.1,0.06,0,0.5,0.12,1);b.ball(GOLD,s*1.1,2.95,0,0.11)}
    for(let i=0;i<4;i++)b.box(i%2?BLUE:GOLD,-1.05+i*0.7,0.11,0,0.7,0.22,1.9);
  }));
  g.add(lone(b=>b.bar(STEEL,[-1.1,2.75,0],[1.1,2.75,0],0.026,14),true));
  g.userData.bar=2.75;
  return g;
}
/** The pigs' track: `lanes` straight lanes along +x, len meters, start gate at x=0, a checkered line at the end. */
export function pigTrackModel({len=16,lanes=4,gap=0.8}={}){
  const g=new THREE.Group(),W=lanes*gap;
  g.add(lone(b=>{
    b.box(0x9c6e42,len/2,0.02,-W/2,len+3.4,0.04,W);
    for(let i=0;i<=lanes;i++){b.box(CREAM,len/2,0.17,-i*gap,len+3.4,0.05,0.04);for(let x=-1.6;x<=len+1.7;x+=1.1)b.box(CREAM,x,0.12,-i*gap,0.05,0.24,0.05)}
    for(let i=0;i<lanes*4;i++)for(let k=0;k<2;k++)b.box((i+k)%2?0x1c1a1a:0xffffff,len+k*0.2,0.045,-(i+0.5)*gap/4,0.2,0.01,gap/4);
    for(const z of [0.06,-W-0.06])b.box(RED,-0.35,0.9,z,0.1,1.8,0.1);b.box(RED,-0.35,1.75,-W/2,0.14,0.3,W+0.2);
    for(const z of [0.06,-W-0.06])b.box(GOLD,len+0.1,1.2,z,0.1,2.4,0.1);b.box(DARK,len+0.1,2.35,-W/2,0.12,0.5,W+0.2);
  }));
  const gate=lone(b=>{for(let i=0;i<lanes;i++)b.box(CREAM,0,0.32,-(i+0.5)*gap,0.03,0.5,gap-0.1)});gate.position.x=-0.02;g.add(gate);
  g.userData.pose=(t,open=0)=>{gate.position.y=open*1.1};
  return adaptPose(g,['open']);
}

/** A show banner on two posts for the games that have no stand of their own. */
export function carnivalBannerModel({name='Game',sub='1 COIN',w=3.4,h=2.9,c=0}={}){
  const [c1,c2]=STRIPES[c%STRIPES.length],g=new THREE.Group(),bh=0.95;
  g.add(lone(b=>{for(const s of [-1,1]){b.bar(CREAM,[s*w/2,0,0],[s*w/2,h+bh+0.1,0],0.07,10);b.ball(GOLD,s*w/2,h+bh+0.16,0,0.11);b.cyl(DARK,s*w/2,0.05,0,0.2,0.16,0.1)}b.box(DARK,0,h+bh/2,-0.04,w,bh+0.14,0.07)}));
  if(typeof document!=='undefined'){const s=board(signArt([name.toUpperCase(),sub],{bg:c1,ink:c2===CREAM?CREAM:c2,trim:c1===GOLD?RED:GOLD,w:1100,h:300}),w-0.2,bh);s.position.set(0,h+bh/2,0.004);g.add(s)}
  g.add(bulbs(frameDots(w-0.1,bh+0.1,0.24,0.03).map(([x,y,z])=>[x,y+h+bh/2,z]),0.042));
  return g;
}
/** A round big-top tent, for the skyline. */
export function bigTopModel({r=13,h=6}={}){
  const g=new THREE.Group(),N=28;
  g.add(lone(b=>{for(let i=0;i<N;i++){const a=(i+0.5)/N*Math.PI*2,c=i%2?RED:CREAM,ww=2*Math.PI*r/N+0.05;b.box(c,Math.sin(a)*r,h/2,Math.cos(a)*r,ww,h,0.1,rot(0,a,0));}
    for(let i=0;i<N;i++){const cone=new THREE.CylinderGeometry(0.4,r+0.9,h*1.05,2,1,true,i/N*Math.PI*2,Math.PI*2/N);b.add(cone,i%2?RED:CREAM,0,h*1.5,0)}
    b.bar(CREAM,[0,h*2,0],[0,h*2+3,0],0.12);b.ball(GOLD,0,h*2+3,0,0.25);b.box(BLUE,0.9,h*2+2.4,0,1.8,0.9,0.03)}));
  const dots=[];for(let i=0;i<72;i++){const a=i/72*Math.PI*2;dots.push([Math.sin(a)*(r+0.95),h+0.0,Math.cos(a)*(r+0.95)])}
  g.add(bulbs(dots,0.09));return g;
}

/** The coin pusher cabinet, bed at userData.y; hw half width, back the depth to the fixed wall (z=-back), front edge at z=0. userData.shelf slides (its front at z=-face). */
export function coinPusherModel({hw=0.72,back=0.92}={}){
  const g=new THREE.Group(),y=0.98,W=hw*2+0.26,top=2.15;
  g.add(shape('pusher-case',b=>{
    b.box(0x1f3f7a,0,y/2-0.06,-back/2+0.08,W,y-0.12,back+0.42);b.box(GOLD,0,0.1,0.3,W+0.02,0.05,0.02);b.box(0xd8dde4,0,y-0.02,-back/2,hw*2+0.06,0.03,back);
    b.box(0x101828,0,y-0.2,0.17,hw*2,0.3,0.2);b.box(GOLD,0,y-0.03,0.012,hw*2+0.06,0.035,0.02);
    b.box(0x1f3f7a,0,top+0.24,-back/2,W,0.48,back+0.12);b.box(GOLD,0,top+0.01,-back/2,W+0.04,0.04,back+0.16);
    for(const s of [-1,1]){b.box(STEEL,s*(W/2-0.04),(y+top)/2,0.04,0.05,top-y,0.05);b.box(0x1f3f7a,s*(W/2-0.03),(y+top)/2,-back*0.72,0.05,top-y,back*0.56);b.box(0x101828,s*(hw+0.045),y-0.05,-0.2,0.08,0.06,0.42)}
    b.box(0x2a5aa8,0,(y+top)/2,-back-0.02,W-0.06,top-y,0.04);b.box(STEEL,0,top-0.1,-back+0.12,hw*2,0.03,0.05);
  }));
  const shelf=new THREE.Group();g.add(shelf);shelf.add(shape('pusher-shelf',b=>{b.box(0xc23a30,0,y+0.035,-back/2,hw*2-0.01,0.05,back);b.box(GOLD,0,y+0.035,-0.004,hw*2-0.01,0.052,0.012)},true));
  if(typeof document!=='undefined'){const s=board(signArt(['COIN PUSHER','SO CLOSE!'],{bg:0x1f3f7a,w:900,h:260}),W-0.08,0.42);s.position.set(0,top+0.24,0.066);g.add(s)}
  g.add(bulbs(frameDots(W-0.02,0.46,0.17,0.07).map(([x,q,z])=>[x,q+top+0.24,z]),0.03));
  const pane=new THREE.Mesh(new THREE.PlaneGeometry(W-0.1,top-y-0.18),glass({basic:true,color:0xbfe6ff,opacity:0.06,side:THREE.DoubleSide}));pane.position.set(0,(y+top)/2+0.09,0.04);g.add(pane);
  const chute=shape('pusher-chute',b=>{b.cyl(STEEL,0,0,0,0.05,0.035,0.16,undefined,12);b.ball(RED,0,0.1,0,0.03)},true);chute.position.set(0,top-0.16,-back+0.12);g.add(chute);
  Object.assign(g.userData,{y,shelf,chute,back,hw});
  g.userData.pose=(t,face=0.5)=>{shelf.position.z=-face};
  return adaptPose(g,['face']);
}
/** The pie stand's table: a cloth, a stack of pies, a tin of cream and a painted board with a hole for a brave face. */
export const pieTableModel=()=>{
  const g=new THREE.Group();
  g.add(lone(b=>{
    for(let i=0;i<9;i++)b.box(i%2?CREAM:PINK,-1.0+i*0.25,0.5,0,0.25,0.86,0.72);b.box(CREAM,0,0.95,0,2.3,0.04,0.8);
    b.box(0x5fb0e0,0,1.35,-1.7,1.9,2.3,0.06);b.cyl(0x241820,0,1.62,-1.66,0.24,0.24,0.03,rot(Math.PI/2,0,0),26);b.ring(GOLD,0,1.62,-1.64,0.25,0.03);
    b.ball(0xf0a030,0,0.86,-1.66,0.62,0.55,0.05,20);for(const s of [-1,1])b.ball(0xf0a030,s*0.72,1.05,-1.66,0.16,0.34,0.05,12);for(let i=0;i<5;i++)b.ball(CREAM,Math.sin(i*2.3)*0.7,1.9+Math.cos(i*3.1)*0.35,-1.66,0.13,0.1,0.05,9);
  }));
  for(let i=0;i<8;i++){const p=pieModel();p.position.set(-0.85+(i%4)*0.36+(i>3?0.12:0),0.98+(i>3?0.105:0),(i%2)*0.12-0.02);g.add(p)}
  return g;
};
/** A cream pie in a tin; base at y=0. */
export const pieModel=()=>shape('pie',b=>{b.cyl(0xb8bec6,0,0.018,0,0.1,0.135,0.036,undefined,20);b.ring(0xc98a48,0,0.04,0,0.125,0.018,rot(Math.PI/2,0,0));b.ball(0xfff8ea,0,0.045,0,0.115,0.05,0.115,14);for(let i=0;i<7;i++){const a=i*0.9;b.ball(0xfffdf6,Math.cos(a)*0.075,0.075,Math.sin(a)*0.075,0.034,0.03,0.034,8)}b.ball(0xfffdf6,0,0.1,0,0.036,0.04,0.036,8);b.ball(RED,0,0.145,0,0.02,0.02,0.02,8)});
/** Cream on the ground (or anywhere flat). */
export const pieSplatModel=()=>shape('piesplat',b=>{b.ball(0xfff8ea,0,0,0,0.17,0.02,0.17,12);for(let i=0;i<9;i++){const a=i*0.7+0.3*(i%3),r=0.15+0.05*(i%4);b.ball(0xfff8ea,Math.cos(a)*r,0,Math.sin(a)*r,0.06,0.016,0.045,8)}b.ball(RED,0.05,0.02,0.03,0.018)});
/** The High Striker's puck on its way to the moon: red hot, with a tail of fire behind it (flying along -z). */
export function cometModel(){
  const g=new THREE.Group();g.add(shape('comet',b=>{b.cyl(0xffe0a0,0,0,0,0.3,0.3,0.16,rot(Math.PI/2,0,0),22);b.ring(RED,0,0,0,0.3,0.06)}));
  const tails=[[0xffffff,0.24,2.2],[0xffc040,0.4,4],[0xff5a20,0.62,6.5]].map(([c,r,l])=>{const m=new THREE.Mesh(new THREE.ConeGeometry(r,l,18,1,true).rotateX(Math.PI/2).translate(0,0,l/2),glow({color:c,transparent:true,opacity:0.5,depthWrite:false,blending:THREE.AdditiveBlending,side:THREE.DoubleSide,fog:false,unique:true}));g.add(m);return m});
  g.userData.pose=t=>{tails.forEach((m,i)=>{const k=1+0.14*Math.sin(t*(31+i*9))+0.08*Math.sin(t*57+i);m.scale.set(k,k,0.9+0.2*Math.sin(t*23+i*2))});g.children[0].rotation.z=t*9};
  return adaptPose(g,[]);
}
/** One disc for the coin pusher, lying flat, base at y=0. kind: token (brass), gold (the red five), roll5, roll20, */
//   the heavy ones: pig, moon, pouch, watch, slop
export const pusherDiscGeometry=(kind,r)=>shape('disc'+kind,b=>{
  if(kind==='pig'){const g=0xf0b828,d=0xc88a14;b.ball(g,0,0.1,0,r*0.66,0.085,r*0.82,16);b.ball(g,0,0.13,r*0.72,r*0.46,0.066,r*0.36,14);b.cyl(d,0,0.125,r*1.06,r*0.2,r*0.18,0.03,rot(Math.PI/2,0,0),12);for(const s of [-1,1]){b.ball(d,s*r*0.32,0.19,r*0.62,r*0.13,0.03,r*0.06,8);b.ball(0x2a1608,s*r*0.18,0.155,r*1.0,0.007,0.009,0.006,6);for(const z of [-0.5,0.45])b.cyl(d,s*r*0.36,0.025,z*r,r*0.16,r*0.15,0.05,undefined,8)}b.box(0x7a4a08,0,0.186,-r*0.1,r*0.1,0.004,r*0.5);b.ring(d,0,0.12,-r*0.84,r*0.12,0.006);return}
  if(kind==='moon'){b.ball(0xd8d2c0,0,r*0.94,0,r*0.94,r*0.94,r*0.94,18);for(let i=0;i<14;i++){const y=1-2*(i+0.5)/14,a=i*2.4,q=Math.sqrt(1-y*y);b.ball(0xa8a290,Math.cos(a)*q*r*0.88,r*0.94+y*r*0.88,Math.sin(a)*q*r*0.88,r*(0.12+0.08*(i%3)),r*(0.12+0.08*(i%3)),r*(0.12+0.08*(i%3)),8)}return}
  if(kind==='pouch'){b.ball(0x6a2a8a,0,r*0.62,0,r*0.9,r*0.66,r*0.86,14);b.cyl(0x6a2a8a,0,r*1.3,0,r*0.32,r*0.5,r*0.36,undefined,12);b.ring(GOLD,0,r*1.18,0,r*0.36,0.008,rot(Math.PI/2,0,0));for(let i=0;i<5;i++)b.cyl([0x5fe0ff,0xff6a9a,0x7dff8a][i%3],Math.cos(i*1.26)*r*0.95,0.022,Math.sin(i*1.26)*r*0.95,0.018,0.002,0.04,rot(0.6,i,0),5);return}
  if(kind==='watch'){const z=undefined;b.cyl(GOLD,0,0.02,0,r*0.86,r*0.86,0.04,z,24);b.cyl(CREAM,0,0.042,0,r*0.72,r*0.72,0.006,z,24);for(let i=0;i<12;i++)b.box(DARK,Math.sin(i*Math.PI/6)*r*0.6,0.047,Math.cos(i*Math.PI/6)*r*0.6,0.006,0.003,0.014,rot(0,i*Math.PI/6,0));b.box(DARK,0,0.049,-r*0.22,0.006,0.003,r*0.5);b.box(DARK,r*0.16,0.049,0,r*0.34,0.003,0.006);b.ring(GOLD,0,0.02,-r*1.05,r*0.16,0.007,rot(Math.PI/2,0,0));for(let i=0;i<6;i++)b.ring(GOLD,Math.sin(i*0.8)*r*0.3+r*0.2,0.008,-r*1.2-i*0.016,0.01,0.003,rot(Math.PI/2,0,i));return}
  if(kind==='slop'){b.cyl(0x5a9a3a,0,0.075,0,r*0.8,r*0.8,0.15,undefined,20);for(const y of [0.006,0.146])b.cyl(STEEL,0,y,0,r*0.84,r*0.84,0.012,undefined,20);b.cyl(CREAM,0,0.075,0,r*0.81,r*0.81,0.07,undefined,20);b.cyl(RED,0,0.09,r*0.78,0.012,0.002,0.04,undefined,6);b.ball(0x8ae05a,r*0.5,0.13,r*0.62,0.022,0.04,0.016,8);b.ball(0x8ae05a,-r*0.2,0.152,0,r*0.5,0.012,r*0.44,10);return}
  if(kind==='token'||kind==='gold'){const c=kind==='gold'?0xd8323a:0xe0b04e,e=kind==='gold'?0xffe08a:0xa8742a;b.cyl(c,0,0.006,0,r,r,0.012,undefined,18);b.ring(e,0,0.012,0,r*0.82,r*0.05,rot(Math.PI/2,0,0));b.box(e,0,0.013,0,r*0.5,0.003,r*0.12);b.box(e,0,0.013,0,r*0.12,0.003,r*0.5)}
  else{const c=kind==='roll20'?0xf0602a:0x5fc2f0;b.cyl(c,0,0.03,0,r,r,0.06,undefined,24);for(const k of [0.8,0.58])b.ring(DARK,0,0.06,0,r*k,0.004,rot(Math.PI/2,0,0));b.cyl(CREAM,0,0.031,0,r*0.36,r*0.36,0.062,undefined,16)}
},true).geometry;
/** The rubber shark's fin and back, swimming along +x; waterline at y=0. */
export const sharkFinModel=()=>shape('sharkfin',b=>{b.ball(0x5a6a7a,0,-0.02,0,0.17,0.05,0.07,12);b.cyl(0x4c5b6a,-0.01,0.07,0,0.075,0.004,0.15,rot(0,0,0.35),5);b.cyl(0x4c5b6a,-0.18,0.03,0,0.03,0.003,0.08,rot(0,0,0.7),5);for(const s of [-1,1])b.ball(0xffffff,0.12,0.012,s*0.045,0.014,0.014,0.01,7)},true);

// ---- odds and ends on the midway ---------------------------------------------------------------------------------------------
export const popcornCartModel=()=>{
  const g=new THREE.Group();
  g.add(lone(b=>{
    b.box(RED,0,0.75,0,1.1,0.7,0.65);b.box(GOLD,0,1.12,0,1.16,0.05,0.7);for(const x of [-1,1])for(const z of [-1,1])b.box(GOLD,x*0.52,1.55,z*0.3,0.04,0.85,0.04);
    b.box(RED,0,2.02,0,1.25,0.12,0.78);b.box(CREAM,0,2.13,0,1.0,0.1,0.6);
    for(let i=0;i<46;i++)b.ball(0xfbf0c8,Math.sin(i*2.4)*0.42*((i*7%10)/10),1.18+0.012*(46-i),Math.cos(i*2.4)*0.22,0.055,0.045,0.055,7);
    for(const x of [-0.42]){b.ring(0x2a2420,x,0.36,0.36,0.33,0.03);b.ring(0x2a2420,x,0.36,-0.36,0.33,0.03);for(let i=0;i<4;i++)for(const z of [0.36,-0.36])b.bar(GOLD,[x+Math.cos(i*0.785)*0.32,0.36+Math.sin(i*0.785)*0.32,z],[x-Math.cos(i*0.785)*0.32,0.36-Math.sin(i*0.785)*0.32,z],0.012)}
    b.box(DARK,0.45,0.2,0,0.06,0.4,0.5);b.bar(WOOD,[0.55,0.95,0.25],[1.0,1.05,0.25],0.025);b.bar(WOOD,[0.55,0.95,-0.25],[1.0,1.05,-0.25],0.025);
  }));
  const pane=glass({basic:true,color:0xfff2d0,opacity:0.1,side:THREE.DoubleSide});for(const z of [0.31,-0.31]){const p=new THREE.Mesh(new THREE.PlaneGeometry(1.0,0.8),pane);p.position.set(0,1.55,z);g.add(p)}
  if(typeof document!=='undefined'){const s=board(signArt('POPCORN',{w:512,h:160}),1.0,0.3);s.position.set(0,0.78,0.331);g.add(s)}
  g.add(bulbs(frameDots(1.2,0.7,0.2).map(([x,z])=>[x,2.1,z]),0.03));
  return g;
};
export const balloonBunchModel=()=>{const g=new THREE.Group(),C=[RED,GOLD,BLUE,GREEN,PINK,PURPLE];g.add(shape('bunch',b=>{b.cyl(DARK,0,0.12,0,0.16,0.12,0.24);for(let i=0;i<11;i++){const a=i*2.4,r=0.16+0.035*i,x=Math.cos(a)*r,z=Math.sin(a)*r,y=2.0+(i%4)*0.26;b.bar(0xe8e4da,[0,0.2,0],[x,y-0.2,z],0.004,4);b.ball(C[i%6],x,y,z,0.17,0.205,0.17,14)}},true));g.userData.pose=t=>{g.children[0].rotation.set(sway(t*0.9,0.04),0,sway(t*1.1,0.05))};return adaptPose(g,[])};
export const benchModel=()=>shape('bench',b=>{for(let i=0;i<3;i++)b.box(GREEN,0,0.46,-0.14+i*0.15,1.6,0.035,0.12);for(let i=0;i<2;i++)b.box(GREEN,0,0.66+i*0.17,-0.25,1.6,0.12,0.035);for(const s of [-1,1]){b.box(DARK,s*0.68,0.22,0,0.06,0.44,0.4);b.box(DARK,s*0.68,0.65,-0.27,0.05,0.5,0.05)}});
export const binModel=()=>shape('bin',b=>{for(let i=0;i<12;i++){const a=i*Math.PI/6;b.box(i%2?RED:CREAM,Math.sin(a)*0.25,0.4,Math.cos(a)*0.25,0.135,0.8,0.02,rot(0,a,0))}b.ring(GOLD,0,0.8,0,0.26,0.025,rot(Math.PI/2,0,0));b.ball(0xfbf0c8,0.05,0.78,0.03,0.17,0.08,0.17,8)});
/** One hold on the climbing wall. type: jug (a big orange bucket to hang on) or crimp (a thin blue edge). */
export const climbHoldGeometry=type=>shape('hold:'+type,b=>{
  if(type==='crimp'){b.box(0x3f8fd8,0,0,0.035,0.17,0.045,0.07);b.ball(0x3f8fd8,-0.085,0,0.035,0.03,0.024,0.04,8);b.ball(0x3f8fd8,0.085,0,0.035,0.03,0.024,0.04,8);b.cyl(STEEL,0,-0.005,0.072,0.012,0.012,0.01,rot(Math.PI/2,0,0),7)}
  else{b.ball(0xf07a2a,0,0,0.06,0.17,0.12,0.12,12);b.ball(0xf9a05a,0,0.07,0.075,0.12,0.045,0.075,10);b.cyl(STEEL,0,-0.03,0.175,0.02,0.02,0.012,rot(Math.PI/2,0,0),8)}
}).geometry;
export const climbLedgeGeometry=w=>shape('ledge'+w,b=>{b.box(0x8a5a34,0,-0.04,0.22,w,0.07,0.44);b.box(0x6e4526,0,-0.1,0.42,w,0.06,0.05);for(let i=0;i<=6;i++)b.bar(0xe8d9b0,[-w/2+i*w/6,-0.02,0.43],[-w/2+i*w/6,-0.3,0.43],0.008,5);for(const s of [-1,1])b.box(0x6e4526,s*(w/2-0.2),-0.2,0.15,0.07,0.3,0.3)}).geometry;
/** The player's hand on a game, back toward +z, fingers up, thumb at +x (a left hand). bare leaves the sleeve off; pose is one of src/assets/classic-hand.js. What it holds goes through its origin, along x. */
/** The player's own hands: setHands({cloak,skin}) takes the avatar's colors ([r,g,b], src/avatars/rigs.js) before any are made. */
export const HAND={sleeve:0x3d6fae,skin:0xe0b48c,cuff:0xf6ead0};
export function setHands(q){if(!q)return;const hex=(c,k)=>new THREE.Color(...c.slice(0,3).map(v=>Math.min(1,v*k))).getHex();Object.assign(HAND,{sleeve:hex(q.cloak,0.72),cuff:hex(q.cloak,0.42),skin:hex(q.skin,1)})}
export function gloveModel({bare=false,pose='grip',length=0.62}={}){
  const g=new THREE.Group(),h=classicHandModel({pose,skin:HAND.skin,sleeve:bare?null:HAND.sleeve,cuff:HAND.cuff,scale:1.12,tilt:-0.4,length});
  h.quaternion.set(0.5,0.5,0.5,0.5);h.position.set(-0.012,-0.07,0.006);g.add(h);return g;   // (its fingers, back and thumb turned to this one's up, front and side)
}
/** Umbrellas, all in one draw (n of them): the handle's grip at y=0, the canopy at about 0.75. */
export function umbrellaModel(n=1){
  const one=lone(b=>{const N=8;for(let i=0;i<N;i++){const a=i/N*Math.PI*2,k=i%2?0xffffff:0xd8d4d0;for(let j=0;j<3;j++){const u=(j+0.5)/3,r=0.62*u,h=0.2*(1-u*u);b.box(k,Math.sin(a)*r,0.62+h,Math.cos(a)*r,0.5*u+0.03,0.012,0.235,new THREE.Quaternion().setFromEuler(new THREE.Euler(0.18+0.5*u*0.8,a,0,'YXZ')))}}b.ball(0x6a5a50,0,0.85,0,0.02);b.bar(0x6a5a50,[0,-0.02,0],[0,0.83,0],0.011,5);b.ball(0x5a3420,0,-0.02,0,0.025)});
  const m=new THREE.InstancedMesh(one.geometry,one.material,n),C=[0xc83a3a,0x2f6ab0,0xe0b040,0x3a8a5a,0x7a4aa8,0x30343c,0xe08ab0,0x30343c].map(c=>new THREE.Color(c)),I=new THREE.Matrix4();
  for(let i=0;i<n;i++){m.setMatrixAt(i,I);m.setColorAt(i,C[(i*5+(i>>3))%C.length])}m.frustumCulled=false;m.userData.noAO=true;return m;
}
/** The way onto a ride: a lit arch with its name, a turnstile and a rope either side. Stand in front (+z) of it. */
export function rideGateModel({name='Ride',sub='1 COIN',c=0,w=3.2}={}){
  const g=carnivalBannerModel({name,sub,c,w,h:2.7});
  g.add(lone(b=>{for(const s of [-1,1]){b.bar(CREAM,[s*0.62,0,0],[s*0.62,1.02,0],0.05,10);b.ball(GOLD,s*0.62,1.06,0,0.075);for(let i=0;i<5;i++)b.bar(RED,[s*(0.62+i*(w/2-0.62)/5),0.92-0.16*Math.sin(i/5*Math.PI),0],[s*(0.62+(i+1)*(w/2-0.62)/5),0.92-0.16*Math.sin((i+1)/5*Math.PI),0],0.022,6)}
    b.cyl(STEEL,0.5,0.5,0,0.05,0.05,1,undefined,12);for(let i=0;i<3;i++){const a=i*Math.PI*2/3+Math.PI/2;b.bar(STEEL,[0.5,0.9,0],[0.5-0.52*Math.abs(Math.sin(a+0.4)),0.9+0.3*Math.cos(a),0.3*Math.cos(a+1)],0.02,6)}}));
  return g;
}
/** Where a coaster's train creeps by: a platform along z (len long, its edge at x=0, top at y) with stairs down toward +x, a roof and lamps. */
export function coasterStationModel({len=15,y=2.75,c=0}={}){
  const [c1,c2]=STRIPES[c%STRIPES.length],g=new THREE.Group(),W=2.7;
  g.add(lone(b=>{
    b.box(WOOD,W/2,y-0.08,0,W,0.16,len);b.box(GOLD,0.06,y+0.005,0,0.12,0.012,len);
    for(const x of [0.2,W-0.2])for(let z=-len/2+0.4;z<=len/2;z+=(len-0.8)/5)b.bar(CREAM,[x,0,z],[x,x>1?y+2.7:y,z],0.075,8);
    for(let z=-len/2+0.4;z<=len/2;z+=(len-0.8)/5)b.bar(CREAM,[W-0.2,y+2.62,z],[-1.7,y+2.95,z],0.05,6);
    const n=Math.round(len/0.6);for(let i=0;i<n;i++)b.box(i%2?c1:c2,0.35,y+2.88,-len/2+(i+0.5)*len/n,4.6,0.05,len/n+0.003,rot(0,0,-0.085));
    b.bar(CREAM,[W-0.05,y+1,-len/2],[W-0.05,y+1,-1],0.035);b.bar(CREAM,[W-0.05,y+1,1],[W-0.05,y+1,len/2],0.035);
    const k=11;for(let i=0;i<k;i++)b.box(i%2?WOOD:0x8a5a34,W+0.2+i*0.42,y-0.12-(i+0.5)*(y-0.1)/k,0,0.46,0.09,1.7);for(const z of [-0.85,0.85]){b.bar(CREAM,[W,y+0.95,z],[W+k*0.42,1.0,z],0.035);b.bar(DARK,[W,y-0.2,z],[W+k*0.42,0,z],0.06);for(let i=0;i<4;i++){const u=i/3;b.bar(CREAM,[W+u*k*0.42,(1-u)*(y-0.1),z],[W+u*k*0.42,(1-u)*(y-0.1)+1,z],0.028)}}
  }));
  g.add(bulbs(Array.from({length:Math.round(len/0.5)},(_,i)=>[-1.88,y+3.02,-len/2+0.25+i*0.5]),0.05));return g;
}
