// Open talk with Aritor's named people (src/conversation.js): out loud through the player's microphone, and what is picked or typed in the
// reply list the talk button opens. ./society.js runs it; personas are ./talk.js. No THREE and no page, so node can live it (tools/aritor_talk_test.mjs).
//   createChat({book,P,life,web,exchange,onVoice,saved,rng,now,say,quote,name,what,shut,refusal,band,knownOf,meet,deed,chasing,persist,seconds,news}) ->
//     news(personId) -> {line,note} a story of the day they have that the player has not heard, or null: a question after news gets it
//     wrote(personId,'me'|'them',words) -> every word said in a talk, for the journal (./talk-book.js)
//     way(personId,sentence,row) -> true when the sentence asks the way somewhere and they will see to the answer (./asking.js)
//     {personaOf,memory(id),metBefore(id),noted(id,line),hello(id),ask(o,me,sentence),update(dt,me,off),cancel(),memories(),busy,dispose()}
//   near(x,z,r), who(o), together(o,me): who is about (life.near()), the person id of one of them (somebody without an entry in the book is
//     given one, ./passers.js), and whether they are in the same room as the player; the plain ones are the book's people alone
//   panel() -> the reply list (replies.js) or null
//   exchange(opts) and onVoice(voice) are the room's (o.exchange, o.onVoice); without them talk is silent and uses each person's own lines.
import {createExchange,newMemory,cleanMemory,noteTurn,greeting,planReplies,cleanName} from '../../conversation.js';
import {createPersonas} from './talk.js';

export const REMEMBERED=60,EAR_REACH=3.2;
// words that ask for the news
export const ASKS_NEWS=/\b(news|rumou?rs?|gossip|any word|anything new|(heard|hear) (anything|something|any)\b|what(['’]?s| is| has been)? (happening|going on|new\b)|what (have|did) you hear)/i;
const FOOT=0.3048,BODIES=0.3+0.2,LEAVE=4.2,COUNTER=4.9;
const MOOD={enemy:'frightened',wanted:'nervous',hated:'angry',cold:'cold',watched:'wary',warm:'friendly',dear:'very fond'};
const has=(o,k)=>Object.prototype.hasOwnProperty.call(o,k);
// those the book's own words call she or he; anybody else is voiced to match the body they are drawn with
const TOLD={amabel:'f',dorit:'f',ebba:'f',hedda:'f',linny:'f',nan:'f',post3:'f',quill:'f',vessa:'f',wenna:'f',
  anso:'m',borrick:'m',corin:'m',dask:'m',jory:'m',post2:'m',post4:'m',rusk:'m'};

export function createChat({book,P,life,near:about=(x,z,r)=>life.near(x,z,r),who=o=>o.person||'',together=(o,me)=>P.storeAt?.(o.x,o.z)===P.storeAt?.(me.x,me.z),web,exchange,onVoice,saved,rng=Math.random,now=()=>Date.now(),say,quote,name=()=>'',what=()=>'',shut=()=>false,refusal,
  band=()=>'plain',knownOf=()=>[],meet=()=>{},deed=()=>{},chasing=()=>[],persist=()=>{},seconds=()=>5,news=()=>null,way=()=>false,wrote=()=>{},panel=()=>null,
  heard=(id,line)=>({line,note:''})}){
  const people=book.people,personaOf=createPersonas(book);
  const mem=new Map();
  for(const [id,m] of Object.entries(saved&&typeof saved==='object'?saved:{}))if(has(people,id))mem.set(id,cleanMemory(m));
  const memory=id=>mem.get(id)||(mem.set(id,newMemory()),mem.get(id));
  // what goes in the save: those actually talked with, the most recent
  const memories=()=>Object.fromEntries([...mem].filter(([,m])=>m.met>0).sort((a,b)=>b[1].last-a[1].last).slice(0,REMEMBERED));

  // asked: words the reply list is already showing above the answer
  let ex=null,aiUp=false,off=null,gone=false,here=null,away=true,line='',words='',shown=true,face=0,asked='';const yet=new Set();
  const engaged=new Map(),warmed=new Set(),before=new Map();   // person -> where they are; who has been warmed this visit; feeling before /notes
  // each person's voice, settled the first time they are spoken with, so that stopping it always names the same one
  const voiced=new Map();
  const speaker=(id,drawn)=>{
    let s=voiced.get(id);
    if(!s){const sex=has(TOLD,id)?TOLD[id]:drawn;voiced.set(id,s='aritor:'+(sex?sex+':':'')+id.replace(/^tega-/,''))}
    return s;
  };
  const player=()=>({name:cleanName(name()),what:what()||'a visitor from outside the city'});
  const personOf=id=>({...people[id],id});

  function talk(){
    if(ex)return ex;
    const opts={memory,player,now,rng,
      voiceOf:id=>{const q=engaged.get(id);
        // children have no voice that would suit them: captions only
        return {speaker:people[id]?.kind==='child'?'':speaker(id),pos:q?{x:q.x,z:q.z}:people[id]&&{x:people[id].x,z:people[id].z}}},
      extra:q=>{
        const id=q.id,mine=knownOf(id).slice(-2),rest=web.heardLines(id,3).filter(h=>!mine.some(t=>h.endsWith(t)));
        return {mood:MOOD[band(id)],heard:[...mine,...rest].slice(0,3),nature:web.natureLine(id)};
      },
      onLine:({id,line:said,ai})=>{
        if(!has(people,id))return;
        aiUp=!!ai;
        line=said;meet(id);before.set(id,memory(id).feel);
        const h=heard(id,said),mine=!shown&&words?words:'',you=mine?'You: "'+mine+'" ':'',quoted='"'+h.line.replace(/^"|"$/g,'')+'"'+(h.note?' ('+h.note+')':'');shown=true;if(yet.delete(id))wrote(id,'me',words);wrote(id,'them',h.line+(h.note?' ('+h.note+')':''));
        // the reply list open on them shows it; anybody else's line is a caption
        if(!panel()?.take(id,quoted,mine||asked))say(you+people[id].name+': '+quoted,seconds(you+quoted));
        persist();
      },
      onState:(state,id)=>{panel()?.thinking(state==='thinking'?id:null);if(state==='idle'){line='';engaged.clear()}},
      // follow-up replies, only while there is a list to show them in
      onChoices:({id,list})=>panel()?.choices(id,list),wantChoices:()=>!!panel()?.id,
      onNotes:({id,warmth,news,fact})=>{
        if(!has(people,id))return;
        if(news)web.learn(id,{text:news,about:'crawler',key:'said:'+news.toLowerCase().slice(0,50)},'crawler');
        if(fact)web.addNote(id,fact);
        if(warmth){
          // kind or rude words count once a visit for each person
          if(warmed.has(id)){if(before.has(id))memory(id).feel=before.get(id)}
          else{warmed.add(id);deed({kind:warmth>0?'kind':'rude',to:id,text:'{name} was '+(warmth>0?'kind':'rude')+' to '+people[id].short,witnesses:[id]})}
        }
        persist();
      }};
    return ex=exchange?.(opts)||createExchange({...opts,ask:async()=>null});
  }

  // a question after news, put to somebody with a story the player has not heard: they tell it, and it is heard. Anything else, and anyone
  // without one, is ordinary talk
  function answerNews(text,list){
    if(!ASKS_NEWS.test(text))return false;
    const first=planReplies({words:text,people:list,lastWith:ex?.lastWith,rng:()=>1})[0],q=first&&list.find(p=>p.id===first.id);
    const r=q&&news(q.id);if(!r)return false;
    ex?.cancel();engaged.clear();line='';
    life.attend?.(q.life,here.x,here.z,4);meet(q.id);
    noteTurn(memory(q.id),'crawler',text,now());noteTurn(memory(q.id),'npc',r.line,now());
    const h=heard(q.id,r.line);wrote(q.id,'me',text);wrote(q.id,'them',h.line+(h.note?' ('+h.note+')':''));const told='"'+h.line+'"'+(h.note?' ('+h.note+')':'')+r.note,out='You: "'+text+'" '+people[q.id].name+': '+told;
    if(!panel()?.take(q.id,told,text))say(out,seconds(out));
    persist();
    return true;
  }
  // a question after the way somewhere: whoever it was put to tells it, or will not (./asking.js), with no need of the exchange
  function answerWay(text,list){
    const first=planReplies({words:text,people:list,lastWith:ex?.lastWith,rng:()=>1})[0],q=first&&list.find(p=>p.id===first.id);
    if(!q||!way(q.id,text,q))return false;
    ex?.cancel();engaged.clear();line='';
    life.attend?.(q.life,here.x,here.z,4);meet(q.id);
    const list_=panel();if(list_?.id===q.id){list_.you(text);list_.thinking(q.id)}
    noteTurn(memory(q.id),'crawler',text,now());persist();
    return true;
  }
  // hand words to the exchange; list: PERSON rows with the life id and place
  function send(text,list){
    const was=words,wasShown=shown;words=text;shown=false;asked='';
    const r=talk().hear(text,list);
    if(!r.plan.length){words=was;shown=wasShown;return false}
    engaged.clear();
    for(const {id} of r.plan){const q=list.find(p=>p.id===id);engaged.set(id,{life:q.life,x:q.x,z:q.z});speaker(id,q.sex)}
    // written down under whoever answers first, and under each of the others once they do answer
    wrote(r.plan[0].id,'me',text);yet.clear();for(const {id} of r.plan.slice(1))yet.add(id);
    face=0;
    return true;
  }
  const row=(o,id,dist,facing)=>{const persona=personaOf(id);
    return {id,name:persona.name,short:persona.short,aliases:persona.aliases,dist,facing,talk:persona.talk,persona,life:o.id,x:o.x,z:o.z,sex:o.sex}};

  // the named people within earshot, distances in feet between the two bodies
  function near(){
    if(gone||away||!here)return [];
    const me=here,after=new Set(chasing()),out=new Map(),open=panel()?.id;
    for(const o of about(me.x,me.z,open?LEAVE:EAR_REACH)){
      if(o.asleep||after.has(o.id)||!together(o,me))continue;
      const id=who(o);if(!id||!has(people,id))continue;
      const d=Math.hypot(o.x-me.x,o.z-me.z),f=d<0.7?1:((o.x-me.x)*me.fx+(o.z-me.z)*me.fz)/d;
      let feet=Math.max(0,d-BODIES)/FOOT;
      // across a stall's counter, where one stands to talk with them, is near enough
      if(people[id].kind==='stall'&&f>0.6)feet=Math.min(feet,COUNTER);
      // whoever the reply list is open on hears, and answers first
      if(id===open){out.set(id,row(o,id,0,1));continue}
      if(feet>5||out.get(id)?.dist<=feet)continue;
      out.set(id,row(o,id,feet,f>0.5?f:0));
    }
    return [...out.values()].sort((a,b)=>a.dist-b.dist);
  }
  // the player's spoken words
  function hear(text){
    asked='';
    let list=near();if(!list.length)return;
    const willing=list.filter(p=>!shut(p.id));
    if(willing.length<list.length){
      // whoever was spoken to and will not talk says so; the rest of those who will not only keep quiet
      const first=planReplies({words:text,people:list,lastWith:ex?.lastWith,rng:()=>1})[0];if(!first)return;
      if(!willing.some(p=>p.id===first.id)){
        ex?.cancel();engaged.clear();const q=list.find(p=>p.id===first.id);
        life.attend?.(q.life,here.x,here.z,4);quote(q.id,refusal(personOf(q.id)));
        return;
      }
      list=willing;
    }
    if(!answerNews(text,list)&&!answerWay(text,list))send(text,list);
  }

  return {
    personaOf,memory,memories,
    // someone spoken with on an earlier visit
    metBefore:id=>(mem.get(id)?.met|0)>0,
    // somebody else has their place: nothing is remembered of what was said
    forget(id){mem.delete(id);voiced.delete(id);warmed.delete(id);personaOf.reset?.()},
    // a line said by the talk button's own steps is part of what they remember
    noted(id,text){noteTurn(memory(id),'npc',text,now())},
    hello:id=>greeting(personaOf(id),memory(id),{now:now(),player:player(),rng}),
    // a sentence picked from the reply list, or typed there: put to that one person
    ask(o,me,text){
      const id=o.person;if(!has(people,id))return;
      here={x:me.x,y:me.y,z:me.z,fx:me.fx,fz:me.fz};
      if(answerNews(text,[row(o,id,0,1)])||answerWay(text,[row(o,id,0,1)]))return;
      const list=panel();if(list?.id===id)list.you(text);else say('You: "'+text+'"',seconds(text));
      if(send(text,[row(o,id,0,1)])&&list?.id===id){shown=true;asked=text}
    },
    // every frame of the player's own visit. off: up in the air, leaving, or otherwise out of anybody's hearing
    update(dt,me,isOff){
      if(gone)return;
      here={x:me.x,y:me.y,z:me.z,fx:me.fx,fz:me.fz};away=!!isOff;
      if(!off&&onVoice)off=onVoice({near,hear,saying:()=>line?[line]:[]})||null;
      if(!ex?.busy)return;
      if(away){ex.cancel();engaged.clear();line='';return}
      if((face-=dt)>0)return;face=0.4;
      const around=life.near(me.x,me.z,LEAVE+4);
      for(const [id,q] of engaged){
        const o=around.find(p=>p.id===q.life);if(o){q.x=o.x;q.z=o.z}
        // (who() keeps a passer-by's entry fresh; another body under the same id is somebody else)
        if(o&&(o.busy||who(o)!==id)||Math.hypot(q.x-me.x,q.z-me.z)>LEAVE){ex.leave(id);engaged.delete(id)}
        else life.attend?.(q.life,me.x,me.z,1.5);   // stopped, and facing the player
      }
    },
    cancel(){ex?.cancel();engaged.clear();line=''},
    // somebody else's visit is being watched: the microphone's words reach nobody
    deafen(){away=true;this.cancel()},
    get busy(){return !!ex?.busy},
    // whether the AI wrote the last line of open talk this visit (before any: not known to be there)
    get ai(){return aiUp},
    dispose(){if(gone)return;gone=true;try{off?.()}catch(e){console.warn(e)}off=null;ex?.cancel();engaged.clear()},
  };
}
