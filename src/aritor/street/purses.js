// What is in a pocket in Ari (docs/aritor.md "Crime and hunting"): there is no end to the pockets, only to the luck. Many are empty, most hold a
// few setil, a few hold many, and now and then there is a thing instead of the coins or with them (a good of the market's, ../trade/goods.js). Pure.
//   loot(kind,rng,{has(good),level}) -> {setil,things:[{good}]}    kind: purseKind(o,bookKind); level: the rank of sleight
import {STEALTH} from './perks.js';

// kinds: who; lo..hi: the usual purse; top: now and then up to this; thing: how often something else turns up; bag: what it may be, by weight
const PURSES=[
  {kinds:['noble'],lo:4,hi:18,top:60,thing:0.4,bag:{book:3,flipper:2,tincture:2,frolt:2,amber_glass:1.5,wiver:0.4,gadinium:0.12}},
  {kinds:['merchant','keeper','stall','vendor','scholar','priest'],lo:2,hi:9,top:25,thing:0.25,bag:{candles:4,salve:3,tincture:2,flipper:2,book:1,bread:2,frolt:0.25,amber_glass:0.35}},
  {kinds:['guard','lampguard','royal'],lo:1,hi:5,top:12,thing:0.25,bag:{bread:5,salve:3,candles:2}},
  {kinds:['pauper','beggar','slave'],lo:0,hi:1,top:3,thing:0.25,bag:{bread:6,candles:1,froughter_leaf:1}},
  {kinds:['child','boy','girl','urchin'],lo:0,hi:1,top:3,thing:0.25,bag:{bread:4,flipper:2}},
  {kinds:[],lo:1,hi:4,top:14,thing:0.25,bag:{bread:5,candles:3,salve:1,froughter_leaf:1,lamp_oil:1,flipper:1}},   // (everybody else)
];
export const THINGS={bread:'some loaves',candles:'a bundle of candles',salve:'a pot of wound salve',froughter_leaf:'a bag of froughter leaves',lamp_oil:'a jar of lamp oil',
  flipper:'some flipper books',book:'a bound book',tincture:'a vial of fever tincture',frolt:'a string of frolt beads',amber_glass:'a pouch of glass gems',
  wiver:'a wiver brooch',gadinium:'a gadinium ring'};
const EMPTY_ODDS=0.2,TOP_ODDS=0.06,of=kind=>PURSES.find(q=>q.kinds.includes(kind))||PURSES.at(-1);

// the kind their purse goes by: the book's where it says more than the clothes
export const purseKind=(o,bookKind)=>PURSES.some(q=>q.kinds.includes(bookKind))?bookKind:o.kind;

export function loot(kind,rng,{has=()=>true,level=0}={}){
  const P=of(kind),none={setil:0,things:[]};
  if(rng()<EMPTY_ODDS-0.01*Math.min(level,STEALTH.slip))return none;   // (practiced fingers find the right fold)
  const things=[];let coins=true;
  if(rng()<P.thing){
    const list=Object.entries(P.bag).filter(([id])=>has(id));let q=rng()*list.reduce((n,e)=>n+e[1],0);
    const found=list.find(e=>(q-=e[1])<0)||list.at(-1);
    if(found){things.push({good:found[0]});coins=rng()<0.5}
  }
  if(!coins)return {setil:0,things};
  // evenly by size of purse, so the small ones are the common ones; a poor one mostly has a single coin or none
  const top=rng()<TOP_ODDS;
  const setil=top?Math.round(P.hi+1+rng()*(P.top-P.hi-1)):P.lo?Math.round(P.lo*Math.exp(rng()*Math.log(P.hi/P.lo))):rng()<0.55?1:0;
  return {setil,things};
}
