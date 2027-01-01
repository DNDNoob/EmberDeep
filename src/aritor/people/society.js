// Gossip and reputation at work in Aritor (docs/aritor.md "Gossip and reputation"): what the townspeople see and pass on, talking with them,
// remarks in passing, alms, taking from a stall, news of street events, and the law (watch.js, posters.js). The rules are src/gossip.js and
// src/reputation.js, the people people/book.js, their words people/lines.js. No THREE and no page, so node can live a visit headless.
//   createSociety({P,life,book,saved,rng,save,say,snd,purse,takeGems,setil,earn,pay,today,name,face,put,posters,now,self,word}) ->
//     purse/takeGems: the gems. setil()/earn(n)->true/pay(n)->true: the city purse (false while there is none). today(): the city's day
//     word: the day's news as it is told (trade/trade.js word: {ask(personId), told(story,personId,via), town(text,personId)}) or null. The
//     talk button, a remark in passing and a spoken question give the player stories they have not heard; nobody cold to them tells any
//     self: who the crawler is in Ari (cleanSelf, ../self/self.js) or null. With it they go by that name, a few neighbors hear once that
//     somebody new is about, and how that people is first taken shades what they will tell (never the score, never turning anyone away)
//     {update(dt,me,ctx),deed(d),news(eventId,x,z),aimed,offer,fade,talkable(me),rep,web,watch,dispose}
//     offer: what a press would do just now, in a few words for the screen ('talk to Maren'), or ''
//     street: the player's hand among them (../street/crime.js), set by whoever makes it: pockets and the senseless take the press through here;
//     record(deed), cry(o,kind,else) and forget(id), when somebody else has a place in the book, are what it needs of this
//   talks, saveTalks: what was said, for the journal (talk-book.js); date() -> the day in words
//   pay(n) -> true: setil out of the player's purse, for a street child who leads the way (guide.js)
//   onHeard(key): a piece of gossip has just been told to the player. speech(personId,line) -> {line,note} how a line in another tongue sounds
//   Anybody can be talked with. adopt(o,me) -> true when the job board makes a lasting person of a passer-by (jobs/visit.js), who then speaks;
//   the rest (children, guards, those met once it has enough) are given an entry in the book for as long as they are about (passers.js)
//   me: {x,y,z,fx,fz,yaw,press,crouch}   ctx: {hour,watching,aloft,leaving,busy (the press is wanted by something else), quiet (no remarks: somebody
//   else is speaking)}
import {cleanFaces,cleanFace,FACES_KEPT} from '../../journal/faces-data.js';
import {gossipWeb,cleanGossip} from '../../gossip.js';
import {reputation,cleanReputation,tierOf,firstFeeling,priceFactor,willTrade,CRIME_NAMES,DEEDS} from '../../reputation.js';
import {saveBook,keepNames,nearestPerson} from './book.js';
import * as lines from './lines.js';
import {selfLine,selfWhat} from '../self/self.js';
import {cultureOf,NEWS,NEWCOMER,treatBand} from '../self/cultures.js';
import {createWatch} from './watch.js';
import {turnedTo} from '../street/rules.js';
import {createChat} from './chat.js';
import {createReplies} from './replies.js';
import {createAsking} from './asking.js';
import {createTalkBook} from './talk-book.js';
import {ADDED} from '../trade/trade.js';
import {asksWay,asksGuide} from './where.js';
import {paces} from './directions.js';
import {createGuide,price,halves} from './guide.js';
import {coinWords} from '../trade/coins.js';
import {GEM_SETIL} from '../config.js';
import {suggest} from '../../conversation.js';
import {createPassers,placeTalk,MARK} from './passers.js';
import {PLACE_SIGNS} from '../signs.js';
import {toWorld} from '../plan.js';
import {chunkAt} from '../config.js';
import {HOURS,dist} from '../events/kit.js';

export const SAVE_KEY='aritor';
export const GOSSIP_ROUND=40;
const TALK=2.3,STALL_TALK=3.2,LEAVE=4.2,STALL=2.3,REMARK_GAP=35,NEWS_ALOUD=0.3,HEAR=90,ASK=10,BODY=12;
// a gem is taken from a stall as so much coin; alms lift the city's regard no further than this
export const STALL_PAY=3,ALMS_MOST=20;
const STALLS_KEPT=300;
const WANTED_NEWS=['The City Guard has lost interest in you.','The City Guard is keeping an eye on you.',
  'You are wanted in Aritor. Your face is going up on the notice boards.','You are an enemy of the state. Every guard in Aritor knows it.'];
// what a hand can slip off each trade's stall
const GOODS={food:'a little pie',fish:'a dried fish',veg:'a ripe gobum',cloth:'a ribbon',books:'a small book',jewels:'a brass ring',arms:'a whetstone',
  tools:'an awl',rope:'a hank of twine',secondhand:'an old spoon',flowers:'a posy'};
const ALMS=['"Bless your door."','"That is supper. Thank you."','"You are kinder than most."','"May your road be short."'];
const LAW=['guard','royal'];
const HELD=['"There is something, but it is not for your ears yet."','"I know a thing. Ask me when I know you better."'];
const CAUGHT=['"That is the end of your run."','"Got you. Now the fine."','"You will not outrun the Guard."'];

const has=(o,k)=>Object.prototype.hasOwnProperty.call(o,k);
const idAt=(x,z)=>`at${x.toFixed(1)},${z.toFixed(1)}`;
const gems=n=>n+' gem'+(n===1?'':'s');
const seconds=text=>Math.max(3.5,Math.min(10,2.2+text.length*0.065));
const facing=(me,o,d=dist(o,me))=>d<0.7?1:((o.x-me.x)*me.fx+(o.z-me.z)*me.fz)/d;

// those with a part to play, who speak for themselves (tidewalk/, bardshow/, jobs/)
const STAGED=/^(tide-.*|bard|job:teller)$/;

export function createSociety({P,life,book,saved,rng=Math.random,save=()=>{},say=()=>{},snd=()=>{},pay=()=>false,talks=null,saveTalks=()=>{},date=()=>'',purse=()=>0,takeGems=()=>false,setil=()=>0,earn=()=>false,today=()=>0,
  name=()=>'',face=()=>null,put=()=>{},adopt=null,onHeard=()=>{},speech=null,faces=null,saveFaces=()=>{},posters=null,now=()=>Date.now(),exchange=null,onVoice=null,self=null,word=null,
  speakRow,listen,unlisten,more=null}){
  if(saved?.book)keepNames(book,saved.book,saved.gossip?.met);
  const people=book.people,person=id=>({...people[id],id});
  const crawler=()=>self?.name||name()||'the Delver';
  const Name=()=>{const n=crawler();return n[0].toUpperCase()+n.slice(1)};
  const G=cleanGossip(saved?.gossip,book),R=cleanReputation(saved?.rep,book);
  const web=gossipWeb(book,G,{rng,crawler});
  const rep=reputation(book,R,{rng,web,caps:{charity:ALMS_MOST},name:id=>id==='crawler'?Name():web.nameOf(id)});
  const tell=(text,s)=>{if(text)say(text,s??seconds(text))};
  // note: words after the line that are not part of it
  // the reply list open on somebody shows their line itself, so it is not captioned too
  const tellOf=(id,text,s,shown=text,sub)=>{if(!list.take(id,shown,'',sub))tell(text,s)};
  // how it sounds: another tongue comes garbled, or with a word on which one it was
  const heardIn=(id,line)=>speech?.(id,line)||{line,note:''};
  const quote=(id,line,s,note='',you='')=>{if(line){const r=heardIn(id,line);if(r.note)note=' ('+r.note+')'+note;const words='"'+r.line.replace(/^"|"$/g,'')+'"';said_.heard(id,r.line+(r.note?' ('+r.note+')':''));const text=(you&&'You: "'+you+'" ')+people[id].name+': '+words;tellOf(id,text+note,s??seconds(text+note),words+note)}};
  // what is said to and by them, for the journal: a talk is written down once the player has said something
  const said_=createTalkBook({saved:talks,save:v=>{if(!watching)saveTalks(v)},now}),stamp=id=>({where:people[id]?placeName(at.x,at.z):'',when:date()});
  const mine_=(id,text)=>{if(has(people,id))said_.said(id,people[id],text,stamp(id))};
  life.personOf=id=>book.at[id];
  const passers=createPassers({P,book});
  // everybody within reach, those the player has turned to before named too; and whether two of them are under one roof, on one floor
  const around=(x,z,r)=>{const list=life.near(x,z,r).filter(o=>!STAGED.test(o.id)&&!o.busy);for(const o of list)if(!o.person){const id=passers.known(o);if(id)o.person=id}return list};
  const roofOf=q=>P.storeAt?.(q.x,q.z)||P.homeAt?.(q.x,q.z)||null,level=(o,me)=>!Number.isFinite(o.y)||!Number.isFinite(me.y)||Math.abs(o.y-me.y)<1.7;
  const together=(o,me)=>level(o,me)&&roofOf(o)===roofOf(me);

  // how those met look, for the journal's portraits (journal/faces-data.js): written when first seen close, and again should they change
  const seenAs=cleanFaces(faces);let facesAt=0;
  function noteFaces(me){
    let fresh=false;
    for(const o of life.near(me.x,me.z,15)){
      const id=o.person;if(!id||!(G.met[id]>0))continue;   // (only the book's own people have a page there)
      const from=cleanFace(life.lookOf?.(o.id));if(!from||String(seenAs.get(id))===String(from))continue;
      seenAs.delete(id);seenAs.set(id,from);fresh=true;
    }
    while(seenAs.size>FACES_KEPT)seenAs.delete(seenAs.keys().next().value);
    if(fresh)saveFaces({v:1,faces:Object.fromEntries(seenAs)});
  }
  let street=null,t=0,roundAt=0,watching=false,gone=false,fade=0,aimed=null,look=0,talk=null,remarkAt=8,remarkLook=1,remarked='',asked=null;
  const visit={met:new Map(),alms:new Set(),told:new Set(),asked:new Set()};
  // the stalls robbed this city day, kept with the save: {day, at: the stalls' spots}
  const looted=(()=>{const s=saved?.stalls,day=Number.isInteger(s?.day)&&s.day>=0?s.day:-1;
    return {day,at:new Set(day<0||!Array.isArray(s.at)?[]:s.at.filter(k=>typeof k==='string'&&/^at-?\d{1,5}\.\d,-?\d{1,5}\.\d$/.test(k)).slice(-STALLS_KEPT))}})();
  // those robbed today (yesterday's are forgotten)
  const robbed=()=>{const d=Math.floor(today());if(d!==looted.day){looted.day=d;looted.at.clear()}return looted.at};

  // who has just arrived: told once for each identity, kept with the save
  const people_=self&&cultureOf(self.people),who=people_?self.at+':'+self.name:'';
  let newcomer=typeof saved?.newcomer==='string'?saved.newcomer:'',fresh=false,welcomes=0;
  function arrive(me){
    if(!who||newcomer===who)return;
    newcomer=who;fresh=true;
    const close=Object.entries(people).map(([id,p])=>[id,Math.hypot(p.x-me.x,p.z-me.z)]).sort((a,b)=>a[1]-b[1]).slice(0,rng()<0.5?2:3);
    const text=NEWS[Math.floor(rng()*NEWS.length)].replace('{who}',()=>selfLine(self,124));
    for(const [id] of close)web.learn(id,{key:'self-'+who,text,about:'crawler',tone:0});
  }

  function persist(){if(watching)return;const kept=passers.forget(G);save({v:1,gossip:kept,rep:passers.forget(R),book:saveBook(book,kept),talk:passers.forget(chat.memories()),...(newcomer?{newcomer}:{}),...(looted.at.size?{stalls:{day:looted.day,at:[...looted.at].slice(-STALLS_KEPT)}}:{})})}
  const districtOf=(x,z)=>P.districtAt?.(x,z)||'';

  /* ---------- the law ---------- */
  const mine=()=>({level:rep.wanted('crawler'),bounty:rep.bounty('crawler')});
  let lastLaw=mine(),posted='';
  function posterState(){
    const {level,bounty}=mine(),crimes=level<2?[]:rep.crimesOf('crawler').map(k=>CRIME_NAMES[k]),key=level<2?'':JSON.stringify([crawler(),crimes,bounty,level>=3]);
    if(key===posted)return;posted=key;
    posters?.show(key?{face:face(),name:Name(),crimes,bounty,enemy:level>=3}:null);
  }
  // say what changed: a crime worked out or booked, or the wanted level
  function lawNews(found=[]){
    const now_=mine(),out=[];
    for(const d of found)if(d.by==='crawler'&&has(people,d.to))out.push(web.shortOf(d.to)+' worked out it was you.');
    if(now_.level!==lastLaw.level)out.push(WANTED_NEWS[now_.level]);
    else if(now_.bounty>lastLaw.bounty)out.push('The City Guard has heard. Your bounty is '+gems(now_.bounty)+'.');
    lastLaw=now_;if(out.length)say(out.join(' '),4.5);
    posterState();
  }

  /* ---------- who saw ---------- */
  const posts=book.posts?.guard||[];
  const sergeant=at=>{let best=null,d=1e9;for(const p of posts){const q=dist(p,at);if(q<d){d=q;best=p.captain}}
    return best||nearestPerson(book,at.x,at.z,{kind:'guard'})?.[0]||''};
  const nearestKeeper=at=>{const q=nearestPerson(book,at.x,at.z,{kind:['keeper','stall']});return q?.[0]&&q[1]<=HEAR?q[0]:''};
  // a life id (or a person id) -> the person, given who is about
  const resolve=(id,around)=>{const p=around.get(id)?.person||(has(book.at,id)?book.at[id]:id);return has(people,p)?p:''};

  // something the player did. to and witnesses are life ids or person ids; text is third person with {name}
  function deed({kind,to='',text='',mine,witnesses=[],key}={},at=here){
    if(watching||gone)return null;
    const around=new Map(life.near(at.x,at.z,30).map(o=>[o.id,o])),target=to?resolve(to,around):'',seen=new Set();
    let passers=false;
    for(const w of witnesses){
      const p=resolve(w,around);if(p){seen.add(p);continue}
      const o=around.get(w);
      if(o?.faction==='city'){const s=sergeant(o);if(s)seen.add(s)}
      else if(o?.faction==='royal'){if(has(people,'royalcaptain'))seen.add('royalcaptain')}
      else{passers=true;if(DEEDS[kind]?.crime)saw.add(w)}
    }
    // passers-by are nobody in particular: what they saw is street talk that reaches the nearest shopkeeper
    if(passers){const k=nearestKeeper(at);if(k)seen.add(k)}
    // the dead saw nothing, and nobody is a witness to their own death
    for(const p of seen)if(street?.dead?.(p)||kind==='kill'&&p===target)seen.delete(p);
    const words=String(text).replace(/^\{name\}/,Name()).replace(/\{name\}/g,crawler());
    const r=rep.deed({kind,by:'crawler',to:target,text:words||undefined,mine,witnesses:[...seen],key});
    lawNews();persist();
    return r;
  }

  /* ---------- street events make news ---------- */
  function placeName(x,z){
    let m=null,d=80;for(const q of P.markets||[]){const e=Math.hypot(q.x-x,q.z-z);if(e<d){d=e;m=q}}
    const sign=m&&PLACE_SIGNS[m.trade==='fish'?'fishmarket':'m.'+m.trade];
    return sign?'the '+sign[0]:'the '+(PLACE_SIGNS['d.'+districtOf(x,z)]?.[0]||'city');
  }
  // said: {text,tone} in place of the usual words (how it came out), with @ for where
  function news(eventId,x,z,said=null){
    if(watching||gone)return;
    const close=Object.entries(people).map(([id,p])=>[id,Math.hypot(p.x-x,p.z-z)]).filter(q=>q[1]<=70&&!street?.dead?.(q[0])).sort((a,b)=>a[1]-b[1]).slice(0,rng()<0.5?2:3);
    if(!close.length)return;
    const n=said?.text?{text:said.text.replace('@',placeName(x,z)),tone:said.tone||0}:lines.eventNews(eventId,placeName(x,z));if(!n?.text)return;
    const key='ev-'+eventId+(said?'-end':'')+'-'+Math.round(x)+'-'+Math.round(z)+'-'+G.round;
    for(const [id] of close)web.learn(id,{key,text:n.text,tone:n.tone});
    persist();
  }

  /* ---------- talk ---------- */
  // who has a reason to know the player is wanted (from wanted level 2): the law; whoever saw, suffered or has heard of a crime of
  // theirs that is not paid for; anybody a short walk from a poster that is still up; and whoever has once sent them away this visit
  const recognized=new Set(),saw=new Set();   // person ids; bodies of passers-by who saw a crime
  const settled=()=>{recognized.clear();saw.clear()};
  // the body they are in just now, if it is about
  const bodyOf=id=>around(here.x,here.z,BODY).find(q=>q.person===id);
  const heardCrime=id=>{
    const crimes=new Set(rep.R.deeds.filter(d=>d.by==='crawler'&&!d.paid&&DEEDS[d.k].crime).map(d=>d.key));
    return !!G.knows[id]?.some(x=>crimes.has(G.news[x.n]?.k));
  };
  // id: the person ('' for a passer-by nobody has turned to yet); o: their body, where the caller has it
  function aware(id,o){
    if(rep.wanted('crawler')<2)return false;
    if(recognized.has(id))return true;
    const p=has(people,id)?people[id]:null;o??=p?bodyOf(id):undefined;
    if(LAW.includes(p?.kind)||LAW.includes(p?.faction)||o?.faction==='city'||o?.faction==='royal'||saw.has(o?.id)||heardCrime(id))return true;
    const q=o||p;return !!q&&!!posters?.near(q.x,q.z);
  }
  // (somebody who has turned them away knows the face from then on, poster or no poster)
  const recognize=(id,o)=>{if(aware(id,o))recognized.add(id)};
  // to somebody who has no way of knowing, the player is not wanted at all
  const context=(id,o)=>{const score=rep.score('crawler'),level=rep.wanted('crawler');return {score,tier:tierOf(score),level:level>=2&&!aware(id,o)?0:level,met:G.met[id]|0,name:crawler(),rng,district:districtOf(people[id].x,people[id].z)}};
  const hated=()=>!willTrade(rep.score('crawler'));
  // no dealing at all: the city hates them, or they are an enemy of the state
  const shut=()=>hated()||rep.wanted('crawler')>=3;
  // sent away: whoever it is says so and the talk ends there (a child being paid to lead the way has that to finish)
  const shunned=(id,o)=>hated()||!(guide?.on&&guide.person===id)&&aware(id,o);
  // somebody who thinks little of the player keeps the news to themselves
  const mute=id=>hated()||aware(id)||['disliked','hated'].includes(tierOf(rep.score('crawler')));
  // the next story of theirs the player has not heard: {line,note}, taken as heard; or null
  function story(id){
    if(mute(id))return null;
    const w=word?.ask(id);if(!w)return null;
    // had from somebody they know: that tie is now known to the player
    if(w.via)web.revealTie(id,w.via);
    return {line:w.line,note:word.told(w.story,id,w.via)};
  }
  // the talk button: they greet, and the reply list opens (replies.js): what to say, their news, themselves, who they know
  function speak(o,me){
    if(!o.person&&!aware('',o)&&adopt?.(o,me))return;
    const id=o.person??=passers.id(o),p=person(id);
    if(!talk||talk.person!==id)talk={person:id};
    talk.x=o.x;talk.z=o.z;life.attend?.(o.id,me.x,me.z,6);
    if(shunned(id,o)){
      talk.greeted=false;recognize(id,o);
      if(shut()){refuse(id);return}
      list.close();chat.cancel();quote(id,lines.greeting(p,context(id,o)));return;
    }
    // the list opens on them; a greeting once, until the player has walked off. Somebody met for the first time speaks when they are ready
    // (jobs/visit.js): a player who has walked off by then just hears the line
    const greeted=talk.greeted;talk.greeted=true;
    if(dist(o,me)<=LEAVE)list.open(id,{o,name:p.name,line:greeted?talk.line||'':''});
    if(greeted)return;
    chat.cancel();
    const m=meet(id);
    // somebody talked with on an earlier visit, and still glad of it, greets from what they remember
    const known=!m.first&&G.met[id]>1&&chat.metBefore(id)&&['plain','warm','dear'].includes(lines.bandOf(context(id,o)));
    const line=known?chat.hello(id):lines.greeting(p,context(id,o));
    if(line){
      chat.noted(id,line);
      const r=heardIn(id,line);said_.greet(id,r.line);const words='"'+r.line.replace(/^"|"$/g,'')+'"',note=r.note?' ('+r.note+')':'';
      // the first time of all: who they are
      if(m.first&&!r.line.toLowerCase().includes(p.role.toLowerCase()))tellOf(id,p.name+', '+p.role+': '+words+note,undefined,words+note,p.role);else quote(id,line);
      talk.line=words+note;
    }
    persist();
  }
  // what else there is to ask them: only what still has something behind it
  function topics(id){
    const out=[],m=visit.met.get(id);
    if(!mute(id)&&(word?.ask(id)||web.nextFor(id)))out.push({key:'news',label:'Heard any news?'});
    if(m?.detail&&!visit.told.has(id))out.push({key:'about',label:'Tell me about yourself'});
    if(web.hasTie(id))out.push({key:'who',label:'Who do you know around here?'});
    // the way somewhere; a street child also takes one there, and one who is doing so has only that on their mind
    if(guide.on&&guide.person===id)return guide.owed?[]:[{key:'far',label:'How far is it?'},{key:'enough',label:'This is far enough. Thank you'}];
    const last=asking?.last;
    if(!guide.on&&list.person?.kind==='urchin')out.unshift(...(last?[{key:'hire:'+last.key,label:'Take me to '+last.the}]:[]),{key:'hire',label:'Take me somewhere, for a coin'});
    out.push({key:'way',label:'Where can I find…?'});
    if(gives(list.person))out.unshift({key:'alms',label:'Give them a gem'});
    for(const q of more?.topics(id)||[])out.unshift({key:'+'+q.key,label:q.label});
    return out;
  }
  function topic(key,label=''){
    const id=list.id,p=person(id),m=visit.met.get(id);
    if(shunned(id)){refuse(id);return}
    chat.cancel();
    // the way somewhere: a list within the list, and then the asking
    {const m=/^(way|hire)(?:([>:])(.*))?$/.exec(key);if(m){
      const [,to,sort,rest='']=m;
      if(sort!==':'){const last=ask().last,L=ask().menu(rest,here).map(r=>({key:to+(r.key[0]==='>'?'':':')+r.key,label:r.label}));list.menu(!rest&&last&&!L.some(r=>r.key===to+':'+last.key)?[{key:to+':'+last.key,label:last.a[0].toUpperCase()+last.a.slice(1)+', again'},...L]:L);return}
      const want=ask().want(rest);if(want){list.menu([]);list.you('');mine_(id,to==='hire'?'Take me to '+want.the+'.':'Where can I find '+want.a+'?');askWay(id,list.person,want,to==='hire')}return}}
    if(key!=='alms'&&key!=='enough')mine_(id,label);
    if(key==='deal'){strike();return}
    if(key==='alms'){const o=list.person;list.close();alms(o,at);return}
    if(key==='far'){said_.heard(id,guide.far());tellOf(id,'"'+guide.far()+'"');return}
    if(key==='enough'){list.close();guide.dismiss();return}
    list.you('');
    // what a place adds of its own (arena/school.js): {line} said and the list stays, or null when it has gone on to something else
    if(key[0]==='+'){const r=more?.pick(id,key.slice(1));if(!r)list.close();else if(r.line){chat.noted(id,r.line);quote(id,r.line,undefined,r.note||'')}persist();return}
    if(key==='about'){visit.told.add(id);said_.heard(id,m.detail,{aside:true});tellOf(id,m.detail)}
    else if(key==='news'){
      // the day's stories first, one a time, until they have none left
      const s=story(id);
      if(s)quote(id,s.line,undefined,s.note);
      else{
        // at first, a people is taken a little more or less warmly
        const lean=people_&&(G.met[id]|0)<=1?Math.round(people_.treat*2):0;
        const n=web.tell(id,{roll:1+Math.floor(rng()*20),feel:firstFeeling(rep.score('crawler'))+lean});
        if(n?.held)quote(id,HELD[Math.floor(rng()*HELD.length)]);
        else if(n){quote(id,n.line);word?.town(n.line,id);onHeard(n.item.k)}
      }
    }else{
      const tie=web.revealTie(id);if(tie)said_.heard(id,web.tieLine(tie,id)+'.'+(tie.note?' '+tie.note:''),{aside:true});if(tie)tellOf(id,web.tieLine(tie,id)+'.'+(tie.note?' '+tie.note:''));
    }
    persist();
  }
  /* ---------- the way somewhere (./asking.js), and being taken there (./guide.js) ---------- */
  // (made the first time anybody asks: the city's buildings are all in by then)
  let asking=null,bargain=null,showing=0,told=null;
  const ask=()=>asking??=createAsking({P,person,context,feel:id=>chat.memory(id).feel,rng});
  const guide=createGuide({life,streets:{mark:(...a)=>ask().streets.mark(...a)},tighten:w=>ask().ways.tighten(w),pay,snd,rng,say:(text,s)=>tell(text,s),
    cheat:()=>deed({kind:'lie',to:guide.person,text:'{name} cheated a street child out of what was owed',witnesses:life.near(here.x,here.z,12).map(q=>q.id)})});
  const answer=(id,line,s,you='')=>{chat.noted(id,line);quote(id,line,s,'',you);persist()};
  // o: whoever is asked ({id,x,z,kind}); lead: to be taken there; you: the player's own words, where they were spoken
  function askWay(id,o,want,lead=false,you=''){
    const A=ask(),why=A.wont(id);bargain=null;
    if(why){answer(id,A.no(id,why),undefined,you);return}
    list.thinking(id);
    A.start(id,want,{who:{x:o.x,z:o.z},me:{x:here.x,y:at.y,z:here.z},done(r){
      const f=r.found,child=o.kind==='urchin',cap=s=>s[0].toUpperCase()+s.slice(1);
      if(child&&lead&&f&&!f.here){
        const cost=f.way?price(f.len):0;
        if(cost&&f.len>25){
          const [now_,rest]=halves(cost);answer(id,`${cap(want.the)}? I know it! ${cap(paces(f.len))}, that is ${coinWords(cost)}. ${cap(coinWords(now_))} now, and ${coinWords(rest)} when we are there.`);
          bargain={id,o,found:f,cost,now:now_};list.menu([{key:'deal',label:'Deal. ('+coinWords(now_)+' now)'},{key:'way:'+want.key,label:'Just tell me the way'}]);return;
        }
        if(!cost)r={...r,text:'All the way there? My legs would fall off! '+r.text};
      }
      // somebody grown who was asked to come along, or who sends one a long way
      const away=P.districtAt?.(here.x,here.z)==='village',more=away?'':lead&&!child?' I cannot walk you there. Give a street child a coin or two, they know every corner.':!child&&f?.way&&f.len>350&&f.len<1200&&rng()<0.35?' Or give a street child a coin or two to take you.':'';
      const text=r.text+more,s=Math.min(16,4+text.length*0.055);
      answer(id,text,s,you);
      if(f&&!f.here)said_.way({to:f.site.name&&!want.one&&f.site.store?f.site.name.split(',')[0]+', '+want.a:want.the,text:r.text,from:A.streets.mark(at.x,at.z,24)?.name||''},people[id],stamp(id));
      if(list.id===id)told={id,text:people[id].name+': "'+text+'"',s:Math.max(9,s),t};
      if(r.at&&life.show?.(o.id,r.at.x,r.at.z,3.5))showing=t+3.5;
    }});
  }
  // a hand shaken on it: the first half now
  function strike(){
    const q=bargain,id=list.id;bargain=null;list.menu([]);if(!q||q.id!==id)return;
    if(!life.urchins?.list.some(k=>k.id===q.o.id)||guide.on){answer(id,'Oh. Never mind, then.');return}
    if(!pay(q.now)){answer(id,'Show me the coin first. Stones, I thought so.');return}
    snd('aritorCoin');told=null;list.close();guide.hire(q.o,{person:id,name:people[id].short||people[id].name,found:q.found,cost:q.cost});persist();
  }
  // they will not talk any more: the list shuts and they say so
  function refuse(id){recognize(id);list.close();chat.cancel();quote(id,lines.refusal(person(id),context(id)))}
  // a sentence picked or typed, put to the person the list is open on
  function sayTo(text){
    const o=list.person;
    if(shunned(list.id)){refuse(list.id);return}
    chat.ask(o,at,text);persist();
  }
  const list=createReplies({
    suggest(id,line){
      const persona=chat.personaOf(id),memory=chat.memory(id),last=String(line||'').replace(/^"/,'').replace(/"( \([^()]*\))?$/,'');
      // after a topic's answer, which is not among what they remember, the replies still follow on from it
      const log=last?[...memory.log,{who:'npc',text:last}]:memory.log;
      return suggest(persona,{...memory,log},rng,{offline:!chat.ai}).map(x=>x.label);
    },
    topics,say:sayTo,type:sayTo,topic,speakRow,listen,closed:()=>{unlisten?.();bargain=null;asking?.cancel();
    // the way as it was told stays up while the player sets off
    if(told&&t-told.t<90){const q=told;told=null;tell(q.text+(said_.note()?ADDED:''),q.s)}}});
  const meet=id=>visit.met.get(id)||(visit.met.set(id,web.meet(id)),visit.met.get(id));
  // what this one has heard about the player
  const knownOf=id=>(G.knows[id]||[]).map(x=>G.news[x.n]).filter(n=>n?.a==='crawler').map(n=>n.t);

  /* ---------- alms ---------- */
  const gives=o=>o?.kind==='urchin'&&purse()>=1&&!visit.alms.has(o.id)&&life.urchins?.asks(o.id);
  function alms(o,me){
    visit.alms.add(o.id);life.attend?.(o.id,me.x,me.z,4);
    if(!(purse()>=1&&takeGems(1))){visit.alms.delete(o.id);tell('You have nothing to give. They shrug and wish you well anyway.');return}
    snd('gem');const thanks=lines.THANKS[o.kind]||ALMS;tell('You give a gem. '+thanks[Math.floor(rng()*thanks.length)]);life.glad?.(o.id);
    const witnesses=life.near(me.x,me.z,12).map(q=>q.id);
    deed({kind:'charity',to:o.person||'',text:o.kind==='urchin'?'{name} gave a gem to the street children':'{name} gave a gem to someone begging in the street',witnesses},me);
  }

  /* ---------- the stalls ---------- */
  // the stall the player stands before (the customer's side), looking at it, with whoever keeps it
  function stallAt(me){
    // the props of the chunks within a few paces
    const chunks=new Set();for(const dx of [-4,4])for(const dz of [-4,4]){const c=chunkAt(me.x+dx,me.z+dz);if(c>=0)chunks.add(c)}
    const props=[...chunks].flatMap(c=>P.props[c]||[]);
    for(const p of props){
      if(p.kind!=='stall'||!p.trade)continue;
      const dx=me.x-p.x,dz=me.z-p.z,d=Math.hypot(dx,dz);if(d>STALL)continue;
      const c=Math.cos(p.yaw),s=Math.sin(p.yaw);
      if(dx*s+dz*c>-0.6||Math.abs(dx*c-dz*s)>1.8||-(dx*me.fx+dz*me.fz)/(d||1)<0.6)continue;
      const [kx,kz]=toWorld(p,0,0.95);
      for(const q of props){
        if(q.kind!=='spot'||q.act!=='keep'||Math.hypot(q.x-kx,q.z-kz)>0.9)continue;
        const keeper=book.at[idAt(q.x,q.z)];if(keeper)return {p,keeper,spot:idAt(q.x,q.z),key:idAt(p.x,p.z)};
      }
    }
    return null;
  }
  function pocket(st,me,hour){
    robbed().add(st.key);
    const around=life.near(st.p.x,st.p.z,6);
    // whoever is turned this way may see; the dark and a tight crowd help the thief
    const eyes=around.filter(o=>turnedTo(o,me));
    const dim=hour===HOURS.dusk||hour===HOURS.eclipse?0.6:hour===HOURS.night?0.45:1,crowd=around.filter(o=>Math.hypot(o.x-me.x,o.z-me.z)<3).length>=4?0.65:1;
    let unseen=1;for(const o of eyes)unseen*=1-(o.person===st.keeper?0.65:0.3)*dim*crowd;
    const seen=rng()<1-unseen,thing=GOODS[st.p.trade]||'something small';
    // coin for it, into the city purse (nothing while there is no purse to take it)
    const got=earn(STALL_PAY)?' (+'+coinWords(STALL_PAY)+')':'';
    const none=street?.dead?.(st.keeper);
    deed({kind:'steal',to:none?'':st.keeper,text:'{name} took '+thing+' from '+web.shortOf(st.keeper)+'\'s stall',mine:'You took '+thing+' from my stall. I have not forgotten.',witnesses:seen?eyes.map(o=>o.id):[]},me);
    if(seen){
      snd('aritorShout');if(!none)life.attend?.(st.spot,me.x,me.z,6);
      const line=!none&&lines.reaction(person(st.keeper),'steal',context(st.keeper))||'Thief! I saw that!';
      tell((none?'Somebody':web.shortOf(st.keeper))+': "'+line+'" You pocket '+thing+'.'+got);
    }else tell('You slip '+thing+' into your pocket. Nobody calls out.'+got);
  }

  /* ---------- paying the fine ---------- */
  // gems first, then coin for the rest at so much a gem: what was taken and how many gems' worth is still owing
  function collect(owed){
    let g=Math.min(owed,Math.max(0,Math.floor(purse())));
    if(g&&!takeGems(g))g=0;
    let coin=Math.min((owed-g)*GEM_SETIL,Math.max(0,Math.floor(setil())));
    if(coin&&!pay(coin))coin=0;
    return {took:[g?gems(g):'',coin?coinWords(coin):''].filter(Boolean).join(' plus '),left:Math.ceil(((owed-g)*GEM_SETIL-coin)/GEM_SETIL)};
  }
  function fine(o,me){
    const owed=rep.bounty('crawler'),who=(o.person&&people[o.person]?.name)||(o.faction==='royal'?'King\'s Guard':'Guard');
    life.attend?.(o.id,me.x,me.z,6);
    if(!asked||asked.id!==o.id||t-asked.t>ASK){asked={id:o.id,t};tell(who+': "There is a fine of '+gems(owed)+' against your name. Hand it over and it is forgotten. Well?"',6);return}
    asked=null;
    if(Math.max(0,Math.floor(purse()))+Math.floor(setil()/GEM_SETIL)<owed){tell(who+': "You do not have '+gems(owed)+'. Come back when you do."');return}
    const {took,left}=collect(owed);if(left){tell(who+': "That is not all of it. Come back when you have it."');return}
    rep.payFine('crawler');settled();snd('seal');lastLaw=mine();watch.end();posterState();persist();
    tell(who+': "Paid, '+took+'. Your name is struck off. Keep it that way."');
  }

  /* ---------- caught ---------- */
  function caught(){
    const owed=rep.bounty('crawler'),{took,left}=collect(owed);
    rep.payFine('crawler',{left});settled();lastLaw=mine();street?.clear();
    // (a guard a blow brought, and nothing on the books: a warning, and they let go)
    if(!owed){const o=life.near(here.x,here.z,4).find(q=>q.faction);tell(((o?.person&&people[o.person]?.name)||'Guard')+': "Keep your hands to yourself. Next time there is a fine."',5);snd('seal');persist();return}
    let g=null,d=1e9;for(const p of P.places){if(p.id!=='townmark'||p.mark!=='guardhouse')continue;const e=dist(p,here);if(e<d){d=e;g=p}}
    let id='';
    if(g){const [x,z]=toWorld(g,0,-g.d/2-2.6);put(x,z,Math.atan2(g.x-x,-(g.z-z)));id=sergeant(g)}
    fade=1;talk=null;snd('seal');posterState();persist();
    const who=has(people,id)?people[id].name:'The sergeant';
    tell(who+': '+CAUGHT[Math.floor(rng()*CAUGHT.length)]+' '+(!left?'They take '+took+' for your fine.':(took?'They take all you have, '+took+'.':'Your purses are empty.')+' The rest, '+gems(rep.bounty('crawler'))+', stays on the books.'),6);
  }
  const watch=createWatch({P,life,rng,say:tell,shout:()=>snd('aritorShout'),nameOf:id=>people[id]?.name,caught,lost:()=>street?.escaped?.(),stealth:()=>street?.stealth|0});

  /* ---------- open talk: out loud, and the small talk after the button's steps ---------- */
  const chat=createChat({book,P,life,near:around,who:o=>o.person||passers.id(o),together,web,exchange,onVoice,saved:saved?.talk,rng,now,say:tell,quote,name:()=>self?.name||name(),what:()=>selfWhat(self),shut:id=>shunned(id),seconds,knownOf,meet,persist,
    refusal:p=>{recognize(p.id);return lines.refusal(p,context(p.id))},band:id=>lines.bandOf(context(id)),deed:d=>deed(d),chasing:()=>watch.W.chasers.map(c=>c.id),news:story,panel:()=>list,heard:heardIn,wrote:(id,w,text)=>w==='me'?mine_(id,text):said_.heard(id,text),
    way:(id,text,q)=>{const want=asksWay(text)&&ask().find(text);if(!want)return false;const o=life.near(q.x,q.z,3).find(k=>k.id===q.life)||{id:q.life,x:q.x,z:q.z};later=()=>{mine_(id,text);askWay(id,o,want,asksGuide(text),text)};return true}});
  let later=null;   // (asked in the middle of the talk's own step: answered at its next)

  /* ---------- what a press would do ---------- */
  // {kind:'fee'|'fine'|'poster'|'steal'|'alms'|'talk'|'asleep', ...} or null
  function talkable(me){
    const list=around(me.x,me.z,STALL_TALK),after=watch.W.chasers.map(c=>c.id);
    const ahead=(reach,ok)=>{let best=null,score=-1e9;for(const o of list){const d=dist(o,me);if(!ok(o,d)||d>reach(o))continue;const f=facing(me,o,d);if(f<0.6||!together(o,me))continue;const s=f-d*0.15+(o.person&&!o.person.startsWith(MARK)?0.25:0);if(s>score){score=s;best=o}}return best};
    if(guide.owed){const o=ahead(()=>TALK+0.9,o=>o.id===guide.id);if(o)return {kind:'fee',o}}
    // at a post the fine can be paid, even with the chase on
    if(rep.bounty('crawler')>0){const o=ahead(()=>2.7,o=>o.faction&&o.id.startsWith('at'));if(o)return {kind:'fine',o}}
    const sheet=posters?posters.at(me):-1;if(sheet>=0)return {kind:'poster',sheet};
    const lies=street?.beside(me);if(lies)return lies;
    if(me.crouch){const st=stallAt(me);if(st&&!robbed().has(st.key)&&hourNow!==HOURS.night)return {kind:'steal',st}}
    // (with nothing to give, one can still talk with them)
    // (a street child takes alms from the list; one who sends the wanted away, and so shows none, by the press itself)
    const poor=purse()>=1&&ahead(()=>TALK,o=>(o.kind==='pauper'||o.kind==='beggar')&&!o.id.startsWith('ev')&&!visit.alms.has(o.id)||rep.wanted('crawler')>=2&&gives(o)&&shunned(o.person||passers.known(o),o));if(poor)return {kind:'alms',o:poor};
    // a crouching hand goes for a pocket (somebody the reply list is open on keeps the press)
    const mark=street?.pocket(me,list_());if(mark)return {kind:'pocket',o:mark};
    // whoever is most in front, with a lean toward somebody who has an entry of their own (a customer beside the counter does not hide its keeper)
    const own=o=>!!o.person&&!o.person.startsWith(MARK)&&has(people,o.person);
    const o=ahead(o=>own(o)&&people[o.person].kind==='stall'?STALL_TALK:TALK,o=>own(o)||!after.includes(o.id));
    return !o?null:o.asleep?{kind:'asleep',o}:{kind:'talk',o};
  }
  // the same in words for the screen. A hand on a stall's goods is not offered: whoever crouches at one knows what they are about
  function offer(a){
    if(!a)return '';
    if(a.kind==='pocket'||a.kind==='search'||a.kind==='take')return street.offer(a);
    if(a.kind==='talk'){const id=a.o.person;return 'talk'+(id&&G.met[id]>0?' to '+people[id].short:'')}
    return {fee:'pay '+(people[guide.person]?.short||'the child')+' ('+coinWords(guide.owed)+')',fine:'talk about your fine',alms:'give a gem',poster:'read the poster'}[a.kind]||'';
  }
  function act(a,me,hour){
    if(a.kind==='pocket'||a.kind==='search'||a.kind==='take')street.act(a,me,hour);
    else if(a.kind==='fee'){guide.settle();persist()}
    else if(a.kind==='fine')fine(a.o,me);
    else if(a.kind==='poster'){const r=posters.use(a.sheet,t);tell(r.line,r.torn?3:6);if(r.torn)snd('aritorShade')}
    else if(a.kind==='steal')pocket(a.st,me,hour);
    else if(a.kind==='alms')alms(a.o,me);
    else if(a.kind==='asleep')tell('They are fast asleep.',2.5);
    else speak(a.o,me);
  }

  /* ---------- said in passing ---------- */
  function remarks(me){
    if(t<remarkAt||talk||chat.busy||watch.W.chase)return;
    // those who ask say so, once each
    const poor=life.near(me.x,me.z,3.4).find(o=>!o.busy&&(o.kind==='beggar'||o.kind==='urchin'&&life.urchins?.asks(o.id))&&!visit.alms.has(o.id)&&!visit.asked.has(o.id)&&facing(me,o)>0.3);
    if(poor){visit.asked.add(poor.id);remarkAt=t+REMARK_GAP*0.4;const L=lines.ASKING[poor.kind];tell('"'+L[Math.floor(rng()*L.length)]+'"');return}
    // where a place has a talk of its own (passers.js placeTalk), somebody in it says a piece of it aloud, whoever is listening
    if(P.civicAt?.(me.x,me.z)?.def.words&&rng()<0.5){
      const said=life.near(me.x,me.z,5).filter(o=>!o.busy).map(o=>({o,L:!o.asleep&&placeTalk(P,o)})).filter(q=>q.L&&q.o.person!==remarked);
      if(said.length){const {o,L}=said[Math.floor(rng()*said.length)];remarkAt=t+REMARK_GAP*0.6;remarked=o.person||passers.id(o);quote(remarked,L.lines[Math.floor(rng()*L.lines.length)]);return}
    }
    const score=rep.score('crawler'),close=life.near(me.x,me.z,4).filter(o=>!o.busy&&o.person&&has(people,o.person)&&o.person!==remarked&&facing(me,o)>0.4&&P.storeAt?.(o.x,o.z)===P.storeAt?.(me.x,me.z));
    if(!close.length)return;
    const chosen=rng(),welcome=fresh&&welcomes<2&&Math.abs(score)<10;
    // more often than anything about the player, somebody near says a piece of news aloud: the player has heard it
    if(!welcome&&word&&!hated()&&chosen<NEWS_ALOUD){
      for(const q of close.slice(0,4)){
        const s=story(q.person);if(!s)continue;
        remarkAt=t+REMARK_GAP;remarked=q.person;life.attend?.(q.id,me.x,me.z,4);quote(q.person,s.line,undefined,s.note);persist();return;
      }
    }
    if(rng()>0.45)return;
    const o=close[Math.floor(rng()*close.length)],id=o.person,knows=knownOf(id);
    if(welcome){
      const said=NEWCOMER[treatBand(people_.treat)];
      welcomes++;remarkAt=t+REMARK_GAP;remarked=id;quote(id,said[Math.floor(rng()*said.length)]);return;
    }
    if(!knows.length&&Math.abs(score)<10)return;
    const line=lines.remark(person(id),{...context(id),knows});if(!line)return;
    remarkAt=t+REMARK_GAP;remarked=id;quote(id,line);
  }

  /* ---------- arriving, and every frame ---------- */
  const here={x:0,z:0},at={x:0,z:0,fx:0,fz:-1};let hourNow=0,attendIn=0,backed=false;
  // the list shuts when the player walks off, gives chase or takes flight, or they are gone; back closes it, and nav picks a row
  function listUpdate(dt,me,off){
    if(!list.id)return;
    // (asking after a passer-by keeps their entry fresh, and tells whether they are still that somebody, ./passers.js)
    const o=life.near(me.x,me.z,LEAVE+2).find(q=>q.id===list.person.id),gone=!o||o.asleep||o.busy||list.id.startsWith(MARK)&&passers.known(o)!==list.id;
    if(off||watch.W.chase||gone||dist(o,me)>LEAVE||shunned(list.id,o)){list.close();return}
    if((attendIn-=dt)<=0&&t>=showing){attendIn=0.4;life.attend?.(o.id,me.x,me.z,1.5)}
    // (once a press: held down, it does not go on from the list within the list to shut the whole of it)
    const back=me.back&&!backed;backed=!!me.back;
    if(back){if(list.inMenu)list.menu([]);else list.close()}
    else if(me.nav)list.move(me.nav);
    else if(me.tap&&!me.press)list.close();   // the press went to something else
  }
  // an older save's keepers still hold the market's talk (keys that begin with its salt): it is told by word of mouth now
  web.forget(k=>!/^\d+:/.test(k));
  web.seed(book.rumors);
  {const r=G.round;web.catchUp(now());const {found}=rep.tick(G.round-r);lawNews(found)}
  let unsaved=true;

  function update(dt,me,{hour=0,watching:w=false,aloft=false,leaving=false,busy=false,quiet=false}={}){
    watching=w;here.x=me.x;here.z=me.z;hourNow=hour;fade=Math.max(0,fade-dt/1.4);
    at.x=me.x;at.y=me.y;at.z=me.z;at.fx=me.fx;at.fz=me.fz;
    if(w){aimed=null;talk=null;list.close();watch.stop();chat.deafen();guide.update(dt,me,{away:true});return}
    t+=dt;if(unsaved){unsaved=false;arrive(me);persist()}
    // gossip goes round, and reputation with it
    if((roundAt+=dt)>=GOSSIP_ROUND){roundAt=0;G.last=now();web.spread(1);lawNews(rep.tick(1).found);persist()}
    watch.update(dt,me,{t,level:rep.wanted('crawler'),off:aloft||leaving,hour});
    if((facesAt-=dt)<=0){facesAt=0.5;noteFaces(me)}
    if(talk&&Math.hypot(me.x-talk.x,me.z-talk.z)>LEAVE)talk=null;
    chat.update(dt,me,aloft||leaving||fade>0.5);
    if(later){const f=later;later=null;f()}
    asking?.update();
    listUpdate(dt,me,aloft||leaving||fade>0.5);
    guide.update(dt,me,{talking:!!list.id&&list.id===guide.person,away:aloft||leaving});
    const free=!aloft&&!leaving&&!busy;
    if(!free)aimed=null;
    else if((look-=dt)<=0||me.press){look=0.1;aimed=talkable(me)}
    if(me.press&&free){
      // one rule: turned to whoever the list is open on, a press picks the row; turned to anything else, it shuts the list and acts there
      if(holds(me))list.pick();
      else{list.close();if(aimed){act(aimed,me,hour);look=0}}
    }
    if(free&&!quiet&&(remarkLook-=dt)<=0){remarkLook=1;remarks(me)}
  }

  // the reply list has the press while the player is still turned to whoever it is open on, and to nothing else of the townsfolk's
  function holds(me){
    if(!list.id)return false;
    const o=life.near(me.x,me.z,LEAVE).find(q=>q.id===list.person.id);
    if(!o||facing(me,o)<0.6)return false;
    const a=talkable(me);return !a||a.kind==='talk'&&a.o.person===list.id;
  }

  const list_=()=>list.id?list.id:'';
  // somebody else has this one's place (../street/crime.js): they know nothing of the player, and nothing is held against them
  function forget(id){
    delete G.knows[id];delete G.met[id];delete G.notes[id];for(const n of Object.values(G.news))if(n.mine)delete n.mine[id];
    delete R.score[id];delete R.fac[id];delete R.bounty[id];
    visit.met.delete(id);visit.told.delete(id);recognized.delete(id);seenAs.delete(id);chat.forget(id);persist();
  }

  return {
    update,news,talkable,holds,rep,web,watch,chat,list,forget,
    set street(v){street=v},
    record:d=>deed(d),
    // what somebody says of a blow or a hand in their pocket
    cry(o,kind,otherwise){const id=o.person||passers.id(o);quote(id,lines.reaction(person(id),kind,context(id,o))||otherwise)},
    // somebody just met for the first time speaks at once (jobs/visit.js)
    speak:(o,me)=>speak(o,me),
    // whether this one has a reason to know the player is wanted
    aware,
    // for the market: what a keeper asks of this player, and whether one will deal with them at all
    get factor(){return priceFactor(rep.score('crawler'))},
    trades:()=>!shut(),
    // from a street event: whoever it was done to has a word for it, if they are close
    deed(d){
      const r=deed(d);if(!r?.to||!d.to)return r;
      const o=life.near(here.x,here.z,9).find(q=>q.id===d.to);
      if(o)quote(r.to,lines.reaction(person(r.to),d.kind,context(r.to)));
      return r;
    },
    get aimed(){return !!aimed},get offer(){return offer(aimed)},
    get fade(){return fade},
    get guide(){return guide},get asking(){return ask()},
    dispose(){if(gone)return;told=null;list.close();guide.dispose();chat.dispose();watch.stop();persist();gone=true;posters?.dispose();if(life.personOf)life.personOf=null},
  };
}
