// Word of mouth (docs/aritor-trade.md "Word of mouth"): who knows which of today's stories, how they came by it, how they say it, and which
// of them the news board in a square carries. Nobody knows a thing for no reason: somebody has it first hand only when their work, their
// street, the people they meet at work or (for a bit of city life) its subject gives them a way to, and it goes on from those along the
// book's ties, at most MAX_HOPS. Everything comes from hashes of the story, the person and the day, so it is the same for a whole party and
// however often it is asked. Nothing here reads whether a rumor is true. Pure.
//   reason(story,person) -> 'goods'|'work'|'place'|'company'|'city', or null: they cannot have it first hand
//                                             person: {id,kind,role,trade,district,faction,square} (people/book.js)
//   createWord(book) -> {table(market,day,story) -> Map(person id -> {via: person id or '', hops, why}),
//     holds(market,day,id) -> [{story,via,hops,why}] all they have, knows(market,day,id) -> the at most 2 of those they will tell,
//     say(market,day,id,held) -> the words, prepare(market,day) -> a generator that works the day out in small steps}
//   boardStories(market,day) -> the 2 or 3 the board shows
import {stories,SOURCES,CITY} from './stories.js';
import {GOODS,BY_NEED,goodsFor} from './goods.js';
import {REGIONS} from './regions.js';
import {eventDef,regionOutput,regionRoad} from './world-events.js';
import {traitsOf,shareChance,MAX_HOPS} from '../../gossip.js';
import {hashStr,hash2} from '../../lib/rng.js';
import {clamp} from '../../lib/math.js';

export const MOST_KNOWN=2;
// of those with a reason, how many have it first hand: at once, and more for each day it has been about. Talk then goes on along the ties,
// a round a day (ROUNDS at most), by shareChance (gossip.js) times SHARE
export const CHANCE={goods:[0.13,0.03],work:[0.13,0.03],place:[0.09,0.025],company:[0.09,0.025],city:[0.2,0],days:5};
export const ROUNDS=4,SHARE=1;
// people looked at between two yields of prepare()
const SLICE=100;

/* ---------- which goods a matter clearly moves ---------- */
export const MOVED=0.2;
const tableOf=(table,id)=>{let f=Object.hasOwn(table,id)?table[id]:1;for(const t of GOODS[id].tags)if(Object.hasOwn(table,t))f*=table[t];return f};
function movedGoods(direct,demand={}){
  const score={...direct};
  // what is wanted more is bought from those it is made from, and what is short leaves its makers short
  for(let i=BY_NEED.length-1;i>=0;i--){const id=BY_NEED[i];for(const j in GOODS[id].needs){score[j]=(score[j]||0)+GOODS[id].needs[j]*Math.max(0,(demand[id]||1)-1)}}
  for(const id of BY_NEED)for(const j in GOODS[id].needs)score[id]=(score[id]||0)+GOODS[id].needs[j]*(direct[j]||0);
  return new Set(Object.keys(score).filter(id=>score[id]>=MOVED));
}
const moves=new Map();
export function goodsMoved(story){
  const def=eventDef(story.about||story.event),key=def?def.id:story.regions.join();
  let set=moves.get(key);if(set)return set;
  const direct={},demand={};
  for(const id in GOODS){
    const from=GOODS[id].from||{};
    if(!def){direct[id]=story.regions.reduce((s,r)=>s+(from[r]||0),0)*0.5;continue}
    const d=tableOf(def.demand,id);demand[id]=d;
    let v=Math.max(Math.abs(d-1),Math.abs(tableOf(def.supply,id)-1));
    const on=[{id:def.id,part:'on',strength:1}];
    for(const r in def.regions)if(from[r])v+=from[r]*Math.abs(1-regionOutput(on,r,id)*regionRoad(on,r));
    direct[id]=v;
  }
  set=movedGoods(direct,demand);moves.set(key,set);
  return set;
}

/* ---------- why somebody would know a thing themselves ---------- */
const tavern=p=>p.kind==='keeper'&&/tavern/.test(p.role||'');
// what somebody deals in: the goods of their trade, and for a few people by hand what they bring in
const OWN_GOODS={farmer:['ordus','gaton'],laborer:['ordus','gaton'],fruitseller:['gobum']};
const dealt=new WeakMap();
const deals=p=>{let d=dealt.get(p);if(!d)dealt.set(p,d=dealsIn(p));return d};
function dealsIn(p){
  if(tavern(p))return [...goodsFor('wine'),...goodsFor('food')];
  if(p.kind==='keeper'||p.kind==='stall')return goodsFor(p.trade);
  return Object.hasOwn(OWN_GOODS,p.id)?OWN_GOODS[p.id]:[];
}
const WATER=['ships','boats','barges','tombships'];
// the regions a matter is about, as far as the roads and waters into the city go
const byWater=story=>story.regions.some(r=>WATER.includes(REGIONS[r].by)),byLand=story=>story.regions.some(r=>!WATER.includes(REGIONS[r].by));
const medicine=def=>Math.max(def.demand.medicine||1,def.demand.froughter_leaf||1)>=1.15;
const WORK={
  guard:(p,s,def)=>def?.kind==='war',
  royal:(p,s,def)=>def?.kind==='war',
  carter:(p,s)=>byLand(s),
  priest:(p,s,def)=>!!def&&(medicine(def)||def.id==='eclipse'||def.id==='lantern_feast'),
  sercie:(p,s,def)=>!!def&&medicine(def),
  scholar:(p,s,def)=>['college_terms','gadoscope_craze','eclipse'].includes(def?.id),
};
const OWN_WORK={
  ferryman:s=>s.regions.some(r=>REGIONS[r].by==='boats'),
  harbormaster:byWater,
  trader:s=>s.regions.includes('nefar'),
  fan:(s,def)=>def?.id==='barbitseum_games',
  farmer:(s,def)=>['ordus_blight','cold_snap'].includes(def?.id),
  laborer:(s,def)=>['ordus_blight','cold_snap'].includes(def?.id),
};
// where a matter happens in the city. HERE: it goes on in those streets; otherwise it is felt there first, at the gate or the water
export const HERE={canal_lock:['harbor','shipyard'],forge_fire:['smith'],fever:['slum'],barbitseum_games:['arena'],weddings:['noble','villa'],
  silk_fashion:['noble'],college_terms:['college'],gadoscope_craze:['college','noble'],jecooth_run:['harbor'],empty_nets:['harbor'],ordus_blight:['harbor']};
export function placesOf(story){
  const id=story.about||story.event;
  if(Object.hasOwn(HERE,id))return HERE[id];
  return [...(byWater(story)?['harbor','shipyard']:[]),...(byLand(story)?['gate']:[])];
}
// who a source's word goes to
export const AMONG={
  pilot:p=>p.district==='harbor'||p.district==='shipyard'||p.faction==='harbor',
  guard:p=>p.kind==='guard'||p.kind==='royal'||p.kind==='carter'||p.district==='gate',
  regular:tavern,
  singer:p=>p.kind==='child'||p.district==='slum',
  crier:p=>(p.kind==='keeper'||p.kind==='stall')&&!!p.square,
};
// a bit of city life: who it concerns (stories.js CITY: d district, t trade or tavern, k kind, f faction)
const tags=new Map(CITY.map(([head,,list])=>[head,list.split(' ').map(q=>q.split(':')).map(([k,v])=>[k,v.split(',')])]));
const concerns=(story,p)=>(tags.get(story.head)||[]).some(([k,v])=>k==='d'?v.includes(p.district):k==='k'?v.includes(p.kind):k==='f'?v.includes(p.faction):
  v.includes(tavern(p)?'tavern':p.trade));
const placed=new WeakMap();
export function reason(story,p){
  if(story.city)return concerns(story,p)?'city':null;
  const def=eventDef(story.about||story.event),mine=deals(p);
  if(mine.length){const moved=goodsMoved(story);if(mine.some(g=>moved.has(g)))return 'goods'}
  if(WORK[p.kind]?.(p,story,def)||Object.hasOwn(OWN_WORK,p.id)&&OWN_WORK[p.id](story,def))return 'work';
  let places=placed.get(story);if(!places)placed.set(story,places=placesOf(story));
  if(places.includes(p.district))return 'place';
  return AMONG[story.source](p)?'company':null;
}

/* ---------- who has it today ---------- */
// the shy, the tight-lipped and the forgetful have less to tell
export const openness=p=>{const t=traitsOf(p);return clamp(1+0.16*(t.talk-3)+0.08*(t.memory-3)-0.1*(t.tight-3),0.3,1.7)};
// days since this part of the matter began
export function age(story,day){
  if(story.city||!story.from)return 0;
  return clamp(day-(story.stage===0?story.from:story.stage===1?story.start:story.end+1),0,CHANCE.days);
}
export function createWord(book){
  const ids=Object.keys(book.people),at=new Map(ids.map((id,i)=>[id,i]));
  const folk=ids.map(id=>({...book.people[id],id})),traits=folk.map(traitsOf),open=folk.map(openness),num=ids.map(hashStr);
  // every tie both ways, with its own number and the chances of talk passing over it
  const near=folk.map(()=>[]);
  for(const t of book.ties){
    const a=at.get(t.a),b=at.get(t.b);if(a===undefined||b===undefined)continue;
    for(const [x,y] of [[a,b],[b,a]])near[x].push({to:y,n:hashStr(ids[x]+'>'+ids[y]),p:SHARE*shareChance(traits[x],traits[y],t.strength),tie:t});
  }
  const cache=new WeakMap();
  const tables=(market,day)=>{let days=cache.get(market);if(!days)cache.set(market,days=new Map());let m=days.get(day);
    if(!m){if(days.size>4)days.clear();days.set(day,m=new Map())}return m};
  // one story on one day, a step for the first hand and one for each round of talk
  function* work(market,day,story){
    const done=tables(market,day),key=story.thread+'|'+story.stage;
    if(done.has(key))return done.get(key);
    // a bit of city life is new every time it comes round; anything else is had for good, and by more as the days pass
    const h=hashStr(story.city?key+'|'+day:key),old=age(story,day),out=new Map(),list=[];
    const add=(i,via,hops,why)=>{out.set(ids[i],{via,hops,why});list.push(i)};
    let best=-1,bestR=Infinity,bestWhy='';
    for(let i=0;i<folk.length;i++){
      if(i%SLICE===0)yield;
      const why=reason(story,folk[i]);if(!why)continue;
      const [base,a_day]=CHANCE[why],r=hash2(num[i],h,1)/((base+a_day*old)*open[i]);
      if(r<1)add(i,'',0,why);else if(r<bestR){bestR=r;best=i;bestWhy=why}
    }
    // somebody always has it
    if(!list.length&&best>=0)add(best,'',0,bestWhy);
    const rounds=Math.min(ROUNDS,1+old);
    for(let round=0;round<rounds;round++){
      yield;
      for(let k=0,n=list.length;k<n;k++){
        const i=list[k],from=out.get(ids[i]);if(from.hops>=MAX_HOPS)continue;
        for(const e of near[i])if(!out.has(ids[e.to])&&hash2(e.n,h+round,2)<e.p)add(e.to,ids[i],from.hops+1,'');
      }
    }
    done.set(key,out);
    return out;
  }
  const table=(market,day,story)=>{const g=work(market,Math.floor(day),story);let q;do q=g.next();while(!q.done);return q.value};
  function* prepare(market,day){day=Math.floor(day);for(const s of stories(market,day)){yield* work(market,day,s);yield}}
  function holds(market,day,id){
    day=Math.floor(day);const out=[];
    for(const story of stories(market,day)){const q=table(market,day,story).get(id);if(q)out.push({story,...q})}
    return out;
  }
  // first hand before hearsay, and no two days alike in which of them comes first
  const knows=(market,day,id)=>holds(market,day,id)
    .sort((a,b)=>a.hops-b.hops||hashStr(`${a.story.thread}|${id}|${Math.floor(day)}`)-hashStr(`${b.story.thread}|${id}|${Math.floor(day)}`)).slice(0,MOST_KNOWN);
  const say=(market,day,id,held)=>{
    const p=book.people[id];if(!p)return '';
    let via=null;
    if(held.via){const t=book.ties.find(t=>t.a===held.via&&t.b===id||t.b===held.via&&t.a===id),v=book.people[held.via];
      via={name:v.short||v.name,kin:t?kinOf(t,held.via):''}}
    return tellLine(held.story,{...p,id},Math.floor(day),{...held,via});
  };
  return {table,holds,knows,say,prepare};
}

/* ---------- the words ---------- */
// what somebody is to the teller, only where the tie's own label says it (the label reads "a is <label> b")
const KIN={'is mother to':'mother','is daughter to':'daughter','is cousin to':'cousin','is a cousin of':'cousin'};
export const kinOf=(tie,from)=>KIN[tie.a===from?tie.label:tie.back]||'';

// {who}/{Who}: the source; {n}/{N}: the one it was had from; {t}: the story. first hand by why, then by a tie (near: one step from the source)
const L=s=>s.split('|');
export const WAYS={
  news:{
    goods:L('I sell the stuff, so I know. {t}|I buy it in, so I know. {t}|It is my trade, so I know. {t}'),
    work:L('It is my work to know this. {t}|My work puts me close to it. {t}|I see this in my work. {t}'),
    place:L('It is on my own street. {t}|I see it from my own door. {t}|Round my way you cannot miss it. {t}'),
    far:L('You see the signs of it round my way. {t}|It shows at my end of town first. {t}|Round my way you cannot miss it. {t}'),
    company:L('The crier was calling it. {t}|I heard the crier in the square. {t}|Have you heard? {t}'),
    city:L('This is from round my way. {t}|I know the people in this one. {t}|Have you heard? {t}'),
  },
  rumor:{
    goods:L('{Who} was saying this at my counter. {t}|I had this from {who}, buying from me. {t}'),
    work:L('{Who} told me this at work. {t}|I had this from {who} at my work. {t}'),
    place:L('{Who} was saying this in my street. {t}|I had this from {who} near my door. {t}'),
    company:L('I had this from {who}. {t}|{Who} was saying this. {t}|This is only what {who} says. {t}'),
    city:L('{Who} was saying this. {t}|I had this from {who}. {t}'),
  },
  via:{
    news:L('{N} told me this. {t}|I had this from {n}. {t}|{N} was telling me. {t}'),
    near:L('{N} had it from {who}. {t}|{N} told me what {who} said. {t}'),
    far:L('{N} told me. It began with {who}. {t}|I had this from {n}. It goes back to {who}. {t}'),
  },
  child:{news:L('Guess what! {t}|Did you know? {t}'),rumor:L('{Who} said this! {t}|I heard {who} say it. {t}'),
    viaNews:L('{N} told me! {t}|Guess what {n} said! {t}'),viaRumor:L('{N} says {who} said it! {t}|{N} told me! It was {who}. {t}')},
};
const cap=s=>s[0].toUpperCase()+s.slice(1);
export function tellLine(story,person,day,{why='company',via=null,hops=0}={}){
  const rumor=story.kind==='rumor',child=person.kind==='child';
  let list;
  if(child)list=WAYS.child[via?(rumor?'viaRumor':'viaNews'):story.kind];
  else if(via)list=WAYS.via[!rumor?'news':hops<2?'near':'far'];
  else{
    const far=!rumor&&why==='place'&&!Object.hasOwn(HERE,story.about||story.event);
    list=WAYS[story.kind][far?'far':why];
    // the crier only calls news
    if(!rumor&&why==='company'&&story.source!=='crier')list=WAYS.news.city;
  }
  const who=SOURCES[story.source].name,n=via?(via.kin?'my '+via.kin+' '+via.name:via.name):'';
  return list[hashStr(`${person.id}|${story.thread}|${Math.floor(day)}|way`)%list.length]
    .replace('{who}',who).replace('{Who}',cap(who)).replace('{n}',n).replace('{N}',n&&cap(n)).replace('{t}',()=>story.text);
}

// the board in a square: two or three of the day's stories. One of them moves prices, on about one day in four two; the rest are city bits
export function boardStories(market,day){
  day=Math.floor(day);
  const all=stories(market,day),h=s=>hashStr(`${market.salt}|${day}|board|${s}`);
  const order=list=>list.sort((a,b)=>h(a.thread)-h(b.thread));
  const priced=order(all.filter(s=>!s.city)),city=order(all.filter(s=>s.city));
  const n=Math.min(priced.length,h('two')%4===0?2:1),out=priced.slice(0,n);
  out.push(...city.slice(0,3-out.length));
  // never fewer than two
  if(out.length<2)out.push(...priced.slice(n,n+2-out.length));
  return out.sort((a,b)=>h('place'+a.thread)-h('place'+b.thread));
}
