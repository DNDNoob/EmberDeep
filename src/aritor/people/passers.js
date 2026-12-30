// Somebody for everybody: the townspeople with no entry of their own in the book (./book.js), so that anyone in the street can be talked to.
// A passer-by, a customer, a patrol's second spear or somebody at home by the fire is given a name, a trade and a nature the first time the
// player turns to them, picked by the hash of who they are: the same body is the same person for as long as it is about, and whoever stands
// at a spot of the plan is the same person on every visit. They are talked with exactly as the book's people are (./society.js, ./chat.js).
//
// They are neighbors, not characters: no ties, no news of their own, and nothing about them is kept in the save or the journal (`forget`).
// Their entries are put in book.people so everything can look them up, but hidden from anything that lists it. Pure: no THREE, no page.
//   createPassers({P,book}) -> {id(o), known(o), forget(value), size}      o: a row of life.near(): {id,body,kind,faction,x,z,as}
//   as: what is already known of them (life.js actor): {name,short,role,work,details,about}, laid over what is made up here
import {mulberry32,hashStr} from '../../lib/rng.js';
import {HOLY_NAMES,FIRST_A,FIRST_B,SURNAMES,BANNED_NAMES,WHERE,BY_DISTRICT,ANYONE,GUARD_WORDS,ROYAL_WORDS,CHILD_WORDS,GUARD_ROLE,CHILD_ROLE,SEAT_KINDS} from './book.js';

export const MARK='by:',KEEP=60;
const L=s=>s.split('|');
// a kind of townsperson (life.js) -> what they say they are (one is picked), what they say of their work, and whom they side with
const W=(role,work,faction)=>({role:L(role),work,faction});
export const WALKS={
  carter:W('a carter|a cart driver','I drive a cart. Loads in, loads out, and the bruskav sets the pace.','market'),
  vendor:W('a hawker|a street seller','I sell from the tray. If my feet hurt, it was a good day.','market'),
  porter:W('a porter|a carrier','I carry what other people buy. My back knows every stair in the city.','market'),
  sailor:W('a sailor|a deckhand|a boat hand','I work the boats. Out with the wind, home when it says so.','harbor'),
  farmhand:W('a farmhand|a field hand','I work the fields outside the wall and bring in what is ripe.','low'),
  noble:W('a member of an old family|a householder of good name','I have a house to keep and letters to answer. It is more tiring than it looks.','noble'),
  smith:W('a smith|a forge hand','Hinges, nails, wheel irons. If it is bent, somebody brings it to me.','smiths'),
  townsman:W('a neighbor|a day laborer|a roofer|a plasterer','I take the work there is. This week it is roofs.','market'),
  townswoman:W('a neighbor|a seamstress|a laundry hand|a candle maker','I take in mending, and I do a little of everything else.','market'),
  waterbearer:W('a water carrier','I carry water up from the wells. Uphill is the full way round, always.','low'),
  servant:W('a servant|a housekeeper|a kitchen hand','I run a big house from the back stairs. Nothing there happens without us.','noble'),
  elder:W('a retired ropemaker|a retired sailor|a grandparent|a retired potter','I have done my work. Now I walk about and tell others how to do theirs.','market'),
  pauper:W('someone down on their luck','I ask for what people can spare. Some days that is a word, and I take that too.','low'),
  bard:W('a bard|a street musician','I play and I sing. The songs are old, the mistakes are mine.','taverns'),
  keeper:W('a shop hand|a tavern hand','I wipe tables, fetch and carry, and listen a good deal.','taverns'),
};

// what is talked of where they are: a civic building's own words (`def.words`: {servant,bench,wait} of {role?,work?,lines}), for somebody at one of its
// spots, or null. Those who wait their turn (`say:'wait'`) have words of their own.
export function placeTalk(P,o){
  for(const b of P.civic||[]){if(!b.def.words||Math.hypot(b.x-o.x,b.z-o.z)>Math.max(16,b.w))continue;
    const q=b.spots.find(q=>Math.hypot(q.x-o.x,q.z-o.z)<0.3);if(q)return b.def.words[q.say||(q.who==='servant'?'servant':'bench')]||null}
  return null;
}

export function createPassers({P,book}){
  const people=book.people,by=new Map();   // life id -> {id,body}
  const taken=new Set(Object.values(people).map(p=>p.name)),banned=new Set(BANNED_NAMES);
  const pick=(R,list)=>list[(R()*list.length)|0];
  const nameFor=R=>{
    let name='',first='';
    for(let i=0;i<40;i++){
      first=R()<0.3?pick(R,HOLY_NAMES):pick(R,FIRST_A)+pick(R,FIRST_B);name=first+' '+pick(R,SURNAMES);
      if(!banned.has(first.toLowerCase())&&!taken.has(name))break;
    }
    taken.add(name);return [name,first];
  };
  const trait=R=>1+((R()+R())*2.5|0);
  function make(o,id){
    const R=mulberry32(hashStr('aritor:'+id)),[name,short]=nameFor(R),district=P.districtAt?.(o.x,o.z)||'common',where=WHERE[district]||WHERE.common;
    const office=SEAT_KINDS[o.kind],urchin=o.kind==='urchin',child=urchin||o.kind==='boy'||o.kind==='girl',walk=WALKS[o.kind]||WALKS.townsman;
    let kind='worker',faction=walk.faction,role=pick(R,walk.role),work=walk.work,pool=BY_DISTRICT[district]||BY_DISTRICT.common;
    if(o.faction==='royal'){kind='royal';faction='royal';role='a guard of the King\'s Guard';work='';pool=ROYAL_WORDS}
    else if(o.faction==='city'){kind='guard';faction='guard';role=pick(R,GUARD_ROLE);work='';pool=GUARD_WORDS}
    else if(child){kind='child';faction='kids';role=urchin?'one of the street children':pick(R,CHILD_ROLE)+' '+where;work='';pool=CHILD_WORDS}
    else if(office){kind=o.kind;faction=office.faction;role=office.role;work='';pool=office.pool}
    else if(R()<0.4)pool=ANYONE;
    const here=o.as||child||kind==='guard'?null:placeTalk(P,o),as=o.as||here&&{role:here.role,work:here.work,details:[pick(R,here.lines)]}||{};if(as.role)role=as.role;if(as.work)work=as.work;
    return {name:as.name||name,short:as.short||short,role,...(as.about&&{about:as.about}),details:[...(as.details||[]),pick(R,pool).replaceAll('{n}',as.short||short)],traits:{talk:Math.max(2,trait(R)),tight:trait(R),memory:trait(R),wits:trait(R),charm:trait(R)},
      faction,base:Math.round(-6+R()*24),x:Math.round(o.x*10)/10,z:Math.round(o.z*10)/10,district,kind,...(work&&{work})};
  }
  // who this is, if the player has turned to them before
  function known(o){
    const e=by.get(o.id);if(!e||e.body!==o.body)return '';
    by.delete(o.id);by.set(o.id,e);return e.id;   // the longest ago goes first
  }
  return {
    known,
    id(o){
      const was=known(o);if(was)return was;
      const id=MARK+o.id+(o.id.startsWith('at')?'':':'+o.body);
      if(!Object.prototype.hasOwnProperty.call(people,id))Object.defineProperty(people,id,{value:make(o,id),enumerable:false,configurable:true});
      by.set(o.id,{id,body:o.body});
      while(by.size>KEEP){const [k,e]=by.entries().next().value;by.delete(k);taken.delete(people[e.id]?.name);delete people[e.id]}
      return id;
    },
    // a copy of what is about to be saved with nothing of theirs in it
    forget:v=>by.size?JSON.parse(JSON.stringify(v,(k,x)=>k.startsWith(MARK)||typeof x==='string'&&x.startsWith(MARK)?undefined:x)):v,
    get size(){return by.size},
  };
}
