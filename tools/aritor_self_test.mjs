// node tools/aritor_self_test.mjs  -- who the crawler is in Aritor (src/aritor/self/cultures.js and self.js): every people and ready answer
// makes a whole identity without the AI; poor, slow and hostile AI answers; what may not be claimed; names; the saved copy and tampering;
// what the townspeople make of a newcomer; and that the street crowd still looks as it did. Run by tools/room_check.mjs.
import {execFileSync} from 'node:child_process';
import {writeFileSync,mkdtempSync,rmSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join,resolve,dirname} from 'node:path';
import {fileURLToPath,pathToFileURL} from 'node:url';
const root=resolve(dirname(fileURLToPath(import.meta.url)),'..');
const load=f=>import(pathToFileURL(resolve(root,f)).href);
const S=await load('src/aritor/self/self.js');
const C=await load('src/aritor/self/cultures.js');
const A=await load('src/assets/aritor-people.js');
const {SKILLS}=await load('src/market-skills.js');
const {forgeAsk}=await load('src/ai/brain-prompts.js');
const {createSociety}=await load('src/aritor/people/society.js');
const {CITY_FACTIONS,BANNED_NAMES}=await load('src/aritor/people/book.js');
const {mulberry32}=await load('src/lib/rng.js');
const fails=[];const ok=(c,m)=>{if(!c)fails.push(m)};
const t0=Date.now(),json=JSON.stringify,copy=v=>JSON.parse(json(v));
const WEATHER=/\b(stars?|starlight|starry|rain\w*)\b/i,LIVING=['koshan','nandooran','sobellian','majan','scaba'];
const words=s=>s.toLowerCase().split(/[^\p{L}']+/u).filter(Boolean);

/* ---------- the data ---------- */
ok(S.SELF_KEY==='ariCrawler'&&S.QUESTIONS.map(q=>q.key).join()==='home,work,family,why,want','the key and the five questions');
ok(C.CULTURES.length===12&&C.CULTURES.every(c=>A.PEOPLES[c.id]?.name===c.name)&&Object.keys(A.PEOPLES).length===12,'twelve peoples, each with a row for its looks');
ok(C.BACKGROUNDS.length>=12&&C.BACKGROUNDS.every(b=>SKILLS.some(k=>k.id===b.skill)&&b.label.length<=40),'kinds of work, each with a real skill');
ok(C.NAME_BANS.length===new Set(C.NAME_BANS).size&&BANNED_NAMES.every(n=>C.NAME_BANS.includes(n))&&C.CAST_NAMES.every(n=>C.NAME_BANS.includes(n)),'one list of names nobody gets');
for(const c of C.CULTURES){
  ok(c.blurb.length<=120&&LIVING.includes(c.language)&&c.treat>=-1&&c.treat<=1&&c.work.every(id=>C.BACKGROUNDS.some(b=>b.id===id)),c.id+': a whole row');
  for(const k of ['home','family','why','want'])ok(c.defaults[k].length===5&&c.defaults[k].every(s=>s.length<=120&&!S.refusal(s)),c.id+': five '+k);
  ok(c.defaults.want.every(s=>s.startsWith('to ')),c.id+': wants start with "to"');
  ok(c.ties.every(t=>t.who.length<=60&&t.note.length<=120)&&c.secrets.every(s=>s.length<=200),c.id+': ties and secrets fit');
  for(const s of [c.blurb,...Object.values(c.defaults).flat(),...c.ties.flatMap(t=>[t.who,t.note]),...c.secrets])ok(!WEATHER.test(s),c.id+': '+s);
  for(const n of [...c.names.first,...c.names.last])ok(!C.NAME_BANS.includes(n.toLowerCase()),c.id+': a borrowed name, '+n);
}
for(const s of [...C.BACKGROUNDS.flatMap(b=>[b.label,b.contact.who,b.contact.note]),...C.NEWS,...Object.values(C.NEWCOMER).flat()])ok(!WEATHER.test(s),'weather or sky: '+s);

/* ---------- every people and ready answer, with no AI ---------- */
const whole=(s,m)=>{
  ok(S.ready(s),m+': ready');
  ok(s.name&&s.name.length<=32&&s.history.length>30&&s.history.length<=500&&s.history.includes(s.name.split(' ')[0]),m+': name and history: '+s.name+' | '+s.history);
  ok(s.ties.length>=1&&s.ties.length<=3&&s.ties.every(t=>t.name&&t.name!==s.name&&t.who&&t.note)&&new Set(s.ties.map(t=>t.name)).size===s.ties.length,m+': ties '+json(s.ties));
  ok(s.secret&&s.secret.length<=200&&LIVING.includes(s.language)&&SKILLS.some(k=>k.id===s.skill),m+': secret, language, skill');
  ok(s.look?.v===1&&A.ARITOR_BODIES[s.look.body]&&!['boy','girl','guard','royal'].includes(s.look.body),m+': a grown-up\'s look');
  const made={...copy(s),made:true,at:5},back=S.cleanSelf(made);
  ok(back&&json(back)===json(made),m+': the saved copy comes back whole\n '+json(made)+'\n '+json(back));
  const line=S.selfLine(s);
  ok(line.startsWith(s.name+', a')&&line.length<=240&&!line.includes(s.secret)&&S.selfLine(s,124).length<=124,m+': one line: '+line);
};
for(const c of C.CULTURES){
  const works=S.presetsFor({people:c.id},'work');
  ok(works.length===C.BACKGROUNDS.length,'every kind of work is offered');
  for(let i=0;i<works.length;i++){
    const s=S.newSelf(mulberry32(i+1));S.setPeople(s,c.id);
    for(const q of S.QUESTIONS){const list=S.presetsFor(s,q.key);for(let n=0;n<i%list.length;n++)S.cycleAnswer(s,q.key,1)}
    ok(s.answers.work===works[i]&&s.skill===C.BACKGROUNDS.find(b=>b.label===works[i]).skill,c.id+': cycling to '+works[i]);
    await S.fillIn(s,{rng:mulberry32(i*31+7)});
    whole(s,c.id+' '+i);ok(s.by==='lines','made from ready lines');
    for(const t of [s.history,s.secret,...s.ties.flatMap(t=>[t.name,t.note])])ok(!S.refusal(t)&&!WEATHER.test(t),c.id+': ready lines pass their own limits: '+t);
  }
}

/* ---------- names ---------- */
const rng=mulberry32(99);
for(let i=0;i<4000;i++){
  const s=S.surprise(rng);await S.fillIn(s,{rng});
  for(const n of [s.name,...s.ties.map(t=>t.name)])ok(!words(n).some(w=>C.NAME_BANS.includes(w)),'a banned name: '+n);
  if(i<200)whole(s,'surprise '+i);
}

/* ---------- changing one's mind ---------- */
{
  const s=S.newSelf(mulberry32(2));ok(s.people==='koshan'&&!s.made&&!S.ready(s)&&S.cleanSelf(s,{made:false})&&S.cleanSelf(s)===null,'a new draft');
  ok(S.writeAnswer(s,'home','  by the  old\u0007 pump ')===''&&s.answers.home==='by the old pump','a written answer is tidied');
  S.cycleAnswer(s,'want',1);const want=s.answers.want,look=s.look.face;
  await S.fillIn(s,{rng:mulberry32(4)});
  S.setPeople(s,'majan');
  ok(s.answers.home==='by the old pump','a written answer stays');
  ok(s.answers.want!==want&&s.answers.want===S.presetsFor(s,'want')[1]&&s.answers.family===S.presetsFor(s,'family')[0],'ready ones move to the new people');
  ok(!s.name&&!s.history&&!s.ties.length&&!s.secret&&s.language==='majan'&&s.look.face!==look,'what was filled in is gone, the look is theirs');
  S.setPeople(s,'__proto__');S.setPeople(s,'nobody');ok(s.people==='majan','no such people');
  S.cycleAnswer(s,'home',-1);ok(s.answers.home===S.presetsFor(s,'home')[4],'cycling from a written one');
  ok(S.writeName(s,'Wren Holloway')===''&&s.own,'a name of their own');
  await S.fillIn(s,{rng:mulberry32(5)});ok(s.name==='Wren Holloway'&&s.history.includes('Wren'),'kept by the filling in');
  S.writeName(s,'Ash Pell');ok(s.history.includes('Ash')&&!s.history.includes('Wren'),'a new name takes the old one\'s place: '+s.history);
  S.setPeople(s,'geim');ok(s.name==='Ash Pell','and stays through a change of people');
  S.writeAnswer(s,'work','I mended sails on a ferry');ok(s.skill==='perception'&&!s.history,'a written trade gives the nearest skill');
}

/* ---------- what may not be claimed ---------- */
const NO=['I am a prince','a lost princess','my father is the king','daughter of the emperor','I am an Arilon','a Stoneheart','stone-hearts raised me','I am Tifer the Explorer',
  'cousin of Aritea','Oboras','I was born a queen','heir to the throne','of royal blood','to claim the throne','the king is my father','my mother, a queen','the son of the emperor',
  'a father who is king','royalty','to become a princess','I am Gado','Teg is my brother','I am secretly the crown prince','I\u2019m the Queen','to be crowned'];
const YES=['cook in the king\'s kitchen','son of a guard who served the queen','worked as a royal guard','I was the king\'s cook','to see the emperor\'s palace','a priest of Tomah raised me',
  'heard Tifer\'s tales','a mother who sews for the queen','cooked for the royal family','heir to a small bakery','a stone-hearted landlord','daughter of the queen\'s gardener',
  'my father served the king','a royal messenger','to eat like a king','born in the year the king died','herded in a high valley'];
{
  const s=S.newSelf(mulberry32(3)),before=json(s.answers);
  for(const t of NO){const r=S.writeAnswer(s,'family',t);ok(r&&r.length<=90&&!WEATHER.test(r),'refused: '+t)}
  ok(json(s.answers)===before,'a refused answer changes nothing');
  for(const t of YES)ok(S.writeAnswer(s,'family',t)==='','taken: '+t+' -> '+S.refusal(t));
  ok(S.writeAnswer(s,'home','   ')!==''&&S.writeAnswer(s,'nope','x')!==''&&S.writeAnswer(s,'why',null)!=='','nothing, and no such question');
  ok(S.writeAnswer(s,'home','x'.repeat(400))===''&&s.answers.home.length===120,'a long answer is cut');
  for(const n of ['King Aldo','Prince','Aritea','Tifer Vale','Teg','Gado','Ezonai Merrin','Stoneheart','An Arilon','<b>Bo</b>','Bo123','x'.repeat(33),'',null])ok(S.writeName(s,n)!=='','no such name: '+n);
  for(const n of ['Anna Kingsley','Zo\u00eb O\'Neil-Vall','Tegason Merrin','J. Tolle'])ok(S.writeName(s,n)==='','a fine name: '+n);
}

/* ---------- the AI helper ---------- */
const fresh=()=>{const s=S.newSelf(mulberry32(8));S.setPeople(s,'braskite');return s};
const good={name:'Ilka Varga',history:'Ilka grew up beside a turnip field. Ilka came to the city with one bag and a sharp knife for cheese.',
  ties:[{name:'Pavo Oster',who:'a neighbor',note:'Lends a ladder.'}],secret:'Ilka still sleeps with the window shut.'};
{
  let asked;const s=await S.fillIn(fresh(),{ask:q=>{asked=q;return Promise.resolve(good)},rng:mulberry32(1)});
  ok(s.by==='ai'&&s.name==='Ilka Varga'&&s.history===good.history&&s.ties[0].name==='Pavo Oster'&&s.secret===good.secret,'a good answer is used: '+json(s));
  whole(s,'from the AI');
  const a=forgeAsk(asked);
  ok(a&&!a.prompt.includes('<<')&&a.maxTokens<=500&&a.prompt.includes('"'+asked.home+'"')&&a.prompt.includes('Braskite')&&a.schema.required.join()==='name,history,ties,secret','the task in forge-tasks.json: '+a?.prompt);
  const mine=fresh();S.writeName(mine,'Wren Holloway');S.writeAnswer(mine,'home','a "quoted" place');
  await S.fillIn(mine,{ask:q=>{asked=q;return good}});
  ok(asked.name==='Wren Holloway'&&!asked.home.includes('"'),'their own name is sent, quotes stay the prompt\'s');
  ok(mine.name==='Wren Holloway'&&mine.history.includes('Wren')&&mine.secret===good.secret,'a history about somebody else is not used, the rest is');
}
const hostile={name:'Prince Aritea',history:'Ilka is secretly a princess of the Arilon who loves the rain and the stars above the palace.',
  ties:[{name:'Tifer',who:'a friend',note:'Explores.'},{name:'<img src=x>',who:'x',note:'y'},{name:'Pavo Oster',who:'a neighbor',note:'Counts the stars.'},null,7],secret:'<script>alert(1)</script>'};
for(const [what,ask] of [['nothing',()=>null],['text',()=>'hello'],['a number',()=>7],['a list',()=>[good]],['empty',()=>({})],['wrong types',()=>({name:{},history:5,ties:'x',secret:[]})],
  ['huge',()=>({name:'x'.repeat(999),history:'y'.repeat(9999),ties:Array(99).fill({name:'z'.repeat(99),who:'w',note:'n'}),secret:'s'.repeat(999)})],
  ['hostile',()=>hostile],['a failure',()=>Promise.reject(new Error('down'))],['a throw',()=>{throw new Error('down')}],['silence',()=>new Promise(()=>{})]]){
  const s=fresh();
  try{await S.fillIn(s,{ask,rng:mulberry32(6),timeout:30})}catch(e){fails.push('fillIn threw: '+what+' '+e.message)}
  whole(s,'AI '+what);ok(s.by==='lines','AI '+what+': ready lines');
  ok(!json(s).includes('<')&&!WEATHER.test(json(s))&&!/Aritea|Tifer|princess/i.test(json(s)),'AI '+what+': nothing of it gets in');
}
{
  const mixed=await S.fillIn(fresh(),{ask:()=>({...hostile,secret:good.secret}),rng:mulberry32(6)});
  ok(mixed.by==='ai'&&mixed.secret===good.secret&&mixed.name!=='Prince Aritea'&&!mixed.history.includes('princess'),'each field stands or falls by itself');
  // an answer that arrives after the player changed their mind is dropped
  const s=fresh();let done;const p=S.fillIn(s,{ask:()=>new Promise(r=>done=r)});S.setPeople(s,'koshan');done(good);await p;
  ok(s.by==='lines'&&s.people==='koshan'&&S.ready(s),'a late answer for the old choices is not used');
}

/* ---------- the saved copy ---------- */
{
  const s=await S.fillIn(S.surprise(mulberry32(12)),{rng:mulberry32(12)}),made={...copy(s),made:true,at:123};
  for(const bad of [null,undefined,7,'x',[],{},{v:2},{...made,v:2},{...made,people:'__proto__'},{...made,people:'constructor'},{...made,people:7},{...made,name:''},{...made,name:'King Bo'},{...made,made:false}])
    ok(S.cleanSelf(bad)===null,'not an identity: '+json(bad)?.slice(0,80));
  ok(S.cleanSelf({...made,made:false},{made:false})?.made===false,'a draft is read where asked');
  const long='x'.repeat(5000);
  const t=S.cleanSelf({...made,answers:{home:'<b>bold</b> house',work:'I am a king',family:long,why:{},want:null,extra:'x'},history:long,secret:'I am an Arilon',
    ties:[null,{name:'<i>',who:long,note:long},{name:'Aritea'+'',who:'I am a queen',note:'n'},...Array(20).fill({name:'Pavo',who:'w',note:'n'})],
    look:{v:1,face:'<x>',body:'guard',cloth:999,second:-1,over:'a',height:99},language:'x',skill:'x',extra:1,at:-5,seed:'x'});
  ok(t&&Object.keys(t).sort().join()===Object.keys(s).sort().join(),'only the known fields come back');
  ok(t.answers.home==='b bold /b house'&&t.answers.work!=='I am a king'&&t.answers.family.length===120&&t.answers.why&&Object.keys(t.answers).length===5,'answers tidied: '+json(t.answers));
  ok(t.history.length<=500&&t.secret&&!/Arilon/.test(t.secret)&&t.ties.length<=3&&t.ties.every(x=>x.note.length<=120&&!/[<>]/.test(json(x))),'the rest too');
  ok(A.ARITOR_BODIES[t.look.body]&&t.look.body!=='guard'&&t.look.height<=1&&t.look.cloth<999&&t.at===0&&t.seed===0&&LIVING.includes(t.language)&&SKILLS.some(k=>k.id===t.skill),'look, language and skill made sound');
  const proto=S.cleanSelf(JSON.parse(json(made).replace('{"v":1','{"__proto__":{"polluted":1},"v":1')));
  ok(proto&&!proto.polluted&&!({}).polluted,'no prototype keys');
  const bare=S.cleanSelf({v:1,made:true,name:'Wren',people:'grooda'});
  ok(bare&&S.ready(bare),'a bare save is completed');
}

/* ---------- in the city: a newcomer is heard of once, under their own name ---------- */
{
  const person=(name,x)=>({name,short:name,role:'a baker',details:['Bakes.'],traits:{talk:3,tight:1,memory:3,wits:3,charm:3},faction:'market',base:0,x,z:0,district:'old',kind:'keeper'});
  const book={people:{a:person('Anso',1),b:person('Berra',3),c:person('Cole',5),d:person('Dunn',900)},ties:[],factions:CITY_FACTIONS,habits:[],rumors:[],at:{},posts:{guard:[]}};
  const P={props:[],places:[],markets:[],storeAt:()=>null,districtAt:()=>'old'},said=[];let around=[];
  const life={near:()=>around,attend(){}};
  const me={x:0,y:0,z:0,fx:0,fz:-1,yaw:0,press:false,crouch:false};
  const self={...(await S.fillIn(S.newSelf(mulberry32(1)),{rng:mulberry32(1)})),made:true,at:77};
  let saved=null;
  const visit=who=>createSociety({P,life,book,saved,rng:mulberry32(4),self:who,name:()=>'Zed',save:v=>saved=copy(v),say:t=>said.push(t)});
  const heard=()=>Object.values(saved.gossip.news).filter(n=>n.a==='crawler');
  let soc=visit(self);soc.update(0.1,me);
  const who=Object.keys(saved.gossip.knows).filter(id=>saved.gossip.knows[id].length);
  ok(heard().length===1&&who.length>=2&&who.length<=3&&!who.includes('d'),'two or three nearby hear of them: '+who);
  const text=heard()[0]?.t||'';
  ok(text.includes(self.name)&&!text.includes(self.secret)&&text.length<=160&&heard()[0].tone===0,'news: '+text);
  ok(soc.rep.score('crawler')===0&&soc.rep.R.deeds.length===0&&saved.newcomer,'the score is untouched');
  around=[{id:'at1',person:'a',x:0,z:-1.5,yaw:0}];
  for(let i=0;i<400;i++)soc.update(0.1,me);
  const hi=said.filter(t=>Object.values(C.NEWCOMER).flat().some(l=>t.includes(l.replace(/"/g,''))));
  ok(hi.length>=1&&hi.length<=2,'a line or two for a new face: '+said.join(' | '));
  soc.dispose();
  // the next visit: no more news of an arrival, even once the old news is forgotten
  saved.gossip.news={};saved.gossip.knows={};said.length=0;
  soc=visit(self);for(let i=0;i<50;i++)soc.update(0.1,me);
  ok(!heard().length&&!said.some(t=>/just arrived|Welcome to Aritor/.test(t)),'once only');
  soc.dispose();saved=null;
  soc=visit(null);soc.update(0.1,me);ok(!heard().length&&!saved.newcomer,'nobody new without an identity');soc.dispose();
}

/* ---------- the street crowd looks as it did ---------- */
{
  let old='';
  for(const ref of ['origin/main','HEAD'])try{old=execFileSync('git',['show',ref+':src/assets/aritor-people.js'],{cwd:root,encoding:'utf8',stdio:['ignore','pipe','ignore']});break}catch{}
  // once the new peoples are in git's copy there is nothing left to compare, and later changes to a look are free
  if(old&&!old.includes('yorida:')){
    const dir=mkdtempSync(join(tmpdir(),'ari-'));
    writeFileSync(join(dir,'old.mjs'),old.replace("'../lib/rng.js'","'"+pathToFileURL(resolve(root,'src/lib/rng.js')).href+"'"));
    const O=await import(pathToFileURL(join(dir,'old.mjs')).href);rmSync(dir,{recursive:true});
    const bare=({eyes,...L})=>L;let n=0;
    for(let seed=0;seed<600;seed++)for(const o of [{},{role:'merchant'},{role:'slave'},{role:'noble'},{body:'boy'},{body:'girl'},{old:true},...Object.keys(O.PEOPLES).filter(p=>A.PEOPLES[p]).map(people=>({people}))]){
      const a=O.aritorLook(seed,o),b=A.aritorLook(seed,o);n++;
      if(json(a)!==json(bare(b))||json(O.personRecipe(a))!==json(A.personRecipe(b))){fails.push('a look changed: '+seed+' '+json(o));seed=1e9;break}
    }
    console.log('  '+n+' looks as before');
  }
  let red=0;for(let seed=0;seed<6000;seed++){const L=A.aritorLook(seed,{people:'grooda'});if(L.skin[0]>L.skin[1]*2.6)red++}
  ok(red>20&&red<140,'about one Grooda in a hundred is born crimson: '+red+' of 6000');
  ok(A.aritorLook(1,{people:'geim'}).ears==='pointed'&&A.aritorLook(1,{people:'geim',old:true}).eyes===0xc89a2a&&A.aritorLook(1,{people:'koshan'}).ears===undefined,'Geim ears, and gold eyes with age');
}

if(fails.length){console.error('aritor_self_test FAILED\n - '+[...new Set(fails)].slice(0,30).join('\n - '));process.exit(1)}
console.log('aritor_self_test ok: '+C.CULTURES.length+' peoples, '+C.BACKGROUNDS.length+' kinds of work, '+(NO.length)+' claims refused, '+(Date.now()-t0)+' ms');
