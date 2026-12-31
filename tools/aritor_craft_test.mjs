// Making things in Aritor (docs/aritor-craft.md), headless: that every order comes to an honest made thing, that its price and its odds are what the screen
// says, that nobody gets rich at a bench or learns for ever from one easy thing, what is taken and given back, and that every shop with a bench has one that
// can be walked up to in the real plan.   node tools/aritor_craft_test.mjs [--tables]
import assert from 'node:assert/strict';
import {CRAFTS,CRAFT_IDS,BENCHES,HALLS,SOURCE,MELTS,XP,RANK_FOR,FEE,shapes,stuffsFor,aims,billOf,dcOf,rankNeeded,valid,plainer,judge,chances,xpFor,finest,suppliesOf,measures,bandFor,SWEEP,STROKES} from '../src/aritor/craft/recipes.js';
import {createCraft,benchAt,thing,WANTS} from '../src/aritor/craft/craft.js';
import {FORMS,STUFF,MARKS,ORIGINS,OWN,RARITIES} from '../src/aritor/items/parts.js';
import {craftOne,wants,madeOf,read,roll,doing,sellPrice,NAME_MAX,ABOUT_MAX} from '../src/aritor/items/make.js';
import {GOODS,goodsFor} from '../src/aritor/trade/goods.js';
import {createMarket} from '../src/aritor/trade/market.js';
import {createAccount,CAPACITY} from '../src/aritor/trade/account.js';
import {createSkills,cleanSkills,SKILLS,MAX_RANK,xpAt} from '../src/aritor/skills.js';
import {createVisitBag} from '../src/aritor/bag/visit.js';
import {gearTags,kindOf,OTHER} from '../src/aritor/bag/tags.js';
import {ICONS} from '../src/aritor/bag/icons.js';
import {fair} from '../src/aritor/jobs/made.js';
import {cleanItem,itemOf} from '../src/market-library.js';
import {statMod} from '../src/bazaar-rules.js';
import {ACTIONS} from '../src/input.js';
import {mulberry32} from '../src/lib/rng.js';

const tables=process.argv.includes('--tables'),BRITISH=/colour|armour|harbour|\bgrey|favour|jewell|travell|centre|metre/i,clone=v=>JSON.parse(JSON.stringify(v));
/* ---- the crafts ---- */
for(const c of CRAFT_IDS){
  assert.ok(SKILLS[c]?.craft&&SKILLS[c].ranks.length===MAX_RANK+1,c+' is a skill');assert.ok(shapes(c).length>=9,c+' makes '+shapes(c).length);assert.ok(['STR','DEX','CON','INT','CHA'].includes(CRAFTS[c].stat));
  assert.ok(Object.values(BENCHES).some(b=>b.crafts.includes(c)),c+' has a bench');
  // a beginner has something to do, and every rank of a craft that opens finer things has some to make
  assert.ok(shapes(c).some(f=>stuffsFor(c,f).some(s=>rankNeeded({stuff:s,rarity:0})===0&&aims(f,s).includes(0))),c+' can be begun');
  for(const id of suppliesOf(c))assert.ok(GOODS[id],id);
}
// Ari's metals (../src/aritor/items/parts.js): one row a metal, and nothing that one was good for before it had something of its own to do is lost
for(const c of CRAFT_IDS)for(const f of shapes(c)){const l=stuffsFor(c,f),names=l.map(k=>STUFF[k].n);assert.equal(new Set(names).size,names.length,c+' '+f+': '+names);assert.ok(!l.some(k=>STUFF[k].kept))}
for(const k in STUFF)if(STUFF[k].kept)for(const f in FORMS)for(const r of aims(f,k))assert.ok(aims(f,STUFF[k].kept).includes(r)&&madeOf(craftOne(()=>0.5,{form:f,stuff:STUFF[k].kept,rarity:r})),f+' of '+STUFF[k].n+' at '+r);
assert.deepEqual(madeOf(craftOne(mulberry32(2),{form:'wh',stuff:'tt',rarity:2})).weaponData.damageDice,[{count:1,sides:8},{count:1,sides:4}],'trostium hits harder off one\'s own anvil too');
for(const k in SOURCE){assert.ok(STUFF[k],k+' is a stuff');assert.ok(GOODS[SOURCE[k].good],k+' is made of a good');assert.ok(CRAFT_IDS.some(c=>shapes(c).some(f=>stuffsFor(c,f).includes(k))),k+' is used')}
for(const m of Object.values(MELTS))for(const n of [{good:m.good},...m.needs])assert.ok(GOODS[n.good]);
// Ari's own metals and the plain ones, all of them for sale somewhere
for(const g of ['iron','copper','firesteel','faddras','tonac','trostium','tomatite','silver','wiverlump','frolt'])assert.ok(GOODS[g].trades.length&&goodsFor(GOODS[g].trades[0]).includes(g),g);
for(const m of Object.values(MARKS)){const w=m.fx.join(':');if(m.tag!=='blessed'){assert.ok(OWN[w]?.length,'something to say of '+w);assert.ok(WANTS[w],w+' has a name')}}
for(const l of Object.values(OWN).flat()){assert.ok(l.length<90&&!BRITISH.test(l)&&fair(l)&&!/[“”‘’"\d]/.test(l),l)}
assert.equal(new Set(Object.values(WANTS)).size,Object.keys(WANTS).length);

/* ---- every order there is ---- */
let orders=0;const R=mulberry32(5);
for(const craft of CRAFT_IDS)for(const form of shapes(craft))for(const stuff of stuffsFor(craft,form))for(const rarity of aims(form,stuff))for(const want of ['',...wants(form,stuff,rarity)]){
  const q={craft,form,stuff,rarity,want};orders++;assert.ok(valid(q));
  const id=craftOne(R,q),it=madeOf(id),p=read(id);assert.ok(it&&p,JSON.stringify(q));
  assert.equal(it.rarity,RARITIES[rarity]);assert.ok(p.form===form&&(p.stuff===stuff||STUFF[p.stuff].kept===stuff)&&p.state==='h'&&p.o.own);if(want)assert.ok(p.marks.some(([k])=>doing(k)===want),id+' is good at '+want);
  assert.ok(p.marks.every(([k])=>MARKS[k].tag!=='blessed'),'no blessing without a priest');
  assert.ok(it.name.length<=NAME_MAX&&it.description.length<=ABOUT_MAX&&it.description.length>20,it.name+': '+it.description);assert.ok(!/undefined|NaN|Aritor-made|  /.test(it.name+it.description),it.name+': '+it.description);
  assert.ok(it.tags.includes('own work')&&it.tags.length<=5&&kindOf(gearTags(it))!==OTHER&&ICONS.includes(it.kind));assert.ok(cleanItem(it)&&itemOf(id)===it);
  const b=billOf(q);assert.ok(b.fee>=FEE[rarity]&&b.needs.length===1&&b.needs[0].n>=1&&b.needs[0].n<=6);
  assert.ok(thing(form,stuff).length<40);
}
assert.ok(orders>4000,orders+' orders');
// nobody else's things are the crawler's own work, and an id cannot be made to say so
for(let i=0;i<3000;i++){const p=read(roll(R,{rarity:i%5}));assert.ok(p.state!=='h'&&!p.o.own)}
{const id=roll(R,{rarity:2,trade:'arms'});assert.equal(madeOf(id.replace(/([0-4])[nud]([a-z]{2}-)/,'$1h$2')),null);const own=craftOne(R,{form:'sw',stuff:'ir',rarity:2,want:'hit'});assert.equal(madeOf(own.replace(/2h/,'2n')),null);assert.equal(madeOf(own.replace(/hme-/,'hat-')),null)}
for(const bad of [null,{},{craft:'x'},{craft:'smithing',form:'sw',stuff:'bh',rarity:0},{craft:'smithing',form:'sw',stuff:'fs',rarity:0},{craft:'smithing',form:'sw',stuff:'ir',rarity:1.5},{craft:'tailoring',form:'sw',stuff:'ir',rarity:0},{craft:'smithing',form:'__proto__',stuff:'ir',rarity:0}])assert.equal(valid(bad),false,JSON.stringify(bad));

/* ---- the odds, and what they are said to be ---- */
{
  const q={craft:'smithing',form:'sw',stuff:'ir',rarity:2};
  for(const bonus of [0,3,8,14]){const c=chances(q,bonus);assert.ok(Math.abs(c.asked+c.plainer+c.spoiled-1)<1e-9);let a=0;for(let r=1;r<=20;r++)if(judge(r,bonus,q).rarity>=2)a++;assert.equal(a/20,c.asked)}
  assert.equal(judge(1,99,q).rarity,-1,'a one is always spoiled');assert.equal(judge(20,-9,q).rarity,3,'a twenty is better than was meant');assert.equal(judge(20,0,{...q,rarity:4}).rarity,4);
  assert.equal(judge(dcOf(q)-3-4,3,q).rarity,1,'a near miss is a plainer thing');assert.equal(judge(dcOf(q)-3-6,3,q).rarity,-1);
  assert.equal(plainer({form:'sw',stuff:'fs',rarity:2}),-1,'there is no plain firesteel');assert.equal(plainer({form:'mu',stuff:'ir',rarity:3}),2);
  assert.ok(chances({...q,rarity:0},0).asked>=0.7,'a beginner mostly manages a plain thing');
  for(let r=0;r<=5;r++)for(let g=0;g<5;g++)assert.ok(bandFor(r,g)>=0.12&&bandFor(r,g)<0.34&&SWEEP[g]>0.8);
  assert.ok(bandFor(5,2)>bandFor(0,2));assert.deepEqual([0,1,2,3,4,5].map(finest),[0,1,2,2,3,4]);assert.equal(RANK_FOR[4],MAX_RANK);
}

/* ---- money: a learner pays for the lesson, and a master does not live off it ---- */
{
  const rows=[],mean=new Map(),worth=(form,stuff,r)=>{const k=form+stuff+r;if(!mean.has(k)){const l=Array.from({length:6},()=>craftOne(R,{form,stuff,rarity:r})).filter(Boolean).map(id=>sellPrice(madeOf(id)));mean.set(k,l.length?l.reduce((a,b)=>a+b,0)/l.length:0)}return mean.get(k)};
  for(let rank=0;rank<=5;rank++)for(const craft of CRAFT_IDS)for(const form of shapes(craft))for(const stuff of stuffsFor(craft,form))for(const rarity of aims(form,stuff)){
    const q={craft,form,stuff,rarity};if(rankNeeded(q)>rank)continue;const b=billOf(q),good=GOODS[b.needs[0].good].base,cost=b.fee+good*b.needs[0].n;let ev=0;
    // (three good strokes every time, and three points of the stat)
    for(let r=1;r<=20;r++){const j=judge(r,rank+3+STROKES,q);ev+=(j.rarity>=0?worth(form,stuff,j.rarity):Math.floor(b.needs[0].n/2)*good*0.7)/20}
    rows.push({rank,name:RARITIES[rarity]+' '+thing(form,stuff),x:ev/cost});
  }
  const best=r=>rows.filter(q=>q.rank===r).sort((a,b)=>b.x-a.x)[0];if(tables)for(let r=0;r<6;r++)console.log('rank',r,rows.filter(q=>q.rank===r).sort((a,b)=>b.x-a.x).slice(0,4).map(q=>q.name+' '+q.x.toFixed(2)).join(', '));
  for(let r=0;r<=3;r++)assert.ok(best(r).x<1,'rank '+r+' does not pay: '+best(r).name+' '+best(r).x.toFixed(2));assert.ok(best(5).x>1&&best(5).x<1.35,'a master earns a little: '+best(5).name+' '+best(5).x.toFixed(2));
}

/* ---- a visit ---- */
const HALL={id:'smithsguild',yaw:0,def:{name:'Smithing Guild'},local:(x,z)=>[x,z],items:[{k:'anvil',x:0,z:1,w:0.6,d:0.4}]},AT={x:0,y:0,z:0.2,fx:0,fz:1};
const market=createMarket({salt:3,events:false});
const visit=({setil=0,lots=[],xp={},data={},standing=()=>1,willTrade=()=>true,rng=mulberry32(4)}={})=>{
  const s=clone(data),said=[],told=[],account=createAccount({saved:{v:1,setil,visits:1,lots,mark:{},seen:{},regions:{},tried:{},world:null},market,day:4000,willTrade});
  const trade={account,standing,keeper:()=>null,title:t=>t,changed:()=>{s.aritorTrade=account.data()}},skills=createSkills({saved:{v:1,xp},save:v=>{s.ariSkills=clone(v)}});
  const bag=createVisitBag({trade,load:(k,d=null)=>k in s?clone(s[k]):d,save:(k,v)=>{s[k]=clone(v)},me:()=>({x:0,y:0,z:0}),rng:mulberry32(6)});
  const craft=createCraft({P:{storeAt:()=>null,civicAt:()=>HALL,districtAt:()=>'smith'},trade,bag,skills,say:t=>said.push(t),tell:a=>told.push(a),rng});
  craft.update(1,{...AT,press:false});return {s,said,told,account,skills,bag,craft};
};
{
  const v=visit({setil:500,lots:[['iron',1,0,26]]});assert.ok(v.craft.aimed&&/work at the forge/.test(v.craft.label)&&!v.craft.used&&!v.craft.ask());
  v.craft.update(0.1,{...AT,press:true});assert.ok(v.craft.used&&v.craft.ask()&&!v.craft.ask(),'one press, one screen');v.craft.update(0.1,{...AT,press:true},{busy:true});assert.ok(!v.craft.used);
  v.craft.update(1,{...AT,fz:-1});assert.ok(!v.craft.aimed,'with one\'s back to it');v.craft.update(1,{...AT,z:-3});assert.ok(!v.craft.aimed);v.craft.update(1,AT,{aloft:true});assert.ok(!v.craft.aimed);v.craft.update(1,AT);
  // two measures: one carried, one bought
  const q=v.craft.mend({craft:'smithing',form:'ax',stuff:'ir',rarity:0}),w=v.craft.view(q);assert.deepEqual([measures('ax'),w.needs[0].n,w.needs[0].have,w.needs[0].short],[2,2,1,1]);assert.equal(w.total,w.fee+v.account.quote('iron','smith').buy);
  const had=v.account.setil,b=v.craft.begin(q);assert.ok(b.ok);assert.equal(had-v.account.setil,w.total,'it costs what it says');assert.equal(v.account.count('iron'),0);assert.equal(v.craft.working.act,'hammer');assert.deepEqual(v.told,['hammer']);
  const o=v.craft.finish(b.job,3);assert.equal(v.craft.working,null);assert.equal(v.told.at(-1),'');assert.ok(o.id&&v.bag.rows().some(r=>r.id===o.id));assert.equal(o.total,o.roll+0+statMod(v.bag.crawler,'STR')+3);assert.equal(o.xp,XP[0]);assert.equal(v.s.ariSkills.xp.smithing,XP[0]);assert.ok(v.s.crawler.pack.includes(o.id),'saved');
  assert.equal(v.craft.finish(b.job,3),null,'once');
  assert.ok(v.bag.put('gear:'+o.id).ok);assert.equal(v.bag.weapon.id,o.id);
}
// asked the same of many, all at once: what the needs cost is what is taken, whoever one is to the city
for(const standing of [()=>1,()=>0.8,()=>1.5])for(const [form,stuff,rarity] of [['ml','tk',2],['sw','fs',3],['wh','tt',2],['kn','br',0]]){
  const v=visit({setil:9000,xp:{smithing:760},standing}),q=v.craft.mend({craft:'smithing',form,stuff,rarity}),w=v.craft.view(q),had=v.account.setil;assert.ok(v.craft.begin(q).ok);assert.equal(had-v.account.setil,w.total);assert.equal(v.account.room(),CAPACITY);
}
// what stands in the way
{
  const q={craft:'smithing',form:'sw',stuff:'ir',rarity:0,want:''};
  assert.equal(visit({setil:3}).craft.begin(q).why,'poor');assert.equal(visit({setil:900,willTrade:()=>false}).craft.begin(q).why,'noTrade');assert.equal(visit({setil:900}).craft.begin({...q,rarity:2}).why,'rank');assert.equal(visit({setil:900}).craft.begin({...q,stuff:'fs',rarity:2}).why,'rank');
  assert.equal(visit({setil:900,lots:[['wheat',24,0,1]]}).craft.begin(q).why,'full');assert.ok(visit({setil:900,lots:[['iron',1,0,1],['wheat',23,0,1]]}).craft.begin(q).ok,'room is made by what goes on the anvil');
  const v=visit({setil:900});v.craft.update(1,{...AT,z:-9});assert.equal(v.craft.begin(q).why,'away');assert.equal(v.craft.buy('iron').why,'away');
  const poor=visit({setil:3});poor.craft.begin(q);assert.equal(poor.account.setil,3,'nothing is taken when it cannot be paid');
  // an order for somebody else's bench
  assert.equal(visit({setil:900}).craft.begin({craft:'tailoring',form:'ck',stuff:'dw',rarity:0}).why,'away');
}
// spoiled: half comes back
{
  const v=visit({setil:900,xp:{smithing:200},rng:()=>0}),q=v.craft.mend({craft:'smithing',form:'sw',stuff:'ir',rarity:2}),b=v.craft.begin(q),o=v.craft.finish(b.job,3);
  assert.ok(o.spoiled&&!o.id&&o.roll===1);assert.equal(v.account.count('iron'),2);assert.deepEqual(o.back,['2 of the iron']);assert.equal(o.xp,3);
  const w=visit({setil:900,rng:()=>0});w.craft.finish(w.craft.begin(w.craft.order('smithing')).job,0,true);assert.match(w.said[0],/cracks/);
}
// learning: about forty pieces make a master, a rise is told once, and easy work teaches little
{
  const v=visit({setil:9e5});let n=0;const at=[];
  while(v.skills.rank('smithing')<5&&n<200){const r=v.skills.rank('smithing');const q=v.craft.mend({craft:'smithing',form:'dg',stuff:'ir',rarity:finest(r)}),b=v.craft.begin(q);assert.ok(b.ok,b.why);const o=v.craft.finish(b.job,2);v.bag.gear.drop(o.id);n++;v.craft.update(1,AT);if(o.rose)at.push(n)}
  if(tables)console.log('ranks after',at.join(', '),'pieces;',9e5-v.account.setil,'setil');assert.ok(n>=25&&n<=60,'a master after '+n);assert.equal(v.said.length,5);assert.match(v.said[4],/Smithing rank 5: Master Smith\. You now know how to make Legendary things/);
  assert.ok(xpFor({rarity:0},0,5)<=XP[0]*0.3&&xpFor({rarity:4},4,5)===XP[4]&&xpFor({rarity:3},2,4)===XP[3]/2);
  assert.deepEqual(v.craft.crafts().find(c=>c.id==='smithing').next,null);assert.equal(v.craft.standing('tailoring').next.at,xpAt(1));
  // kept, and nothing of a craft that was never tried
  assert.deepEqual(Object.keys(cleanSkills(v.s.ariSkills).xp).sort(),['merchant','smithing']);
}
// the shelf, and a melt
{
  const v=visit({setil:2000,xp:{smithing:320}}),l=v.craft.supplies('smithing');assert.deepEqual(['iron','copper','trostium','tomatite','firesteel','faddras','tonac'].filter(g=>!l.some(r=>r.good===g)),[]);
  const r=l.find(r=>r.good==='tonac'),had=v.account.setil;assert.deepEqual([r.use.length,r.melts],[0,['firesteel bar']]);assert.ok(v.craft.buy('tonac').ok);assert.equal(had-v.account.setil,r.price);assert.equal(v.account.count('tonac'),1);assert.equal(v.craft.buy('silk').why,'none');
  const m=v.craft.melts('smithing')[0],before=v.account.setil;assert.equal(m.needs.find(n=>n.good==='tonac').short,0);let got;for(let i=0;i<20&&!(got=v.craft.melt('firesteel')).good;i++);assert.ok(got.ok&&got.made===3&&v.account.count('firesteel')>=3);assert.ok(before-v.account.setil>=m.total);
  // a melt is refused before anything is paid unless every bar will have a place once the carried ingredients are used
  for(const [iron,wheat,ok] of [[1,23,false],[0,22,false],[2,22,false],[0,21,true],[1,21,true],[3,21,false],[3,19,true]]){
    const w=visit({setil:2000,xp:{smithing:320},lots:[...(iron?[['iron',iron,0,1]]:[]),['wheat',wheat,0,1]]}),r=w.craft.melt('firesteel');
    assert.equal(r.ok,ok,iron+' iron, '+wheat+' wheat: '+r.why);
    if(!ok){assert.equal(r.why,'full');assert.equal(w.account.setil,2000);assert.equal(w.account.count('iron'),iron)}else assert.equal(r.made,r.good?3:1);
  }
  assert.equal(visit({setil:2000}).craft.melt('firesteel').why,'rank');assert.equal(v.craft.melt('gold').why,'away');
  // cheaper than bought, and not to be sold back for more on the spot
  const each=['faddras','tonac','iron'].reduce((n,g)=>n+GOODS[g].base,MELTS.firesteel.fee)/3;assert.ok(each<GOODS.firesteel.base&&each>GOODS.firesteel.base*0.7*0.95,'a bar costs '+each.toFixed(0));
}
// changing one part of an order keeps the rest where it can
{
  const {craft}=visit({setil:900}),q=craft.mend({craft:'smithing',form:'sw',stuff:'ir',rarity:3,want:'hit'});assert.deepEqual(q,{craft:'smithing',form:'sw',stuff:'ir',rarity:3,want:'hit'});
  assert.deepEqual(craft.mend({...q,form:'ml'}),{craft:'smithing',form:'ml',stuff:'ir',rarity:3,want:''});assert.equal(craft.mend({...q,stuff:'fs',rarity:0}).rarity,2);assert.equal(craft.mend({...q,rarity:0}).want,'');
  for(const c of CRAFT_IDS)assert.ok(valid(craft.order(c)),c);assert.equal(craft.view({...q,craft:'tailoring'}),null);
}
for(const id of ['craftClose','craftUp','craftDown','craftPlainer','craftFiner','craftTagPrev','craftTagNext','craftDo','craftStuff','craftWant','craftWear','craftSide']){const a=ACTIONS[id];assert.ok(a&&a.keys.length&&a.pad.length&&a.scenes.includes('craft'),id)}
{const k=Object.entries(ACTIONS).filter(([,a])=>a.scenes.includes('craft')),keys=k.flatMap(([,a])=>a.keys),pads=k.flatMap(([,a])=>a.pad);assert.equal(new Set(keys).size,keys.length);assert.equal(new Set(pads).size,pads.length)}
console.log('  rules ok: '+orders+' orders');

/* ---- in the real city: every shop with a bench has one that can be walked up to from its door ---- */
{
  const {buildPlan,planQueries}=await import('../src/aritor/plan.js'),{storeQueries,storePlan,storeToWorld}=await import('../src/aritor/stores.js'),{createWalk}=await import('../src/aritor/walk.js'),{layoutCivic}=await import('../src/aritor/civic/layout.js');
  const P=planQueries(await buildPlan(7));if(!P.storeAt)storeQueries(P);layoutCivic(P);const walk=createWalk(P),n={},G=0.2,DIR=Array.from({length:8},(_,a)=>[Math.sin(a*Math.PI/4),-Math.cos(a*Math.PI/4)]);
  for(const s of P.stores){
    const B=BENCHES[s.trade];if(!B)continue;const p=storePlan(s),seen=new Set(),todo=[[p.doorX,-p.iz+0.5]];let found=null;
    while(todo.length&&!found){
      const [x,z]=todo.pop(),k=Math.round(x/G)+','+Math.round(z/G);if(seen.has(k))continue;seen.add(k);const [wx,wz]=storeToWorld(s,x,z);if(Math.abs(x)>p.ix||Math.abs(z)>p.iz||walk.blocked(wx,wz,s.floorY))continue;
      for(const [fx,fz] of DIR)found||=benchAt(P,{x:wx,z:wz,y:s.floorY,fx,fz});
      todo.push([x+G,z],[x-G,z],[x,z+G],[x,z-G]);
    }
    assert.ok(found,'no bench in the '+s.trade+' at '+s.x.toFixed(0)+','+s.z.toFixed(0)+' ('+s.district+')');assert.deepEqual(found.crafts,B.crafts);n[s.trade]=(n[s.trade]||0)+1;
  }
  assert.deepEqual(Object.keys(n).sort(),Object.keys(BENCHES).sort());
  for(const id in HALLS){const H=P.civic.find(b=>b.id===id),[x,z]=H.world(1.2,8.85),[ax,az]=H.world(1.2,9.85),b=benchAt(P,{x,z,y:H.F,fx:ax-x,fz:az-z});assert.ok(b&&!walk.blocked(x,z,H.F),id);assert.equal(b.crafts[0],'smithing')}
  assert.equal(benchAt(P,{...P.place('door'),y:0,fx:0,fz:1}),null);
  console.log('  benches ok: '+Object.entries(n).map(([k,v])=>v+' '+k).join(', ')+', and the guild');
}
console.log('aritor_craft_test: all good');
