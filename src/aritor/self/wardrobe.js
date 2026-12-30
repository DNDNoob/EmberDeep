// What a crawler of Aritor can wear and owns (docs/aritor.md "Dressing rooms"): the outfits are the figures of their sex (look.js BODIES), the
// extras go over any of them (assets/aritor-wear.js draws them). Pure.
//   OUTFIT_PRICE{body}  DYE_PRICE (to dye one part of an owned outfit another color)  and ./extras.js's own, passed on
//   cleanWardrobe(v) -> {outfits:{body:{cloth,second,over}},items:[id]} or null      (anything a save holds)
//   wardrobeOf(self) -> what is theirs: the saved wardrobe, and always what they have on
//   billFor(self,trial) -> {total,changed,outfit,dyes,items}      trial: {body,cloth,second,over,wear}
//   wornBy(self,trial) -> the crawler as they would be once it is theirs: {...self,look,wardrobe}
import {BODIES,DYES} from './look.js';
import {EXTRAS,extraOf,cleanWear} from './extras.js';
export {EXTRAS,extraOf,extrasFor,cleanWear} from './extras.js';

export const OUTFIT_PRICE={carter:24,weaver:28,matron:32,merchant:40,robe:44,gown:48};
export const DYE_PRICE=6;
export const PARTS=['cloth','second','over'];
const obj=v=>!!v&&typeof v==='object'&&!Array.isArray(v),own=(o,k)=>obj(o)&&Object.prototype.hasOwnProperty.call(o,k)?o[k]:undefined;
const dye=v=>Number.isInteger(v)&&v>=0&&v<DYES.length;
const colorsOf=l=>({cloth:l.cloth,second:l.second,over:l.over});
export function cleanWardrobe(v){
  if(!obj(v))return null;
  const outfits={};for(const b of BODIES){const c=own(own(v,'outfits'),b.id);if(PARTS.every(k=>dye(own(c,k))))outfits[b.id]=colorsOf(c)}
  const list=own(v,'items'),items=Array.isArray(list)?EXTRAS.filter(e=>list.includes(e.id)).map(e=>e.id):[];
  return Object.keys(outfits).length||items.length?{outfits,items}:null;
}
export function wardrobeOf(self){
  const w=cleanWardrobe(self?.wardrobe)||{outfits:{},items:[]},L=self.look,items=new Set([...w.items,...cleanWear(L.wear,L.body)]);
  return {outfits:{...w.outfits,[L.body]:colorsOf(L)},items:EXTRAS.filter(e=>items.has(e.id)).map(e=>e.id)};
}
// which dyes show on a figure
const partsOf=body=>BODIES.find(b=>b.id===body).colors.map(c=>c[0]);
export function billFor(self,trial){
  const W=wardrobeOf(self),L=self.look,have=W.outfits[trial.body],wear=cleanWear(trial.wear,trial.body),was=cleanWear(L.wear,L.body);
  const outfit=have?0:OUTFIT_PRICE[trial.body],dyes=have?partsOf(trial.body).filter(k=>trial[k]!==have[k]).length:0,items=wear.filter(id=>!W.items.includes(id));
  const changed=trial.body!==L.body||partsOf(trial.body).some(k=>trial[k]!==L[k])||wear.join()!==was.join();
  return {total:outfit+dyes*DYE_PRICE+items.reduce((s,id)=>s+extraOf(id).price,0),changed,outfit,dyes,items};
}
export function wornBy(self,trial){
  const W=wardrobeOf(self),wear=cleanWear(trial.wear,trial.body),colors=colorsOf(trial),look={...self.look,body:trial.body,...colors};
  if(wear.length)look.wear=wear;else delete look.wear;
  return {...self,look,wardrobe:{outfits:{...W.outfits,[trial.body]:colors},items:EXTRAS.filter(e=>W.items.includes(e.id)||wear.includes(e.id)).map(e=>e.id)}};
}
