// The barbers of Aritor (docs/aritor.md "Barbers and the fitting mirror"). Pure. Barbers are not dealt among the shops as they are opened:
// a few shops already there are made barbers afterwards, so that no lot, store, sign or keeper anywhere else is moved by them. One goes to
// each of these quarters that has room for one, in a trade the quarter has more than one of, near a market, with a front room that takes two
// chairs. Theirs is the first family name over a barber's door.
import {storePlan} from './stores.js';

export const BARBER_QUARTERS=['market','noble','college','harbor','old','common'];
// whose shop may become one: nobody whose trade a quest or a street event goes looking for
const GIVE=new Set(['cloth','apothecary','lanterns','potter','jewels','wine','butcher','flowers','rope','secondhand']);
const APART=220;
export function openBarbers(stores,markets){
  const made=[];
  for(const d of BARBER_QUARTERS){
    const shops=stores.filter(s=>s.kind==='shop'&&s.district===d),many=s=>shops.filter(q=>q.trade===s.trade).length>1;
    const near=s=>markets.length?Math.min(...markets.map(m=>Math.hypot(m.x-s.x,m.z-s.z))):0;
    const list=shops.filter(s=>GIVE.has(s.trade)&&many(s)&&s.sign?.startsWith('s.')&&made.every(q=>Math.hypot(q.x-s.x,q.z-s.z)>APART))
      .map(s=>[near(s),s]).sort((a,b)=>a[0]-b[0]||a[1].x-b[1].x);
    // the nearest to a market whose floor takes the chairs (a copy is measured: the plan of a store is kept by its record)
    const found=list.find(([,s])=>storePlan({...s,trade:'barber'}).fit);
    if(!found)continue;
    const s=found[1];s.trade='barber';s.sign=(made.length?'s.':'f.')+'barber';made.push(s);
  }
  return made;
}
