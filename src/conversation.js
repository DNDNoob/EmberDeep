/* ---------- Talking with characters ----------
   The rules for open talk with any character, in any place: who hears the player, who answers and in what order, what is
   asked of the AI, what is said when there is no AI, and what a character remembers. Plain rules: no THREE, page, clock or
   game.js (node tools/conversation_test.mjs). See docs/conversations.md.

   PERSONA (only id and name are needed)
     {id, name, short, role, place, story, manner, opinions, knows, secret, talk:1..5, aliases:[],
      everyday:{food:'I like onion soup with burnt cheese.'},          // a line or [lines] per EVERYDAY category
      about:[['fennick|brewer','He melted my best ladle.']]}           // words (| between them) -> a line
     everyday and about lines are first-person spoken lines: the model gets them as facts, and with no AI they ARE the answer.
   PERSON (someone who might hear): {id, name, short?, aliases?, dist (feet), facing (0..1 or true), talk?, persona?}
   MEMORY (saved per character): {log:[{who:'crawler'|'npc',text}], about:[facts about the player], feel:-5..5, met, last (ms), asked:{cat:n}}

   PLACING TALK
     const talk=createExchange({
       ask:(body,{signal})=>askTalk(body,signal),        // the /talk ask (brainPost or askInBrowser): {line} or null
       notes:(body,{signal})=>askNotes(body,signal),     // optional: the /notes ask, run behind the last line
       choices:(body,{signal})=>askChoices(body,signal), // optional: the /choices ask ({text} or null), run before /notes
       onChoices:({id,list})=>{...},                     // up to 3 things to say back to the first answer (mergeChoices)
       speak:(id,line,{person,ai})=>speak(line,{...}),   // a handle {done:Promise, duration, stop()} or null when silent
       hush:id=>stopSpeaker(voiceOf(id)),                // stop that voice, also one still loading
       memory:id=>save.memories[id]??=newMemory(),       // the same object each time; the exchange writes to it
       player:()=>({name,what:'a level 3 Elf Bard'}), scene:()=>'It is raining.',
       extra:person=>({mood,heard,nature,language,trusted}),  // optional, per speaker
       onLine:({id,line,words,ai,why,person})=>{...},    // show the caption, save
       onState:(state,id)=>{...},                        // 'thinking' | 'speaking' | 'idle'
       onNotes:({id,warmth,remember,news,fact})=>{...}});
     talk.hear(words,people) -> {plan:[{id,why,person}], done:Promise}; leave(id); cancel(); .speaking (id|null); .busy; .lastWith
   One voice at a time: each line is spoken only after the one before has finished (or its reading time when silent).
   New words drop what is still queued and stop the current speaker.

   PIECES: EVERYDAY, CATEGORIES, cleanWords, cleanName, categoryOf, everydayFor, factsFor, fallbackLine, talkRequest,
   notesRequest, cleanReply, repeats, stripRepeats, converse, validRemember, selfStatements, wordWarmth, newMemory, cleanMemory,
   noteTurn, applyNotes, remembered, suggest, choicesRequest, cleanChoices, mergeChoices, greeting, planReplies, createExchange. */

import {hashStr} from './lib/rng.js';

export const HEARERS=3,EARSHOT_FT=5,WORDS_MAX=240,LAST_WITH_MS=20000;
const LOG_MAX=12,ABOUT_MAX=8,LINE_MAX=300,VISIT_GAP=10*60*1000,DAY=24*60*60*1000;

/* ---------- everyday talk ---------- */
// re: what the player says; ask: what they could say; more: a follow-up once a character has answered; answers: for people with none of their own
// plain: the follow-ups those ready lines really answer, and so the only ones offered with no AI
const cat=(re,ask,answers,more=[],plain=[])=>({re,ask,answers,more,plain});
// in the order they are matched: the narrower ones first
export const EVERYDAY={
  sorry:cat(/\b(sorry|apologi[sz]e|my bad|my fault|forgive me)\b/i,
    ['Sorry about earlier.','I am sorry if I bothered you.'],
    ['Oh, don\'t worry about it. I already forgot half of it.','It\'s all right. Everybody has a clumsy day.','No harm done. You came back, and that counts.',
      'Thank you for saying so. We\'re fine.','Honestly, I have tripped over worse. We\'re good.','Apology accepted. Now you can stop looking so worried.']),
  thanks:cat(/\b(thank you|thanks|much obliged|appreciate it)\b/i,
    ['Thank you for the chat.','Thanks, I appreciate it.'],
    ['You\'re welcome. It was nice to be asked.','Any time. I mean it.','Oh, it was nothing. Well, it was a little something.',
      'Happy to help. Come by again.','You\'re welcome. You have good manners, you know that?','No trouble at all. I wasn\'t doing anything that couldn\'t wait.']),
  insult:cat(/\b(shut up|i hate (?:you|u)|(?:you|u) (?:stink|suck)|go away|(?:you(?:'?re| are| r)?|u(?:'?re| r| are)?|ur) (?:(?:so|such|really|very|kinda|a|an|the) )*(?:stupid|ugly|dumb|idiot|boring|loser|useless|smelly|annoying|rude|worst))\b/i,
    ['You are so annoying.','Go away.'],
    ['Well, that wasn\'t very nice. I\'ll pretend I didn\'t hear it.','Ouch. Did you skip breakfast or something?','I\'m going to give you a second to try that again.',
      'You can be grumpy if you like. Just not at me, please.','That stung a little. I\'m still here, though.','All right. I\'ll be over here being perfectly nice without you.']),
  bye:cat(/\b(bye|goodbye|good night|goodnight|see you|see ya|catch you later|gotta go|got to go|have to go|should go|gtg|wish me luck|take care)\b/i,
    ['I should get going. See you!','Goodbye for now.'],
    ['See you! Watch your step on the way.','Bye for now. Come back and tell me how it went.','All right, take care of yourself.',
      'Already? Well, you know where to find me.','Off you go. Don\'t be a stranger.','Goodbye! If you find anything odd, I want to hear about it first.']),
  howareyou:cat(/^\W*sup\b|\b(how (?:are|r) (?:you|ya|u|things)\b|how(?:'?s| is) (?:it going|your day|everything|life)|how has your (?:day|morning|week|night) been|how(?:'?ve| have) (?:you|u) been|how was your day|how (?:you|u) (?:doing|doin|been)\b|what'?s up\b(?! (?:with|there|here|in)\b)|wassup|(?:long|rough|hard) day\b|are (?:you|u) (?:ok|okay|all right|alright)|(?:you|u) (?:ok|okay)\?|how do you feel(?! about))/i,
    ['How are you today?','How has your day been?'],
    ['Pretty good. I found a sock I lost ages ago, so I\'m winning.','Not bad at all. A little tired, but the good kind.','I\'m all right. Better now that somebody stopped to ask.',
      'Busy morning, quiet afternoon. I like it in that order.','Can\'t complain. Well, I can, but I\'d rather not.','Good! I had something warm to eat, and that fixes most things.'],
    ['What made it that kind of day?','Is there anything that would make today better?']),
  joke:cat(/\b(jokes?|funny|make me laugh|riddle me|something silly)\b/i,
    ['Do you know any good jokes?','Tell me something funny.'],
    ['Why did the broom get a prize? It was outstanding in its corner.','What has four legs and never walks anywhere? My kitchen table. I checked.',
      'I tried to catch some fog this morning. I mist.','Why don\'t eggs tell jokes? They would crack each other up.','I sneezed so hard yesterday that the neighbor said "bless you" through the wall.',
      'What do you call a sleeping loaf of bread? Still in bed and breakfast. I\'m working on that one.'],
    ['Do you have another one?','Who did you get that one from?']),
  food:cat(/\b(eat|eats|eating|food|foods|hungry|lunch|dinner|breakfast|supper|snacks?|cook|cooks|cooking|soup|bread|cakes?|meals?|drink)\b/i,
    ['What do you like to eat?','Can you cook anything good?'],
    ['Warm bread with too much butter. I don\'t think there is such a thing as too much.','Soup, mostly. You can put nearly anything in soup and it forgives you.',
      'I had toast this morning and burned the first two pieces. The third one was perfect.','Anything with melted cheese on it. I would eat a shoe if you put cheese on it.',
      'Berries, when I can get them. Half of them never make it home.','I like dumplings. I always say I\'ll stop at five, and I never do.','Potatoes. Boiled, mashed, fried, I\'m not fussy.'],
    ['Who taught you to make that?','What is the worst thing you ever tasted?']),
  fear:cat(/\b(afraid|scared|scary|scares?|fears?|frighten\w*|nervous|worr(?:y|ied|ies))\b/i,
    ['What are you afraid of?','Does anything around here scare you?'],
    ['Spiders that move fast. The slow ones and I have an agreement.','Thunder right overhead. I know it can\'t get me, but my knees don\'t.',
      'Losing things that matter. I check my pockets more than I should.','The dark at the bottom of the stairs. I always take the last few steps quickly.',
      'Geese. You laugh, but you haven\'t met the one I met.','Forgetting somebody\'s name while they\'re looking right at me.'],
    ['What do you do when that happens?','Has it always scared you?']),
  family:cat(/\b(family|families|mother|father|mom|dad|parents?|sisters?|brothers?|children|kids?|married|wife|husband|grandma|grandpa|grandmother|grandfather|cousins?|aunt|uncle)\b/i,
    ['Do you have any family?','Tell me about your family.'],
    ['We\'re a loud bunch. Nobody finishes a sentence at our table.','I have people I love, and most of them think they know how to make my tea.',
      'My family tells the same five stories over and over. I would miss it if they stopped.','Some of my family is by blood, and some just kept showing up until we counted them.',
      'We argue about who left the door open, and then we share the last biscuit.','There\'s always somebody asking if I\'ve eaten. I pretend it bothers me.'],
    ['Who are you closest to?','What is the story everybody tells?']),
  home:cat(/\b(home|house|where (?:do|are) you (?:live|from|sleep|stay)|your (?:room|place|bed)|neighbou?rs?|neighbou?rhood)\b/i,
    ['Where do you live?','What is your home like?'],
    ['Not far. The door sticks, so you have to lean on it and mean it.','Somewhere small and warm, with one chair that everybody wants.',
      'Just around the way. There\'s a pot by the step that I keep meaning to plant something in.','It\'s nothing fancy, but I know which floorboard squeaks, and that makes it mine.',
      'A little place with a window that catches the morning. I\'m very proud of that window.','Close enough to hear the neighbors singing, whether I want to or not.'],
    ['What is your favorite thing there?','How long have you lived there?']),
  bored:cat(/\b(bored|boredom|nothing to do|quiet days?|pass the time)\b/i,
    ['What do you do when you are bored?','Do you ever get bored here?'],
    ['I count things. I know exactly how many cracks are in the nearest wall.','I hum the same tune until somebody asks me to stop.',
      'I tidy something that was already tidy. It\'s a problem.','I watch people go by and guess where they\'re headed. I\'m usually wrong.',
      'I try to balance a spoon on my nose. My record is not long.','I talk to whoever stops. Lucky you.'],
    ['What tune do you hum?','Do you want to hear what I do when I am bored?']),
  past:cat(/\b(your past|before (?:this|now|here|you came)|used to|when you were (?:young|little|small)|grow up|grew up|childhood|how did you (?:get|end up|come)|memory|memories)\b/i,
    ['What did you do before this?','What were you like when you were little?'],
    ['I used to think I\'d live somewhere far off. Turns out I like it right here.','When I was little I collected smooth stones. I still have one in a drawer.',
      'I got lost a lot. That\'s how I learned where everything is.','I was the one who asked why about everything. People have not forgotten.',
      'I tried a few things and was bad at most of them. It was a good way to find out.','I once built a fort out of chairs and refused to leave for a whole afternoon.'],
    ['What happened next?','Do you miss those days?']),
  dreams:cat(/\b(dream\w*|wish\w*|hope (?:for|to)|someday|one day|want to be|goals?|if you could|what would you do if|if you (?:got|could get) out)\b/i,
    ['What do you dream about?','If you could wish for one thing, what would it be?'],
    ['I want to see the ocean. A whole lot of water doing nothing useful sounds wonderful.','A garden with more tomatoes than I know what to do with.',
      'Someday I\'d like to sleep in without anyone knocking.','I wish I could whistle properly. It\'s all air.','I\'d like to learn every bird by its call. I have two so far.',
      'One big dinner with everybody I like at the same table, and nobody has to do the dishes.'],
    ['What is stopping you?','What would you do first?']),
  work:cat(/\b(work|works|working|jobs?|trade|for a living|busy|chores?|what do you do(?! (?:for fun|to (?:relax|rest)|(?:in|with) your (?:free|spare) time|on your day off))|all day)\b/i,
    ['What do you do all day?','Is your work going well?'],
    ['A bit of this and that. Mostly I fix what I broke yesterday.','Whatever needs doing. There is always something that needs doing.',
      'Sweeping, carrying, and asking where I put the thing I was just holding.','I keep busy. If I sit down too long, somebody hands me a chore.',
      'Today it was sorting. I now have three piles and no idea what the third one is.','I try to do one thing well before lunch. After lunch is anybody\'s guess.'],
    ['What is the hardest part?','What do you like best about it?']),
  rest:cat(/\b(for fun|free time|spare time|day off|hobby|hobbies|relax\w*|rest|resting|sleep\w*|tired|nap|play|games?|music|sing(?:s|ing)?|dance|dancing|read(?:s|ing)?)\b/i,
    ['What do you do for fun?','How do you like to rest?'],
    ['A nap in a patch of sun. I\'m very good at it.','I like card games, especially the ones where I\'m winning.','I sit outside and do nothing at all, on purpose.',
      'I sing while I tidy up. Loudly and not well.','Puzzles. There is one piece missing from mine, and I think about it often.','A long walk with no errand at the end of it.'],
    ['Could you show me sometime?','Who do you do that with?']),
  weather:cat(/\b(weather|rain\w*|sunny|sunshine|snow\w*|cold|hot|warm out|wind(?:y|s)?|storms?|clouds?|nice day|beautiful day)\b/i,
    ['What do you think of the weather?','Do you like rainy days?'],
    ['I like it when it rains and I don\'t have to be anywhere.','Warm enough to complain about, not warm enough to stop me.',
      'My nose says it will change later. My nose is right about half the time.','I never dress right for it. Either I\'m roasting or I\'m borrowing a sweater.',
      'A cool morning is the best thing there is. You can actually think.','Wind is my least favorite. It takes my hat and it doesn\'t give it back.'],
    ['What is your favorite kind of day?']),
  dislikes:cat(/\b(dislike|hate|can'?t stand|cannot stand|can you not stand|annoys?|annoying|bothers?|bugs you|least favou?rite|don'?t (?:you )?like|do not like)\b/i,
    ['What can you not stand?','Is there anything that really annoys you?'],
    ['Wet socks. There is no recovering from a wet sock.','People who eat the last one and leave the empty plate there.','A pebble in my shoe that hides when I look for it.',
      'Being woken up to be asked if I\'m sleeping.','Knots. I pull the wrong end every single time.','Cold porridge. It sits there looking at me.'],
    ['Has that happened lately?','What do you do about it?']),
  friends:cat(/\b(friends?|who do you (?:like|talk to)|get along|buddy|buddies|pals?|lonely|company)\b/i,
    ['Who are your friends around here?','Do you ever get lonely?'],
    ['I have a few good ones. They laugh at my jokes, or at least they pretend to.','The kind who bring soup when you\'re sick. That\'s how you can tell.',
      'I talk to most people. A couple of them I\'d trust with my spare key.','There\'s someone who always saves me a seat. I save them the crusts.',
      'Some days it\'s quiet, but somebody usually turns up, like you did.','I make friends slowly. Once I have one, I don\'t let go.'],
    ['How did you meet them?','Are we friends?']),
  likes:cat(/\b(favou?rite|what do you (?:like|love|enjoy)|do you like|makes you happy|best part)\b/i,
    ['What do you like best around here?','What makes you happy?'],
    ['The first few minutes of the morning, before anybody needs anything.','When something I fixed stays fixed.','A good chair, a warm cup and nobody in a hurry.',
      'Hearing somebody laugh in the next room.','Finding a coin in an old pocket. It\'s my own coin and I\'m still thrilled.','When people stop to chat. This is nice, for example.'],
    ['Why that one?','What else do you like?'],['What else do you like?']),
  name:cat(/\b(your name|who are you|what are you called|introduce yourself|about yourself)\b/i,
    ['What is your name?','Tell me about yourself.'],
    ['I\'m {short}. There\'s not a lot of mystery to me, sorry.','{short}, that\'s me. I\'m around most days.','They call me {short}. I answer to it, usually on the second try.',
      '{short}. You can remember it by saying it a lot.','I\'m {short}. I like a chat, so you picked well.','Name\'s {short}. Now you know somebody here.'],
    ['What should I know about you?']),
  hello:cat(/^\W*(hi|hiya|hey|hello|howdy|greetings|yo|good (?:morning|afternoon|evening|day))\b/i,
    ['Hello there!','Hi, nice to meet you.'],
    ['Hello! You look like you\'ve been walking a while.','Hi there. Good timing, I was just about to get bored.','Oh, hello! Come on over.',
      'Hey. Nice to see a face.','Hello yourself. What\'s on your mind?','Hi! Careful, I\'m in a chatty mood.']),
};
export const CATEGORIES=Object.keys(EVERYDAY);
// the categories whose generic answers also count as facts about someone with none of their own
const CONTENT=new Set(['food','fear','family','home','bored','past','dreams','work','rest','weather','dislikes','friends','likes','howareyou','joke']);
const UNSURE=['Huh. I hadn\'t thought about that. What made you ask?','Good question. I\'ll have an answer about an hour after you leave.','I couldn\'t tell you for certain. What do you think?',
  'Hmm. Let me chew on that one.','You know, nobody has asked me that before.','I\'m not the one to ask, but I\'m happy to guess with you.','Say a bit more. I want to get this right.'];
const CHIME=['Don\'t look at me. I\'d have said something close to that.','I was going to say the same, only longer.','I see it a little differently, but I\'ll let that one stand.',
  'Listen to that. Very sure of themselves.','That\'s one answer. Ask me again when we\'re alone and I might have another.','Hm. I\'d have to think before I argued with that.'];
const AGAIN=['You asked me that a minute ago! Same answer, I\'m afraid.','Still the same as when you asked just now.','I haven\'t changed my mind in the last minute. Ask me something else.'];
// for something told rather than asked
const REACT=['Is that so? Go on.','Huh. I didn\'t know that.','I hear you.','Well, now. That\'s worth knowing.','Mm. Tell me more about that.',
  'I\'m glad you told me.','Oh? And how is that going?'];
// kinds of talk whose own answers already react to a statement
const SOCIAL=new Set(['sorry','thanks','insult','bye','hello','joke','name']);
const FIRST_HELLO=['Oh, hello! I don\'t think we\'ve met. I\'m {short}.','Hi there. You\'re new, aren\'t you? I\'m {short}.','Hello! Come on over. I\'m {short}.'];
const BACK_HELLO=['Hey, {player}! Good to see you again.','There you are, {player}. How have you been?','{player}! I was wondering when you\'d come by.'];

/* ---------- tidying ---------- */
const obj=v=>!!v&&typeof v==='object'&&!Array.isArray(v);
const arr=v=>Array.isArray(v)?v:[];
const clip=(v,n)=>(typeof v==='string'||typeof v==='number'?String(v):'').replace(/[\u0000-\u001f\u007f]/g,' ').replace(/\s+/g,' ').trim().slice(0,n).trim();
const int=(v,lo,hi,d=0)=>Number.isFinite(+v)?Math.max(lo,Math.min(hi,Math.round(+v))):d;
// the player's words are untrusted: one line, no quotes (so they can't leave their quoted place in a prompt), clipped
export const cleanWords=(v,n=WORDS_MAX)=>clip(typeof v==='string'?v.replace(/["“”„‟«»＂`<>]/g,' '):'',n);
export const cleanName=v=>clip(typeof v==='string'?v.replace(/["“”„‟«»＂`<>:]/g,' '):'',24);
const playerName=p=>cleanName(typeof p==='string'?p:p?.name);
export const hashOf=s=>hashStr(String(s??''));
const escRe=s=>s.replace(/[.*+?^${}()|[\]\\/]/g,'\\$&');
const wordRe=(s,flags='iu')=>new RegExp('(?<![\\p{L}\\p{N}])(?:'+s+')(?![\\p{L}\\p{N}])',flags);
export const wordsOf=s=>String(s??'').toLowerCase().replace(/['’]/g,'').match(/[\p{L}\p{N}]+/gu)||[];
const STOP=new Set(('a an the and or but if so of to in on at for with from by is are am was were be been do does did have has had i im ive me my mine you your youre yours we our they them their it its '+
  'he she his her this that these those there here what who whom which when where why how can could would should will shall may might must not no yes dont cant very really just also too '+
  'some any all one about as than then now get got like likes liked love loves know think want thing things something anything tell said say says please well oh hey hi hello').split(' '));
// the first four letters stand for a word, so "fishing" meets "fish" and "bakes" meets "baker"
export const keysOf=(s,drop=[])=>{const skip=new Set(drop.flatMap(wordsOf));return [...new Set(wordsOf(s).filter(w=>w.length>2&&!STOP.has(w)&&!skip.has(w)).map(w=>w.slice(0,4)))]};
const overlap=(a,b)=>a.filter(k=>b.includes(k)).length;

// told rather than asked: no question mark, and no question (or "tell me") word at the start
const ASKING=/^\W*(?:\w+(?: \w+)?[,.!:]\s*)?(?:(?:so|and|but|ok|okay|well|um|uh|hey|oh|hi|hello|yo)\b[\s,]*)*(?:who|whos|what|whats|whatcha|when|whens|where|wheres|why|whys|how|hows|which|do|does|did|dont|doesnt|didnt|is|isnt|are|arent|am|can|cant|could|would|wouldnt|will|wont|should|shall|have|has|had|may|might|was|were|any|anyone|anybody|tell|say|describe|show|explain|give)\b/i;
const isStatement=words=>{const s=cleanWords(words).replace(/['’]/g,'');return !!s&&!s.includes('?')&&!ASKING.test(s)};

/* ---------- facts and lines ---------- */
export function categoryOf(words){const s=cleanWords(words).replace(/’/g,"'");return s?CATEGORIES.find(c=>EVERYDAY[c].re.test(s))||'':''}
const lineList=v=>arr(typeof v==='string'?[v]:v).map(x=>clip(x,LINE_MAX)).filter(Boolean);
const ownLines=(p,c)=>obj(p?.everyday)&&Object.prototype.hasOwnProperty.call(p.everyday,c)?lineList(p.everyday[c]):[];
const fill=(s,p,player='')=>s.replace(/\{short\}/g,()=>clip(p?.short,40)||clip(p?.name,40)||'me').replace(/\{name\}/g,()=>clip(p?.name,40)||'me').replace(/\{player\}/g,()=>player||'friend');
// a pool in this person's own order, so two neighbors don't open with the same line
const rotated=(pool,seed)=>{const k=pool.length?hashOf(seed)%pool.length:0;return [...pool.slice(k),...pool.slice(0,k)]};
const generic=(p,c)=>rotated(EVERYDAY[c]?.answers||[],(p?.id??p?.name)+'|'+c).map(s=>fill(s,p));
// this person's line for a category: their own, else a generic one picked by who they are
export const everydayFor=(persona,c)=>ownLines(persona,c)[0]||generic(persona,c)[0]||'';
// the about lines the words touch, most matches first
function aboutLines(p,words){
  const s=cleanWords(words);if(!s)return [];
  const hits=[];
  for(const row of arr(p?.about)){
    const [pat,line]=arr(row),text=clip(line,LINE_MAX);if(!text)continue;
    const alts=pat instanceof RegExp?null:String(pat??'').split('|').map(x=>x.trim()).filter(Boolean);
    const n=alts?alts.filter(a=>wordRe(escRe(a)+"(?:s|es|'s|’s)?").test(s)).length:(pat.lastIndex=0,pat.test(s)?1:0);
    if(n)hits.push([n,text]);
  }
  return hits.sort((a,b)=>b[0]-a[0]).map(h=>h[1]);
}
const sentences=s=>String(s??'').split(/(?<=[.!?…]["”']?)\s+/).map(x=>x.trim()).filter(Boolean);
// what is true for them that bears on the words (2 lines at most): about, then their everyday line, then what they know, then the past
export function factsFor(persona,words,max=2){
  const c=categoryOf(words),out=[...aboutLines(persona,words),...(c?ownLines(persona,c):[])];
  if(!out.length){
    const want=keysOf(words,[persona?.name,persona?.short]);
    const found=[...sentences(clip(persona?.knows,600)),...sentences(clip(persona?.story,900))]
      .map(s=>[overlap(want,keysOf(s,[persona?.name,persona?.short])),s]).filter(x=>x[0]>0).sort((a,b)=>b[0]-a[0]);
    out.push(...found.map(x=>x[1].slice(0,200)));
  }
  if(!out.length&&CONTENT.has(c))out.push(everydayFor(persona,c));
  return [...new Set(out)].slice(0,max);
}
const npcLines=(memory,n=6)=>arr(memory?.log).filter(h=>h?.who==='npc'&&h.text).slice(-n).map(h=>String(h.text));
const same=(a,b)=>wordsOf(a).join(' ')===wordsOf(b).join(' ');
// the answer with no AI: their own lines, else a generic one; never what they just said
export function fallbackLine(persona,memory,words,{overheard,player}={}){
  const c=categoryOf(words),said=npcLines(memory),other=clip(obj(overheard)?overheard.text:overheard,LINE_MAX);
  const own=[...aboutLines(persona,words),...(c?ownLines(persona,c):[])];
  const seed=(persona?.id??persona?.name)+'|'+wordsOf(words).join(' ');
  const told=isStatement(words)&&!SOCIAL.has(c),spare=told?REACT:UNSURE;
  const pool=other?rotated(CHIME,seed):told?rotated(REACT,seed):own.length?rotated(AGAIN,seed):c?generic(persona,c):rotated(UNSURE,seed);
  const fresh=s=>!said.some(x=>same(x,s))&&!(other&&same(other,s));
  const pick=[...own,...pool].map(s=>fill(s,persona,playerName(player))).find(fresh);
  if(pick)return pick;
  const last=said.at(-1)||'';
  return [...pool,...spare].map(s=>fill(s,persona,playerName(player))).find(s=>!same(s,last)&&!(other&&same(s,other)));
}

/* ---------- replies ---------- */
// the same word but for one letter added, dropped or changed (the small model misspells its own name)
function oneOff(a,b){
  if(Math.abs(a.length-b.length)>1)return false;
  let i=0;while(i<a.length&&a[i]===b[i])i++;
  const cut=(s,n)=>s.slice(i+n);
  return a===b||cut(a,1)===cut(b,1)||cut(a,1)===cut(b,0)||cut(a,0)===cut(b,1);
}
// what somebody does in a story: "Gorrum grunts", "she looked up"
const DOES='(?:grunt|look|say|said|answer|repl(?:y|ie)|smile|grin|nod|shrug|laugh|chuckle|sigh|frown|turn|lean|wipe|cross|fold|scratch|rub|pause|stare|glance|point|shake|shook|snort|huff|mutter|mumble|whisper|shout|ask|think|consider|raise|lower|set|put|pick|take|took|give|gave|hold|held|wave|wink|squint|blink|beam|scowl|clear|tap|stroke|step|sit|sat|stand|stood|walk|stop|start|add|continue|begin|speak|tilt|narrow|roll|reach|gesture|offer|watch|study|studie|eye|chew|hum|whistle|yawn|stretch|bow|straighten|shift|furrow|arch|lift|drop|slam|bang|hammer|polish|sharpen|stir|pour|sip|adjust|brush|pat)(?:s|es|d|ed|ted|ged|med|ped)?(?![\\p{L}\\p{N}\'’])';
const DOING=new RegExp('^(?:\\p{L}+ly\\s+)?'+DOES,'iu');
// narration about the speaker: their name (or, with byPronoun, he, she or they) doing something
function narrates(text,names,byPronoun){
  const t=text.replace(/^[^\p{L}]+/u,'');
  const pro=byPronoun&&/^(?:he|she|they)\s+/i.exec(t);
  if(pro)return DOING.test(t.slice(pro[0].length));
  for(const n of names){
    const head=/^\p{L}*/u.exec(t)[0],full=t.toLowerCase().startsWith(n.toLowerCase())&&!/^[\p{L}\p{N}]/u.test(t.slice(n.length));
    const len=full?n.length:n.length>=4&&!/\s/.test(n)&&oneOff(head.toLowerCase(),n.toLowerCase())?head.length:0;
    if(!len)continue;
    const rest=t.slice(len);
    if(/^['’]s\s+(?:eyes?|face|voice|brows?|hands?|lips?|beard|expression|mouth)(?!\p{L})/iu.test(rest)||/^,\s+\p{L}+ing(?!\p{L})/u.test(rest)||DOING.test(rest.replace(/^\s+/,'')))return true;
  }
  return false;
}
// the model told a story instead of talking: keep what is in quotes, or nothing
function unnarrate(s,names){
  const speech=[];let outside='',at=0;
  for(const m of s.matchAll(/["“]([^"“”]*)(?:["”]|$)/g)){
    const said=m[1].trim(),before=s.slice(0,m.index).trimEnd();
    // a quoted word in a sentence ('They call it "the Maul" here.') is not speech
    const spoken=/\p{L}/u.test(said)&&!narrates(said,names,true)&&(/[.!?…,]$/.test(said)||!before||/[.,:;!?—–-]$/.test(before));
    if(!spoken)continue;
    speech.push(said);outside+=s.slice(at,m.index)+'\n';at=m.index+m[0].length;
  }
  outside+=s.slice(at);
  if(speech.length)return outside.split(/\n|(?<=[.!?…])\s+/).some(x=>narrates(x,names,true))?speech.join(' ').replace(/,$/,'.'):s;
  return narrates(s,names,false)?'':s;
}
// what came back from the model as something to say out loud, or ''
export function cleanReply(text,{name,short,player}={}){
  let s=typeof text==='string'?text.slice(0,2000):'';
  s=s.replace(/<think>[\s\S]*?(?:<\/think>|$)/g,' ').replace(/\r/g,'').replace(/\*\*([^*]*)\*\*/g,'$1').replace(/__([^_]*)__/g,'$1');
  const own=[...new Set([name,short,String(name??'').split(/\s+/)[0]].map(x=>clip(x,40)).filter(x=>x.length>1))].sort((a,b)=>b.length-a.length).map(escRe);
  const label=own.length?new RegExp('(^|\\n)[\\s"“\'*]*(?:'+own.join('|')+')(?:\\s+(?:says|answers|replies))?\\s*:(?:\\*+(?![\\p{L}]))?\\s*','giu'):null;
  if(label)s=s.replace(label,'$1');
  const names=[...new Set([name,short,String(name??'').split(/\s+/)[0]].map(x=>clip(x,40)).filter(x=>x.length>1))],mine=playerName(player).toLowerCase();
  s=s.replace(/(^|\n)[\s"“'*]*(\p{L}+)(?:\s+(?:says|answers|replies))?\s*:(?:\*+(?!\p{L}))?\s*/gu,(m,start,w)=>
    w.toLowerCase()!==mine&&names.some(n=>n.length>=4&&oneOff(w.toLowerCase(),n.toLowerCase()))?start:m);
  // where the model goes on with the player's next line, stop
  const them=[playerName(player),'Crawler','Player','User'].filter(Boolean).map(escRe).join('|');
  const next=new RegExp('(?:^|[\\n"”.!?…])[\\s*"“\']*(?:'+them+')\\s*:','iu').exec(s);
  if(next)s=s.slice(0,next.index+(/^[.!?…]/.test(next[0])?1:0));
  s=s.replace(/\*[^*\n]*\*|\([^()\n]*\)|\[[^\]\n]*\]/g,' ').replace(/[*#`_~<>]|\p{Extended_Pictographic}|\uFE0F/gu,'').replace(/\s+/g,' ').trim();
  s=unnarrate(s,names);
  s=s.replace(/^["“”\s]+|["“”\s]+$/g,'');
  if((s.match(/["“”]/g)||[]).length%2)s=s.replace(/["“”]/g,'');
  if(/\b(as an ai|language model|i(?:['’]m| am) an ai|artificial intelligence)\b/i.test(s))return '';
  // a line cut off by the length limit loses its unfinished end
  const whole=/^[\s\S]*[.!?…]["”']?(?=\s|$)/;
  if(s.length>LINE_MAX){s=s.slice(0,LINE_MAX);s=whole.exec(s)?.[0]??s.replace(/\s+\S*$/,'')+'…'}
  else if(!/[.!?…]["”']?$/.test(s))s=whole.exec(s)?.[0]??s;
  s=s.trim();
  return /[\p{L}\p{N}]/u.test(s)?s:'';
}
function longestRun(a,b){
  let best=0,prev=[];
  for(let i=0;i<a.length;i++){const row=[];for(let j=0;j<b.length;j++)if(a[i]===b[j]){row[j]=(prev[j-1]||0)+1;if(row[j]>best)best=row[j]}prev=row}
  return best;
}
const shared=(a,b)=>{const left=b.slice();return a.filter(w=>{const i=left.indexOf(w);if(i<0)return false;left.splice(i,1);return true}).length};
function likeEarlier(a,b){
  if(!a.length||!b.length)return false;
  if(a.join(' ')===b.join(' '))return true;
  if(longestRun(a,b)>=5)return true;
  const n=shared(a,b);
  return a.length>=5&&n/a.length>=0.75&&n/b.length>=0.5;
}
// was this said before? a run of five words, or most of its words in an earlier line or sentence
export function repeats(text,earlier){
  const a=wordsOf(text);
  return arr(earlier).some(e=>[e,...sentences(e)].some(x=>likeEarlier(a,wordsOf(x))));
}
// drop the sentences already said; a short "Oh!" may come round again
export function stripRepeats(text,earlier){
  return sentences(text).filter(s=>wordsOf(s).length<3||!repeats(s,earlier)).join(' ').trim();
}
// a sentence that only hands the player's own words back
function echoes(sentence,words){
  const a=wordsOf(sentence);
  return a.length>=4&&[words,...sentences(words)].some(x=>{const b=wordsOf(x),n=longestRun(a,b);return b.length>=4&&n>=0.8*a.length&&n>=0.8*b.length});
}
// ask (twice at most: again with more warmth when the first answer was no good), else the line from their own book
export async function converse(ask,request,{persona,memory,words=request?.words,overheard=request?.overheard,signal,player=request?.player}={}){
  const other=clip(obj(overheard)?overheard.text:overheard,LINE_MAX);
  const earlier=[...npcLines(memory,8),...(other?[other]:[])];
  for(let i=0;i<2&&!signal?.aborted;i++){
    let got=null;
    try{got=await ask(i?{...request,again:true}:request,{signal})}catch{got=null}
    if(!got)break;   // no AI here: asking twice would only make the player wait
    const clean=cleanReply(got.line,{name:request?.name??persona?.name,short:request?.short??persona?.short,player});
    const line=clean&&sentences(stripRepeats(clean,earlier)).filter(s=>!echoes(s,words)).join(' ');
    if(line&&!repeats(line,earlier))return {line,ai:true};
  }
  return {line:fallbackLine(persona,memory,words,{overheard,player}),ai:false};
}

/* ---------- memory ---------- */
export const newMemory=()=>({log:[],about:[],feel:0,met:0,last:0,asked:{}});
// whatever was saved, made safe; changes nothing that is already good
export function cleanMemory(m){
  const out=newMemory();if(!obj(m))return out;
  out.log=arr(m.log).filter(h=>obj(h)&&(h.who==='npc'||h.who==='crawler')).map(h=>({who:h.who,text:h.who==='npc'?clip(h.text,LINE_MAX):cleanWords(h.text)})).filter(h=>h.text).slice(-LOG_MAX);
  out.about=[...new Set(arr(m.about).map(x=>cleanWords(x,120)).filter(Boolean))].slice(-ABOUT_MAX);
  out.feel=int(m.feel,-5,5);out.met=int(m.met,0,9999);out.last=Math.max(0,+m.last||0)||0;
  for(const c of CATEGORIES)if(obj(m.asked)&&Object.prototype.hasOwnProperty.call(m.asked,c)){const n=int(m.asked[c],0,999);if(n)out.asked[c]=n}
  return out;
}
export function noteTurn(memory,who,text,now=0){
  if(!obj(memory))return memory;
  const t=who==='npc'?clip(text,LINE_MAX):cleanWords(text);if(!t)return memory;
  memory.log=[...arr(memory.log),{who:who==='npc'?'npc':'crawler',text:t}].slice(-LOG_MAX);
  if(who!=='npc'){const c=categoryOf(t);if(c){memory.asked=obj(memory.asked)?memory.asked:{};memory.asked[c]=int(memory.asked[c],0,999)+1}}
  if(!memory.met||now-(+memory.last||0)>VISIT_GAP)memory.met=int(memory.met,0,9998)+1;
  memory.last=now;return memory;
}
const NONE=/^(none|nothing|n ?a|no|null|empty|unknown|not (?:mentioned|given|said|known|applicable)|no (?:new )?(?:fact|facts|information|info))$/;
// a fact about the player that the player said themself, or ''
export function validRemember(remember,{words,name,short,player}={}){
  const t=cleanWords(remember,120);
  if(!t||NONE.test(wordsOf(t).join(' '))||/\b(did not|didn't|has not|hasn't) (say|said|mention|tell|told|share)|\bnothing (new|about)\b/i.test(t))return '';
  const who=playerName(player);
  const them=[name,short,String(name??'').split(/\s+/)[0]].map(x=>clip(x,40).toLowerCase()).filter(x=>x.length>1&&x!==who.toLowerCase());
  const low=t.toLowerCase();
  if(them.some(n=>low===n||low.startsWith(n+' ')||low.startsWith(n+"'")||low.startsWith(n+'’'))||/^(you|i|i'm|my)\b/.test(low))return '';
  return overlap(keysOf(t,[who,'crawler','player']),keysOf(words,[who]))?t:'';
}
/* ---- what the words themselves tell, when the model gives nothing ---- */
const LEAD=/^(?:(?:well|um+|uh+|so|oh|ah|hm+|yes|yeah|yep|no|nope|ok|okay|hey|hi|hello|and|but|also|actually|anyway|you know)(?![\p{L}'])[\s,.!:-]*)+/iu;
const SELF=/\b(?:my\s+[\p{L}]+|i['’]?m|i am|i(?:['’]ve| have)? (?:(?:also|really|just|always|never|still|once|do|don't|used to) )*(?:have|had|got|like[ds]?|love[ds]?|hate[ds]?|live[ds]?|work(?:ed)?|lost|want(?:ed)?|was|used to|grew|play(?:ed)?|make|made|own(?:ed)?|keep|kept|miss(?:ed)?|enjoy(?:ed)?|can['’]?t stand|come from|came))\b/iu;
// small talk, shop talk and remarks about the one being talked to say nothing worth keeping
const FILLER=new RegExp([
  "^(?:i (?:think|guess|hope|suppose|believe|mean|see|understand|agree|know|dont know|do not know)\\b|you\\b|let\\b|come\\b|go\\b|wait\\b|stop\\b|look\\b|listen\\b|follow\\b|help\\b|take\\b|open\\b)",
  "\\bmy (?:bad|fault|god|goodness|gosh|word|turn|friend$)",
  "\\b(?:im|i am) (?:just )?(?:fine|ok|okay|good(?! (?:at|with))|great|well|all ?right|sorry|sure|not sure|here|back|ready|done|looking|leaving|off|going(?! to (?:be|become))|glad|kidding|joking|asking|wondering|saying)\\b",
  "\\bi (?:was )?(?:just )?(?:wondering|asking|kidding|joking|saying|looking)\\b",
  "\\bi (?:have|had|got) (?:to (?:go|leave|run|head)|no idea|a question)\\b",
  "\\bi (?:want|wanted|need|would like|id like|wanna)(?: to)? (?:buy|sell|trade|purchase|get|see|talk|ask|know|go|leave|hear|a|an|some|the|that|this|one|your|more)\\b",
  "\\bi (?:really )?(?:like|love|hate|want|enjoy) (?:you|u|your|that|this|it)\\b",
].join('|'),'i');
// what the player says about themself: the sentences worth remembering, as they said them
export function selfStatements(words){
  return sentences(cleanWords(words)).map(s=>s.replace(LEAD,'').replace(/[.!…\s]+$/,'')).filter(s=>{
    const n=wordsOf(s).length,plain=s.replace(/['’]/g,'');
    return n>=3&&n<=24&&isStatement(s)&&SELF.test(s)&&!FILLER.test(plain)&&!['sorry','thanks','insult','bye'].includes(categoryOf(s));
  });
}
const INSULT=/\b(?:you|u) (?:(?:big|total|complete) )?(?:idiot|moron|jerk|loser|dummy)\b/i;
const PRAISE=/\b(?:(?:you(?:['’]?re| are| r)?|u(?: r| are)?|ur) (?:(?:so|such|really|very|a|an|the) )*(?:nice|kind|great|wonderful|amazing|awesome|cool|sweet|lovely|clever|smart|funny|best|good (?:at|cook|friend))|i (?:really )?(?:like|love) (?:you|your [\p{L}]+)|(?:nice|great|good|lovely|beautiful) (?:work|job|shop|cooking))(?![\p{L}])/iu;
// how kind the words plainly were: -1 an insult at the character, 1 an apology, thanks or a compliment, else 0
export function wordWarmth(words){
  const s=cleanWords(words);if(!s)return 0;
  const sorry=EVERYDAY.sorry.re.test(s)&&!/^\W*sorry\W*\?/i.test(s);
  if(!sorry&&(categoryOf(s)==='insult'||INSULT.test(s)))return -1;
  if(sorry)return 1;
  return !/\b(?:no,? thank|thanks for nothing)/i.test(s)&&(EVERYDAY.thanks.re.test(s)||PRAISE.test(s))?1:0;
}
// their own words as a memory: 'Andy said: my sister Mia is a baker' (no quotes: cleaning would take them out)
function saidFact(words,player){
  const s=selfStatements(words)[0];if(!s)return '';
  const t=(playerName(player)||'The player')+' said: '+s;
  return t.length>100?t.slice(0,101).replace(/\s+\S*$/,''):t;
}
function keepFact(memory,fact,player){
  const drop=[playerName(player),'said'],k=keysOf(fact,drop);
  // a newer telling of the same thing replaces the older one
  memory.about=[...arr(memory.about).filter(x=>{const o=keysOf(x,drop);return !(same(x,fact)||overlap(k,o)>=Math.max(2,Math.ceil(o.length*0.8)))}),fact].slice(-ABOUT_MAX);
}
// what /notes answered (or null: the player's own words then decide), written into the memory; returns {warmth,remember,news,fact} as kept
export function applyNotes(memory,notes,{words,persona,player}={}){
  const out={warmth:0,remember:'',news:'',fact:''},got=obj(notes)?notes:{};
  if(!obj(memory))return out;
  out.warmth=([-1,0,1].includes(got.warmth)&&got.warmth)||wordWarmth(words);
  out.news=clip(got.news,160);out.fact=clip(got.fact,160);
  out.remember=validRemember(got.remember,{words,name:persona?.name,short:persona?.short,player})||saidFact(words,player);
  memory.feel=int((+memory.feel||0)+out.warmth,-5,5);
  if(out.remember)keepFact(memory,out.remember,player);
  return out;
}
const ago=ms=>{const d=Math.floor(ms/DAY);return d<=1?'a day':d<14?d+' days':d<60?Math.floor(d/7)+' weeks':'a long time'};
// what they bring to mind for these words (4 at most), and how long it has been
export function remembered(memory,words,now=0){
  const want=keysOf(words),list=arr(memory?.about).filter(x=>typeof x==='string'&&x);
  const out=list.map((x,i)=>[overlap(want,keysOf(x)),i,x]).sort((a,b)=>b[0]-a[0]||b[1]-a[1]).slice(0,list.length&&memory?.last&&now-memory.last>DAY?3:4).map(x=>x[2]);
  if(memory?.last&&now-memory.last>DAY)out.push('It has been '+ago(now-memory.last)+' since you two last talked.');
  return out;
}

/* ---------- what the player could say, and how they are greeted ---------- */
// answers to a question they just asked: yes or no for one that can be answered so, else something open
const YESNO=/^\W*(?:(?:so|and|but|oh|well|hey|now)\W+)*(?:do|does|did|are|is|am|was|were|have|has|had|can|could|will|would|should|shall|may|might|isnt|arent|dont|doesnt|didnt|havent|wont|cant)\b/i;
const ANSWERS={
  yes:['Yes, I think so.','Yes, I do.','I would say so.','Yes, a little.'],
  no:['Not really.','No, not me.','I do not think so.','Not so much, no.'],
  open:['I am not sure.','It is hard to say.','I have not thought about it.','That is a long story.'],
  back:['Why do you ask?','What do you think?','What about you?','What makes you ask?'],
};
// the question their last line ends in, or ''
const questionIn=line=>{const q=sentences(line).at(-1)||'';return /\?["”')\s]*$/.test(q)?q.replace(/^["“\s]+/,'').replace(/['’]/g,''):''};
const SUGGEST=['food','fear','home','family','work','rest','joke','weather','dreams','dislikes','friends','past','howareyou','bored','likes'];
// three things to say next: [{label (the whole sentence), cat}]. offline: no AI is answering (the exchange marks memory.ai with who
// wrote its last line), so only what the ready lines can answer is offered
export function suggest(persona,memory,rng=Math.random,{offline=memory?.ai===false}={}){
  const pick=a=>a[Math.min(a.length-1,Math.floor(rng()*a.length))];
  const out=[],used=new Set(),add=(label,c)=>{if(label&&!used.has(c)&&!out.some(o=>o.label===label)){used.add(c);out.push({label,cat:c})}};
  const last=npcLines(memory,1)[0],asked=arr(memory?.log).filter(h=>h?.who==='crawler').map(h=>h.text);
  const fresh=list=>list.filter(x=>!asked.slice(-6).some(a=>same(a,x))&&!out.some(o=>o.label===x));
  const answer=kind=>{const pool=fresh(ANSWERS[kind]);if(pool.length)out.push({label:pick(pool),cat:'answer'})};
  const question=last?questionIn(last):'';
  if(question){
    // answers first, then one thing more to talk about
    if(YESNO.test(question)){answer('yes');answer(offline||rng()<0.6?'no':'back')}else{answer('open');if(!offline)answer('back')}
  }
  if(last){
    const about=arr(memory?.log).filter(h=>h?.who==='crawler').at(-1)?.text,c=categoryOf(about);
    const more=((offline?EVERYDAY[c]?.plain:EVERYDAY[c]?.more)||[]).filter(m=>!asked.some(a=>same(a,m)));
    const follow=more.length?pick(more):offline?'':fresh(['Tell me more about that.'])[0];
    if(follow)add(follow,c||'more');
  }else if(!offline&&arr(memory?.about).length)add('Do you remember what I told you?','memory');
  // the least asked first, in a random order among equals
  const order=SUGGEST.filter(c=>!used.has(c)).map(c=>[int(memory?.asked?.[c],0,999),rng(),c]).sort((a,b)=>a[0]-b[0]||a[1]-b[1]);
  for(const [,,c] of order){if(out.length>=3)break;const pool=fresh(EVERYDAY[c].ask);if(pool.length)add(pick(pool),c)}
  for(const [,,c] of order){if(out.length>=3)break;add(pick(EVERYDAY[c].ask),c)}   // everything has been said lately
  return out.slice(0,3);
}

/* ---- follow-ups the AI writes (src/ai/brain-prompts.js choicesAsk) ---- */
export const CHOICE_MAX=70;
// the /choices body: what they just said, and what the player had said to get it
export const choicesRequest=({persona,player,line,words}={})=>({name:clip(persona?.name,40),short:clip(persona?.short,40),
  player:{name:playerName(player)},line:cleanWords(line,LINE_MAX),words:cleanWords(words)});
const MARK=/^\s*(?:(?:[-*•–—+>#]+|\(?\d{1,2}\s*[.):\]]|\(?[a-cA-C][.)]|(?:line|option|reply|choice)\s*\d*\s*[:.)\-–—])\s*)+/i;
const TAG=/^\s*(?:question|asks?|answers?|agree[sd]?|disagrees?|friendly|funny|joke|follow[- ]?up)(?:\s*\/\s*\w+)*\s*:\s*/i;
// the model talking about the lines instead of giving them
const ABOUT_LINES=/:\s*$|^(?:here(?:'s| are| is)\b|(?:sure|okay|certainly)\b.{0,20}\bhere\b|(?:asks|says|replies|responds|answers|agrees|disagrees)\b|you (?:could|can|might) (?:say|ask)\b)/i;
// up to 3 things the player could say, from what the model wrote (text, one per line) or a list
export function cleanChoices(textOrList,{persona,player,line,said}={}){
  const who=playerName(player)||'Player',them=[persona?.short,persona?.name].map(x=>clip(x,40)).filter(x=>x.length>1&&x.toLowerCase()!==who.toLowerCase());
  const theirs=them.length?new RegExp('^\\s*[*"“]*(?:'+them.map(escRe).join('|')+')(?:\\s+(?:says|answers|replies))?\\s*:','i'):null;
  const mine=new RegExp('^\\s*[*"“]*(?:'+[who,'me','you','i','player','crawler','user'].map(escRe).join('|')+')\\s*:\\**\\s*','i');
  const rows=Array.isArray(textOrList)?textOrList:typeof textOrList==='string'?textOrList.slice(0,2000).replace(/<think>[\s\S]*?(?:<\/think>|$)/g,' ').split(/\r?\n+|\s+(?=\d[.)]\s)/):[];
  const out=[],earlier=arr(said).filter(x=>typeof x==='string'&&x);
  for(const raw of rows){
    if(out.length>=3)break;
    if(typeof raw!=='string')continue;
    let t=raw.replace(/\*\*/g,'').trim().replace(MARK,'').replace(/^["“\s]+/,'').replace(MARK,'');
    if(theirs?.test(t))continue;
    t=t.replace(mine,'').replace(TAG,'').trim();
    if(!t||ABOUT_LINES.test(t.replace(/["“”]/g,'')))continue;
    t=cleanReply(t,{name:who,player:them[0]}).replace(MARK,'').trim();
    if(t.length<3||t.length>CHOICE_MAX||sentences(t).length>2||!/\p{L}/u.test(t)||ABOUT_LINES.test(t))continue;
    if(out.some(x=>same(x,t))||earlier.some(x=>same(x,t))||repeats(t,earlier)||line&&(same(line,t)||echoes(t,line)||repeats(t,[line])))continue;
    out.push(t);
  }
  return out;
}
// the replies on screen once the AI's have come: theirs, topped up to as many as were shown. keep: the row the player has moved to
// since the list appeared (or -1), whose words must not change under them
export function mergeChoices(shown,ai,{keep=-1}={}){
  const now=arr(shown),held=keep>=0&&keep<now.length?now[keep]:null,pool=[...arr(ai),...now].filter(Boolean),out=[];
  for(let i=0;i<now.length;i++){
    if(i===keep&&held!=null){out.push(held);continue}
    const next=pool.find(s=>!(held!=null&&same(s,held))&&!out.some(x=>same(x,s)));
    out.push(next??now[i]);
  }
  return out;
}
const VERBS={has:'have',is:'are',was:'were',does:'do',goes:'go'};
// "Andy has a sister" -> "you have a sister"; '' when the fact is not about the player in a shape that turns round
function toYou(fact,player){
  const who=player?escRe(player)+'|':'';
  const m=new RegExp('^(?:'+who+'the player|the crawler)(?:(’s|\'s) |\\s+)(.*?)[.!]*$','i').exec(fact);
  if(!m)return '';
  const rest=m[2].replace(/\b(their)\b/g,'your').replace(/\b(they)\b/g,'you');
  if(m[1])return 'your '+rest;
  // the verb, past any "always" or "also"
  return 'you '+rest.replace(/^((?:(?:always|also|really|usually|never|often|sometimes|still|just) )*)([a-z]+)/,(x,adv,v)=>adv+
    (VERBS[v]||(/(?:ch|sh|ss|x|zz)es$/.test(v)?v.slice(0,-2):/ies$/.test(v)&&v.length>4?v.slice(0,-3)+'y':/[^s]s$/.test(v)?v.slice(0,-1):v)));
}
// an opener; someone met before brings up what they remember or the time away
export function greeting(persona,memory,{now=0,player,rng=Math.random}={}){
  const who=playerName(player),pick=a=>fill(a[Math.min(a.length-1,Math.floor(rng()*a.length))],persona,who);
  if(!memory?.met)return pick(FIRST_HELLO);
  const hello=pick(BACK_HELLO),list=arr(memory.about),away=memory.last&&now-memory.last>DAY?now-memory.last:0;
  const quoted=new RegExp('^(?:'+(who?escRe(who)+'|':'')+'the player) said: (.*?)[.!?…]*$','i');
  const told=list.map(f=>{const q=quoted.exec(String(f));if(q)return ', "'+q[1]+'."';const t=toYou(String(f),who);return t?' '+t+'.':''}).filter(Boolean);
  const gap=away?' It\'s been '+ago(away)+'.':'';
  if(told.length)return hello+gap+' Last time you told me'+told[Math.min(told.length-1,Math.floor(rng()*told.length))]+' Is that still so?';
  return hello+gap;
}

/* ---------- the asks ---------- */
const moodOf=f=>f<=-3?'annoyed':f<0?'a little wary':f<2?'friendly':f<4?'warm':'very fond';
// the /talk body (src/ai/brain-prompts.js talkAsk, tools/mimic_brain.py talk)
export function talkRequest({persona,player,scene,memory,words,overheard,turn,mood,heard,nature,language,trusted,now=0}={}){
  const p=obj(persona)?persona:{},m=obj(memory)?memory:newMemory(),said=cleanWords(words),who=playerName(player);
  let log=arr(m.log).filter(h=>obj(h)&&h.text).slice(-9);
  if(log.at(-1)?.who==='crawler'&&same(log.at(-1).text,said))log=log.slice(0,-1);
  const lastNpc=npcLines(m,1)[0]||'',n=turn??arr(m.log).filter(h=>h?.who==='npc').length;
  const other=obj(overheard)?{name:clip(overheard.name,40),text:clip(overheard.text,LINE_MAX)}:overheard?{name:'Someone',text:clip(overheard,LINE_MAX)}:null;
  const trust=trusted??(+m.feel||0)>=3,secret=clip(p.secret,160);
  return {name:clip(p.name,40),short:clip(p.short,40)||clip(p.name,40),role:clip(p.role,100),place:clip(p.place,80),story:clip(p.story,500),
    manner:clip(p.manner,160),opinions:clip(p.opinions,160),knows:clip(p.knows,350),secret:trust?secret:'',keeps:!trust&&!!secret,
    mood:clip(mood,40)||moodOf(+m.feel||0),scene:clip(scene,160),remembered:remembered(m,said,now),nature:clip(nature,120),
    heard:arr(heard).map(x=>clip(x,120)).filter(Boolean).slice(0,3),language:clip(obj(language)?language.reply:language,24),
    player:{name:who,what:clip(player?.what,60)},history:log.slice(-8).map(h=>({who:h.who==='npc'?'npc':'crawler',text:clip(h.text,160)})),
    words:said,facts:factsFor(p,said),...(other?.text?{overheard:other}:{}),askBack:!other&&n%3===2&&!lastNpc.includes('?'),again:false};
}
// the /notes body: the last exchange
export const notesRequest=({persona,player,words,line}={})=>({name:clip(persona?.name,40),short:clip(persona?.short,40),
  player:{name:playerName(player)},words:cleanWords(words),line:clip(line,LINE_MAX)});

/* ---------- who answers ---------- */
const GROUP=wordRe('you all(?! (?:right|alright|ok|okay)(?![\\p{L}]))|y\'all|yall|all of you|everyone|everybody|anyone|anybody|you two|you three|you both|guys|you folks|folks');
const facingOf=p=>p.facing===true?1:Math.max(0,+p.facing||0);
// where in the words this person is first named, or -1
function namedAt(words,p){
  const names=[p.name,p.short,...arr(p.aliases),...arr(p.persona?.aliases)].map(x=>clip(x,40)).filter(x=>x.length>1&&!STOP.has(x.toLowerCase()));
  let at=-1;
  for(const n of names){const m=wordRe(escRe(n)+"(?:'s|’s)?").exec(words);if(m&&(at<0||m.index<at))at=m.index}
  return at;
}
// [{id,why}] in the order they answer: the HEARERS closest within EARSHOT_FT hear; why is named|group|last|facing|near|chime
export function planReplies({words,people,lastWith,now=0,rng=Math.random}={}){
  const said=cleanWords(words);if(!said)return [];
  const seen=new Set();
  const near=arr(people).filter(p=>obj(p)&&p.id!=null&&typeof p.dist==='number'&&p.dist>=0&&p.dist<=EARSHOT_FT&&!seen.has(p.id)&&seen.add(p.id))
    .sort((a,b)=>a.dist-b.dist).slice(0,HEARERS);
  if(!near.length)return [];
  const named=near.map(p=>[namedAt(said,p),p]).filter(x=>x[0]>=0).sort((a,b)=>a[0]-b[0]).map(x=>x[1]);
  if(named.length)return named.map(p=>({id:p.id,why:'named'}));
  if(GROUP.test(said))return near.map(p=>({id:p.id,why:'group'}));
  const lastId=obj(lastWith)?(now-(+lastWith.at||0)<=LAST_WITH_MS?lastWith.id:null):lastWith;
  const last=near.find(p=>p.id===lastId),faced=near.filter(p=>facingOf(p)>0).sort((a,b)=>facingOf(b)-facingOf(a))[0];
  const first=last||faced||near[0];
  const out=[{id:first.id,why:last?'last':faced?'facing':'near'}];
  for(const p of near){
    if(p===first)continue;
    const who=p.persona||p,talk=int(p.talk??who.talk,1,5,3),want=keysOf(said);
    const knows=aboutLines(who,said).length>0||overlap(want,keysOf(who.knows))>0;
    if(rng()<[0.05,0.1,0.18,0.3,0.45][talk-1]+(knows?0.3:0))out.push({id:p.id,why:'chime'});
  }
  return out;
}

/* ---------- taking turns ---------- */
// how long a line takes to read when nothing speaks it, in ms
export const readTime=line=>Math.round(1000*Math.max(2,Math.min(9,1.2+0.32*wordsOf(line).length)));
export function createExchange({ask,notes,speak,hush,memory,player,scene,extra,now=()=>Date.now(),rng=Math.random,
  setTimer=(f,ms)=>setTimeout(f,ms),clearTimer=t=>clearTimeout(t),onLine,onState,onNotes,choices,onChoices,askLimit=30000,speakLimit=20000}={}){
  const own=new Map(),memoryOf=id=>memory?memory(id):own.get(id)||(own.set(id,newMemory()),own.get(id));
  let run=0,turn=null,voice=null,lastWith=null;
  const turns=new Map();   // lines said per character (the saved log is too short to count with)
  const turnsOf=(id,m)=>turns.get(id)??arr(m.log).filter(h=>h?.who==='npc').length;
  const tell=(fn,...a)=>{try{fn?.(...a)}catch(e){console.warn(e)}};
  // a promise with a time limit that also ends when the signal does; never rejects
  const within=(p,ms,signal)=>new Promise(done=>{
    if(signal.aborted)return done({cut:true});
    const end=r=>{clearTimer(t);signal.removeEventListener('abort',cut);done(r)},cut=()=>end({cut:true});
    const t=setTimer(()=>end({late:true}),ms);
    signal.addEventListener('abort',cut,{once:true});
    Promise.resolve(p).then(value=>end({value}),()=>end({value:null}));
  });
  const stop=h=>{try{h?.stop?.()}catch{}};
  function silence(){
    const v=voice;voice=null;if(!v)return;
    stop(v.handle);tell(hush,v.id);
  }
  function drop(){
    run++;
    const t=turn;turn=null;
    if(t){for(const s of t.plan)s.ac.abort();t.notes.abort();t.follow.abort()}
    silence();
  }
  // the line for one speaker (never spoken here)
  async function fetchLine(t,s,overheard){
    const p=s.person,persona=p.persona||p;
    let more={};try{more=extra?.(p)||{}}catch(e){console.warn(e)}
    const safe=async(body,o)=>{
      const limit=new AbortController(),pass=()=>limit.abort();o.signal.addEventListener('abort',pass,{once:true});
      const r=await within(Promise.resolve().then(()=>ask(body,{signal:limit.signal})),askLimit,o.signal);
      o.signal.removeEventListener('abort',pass);
      if(r.late)limit.abort();
      return r.value??null;
    };
    try{
      const who=player?.(),body=talkRequest({persona,player:who,scene:scene?.(),memory:s.before,words:t.words,overheard,turn:turnsOf(s.id,s.before),now:t.at,...more});
      return await converse(safe,body,{persona,memory:s.before,words:t.words,overheard,signal:s.ac.signal,player:who});
    }catch(e){console.warn(e);return {line:fallbackLine(persona,s.before,t.words,{overheard}),ai:false}}
  }
  // say one line and wait until it is over
  async function say(t,s,got){
    const signal=s.ac.signal,v=voice={id:s.id,handle:null};
    let started;
    try{started=speak?.(s.id,got.line,{person:s.person,ai:got.ai})}catch(e){console.warn(e);started=null}
    let late=false,turnedUp=null;
    // a voice that turns up after its turn was dropped (or given up on) is stopped at once
    const coming=Promise.resolve(started).then(h=>{turnedUp=h;if(late||signal.aborted)stop(h);return h});
    const r=await within(coming,speakLimit,signal);
    if(r.cut||r.late){late=true;if(r.cut||signal.aborted){stop(turnedUp);return}}
    const h=r.value;
    if(signal.aborted){stop(h);return}
    if(r.late){tell(hush,s.id);await within(new Promise(()=>{}),readTime(got.line),signal)}
    else if(h?.done?.then){
      v.handle=h;
      // a voice that says how long it is may run past speakLimit, but not for ever
      const limit=h.duration>0?Math.min(Math.max(speakLimit,45000),h.duration*1000+3000):speakLimit;
      const end=await within(h.done,limit,signal);
      if(end.late){stop(h);tell(hush,s.id)}
    }else await within(new Promise(()=>{}),readTime(got.line),signal);
    if(voice===v)voice=null;
  }
  async function takeNotes(t,s,line){
    const persona=s.person.persona||s.person,who=player?.();
    let got=null;
    // the model is asked about a line of four words or more; the player's own words count with or without it
    if(notes&&t.run===run&&wordsOf(t.words).length>=4)
      got=(await within(Promise.resolve().then(()=>notes(notesRequest({persona,player:who,words:t.words,line}),{signal:t.notes.signal})),askLimit,t.notes.signal)).value??null;
    if(t.run!==run||t.notes.signal.aborted)got=null;
    const kept=applyNotes(memoryOf(s.id),got,{words:t.words,persona,player:who});
    // everyone who answered heard it too
    if(kept.remember)for(const o of t.plan)if(o!==s&&o.spoke)keepFact(memoryOf(o.id),kept.remember,who);
    if(got||kept.remember||kept.warmth)tell(onNotes,{id:s.id,...kept});
  }
  // what the player could say back to the first answer: never awaited, and nothing happens when there is none
  function followUps(t,first){
    if(!choices||t.followed||t.run!==run||!first||first.s.ac.signal.aborted)return;
    t.followed=first.s.id;
    const {s,line}=first,persona=s.person.persona||s.person,who=player?.(),signal=t.follow.signal;
    const said=arr(memoryOf(s.id).log).filter(h=>h?.who==='crawler').slice(-6).map(h=>h.text);
    void within(Promise.resolve().then(()=>choices(choicesRequest({persona,player:who,line,words:t.words}),{signal})),askLimit,signal).then(r=>{
      if(signal.aborted||t.run!==run)return;
      const got=r.value,list=cleanChoices(got?.text??got?.choices??got,{persona,player:who,line,said});
      if(list.length)tell(onChoices,{id:s.id,list});
    });
  }
  async function play(t){
    const mine=()=>t.run===run,plan=t.plan;
    let heard=null,first=null,ahead=null,noted=false;
    const note=()=>{if(first&&!noted){noted=true;void takeNotes(t,first.s,first.line)}};
    try{for(let i=0;i<plan.length&&mine();i++){
      const s=plan[i];if(s.ac.signal.aborted)continue;
      tell(onState,'thinking',s.id);
      // the line fetched ahead stands unless the one it answered was never said
      const got=await(ahead?.s===s&&ahead.heard===heard?ahead.got:fetchLine(t,s,heard));
      ahead=null;
      if(!mine())return;
      if(s.ac.signal.aborted||!got?.line)continue;
      s.spoke=true;turns.set(s.id,turnsOf(s.id,s.before)+1);noteTurn(memoryOf(s.id),'npc',got.line,now());memoryOf(s.id).ai=!!got.ai;lastWith={id:s.id,at:now()};
      tell(onState,'speaking',s.id);
      tell(onLine,{id:s.id,line:got.line,words:t.words,ai:got.ai,why:s.why,person:s.person});
      if(!mine())return;
      const spoken=say(t,s,got);
      first??={s,line:got.line};
      heard={name:clip(s.person.short||s.person.name,40),text:got.line};
      const next=plan.slice(i+1).find(x=>!x.ac.signal.aborted);
      if(next){
        ahead={s:next,heard,got:fetchLine(t,next,heard)};
        // the turn's lines are all fetched once the last one is
        if(!plan.slice(plan.indexOf(next)+1).some(x=>!x.ac.signal.aborted))void ahead.got.then(()=>followUps(t,first));
      }else{followUps(t,first);note()}
      await spoken;
      if(mine()&&lastWith?.id===s.id)lastWith={id:s.id,at:now()};
    }
    if(mine()){followUps(t,first);note();tell(onState,'idle',null)}
    }finally{
      // talked over: what was said to them is still theirs to remember
      if(!mine()){first??={s:plan[0],line:''};note()}
    }
  }
  return {
    hear(words,people){
      const said=cleanWords(words),at=now();
      const picks=planReplies({words:said,people,lastWith,now:at,rng});
      if(!picks.length)return {plan:[],done:Promise.resolve()};   // nobody heard: whatever is being said goes on
      drop();
      const plan=picks.map(({id,why})=>{
        const person=people.find(p=>p?.id===id),m=memoryOf(id),before=cleanMemory(m);
        noteTurn(m,'crawler',said,at);
        return {id,why,person,before,ac:new AbortController(),spoke:false};
      });
      const t=turn={run,words:said,at,plan,notes:new AbortController(),follow:new AbortController(),followed:null};
      const done=play(t).catch(e=>{console.warn(e);if(t.run===run){silence();tell(onState,'idle',null)}}).finally(()=>{if(turn===t)t.over=true});
      return {plan:plan.map(({id,why,person})=>({id,why,person})),done};
    },
    // someone walks off, or out of the scene: their line is dropped and the next one goes on
    leave(id){
      if(lastWith?.id===id)lastWith=null;
      if(turn?.followed===id)turn.follow.abort();
      for(const s of turn?.plan||[])if(s.id===id)s.ac.abort();
      if(voice?.id===id)silence();
    },
    cancel(){const was=turn&&!turn.over;drop();lastWith=null;if(was)tell(onState,'idle',null)},
    get speaking(){return voice?.id??null},
    get busy(){return !!turn&&!turn.over},
    get lastWith(){return lastWith?.id??null},
  };
}
