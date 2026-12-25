// node tools/journal_test.mjs  -- the journal's data (src/journal/data.js) and tabs, in node: empty and broken saves, a full save,
// escaping, nothing shown for what hasn't been found, and saves never changed. Run by tools/room_check.mjs.
import {fileURLToPath,pathToFileURL} from 'node:url';
import {resolve,dirname} from 'node:path';
const root=resolve(dirname(fileURLToPath(import.meta.url)),'..');
const load=f=>import(pathToFileURL(resolve(root,f)).href);
const J=await load('src/journal/index.js');
const R=await load('src/bazaar-rules.js');
const M=await load('src/market-gossip.js');
const G=await load('src/gossip.js');
const {DOOR_KINDS}=await load('src/door-rooms/index.js');
const {ACHIEVEMENTS}=await load('src/achievements.js');
const {BOSS_DEFS}=await load('src/bosses/index.js');
const fails=[];const ok=(c,m)=>{if(!c)fails.push(m)};
const warn=console.warn;console.warn=()=>{};
const get=save=>k=>save[k]??null;
const tab=id=>J.JOURNAL_TABS.find(t=>t.id===id);
const html=(id,data)=>tab(id).blocks(data).join('');
const everything=data=>J.JOURNAL_TABS.filter(t=>t.visible(data)).map(t=>t.blocks(data).join('')).join('');

ok(J.JOURNAL_TABS.map(t=>t.id).join()==='you,quests,people,reputation,trade,discoveries,notes','the tabs, in order');
ok(new Set(J.JOURNAL_TABS.map(t=>t.order)).size===J.JOURNAL_TABS.length,'every tab has an order of its own');

// ---- empty saves
let d=J.journalData(()=>null);
ok(d.you.name==='Delver'&&d.you.level===1&&d.you.gems===0&&!d.you.crawler&&!d.you.run,'empty: a new player');
ok(!d.people.length&&!d.notes.length&&!d.quests.open.length&&Array.isArray(d.reputation)&&!d.reputation.length,'empty: nothing met, written or taken');
ok(!tab('reputation').visible(d),'empty: no reputation bookmark without data');
for(const id of ['quests','people','discoveries','notes'])ok(html(id,d).includes('class="j-empty"'),'empty: '+id+' says what will appear');
const blank=everything(d);
for(const def of Object.values(DOOR_KINDS))ok(!blank.includes(G.esc(def.name)),'empty: no door is named ('+def.id+')');
for(const a of Object.values(ACHIEVEMENTS))ok(!blank.includes(G.esc(a.title)),'empty: no achievement is named');
for(const b of BOSS_DEFS)ok(!blank.includes(G.esc(b.name)),'empty: no boss is named');
for(const p of Object.values(R.PERSONAS))ok(!blank.includes(G.esc(p.name)),'empty: nobody is named');

// ---- broken saves: every slot holding the wrong thing must still give a journal
const KEYS=['name','up','wallet','deepest','best','crawler','bazaar','doorFieldwork','archive.doors','archive.floors','archive.mobs','ach','trophies','journalNotes','aritor','aritorTrade','ariCrawler'];
const junk=['','x','[object Object]',7,-1,true,[],[null],['a',3],{},{a:null},{v:1},null,
  {v:1,crawler:'no',gossip:[],quests:'q',episode:{v:1,npcs:'n',quest:5},library:{items:'i'}},
  {v:1,made:true,name:'Z',base:{STR:1,DEX:1,CON:1,INT:1,CHA:1},quests:'taken',questSteps:7,npc:'x',stats:{moments:'m'},gear:'abc',upgrades:'u',backstory:[1],bouts:null},
  {v:1,made:true,name:'Z',base:{STR:1,DEX:1,CON:1,INT:1,CHA:1},quests:{lamp:'taken',nope:'paid',pit:{}},questSteps:{lamp:5},stats:{moments:[null,3,{}]},gear:{weapon:null},level:'many',xp:{}},
  {v:1,rep:{v:1,deeds:'d',score:[]},gossip:{v:1,met:'x'},book:{v:1,people:[null],ties:{}}},
  {v:1,rep:{v:1},gossip:{v:1,met:{a:2,__proto__:1}},book:{v:1,people:{a:{name:'A',traits:'t',details:7},b:null},ties:[null,{a:'a',b:'zz'}]}},
  {v:1,crawler:null,gossip:{v:1,news:{1:null},knows:{ossi:'x'},met:{ossi:'2',nobody:4},heard:[1],leads:{lamp:'x'}},episode:{v:1,npcs:[null,{}]}}];
for(const bad of junk){
  for(const key of [...KEYS,null]){
    try{
      d=J.journalData(k=>key===null||k===key?bad:null);
      everything(d);
      ok(Number.isFinite(d.you.level)&&Number.isFinite(d.you.gems),'broken: numbers stay numbers');
    }catch(e){fails.push('broken save threw: '+(key||'every key')+' = '+JSON.stringify(bad)+': '+e.message)}
  }
}
try{J.journalData(()=>{throw new Error('storage is off')})}catch(e){fails.push('a store that throws: '+e.message)}

// ---- a full save
const c=R.newCrawler(()=>0.4,{name:'Wren <b>&"',race:'elf',job:'bard'});
c.made=true;c.xp=350;c.level=3;c.backstory={hobby:'<img src=x onerror=1>'};
c.quests={lamp:'taken',haggle:'done',pit:'paid','ep-quest':'taken'};c.questSteps={lamp:['find'],haggle:['try','win']};
c.npc={ossi:{feel:4,met:3,secret:true},teb:{feel:-2,met:1,secret:false}};
c.stats={moments:[{text:'Reached level 3 <blink>',at:Date.UTC(2026,11,1)}]};
const book=M.marketBook(R.PERSONAS),gs=G.newGossip(),web=G.gossipWeb(book,gs,{rng:()=>0});
web.meet('ossi');web.meet('ossi');web.meet('teb');web.learn('ossi',{key:'lead-lamp',text:'Teb lost his lamp',quest:'lamp',lead:true});web.tell('ossi');web.addNote('teb','Teb likes <dates>.');
const save={name:'Ana <x>',up:{heart:2,boots:1,autoBrew:1},wallet:1234,deepest:9,best:{depth:8,score:5000},crawler:c,
  bazaar:{v:1,crawler:c,gossip:gs,episode:{v:1,npcs:[{name:'Ivo Reed',role:'a diver',story:'Ivo dives.'}],quest:{name:'Salt <1>',steps:[{text:'Go & look',when:{kind:'find',what:'x'}}]}}},
  doorFieldwork:{kiln:{returned:true}},'archive.doors':{moose:{seed:1}},'archive.floors':{cave:{}},'archive.mobs':{groundskeeper:{},zzz:{}},
  ach:{infinite:Date.UTC(2026,0,2),madeup:5},trophies:{[BOSS_DEFS[0].id]:{n:2,best:10},ghost:{n:3}},
  journalNotes:[{id:1,text:'<script>alert(1)</script>',at:5},{id:1,text:'second'},{id:3,text:'   '},'junk']};
const before=JSON.stringify(save);
const shared=Object.fromEntries(Object.entries(save));   // get() hands back the very objects, so a cleaner that writes would show
d=J.journalData(get(shared),{depth:4,floor:'The Old Stonework',gems:12,shards:2,time:75});
ok(JSON.stringify(save)===before,'saves are not changed by reading them');
ok(d.you.level===4&&d.you.gems===1234&&d.you.best.depth===8&&d.you.deepest===9,'full: level (autoBrew is no upgrade), gems, best and deepest');
ok(d.you.crawler?.race==='Elf'&&d.you.crawler.job==='Bard'&&d.you.crawler.stats.length===5&&d.you.crawler.stats[1].score===R.stat(c,'DEX'),'full: the crawler sheet');
ok(d.quests.open.map(q=>q.id).join()==='lamp,ep-quest'&&d.quests.ready[0]?.id==='haggle'&&d.quests.done[0]?.id==='pit','full: jobs sorted by state, the episode\'s too');
ok(d.quests.open[0].steps.map(s=>s.done).join()==='true,false'&&d.quests.open[0].leads[0]==='Teb lost his lamp','full: ticked steps and leads heard');
const qh=html('quests',d);ok(qh.indexOf('Under way')<qh.indexOf('Ready to collect')&&qh.indexOf('Ready to collect')<qh.indexOf('Finished'),'full: open, ready, finished');
ok(d.people.map(p=>p.id).join()==='ossi,teb','full: only the people met');
const ossi=d.people[0],phone=M.knownPerson(G.gossipWeb(book,G.cleanGossip(gs,book)),c,'ossi');
ok(JSON.stringify(ossi.learned)===JSON.stringify(phone.learned)&&ossi.mood==='fond, like an old friend'&&ossi.secret&&ossi.rumors[0]==='Teb lost his lamp'&&ossi.ties.length>0,'full: a person agrees with the phone');
ok(d.people[1].mood==='wary'&&!d.people[1].secret,'full: an untold secret stays untold');
ok(d.discoveries.doors.map(x=>x.id).sort().join()==='kiln,moose','full: only the doors entered');
ok(d.discoveries.achievements.length===1&&d.discoveries.trophies.length===1&&d.discoveries.floors.length===1&&d.discoveries.mobs.join()==='Groundskeeper','full: only what was earned and seen');
ok(d.notes.length===2&&d.notes[0].id!==d.notes[1].id,'full: notes cleaned, ids of their own');

// ---- escaping: no save text reaches the page as markup
const all=everything(d);
for(const raw of ['<b>&"','<img','<x>','<blink>','<dates>','<script>'])ok(!all.includes(raw),'escaping: '+raw+' got through');
ok(all.includes('Wren &lt;b&gt;&amp;&quot;'),'escaping: the crawler\'s name shows as typed');
ok(!html('notes',d).includes('alert'),'escaping: note text is never put in the HTML at all');

// ---- notes limits
const many=J.cleanNotes(Array.from({length:50},(_,i)=>({id:i+1,text:'n'.repeat(900),at:1})));
ok(many.length===30&&many[0].text.length===600,'notes: at most 30 of 600 characters');
ok(J.cleanNotes([{text:'a\r\nb\u0007'}])[0].text==='a\nb ','notes: line breaks kept, other control characters not');

// ---- reputation, fed made-up data in the shape of reputationPlaces (docs/journal.md)
const market={standing:{score:35,label:'Well liked'},factions:[{id:'guard',name:'The <Guard>',score:-250,label:'Hunted',note:'Since the stall'}],
  people:[{id:'ossi',name:'Ossi',place:'The <market>',score:0,label:'Neutral'}],
  deeds:[{text:'Returned a lamp',tone:1,at:Date.UTC(2026,11,2),place:'The <market>'},{text:'Took a ball',tone:-1,at:3,place:'Lake steps'}],
  wanted:[{id:'w1',place:'The gate',by:'The Guard',text:'For <theft>',reward:20},{id:'w2',by:'A child',text:'Ball!',reward:1},{id:'w3',by:'Nobody',text:'Free',reward:0}]};
const rd={...d,reputation:[{id:'market',name:'The <market>',view:market},{id:'city',name:'The city',view:{standing:{score:-5,label:'little known'}}}]};
ok(tab('reputation').visible(rd),'reputation: the bookmark shows with data');
const rh=html('reputation',rd);
const main=[...rh.matchAll(/<h3[^>]*>(.*?)<\/h3>/g)].map(m=>m[1]);
ok(main.join()==='The &lt;market&gt;,The city','reputation: a main heading for each place, in turn: '+main.join());
ok(rh.indexOf('Returned a lamp')<rh.indexOf('>The city<'),'reputation: a place keeps its own entries');
ok(rh.split('The &lt;market&gt;').length===2,'reputation: the section\'s own place is not repeated under people or deeds');
ok(rh.includes('Lake steps'),'reputation: another place is still named');
ok(rh.includes('WANTED')&&rh.includes('For &lt;theft&gt;')&&rh.includes('The &lt;Guard&gt;'),'reputation: posters and factions, escaped');
ok(rh.includes('Reward: 20 gems<')&&rh.includes('Reward: 1 gem<')&&rh.split('Reward:').length===3,'reputation: rewards in gems, none for 0');
ok(!/\b(19|20)\d\d\b|Dec |Jan /.test(rh),'reputation: no date is made from a round number');
ok(rh.includes('aria-valuenow="-100"')&&rh.includes('left:0%;width:50%'),'reputation: scores are clamped and bars centered on zero');
ok(rh.includes('left:50%;width:17.5%'),'reputation: a good score fills right of zero');
for(const bad of [null,undefined,'x',{},[],[null,7,'x'],[{}],[{id:'a',name:'A'}],[{name:'A',view:null}],[{name:'A',view:'x'}],[{name:'A',view:{}}],
  [{name:'A',view:{standing:'x',factions:'x',people:4,deeds:[null],wanted:{}}}]]){
  try{
    ok(!tab('reputation').visible({reputation:bad}),'reputation: nothing to show, no bookmark: '+JSON.stringify(bad));
    ok(html('reputation',{reputation:bad}).includes('class="j-empty"'),'reputation: nothing to show says so');
  }catch(e){fails.push('malformed reputation threw: '+JSON.stringify(bad)+': '+e.message)}
}
ok(html('reputation',{reputation:[{name:'A',view:{}},{name:'B',view:{deeds:[{text:'x',at:2}]}}]}).match(/<h3/g).length===1,'reputation: a place with nothing gets no heading');

// ---- Aritor: the people met in the city join the market's, under ids of their own; nothing until somebody is met
const person=(name,extra)=>({name,short:name.split(' ')[0],role:'a baker',details:[name+' bakes <early>.','Second.'],faction:'market',kind:'keeper',...extra});
const town={v:1,people:{ossi:person('Anso Orrin'),b:person('Mika <Fenn>'),c:person('Not Met')},ties:[{a:'ossi',b:'b',label:'saves crusts for',strength:3},{a:'ossi',b:'c',label:'knows',strength:1}]};
const cg=G.newGossip();cg.met={ossi:2,b:1};cg.ties={'b|ossi':1};
const rep={v:1,round:1,next:2,score:{crawler:-30},fac:{},bounty:{},deeds:[{id:1,k:'steal',by:'crawler',to:'b',key:'k1',t:'Wren took a <loaf>',w:-10,r:1,reach:0.5}]};
const aritor={v:1,gossip:cg,rep,book:town},withCity={...save,aritor};
const kept=JSON.stringify(aritor);
d=J.journalData(get(withCity));
ok(JSON.stringify(aritor)===kept,'aritor: the save is not changed');
ok(d.people.map(p=>p.id).join()==='ossi,teb,aritor:ossi,aritor:b','aritor: those met join the market\'s, ids apart: '+d.people.map(p=>p.id));
const anso=d.people[2];
ok(anso.name==='Anso Orrin'&&anso.met===2&&anso.learned.length===2&&anso.ties.length===1&&anso.mood===R.moodOf(anso.feel)&&anso.feel<0,'aritor: a profile the page can draw');
ok(d.web.nodes.some(n=>n.id==='aritor:b')&&d.web.edges.some(e=>e.a==='aritor:ossi'&&e.b==='aritor:b')&&new Set(d.web.nodes.map(n=>n.id)).size===d.web.nodes.length,'aritor: in the web too');
const place=d.reputation.find(x=>x.id==='aritor');
ok(place?.name==='Aritor'&&place.view.people.map(p=>p.name).join()==='Anso Orrin,Mika Fenn'&&place.view.deeds.length===1,'aritor: its own reputation section');
const cityHtml=html('people',d)+html('reputation',d);
for(const raw of ['<early>','<Fenn>','<loaf>','Not Met</h4>'])ok(!cityHtml.includes(raw),'aritor: '+raw+' got through');
d=J.journalData(get({aritor:{v:1,gossip:G.newGossip(),rep:{v:1},book:town}}));
ok(!d.people.length&&!d.reputation.length&&!tab('reputation').visible(d),'aritor: nothing shown before anyone is met');

// ---- who the crawler is in Aritor: a section of the You tab, escaped, and the city knows them by that name
const S=await load('src/aritor/self/self.js');
const me=S.surprise(()=>0.3);await S.fillIn(me,{rng:()=>0.3});me.made=true;
S.writeName(me,'Wilm Tester');S.writeAnswer(me,'family','a <goose> & me');await S.fillIn(me,{rng:()=>0.3});
const ariSave={...withCity,ariCrawler:me},ariKept=JSON.stringify(ariSave);
d=J.journalData(get(ariSave));
ok(d.you.ari?.name==='Wilm Tester'&&d.you.ari.secret===me.secret&&d.you.ari.ties.length===me.ties.length&&JSON.stringify(ariSave)===ariKept,'ari: read, not written');
const you=html('you',d);
ok(you.includes('In Aritor')&&you.includes('Wilm Tester')&&you.includes(G.esc(me.secret))&&you.includes('goose &amp; me')&&!you.includes('<goose>'),'ari: shown, escaped');
ok(!html('you',J.journalData(get({ariCrawler:{...me,made:false}}))).includes('In Aritor'),'ari: a half-made crawler is not shown');
// ---- Trade: the market purse, goods and prices from 'aritorTrade'; no bookmark until there is something to show
const trade=()=>tab('trade');
for(const none of [null,{},{v:2,setil:50},{v:1},{v:1,setil:0,visits:3,lots:[],mark:{},seen:{}},{v:1,setil:-4,lots:[['nothing',2]],seen:{nothing:{price:3}}}]){
  d=J.journalData(get({aritorTrade:none}));
  ok(!trade().visible(d),'trade: no bookmark for '+JSON.stringify(none));
  ok(html('trade',d).includes('class="j-empty"'),'trade: nothing to show says so');
}
const purse={v:1,setil:91,visits:2,lots:[['bread',2,2],['bread',1,0],['sword',1,9],['jecooth',3,0]],mark:{},
  seen:{wheat:{price:13,day:5,district:'harbor',title:'The <1st> of Somewhere'},bread:{price:7,day:5,district:'other',title:''},sword:{price:140,day:4,district:'__proto__',title:'x'}}};
const keptPurse=JSON.stringify(purse);
d=J.journalData(get({aritorTrade:purse}));
ok(JSON.stringify(purse)===keptPurse,'trade: the save is not changed');
ok(trade().visible(d)&&d.trade.purse==='1 gado, 3 duoa and 3 setil','trade: the purse in coins: '+d.trade?.purse);
const loaf=d.trade.goods.find(g=>g.id==='bread'),blade=d.trade.goods.find(g=>g.id==='sword');
ok(loaf.n===3&&loaf.left===1&&blade.left===null,'trade: goods added up, the oldest loaf sets the freshness');
ok(d.trade.seen.map(s=>s.title).join()==='Baker,Armorer'&&d.trade.seen[0].rows.length===2,'trade: prices by trade: '+d.trade.seen.map(s=>s.title));
const th=html('trade',d);
ok(th.includes('Short sword')&&th.includes('by the harbor')&&th.includes('1st')&&!th.includes('<1st>'),'trade: drawn and escaped');
ok(!th.includes('Silk')&&!th.includes('silk'),'trade: only what was seen is named');
ok(trade().visible(J.journalData(get({aritorTrade:{v:1,setil:1}}))),'trade: a purse alone shows it');

console.warn=warn;
if(fails.length){console.error([...new Set(fails)].slice(0,30).join('\n'));process.exit(1)}
console.log('journal_test ok');
