/* ---------- The Room Builder door: the lobby's door that builds a room you describe ----------
   The player types (or dictates) a room into the panel; planRoom (plan.js) turns the words into a spec, the door answers in the System AI voice and
   builds the room's Three.js content phase by phase (build.js) while the player walks about the lobby. The door's little screen shows the request,
   the phase and a loading bar; when the room is ready the lamp lights, the screen says so and a ding plays. Using the door then walks in.

   game.js hands in what it owns (c): $ (getElementById), store, voice {say,stop,pos,distance} (npc-voice.js), door(state,lines,progress) (the door's in-world
   screen, lamp and light strip), sfx(name), send(m) (multiplayer), name(), inLobby(), mpOn().
   Shared door (multiplayer): the player who asked owns the door's state and publishes it (rbuild: state, progress, and the request text and seed
   with a build id). Every other client plans and builds its own copy of the same room from that text and seed (planRoom and the build are
   deterministic), phase by phase in step with the owner's progress, so the room is ready on every machine when the lamp lights. A copy that is
   not finished when a player walks in is finished behind the loading screen (take().finish()). The newest build id wins (a Lamport-style
   counter plus a random tag), so a new request after ready replaces the door for everyone; a player already inside keeps the copy they borrowed
   until they leave (lend/release). Old clients send no text or seed: their state is shown on the screen only.
   Voice: speaker 'system_ai' through sayText (live synthesis only). With no voice server it returns null and nothing is said: the reply is always
   written on the panel and on the screen too. */
import {planRoom,LINES,MAX_TEXT,buildSeconds} from './plan.js';
import {createRoomBuild} from './build.js';

export const SPEAKER='system_ai';
const HEARD=9;
const clip=(v,n)=>String(v??'').replace(/\s+/g,' ').trim().slice(0,n);
export const idleLines=()=>['ROOM BUILDER','Ask me for a room'];
// the screen shows: title, the request in quotes (clipped), phase and percent; the bar is drawn by the sign itself
export function screenLines(st){
  const q=st.text?'"'+clip(st.text,24)+(st.text.length>24?'…':'')+'"':'';
  if(st.state==='building')return ['ROOM BUILDER',q,st.phase+'  '+Math.floor(st.progress*100)+'%'];
  if(st.state==='ready')return ['ROOM BUILDER',q,'READY - walk in'];
  return idleLines();
}

export function createRoomBuilder(c){
  const $=c.$,log=$('rbLog'),form=$('rbForm'),input=$('rbInput'),mic=$('rbMic'),speakChk=$('rbSpeak'),status=$('rbStatus');
  const turns=[];
  let state='idle',spec=null,build=null,text='',phase='',progress=0,clock=0,total=0,cursor=0,running=false,phaseDone=false,starts=[],greeted=false,lastHeard=0,ticket=0;
  // the shared door: mine = I asked for this room and publish its state; bid orders requests (newest wins); lent = the build a player walked in with
  let mine=true,bid='',rev=0,pending=null,lent=null;
  const tag=Math.random().toString(36).slice(2,8);
  const bidOf=n=>String(n).padStart(6,'0')+'-'+tag;
  const speakOn=()=>c.store.get('sysaiSpeak',true)!==false;     // shared with the System AI's toggle
  speakChk.checked=speakOn();
  speakChk.addEventListener('change',()=>{c.store.set('sysaiSpeak',speakChk.checked);if(!speakChk.checked)c.voice.stop(SPEAKER)});

  function render(){
    log.replaceChildren(...turns.map(t=>{
      const row=document.createElement('p');row.className=t.who==='ai'?'rb-a':'rb-q';
      const who=document.createElement('b');who.textContent=t.who==='ai'?'Door':(c.name()||'You');
      row.append(who,' '+t.text);return row;
    }));
    log.scrollTop=log.scrollHeight;
  }
  const push=(who,t)=>{turns.push({who,text:clip(t,300)});while(turns.length>6)turns.shift();render()};
  const say=t=>speakOn()?c.voice.say(t,{speaker:SPEAKER,pos:c.voice.pos(),live:true}):Promise.resolve(null);
  const reply=t=>{push('ai',t);c.voice.stop(SPEAKER);say(t)};
  const snapshot=()=>({state,text,phase,progress,title:spec?.title||''});
  function show(){
    const lines=screenLines(snapshot());
    c.door(state,lines,state==='idle'?null:state==='ready'?1:progress);
    publish();
  }
  let lastSent='',remote=null,repub=0;
  function publish(force=false){
    if(!mine)return;   // only the player who asked speaks for the door
    const m={k:'rbuild',st:state,q:clip(text,60),ph:phase,p:Math.round(progress*100),t:clip(spec?.title||'',40),name:clip(c.name(),24),
      req:clip(text,MAX_TEXT),seed:spec?spec.seed>>>0:undefined,bid:bid||undefined};
    const sig=JSON.stringify([m.st,m.q,m.ph,m.p,m.bid]);
    if(!force&&sig===lastSent)return;
    lastSent=sig;c.send(m);
  }
  function setStatus(t){status.textContent=t}

  function ask(raw){
    const request=clip(raw,MAX_TEXT);
    if(!request){setStatus(LINES.empty);reply(LINES.empty);return false}
    if(state==='building'){push('player',request);input.value='';reply(LINES.busy);setStatus(LINES.busy);return false}
    const replacing=state==='ready';
    push('player',request);input.value='';
    discard();
    text=request;spec=planRoom(request);
    mine=true;bid=bidOf(++rev);
    begin();
    phase=build.phases[0].name;state='building';
    reply((replacing?LINES.replaced+' ':'')+spec.reply);
    setStatus('Building: '+spec.title+'. You can walk around while it builds.');
    show();publish(true);
    return true;
  }
  // a fresh build of `spec` with its phase timings; the walker borrows it (lent) and keeps it past a replacement
  function begin(){
    ticket++;pending=null;
    build=createRoomBuild(spec);
    total=buildSeconds(spec);clock=0;cursor=0;running=false;phaseDone=false;progress=0;
    let at=0;starts=build.phases.map(p=>{const s=at;at+=p.weight*total;return s});
  }
  function discard(){if(build&&build!==lent)build.dispose();build=null;ticket++}
  // a copy of someone else's room: the same text and seed give the same room
  function adopt(m){
    discard();mine=false;bid=m.bid;rev=Math.max(rev,parseInt(m.bid,36)||0);
    text=clip(m.req,MAX_TEXT);spec=planRoom(text,{seed:m.seed>>>0});
    begin();
    state=m.st==='ready'?'ready':'building';phase=m.ph;progress=Math.max(0,Math.min(1,m.p/100));
    setStatus(state==='ready'?'Ready: '+spec.title+'. Walk up to the door and use it.':'Building: '+spec.title+'. You can walk around while it builds.');
  }
  // run the copy's next phase (a follower does not wait on a clock: it keeps step with the owner's progress, or runs flat out when the room is ready)
  function runNext(){
    if(!build||running||cursor>=build.phases.length)return pending;
    running=true;const mineTicket=ticket,ph=build.phases[cursor];
    return pending=Promise.resolve().then(()=>ph.run()).catch(e=>console.warn('room builder phase',ph.name,e)).then(()=>{if(mineTicket===ticket){cursor++;running=false}});
  }
  function follow(){
    if(!build||running||cursor>=build.phases.length)return;
    if(state==='ready'||progress*total>=starts[cursor])runNext();
  }
  async function complete(b=build){
    const mineTicket=ticket;
    while(b===build&&mineTicket===ticket&&cursor<b.phases.length){await runNext()}
  }
  function finish(){
    state='ready';progress=1;phase='Ready';
    setStatus('Ready: '+spec.title+'. Walk up to the door and use it.');
    c.sfx('ding');
    show();publish(true);
    push('ai',LINES.ready);
    if(c.voice.distance()<=HEARD*2)say(LINES.ready);
  }
  // called every frame (any state): moves the build along. dt is real seconds.
  function tick(dt){
    if(state!=='idle'&&mine&&(repub+=dt)>4){repub=0;publish(true)}   // a player who joins later still sees the door
    if(!mine){follow();return}
    if(state!=='building'||!build)return;
    const ph=build.phases,n=ph.length;
    clock+=Math.min(dt,0.25);
    // a phase's work runs when its time comes; the clock waits for slow work (a nature bake) rather than running past it
    if(!running&&cursor<n&&clock>=starts[cursor]){
      running=true;phaseDone=false;const mine=++ticket;
      Promise.resolve().then(()=>ph[cursor].run()).catch(e=>console.warn('room builder phase',ph[cursor]?.name,e)).then(()=>{if(mine===ticket)phaseDone=true});
    }
    if(running){
      const end=starts[cursor]+ph[cursor].weight*total;
      if(!phaseDone)clock=Math.min(clock,end-0.001);
      else if(clock>=end){cursor++;running=false;if(cursor<n)phase=ph[cursor].name}
    }
    if(cursor>=n){finish();return}
    progress=Math.min(0.99,clock/total);
    const sig=Math.floor(progress*100)+phase;
    if(sig!==tick.sig){tick.sig=sig;show()}
  }
  form.addEventListener('submit',e=>{e.preventDefault();ask(input.value)});

  // dictation: the browser's speech recognition when it has one (the text box always works)
  const SR=typeof window!=='undefined'&&(window.SpeechRecognition||window.webkitSpeechRecognition);
  let rec=null;
  if(!SR)mic.hidden=true;
  else mic.addEventListener('click',()=>{
    if(rec){try{rec.stop()}catch{}return}
    try{
      const r=new SR();r.lang='en-US';r.interimResults=true;r.maxAlternatives=1;
      r.onresult=e=>{let t='';for(let i=0;i<e.results.length;i++)t+=e.results[i][0].transcript;input.value=clip(t,MAX_TEXT)};
      r.onerror=()=>{setStatus('The microphone is not available. Type your request instead.')};
      r.onend=()=>{rec=null;mic.classList.remove('rb-live');mic.setAttribute('aria-pressed','false')};
      rec=r;mic.classList.add('rb-live');mic.setAttribute('aria-pressed','true');r.start();
    }catch{rec=null;setStatus('The microphone is not available. Type your request instead.')}
  });

  show();
  return {
    ask,tick,
    open(){
      setStatus(state==='building'?'Building: '+(spec?.title||'')+'.':state==='ready'?'Ready: '+spec.title+'.':'Describe a room: its look, size, light and what is in it.');
      render();
      if(!greeted){greeted=true;push('ai',LINES.greet);say(LINES.greet)}
    },
    close(){if(rec){try{rec.abort()}catch{}rec=null}c.voice.stop(SPEAKER)},
    focus(){input.focus()},
    // the door's own state, for the walk-in and for tests
    get state(){return state},get ready(){return state==='ready'},get spec(){return spec},get build(){return build},get progress(){return progress},get phase(){return phase},get text(){return text},
    update(t){build?.update(t)},
    // another player's door: its screen and lamp, and (from a client that sends the request and seed) a copy of its room
    receive(m){
      if(!c.inLobby()||!['idle','building','ready'].includes(m.st))return;
      const full=m.st!=='idle'&&typeof m.req==='string'&&m.req&&Number.isFinite(m.seed)&&typeof m.bid==='string'&&m.bid;
      if(full){
        if(m.bid>bid){const was=state;adopt(m);show();if(m.st==='ready'&&was!=='ready')c.sfx('ding')}
        else if(m.bid===bid&&!mine){
          const was=state;state=m.st==='ready'?'ready':'building';phase=m.ph;progress=Math.max(0,Math.min(1,m.p/100));
          if(state==='ready'){progress=1;if(was!=='ready'){setStatus('Ready: '+spec.title+'. Walk up to the door and use it.');push('ai',LINES.ready);c.sfx('ding')}}
          show();
        }
        return;
      }
      remote={st:m.st,text:m.q,phase:m.ph,progress:Math.max(0,Math.min(100,m.p))/100,name:m.name};
      applyRemote();
      const now=performance.now();
      if(m.st==='ready'&&now-lastHeard>3000){lastHeard=now;c.sfx('ding')}
    },
    // what to build when the player walks in (the room descriptor reads it); null until ready
    // a copy that is not finished yet comes with finish(), which builds what is left (the walk-in does it behind the loading screen)
    take(){
      if(state!=='ready'||!build)return null;
      lent=build;const b=build;
      return {spec,build:b,pending:()=>cursor<b.phases.length&&b===build,finish:()=>complete(b)};
    },
    // the walker has left: let go of the borrowed build (disposed now if the door has moved on to another room)
    release(made){if(!made)return;if(lent===made.build)lent=null;if(made.build!==build)made.build.dispose()},
    get mine(){return mine},get bid(){return bid},get copyDone(){return !build||cursor>=build.phases.length},
    // for the tests: run the clock forward
    async advance(sec){for(let i=0;i<Math.ceil(sec/0.1);i++){tick(0.1);await new Promise(r=>setTimeout(r,0))}},
  };
  // a remote builder's state replaces what the door shows (only when we are not building one ourselves)
  function applyRemote(){
    if(state!=='idle'||!remote)return;
    c.door(remote.st,screenLines({state:remote.st,text:remote.text,phase:remote.phase,progress:remote.progress}),remote.st==='idle'?null:remote.progress);
  }
}
