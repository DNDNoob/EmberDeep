// The metal dragon of Aritor as the player meets it: hidden in a clearing (P.den, plan.js), climbed onto, flown, set down and climbed off, with
// its camera, sounds and what a party sees. How it flies is src/flight.js, what it flies over is air.js, how it looks src/assets/metal-dragon.js.
//
// There is one, and one rider at a time. Who has it goes over the room's events as kind 'dragon': {op:'on'}, {op:'at',at} set down with the
// rider still up, {op:'off',at} climbed off; at = [x,y,z,yaw]. The host keeps {by,at} (hostEvent in door-rooms/aritor.js) and answers a second
// rider with {op:'no'}. While somebody rides, everyone else works its place out from that player's own pose, ten times a second.
import * as THREE from 'three';
import {METAL_DRAGON,createFlight} from '../flight.js';
import {dragonParts,dragonPose,SEAT,STONE,HEART} from '../assets/metal-dragon.js';
import {partMatrices} from '../assets/aritor-life.js';
import {clamp,smoothstep as ss} from '../lib/math.js';
import {angDiff} from '../lib/anim.js';

const REACH=3.6,ROLL_AT=1.5,SEEN=1900,SHADE=160,STALE=3000,GLOW=0xffc040;
const damp=(a,b,k,dt)=>a+(b-a)*(1-Math.exp(-k*dt));
const fine=a=>Array.isArray(a)&&a.length===4&&a.every(Number.isFinite)&&Math.abs(a[0])<24000&&Math.abs(a[2])<24000&&a[1]>-5&&a[1]<1200;
export const validDragon=fine;

export function createDragonRide({P,walk,air,o,walker,last,scene,shadowScene,materials,snd,send,cut=()=>{}}){
  const den=[P.den.x,air.good(P.den.x,P.den.z,P.den.yaw)?.y??P.den.y,P.den.z,P.den.yaw];
  const F=createFlight(METAL_DRAGON,air),b=walker.b;
  // body: where it is drawn this frame, whoever has the reins
  const body={x:0,y:0,z:0,yaw:0,pitch:0,roll:0};
  const R={riding:false,roof:false,saddle:false,label:'',fov:0,body,get mode(){return F.mode},get flight(){return F},
    // for the picture's smoothing (post.follow): is it going anywhere, how it stands, and how big it is with its rider
    get moving(){return node.visible&&(R.riding||by!==null)},get matrix(){return node.matrix},get box(){return F.mode==='landed'&&R.riding?[4,4.4,7.8,0.1]:[7.3,6.5,7.8,2.2]}};
  let rest=den.slice(),by=null,since=0,remote=null,solid=null,told=0,lonely=0,refuse=0;
  let fold=1,legs=1,beat=0,flap=0,wave=0,nose=0,turn=0,gust=0,wind=0,back=14;

  /* ---------- what is drawn ---------- */
  const parts=dragonParts(),node=new THREE.Group(),shade=new THREE.Group(),mats=[],own=[];node.matrixAutoUpdate=false;shade.matrixAutoUpdate=false;
  const meshes=parts.map(q=>{const m=new THREE.Mesh(q.geometry,materials.solid);m.matrixAutoUpdate=false;node.add(m);return m});
  const shades=parts.map(q=>{const m=new THREE.Mesh(q.geometry,materials.shadow);m.matrixAutoUpdate=false;m.layers.set(3);shade.add(m);return m});
  {
    // a bright stone in a halo that fades to nothing at its rim
    const n=32,px=new Uint8Array(n*n*4);for(let i=0;i<n*n;i++){const d=Math.hypot((i%n)+0.5-n/2,(i/n|0)+0.5-n/2)/(n/2),v=255*Math.max(0,1-d)**2.4;px.set([v,v*0.74,v*0.24,255],i*4)}
    const soft=new THREE.DataTexture(px,n,n);soft.magFilter=soft.minFilter=THREE.LinearFilter;soft.needsUpdate=true;
    const ball=new THREE.SphereGeometry(1,16,12),core=new THREE.MeshBasicMaterial({color:GLOW}),halo=new THREE.SpriteMaterial({map:soft,transparent:true,opacity:0.75,blending:THREE.AdditiveBlending,depthWrite:false});
    own.push(ball,core,halo,soft);
    for(const [at,r] of [[STONE,0.085],[HEART,0.15]]){const g=new THREE.Mesh(ball,core),s=new THREE.Sprite(halo);g.position.fromArray(at);s.position.fromArray(at);g.scale.setScalar(r);s.scale.setScalar(r*8);node.add(g,s)}
  }
  scene.add(node);shadowScene.add(shade);
  const M=new THREE.Matrix4(),T=new THREE.Matrix4(),E=new THREE.Euler(),Q=new THREE.Quaternion(),V=new THREE.Vector3(),ONE=new THREE.Vector3(1,1,1),seat=new THREE.Vector3();
  // yaw, then nose, then bank, about the middle of the body in the air and about its feet on the ground
  const place=q=>{Q.setFromEuler(E.set(q.pitch,-q.yaw,-q.roll,'YXZ'));const up=ROLL_AT*(1-fold);M.compose(V.set(q.x,q.y+up,q.z),Q,ONE).multiply(T.makeTranslation(0,-up,0));return M};
  const seatOf=(q,out)=>out.fromArray(SEAT).applyMatrix4(place(q));

  /* ---------- who has it, and where it stands ---------- */
  const at=()=>[body.x,body.y,body.z,body.yaw].map(v=>+v.toFixed(3));
  const onRoof=q=>q[1]>walk.ground(q[0],q[2])+1.2;
  const lean=q=>{const t=air.tilt(q[0],q[2],q[3]);return t.off<0.5&&Math.abs(t.y-q[1])<0.4?{pitch:t.pitch,roll:t.roll}:{pitch:0,roll:0}};
  const stand=q=>{rest=q.slice();Object.assign(body,{x:q[0],y:q[1],z:q[2],yaw:q[3]},lean(q));
    // a parked dragon is something to walk round
    lift();if(!onRoof(q))P.addSolid(solid={x:q[0],z:q[2],yaw:-q[3],w:2.5,d:4.8,top:q[1]+2})};
  const lift=()=>{if(solid)P.removeSolid(solid);solid=null};
  stand(rest);
  const sit=()=>{seatOf(body,seat);Object.assign(b,{x:seat.x,y:seat.y,z:seat.z,vx:0,vy:0,vz:0,bob:0,stepPh:0,crouchBlend:0,crouched:false,jumpQ:0});last.x=b.x;last.z=b.z};
  const no=()=>{if(refuse<=0){refuse=0.5;snd('aritorDragonNo')}};

  R.near=yaw=>{if(R.riding||by!==null)return false;const dx=body.x-b.x,dz=body.z-b.z,d=Math.hypot(dx,dz);return d<REACH&&Math.abs(b.y-body.y)<2.6&&(dx*Math.sin(yaw)-dz*Math.cos(yaw))/(d||1)>0.25};
  const climbOn=S=>{lift();S.yaw=body.yaw;S.pitch=0;   // facing the way it will go
    R.riding=true;R.roof=false;told=0;back=9;F.place({...body});snd('aritorDragonOn');send({op:'on'});sit();cut()};
  const climbOff=()=>{
    const q=air.beside({x:body.x,y:body.y,z:body.z,yaw:body.yaw,roof:onRoof(rest)});if(!q)return no();
    R.riding=false;R.roof=q.roof;stand(at());Object.assign(b,{x:q.x,y:q.y,z:q.z,vx:0,vy:0,vz:0});last.x=q.x;last.z=q.z;snd('aritorDragonOn');send({op:'off',at:rest});cut();
  };
  // somebody else's hand on it, or none: put down whoever sits here without a word
  const thrown=()=>{if(!R.riding)return;R.riding=false;const q=walk.allowed(b.x,b.z,b.x,b.z)?b:P.place('door');b.x=q.x;b.z=q===b?b.z:q.z-1.8;last.x=b.x;last.z=b.z;b.y=walk.ground(b.x,b.z);cut()};

  R.recv=(d,id)=>{
    if(!d||typeof d!=='object')return;
    if(d.op==='no'){if(R.riding){thrown();no()}R.shared(d);return}
    if(d.op==='on'){if(R.riding)return;by=String(id);since=performance.now();remote=null;lift()}
    else if(d.op==='at'&&fine(d.at)&&String(id)===by)rest=d.at.slice();
    else if(d.op==='off'&&fine(d.at)&&String(id)===by){by=null;remote=null;stand(d.at)}
  };
  // what the host keeps, handed to whoever walks in later
  R.shared=q=>{if(!q||R.riding)return;if(fine(q.at)){if(q.by!=null)rest=q.at.slice();else stand(q.at)}by=q.by!=null?String(q.by):null;if(by!==null){since=performance.now();remote=null;lift()}};

  /* ---------- riding ---------- */
  function ride(dt,S,input,press){
    if(press){
      if(F.mode==='landed'){climbOff();return}
      if(F.mode==='fly'){if(F.land())snd('aritorDragonLand');else no()}
    }
    const ev=F.step(dt,{fwd:-(input.my||0),turn:input.mx||0,rise:(input.jump?1:0)-(input.crouch?1:0),surge:!!input.sprint,yaw:S.yaw,pitch:S.pitch});
    S.yaw+=ev.turned;Object.assign(body,{x:F.body.x,y:F.body.y,z:F.body.z,yaw:F.body.yaw,pitch:F.body.pitch,roll:F.body.roll});
    if(ev.tookOff){snd('aritorDragonUp');told=Math.max(told,0)}
    if(ev.landed){rest=at();snd('aritorDragonDown');send({op:'at',at:rest})}
    if(ev.bump>0.12)snd('aritorDragonBump',{vol:clamp(ev.bump*1.6,0.2,1)});
    if((wind-=dt)<0&&F.speed>12){wind=0.55;snd('aritorDragonWind',{vol:ss(10,70,F.speed)})}
    sit();
  }
  // someone else's flight, from the pose they send
  function follow(dt){
    const rec=[...(o.roomPeers?.()||[])].find(([id])=>String(id)===by)?.[1],now=performance.now();
    if(!rec?.pose||now-rec.at>STALE){if(now-since>STALE){by=null;remote=null;stand(onRoof(rest)?den:rest)}return}
    since=Math.max(since,rec.at);const p=rec.pose,r=remote||={x:p[0],y:p[1]-SEAT[1],z:p[2],px:p[0],py:p[1],pz:p[2],vx:0,vy:0,vz:0,at:rec.at,yaw:p[3],pitch:0,roll:0,still:0};
    if(rec.at!==r.at){const s=Math.max(0.05,(rec.at-r.at)/1000),k=clamp(s*7,0,1);for(const [v,q,i] of [['vx','px',0],['vy','py',1],['vz','pz',2]]){r[v]+=(clamp((p[i]-r[q])/s,-90,90)-r[v])*k;r[q]=p[i]}r.at=rec.at}
    const age=Math.min(0.25,(now-rec.at)/1000),speed=Math.hypot(r.vx,r.vy,r.vz),flat=Math.hypot(r.vx,r.vz),k=1-Math.exp(-11*dt);
    seat.fromArray(SEAT).applyEuler(E.set(r.pitch,-r.yaw,-r.roll,'YXZ'));
    const far=Math.hypot(r.px-seat.x-r.x,r.pz-seat.z-r.z)>60;
    r.x+=(r.px+r.vx*age-seat.x-r.x)*(far?1:k);r.y+=(r.py+r.vy*age-seat.y-r.y)*(far?1:k);r.z+=(r.pz+r.vz*age-seat.z-r.z)*(far?1:k);
    r.still=speed<0.4?r.still+dt:0;const down=r.still>0.5&&r.y-air.floor(r.x,r.z)<0.7,want=down?rest[3]:flat>4?Math.atan2(r.vx,-r.vz):p[3],d=angDiff(r.yaw,want);
    const step=d*(1-Math.exp(-3*dt));r.yaw+=step;r.pitch=damp(r.pitch,flat>4?clamp(Math.atan2(r.vy,flat),-0.95,0.95):0,4,dt);r.roll=damp(r.roll,down?0:clamp(step/(dt||1)*0.45,-0.75,0.75),3.4,dt);r.down=down;r.speed=speed;
    Object.assign(body,{x:r.x,y:down?rest[1]:r.y,z:r.z,yaw:r.yaw},down?lean([r.x,rest[1],r.z,r.yaw]):{pitch:r.pitch,roll:r.roll});
  }

  // each frame. True while the rider's body is the dragon's to move.
  R.update=(dt,S,input,press,watching)=>{
    refuse-=dt;R.label='';let used=false;
    if(watching)used=true;
    else if(R.riding){ride(dt,S,input,press);used=true}
    else if(by!==null){follow(dt)}
    else{
      if(R.near(S.yaw)){if(press){climbOn(S);used=true}else R.label=o.control?.('press')+' climb on'}
      // left on a roof with nobody up there, it would be lost for good: it goes back to where it was hidden
      if(onRoof(rest)){const near=(x,y,z)=>Math.hypot(x-rest[0],z-rest[2])<60&&Math.abs(y-rest[1])<30;let some=near(b.x,b.y,b.z);
        for(const {pose:p,at:t} of o.roomPeers?.()?.values()||[])if(p&&performance.now()-t<STALE&&near(p[0],p[1],p[2]))some=true;
        if((lonely=some?0:lonely+dt)>8){lonely=0;stand(den)}}
    }
    if(R.riding){told+=dt;const c=k=>o.control?.(k);
      R.label=F.mode==='landed'?`${c('jump')} take off, ${c('press')} climb down`:told<14&&F.mode==='fly'?`${c('jump')} up, ${c('crouch')} down, ${c('sprint')} faster, ${c('press')} land`:''}
    return used;
  };

  // the watcher of a fallen player: the dragon under the one they follow
  R.snap=()=>R.riding?[...at(),+body.pitch.toFixed(3),+body.roll.toFixed(3),F.mode==='landed'?0:1]:null;
  R.watched=null;
  R.apply=q=>{R.watched=Array.isArray(q)&&q.length===7&&q.every(Number.isFinite)?q:null;if(R.watched){lift();Object.assign(body,{x:q[0],y:q[1],z:q[2],yaw:q[3],pitch:q[4],roll:q[5]})}};

  // joints, wing beats and matrices, once it is known where it is
  R.draw=(dt,eye)=>{
    const d=Math.hypot(body.x-eye.x,body.y-eye.y,body.z-eye.z),mine=R.riding,air_=mine?F.mode!=='landed':by!==null?!remote?.down&&!!remote:!!R.watched?.[6];
    const speed=mine?F.speed:remote?.speed||0,vy=mine?F.body.vy:remote?.vy||0,low=air_&&body.y-air.floor(body.x,body.z)<5&&speed<14;
    wave+=dt;fold=damp(fold,air_?0:1,air_?4.5:2.6,dt);legs=damp(legs,!air_||low&&(!mine||F.mode==='land')?1:0,3,dt);
    // hard strokes to climb and to hover, long still glides at speed
    const glide=ss(14,34,speed)*(vy>3?0.35:1),work=air_?clamp(0.62-0.5*glide+clamp(vy/16,0,0.5)+(mine?F.surging*0.3:0),0.08,1.1):0;flap=damp(flap,work,3,dt);
    const was=beat;beat+=dt*(4.4+2.6*clamp(vy/14,0,1)+(mine?F.surging*3:0)-1.6*glide);
    if(air_&&d<220&&Math.floor((beat-1.2)/(Math.PI*2))!==Math.floor((was-1.2)/(Math.PI*2)))snd('aritorDragonWing',{vol:clamp(flap*1.1,0.12,1)*(mine?1:ss(220,8,d))});
    nose=damp(nose,clamp(body.pitch*1.4,-1,1),4,dt);turn=damp(turn,clamp(body.roll*1.5,-1,1),4,dt);gust=damp(gust,ss(20,60,speed),2,dt);
    node.visible=d<SEEN;shade.visible=d<SHADE;if(!node.visible)return;
    node.matrix.copy(place(body));node.matrixWorldNeedsUpdate=true;
    partMatrices(parts,dragonPose({fold,legs,beat,flap,nose,turn,wave,gust}),mats);
    for(let i=0;i<parts.length;i++){meshes[i].matrix.copy(mats[i]);meshes[i].matrixWorldNeedsUpdate=true;if(shade.visible){shades[i].matrix.copy(mats[i]);shades[i].matrixWorldNeedsUpdate=true}}
    if(shade.visible){shade.matrix.copy(node.matrix);shade.matrixWorldNeedsUpdate=true}
    R.fov=damp(R.fov,mine&&air_?7*F.surging+8*ss(30,74,speed):0,2.5,dt);
  };

  /* ---------- the camera behind it ---------- */
  const cam=new THREE.PerspectiveCamera(),dir=new THREE.Vector3(),pivot=new THREE.Vector3();
  R.toggleView=()=>{if(!R.riding)return '';R.saddle=!R.saddle;back=9;cut();return R.saddle?'From the saddle':'From behind'};
  R.camera=(dt,S,main)=>{
    if(!R.riding||R.saddle)return null;
    const cp=Math.cos(S.pitch);dir.set(Math.sin(S.yaw)*cp,Math.sin(S.pitch),-Math.cos(S.yaw)*cp);
    pivot.set(body.x,body.y+3.3,body.z);
    // on the ground it keeps in close and above, where the leaves are not
    const near=F.mode==='landed'?1:legs*0.6,far=13.5-3.5*near+F.surging*2.5+clamp(F.speed/74,0,1)*2,over=1.6+1.2*near,solid_=near>0.9?air.floor:air.hard;let free=far;
    // no nearer a wall than it has to be; over low things it simply rides higher
    for(let s=3;s<=far;s+=1.2){const x=pivot.x-dir.x*s,z=pivot.z-dir.z*s,y=pivot.y-dir.y*s+over;if(solid_(x,z)+0.8-y>(near>0.9?0:3.2)){free=Math.max(5.5,s-1.2);break}}
    back=free<back?damp(back,free,14,dt):damp(back,free,2.2,dt);
    cam.copy(main,false);cam.position.copy(pivot).addScaledVector(dir,-back);cam.position.y+=over;
    cam.position.y=Math.max(cam.position.y,air.hard(cam.position.x,cam.position.z)+0.8);
    cam.rotation.set(S.pitch-0.07-0.14*near,-S.yaw,0,'YXZ');cam.updateMatrixWorld();return cam;
  };
  // the rider leans with it: yours in the view from behind, a friend's in everyone else's
  const leaning=new THREE.Quaternion(),turnBy=new THREE.Quaternion();
  R.leanOf=(id,out)=>{if(!(id===undefined?R.riding:by!==null&&String(id)===by))return null;
    return out.setFromEuler(E.set(body.pitch*0.8,-body.yaw,-body.roll,'YXZ')).multiply(Q.setFromEuler(E.set(0,body.yaw,0,'YXZ')))};
  R.poseAvatar=(avatar,id)=>{avatar.rotation.x=avatar.rotation.z=0;if(!R.leanOf(id,leaning))return;turnBy.setFromEuler(avatar.rotation);avatar.quaternion.copy(leaning).multiply(turnBy)};
  R.seatPeer=(id,avatar)=>{const q=avatar.userData.doorBody;if(by===null||String(id)!==by||!q)return;seatOf(body,seat);Object.assign(q,{x:seat.x,y:seat.y,z:seat.z,vx:0,vz:0,bob:0,crouchBlend:0})};
  R.dispose=()=>{lift();node.removeFromParent();shade.removeFromParent();for(const q of own)q.dispose();for(const q of parts)q.geometry.dispose()};
  R.den=den;R.state=()=>({by,rest:rest.slice(),riding:R.riding,mode:F.mode});
  return R;
}
