// The rules of Aritor's jobs (docs/aritor.md "Jobs"): the saved state, taking and giving up, what a step wants, and what counts as doing it.
// Pure: no THREE, no page, no clock of its own. A job is data (a descriptor in ready/ or quests/, or one made by the AI or the storyteller):
//   {id,title,tier,giver,paper,steps:[step],folk?:{key:{name,role,kind,at,off}},rewards?,made?}
//   step: {kind,text,who?,at?,from?,thing?,say?,wait?,fail?,lang?,hours?,quarter?,skill?,dc?,key?,newDay?,back?,each?:[part],inOrder?,tag?,ways?}
//   ways: {name:{say}}: another way past the whole step, by what somebody met in the street can tell (engine.js lead)
//   from: carry: press there to take it up (a check is made then), then press at "at" to set it down. inOrder: one part of "each" at a time.
//   tag: names a step for what it changes in the city (places-state.js)
//   kind: talk, ask, give (press on a person), find (press on a thing), check (a skill check, on a person or a thing), reach (walk there),
//         hour (be there at the hour), hear (hear that piece of gossip, by key)
export const SAVE_KEY='ariJobs';
export const TIERS=['Dirt','Copper','Silver','Gold'];
export const KINDS=['talk','ask','give','find','reach','hour','check','hear'];
export const PRESSED=['talk','ask','give','find','check'];
// what each tier pays: setil, and skill XP
export const PAY={Dirt:{setil:16,xp:8},Copper:{setil:32,xp:16},Silver:{setil:60,xp:30},Gold:{setil:104,xp:50}};
export const MAX_AI=3;
// on top of a tier's setil, what the walking may add at most (pay.js)
export const MOST_EXTRA=80;
// a passed check's XP, banked until the job is done; a failed lift may be tried again this many ms later, any other check the next city day
export const CHECK_XP=4,LIFT_WAIT=60000,MOST_TRIED=60;

export const own=(o,k)=>!!o&&Object.prototype.hasOwnProperty.call(o,k);
const obj=v=>!!v&&typeof v==='object'&&!Array.isArray(v);
const int=(v,max=1e9)=>Number.isFinite(v)?Math.max(0,Math.min(max,Math.floor(v))):0;

export const parts=step=>step.each?step.each.map((e,i)=>({...step,each:undefined,...e,key:String(i)})):[{...step,key:'0'}];
export const rewardOf=job=>({...PAY[TIERS.includes(job.tier)?job.tier:'Dirt'],skill:job.rewards?.skill||'persuasion',...(job.rewards?.good?{good:job.rewards.good}:{})});

export const newState=()=>({v:1,active:{},done:{},ai:[],day:-1,tried:{}});
// a save is untrusted. clean(job,{kept}) checks a made job again (kept: it is under way); defs(id) is a ready-made one
export function cleanState(saved,defs,clean=()=>null){
  const s=newState();if(!obj(saved)||saved.v!==1)return s;
  s.day=Number.isInteger(saved.day)?saved.day:-1;
  for(const a of Array.isArray(saved.ai)?saved.ai.slice(0,8):[]){const job=clean(a?.job,{kept:own(saved.active,a?.job?.id)});if(job)s.ai.push({job,day:int(a.day),posted:int(a.posted)})}
  const find=id=>defs(id)||s.ai.find(a=>a.job.id===id)?.job||null;
  if(obj(saved.done))for(const [id,d] of Object.entries(saved.done).slice(-300))if(/^[\w-]{1,48}$/.test(id))s.done[id]=obj(d)?{day:int(d.day),title:String(d.title||'').slice(0,60)}:{day:int(d),title:''};
  if(obj(saved.active))for(const [id,p] of Object.entries(saved.active)){
    const job=find(id);if(!job||!obj(p))continue;
    const k={};if(obj(p.k))for(const key of Object.keys(p.k).slice(0,12))k[key]=1;
    const tries={};if(obj(p.tries))for(const [key,n] of Object.entries(p.tries).slice(0,12))tries[key]=int(n,20);
    // XP banked: never more of a skill than the job's own checks can give
    const most={},bank={};for(const q of job.steps.flatMap(parts))if(q.kind==='check')most[q.skill]=(most[q.skill]||0)+CHECK_XP;
    if(obj(p.bank))for(const skill of Object.keys(most))if(own(p.bank,skill)&&int(p.bank[skill]))bank[skill]=int(p.bank[skill],most[skill]);
    const base=rewardOf(job).setil,pay=Number.isFinite(p.pay)?Math.max(base,int(p.pay,base+MOST_EXTRA)):0;
    s.active[id]={i:int(p.i,job.steps.length-1),k,tries,last:Number.isInteger(p.last)?p.last:-1,...(typeof p.held==='string'&&p.held.length<4?{held:p.held}:{}),
      ...(pay?{pay}:{}),...(Object.keys(bank).length?{bank}:{})};
  }
  if(obj(saved.tried))for(const [key,t] of Object.entries(saved.tried).slice(-MOST_TRIED))if(/^[\w-]{1,48}:\d{1,2}:\d{1,2}$/.test(key)&&obj(t))
    s.tried[key]=Number.isFinite(t.at)?{at:int(t.at,1e14)}:{day:int(t.day),turns:int(t.turns)};
  return s;
}
export const take=(s,job)=>{if(!job||s.active[job.id]||s.done[job.id])return false;s.active[job.id]={i:0,k:{},tries:{},last:-1};return true};
export const giveUp=(s,id)=>{if(!s.active[id])return false;delete s.active[id];return true};
export const stepOf=(s,job)=>s.active[job.id]?job.steps[s.active[job.id].i]:null;
// the parts of the current step still to do
export const open=(s,job)=>{const p=s.active[job.id];if(!p)return [];const l=parts(job.steps[p.i]).filter(q=>!p.k[q.key]);return job.steps[p.i].inOrder?l.slice(0,1):l};

// is it the right moment for this part? '' when it is, else why not
export function barred(s,job,part,clock){
  if(part.hours&&!part.hours.includes(clock.hour))return 'hour';
  if(part.quarter!==undefined&&clock.quarter!==part.quarter)return 'quarter';
  if(part.newDay&&s.active[job.id]?.last===clock.day)return 'day';
  return '';
}
// a failed check is remembered by job, step and part, so giving up and taking it again brings no fresh try
export const tryKey=(s,job,part)=>job.id+':'+s.active[job.id].i+':'+part.key;
// how long a failed check still has to wait: 0 when it may be tried. A lift waits a minute (answered in seconds); anything else waits for
// another city day, or a turn of the dial (answered as 1)
export function waiting(s,key,clock,now){
  const t=own(s.tried,key)?s.tried[key]:null;if(!t)return 0;
  if(t.at!==undefined){const gone=now-t.at;return gone>=0&&gone<LIFT_WAIT?Math.ceil((LIFT_WAIT-gone)/1000):0}
  return t.day===clock.day&&t.turns===(clock.turns|0)?1:0;
}
export function failed(s,key,lift,clock,now){
  for(const [k,t] of Object.entries(s.tried))if(t.at!==undefined?now-t.at>=LIFT_WAIT:t.day<clock.day)delete s.tried[k];
  delete s.tried[key];s.tried[key]=lift?{at:now}:{day:clock.day,turns:clock.turns|0};
  for(const k of Object.keys(s.tried).slice(0,-MOST_TRIED))delete s.tried[k];
}
// the d20 check: rank and every earlier try help, so nobody stays stuck
export function check(rng,part,rank,tries){
  const roll=1+Math.floor(rng()*20),total=roll+rank+tries*2,dc=part.dc||10;
  return {roll,total,dc,ok:roll===20||total>=dc};
}
// a part is done: {step (this step is), job (the whole job is)}
export function complete(s,job,part,clock){
  const p=s.active[job.id];if(!p||p.k[part.key])return {step:false,job:false};
  p.k[part.key]=1;p.last=clock.day;delete p.held;
  if(parts(job.steps[p.i]).some(q=>!p.k[q.key]))return {step:false,job:false};
  p.i++;p.k={};p.tries={};delete p.held;
  if(p.i<job.steps.length)return {step:true,job:false};
  delete s.active[job.id];s.done[job.id]={day:int(clock.day),title:job.title};
  return {step:true,job:true};
}
// a deadline: the current step says {until:{hour,back,say}}; at that hour what was gathered for it is lost and the job goes back
export function expire(s,job,clock){
  const p=s.active[job.id],u=p&&job.steps[p.i]?.until;
  if(!u||clock.hour!==u.hour||p.i<=u.back&&!Object.keys(p.k).length)return '';
  p.i=u.back;p.k={};p.tries={};delete p.held;
  return u.say||'It is too late for that today.';
}
