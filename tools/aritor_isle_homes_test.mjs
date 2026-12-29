// The families of the farm islands (src/aritor/isle-homes.js) without a page: a hut or more at every stop, each reached on foot and walked into, every
// person in one place at each hour, asleep at night on a mat of their own, and one entry in the city's book for all of their places.
import assert from 'node:assert/strict';
import {buildPlan,planQueries} from '../src/aritor/plan.js';
import {createWalk} from '../src/aritor/walk.js';
import {isleOf,layoutIsles} from '../src/aritor/isles.js';
import {cityBook} from '../src/aritor/people/book.js';
import {createPersonas} from '../src/aritor/people/talk.js';

const P=planQueries(await buildPlan()),walk=createWalk(P);P.float.set(0.5,0);
let homes=0,people=0,worst=0;const ids=new Set();
for(const I of P.isles){if(!I.stop)continue;const L=isleOf(I);assert.ok(L.homes.length>=1,I.stop.key+' has no home');
  // everywhere one can walk to from the ferry's landing, on squares of 0.35 m (on the great island about the hamlet only)
  const Q=0.35,from=(L.home?L.home.huts[0].door:L.landings[0].in),seen=new Set(),todo=[[Math.round(from[0]/Q),Math.round(from[1]/Q)]],key=(i,j)=>i*8192+j,far=L.home?52:I.r+5;seen.add(key(...todo[0]));
  while(todo.length){const [i,j]=todo.pop(),x=I.x+i*Q,z=I.z+j*Q;for(const [a,b] of [[1,0],[-1,0],[0,1],[0,-1]]){const k=key(i+a,j+b);if(seen.has(k)||Math.hypot((i+a)*Q-(L.home?.x??0),(j+b)*Q-(L.home?.z??0))>far)continue;if(walk.allowed(x+a*Q,z+b*Q,x,z,walk.ground(x,z))){seen.add(k);todo.push([i+a,j+b])}}}
  for(const h of L.homes){homes++;people+=h.members.length;assert.ok(h.members.length>=2&&h.members.length<=5);
    if(!L.home||L.home.huts.includes(h)){const c=Math.cos(h.yaw),s=Math.sin(h.yaw);let got=false;for(let u=-0.4;u<0.5;u+=0.2)for(let v=-0.6;v<0.4;v+=0.2)if(seen.has(key(Math.round((h.x+u*c+v*s)/Q),Math.round((h.z-u*s+v*c)/Q))))got=true;assert.ok(got,`${I.stop.key}: hut ${h.n} at ${h.x.toFixed(1)},${h.z.toFixed(1)} is not walked into`)}
    for(const m of h.members){ids.add(m.kin.id);const mine=L.spots.filter(s=>s.kin===m.kin);
      for(let hour=0;hour<7;hour++)assert.equal(mine.filter(s=>s.chance[hour]===1).length,1,`${m.kin.id} is in ${mine.filter(s=>s.chance[hour]).length} places at hour ${hour}`);
      assert.ok(mine.every(s=>s.seed===m.seed&&s.who===m.who),'looks the same everywhere')}
    assert.ok(h.members.some(m=>m.part==='child')&&h.members.some(m=>m.part!=='child'))}
  const beds=L.spots.filter(s=>s.act==='lie');for(const a of beds)for(const b of beds)if(a!==b)worst=Math.max(worst,0.4-Math.hypot(a.x-b.x,a.z-b.z));
  assert.equal(L.things.filter(t=>t.kind==='cover').length,beds.length)}
assert.ok(worst<=0,'two sleepers in one place');assert.equal(ids.size,people);
console.log(`ok  ${homes} homes, ${people} people, each in one place at every hour`);
layoutIsles(P);const book=cityBook(P),of=createPersonas(book),who=Object.values(book.people);
for(const id of ids){const p=book.people[id];assert.ok(p,id+' is not in the book');assert.ok(!/\d/.test(p.name),p.name);const q=of(id);assert.match(q.place,/floating farm island/);assert.ok(q.about.length&&q.story&&Object.values(q.everyday).every(l=>l.length),id)}
assert.ok(Object.values(book.at).filter(id=>ids.has(id)).length>=people*3);
{const fam=new Map();for(const id of ids){const k=id.split('.').slice(0,2).join('.'),n=book.people[id].name.split(' ').slice(1).join(' ');fam.set(k,(fam.get(k)||new Set()).add(n))}assert.ok([...fam.values()].every(s=>s.size===1),'a family has one name')}
assert.equal(new Set(who.map(p=>p.name)).size,who.length,'two people of one name');
console.log(`ok  ${ids.size} of the ${who.length} people in the book live on the islands`);
