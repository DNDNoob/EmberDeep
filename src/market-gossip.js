// The desert market's Gossip book (src/gossip.js): who knows whom, and the rumors the market starts with.
// Profiles come from the people's own back stories in src/bazaar-rules.js (PERSONAS): their role first, then one more line of
// their story each time the crawler meets them. The ties below are the ones their stories already tell ("Ossi brings Teb tea").
// The quest rumors are leads: hearing one tells you about a job on the board, or how to finish it.
// An episode's cast (src/market-episodes.js) joins the book while the episode runs: simple profiles, tied to each other and to Rosa,
// whose caravan camps in the same yard.

import {PERSONAS,MERCHANTS,feelingOf,moodOf} from './bazaar-rules.js';

// [a, b, label (a ... b), back (b ... a, if it reads differently), strength 1..3, note]
const T=(a,b,label,back,strength,note)=>({a,b,label,back:back||label,strength,note});
export const MARKET_TIES=[
  T('ossi','teb','brings tea to','gets tea from',3,'Ossi brings Teb tea every day and claims it is an accident.'),
  T('ossi','gravel','is friends with','',2,'Gravel once carried Ossi\'s whole stall through a sandstorm.'),
  T('ossi','ketch','is a little scared of','scolds',1,'Mother Ketch knows Ossi\'s real name, which slightly terrifies her.'),
  T('ossi','purrline','brings fish to','gets fish from',2,'Ossi is the only one who brings Miss Purrline fish.'),
  T('ossi','pib','speaks Dervish with','',1,'Pib says Ossi is the only tall person who speaks proper Dervish.'),
  T('teb','gravel','is friends with','',2,'Gravel mended Teb\'s awning once and would not take a coin.'),
  T('teb','ketch','owes a candle to','is owed a candle by',2,'Mother Ketch sold Teb his first table, and says he still owes her a candle.'),
  T('teb','ammet','reads the hand signs of','signs with',2,'Teb reads Sister Ammet\'s hands, from his lighthouse days.'),
  T('teb','vernon','borrows books from','lends books to',1,'Teb returns his books on time, because he forgets he has them.'),
  T('ketch','gravel','feeds dates to','stacks the boxes of',3,'Gravel stacks Mother Ketch\'s boxes without being asked, and she feeds him dates.'),
  T('ketch','rosa','out-bargains','haggles with',1,'Mother Ketch is the only one who can out-bargain Rosa.'),
  T('ketch','tally','never gives exact change to','counts the change of',1,'Mother Ketch never gives exact change, which troubles Tally-7.'),
  T('grukka','gravel','won\'t arm wrestle','is too big to arm wrestle for',1,'Gravel is the only one Grukka will not arm wrestle.'),
  T('gravel','palm','waters his flowers from the pool of','watches over',1,'Gravel waters his flowers from the Old Palm\'s pool every morning.'),
  T('gravel','vernon','borrows poetry from','lends poetry to',1,'Gravel borrows the poetry and says it is for someone else.'),
  T('vernon','quillon','teaches','is the apprentice of',3,'Quillon is learning magic from Vernon\'s tomes, one page at a time.'),
  T('vernon','tally','reads the numbers of','has its numbers read by',2,'Vernon is the only one who can read Tally-7\'s numbers.'),
  T('vernon','ammet','reads the signs of','signs with',1,'Vernon reads Ward sign too, slowly, and moves his lips.'),
  T('vernon','pellam','keeps the coffin of','was given a coffin by',1,'Vernon gave Sir Pellam his coffin in the library square.'),
  T('pib','grukka','works next door to','',3,'Grukka is loud, but he sweeps Pib\'s doorstep every morning.'),
  T('purrline','pib','naps on the rugs of','weaves the nap rugs of',1,'Pib\'s rugs are the perfect size for Miss Purrline\'s naps.'),
  T('purrline','grukka','sells cups beside the pots of','sells pots beside the cups of',1,'Miss Purrline thinks Grukka\'s pots are ugly and very strong.'),
  T('rosa','barley','scratches the ear of','follows',2,'Rosa scratches the best spot behind Old Barley\'s ear.'),
  T('hush','palm','stands in the shade of','shades',2,'Hush stands in the Old Palm\'s shade by the water.'),
  T('hush','barley','is heard by','hears',1,'Old Barley hears Hush and does not mind.'),
  T('quillon','pellam','is nervous of','unsettles',1,'The coffin in the square makes Quillon nervous.'),
  T('sabra','dorrin','trains','patrols for',3,'Captain Sabra caught Dorrin taking dates and gave him a spear instead of a fine.'),
  T('ketch','sabra','saves candles for','gets candles from',3,'Mother Ketch saves Captain Sabra a candle for night rounds.'),
  T('ossi','dorrin','feeds spiced nuts to','gets spiced nuts from',3,'Ossi gives Dorrin spiced nuts, then asks what he has seen.'),
  T('tally','sabra','adds up the fines of','has her fines added up by',2,'Tally-7 checks the Watch ledger and has found no mistakes, to its disappointment.'),
  T('teb','dorrin','asks for help with the lamps from','helps with the lamps of',2,'Dorrin lights Teb\'s far lamps on the evening round.'),
  T('gravel','sabra','is friends with','',1,'Gravel and Captain Sabra have an understanding about friendly bouts.'),
];

// leads for the board's jobs: who knows them first. key is what a quest step {kind:'hear', what:key} waits for.
export const MARKET_RUMORS=[
  {key:'lead-lamp',quest:'lamp',lead:true,who:['teb','ossi'],text:'Teb has lost his best brass lamp again, and there is a note about it on the job board'},
  {key:'lead-pit',quest:'pit',lead:true,who:['gravel'],text:'Gravel is waiting for a crawler brave enough to beat him in the pit',
    mine:{gravel:'I am waiting for a crawler brave enough to beat me in the pit.'}},
  {key:'lead-haggle',quest:'haggle',lead:true,who:['ossi','pib'],text:'Nobody has talked Ossi or Teb down on a price all season, and the board is paying for it'},
  {key:'lead-secret',quest:'secret',lead:true,who:['ammet','teb'],text:'The merchants only share their secrets with crawlers they have grown fond of'},
  {key:'lead-spell',quest:'spell',lead:true,who:['quillon','vernon'],text:'Vernon\'s Library sells spell tomes, and casting one in the pit is the real test'},
  {key:'lead-oasis',quest:'oasis',lead:true,who:['palm','hush'],text:'Gravel\'s flowers behind the pit are thirsty, and only a jar from the oasis will do'},
];
// where the brass lamp lies, for each of the market's hiding spots (in order of LAMP_SPOTS in src/bazaar.js)
export const LAMP_WHERE=['behind the crates at the north-west corner of the plaza','behind the crates at the south-east corner of the plaza',
  'behind the crates by the south gate','behind the crates where the street meets the plaza','behind the crates in the corner of the library square',
  'in the far corner of the oasis garden','behind the crates at the back of the caravan yard','behind the crates at the edge of the oasis garden',
  'by the crates at the edge of the library square'];
export const lampRumor=i=>({key:'lead-lamp-spot-'+i,quest:'lamp',lead:true,text:'A brass lamp is lying '+(LAMP_WHERE[i]||'somewhere in the market')});

// each person's nature (src/gossip.js TRAITS): talk, tight, memory, wits, charm, from 1 to 5, read from their back stories
const N=(talk,tight,memory,wits,charm)=>({talk,tight,memory,wits,charm});
export const MARKET_TRAITS={
  ossi:N(5,1,4,4,4),teb:N(3,2,1,2,3),ketch:N(3,3,5,4,2),gravel:N(2,4,3,2,2),vernon:N(2,3,5,5,2),pib:N(3,3,4,4,1),grukka:N(4,1,2,1,2),
  purrline:N(3,4,3,4,5),ammet:N(1,5,4,4,3),rosa:N(5,2,3,3,5),tally:N(2,3,5,5,1),quillon:N(4,1,2,3,2),hush:N(1,3,4,4,3),
  barley:N(2,2,3,1,1),palm:N(1,2,5,2,1),pellam:N(1,4,1,3,2),sabra:N(2,4,5,5,3),dorrin:N(4,2,3,2,4)};
// someone the book has no nature for (an episode's cast): a middling one, set by their id so it stays the same
function seededTraits(id){
  let h=7;for(const ch of id)h=(h*31+ch.charCodeAt(0))>>>0;
  const r=()=>{h=(h*1103515245+12345)>>>0;return 2+(h>>>16)%3};
  return N(r(),r(),r(),r(),r());
}
const sentences=s=>String(s||'').split(/(?<=[.!?])\s+/).map(x=>x.trim()).filter(Boolean);
const shortName=(id,P)=>id==='ketch'?'Mother Ketch':['palm','pellam','barley','purrline','ammet','sabra'].includes(id)?P.name:P.name.split(' ')[0];
// one profile from a persona: the role is always known; each meeting adds a line of their story
export function profileFrom(id,P){
  return {name:P.name,short:shortName(id,P),role:P.role,details:sentences(P.story).slice(0,6),episode:!!P.episode,traits:MARKET_TRAITS[id]||seededTraits(id)};
}
// the whole book from the personas that are in the market now (an episode's cast included)
export function marketBook(personas){
  const people={};
  for(const [id,P] of Object.entries(personas))people[id]=profileFrom(id,P);
  const book={people,ties:MARKET_TIES.filter(t=>people[t.a]&&people[t.b]),rumors:MARKET_RUMORS};
  return book;
}
// an episode's cast joins the book: tied to each other (in the same trouble) and to Rosa (camped in the same yard).
// rumors: the story's hook, and a lead to the place where the trouble is, known by the cast.
export function addCast(book,cast,ep){
  for(const P of cast)book.people[P.id]=profileFrom(P.id,{...P,episode:true});
  for(let i=0;i<cast.length;i++){
    for(let j=i+1;j<cast.length;j++)book.ties.push(T(cast[i].id,cast[j].id,'is caught up in the same trouble as','',3,cast[i].name+' and '+cast[j].name+' are caught up in the same trouble.'));
    if(book.people.rosa)book.ties.push(T(cast[i].id,'rosa','camps in the caravan yard near','camps near',1,cast[i].name+' camps in the caravan yard near Rosa\'s caravan.'));
  }
  const ids=cast.map(P=>P.id),out=[];
  if(ep?.hook)out.push({key:'ep-hook-'+ep.seed,who:ids,text:String(ep.hook).replace(/[.!?]+$/,''),keep:true});
  if(ep?.room?.short)out.push({key:'ep-lead-'+ep.seed,quest:'ep-quest',lead:true,who:ids.slice(-1),text:'The trouble is out at '+ep.room.short+', through the blue tent in the caravan yard'});
  return out;
}
export function dropCast(book,ids){
  for(const id of ids)delete book.people[id];
  book.ties=book.ties.filter(t=>!ids.includes(t.a)&&!ids.includes(t.b));
}

// What the crawler knows about one person, the one reading of it for every page that shows people (the market phone's People
// page and the journal): the gossip profile (null for a stranger to the book), the details learned (their story, then what came
// out in talk), their secret once it has been told, and how they feel about this crawler.
export function knownPerson(web,c,pid){
  const profile=web?.profile(pid);if(!profile)return null;
  const key=PERSONAS[pid]?.merchant||pid,feel=feelingOf(c||{},key);
  return {profile,learned:[...profile.details,...profile.notes],secret:c?.npc?.[key]?.secret&&MERCHANTS[pid]?MERCHANTS[pid].secret:'',feel,mood:moodOf(feel)};
}
