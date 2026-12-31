// The market at work in a visit (docs/aritor-trade.md): the market day, what the slates and boards say to this player's merchant rank, a press
// on a slate, what it teaches, and the news as the player comes to hear it. The rules are market.js, stories.js, word.js, forecast.js,
// account.js and ../news-book.js, the words are views.js, what is drawn and aimed at is slates.js. No page but the canvases, so node can
// trade headless.
//   createTrade({P,life,saved,save,salt,base,sky,clock,skills,say,snd,purse,takeGems,giveGems,standing,willTrade,folk,news,saveNews,materials,scene,document}) ->
//     {update(dt,me,ctx),setWorld(salt,base),aimed,used,salt,day,base,number,account,skills,market,slates,word,news,dispose}
//   salt,base: a party's market, if one is already there. sky: the sky's day on entry, if known. clock: the city's saved day (../clock.js)
//   running: the sky's day is the city's own running day (../clock.js createCityTime), so it is the market's day too
//   me: {x,y,z,yaw,pitch,press,crouch}   ctx: {day (the sky's),hour,watching,busy (the press is wanted by something else),aloft}
//   keeper(me) -> the spot (slates.js) whose keeper is close enough to sell to, or null; changed(spot,xp,me): the bag (../bag/) did something with the pack
//   standing() -> the price factor, willTrade() -> will anybody deal with them
//   book: who lives here and how they are tied (people/book.js), news: the save 'ariNews', written through saveNews
//   word, for the townsfolk (people/society.js): {ask(personId) -> {line,story,via} they have that the player has not heard, or null (via:
//     the person they had it from, or ''); told(story,personId,via) -> words to put after the line ('' mostly); town(text,personId): a piece of the town's gossip as it was told}
import {createMarket} from './market.js';
import {createAccount,XP} from './account.js';
import {GOODS,goodsFor} from './goods.js';
import {coinWords} from './coins.js';
import {createSlates} from './slates.js';
import {tradeTitle} from './titles.js';
import {stories,SOURCES} from './stories.js';
import {createWord,boardStories} from './word.js';
import {createNewsBook,BOARD} from '../news-book.js';
import {prepare,ready,needed} from './forecast.js';
import {newsView,priceView,slateNote,slateRows,sellersOf,short} from './views.js';
import {EVENTS} from './world-events.js';
import {createSkills,SKILLS} from '../skills.js';
import {skyState} from '../hours.js';
import {createClock} from '../clock.js';
import {GEM_SETIL,GEM_BACK} from '../config.js';

export const SAVE_KEY='aritorTrade';
export const validSalt=n=>Number.isInteger(n)&&n>=0&&n<=1e6;
export const validDay=n=>Number.isInteger(n)&&n>=0&&n<=1e7;
// the sky's day when the dial has not been turned: a party's market is told as the day it stood at then
export const FIRST_SKY_DAY=Math.floor(skyState(0).t);
const EYE=1.6,KEEPER=2.8,SEEN=4,READ_NEWS=5,SLICE=1.5,LATER=7;
export const ADDED=' (Added to your journal.)';
const WHY={poor:'You have not enough coin.',full:'Your pack is full.',none:'You have none of that to sell.',noTrade:'The keeper will not trade with you.',shut:'No trading just now.'};
const CHANGE_WHY={poor:{buyCoins:'You have no gem to change.',buyGem:'You have not enough coin for a gem.'},shut:{buyGem:'Nobody will part with another gem this visit.'},full:{buyCoins:'Your purse will hold no more.'}};

export function createTrade({P,life,saved=null,save=()=>{},salt=null,base=null,sky=null,running=false,clock=createClock(),skills=createSkills(),say=()=>{},snd=()=>{},purse=()=>0,
  takeGems=()=>false,giveGems=()=>{},standing=()=>1,willTrade=()=>true,book=null,news=null,saveNews=()=>{},materials,scene,document}){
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
  const slates=createSlates({P,materials,scene,document}),sellers=sellersOf(slates.spots);
  let day=null,number=1,title='',aimed=null,used=false,pickIn=0,lookIn=0,fresh=true,hot='',work=null,known=false,boards=true,drawn=-1,later=null;
  const heard=createNewsBook({saved:news,save:saveNews});
  // who knows what of the day's news, from who they are and who they know (word.js)
  const mouth=book?createWord(book):null,folk=id=>book&&Object.hasOwn(book.people,id)?book.people[id]:null;
  const seen=new Set();
  const persist=()=>save(account.data()),rank=()=>skills.rank('merchant');

  function writeBoards(){
    const at={market,day,rank:rank(),title,ready:known};
    slates.boards(priceView(at));slates.news(newsView({...at,paper:boardStories(market,day)}));boards=false;
  }
  // what the player has heard is kept up: the forecast lines by rank, as the board would give them, and what is still current
  const linesOf=story=>{
    if(rank()>=2&&!known)return null;
    const q=newsView({market,paper:[story],day,rank:rank(),title,ready:known}).stories[0];
    return {lines:q.lines,trust:rank()>=5&&story.kind==='rumor'?SOURCES[story.source].trust:''};
  };
  const refresh=()=>heard.refresh(stories(market,day),day,linesOf);
  // near a news board, on its written side and facing it
  const facing=(b,me)=>{const dx=b.x-me.x,dz=b.z-me.z,d=Math.hypot(dx,dz);
    return d<READ_NEWS&&dx*Math.sin(b.yaw)+dz*Math.cos(b.yaw)>0&&(dx*Math.sin(me.yaw)-dz*Math.cos(me.yaw))/(d||1)>0.7};
  // a rise in rank is told once, since a rank is only reached once
  // (wait: the rise is told after a line that is being spoken)
  function gain(n,wait=0){
    const up=skills.earn('merchant',n);if(!up)return;
    const s=SKILLS.merchant,tell=()=>{say(s.name+' rank '+up+': '+s.ranks[up]+'. You can now see '+s.shows[up]+'.',6);snd('levelUp')};
    if(wait)later={t:wait,tell};else tell();
    fresh=boards=true;
  }
  function view(spot,cell,row){
    const district=spot.district,level=rank(),good=row>=0?goodsFor(spot.trade)[row]??null:null;
    return {title:tradeTitle(spot.trade),rows:slateRows({market,account,day,rank:level,trade:spot.trade,district}),
      note:slateNote({market,day,rank:level,number,good,district,sellers,ready:known,heard:stories(market,day).filter(s=>heard.has(s,day))}),
      setil:coinWords(account.setil),gems:purse(),coins:['1 gem → '+GEM_SETIL+' setil',GEM_BACK+' setil → 1 gem'],refused:!willTrade(),hot:cell};
  }
  const show=()=>{for(const slot of slates.slots)if(slot.spot){const here=aimed?.slot===slot;slates.show(slot,view(slot.spot,here?aimed.cell?.id||'':'',here?aimed.row:-1))}};
  // what a new day wants worked out, in small steps: first who has heard what, then the forecast tables
  function* dayWork(tables,d){if(mouth)yield* mouth.prepare(market,d);yield* tables}
  function turn(d){
    day=d;account.setWorld(ownSalt,d);
    number=Math.max(1,d-account.world.first+1);title='Market day '+number;
    fresh=boards=true;seen.clear();
    const {spoiled}=account.setDay(d);
    // the city's day goes with it, never behind the account's own (a party's day may be an earlier one)
    clock.saveDay(account.world.day);
    // the forecast tables: today's first, then all the rest, a little each frame
    const today=needed(market,d);known=today.every(ready);
    work=dayWork(prepare([...today,...EVENTS.map(e=>e.id)]),d);
    if(spoiled.length)say('Gone off in your pack: '+spoiled.map(short).join(', ')+'.',5);
    refresh();persist();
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
  // the keeper whose slate is looked at, or else the nearest one trading within a step or two: the one the bag sells to (../bag/)
  function keeper(me){
    const inside=P.storeAt?.(me.x,me.z)||null,far=s=>Math.hypot(s.x-me.x,s.z-me.z);
    if(aimed?.spot&&far(aimed.spot)<=KEEPER)return aimed.spot;
    return slates.slots.reduce((best,{spot,going,up})=>spot&&!going&&up>0&&(spot.store||null)===inside&&far(spot)<=KEEPER&&(!best||far(spot)<far(best))?spot:best,null);
  }
  // the pack has changed hands or shape elsewhere (../bag/): saved, and the slates written again. spot: whoever bought, xp: what it taught
  function changed(spot=null,xp=0,me=null){
    if(spot){if(me)life?.attend?.(spot.key,me.x,me.z,5);account.see(spot.trade,spot.district,title)}
    persist();fresh=true;lookIn=0;gain(xp);
  }
  /* ---------- the news, as it is heard ---------- */
  // somebody, or the board, has told a story: into the book, the places it names into the journal, and what it teaches
  function record(story,teller,wait=0){
    if(!heard.hear(story,teller,{day,number,source:SOURCES[story.source].name}))return false;
    refresh();
    if(story.regions.length){account.seeRegions(market.shipments(day).filter(s=>story.regions.includes(s.id)),title);persist()}
    gain(heard.earn(day,story.city?1:XP.story),wait);
    fresh=true;
    return true;
  }
  const word={
    ask(id){
      if(day===null||!folk(id))return null;
      const held=mouth.knows(market,day,id).find(q=>!heard.has(q.story,day));
      return held?{story:held.story,line:mouth.say(market,day,id,held),via:held.via}:null;
    },
    told(story,id,via=''){
      const p=day===null?null:folk(id);if(!p||!record(story,{name:p.name,role:p.role,from:folk(via)?.name},LATER))return '';
      snd('voxelLeaf',{vol:0.6});
      return heard.note()?ADDED:'';
    },
    town(text,id){const p=day===null?null:folk(id);if(p)heard.town(text,{name:p.name,role:p.role},number)},
  };
  // the board in the square is read
  function read(){
    let fresh_=false;for(const s of boardStories(market,day))fresh_=record(s,BOARD)||fresh_;
    if(!fresh_)return;
    snd('voxelLeaf',{vol:0.6});
    if(heard.note())say(ADDED.trim(),3.5);
  }

  function update(dt,me,ctx={}){
    used=false;
    if(ctx.watching){aimed=null;return}
    const today=marketDay(ctx.day);
    if(today!==day)turn(today);
    if(later&&(later.t-=dt)<=0){later.tell();later=null}
    if(work){
      const t=performance.now();do{if(work.next().done){work=null;break}}while(performance.now()-t<SLICE);
      if(!known&&needed(market,day).every(ready)){known=true;fresh=boards=true;refresh()}
    }
    if((pickIn-=dt)<=0){pickIn=0.25;slates.pick(me,ctx.hour)}
    slates.tick(dt);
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
    if(boards||rank()!==drawn){const rose=drawn>=0&&rank()!==drawn;drawn=rank();writeBoards();if(rose)refresh()}
    slates.flush(aimed?.slot);
  }
  persist();
  return {update,setWorld,account,standing,keeper,changed,title:tradeTitle,pay:n=>{const ok=account.pay(n);if(ok)persist();return ok},gift:id=>{const ok=account.gift(id);if(ok)persist();return ok},earn:n=>{account.earn(n);persist();fresh=true},skills,slates,word,news:heard,get market(){return market},get salt(){return seed},
    get day(){return day},get number(){return number},
    // what a party is told: the market day as it stood on the sky's first day
    get base(){return offset!==null?FIRST_SKY_DAY+offset:shared!==null?shared:(sky!==null?marketDay(sky)-sky+FIRST_SKY_DAY:null)},
    get aimed(){return !!aimed?.cell},get used(){return used},
    dispose(){persist();slates.dispose()}};
}
