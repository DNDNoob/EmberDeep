// One player's purse, goods and mark on the market (docs/aritor-trade.md): buying, selling, changing gems, and the save. Pure.
// Gems are the game's own and stay with it: purse, takeGems and giveGems are handed in.
import {GOODS,isGood,goodsFor,DISTRICT} from './goods.js';
import {REGIONS,STATES,isRegion} from './regions.js';
import {GEM_SETIL,GEM_BACK,GEMS_A_VISIT} from '../config.js';
import {FORMS} from '../items/parts.js';
import {ownPrice,ownSold} from '../craft/resale.js';
import {clamp} from '../../lib/math.js';

export const CAPACITY=24,FADE_DAYS=6;
// what teaches a merchant (docs/aritor-trade.md "Merchant skill"): profit above all, at so much a setil and no more than so much a sale;
// a good bought for the first time ever; and each story of the news first heard (../news-book.js; a city bit teaches 1, and a day only so much)
export const XP={setil:1,sale:12,firstBuy:4,story:2};
const MOST_SETIL=1e7,MOST_VISITS=1e9,MOST_DAY=1e7,TITLE_MAX=60,MARK_MAX=1.2,MOST_WORK=1000;
const own=(o,k)=>!!o&&Object.prototype.hasOwnProperty.call(o,k);
const obj=v=>!!v&&typeof v==='object'&&!Array.isArray(v);
const num=(v,d=0)=>typeof v==='number'&&Number.isFinite(v)?v:d;
const int=(v,max,d=0)=>clamp(Math.floor(num(v,d)),0,max);
const place=d=>own(DISTRICT,d)?d:'other';
// how much of the city's stock one measure is: little of a bulk staple, more of a rare thing
export const unitShare=id=>clamp(0.028+GOODS[id].days*0.0011,0.03,0.06);

// lots: [id, how many, days in the pack, what was paid for each]; tried: goods ever bought; world: the player's own market, its salt, the last market day seen and the first one;
// mark: district -> {good: stock taken out (+) or put in (-)}; work: how much of the crawler's own work has been sold lately (../craft/resale.js); seen: good -> the price last looked at;
// regions: place -> {state,title}, how much was coming from it when news last named it, and when
export const newAccount=()=>({v:1,setil:0,visits:0,lots:[],mark:{},work:{all:0,shape:{}},seen:{},regions:{},tried:{},world:null});
const titled=t=>typeof t==='string'?t.replace(/[\u0000-\u001f<>]/g,' ').slice(0,TITLE_MAX):'';
// a saved account is untrusted: whatever does not make sense is dropped
export function cleanAccount(saved){
  const a=newAccount();
  if(!obj(saved)||saved.v!==1)return a;
  a.setil=int(saved.setil,MOST_SETIL);
  a.visits=int(saved.visits,MOST_VISITS);
  let room=CAPACITY;
  for(const l of Array.isArray(saved.lots)?saved.lots.slice(0,200):[]){
    if(!Array.isArray(l)||!isGood(l[0]))continue;
    const n=int(l[1],room),age=int(l[2],10000),spoil=GOODS[l[0]].spoil;
    if(!n||spoil&&age>=spoil)continue;
    const paid=int(l[3],MOST_SETIL);
    a.lots.push(paid?[l[0],n,age,paid]:[l[0],n,age]);room-=n;a.tried[l[0]]=1;
  }
  if(obj(saved.mark))for(const d of [...Object.keys(DISTRICT),'other']){
    if(!own(saved.mark,d)||!obj(saved.mark[d]))continue;
    for(const id of Object.keys(saved.mark[d])){
      const x=clamp(num(saved.mark[d][id]),-MARK_MAX,MARK_MAX);
      if(isGood(id)&&x)(a.mark[d]||(a.mark[d]={}))[id]=x;
    }
  }
  if(obj(saved.work)){
    a.work.all=clamp(num(saved.work.all),0,MOST_WORK);
    if(obj(saved.work.shape))for(const k of Object.keys(saved.work.shape)){const n=clamp(num(saved.work.shape[k]),0,MOST_WORK);if(own(FORMS,k)&&n)a.work.shape[k]=n}
  }
  if(obj(saved.seen))for(const id of Object.keys(saved.seen)){
    const s=saved.seen[id];
    if(!isGood(id)||!obj(s))continue;
    a.seen[id]={price:int(s.price,MOST_SETIL),day:int(s.day,MOST_VISITS),district:place(s.district),title:titled(s.title)};
  }
  if(obj(saved.regions))for(const id of Object.keys(REGIONS)){
    const r=own(saved.regions,id)&&saved.regions[id];
    if(obj(r)&&isRegion(id)&&typeof r.state==='string'&&own(STATES,r.state))a.regions[id]={state:r.state,title:titled(r.title)};
  }
  if(obj(saved.tried))for(const id of Object.keys(saved.tried))if(isGood(id))a.tried[id]=1;
  const w=saved.world;
  if(obj(w)&&Number.isInteger(w.salt)&&w.salt>=0&&w.salt<=1e6&&Number.isInteger(w.day)&&w.day>=0&&w.day<=MOST_DAY)
    a.world={salt:w.salt,day:w.day,first:int(w.first,w.day,w.day)};
  return a;
}

export function createAccount({saved,market,day=0,standing=()=>1,willTrade=()=>true,purse=()=>0,takeGems=()=>false,giveGems=()=>{}}={}){
  const a=cleanAccount(saved);
  // today: the market day prices are asked of. high: the latest one seen, which alone ages the pack (null until the first is told)
  const start=a.world?.day??(day===null?null:Math.floor(num(day)));
  let M=market,today=start??0,high=start,gemsOut=0;
  // days pass: food goes off, and the market forgets what was done to it. The crawler's own work is another matter: however far one leap or
  // return goes, it is forgotten by one day of it at most (days that run turn one at a time), or the dial would sell the same pile again
  function pass(days){
    const spoiled=[],fade=Math.exp(-days/FADE_DAYS),own=Math.exp(-Math.min(days,1)/FADE_DAYS);
    a.lots=a.lots.filter(l=>{l[2]+=days;const s=GOODS[l[0]].spoil;if(s&&l[2]>=s){if(!spoiled.includes(l[0]))spoiled.push(l[0]);return false}return true});
    for(const d in a.mark){
      for(const id in a.mark[d]){a.mark[d][id]*=fade;if(Math.abs(a.mark[d][id])<0.004)delete a.mark[d][id]}
      if(!Object.keys(a.mark[d]).length)delete a.mark[d];
    }
    a.work.all*=own;if(a.work.all<0.004)a.work.all=0;
    for(const k in a.work.shape){a.work.shape[k]*=own;if(a.work.shape[k]<0.004)delete a.work.shape[k]}
    return spoiled;
  }
  // a new visit is a later day. A save that knows its day counts from there at the first setDay; an older one counts one day now.
  // What went off in between is told at the first setDay
  let pending=!a.world&&obj(saved)&&saved.v===1?pass(1):[];
  const spoiledOnEntry=pending.slice();
  a.visits=Math.min(MOST_VISITS,a.visits+1);

  const count=id=>a.lots.reduce((n,l)=>n+(l[0]===id?l[1]:0),0);
  const room=()=>CAPACITY-a.lots.reduce((n,l)=>n+l[1],0);
  const goods=()=>{
    const by=new Map();
    for(const [id,n,age] of a.lots){
      const g=by.get(id)||by.set(id,{id,n:0,fresh:GOODS[id].spoil?1:null}).get(id);
      g.n+=n;
      if(GOODS[id].spoil)g.fresh=Math.min(g.fresh,clamp(1-age/GOODS[id].spoil,0,1));
    }
    return [...by.values()];
  };
  const terms=(id,district)=>({district,pressure:a.mark[place(district)]?.[id]||0,standing:standing(district)});
  function quote(id,district){
    if(!isGood(id)||!M)return {buy:0,sell:0,trend:0,have:0};
    const t=terms(id,district);
    // A keeper pays for the stock as it will stand once they have the thing: the very price it was bought at, less their cut. So a sale
    // never earns back a purchase here, however many of each and whatever floor, rounding or reputation is in play. The hair below keeps
    // float dust in the mark from landing on the dearer side of a rounding.
    const after={...t,pressure:t.pressure-unitShare(id)-1e-9};
    return {buy:M.price(id,today,t),sell:M.sellPrice(id,today,after),trend:M.trend(id,today),have:count(id)};
  }
  const mark=(id,district,way)=>{
    const d=place(district),m=a.mark[d]||(a.mark[d]={});
    m[id]=clamp((m[id]||0)+way*unitShare(id),-MARK_MAX,MARK_MAX);
  };
  const no=(why,price=0)=>({ok:false,price,why});
  // the oldest of a thing goes first; and one out of a lot
  const oldest=id=>a.lots.filter(l=>l[0]===id).sort((x,y)=>y[2]-x[2])[0];
  const out=lot=>{if(!--lot[1])a.lots.splice(a.lots.indexOf(lot),1)};
  function buy(id,district){
    if(!M)return no('shut');
    if(!willTrade(district))return no('noTrade');
    if(!isGood(id))return no('none');
    const price=quote(id,district).buy;
    if(a.setil<price)return no('poor',price);
    if(room()<1)return no('full',price);
    a.setil-=price;
    // one with the last lot only when nothing differs, so that lots stay in the order they were bought
    const lot=a.lots[a.lots.length-1];
    if(lot&&lot[0]===id&&lot[2]===0&&lot[3]===price)lot[1]++;else a.lots.push([id,1,0,price]);
    mark(id,district,1);
    const first=!a.tried[id];a.tried[id]=1;
    return {ok:true,price,first};
  }
  // loose: the thing itself lies elsewhere (a sword among the crawler's gear, ../bag/): only the price, the coin and the mark on the market are dealt with
  function sell(id,district,{loose=false}={}){
    if(!M)return no('shut');
    if(!willTrade(district))return no('noTrade');
    if(!isGood(id)||!loose&&!count(id))return no('none');
    const price=quote(id,district).sell;
    let xp=0;
    if(!loose){
      const lot=oldest(id);
      // profit is measured against the dearest still carried, so that selling a cheap one first out of a run of buying teaches nothing
      const dearest=a.lots.reduce((m,l)=>l[0]===id?Math.max(m,l[3]||0):m,0);
      xp=lot[3]&&price>dearest?Math.min(XP.sale,XP.setil*(price-dearest)):0;
      out(lot);
    }
    a.setil=Math.min(MOST_SETIL,a.setil+price);
    mark(id,district,-1);
    return {ok:true,price,xp};
  }
  // what the keeper would pay for n of a thing, one after another: each sale lowers the next
  function saleOf(id,n,district){
    if(!isGood(id)||!M)return 0;
    const t=terms(id,district),unit=unitShare(id);let sum=0,p=t.pressure;
    for(let i=0;i<n;i++){sum+=M.sellPrice(id,today,{...t,pressure:p-unit-1e-9});p=clamp(p-unit,-MARK_MAX,MARK_MAX)}
    return sum;
  }
  // what n of a thing would cost, one after another: each one bought makes the next dearer
  function costOf(id,n,district){
    if(!isGood(id)||!M)return 0;
    const t=terms(id,district),unit=unitShare(id);let sum=0,p=t.pressure;
    for(let i=0;i<n;i++){sum+=M.price(id,today,{...t,pressure:p});p=clamp(p+unit,-MARK_MAX,MARK_MAX)}
    return sum;
  }
  // the crawler's own work, lying with their gear (like a loose sale): what a keeper would give for each of these, one after another, and selling one
  function ownSale(items){
    const counts={all:a.work.all,shape:{...a.work.shape}};
    return items.map(it=>{const p=ownPrice(it,counts);ownSold(it,counts);return p});
  }
  function sellOwn(it){const p=ownPrice(it,a.work);ownSold(it,a.work);a.setil=Math.min(MOST_SETIL,a.setil+p);return p}
  // one taken out of the pack to be worn: the freshest-bought, so that what is left to sell is the oldest
  const take=id=>{const held=a.lots.filter(l=>l[0]===id);if(!held.length)return false;out(held[held.length-1]);return true};
  // so many setil for something that is not goods (a ferry's fare)
  // one of a thing for nothing (what the Bard leaves behind); false when there is no room for it
  const gift=id=>{if(!isGood(id)||room()<1)return false;a.lots.push([id,1,0,0]);return true};
  const pay=n=>{n=int(n,MOST_SETIL);if(a.setil<n)return false;a.setil-=n;return true};
  // setil earned by something other than selling (a job's pay)
  const earn=n=>{a.setil=Math.min(MOST_SETIL,a.setil+int(n,MOST_SETIL))};
  // 'buyCoins': a gem for setil. 'buyGem': setil for a gem back, only so many a visit
  function change(which){
    if(which==='buyCoins'){
      if(a.setil+GEM_SETIL>MOST_SETIL)return {ok:false,why:'full'};
      if(!(purse()>=1)||!takeGems(1))return {ok:false,why:'poor'};
      a.setil+=GEM_SETIL;return {ok:true};
    }
    if(which==='buyGem'){
      if(gemsOut>=GEMS_A_VISIT)return {ok:false,why:'shut'};
      if(a.setil<GEM_BACK)return {ok:false,why:'poor'};
      a.setil-=GEM_BACK;gemsOut++;giveGems(1);return {ok:true};
    }
    return {ok:false,why:'none'};
  }
  function setDay(d){
    d=Math.floor(num(d,today));
    const spoiled=pending;pending=[];
    // turning back never makes anything fresh again, and the same days are not counted twice
    if(high!==null&&d>high)for(const id of pass(d-high))if(!spoiled.includes(id))spoiled.push(id);
    today=d;high=high===null?d:Math.max(high,d);
    if(a.world)a.world.day=Math.max(a.world.day,high);
    return {spoiled};
  }
  function see(trade,district,title=''){
    if(!M)return;
    for(const id of goodsFor(trade))a.seen[id]={price:quote(id,district).buy,day:Math.max(0,today),district:place(district),title:String(title).slice(0,TITLE_MAX)};
  }
  // news named these places: how each one's shipments stand (market.shipments)
  function seeRegions(list,title=''){
    for(const s of list)if(isRegion(s.id)&&own(STATES,s.state))a.regions[s.id]={state:s.state,title:titled(String(title))};
  }
  // the player's own market: set down once, the day kept up by setDay
  function setWorld(salt,d){if(!a.world)a.world={salt,day:high=Math.max(d,high??d),first:d}}
  return {
    setWorld,get world(){return a.world&&{...a.world}},
    get setil(){return a.setil},get visits(){return a.visits},get day(){return today},get gemsLeft(){return GEMS_A_VISIT-gemsOut},spoiledOnEntry,
    goods,count,room,quote,buy,sell,saleOf,costOf,ownSale,sellOwn,take,deals:district=>!!M&&willTrade(district),gift,pay,earn,change,setDay,see,seeRegions,setMarket:m=>{M=m},data:()=>JSON.parse(JSON.stringify(a))
  };
}
