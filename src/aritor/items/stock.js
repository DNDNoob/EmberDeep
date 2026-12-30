// Where Ari's made things turn up (docs/aritor-items.md): a few pieces a day with each keeper who deals in such things, now and then one with a
// job's pay, and what the lake leaves on the sand. All of it follows from the market's salt and day, so a party finds the same. Pure.
//   stockFor(spot,salt,day) -> [{key,id}]   (spot: {key,trade,district})      prizeFor(job,seed) -> id or null      findFor(n,salt,day) -> id
import {roll,rarityFrom} from './make.js';
import {hashStr,mulberry32} from '../../lib/rng.js';

const shapeOf=id=>id.slice(5,7);   // (make.js: 'ari1-', then the shape's two letters)
const rng=(...l)=>mulberry32(hashStr(l.join(':')));
// how many pieces a day a keeper of each trade has out. Nobody else deals in them
export const PIECES={arms:[5,6],armor:[7,9],smith:[6,8],cloth:[3,4],jewels:[2,4],secondhand:[4,6],books:[1,3],lanterns:[1,2],tools:[1,2]};
// who has both weapons and armor out every day, and how many of each, no shape twice if it can be helped. A piece over goes to whatever they deal in
export const BOTH={arms:{weapon:4,armor:1},armor:{armor:4,weapon:2},smith:{weapon:3,armor:3}};
// so many of theirs are as fine as anybody's (ODDS); the rest are plain good work, so that a fuller counter is no surer way to the finest things
export const FINEST={arms:4,armor:4,smith:3};
// how fine they are: [plain, uncommon, rare, epic]. The best things of all are never for sale (prizeFor)
export const ODDS={shop:[46,34,16,4],secondhand:[62,27,9,2],find:[60,28,10,2],
  more:[70,27,3,0],
  Dirt:[74,24,2,0,0],Copper:[44,42,13,1,0],Silver:[12,46,35,7,0],Gold:[0,18,48,28,6]};
// a rich street has finer things, a poor one plainer
const STREET={noble:1.7,villa:1.4,arena:1.2,slum:0.5,gate:0.8,harbor:0.9};
// the chance that a job pays with a thing besides the coin
export const CHANCE={Dirt:0.3,Copper:0.5,Silver:0.85,Gold:1};

export function stockFor(spot,salt,day){
  const p=PIECES[spot?.trade];if(!p||!Number.isFinite(day))return [];
  const {trade,key}=spot,R=rng('ware',salt,day,key),n=p[0]+Math.floor(R()*(p[1]-p[0]+1)),k=STREET[spot.district]||1,both=BOTH[trade],out=[],shapes=new Set();
  // what each piece is to be, in no order, so that the finer ones are not always the weapons
  const kinds=both?Object.entries(both).flatMap(([kind,m])=>Array(m).fill(kind)):[];while(kinds.length<n)kinds.push('');
  if(both)for(let i=n-1;i>0;i--){const j=Math.floor(R()*(i+1));[kinds[i],kinds[j]]=[kinds[j],kinds[i]]}
  // the first weapon and the first piece of armor are always of one of Ari's own metals, and so never plain
  const first=both?['weapon','armor'].map(k=>kinds.indexOf(k)):[];
  for(let i=0;i<n;i++){
    const o=both&&i>=FINEST[trade]?ODDS.more:ODDS[trade]||ODDS.shop,ari=first.includes(i),rarity=Math.max(ari?1:0,rarityFrom(R,[o[0],o[1]*k,o[2]*k*k,o[3]*k*k]));let id=null;
    for(let t=0;t<(both?9:1);t++){id=roll(R,{trade,rarity,kind:kinds[i],ari});if(!id||!shapes.has(shapeOf(id)))break}
    if(id&&!out.some(q=>q.id===id)){out.push({key:key+'#'+i,id});shapes.add(shapeOf(id))}
  }
  return out;
}
// what goes with a job's pay: settled by the job itself, so it can be named on the paper and asked for twice
export function prizeFor(job,seed=0){
  const o=ODDS[job?.tier],R=rng('prize',seed,job?.id);if(!o||R()>=CHANCE[job.tier])return null;
  const r=rarityFrom(R,o);
  // the lowest jobs pay in small things
  return roll(R,{rarity:r,...(job.tier==='Dirt'?{kind:['clothing','curio','jewelry','paper'][Math.floor(R()*4)]}:{})});
}
export const FINDS=8;
export const findFor=(n,salt,day)=>{const R=rng('find',salt,day,n);return roll(R,{state:'d',rarity:rarityFrom(R,ODDS.find)})};
