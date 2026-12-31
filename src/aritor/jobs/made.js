// Jobs that are made as the city goes: each new day a few fresh troubles, turned into a job by the AI where it answers and by the ready
// shapes here where it does not, and the storyteller's (story.js). Either way they are plain data in the shape of rules.js, checked by cleanJob
// wherever they come from (the AI, a save, the party's host). The game sets every number. Pure.
import {TIERS,KINDS,PRESSED,MAX_AI} from './rules.js';
import {HAND} from '../people/book.js';
import {CAST_NAMES} from '../self/cultures.js';
import {CITIZEN_ROLES} from '../../assets/aritor-life.js';
import {hashStr,mulberry32} from '../../lib/rng.js';

const PEOPLE=new Set(HAND.map(h=>h.id));
// who the day's troubles may involve: townsfolk who keep their place by day
export const CAST=['harbormaster','ferryman','trader','maren','dorit','linny','anso','foodseller','fruitseller','jory','amabel','quill','vessa','corin','ilvan','rusk','ebba','borrick','wenna','pim','priest','scholar','sercie','farmer','laborer'];
export const PLACES={'square':'the Public Square','market:fish':'the fish market by the harbor','market:cloth':'the cloth market','market:food':'the food market by the West Gate',
  'quay:1':'the near quay','quay:3':'the far quay','isle:1':'the basket island (by ferry)','isle:2':'the raft island (by ferry)','isle:3':'the old island (by ferry)'};
const PLACE=/^(square|library|market:[a-z]+|person:[a-z0-9]+|quay:\d|isle:\d|lamp:\d)$/;
const SKILLS_OK=['persuasion','athletics','perception','medicine','nature','history','survival','science','religion'];
// nothing of the main story, its cast, the sky at night or rain
const NEVER=new RegExp('\\b(?:'+CAST_NAMES.join('|')+'|bard|stars?|starry|starlight|rain\\w*)\\b|[<>{}]|https?:|www\\.','i');
export const fair=t=>!!t&&!NEVER.test(t);
const str=(v,n)=>typeof v==='string'?v.replace(/[\u0000-\u001f\u007f<>]/g,' ').replace(/\s+/g,' ').trim().slice(0,n):'';
const line=(v,n)=>{const t=str(v,n);return fair(t)?t:''};
const who=(v,folk)=>typeof v==='string'&&(PEOPLE.has(v)||v.startsWith('f:')&&Object.prototype.hasOwnProperty.call(folk,v.slice(2)))?v:'';
const off=v=>Array.isArray(v)&&v.length===2&&v.every(n=>Number.isFinite(n)&&Math.abs(n)<60)?[v[0],v[1]]:undefined;

// kept: it is a job already under way, from a save, which may be shorter than a new one has to be
export function cleanJob(d,{kept=false}={}){
  if(!d||typeof d!=='object'||!/^(day|tale)-[\w-]{1,40}$/.test(d.id||''))return null;
  const folk={};
  if(d.folk&&typeof d.folk==='object')for(const [k,f] of Object.entries(d.folk).slice(0,3)){
    const name=line(f?.name,30),role=line(f?.role,70);
    if(/^\w{1,12}$/.test(k)&&k!=='__proto__'&&name&&PLACE.test(f.at||''))folk[k]={name,role:role||'somebody with a trouble',kind:CITIZEN_ROLES.includes(f.kind)?f.kind:'townsman',at:f.at,off:off(f.off)};
  }
  const steps=[];
  for(const s of Array.isArray(d.steps)?d.steps.slice(0,6):[]){
    if(!KINDS.includes(s?.kind)||s.kind==='hour'||s.kind==='hear')return null;
    // being somewhere is for places: a person is spoken with
    const o={kind:s.kind==='reach'&&s.who?'talk':s.kind,text:line(s.text,90),say:line(s.say,220)};
    if(!o.text)return null;
    if(s.who){o.who=who(s.who,folk);if(!o.who)return null}
    else if(PLACE.test(s.at||'')){o.at=s.at;if(off(s.off))o.off=off(s.off)}
    else return null;
    if(!o.who&&(o.kind==='talk'||o.kind==='ask'||o.kind==='give'))return null;
    if(!o.who&&PRESSED.includes(o.kind))o.thing=/^(crate|ball|purse|coin|loaf)$/.test(s.thing)?s.thing:'crate';
    if(o.kind==='check'){o.skill=SKILLS_OK.includes(s.skill)?s.skill:'persuasion';o.dc=Math.max(8,Math.min(13,Math.round(+s.dc)||11));o.fail=line(s.fail,160)||'Not this time.'}
    steps.push(o);
  }
  const title=line(d.title,48),paper=line(d.paper,220),giver=who(d.giver,folk);
  const tier=TIERS.includes(d.tier)?d.tier:'Copper';
  // Silver and Gold ask for more than a there and back
  if(steps.length<(!kept&&TIERS.indexOf(tier)>=2?3:2)||!title||!paper||!giver)return null;
  const lead=line(d.lead,150);
  return {id:d.id,title,paper,giver,tier,made:true,lead:lead||title,
    rewards:{skill:SKILLS_OK.includes(d.rewards?.skill)?d.rewards.skill:'persuasion'},...(Object.keys(folk).length?{folk}:{}),steps};
}

/* ---------- the day's troubles ---------- */
const pick=(R,l)=>l[Math.floor(R()*l.length)];
const two=(R,l)=>{const a=pick(R,l);return [a,pick(R,l.filter(x=>x!==a))]};
const NAMES=HAND.reduce((o,h)=>(o[h.id]=h.short,o),{});
export const TROUBLES={
  parcel:{tier:'Dirt',skill:'perception',about:'a parcel lost at the harbor',make(R){
    const [a]=two(R,['ferryman','harbormaster','trader','dorit','maren']),at=pick(R,['quay:1','quay:3','market:fish']);
    return {title:NAMES[a]+'\'s lost parcel',giver:a,paper:NAMES[a]+' has lost a parcel somewhere about the harbor and would be grateful for another pair of eyes.',
      lead:NAMES[a]+' has lost a parcel down at the harbor and is turning the place over',
      steps:[{kind:'talk',who:a,text:'Ask '+NAMES[a]+' about the parcel',say:'It was in my hands this morning. Try down by '+PLACES[at]+'.'},
        {kind:'find',at,off:[Math.round(R()*16-8),Math.round(R()*16-8)],thing:'crate',text:'Search near '+PLACES[at],say:'There it is, pushed in behind somebody else\'s goods.'},
        {kind:'give',who:a,text:'Bring the parcel back to '+NAMES[a],say:'Oh, that is a weight off. Here.'}]}}},
  quarrel:{tier:'Silver',skill:'persuasion',about:'a quarrel between two farm islands',make(R){
    const [x,y]=two(R,['Bett Raftson','Ossan Longoar','Jenna Orduson','Kellan Reedson','Marit of Long Rows']),what=pick(R,['a plank way that drifted across','a rake nobody will give back','whose ducks ate whose seedlings','a mooring rope tied to the wrong root']);
    return {title:'Two islands, one quarrel',giver:'harbormaster',folk:{a:{name:x,role:'a farmer on the basket island',kind:'farmhand',at:'isle:1',off:[4,3]},b:{name:y,role:'a farmer on the raft island',kind:'farmhand',at:'isle:2',off:[4,3]}},
      paper:'Two farmers out on the lake are quarreling over '+what+'. Vandri wants it settled.',lead:x+' and '+y+' are not speaking, all over '+what,
      steps:[{kind:'talk',who:'harbormaster',text:'Hear the trouble from Vandri',say:'It is '+what+'. Take the ferry and hear them both.'},
        {kind:'check',who:'f:a',skill:'persuasion',dc:11,text:'Talk '+x+' round',say:'Very well. I will meet halfway, if halfway is on my side.',fail:'You were not there. I was.'},
        {kind:'check',who:'f:b',skill:'persuasion',dc:11,text:'Talk '+y+' round',say:'If that is what was said, I can live with it.',fail:'Say that to me again slowly. No.'},
        {kind:'talk',who:'harbormaster',text:'Tell Vandri it is settled',say:'Settled before dark. Remarkable. Your pay.'}]}}},
  basodor:{tier:'Silver',skill:'nature',about:'a ferry basodor gone missing',make(R){
    const isle=pick(R,['isle:1','isle:2','isle:3']);
    return {title:'A basodor gone wandering',giver:'ferryman',paper:'One of the ferry basodors has wandered off again. Ostrem asks for somebody patient.',lead:'A ferry basodor has slipped its traces and Ostrem is beside himself',
      steps:[{kind:'talk',who:'ferryman',text:'Ask Ostrem where the basodor was last seen',say:'Off '+PLACES[isle].replace(' (by ferry)','')+', nosing at the weed. Go gently.'},
        {kind:'check',at:isle,off:[6,-6],thing:'crate',skill:'nature',dc:10,text:'Coax the basodor from the shallows',say:'A wet head, a long look, and off it swims toward home.',fail:'A splash, and nothing. Wait a moment.'},
        {kind:'talk',who:'ferryman',text:'Tell Ostrem it is coming home',say:'Already back and wanting breakfast. Take this.'}]}}},
  debt:{tier:'Copper',skill:'persuasion',about:'a debt at the Public Square',make(R){
    const a=pick(R,['fruitseller','anso','jory','amabel','wenna']),d=pick(R,['Perrin','Lusa','Corvan','Tibbet']),what=pick(R,['three baskets on trust','a week of suppers','a borrowed handcart','a pair of mended boots']);
    return {title:'Owed to '+NAMES[a],giver:a,folk:{d:{name:d,role:'somebody who owes money',kind:'townsman',at:'square',off:[Math.round(R()*20+20),Math.round(R()*20-30)]}},
      paper:NAMES[a]+' is owed for '+what+' and wants a polite collector at the Public Square.',lead:d+' has owed '+NAMES[a]+' for '+what+' since who knows when',
      steps:[{kind:'talk',who:a,text:'Hear the account from '+NAMES[a],say:d+', it is. '+what[0].toUpperCase()+what.slice(1)+'. Look about the square.'},
        {kind:'check',who:'f:d',skill:'persuasion',dc:11,text:'Persuade '+d+' to pay',say:'Fine. Tell them it was always coming.',fail:'I am sure you have the wrong person.'},
        {kind:'give',who:a,text:'Take the money to '+NAMES[a],say:'Paid in full. I had given up. Your share.'}]}}},
};
export function makeTrouble(day,n,salt=0){
  const R=mulberry32(hashStr('trouble:'+salt+':'+day+':'+n)),kinds=Object.keys(TROUBLES),kind=kinds[(Math.floor(R()*kinds.length)+n)%kinds.length],T=TROUBLES[kind];
  const made=T.make(R);
  return {kind,job:cleanJob({...made,id:'day-'+day+'-'+n+'-'+kind,tier:T.tier,rewards:{skill:T.skill}}),R};
}

/* ---------- the AI's ---------- */
// what the AI is told of the city, short: no rain, no stars, nothing of the main story
export const BRIEF='Aritor, the island capital of the empire of Kosh, on Koran Lake, in the year 3853. Districts: Old Town, Market, College, Smiths, harbor, shipyards, Arena, Noble, villas, Southside, Lower Quarter, West Gate. Life: ferries pulled by basodors, floating farm islands growing ordus, bruskav carts, padayipm birds, gobum fruit, faddras lamps. People swear by Gado, the great world in the sky; Tomah and Kalon are other worlds there, and Kalon covers Gado in the eclipse. Coins are setil, duoa and gado. It never rains, and there are no stars.';
const hourName=h=>['sunset','dusk','night','eclipse','midday','late afternoon','morning'][h]||'day';
export function jobAsk(trouble,clock,cast,names){
  return {task:'ariJob',brief:BRIEF,date:'day '+clock.day+', '+hourName(clock.hour),trouble,
    cast:cast.map(id=>id+' ('+names(id)+')').join('; '),places:Object.entries(PLACES).map(([k,v])=>k+' ('+v+')').join('; ')};
}
// an AI's answer as a job; null when it does not hold together. Its first step's person gives it, and it ends with them
// folk: people of the story's own, {key:folk}, named in the answer by their key
export function jobFrom(a,{id,tier,skill,folk=null}){
  if(!a||typeof a!=='object'||!Array.isArray(a.steps))return null;
  const person=w=>PEOPLE.has(w)?w:folk&&Object.prototype.hasOwnProperty.call(folk,w)?'f:'+w:undefined;
  const steps=a.steps.slice(0,4).map(s=>({kind:['talk','ask','give','find','check','reach'].includes(s?.kind)?s.kind:'talk',who:person(s?.who),at:Object.prototype.hasOwnProperty.call(PLACES,s?.at||'')?s.at:undefined,
    text:s?.text,say:s?.line,skill:s?.skill}));
  const giver=steps[0]?.who;
  // an answer cut short must still end where it began
  if(a.steps.length>steps.length&&steps.at(-1).who!==giver)return null;
  return giver?cleanJob({id,tier,title:a.title,paper:a.hook,lead:a.lead,giver,folk:folk||undefined,rewards:{skill},steps}):null;
}

// a new day: finished and stale ones leave, and troubles come until there are MAX_AI. Returns the fresh ones [{trouble, entry}]
export function newDay(state,day,salt=0){
  state.ai=state.ai.filter(a=>!state.done[a.job.id]&&(state.active[a.job.id]||day-a.day<3));
  const days=()=>state.ai.filter(a=>a.job.id.startsWith('day-')).length;
  const fresh=[];
  if(state.day>=day&&days())return fresh;
  state.day=day;
  for(let n=0;days()<MAX_AI&&n<6;n++){
    const {kind,job}=makeTrouble(day,n,salt);
    // one of a kind at a time
    if(!job||state.done[job.id]||state.ai.some(a=>a.job.id===job.id||a.job.id.endsWith('-'+kind)))continue;
    const entry={job,day,posted:day+1};state.ai.push(entry);fresh.push({kind,entry});
  }
  return fresh;
}
// the AI's turn at one of them: it takes the ready one's place if it holds together and nobody has taken that one
export async function ripen(state,fresh,{ask,clock,names}){
  if(!ask)return false;
  const {kind,entry}=fresh,T=TROUBLES[kind],was=entry.job;
  const R=mulberry32(hashStr(was.id)),cast=CAST.slice().sort(()=>R()-0.5).slice(0,8);
  let a=null;try{a=await ask(jobAsk(T.about,clock,cast,names))}catch{}
  const job=jobFrom(a,{id:was.id,tier:T.tier,skill:T.skill});
  if(!job||state.active[was.id]||state.done[was.id]||!state.ai.includes(entry))return false;
  entry.job=job;return true;
}
