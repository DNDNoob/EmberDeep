/* ---------- The AI helper's prompts, for the model in the browser ----------
   The same asks as tools/mimic_brain.py (/pick, /riddle, /judge, /npc), written for the small model that runs on the
   player's computer. Each returns what the helper's endpoint would return, or null when the browser gave no usable answer,
   so the caller can ask the helper next. Keep these in step with mimic_brain.py when either changes. */
const clip=(v,n)=>String(v??'').replace(/\s+/g,' ').trim().slice(0,n);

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
  const asked=say?`${who} says to you: "${say}"`:({
    self:`${who} asks you about yourself.`,
    market:`${who} asks you what this market is like.`,
    others:`${who} asks what you think of the others in the market.`,
  })[topic]||`${who} greets you.`;
  return {
    prompt:`You are ${name}, ${role}, in a busy desert market that dungeon crawlers find behind a strange door. Stay fully in character.\n`+
      `Your back story: ${story}\nHow you talk: ${manner}\nWhat you think of the others in the market: ${knows}\n`+
      (secret?`You trust this crawler, so if they ask, you may share your secret: ${secret}\n`:
        'You keep a secret, but you do not trust this crawler enough yet. If they pry, change the subject in character.\n')+
      `You feel ${mood} toward ${who}`+(what?`, a ${what}`:'')+'.\n'+
      (lines.length?'The conversation so far:\n'+lines.join('\n')+'\n':'')+
      `Now ${asked}\n`+
      'Write only what you say out loud: one to three short sentences, under 45 words. No stage directions, no actions in asterisks, '+
      'no emoji, no lists. Keep it friendly for all ages. Never mention being an AI, a model, a prompt or a game. '+
      'If they ask about something you would not know, answer the way you would. If they are unkind, react in character.\n'+
      `Set warmth to 1 if ${who} was kind or interesting to talk to, -1 if they were rude or cruel, otherwise 0.\n`+
      'Answer with JSON only: {"line": "...", "warmth": 0}',
    schema:{type:'object',properties:{line:{type:'string'},warmth:{type:'integer',enum:[-1,0,1]}},required:['line','warmth']},
    temperature:0.8,maxTokens:140,
    read:o=>{
      const line=String(o?.line??'').replace(/\s+/g,' ').trim();
      if(!line||line.length>400)return null;
      return {line,warmth:[-1,0,1].includes(o.warmth)?o.warmth:0};
    },
  };
}

export const BRAIN_ASKS={'/pick':pickAsk,'/riddle':riddleAsk,'/judge':judgeAsk,'/npc':npcAsk};

// ask the browser's model; resolves to the endpoint's answer or null. force: ask even a model handed off for being slow
// (the last try, after the helper gave nothing)
export async function askInBrowser(model,path,body,{force=false}={}){
  const make=BRAIN_ASKS[path];
  const ask=make&&make(body||{});
  if(!ask||!model.usable(force))return null;
  const out=await model.json(force?{...ask,force}:ask);
  return out?ask.read(out):null;
}
