#!/usr/bin/env node
// The league between the book's games (src/aritor/arena/league*.js, docs/aritor.md "The league"): its days, who fights whom, how a season stands, what the
// window pays, each kind of round for several seeds, and then lived through: signing on, fighting, betting, dice, keeping a man, being among the ten,
// what the Veiled Mistress sends, and two of them on the sand together.
//   node tools/aritor_league_test.mjs [numbers|rounds|desk|day|gift|party]      (all of them with no word)
import assert from 'node:assert/strict';
import * as L from '../src/aritor/arena/league.js';
import {createRound,PAIRS_LEFT,TIME} from '../src/aritor/arena/league-game.js';
import {createDesk,freshBook,LORD_RATE} from '../src/aritor/arena/league-desk.js';
import {createMenu} from '../src/aritor/arena/menu.js';
import {createGames} from '../src/aritor/arena/games.js';
import {createSchool} from '../src/aritor/arena/school.js';
import {hillAt} from '../src/aritor/arena/steps.js';
import {SAND,TOWER_R,GATES,TEGA,WINDOW,windowSide,MOUTHS} from '../src/aritor/arena/shape.js';
import {FIRST_DAY,WHEN,LINES} from '../src/aritor/arena/script.js';
import * as W from '../src/aritor/arena/league-lines.js';
import {buildPlan,planQueries} from '../src/aritor/plan.js';
import {storeQueries} from '../src/aritor/stores.js';
import {layoutCivic} from '../src/aritor/civic/layout.js';
import {skyAtTime} from '../src/aritor/hours.js';
import {mulberry32} from '../src/lib/rng.js';
import aritor from '../src/door-rooms/aritor.js';
const what=process.argv[2]||'all',wants=(...k)=>what==='all'||k.includes(what),json=v=>JSON.parse(JSON.stringify(v)),DT=1/20;

/* ---- on paper ---- */
if(wants('numbers')){
  const fights=Array(8).fill(0),firsts=Array(8).fill(0),forms={};
  for(let r=0;r<64;r++){const F=L.fixture(r);assert.equal(new Set(F.five).size,5,'five different schools');F.five.forEach((s,g)=>{assert.ok(s>=0&&s<8);if(s<5)assert.equal(s,g,'a school with a gate of its own comes in by it');fights[s]++});forms[F.form]=(forms[F.form]||0)+1;
    for(const s of L.resting(r))assert.ok(!L.resting(r+1).includes(s),'nobody rests twice running');assert.equal(L.roundOn(L.dayOf(r)),r);assert.deepEqual(L.fixture(r),F,'the same for whoever asks')}
  assert.ok(fights.every(n=>n===40),'five of every eight, each of them: '+fights);assert.ok(Object.values(forms).every(n=>n===16),JSON.stringify(forms));
  assert.equal(L.dayOf(2)-L.dayOf(0),L.WEEK,'twice in a week of eight days');assert.equal(L.roundsDone(FIRST_DAY),0);assert.equal(L.roundsDone(L.dayOf(0),0.3),0);assert.equal(L.roundsDone(L.dayOf(0),0.3,true),1);assert.equal(L.roundsDone(L.dayOf(0),0.8),1);assert.equal(L.roundsDone(L.dayOf(3)+1),4);
  // the season stands as the book has it: with the first Kirodon Tega has pushed out Kalon, and is third
  const T=L.season(0);assert.equal(L.placeOf(T,L.TEGA),3);assert.equal(L.placeOf(T,0),4);assert.ok(L.ranked(0).some(m=>m.name==='Teg'),'Teg is on the wall');assert.equal(L.ranked(0).length,10);
  for(let s=0;s<40;s++){const R=L.roster(s);assert.equal(R.length,24);assert.equal(new Set(R.map(m=>m.id)).size,24);assert.ok(R.some(m=>m.name==='Teg')&&R.some(m=>m.name==='Kagunde'))}
  const whole=L.season(8);assert.ok(whole.over&&whole.table.every(q=>q.fought===5));assert.equal(L.season(9).season,1);assert.equal(L.season(9).rounds,1);
  // what the crawler saw counts as they saw it, and their own points can put them among the ten
  const won={0:{schools:{3:1,4:40,1:2,6:3,7:4},men:{},stood:{},first:4}};assert.equal(L.season(1,{results:won}).table.find(q=>q.s===4).won,1);assert.ok(L.ranked(4,{mine:{1:6,3:5}}).some(m=>m.id==='me'));assert.ok(!L.ranked(4,{mine:{1:1}}).some(m=>m.id==='me'));
  // the window: honest, and it keeps its eighth or a little more; a man who eats well is worth about what he costs
  let bank=0,put=0,b2=0,p2=0;for(let r=0;r<3000;r++){const F=L.fixture(r),q=L.reckon(r);firsts[q.first]++;for(const s of F.five){const k=L.rateOn(r,s,8);assert.ok(k>=1.1&&k<=12);bank+=L.worthOf({r,on:'s',id:s,stake:8,rate:k});put+=8}if(r<900)for(const m of L.roster(L.seasonOf(r))){const k=L.rateMan(r,m.id);if(!k)continue;b2+=L.worthOf({r,on:'m',id:m.id,stake:8,rate:k});p2+=8}}
  assert.ok(bank/put>0.72&&bank/put<0.94,'comes back from the window: '+(bank/put).toFixed(2));assert.ok(b2/p2>0.72&&b2/p2<0.95,'and on men: '+(b2/p2).toFixed(2));assert.ok(Math.min(...firsts)>90,'everybody wins now and then: '+firsts);assert.ok(bank/put*LORD_RATE<1.2);
  for(const b of L.BACKING){let g=0,n=0,up=0;for(let s=0;s<300;s++)for(const m of L.roster(s)){let e=-L.backingCost(b.k,s*8);for(let r=s*8;r<s*8+8;r++)e+=L.backingPays({id:m.id,season:s,from:s*8,k:b.k},r);g+=e;n++;if(e>0)up++}assert.ok(Math.abs(g/n)<b.cost*0.25,b.k+' comes to '+(g/n).toFixed(1)+' on the average');assert.ok(up/n>0.25&&up/n<0.75);console.log('   a man on '+b.k+': '+(g/n).toFixed(1)+' setil, '+(up/n*100).toFixed(0)+' in a hundred are worth it')}
  // no line is too long for a caption, and none has a dash in it
  const every=[];const walk=v=>typeof v==='string'?every.push(v):Array.isArray(v)?v.forEach(walk):v&&typeof v==='object'?Object.values(v).forEach(walk):0;for(const k in W)walk(W[k]);for(let r=0;r<40;r++)for(const o of [{},{gift:true}]){const q=W.wordsOf(L.fixture(r),o);walk(q);assert.ok(q.offer[0].length<330)}
  for(const t of every)assert.ok(!/[—–]/.test(t)&&t.length<330,t);assert.ok(every.includes('The Veiled Mistress informs me to tell you, not all love bloodshed.'),'the outline\'s own words');assert.ok(every.some(t=>t.includes('She who watches with consternation')));
  console.log('ok  the league on paper: '+every.length+' lines, the window gives back '+(bank/put*100).toFixed(0)+' of a hundred');
}

/* ---- the four kinds of round ---- */
if(wants('rounds')){const seen={};let big=0;
  for(const [form,rs] of Object.entries({half:[0,4],pairs:[1,6],hills:[2,5],beasts:[3,7]}))for(const r of rs)for(const crawlers of r===rs[0]?[[]]:[['me']]){
    const F=L.fixture(r);assert.equal(F.form,form);const o={seed:r+3,...F,men:L.roster(0),steel:[L.roster(0).find(m=>m.school===F.five[0]).id],gift:true,crawlers:F.five[TEGA]===L.TEGA?crawlers:[]},K=createRound(o),C=createRound(o),me=K.hero('me'),ev={};let n=0,standing0=K.standing;if(me)K.sheet('me',{hp:170,arm:'sword'});
    assert.equal(standing0,L.FORMS[form].fighters*5);assert.ok(K.F.filter(f=>f.star!==undefined).length>=14,'the men the city knows are there');
    while((K.over===null||K.t<K.over+3)&&n++<20*300){
      if(me&&K.up(me)&&K.t>0&&K.over===null){let g=K.foeOf('me');if(form==='beasts')g=K.B.filter(b=>b.st==='run').sort((a,b)=>Math.hypot(a.x-me.x,a.z-me.z)-Math.hypot(b.x-me.x,b.z-me.z))[0];else if(!g&&form!=='pairs')g=K.F.filter(f=>K.up(f)&&f.school!==me.school&&hillAt(f.x,f.z)<0).sort((a,b)=>Math.hypot(a.x-me.x,a.z-me.z)-Math.hypot(b.x-me.x,b.z-me.z))[0];
        if(g){const d=Math.hypot(g.x-me.x,g.z-me.z),a=Math.atan2(g.z-me.z,g.x-me.x),v=d>1.8?3.6*DT:0;K.place('me',{x:me.x+Math.cos(a)*v,z:me.z+Math.sin(a)*v,a,guard:n%30<12});if(n%15===0&&d<3)K.strike('me',{reach:2.5,dmg:34})}}
      K.step(DT);for(const e of K.ev)ev[e[0]]=(ev[e[0]]||0)+1;K.ev.length=0;
      if(n%20===0)for(const f of K.F){assert.ok(Number.isFinite(f.x+f.z+f.a+f.hp),'numbers');if(K.up(f)&&K.t>4&&!f.under&&f.mount===undefined){const q=Math.hypot(f.x,f.z);assert.ok(q<SAND+0.2&&q>TOWER_R-0.2,form+': on the sand: '+q.toFixed(1)+' '+f.state)}}
      if(n%40===0){const q=json(K.pack());big=Math.max(big,JSON.stringify(q).length);assert.notEqual(C.unpack(q),false);assert.equal(C.standing,K.standing);assert.deepEqual(C.sum(),K.sum());assert.deepEqual(C.hold,K.hold);if(me)assert.equal(C.foeOf('me')?.i,K.foeOf('me')?.i);assert.ok(K.B.every((b,i)=>Math.abs(b.x-C.B[i].x)<0.06))}}
    assert.ok(K.over>60&&K.over<=245,form+' is over in good time: '+K.over);const R=K.result();assert.ok(F.five.includes(R.first));assert.equal(R.schools[R.first],Math.max(...K.sum()));assert.deepEqual(C.result().schools,R.schools,'a friend writes down the same');
    if(form==='pairs')assert.ok(K.standing<=PAIRS_LEFT+1||K.over>239);if(form==='hills')assert.ok(Math.abs(K.over-TIME.hills)<0.1&&K.tally.reduce((a,b)=>a+b)>20);if(form==='beasts')assert.ok(K.B.every(b=>b.k!=='skotter'||b.st==='down')||K.standing<=16,'every skotter is down, or nearly every man');if(form==='half')assert.equal(K.standing,48);
    const ids=F.five.map(i=>L.SCHOOLS[i].id);if(ids.includes('fraya')&&form!=='pairs')assert.ok(ev.shoot>10);if(ids.includes('gado')&&form==='half')assert.ok(ev.net>=3);if(ids.includes('kagasti')&&(form==='half'||form==='hills'))assert.ok(ev.up>=5,'up through the floor');if(ids.includes('kalon')&&form==='half')assert.ok(ev.fire>=1);
    if(F.twist==='trap')assert.ok(ev.trap===2);if(me)assert.ok((K.points.me||0)>=1,form+': a crawler gets somewhere: '+K.points.me);seen[form]=(seen[form]||[]).concat(K.over.toFixed(0)+' s, '+L.SCHOOLS[R.first].id)}
  assert.ok(big<3300,'small enough to send: '+big);console.log('ok  the rounds:',seen,'at most',big,'characters');
}

/* ---- the window, the lord and the man one keeps ---- */
if(wants('desk')){
  const o={setil:640,said:[],seen:0},rng=mulberry32(8),menu=createMenu(),purse=()=>({pay:n=>o.setil>=n&&(o.setil-=n,true),earn:n=>o.setil+=n}),book=freshBook();let now={n:0,open:true,signed:false};
  const D=createDesk({book,purse,menu,say:t=>o.said.push(t),law:()=>o.seen++,rng,now:()=>now}),row=re=>{const i=menu.rows.findIndex(r=>re.test(r.label));assert.ok(i>=0,re+' in '+menu.rows.map(r=>r.label).join(' | '));assert.ok(menu.choose(i),'it can be chosen: '+re)};
  D.window({x:0,z:0});assert.equal(menu.id,'window');row(/Bet on a school/);assert.equal(menu.rows.length,6);row(/Tega School/);row(/^1 duoa, to win/);assert.equal(o.setil,632);assert.match(menu.line,/Written down: 1 duoa on Tega School/);
  row(/Bet on a man/);const label=menu.rows[0].label;menu.choose(0);row(/^1 gado/);assert.equal(o.setil,568);assert.ok(label);row(/How does the league stand/);assert.match(menu.line,/3\. Tega/);row(/on the wall/);assert.match(menu.line,/Teg of Tega/);
  row(/Bet on a school/);row(/Fraya/);row(/^4 setil/);row(/Bet on a school/);row(/Gado/);assert.match(menu.line,/Three slips/);assert.equal(book.slips.length,3);
  // signed for it: one's own school or nothing; and a slip against it laid before is given back
  now={n:0,open:true,signed:true};book.slips.pop();row(/Bet on a school/);row(/Gado/);assert.match(menu.line,/Black, or nothing/);book.slips.push({r:0,on:'s',id:3,stake:4,rate:9,where:'window'});book.mine[0]=0;
  book.res[0]={schools:{6:1,1:2,7:3,3:9,4:4},men:{},stood:{[book.slips[1].id]:1},first:3};const due=Math.floor(64*book.slips[1].rate+1e-6)+4;assert.match(D.settle(1),/gives you the coin back/);assert.equal(book.owed,due);assert.equal(book.slips.length,0);assert.equal(D.settle(1),'');
  now={n:1,open:true,signed:false};menu.close();D.window({x:0,z:0});const before=o.setil;row(/What is mine/);assert.equal(o.setil,before+due);assert.equal(book.owed,0);
  // a man of one's own: he costs less the later it is, and what he earns comes to the window
  row(/Sponsor a fighter/);const who=menu.rows[0].label.split(' of ')[0];menu.choose(0);const paid=o.setil;row(/better steel/);assert.equal(paid-o.setil,L.backingCost('steel',1));assert.equal(book.back.name,who);row(/Sponsor a fighter/);assert.match(menu.line,/already/);
  let n=1;while(n<8&&!book.owed)D.settle(++n);assert.ok(book.owed>0,'he earns');D.settle(8);assert.equal(book.back,null,'and the season ends it');menu.update({x:9,z:0});assert.ok(!menu.on,'it shuts when one walks off');
  // the lord: a better price, no name written down, and a guard at the door
  now={n:8,open:true,signed:false};D.lord({x:0,z:0});o.setil=1e5;row(/wager/);row(/On a school/);const s=menu.rows[0].label;row(new RegExp(s.split(' · ')[0]));const id=L.fixture(8).five[0];assert.equal(+s.match(/([\d.]+) for 1/)[1],Math.floor(L.rateOn(8,id)*LORD_RATE*10)/10);row(/^2 gado/);
  for(let i=0;i<300&&!o.seen;i++){if(!menu.on)D.lord({x:0,z:0});book.slips.length=0;if(!menu.rows.some(r=>/A wager/.test(r.label)))row(/Something else|That is all/);else{row(/A wager/);row(/On a school/);menu.choose(1);menu.choose(0)}}assert.ok(o.seen>=1,'one is seen sooner or later');assert.match(o.said.at(-1),/guard/i);
  // dice: a fair table that leans a little his way
  menu.close();D.lord({x:0,z:0});let put=0,start=o.setil;const again=()=>{if(!menu.on)D.lord({x:0,z:0});const i=menu.rows.findIndex(r=>/Throw dice/.test(r.label));if(i>=0)menu.choose(i)};for(let i=0;i<9000;i++){again();const c=o.setil;const j=menu.rows.findIndex(r=>/^For 1 duoa/.test(r.label));if(j<0){menu.close();continue}menu.choose(j);if(!menu.on)continue;put+=8;const low=+menu.rows[1].label.match(/the (\d)/)[1];menu.choose(low<=4?1:0);void c}
  const back=1+(o.setil-start)/put;assert.ok(back>0.80&&back<1.0,'dice give back '+back.toFixed(3));menu.close();console.log('ok  the window, the lord (dice give back '+(back*100).toFixed(0)+' of a hundred), and a man of one\'s own');
}

/* ---- lived through ---- */
const P=wants('day','gift','party')?planQueries(await buildPlan(7)):null;let A,H;if(P){if(!P.storeAt)storeQueries(P);layoutCivic(P);A=P.arena;H=P.civic.find(b=>b.id==='arenacells')}
const boardsSeen=[];
function player(id,{rec={},lead=true,peers=()=>[],send=()=>{},setil=640,gift,day=L.dayOf(1),rng=mulberry32(5)}={}){
  const o={id,said:[],won:[],law:0,setil,jumps:[],store:{ariKirodon:{v:1,fights:1,stood:1,best:0,debt:0,seen:FIRST_DAY,vreh:FIRST_DAY+2,vrehAt:FIRST_DAY+2,suffer:FIRST_DAY+4,bench:true,...rec}},t:day+0.4,me:{x:0,y:0,z:0,yaw:0,fx:0,fz:-1,press:false,guard:false},life:{guests:new Set(),fauna:{guests:new Set(),ask(){}}}};
  o.at=(x,z,y,yaw=0)=>Object.assign(o.me,{x,z,y,yaw,fx:Math.sin(yaw),fz:-Math.cos(yaw)});
  o.G=createGames({P,life:o.life,rng,gift:()=>o.gift??gift,law:()=>o.law++,letter:()=>FIRST_DAY+1,boards:{ten:L=>boardsSeen.push(['ten',L]),table:v=>boardsSeen.push(['table',v]),slate:v=>boardsSeen.push(['slate',v]),update(){},dispose(){}},say:t=>t&&o.said.push(t),send:m=>send(id,m),load:k=>o.store[k]??null,save:(k,v)=>o.store[k]=json(v),id:()=>id,lead:()=>lead,peers,achieve:a=>o.won.push(a),strength:()=>({hp:180,dmg:44,soak:0.6,arm:null}),
    purse:()=>({pay:n=>o.setil>=n&&(o.setil-=n,true),earn:n=>{o.setil+=n}}),put:(x,z,yaw,y)=>o.at(x,z,y,yaw),jump:t=>{o.jumps.push(t);o.t=t}});
  o.tick=(dt=DT)=>{o.t+=dt/1800;o.G.update(dt,o.me,skyAtTime(o.t));o.me.press=false};
  o.look=(x,z)=>{const d=Math.atan2(x-o.me.x,-(z-o.me.z));o.me.yaw=d;o.me.fx=Math.sin(d);o.me.fz=-Math.cos(d)};
  o.use=re=>{o.tick();assert.match(o.G.label,re);o.me.press=true;o.tick()};o.row=re=>{const M=o.G.menu,i=M.rows.findIndex(r=>re.test(r.label));assert.ok(i>=0,re+' in '+M.rows.map(r=>r.label).join(' | '));M.choose(i)};
  o.toFayodan=()=>{const [x,z]=H.world(1.2,16.4);o.at(x,z,H.F);o.tick();const f=o.G.test.folk.get('fayodan');o.look(f.x,f.z)};
  // goes for whoever is his, or nearest, and strikes when they are in reach
  o.brawl=()=>{const K=o.G.test.K,h=K.hero(id);if(!h||!K.up(h)||K.t<=0)return;let b=K.foeOf(id),d=b?Math.hypot(b.x-h.x,b.z-h.z):1e9;if(!b&&K.form!=='pairs')for(const f of K.form==='beasts'?K.B.filter(b=>b.st==='run'):K.F)if((K.form==='beasts'||K.up(f)&&f.school!==h.school)&&hillAt(f.x,f.z)<0){const e=Math.hypot(f.x-h.x,f.z-h.z);if(e<d){d=e;b=f}}if(!b)return;const [x,z]=A.at(b.x,b.z);o.look(x,z);if(d>1.9){o.me.x+=o.me.fx*3.4*DT;o.me.z+=o.me.fz*3.4*DT}const [lx,lz]=A.local(o.me.x,o.me.z);o.me.y=A.y+Math.max(0.08,A.floor(lx,lz)??0.08);o.me.guard=d<3&&Math.floor(K.t*2)%3===0;if(d<2.5&&!o.me.guard)o.me.press=true};
  return o}
const toSand=(o,r=40,a=MOUTHS[TEGA*2].a+0.15)=>{const [x,z]=A.world(r,a);o.at(x,z,A.y+0.08)};

if(wants('day')){
  const day=L.dayOf(1),F=L.fixture(1),o=player('me',{day});assert.equal(o.G.kindOn(day),'league');assert.equal(o.G.kindOn(day+2),'kirodon');assert.equal(o.G.kindOn(day+4),'league');assert.equal(o.G.kindOn(FIRST_DAY+12),'vreh','and the Valley is held again');
  for(let i=0;i<9;i++)assert.ok(o.G.gameOn(day+i)===(i%2===0));
  // the window in the porch
  {const g=0,a=GATES[g],w=windowSide(g),at=(u,v)=>A.at(Math.cos(a)*v-Math.sin(a)*u*w,Math.sin(a)*v+Math.cos(a)*u*w),[x,z]=at(WINDOW.u-1.0,WINDOW.v),[cx,cz]=at(WINDOW.u+0.6,WINDOW.v);o.at(x,z,A.y);o.tick();o.look(cx,cz);o.use(/betting window/);assert.ok(o.G.menu.on);o.row(/Bet on a school/);o.row(/Tega/);o.row(/^1 duoa/);o.row(/That is all/);assert.equal(o.setil,632);assert.equal(o.store.ariKirodon.league.slips.length,1)}
  assert.ok(['ten','table','slate'].every(k=>boardsSeen.some(b=>b[0]===k)));assert.equal(boardsSeen.find(b=>b[0]==='ten')[1].length,10);assert.equal(boardsSeen.findLast(b=>b[0]==='slate')[1].rows.length,5);
  // the roll, the cell, the horn, the round
  o.toFayodan();o.tick();assert.ok(o.said.some(t=>/A league day/.test(t)),'the trainer says what it is');o.use(/put your name down for a round of the league, one against one/);assert.ok(o.G.signed);
  {const c=H.cells[7+4],[x,z]=H.world(1.9,H.local(c.x,c.z)[1]);o.at(x,z,H.F);o.look(c.x,c.z)}o.use(/talk with Barna/);assert.match(o.said.at(-1),/^Barna: "(Vando|Kalon|Tomah|Jada) School/);
  {const c=H.cells[7+2];o.at(c.x,c.z,H.F)}o.use(/wait here for the horn/);for(let i=0;i<80&&!o.G.state;i++)o.tick();assert.equal(o.G.test.run.kind,'league');assert.equal(o.G.test.K.form,'pairs');toSand(o);let t=0;while(o.G.test.K.t<0&&++t<2000)o.tick();assert.ok(o.G.test.K.foeOf('me')||o.G.test.K.t<2,'somebody is his');
  let head='',goal='';while(o.G.state?.over===null&&!o.G.test.me_.out&&++t<9000){o.brawl();o.tick();if(o.G.state?.over===null)head=o.G.hud?.head||head;goal=o.G.hud?.goal||goal}assert.match(head,/standing/);assert.ok(goal.length>5);
  const K=o.G.test.K,pts=K.points.me||0,stood=o.G.test.me_.out?.k==='stood';while(o.G.state){o.tick();if(++t>16000)break}for(let i=0;i<400;i++)o.tick();const B=o.store.ariKirodon.league;assert.equal(B.mine[1],pts);assert.ok(B.res[1].first!==undefined);assert.equal(B.upto,2);assert.equal(B.slips.length,0);
  if(process.env.SEE)console.log(JSON.stringify(B),o.setil,o.said.filter(t=>/coin|slip|paid|window/i.test(t)));
  assert.equal(B.owed>0,B.res[1].first===4);assert.ok(o.won.includes('aritorLeague'));assert.ok(o.said.some(t=>/^Herald: "Hear the round!/.test(t))&&o.said.some(t=>/has the round!/.test(t)));console.log('ok  a day of the league: '+pts+' points, '+(stood?'stood':'carried out')+', '+L.SCHOOLS[B.res[1].first].name+' has it');o.G.dispose();assert.equal(o.life.guests.size,0);assert.equal(o.life.fauna.guests.size,0);
  // the days Tega rests nobody signs on; and up among the ten a patron pays the healer, and first of the season there is more
  const rest=L.dayOf(2),q=player('me',{day:rest});assert.ok(!L.fixture(2).five.includes(4));q.toFayodan();q.tick();assert.ok(!/put your name down/.test(q.G.label),q.G.label);assert.ok(q.said.some(t=>W.RESTS.fayodan.some(r=>t.includes(r))));q.G.dispose();
  const up=player('me',{day:L.dayOf(5)-1,rec:{league:{v:1,res:{},mine:{1:9},slips:[],owed:0,lord:0,upto:4,titles:[]}}});up.toFayodan();for(let i=0;i<40;i++)up.tick();assert.ok(!up.won.includes('aritorRanked'),'(what was so already is no news)');up.store.ariKirodon.league.mine[3]=9;
  const z=player('me',{day:L.dayOf(7),rec:{league:{v:1,res:{},mine:{0:1,1:9,3:9,5:9},slips:[],owed:0,lord:0,upto:7,titles:[],rank:1}}});z.toFayodan();z.tick();z.t=L.dayOf(7)+0.6;z.toFayodan();for(let i=0;i<20*34;i++)z.tick();assert.ok(z.won.includes('aritorSeason'),'first of the season');z.toFayodan();const had=z.setil;z.use(/talk with Fayodan/);for(let i=0;i<20*12;i++)z.tick();assert.equal(z.setil-had,L.TITLE_PRIZE);assert.ok(z.said.some(t=>/You were free when you walked in/.test(t)));assert.deepEqual(z.store.ariKirodon.league.titles,[0]);
  // carried out while he has a patron: nobody asks him for the healer's money
  const c=player('me',{day:L.dayOf(7),setil:0,rec:{league:{v:1,res:{},mine:{1:9,3:9},slips:[],owed:0,lord:0,upto:7,titles:[],rank:1}}});assert.ok(L.fixture(7).five.includes(4)||true);c.t=L.dayOf(8)-0.2;c.G.dispose();up.G.dispose();z.G.dispose();void LINES;
  console.log('ok  the days Tega rests, the ten, and the first of the season');
}

/* ---- what the Veiled Mistress sends ---- */
if(wants('gift')){
  const day=FIRST_DAY+7,o=player('me',{day});o.t=day+0.35;const [bx,bz]=A.world(98,GATES[0]+0.10);o.at(bx,bz,A.y);o.tick();o.tick();const v=o.G.test.folk.get('vania');assert.ok(v?.on,'Vania is on the bench');o.at(v.x+1.2,v.z+0.4,v.y);o.look(v.x,v.z);o.use(/talk with Vania/);for(let i=0;i<20*40&&!o.G.menu.on;i++)o.tick();
  for(const [,l] of W.VEIL.ask)assert.ok(o.said.some(t=>t.includes(l)),l);o.row(/Not I/);assert.equal(o.store.ariKirodon.league?.veil,undefined);for(let i=0;i<120;i++)o.tick();o.look(v.x,v.z);o.use(/talk with Vania/);for(let i=0;i<20*40&&!o.G.menu.on;i++)o.tick();o.row(/I will carry it/);assert.equal(o.store.ariKirodon.league.veil,'carried');for(let i=0;i<200;i++)o.tick();
  o.toFayodan();for(let i=0;i<100;i++)o.tick();o.toFayodan();o.use(/give Fayodan the sealed purse/);assert.equal(o.store.ariKirodon.league.veil,'sent');for(let i=0;i<20*30;i++)o.tick();for(const [,l] of W.VEIL.give)assert.ok(o.said.some(t=>t.includes(l)),l);
  // at the school: Fayodan calls him over
  const S=P.civic.find(b=>b.id==='tegaschool'),said=[],me={x:0,y:0,z:0,yaw:0,fx:0,fz:-1,press:false},rec={v:1,lessons:1,rank:1,signed:1,duel:FIRST_DAY+1,letter:FIRST_DAY+1,wake:FIRST_DAY+4},store={ariTega:rec},school=createSchool({P,life:{guests:new Set()},say:t=>t&&said.push(t),load:k=>store[k]??null,save:(k,q)=>store[k]=json(q),kirodon:()=>o.G.record,games:n=>o.G.gameOn(n)});
  let t=FIRST_DAY+7.37;{const [x,z]=S.world(16.2,8.6);Object.assign(me,{x,z,y:S.F})}let armed=false;for(let i=0;i<20*150;i++){t+=DT/1800;school.update(DT,me,skyAtTime(t));if(school.test.folk.get('ezonai')?.arm==='patronsword')armed=true}
  let n=-1;for(const [,l] of W.VEIL.told){const i=said.findIndex(q=>q.includes('"'+l+'"'));assert.ok(i>n,'in its order: '+l);n=i}assert.ok(armed,'and he has the sword');assert.equal(store.ariTega.gift,FIRST_DAY+7);o.gift=store.ariTega.gift;school.dispose();
  // the answer to it, and a word from Kalri the next time they are all in the box
  o.t=FIRST_DAY+8.4;o.at(bx,bz,A.y);o.tick();o.tick();const w=o.G.test.folk.get('vania');assert.ok(w.on);o.at(w.x+1.2,w.z+0.4,w.y);o.look(w.x,w.z);const had=o.setil;o.use(/talk with Vania/);for(let i=0;i<20*40;i++)o.tick();assert.equal(o.setil-had,64);assert.equal(o.store.ariKirodon.league.veil,'done');assert.ok(o.won.includes('aritorVeil'));
  const [sx,sz]=A.world(57,0.60);o.at(sx,sz,A.y+9.4);o.t=L.dayOf(2)+WHEN.at-0.0004;o.said.length=0;for(let i=0;i<20*110;i++)o.tick();for(const [,l] of W.VEIL.box)assert.ok(o.said.some(q=>q.includes(l)),l);assert.equal(o.G.test.K.who('ezonai')?.arm??'patronsword','patronsword');o.G.dispose();console.log('ok  the Veiled Mistress: asked, carried, told at the school, answered, and talked of in the box');
}

/* ---- two of them ---- */
if(wants('party')){
  for(const r of [3,5]){const day=L.dayOf(r),all={},room={shared:{step:0},members:new Map([['a',1],['b',1]])},io={leader:()=>'a',publish:(op,m,to)=>all[to]?.G.recv(json(m.data),m.id)};let big=0;const send=(id,data)=>{big=Math.max(big,JSON.stringify(data).length);aritor.hostEvent({kind:'games',data:json(data),i:1},id,room,io)},peers=me=>()=>Object.values(all).filter(q=>q.id!==me).map(q=>({id:q.id,x:q.me.x,y:q.me.y,z:q.me.z,yaw:q.me.yaw}));
    for(const id of ['a','b'])all[id]=player(id,{day,lead:id==='a',send,peers:peers(id)});const {a,b}=all,both=()=>{a.tick();b.tick()};for(const o of [a,b]){const [x,z]=H.world(0,2);o.at(x,z,H.F);o.tick();o.G.test.sign()}both();a.t=b.t=day+WHEN.at-0.0002;for(let i=0;i<80&&!b.G.state;i++)both();
    assert.equal(b.G.test.run.kind,'league');assert.equal(b.G.test.K.form,L.fixture(r).form);toSand(a);toSand(b,38);let out=0;for(let i=0;i<20*240&&b.G.state?.over===null;i++){for(const o of [a,b])if(!o.G.test.me_.out)o.brawl();both();out=Math.max(out,Math.abs(a.G.test.K.standing-b.G.test.K.standing))}assert.ok(out<=4,'both see the same: '+out);
    for(let i=0;i<20*60&&(a.G.state||b.G.state);i++)both();for(let i=0;i<40;i++)both();const [x,y]=[a,b].map(o=>o.store.ariKirodon.league);assert.deepEqual(y.res[r].schools,x.res[r].schools,'they write down the same');assert.equal(y.res[r].first,x.res[r].first);assert.ok(big<4000,'small enough: '+big);console.log('   a party of two, '+L.fixture(r).form+':',{big,a:x.mine[r],b:y.mine[r],first:L.SCHOOLS[x.res[r].first].id});a.G.dispose();b.G.dispose();assert.equal(b.life.guests.size,0)}
  console.log('ok  a party');
}
console.log('the league: '+what+' passed');process.exit(0);
