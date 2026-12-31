// What a keeper gives for the crawler's own work (docs/aritor-craft.md "Money"). The city soon has enough of it: each piece sold makes the next one of
// that shape worth less, and every piece sold, whatever it is, makes all own work worth a little less, more for the finer ones. It comes back day by
// day as the market's marks do (../trade/account.js, which keeps the counts). Never below a share of what the piece's materials and bench would cost,
// which is too little to pay for making it. Found and bought things are not touched. Pure.
//   ownWork(item) -> {form,stuff,r} or null      ownPrice(item,counts) -> setil      ownSold(item,counts)      counts: {all, shape:{form:n}}
import {read,sellPrice} from '../items/make.js';
import {billOf,SOURCE} from './recipes.js';
import {STUFF} from '../items/parts.js';
import {GOODS} from '../trade/goods.js';

// the drop a piece; how much of the counts goes by before anything drops (so a learner's handful sells as ever); and the floor
export const SHAPE_DROP=0.85,ALL_DROP=0.95,SHAPE_FREE=4,ALL_FREE=4,FLOOR=0.4;
// what one piece of each rarity adds to its shape's count, and to the count of all of them
export const SHAPE_COUNT=[0.25,0.5,1,1,1],ALL_COUNT=[0.1,0.25,0.75,1.5,2];

export function ownWork(it){
  const q=it?.made&&read(it.id);
  return q&&q.state==='h'?{form:q.form,stuff:q.stuff,r:q.r}:null;
}
// what the measures and the bench for it come to at the usual prices
function cost({form,stuff,r}){
  // (a stuff no longer worked at the bench goes by the one that took its place)
  const k=SOURCE[stuff]?stuff:STUFF[stuff].kept;
  if(!SOURCE[k])return 0;
  const b=billOf({form,stuff:k,rarity:r});
  return b.needs.reduce((s,n)=>s+n.n*GOODS[n.good].base,b.fee);
}
export function ownPrice(it,counts){
  const full=sellPrice(it),q=ownWork(it);if(!q)return full;
  const drop=SHAPE_DROP**Math.max(0,(counts.shape[q.form]||0)-SHAPE_FREE)*ALL_DROP**Math.max(0,counts.all-ALL_FREE);
  return Math.max(Math.min(full,Math.max(1,Math.floor(FLOOR*cost(q)))),Math.floor(full*drop));
}
export function ownSold(it,counts){
  const q=ownWork(it);if(!q)return;
  counts.all+=ALL_COUNT[q.r];counts.shape[q.form]=(counts.shape[q.form]||0)+SHAPE_COUNT[q.r];
}
