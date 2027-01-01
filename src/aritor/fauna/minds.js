// What the animals of a haunt (places.js) do with their day: graze, stand, walk a little, lie down at night; shy from a runner or a low
// dragon; race along the beach; come over to be looked at; circle overhead; burst out of a hive. Pure movement, no drawing: index.js reads x, y, z, yaw and the
// clip off each. Nothing here makes anything new in a frame.
//   KINDS[kind]   how each moves and what frightens it
//   createMinds({P,ok,ground,free,rand,call}) -> {wake(haunt,first), step(live,dt,env), scare(live,x,z,which)}
//     live.told > 0: a friend moves this haunt (../street/party.js): each beast goes to its a.tell {x,z,yaw,clip,v} and thinks of nothing
//     live: {haunt,beasts:[a],...}; a: {kind,x,y,z,yaw,rise,v,scale,tint,variant,gait:{clip,f,was,wf,k},on}
//     env: {x,y,z (the eye), pace (its speed), night, halt, dark, hush (somebody creeping: true, or how much of its distance is left)}; call(name,x,z): something was heard
// A foot stands still because a stride is spent only by ground covered (spend() of ../herd.js).
import {TAU,clamp,lerp,smoothstep} from '../../lib/math.js';
import {STRIDES} from '../../assets/aritor-beasts.js';
import {toWorld} from '../country/plan.js';
import {fresh,spend} from '../herd.js';

const loop=(name,n,T,state=name,lean=6)=>[name,n,k=>k*T,0,state,lean],gait=(name,n)=>[name,n,k=>k/n,1,name],GAITS=[gait('walk',24),gait('trot',20),gait('canter',20)];
// clips: as life.js bakes them. rest: seconds a frame of the still ones. at: the speeds (m/s) at which walk goes over into trot and trot into canter; pace: what it walks, trots and
// runs at; shy: it moves off from somebody this near who walks, who runs, and from what flies over; r: half its width, len: half its length;
// day, night: what it does, each so often
export const KINDS={
  horse:{clips:[...GAITS,loop('stand',72,0.2,'idle',8),loop('graze',72,0.2,'graze',8),loop('dead',2,1,'dead',0)],rest:0.2,at:[2.2,4.4],pace:[1.25,3.1,7.4],shy:[3.6,15,55],r:0.42,len:0.95,tall:1.7,spread:5.5,turn:[1.5,2.4],day:{graze:7,stand:2,walk:3},night:{stand:8,graze:1,walk:1},herds:true},
  bruskav:{clips:[...GAITS,loop('stand',72,0.2,'idle',8),loop('graze',72,0.2,'graze',8),loop('dead',2,1,'dead',0)],rest:0.2,at:[1.8,4.6],pace:[0.85,2.4,5.6],shy:[0,8,45],r:0.62,len:1.15,tall:1.8,spread:6,turn:[1.0,1.6],day:{graze:8,stand:2,walk:2},night:{stand:8,graze:1},herds:true},
  skotter:{clips:[gait('walk',28),gait('trot',24),loop('stand',72,0.2,'idle',8),loop('graze',72,0.2,'graze',8),loop('lie',64,0.2,'lie',8),loop('dead',2,1,'dead',0)],rest:0.2,at:[1.6,99],pace:[0.65,2.2,2.2],shy:[0,5,30],r:0.62,len:1.35,tall:1.6,spread:4,turn:[0.8,1.2],day:{graze:5,stand:4,walk:1,lie:3},night:{lie:8,stand:2},herds:true},
  goat:{clips:[...GAITS,loop('stand',96,0.11,'idle',8),loop('graze',96,0.11,'graze',8),loop('lie',96,0.11,'lie',8),loop('dead',2,1,'dead',0)],rest:0.11,at:[1.2,2.7],pace:[0.75,1.7,4.6],shy:[2.4,9,45],r:0.24,len:0.45,tall:0.95,spread:3,turn:[2.4,4.5],day:{graze:7,stand:2,walk:4,lie:1},night:{lie:9,stand:1},herds:true},
  dog:{clips:[...GAITS,loop('stand',112,0.075,'idle',8),loop('graze',96,0.06,'graze',8),loop('sit',112,0.075,'sit',8),loop('lie',96,0.09,'lie',8),loop('dead',2,1,'dead',0)],rest:0.075,at:[1.3,3.1],pace:[0.95,2.2,5.4],shy:[0,0,30],r:0.18,len:0.4,tall:0.7,spread:3,turn:[4,7],day:{lie:4,sit:2,graze:3,walk:6,stand:1},night:{lie:8,walk:1,sit:1}},
  cat:{clips:[...GAITS,loop('stand',80,0.09,'idle',8),loop('sit',128,0.09,'sit',8),loop('lie',96,0.1,'lie',8),loop('dead',2,1,'dead',0)],rest:0.09,at:[0.85,2.0],pace:[0.5,1.2,4.8],shy:[1.7,6,20],r:0.1,len:0.2,tall:0.35,spread:2,turn:[5,9],day:{lie:6,sit:5,walk:3},night:{sit:4,walk:6,stand:2}},
  pig:{clips:[...GAITS,loop('stand',72,0.12,'idle',8),loop('graze',80,0.11,'graze',8),loop('lie',64,0.15,'lie',8),loop('dead',2,1,'dead',0)],rest:0.12,at:[1.0,2.2],pace:[0.55,1.5,3.6],shy:[0.9,5,25],r:0.24,len:0.45,tall:0.7,spread:2.2,turn:[2.2,4],day:{graze:8,stand:1,walk:4,lie:3},night:{lie:9,stand:1},herds:true},
  donkey:{clips:[...GAITS,loop('stand',72,0.16,'idle',8),loop('graze',72,0.16,'graze',8),loop('lie',64,0.18,'lie',8),loop('dead',2,1,'dead',0)],rest:0.16,at:[1.6,3.6],pace:[0.95,2.3,5.2],shy:[0,6,35],r:0.32,len:0.75,tall:1.3,spread:4,turn:[1.6,2.6],day:{graze:6,stand:5,walk:2},night:{stand:7,lie:2,graze:1},herds:true},
  skizat:{clips:[...GAITS,loop('stand',88,0.16,'idle',8),loop('graze',80,0.14,'graze',8),loop('lie',64,0.18,'lie',8),loop('call',24,0.14,'call',0),loop('dead',2,1,'dead',0),loop('headless',2,1,'headless',0)],rest:0.16,at:[2.2,5.0],pace:[1.3,3.6,8.5],shy:[0,7,40],r:0.38,len:1.0,tall:2.2,spread:5,turn:[1.6,2.8],day:{stand:6,graze:5,lie:1,call:0.5},night:{lie:7,stand:3},herds:true},
  // (only on the sand of the Barbitseum: arena/valley.js moves it)
  panther:{clips:[...GAITS,loop('stand',72,0.12,'idle',8),loop('eat',72,0.09,'eat',8),loop('stalk',72,0.07,'stalk',8),['leap',14,k=>k/13,0,'leap',0],loop('hurt',30,0.055,'hurt',0),loop('dead',2,1,'dead',0),loop('roar',24,0.105,'roar',0)],rest:0.08,at:[2.4,5.2],pace:[1.4,3.5,9.5],shy:[0,0,0],r:0.4,len:1.0,tall:1.5,spread:4,turn:[3,5],day:{stand:1},night:{stand:1}},
  deer:{clips:[...GAITS,loop('stand',80,0.14,'idle',8),loop('graze',80,0.14,'graze',8),loop('lie',64,0.18,'lie',8),loop('dead',2,1,'dead',0)],rest:0.14,at:[2.0,4.4],pace:[1.0,3.3,9.2],shy:[12,27,70],r:0.28,len:0.65,tall:1.3,spread:5,turn:[2.0,3.4],day:{graze:7,stand:4,walk:4,lie:1},night:{lie:5,graze:4,stand:2,walk:1},herds:true,flees:52},
  rabbit:{clips:[gait('walk',20),gait('canter',16),loop('stand',80,0.08,'idle',8),loop('graze',80,0.08,'graze',8),loop('sit',80,0.09,'sit',8),loop('lie',64,0.12,'lie',8),loop('dead',2,1,'dead',0)],rest:0.08,at:[1.2,1.2],pace:[0.38,0.38,5.8],shy:[4.5,11,40],r:0.08,len:0.13,tall:0.25,spread:1.6,turn:[5,8],day:{graze:8,sit:4,walk:5},night:{graze:5,sit:2,walk:3,lie:2},herds:true,bolts:true,flees:20},
  // air: how wide and how high it circles, how fast it goes, seconds to a beat of its wings, how long it stays up and down
  dragon:{clips:[['fly',16,k=>k/16,1,'fly'],loop('glide',36,0.12),loop('perch',80,0.09),loop('preen',72,0.09),loop('call',36,0.087,'call',0),loop('sleep',64,0.12),loop('dead',2,1,'dead',0)],rest:0.09,shy:[7,17,50],r:0.2,len:0.4,tall:0.5,spread:3.5,air:{R:[20,55],h:[8,24],v:11.5,beat:0.62,up:[35,90],down:[25,80]}},
  flomgogem:{clips:[loop('cling',80,0.13),loop('sleep',56,0.13),loop('call',35,0.13,'call',0),['climb',20,k=>k/20,1,'climb'],loop('dead',2,1,'dead',0)],rest:0.13},
  treeosk:{clips:[loop('cling',80,0.13),loop('sleep',56,0.13),['climb',20,k=>k/20,1,'climb'],loop('dead',2,1,'dead',0)],rest:0.13},
  vinebug:{clips:[['fly',8,k=>k/8,1,'fly'],loop('rest',2,1),loop('bask',28,0.25,'bask',0),loop('dead',2,1,'dead',0)],rest:0.25},
};
const FRAMES=Object.fromEntries(Object.entries(KINDS).map(([k,K])=>[k,Object.fromEntries(K.clips.map(c=>[c[0],c[1]]))]));
const NOSTRIDE={},CLIMB={climb:.34},strides=kind=>STRIDES[kind]||NOSTRIDE;
const near=(a,b)=>Math.atan2(Math.sin(a-b),Math.cos(a-b));   // the short way round from b to a

const VOICES={goat:'aritorBleat',pig:'aritorGrunt',donkey:'aritorBray',horse:'aritorSnort',dog:'aritorBark'};

export function createMinds({ok,ground,rand,call=()=>{}}){
  const ra=(a,b)=>a+(b-a)*rand(),pick=W=>{let s=0;for(const k in W)s+=W[k];s*=rand();for(const k in W)if((s-=W[k])<0)return k;return 'stand'};
  // a spot of the haunt: anywhere in its box, or within k of its circle
  const spot=(H,k=1)=>{if(H.w)return toWorld(H,ra(-.5,.5)*H.w,ra(-.5,.5)*H.d);const a=rand()*TAU,r=H.r*k*Math.sqrt(rand());return [H.x+Math.sin(a)*r,H.z+Math.cos(a)*r]};
  const beside=(x,z,r)=>{const a=rand()*TAU,q=r*Math.sqrt(rand());return [x+Math.sin(a)*q,z+Math.cos(a)*q]};
  const within=(H,x,z,m=0)=>{const dx=x-H.x,dz=z-H.z;if(!H.w)return dx*dx+dz*dz<(H.r+m)**2;const c=Math.cos(H.yaw),s=Math.sin(H.yaw);return Math.abs(dx*c-dz*s)<H.w/2+m&&Math.abs(dx*s+dz*c)<H.d/2+m};
  const crowded=(L,a,x,z,gap)=>L.beasts.some(b=>b!==a&&(b.x-x)**2+(b.z-z)**2<gap*gap||b!==a&&b.going&&(b.tx-x)**2+(b.tz-z)**2<gap*gap*.6);
  const clear=(ax,az,bx,bz,r)=>{const d=Math.hypot(bx-ax,bz-az),n=Math.ceil(d/1.3);for(let i=1;i<=n;i++)if(!ok(ax+(bx-ax)*i/n,az+(bz-az)*i/n,r))return false;return true};
  const settle=(a,L,act,sec)=>{a.act=act;a.left=sec;a.going=false};

  // one that is kept in a stall never leaves its place
  function stalled(a,L,dt,env){a.v=0;if((a.left-=dt)<0){const act=pick(env.night?KINDS[a.kind].night:KINDS[a.kind].day);settle(a,L,act==='walk'?'stand':act,act==='call'?3.2:act==='lie'?ra(40,120):ra(7,24));if(a.act==='call')call('aritorSkizat',a.x,a.z)}
    if(a.y===0)foot(a);spend(a.gait,NOSTRIDE,FRAMES[a.kind],FRAMES[a.kind][a.act]?a.act:'stand',0,dt,KINDS[a.kind].rest)}

  function wake(H,first){
    const L={haunt:H,beasts:[],cx:H.x,cz:H.z,drift:ra(20,60),alarm:0,up:0,next:ra(15,60),t:rand()*50,race:null};
    for(const [i,B] of H.beasts.entries()){
      const K=KINDS[B.kind],a={...B,i,on:false,x:H.x,y:0,z:H.z,yaw:rand()*TAU,rise:0,v:0,act:'stand',left:0,going:false,tx:0,tz:0,pace:0,look:0,gait:Object.assign(fresh(),{seed:rand(),ph:rand()}),lead:null,mood:0,wary:0,stuck:0};
      if(H.tree){a.on=true;a.h=H.tree.h;a.h0=a.h;if(B.kind==='vinebug'){a.gait.clip=rand()<.6?'rest':'bask';a.k=0;perch(a,H)}else{a.gait.clip='sleep';grip(a,H)}L.beasts.push(a);continue}
      if(B.stall){[a.x,a.z,a.yaw]=B.stall;a.y=H.y??0;a.on=true;settle(a,L,'stand',rand()*8);L.beasts.push(a);continue}
      for(let n=0;n<30&&!a.on;n++){const [x,z]=K.herds&&L.beasts.length&&n<22?beside(L.cx,L.cz,K.spread*Math.sqrt(H.beasts.length)*(.55+n*.03)):spot(H,n<18?.6:1);if(K.herds&&n<22&&!within(H,x,z))continue;if(ok(x,z,K.r+.1)&&!crowded(L,a,x,z,K.r*2+K.spread*(n<14?.5:.1))){a.x=x;a.z=z;a.on=true;if(!L.beasts.length&&K.herds){L.cx=x;L.cz=z}}}
      if(!a.on)continue;
      if(B.young)a.lead=L.beasts.find(b=>!b.young)||null;
      if(K.air)a.gait.clip='perch';
      settle(a,L,'stand',rand()*8);foot(a);L.beasts.push(a);
    }
    return L;
  }

  /* ---------- on foot ---------- */
  const foot=a=>{const l=KINDS[a.kind].len*a.scale*.8,fx=-Math.sin(a.yaw)*l,fz=-Math.cos(a.yaw)*l,p=ground(a.x+fx,a.z+fz),q=ground(a.x-fx,a.z-fz),d=q-p;if(Math.abs(d)>l*1.1){a.y=ground(a.x,a.z);a.rise=0}else{a.y=(p+q)/2;a.rise=d/(2*l)}};
  const send=(a,x,z,pace)=>{a.tx=x;a.tz=z;a.pace=pace;a.going=true;a.act='go'};
  // away from (x,z): the best of a few ways that are open and inside the haunt
  function bolt(a,L,x,z,far){
    const K=KINDS[a.kind],H=L.haunt;let best=-1e9,bx=0,bz=0;const from=Math.atan2(a.x-x,a.z-z);
    for(let k=0;k<9;k++){const w=from+(k&1?-1:1)*(k*.32)+ra(-.15,.15),d=far*ra(.7,1.1),tx=a.x+Math.sin(w)*d,tz=a.z+Math.cos(w)*d;if(!within(H,tx,tz,K.flees?K.flees*.8:H.kind==='street'||H.kind==='yard'||H.kind==='village'?8:0))continue;
      const s=Math.hypot(tx-x,tz-z)-k*.8;if(s>best&&clear(a.x,a.z,tx,tz,K.r)){best=s;bx=tx;bz=tz}}
    // (nowhere to go: across the haunt then)
    if(best<-1e8)for(let k=0;k<6;k++){const [tx,tz]=spot(H),s=Math.hypot(tx-x,tz-z);if(s>best&&s>Math.hypot(a.x-x,a.z-z)+1&&clear(a.x,a.z,tx,tz,K.r)){best=s;bx=tx;bz=tz}}
    if(best<-1e8)return false;send(a,bx,bz,K.pace[2]*ra(.88,1.06));return true;
  }
  function think(a,L,env){
    const K=KINDS[a.kind],H=L.haunt,W=env.night?K.night:K.day;let act=pick(W||K.day);
    if(a.lead?.on&&Math.hypot(a.x-a.lead.x,a.z-a.lead.z)>4.5*a.lead.scale+1)act='walk';
    if(act==='walk'){
      for(let n=0;n<8;n++){let x,z;
        if(a.lead?.on){const w=rand()*TAU;x=a.lead.x+Math.sin(w)*ra(1.8,3.2);z=a.lead.z+Math.cos(w)*ra(1.8,3.2)}
        else if(K.herds){const w=rand()*TAU,r=K.spread*Math.sqrt(L.beasts.length)*.62*Math.sqrt(rand());x=L.cx+Math.sin(w)*r;z=L.cz+Math.cos(w)*r;if(n>3){x=a.x+ra(-5,5);z=a.z+ra(-5,5)}}
        else [x,z]=spot(H);
        if(within(H,x,z)&&Math.hypot(x-a.x,z-a.z)>K.len*1.5&&!crowded(L,a,x,z,K.r*2+K.spread*.35)&&clear(a.x,a.z,x,z,K.r)){send(a,x,z,(a.kind==='dog'&&rand()<.6||a.kind==='goat'&&rand()<.15?K.pace[1]:K.pace[0])*ra(.9,1.12)*(a.young?1.15:1));return}}
      act='stand'}
    settle(a,L,act,act==='lie'?ra(40,120):act==='sit'?ra(8,30):act==='graze'?ra(7,26):ra(3,10));
  }
  function walk(a,dt,env){
    const K=KINDS[a.kind],dx=a.tx-a.x,dz=a.tz-a.z,d=Math.hypot(dx,dz),stop=Math.max(K.len*.4,a.v*.35);
    if(d<stop){a.going=false;a.act='stand';a.left=ra(.5,3);return 0}
    const want=Math.atan2(-dx,-dz),off=near(want,a.yaw),quick=a.pace>K.at[0],turn=K.turn[quick?1:0]*dt;a.yaw+=clamp(off,-turn,turn);
    // it turns before it goes, and slows as it comes there; and nobody walks through the player
    let v=a.pace*(a.slow||1)*clamp(Math.cos(off)*1.2,quick?.35:.12,1)*Math.min(1,.35+d/(K.len*2+a.v*.8));
    const ex=env.x-a.x,ez=env.z-a.z,e=Math.hypot(ex,ez),ahead=(-ex*Math.sin(a.yaw)-ez*Math.cos(a.yaw))/(e||1);if(env.low&&e<K.len+K.r+.75&&ahead>.35)v=0;
    a.v+=clamp(v-a.v,-6*dt*Math.max(1,K.pace[2]*.3),K.pace[2]*(K.bolts?1.8:.55)*dt);if(a.v<.02&&v===0)a.v=0;
    const ds=a.v*dt,x=a.x-Math.sin(a.yaw)*ds,z=a.z-Math.cos(a.yaw)*ds;
    if((a.look-=dt)<0){a.look=.18;const l=K.len+Math.max(.3,a.v*.35);a.shut=!ok(a.x-Math.sin(a.yaw)*l,a.z-Math.cos(a.yaw)*l,K.r*.9)}
    if(a.shut){a.v=Math.max(0,a.v-dt*12);a.stuck+=dt;if(a.stuck>.7){a.stuck=0;a.shut=false;a.going=false;a.act='stand';a.left=ra(.2,1)}if(a.v<.05)return 0}else a.stuck=Math.max(0,a.stuck-dt);
    if(!ok(x,z,K.r*.6)){a.v=0;return 0}
    a.x=x;a.z=z;return ds;
  }
  // turn on the spot toward (x,z), in small steps
  const face=(a,x,z,dt)=>{const off=near(Math.atan2(a.x-x,a.z-z),a.yaw),t=KINDS[a.kind].turn[0]*.7*dt;if(Math.abs(off)>.5||a.facing&&Math.abs(off)>.06){a.facing=true;const s=clamp(off,-t,t);a.yaw+=s;return Math.abs(s)*KINDS[a.kind].len*.55}a.facing=false;return 0};

  function onFoot(a,L,dt,env){
    const K=KINDS[a.kind],H=L.haunt,S=strides(a.kind),dx=env.x-a.x,dz=env.z-a.z,e=Math.hypot(dx,dz);let ds=0;a.wary-=dt;
    if(env.halt){a.v=0;a.going=false;a.act='stand';a.left=ra(1,5)}
    else{
      // what frightens it. One that bolts takes its herd along, one after another
      if(a.wary<0&&!L.race){const low=env.y-a.y<5,shy=(!low?(env.y-a.y<45&&env.pace>7?K.shy[2]:0):env.pace>3.4?K.shy[1]:env.pace>.3||e<1?K.shy[0]:K.shy[0]*.5)*(env.hush===true?.42:env.hush||1),all=L.alarm>0&&a.i*.09<1.2-L.alarm;
        if(e<shy||all){a.wary=all?2.5:ra(1.2,2);if(bolt(a,L,env.x,env.z,K.flees||Math.min(34,K.pace[2]*3.6))){if(env.pace<=3.4&&low&&!all)a.pace=K.pace[a.kind==='cat'||K.bolts?2:1];else if(K.herds&&L.alarm<=0){L.alarm=1.2;if(a.kind==='horse')call('aritorSnort',a.x,a.z);if(a.kind==='goat')call('aritorBleat',a.x,a.z);if(a.kind==='pig')call('aritorGrunt',a.x,a.z)}}}}
      if(a.kind==='dog'&&dog(a,L,dt,env,e)){/* (it has its own ideas) */}
      else if(!a.going&&(a.left-=dt)<0)think(a,L,env);
      if(a.going)ds=walk(a,dt,env);else{a.v=0;if(a.at)ds=face(a,env.x,env.z,dt)}
    }
    if(ds>0||a.y===0)foot(a);
    const moving=a.v>.05,v=a.v/Math.sqrt(a.scale),was=a.gait.clip,want=moving?v<K.at[0]*(was==='walk'?1.1:.9)?'walk':v<K.at[1]*(was==='canter'?.92:1.08)?'trot':'canter':ds>0?'walk':FRAMES[a.kind][a.act]?a.act:'stand';
    spend(a.gait,S,FRAMES[a.kind],want,ds/a.scale,dt,K.rest);
  }
  // a dog: barks once at whoever comes by, trots over, sits down in front of them, loses interest
  function dog(a,L,dt,env,e){
    a.mood-=dt;a.at=false;if(env.night&&a.act==='lie'&&e>4||a.lost>0&&(a.lost-=dt)>0)return false;
    if(!env.low||e>11||env.pace>4.5){if(a.keen){a.keen=0;a.going=false;a.left=.5}return false}
    if(!a.keen){if(a.mood>0||e<1.2)return false;a.keen=ra(12,26);if(rand()<.6)call('aritorBark',a.x,a.z)}
    if((a.keen-=dt)<=0){a.keen=0;a.lost=ra(25,60);a.left=0;a.going=false;return false}
    if(e>2.6&&(!a.going||Math.hypot(a.tx-env.x,a.tz-env.z)>2.6)&&(a.look2=(a.look2||0)-dt)<0){a.look2=.6;const k=1.5/e,x=env.x+(a.x-env.x)*k,z=env.z+(a.z-env.z)*k;if(clear(a.x,a.z,x,z,.18))send(a,x,z,KINDS.dog.pace[e>5?1:0]*1.1);else a.keen=Math.min(a.keen,1)}
    if(!a.going){a.at=true;a.act=e<3.4&&Math.abs(near(Math.atan2(a.x-env.x,a.z-env.z),a.yaw))<.6?'sit':'stand'}
    return true;
  }

  /* ---------- horses along the beach: they gather, race the length of it, and gather again ---------- */
  function race(L,dt,env){
    const H=L.haunt,p=H.path,R=L.race;
    if(!R){if((L.next-=dt)<0&&!env.night&&!env.halt){L.end=!L.end;L.race={i:0,t:0,dir:L.end?1:-1,first:nearest(p,L.cx,L.cz)};call('aritorSnort',L.cx,L.cz)}return}
    R.t+=dt;let done=0;const last=R.dir>0?p.length-2:1;
    for(const a of L.beasts){if(!a.on)continue;if(a.dead){done++;continue}
      if(a.leg===undefined||a.legOf!==R){a.legOf=R;a.leg=nearest(p,a.x,a.z)+R.dir;a.side=((a.i*37)%5-2)*1.15}
      if(R.t<a.i*.22)continue;
      if((last-a.leg)*R.dir<0){done++;continue}
      const q=p[clamp(a.leg,0,p.length-1)],n=p[clamp(a.leg+R.dir,0,p.length-1)],l=Math.hypot(n[0]-q[0],n[1]-q[1])||1,x=q[0]-(n[1]-q[1])/l*a.side,z=q[1]+(n[0]-q[0])/l*a.side;
      if(Math.hypot(x-a.x,z-a.z)<7){a.leg+=R.dir;if((last-a.leg)*R.dir<0){send(a,...(ok(x,z,.6)?[x,z]:q),KINDS.horse.pace[1]);continue}}
      send(a,...(ok(x,z,.6)?[x,z]:q),KINDS.horse.pace[2]*(1.0+.12*Math.sin(a.i*2.4+R.t*.3)));
    }
    if(done>=L.beasts.length||R.t>90){const e=p[clamp(last,0,p.length-1)];L.race=null;L.next=ra(30,90);L.cx=e[0];L.cz=e[1];H.x=e[0];H.z=e[1]}
  }
  const nearest=(p,x,z)=>{let b=1e18,k=0;for(let i=0;i<p.length;i++){const d=(p[i][0]-x)**2+(p[i][1]-z)**2;if(d<b){b=d;k=i}}return k};

  /* ---------- the wild dragons: on the ground or a rock for a while, then up in wide rings, each its own ---------- */
  function roost(L,dt,env){
    const H=L.haunt;L.t+=dt;
    for(const a of L.beasts){if(!a.on||a.dead)continue;const K=KINDS[a.kind],A=K.air,e=Math.hypot(env.x-a.x,env.z-a.z),over=env.y-a.y;
      if(a.stay===undefined){a.stay=ra(...A.down)*rand();a.ring=ra(...A.R);a.high=ra(...A.h);a.round=rand()<.5?-1:1;a.flap=rand();a.left=0;
        // (some are already up when one comes by)
        if(!env.night&&rand()<.55){const w=rand()*TAU;a.air=true;a.stay=ra(...A.up);a.x=H.x+Math.sin(w)*a.ring;a.z=H.z+Math.cos(w)*a.ring;a.y=ground(a.x,a.z)+a.high;a.vx=Math.cos(w)*a.round*A.v;a.vz=-Math.sin(w)*a.round*A.v;a.vy=0;a.yaw=Math.atan2(-a.vx,-a.vz)}}
      const scared=!a.air&&(over>6?over<60&&env.pace>7&&e<K.shy[2]:e<(env.pace>3.4?K.shy[1]:env.pace>.3?K.shy[0]:K.shy[0]*.6));
      a.stay-=dt;
      if(a.air){
        const w=Math.atan2(a.x-H.x,a.z-H.z)+a.round*.5,R=a.ring*(1+.22*Math.sin(L.t*.11+a.i*2)),floor=ground(a.x,a.z);
        if(a.stay>0){a.lx=undefined;fly(a,H.x+Math.sin(w)*R,floor+a.high*(1+.3*Math.sin(L.t*.17+a.i*1.7)),H.z+Math.cos(w)*R,A.v,A,dt)}
        else{ // down again, somewhere open
          if(a.lx===undefined){for(let n=0;n<8;n++){const [x,z]=spot(H);if(ok(x,z,.5)&&!crowded(L,a,x,z,2.5)&&Math.hypot(x-env.x,z-env.z)>K.shy[1]+4){a.lx=x;a.lz=z;break}}if(a.lx===undefined){a.stay=6;continue}}
          const y=ground(a.lx,a.lz),d=Math.hypot(a.lx-a.x,a.lz-a.z);fly(a,a.lx,y+Math.min(a.high,d*.42),a.lz,clamp(d*.75,1.8,A.v),A,dt);
          if(d<.45&&a.y-y<.5){a.air=false;a.x=a.lx;a.z=a.lz;foot(a);a.lx=undefined;a.stay=ra(...A.down)*(env.night?4:1);a.act='perch';a.left=ra(2,6)}}
      }else{
        if(scared||a.stay<0&&!env.night&&!env.halt){a.air=true;a.stay=ra(...A.up);a.vx=-Math.sin(a.yaw)*2.5;a.vz=-Math.cos(a.yaw)*2.5;a.vy=3.4;if(scared&&e<30)call('aritorDragon',a.x,a.z)}
        else{if((a.left-=dt)<0){const u=rand();a.act=env.night?(u<.85?'sleep':'perch'):u<.12?'call':u<.40?'preen':u<.48?'sleep':'perch';a.left=a.act==='call'?3.1:a.act==='sleep'?ra(15,40):ra(4,12);if(a.act==='call'){a.gait.clip='perch';call('aritorDragon',a.x,a.z)}}
          spend(a.gait,NOSTRIDE,FRAMES.dragon,a.act==='go'||!FRAMES.dragon[a.act]?'perch':a.act,0,dt,a.act==='sleep'?.12:K.rest)}}
    }
  }
  function fly(a,x,y,z,v,A,dt){
    const dx=x-a.x,dy=y-a.y,dz=z-a.z,l=Math.hypot(dx,dz)||1,k=Math.min(1,dt*1.3);a.vx+=(dx/l*v-a.vx)*k;a.vz+=(dz/l*v-a.vz)*k;a.vy+=(clamp(dy*.7,-4.5,3.6)-a.vy)*Math.min(1,dt*1.7);
    a.x+=a.vx*dt;a.y+=a.vy*dt;a.z+=a.vz*dt;const g=Math.max(ground(a.x,a.z),0)+.02;if(a.y<g)a.y=g;
    const s=Math.hypot(a.vx,a.vz);if(s>.6)a.yaw+=clamp(near(Math.atan2(-a.vx,-a.vz),a.yaw),-3*dt,3*dt);
    a.rise+=(clamp(-a.vy/Math.max(4,s)*.8,-.55,.55)-a.rise)*Math.min(1,dt*3);   // (nose up as it climbs)
    // it beats its wings to climb or to stand still in the air, and in bursts between, and sails the rest
    const beat=a.vy>.5||v<A.v*.55||((a.flap+=dt*.13)%1)<.34;spend(a.gait,NOSTRIDE,FRAMES[a.kind],beat?'fly':'glide',0,dt,beat?A.beat/FRAMES[a.kind].fly:.12);
  }

  /* ---------- in the trees ---------- */
  const grip=(a,H)=>{const [x,y,z]=H.tree.at(a.h);a.x=x;a.y=y;a.z=z;a.yaw=H.tree.yaw};
  // asleep by day, unless somebody stands below for a while; at night the flomgogems call to each other across the wood
  function climber(a,L,dt,env){
    const K=KINDS[a.kind],H=L.haunt,G=a.gait;a.left-=dt;
    if(a.act==='climb'){const d=a.th-a.h,v=.22*dt;if(Math.abs(d)<v){a.h=a.th;a.act='cling';a.left=ra(8,30)}else a.h+=Math.sign(d)*v;grip(a,H);spend(G,CLIMB,FRAMES[a.kind],'climb',v*Math.sign(d),dt,K.rest);if(G.ph<0){G.ph+=1;G.f=G.ph*FRAMES[a.kind].climb}return}
    if(a.left<0){const e=Math.hypot(env.x-a.x,env.z-a.z),up=env.night||a.kind==='treeosk'&&rand()<.7||e<7&&rand()<.8,u=rand();
      if(a.kind==='flomgogem'&&env.night&&u<.45){a.act='call';a.left=4.55;G.f=0;if(G.clip==='call')G.clip='cling';call('aritorHowl',a.x,a.z)}
      else if(up&&u<.62){a.act='climb';a.th=a.h0+ra(-.7,.55);a.left=0}
      else{a.act=up?'cling':'sleep';a.left=ra(9,30)}}
    spend(G,NOSTRIDE,FRAMES[a.kind],a.act==='call'?'call':a.act==='sleep'?'sleep':'cling',0,dt,K.rest);
  }
  // the vine bugs: leaves on the bark, until something brushes by
  const perch=(a,H)=>{const s=a.tint,u=(s*7.13)%1,w=(s*13.7)%1,h=H.tree.h-.15-1.25*u,[x,y,z]=H.tree.at(h),yaw=H.tree.yaw+(w-.5)*2.6,r=.12+.09*Math.sin(Math.PI*u);a.px=x+Math.sin(yaw)*r;a.py=y;a.pz=z+Math.cos(yaw)*r;a.pyaw=yaw+Math.PI;a.x=a.px;a.y=a.py;a.z=a.pz;a.yaw=a.pyaw};
  function bugs(L,dt,env){
    const H=L.haunt,e=Math.hypot(env.x-H.x,env.z-H.z);L.t+=dt;
    if(L.up>0)L.up-=dt;else if(!env.night&&(e<3.4||e<7&&env.pace>3.4||(L.next-=dt)<0)){L.up=e<7?ra(9,15):ra(5,8);L.next=ra(20,70);if(e<8)call('aritorFlutter',H.x,H.z)}
    for(const a of L.beasts){if(a.dead)continue;const s=a.tint*50,on=L.up>0&&L.up>1.5*((a.tint*3.1)%1);a.k=clamp((a.k||0)+dt*(on?.9:-.55),0,1);
      if(a.k<=0){a.x=a.px;a.y=a.py;a.z=a.pz;a.yaw=a.pyaw;const bask=!env.night&&Math.sin(L.t*.21+s)>.3;spend(a.gait,NOSTRIDE,FRAMES.vinebug,bask?'bask':'rest',0,dt,bask?.25:1);continue}
      const k=smoothstep(0,1,a.k),t=L.t*1.1+s,out=1.3+.6*Math.sin(t*.61),w=H.tree.yaw+Math.sin(t*.53+s)*1.5,x=lerp(a.px,H.x+Math.sin(w)*out*1.35+.35*Math.sin(t*3.7),k),y=lerp(a.py,a.py-.35+.75*Math.sin(t*.83+s*2)+.16*Math.sin(t*5.3),k),z=lerp(a.pz,H.z+Math.cos(w)*out*1.35+.35*Math.cos(t*3.1),k);
      const vx=x-a.x,vz=z-a.z;if(Math.hypot(vx,vz)>1e-4)a.yaw+=clamp(near(Math.atan2(-vx,-vz),a.yaw),-7*dt,7*dt);a.x=x;a.y=Math.max(y,ground(x,z)+.25);a.z=z;spend(a.gait,NOSTRIDE,FRAMES.vinebug,'fly',0,dt,1/8/8.5)}
  }

  /* ---------- a haunt's turn ---------- */
  // as a friend's game has them: eased to where they were said to be, the stride spent by the ground covered
  function follow(L,dt){
    const H=L.haunt,lead=H.path&&L.beasts.find(a=>a.on&&a.tell);if(lead){L.cx=H.x=lead.x;L.cz=H.z=lead.z}   // (a race takes the haunt along)
    for(const a of L.beasts){const T=a.tell;if(!a.on||a.dead||!T)continue;
      const dx=T.x-a.x,dz=T.z-a.z,d=Math.hypot(dx,dz),k=d>6?1:Math.min(1,dt*6),ds=d>6?0:d*k;
      a.x+=dx*k;a.z+=dz*k;a.yaw+=near(T.yaw,a.yaw)*Math.min(1,dt*6);a.v=T.v;a.going=false;a.act='stand';a.left=1;
      if(d>1e-3||a.y===0)foot(a);
      spend(a.gait,strides(a.kind),FRAMES[a.kind],FRAMES[a.kind][T.clip]?T.clip:'stand',ds/a.scale,dt,KINDS[a.kind].rest);
    }
  }
  function step(L,dt,env){
    const H=L.haunt;if(!L.beasts.length)return;
    if(H.kind==='tree'){if(H.hive)bugs(L,dt,env);else for(const a of L.beasts)if(!a.dead)climber(a,L,dt,env);return}
    if(H.kind==='roost'){roost(L,dt,env);return}
    if(L.told>0){L.told-=dt;follow(L,dt);return}
    if(H.kind==='stall'){for(const a of L.beasts)if(!a.dead)stalled(a,L,dt,env);return}
    if(L.alarm>0)L.alarm-=dt;
    if(H.path)race(L,dt,env);
    // the herd works its way about its ground
    if((L.drift-=dt)<0&&!L.race){L.drift=ra(35,80);const [x,z]=spot(H,.62);if(ok(x,z,.6)){L.cx=x;L.cz=z}}
    for(const a of L.beasts)if(a.on&&!a.dead)onFoot(a,L,dt,env);
    // now and then one of them has something to say
    if(!env.night&&!env.halt&&(L.say=(L.say??ra(6,30))-dt)<0){L.say=ra(14,50);const a=L.beasts[rand()*L.beasts.length|0],v=VOICES[a.kind];if(v&&a.on)call(v,a.x,a.z)}
  }
  // a blow or an arrow from (x,z): those `which` picks of a haunt's get away from it (../street/hunt.js)
  function scare(L,x,z,which){
    if(L.haunt.kind==='stall')return;   // (shut in: nowhere to go)
    for(const a of L.beasts){const K=KINDS[a.kind];if(!a.on||a.dead||!which(a))continue;
      if(K.pace){a.wary=2.5;bolt(a,L,x,z,K.flees||Math.min(34,K.pace[2]*3.6))}
      // a dragon takes off, a climber goes up its tree, the bugs burst from theirs
      else if(K.air){if(!a.air){a.air=true;a.stay=ra(...K.air.up);a.vx=-Math.sin(a.yaw)*2.5;a.vz=-Math.cos(a.yaw)*2.5;a.vy=3.4}}
      else if(L.haunt.hive)L.up=Math.max(L.up,9);
      else{a.act='climb';a.th=a.h0+0.7;a.left=0}
    }
  }
  return {wake,step,scare};
}
