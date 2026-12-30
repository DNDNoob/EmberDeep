// Anyone in the crowd can become a person (docs/aritor.md "Jobs"): stop a passer-by and they get a name, a trade, a family, a tie to somebody
// of the city and a secret, from the AI where it answers and from the ready lines here where it does not. They join the book, so gossip,
// talk and the journal know them like anybody; they keep their face (the seed their look is drawn from) and their haunt for this crawler.
// The save keeps them (cleanGossip drops people the book does not list), and they are put back into the book on load. Pure.
import {mulberry32,hashStr} from '../../lib/rng.js';
import {FIRST_A,FIRST_B,lastName,HOLY_NAMES,BANNED_NAMES,WHERE} from './book.js';
import {BRIEF,fair} from '../jobs/made.js';

export const MADE_KEY='ariFolk',MADE_MAX=40;
// by how they are drawn: what they do
const TRADES={carter:['a carter'],vendor:['a peddler','a fruit seller'],porter:['a porter'],sailor:['a ferry hand','a net mender'],farmhand:['a picker off the farm islands'],
  noble:['a person of some means'],priest:['a priest of Gado'],scholar:['a scholar'],sercie:['a sercie'],smith:['a smith'],townsman:['a clerk','a dyer','a mason','a baker\'s help'],
  townswoman:['a seamstress','a cook','a copyist','a lamp trimmer'],waterbearer:['a water carrier'],servant:['a servant'],elder:['somebody who has seen a great deal'],pauper:['somebody between trades'],beggar:['somebody who asks for coin','a net hauler with a bad back','a mason who fell'],urchin:['a street child','a runner of errands'],keeper:['a shop hand'],bard:['a street singer']};
const L=s=>s.split('|');
const FACTS=L('{n} takes the long way home to look at the lake.|{n} has a knee that knows when the wind will turn.|{n} saves a heel of bread for the same stray every day.|{n} is putting setil by for a better pair of boots.|{n} has never once won at dice and keeps playing.|{n} sings on the stairs and denies it.|{n} knows which well has the coldest water.|{n} keeps a gobum stone on the sill for luck.|{n} has walked the whole ring road on a bet.|{n} is teaching a neighbor to read.|{n} mends other people\'s things and never their own.|{n} goes to bed when the lamplighter passes.');
const SECRETS=L('{n} once ate a neighbor\'s whole pie and blamed the padayipms.|{n} cannot swim and has told everybody otherwise.|{n} writes verses and hides them in a jar.|{n} is afraid of bruskav.|{n} never learned to tie the knot they are paid to tie.|{n} has been sending money to someone who never writes.');
const FAMILY=L('{n} has a sister who bakes and will not share the recipe.|{n} lives with an old father who argues about the price of fish.|{n} has two children who run errands for coin.|{n} shares two rooms with a cousin who snores.|{n} has a mother on a farm island who sends ordus.|{n} has nobody near, and a landlady who fusses.');
const DYE=new Set(['boy','girl','guard','lampguard','royal']);
export const canStop=kind=>!DYE.has(kind)&&!!TRADES[kind];
const pick=(R,l)=>l[Math.floor(R()*l.length)];
const str=(v,n)=>typeof v==='string'?v.replace(/[\u0000-\u001f<>"]/g,' ').replace(/\s+/g,' ').trim().slice(0,n):'';
const said=(v,n)=>{const t=str(v,n);return fair(t)?t:''};

// the ready-made person for a passer-by: kind and seed say who, the district where
export function writePerson(book,{n,kind,seed,x,z,district}){
  const R=mulberry32(hashStr('made:'+kind+':'+seed.toFixed(4)+':'+n)),taken=new Set(Object.values(book.people).map(p=>p.name));
  let first='',name='';for(let i=0;i<30&&(!name||taken.has(name));i++){first=R()<0.3?pick(R,HOLY_NAMES):pick(R,FIRST_A)+pick(R,FIRST_B);if(BANNED_NAMES.includes(first.toLowerCase()))continue;name=first+' '+lastName(R(),{kind,district})}
  const trade=pick(R,TRADES[kind]||TRADES.townsman),fill=t=>t.replaceAll('{n}',first);
  const facts=[...FACTS].sort(()=>R()-0.5).slice(0,3).map(fill);
  let near=null,d=1e9;for(const [id,p] of Object.entries(book.people)){if(p.made)continue;const q=(p.x-x)**2+(p.z-z)**2;if(q<d){d=q;near=id}}
  return {id:'made'+n,kind,seed,x:Math.round(x*10)/10,z:Math.round(z*10)/10,district,name,short:first,role:trade+' '+(WHERE[district]||WHERE.common),
    details:[fill(pick(R,FAMILY)),...facts],secret:fill(pick(R,SECRETS)),near,traits:{talk:2+Math.floor(R()*4),tight:1+Math.floor(R()*4),memory:3,wits:3,charm:1+((R()+R())*2.5|0)}};
}
// the AI's telling laid over the ready one; whatever does not hold together stays as it was
export async function retell(rec,book,{ask=null}={}){
  if(!ask)return rec;
  let a=null;try{a=await ask({task:'ariPerson',brief:BRIEF,trade:rec.role,district:'',neighbor:book.people[rec.near]?.name||'a neighbor'})}catch{}
  if(!a||typeof a!=='object')return rec;
  const name=said(a.name,32),facts=(Array.isArray(a.facts)?a.facts:[]).map(f=>said(f,150)).filter(Boolean).slice(0,4),family=said(a.family,150),secret=said(a.secret,160);
  const free=name&&!BANNED_NAMES.includes(name.split(' ')[0].toLowerCase())&&!Object.values(book.people).some(p=>p.name===name);
  if(free){const short=name.split(' ')[0],swap=t=>t.replaceAll(rec.short,short);rec.details=rec.details.map(swap);rec.secret=swap(rec.secret);rec.name=name;rec.short=short}
  if(facts.length)rec.details=[family||rec.details[0],...facts];
  if(secret)rec.secret=secret;
  return rec;
}
// into the book, once
export function join(book,r){
  if(book.people[r.id])return;
  book.people[r.id]={name:r.name,short:r.short,role:r.role,details:[...r.details,'They let slip: '+r.secret],traits:{...r.traits},faction:r.kind==='priest'?'temple':r.kind==='scholar'?'scholars':r.kind==='sercie'?'sercies':'market',
    base:0,x:r.x,z:r.z,district:r.district,kind:'worker',made:true};
  if(r.near&&book.people[r.near])book.ties.push({a:r.id,b:r.near,label:'knows',back:'knows',strength:2,note:r.short+' and '+book.people[r.near].short+' are on nodding terms, and more.'});
}
// a save is untrusted
export function cleanMade(saved){
  const out=[];
  for(const r of saved?.v===1&&Array.isArray(saved.people)?saved.people.slice(0,MADE_MAX):[]){
    const name=said(r?.name,32),short=said(r?.short,24),role=said(r?.role,100),details=(Array.isArray(r?.details)?r.details:[]).map(d=>said(d,150)).filter(Boolean).slice(0,6);
    if(!/^made\d{1,4}$/.test(r?.id||'')||!name||!short||!role||!details.length||!TRADES[r.kind]||!Number.isFinite(r.seed+r.x+r.z)||out.some(q=>q.id===r.id))continue;
    const t=r.traits||{},n=v=>Math.max(1,Math.min(5,v|0))||3;
    out.push({id:r.id,kind:r.kind,seed:r.seed,x:r.x,z:r.z,district:str(r.district,20),name,short,role,details,secret:said(r.secret,160)||details[0],near:str(r.near,40),
      traits:{talk:n(t.talk),tight:n(t.tight),memory:n(t.memory),wits:n(t.wits),charm:n(t.charm)}});
  }
  return out;
}
