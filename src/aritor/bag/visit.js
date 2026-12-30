// The bag in a visit (docs/aritor-bag.md): bag.js over the market's account and the crawler's gear, with whoever is close enough to sell to.
// room.js makes one a visit and hands it to the screen and to whatever wants to know what is worn (S.bag, null while there is none).
//   createVisitBag({trade,load,save,me,made,standing}) -> bag.js's bag, and {keeper() -> {trade,district,title}|null, sellHere(picks), purse,
//     wares() -> what the keeper here has made and out today, as rows with a price, look() (they have been seen), buy(key) -> {ok,id,name,price,why},
//     award(id) -> its name: a made thing given (a job's pay, a find)}
//   made: ../items/visit.js, or null
import {createBag} from './bag.js';
import {createGear} from './gear.js';
import {coinWords} from '../trade/coins.js';

export function createVisitBag({trade,load,save,me,made=null,standing=()=>1,rng=Math.random}){
  const bag=createBag({gear:createGear({load,save,rng}),account:trade.account,load,save,changed:()=>trade.changed()});
  const spot=()=>trade.keeper(me());
  const out=s=>s&&made?made.at(s):[];
  return Object.defineProperties({
    keeper(){const s=spot();return s?{trade:s.trade,district:s.district,title:trade.title(s.trade)}:null},
    sellHere(picks){
      const s=spot();if(!s)return {ok:false,n:0,setil:0,xp:0,why:'away'};
      const r=bag.sell(s,picks);if(r.ok)trade.changed(s,r.xp,me());
      return r;
    },
    wares(){return out(spot()).map(q=>{const r=bag.rowOf(q.id,standing());return r&&{...r,key:'ware:'+q.key}}).filter(Boolean)},
    look(){made?.seen(out(spot()).map(q=>q.id))},
    buy(key){
      const s=spot(),q=out(s).find(q=>'ware:'+q.key===key);if(!s)return {ok:false,why:'away'};if(!q)return {ok:false,why:'gone'};
      if(!trade.account.deals(s.district))return {ok:false,why:'noTrade'};
      const r=bag.rowOf(q.id,standing());if(!r)return {ok:false,why:'gone'};
      if(!trade.account.pay(r.price))return {ok:false,why:'poor',price:r.price};
      bag.get(q.id);made.gone(q.key);trade.changed(s,0,me());
      return {ok:true,id:q.id,name:r.name,price:r.price,wear:r.wear};
    },
    award(id){if(!bag.get(id))return '';made?.seen([id]);made?.save();return bag.gear.item(id).name},
    get purse(){return coinWords(trade.account.setil)},
  },Object.getOwnPropertyDescriptors(bag));
}
