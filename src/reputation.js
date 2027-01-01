// Reputation: what a place thinks of the crawler and of each of its own people, as a score from -100 to 100, and how each
// faction there regards them. Stealing and hurting lower it, charity and jobs raise it. It works with Gossip (src/gossip.js):
// a deed is news, and a score only moves as far as people KNOW. A crime nobody saw stays nameless until its target works it out.
// A crime that reaches the law puts a bounty on the doer: watched, then wanted, then an enemy of the state.
//
// This file is plain rules and data: no THREE, no page, no clock of its own, so any scene can use it and node can test it.
// A scene gives it a book (who has a faction, the factions, the people's own habits), a saved state, dice and (if it has one)
// its gossip web, then calls deed when something happens and tick when gossip spreads. See docs/reputation.md.
//
// An actor is 'crawler' (the player) or a person id of the book.
// book: {people:{id:{faction?, base?}}, factions:{id:{name, law?, friends?:[ids], rivals?:[ids]}}, habits?:[{by,kind,to?,text}]}
//   base is where a person's score starts and drifts back to (0 when left out); the crawler starts at 0 and does not drift.
// state (saved): see newReputation; cleanReputation tidies it on load.

import {clamp} from './lib/math.js';

export const DEEDS_MAX=40;      // the oldest deed falls off past this (what it already did stays done)
export const BOUNTY_MAX=99;
export const OWED_MAX=9;         // the most an unpaid rest of a fine leaves on the books: watched, so it cools off and nobody is chased
export const FOUND_OUT=0.12;    // one round's chance that the target of an unseen crime works out who did it
export const FOUND_ROUNDS=12;   // and only while the trail is this fresh
export const REPEAT_ROUNDS=12;  // the same good deed to the same person within this counts for less each time
export const HABIT=0.15;        // one round's chance that somebody in the place does one of their habits
export const DRIFT=0.02;        // how far a person's standing slips back to their base each round
export const COOL_ROUNDS=5;     // the crawler's bounty falls by 1 this often (never while an enemy of the state)
const TEXT_MAX=160,KEY_MAX=60,SAY_MAX=160;

// w: what it does to a score once everyone has heard; bounty: what the law puts on it (those are the crimes)
const D=(w,bounty)=>({w,tone:w<0?-1:1,...(bounty?{crime:true,bounty}:{})});
export const DEEDS={steal:D(-10,5),rob:D(-18,10),hurt:D(-14,8),kill:D(-45,40),threaten:D(-6,2),lie:D(-4),rude:D(-2),
  kind:D(2),play:D(2),help:D(4),charity:D(6),return:D(7),quest:D(8),amends:D(5)};
export const CRIME_NAMES={steal:'theft',rob:'robbery',hurt:'assault',kill:'murder',threaten:'threats'};
// "<who> <did> <whom>", for a deed told without words of its own and for the nameless news of an unseen crime
const DID={steal:'stole from',rob:'robbed',hurt:'hurt',kill:'killed',threaten:'threatened',lie:'lied to',rude:'was rude to',
  kind:'was kind to',play:'played with',help:'helped',charity:'gave charity to',return:'returned something to',quest:'did a job for',amends:'made amends with'};

// what the one the crawler did it to says of it, when nothing better is given (the dead say nothing)
const MINE={steal:'You stole from me.',rob:'You robbed me.',hurt:'You hurt me.',threaten:'You threatened me.',lie:'You lied to me.',rude:'You were rude to me.',
  kind:'You were kind to me.',play:'You played with me.',help:'You helped me.',charity:'You gave to me.',return:'You brought back what was mine.',quest:'You did a job for me.',amends:'You made amends with me.'};
export const WANTED=['clear','watched','wanted','enemy of the state'];
// lowest first. price: what a trader's price is multiplied by; feel: how someone feels about the actor before they have met
export const TIERS=[
  {id:'hated',label:'hated',price:1.5,feel:-3},
  {id:'disliked',label:'disliked',price:1.25,feel:-1},
  {id:'unknown',label:'little known',price:1,feel:0},
  {id:'liked',label:'well liked',price:0.95,feel:1},
  {id:'respected',label:'respected',price:0.9,feel:1},
  {id:'beloved',label:'beloved',price:0.8,feel:2}];
export const tierOf=s=>s<=-60?'hated':s<=-25?'disliked':s<10?'unknown':s<35?'liked':s<70?'respected':'beloved';
const tierFor=s=>TIERS.find(t=>t.id===tierOf(s));
export const priceFactor=s=>tierFor(s).price;
export const firstFeeling=s=>tierFor(s).feel;
export const willTrade=s=>tierOf(s)!=='hated';

// how far a deed has got when n people know of it
export const reachOf=n=>n<=0?0:Math.min(1,0.4+0.1*n);
// the chance PER SECOND that a guard recognizes someone at this wanted level; cover 0 (bare-faced) .. 1 (fully hidden)
export const recognizeChance=(level,{dist=Infinity,range=12,cover=0}={})=>
  ([0,0.05,0.25,0.6][level]||0)*Math.max(0,1-dist/range)*(1-clamp(cover,0,1));

const own=(o,k)=>!!o&&Object.prototype.hasOwnProperty.call(o,k);
const obj=v=>!!v&&typeof v==='object'&&!Array.isArray(v);
const num=(v,d=0)=>typeof v==='number'&&Number.isFinite(v)?v:d;
const int=(v,d=0)=>Math.max(0,Math.floor(num(v,d)));
// the same tidying gossip does, so a key asked of the web matches the one it kept
const str=(v,n)=>typeof v==='string'?v.replace(/[\u0000-\u001f<>]/g,' ').replace(/\s+/g,' ').trim().slice(0,n):'';
const isActor=(book,a)=>a==='crawler'||(typeof a==='string'&&own(book.people,a));
const baseOf=(book,a)=>own(book.people,a)?clamp(num(book.people[a]?.base),-100,100):0;

export function newReputation(){
  // round: reputation rounds so far; next: the next deed id
  // score: actor -> offset from their base; fac: actor -> {faction: score}; bounty: actor -> what the law has on them
  // deeds: [{id, k (kind), by, to, key (news key), t (text), w (weight after repeats), r (round), reach (0..1 applied),
  //   booked (the law has it), open (unseen crime: nobody knows who), paid? (settled: no longer counts toward the bounty)}]
  return {v:1,round:0,next:1,score:{},fac:{},deeds:[],bounty:{}};
}

// tidy a saved state against the book; junk is dropped rather than thrown at the player
export function cleanReputation(saved,book){
  const R=newReputation();if(!obj(saved)||saved.v!==1)return R;
  const F=book.factions||{},each=(o,fn)=>{if(obj(o))for(const [k,v] of Object.entries(o))fn(k,v)};
  R.round=int(saved.round);R.next=Math.max(1,int(saved.next,1));
  each(saved.score,(a,v)=>{const b=baseOf(book,a);if(isActor(book,a)&&num(v))R.score[a]=clamp(num(v),-100-b,100-b)});
  each(saved.fac,(a,m)=>{if(!isActor(book,a))return;each(m,(f,v)=>{if(own(F,f)&&num(v))(R.fac[a]??={})[f]=clamp(num(v),-100,100)})});
  each(saved.bounty,(a,v)=>{const n=Math.min(BOUNTY_MAX,int(v));if(isActor(book,a)&&n)R.bounty[a]=n});
  for(const d of Array.isArray(saved.deeds)?saved.deeds:[]){
    if(!obj(d)||typeof d.k!=='string'||!own(DEEDS,d.k)||!isActor(book,d.by))continue;
    const id=int(d.id),key=str(d.key,KEY_MAX);if(!id||!key)continue;
    const crime=!!DEEDS[d.k].crime;
    R.deeds.push({id,k:d.k,by:d.by,to:isActor(book,d.to)?d.to:'',key,t:str(d.t,TEXT_MAX),w:clamp(num(d.w),-100,100),r:int(d.r),
      reach:clamp(num(d.reach),0,1),booked:crime&&d.booked===true,open:crime&&d.open===true,...(d.paid===true?{paid:true}:{}),...(str(d.my,TEXT_MAX)?{my:str(d.my,TEXT_MAX)}:{})});
    R.next=Math.max(R.next,id+1);
  }
  R.deeds=R.deeds.slice(-DEEDS_MAX);
  return R;
}

// the engine for one place: book + state. rng is a 0..1 function (seeded in tests); web is the place's gossipWeb, or null;
// name(actor) gives a display name. caps: deed kind -> the score past which such deeds no longer lift the crawler (scores and factions).
export function reputation(book,R,{rng=Math.random,web=null,name,caps}={}){
  const P=book.people,F=book.factions||{};
  const valid=a=>isActor(book,a);
  const nameOf=a=>name?.(a)||(a==='crawler'?'The crawler':web&&own(P,a)?web.nameOf(a):a||'someone');
  const facOf=a=>own(P,a)&&own(F,P[a]?.faction)?P[a].faction:'';
  const laws=Object.keys(F).filter(f=>F[f].law);
  const isLaw=a=>laws.includes(facOf(a));

  const score=a=>valid(a)?Math.round(clamp(baseOf(book,a)+(own(R.score,a)?R.score[a]:0),-100,100)):0;
  const facRaw=(a,f)=>own(R.fac,a)&&own(R.fac[a],f)?R.fac[a][f]:0;
  const standing=a=>({score:score(a),tier:tierOf(score(a))});
  const faction=(a,f)=>{if(!own(F,f))return null;const s=Math.round(facRaw(a,f));return {score:s,tier:tierOf(s)}};
  const factionsOf=a=>Object.keys(F).map(id=>({id,name:F[id].name,law:!!F[id].law,...faction(a,id)}));
  const bounty=a=>valid(a)&&own(R.bounty,a)?R.bounty[a]:0;
  function wanted(a){
    const b=bounty(a);
    if(b>=30||(b>=10&&laws.some(f=>faction(a,f).score<=-60)))return 3;
    return b>=10?2:b>=4?1:0;
  }
  const crimesOf=a=>bounty(a)?[...new Set(R.deeds.filter(d=>d.by===a&&d.booked&&!d.paid).map(d=>d.k))]:[];

  function bumpScore(a,v){
    const b=baseOf(book,a);R.score[a]=clamp((own(R.score,a)?R.score[a]:0)+v,-100-b,100-b);
  }
  // as much of a gain as fits under a cap (a loss is never held back, and nothing already higher is lowered)
  const under=(v,now,cap)=>cap===undefined||v<=0?v:Math.max(0,Math.min(v,cap-now));
  function bumpFac(a,f,v,cap){
    if(!own(F,f))return;
    v=under(v,facRaw(a,f),cap);if(!v)return;
    (R.fac[a]??={})[f]=clamp(facRaw(a,f)+v,-100,100);
  }
  // a deed gets this much further (0..1): the doer's score and each faction's view move by that share of its weight
  function move(d,more){
    const v=d.w*more,theirs=facOf(d.to),cap=d.by==='crawler'?caps?.[d.k]:undefined;
    bumpScore(d.by,under(v,baseOf(book,d.by)+(own(R.score,d.by)?R.score[d.by]:0),cap));
    if(theirs){
      bumpFac(d.by,theirs,v,cap);
      for(const f of F[theirs].friends||[])bumpFac(d.by,f,v*0.5,cap);
      for(const f of F[theirs].rivals||[])bumpFac(d.by,f,-v*0.25);
    }
    const extra=DEEDS[d.k].crime?1:d.w>0?0.3:0;
    for(const f of laws)if(f!==theirs)bumpFac(d.by,f,v*extra,cap);
  }
  // count who knows a deed now, apply what is new, and book a crime the law has heard of (once).
  // seen: who saw it or worked it out, for a place with no web (or a witness the web did not keep)
  function apply(d,seen=[]){
    const knowers=[...new Set([...seen,...(web?web.whoKnows(d.key):[])])].filter(id=>id!==d.by);
    const before=score(d.by),reach=Math.max(d.reach,reachOf(knowers.length));
    const grew=reach>d.reach;
    if(knowers.length)d.open=false;
    if(grew){move(d,reach-d.reach);d.reach=reach}
    let booked=false;
    if(DEEDS[d.k].crime&&!d.booked&&knowers.some(isLaw)){
      d.booked=booked=true;
      R.bounty[d.by]=Math.min(BOUNTY_MAX,bounty(d.by)+DEEDS[d.k].bounty);
    }
    return {delta:score(d.by)-before,changed:grew||booked,booked};
  }
  function trim(){
    while(R.deeds.length>DEEDS_MAX){
      // a crime still on a poster is kept while anything else can go
      const i=R.deeds.slice(0,-1).findIndex(d=>!d.booked||d.paid);
      R.deeds.splice(i<0?0:i,1);
    }
  }

  // the news of a deed as it is learned: what the crawler did to somebody is theirs to say in the first person
  const itemOf=d=>{const my=d.by==='crawler'&&d.to&&own(P,d.to)&&(d.my||MINE[d.k]&&MINE[d.k]+' I have not forgotten.');
    return {key:d.key,text:d.t,about:d.by,tone:DEEDS[d.k].tone,...(my?{mine:{[d.to]:my}}:{})}};
  // something happened. mine: what the one it was done to says of it to the crawler. witnesses: the ids of the people who saw it. key: the news key, when the scene wants to choose it
  // (one happening, one key). Returns the deed's record plus delta, the change to the doer's score right now, or null.
  function deed({kind,by='crawler',to='',text,mine,witnesses=[],key}={}){
    if(typeof kind!=='string'||!own(DEEDS,kind)||!valid(by))return null;
    const K=DEEDS[kind],target=valid(to)&&to!==by?to:'';
    const seen=[...new Set(witnesses)].filter(id=>id!==by&&typeof id==='string'&&own(P,id));
    const whom=target?nameOf(target):'someone';
    const id=R.next++,t=str(text,TEXT_MAX)||str(nameOf(by)+' '+DID[kind]+' '+whom,TEXT_MAX);
    const repeats=K.tone>0?R.deeds.filter(d=>d.k===kind&&d.by===by&&d.to===target&&R.round-d.r<=REPEAT_ROUNDS).length:0;
    const d={id,k:kind,by,to:target,key:str(key,KEY_MAX)||str('rep-'+id+'-'+by+'-'+kind,KEY_MAX),t,w:K.w/(1+repeats),r:R.round,
      reach:0,booked:false,open:!!K.crime&&!seen.length,...(str(mine,TEXT_MAX)?{my:str(mine,TEXT_MAX)}:{})};
    R.deeds.push(d);trim();
    for(const w of seen)web?.learn(w,itemOf(d));
    if(d.open&&own(P,target)&&kind!=='kill')web?.learn(target,{key:'someone-'+id+'-'+target,text:'Someone '+DID[kind]+' '+whom,about:'',tone:0});
    const {delta}=apply(d,seen);
    return {...d,delta};
  }
  // gossip has moved on: apply what has spread. Returns [{deed, delta, booked}] for the deeds that changed.
  function refresh(){
    const out=[];
    for(const d of R.deeds){const c=apply(d);if(c.changed)out.push({deed:{...d},delta:c.delta,booked:c.booked})}
    return out;
  }
  function drift(){
    const slip=(o,k)=>{o[k]*=1-DRIFT;if(Math.abs(o[k])<0.05)delete o[k]};
    for(const a of Object.keys(R.score))if(a!=='crawler')slip(R.score,a);
    for(const a of Object.keys(R.fac))if(a!=='crawler')for(const f of Object.keys(R.fac[a]))slip(R.fac[a],f);
  }
  function cool(){
    const b=bounty('crawler');
    if(R.round%COOL_ROUNDS||!b||wanted('crawler')===3)return;
    if(b>1)R.bounty.crawler=b-1;
    else settle('crawler');
  }
  function settle(a){
    delete R.bounty[a];
    for(const d of R.deeds)if(d.by===a&&d.booked)d.paid=true;
  }
  // reputation rounds, one each time the scene's gossip spreads (after web.spread).
  // Returns {found: unseen crimes worked out, habits: what people did, changed: what spread (as refresh)}.
  function tick(rounds=1){
    const found=[],habits=[],changed=[];
    for(let i=0;i<rounds;i++){
      R.round++;
      for(const d of R.deeds){
        if(!d.open||!own(P,d.to)||R.round-d.r>=FOUND_ROUNDS||rng()>=FOUND_OUT)continue;
        d.open=false;
        web?.learn(d.to,itemOf(d));
        const {delta}=apply(d,[d.to]);
        found.push({...d,delta});
      }
      drift();cool();
      const list=book.habits||[];
      if(list.length&&rng()<HABIT){
        const h=list[Math.min(list.length-1,Math.floor(rng()*list.length))];
        const done=deed({kind:h.kind,by:h.by,to:h.to,text:h.text,witnesses:[h.to]});
        if(done)habits.push(done);
      }
      changed.push(...refresh());
    }
    return {found,habits,changed};
  }
  // the fine is paid (the scene takes the money): the bounty is cleared and the law thinks a little better of them.
  // left: what could not be paid; the crimes are settled all the same, and so much of it (OWED_MAX at most) stays on the books
  function payFine(a,{left=0}={}){
    const paid=bounty(a);if(!paid)return 0;
    settle(a);
    const rest=Math.min(OWED_MAX,paid,int(left));
    if(rest)R.bounty[a]=rest;
    for(const f of laws)bumpFac(a,f,5);
    return paid;
  }
  // one plain sentence of what people say, for the local AI or a profile
  function say(a){
    const who=str(nameOf(a),30),s=who+' is '+tierFor(score(a)).label+' here',level=wanted(a);
    if(!level)return s+'.';
    // the law that thinks the worst of them
    const f=laws.slice().sort((x,y)=>facRaw(a,x)-facRaw(a,y))[0];
    const law='the '+(str(F[f]?.name,30).replace(/^the /i,'')||'law');
    if(level===1)return s+'; '+law+' is watching '+who+'.';
    if(level===3)return s+'; '+law+' calls '+who+' an enemy of the state.';
    const wants=s+'; '+law+' wants '+who,crimes=crimesOf(a).map(k=>CRIME_NAMES[k]).join(', ');
    const full=wants+(crimes?' for '+crimes:'')+'.';
    return full.length<SAY_MAX?full:wants+' for several crimes.';
  }
  return {R,book,deed,refresh,tick,score,standing,faction,factionsOf,bounty,wanted,crimesOf,payFine,say};
}

// A saved state as plain data for a journal or profile page: the crawler's standing, how each faction sees them, the people
// they have met, what they have done and any wanted notice. Text is not escaped. Never throws and never changes saved.
//   met: person -> times met (gossip's met map); name: the crawler's; place: the place's name
// Returns {standing:{score,label}, factions:[{id,name,score,label,note?}], people:[{id,name,place,score,label}],
//   deeds:[{text,tone,at,place?}] the crawler's own, newest first (at: the round), wanted:[{id,place,by,text,reward?}]}
export function reputationView(saved,book,{met={},name='',place=''}={}){
  const B={people:obj(book?.people)?book.people:{},factions:obj(book?.factions)?book.factions:{}};
  const who=str(name,40),R=cleanReputation(saved,B);
  const rep=reputation(B,R,{name:a=>a==='crawler'?who||'The crawler':str(B.people[a]?.name,40)||a});
  const label=s=>tierFor(s).label;
  const level=rep.wanted('crawler'),laws=Object.keys(B.factions).filter(f=>B.factions[f].law);
  const note=['','They are watching you','You are wanted','An enemy of the state'][level];
  const factions=rep.factionsOf('crawler').map(f=>({id:f.id,name:f.name,score:f.score,label:label(f.score),...(f.law&&note?{note}:{})}));
  const people=Object.keys(obj(met)?met:{}).filter(id=>own(met,id)&&own(B.people,id)&&num(met[id])>0)
    .map(id=>({id,name:str(B.people[id].name,40)||id,place,score:rep.score(id),label:label(rep.score(id))}));
  const deeds=R.deeds.filter(d=>d.by==='crawler').reverse().map(d=>({text:d.t,tone:DEEDS[d.k].tone,at:d.r,...(place?{place}:{})}));
  const wanted=[];
  if(level>=2){
    const crimes=rep.crimesOf('crawler').map(k=>CRIME_NAMES[k]).join(', ');
    wanted.push({id:'wanted-'+(str(place,40).toLowerCase().replace(/[^a-z0-9]+/g,'-')||'place'),place,
      by:str(B.factions[laws[0]]?.name,40)||'The law',
      text:(who||'The crawler')+(level===3?' is an enemy of the state':' is wanted')+(crimes?' for '+crimes:'')+'.',reward:rep.bounty('crawler')});
  }
  return {standing:{score:rep.score('crawler'),label:label(rep.score('crawler'))},factions,people,deeds,wanted};
}
