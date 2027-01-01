// Who each of Aritor's named people is when the player talks with them: the persona src/conversation.js wants, made from the city's book
// (./book.js). The same person every visit (everything is picked by their id). Pure: no THREE, no page, no clock, no Math.random.
//   createPersonas(book) -> personaOf(id) -> {id,name,short,role,place,story,manner,opinions,knows,talk,aliases,everyday,about} or null
import {voiceOf,gruff} from './lines.js';
import {hashStr} from '../../lib/rng.js';
import {EVERYDAY,SWEARS,lay} from './oaths.js';
import {EVERYDAY_PLAIN,EVERYDAY_CHILD,EVERYDAY_GUARD,EVERYDAY_ISLE,EVERYDAY_ISLE_CHILD,TRADE_WORK,SEAT_WORK} from './everyday.js';

const L=s=>s.split('|');
const CHILD_=lay(EVERYDAY_CHILD,EVERYDAY.child),GUARD_=lay(EVERYDAY_GUARD,EVERYDAY.guard),PLAIN_=lay(EVERYDAY_PLAIN,EVERYDAY.plain);
const DISTRICT={isle:'on the farm islands',old:'in the Old Town',market:'in the Market Quarter',college:'in the College Quarter',smith:'in the Smiths\' Quarter',harbor:'by the harbor',
  shipyard:'at the shipyards',arena:'in the Arena Quarter',noble:'in the Noble Quarter',villa:'among the villas',south:'on the Southside',slum:'in the Lower Quarter',
  gate:'by the West Gate',palace:'at the palace',common:'in the back streets',village:'in the village by the southwest cove'};
// how they speak: plain words only (a small model takes a figure of speech much too far)
const MANNER={
  child:'You are a child. You talk fast, in short simple sentences.',
  guard:'You are a guard. You speak briefly and practically, and you are fair.',
  royal:'You are a palace guard. You speak formally and briefly.',
  tavern:'You are a warm and hearty host who likes company.',
  noble:'You are polite and a little formal.',
  priest:'You are a priest. You are calm and kind, and you listen.',
  scholar:'You are a scholar. You are curious, a little absent-minded, and precise.',
  sercie:'You are a sercie. You are quiet and polite, and a bit tired.',
  low:'You speak bluntly and you are careful with strangers.',
  plain:'You speak plainly and in a friendly way.',
};
const OPINIONS=L('You think the lake fish costs too much lately.|You think the lamplighter comes round too late.|You think a good soup fixes most things.|You think the carts should keep off the narrow streets.|You think gobum is best a day past ripe.|You think the King\'s Guard polish more than they walk.|You think the bell towers ring too early.|You think the College talks more than it does.|You think the padayipms are bolder than they used to be.|You think the best market is the one nearest your door.|You think people should stay in for the whole eclipse.|You think a fair price needs no shouting.');
const ISLE_OPINIONS=L('You think the city is loud and stands too still.|You think fish is best the day it is caught.|You think everybody should learn to swim before they learn to run.|You think the ferry never waits long enough.|You think a house is no good if it does not rock a little.|You think the shore pays too little for ordus.|You think hens are cleverer than they let on.');
const CHILD_OPINIONS=L('You think grown-ups go to bed too early.|You think padayipms understand every word.|You think the best ball is the one that bounces over awnings.|You think greens are a trick.|You think the guards are nice if you are quick.|You think tidewalkers can dance.');

// the hand-written ties, told by each side: [what the first says of the second, what the second says of the first]
const TIE_LINES={
  'mika|tolo':['Tolo? We play ball together. We are still arguing about a goal from last winter. It was mine.','Mika? We play ball. That goal last winter did not count, whatever Mika says.'],
  'mika|anso':['Anso saves me crusts. Anso pretends not to see me coming.','Mika? I leave the end crusts where small hands can reach, and I look the other way.'],
  'tolo|wenna':['Wenna sends me on errands and pays me in flowers. I give them to my mother.','Tolo runs my errands. I pay in flowers, and they go straight home to Tolo\'s mother.'],
  'mika|quill':['Mother Quill patches my knees. A lot.','Mika? I have bandaged those knees more often than anyone\'s.'],
  'dask|jory':['Jory keeps a slate for me. There is a small matter of a barrel that rolled away.','Dask drinks here and owes me for a barrel that rolled away.'],
  'dask|rusk':['Rusk does my wheel irons. Rusk says the cart is held together by habit.','Dask? I repair that cart. It is held together by habit and not much else.'],
  'captain|royalcaptain':['Captain Marrin and I play stones. Neither of us will say who is ahead.','Captain Thale and I play stones. I will not say who is ahead.'],
  'post0|captain':['I report to Captain Thale. I send word about the carts, asked for or not.','Sergeant Pike sends me reports on carts nobody asked about. I read them all.'],
  'post1|captain':['Captain Thale sends me the hard cases. I take it as a compliment.','Sergeant Vell gets the hard cases from me. Vell settles them.'],
  'post2|captain':['The Captain and I trained under the same old guard. We do not need many words.','Sergeant Dunmore trained beside me under the same old guard. I trust Dunmore.'],
  'post3|captain':['I report to Captain Thale. There is talk of a promotion, and then it stays talk.','Sergeant Sallow is due a promotion. I keep meaning to see to it.'],
  'post4|captain':['The Captain reads my reports aloud. I choose to think that is praise.','Sergeant Aster\'s reports cheer the whole room. I read them aloud.'],
  'maren|dorit':['Dorit? We have been insulting each other fondly for twenty years.','Maren? Twenty years of insults, and I would not trade one of them.'],
  'dorit|linny':['Linny is my daughter. She moved her stall as far from mine as the trade allows.','Dorit is my mother. I put my stall as far from hers as I could and still sell fish.'],
  'maren|ebba':['I buy my mooring rope from Ebba. A fair price, and Ebba drinks the difference.','Maren buys rope from me. I give a fair price and drink the difference.'],
  'vessa|dorit':['I mend Dorit\'s rings. A fish still turns up at midwinter.','Vessa mends my rings. I still send a fish round at midwinter.'],
  'corin|ilvan':['Ilvan gives me supper and we argue about books until the fire is out.','Corin eats here most nights. We argue about books until the fire is out.'],
  'nan|pim':['Pim and I play dice. We know too much about each other to quarrel.','Nan and I play dice. Neither of us can afford to fall out.'],
  'nan|quill':['When somebody is ill on my street I send for Mother Quill, who comes without being paid.','When Nan sends for me, I go. No payment.'],
  'borrick|hedda':['Hedda is my cousin. We compete over everything that pours.','Borrick is my cousin. Whatever Borrick pours, I pour better.'],
  'borrick|quill':['I buy bruise salve from Mother Quill by the crock in bout season.','Borrick buys my salve by the crock when the bouts are on.'],
  'rusk|hedda':['Hedda makes me finish a jug of water before I get any ale.','Rusk drinks here. Water first, then ale. Smiths forget.'],
  'anso|amabel':['Amabel takes the same bread order as in my father\'s day.','I buy my bread from Anso, the same order I had from Anso\'s father.'],
  'wenna|anso':['Anso the baker? Well. I may have left a flower or two there. Do not make a thing of it.','Wenna? Somebody keeps leaving flowers at the bakery. I cannot work out what it means.'],
  'pim|post2':['Sergeant Dunmore has searched my shop twice and found buttons. I stay out of the way.','Pim? I have searched that shop twice and found buttons. I am still watching.'],
  'jory|amabel':['Amabel sells me old casks and drives a hard bargain for an empty barrel.','Jory buys my old casks. Jory pays what I say in the end.'],
  'harbormaster|maren':['I take my bowl at Maren\'s. Maren asks about the late boats, and I act as if I am not allowed to say.','Vandri eats here, and I keep the bowl warm. I ask about the late boats, and Vandri pretends it is not allowed.'],
  'harbormaster|ferryman':['I keep the mooring book for Ostrem. It goes in the ledger like every boat.','Vandri keeps the mooring book. I tie up where Vandri can see me.'],
  'harbormaster|trader':['I stamp Ikka\'s chests. We have the same quarrel about fees every season.','Vandri stamps my chests. Every season I argue the landing fee again.'],
  'ferryman|ebba':['I get my mooring line from Ebba. A boat has to be tied to something.','Ostrem buys mooring line from me. I test every coil first.'],
  'trader|dorit':['I buy my salt fish from Dorit. Dorit is very loud and the fish is good.','Ikka buys salt fish from me. All the way from Sobel, and Ikka comes to my stall.'],
  'farmer|laborer':['Hesten and I row in together. We split the noon loaf.','Gadrian and I share a boat in. At noon we split a loaf.'],
  'farmer|fruitseller':['I sell to Nimmet. Fruit off my island ends up in that basket.','I buy from Gadrian, off the farm islands. The best ones go under my damp cloth.'],
  'laborer|dask':['I load carts next to Dask. A full sack and a story, both at once.','Hesten loads my cart. Good with a sack, and never short of a story.'],
  'fan|borrick':['I argue the bouts at Borrick\'s. Borrick says I have never been right. I remember it differently.','Brilla argues bouts at my tables. Never been right about one yet.'],
  'foodseller|anso':['I buy flour ends from Anso. They do nicely for my dumplings.','I save my flour ends for Savira. Better used than swept up.'],
  'foodseller|dask':['I feed Dask. A carter has to eat something besides fruit.','Savira feeds me. Hot food, and a warning about the first bite.'],
  'priest|quill':['I sit with the sick beside Mother Quill. Mother Quill brings the salve and I bring the patience.','Eloyra and I sit with the sick. I bring the salve. Eloyra has the patience.'],
  'priest|scholar':['Tegason and I have disagreed for years, very politely.','Eloyra and I argue, gently. We have been at it for years and nobody has raised a voice.'],
  'scholar|ilvan':['I settle my slate at Ilvan\'s. Ilvan chalks the sums for our bets.','Tegason drinks here. I chalk up the bets, and the slate gets settled in time.'],
  'sercie|scholar':['I play stones with Tegason. I play slowly, and I do not mind losing.','Freyan and I play stones. Freyan takes a long while over each move.'],
  'sercie|royalcaptain':['Captain Marrin and I exchange bows. That is the extent of it.','Freyan the sercie? We exchange bows.'],
};
// "plays ball with" -> "play ball with"
const firstPerson=label=>label.replace(/^\S+/,v=>({is:'am',has:'have',does:'do',goes:'go'})[v]||(/(?:ch|sh|ss|x|zz)es$/.test(v)?v.slice(0,-2):/ies$/.test(v)?v.slice(0,-3)+'y':v.replace(/s$/,'')));
const CLOSE=[L('We are not close, mind.|That is about all of it.|I could not tell you much more.'),L('We get on well enough.|A good sort.|No complaints there.'),L('We are close.|I would do a lot for that one.|I trust that one.')];
const TITLES=/^(captain|sergeant|mother|widow|old)$/i;
// what somebody may be called besides their name and short name
function aliasesOf(p){
  const out=[],words=p.name.split(/\s+/),short=p.short.split(/\s+/);
  if(short.length>1)out.push(short.at(-1));
  const first=words.find(w=>!TITLES.test(w));
  if(first&&first!==p.short&&!/^\d+$/.test(first))out.push(first);
  if(p.kind==='guard'||p.kind==='royal')out.push('guard');
  return [...new Set(out)];
}
// n of a list, in an order of this person's own
function take(list,seed,n){
  const k=hashStr(seed)%list.length,step=1+(hashStr(seed+'~')%Math.max(1,list.length-1)),out=[];
  for(let i=0;i<list.length*2&&out.length<n;i++){const x=list[(k+i*(i<list.length?step:1))%list.length];if(!out.includes(x))out.push(x)}
  return out;
}
// as many whole pieces as fit
function fit(parts,max){
  let out='';
  for(const s of parts){const next=out?out+' '+s:s;if(next.length<=max)out=next}
  return out;
}

export function createPersonas(book){
  const made=new Map(),ties=new Map();
  // people met in the crowd join the book during a visit (made.js), so ties are read as they come
  let read=0;
  function readTies(){
    for(const t of (book.ties||[]).slice(read))for(const [a,b,label] of [[t.a,t.b,t.label],[t.b,t.a,t.back||t.label]])
      (ties.get(a)||ties.set(a,[]).get(a)).push({to:b,label,strength:t.strength,note:t.note,hand:t.plain?undefined:TIE_LINES[t.a+'|'+t.b]?.[a===t.a?0:1]});
    read=(book.ties||[]).length;
  }

  function build(id){
    readTies();
    const p=book.people[id],voice=voiceOf(p),traits=p.traits||{},mine=(ties.get(id)||[]).filter(t=>book.people[t.to]).sort((a,b)=>(b.hand?1:0)-(a.hand?1:0)||b.strength-a.strength);
    const where=DISTRICT[p.district]||DISTRICT.common;

    const extra=gruff(p)?['You are gruff and short with strangers.']:[];
    if(traits.talk>=4)extra.push('You like to chat.');else if(traits.talk<=2)extra.push('You are a person of few words.');
    if(gruff(p));else if(traits.charm>=4)extra.push('You are cheerful.');else if(traits.tight>=4)extra.push('You are private.');else if(traits.wits>=4)extra.push('You notice things.');

    const isle=p.district==='isle',pool=isle?voice==='child'?EVERYDAY_ISLE_CHILD:EVERYDAY_ISLE:voice==='child'?CHILD_:voice==='guard'||voice==='royal'?GUARD_:PLAIN_;
    const everyday={};
    for(const [c,lines] of Object.entries(pool))everyday[c]=take(lines,id+'|'+c,2);
    const trade=p.kind==='keeper'&&voice==='tavern'?'tavern':p.kind==='keeper'||p.kind==='stall'?p.trade:null;
    if(TRADE_WORK[trade])everyday.work=[TRADE_WORK[trade],everyday.work[0]];
    if(p.kind==='carter')everyday.work=['I drive a cart. Loads in, loads out, and the bruskav sets the pace.',everyday.work[0]];
    if(voice==='royal')everyday.work=['I stand watch at the palace. Mostly that means standing very still.',everyday.work[0]];

    const seatWork=p.work||SEAT_WORK[id]||SEAT_WORK[p.kind];   // (work: somebody without an entry in the book, ./passers.js)
    if(seatWork)everyday.work=[seatWork,everyday.work[0]];

    const about=mine.slice(0,12).map(t=>{
      const q=book.people[t.to],names=[...new Set([q.name,q.short,...aliasesOf(q).filter(a=>a!=='guard')])].join('|').toLowerCase();
      const line=t.hand||q.short+'? I '+firstPerson(t.label)+' '+q.short+'. '+take(CLOSE[Math.max(0,Math.min(2,(t.strength|0)-1))],id+'>'+t.to,1)[0];
      return [names,line];
    });

    // somebody with a sheet of their own (arena/school-script.js): from the novel, and nothing made up over it
    if(p.sheet)return {id,name:p.name,short:p.short,role:p.role,opinions:'',knows:'',manner:'',story:'',talk:3,place:'the island city of Aritor, '+where,...p.sheet,aliases:[...new Set([...aliasesOf(p),...(p.sheet.aliases||[])])],everyday:{...everyday,...Object.fromEntries(Object.entries(p.sheet.everyday).map(([c,l])=>[c,Array.isArray(l)?l:[l]]))},about:p.sheet.about};
    if(p.about)about.unshift(...p.about);   // (rows [names, line], as above)
    return {
      id,name:p.name,short:p.short,role:p.role,
      place:isle?p.isle+', a floating farm island in the bay of the city of Aritor':'the island city of Aritor, '+where,
      // what a made person lets slip is found out by meeting them, not part of what they tell of themselves
      story:fit((p.details||[]).filter(d=>!d.startsWith('They let slip: ')),500),
      manner:fit([MANNER[voice]||MANNER.plain,...extra,SWEARS[voice]||''],160),
      opinions:fit(take(voice==='child'?CHILD_OPINIONS:isle?ISLE_OPINIONS:OPINIONS,id+'|op',2),160),
      knows:fit(['You know your way around '+(p.district==='palace'?'the palace front':where.replace(/^(in|by|at|among|on) /,''))+'.',...mine.filter(t=>t.note).map(t=>t.note)],350),
      talk:traits.talk||3,aliases:aliasesOf(p),everyday,about,
    };
  }
  const of=id=>{
    if(!Object.prototype.hasOwnProperty.call(book.people,id))return null;
    let out=made.get(id);if(!out)made.set(id,out=build(id));
    return out;
  };
  // (somebody else has a place in the book now: everybody is made again)
  of.reset=()=>{made.clear();ties.clear();read=0};
  return of;
}
