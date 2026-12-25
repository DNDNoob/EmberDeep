// What a story will do to prices (docs/aritor-trade.md "Forecasts"). Each event is run once alone in a quiet world, and that table of what
// each good does day by day is what a practiced merchant expects. The chance is that expectation weighed by how often the source is right and
// by how reliably such a move shows through the seasons, luck and everything else: two curves fitted to the market itself (MODEL, checked by
// tools/aritor_merchant_test.mjs). Nothing here reads whether a rumor is true, or when something going on will end. Pure.
//   forecast(market,day,story) -> up to 3 of {good,way,chance,days:[lo,hi],mid,size (percent)}
//   forecastGood(market,day,id,list) -> {good,way,chance,days,mid,size} from today's stories (or those of them in list), or null
//   ready(eventId); prepare(ids) -> a generator that works the tables out in small steps
import {createMarket,seasonFactors,BURN_IN} from './market.js';
import {eventDef,warmth} from './world-events.js';
import {stories,SOURCES} from './stories.js';
import {GOODS} from './goods.js';

const IDS=Object.keys(GOODS),N=IDS.length;
// how far ahead a forecast looks, and the smallest move worth telling of (log of the price ratio)
const AHEAD=26,WORTH=Math.log(1.1),SOON=Math.log(1.1),AFTER=26,MIDWINTER=49.5;
export const MOVE=0.08;   // what "the price moves" means: this share, at some time up to two days after the range
export const WIDER=2;

/* ---------- the tables ---------- */
const tables=new Map();
const middle=([a,b])=>Math.round((a+b)/2);
// a first day of the thing in the season it belongs to, or between seasons
function startOf(def){
  const year=Math.PI*2/Math.acos(-warmth(MIDWINTER+1));
  return Math.round(MIDWINTER+year*(2+(def.season==='winter'?0:def.season==='summer'?0.5:0.25)));
}
// the event alone, its parts and strengths as the calendar gives them (world-events.js)
function alone(def,S,L,D,O){
  return day=>{
    const k=day-S;if(k<-L||k>=D+O)return [];
    const part=k<0?'lead':k<D?'on':'over',strength=k<0?0.35:k<D?Math.min(1,(k+1)/3,(D-k+1)/3):0.5*(D+O-k)/(O+1);
    return [{id:def.id,part,strength}];
  };
}
function* job(id){
  if(tables.has(id))return;
  const def=eventDef(id),L=middle(def.lead),D=middle(def.days),O=def.fixed?3:6,S=startOf(def),len=L+D+AFTER;
  const quiet=createMarket({salt:0,events:false}),busy=createMarket({salt:0,events:alone(def,S,L,D,O),burnIn:BURN_IN});
  const T=new Float32Array(len*N);
  // the days the first stock is run up from, one at a time
  for(let d=S-L-BURN_IN+1;d<=S-L;d++){quiet.warm(d);yield;busy.warm(d);yield}
  for(let k=0;k<len;k++){
    const a=quiet.at(S-L+k);yield;
    const b=busy.at(S-L+k);
    for(let i=0;i<N;i++)T[k*N+i]=-GOODS[IDS[i]].elastic*Math.log(b[IDS[i]]/a[IDS[i]]);
    yield;
  }
  tables.set(id,{T,L,D,len});
}
export const ready=id=>tables.has(id);
export function* prepare(ids){for(const id of ids)yield* job(id)}
const table=id=>{if(!tables.has(id))for(const _ of job(id));return tables.get(id)};

/* ---------- what is expected ---------- */
const seasonOf=(g,day)=>{const S=seasonFactors(g,warmth(day));return Math.log(S.demand/S.supply)};
// what the table says of each good from where the story stands today: {good,way,m,days,mid,x (the features of the curves)}
function expected(market,day,story){
  if(!story.event)return [];
  const {T,L,D,len}=table(story.event),part=story.part;
  // while it is going on nobody knows the end, so it is taken to stand well inside its course and to go on a while
  const rel=part==='lead'?Math.max(-L,Math.min(-1,day-story.start)):part==='on'?Math.min(Math.round(D/2),Math.max(0,day-story.start)):D-1+Math.max(1,day-story.end);
  const now=Math.min(len-1,rel+L),last=part==='over'?len-1:Math.min(len-1,L+Math.max(D-3,rel+4)),top=Math.min(AHEAD,last-now),out=[];
  if(top<1)return out;
  for(let i=0;i<N;i++){
    const move=k=>T[(now+k)*N+i]-T[now*N+i];
    let best=0;for(let k=1;k<=top;k++){const v=move(k);if(Math.abs(v)>Math.abs(best))best=v}
    const m=Math.abs(best),way=Math.sign(best);
    if(m<WORTH)continue;
    let lo=0,hi=0;
    for(let k=1;k<=top&&!hi;k++){const v=move(k)*way;if(!lo&&v>=Math.min(SOON,m*0.6))lo=k;if(v>=m*0.85)hi=k}
    hi=Math.max(hi,lo+2);
    const id=IDS[i],g=GOODS[id],h=hi+WIDER;
    const x=[1,m,Math.log(h),way*g.elastic*(seasonOf(g,day+h)-seasonOf(g,day)),way*Math.log(market.price(id,day)/g.base),
      g.elastic,1/Math.sqrt(g.base),part==='on'?1:0,part==='over'?1:0];
    out.push({good:id,way,m,days:[lo,hi],mid:Math.round((lo+hi)/2),x});
  }
  return out;
}
// logistic weights over x: how often the price does move so, when the thing comes and when it does not
export const MODEL={
  true:[0.295,9.311,-0.228,11.366,-2.062,0.511,-0.291,-0.021,-0.657],
  false:[-3.693,-0.03,0.673,13.563,-1.867,1.052,2.884,0,0],
};
const curve=(w,x)=>1/(1+Math.exp(-w.reduce((s,v,i)=>s+v*x[i],0)));
export const reliability=s=>s.kind==='news'?1:SOURCES[s.source].r;
const known=new WeakMap();
// every good a story is expected to move, the likeliest and largest first
export function effects(market,day,story){
  day=Math.floor(day);
  let by=known.get(story);if(!by)known.set(story,by=new Map());
  let out=by.get(day);
  if(!out){
    const r=reliability(story);
    out=expected(market,day,story).map(({good,way,m,days,mid,x})=>({good,way,days,mid,x,
      size:way*Math.max(5,Math.round(Math.abs(Math.exp(way*m)-1)*20)*5),
      chance:Math.max(0.05,Math.min(0.95,r*curve(MODEL.true,x)+(1-r)*curve(MODEL.false,x)))}))
      .sort((a,b)=>b.chance*Math.abs(b.size)-a.chance*Math.abs(a.size));
    by.set(day,out);
  }
  return out;
}
const told=({x,...e})=>({...e,days:e.days.slice()});
export const forecast=(market,day,story)=>effects(market,day,story).slice(0,3).map(told);
export function forecastGood(market,day,id,list=stories(market,day)){
  let best=null,most=0;
  for(const s of list)for(const e of effects(market,day,s))if(e.good===id){const w=e.chance*Math.abs(e.size);if(w>most){most=w;best=e}}
  return best&&told(best);
}
// the event ids today's forecasts need
export const needed=(market,day)=>[...new Set(stories(market,day).map(s=>s.event).filter(Boolean))];
