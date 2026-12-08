// The host's floor snapshot and shared floor progress: items, doors, broken walls, stuns and haunted props.
// Wire format and rules: docs/multiplayer.md. Everything from game.js arrives through ctx (MP_CTX in game.js).
import {GROUNDSKEEPER,propInReach} from '../haunted-house.js';
import {defineMessages} from './registry.js';

defineMessages('world',{
  m:{from:'host',handle(m,from,ctx){
    const {inRun,here,R,setBlk,P,sfx,MIM,mooseLures,sprayMooseHit}=ctx;
    if(!inRun||!here)return;
    const e=m.t-R.time;if(Math.abs(e)>1)R.time=m.t;else R.time+=e*0.2;
    if(ctx.F.haunted&&Number.isInteger(m.haunted)){
      ctx.F.haunted.doors.forEach((d,i)=>{if(!d.opened&&(m.haunted&(1<<i))){d.opened=true;if(Math.hypot(P.x-d.x,P.z-d.z)<4)sfx('door')}});
      if(m.haunted&4){const keeper=ctx.F.shades.find(s=>s.type===GROUNDSKEEPER);if(keeper)keeper.dead=true}
    }
    if(ctx.F.back&&(m.b|0)!==(ctx.F.blk|0))setBlk(m.b|0);
    let j=0;const a=m.s||[],following=new Set(Array.isArray(m.ml)?m.ml:[]);
    for(const s of ctx.F.shades){
      if(s.type===3)continue;
      if(j+5>=a.length)break;
      s.mooseFollowing=following.has(j/6);
      s.nx=a[j];s.nz=a[j+1];s.face=a[j+2];s.state=a[j+3];s.stun=a[j+4];s.frozen=!!a[j+5];s.pv=Array.isArray(m.pv)?m.pv[j/6]|0:0;{const hp=Array.isArray(m.hp)?m.hp[j/6]|0:0;if(hp){if(s.hpPct&&hp<s.hpPct)s.hitT=0.25;s.hpPct=hp;s.hpShow=1.2}else s.hpPct=0}j+=6;
      s.gx=Math.floor(s.nx);s.gy=Math.floor(s.nz);s.px=-1;
      if(s.x<0||Math.hypot(s.nx-s.x,s.nz-s.z)>2.5){s.x=s.nx;s.z=s.nz}
    }
    if(Array.isArray(m.mi)){const q=m.mi;Object.assign(MIM,{x:+q[0],z:+q[1],face:+q[2],st:q[3]|0,as:String(q[4]||''),vic:String(q[5]||'')});if(MIM.st===2||MIM.st===3){if(Math.abs(MIM.t-q[6])>0.3)MIM.t=+q[6]}}
    const ids=new Set();
    if(Array.isArray(m.moose))for(const q of m.moose.slice(0,32)){
      if(!Array.isArray(q)||typeof q[0]!=='string'||q.length<4||!q.slice(1,4).every(Number.isFinite))continue;
      const [id,x,z,yaw,hearts]=q,hp=Number.isInteger(hearts)?Math.max(0,Math.min(3,hearts)):3;ids.add(id);
      let lure=mooseLures.get(id);
      if(!lure){lure={x,z};mooseLures.set(id,lure);if(hp&&Math.hypot(x-P.x,z-P.z)<15)sfx('moose')}
      if(hp<lure.hp)sprayMooseHit(x,z);
      Object.assign(lure,{nx:x,nz:z,yaw,hp,active:hp>0});
    }
    for(const id of mooseLures.keys())if(!ids.has(id))mooseLures.delete(id);
  }},
  hauntedProp:{from:'peer',handle(m,from,ctx){
    const {inRun,here,p,P,sfx}=ctx;
    if(!inRun||!here||!ctx.F.haunted||!p.run||p.down||p.away)return;
    const d=propInReach(ctx.F.haunted,p.x,p.z,p.y,p.yaw);
    if(d&&d===ctx.F.haunted.doors[m.i]){d.opened=true;if(Math.hypot(P.x-d.x,P.z-d.z)<4)sfx('door')}
  }},
  got:{from:'any',liftQueue:true,handle(m,from,ctx){
    const {inRun,here,P,sfx,say,p}=ctx;
    if(!inRun||!here)return;
    const it=ctx.F.items[m.i];if(!it||it.got)return;
    it.got=true;
    if(it.type==='shard'){P.shards++;sfx('shard');say(P.shards>=3?`${p.name} found the last shard. Find the way down.`:`${p.name} found a shard (${P.shards} of 3)`,2.5)}
    else if(it.type==='key'){P.keys++;sfx('key');say(p.name+' found the gate key',2.5)}
  }},
  door:{from:'any',liftQueue:true,handle(m,from,ctx){const {inRun,here,openDoor}=ctx;if(inRun&&here&&ctx.F.door)openDoor(false);}},
  pk:{from:'any',liftQueue:true,handle(m,from,ctx){
    const {inRun,here,p,pkApply,say,mpSys}=ctx;
    if(!inRun||!here||p.down||ctx.state==='trans')return;
    if(pkApply(m.x,m.y,false)){say(p.name+' broke through a wall',2.5);mpSys(p.name+' broke through a wall')}
  }},
  tpk:{from:'host',handle(m,from,ctx){
    const {inRun,here,pkApply,P,say}=ctx;
    if(!inRun||!here||ctx.state==='trans')return;
    if(pkApply(m.x,m.y,false)&&Math.hypot(m.x+0.5-P.x,m.y+0.5-P.z)<14)say('CRASH! The troll smashes straight through the wall!',3);
  }},
  pks:{from:'host',handle(m,from,ctx){
    const {inRun,here,pkApply}=ctx;
    if(!inRun||!here||!Array.isArray(m.t))return;
    for(const q of m.t.slice(0,64))if(Array.isArray(q))pkApply(q[0],q[1],true);
  }},
  pkq:{from:'peer',handle(m,from,ctx){const {inRun,here,R,mpSend}=ctx;if(inRun&&here&&m.d===R.depth&&(R.pk[R.depth]||[]).length)mpSend({k:'pks',d:R.depth,t:R.pk[R.depth].slice(0,64)},from);}},
  fl:{from:'peer',handle(m,from,ctx){const {inRun,here,flashStun}=ctx;if(inRun&&here)flashStun(+m.x,+m.z,+m.p);}},
});
