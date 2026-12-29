// Who the crawler is in Ari (docs/aritor.md "Who the crawler is"): the saved identity, its five questions, the limits on what may be
// claimed, and the filling in of a name, a short history, a few ties and a secret, by the AI helper where it answers and from the ready
// lines of ./cultures.js where it does not. Stats and gear are no part of it. Pure: no THREE, no page; node can live it.
//
//   SELF_KEY, QUESTIONS [{key,label,question,max}]
//   newSelf(rng) surprise(rng)                        a draft (made:false); surprise is a random one
//   setPeople(self,id) cycleAnswer(self,key,dir)      change a draft in place and return it
//   setSex(self,sex,kept)                             'm' or 'f'; kept: a look shaped for that figure before. Coloring, age, dyes and
//                                                     height come along; an untyped name and what was told go
//   writeAnswer(self,key,text) writeName(self,text)   '' when taken, else a short in-world refusal
//   presetsFor(self,key) -> the ready answers         refusal(text) -> the refusal a claim earns, or ''
//   fillIn(self,{ask,rng,timeout}) -> Promise<self>   never rejects; ask(q) is the /forge call and may be null, slow or nonsense
//   ready(self)                                       it has all it needs to be made (all answers, a name and a history)
//   selfLine(self,max)                                one line for the AI and for gossip; never the secret
//   selfWhat(self,max)                                their people and work, "a Koshan dock hand", for the talk AI; '' for nobody
//   cleanSelf(v,{made=true}) -> a safe copy of anything a save holds, or null (made:false takes a half-built draft too)
// `sex` ('m'|'f') decides which figures, hair and first names are offered (./look.js, ./cultures.js).
// Besides the shared fields a self keeps `seed` (its own starting look), `own` (the name was typed, so nothing replaces it) and, once they have
// bought clothes, `wardrobe` (./wardrobe.js).
// Changing the people or an answer empties history, ties and secret until it is filled in again.
import {CULTURES,BACKGROUNDS,CAST_NAMES,GOD_NAMES,NAME_BANS,cultureOf,firstNames} from './cultures.js';
import {cleanLook,defaultLook,femaleBody,sexOf} from './look.js';
import {cleanWardrobe} from './wardrobe.js';
import {readFace,faceCode} from '../../player-face.js';
import {hashStr,mulberry32} from '../../lib/rng.js';

export const SELF_KEY='ariCrawler';
const q=(key,label,question)=>({key,label,question,max:120});
export const QUESTIONS=[q('home','Home','Where did you grow up?'),q('work','Before','What did you do before?'),q('family','Family','Who is your family?'),
  q('why','Why Aritor','Why did you come to Aritor?'),q('want','Hopes','What do you want here?')];
const NAME_MAX=32,HISTORY_MAX=500,SECRET_MAX=200,TIES=3,WHO_MAX=60,NOTE_MAX=120,ASK_MS=27000;

const obj=v=>!!v&&typeof v==='object'&&!Array.isArray(v);
const own=(o,k)=>obj(o)&&Object.prototype.hasOwnProperty.call(o,k)?o[k]:undefined;
const str=(v,n)=>typeof v==='string'?v.replace(/[\u0000-\u001f\u007f-\u009f\u2028\u2029<>]/g,' ').replace(/\s+/g,' ').trim().slice(0,n).trim():'';
const pick=(rng,list)=>list[Math.min(list.length-1,Math.max(0,Math.floor(rng()*list.length)))];

/* ---------- the limits: nobody is royalty, one of the Arilon or one of the book's cast ---------- */
const ROYAL_NO='Nobody in Ari would believe you are royalty. Tell it smaller.';
const ARILON_NO='The Stoneheart are not a thing a person can claim. Tell it smaller.';
const CAST_NO='That life belongs to somebody else. Tell your own.';
// a title, but not somebody's ("the king's kitchen" is honest work)
const T='(?:king|queen|prince|princess|emperor|empress|royal highness|royal majesty)s?(?![\\w\'-])';
const A='(?:(?:a|an|the|our|their|some) )?(?:(?:lost|exiled|secret|true|rightful|real|crown|young|old|little|late|former|runaway|hidden|next|future|last) )*';
const KIN='(?:son|daughter|child|children|cousin|brother|sister|sibling|twin|niece|nephew|grandson|granddaughter|grandchild|wife|husband|consort|bastard|descendant|mother|father|parents?|aunt|uncle|family|ward)s?';
const CAST=CAST_NAMES.join('|'),HIGH=[...CAST_NAMES,...GOD_NAMES].join('|'),BOND='(?:'+KIN+'|friends?|students?|apprentices?|teachers?|masters?)';
const re=s=>new RegExp(s);
const ROYAL=[
  re('\\b(?:i am|i\'m|im|i was|am|is|was|born|be|become|becoming|as) (?:(?:secretly|really|truly|actually|once|now|born|to be) )*'+A+T),
  re('^(?:(?:a|an|the) )?(?:(?:lost|exiled|secret|true|rightful|crown|young|little|former|runaway|hidden) )*(?:'+T+'|royalty\\b)'),
  re('\\b'+KIN+' (?:of|to|is|are|was|were) '+A+T),re('\\b'+KIN+',? (?:a|an|the) (?:\\w+ )?'+T),
  re(T+'[^.!?]{0,20}\\b(?:is|was) (?:(?:really|secretly) )?my '+KIN),re('\\b(?:adopted|raised|fathered) by '+A+T),
  /\broyal (?:blood|birth|descent|lineage)\b|\bborn (?:into|to) (?:the |a )?royal|\b(?:i am|i'm|i was) (?:a |of the )?(?:royalty\b|royal\b(?! (?:guard|cook|gardener|messenger|servant)))/,
  /\b(?:child|son|daughter|member|cousin|niece|nephew|heir) (?:of|in) (?:the |a )?royal (?:family|house|line)\b/,
  /\bheir(?:ess)? (?:to|of) (?:the |a |my )?(?:\w+ )?(?:throne|crown|empire|kingdom)\b|\b(?:claim|take|reclaim|inherit|seize|sit on|win back) (?:the |my |a )(?:throne|crown)\b|\b(?:be|get|was) crowned\b/,
];
const ARILON=/\barilons?\b|\bstone[- ]?hearts?\b/;
const CLAIM=[
  re('^(?:i am |i\'m )?(?:the )?(?:'+CAST+')\\b(?!\')'),re('\\b(?:i am|i\'m|im|i was|my name is|they call me|known as|really|secretly) (?:the )?(?:'+HIGH+')\\b(?!\')'),
  re('\\b'+BOND+' (?:of|to) (?:'+HIGH+')\\b(?!\')'),re('\\bmy '+BOND+',? (?:is |was )?(?:'+HIGH+')\\b(?!\')'),re('\\b(?:'+CAST+')\\b(?!\')[^.!?]{0,20}\\b(?:is|was) my\\b'),
];
const plain=s=>String(s).toLowerCase().replace(/[\u2018\u2019]/g,'\'').replace(/\s+/g,' ').trim();
export function refusal(text){
  const t=plain(text);
  return ARILON.test(t)?ARILON_NO:ROYAL.some(r=>r.test(t))?ROYAL_NO:CLAIM.some(r=>r.test(t))?CAST_NO:'';
}
// what the game makes up is held tighter: none of the cast at all, nothing about the night sky or wet weather, no markup or addresses
const NEVER=re('\\b(?:'+CAST+')\\b|\\b(?:stars?|starlight|starry|rain\\w*)\\b|[<>{}]|https?:|www\\.');
const fair=t=>!!t&&!NEVER.test(plain(t))&&!refusal(t);

const NAME_FORM=/^\p{L}[\p{L}\p{M}' .\-]*$/u;
const words=name=>plain(name).split(/[^\p{L}\p{M}']+/u).filter(Boolean);
// a name somebody typed: any but a title or one of the people of the book
function nameRefusal(t){
  if(!t)return 'A name, even a short one.';
  if(!NAME_FORM.test(t))return 'A name is made of letters.';
  const w=words(t);
  if(ARILON.test(plain(t)))return ARILON_NO;
  if(w.some(x=>/^(?:king|queen|prince|princess|emperor|empress|royal|highness|majesty)$/.test(x)))return ROYAL_NO;
  return w.some(x=>CAST_NAMES.includes(x)||GOD_NAMES.includes(x))?CAST_NO:'';
}
// a name the game gives, to the crawler or to somebody tied to them
const madeName=v=>{const t=str(v,NAME_MAX+1);return t.length<=NAME_MAX&&!nameRefusal(t)&&fair(t)&&!words(t).some(w=>NAME_BANS.includes(w))?t:''};

/* ---------- the answers ---------- */
export function presetsFor(self,key){
  const c=cultureOf(self?.people)||CULTURES[0];
  if(key!=='work')return (c.defaults[key]||[]).slice();
  return [...c.work.map(id=>BACKGROUNDS.find(b=>b.id===id)),...BACKGROUNDS.filter(b=>!c.work.includes(b.id))].map(b=>b.label);
}
const isPreset=(self,key)=>presetsFor(self,key).includes(self.answers[key]);
// the work a written answer sounds most like
const SOUNDS={dock:/dock|harbor|porter|load/,farm:/farm|field|grain|plow/,herd:/herd|shepherd|goat|codov|cattle|bruskav/,hunt:/hunt|trap|track/,clerk:/clerk|scribe|ledger|copy|account/,
  student:/student|stud(?:y|ied)|scholar|school|college|learn/,cook:/cook|bak|kitchen|tavern|inn\b/,weave:/weav|sew|dye|tailor|cloth|spin/,smith:/smith|forge|metal|anvil/,
  sail:/sail|boat|ship|ferry|fish|row/,guard:/guard|soldier|watch|fight|sword/,tale:/tale|sing|bard|play|music|danc/,trade:/trade|sell|peddl|merchant|shop|stall/,heal:/heal|herb|medic|nurse|doctor/};
function background(self){
  const work=plain(self.answers.work),c=cultureOf(self.people);
  return BACKGROUNDS.find(b=>b.label===work)||BACKGROUNDS.find(b=>SOUNDS[b.id].test(work))||BACKGROUNDS.find(b=>b.id===c.work[0]);
}
function derive(self){self.language=cultureOf(self.people).language;self.skill=background(self).skill;return self}
function unfill(self){self.history='';self.ties=[];self.secret='';self.by='lines'}

const look=(people,seed,sex)=>defaultLook(people,(seed^hashStr(people))>>>0,sex);
export function newSelf(rng=Math.random){
  const c=CULTURES[0],seed=Math.floor(rng()*1e9),self={v:1,made:false,at:0,seed,name:'',own:false,people:c.id,sex:'',answers:{},language:'',skill:'',history:'',ties:[],secret:'',by:'lines',look:look(c.id,seed)};
  self.sex=sexOf(self.look.body);self.look=look(c.id,seed,self.sex);   // dealt again, now as theirs
  for(const {key} of QUESTIONS)self.answers[key]=presetsFor(self,key)[0];
  return derive(self);
}
export function surprise(rng=Math.random,sex){
  const self=newSelf(rng),c=pick(rng,CULTURES);
  self.people=c.id;self.sex=sex||sexOf(look(c.id,self.seed).body);self.look=look(c.id,self.seed,self.sex);
  for(const {key} of QUESTIONS){const list=presetsFor(self,key);self.answers[key]=pick(rng,key==='work'?list.slice(0,c.work.length):list)}
  return derive(self);
}
export function setPeople(self,id){
  if(!cultureOf(id)||id===self.people)return self;
  // ready answers left as they came move to the new people's; written ones stay
  const at=QUESTIONS.map(({key})=>[key,presetsFor(self,key).indexOf(self.answers[key])]);
  self.people=id;
  for(const [key,i] of at)if(i>=0)self.answers[key]=presetsFor(self,key)[i];
  self.look=look(id,self.seed|0,self.sex);if(!self.own)self.name='';unfill(self);
  return derive(self);
}
export function setSex(self,sex,kept=null){
  if((sex!=='m'&&sex!=='f')||sex===self.sex)return self;
  const was=self.look,from=readFace(was.face);self.sex=sex;
  const next=kept||look(self.people,self.seed|0,sex),face=readFace(next.face);
  for(const k of ['skin','freckles','eyeColor','hairColor','age'])face[k]=from[k];
  // a newly dealt woman's figure follows the age that came along
  const body=sex==='f'&&!kept?femaleBody(face.age):next.body;
  self.look={...next,body,face:faceCode(face),cloth:was.cloth,second:was.second,over:was.over,height:was.height};
  if(!self.own)self.name='';unfill(self);
  return derive(self);
}
export function cycleAnswer(self,key,dir=1){
  if(!QUESTIONS.some(x=>x.key===key))return self;
  const list=presetsFor(self,key),i=list.indexOf(self.answers[key]),d=dir<0?-1:1;
  self.answers[key]=list[i<0?(d>0?0:list.length-1):(i+d+list.length)%list.length];unfill(self);
  return derive(self);
}
export function writeAnswer(self,key,text){
  if(!QUESTIONS.some(x=>x.key===key))return 'There is no such question.';
  const t=str(text,120);
  if(!t)return 'Say something, even a few words.';
  const no=refusal(t);if(no)return no;
  if(t!==self.answers[key]){self.answers[key]=t;unfill(self);derive(self)}
  return '';
}
// a new name takes the old one's place in what was already told
function rename(self,name){
  const was=self.name;self.name=name;
  if(!was||was===name)return;
  const pairs=[[was,name],[was.split(' ')[0],name.split(' ')[0]]];
  const swap=s=>pairs.reduce((t,[a,b])=>t.replace(new RegExp('(?<![\\p{L}])'+a.replace(/[.*+?^${}()|[\]\\]/g,'\\$&')+'(?![\\p{L}])','gu'),()=>b),s);
  self.history=swap(self.history).slice(0,HISTORY_MAX);self.secret=swap(self.secret).slice(0,SECRET_MAX);
}
export function writeName(self,text){
  const t=str(text,200);
  if(t.length>NAME_MAX)return 'Shorter, please: '+NAME_MAX+' letters at most.';
  const no=nameRefusal(t);if(no)return no;
  rename(self,t);self.own=true;
  return '';
}
export const ready=self=>!!(cultureOf(self?.people)&&self.name&&self.history&&QUESTIONS.every(x=>self.answers?.[x.key]));

/* ---------- one line about them ---------- */
const article=w=>/^[AEIOU]/i.test(w)?'an':'a';
export function selfLine(self,max=240){
  const c=cultureOf(self?.people);if(!c)return '';
  const {home,work,want}=self.answers||{},ready_=k=>presetsFor(self,k).includes(self.answers?.[k]);
  const head=(self.name||'Somebody')+', '+article(c.name)+' '+c.name+(ready_('work')?' '+work.replace(/^an? /,''):'');
  const from=home?ready_('home')?' who grew up '+home:', who says of home "'+home+'"':'';
  const to=want?ready_('want')?', here '+want:', who says they want "'+want+'"':'';
  return [head+from+to,head+to,head+from,head].find(s=>s.length<=max)||head.slice(0,max);
}

// people and work for open talk (/talk clips it at 60): written work, or one too long, is only a visitor
export function selfWhat(self,max=48){
  const c=cultureOf(self?.people);if(!c)return '';
  const head=article(c.name)+' '+c.name+' ',work=self.answers?.work,s=presetsFor(self,'work').includes(work)?head+work.replace(/^an? /,''):'';
  return s&&s.length<=max?s:head+'visitor';
}

/* ---------- filling in ---------- */
// the ready lines: a name in the people's style, three sentences from the answers, two ties and a secret
function lines(self,rng){
  // (the crawler's own first name is one for their sex; the people they know may be anybody)
  const c=cultureOf(self.people),a=self.answers,anyName=(not,first=c.names.first)=>{
    for(let i=0;i<60;i++){const n=madeName(pick(rng,first)+' '+pick(rng,c.names.last));if(n&&n.split(' ')[0]!==not)return n}
    return c.names.first.find(f=>f!==not)+' '+c.names.last[0];
  };
  const name=self.name||anyName('',firstNames(c,self.sex)),F=name.split(' ')[0];
  const history=[isPreset(self,'home')?F+' grew up '+a.home+'.':'Of home, '+F+' says: "'+a.home+'".',
    isPreset(self,'work')?'Before Aritor, '+F+' was '+a.work+'.':'Of the old work, '+F+' says: "'+a.work+'".',
    isPreset(self,'why')?F+' came to the city '+a.why+'.':'Asked why Aritor, '+F+' says: "'+a.why+'".'].join(' ').slice(0,HISTORY_MAX);
  const ties=[pick(rng,c.ties),background(self).contact].map(t=>({name:anyName(F),who:t.who,note:t.note}));
  if(ties[1].name===ties[0].name){const last=ties[1].name.split(' ')[1];ties[1].name=c.names.first.find(f=>f!==F&&!ties[0].name.startsWith(f+' '))+' '+last}
  return {name,history,ties,secret:pick(rng,c.secrets)};
}
// what the AI helper is asked: the task `ariSelf` of src/ai/forge-tasks.json
export function selfAsk(self){
  const c=cultureOf(self.people),a=self.answers;
  return {task:'ariSelf',people:c.name,about:c.blurb,sex:self.sex==='f'?'a woman':'a man',names:firstNames(c,self.sex).slice(0,6).join(', ')+'; family names like '+c.names.last.slice(0,4).join(', '),
    name:self.own?self.name:'',...Object.fromEntries(QUESTIONS.map(x=>[x.key,a[x.key].replace(/"/g,"'")]))};   // quoted as data in the prompt
}
const within=(p,ms)=>new Promise(done=>{const t=setTimeout(()=>done(null),ms);Promise.resolve(p).then(v=>{clearTimeout(t);done(v)},()=>{clearTimeout(t);done(null)})});
// (markup is refused whole, before str would strip its brackets)
const told=(v,max,min=1)=>{const t=str(v,max+1);return !/[<>{}]/.test(v)&&t.length>=min&&t.length<=max&&fair(t)?t:''};
export async function fillIn(self,{ask=null,rng=Math.random,timeout=ASK_MS}={}){
  try{
    const asked=()=>JSON.stringify([self.people,self.sex,self.answers]),before=asked();
    let got=null;
    if(ask){try{got=await within(ask(selfAsk(self)),timeout)}catch{got=null}}
    if(!obj(got)||asked()!==before)got={};
    let ai=false;
    const name=self.own&&self.name?self.name:madeName(own(got,'name'));
    if(!self.own){self.name=name;ai=!!name}
    const ready_=lines(self,rng);self.name=ready_.name;
    // a history has to be about this person by their own first name
    const history=told(own(got,'history'),HISTORY_MAX,30),mine=history&&history.includes(self.name.split(' ')[0])?history:'';
    const list=own(got,'ties'),ties=(Array.isArray(list)?list:[]).map(t=>({name:madeName(own(t,'name')),who:told(own(t,'who'),WHO_MAX),note:told(own(t,'note'),NOTE_MAX)}))
      .filter((t,i,all)=>t.name&&t.who&&t.note&&t.name!==self.name&&all.findIndex(o=>o.name===t.name)===i).slice(0,TIES);
    const secret=told(own(got,'secret'),SECRET_MAX,10);
    self.history=mine||ready_.history;self.ties=ties.length?ties:ready_.ties;self.secret=secret||ready_.secret;
    self.by=ai||mine||ties.length||secret?'ai':'lines';
    derive(self);
  }catch(e){console.warn('aritor self:',e)}
  return self;
}

/* ---------- the saved copy ---------- */
export function cleanSelf(v,{made=true}={}){
  if(own(v,'v')!==1)return null;
  const people=own(v,'people'),c=cultureOf(people);
  if(!c||(made&&own(v,'made')!==true))return null;
  const sound=(s,n)=>{const t=str(s,n);return t&&!refusal(t)?t:''};
  const seed=Number.isFinite(own(v,'seed'))?Math.floor(Math.abs(v.seed))%1e9:0,at=Number.isFinite(own(v,'at'))?Math.max(0,Math.floor(v.at)):0;
  const self={v:1,made:own(v,'made')===true,at,seed,name:'',own:false,people,sex:'',answers:{},language:'',skill:'',history:'',ties:[],secret:'',by:own(v,'by')==='ai'?'ai':'lines',look:null};
  // a save from before the choice takes the sex of its figure, and a crawler already made then stays exactly as they were
  const given=own(v,'sex'),told_=given==='m'||given==='f';
  self.sex=told_?given:sexOf(cleanLook(own(v,'look'),people).body);
  self.look=cleanLook(own(v,'look'),people,told_||!self.made?self.sex:undefined);
  const wardrobe=cleanWardrobe(own(v,'wardrobe'));if(wardrobe)self.wardrobe=wardrobe;
  for(const {key} of QUESTIONS)self.answers[key]=sound(own(own(v,'answers'),key),120)||presetsFor(self,key)[0];
  const name=str(own(v,'name'),200);
  self.name=name.length<=NAME_MAX&&!nameRefusal(name)?name:'';
  if(made&&!self.name)return null;
  self.own=!!self.name&&own(v,'own')===true;
  self.history=sound(own(v,'history'),HISTORY_MAX);self.secret=sound(own(v,'secret'),SECRET_MAX);
  const ties=own(v,'ties');
  self.ties=(Array.isArray(ties)?ties:[]).map(t=>({name:sound(own(t,'name'),NAME_MAX),who:sound(own(t,'who'),WHO_MAX),note:sound(own(t,'note'),NOTE_MAX)})).filter(t=>t.name).slice(0,TIES);
  if(made&&(!self.history||!self.secret)){
    const spare=lines(self,mulberry32(hashStr(self.people+self.name)));
    self.history||=spare.history;self.secret||=spare.secret;
  }
  return derive(self);
}
