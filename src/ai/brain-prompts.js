/* ---------- The AI helper's prompts, for the model in the browser ----------
   The same asks as tools/mimic_brain.py (/pick, /riddle, /judge, /npc, /system, /talk, /notes,
   /choices), written for the small model that runs on the
   player's computer. Each returns what the helper's endpoint would return, or null when the browser gave no usable answer,
   so the caller can ask the helper next. Keep these in step with mimic_brain.py when either changes. */
const clip=(v,n)=>String(v??'').replace(/\s+/g,' ').trim().slice(0,n);
import FORGE from './forge-tasks.json' with {type:'json'};
import {cleanWords,cleanName,cleanReply,validRemember,keysOf} from '../conversation.js';

export function pickAsk(q){
  let clips=(Array.isArray(q?.clips)?q.clips:[]).filter(c=>c&&c.key&&c.text).slice(0,12);
  if(!clips.length)return null;
  const last=String(q.last||'');
  if(clips.length>=2)clips=clips.filter(c=>String(c.key)!==last).length?clips.filter(c=>String(c.key)!==last):clips;
  const keys=clips.map(c=>String(c.key));
  const lines=clips.map(c=>`${c.key} | "${clip(c.text,120)}"`).join('\n');
  return {
    prompt:'You are the mind of a mimic in a co-op horror maze game. The mimic looks exactly like the player '+
      `${clip(q.as||'a player',20)} and can replay recordings of that player's real voice. `+
      `It is hunting ${clip(q.victim||'another player',20)}, who is about ${q.distance??'?'} tiles away${q.dark?' in total darkness':''}.\n`+
      'Choose the ONE recording most likely to make the victim trust it and walk toward it: calls for help, '+
      '"come here", "over here", "I found it", "wait for me", or their name. Avoid lines that mention the mimic, '+
      'that sound like a warning, or that are just noise. \n\n'+
      `Recordings (key | what is said):\n${lines}\n\nAnswer with JSON only: {"key": "<one of the keys>"}`,
    schema:{type:'object',properties:{key:{type:'string',enum:keys}},required:['key']},
    temperature:0.5,maxTokens:40,
    read:o=>keys.includes(o?.key)?{key:o.key}:null,
  };
}

export function riddleAsk(q){
  return {
    prompt:'You write one original riddle for a hooded figure blocking a dark stone hallway in a co-op maze game. '+
      'The riddle must be new, not a famous one, and fair: a careful person can solve it from the words alone. '+
      'One or two spoken sentences. The answer is one to three ordinary words. '+
      "No gore, no slurs, no instructions about the game's controls. "+
      `Depth ${q?.depth??1}. Variation token (do not mention it): ${clip(q?.salt,80)}. `+
      'Answer with JSON only: {"riddle": "...", "answer": "..."}',
    schema:{type:'object',properties:{riddle:{type:'string'},answer:{type:'string'}},required:['riddle','answer']},
    temperature:0.9,maxTokens:160,
    read:o=>{
      const riddle=String(o?.riddle??'').trim(),answer=String(o?.answer??'').trim();
      return riddle&&answer&&riddle.length<=280&&answer.length<=80?{riddle,answer}:null;
    },
  };
}

export function judgeAsk(q){
  const riddle=clip(q?.riddle,280),answer=clip(q?.answer,80),guess=clip(q?.guess,80);
  if(!riddle||!answer||!guess)return null;
  return {
    prompt:'A player is answering a riddle in a maze game. Decide if their answer means the same thing as the intended answer. '+
      "Accept a paraphrase, a synonym, or a missing 'a' or 'the'. Reject a different idea, a joke, or a blank. "+
      `Do not reveal the answer.\nRiddle: ${riddle}\nIntended answer: ${answer}\nPlayer wrote: ${guess}\n`+
      'Answer with JSON only: {"ok": true} or {"ok": false}',
    schema:{type:'object',properties:{ok:{type:'boolean'}},required:['ok']},
    temperature:0,maxTokens:24,
    read:o=>typeof o?.ok==='boolean'?{ok:o.ok}:null,
  };
}

// how someone with no words talks, as the DnD app tells its model (Beast, Plant, Dead)
const NPC_STYLES=['plain','real','beast','plant','dead'];
const NPC_GESTURE_INTROS={
  beast:'You talk in animal sounds and body language (Beast). Only crawlers who can speak with animals understand your words; everyone else just sees what you do.',
  plant:'You talk in rustles, creaks and slow movement (Plant). Only crawlers who can speak with plants understand your words; everyone else just sees what you do. '+
    'You only know slow, local things: who walked past, weather, water, light, what grows and rots around you. You think in seasons, not minutes.',
  dead:'You are dead. A spell (Speak with Dead) gives your corpse a voice for a few questions (Dead). You only know what you knew in life, up to the moment you died. '+
    'Answer briefly, and often cryptically.',
};
export function npcAsk(q){
  const name=clip(q?.name,40);
  if(!name)return null;
  const role=clip(q.role,160),story=clip(q.story,900),manner=clip(q.manner,300),knows=clip(q.knows,500);
  const secret=clip(q.secret,300),mood=clip(q.mood,40)||'polite';
  const cr=q.crawler&&typeof q.crawler==='object'?q.crawler:{};
  const who=clip(cr.name,24)||'the crawler';
  const what=[/^\d+$/.test(String(cr.level??''))?`level ${parseInt(cr.level,10)||1}`:'',clip(cr.race,20),clip(cr.job,20)].filter(Boolean).join(' ');
  const lines=(Array.isArray(q.history)?q.history:[]).slice(-6).filter(h=>h&&typeof h==='object'&&h.text)
    .map(h=>`${h.who==='npc'?name:who}: "${clip(h.text,200)}"`);
  const say=clip(q.say,140),topic=clip(q.topic,12);
  // gossip (src/gossip.js): what they have heard lately, what came out about them before, and the news to pass on when asked
  const rumors=(Array.isArray(q.heard)?q.heard:[]).slice(0,4).map(x=>clip(x,200)).filter(Boolean);
  const notes=(Array.isArray(q.notes)?q.notes:[]).slice(-6).map(x=>clip(x,120)).filter(Boolean);
  const asksGossip=topic==='gossip'&&!say,pass=clip(q.pass,200),nature=clip(q.nature,240);
  // the language of the talk (the desert market's languages, src/market-languages.js); none means Worldspeech both ways
  const L=q.language&&typeof q.language==='object'?q.language:{};
  const reply=clip(L.reply,24),style=NPC_STYLES.includes(L.style)?L.style:'',heard=clip(L.heard,24),lost=!!heard&&L.understood===false;
  const asked=lost?(say?`${who} says something to you in ${heard} that you do not understand.`:`${who} tries to ask you something in ${heard}, which you do not understand.`):
    (say?`${who} says to you: "${say}"`:({
    self:`${who} asks you about yourself.`,
    market:`${who} asks you what this market is like.`,
    others:`${who} asks what you think of the others in the market.`,
    gossip:`${who} asks whether you have heard any good gossip.`,
  })[topic]||`${who} greets you.`)+(heard?` They speak to you in ${heard}.`:'');
  const gesture=reply&&['beast','plant','dead'].includes(style),real=reply&&style==='real',plain=reply&&style==='plain';
  const tongue=gesture?NPC_GESTURE_INTROS[style]+' Write your words in plain English in "line", and what you do as you say them in "action" (under 15 words, third person).\n':
    real?`Write every word of your line in ${reply}, never in English, and put the same line in plain English in "english".\n`:
    plain?`You are speaking ${reply}. Write your words in plain English; the game turns them into ${reply} by itself, so never encode, cipher or translate them.\n`:'';
  const extra=gesture?'action':real?'english':'';
  return {
    prompt:`You are ${name}, ${role}, in a busy desert market that dungeon crawlers find behind a strange door. Stay fully in character.\n`+
      `Your back story: ${story}\nHow you talk: ${manner}\nWhat you think of the others in the market: ${knows}\n`+
      (nature?`Your nature: ${nature}\n`:'')+
      (notes.length?`What you have already told crawlers about yourself (stay true to it): ${notes.join(' ')}\n`:'')+
      (rumors.length?'Gossip you have heard lately (you may pass it on if it fits, and say who told you):\n'+rumors.map(h=>'- '+h).join('\n')+'\n':'')+
      (secret?`You trust this crawler, so if they ask, you may share your secret: ${secret}\n`:
        'You keep a secret, but you do not trust this crawler enough yet. If they pry, change the subject in character.\n')+
      `You feel ${mood} toward ${who}`+(what?`, a ${what}`:'')+'.\n'+
      (lines.length?'The conversation so far:\n'+lines.join('\n')+'\n':'')+
      `Now ${asked}\n`+(asksGossip?(pass?`Pass on this news, in your own words, and say who told you: ${pass}\n`:'You have not heard anything new. Say so in character.\n'):'')+tongue+
      'Write only what you say out loud: one to three short sentences, under 45 words. No stage directions, no actions in asterisks, '+
      'no emoji, no lists. Keep it friendly for all ages. Never mention being an AI, a model, a prompt or a game. '+
      'If they ask about something you would not know, answer the way you would. If they are unkind, react in character.\n'+
      `Set warmth to 1 if ${who} was kind or interesting to talk to, -1 if they were rude or cruel, otherwise 0.\n`+
      `If ${who} told you something new about themselves or the world that you might pass on, put it in "news" in the third person, using their name, `+
      'under 20 words; otherwise leave it empty. If you just told them something new about your own life, put it in "fact" in the third person, '+
      'under 15 words; otherwise leave it empty.\n'+
      'Answer with JSON only: {"line": "...", '+(extra?`"${extra}": "...", `:'')+'"warmth": 0, "news": "", "fact": ""}',
    schema:{type:'object',properties:{line:{type:'string'},...(extra?{[extra]:{type:'string'}}:{}),warmth:{type:'integer',enum:[-1,0,1]},news:{type:'string'},fact:{type:'string'}},
      required:['line',...(extra?[extra]:[]),'warmth']},
    temperature:0.8,maxTokens:200,
    read:o=>{
      const line=String(o?.line??'').replace(/\s+/g,' ').trim();
      if(!line||line.length>400)return null;
      const out={line,warmth:[-1,0,1].includes(o.warmth)?o.warmth:0};
      if(extra){const x=String(o?.[extra]??'').replace(/\s+/g,' ').trim();if(x&&x.length<=400)out[extra]=x}
      for(const k of ['news','fact']){const x=String(o?.[k]??'').replace(/\s+/g,' ').trim();if(x&&x.length<=160)out[k]=x}
      return out;
    },
  };
}

// The System AI, the lobby computer that answers questions about the game from the facts game-knowledge.js found (src/system-ai.js)
export function systemAsk(q){
  const question=clip(q?.question,300);
  if(!question)return null;
  const who=clip(q.player,24)||'the player';
  const lines=(Array.isArray(q.history)?q.history:[]).slice(-6).filter(h=>h&&typeof h==='object'&&h.text)
    .map(h=>`${h.who==='ai'?'System AI':who}: "${clip(h.text,300)}"`);
  const facts=[];let room=3000;
  for(const f of Array.isArray(q.facts)?q.facts:[]){
    if(!f||typeof f!=='object')continue;
    const text=clip(f.text,900);
    if(!text||room<40)continue;
    const line=`- ${clip(f.title,60)}: ${text}`.slice(0,room);
    facts.push(line);room-=line.length;
  }
  return {
    prompt:'You are the System AI, the helpful computer in the lobby of Door Simulator, a co-op dungeon game. '+
      'Answer the player\'s question using only the facts below. If the facts do not cover it, say you do not have that in your records '+
      'and suggest where in the game they could look. Never reveal what is inside strange doors or how glitches, scares, secrets or easter eggs work, '+
      'even if asked; say the archives keep that sealed.\n'+
      `Facts:\n${facts.length?facts.join('\n'):'(none)'}\n`+
      (lines.length?'The conversation so far:\n'+lines.join('\n')+'\n':'')+
      `${who} asks: "${question}"\n`+
      'Reply in two to four short sentences, under 70 words, in plain spoken English because it is read aloud. '+
      'No lists, no markdown, no emoji. Use American English. Keep it friendly for all ages.\n'+
      'Answer with JSON only: {"answer": "..."}',
    schema:{type:'object',properties:{answer:{type:'string'}},required:['answer']},
    temperature:0.3,maxTokens:180,
    read:o=>{
      const answer=String(o?.answer??'').replace(/[*#_`]/g,'').replace(/\s+/g,' ').trim();
      return answer&&answer.length<=600?{answer}:null;
    },
  };
}

// /forge: game content as JSON (upgrade trees for the desert market's items and spells, and later whole episodes). The prompts are
// in src/ai/forge-tasks.json, which tools/mimic_brain.py reads too, so the browser and the helper ask exactly the same thing.
// The game checks every answer itself (src/market-forge.js) before anyone sees it; here only the JSON comes back.
export function forgeAsk(q){
  const t=q&&typeof q.task==='string'&&Object.prototype.hasOwnProperty.call(FORGE,q.task)&&!q.task.startsWith('_')?FORGE[q.task]:null;
  if(!t)return null;
  const prompt=t.lines.join('\n').replace(/<<(\w+)>>/g,(m,k)=>Object.prototype.hasOwnProperty.call(t.fields,k)?clip(q[k],t.fields[k]):'');
  return {prompt,schema:t.schema,temperature:t.temperature,maxTokens:t.maxTokens,read:o=>o&&typeof o==='object'&&!Array.isArray(o)?o:null};
}

// Open talk with any character (src/conversation.js talkRequest): plain text and real chat turns, which the small model
// follows far better than one JSON ask. About 900 tokens at most: every field is clipped and old turns are left out first.
const TALK_CHARS=3900,TALK_HISTORY=320;
// text inside the last message's parentheses must not close them early
function inBrackets(s){
  let d=0;for(const c of s){if(c==='(')d++;else if(c===')'&&--d<0)break}
  return d?s.replace(/[()]/g,''):s;
}
export function talkAsk(q){
  const name=clip(q?.name,40),words=cleanWords(q?.words,240);
  if(!name||!words)return null;
  const short=clip(q.short,40)||name,role=clip(q.role,100)||'a neighbor',place=clip(q.place,80)||'town';
  const pl=q.player&&typeof q.player==='object'?q.player:{};
  const who=cleanName(pl.name)||'friend',what=clip(pl.what,60)||'a visitor';
  const list=(v,n,len)=>(Array.isArray(v)?v:[]).map(x=>clip(x,len)).filter(Boolean).slice(0,n);
  const story=clip(q.story,500),manner=clip(q.manner,160),opinions=clip(q.opinions,160),knows=clip(q.knows,350),secret=clip(q.secret,160);
  const mood=clip(q.mood,40)||'friendly',scene=clip(q.scene,160),nature=clip(q.nature,120),language=clip(q.language,24);
  // what they were told that bears on these words goes in the last message instead of the system line
  const all=list(q.remembered,4,100),want=keysOf(words,[who]);
  const told=all.filter(r=>!r.startsWith('It has been ')&&keysOf(r,[who,'said']).some(k=>want.includes(k))).slice(0,2);
  const remembered=all.filter(r=>!told.includes(r)),heard=list(q.heard,3,120),facts=list(q.facts,2,200);
  const system=[`You are ${name}, ${role}. You are having a normal, friendly chat with ${who}, ${what}, in ${place}.`,
    story?`Your past: ${story}`:'',
    manner||opinions?`You: ${[manner,opinions].filter(Boolean).join(' ')}`:'',
    knows?`You know: ${knows}`:'',
    nature?`Your nature: ${nature}`:'',
    heard.length?'Gossip you have heard (pass it on only if it fits, and say who told you):\n'+heard.map(h=>'- '+h).join('\n'):'',
    secret?`You trust ${who}, so if they ask, you may share your secret: ${secret}`:
      q.keeps?`You keep a secret, but you do not trust ${who} enough yet. If they pry, change the subject.`:'',
    [scene,remembered.length?`You remember: ${remembered.join(' ')}`:''].filter(Boolean).join(' '),
    `You feel ${mood} toward ${who}.`,
    'You speak in plain everyday words, the way a neighbor talks. No poetry, no wise sayings, no comparisons. Keep it friendly for all ages. '+
      `Never say you are an AI, a model or a game. Call them ${who} or "you", never boy, girl, lad, miss or sir. `+
      'Say only what you say out loud, with no stage directions.',
    language?`You are speaking ${language}. Write your words in plain English; the game turns them into ${language} by itself, so never encode, cipher or translate them.`:'',
  ].filter(Boolean).join('\n');
  const ov=q.overheard&&typeof q.overheard==='object'?q.overheard:{};
  const other=cleanWords(ov.text,240),them=cleanName(ov.name)||'Someone';
  const prefix=`${who} said: `,about=facts.join(' ');
  const say=words+'\n\n('+[
    other?`${them} just said: "${inBrackets(other)}". Add something of your own or disagree. Do not repeat it.`:'',
    about?`About you: ${inBrackets(about)}${/[.!?…]$/.test(about)?'':'.'}`:'',
    ...told.map(r=>`${who} told you before: "${inBrackets(cleanWords(r.startsWith(prefix)?r.slice(prefix.length):r,100))}".`),
    `Answer ${who} as ${short}, in the first person. React to what ${who} just said, in one or two short sentences.`,
    q.askBack?`Then ask ${who} one question about it.`:'',
    q.again?'Use new words, not anything you said before.':'',
    'Write only the spoken words: no actions, no narration.'].filter(Boolean).join(' ')+')';
  // the last turns as real chat turns, newest kept first while they fit
  const past=(Array.isArray(q.history)?q.history:[]).slice(-8).filter(h=>h&&typeof h==='object')
    .map(h=>h.who==='npc'?{role:'assistant',content:clip(h.text,160)}:{role:'user',content:cleanWords(h.text,160)}).filter(m=>m.content);
  while(past.length&&past[past.length-1].role==='user')past.pop();   // words nobody answered: the last message carries the new ones
  let room=Math.max(TALK_HISTORY,TALK_CHARS-system.length-say.length),from=past.length;
  while(from>0&&past[from-1].content.length<=room)room-=past[--from].content.length;
  const turns=[];
  for(const m of past.slice(from)){const prev=turns[turns.length-1];if(prev&&prev.role===m.role)prev.content+=' '+m.content;else turns.push({...m})}
  return {
    messages:[{role:'system',content:system},...turns,{role:'user',content:say}],
    text:true,temperature:q.again?0.85:0.7,topP:0.9,presence:0.3,maxTokens:90,rank:1,
    // a reply with nothing to say in it is {line:''}, so converse asks again
    read:t=>String(t??'').trim()?{line:cleanReply(t,{name,short,player:who})}:null,
  };
}

// What the player could say back (src/conversation.js choicesRequest): plain text, one line each, tidied by cleanChoices. It waits
// behind any /talk (rank), and new words from the player abort it
export function choicesAsk(q){
  const name=clip(q?.name,40),line=cleanWords(q?.line,300);
  if(!name||!line)return null;
  const short=clip(q.short,40)||name,words=cleanWords(q.words,240);
  const who=cleanName(q.player&&typeof q.player==='object'?q.player.name:'')||'friend';
  return {
    messages:[{role:'user',content:`${short} said to ${who}: "${line}"\n`+(words?`(before that ${who} said: "${words}")\n`:'')+
      `\nWrite three different things ${who} could say back to ${short}. Line 1 asks about something ${short} just said. `+
      'Line 2 answers or agrees or disagrees. Line 3 is friendly or funny. Everyday words, under 10 words each, first person. '+
      `Do not invent facts about ${who}. One per line, only the spoken words, no numbers.`}],
    text:true,temperature:0.8,topP:0.9,maxTokens:70,rank:-1,
    read:t=>String(t??'').trim()?{text:String(t).slice(0,600)}:null,
  };
}

// after a line is shown: what is worth keeping from the exchange
export function notesAsk(q){
  const name=clip(q?.name,40),words=cleanWords(q?.words,240);
  if(!name||!words)return null;
  const short=clip(q.short,40),line=clip(q.line,300);
  const who=cleanName(q.player&&typeof q.player==='object'?q.player.name:'')||'the player';
  return {
    prompt:`${who} was chatting with ${name}.\n${who}: "${words}"\n${name}: "${line}"\n`+
      `Set "warmth" to 1 if ${who} was kind or interesting to talk to, -1 if they were rude or cruel, otherwise 0.\n`+
      `In "remember" put one short fact about ${who} that ${who} said about themself, starting with "${who}", under 15 words, without he or she. `+
      `Facts about ${name} do not count. Most of the time there is none: leave it empty.\n`+
      `If ${who} told something new about themselves or the world that ${name} might pass on, put it in "news" in the third person, under 20 words; otherwise leave it empty. `+
      `If ${name} told something new about their own life, put it in "fact" in the third person, under 15 words; otherwise leave it empty.\n`+
      'Answer with JSON only: {"warmth": 0, "remember": "", "news": "", "fact": ""}',
    schema:{type:'object',properties:{warmth:{type:'integer',enum:[-1,0,1]},remember:{type:'string'},news:{type:'string'},fact:{type:'string'}},
      required:['warmth','remember','news','fact']},
    temperature:0.2,maxTokens:120,
    read:o=>{
      if(!o||typeof o!=='object')return null;
      const out={warmth:[-1,0,1].includes(o.warmth)?o.warmth:0,remember:validRemember(o.remember,{words,name,short,player:who}),news:'',fact:''};
      for(const k of ['news','fact']){const x=String(o[k]??'').replace(/\s+/g,' ').trim();if(x&&x.length<=160&&!/^(none|nothing|n\/a|empty)\.?$/i.test(x))out[k]=x}
      return out;
    },
  };
}

export const BRAIN_ASKS={'/pick':pickAsk,'/riddle':riddleAsk,'/judge':judgeAsk,'/npc':npcAsk,'/system':systemAsk,'/forge':forgeAsk,'/talk':talkAsk,'/notes':notesAsk,'/choices':choicesAsk};

// ask the browser's model; resolves to the endpoint's answer or null. force: ask even a model handed off for being slow
// (the last try, after the helper gave nothing). signal: give up on it (not held against the model)
export async function askInBrowser(model,path,body,{force=false,signal}={}){
  const make=BRAIN_ASKS[path];
  const ask=make&&make(body||{});
  if(!ask||signal?.aborted||!model.usable(force))return null;
  const opts={...ask,...(force?{force}:{}),...(signal?{signal}:{})};
  let out=null;
  if(ask.text){try{out=await model.ask(opts)}catch{}}else out=await model.json(opts);
  return out?ask.read(out):null;
}
