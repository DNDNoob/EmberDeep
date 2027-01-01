// Everything the journal shows, read from the saves and nothing else, so it works in the lobby, the maze and behind any door.
// journalData(get,live): get(key) reads the store (store.get(key,default) in game.js); live, optional, is the run going on right now
// (depth, floor, gems, shards, time), which no save holds.
//
// No page, no THREE, and it NEVER writes: every value is copied as it comes out of the store, so the cleaners borrowed from the game
// (which tidy their argument in place) can't touch a save. A missing or broken save gives an empty section, never an exception.
// It must not set shared state either: no useQuests, useEpisode or useLibrary (the market relies on what those hold).
import {CRAWLER_KEY,cleanCrawler} from '../crawler.js';
import {cityPeople} from './city-people.js';
import {FACES_KEY} from './faces-data.js';
import {cleanSelf,QUESTIONS,SELF_KEY} from '../aritor/self/self.js';
import {cultureOf} from '../aritor/self/cultures.js';
import {BODIES} from '../aritor/self/look.js';
import {extraOf} from '../aritor/self/extras.js';
import {cityTrade} from './city-trade.js';
import {cleanNews,SAVE_KEY as NEWS_KEY} from '../aritor/news-book.js';
import {headStart,createSkills,SKILLS as ARI_SKILLS,MAX_RANK as ARI_MAX,xpAt} from '../aritor/skills.js';
import {season,placeOf} from '../aritor/arena/league.js';
import {cleanTalks,SAVE_KEY as TALKS_KEY} from '../aritor/people/talk-book.js';
import {STATS,STAT_NAMES,raceOf,jobOf,stat,mod,LEVEL_XP,MAX_LEVEL,BACKSTORY_QUESTIONS,QUESTS,PERSONAS,cleanQuest,itemOf} from '../bazaar-rules.js';
import {cleanItem,itemBonus} from '../market-library.js';
import {upgraded} from '../market-forge.js';
import {cleanPersona} from '../market-episodes.js';
import {marketBook,addCast,knownPerson} from '../market-gossip.js';
import {gossipWeb,cleanGossip} from '../gossip.js';
import {MARKET_LOOKS,episodeLooks} from '../market-looks.js';
import {levelFrom} from '../upgrades.js';
import {readFieldwork} from '../door-fieldwork.js';
import {DOOR_KINDS,ROOM_FIELDWORK} from '../door-rooms/index.js';
import {ACHIEVEMENTS} from '../achievements.js';
import {BOSS_IDS} from '../bosses/index.js';
import {FLOOR_LABELS} from '../floors/index.js';
import {RESEARCH_MOBS,hallArchiveId} from '../mob-research.js';
import {ROOM_MOBS} from '../room-mobs.js';
import {reputationPlaces} from '../reputation-places.js';
import {mapsFor,mapById} from './maps/index.js';
import {SHOWN,hasPlace} from './scope.js';
import {jobEntries} from '../aritor/jobs/journal.js';
import {SPECIES} from './nature-species.js';
import {cleanNature,NATURE_KEY} from './nature-data.js';
import {cleanAccount} from '../aritor/trade/account.js';
import {ROOM_ACHIEVEMENTS} from '../door-rooms/index.js';

export const NOTES_KEY='journalNotes',NOTE_COUNT=30,NOTE_CHARS=600;

const obj=v=>!!v&&typeof v==='object'&&!Array.isArray(v);
const list=v=>Array.isArray(v)?v:[];
const text=(v,n=200)=>typeof v==='string'?v.replace(/[\u0000-\u001f]/g,' ').trim().slice(0,n):'';
const num=v=>Number.isFinite(+v)?Math.max(0,Math.floor(+v)):0;
const own=(o,k)=>Object.prototype.hasOwnProperty.call(o,k);
const sentence=s=>s?s[0].toUpperCase()+s.slice(1):s;

// the player's own notes, tidied: at most NOTE_COUNT of NOTE_CHARS characters, each with an id of its own; empty ones are dropped
export function cleanNotes(value){
  const out=[],used=new Set();
  for(const n of list(value)){
    if(out.length>=NOTE_COUNT)break;
    const t=typeof n?.text==='string'?n.text.replace(/\r\n?/g,'\n').replace(/[\u0000-\u0009\u000b-\u001f]/g,' ').slice(0,NOTE_CHARS):'';
    if(!t.trim())continue;
    let id=num(n.id)||1;while(used.has(id))id++;
    used.add(id);out.push({id,text:t,at:num(n.at)});
  }
  return out;
}

// the crawler the market plays with: the shared copy under 'crawler' wins over the market's own (as in src/bazaar.js)
function readCrawler(read,market){
  const c=cleanCrawler(read(CRAWLER_KEY),{signed:false})||cleanCrawler(market.crawler,{signed:false});
  if(!c)return null;
  for(const k of ['quests','questSteps','npc','stats','backstory','gear','upgrades'])if(c[k]!==undefined&&!obj(c[k]))delete c[k];
  return c;
}

// an ability score as the market counts it, including worn things from the market's own libraries and episode (not loaded here)
function score(c,s,extra){
  let v=stat(c,s);
  for(const id of Object.values(c.gear||{}))if(!itemOf(id)&&extra.has(id))v+=itemBonus(upgraded(c,'item:'+id,extra.get(id)))[s]||0;
  return v;
}
function sheet(c,market){
  if(!c||c.made!==true)return null;
  const extra=new Map();
  for(const it of [...list(market.library?.items),...list(market.episode?.items)]){
    const clean=cleanItem(it);if(!clean)continue;
    extra.set(clean.id,clean);extra.set(clean.id.startsWith('ep-')?clean.id:'ep-'+clean.id,clean);
  }
  const level=Math.max(1,Math.min(MAX_LEVEL,num(c.level)));
  return {name:text(c.name,40)||'A crawler',race:raceOf(c.race).name,job:jobOf(c.job).name,level,xp:num(c.xp),next:level<MAX_LEVEL?LEVEL_XP[level]:0,
    stats:STATS.map(s=>{const v=score(c,s,extra);return {name:STAT_NAMES[s],score:v,mod:mod(v)}}),
    story:BACKSTORY_QUESTIONS.map(q=>({label:q.label,text:text(c.backstory?.[q.key],80)})).filter(x=>x.text),
    moments:list(c.stats?.moments).map(m=>({text:text(m?.text,160),at:num(m?.at)})).filter(m=>m.text).reverse(),
    bouts:{won:num(c.bouts?.won),lost:num(c.bouts?.lost)}};
}

// the gossip web as the market builds it: the regulars, and the episode's cast while one runs
function readWeb(market,c){
  const book=marketBook(Object.fromEntries(Object.entries(PERSONAS).filter(([,P])=>!P.episode)));
  const ep=market.episode;
  if(obj(ep)&&ep.v===1){
    const cast=list(ep.npcs).slice(0,3).map((p,i)=>cleanPersona(p,'ep'+(i+1),p?.want)).filter(Boolean);
    if(cast.length)addCast(book,cast,ep);
  }
  let saved;try{saved=cleanGossip(market.gossip,book)}catch{saved=cleanGossip(null,book)}
  return gossipWeb(book,saved,{crawler:()=>c?.name||'A crawler'});
}
// how a person looks, so the journal can draw them: a regular's own, or one of the episode's cast
function lookOf(id,market){
  if(own(MARKET_LOOKS,id))return MARKET_LOOKS[id];
  const i=['ep1','ep2','ep3'].indexOf(id);
  return i>=0&&Number.isFinite(market.episode?.seed)?episodeLooks(market.episode.seed,i+1)[i]:null;
}
function readPeople(web,c,market){
  const map=web.web();
  const people=map.nodes.map(({id})=>{
    const k=knownPerson(web,c,id);if(!k)return null;
    const p=k.profile;
    return {id,look:lookOf(id,market),name:p.name,role:p.role,met:p.met,learned:k.learned,secret:k.secret,feel:k.feel,mood:k.mood,
      traits:p.traits.map(t=>({name:t.name,score:t.score})),ties:p.ties.map(t=>({line:t.line,note:t.note})),more:p.more>0,
      rumors:Object.entries(web.G.heard).filter(([,who])=>who===id).map(([n])=>web.G.news[n]?.t).filter(Boolean).reverse()};
  }).filter(Boolean);
  return {people,web:map};
}

// the jobs this crawler has taken: the board's, any kept with the market, and the running episode's
function readQuests(market,c,web){
  const out={open:[],ready:[],done:[]};
  if(!c?.quests)return out;
  const known=new Map(QUESTS.map(q=>[q.id,q]));
  const more=list(market.quests).slice();
  if(obj(market.episode?.quest))more.push({...market.episode.quest,id:'ep-quest'});
  for(const raw of more){const q=obj(raw)&&cleanQuest(raw);if(q&&!known.has(q.id))known.set(q.id,q)}
  for(const [id,state] of Object.entries(c.quests)){
    const q=known.get(id),where={taken:'open',done:'ready',paid:'done'}[state];
    if(!q||!where)continue;
    const ticked=list(c.questSteps?.[id]);
    out[where].push({id,name:q.name,description:q.description,gems:q.gems,xp:q.xp,
      steps:q.steps.map(s=>({text:s.text,done:where!=='open'||ticked.includes(s.id)})),
      leads:where==='open'&&web?web.leadsFor(id):[]});
  }
  return out;
}

function readDoors(read){
  const work=readFieldwork(read('doorFieldwork')),seen=read('archive.doors');
  const ids=Object.keys(DOOR_KINDS).filter(id=>(obj(seen)&&own(seen,id))||Object.keys(work[id]||{}).length);
  return ids.map(id=>{
    const e=work[id]||{};
    const steps=ROOM_FIELDWORK[id]?[['Came back out',e.returned===true],['Photo taken',!!e.photo],['Sound recorded',e.recording===true],['Cleared',e.cleared===true]]
      .map(([label,done])=>({label,done})):[];
    return {id,name:sentence(DOOR_KINDS[id].name),look:DOOR_KINDS[id].look,steps,mastered:!!e.mastered};
  });
}
function mobName(id){
  if(id==='groundskeeper')return 'Groundskeeper';
  return RESEARCH_MOBS.find(m=>hallArchiveId(m)===id)?.name||(own(ROOM_MOBS,id)?ROOM_MOBS[id].name:'');
}
// who the crawler is in Ari (src/aritor/self/), once made; it is the player's own book, so the secret is in it
function readAri(read){
  const s=cleanSelf(read(SELF_KEY));
  if(!s)return null;
  return {name:s.name,people:cultureOf(s.people).name,home:s.answers.home,history:s.history,
    answers:QUESTIONS.filter(q=>q.key!=='home').map(q=>({label:q.label,text:s.answers[q.key]})),ties:s.ties,secret:s.secret,
    ...(s.wardrobe?{wardrobe:[...Object.keys(s.wardrobe.outfits).map(id=>BODIES.find(b=>b.id===id).label),...s.wardrobe.items.map(id=>extraOf(id).name)]}:{})};
}

// keys of a remembered archive, named; unknown ids are left out
const remembered=(value,name)=>obj(value)?Object.keys(value).map(name).filter(Boolean):[];
const creatures=value=>obj(value)?Object.keys(value).map(id=>({id,name:mobName(id)})).filter(m=>m.name):[];

// the room an achievement belongs to is named by its descriptor; the maze's own have none
const earned=(a,scope)=>scope.maze||own(ROOM_ACHIEVEMENTS,a)&&hasPlace(scope,ROOM_ACHIEVEMENTS[a].kind);

// place, optional, is what the room the player is in says of where they are (its journalMap()); scope, what to show (scope.js)
export function journalData(get,live=null,place=null,scope=SHOWN){
  const read=key=>{try{const v=get(key);return v===undefined||v===null?null:JSON.parse(JSON.stringify(v))}catch{return null}};
  const safe=(fn,or)=>{try{return fn()}catch(e){console.warn('journal:',e);return or}};
  const stored=scope.market?read('bazaar'):null,market=obj(stored)&&stored.v===1?stored:{};
  const crawler=scope.market?safe(()=>readCrawler(read,market),null):null;
  const web=scope.market?safe(()=>readWeb(market,crawler),null):null;
  const known=web?safe(()=>readPeople(web,crawler,market),null):null;
  const ari=safe(()=>readAri(read),null);
  const city=safe(()=>cityPeople(read('aritor'),ari?.name||text(read('name'),16),read(FACES_KEY)),null);
  const trade=safe(()=>cityTrade(read('aritorTrade'),read('ariSkills'),headStart(cleanSelf(read(SELF_KEY)))),null);

  const news=safe(()=>cleanNews(read(NEWS_KEY)),null),talks=safe(()=>cleanTalks(read(TALKS_KEY)),null);

  // with the maze left out, the player goes by the name they have in Ari, once they have one
  const who=safe(()=>({name:ari?.name||text(read('name'),16)||'Delver'}),{name:'Delver'});
  const you=!scope.maze?who:safe(()=>{
    const best=read('best'),depth=Math.max(num(read('deepest')),num(best?.depth));
    return {name:text(read('name'),16)||'Delver',level:levelFrom(read('up')),gems:num(read('wallet')),deepest:depth,
      best:num(best?.depth)?{depth:num(best.depth),score:num(best.score)}:null};
  },{name:'Delver',level:1,gems:0,deepest:0,best:null});
  you.crawler=safe(()=>sheet(crawler,market),null);
  you.ari=ari;
  you.run=scope.maze&&obj(live)?{depth:num(live.depth),floor:text(live.floor,80),gems:num(live.gems),shards:num(live.shards),time:num(live.time)}:null;

  const maze=(fn,or)=>scope.maze?safe(fn,or):or;
  // Oboras's tide walk, only once it has been seen (aritor/tidewalk/)
  const tideWalk=safe(()=>{const r=read('ariTideWalk');return obj(r)&&r.v===1&&Number.isInteger(r.day)?{date:text(r.date,60),answer:r.answer==='right'?'right':''}:null},null);
  // the Bard's first evening, once it has been seen out (aritor/bardshow/)
  const bardNight=safe(()=>{const r=read('ariBard');return obj(r)&&r.v===1&&Number.isInteger(r.day)?{date:text(r.date,60)}:null},null);
  // the Kirodons of the Barbitseum, watched or fought in (aritor/arena/)
  const kirodon=safe(()=>{const r=read('ariKirodon');return obj(r)&&r.v===1&&(Number.isInteger(r.seen)||num(r.fights)>0)?{date:text(r.date,60),fights:num(r.fights),stood:num(r.stood),best:num(r.best)}:null},null);
  // the league between them, once a round of it has been seen, a coin laid on one or a man kept (aritor/arena/league-desk.js keeps the book)
  const league=safe(()=>{const b=read('ariKirodon')?.league;if(!obj(b)||b.v!==1||!(num(b.seen)>0||b.back||Array.isArray(b.slips)&&b.slips.length||num(b.upto)>0&&num(b.owed)>0))return null;const T=season(num(b.upto),{results:obj(b.res)?b.res:{},mine:obj(b.mine)?b.mine:{}});
    return {seen:num(b.seen),rounds:T.rounds,over:T.over,place:placeOf(T,4),points:T.me,ranked:!!b.rank,titles:Array.isArray(b.titles)?b.titles.length:0,man:text(b.back?.name,40),slips:Array.isArray(b.slips)?b.slips.length:0,owed:num(b.owed)}},null);
  const discoveries={
    tide:tideWalk,bard:bardNight,kirodon,league,
    doors:maze(()=>readDoors(read),[]),
    achievements:safe(()=>{const a=read('ach');return obj(a)?Object.entries(a).filter(([id,at])=>own(ACHIEVEMENTS,id)&&at&&earned(id,scope))
      .map(([id,at])=>({title:ACHIEVEMENTS[id].title,desc:ACHIEVEMENTS[id].desc,at:num(at)})).sort((x,y)=>x.at-y.at):[]},[]),
    trophies:maze(()=>{const t=read('trophies');return obj(t)?Object.entries(t).filter(([id,e])=>own(BOSS_IDS,id)&&num(e?.n)>0)
      .map(([id,e])=>({name:BOSS_IDS[id].name,n:num(e.n),best:num(e.best)})):[]},[]),
    floors:maze(()=>remembered(read('archive.floors'),id=>own(FLOOR_LABELS,id)?FLOOR_LABELS[id]:''),[]),
    mobs:maze(()=>remembered(read('archive.mobs'),mobName),[]),
    seen:maze(()=>creatures(read('archive.mobs')),[]),   // the same creatures with their ids, for their sketches
  };

  // one entry per place that keeps a reputation: [{id,name,view}] (src/reputation-places.js)
  const reputation=safe(()=>reputationPlaces((k,d)=>(k==='bazaar'&&!scope.market?null:read(k))??d).filter(p=>hasPlace(scope,p.id)),[]);

  const maps=safe(()=>mapsFor(read,place).filter(id=>hasPlace(scope,id)),[]);
  const people=[...(known?.people||[]),...(city?.people||[])];
  const nature=safe(()=>{const {seen}=cleanNature(read(NATURE_KEY));return SPECIES.filter(s=>seen[s.id]).map(s=>({id:s.id,name:s.name,kind:s.kind,note:s.note,...seen[s.id]}))},[]);
  // has the player been to the city at all
  const visited=safe(()=>place?.id==='aritor'||!!tideWalk||!!bardNight||!!kirodon||!!mapById('aritor')?.visited(read)||nature.length>0||!!city||!!trade||!!(news&&(news.stories.length||news.town.length))||!!(talks&&(talks.talks.length||talks.ways.length)),false);
  // what the city's own saves say of the player (the You page)
  you.city=safe(()=>({standing:reputation.find(p=>p.id==='aritor')?.view.standing||null,purse:trade?.purse||'',met:city?.people.length||0,
    sketched:nature.length,visits:cleanAccount(read('aritorTrade')).visits,
    // the crafts they have tried their hand at (aritor/craft/), and what the street and the field have taught them (aritor/street/)
    ...(k=>{const tried=flag=>Object.keys(ARI_SKILLS).filter(id=>ARI_SKILLS[id][flag]&&k.xp(id)>0).map(id=>{const s=ARI_SKILLS[id],r=k.rank(id);
      return {name:s.name,rank:r,title:s.ranks[r],xp:k.xp(id),next:r<ARI_MAX?{at:xpAt(r+1),shows:s.shows[r+1]}:null}});return {crafts:tried('craft'),street:tried('street')}})(createSkills({saved:read('ariSkills')}))}),null);

  // who knows whom, with whole names where two would be drawn under the same first one
  const nodes=[...(known?.web.nodes||[]),...(city?.web.nodes||[])],shared=new Set(nodes.map(n=>n.name).filter((n,i,all)=>all.indexOf(n)!==i));
  const named=nodes.map(n=>shared.has(n.name)?{...n,name:people.find(p=>p.id===n.id)?.name||n.name}:n);

  return {scope,visited,maps,you,quests:safe(()=>{const q=readQuests(market,crawler,web),j=jobEntries(read('ariJobs'));return {open:[...q.open,...j.open],ready:q.ready,done:[...q.done,...j.done]}},{open:[],ready:[],done:[]}),people,
    web:{nodes:named,edges:[...(known?.web.edges||[]),...(city?.web.edges||[])]},
    nature,reputation,news,talks,trade,discoveries,notes:safe(()=>cleanNotes(read(NOTES_KEY)),[])};
}
