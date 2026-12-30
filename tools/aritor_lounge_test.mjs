// The lounge under the nobles' seats on the day of Vreh's Valley (src/aritor/arena/lounge.js, civic/arenalounge.js): the company is there, says what
// it says in its order while the battle goes on, one of them leaves by the door, and the mirrors are only painted while somebody is in the room.
//   node tools/aritor_lounge_test.mjs
import assert from 'node:assert/strict';
import {buildPlan,planQueries} from '../src/aritor/plan.js';
import {storeQueries} from '../src/aritor/stores.js';
import {layoutCivic} from '../src/aritor/civic/layout.js';
import {TABLES,RING,COMPANY,LEAVES} from '../src/aritor/civic/arenalounge.js';
import {createGames} from '../src/aritor/arena/games.js';
import {LINES} from '../src/aritor/arena/valley-lines.js';
import {FIRST_DAY,PEOPLE} from '../src/aritor/arena/script.js';
import {skyAtTime} from '../src/aritor/hours.js';

const P=planQueries(await buildPlan(7));if(!P.storeAt)storeQueries(P);layoutCivic(P);const H=P.civic.find(b=>b.id==='arenalounge');assert.ok(H,'it is built');
/* ---- on paper ---- */
const free=(x,z,r)=>{const [X,Z]=H.world(x,z);for(const s of H.solids){if(s.top<H.F+0.3||(s.bot??-9)>H.F+1.7)continue;const dx=X-s.x,dz=Z-s.z,c=Math.cos(s.yaw),n=Math.sin(s.yaw);if(Math.abs(dx*c-dz*n)<s.w/2+r&&Math.abs(dx*n+dz*c)<s.d/2+r)return false}return true};
for(const [k,[x,z,,seat]] of Object.entries(COMPANY)){assert.ok(PEOPLE[k],k);assert.ok(Math.hypot(x-TABLES[2][0],z-TABLES[2][1])>RING.r+0.4,k+' stands at the table, not in it');if(!seat)assert.ok(free(x,z,0.15),k+' stands on open floor')}
{const L=[COMPANY.kalri,...LEAVES];for(let i=1;i<L.length;i++){const [a,b]=[L[i-1],L[i]],d=Math.hypot(b[0]-a[0],b[1]-a[1]);for(let s=0;s<=d;s+=0.2)assert.ok(free(a[0]+(b[0]-a[0])*s/d,a[1]+(b[1]-a[1])*s/d,0.22),'the way out is clear at '+[a[0]+(b[0]-a[0])*s/d,a[1]+(b[1]-a[1])*s/d].map(v=>v.toFixed(1)))}}
const every=Object.entries(LINES.lounge).flatMap(([k,v])=>k==='leaving'?[v]:k==='cells'?Object.values(v).flat():v.map(q=>q[1]));for(const l of every)assert.ok(!/[—–]/.test(l),l);
/* ---- a day of it ---- */
const life={guests:new Set()},said=[],on=[];let stars=0;
const glass={near(){},update(dt,o){on.push(o.on)},star(o){if(o)stars++;return false}},day=FIRST_DAY+2,me={x:0,y:0,z:0,yaw:0,fx:0,fz:-1,press:false,guard:false};
const G=createGames({P,life,glass,say:t=>t&&said.push(t),load:()=>({v:1,fights:0,stood:0,best:0,debt:0,seen:FIRST_DAY}),letter:()=>FIRST_DAY+1});
let t=day+0.389;const tick=(dt=1/20)=>{t+=dt/1800;G.update(dt,me,skyAtTime(t));me.press=false},at=(x,z)=>{const [X,Z]=H.world(x,z);Object.assign(me,{x:X,y:H.F,z:Z})};
at(30,15.5);tick();assert.equal(on.at(-1),false,'nobody in the room, no picture');
at(5,14);const look=(x,z)=>{const [X,Z]=H.world(x,z),d=Math.hypot(X-me.x,Z-me.z);me.fx=(X-me.x)/d;me.fz=(Z-me.z)/d};tick();assert.equal(on.at(-1),true);assert.ok(stars>0,'Aritea is asked for');
for(const k of Object.keys(COMPANY))assert.ok(G.test.folk.get(k)?.on,k+' is there');
for(let i=0;i<20*190&&!said.includes(PEOPLE.kalri.name+': "'+LINES.lounge.before.at(-1)[1]+'"');i++)tick();for(const [k,l] of LINES.lounge.before)assert.ok(said.includes(PEOPLE[k].name+': "'+l+'"'),l);
at(-1.0,1.3);look(COMPANY.dantin[0],COMPANY.dantin[1]);tick();assert.match(G.label,/talk with (Dantin|Aritea)/);me.press=true;tick();assert.ok(G.used);
at(1.2,3.4);t=day+0.4679;said.length=0;for(let i=0;i<40&&!G.state;i++)tick();assert.ok(G.state,'the horn');let left=0,gone=false,over=0;
for(let i=0;i<20*300&&G.state&&!(G.state.over!==null&&G.state.t>G.state.over+34);i++){tick();over=G.state?.over??over;const k=G.test.folk.get('kalri');if(!k.on&&!gone){gone=true;left=G.state.t}}
const order=['loop','cat','again','mad','eaten','done','head','same'].flatMap(k=>LINES.lounge[k].map(([w,l])=>PEOPLE[w].name+': "'+l+'"'));let n=-1;for(const l of order){const i=said.indexOf(l);assert.ok(i>n,'in its order: '+l);n=i}
assert.ok(gone&&left<over,'he has gone before the end: '+left.toFixed(0));assert.ok(G.test.folk.get('vania').on);
at(30,15.5);tick();assert.equal(on.at(-1),false,'and the picture stops');
console.log('ok  the lounge: '+every.length+' lines, he left at '+left.toFixed(0)+' s of '+over.toFixed(0));
