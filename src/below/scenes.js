// Behind the windows on the stairs: six small stages. Each is a corner of a real floor (o.mazePiece) with real creatures (o.mazeMob) and other Delvers in it,
// playing the same few seconds over and over. The fifth is your own last death, off the tape the game keeps (src/last-run.js); the sixth is these stairs.
// A stage's own space: the pane at z=0, the floor at y=0, x to the right, -z away from whoever is watching. Cells are maze cells, counted from the far left.
import * as THREE from 'three';
import {clamp,smoothstep,ease} from '../lib/math.js';
import {glow} from '../lib/materials.js';
import {angDiff} from '../lib/anim.js';
import {MOVE} from '../movement.js';
import {lone} from '../assets/carnival-kit.js';
import {followerModel,droppedTorchModel,flameMesh,flicker} from '../assets/below.js';
import {validRun,viewOf} from '../last-run.js';

const K=1.6/0.9,EYE=1.6,FIRE=[1,0.55,0.2],FOLK=[{id:'ash',col:[0.62,0.28,0.2]},{id:'wren',col:[0.24,0.42,0.62]},{id:'moss',col:[0.3,0.5,0.28]},{id:'tam',col:[0.6,0.5,0.2]},{id:'ivy',col:[0.46,0.3,0.56]}];
/** Where a track [[t,x,z],...] is at t, in cells: {x,z,yaw,v}. Standing still, it goes on facing the way it came. */
export function along(track,t){
  let i=0;while(i<track.length-2&&t>=track[i+1][0])i++;const a=track[i],b=track[Math.min(i+1,track.length-1)],u=b===a?0:clamp((t-a[0])/(b[0]-a[0]),0,1),x=a[1]+(b[1]-a[1])*u,z=a[2]+(b[2]-a[2])*u;
  let j=i;const len=k=>Math.hypot(track[k+1][1]-track[k][1],track[k+1][2]-track[k][2]);while(j>0&&len(j)<1e-6)j--;if(len(j)<1e-6){j=i;while(j<track.length-2&&len(j)<1e-6)j++}
  const dx=track[j+1][1]-track[j][1],dz=track[j+1][2]-track[j][2];return {x,z,yaw:a[3]??Math.atan2(dx,-dz),v:t>=b[0]||t<=a[0]&&i===0&&t<a[0]?0:Math.hypot(b[1]-a[1],b[2]-a[2])/Math.max(1e-3,b[0]-a[0])*K};
}

/** o: the room's hooks. avatar(): your own likeness. snd(name,opts). */
export function createScenes({o,avatar,snd}){
  const lost=[];   // the maze's own meshes: taken out again before the room is disposed of
  function stage(rows,depth){
    const g=new THREE.Group(),W=rows[0].length,H=rows.length,S={g,W,H,rows,lights:[],at:(x,z)=>[(x-W/2)*K,(z-H)*K],inside:(x,z)=>z>-0.4&&z<H&&x>-0.4&&x<W+0.4};
    const m=o.mazePiece?.(depth,rows);if(m){m.position.set(-W/2*K,0,-H*K);g.add(m);lost.push(m);m.traverse(q=>{q.userData.noAO=true})}return S;
  }
  /** Somebody in a stage. at(t,q,{act,tip,y,bare}) puts them where a track says; drop() leaves their torch on the floor. */
  function actor(S,who){
    const a=who?o.createAvatar?.({id:who.id,peer:{col:who.col,look:who.look||0,wear:0}}):avatar(),g=new THREE.Group();S.g.add(g);if(!a)return {g,at(){},torch:()=>null,hide(){},fire(){}};
    a.visible=true;a.userData.noAO=true;g.rotation.order='YXZ';g.add(a);const body={x:0,y:0,z:0,vx:0,vz:0,bob:0,crouchBlend:0},V=new THREE.Vector3(),fire=flameMesh(0.1);a.add(fire);let last=-1,lit=1;
    return {g,avatar:a,
      at(t,q,{act=null,tip=0,y=0,crouch=0,pitch=0}={}){
        const [x,z]=S.at(q.x,q.z),dt=last<0||t<last?0:t-last;last=t;g.visible=S.inside(q.x,q.z);if(!g.visible)return;g.position.set(x,y,z);g.rotation.set(tip,-q.yaw,0);
        body.bob+=q.v*dt*MOVE.stepBob/1.35;body.vz=q.v;body.crouchBlend=crouch;a.userData.act=act;a.userData.pose(t,body,0,pitch,EYE);const f=a.userData.frames?.torch;fire.visible=lit>0.02&&!act?.bare&&!!f;if(f)fire.position.set(f[0],f[1]-0.02,f[2]);flicker(fire,t+x,0.1,lit);
      },
      /** Where their torch is, in the stage; null when it is out. */
      torch(){if(!g.visible||!fire.visible)return null;fire.updateWorldMatrix(true,false);return S.g.worldToLocal(V.setFromMatrixPosition(fire.matrixWorld)).toArray()},
      fire(v){lit=v},hide(){g.visible=false}};
  }
  function creature(S,type,scale=1){
    const m=o.mazeMob?.(type),g=new THREE.Group();S.g.add(g);if(!m)return {g,at(){},hide(){}};m.userData.noAO=true;m.scale.setScalar(K*scale);g.add(m);const em=glow({color:type===3?new THREE.Color(2,1.9,1.2):new THREE.Color(3,0.5,0.35),unique:true}),eyes=[0,1].map(()=>{const e=new THREE.Mesh(new THREE.SphereGeometry(0.017,8,6),em);m.add(e);return e});let last=0,ph=0;
    return {g,at(t,q,{state=0,y=0}={}){const [x,z]=S.at(q.x,q.z);g.visible=S.inside(q.x,q.z);if(!g.visible)return;g.position.set(x,y,z);g.rotation.y=Math.PI/2-q.yaw;ph+=Math.max(0,Math.min(0.1,t-last))*(1+q.v);last=t;m.userData.pose(t,{state,ph});const E=m.userData.eyes||[];eyes.forEach((e,i)=>{e.visible=!!E[i];if(E[i])e.position.set(...E[i])})},hide(){g.visible=false}};
  }
  const torchOn=(S)=>{const m=droppedTorchModel(),g=new THREE.Group();g.add(m);S.g.add(g);g.visible=false;return {put(t,p,lit=1){g.visible=true;g.position.set(p[0],0,p[1]);m.userData.pose(t,{lit})},hide(){g.visible=false}}};
  /** Say a sound once, as t goes past a moment. */
  const cues=()=>{let was=-1;return (t,list)=>{if(t<was)was=-1;for(const [at,name,opts] of list)if(was<at&&t>=at)snd(name,opts);was=t}};
  const LIMP={turn:0,lean:0,bend:0.2,crouch:0.12,lift:0,legs:[0.35,-0.25],bare:true,L:[0.12,0.2,-0.3],R:[0.02,0.33,0.27],head:0.6},SCARED={turn:0,lean:0,bend:-0.14,crouch:0.15,lift:0,legs:[0.2,-0.3],bare:false,L:[0.2,0.3,-0.12],R:[0.17,0.28,0.13],head:0};
  const lay=k=>({tip:1.5*ease(k),y:0.17*k}),light=(p,k,c=FIRE)=>p&&{x:p[0],y:Math.min(2.05,p[1]+0.3),z:p[2]+0.5,k:k*0.8,c},flick=t=>0.9+0.07*Math.sin(t*11)+0.05*Math.sin(t*17.3);

  const PLAYS=[
    // two of them at a fork
    {plate:'FLOOR 1',len:14.5,build(){
      const S=stage(['.#####.','.#####.','.......','.......','#.....#'],1),a=actor(S,FOLK[0]),b=actor(S,FOLK[1]),s=creature(S,0),cue=cues();
      const A=[[0,2.75,4.0,0.9],[1.9,2.75,4.0],[4.6,0.6,2.7],[6.2,0.5,0.3],[7,0.5,-0.6]],B=[[0,3.9,3.9,-0.9],[2.2,3.9,3.9],[5.4,6.4,2.8],[5.9,6.45,2.5,-1.3],[9.1,6.45,2.5],[10.7,6.5,0.2],[11.3,6.5,-0.6]],X=[[7.4,0.5,-0.3],[8.5,0.5,2.2],[10.9,5.7,2.6],[12.2,6.5,0.4],[12.8,6.5,-0.4]];
      return {S,play(t){const out=1-smoothstep(6.1,6.35,t);a.fire(out);a.at(t,along(A,t),t<1.9?{act:{...SCARED,bend:0,L:[0.12,0.32,-0.3+0.04*Math.sin(t*5)]}}:{});b.at(t,along(B,t),t<2.2?{act:{...SCARED,bend:0,L:[0.05,0.02,-0.13]}}:{});if(t>7.4)s.at(t,along(X,t),{state:1});else s.hide();
        cue(t,[[6.15,'belowCry',{far:0.5}],[6.3,'belowSnuff']]);const p=a.torch(),q=b.torch();S.lights=[light(p,24*flick(t)),light(q,24*flick(t+3))]}};
    }},
    // a light between the trees
    {plate:'FLOOR 7',len:15,build(){
      const S=stage(['###.###','###.###','##..###','##...##','#.....#','#.....#'],7),a=actor(S,FOLK[2]),s=creature(S,10,3),t0=torchOn(S),cue=cues(),bait=new THREE.Mesh(new THREE.IcosahedronGeometry(0.1,2),glow({color:new THREE.Color(2.6,2.1,1.1),unique:true}));S.g.add(bait);
      const A=[[0,4.9,5.8],[1.2,4.6,5.4],[1.7,4.6,5.4],[4.6,3.8,4.4],[5.5,3.5,3.8],[6.5,3.5,3.5]],X=[[0,3.5,0.3,Math.PI],[6.75,3.5,0.6,Math.PI],[7.3,3.45,2.9,Math.PI],[9.4,3.45,2.85,Math.PI],[12.5,3.5,-0.3,0]];
      return {S,play(t){const on=t<6.5?1:0,[bx,bz]=S.at(3.5+0.05*Math.sin(t*0.9),2.1),by=1.25+0.08*Math.sin(t*1.7);bait.visible=!!on||t>13.6;bait.position.set(bx,by,bz);const dead=t>7.25;
        if(!dead)a.at(t,along(A,t));else if(t<9.4)a.at(t,{x:3.5,z:3.75,yaw:Math.PI,v:0},{act:LIMP,tip:-1.5*ease(clamp((t-7.25)*3,0,1)),y:0.17});else if(t<12.4){const q=along(X,t);a.at(t,{x:q.x,z:q.z+0.8,yaw:Math.PI,v:0},{act:LIMP,tip:-1.5,y:0.16})}else a.hide();
        s.at(t,along(X,t),{state:t>6.8?1:0});if(t<6.7)s.hide();const [tx,tz]=S.at(4.2,4.3);if(t>7.4)t0.put(t,[tx,tz],1-smoothstep(10.5,12.6,t));else t0.hide();
        cue(t,[[6.5,'belowSnuff'],[7.2,'belowCry',{far:0.2}],[9.5,'belowDrag']]);S.lights=[dead?light([tx,0.35,tz],20*flick(t)*(1-smoothstep(10.5,12.6,t))):light(a.torch(),22*flick(t)),bait.visible?light([bx,by,bz],on?17:9*smoothstep(13.6,14.4,t),[1,0.86,0.5]):null]}};
    }},
    // the same corner
    {plate:'FLOOR 4',len:25,build(){
      const S=stage(['.......','.##.##.','.##.##.','.......','.......'],4),a=actor(S,FOLK[3]),old=[torchOn(S),torchOn(S)],cue=cues();
      const A=[[0,-0.5,3.6],[2.3,7.5,3.6],[2.9,7.5,3.6],[4.6,-0.5,3.75],[8.9,7.5,3.75],[9.4,7.5,3.75],[10.8,-0.5,3.9],[16.5,3.55,3.9],[25,3.55,3.9]];
      return {S,play(t){const seg=t>=2.3&&t<4.6||t>=8.9&&t<10.8,q=along(A,t),sit=smoothstep(16.6,18.6,t),gone=t>21.3,out=t>21.05&&t<21.35;if(seg||gone)a.hide();else a.at(t,{...q,yaw:q.x<3.5||t<16.5?Math.PI/2:Math.PI/2+sit*Math.PI/2},t>16.5?{act:{turn:0,lean:0,bend:0.25*sit,crouch:0.12+0.8*sit,lift:0,legs:[0.9*sit,0.8*sit],bare:t>18.2,L:[0.16,0.1,-0.1],R:[0.17,0.12,0.1],head:0}}:{crouch:t>10?0.28:0,pitch:t>10?-0.5:0});
        const [x,z]=S.at(3.95,3.62),[x2,z2]=S.at(3.15,3.45);old[0].hide();if(t>18.2)old[0].put(t,[x,z],1-smoothstep(20.6,21.2,t));old[1].put(t,[x2,z2],0);
        cue(t,[[18.2,'belowDrop'],[21.05,'belowHum']]);S.lights=[light([0,2.0,S.at(0,3.5)[1]],out?0:t>20.4&&Math.sin(t*60)>0.2?8:27,[1,0.93,0.68]),light([0,1.9,S.at(0,0.6)[1]],out?0:15,[1,0.93,0.68])]}};
    }},
    // somebody who gets up again
    {plate:'FLOOR 13',len:18,build(){
      const S=stage(['..###..','.......','.......','.......','#.....#'],13),a=actor(S,FOLK[4]),s=creature(S,1),r=creature(S,0),t0=torchOn(S),cue=cues();
      const A=[[0,1.6,1.4],[2.0,4.1,2.6],[2.05,4.15,2.65,-1.95],[4.1,4.7,2.9,-1.95],[4.2,4.7,2.9,-1.95]],X=[[0,-0.4,1.2],[1.4,0.6,1.4],[3.9,3.95,2.6],[4.3,4.3,2.75],[5.6,4.25,2.7],[9.4,-0.5,1.3]],[tx,tz]=S.at(5.3,3.35);
      return {S,play(t){const dead=t>4.2,q=along(A,Math.min(t,4.2)),k=clamp((t-4.2)*2.2,0,1),jerk=t>10&&t<11.3?0.12*Math.max(0,Math.sin(t*19))*Math.sin(t*7):0,up=t>11.25;
        if(up)a.hide();else a.at(t,q,dead?{act:LIMP,...lay(k),y:0.17*k+Math.abs(jerk)}:t>2.05?{act:{...SCARED,L:[0.24,0.34,-0.08]}}:{});s.at(t,along(X,t),{state:t<5.4?1:0});
        const [,bz]=[0,2.9],rise=ease(clamp((t-11.25)/1.6,0,1)),go=ease(clamp((t-14.2)/2.4,0,1)),yaw=q.yaw+(Math.PI-q.yaw)*ease(clamp((t-13)/0.9,0,1));if(up&&t<17.6)r.at(t,{x:4.7-1.1*go,z:bz+1.75*go,yaw,v:go>0&&go<1?1:0},{state:t>14.2?1:0,y:-1.75*(1-rise)});else r.hide();
        if(dead)t0.put(t,[tx,tz],t>17.4?0:1);else t0.hide();cue(t,[[4.15,'belowCry',{far:0.3}],[10,'belowTwitch'],[11.3,'belowRise'],[14.4,'belowBreath'],[17.4,'belowSnuff']]);
        S.lights=[dead?light([tx,0.4,tz],t>17.4?0:26*flick(t)):light(a.torch(),24*flick(t)),light([S.at(1.2,0)[0],1.9,S.at(0,1.4)[1]],7*flick(t*0.7))]}};
    }},
    // you
    {plate:'YOU',len:12,build(){
      const saved=o.load?.('lastDeath',null),run=validRun(saved)?viewOf(saved):null,cue=cues();
      if(!run){   // nothing on the tape yet: you, looking back
        const S=stage(['.......','.#.#.#.','.......','.......'],3),a=actor(S,null);S.plate='YOU · NOT YET';S.len=1e9;
        return {S,play(t){a.at(t,{x:3.5,z:2.75,yaw:Math.PI,v:0},{pitch:0});S.lights=[light(a.torch(),15*flick(t)),null]}};
      }
      const S=stage(run.rows,saved.depth),a=actor(S,null),s=run.foe?creature(S,run.foe.type):null,t0=torchOn(S),end=(run.path.length-1)*run.every;S.plate='YOU · FLOOR '+saved.depth;S.len=end+6.5;
      const face=y=>y+Math.PI/2,at=t=>{const i=clamp(t/run.every,0,run.path.length-1),k=Math.min(Math.floor(i),run.path.length-2),u=i-k,p=run.path[k],q=run.path[k+1],d=angDiff(p[2],q[2]);return {x:p[0]+(q[0]-p[0])*u,z:p[1]+(q[1]-p[1])*u,yaw:face(p[2]+d*u),v:t>=end?0:Math.hypot(q[0]-p[0],q[1]-p[1])/run.every*K}};
      const foe=t=>{const i=clamp(t/run.every,0,run.foe.path.length-1),k=Math.min(Math.floor(i),run.foe.path.length-2),p=run.foe.path[k],q=run.foe.path[k+1]||p;if(!p||!q)return null;const u=i-k,me=at(t),x=p[0]+(q[0]-p[0])*u,z=p[1]+(q[1]-p[1])*u;return {x,z,yaw:Math.atan2(me.x-x,-(me.z-z)),v:Math.hypot(q[0]-p[0],q[1]-p[1])/run.every*K}};
      return {S,play(t){const q=at(t),k=clamp((t-end)*2.4,0,1),[tx,tz]=S.at(clamp(q.x+0.42,0.3,S.W-0.3),clamp(q.z+0.3,0.3,S.H-0.15));a.at(t,k?{...q,yaw:q.yaw+angDiff(q.yaw,0)*k}:q,k?{act:LIMP,...lay(k)}:{});const f=s&&foe(t);if(f)s.at(t,f,{state:t<end+1.2?1:0});else s?.hide();
        const lit=1-smoothstep(end+4,end+5.6,t);if(k>0.3)t0.put(t,[tx,tz],lit);else t0.hide();cue(t,[[end,'belowCry',{far:0.1}],[end+0.35,'belowDrop']]);S.lights=[k>0.3?light([tx,0.4,tz],25*lit*flick(t)):light(a.torch(),25*flick(t)),{x:0,y:1.9,z:-1.2,k:7*Math.max(0.15,lit),c:[0.8,0.85,1]}]}};
    }},
    // here, in a moment
    {plate:'STAIRS',len:1e9,build(){
      const S={g:new THREE.Group(),W:7,H:5,lights:[],at:(x,z)=>[(x-3.5)*K,(z-5)*K],inside:()=>true},a=actor(S,null),f=followerModel(),cue=cues();S.g.add(f);
      S.g.add(lone(b=>{const C=0x54585c;b.box(C,1.2,-0.11,-3.2,5.4,0.22,3.1);for(let i=0;i<13;i++){b.box(i%2?C:0x5f6468,-1.68-i*0.34,0.08+i*0.18,-3.2,0.35,0.2,3.1);b.box(0x8f9396,-1.53-i*0.34,0.185+i*0.18,-3.2,0.05,0.012,3.1)}
        b.box(0x4a4e52,-2.4,3,-4.85,1.8,8,0.2);b.box(0x4a4e52,-5.2,4,-4.85,4,9,0.2);b.box(0x4a4e52,3.4,2.6,-4.85,2.2,6.5,0.2);b.box(0x4a4e52,0.4,0.05,-4.85,4,0.5,0.2);b.box(0x4a4e52,0.4,3.9,-4.85,4,3.2,0.2);for(const s of [-1,1])b.box(0x3b4247,0.4+s*1.8,1.3,-4.8,0.16,2.3,0.3);b.box(0x3b4247,0.4,2.36,-4.8,3.7,0.16,0.3);b.box(0x3b4247,0.4,0.24,-4.8,3.7,0.16,0.3);
        for(let i=0;i<5;i++)b.bar(0x2c3034,[3.6-i*1.2,0,-1.72],[3.6-i*1.2,1.02,-1.72],0.022,5);b.bar(0x3a3f44,[3.7,1.02,-1.72],[-1.5,1.02,-1.72],0.034,6);b.bar(0x3a3f44,[-1.5,1.02,-1.72],[-6,3.4,-1.72],0.034,6)}));
      const far=new THREE.Mesh(new THREE.PlaneGeometry(3.6,2.1),glow({color:new THREE.Color(0.16,0.11,0.06)}));far.position.set(0.4,1.3,-4.95);S.g.add(far);
      const speck=new THREE.Mesh(new THREE.SphereGeometry(0.03,8,6),glow({color:new THREE.Color(2.6,1.2,0.35)}));speck.position.set(0.1,1.15,-4.9);S.g.add(speck);
      return {S,play(t){const turned=ease(clamp((t-7.6)/0.35,0,1));a.at(t,{x:3.5+1.25/K,z:5-3.7/K,yaw:-1.2*turned,v:0},{pitch:0});const u=clamp((t-2.2)/5.4,0,1),x=-6.4+5.8*u,y=Math.max(0,(-1.5-x)*0.18/0.34);f.visible=t>1.6&&t<8.3;f.position.set(x,y-0.12,-3.3);f.rotation.y=Math.PI/2;f.userData.pose(t,{speed:u<1?0.55:0.15,reach:smoothstep(0.8,1,u)});
        cue(t,[[1.7,'belowSteps',{far:0.6}],[4,'belowSteps',{far:0.35}],[6.2,'belowSteps',{far:0.15}]]);const off=t>8.3;if(off)a.hide();far.visible=speck.visible=!off;S.done=t>8.9;S.lights=off?[null,null]:[light([x+1.4,y+1.9,-2.0],20*smoothstep(1.8,4,t)*flick(t*1.3)),light([1.3,2.6,-2.2],9,[0.7,0.85,1])]}};
    }},
  ];
  return {plays:PLAYS,
    /** Build stage i (0..5): {S, play(t), len, plate}. */
    make(i){const p=PLAYS[i],q=p.build();return {...q,len:q.S.len||p.len,plate:q.S.plate||p.plate}},
    /** Take the maze's meshes back out before anything here is disposed of: their materials belong to the maze. */
    clear(){for(const m of lost){m.removeFromParent();m.geometry.dispose()}lost.length=0}};
}
