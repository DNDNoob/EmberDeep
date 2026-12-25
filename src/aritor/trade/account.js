// One player's purse, goods and mark on the market (docs/aritor-trade.md): buying, selling, changing gems, and the save. Pure.
// Gems are the game's own and stay with it: purse, takeGems and giveGems are handed in.
import {GOODS,isGood,goodsFor,DISTRICT} from './goods.js';
import {REGIONS,STATES,isRegion} from './regions.js';
import {GEM_SETIL,GEM_BACK,GEMS_A_VISIT} from '../config.js';
import {clamp} from '../../lib/math.js';

export const CAPACITY=24,FADE_DAYS=6;
const MOST_SETIL=1e7,MOST_VISITS=1e9,TITLE_MAX=60,MARK_MAX=1.2;
const own=(o,k)=>!!o&&Object.prototype.hasOwnProperty.call(o,k);
const obj=v=>!!v&&typeof v==='object'&&!Array.isArray(v);
const num=(v,d=0)=>typeof v==='number'&&Number.isFinite(v)?v:d;
const int=(v,max,d=0)=>clamp(Math.floor(num(v,d)),0,max);
const place=d=>own(DISTRICT,d)?d:'other';
// how much of the city's stock one measure is: little of a bulk staple, more of a rare thing
export const unitShare=id=>clamp(0.028+GOODS[id].days*0.0011,0.03,0.06);

// lots: [id, how many, days in the pack]; mark: district -> {good: stock taken out (+) or put in (-)}; seen: good -> the price last looked at;
// regions: place -> {state,title}, what the shipments board last said of it and when
export const newAccount=()=>({v:1,setil:0,visits:0,lots:[],mark:{},seen:{},regions:{}});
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
    a.lots.push([l[0],n,age]);room-=n;
  }
  if(obj(saved.mark))for(const d of [...Object.keys(DISTRICT),'other']){
    if(!own(saved.mark,d)||!obj(saved.mark[d]))continue;
    for(const id of Object.keys(saved.mark[d])){
      const x=clamp(num(saved.mark[d][id]),-MARK_MAX,MARK_MAX);
      if(isGood(id)&&x)(a.mark[d]||(a.mark[d]={}))[id]=x;
    }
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
  return a;
}

export function createAccount({saved,market,day=0,standing=()=>1,willTrade=()=>true,purse=()=>0,takeGems=()=>false,giveGems=()=>{}}={}){
  const a=cleanAccount(saved);
  let M=market,today=Math.floor(num(day)),gemsOut=0;
  // days pass: food goes off, and the market forgets what was done to it
  function pass(days){
    const spoiled=[],fade=Math.exp(-days/FADE_DAYS);
    a.lots=a.lots.filter(l=>{l[2]+=days;const s=GOODS[l[0]].spoil;if(s&&l[2]>=s){if(!spoiled.includes(l[0]))spoiled.push(l[0]);return false}return true});
    for(const d in a.mark){
      for(const id in a.mark[d]){a.mark[d][id]*=fade;if(Math.abs(a.mark[d][id])<0.004)delete a.mark[d][id]}
      if(!Object.keys(a.mark[d]).length)delete a.mark[d];
    }
    return spoiled;
  }
  // a new visit is one day later; what went off in between is told at the first setDay
  let pending=obj(saved)&&saved.v===1?pass(1):[];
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
  function buy(id,district){
    if(!M)return no('shut');
    if(!willTrade(district))return no('noTrade');
    if(!isGood(id))return no('none');
    const price=quote(id,district).buy;
    if(a.setil<price)return no('poor',price);
    if(room()<1)return no('full',price);
    a.setil-=price;
    const lot=a.lots.find(l=>l[0]===id&&l[2]===0);
    if(lot)lot[1]++;else a.lots.push([id,1,0]);
    mark(id,district,1);
    return {ok:true,price};
  }
  function sell(id,district){
    if(!M)return no('shut');
    if(!willTrade(district))return no('noTrade');
    if(!count(id))return no('none');
    const price=quote(id,district).sell;
    // the oldest goes first
    const lot=a.lots.filter(l=>l[0]===id).sort((x,y)=>y[2]-x[2])[0];
    if(!--lot[1])a.lots.splice(a.lots.indexOf(lot),1);
    a.setil=Math.min(MOST_SETIL,a.setil+price);
    mark(id,district,-1);
    return {ok:true,price};
  }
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
    if(d>today){for(const id of pass(d-today))if(!spoiled.includes(id))spoiled.push(id);today=d}
    return {spoiled};
  }
  function see(trade,district,title=''){
    if(!M)return;
    for(const id of goodsFor(trade))a.seen[id]={price:quote(id,district).buy,day:Math.max(0,today),district:place(district),title:String(title).slice(0,TITLE_MAX)};
  }
  // the shipments board was read: what it said of each place (market.shipments)
  function seeRegions(list,title=''){
    for(const s of list)if(isRegion(s.id)&&own(STATES,s.state))a.regions[s.id]={state:s.state,title:titled(String(title))};
  }
  return {
    get setil(){return a.setil},get visits(){return a.visits},get day(){return today},get gemsLeft(){return GEMS_A_VISIT-gemsOut},spoiledOnEntry,
    goods,count,room,quote,buy,sell,change,setDay,see,seeRegions,setMarket:m=>{M=m},data:()=>JSON.parse(JSON.stringify(a))
  };
}
