// The city's market (docs/aritor-trade.md "The market"): every good's stock fills and empties day by day, seasons and events push the two,
// and the price only ever follows the stock. Everything is a pure function of (salt, day): the same for a whole party, any day first. Pure.
import {GOODS,BY_NEED,isGood,districtFactor} from './goods.js';
import {REGIONS,stateOf} from './regions.js';
import {falseRumors} from './stories.js';
import {worldEvents,eventFactors,eachFactor,regionOutput,regionRoad,touches,eventDef,warmth} from './world-events.js';
import {hash2,hashStr} from '../../lib/rng.js';
import {clamp} from '../../lib/math.js';

// how a price is talked about: {x} is the good, {why} the cause
export const TALK={
  up:['Have you seen what they ask for {x}?| It is {why}.','I paid dearly for {x} today.| It is {why}.','Bring a full purse if you are after {x}|, what with {why}|.'],
  down:['Have you seen how little they ask for {x}?| It is {why}.','I got {x} for next to nothing today.| It is {why}.','Now is the time to buy {x}|, what with {why}|.'],
};
// how a place that has all but stopped sending is talked about
const FROM=[
  (load,from)=>`Hardly a ${load} from ${from} this week.`,
  (load,from)=>`Very little is coming in from ${from} just now.`,
  (load,from)=>`Have you noticed? Next to nothing from ${from} lately.`,
];
// "opening|with a cause|closing": the cause is left out when there is none, or when the line would run long
export function line(pattern,x,why){
  const [head,tail,end='']=pattern.replace('{x}',x).split('|'),full=head+(why?tail.replace('{why}',why):'')+end;
  return full.length<90?full:head+end;
}
export const BURN_IN=80;
const IDS=Object.keys(GOODS),INDEX=new Map(IDS.map((id,i)=>[id,i]));
const KEEP=24,LUCK_DAYS=9,LUCK=0.11,KEEPER=0.7,SELL_CAP=0.8,DEAR=1.6,CHEAP=0.65;
// how much of a shortfall the other places and the city's own buyers make up, for a good with more than one source
const FILL=0.25,SHORT=60,ENOUGH=[0.15,1.3];
const SOURCES=IDS.map(id=>Object.entries(GOODS[id].from||{})),NEEDS=IDS.map(id=>Object.entries(GOODS[id].needs||{}).map(([j,share])=>[INDEX.get(j),share]));
const BLANK=Object.fromEntries(IDS.map(id=>[id,1]));
const ORDER=BY_NEED.map(id=>INDEX.get(id));
// slow goods take longer to fill and empty; never so long that the start of the run still shows
const SLOW=IDS.map(id=>clamp(1.2+GOODS[id].days*0.1,1.4,3.6));
// what arrives of a good against the usual, from each source's share and how that one is doing (f(region): 1 = usual; the city's own is)
export function arrival(sources,f){
  if(!sources.length)return 1;
  let r=0;for(const [region,share] of sources)r+=share*(region==='city'?1:f(region));
  return sources.length>1&&r<1?r+FILL*(1-r):r;
}

// is any of a good, or of what it is made from, sent by one of these places
const comesFrom=(id,places)=>places.some(r=>GOODS[id].from?.[r])||Object.keys(GOODS[id].needs||{}).some(j=>comesFrom(j,places));

// a season's multipliers on one day: full at mid-season, nothing as the seasons turn
const NO_SEASON={supply:1,demand:1};
export function seasonFactors(g,w){
  if(!g.season)return NO_SEASON;
  const s=g.season[w<0?'winter':'summer'],k=Math.abs(w);
  return {supply:(s?.supply??1)**k,demand:(s?.demand??1)**k};
}

// events: false for a world where nothing happens, or (day)->records to say what does (tests)
export function createMarket({salt=0,events:eventful=true,burnIn=BURN_IN}={}){
  const seed=hashStr('aritor-market|'+salt),cache=new Map(),happening=new Map(),flows=new Map();
  const events=day=>{
    day=Math.floor(day);
    let e=happening.get(day);
    if(!e){e=typeof eventful==='function'?eventful(day):eventful?worldEvents(salt,day):[];if(happening.size>400)happening.clear();happening.set(day,e)}
    return e;
  };
  // chance: smooth noise, one knot every LUCK_DAYS, its own for every good
  const luck=(i,day)=>{
    const u=day/LUCK_DAYS+hash2(i,-1,seed),k=Math.floor(u),f=u-k,s=f*f*(3-2*f);
    const a=hash2(i,k,seed),b=hash2(i,k+1,seed);
    return Math.exp(LUCK*2*(a+(b-a)*s-0.5));
  };
  // what a good from a region is, that lands on `day`: made there `days` before, and let through by the road today
  const landing=(region,id,day)=>regionOutput(events(day-REGIONS[region].days),region,id)*regionRoad(events(day),region);
  // a day's supply (all but what the inputs allow) and demand, which do not depend on the stock: each day is worked out once
  function flow(day){
    let F=flows.get(day);
    if(F)return F;
    F={supply:new Float64Array(IDS.length),demand:new Float64Array(IDS.length)};
    const active=events(day),w=warmth(day),far={};
    // how each place is doing for this day, asked once: most days most places have nothing the matter with them
    const place=r=>far[r]||(far[r]={made:events(day-REGIONS[r].days).filter(a=>touches(a,r)),road:regionRoad(active,r)});
    for(let i=0;i<IDS.length;i++){
      const id=IDS[i],S=seasonFactors(GOODS[id],w);
      const R=arrival(SOURCES[i],r=>{const p=place(r);return p.made.length?regionOutput(p.made,r,id)*p.road:p.road});
      F.supply[i]=S.supply*luck(i,day)*R;F.demand[i]=S.demand;
    }
    for(const a of active)eachFactor(a,(id,f)=>F.supply[INDEX.get(id)]*=f,(id,f)=>F.demand[INDEX.get(id)]*=f);
    if(flows.size>600)flows.clear();
    flows.set(day,F);
    return F;
  }
  // a day's supply and demand worked out ahead, for whoever has a long run to do in small steps (forecast.js)
  const warm=day=>{flow(Math.floor(day))};
  // {id: stock, 1 = what the city usually keeps}
  function at(day){
    day=Math.floor(day);
    let stock=cache.get(day);
    if(stock){cache.delete(day);cache.set(day,stock);return stock}
    const s=new Float64Array(IDS.length).fill(1);
    for(let d=day-burnIn+1;d<=day;d++){
      const F=flow(d);
      // what things are made of comes first, so that the makers have today's
      for(const i of ORDER){
        let inflow=F.supply[i];
        for(const [j,share] of NEEDS[i])inflow*=clamp(s[j],ENOUGH[0],ENOUGH[1])**share;
        s[i]=clamp(s[i]+(inflow-F.demand[i]*Math.sqrt(s[i]))/SLOW[i],0.08,6);
      }
    }
    stock={...BLANK};for(let i=0;i<IDS.length;i++)stock[IDS[i]]=s[i];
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
  // the event pushing one good's price hardest the way it stands (way 1 up, -1 down): {push,words}. An event counts for what it does in the
  // city today, and for what it did to a source long enough ago to be arriving now
  function cause(id,day,way){
    const i=INDEX.get(id),ids=new Set();
    for(const d of [day,...SOURCES[i].map(([r])=>day-(REGIONS[r]?.days||0))])for(const a of events(d))ids.add(a.id);
    let best={push:0,words:''};
    for(const e of ids){
      const only=d=>events(d).filter(a=>a.id===e),now=only(day),f=eventFactors(now,id);
      const R=arrival(SOURCES[i],r=>regionOutput(only(day-REGIONS[r].days),r,id)*regionRoad(now,r));
      const push=Math.log(f.demand/(f.supply*R))*way;
      if(push<=best.push)continue;
      // grain from elsewhere is dear in a famine only because it is being sent there, and is not to be blamed on a failed crop
      const def=eventDef(e),sent=def.relief&&way>0&&f.demand>1&&!comesFrom(id,Object.keys(def.regions));
      best={push,words:sent?def.relief:def.cause};
    }
    return best;
  }
  // the strongest thing pushing the price the way it stands against its base, in words that stand after "It is" and "what with"
  function why(id,day){
    if(!isGood(id))return '';
    day=Math.floor(day);
    const g=GOODS[id],way=Math.sign(worth(id,day)-g.base);
    let best='',most=0.06;
    const weigh=(push,words)=>{if(push>most){most=push;best=words}};
    const c=cause(id,day,way);weigh(c.push,c.words);
    // and one step back: what it is made from
    for(const j in g.needs){
      const x=cause(j,day,way),stock=at(day)[j];
      if((1-stock)*way>0.15)weigh(x.push*g.needs[j],way>0?x.words+' keeping '+GOODS[j].say+' short':x.words);
    }
    const w=warmth(day),S=seasonFactors(g,w);
    weigh(Math.log(S.demand/S.supply)*way,w<0?'winter':'summer');
    return best;
  }
  // every place, and how much of what it usually sends is landing today, with what is to blame
  function shipments(day){
    day=Math.floor(day);
    return Object.entries(REGIONS).map(([id,r])=>{
      let sum=0,all=0;for(const g of r.sends){const share=GOODS[g].from[id];sum+=share*landing(id,g,day);all+=share}
      const pct=Math.round(sum/all*100),state=stateOf(pct),way=state==='usual'?0:pct<100?1:-1;
      let cause='',short='',most=0.02;
      if(way)for(const e of new Set([...events(day-r.days),...events(day)].map(a=>a.id))){
        const only=d=>events(d).filter(a=>a.id===e),made=only(day-r.days),road=regionRoad(only(day),id);
        let got=0;for(const g of r.sends)got+=GOODS[g].from[id]*regionOutput(made,id,g)*road;
        const push=-Math.log(got/all)*way;
        if(push>most){most=push;cause=eventDef(e).cause;short=eventDef(e).short}
      }
      return {id,name:r.name,by:r.by,pct,state,cause,short,sends:r.sends.slice()};
    });
  }
  // places that are badly short and have something to blame, the worst first
  const badly=day=>shipments(day).filter(s=>s.pct<SHORT&&s.cause).sort((a,b)=>a.pct-b.pct).slice(0,2);
  const change=(id,day)=>Math.round((worth(id,day)/GOODS[id].base-1)*100);
  function movers(day,n=3){
    const all=IDS.map(id=>({id,pct:change(id,day)})).sort((a,b)=>b.pct-a.pct);
    return {up:all.filter(m=>m.pct>0).slice(0,n),down:all.filter(m=>m.pct<0).reverse().slice(0,n)};
  }
  // the rumors that will come to nothing, heard in the street like any other (stories.js); only in the world as the calendar deals it
  const hearsay=day=>eventful===true?falseRumors(api,day).map(q=>({key:q.key,text:q.text,tone:eventDef(q.event).tone,rumor:true})):[];
  // what there is to talk about: the events, the rumors, the three prices furthest out of line, and the two places sending least
  function news(day){
    day=Math.floor(day);
    const out=events(day).map(e=>({key:e.key,text:e.text,tone:eventDef(e.id).tone})).concat(hearsay(day));
    const odd=IDS.map(id=>({id,r:worth(id,day)/GOODS[id].base})).filter(o=>o.r>=DEAR||o.r<=CHEAP)
      .sort((a,b)=>Math.abs(Math.log(b.r))-Math.abs(Math.log(a.r))).slice(0,3);
    for(const {id,r} of odd){
      const way=r>1?'up':'down',pick=hashStr(`${salt}|${id}|${way}`)%TALK[way].length;
      out.push({key:`${salt}:price:${id}:${way}`,tone:way==='up'?-1:1,text:line(TALK[way][pick],GOODS[id].say,why(id,day))});
    }
    for(const s of badly(day)){
      const r=REGIONS[s.id],pick=hashStr(`${salt}|${s.id}|from`)%FROM.length;
      out.push({key:`${salt}:from:${s.id}`,tone:-1,text:FROM[pick](r.load,r.from)});
    }
    return out;
  }
  const api={salt,at,warm,events,price,sellPrice,trend,why,news,movers,shipments};
  return api;
}
// today's wars, then the other events, then the rumors, then what and who is running short: plain sentences, for the townspeople to talk from
export function newsLines(market,day){
  const events=market.events(day),wars=e=>e.kind==='war'?0:1;
  const more=market.news(day).filter(n=>n.rumor||/:(price|from):/.test(n.key)&&n.tone<0);
  return [...events].sort((a,b)=>wars(a)-wars(b)).concat(more).map(n=>n.text);
}
