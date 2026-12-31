// The jobs at work in a visit: the people and things a taken job needs, the press that talks to them or picks them up, the steps that happen by
// walking there, the hour or a piece of gossip, and the pay. The rules are rules.js. No THREE and no page: node plays every job headless.
//   createJobs({P,life,book,stage,saved,save,say,snd,trade,skills,clock,tongues,deed,rng,now,start}) ->
//     {update(dt,me,ctx),hear(key),lead(name),take(id),giveUp(id),offers(),job(id),targets(),addMade(job,intro),payOf(job),waitsFor(quarter),
//      state,aimed,used,carrying}
//   clock() -> {hour,day,quarter,turns (the dial's count)}    now() -> ms, for a lift's minute    start: the job board, where pay is reckoned from    trade() and skills() -> the market's (they may not be there yet)    stage: events/stage.js, or null
//   award(job) -> the name of a made thing given with its pay (../items/), or ''
//   me: {x,y,z,fx,fz,press}   ctx: {busy (the press is wanted by something else),aloft}
import {cleanState,open,stepOf,barred,check,complete,expire,take,giveUp,rewardOf,parts,tryKey,waiting,failed,PRESSED,TIERS,CHECK_XP} from './rules.js';
import {travelMinutes,payFor} from './pay.js';
import {jobDef,JOBS} from './index.js';
import {cleanJob} from './made.js';
import {createPlaces} from './places.js';
import {hashStr} from '../../lib/rng.js';

const SEE=70,REACH=2.7,STALL=3.4,THING=2.3;
const WHY={hour:'This is not the hour for it.',quarter:'Not yet. This waits for Wedan, the fourth quarter. Turn the Tryst dial on the beach on past night to get there.',day:'You have done that for today. Come back another day.'};
const secs=t=>Math.max(3.5,Math.min(11,2.4+t.length*0.06));

export function createJobs({P,life,book,stage=null,saved=null,save=()=>{},say=()=>{},snd=()=>{},trade=()=>null,skills=()=>null,clock,tongues=null,deed=()=>{},award=()=>'',rng=Math.random,now=()=>Date.now(),start=null}){
  
  const places=createPlaces(P,book),S=cleanState(saved,jobDef,cleanJob);
  const job=id=>jobDef(id)||S.ai.find(a=>a.job.id===id)?.job||null;
  const bodies=new Map(),things=new Map();
  let aimed=null,used=false,time=0,look=0,dirty=false;
  const persist=()=>{dirty=false;save(JSON.parse(JSON.stringify(S)))};
  const tell=(text,s)=>{if(text)say(text,s??secs(text))};

  /* ---------- who and where ---------- */
  const folkOf=(j,who)=>who?.startsWith('f:')?j.folk?.[who.slice(2)]:null;
  const nameOf=(j,who)=>folkOf(j,who)?.name||book.people[who]?.name||'';
  function where(j,part){
    if(part.who){
      const f=folkOf(j,part.who);
      if(f){const p=places.at(f.at,f.off);return {...p,who:part.who}}
      const p=book.people[part.who];if(p)return {x:p.x,z:p.z,y:places.floor(p.x,p.z),who:part.who};
    }
    return places.at(part.from&&!held(j,part)?part.from:part.at||'square',part.off);
  }
  const held=(j,part)=>S.active[j.id]?.held===part.key;
  // every part of a taken job that is wanted now
  function targets(){
    const out=[];
    for(const id in S.active){const j=job(id);if(j)for(const part of open(S,j))if(part.who||part.at)out.push({job:j,part,at:where(j,part)})}
    return out;
  }

  /* ---------- the pay ---------- */
  // where a job's steps take one, in the order written
  const route=j=>j.steps.flatMap(parts).flatMap(part=>{
    if(part.who)return [where(j,part)];
    return [part.from,part.at].filter(Boolean).map(name=>places.at(name,part.off));
  });
  const estimates=new WeakMap();
  function estimate(j){
    let n=estimates.get(j);
    if(n===undefined)estimates.set(j,n=payFor(j,travelMinutes(route(j),{start:start||P.place('square'),stop:places.stopOf,stage:places.stage})));
    return n;
  }
  // what is promised: fixed when the job was taken
  const payOf=j=>S.active[j.id]?.pay||estimate(j);
  // (a save cannot promise more than the city would)
  for(const id in S.active){const j=job(id);if(j)S.active[id].pay=Math.min(S.active[id].pay||Infinity,estimate(j))}

  /* ---------- bodies and things ---------- */
  const bodyId=(j,who)=>who.startsWith('f:')?'job:'+j.id+':'+who.slice(2):'job:'+who;
  const near=(x,z,r)=>life?.near(x,z,r)||[];
  function dress(me,list){
    const wanted=new Set(),kept=new Set();
    for(const t of list){
      if(Math.hypot(t.at.x-me.x,t.at.z-me.z)>SEE)continue;
      const {job:j,part,at}=t;
      if(part.who){
        const id=bodyId(j,part.who),f=folkOf(j,part.who);
        // the one who is always there is not drawn twice
        if(!f&&near(at.x,at.z,1.6).some(o=>o.person===part.who&&!o.id.startsWith('job:')))continue;
        wanted.add(id);
        if(!bodies.has(id)&&life){
          const p=book.people[part.who],seed=(hashStr(id)%997)/997;
          bodies.set(id,life.actor({id,kind:f?.kind||KIND_OF[p?.kind]||'townsman',seed,x:at.x,z:at.z,yaw:seed*6.28,person:f?undefined:part.who}));
        }
      }else if(part.thing&&stage&&(!part.from||held(j,part))){
        const key=j.id+':'+S.active[j.id].i+':'+part.key;kept.add(key);
        if(!things.has(key)){
          const [kind,color]=String(part.thing).split(':'),o=kind==='light'?stage.light(color):stage.prop(kind);
          things.set(key,o);
        }
        const o=things.get(key),kind=String(part.thing).split(':')[0];
        Object.assign(o,{x:at.x,z:at.z,y:at.y+(kind==='light'?0.7:kind==='coin'||kind==='purse'?0.08:kind==='ball'?0.17:0)});
      }
    }
    for(const [id,a] of bodies)if(!wanted.has(id)){a.remove();bodies.delete(id)}
    for(const [key,o] of things)if(!kept.has(key)){o.remove();things.delete(key)}
  }

  /* ---------- doing a part ---------- */
  function speak(j,part,line,after=''){
    if(!line)return;
    const name=part.who?nameOf(j,part.who):'';
    let text=line,note='';
    if(part.lang&&tongues){const r=tongues.read(line,part.lang);text=r.line;note=r.note?' ('+r.note+')':''}
    text=(name?name+': "'+text.replace(/"/g,'\'')+'"'+note:text+note)+after;
    tell(text);
  }
  // p: the job's state as it was: the setil promised and the XP its checks banked
  function pay(j,p){
    const r=rewardOf(j),T=trade(),K=skills(),setil=p?.pay||estimate(j),xp={...p?.bank};
    xp[r.skill]=(xp[r.skill]||0)+r.xp;
    T?.earn(setil);for(const [skill,n] of Object.entries(xp))K?.earn(skill,n);
    const also=Object.entries(xp).filter(([s])=>s!==r.skill).map(([s,n])=>', '+n+' '+s+' experience').join('');
    const got=r.good&&T?.gift(r.good),thing=r.good?'':award(j);
    tell('Job done: '+j.title+'. '+setil+' setil, '+xp[r.skill]+' '+r.skill+' experience'+also+(got?', and a measure of '+r.good:'')+'.'+(thing?' And this, for your trouble: '+thing+'.':''),thing?9:7);snd('levelUp');
    const who=j.giver.startsWith('f:')?'':j.giver;
    deed({kind:'help',to:who,text:'{name} saw a job through: '+j.title,witnesses:who?[who]:[]});
  }
  function finish(j,part){
    const c=clock(),p=S.active[j.id],r=complete(S,j,part,c);
    if(r.job)pay(j,p);else if(r.step)snd('voxelLeaf');else snd('key');
    persist();look=0;return r;
  }
  function attempt(t){
    const {job:j,part,at}=t,c=clock(),why=barred(S,j,part,c),lift=!!part.from&&!held(j,part);
    if(part.who){const f=bodies.get(bodyId(j,part.who));if(f){f.yaw=Math.atan2(f.x-lastMe.x,f.z-lastMe.z);f.clip='talk'}}
    if(why){tell((why==='day'?'':part.wait)||WHY[why]);return}
    if(part.kind==='check'&&(!part.from||lift)){
      const p=S.active[j.id],key=tryKey(S,j,part),left=waiting(S,key,c,now());
      if(left){tell(lift?'Get your breath back first: '+left+' more second'+(left>1?'s.':'.'):'You have had your try at this today. Come back tomorrow.');return}
      const res=check(rng,part,skills()?.rank(part.skill)||0,p.tries[part.key]|0);
      if(!res.ok){p.tries[part.key]=(p.tries[part.key]|0)+1;failed(S,key,lift,c,now());snd('seal');speak(j,part,(part.fail||'Not this time.'),lift?' (Try again in a minute.)':' (Try again tomorrow.)');persist();return}
      (p.bank||={})[part.skill]=(p.bank[part.skill]||0)+CHECK_XP;
    }
    if(lift){S.active[j.id].held=part.key;tell(part.lift||'You take it up.');snd('voxelLeaf');persist();look=0;return}
    speak(j,part,part.say);finish(j,part);
  }

  /* ---------- the press ---------- */
  function aim(me,list){
    let best=null,score=-1e9;
    const facing=(x,z,d)=>d<0.8?1:((x-me.x)*me.fx+(z-me.z)*me.fz)/d;
    const around=near(me.x,me.z,STALL),inside=P.storeAt?.(me.x,me.z)||null;
    for(const t of list){
      const {job:j,part,at}=t;
      if(!(PRESSED.includes(part.kind)||part.kind==='hear'&&part.who))continue;
      if(part.who){
        const id=bodyId(j,part.who),f=!!folkOf(j,part.who);
        for(const o of around){
          if(o.busy||o.id!==id&&(f||o.person!==part.who))continue;
          const d=Math.hypot(o.x-me.x,o.z-me.z),s=facing(o.x,o.z,d);
          if(d>(book.people[part.who]?.kind==='stall'?STALL:REACH)||s<0.55||(P.storeAt?.(o.x,o.z)||null)!==inside)continue;
          if(s-d*0.1>score){score=s-d*0.1;best={...t,life:o.id}}
        }
      }else{
        // near enough to where one stands, and looking where one looks
        const d=Math.hypot(at.x-me.x,at.z-me.z),lx=(at.lx??at.x)-me.x,lz=(at.lz??at.z)-me.z,ld=Math.hypot(lx,lz),s=ld<0.8?1:(lx*me.fx+lz*me.fz)/ld;
        if(d>(at.r||THING)||s<0.3||Math.abs((me.y??at.y)-at.y)>2.5)continue;
        if(s-d*0.1>score){score=s-d*0.1;best=t}
      }
    }
    return best;
  }
  const lastMe={x:0,z:0},stood=new Set();
  function update(dt,me,{busy=false,aloft=false}={}){
    used=false;time+=dt;lastMe.x=me.x;lastMe.z=me.z;
    const c=clock();
    for(const id in S.active){const j=job(id);if(!j)continue;const lost=expire(S,j,c);if(lost){tell(lost);snd('seal');persist()}}
    let list=targets();
    if((look-=dt)<=0){look=0.2;dress(me,list)}
    if(!aloft){
      // what happens by being there
      for(const t of list){
        const {job:j,part,at}=t;
        if(part.kind!=='reach'&&part.kind!=='hour'||!open(S,j).some(q=>q.key===part.key&&q.kind===part.kind&&q.at===part.at))continue;
        const key=tryKey(S,j,part),r=part.r||at.r||5,d=Math.hypot(at.x-me.x,at.z-me.z);
        if(part.at&&(d>r||Math.abs((me.y??at.y)-at.y)>4)){if(d>r+3)stood.delete(key);continue}
        // why nothing happens is said once, on getting there
        const why=barred(S,j,part,c);
        if(why){if(part.at&&!stood.has(key)){stood.add(key);tell((why==='day'?'':part.wait)||WHY[why])}continue}
        speak(j,part,part.say);finish(j,part);
      }
      list=targets();
    }
    aimed=!aloft&&!busy?aim(me,list):null;
    if(me.press&&aimed){
      used=true;if(aimed.life)life?.attend?.(aimed.life,me.x,me.z,5);
      attempt(aimed);look=0;aimed=null;
    }
  }
  // a piece of gossip the player has heard (people/society.js)
  function hear(key){
    for(const id of Object.keys(S.active)){const j=job(id);if(!j)continue;
      for(const part of open(S,j))if(part.kind==='hear'&&part.what===key){tell(part.say);finish(j,part)}}
  }
  // somebody of the street (events/) told the player what a step may do without its parts: {ways:{name:{say}}} on the step. The step is done, and
  // what they have to say comes back ('' when nobody needs it)
  function lead(name){
    for(const id of Object.keys(S.active)){
      const j=job(id),step=j&&stepOf(S,j),way=step?.ways?.[name];if(!way)continue;
      const at=S.active[id].i;for(let k=0;k<12&&S.active[id]?.i===at;k++){const [part]=open(S,j);if(!part)break;const last=parts(step).filter(q=>!S.active[id].k[q.key]).length<2;if(last)finish(j,part);else complete(S,j,part,clock())}
      return way.say;
    }
    return '';
  }
  function accept(id){
    const j=job(id);if(!take(S,j))return false;
    S.active[id].pay=estimate(j);
    tell('Taken: '+j.title+'. '+j.steps[0].text+'.',6);snd('key');persist();look=0;return true;
  }
  function drop(id){
    const j=job(id);if(!giveUp(S,id))return false;
    tell('You give up on: '+(j?.title||id)+'.');persist();look=0;return true;
  }
  // the storyteller's: it takes the last tale's place, unless that one is still under way, and is taken at once
  // a tale told again is a new job, under an id of its own. intro() is said just before it is taken
  function addMade(j,intro){
    if(!j)return false;
    for(let n=2,id=j.id;S.done[j.id];n++)j={...j,id:id+'-'+n};
    if(S.active[j.id])return false;
    intro?.(j);
    S.ai=S.ai.filter(a=>!a.job.id.startsWith('tale-')||S.active[a.job.id]);
    if(!S.ai.some(a=>a.job.id===j.id))S.ai.push({job:j,day:clock().day,posted:clock().day});
    return accept(j.id);
  }
  // what the board has to show: what is taken, then the day's, then the side quests and the ready-made ones, finished ones left off
  function offers(){
    const day=clock().day;
    const made=S.ai.filter(a=>a.posted<=day).map(a=>a.job);
    const all=[...made,...[...JOBS].sort((a,b)=>TIERS.indexOf(a.tier)-TIERS.indexOf(b.tier))].filter(j=>!S.done[j.id]);
    return [...all.filter(j=>S.active[j.id]),...all.filter(j=>!S.active[j.id])];
  }
  // the quarter a taken job's open step waits for, when it is not this one (the dial goes there)
  function waitsFor(quarter){
    for(const id in S.active){const j=job(id);if(j)for(const part of open(S,j))if(part.quarter!==undefined&&part.quarter!==quarter)return part.quarter}
  }
  return {
    update,hear,lead,take:accept,giveUp:drop,addMade,offers,job,targets,payOf,waitsFor,state:S,persist,places,
    active:id=>!!S.active[id],
    get carrying(){for(const id in S.active){const j=job(id);if(j&&S.active[id].held!==undefined)return true}return false},
    get aimed(){return !!aimed},get used(){return used},
    label:()=>aimed?(aimed.part.kind==='find'?'look':aimed.part.who?'talk':'try'):'',
    dispose(){for(const a of bodies.values())a.remove();for(const o of things.values())o.remove();bodies.clear();things.clear();persist()},
  };
}
// the drawn kind of a person of the book
const KIND_OF={keeper:'keeper',stall:'vendor',guard:'guard',royal:'royal',child:'boy',carter:'carter',priest:'priest',scholar:'scholar',sercie:'sercie',worker:'townsman'};
