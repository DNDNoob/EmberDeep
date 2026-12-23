// Door room: a warm island with a renderer of its own (world.js). This file is the visit: walking, the way back, and the sundial.
import {MOVE,bobY,createRoomWalker,lookStep,crouchOffset} from '../movement.js';
import {clamp,smoothstep as ss} from '../lib/math.js';
import {createIsland} from './world.js';
import {spotted} from '../room-mobs.js';
import {generateTerrain,DOOR,LOOKOUT,POOL,HALF} from './terrain-gen.js';
import {DOOR_YAW} from './props.js';

const EYE=1.6,WADE=1.15,STEEP=1.05;   // how deep the water may get and how steep a slope can be climbed
// the hours the dial steps through: sun elevation and azimuth in degrees
export const HOURS=[[27,112],[56,150],[11,212],[3.2,207],[-14,205],[7,119]];
const SIGHT=[['island-tern','tern',34],['island-turtle','turtle',13],['island-fish','fish',10],['island-butterfly','butterfly',5]];   // how near an animal has to be to count as seen
const ISLE=7;      // every visit is to the same island
// the landform takes seconds of arithmetic, so it is worked out once, ahead of time while the door is on the floor
let land=null;
export const warmIsland=()=>land??=generateTerrain(ISLE,{tick:sliced(9)}).catch(e=>{land=null;throw e});
function sliced(ms){let last=performance.now();return async()=>{if(performance.now()-last>ms){await new Promise(r=>setTimeout(r));last=performance.now()}}}

export function islandRoom({group,scene,cam,renderer,o,A,finish,onClear}){
  const prev={bg:scene.background,near:cam.near,far:cam.far,fov:cam.fov};scene.background=null;cam.fov=72;cam.near=0.12;cam.far=14000;
  const S={yaw:0.62,pitch:0.02,t:0,in:0,fade:1,blur:0,bloom:0,hour:0,seen:new Set([0]),was:false,ambience:'island-shore',achieve:[]};
  let W=null,gone=false,leaving=0,open=1,dial=0,dialTo=0,walkCells=null,ringed=0,look=1;const met=new Set();
  const fx=Math.sin(DOOR_YAW),fz=Math.cos(DOOR_YAW),quality=o.low?'low':o.ao?'high':'medium';
  const cellOf=(x,z)=>(Math.floor(x/4)+200)*1000+Math.floor(z/4)+200;
  const deckAt=(x,z)=>{for(const d of W.props.decks)if(x>=d.x0&&x<=d.x1&&z>=d.z0&&z<=d.z1)return d;return null};
  const ground=(x,z)=>{if(!W)return 0;const d=deckAt(x,z),h=W.T.heightAt(x,z);return d&&!(h>d.y)?d.y:h};
  const last={x:0,z:0};
  // keep to ground a person could walk: not up cliffs, not out past wading depth, not through trunks, boulders or the jetty's ropes
  const allowed=(x,z,y,from)=>{
    if(Math.abs(x)>HALF-20||Math.abs(z)>HALF-20)return false;const d=deckAt(x,z),h=W.T.heightAt(x,z);
    if(d)return d.y-y<0.55;
    if(h<-WADE)return false;const e=0.45,sl=W.T.slopeAt(x,z,e);return !(sl>STEEP&&h>from+0.012);
  };
  const collide=b=>{
    if(!W)return;const d0=deckAt(last.x,last.z);
    if(d0?.rail&&b.y<d0.y+1.0&&b.y>d0.y-0.3){b.x=clamp(b.x,d0.x0+0.20,d0.x1-0.20);b.z=Math.min(b.z,d0.z1-0.25)}
    const from=ground(last.x,last.z);
    if(!allowed(b.x,b.z,b.y,from)){if(allowed(b.x,last.z,b.y,from))b.z=last.z;else if(allowed(last.x,b.z,b.y,from))b.x=last.x;else{b.x=last.x;b.z=last.z}}
    for(let i=-1;i<=1;i++)for(let j=-1;j<=1;j++)for(const c of walkCells.get(cellOf(b.x+i*4,b.z+j*4))||[]){const dx=b.x-c[0],dz=b.z-c[1],R=c[2]+0.26,q=dx*dx+dz*dz;if(q<R*R&&!(c[3]!==undefined&&b.y>c[3]-0.1)){const l=Math.sqrt(q)||1e-3;b.x=c[0]+dx/l*R;b.z=c[1]+dz/l*R}}
    if(S.doorShut>0.5){const dx=b.x-DOOR.x,dz=b.z-DOOR.z,across=dx*fz-dz*fx,thru=dx*fx+dz*fz;if(Math.abs(across)<0.62&&Math.abs(thru)<0.32){const k=thru<0?-0.32:0.32;b.x+=(k-thru)*fx;b.z+=(k-thru)*fz}}
    last.x=b.x;last.z=b.z;
  };
  const spawn={x:DOOR.x+fx*1.75,z:DOOR.z+fz*1.75};last.x=spawn.x;last.z=spawn.z;
  const walker=createRoomWalker({o,eye:EYE,x:spawn.x,z:spawn.z,collide,groundAt:ground,snap:0.35,speedMul:()=>W?1-0.42*ss(-0.15,-WADE,ground(walker.b.x,walker.b.z)):1,
    sound:e=>{if(A.watching)return;if(e.jumped)o.sfx?.('jump');else if(e.landed>0.8||e.step){const b=walker.b,h=W?W.T.heightAt(b.x,b.z):1,wood=W&&deckAt(b.x,b.z);o.snd(wood?'islandPlank':h<0.05||W?.T.read(W.T.wet,b.x,b.z)>0.5?'islandWade':'islandSand')}}});
  S.walker=walker;
  S.ready=(async()=>{
    const T=await warmIsland();if(gone)return;
    const w=await createIsland({renderer,quality,seed:ISLE,terrain:T,progress:(p,l)=>o.loading?.(p,l)});if(gone){w.dispose();return}
    await w.setHour(...HOURS[0]);if(gone){w.dispose();return}
    walkCells=new Map();for(const c of [...w.life.colliders,...w.props.solids]){const k=cellOf(c[0],c[1]);walkCells.has(k)?walkCells.get(k).push(c):walkCells.set(k,[c])}
    w.guestScene=scene;group.add(...w.guestLights);w.guests=()=>group.children.some(c=>c.visible&&!c.isLight&&c.type!=='Object3D')||scene.children.some(c=>c!==group&&c.visible);
    // draw once from the start so the first step is not the one that compiles every shader
    W=S.world=w;walker.b.y=ground(spawn.x,spawn.z);pose();w.props.setDoor(1);W.shadowAll=true;S.t0=performance.now();draw(320,180);W.shadowAll=false;enrich();W.post.cut();S.fade=0;S.in=0;
  })();
  S.ready.catch(e=>{console.error('The island could not be built',e);if(!gone)finish({k:'leave',why:'island'})});
  const pose=()=>{const b=walker.b;cam.position.set(b.x,EYE+b.y+bobY(b,walker.scale)-crouchOffset(b,EYE),b.z);cam.rotation.set(S.pitch,-S.yaw,0,'YXZ')};
  const draw=(w,h)=>{const dt=Math.min(0.1,Math.max(0,S.t-(S.drawn??S.t)));S.drawn=S.t;cam.updateMatrixWorld();W.render(cam,dt,w,h,null)};
  S.renderFrame=(w,h)=>{if(W)draw(w,h);else renderer.clear()};
  // a fast graphics card has time to spare: keep the finest plants out to a greater distance
  const enrich=()=>{
    if(quality!=='high')return;const gl=renderer.getContext(),px=new Uint8Array(4),T=[];
    for(let i=0;i<7;i++){const a=performance.now();draw(1600,900);gl.readPixels(0,0,1,1,gl.RGBA,gl.UNSIGNED_BYTE,px);T.push(performance.now()-a)}
    const ms=T.sort((a,b)=>a-b)[2];S.pace=ms;W.plants.reach(ms<8?1.8:ms<11?1.35:1);
  };
  const near=(x,z,r)=>Math.hypot(walker.b.x-x,walker.b.z-z)<r;
  const facing=(x,z)=>{const dx=x-walker.b.x,dz=z-walker.b.z,l=Math.hypot(dx,dz)||1;return (dx*Math.sin(S.yaw)-dz*Math.cos(S.yaw))/l>0.45};
  const setHour=(i,quiet)=>{
    if(i===S.hour||!HOURS[i])return;const step=(i-S.hour+HOURS.length)%HOURS.length;S.hour=i;dialTo-=step*Math.PI*2/HOURS.length;W?.goHour(...HOURS[i]);if(!quiet)o.snd('islandDial');
    if(!A.watching){S.seen.add(i);if(S.seen.size===HOURS.length&&!S.achieve.includes('island'))S.achieve.push('island')}
  };
  S.aimed=()=>!!W&&!leaving&&(near(LOOKOUT.x,LOOKOUT.z,1.75)&&facing(LOOKOUT.x,LOOKOUT.z)||near(DOOR.x,DOOR.z,1.9)&&facing(DOOR.x,DOOR.z));
  S.update=(dt,input)=>{
    if(!W)return;S.t+=dt;const b=walker.b;
    if(!A.watching){
      const press=!!input.press&&!S.was;S.was=!!input.press;
      if(!leaving){lookStep(S,dt,input.lx||0,input.ly||0,MOVE.roomPitch);walker.step(dt,input,S.yaw)}
      if(press&&!leaving){
        if(near(DOOR.x,DOOR.z,1.9)&&facing(DOOR.x,DOOR.z)){leaving=0.001;o.sfx?.('door')}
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
      for(const [id,kind,far] of SIGHT)if(!met.has(id)&&W.fauna.spots(kind,W.time,(W.night||0)>0.5).some(p=>spotted(e,d,p,far,0.8))){met.add(id);o.mob?.(id,ISLE)}}
    // which soundscape belongs to this spot
    const night=(W.night||0)>0.5,falls=Math.hypot(b.x-POOL.x,b.z-POOL.z)<24,inland=W.T.read(W.T.inner,b.x,b.z)>30;S.ambience=falls?'island-falls':inland?(night?'island-forest-night':'island-forest'):night?'island-shore-night':'island-shore';
    o.hud(A.watching?'<small>'+(A.label||'')+'</small>':'');pose();
  };
  S.partyInput=(kind,data)=>{if(kind==='hour'&&Number.isInteger(data)&&data>=0&&data<HOURS.length)setHour(data)};
  S.snap=()=>({x:+walker.b.x.toFixed(2),z:+walker.b.z.toFixed(2),y:+walker.b.y.toFixed(2),a:+S.yaw.toFixed(3),p:+S.pitch.toFixed(3),h:S.hour,sd:ISLE});
  S.apply=q=>{for(const k of ['x','z','y','a','p'])if(!Number.isFinite(q[k]))return;if(Math.abs(q.x)>HALF||Math.abs(q.z)>HALF)return;walker.watch(0.1,q.x,q.z,clamp(q.y,-3,150));S.yaw=q.a;S.pitch=clamp(q.p,-1.3,1.3);if(Number.isInteger(q.h)&&q.h>=0&&q.h<HOURS.length)setHour(q.h,true)};
  S.test={hour:i=>setHour(i),put:(x,z,yaw=S.yaw,pitch=S.pitch)=>{Object.assign(walker.b,{x,z,y:ground(x,z),vy:0});last.x=x;last.z=z;S.yaw=yaw;S.pitch=pitch;W.post.cut()}};
  onClear(()=>{gone=true;W?.dispose();S.world=W=null;scene.background=prev.bg;cam.near=prev.near;cam.far=prev.far;cam.fov=prev.fov});
  return S;
}
