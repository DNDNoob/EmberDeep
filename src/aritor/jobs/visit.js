// The jobs in a visit (docs/aritor.md "Jobs"): the engine (engine.js) wired to the city, the board in the Public Square, the bookstalls' tomes,
// the day's troubles and the party's shared list, the storyteller in a harbor tavern, and the passers-by who become persons when stopped.
// room.js makes one visit's worth and calls update before the market and the townsfolk (a job's press comes first) and after them (the crowd).
//   createVisit({P,C,o,A,S,book,self,society,trade,skills,clock,stage,document}) ->
//     {update(dt,me,ctx),after(dt,me,ctx),aimed,used,label,onDay(day),recv(list),onHeard(key),speech(id,line),engine,dispose}
//   made() -> what a job pays with besides coin (../items/): {prize(job) -> id|null, name(id), seen(ids), award(id) -> name}, or null
//   me: {x,y,z,yaw,pitch,fx,fz,press}   ctx: {busy,aloft,hold}
import {createJobs} from './engine.js';
import {placeState,changed,cleanPlaces,merge,showPlaces,blank} from './places-state.js';
import {createTongues,TONGUES_KEY} from './tongues.js';
import {SAVE_KEY,rewardOf} from './rules.js';
import {newDay,ripen,cleanJob,fair} from './made.js';
import {makeTale,IDEAS,THEMES} from './story.js';
import {MADE_KEY,MADE_MAX,canStop,writePerson,retell,join,cleanMade} from '../people/made.js';
import {createPanel,hitPanel,paperAt,drawBoard,drawSheet,SHEET,SHEET_PX,BOARD_PX,SLOTS,LEAVE} from './board.js';
import {storePlan,storeToWorld} from '../stores.js';
import {createExchange,newMemory,cleanMemory,noteTurn,greeting} from '../../conversation.js';

const AGAIN=8,TELLER_KEY='ariTeller',STOP=2.2,SEE=60;
const secs=t=>Math.max(3.5,Math.min(11,2.4+t.length*0.06));

// the board nearest the square is the job board; the wanted posters go on the others
export function jobBoard(P){
  const s=P.place('square'),list=P.boards||[];
  return list.reduce((best,b)=>!best||Math.hypot(b.x-s.x,b.z-s.z)<Math.hypot(best.x-s.x,best.z-s.z)?b:best,null);
}
// people met in the crowd, back into the book before anybody reads it
export function loadFolk(o,book){const list=cleanMade(o.load?.(MADE_KEY,null));for(const r of list){join(book,r);if(r.spot)book.at[r.spot]=r.id}return list}

// the harbor tavern where the storyteller sits, and where in it: {x,y,z,yaw}
export function tellerSpot(P){
  const q=P.place('square'),m=P.markets?.find(v=>v.trade==='fish')||q,near=s=>Math.hypot(s.x-m.x,s.z-m.z);
  const s=(P.stores||[]).filter(v=>v.kind==='tavern').sort((a,b)=>near(a)-near(b))[0];if(!s)return null;
  const F=storePlan(s),r=F.rooms[0];let best=null,d=1e9;
  const clear=(x,z)=>!F.items.some(i=>i.solid&&!i.out&&Math.abs(x-i.x)<i.w/2+0.4&&Math.abs(z-i.z)<i.d/2+0.4)&&!F.spots.some(p=>Math.hypot(p.x-x,p.z-z)<0.8);
  for(let x=r.x0+0.6;x<r.x1-0.5;x+=0.25)for(let z=r.z0+1.2;z<r.z1-0.5;z+=0.25){const e=Math.hypot(x-(r.x0+r.x1)/2,z-(r.z0+r.z1)/2);if(e<d&&clear(x,z)){d=e;best=[x,z]}}
  if(!best)return null;
  const [x,z]=storeToWorld(s,best[0],best[1]),[dx,dz]=storeToWorld(s,F.doorX,-s.d/2);
  return {x,z,y:s.floorY,yaw:Math.atan2(x-dx,z-dz),store:s};
}
const PERSONA={id:'teller',name:'Ysolde Tidewater',short:'Ysolde',role:'a storyteller at a harbor tavern',place:'the island city of Aritor, in a tavern by the quays',
  story:'Has sat by this fire for years, trading tales for suppers. Makes a new one out of anything anybody says.',manner:'Warm, unhurried, a little theatrical.',
  opinions:'A story should have somebody to help in it.',knows:'The harbor, the ferries, the floating farm islands and who drinks where.',talk:4,aliases:['storyteller'],everyday:{}};

export function createVisit({P,C,o,A,self=null,book,society=()=>null,trade=()=>null,skills=()=>null,clock,stage=null,made=()=>null,document:doc=globalThis.document}){
  const life=C.life,load=(k,d=null)=>o.load?.(k,d),save=(k,v)=>{if(!A.watching)o.save?.(k,v)};
  const say=(t,s)=>o.say?.(t,s??secs(t)),snd=(n,q)=>o.snd?.(n,q);
  const tongues=createTongues({saved:load(TONGUES_KEY),save:v=>save(TONGUES_KEY,v),self});
  const jobs=createJobs({P,life,book,stage,start:jobBoard(P),saved:load(SAVE_KEY),save:v=>save(SAVE_KEY,v),say,snd,trade,skills,clock,tongues,deed:d=>society()?.deed(d),award:j=>{const id=made()?.prize(j);return id&&made().award(id)||''}});
  const places=jobs.places;
  let t=0,used=false,aimed='',gone=false;

  /* ---------- the side quests' places ---------- */
  // what this crawler's quests have changed, and what a friend's have while they are here (they tell it every couple of seconds)
  const friends=new Map(),TELL=2,STALE=7;let mine=blank(),shared=false,tellIn=0,carried=null;
  function places_(dt,me){
    const T=P.quest;if(!T)return;
    mine=placeState(jobs.state,{day:clock().day,koshid:tongues.knows('koshid')});
    for(const [id,f] of friends)if((f.left-=dt)<=0)friends.delete(id);
    const seen=merge(mine,[...friends.values()].map(f=>f.d)),D=T.island;
    // nobody is dropped into the lake: the young island stays while one stands on it
    if(D&&!seen.y&&D.state.young&&Math.hypot(D.youngAt.x-me.x,D.youngAt.z-me.z)<D.youngAt.r+2.5)seen.y=1;
    showPlaces(T,seen);
    if((tellIn-=dt)<=0&&!A.watching){tellIn=TELL;const any=changed(mine);if((any||shared)&&party()){const {read,...d}=mine;o.roomEvent?.('quest',d)}shared=any}
    // a load in the arms
    if(jobs.carrying){carried??=stage?.prop('ordus')||null;if(carried)Object.assign(carried,{x:me.x+me.fx*0.62,y:(me.y??0)+0.72,z:me.z+me.fz*0.62,yaw:Math.atan2(-me.fx,-me.fz),scale:0.6})}
    else if(carried){carried.remove();carried=null}
  }
  const recvPlaces=(id,d)=>{const c=cleanPlaces(d);if(c)friends.set(id,{d:c,left:STALE});else friends.delete(id)};

  /* ---------- the board and the tomes ---------- */
  const b=jobBoard(P),panels=[],panel=(q,px,py)=>{if(!C.materials||!doc)return null;const p=createPanel({materials:C.materials,scene:C.W?.scene,document:doc,b:q,px,py});panels.push(p);return p};
  const board=b&&panel(b,BOARD_PX.w,BOARD_PX.h);
  let open=null,sheet=null,rows=[],drawn='',armed=null,hot=-1;
  // the sheet that is taken down: in front of the board, or where a placard stands
  const sheetAt=(q,lift=0.14)=>({x:q.x,y:q.y-0.04,z:q.z,yaw:q.yaw,w:SHEET.w,h:SHEET.h,lift});
  const view=j=>{
    const r=rewardOf(j),taken=jobs.active(j.id),giver=j.giver.startsWith('f:')?j.folk[j.giver.slice(2)].name:book.people[j.giver]?.name||'somebody';
    const id=r.good?null:made()?.prize(j),thing=id?made().name(id):'';if(id)made().seen([id]);
    const read=j.lang?tongues.read(j.paper,j.lang):null,step=taken?j.steps[jobs.state.active[j.id].i]:null;
    return {title:j.title,tier:j.tier,body:read?read.line:j.paper,note:read&&!read.understood?(j.note||'In a tongue you do not follow.'):step?'Now: '+step.text+'.':'',
      foot:['Ask for '+giver,'Pays '+jobs.payOf(j)+' setil'+(thing?', and this:':'')],prize:thing,action:taken?(armed===j.id?'Use again to give it up':'Taken. Use to give it up'):'Use to take it'};
  };
  function drawRows(){
    rows=jobs.offers().slice(0,SLOTS);
    const list=rows.map(j=>({title:j.title,tier:j.tier,taken:jobs.active(j.id)})),key=JSON.stringify([list,hot]);
    if(key===drawn)return;drawn=key;board?.draw(g=>drawBoard(g,list,hot));
  }
  function show(q,content){
    sheet??=panel(q,SHEET_PX.w,SHEET_PX.h);open={...content,q};
    if(sheet){sheet.move(q);sheet.draw(g=>drawSheet(g,content.view()));sheet.show(true)}
    snd('voxelLeaf');
  }
  const redraw=()=>{if(open&&sheet)sheet.draw(g=>drawSheet(g,open.view()))};
  const close=()=>{open=null;armed=null;sheet?.show(false)};
  const paperView=j=>({kind:'job',id:j.id,view:()=>view(jobs.job(j.id)||j)});
  function pressPaper(){
    const id=open.id;
    if(!jobs.active(id)){if(jobs.take(id))close();return}
    if(armed!==id){armed=id;redraw();return}
    jobs.giveUp(id);close();
  }

  // the placards of the bookstalls: one at the books market, one at the library
  const stands=[];
  const stand=(x,z,yaw,where)=>{const f=places.free(x,z),y=places.floor(f.x,f.z),prop=stage?.prop('crate');if(prop)Object.assign(prop,{x:f.x,z:f.z,y,yaw});
    const q={x:f.x,y:y+1.3,z:f.z,yaw,w:0.62,h:0.78,lift:0},p=panel(q,SHEET_PX.w,SHEET_PX.h);stands.push({q,where,panel:p,prop,drawn:''})};
  {const m=P.markets?.find(v=>v.trade==='books');if(m)stand(m.x,m.z-(m.d||12)/2-1,Math.PI,'at the book market');
    const l=P.place('library');if(l){const c=Math.cos(l.yaw),n=Math.sin(l.yaw),lz=-(l.d||12)/2-2.5;stand(l.x+lz*n,l.z+lz*c,l.yaw,'by the library')}}
  const tomeView=()=>{const list=tongues.tomes(),tome=list[0];
    return tome?{title:tome.name,body:'A book that teaches '+tongues.name(tome.language)+' for good.',note:list.length>1?list.length+' books to be had, one after another.':'The last of the books.',
      foot:[tome.setil+' setil'],action:'Use twice to buy it'}:{title:'No more books',body:'There is no tongue left here that you do not follow.',foot:[],action:''}};
  let buying=null;
  function buy(s){
    const tome=tongues.tomes()[0];if(!tome)return;
    if(!buying||buying.id!==tome.id||buying.s!==s||t-buying.t>AGAIN){buying={id:tome.id,s,t};say(tome.name+', '+tome.setil+' setil. Use it again to buy it.');return}
    buying=null;
    if(!trade()?.pay(tome.setil)){say('You have not enough coin for it.');snd('key');return}
    tongues.learn(tome.language);say('You read it through. You follow '+tongues.name(tome.language)+' now.');snd('levelUp');
    for(const q of stands)q.drawn='';
  }

  /* ---------- the day's troubles ---------- */
  const party=()=>(o.roomPeers?.()?.size||0)>0;
  const tellParty=()=>{if(!A.watching)o.roomEvent?.('jobs',{day:jobs.state.day,ai:jobs.state.ai.filter(a=>a.job.id.startsWith('day-'))})};
  const idle=f=>globalThis.requestIdleCallback?globalThis.requestIdleCallback(f,{timeout:4000}):setTimeout(f,0);
  const ask=o.brain?q=>Promise.resolve(o.brain('/forge',q,40000)).catch(()=>null):null;
  // the gossip: each new trouble starts as a lead in its giver's head
  const lead=e=>{society()?.web.learn(e.job.giver,{key:'job-'+e.job.id,text:e.job.lead,quest:e.job.id,lead:true})};
  let ripening=Promise.resolve();
  function onDay(day=clock().day){
    if(A.watching||gone||!society())return ripening;
    const fresh=newDay(jobs.state,day,self?.seed||0);if(!fresh.length)return ripening;
    jobs.persist();tellParty();
    ripening=ripening.then(async()=>{
      for(const f of fresh){
        await new Promise(r=>idle(r));if(gone)return;
        await ripen(jobs.state,f,{ask,clock:clock(),names:id=>book.people[id]?.name});if(gone)return;
        lead(f.entry);
      }
      jobs.persist();tellParty();drawn='';
    }).catch(e=>console.warn('The day\'s troubles could not be made:',e?.message||e));
    return ripening;
  }
  // the host's list, checked again here
  function recv(d){
    if(!d||!Array.isArray(d.ai))return;
    const got=[];for(const a of d.ai.slice(0,3)){const job=cleanJob(a?.job);if(job&&job.id.startsWith('day-'))got.push({job,day:a.day|0,posted:a.posted|0})}
    jobs.state.ai=[...jobs.state.ai.filter(a=>!a.job.id.startsWith('day-')||jobs.active(a.job.id)&&!got.some(g=>g.job.id===a.job.id)),...got];
    if(Number.isInteger(d.day))jobs.state.day=d.day;
    for(const e of got)lead(e);
    jobs.persist();drawn='';
  }
  // a lead heard is posted at once
  function onHeard(key){
    const e=key?.startsWith('job-')&&jobs.state.ai.find(a=>'job-'+a.job.id===key);
    if(e){e.posted=Math.min(e.posted,clock().day);jobs.persist();drawn=''}
    jobs.hear(key);
  }
  // the trader from Sobel speaks Sobellian
  function speech(id,line){if(id!=='trader'||tongues.knows('sobellian'))return null;const r=tongues.read(line,'sobellian');return {line:r.line,note:r.note}}

  /* ---------- the storyteller ---------- */
  const seat=tellerSpot(P),memory=cleanMemory(load(TELLER_KEY));
  let teller=null,ex=null,off=null,offered=null,telling=null,here=null,idea=(self?.seed||0)%IDEAS.length;
  const tellerSay=line=>say(PERSONA.name+': "'+line+'"');
  const talkTo=()=>ex||=(()=>{const opts={memory:()=>memory,player:()=>({name:self?.name||'',what:'a visitor'}),
    voiceOf:()=>({speaker:'aritor:f:teller',pos:seat&&{x:seat.x,z:seat.z}}),onLine:({line})=>{tellerSay(line);save(TELLER_KEY,memory)}};
    return o.exchange?.(opts)||createExchange({...opts,ask:async()=>null})})();
  const underWay=()=>jobs.state.ai.find(a=>a.job.id.startsWith('tale-')&&jobs.active(a.job.id));
  function tale(words){
    if(telling)return telling;
    const now=underWay();if(now){tellerSay('Finish "'+now.job.title+'" first. One tale at a time.');return Promise.resolve(false)}
    if(!fair(words)){tellerSay('Not that one. Give me something smaller.');return Promise.resolve(false)}
    tellerSay('Give me a moment. I can see it coming.');noteTurn(memory,'crawler',words,Date.now());
    telling=makeTale(words,{ask,self}).then(r=>{
      telling=null;if(gone||!r?.job)return false;
      if(!jobs.addMade(r.job,()=>tellerSay(r.job.paper))){tellerSay('No, I have told you that one. Give me another.');return false}
      drawn='';return true;
    }).catch(e=>{telling=null;console.warn('The tale could not be made:',e?.message||e);return false});
    return telling;
  }
  function pressTeller(){
    life.attend?.('job:teller',here.x,here.z,6);
    if(telling)return;
    if(offered&&t-offered.t<AGAIN*2){const words=offered.idea;offered=null;say('You: "Tell me about '+words+'."');tale(words);return}
    // not the tale told last, over again
    const told=jobs.state.ai.find(a=>a.job.id.startsWith('tale-'))?.job.title||Object.entries(jobs.state.done).filter(([id])=>id.startsWith('tale-')).at(-1)?.[1].title;
    if(THEMES[idea%IDEAS.length].title===told)idea++;
    offered={idea:IDEAS[idea++%IDEAS.length],t};
    tellerSay(greeting(PERSONA,memory,{now:Date.now(),player:{name:self?.name||''}})+' I could make you a tale of '+offered.idea+'. Ask again if you want it, or say your own.');
    memory.met=(memory.met|0)+1;save(TELLER_KEY,memory);
  }
  const row=me=>{const d=Math.hypot(seat.x-me.x,seat.z-me.z);return {id:'teller',name:PERSONA.name,short:PERSONA.short,aliases:PERSONA.aliases,dist:Math.max(0,d-0.5)/0.3048,facing:1,talk:4,persona:PERSONA,life:'job:teller',x:seat.x,z:seat.z}};
  const hearing=()=>seat&&here&&Math.hypot(seat.x-here.x,seat.z-here.z)<2.4&&P.storeAt?.(here.x,here.z)===seat.store;
  // spoken words: anything longer than a greeting is taken as the story wanted
  function heard(words){
    if(!hearing())return;
    const text=String(words||'').trim();
    if(text.split(/\s+/).length>3&&!underWay())tale(text);else talkTo().hear(text,[row(here)]);
  }
  function tellerFrame(me){
    if(!seat)return;
    const close=Math.hypot(seat.x-me.x,seat.z-me.z)<SEE;
    if(close&&!teller){teller=life.actor?.({id:'job:teller',kind:'elder',seed:0.37,x:seat.x,z:seat.z,yaw:seat.yaw});if(teller)teller.y=seat.y}
    else if(!close&&teller){teller.remove();teller=null}
    if(!off&&close&&o.onVoice)off=o.onVoice({near:()=>hearing()?[row(here)]:[],hear:heard,saying:()=>[]})||null;
    else if(off&&!close){off();off=null}
  }

  /* ---------- the crowd ---------- */
  const folk=cleanMade(load(MADE_KEY)),bodies=new Map();
  let stopping=null,target=null;
  const persistFolk=()=>save(MADE_KEY,{v:1,people:folk});
  // those met before are about where they were met
  function haunt(me){
    for(const r of folk){
      if(r.spot)continue;
      const d=Math.hypot(r.x-me.x,r.z-me.z);
      if(d<SEE&&!bodies.has(r.id)){const a=life.actor?.({id:'job:'+r.id,kind:r.kind,seed:r.seed,x:r.x,z:r.z,yaw:r.seed*6.28,person:r.id});if(a)bodies.set(r.id,a)}
      else if(d>SEE+10&&bodies.has(r.id)){bodies.get(r.id).remove();bodies.delete(r.id)}
    }
  }
  function passer(me){
    let best=null,score=0.6;const inside=P.storeAt?.(me.x,me.z)||null;
    for(const q of life.near(me.x,me.z,STOP)){
      if(q.busy||q.person||q.id.startsWith('job:')||q.id.startsWith('ev')||!canStop(q.kind)||(P.storeAt?.(q.x,q.z)||null)!==inside)continue;
      const d=Math.hypot(q.x-me.x,q.z-me.z),f=d<0.6?1:((q.x-me.x)*me.fx+(q.z-me.z)*me.fz)/d;
      if(f>score){score=f;best=q}
    }
    return best;
  }
  function stop(q,me){
    const seed=life.seedOf?.(q.id);if(seed===null||seed===undefined)return Promise.resolve(false);
    if(folk.length>=MADE_MAX){say('They nod, and hurry on.');return Promise.resolve(false)}
    const walking=q.id.startsWith('walk');
    life.attend?.(q.id,me.x,me.z,10);say('They stop, and turn to you.',3);
    const n=folk.reduce((m,r)=>Math.max(m,+r.id.slice(4)),0)+1;
    const rec=writePerson(book,{n,kind:q.kind,seed,x:q.x,z:q.z,district:P.districtAt?.(q.x,q.z)||''});
    if(!walking)rec.spot=q.id;
    const slow=new Promise(r=>setTimeout(r,9000,null));
    stopping=Promise.race([ask?retell(JSON.parse(JSON.stringify(rec)),book,{ask}):rec,slow]).then(made=>{
      stopping=null;if(gone)return false;
      const r=made||rec;join(book,r);folk.push(r);persistFolk();
      let lifeId=q.id;
      if(walking){life.retire?.(q.id);const a=life.actor({id:'job:'+r.id,kind:r.kind,seed:r.seed,x:r.x,z:r.z,yaw:Math.atan2(r.x-here.x,r.z-here.z),person:r.id});bodies.set(r.id,a);lifeId='job:'+r.id}
      else book.at[q.id]=r.id;
      society()?.speak({id:lifeId,person:r.id,x:r.x,z:r.z},here);
      return true;
    });
    return stopping;
  }

  // the townsfolk ask on a press (society.js `adopt`): whether this one is stopped here, and speaks when ready
  function takes(q,me){
    if(q.id.startsWith('job:')||q.id.startsWith('ev')||!canStop(q.kind)||folk.length>=MADE_MAX||(life.seedOf?.(q.id)??null)===null)return false;
    if(!stopping)stop(q,me);return true;
  }

  /* ---------- every frame ---------- */
  let daily=false;
  // hold: the reply list has the press (people/society.js holds), so nobody a job wants and no storyteller takes it
  function update(dt,me,{busy=false,aloft=false,hold=false}={}){
    t+=dt;used=false;aimed='';here={x:me.x,z:me.z,y:me.y,fx:me.fx,fz:me.fz};
    if(!daily&&society()){daily=true;onDay()}
    const free=!busy&&!aloft&&!A.watching;
    // the papers
    let press=!!me.press&&free;
    hot=-1;
    if(open&&(aloft||Math.hypot(open.q.x-me.x,open.q.z-me.z)>LEAVE||((open.q.x-me.x)*me.fx+(open.q.z-me.z)*me.fz)<0))close();
    if(free){
      if(open&&hitPanel(open.q,me)){aimed='paper';if(press){used=true;if(open.kind==='job')pressPaper();else{buy(open.q);if(open)redraw()}}}
      if(!aimed&&b&&C.places?.drawn?.(b.x,b.z)!==false&&Math.hypot(b.x-me.x,b.z-me.z)<6){
        const i=paperAt(hitPanel(b,me),rows.length);
        if(i>=0){hot=i;aimed='paper';if(press){used=true;armed=null;show(sheetAt(b),paperView(rows[i]))}}
      }
      if(!aimed)for(const s of stands){
        if(Math.hypot(s.q.x-me.x,s.q.z-me.z)>5||!hitPanel(s.q,me,2.8))continue;
        aimed='book';if(press){used=true;buy(s)}break;
      }
    }
    // the papers hang only where their kiosk is drawn (its streets come in a few milliseconds a frame)
    const up=!b||C.places?.drawn?.(b.x,b.z)!==false;board?.show(up);if(!up)close();
    if(b&&up&&Math.hypot(b.x-me.x,b.z-me.z)<SEE)drawRows();
    for(const s of stands){const key=tongues.tomes()[0]?.id||'none';if(s.panel&&s.drawn!==key&&Math.hypot(s.q.x-me.x,s.q.z-me.z)<SEE){s.drawn=key;s.panel.draw(g=>drawSheet(g,tomeView()))}}
    // then the people a taken job wants
    jobs.update(dt,{x:me.x,y:me.y,z:me.z,fx:me.fx,fz:me.fz,press:press&&!used&&!hold},{busy:busy||!!aimed,aloft});
    places_(dt,me);stage?.update(dt,t);
    if(jobs.used)used=true;if(!aimed&&jobs.aimed)aimed='job';
    tellerFrame(me);
    if(!aimed&&free&&hearing()&&((seat.x-me.x)*me.fx+(seat.z-me.z)*me.fz)>0.6*Math.hypot(seat.x-me.x,seat.z-me.z)){
      aimed='teller';if(press&&!used&&!hold){used=true;pressTeller()}
    }
    haunt(me);
  }
  // after the market and the townsfolk: a press nobody wanted stops a passer-by
  function after(dt,me,{busy=false,aloft=false}={}){
    target=!aimed&&!busy&&!aloft&&!A.watching&&!stopping?passer(me):null;
    if(target&&me.press&&!used){used=true;stop(target,me);target=null}
  }
  return {
    update,after,onDay,recv,recvPlaces,onHeard,speech,lead:k=>jobs.lead(k),engine:jobs,tongues,folk,tale,stop,takes,passer,heard,tellParty,
    get board(){return b},get seat(){return seat},get stands(){return stands},get open(){return open},get rows(){return rows},get canvases(){return {board:board?.canvas,sheet:sheet?.canvas}},
    get aimed(){return !!aimed||!!target},get used(){return used},
    label:()=>aimed==='job'?jobs.label():aimed==='paper'?open?'choose':'read':aimed==='book'?'buy':aimed==='teller'?'talk':target?'stop':'',
    dispose(){if(gone)return;gone=true;try{off?.()}catch{}ex?.cancel();teller?.remove();for(const a of bodies.values())a.remove();bodies.clear();jobs.dispose();for(const p of panels)p.dispose();for(const s of stands)s.prop?.remove();showPlaces(P.quest,blank())},
  };
}
