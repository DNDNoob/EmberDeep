// The market at work in a visit (docs/aritor-trade.md): the day, what the slates and boards say, a press on a slate, and news of wars and
// shortages for the gossip. The rules are market.js and account.js, what is drawn and aimed at is slates.js. No page but the canvases, so
// node can trade headless.
//   createTrade({P,life,saved,save,salt,say,snd,purse,takeGems,giveGems,standing,willTrade,learn,materials,scene,document}) ->
//     {update(dt,me,ctx),setSalt(n),aimed,used,salt,account,market,slates,dispose}
//   me: {x,y,z,yaw,pitch,press,crouch}   ctx: {day,title,hour,watching,busy (the press is wanted by something else),aloft}
//   standing() -> the price factor, willTrade() -> will anybody deal with them, learn(news,at) -> into the city's gossip
import {createMarket} from './market.js';
import {createAccount} from './account.js';
import {GOODS,goodsFor} from './goods.js';
import {coinWords,coinShort} from './coins.js';
import {createSlates} from './slates.js';
import {tradeTitle} from './titles.js';
import {GEM_SETIL,GEM_BACK} from '../config.js';

export const SAVE_KEY='aritorTrade';
export const validSalt=n=>Number.isInteger(n)&&n>=0&&n<=1e6;
const EYE=1.6,SEEN=4,READ_SHIPS=5;
const WHY={poor:'You have not enough coin.',full:'Your pack is full.',none:'You have none of that to sell.',noTrade:'The keeper will not trade with you.',shut:'No trading just now.'};
const CHANGE_WHY={poor:{buyCoins:'You have no gem to change.',buyGem:'You have not enough coin for a gem.'},shut:{buyGem:'Nobody will part with another gem this visit.'},full:{buyCoins:'Your purse will hold no more.'}};
const short=id=>GOODS[id].name.split(', ')[0];

export function createTrade({P,life,saved=null,save=()=>{},salt=null,say=()=>{},snd=()=>{},purse=()=>0,takeGems=()=>false,giveGems=()=>{},
  standing=()=>1,willTrade=()=>true,learn=()=>{},materials,scene,document}){
  const account=createAccount({saved,market:null,day:0,standing,willTrade,purse,takeGems,giveGems});
  // until the city keeps its date between visits, each visit has its own market: the count of them
  let seed=validSalt(salt)?salt:account.visits%1e6,market=createMarket({salt:seed});account.setMarket(market);
  const slates=createSlates({P,materials,scene,document});
  let day=null,title='',aimed=null,used=false,pickIn=0,lookIn=0,fresh=true,news=true,hot='',shipsRead=false;
  const seen=new Set();
  const persist=()=>save(account.data());

  const boardView=()=>{const m=market.movers(day,4),row=q=>({name:short(q.id),pct:Math.abs(q.pct)});
    return {date:title,up:m.up.map(row),down:m.down.map(row),news:market.events(day).map(e=>e.text)}};
  const writeBoards=()=>{slates.boards(boardView());slates.ships({date:title,rows:market.shipments(day)})};
  // near a shipments board, on its written side and facing it
  const facing=(b,me)=>{const dx=b.x-me.x,dz=b.z-me.z,d=Math.hypot(dx,dz);
    return d<READ_SHIPS&&dx*Math.sin(b.yaw)+dz*Math.cos(b.yaw)>0&&(dx*Math.sin(me.yaw)-dz*Math.cos(me.yaw))/(d||1)>0.7};
  function view(spot,cell){
    const district=spot.district;
    return {title:tradeTitle(spot.trade),
      rows:goodsFor(spot.trade).map(id=>{const q=account.quote(id,district);return {name:GOODS[id].name,trend:q.trend,buy:coinShort(q.buy),sell:coinShort(q.sell),have:q.have}}),
      setil:coinWords(account.setil),gems:purse(),coins:['1 gem → '+GEM_SETIL+' setil',GEM_BACK+' setil → 1 gem'],refused:!willTrade(),hot:cell};
  }
  function turn(d,t){
    day=d;title=t;fresh=true;news=true;shipsRead=false;seen.clear();
    const {spoiled}=account.setDay(d);
    if(spoiled.length)say('Gone off in your pack: '+spoiled.map(short).join(', ')+'.',5);
    writeBoards();persist();
  }
  function setSalt(n){
    if(!validSalt(n)||n===seed)return;
    seed=n;market=createMarket({salt:n});account.setMarket(market);
    fresh=news=true;shipsRead=false;seen.clear();if(day!==null)writeBoards();
  }
  function refuse(line){snd('seal');say(line,3.5)}
  function press(a,me){
    const {spot,cell}=a,id=goodsFor(spot.trade)[cell.row];
    life?.attend?.(spot.key,me.x,me.z,5);
    if(cell.act==='buy'||cell.act==='sell'){
      const r=account[cell.act](id,spot.district);
      if(!r.ok)return refuse(WHY[r.why]||WHY.shut);
      snd(cell.act==='buy'?'key':'ding');
    }else{
      if(!willTrade())return refuse(WHY.noTrade);
      const r=account.change(cell.act);
      if(!r.ok)return refuse(CHANGE_WHY[r.why]?.[cell.act]||WHY.shut);
      snd('gem');
    }
    account.see(spot.trade,spot.district,title);persist();fresh=true;
  }

  function update(dt,me,ctx={}){
    used=false;
    if(ctx.watching){aimed=null;return}
    if(ctx.day!==day)turn(ctx.day,ctx.title||'');
    // what the world is doing goes round the keepers (learn sees to it that each thing does so once)
    if(news){news=false;for(const n of market.news(day))learn(n,me)}
    if((pickIn-=dt)<=0){pickIn=0.25;slates.pick(me,ctx.hour)}
    // the look from the eye; a crouch is for other business, and a shop's slate is read from inside it
    let look=null;
    if(!ctx.busy&&!ctx.aloft&&!me.crouch){
      const cp=Math.cos(me.pitch),dir=[Math.sin(me.yaw)*cp,Math.sin(me.pitch),-Math.cos(me.yaw)*cp],inside=P.storeAt?.(me.x,me.z)||null;
      look=slates.aim([me.x,me.y+EYE,me.z],dir);
      if(look&&(look.spot.store||null)!==inside)look=null;
    }
    aimed=look?.cell?look:null;
    const at=aimed?aimed.spot.key+' '+aimed.cell.id:'';
    if((lookIn-=dt)<=0||fresh||at!==hot){
      lookIn=0.25;fresh=false;hot=at;
      for(const slot of slates.slots)if(slot.spot)slates.show(slot,view(slot.spot,aimed?.slot===slot?aimed.cell.id:''));
      // prices read are prices remembered (the journal's Trade tab)
      let got=false;
      for(const {spot} of slates.slots){if(!spot||seen.has(spot.key))continue;const dx=spot.x-me.x,dz=spot.z-me.z,d=Math.hypot(dx,dz);
        if(look?.spot===spot||d<SEEN&&(dx*Math.sin(me.yaw)-dz*Math.cos(me.yaw))/(d||1)>0.7&&(spot.store||null)===(P.storeAt?.(me.x,me.z)||null)){seen.add(spot.key);account.see(spot.trade,spot.district,title);got=true}}
      if(got)persist();
      // and so is what the shipments board says
      if(!shipsRead&&!P.storeAt?.(me.x,me.z)&&(P.shipBoards||[]).some(b=>facing(b,me))){shipsRead=true;account.seeRegions(market.shipments(day),title);persist()}
    }
    if(me.press&&aimed){used=true;press(aimed,me);lookIn=0;for(const slot of slates.slots)if(slot.spot)slates.show(slot,view(slot.spot,aimed.slot===slot?aimed.cell.id:''));fresh=false}
    slates.flush(aimed?.slot);
  }
  persist();
  return {update,setSalt,account,slates,get market(){return market},get salt(){return seed},get aimed(){return !!aimed},get used(){return used},
    dispose(){persist();slates.dispose()}};
}
