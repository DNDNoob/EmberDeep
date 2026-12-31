// node tools/journal_test.mjs  -- the journal's data (src/journal/data.js) and tabs, in node: empty and broken saves, a full save,
// escaping, nothing shown for what hasn't been found, and saves never changed. Run by tools/room_check.mjs.
import {readFileSync} from 'node:fs';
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
// most of what follows is about everything the journal can show; what it shows now (scope.js) has its own cases at the end
const jd=(g,live=null,place=null)=>J.journalData(g,live,place,J.SCOPES.all);
const tab=id=>J.JOURNAL_TABS.find(t=>t.id===id);
const html=(id,data)=>tab(id).blocks(data).join('');
const everything=data=>J.JOURNAL_TABS.filter(t=>t.visible(data)).map(t=>t.blocks(data).join('')).join('');

ok(J.JOURNAL_TABS.map(t=>t.id).join()==='you,quests,map,people,talks,nature,reputation,news,trade,discoveries,notes','the tabs, in order');
ok(new Set(J.JOURNAL_TABS.map(t=>t.order)).size===J.JOURNAL_TABS.length,'every tab has an order of its own');
// a bookmark's color and mark: a tab without its own would show a bare or borrowed bookmark
const {TAB_COLORS,MARKS}=await load('src/journal/ornament.js');
for(const t of J.JOURNAL_TABS)ok(TAB_COLORS[t.id]&&Object.hasOwn(MARKS,t.id),'bookmark: '+t.id+' needs a color and a mark (TAB_COLORS and MARKS in ornament.js)');
ok(/b\.style\.setProperty\('--markart','var\(--mark-'\+t\.id/.test(readFileSync(resolve(root,'src/journal/book.js'),'utf8'))&&readFileSync(resolve(root,'src/journal/style.js'),'utf8').includes('background:var(--markart)'),'bookmark: every tab is handed its mark');

// ---- empty saves
let d=jd(()=>null);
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
const KEYS=['name','up','wallet','deepest','best','crawler','bazaar','doorFieldwork','archive.doors','archive.floors','archive.mobs','ach','trophies','journalNotes','aritor','aritorTrade','ariSkills','ariCrawler','ariNews'];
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
      d=jd(k=>key===null||k===key?bad:null);
      everything(d);
      ok(Number.isFinite(d.you.level)&&Number.isFinite(d.you.gems),'broken: numbers stay numbers');
    }catch(e){fails.push('broken save threw: '+(key||'every key')+' = '+JSON.stringify(bad)+': '+e.message)}
  }
}
try{jd(()=>{throw new Error('storage is off')})}catch(e){fails.push('a store that throws: '+e.message)}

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
d=jd(get(shared),{depth:4,floor:'The Old Stonework',gems:12,shards:2,time:75});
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

// ---- the drawings: only what has been met or found gets a sketch, and the geometry under them
const {MARKET_LOOKS,episodeLooks}=await load('src/market-looks.js');
const O=await load('src/journal/ornament.js'),Ink=await load('src/journal/ink.js'),S=await load('src/journal/sketch.js');
const slots=h=>[...h.matchAll(/data-sketch="([^"]*)"/g)].map(m=>m[1]);
ok(!slots(blank).length&&!blank.includes('data-door='),'empty: nobody and nothing is sketched');
ok(slots(html('people',d)).join()==='person:ossi,person:teb','full: a portrait for each person met, and no one else');
ok(slots(html('discoveries',d)).join()==='mob:groundskeeper','full: a study for each creature seen; unknown ids have none');
ok(d.people[0].look===MARKET_LOOKS.ossi&&d.discoveries.seen.length===1&&d.discoveries.seen[0].name==='Groundskeeper','full: looks and creature ids come with the data');
ok((html('discoveries',d).match(/data-door="/g)||[]).length===d.discoveries.doors.length,'full: a door drawing for each door entered');
const designs=new Set(Object.values(DOOR_KINDS).map(k=>O.doorDesign(k.look)));
ok(designs.size<=12&&[...designs].every(n=>Number.isInteger(n)&&n>=0&&n<12)&&O.doorDesign('not-a-look')===0,'doors: at most twelve designs');
const cast=episodeLooks(7,3);
ok(cast.length===3&&JSON.stringify(episodeLooks(7,1)[0])===JSON.stringify(cast[0])&&new Set(cast.map(c=>c.seed)).size===3,'an episode\'s cast keeps its looks');
const line=Ink.spline([[0,0],[40,0],[40,40]],4);
ok(line[0].join()==='0,0'&&line.at(-1).join()==='40,40'&&line.every(p=>p.every(Number.isFinite)),'ink: a spline runs from its first point to its last');
ok(Ink.ragged([[0,0],[100,0],[100,100]],()=>0.5,0.2,2).every(p=>p.every(Number.isFinite)),'ink: a ragged edge stays finite');
{ // a bright square on a dark ground: its four sides are traced, its flat middle is not
  const W=64,mag=new Float32Array(W*W),dx=new Float32Array(W*W),dy=new Float32Array(W*W);
  for(let i=12;i<52;i++){for(const [x,y,gx,gy] of [[i,12,0,1],[i,51,0,1],[12,i,1,0],[51,i,1,0]]){mag[y*W+x]=1;dx[y*W+x]=gx;dy[y*W+x]=gy}}
  const found=S.chains(mag,dx,dy,W,W,0.3,0.5);
  ok(found.length>0&&found.length<12&&found.every(l=>l.pts.every(([x,y])=>x===12||x===51||y===12||y===51)),'sketch: edges become a few lines along the edges');
  ok(!S.chains(new Float32Array(W*W),dx,dy,W,W,0.3,0.5).length,'sketch: nothing to trace, no lines');
  const px=new Uint8Array(W*W*4).map((_,i)=>i%4===3?255:i<W*W*2?200:40);
  const groups=m=>{const g=S.colorGroups(px,m,2);for(;;){const s=g.next();if(s.done)return s.value}};
  ok(groups(new Uint8Array(W*W).fill(1)).length===2&&!groups(new Uint8Array(W*W)).length,'sketch: color groups');
}
// ---- who knows whom: a crowd is drawn place by place, ten heads at most, everyone once
{ const {webParts}=await import('../src/journal/people.js');
  const nodes=[...Array.from({length:6},(_,i)=>({id:'m'+i,name:'M'+i})),...Array.from({length:25},(_,i)=>({id:'aritor:c'+i,name:'C'+i}))],edges=[{a:'m0',b:'m5'},{a:'aritor:c0',b:'aritor:c24'}];
  const parts=webParts({nodes,edges});
  ok(parts.length===4&&parts.every(x=>x.nodes.length<=10)&&new Set(parts.flatMap(x=>x.nodes.map(n=>n.id))).size===31,'web: split into drawings everyone is in once: '+parts.map(x=>x.nodes.length));
  ok(parts[0].label==='in the market'&&parts[1].label==='in Aritor, 1 of 3'&&parts[1].edges.length===1&&parts[0].edges.length===1,'web: by place, friends kept together');
  ok(webParts({nodes:nodes.slice(0,10),edges}).length===1,'web: ten make one drawing');
}
// ---- Aritor: the people met in the city join the market's, under ids of their own; nothing until somebody is met
const person=(name,extra)=>({name,short:name.split(' ')[0],role:'a baker',details:[name+' bakes <early>.','Second.'],faction:'market',kind:'keeper',...extra});
const town={v:1,people:{ossi:person('Anso Orrin'),b:person('Mika <Fenn>'),c:person('Not Met')},ties:[{a:'ossi',b:'b',label:'saves crusts for',strength:3},{a:'ossi',b:'c',label:'knows',strength:1}]};
const cg=G.newGossip();cg.met={ossi:2,b:1};cg.ties={'b|ossi':1};
const rep={v:1,round:1,next:2,score:{crawler:-30},fac:{},bounty:{},deeds:[{id:1,k:'steal',by:'crawler',to:'b',key:'k1',t:'Wren took a <loaf>',w:-10,r:1,reach:0.5}]};
const aritor={v:1,gossip:cg,rep,book:town},withCity={...save,aritor};
const kept=JSON.stringify(aritor);
d=jd(get(withCity));
ok(JSON.stringify(aritor)===kept,'aritor: the save is not changed');
ok(d.people.map(p=>p.id).join()==='ossi,teb,aritor:ossi,aritor:b','aritor: those met join the market\'s, ids apart: '+d.people.map(p=>p.id));
const anso=d.people[2];
ok(anso.name==='Anso Orrin'&&anso.met===2&&anso.learned.length===2&&anso.ties.length===1&&anso.mood===R.moodOf(anso.feel)&&anso.feel<0,'aritor: a profile the page can draw');
ok(d.web.nodes.some(n=>n.id==='aritor:b')&&d.web.edges.some(e=>e.a==='aritor:ossi'&&e.b==='aritor:b')&&new Set(d.web.nodes.map(n=>n.id)).size===d.web.nodes.length,'aritor: in the web too');
const place=d.reputation.find(x=>x.id==='aritor');
ok(place?.name==='Aritor'&&place.view.people.map(p=>p.name).join()==='Anso Orrin,Mika Fenn'&&place.view.deeds.length===1,'aritor: its own reputation section');
const cityHtml=html('people',d)+html('reputation',d);
for(const raw of ['<early>','<Fenn>','<loaf>','Not Met</h4>'])ok(!cityHtml.includes(raw),'aritor: '+raw+' got through');
d=jd(get({aritor:{v:1,gossip:G.newGossip(),rep:{v:1},book:town}}));
ok(!d.people.length&&!d.reputation.length&&!tab('reputation').visible(d),'aritor: nothing shown before anyone is met');

// ---- who the crawler is in Aritor: a section of the You tab, escaped, and the city knows them by that name
const Who=await load('src/aritor/self/self.js');
const me=Who.surprise(()=>0.3);await Who.fillIn(me,{rng:()=>0.3});me.made=true;
Who.writeName(me,'Wilm Tester');Who.writeAnswer(me,'family','a <goose> & me');await Who.fillIn(me,{rng:()=>0.3});
const ariSave={...withCity,ariCrawler:me},ariKept=JSON.stringify(ariSave);
d=jd(get(ariSave));
ok(d.you.ari?.name==='Wilm Tester'&&d.you.ari.secret===me.secret&&d.you.ari.ties.length===me.ties.length&&JSON.stringify(ariSave)===ariKept,'ari: read, not written');
const you=html('you',d);
ok(you.includes('In Aritor')&&you.includes('Wilm Tester')&&you.includes(G.esc(me.secret))&&you.includes('goose &amp; me')&&!you.includes('<goose>'),'ari: shown, escaped');
ok(!html('you',jd(get({ariCrawler:{...me,made:false}}))).includes('In Aritor'),'ari: a half-made crawler is not shown');
// the same identity where the journal is all about Ari: under their Ari name, above what the city says
d=J.journalData(get(ariSave),null,null,J.SCOPES.ari);
const mine=html('you',d);
ok(d.you.name==='Wilm Tester'&&mine.startsWith('<h3 class="j-h j-keep">Wilm Tester</h3>')&&!mine.includes('<span>Name</span>'),'ari scope: headed by their name in Ari');
ok(mine.indexOf(G.esc(me.secret))>0&&mine.indexOf(G.esc(me.secret))<mine.indexOf('>In Aritor<')&&mine.includes('goose &amp; me')&&!mine.includes('<goose>'),'ari scope: who they are, above what the city says, escaped');
ok(html('you',J.journalData(get({ariCrawler:me}),null,null,J.SCOPES.ari)).includes(G.esc(me.secret)),'ari scope: shown even before the city has anything to say');
ok(!html('you',J.journalData(get({...withCity,ariCrawler:{...me,made:false}}),null,null,J.SCOPES.ari)).includes(G.esc(me.secret)),'ari scope: a half-made crawler is not shown');
// ---- the map: its arithmetic, what it names and what it never names, and no tab before a visit
const Geo=await load('src/journal/maps/geom.js'),Facts=await load('src/journal/maps/aritor-facts.js'),{MAPS}=await load('src/journal/maps/index.js');
ok(!tab('map').visible(jd(()=>null)),'map: no bookmark before a visit');
ok(!tab('map').visible(jd(get({'archive.doors':{kiln:{}},doorFieldwork:{aritor:{}}}))),'map: nor for other doors');
for(const save of [{'archive.doors':{aritor:{}}},{aritor:{v:1}},{doorFieldwork:{aritor:{returned:true}}}])ok(tab('map').visible(jd(get(save))),'map: shown after a visit: '+Object.keys(save));
ok(tab('map').visible(jd(()=>null,null,{id:'aritor',x:0,z:0,yaw:0})),'map: shown while there');
ok(!tab('map').visible(jd(()=>null,null,{id:'nowhere'})),'map: a place without a map offers none');
const view={cx:120,cz:-40,s:.37,w:900,h:600};
for(const [x,z] of [[0,0],[-3100,2500],[2800,-2700]]){const [a,b]=Geo.toWorld(view,...Geo.toScreen(view,x,z));ok(Math.hypot(a-x,b-z)<1e-6,'map: screen and world are each other\'s inverse')}
ok(Geo.toScreen(view,120,-40).join()==='450,300'&&Geo.toScreen(view,220,-40)[0]>450&&Geo.toScreen(view,120,60)[1]>300,'map: east is right, south is down');
{const v={cx:0,cz:0,s:1,w:100,h:100},before=Geo.toWorld(v,20,80);Geo.zoomAt(v,3,20,80,.1,10);const after=Geo.toWorld(v,20,80);ok(v.s===3&&Math.hypot(after[0]-before[0],after[1]-before[1])<1e-9,'map: zoom holds the point under the pointer')}
{const land=[[0,0],[10,0],[10,10],[0,10]];
  ok(Geo.onWater(land,[12,2,20,4])&&!Geo.onWater(land,[2,2,4,4])&&!Geo.onWater(land,[8,2,14,4])&&!Geo.onWater(land,[-5,4,15,6])&&!Geo.onWater(land,[-5,-5,15,15]),'map: lettering knows open water from land')}
ok(Geo.placeLabels([{n:1,boxes:[[0,0,10,10]]},{n:2,boxes:[[5,5,15,15]]},{n:3,boxes:[[20,0,30,10]]},{n:4,boxes:[[40,40,50,50]]}],{reserved:[[41,41,42,42]]}).map(l=>l.n).join()==='1,3','map: labels never lie on one another or on what is reserved');
const {buildPlan,planQueries}=await load('src/aritor/plan.js'),M2=await load('src/aritor/map.js'),P=planQueries(await buildPlan(7));
for(const aspect of [.65,1,1.45,2.1]){
  const b=Facts.bounds(aspect);
  ok(Math.abs((b.x1-b.x0)/(b.z1-b.z0)-aspect)<1e-6,'map: the sheet has the shape asked for');
  const marks=[...Object.values(M2.PLACES),...M2.BELLS.map(([x,z])=>({x,z})),...M2.WELLS.map(([x,z])=>({x,z})),...M2.SCHOOLS,M2.GATE,M2.APEX,...Facts.places(P),...Facts.stores(P)];
  ok(marks.every(p=>Geo.inside(b,p.x,p.z)),'map: every landmark is on the sheet at '+aspect);
}
for(const aspect of [.4,.55,.65]){
  const b=Facts.bounds(aspect),h=Facts.home(aspect);
  ok(Math.abs((h.x1-h.x0)/(h.z1-h.z0)-aspect)<1e-6&&h.x0>=b.x0&&h.x1<=b.x1&&h.z0>=b.z0&&h.z1<=b.z1,'map: a tall page opens on a part of the sheet of its own shape, at '+aspect);
  const east=[...M2.WALL,...M2.COAST.filter(p=>p[0]>M2.GATE.x)].map(p=>p[0]),city=Math.max(...east)-Math.min(...east);
  ok(h.x1-h.x0<b.x1-b.x0&&city>=(h.x1-h.x0)*.9&&[...M2.WALL.map(([x,z])=>({x,z})),...M2.BELLS.map(([x,z])=>({x,z})),...Facts.places(P)].every(p=>Geo.inside(h,p.x,p.z)),'map: there the city is larger and all of it shows, at '+aspect);
}
ok(JSON.stringify(Facts.home(1.45))===JSON.stringify(Facts.bounds(1.45)),'map: a wide page opens on the whole sheet');
const mid=id=>{const p=P.place(id);return Facts.locate(P,p.x+4,p.z+4)};
ok(mid('library').district==='College Quarter'&&/Library of Aritor/.test(mid('library').text),'map: at the library: '+mid('library').text);
ok(mid('barbitseum').district==='Arena Quarter','map: at the Barbitseum: '+mid('barbitseum').text);
const fish=P.markets.find(m=>m.trade==='fish');ok(Facts.locate(P,fish.x,fish.z).text==='You are in the Harbor, near the Fish Market.','map: at the fish market: '+Facts.locate(P,fish.x,fish.z).text);
{const t=Facts.locate(P,-3600,-600).text;ok(/west of the West Gate/.test(t)&&t.split('West Gate').length===2,'map: beyond the wall, the gate said once: '+t)}
ok(/Koran Lake/.test(Facts.locate(P,-1500,2500).text),'map: out on the lake');
const model={lake:{x:0,z:3000}},said=[...MAPS[0].labels(P,model).map(l=>l.text),...Facts.places(P).map(p=>p.name),...Facts.stores(P).map(p=>p.name),...Facts.districtLabels(P).map(d=>d.name),Facts.locate(P,P.den.x,P.den.z).text,
  ...P.places.map(p=>Facts.locate(P,p.x,p.z).text)].join(' | ');
ok(Facts.places(P).length>12&&Facts.stores(P).length>100&&Facts.districtLabels(P).length>=8,'map: it has names to show');
const secret=/agravosk|dragon|aritea|guard|\bcourt\b|\bden\b|trail|poster|wanted/i;
// (the Dragon Post says so over its doors: those two words only)
const open_=said.replace(/\bDragon Post\b/g,'');ok(!secret.test(open_),'map: nothing hidden is named: '+open_.match(secret)?.[0]);

const {CIVIC}=await load('src/aritor/civic-sites.js'),civicNames=CIVIC.filter(c=>c.built).map(c=>c.name);
for(const o of Facts.others(P).filter(o=>o.p.id==='civic')){const p=P.places.find(p=>p.id==='civic'&&p.name===o.name&&p.x===o.p.x&&p.z===o.p.z);ok(p&&o.w===p.w&&o.d===p.d&&o.p.yaw===p.yaw&&!o.round,'map: a civic building on its own ground: '+o.name)}
ok(civicNames.every(n=>MAPS[0].labels(P,model).some(l=>l.text===n)),'map: every civic building is named');

// buildings the city adds later show by themselves; what must never be on the map never is
const added=[['barracks',{w:60,d:30}],['temple',{w:40,d:50,name:'Temple of the Tide'}],['guildhall',{w:30,d:20,name:"Coopers' Guild Hall"}],['bathhouse',{w:36,d:24}],['playhouse',{r:20}],['cemetery',{w:80,d:60}]];
const banned=[['dragon',{w:9,d:9,name:'The Dragon'}],['clearing',{r:7}],['house',{w:9,d:9,name:"The Dragon's Rest"}],['catacombs',{w:8,d:8}],['chapel',{w:8,d:8,leads:'catacombs'}],['well2',{w:2,d:2,catacombEntrance:true,name:'Old Shaft'}],
  ['court',{w:28,d:45,name:'Aritea\'s Court'}],['shrine',{w:8,d:8,name:'Quiet Shrine',hidden:true}],['vault',{w:8,d:8,name:'Vault',secret:true}],['event',{w:8,d:8,name:'A Street Event'}]];
const grown={...P,places:[...P.places,...[...added,...banned].map(([id,e],i)=>({id,x:200+i*90,z:-300,y:0,yaw:0,...e}))]};
for(const k of ['curios','den','civic','deep','under'])Object.defineProperty(grown,k,{get(){fails.push('map: read P.'+k)}});
const newNames=['Barracks','Temple of the Tide',"Coopers' Guild Hall",'Bathhouse','Playhouse','Cemetery'],shown=MAPS[0].labels(grown,model).map(l=>l.text);
for(const n of newNames)ok(shown.includes(n),'map: a new building is named: '+n);
// (and the plan's own before them: the civic buildings that are built, each with its real ground, then what stands on the hills)
const hillNames=M2.HILLS.filter(h=>h.mark).map(h=>({rotunda:'Rotunda',citadel:'Citadel',beacon:'Beacon'})[h.mark]);
const of=late=>CIVIC.filter(c=>c.built&&!!c.infill===late).map(c=>c.name);   // (those put into the finished city, infill.js, come after the hills)
ok(Facts.others(grown).map(o=>o.name).join()===[...of(false),...hillNames,...of(true),...newNames].join()&&Facts.others(grown).find(o=>o.name==='Cemetery').open,'map: and drawn plainly, a burial ground as open ground');
ok(Facts.buildings(grown).length===P.places.length-CIVIC.filter(c=>!c.built).length+added.length,'map: nothing hidden is drawn');
ok(Facts.locate(grown,200,-300).text.includes('the Barracks'),'map: and one is said to be near it: '+Facts.locate(grown,200,-300).text);
for(const [i,[id]] of banned.entries()){const x=200+(added.length+i)*90,t=Facts.locate(grown,x,-300).text;ok(!/dragon|catacomb|clearing|Aritea|Shrine|Vault|Shaft|Event/i.test((t+' | '+shown.join(' | ')).replace(/\bDragon Post\b/g,'')),'map: never named: '+id)}
for(const f of ['aritor.js','aritor-facts.js','aritor-paint.js','view.js'])ok(!/\.(curios|den|beats)\b|ARITEA_COURT/.test(readFileSync(resolve(root,'src/journal/maps',f),'utf8')),'map: '+f+' reads nothing hidden');

{const up=new Set(P.props.flat().filter(p=>p.form==='hung').map(p=>Facts.signName(p.key.replace(/^h\./,'')))),lettered=Facts.namedRoads(P).map(r=>r.name);
  ok(lettered[0]===Facts.RING_NAME&&lettered.every(n=>up.has(n)),'map: only the streets with boards of their own in the city are lettered: '+lettered)}
// ---- Trade: the market purse, goods and prices from 'aritorTrade'; no bookmark until there is something to show
const trade=()=>tab('trade');
for(const none of [null,{},{v:2,setil:50},{v:1},{v:1,setil:0,visits:3,lots:[],mark:{},seen:{}},{v:1,setil:-4,lots:[['nothing',2]],seen:{nothing:{price:3}}}]){
  d=jd(get({aritorTrade:none}));
  ok(!trade().visible(d),'trade: no bookmark for '+JSON.stringify(none));
  ok(html('trade',d).includes('class="j-empty"'),'trade: nothing to show says so');
}
const purse={v:1,setil:91,visits:2,lots:[['bread',2,2],['bread',1,0],['sword',1,9],['jecooth',3,0]],mark:{},
  seen:{wheat:{price:13,day:5,district:'harbor',title:'The <1st> of Somewhere'},bread:{price:7,day:5,district:'other',title:''},sword:{price:140,day:4,district:'__proto__',title:'x'}}};
const keptPurse=JSON.stringify(purse);
d=jd(get({aritorTrade:purse}));
ok(JSON.stringify(purse)===keptPurse,'trade: the save is not changed');
ok(trade().visible(d)&&d.trade.purse==='1 gado, 3 duoa and 3 setil','trade: the purse in coins: '+d.trade?.purse);
const loaf=d.trade.goods.find(g=>g.id==='bread'),blade=d.trade.goods.find(g=>g.id==='sword');
ok(loaf.n===3&&loaf.left===1&&blade.left===null,'trade: goods added up, the oldest loaf sets the freshness');
ok(d.trade.seen.map(s=>s.title).join()==='Baker,Armorer'&&d.trade.seen[0].rows.length===2,'trade: prices by trade: '+d.trade.seen.map(s=>s.title));
const th=html('trade',d);
ok(th.includes('Short sword')&&th.includes('by the harbor')&&th.includes('1st')&&!th.includes('<1st>'),'trade: drawn and escaped');
ok(!th.includes('Silk')&&!th.includes('silk'),'trade: only what was seen is named');
ok(trade().visible(jd(get({aritorTrade:{v:1,setil:1}}))),'trade: a purse alone shows it');
ok(!th.includes('Where goods come from'),'trade: no places until news names them');
const read={v:1,regions:{attaria:{state:'few',title:'3rd <of> Ada'},moon:{state:'few'},nefar:{state:'__proto__'}}};
ok(!html('trade',jd(get({aritorTrade:read}))).includes('Very little is coming'),'trade: a newcomer is not told how much arrives');
d=jd(get({aritorTrade:read,ariSkills:{v:1,xp:{merchant:60}}}));
const places=html('trade',d);
ok(trade().visible(d)&&d.trade.regions.length===1,'trade: a place read about shows the tab');
ok(places.includes('Where goods come from')&&places.includes('Attaria')&&places.includes('Wide grain fields')&&places.includes('wheat')&&places.includes('Very little is coming')&&places.includes('3rd')&&!places.includes('<of>'),'trade: the place, its land, what it sends and how it stood: '+places);
ok(!places.includes('Nefar')&&!places.includes('Prices you have seen'),'trade: only what was read is named');

// the merchant's rank on top; the news is no longer here
d=jd(get({ariSkills:{v:1,xp:{merchant:160}},aritorTrade:{v:1,setil:5,paper:{title:'Market day 2',stories:[{head:'Old',text:'Gone.',lines:[]}]}}}));
const ranked=html('trade',d);
ok(trade().visible(d)&&d.trade.merchant.rank===2&&d.trade.merchant.title==='Trader'&&d.trade.merchant.next.at===300,'trade: the merchant rank');
ok(ranked.includes('160 of 300 to Merchant')&&ranked.includes('Next you will see')&&!ranked.includes('last news')&&!ranked.includes('Gone.'),'trade: rank drawn, an old save\'s paper dropped: '+ranked);
ok(ranked.indexOf('Merchant')<ranked.indexOf('Purse'),'trade: the rank comes first');
ok(html('trade',jd(get({ariSkills:{v:1,xp:{merchant:1e6}}}))).includes('nothing left to learn'),'trade: the last rank');
{const h=html('you',J.journalData(get({ariSkills:{v:1,xp:{smithing:160,persuasion:40}},aritorTrade:{v:1,setil:5}}),null,null,J.SCOPES.ari));ok(/At the workbench/.test(h)&&/rank 2, Journeyman smith/.test(h)&&/160 of 300/.test(h)&&!/Tailoring|Persuasion/.test(h),'you: the crafts one has tried')}
// a peddler's head start shows here as it does at the market, and alone is no reason for the tab
const peddler={...me,answers:{...me.answers,work:'a peddler'}};
d=jd(get({ariCrawler:peddler,aritorTrade:{v:1,setil:1}}));
ok(d.trade?.merchant.rank===1&&d.trade.merchant.title==='Peddler','trade: a peddler starts at rank 1');
ok(!jd(get({ariCrawler:peddler})).trade,'trade: a head start alone shows no tab');
// ---- Conversations: the ways told and what was said, newest first
{
  const talks=()=>tab('talks'),B=await load('src/aritor/people/talk-book.js');
  let clock=0,saved=null;const book=B.createTalkBook({save:v=>saved=JSON.parse(JSON.stringify(v)),now:()=>clock});
  const by={name:'Maren <Oakes>',role:'a baker'},pim={name:'Pim',role:''},at={where:'the Harbor',when:'the 3rd of Ada'};
  // a hello alone is not a talk, and nothing is heard from somebody who was not spoken to
  book.greet('by:1','Stones, what?');book.heard('by:1','Well?');ok(saved===null,'talks: a hello alone is not kept');
  book.said('by:1',by,'  Where is <b>the\nbarber</b>?',at);book.heard('by:1','Left at the well.');book.heard('by:1','They look tired.',{aside:true});
  ok(saved.talks.length===1&&saved.talks[0].lines.map(l=>l.w).join()==='them,me,them,of'&&saved.talks[0].lines[1].t==='Where is <b>the barber</b>?','talks: the hello, the words and the answer: '+JSON.stringify(saved));
  ok(Object.keys(saved.talks[0]).join()==='name,role,where,when,lines'&&!JSON.stringify(saved).includes('by:'),'talks: nothing kept of somebody passing by but the talk');
  book.way({to:'the barber',text:'Left at the <well>.',from:'Kiln Street'},by,at);
  clock+=1000;book.said('ossi',pim,'Good day.',at);book.heard('ossi','And to you.');clock+=1000;book.said('by:1',by,'Thanks.',at);
  ok(saved.talks.map(t=>t.name).join()==='Pim,Maren <Oakes>'&&saved.talks[1].lines.length===5,'talks: back to the first within minutes is the same talk, and the newest');
  clock+=5*60e3;book.said('by:1',by,'Me again.',at);ok(saved.talks.length===3,'talks: later is another talk');
  book.way({to:'the bathhouse',text:'Up the hill.',from:''},pim,at);book.way({to:'the barber',text:'Right at the well.',from:'Kiln Street'},pim,at);
  ok(saved.ways.map(w=>w.text).join()==='Up the hill.,Right at the well.','talks: the same way asked again takes the old one\'s place');
  const kept=JSON.stringify(saved),d=J.journalData(get({ariTalks:saved})),h=html('talks',d),pos=w=>h.indexOf(w);
  ok(JSON.stringify(saved)===kept&&talks().visible(d)&&d.visited&&!talks().visible(J.journalData(get({}))),'talks: a bookmark once something is said, and the save not changed');
  ok(pos('The way there')>=0&&pos('The way there')<pos('The barber')&&pos('The barber')<pos('The bathhouse')&&pos('The bathhouse')<pos('What was said')&&pos('Me again')<pos('Thanks.')&&pos('Thanks.')<pos('Good day.'),'talks: ways first, newest first: '+h);
  ok(!/<b>the|<Oakes>|<well>/.test(h)&&h.includes('Asked by Kiln Street, in the Harbor. Told by Pim, the 3rd of Ada.'),'talks: words are only words, and where they were asked: '+h);
  ok(J.JOURNAL_TABS.every(t=>(t.mark||t.name).length<=11),'a bookmark has no room for a long name');
  {const q=B.createTalkBook({now:()=>0});q.said('a',{name:'A',role:'a carter in the Market Quarter'},'word '.repeat(300),{where:'the Market Quarter',when:'x'});const t=q.data().talks[0].lines[0].t,g=html('talks',J.journalData(get({ariTalks:q.data()})));
    ok(t.length<=B.LIMITS.text&&t.endsWith('word\u2026'),'talks: cut at a whole word: '+t.slice(-20));ok(g.includes('A carter, in the Market Quarter, x.'),'talks: the quarter is told once: '+g)}
  ok(html('talks',J.journalData(get({}))).includes('class="j-empty"'),'talks: the empty chapter says what will be there');
  ok(!d.people.some(p=>/Maren|Pim/.test(p.name)),'talks: nobody becomes a person of the book by talking');
  // the caps, and saves that make no sense
  for(let i=0;i<60;i++){clock+=5*60e3;book.said('p'+i,{name:'P'+i,role:''},'Hello '+i,at);for(let k=0;k<30;k++)book.heard('p'+i,'Line '+k+' '+'x'.repeat(900));book.way({to:'place '+i,text:'Go '+i,from:''},pim,at)}
  const L=B.LIMITS;ok(saved.talks.length===L.talks&&saved.ways.length===L.ways&&saved.talks.every(t=>t.lines.length<=L.lines&&t.lines.every(l=>l.t.length<=L.text))&&saved.talks.at(-1).name==='P59'&&saved.ways.at(-1).to==='place 59','talks: the oldest go first');
  ok(JSON.stringify(saved).length<175e3,'talks: a full book stays small: '+JSON.stringify(saved).length);
  ok(JSON.stringify(B.cleanTalks(saved))===JSON.stringify(saved),'talks: a good save is read as it was written');
  for(const bad of [null,1,'x',[],{v:2,talks:[{}]},{v:1,talks:'x',ways:{}},{v:1,talks:[null,3,{name:'A'},{name:'A',lines:[null,{w:'evil',t:'x'},{w:'me',t:5}]},{lines:[{w:'me',t:'x'}]}],ways:[null,{to:'a'},{to:{},text:'x',name:'y'}],notes:-4}]){
    const c=B.cleanTalks(bad);ok(!c.talks.length&&!c.ways.length&&c.notes===0,'talks: a broken save is empty: '+JSON.stringify(bad));html('talks',J.journalData(get({ariTalks:bad})))}
}
// ---- News: what was heard, current and older, and the talk of the town
{
  const news=()=>tab('news'),me={name:'Maren <Oakes>',role:'a tavern keeper by the harbor'};
  const e=(t,o)=>({t,head:'Head '+t,text:'Text '+t+'.',kind:'news',source:'the market crier',by:me,n:2,latest:2,seen:200,stage:0,now:true,...o});
  const book={v:1,stories:[e('1.a',{now:false,kind:'rumor',source:'a street singer'}),
    e('1.b',{kind:'rumor',source:'a harbor pilot',trust:'seldom wrong',n:12,latest:12,also:[{name:'the news board',role:''},{name:'Bo',role:'a porter'}],lines:['Iron up in 3 to 6 days (40%)']}),
    e('1.c',{by:{name:'the news board',role:''},status:'it has begun',n:12,latest:14,lines:['<i> will ease']})],town:[{text:'Bo told me: <a ferry>.',name:'Pim',role:'a dealer',n:3},{text:'Later talk.',name:'Bo',role:'',n:4}]};
  const kept=JSON.stringify(book),d=J.journalData(get({ariNews:book})),h=html('news',d);
  ok(JSON.stringify(book)===kept,'news: the save is not changed');
  ok(news().visible(d)&&d.visited&&!news().visible(J.journalData(get({}))),'news: a bookmark once something is heard');
  ok(news().visible(J.journalData(get({}),null,{id:'aritor',x:0,z:0,yaw:0}))&&html('news',J.journalData(get({}))).includes('class="j-empty"'),'news: the empty chapter says what will be there');
  const at=w=>h.indexOf(w);
  ok(at('News and rumors')>=0&&at('News and rumors')<at('Head 1.c')&&at('Head 1.c')<at('Head 1.b')&&at('Head 1.b')<at('Older news')&&at('Older news')<at('Head 1.a')&&at('Head 1.a')<at('Talk of the town')&&at('Later talk')<at('ferry'),'news: current newest first, then older, then the town: '+h);
  ok(h.includes('Rumor, from a harbor pilot (seldom wrong). Told by Maren  Oakes, a tavern keeper by the harbor, market day 12. Also from the news board and Bo.'),'news: who told it: '+h);
  ok(h.includes('<small>News. Read on the news board, market day 14.</small>')&&!h.includes('market crier'),'news: no source on news: '+h);
  ok(h.includes('Read on the news board, market day 14.')&&h.includes('It has begun, you heard on market day 14.')&&h.includes('Iron up in 3 to 6 days (40%)')&&h.split('In brackets: how likely it is.').length===2,'news: the later part and the forecast lines');
  ok(!h.includes('<i>')&&!h.includes('<a ferry>')&&h.includes('Pim, a dealer, market day 3.'),'news: escaped');
  // had from somebody they know: that name is told too, and escaped; an entry from before has no such words
  const had=html('news',J.journalData(get({ariNews:{v:1,stories:[e('1.e',{by:{...me,from:'Hedda <Cole>'},n:14,latest:14})]}})));
  ok(had.includes('Told by Maren  Oakes, a tavern keeper by the harbor, who heard it from Hedda  Cole, market day 14.')&&!h.includes('who heard it'),'news: who the teller had it from: '+had);
  // no thread shows, and for a newcomer no forecast
  ok(!/1\.[abc]/.test(h.replace(/(Head|Text) 1\.[abc]/g,'')),'news: no thread shows');
  const newcomer=html('news',J.journalData(get({ariNews:{v:1,stories:[e('1.d',{lines:[]})]}})));
  ok(!/%|will go|days?\b/.test(newcomer.replace(/market day \d+/g,'')),'news: a newcomer sees no forecast: '+newcomer);
}

// ---- what the journal shows now: Ari alone (scope.js). Nothing from the maze or the market, whatever the saves hold, and no save touched
{
  ok(J.SHOWN===J.SCOPES.ari,'scope: the journal is all about Ari');
  const ari=(s,place=null,live=null)=>J.journalData(get(s),live,place);
  const tabs=data=>J.JOURNAL_TABS.filter(t=>t.visible(data)).map(t=>t.id).join();
  d=ari({});
  ok(tabs(d)==='you,notes','ari, before a visit: You and Notes only: '+tabs(d));
  const first=html('you',d);
  ok(first.includes('j-invite')&&!/aritor|\bari\b|door|city|lake/i.test(first.replace(/<[^>]+>/g,' ')),'ari, before a visit: an inviting line that names nothing: '+first);
  const full={...save,aritor,aritorTrade:purse,ach:{...save.ach,aritorRing:Date.UTC(2026,2,3)},
    aritorNature:{v:1,seen:{froughter:{where:'in the Harbor',at:5},padayipm:{where:'in the Noble Quarter, near the Palace',at:6}}}};
  const keptAll=JSON.stringify(full);
  d=ari(full,null,{depth:4,floor:'The Old Stonework',gems:12,shards:2,time:75});
  ok(JSON.stringify(full)===keptAll,'ari: saves are not changed, and the hidden ones are all still there');
  ok(tabs(d)==='you,map,people,talks,nature,reputation,news,trade,discoveries,notes'&&!tab('quests').visible(d),'ari: the tabs with something of Ari in them: '+tabs(d));
  ok(d.discoveries.achievements.map(a=>a.title).join()===ACHIEVEMENTS.aritorRing.title,'ari: only the city\'s own achievement');
  ok(!tab('discoveries').visible(ari({...full,ach:save.ach})),'ari: no Discoveries bookmark for the maze\'s');
  const page=everything(d).replace(/<textarea[\s\S]*?<\/textarea>/g,'');
  const hidden=[...Object.values(DOOR_KINDS).filter(k=>k.id!=='aritor').map(k=>G.esc(k.name)),...Object.entries(ACHIEVEMENTS).filter(([id])=>id!=='aritorRing').map(([,a])=>G.esc(a.title)),
    ...BOSS_DEFS.map(b=>G.esc(b.name)),...Object.values(R.PERSONAS).map(p=>G.esc(p.name)),'Wren &lt;b','Teb lost his lamp','Ivo Reed','Salt ','Groundskeeper','Old Stonework','Gems','Crawler','Depth','person:ossi"','person:teb"','data-door=','mob:','in the market'];
  for(const h of hidden)ok(!page.includes(h),'ari: nothing from the market or the maze: '+h);
  ok(d.people.every(p=>p.id.startsWith('aritor:'))&&d.reputation.map(p=>p.id).join()==='aritor'&&d.maps.join()==='aritor','ari: only the city\'s people, name and map');
  const you=html('you',d);
  for(const t of ['Ana &lt;x&gt;','Standing in the city','1 gado, 3 duoa and 3 setil','People met','Plants and animals sketched','Visits'])ok(you.includes(t),'ari: You shows '+t);
  ok(d.you.city.met===2&&d.you.city.sketched===2&&d.you.city.visits===2&&d.you.ari===null,'ari: its numbers are the saves\' own');
  const fresh=ari({'archive.doors':{aritor:{}}});
  ok(tabs(fresh)==='you,map,people,talks,nature,news,notes'&&html('you',fresh).includes('does not know you yet')&&html('nature',fresh).includes('class="j-empty"'),'ari, just visited: '+tabs(fresh));
  ok(tab('nature').visible(ari({},{id:'aritor',x:0,z:0,yaw:0}))&&tab('people').visible(ari({},{id:'aritor',x:0,z:0,yaw:0})),'ari: the chapters open while there');
  // and the other setting still shows the rest
  const all=jd(get(full));
  ok(tabs(all)==='you,quests,map,people,talks,nature,reputation,news,trade,discoveries,notes'&&everything(all).includes('Wren')&&all.you.level===4,'all: everything is still there to be turned back on');

  // ---- Nature: the species, the save and the finding rules
  const {SPECIES,speciesById}=await load('src/journal/nature-species.js'),{cleanNature,NATURE_KEY}=await load('src/journal/nature-data.js');
  const {ASSETS}=await load('src/assets/index.js');
  ok(new Set(SPECIES.map(s=>s.id)).size===SPECIES.length&&SPECIES.every(s=>s.name&&s.note&&ASSETS[s.asset]&&(s.kind==='plant'||s.kind==='animal')),'nature: every species has a note and a catalog model');
  ok(!/agravosk|dragon|curio/i.test(JSON.stringify(SPECIES.filter(s=>s.id!=='dragon')))&&!speciesById('nothing'),'nature: neither the metal dragon nor any curio is a species');
  for(const bad of [null,7,'x',[],{},{v:2,seen:{pine:{}}},{v:1},{v:1,seen:[1]},{v:1,seen:'pine'}])ok(!Object.keys(cleanNature(bad).seen).length,'nature save: '+JSON.stringify(bad));
  const dirty={v:1,seen:{pine:{where:'x\u0001'+'y'.repeat(400),at:'soon'},nothing:{where:'z',at:1},olive:'yes',fern:{}},extra:1},keptDirty=JSON.stringify(dirty),clean=cleanNature(dirty);
  ok(JSON.stringify(dirty)===keptDirty&&Object.keys(clean.seen).join()==='pine,fern'&&clean.seen.pine.where.length<=160&&!/\u0001/.test(clean.seen.pine.where)&&clean.seen.pine.at===0&&!('extra' in clean),'nature save: tidied without touching it: '+JSON.stringify(clean));
  ok(html('nature',ari({aritorNature:{v:1,seen:{pine:{where:'<i>',at:1}}}})).includes('Seen &lt;i&gt;'),'nature: escaped');
  d=ari(full);const nh=html('nature',d);
  ok(slots(nh).join()==='nature:froughter,nature:padayipm'&&nh.includes('Plants')&&nh.includes('Animals')&&!/\d+ (of|\/) ?\d+/.test(nh),'nature: a plate for each found, and no count of what is left');

  const F=await load('src/aritor/nature.js');
  const see=(x,y,z,r,reach)=>F.inSight(0,0,0,0,0,1,x,y,z,r,reach);
  ok(see(0,0,5,0.5,6)===5&&see(0,0,7,0.5,6)<0,'finding: within reach');
  ok(see(0,0,-3,0.5,6)<0&&see(5,0,1,0.3,6)<0,'finding: looking away records nothing');
  ok(see(0,0,0.2,0.5,6)>0&&see(12,0,20,6,40)>0&&see(12,0,20,0.3,40)<0,'finding: a big thing counts further off the middle than a small one');
  ok(F.whereWords(P,fish.x,fish.z)==='in the Harbor, near the Fish Market','finding: where, in the map\'s words: '+F.whereWords(P,fish.x,fish.z));
  // a small world: a pine of the plan's, a padayipm on a post, a wall that can be put up
  const world={trees:[0,0,20,1,1,0],places:[],isles:[],garden:[],props:[]};
  let store=null,wall=false;const said=[],writes=[];
  const beast={on:true,x:100,y:0,z:6};
  const finder=()=>F.createNature({P:{...P,...world},trees:{records:world.trees,under:[]},green:{placed:()=>undefined},life:{roofed:()=>wall,lists:{padys:[beast],tides:[],beasts:[]}},places:{planting:[],beasts:[]},
    load:()=>store,save:v=>{store=v;writes.push(v)},say:t=>said.push(t),snd:()=>{}});
  let n=finder();while(!n.ready)n.check(0.25,0,0,0,0,0,1);
  const run=(times,x,y,z,fz=1)=>{for(let i=0;i<times;i++)n.check(0.25,x,y,z,0,0,fz)};
  run(20,0,8,0,-1);ok(!writes.length,'finding: looking away records nothing');
  run(3,0,8,0);ok(!writes.length,'finding: a glance is not enough');
  run(1,0,8,0);ok(writes.length===1&&!!store?.seen.pine,'finding: a second of looking records it');
  run(1,0,8,0);ok(said.join()==='Sketched: Pine','finding: and says so: '+said);
  const kept1=JSON.stringify(store.seen.pine);
  run(20,0,8,0);ok(writes.length===1&&JSON.stringify(store.seen.pine)===kept1,'finding: once, and the first sighting is kept');
  wall=true;run(20,100,0.25,0);ok(!store.seen.padayipm,'finding: not through a wall');
  wall=false;beast.on=false;run(20,100,0.25,0);ok(!store.seen.padayipm,'finding: not what is not there');
  beast.on=true;run(30,100,0.25,0);ok(!!store.seen.padayipm&&said.length===2,'finding: a creature');
  n=finder();while(!n.ready)n.check(0.25,0,0,0,0,0,1);run(20,0,8,0);ok(writes.length===2,'finding: what the save already has is not recorded again');
  // notices are queued, never closer than the gap
  store=null;said.length=0;n=finder();while(!n.ready)n.check(0.25,0,0,0,0,0,1);
  run(8,0,8,0);beast.x=0;beast.z=6;run(8,0,0.25,0);ok(said.length===1,'finding: one notice at a time');
  run(Math.ceil(F.GAP/0.25),0,0,0,-1);ok(said.length===2,'finding: and the next after a while');
  const src=readFileSync(resolve(root,'src/aritor/nature.js'),'utf8').replace(/\/\/.*$/gm,'');
  ok(!/\.(curios|den)\b|dragon-ride|curio-stage|createDragon|createCurios/.test(src),'finding: reads neither the dragon nor the curios');
  const real=F.createNature({P,trees:{records:P.trees,under:[]},green:{placed:()=>undefined},life:{roofed:()=>false,lists:{padys:[],tides:[],beasts:[]}},places:{planting:[],beasts:[]},load:()=>null,save:()=>{},say:()=>{},snd:()=>{}});
  for(let i=0;i<200&&!real.ready;i++)real.check(0.25,0,0,0,0,0,1);ok(real.ready,'finding: the city\'s plan is filed in a few checks');
  // ready for trees and shrubs the city may plant before the book knows them: passed over at no cost
  const {TREE_KINDS}=await load('src/aritor/plan.js');
  ok(TREE_KINDS.every(k=>k==='bush'||F.TREES[k])&&['froughter','skideram','trestocur'].every(k=>speciesById(F.TREES[k][0])?.id===k),'finding: every kind of tree the plan has is some species');
  {let out=null;const early=F.createNature({P:{...P,...world},trees:{records:[0,0,9,1,99,0],under:[]},green:{placed:k=>k==='rose'?[[0,0,5,1,0,0,1,0]]:undefined},life:{roofed:()=>false,lists:{padys:[],tides:[],beasts:[]}},places:{planting:[],beasts:[]},
    load:()=>null,save:v=>out=v,say:()=>{},snd:()=>{}});for(let i=0;i<20;i++)early.check(0.25,0,0,0,0,0,1);
    ok(speciesById('rose')?!!out?.seen.rose:!out,'finding: what has no row is not recorded')}
  const secretName=/agravosk|(?<!wild )dragon|metal|aritea|guard|\bcourt\b|\bden\b|trail|poster|wanted/i;
  ok(!secretName.test(SPECIES.map(s=>s.name+' '+s.note).join(' ')),'nature: no secret is named');
}

// ---- portraits of the townspeople: the look saved for those met, cleaned on read
{
  const {cleanFaces,faceLook}=await load('src/journal/faces-data.js'),{aritorLook}=await load('src/assets/aritor-people.js');
  const good=[5,'merchant','','matron',1,0.6];
  for(const bad of [null,7,'x',[],{},{v:2,faces:{a:good}},{v:1,faces:7},{v:1,faces:{a:'x',b:[1],c:[1.5,'town','','carter',0,1],d:[1,'town','elf','carter',0,1],e:[1,'town','','horse',0,1],f:[1,'town','','carter',2,1],g:[1,'town','','carter',0,0],h:[1,'<b>','','carter',0,1]}}])
    ok(!cleanFaces(bad).size,'faces save: '+JSON.stringify(bad));
  const person=name=>({name,short:'Freyessa',role:'r',details:[],traits:{},kind:'stall'});
  const city={v:1,gossip:{v:1,met:{a:1,b:1,c:1}},book:{v:1,people:{a:person('Freyessa Wellson'),b:person('Freyessa Potterson'),c:{...person('Linny Reed'),short:'Linny'}},ties:[]},rep:{v:1}};
  const save={aritor:city,aritorFaces:{v:1,faces:{a:good}}},kept=JSON.stringify(save),d=J.journalData(k=>save[k]??null);
  const by=id=>d.people.find(p=>p.id==='aritor:'+id);
  ok(JSON.stringify(by('a')?.look)===JSON.stringify(faceLook(good))&&!by('b')?.look&&JSON.stringify(save)===kept,'faces: a portrait for whoever has a saved look, and none otherwise');
  ok(tab('people').blocks(d).join('').includes('person:aritor:a')&&!tab('people').blocks(d).join('').includes('person:aritor:b'),'faces: on their entry');
  ok(d.web.nodes.map(n=>n.name).sort().join()==='Freyessa Potterson,Freyessa Wellson,Linny','web: whole names where first names repeat: '+d.web.nodes.map(n=>n.name));
  // the saved numbers make the street's person again
  const street=aritorLook(123,{role:'town',body:'gown',old:true,dull:0.6}),again=aritorLook(123,faceLook([123,'town','','gown',1,0.6]));
  ok(JSON.stringify(street)===JSON.stringify(again),'faces: the same look from the saved numbers');
}

console.warn=warn;
if(fails.length){console.error([...new Set(fails)].slice(0,30).join('\n'));process.exit(1)}
console.log('journal_test ok');
