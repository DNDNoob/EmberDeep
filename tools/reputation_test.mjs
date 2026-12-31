// node tools/reputation_test.mjs  -- Reputation (src/reputation.js) with Gossip (src/gossip.js), in node with fixed dice.
// Deeds and how far they spread, unseen crimes, factions, bounties and wanted levels, fines, repeated charity, habits,
// guards recognizing people, and the saved state surviving a round trip and junk.
import {fileURLToPath,pathToFileURL} from 'node:url';
import {resolve,dirname} from 'node:path';
const root=resolve(dirname(fileURLToPath(import.meta.url)),'..');
const Gs=await import(pathToFileURL(resolve(root,'src/gossip.js')).href);
const Rp=await import(pathToFileURL(resolve(root,'src/reputation.js')).href);
const fails=[];const ok=(c,m)=>{if(!c)fails.push(m)};
const near=(a,b)=>Math.abs(a-b)<1e-9;
const always=()=>0,never=()=>0.999;

// Ossi sells tea and tells Teb everything; Dorn and Sal are the Watch, and only Dorn hears from Teb
const ids=['ossi','teb','dorn','sal','nix','hermit','pip','ann','bo','cy','di','ed','fay'];
const talk={traits:{talk:5,tight:1}};
const town={people:Object.fromEntries(ids.map(id=>[id,{name:id[0].toUpperCase()+id.slice(1),role:'a townsperson',...talk}])),
  ties:[{a:'ossi',b:'teb',label:'knows',strength:3},{a:'teb',b:'dorn',label:'knows',strength:3}]};
const book={
  people:{ossi:{faction:'guild'},teb:{faction:'guild'},dorn:{faction:'watch'},sal:{faction:'watch'},nix:{faction:'thieves',base:-30},
    hermit:{},pip:{faction:'kids',base:20},ann:{},bo:{},cy:{},di:{},ed:{},fay:{}},
  factions:{watch:{name:'Market Watch',law:true},guild:{name:'Traders',friends:['kids'],rivals:['thieves']},
    kids:{name:'Kids'},thieves:{name:'Thieves'},monks:{name:'Monks'}}};
const names=a=>a==='crawler'?'Zed':town.people[a]?.name||'someone';
const make=(o={})=>{
  const G=Gs.newGossip(),web=o.web===null?null:Gs.gossipWeb(town,G,{rng:o.gossip||always}),R=Rp.newReputation();
  return {web,R,rep:Rp.reputation(o.book||book,R,{rng:o.rng||never,web,name:names})};
};

// the table and tiers
ok(Rp.DEEDS.steal.w===-10&&Rp.DEEDS.steal.bounty===5&&Rp.DEEDS.kill.bounty===40&&Rp.DEEDS.quest.w===8,'the deeds table');
ok(Object.values(Rp.DEEDS).every(d=>d.tone===(d.w<0?-1:1)&&!!d.crime===!!d.bounty),'tones follow the weight, and crimes are the ones with a bounty');
ok(Object.keys(Rp.DEEDS).filter(k=>Rp.DEEDS[k].crime).sort().join()===Object.keys(Rp.CRIME_NAMES).sort().join(),'every crime has a name');
for(const [s,t] of [[-100,'hated'],[-60,'hated'],[-59,'disliked'],[-25,'disliked'],[-24,'unknown'],[9,'unknown'],[10,'liked'],[34,'liked'],[35,'respected'],[69,'respected'],[70,'beloved'],[100,'beloved']])
  ok(Rp.tierOf(s)===t,'tierOf('+s+') is '+t);
ok(Rp.TIERS.find(t=>t.id==='unknown').label==='little known','unknown reads as little known');
ok(Rp.priceFactor(-70)===1.5&&Rp.priceFactor(-30)===1.25&&Rp.priceFactor(0)===1&&Rp.priceFactor(20)===0.95&&Rp.priceFactor(50)===0.9&&Rp.priceFactor(80)===0.8,'prices by tier');
ok([-70,-30,0,20,50,80].map(Rp.firstFeeling).join()==='-3,-1,0,1,1,2','first feelings by tier');
ok(!Rp.willTrade(-60)&&Rp.willTrade(-59),'only the hated are turned away');
ok(Rp.reachOf(0)===0&&near(Rp.reachOf(1),0.5)&&near(Rp.reachOf(3),0.7)&&Rp.reachOf(6)===1&&Rp.reachOf(20)===1,'reach by how many know');

// a witnessed theft: half its weight at once, the rest as it spreads, and a bounty only when the law hears
let {web,R,rep}=make();
let d=rep.deed({kind:'steal',to:'ossi',text:'Zed stole a teapot from Ossi',witnesses:['ossi','nobody','ossi','crawler']});
ok(d.delta===-5&&rep.score('crawler')===-5&&near(d.reach,0.5)&&!d.booked&&!d.open,'one witness moves the score half way');
ok(web.whoKnows(d.key).join()==='ossi','only the known witness learns it');
ok(web.G.news[web.G.knows.ossi[0].n].a==='crawler'&&web.G.news[web.G.knows.ossi[0].n].tone===-1,'the news is about the doer, and unkind');
ok(rep.faction('crawler','guild').score===-5&&rep.faction('crawler','kids').score===-2&&rep.faction('crawler','thieves').score===1,'the target\'s faction, its friend and its rival');
ok(rep.faction('crawler','watch').score===-5&&rep.faction('crawler','monks').score===0,'the law minds a crime; others do not');
ok(rep.bounty('crawler')===0&&rep.refresh().length===0,'nothing changes until someone else hears');
web.spread(1);let ch=rep.refresh();ok(ch.length===1&&!ch[0].booked&&rep.score('crawler')===-6,'Teb hears: a little worse');
web.spread(1);ch=rep.refresh();
ok(ch[0].booked&&rep.bounty('crawler')===5&&rep.score('crawler')===-7,'Dorn of the Watch hears by gossip: booked');
ok(rep.wanted('crawler')===1&&rep.crimesOf('crawler').join()==='steal','watched, for theft');
web.spread(3);rep.refresh();ok(rep.bounty('crawler')===5,'booked only once');
ok(rep.say('crawler')==='Zed is little known here; the Market Watch is watching Zed.','what people say of the watched: '+rep.say('crawler'));
web.forget(()=>false);rep.refresh();ok(rep.score('crawler')===-7,'forgetting takes nothing back');

// a guard who sees a crime books it at once; being told who knows is enough with no web
({rep}=make());d=rep.deed({kind:'hurt',to:'teb',witnesses:['dorn']});
ok(d.booked&&rep.bounty('crawler')===8,'a guard who sees it books it at once');
ok(d.t==='Zed hurt Teb','a deed without words gets them');
({rep}=make({web:null}));d=rep.deed({kind:'rob',to:'ossi',witnesses:['ossi','teb','sal']});
ok(near(d.reach,0.7)&&d.booked&&rep.bounty('crawler')===10&&rep.wanted('crawler')===2,'with no web, reach is the witness count');
ok(rep.refresh().length===0,'and stays there');

// an unseen crime: nobody knows who, until the target works it out
let dice=never;
({web,R,rep}=make({rng:()=>dice(),gossip:never}));
d=rep.deed({kind:'steal',to:'ossi',text:'Zed stole from Ossi'});
ok(d.open&&d.reach===0&&d.delta===0&&rep.score('crawler')===0&&rep.faction('crawler','watch').score===0,'an unseen crime costs nothing yet');
let news=web.G.news[web.G.knows.ossi[0].n];
ok(news.t==='Someone stole from Ossi'&&news.a===''&&news.tone===0&&web.whoKnows(d.key).length===0,'Ossi knows only that someone did it');
let t=rep.tick();ok(t.found.length===0&&R.deeds[0].open,'not worked out this round');
dice=()=>0.11;t=rep.tick();
ok(t.found.length===1&&!t.found[0].open&&t.found[0].delta===-5&&rep.score('crawler')===-5,'worked out: the score drops');
ok(web.whoKnows(d.key).join()==='ossi'&&web.heardLines('ossi',1)[0].includes('Zed stole from Ossi'),'and Ossi learns the true news');
({rep,R}=make({rng:()=>Rp.FOUND_OUT}));rep.deed({kind:'steal',to:'ossi'});rep.tick();ok(R.deeds[0].open,'the chance is FOUND_OUT');
dice=never;({rep,R}=make({rng:()=>dice()}));rep.deed({kind:'steal',to:'ossi'});rep.tick(Rp.FOUND_ROUNDS-1);dice=always;rep.tick();
ok(R.deeds[0].open&&rep.score('crawler')===0,'a cold trail is never worked out');
({rep,web}=make({web:null,rng:always}));rep.deed({kind:'steal',to:'dorn'});rep.tick();
ok(rep.bounty('crawler')===5&&rep.score('crawler')===-5,'worked out with no web: a guard who was robbed books it');
// unseen good or minor deeds do nothing
({rep,web}=make());d=rep.deed({kind:'charity',to:'ossi'});
ok(!d.open&&d.reach===0&&rep.score('crawler')===0&&web.whoKnows(d.key).length===0,'an unseen good deed does nothing');
d=rep.deed({kind:'rude',to:'ossi'});ok(!d.open&&rep.score('crawler')===0,'nor does unseen rudeness, which is no crime');

// bad calls
({rep,R}=make());
ok(rep.deed({kind:'dance'})===null&&rep.deed({kind:'constructor'})===null&&rep.deed({kind:'__proto__'})===null&&rep.deed()===null,'unknown kinds are refused');
ok(rep.deed({kind:'kind',by:'nobody'})===null&&rep.deed({kind:'kind',by:'toString'})===null&&R.deeds.length===0,'so are unknown doers');
d=rep.deed({kind:'steal',by:'nix',to:'nix',witnesses:['nix']});ok(d.to===''&&d.open&&d.reach===0,'the doer is no witness and no target');

// the law: good deeds count a little with it, once only when it is the target
({rep}=make({web:null}));const six=['ann','bo','cy','di','ed','fay'];
rep.deed({kind:'charity',to:'ossi',witnesses:six});
ok(rep.score('crawler')===6&&rep.faction('crawler','guild').score===6&&rep.faction('crawler','watch').score===2,'the law notices charity a little');
ok(rep.faction('crawler','thieves').score===-1&&rep.faction('crawler','kids').score===3,'a rival sours, a friend warms');
({rep,R}=make({web:null}));rep.deed({kind:'hurt',to:'dorn',witnesses:six});
ok(R.fac.crawler.watch===-14,'hurting a guard counts once with the Watch');
rep.deed({kind:'rude',to:'ossi',witnesses:six});ok(R.fac.crawler.watch===-14,'rudeness is no business of the law');
ok(rep.factionsOf('crawler').length===5&&rep.factionsOf('crawler')[0].law&&rep.factionsOf('crawler')[0].tier==='unknown'&&rep.faction('crawler','nope')===null,'every faction is listed');

// repeated charity counts for less; crimes never do
({rep,R}=make({web:null}));const give=()=>rep.deed({kind:'charity',to:'ossi',witnesses:six});
ok(give().w===6&&give().w===3&&give().w===2,'the same kindness counts for less each time');
ok(rep.deed({kind:'charity',to:'teb',witnesses:six}).w===6&&rep.deed({kind:'help',to:'ossi',witnesses:six}).w===4,'another person or kind counts in full');
rep.tick(Rp.REPEAT_ROUNDS);ok(give().w===1.5,'still counted 12 rounds on');
rep.tick();ok(give().w===3,'older ones stop counting');
ok(rep.deed({kind:'steal',to:'ossi'}).w===-10&&rep.deed({kind:'steal',to:'ossi'}).w===-10,'crimes never count for less');

// clamps
({rep,R}=make({web:null}));for(let i=0;i<20;i++)rep.deed({kind:'kill',to:'ossi',witnesses:[...six,'dorn']});
ok(rep.score('crawler')===-100&&R.score.crawler===-100&&rep.faction('crawler','guild').score===-100&&rep.bounty('crawler')===Rp.BOUNTY_MAX,'score, faction and bounty stop at their ends');
for(let i=0;i<60;i++)rep.deed({kind:'quest',to:ids[i%ids.length],witnesses:six});
ok(R.deeds.length===Rp.DEEDS_MAX&&rep.score('crawler')<=100&&rep.faction('crawler','thieves').score<=100,'the deeds are capped');
ok(R.deeds.some(x=>x.k==='kill')&&rep.crimesOf('crawler').join()==='kill','a crime on a poster is kept while other deeds can go');
({rep,R}=make({web:null}));const first=rep.deed({kind:'quest',to:'ossi',witnesses:six});
for(let i=0;i<Rp.DEEDS_MAX;i++)rep.deed({kind:'rude',to:'ossi'});
ok(!R.deeds.some(x=>x.id===first.id)&&rep.score('crawler')===8,'a deed that falls off keeps what it did');
({rep}=make({web:null}));rep.deed({kind:'charity',by:'pip',witnesses:six});
for(let i=0;i<30;i++)rep.deed({kind:'quest',by:'pip',to:ids[i%ids.length],witnesses:six});
ok(rep.score('pip')===100,'base and offset together stop at 100');
ok(rep.score('nix')===-30&&rep.standing('pip').tier==='beloved'&&rep.standing('nix').tier==='disliked'&&rep.score('nobody')===0,'people start at their base');

// wanted levels, cooling off and the fine
({rep,R}=make({web:null}));const crime=k=>rep.deed({kind:k,to:'ossi',witnesses:['sal']});
ok(Rp.WANTED[rep.wanted('crawler')]==='clear','clear to start');
crime('threaten');ok(rep.wanted('crawler')===0,'a bounty of 2 is still clear');
crime('threaten');ok(rep.wanted('crawler')===1,'4 is watched');
crime('steal');ok(rep.wanted('crawler')===1,'9 is watched');
crime('threaten');ok(rep.wanted('crawler')===2,'11 is wanted');
ok(rep.say('crawler').endsWith('the Market Watch wants Zed for threats, theft.'),'the poster names the crimes: '+rep.say('crawler'));
crime('kill');ok(rep.wanted('crawler')===3&&Rp.WANTED[3]==='enemy of the state','30 or more is an enemy of the state');
ok(rep.say('crawler').endsWith('calls Zed an enemy of the state.')&&rep.say('crawler').length<160,'and people say so');
rep.tick(10);ok(rep.bounty('crawler')===51,'an enemy of the state is not forgiven with time');
let law=R.fac.crawler.watch;
ok(rep.payFine('crawler')===51&&rep.bounty('crawler')===0&&rep.wanted('crawler')===0&&rep.crimesOf('crawler').length===0,'the fine settles it');
ok(R.fac.crawler.watch===law+5,'and the law warms a little');
law=R.fac.crawler.watch;ok(rep.payFine('crawler')===0&&R.fac.crawler.watch===law,'with nothing owed there is nothing to gain');
crime('steal');ok(rep.crimesOf('crawler').join()==='steal','settled crimes stay off the next poster');
// the law's own view makes an enemy too
({rep,R}=make({web:null}));rep.deed({kind:'rob',to:'ossi',witnesses:['sal']});ok(rep.wanted('crawler')===2,'wanted');
R.fac.crawler.watch=-60;ok(rep.wanted('crawler')===3,'wanted and loathed by the law is an enemy of the state');
R.bounty.crawler=9;ok(rep.wanted('crawler')===1,'but not on a small bounty');
// cooling off: 1 every COOL_ROUNDS rounds, down to nothing
({rep,R}=make({web:null}));rep.deed({kind:'threaten',to:'ossi',witnesses:['sal']});
rep.tick(Rp.COOL_ROUNDS-1);ok(rep.bounty('crawler')===2,'not yet');
rep.tick();ok(rep.bounty('crawler')===1,'one off after five rounds');
rep.tick(20);ok(rep.bounty('crawler')===0&&R.deeds[0].paid,'then forgotten, never below 0');
({rep}=make({web:null}));rep.deed({kind:'steal',by:'nix',to:'ossi',witnesses:['sal']});rep.tick(10);
ok(rep.bounty('nix')===5&&rep.wanted('nix')===1,'only the crawler\'s bounty cools');
// the worst say still fits
({rep}=make({web:null,book:{people:{sal:{faction:'w'}},factions:{w:{name:'The Most Excellent and Ancient Order of Wardens',law:true}}}}));
for(const k of ['threaten','steal','hurt','rob'])rep.deed({kind:k,witnesses:['sal']});
ok(rep.say('crawler').length<160&&rep.say('crawler').includes('the Most Excellent')&&!rep.say('crawler').includes('the The'),'say stays short: '+rep.say('crawler'));

// habits change people's scores, and they drift back
const habits={...book,habits:[{by:'pip',kind:'help',to:'ossi',text:'Pip swept Ossi\'s step'}]};
let h=always;({rep,R,web}=make({book:habits,rng:()=>h(),gossip:never}));
t=rep.tick();ok(t.habits.length===1&&t.habits[0].by==='pip'&&web.whoKnows(t.habits[0].key).join()==='ossi','a habit happens, seen by whom it was done to');
ok(rep.score('pip')===22&&R.fac.pip.guild===2,'Pip is thought better of');
h=()=>Rp.HABIT;ok(rep.tick().habits.length===0&&near(R.score.pip,2*(1-Rp.DRIFT))&&near(R.fac.pip.guild,2*(1-Rp.DRIFT)),'no habit at the threshold; standing slips 2%');
h=never;rep.tick(400);ok(rep.score('pip')===20&&!('pip' in R.score),'and ends back at the base');
({rep,R}=make({web:null}));rep.deed({kind:'quest',witnesses:six});rep.tick(50);ok(rep.score('crawler')===8,'the crawler does not drift');

// guards
ok(Rp.recognizeChance(0,{dist:0})===0&&Rp.recognizeChance(1,{dist:0})===0.05&&Rp.recognizeChance(2,{dist:6})===0.125&&near(Rp.recognizeChance(3,{dist:0,cover:0.5}),0.3),'recognition by level, distance and cover');
ok(Rp.recognizeChance(3,{dist:12})===0&&Rp.recognizeChance(3,{dist:30})===0&&Rp.recognizeChance(3,{dist:0,cover:5})===0&&Rp.recognizeChance(3,{dist:5,range:10})===0.3,'out of range or covered, never');

// saving
({rep,R}=make({web:null}));rep.deed({kind:'steal',to:'ossi',witnesses:['sal']});rep.deed({kind:'rob',to:'teb'});rep.deed({kind:'help',by:'pip',witnesses:['ann']});
const back=Rp.cleanReputation(JSON.parse(JSON.stringify(R)),book);
ok(JSON.stringify(back)===JSON.stringify(R),'the state survives saving');
ok([null,7,'junk',[],{v:2},{}].every(j=>JSON.stringify(Rp.cleanReputation(j,book))===JSON.stringify(Rp.newReputation())),'a broken save starts over');
const junk=Rp.cleanReputation(JSON.parse(`{"v":1,"round":{"valueOf":1,"toString":1},"next":"x",
  "score":{"__proto__":50,"constructor":5,"gone":3,"crawler":-999,"pip":999,"ann":"9"},
  "fac":{"__proto__":{"watch":1},"crawler":{"__proto__":4,"constructor":2,"nope":3,"watch":999},"gone":{"watch":1},"ann":7},
  "bounty":{"__proto__":9,"toString":4,"crawler":1e9,"ann":-3},
  "deeds":[null,4,{"id":1,"k":"__proto__","by":"crawler","key":"a"},{"id":2,"k":"constructor","by":"crawler","key":"b"},
    {"id":3,"k":"steal","by":"__proto__","key":"c"},{"id":4,"k":"steal","by":"gone","key":"d"},
    {"id":9,"k":"steal","by":"crawler","to":"constructor","key":"e","w":-1e9,"reach":7,"booked":"yes","open":true}]}`),book);
ok(junk.round===0&&junk.next===10&&JSON.stringify(junk.score)==='{"crawler":-100,"pip":80}','junk scores are dropped and clamped');
ok(JSON.stringify(junk.fac)==='{"crawler":{"watch":100}}'&&JSON.stringify(junk.bounty)==='{"crawler":99}','so are factions and bounties');
ok(junk.deeds.length===1&&junk.deeds[0].to===''&&junk.deeds[0].w===-100&&junk.deeds[0].reach===1&&!junk.deeds[0].booked,'and deeds');
ok(Object.getPrototypeOf(junk.score)===Object.prototype&&{}.watch===undefined,'no prototype was touched');
const many={v:1,deeds:Array.from({length:90},(_,i)=>({id:i+1,k:'kind',by:'crawler',key:'k'+i}))};
ok(Rp.cleanReputation(many,book).deeds.length===Rp.DEEDS_MAX,'a long save is cut down');

// the view a journal or profile shows, from a saved state that it must not change
({rep,R}=make({web:null}));rep.deed({kind:'charity',to:'ossi',witnesses:six});rep.deed({kind:'rob',to:'teb',witnesses:['sal']});
const vbook={...book,people:Object.fromEntries(Object.entries(book.people).map(([id,p])=>[id,{...p,name:names(id)}]))};
const kept=JSON.stringify(R);let view=Rp.reputationView(R,vbook,{met:{ossi:2,teb:0,gone:3},name:'Zed',place:'The town'});
ok(JSON.stringify(R)===kept,'the view does not change the save');
ok(view.standing.score===rep.score('crawler')&&view.standing.label==='little known','the crawler\'s standing');
ok(view.factions.length===5&&view.factions[0].name==='Market Watch'&&view.factions[0].note==='You are wanted'&&!view.factions[1].note,'every faction, with a note on the law');
ok(view.people.length===1&&view.people[0].name==='Ossi'&&view.people[0].place==='The town','only people who were met');
ok(view.deeds.length===2&&view.deeds[0].tone===-1&&view.deeds[1].tone===1&&view.deeds[0].text==='Zed robbed Teb','the crawler\'s deeds, newest first');
ok(view.wanted.length===1&&view.wanted[0].reward===10&&view.wanted[0].text==='Zed is wanted for robbery.'&&view.wanted[0].by==='Market Watch','the wanted notice');
for(const junk of [undefined,null,3,'x',[],{v:1,deeds:7,bounty:'no'}])
  for(const jb of [vbook,undefined,{}])view=Rp.reputationView(junk,jb,{met:junk,name:junk,place:junk});
ok(view.standing.score===0&&view.wanted.length===0&&view.people.length===0,'junk shows an empty view');

// the desert market's book: everyone has a place in it, factions and habits name real people and deeds
const M=await import(pathToFileURL(resolve(root,'src/market-reputation.js')).href);
const Bz=await import(pathToFileURL(resolve(root,'src/bazaar-rules.js')).href);
const mk=M.marketRepBook(Bz.PERSONAS);
ok(Object.keys(mk.people).length===Object.keys(Bz.PERSONAS).length&&Object.keys(Bz.PERSONAS).every(id=>id in M.MARKET_BASE||id==='hush'),'every persona has a standing to start from');
ok(Object.keys(Bz.PERSONAS).every(id=>['hush','palm'].includes(id)?!mk.people[id].faction:!!mk.factions[mk.people[id].faction]),'and a faction, but for Hush and the palm');
ok(mk.factions.watch.law&&mk.factions.watch.friends.includes('stalls')&&mk.people.sabra.faction==='watch'&&mk.people.dorrin.faction==='watch','the Watch is the law');
ok(mk.habits.length===M.MARKET_HABITS.length&&mk.habits.length>=10&&mk.habits.length<=14,'10 to 14 habits');
ok(mk.habits.every(h=>mk.people[h.by]&&mk.people[h.to]&&h.by!==h.to&&Rp.DEEDS[h.kind]&&!Rp.DEEDS[h.kind].crime&&h.text),'habits name real people and kinds, none a crime');
ok(M.marketRepBook({...Bz.PERSONAS,ep1:{name:'Nima'}}).people.ep1.name==='Nima','an episode\'s cast is in the book');
{const R2=Rp.newReputation(),web=Gs.gossipWeb((await import(pathToFileURL(resolve(root,'src/market-gossip.js')).href)).marketBook(Bz.PERSONAS),Gs.newGossip(),{rng:()=>0.01});
  const r=Rp.reputation(mk,R2,{rng:()=>Math.random()*0.15,web});r.tick(200);
  ok(Object.keys(mk.people).every(id=>r.wanted(id)===0),'nobody in the market ends up wanted');}

// every place with a saved reputation
const P=await import(pathToFileURL(resolve(root,'src/reputation-places.js')).href);
const saves=o=>(k,d)=>o[k]??d;
ok(P.reputationPlaces(saves({})).length===0&&P.reputationPlaces(saves({bazaar:'junk'})).length===0&&P.reputationPlaces(saves({bazaar:{rep:5}})).length===0,'no save, no places');
ok(P.reputationPlaces(()=>{throw new Error('broken')}).length===0,'a broken store does not throw');
{const places=P.reputationPlaces(saves({bazaar:{rep:{v:1,score:{crawler:-30}},gossip:{met:{gravel:1}},crawler:{name:'Zed'}}}));
  ok(places.length===1&&places[0].id==='market'&&places[0].name==='The desert market'&&places[0].view.standing.label==='disliked'&&places[0].view.people[0].name==='Gravel','the desert market\'s view');}
ok(P.reputationPlaces(saves({bazaar:{rep:{v:1},gossip:7,episode:{npcs:[null,{name:3}]},crawler:null}})).length===1,'junk beside it is ignored');

// a fine part paid: the crimes are settled, and at most OWED_MAX of the rest stays
{const {rep}=make();rep.deed({kind:'rob',to:'ossi',witnesses:['dorn']});rep.deed({kind:'rob',to:'teb',witnesses:['dorn']});ok(rep.bounty('crawler')===20,'twenty owed');
  ok(rep.payFine('crawler',{left:14})===20&&rep.bounty('crawler')===Rp.OWED_MAX&&Rp.OWED_MAX===9&&rep.wanted('crawler')===1&&!rep.crimesOf('crawler').length,'nine stay, watched');
  for(let i=0;i<50;i++)rep.tick(1);ok(rep.bounty('crawler')===0,'and cool off');
  rep.deed({kind:'steal',to:'ossi',witnesses:['dorn']});rep.payFine('crawler',{left:2});ok(rep.bounty('crawler')===2,'what is short stays')}
// a cap on a kind of deed (the city's alms): lifts to it and no further, lowers nothing; without one, as before
{const give=(caps,before=[])=>{const R=Rp.newReputation(),rep=Rp.reputation(book,R,{rng:never,name:names,caps});
    for(const d of before)rep.deed(d);const at=rep.score('crawler');
    for(const to of ['ossi','teb','nix','pip','ann','bo','cy','di','ed','fay'])rep.deed({kind:'charity',to,witnesses:ids});return {at,rep}};
  const free=give().rep,held=give({charity:20}).rep;
  ok(free.score('crawler')===60&&held.score('crawler')===20&&held.factionsOf('crawler').every(f=>f.score<=20),'alms stop at the cap: '+held.score('crawler'));
  const low=give({charity:20},[{kind:'kill',to:'ossi',witnesses:ids}]);ok(low.at===-45&&low.rep.score('crawler')===15,'from below, as ever');
  const high=give({charity:20},['ossi','teb','nix','pip'].map(to=>({kind:'quest',to,witnesses:ids})));ok(high.at===32&&high.rep.score('crawler')===32,'never lowered')}
// what was done to somebody is theirs to say in the first person, also once they work it out
{const {rep,web}=make();rep.deed({kind:'steal',to:'ossi',text:'Zed took tea from Ossi',witnesses:['teb']});
  const k=web.whoKnows(rep.R.deeds[0].key);ok(k.includes('teb'),'seen');web.learn('ossi',{key:rep.R.deeds[0].key,text:'Zed took tea from Ossi'});
  ok(web.tell('ossi')?.line==='You stole from me. I have not forgotten.','the victim');
  const u=make({rng:always});u.rep.deed({kind:'steal',to:'ossi',mine:'You took my tea.'});ok(u.web.nextFor('ossi')===null,'nobody knows who: nothing to say of it');
  const saved=Rp.cleanReputation(JSON.parse(JSON.stringify(u.rep.R)),book);ok(saved.deeds[0].my==='You took my tea.','their words are saved');
  u.rep.tick(1);ok(u.web.tell('ossi')?.line==='You took my tea.','worked out')}

if(fails.length){console.error(fails.map(f=>'FAIL: '+f).join('\n'));process.exit(1)}
console.log('reputation_test: all passed');
