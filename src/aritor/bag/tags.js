// What a thing in the bag is, in words one can sort by: its tags, and the kind it is filed under (docs/aritor-bag.md "Tags"). A tag is a plain
// lowercase word on the item or the good itself, so an item made later (by a job, the AI or an episode) brings its own and is sorted, filtered
// and sold in bulk with the rest. Pure.
import {GOODS,DISTRICT} from '../trade/goods.js';
import {wornAs} from './wares.js';

// the kinds, in the order the bag lists them: [tag, the heading over them]
export const KINDS=[['weapon','Weapons'],['armor','Armor'],['clothing','Clothing'],['jewelry','Jewelry'],['curio','Curios'],['trophy','Horn, tooth and scale'],['potion','Potions'],['medicine','Medicine'],['food','Food'],['drink','Drink'],
  ['cloth','Cloth'],['leather','Leather'],['light','Lights'],['paper','Books and paper'],['flowers','Flowers'],['arms','Arms'],['tool','Tools'],['metal','Metal'],['timber','Timber and pitch'],['clay','Pottery'],['luxury','Luxuries']];
const HEAD=new Map(KINDS),ORDER=new Map(KINDS.map(([k],i)=>[k,i]));
export const OTHER='other';
const SAY={fresh:'Spoils',luxury:'Luxury',tool:'Tools',light:'Lights',paper:'Paper',timber:'Timber',clay:'Pottery',armor:'Armor',wear:'Can be worn',old:'Second-hand','lake find':'From the lake',trophy:'Trophies',other:'Everything else'};
const cap=s=>s.charAt(0).toUpperCase()+s.slice(1);
export const tagName=t=>SAY[t]||HEAD.get(t)||cap(t);
export const kindName=k=>HEAD.get(k)||(k===OTHER?'Everything else':cap(k));
export const kindOrder=k=>ORDER.get(k)??KINDS.length;

// the place words among a good's tags price it by district (goods.js) and say nothing about what it is
const PLACES=new Set(['attaria','spadilla','maradell','reshav','maja','nandoora','nefar','kosh','lake','isles','orchard','college','woods','gadinium',...Object.keys(DISTRICT)]);
const tidy=list=>[...new Set(list.filter(t=>typeof t==='string'&&/^[a-z][a-z ]{1,17}$/.test(t)))];
export const kindOf=tags=>KINDS.find(([k])=>tags.includes(k))?.[0]||OTHER;

export function goodTags(id){
  const g=GOODS[id],w=wornAs(id),out=[];
  if(w)out.push(...gearTags(w),'wear');
  if(g.trades.includes('jewels'))out.push('jewelry');
  return tidy([...out,...g.tags.filter(t=>!PLACES.has(t))]);
}
// it: a market item, as gearOf gives it
export function gearTags(it){
  const s=it.equipSlot,out=[];
  if(it.weaponData)out.push('weapon');
  else if(it.armorData||s==='leftHand')out.push('armor');
  else if(s==='ringFinger')out.push('jewelry');
  else if(s==='rightHand')out.push('curio');
  else if(s)out.push('clothing');
  if(Array.isArray(it.tags))out.push(...it.tags.slice(0,6).map(t=>String(t).toLowerCase()));
  return tidy(out);
}
