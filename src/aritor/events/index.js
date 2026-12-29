// The street events of Aritor and the director that starts one now and then. An event is one descriptor a file (see _template.js).
// A party sees the same one: the start, the seed and whatever a player does to it go through the room's event messages (kind 'ev'), the host
// keeps the last of them for late comers, and whoever acted last says where things stand.
//   createEvents({P,life,scene,shadowScene,materials,sfx,send,onDeed,onStart,say,voice,onNews,onLead,allow,seed}) ->
//     {update(dt,me,hour),recv(data),shared(rec),aimed,used,label,speaking,dispose}
//   onStart(id,x,z): an event has begun here (news for the neighbors). used: this update's press went to the event
//   say(text,seconds), voice(line,{speaker,pos}): what is said in the street. onNews(id,x,z,{text,tone}): how it came out (@ in text: where).
//   onLead(name): somebody told the player what a job may want to know (jobs/engine.js lead). label: what a press would do, for the screen
//   allow(id): may this one happen here yet (the bard's small evenings wait for his first, bardshow/)
//   me: {x,y,z,yaw,fx,fz,pitch,press,vx,vz}  (press: the use action went down this frame; fx,fz: the way one looks)
import ball from './ball.js';
import snatch from './snatch.js';
import spill from './spill.js';
import procession from './procession.js';
import lamplighter from './lamplighter.js';
import bard from './bard.js';
import thief from './thief.js';
import carriage from './carriage.js';
import barbitseum from './barbitseum.js';
import tavern from './tavern.js';
import duel from './duel.js';
import census from './census.js';
import {createStage} from './stage.js';
import {freeAt} from './kit.js';
import {mulberry32} from '../../lib/rng.js';

export const EVENTS=[ball,snatch,spill,procession,lamplighter,bard,thief,carriage,barbitseum,tavern,duel,census];
export const eventDef=id=>EVENTS.find(e=>e.id===id);
// What the player did that a town would remember: {kind:'steal'|'play'|'return'|'help',to,text,witnesses}. to and witnesses are life ids;
// text is in the third person with {name} where the player's name goes, since townspeople repeat it. The room hands this to
// people/society.js; without an onDeed nothing is kept.
export function deed(d){}
const GAP=[60,180],APART=80,AWAY=90;

export function createEvents({P,life,scene,shadowScene,materials,sfx=()=>{},send=()=>{},onDeed=deed,onStart=()=>{},say=()=>{},voice=null,onNews=()=>{},onLead=()=>'',allow=()=>true,seed=(Math.random()*1e9)|0}){
  const stage=createStage({scene,shadowScene,materials}),rand=mulberry32(seed>>>0);
  let sky=0,cur=null,rec=null,n=0,wait=30+rand()*40,last=null,serial=0,prev=null,clock=0,used=false,label='',spoken=0;
  const me={x:0,y:0,z:0,yaw:0,pitch:0,fx:0,fz:-1,vx:0,vz:0,speed:0,press:false};

  // free for somebody to stand: the city's solids, and what the running event has put there
  const free=(x,z,r=0.35)=>freeAt(P,x,z,r)&&!cur?.walls.some(w=>Math.hypot(x-w.x,z-w.z)<w.r+r);
  const ground=(x,z)=>{const d=P.deckAt(x,z),h=P.heightAt(x,z);return d!==null&&d>h?d:h};
  const paved=(x,z)=>P.coverAt(x,z)[0]>0.6;
  const heard=(x,z,far=40)=>Math.max(0,1-Math.hypot(x-me.x,z-me.z)/far);
  const where={P,free,ground,paved};

  function context(run){
    const own=(o)=>(run.own.push(o),o);
    return {...where,E:{},seed:run.seed,me,hour:sky,
      // up to six lanterns with their shades held down: [{x,z,v:0..1}]
      shade(list){const U=materials?.U?.uDown?.value;U?.forEach((u,i)=>u.set(list[i]?.x||0,list[i]?.z||0,list[i]?.v||0))},
      actor(kind,x,z,o={}){const id=`ev${run.n}-${run.own.length}`,spec={id,kind,x,z,...o};
        return own(life?.actor?.(spec)||{...spec,y:ground(x,z),yaw:o.yaw||0,clip:'stand',speed:0,held:null,on:true,lift:0,remove(){}})},
      prop:name=>own(stage.prop(name)),
      // a bruskav before a carriage, with a coachman on the box (herd.js): {x,z,yaw,v,cx,cz,cyaw}
      team:o=>own(life?.herd?.team?.(o)||{...o,remove(){}}),
      creature:(kind,x,z)=>own(stage.creature(kind,x,z,ground)),light:color=>own(stage.light(color)),
      wall(x,z,r){run.walls.push({x,z,r})},
      // within reach, and looked at
      target(o,reach,wide=0.55){const dx=o.x-me.x,dz=o.z-me.z,d=Math.hypot(dx,dz);const yes=d<reach&&(d<0.5||(dx*me.fx+dz*me.fz)/d>1-wide);if(yes)run.aimed=true;return yes},
      use(){const p=me.press;me.press=false;return p},
      sfx(name,x,z,o={}){const v=heard(x,z);if(v>0)sfx(name,{...o,vol:v*(o.v??1),v:v*(o.v??1)})},
      // from a long way off, and from the right side
      from(name,x,z){const d=Math.hypot(x-me.x,z-me.z)||1,pan=((x-me.x)*-me.fz+(z-me.z)*me.fx)/d;sfx(name,{vol:Math.max(0.15,1-d/1800),pan:Math.max(-1,Math.min(1,pan))})},
      // said by somebody, heard as far as `far`; mine: it is an answer to the player
      say(name,line,a,{hold=3,far=14,mine=false}={}){if(!mine&&Math.hypot(a.x-me.x,a.z-me.z)>far)return;spoken=clock+hold;say(name+': "'+line+'"',hold);
        Promise.resolve(voice?.(line,{speaker:'aritor:'+(/^(weaver|matron|gown|girl|linguist)$/.test(a.look?.body)?'f':'m')+':'+a.id,pos:{x:a.x,z:a.z}})).catch(()=>{})},
      label(text){label=text},news(text,tone=0){onNews(run.def.id,run.x,run.z,{text,tone})},lead:name=>onLead(name),
      deed(d){onDeed({witnesses:(life?.near?.(me.x,me.z,12)||[]).map(o=>o.id),...d})},
      // keep: it is told to the others, but whoever says where things stand goes on doing so
      act(a,keep=false){if(!keep)run.mine=true;share({op:'do',n:run.n,a,...(keep&&{keep:1}),s:run.def.snap?.(run.ctx)})},
    };
  }
  const share=m=>{if(m.op==='start')rec={n:m.n,id:m.id,place:m.place,seed:m.seed,s:null};else if(rec&&m.s)rec.s=m.s;send(m)};

  function begin(r){
    stop();const def=eventDef(r.id);if(!def)return;
    cur={def,n:r.n,seed:r.seed,x:r.place.x,z:r.place.z,own:[],walls:[],mine:false,aimed:false,over:0,age:0,sync:1.5};
    cur.ctx=context(cur);def.start(cur.ctx,r.place);if(life)life.zone=def.clear?{x:cur.x,z:cur.z,r:def.clear}:null;   // passers-by go round it
    if(r.s)def.apply?.(cur.ctx,r.s);
    onStart(def.id,cur.x,cur.z);
    last={id:r.id,x:r.place.x,z:r.place.z};wait=GAP[0]+rand()*(GAP[1]-GAP[0]);
  }
  function stop(){
    if(!cur)return;cur.def.end?.(cur.ctx);cur.ctx.shade([]);if(life)life.zone=null;for(const o of cur.own)o.remove();cur=null;if(rec)rec.done=true;
  }
  // out of the player's sight: behind them, or with a wall between
  function hidden(x,z){
    const dx=x-me.x,dz=z-me.z,d=Math.hypot(dx,dz)||1;if(d<14)return false;
    if((dx*me.fx+dz*me.fz)/d<0.35)return true;
    for(let k=2;k<d-2;k+=1.5)if(!free(me.x+dx*k/d,me.z+dz*k/d,0))return true;
    return false;
  }
  // try to start one now; only: that event and no other
  function direct(hour,only){
    const pool=(only?[eventDef(only)]:EVENTS.filter(e=>e.id!==last?.id&&allow(e.id))).map(e=>[e,Math.pow(rand(),1/e.weight)]).sort((a,b)=>b[1]-a[1]);
    for(const [def] of pool)for(let k=0;k<8;k++){
      const place=def.where(where,me,hour,rand);if(!place)continue;
      if(!only&&!def.far&&(!hidden(place.x,place.z)||last&&Math.hypot(place.x-last.x,place.z-last.z)<APART))continue;
      const r={n:++n,id:def.id,place,seed:(rand()*1e6)|0};begin(r);cur.mine=true;share({op:'start',...r});return true;
    }
    return false;
  }

  return {
    get current(){return cur},get record(){return rec},
    get aimed(){return !!cur?.aimed},
    get used(){return used},get label(){return cur?.aimed?label:''},get speaking(){return clock<spoken},
    direct:(hour,only)=>direct(hour,only),
    update(dt,at,hour){
      clock+=dt;sky=hour;Object.assign(me,{x:at.x,y:at.y,z:at.z,yaw:at.yaw,pitch:at.pitch||0,fx:at.fx,fz:at.fz,press:!!at.press});
      const moved=prev?Math.hypot(at.x-prev.x,at.z-prev.z):0,jump=moved>6;
      me.vx=prev&&dt>0&&!jump?(at.x-prev.x)/dt:0;me.vz=prev&&dt>0&&!jump?(at.z-prev.z)/dt:0;me.speed=Math.hypot(me.vx,me.vz);prev={x:at.x,z:at.z};
      // somebody else's, not yet seen from here
      if(!cur&&rec&&!rec.done&&Math.hypot(rec.place.x-me.x,rec.place.z-me.z)<AWAY*0.8)begin(rec);
      used=false;
      if(cur){
        cur.age+=dt;cur.aimed=false;label='';
        if(!cur.over){if(cur.def.tick(cur.ctx,dt))cur.over=dt||1e-3}
        else{cur.over+=dt;cur.def.tick(cur.ctx,dt)}
        stage.update(dt,clock);
        used=!!at.press&&!me.press;
        const far=Math.hypot(cur.x-me.x,cur.z-me.z);
        // ends quietly: once the player has gone, or some while after it is over and nobody is looking
        if(far>AWAY&&!cur.def.busy?.(cur.ctx)||cur.over>12&&(hidden(cur.x,cur.z)||far>35)||cur.over>45)stop();
        else if(cur.mine&&cur.def.snap&&(cur.sync-=dt)<0){cur.sync=cur.def.busy?.(cur.ctx)?0.25:1.5;share({op:'sync',n:cur.n,s:cur.def.snap(cur.ctx)})}
      }else if(me.speed>0.4&&(wait-=dt)<0){if(!direct(hour))wait=8}
    },
    // from another player, through the host
    recv(m){
      if(!m||!Number.isInteger(m.n))return;
      if(m.op==='start'){if(m.n<n||!eventDef(m.id)||!Number.isFinite(m.place?.x+m.place?.z))return;n=m.n;rec={n:m.n,id:m.id,place:m.place,seed:m.seed|0,s:null};
        // the far ones wait until somebody comes near (update)
        if(Math.hypot(m.place.x-me.x,m.place.z-me.z)<AWAY*0.8)begin(rec);else stop(),rec.done=false;return}
      if(!rec||m.n!==rec.n)return;if(m.s)rec.s=m.s;
      if(cur&&cur.n===m.n){if(m.op==='do'){if(!m.keep)cur.mine=false;if(m.a==='kick'||m.a==='throw')cur.ctx.sfx('aritorKick',cur.x,cur.z)}if(m.s&&!(m.op==='sync'&&cur.mine))cur.def.apply?.(cur.ctx,m.s)}
    },
    // what the host kept, for a late comer
    shared(r){if(r&&Number.isInteger(r.n)&&r.n>n&&eventDef(r.id)&&Number.isFinite(r.place?.x+r.place?.z)){n=r.n;rec={n:r.n,id:r.id,place:r.place,seed:r.seed|0,s:r.s||null}}},
    dispose(){stop();stage.dispose()},
  };
}
