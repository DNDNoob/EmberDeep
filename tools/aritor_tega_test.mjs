// The Tega School lived in (src/aritor/arena/school.js, duel.js, bout.js): where everybody is all day and how they get there, Barna's lesson, the morning
// Teg trains the new boy with and without help and in a party, the letter at the table, the ring and its ladder, the names in the city's book.
//   node tools/aritor_tega_test.mjs
import assert from 'node:assert/strict';
import {buildPlan,planQueries} from '../src/aritor/plan.js';
import {storeQueries} from '../src/aritor/stores.js';
import {layoutCivic} from '../src/aritor/civic/layout.js';
import {POLES,RING,ROPE,CORNER,HALL,CELLS,TREE} from '../src/aritor/civic/tegaschool.js';
import {createDuel,BEATS} from '../src/aritor/arena/duel.js';
import {createBout} from '../src/aritor/arena/bout.js';
import {createSchool} from '../src/aritor/arena/school.js';
import {NAMED,PARTS,placeFor,partOf,LADDER,TERMS,SHEETS,LINES,DUEL_LINES,RING_LINES,FEAST,EVENING,WOKE,NIGHT,FOLK,foeOf,join} from '../src/aritor/arena/school-script.js';
import {isGameDay,settle,FIRST_DAY} from '../src/aritor/arena/script.js';
import {PERSON_ACTS} from '../src/assets/person-acts.js';
import {newCrawler,maxHp} from '../src/bazaar-rules.js';
import {mulberry32} from '../src/lib/rng.js';
import {skyAtTime} from '../src/aritor/hours.js';

/* ---- on paper ---- */
{
  const lines=o=>typeof o==='string'?[o]:typeof o==='function'?[0,1,2,3,4,5].map(o):Array.isArray(o)?o.flatMap(lines):Object.values(o).flatMap(lines);
  for(const l of [LINES,DUEL_LINES,RING_LINES,FEAST.toast.map(q=>q[1]),FEAST.tales.map(q=>q[1]),...[EVENING.say,WOKE,NIGHT.say].map(L=>L.filter(Array.isArray).map(q=>q[1]))].flatMap(lines))assert.ok(l&&!/[—–]/.test(l),'a dash: '+l);
  for(const k of NAMED){assert.ok(FOLK[k]&&SHEETS[k],k);for(const [,p] of PARTS)for(const after of [false,true]){const w=placeFor(k,p,{after});assert.ok(w&&Number.isFinite(w.x+w.z+w.yaw),k+' at '+p);if(w.act&&!['forms','pair','pell'].includes(w.act))assert.ok(PERSON_ACTS[w.act],w.act)}}
  for(let i=1;i<TERMS.length;i++)assert.ok(TERMS[i].cut<=TERMS[i-1].cut&&TERMS[i].healer>=TERMS[i-1].healer);
  assert.ok(settle(10,true,TERMS[5].cut).yours>settle(10,true).yours);
  for(let L=1;L<12;L+=3)for(let i=1;i<LADDER.length;i++)assert.ok(foeOf(LADDER[i].k,L).hp>foeOf(LADDER[i-1].k,L).hp);
  const book={people:{}};join(book,1,2,{ezonai:false});assert.ok(!book.people['tega-ezonai']&&book.people['tega-teg']);join(book,1,2,{ezonai:true});assert.equal(Object.keys(book.people).length,NAMED.length);
}
/* ---- the duel, beat by beat: nobody leaps, runs through a pole or through the other ---- */
{
  for(const help of [0,1,2]){
    const D=createDuel(),r=mulberry32(help+5);let T=0,was=null,acts=new Set();
    while(!D.over&&T<200){D.step(1/30);T+=1/30;if(D.ask&&(help===1||help===2&&r()<0.02))D.help(D.ask.k);D.ev.length=0;
      for(const w of ['ez','teg']){const q=D[w];assert.ok(Number.isFinite(q.x+q.z+q.yaw),w+' at '+D.b);if(q.act)acts.add(q.act);for(const p of POLES)assert.ok(Math.hypot(q.x-p[0],q.z-p[1])>0.5,w+' in a pole at '+D.b+' '+D.t)}
      assert.ok(Math.hypot(D.ez.x-D.teg.x,D.ez.z-D.teg.z)>0.7,'too close at '+D.b);
      const at=[D.ez.x,D.ez.z,D.teg.x,D.teg.z];if(was)assert.ok(Math.hypot(at[0]-was[0],at[1]-was[1])<0.2&&Math.hypot(at[2]-was[2],at[3]-was[3])<0.2,'a leap at '+D.b+' '+D.t);was=at;
      assert.ok(D.ez.arm||D.ez.act!=='sword','he fences with empty hands at '+D.b)}
    assert.ok(D.over);assert.equal(D.count>0,help>0);if(help===1)assert.ok(D.count>=6,'helps '+D.count);for(const a of acts)assert.ok(PERSON_ACTS[a],a);
    if(help===1)console.log('ok  the duel: '+BEATS.length+' beats in '+T.toFixed(0)+' s, '+D.count+' times to help');
  }
}
/* ---- a day at the school ---- */
const P=planQueries(await buildPlan(7));if(!P.storeAt)storeQueries(P);layoutCivic(P);const H=P.civic.find(b=>b.id==='tegaschool');assert.ok(H);
const seen=FIRST_DAY,day=[1,2,3].map(n=>FIRST_DAY+n).find(d=>!isGameDay(d,true));
function player({lead=true,send=()=>{},store={},kiro={seen},id='me',seed=3,t=day+0.25}={}){
  const life={guests:new Set()},o={life,store,said:[],won:[],news:[],jumps:[],t,hurt:0,armed:'',snds:{},me:{x:0,y:0,z:0,yaw:0,fx:0,fz:-1,press:false,guard:false,crouch:false}};
  const crawler=newCrawler(mulberry32(9),{name:'Pim',job:'brawler'});crawler.level=6;
  o.at=(x,z)=>{const [X,Z]=H.world(x,z);Object.assign(o.me,{x:X,z:Z,y:H.F})};
  o.S=createSchool({P,life,say:s=>s&&o.said.push(s),snd:n=>o.snds[n]=(o.snds[n]||0)+1,send,load:k=>store[k]??null,save:(k,v)=>store[k]=JSON.parse(JSON.stringify(v)),achieve:a=>o.won.push(a),news:n=>o.news.push(n),lead:()=>lead,mine:()=>id,kirodon:()=>kiro,
    crawler:()=>crawler,put:(x,z,yaw,y)=>Object.assign(o.me,{x,z}),jump:t=>{o.jumps.push(t);o.t=t},hurt:()=>o.hurt++,arm:n=>o.armed=n,rng:mulberry32(seed)});
  o.tick=(dt=1/20)=>{o.t+=dt/1800;o.S.update(dt,o.me,skyAtTime(o.t));o.me.press=false};o.run=s=>{for(let i=0;i<s*20;i++)o.tick()};
  o.look=(x,z)=>{const d=Math.atan2(x-o.me.x,-(z-o.me.z));Object.assign(o.me,{yaw:d,fx:Math.sin(d),fz:-Math.cos(d)})};o.g=k=>o.S.test.folk.get(k);o.crawler=crawler;return o;
}
{
  // round the clock beside the yard: everybody gets from one place to the next on open ground
  const o=player({t:day-1+0.90});o.at(0,-6);o.S.record.duel=1;let worst=0,walked=0,bad=0;const T0=performance.now();let n=0,slow=0;
  o.S.record.duel=1;for(;o.t<day+0.2;o.t+=0.0004){const a=performance.now();o.tick(1/20);slow=Math.max(slow,performance.now()-a);n++}
  o.t=day+0.232;let was=new Map();
  for(let i=0;i<1800*20*0.64;i++){o.tick(1/20);for(const g of o.life.guests){if(!g.on)continue;const [x,z]=[g.lx,g.lz],w=was.get(g);if(w){const d=Math.hypot(x-w[0],z-w[1]);assert.ok(d<0.3,g.k+' leapt '+d.toFixed(2)+' at '+(o.t%1).toFixed(3));walked+=d}was.set(g,[x,z]);if(g.path){g.from??=[x,z];if(!o.S.test.free(x,z,0.08)&&Math.hypot(x-g.from[0],z-g.from[1])>1.4&&Math.hypot(x-g.want.x,z-g.want.z)>1.6)bad++;worst=Math.max(worst,g.path.length)}else g.from=undefined}}
  assert.ok(walked>150,'they walk about: '+walked);assert.ok(!bad,'through walls '+bad);
  console.log(`ok  a day: ${walked.toFixed(0)} m walked between places, ${((performance.now()-T0)/1000).toFixed(1)} s to run`);
  // the morning of a game they are all gone
  o.t=FIRST_DAY+0.3;o.run(1);assert.ok(NAMED.every(k=>!o.g(k)?.on));
  {const q=player({t:FIRST_DAY-1+0.6,kiro:{}});q.at(0,0);q.run(1);assert.ok(q.g('teg').on&&!q.g('ezonai').on,'the new boy has not come yet');q.S.dispose()}
  o.S.dispose();assert.equal(o.life.guests.size,0);
}
// all of a scene, in its order, heard from where the crawler stands
const hear=(o,L,max)=>{const want=L.filter(Array.isArray).map(([k,t])=>FOLK[k].name+': "'+t+'"');let i=0;for(;i<20*max&&!o.said.includes(want.at(-1));i++)o.tick();let n=-1;for(const w of want){const j=o.said.indexOf(w);assert.ok(j>n,'in its order: '+w+' '+j);n=j}return (i/20)|0};
{
  // the evening after the Kirodon, in the barracks
  const o=player({t:seen+0.80,kiro:{seen}});o.at(0,0);o.run(2);assert.equal(o.g('ezonai').act,'lean');o.at(HALL.x+0.2,HALL.z0+3.543*3.4);const n=hear(o,EVENING.say,260);for(let i=0;i<20*30&&o.S.test.scene;i++)o.tick();assert.ok(!o.S.test.scene);assert.equal(o.S.record.eve,seen);assert.equal(o.g('teg').act,'lie');console.log('ok  the evening in the barracks: '+n+' s');o.S.dispose();
}
const learn=o=>{
  o.at(CORNER.x,CORNER.z+2);o.run(1);assert.ok(o.S.topics('tega-barna').some(t=>t.key==='lesson'));assert.equal(o.S.pick('tega-barna','lesson'),null);o.run(0.2);assert.equal(o.armed,'woodsword');
  let n=0;for(;o.S.training&&n<4000;n++){const L=o.S.test.L,b=o.g('barna');o.look(b.x,b.z);o.me.crouch=L.step==='stand';o.me.guard=(L.step==='block'||L.step==='both')&&!!L.mv&&L.mt>0.25&&!L.hit;o.me.press=L.step==='strike'&&n%20===0||L.step==='both'&&L.t<(L.window??-1)&&n%4===0;o.tick()}
  o.me.guard=false;return n/20};
{
  // the lesson at dawn, then the duel begins of itself; every help given
  const kiro={seen},o=player({kiro});const s=learn(o);assert.equal(o.S.record.lessons,1);assert.ok(s>25&&s<120,'a lesson of '+s+' s');assert.ok(o.won.includes('aritorLesson'));assert.equal(o.armed,'');assert.equal(o.S.skill,1);assert.ok(o.hurt>=1,'swept off his feet');
  assert.equal(o.S.pick('tega-barna','lesson').line,LINES.lesson.done);
  let n=0;while(!o.S.test.D&&n++<1200)o.tick();assert.ok(o.S.test.D,'Teg calls him out');assert.ok(o.life.guests.size>NAMED.length+6,'they stand round');
  let pressed=0;while(o.S.test.D&&n++<6000){const D=o.S.test.D,a=D.ask;if(a?.k==='rope')o.at(ROPE[0]+1,ROPE[1]+1);else if(a?.k==='behind')o.at(D.ez.x+0.8,D.ez.z+0.8);else o.at(2.5,1.5);if(o.S.aimed&&a){o.me.press=true;pressed++}o.tick()}
  assert.ok(pressed>=6,'helped '+pressed);assert.equal(o.S.record.duel,day);assert.ok(o.S.record.took,'took the blow for him');assert.equal(o.S.record.helped,pressed);assert.deepEqual(o.news,['tega']);assert.ok(o.won.includes('aritorKeda'));assert.equal(o.life.guests.size,NAMED.length);
  // he lies in his cell and is looked after
  o.at(HALL.x+1.4,HALL.z0+4.5*(HALL.z1-HALL.z0)/7);o.run(3);assert.equal(o.g('ezonai').act,'lie');{const n=hear(o,WOKE,150);assert.ok(o.S.record.cell);assert.equal(o.g('ezonai').act,'sit');console.log('ok  he wakes: '+n+' s')}
  assert.equal(o.S.pick('tega-ezonai','duel').line,LINES.thanks.took);
  // the letter at the next meal
  o.t=day+0.49;o.at(-3,13.2);o.run(1);for(let i=0;i<20*150&&o.S.record.letter===undefined;i++)o.tick();assert.equal(o.S.record.letter,day);assert.ok(o.said.some(s=>s.startsWith('Fayodan: "'+LINES.letter[0].slice(0,20))));
  // signing on, a cell, a bout a day with each
  assert.ok(o.S.topics('tega-fayodan').some(t=>t.key==='sign'));o.S.pick('tega-fayodan','sign');assert.ok(o.won.includes('aritorTega'));assert.equal(o.S.terms,TERMS[0]);
  const w=(HALL.z1-HALL.z0)/7;o.at(HALL.x+CELLS.self[0]*3.2,HALL.z0+w*(CELLS.self[1]+0.7));o.tick();assert.match(o.S.label,/sleep/);o.me.press=true;o.tick();o.run(3);assert.equal(o.jumps.length,1);assert.ok(o.jumps[0]>day+1);
  let D=day+2;while(isGameDay(D,true))D++;
  for(const q of LADDER){for(let tries=0;tries<30&&LADDER.indexOf(q)===(o.S.record.rank||0);tries++){do D++;while(isGameDay(D,true));o.t=D+0.60;o.at(RING.x,RING.z+4);o.run(1);assert.ok(o.S.topics('tega-'+q.k).some(t=>t.key==='spar'),q.k);assert.equal(o.S.pick('tega-'+q.k,'spar'),null);o.run(0.3);assert.ok(o.S.bout,'a bout with '+q.k);
      assert.match(o.S.pick('tega-teg','spar')?.line||'x',/./);let n=0;while(o.S.busy&&n++<20*400){const b=o.S.bout;if(b&&b.rows()[0]?.k)b.choose(b.B.turn==='react'?0:0);o.tick()}assert.ok(!o.S.busy,'it ends');assert.match(o.S.pick('tega-'+q.k,'spar').line,/Once a day/)}
    if(q.k==='sangi')assert.match(o.S.pick('tega-teg','spar').line,/nobody left/)}
  // the evening after Vreh's Valley: a feast, and Teg in the doorway of it
  {o.S.record.duel??=day;const was=kiro.vrehAt;while(!isGameDay(D,true))D++;kiro.vrehAt=D;kiro.rode=D;o.t=D+0.79;o.at(-3,12.6);o.said.length=0;let door=false;for(let i=0;i<20*110;i++){o.tick();const g=o.g('teg');if(Math.hypot(g.lx-2.6,g.lz-12)<0.4)door=true}
    for(const [k,text] of [...FEAST.toast,...FEAST.rode,...FEAST.tales,...FEAST.teg])assert.ok(o.said.includes(FOLK[k].name+': "'+text+'"'),'at the feast: '+text);assert.ok(door,'Teg comes to the door');
    // then to Teg's cell with a plate, and out to the tree; and nothing of it is said to an empty yard
    {let i=0;for(;i<20*90&&o.g('ezonai').lx>-20;i++)o.tick();for(let j=0;j<20*8;j++)o.tick();const n=o.said.length;o.run(6);assert.equal(o.said.length,n,'he waits');assert.equal(o.g('ezonai').arm,'platter');assert.equal(o.g('teg').act,'lie');o.at(HALL.x,NIGHT.plate[1]-1.6);const end=NIGHT.say.findIndex(q=>q.near&&q.near[0]>10),a=hear(o,NIGHT.say.slice(0,end),200);o.run(1);for(let j=0;j<20*60&&!(o.g('ezonai').act==='floor'&&!o.g('ezonai').path);j++)o.tick();o.at(TREE.x-3.4,TREE.z-3);const b=hear(o,NIGHT.say.slice(end),240);assert.equal(o.g('barna').act,'floor');o.run(12);assert.ok(!o.S.test.scene);console.log('ok  the night of the feast: '+a+' s at the cell, '+b+' s under the tree, till '+(o.t%1).toFixed(3));o.t=D+0.79;o.at(-3,12.6);o.run(2)}
    assert.ok(['barna','ezonai','chosk','sangi'].every(k=>o.g(k).lz>13),'they sit at the table');assert.equal(o.S.record.feast,D);kiro.vrehAt=was}
  assert.equal(o.S.record.rank,LADDER.length);assert.equal(o.S.terms,TERMS[5]);assert.ok(o.won.includes('aritorYard'));assert.equal(o.crawler.hp,newCrawler(mulberry32(9),{name:'Pim',job:'brawler'}).hp,'training costs nothing');
  console.log(`ok  the lesson (${s.toFixed(0)} s), the duel (${pressed} helps), the cell, the letter, the table, and up the ladder in ${o.S.record.bouts} bouts`);o.S.dispose();
  // what is kept comes back
  const again=player({store:o.store});again.at(0,0);again.run(1);assert.ok(!again.S.test.D&&again.S.record.duel===day);
}
{
  // two at once: the leader's duel is everybody's, and either can help
  const wire=[],A=player({send:m=>wire.push(['a',structuredClone(m)]),id:'a',t:day+0.335}),B=player({lead:false,send:m=>wire.push(['b',structuredClone(m)]),id:'b',t:day+0.335});
  A.at(3,2);B.at(2.4,1.6);let n=0,helped=0;while((A.S.record.duel===undefined||B.S.record.duel===undefined)&&n++<4000){A.tick();B.tick();for(const [who,m] of wire.splice(0))(who==='a'?B:A).S.recv(m,who);const D=B.S.test.D;if(D&&B.S.aimed&&D.ask){if(D.ask.k==='behind')B.at(D.ez.x+0.7,D.ez.z+0.7);B.me.press=true;helped++}
    if(A.S.test.D&&D){assert.ok(Math.hypot(D.ez.x-A.S.test.D.ez.x,D.ez.z-A.S.test.D.ez.z)<1.6,'the same fight at '+D.b)}}
  assert.ok(B.S.record.duel===day&&A.S.record.duel===day);assert.ok(A.S.record.helped>=5,'the leader heard '+A.S.record.helped);assert.ok(!A.S.record.took);console.log('ok  in a party: '+helped+' presses, '+A.S.record.helped+' counted');
  // rubbish from outside does nothing
  for(const m of [null,{},{op:'duel'},{op:'duel',n:day,b:99,t:NaN,h:3},{op:'help',k:'x'}])B.S.recv(m,'z');B.tick();A.S.dispose();B.S.dispose();
}
{let won=0;for(let i=0;i<60;i++){const c=newCrawler(mulberry32(i),{name:'You',job:'brawler'});let how='';const b=createBout({c,foe:foeOf('sangi',1),rng:mulberry32(i+99),onOver:h=>how=h});for(let n=0;n<3000&&b.on;n++){if(b.rows()[0]?.k)b.choose(0);b.update(0.5)}assert.ok(how);if(how==='won')won++}assert.ok(won>25,'a beginner can beat Sangi: '+won);console.log('ok  a beginner beats the first of them '+won+' times in 60')}
console.log('aritor_tega_test ok');
