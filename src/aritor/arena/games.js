// The games in the Barbitseum (docs/aritor.md "The Barbitseum"), the Kirodon and the Battle of Vreh's Valley: their days and mornings, taking a place on the sand or watching from the seats, the
// fight itself for everybody in a party, and what comes after. kirodon.js and vreh.js are the fights, valley.js what only the second of them needs, script.js its words and money, things.js and crowd.js what
// is drawn; this puts them together. No page, no THREE.
//   createGames({P,life,things,seated,say,voice,snd,send,load,save,...}) ->
//     {update(dt,me,sky,{watching,aloft,hour}),recv(m,id),block(b),dispose(),fighting,aimed,used,label,speaking,fade,hud,cheer,actOf(id),state,record,test}
//   me: {x,y,z,yaw,fx,fz,press,guard,fly}. Everybody runs it from the same news (kind 'games'); the leader's fight is the one that counts, and the
//   others tell it of their blows (door-rooms/aritor.js passes on what each may say)
import {createKirodon,FILE_IN,CEREMONY,SALUTE,LEFT,TOTAL} from './kirodon.js';
import {SAVE_KEY,CUT,WHEN,FIRST_DAY,isGameDay,nextGame,ARMS,RACK,PEOPLE,LINES,MORNING,NOBLE_SEATS,PROUD,GIFTED,HEALING,settle} from './script.js';
import {MOUTHS,HILLS,SAND,TEGA,GATES,WINDOW,windowSide,floorAt,standAt} from './shape.js';
import {createValley,createVreh,SCHOOL_NAMES,CLOTHS,INKS,SAYS} from './valley.js';
import {LINES as VLINES} from './valley-lines.js';
import {createLater,createSuffer,createEclipse,SCHOOL_NAMES as S_NAMES,CLOTHS as S_CLOTHS,INKS as S_INKS,FEWEST} from './later.js';
import {SUFFER,ECLIPSE} from './later-lines.js';
import {openStage} from './stage.js';
import {createRound,FILE_IN as L_IN,CEREMONY as L_CEREMONY,PAIRS_LEFT} from './league-game.js';   // the league, between the book's games
import {createLeagueShow} from './league-show.js';
import {createDesk,freshBook} from './league-desk.js';
import {createMenu} from './menu.js';
import {SCHOOLS,FORMS,TEGA as TEGA_SCHOOL,ROUNDS,PATRON_GIFT,TITLE_PRIZE,roundOn,dayOf,roundsDone,fixture,roster,rateOn,patronOf,season as seasonAt,seasonOf,legOf,placeOf} from './league.js';
import {wordsOf,HERALD,BONUS,YOURS,RESTS,CLERK,LORD,RISEN,TITLE,VEIL,BOX,nth} from './league-lines.js';
import {eclipseOn,eclipseDay} from '../hours.js';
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
  suffer:{make:createSuffer,names:S_NAMES,cloth:S_CLOTHS,inks:S_INKS,each:110,of:[20,10,20,110],start:null,salute:null,total:160,left:K=>K.standing-K.togo(),tega:0,title:SUFFER.title,arm:'bow',stage:'valley',foot:K=>K.over!==null?'It is over':K.t<0?'Until one side is gone':SUFFER.name},
  eclipse:{make:createEclipse,names:NAMES,cloth:CLOTH,each:20,start:null,salute:null,total:100,left:()=>FEWEST,tega:TEGA,title:ECLIPSE.title,stage:'tower',foot:K=>K.over!==null?'Tega School':K.t<0?'The Fourth Battle':'Who holds the tower at first light?'},
};
// a round of the league is a game of its own each time: five of the eight schools by the five gates, and one of four ways to hold it
const leagueGame=F=>({make:createRound,names:F.five.map(i=>SCHOOLS[i].name),cloth:F.five.map(i=>SCHOOLS[i].cloth),inks:F.five.map(i=>SCHOOLS[i].ink),each:FORMS[F.form].fighters,start:-(L_IN+L_CEREMONY),salute:SALUTE,total:FORMS[F.form].fighters*5,F,
  left:()=>F.form==='half'?LEFT:F.form==='pairs'?PAIRS_LEFT:0,tega:F.five[TEGA]===TEGA_SCHOOL?TEGA:-1,title:'a round of the league',foot:K=>K.over!==null?SCHOOLS[K.result().first].name:K.t<0?FORMS[F.form].name:F.form==='half'?K.standing+' stand, '+Math.max(0,K.standing-LEFT)+' to go':F.form==='pairs'?K.standing+' stand':F.form==='hills'?Math.max(0,Math.ceil(K.end-K.t))+' seconds':K.B.filter(b=>b.k==='skotter'&&b.st!=='down').length+' skotters left'});
// the words of each: what the trainer offers and says, the roll, the cells, the end
const WORDS={kirodon:LINES,vreh:VLINES,suffer:SUFFER,eclipse:ECLIPSE};
const TELL=0.25,STEP=1/20,NEARBY=170,REACH=2.1,BEARERS=5;
const END=n=>PERSON_ACTS[n].span*(PERSON_ACTS[n].n-1)/PERSON_ACTS[n].n;

export function createGames({P,life,things=null,seated=null,say=()=>{},voice=null,snd=()=>{},send=()=>{},load=()=>null,save=()=>{},purse=()=>null,achieve=()=>{},news=()=>{},
  peers=()=>[],id:mine=()=>'me',lead=()=>true,strength=()=>({hp:110,dmg:26,soak:0.85,arm:null}),put=()=>{},jump=()=>{},hurt=()=>{},gore=()=>false,terms=()=>({cut:CUT,healer:0}),letter=()=>undefined,valleyThings=null,leagueThings=null,boards=null,gift=()=>undefined,law=()=>{},stage=null,glass=null,rumble=()=>{},watching:spectator=false,rng=Math.random}){
  const A=P.arena,H=P.civic?.find(b=>b.id==='arenacells'),kept=load(SAVE_KEY),rec=kept&&typeof kept==='object'&&kept.v===1?{...kept}:{v:1,fights:0,stood:0,best:0,debt:0};
  const keep=()=>{if(!spectator)save(SAVE_KEY,rec)};
  let run=null,done=-1,gone=false,me={x:0,y:0,z:0,fx:0,fz:-1},sky=null,day=0,f=0,label='',aimed=false,used=false,clock=0,watching=false,fade=0,early=null,signed=-1,arm=null,cheer=0,roll=false,said=0,speaking=0,said_='',clash=0,answer=null,quiet=0,again=3,greeted=-1;
  const sheets=new Map(),guards=new Map(),folk=new Map(),line=new Map();   // sheets: who has put their name down, {n,hp,dmg,soak,arm}
  const valley=createValley({arena:A||{},life,things:valleyThings,heard:(...q)=>heard(...q)});
  const later_=createLater({arena:A||{},life,stage,things:valleyThings,heard:(...q)=>heard(...q)}),league_=createLeagueShow({arena:A||{},life,things:valleyThings,league:leagueThings,heard:(...q)=>heard(...q)}),SHOW={vreh:valley,suffer:later_,eclipse:later_,league:league_};if(A)openStage(A);
  let lounge=null,scoped=false,visit=null,bench=null;   // the company in the nobles' lounge, and its mirrors
  const me_={sw:-1,struck:false,block:0,wait:0,out:null,shown:0,walk:0,lx:0,lz:0},bearers=[];
  const off=(x,z)=>Math.hypot(x-A.x,z-A.z);
  const heard=(name,x,z,range,o={})=>{const d=Math.hypot(x-me.x,z-me.z),v=clamp(1-d/range,0,1);if(v>0)snd(name,{...o,vol:v*v*(o.vol??1)})};
  const talk=(who,text,o={})=>{const s=Math.min(o.hold||9,readTime(text)/1000+0.5);speaking=Math.max(speaking,s);say(who+': "'+text+'"',s);if(o.voice!==false)Promise.resolve(voice?.(text,{speaker:'aritor:m:'+who.toLowerCase().replace(/[^a-z]+/g,'-'),pos:o.at||null})).catch(()=>{})};
  const next=(k,L)=>{const i=(line.get(k)??-1)+1;line.set(k,i);return L[i%L.length]};

  /* ---------- the league ---------- */
  // the crawler's own book of it: rounds they saw, their points, slips, the man they keep. held: today's round is over already
  const book=rec.league=freshBook(rec.league),held=()=>done===day&&!run,over_=()=>roundsDone(day,run?0:f,held()),open_=n=>dayOf(n)>day||dayOf(n)===day&&!run&&!held()&&f<WHEN.at;
  const menu=createMenu(),desk=createDesk({book,keep:()=>keep(),purse,menu,say:(...q)=>say(...q),snd:(...q)=>snd(...q),rng,law:()=>law(),now:()=>{const n=over_();return {n,open:open_(n),signed:signed===day&&dayOf(n)===day}}});
  const roundWords=new Map(),roundFor=d=>fixture(roundOn(d)??over_()),words=(k,d=day)=>{if(k!=='league')return WORDS[k];const F=roundFor(d),key=F.r+(gifted()?'g':'');if(!roundWords.has(key)){roundWords.clear();roundWords.set(key,wordsOf(F,{gift:gifted()}))}return roundWords.get(key)},gameOf=(k,d=day)=>k==='league'?leagueGame(roundFor(d)):GAMES[k];
  const gifted=()=>gift()!==undefined,plays=d=>roundFor(d).five.includes(TEGA_SCHOOL);   // (gifted: Ezonai has what the Veiled Mistress sent him)
  const titleOf=(k,d)=>k==='league'?'a round of the league, '+FORMS[roundFor(d).form].name.toLowerCase():GAMES[k].title;
  let stands=null,standsAt=-1;const stand_=()=>{const n=over_();if(n!==standsAt||!stands){standsAt=n;stands=desk.look(n)}return stands},patron=()=>{const n=over_();return stand_().ten.some(m=>m.id==='me')?patronOf('me',seasonOf(Math.max(0,n-1))):null};
  // a round is over: slips are paid, the man one keeps has earned, the season may be out; and what hangs on the walls is painted again
  let settledAt=-1;
  function ledger(){
    const n=over_();if(n!==settledAt){const first=settledAt<0;settledAt=n;standsAt=-1;const was=book.upto;if(!spectator){const t=desk.settle(n);if(t)later(null,first?6:9,()=>say(t,7))}
      const S=stand_(),me_in=S.ten.some(m=>m.id==='me');if(me_in&&!book.rank&&!first){book.rank=1;book.risen=1;keep();achieve('aritorRanked')}else if(!me_in&&book.rank){book.rank=0;book.fell=1;keep()}
      for(let q=Math.floor(was/ROUNDS);q<Math.floor(n/ROUNDS);q++){const T=seasonAt((q+1)*ROUNDS,{results:book.res,mine:book.mine,steel:desk.steel()});if(!(T.me>0&&T.me>=(T.men[0]?.points||0))||book.titles.includes(q))continue;book.titles.push(q);book.crown=1;keep();achieve('aritorSeason');later(null,16,()=>talk('Herald',TITLE.herald('A fighter of Tega'),{hold:6}))}
      paint_()}
  }
  function paint_(){if(!boards)return;const n=over_(),S=stand_(),F=fixture(n),T=S.T,in_=dayOf(n)-day;boards.ten(S.ten.map(m=>{const p=patronOf(m.id,T.season);return {id:m.id,name:m.id==='me'?'The crawler':m.name,school:m.school,mark:p[1],color:p[2]}}));
    boards.table({head:T.over?'The season':'Round '+T.rounds+' of '+ROUNDS,rows:T.table.map(q=>({school:q.s,points:q.points})),ten:S.ten.map(m=>({name:m.id==='me'?'The crawler':m.name,school:m.school,points:m.points}))});
    boards.slate({title:FORMS[F.form].name,rows:F.five.map(s=>({school:s,rate:rateOn(n,s)})),foot:in_<=0?'at midday':in_===1?'tomorrow at midday':'in '+in_+' days, at midday'})}
  let paintedDay=-1;
  // the lord who takes wagers in the lounge, and the clerks at the gates
  const LORD_AT=[-1.05,10.05,Math.PI/2+0.25];
  function moneyMen(near){
    for(const [i,a] of GATES.entries()){const c=Math.cos(a),s=Math.sin(a),w=windowSide(i),u=(WINDOW.u+0.62)*w,k='clerk'+i,q=A.at(c*WINDOW.v-s*u,s*WINDOW.v+c*u);if(!PEOPLE[k])PEOPLE[k]={name:CLERK.name,seed:360+i*11,body:'merchant',look:{}};
      const g=cast(k,near&&f>0.24&&f<0.86&&Math.hypot(q[0]-me.x,q[1]-me.z)<60&&{x:q[0],y:A.y,z:q[1],yaw:A.face(a-w*Math.PI/2)});if(g?.on){const x=c*WINDOW.v-s*(WINDOW.u-0.55)*w,z=s*WINDOW.v+c*(WINDOW.u-0.55)*w,p=A.at(x,z);talkers.push({k,g,at:{x:p[0],z:p[1]},over:0.8})}}
    if(!PEOPLE.lord)PEOPLE.lord={name:LORD.name,seed:447,body:'robe',role:'noble',people:'koshan',look:{beard:true,wear:['Jewels','Cloak'],smile:0.4}};
    const L=P.civic?.find(b=>b.id==='arenalounge');if(L){const [x,z]=L.world(LORD_AT[0],LORD_AT[1]),g=cast('lord',near&&f>0.3&&f<0.9&&Math.hypot(x-me.x,z-me.z)<40&&{x,y:L.F,z,yaw:L.yaw+LORD_AT[2]});if(g?.on){face(g,3);talkers.push({k:'lord',g})}}
  }
  // what the Veiled Mistress asks: Vania on the bench again, two mornings after she was overheard; the purse; and an answer to bring back (league-lines.js VEIL)
  let veil=null;const veilStep=()=>rec.bench&&book.veil===undefined?'ask':book.veil==='sent'&&gifted()?'back':null;

  /* ---------- the people round it ---------- */
  const looks=new Map();
  function personLook(k){let L=looks.get(k);if(L)return L;const q=PEOPLE[k];L=aritorLook(q.seed,{people:q.people,body:q.body,role:q.role||(q.body==='fighter'||q.body==='brute'?'fighter':'town')});Object.assign(L,q.look);if(q.body==='brute')L.cloth=L.skin;L.face={...L.face,...q.face};if(k==='ezonai'&&gifted())Object.assign(L,GIFTED);looks.set(k,L);return L}
  let geared=false;
  const guest=o=>{const g={on:false,x:0,y:0,z:0,yaw:0,look:null,walk:0,talk:0,act:null,at:undefined,near:1,arm:null,carry:null,...o};life?.guests?.add(g);return g};
  function cast(k,at){let g=folk.get(k);if(!at){if(g)g.on=false;return g}if(!g){g=guest({look:personLook(k),arm:PEOPLE[k].arm||null});folk.set(k,g)}Object.assign(g,{on:true,walk:0,act:null,at:undefined},at);return g}
  const inHall=(x,z,yaw,up=0)=>{const [wx,wz]=H.world(x,z);return {x:wx,y:H.F+up,z:wz,yaw:H.yaw+yaw}};
  const cellOf=k=>{const [s,i]=CELL[k];return H?.cells[(s>0?7:0)+i]};
  const shutCells=on=>{for(const k of ['ezonai','barna','teg','vandian']){const c=cellOf(k);if(!c)continue;if(on&&Math.hypot(me.x-c.x,me.z-c.z)>2.6)c.shut();else if(!on)c.open()}};
  const story=()=>rec.seen===undefined;
  // what is held on a day: the Kirodon until it has been seen, then, once the game masters have written to Tega, Vreh's Valley, and after that
  // the week goes round: a Kirodon, the league, the Valley again, the league (league.js roundOn)
  // The nameless game is held the once, on the next game day after that; and on the day of an eclipse there is the Fourth Battle
  const dark=d=>rec.suffer!==undefined&&!!eclipseOn(d),gameOn=d=>isGameDay(d,rec.seen!==undefined)||dark(d)&&d>rec.suffer;
  const nextOn=t=>{const a=nextGame(t,rec.seen!==undefined);if(rec.suffer===undefined)return a;let e=eclipseDay(t);if(e+WHEN.at-0.02<t)e=eclipseDay(e+1);return e+0.40<a&&e>rec.suffer?e+0.40:a};
  const kindOn=d=>rec.seen===undefined?'kirodon':dark(d)&&d>rec.suffer?'eclipse':rec.vreh!==undefined&&rec.suffer===undefined&&d>rec.vreh+1?'suffer':rec.vreh===undefined&&(letter()!==undefined&&d>letter()||letter()===undefined&&d>rec.seen+3)?'vreh':roundOn(d)!==null?'league':rec.vreh!==undefined&&((d-FIRST_DAY)/2)%4===2?'vreh':'kirodon';
  // whether its people of the book are about: for the Kirodon the once, for Vreh's Valley each time
  const told=(k,d=day)=>k==='league'?plays(d):k!=='kirodon'||story();
  const talkers=[];   // who can be spoken to just now: {k,name,x,z,lines}
  function people(game){
    talkers.length=0;if(gifted()&&!geared){geared=true;looks.delete('ezonai');const g=folk.get('ezonai');if(g){g.look=personLook('ezonai');g.arm='patronsword'}}const near=off(me.x,me.z)<130&&!!H,day_=f>0.24&&f<0.86,before=game&&f>=WHEN.morning&&!run&&done!==day;
    const F=cast('fayodan',near&&day_&&inHall(PEOPLE.fayodan.spot.x,PEOPLE.fayodan.spot.z,PEOPLE.fayodan.spot.yaw));
    if(F?.on){face(F,3.2);talkers.push({k:'fayodan',g:F});
      if(before&&f<WHEN.at&&signed!==day&&greeted!==day&&!watching&&Math.hypot(F.x-me.x,F.z-me.z)<4&&Math.abs(F.y-me.y)<2){greeted=day;talk('Fayodan',next('offer'+kindOn(day),kindOn(day)==='league'?plays(day)?words('league').offer:RESTS.fayodan:kindOn(day)!=='kirodon'?WORDS[kindOn(day)].offer:story()?LINES.offer:LINES.plain),{at:{x:F.x,z:F.z}})}}
    const S=cast('sercie',near&&inHall(PEOPLE.sercie.spot.x,PEOPLE.sercie.spot.z,PEOPLE.sercie.spot.yaw));if(S?.on){face(S,2.6);talkers.push({k:'sercie',g:S})}
    // the morning of the first: a man dying in the last cell, and another at his bars who cannot fight
    const R=cast('rallien',near&&story()&&(before||run)&&inHall(...SICK,Math.PI/2,0.02));if(R?.on){R.act='lie';if(rec.morning!==undefined&&(!dawn_||dawn_.clad))R.look=bare(R.look)}
    const Q=cast('bookkeeper',near&&story()&&before&&inHall(-2.95,7.0,-Math.PI/2));if(Q?.on){if(!dawn_)face(Q,3.4);Q.act='plead';talkers.push({k:'bookkeeper',g:Q})}
    for(const k of ['ezonai','barna','teg','vandian']){
      const c=near&&before&&told(kindOn(day))&&cellOf(k);let at=c?inHall(CELL[k][0]*3.4,H.local(c.x,c.z)[1]-0.2,CELL[k][0]*Math.PI/2):null;   // (by the bars, within a word's reach)
      // at the horn they walk down the passage to the light
      if(!at&&run?.story&&near&&K_()?.t<0){const w=run.walk[k]??={s:0},[s]=CELL[k],q=cellOf(k),[lx,lz]=H.local(q.x,q.z);w.s+=dt_*1.7;const a=Math.abs(lx)-0.55,b=lz+16;if(w.s<a+b){const x=s*Math.max(0.55,Math.abs(lx)-w.s),z=w.s<a?lz:lz-(w.s-a);at={...inHall(x,z,w.s<a?s*Math.PI/2:0),walk:1.7}}}
      const g=cast(k,at);if(g?.on&&!g.walk){if(k==='teg')g.act=null;face(g,3.4);talkers.push({k,g})}
    }
    // one at each gate who knows when the next one is
    for(const [i,a] of GATES.entries()){const [x,z]=A.world(82,a),[ox,oz]=[Math.cos(a+Math.PI/2),Math.sin(a+Math.PI/2)],[lx,lz]=A.local(x,z),side=i===TEGA?-1:1,q=A.at(lx+ox*3.3*side,lz+oz*3.3*side),k='keeper'+i;
      if(!PEOPLE[k])PEOPLE[k]={name:'Gatekeeper',seed:300+i*7,body:'merchant',look:{}};
      const g=cast(k,Math.hypot(q[0]-me.x,q[1]-me.z)<70&&{x:q[0],y:A.y,z:q[1],yaw:A.face(a+Math.PI/2)+(side>0?Math.PI:0)});if(g?.on){face(g,4);talkers.push({k,g})}}
    // the box over the sand
    const kind=run?.kind||kindOn(day),box=game&&(kind==='kirodon'||kind==='eclipse'||kind==='league')&&f>WHEN.crowd&&(f<WHEN.at||run||done===day&&f<WHEN.at+0.13)&&off(me.x,me.z)<200;
    for(const [k,a] of kind==='eclipse'||kind==='league'?[...NOBLE_SEATS,PROUD]:NOBLE_SEATS){const r=57.7,[x,z]=A.world(r,a);cast(k,box&&{x,y:A.y+standAt(r),z,yaw:A.face(Math.PI+a)+(run?.K?gazeTo(x,z,A.face(Math.PI+a)):0),act:run?.K&&run.K.t>0?(cheer>0.75&&k!=='aritea'&&k!=='kalri'?'clap':'watch'):null,talk:said_===k&&speaking>0?1:0})}
    // the company in the lounge below it
    const by=off(me.x,me.z)<110,held=kind==='vreh'||kind==='suffer';
    if(!box)lounge.update(dt_,{me,near:by,tale:kind,bout:run&&held?run:null,early:before&&held&&f>0.385&&!visit,late:game&&!run&&done===day&&(rec.vreh===day||rec.vrehAt===day||rec.suffer===day)&&f<WHEN.at+0.15,speaking});else glass?.star(null);for(const q of lounge.talkers)talkers.push(q);
    moneyMen(off(me.x,me.z)<140);visits(before&&kind==='suffer'&&near);morning(before&&story()&&near);benches();veiled();   // (after the lounge, which sends Kalri off when nobody is in it)
  }
  // the first morning, once: how Ezonai comes to be in that cell (script.js MORNING). It begins when the crawler walks in among the cells, and goes on
  // without them; whoever comes late finds him locked in. SICK: where Rallien lies
  let bare_=null;const bare=L=>bare_??={...L,wear:[]};
  const SICK=[5.0,-0.35];let dawn_=null;
  function morning(on){
    if(!on||rec.morning!==undefined&&!dawn_){if(dawn_||folk.get('huska')?.on){dawn_=null;cast('huska',null)}return}
    const c=cellOf('ezonai'),[mx,mz]=H.local(me.x,me.z);
    // (too late in the morning for all of it: it has been)
    if(!dawn_&&f>0.39){rec.morning=day;keep();return}
    if(!dawn_){cast('ezonai',null);cast('huska',inHall(-0.4,12.2,0)).arm='sword';if(c.door?.open===false)c.open();for(let i=talkers.length-1;i>=0;i--)if(talkers[i].k==='ezonai')talkers.splice(i,1);if(!inside()||mz>12.0||watching)return;dawn_={i:0,t:0,at:{huska:[-0.4,12.2,0],fayodan:[PEOPLE.fayodan.spot.x,PEOPLE.fayodan.spot.z,PEOPLE.fayodan.spot.yaw]},walk:{},act:{},arm:{huska:'sword'},clad:false,did:-1};rec.morning=day;keep()}
    const M=dawn_,home=[PEOPLE.fayodan.spot.x,PEOPLE.fayodan.spot.z],where=k=>M.at[k]||(k==='rallien'?SICK:k==='bookkeeper'?[-2.95,7.0]:null);
    if(!inside()&&off(me.x,me.z)>75){dawn_=null;cast('huska',null);c.shut();return}
    M.t+=dt_;const S_=MORNING[M.i],nextStep=()=>{M.i++;M.t=0};
    // everybody on their way goes on: along the passage, in by a door, never through the bars
    for(const k in M.walk){const w=M.walk[k],p=M.at[k];let left=dt_*(w.run?3.6:1.5);while(left>0&&w.way.length){const [x,z]=w.way[0],dx=x-p[0],dz=z-p[1],d=Math.hypot(dx,dz);if(d>1e-3)p[2]=Math.atan2(-dx,-dz);if(d<=left){p[0]=x;p[1]=z;left-=d;w.way.shift()}else{p[0]+=dx/d*left;p[1]+=dz/d*left;left=0}}if(!w.way.length)delete M.walk[k]}
    if(!S_){if(!M.walk.fayodan){dawn_=null;return}}
    else if(Array.isArray(S_)){if(speaking<=0){const [k,t]=S_,q=where(k),g=folk.get(k),p=q?H.world(q[0],q[1]):g?[g.x,g.z]:null;talk(PEOPLE[k].name,t,{at:p&&{x:p[0],z:p[1]}});said_=k;nextStep()}}
    else{
      if(M.did!==M.i&&speaking<=0){M.did=M.i;M.t=0;
        for(const k in S_.go||{}){const to=S_.go[k]==='home'?home:S_.go[k],p=M.at[k],in0=p[0]>2.4&&p[1]<13,in1=to[0]>2.4&&to[1]<13,way=[];
          if(in0)way.push([2.9,0.34],[1.6,0.34]);if(in0!==in1||Math.abs(p[1]-to[1])>3){if(p[1]>13)way.push([0,13.9],[0,12.6]);if(!in0&&p[1]<13&&Math.abs(p[0])>1.2)way.push([0.6*Math.sign(p[0]),p[1]]);if(to[1]>13)way.push([0,12.6],[0,13.9])}if(in1)way.push([1.6,0.34],[2.9,0.34]);way.push([...to]);M.walk[k]={way,run:!!S_.run}}
        if(S_.door==='open'){c.open();hall_('aritorHouseDoor',2.4,0.34)}
        const D=S_.do;if(D==='rattle')for(const s of [0,0.35,0.7])later(null,s,()=>hall_('aritorBlades',2.4,-0.7,{vol:0.6}));
        else if(D==='turn'){M.act.huska=M.act.fayodan='crouch';M.arm.huska=null}
        else if(D==='shove'){M.act.fayodan=null;M.at.huska[0]=5.0;M.at.huska[1]=0.75;M.act.huska='fall';M.fell=0;hall_('aritorThud',4.6,0.6);hall_('aritorGrunt',3.6,0.5)}
        else if(D==='bars'){M.act.huska='bars';M.at.huska=[2.86,-0.55,Math.PI/2]}
        else if(D==='sword'){M.arm.huska='sword';hall_('aritorBlades',2.4,-0.5,{vol:0.4})}
        else if(D==='slam'){hall_('aritorBlades',-2.6,1.2,{hard:true});hall_('aritorThud',-2.6,1.2)}
        else if(D==='armor')M.act.huska='crouch'}
      if(M.did===M.i){
        const busy=!S_.along&&Object.keys(S_.go||{}).some(k=>M.walk[k]);
        if(!busy){if(S_.door==='shut'&&!M.shut){M.shut=true;c.shut();hall_('aritorBlades',2.4,0.34,{hard:true})}
          for(const k in S_.face||{}){const q=where(S_.face[k]),p=M.at[k];if(q&&p)p[2]=Math.atan2(p[0]-q[0],p[1]-q[1])}
          if(M.t>=(S_.wait||0)&&(S_.wait||!S_.go||S_.along||(M.rest=(M.rest||0)+dt_)>0.25)){M.rest=0;if(S_.do==='armor'){M.clad=true;M.act.huska=null;M.at.huska=[3.4,-0.9,Math.PI/2]}if(S_.do==='bars'||S_.do==='sword')M.act.huska=S_.do==='bars'?'bars':null;if(S_.along)M.left=true;nextStep()}}
        else M.t=0}
    }
    if(M.fell!==undefined)M.fell+=dt_;
    const draw_=(k,who)=>{const p=M.at[k],g=cast(who,{...inHall(p[0],p[1],p[2]),walk:M.walk[k]?(M.walk[k].run?3.6:1.5):0,talk:said_===k&&speaking>0?1:0});if(!M.walk[k]){g.act=M.act[k]||null;if(g.act==='fall')g.at=Math.min(1.16,M.fell)}return g};
    // (before he has the dead man's armor on, he is a slave with an armful of weapons)
    if(M.clad)cast('huska',null);else{const g=draw_('huska','huska');g.arm=M.act.huska?null:M.arm.huska;cast('ezonai',null)}
    if(M.walk.fayodan||!M.left){const g=draw_('fayodan','fayodan');g.arm=null}
    for(let i=talkers.length-1;i>=0;i--)if((M.left?['ezonai']:['ezonai','fayodan']).includes(talkers[i].k)||talkers[i].k==='bookkeeper'&&M.i<3)talkers.splice(i,1);
  }
  const hall_=(name,x,z,o={})=>{const [X,Z]=H.world(x,z);heard(name,X,Z,34,o)};
  // the morning of the nameless game: somebody comes down the passage to Ezonai's bars, says what he came to say, and goes. What is done as a line is
  // said (SUFFER.visit's third word): strike, the flat of his sword on the fingers round the bars; laugh; horn; turn, on his way, and back once more;
  // gone, when he is out of earshot
  const BLOW=0.38,DRAWN=1.15;
  function visits(on){
    if(!on){if(visit){visit=null;cast('kalri',null)}return}const c=cellOf('ezonai');if(!c||rec.visit===day&&!visit)return;const [lx,lz]=H.local(c.x,c.z),s=CELL.ezonai[0],[mx,mz]=H.local(me.x,me.z);
    if(!visit){if(!inside()||Math.hypot(mx-s*2,mz-lz)>11||f<0.29)return;visit={at:0,i:0,s:'in',hurt:0,sword:-1};rec.visit=day;keep()}
    const v=visit,L=SUFFER.visit,far=15,x=s*1.2,next=L[v.i];let d=0,yaw=-s*Math.PI/2,walk=0,hand={};
    const line=()=>{const [k,t]=L[v.i++],g=folk.get(k);v.t=0;talk(PEOPLE[k].name,t,{at:g?{x:g.x,z:g.z}:null});said_=k};v.t=(v.t||0)+dt_;
    if(v.sword>=0){v.sword+=dt_;hand={arm:'firesteel',act:'slap',at:Math.min(v.sword,DRAWN)}}
    if(v.s==='in'){v.at+=dt_*1.55;d=Math.max(0,far-v.at);yaw=Math.PI;walk=1.6;if(d<=0){v.s='talk';v.t=0}}
    else if(v.s==='talk'){
      if(v.sword>=BLOW&&!v.hit){v.hit=true;v.hurt=1;const [X,Z]=H.world(s*2.4,lz);heard('aritorBlades',X,Z,40,{hard:true,vol:1});heard('aritorStrike',X,Z,30,{})}
      if(speaking<=0){const what=next?.[2];
        if(what==='gone'||!next){v.s='out';v.at=v.back||0}
        else if(what==='strike'&&v.sword<0)v.sword=0;else if(what==='strike'&&v.sword<DRAWN){}
        else if(what==='horn'&&!v.horn){v.horn=1;v.t=0;heard('aritorHorn',me.x,me.z,60,{vol:0.6})}else if(what==='horn'&&v.t<1.6){}
        else if(what==='turn'&&(v.back||0)<1.5){v.back=(v.back||0)+dt_*1.3;yaw=0;walk=1.3}
        else line()}
      d=v.back||0;if(v.back&&!walk)yaw=-s*0.9;
      if(v.i>=L.findIndex(q=>q[2]==='laugh')&&v.sword>=0&&speaking<=0){v.sword=-1;hand={}}   // (put away again before he laughs)
    }else if(v.s==='out'){v.at+=dt_*1.7;d=v.at;yaw=0;walk=1.6;if(d>far+2){v.s='after';cast('kalri',null)}}
    if(v.s==='after'){if(speaking<=0){if(v.i<L.length&&inside())line();else visit=null}}
    else cast('kalri',{...inHall(s*0.35+(x-s*0.35)*Math.max(0,1-d/2.5),lz-d,yaw),walk,talk:said_==='kalri'&&speaking>0&&!hand.act?1:0,arm:null,...hand});
    // he has hold of the bars, and then of his fingers
    const e=folk.get('ezonai');if(e?.on&&visit&&d<6){Object.assign(e,inHall(s*2.86,lz-0.2,s*Math.PI/2));e.act=v.hurt?'armband':v.i>1?'bars':null;e.arm=null}
  }
  // outside, when it is over: two who do not know that anybody hears them
  function benches(){
    const on=rec.suffer===day&&done===day&&!run&&f<WHEN.at+0.20&&!watching,r=off(me.x,me.z);if(!on||r<92||r>150||rec.bench&&!bench){if(bench&&(!on||r>170)){bench=null;for(const k of ['vania','aritea'])cast(k,null)}if(!bench)return}
    if(!bench){const [lx,lz]=A.local(me.x,me.z),a=Math.atan2(lz,lx),g=GATES.map(q=>[Math.abs(Math.atan2(Math.sin(q-a),Math.cos(q-a))),q]).sort((p,q)=>p[0]-q[0])[0][1],b=g+0.10,[x,z]=A.world(94.5,b);if(P.civicAt?.(x,z))return;bench={a:b,i:-1,t:0,x,z}}
    const B=bench,[ax,az]=A.world(93.4,B.a+0.045),y=P.heightAt?Math.max(A.y,P.heightAt(B.x,B.z)):A.y,near=Math.hypot(me.x-B.x,me.z-B.z)<10;B.t+=dt_;
    if(near&&speaking<=0&&!rec.bench){B.i++;if(B.i<SUFFER.bench.length){const [k,t]=SUFFER.bench[B.i];B.who=k;talk(PEOPLE[k].name,t,{at:{x:B.x,z:B.z}})}else{rec.bench=true;B.who='';keep();achieve('aritorOverheard')}}if(speaking<=0&&B.who)B.who='';
    const yaw=Math.atan2(-(ax-B.x),-(az-B.z));cast('vania',{x:B.x,y,z:B.z,yaw,talk:B.who==='vania'?1:0});cast('aritea',{x:ax,y,z:az,yaw:yaw+Math.PI,talk:B.who==='aritea'?1:0});
  }
  // lines of several people, one after another, for as long as somebody is there to hear them
  function chain(L,at,then=()=>{}){let t=0;const [x,z]=[me.x,me.z];for(const [k,text] of L){later(null,t,()=>{if(Math.hypot(me.x-x,me.z-z)<9){const g=folk.get(k);said_=k;talk(PEOPLE[k].name,text,{at:g?{x:g.x,z:g.z}:null})}});t+=Math.min(9,readTime(text)/1000+0.5)+0.35}later(null,t,then);return t}
  // Vania, on the bench by the gate where she was overheard: two days after, and again when there is an answer to bring her
  function veiled(){
    const step=veilStep(),r=off(me.x,me.z),on=step&&(step==='back'||day>=(rec.suffer??0)+2)&&f>0.29&&f<0.72&&!watching&&!run&&!bench&&r>90&&r<150;
    if(!on){if(veil&&(!step&&!veil.busy||r>=165||r<=86||f<=0.29||f>=0.74)){veil=null;cast('vania',null)}if(!veil)return}
    if(!veil){const [lx,lz]=A.local(me.x,me.z),a=Math.atan2(lz,lx),g=GATES.map(q=>[Math.abs(Math.atan2(Math.sin(q-a),Math.cos(q-a))),q]).sort((p,q)=>p[0]-q[0])[0][1],b=g+0.10,[x,z]=A.world(94.5,b);if(P.civicAt?.(x,z))return;veil={a:b,x,z,busy:false}}
    const y=P.heightAt?Math.max(A.y,P.heightAt(veil.x,veil.z)):A.y,g=cast('vania',{x:veil.x,y,z:veil.z,yaw:A.face(veil.a),talk:said_==='vania'&&speaking>0?1:0});if(!g)return;face(g,7);if(veil.busy||!step)return;
    talkers.push({k:'vania',g,veil:()=>{veil.busy=true;const T=chain(step==='ask'?VEIL.ask:VEIL.back,'vania',()=>{if(!veil)return;veil.busy=false;
        if(step==='back'){book.veil='done';keep();purse()?.earn(64);snd('aritorCoin');achieve('aritorVeil');return}
        if(Math.hypot(me.x-veil.x,me.z-veil.z)>9)return;menu.open({id:'veil',name:'Vania',at:{x:veil.x,z:veil.z}});menu.show([{label:'I will carry it',go:()=>{book.veil='carried';keep();menu.close();talk('Vania',VEIL.yes,{at:{x:veil.x,z:veil.z}});say('You carry a sealed purse for Master Fayodan.',5)}},{label:'Not I',go:()=>{menu.close();talk('Vania',VEIL.no,{at:{x:veil.x,z:veil.z}})}}],'She holds out a small purse with a seal on it.')});void T}})}
  function gazeTo(x,z,base){const e=run.K.who?.('ezonai');if(!e||!run.K.up(e))return 0;const [wx,wz]=A.at(e.x,e.z),y=Math.atan2(x-wx,z-wz);return clamp(Math.atan2(Math.sin(y-base),Math.cos(y-base)),-0.6,0.6)}
  const face=(g,r)=>{const dx=me.x-g.x,dz=me.z-g.z;if(Math.hypot(dx,dz)<r&&Math.abs(me.y-g.y)<2){const y=Math.atan2(-dx,-dz);g.yaw=y}};
  let dt_=0;const K_=()=>run?.K;lounge=createLounge({P,cast,talk,glass});

  /* ---------- the fight ---------- */
  const fighterLooks=[];
  function lookOf(q){
    if(q.name&&PEOPLE[q.name])return personLook(q.name);if(run.kind==='vreh')return dressed(q);if(run.kind==='suffer')return uniform(q);if(run.kind==='league')return schooled(q);const c=CLOTH[q.school],s=1000+q.i*13+q.school,L=aritorLook(s,{role:'fighter',body:q.brute?'brute':'fighter'}),v=0.8+((q.i*7)%10)*0.04;
    if(!q.brute)L.cloth=c.map(x=>x*v);L.second=c.map(x=>x*(v+0.1));return L;
  }
  // each school of the league in its own color, and in what it fights in; a man the city knows wears more of it
  const KIT=[['Vest'],['Vest','Guard'],['Vest','Helm2','Guard'],[],['Vest'],['Guard'],['Vest'],['Guard']];
  function schooled(q){const s=run.K.five[q.school],S=SCHOOLS[s],seed=q.star!==undefined?40000+q.star*31:12000+s*400+q.i*13,brute=q.star!==undefined?q.star%3===0:q.brute&&s!==2,L=aritorLook(seed,{role:'fighter',body:brute?'brute':'fighter'}),v=0.8+((q.i*7)%10)*0.04;
    if(!brute||q.star!==undefined)L.cloth=S.cloth.map(x=>x*v);L.second=S.cloth.map(x=>x*(brute?1:0.45));if(!brute)L.wear=q.star!==undefined?[...new Set([...KIT[s],'Vest','Guard'])]:KIT[s].filter((_,i)=>(q.i*0.618+i*0.37)%1<0.75);if(q.star!==undefined)L.scale=(L.scale||1)*1.04;return L}
  // got up as those who fought there: the militia in helmets and red, the bandits in the colors of the woods, the rebels in black
  function dressed(q){const c=CLOTHS[q.school],L=aritorLook(5000+q.i*17,{role:'fighter',body:'fighter'}),v=0.75+((q.i*7)%10)*0.055,r=(q.i*0.618)%1;L.cloth=c.map(x=>x*v);L.second=q.school===1?[0.115,0.070,0.032].map(x=>x*v):q.school===0?[0.20,0.12,0.05]:[0.065,0.05,0.042];
    L.wear=q.school===0?['Vest','Helm2','Guard']:q.school===1?(r<0.7?['Vest']:[]).concat(q.name==='feather'?['Helm2']:[]):['Vest',...(r<0.35?['Helm2']:[]),'Guard'];return L}
  // the armor of Kosh for all of the fighters, and people as they were when they were taken
  function uniform(q){
    if(q.maja){const L=aritorLook(8000+q.i*29,{role:q.child?'urchin':'slave',people:'majan',body:q.child?q.woman?'girl':'boy':q.woman?'weaver':'carter',dull:0.72});if(q.child)L.smile=0;if(q.name==='man')Object.assign(L,{iris:'#8fb07a',scale:1.0});return L}
    const c=S_CLOTHS[q.school],L=aritorLook(5000+q.i*17,{role:'fighter',body:'fighter'}),v=0.8+((q.i*7)%10)*0.045;L.cloth=c.map(x=>x*v);L.second=[0.16,0.11,0.05].map(x=>x*v);L.wear=['Vest','Helm2','Guard'];return L}
  function begin(n,{story:tale,kind,who=[],o:own={}},t){
    lower();kind=GAMES[kind]||kind==='league'?kind:'kirodon';const G=gameOf(kind,n),F_=G.F,E=kind==='eclipse'&&eclipseOn(n),h0=E&&day+f+47/1800,K=G.make({seed:n,story:!!tale,crawlers:who.map(w=>w.id),...(F_&&{form:F_.form,twist:F_.twist,five:F_.five,men:roster(seasonOf(F_.r)),steel:Array.isArray(own?.steel)?own.steel:[],gift:!!own?.gift}),...(E&&{dark:{from:clamp((E.from-h0)*1800,14,60),to:clamp((E.to-h0)*1800,150,240)}})});for(const w of who)K.sheet(w.id,{hp:w.hp,arm:w.arm});
    run={n,K,G,kind,show:SHOW[kind]||null,at0:K.start??G.start,rest:K.salute??G.salute,story:!!tale,own,who,tell:0,acc:0,evs:[],draw:[],walk:{},fresh:true,downs:[],near:0};if(t!==undefined)K.t=t;done=n;
    run.draw=K.F.map(q=>q.hero!==null?null:guest({look:fighterLooks[q.i+q.school*200+(tale?1000:0)+({vreh:3000,suffer:6000,eclipse:9000}[kind]||0)+(F_?20000+F_.five[q.school]*1000+(q.star??0)*8000:0)]??=lookOf(q),arm:q.arm,x:0,z:0}));
    run.show?.begin(K);things?.clear();things?.bars(1);shutCells(false);me_.out=null;me_.sw=-1;answer=null;
    if(H&&inside())snd('aritorPulleys',{});
  }
  function lower(){if(!run)return;run.show?.end();riding_=null;for(const g of run.draw)if(g)life?.guests?.delete(g);for(const b of bearers)for(const g of [b.a,b.b,b.c])life?.guests?.delete(g);bearers.length=0;for(let i=0;i<BEARERS;i++)things?.stretcher(i,null);things?.bars(0);things?.clear();things?.roll(null);things?.beam(null,9);run=null}
  const inside=()=>H&&P.civicAt?.(me.x,me.z)===H,mySelf=()=>run?.K.hero(mine())||null,within=()=>off(me.x,me.z)<95;
  const due=()=>gameOn(day)&&f>=WHEN.at&&f<(dark(day)?WHEN.at+0.012:WHEN.till)&&done<day;

  // what the fight says happened, for whoever is there to see and hear it
  function events(list){
    const K=run.K,id=mine(),my=mySelf();
    for(const e of list){
      const [k,i,by,pts]=e,calm=run.kind==='suffer';if(k==='still'){(run.still??=new Set()).add(i);run.downs.push({i,t:K.t,taken:false})}if(run.show?.event(e)){if(k==='part')box(i);continue}const q=K.F[i],w=q?A.at(q.x,q.z):run.show&&K.F[by]?A.at(K.F[by].x,K.F[by].z):[A.x,A.z];
      if(k==='hit'||k==='clang'||k==='blocked'){
        const own=!!my&&(q===my||K.F[by]===my);if(q===my&&k==='hit'&&(by>=0||clock>(me_.ouch||0))){me_.ouch=clock+0.6;hurt();rumble(0.5,160);me_.shown=1}
        if(clock>clash||own){clash=clock+0.075;const staff=q?.style==='staff';if(k==='hit')heard('aritorStrike',...w,own?200:46,{hard:own});else heard(staff?'aritorStaves':'aritorBlades',...w,own?200:60,{hard:k==='blocked',vol:own?1:0.8})}
        if(k==='hit'&&Math.hypot(w[0]-me.x,w[1]-me.z)<70&&!(q&&q===my))things?.hit(w[0],A.y+(q?A.floor(q.x,q.z)+1.1:1.0),w[1],gore(),gore()?6:3);
      }else if(k==='down'){
        run.downs.push({i,t:K.t,taken:false});if(!calm||K.F[i]?.i%9===0)cheer=Math.max(cheer,K.F[by]===my||Math.hypot(w[0]-me.x,w[1]-me.z)<20?1:0.6);if(clock>said){said=clock+1.6;heard('aritorRoar',A.x,A.z,240,{vol:0.55})}
        things?.hit(w[0],A.y+A.floor(q.x,q.z)+0.4,w[1],false,calm?2:6);if(gore()&&A.floor(q.x,q.z)<0.5)things?.stain(w[0],w[1],1.2);if(calm){if(q===my)fell();continue}
        if(K.F[by]===my&&my)say(pts>1?'The one in the red light. '+pts+' points!':'One down. '+(K.points[id]||0)+(K.points[id]===1?' point':' points')+'.',2.2);
        else if(q===my)fell();
      }else if(k==='bonus'){if(q===my)say(((run.kind==='league'?BONUS:WORDS[run.kind].bonus)?.[pts])?.replace('#',by)||'',2.6);
      }else if(k==='pair'){if(q===my&&run.K.F[by])say(YOURS(run.G.names[run.K.F[by].school]),3)
      }else if(k==='mark'){heard('aritorCoward',A.x,A.z,400);cheer=1;if(q===my)say(words(run.kind,run.n).mark||'The horn of the coward. The red light is on you: they are all coming, so stand and fight!',5);if(q.name==='ezonai'||run.kind==='eclipse')box('mark')}
      else if(k==='clear'){if(q===my)say('The red light swings away.',2.5)}
      else if(k==='horn'){if(i<=2||i===4)heard('aritorArenaHorn',A.x,A.z,500,{n:i});else{heard('aritorArenaHorn',A.x,A.z,500,{n:3});cheer=1;roll=true;if(run.story&&run.kind==='kirodon')later('horn3',9);if(run.kind==='league'&&within()){const F=run.G.F;if(F.twist)later(null,3,()=>talk('Herald',HERALD.twist(F.twist),{hold:4}));boxQ.length=0;boxQ.push(...(gifted()&&!book.sneer?(book.sneer=1,keep(),VEIL.box):BOX.start(F)))}}
        if(i===1){box('horn1');heard('aritorBellows',A.x,A.z,300)}if(i===2){heard('aritorAnthem',A.x,A.z,400);if(run.kind==='league'&&within())later(null,3,()=>talk('Herald',HERALD.start(run?.G.F||roundFor(day)),{hold:7}))}if(i===4)over()}
      else if(k==='flood'){if(within()){flood=1;snd('aritorFlood',{});if(calm)rumble(0.6,900)}}
      else if(k==='cry'){if(within()&&i)talk('Herald',LINES.count(i),{hold:3});heard('aritorRoar',A.x,A.z,260);cheer=0.9;if(i>20&&run.kind!=='league')box('cry')}
      else if(k==='box')box(i);
      // on the hill: the sword that breaks, the spear in his shoulder, and what comes of it
      else if(k==='crush'||k==='stuck'||k==='twist'||k==='rip'){heard('aritorStrike',...w,90,{hard:true});if(k==='crush')heard('aritorThud',...w,90);if(Math.hypot(w[0]-me.x,w[1]-me.z)<80)for(let j=0;j<(k==='crush'?3:2);j++)things?.hit(w[0],A.y+A.floor(q.x,q.z)+(k==='crush'?1.65:1.45),w[1],gore(),gore()?6:2)}
      else if(k==='snap'){heard('aritorBlades',...w,120,{hard:true});heard('aritorStaves',...w,90,{hard:true})}
      else if(k==='spit'){if(gore())things?.stain?.(w[0],w[1],0.35)}
      else if(k==='tell'){if(Math.hypot(w[0]-me.x,w[1]-me.z)<16&&run.show?.tells?.[by])say(run.show.tells[by],4.5)}
      else if(k==='say'){const d=Math.hypot(w[0]-me.x,w[1]-me.z);if(d<48){const n=PEOPLE[q.name]?.name||'Fighter';talk(n,run.show&&run.show.says[by]||LINES[by]||SAYS[by],{at:{x:w[0],z:w[1]}})}box(by)}
    }
  }
  // the four in the box, to whoever is near enough to hear them
  const boxQ=[];
  function box(on){if(run?.kind==='league'||!run?.story&&run?.kind!=='eclipse'||run.show&&run.kind!=='eclipse')return;if(run.kind!=='eclipse'){const b=LINES.box.find(q=>q.on===on);if(b){boxQ.length=0;boxQ.push(...b.say)}return}const b=(run.kind==='eclipse'?ECLIPSE:LINES).box.find(q=>q.on===on);if(!b)return;const g=folk.get(b.who);if(!g?.on||Math.hypot(g.x-me.x,g.z-me.z)>30||Math.abs(g.y-me.y)>5)return;later(null,0,()=>{said_=b.who;talk(PEOPLE[b.who].name,b.line,{at:{x:g.x,z:g.z}})})}
  // one says a line, and the next answers it
  function boxed(){if(!boxQ.length||speaking>0)return;if(!run?.story&&run?.kind!=='league'){boxQ.length=0;return}const [k,t]=boxQ.shift(),g=folk.get(k);if(!g?.on||Math.hypot(g.x-me.x,g.z-me.z)>30||Math.abs(g.y-me.y)>5){boxQ.length=0;return}said_=k;talk(PEOPLE[k].name,t,{at:{x:g.x,z:g.z}})}
  let flood=0,gloom=0;const waits=[];function later(on,s,fn){waits.push({t:s,fn:fn||(()=>box(on))})}
  function fell(){if(me_.out)return;me_.out={k:'fell',t:0};me_.sw=-1;rumble(1,400);rec.fights++;rec.best=Math.max(rec.best,run.K.points[mine()]||0);keep()}
  function over(){
    cheer=1;roll=true;later('over',3);things?.bars(0);const my=mySelf(),valley_=run.kind==='vreh',kind=run.kind,first_=within()&&!watching;
    if(valley_&&within())later(null,8.5,()=>say(WORDS.vreh.wake,4.5));
    if(valley_){if(within()&&!watching){const first=rec.vreh===undefined;if(first)rec.vreh=run.n;rec.vrehAt=run.n;if(my?.state==='ride')rec.rode=run.n;keep();if(first)news('vreh')}}   // (vrehAt, rode: that evening's feast at the school)
    else if(kind==='suffer'){if(first_){if(rec.suffer===undefined){rec.suffer=run.n;news('suffer')}rec.spared=run.K.spared;keep();if(my&&run.K.spared)achieve('aritorStill')}}
    else if(kind==='eclipse'){if(first_){rec.eclipse=run.n;keep();news('eclipse');later(null,2.5,()=>{heard('aritorRoar',A.x,A.z,300);talk('The seats',ECLIPSE.chant,{hold:3,voice:false})});later(null,7,()=>box('point'))}if(my)achieve('aritorEclipse')}
    else if(kind==='league'){const R_=run.K.result(),n=run.G.F.r;if(first_){book.res[n]=R_;const mine_=run.K.points[mine()];if(my)book.mine[n]=mine_||0;book.seen=(book.seen||0)+1;keep();const T=seasonAt(n+1,{results:book.res,mine:book.mine,steel:desk.steel()});later(null,4,()=>{heard('aritorRoar',A.x,A.z,300);talk('Herald',HERALD.result(R_.first,run?.K.five.includes(TEGA_SCHOOL)?TEGA_SCHOOL:null,nth(placeOf(T,TEGA_SCHOOL))),{hold:6})})}if(my)achieve('aritorLeague')}
    else if(run.story&&within()&&!watching){rec.seen=run.n;rec.date=sky.title||'';keep();news('kirodon')}
    if(my&&run.K.up(my)&&!me_.out){me_.out={k:'stood',t:-run.rest};rec.fights++;rec.stood++;rec.best=Math.max(rec.best,run.K.points[mine()]||0);keep();if(kind!=='suffer'&&kind!=='league')achieve('aritorStanding')}
    else if(within())say(kind==='league'?words('league',run.n).over:WORDS[kind].over&&kind!=='kirodon'?WORDS[kind].over:'Forty-eight still stand. The horn, and it is over.',4);
    if(my&&valley_)achieve('aritorVreh');else if(my&&kind==='kirodon')achieve('aritorKirodon');if(my?.state==='ride')achieve('aritorStampede');
  }
  // carried out, or walked: the dark, then a bed and a bill, or the trainer and a share
  function away(dt){
    const o=me_.out;if(!o)return;o.t+=dt;
    if(o.t<0)return;fade=o.moved?Math.max(0,1-(o.t-1.7)/1.4):clamp(o.t/1.2,0,1);
    if(o.t>=1.5&&!o.moved){o.moved=true;if(!H){me_.out=null;return}
      const pts=o.points=run?.K.points[mine()]||0,stood=o.k==='stood',T=patron()?{...terms(),healer:1,by:patron()}:terms(),still=run?.kind==='suffer'||o.suffer,s=still?{all:0,keeps:0,yours:0}:settle(pts,stood,T.cut),bill=Math.round(HEALING*(1-T.healer)),m=purse();
      const at=stood?inHall(1.0,18.2,-2.0):inHall(-11.7,15.1,0.4);put(at.x,at.z,-at.yaw,at.y);
      const say_=[];if(s.yours){m?.earn(s.yours)}if(T.by&&stood&&!still){m?.earn(PATRON_GIFT);say_.push(RISEN.gift(T.by[0],coinWords(PATRON_GIFT)).trim())}
      if(!stood){if(!bill)say_.push(T.by?T.by[0][0].toUpperCase()+T.by[0].slice(1)+' has paid the sercie.':'Fayodan has paid the sercie, and says so.');else if(m?.pay(bill))say_.push('Fayodan has paid the sercie '+coinWords(bill)+' out of your purse.');else{rec.debt=(rec.debt||0)+bill;say_.push('The sercie asks '+coinWords(bill)+'. Fayodan has written it down against you.')}}
      else if(rec.debt){if(m?.pay(rec.debt)){say_.push('He keeps '+coinWords(rec.debt)+' for the healer from last time.');rec.debt=0}}
      keep();o.bill=still&&stood?SUFFER.after(rec.spared||0):(stood?'':'You wake in the sick bay under the seats. ')+(pts?pts+(pts===1?' point: ':' points: ')+coinWords(s.all)+', and Tega keeps '+coinWords(s.keeps)+'. ':stood?'No points, but you stood: '+coinWords(s.yours)+'. ':'')+say_.join(' ')}
    if(o.moved&&!o.told&&o.t>2.4){o.told=true;say(o.bill.trim(),7);const g=folk.get(o.k==='stood'?'fayodan':'sercie');later(null,7.5,()=>{const k=o.k==='stood'?'fayodan':'sercie';if(g?.on&&Math.hypot(g.x-me.x,g.z-me.z)<8)if(!(o.k==='stood'&&rec.suffer===day))talk(PEOPLE[k].name,k==='fayodan'?LINES.won[0]:LINES.cells.sercie[0])});rise_()}
    if(o.moved&&o.t>3.3){me_.out=null;fade=0}
  }

  // up among the ten, down again, and first of the season: Fayodan has a word about each
  function rise_(){const g=folk.get('fayodan');if(!g?.on||Math.hypot(g.x-me.x,g.z-me.z)>7||speaking>0)return false;const k=book.crown?'crown':book.risen?'risen':book.fell?'fell':'';if(!k)return false;delete book[k];keep();const at={x:g.x,z:g.z};
    if(k==='crown'){purse()?.earn(TITLE_PRIZE);snd('aritorCoin');talk('Fayodan',TITLE.fayodan[0],{at});later(null,9.4,()=>talk('Fayodan',TITLE.fayodan[1],{at}))}else talk('Fayodan',k==='risen'?RISEN.fayodan((patron()||patronOf('me',0))[0]):RISEN.fallen,{at});return true}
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
      if(!watching&&(run.tell-=dt)<=0){run.tell=TELL;send({op:'state',n:run.n,kind:run.kind,story:run.story?1:0,who:run.who,...(run.kind==='league'&&{o:run.own}),ev:run.evs.splice(0).slice(-40),...K.pack()})}
    }else{K.t+=dt;for(const q of K.F)if(q.mv){q.mt+=dt;if(q.mt>(K.pose?K.durOf(q.mv):STYLES[q.style].moves[q.mv].dur))q.mv=null}}
    draw(dt);
    // his own weapon
    if(my&&!me_.out&&!watching&&K.t>run.at0){
      const W=ARMS[my.arm]||ARMS.sword;me_.wait-=dt;me_.block+=((me.guard&&me_.sw<0?1:0)-me_.block)*Math.min(1,dt*12);
      const g=me_.block>0.5;if(g!==!!me_.told){me_.told=g;send({op:'guard',n:run.n,g:g?1:0})}
      const deed=run.show?.offer(my,K,me);if(deed){aimed=true;label=deed.label;if(me.press){used=true;if(boss){K[deed.op](mine());const L=K.ev.splice(0);run.evs.push(...L.filter(e=>e[0]!=='swing'));events(L)}else send({op:deed.op,n:run.n})}}
      if(me.press&&!deed&&me_.wait<=0&&me_.sw<0&&!me.guard){me_.sw=0;me_.struck=false;me_.wait=W.wait;snd(my.arm==='bow'?'aritorBow':my.arm==='warhammer'?'swingHammer':'swingSteel',{});K.swing(mine());if(!boss)send({op:'swing',n:run.n})}
      if(me_.sw>=0){me_.sw+=dt/W.wait;if(!me_.struck&&me_.sw>0.44){me_.struck=true;const B={reach:W.reach,dmg:my.dmg_*W.dmg,wide:W.wide,pitch:+(me.pitch||0).toFixed(3)};if(boss){K.strike(mine(),B);const L=K.ev.splice(0);run.evs.push(...L.filter(e=>e[0]!=='swing'));events(L)}else send({op:'hit',n:run.n,...B})}if(me_.sw>=1)me_.sw=-1}
      if(K.t>2&&K.over===null&&!A.onSand(me.x,me.z,me.y)&&!boss){me_.gone=(me_.gone||0)+dt}
    }
    // the tower, the flags and the rolls
    const M=K.mark>=0?K.F[K.mark]:null;if(M){const [x,z]=A.at(M.x,M.z);things?.beam({x,z,y:A.y+A.floor(M.x,M.z)},dt)}else things?.beam(null,dt);
    things?.flags(run.G.total-K.standing);if(run.kind==='league'&&boards)boards.update?.(me.eye||me);
    if((run.roll=(run.roll||0)-dt)<0){run.roll=0.5;const up=[0,0,0,0,0],pt=[0,0,0,0,0];for(const q of K.F){if(K.up(q))up[q.school]++;pt[q.school]+=q.got}if(K.sum)K.sum().forEach((n,i)=>{pt[i]=n});things?.roll(K.t>-CEREMONY-4&&!(K.over!==null&&run.kind==='league'&&K.t<K.over+0.6)?run.G.names.map((name,i)=>({name:name.replace(' School',''),up:up[i],points:pt[i],of:run.G.each,ink:run.G.inks?.[i],...(run.G.of&&{of:run.G.of[i]})})):null,run.G.foot(K))}
    if(K.t>=0&&!run.shut){run.shut=true;things?.bars(0)}
    cheer=Math.max(run.kind==='suffer'?0.08:K.over!==null&&K.t<K.over+run.rest?1:K.t>0?0.16:0.05,cheer-dt*0.35);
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
      const [x,z]=A.at(g.lx,g.lz);const at0=run.show&&(q.state==='ride'||run.kind==='eclipse'||run.kind==='league'&&K.up(q))?run.show.seat(q,K):null;Object.assign(g,at0?{on:true,...at0,walk:0,act:'saddle',at:undefined,arm:q.arm}:{on:true,x,y:A.y+(q.state==='file'&&Math.hypot(g.lx,g.lz)>SAND?0.09:(run.kind==='eclipse'?K.floor(g.lx,g.lz):A.floor(g.lx,g.lz)??0.08)+(q.lift||0)),z,yaw:A.face(q.a),walk:0,act:null,at:undefined,arm:q.arm});
      // (whoever goes over the edge of a hill comes down through the air)
      if(run.kind==='kirodon'||run.kind==='league'){if(g.up_!==undefined&&g.y<g.up_-0.3)g.y=Math.max(g.y,g.up_-dt*7);g.up_=g.y}
      if(at0){if(run.kind==='eclipse')g.arm=null;continue}if(q.net>K.t&&K.up(q)){g.act='crouch';g.arm=null;continue}if(q.archer&&K.up(q)&&!q.mv&&q.arm==='bow'){if(q.v>0.25){g.walk=q.v;continue}const u=K.t-(q.loose??-9);g.act='archer';g.at=u<0.65?3.65+u:u<1.5?0.2:(K.t+q.i*0.37)%2.4;continue}if(K.acts?.[q.i]&&K.up(q)&&!(q.v>0.25)){g.act=K.acts[q.i];g.arm=K.t>K.partAt&&['victor','point'].includes(g.act)?'sword':null;g.at=undefined;continue}const style=q.style==='staff'?'quarterstaff':'sword';
      {const w=K.scene?.(q);if(w){g.arm=w.arm||null;if(q.v>0.25){g.walk=q.v;continue}if(w.sword){g.act='sword';g.at=momentOf('sword',w.sword,w.t)}else{g.act=w.act||null;g.at=w.at}continue}}
      if(K.pose&&q.state!=='down'){const w=K.pose(q);g.carry=w.carry||null;if(w.arm!==undefined)g.arm=w.arm==='none'?null:w.arm;if(w.walk){g.walk=w.walk;continue}if(w.sword){g.arm='sword';g.act='sword';g.at=momentOf('sword',w.sword,w.t);continue}g.act=w.act||null;g.at=w.at;continue}
      if(q.state==='down'){const n=q.front?'drop':'fall';g.act=n;g.at=Math.min(END(n),K.t-q.dn);continue}
      if(q.mv){g.act=style;g.at=momentOf(q.style,q.mv,q.mt);continue}
      if(q.v>0.25){g.walk=q.v;continue}
      if(q.state==='salute'){g.act='victor';g.at=undefined;continue}
      if(K.t>0){g.act=style;g.at=momentOf(q.style,'guard',(K.t+q.i*0.37)%2.4)}
    }
    if(run.show){const my=mySelf(),s=my&&!me_.out&&my.state==='ride'?run.show.seat(my,K):null;run.show.draw(dt,K,{far,boss:lead(),eye:me,guest:i=>run.draw[i],mine:me_.out?null:my});riding_=s}
    carry(dt);
  }
  let riding_=null;
  // pairs with stretchers fetch the fallen, where no one is fighting over them
  function carry(dt){
    const K=run.K,pen=run.kind==='suffer';if(off(me.x,me.z)>200||(pen||run.kind==='vreh')&&K.over===null)return;   // (in the Valley they lie where they fell till the horns)
    if(!bearers.length&&K.t>6)for(let i=0;i<BEARERS;i++){const m=MOUTHS[pen?7:i*2+1],b={i,m,s:'wait',t:2+i*3,x:Math.cos(m.a)*(SAND+2),z:Math.sin(m.a)*(SAND+2),a:m.a+Math.PI,d:null};const lk=s=>{const L=aritorLook(s,{role:'fighter',body:'brute'});L.second=[0.3,0.28,0.24];L.wear=[];return L};b.a_=guest({look:lk(4000+i)});b.b_=guest({look:lk(4100+i)});b.a=b.a_;b.b=b.b_;b.c=null;b.h=m.a+Math.PI;bearers.push(b)}
    for(const b of bearers){
      if(b.s==='wait'){b.a.on=b.b.on=false;things?.stretcher(b.i,null);if((b.t-=dt)<0){let best=null,d=1e9;for(const q of run.downs){if(q.taken||K.t-q.t<(pen?0:7)||pen&&!run.still?.has(q.i)&&run.still?.size)continue;const o=K.F[q.i];if(!run.draw[q.i])continue;const e=Math.hypot(o.x-b.x,o.z-b.z);let free=true;for(const u of K.F)if(K.up(u)&&Math.hypot(u.x-o.x,u.z-o.z)<3){free=false;break}if(free&&Math.abs(A.floor(o.x,o.z))<0.5&&e<d){d=e;best=q}}if(best){best.taken=true;b.d=best;b.s='go'}else b.t=1.5}continue}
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
    let best=null,bd=REACH;for(const t of talkers){const p=t.at||t.g,dx=(t.at?t.g.x:p.x)-me.x,dz=(t.at?t.g.z:p.z)-me.z,d=Math.max(0.1,Math.hypot(dx,dz)-(t.over||0));if(d<bd&&Math.abs(t.g.y-me.y)<1.6&&(dx*me.fx+dz*me.fz)/(Math.hypot(dx,dz)||1)>0.62){bd=d;best=t}}
    if(menu.on)return;const before=game&&f>=WHEN.morning&&f<WHEN.at&&!run&&done<day,offer=(t,fn)=>{aimed=true;label=t;if(me.press){used=true;fn()}};
    if(best){const k=best.k,n=PEOPLE[k].name;
      if(k.startsWith('clerk'))return offer('go to the betting window',()=>desk.window({x:best.g.x,z:best.g.z}));
      if(k==='lord')return offer('talk with '+LORD.name,()=>desk.lord({x:best.g.x,z:best.g.z}));
      if(k==='vania'&&best.veil)return offer('talk with Vania',best.veil);
      if(k==='fayodan'&&book.veil==='carried')return offer('give Fayodan the sealed purse',()=>{book.veil='sent';keep();chain(VEIL.give,'fayodan')});
      if(k==='fayodan'){
        if((book.crown||book.risen||book.fell)&&!before&&speaking<=0)return offer('talk with Fayodan',()=>rise_());
        if(before&&signed!==day&&!(kindOn(day)==='league'&&!plays(day)))return offer('put your name down for '+titleOf(kindOn(day),day),()=>{sign();talk(n,words(kindOn(day)).signed[0])});
        // the day of the eclipse is a long way off: he tells of it, and one can let the days go by until then
        const e=!before&&!run&&rec.suffer!==undefined&&rec.eclipse===undefined?eclipseDay(sky.t+0.5):0;
        if(e&&answer===k)return offer('let the days go by, until the morning of the eclipse',()=>{answer=null;leap(e+0.40)});
        return offer('talk with Fayodan',()=>{if(e){answer=k;talk(n,ECLIPSE.when(e-day));return}talk(n,before&&kindOn(day)==='league'&&!plays(day)?next(k,RESTS.fayodan):before?next(k,[...words(kindOn(day)).signed].reverse()):run?LINES.late[0]:next(k,LINES.noGame))})}
      if(k.startsWith('keeper')){
        if(run)return offer('ask who is winning',()=>{const up=[0,0,0,0,0];for(const u of run.K.F)if(run.K.up(u))up[u.school]++;const i=up.indexOf(Math.max(...up));talk(n,run.G.names[i]+' has the most on their feet. Up the stairs, there are seats.')});
        if(before)return offer('wait for the midday horn',()=>{talk(n,'Go up and find a seat, then. I hear them in the cells already.');leap(day+WHEN.at-0.0012)});
        const t=nextOn(sky.t),d=Math.floor(t)-day;
        if(answer!==k)return offer('ask when the next game is',()=>{answer=k;const what=titleOf(kindOn(Math.floor(t)),Math.floor(t));talk(n,'The next game is '+what+', '+(d<1?'today':d===1?'tomorrow':'in '+d+' days')+' at midday. Fighters go in by the Tega gate, with the black cloth.')});
        return offer('wait until that morning',()=>{answer=null;leap(t)})}
      return offer('talk with '+(k==='sercie'?'the healer':n.replace(/^(A|Another) /,q=>q.toLowerCase())),()=>{const L=best.lines||(before&&words(kindOn(day)).cells[k])||(k==='sercie'&&rec.suffer===day&&rec.spared&&SUFFER.sercie)||LINES.cells[k];talk(n,next(k,L),{at:{x:best.g.x,z:best.g.z}});if(!best.lines)best.g.act=null})}
    if(!H||!inside())return;const [lx,lz]=H.local(me.x,me.z);
    // the rack of arms, and one's own cell
    if(signed===day&&before&&!armOn(day)){
      const cos=Math.cos(H.yaw),sin=Math.sin(H.yaw),ahead=me.fx*sin+me.fz*cos;   // toward local +z
      if(lz>17.6&&Math.abs(lx)<6.2&&ahead>0.45){const i=RACK.indexOf(arm),to=RACK[(i+1)%RACK.length];return offer('put back '+ARMS[arm].label+' and take '+ARMS[to].label,()=>{arm=to;racked=true;sheets.get(String(mine())).arm=arm;tellSheet();snd('aritorBlades',{vol:0.5});things?.arm(arm)})}
    }
    if(signed===day&&before){const c=cellOf('self');if(c&&Math.hypot(me.x-c.x,me.z-c.z)<1.7)return offer('wait here for the horn',()=>leap(day+WHEN.at-0.0012))}
  }
  const leap=t=>{hush=1;jump(t)};let hush=0,rode=null,side_=0,steerIn=0;
  // the sheet as it stands: what the crawler wears (the bag may change it until the horn), and the weapon last chosen, worn or off the rack
  let worn=null,racked=false;
  const armOn=d=>({vreh:'longspear',suffer:'bow'})[kindOn(d)]||null;
  function fit(){const s=strength();if(s.arm!==worn){worn=s.arm;racked=false}const to=armOn(signed)||(racked&&arm!=='bow'&&arm!=='longspear'?arm:s.arm||'sword');if(to!==arm){arm=to;things?.arm(arm)}sheets.set(String(mine()),{n:signed,hp:s.hp,dmg:s.dmg,soak:s.soak,arm});tellSheet()}
  function sign(){signed=day;fit();things?.arm(arm);if(WORDS[kindOn(day)]?.roll){say(WORDS[kindOn(day)].roll,8);return}say('You are on the roll of the Tega School. '+ARMS[arm].label[0].toUpperCase()+ARMS[arm].label.slice(1)+' is yours; there are others on the wall. Your cell is on the left as you go out, the third from the light.',7)}
  const tellSheet=()=>{const s=sheets.get(String(mine()));if(s)send({op:'sign',...s})};

  /* ---------- every frame ---------- */
  const api={
    update(dt,at,state,{watching:w=false,aloft=false}={}){
      if(gone||!A)return;me=at;sky=state;watching=w;dt_=dt;clock+=dt;used=aimed=false;label='';roll=false;speaking=Math.max(0,speaking-dt);if(speaking<=0)said_='';day=Math.floor(sky.t);f=sky.t-day;
      if(early){const m=early;early=null;api.recv(m)}
      for(let i=waits.length-1;i>=0;i--)if((waits[i].t-=dt)<=0)waits.splice(i,1)[0].fn();boxed();
      if(hush>0&&!me_.out){hush-=dt;fade=Math.max(0,Math.min(1,hush*1.6))}else if(!me_.out)fade=0;
      const game=gameOn(day),near=off(me.x,me.z);
      if(!run&&!w&&lead()&&due()){
        const who=[...sheets].filter(([,s])=>s.n===day).map(([id,s])=>({id:id===String(mine())?mine():id,hp:s.hp,soak:s.soak,arm:s.arm})).slice(0,8);
        if(who.length||near<NEARBY||peers().some(p=>off(p.x,p.z)<NEARBY)){const kind=kindOn(day),m={kind,story:told(kind)&&kind!=='league'?1:0,who,...(kind==='league'&&{o:{steel:desk.steel().filter(s=>s.from<=roundOn(day)).map(s=>s.id),gift:gifted()?1:0}})};begin(day,m);send({op:'start',n:day,...m})}}
      // (someone who said they would fight, and is nowhere near when the horn sounds)
      const my=mySelf();if(run?.fresh&&my){run.fresh=false;const s=sheets.get(String(mine()));my.dmg_=s?.dmg||26;things?.arm(my.arm);if(!inside()&&!A.onSand(me.x,me.z,me.y))say('The horn! They are waiting for you in the cells of the Tega School.',5);else say('The horn. The pulleys turn, and every lock in the hall drops open. Walk out to the light.',5)}
      if(run)fight(dt);away(dt);
      if(glass){glass.near(near<110);const K=run?.K,c=K?.B?.at(-1);glass.update(dt,{on:near<95&&lounge.inside(me),K:K&&K.t>(K.start??-40)?K:null,cat:c&&c.st!=='under'&&c.st!=='dead'?c:null});
        // the dozen the scope is closest to are drawn as if one stood there
        if(run&&(glass.on||scoped)){scoped=glass.on;const e=glass.cam?.position;const L=[];for(const g of run.draw)if(g){g.near=1;if(scoped&&e&&g.on){const d=Math.hypot(g.x-e.x,g.z-e.z);if(d<13)L.push([d,g])}}
          L.sort((a,b)=>a[0]-b[0]);for(const [d,g] of L.slice(0,12))g.near=Math.min(1,(d+3)/Math.max(1,Math.hypot(g.x-me.x,g.z-me.z)))}}
      // the ways onto the sand: Tega's is open for its own while they file in, and for anybody shut in with nothing to fight
      // what is built on the sand for the day's game, and what is left of it until everybody has gone
      {const up=run?GAMES[run.kind]?.stage:game&&f>0.24&&f<0.86?(done<day||rec[kindOn(day)]===day)&&GAMES[kindOn(day)]?.stage||null:null,flat=up==='tower'&&(run?run.K.fallAt!==null&&run.K.t>run.K.fallAt+0.7:done===day);
        A.setStage(flat?null:up||null);if(stage&&near<700){stage.show(up||null);if(flat&&!run)stage.lean(1,run?.K.side||1);stage.update(dt)}else stage?.show(null)}
      flood=Math.max(0,flood-dt/5);
      // the light goes, and one's eyes need a while to find what Kalon leaves of it
      {const K=run?.K,d=run?.kind==='eclipse'&&K.t>K.dark.from-1&&K.t<K.dark.to&&within()?K.t-K.dark.from+1:-1;gloom+=((d<0?0:d<7?0.80:0.10+0.70*Math.exp((7-d)/6))-gloom)*(1-Math.exp(-dt*(d<0?1.2:1.8)))}
      const T=A.bars[TEGA*2],stuck=!run&&!me_.out&&A.onSand(me.x,me.z,me.y)&&!aloft,[mx,mz]=A.world(SAND,T.a),in_=!!my&&!!run&&run.K.t<0;T.shut(!(in_||stuck));if(!run)things?.bars(stuck&&Math.hypot(me.x-mx,me.z-mz)<16?1:0,TEGA*2);
      things?.plug(!(H&&Math.hypot(me.x-H.x,me.z-H.z)<52&&(A.onSand(me.x,me.z,me.y)||inside())));
      if(near<460||run)people(game);else for(const g of folk.values())g.on=false;
      ledger();if(day!==paintedDay&&near<400){paintedDay=day;paint_()}menu.update(me);boards?.update(me.eye||me);const occupied=game&&told(kindOn(day))&&f>=WHEN.morning&&f<WHEN.at&&!run&&done<day;if(occupied!==!!api.locked&&near<130){api.locked=occupied;shutCells(occupied)}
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
        if(run.n!==m.n||lead())return;if(run.K.unpack(m)){const L=Array.isArray(m.ev)?m.ev.slice(0,40).filter(Array.isArray):[];events(L.filter(e=>['horn','cry','box','arrow','trap','tale'].includes(e[0])||(e[0]==='beast'?run.K.B?.[e[1]]:run.K.F[e[1]])||e[0]==='hit'&&run.K.F[e[2]]||['part','flood','fall','holds','quiet','fire','hill'].includes(e[0])||e[0]==='hit'&&e[1]===-1))}return}
      if(!run||run.n!==m.n||from===undefined)return;const K=run.K,ID=K.hero(from)?from:String(from);
      if(['warn','mount','steer','still','push','steady'].includes(m.op)){if(lead()&&K[m.op]){K[m.op](ID,+m.k||0);const L=K.ev.splice(0);run.evs.push(...L.filter(e=>e[0]!=='swing'));events(L)}}
      else if(m.op==='guard')guards.set(String(from),!!m.g);
      else if(m.op==='swing')K.swing(K.hero(from)?from:String(from));
      else if(m.op==='hit'&&lead())K.strike(K.hero(from)?from:String(from),{reach:clamp(+m.reach||2,1.5,3.4),dmg:clamp(+m.dmg||20,5,90),wide:clamp(m.wide|0,1,2),pitch:clamp(+m.pitch||0,-1.5,1.5)});
    },
    // one who rides goes where the beast goes: b is the walker's body, S the way they look, input what they push. true while they do
    carry(dt,b,S,input){if(!riding_||me_.out?.moved){rode=null;return false}const q=riding_;if(rode!==null)S.yaw-=Math.atan2(Math.sin(q.yaw-rode),Math.cos(q.yaw-rode));else S.yaw=-q.yaw;rode=q.yaw;b.x=q.x;b.y=q.y;b.z=q.z;b.vx=b.vy=b.vz=0;
      const side=clamp((side_+(input?.mx||0)*dt*3.2),-2.4,2.4);if(Math.abs(side-side_)>1e-3){side_=side;if(lead())run?.K.steer(mine(),side_);else if((steerIn-=dt)<0){steerIn=0.2;send({op:'steer',n:run.n,k:+side_.toFixed(2)})}}return true},
    get riding(){return !!riding_},kindOn,gameOn,nextOn,
    // people are not walked through
    block(b){if(!A||off(b.x,b.z)>95)return;const push=(x,z,r=0.62)=>{const dx=b.x-x,dz=b.z-z,d=Math.hypot(dx,dz);if(d<r&&d>1e-4){b.x=x+dx/d*r;b.z=z+dz/d*r}};
      if(run&&A.onSand(b.x,b.z,b.y))for(const q of run.K.F){const g=run.draw[q.i];if(g?.on&&run.K.up(q)&&run.K.t>-CEREMONY&&q.state!=='ride'&&!riding_)push(g.x,g.z)}for(const {g} of talkers)if(Math.abs(g.y-b.y)<1)push(g.x,g.z,0.55)},
    // what somebody in the fight is doing with their arms, for whoever draws them
    actOf(id){const q=run?.K.hero(id)||run?.K.hero(String(id));if(!q||run.K.t<run.at0||!run.K.up(q))return null;if(run.K.pose){const w=run.K.pose(q,clock);return {arm:w.arm==='none'?null:w.arm||q.arm,act:w.walk?null:w.act||null,at:w.at}}const style=q.style==='staff'?'quarterstaff':'sword';return q.mv?{arm:q.arm,act:style,at:momentOf(q.style,q.mv,q.mt)}:{arm:q.arm,act:run.K.t>0?style:null,at:run.K.t>0?momentOf(q.style,'guard',clock%2.4):undefined}},
    // the weapon in one's own hand, from inside: things.js hold()
    get grip(){const q=mySelf();if(watching||!run||!q||riding_||me_.out?.moved||!run.K.up(q)&&me_.out?.k!=='stood'||run.K.t<run.at0)return null;return {swing:me_.sw,block:me_.block,t:clock}},
    get hud(){const q=mySelf();if(!run||watching&&!q)return within()&&run?{standing:run.K.standing,left:run.G.left(run.K),head:run.show?.head?.(run.K)||''}:null;if(!within())return null;const own=q&&!me_.out?.moved&&(run.K.up(q)||me_.out);return {standing:run.K.standing,left:run.G.left(run.K),head:run.show?.head?.(run.K)||'',verbs:q?.arm==='bow'?['shoot','cover']:null,goal:own&&run.show?run.show.goal(q,run.K):'',t:run.K.t,over:run.K.over!==null,...(own&&{hp:clamp(q.hp/q.max,0,1),points:run.K.points[mine()]||0,marked:run.K.mark===q.i,hurt:me_.shown})}},
    get fighting(){const q=mySelf();return !!q&&!!run&&run.K.t>run.at0&&run.K.up(q)&&!me_.out&&(!!riding_||A.onSand(me.x,me.z,me.y))},
    get aimed(){return aimed},get used(){return used},get label(){return label},get fade(){return fade},get flood(){return flood},get gloom(){return gloom},get speaking(){return speaking>0||visit?.s==='talk'},
    get state(){return run?{n:run.n,t:run.K.t,standing:run.K.standing,over:run.K.over,story:run.story}:null},get record(){return rec},get signed(){return signed===day&&signed>=0},menu,get league(){return book},stands:stand_,
    test:{desk,league:league_,ledger,paint:paint_,over:over_,get veil(){return veil},get morning(){return dawn_},get run(){return run},get flood(){return flood},later:later_,sign,begin:(q={})=>begin(day,q),valley,folk,talkers,me_,get K(){return run?.K},finish},
    dispose(){if(gone)return;lower();gone=true;A?.setStage?.(null);stage?.dispose();for(const g of folk.values())life?.guests?.delete(g);folk.clear();for(const s of sitters)life?.guests?.delete(s.g);sitters.length=0;menu.close();boards?.dispose();leagueThings?.dispose();valleyThings?.dispose();things?.dispose();seated?.dispose()},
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
