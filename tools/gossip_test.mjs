// node tools/gossip_test.mjs  -- Gossip (src/gossip.js) and the desert market's book (src/market-gossip.js), in node with fixed dice.
// Profiles that grow with each meeting, the web of ties, news passing along ties shaped by each person's traits, forgetting,
// coaxing news out of someone tight-lipped, quest leads, and the saved state surviving a round trip. Run by tools/room_check.mjs.
import {fileURLToPath,pathToFileURL} from 'node:url';
import {resolve,dirname} from 'node:path';
const root=resolve(dirname(fileURLToPath(import.meta.url)),'..');
const Gs=await import(pathToFileURL(resolve(root,'src/gossip.js')).href);
const M=await import(pathToFileURL(resolve(root,'src/market-gossip.js')).href);
const R=await import(pathToFileURL(resolve(root,'src/bazaar-rules.js')).href);
const fails=[];const ok=(c,m)=>{if(!c)fails.push(m)};
const always=()=>0,never=()=>0.999;

// Andrew's example: Bram is married to Yori, and Yori works the docks with Raston
const town={people:{
  bram:{name:'Bram',role:'a baker',details:['Bram bakes before dawn.','Bram hates the smell of fish.'],traits:{talk:5,tight:1}},
  yori:{name:'Yori',role:'a dock hand',details:['Yori can lift a barrel alone.'],traits:{talk:3,tight:3,memory:1}},
  raston:{name:'Raston',role:'a dock hand',traits:{talk:1,tight:5,wits:5,charm:5}},
  hermit:{name:'The Hermit',role:'a hermit'}},
  ties:[{a:'bram',b:'yori',label:'is married to',strength:3,note:'Bram and Yori married last spring.'},{a:'yori',b:'raston',label:'works the docks with',strength:2}]};
let G=Gs.newGossip(),W=Gs.gossipWeb(town,G,{rng:always,crawler:()=>'Zed'});

// profiles grow: role first, a detail each meeting, a tie from the second meeting, traits from the second
let p=W.profile('bram');ok(p.met===0&&p.details.length===0&&p.ties.length===0&&p.traits.length===0,'a stranger shows only their role');
let m=W.meet('bram');ok(m.first&&m.detail==='Bram bakes before dawn.'&&!m.tie,'the first meeting tells the first detail and no tie');
m=W.meet('bram');ok(m.detail==='Bram hates the smell of fish.'&&m.tie?.b==='yori','the second meeting tells more and shows a tie');
p=W.profile('bram');ok(p.details.length===2&&p.ties[0]?.line==='Bram is married to Yori'&&p.traits.length===5,'the profile now has two details, the marriage and traits');
ok(W.profile('yori').ties[0]?.line==='Yori is married to Bram','a tie reads from either end');
W.meet('hermit');W.meet('hermit');ok(W.profile('hermit').details.length===0&&W.profile('hermit').ties.length===0,'a simple profile has nothing more to tell, and that is fine');
ok(W.addNote('raston','Raston once sailed to Reshav.')&&!W.addNote('raston','raston once sailed to reshav.'),'a note from talk is kept once');

// news: Bram saw it; with the dice always passing, it reaches Yori next round, then Raston, never the hermit (no tie)
const n=W.learn('bram',{key:'zed-lamp',text:'Zed gave back the brass lamp',about:'crawler',tone:1});
ok(n&&W.whoKnows('zed-lamp').join()==='bram','Bram knows it first hand');
let passed=W.spread(1);ok(passed.length===1&&passed[0].to==='yori'&&passed[0].from==='bram','one round: Bram tells Yori');
W.spread(1);ok(W.whoKnows('zed-lamp').sort().join()==='bram,raston,yori','two rounds: Yori tells Raston');
ok(!W.whoKnows('zed-lamp').includes('hermit'),'nobody tells the hermit');
ok(W.learn('bram',{key:'zed-lamp',text:'Zed gave back the brass lamp'})===n,'the same key is the same news');
ok(W.heardLines('yori')[0]==='Bram told you: Zed gave back the brass lamp','what Yori heard, for the local AI');

// never passing dice: nothing moves
const G2=Gs.newGossip(),W2=Gs.gossipWeb(town,G2,{rng:never});W2.learn('bram',{text:'It rained'});W2.spread(5);
ok(W2.whoKnows('it rained').join()==='bram','with dice that never pass, news stays put');
// traits: a talker shares more than a shy one; a tight-lipped holder shares less; a sharp, charming contact fishes more
const T=Gs.traitsOf;
ok(Gs.shareChance(T({traits:{talk:5,tight:1}}),T({}),2)>Gs.shareChance(T({traits:{talk:1,tight:1}}),T({}),2),'talkers pass news on more than shy folk');
ok(Gs.shareChance(T({traits:{tight:5}}),T({}),2)<Gs.shareChance(T({traits:{tight:1}}),T({}),2),'tight-lipped folk pass on less');
ok(Gs.shareChance(T({}),T({traits:{wits:5,charm:5}}),2)>Gs.shareChance(T({}),T({traits:{wits:1,charm:1}}),2),'sharp, charming folk fish more out of others');
ok(Gs.shareChance(T({traits:{talk:5,tight:1}}),T({traits:{wits:5,charm:5}}),3)<=0.85,'no tie is a sure thing');
// memory: news that isn't a lead slips out of a head in time; the forgetful forget sooner
W2.spread(Gs.remembers(T(town.people.bram))+1);
ok(!W2.whoKnows('it rained').includes('bram'),'Bram has forgotten the rain');
ok(Gs.remembers(T(town.people.yori))<Gs.remembers(T(town.people.bram)),'forgetful Yori forgets sooner than Bram');

// telling the crawler: the next unheard news, the teller's source tie becomes known; a tight-lipped teller needs coaxing
const G3=Gs.newGossip(),W3=Gs.gossipWeb(town,G3,{rng:always,crawler:()=>'Zed'});
W3.learn('bram',{key:'k1',text:'Zed won a bout in the pit',about:'crawler'});W3.spread(2);
let t=W3.tell('yori');ok(t&&t.from==='bram'&&/^Bram told me: Zed won a bout in the pit\. That was you/.test(t.line),'Yori passes on what Bram told her: '+t?.line);
ok(W3.tell('yori')===null,'nothing new the second time');
ok(Gs.coaxDc(T(town.people.raston))>Gs.coaxDc(T(town.people.bram)),'Raston is harder to get talking than Bram');
W3.learn('raston',{key:'k3',text:'The tide brought in a whale'},'yori');
t=W3.tell('raston',{roll:2});ok(t.held&&!t.line,'a poor roll and Raston keeps it to himself');
t=W3.tell('raston',{roll:20});ok(t&&!t.held&&t.tie?.a==='yori','a good roll gets it out of him, and you learn he works with Yori');
W3.learn('yori',{key:'k2',text:'Zed is looking for a sword'},'crawler');
ok(W3.tell('yori')===null,'what the crawler told someone does not come back to them as news');
ok(W3.heardLines('yori',1)[0]==='Zed told you: Zed is looking for a sword','but they remember who told them');

// nobody tells news about themselves as news: the one it was done to has a line of their own, and anybody else passes it on
{const W5=Gs.gossipWeb(town,Gs.newGossip(),{rng:always,crawler:()=>'Zed'});
W5.learn('bram',{key:'a',text:'Zed took a loaf from Bram',about:'crawler',mine:{bram:'You took a loaf from me.',nobody:'x'}});
W5.learn('yori',{key:'a',text:'Zed took a loaf from Bram'});W5.learn('yori',{key:'b',text:'Yori won at dice'});W5.learn('raston',{key:'b',text:'Yori won at dice'});
{const l=W5.tell('yori')?.line;ok(/Zed took a loaf from Bram\. That was you/.test(l),'another tells it as news: '+l)}
ok(W5.tell('yori')===null,'and keeps quiet about news of themself');
ok(W5.tell('raston')?.item.k==='b','which somebody else tells');
delete W5.G.heard['1'];ok(W5.tell('bram')?.line==='You took a loaf from me.','the victim speaks for themself');
ok(Gs.cleanGossip(JSON.parse(JSON.stringify(W5.G)),town).news['1'].mine.bram==='You took a loaf from me.','saved');
const all=M.marketBook(R.PERSONAS),MW=Gs.gossipWeb(all,Gs.newGossip(),{rng:always});MW.seed(all.rumors);
ok(MW.tell('gravel')?.line.startsWith('I am waiting'),'a lead only its subject knows is still told, in their own words')}

// quest leads: hearing one marks the quest's leads; a quest step can wait for it
const G4=Gs.newGossip(),W4=Gs.gossipWeb(town,G4,{rng:always});
W4.seed([{key:'lead-x',quest:'x',lead:true,who:['bram'],text:'The key is under the mat'}]);
W4.learn('bram',{text:'Fish are cheap today'});
t=W4.tell('bram');ok(t.item.k==='lead-x','leads come first');
ok(W4.heardKey('lead-x')&&W4.leadsFor('x')[0]==='The key is under the mat','the lead is heard and filed under its quest');
W4.spread(40);ok(W4.whoKnows('lead-x').includes('bram'),'a lead seen first hand is never forgotten');
W4.unhear(t.n);ok(!W4.heardKey('lead-x')&&!W4.leadsFor('x').length,'unhearing takes it back');
ok(R.STEP_KINDS.includes('hear'),'quests can have a step that waits to hear a piece of gossip');
const q=R.cleanQuest({name:'Find the Key',steps:[{text:'Ask around about the key',when:{kind:'hear',what:'lead-x'}}]});
R.takeQuest({quests:{}},'nope');
const c={quests:{}};R.useQuests([q]);R.takeQuest(c,q.id);
ok(R.questEvent(c,{kind:'hear',what:'lead-x'}).length===1&&R.questState(c,q.id)==='done','hearing the lead finishes a hear step');
R.useQuests(null);

// the saved state survives a round trip and drops what the book no longer has
const back=Gs.cleanGossip(JSON.parse(JSON.stringify(G3)),town);
ok(Object.keys(back.knows).length===Object.keys(G3.knows).length&&back.heard[Object.keys(G3.heard)[0]]!==undefined,'the gossip survives saving');
ok(Gs.cleanGossip({v:1,knows:{nobody:[{n:'1'}]},met:{nobody:3}},town).met.nobody===undefined,'people who left are dropped');
ok(Gs.cleanGossip('junk',town).v===1,'a broken save starts over');
// catching up for time away: one round per ten minutes, at most CATCH_UP
const G5=Gs.newGossip(),W5=Gs.gossipWeb(town,G5,{rng:never});W5.catchUp(1000);ok(G5.round===0,'the first visit catches nothing up');
W5.catchUp(1000+Gs.ROUND_MS*100);ok(G5.round===Gs.CATCH_UP,'a long absence catches up at most '+Gs.CATCH_UP+' rounds');

// the web map: everyone met, every known tie between two of them, as an escaped SVG
W.meet('yori');const svg=Gs.webSvg(W.web());ok(svg.startsWith('<svg')&&svg.includes('>Bram<')&&svg.includes('<line'),'the web map draws people and ties');
ok(Gs.webSvg({nodes:[{id:'a',name:'<b>'}],edges:[]}).includes('&lt;b&gt;'),'names are escaped in the map');
ok(Gs.webSvg({nodes:[],edges:[]})==='','an empty web draws nothing');

// the desert market's book: every persona has a profile and traits, every tie joins two people, every lead names a real quest
const book=M.marketBook(R.PERSONAS);
ok(Object.keys(book.people).length===Object.keys(R.PERSONAS).length,'everyone in the market has a profile');
ok(Object.keys(R.PERSONAS).every(id=>M.MARKET_TRAITS[id]),'every market person has traits');
ok(Object.values(M.MARKET_TRAITS).every(t=>Object.values(t).every(v=>v>=1&&v<=5)),'traits run from 1 to 5');
ok(M.MARKET_TIES.every(t=>R.PERSONAS[t.a]&&R.PERSONAS[t.b]&&t.a!==t.b&&t.strength>=1&&t.strength<=3&&t.note),'every tie joins two market people, with a note');
ok(Object.keys(R.PERSONAS).every(id=>M.MARKET_TIES.some(t=>t.a===id||t.b===id)),'nobody in the market is left out of the web');
ok(M.MARKET_RUMORS.every(r=>R.questOf(r.quest)&&r.who.every(id=>R.PERSONAS[id])&&r.lead),'every lead points to a job on the board and starts with real people');
ok(R.QUESTS.every(q=>M.MARKET_RUMORS.some(r=>r.quest===q.id)),'every job on the board has a rumor about it');
ok(M.LAMP_WHERE.length===9,'a place for each of the lamp\'s nine hiding spots');
const W6=Gs.gossipWeb(book,Gs.newGossip(),{rng:()=>0.01});W6.seed(book.rumors);W6.spread(6);
ok(W6.whoKnows('lead-lamp').length>2,'the lamp rumor gets around the market');
ok(/^[A-Z]/.test(W6.natureLine('ossi'))&&W6.natureLine('ossi').includes('love to talk'),'Ossi is a talker');
// an episode's cast joins and leaves
const cast=[{id:'ep1',name:'Nima',role:'a water carrier',story:'Nima carries water. She is tired.'},{id:'ep2',name:'Sef',role:'a guard',story:'Sef guards.'}];
const rum=M.addCast(book,cast,{seed:5,hook:'The spring went salty.',room:{short:'the salt cave'}});
ok(book.people.ep1&&book.ties.some(t=>t.a==='ep1'&&t.b==='ep2')&&book.ties.some(t=>t.a==='ep1'&&t.b==='rosa'),'the cast joins the web, tied to each other and to Rosa');
ok(rum.some(r=>r.quest==='ep-quest'&&r.lead&&r.text.includes('the salt cave')),'the cast knows where the trouble is');
M.dropCast(book,['ep1','ep2']);ok(!book.people.ep1&&!book.ties.some(t=>t.a==='ep1'||t.b==='ep1'),'and leaves when the episode ends');

if(fails.length){console.error(fails.map(f=>'FAIL: '+f).join('\n'));process.exit(1)}
console.log('gossip_test: all passed');
