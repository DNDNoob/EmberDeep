// What you see at the stands where you aim: skee-ball, darts, bottles, both ring tosses, the claw and the coin pusher. Each factory takes the stand's group and
// returns {draw(G,t,dt), cam(G,c), enter?(G)}: draw poses the pieces from the rules' state (G is null while nobody plays), cam fills
// c.p and c.look in the stand's own space (x across, z toward the player).
import * as THREE from 'three';
import {clamp,lerp,smoothstep} from '../lib/math.js';
import {glow,painted} from '../lib/materials.js';
import {mulberry32} from '../lib/rng.js';
import {lone,WOOD,RED,GOLD,BLUE,GREEN,PURPLE,DARK} from '../assets/carnival-kit.js';
import {skeeAlleyModel,skeeBallModel,balloonModel,dartModel,milkBottleModel,baseballModel,glassBottleModel,tossRingModel,duckPondModel,clawMachineModel,ticketRollParts,coinPusherModel,pusherDiscGeometry,sharkFinModel} from '../assets/carnival-booths.js';
import {duckyModel} from '../assets/carnival-people.js';
import {SKEE,skeeSpot,DARTS,BOTTLES,GAMES,stackOf,DUCKS,riverAt,sharkAt,CLAW,clawRolls,RINGS13,necks} from './rules.js';
import {PUSH,faceAt,newBed} from './pusher.js';

/** A glowing target ring, flat against +z (or lying down). */
export function reticle(r,flat){
  const g=new THREE.Group(),m=glow({color:0xfff2a0,transparent:true,opacity:0.95,depthTest:false,unique:true});
  g.add(new THREE.Mesh(new THREE.RingGeometry(r*0.8,r,28),m),new THREE.Mesh(new THREE.CircleGeometry(r*0.12,10),m));
  for(let i=0;i<4;i++){const q=new THREE.Mesh(new THREE.PlaneGeometry(r*0.14,r*0.5),m),a=i*Math.PI/2;q.position.set(Math.sin(a)*r*1.15,Math.cos(a)*r*1.15,0);q.rotation.z=-a;g.add(q)}
  if(flat)g.rotation.x=-Math.PI/2;g.traverse(o=>{o.renderOrder=20});g.visible=false;return g;
}
const place=(root,m,x=0,y=0,z=0)=>{m.position.set(x,y,z);root.add(m);return m};
const table=(root,w,h,d,z,c)=>place(root,lone(b=>{b.box(c,0,h/2,0,w,h,d);b.box(GOLD,0,h-0.03,d/2,w+0.02,0.04,0.02);b.box(WOOD,0,h+0.012,0,w+0.06,0.03,d+0.06)}),0,0,z);

export function skeeStage(root){
  const z0=-0.35,o={hoops:SKEE.hoops,ten:SKEE.ten},alley=place(root,skeeAlleyModel(o),0,0,z0);
  for(const s of [-1.3,1.3])place(root,skeeAlleyModel(o),s,0,z0);
  const ball=place(root,skeeBallModel()),rack=Array.from({length:SKEE.balls},(_,i)=>place(root,skeeBallModel(),0.53,1.06,z0-0.25-i*0.1));
  const arrow=new THREE.Group(),am=glow({color:0xffe070,transparent:true,opacity:0.85,unique:true});arrow.position.set(0,0.845,z0-0.18);root.add(arrow);
  for(let i=0;i<6;i++){const c=new THREE.Mesh(new THREE.CircleGeometry(0.05,3).rotateX(-Math.PI/2).rotateY(Math.PI/2),am);c.position.z=-0.3-i*0.3;arrow.add(c)}
  const target=alley.userData.target,mark=reticle(0.07);mark.children[0].material.color.setHex(0xffffff);target.add(mark);
  const v=new THREE.Vector3(),spot=(x,y,d=0.04)=>{v.set(x,y,d);target.updateMatrix();v.applyMatrix4(target.matrix);v.z+=z0;return v};
  let near=0;
  return {
    enter(){near=0},
    draw(G,t,dt){
      const left=G?G.left-(['aim','power','roll'].includes(G.phase)?1:0):SKEE.balls;rack.forEach((b,i)=>{b.visible=i<left});
      arrow.visible=!!G&&(G.phase==='aim'||G.phase==='power');ball.visible=!!G&&G.phase!=='done';mark.visible=arrow.visible;
      near+=((G&&(G.phase==='board'||G.phase==='sink'||G.phase==='roll'&&G.ft>SKEE.roll*0.6)?1:0)-near)*Math.min(1,dt*5);if(!G)return;
      const ax=G.phase==='aim'?G.x:G.ax,end=-(alley.userData.length-0.2);
      arrow.rotation.y=-Math.atan2(ax*0.33,-end);am.opacity=0.55+0.3*Math.sin(t*8);
      // where this roll would land: it climbs the board with the meter
      {const q=skeeSpot(ax,G.phase==='power'?G.m:0.2);mark.position.set(q.x,Math.max(0.03,q.y),0.05)}
      ball.scale.setScalar(1);
      if(G.phase==='roll'){
        const edge=ax*0.33,u=Math.min(1,G.ft/SKEE.roll);
        if(G.ft<SKEE.roll){const k=G.m<0.2?u*(1.55-u*0.75)*0.9:u;ball.position.set(edge*k,0.875,z0-0.18+end*k);ball.rotation.x=-k*40}
        else{const k=(G.ft-SKEE.roll)/SKEE.hop,q=skeeSpot(G.ax,G.m),p=spot(q.x,q.y);ball.position.set(lerp(edge,p.x,k),lerp(0.93,p.y,k)+Math.sin(k*Math.PI)*(0.1+0.16*G.m),lerp(z0-0.18+end,p.z,k))}
      }else if(G.phase==='board')ball.position.copy(spot(G.b.x,G.b.y));
      else if(G.phase==='sink'){
        const q=G.last.hole,k=Math.min(1,G.ft/0.3);
        if(q){ball.position.copy(spot(lerp(G.b?.x??q.x,q.x,k),lerp(G.b?.y??q.y,q.y,k),0.04-k*0.12));ball.scale.setScalar(1-0.4*k)}else{ball.position.set(ax*0.3,0.875,z0+end+0.1+G.ft*1.5)}
      }else ball.position.set(0,0.875,z0-0.18);
    },
    cam(G,c){c.p.set(0,lerp(1.72,1.95,near),lerp(0.62,-0.95,near));c.look.set(0,lerp(1.38,1.52,near),-3.3);c.fov=lerp(52,46,near)},
  };
}

const BOARD={y:1.12,z:-2.72};
export function dartStage(root){
  place(root,lone(b=>{b.box(0x2a4a6a,0,1.66,-0.05,2.5,1.5,0.06);for(const s of [-1,1]){b.box(GOLD,0,1.66+s*0.77,-0.02,2.6,0.07,0.08);b.box(GOLD,s*1.27,1.66,-0.02,0.07,1.6,0.08)}b.box(0x3a2418,0,0.86,0.1,2.7,0.22,0.36);b.box(GOLD,0,0.98,0.29,2.7,0.03,0.02)}),0,0,BOARD.z);
  // floating balloons: plain ones in four colors, gold ones, and black ones to leave alone
  const kinds=[RED,BLUE,GREEN,0xf0833a,GOLD,0x18141c],pool=Array.from({length:26},()=>{const g=new THREE.Group();kinds.forEach(c=>g.add(balloonModel(c)));g.position.z=BOARD.z+0.13;g.visible=false;root.add(g);return g});
  const aim=place(root,reticle(0.085),0,0,BOARD.z+0.24),dart=place(root,dartModel()),stuck=Array.from({length:6},()=>{const d=place(root,dartModel());d.visible=false;return d});
  const idle=Array.from({length:12},(_,i)=>({sx:-1.05+(i%6)*0.42,y:0.2+Math.floor(i/6)*0.55+(i%2)*0.12,kind:i===4?'gold':'plain',hue:(i*3)%4,id:i}));let n=0,seen=null;
  return {
    enter(){n=0;seen=null;stuck.forEach(d=>{d.visible=false})},
    draw(G,t,dt){
      if(!G)stuck.forEach(d=>{d.visible=false});
      const list=G?G.balloons:idle;
      pool.forEach((g,i)=>{const b=list[i];g.visible=!!b;if(!b)return;const k=b.kind==='gold'?4:b.kind==='black'?5:b.hue;g.children.forEach((m,j)=>{m.visible=j===k});
        g.position.x=b.sx;g.position.y=BOARD.y+b.y;g.rotation.z=Math.sin(t*1.7+b.id)*0.08;g.scale.setScalar((b.kind==='gold'?0.9:1.08)*smoothstep(-0.27,-0.1,b.y)*(1-smoothstep(1.22,1.4,b.y))+0.001)});
      aim.visible=!!G&&G.phase==='go';dart.visible=!!G?.shot;if(!G)return;
      aim.position.set(G.x,BOARD.y+G.y,BOARD.z+0.24);const pulse=1+0.25*Math.max(0,G.cool/DARTS.cool);aim.scale.setScalar(pulse);
      if(G.shot){const u=G.shot.ft/DARTS.fly,s=G.shot;dart.position.set(lerp(0.25,s.x,u),lerp(1.35,BOARD.y+s.y,u),lerp(0.1,BOARD.z+0.1,u));dart.rotation.x=lerp(0.12,-0.02,u)}
      if(G.last&&G.last!==seen){seen=G.last;if(!seen.hit){const d=stuck[n++%6];d.visible=seen.y>-0.15;d.position.set(seen.x,BOARD.y+seen.y,BOARD.z+0.06);d.rotation.set(0,0,0);d.userData.age=0}}
      // a dart that missed droops and drops: left in the board, its fins look like another sight
      for(const d of stuck){if(!d.visible)continue;const a=d.userData.age+=dt;d.rotation.x=-Math.min(1.3,a*5);if(a>0.18)d.position.y-=(a-0.18)*9*dt;if(d.position.y<0.9)d.visible=false}
    },
    mark:(x,y)=>[x,BOARD.y+y,BOARD.z+0.25],   // where that aim is out in the booth, for a rival's sight
    cam(G,c){c.p.set(0,1.66,0.35);c.look.set(0,1.62,-2.7)},
  };
}

export function bottleStage(root){
  const Y=1.16,Z=-2.85,most=stackOf(5).length;table(root,2.3,Y,0.5,Z,BLUE);
  place(root,lone(b=>{for(let i=0;i<7;i++)b.box(i%2?0x3a2a4a:0x4a3660,-1.8+i*0.6,1.55,-0.5,0.6,2.6,0.04)}),0,0,Z);
  const cart=new THREE.Group();cart.position.set(0,Y+0.027,Z);root.add(cart);
  const wheels=lone(b=>{b.box(RED,0,0.035,0,0.95,0.03,0.3);b.box(GOLD,0,0.035,0.155,0.95,0.034,0.01);for(const s of [-1,1])for(const z of [-0.1,0.1])b.cyl(DARK,s*0.36,0.012,z,0.024,0.024,0.03,new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(1,0,0),Math.PI/2),12)});cart.add(wheels);
  const up=Array.from({length:most},()=>{const m=milkBottleModel();cart.add(m);return m});
  const aim=place(root,reticle(0.075),0,0,Z+0.2),dot=new THREE.Mesh(new THREE.CircleGeometry(0.028,16),glow({color:0xff6a4a,transparent:true,opacity:0.95,depthTest:false,unique:true}));place(root,dot,0,0,Z+0.2).renderOrder=21;
  const ball=place(root,baseballModel()),loose=[],spare=Array.from({length:BOTTLES.balls},(_,i)=>place(root,baseballModel(),0.72+i*0.12,1.03,-0.16));let seen=0,round=-1;
  const stack=(spots,lift)=>{loose.length=0;seen=0;up.forEach((m,i)=>{const s=spots[i];m.visible=!!s;if(!s)return;m.position.set(s.x,lift+s.y-BOTTLES.h/2,0);m.rotation.set(0,0,0)})};
  const reset=()=>{round=-1;wheels.visible=false;cart.position.x=0;stack(stackOf(3),0)};reset();
  return {
    enter(){round=-1},
    draw(G,t,dt){
      if(!G&&round>=0)reset();
      spare.forEach((b,i)=>{b.visible=!G||i<G.left-(G.phase==='done'?0:1)});
      aim.visible=!!G&&(G.phase==='aim'||G.phase==='wind');dot.visible=!!G&&G.phase==='wind';ball.visible=!!G&&G.phase!=='done'&&G.phase!=='next'&&G.left>0;
      if(G){
        if(G.round!==round){round=G.round;wheels.visible=round===2;stack(G.spots,round===2?0.05:0)}
        cart.position.x=GAMES.bottles.cart(G);
        const j=G.shake?G.shake*0.05:0,ox=Math.sin(t*47)*j,oy=Math.cos(t*39)*j;aim.position.set(G.x+ox,Y+G.y+oy,Z+0.2);aim.scale.setScalar(1+(G.phase==='wind'?0.5*Math.max(0,1-G.wind):0));
        if(G.phase==='wind')dot.position.set(G.x+ox,Y+G.y+oy-(1-Math.min(1,G.wind))*0.75,Z+0.21);   // where it would drop to if you let go now
        if(G.phase==='fly'){const u=G.ft/BOTTLES.fly,s=G.shot;ball.position.set(lerp(0.25,s.x,u),lerp(1.35,Y+s.y,u)+Math.sin(u*Math.PI)*(0.3-0.22*s.power),lerp(0.1,Z,u));ball.rotation.x=u*18}
        else{const w=G.phase==='wind'?Math.min(1.2,G.wind):0;ball.position.set(0.3+0.1*w+ox*0.4,1.22+0.2*w+oy*0.4,-0.05+0.16*w)}
        for(;seen<G.falls.length;seen++){const f=G.falls[seen];loose.push({m:up[f.i],vx:f.dir*(0.4+f.hard*(0.6+(f.i%3)*0.35)),vy:0.5+f.hard*(0.7+(f.i%2)*0.5),vz:-0.3-f.hard*(0.8+(f.i%4)*0.2),w:f.dir*(3+4*f.hard+f.i%4)})}
      }
      for(const q of loose){if(!q.m.visible)continue;q.vy-=9*dt;q.m.position.x+=q.vx*dt;q.m.position.y+=q.vy*dt;q.m.position.z+=q.vz*dt;q.m.rotation.z-=q.w*dt;q.m.rotation.x-=q.w*0.6*dt;if(q.m.position.y<-1)q.m.visible=false}
    },
    mark:(x,y)=>[x,Y+y,Z+0.2],
    cam(G,c){c.p.set(0,1.66,0.35);c.look.set(0,1.55,-2.85)},
  };
}

export function ringStage(root){
  const Y=0.72,Z=-1.62,top=Y+0.03+0.31;table(root,1.7,Y,1.15,Z,PURPLE);
  const m=new THREE.Matrix4();
  for(const [pts,c] of [[1,0x4fae74],[2,0xd8453c],[7,0xf0c040]]){const mine=necks.filter(n=>n.pts===pts),base=glassBottleModel(c),q=new THREE.InstancedMesh(base.geometry,base.material,mine.length);mine.forEach((n,i)=>q.setMatrixAt(i,m.makeTranslation(n.x,Y+0.027,Z+n.y)));q.computeBoundingSphere();root.add(q)}
  const aim=place(root,reticle(0.07,true),0,top,Z),rings=Array.from({length:RINGS13.rings},(_,i)=>place(root,tossRingModel({r:0.05,color:[RED,BLUE,GOLD][i%3]}))),rest=i=>[0.75+(i%2)*0.02,1.0+i*0.016,-0.14];
  const push=new THREE.Group(),pm=glow({color:0xfff2a0,transparent:true,opacity:0.9,depthTest:false,unique:true});for(let i=0;i<4;i++){const a=i*Math.PI/2,q=new THREE.Mesh(new THREE.CircleGeometry(0.022,3).rotateZ(Math.PI/2).translate(0,0.09,0).rotateZ(-a).rotateX(-Math.PI/2),pm);q.renderOrder=20;push.add(q)}root.add(push);
  let used=0,near=0,fx=0,fy=0;
  const put=()=>rings.forEach((r,i)=>{r.position.set(...rest(i));r.rotation.set(0,0,0);r.visible=true});put();
  return {
    enter(){used=0;near=0;put()},
    draw(G,t,dt){
      if(!G&&used){used=0;put()}
      aim.visible=!!G&&G.phase==='aim';push.visible=!!G&&G.phase==='hop'&&G.q.leans>0;
      near+=((G&&(G.phase==='hop'||G.phase==='drop')?1:0)-near)*Math.min(1,dt*4);if(!G)return;
      aim.position.set(G.x,top,Z+G.y);used=G.shots-G.left;const r=rings[used],q=G.q;if(!r||!q)return;
      if(G.phase==='fly'){const u=Math.min(1,G.ft/RINGS13.fly);r.position.set(lerp(0.2,q.x,u),lerp(1.35,top,u)+Math.sin(u*Math.PI)*0.4,lerp(0,Z+q.y,u));r.rotation.set(Math.sin(G.ft*16)*0.25*(1-u),0,Math.cos(G.ft*13)*0.25*(1-u))}
      else if(G.phase==='hop'){const u=Math.min(1,G.ft/G.hopT),lx=q.tx-q.x,ly=q.ty-q.y;r.position.set(lerp(q.x,q.tx,u),top+Math.sin(u*Math.PI)*0.17,Z+lerp(q.y,q.ty,u));r.rotation.set(ly*2.2*Math.sin(u*Math.PI)+Math.sin(t*23)*0.12,0,-lx*2.2*Math.sin(u*Math.PI));push.position.copy(r.position)}
      else if(G.phase==='drop'){const k=Math.min(1,G.ft/0.3),on=G.last.i>=0,off=Math.abs(q.x)>0.76||Math.abs(q.y)>0.5;r.position.set(q.x,top-(on?0.13:off?0.9:0.25)*k*k,Z+q.y);r.rotation.set(on?0:0.5*k,0,on?0:0.35*k);if(off&&k>=1)r.visible=false}
      fx=lerp(fx,r.position.x,Math.min(1,dt*5));fy=lerp(fy,r.position.z-Z,Math.min(1,dt*5));
    },
    mark:(x,y)=>[x,top,Z+y,1],
    cam(G,c){c.p.set(fx*0.4*near,lerp(2.12,1.95,near),lerp(-0.12,-0.62,near));c.look.set(fx*0.6*near,lerp(0.9,0.95,near),-1.58+fy*0.5*near)},
  };
}

export function duckStage(root){
  const Z=-0.98,pond=place(root,duckPondModel({hw:DUCKS.hw,r:DUCKS.r}),0,0,Z),Y=pond.userData.water;
  const birds=Array.from({length:DUCKS.n},(_,i)=>{const d=place(root,duckyModel({kind:i===5?2:i%3===1?1:0})),ring=tossRingModel({r:0.085,color:RED});ring.position.y=0.1;ring.visible=false;d.add(ring);return {d,ring}});
  const aim=place(root,reticle(0.11,true),0,Y+0.02,Z),ring=place(root,tossRingModel({r:0.085,color:RED})),fin=place(root,sharkFinModel()),bitten=tossRingModel({r:0.085,color:RED});bitten.position.set(0.1,0.03,0);bitten.rotation.z=0.9;fin.add(bitten);
  const idle={flow:0,ducks:GAMES.ducks.start().ducks};
  return {
    draw(G,t,dt){
      pond.userData.pose(t);const q=G||idle;if(!G)idle.flow+=dt*DUCKS.speed;
      q.ducks.forEach((k,i)=>{const p=riverAt(k.s+q.flow),b=birds[i];b.d.position.set(p.x,Y-0.015,Z+p.z);b.d.rotation.y=p.face+Math.PI/2;b.d.userData.pose(t,i*2);b.ring.visible=!!k.ring});
      {const p=sharkAt(q),bite=G?.bite!==undefined?Math.max(0,1-(G.t-G.bite)/0.8):0;fin.position.set(p.x,Y+0.01+Math.sin(bite*Math.PI)*0.16+Math.sin(t*3)*0.006,Z+p.z);fin.rotation.y=p.face+Math.PI;fin.rotation.z=Math.sin(bite*Math.PI)*0.7;bitten.visible=!!G&&G.bite!==undefined&&G.t-G.bite<5}
      aim.visible=!!G&&G.phase==='aim';ring.visible=!!G&&G.phase==='fly';if(!G)return;
      aim.position.set(G.x,Y+0.16,Z+G.y);
      if(G.phase==='fly'){const u=G.ft/DUCKS.fly;ring.position.set(lerp(0.2,G.shot.x,u),lerp(1.4,Y+0.1,u)+Math.sin(u*Math.PI)*0.42,lerp(0.4,Z+G.shot.y,u));ring.rotation.set(Math.sin(G.ft*14)*0.3*(1-u),0,0)}
    },
    mark:(x,y)=>[x,Y+0.16,Z+y,1],
    cam(G,c){c.p.set(0,1.86,0.62);c.look.set(0,0.82,-1.0)},
  };
}

export function clawStage(root){
  const Z=-1.0,cab=place(root,clawMachineModel({hx:CLAW.x[1],hz:CLAW.y[1]}),0,0,Z),bed=cab.userData.bed,{carriage,claw,depth}=cab.userData,flat=new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(1,0,0),Math.PI/2),{chute}=CLAW;
  // the chute: a hole with a wall round it to keep the heap out
  cab.add(lone(b=>{b.cyl(0x0c0710,chute.x,bed+0.002,chute.y,chute.r,chute.r,0.012,undefined,26);for(let i=0;i<20;i++){const a=i*Math.PI/10;b.box(i%2?0xf6ead0:RED,chute.x+Math.cos(a)*(chute.r+0.012),bed+0.07,chute.y+Math.sin(a)*(chute.r+0.012),0.012,0.14,0.064,new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0,1,0),-a))}b.ring(GOLD,chute.x,bed+0.14,chute.y,chute.r+0.012,0.012,flat)}));
  const dot=new THREE.Mesh(new THREE.CircleGeometry(0.02,16).rotateX(-Math.PI/2),glow({color:0xff3050,transparent:true,opacity:0.85,unique:true}));cab.add(dot);
  // the heap, drawn in two draws a size
  const parts={},m=new THREE.Matrix4(),q4=new THREE.Quaternion(),e=new THREE.Euler(),p=new THREE.Vector3(),one=new THREE.Vector3(1,1,1);
  for(const v of Object.keys(CLAW.sizes)){const b=ticketRollParts({value:+v,r:CLAW.sizes[v].r}),cap=CLAW.stock[v]+4;parts[v]=[b.body,b.label].filter(Boolean).map(x=>{const i=new THREE.InstancedMesh(x.geometry,x.material,cap);i.frustumCulled=false;cab.add(i);return i})}
  const put=(q,x,y,z,n)=>{e.set((q.a*7%1-0.5)*0.9,(q.a/6.283-0.5)*1.5,(q.a*3%1-0.5)*0.5);m.compose(p.set(x,y,z),q4.setFromEuler(e),one);for(const i of parts[q.v])i.setMatrixAt(n,m)};
  let shown=clawRolls(mulberry32(3)),still=null,falls=[];
  const REACH=0.17,y0=carriage.position.y-0.16;   // the claw's height on a short cable
  return {
    rest(rolls){shown=rolls;still=null},heap:()=>shown,
    enter(){falls=[];still=null},
    draw(G,t,dt){
      if(G)shown=G.rolls;
      const x=G?G.x:chute.x,y=G?G.y:chute.y,lift=G?G.lift:1,floor=G?.floor||0,low=clamp((y0-(bed+floor+REACH*0.55))/depth,0,1);
      const open=!G||G.phase==='move'||G.phase==='drop'&&G.ft<1.12?1:G.got?0.42:0.08;
      carriage.position.x=x;carriage.position.z=y;cab.userData.pose(t,(1-lift)*low,open,G?G.ox:0,G?G.oy:0);
      dot.visible=!!G&&G.phase==='move';
      if(dot.visible){let top=0;for(const q of shown){const d=Math.hypot(q.x-x,q.y-y);if(d<q.r)top=Math.max(top,q.z+Math.sqrt(q.r*q.r-d*d))}dot.position.set(x,bed+top+0.012,y)}
      // rolls settle to where the rules have them; the one in the claw goes where the claw goes
      let moving=still!==shown||!!G?.got||falls.length>0;still=shown;
      for(const q of shown){const want=bed+q.z;if(q.from){q.h=claw.position.y+carriage.position.y-REACH;q.v3=0;q.from=0}q.h??=want;if(q.h>want+1e-4){q.v3=(q.v3||0)+9*dt;q.h=Math.max(want,q.h-q.v3*dt);moving=true}else{q.h=want;q.v3=0}}
      if(G?.paid&&!G.paid.out){G.paid.out=true;falls.push({q:G.paid,h:claw.position.y+carriage.position.y-REACH,v:0})}
      if(!moving)return;
      const n={};for(const q of shown){n[q.v]??=0;put(q,q.x,q.h,q.y,n[q.v]++)}
      if(G?.got){const q=G.got;n[q.v]??=0;put(q,x+claw.position.x,Math.max(bed+q.r,carriage.position.y+claw.position.y-REACH-q.r*0.35),y+claw.position.z,n[q.v]++)}
      falls=falls.filter(f=>{f.v+=9*dt;f.h-=f.v*dt;if(f.h<bed-0.15)return false;n[f.q.v]??=0;put(f.q,chute.x,f.h,chute.y,n[f.q.v]++);return true});
      for(const v in parts)for(const i of parts[v]){i.count=n[v]||0;i.instanceMatrix.needsUpdate=true}
    },
    cam(G,c){c.p.set(0.05,2.02,0.36);c.look.set(0,1.14,-1.02)},
  };
}

export function pusherStage(root){
  const Z=-0.62,cab=place(root,coinPusherModel({hw:PUSH.hw,back:PUSH.back}),0,0,Z),{y:bed,chute}=cab.userData,m=new THREE.Matrix4(),q4=new THREE.Quaternion(),e=new THREE.Euler(),p=new THREE.Vector3(),one=new THREE.Vector3(1,1,1);
  const parts={};for(const k of Object.keys(PUSH.kinds)){const i=parts[k]=new THREE.InstancedMesh(pusherDiscGeometry(k,PUSH.kinds[k].r),painted({roughness:0.55,metalness:k==='token'||k==='gold'?0.3:0}),k==='token'?240:24);i.frustumCulled=false;cab.add(i)}
  const base=bed-0.005,shelf=bed+0.061,aim=new THREE.Mesh(new THREE.PlaneGeometry(0.012,0.62).translate(0,-0.31,0),glow({color:0xfff2a0,transparent:true,opacity:0.45,unique:true}));chute.add(aim);
  let bed0=newBed(mulberry32(21)),fresh=true;
  const put=(k,n,x,h,z,rx=0,rz=0,a=0)=>{m.compose(p.set(x,h,z),q4.setFromEuler(e.set(rx,a,rz)),one);parts[k].setMatrixAt(n,m)};
  return {
    rest(b){bed0=b;fresh=true},bed:()=>bed0,
    enter(G){bed0=G.bed;fresh=true},
    draw(G,t){
      aim.visible=!!G&&G.phase==='play'&&G.left>0;if(G)chute.position.x=G.x;if(!G&&!fresh)return;fresh=!!G;
      const B=G?G.bed:bed0,f=faceAt(B.t),n={};for(const k in parts)n[k]=0;cab.userData.pose(t,f);
      for(const d of B.discs){const k=d.tip?clamp((B.t-d.tip)/0.22,0,1):1,h=d.up?shelf:lerp(shelf,base,k*k),tilt=d.up?0:Math.sin(k*Math.PI)*0.7;put(d.kind,n[d.kind]++,d.x,h,-d.y,tilt,0,PUSH.kinds[d.kind].heavy?0.4*Math.sin(d.r*900):d.x*40)}
      if(G){
        for(const a of G.air){const u=a.ft/PUSH.fall;put('token',n.token++,a.x,lerp(chute.position.y-0.1,shelf+0.05,u*u),-PUSH.back+0.12,1.2+u*5,0)}
        for(const q of G.fell){const u=G.t-q.at,side=q.won?0:Math.sign(q.d.x);put(q.d.kind,n[q.d.kind]++,q.d.x+side*0.25*Math.min(1,u*2),base-4.6*u*u,-q.d.y+(q.won?0.09+u*0.35:0),q.won?u*9:0,side*-u*7)}
      }
      for(const k in parts){parts[k].count=Math.min(n[k],k==='token'?240:24);parts[k].instanceMatrix.needsUpdate=true}
    },
    cam(G,c){c.p.set(0,2.0,0.3);c.look.set(0,0.98,-0.98);c.fov=62},
  };
}
