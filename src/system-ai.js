/* ---------- The System AI: the lobby's fourth computer ----------
   The player types a question; findFacts (ai/game-knowledge.js) picks the matching facts from the game's own registries and the
   /system ask (ai/brain-prompts.js) turns them into a short answer, which is shown, spoken in the system_ai voice and shown on the
   terminal's screen in the world for everyone in the lobby. Answer order: the browser model, the host's AI, the AI helper (game.js
   systemBrain); with none of them the best matching fact is read out ("archives only"), or the "unsure" line when nothing matches.

   game.js hands in what it owns (c): $ (getElementById), store, brain(body) -> {j:{answer},via}|null, voice {line,say,stop,pos} (npc-voice.js),
   screen(lines) (the in-world screen), send(m) (multiplayer), name() and inLobby(). */
import {findFacts,archiveAnswer} from './ai/game-knowledge.js';

export const SPEAKER='system_ai';
const MAX_TURNS=8,CLIP_Q=300,CLIP_A=600,HEARD=9;
const clip=(v,n)=>String(v??'').replace(/\s+/g,' ').trim().slice(0,n);
const LINES={greet:'system_ai.greet.01',think:'system_ai.think.01',unsure:'system_ai.unsure.01',offline:'system_ai.offline.01'};
export const UNSURE_TEXT="I couldn't find that in my records. Try asking another way.";
export const OFFLINE_TEXT='My language core is offline right now, so here is what the archives say.';

// word-wrap for the terminal's small screen: at most `rows` lines of `width` characters, ending in an ellipsis when cut
export function wrapScreen(text,width=30,rows=4){
  const lines=[];let cur='';
  for(const w of clip(text,400).split(' ')){
    if(!w)continue;
    if(cur&&(cur+' '+w).length>width){lines.push(cur);cur=w}else cur=cur?cur+' '+w:w;
  }
  if(cur)lines.push(cur);
  const out=lines.slice(0,rows).map(l=>l.slice(0,width));
  if(lines.length>rows)out[rows-1]=out[rows-1].slice(0,width-1).replace(/[ ,.;:]+$/,'')+'…';
  return out;
}
export const screenLines=(q,a)=>['System AI','Q: '+clip(q,60).slice(0,28)+(clip(q,60).length>28?'…':''),...wrapScreen(a,30,4)];

export function createSystemAi(c){
  const $=c.$,log=$('sysaiLog'),form=$('sysaiForm'),input=$('sysaiInput'),askBtn=$('sysaiAsk'),speakChk=$('sysaiSpeak'),status=$('sysaiStatus');
  const turns=[];            // {who:'player'|'ai',text}, newest last, at most MAX_TURNS
  let busy=false,greeted=false,run=0,lastHeard=0;
  const speakOn=()=>c.store.get('sysaiSpeak',true)!==false;
  speakChk.checked=speakOn();
  speakChk.addEventListener('change',()=>{c.store.set('sysaiSpeak',speakChk.checked);if(!speakChk.checked)c.voice.stop(SPEAKER)});

  function render(){
    log.replaceChildren(...turns.map(t=>{
      const row=document.createElement('p');row.className=t.who==='ai'?'sysai-a':'sysai-q';
      const who=document.createElement('b');who.textContent=t.who==='ai'?'System AI':(c.name()||'You');
      row.append(who,' '+t.text);return row;
    }));
    log.scrollTop=log.scrollHeight;
  }
  const push=(who,text)=>{turns.push({who,text:clip(text,CLIP_A)});while(turns.length>MAX_TURNS)turns.shift();render()};
  const setStatus=t=>{status.textContent=t};
  const say=text=>speakOn()?c.voice.say(text,{speaker:SPEAKER,pos:c.voice.pos(),live:true}):Promise.resolve(null);
  const line=key=>speakOn()?c.voice.line(LINES[key],{pos:c.voice.pos(),live:true}):Promise.resolve(null);
  const after=h=>h&&h.done?h.done:Promise.resolve();

  async function ask(raw){
    const question=clip(raw,CLIP_Q);
    if(!question||busy)return false;
    busy=true;const mine=++run;
    c.voice.stop(SPEAKER);
    const history=turns.slice(-6).map(t=>({who:t.who,text:clip(t.text,300)}));
    push('player',question);input.value='';
    askBtn.disabled=true;setStatus('Checking the archives…');
    const facts=findFacts(question,{maxChars:2400});
    const body={question,history,facts:facts.map(f=>({title:f.title,text:f.text})),player:clip(c.name(),24)};
    const thinkTimer=setTimeout(()=>{if(run===mine)line('think')},1600);
    let answer='',via='',spoken=null,shown='';
    try{
      const r=await c.brain(body).catch(()=>null);
      const text=clip(r?.j?.answer,CLIP_A);
      if(text){answer=text;via=r.via||'AI helper'}
      else if(facts.length){
        const a=archiveAnswer(facts);
        answer=OFFLINE_TEXT+' '+a;shown=a;via='archives only';
        spoken=async()=>{await after(await line('offline'));if(run===mine)return say(a)};
      }else{answer=UNSURE_TEXT;via='archives only';spoken=()=>line('unsure')}
    }finally{clearTimeout(thinkTimer)}
    if(run!==mine)return false;   // a newer question took over
    push('ai',answer);setStatus('Answered by '+via+'.');
    askBtn.disabled=false;busy=false;
    c.screen(screenLines(question,shown||answer));
    c.send({k:'sysai',q:question,a:shown||answer,name:clip(c.name(),24)});
    c.voice.stop(SPEAKER);
    if(spoken)spoken();else say(answer);
    return true;
  }
  form.addEventListener('submit',e=>{e.preventDefault();ask(input.value)});

  return {
    ask,
    // the panel opened: say hello once, put the cursor in the box on a keyboard
    open(){
      setStatus(turns.length?'':'Ask about controls, floors, bosses, creatures, potions or weapons.');
      render();
      if(!greeted){greeted=true;line('greet')}
    },
    close(){run++;busy=false;askBtn.disabled=false;c.voice.stop(SPEAKER)},
    focus(){input.focus()},
    // another player's exchange: show it on the terminal's screen, and speak it when we stand close and have speech on
    receive(m){
      const q=clip(m.q,CLIP_Q),a=clip(m.a,CLIP_A);
      if(!q||!a)return;
      const now=performance.now();
      if(now-lastHeard<2500)return;
      lastHeard=now;
      c.screen(screenLines(q,a));
      if(c.inLobby()&&speakOn()&&c.voice.distance()<=HEARD&&!busy)c.voice.say(a,{speaker:SPEAKER,pos:c.voice.pos(),range:HEARD+6,live:true});
    },
    get turns(){return turns},
  };
}
