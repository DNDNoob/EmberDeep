// What was said (docs/journal.md "Conversations"), the save 'ariTalks': the last talks with the people of Aritor as the player heard them, and
// every way somewhere they were told. The journal reads it (journal/talks.js). For somebody passing by this is all that is kept of them: a
// name, a trade and the words, nothing that makes them a person of the book again. Whatever was typed or said is text and nothing else. Pure.
//   createTalkBook({saved,save,now}) -> {
//     greet(id,line)   their hello: written down once the player answers, so that a press and a walk off fills no page
//     said(id,{name,role},text,stamp)   the player's words: a talk begins, or goes on
//     heard(id,text,{aside})   theirs, while that talk is still going on; aside: told about them, not in their words
//     way({to,text,from},{name,role},stamp)   a way somewhere; the same way asked again from the same place takes the old one's place
//     note() -> true the first few times, to say where it went      data()}
//   stamp: {where,when}: words for the place and the day
const obj=v=>!!v&&typeof v==='object'&&!Array.isArray(v);
const str=(v,n)=>typeof v==='string'?v.replace(/[\u0000-\u001f\u007f\u2028\u2029]/g,' ').replace(/\s+/g,' ').trim().slice(0,n):'';

export const SAVE_KEY='ariTalks';
export const LIMITS={talks:25,lines:14,ways:25,text:460,way:460};
const AGAIN=4*60e3,NOTES=3;   // the same person within four minutes: the same talk

// words longer than there is room for end at a whole word
const words=(v,n)=>{const t=str(v,n+1);return t.length>n?t.slice(0,n-1).replace(/\s+\S*$/,'')+'\u2026':t};
const person=v=>({name:str(v.name,60),role:str(v.role,100)});
const line=l=>{const t=words(l?.t,LIMITS.text),w=['me','them','of'].includes(l?.w)?l.w:'';return t&&w?{w,t}:null};
// a save is untrusted: whatever does not make sense is dropped, and the oldest beyond the caps
export function cleanTalks(saved){
  const out={v:1,talks:[],ways:[],notes:0};
  if(!obj(saved)||saved.v!==1)return out;
  for(const r of Array.isArray(saved.talks)?saved.talks.slice(-LIMITS.talks):[]){
    if(!obj(r))continue;const who=person(r),lines=(Array.isArray(r.lines)?r.lines.slice(-LIMITS.lines):[]).map(line).filter(Boolean);
    if(who.name&&lines.length)out.talks.push({...who,where:str(r.where,80),when:str(r.when,80),lines});
  }
  for(const r of Array.isArray(saved.ways)?saved.ways.slice(-LIMITS.ways):[]){
    if(!obj(r))continue;const who=person(r),to=str(r.to,80),text=words(r.text,LIMITS.way);
    if(who.name&&to&&text)out.ways.push({to,text,from:str(r.from,80),...who,where:str(r.where,80),when:str(r.when,80)});
  }
  out.notes=Number.isInteger(saved.notes)?Math.max(0,Math.min(NOTES,saved.notes)):0;
  return out;
}

export function createTalkBook({saved=null,save=()=>{},now=()=>Date.now()}={}){
  const a=cleanTalks(saved),hello=new Map();
  const data=()=>JSON.parse(JSON.stringify(a)),persist=()=>save(data());
  const add=(talk,w,text)=>{const t=words(text,LIMITS.text);if(!t)return false;talk.lines.push({w,t});while(talk.lines.length>LIMITS.lines)talk.lines.shift();return true};
  const talks=new Map();   // whoever was talked with this visit -> their last talk and when
  function said(id,who,text,stamp={}){
    const was=talks.get(id);let q=was&&now()-was.at<AGAIN&&a.talks.includes(was.talk)?was:null;
    if(!q){
      const talk={...person(who),where:str(stamp.where,80),when:str(stamp.when,80),lines:[]};if(!talk.name)return;
      q={talk};if(hello.has(id))add(talk,'them',hello.get(id));
    }
    hello.delete(id);if(!add(q.talk,'me',text))return;
    q.at=now();talks.set(id,q);
    // the one talked with last is last
    const i=a.talks.indexOf(q.talk);if(i>=0)a.talks.splice(i,1);a.talks.push(q.talk);while(a.talks.length>LIMITS.talks)a.talks.shift();
    persist();
  }
  return {
    greet(id,text){const t=words(text,LIMITS.text);if(t){hello.set(id,t);if(hello.size>40)hello.delete(hello.keys().next().value)}},
    said,
    heard(id,text,{aside=false}={}){const q=talks.get(id);if(!q||now()-q.at>=AGAIN||!a.talks.includes(q.talk))return;if(add(q.talk,aside?'of':'them',text)){q.at=now();persist()}},
    way({to,text,from=''},who,stamp={}){
      const e={to:str(to,80),text:words(text,LIMITS.way),from:str(from,80),...person(who),where:str(stamp.where,80),when:str(stamp.when,80)};if(!e.to||!e.text||!e.name)return;
      a.ways=a.ways.filter(w=>!(w.to===e.to&&w.from===e.from&&w.where===e.where));a.ways.push(e);while(a.ways.length>LIMITS.ways)a.ways.shift();
      persist();
    },
    note(){if(a.notes>=NOTES)return false;a.notes++;persist();return true},
    data,
  };
}
