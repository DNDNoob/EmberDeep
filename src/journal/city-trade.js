// The Trade tab's share of the journal's data: the market purse, the goods carried, the prices last seen and the places read about, from the save 'aritorTrade'
// (src/aritor/trade/account.js, whose cleaner is borrowed). Pure; null when there is nothing to show.
import {cleanAccount} from '../aritor/trade/account.js';
import {GOODS} from '../aritor/trade/goods.js';
import {REGIONS,STATES} from '../aritor/trade/regions.js';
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
  // only the places read about on a shipments board, in the board's order
  const regions=Object.entries(REGIONS).filter(([id])=>Object.hasOwn(a.regions,id)).map(([id,r])=>({id,name:r.name,land:r.land,
    sends:r.sends.map(g=>GOODS[g].say).join(', '),state:STATES[a.regions[id].state],when:a.regions[id].title}));
  if(!a.setil&&!carried.size&&!trades.size&&!regions.length)return null;
  return {purse:coinWords(a.setil),goods:[...carried.values()],seen:[...trades.values()],regions};
}
