// The animals of Setil and Aritor, round the player: herds in the fields and on the beach, the farmyards, the city's back streets, the woods
// and the wild dragons over them. places.js says who lives where, minds.js moves them, and this draws them, near and far, in life.js's batches (one instanced
// draw a kind and level, posed from a baked animation), so a frame only writes places. See "The animals" in docs/aritor.md.
//   createFauna({P,quality,batch,batches,put,still,free,ground,kindAt}) -> {update(dt,eye,{look,night,halt,leapt,gate}), near(x,z,f), of(kind),
//     calls, list, busy, flush(), reset(), stats, guests (animals somebody else moves: {kind,on,x,y,z,yaw,gait:{clip,f},scale,rise,tint,variant}), ask(kind)}
// Nobody waits for them: each kind is sculpted and baked the first time a haunt of it is near, a couple of milliseconds a frame, and is seen
// once it is done. calls: what was heard since they were last read, [{name,x,z}] (room.js gives them their sounds).
import {lifePartsJob} from '../../assets/aritor-life.js';
import {vineHive} from '../../assets/aritor-fauna.js';
import {mulberry32} from '../../lib/rng.js';
import {createHaunts} from './places.js';
import {createMinds,KINDS} from './minds.js';

// batch name -> what it is made of. cap: how many far and near ones it holds; near: how far off (m) one is still drawn in full; reach: and at
// all; cast: 2 far ones throw shadows too, 1 only near ones; hair: it has some
const DRAW={
  horse:{make:[{bare:true,seed:1}],cap:44,hi:5,near:24,reach:260,cast:2,hair:true},bruskav:{make:[{bare:true,seed:1}],cap:34,hi:4,near:26,reach:260,cast:2,hair:true},
  skotter:{make:[{seed:1}],cap:10,hi:3,near:26,reach:240,cast:2,hair:true},goat:{make:[{seed:1}],cap:64,hi:6,near:15,reach:200,cast:2,hair:true},
  dog:{make:[{seed:1}],cap:16,hi:3,near:12,reach:95,cast:1,hair:true},cat:{make:[{seed:1}],cap:14,hi:3,near:8,reach:60,cast:1,hair:false},
  pig:{make:[{seed:1}],cap:40,hi:6,near:13,reach:150,cast:1,hair:true},donkey:{make:[{seed:1}],cap:20,hi:4,near:18,reach:220,cast:2,hair:true},
  deer:{make:[{seed:1},{seed:1,antlers:true}],cap:30,hi:4,near:22,reach:240,cast:2,hair:true},rabbit:{make:[{seed:1}],cap:40,hi:6,near:7,reach:80,cast:1,hair:true},
  skizat:{make:[{seed:1},{seed:1,bull:true}],cap:30,hi:4,near:20,reach:170,cast:2,hair:false},panther:{make:[{seed:1}],cap:2,hi:1,near:30,reach:170,cast:2,hair:false},
  dragon:{make:[{seed:1}],cap:16,hi:4,near:22,reach:420,cast:1,hair:false},
  flomgogem:{make:[{seed:1}],cap:6,hi:2,near:16,reach:75,cast:1,hair:false},treeosk:{make:[{seed:1}],cap:4,hi:2,near:16,reach:110,cast:1,hair:true},
  vinebug:{make:[{seed:1}],cap:48,hi:16,near:6,reach:32,cast:0,hair:false},
};
const HIVES=8,NEAR_BY={high:1,medium:0.8,low:0.6},SURVEY=14;

export function createFauna({P,quality='high',batch,batches,put,still,free,ground,kindAt}){
  const places=createHaunts({P,free,kindAt}),rand=mulberry32(0xfa07a),calls=[],by={},Q=NEAR_BY[quality]||1,stats={haunts:0,animals:0,drawn:0};
  for(const k in DRAW)by[k]=[];
  const minds=createMinds({ok:places.ok,ground,rand,call:(name,x,z)=>{if(calls.length<12)calls.push({name,x,z})}});

  /* ---------- the making of a kind, once somebody comes near one ---------- */
  const queue=[],asked=new Set();
  function* make(kind){
    const D=DRAW[kind],far=[],full=[],clips=KINDS[kind].clips;for(const o of D.make)far.push(yield*lifePartsJob(kind,{...o,lod:1}));yield*batch('wild-'+kind+'1',D.cap,far,clips,D.cast>1,D.hair);
    for(const o of D.make)full.push(yield*lifePartsJob(kind,{...o,lod:0}));yield*batch('wild-'+kind+'0',D.hi,full,clips,D.cast?far:false,D.hair,batches['wild-'+kind+'1']);
  }
  const ask=kind=>{if(asked.has(kind))return;asked.add(kind);queue.push(make(kind));if(kind==='vinebug')queue.push(batch('wild-hive',HIVES,[still(vineHive({seed:1}))],null,true))};
  const build=ms=>{const t=performance.now();while(queue.length){if(queue[0].next().done)queue.shift();if(performance.now()-t>ms)return}};

  /* ---------- the haunts that are awake ---------- */
  const live=new Map(),found=[],guests=new Set();let ax=1e9,az=1e9,again=0;
  function survey(eye,first){
    ax=eye.x;az=eye.z;again=4;places.around(ax,az,found);const now=new Set();
    for(const H of found){now.add(H.id);if(live.has(H.id))continue;for(const b of H.beasts)ask(b.kind);const L=minds.wake(H,first);if(api.gone)for(const a of L.beasts)if(api.gone(H,a))a.on=false;L.first=true;live.set(H.id,L)}
    for(const [id,L] of live)if(!now.has(id)&&Math.hypot(L.haunt.x-ax,L.haunt.z-az)>L.haunt.reach*1.12)live.delete(id);
    for(const k in by)by[k].length=0;stats.haunts=live.size;stats.animals=0;for(const L of live.values())for(const a of L.beasts){by[a.kind].push(a);stats.animals++}
  }

  /* ---------- a frame ---------- */
  const env={x:0,y:0,z:0,pace:0,low:true,night:false,halt:false};let px=NaN,pz=NaN,frame=0;
  function draw(a,eye,look,lx,lz,ll,gate){
    if(!a.on)return;const D=DRAW[a.kind],dx=a.x-eye.x,dz=a.z-eye.z,q=Math.hypot(dx,dz,a.y-eye.y);if(q>D.reach||q>35&&look&&(dx*lx+dz*lz)/(q*ll)<-.1)return;
    if(gate&&!a.own&&!gate.person(a.x,a.y,a.z))return;
    const near=batches['wild-'+a.kind+'0'],B=q<D.near*Q*(a.scale>.9?1:.8)&&near&&near.n<near.cap?near:batches['wild-'+a.kind+'1'];if(!B)return;
    stats.drawn++;put(B,a.x,a.y,a.z,a.yaw,a.gait.clip,a.gait.f,a.scale,Math.round(a.rise*512)+a.tint,a.variant,a.gait.k<1&&a.gait.was?a.gait:null);
  }
  function update(dt,eye,{look=null,night=false,halt=false,leapt=false,first=false,gate=null}={}){
    build(first?6:2);frame++;
    // how fast the player (or what they ride) goes, a little smoothed
    const m=Math.hypot(eye.x-px,eye.z-pz);if(dt>0&&m<8)env.pace+=(m/dt-env.pace)*Math.min(1,dt*6);else env.pace=0;px=eye.x;pz=eye.z;
    env.x=eye.x;env.z=eye.z;env.y=eye.y;env.night=night;env.halt=halt;env.low=true;env.hush=api.hush;
    if((again-=dt)<0||first||Math.hypot(eye.x-ax,eye.z-az)>SURVEY)survey(eye,first);
    const lx=look?.x||0,lz=look?.z||0,ll=Math.hypot(lx,lz)||1;stats.drawn=0;let hives=0;
    // the guests first: they are somebody's, and a kind's batch holds only so many
    for(const a of guests){ask(a.kind);draw(a,eye,look,lx,lz,ll,gate)}
    for(const L of live.values()){
      const H=L.haunt,d=Math.hypot(H.x-eye.x,H.z-eye.z);if(leapt)L.first=true;
      // the far ones take their turn every third frame
      L.owed=(L.owed||0)+dt;if(d<90||(frame+(L.n??=live.size))%3===0||L.first){const y=L.beasts[0]?.y??0;env.low=eye.y-y<4.5&&eye.y-y>-2.5;minds.step(L,Math.min(.15,L.owed),env);L.owed=0;L.first=false}
      if(H.hive&&batches['wild-hive']&&d<DRAW.flomgogem.reach&&hives<HIVES){hives++;const [x,y,z]=H.tree.at(H.tree.h);if(!gate||gate.person(x,y,z))put(batches['wild-hive'],x,y,z,H.tree.yaw,null,0,1,0)}
      for(const a of L.beasts)draw(a,eye,look,lx,lz,ll,gate);
    }
    api.tick?.(dt,eye);
  }
  // hush: somebody is creeping. gone(haunt,beast): not to be seen again today. wild: the animals life.js keeps elsewhere {herd,pady,tides,coaches,
  // ground,free,inView}. tick(dt): after every frame. (../street/hunt.js reads wild and sets the rest)
  const api={
    hush:false,gone:null,wild:null,tick:null,minds,update,calls,stats,live,places,get busy(){return queue.length},
    // everybody of a kind that is about, for the Mob Archive and the journal
    of:kind=>guests.size?[...(by[kind]||[]),...[...guests].filter(a=>a.kind===kind)]:by[kind]||[],guests,ask,
    // the solid ones within a pace of (x,z), for the walker (walk.js): what stands in the way and will not run off at a touch
    near(x,z,f){
      for(const L of live.values()){const H=L.haunt;if(H.kind==='tree'||H.kind==='roost'||Math.abs(H.x-x)>H.reach||Math.abs(H.z-z)>H.reach)continue;
        for(const a of L.beasts){if(!a.on||a.dead||a.kind==='rabbit'||a.kind==='cat'||Math.abs(a.x-x)>4||Math.abs(a.z-z)>4)continue;const K=KINDS[a.kind],r=K.r*a.scale*.85,l=(K.len-K.r)*a.scale*.8,s=Math.sin(a.yaw)*l,c=Math.cos(a.yaw)*l,top=a.y+K.tall*a.scale;f({x:a.x-s,z:a.z-c,r,top});f({x:a.x+s,z:a.z+c,r,top})}}
    },
    // all the making at once, for tests and pictures
    flush(){build(1e9)},
    reset(){live.clear();ax=1e9;for(const k in by)by[k].length=0},
  };
  return api;
}
