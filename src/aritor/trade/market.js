// The city's market (docs/aritor-trade.md "The market"): every good's stock fills and empties day by day, seasons and events push the two,
// and the price only ever follows the stock. Everything is a pure function of (salt, day): the same for a whole party, any day first. Pure.
import {GOODS,isGood,districtFactor} from './goods.js';
import {worldEvents,eventFactors,eventDef,warmth} from './world-events.js';
import {hash2,hashStr} from '../../lib/rng.js';
import {clamp} from '../../lib/math.js';

// how a price is talked about: {x} is the good, {why} the cause
const TALK={
  up:['Have you seen what they ask for {x}?| It is {why}.','I paid dearly for {x} today.| It is {why}.','Bring a full purse if you are after {x}|, what with {why}|.'],
  down:['Have you seen how little they ask for {x}?| It is {why}.','I got {x} for next to nothing today.| It is {why}.','Now is the time to buy {x}|, what with {why}|.'],
};
// "opening|with a cause|closing": the cause is left out when there is none, or when the line would run long
function line(pattern,x,why){
  const [head,tail,end='']=pattern.replace('{x}',x).split('|'),full=head+(why?tail.replace('{why}',why):'')+end;
  return full.length<90?full:head+end;
}
export const BURN_IN=80;
const IDS=Object.keys(GOODS),INDEX=new Map(IDS.map((id,i)=>[id,i]));
const KEEP=24,LUCK_DAYS=9,LUCK=0.11,KEEPER=0.7,SELL_CAP=0.8,DEAR=1.6,CHEAP=0.65;

// a season's multipliers on one day: full at mid-season, nothing as the seasons turn
function seasonFactors(g,w){
  const s=g.season?.[w<0?'winter':'summer'],k=Math.abs(w);
  return {supply:(s?.supply??1)**k,demand:(s?.demand??1)**k};
}

export function createMarket({salt=0,events:eventful=true,burnIn=BURN_IN}={}){
  const seed=hashStr('aritor-market|'+salt),cache=new Map(),happening=new Map();
  const events=day=>{
    day=Math.floor(day);
    let e=happening.get(day);
    if(!e){e=eventful?worldEvents(salt,day):[];if(happening.size>400)happening.clear();happening.set(day,e)}
    return e;
  };
  // chance: smooth noise, one knot every LUCK_DAYS, its own for every good
  const luck=(i,day)=>{
    const u=day/LUCK_DAYS+hash2(i,-1,seed),k=Math.floor(u),f=u-k,s=f*f*(3-2*f);
    const a=hash2(i,k,seed),b=hash2(i,k+1,seed);
    return Math.exp(LUCK*2*(a+(b-a)*s-0.5));
  };
  // {id: stock, 1 = what the city usually keeps}
  function at(day){
    day=Math.floor(day);
    let stock=cache.get(day);
    if(stock){cache.delete(day);cache.set(day,stock);return stock}
    const s=new Float64Array(IDS.length).fill(1);
    for(let d=day-burnIn+1;d<=day;d++){
      const active=events(d),w=warmth(d);
      for(let i=0;i<IDS.length;i++){
        const g=GOODS[IDS[i]],S=seasonFactors(g,w),E=eventFactors(active,IDS[i]);
        // slow goods take longer to fill and empty; never so long that the start of the run still shows
        const slow=clamp(1.2+g.days*0.1,1.4,3.6);
        s[i]=clamp(s[i]+(S.supply*E.supply*luck(i,d)-S.demand*E.demand*Math.sqrt(s[i]))/slow,0.08,6);
      }
    }
    stock={};IDS.forEach((id,i)=>stock[id]=s[i]);
    cache.set(day,stock);
    if(cache.size>KEEP)cache.delete(cache.keys().next().value);
    return stock;
  }
  // setil before rounding and reputation; pressure: stock the player has taken out here (+, dearer) or put in (-, cheaper)
  function worth(id,day,district,pressure){
    const g=GOODS[id],p=clamp(Number(pressure)||0,-1.2,1.2);
    return clamp(g.base*districtFactor(id,district)*(at(day)[id]*Math.exp(-p))**-g.elastic,g.base*0.4,g.base*4);
  }
  const whole=(id,v)=>{const b=GOODS[id].base;return Math.max(1,clamp(Math.round(v),Math.ceil(b*0.4),b*4))};
  function price(id,day,{district,pressure=0,standing=1}={}){
    if(!isGood(id))return 0;
    return whole(id,worth(id,day,district,pressure)*(Number(standing)>0?Number(standing):1));
  }
  function sellPrice(id,day,opts={}){
    if(!isGood(id))return 0;
    return Math.floor(Math.min(KEEPER*worth(id,day,opts.district,opts.pressure),SELL_CAP*price(id,day,opts)));
  }
  function trend(id,day){
    if(!isGood(id))return 0;
    const r=worth(id,day)/worth(id,day-6);
    return r>1.15?2:r>1.04?1:r<0.87?-2:r<0.96?-1:0;
  }
  // the strongest thing pushing the price the way it stands against its base
  function why(id,day){
    if(!isGood(id))return '';
    const g=GOODS[id],way=Math.sign(worth(id,day)-g.base);
    let best='',most=0.06;
    const weigh=(f,words)=>{const push=Math.log(f.demand/f.supply)*way;if(push>most){most=push;best=words}};
    for(const a of events(day))weigh(eventFactors([a],id),eventDef(a.id).cause);
    const w=warmth(Math.floor(day));
    weigh(seasonFactors(g,w),w<0?'winter':'summer');
    return best;
  }
  const change=(id,day)=>Math.round((worth(id,day)/GOODS[id].base-1)*100);
  function movers(day,n=3){
    const all=IDS.map(id=>({id,pct:change(id,day)})).sort((a,b)=>b.pct-a.pct);
    return {up:all.filter(m=>m.pct>0).slice(0,n),down:all.filter(m=>m.pct<0).reverse().slice(0,n)};
  }
  // what there is to talk about: the events, and the three prices furthest out of line
  function news(day){
    const out=events(day).map(e=>({key:e.key,text:e.text,tone:eventDef(e.id).tone}));
    const odd=IDS.map(id=>({id,r:worth(id,day)/GOODS[id].base})).filter(o=>o.r>=DEAR||o.r<=CHEAP)
      .sort((a,b)=>Math.abs(Math.log(b.r))-Math.abs(Math.log(a.r))).slice(0,3);
    for(const {id,r} of odd){
      const way=r>1?'up':'down',pick=hashStr(`${salt}|${id}|${way}`)%TALK[way].length;
      out.push({key:`${salt}:price:${id}:${way}`,tone:way==='up'?-1:1,text:line(TALK[way][pick],GOODS[id].say,why(id,day))});
    }
    return out;
  }
  return {salt,at,events,price,sellPrice,trend,why,news,movers};
}
// today's wars, then the other events, then what is running short: plain sentences, for the townspeople to talk from
export function newsLines(market,day){
  const events=market.events(day),wars=e=>e.kind==='war'?0:1;
  const short=market.news(day).filter(n=>n.key.includes(':price:')&&n.tone<0);
  return [...events].sort((a,b)=>wars(a)-wars(b)).concat(short).map(n=>n.text);
}
