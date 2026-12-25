// What the player has heard (docs/aritor-trade.md "Word of mouth"), the save 'ariNews': the stories by thread (stories.js), the talk of the
// town as it was told, and what hearing has taught today. Only what was actually heard goes in: a later part of a matter is not known until
// somebody tells it. The journal reads it (journal/news.js) and so do the slates. Pure.
//   createNewsBook({saved,save}) -> {has(story,day), hear(story,teller,{day,number,source}), town(text,teller,number), refresh(paper,day,linesOf),
//     earn(day,points), note(), data()}
//   teller: {name,role,from?} (from: the name of the person they had it from)
import {clamp} from '../lib/math.js';

export const SAVE_KEY='ariNews';
export const BOARD={name:'the news board',role:''};
export const LIMITS={stories:40,town:30,also:3,lines:3};
// points a market day, and how long after a matter was last about it counts as heard (a city bit comes round again within a week or so)
export const XP_A_DAY=10,FORGET=20,FORGET_CITY=5,NOTES=3;
const MOST=1e7;
const obj=v=>!!v&&typeof v==='object'&&!Array.isArray(v);
const str=(v,n)=>typeof v==='string'?v.replace(/[\u0000-\u001f<>]/g,' ').trim().slice(0,n):'';
const int=(v,max=MOST,d=0)=>typeof v==='number'&&Number.isFinite(v)?clamp(Math.floor(v),0,max):d;
const who=v=>obj(v)&&str(v.name,40)?{name:str(v.name,40),role:str(v.role,80),...(str(v.from,40)?{from:str(v.from,40)}:{})}:null;

function entry(e){
  if(!obj(e)||typeof e.t!=='string'||!/^\d{1,9}\.[0-9a-z]{1,12}$/.test(e.t))return null;
  const head=str(e.head,60),text=str(e.text,140),by=who(e.by);
  if(!head||!text||!by)return null;
  return {t:e.t,head,text,kind:e.kind==='rumor'?'rumor':'news',source:str(e.source,40),trust:str(e.trust,30),by,
    also:(Array.isArray(e.also)?e.also.slice(0,8):[]).map(who).filter(Boolean).slice(0,LIMITS.also),
    n:int(e.n,MOST,1),latest:int(e.latest,MOST,1),seen:int(e.seen),stage:int(e.stage,2),status:str(e.status,30),
    lines:(Array.isArray(e.lines)?e.lines.slice(0,8):[]).map(l=>str(l,80)).filter(Boolean).slice(0,LIMITS.lines),now:e.now===true,city:e.city===true};
}
// a saved book is untrusted: whatever does not make sense is dropped, and the oldest beyond the caps
export function cleanNews(saved){
  const out={v:1,stories:[],town:[],xpDay:-1,xpGot:0,notes:0};
  if(!obj(saved)||saved.v!==1)return out;
  const had=new Set();
  for(const raw of Array.isArray(saved.stories)?saved.stories.slice(-200):[]){
    const e=entry(raw);if(!e||had.has(e.t))continue;had.add(e.t);out.stories.push(e);
  }
  for(const raw of Array.isArray(saved.town)?saved.town.slice(-200):[]){
    const by=who(raw),text=str(raw?.text,200);
    if(by&&text&&!out.town.some(q=>q.text===text))out.town.push({text,name:by.name,role:by.role,n:int(raw.n,MOST,1)});
  }
  out.stories=out.stories.slice(-LIMITS.stories);out.town=out.town.slice(-LIMITS.town);
  if(Number.isInteger(saved.xpDay)&&saved.xpDay>=0&&saved.xpDay<=MOST){out.xpDay=saved.xpDay;out.xpGot=int(saved.xpGot,XP_A_DAY)}
  out.notes=int(saved.notes,NOTES);
  return out;
}

export function createNewsBook({saved=null,save=()=>{}}={}){
  const a=cleanNews(saved);
  const data=()=>JSON.parse(JSON.stringify(a)),persist=()=>save(data());
  const find=t=>a.stories.find(e=>e.t===t)||null;
  const stale=(e,day)=>day-e.seen>(e.city?FORGET_CITY:FORGET);
  // has this part of the matter been heard (or a later one)
  const has=(story,day)=>{const e=find(story.thread);return !!e&&!stale(e,day)&&e.stage>=story.stage};
  const same=(x,y)=>x.name===y.name&&x.role===y.role;
  const also=(e,t)=>{if(same(e.by,t)||e.also.some(q=>same(q,t))||e.also.length>=LIMITS.also)return false;e.also.push({...t});return true};
  // true when the player learned something: a new matter, or a new part of one
  function hear(story,teller,{day,number,source=''}){
    const t=who(teller);if(!t)return false;
    let e=find(story.thread);
    if(e&&stale(e,day)){a.stories.splice(a.stories.indexOf(e),1);e=null}
    if(e&&story.stage<=e.stage){
      if(story.stage===e.stage&&also(e,t))persist();
      return false;
    }
    const told={text:story.text,kind:story.kind,source,trust:'',stage:story.stage,latest:number,seen:day,now:true,lines:[]};
    if(e){
      // a denial keeps the name the matter was heard under
      const head=story.status==='came to nothing'?e.head:story.head;
      a.stories.splice(a.stories.indexOf(e),1);
      const before=[e.by,...e.also];
      Object.assign(e,told,{head,status:story.status,by:{...t},also:[]});
      for(const q of before)also(e,q);
    }else e={t:story.thread,head:story.head,...told,by:{...t},also:[],n:number,status:'',city:story.city};
    a.stories.push(e);
    while(a.stories.length>LIMITS.stories)a.stories.shift();
    persist();
    return true;
  }
  function town(text,teller,number){
    const t=who(teller),line=str(text,200);
    if(!t||!line||a.town.some(q=>q.text===line))return false;
    a.town.push({text:line,name:t.name,role:t.role,n:number});
    while(a.town.length>LIMITS.town)a.town.shift();
    persist();
    return true;
  }
  // a new day's paper, or a rise in rank. linesOf(story) -> {lines,trust}, or null while they cannot be worked out. A matter is current while
  // the paper has the part that was heard; one that has run out, or has moved on to a part nobody has told yet, is older news with no forecast
  function refresh(paper,day,linesOf){
    let changed=false;
    for(const e of a.stories){
      const s=paper.find(q=>q.thread===e.t),now=!!s&&s.stage<=e.stage&&!stale(e,day);
      const was=JSON.stringify(e);
      e.now=now;
      if(now){
        e.seen=Math.max(e.seen,day);
        const got=s.stage===e.stage?linesOf(s):null;
        if(got){e.lines=got.lines.slice(0,LIMITS.lines);e.trust=got.trust}
      }else{e.lines=[];e.trust=''}
      changed||=JSON.stringify(e)!==was;
    }
    if(changed)persist();
  }
  // what hearing teaches: so much a market day, and only on a day no earlier than the last that taught (a party can turn the day back)
  function earn(day,points){
    if(day<a.xpDay||!(points>0))return 0;
    if(day>a.xpDay){a.xpDay=day;a.xpGot=0}
    const n=Math.min(points,XP_A_DAY-a.xpGot);
    if(n>0){a.xpGot+=n;persist()}
    return Math.max(0,n);
  }
  // true the first few times ever: say that it went into the journal
  const note=()=>{if(a.notes>=NOTES)return false;a.notes++;persist();return true};
  return {has,hear,town,refresh,earn,note,data};
}
