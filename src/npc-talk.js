/* ---------- Talking with the maze's characters ----------
   The glue between the rules of open talk (src/conversation.js), the player's microphone (src/ai/listen.js) and the game:
   who is in earshot, the talk panel's replies and suggestions, the Speak row's one listen, what each character remembers, the captions, what friends
   are told, and the o.exchange / o.onVoice that door rooms get. game.js hands everything in through X and calls in; this
   file never imports game.js. */
import {createExchange,cleanMemory,cleanWords,noteTurn,suggest,mergeChoices,greeting,readTime,EARSHOT_FT} from './conversation.js';
import {createListener} from './ai/listen.js';
import {ears,localAiEnabled} from './ai/local-ai.js';
import {personaOf} from './characters/index.js';
import {held,controlLabel} from './input.js';

// the maze's scale: 0.546 units to a real meter (game.js, "World scale")
const FT_PER_UNIT=1/(0.546*0.3048);
// between the two bodies, not their centers: 0.3 m of character and 0.2 m of player
const BODIES_FT=0.5/0.3048;
const HEARD_UNITS=2.5,LEAVE_UNITS=2.5,SCAN_MS=200,QUEUE_MS=15000,BOUGHT_MS=90000;
// one listen from the Speak row: until this much quiet after words, or this long; and how long to wait for the mic and the ears
const ONCE_MS=10000,ONCE_HUSH_S=0.9,ONCE_WAIT_MS=60000,ALONE_MS=3000;
const esc=s=>String(s??'').replace(/[&<>"]/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[c]));
const MEMORY_KEY='npcMemory';
export const NO_EARS_HINT='Characters can hear you once Run AI on this computer is on in Settings.';
const clip=(s,n)=>String(s??'').replace(/[\u0000-\u001f\u007f]/g,' ').replace(/\s+/g,' ').trim().slice(0,n);

export function createNpcTalk(X){
  let memories=null;
  const memory=id=>{
    if(!memories){
      memories={};const saved=X.store.get(MEMORY_KEY,null);
      if(saved&&typeof saved==='object')for(const k of Object.keys(saved))if(personaOf(k))memories[k]=cleanMemory(saved[k]);
    }
    return memories[id]??=cleanMemory(null);
  };
  const save=()=>{if(memories)X.store.set(MEMORY_KEY,memories)};
  const personaFor=n=>n&&n.type!=='lurk'?personaOf(n.type):null;
  const speakerOf=type=>X.NPC_SPEAKER[type]||type;
  // the panel open on a character who can be talked with
  const panel=()=>{const t=X.talk();return t&&t.npc&&!t.choice&&!t.inv&&personaFor(t.npc)?t:null};

  /* ----- the asks ----- */
  const ask=path=>(body,{signal}={})=>X.brainPost(path,body,20000,{signal,noWait:true});
  const askTalk=ask('/talk'),askNotes=ask('/notes'),askChoices=ask('/choices');

  /* ----- the maze ----- */
  let talker=null,line='',pending=null,bought=null;
  const remote=new Map();   // npc type -> {until, line, n, from}: a friend's reply playing here
  function scene(){
    const {R,P}=X,s=['This is floor '+R.depth+' of the maze.'],who=X.myName();
    if(P.hp<X.maxHp())s.push(who+' is hurt.');
    if(P.fuel<25)s.push('Their torch is low.');
    const w=X.weaponName();if(w)s.push('They hold the '+w+' Gorrum forged.');
    if(bought&&performance.now()-bought.at<BOUGHT_MS)s.push('They just bought: '+bought.what+'.');
    return s.join(' ');
  }
  const player=()=>({name:X.myName(),what:'a level '+X.plLevel()+' delver'});
  const maze=createExchange({
    ask:askTalk,notes:askNotes,memory,player,scene,
    // follow-up replies are only worked out while there is a panel to show them
    choices:(body,o)=>panel()?askChoices(body,o):null,
    onChoices:({list})=>{
      const t=panel();if(!t)return;
      t.ai=list;
      if(!t.sugg)return;
      const at=(t.opts||[]).findIndex(q=>q.reply);
      t.sugg=mergeChoices(t.sugg,list,{keep:t.moved&&at>=0?t.sel-at:-1});X.paint();
    },
    speak:(id,text,{person})=>X.speak(text,{speaker:speakerOf(id),pos:{x:person.n.x,z:person.n.z}}),
    hush:id=>X.stopSpeaker(speakerOf(id)),
    onLine:({id,line:text,person})=>{
      line=text;talker=person.n;
      const short=person.short,t=panel();
      if(t){
        const own=t.npc.type===id;
        // someone chiming in goes under the first answer, not over it
        const lines=[...(t.chat?.lines||[]),own?text:short+': '+text];
        t.chat={you:t.chat?.you||'',lines,text:lines.join('\n'),thinking:false};t.sugg=null;
        X.paint();
      }else X.say(short+': "'+text+'"',readTime(text)/1000+1);
      save();
      const i=X.F?.npcs.indexOf(person.n)??-1;
      if(X.MP.on&&i>=0)X.mpSend({k:'nsay',d:X.R.depth,t:id,i,line:clip(text,300),n:clip(X.myName(),24)});
    },
    onState:state=>{
      if(state!=='speaking'){talker=null;line=''}
      if(state==='idle'){
        const t=panel();
        if(t?.chat?.thinking){t.chat=null;X.paint()}
        save();
      }
    },
    onNotes:save,
  });

  function person(n,dist,facing){
    const p=personaFor(n);
    return {id:n.type,name:p.name,short:p.short,aliases:p.aliases,talk:p.talk,persona:p,dist,facing,n};
  }
  // everyone of the maze who would hear the player now: the one whose panel is open, then whoever is in earshot
  function mazePeople(){
    const F=X.F,P=X.P,out=[],open=panel()?.npc;
    if(!F||!F.npcs||P.down)return out;
    for(const n of F.npcs){
      if(!personaFor(n))continue;
      if(n===open){out.push(person(n,0,1));continue}
      if(n.fall||n.sick>0||n.knock>0||X.upstairs())continue;
      const x=n.x+(n.ox||0),z=n.z+(n.oz||0),dx=x-P.x,dz=z-P.z,d=Math.hypot(dx,dz);
      // someone whose counter the player stands at (the talk prompt shows) counts as close enough
      let ft=Math.max(0,d*FT_PER_UNIT-BODIES_FT);
      if(n===X.nearNpc())ft=Math.min(ft,EARSHOT_FT-0.5);
      if(ft>EARSHOT_FT||!X.los(P.x,P.z,n.x,n.z))continue;
      const cos=d>0.01?(dx*Math.cos(P.yaw)+dz*Math.sin(P.yaw))/d:1;
      out.push(person(n,ft,cos>0.7?Math.min(0.99,cos):0));
    }
    return out.sort((a,b)=>a.dist-b.dist);
  }
  const remoteBusy=people=>{const now=performance.now();return people.some(p=>(remote.get(p.id)?.until||0)>now)};
  // the player's words, typed or heard, go to the characters who can hear them
  function deliver(words,people){
    const said=cleanWords(words);if(!said||!people.length)return false;
    const t=panel();
    if(t){
      t.chat={you:said,text:'...',thinking:true};t.sugg=t.ai=null;
      // the one at the counter answers first
      if(maze.lastWith&&maze.lastWith!==t.npc.type)maze.leave(maze.lastWith);
      X.stopSpeaker(speakerOf(t.npc.type));
      X.paint();
    }
    // a friend's reply is still playing from one of them: wait for it, so nobody talks over themself
    if(remoteBusy(people)){pending={words:said,at:performance.now()};return true}
    pending=null;
    const {plan}=maze.hear(said,people);
    if(plan.length)save();
    return plan.length>0;
  }

  /* ----- the talk panel ----- */
  // on opening: someone met before greets with what they remember; a first meeting keeps the panel's own words
  function opened(t){
    const p=personaFor(t.npc);if(!p)return;
    const m=memory(t.npc.type),now=Date.now();
    if(m.met){
      const hello=greeting(p,m,{now,player:X.myName()});
      t.chat={you:'',text:hello,thinking:false};
      if(now-m.last>60000)noteTurn(m,'npc',hello,now);else m.last=now;
      X.speak(hello,{speaker:speakerOf(t.npc.type),pos:{x:t.npc.x,z:t.npc.z}});
    }else{m.met=1;m.last=now}
    save();
  }
  // the "Talk" options: things to say, kept until the next reply so moving the selection doesn't reshuffle them, then Speak.
  // t.moved (game.js moveTalk): the selection has moved since this list appeared
  function options(t){
    const p=personaFor(t.npc);if(!p)return [];
    if(!t.sugg){
      const ready=suggest(p,memory(t.npc.type)).map(s=>s.label);
      t.sugg=t.ai?mergeChoices(ready,t.ai):ready;t.moved=false;
    }
    const sp=speakRow();
    return [...t.sugg.map((label,i)=>({head:i?undefined:'Talk',label:esc(label),sub:'',cost:'',say:true,reply:true,fn:()=>deliver(label,mazePeople())})),
      {label:sp.label,sub:'',cost:'',say:true,dim:sp.off,fn:listenOnce}];
  }
  // a shop, gift or menu option was used: its own words replace the chat
  function used(t,q){
    if(!personaFor(t.npc))return;
    t.chat=null;t.sugg=t.ai=null;pending=null;maze.leave(t.npc.type);
    if(/gem/.test(q.cost||''))bought={what:q.label,at:performance.now()};
    if(t.line&&t.line!==t.noted){t.noted=t.line;noteTurn(memory(t.npc.type),'npc',t.line,Date.now());save()}
  }
  function closed(t){
    if(!t?.npc||!personaFor(t.npc))return;
    pending=null;maze.leave(t.npc.type);cancelListen();
  }

  /* ----- a friend's reply ----- */
  function remoteLine({i,t,line:text,n:name},from){
    const n=X.F?.npcs?.[i],p=personaFor(n);
    if(!p||n.type!==t)return;
    const now=performance.now(),had=remote.get(t),P=X.P;
    if(had&&had.from===from&&now-had.at<1500)return;
    if(Math.hypot(n.x-P.x,n.z-P.z)>HEARD_UNITS||!X.los(P.x,P.z,n.x,n.z))return;
    const said=clip(text,300),to=clip(name,24)||'a friend';
    if(!said||(maze.busy&&maze.speaking===t))return;
    const r={until:now+readTime(said),at:now,line:said,n,from};
    remote.set(t,r);
    const tp=panel(),who=p.short+', to '+to;
    if(tp){tp.chat={you:'',text:who+': '+said,thinking:false};X.paint()}
    else X.say(who+': "'+said+'"',readTime(said)/1000+1);
    Promise.resolve(X.speak(said,{speaker:speakerOf(t),pos:{x:n.x,z:n.z}})).then(h=>{if(h?.duration>0&&remote.get(t)===r)r.until=performance.now()+h.duration*1000}).catch(()=>{});
  }

  /* ----- door rooms ----- */
  const regs=new Set(),exchanges=new Set();
  function roomExchange(opts={}){
    const voiceOf=id=>opts.voiceOf?.(id)||{};
    const ex=createExchange({...opts,ask:askTalk,notes:askNotes,
      // wantChoices: false while the place has nowhere to show them
      choices:opts.onChoices?(body,o)=>opts.wantChoices?.()===false?null:askChoices(body,o):undefined,
      speak:(id,text)=>{const v=voiceOf(id);return v.speaker?X.speak(text,{speaker:v.speaker,pos:v.pos}):null},
      hush:id=>{const v=voiceOf(id);if(v.speaker)X.stopSpeaker(v.speaker)}});
    const hear=ex.hear;
    ex.hear=(words,people)=>{exchanges.add(ex);return hear(words,people)};
    return ex;
  }
  function onVoice(v){
    const reg={v,people:[]};regs.add(reg);
    return ()=>{regs.delete(reg)};
  }
  const safe=(f,d)=>{try{return f()??d}catch(e){console.warn(e);return d}};
  function roomPeople(){
    const all=[];
    for(const r of regs){r.people=safe(()=>r.v.near(),[]).filter(p=>p&&p.dist<=EARSHOT_FT);all.push(...r.people)}
    return all.sort((a,b)=>a.dist-b.dist);
  }

  /* ----- the microphone ----- */
  let listener=null,tapped=null,copy=null,people=[],scanned=-1e9,lastPeople=[],lastAt=-1e9,warming=false;
  const earsAble=()=>localAiEnabled()&&ears.state!=='unsupported'&&ears.state!=='failed';
  const canListen=()=>X.BRAIN.on||earsAble();
  // will words be written out right now? (what the HUD line promises)
  const canHear=()=>X.BRAIN.on||earsAble()&&ears.state==='ready';
  async function helper(wav){
    if(!X.BRAIN.on)return null;
    try{
      const r=await fetch(X.BRAIN.url+'/transcribe',{method:'POST',headers:{'Content-Type':'audio/wav'},body:wav,signal:AbortSignal.timeout(20000)});
      const j=r.ok?await r.json():null;return typeof j?.text==='string'?j.text:null;
    }catch{return null}
  }
  const saying=()=>{
    const now=performance.now(),out=line?[line]:[];
    for(const r of remote.values())if(r.until>now)out.push(r.line);
    for(const r of regs)out.push(...safe(()=>r.v.saying?.(),[]));
    return out;
  };
  // words the microphone made out (the listener's onHeard)
  function heard(words){
    if(X.state()==='room'){
      roomPeople();
      for(const r of regs)if(r.people.length)safe(()=>r.v.hear(words));
      return;
    }
    let near=mazePeople();
    // the player may have stepped back while the words were being written out
    if(!near.length&&performance.now()-lastAt<8000)near=lastPeople.filter(p=>X.F?.npcs.includes(p.n));
    deliver(words,near);
  }
  function mayListen(){
    const s=X.state();
    if(X.loading()||X.chatOpen()||X.phoneBusy()||X.P.down)return false;
    if(s==='room')return X.roomOpen();
    return s==='play'||s==='talk';
  }
  function dropCopy(){
    if(copy)for(const tr of copy.getTracks())tr.stop();
    copy=null;tapped=null;
  }
  // lets go of the characters' copy of the mic at once, also one still being tapped
  function micOff(){
    if(tapped){listener.detach();dropCopy()}
    people=[];
  }
  /* ----- the Speak row: one hands-free listen ----- */
  let once=null,shownSpeak='';   // {at: asked, from: listening since, or 0}
  function listenOnce(){
    if(once)return;
    if(!canListen()){X.say(NO_EARS_HINT,5);return}
    const mine=once={at:performance.now(),from:0};
    if(X.voiceMode()==='off')Promise.resolve(X.setVoiceMode('ptt')).then(()=>{
      if(X.voiceMode()==='off'){if(once===mine)once=null}   // no microphone: mpVoiceSet said so
      else X.say('Voice is on as push to talk. You can change it in Settings.',4);
    }).catch(e=>console.warn(e));
  }
  function cancelListen(){if(once){once=null;listener?.setActive(false)}}
  function speakRow(){
    const key=controlLabel('voice');
    return {label:once?once.from?'Listening...':'Getting ready to listen...':key?'Speak (hold '+key+')':'Speak',off:!canListen()};
  }

  function micTick(){
    const mode=X.voiceMode(),stream=X.VOX.stream,now=performance.now();
    if(once&&(X.state()==='title'||!canListen()||!once.from&&now-once.at>ONCE_WAIT_MS))once=null;
    // nobody to talk to on the title screen, so no copy of the mic is held there
    if(mode==='off'||!stream||X.state()==='title'){micOff();return}
    listener??=createListener({context:()=>X.audio(),ears,helper,saying,onHeard:heard});
    if(tapped!==stream){
      dropCopy();tapped=stream;
      // a copy of the mic for the characters: switching it on and off never changes what friends hear
      try{copy=new MediaStream(stream.getAudioTracks().map(tr=>tr.clone()));void listener.attach(copy)}catch(e){console.warn(e)}
    }
    if(!warming&&ears.state==='off'&&localAiEnabled()){
      warming=true;const go=()=>{warming=false;ears.warm()};
      if(window.requestIdleCallback)requestIdleCallback(go,{timeout:2000});else setTimeout(go,500);
    }
    listener.setMode(once?'ptt':mode);
    const may=mayListen();
    if(!may)people=[];
    else if(now-scanned>=SCAN_MS){
      scanned=now;people=X.state()==='room'?roomPeople():mazePeople().filter(p=>p.dist<=EARSHOT_FT);
      if(people.length&&X.state()!=='room'){lastPeople=people;lastAt=now}
    }
    const on=may&&people.length>0&&canListen(),ptt=mode==='ptt'||!!once;
    let down=ptt&&(held('voice',X.keys)||X.touch.talk);
    if(once){
      if(on&&(once.from||canHear())){
        once.from||=now;down=true;
        if(now-once.from>ONCE_MS||listener.hush>ONCE_HUSH_S){down=false;once=null}
      }else if(once.from||!people.length&&now-once.at>ALONE_MS)once=null;
    }
    if(on){listener.setActive(true);if(down)listener.press();else listener.release()}
    else{listener.release();listener.setActive(false)}
    const live=on&&(!ptt||down);
    if(copy)for(const tr of copy.getAudioTracks())if(tr.enabled!==live)tr.enabled=live;
  }

  function tick(){
    micTick();
    const row=speakRow().label;
    if(row!==shownSpeak){shownSpeak=row;if(panel())X.paint()}
    const now=performance.now();
    if(pending){
      if(now-pending.at>QUEUE_MS)pending=null;
      else{const near=mazePeople();if(!remoteBusy(near))deliver(pending.words,near)}
    }
    // walking off leaves the exchange
    const id=maze.speaking;
    if(id&&!panel()&&talker&&Math.hypot(talker.x-X.P.x,talker.z-X.P.z)>LEAVE_UNITS)maze.leave(id);
  }
  // the small line that says who can hear you
  function earLine(){
    if(!people.length||!listener||!canHear()||!mayListen())return '';
    const state=listener.state;
    if(state==='hearing')return 'Listening...';
    if(state==='thinking')return '...';
    const who=people[0].short||people[0].name;
    if(X.voiceMode()!=='ptt')return who+' can hear you';
    return 'Hold '+(controlLabel('voice')||controlLabel('voice','keyboard'))+' to talk to '+who;
  }

  return {
    opened,options,used,closed,say:words=>deliver(words,mazePeople()),heard,tick,earLine,remoteLine,listenOnce,speakRow,cancelListen,
    roomExchange,onVoice,memory,
    speaks:n=>{
      if(n===talker)return true;
      const r=remote.get(n.type);return !!r&&r.n===n&&r.until>performance.now();
    },
    // is there any way to write out what the player says?
    canListen,micOff,
    // a new floor, the title, death or a door room: whatever was being said stops
    reset(){cancelListen();maze.cancel();remote.clear();pending=null;talker=null;line='';people=[];lastPeople=[];bought=null},
    roomClosed(){cancelListen();for(const ex of exchanges)ex.cancel();exchanges.clear();regs.clear()},
    get maze(){return maze},
    get listener(){return listener},
    get copy(){return copy},
  };
}
