// Oboras's tide walk (docs/aritor.md "Oboras's tide walk"): at sunset on the 18th of Sufin, or on the first later evening a crawler is near,
// Oboras and his new assistant Janadine come down the woods path to the arrival beach, walk to the tidewalkers' rocks, look, and go home. It
// also keeps the tidewalkers on those rocks, always, at the tide's edge. Pure but for what it is handed: no THREE, no page.
//   createTidewalk({P,life,stage,say,voice,send,exchange,onVoice,load,save,deed,achieve,peers,name,what,rng,now}) ->
//     {update(dt,me,sky,{watching,aloft}),recv(msg),dispose(),aimed,used,label,speaking,state,actors}
//   me: {x,y,z,fx,fz,press}; sky: the city's moment (hours.js skyAtTime). A party: every client runs it and says where it is (kind 'tide'); the
//   host passes on the leader's word alone (door-rooms/aritor.js), so all see the same walk.
import {BEATS,ASK,YES,TOMAH,LOOK_AGAIN,CHOICES,judge} from './script.js';
import {PERSONAS,WHO} from './talk.js';
import {createExchange,newMemory,cleanMemory,suggest,readTime,cleanName} from '../../conversation.js';
import {aritorLook} from '../../assets/aritor-people.js';
import {tideSurface} from '../../assets/aritor-tiderocks.js';
import {skyState} from '../hours.js';
import {chunkAt} from '../config.js';

export const SAVE_KEY='ariTideWalk',TITLE='The tide that shouldn\'t grow',ACHIEVEMENT='aritorTideWalk';
// the first evening it can happen (the 18th), and the part of an evening it may set out in
export const FIRST_DAY=Math.floor(skyState(0).t)+1,WINDOW=[0.735,0.8];
const PACE=0.95,LAG=14,WAIT=12,EARSHOT=25,REACH=180,BEFORE=112,ASK_WAIT=22,AGAIN_WAIT=14,MOON_WAIT=60,LINGER=25,TELL=1,EDGE=0.3,DRY=0.55,CHOICE_EVERY=3,HALF=0.42;
const FOOT=0.3048,BODIES=0.5,TALK=2.8;
const lin=h=>[16,8,0].map(s=>{const c=((h>>s)&255)/255;return c<=0.04045?c/12.92:((c+0.055)/1.055)**2.4});

// how the two look, the same every time
export function tideLooks(){
  const o=aritorLook(38,{people:'maradell',body:'sage',role:'scholar'}),j=aritorLook(25,{people:'reshavi',body:'linguist',role:'scholar'});
  Object.assign(o,{hair:lin(0x14100e),beardColor:lin(0xd8d4cc),beard:true,wear:['UnderRobe'],scale:0.975,smile:0.3});o.face={...o.face,heavy:1.4,brow:0.4};
  Object.assign(j,{hair:lin(0x0d0a09),iris:'#9fce8a',wear:[],extra:true,stripe:-2,cloth:lin(0xc9b78e),over:lin(0xc9b78e),second:lin(0x2a6a3a),scale:0.99,smile:0.2});j.skin=lin(0x8a5a3c);j.face={...j.face,heavy:-0.6,jaw:-0.4};
  return {o,j};
}

export function createTidewalk({P,life,stage=null,say=()=>{},voice=null,send=()=>{},exchange=null,onVoice=null,load=()=>null,save=()=>{},
  deed=()=>{},achieve=()=>{},peers=()=>[],name=()=>'',what=()=>'',rng=Math.random,now=()=>Date.now()}){
  const T=P.tideRocks,route=T.route,at=[0];
  for(let i=1;i<route.length;i++)at.push(at[i-1]+Math.hypot(route[i][0]-route[i-1][0],route[i][1]-route[i-1][1]));
  const LENGTH=at.at(-1),SAND=at[route.length-4],looks=tideLooks();
  // where the middle of the two is after s meters of the way, and which way it runs there
  function along(s){
    let i=1;while(i<at.length-1&&at[i]<s)i++;
    const a=route[i-1],b=route[i],l=at[i]-at[i-1]||1,k=Math.max(0,Math.min(1,(s-at[i-1])/l));
    return {x:a[0]+(b[0]-a[0])*k,z:a[1]+(b[1]-a[1])*k,dx:(b[0]-a[0])/l,dz:(b[1]-a[1])/l};
  }
  const kept=load(SAVE_KEY),rec=kept&&typeof kept==='object'&&kept.v===1?{...kept}:{v:1};
  const mem={oboras:cleanMemory(rec.mem?.oboras),janadine:cleanMemory(rec.mem?.janadine)};
  const keep=()=>{rec.mem=mem;save(SAVE_KEY,rec)};

  // run: the walk now going, {n (its day), k (the beat), bt (seconds in it), s (meters along), home, wait, ...}
  let run=null,done=-1,me={x:0,y:0,z:0,fx:0,fz:-1},used=false,aimed=null,label='',gone=false,watching=false,sky=null,ex=null,off=null,clock=0;
  const actors={o:null,j:null};

  /* ---------- the rocks' own tidewalkers ---------- */
  const crabs=stage?Array.from({length:7},(_,i)=>{const c=stage.creature('tidewalker',T.x,T.z,(x,z)=>P.heightAt(x,z));
    return Object.assign(c,{rock:[0,0,0,1,2,0,2][i],a:[1.75,1.15,2.4,0.7,1.5,0.2,2.2][i],dir:i%2?1:-1,wait:rng()*6,off:(i%3)*0.035,scale:0.55+0.1*(i%3)})}):[];
  function crawl(dt,level){
    const near=Math.hypot(me.x-T.x,me.z-T.z)<70;
    for(const c of crabs){
      c.visible=near;if(!near)continue;
      c.wait-=dt;const go=c.wait<0;if(c.wait<-2.5){c.wait=3+rng()*8;c.dir=rng()<0.5?1:-1}
      if(go){c.a+=c.dir*dt*0.07;if(c.a<0.1||c.a>3.0)c.dir*=-1}
      const q=tideSurface(c.rock,c.a,level+0.05+c.off,1);
      c.x=T.x+q.x+q.nx*0.02;c.z=T.z+q.z+q.nz*0.02;c.lift=q.y-P.heightAt(c.x,c.z);c.yaw=Math.atan2(q.nx,q.nz);c.pitch=1.05;c.state=go?'walk':'stand';
    }
    stage.update(dt,clock);
  }

  /* ---------- the two of them ---------- */
  function raise(){
    for(const w of ['o','j']){
      const a=actors[w]=life.actor({id:'tide-'+WHO[w],kind:'scholar',seed:w==='o'?0.38:0.62,x:0,z:0});
      if(a.folk){a.folk={...a.folk,look:looks[w],from:null}}
      a.arms=null;a.held=w==='o'?'staff':null;
    }
  }
  function lower(){actors.o?.remove();actors.j?.remove();actors.o=actors.j=null}
  const yawTo=(a,x,z)=>Math.atan2(a.x-x,a.z-z);
  const turn=(a,to,k)=>{a.yaw+=Math.atan2(Math.sin(to-a.yaw),Math.cos(to-a.yaw))*Math.min(1,k)};

  // how far up the beach from the place by the rocks they stand: clear of the water by so many meters of height
  const clearOf=h=>{const [x,z]=T.stand;let up=0;while(up<14&&P.heightAt(x,z+up)<(sky.tide||0)+h)up+=0.25;return [0,up]};
  // the nearest dry sand from which the moon can be seen over the water: off the rocks of the shore, and none of them in the way of the look
  function lookout(){
    const [x,z]=T.stand,t=sky.bodies?.tomah?.dir||[1,0,0],l=Math.hypot(t[0],t[2])||1,ux=t[0]/l,uz=t[2]/l,rises=t[1]/l;let best=null,cost=1e9;
    // (over: what stands no higher than this is no matter)
    const open=(u,v,r,over=-99)=>{const c=chunkAt(u,v);for(const s of c<0?[]:P.solidsOf(c)){if(s.top!==undefined&&s.top<over)continue;const a=u-s.x,b=v-s.z;if(s.r!==undefined){if(Math.hypot(a,b)<s.r+r)return false;continue}const co=Math.cos(s.yaw),si=Math.sin(s.yaw);if(Math.abs(a*co-b*si)<s.w/2+r&&Math.abs(a*si+b*co)<s.d/2+r)return false}return true};
    for(let i=-26;i<=26;i++)for(let j=0;j<=28;j++){const dx=i*0.5,dz=j*0.5,d=Math.hypot(dx,dz);if(d>=cost)continue;const u=x+dx,v=z+dz,h=P.heightAt(u,v);
      if(h<(sky.tide||0)+DRY||h>(sky.tide||0)+DRY+2.5||!open(u,v,1.1))continue;let ok=true;
      for(let k=0.2;k<1&&ok;k+=0.12)ok=open(x+dx*k,z+dz*k,0.7);
      let c=d;for(let k=1;k<30&&ok&&c<cost;k+=0.7)if(!open(u+ux*k,v+uz*k,0.4,h+1.5+rises*k))c+=k<9?4:1;
      if(ok&&c<cost){cost=c;best=[dx,dz]}}
    return best||clearOf(DRY);
  }

  /* ---------- starting and ending ---------- */
  const reach=()=>Math.min(Math.hypot(me.x-T.x,me.z-T.z),Math.hypot(me.x-route[route.length-7][0],me.z-route[route.length-7][1]));
  function begin(n,s){
    lower();raise();
    let from=s;
    if(from===undefined){from=Math.max(0,SAND-BEFORE);const q=along(from),dx=q.x-me.x,dz=q.z-me.z,d=Math.hypot(dx,dz)||1;
      // not under the crawler's nose
      if(d<35&&(dx*me.fx+dz*me.fz)/d>0.2||d<10)from=Math.max(0,from-55)}
    run={n,k:0,bt:0,s:from,home:false,wait:0,ignored:false,dur:0,said:-1,wrongs:0,answer:null,sync:0,moon:0,extra:null,arrived:false,moving:false,rest:0,off:[0,0],dry:null};
    place(0);
  }
  function end(){if(run)done=run.n;run=null;ex?.cancel();lower();aimed=null;label=''}

  /* ---------- words ---------- */
  const mid=()=>({x:(actors.o.x+actors.j.x)/2,z:(actors.o.z+actors.j.z)/2});
  const close=()=>{const m=mid();return Math.hypot(me.x-m.x,me.z-m.z)<=EARSHOT};
  // a caption, and a voice where the game gives one; returns how long it takes
  function speak(w,line){
    const a=actors[w],who=PERSONAS[WHO[w]].name,secs=readTime(line)/1000+0.5,r=run;
    if(close()){
      say(who+': "'+line+'"',secs);
      Promise.resolve(voice?.(line,{speaker:speakerOf(WHO[w]),pos:{x:a.x,z:a.z}})).then(h=>{if(h?.duration&&run===r&&r.line===line)r.dur=Math.max(r.dur,h.duration+0.4)},()=>{});
    }
    r.line=line;return secs;
  }
  const speakerOf=id=>'aritor:'+(id==='oboras'?'m':'f')+':'+id;

  function answer(a,theirs){
    if(!run||run.k!==ASK||run.answer==='right')return;
    if(a==='right'){run.answer='right';run.extra=null;go(YES)}
    else{run.wrongs++;run.answer='wrong';
      if(run.wrongs>1)go(ASK+1);else{run.extra={w:'o',t:LOOK_AGAIN};run.said=-1;run.bt=0}}
    if(!theirs)send({op:'answer',n:run.n,a});
  }
  function go(k){run.k=k;run.bt=0;run.said=-1;run.extra=null;run.moon=0}
  // the crawler has seen it: written down, once
  function witness(){
    if(watching||rec.day!==undefined||!close())return;
    Object.assign(rec,{day:run.n,date:sky.title||'',answer:run.answer||'none'});keep();
    achieve('aritorTideWalk');
    deed({kind:'help',to:'scholar',text:'{name} stood with Oboras of Maradell while he read the tide line',witnesses:['scholar']});
  }

  /* ---------- the script ---------- */
  const moonUp=()=>(sky.bodies?.tomah?.dir[1]??-1)>0.035;
  function script(dt){
    if(run.k>=BEATS.length){run.bt+=dt;if(run.bt>LINGER&&!ex?.busy){run.home=true;run.bt=0}return}
    const b=run.extra||BEATS[run.k];
    if(b.at==='sand'&&run.s<SAND-0.5||b.at==='rocks'&&!run.arrived)return;
    // the first word waits for somebody to hear it, but not past the last of the path
    if(run.k===0&&run.said!==0&&run.s<SAND-12){const m=mid();if(![me,...peers()].some(q=>Math.hypot(q.x-m.x,q.z-m.z)<EARSHOT-3))return}
    if(run.said!==run.k){
      // Tomah is waited for, where it is rising; on an evening when it is not, nobody stands about for it
      if(b.tomah){run.moon+=dt;if(!moonUp()&&run.moon<MOON_WAIT&&(sky.bodies?.tomah?.dir[1]??-1)>-0.35)return}
      run.said=run.k;run.bt=0;run.dur=b.d||0;run.line='';
      if(b.t)run.dur=speak(b.w,b.t);
      if(b.ask)run.dur=Math.max(run.dur,run.wrongs?AGAIN_WAIT:ASK_WAIT);
      if(b.sees)witness();
    }
    run.bt+=dt;
    if(run.bt<run.dur)return;
    if(run.extra){run.extra=null;run.said=-1;run.bt=0;return}
    // nobody answered: Janadine does, as in the book
    go(run.k+1);if(run.k>=BEATS.length)run.bt=0;
  }

  /* ---------- where they are and what they do ---------- */
  function lagging(dt){
    if(run.arrived&&run.k>0)return false;
    const m=mid(),all=[me,...peers()];let d=1e9,p=me;
    for(const q of all){const e=Math.hypot(q.x-m.x,q.z-m.z);if(e<d){d=e;p=q}}
    if(d<8)run.ignored=false;
    const behind=Math.hypot(p.x-T.x,p.z-T.z)>Math.hypot(m.x-T.x,m.z-T.z)+4;
    if(run.ignored||d<=LAG||!behind){run.wait=0;return false}
    run.wait+=dt;if(run.wait>WAIT){run.ignored=true;run.wait=0;return false}
    run.towards=p;return true;
  }
  function place(dt){
    const O=actors.o,J=actors.j,b=run.k<BEATS.length?run.extra||BEATS[run.k]:null,speaking=b&&run.said===run.k&&b.t;
    const waiting=dt>0&&!run.home&&lagging(dt),talking=!!ex?.busy;
    let v=0;
    if(run.home){if(!talking){run.s=Math.max(0,run.s-PACE*dt);v=PACE}}
    else if(!waiting&&!(speaking&&b.stop)){
      // they hold at the edge of the sand until the talk of the path is done
      const to=b&&!b.at?SAND:LENGTH;if(run.s<to){run.s=Math.min(to,run.s+PACE*dt);v=PACE}
    }
    run.arrived=run.s>=LENGTH-0.01&&!run.home;
    // by the rocks just out of the wash, and up on the dry sand to watch the moon
    const to_=run.arrived?run.k>=TOMAH?run.dry||(run.dry=lookout()):clearOf(EDGE):[0,0],ox=to_[0]-run.off[0],oz=to_[1]-run.off[1],left=Math.hypot(ox,oz),walks=run.arrived&&dt>0&&(left>0.3||run.going&&left>0.02);
    run.going=walks;if((walks||run.home||dt<=0)&&left>0){const s=Math.min(1,dt>0?PACE*dt/left:1);run.off[0]+=ox*s;run.off[1]+=oz*s}
    run.moving=v>0||walks;if(walks)v=PACE;
    const q=along(run.s),sign=run.home?-1:1,fx=q.dx*sign,fz=q.dz*sign,rx=-q.dz,rz=q.dx,half=run.arrived?0.55:HALF;
    // Oboras keeps to the left of the way down and Janadine to the right
    O.x=q.x-rx*half+run.off[0];O.z=q.z-rz*half+run.off[1];J.x=q.x+rx*half+run.off[0];J.z=q.z+rz*half+run.off[1];
    const way=walks?Math.atan2(-ox,-oz):Math.atan2(-fx,-fz),talker=talking?null:speaking?(b.w==='o'?O:J):null;
    for(const [w,a,other] of [['o',O,J],['j',J,O]]){
      let yaw=way,gaze=null,clip=v?'walk':'stand';
      if(!v){
        const act=b&&(run.said===run.k)&&b.acts?.[w];
        if(run.arrived){yaw=yawTo(a,T.x+(w==='o'?-0.5:0.4),T.z);
          if(run.k>=TOMAH&&run.k<BEATS.length||run.k===BEATS.length&&moonUp()){const t=sky.bodies?.tomah?.dir;if(t)yaw=Math.atan2(-t[0],-t[2])}
          else if(b?.face){yaw=yawTo(a,other.x,other.z)}}
        else if(waiting)yaw=yawTo(a,run.towards.x,run.towards.z);
        else if(b?.face||speaking&&b.stop)yaw=yawTo(a,other.x,other.z);
        if(act)clip=act;else if(talker===a)clip='talk';
        if(b?.ask&&w==='j'&&!act)clip='ponder';
      }
      // they look at each other when they speak
      if(talker&&!(run.k>=TOMAH&&run.k<=TOMAH+1))gaze=yawTo(a,other.x,other.z);
      if(waiting)gaze=yawTo(a,run.towards.x,run.towards.z);
      if(talking||run.k===BEATS.length&&!run.home&&Math.hypot(me.x-a.x,me.z-a.z)<3.5){gaze=yawTo(a,me.x,me.z);if(!v)yaw=gaze}
      a.speed=v;a.clip=clip;a.chat=talker===a;a.gaze=gaze;
      if(dt<=0||v)a.yaw=yaw;else turn(a,yaw,dt*4);
    }
  }

  /* ---------- talking to them ---------- */
  const open=()=>run&&!watching&&(run.k===ASK||run.k>=BEATS.length);
  const player=()=>({name:cleanName(name()),what:what()||'a visitor from outside the city'});
  function talk(){
    if(ex)return ex;
    const opts={memory:id=>mem[id]||newMemory(),player,now,rng,voiceOf:id=>{const a=actors[id==='oboras'?'o':'j'];return {speaker:speakerOf(id),pos:a?{x:a.x,z:a.z}:null}},
      onLine:({id,line})=>{say(PERSONAS[id].name+': "'+line.replace(/^"|"$/g,'')+'"',readTime(line)/1000+1);keep()}};
    return ex=exchange?.(opts)||createExchange({...opts,ask:async()=>null});
  }
  function hearers(){
    if(!open())return [];
    return ['o','j'].map(w=>{const a=actors[w],p=PERSONAS[WHO[w]],dx=a.x-me.x,dz=a.z-me.z,d=Math.hypot(dx,dz)||1,f=(dx*me.fx+dz*me.fz)/d;
      // at the rocks the question hangs in the air for anybody standing by
      const feet=Math.max(0,d-BODIES)/FOOT;
      return {id:p.id,name:p.name,short:p.short,aliases:p.aliases,dist:run.k===ASK&&d<6?Math.min(feet,4.9):feet,facing:f>0.5?f:0,talk:p.talk,persona:p}}).filter(p=>p.dist<=5);
  }
  function hear(words){
    const list=hearers();if(!list.length)return;
    if(run.k===ASK){if(/\b\w+\b.*\b\w+\b/.test(words))answer(judge(words));return}
    talk().hear(words,list);
  }
  // the talk button says whichever of the choices is showing; they come round in turn, so any of them can be picked
  const offered=()=>CHOICES[Math.floor(clock/CHOICE_EVERY)%CHOICES.length];
  function aim(){
    aimed=null;label='';if(!open())return;
    let best=0.7;
    for(const w of ['o','j']){const a=actors[w],dx=a.x-me.x,dz=a.z-me.z,d=Math.hypot(dx,dz);if(d>TALK)continue;const f=d<0.7?1:(dx*me.fx+dz*me.fz)/d;if(f>best){best=f;aimed=w}}
    if(aimed&&run.k===ASK&&run.answer!=='right')label='"'+offered()+'"';
  }
  function press(){
    if(run.k===ASK){const c=offered();say('You: "'+c+'"',3);answer(judge(c));return}
    const id=WHO[aimed],p=PERSONAS[id],pick=suggest(p,mem[id],rng),q=pick[Math.min(pick.length-1,Math.floor(rng()*pick.length))];if(!q)return;
    say('You: "'+q.label+'"',3);talk().hear(q.label,[{id,name:p.name,short:p.short,aliases:p.aliases,dist:0,facing:1,talk:p.talk,persona:p}]);
  }

  /* ---------- every frame ---------- */
  const snap=()=>({op:'state',n:run.n,k:run.k,bt:+run.bt.toFixed(2),s:+run.s.toFixed(2),h:run.home?1:0});
  const due=()=>{const day=Math.floor(sky.t),f=sky.t-day;return rec.day===undefined&&day>=FIRST_DAY&&day>done&&f>=WINDOW[0]&&f<WINDOW[1]};
  const api={
    update(dt,at_,state,{watching:w=false,aloft=false}={}){
      if(gone)return;me=at_;sky=state;watching=w;used=false;clock+=dt;
      if(!off&&onVoice&&!w)off=onVoice({near:hearers,hear,saying:()=>run?.line?[run.line]:[]})||null;
      crawl(dt,sky.tide||0);
      if(!run){
        aimed=null;label='';
        if(!w&&!aloft&&due()&&reach()<REACH){begin(Math.floor(sky.t));send({op:'start',n:run.n})}
        return;
      }
      script(dt);place(dt);
      if(ex?.busy){const m=mid();if(Math.hypot(me.x-m.x,me.z-m.z)>5){ex.cancel()}}
      if(!w&&!aloft)aim();else{aimed=null;label=''}
      if(aimed&&at_.press){used=true;press()}
      if(!w&&(run.sync-=dt)<=0){run.sync=TELL;send(snap())}
      // gone: back up the path to the avenue, or left far behind
      if(run.home){const m=mid();if(run.s<=0||run.s<LENGTH-60&&Math.hypot(me.x-m.x,me.z-m.z)>70)end()}
    },
    // another's word, through the host
    recv(m){
      if(gone||!m||!Number.isInteger(m.n)||!sky)return;
      if(m.op==='start'){if(!run&&m.n>done){begin(m.n);run.sync=TELL}return}
      if(m.op==='state'){
        // the host's first word of a walk just begun says nothing yet of where they are
        if(m.fresh){if(!run&&m.n>done)begin(m.n);return}
        if(!Number.isInteger(m.k)||m.k<0||m.k>BEATS.length||!Number.isFinite(m.s)||!Number.isFinite(m.bt))return;
        if(!run){if(m.n<=done)return;begin(m.n,m.s)}
        if(run.n!==m.n)return;
        if(m.k!==run.k){if(m.k===YES&&run.k===ASK)run.answer='right';go(m.k);run.bt=m.bt}
        if(Math.abs(m.s-run.s)>1.5)run.s=Math.max(0,Math.min(LENGTH,m.s));
        run.home=!!m.h;return;
      }
      if(m.op==='answer'&&run&&run.n===m.n&&(m.a==='right'||m.a==='wrong'))answer(m.a,true);
    },
    get aimed(){return !!aimed},
    get used(){return used},
    get label(){return label},
    // while their talk is being heard, passers-by keep their remarks to themselves
    get speaking(){return !!run&&run.k<BEATS.length&&close()},
    get state(){return run?{n:run.n,k:run.k,s:run.s,home:run.home,arrived:run.arrived,answer:run.answer,moving:run.moving,waiting:run.wait>0}:null},
    get record(){return rec},
    actors,hear,hearers,length:LENGTH,sand:SAND,
    dispose(){if(gone)return;end();gone=true;try{off?.()}catch(e){console.warn(e)}off=null;for(const c of crabs)c.remove()},
  };
  return api;
}
