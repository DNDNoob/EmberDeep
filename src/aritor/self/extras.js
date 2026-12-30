// The extras a crawler may put on over an outfit (wardrobe.js has the rest; this is apart so that look.js can sanitize what a save holds).
//   EXTRAS [{id,name,slot,price,for}]  extraOf(id)  extrasFor(body)
//   cleanWear(list,body) -> known, fitting this figure, one a place, in EXTRAS order
const MEN=['carter','merchant'],WOMEN=['weaver','matron','gown'],ALL=['carter','merchant','weaver','matron','robe','gown'];
const X=(id,name,slot,price,fits=ALL)=>({id,name,slot,price,for:fits});
export const EXTRAS=[X('hood','Hood','head',12),X('cap','Felt cap','head',8),X('hat','Straw hat','head',10),X('headscarf','Head scarf','head',7,WOMEN),
  X('cloak','Cloak','back',30),X('scarf','Scarf','neck',6),X('jewels','Jewels','chest',60),X('satchel','Satchel','hip',16),X('underrobe','Under-robe','legs',18,['carter'])];
const byId=Object.fromEntries(EXTRAS.map(e=>[e.id,e]));
export const extraOf=id=>Object.prototype.hasOwnProperty.call(byId,id)?byId[id]:null;
export const extrasFor=body=>EXTRAS.filter(e=>e.for.includes(body));
export function cleanWear(list,body){
  if(!Array.isArray(list))return [];
  const slots=new Map();for(const id of list.slice(0,24)){const e=extraOf(id);if(e&&e.for.includes(body))slots.set(e.slot,e.id)}
  const on=new Set(slots.values());return EXTRAS.filter(e=>on.has(e.id)).map(e=>e.id);
}
