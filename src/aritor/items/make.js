// Ari's made things (docs/aritor-items.md): weapons, armor, clothing, rings, lamps, charms and keepsakes without end, put together from parts.js.
// A thing IS its id: 'ari1-' + shape + stuff + mark + mark (two letters each) + rarity + state + origin + '-' + a seed. madeOf(id) works the
// whole item out from that, the same way everywhere, so nothing about it can be lost from a save, and the desert market, the arena and a
// friend's game all know it (market-library.js itemOf asks here last). The game sets every number; the AI may only give a thing a name and a
// story of its own (words.js), which are kept beside it and are no part of what it does.
// Pure: no page, no THREE, no clock.
//   roll(rng,{trade,kind,forms,rarity,state,origin}) -> id          madeOf(id) -> the item (market shape) or null, cached
//   craftOne(rng,{form,stuff,rarity,want}) -> the id of a thing the crawler makes themselves (../craft/), state 'h'; wants(form,stuff,rarity) -> what it can be made good at
//   isMade(id)   read(id) -> its parts or null   priceOf(it), sellPrice(it) -> setil   setWords(map)   wordsOf(id)
//   the item: {id,name,rarity,lootTier:'none',equipSlot,description,tags,kind,trades,value,made:true,look?,weaponData?,armorData?,statModifiers?}
import {FORMS,STUFF,MARKS,NO_MARK,ORIGINS,RARITIES,PLAIN,DYES,QUIRKS,STATES,NAMED,TALES,OWN} from './parts.js';
import {hashStr,mulberry32} from '../../lib/rng.js';

const own=(o,k)=>typeof k==='string'&&Object.prototype.hasOwnProperty.call(o,k);
const cap=s=>s.charAt(0).toUpperCase()+s.slice(1);
const pick=(R,l)=>l[Math.floor(R()*l.length)];
export const NAME_MAX=40,ABOUT_MAX=240;

/* ---------- how strong a thing may be ---------- */
// the stats a slot can carry: each one on three slots of the eight, so that no crawler can pile everything on one of them
export const STATS_AT={weapon:['STR','DEX'],head:['INT','CON'],chest:['CON','CHA'],legs:['STR','CON'],feet:['DEX'],leftHand:['STR'],rightHand:['INT','CHA'],ringFinger:['DEX','INT','CHA']};
// the most armor a slot gives, in all
export const ARMOR_AT={head:2,chest:3,legs:1,feet:1,leftHand:2};
const MOST={stat:2,ar:1,red:1,resist:1,hit:2,dice:2,type:1};
const FOR={hit:['weapon'],dice:['weapon'],type:['weapon'],ar:['head','chest','leftHand','legs','feet'],red:['chest','leftHand'],resist:['head','chest','leftHand']};
// Points by rarity. A plain weapon or piece of armor does its own thing for nothing; a plain ring or coat has one stat, which counts.
const POINTS=[0,1,2,3,4],WORN=[1,2,2,3,4];
const PRICE=[1,1.35,2.4,5,10];
const FINE=[0,12,55,170,400];   // what being fine is worth by itself, so that a splendid belt does not go for the price of a plain helmet

// may this shape be made of this stuff, at this rarity
export function fits(form,stuff,r){
  const f=FORMS[form],m=STUFF[stuff];
  return !!f&&!!m&&f.g.includes(m.g)&&r>=m.min&&r>=f.cost+(gives(f,m)?1:0)&&!(m.not||'').split(' ').includes(form)&&(!m.only||m.only.split(' ').includes(f.k))&&(!m.for||m.for.split(' ').includes(form));
}
// (tomatite takes the force out of a blow only where there is enough of it: on the chest and on a shield)
const gives=(f,m)=>m.by?m.by[f.s]||null:m.gives&&(!m.on||m.on.split(' ').includes(f.s))?m.gives:null;
// what a stuff does for nothing, on this slot: from Uncommon on. A mark of the same kind is not put on as well (one resistance, one edge).
// A stat of its own goes to no more than the cap, so shares() turns away marks that would leave it nothing to add
const free=(f,m,r)=>r>0&&m.free?.[f.s]||null;
// what is left for the marks to do
const spare=(f,m,r)=>!f.s?0:(f.st?WORN[r]:POINTS[r])-f.cost-(gives(f,m)?1:0);
export function marksFor(form,stuff){
  const f=FORMS[form],m=STUFF[stuff],[have,which]=gives(f,m)||[],[own_]=m.free?.[f.s]||[];
  if(!f.s)return [];
  return Object.keys(MARKS).filter(k=>{
    const {fx:[t,v],g}=MARKS[k];
    if(g&&!g.split(' ').includes(m.g)||t===have&&(t!=='stat'||v===which)||t===own_&&t!=='stat')return false;
    return t==='stat'?STATS_AT[f.s].includes(v):FOR[t].includes(f.s)&&(t!=='ar'||(f.ar||0)<ARMOR_AT[f.s]);
  });
}
// how many points each of the two marks takes: null when they cannot take what there is
function shares(f,m,r,a,b){
  const n=spare(f,m,r);
  if(n<=0)return a||b?null:[0,0,!!f.st];
  // a plain ring or coat, and one with an odd point over, keeps the stat it would have had anyway
  const same=[a,b].some(k=>k&&MARKS[k].fx[1]===f.st),plain=!!f.st&&(n%2===1||r===1)&&!same,left=n-(plain?1:0);
  if(f.st&&r===1&&same)return null;   // (two of one stat is a rare thing)
  if(!left)return a||b?null:[0,0,plain];
  if(!a)return null;
  const pa=Math.min(MOST[MARKS[a].fx[0]],left-(b?1:0)),pb=b?Math.min(MOST[MARKS[b].fx[0]],left-pa):0;
  if(!(pa>0&&pa+pb===left&&(!b||pb>0)))return null;
  // (a head or a hand carries two stats only, and the finest of all fill both)
  const h=free(f,m,r);
  if(h?.[0]==='stat'&&(r<4||STATS_AT[f.s].length>2)&&[[a,pa],[b,pb],[null,+plain]].reduce((t,[k,p])=>t+((k?MARKS[k].fx[1]:f.st)===h[1]?p:0),0)>1)return null;
  return [pa,pb,plain];
}

/* ---------- an id, and what it stands for ---------- */
const ID=/^ari1-([a-z]{2})([a-z]{2})([a-z]{2})([a-z]{2})([0-4])([nudh])([a-z]{2})-([0-9a-z]{1,4})$/;
export const isMade=id=>typeof id==='string'&&ID.test(id);
// an id that could never have been made is nothing: a save is not to be trusted
export function read(id){
  const q=typeof id==='string'&&ID.exec(id);if(!q)return null;
  const [,form,stuff,a,b,rs,state,origin,seed]=q,r=+rs;
  if(!own(FORMS,form)||!own(STUFF,stuff)||!own(ORIGINS,origin)||!fits(form,stuff,r))return null;
  const ok=marksFor(form,stuff),x=a===NO_MARK?null:a,y=b===NO_MARK?null:b;
  if(x&&!ok.includes(x)||y&&(!x||!ok.includes(y)||String(MARKS[x].fx)===String(MARKS[y].fx)||MARKS[x].fx[0]!=='stat'&&MARKS[x].fx[0]===MARKS[y].fx[0]))return null;
  const o=ORIGINS[origin],f=FORMS[form],m=STUFF[stuff];
  if(o.k&&!o.k.includes(m.g)||(state==='h')!==!!o.own||o.own&&!f.s)return null;
  const s=shares(f,m,r,x,y);if(!s)return null;
  return {form,stuff,a:x,b:y,r,state,origin,seed,f,m,o,marks:[[x,s[0]],[y,s[1]]].filter(q=>q[0]&&q[1]),plain:s[2]};
}
const make=(form,stuff,a,b,r,state,origin,seed)=>'ari1-'+form+stuff+(a||NO_MARK)+(b||NO_MARK)+r+state+origin+'-'+seed;

/* ---------- rolling one ---------- */
export const TRADES=[...new Set(Object.values(FORMS).flatMap(f=>f.t)),'secondhand'].filter((t,i,l)=>l.indexOf(t)===i);
// trade: only what that keeper deals in ('secondhand' sells anything). kind: only that kind. forms: only these shapes
// ari: of one of Ari's own metals for certain, where the shape can be
export const ARI=[0,0.5,0.7,0.8,0.8];   // how often a weapon or a piece of armor of each rarity is of one
export function roll(R,{trade='',kind='',forms=null,rarity=0,state='',origin='',ari=false}={}){
  const list=(forms||Object.keys(FORMS)).filter(k=>{const f=FORMS[k];return f&&(!trade||trade==='secondhand'||f.t.includes(trade))&&(!kind||f.k===kind)});
  if(!list.length)return null;
  let r=Math.max(0,Math.min(4,Math.floor(rarity)));
  for(let n=0;n<60;n++){
    if(n===30)r=Math.max(0,r-1);if(n===45)r=0;   // (a shape that cannot be had so fine is had plainer)
    const form=pick(R,list),f=FORMS[form],can=Object.keys(STUFF).filter(k=>!STUFF[k].kept&&fits(form,k,r)),theirs=can.filter(k=>STUFF[k].ari),rest=can.filter(k=>!STUFF[k].ari);
    if(!can.length||ari&&!theirs.length&&n<30)continue;
    const metal=theirs.length>0&&(ari||!rest.length||R()<ARI[r]),stuffs=metal?theirs:rest;
    // the better the thing, the likelier it is to be of something better
    const stuff=[0,1].map(()=>pick(R,stuffs)).sort((x,y)=>r>1&&!metal?STUFF[y].min-STUFF[x].min:0)[0],m=STUFF[stuff];
    const from=origin?[origin]:Object.keys(ORIGINS).filter(k=>!ORIGINS[k].own&&(!ORIGINS[k].k||ORIGINS[k].k.includes(m.g)));
    const o=pick(R,from),marks=marksFor(form,stuff),left=spare(f,m,r);
    const s=state||(trade==='secondhand'?'u':'n'),seed=Math.floor(R()*46656).toString(36);
    for(let i=0;i<8;i++){
      const a=left>0&&(marks.length&&!(f.st&&left===1))?pick(R,marks):null,b=a&&left>1&&(left>2||R()<0.5)?pick(R,marks):null;
      const id=make(form,stuff,a,b,r,s,o,seed);
      if(read(id))return id;
    }
  }
  return null;
}

/* ---------- the crawler's own work ---------- */
// what a mark does, in one word ('stat:STR', 'hit', 'type:Fire'); the blessed ones are a priest's to give
export const doing=k=>MARKS[k].fx.join(':');
const mine=(form,stuff)=>marksFor(form,stuff).filter(k=>MARKS[k].tag!=='blessed');
const OWN_ORIGIN=Object.keys(ORIGINS).find(k=>ORIGINS[k].own);
// one of these with that rarity, good at `want` where it can be ('' or something it cannot be: whatever comes of it), or null when it cannot be made
// (a shape that a metal does nothing for, or a plainer thing than it can show its nature in, is still made of it: as it was before it had one)
const older=k=>Object.keys(STUFF).find(o=>STUFF[o].kept===k);
export function craftOne(R,{form,stuff,rarity=0,want=''}){
  if(!fits(form,stuff,rarity)&&older(stuff))stuff=older(stuff);
  if(!fits(form,stuff,rarity)||!FORMS[form].s)return null;
  const mix=l=>l.map(k=>[R(),k]).sort((a,b)=>a[0]-b[0]).map(q=>q[1]),all=mix(mine(form,stuff)),first=all.filter(k=>doing(k)===want),seed=Math.floor(R()*46656).toString(36),alone=R()<0.5;
  const tried=(a,b)=>{const id=make(form,stuff,a,b,rarity,'h',OWN_ORIGIN,seed);return read(id)?id:null};
  const second=a=>!a?[null]:alone?[null,...all]:[...all,null];
  for(const list of [first,null,[null],all]){
    // (what is wanted may have to be the lesser of the two marks, beside a stuff that already does a little of it)
    if(!list){for(const a of all)for(const b of first){const id=tried(a,b);if(id)return id}continue}
    for(const a of list)for(const b of second(a)){const id=tried(a,b);if(id)return id}
  }
  return null;
}
// whether there is such a thing at all (a small shield has no use for four points)
const can=new Map();
export function craftable(form,stuff,rarity){const k=form+stuff+rarity;if(!can.has(k))can.set(k,own(FORMS,form)&&own(STUFF,stuff)&&!!craftOne(()=>0.5,{form,stuff,rarity}));return can.get(k)}
export const wants=(form,stuff,rarity)=>[...new Set(mine(form,stuff).map(doing))].filter(w=>{const q=read(craftOne(()=>0.5,{form,stuff,rarity,want:w})||'');return !!q&&q.marks.some(([k])=>doing(k)===w)});

/* ---------- names and stories ---------- */
// the first of these that is short enough
const short=(...l)=>l.find(t=>t.length<=NAME_MAX)||l[l.length-1].slice(0,NAME_MAX);
function nameOf(q,R){
  const {f,m,o,marks,r,state}=q,thing=(m.n+' '+f.n).replace(/\b(\w+) \1\b/,'$1'),A=marks[0]&&MARKS[marks[0][0]],B=marks[1]&&MARKS[marks[1][0]];
  if(r>=3&&f.s&&R()<(r>3?0.95:0.6)){const N=NAMED[f.k]||NAMED.other,n=pick(R,N[0])+pick(R,N[1]);const a=f.pl?'':/^[aeiou]/.test(thing)?'an ':'a ';return short(n+', '+a+thing,n+', '+f.n)}
  if(r>=2&&!f.s){const w=pick(R,TALES.pre);return R()<0.55?short(w+' '+thing,w+' '+f.n):short(cap(thing)+' of '+pick(R,TALES.of),cap(f.n)+' of '+pick(R,TALES.of))}
  if(!A){
    const w=R();
    if(w<0.4)return short(pick(R,PLAIN[state])+' '+thing,cap(thing));
    if(w<0.75&&!o.own&&!/^[A-Z]/.test(m.n))return short(o.a+' '+thing,o.a+' '+f.n);   // (Nandooran silk is Nandooran enough)
    return state==='n'||o.own?cap(thing):short(pick(R,PLAIN[state])+' '+thing,cap(thing));
  }
  const w=R(),poss=A.pre.endsWith('\'s');
  if(B&&w<0.35)return short(A.pre+' '+thing+' of '+B.of,A.pre+' '+f.n+' of '+B.of,A.pre+' '+thing,A.pre+' '+f.n);
  if(w<0.6)return short(A.pre+' '+thing,A.pre+' '+f.n);
  if(w<0.85)return short(cap(thing)+' of '+A.of,cap(f.n)+' of '+A.of);
  return poss||o.own?short(A.pre+' '+thing,A.pre+' '+f.n):short(o.a+' '+f.n+' of '+A.of,cap(f.n)+' of '+A.of);
}
function aboutOf(q,R){
  const {f,m,o,marks,state}=q;
  if(o.own)return [pick(R,STATES[state].say),...marks.map(([k])=>pick(R,OWN[doing(k)])),...(marks.length<2?[pick(R,OWN[f.k]||OWN.other)]:[])].join(' ');
  const out=[pick(R,o.say)];
  // (chosen without R, so that what was told of things made before the metals had a word of their own stays the same)
  if(m.say&&(!m.free||q.r))out.push(m.say[hashStr(q.form+q.stuff+q.seed)%m.say.length]);
  if(m.g==='cloth'&&R()<0.6)out.push(cap(pick(R,DYES))+(state==='n'?'.':', once.'));
  for(const [k] of marks)out.push(pick(R,MARKS[k].say));
  if(q.r>=2&&!f.s)out.push(pick(R,TALES.say));
  if(marks.length<2&&(state==='n'||R()<0.6))out.push(pick(R,QUIRKS[f.k]));
  if(state!=='n')out.splice(1,0,pick(R,STATES[state].say));
  // (what sets it apart is said before anything else is dropped for room)
  let t=out[0];for(const s of out.slice(1))if(t.length+s.length<ABOUT_MAX)t+=' '+s;
  return t;
}

/* ---------- the item ---------- */
const cache=new Map(),words=new Map(),KEEP=4000;
// the AI's words for things, {id:{name,about}} (words.js checks them); told again when they change
export function setWords(map){for(const [id,w] of Object.entries(map||{}))if(isMade(id)&&w?.name){words.set(id,{name:w.name,about:w.about||''});cache.delete(id)}}
export const wordsOf=id=>words.get(id)||null;
export const forgetWords=()=>{words.clear();cache.clear()};
export function madeOf(id){
  if(!isMade(id))return null;
  let it=cache.get(id);if(it!==undefined)return it;
  if(cache.size>KEEP)cache.clear();
  cache.set(id,it=build(id));return it;
}
function build(id){
  const q=read(id);if(!q)return null;
  const {f,m,marks,r,state,plain}=q,R=mulberry32(hashStr(id)),said=words.get(id);
  const name=nameOf(q,R),about=aboutOf(q,R);
  const it={id,name:said?.name||name,rarity:RARITIES[r],lootTier:'none',equipSlot:f.s,description:said?.about||about,made:true,kind:f.k,
    tags:[...new Set([f.k,...(['metal','leather','cloth'].includes(m.g)&&f.s?[m.g]:[]),...marks.map(([k])=>MARKS[k].tag),STATES[state].tag].filter(Boolean))],
    trades:f.t.slice(),value:Math.max(2,Math.round((f.p*m.x*(f.s?PRICE[r]:PRICE[r]*0.9)+(f.s?FINE[r]:0))*STATES[state].x*(0.9+0.2*R())))};
  const st={},add=(k,n)=>{st[k]=(st[k]||0)+n},ar={rating:f.ar||0,reduction:0,resist:[]};
  if(f.w){const [sides,weaponType,look,far]=f.w;it.look=look;it.weaponData={damageDice:[{count:1,sides}],damageType:'Basic',weaponType,isRanged:!!far}}
  if(f.st&&plain)add(f.st,1);
  const todo=marks.map(([k,n])=>[MARKS[k].fx,n]),g=gives(f,m),h=free(f,m,r);if(g)todo.push([g,1]);if(h)todo.push([h,1]);
  for(const [[t,v],n] of todo){
    const w=it.weaponData;
    if(t==='stat')add(v,n);
    else if(t==='ar')ar.rating+=n;
    else if(t==='red')ar.reduction+=n;
    else if(t==='resist')ar.resist.push(v);
    else if(t==='type')w.damageType=v;
    else if(t==='hit')w.hitDie={count:1,sides:n>1?6:4};
    else if(t==='dice')w.damageDice.push({count:1,sides:n>1?6:4});
  }
  // one die of a kind is written as one
  const dice=it.weaponData?.damageDice;if(dice?.[1]?.sides===dice?.[0].sides&&dice)it.weaponData.damageDice=[{count:2,sides:dice[0].sides}];
  if(h?.[0]==='stat')st[h[1]]=Math.min(MOST.stat,st[h[1]]);
  if(f.slow)add('DEX',-1);
  for(const k of Object.keys(st))if(!st[k])delete st[k];
  if(Object.keys(st).length)it.statModifiers=st;
  if(ar.rating||ar.reduction||ar.resist.length)it.armorData={...(ar.rating?{rating:ar.rating}:{}),...(ar.reduction?{reduction:ar.reduction}:{}),...(ar.resist.length?{resist:ar.resist}:{})};
  return it;
}

/* ---------- money ---------- */
// what a keeper asks (standing: what they think of the crawler), and what one gives: always well under half
export const priceOf=(it,standing=1)=>Math.max(1,Math.ceil(it.value*standing));
export const SELL=0.4;
export const sellPrice=it=>Math.max(1,Math.floor(it.value*SELL));

// how fine a thing is, for a chance of each rarity [plain, uncommon, rare, epic, legendary]
export function rarityFrom(R,odds){let x=R()*odds.reduce((a,b)=>a+b,0);for(let i=0;i<odds.length;i++)if((x-=odds[i])<0)return i;return 0}
