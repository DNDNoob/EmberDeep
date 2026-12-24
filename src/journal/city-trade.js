// The Trade tab's share of the journal's data: the market purse, the goods carried and the prices last seen, from the save 'aritorTrade'
// (src/aritor/trade/account.js, whose cleaner is borrowed). Pure; null when there is nothing to show.
import {cleanAccount} from '../aritor/trade/account.js';
import {GOODS} from '../aritor/trade/goods.js';
import {coinWords} from '../aritor/trade/coins.js';
import {tradeTitle,whereWords} from '../aritor/trade/titles.js';

export function cityTrade(saved){
  const a=cleanAccount(saved),carried=new Map(),trades=new Map();
  for(const [id,n,age] of a.lots){
    const g=carried.get(id)||carried.set(id,{id,name:GOODS[id].name,n:0,left:null}).get(id),spoil=GOODS[id].spoil;
    g.n+=n;
    // days the oldest of them still keeps
    if(spoil)g.left=Math.min(g.left??spoil,spoil-age);
  }
  // under the first trade that sells it
  for(const id in GOODS){
    const s=Object.prototype.hasOwnProperty.call(a.seen,id)&&a.seen[id];if(!s||!s.price)continue;
    const t=GOODS[id].trades[0],g=trades.get(t)||trades.set(t,{title:tradeTitle(t),rows:[]}).get(t);
    g.rows.push({name:GOODS[id].name,price:coinWords(s.price),where:whereWords(s.district),when:s.title});
  }
  if(!a.setil&&!carried.size&&!trades.size)return null;
  return {purse:coinWords(a.setil),goods:[...carried.values()],seen:[...trades.values()]};
}
