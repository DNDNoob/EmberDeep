// Making things in Aritor (docs/aritor-craft.md): the five crafts, what each works with, what a piece takes and costs, and how likely it is to come
// out. A piece is one of Ari's made things (../items/make.js craftOne), so the shapes, their materials and how strong one may be are kept there and
// never here. Pure: no page, no THREE, no clock.
//   shapes(craft) -> [form]   stuffsFor(craft,form) -> [stuff]   finest(rank)   aims(form,stuff) -> the rarities it comes in
//   billOf(order) -> {fee, needs:[{good,n}]}   locked(craft,order,rank) -> '' or the rank it wants, in words   dcOf(order)
//   chances(order,bonus) -> {asked,plainer,spoiled} (shares of 1)   judge(roll,bonus,order) -> {total,dc,rarity (or -1: spoiled),great}
//   order: {craft,form,stuff,rarity,want}
import {FORMS,STUFF,RARITIES} from '../items/parts.js';
import {craftable} from '../items/make.js';

const own=(o,k)=>typeof k==='string'&&Object.prototype.hasOwnProperty.call(o,k);
/* ---------- the crafts ---------- */
// groups: the stuff it works in. kinds: the shapes it makes, by the kind they are filed under. stat: what of the crawler's helps.
// bench: its workplace in a sentence. stroke: what the three strokes are called, and their sound. Each is a skill of the same id (../skills.js)
export const CRAFTS={
  smithing:{name:'Smithing',at:'the forge',groups:['metal'],kinds:['weapon','armor'],stat:'STR',stroke:{ask:'Strike while it glows',one:'blow',snd:'aritorAnvil',miss:'aritorBellows'}},
  leatherwork:{name:'Leatherwork',at:'the leather bench',groups:['leather'],kinds:['armor','clothing'],stat:'CON',stroke:{ask:'Pull each stitch tight',one:'stitch',snd:'aritorStrike',miss:'aritorPlank'}},
  tailoring:{name:'Tailoring',at:'the cutting table',groups:['cloth'],kinds:['clothing'],stat:'DEX',stroke:{ask:'Cut on the chalk line',one:'cut',snd:'voxelLeaf',miss:'aritorPlank'}},
  woodwork:{name:'Woodwork',at:'the timber bench',groups:['wood'],kinds:['weapon','armor','jewelry','curio'],stat:'DEX',stroke:{ask:'Carve with the grain',one:'cut',snd:'aritorStaves',miss:'aritorPlank'}},
  finework:{name:'Fine work',at:'the fine bench',groups:['metal','stone'],kinds:['jewelry','light','curio'],stat:'INT',stroke:{ask:'Hold your breath, and set it',one:'touch',snd:'aritorChime',miss:'aritorPlank'}},
};
export const CRAFT_IDS=Object.keys(CRAFTS);
export const isCraft=id=>own(CRAFTS,id);
// which shops have a bench for which craft, and what in their workrooms it is (../stores.js WORK), the likeliest first
export const BENCHES={
  smith:{crafts:['smithing'],items:['forge','anvil','quench','feature']},
  armor:{crafts:['smithing','leatherwork'],items:['anvil','stands','polisher']},
  cloth:{crafts:['tailoring'],items:['cutting','loom','dyetubs']},
  rope:{crafts:['woodwork'],items:['ropewalk','coils','spinwheel']},
  jewels:{crafts:['finework'],items:['desk','jewelbench','strongbox']},
  lanterns:{crafts:['finework'],items:['binding','glassbench','faddras']},
};
// the Smithing Guild's hall has the city's best hearth, and lets anybody try it
export const HALLS={smithsguild:{crafts:['smithing'],items:['anvil','hearth']}};

/* ---------- what things are made of ---------- */
// the market good (../trade/goods.js) behind each stuff of parts.js. rank: how good one must be to work it. hard: how much harder it is.
// more: what the shop adds to the fee for each measure. A stuff that is not here cannot be bought by the measure, so it cannot be worked
const S=(good,rank=0,hard=0,more=0)=>({good,rank,hard,more});
export const SOURCE={
  ir:S('iron'),cp:S('copper'),bz:S('copper',0,0,3),
  tt:S('trostium',1,1),tk:S('tomatite',2,1),wb:S('wiverlump',2,1),fs:S('firesteel',3,2),
  sv:S('silver',1),fd:S('faddras',1,1),fr:S('frolt',1,1),wv:S('wiverlump',2,1),
  bh:S('hides'),cv:S('scales',1,1),
  sd:S('shoda_wool'),so:S('shoagt_wool'),sc:S('sailcloth'),sk:S('silk',1,1),
  hw:S('timber'),sr:S('timber'),
  gg:S('amber_glass'),am:S('amber_glass'),fb:S('frolt',0,1),
};
// what a stuff is said to need when its good has another name
export const WORD={bz:'copper, with tin out of the smith\'s own jar'};

export const shapes=craft=>{const c=CRAFTS[craft];return c?Object.keys(FORMS).filter(k=>{const f=FORMS[k];return f.s&&c.kinds.includes(f.k)&&f.g.some(g=>c.groups.includes(g))&&stuffsFor(craft,k).length}):[]};
export function stuffsFor(craft,form){
  const c=CRAFTS[craft],f=FORMS[form];if(!c||!f)return [];
  return Object.keys(STUFF).filter(k=>own(SOURCE,k)&&c.groups.includes(STUFF[k].g)&&RARITIES.some((_,r)=>craftable(form,k,r)))
    .sort((a,b)=>SOURCE[a].rank-SOURCE[b].rank||STUFF[a].x-STUFF[b].x);
}
export const aims=(form,stuff)=>RARITIES.map((_,r)=>r).filter(r=>craftable(form,stuff,r));

/* ---------- what it takes ---------- */
// the rank each rarity wants of the maker, what the bench costs for it, how many measures more go into it, and how hard it is
export const RANK_FOR=[0,1,2,4,5],FEE=[4,8,20,60,140],MORE=[0,0,1,2,3],DC=[6,11,15,19,23];
export const finest=rank=>{let r=0;while(r<4&&rank>=RANK_FOR[r+1])r++;return r};
// how many measures go into a plain one: by what such a thing goes for
export const measures=form=>{const p=FORMS[form].p;return p<=60?1:p<=100?2:3};
export function billOf({form,stuff,rarity}){
  const s=SOURCE[stuff],n=measures(form)+MORE[rarity];
  return {fee:FEE[rarity]+s.more*n,needs:[{good:s.good,n}]};
}
export const dcOf=({stuff,rarity})=>DC[rarity]+SOURCE[stuff].hard;
// '' when this can be tried at this rank, or the rank that it takes
export const rankNeeded=({stuff,rarity})=>Math.max(RANK_FOR[rarity],SOURCE[stuff].rank);
// an order from a screen (or anywhere else) is one that can be made at this bench, or nothing
export const valid=q=>!!q&&isCraft(q.craft)&&shapes(q.craft).includes(q.form)&&stuffsFor(q.craft,q.form).includes(q.stuff)&&Number.isInteger(q.rarity)&&craftable(q.form,q.stuff,q.rarity);

/* ---------- how it comes out ---------- */
export const STROKES=3,NEAR=5;   // each good stroke adds 1; a miss by no more than NEAR is a plainer thing, not a spoiled one
// the next plainer rarity that such a thing comes in, or -1
export const plainer=({form,stuff,rarity})=>{for(let r=rarity-1;r>=0;r--)if(craftable(form,stuff,r))return r;return -1};
export function judge(roll,bonus,q){
  const dc=dcOf(q),total=roll+bonus,ok=roll===20||roll>1&&total>=dc,great=roll===20&&q.rarity<4&&craftable(q.form,q.stuff,q.rarity+1);
  return {roll,bonus,total,dc,great,rarity:ok?q.rarity+(great?1:0):roll>1&&total>=dc-NEAR?plainer(q):-1};
}
export function chances(q,bonus){
  let asked=0,less=0;for(let r=1;r<=20;r++){const j=judge(r,bonus,q);if(j.rarity>=q.rarity)asked++;else if(j.rarity>=0)less++}
  return {asked:asked/20,plainer:less/20,spoiled:(20-asked-less)/20};
}
// what it teaches: more the finer it was meant to be, half when it came out plainer, a little even when it is spoiled; and work far below one's rank, less
export const XP=[8,16,28,42,60];
export function xpFor(q,rarity,rank){
  const n=rarity>=q.rarity?XP[q.rarity]:rarity>=0?XP[q.rarity]/2:3;
  return Math.max(1,Math.round(n*(finest(rank)-q.rarity>1?0.25:finest(rank)-q.rarity>0?0.6:1)));
}
// how wide the good part of a stroke is (of the whole sweep), and how many seconds one sweep takes
export const bandFor=(rank,rarity)=>Math.max(0.12,0.2+rank*0.022-rarity*0.02),SWEEP=[1.5,1.35,1.2,1.05,0.95];

/* ---------- melting ---------- */
// firesteel, the Smithing Guild's own discovery: faddras, tonac and iron. It is not a thing but a good, so it goes in with the goods
export const MELTS={firesteel:{craft:'smithing',good:'firesteel',gives:3,rank:3,dc:14,fee:10,xp:18,needs:[{good:'faddras',n:1},{good:'tonac',n:1},{good:'iron',n:1}]}};
// every raw material of a craft, for the bench's own shelf
export const suppliesOf=craft=>[...new Set([...Object.keys(STUFF).filter(k=>own(SOURCE,k)&&CRAFTS[craft].groups.includes(STUFF[k].g)&&shapes(craft).some(f=>stuffsFor(craft,f).includes(k))).map(k=>SOURCE[k].good),
  ...Object.values(MELTS).filter(m=>m.craft===craft).flatMap(m=>m.needs.map(n=>n.good))])];
