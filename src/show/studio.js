// The studio, as it looks and where everybody stands: a round stage with the wheel in the middle, the letter board at the back (-z), the robots' side on the left, the players'
// on the right, and seats all the way round but for the way in (+z). Its own space: the middle of the stage at the origin. Built in steps, like the rest of what is down here.
import * as THREE from 'three';
import {handOn} from '../assets/classic-hand.js';
import {glow,painted} from '../lib/materials.js';
import {hash2} from '../lib/rng.js';
import {lone,canvasArt,board,showText,bulbs,rot} from '../assets/carnival-kit.js';
import {misfortuneWheelModel,letterBoardModel,showHostModel,showRobotModel,showStandModel,wiredAudienceModel,headCapModel,stillOf,showHammerModel,showMalletModel} from '../assets/show.js';
import {WEDGES} from './rules.js';
import {TRIALS} from './trials.js';

export const STAGE=8.8,WALL=17.2,BOARD_Z=-12.4,AISLE=2.3;
const Q90=Math.PI/2,TAU=Math.PI*2,polar=(a,r)=>({x:Math.sin(a)*r,z:-Math.cos(a)*r});   // a: clockwise from the board
/** Where contestant i of n stands on a side (0: the robots), and which way they face (yaw: the wheel). */
export function place(side,i,n){const a=(side?1:-1)*(Q90+(i-(n-1)/2)*(n>3?0.3:0.44)),q=polar(a,5.3),s=polar(a,4.35);return {...q,yaw:a-Math.PI,stand:s,out:[Math.sin(a),-Math.cos(a)]}}
/** The seats: [{x,y,z,ry,k}]. */
export function seating(low){
  const out=[],rows=low?[[10.9,0.5],[12.6,1.35]]:[[10.8,0.5],[12.3,1.25],[13.8,2.0]];rows.forEach(([r,y],j)=>{const a0=0.86,a1=Math.PI-0.27,n=Math.floor((a1-a0)*r/(low?1.75:1.32));for(const s of [-1,1])for(let i=0;i<=n;i++){const a=s*(a0+(a1-a0)*(i+(j%2)*0.5)/(n+0.5)),q=polar(a,r);out.push({...q,y,ry:-a,k:Math.floor(hash2(i,j*2+(s>0?1:0),5)*5)})}});return out;
}
/** Someone in the audience has the seat nearest the players: where a contestant ends up. */
export const HOT={a:1.62,r:9.45};
export const hotSeat=i=>{const a=HOT.a+(i?Math.ceil(i/2)*(i%2?1:-1)*0.13:0);return {...polar(a,HOT.r),yaw:a-Math.PI,a}};

/** out: {group, steps, and what moves}. o: the room's hooks. */
export function planStudio({low=false,o}){
  const g=new THREE.Group(),out={group:g,robots:[],stands:[],signs:[]},dark=c=>painted({color:c,vertexColors:false,roughness:0.9});g.visible=false;
  const lit=(r,g_,b_,q={})=>glow({color:new THREE.Color(r,g_,b_),unique:true,...q});
  out.steps=[
    ()=>{ // the floor, the wall of curtain, the lid
      const T=canvasArt(1024,1024,(c,w)=>{const m=w/2;c.fillStyle='#140a20';c.fillRect(0,0,w,w);for(let i=0;i<20;i++){c.beginPath();c.moveTo(m,m);c.arc(m,m,m*0.985,i*TAU/20,(i+1)*TAU/20);c.closePath();c.fillStyle=i%2?'#2a1244':'#4a1230';c.fill()}c.strokeStyle='#e8b23a';c.lineWidth=9;for(const r of [0.985,0.62,0.43]){c.beginPath();c.arc(m,m,m*r,0,7);c.stroke()}for(let i=0;i<20;i++){const a=(i+0.5)*TAU/20;c.save();c.translate(m+Math.sin(a)*m*0.8,m-Math.cos(a)*m*0.8);c.rotate(a);c.fillStyle='#e8b23a';c.beginPath();for(let k=0;k<10;k++){const b=k*Math.PI/5,s=k%2?11:27;c.lineTo(Math.sin(b)*s,-Math.cos(b)*s)}c.fill();c.restore()}}).tex;
      const floor=new THREE.Mesh(new THREE.CircleGeometry(STAGE,72).rotateX(-Q90),new THREE.MeshStandardMaterial({map:T,roughness:0.22,metalness:0.1}));floor.position.y=0.012;out.floor=floor;g.add(floor);
      const rest=new THREE.Mesh(new THREE.CircleGeometry(WALL+0.4,48).rotateX(-Q90),dark(0x120a18));rest.position.y=0;g.add(rest);const lid=new THREE.Mesh(new THREE.CircleGeometry(WALL+0.4,40).rotateX(Q90),dark(0x08060c));lid.position.y=11.4;g.add(lid);
      const N=low?220:420,gap=0.142,pos=[],idx=[],H=11.4;for(let i=0;i<=N;i++){const a=Math.PI+gap+(TAU-2*gap)*i/N,f=0.17*Math.sin(i*1.9)+0.05*Math.sin(i*0.73),q=polar(a,WALL+f);pos.push(q.x,0,q.z,q.x,H,q.z);if(i<N)idx.push(i*2,i*2+2,i*2+1,i*2+1,i*2+2,i*2+3)}
      const cg=new THREE.BufferGeometry();cg.setAttribute('position',new THREE.Float32BufferAttribute(pos,3));cg.setIndex(idx);cg.computeVertexNormals();g.add(new THREE.Mesh(cg,painted({color:0x6a1020,vertexColors:false,roughness:0.95,side:THREE.DoubleSide})));
      const rim=out.rim=lit(1.8,1.1,0.4),ring=new THREE.Mesh(new THREE.TorusGeometry(STAGE,0.05,6,96).rotateX(Q90),rim);ring.position.y=0.03;g.add(ring);
      // the way in: a short passage from the shutter, an arch over the end of it
      g.add(lone(b=>{for(const s of [-1,1]){b.box(0x1a1020,s*(AISLE+0.16),1.9,WALL-0.2,0.32,3.8,3.2);b.cyl(0xe8b23a,s*(AISLE+0.05),1.8,WALL-1.9,0.16,0.16,3.6,undefined,16)}b.box(0x1a1020,0,3.7,WALL-0.2,2*AISLE+0.6,0.4,3.2);b.box(0x5a1626,0,0.02,WALL-4.6,2*AISLE-0.5,0.03,8.4);b.box(0x0a0810,0,7.6,WALL-0.05,2*AISLE+1.2,7.6,0.3)}));
    },
    ()=>{ // the tiers the seats stand on
      g.add(lone(b=>{const rows=low?[[10.9,0.5],[12.6,1.35]]:[[10.8,0.5],[12.3,1.25],[13.8,2.0]];rows.forEach(([r,y],j)=>{const r0=r-0.75,r1=j===rows.length-1?WALL:rows[j+1][0]-0.7;for(const s of [-1,1]){const q=new THREE.Shape(),A=a=>Q90-a,a0=0.8,a1=Math.PI-0.24,from=s>0?A(a1):A(-a0),to=s>0?A(a0):A(-a1);q.absarc(0,0,r1,from,to,false);q.absarc(0,0,r0,to,from,true);b.add(new THREE.ExtrudeGeometry(q,{depth:y,bevelEnabled:false,curveSegments:18}).rotateX(-Q90),j%2?0x2a1436:0x341a40,0,0,0)}})}));
    },
    ()=>{ // overhead: the ring all the wires go to, and the thing in the middle of it
      g.add(lone(b=>{b.add(new THREE.CylinderGeometry(6.1,9.5,1.7,48,1,true),0x20242a,0,7.35,0);b.add(new THREE.CylinderGeometry(6.0,9.4,1.7,48,1,true).scale(-1,1,1),0x15181c,0,7.32,0);for(const [r,y] of [[6.1,8.2],[9.5,6.5],[7.8,7.4]])b.ring(0x59636b,0,y,0,r,0.11,rot(Q90));
        for(let i=0;i<12;i++){const a=i*TAU/12,q=polar(a,6.1);b.limb(0x1b1f24,[q.x,8.2,q.z],[q.x*0.18,9.0+0.2*(i%2),q.z*0.18],i%3?0.11:0.2);const p=polar(a+0.13,8.6);b.cyl(0x15181c,p.x,6.65,p.z,0.17,0.13,0.46,undefined,12)}
        b.cyl(0x3b4247,0,9.6,0,1.15,1.5,2.6,undefined,30);b.ring(0xe8b23a,0,8.4,0,1.16,0.09,rot(Q90));b.ring(0xe8b23a,0,9.3,0,1.4,0.07,rot(Q90));b.ball(0x1b1f24,0,8.3,0,0.9,0.4,0.9,24)}));
      const core=out.core=lit(0.6,1.4,2),m=new THREE.Mesh(new THREE.SphereGeometry(0.5,20,12),core);m.position.y=8.05;g.add(m);
      const caps=lone(b=>{for(let i=0;i<12;i++){const p=polar(i*TAU/12+0.13,8.6);b.cyl(0xffffff,p.x,6.415,p.z,0.12,0.12,0.02,undefined,14)}});g.add(new THREE.Mesh(caps.geometry,lit(2.6,2.2,1.5)));
      out.beamM=new THREE.MeshBasicMaterial({color:0xffe2b0,vertexColors:true,transparent:true,opacity:0.09,depthWrite:false,blending:THREE.AdditiveBlending,side:THREE.DoubleSide,fog:false});
      out.beams=Array.from({length:low?4:8},(_,i)=>{const p=polar(i*TAU/(low?4:8)+0.13,8.6),c=new THREE.Group();c.position.set(p.x,6.4,p.z);const G=new THREE.CylinderGeometry(0.12,1.0,6.4,20,1,true).translate(0,-3.2,0),col=[];for(let k=0;k<G.attributes.position.count;k++){const v=G.attributes.position.getY(k)>-1?1:0;col.push(v,v,v)}G.setAttribute('color',new THREE.Float32BufferAttribute(col,3));const cone=new THREE.Mesh(G,out.beamM);cone.renderOrder=7;c.add(cone);c.rotation.order='YXZ';g.add(c);return c});
    },
    ()=>{ // the board, its title, and the two signs that tell the audience what it feels
      const b=out.board=letterBoardModel();b.position.z=BOARD_Z;g.add(b);
      const name=canvasArt(1536,300,(c,w,h)=>{c.clearRect(0,0,w,h);showText(c,'WHEEL OF MISFORTUNE',w/2,h/2,190,'#ffd23f',{max:w*0.94,edge:'#c8202e'})}),t=board(name,8.6,1.68);t.material.transparent=true;t.material.color.setScalar(1.7);t.position.set(0,6.35,BOARD_Z+0.1);g.add(t);
      g.add(bulbs(Array.from({length:41},(_,i)=>{const u=i/20-1;return [u*4.7,7.15+0.6*(1-u*u),BOARD_Z+0.12]}),0.06));
      for(const s of [-1,1]){const art=canvasArt(512,160,()=>{}),m=board(art,2.6,0.81),q=polar(s*0.62,9.6);m.position.set(q.x,5.3,q.z);m.rotation.y=-s*0.62;let was='';const say=(text,on)=>{const k=text+on;if(k===was)return;was=k;art.redraw((c,w,h)=>{c.fillStyle='#0c080e';c.fillRect(0,0,w,h);c.strokeStyle=on?text==='BOO'?'#ff3a2a':'#3aff8a':'#33282c';c.lineWidth=10;c.strokeRect(6,6,w-12,h-12);showText(c,text,w/2,h/2+4,96,on?text==='BOO'?'#ff5a4a':'#aaffc0':'#4a3a40',{max:w*0.86,edge:'#000'})})};say('APPLAUSE',false);g.add(m,lone(b=>{b.box(0x15181c,q.x-Math.sin(s*0.62)*-0.06,5.3,q.z-Math.cos(s*0.62)*0.06,2.75,0.95,0.1,rot(0,-s*0.62,0));b.bar(0x15181c,[q.x,5.75,q.z-0.05],[q.x,6.7,q.z],0.04)}));out.signs.push(say)}
    },
    ()=>{out.wheel=misfortuneWheelModel({wedges:WEDGES,fates:TRIALS});g.add(out.wheel)},
    ()=>{out.host=showHostModel();g.add(out.host);out.hammer=showHammerModel();out.hammer.visible=false;g.add(out.hammer);out.mallet=showMalletModel();out.mallet.scale.setScalar(0.72);out.mallet.add(handOn({at:[0,0.12,0],dir:[0,1,0],along:[-1,0.15,-0.15],scale:1/0.72,me:o?.avatarColors?.()}));out.mallet.visible=false},
    ...[0,1,2].map(i=>()=>{const r=showRobotModel({n:i}),q=place(0,i,3),s=showStandModel({color:[0x7a1626,0x23477a,0x8a641a][i]});r.position.set(q.x,0,q.z);r.rotation.y=-q.yaw;s.position.set(q.stand.x,0,q.stand.z);s.rotation.y=Math.PI-q.yaw;g.add(r,s);out.robots.push(r);out.stands[i]=s}),
    ()=>{out.nurse=showRobotModel({n:1});out.nurse.visible=false;out.cap=headCapModel();out.cap.visible=false;g.add(out.nurse,out.cap)},
    // the audience: five Delvers, each once asleep and once applauding
    ...[[0.62,0.28,0.2],[0.24,0.42,0.62],[0.3,0.5,0.28],[0.6,0.5,0.2],[0.46,0.3,0.56]].map((col,i)=>()=>{
      const a=o?.createAvatar?.({id:'seat'+i,peer:{col,look:0,wear:0}});if(!a)return;const body={x:0,y:0,z:0,vx:0,vz:0,bob:0,crouchBlend:0},still=act=>{a.userData.act={turn:0,lean:0,lift:0,bare:true,...act};a.userData.pose(1,body,0,act.pitch||0,1.6);return stillOf(a)};
      (out.stills??=[]).push({out:still({bend:0.3,crouch:0.55,legs:[0.95,0.9],L:[0.1,-0.02,-0.15],R:[0.1,-0.02,0.15],head:0.1,pitch:-0.75}),up:still({bend:-0.08,crouch:0.5,legs:[0.9,0.95],L:[0.17,0.42,-0.05],R:[0.17,0.42,0.05],head:0,pitch:0.35})});a.geometry.dispose()}),
    ()=>{out.audience=wiredAudienceModel({seats:seating(low),stills:out.stills||[],head:1.32});g.add(out.audience)},
  ];
  /** Fresh stands for the players' side, and whoever stands behind them. */
  out.seatPlayers=(n,make)=>{
    for(const q of out.cast||[]){q.g.removeFromParent();q.stand.removeFromParent()}out.cast=Array.from({length:n},(_,i)=>{const q=place(1,i,n),s=showStandModel({color:[0x2f8a55,0x2466b0,0x7a3fa6,0xc8622a,0x2a8a92,0xa83a6a][i]}),p=new THREE.Group(),a=make(i);p.rotation.order='YXZ';if(a){a.visible=true;a.userData.noAO=true;p.add(a)}s.position.set(q.stand.x,0,q.stand.z);s.rotation.y=Math.PI-q.yaw;g.add(p,s);return {g:p,a,stand:s,at:q}})};
  return out;
}
