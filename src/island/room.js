// Door room: a warm island with a renderer of its own (world.js). This file is the visit: walking, the way back, and the sundial.
import * as THREE from 'three';
import {MOVE,bobY,createRoomWalker,lookStep,crouchOffset} from '../movement.js';
import {clamp,smoothstep as ss} from '../lib/math.js';
import {createIsland} from './world.js';
import {spotted} from '../room-mobs.js';
import {DOOR,LOOKOUT,POOL,HALF,CRATER} from './terrain-gen.js';
import {GROTTO} from './cave-gen.js';
import {makeLand} from './land.js';
import {createFooting,WADE} from './footing.js';
import {createGlide} from './glide.js';
import {DOOR_YAW,PERCH} from './props.js';

const EYE=1.6;
// the hours the dial steps through: sun elevation and azimuth in degrees
export const HOURS=[[27,112],[56,150],[11,212],[3.2,207],[-14,205],[7,119]];
const SIGHT=[['island-tern','tern',34],['island-turtle','turtle',13],['island-fish','fish',10],['island-butterfly','butterfly',5],
  ['island-whale','whale',420],['island-dolphin','dolphin',170],['island-ray','ray',16],['island-macaw','macaw',45],['island-crab','crab',6],['island-fowl','fowl',14],['island-bat','bat',16]];   // how near an animal has to be to count as seen
const ISLE=7;      // every visit is to the same island
// the landform and the hollow in it take seconds of arithmetic, so it is worked out once, ahead of time while the door is on the floor
let land=null;
export const warmIsland=()=>land??=makeLand(ISLE,sliced()).catch(e=>{land=null;throw e});
// quiet work waits for idle moments and takes a few milliseconds at a time; once somebody stands at a loading screen it stops being polite
let rush=false;
const rest=()=>new Promise(r=>!rush&&window.requestIdleCallback?window.requestIdleCallback(()=>r(),{timeout:120}):setTimeout(r));
function sliced(){let last=performance.now();return async()=>{if(performance.now()-last>(rush?24:5)){await rest();last=performance.now()}}}

export function islandRoom({group,scene,cam:main,renderer,o,A,finish,onClear}){
  const cam=main,prev={bg:scene.background,near:cam.near,far:cam.far,fov:cam.fov};scene.background=null;cam.fov=72;cam.near=0.12;cam.far=14000;
  const S={yaw:0.62,pitch:0.02,t:0,in:0,fade:1,blur:0,bloom:0,hour:0,seen:new Set([0]),was:false,ambience:'island-shore',achieve:[]};
  let W=null,Foot=null,Fly=null,floor=0,parked=null,entered=false,gone=false,leaving=0,open=1,dial=0,dialTo=0,walkCells=null,ringed=0,look=1;const met=new Set();
  const fx=Math.sin(DOOR_YAW),fz=Math.cos(DOOR_YAW),quality=o.low?'low':o.ao?'high':'medium';
  const cellOf=(x,z)=>(Math.floor(x/4)+200)*1000+Math.floor(z/4)+200;
  const deckAt=(x,z)=>{for(const d of W.props.decks)if(x>=d.x0&&x<=d.x1&&z>=d.z0&&z<=d.z1)return d;return null};
  const ground=(x,z)=>{if(!W)return 0;const d=deckAt(x,z);if(d){const h=W.T.heightAt(x,z);return h>d.y?h:d.y}return Foot.floor(x,z,Math.min(walker.b.y,floor))??floor};
  const last={x:0,z:0};
  // keep to ground a person could walk: not up cliffs, not out past wading depth, not through trunks, boulders or the jetty's ropes
  const allowed=(x,z,y,from)=>{
    if(Math.abs(x)>HALF-20||Math.abs(z)>HALF-20)return false;const d=deckAt(x,z);
    if(d)return d.y-y<0.55;
    return Foot.allowed(x,z,from);
  };
  const collide=b=>{
    if(!W)return;const d0=deckAt(last.x,last.z);
    if(d0?.rail&&b.y<d0.y+1.0&&b.y>d0.y-0.3){b.x=clamp(b.x,d0.x0+0.20,d0.x1-0.20);b.z=Math.min(b.z,d0.z1-0.25)}
    const from=floor=ground(last.x,last.z);Foot.keepClear(b,from);
    if(!allowed(b.x,b.z,b.y,from)){if(allowed(b.x,last.z,b.y,from))b.z=last.z;else if(allowed(last.x,b.z,b.y,from))b.x=last.x;else{b.x=last.x;b.z=last.z}}
    for(let i=-1;i<=1;i++)for(let j=-1;j<=1;j++)for(const c of Foot.under(b.x,b.z,from)?[]:walkCells.get(cellOf(b.x+i*4,b.z+j*4))||[]){const dx=b.x-c[0],dz=b.z-c[1],R=c[2]+0.26,q=dx*dx+dz*dz;if(q<R*R&&!(c[3]!==undefined&&b.y>c[3]-0.1)){const l=Math.sqrt(q)||1e-3;b.x=c[0]+dx/l*R;b.z=c[1]+dz/l*R}}
    if(S.doorShut>0.5){const dx=b.x-DOOR.x,dz=b.z-DOOR.z,across=dx*fz-dz*fx,thru=dx*fx+dz*fz;if(Math.abs(across)<0.62&&Math.abs(thru)<0.32){const k=thru<0?-0.32:0.32;b.x+=(k-thru)*fx;b.z+=(k-thru)*fz}}
    last.x=b.x;last.z=b.z;floor=ground(b.x,b.z);
  };
  const spawn={x:DOOR.x+fx*1.75,z:DOOR.z+fz*1.75};last.x=spawn.x;last.z=spawn.z;
  const walker=createRoomWalker({o,eye:EYE,x:spawn.x,z:spawn.z,collide,groundAt:ground,snap:0.35,speedMul:()=>W?1-0.42*ss(-0.15,-WADE,ground(walker.b.x,walker.b.z)):1,
    sound:e=>{if(A.watching)return;if(e.jumped)o.sfx?.('jump');else if(e.landed>0.8||e.step){const b=walker.b,h=W?W.T.heightAt(b.x,b.z):1,wood=W&&deckAt(b.x,b.z);const lakeside=Math.hypot(b.x-GROTTO.lake.x,b.z-GROTTO.lake.z)<8&&b.y<GROTTO.lake.y&&b.y>5;o.snd(wood?'islandPlank':lakeside?'islandWade':Foot?.under(b.x,b.z,b.y)?'islandStone':h<0.05||W?.T.read(W.T.wet,b.x,b.z)>0.5?'islandWade':'islandSand')}}});
  S.walker=walker;
  S.ready=(async()=>{
    const {T,cave}=await warmIsland();if(gone)return;
    const w=await createIsland({renderer,quality,seed:ISLE,terrain:T,hollow:cave,pause:rest,slice:()=>rush?24:5,progress:(p,l)=>{if(entered)o.loading?.(p,l)}});if(gone){w.dispose();return}
    await w.setHour(...HOURS[0]);if(gone){w.dispose();return}
    walkCells=new Map();for(const c of [...w.life.colliders,...w.props.solids]){const k=cellOf(c[0],c[1]);walkCells.has(k)?walkCells.get(k).push(c):walkCells.set(k,[c])}
    w.guestScene=scene;group.add(...w.guestLights);w.guests=()=>group.children.some(c=>c.visible&&!c.isLight&&c.type!=='Object3D')||scene.children.some(c=>c!==group&&c.visible);
    // draw once from the start so the first step is not the one that compiles every shader
    Foot=createFooting(T,cave);Fly=createGlide(T,(x,z)=>{const d=deckAt(x,z),h=T.heightAt(x,z);return d&&d.y>h?d.y:h});W=w;walker.b.y=ground(spawn.x,spawn.z);pose(eye);w.props.setDoor(1);await w.warm(eye);if(gone)return;W.shadowAll=true;draw(320,180);W.shadowAll=false;await enrich();if(gone)return;W.post.cut();S.fade=0;S.in=0;S.world=w;
  })();
  S.ready.catch(e=>{console.error('The island could not be built',e);if(!gone&&entered)finish({k:'leave',why:'island'})});
  const aloft=new THREE.Vector3();
  const eye=cam.clone();   // the camera is shared with every other room, so what is drawn before anyone walks in uses this one
  const pose=(cam=entered?main:eye)=>{const b=walker.b;
    if(S.fly){const f=S.fly,k=Math.min(1,(f.t||0)*1.2)*ss(0.3,5,f.y-ground(f.x,f.z));aloft.set(f.x,f.y,f.z);cam.position.copy(aloft);cam.position.y+=EYE*(1-k)+0.55*k;cam.rotation.set(S.pitch,-S.yaw,-f.roll*0.62,'YXZ');W.props.fly(cam.position,f.yaw,f.pitch,f.roll);return}cam.position.set(b.x,EYE+b.y+bobY(b,walker.scale)-crouchOffset(b,EYE),b.z);cam.rotation.set(S.pitch,-S.yaw,0,'YXZ')};
  const draw=(w,h)=>{const dt=Math.min(0.1,Math.max(0,S.t-(S.drawn??S.t)));S.drawn=S.t;const c=entered?cam:eye;c.updateMatrixWorld();W.render(c,dt,w,h,null)};
  // other visitors in the air hang under wings of their own
  const company=()=>{const L=[];for(const [,{pose,at}] of o.roomPeers?.()||[]){const [x,y,z,yaw]=pose;if(performance.now()-at<2000&&y-W.T.heightAt(x,z)>1.6&&L.length<3)L.push([{x,y:y+0.9,z},yaw,-0.05,0])}W.props.flyOthers(L)};
  S.renderFrame=(w,h)=>{if(S.world){company();draw(w,h)}else renderer.clear()};
  // a fast graphics card has time to spare: keep the finest plants out to a greater distance
  const enrich=async()=>{
    if(quality!=='high')return;const gl=renderer.getContext(),px=new Uint8Array(4),T=[];
    for(let i=0;i<7&&!(i>2&&Math.min(...T)>14);i++){await rest();if(gone)return;const a=performance.now();draw(1600,900);gl.readPixels(0,0,1,1,gl.RGBA,gl.UNSIGNED_BYTE,px);T.push(performance.now()-a)}
    const ms=T.sort((a,b)=>a-b)[Math.min(2,T.length-1)];S.pace=ms;W.plants.reach(ms<8?1.8:ms<11?1.35:1);
  };
  const near=(x,z,r)=>Math.hypot(walker.b.x-x,walker.b.z-z)<r;
  const facing=(x,z)=>{const dx=x-walker.b.x,dz=z-walker.b.z,l=Math.hypot(dx,dz)||1;return (dx*Math.sin(S.yaw)-dz*Math.cos(S.yaw))/l>0.45};
  // a running start off the brink, and the ways down
  const launch=()=>{const b=walker.b;Fly.start(b.x,b.y+0.2,b.z,S.yaw);S.fly=Fly;o.snd('islandLaunch')};
  const touch=how=>{
    const b=walker.b;S.fly=null;Object.assign(b,{x:Fly.x,z:Fly.z,vx:0,vz:0,vy:0});b.y=floor=Fly.y;last.x=b.x;last.z=b.z;parked={x:Fly.x,y:Fly.y+0.68,z:Fly.z,yaw:Fly.yaw};W.props.fly(parked,parked.yaw,-0.10,0);
    if(how==='land'){o.snd('islandLand');if(Fly.t>12&&Fly.y<12&&!S.achieve.includes('islandglide'))S.achieve.push('islandglide');if(!allowed(b.x,b.z,b.y,b.y))ashore()}
    else{o.snd('islandSplash');S.soak=0.001}
  };
  // whoever comes down in deep water wakes at the edge of the bay
  const ashore=()=>{const b=walker.b;let z=112;while(z>90&&W.T.heightAt(-12,z)<0.35)z-=0.25;Object.assign(b,{x:-12,z,vy:0});last.x=-12;last.z=z;b.y=floor=W.T.heightAt(-12,z);S.yaw=0.35;S.pitch=0;W.post.cut();W.props.fly(null);parked=null};
  const setHour=(i,quiet)=>{
    if(i===S.hour||!HOURS[i])return;const step=(i-S.hour+HOURS.length)%HOURS.length;S.hour=i;dialTo-=step*Math.PI*2/HOURS.length;W?.goHour(...HOURS[i]);if(!quiet)o.snd('islandDial');
    if(!A.watching){S.seen.add(i);if(S.seen.size===HOURS.length&&!S.achieve.includes('island'))S.achieve.push('island')}
  };
  const atWing=()=>walker.b.y>CRATER.rim-3&&near(PERCH.x,PERCH.z,3.2)&&facing(PERCH.x,PERCH.z);
  const spotsOf=kind=>kind==='bat'?(W.cave.here<0.5?W.cave.bats(W.time):[]):W.fauna.spots(kind,W.time,(W.night||0)>0.5)||W.herds.spots(kind)||[],later=[];
  S.aimed=()=>!!W&&!leaving&&(near(LOOKOUT.x,LOOKOUT.z,1.75)&&facing(LOOKOUT.x,LOOKOUT.z)||near(DOOR.x,DOOR.z,1.9)&&facing(DOOR.x,DOOR.z)||!S.fly&&atWing());
  S.update=(dt,input)=>{
    if(!entered){entered=rush=true;cam.fov=72;cam.near=0.12;cam.far=14000;cam.updateProjectionMatrix()}
    if(!S.world)return;S.t+=dt;const b=walker.b;
    if(!A.watching){
      const press=!!input.press&&!S.was;S.was=!!input.press;
      if(!leaving)lookStep(S,dt,input.lx||0,input.ly||0,MOVE.roomPitch);
      if(S.fly){S.yaw+=clamp(+input.mx||0,-1,1)*dt*1.1;const e=Fly.step(dt,S,clamp(-(+input.my||0),-1,1));b.x=last.x=Fly.x;b.z=last.z=Fly.z;b.y=floor=Fly.y;if(e)touch(e)
        else if(press&&Fly.t>1&&Fly.y-ground(Fly.x,Fly.z)<2.5)touch('land')}
      else if(S.soak){const k=S.soak;S.soak+=dt;S.fade=k<0.5?ss(0,0.5,k):ss(2.0,0.9,k);if(k<0.5)b.y=Math.max(-1.4,b.y-dt*1.2);else if(!S.washed){S.washed=1;ashore()}if(k>2){S.soak=S.washed=0;S.fade=0}}
      else if(!leaving)walker.step(dt,input,S.yaw);
      if(press&&!leaving&&!S.fly&&!S.soak){
        if(atWing())launch();
        else if(near(DOOR.x,DOOR.z,1.9)&&facing(DOOR.x,DOOR.z)){leaving=0.001;o.sfx?.('door')}
        else if(near(LOOKOUT.x,LOOKOUT.z,1.75)&&facing(LOOKOUT.x,LOOKOUT.z)&&!W.changing()){const i=(S.hour+1)%HOURS.length;setHour(i);o.roomEvent?.('hour',i)}
      }
      if(leaving){leaving+=dt;S.fade=ss(0.35,1.0,leaving);if(leaving>1.05){finish({k:'leave',why:'island',achieve:S.achieve});return}}
    }
    // the door swings shut behind you, and opens again when you go
    open=clamp(open+(leaving?dt/0.8:-dt/1.6),0,1);S.doorShut=1-open;W.props.setDoor(open*open*(3-2*open));
    if(open===0&&!ringed){ringed=1;o.snd('islandLatch')}
    dial+=(dialTo-dial)*(1-Math.exp(-dt*2.6));W.props.dial.turn(dial);
    // the Mob Archive keeps each kind of animal the first time it is seen well
    if(!A.watching&&!leaving&&(look-=dt)<0){look=0.3;const e=[b.x,EYE+b.y,b.z],cp=Math.cos(S.pitch),d=[Math.sin(S.yaw)*cp,Math.sin(S.pitch),-Math.cos(S.yaw)*cp];
      for(const [id,kind,far] of SIGHT)if(!met.has(id)&&spotsOf(kind).some(p=>spotted(e,d,p,far,0.8))){met.add(id);o.mob?.(id,ISLE)}}
    // sound takes its time over the water
    if(W.herds.events.length)for(const e of W.herds.events.splice(0)){const d=Math.hypot(e.x-b.x,e.z-b.z),clucks=e.k==='cluck',vol=clucks?ss(26,3,d):ss(900,60,d);if(vol>0.03&&W.cave.here>0.35)later.push({t:S.t+d/340,n:clucks?'islandCluck':'islandBreach',vol})}
    for(let i=later.length;i--;)if(S.t>=later[i].t){const q=later.splice(i,1)[0];if(!A.watching)o.snd(q.n,{vol:q.vol})}
    // which soundscape belongs to this spot
    const night=(W.night||0)>0.5,deep=Foot.under(b.x,b.z,floor)&&W.cave.here<0.35,falls=Math.hypot(b.x-POOL.x,b.z-POOL.z)<24,inland=W.T.read(W.T.inner,b.x,b.z)>30;S.ambience=S.fly?'island-aloft':deep?(b.x>10&&b.z<-42&&b.y<62?'island-lava':'island-cave'):falls?'island-falls':inland?(night?'island-forest-night':'island-forest'):night?'island-shore-night':'island-shore';
    o.hud(A.watching?'<small>'+(A.label||'')+'</small>':'');pose();
  };
  S.partyInput=(kind,data)=>{if(kind==='hour'&&Number.isInteger(data)&&data>=0&&data<HOURS.length)setHour(data)};
  S.snap=()=>({x:+walker.b.x.toFixed(2),z:+walker.b.z.toFixed(2),y:+walker.b.y.toFixed(2),a:+S.yaw.toFixed(3),p:+S.pitch.toFixed(3),h:S.hour,sd:ISLE,...(S.fly?{f:[+S.fly.yaw.toFixed(2),+S.fly.pitch.toFixed(2),+S.fly.roll.toFixed(2)]}:{})});
  S.apply=q=>{for(const k of ['x','z','y','a','p'])if(!Number.isFinite(q[k]))return;if(Math.abs(q.x)>HALF||Math.abs(q.z)>HALF)return;walker.watch(0.1,q.x,q.z,clamp(q.y,-3,150));S.yaw=q.a;S.pitch=clamp(q.p,-1.3,1.3);floor=walker.b.y;
    if(Array.isArray(q.f)&&q.f.length===3&&q.f.every(Number.isFinite))S.fly={x:walker.b.x,y:walker.b.y,z:walker.b.z,yaw:q.f[0],pitch:clamp(q.f[1],-1.2,1.2),roll:clamp(q.f[2],-1.2,1.2),t:9};else if(S.fly){S.fly=null;W?.props.fly(null)}
    if(Number.isInteger(q.h)&&q.h>=0&&q.h<HOURS.length)setHour(q.h,true)};
  S.test={hour:i=>setHour(i),launch,put:(x,z,yaw=S.yaw,pitch=S.pitch,y=null)=>{walker.b.y=floor=y??W.T.heightAt(x,z);Object.assign(walker.b,{x,z,vy:0});walker.b.y=floor=ground(x,z);last.x=x;last.z=z;S.yaw=yaw;S.pitch=pitch;W.post.cut()}};
  onClear(()=>{gone=true;rush=false;W?.dispose();S.world=W=null;scene.background=prev.bg;if(entered){cam.near=prev.near;cam.far=prev.far;cam.fov=prev.fov}});
  return S;
}
