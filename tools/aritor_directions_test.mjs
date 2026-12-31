// Asking the way in Aritor (docs/aritor.md "Asking the way"), headless, on the real plan: what a question asks for, the way through the streets
// and how it is told, who will not tell, and a street child who leads there for a coin.
//   node tools/aritor_directions_test.mjs
import assert from 'node:assert/strict';
import {buildPlan,planQueries} from '../src/aritor/plan.js';
import {layoutCivic} from '../src/aritor/civic/layout.js';
import {storeQueries,storePlan,storeToWorld} from '../src/aritor/stores.js';
import {createWays,villageWays} from '../src/aritor/ways.js';
import {cityBook} from '../src/aritor/people/book.js';
import {createPlaces,asksWay,asksGuide} from '../src/aritor/people/where.js';
import {createDirections,paces,wind} from '../src/aritor/people/directions.js';
import {createAsking} from '../src/aritor/people/asking.js';
import {gruff,voiceOf} from '../src/aritor/people/lines.js';
import {createSociety} from '../src/aritor/people/society.js';
import {price,halves,TOO_FAR} from '../src/aritor/people/guide.js';
import {createUrchins} from '../src/aritor/urchins.js';
import {mulberry32} from '../src/lib/rng.js';

const P=planQueries(await buildPlan(7));if(!P.storeAt)storeQueries(P);if(!P.civic)layoutCivic(P);
const run=it=>{let r;do r=it.next();while(!r.done);return r.value};
const places=createPlaces(P),ways=createWays(P),D=createDirections(P,{places,ways});
const door=s=>{const p=storePlan(s),[x,z]=storeToWorld(s,p.doorX,-p.hd-2);return {x,z}};

/* ---- what is asked for ---- */
{
  for(const [q,key] of [['Where is the nearest barber?','shop:barber'],['where can I get a haircut','shop:barber'],['Where is the bathroom?','restroom'],['where can i find a restroom','restroom'],['Which way to the bathhouse?','bathhouse'],
    ['Where is a temple?','temple'],['where is the temple of Kalon','temple:kalon'],["How do I get to Fraya's temple?",'temple:fraya'],['How do I get to the Salted Oar?','sign:t3'],['which way is the fish market','market:fish'],['where can I buy a sword?','market:arms'],
    ['I am looking for a healer','healer'],['Take me to the Barbitseum','barbitseum'],['Where is the College Quarter?','quarter:College Quarter'],['is there an inn nearby','inn'],['where is the Kalon School','kalonschool'],['Where is the harbor?','harbor']]){
    assert.ok(asksWay(q),q);assert.equal(places.find(q)?.key,key,q)}
  for(const q of ['Where do you live?','Where are you from?','How is the fish today?','What is a temple for?','I like bread.','Do you like the harbor?'])assert.ok(!asksWay(q),q);
  assert.equal(places.find('where is the dragon'),null,'nobody tells of what is hidden');assert.equal(places.find('where are the catacombs'),null);
  assert.ok(asksGuide('take me to the palace')&&!asksGuide('where is the palace'));
  // every row of the lists leads somewhere, and no page is longer than a number key reaches
  const seen=new Set(),walk=page=>{if(seen.has(page))return;seen.add(page);const L=places.menu(page);assert.ok(L.length>1&&L.length<=8,page+' '+L.length);for(const r of L)if(r.key[0]==='>')walk(r.key.slice(1));else assert.ok(places.want(r.key)?.sites.length,r.key)};walk('');
  assert.ok(seen.size>6);
}
/* ---- the way there is one that can be walked, and it is told right ---- */
{
  const R=mulberry32(5),keys=['shop:barber','restroom','tavern','temple','market:cloth','healer','shop:baker','guard','library','water','temple:kalon'];let told=0,way=0,longest=0;
  for(let i=0;i<44;i++){
    const s=P.stores[Math.floor(R()*P.stores.length)],me=door(s),a=R()*6.28,who={x:me.x+Math.sin(a)*1.5,z:me.z+Math.cos(a)*1.5},want=places.want(keys[i%keys.length]),f=run(D.find(want,me));
    assert.ok(f,'somewhere to send them: '+want.key);const r=D.tell(f,{who,me,rng:R,curt:i%9===8});told++;longest=Math.max(longest,r.text.length);
    assert.ok(r.text.length<420&&!/undefined|NaN|\{|  /.test(r.text),r.text);assert.ok(Number.isFinite(r.at.x+r.at.z));
    if(!f.way)continue;way++;
    const p=f.way.pts;let y=ways.walk.ground(p[0].x,p[0].z);
    for(let k=1;k<p.length;k++){const d=Math.hypot(p[k].x-p[k-1].x,p[k].z-p[k-1].z);if(d<0.01)continue;assert.ok(d<1.01,'a step at a time');const n=Math.ceil(d/0.5);let u=p[k-1].x,v=p[k-1].z;for(let i=1;i<=n;i++){const a=p[k-1].x+(p[k].x-p[k-1].x)*i/n,b=p[k-1].z+(p[k].z-p[k-1].z)*i/n;assert.ok(ways.walk.allowed(a,b,u,v,y),'the walker can go that way: '+want.key);y=ways.walk.ground(a,b,y);u=a;v=b}}
    if(!f.site.rough)assert.ok(Math.hypot(p.at(-1).x-f.site.x,p.at(-1).z-f.site.z)<0.6,'it ends at the door');
    // and it sets out the way that is said
    if(!f.out){const G=D.legs(p),g=G[0];if(p.length>30)assert.ok(new RegExp('\\b'+wind(g.dx,g.dz)+'\\b','i').test(r.text)||f.way.len<20,r.text)}
  }
  assert.ok(way>told*0.85,'most ways are known street by street: '+way+' of '+told);
  assert.equal(paces(80),'a hundred paces');assert.equal(wind(0,-1),'north');assert.equal(wind(1,0),'east');
  // standing in it, and next door to it
  const shop=P.stores.find(s=>s.trade==='barber');assert.match(D.tell(run(D.find(places.want('shop:barber'),{x:shop.x,z:shop.z})),{}).text,/standing in it|found it|This is it/);
  console.log('ways ok:',way,'of',told,'street by street, longest answer',longest);
}
/* ---- the village on the island sends people to its own doors ---- */
{
  const V=P.country.village,village=villageWays(P),D2=createDirections(P,{places,ways,village}),at={x:V.x+2,z:V.z-8},L=places.menu('',at);
  assert.deepEqual(L.map(r=>r.key),['villagecart','villageferry','>city','tavern','shop:general','shop:baker','shop:fish','>@7']);assert.deepEqual(places.menu('@7',at).map(r=>r.key),['shop:rope','water','>']);
  assert.ok(places.menu('city',at).length>3);assert.ok(!places.menu('').some(r=>r.key==='>city')&&!places.menu('shop').some(r=>r.key==='shop:general'),'the city has no general store to send you to');
  for(const s of P.country.stores){
    const key=s.kind==='tavern'?'tavern':'shop:'+s.trade,f=run(D2.find(places.want(key),at)),d=door(s);
    assert.ok(f.way&&f.len<400,key+' is a walk through the village');const e=f.way.pts.at(-1);assert.ok(Math.hypot(e.x-d.x,e.z-d.z)<3,key+' ends at its own door');
    assert.ok(!/undefined|NaN/.test(D2.tell(f,{who:{x:at.x+1,z:at.z},me:at,rng:()=>0.3}).text));
  }
  const far=run(D2.find(places.want('shop:barber'),at));assert.ok(far&&!/undefined|NaN/.test(D2.tell(far,{who:at,me:at,rng:()=>0.3}).text));
}
/* ---- who tells and who does not ---- */
{
  const book=cityBook(P),grown=Object.values(book.people).filter(p=>['keeper','stall','guard'].includes(p.kind)),short=grown.filter(gruff).length/grown.length;
  assert.ok(short>0.1&&short<0.25,'some are gruff: '+short);assert.ok(!Object.values(book.people).some(p=>gruff(p)&&(p.kind==='child'||voiceOf(p)==='tavern')));
  let ctx={score:0,level:0},feel=0;const A=createAsking({P,person:id=>({...book.people[id],id}),context:()=>ctx,feel:()=>feel,rng:mulberry32(3),places,ways});
  const of=f=>Object.keys(book.people).find(id=>f(book.people[id])),kind=of(p=>p.kind==='keeper'&&!gruff(p)),rude=of(p=>p.kind==='keeper'&&gruff(p)),guard=of(p=>p.kind==='guard'&&!gruff(p)),child=of(p=>p.kind==='child'),royal=of(p=>p.kind==='royal');
  assert.equal(A.wont(kind),'');assert.equal(A.wont(child),'');assert.equal(A.wont(rude),'gruff');assert.equal(A.wont(royal),'post');
  feel=1;assert.equal(A.wont(rude),'','a gruff one who has taken to somebody does tell');feel=-1;assert.equal(A.wont(kind),'cross');assert.equal(A.wont(child),'cross');feel=0;
  ctx={score:-30,level:0};assert.equal(A.wont(kind),'known');ctx={score:20,level:0};assert.equal(A.wont(rude),'');ctx={score:0,level:1};assert.equal(A.wont(guard),'known');assert.equal(A.wont(kind),'');
  ctx={score:0,level:0};for(const id of [kind,rude,guard,child,royal])for(const why of ['gruff','cross','known','post'])for(let i=0;i<8;i++)assert.ok(A.no(id,why).length>5);
}

/* ---- in the street: a townsperson, a gruff one, and a street child ---- */
const book=cityBook(P),clock={t:0};
// a life with only these in it, and the real street children
function world({gems=0,setil=9}={}){
  const V={says:[],setil,gems,deeds:[]},free=(x,z)=>!ways.walk.blocked(x,z,P.heightAt(x,z)),who=[],kids=new Set();
  const actor=o=>{const a={...o,clip:'stand',speed:0,y:0,remove(){kids.delete(a)}};kids.add(a);return a};
  const R=mulberry32(9),pack=P.stores.map(door).find(p=>free(p.x,p.z));
  V.start=pack;const urchins=createUrchins({P,actor,streets:{packs:[{x:pack.x,z:pack.z,r:4,n:3,seed:0.3}]},free,ground:(x,z)=>P.heightAt(x,z),ra:(a,b)=>a+(b-a)*R(),rand:R,R:60,inView:()=>false,goals:[],watch:()=>[],cap:5});
  V.shown=[];V.kids=kids;V.who=who;V.urchins=urchins;
  const life={urchins,personOf:null,attend:(id,x,z,s)=>urchins.attend(id,x,z,s),show:(id,x,z,s)=>{V.shown.push([id,x,z]);return true},glad:id=>urchins.glad(id),
    near:(x,z,r)=>[...who,...[...kids].map(a=>({id:a.id,kind:a.kind,x:a.x,y:P.heightAt(a.x,a.z),z:a.z,yaw:a.yaw,body:'k',person:a.person}))].filter(o=>Math.hypot(o.x-x,o.z-z)<=r)};
  V.S=createSociety({P,life,book,rng:mulberry32(4),say:t=>V.says.push(t),pay:n=>V.setil>=n&&(V.setil-=n,true),purse:()=>V.gems,takeGems:n=>V.gems>=n&&(V.gems-=n,true),name:()=>'Zed',now:()=>clock.t,talks:V.talks,saveTalks:v=>V.talks=v,date:()=>'the 3rd of Ada'});
  const deed=V.S.rep.deed;V.S.rep.deed=d=>{V.deeds.push(d);return deed(d)};
  V.me={x:0,y:0,z:0,fx:0,fz:-1};
  V.step=(n=1,o={},dt=1/30)=>{for(let i=0;i<n;i++){const m={...V.me,y:P.heightAt(V.me.x,V.me.z),press:false,...(i?{}:o)};clock.t+=dt*1000;urchins.update(dt,m,{});V.S.update(dt,m,{hour:0,quiet:true})}};
  V.face=o=>{const l=Math.hypot(o.x-V.me.x,o.z-V.me.z)||1;V.me.fx=(o.x-V.me.x)/l;V.me.fz=(o.z-V.me.z)/l};
  V.pick=key=>{const L=V.S.list,i=L.rows().findIndex(r=>typeof key==='string'?r.key===key||r.kind===key:key.test(r.label));assert.ok(i>=0,'no row '+key+': '+L.rows().map(r=>r.key||r.label));L.choose(i)};
  V.wait=()=>{for(let i=0;i<4000&&V.S.asking.busy;i++)V.step()};
  return V;
}
{
  const V=world(),plain=Object.entries(book.people).find(([,p])=>p.kind==='keeper'&&!gruff(p)&&voiceOf(p)==='plain'),short=Object.entries(book.people).find(([,p])=>p.kind==='keeper'&&gruff(p)&&voiceOf(p)==='plain');
  V.me={x:V.start.x,z:V.start.z,y:0,fx:0,fz:-1};
  const stand=(id)=>{V.who.length=0;const o={id:'atX',person:id,kind:'keeper',x:V.me.x+1.5,z:V.me.z,yaw:0};V.who.push(o);V.S.list.close();V.face(o);V.step();V.step(2,{press:true});assert.equal(V.S.list.id,id);return o};
  stand(plain[0]);V.pick('way');assert.ok(V.S.list.rows().some(r=>r.label==='A barber'));assert.equal(V.S.list.rows().at(-1).label,'Never mind');
  V.pick('back');assert.ok(V.S.list.rows().some(r=>r.kind==='bye'),'back to the list');
  // the back button, held a while: out of the list within the list, and no farther
  V.pick('way');V.me.back=true;V.step(6);assert.ok(V.S.list.id&&!V.S.list.inMenu);V.me.back=false;V.step();V.pick('way');V.pick('way>temple');assert.ok(V.S.list.rows().some(r=>/Kalon/.test(r.label)));V.pick('back');V.pick('way');V.pick('way:shop:barber');V.wait();
  assert.match(V.S.list.line,/paces|right|left/);assert.equal(V.shown.length,1,'they point');
  // and the journal has it: the way for looking up, and the talk with their hello before it
  {const t=V.talks.talks.at(-1),w=V.talks.ways.at(-1),me=book.people[plain[0]];assert.equal(V.talks.talks.length,1);assert.equal(V.talks.ways.length,1);assert.equal(t.name,me.name);assert.deepEqual(t.lines.map(l=>l.w),['them','me','them']);assert.equal(t.lines[1].t,'Where can I find a barber?');
    assert.match(w.to,/barber/);assert.ok(!/\(/.test(w.to));assert.match(w.text,/paces|right|left/);assert.equal(w.name,me.name);assert.match(w.where,/^the /);assert.equal(w.when,'the 3rd of Ada')}
  assert.ok(V.S.list.rows().some(r=>r.kind==='bye'));
  // walking off: the words stay with the player
  V.says.length=0;V.me.x-=6;V.step(2);assert.equal(V.S.list.id,'');assert.ok(V.says.some(s=>/paces|right|left/.test(s)),'said once more as they set off');assert.ok(V.says.some(s=>s.endsWith(' (Added to your journal.)')));V.me.x+=6;
  // typed, and nothing the city knows is left to ordinary talk
  stand(plain[0]);V.S.chat.ask({...V.who[0]},V.me,'Excuse me, where is the nearest restroom?');V.wait();V.step(2);V.wait();assert.match(V.S.list.line,/restroom|paces|left|right/i);
  assert.ok(V.talks.talks.at(-1).lines.some(l=>l.w==='me'&&l.t==='Excuse me, where is the nearest restroom?'));assert.match(V.talks.ways.at(-1).to,/restroom/);const known=V.talks.ways.length;
  // a gruff one will not, until spoken to kindly
  stand(short[0]);V.pick('way');V.pick('way:tavern');V.wait();assert.ok(!/paces/.test(V.S.list.line)&&V.S.list.line.length>5,V.S.list.line);
  assert.equal(V.talks.ways.length,known,'a refusal is no way anywhere');assert.equal(V.talks.talks.at(-1).name,book.people[short[0]].name);assert.equal(V.talks.talks.at(-1).lines.at(-1).w,'them');
  V.S.chat.memory(short[0]).feel=2;V.pick('way');V.pick('way:tavern');V.wait();assert.match(V.S.list.line,/paces|standing|here|there/i);
  // somebody the player was rude to
  V.S.chat.memory(plain[0]).feel=-1;stand(plain[0]);V.pick('way');V.pick('way:tavern');V.wait();assert.ok(!/paces/.test(V.S.list.line),V.S.list.line);
  V.S.dispose();
}
/* ---- led there ---- */
assert.deepEqual([price(100),price(500),price(1000),price(TOO_FAR+1)],[2,3,5,0]);assert.deepEqual(halves(5),[2,3]);
const lead=(V,want)=>{
  V.me={x:V.start.x,z:V.start.z,y:0,fx:0,fz:-1};V.step(3);
  const k=[...V.kids][0],near=V.S.list;
  for(let i=0;i<30&&near.id==='';i++){V.me.x=k.x+1.2;V.me.z=k.z;V.face(k);V.step(1,{press:true})}
  const id=near.id;assert.ok(id,'a street child can be talked to');assert.equal(book.people[id].role,'one of the street children');
  V.pick('hire');if(!V.S.list.rows().some(r=>r.key==='hire:'+want))V.pick(want==='water'?'hire>more':'hire>shop');V.pick('hire:'+want);V.wait();assert.match(near.line,/setil now, and .* setil when we are there/,near.line);
  V.pick('deal');return id;
};
// the player keeps up behind the child
const follow=(V,most=9000)=>{const G=V.S.guide;let far=0;for(let i=0;i<most&&G.on&&!G.owed;i++){const a=[...V.kids].find(a=>a.id===G.id),d=Math.hypot(a.x-V.me.x,a.z-V.me.z);far=Math.max(far,d);if(d>3){const v=Math.min(4/30,d-3);V.me.x+=(a.x-V.me.x)/d*v;V.me.z+=(a.z-V.me.z)/d*v}V.face(a);V.step()}return far};
const want=(()=>{const V=world();const near=['shop:baker','shop:barber','tavern','shop:smith','restroom','water'].find(k=>{const f=run(D.find(places.want(k),V.start));return f?.way&&f.len>60&&f.len<500});V.S.dispose();return near})();assert.ok(want);
{
  const V=world({setil:9});lead(V,want);const before=V.kids.size;assert.equal(V.setil,8,'half first');assert.ok(V.S.guide.on);assert.equal(V.S.list.id,'');
  const far=follow(V);assert.ok(V.S.guide.owed>0,'they got there: '+V.says.slice(-3));assert.ok(far<20,'never out of sight: '+far);
  const s=run(D.find(places.want(want),V.start)).site,a=[...V.kids].find(a=>a.id===V.S.guide.id);assert.ok(Math.hypot(a.x-s.x,a.z-s.z)<(s.rough?50:3),'at the door');
  const owed=V.S.guide.owed;V.me.x=a.x+1.2;V.me.z=a.z;V.face(a);V.step(8);assert.match(V.S.offer,/^pay .* setil\)$/);V.step(1,{press:true});assert.equal(V.setil,8-owed);assert.ok(!V.S.guide.on);assert.ok(!V.deeds.some(d=>d.kind==='lie'));
  V.step(700);assert.ok(V.kids.size<before,'the child runs off home');V.S.dispose();
}
{
  // walked away from without paying: it is shouted about, and it counts
  const V=world({setil:9});const id=lead(V,want);follow(V);V.says.length=0;V.me.x+=40;V.step(3);assert.ok(!V.S.guide.on);assert.ok(V.deeds.some(d=>d.kind==='lie'&&d.to===id),'word gets about');assert.ok(V.says.some(s=>/cheat|pay|owe/i.test(s)));V.S.dispose();
}
{
  // not enough for the first half; and sent home on the way
  const V=world({setil:0});lead(V,want);assert.ok(!V.S.guide.on);assert.match(V.S.list.line,/coin first/);V.S.dispose();
  const W=world({setil:9});lead(W,want);W.step(60);W.S.guide.dismiss();assert.ok(!W.S.guide.on);W.step(5);assert.ok(!W.deeds.some(d=>d.kind==='lie'));W.S.dispose();
  // gone another way: the child gives up, and nobody was cheated
  const U=world({setil:9});lead(U,want);U.me.x+=200;U.step(1200);assert.ok(!U.S.guide.on);assert.ok(!U.deeds.some(d=>d.kind==='lie'));U.S.dispose();
}
console.log('aritor directions ok');
