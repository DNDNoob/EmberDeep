// The daily news (docs/aritor-trade.md "News and rumors"): 4 to 6 stories a market day, the same for everybody who asks of the same market and
// day. News is certain. A rumor is talk of a thing to come, from somebody who is right as often as their reliability says: every real event's
// talk is one, and there are others about things that never come. A story or two of city life moves no price at all. Pure.
//   stories(market,day) -> [{key,thread,stage,status,city,regions,kind:'news'|'rumor',source,head,text,event (an event id or null),about (a denial: the event talked of),part,from,start,end,weight}]
//     thread: one name for one matter, the same for its talk, its coming and its end (and for a false rumor and its denial), with the salt in it.
//     Every thread looks alike, so a saved one tells nothing of whether a rumor is true. stage: 0 talk, 1 it is here, 2 it is ending or was denied
//     (a later part is news again); status: the words for that part; regions: the places it names. Who knows what is word.js
//   truthOf(story) -> will it come (not enumerable on the story, and no view or forecast reads it)
//   falseRumors(market,day) -> the rumors about today that will not come true
import {EVENTS,eventDef,warmth,ratePerDay} from './world-events.js';
import {REGIONS} from './regions.js';
import {hash2,hashStr} from '../../lib/rng.js';

// r: how often what this one says of the future comes true (news is certain)
export const SOURCES={
  pilot:{name:'a harbor pilot',r:0.85,trust:'seldom wrong'},
  guard:{name:'a caravan guard',r:0.7,trust:'mostly right'},
  regular:{name:'a tavern regular',r:0.5,trust:'right half the time'},
  singer:{name:'a street singer',r:0.3,trust:'mostly wrong'},
  crier:{name:'the market crier',r:1,trust:'certain'},
};
const DEALERS=['pilot','guard','regular','singer'];
export const MOST_STORIES=6,LEAST_STORIES=4;
// stories of the city: nothing in them moves a price. The third field says who it concerns, so who can know it first hand (word.js reason)
export const CITY=[
  ['A goat on the roof','A goat was found on the baker\'s roof again. Nobody knows how.','t:baker d:old'],
  ['Lost slipper','One green slipper waits at the fountain for its owner.','d:market k:child'],
  ['Singing contest','Two fishers sang at each other until both lost their voices.','t:fish d:harbor'],
  ['A very large gobum','A gobum as big as a head is on show by the orchard gate.','t:veg d:gate'],
  ['Cat elected','The dock hands have made the gray cat their foreman.','d:harbor,shipyard f:harbor'],
  ['Kite in the tower','A child\'s kite is stuck on the bell tower. Ladders are short.','k:child d:old'],
  ['Bench repainted','The bench by the quay is blue now. Sit with care.','d:harbor'],
  ['Long queue','People queued an hour before learning there was nothing to buy.','d:market t:secondhand'],
  ['Ferry manners','The ferrymen ask riders not to feed the jecooth mid-crossing.','d:harbor f:harbor'],
  ['A wedding ring found','A ring turned up in a loaf. The baker would like a word.','t:baker'],
  ['Old friends','Two old neighbors made up after a quarrel about a fence.','d:common,south'],
  ['Puzzle at the college','A student says the library stairs have one step too many.','d:college f:college,scholars t:books'],
  ['Loud snoring','A sleeper in the porch of the hall woke half the street.','d:old,noble k:guard'],
  ['Soup record','A man at the Lower Quarter ate eleven bowls of stew.','d:slum f:low'],
  ['Wandering bruskav','A bruskav walked into a tailor\'s shop and was fitted out.','t:cloth,butcher'],
  ['Hat on a statue','Somebody has given the fountain figure a straw hat again.','d:market k:child,guard'],
  ['Boat named','A new skiff was named after its owner\'s grandmother.','d:harbor,shipyard'],
  ['Lantern art','A lantern maker is showing one shaped like a fish.','t:lanterns'],
  ['Honest finder','A purse found at the market went back with every coin in it.','d:market k:guard'],
  ['Padayipm chorus','The padayipm by the wall have been very loud at dawn.','d:gate,common k:guard'],
  ['Tidy street','Chandler\'s row swept itself a prize for the cleanest doorsteps.','d:common,south t:lanterns'],
  ['Dice forbidden','No more dice on the ferry steps, says the ferry keeper.','d:harbor t:tavern'],
  ['Lost and found','A small boy was found asleep in a coil of rope, and well.','t:rope k:child'],
  ['New recipe','A tavern cook puts gobum in the stew. Opinions differ.','t:tavern,food'],
  ['Window boxes','The flower sellers judged the window boxes on Lamp Street.','t:flowers'],
  ['Stubborn door','A locksmith spent all morning on a door that was not locked.','d:smith t:tools,smith'],
  ['Race on stilts','Children raced on stilts round the square. The smallest won.','k:child d:market'],
  ['Heavy sack','A porter carried a sack up the hill for a bet, and then another.','d:noble,market k:carter,worker'],
  ['Early riser','The ferry bell was rung before dawn by a very eager goat.','d:harbor f:harbor'],
];

const threadOf=(market,matter)=>market.salt+'.'+hashStr(market.salt+'|'+matter).toString(36);
const STAGE={lead:0,on:1,over:2},STATUS={lead:'',on:'it has begun',over:'it is easing'};
const real=(story,yes)=>Object.defineProperty(story,'real',{value:yes,enumerable:false});
export const truthOf=story=>!!story?.real;
const pick=(list,h,day)=>list[(h+day)%list.length];
const span=(r,[a,b])=>a+Math.floor(r*(b-a+1));

/* ---------- rumors of what will not come ---------- */
// each source has so many false rumors for its true ones that P(true | source) is its r; a kind that is often turned away (something of the
// sort is really going on) is dealt the more often
const BOOST={war:2.25,famine:1.97,other:1.36};
const DEAL=EVENTS.filter(e=>!e.fixed);
const spacing=(def,s)=>{const r=SOURCES[s].r,kind=def.kind==='war'||def.kind==='famine'?def.kind:'other';
  return Math.max(30,Math.round(DEALERS.length*r/(1-r)/(ratePerDay(def)*BOOST[kind])))};
const PLANS=DEAL.map(def=>DEALERS.map(s=>({def,s,w:spacing(def,s),id:hashStr(def.id+'|'+s)})));
const regionsOf=def=>Object.keys(def.regions);
// is anything like it going on, or about to
function crowded(market,def,from,last){
  const mine=regionsOf(def);
  for(let d=from;d<=last+4;d++)for(const a of market.events(d)){
    const other=eventDef(a.id);
    if(a.id===def.id||(def.kind==='war'||def.kind==='famine')&&other.kind===def.kind||regionsOf(other).some(r=>mine.includes(r)))return true;
  }
  return false;
}
// the false rumors alive on a day, and the day after one has run out, when half of them are denied
function invented(market,day){
  const seed=hashStr('aritor-rumors|'+market.salt),out=[];
  for(const plans of PLANS)for(const {def,s,w,id} of plans){
    const shift=Math.floor(hash2(id&0xffff,7,seed)*w),k0=Math.floor((day+shift)/w);
    for(const k of [k0-1,k0]){
      const R=i=>hash2(k,i,seed^id),from=k*w-shift+Math.floor(R(1)*w),life=span(R(2),def.lead),last=from+life-1;
      const denied=day===last+1&&R(3)<0.5;
      if(day<from||day>last&&!denied)continue;
      if(def.season&&warmth(from+life+span(R(4),def.days)/2)*(def.season==='summer'?1:-1)<=0.3)continue;
      if(crowded(market,def,from,last))continue;
      // one tale about one thing at a time
      if(out.some(o=>o.def===def))continue;
      out.push({def,source:s,n:k,from,start:from+life,end:from+life+span(R(4),def.days)-1,denied});
    }
  }
  return out;
}

/* ---------- the paper ---------- */
const lineOf=(market,def,part,n,day)=>pick(def.talk[part],hashStr(`${market.salt}|${def.id}|${n}|${part}`),day);
function falseStory(market,o,day){
  const {def}=o;
  return real({key:`${market.salt}:${def.id}:${o.n}:lead`,thread:threadOf(market,'told|'+def.id+'|'+o.source+'|'+o.n),stage:0,status:'',city:false,regions:regionsOf(def),kind:'rumor',source:o.source,head:def.name,
    text:lineOf(market,def,'lead',o.from,day),event:def.id,part:'lead',from:o.from,start:o.start,end:o.end,weight:2},false);
}
export const falseRumors=(market,day)=>invented(market,Math.floor(day)).filter(o=>!o.denied).map(o=>falseStory(market,o,Math.floor(day)));

function eventStory(market,a,day){
  const def=eventDef(a.id),rumor=a.part==='lead'&&!def.fixed,serious=def.kind==='war'||def.kind==='famine';
  return real({key:a.key,thread:threadOf(market,'came|'+a.id+'|'+a.key.split(':')[2]),stage:STAGE[a.part],status:STATUS[a.part],city:false,regions:regionsOf(def),kind:rumor?'rumor':'news',source:rumor?DEALERS[hashStr(`${market.salt}|${a.id}|${a.start}|who`)%DEALERS.length]:'crier',
    head:a.part==='over'?def.name+', easing':def.name,text:lineOf(market,def,a.part,a.start,day),event:a.id,part:a.part,
    from:a.from??a.start,start:a.start,end:a.end,weight:serious&&a.part!=='over'?0:a.part==='on'?1:a.part==='lead'?2:3},true);
}
const SHORT_LINES=[
  (load,from)=>`Hardly a ${load} from ${from} this week.`,
  (load,from)=>`Very little is coming in from ${from} just now.`,
  (load,from)=>`The porters have had no work with goods from ${from}.`,
];
const plain=(thread,key,head,text,weight,{kind='news',source='crier',stage=0,status='',city=false,regions=[],about=null}={})=>
  real({key,thread,stage,status,city,regions,kind,source,head,text,event:null,about,part:null,from:0,start:0,end:0,weight},true);

const known=new WeakMap();
export function stories(market,day){
  day=Math.floor(day);
  let days=known.get(market);if(!days)known.set(market,days=new Map());
  let paper=days.get(day);if(paper)return paper;
  const salt=market.salt,H=s=>hashStr(`${salt}|${day}|${s}`);
  const priced=market.events(day).map(a=>eventStory(market,a,day));
  for(const o of invented(market,day)){
    priced.push(o.denied?plain(threadOf(market,'told|'+o.def.id+'|'+o.source+'|'+o.n),`${salt}:deny:${o.def.id}:${o.n}`,'No truth in it',`All that talk about ${o.def.cause} came to nothing.`,3,
      {stage:2,status:'came to nothing',regions:regionsOf(o.def),about:o.def.id}):falseStory(market,o,day));
  }
  for(const s of market.shipments(day).filter(s=>s.pct<60&&s.cause).sort((a,b)=>a.pct-b.pct).slice(0,2)){
    const r=REGIONS[s.id];
    priced.push(plain(threadOf(market,'short|'+s.id),`${salt}:short:${s.id}`,'Little from '+r.from,pick(SHORT_LINES,hashStr(`${salt}|${s.id}`),day)(r.load,r.from),4,
      {stage:1,regions:[s.id]}));
  }
  // most important first; true and false rumors are sorted alike
  priced.sort((a,b)=>a.weight-b.weight||H(a.key)-H(b.key));
  const some=priced.slice(0,MOST_STORIES-1);
  const want=some.length>=MOST_STORIES-1?1:some.length>=LEAST_STORIES-1?1+H('city')%2:LEAST_STORIES-some.length;
  paper=some.slice();
  // four a day are set aside for it, so none comes round again the next day
  const first=(day*4+hashStr('aritor-city|'+salt))%CITY.length;
  for(let i=0;i<want;i++){
    const n=(first+i)%CITY.length,[head,text]=CITY[n],h=H('city'+i),rumor=h%2;
    const story=plain(threadOf(market,'city|'+n),`${salt}:city:${n}`,head,text,5,{kind:rumor?'rumor':'news',source:rumor?DEALERS[(h>>>1)%DEALERS.length]:'crier',city:true});
    // anywhere in the paper, so that a newcomer has to judge
    paper.splice((h>>>3)%(paper.length+1),0,story);
  }
  if(days.size>40)days.clear();
  days.set(day,paper);
  return paper;
}
