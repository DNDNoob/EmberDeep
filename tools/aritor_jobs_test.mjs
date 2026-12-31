// Aritor's jobs (src/aritor/jobs/), headless: every ready-made job and all six side quests played from start to end with the city's own people
// about, give up, save and load, the visit's board, bookstalls, storyteller and crowd, the party's shared list, the AI off and the AI giving
// garbage, a language learned.
//   node tools/aritor_jobs_test.mjs
import assert from 'node:assert/strict';
import * as THREE from 'three';
import {buildPlan,planQueries} from '../src/aritor/plan.js';
import {createLife} from '../src/aritor/life.js';
import {storeQueries} from '../src/aritor/stores.js';
import {cityBook} from '../src/aritor/people/book.js';
import {createSociety} from '../src/aritor/people/society.js';
import {createJobs} from '../src/aritor/jobs/engine.js';
import {JOBS,READY,QUESTS} from '../src/aritor/jobs/index.js';
import {TIERS,PAY,KINDS,SAVE_KEY,MOST_EXTRA,cleanState,parts,tryKey,waiting} from '../src/aritor/jobs/rules.js';
import {travelMinutes,payFor,PER_MINUTE,WALK,DETOUR,FERRY_SECONDS} from '../src/aritor/jobs/pay.js';
import {nextHour,skyAtTime,HOUR} from '../src/aritor/hours.js';
import {dateOf,dayNumber} from '../src/aritor/agravosk-system.js';
import spill from '../src/aritor/events/spill.js';
import {jobDef} from '../src/aritor/jobs/index.js';
import {cleanJob,makeTrouble,TROUBLES,newDay,ripen,jobFrom,fair} from '../src/aritor/jobs/made.js';
import {makeTale,IDEAS,THEMES} from '../src/aritor/jobs/story.js';
import {createTongues} from '../src/aritor/jobs/tongues.js';
import {createVisit,loadFolk,jobBoard,tellerSpot} from '../src/aritor/jobs/visit.js';
import {jobEntries} from '../src/aritor/jobs/journal.js';
import {SPOTS,HYMN} from '../src/aritor/jobs/spots.js';
import {questPlaces} from '../src/aritor/quest-places.js';
import {placeState,showPlaces,merge,blank,changed,cleanPlaces,COVERS,STALKS} from '../src/aritor/jobs/places-state.js';
import {layout,hitPanel,paperAt,SLOTS,BOARD_PX,EYE} from '../src/aritor/jobs/board.js';
import {MADE_KEY} from '../src/aritor/people/made.js';
import {journalData} from '../src/journal/data.js';
import {createSkills,SKILLS} from '../src/aritor/skills.js';
import {HAND} from '../src/aritor/people/book.js';
import {mulberry32} from '../src/lib/rng.js';

const P=planQueries(await buildPlan(7));if(!P.storeAt)storeQueries(P);
const mat=()=>new THREE.MeshBasicMaterial(),life=createLife({P,materials:{rigged:()=>({mat:mat(),shadow:mat()})},quality:'medium'});await life.warm(async()=>{});
const book=cityBook(P),DT=1/15;
const START={hour:6,day:17,quarter:0,year:3853};

function world({saved=null,clock={...START},seed=1}={}){
  // (a clock of its own for every one)
  clock={...clock};
  const w={clock,now:1e6,lines:[],paid:0,goods:[],awards:[],saves:[],xp:{},deeds:[]};
  const skills=createSkills();
  w.skills=skills;
  w.jobs=createJobs({P,life,book,saved,save:v=>w.saves.push(v),say:t=>w.lines.push(t),clock:()=>w.clock,rng:mulberry32(seed),now:()=>w.now,start:jobBoard(P),
    trade:()=>({earn:n=>{w.paid+=n},gift:id=>{w.goods.push(id);return true}}),skills:()=>skills,deed:d=>w.deeds.push(d),
    tongues:createTongues({}),award:j=>{w.awards.push(j.id);return 'an old brass cup'}});
  return w;
}
// somewhere to stand by (x,z) from which it can be pressed: clear footing, under the same roof
function standBy(w,at,reach){
  const inside=P.storeAt?.(at.x,at.z)||null;
  const tx=at.lx??at.x,tz=at.lz??at.z;
  for(const d of [0,1.2,0.9,1.6,2,2.4])for(let i=0;i<16;i++){
    const a=i/16*Math.PI*2,x=at.x+Math.sin(a)*d,z=at.z+Math.cos(a)*d,y=at.fixed??w.jobs.places.floor(x,z);
    if(d>reach||(P.storeAt?.(x,z)||null)!==inside||(d>0||at.lx===undefined)&&w.jobs.places.blocked(x,z,0.25,at.fixed===undefined?undefined:y)||d===0&&at.lx===undefined)continue;
    const l=Math.hypot(tx-x,tz-z)||1;return {x,z,y,fx:(tx-x)/l,fz:(tz-z)/l};
  }
  return null;
}
const frame=(w,me,press=false)=>w.jobs.update(0.25,{...me,press});
const FAR={x:9000,z:9000,y:0,fx:0,fz:1};
// let a failed check's wait go by: a minute for a lift, else another city day
function rest(w,id){
  const j=w.jobs.job(id),[part]=j&&w.jobs.active(id)?w.jobs.targets().filter(t=>t.job.id===id).map(t=>t.part):[];if(!part)return;
  const left=waiting(w.jobs.state,tryKey(w.jobs.state,j,part),w.clock,w.now);
  if(left){if(part.from)w.now+=left*1000;else w.clock.day++}
}
// do the parts of a taken job until it is done
function play(w,id){
  const j=w.jobs.job(id);
  for(let n=0;w.jobs.active(id);n++){
    assert.ok(n<200,id+' never ends at step '+w.jobs.state.active[id].i);
    const step=j.steps[w.jobs.state.active[id].i],p=w.jobs.state.active[id],part=parts(step).find(q=>!p.k[q.key]);
    if(part.hours&&!part.hours.includes(w.clock.hour))w.clock.hour=part.hours[0];
    if(part.quarter!==undefined)w.clock.quarter=part.quarter;
    if(part.newDay&&p.last===w.clock.day)w.clock.day++;
    if(part.kind==='hear'){w.jobs.hear(part.what);continue}
    const t=w.jobs.targets().find(t=>t.job.id===id&&t.part.key===part.key);
    if(!t){assert.ok(part.kind==='hour'&&!part.at,id+': a '+part.kind+' step with nowhere to do it');frame(w,FAR);continue}
    rest(w,id);
    const at=t.at;
    assert.ok(Number.isFinite(at.x+at.y+at.z),id+' '+part.text+': nowhere');
    if(part.kind==='reach'||part.kind==='hour'){frame(w,{x:at.x,z:at.z,y:at.y,fx:0,fz:1});continue}
    const reach=part.who?2.4:(at.r||2.3)-0.1,me=standBy(w,at,reach);
    assert.ok(me,id+': no footing by "'+part.text+'"');
    frame(w,me);frame(w,me,true);
    assert.ok(w.jobs.used,id+': the press did nothing at "'+part.text+'"');
  }
}

/* ---- the descriptors ---- */
{
  assert.ok(READY.length>=12,'at least twelve ready-made jobs');assert.equal(QUESTS.length,6);
  for(const t of TIERS)assert.ok(READY.filter(j=>j.tier===t).length>=2,'ready-made jobs of the tier '+t);
  assert.equal(new Set(JOBS.map(j=>j.id)).size,JOBS.length);
  const people=new Set(HAND.map(h=>h.id));
  for(const j of JOBS){
    assert.ok(j.title&&j.paper&&TIERS.includes(j.tier)&&j.steps.length>=2,j.id);
    const known=w=>w.startsWith('f:')?!!j.folk?.[w.slice(2)]:people.has(w)&&!!book.people[w];
    assert.ok(known(j.giver),j.id+': giver '+j.giver);assert.ok(SKILLS[j.rewards.skill],j.id+': skill');
    for(const s of j.steps){assert.ok(KINDS.includes(s.kind)&&s.text,j.id);for(const p of parts(s)){if(p.who)assert.ok(known(p.who),j.id+': '+p.who);if(p.kind==='check')assert.ok(SKILLS[p.skill],j.id+': '+p.skill)}}
    assert.ok(fair(j.title+' '+j.paper),j.id);
  }
  // every place the side quests name is in the city's own table, and the windows' lines are the ones cut under them
  {const Q=questPlaces(P),said=jobDef('windows').steps[1].each;assert.equal(said.length,7);
    for(const [i,g] of HYMN.entries()){const w=Q.windows.find(w=>w.god===g),s=SPOTS.windows(P,i);assert.ok(w&&s&&Math.hypot(s.lx-w.x,s.lz-w.z)<0.01&&said[i].say===w.line,g)}
    assert.equal(Q.faddras.length,STALKS);assert.equal(Q.blossoms.covers.length,COVERS);
    assert.ok(SPOTS.roof(P,'scope')&&SPOTS.roof(P,'desk')&&SPOTS.island(P,'heap')&&SPOTS.island(P,'young')&&SPOTS.basket(P,17))}
}

/* ---- every job, start to end ---- */
for(const j of JOBS){
  const w=world({seed:j.id.length});
  const shown=w.jobs.payOf(j);
  assert.ok(w.jobs.take(j.id),j.id);assert.ok(!w.jobs.take(j.id),'not twice');
  assert.equal(w.jobs.state.active[j.id].pay,shown,'fixed when taken');
  assert.ok(shown>=PAY[j.tier].setil&&shown<=PAY[j.tier].setil+MOST_EXTRA,j.id+' '+shown);
  assert.ok(jobEntries(w.saves.at(-1)).open[0].description.endsWith('Pays '+shown+' setil.'),'the journal says the same');
  play(w,j.id);
  assert.ok(w.jobs.state.done[j.id],j.id+' done');assert.equal(w.paid,shown,j.id+' pay');
  assert.ok(!w.jobs.offers().some(q=>q.id===j.id),'off the board');
  if(j.rewards.good)assert.ok(w.goods.includes(j.rewards.good));
  // a made thing goes with the pay, once and by name, unless the pay is goods already
  if(j.rewards.good)assert.ok(w.awards.length<=1);else{assert.deepEqual(w.awards,[j.id]);assert.ok(w.lines.some(t=>t.includes('And this, for your trouble: an old brass cup.')),j.id)}
}

/* ---- what a job changes at its place, from the save alone ---- */
{
  const Q=questPlaces(P),I=Q.island,plain=()=>Q.windows.every(w=>w.text===w.koshid)&&Q.faddras.every(f=>!f.gathered)&&Q.blossoms.covers.every(c=>c.want===null)&&I.state.load===1&&!I.state.roots&&!I.state.pods&&!I.state.young;
  const see=(w,koshid=false)=>showPlaces(Q,placeState(w.jobs.state,{day:w.clock.day,koshid}));
  see(world(),true);assert.ok(plain(),'nothing changes without a job, even for a reader of Koshid');
  // the windows: clear to a reader of Koshid who has the job
  {const w=world();w.jobs.take('windows');see(w,false);assert.ok(plain());see(w,true);assert.ok(Q.windows.every(q=>q.text===q.line));w.jobs.giveUp('windows');see(w,true);assert.ok(plain())}
  // press the next part of a job, wherever it is
  const next=(w,id)=>{rest(w,id);const t=w.jobs.targets().find(t=>t.job.id===id);const me=t.part.kind==='reach'?{x:t.at.x,z:t.at.z,y:t.at.y,fx:0,fz:1}:standBy(w,t.at,t.part.who?2.4:(t.at.r||2.3)-0.1);frame(w,me);frame(w,me,t.part.kind!=='reach');return t};
  const until=(w,id,tag)=>{const at=jobDef(id).steps.findIndex(s=>s.tag===tag);while(w.jobs.state.active[id].i<at)next(w,id)};
  {const w=world();w.jobs.take('roots');until(w,'roots','load');see(w);assert.ok(plain(),'still heaped');
    const loads=[];for(let n=0;n<6;n++){for(let k=0;!w.jobs.carrying&&k<9;k++)next(w,'roots');assert.ok(w.jobs.carrying,'a load in the arms');const again=world({saved:w.saves.at(-1)});assert.ok(again.jobs.carrying,'and still there after a load');next(w,'roots');assert.ok(!w.jobs.carrying);see(w);loads.push(I.baskets.filter(b=>b.moved).length)}
    assert.deepEqual(loads,[3,6,9,12,15,18]);
    for(let k=0;!I.state.roots&&k<9;k++){next(w,'roots');see(w)}assert.equal(I.state.roots,1);assert.equal(I.state.pods,0);next(w,'roots');next(w,'roots');see(w);assert.equal(I.state.pods,6);assert.equal(I.state.young,0,'not the same day');
    // another day: the young island is up, and crossing to it finishes the step
    w.clock.day++;see(w);assert.equal(I.state.young,1);
    const back=world({saved:w.saves.at(-1),clock:{...w.clock}});Q.reset();see(back);assert.ok(I.state.load===0&&I.state.young===1,'put back on load');
    play(w,'roots');see(w);assert.equal(I.state.pods,6,'a finished island stays');see(world());assert.ok(plain())}
  {const w=world();w.jobs.take('sparks');see(w);assert.ok(plain());
    next(w,'sparks');next(w,'sparks');see(w);assert.equal(Q.faddras.filter(f=>f.gathered).length,1,'a stalk cut');assert.ok(Q.blossoms.covers.every(c=>c.want===0),'the beds are the crawler\'s to cover');
    until(w,'sparks','cover');next(w,'sparks');see(w);assert.equal(Q.blossoms.covers.filter(c=>c.want===1).length,1,'one by one');
    // the dark comes before the rest are covered
    w.clock.hour=3;frame(w,FAR);see(w);assert.ok(Q.faddras.every(f=>!f.gathered)&&Q.blossoms.covers.every(c=>c.want===0));
    w.jobs.giveUp('sparks');see(w);assert.ok(plain())}
  // a friend's work is seen while they are here
  {const w=world();w.jobs.take('sparks');next(w,'sparks');next(w,'sparks');const d=placeState(w.jobs.state);assert.ok(changed(d)&&!changed(blank()));
    const got=cleanPlaces(JSON.parse(JSON.stringify(d)));showPlaces(Q,merge(blank(),[got]));assert.equal(Q.faddras.filter(f=>f.gathered).length,1);showPlaces(Q,blank());assert.ok(plain());
    for(const bad of [null,7,{},{c:[1]}])assert.equal(cleanPlaces(bad),null);assert.ok(!changed(cleanPlaces({c:[9,'x',null,null,null,null],g:NaN,l:'0'})))}
  // Kalon: the glass, then the log, and only one rising a day
  {const w=world();w.clock.hour=0;w.jobs.take('kalon');next(w,'kalon');next(w,'kalon');next(w,'kalon');const i=w.jobs.state.active.kalon.i;next(w,'kalon');assert.equal(w.jobs.state.active.kalon.i,i,'not twice a day');w.clock.day++;next(w,'kalon');assert.equal(w.jobs.state.active.kalon.i,i+1)}
  Q.reset();
}

/* ---- give up, save and load ---- */
{
  const w=world();w.jobs.take('letter');w.jobs.take('parcel');
  assert.ok(w.jobs.giveUp('letter'));assert.ok(!w.jobs.giveUp('letter'));assert.ok(!w.jobs.active('letter'));assert.ok(w.jobs.take('letter'),'it can be taken again');
  const t=w.jobs.targets().find(t=>t.job.id==='parcel'),me=standBy(w,t.at,2.4);frame(w,me);frame(w,me,true);
  const at=w.jobs.state.active.parcel.i;assert.equal(at,1);
  const again=world({saved:w.saves.at(-1)});assert.equal(again.jobs.state.active.parcel.i,at);assert.ok(again.jobs.active('letter'));
  play(again,'parcel');
  const third=world({saved:again.saves.at(-1)});assert.ok(third.jobs.state.done.parcel&&!third.jobs.take('parcel'),'done stays done');
  // a save is untrusted
  for(const bad of [null,7,'x',{v:2},{v:1,active:{nope:{i:3}},done:[],ai:[{job:{id:'day-1-x',steps:'no'}}]},{v:1,active:{parcel:{i:99,k:{'0':1}}},ai:5}])
    {const s=cleanState(bad,jobDef,cleanJob);assert.ok(Object.keys(s.active).length<=1&&!s.ai.length)}
  // the journal
  const e=jobEntries(again.saves.at(-1));assert.ok(e.open.some(q=>q.name===jobDef('letter').title&&q.steps.length));assert.ok(e.done.some(q=>q.name===jobDef('parcel').title));
  const d=journalData(k=>k===SAVE_KEY?again.saves.at(-1):null);assert.ok(d.quests.open.length&&d.quests.done.length,'on the Quests tab');
}

/* ---- deadlines, hours, the dice ---- */
{
  const w=world();w.jobs.take('sparks');const j=jobDef('sparks'),timed=j.steps.findIndex(s=>s.until);
  assert.ok(timed>=0);w.jobs.state.active.sparks.i=timed;w.clock.hour=j.steps[timed].until.hour;frame(w,FAR);
  assert.equal(w.jobs.state.active.sparks.i,j.steps[timed].until.back,'lost to the dark');
}

/* ---- the AI off, and giving garbage ---- */
{
  const s={v:1,active:{},done:{},ai:[],day:-1},fresh=newDay(s,20,5);
  assert.equal(fresh.length,3);assert.equal(new Set(fresh.map(f=>f.kind)).size,3);
  assert.equal(newDay(s,20,5).length,0,'once a day');
  for(const kind of Object.keys(TROUBLES))for(let d=0;d<12;d++){const R=mulberry32(d),m=TROUBLES[kind].make(R);assert.ok(cleanJob({...m,id:'day-'+d+'-0-'+kind,tier:TROUBLES[kind].tier}),kind+' '+d)}
  for(let d=30;d<34;d++){
    const w=world();newDay(w.jobs.state,d,d);
    for(const e of w.jobs.state.ai){e.posted=0;const id=e.job.id;assert.ok(w.jobs.take(id));play(w,id)}
  }
  const garbage=[null,7,'text',{},{steps:'x'},{title:'T',hook:'H',steps:[]},{title:'Ezonai returns',hook:'The Bard',lead:'x',steps:[{kind:'talk',who:'dorit',text:'a',line:'b'},{kind:'talk',who:'dorit',text:'a',line:'b'}]},
    {title:'T',hook:'H',steps:[{kind:'talk',who:'nobody',text:'a'},{kind:'fly',at:'moon',text:'b'}]},
    {title:'x'.repeat(9999),hook:'<b>rain</b>',steps:[{kind:'talk',who:'__proto__',text:'a'}]}];
  for(const g of garbage){
    assert.equal(jobFrom(g,{id:'day-1-0-parcel',tier:'Dirt',skill:'perception'}),null,JSON.stringify(g)?.slice(0,80));
    const st={v:1,active:{},done:{},ai:[],day:-1},[f]=newDay(st,40,1),was=f.entry.job;
    assert.equal(await ripen(st,f,{ask:async()=>g,clock:START,names:id=>id}),false);assert.equal(f.entry.job,was,'the ready one stands');
    const t=await makeTale('a bell under the water',{ask:async()=>g});assert.ok(cleanJob(t.job),'a tale all the same');
  }
  await assert.doesNotReject(ripen({v:1,active:{},done:{},ai:[]},{kind:'debt',entry:{job:{id:'day-1'}}},{ask:async()=>{throw new Error('no')},clock:START,names:id=>id}));
  // a good answer is taken, with the game's own numbers
  const st={v:1,active:{},done:{},ai:[],day:-1},[f]=newDay(st,41,2);
  assert.ok(await ripen(st,f,{clock:START,names:id=>id,ask:async q=>{assert.equal(q.task,'ariJob');assert.ok(q.brief&&q.cast&&q.places&&q.trouble);
    return {title:'A net gone astray',hook:'Dorit has lost a net.',lead:'Dorit lost a net',steps:[{kind:'talk',who:'dorit',text:'Ask Dorit',line:'It was here.',dc:99},{kind:'find',at:'quay:1',text:'Search the quay',line:'Found it.'},{kind:'give',who:'dorit',text:'Take it back',line:'Thank you.'}],rewards:{setil:100000}}}}));
  assert.equal(f.entry.job.title,'A net gone astray');assert.equal(f.entry.job.rewards.setil,undefined);
  // the storyteller: every ready-made tale is a job that plays
  for(const [i,idea] of IDEAS.entries()){
    const t=await makeTale(idea);assert.equal(t.job.title,THEMES[i].title);
    const w=world();assert.ok(w.jobs.addMade(t.job));const owed=w.jobs.state.active[t.job.id].pay;assert.ok(owed>PAY.Silver.setil);play(w,t.job.id);assert.equal(w.paid,owed);
    // told again, it is a new job
    let said='';assert.ok(w.jobs.addMade(t.job,j=>{said=j.id}),'told again');assert.equal(said,t.job.id+'-2');assert.ok(w.jobs.active(said)&&cleanJob(w.jobs.job(said)));
    assert.ok(!w.jobs.addMade(t.job,()=>assert.fail('not while it is under way')));play(w,said);assert.ok(w.jobs.addMade(t.job));assert.ok(w.jobs.active(t.job.id+'-3'));
  }
}

/* ---- the day nobody signs: the dial goes to the quarter it waits for, and says so ---- */
{
  const w=world(),say=()=>w.lines.join(' ');
  assert.equal(w.jobs.waitsFor(1),undefined);
  w.jobs.take('nobody');assert.equal(w.jobs.waitsFor(1),undefined,'the first step waits for nothing');
  const t=w.jobs.targets()[0];frame(w,standBy(w,t.at,2.4));frame(w,standBy(w,t.at,2.4),true);
  assert.equal(w.jobs.waitsFor(1),3);assert.equal(w.jobs.waitsFor(3),undefined);
  assert.match(w.jobs.job('nobody').steps[1].text,/Tryst dial/);
  const at=w.jobs.targets()[0].at,me={x:at.x,z:at.z,y:at.y,fx:0,fz:1};
  w.lines.length=0;frame(w,me);frame(w,me);frame(w,me);assert.equal(w.lines.length,1,'told once');assert.match(say(),/Wedan.*Tryst dial/);
  frame(w,FAR);frame(w,me);assert.equal(w.lines.length,2,'and again on coming back');
  // the long leap goes to Wedan's first midday; nothing else changes, and never backward
  const from=116.745;let x=from;
  for(let i=0;i<14;i++){
    const h=skyAtTime(x).hour,plain=nextHour(x),to=nextHour(x,3);assert.ok(to>x,'forward');
    if(h===HOUR.night&&dateOf(x).quarter!==3){const s=skyAtTime(to);assert.equal(s.hour,HOUR.midday);assert.equal(dateOf(to).quarter,3);assert.equal(dateOf(to).day,1);w.clock.quarter=3}
    else assert.equal(to,plain);
    x=to;
  }
  assert.equal(w.clock.quarter,3,'got there');
  // past this year's Wedan it is next year's
  const late=dayNumber({year:3853,month:7,day:20})+0.92;assert.equal(dateOf(nextHour(late,0)).quarter,0);assert.ok(nextHour(late,0)>late);
  frame(w,me);assert.equal(w.jobs.state.active.nobody.i,2);
}

/* ---- the island: every planting step is played, whatever the year ---- */
{
  assert.ok(JOBS.every(j=>j.steps.every(s=>s.year===undefined)));
  const w=world({clock:{...START,year:3854}});w.jobs.take('roots');const seen=new Set();
  const say=w.jobs.job('roots').steps.findIndex(s=>s.tag==='pods');
  while(w.jobs.state.active.roots.i<say){rest(w,'roots');const t=w.jobs.targets()[0],me=standBy(w,t.at,t.part.who?2.4:(t.at.r||2.3)-0.1);frame(w,me);frame(w,me,true)}
  assert.equal(placeState(w.jobs.state,{day:w.clock.day}).p,0,'the seeds are not in yet');assert.equal(jobEntries(w.saves.at(-1)).open[0].steps.at(-1).text,jobDef('roots').steps[say].text);
}

/* ---- a check: once a city day; a lift: once a minute ---- */
{
  const never=()=>0;   // every roll a one
  const w=world({seed:1});
  const make=saved=>{const v=world({saved});v.jobs=createJobs({P,life,book,saved,save:s=>v.saves.push(s),say:t=>v.lines.push(t),clock:()=>v.clock,rng:never,now:()=>v.now,skills:()=>v.skills});return v};
  const a=make(null);a.jobs.take('ledgers');
  const go=(v,id)=>{const t=v.jobs.targets().find(t=>t.job.id===id),me=standBy(v,t.at,t.part.who?2.4:(t.at.r||2.3)-0.1);frame(v,me);frame(v,me,true);return t};
  go(a,'ledgers');go(a,'ledgers');assert.equal(a.jobs.state.active.ledgers.i,2);
  const tries=()=>a.jobs.state.active.ledgers.tries['0']|0;
  go(a,'ledgers');assert.equal(tries(),1);assert.match(a.lines.at(-1),/Try again tomorrow/);
  go(a,'ledgers');assert.equal(tries(),1,'no roll');assert.match(a.lines.at(-1),/Come back tomorrow/);
  // kept across leaving, and across giving up and taking it again
  const b=make(a.saves.at(-1));go(b,'ledgers');assert.match(b.lines.at(-1),/Come back tomorrow/);
  b.jobs.giveUp('ledgers');b.jobs.take('ledgers');go(b,'ledgers');go(b,'ledgers');go(b,'ledgers');assert.match(b.lines.at(-1),/Come back tomorrow/);assert.equal(b.jobs.state.active.ledgers.tries['0'],undefined);
  b.clock.day++;go(b,'ledgers');assert.equal(b.jobs.state.active.ledgers.tries['0'],1,'another day');
  b.clock.turns=1;go(b,'ledgers');assert.equal(b.jobs.state.active.ledgers.tries['0'],2,'a turn of the dial');
  // a lift
  const c=make(null);c.jobs.take('roots');go(c,'roots');go(c,'roots');assert.match(c.lines.at(-1),/Try again in a minute/);
  c.now+=20000;go(c,'roots');assert.match(c.lines.at(-1),/40 more seconds/);assert.equal(c.jobs.state.active.roots.tries['0'],1);
  c.now+=41000;go(c,'roots');assert.equal(c.jobs.state.active.roots.tries['0'],2);
  // a save's tries are cleaned
  const s=cleanState({v:1,tried:{'ledgers:2:0':{day:'x'},'__proto__':{day:1},'bad key':{day:1},'a:1:0':7}},jobDef,cleanJob);assert.deepEqual(Object.keys(s.tried),['ledgers:2:0']);
}

/* ---- check XP is banked and paid with the job ---- */
{
  const w=world({seed:4});const xp=()=>JSON.stringify(w.skills.state?.xp??w.skills.xp),earned=[];
  const earn=w.skills.earn;w.skills.earn=(k,n)=>{earned.push([k,n]);return earn(k,n)};
  w.jobs.take('salve');
  for(let i=0;i<2;i++){const t=w.jobs.targets()[0],me=standBy(w,t.at,2.4);frame(w,me);frame(w,me,true)}
  w.jobs.take('roots');while(w.jobs.state.active.roots.i<2){rest(w,'roots');const t=w.jobs.targets().find(t=>t.job.id==='roots'),me=standBy(w,t.at,t.part.who?2.4:(t.at.r||2.3)-0.1);frame(w,me);frame(w,me,true)}
  assert.equal(earned.length,0,'nothing paid at the check');assert.equal(w.jobs.state.active.roots.bank.athletics,24);
  w.lines.length=0;play(w,'roots');
  assert.deepEqual(earned.filter(([k])=>k==='athletics'),[['athletics',24]]);assert.ok(w.lines.some(t=>/Job done: .*54 nature experience, 24 athletics experience/.test(t)));
  // giving it up loses it, and a save cannot bank more than the checks give
  const s=cleanState({v:1,active:{roots:{i:2,bank:{athletics:999,nature:999,persuasion:9},pay:99999}}},jobDef,cleanJob);
  assert.deepEqual(s.active.roots.bank,{athletics:24,nature:4});assert.equal(s.active.roots.pay,PAY.Gold.setil+MOST_EXTRA);
  assert.equal(cleanState({v:1,active:{roots:{i:2,pay:1}}},jobDef,cleanJob).active.roots.pay,PAY.Gold.setil);
  // and the city takes back what it would not have promised
  const high=world({saved:{v:1,active:{parcel:{i:0,pay:96}}}}),low=world({saved:{v:1,active:{parcel:{i:0,pay:17}}}});
  assert.equal(high.jobs.payOf(jobDef('parcel')),world().jobs.payOf(jobDef('parcel')));assert.equal(low.jobs.payOf(jobDef('parcel')),17,'what was promised stands');
}

/* ---- the reckoning ---- */
{
  const at=(x,z)=>({x,z}),start=at(0,0),stop=p=>p.x>5000?1:p.x<-5000?2:0;
  assert.ok(Math.abs(travelMinutes([at(420,0),at(0,0)],{start})-2*420*DETOUR/WALK/60)<1e-9);
  assert.ok(Math.abs(travelMinutes([at(6000,0)],{start,stop,stage:at(70,0)})-(FERRY_SECONDS+70*DETOUR/WALK)/60)<1e-9);
  assert.equal(travelMinutes([at(6000,0),at(-6000,0)],{start:at(6000,0),stop,stage:start}),FERRY_SECONDS/60);
  const j={tier:'Dirt'};assert.equal(payFor(j,0),PAY.Dirt.setil);assert.equal(payFor(j,5),PAY.Dirt.setil+5*PER_MINUTE);assert.equal(payFor(j,1e9),PAY.Dirt.setil+MOST_EXTRA);assert.equal(payFor(j,NaN),PAY.Dirt.setil);
}

/* ---- the AI's shapes are put right ---- */
{
  const step=(who,kind='talk')=>({kind,who,text:'Go',line:'So.'}),ans=(steps)=>({title:'A thing',hook:'Something to do.',steps}),as=(a,tier)=>jobFrom(a,{id:'day-1-0-parcel',tier,skill:'perception'});
  const r=as(ans([step('dorit'),step('maren','reach'),step('dorit')]),'Silver');assert.equal(r.steps[1].kind,'talk');
  assert.equal(as(ans([step('dorit'),step('dorit')]),'Silver'),null,'two presses are no Silver job');assert.ok(as(ans([step('dorit'),step('dorit')]),'Copper'));
  assert.equal(as(ans([step('dorit'),step('maren'),step('anso'),step('linny'),step('dorit')]),'Silver'),null,'cut before the hand-back');
  assert.ok(as(ans([step('dorit'),step('maren'),step('anso'),step('dorit'),step('dorit')]),'Silver'));
  // one already under way, and shorter, stays
  const old={id:'day-1-0-quarrel',title:'Old',paper:'Old one.',giver:'dorit',tier:'Silver',steps:[{kind:'talk',who:'dorit',text:'a',say:'b'},{kind:'give',who:'dorit',text:'c',say:'d'}]};
  assert.equal(cleanJob(old),null);
  const saved={v:1,active:{[old.id]:{i:1}},ai:[{job:old,day:1,posted:2}]};
  assert.equal(cleanState(saved,jobDef,cleanJob).active[old.id].i,1);assert.equal(jobEntries(saved).open.length,1);
  assert.equal(cleanState({...saved,active:{}},jobDef,cleanJob).ai.length,0);
}

/* ---- the spilled cart: put back is put back, and one good deed a cart ---- */
{
  const deeds=[],used={v:false},me={x:0,y:0,z:0,yaw:0};
  const E={fruit:[0,1,2].map(i=>({x:i,y:0,z:0,visible:true})),cart:{x:0,y:0,z:3,roll:0,yaw:0},c:{x:0,z:0},t:0,carter:{id:'c',x:1,z:1},helper:{x:0,z:0},kids:[],look:[],hand:null};
  const ctx={E,me,target:()=>true,use:()=>used.v,sfx(){},act(){},free:()=>true,deed:d=>deeds.push(d)};
  const press=()=>{used.v=true;spill.tick(ctx,0.1);used.v=false};
  press();assert.equal(E.hand,E.fruit[0]);press();assert.ok(!E.hand&&E.fruit[0].put);
  press();assert.equal(E.hand,E.fruit[1],'not the one on the cart');press();press();press();
  assert.equal(deeds.filter(d=>d.kind==='help').length,1);press();assert.equal(E.hand,null,'none left to take');
  assert.deepEqual(spill.snap(ctx).g,[2,2,2]);
  const F={fruit:[0,1,2].map(()=>({visible:true})),cart:E.cart,hand:null};spill.apply({E:F},{g:[2,0,1],h:-1});
  assert.ok(F.fruit[0].put&&!F.fruit[1].visible&&!F.fruit[2].put&&F.fruit[2].visible);
}

/* ---- languages ---- */
{
  let kept=null;const t=createTongues({save:v=>{kept=v},self:{language:'majan'}});
  assert.ok(t.knows('koshan')&&t.knows('worldspeech')&&t.knows('majan')&&!t.knows('koshid'));
  const before=t.read('Tega as his strength!','koshid');assert.ok(!before.understood&&before.line!=='Tega as his strength!'&&before.note);
  assert.ok(t.tomes().some(b=>b.language==='koshid'));assert.ok(t.learn('koshid'));assert.ok(!t.learn('koshid'));
  const after=createTongues({saved:kept}).read('Tega as his strength!','koshid');assert.ok(after.understood&&after.line==='Tega as his strength!');
  assert.ok(createTongues({saved:{v:1,known:['nonsense',7]}}).known.every(id=>id==='koshan'));
}

/* ---- the visit: board, bookstalls, storyteller, crowd, party ---- */
{
  const store={},sent=[],lines=[];let gold=500,society=null,voice=null;
  const clock={...START};
  const o={load:(k,d)=>k in store?JSON.parse(JSON.stringify(store[k])):d,save:(k,v)=>{store[k]=JSON.parse(JSON.stringify(v))},say:t=>lines.push(t),snd(){},
    roomEvent:(k,d)=>sent.push([k,d]),roomPeers:()=>new Map(),onVoice:v=>{voice=v;return ()=>{voice=null}}};
  const bk=cityBook(P);loadFolk(o,bk);
  const make=(b_=bk)=>createVisit({P,C:{life,materials:null},o,A:{},self:{seed:3,language:'koshan',name:'Tess'},book:b_,society:()=>society,
    trade:()=>({pay:n=>n<=gold&&((gold-=n),true),earn(){},gift:()=>true}),skills:()=>createSkills(),clock:()=>clock,document:null});
  society=createSociety({P,life,book:bk,say:t=>lines.push(t),self:null});
  const v=make(),idle=async()=>{await new Promise(r=>setTimeout(r,30))};
  const look=(x,z,tx,tz,ty)=>{const fx=tx-x,fz=tz-z,l=Math.hypot(fx,fz),y=v.engine.places.floor(x,z);return {x,y,z,yaw:Math.atan2(fx,-fz),pitch:Math.atan2(ty-(y+EYE),l),fx:fx/l,fz:fz/l}};
  // the board
  const b=v.board;assert.ok(b&&b===jobBoard(P));
  const nx=-Math.sin(b.yaw),nz=-Math.cos(b.yaw),front=(d,tx=b.x,tz=b.z,ty=b.y)=>look(b.x+nx*d,b.z+nz*d,tx,tz,ty);
  assert.ok(!v.engine.places.blocked(b.x+nx*1.6,b.z+nz*1.6,0.3),'room to stand before the board');
  v.update(DT,front(1.6));await idle();await idle();await idle();await idle();v.update(DT,front(1.6));
  assert.ok(v.rows.length<=SLOTS&&READY.every(j=>v.rows.some(r=>r.id===j.id))&&QUESTS.every(j=>v.rows.some(r=>r.id===j.id)),'every paper is up: '+v.rows.length);
  assert.ok(new Set(v.rows.map(j=>j.tier)).size>=3);
  // look at the first paper and take it
  const q=layout(v.rows.length)[0],u=(q.x+q.w/2)/BOARD_PX.w,vv=(q.y+q.h/2)/BOARD_PX.h,lx=(0.5-u)*b.w,px=b.x+Math.cos(b.yaw)*lx,pz=b.z-Math.sin(b.yaw)*lx,py=b.y+(0.5-vv)*b.h;
  const at=front(1.6,px,pz,py);assert.equal(paperAt(hitPanel(b,at),v.rows.length),0,'aim at the first paper');
  v.update(DT,{...at,press:true});assert.ok(v.open&&v.used,'a paper is taken down');
  const first=v.rows[0].id,sheet=front(1.6,b.x,b.z,b.y-0.04);
  v.update(DT,{...sheet,press:true});assert.ok(v.engine.active(first),'taken');assert.equal(v.open,null);
  v.update(DT,{...at,press:true});assert.equal(v.rows[0].id,first);v.update(DT,{...at,press:true});
  v.update(DT,{...sheet,press:true});assert.ok(v.engine.active(first),'once arms');v.update(DT,{...sheet,press:true});assert.ok(!v.engine.active(first),'twice gives it up');
  v.update(DT,{...at,press:true});assert.ok(v.open);v.update(DT,front(7));assert.equal(v.open,null,'walking away puts it back');
  // a bookstall
  const s=v.stands[0];assert.equal(v.stands.length,2);
  const sx=-Math.sin(s.q.yaw),sz=-Math.cos(s.q.yaw),read=look(s.q.x+sx*1.3,s.q.z+sz*1.3,s.q.x,s.q.z,s.q.y);
  const known=v.tongues.known.length,had=gold;
  v.update(DT,{...read,press:true});assert.equal(v.tongues.known.length,known);v.update(DT,{...read,press:true});assert.equal(v.tongues.known.length,known+1,'a tome read');assert.ok(gold<had);
  // the trader speaks Sobellian until it is learned
  assert.ok(v.speech('trader','Good day.').note);assert.equal(v.speech('dorit','Good day.'),null);
  v.tongues.learn('sobellian');assert.equal(v.speech('trader','Good day.'),null);
  // the storyteller
  const T=v.seat;assert.ok(T&&P.storeAt(T.x,T.z)===T.store,'in a tavern');
  let tp=null;for(const d of [1.2,1,1.5,0.8])for(let i=0;i<16&&!tp;i++){const a=i/16*Math.PI*2,x=T.x+Math.sin(a)*d,z=T.z+Math.cos(a)*d;if(P.storeAt(x,z)===T.store&&!v.engine.places.blocked(x,z,0.25))tp={...look(x,z,T.x,T.z,T.y+1.5),y:T.y}}
  assert.ok(tp,'room to stand by the storyteller');
  v.update(DT,tp);v.update(DT,{...tp,press:true});assert.match(lines.at(-1),/Ysolde/);
  v.update(DT,{...tp,press:true});await idle();assert.ok(v.engine.state.ai.some(a=>a.job.id.startsWith('tale-')&&v.engine.active(a.job.id)),'a tale under way');
  const tale=v.engine.state.ai.find(a=>a.job.id.startsWith('tale-')).job.id;v.engine.giveUp(tale);
  assert.ok(voice&&voice.near().length===1);voice.hear('tell me about a lost cat at the market');await idle();
  assert.ok(v.engine.state.ai.some(a=>v.engine.active(a.job.id)&&a.job.title==='The thief on the awnings'),'spoken words make the tale');
  // a passer-by becomes somebody
  const spot={x:P.place('square').x,z:P.place('square').z};
  {const eye=new THREE.Vector3(spot.x,v.engine.places.floor(spot.x,spot.z)+1.6,spot.z);for(let i=1;i<300;i++)life.update(DT,i*DT,eye,{state:{hour:6}})}
  let q2=life.near(spot.x,spot.z,120).find(p=>p.id.startsWith('walk')&&!p.person&&life.seedOf(p.id)!==null&&v.passer({x:p.x-1,z:p.z,fx:1,fz:0})?.id===p.id);
  assert.ok(q2,'somebody to stop');
  assert.ok(await v.stop(q2,{x:q2.x-1,z:q2.z,fx:1,fz:0}));
  const rec=store[MADE_KEY].people[0];assert.ok(rec.name&&rec.role&&rec.details.length>=3&&rec.secret);
  assert.ok(bk.people[rec.id]);
  const bk2=cityBook(P);loadFolk(o,bk2);assert.deepEqual(bk2.people[rec.id].name,bk.people[rec.id].name,'kept for this crawler');
  // with the reply list holding the press (society.js holds), a job's person and a passer-by are left be
  {
    const job=READY.find(q=>q.steps[0].who&&['talk','check'].includes(q.steps[0].kind)&&!q.steps[0].lang);assert.ok(job&&v.engine.take(job.id),'a job with somebody to see');
    const part=v.engine.targets().find(q=>q.job.id===job.id),steps=()=>v.engine.state.active[job.id]?.i;
    let me=null;const eye=new THREE.Vector3(part.at.x,v.engine.places.floor(part.at.x,part.at.z)+1.6,part.at.z);
    for(let i=1;i<90;i++)life.update(DT,20+i*DT,eye,{state:{hour:6}});
    for(let i=0;i<16&&!me;i++){const a=i/16*Math.PI*2,c=look(part.at.x+Math.sin(a)*1.3,part.at.z+Math.cos(a)*1.3,part.at.x,part.at.z,eye.y);
      v.update(0.3,c);v.update(0.3,c);if(v.label()==='talk'||v.label()==='try')me=c}
    assert.ok(me,'somebody to talk to');
    const was=steps(),said=lines.length;v.update(DT,{...me,press:true},{hold:true});assert.ok(!v.used&&steps()===was&&lines.length===said,'the press is the list\'s');
    v.update(DT,{...me,press:true});assert.ok(v.used,'and the job\'s when it is not');
  }
  // the party: the leader's list is taken, checked
  assert.ok(sent.some(([k])=>k==='jobs'),'the day is told to the party');
  const host=sent.filter(([k])=>k==='jobs').at(-1)[1];
  delete store[SAVE_KEY];const other=make(cityBook(P));other.recv(host);
  assert.deepEqual(other.engine.state.ai.map(a=>a.job.id),host.ai.map(a=>a.job.id));
  other.recv({ai:[{job:{id:'day-1-0-x',title:'Ezonai',steps:[]}},null]});assert.equal(other.engine.state.ai.length,0);
  other.recv(null);other.recv({ai:'x'});
  v.dispose();other.dispose();society.dispose();
  // without the AI the storyteller does not offer the tale they told last
  for(const [told,offers] of [[THEMES[3].title,IDEAS[0]],[THEMES[0].title,IDEAS[3]]]){
    store[SAVE_KEY]={v:1,active:{},done:{'tale-x':{day:1,title:told}},ai:[],day:17};
    const again=make(cityBook(P));again.update(DT,tp);again.update(DT,{...tp,press:true});assert.ok(lines.at(-1).includes('a tale of '+offers+'.'),lines.at(-1));again.dispose();
  }
}

/* ---- the room passes the party's list on: the leader's only ---- */
{
  const {default:room}=await import('../src/door-rooms/aritor.js');
  const out=[],r={members:new Map([['a',1],['b',1]]),shared:null},io={leader:()=>'a',publish:(k,m,to)=>out.push(to)};
  room.hostEvent({kind:'jobs',data:{day:1,ai:[]},i:1},'b',r,io);assert.ok(!out.length&&!r.shared?.jobs);
  room.hostEvent({kind:'jobs',data:{day:1,ai:[]},i:1},'a',r,io);assert.deepEqual(out,['b']);assert.ok(r.shared.jobs);
  // what one's quest has changed goes to the others, from anybody
  room.hostEvent({kind:'quest',data:blank(),i:2},'b',r,io);assert.deepEqual(out,['b','a']);room.hostEvent({kind:'quest',data:{c:1},i:3},'b',r,io);assert.equal(out.length,2);
}
console.log('aritor jobs: ok ('+READY.length+' ready-made, '+QUESTS.length+' side quests)');
process.exit(0);
