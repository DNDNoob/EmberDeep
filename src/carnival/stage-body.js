// The stands you play with your whole body: High Striker, the rope ladder, the dead hang, the rock wall and the sack race, plus the two you
// mostly watch: the pigs and the cups. Same shape as stage-aim.js: {draw(G,t,dt), cam(G,c), body?(G), enter?(G)}; body is where you are,
// for your friends to see. c.roll tips the camera, c.free lets the player look around.
import * as THREE from 'three';
import {clamp,lerp,ease,smoothstep} from '../lib/math.js';
import {glow,painted} from '../lib/materials.js';
import {mulberry32} from '../lib/rng.js';
import {lone,WOOD,CREAM,RED,GOLD,BLUE,DARK} from '../assets/carnival-kit.js';
import {highStrikerModel,ropeLadderModel,hangBarModel,pigTrackModel,cupModel,cupBallModel,climbHoldGeometry,climbLedgeGeometry,HAND,gloveModel,carnivalBannerModel} from '../assets/carnival-booths.js';
import {carnivalPersonModel,racingPigModel,sackModel} from '../assets/carnival-people.js';
import {STRIKER,LADDER,HANG,TRACK,SACK,HOLLER} from './rules.js';
import {WALL,LEDGE,DIRS,wallHolds,bestHold,leapMark} from './climb.js';

const place=(root,m,x=0,y=0,z=0)=>{m.position.set(x,y,z);root.add(m);return m};
// your hands, left then right, seen from the back: the thumbs point in
const gloves=(root,o)=>[-1,1].map(s=>{const g=place(root,gloveModel(o));g.scale.x=-s;g.visible=false;return g});

export function strikerStage(root){
  const tower=place(root,highStrikerModel(),0,0,-0.35),{puck,lever,base,top}=tower.userData,mallet=new THREE.Group();
  mallet.add(lone(b=>{b.bar(WOOD,[0,0,0],[0,1.05,0],0.022,8);b.cyl(0x6e3f22,0,1.05,0,0.12,0.12,0.36,new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(1,0,0),Math.PI/2),18);for(const s of [-1,1])b.cyl(GOLD,0,1.05,s*0.17,0.126,0.126,0.03,new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(1,0,0),Math.PI/2),18)}));
  const lean=place(root,mallet,1.35,0,0.55);let ring=0;
  return {
    enter(){ring=0},
    draw(G,t,dt){
      const on=G&&G.phase!=='done'&&G.phase!=='rise';ring=Math.max(0,ring-dt*0.8);
      if(!on){lean.position.set(1.0,0.06,0.35);lean.rotation.set(0.12,0,0.22)}
      else{   // up over the shoulder as you charge, then down on the lever
        const k=G.phase==='swing'?ease(G.t/0.4):0,wind=G.phase==='ready'?0.2:0.35+0.65*Math.min(1,G.n/STRIKER.jackpot)+Math.sin(t*40)*0.01*(G.rate||0);
        lean.position.set(lerp(0.5,0.08,k),lerp(0.62+0.25*wind,0.78,k),lerp(0.75,1.02,k));lean.rotation.set(lerp(0.15+0.5*wind,-1.62,k),0,lerp(-0.18,0,k));
      }
      lever.rotation.x=G&&G.phase==='rise'?0.14*Math.max(0,1-G.t*2):0;
      const h=G?G.h:0;puck.position.y=base+Math.min(h,1)*(top-base-0.16)+Math.max(0,h-1)*(top-base);puck.visible=h<9;
      if(G&&h>=1&&!G.rang){G.rang=true;ring=1}
      tower.userData.pose(t,ring);
    },
    cam(G,c){const h=Math.min(G.h,G.win&&G.phase==='rise'?7:1),done=G.phase==='rise'||G.phase==='done'&&!G.win;c.p.set(0,1.66,2.5);c.look.set(0,done?Math.max(1.6,0.8+h*6):1.75,-0.35);c.fov=done?80:72},
  };
}

export function ladderStage(root){
  const rig=place(root,ropeLadderModel({len:LADDER.length})),{h0,pitch,len}=rig.userData,hands=gloves(rig.userData.roll);let ring=0;
  const at=p=>({y:h0+Math.tan(pitch)*len*p,z:-len*p});
  return {
    enter(){ring=0},
    draw(G,t,dt){
      ring=Math.max(0,ring-dt*0.6);if(G&&G.p>=1&&!G.rang){G.rang=true;ring=1}
      rig.userData.pose(t,G?G.tilt:Math.sin(t*0.8)*0.05,ring);
      hands.forEach((g,i)=>{g.visible=!!G&&G.phase!=='fall'&&G.phase!=='done';if(!G)return;
        const reach=len*G.p/Math.cos(pitch)+0.75,step=((reach/0.42+i*0.5)%1);g.position.set(i?0.24:-0.24,0.05+Math.sin(step*Math.PI)*0.07,-reach-0.2+step*0.42);g.rotation.set(-1.35,0,0)});
    },
    at,body(G){const q=at(G.p);return {x:0,y:Math.max(0,q.y-0.75),z:q.z+0.2}},
    cam(G,c){
      const q=at(G.p),fall=G.phase==='fall'?ease(Math.min(1,G.ft/0.7)):0,side=Math.sign(G.tilt||1);
      c.p.set(Math.sin(G.tilt)*0.35+side*fall*0.9,lerp(q.y+0.62,0.75,fall),q.z+0.55);
      c.look.set(c.p.x*0.4+side*fall*2,lerp(q.y+0.62+Math.sin(pitch)*1.2+0.05,2.2,fall),q.z-4);c.roll=-G.tilt*0.55-side*fall*0.9;
    },
  };
}

export function hangStage(root){
  const bar=place(root,hangBarModel()).userData.bar,hands=gloves(root),clown=place(root,carnivalPersonModel({role:'clown',seed:2,hold:'feather'}),4,0,0.35),box=place(root,lone(b=>{b.box(RED,0,0.42,0,0.6,0.84,0.5);for(const y of [0.04,0.8])b.box(GOLD,0,y,0,0.63,0.07,0.53)}),4,0,0.35);clown.userData.noAO=true;let near=0;
  return {
    enter(){near=0},
    draw(G,t,dt){
      // the clown with the feather hurries in on his box a second early, and off again after
      const due=!!G&&G.phase==='hang'&&HANG.visits.some(([a,b])=>G.t>a-1.2&&G.t<b);near=clamp(near+(due?dt:-dt)/1.1,0,1);clown.visible=box.visible=near>0;
      if(near>0){const x=lerp(4.4,0.5,ease(near));clown.position.set(x,0.84,0.5);box.position.set(x,0,0.5);clown.rotation.y=near<1?-Math.PI/2:Math.PI+0.3;clown.userData.pose(t,{speed:near<1?1:0,state:near<1?'':'tickle'})}
      hands.forEach((g,i)=>{g.visible=!!G&&(G.phase==='ready'||G.phase==='hang'||G.phase==='done'&&G.tickets>0);if(!G)return;
        const slip=G.slip||0,j=Math.sin(t*34+i*2)*0.006*slip;g.position.set((i?-0.26:0.26)+j,bar-0.045-slip*0.05,-0.045-slip*0.03);g.rotation.set(0,Math.PI,0)});
    },
    body(G){return {x:0,y:G.phase==='fall'?0.2:0.62,z:0.1}},
    cam(G,c,t){
      const fall=G.phase==='fall'||G.phase==='done'&&!G.tickets?ease(Math.min(1,(G.ft||2)/0.45)):0,slip=G.slip||0,sw=Math.sin(t*1.5)*0.03+(G.tickle&&G.phase==='hang'?Math.sin(t*19)*0.02:0);
      c.p.set(sw+Math.sin(t*31)*0.012*slip,lerp(2.36-slip*0.1,1.0,fall),-0.78+Math.sin(t*1.1)*0.05);c.look.set(sw*3,lerp(2.42,1.0,fall),6);c.roll=sw*0.6;c.free=0.9;
    },
  };
}

export function pigStage(root){
  const track=place(root,pigTrackModel({len:TRACK}),-TRACK/2,0,-1),pigs=[0,1,2,3].map(i=>{const p=racingPigModel({color:i});p.rotation.y=Math.PI/2;return place(root,p,-TRACK/2-0.35,0.04,-1.4-i*0.8)});
  const mark=new THREE.Mesh(new THREE.ConeGeometry(0.13,0.26,4).rotateX(Math.PI),glow({color:0xffe070}));place(root,mark).visible=false;
  let open=0,cx=0,prev=[0,0,0,0];
  return {
    enter(){prev=[0,0,0,0];cx=-TRACK/2+1.5},
    draw(G,t,dt){
      const run=G&&G.phase!=='gate';open+=((run?1:0)-open)*Math.min(1,dt*9);track.userData.pose(t,open);
      pigs.forEach((p,i)=>{
        const u=G?G.p[i]:0,over=G&&u>=1?Math.min(1,G.t-G.T-(i===G.first?0:G.run[i].lag)):0,x=-TRACK/2-0.35+(TRACK+0.4)*u+Math.min(1,over)*0.9;
        const v=G&&dt?clamp((u-prev[i])/dt*5,0,1.3):0;prev[i]=u;p.position.x=x;p.userData.pose(t+i*3,{speed:run?Math.max(v,over>0&&over<1?0.6:0):0});p.userData.goggles(G&&i===G.mine&&G.goggles);
      });
      mark.visible=!!G&&G.phase!=='done';if(G){const m=pigs[G.mine].position;const u=(G.t/HOLLER.beat)%1;mark.position.set(m.x,1.12+(G.first<0&&G.phase==='race'?0.2*Math.abs(Math.sin(u*Math.PI)):0.06*Math.sin(t*5)),m.z);mark.rotation.y=t*3}
      const lead=G?Math.max(...G.p):0;cx+=((G?-TRACK/2+TRACK*lead*0.96:0)-cx)*Math.min(1,dt*3);
    },
    cam(G,c){const x=clamp(cx,-6.5,6.8);c.p.set(x,2.5,2.1);c.look.set(x+0.5,0.35,-2.6)},
  };
}

export function cupStage(root){
  const Y=1.0,Z=-0.82,gap=0.42;
  place(root,lone(b=>{b.box(0x2f6a4a,0,Y-0.02,0,1.7,0.05,0.75);b.box(GOLD,0,Y-0.05,0.38,1.74,0.05,0.03);b.box(WOOD,0,(Y-0.04)/2,-0.05,1.5,Y-0.06,0.55)}),0,0,Z);
  const man=carnivalPersonModel({role:'worker',seed:5});place(root,man,0,0,Z-0.72);man.userData.noAO=true;
  const cups=[0,1,2].map(()=>{const c=place(root,cupModel());c.scale.setScalar(1.35);return c}),ball=place(root,cupBallModel()),arrow=new THREE.Mesh(new THREE.ConeGeometry(0.05,0.1,4).rotateX(Math.PI),glow({color:0xffe070}));place(root,arrow).visible=false;
  const X=s=>(s-1)*gap;
  return {
    mood:on=>man.userData.mad(on),
    draw(G,t){
      const lift=[0,0,0];let bx=0,show=false;
      if(!G){cups.forEach((c,i)=>c.position.set(X(i),Y+0.005,Z));ball.visible=false;arrow.visible=false;man.userData.pose(t,{state:Math.sin(t*0.4)>0.6?'point':''});return}
      const cur=G.phase==='mix'?G.swaps[G.at]:null,u=Math.min(1,G.u);
      cups.forEach((c,i)=>{
        const s=G.slot[i];let x=X(s),z=0;
        if(cur&&(s===cur[0]||s===cur[1])){const to=s===cur[0]?cur[1]:cur[0],k=ease(u);x=lerp(X(s),X(to),k);z=Math.sin(k*Math.PI)*0.17*cur[2]*(s===cur[0]?1:-1)}
        if(i===G.ball){bx=x;if(G.phase==='show')lift[i]=smoothstep(0.1,0.5,G.t)*(1-smoothstep(1.2,1.7,G.t))}
        if(G.phase==='reveal'){if(s===G.pick)lift[i]=smoothstep(0,0.3,G.t);if(i===G.ball)lift[i]=Math.max(lift[i],smoothstep(0.6,0.9,G.t))}
        if(G.phase==='done'&&(s===G.pick||i===G.ball))lift[i]=1;
        c.position.set(x,Y+0.005+lift[i]*0.24,Z+z);c.rotation.x=-lift[i]*0.35;
      });
      show=lift[G.ball]>0.02;ball.visible=show;ball.position.set(bx,Y+0.005,Z);
      arrow.visible=G.phase==='pick';arrow.position.set(X(G.pick),Y+0.46+Math.sin(t*6)*0.02,Z);arrow.rotation.y=t*3;
      // his hands go faster than hands should
      man.userData.pose(G.phase==='mix'?t*(3+G.round*4):t,{state:G.phase==='mix'||G.phase==='show'?'reach':G.phase==='pick'?'point':G.right?'cheer':'wave'});
    },
    mark:x=>[X(x+1),Y+0.42,Z,2],
    cam(G,c){c.p.set(0,1.6,0.3);c.look.set(0,1.08,-0.95)},
  };
}

export function sackStage(root){
  const L=SACK.length,W=10,lane=[-3.4,-2.3,-1.2,1.2,2.3];
  place(root,lone(b=>{
    b.box(0x6f8a45,0,0.015,-L/2-1.5,W,0.03,L+7);for(const x of [-4,-2.85,-1.75,-0.6,0.6,1.75,2.85,4])b.box(0xf4efe0,x,0.034,-L/2,0.06,0.01,L);
    for(const z of [0,-L])for(let i=0;i<16;i++)for(let k=0;k<2;k++)b.box((i+k)%2?0x1c1a1a:0xffffff,-4+(i+0.5)*0.5,0.036,z-k*0.3,0.5,0.012,0.3);
    for(const s of [-1,1]){for(let z=1.5;z>-L-4;z-=2.4){b.bar(CREAM,[s*4.9,0,z],[s*4.9,0.9,z],0.04,6);b.ball(s>0?RED:BLUE,s*4.9,0.94,z,0.07,0.07,0.07,8)}b.bar(0xc8a868,[s*4.9,0.8,1.5],[s*4.9,0.8,-L-4],0.018,5)}
    for(let i=0;i<14;i++)for(const s of [-1,1])b.box([GOLD,0xd8b85a][i%2],s*(5.6+(i%3)*0.3),0.3,-1.5-i*2.3,1.1,0.6,0.7);
  }));
  place(root,carnivalBannerModel({name:'Finish',sub:'NO CRYING',w:8.6,h:2.7,c:5}),0,0,-L-0.3);
  const kids=lane.map((x,i)=>{const g=place(root,new THREE.Group(),x,0,0),k=carnivalPersonModel({role:'kid',seed:i+2}),s=sackModel();s.scale.set(0.9,0.75,0.9);k.position.y=0.06;k.userData.noAO=true;k.rotation.y=s.rotation.y=Math.PI;g.add(k,s);return {g,k}});
  const mine=place(root,sackModel(),0,0,0);mine.visible=false;
  return {
    draw(G,t){
      kids.forEach((q,i)=>{const k=G?.kids[i],p=k?k.p*L:0,run=G&&G.phase==='race'&&k.p<1.1;
        q.g.position.set(lane[i],run?Math.abs(Math.sin(t*9+i))*0.24:0,0.4-Math.min(p,L+3));q.g.rotation.x=run?-0.12:0;
        q.k.visible=!k?.friend;q.k.userData.pose(t+i,{state:G&&k.p>=1?'cheer':'reach'})});   // a friend hops in this sack instead
      mine.visible=!!G&&G.phase!=='done';if(G)mine.position.set(0,Math.abs(Math.sin(G.x*2.1))*0.16*Math.min(1,G.v),0.35-G.x);
    },
    lane,body(G){return {x:0,y:Math.abs(Math.sin(G.x*2.1))*0.2*Math.min(1,G.v),z:0.4-G.x}},
    cam(G,c){const hop=Math.abs(Math.sin(G.x*2.1))*0.2*Math.min(1,G.v);c.p.set(0,1.5+hop,0.45-G.x);c.look.set(0,1.15+hop*0.5,-G.x-6);c.fov=72+Math.min(8,G.v*2)},
  };
}

const UP=1.25;   // holds sit this far above the feet of whoever hangs from them
export function wallStage(root,{tower}){
  const cap={jug:240,crimp:300},inst={},m=new THREE.Matrix4(),q=new THREE.Quaternion(),e=new THREE.Euler(),s=new THREE.Vector3(),p=new THREE.Vector3(),mats=painted({roughness:0.7});
  for(const k of Object.keys(cap)){const g=inst[k]=new THREE.InstancedMesh(climbHoldGeometry(k),mats,cap[k]);g.frustumCulled=false;root.add(g)}
  const ledges=Array.from({length:WALL.ledges},(_,i)=>(i+1)*LEDGE),planks=new THREE.InstancedMesh(climbLedgeGeometry(5),mats,ledges.length);ledges.forEach((y,i)=>planks.setMatrixAt(i,m.makeTranslation(0,y,0.05)));planks.computeBoundingSphere();root.add(planks);
  place(root,lone(b=>{for(const y of [0,...ledges])if(y<WALL.height)for(let c=0;c<5;c++){b.ring(GOLD,(c-2)*0.8,y+UP+0.02,0.13,0.085,0.022);b.box(DARK,(c-2)*0.8,y+UP+0.1,0.06,0.07,0.05,0.14)}}));
  function fill(holds){
    const n={jug:0,crimp:0};
    holds.forEach((h,i)=>{if(h.type==='ledge'||n[h.type]>=cap[h.type])return;e.set(0,0,((i*7)%9-4)*0.09);s.setScalar(0.94+((i*5)%4)*0.05);inst[h.type].setMatrixAt(n[h.type]++,m.compose(p.set(h.x,h.y+UP,0.1),q.setFromEuler(e),s))});
    for(const k in n){inst[k].count=n[k];inst[k].instanceMatrix.needsUpdate=true}
  }
  fill(wallHolds(mulberry32(11)));
  // rings of light round whatever is in reach, a brighter one on what you are going for, and the mark a leap swings out
  const lamp=(r,w,c,o)=>{const g=new THREE.Mesh(new THREE.RingGeometry(r,r+w,30),glow({color:c,transparent:true,opacity:o,depthWrite:false,unique:true}));g.visible=false;g.renderOrder=5;root.add(g);return g};
  const near=DIRS.map(()=>lamp(0.17,0.018,0xffffff,0.5)),goal=lamp(0.19,0.035,0x7dff8a,0.95),mark=lamp(0.09,0.05,0xffe070,1),fan=Array.from({length:7},()=>{const d=new THREE.Mesh(new THREE.CircleGeometry(0.022,10),mark.material);d.visible=false;root.add(d);return d});
  // two hands on two arms: the arms are what tells you which is which
  const hands=gloves(root,{bare:true}),arms=[0,1].map(()=>{const g=place(root,lone(b=>{b.cyl(HAND.sleeve,0,0.5,0,0.072,0.043,1,undefined,12);b.cyl(HAND.cuff,0,0.97,0,0.047,0.047,0.04,undefined,12)}));g.visible=false;return g}),dir=new THREE.Vector3(),yUp=new THREE.Vector3(0,1,0);
  const at=[{x:0,y:0},{x:0,y:0}],eye={x:0,y:0};let last=null;
  const body=G=>{   // where the climber is, falls and all
    if(G.phase!=='fall')return {x:G.x,y:G.y};
    const drop=Math.min(4.2,G.ft*G.ft*9),back=smoothstep(0.85,1.45,G.ft),to=G.ropes>0?G.rest:{x:0,y:0};return {x:lerp(G.from[0],to.x,back),y:lerp(Math.max(0,G.from[1]-drop),to.y,back)};
  };
  return {
    enter(G){fill(G.holds);last=null;eye.x=eye.y=0;at.forEach(h=>{h.x=h.y=0})},
    draw(G,t,dt){
      const on=!!G&&G.phase!=='fall'&&G.phase!=='done',still=on&&(G.phase==='hold'||G.phase==='charge');
      near.forEach((g,i)=>{const h=still&&G.phase==='hold'?bestHold(G,DIRS[i]):null;g.visible=!!h;if(h)g.position.set(h.x,h.y+UP,0.2)});
      const lm=on&&G.phase==='charge'?leapMark(G,G.dir):null,tg=lm?lm.to:G?.move?.to;goal.visible=on&&!!tg;if(goal.visible){goal.position.set(tg.x,tg.y+UP,0.21);goal.scale.setScalar(lm?.on?1.25:1);goal.material.color.setHex(lm?(lm.on?0x7dff8a:0xffffff):0x7dff8a)}
      mark.visible=!!lm;fan.forEach((d,i)=>{d.visible=!!lm;if(lm){const u=(i+1)/8;d.position.set(lerp(G.x,lm.x,u),lerp(G.y,lm.y,u)+UP+Math.sin(u*Math.PI)*0.16,0.24)}});if(lm){mark.position.set(lm.x,lm.y+UP,0.24);mark.material.color.setHex(lm.on?0x7dff8a:0xffe070)}
      if(G){const w=body(G),k=G.phase==='fall'?1:Math.min(1,dt*9);eye.x=lerp(eye.x,w.x,k);eye.y=lerp(eye.y,w.y,k)}
      hands.forEach((g,i)=>{
        g.visible=arms[i].visible=on;if(!on){last=null;return}
        const sx=(i?1:-1)*(G.at.type==='crimp'?0.045:0.085),h=at[i];let tx=G.at.x+sx,ty=G.at.y,k=Math.min(1,dt*11);
        if(!last)k=1;
        if(G.phase==='reach'){const lead=i===G.hand,u=clamp(G.ft/G.need,0,1),a=lead?ease(clamp(u*1.6,0,1)):ease(clamp(u*2-1,0,1)),m=G.move;tx=lerp(m.x0,m.x1,a)+(i?0.085:-0.085);ty=lerp(m.y0,m.y1,a)+(lead?0:Math.sin(a*Math.PI)*0.03);k=Math.min(1,dt*30)}
        else if(G.phase==='leap'){const u=G.ft/G.need;tx=G.x+(i?0.13:-0.13);ty=G.y+0.14*Math.sin(u*Math.PI);k=Math.min(1,dt*30)}
        else if(G.phase==='charge')ty-=0.09*Math.min(1,G.charge);
        else if(G.none>0&&i===(G.hand^1))ty+=0.1*Math.sin(G.none/0.25*Math.PI);
        h.x=lerp(h.x,tx,k);h.y=lerp(h.y,ty,k);const shake=(G.grip<30?1:0)*Math.sin(t*38+i)*0.008;
        g.position.set(h.x+shake,h.y+UP+0.035,0.23);g.rotation.set(-0.2,0,(i?1:-1)*0.1);
        // the arm runs from the shoulder, just under the eye, up to the wrist
        const sh=p.set(eye.x+(i?0.27:-0.27),eye.y+0.86,1.35);dir.set(g.position.x,g.position.y-0.07,0.27).sub(sh);const L=dir.length();arms[i].position.copy(sh);arms[i].quaternion.setFromUnitVectors(yUp,dir.divideScalar(L));arms[i].scale.set(1,L,1);
      });
      last=G;
    },
    body(G){const w=body(G);return G.best>=WALL.height-0.01&&G.over?{x:0,y:tower.userData.top,z:-1.6}:{x:w.x,y:w.y,z:0.62}},
    cam(G,c,t){
      if(G.over&&G.tickets===10){   // up top: the clouds below you, and the first hoop of the way down
        const a=2.73+Math.sin(t*0.12)*0.1,y=tower.userData.top+1.65;c.p.set(0.6,y,-1.2);c.look.set(0.6+Math.sin(a)*10,y-1.0,-1.2-Math.cos(a)*10);c.free=3.1;c.fov=78;return;
      }
      const low=G.phase==='charge'?-0.06*Math.min(1,G.charge):0;
      c.p.set(eye.x*0.92+Math.sin(t*2.1)*0.01,eye.y+1.42+low+Math.sin(t*1.3)*0.012,1.72);c.look.set(eye.x*0.97,eye.y+1.86+low,0);c.fov=84;c.free=2.6;
    },
  };
}
