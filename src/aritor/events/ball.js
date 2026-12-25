// Children playing with a ball. Walk into it to kick it their way and you are in the game; use picks it up, use again throws it. Walk off
// with it and they come after you; give it back and they are glad, keep it and they give up, sulk, and somebody grown comes to look at you.
import {clamp,TAU} from '../../lib/math.js';
import {HOURS,hash,go,face,openSpot,open,yawTo,dist,r2} from './kit.js';

const G=9.8,R=0.17,STEP=1/60,GIVE_UP=22;
// two of them are always the same two children (people/book.js), so they can be got to know
const REGULARS=[{person:'mika',kind:'girl',seed:0.23},{person:'tolo',kind:'boy',seed:0.71}];
// bounce it about: off the ground and off anything one cannot walk through
export function ballStep(ctx,b,dt){
  for(let left=dt;left>1e-6;left-=STEP){
    const h=Math.min(STEP,left);b.vy-=G*h;
    const nx=b.x+b.vx*h;if(ctx.free(nx,b.z,R))b.x=nx;else b.vx*=-0.72;
    const nz=b.z+b.vz*h;if(ctx.free(b.x,nz,R))b.z=nz;else b.vz*=-0.72;
    b.y+=b.vy*h;const g=ctx.ground(b.x,b.z)+R;
    if(b.y<=g){b.y=g;if(b.vy<-1.2){b.vy*=-0.58;b.vx*=0.85;b.vz*=0.85;if(b.vy>1.2)ctx.sfx('aritorBall',b.x,b.z,{v:clamp(b.vy/4,0.2,1)})}else{b.vy=0;const k=Math.exp(-h*1.1);b.vx*=k;b.vz*=k}}
  }
}
const aim=(b,x,z,speed,up)=>{const dx=x-b.x,dz=z-b.z,d=Math.hypot(dx,dz)||1;b.vx=dx/d*speed;b.vz=dz/d*speed;b.vy=up};
// a child's kick: the leg swings (person-acts.js 'kick') whatever else they were about
const swing=k=>{k.kick=0.75};
const kickAt=(b,x,z,up)=>aim(b,x,z,clamp(Math.hypot(x-b.x,z-b.z)*0.75+2.2,3,8),up);
const nearest=(list,p)=>{let best=null,d=1e9;for(const k of list){const q=Math.hypot(k.x-p.x,k.z-p.z);if(q<d){d=q;best=k}}return [best,d]};

function cheer(ctx,E){E.joy=2.2;ctx.sfx('aritorCheer',E.ball.x,E.ball.z)}
function back(ctx,E){   // the game has its ball again
  E.st='play';E.held=0;E.carrier=null;
  if(E.stolen){E.stolen=false;ctx.deed({kind:'return',to:E.kids[0].id,text:'{name} gave the children their ball back'})}
  E.mine=false;cheer(ctx,E);E.adult?.remove();E.adult=null;
}
function took(ctx,E){
  E.st='taken';E.held=0;E.ball.vx=E.ball.vy=E.ball.vz=0;ctx.sfx('aritorKidShout',E.ball.x,E.ball.z);
}
function steal(ctx,E){
  if(E.stolen)return;E.stolen=true;
  ctx.deed({kind:'steal',to:E.kids[0].id,text:'{name} walked off with the children\'s ball'});
}

export default {
  id:'ball',weight:3,clear:5.5,
  where:(ctx,eye,hour,rand)=>hour===HOURS.night||hour===HOURS.eclipse?null:openSpot(ctx,eye,rand,4.5),
  start(ctx,place){
    const E=ctx.E,n=4+(hash(ctx.seed,1)*3|0);
    E.c={x:place.x,z:place.z};E.ball={x:place.x,y:ctx.ground(place.x,place.z)+1.5,z:place.z,vx:0,vy:0,vz:0};
    E.kids=Array.from({length:n},(_,i)=>{const a=i/n*TAU+hash(ctx.seed,2)*6,x=place.x+Math.sin(a)*3.4,z=place.z+Math.cos(a)*3.4,who=REGULARS[i];
      const k=ctx.actor(who?who.kind:hash(ctx.seed,3+i)<0.5?'boy':'girl',x,z,{seed:who?who.seed:hash(ctx.seed,20+i),yaw:yawTo(x,z,place.x,place.z),...(who&&{person:who.person})});k.a=a;return k});
    E.model=ctx.prop('ball');E.st='play';E.k=0;E.cool=1;E.held=0;E.joy=0;E.shout=0;E.carrier=null;E.mine=false;E.joined=false;E.stolen=false;E.turn=0;E.life=0;
  },
  tick(ctx,dt){
    const E=ctx.E,b=E.ball,me=ctx.me,K=E.kids;E.life+=dt;E.cool-=dt;E.joy-=dt;
    // the player: pick up, throw, or a kick in passing
    if(E.carrier==='me'){
      b.x=me.x-Math.sin(me.yaw)*0.55;b.z=me.z-Math.cos(me.yaw)*0.55;b.y=me.y+0.95;
      if(ctx.use()){const cp=Math.cos(me.pitch||0),v=7;
        // thrown where one looks
        b.vx=me.fx*v*cp;b.vz=me.fz*v*cp;b.vy=2.4+Math.sin(me.pitch||0)*v;E.carrier=null;E.cool=0.35;ctx.sfx('aritorKick',b.x,b.z);ctx.act('throw')}
    }else if(E.carrier!=='other'){
      if(ctx.target(b,1.9)&&ctx.use()){E.carrier='me';E.mine=true;E.joined=true;took(ctx,E);ctx.act('take')}
      else if(E.cool<=0&&me.speed>0.5&&Math.hypot(b.x-me.x,b.z-me.z)<0.62&&b.y-me.y<0.8){
        // toward whichever child stands the way one is going, so a pass is easy
        const h=Math.hypot(me.vx,me.vz)||1,dx=me.vx/h,dz=me.vz/h;let to=null,best=0.55;
        for(const k of K){const l=Math.hypot(k.x-b.x,k.z-b.z)||1,c=((k.x-b.x)*dx+(k.z-b.z)*dz)/l;if(c>best){best=c;to=k}}
        if(to)kickAt(b,to.x,to.z,2.6);else aim(b,b.x+dx,b.z+dz,clamp(h*2,3,6),2.4);
        E.cool=0.5;ctx.sfx('aritorKick',b.x,b.z);
        if(!E.joined){E.joined=true;ctx.deed({kind:'play',to:K[0].id,text:'{name} joined the children\'s ball game'})}
        if(E.st!=='play')back(ctx,E);else if(hash(ctx.seed,E.k)<0.6)cheer(ctx,E);
        E.turn=4;ctx.act('kick');
      }
    }
    if(!E.carrier)ballStep(ctx,b,dt);
    E.model.x=b.x;E.model.y=b.y;E.model.z=b.z;E.model.spin(b.vx*dt/R,b.vz*dt/R);
    if(E.st==='play'){
      if(!E.carrier){
        const [chaser,d]=nearest(K,b),lead={x:b.x+b.vx*0.35,z:b.z+b.vz*0.35};
        for(const [i,k] of K.entries()){
          if(k===chaser){go(ctx,k,lead.x,lead.z,2.7,dt,0.35)}
          else{const a=k.a+Math.sin(E.life*0.35+i*2)*0.5,rad=3.2+Math.sin(E.life*0.7+i)*0.7;
            if(go(ctx,k,E.c.x+Math.sin(a)*rad,E.c.z+Math.cos(a)*rad,dist(k,{x:E.c.x+Math.sin(a)*rad,z:E.c.z+Math.cos(a)*rad})>2?2.2:1,dt,0.5)){face(k,b.x,b.z);k.clip=E.joy>0?'cheer':'stand'}}
        }
        if(E.cool<=0&&d<0.6&&b.y-ctx.ground(b.x,b.z)<0.9&&chaser){
          const n=++E.k,toMe=E.joined&&Math.hypot(me.x-b.x,me.z-b.z)<14&&(E.turn>0?(E.turn=0,true):hash(ctx.seed,n)<0.4);
          const others=K.filter(k=>k!==chaser),far=dist(chaser,E.c)>8;
          const to=far?E.c:toMe?me:others[hash(ctx.seed,n+50)*others.length|0];
          face(chaser,to.x,to.z);swing(chaser);kickAt(b,to.x,to.z,1.4+hash(ctx.seed,n+9)*2.4);E.cool=0.7;ctx.sfx('aritorKick',b.x,b.z);
          if(hash(ctx.seed,n+70)<0.3)ctx.sfx('aritorKidLaugh',b.x,b.z);
        }
      }
    }else{
      const who=E.carrier==='me'?me:E.carrier==='other'?E.at:b;
      E.held+=dt;
      if(E.st==='taken'){
        // they come after it, and crowd round whoever has it
        for(const [i,k] of K.entries()){const a=i/K.length*TAU,x=who.x+Math.sin(a)*(E.carrier?1.25:0),z=who.z+Math.cos(a)*(E.carrier?1.25:0);
          if(go(ctx,k,x,z,i?2.5+i*0.12:3,dt,E.carrier?0.5:0.55)){face(k,who.x,who.z);k.clip='talk'}}
        if((E.shout-=dt)<0){E.shout=1.6+hash(ctx.seed,E.held|0);ctx.sfx('aritorKidShout',K[0].x,K[0].z)}
        if(E.carrier&&E.held>GIVE_UP){E.st='sulk';if(E.carrier==='me')steal(ctx,E)}
      }else{
        // sulking: heads down where they stand, and somebody grown comes over
        for(const k of K){if(go(ctx,k,E.c.x+Math.sin(k.a)*1.6,E.c.z+Math.cos(k.a)*1.6,0.9,dt,0.3)){face(k,who.x,who.z);k.clip='sulk'}}
        if(!E.adult){const a=yawTo(who.x,who.z,E.c.x,E.c.z);let x=who.x-Math.sin(a)*7,z=who.z-Math.cos(a)*7;if(!ctx.free(x,z,0.4)){x=E.c.x;z=E.c.z}E.adult=ctx.actor(hash(ctx.seed,8)<0.5?'guard':'townswoman',x,z,{seed:hash(ctx.seed,9)})}
        if(go(ctx,E.adult,who.x,who.z,1.25,dt,2.2)){face(E.adult,who.x,who.z);E.adult.clip='stand'}
      }
      // the ball let go of near a child is theirs again
      if(!E.carrier&&E.held>0.35){const [k,d]=nearest(K,b);if(k&&d<0.75&&b.y-ctx.ground(b.x,b.z)<1.4){back(ctx,E);E.cool=0.5;ctx.act('got')}}
    }
    for(const k of K){
      if(k.kick>0){k.kick-=dt;k.clip='kick';k.at=0.3+(0.75-k.kick)*1.2}   // from the back swing through to the foot coming down
      else{k.at=null;if(E.joy>0&&k.clip==='stand')k.clip='cheer'}}
    return E.life>100&&E.st==='play'&&!E.joined||E.life>300;
  },
  // whoever acted last says where things are. Unrounded, with everything the next kick hangs on (its timer, the game's clock, where each
  // child is): the game is chaotic on uneven ground, and a centimeter or a frame's difference soon puts the two sides' balls meters apart
  snap:ctx=>{const E=ctx.E,b=E.ball;return {b:[b.x,b.y,b.z,b.vx,b.vy,b.vz],k:E.kids.map(k=>[k.x,k.z]),st:E.st,c:E.carrier?1:0,at:E.carrier==='me'?[r2(ctx.me.x),r2(ctx.me.y),r2(ctx.me.z),r2(ctx.me.yaw)]:null,n:E.k,h:r2(E.held),j:E.joined?1:0,t:[E.cool,E.life,E.joy,E.turn]}},
  apply(ctx,s){
    const E=ctx.E,ok=Array.isArray(s?.b)&&s.b.length===6&&s.b.every(Number.isFinite)&&Array.isArray(s.k)&&['play','taken','sulk'].includes(s.st);if(!ok)return;
    const b=E.ball;[b.x,b.y,b.z,b.vx,b.vy,b.vz]=s.b;E.st=s.st;E.k=s.n|0;E.held=+s.h||0;E.joined=!!s.j;
    if(Array.isArray(s.t)&&s.t.length===4&&s.t.every(Number.isFinite))[E.cool,E.life,E.joy,E.turn]=s.t;
    E.carrier=s.c?'other':null;if(E.carrier&&Array.isArray(s.at)){E.at={x:s.at[0],y:s.at[1],z:s.at[2],yaw:s.at[3]};const a=E.at;b.x=a.x-Math.sin(a.yaw)*0.55;b.z=a.z-Math.cos(a.yaw)*0.55;b.y=a.y+0.95}
    s.k.forEach((p,i)=>{const k=E.kids[i];if(k&&Array.isArray(p)&&Number.isFinite(p[0]+p[1])){k.x=p[0];k.z=p[1]}});
    if(s.st==='play'){E.adult?.remove();E.adult=null}
  },
  // carrying: the others need to see where the ball goes
  busy:ctx=>ctx.E.carrier==='me',
  // walking away with it, or a game left quietly
  end(ctx){if(ctx.E.carrier==='me')steal(ctx,ctx.E)},
};
