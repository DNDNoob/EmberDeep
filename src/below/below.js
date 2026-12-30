// The visit below: the hall's elevator once it has somewhere to go, the gallery with the lab behind
// its glass, the stairs with their windows, what follows you down them, and the room at the foot. Everybody's own: friends see each other down here, and the robot is on the visit's clock and so in one place for all of them, but the elevator
// you ride, the windows you stop at and what comes after you are yours. Plan: plan.js. Looks: build.js. The six windows: scenes.js.
import * as THREE from 'three';
import {clamp,ease,smoothstep} from '../lib/math.js';
import {turnToward,angDiff} from '../lib/anim.js';
import {HALL,hallCollide,hallAt,toHall,fromHall} from '../kart/deep.js';
import {DROP,CAR,STOP,GALLERY,LAB,SCANNER,CABS,STAIRS,FOOT,SHOW,CHASE,chaseStep,robotAt,walkIn,floorAt,roundAt,onStairs} from './plan.js';
import {planBelow} from './build.js';
import {createScenes} from './scenes.js';
import {createWindow} from './window.js';
import {createShowroom} from '../show/show.js';

const Q90=Math.PI/2,WHITE=[0.92,0.98,1],BULB=[0.66,0.82,1],FIRE=[1,0.52,0.18],REACH=1.6;
/** b: the walker's body. home(caught): put them back at the paddock. spot(id,x,y,z): a creature is there, in the plan's space - has the player looked at it? avatar(): a likeness of the player. fade(k): how black the screen is. game: what the show behind the shutter needs to know about the visit (src/show/show.js), and hammer(): has the player won one? */
export function createBelow({group,o,b,cam,scene,low,snd,say,rumble,clock,avatar,home,fade,spot,game}){
  let on=false,u=null,parts=null,scenes=null,todo=[],ready=false,where='hall',shape='car',car=null,last=0,foot=0,look=[0,0],yaw=null,rolled=0,whir=0,taken=null,shutters=new Map(),chase=null,safe=false,shutter=0,door=0,done=false,known=0,rattled=-9,show=null,later=[],pane=null,late=0;
  const shows=[],P={x:0,y:0,z:0},E={x:0,y:0,z:0},V=new THREE.Vector3(),L={t:-1,open:0,lit:0,dial:-1,shake:0,tick:0};
  const place=(q,out=P)=>{const h=toHall(q.x,q.z);out.x=h.x;out.z=h.z;out.y=q.y-(HALL.y-DROP);return out},put=q=>Object.assign(b,fromHall(q.x,q.z)),hush=()=>Object.assign(b,{vx:0,vy:0,vz:0});
  const inHall=()=>where==='hall',vol=(x,z,far=9)=>{const d=Math.hypot(P.x-x,P.z-z);return clamp(1.1-d/far,0,1)};

  // ---- building it, a piece a frame, while the elevator is on its way
  function plan(){
    if(parts)return;parts=planBelow({low,name:String(o.me?.().name||'DELVER').toUpperCase().slice(0,14)});parts.group.position.set(HALL.x,HALL.y-DROP,HALL.z);parts.group.rotation.y=HALL.ry;parts.group.visible=false;group.add(parts.group);
    scenes=createScenes({o,avatar,snd:(n,p)=>snd(n,p)});
    show=createShowroom({o,cam,low,snd,say,rumble,b,fade,...game,toStage:q=>{const h=toHall(q.x,q.z);return {x:h.x-SHOW.x,z:h.z-SHOW.z}},toRoom:(x,z)=>fromHall(x+SHOW.x,z+SHOW.z),floor:()=>HALL.y-DROP+FOOT.y,yaw0:-HALL.ry});show.group.position.set(SHOW.x,FOOT.y,SHOW.z);parts.group.add(show.group);
    later=[...show.steps,()=>{Promise.resolve(o.compile?.(show.group,cam,scene)).catch(()=>{})}];
    todo=[...parts.steps,...scenes.plays.map((_,i)=>()=>{const s=scenes.make(i),p=parts.panes[i];s.S.g.position.z=-0.2;p.group.add(s.S.g);p.label(s.plate);shows[i]={...s,t:0,on:false};s.play(0.01);s.S.g.visible=false}),
      ()=>{Promise.resolve(o.compile?.(parts.group,cam,scene)).catch(()=>{}).then(()=>{ready=true})}];   // while it is hidden: its one lamp stands for the hall's, so the count is right
  }
  const prepare=()=>{o.paintPieces?.();if(todo.length)todo.shift()();else if(ready===true&&later.length&&(late=(late+1)%4)===0)later.shift()();if(!pane&&parts?.pane)pane=createWindow({parts,cam,root:group,snd,rumble,me:o.avatarColors?.()})};   // the studio is built while you are on the stairs

  // ---- the elevator
  function lift(t,dt){
    if(L.t>=0){
      L.t+=dt;const s=L.t,here=s>8&&ready===true;if(s>8&&!here)L.t=8;
      L.lit=here?0:1;L.dial=s<7.4?-1+1.76*(s/7.4)**1.15:here?0.76+0.24*smoothstep(8.1,8.7,s):0.76+0.02*Math.sin(t*31);L.shake=smoothstep(3.5,7.2,s)*(here?1-smoothstep(8.2,8.8,s):1);
      const n=Math.floor((L.dial+1)*4);if(n!==L.tick){L.tick=n;snd('liftTick',{up:true})}if(!L.said&&s>8.7){L.said=true;snd('liftStop');rumble(500,0.5,0.7)}
      L.open=ease(clamp((s-9.1)/1.7,0,1));if(!L.rolled&&s>9.1){L.rolled=true;snd('belowDoors')}
    }
    // in, and away: out of one car and into the same car somewhere else, while the doors are shut
    const p=place(b),A=inHall()?CAR:STOP,aboard=Math.abs(p.x-A.x)<1.05&&p.z<A.z-0.35&&p.z>A.z-2;
    if(car){
      car.t+=dt;const s=car.t,T=car.long;L.open=s<T?1-ease(clamp(s/1.3,0,1)):ease(clamp((s-T)/1.7,0,1));L.shake=0.7*smoothstep(1.6,2.6,s)*(1-smoothstep(T-1.2,T-0.4,s));L.dial=1+0.9*smoothstep(1.8,T-0.8,s)*car.d;if(car.d<0)L.dial=1.9-0.9*smoothstep(1.8,T-0.8,s);
      const dark=smoothstep(2.1,2.3,s)*(1-smoothstep(2.6,2.9,s))+0.5*Math.max(0,Math.sin(s*37))*smoothstep(4.6,4.7,s)*(1-smoothstep(5,5.1,s));fade(dark*0.97);
      if(!car.over&&s>2.45){car.over=true;const d=car.d,q=place(b);put({x:q.x+d*(STOP.x-CAR.x),z:q.z+d*(STOP.z-CAR.z)});b.y-=d*DROP;where=car.d>0?'below':'hall';shape='car';reveal()}
      if(!car.said&&s>T-0.35){car.said=true;snd('liftStop');rumble(400,0.4,0.6)}if(!car.rolled&&s>T){car.rolled=true;snd('belowDoors')}if(s>T+1.8){car=null;L.dial=1;known=-1e9}
    }else if(L.open>0.98&&aboard&&(known+=dt)>0.75){car={t:0,d:inHall()?1:-1,long:inHall()?9.2:7};known=-99;snd('belowDoors');snd('liftCall')}
    else if(!aboard)known=0;
    const s={open:L.open,lit:L.lit,dial:L.dial,shake:L.shake};u?.lift.userData.pose(t,s);parts?.lift?.userData.pose(t,s);
  }
  function reveal(){if(parts){parts.group.visible=on&&!inHall()}if(u)u.group.visible=on&&inHall()}

  // ---- where one can walk
  function collide(q){
    const p=place(q);
    if(inHall()){
      if((car||L.open>0.9)&&Math.abs(p.x)<1.3&&p.z<CAR.z+2.6){if(p.z<CAR.z+0.5||car){p.x=clamp(p.x,-CAR.w,CAR.w);p.z=clamp(p.z,CAR.z-CAR.in,car?CAR.z-0.4:1e9);put(p)}return}
      hallCollide(q);return;
    }
    const shut=[];if(car)shut.push('gallery');else if(L.open<0.9)shut.push(shape==='car'?'gallery':'car');if(chase||done)shut.push('way');if(safe)shut.push('exit','stairs');if(!pane?.broken())shut.push('sill','lab');const live=show?.on();if(live)shut.push('aisle','foot');else if((show?.open()||0)<0.85)if(shape==='aisle'||shape==='stage')shut.push('foot');else shut.push('aisle','stage');
    if(shape==='gallery'&&pane?.broken()&&p.z>GALLERY.z1-0.7&&pane.gap(p.x))shape='sill';
    const x=p.x,z=p.z;shape=walkIn(p,shape,shut);if(car)p.z=Math.min(p.z,STOP.z-0.4);if(shape==='lab'&&parts.robot){const r=parts.robot.position,dx=p.x-LAB.at.x-r.x,dz=p.z-LAB.at.z-r.z,d=Math.hypot(dx,dz);if(d<0.8&&d>1e-4){p.x+=dx/d*(0.8-d);p.z+=dz/d*(0.8-d)}}if(p.x!==x||p.z!==z)put(p);
  }
  const groundAt=()=>inHall()?HALL.y:HALL.y-DROP+floorAt(place(b),shape);

  // ---- the lab: on the other side of the glass, whoever is watching
  const Rx=()=>P.x-LAB.at.x,Rz=()=>P.z-LAB.at.z;   // the player, in the lab's space
  function robot(t,dt){
    const q=robotAt(clock()),r=parts.robot,k=q.k;if(!r)return;yaw=yaw===null?q.yaw:turnToward(yaw,q.yaw,dt*2.8);r.position.set(q.x,0,q.z);r.rotation.y=-yaw;rolled+=q.go*1.7*dt;
    const dx=Rx()-q.x,dz=Rz()-q.z,d=Math.hypot(dx,dz),to=angDiff(yaw,Math.atan2(dx,-dz)),sees=d<9.5&&(Math.abs(to)<1.9||shape==='lab')&&(shape==='gallery'||shape==='sill'||shape==='lab');if(!car)spot('lab-robot',q.x+LAB.at.x,1.3,q.z+LAB.at.z);
    const at=(f,y,s=0.17)=>[[-s,y,-f],[s,y,-f]],mix=(a,c,e)=>a.map((v,i)=>v.map((w,j)=>w+(c[i][j]-w)*e)),s=(a,c)=>smoothstep(a,c,k),REST=[[-0.36,0.72,-0.22],[0.36,0.72,-0.22]],HOLD=at(0.5,1.2),SHELF=at(1.0,q.slot.y+0.23),JAR=at(1.14,1.2,0.18),WAIT=[[-0.44,1.0,-0.42],[0.44,1.0,-0.42]];
    let H=REST,lean=0,grip=0,down=0,busy=0,open=0,lift=0,scan=0,crown=0;const low=q.slot.y<1?0.25:0;   // a low shelf means a deep bow
    if(q.what==='take'){H=k<0.5?mix(REST,SHELF,s(0.12,0.46)):mix(SHELF,HOLD,s(0.54,0.86));lean=(0.24+low)*s(0.12,0.46)*(1-s(0.54,0.86));grip=s(0.4,0.5);down=0.2+low;open=s(0,0.16)*(1-s(0.86,1))}
    else if(q.what==='carry'){H=HOLD;grip=1}
    else if(q.what==='place'){H=k<0.55?mix(HOLD,JAR,s(0.08,0.5)):mix(JAR,WAIT,s(0.62,0.95));lean=0.34*s(0.08,0.5)*(1-s(0.62,0.95));grip=1-s(0.55,0.64);down=0.35;crown=s(0.8,1)*0.25;lift=0}
    else if(q.what==='scan'){H=WAIT;down=0.3;busy=1;crown=0.25+0.75*s(0.05,0.16)-0.75*s(0.9,0.99);lift=s(0.0,0.1)*(1-s(0.92,1));scan=s(0.15,0.2)*(1-s(0.84,0.89))}
    else if(q.what==='lift'){H=k<0.5?mix(WAIT,JAR,s(0.05,0.42)):mix(JAR,HOLD,s(0.54,0.92));lean=0.34*s(0.05,0.42)*(1-s(0.54,0.92));grip=s(0.4,0.5);down=0.3;crown=0.25*(1-s(0,0.2))}
    else if(q.what==='back'){H=HOLD;grip=1}
    else if(q.what==='store'){H=k<0.55?mix(HOLD,SHELF,s(0.12,0.5)):mix(SHELF,REST,s(0.62,0.9));lean=(0.24+low)*s(0.12,0.5)*(1-s(0.62,0.9));grip=1-s(0.55,0.63);down=0.2+low;open=s(0,0.16)*(1-s(0.88,1))}
    // it goes on with its work. Only the head comes round
    const e=Math.min(1,dt*3.2);look[0]+=((sees?clamp(-to,-1.7,1.7):0)-look[0])*e;look[1]+=((sees?clamp(-Math.atan2(cam.position.y-(HALL.y-DROP)-1.55,d),-0.5,0.5):down)-look[1])*e;
    r.userData.pose(t,{L:H[0],R:H[1],grip,look:[look[0],-look[1]],lean,probe:0,roll:rolled,busy});
    // the brain that is out: gone from its row, and the same one in the robot's hands or on the plate
    if(taken?.n!==q.n){if(taken)taken.row.m.userData.hide(taken.i,false);let hit=null;for(const row of parts.rows){const i=row.spots.findIndex(p=>Math.hypot(p.x-q.slot.x,p.y-q.slot.y,p.z-q.slot.z)<0.12);if(i>=0)hit={n:q.n,row,i}}taken=hit;if(hit){hit.row.m.userData.hide(hit.i,true);const l=hit.row.m.userData.look(hit.i);parts.jar.userData.look(l);parts.held.userData.look(l)}}
    parts.held.visible=q.jar==='hand';parts.jar.visible=q.jar!=='hand';if(q.jar==='shelf'){parts.jar.position.set(q.slot.x,q.slot.y,q.slot.z);parts.jar.rotation.y=q.slot.ry}else{parts.jar.position.set(SCANNER.x,SCANNER.plate,SCANNER.z);parts.jar.rotation.y=0}
    parts.jar.userData.pose(t,{lift,glow:scan});const sweep=0.5-0.5*Math.cos(k*Math.PI*6);parts.scanner.userData.pose(t,{down:crown,scan,sweep});for(const m of parts.screens)m.userData.pose(t,{scan,k:q.what==='scan'?s(0.15,0.86):q.what==='lift'||q.what==='back'||q.what==='store'?1:0,n:q.n});power=scan;
    // the glass of the cabinet it is at goes up, and comes down after it
    const cab=(q.slot.side<0?0:CABS)+q.slot.cab;for(const [i,v] of shutters)if(i!==cab){const w=v-dt*2;if(w<=0)shutters.delete(i);else shutters.set(i,w);parts.cabinets.userData.open(i,ease(Math.max(0,w)))}if(open>0||shutters.has(cab)){if(open>0)shutters.set(cab,open);else shutters.delete(cab);parts.cabinets.userData.open(cab,ease(open))}
    if(phase!==q.what+(scan>0?1:0)){const v=0.75*vol(q.x+LAB.at.x,q.z+LAB.at.z,17);if(q.what==='take'||q.what==='store')snd('belowGlass',{v});else if(scan>0&&phase==='scan0')snd('belowScan',{v});else if(q.what==='lift')snd('belowPower',{v});phase=q.what+(scan>0?1:0)}
    if((whir-=dt)<0){const v=0.7*vol(q.x+LAB.at.x,q.z+LAB.at.z,16);if(q.go>0.25){whir=0.42;snd('belowServo',{v:v*q.go})}else if(scan>0.5){whir=0.35+Math.random()*0.6;snd('belowProbe',{v})}else whir=0.4}
    parts.tank?.userData.pose(t);
    if(parts.fog){const M=fogM,n=parts.fog.count;for(let i=0;i<n;i++){const s=i%2?1:-1,u=((i*0.137+t*0.012*(1+i%3))%1),z=1+(i*7.3+Math.sin(t*0.1+i)*0.8)%(LAB.l-2);M.makeRotationY(i%2?0.2:-0.3);M.setPosition(s*(LAB.w-1.0-1.7*u),0.05+0.04*(i%4),z);parts.fog.setMatrixAt(i,M)}parts.fog.instanceMatrix.needsUpdate=true}
  }
  const fogM=new THREE.Matrix4();let power=0,phase='';

  // ---- the windows
  function windows(t,dt,a){
    let best=null,bd=0.62;shows.forEach((s,i)=>{const d=Math.abs(a-(i+1)*Q90);s.S.g.visible=!chase&&!safe&&d<4.2&&Math.abs(P.y-parts.panes[i].group.position.y)<13;if(d<bd&&!chase&&!safe&&P.z>GALLERY.z1){bd=d;best=s}});
    for(const s of shows){if(s===best){if(!s.on){s.on=true;s.t=0}s.t+=dt;if(s.t>s.len)s.t=0;s.play(s.t)}else if(s.on){s.on=false}}
    // the next one down is already playing to nobody; that is the light on the stairs ahead
    const next=shows[clamp(Math.floor(a/Q90+0.75),0,shows.length-1)];if(next&&next!==best&&next.S.g.visible&&next!==shows[5]){next.t+=dt;if(next.t>next.len)next.t=0;next.play(next.t)}
    gaze+=((best?1:0)-gaze)*Math.min(1,dt*1.6);lit=best||next;also=best?(next!==best?next:null):null;return best;
  }
  let lit=null,also=null,gaze=0;   // gaze: how much of the stairs has faded behind the window you are at
  const world=(s,l)=>{const p=s.S.g.localToWorld(V.set(l.x,l.y,l.z));return [p.x,p.y,p.z,l.c||FIRE,l.k,10]};

  // ---- the stairs, and what is on them
  function follow(t,dt,a){
    const six=shows[5];if(!chase&&!safe&&!done&&(six?.S.done||a>STAIRS.windows*Q90+0.62)){chase={gap:CHASE.lead,a,near:0,step:0,t:0};snd('belowWake');rumble(900,0.7,0.5);say('It is on the stairs.',3)}
    if(!chase){parts.follower.visible=false;return}
    chase.t+=dt;chase.gap=chaseStep(chase.gap,dt)+(a-chase.a)*STAIRS.mid;chase.a=a;chase.gap=Math.min(chase.gap,CHASE.lead+3);
    const f=Math.max(-STAIRS.flat,a-chase.gap/STAIRS.mid),q=onStairs(f),m=parts.follower;m.visible=true;m.position.set(q.x,q.y,q.z);m.rotation.y=Q90-f;m.userData.pose(t,{speed:0.9,reach:1-smoothstep(2,6,chase.gap)});spot('follower',q.x,q.y+1.4,q.z);
    if((chase.step-=dt)<0){chase.step=0.2+0.012*chase.gap;const v=clamp(1.15-chase.gap/20,0.12,1);snd('belowSteps',{far:1-v});if(chase.gap<7)rumble(90,0.3*v,0.3*v)}
    if((chase.near-=dt)<0&&chase.gap<6){chase.near=1.6;snd('belowBreath')}
    if(chase.gap<CHASE.catch&&!safe){chase=null;done=true;snd('belowCaught');rumble(1100,1,1);home(true)}
  }
  /** At the foot: the last door comes down behind you, and it finds the other side of it. */
  function last_(t,dt,p){
    if(chase&&!safe&&(shape==='exit'||shape==='foot')&&p.z<FOOT.z1-0.95){safe=true;door=1;foot=0;snd('belowSlam');rumble(700,1,0.9)}
    if(safe){foot+=dt;if(chase){const m=parts.follower;m.position.set(0.2,FOOT.y,FOOT.z1+1.75);m.rotation.y=Math.PI;m.visible=foot<3.4;chase.hits??=[0.55,1.0,1.35,2.5];if(foot>chase.hits[0]){chase.hits.shift();snd('belowBang');rumble(260,0.9,0.7);shutter=1}if(!chase.hits.length&&foot>4){chase=null;parts.follower.visible=false;done=true}}}
    shutter*=Math.exp(-dt*7);const h=safe?ease(clamp(foot/0.22,0,1)):0;parts.door.position.y=FOOT.y+2.75*(1-h);parts.door.position.z=FOOT.z1-0.12-0.05*shutter*Math.sin(t*70);
    const g=0.7+0.3*Math.sin(t*2.2)+0.25*Math.sin(t*5.1);parts.gap.color.setRGB(2.2*g,1.15*g,0.5*g);parts.up.userData.pose(t,{open:0,lit:1,dial:1,shake:0});
  }

  // ---- the light. The room keeps so many lamps and no more, so they go where they are needed
  /** With a hammer, the elevator at the foot stops where the window is. */
  function toGallery(){fade(1);safe=false;done=true;chase=null;put({x:STOP.x,z:STOP.z-0.9});b.y=HALL.y-DROP;hush();shape='car';car=null;known=-1e9;L.open=1;L.dial=1;snd('liftStop');game.turn(-HALL.ry+Math.PI,0)}
  const mood={k:0,hemi:[0,0,0],floor:[0,0,0],hemiI:0,fill:0,lamps:[],fog:[0,0,0],density:0};
  function light(t,p,a){
    if((shape==='stage'||shape==='aisle'||show?.on())&&show?.lights){const q=show.lights;Object.assign(mood,{hemi:q.hemi,floor:q.floor,hemiI:q.hemiI,fill:q.fill,fog:q.fog,density:q.density,lab:false});mood.lamps.length=0;for(const [x,y,z,c,k,r] of q.lamps){const h=fromHall(x+SHOW.x,z+SHOW.z);mood.lamps.push([h.x,HALL.y-DROP+FOOT.y+y,h.z,c,k,r])}parts.lamp.intensity=0;return mood}
    const inLab=door_>0.03||p.z<GALLERY.z1+0.4&&p.y>-2||shape==='lab'||shape==='sill',deep=p.y<FOOT.y+4&&p.z<FOOT.z1+0.4,lamps=mood.lamps;lamps.length=0;mood.lab=inLab;
    const w=(x,y,z,c,k,r=14)=>{const q=fromHall(x,z);lamps.push([q.x,HALL.y-DROP+y,q.z,c,k,r])};
    if(inLab){const l=(x,y,z,c,k,r)=>w(LAB.at.x+x,y,LAB.at.z+z,c,k,r),f=power*(0.75+0.25*Math.sin(t*17)*Math.sin(t*5.3));mood.hemi=[0.86,0.96,1];mood.floor=[0.4,0.48,0.52];mood.hemiI=0.95-0.22*power;mood.fill=0.7-0.2*power;mood.fog=[0.36,0.46,0.5];mood.density=0.003;
      l(0,2.6+0.8*(1-power),1.9,[1-0.6*f,1,1.05],7+6*f,11);l(0,5.0,6,WHITE,17-5*f,14);l(0,5.0,15,WHITE,20,15);l(-6.0,2.1,5,[0.5,0.88,1],7,7);w(4.2,3.4,2.8,[0.6,0.85,1],22,11);parts.lamp.intensity=shape==='car'?10:4}
    else if(deep){mood.hemi=[0.5,0.42,0.36];mood.floor=[0.12,0.09,0.08];mood.hemiI=0.55;mood.fill=0;mood.fog=[0.008,0.006,0.006];mood.density=0.02;w(0,FOOT.y+0.35,FOOT.z0+0.7,[1,0.5,0.2],14*(0.8+0.2*Math.sin(t*2.2)),9);w(0,FOOT.y+3,3.4,[1,0.78,0.5],15,9);parts.lamp.intensity=0}
    else{
      mood.hemi=[0.42,0.52,0.66];mood.floor=[0.09,0.1,0.12];mood.hemiI=chase?0.3:0.8-0.5*gaze;mood.fill=0;mood.fog=[0.006,0.008,0.011];mood.density=0.017;parts.lamp.intensity=0;
      if(chase){const f=parts.follower.position;w(f.x*0.92,f.y+2.0,STAIRS.z+(f.z-STAIRS.z)*0.92,FIRE,46*(0.85+0.15*Math.sin(t*9)),17);if(a>STAIRS.n*Q90-3.2)w(0,FOOT.y+1.6,FOOT.z1-1,[1,0.62,0.3],22,13)}
      else{for(const l of lit?.S.lights||[])if(l&&l.k>0.05)lamps.push(world(lit,l));const i=clamp(Math.round(a/Q90),0,STAIRS.windows),q=parts.bulbs[i],buzz=i===3&&Math.sin(t*41)>0.6?0.3:1;if(q)w(q.x*0.96,q.y-0.15,STAIRS.z+(q.z-STAIRS.z)*0.96,BULB,(low?22:17)*buzz*(1-0.72*gaze),12);
        for(const l of also?.S.lights||[])if(l&&l.k>0.05)lamps.push(world(also,l));const n=parts.bulbs[Math.min(STAIRS.windows,i+1)];if(n)w(n.x*0.96,n.y-0.15,STAIRS.z+(n.z-STAIRS.z)*0.96,BULB,14,11)}
    }
    if(parts.bulbM){const k=chase||done?0:1;parts.bulbM.color.setRGB(1.7*k+0.02,1.9*k+0.02,2.1*k+0.03)}
    return mood;
  }
  let door_=0;
  return {
    /** The bottom of the way down: u is the hall (src/kart/under.js). */
    arrive(q){on=true;u=q;where='hall';shape='car';Object.assign(L,{t:-1,open:0,lit:0,dial:-1,shake:0,tick:0,said:false,rolled:false});car=null;chase=null;safe=done=false;door_=0;known=0;yaw=null;show?.reset();shows.forEach(s=>{s.on=false;s.t=0;s.S.done=false});plan();reveal()},
    leave(){on=false;reveal();if(parts)parts.follower.visible=false},
    /** For somebody watching a friend who is down here: the same places, without the friend's own pieces. */
    peek(q){if(!on){on=true;u=q;plan()}while(todo.length)todo.shift()();where='below';const p=place(b);shape=p.y>-2&&p.z<GALLERY.z1?'gallery':p.y<FOOT.y+2&&p.z<FOOT.z0-0.5?'stage':p.y<FOOT.y+2&&p.z<FOOT.z1?'foot':'stairs';reveal();while(shape==='stage'&&later.length)later.shift()();const want=p.y>-1.6&&p.z>GALLERY.z1-2.6&&p.z<GALLERY.z1+4.2?1:0;door_+=(want-door_)*0.1;o.paintPieces?.();parts.door.position.y=FOOT.y+2.75},
    on:()=>on,deep:()=>on&&!inHall(),place:()=>inHall()?'hall':shape,riding:()=>!!car,chase:()=>chase,safe:()=>safe,lift:()=>L,parts:()=>parts,shows:()=>shows,ready:()=>ready===true,
    collide,groundAt,slow:()=>on&&!inHall()&&(shape==='stairs')?CHASE.slow:show?.on()?0.72:1,
    call(){if(L.t<0){L.t=0;snd('liftCall')}},
    /** What is in reach: 'call', 'in' (the doors are open), 'kart', 'shutter', 'up' or ''. fx,fz: the way they look. */
    at(fx,fz){
      if(car)return '';if(inHall()){const h=hallAt(b.x,b.z,fx,fz);return h==='call'&&L.open>0.5?'in':h}
      const p=place(b);const c=Math.cos(HALL.ry),s=Math.sin(HALL.ry),lx=fx*c-fz*s,lz=fx*s+fz*c;if(shape==='gallery'&&!pane?.broken()&&p.z>GALLERY.z1-1.7&&lz>0.55&&pane?.reachable(p.x)&&game.hammer())return 'glass';if(shape!=='foot')return '';
      return p.z<FOOT.z0+REACH&&lz<-0.5&&!(show?.open()>0.05)?'shutter':p.x<FOOT.lift[0]+REACH+0.4&&Math.abs(p.z-FOOT.lift[1])<1.8&&lx<-0.4?'up':'';
    },
    use(at,t){if(at==='call')this.call();else if(at==='shutter'){if(t-rattled<1.2)return;rattled=t;if(!later.length&&show.raise())return;snd('belowRattle');rumble(200,0.4,0.4);say(later.length?'Something is still being moved about on the other side.':'There is a show on. Somebody is applauding.',3.5)}
      else if(at==='glass')pane.swing(place(b).x,()=>game.tell({a:'smash'}));else if(at==='up'){snd('liftCall');if(game.hammer()&&!pane?.broken())toGallery();else home(false)}},
    /** One frame of somebody who is down here. */
    step(t,dt){
      if(!on)return;prepare();lift(t,dt);if(!parts||inHall())return;const p=place(b),a=shape==='stairs'?roundAt(p):shape==='exit'||shape==='foot'?STAIRS.n*Q90:0;
      const want=!chase&&!done&&shape!=='lab'&&shape!=='sill'&&(p.y>-1.6&&p.z>GALLERY.z1-2.6&&p.z<GALLERY.z1+4.2)?1:0;if(want!==last){last=want;snd('belowSlide')}door_+=clamp(want-door_,-dt*2.6,dt*2.6);
      follow(t,dt,a);if(on)last_(t,dt,p);if(on&&!later.length){show.walkIn({x:p.x-SHOW.x,z:p.z-SHOW.z},dt,this.pressed&&shape!=='foot');if(show.on())shape='stage'}this.pressed=false;
    },
    /** What is to be seen of it, every frame. */
    draw(t,dt){
      if(!on||!parts||inHall()||todo.length)return null;const p=place(b);place(cam.position,E);const a=shape==='stairs'?roundAt(p):shape==='exit'||shape==='foot'?STAIRS.n*Q90:0,upper=E.z<GALLERY.z1+0.4&&E.y>-2||shape==='lab'||shape==='sill';
      parts.slide.forEach(m=>{m.position.x=m.userData.s*(GALLERY.door.w-0.06)*ease(door_)});parts.lab.visible=parts.gallery.visible=upper||door_>0.01;parts.stairs.visible=(!upper||door_>0.01)&&!show.on();parts.foot.visible=E.y<-34&&!(show.on()&&show.open()<=0);show.group.visible=!later.length&&E.y<FOOT.y+14&&E.z<FOOT.z1&&(show.open()>0.01||show.on()||shape==='stage'||shape==='aisle');if(show.group.visible)show.lights=show.draw(t,dt);{const k=1-ease(show.open());parts.shutter.scale.y=Math.max(0.03,k);parts.gapM.visible=k>0.98}pane?.draw(dt,shape==='gallery'&&!car&&!pane.broken()&&game.hammer()&&place(b).z>GALLERY.z1-2.2&&pane.reachable(P.x));
      if(parts.lab.visible)robot(t,dt);if(shows.length===6)windows(t,dt,a);return light(t,p,a);
    },
    ambience:()=>inHall()?'':shape==='stage'||shape==='aisle'?'below-show':shape==='lab'||shape==='sill'?'below-lab':door_>0.4||place(b).z<GALLERY.z1+0.4&&P.y>-2?'below-lab':P.y<FOOT.y+4&&P.z<FOOT.z1?'below-foot':'below-stairs',
    /** Tests and pictures: stand somewhere, in the plan's own space. */
    robotAt,put(x,z,y=0,s='gallery'){where='below';shape=s;const q=fromHall(x,z);Object.assign(b,{x:q.x,z:q.z,y:HALL.y-DROP+y});hush();reveal()},
    finish(){while(todo.length)todo.shift()();if(parts.pane)pane??=createWindow({parts,cam,root:group,snd,rumble,me:o.avatarColors?.()})},finishShow(){while(later.length)later.shift()()},
    show:()=>show,window:()=>pane,
    /** From the plan's own space to the room's: [x,y,z]. */
    world(x,y,z){const q=fromHall(x,z);return [q.x,HALL.y-DROP+y,q.z]},
    clear(){show?.clear();pane?.clear();scenes?.clear()},
  };
}
