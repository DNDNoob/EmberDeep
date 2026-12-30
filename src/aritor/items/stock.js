// Where Ari's made things turn up (docs/aritor-items.md): a few pieces a day with each keeper who deals in such things, now and then one with a
// job's pay, and what the lake leaves on the sand. All of it follows from the market's salt and day, so a party finds the same. Pure.
//   stockFor(spot,salt,day) -> [{key,id}]   (spot: {key,trade,district})      prizeFor(job,seed) -> id or null      findFor(n,salt,day) -> id
import {roll,rarityFrom} from './make.js';
import {hashStr,mulberry32} from '../../lib/rng.js';

const rng=(...l)=>mulberry32(hashStr(l.join(':')));
// how many pieces a day a keeper of each trade has out. Nobody else deals in them
export const PIECES={arms:[3,4],armor:[3,4],smith:[2,3],cloth:[3,4],jewels:[2,4],secondhand:[4,6],books:[1,3],lanterns:[1,2],tools:[1,2]};
// how fine they are: [plain, uncommon, rare, epic]. The best things of all are never for sale (prizeFor)
export const ODDS={shop:[46,34,16,4],secondhand:[62,27,9,2],find:[60,28,10,2],
  Dirt:[74,24,2,0,0],Copper:[44,42,13,1,0],Silver:[12,46,35,7,0],Gold:[0,18,48,28,6]};
// a rich street has finer things, a poor one plainer
const STREET={noble:1.7,villa:1.4,arena:1.2,slum:0.5,gate:0.8,harbor:0.9};
// the chance that a job pays with a thing besides the coin
export const CHANCE={Dirt:0.3,Copper:0.5,Silver:0.85,Gold:1};

export function stockFor(spot,salt,day){
  const p=PIECES[spot?.trade];if(!p||!Number.isFinite(day))return [];
  const R=rng('ware',salt,day,spot.key),n=p[0]+Math.floor(R()*(p[1]-p[0]+1)),k=STREET[spot.district]||1,o=ODDS[spot.trade]||ODDS.shop;
  const out=[];
  for(let i=0;i<n;i++){const id=roll(R,{trade:spot.trade,rarity:rarityFrom(R,[o[0],o[1]*k,o[2]*k*k,o[3]*k*k])});if(id&&!out.some(q=>q.id===id))out.push({key:spot.key+'#'+i,id})}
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
