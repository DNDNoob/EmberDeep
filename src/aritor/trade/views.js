// What the slates and boards say to one reader, by their merchant rank (docs/aritor-trade.md "What each rank shows"). A rank that may not
// see a thing is not handed it: nothing here puts a forecast in a view below the rank that reads it. Pure.
import {GOODS,goodsFor,districtFactor,DISTRICT} from './goods.js';
import {SOURCES} from './stories.js';
import {effects,forecastGood} from './forecast.js';
import {coinShort} from './coins.js';
import {whereWords} from './titles.js';
import {wornAs} from '../bag/wares.js';

// the foot of the news board: it carries only a little of the day's talk. CHANCE_NOTE goes before it when a story shown gives a chance
export const ASK_NOTE='Ask around for the rest.',CHANCE_NOTE='In brackets: how likely it is.';
export const NOTHING_HEARD='You have heard nothing that would move it.';
export const short=id=>GOODS[id].name.split(', ')[0];
const cap=s=>s[0].toUpperCase()+s.slice(1);
const DEAR=1.15,CHEAP=0.87;
// dear, cheap or usual against what the thing usually costs in this district
export function dearness(market,day,id,district){
  const r=market.price(id,day,{district})/(GOODS[id].base*districtFactor(id,district));
  return r>DEAR?'dear':r<CHEAP?'cheap':'usual';
}
const odds=(chance,rank)=>rank>=4?Math.round(chance*20)*5:Math.min(90,Math.round(chance*10)*10);
const way=e=>e.way>0?'up':'down';
const percent=e=>(e.size>0?'+':'-')+Math.abs(e.size)+'%';
const inDays=n=>'in '+n+(n===1?' day':' days');
// a fall that follows from something already here (or on its way out), in a price now above the usual, is the price easing back: said so,
// so that the forecast does not seem to argue with the story
const easing=(market,day,story,e)=>e.way<0&&(story.part==='on'||story.part==='over')&&market.price(e.good,day)>GOODS[e.good].base;
// the lines under a story: rank 2 what moves and which way, 3 the days and the odds, 4 how much and one day. eases(e): worded as easing
export function storyLines(list,rank,eases=()=>false){
  if(rank<2||!list.length)return [];
  if(rank===2)return list.map(e=>short(e.good)+(eases(e)?' will ease':' will go '+way(e)));
  if(rank===3)return list.map(e=>short(e.good)+' '+(eases(e)?'easing':way(e))+' in '+e.days[0]+' to '+e.days[1]+' days ('+odds(e.chance,3)+'%)');
  return list.map(e=>short(e.good)+' '+percent(e)+' '+inDays(e.mid)+' ('+odds(e.chance,4)+'%)');
}
// does a keeper of this trade take the good (second-hand stalls also take what can be worn: ../bag/bag.js)
const takes=(trade,id)=>goodsFor(trade).includes(id)||trade==='secondhand'&&!!wornAs(id);
// {district:[trades]} out of the slate spots: who is there to sell to
export function sellersOf(spots){
  const out={};
  for(const {district,trade} of spots){const l=out[district]||(out[district]=[]);if(!l.includes(trade))l.push(trade)}
  return out;
}
// where a thing sells for the most today, among the districts where some keeper takes it (sellers: sellersOf); '' when nobody does
export function bestSale(market,day,id,sellers={}){
  let best='',most=-1;
  for(const d in DISTRICT){const where=whereWords(d);if(!where||!sellers[d]?.some(t=>takes(t,id)))continue;const p=market.sellPrice(id,day,{district:d});if(p>most){most=p;best=where}}
  return best;
}

// the news board (paper: the few stories it carries, word.js boardStories). ready: are the tables the forecasts need worked out yet
export function newsView({market,paper,day,rank,title,ready=true}){
  const stories=paper.map(s=>{
    const who=SOURCES[s.source];
    return {mark:s.kind,source:who.name+(rank>=5&&s.kind==='rumor'?', '+who.trust:''),head:s.head,text:s.text,weight:s.weight,
      lines:rank<2||!ready||!s.event?[]:storyLines(effects(market,day,s).slice(0,3),rank,e=>easing(market,day,s,e))};
  });
  // the brackets are explained only where one of the stories shown has them
  const hint=(stories.some(s=>s.lines.some(l=>/\(\d+%\)$/.test(l)))?CHANCE_NOTE+' ':'')+ASK_NOTE;
  return {date:title,hint,stories};
}
// the price board. A newcomer: the day's eight most talked-about prices, plainly. From rank 1, what is dear and what is cheap against the usual price
export function priceView({market,day,rank,title}){
  if(rank<1){
    const all=market.movers(day,99);
    const talked=[...all.up,...all.down].sort((a,b)=>Math.abs(b.pct)-Math.abs(a.pct)||a.id.localeCompare(b.id)).slice(0,8);
    return {date:title,list:talked.map(q=>({name:short(q.id),price:coinShort(market.price(q.id,day))})).sort((a,b)=>a.name.localeCompare(b.name))};
  }
  const m=market.movers(day,MOVERS),row=q=>({name:short(q.id),pct:Math.abs(q.pct)});
  return {date:title,up:m.up.map(row),down:m.down.map(row)};
}

export const MOVERS=7;
// the lines at the foot of a slate, three at most. good: the one being looked at, or null. heard: today's stories the reader has heard, the only
// ones a forecast is made from
export function slateNote({market,day,rank,number,good=null,district,ready=true,heard=[],sellers}){
  if(rank<1)return ['Fresh chalk for market day '+number+'.'];
  if(!good)return [rank<2?'An arrow shows which way a price has gone.':'Look at a price to weigh it up.'];
  const name=cap(short(good));
  if(rank<2){const t=market.trend(good,day);return [name+': '+(t>0?'rising lately.':t<0?'falling lately.':'holding steady.')]}
  // (no verb: a name may be of one thing or of many)
  const word=dearness(market,day,good,district),first=name+(word==='usual'?': at the usual price.':': '+word+' just now.');
  if(rank<3)return [first];
  const e=ready?forecastGood(market,day,good,heard):null;
  // the story the forecast came from says whether a fall is a price easing back
  const from=e&&rank===3&&heard.find(s=>effects(market,day,s).some(x=>x.good===good&&x.way===e.way&&x.chance===e.chance&&x.size===e.size&&x.mid===e.mid));
  const second=!ready&&heard.length?'Still weighing the talk...':!e?NOTHING_HEARD:
    rank===3?odds(e.chance,3)+'% chance: '+(from&&easing(market,day,from,e)?'easing':way(e))+' in '+e.days[0]+' to '+e.days[1]+' days.':
    odds(e.chance,4)+'% chance: '+way(e)+' '+Math.abs(e.size)+'% in about '+(e.mid===1?'1 day.':e.mid+' days.');
  const where=rank>=5?bestSale(market,day,good,sellers):'';
  return where?[first,'Sells best '+where+'.',second]:[first,second];
}
export function slateRows({market,account,day,rank,trade,district}){
  return goodsFor(trade).map(id=>{
    const q=account.quote(id,district),row={name:GOODS[id].name,buy:coinShort(q.buy),sell:coinShort(q.sell),have:q.have};
    if(rank>=1)row.trend=q.trend;
    if(rank>=2)row.word=dearness(market,day,id,district);
    return row;
  });
}
