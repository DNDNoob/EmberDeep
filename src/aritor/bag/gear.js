// The crawler's worn gear and pack in Aritor (docs/aritor-bag.md "One crawler"): the very record the desert market keeps (save 'crawler',
// src/crawler.js), worn and taken off by the market's own rules (src/bazaar-rules.js), so whatever is on the crawler in one place is on them
// in the other. Someone who has never been to the market gets the same unsigned crawler its registry would open with; nothing is saved until
// something is put on. Pure: no page, no THREE.
//   createGear({load,save,rng}) -> {crawler, slots(), pack(), wear(id), off(slot), drop(id,n), add(id), armor, less, weapon, save}
//     slots() -> [{slot,name,id,item}]   pack() -> Map(id -> how many)   item: the library's entry with its upgrades, or null if no library knows it
//     weapon -> null or {id,name,look,dice,damageType,ranged,item}: what a fight reads
import {CRAWLER_KEY,cleanCrawler} from '../../crawler.js';
import {newCrawler,gearOf,itemOf,wearItem,takeOff,cleanGear,armorClass,armorWorn} from '../../bazaar-rules.js';
import {EQUIP_SLOTS,useLibrary,useEpisode} from '../../market-library.js';
import {cleanEpisode,episodeLibrary} from '../../market-episodes.js';

const MARKET_KEY='bazaar';
const obj=v=>!!v&&typeof v==='object'&&!Array.isArray(v);
// how a weapon that does not say is held, by its kind
const LOOK={'Light weapons':'sword','Heavy weapons':'hammer',Bows:'bow',Crossbows:'bow',Polearms:'spear',Arcane:'staff'};

export function createGear({load=()=>null,save=()=>{},rng=Math.random}={}){
  const market=load(MARKET_KEY,null);
  // the shared copy wins over the market's own, as it does in the market
  let c=cleanCrawler(load(CRAWLER_KEY,null),{signed:false})||cleanCrawler(obj(market)?market.crawler:null,{signed:false});
  c=c?JSON.parse(JSON.stringify(c)):newCrawler(rng);
  if(!obj(c.gear))c.gear={};
  if(!Array.isArray(c.pack))c.pack=[];
  for(const k of Object.keys(c.gear))if(typeof c.gear[k]!=='string')delete c.gear[k];
  c.pack=c.pack.filter(id=>typeof id==='string');
  // things only the market's own libraries know (made by hand, or by its running story) are read from there
  if(obj(market)&&[...Object.values(c.gear),...c.pack].some(id=>!itemOf(id))){
    useLibrary(obj(market.library)?market.library:null);
    try{const ep=cleanEpisode(market.episode);if(ep)useEpisode(episodeLibrary(ep))}catch(e){console.warn('The market\'s story could not be read:',e?.message||e)}
  }
  const persist=()=>save(CRAWLER_KEY,c);
  const count=id=>c.pack.reduce((n,x)=>n+(x===id?1:0),0);
  return {
    crawler:c,save:persist,count,
    item:id=>gearOf(c,id),
    slots:()=>EQUIP_SLOTS.map(([slot,name])=>({slot,name,id:c.gear[slot]||null,item:c.gear[slot]?gearOf(c,c.gear[slot]):null})),
    pack(){const m=new Map();for(const id of c.pack)m.set(id,(m.get(id)||0)+1);return m},
    wear(id){const ok=wearItem(c,id);if(ok)persist();return ok},
    // true, 'destroyed' (a cursed upgrade), or false (cursed on, or nothing there)
    off(slot){const r=takeOff(c,slot);if(r)persist();return r},
    add(id){c.pack.push(id)},
    drop(id,n=1){let k=0;while(k<n){const i=c.pack.indexOf(id);if(i<0)break;c.pack.splice(i,1);k++}return k},
    settle:()=>cleanGear(c),
    get armor(){return armorClass(c)},get less(){return armorWorn(c).reduction|0},
    get weapon(){
      const id=c.gear.weapon,it=id&&gearOf(c,id),w=it?.weaponData;
      return w?{id,name:it.name,look:it.look||LOOK[w.weaponType]||'club',dice:w.damageDice,damageType:w.damageType,ranged:!!w.isRanged,item:it}:null;
    },
  };
}
