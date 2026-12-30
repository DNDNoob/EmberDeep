// The Barbitseum and its Kirodon, headless: the ways in and up, the fight and its counting, the horn of the coward, fighting alone and with a friend
// from the cells to the prize or the sick bay, and watching.   node tools/aritor_kirodon_test.mjs
import assert from 'node:assert/strict';
import * as THREE from 'three';
import {buildPlan,planQueries} from '../src/aritor/plan.js';
import {storeQueries} from '../src/aritor/stores.js';
import {layoutCivic} from '../src/aritor/civic/layout.js';
import {createWalk} from '../src/aritor/walk.js';
import {createLife} from '../src/aritor/life.js';
import {createKirodon,TOTAL,LEFT,POINTS,FILE_IN,CEREMONY} from '../src/aritor/arena/kirodon.js';
import {hillAt} from '../src/aritor/arena/steps.js';
import {CIRCLES,HILLS,GATES,AISLES,MOUTHS,SAND,TOWER_R,TEGA,seatList} from '../src/aritor/arena/shape.js';
import {createGames} from '../src/aritor/arena/games.js';
import {createGear} from '../src/aritor/bag/gear.js';
import {ARMS,LINES,MORNING,FIRST_DAY,WHEN,HEALING,isGameDay,nextGame,settle,strengthOf,armFor,SAVE_KEY} from '../src/aritor/arena/script.js';
import {skyAtTime} from '../src/aritor/hours.js';
import {newCrawler} from '../src/bazaar-rules.js';
import {mulberry32} from '../src/lib/rng.js';
import aritor from '../src/door-rooms/aritor.js';

/* ---- the fight by itself ---- */
const run=(o,play)=>{const K=createKirodon(o),log=[];for(let i=0;i<16000&&(K.over===null||K.t<K.over+6);i++){play?.(K);K.step(1/20);log.push(...K.ev.splice(0).map(e=>[...e,K.t]))}return {K,log}};
{
  assert.equal(CIRCLES.length,TOTAL);for(let k=0;k<5;k++)assert.equal(CIRCLES.filter(c=>c.school===k).length,20,'twenty of each school');
  const times=[];
  for(const story of [false,true])for(let seed=1;seed<=4;seed++){
    const {K,log}=run({seed,story},K=>{if(K.t<0||K.F.length!==100)return;for(const f of K.F){assert.ok(Number.isFinite(f.x+f.z+f.a+f.hp),'numbers');if(K.up(f)){const r=Math.hypot(f.x,f.z);assert.ok(r<SAND-0.9&&r>TOWER_R+0.3,'on the sand: '+r.toFixed(1)+' '+f.state+' at '+K.t.toFixed(1))}}
      if(story&&K.tale===4&&K.t-K.taleAt>1.5&&K.t-K.taleAt<8){const h=HILLS[K.hill],u=n=>{const f=K.who(n);return (f.x-h.x)*Math.cos(h.yaw)+(f.z-h.z)*Math.sin(h.yaw)};if(K.t-K.taleAt<3)assert.ok(u('ezonai')<u('teg')-1&&u('teg')<u('barna')-1,'the boy, Teg, and Barna on the ramp behind him: '+[u('ezonai'),u('teg'),u('barna')].map(v=>v.toFixed(1)));
        for(const f of K.F)if(K.up(f)&&!['ezonai','teg','barna'].includes(f.name))assert.ok(Math.hypot(f.x-h.x,f.z-h.z)>h.top-0.3,'nobody else is up there');assert.ok(K.standing>LEFT,'and it is not over')}});
    assert.equal(K.standing,LEFT,'it stops when forty-eight stand');assert.equal(K.F.filter(f=>K.up(f)).length,LEFT);times.push(K.over);
    assert.ok(K.over>100&&K.over<330,'two to five minutes: '+K.over);
    const downs=log.filter(e=>e[0]==='down');assert.equal(downs.length,TOTAL-LEFT);assert.equal(downs.reduce((n,e)=>n+e[3],0),K.F.reduce((n,f)=>n+f.got,0),'every point is somebody\'s');
    assert.deepEqual(log.filter(e=>e[0]==='horn').map(e=>e[1]),[1,2,3,4]);assert.ok(Math.min(...[0,1,2,3,4].map(k=>K.F.filter(f=>f.school===k&&K.up(f)).length))>=0);
    if(story){for(const n of ['ezonai','barna','teg','vandian'])assert.ok(K.up(K.who(n)),n+' is standing');assert.ok(!K.up(K.who('rystaff')),'the man with the Rystaff is not');
      assert.deepEqual(log.filter(e=>e[0]==='say'&&e[2]!=='keeper').map(e=>e[2]),['no','howl','howl','howl','defies']);assert.deepEqual(log.filter(e=>['crush','snap','stuck','twist','horn','rip'].includes(e[0])).map(e=>e[0]).slice(3),['crush','snap','stuck','twist','twist','horn','rip'],'as it goes on the hill, till the horns');
      assert.ok(!K.up(K.who('bookkeeper')),'and the bookkeeper is not');assert.equal(K.scene(K.who('teg')).arm,'warhammer');assert.ok(log.some(e=>e[0]==='mark'&&K.F[e[1]].name==='ezonai'),'the boy is named by the tower')}
  }
  console.log('ok  eight Kirodons, '+Math.min(...times).toFixed(0)+' to '+Math.max(...times).toFixed(0)+' s');
}
{
  // one who only walks the edge is named by the tower, hunted, and worth three; his own school gets two for him
  const {K,log}=run({seed:9,crawlers:['me']},K=>{const a=K.t*0.02;K.sheet_||(K.sheet_=1,K.sheet('me',{hp:100}));K.place('me',{x:Math.cos(a)*42,z:Math.sin(a)*42,a})});
  const me=K.hero('me'),mark=log.find(e=>e[0]==='mark'&&e[1]===me.i),end=log.find(e=>e[0]==='down'&&e[1]===me.i);assert.ok(mark,'the horn of the coward');
  if(end){assert.equal(end[3],K.F[end[2]].school===TEGA?POINTS.own:POINTS.marked)}assert.ok(end||me.hp<me.max*0.7,'and they came');
  // a blow counts, a guard helps, somebody gone from the sand is nobody's point
  const Q=createKirodon({seed:3,crawlers:['me','you']});Q.sheet('me',{hp:120,arm:'warhammer'});while(Q.t<1)Q.step(1/20);Q.ev.length=0;
  const g=Q.F.find(f=>f.school===0);const h=Q.hero('me');let blows=0;while(Q.up(g)&&blows<60){g.mv=null;g.x=20;g.z=2;h.x=18;h.z=2;Q.place('me',{x:18,z:2,a:0});Q.strike('me',{reach:2.5,dmg:26});blows++}
  assert.ok(blows>=2&&blows<20,'blows to fell one: '+blows);assert.equal(Q.points.me,1);const n=Q.standing;Q.absent('you');assert.equal(Q.standing,n-1);assert.equal(Q.F.reduce((s,f)=>s+f.got,0),Q.ev.filter(e=>e[0]==='down').reduce((s,e)=>s+e[3],0));
  const hurtBy=guard=>[5,6,7].reduce((n,seed)=>n+hurtIn(seed,guard),0),hurtIn=(seed,guard)=>{const q=createKirodon({seed,crawlers:['me']});q.sheet('me',{hp:1e6});while(q.t<40&&q.over===null){const f=q.F.filter(o=>q.up(o)&&o.hero===null&&o.school!==TEGA).sort((a,b)=>Math.hypot(a.x-34,a.z-3)-Math.hypot(b.x-34,b.z-3))[0];q.place('me',{x:34,z:3,a:Math.atan2(f.z-3,f.x-34),guard});q.step(1/20);q.ev.length=0}return 1e6-q.hero('me').hp};
  const [bare,behind]=[hurtBy(false),hurtBy(true)];assert.ok(bare>20&&behind<bare*0.6,`a raised guard helps: ${bare.toFixed(0)} against ${behind.toFixed(0)}`);
  // sent and unpacked, it is the same fight
  const T=createKirodon({seed:3,crawlers:['me','you']}),p=JSON.parse(JSON.stringify(Q.pack()));assert.ok(JSON.stringify(p).length<1600);assert.ok(T.unpack(p));for(const [i,f] of Q.F.entries()){assert.ok(Math.hypot(f.x-T.F[i].x,f.z-T.F[i].z)<0.01);assert.equal(f.state,T.F[i].state);assert.equal(f.mv,T.F[i].mv)}assert.ok(!T.unpack({h:[1],b:'x'}));
  for(const h of HILLS){assert.ok(hillAt(h.x,h.z)>=0);assert.equal(hillAt(h.fx,h.fz),-1)}
  console.log('ok  the tower, the points, the guard, and what is sent');
}
/* ---- days, strength and money ---- */
{
  assert.equal(skyAtTime(FIRST_DAY+0.5).title.includes('18'),true,'the 18th: '+skyAtTime(FIRST_DAY+0.5).title);assert.ok(isGameDay(FIRST_DAY,false)&&isGameDay(FIRST_DAY+1,false)&&!isGameDay(FIRST_DAY+1,true)&&isGameDay(FIRST_DAY+2,true));
  assert.ok(nextGame(FIRST_DAY+0.7,true)>FIRST_DAY+2&&nextGame(FIRST_DAY+0.2,true)<FIRST_DAY+1);
  const none=strengthOf(null),c=strengthOf({...newCrawler(mulberry32(3)),made:true});assert.ok(c.hp>=90&&c.hp<=190&&c.dmg>=20&&c.dmg<=48&&c.soak<=1&&c.soak>=0.5,JSON.stringify(c));assert.ok(none.hp===110);
  assert.equal(armFor({name:'Iron Mace'}),'warhammer');assert.equal(armFor({name:'Long Spear'}),'battlespear');assert.equal(armFor(null),null);
  // the bag's own gear counts: a hammer worn is a hammer on the sand, and a mail shirt takes more of a blow
  const g=createGear({rng:mulberry32(5)}),bare=strengthOf(g.crawler);for(const id of ['ari-hammer','ari-mail']){g.add(id);assert.ok(g.wear(id))}const clad=strengthOf(g.crawler);assert.equal(clad.arm,'warhammer');assert.ok(clad.soak<bare.soak&&clad.dmg>bare.dmg-1);
  const s=settle(5,true);assert.equal(s.all,s.keeps+s.yours);assert.ok(s.yours>0);
  for(const L of [LINES.offer,LINES.plain,LINES.signed,LINES.noGame,...Object.values(LINES.cells)].flat())assert.ok(L.length<230&&!/[—–]/.test(L),L);
}

/* ---- the building ---- */
const P=planQueries(await buildPlan(7));if(!P.storeAt)storeQueries(P);layoutCivic(P);const A=P.arena,W=createWalk(P),H=P.civic.find(b=>b.id==='arenacells');assert.ok(A&&H);
{
  // everywhere a walker can go from the street in half-meter steps, by the game's own rule
  const S=0.5,N=400,at=(i,j)=>A.at((i-N/2)*S,(j-N/2)*S),seen=new Map(),q=[],add=(i,j,y)=>{const k=j*N+i,L=seen.get(k)||[];if(L.some(h=>Math.abs(h-y)<0.6))return;L.push(y);seen.set(k,L);q.push([i,j,y])};
  {const [i,j]=[N/2,N/2-95/S];add(i,j,W.ground(...at(i,j),A.y))}
  while(q.length){const [i,j,y]=q.pop(),[ax,az]=at(i,j);for(const [a,b] of [[1,0],[-1,0],[0,1],[0,-1]]){const u=i+a,v=j+b;if(u<0||v<0||u>=N||v>=N)continue;const [x,z]=at(u,v);if(W.allowed(x,z,ax,az,y))add(u,v,W.ground(x,z,y))}}
  const been=(x,z,y,r=0.8)=>{const [lx,lz]=A.local(x,z),i=Math.round(lx/S+N/2),j=Math.round(lz/S+N/2),n=Math.ceil(r/S);for(let a=-n;a<=n;a++)for(let b=-n;b<=n;b++)if((seen.get((j+b)*N+i+a)||[]).some(h=>Math.abs(h-y)<1.2))return true;return false};
  for(const a of GATES)assert.ok(been(...A.world(80,a),A.y),'the porch at '+a.toFixed(2));for(const a of AISLES)if(Math.abs(a)>0.6)assert.ok(been(...A.world(60,a),A.y+9.5,1.2),'the aisle at '+a.toFixed(2));
  for(const [x,z,what] of [[0,-12,'the cells'],[0,16,'the trainer'],[-10,16.8,'the sick bay'],[-4.5,-8.6,'a cell']])assert.ok(been(...H.world(x,z),H.F,1),what);
  {const L=P.civic.find(b=>b.id==='arenalounge');for(const [x,z,what] of [[5,15.4,'the lounge'],[-2.6,1.9,'its middle table'],[-9.3,3.2,'its far side'],[-7,14,'the bar'],[-2.4,-3.6,'the great mirror']])assert.ok(been(...L.world(x,z),L.F,1),what)}
  assert.ok(!been(...A.world(20,0.3),A.y,3),'nobody walks onto the sand while the bars are down');assert.ok(seatList().length>3000);
  console.log('ok  in at five gates, up into the seats, and round to the cells ('+seen.size+' places)');
}

/* ---- a whole day of it ---- */
const mat=()=>new THREE.MeshBasicMaterial(),life=createLife({P,materials:{rigged:()=>({mat:mat(),shadow:mat()})},quality:'medium'});await life.warm(async()=>{});
const guests0=life.guests.size;
function player(id,{lead=true,peers=()=>[],send=()=>{},store={},setil=640}={}){
  const o={id,said:[],store,setil,jumps:[],t:FIRST_DAY+0.4,me:{x:0,y:0,z:0,yaw:0,fx:0,fz:-1,press:false,guard:false},won:[]};
  o.at=(x,z,y,yaw=0)=>{Object.assign(o.me,{x,z,y,yaw,fx:Math.sin(yaw),fz:-Math.cos(yaw)})};
  o.G=createGames({P,life,say:t=>o.said.push(t),send:m=>send(id,m),load:k=>store[k]??null,save:(k,v)=>store[k]=JSON.parse(JSON.stringify(v)),id:()=>id,lead:()=>lead,peers,achieve:a=>o.won.push(a),
    purse:()=>({pay:n=>o.setil>=n&&(o.setil-=n,true),earn:n=>{o.setil+=n}}),put:(x,z,yaw,y)=>o.at(x,z,y,yaw),jump:t=>{o.jumps.push(t);o.t=t}});
  o.tick=(dt=1/20)=>{o.t+=dt/1800;o.G.update(dt,o.me,skyAtTime(o.t));o.me.press=false};
  // stand before somebody or something and press
  o.look=(x,z)=>{const d=Math.atan2(x-o.me.x,-(z-o.me.z));o.me.yaw=d;o.me.fx=Math.sin(d);o.me.fz=-Math.cos(d)};
  o.use=re=>{o.tick();assert.match(o.G.label,re);o.me.press=true;o.tick()};
  return o;
}
const toFayodan=o=>{const f=o.G.test.folk.get('fayodan')||(o.at(...H.world(0,16),H.F),o.tick(),o.G.test.folk.get('fayodan'));const [x,z]=H.world(1.2,16.4);o.at(x,z,H.F);o.look(f.x,f.z)};
const toSand=(o,r=41,a=MOUTHS[TEGA*2].a+0.15)=>{const [x,z]=A.world(r,a);o.at(x,z,A.y+0.08)};
// fights as anybody might: goes for whoever is nearest, strikes when they are in reach
const brawl=o=>{const K=o.G.test.K,h=K.hero(o.id);if(!h||!K.up(h)||K.t<=0)return;let b=null,d=1e9;for(const f of K.F)if(K.up(f)&&f.hero===null&&f.school!==TEGA&&hillAt(f.x,f.z)<0){const e=Math.hypot(f.x-h.x,f.z-h.z);if(e<d){d=e;b=f}}if(!b)return;const [x,z]=A.at(b.x,b.z);o.look(x,z);if(d>1.9){const v=3.4/20;o.me.x+=o.me.fx*v;o.me.z+=o.me.fz*v;const r=Math.hypot(o.me.x-A.x,o.me.z-A.z);if(r<TOWER_R+1){o.me.x+=(o.me.x-A.x)/r*0.4+(o.me.z-A.z)/r*0.3;o.me.z+=(o.me.z-A.z)/r*0.4-(o.me.x-A.x)/r*0.3}}else o.me.press=true};
{
  const o=player('me');toFayodan(o);o.use(/put your name down/);assert.ok(o.G.signed);assert.ok(o.said[0].startsWith('Fayodan: "'),'he speaks first');assert.ok(!H.cells[7+3].door.open&&H.cells[7+2].door.open,'the others are locked in, never the crawler');
  // another weapon off the wall, a word with Barna, then to the cell
  {const [x,z]=H.world(0,18.6),[ax,az]=H.world(0,20);o.at(x,z,H.F);o.look(ax,az)}o.use(/take a scimitar/);assert.equal(o.G.test.me_.out,null);
  {const c=H.cells[7+4],[x,z]=H.world(1.9,H.local(c.x,c.z)[1]);o.at(x,z,H.F);o.look(c.x,c.z)}o.use(/talk with Barna/);assert.ok(o.said.at(-1).startsWith('Barna: "I won\'t lie'));
  {const c=H.cells[7+2];o.at(c.x,c.z,H.F)}o.use(/wait here for the horn/);assert.equal(o.jumps.length,1);for(let i=0;i<80&&!o.G.state;i++)o.tick();assert.ok(o.G.state,'the horn');
  assert.ok(H.cells.every(c=>c.door.open),'every lock drops');assert.ok(o.G.test.K.hero('me'));assert.equal(o.G.test.K.hero('me').arm,'scimitar');for(let i=0;i<30;i++)o.tick();assert.ok(A.bars[TEGA*2].solid.off,'the way out is open');
  toSand(o);let t=0;while(o.G.test.K.t<0){o.tick();if(++t>2000)break}o.tick();assert.ok(!A.bars[TEGA*2].solid.off,'and shut behind him');assert.ok(o.G.fighting);
  assert.ok(life.guests.size>guests0+90,'the hundred are there');
  t=0;while(o.G.state?.over===null&&!o.G.test.me_.out&&++t<9000){brawl(o);o.tick()}
  const pts=o.G.test.K.points.me||0,before=o.setil;assert.ok(pts>=1,'points: '+pts);const stood=o.G.test.me_.out.k==='stood';for(let i=0;i<400&&(!i||o.G.test.me_.out);i++)o.tick();
  assert.ok(P.civicAt(o.me.x,o.me.z)===H,'back under the seats');assert.equal(o.G.record.fights,1);assert.equal(o.setil-before,settle(pts,stood).yours-(stood?0:HEALING));assert.ok(o.G.fade<0.05);
  console.log(`ok  fought: ${pts} points, ${stood?'stood to the end':'carried out'}, ${o.setil-before} setil`);
  while(o.G.state)o.tick();assert.ok(o.G.record.seen===FIRST_DAY||!stood);o.G.dispose();assert.equal(life.guests.size,guests0,'nobody left behind');
}
{
  // the morning under the seats, as the first chapter tells it: all of it said, one after another, and he is behind the bars at the end of it
  const o=player('me'),[x,z]=H.world(0,3),g=k=>o.G.test.folk.get(k);o.t=FIRST_DAY+0.285;o.at(x,z,H.F);let bars=0;for(let i=0;i<20*340&&(i<9||o.G.speaking||o.G.test.morning);i++){o.tick();if(g('huska')?.on){const [a,b]=H.local(g('huska').x,g('huska').z);assert.ok(Math.abs(a)<6.4&&b<15.5);if(Math.abs(Math.abs(a)-2.4)<0.3&&Math.abs(b-0.34)>0.65)bars++}}
  const said=o.said.filter(t=>/^(Ezonai|Fayodan|Teg|Barna|Vandian|The bookkeeper): /.test(t)),want=MORNING.filter(Array.isArray).map(q=>q[1]);assert.equal(bars,0,'nobody goes through the bars');
  assert.deepEqual(want.filter(t=>!said.some(q=>q.includes(t))),[],'every line of it');assert.ok(o.t<FIRST_DAY+WHEN.at,'before the horn');assert.ok(g('ezonai').on&&!g('huska').on&&!H.cells[7+3].door.open);assert.equal(o.G.record.morning,FIRST_DAY);console.log('ok  the morning, '+((o.t-FIRST_DAY-0.285)*1800).toFixed(0)+' s of it');o.G.dispose();
}
{
  // stands there and does nothing: goes down, wakes in the sick bay, and owes what the purse has not got
  const o=player('me',{setil:10});toFayodan(o);o.use(/put your name down/);o.t=FIRST_DAY+WHEN.at-0.0003;toSand(o,30,1);let t=0;while(!o.G.test.me_.out&&++t<9000)o.tick();assert.equal(o.G.test.me_.out?.k,'fell','a post is knocked down');
  for(let i=0;i<120&&!o.G.test.me_.out?.told;i++)o.tick();assert.match(o.said.join('|'),/sick bay/);assert.ok(o.G.record.debt===HEALING||o.setil<10);assert.ok(o.G.state,'it goes on without him');const [lx]=H.local(o.me.x,o.me.z);assert.ok(lx<-7.2,'in the sick bay');o.G.dispose();
}
{
  // only watching, up in the seats by the box; the next one waited for at the gate
  const o=player('me'),[x,z]=A.world(57,0.62);o.at(x,z,A.y+9.4);o.t=FIRST_DAY+WHEN.at-0.001;for(let i=0;i<9000&&!(o.G.state?.over>0&&o.G.record.seen);i++)o.tick();assert.equal(o.G.record.seen,FIRST_DAY,'seen');const talk=o.said.join('|');for(const who of ['Yetan','Vania','Aritea','Herald'])assert.ok(talk.includes(who+': "'),who+' in '+talk.slice(0,900));assert.ok(!o.G.fighting);
  for(let i=0;i<200;i++)o.tick();assert.match(o.said.join('|'),/which school that boy fought for/);while(o.G.state)o.tick();
  const g=o.G.test.folk.get('keeper0'),[gx,gz]=A.world(81,GATES[0]);o.at(gx,gz,A.y);o.tick();const K=o.G.test.folk.get('keeper0');void g;const [kx,kz]=A.world(79.8,GATES[0]);o.at(kx,kz,A.y);o.at(K.x-(K.x-A.x)*0.012,K.z-(K.z-A.z)*0.012,A.y);o.look(K.x,K.z);o.use(/when the next game/);o.use(/wait until that morning/);assert.equal(Math.floor(o.jumps.at(-1)),FIRST_DAY+2);o.G.dispose();
  console.log('ok  carried out and billed; watched, overheard, and waited for');
}
{
  // two of them: the leader's fight, a friend's blows
  const room={shared:{step:0},members:new Map([['a',1],['b',1]])},all={},io={leader:()=>'a',publish:(op,m,to)=>all[to]?.G.recv(JSON.parse(JSON.stringify(m.data)),m.id)};
  const send=(id,data)=>aritor.hostEvent({kind:'games',data:JSON.parse(JSON.stringify(data)),i:1},id,room,io),poses=me=>()=>Object.values(all).filter(o=>o.id!==me).map(o=>({id:o.id,x:o.me.x,y:o.me.y,z:o.me.z,yaw:o.me.yaw}));
  all.a=player('a',{peers:poses('a'),send});all.b=player('b',{lead:false,peers:poses('b'),send});const both=()=>{all.a.tick();all.b.tick()};
  toFayodan(all.b);all.b.use(/put your name down/);all.a.at(...A.world(57,0.62),A.y+9.4);all.a.t=all.b.t=FIRST_DAY+WHEN.at-0.0004;for(let i=0;i<60&&!all.b.G.state;i++)both();assert.ok(all.a.G.state&&all.b.G.state,'both hear the horn');
  toSand(all.b);for(let i=0;i<9000&&all.b.G.state?.over===null&&!all.b.G.test.me_.out;i++){brawl(all.b);both()}
  const [Ka,Kb]=[all.a,all.b].map(o=>o.G.test.K);assert.ok(Math.abs(Ka.standing-Kb.standing)<=2);assert.ok((Ka.points.b||0)>=1,'the friend\'s blows count: '+Ka.points.b);assert.ok(all.b.G.test.me_.out,'and it ends for the friend too');
  // whoever comes later is told; only the leader says how it stands
  const late=player('c',{lead:false,send});room.members.set('c',1);all.c=late;late.t=all.a.t;late.at(...A.world(57,0.62),A.y+9.4);late.tick();late.G.recv(JSON.parse(JSON.stringify(room.shared.games)));assert.ok(late.G.state,'a late comer sees it');
  const kept=JSON.stringify(room.shared.games);send('b',{op:'state',n:FIRST_DAY,h:[1,2,3,4,5,6],b:''});assert.equal(JSON.stringify(room.shared.games),kept);for(const o of Object.values(all))o.G.dispose();assert.equal(life.guests.size,guests0);
  console.log('ok  a party: the leader\'s fight, a friend on the sand, one who came late');
}
void ARMS;void SAVE_KEY;void FILE_IN;void CEREMONY;console.log('Kirodon tests passed');process.exit(0);
