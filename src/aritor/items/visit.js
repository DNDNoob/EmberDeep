// Ari's made things in a visit (docs/aritor-items.md): what the keepers have out today, what a job pays with, what lies on the beach, and the AI's
// names for the finer ones. room.js makes one a visit, before the bag (../bag/visit.js), which shows and sells the pieces.
//   createMade({trade,load,save,ask,tell,owned,seed}) -> {
//     at(spot) -> [{key,id}] still to be had,  sold(key), gone(key), seen(ids), prize(job) -> id|null, tick(dt,me,day), recv(q), save(), dispose}
//   ask: q -> Promise of the AI's answer, or null when there is none.  owned() -> the ids that are carried
import {stockFor,prizeFor,PIECES} from './stock.js';
import {createWords,cleanMade,MADE_KEY} from './words.js';

const AHEAD=34;   // how near a keeper is when the AI starts on their pieces (m)
export function createMade({trade,load=()=>null,save=()=>{},ask=null,tell=()=>{},owned=()=>[],seed=0,jobs=()=>[]}){
  const state=cleanMade(load(MADE_KEY,null)),stock=new Map();
  const words=createWords({state,ask,owned,save:s=>save(MADE_KEY,JSON.parse(JSON.stringify(s))),tell});
  let day=null,salt=null,look=0,turned=false;
  function turn(){
    const d=trade.day,s=trade.salt;if(d===null||d===day&&s===salt)return;
    if(day!==null)words.newDay();
    day=d;salt=s;stock.clear();turned=true;
    if(state.day!==d){state.day=d;state.gone=[];}
  }
  const all=spot=>{turn();if(!spot||day===null||!PIECES[spot.trade])return [];let l=stock.get(spot.key);if(!l)stock.set(spot.key,l=stockFor(spot,salt,day));return l};
  const at=spot=>all(spot).filter(q=>!state.gone.includes(q.key));
  const prize=job=>prizeFor(job,seed);
  function gone(key){if(!state.gone.includes(key))state.gone.push(key);words.persist()}
  function tick(dt,me){
    turn();if(!ask)return;
    if((look-=dt)<=0){
      look=1.5;
      const near=trade.slates.slots.map(q=>q.spot).filter(s=>s&&PIECES[s.trade]&&Math.hypot(s.x-me.x,s.z-me.z)<AHEAD).sort((a,b)=>Math.hypot(a.x-me.x,a.z-me.z)-Math.hypot(b.x-me.x,b.z-me.z));
      for(const s of near.slice(0,3))words.want(at(s).map(q=>q.id));
      words.want(jobs().map(prize).filter(Boolean));
    }
    words.update(dt);
  }
  return {
    at,prize,gone,tick,words,state,seen:ids=>words.seen(ids),recv:q=>words.recv(q),
    // true once after the market day has turned
    fresh(){turn();const t=turned;turned=false;return t},get day(){return day},get salt(){return salt},
    save:()=>words.persist(),dispose(){words.persist();words.dispose()},
  };
}
