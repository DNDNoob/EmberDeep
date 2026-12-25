// The market at work in a visit (docs/aritor-trade.md): the market day, what the slates and boards say to this player's merchant rank, a press
// on a slate, what it teaches, and news for the gossip. The rules are market.js, stories.js, forecast.js and account.js, the words are
// views.js, what is drawn and aimed at is slates.js. No page but the canvases, so node can trade headless.
//   createTrade({P,life,saved,save,salt,base,sky,clock,skills,say,snd,purse,takeGems,giveGems,standing,willTrade,learn,materials,scene,document}) ->
//     {update(dt,me,ctx),setWorld(salt,base),aimed,used,salt,day,base,number,account,skills,market,slates,dispose}
//   salt,base: a party's market, if one is already there. sky: the sky's day on entry, if known. clock: the city's saved day (../clock.js).
//   running: the sky's day is the city's own running day (../clock.js createCityTime), so it is the market's day too
//   me: {x,y,z,yaw,pitch,press,crouch}   ctx: {day (the sky's),hour,watching,busy (the press is wanted by something else),aloft}
//   standing() -> the price factor, willTrade() -> will anybody deal with them, learn(news,at) -> into the city's gossip
import {createMarket} from './market.js';
import {createAccount,XP} from './account.js';
import {GOODS,goodsFor} from './goods.js';
import {REGIONS} from './regions.js';
import {coinWords} from './coins.js';
import {createSlates} from './slates.js';
import {tradeTitle} from './titles.js';
import {stories} from './stories.js';
import {prepare,ready,needed} from './forecast.js';
import {newsView,priceView,slateNote,slateRows,short} from './views.js';
import {EVENTS,eventDef} from './world-events.js';
import {createSkills,SKILLS} from '../skills.js';
import {skyState} from '../hours.js';
import {createClock} from '../clock.js';
import {GEM_SETIL,GEM_BACK} from '../config.js';

export const SAVE_KEY='aritorTrade';
export const validSalt=n=>Number.isInteger(n)&&n>=0&&n<=1e6;
export const validDay=n=>Number.isInteger(n)&&n>=0&&n<=1e7;
// the sky's day when the dial has not been turned: a party's market is told as the day it stood at then
export const FIRST_SKY_DAY=Math.floor(skyState(0).t);
const EYE=1.6,SEEN=4,READ_NEWS=5,SLICE=1.5;
const WHY={poor:'You have not enough coin.',full:'Your pack is full.',none:'You have none of that to sell.',noTrade:'The keeper will not trade with you.',shut:'No trading just now.'};
const CHANGE_WHY={poor:{buyCoins:'You have no gem to change.',buyGem:'You have not enough coin for a gem.'},shut:{buyGem:'Nobody will part with another gem this visit.'},full:{buyCoins:'Your purse will hold no more.'}};

export function createTrade({P,life,saved=null,save=()=>{},salt=null,base=null,sky=null,running=false,clock=createClock(),skills=createSkills(),say=()=>{},snd=()=>{},purse=()=>0,
  takeGems=()=>false,giveGems=()=>{},standing=()=>1,willTrade=()=>true,learn=()=>{},materials,scene,document}){
  const account=createAccount({saved,market:null,day:null,standing,willTrade,purse,takeGems,giveGems});
  // one lasting market a player: the salt fixed at the first visit (an older save: its count of visits), and days that only go forward
  const own=account.world,ownSalt=own?own.salt:account.visits%1e6;
  let seed=validSalt(salt)?salt:ownSalt,shared=validDay(base)?base:null,market=createMarket({salt:seed});account.setMarket(market);
  // the only place that decides the market day, from the sky's. With the city's clock running they are one and the same day (a visit opens on the
  // morning after the last, and a party shares its time); only a party's market of an older client stands off by its own amount.
  let offset=null,skyNow=null;
  function marketDay(skyDay){
    skyNow=skyDay;
    // a party's day, or the day after the last one: the city's saved day, or the account's where that is missing or behind
    if(offset===null)offset=shared!==null?shared-FIRST_SKY_DAY:running?0:Math.max(Math.floor(Math.max(clock.loadDay()??-1,own?.day??-1))+1,skyDay)-skyDay;
    return skyDay+offset;
  }
  const slates=createSlates({P,materials,scene,document});
  let day=null,number=1,title='',paper=[],aimed=null,used=false,pickIn=0,lookIn=0,fresh=true,news=true,hot='',work=null,known=false,boards=true,drawn=-1;
  const seen=new Set();
  const persist=()=>save(account.data()),rank=()=>skills.rank('merchant');

  function writeBoards(){
    const at={market,paper,day,rank:rank(),title,ready:known};
    slates.boards(priceView(at));slates.news(newsView(at));boards=false;
  }
  // near a news board, on its written side and facing it
  const facing=(b,me)=>{const dx=b.x-me.x,dz=b.z-me.z,d=Math.hypot(dx,dz);
    return d<READ_NEWS&&dx*Math.sin(b.yaw)+dz*Math.cos(b.yaw)>0&&(dx*Math.sin(me.yaw)-dz*Math.cos(me.yaw))/(d||1)>0.7};
  // a rise in rank is told once, since a rank is only reached once
  function gain(n){
    const up=skills.earn('merchant',n);if(!up)return;
    const s=SKILLS.merchant;say(s.name+' rank '+up+': '+s.ranks[up]+'. You can now see '+s.shows[up]+'.',6);snd('levelUp');
    fresh=boards=true;
  }
  function view(spot,cell,row){
    const district=spot.district,level=rank(),good=row>=0?goodsFor(spot.trade)[row]??null:null;
    return {title:tradeTitle(spot.trade),rows:slateRows({market,account,day,rank:level,trade:spot.trade,district}),
      note:slateNote({market,day,rank:level,number,good,district,ready:known}),
      setil:coinWords(account.setil),gems:purse(),coins:['1 gem → '+GEM_SETIL+' setil',GEM_BACK+' setil → 1 gem'],refused:!willTrade(),hot:cell};
  }
  const show=()=>{for(const slot of slates.slots)if(slot.spot){const here=aimed?.slot===slot;slates.show(slot,view(slot.spot,here?aimed.cell?.id||'':'',here?aimed.row:-1))}};
  function turn(d){
    day=d;account.setWorld(ownSalt,d);
    number=Math.max(1,d-account.world.first+1);title='Market day '+number;
    fresh=boards=news=true;seen.clear();
    const {spoiled}=account.setDay(d);
    // the city's day goes with it, never behind the account's own (a party's day may be an earlier one)
    clock.saveDay(account.world.day);
    paper=stories(market,d);
    // the forecast tables: today's first, then all the rest, a little each frame
    const today=needed(market,d);known=today.every(ready);
    work=prepare([...today,...EVENTS.map(e=>e.id)]);
    if(spoiled.length)say('Gone off in your pack: '+spoiled.map(short).join(', ')+'.',5);
    persist();
  }
  // a party's market: its salt, and the day it stood at on the sky's first day
  function setWorld(n,b){
    if(!validSalt(n))return;
    const next=validDay(b)?b:null;
    if(n===seed&&(next===null||next===shared||offset!==null&&next===FIRST_SKY_DAY+offset))return;
    if(next!==null){shared=next;offset=null}
    if(n!==seed){seed=n;market=createMarket({salt:n});account.setMarket(market)}
    day=null;
  }
  function refuse(line){snd('seal');say(line,3.5)}
  function press(a,me){
    const {spot,cell}=a,id=goodsFor(spot.trade)[cell.row];
    life?.attend?.(spot.key,me.x,me.z,5);
    let xp=0;
    if(cell.act==='buy'||cell.act==='sell'){
      const r=account[cell.act](id,spot.district);
      if(!r.ok)return refuse(WHY[r.why]||WHY.shut);
      snd(cell.act==='buy'?'key':'ding');
      xp=r.xp||(r.first?XP.firstBuy:0);
    }else{
      if(!willTrade())return refuse(WHY.noTrade);
      const r=account.change(cell.act);
      if(!r.ok)return refuse(CHANGE_WHY[r.why]?.[cell.act]||WHY.shut);
      snd('gem');
    }
    account.see(spot.trade,spot.district,title);persist();fresh=true;
    gain(xp);
  }
  // the news is read: the day's lesson (a later day only), the paper as it stands to this reader and the places it speaks of, for the
  // journal (an earlier day's too, where a party has turned the day back)
  function read(){
    const taught=account.read(day);
    if(taught)gain(XP.paper);
    const changed=account.keepPaper({title,stories:newsView({market,paper,day,rank:rank(),title,ready:known}).stories});
    if(!taught&&!changed)return;
    const named=new Set();for(const s of paper){if(s.event)for(const r in eventDef(s.event).regions)named.add(r);
      for(const r in REGIONS)if(s.key.endsWith(':short:'+r))named.add(r)}
    account.seeRegions(market.shipments(day).filter(s=>named.has(s.id)),title);persist();
  }

  function update(dt,me,ctx={}){
    used=false;
    if(ctx.watching){aimed=null;return}
    const today=marketDay(ctx.day);
    if(today!==day)turn(today);
    if(work){
      const t=performance.now();do{if(work.next().done){work=null;break}}while(performance.now()-t<SLICE);
      if(!known&&needed(market,day).every(ready)){known=true;fresh=boards=true}
    }
    // what the world is doing, and what is said of it, goes round the keepers (learn sees to it that each thing does so once)
    if(news){news=false;for(const n of market.news(day))learn(n,me)}
    if((pickIn-=dt)<=0){pickIn=0.25;slates.pick(me,ctx.hour)}
    // the look from the eye; a crouch is for other business, and a shop's slate is read from inside it
    let look=null;
    if(!ctx.busy&&!ctx.aloft&&!me.crouch){
      const cp=Math.cos(me.pitch),dir=[Math.sin(me.yaw)*cp,Math.sin(me.pitch),-Math.cos(me.yaw)*cp],inside=P.storeAt?.(me.x,me.z)||null;
      look=slates.aim([me.x,me.y+EYE,me.z],dir);
      if(look&&(look.spot.store||null)!==inside)look=null;
    }
    aimed=look&&(look.cell||look.row>=0)?look:null;
    const at=aimed?aimed.spot.key+' '+(aimed.cell?.id||aimed.row):'';
    if((lookIn-=dt)<=0||fresh||at!==hot){
      lookIn=0.25;fresh=false;hot=at;
      show();
      // prices read are prices remembered (the journal's Trade tab)
      let got=false;
      for(const {spot} of slates.slots){if(!spot||seen.has(spot.key))continue;const dx=spot.x-me.x,dz=spot.z-me.z,d=Math.hypot(dx,dz);
        if(look?.spot===spot||d<SEEN&&(dx*Math.sin(me.yaw)-dz*Math.cos(me.yaw))/(d||1)>0.7&&(spot.store||null)===(P.storeAt?.(me.x,me.z)||null)){seen.add(spot.key);account.see(spot.trade,spot.district,title);got=true}}
      if(got)persist();
      // and so is what the news board says
      if(!ctx.aloft&&!P.storeAt?.(me.x,me.z)&&(P.shipBoards||[]).some(b=>facing(b,me)))read();
    }
    if(me.press&&aimed?.cell){used=true;press(aimed,me);lookIn=0;show()}
    if(boards||rank()!==drawn){drawn=rank();writeBoards()}
    slates.flush(aimed?.slot);
  }
  persist();
  return {update,setWorld,account,skills,slates,get market(){return market},get salt(){return seed},
    get day(){return day},get number(){return number},
    // what a party is told: the market day as it stood on the sky's first day
    get base(){return offset!==null?FIRST_SKY_DAY+offset:shared!==null?shared:(sky!==null?marketDay(sky)-sky+FIRST_SKY_DAY:null)},
    get aimed(){return !!aimed?.cell},get used(){return used},
    dispose(){persist();slates.dispose()}};
}
