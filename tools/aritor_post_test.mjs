// The Dragon Post (docs/aritor.md "Dragon Post"), headless, on the real plan: the seven offices and their aeries, the post dragons as a function
// of the city's clock, smooth and never through a roof, one to a perch, at home by night and in the dark hour; asking the way; the map.
//   node tools/aritor_post_test.mjs
import assert from 'node:assert/strict';
import {buildPlan,planQueries} from '../src/aritor/plan.js';
import {storeQueries} from '../src/aritor/stores.js';
import {layoutCivic} from '../src/aritor/civic/layout.js';
import {createWalk} from '../src/aritor/walk.js';
import {createAir} from '../src/aritor/air.js';
import {createWays} from '../src/aritor/ways.js';
import {createPlaces,asksWay} from '../src/aritor/people/where.js';
import {createDirections} from '../src/aritor/people/directions.js';
import {places as mapPlaces,others,hush} from '../src/journal/maps/aritor-facts.js';
import {layoutPosts,mailAt,heights,FLY} from '../src/aritor/post/routes.js';
import {createPost} from '../src/aritor/post/post.js';
import {skyState,eclipseOn,eclipseDay} from '../src/aritor/hours.js';
import {DAY_MINUTES,SEED} from '../src/aritor/config.js';

const DAY=DAY_MINUTES*60,run=it=>{let r;do r=it.next();while(!r.done);return r.value};
const P=planQueries(await buildPlan(SEED));if(!P.storeAt)storeQueries(P);layoutCivic(P);
const O=layoutPosts(P);

/* ---- seven offices with their aeries ---- */
const IDS=['post-square','post-harbor','post-gate','post-college','post-noble','post-south','post-arena'];
assert.deepEqual(O.map(o=>o.id).sort(),IDS.slice().sort(),'seven offices');assert.equal(P.post,O);
for(const o of O){
  const main=o.id==='post-square';
  assert.ok(o.perches.length>=(main?8:4),o.id+': perches');assert.ok(o.ledges.length>=(main?3:2),o.id+': ledges');assert.equal(o.n,main?4:2,o.id+': dragons');
  assert.ok(o.perches.length-o.n>=2,o.id+': room for visitors');assert.match(o.name,/Dragon Post$/);
  for(const q of [...o.perches,...o.ledges])assert.ok([q.x,q.y,q.z,q.yaw].every(Number.isFinite)&&Math.hypot(q.x-o.x,q.z-o.z)<20&&q.y>o.y+2,o.id+': a perch or ledge astray');
  assert.ok(P.places.some(p=>p.id==='civic'&&p.site===o.id),o.id+': not on the plan');
}
assert.equal(O.dragons.length,16);

/* ---- the clock alone: the same dragon in the same place, asked in any order ---- */
const d0=Math.floor(skyState(0).t),ecl=eclipseDay(skyState(0).t);assert.ok(eclipseOn(ecl),'an eclipse day to try');
{
  const Q=layoutPosts({...P,civic:P.civic}),times=Array.from({length:60},(_,i)=>d0+i*0.0471);
  const A=times.map(t=>O.dragons.map((g,k)=>({...mailAt(O,k,t),of:0})));
  for(let i=times.length-1;i>=0;i--)for(let k=Q.dragons.length-1;k>=0;k--){const a=A[i][k],b=mailAt(Q,k,times[i]);for(const f of ['x','y','z','yaw','rise','bank','f','clip','state'])assert.equal(b[f],a[f],`dragon ${k} at ${times[i]}: ${f}`)}
  P.post=O;
}

/* ---- a day in steps of a tenth of a second: smooth, one to a perch and to a ledge, at home by night and in the dark ---- */
let flights=0,visits=0;const flew=new Set();
const wrap=a=>Math.atan2(Math.sin(a),Math.cos(a));
for(const day of [d0,d0+1,ecl]){
  const dark=eclipseOn(day),last=[],STEP=0.1;let most=0,turn=0,tilt=0;
  for(let i=0;i<=DAY/STEP;i++){
    const u=i*STEP,t=day+u/DAY,frac=u/DAY,taken=new Map(),out=[];
    const still=frac<FLY.from-0.001||frac>FLY.till+0.001||dark&&t>=dark.from&&t<=dark.to;
    for(let k=0;k<O.dragons.length;k++){
      const q={...mailAt(O,k,t)},p=last[k];last[k]=q;
      if(still)assert.ok(q.state==='perch'&&q.office===O.dragons[k].office,`dragon ${k} abroad at ${frac.toFixed(3)} of day ${day}: ${q.state}`);
      if(p){const v=Math.hypot(q.x-p.x,q.y-p.y,q.z-p.z)/STEP;if(v>most)most=v;
        turn=Math.max(turn,Math.abs(wrap(q.yaw-p.yaw)));tilt=Math.max(tilt,Math.abs(q.rise-p.rise),Math.abs(q.bank-p.bank));
        if(q.state==='fly'&&p.state!=='fly')flights++,flew.add(k);
        if(q.state==='perch'&&p.state!=='perch'&&q.office!==O.dragons[k].office)visits++}
      for(const key of [q.state==='perch'?'p'+q.office+'.'+q.perch:null,q.state==='ledge'?'l'+q.office+'.'+q.ledge:null])if(key){assert.ok(!taken.has(key),`two dragons on ${key} at ${t}: ${taken.get(key)} and ${k}`);taken.set(key,k)}
    }
  }
  console.log(`day ${day}: at most ${most.toFixed(1)} m/s, ${(turn*180/Math.PI).toFixed(1)} deg of turn and ${tilt.toFixed(3)} of tilt a tenth of a second`);
  assert.ok(most<28,'too fast, or a jump: '+most);assert.ok(turn<0.4,'its head snaps round: '+turn);assert.ok(tilt<0.2,'it jerks: '+tilt);
}
console.log(flights,'flights,',visits,'arrivals as a guest,',flew.size,'dragons flew');
assert.equal(flew.size,O.dragons.length,'every dragon gets out');assert.ok(flights>=60&&visits>=30);

/* ---- over the roofs, every way there is ---- */
{
  const air=createAir(P,createWalk(P));run(air.prepare());let n=0,low=1e9,where='';
  // the aeries stand over the roofs: each deck above everything within 25 m of the office (and the main one the tallest), but not out of all measure
  const decks=O.map(o=>{const b=P.civic.find(c=>c.id===o.id),deck=Math.max(...b.def.rooms.filter(r=>r.air).map(r=>r.y||0));let top=-1e9;
    for(let x=-25;x<=25;x+=0.7)for(let z=-25;z<=25;z+=0.7){if(Math.hypot(x,z)>25||Math.abs(x)<b.w/2+0.3&&Math.abs(z)<b.d/2+0.3)continue;top=Math.max(top,air.floor(...b.world(x,z))-b.F)}
    assert.ok(deck>top+1.5,`${o.id}: the deck at ${deck} m, a neighbor's roof at ${top.toFixed(1)}`);assert.ok(deck<26,o.id+': too tall');return {id:o.id,deck,top}});
  console.log('decks over neighbors:',decks.map(d=>`${d.id.slice(5)} ${d.deck.toFixed(1)}/${d.top.toFixed(1)}`).join(', '));
  assert.equal(decks.reduce((a,d)=>d.deck>a.deck?d:a).id,'post-square');
  for(const [a,A] of O.entries())for(const [b,B] of O.entries())if(a!==b)for(let i=0;i<A.ledges.length;i++)for(let j=0;j<B.ledges.length;j++){
    const F=O.flight(a,i,b,j),ys=heights(O,F);n++;
    for(let k=0;k<ys.length;k++){const s=F.ss[k];if(s<22||s>F.len-22)continue;
      for(const q of O){const d=Math.hypot(q.mid.x-F.xs[k],q.mid.z-F.zs[k]);assert.ok(d>6||ys[k]>q.tip,`into the tower of ${q.id}, from ${A.id} ledge ${i} to ${B.id} ledge ${j}`)}
      const c=ys[k]-air.floor(F.xs[k],F.zs[k]);if(c<low){low=c;where=`${A.id} ledge ${i} to ${B.id} ledge ${j} at ${s|0} of ${F.len|0} m (${F.xs[k]|0},${F.zs[k]|0})`}}
  }
  console.log(n,'routes, the least clearance',low.toFixed(1),'m',where);assert.ok(low>1,'through a roof: '+where);
  // by the ledges that are used, over the neighbors (the post's own tower apart): a brush at most
  let near=9,at='';
  for(const [a,A] of O.entries())for(const [b,B] of O.entries())if(a!==b)for(const i of new Set(A.by))for(const j of new Set(B.by)){
    const F=O.flight(a,i,b,j),ys=heights(O,F);
    for(let k=0;k<ys.length;k++){const s=F.ss[k];if(s>22&&s<F.len-22)continue;const X=s<=22?A:B,h=P.civic.find(c=>c.id===X.id),[lx,lz]=h.local(F.xs[k],F.zs[k]);if(Math.abs(lx)<h.w/2+0.5&&Math.abs(lz)<h.d/2+0.5)continue;
      const c=ys[k]-air.floor(F.xs[k],F.zs[k]);if(c<near){near=c;at=X.id}}}
  console.log('by the ledges, the least clearance',near.toFixed(1),'m',at);assert.ok(near>-0.5,'a neighbor in the way at '+at);
}

/* ---- drawn as the animals' guests, those within sight only ---- */
{
  const fauna={guests:new Set(),calls:[],asked:[],ask(k){this.asked.push(k)}},post=createPost({P,fauna}),me={x:O[0].x,y:O[0].y,z:O[0].z};
  run(post.warm());assert.equal(P.post,post.offices);
  let most=0;const heard=new Set();
  for(let i=0;i<DAY*10;i++){post.update(0.1,d0+i/10/DAY,me);most=Math.max(most,fauna.guests.size);for(const c of fauna.calls)heard.add(c.name);fauna.calls.length=0;
    if(i%500===0)for(const a of fauna.guests){assert.equal(a.kind,'dragon');assert.ok(a.on&&Math.hypot(a.x-me.x,a.z-me.z)<471&&[a.y,a.yaw,a.rise,a.gait.f].every(Number.isFinite))}}
  console.log('round the square: at most',most,'post dragons about, heard',[...heard].join(' '));
  assert.ok(most>=4&&most<=16&&fauna.asked.includes('dragon'));assert.deepEqual([...heard].sort(),['aritorDragon','aritorDragonWing']);
  post.update(0.1,d0+0.9,{x:1e5,y:0,z:1e5});assert.equal(fauna.guests.size,0,'out of sight, out of the guests');
  post.update(0.1,d0+0.9,me);post.dispose();assert.equal(fauna.guests.size,0);
}

/* ---- asking the way, and the map ---- */
{
  const places=createPlaces(P),D=createDirections(P,{places,ways:createWays(P)});
  for(const q of ['Where is the post office?','where can I send a letter','Where do I post mail?','how do I get to the dragon post','is there an aerie nearby','I need a scribe']){assert.ok(asksWay(q)||/send|need/.test(q),q);assert.equal(places.find(q)?.key,'post',q)}
  assert.equal(places.find('where is the guard post')?.key,'guard');assert.equal(places.find('where is the dragon'),null,'the metal dragon stays hidden');
  const want=places.want('post');assert.equal(want.sites.length,7);
  const me={x:O[0].x+80,z:O[0].z+60},f=run(D.find(want,me)),r=D.tell(f,{who:{x:me.x+1,z:me.z},me,rng:()=>0.3});assert.ok(r.text&&!/undefined|NaN|\{/.test(r.text),r.text);console.log('told:',r.text);
  const known=mapPlaces(P).map(p=>p.name);for(const o of O)assert.ok(known.includes(o.name),'not on the map: '+o.name);
  assert.ok(others(P).every(o=>!/dragon/i.test(o.name)||/Dragon Post$/.test(o.name)),'only the post says dragon');
  for(const p of [{id:'dragon'},{id:'civic',site:'x',name:'Dragon Post'},{id:'civic',site:'post-square',name:'Dragon Post',note:'by the dragon clearing'},{id:'clearing',name:'Dragon Clearing'}])assert.ok(hush(p),'should be hidden: '+JSON.stringify(p));
}
console.log('aritor_post_test ok');
