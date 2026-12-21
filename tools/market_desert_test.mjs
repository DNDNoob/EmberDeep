// node tools/market_desert_test.mjs  -- the open desert round the desert market (src/market-desert.js): flat in town and on the caravan
// road, dunes further out, chunks that always come out the same and keep off the town, the road and an episode's place, oases, and the
// events (none in town, marauders only for a signed crawler well out, bigger bands further out, a bout with the band). No browser.
import * as D from '../src/market-desert.js';
import * as L from '../src/market-library.js';
import * as R from '../src/bazaar-rules.js';
import {mulberry32} from '../src/lib/rng.js';
const fails=[];const ok=(c,m)=>{if(!c)fails.push(m)};
const H=(x,z)=>D.desertHeight(x,z,7);
ok(H(0,-30)===0&&H(-40,-31)===0&&H(30,-70)===0,'the town is flat');
let max=0;for(let i=0;i<400;i++){const x=-500+i*2.5;max=Math.max(max,H(x,-400))}ok(max>2,'dunes rise out in the desert ('+max.toFixed(1)+' m)');
let road=0;for(let z=-80;z>-600;z-=10)road=Math.max(road,H(D.roadX(z),z));ok(road<0.05,'the caravan road is flat ('+road.toFixed(2)+')');
ok(D.townDistance(0,-30)===0&&Math.abs(D.townDistance(0,-87.7)-10)<1e-6,'distance from town');
const a=JSON.stringify(D.desertChunk(3,-5,7)),b=JSON.stringify(D.desertChunk(3,-5,7));ok(a===b,'a chunk always comes out the same');
ok(JSON.stringify(D.desertChunk(3,-5,8))!==a,'another seed, another desert');
let props=0,kinds=new Set(),bad=0;
for(let cx=-8;cx<=8;cx++)for(let cz=-14;cz<=4;cz++){const c=D.desertChunk(cx,cz,7);props+=c.props.length;
  for(const p of c.props){kinds.add(p.kind);if(D.townDistance(p.x,p.z)<3)bad++;if(p.kind!=='pool'&&p.kind!=='palm'&&p.z<D.GATE.z&&Math.abs(p.x-D.roadX(p.z))<D.ROAD_HALF)bad++}}
ok(props>300&&kinds.size>=6,'the desert is furnished ('+props+' things, '+[...kinds].join(', ')+')');
ok(bad===0,'nothing stands in town or on the road ('+bad+')');
let near600=0;for(let cx=16;cx<=21;cx++)for(let cz=-3;cz<=2;cz++)for(const p of D.desertChunk(cx,cz,7).props)if(Math.hypot(p.x-600,p.z)<70)near600++;
ok(near600===0&&H(600,0)===0,'an episode\'s place out in the dunes is kept clear');
let oases=0;for(let i=-6;i<=6;i++)for(let j=-6;j<=6;j++)if(D.oasisNear(i*400+200,j*400+200,7))oases++;ok(oases>=10,'oases now and then ('+oases+')');
const o=D.oasisNear(...(()=>{for(let i=-6;i<=6;i++)for(let j=-6;j<=6;j++){const q=D.oasisNear(i*400+200,j*400+200,7);if(q)return [q.x,q.z]}})(),7);
ok(o&&H(o.x,o.z)===0,'an oasis sits in a flat hollow');
// events
const E=D.createDesertEvents(3);let got=[];
for(let t=0;t<600;t+=1){const k=E.tick(1,{out:10});if(k)got.push(k)}ok(!got.length,'nothing happens near the town');
for(let t=0;t<600;t+=1){const k=E.tick(1,{out:80,signed:false});if(k){got.push(k);E.active=null}}
ok(got.length>=4&&!got.includes('marauders'),'unsigned crawlers meet events but no marauders ('+got.join(', ')+')');
const E2=D.createDesertEvents(9),seen=new Set();for(let t=0;t<6000;t+=1){const k=E2.tick(1,{out:300});if(k){seen.add(k);E2.active=null}}
ok(seen.size===D.EVENTS.length,'every kind of event happens far out ('+[...seen].join(', ')+')');
const E3=D.createDesertEvents(1);E3.active='trader';let none=true;for(let t=0;t<600;t++)if(E3.tick(1,{out:300}))none=false;ok(none,'never two at once');
const r=mulberry32(4);ok(D.marauderBand(60,r).length===2&&D.marauderBand(300,r).length===3,'bigger bands further out');
let chief=false;for(let i=0;i<40;i++)if(D.marauderBand(300,r).includes('marauder-chief'))chief=true;ok(chief,'and sometimes their chief');
// the band in a bout
L.useBand(['marauder','marauder-chief']);
const c=R.newCrawler(mulberry32(2),{job:'brawler'});c.made=true;c.level=2;
const B=R.startBout(c,mulberry32(6),{fight:'marauders'});
ok(B.foes.length===2&&B.foes.some(f=>f.name==='Marauder Chief'),'the ambush is a bout with the band');
ok(!L.allFights().some(f=>f.id==='marauders'),'marauders are never offered in the pit');
L.useBand(null);
if(fails.length){console.log('market_desert_test FAILED');for(const f of fails)console.log(' - '+f);process.exit(1)}
console.log('market_desert_test ok: '+props+' things in '+17*19+' chunks, '+oases+' oases, '+seen.size+' kinds of event');
