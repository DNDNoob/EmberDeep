// The AI's part in Ari's made things (docs/aritor-items.md): a name and a story for the finer ones, in place of the ready-made words, where the
// player's local AI answers. It is told what the thing is and does and may change neither; what comes back is checked here before anybody sees it,
// and a name is never changed once the player has seen the thing.
//   itemAsk(it) -> the ask for /forge      checkWords(answer,it) -> {name,about} or null      cleanMade(saved) -> {v,words,day,gone}
//   createWords({saved,ask,owned,save,tell,now}) -> {want(ids),seen(ids),recv(q),update(dt),state,busy}
import {madeOf,isMade,setWords,wordsOf,read,NAME_MAX,ABOUT_MAX} from './make.js';
import {FORMS} from './parts.js';
import {fair,BRIEF} from '../jobs/made.js';

export const MADE_KEY='ariMade';
const KEEP=400,A_DAY=14,GAP=6,REST=90;
const obj=v=>!!v&&typeof v==='object'&&!Array.isArray(v);
const str=(v,n)=>typeof v==='string'?v.replace(/[\u0000-\u001f\u007f<>{}[\]"“”*_#|\\]/g,' ').replace(/[’‘]/g,'\'').replace(/\s+/g,' ').trim().slice(0,n):'';
// numbers are the game's, and there are things no maker in Ari may promise
const NEVER=/\d|\bpower ?stones?\b|\bstones? of power\b|\b(?:kalon|tega|fraya|frayan?|gado|tomah|kagasti|vando|hosta)stones?\b|hoviler|gastil|arilon|ala.?os|damage|armor class|bonus|\bcurse|\blevel\b|\bgems?\b.*\bworth\b|\b(?:kill|blood|corpse|suicide|sex)\w*/i;
const NOUNS=new Set(Object.values(FORMS).map(f=>f.n.split(' ').pop()));
const DOES={STR:'makes the one who has it a little stronger',DEX:'makes them a little quicker',CON:'makes them hardier',INT:'sharpens their wits',CHA:'makes people warm to them'};
const RARE=['an everyday thing','a good piece','a rare piece','one of the finest of its kind','the only one of its kind'];

// what the thing does, in words with no numbers in them
export function doesWords(it){
  const out=[];
  for(const [k,v] of Object.entries(it.statModifiers||{}))if(v>0)out.push(DOES[k]);
  const a=it.armorData,w=it.weaponData;
  if(a?.reduction)out.push('takes the force out of a blow');
  if(a?.resist?.length)out.push('keeps off '+a.resist.map(t=>({Fire:'fire',Electric:'lightning',Poison:'poison',Spiritual:'whispers and dread'})[t]||t.toLowerCase()).join(' and '));
  if(w&&w.damageType!=='Basic')out.push({Fire:'burns what it strikes',Electric:'sparks when it strikes',Poison:'leaves a green sting',Spiritual:'chills whoever it strikes'}[w.damageType]||'');
  if(w?.hitDie)out.push('finds its mark easily');
  if(w&&(w.damageDice.length>1||w.damageDice[0].count>1))out.push('strikes harder than it looks');
  return out.filter(Boolean).join('; ')||'nothing special; it is what it is';
}
export function itemAsk(it){
  const q=read(it.id);if(!q)return null;
  return {task:'ariItem',brief:BRIEF,thing:'a'+(q.f.pl?' pair of ':/^[aeiou]/.test(q.m.n)?'n ':' ')+q.m.n+' '+q.f.n,rank:RARE[q.r],from:q.o.say[0],does:doesWords(it),
    state:{n:'new',u:'second-hand',d:'washed up on the shore of the lake',h:'new, and the owner made it themselves'}[q.state],story:it.description};
}
export function checkWords(a,it){
  const q=it&&read(it.id);if(!q||!obj(a))return null;
  let name=str(a.name,60).replace(/[.!?,;:]+$/,''),about=str(a.story??a.about,ABOUT_MAX+80);
  // a story that is too long ends with its last whole sentence
  if(about.length>ABOUT_MAX){about=about.slice(0,ABOUT_MAX);const end=Math.max(about.lastIndexOf('. '),about.lastIndexOf('! '),about.lastIndexOf('? '),/[.!?]$/.test(about)?about.length-1:-1);about=end>40?about.slice(0,end+1):''}
  if(!/^[\p{L}][\p{L}' ,-]{2,}$/u.test(name)||about.length<20)return null;
  if(!fair(name)||!fair(about)||NEVER.test(name)||NEVER.test(about))return null;
  // one must be able to tell what it is
  const noun=q.f.n.split(' ').pop();
  const last=name.toLowerCase().split(/[ -]/).pop();if(NOUNS.has(last)&&last!==noun&&!q.f.n.split(' ').includes(last))return null;   // (nor may it be called some other kind of thing)
  if(!name.toLowerCase().includes(noun)){const long=name+', '+(q.f.pl?'':/^[aeiou]/.test(q.f.n)?'an ':'a ')+q.f.n;if(long.length>NAME_MAX)return null;name=long}
  if(name.length>NAME_MAX)return null;
  return {name:name.charAt(0).toUpperCase()+name.slice(1),about:/[.!?]$/.test(about)?about:about+'.'};
}

// what is kept: words for the things that are carried, the market day, and what has been bought or picked up on it. A save is untrusted
export function cleanMade(s){
  const out={v:1,words:{},day:null,gone:[]};if(!obj(s)||s.v!==1)return out;
  if(obj(s.words))for(const [id,w] of Object.entries(s.words).slice(-KEEP)){const it=isMade(id)&&madeOf(id),c=it&&checkWords(w,it);if(c)out.words[id]=c}
  if(Number.isInteger(s.day))out.day=s.day;
  if(Array.isArray(s.gone))out.gone=[...new Set(s.gone.filter(k=>typeof k==='string'&&k.length<48))].slice(-300);
  return out;
}

// somewhere else that only wants to know what the crawler's things are called (the desert market)
export const readWords=load=>{try{setWords(cleanMade(load(MADE_KEY)).words)}catch(e){console.warn('The names of made things could not be read:',e?.message||e)}};

export function createWords({state,ask=null,owned=()=>[],save=()=>{},tell=()=>{}}){
  const queue=[],asked=new Set(),shown=new Set();let busy=false,wait=2,left=A_DAY,failed=0,gone=false;
  setWords(state.words);
  // words are kept for what is carried
  function persist(){const mine=new Set(owned()),w={};for(const id of [...mine].slice(-KEEP)){const q=isMade(id)&&wordsOf(id);if(q)w[id]=q}state.words=w;save(state)}
  const give=(id,w)=>{setWords({[id]:w});if(owned().includes(id))persist()};
  async function next(id){
    busy=true;
    let a=null;try{a=await ask(itemAsk(madeOf(id)))}catch{}
    busy=false;if(gone)return;
    const it=madeOf(id),w=a&&it?checkWords(a,it):null;
    // (no answer at all, twice: the AI is off, so it is left alone for a good while)
    wait=GAP;if(a)failed=0;else if(++failed>1)wait=REST;
    if(!w||shown.has(id)||wordsOf(id))return;
    give(id,w);tell({id,...w});
  }
  return {
    // these are near enough to be looked at soon: the finer ones first in the queue
    want(ids){for(const id of ids){const it=ask&&madeOf(id);if(it&&it.rarity!=='Common'&&!asked.has(id)&&!shown.has(id)&&!wordsOf(id)){asked.add(id);queue.push(id)}}},
    // these have been looked at: their names stand
    seen(ids){for(const id of ids)shown.add(id)},
    // a friend's AI has named one first
    recv(q){const it=isMade(q?.id)?madeOf(q.id):null,w=it&&!shown.has(q.id)&&!wordsOf(q.id)?checkWords(q,it):null;if(w){asked.add(q.id);give(q.id,w)}return !!w},
    newDay(){left=A_DAY;queue.length=0},
    update(dt){if(!ask||busy||(wait-=dt)>0||left<=0)return;let id;while((id=queue.shift())&&(shown.has(id)||wordsOf(id)));if(id){left--;next(id)}},
    persist,get busy(){return busy},get waiting(){return queue.length},
    dispose(){gone=true},
  };
}
