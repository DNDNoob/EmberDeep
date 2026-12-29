// Languages for the desert market, ported from the DnD app (src/lib/languageList.mjs, languageScramble.mjs, the NPC engine's
// reply rule and preset lines). Used only in the desert market for now (src/bazaar.js and src/bazaar-rules.js).
//
// A crawler knows Worldspeech and picks two more at the registry, as in the app's character creation. Vernon sells four language
// tomes: Speak with Animals (Beast), Speak with Plants (Plant), Speak with Dead (Dead) and Telepathy (Mindspeech).
// A line in a language the crawler doesn't know is shown scrambled, the same way the app scrambles it: same line, same scramble.
// Beast, Plant and Dead have no words for outsiders, who see what the speaker does instead; Spanish is shown as Spanish.

import {mulberry32,hashStr} from './lib/rng.js';

export const DEFAULT_LANGUAGE='worldspeech';
export const TELEPATHIC='mindspeech';
export const BEAST='beast',PLANT='plant',DEAD='dead';
export const GESTURE_LANGUAGES=[BEAST,PLANT,DEAD];
export const REAL_LANGUAGES={spanish:'Spanish'};

export const LANGUAGES=[
  {id:'worldspeech',name:'Worldspeech',description:'Essentially the common tongue, spoken by most races.'},
  {id:'dervish',name:'Dervish',description:'A common language of small creatures like gnomes, dwarves and goblins.'},
  {id:'vernonacular',name:'Vernonacular',description:'The language of magicians.'},
  {id:'mindspeech',name:'Mindspeech',description:'A language of mental impressions, most useful with non-auditory or sub-sentient creatures. Crawlers need telepathy to use it.'},
  {id:'ward-sign',name:'Ward sign',description:'A sign language built on abstract symbolism.'},
  {id:'mewmew',name:'Mewmew',description:'Spoken by the Felinus races.'},
  {id:'base64',name:'Base64',description:'A numerical language, often used by machines and sentient robots.'},
  {id:'kra-kow',name:'Kra Kow',description:'Usually spoken by goblins, orcs and trolls.'},
  {id:'spanish',name:'Spanish',description:'Spanish, carried down into the dungeon from the world above.'},
  {id:'beast',name:'Beast',description:'Animal sounds and body language. Crawlers need Speak with Animals (or a similar gift) to understand the words; everyone else sees what the creature does.'},
  {id:'plant',name:'Plant',description:'Rustling, creaking and slow movement. Crawlers need Speak with Plants (or a similar gift) to understand the words; everyone else sees what the plant does.'},
  {id:'dead',name:'Dead',description:'The voice of a corpse. A corpse only answers crawlers who speak to it in Dead, usually through Speak with Dead.'},
];
/* ---------- Aritor's setting (src/aritor/jobs/tongues.js): the same scrambling, its own list of tongues ---------- */
// Living tongues and dead ones. What the dungeon calls Worldspeech is heard there as Koshan.
const T=(id,name,description,dead=false)=>({id,name,description,dead});
export const ARITOR_LANGUAGES=[
  T('koshan','Koshan','The tongue of the empire of Kosh, spoken on every street of Aritor.'),
  T('nandooran','Nandooran','Spoken in Nandoora, across the Snake Sea.'),
  T('sobellian','Sobellian','Spoken on Sobel and the other islands of Nefar.'),
  T('majan','Majan','Spoken in the Maja Mountains.'),
  T('scaba','Scaba','A living tongue heard now and then on the quays.'),
  T('koshid','Koshid','Old Koshan. It is cut into temple walls and sung in hymns.',true),
  T('nanderoo','Nanderoo','An old tongue nobody speaks at table any more.',true),
  T('yutu','Yutu','An old tongue found in few books.',true),
  T('bockchali','Bockchali','An old tongue found in few books.',true),
  T('ancient-geim','Ancient Geim','A very old tongue.',true),
  T('dumacthrian','Dumacthrian','An old tongue found in few books.',true),
  T('sobellese','Sobellese','Old Sobellian.',true),
];
export const ARITOR_SETTING={languages:ARITOR_LANGUAGES,heardAs:{[DEFAULT_LANGUAGE]:'koshan'},home:'koshan'};
// a tome teaches one tongue for good (Aritor's bookshops and its library)
export const ARITOR_TOMES=ARITOR_LANGUAGES.filter(l=>l.id!=='koshan').map(l=>({id:'ari-'+l.id,name:(l.dead?'A grammar of ':'A primer of ')+l.name,language:l.id,setil:l.dead?40:24}));
export const languageOf=id=>LANGUAGES.find(l=>l.id===id)||ARITOR_LANGUAGES.find(l=>l.id===id)||null;
export const languageName=id=>languageOf(id)?.name||'an unknown tongue';
export const isGesture=id=>GESTURE_LANGUAGES.includes(id);
export const isReal=id=>Object.prototype.hasOwnProperty.call(REAL_LANGUAGES,id);

// character creation, as in the app: two picks on top of Worldspeech, never the gifted ones
export const STARTING_PICKS=2;
export const UNPICKABLE=['worldspeech','mindspeech','beast','plant','dead'];
export const PICKABLE=LANGUAGES.map(l=>l.id).filter(id=>!UNPICKABLE.includes(id));
// a crawler's two picks: kept if they are two different pickable languages, otherwise the first two
export function cleanPicks(list){
  const ok=Array.isArray(list)&&list.length===STARTING_PICKS&&list.every(id=>PICKABLE.includes(id))&&new Set(list).size===STARTING_PICKS;
  return ok?[...list]:PICKABLE.slice(0,STARTING_PICKS);
}
// turn one pick to the next (dir 1) or previous (dir -1) language that the other pick isn't already using
export function cyclePick(c,slot,dir){
  const picks=cleanPicks(c.languages),other=picks[1-slot];
  let i=PICKABLE.indexOf(picks[slot]);
  do i=(i+dir+PICKABLE.length)%PICKABLE.length;while(PICKABLE[i]===other);
  picks[slot]=PICKABLE[i];c.languages=picks;return picks;
}

// Vernon's language tomes: each gives one language for good (the app's spells last a while; here a tome is a lasting gift)
export const LANGUAGE_TOMES=[
  {id:'animals',name:'Speak with Animals',language:BEAST,price:3,desc:'Understand and answer animals. Try the old camel in the caravan yard.'},
  {id:'plants',name:'Speak with Plants',language:PLANT,price:3,desc:'Hear what plants say. The oldest palm in the oasis garden has seen everything.'},
  {id:'dead',name:'Speak with Dead',language:DEAD,price:5,desc:'Give a corpse a voice for three questions a visit. Someone rests in the stone coffin in the library square.'},
  {id:'telepathy',name:'Telepathy',language:TELEPATHIC,price:6,desc:'Speak mind to mind in Mindspeech, with folk who have no words at all.'},
];
export const DEAD_QUESTIONS=3;
export const tomeOf=id=>LANGUAGE_TOMES.find(t=>t.id===id)||null;
export const knowsTome=(c,id)=>Array.isArray(c?.tomes)&&c.tomes.includes(id);
export function learnTome(c,id){if(!tomeOf(id)||knowsTome(c,id))return false;c.tomes=[...(Array.isArray(c.tomes)?c.tomes:[]),id];return true}

// what the crawler knows: Worldspeech, the two picks, and every tome's language
export function crawlerLanguages(c){
  const own=[DEFAULT_LANGUAGE,...cleanPicks(c?.languages)];
  for(const t of LANGUAGE_TOMES)if(knowsTome(c,t.id))own.push(t.language);
  return [...new Set(own)];
}
// whether the crawler follows a language; Mindspeech needs telepathy, as in the app
export function understands(c,id){
  if(!id)return true;
  if(id===TELEPATHIC&&!knowsTome(c,'telepathy'))return false;
  return crawlerLanguages(c).includes(id);
}
// The language someone answers in, as in the app's NPC engine: the language they were just spoken to in if they know it,
// else the last one they were spoken to in that they know, else their native tongue (the first they know). Corpses answer in Dead.
// mem.lang keeps the last one; returns {reply, heardKnown}.
export function replyLanguage(known,heard,mem){
  const list=Array.isArray(known)&&known.length?known:[DEFAULT_LANGUAGE];
  const heardKnown=!heard||list.includes(heard);
  if(heard&&heardKnown)mem.lang=heard;
  const reply=list.includes(DEAD)&&list.length===1?DEAD:mem.lang&&list.includes(mem.lang)?mem.lang:list[0];
  return {reply,heardKnown};
}

/* ---------- scrambling, exactly as the app does it ---------- */
// the app's hash and seeded random are the same FNV-1a and mulberry32 that src/lib/rng.js already has
const hash=hashStr,seeded=mulberry32;
const SYLLABLES={
  worldspeech:['ka','lo','ver','nem','tas','rin','do','mel','sa','tor','en','bal'],
  dervish:['bik','tum','gol','dra','nik','wum','zib','pok','rak','fen','dub','skee'],
  vernonacular:['ae','thir','vel','quor','ixa','lum','ser','eth',"y'ra",'oth','zan','ilm'],
  mewmew:['mew','mrrp','mrow','prr','nya','mreow','hss','mip'],
  'kra-kow':['KRA','KOW','grok','ugg','zug','THRAK','gar','muk','rrah','dak'],
  beast:['grr','yip','squeak','snrf','hss','huff','chrr','rrr','awoo','chuff'],
  plant:['rustle','creak','shff','krr','swsh','tikk','hsss','crrk'],
  dead:['hhh','khh','sss','rrhh','ahh','thh','kkt','uhh'],
};
const WARD_SIGNS=['◬','⟁','⌖','⊹','⋔','⟡','⌬','⍟','⧖','⟐','⏃','⎔'];
const MIND_WAVES=['∿','≈','≋','~','◌','∾'];
const CONSONANTS='bcdfghjklmnpqrstvwxz',VOWELS='aeiouy';
const customSyllables=id=>{const rand=seeded(hash(id)),pick=s=>s[Math.floor(rand()*s.length)],out=[];
  for(let i=0;i<10;i++)out.push(pick(CONSONANTS)+pick(VOWELS)+(rand()<0.4?pick(CONSONANTS):''));return out};
const toBase64=text=>{
  try{const bytes=new TextEncoder().encode(text);let s='';for(const b of bytes)s+=String.fromCharCode(b);return btoa(s)}
  catch{return text.replace(/./g,'0')}
};
// what a line looks like to someone who doesn't know its language. Same input, same output.
export function scramble(text,id){
  if(!text)return text;
  if(isReal(id))return text;
  if(id==='base64')return toBase64(text);
  const rand=seeded(hash(id+':'+text)),pick=list=>list[Math.floor(rand()*list.length)];
  const words=text.split(/\s+/).filter(Boolean);
  if(id==='ward-sign')return words.map(()=>Array.from({length:1+Math.floor(rand()*2)},()=>pick(WARD_SIGNS)).join('')).join(' ');
  if(id===TELEPATHIC)return words.map(w=>Array.from({length:Math.max(1,Math.min(4,Math.ceil(w.length/2)))},()=>pick(MIND_WAVES)).join('')).join(' ');
  const syl=SYLLABLES[id]??customSyllables(id);
  return words.map((w,i)=>{
    const n=Math.max(1,Math.min(3,Math.round(w.replace(/\W/g,'').length/3)));
    let word=Array.from({length:n},()=>pick(syl)).join(id==='kra-kow'?'-':'');
    if(i===0&&id!=='kra-kow')word=word.charAt(0).toUpperCase()+word.slice(1);
    return word+(/[.,!?;:…]+$/.exec(w)?.[0]??'');
  }).join(' ');
}

// what someone says when nobody listening understands their language, so no model is asked (the app's preset lines)
export const PRESET_LINES={
  any:['Go away. I have nothing for you.','What do you want? Speak properly!','Bah. Lost again, are you?','Leave me be, strangers.',
    'You smell like trouble.','Not another one of you lot.','Keep walking, if you know what is good for you.','Hah! Look at the soft little crawlers.'],
  spanish:['¿Qué quieres? No te entiendo.','¡Vete de aquí, forastero!','Ay, otro aventurero perdido...','No tengo nada para ti.',
    '¡Cuidado con los túneles!','¿Quién eres tú? Habla claro.','Déjame en paz, por favor.','Aquí abajo nadie sobrevive mucho tiempo.'],
  'kra-kow':['Soft-skins! Go away or get smashed!','Me no talk to food.','Shinies or leave!','Boss say no strangers. Go!','You smell funny. Me like it.','Grr. Who let you in here?'],
  base64:['Unit busy. Leave.','Query not recognized.','Organic detected. Stand back.','Processing. Please wait.','Access denied.','Error. Try again later.'],
};
export function presetLine(id,n){const list=PRESET_LINES[id]??PRESET_LINES.any;return list[Math.abs(n|0)%list.length]}

// A fixed line can carry two parts: "words || what they do" for Beast, Plant and Dead, "Spanish || English" for Spanish
export function splitLine(raw,id){
  const [a,b]=String(raw??'').split('||').map(s=>s.trim());
  if(isGesture(id))return {text:a||'',act:b||''};
  if(isReal(id))return {text:a||'',meaning:b||''};
  return {text:a||''};
}

/* ---------- how a line sounds, as the app's NPC voices do it (src/lib/npcSpeech/linePlan.mjs) ---------- */
// Spoken to the mind or in signs: nothing to hear. Machines: beeps and whistles for everyone (src/lib/droid.js).
export const SILENT_LANGUAGES=[TELEPATHIC,'ward-sign'];
export const DROID_LANGUAGES=['base64'];
// what gets read aloud: no *actions*, emoji or stray symbols
export const speakableText=text=>String(text??'').replace(/\*[^*]*\*/g,' ').replace(/[\p{Extended_Pictographic}\u{FE0F}]/gu,'').replace(/\s+/g,' ').trim();
const hasWords=text=>/\p{L}/u.test(text);
// What this crawler hears of a line: {kind:'none'|'droid'|'voice', text}. Each listener gets their own answer:
// the words when they follow the language, the scrambled words read aloud when they don't (so it sounds foreign),
// Spanish in Spanish for everyone, Base64 as droid chatter for everyone, and nothing at all from Mindspeech, Ward sign,
// or a Beast, Plant or Dead speaker they can't understand (they see what it does instead).
export function heardAs(c,{text=''}={},id){
  const lang=id||DEFAULT_LANGUAGE,words=speakableText(text),none={kind:'none',text:''};
  if(SILENT_LANGUAGES.includes(lang)||!hasWords(words))return none;
  if(DROID_LANGUAGES.includes(lang))return {kind:'droid',text:words};
  if(isReal(lang)||understands(c,lang))return {kind:'voice',text:words};
  if(isGesture(lang))return none;
  const s=speakableText(scramble(words,lang));
  return hasWords(s)?{kind:'voice',text:s}:none;
}

// What the crawler sees of a line: {line, act, note, understood}. line is the words (scrambled when not understood),
// act what the speaker does (Beast, Plant, Dead), note a short tag naming the language when it isn't Worldspeech.
// setting: another city's (ARITOR_SETTING with knows(id)), whose home tongue goes unremarked. Left out: the desert market
export function seen(c,{text='',act='',meaning=''},id,setting=null){
  const lang=setting?setting.heardAs[id]||id||setting.home:id||DEFAULT_LANGUAGE,understood=setting?setting.knows(lang):understands(c,lang),name=languageName(lang);
  if(lang===(setting?setting.home:DEFAULT_LANGUAGE))return {line:text,act:'',note:'',understood:true};
  if(isGesture(lang)){
    if(understood)return {line:text,act,note:'In '+name,understood};
    return {line:act?'':scramble(text,lang),act,note:'In '+name+', which you can\'t understand',understood};
  }
  if(isReal(lang))return {line:text,act:'',note:understood?'In '+name+(meaning?': "'+meaning+'"':''):'In '+name+', which you don\'t speak',understood};
  return {line:understood?text:scramble(text,lang),act:'',note:understood?'In '+name:'In '+name+', which you don\'t speak',understood};
}
