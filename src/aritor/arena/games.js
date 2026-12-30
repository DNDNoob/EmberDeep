// The games in the Barbitseum (docs/aritor.md "The Barbitseum"), the Kirodon and the Battle of Vreh's Valley: their days and mornings, taking a place on the sand or watching from the seats, the
// fight itself for everybody in a party, and what comes after. kirodon.js and vreh.js are the fights, valley.js what only the second of them needs, script.js its words and money, things.js and crowd.js what
// is drawn; this puts them together. No page, no THREE.
//   createGames({P,life,things,seated,say,voice,snd,send,load,save,...}) ->
//     {update(dt,me,sky,{watching,aloft,hour}),recv(m,id),block(b),dispose(),fighting,aimed,used,label,speaking,fade,hud,cheer,actOf(id),state,record,test}
//   me: {x,y,z,yaw,fx,fz,press,guard,fly}. Everybody runs it from the same news (kind 'games'); the leader's fight is the one that counts, and the
//   others tell it of their blows (door-rooms/aritor.js passes on what each may say)
import {createKirodon,FILE_IN,CEREMONY,SALUTE,LEFT,TOTAL} from './kirodon.js';
import {SAVE_KEY,CUT,WHEN,isGameDay,nextGame,ARMS,RACK,PEOPLE,LINES,NOBLE_SEATS,HEALING,settle} from './script.js';
import {MOUTHS,HILLS,SAND,TEGA,GATES,floorAt,standAt} from './shape.js';
import {createValley,createVreh,SCHOOL_NAMES,CLOTHS,INKS,SAYS} from './valley.js';
import {LINES as VLINES} from './valley-lines.js';
import {CELL} from '../civic/arenacells.js';
import {coinWords} from '../trade/coins.js';
import {aritorLook} from '../../assets/aritor-people.js';
import {PERSON_ACTS} from '../../assets/person-acts.js';
import {momentOf,STYLES} from '../../assets/fight-moves.js';
import {createLounge} from './lounge.js';
import {readTime} from '../../conversation.js';
import {clamp} from '../../lib/math.js';

const NAMES=['Kalon School','Gado School','Tomah School','Fraya School','Tega School'],CLOTH=[[0.36,0.035,0.022],[0.055,0.20,0.075],[0.16,0.045,0.24],[0.52,0.42,0.24],[0.075,0.07,0.068]];
// what each kind of game is: how it is made, its schools, how long before the horn it begins and how long they stand there after it, and what the rolls say
const GAMES={
  kirodon:{make:createKirodon,names:NAMES,cloth:CLOTH,each:20,start:-(FILE_IN+CEREMONY),salute:SALUTE,total:TOTAL,left:()=>LEFT,tega:TEGA,title:'the Kirodon',foot:K=>K.over!==null?'It is over':K.t<0?'A hundred stand':K.standing+' stand, '+Math.max(0,K.standing-LEFT)+' to go'},
  vreh:{make:createVreh,names:SCHOOL_NAMES,cloth:CLOTHS,inks:INKS,each:40,start:null,salute:null,total:120,left:K=>K.standing-K.togo(),tega:2,title:"the Battle of Vreh's Valley",foot:K=>K.over!==null?'It is over':K.t<0?"The Battle of Vreh's Valley":'Six in ten of one school ends it'},
};
const TELL=0.25,STEP=1/20,NEARBY=170,REACH=2.1,BEARERS=5;
const END=n=>PERSON_ACTS[n].span*(PERSON_ACTS[n].n-1)/PERSON_ACTS[n].n;

export function createGames({P,life,things=null,seated=null,say=()=>{},voice=null,snd=()=>{},send=()=>{},load=()=>null,save=()=>{},purse=()=>null,achieve=()=>{},news=()=>{},
  peers=()=>[],id:mine=()=>'me',lead=()=>true,strength=()=>({hp:110,dmg:26,soak:0.85,arm:null}),put=()=>{},jump=()=>{},hurt=()=>{},gore=()=>false,terms=()=>({cut:CUT,healer:0}),letter=()=>undefined,valleyThings=null,glass=null,rumble=()=>{},watching:spectator=false,rng=Math.random}){
  const A=P.arena,H=P.civic?.find(b=>b.id==='arenacells'),kept=load(SAVE_KEY),rec=kept&&typeof kept==='object'&&kept.v===1?{...kept}:{v:1,fights:0,stood:0,best:0,debt:0};
  const keep=()=>{if(!spectator)save(SAVE_KEY,rec)};
  let run=null,done=-1,gone=false,me={x:0,y:0,z:0,fx:0,fz:-1},sky=null,day=0,f=0,label='',aimed=false,used=false,clock=0,watching=false,fade=0,early=null,signed=-1,arm=null,cheer=0,roll=false,said=0,speaking=0,said_='',clash=0,answer=null,quiet=0,again=3,greeted=-1;
  const sheets=new Map(),guards=new Map(),folk=new Map(),line=new Map();   // sheets: who has put their name down, {n,hp,dmg,soak,arm}
  const valley=createValley({arena:A||{},life,things:valleyThings,heard:(...q)=>heard(...q)});
  let lounge=null,scoped=false;   // the company in the nobles' lounge, and its mirrors
  const me_={sw:-1,struck:false,block:0,wait:0,out:null,shown:0,walk:0,lx:0,lz:0},bearers=[];
  const off=(x,z)=>Math.hypot(x-A.x,z-A.z);
  const heard=(name,x,z,range,o={})=>{const d=Math.hypot(x-me.x,z-me.z),v=clamp(1-d/range,0,1);if(v>0)snd(name,{...o,vol:v*v*(o.vol??1)})};
  const talk=(who,text,o={})=>{const s=Math.min(o.hold||9,readTime(text)/1000+0.5);speaking=Math.max(speaking,s);say(who+': "'+text+'"',s);if(o.voice!==false)Promise.resolve(voice?.(text,{speaker:'aritor:m:'+who.toLowerCase().replace(/[^a-z]+/g,'-'),pos:o.at||null})).catch(()=>{})};
  const next=(k,L)=>{const i=(line.get(k)??-1)+1;line.set(k,i);return L[i%L.length]};

  /* ---------- the people round it ---------- */
  const looks=new Map();
  function personLook(k){let L=looks.get(k);if(L)return L;const q=PEOPLE[k];L=aritorLook(q.seed,{people:q.people,body:q.body,role:q.role||(q.body==='fighter'||q.body==='brute'?'fighter':'town')});Object.assign(L,q.look);if(q.body==='brute')L.cloth=L.skin;L.face={...L.face,...q.face};looks.set(k,L);return L}
  const guest=o=>{const g={on:false,x:0,y:0,z:0,yaw:0,look:null,walk:0,talk:0,act:null,at:undefined,near:1,arm:null,carry:null,...o};life?.guests?.add(g);return g};
  function cast(k,at){let g=folk.get(k);if(!at){if(g)g.on=false;return g}if(!g){g=guest({look:personLook(k),arm:PEOPLE[k].arm||null});folk.set(k,g)}Object.assign(g,{on:true,walk:0,act:null,at:undefined},at);return g}
  const inHall=(x,z,yaw,up=0)=>{const [wx,wz]=H.world(x,z);return {x:wx,y:H.F+up,z:wz,yaw:H.yaw+yaw}};
  const cellOf=k=>{const [s,i]=CELL[k];return H?.cells[(s>0?7:0)+i]};
  const shutCells=on=>{for(const k of ['ezonai','barna','teg','vandian']){const c=cellOf(k);if(!c)continue;if(on&&Math.hypot(me.x-c.x,me.z-c.z)>2.6)c.shut();else if(!on)c.open()}};
  const story=()=>rec.seen===undefined;
  // what is held on a day: the Kirodon until it has been seen, then, once the game masters have written to Tega, Vreh's Valley, and after that by turns
  const kindOn=d=>rec.seen===undefined?'kirodon':rec.vreh===undefined?letter()!==undefined&&d>letter()||letter()===undefined&&d>rec.seen+3?'vreh':'kirodon':(Math.floor((d-rec.vreh)/2)&1)===0?'vreh':'kirodon';
  // whether its people of the book are about: for the Kirodon the once, for Vreh's Valley each time
  const told=k=>k==='vreh'||story();
  const talkers=[];   // who can be spoken to just now: {k,name,x,z,lines}
  function people(game){
    talkers.length=0;const near=off(me.x,me.z)<130&&!!H,day_=f>0.24&&f<0.86,before=game&&f>=WHEN.morning&&!run&&done!==day;
    const F=cast('fayodan',near&&day_&&inHall(PEOPLE.fayodan.spot.x,PEOPLE.fayodan.spot.z,PEOPLE.fayodan.spot.yaw));
    if(F?.on){face(F,3.2);talkers.push({k:'fayodan',g:F});
      if(before&&f<WHEN.at&&signed!==day&&greeted!==day&&!watching&&Math.hypot(F.x-me.x,F.z-me.z)<4&&Math.abs(F.y-me.y)<2){greeted=day;talk('Fayodan',next('offer',kindOn(day)==='vreh'?VLINES.offer:story()?LINES.offer:LINES.plain),{at:{x:F.x,z:F.z}})}}
    const S=cast('sercie',near&&inHall(PEOPLE.sercie.spot.x,PEOPLE.sercie.spot.z,PEOPLE.sercie.spot.yaw));if(S?.on){face(S,2.6);talkers.push({k:'sercie',g:S})}
    const R=cast('rallien',near&&(before||run)&&inHall(-12.9,19.1,0,0.02));if(R?.on){R.act='lie';talkers.push({k:'rallien',g:R})}
    for(const k of ['ezonai','barna','teg','vandian']){
      const c=near&&before&&told(kindOn(day))&&cellOf(k);let at=c?inHall(CELL[k][0]*3.4,H.local(c.x,c.z)[1]-0.2,CELL[k][0]*Math.PI/2):null;   // (by the bars, within a word's reach)
      // at the horn they walk down the passage to the light
      if(!at&&run?.story&&near&&K_()?.t<0){const w=run.walk[k]??={s:0},[s]=CELL[k],q=cellOf(k),[lx,lz]=H.local(q.x,q.z);w.s+=dt_*1.7;const a=Math.abs(lx)-0.55,b=lz+16;if(w.s<a+b){const x=s*Math.max(0.55,Math.abs(lx)-w.s),z=w.s<a?lz:lz-(w.s-a);at={...inHall(x,z,w.s<a?s*Math.PI/2:0),walk:1.7}}}
      const g=cast(k,at);if(g?.on&&!g.walk){if(k==='teg')g.act=null;face(g,3.4);talkers.push({k,g})}
    }
    // one at each gate who knows when the next one is
    for(const [i,a] of GATES.entries()){const [x,z]=A.world(82,a),[ox,oz]=[Math.cos(a+Math.PI/2),Math.sin(a+Math.PI/2)],[lx,lz]=A.local(x,z),side=i===TEGA?-1:1,q=A.at(lx+ox*3.3*side,lz+oz*3.3*side),k='keeper'+i;
      if(!PEOPLE[k])PEOPLE[k]={name:'Gatekeeper',seed:300+i*7,body:'merchant',look:{}};
      const g=cast(k,Math.hypot(q[0]-me.x,q[1]-me.z)<70&&{x:q[0],y:A.y,z:q[1],yaw:A.face(a+Math.PI/2)+(side>0?0:Math.PI)});if(g?.on){face(g,4);talkers.push({k,g})}}
    // the box over the sand
    const box=game&&kindOn(day)==='kirodon'&&run?.kind!=='vreh'&&f>WHEN.crowd&&(f<WHEN.at||run||done===day&&f<WHEN.at+0.13)&&off(me.x,me.z)<200;
    for(const [k,a] of NOBLE_SEATS){const r=57.7,[x,z]=A.world(r,a);cast(k,box&&{x,y:A.y+standAt(r),z,yaw:A.face(Math.PI+a)+(run?.K?gazeTo(x,z,A.face(Math.PI+a)):0),act:run?.K&&run.K.t>0?(cheer>0.75&&k!=='aritea'?'clap':'watch'):null,talk:said_===k&&speaking>0?1:0})}
    // the company in the lounge below it
    const by=off(me.x,me.z)<110;if(!box)lounge.update(dt_,{me,near:by,bout:run?.kind==='vreh'?run:null,early:before&&kindOn(day)==='vreh'&&f>0.40,late:game&&!run&&done===day&&kindOn(day)==='vreh'&&f<WHEN.at+0.15,speaking});else glass?.star(null);for(const q of lounge.talkers)talkers.push(q);
  }
  function gazeTo(x,z,base){const e=run.K.who?.('ezonai');if(!e||!run.K.up(e))return 0;const [wx,wz]=A.at(e.x,e.z),y=Math.atan2(x-wx,z-wz);return clamp(Math.atan2(Math.sin(y-base),Math.cos(y-base)),-0.6,0.6)}
  const face=(g,r)=>{const dx=me.x-g.x,dz=me.z-g.z;if(Math.hypot(dx,dz)<r&&Math.abs(me.y-g.y)<2){const y=Math.atan2(-dx,-dz);g.yaw=y}};
  let dt_=0;const K_=()=>run?.K;lounge=createLounge({P,cast,talk,glass});

  /* ---------- the fight ---------- */
  const fighterLooks=[];
  function lookOf(q){
    if(q.name&&PEOPLE[q.name])return personLook(q.name);if(run.kind==='vreh')return dressed(q);const c=CLOTH[q.school],s=1000+q.i*13+q.school,L=aritorLook(s,{role:'fighter',body:q.brute?'brute':'fighter'}),v=0.8+((q.i*7)%10)*0.04;
    if(!q.brute)L.cloth=c.map(x=>x*v);L.second=c.map(x=>x*(v+0.1));return L;
  }
  // got up as those who fought there: the militia in helmets and red, the bandits in the colors of the woods, the rebels in black
  function dressed(q){const c=CLOTHS[q.school],L=aritorLook(5000+q.i*17,{role:'fighter',body:'fighter'}),v=0.75+((q.i*7)%10)*0.055,r=(q.i*0.618)%1;L.cloth=c.map(x=>x*v);L.second=q.school===1?[0.115,0.070,0.032].map(x=>x*v):q.school===0?[0.20,0.12,0.05]:[0.065,0.05,0.042];
    L.wear=q.school===0?['Vest','Helm2','Guard']:q.school===1?(r<0.7?['Vest']:[]).concat(q.name==='feather'?['Helm2']:[]):['Vest',...(r<0.35?['Helm2']:[]),'Guard'];return L}
  function begin(n,{story:tale,kind,who=[]},t){
    lower();kind=GAMES[kind]?kind:'kirodon';const G=GAMES[kind],K=G.make({seed:n,story:!!tale,crawlers:who.map(w=>w.id)});for(const w of who)K.sheet(w.id,{hp:w.hp,arm:w.arm});
    run={n,K,G,kind,at0:K.start??G.start,rest:K.salute??G.salute,story:!!tale,who,tell:0,acc:0,evs:[],draw:[],walk:{},fresh:true,downs:[],near:0};if(t!==undefined)K.t=t;done=n;
    run.draw=K.F.map(q=>q.hero!==null?null:guest({look:fighterLooks[q.i+q.school*200+(tale?1000:0)+(kind==='vreh'?3000:0)]??=lookOf(q),arm:q.arm,x:0,z:0}));
    if(kind==='vreh')valley.begin(K);things?.clear();things?.bars(1);shutCells(false);me_.out=null;me_.sw=-1;answer=null;
    if(H&&inside())snd('aritorPulleys',{});
  }
  function lower(){if(!run)return;valley.end();riding_=null;for(const g of run.draw)if(g)life?.guests?.delete(g);for(const b of bearers)for(const g of [b.a,b.b,b.c])life?.guests?.delete(g);bearers.length=0;for(let i=0;i<BEARERS;i++)things?.stretcher(i,null);things?.bars(0);things?.clear();things?.roll(null);things?.beam(null,9);run=null}
  const inside=()=>H&&P.civicAt?.(me.x,me.z)===H,mySelf=()=>run?.K.hero(mine())||null,within=()=>off(me.x,me.z)<95;
  const due=()=>isGameDay(day,rec.seen!==undefined)&&f>=WHEN.at&&f<WHEN.till&&done<day;

  // what the fight says happened, for whoever is there to see and hear it
  function events(list){
    const K=run.K,id=mine(),my=mySelf();
    for(const e of list){
      const [k,i,by,pts]=e;if(run.kind==='vreh'&&valley.event(e))continue;const q=K.F[i],w=q?A.at(q.x,q.z):run.kind==='vreh'&&K.F[by]?A.at(K.F[by].x,K.F[by].z):[A.x,A.z];
      if(k==='hit'||k==='clang'||k==='blocked'){
        const own=!!my&&(q===my||K.F[by]===my);if(q===my&&k==='hit'){hurt();rumble(0.5,160);me_.shown=1}
        if(clock>clash||own){clash=clock+0.075;const staff=q?.style==='staff';if(k==='hit')heard('aritorStrike',...w,own?200:46,{hard:own});else heard(staff?'aritorStaves':'aritorBlades',...w,own?200:60,{hard:k==='blocked',vol:own?1:0.8})}
        if(k==='hit'&&Math.hypot(w[0]-me.x,w[1]-me.z)<70&&!(q&&q===my))things?.hit(w[0],A.y+(q?floorAt(q.x,q.z)+1.1:1.0),w[1],gore(),gore()?6:3);
      }else if(k==='down'){
        run.downs.push({i,t:K.t,taken:false});cheer=Math.max(cheer,K.F[by]===my||Math.hypot(w[0]-me.x,w[1]-me.z)<20?1:0.6);if(clock>said){said=clock+1.6;heard('aritorRoar',A.x,A.z,240,{vol:0.55})}
        things?.hit(w[0],A.y+floorAt(q.x,q.z)+0.4,w[1],false,6);if(gore())things?.stain(w[0],w[1],1.2);
        if(K.F[by]===my&&my)say(pts>1?'The one in the red light. '+pts+' points!':'One down. '+(K.points[id]||0)+(K.points[id]===1?' point':' points')+'.',2.2);
        else if(q===my)fell();
      }else if(k==='bonus'){if(q===my)say(VLINES.bonus[pts]?.replace('#',by)||'',2.6);
      }else if(k==='mark'){heard('aritorCoward',A.x,A.z,400);cheer=1;if(q===my)say('The horn of the coward. The red light is on you: they are all coming, so stand and fight!',5);box('mark');if(q.name==='ezonai')later('marked',5)}
      else if(k==='clear'){if(q===my)say('The red light swings away.',2.5)}
      else if(k==='horn'){if(i<=2||i===4)heard('aritorArenaHorn',A.x,A.z,500,{n:i});else{heard('aritorArenaHorn',A.x,A.z,500,{n:3});cheer=1;roll=true}
        if(i===1){box('horn1');heard('aritorBellows',A.x,A.z,300)}if(i===2)heard('aritorAnthem',A.x,A.z,400);if(i===4)over()}
      else if(k==='cry'){if(within()&&i)talk('Herald',LINES.count(i),{hold:3});heard('aritorRoar',A.x,A.z,260);cheer=0.9}
      else if(k==='say'){const d=Math.hypot(w[0]-me.x,w[1]-me.z);if(d<48){const n=PEOPLE[q.name]?.name||'Fighter';talk(n,LINES[by]||SAYS[by],{at:{x:w[0],z:w[1]}})}box(by)}
    }
  }
  // the four in the box, to whoever is near enough to hear them
  function box(on){if(!run?.story||run.kind!=='kirodon')return;const b=LINES.box.find(q=>q.on===on);if(!b)return;const g=folk.get(b.who);if(!g?.on||Math.hypot(g.x-me.x,g.z-me.z)>30||Math.abs(g.y-me.y)>5)return;later(null,0,()=>{said_=b.who;talk(PEOPLE[b.who].name,b.line,{at:{x:g.x,z:g.z}})})}
  const waits=[];function later(on,s,fn){waits.push({t:s,fn:fn||(()=>box(on))})}
  function fell(){if(me_.out)return;me_.out={k:'fell',t:0};me_.sw=-1;rumble(1,400);rec.fights++;rec.best=Math.max(rec.best,run.K.points[mine()]||0);keep()}
  function over(){
    cheer=1;roll=true;later('over',3);things?.bars(0);const my=mySelf(),valley_=run.kind==='vreh';
    if(valley_){if(within()&&!watching){const first=rec.vreh===undefined;if(first)rec.vreh=run.n;rec.vrehAt=run.n;if(my?.state==='ride')rec.rode=run.n;keep();if(first)news('vreh')}}   // (vrehAt, rode: that evening's feast at the school)
    else if(run.story&&within()&&!watching){rec.seen=run.n;rec.date=sky.title||'';keep();news('kirodon')}
    if(my&&run.K.up(my)&&!me_.out){me_.out={k:'stood',t:-run.rest};rec.fights++;rec.stood++;rec.best=Math.max(rec.best,run.K.points[mine()]||0);keep();achieve('aritorStanding')}
    else if(within())say(valley_?VLINES.over:'Forty-eight still stand. The horn, and it is over.',4);
    if(my&&valley_)achieve('aritorVreh');else if(my)achieve('aritorKirodon');if(my?.state==='ride')achieve('aritorStampede');
  }
  // carried out, or walked: the dark, then a bed and a bill, or the trainer and a share
  function away(dt){
    const o=me_.out;if(!o)return;o.t+=dt;
    if(o.t<0)return;fade=o.moved?Math.max(0,1-(o.t-1.7)/1.4):clamp(o.t/1.2,0,1);
    if(o.t>=1.5&&!o.moved){o.moved=true;if(!H){me_.out=null;return}
      const pts=o.points=run?.K.points[mine()]||0,stood=o.k==='stood',T=terms(),s=settle(pts,stood,T.cut),bill=Math.round(HEALING*(1-T.healer)),m=purse();
      const at=stood?inHall(1.0,18.2,-2.0):inHall(-11.7,15.1,0.4);put(at.x,at.z,-at.yaw,at.y);
      const say_=[];if(s.yours){m?.earn(s.yours)}
      if(!stood){if(!bill)say_.push('Fayodan has paid the sercie, and says so.');else if(m?.pay(bill))say_.push('Fayodan has paid the sercie '+coinWords(bill)+' out of your purse.');else{rec.debt=(rec.debt||0)+bill;say_.push('The sercie asks '+coinWords(bill)+'. Fayodan has written it down against you.')}}
      else if(rec.debt){if(m?.pay(rec.debt)){say_.push('He keeps '+coinWords(rec.debt)+' for the healer from last time.');rec.debt=0}}
      keep();o.bill=(stood?'':'You wake in the sick bay under the seats. ')+(pts?pts+(pts===1?' point: ':' points: ')+coinWords(s.all)+', and Tega keeps '+coinWords(s.keeps)+'. ':stood?'No points, but you stood: '+coinWords(s.yours)+'. ':'')+say_.join(' ')}
    if(o.moved&&!o.told&&o.t>2.4){o.told=true;say(o.bill.trim(),7);const g=folk.get(o.k==='stood'?'fayodan':'sercie');later(null,7.5,()=>{const k=o.k==='stood'?'fayodan':'sercie';if(g?.on&&Math.hypot(g.x-me.x,g.z-me.z)<8)talk(PEOPLE[k].name,k==='fayodan'?LINES.won[0]:LINES.cells.sercie[0])})}
    if(o.moved&&o.t>3.3){me_.out=null;fade=0}
  }

  function fight(dt){
    const K=run.K,boss=lead(),my=mySelf();run.near=within()?run.near+dt:0;
    if(boss){
      // where the crawlers are, by their own word
      for(const w of run.who){const own=String(w.id)===String(mine()),p=own?me:peers().find(q=>String(q.id)===String(w.id)),q=K.hero(w.id);if(!q||!K.up(q)||q.state==='ride')continue;
        if(!p){if(K.t>4)K.absent(w.id);continue}
        const [lx,lz]=A.local(p.x,p.z),sand=A.onSand(p.x,p.z,p.y);if(K.t>1.5&&!sand&&K.over===null){K.absent(w.id);continue}
        if(sand)K.place(w.id,{x:lx,z:lz,a:A.yaw+p.yaw-Math.PI/2,guard:own?me_.block>0.5:!!guards.get(String(w.id)),soak:w.soak})}
      run.acc=Math.min(0.4,run.acc+dt);while(run.acc>=STEP){run.acc-=STEP;K.step(STEP)}
      if(K.ev.length){const L=K.ev.splice(0);run.evs.push(...L.filter(e=>e[0]!=='swing'));events(L)}
      if(!watching&&(run.tell-=dt)<=0){run.tell=TELL;send({op:'state',n:run.n,kind:run.kind,story:run.story?1:0,who:run.who,ev:run.evs.splice(0).slice(-40),...K.pack()})}
    }else{K.t+=dt;for(const q of K.F)if(q.mv){q.mt+=dt;if(q.mt>(K.pose?K.durOf(q.mv):STYLES[q.style].moves[q.mv].dur))q.mv=null}}
    draw(dt);
    // his own weapon
    if(my&&!me_.out&&!watching&&K.t>run.at0){
      const W=ARMS[my.arm]||ARMS.sword;me_.wait-=dt;me_.block+=((me.guard&&me_.sw<0?1:0)-me_.block)*Math.min(1,dt*12);
      const g=me_.block>0.5;if(g!==!!me_.told){me_.told=g;send({op:'guard',n:run.n,g:g?1:0})}
      const deed=run.kind==='vreh'&&valley.offer(my,K);if(deed){aimed=true;label=deed.label;if(me.press){used=true;if(boss){K[deed.op](mine());const L=K.ev.splice(0);run.evs.push(...L.filter(e=>e[0]!=='swing'));events(L)}else send({op:deed.op,n:run.n})}}
      if(me.press&&!deed&&me_.wait<=0&&me_.sw<0&&!me.guard){me_.sw=0;me_.struck=false;me_.wait=W.wait;snd(my.arm==='warhammer'?'swingHammer':'swingSteel',{});K.swing(mine());if(!boss)send({op:'swing',n:run.n})}
      if(me_.sw>=0){me_.sw+=dt/W.wait;if(!me_.struck&&me_.sw>0.44){me_.struck=true;const B={reach:W.reach,dmg:my.dmg_*W.dmg,wide:W.wide};if(boss){K.strike(mine(),B);const L=K.ev.splice(0);run.evs.push(...L.filter(e=>e[0]!=='swing'));events(L)}else send({op:'hit',n:run.n,...B})}if(me_.sw>=1)me_.sw=-1}
      if(K.t>2&&K.over===null&&!A.onSand(me.x,me.z,me.y)&&!boss){me_.gone=(me_.gone||0)+dt}
    }
    // the tower, the flags and the rolls
    const M=K.mark>=0?K.F[K.mark]:null;if(M){const [x,z]=A.at(M.x,M.z);things?.beam({x,z,y:A.y+floorAt(M.x,M.z)},dt)}else things?.beam(null,dt);
    things?.flags(run.G.total-K.standing);
    if((run.roll=(run.roll||0)-dt)<0){run.roll=0.5;const up=[0,0,0,0,0],pt=[0,0,0,0,0];for(const q of K.F){if(K.up(q))up[q.school]++;pt[q.school]+=q.got}things?.roll(K.t>-CEREMONY-4?run.G.names.map((name,i)=>({name:name.replace(' School',''),up:up[i],points:pt[i],of:run.G.each,ink:run.G.inks?.[i]})):null,run.G.foot(K))}
    if(K.t>=0&&!run.shut){run.shut=true;things?.bars(0)}
    cheer=Math.max(K.over!==null&&K.t<K.over+run.rest?1:K.t>0?0.16:0.05,cheer-dt*0.35);
    if(K.t>0&&K.over===null&&(run.wave=(run.wave??25)-dt)<0){run.wave=38+rng()*30;roll=true}
    if(K.over!==null&&K.t>K.over+run.rest+16&&!me_.out)finish();
  }
  function finish(){const n=run.n;lower();done=n;signed=-1;sheets.clear();guards.clear()}

  // everybody on the sand, as the city draws its people
  function draw(dt){
    const K=run.K,far=off(me.x,me.z)>420,k=Math.min(1,dt*(lead()?22:9));
    for(const q of K.F){const g=run.draw[q.i];if(!g)continue;
      if(far||q.state==='safe'||q.gone||q.state==='file'&&Math.hypot(q.x,q.z)>SAND+2.6){g.on=false;g.set=false;continue}
      if(!g.set){g.lx=q.x;g.lz=q.z;g.set=true}g.lx+=(q.x-g.lx)*k;g.lz+=(q.z-g.lz)*k;if(Math.hypot(q.x-g.lx,q.z-g.lz)>3){g.lx=q.x;g.lz=q.z}
      const [x,z]=A.at(g.lx,g.lz);const at0=K.pose&&q.state==='ride'?valley.seat(q,K):null;Object.assign(g,at0?{on:true,...at0,walk:0,act:'saddle',at:undefined,arm:q.arm}:{on:true,x,y:A.y+(q.state==='file'&&Math.hypot(g.lx,g.lz)>SAND?0.09:floorAt(g.lx,g.lz)??0.08),z,yaw:A.face(q.a),walk:0,act:null,at:undefined,arm:q.arm});
      if(at0)continue;const style=q.style==='staff'?'quarterstaff':'sword';
      if(K.pose&&q.state!=='down'){const w=K.pose(q);g.carry=w.carry||null;if(w.arm!==undefined)g.arm=w.arm==='none'?null:w.arm;if(w.walk){g.walk=w.walk;continue}if(w.sword){g.arm='sword';g.act='sword';g.at=momentOf('sword',w.sword,w.t);continue}g.act=w.act||null;g.at=w.at;continue}
      if(q.state==='down'){const n=q.front?'drop':'fall';g.act=n;g.at=Math.min(END(n),K.t-q.dn);continue}
      if(q.mv){g.act=style;g.at=momentOf(q.style,q.mv,q.mt);continue}
      if(q.v>0.25){g.walk=q.v;continue}
      if(q.state==='salute'){g.act='victor';g.at=undefined;continue}
      if(K.t>0){g.act=style;g.at=momentOf(q.style,'guard',(K.t+q.i*0.37)%2.4)}
    }
    if(run.kind==='vreh'){const my=mySelf(),s=my&&!me_.out?valley.seat(my,K):null;valley.draw(dt,K,{far,boss:lead(),eye:me,guest:i=>run.draw[i],mine:me_.out?null:my});riding_=s}
    carry(dt);
  }
  let riding_=null;
  // pairs with stretchers fetch the fallen, where no one is fighting over them
  function carry(dt){
    const K=run.K;if(off(me.x,me.z)>200)return;
    if(!bearers.length&&K.t>6)for(let i=0;i<BEARERS;i++){const m=MOUTHS[i*2+1],b={i,m,s:'wait',t:2+i*3,x:Math.cos(m.a)*(SAND+2),z:Math.sin(m.a)*(SAND+2),a:m.a+Math.PI,d:null};const lk=s=>{const L=aritorLook(s,{role:'fighter',body:'brute'});L.second=[0.3,0.28,0.24];L.wear=[];return L};b.a_=guest({look:lk(4000+i)});b.b_=guest({look:lk(4100+i)});b.a=b.a_;b.b=b.b_;b.c=null;b.h=m.a+Math.PI;bearers.push(b)}
    for(const b of bearers){
      if(b.s==='wait'){b.a.on=b.b.on=false;things?.stretcher(b.i,null);if((b.t-=dt)<0){let best=null,d=1e9;for(const q of run.downs){if(q.taken||K.t-q.t<7)continue;const o=K.F[q.i];if(!run.draw[q.i])continue;const e=Math.hypot(o.x-b.x,o.z-b.z);let free=true;for(const u of K.F)if(K.up(u)&&Math.hypot(u.x-o.x,u.z-o.z)<3){free=false;break}if(free&&Math.abs(floorAt(o.x,o.z))<0.5&&e<d){d=e;best=q}}if(best){best.taken=true;b.d=best;b.s='go'}else b.t=1.5}continue}
      const o=b.d&&K.F[b.d.i],home=b.s==='back',tx=home?Math.cos(b.m.a)*(SAND+3):o.x,tz=home?Math.sin(b.m.a)*(SAND+3):o.z,dx=tx-b.x,dz=tz-b.z,l=Math.hypot(dx,dz)||1,v=b.s==='lift'?0:home?1.35:2.3;
      if(b.s==='lift'){if((b.t-=dt)<0){b.s='back';run.draw[b.d.i].on=false;K.F[b.d.i].gone=true;b.c=run.draw[b.d.i]}}
      else if(l<(home?0.6:1.5)){if(home){b.s='wait';b.t=3;if(b.c)b.c.on=false;b.c=null}else{b.s='lift';b.t=1.4}}
      else{let ux=dx/l,uz=dz/l;const r=Math.hypot(b.x,b.z);if(r<11){ux+=b.x/r*0.9;uz+=b.z/r*0.9}for(const h of HILLS){const ex=b.x-h.x,ez=b.z-h.z,e=Math.hypot(ex,ez);if(e<h.top+2.4){ux+=ex/e*1.1-ez/e*0.6;uz+=ez/e*1.1+ex/e*0.6}}const n=Math.hypot(ux,uz)||1;b.x+=ux/n*v*dt;b.z+=uz/n*v*dt;const to=Math.atan2(uz,ux);b.h+=Math.atan2(Math.sin(to-b.h),Math.cos(to-b.h))*Math.min(1,dt*4)}
      const c=Math.cos(b.h),s=Math.sin(b.h),full=b.s==='back',yaw=A.face(b.h);for(const [g,e] of [[b.a,1.45],[b.b,-1.45]]){const [x,z]=A.at(b.x+c*e,b.z+s*e);Object.assign(g,{on:Math.hypot(b.x,b.z)<SAND+2.4,x,z,y:A.y+0.08,yaw,walk:v,act:null,carry:'bear',arm:null})}
      const [x,z]=A.at(b.x,b.z);things?.stretcher(b.i,b.a.on?{x,z,y:A.y+0.86,yaw}:null);if(full&&b.c)Object.assign(b.c,{on:b.a.on,x,z,y:A.y+0.08,yaw,walk:0,act:'borne',at:undefined,arm:null});
    }
  }

  /* ---------- what one may do ---------- */
  function offers(game){
    if(watching||me_.out||fade>0)return;const q=mySelf();
    if(q&&run&&run.K.up(q)&&run.K.t>run.at0&&A.onSand(me.x,me.z,me.y))return;
    let best=null,bd=REACH;for(const t of talkers){const dx=t.g.x-me.x,dz=t.g.z-me.z,d=Math.hypot(dx,dz);if(d<bd&&Math.abs(t.g.y-me.y)<1.6&&(dx*me.fx+dz*me.fz)/(d||1)>0.62){bd=d;best=t}}
    const before=game&&f>=WHEN.morning&&f<WHEN.at&&!run&&done<day,offer=(t,fn)=>{aimed=true;label=t;if(me.press){used=true;fn()}};
    if(best){const k=best.k,n=PEOPLE[k].name;
      if(k==='fayodan'){
        if(before&&signed!==day)return offer('put your name down for '+GAMES[kindOn(day)].title,()=>{sign();talk(n,(kindOn(day)==='vreh'?VLINES:LINES).signed[0])});
        return offer('talk with Fayodan',()=>talk(n,before?next(k,[...(kindOn(day)==='vreh'?VLINES:LINES).signed].reverse()):run?LINES.late[0]:next(k,LINES.noGame)))}
      if(k.startsWith('keeper')){
        if(run)return offer('ask who is winning',()=>{const up=[0,0,0,0,0];for(const u of run.K.F)if(run.K.up(u))up[u.school]++;const i=up.indexOf(Math.max(...up));talk(n,run.G.names[i]+' has the most on their feet. Up the stairs, there are seats.')});
        if(before)return offer('wait for the midday horn',()=>{talk(n,'Go up and find a seat, then. I hear them in the cells already.');leap(day+WHEN.at-0.0012)});
        const t=nextGame(sky.t,rec.seen!==undefined),d=Math.floor(t)-day;
        if(answer!==k)return offer('ask when the next game is',()=>{answer=k;const what=GAMES[kindOn(Math.floor(t))].title;talk(n,'The next game is '+what+', '+(d<1?'today':d===1?'tomorrow':'in '+d+' days')+' at midday. Fighters go in by the Tega gate, with the black cloth.')});
        return offer('wait until that morning',()=>{answer=null;leap(t)})}
      return offer('talk with '+(k==='sercie'?'the healer':n),()=>{const L=best.lines||(before&&kindOn(day)==='vreh'&&VLINES.cells[k])||LINES.cells[k];talk(n,next(k,L),{at:{x:best.g.x,z:best.g.z}});if(!best.lines)best.g.act=null})}
    if(!H||!inside())return;const [lx,lz]=H.local(me.x,me.z);
    // the rack of arms, and one's own cell
    if(signed===day&&before&&kindOn(day)!=='vreh'){
      const cos=Math.cos(H.yaw),sin=Math.sin(H.yaw),ahead=me.fx*sin+me.fz*cos;   // toward local +z
      if(lz>17.6&&Math.abs(lx)<6.2&&ahead>0.45){const i=RACK.indexOf(arm),to=RACK[(i+1)%RACK.length];return offer('put back '+ARMS[arm].label+' and take '+ARMS[to].label,()=>{arm=to;racked=true;sheets.get(String(mine())).arm=arm;tellSheet();snd('aritorBlades',{vol:0.5});things?.arm(arm)})}
    }
    if(signed===day&&before){const c=cellOf('self');if(c&&Math.hypot(me.x-c.x,me.z-c.z)<1.7)return offer('wait here for the horn',()=>leap(day+WHEN.at-0.0012))}
  }
  const leap=t=>{hush=1;jump(t)};let hush=0,rode=null,side_=0,steerIn=0;
  // the sheet as it stands: what the crawler wears (the bag may change it until the horn), and the weapon last chosen, worn or off the rack
  let worn=null,racked=false;
  function fit(){const s=strength();if(s.arm!==worn){worn=s.arm;racked=false}const to=kindOn(signed)==='vreh'?'longspear':racked?arm:s.arm||'sword';if(to!==arm){arm=to;things?.arm(arm)}sheets.set(String(mine()),{n:signed,hp:s.hp,dmg:s.dmg,soak:s.soak,arm});tellSheet()}
  function sign(){signed=day;fit();things?.arm(arm);if(kindOn(day)==='vreh'){say(VLINES.roll,8);return}say('You are on the roll of the Tega School. '+ARMS[arm].label[0].toUpperCase()+ARMS[arm].label.slice(1)+' is yours; there are others on the wall. Your cell is on the left as you go out, the third from the light.',7)}
  const tellSheet=()=>{const s=sheets.get(String(mine()));if(s)send({op:'sign',...s})};

  /* ---------- every frame ---------- */
  const api={
    update(dt,at,state,{watching:w=false,aloft=false}={}){
      if(gone||!A)return;me=at;sky=state;watching=w;dt_=dt;clock+=dt;used=aimed=false;label='';roll=false;speaking=Math.max(0,speaking-dt);if(speaking<=0)said_='';day=Math.floor(sky.t);f=sky.t-day;
      if(early){const m=early;early=null;api.recv(m)}
      for(let i=waits.length-1;i>=0;i--)if((waits[i].t-=dt)<=0)waits.splice(i,1)[0].fn();
      if(hush>0&&!me_.out){hush-=dt;fade=Math.max(0,Math.min(1,hush*1.6))}else if(!me_.out)fade=0;
      const game=isGameDay(day,rec.seen!==undefined),near=off(me.x,me.z);
      if(!run&&!w&&lead()&&due()){
        const who=[...sheets].filter(([,s])=>s.n===day).map(([id,s])=>({id:id===String(mine())?mine():id,hp:s.hp,soak:s.soak,arm:s.arm})).slice(0,8);
        if(who.length||near<NEARBY||peers().some(p=>off(p.x,p.z)<NEARBY)){const kind=kindOn(day),m={kind,story:told(kind)?1:0,who};begin(day,m);send({op:'start',n:day,...m})}}
      // (someone who said they would fight, and is nowhere near when the horn sounds)
      const my=mySelf();if(run?.fresh&&my){run.fresh=false;const s=sheets.get(String(mine()));my.dmg_=s?.dmg||26;things?.arm(my.arm);if(!inside()&&!A.onSand(me.x,me.z,me.y))say('The horn! They are waiting for you in the cells of the Tega School.',5);else say('The horn. The pulleys turn, and every lock in the hall drops open. Walk out to the light.',5)}
      if(run)fight(dt);away(dt);
      if(glass){glass.near(near<110);const K=run?.K,c=K?.B?.at(-1);glass.update(dt,{on:near<95&&lounge.inside(me),K:K&&K.t>(K.start??-40)?K:null,cat:c&&c.st!=='under'&&c.st!=='dead'?c:null});
        // the dozen the scope is closest to are drawn as if one stood there
        if(run&&(glass.on||scoped)){scoped=glass.on;const e=glass.cam?.position;const L=[];for(const g of run.draw)if(g){g.near=1;if(scoped&&e&&g.on){const d=Math.hypot(g.x-e.x,g.z-e.z);if(d<13)L.push([d,g])}}
          L.sort((a,b)=>a[0]-b[0]);for(const [d,g] of L.slice(0,12))g.near=Math.min(1,(d+3)/Math.max(1,Math.hypot(g.x-me.x,g.z-me.z)))}}
      // the ways onto the sand: Tega's is open for its own while they file in, and for anybody shut in with nothing to fight
      const T=A.bars[TEGA*2],stuck=!run&&!me_.out&&A.onSand(me.x,me.z,me.y)&&!aloft,[mx,mz]=A.world(SAND,T.a),in_=!!my&&!!run&&run.K.t<0;T.shut(!(in_||stuck));if(!run)things?.bars(stuck&&Math.hypot(me.x-mx,me.z-mz)<16?1:0,TEGA*2);
      things?.plug(!(H&&Math.hypot(me.x-H.x,me.z-H.z)<52&&(A.onSand(me.x,me.z,me.y)||inside())));
      if(near<460||run)people(game);else for(const g of folk.values())g.on=false;
      const occupied=game&&told(kindOn(day))&&f>=WHEN.morning&&f<WHEN.at&&!run&&done<day;if(occupied!==!!api.locked&&near<130){api.locked=occupied;shutCells(occupied)}
      offers(game);
      // (said again now and then, for whoever leads by then)
      if(signed===day&&!run&&(again-=dt)<0){again=3;fit()}
      const full=game&&f>WHEN.crowd&&f<WHEN.after&&(done<day||run||f<WHEN.at+0.16)?Math.min(1,(f-WHEN.crowd)/0.07):f>0.3&&f<0.8?0.02:0;
      seated?.update(dt,{eye:me.eye||me,on:near<700,share:full,cheer:run?cheer:full>0.5?0.03:0,roll});sit(full);
      if(run&&near<260&&(quiet-=dt)<0){quiet=3.5;heard('aritorSeats',A.x,A.z,300,{vol:0.3+cheer*0.7})}
      if(my&&run)me_.shown=Math.max(0,me_.shown-dt);
    },
    recv(m,from){
      if(gone||!m||typeof m!=='object')return;if(!sky&&m.op!=='sign'){if(m.op==='state')early=m;return}
      if(m.op==='sign'){if(from!==undefined&&Number.isInteger(m.n)&&ARMS[m.arm])sheets.set(String(from),{n:m.n,hp:clamp(+m.hp||100,60,190),dmg:clamp(+m.dmg||26,10,48),soak:clamp(+m.soak||1,0.5,1),arm:m.arm});return}
      if(m.op==='start'){if(!run&&m.n>done)begin(m.n,m);return}
      if(m.op==='state'){
        if(!run){if(m.n<done||m.n===done&&!(m.h?.[3]<0)||Math.abs(m.n-day)>1)return;begin(m.n,m);if(!run.K.unpack(m))return}
        if(run.n!==m.n||lead())return;if(run.K.unpack(m)){const L=Array.isArray(m.ev)?m.ev.slice(0,40).filter(Array.isArray):[];events(L.filter(e=>['horn','cry','arrow','trap','tale'].includes(e[0])||(e[0]==='beast'?run.K.B?.[e[1]]:run.K.F[e[1]])||e[0]==='hit'&&run.K.F[e[2]]))}return}
      if(!run||run.n!==m.n||from===undefined)return;const K=run.K,ID=K.hero(from)?from:String(from);
      if(['warn','mount','steer'].includes(m.op)){if(lead()&&K[m.op]){K[m.op](ID,+m.k||0);const L=K.ev.splice(0);run.evs.push(...L.filter(e=>e[0]!=='swing'));events(L)}}
      else if(m.op==='guard')guards.set(String(from),!!m.g);
      else if(m.op==='swing')K.swing(K.hero(from)?from:String(from));
      else if(m.op==='hit'&&lead())K.strike(K.hero(from)?from:String(from),{reach:clamp(+m.reach||2,1.5,3.4),dmg:clamp(+m.dmg||20,5,90),wide:clamp(m.wide|0,1,2)});
    },
    // one who rides goes where the beast goes: b is the walker's body, S the way they look, input what they push. true while they do
    carry(dt,b,S,input){if(!riding_||me_.out?.moved){rode=null;return false}const q=riding_;if(rode!==null)S.yaw-=Math.atan2(Math.sin(q.yaw-rode),Math.cos(q.yaw-rode));else S.yaw=-q.yaw;rode=q.yaw;b.x=q.x;b.y=q.y;b.z=q.z;b.vx=b.vy=b.vz=0;
      const side=clamp((side_+(input?.mx||0)*dt*3.2),-2.4,2.4);if(Math.abs(side-side_)>1e-3){side_=side;if(lead())run?.K.steer(mine(),side_);else if((steerIn-=dt)<0){steerIn=0.2;send({op:'steer',n:run.n,k:+side_.toFixed(2)})}}return true},
    get riding(){return !!riding_},kindOn,
    // people are not walked through
    block(b){if(!A||off(b.x,b.z)>95)return;const push=(x,z,r=0.62)=>{const dx=b.x-x,dz=b.z-z,d=Math.hypot(dx,dz);if(d<r&&d>1e-4){b.x=x+dx/d*r;b.z=z+dz/d*r}};
      if(run&&A.onSand(b.x,b.z,b.y))for(const q of run.K.F){const g=run.draw[q.i];if(g?.on&&run.K.up(q)&&run.K.t>-CEREMONY&&q.state!=='ride'&&!riding_)push(g.x,g.z)}for(const {g} of talkers)if(Math.abs(g.y-b.y)<1)push(g.x,g.z,0.55)},
    // what somebody in the fight is doing with their arms, for whoever draws them
    actOf(id){const q=run?.K.hero(id)||run?.K.hero(String(id));if(!q||run.K.t<run.at0||!run.K.up(q))return null;if(run.K.pose){const w=run.K.pose(q,clock);return {arm:w.arm==='none'?null:w.arm||q.arm,act:w.walk?null:w.act||null,at:w.at}}const style=q.style==='staff'?'quarterstaff':'sword';return q.mv?{arm:q.arm,act:style,at:momentOf(q.style,q.mv,q.mt)}:{arm:q.arm,act:run.K.t>0?style:null,at:run.K.t>0?momentOf(q.style,'guard',clock%2.4):undefined}},
    // the weapon in one's own hand, from inside: things.js hold()
    get grip(){const q=mySelf();if(watching||!run||!q||riding_||me_.out?.moved||!run.K.up(q)&&me_.out?.k!=='stood'||run.K.t<run.at0)return null;return {swing:me_.sw,block:me_.block,t:clock}},
    get hud(){const q=mySelf();if(!run||watching&&!q)return within()&&run?{standing:run.K.standing,left:run.G.left(run.K)}:null;if(!within())return null;const own=q&&!me_.out?.moved&&(run.K.up(q)||me_.out);return {standing:run.K.standing,left:run.G.left(run.K),goal:own&&run.kind==='vreh'?valley.goal(q,run.K):'',t:run.K.t,over:run.K.over!==null,...(own&&{hp:clamp(q.hp/q.max,0,1),points:run.K.points[mine()]||0,marked:run.K.mark===q.i,hurt:me_.shown})}},
    get fighting(){const q=mySelf();return !!q&&!!run&&run.K.t>run.at0&&run.K.up(q)&&!me_.out&&(!!riding_||A.onSand(me.x,me.z,me.y))},
    get aimed(){return aimed},get used(){return used},get label(){return label},get fade(){return fade},get speaking(){return speaking>0},
    get state(){return run?{n:run.n,t:run.K.t,standing:run.K.standing,over:run.K.over,story:run.story}:null},get record(){return rec},get signed(){return signed===day&&signed>=0},
    test:{get run(){return run},sign,begin:(q={})=>begin(day,q),valley,folk,talkers,me_,get K(){return run?.K},finish},
    dispose(){if(gone)return;lower();gone=true;for(const g of folk.values())life?.guests?.delete(g);folk.clear();for(const s of sitters)life?.guests?.delete(s.g);sitters.length=0;valleyThings?.dispose();things?.dispose();seated?.dispose()},
  };
  // the seats nearest the eye have real people in them
  const sitters=[];
  function sit(share){
    if(!seated)return;const L=share>0?seated.near:[];
    for(const s of sitters)s.keep=false;for(const q of L){let s=sitters.find(s=>s.q===q);if(!s){s={q,g:guest({look:sitLook(q),x:q.x,y:q.y,z:q.z,yaw:q.yaw})};sitters.push(s)}s.keep=true;const g=s.g,up=cheer>q.k*0.9+0.1;
      // (who gets up steps off the edge they sat on: their feet are on their own tread, not in the step behind)
      Object.assign(g,{on:true,x:q.x-(up?Math.sin(q.yaw)*0.30:0),z:q.z-(up?Math.cos(q.yaw)*0.30:0),y:q.y+0.02,act:up?(q.i%3?'cheer':'clap'):'sit',at:undefined})}
    for(let i=sitters.length-1;i>=0;i--)if(!sitters[i].keep){life?.guests?.delete(sitters[i].g);sitters.splice(i,1)}
  }
  const seatLooks=new Map();function sitLook(q){let L=seatLooks.get(q.i);if(!L){L=aritorLook(7000+q.i,{role:q.noble?'noble':'town'});seatLooks.set(q.i,L);if(seatLooks.size>200)seatLooks.delete(seatLooks.keys().next().value)}return L}
  return api;
}
