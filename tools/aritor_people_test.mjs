// node tools/aritor_people_test.mjs  -- who lives in Aritor (src/aritor/people/book.js and lines.js), on the real plan: every life
// id is in the plan, everyone is named and tied, the same on every build; the gossip and reputation engines take the book; the save
// copy makes the round trip and survives junk; the journal shows whoever has been met. Run by tools/room_check.mjs.
import {fileURLToPath,pathToFileURL} from 'node:url';
import {resolve,dirname} from 'node:path';
const root=resolve(dirname(fileURLToPath(import.meta.url)),'..');
const load=f=>import(pathToFileURL(resolve(root,f)).href);
const {buildPlan,planQueries}=await load('src/aritor/plan.js');
const {SEED}=await load('src/aritor/config.js');
const B=await load('src/aritor/people/book.js');
const T=await load('src/aritor/people/lines.js');
const Gs=await load('src/gossip.js');
const Rp=await load('src/reputation.js');
const {reputationPlaces}=await load('src/reputation-places.js');
const {journalData}=await load('src/journal/data.js');
const {mulberry32}=await load('src/lib/rng.js');
const {seatPeople}=await load('src/aritor/people/seats.js');
const THREE=await load('node_modules/three/build/three.module.js');
const {createLife}=await load('src/aritor/life.js');
const fails=[];const ok=(c,m)=>{if(!c)fails.push(m)};

const P=planQueries(await buildPlan(SEED));
let t=performance.now();const book=B.cityBook(P);const first=performance.now()-t;
t=performance.now();const again=B.cityBook(P);const second=performance.now()-t;
ok(Math.min(first,second)<60,'the book is quick to build: '+first.toFixed(0)+' and '+second.toFixed(0)+' ms');
ok(JSON.stringify(book)===JSON.stringify(again),'two builds give the same people');
const people=book.people,ids=Object.keys(people),all=Object.values(people);

/* ---------- life ids ---------- */
const life=new Set();
for(const list of P.props)for(const p of list||[])if(p.kind==='spot'){
  const id=`at${p.x.toFixed(1)},${p.z.toFixed(1)}`;life.add(id);
  if(p.act==='play')for(let i=0,n=2+(p.seed*5|0)%2;i<n;i++)life.add(id+'#'+i);
}
P.beats.forEach((b,n)=>{for(const k of [0,1])life.add(`beat${n}.0.${k}`)});
ok(Object.keys(book.at).every(id=>life.has(id)),'every bound life id is in the plan');
ok(Object.values(book.at).every(id=>people[id]),'and leads to a person');
ok(new Set(Object.values(book.at)).size===Object.keys(book.at).length,'nobody stands in two places');
const stores=P.stores.length,keepers=all.filter(p=>p.kind==='keeper').length;
ok(keepers===stores,'a keeper for every store: '+keepers+' of '+stores);
ok(all.filter(p=>p.kind==='stall').length>100,'stall keepers');
for(let n=0;n<P.beats.length;n++)ok(book.at[`beat${n}.0.0`]&&book.at[`beat${n}.0.1`],'the first pair of beat '+n);

/* ---------- seats ---------- */
const spots=P.props.flat().filter(p=>p.kind==='spot'),seats=spots.filter(p=>p.named),lifeId=p=>`at${p.x.toFixed(1)},${p.z.toFixed(1)}`;
ok(seats.length>=20&&new Set(seats.map(lifeId)).size===seats.length,'seats, each its own: '+seats.length);
ok(seats.every(p=>p.who&&!p.store&&!p.home&&!P.storeAt(p.x,p.z)),'every seat is out of doors');
ok(seats.every(p=>people[book.at[lifeId(p)]]),'every seat has a person');
for(const h of B.HAND.filter(h=>h.spot.seat)){const p=seats.find(q=>q.seat===h.spot.seat);ok(p&&book.at[lifeId(p)]===h.id,'the seat of '+h.id+' leads to them')}
const count_=(who)=>seats.filter(p=>p.who===who).length;
ok(count_('priest')===8&&count_('sercie')===3&&count_('scholar')>=4,'priests, sercies, scholars: '+[count_('priest'),count_('sercie'),count_('scholar')]);
ok(spots.filter(p=>p.act==='read'&&!p.store&&P.districtAt(p.x,p.z)==='college').every(p=>p.who==='scholar'),'every reader in the College Quarter is a scholar');
ok(new Set(seats.filter(p=>p.who==='priest').map(p=>P.districtAt(p.x,p.z))).size>=5,'priests are spread over the quarters');
{const sq=P.places.find(p=>p.id==='square'),p=seats.find(q=>q.seat==='fruitseller');ok(p&&p.who==='vendor'&&Math.hypot(p.x-sq.x,p.z-sq.z)<100,'the fruit seller is by the Public Square');
  ok(people.fruitseller?.kind==='worker'&&people.fruitseller.faction==='market','a fruit seller of the market');
  ok(spots.filter(q=>q.act==='guard'&&Math.hypot(q.x-p.x,q.z-p.z)<8).length===2,'the guardhouse there keeps its two on duty')}
const marked=JSON.stringify(P.props);seatPeople(P);ok(JSON.stringify(P.props)===marked,'marking twice changes nothing');
ok(JSON.stringify(planQueries(await buildPlan(SEED)).props)===marked,'the same seats on every build');
for(const f of ['temple','scholars','sercies'])ok(all.some(p=>p.faction===f),'members of '+f);
// a named spot is taken at every hour
{const mat=()=>new THREE.MeshBasicMaterial(),life=createLife({P,materials:{rigged:()=>({mat:mat(),shadow:mat()})},quality:'medium'});await life.warm(async()=>{});
  const eye=new THREE.Vector3();let clock=0,missing=[];
  for(let hour=0;hour<6;hour++)for(const p of seats){if(hour===2)continue;eye.set(p.x+1,Math.max(P.heightAt(p.x,p.z),P.deckAt(p.x,p.z)??-99)+1.6,p.z);life.update(1/30,clock+=1/30,eye,{state:{hour}});
    if(!life.near(p.x,p.z,3).some(o=>o.id===lifeId(p)&&o.kind===p.who))missing.push(hour+' '+lifeId(p))}
  ok(!missing.length,'a named spot is occupied by day: '+missing.slice(0,5).join(' / '));life.dispose()}

/* ---------- names and records ---------- */
const made_=Object.entries(people).filter(([id])=>!B.HAND.some(h=>h.id===id)).map(([,p])=>p.name.split(' ')[0]);
const holy=made_.filter(n=>B.HOLY_NAMES.includes(n)).length;
ok(holy>=made_.length/4&&holy<made_.length/2,'Holy Names are common: '+holy+' of '+made_.length);
ok(all.every(p=>!/\d/.test(p.name)),'nobody is numbered');
{const part=re=>all.filter(p=>re.test(p.name)).length/all.length;ok(part(/son$/)<=1/8,'no more than one name in eight ends in -son: '+part(/son$/).toFixed(3));ok(part(/ of /)>0.08&&part(/ the /)>0.05,'some are called after a place, some after their trade: '+part(/ of /).toFixed(2)+', '+part(/ the /).toFixed(2));
  ok(people.farmer?.name==='Gadrian Farmerson','Gadrian Farmerson keeps the name');
  const b=B.cityBook(P),[x,y]=Object.keys(b.people).filter(id=>b.people[id].kind==='stall'),was={...b.people[x],name:b.people[x].short+' Quayson'},far={...b.people[y],name:'Tavuin Oarson',short:'Tavuin'};
  B.keepNames(b,{people:{[x]:was,[y]:far}},{[x]:2,[y]:1});ok(b.people[x].name===was.name&&b.people[y].name==='Tavuin Oarson','somebody already met keeps the name they gave');}
ok(new Set(ids).size===ids.length&&new Set(all.map(p=>p.name)).size===all.length,'names are unique');
const fixed=['mika','tolo','dask','captain','royalcaptain','post0','post1','post2','post3','post4'];
for(const id of fixed)ok(people[id],'the fixed id '+id);
for(const h of B.HAND)ok(people[h.id],'the plan has a place for '+h.id);
ok(B.HAND.length>=24&&B.HAND.every(h=>h.details.length>=3&&h.details.length<=4),'the hand-written have 3 or 4 details');
const banned=new RegExp('\\b('+B.BANNED_NAMES.filter(n=>!['bram','ossi','teb','sabra','dorrin'].includes(n)).join('|')+'|aritea|ezonai|barbar)\\b','i');
for(const id of ids){
  const p=people[id];
  ok(p.name&&p.short&&p.role&&p.kind&&Number.isFinite(p.x)&&Number.isFinite(p.z)&&p.district,'a whole record: '+id);
  ok(p.name.length<=40&&p.role.length<=80,'short enough: '+p.name+', '+p.role);
  ok(p.details.length>=1&&p.details.length<=4&&p.details.every(d=>d.length<=160&&!d.includes('{')),'details: '+p.name);
  ok(B.KINDS.includes(p.kind)&&B.CITY_FACTIONS[p.faction],'kind and faction: '+p.name+' '+p.kind+' '+p.faction);
  ok(p.base>=-10&&p.base<=25,'base: '+p.name);
  ok(Object.values(p.traits).length===5&&Object.values(p.traits).every(v=>v>=1&&v<=5),'traits: '+p.name);
  ok(!banned.test(p.name),'a borrowed name: '+p.name);
}
for(const f of Object.values(B.CITY_FACTIONS))for(const k of [...f.friends||[],...f.rivals||[]])ok(B.CITY_FACTIONS[k],'friends and rivals exist: '+k);
ok(B.CITY_FACTIONS.guard.law&&B.CITY_FACTIONS.royal.law,'the two watches are the law');
ok(people.captain.faction==='guard'&&people.royalcaptain.faction==='royal'&&people.mika.faction==='kids'&&people.dask.kind==='carter','the fixed people are who they are');
// neighbors don't say the same thing
let same=0;const made=ids.filter(id=>!B.HAND.some(h=>h.id===id)&&['keeper','stall'].includes(people[id].kind));
for(const a of made)for(const b of made){const p=people[a],q=people[b];
  if(a<b&&(p.x-q.x)**2+(p.z-q.z)**2<400&&p.details.some(d=>q.details.includes(d.replaceAll(p.short,q.short))))same++}
ok(same<=6,'neighbors share few details: '+same);

/* ---------- the web ---------- */
const seen=new Set();
for(const e of book.ties){
  ok(people[e.a]&&people[e.b]&&e.a!==e.b,'a tie with both ends: '+e.a+' '+e.b);
  ok(e.label&&e.back&&e.strength>=1&&e.strength<=3&&(e.note||'').length<=120,'a tie in order: '+e.a+' '+e.b);
  const k=[e.a,e.b].sort().join('|');ok(!seen.has(k),'tied once: '+k);seen.add(k);
}
const next=new Map(ids.map(id=>[id,[]]));for(const e of book.ties){next.get(e.a)?.push(e.b);next.get(e.b)?.push(e.a)}
const reach=new Set([ids[0]]),todo=[ids[0]];while(todo.length)for(const q of next.get(todo.pop()))if(!reach.has(q)){reach.add(q);todo.push(q)}
ok(reach.size===ids.length,'one web: '+reach.size+' of '+ids.length);
for(const h of book.habits)ok(people[h.by]&&people[h.to]&&Rp.DEEDS[h.kind]&&!Rp.DEEDS[h.kind].crime&&h.text.length<=160,'a small habit: '+h.text);
ok(book.habits.length>=25,'habits: '+book.habits.length);
ok(book.rumors.length>=8&&book.rumors.every(r=>r.key&&r.who.length&&r.who.every(id=>people[id])&&r.text.length<=160),'rumors');
ok(book.posts.guard.length===5&&book.posts.guard.every((g,i)=>g.captain==='post'+i&&Number.isFinite(g.yaw)),'five posts');
for(const g of book.posts.guard){const s=people[g.captain];ok((s.x-g.x)**2+(s.z-g.z)**2<900,g.captain+' stands at the guardhouse')}
const [who,dist]=B.nearestPerson(book,people.captain.x,people.captain.z,{kind:'guard'});
ok(who==='captain'&&dist<0.01,'nearestPerson finds the spot');
ok(B.nearestPerson(book,0,0,{faction:'royal'})[0]&&people[B.nearestPerson(book,0,0,{kind:'keeper',not:'x'})[0]].kind==='keeper','by faction and kind');
ok(B.nearestPerson(book,people.captain.x,people.captain.z,{kind:'guard',not:['captain']})[0]!=='captain'&&B.nearestPerson(book,0,0,{faction:'nobody'})===null,'passing over, and nobody');

/* ---------- the engines ---------- */
const G=Gs.newGossip(),web=Gs.gossipWeb(book,G,{rng:mulberry32(3)});
web.seed(book.rumors);
web.learn('mika',{key:'test-news',text:'A test happened by the fountain'});
t=performance.now();web.spread(40);const spent=performance.now()-t;
const knew=Object.values(G.knows).filter(l=>l.some(x=>G.news[x.n]?.k==='test-news')).length;
const n=Object.keys(G.news).find(k=>G.news[k].k==='test-news');
ok(n&&spent<1500,'forty rounds are quick: '+spent.toFixed(0)+' ms');
// (news slips out of heads again, so count while it is fresh)
const G2=Gs.newGossip(),w2=Gs.gossipWeb(book,G2,{rng:mulberry32(5)});w2.learn('mika',{key:'x',text:'Mika lost the ball'});
const ever=new Set(['mika']);for(let i=0;i<40;i++)for(const p of w2.spread(1))ever.add(p.to);
ok(ever.size>=5&&ever.size<ids.length/2,'news gets about, not everywhere: '+ever.size);
const R=Rp.newReputation(),rep=Rp.reputation(book,R,{rng:mulberry32(9),web,name:id=>id==='crawler'?'Wren':web.nameOf(id)});
const d=rep.deed({kind:'steal',to:'mika',witnesses:['captain'],text:'Wren walked off with the children\'s ball'});
ok(d&&d.booked&&rep.score('crawler')<0&&rep.faction('crawler','kids').score<0&&rep.faction('crawler','guard').score<0,'a theft counts, and the guard books it');
for(let i=0;i<300;i++){web.spread(1);rep.tick(1)}
ok(all.length&&ids.every(id=>rep.wanted(id)===0),'habits never make anybody wanted');

/* ---------- what they say ---------- */
const kinds=B.KINDS,sample=[];
for(const v of ['priest','scholar','sercie','worker'])ok(all.some(p=>p.kind===v),'there is a '+v);
ok(T.voiceOf({kind:'priest'})==='priest'&&T.voiceOf({kind:'sercie'})==='sercie'&&T.voiceOf({kind:'worker',faction:'harbor'})==='plain','the new voices');
for(const k of kinds)for(const f of Object.keys(B.CITY_FACTIONS)){const id=ids.find(i=>people[i].kind===k&&people[i].faction===f);if(id)sample.push({...people[id],id})}
sample.push({...people.borrick,id:'borrick'},{...people.nan,id:'nan'});
const tiers=Rp.TIERS.map(x=>x.id),score={hated:-80,disliked:-40,unknown:0,liked:20,respected:50,beloved:90},rng=mulberry32(11);
const spoken=s=>typeof s==='string'&&s.length>0&&s.length<=160&&!/[{}<>@]/.test(s)&&!/\b(press|click|button [A-Z]|key)\b/.test(s);
for(const p of sample)for(const tier of tiers)for(let level=0;level<=3;level++)for(const met of [0,3])for(const name of ['Wren','the Delver','']){
  const ctx={score:score[tier],tier,level,met,name,rng,district:p.district};
  for(const [f,s] of [['greeting',T.greeting(p,ctx)],['remark',T.remark(p,ctx)],['refusal',T.refusal(p,ctx)]])ok(spoken(s),f+' '+p.kind+' '+tier+' '+level+': '+s);
}
for(const p of sample)for(const kind of Object.keys(Rp.DEEDS))for(let i=0;i<4;i++)ok(spoken(T.reaction(p,kind,{rng,name:'Wren'})),'reaction '+p.kind+' '+kind);
// whatever a role or a stand-in word starts, it starts with a capital
for(const id of ids)for(const tier of tiers)for(let level=0;level<=3;level++)for(const met of [0,3])for(const r of [0,0.3,0.6,0.99]){
  const s=T.greeting({...people[id],id},{score:score[tier],tier,level,met,name:'',rng:()=>r});
  ok(!/(^|[.!?]["']?\s+)[a-z]/.test(s),'a sentence starts small: '+s);
}
ok(T.reaction(sample[0],'nothing',{rng})===''&&typeof T.greeting(sample[0])==='string','unknown kinds and no ctx');
ok(T.greeting({...people.anso},{score:0,tier:'unknown',level:0,met:0,rng}).includes('Anso'),'a first meeting says who they are');
for(const id of ['ball','snatch','spill','procession','lamplighter','bard','thief','carriage','barbitseum','tavern']){
  const e=T.eventNews(id,'the Cloth Market');
  ok(e&&spoken(e.text)&&e.text.includes('the Cloth Market')&&[-1,0,1].includes(e.tone),'event news: '+id);
}
ok(T.eventNews('nothing','here')===null,'an event nobody knows of');

/* ---------- the save ---------- */
const g=Gs.newGossip(),w=Gs.gossipWeb(book,g,{rng:mulberry32(1)});
ok(!Object.keys(B.saveBook(book,g).people).length,'nobody met, nobody saved');
for(const id of ['mika','anso','quill']){w.meet(id);w.meet(id)}
const copy=B.saveBook(book,g),back=B.savedBook(JSON.parse(JSON.stringify(copy)));
ok(copy.people.mika&&copy.people.tolo&&Object.keys(copy.people).length<60&&!copy.factions,'the met and their ties: '+Object.keys(copy.people).length);
ok(Object.keys(back.people).length===Object.keys(copy.people).length&&back.ties.length===copy.ties.length&&back.factions===B.CITY_FACTIONS&&!back.habits.length&&!back.rumors.length,'round trip');
ok(JSON.stringify(back.people.mika)===JSON.stringify(people.mika),'a person comes back whole');
ok(JSON.stringify(Gs.cleanGossip(g,back).met)===JSON.stringify(g.met),'the gossip loads against the copy');
for(const bad of [null,undefined,7,'x',[],{},{people:[null]},{people:{a:null,b:{}}},{people:{a:{name:'A',faction:'__proto__',traits:5}},ties:[null,{a:'a',b:'b'},{a:'constructor',b:'a'}]},JSON.parse('{"people":{"__proto__":{"name":"x"}}}')]){
  const s=B.savedBook(bad);ok(s&&s.people&&Array.isArray(s.ties)&&!s.ties.length,'junk: '+JSON.stringify(bad));
}

// a copy saved before the names changed still reads, and keeps its own names until the next visit
const old=B.savedBook({people:{[B.HAND[0].id]:people.mika,'at1.0,2.0':{...people.anso,name:'Alan Ashby',short:'Alan',kind:'keeper'}},ties:[]});
ok(old.people['at1.0,2.0']?.name==='Alan Ashby'&&old.people.mika,'an old name survives in the save copy');

/* ---------- the journal ---------- */
w.tell('anso');
const state=Rp.newReputation();Rp.reputation(book,state,{web:w}).deed({kind:'charity',to:'anso',witnesses:['anso']});
const save={aritor:{v:1,gossip:g,rep:state,book:copy},name:'Wren'},get=k=>save[k]??null;
const before=JSON.stringify(save);
const places=reputationPlaces((k,dflt)=>save[k]??dflt);
ok(places.length===1&&places[0].id==='aritor'&&places[0].view.people.map(p=>p.name).join()==='Mika Fenn,Anso Orrin,Mother Quill'&&places[0].view.standing.score>0,'reputationPlaces shows the met');
const data=journalData(get);
ok(data.people.map(p=>p.id).join()==='aritor:mika,aritor:anso,aritor:quill','journalData shows the met: '+data.people.map(p=>p.id));
ok(data.people[0].ties.length>0&&data.reputation[0]?.name==='Aritor'&&data.web.nodes.length===3,'with their ties, standing and the web');
ok(JSON.stringify(save)===before,'and nothing is written');

if(fails.length){console.error([...new Set(fails)].slice(0,30).join('\n'));process.exit(1)}
const count={};for(const p of all)count[p.kind]=(count[p.kind]||0)+1;
console.log(`aritor_people_test ok: ${ids.length} people (${Object.entries(count).map(([k,v])=>v+' '+k).join(', ')}), ${book.ties.length} ties, book ${first.toFixed(0)}/${second.toFixed(0)} ms, news reached ${ever.size}, 40 rounds ${spent.toFixed(0)} ms`);
