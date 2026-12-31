// Everything the crawler carries in Aritor, on one list (docs/aritor-bag.md): the market goods (../trade/account.js, CAPACITY measures of them) and the
// crawler's gear (gear.js, which takes none of that room). What each thing is called and tagged, putting on and taking off, what a keeper
// buys, and selling many things at once. Pure: the screen (screen.js) draws it and node can use it.
//   createBag({gear,account,load,save,changed}) -> {
//     rows({sort,tag,keeper}) -> [row], tags(rows) -> [{tag,name,n}], slots(), put(key), off(slot), keep(key),
//     rowOf(id), get(id) -> a made thing (../items/) as a row, and into the gear;
//     buys(keeper), sale(keeper,picks) -> {n,setil}, sell(keeper,picks) -> {ok,n,setil,xp,why}, weapon, gear, account}
//   row: {key,id,good,name,n,kind,tags,rarity,wear (slot or null),kept,left (days it keeps, or null),lines,about,price (at a keeper: for one)}
//   picks: [{key,n}]   keeper: {trade,district}
//   A thing kept (keep) is never among what "sell all" takes.
import {GOODS,goodsFor} from '../trade/goods.js';
import {CAPACITY} from '../trade/account.js';
import {KEEPER} from '../trade/market.js';
import {ownWork} from '../craft/resale.js';
import {itemLines,slotName} from '../../market-library.js';
export {itemLines as gearLines};   // the bag's own words for a thing, for the workbench too
import {wareOf,wornAs} from './wares.js';
import {priceOf as asked,sellPrice} from '../items/make.js';
import {goodTags,gearTags,kindOf,kindOrder,kindName,tagName} from './tags.js';

export const BAG_KEY='ariBag';
export const SORTS=[['kind','Kind'],['name','Name'],['worth','Worth'],['keeps','Spoils first']];
export const RARITIES=['Common','Uncommon','Rare','Epic','Legendary'];
// setil a keeper gives for gear out of the desert market, whatever the day. A loot box must never pay for itself (tools/aritor_bag_test.mjs)
export const GEAR_PRICE={Common:4,Uncommon:10,Rare:24,Epic:100,Legendary:240};
// who deals in a piece of gear: the one trade that knows it, and the second-hand stalls, who take anything
export function gearTrades(it){
  if(it.made&&it.trades)return [...new Set([...it.trades,'secondhand'])];
  const t=it.weaponData?['arms','armor']:it.armorData||it.equipSlot==='leftHand'?['armor']:it.equipSlot==='ringFinger'||it.equipSlot==='rightHand'?['jewels']:it.equipSlot?['cloth']:(it.tags||[]).includes('potion')?['apothecary']:[];
  return [...t,'secondhand'];
}
// what a keeper gives for a piece of gear: a made thing of Ari's is priced by itself
export const gearPrice=it=>it?.made&&it.value?sellPrice(it):GEAR_PRICE[it?.rarity]||GEAR_PRICE.Common;
const KEEP_MAX=200;
export const cleanBag=s=>({v:1,sort:SORTS.some(([k])=>k===s?.sort)?s.sort:'kind',
  keep:[...new Set((Array.isArray(s?.keep)?s.keep:[]).filter(k=>typeof k==='string'&&/^(good|gear):.{1,60}$/.test(k)))].slice(0,KEEP_MAX)});

export function createBag({gear,account,load=()=>null,save=()=>{},changed=()=>{}}){
  const S=cleanBag(load(BAG_KEY,null)),store=()=>save(BAG_KEY,S);
  const goodKey=id=>'good:'+id,gearKey=id=>'gear:'+id;
  const base=(key,name,tags,n)=>({key,name,n,tags,kind:kindOf(tags),kept:S.keep.includes(key)});

  function goodRow(id,n,left){
    const g=GOODS[id],w=wornAs(id),it=w&&gear.item(w.id);
    return {...base(goodKey(id),it?.name||g.name,goodTags(id),n),id,good:id,rarity:it&&it.rarity!=='Common'?it.rarity:'',wear:w?.equipSlot||null,left,lines:it?itemLines(it):[],
      about:it?it.description:'',worth:g.base*KEEPER};
  }
  function gearRow(id,n){
    // a thing no library knows just now is kept, and shown for what little is known of it
    const it=gear.item(id);
    if(!it)return {...base(gearKey(id),'Something put away',[],n),id,good:null,rarity:'',wear:null,left:null,lines:[],about:'You cannot make out what this is just now. It is safe where it is.',worth:0,unknown:true};
    const ware=wareOf(id);
    return {...base(gearKey(id),it.name,gearTags(it),n),id,good:ware?.good||null,rarity:it.rarity==='Common'?'':it.rarity,wear:it.equipSlot||null,left:null,lines:itemLines(it),about:it.description,
      worth:ware?GOODS[ware.good].base*KEEPER:gearPrice(it),made:!!it.made&&!!it.value};
  }
  function all(){
    const out=[],left=new Map();
    for(const [id,,age] of account.data().lots){const s=GOODS[id].spoil;if(s)left.set(id,Math.min(left.get(id)??s,s-age))}
    for(const g of account.goods())out.push(goodRow(g.id,g.n,left.get(g.id)??null));
    for(const [id,n] of gear.pack())out.push(gearRow(id,n));
    return out;
  }
  const takes=(row,keeper)=>!row.unknown&&(row.good?goodsFor(keeper.trade).includes(row.good)||keeper.trade==='secondhand'&&!!wornAs(row.good):gearTrades(gear.item(row.id)).includes(keeper.trade));
  // n of one thing. The crawler's own work goes for less the more of it has been sold (../craft/resale.js)
  const priceOf=(row,n,keeper)=>row.good?account.saleOf(row.good,n,keeper.district):ownWork(gear.item(row.id))?account.ownSale(Array(n).fill(gear.item(row.id))).reduce((s,p)=>s+p,0):gearPrice(gear.item(row.id))*n;

  const byName=(a,b)=>a.name.localeCompare(b.name),rarity=r=>Math.max(0,RARITIES.indexOf(r.rarity));
  const ORDER={kind:(a,b)=>kindOrder(a.kind)-kindOrder(b.kind)||a.kind.localeCompare(b.kind)||rarity(b)-rarity(a)||byName(a,b),name:byName,
    worth:(a,b)=>(b.price??b.worth)-(a.price??a.worth)||byName(a,b),keeps:(a,b)=>(a.left??1e9)-(b.left??1e9)||byName(a,b)};
  // what is carried, or with a keeper what they would take of it
  function rows({sort=S.sort,tag='',keeper=null}={}){
    let list=all();
    if(keeper)list=list.filter(r=>takes(r,keeper)).map(r=>({...r,price:priceOf(r,1,keeper)}));
    if(tag)list=list.filter(r=>r.tags.includes(tag));
    return list.sort(ORDER[sort]||ORDER.kind);
  }
  // the tags among these rows, with how many things bear each: the kinds first in their order, then the rest by how many
  function tags(list){
    const n=new Map();for(const r of list)for(const t of r.tags)n.set(t,(n.get(t)||0)+r.n);
    return [...n].map(([tag,n])=>({tag,name:tagName(tag),n})).sort((a,b)=>kindOrder(a.tag)-kindOrder(b.tag)||b.n-a.n||a.name.localeCompare(b.name));
  }

  /* ---------- putting on and taking off ---------- */
  const find=key=>all().find(r=>r.key===key)||null;
  const slotOf=slot=>gear.slots().find(s=>s.slot===slot);
  // what comes off goes back where it belongs: one of the city's own wares among the goods, anything else among the gear
  const back=id=>{const w=wareOf(id);if(w&&gear.drop(id)&&!account.gift(w.good))gear.add(id)};
  function put(key){
    const r=find(key);if(!r?.wear)return {ok:false,why:'none'};
    const on=slotOf(r.wear),old=on.id;
    if(on.item?.locked)return {ok:false,why:'locked',name:on.item.name};
    const goods=key===goodKey(r.id),ware=goods?wornAs(r.id):null,id=goods?ware.id:r.id;
    // a thing out of the goods leaves room for the one it changes places with
    if(!goods&&old&&wareOf(old)&&account.room()<1)return {ok:false,why:'full'};
    if(goods){if(!account.take(r.id))return {ok:false,why:'none'};gear.add(id)}
    if(!gear.wear(id)){if(goods){gear.drop(id);account.gift(r.id)}return {ok:false,why:'none'}}
    if(old)back(old);
    gear.save();changed();
    return {ok:true,name:r.name,slot:r.wear,old:old?gear.item(old)?.name||'':''};
  }
  function off(slot){
    const s=slotOf(slot);if(!s?.id)return {ok:false,why:'none'};
    if(s.item?.locked)return {ok:false,why:'locked',name:s.item.name};
    if(wareOf(s.id)&&!s.item?.destroyOnUnequip&&account.room()<1)return {ok:false,why:'full'};
    const r=gear.off(slot);if(!r)return {ok:false,why:'none'};
    if(r!=='destroyed')back(s.id);
    gear.save();changed();
    return {ok:true,name:s.item?.name||'It',slot,destroyed:r==='destroyed'};
  }
  // a made thing as a row, for a keeper's side of the counter, and into the gear (bought, found or paid with)
  const rowOf=(id,standing=1)=>{const it=gear.item(id);return it&&{...gearRow(id,1),kept:false,price:asked(it,standing)}};
  function get(id){if(!gear.item(id))return false;gear.add(id);gear.save();changed();return true}
  function keep(key){const i=S.keep.indexOf(key);if(i>=0)S.keep.splice(i,1);else{S.keep.push(key);if(S.keep.length>KEEP_MAX)S.keep.shift()}store();return i<0}

  /* ---------- selling ---------- */
  const settled=(keeper,picks)=>picks.map(p=>{const r=find(p.key),n=Math.min(r?.n||0,Math.max(0,Math.floor(p.n)));return r&&n&&takes(r,keeper)?{r,n}:null}).filter(Boolean);
  // what these would bring, to the setil: goods of one kind sold from the pack and from the gear lower one price
  function sale(keeper,picks){
    const goods=new Map(),work=[];let n=0,setil=0;
    for(const q of settled(keeper,picks)){
      n+=q.n;
      if(q.r.good)goods.set(q.r.good,(goods.get(q.r.good)||0)+q.n);
      else if(ownWork(gear.item(q.r.id)))work.push(...Array(q.n).fill(gear.item(q.r.id)));
      else setil+=priceOf(q.r,q.n,keeper);
    }
    for(const p of account.ownSale(work))setil+=p;   // (in the order they will be sold in)
    for(const [id,k] of goods)setil+=account.saleOf(id,k,keeper.district);
    return {n,setil};
  }
  function sell(keeper,picks){
    let n=0,setil=0,xp=0,why='none';
    for(const {r,n:want} of settled(keeper,picks))for(let i=0;i<want;i++){
      if(r.good){
        const loose=r.key!==goodKey(r.id),q=account.sell(r.good,keeper.district,{loose});
        if(!q.ok){why=q.why;break}
        if(loose)gear.drop(r.id);
        setil+=q.price;xp+=q.xp;
      }else{
        if(!account.deals(keeper.district)){why='noTrade';break}
        if(!gear.drop(r.id))break;
        const it=gear.item(r.id);
        if(ownWork(it))setil+=account.sellOwn(it);else{const p=priceOf(r,1,keeper);account.earn(p);setil+=p}
      }
      n++;
    }
    if(n){gear.save();changed()}
    return n?{ok:true,n,setil,xp}:{ok:false,n:0,setil:0,xp:0,why};
  }
  return {
    rows,tags,slots:gear.slots,put,off,keep,rowOf,get,sale,sell,gear,account,kindName,slotName,
    buys:keeper=>all().some(r=>takes(r,keeper)),
    get sort(){return S.sort},nextSort(){const i=SORTS.findIndex(([k])=>k===S.sort);S.sort=SORTS[(i+1)%SORTS.length][0];store();return S.sort},
    get used(){return CAPACITY-account.room()},capacity:CAPACITY,
    get weapon(){return gear.weapon},get crawler(){return gear.crawler},
  };
}
