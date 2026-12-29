// The threshold of Aritor (src/aritor/self/): a crawler's first visit. Part 1 (node): the slab's controls driven by press, with no page and no
// THREE: every people, a written and a refused answer, a face kept per people, filling in with no AI and with a fake one, stepping through.
// Part 2 (Chromium, needs a built index.html): the room itself. It opens on the threshold before the city is built, the draft survives
// walking out, the builder works with the AI off and with a fake helper, steps through onto the beach on the 17th of Sufin, goes straight to
// the beach after a reload, and gives its memory back.
//   node tools/aritor_threshold_test.mjs [--node] [--shots DIR]
import assert from 'node:assert/strict';
import {createRequire} from 'node:module';
import {fileURLToPath} from 'node:url';
import {resolve,dirname,join} from 'node:path';
import {mkdirSync} from 'node:fs';
import {register} from 'node:module';
import * as THREE from 'three';
import {createSlab,wrap} from '../src/aritor/self/slab.js';
import {newSelf,cleanSelf,setSex,QUESTIONS} from '../src/aritor/self/self.js';
import {CULTURES,firstNames,cultureOf} from '../src/aritor/self/cultures.js';
import {defaultLook,cleanLook,lookOf,offers,bodiesFor,sexOf,BODIES,DYES} from '../src/aritor/self/look.js';
import {personRecipe,aritorLook} from '../src/assets/aritor-people.js';
import {HAIR_CUTS} from '../src/assets/figure-hair.js';
import {readFace,faceCode,EYE_COLORS,SKIN_TONES,HAIR_STYLES,BEARDS} from '../src/player-face.js';
import {mulberry32} from '../src/lib/rng.js';

/* ---------- the looks ---------- */
for(const c of CULTURES)for(let seed=1;seed<=200;seed++){
  const L=defaultLook(c.id,seed),f=readFace(L.face);
  assert.deepEqual(L,defaultLook(c.id,seed));assert.deepEqual(cleanLook(L,c.id),L);
  assert.ok(f.eyeSize<=.62&&f.faceLength>=.41&&f.noseLength>=.41&&f.jaw>=.41&&f.age<.6,'a grown-up: '+c.id+' '+seed);
  assert.equal(f.ears,c.id==='geim'?1:0);
  if(c.id!=='grooda')assert.notEqual(SKIN_TONES[f.skin].name,'Crimson');
  const look=lookOf({people:c.id,look:L}),R=personRecipe(look);
  assert.ok(BODIES.some(b=>b.id===look.body)&&R.body==='aritor-'+look.body&&look.skin.every(v=>v>=0&&v<=1)&&Object.values(look.face).every(v=>Math.abs(v)<=1.6));
}
assert.ok([...Array(2000)].some((_,i)=>SKIN_TONES[readFace(defaultLook('grooda',i).face).skin].name==='Crimson'),'the rare crimson is born');
assert.ok(EYE_COLORS[readFace(defaultLook('majan',3).face).eyeColor].name.match(/green/i),'Majans have green eyes');
for(const bad of [null,7,'x',{},{face:'2zz',body:'guard',cloth:99,second:-1,over:1.5,height:'tall'}]){const L=cleanLook(bad,'koshan');assert.ok(BODIES.some(b=>b.id===L.body)&&DYES[L.cloth]&&DYES[L.second]&&DYES[L.over]&&L.height>=0&&L.height<=1)}
console.log('  looks: 12 peoples, 200 each, grown-up and repeatable');

/* ---------- the slab, by press ---------- */
const ctx={measureText:s=>({width:String(s).length*9}),fillRect(){},fillText(){},save(){},restore(){},translate(){}};
assert.deepEqual(wrap(ctx,'one two three',63),['one two','three']);assert.ok(wrap(ctx,'x'.repeat(40),90).every(l=>l.length<=10));
const self=newSelf(mulberry32(3));let through=null,saves=0,typed=null,asked=[];
let answer=null;
const slab=createSlab({self,rng:mulberry32(4),ask:async q=>{asked.push(q);return answer},changed:()=>saves++,write:w=>typed=w,step:s=>through=s,now:()=>123});
const at=id=>{slab.draw(ctx);const r=slab.regions.find(q=>q.id===id);assert.ok(r,'no control '+id+' among '+slab.regions.map(q=>q.id));return slab.hit(r.x+r.w/2,r.y+r.h/2)};
const press=id=>{const h=at(id);assert.equal(h.id,id);slab.use(h)};
const settle=()=>new Promise(r=>setTimeout(r,20));
const seen=new Set();for(let i=0;i<CULTURES.length;i++){press('people>');seen.add(self.people)}
assert.equal(seen.size,CULTURES.length,'the arrows reach every people');
for(const c of CULTURES){press('p:'+c.id);assert.equal(self.people,c.id)}
press('p:braskite');self.look={...self.look,cloth:(self.look.cloth+1)%DYES.length};const shaped={...self.look};press('p:geim');press('p:braskite');assert.deepEqual(self.look,shaped,'the face shaped for a people is kept');
press('next');assert.equal(slab.page,1);
for(const q of QUESTIONS){const was=self.answers[q.key];press('q:'+q.key+'>');assert.notEqual(self.answers[q.key],was);press('q:'+q.key+'<');assert.equal(self.answers[q.key],was)}
press('a:home');assert.equal(typed.key,'home');assert.equal(slab.written('home','in a house with a blue door'),'');assert.equal(self.answers.home,'in a house with a blue door');
assert.ok(slab.written('family','I am the lost prince of Kosh'),'royalty is refused');assert.ok(!/prince/.test(self.answers.family));assert.ok(slab.note);
press('c0');press('p:majan');assert.equal(self.answers.home,'in a house with a blue door','a written answer survives another people');
press('c3');assert.equal(slab.page,3);const body=self.look.body;press('body>');assert.notEqual(self.look.body,body);press('height>');press('tall');
press('c4');press('tell');assert.ok(slab.busy);await settle();assert.equal(self.by,'lines');assert.ok(self.name&&self.history&&self.ties.length&&self.secret);
assert.equal(asked[0].home,'in a house with a blue door');
press('name');slab.written('name','Ilsa Vantry');assert.equal(self.name,'Ilsa Vantry');
answer={name:'Somebody Else',history:'Ilsa walked down from the hills with one bag and a good knife.',ties:[{name:'Old Pim',who:'a tanner',note:'Buys what Ilsa brings in.'}],secret:'Ilsa cannot bear to hear a key turn.'};
press('tell');await settle();assert.equal(self.name,'Ilsa Vantry','a written name is kept');assert.equal(self.by,'ai');assert.match(self.history,/good knife/);
assert.ok(!through);press('through');assert.equal(through,self);assert.ok(self.made&&self.at===123&&cleanSelf(JSON.parse(JSON.stringify(self)))&&saves>10);
{const s=newSelf(mulberry32(9)),b=createSlab({self:s,rng:mulberry32(2)});b.draw(ctx);const r=b.regions.find(q=>q.id==='choose');b.use({id:'choose',act:r.act});await settle();
  assert.ok(b.page===4&&s.name&&s.history,'"Choose for me" goes to the last page, filled in');b.waking=.5;b.draw(ctx);assert.equal(b.hit(250,300),null);assert.equal(b.use({act:()=>assert.fail()}),false)}
// a late telling never lies over a newer draft; "Choose for me" keeps what was written
{const held=[],s=newSelf(mulberry32(11)),b=createSlab({self:s,rng:mulberry32(12),ask:()=>new Promise(r=>held.push(r))});
  const late={name:'Late Comer',history:'Late came over the water long after anybody had stopped waiting.',secret:'Late is never on time.'};
  const hit=id=>{b.draw(ctx);const r=b.regions.find(q=>q.id===id);assert.ok(r,'no control '+id);b.use({id,act:r.act,px:r.x+r.w/2,py:r.y+r.h/2})};
  for(const [what,change] of [['an answer',()=>b.written('home','on a barge that never tied up')],['an arrow',()=>{b.go(1);hit('q:want>')}],['the people',()=>{b.go(0);hit('people>')}],
    ['the name',()=>b.written('name','Perrin Sallow')],['disposing',()=>b.dispose()]]){
    b.go(4);hit('tell');assert.ok(b.busy,what);change();assert.ok(!b.busy,what+' stops the waiting');const now=JSON.stringify(s);
    held.pop()(late);await settle();assert.equal(JSON.stringify(s),now,'a late telling after '+what+' changes nothing');
  }}
{const s=newSelf(mulberry32(13)),b=createSlab({self:s,rng:mulberry32(14)});
  b.written('family','a mother who mends nets and will not sit down');b.written('name','Perrin Sallow');
  for(let i=0;i<20;i++){b.go(0);b.draw(ctx);b.use({id:'choose',act:b.regions.find(q=>q.id==='choose').act});await settle();
    assert.equal(s.answers.family,'a mother who mends nets and will not sit down');assert.equal(s.name,'Perrin Sallow');assert.ok(s.history)}}
// every control of every page is where aim or a finger finds it: on the slab, big enough, none lying over another. (The face page's own
// controls are the mirror's, tried in the browser below.)
{const s=newSelf(mulberry32(21)),b=createSlab({self:s,rng:mulberry32(22),ask:()=>new Promise(()=>{})});
  const check=what=>{b.draw(ctx);assert.ok(b.regions.length,what);
    for(const r of b.regions){const h=b.hit(r.x+r.w/2,r.y+r.h/2);assert.equal(h?.id,r.id,what+': '+r.id+' is covered');assert.ok(r.x>=0&&r.y>=0&&r.x+r.w<=500&&r.y+r.h<=660&&r.w>=40&&r.h>=30,what+': '+r.id);
      for(const q of b.regions)assert.ok(q===r||q.x>=r.x+r.w||r.x>=q.x+q.w||q.y>=r.y+r.h||r.y>=q.y+q.h,what+': '+r.id+' over '+q.id)}
    return b.regions.map(r=>r.id)};
  for(const n of [0,1,3,4]){b.go(n);check('page '+(n+1))}
  b.go(2);assert.ok(['c0','c1','c2','c3','c4','back','next'].every(id=>check('the face page').includes(id)));
  b.go(4);b.written('name','Perrin Sallow');assert.ok(check('before the telling').includes('tell'));
  b.go(4);b.draw(ctx);const r=b.regions.find(q=>q.id==='tell');b.use({id:'tell',act:r.act});assert.ok(b.busy);check('while the water thinks');b.cancel();
  s.history='A short past.';s.ties=[{name:'Old Pim',who:'a tanner',note:'Buys hides.'}];s.secret='A thing.';
  assert.ok(['name','tell','through'].every(id=>check('after the telling').includes(id)))}
console.log('  slab: every control by press; refusals; with and without the AI; late tellings dropped');

/* ---------- man or woman: every arrow press ---------- */
// the mirror's own face page, its head and studio stood in for (node has neither), so that its rows and arrows are the real ones
const standIns={
  'assets/lifelike-head.js':'export const canLoadLifelike=()=>true,loadLifelikeHead=async()=>{},loadLifelikeHair=async()=>{};',
  'face-studio.js':'export const createStudio=()=>({view(){},setFace(){},setCloth(){},render(){},async prepare(){},texture:null,scene:{traverse(){}},dispose(){}});',
};
register('data:text/javascript,'+encodeURIComponent('const S='+JSON.stringify(standIns)+';export async function resolve(s,c,next){for(const k in S)if(c.parentURL?.endsWith("/face-tab.js")&&s==="./"+k)return{url:"data:text/javascript,"+encodeURIComponent(S[k]),shortCircuit:true};return next(s,c)}'));
const {createFaceTab}=await import('../src/face-tab.js');
const mirror=async(get,set,opts={})=>{
  const tab=createFaceTab(new THREE.Group(),{x:0,y:0,z:0,width:1,height:1},{renderer:{},getFace:get,saveFace:set,clothes:()=>0,jacket:{field:{key:'jacket',label:'',choices:[]},get:()=>0,set(){},worn:()=>false},...opts},()=>{});
  tab.load();for(let i=0;i<100&&!tab.ready;i++)await settle();assert.ok(tab.ready,'the face page is up');return tab;
};
// every control of the face page that is showing, found by where it is
const controls=tab=>{const at=new Map();for(let y=60;y<520;y+=4)for(let x=4;x<500;x+=8){const h=tab.hit(x,y);if(h)at.set([h.id,h.field?.key,h.direction,h.page].join(':'),h)}return [...at.values()]};
// presses a field's arrow round and round, turning pages to find it: what came up, or null when there is no such row
const walk=(tab,key,read)=>{
  for(let p=0;p<4;p++){
    const list=controls(tab),arrows=list.filter(h=>h.id==='step'&&h.field.key===key);
    if(arrows.length){const seen=new Set();for(const h of arrows)for(let i=0;i<20;i++){tab.use(h);seen.add(read())}return [...seen].sort((a,b)=>a-b)}
    tab.use(list.find(h=>h.id==='page'&&h.page===1));
  }
  return null;
};
const all=list=>list.map((_,i)=>i);
{ // the lobby's mirror passes no limits
  let f=readFace(defaultLook('koshan',1).face);const tab=await mirror(()=>f,n=>f=n);
  assert.deepEqual(walk(tab,'hair',()=>f.hair),all(HAIR_STYLES));assert.deepEqual(walk(tab,'beard',()=>f.beard),all(BEARDS));
}
{
  const s=newSelf(mulberry32(31)),face=()=>readFace(s.look.face);
  const tab=await mirror(face,f=>{s.look={...s.look,face:faceCode(f)}},{offers:k=>offers(s.sex,k)});
  const b=createSlab({self:s,rng:mulberry32(32),faceTab:tab,ask:()=>new Promise(()=>{})});
  const hit=id=>{b.draw(ctx);const r=b.regions.find(q=>q.id===id);assert.ok(r,'no control '+id+' among '+b.regions.map(q=>q.id));b.use({id,act:r.act,px:r.x+r.w/2,py:r.y+r.h/2})};
  const without=name=>all(HAIR_STYLES).filter(i=>HAIR_STYLES[i].name!==name);
  for(const [sex,figures,hair,beard] of [['m',['carter','merchant','robe'],without('Top bun'),all(BEARDS)],['f',['weaver','matron','gown'],without('Shaved'),null]]){
    b.go(0);hit('sex:'+sex);assert.equal(s.sex,sex);
    for(const c of CULTURES){
      b.go(0);hit('p:'+c.id);assert.equal(s.sex,sex);assert.ok(figures.includes(s.look.body),c.id+' '+s.look.body);
      for(const id of ['body>','body<']){b.go(3);const seen=new Set();for(let i=0;i<8;i++){hit(id);seen.add(s.look.body)}assert.deepEqual([...seen].sort(),[...figures].sort())}
      b.go(2);assert.deepEqual(walk(tab,'hair',()=>face().hair),hair,c.id+' '+sex+' hair');
      assert.deepEqual(walk(tab,'beard',()=>face().beard),beard,c.id+' '+sex+' beard');
      if(!beard)assert.equal(face().beard,0);
    }
  }
}
{ // the figure wears the hairstyle that was picked: each sex's own, on each of their figures
  for(const [sex,figures] of [['m',['carter','merchant','robe']],['f',['weaver','matron','gown']]])for(const body of figures)for(let hair=0;hair<HAIR_STYLES.length;hair++){
    const L=defaultLook('koshan',3,sex),f=readFace(L.face);f.hair=hair;
    const R=personRecipe(lookOf({people:'koshan',look:{...L,body,face:faceCode(f)}})),what=sex+' '+body+' '+HAIR_STYLES[hair].name;
    assert.equal(R.hairStyle,hair?HAIR_STYLES[hair].mesh||'buzz':undefined,what);
    assert.ok(!R.hairStyle||HAIR_CUTS.includes(R.hairStyle),what+': a style the figure can make');
    assert.equal(R.hide.includes('Hair'),true,what+': the hair the body came with is put away');
    assert.equal(R.hide.includes('HairCap'),!hair,what+': the close cap stays under a style');
  }
  const town=personRecipe(aritorLook(7,{body:'weaver'}));assert.ok(!('hairStyle' in town)&&!town.hide.includes('Hair'),'townspeople keep their own');
  console.log('  the figure\'s hair: every style, on every figure either sex can pick');
}
{ // the face is kept for each sex, and coloring goes across
  const s=newSelf(mulberry32(41)),b=createSlab({self:s,rng:mulberry32(42),ask:()=>new Promise(()=>{})});
  const hit=id=>{b.draw(ctx);const r=b.regions.find(q=>q.id===id);assert.ok(r,'no control '+id);b.use({id,act:r.act,px:r.x+r.w/2,py:r.y+r.h/2})};
  const shape=patch=>{const f=readFace(s.look.face);Object.assign(f,patch);s.look={...s.look,face:faceCode(f)}},face=()=>readFace(s.look.face);
  hit('sex:m');hit('p:braskite');shape({jaw:1,skin:6,hairColor:9});s.look={...s.look,body:'robe',cloth:2,height:.9};
  hit('sex:f');assert.ok(bodiesFor('f').some(q=>q.id===s.look.body));assert.deepEqual([face().skin,face().hairColor,s.look.cloth,s.look.height],[6,9,2,.9]);
  shape({jaw:0,skin:3});s.look={...s.look,body:'gown'};
  hit('sex:m');assert.equal(s.look.body,'robe');assert.equal(face().jaw,1);assert.equal(face().skin,3);
  hit('sex:f');assert.equal(s.look.body,'gown');assert.equal(face().jaw,0);
  hit('p:geim');assert.equal(s.sex,'f');hit('p:braskite');assert.equal(s.look.body,'gown');assert.equal(face().jaw,0);
  // answers and a typed name are kept, an untyped name and the telling are not; a telling under way is stopped
  b.written('home','in a house with a blue door');b.go(4);hit('tell');assert.ok(b.busy);b.go(0);hit('sex:m');assert.ok(!b.busy);assert.ok(!s.name&&!s.history);
  assert.equal(s.answers.home,'in a house with a blue door');b.written('name','Perrin Sallow');hit('sex:f');assert.equal(s.name,'Perrin Sallow');
  b.draw(ctx);assert.ok(['sex:m','sex:f'].every(id=>b.regions.some(r=>r.id===id)));
}
{ // "Choose for me": the sex that was pressed, else either
  const got={m:0,f:0};
  for(let i=0;i<60;i++){
    const s=newSelf(mulberry32(i+50)),b=createSlab({self:s,rng:mulberry32(i+500)});
    const hit=id=>{b.draw(ctx);const r=b.regions.find(q=>q.id===id);b.use({id,act:r.act})};
    if(i<20){const want=i%2?'f':'m';hit('sex:'+want);for(let n=0;n<4;n++){b.go(0);hit('choose');assert.equal(s.sex,want);assert.equal(sexOf(s.look.body),want)}}
    else{hit('choose');got[s.sex]++;assert.equal(sexOf(s.look.body),s.sex);await settle();assert.ok(firstNames(cultureOf(s.people),s.sex).includes(s.name.split(' ')[0]),s.name)}
  }
  assert.ok(got.m>5&&got.f>5,JSON.stringify(got));
}
console.log('  man or woman: only their figures, hair and beard by any arrow; face kept for each; "Choose for me" keeps a pressed one');
if(process.argv.includes('--node'))process.exit(0);

/* ---------- part 2: the room in the built game ---------- */
const root=resolve(dirname(fileURLToPath(import.meta.url)),'..'),shots=process.argv.includes('--shots')?process.argv[process.argv.indexOf('--shots')+1]:'';
let chromium;try{({chromium}=createRequire(import.meta.url)('playwright'))}catch{({chromium}=createRequire('/')('playwright'))}
const {serve}=await import('./serve.mjs'),server=await serve(root);
if(shots)mkdirSync(shots,{recursive:true});
const br=await chromium.launch({args:['--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader','--ignore-gpu-blocklist']});
let helper=false;   // the computer's AI helper: not there until switched on here
const errs=[],fake={name:'Tavo Merrin',history:'Tavo came down the lake road with a borrowed coat and a plan that lasted one day. The harbor took Tavo on the second morning, and nobody there has asked what came before.',
  ties:[{name:'Mirko Dunay',who:'a foreman at the harbor',note:'Saved Tavo a place on the morning gang.'},{name:'Vesna Oster',who:'an old landlady',note:'Keeps a box of their things, for now.'}],secret:'Tavo tells home there is a fine room, and it is a shared loft.'};
async function open(context){
  const pg=await context.newPage();pg.setDefaultTimeout(0);
  pg.on('pageerror',e=>errs.push(String(e)));pg.on('console',m=>{if(m.type()==='error')errs.push(m.text())});
  await pg.route('**/emberdeep/forge',r=>helper?r.fulfill({status:200,contentType:'application/json',headers:{'access-control-allow-origin':'*','access-control-allow-headers':'*'},body:JSON.stringify(fake)}):r.abort());
  await pg.addInitScript(()=>{window.__norender=true;localStorage.setItem('emberdeep.quality','"low"');
    window.requestAnimationFrame=fn=>{window.nextFrame=fn};
    window.tick=(n=1,draw=false,dt=32)=>{window.__norender=!draw;for(let i=0;i<n;i++)window.nextFrame?.(window.testClock=Math.max((window.testClock??0)+dt,performance.now()));window.__norender=true};
    // (never behind the real clock: the game times a loading screen by it, and a lagging frame clock holds it up longer at every visit)
    setInterval(()=>{if(window.nextFrame&&!window.hold)window.tick()},60);
    const C=HTMLCanvasElement.prototype,get=C.getContext;C.getContext=function(t,a){const g=get.call(this,t,a);if(g&&/webgl/.test(t)&&!g.__counted){g.__counted=1;const live=window.__gl={};
      for(const n of ['Buffer','Texture','Program','Framebuffer']){const set=new Set(),mk=g['create'+n].bind(g),rm=g['delete'+n].bind(g);live[n]=0;g['create'+n]=()=>{const o=mk();set.add(o);live[n]=set.size;return o};g['delete'+n]=o=>{set.delete(o);live[n]=set.size;rm(o)}}}return g}});
  await pg.goto(server.url+'index.html?intro=0',{timeout:120000});
  await pg.waitForFunction(()=>window.__game?.genFloor,null,{timeout:120000,polling:200});
  await pg.evaluate(()=>window.__game.startRun('ar1',1,true));
  return pg;
}
const enter=async pg=>{
  assert.ok(await pg.evaluate(()=>window.__game.previewRoom('aritor',7)),'the room opens');
  await pg.waitForFunction(()=>window.__game.ROOMS.state()?.ready,null,{polling:200,timeout:600000});
  await pg.evaluate(()=>window.__game.ROOMS.state().ready);
  await pg.waitForFunction(()=>document.getElementById('loading').hidden,null,{polling:200});
};
const T=(pg,fn,arg)=>pg.evaluate(([fn,arg])=>{const S=window.__game.ROOMS.state(),G=S.threshold;return new Function('S','G','arg','return ('+fn+')(S,G,arg)')(S,G,arg)},[fn.toString(),arg]);
const act=async(pg,id)=>{assert.ok(await T(pg,(S,G,id)=>G.test.press(id),id),'no control '+id);await pg.evaluate(()=>window.tick(2))};
const value=(pg,fn)=>T(pg,fn);
const settledGl=async pg=>{let was=-1;for(let same=0;same<3;){await pg.waitForTimeout(1500);const n=await pg.evaluate(()=>window.__gl.Program+window.__gl.Buffer);same=n===was?same+1:0;was=n}return pg.evaluate(()=>({...window.__gl}))};
// one drawn frame and its picture
const picture=async(pg,name,size)=>{
  if(!shots)return;if(size)await pg.setViewportSize(size);
  await pg.evaluate(()=>{window.hold=true;window.tick(1,true)});
  await pg.screenshot({path:join(shots,name+'.jpg'),type:'jpeg',quality:90,timeout:0});await pg.evaluate(()=>{window.hold=false});
};
const stand=(pg,x,z,yaw,pitch=-0.1)=>T(pg,(S,G,a)=>{Object.assign(G.walker.b,{x:a.x,z:a.z,vx:0,vz:0});S.yaw=a.yaw;S.pitch=a.pitch},{x,z,yaw,pitch});

const view={width:shots?800:480,height:shots?500:270},context=await br.newContext({viewport:view,deviceScaleFactor:shots?2:1});
let pg=await open(context);
await enter(pg);
assert.ok(await value(pg,(S,G)=>!!G&&!S.world),'the threshold is ready before the city');
assert.ok(await pg.evaluate(()=>window.__game.state==='room'));
// leaving halfway: pick a people, walk back out through the door
await act(pg,'p:reshavi');
await stand(pg,0,1.2,0);await T(pg,()=>{window.hold=true;const S=window.__game.ROOMS.state();for(let i=0;i<120&&window.__game.ROOMS.active;i++)window.__game.ROOMS.update(1/30,{mx:0,my:1,press:0,lx:0,ly:0})});
await pg.evaluate(()=>{window.hold=false});
await pg.waitForFunction(()=>window.__game.state==='play',null,{polling:200});
assert.equal(await pg.evaluate(()=>JSON.parse(localStorage.getItem('emberdeep.ariCrawler')||'{}').people),'reshavi','the draft is kept');
const before=await settledGl(pg);
console.log('  walked out halfway; the draft is kept');
await enter(pg);
assert.equal(await value(pg,(S,G)=>G.self.people),'reshavi');
await pg.waitForFunction(()=>window.__game.ROOMS.state().threshold.test.faceTab.state==='ready',null,{polling:300,timeout:300000});
for(const c of CULTURES){await act(pg,'p:'+c.id);assert.equal(await value(pg,(S,G)=>G.self.people),c.id)}
await act(pg,'p:braskite');
await pg.waitForFunction(()=>window.__game.ROOMS.state().threshold.test.place.person?.userData.shared?.(),null,{polling:300,timeout:300000});
await stand(pg,0,0,0);await T(pg,(S,G)=>G.test.paint());await picture(pg,'02-threshold-people');
console.log('  all twelve peoples');
// man or woman: the mirror's figure changes at once
const loaded=()=>pg.waitForFunction(()=>window.__game.ROOMS.state().threshold.test.place.person?.userData.shared?.(),null,{polling:300,timeout:300000});
const front=()=>T(pg,(S,G)=>{const P=G.test.place;P.turn(0.1,false);P.turn(0.001,true)});
for(const [sex,shot] of [['f','08-female'],['m','09-male']]){
  await act(pg,'sex:'+sex);await loaded();
  assert.equal(await value(pg,(S,G)=>G.self.sex),sex);
  const body=await value(pg,(S,G)=>G.test.place.body);
  assert.ok(bodiesFor(sex).some(b=>b.id===body),sex+': the mirror shows '+body);
  await stand(pg,0,0,0);await T(pg,(S,G)=>G.test.paint());await front();await picture(pg,shot);
}
// a woman's face page: no facial hair, by "Surprise me" and "Start over" too
await act(pg,'sex:f');await act(pg,'c2');
const facePage=async x=>{await T(pg,(S,G,x)=>G.test.pressAt(x,66+449+29),x);await pg.evaluate(()=>window.tick(2))};
await facePage(47);
for(const x of [318,435,318]){
  await T(pg,(S,G,x)=>G.test.pressAt(x,36+66),x);await pg.evaluate(()=>window.tick(3));
  const f=readFace(await value(pg,(S,G)=>G.self.look.face));
  assert.ok(f.beard===0&&HAIR_STYLES[f.hair].name!=='Shaved'&&f.masculine<=.23,'a woman\'s face');
}
// the picture: a freshly dealt woman with hair women are dealt
const dealt=async()=>readFace(await value(pg,(S,G)=>G.self.look.face));
const surpriseMe=async()=>{await T(pg,(S,G)=>G.test.pressAt(318,36+66));await pg.evaluate(()=>window.tick(3))};
for(let i=0;i<60;i++){await surpriseMe();if(HAIR_STYLES[(await dealt()).hair].name==='Long')break}
assert.ok(HAIR_STYLES[(await dealt()).hair].name==='Long');
await stand(pg,-0.05,-0.15,0.0);await T(pg,(S,G)=>G.test.paint());await pg.evaluate(()=>window.tick(4,true,60));await picture(pg,'10-face-female');
// eight "Surprise me" faces, cut from the mirror's glass
if(shots){
  const tiles=[];
  for(const [i,id] of ['koshan','reshavi','nandooran','geim','majan','grooda','maradell','nefarian'].entries()){
    const sex=i<4?'f':'m';
    await act(pg,'c0');await act(pg,'sex:'+sex);await act(pg,'p:'+id);await act(pg,'c2');await surpriseMe();
    // (a hairstyle not worn yet arrives a little later)
    await pg.evaluate(()=>window.tick(4,true,60));await pg.waitForTimeout(2500);
    await pg.evaluate(()=>{window.hold=true;window.tick(24,true,60)});
    tiles.push({label:cultureOf(id).name+', '+(sex==='f'?'woman':'man'),png:(await pg.screenshot({type:'png',timeout:0,clip:{x:449,y:97,width:218,height:330}})).toString('base64')});
    await pg.evaluate(()=>{window.hold=false});
  }
  const sheet=await context.newPage();await sheet.setViewportSize({width:4*436,height:2*710});
  await sheet.setContent('<body style="margin:0;background:#120e1a;display:grid;grid-template-columns:repeat(4,436px);color:#f2e8d5;font:700 26px monospace;text-align:center">'+
    tiles.map(t=>'<figure style="margin:0"><img src="data:image/png;base64,'+t.png+'" style="display:block;width:436px"><figcaption style="padding:8px 0 14px">'+t.label+'</figcaption></figure>').join('')+'</body>');
  await sheet.screenshot({path:join(shots,'11-faces.jpg'),type:'jpeg',quality:92,fullPage:true,scale:'css'});await sheet.close();await pg.bringToFront();
  await act(pg,'c0');await act(pg,'sex:f');await act(pg,'p:braskite');await act(pg,'c2');
}
await facePage(453);await act(pg,'c0');await act(pg,'sex:m');
console.log('  man or woman, in the mirror');
// a written answer, typed
await act(pg,'c1');await stand(pg,-0.62,-0.5,0.02);await act(pg,'a:home');
await pg.waitForSelector('#bzSay');await pg.fill('#bzSay','behind a smithy that never let the house cool, by the river');await pg.press('#bzSay','Enter');await pg.evaluate(()=>window.tick(2));
assert.match(await value(pg,(S,G)=>G.self.answers.home),/never let the house cool/);
await act(pg,'a:want');await pg.waitForSelector('#bzSay');await pg.fill('#bzSay','to be crowned king');await pg.press('#bzSay','Enter');await pg.evaluate(()=>window.tick(2));
assert.ok(!/king/.test(await value(pg,(S,G)=>G.self.answers.want)));
// keys typed into the box stay in the box: nobody walks, nothing is used, no menu opens
await act(pg,'a:family');await pg.waitForSelector('#bzSay');await pg.evaluate(()=>window.tick(30));
const held=()=>pg.evaluate(()=>{const G=window.__game.ROOMS.state().threshold;return JSON.stringify([G.walker.b.x.toFixed(3),G.walker.b.z.toFixed(3),G.slab.page,!!G.writing,window.__game.state,
  [...document.querySelectorAll('body > *')].filter(e=>e.id!=='roomHud'&&!e.hidden&&getComputedStyle(e).display!=='none').map(e=>e.id).join()])});
const still=await held();
for(const k of ['KeyW','KeyA','KeyS','KeyD','KeyE','KeyI','KeyQ','KeyM','Space','Tab','ArrowUp']){await pg.keyboard.down(k);await pg.evaluate(()=>window.tick(8));await pg.keyboard.up(k)}
assert.equal(await held(),still,'a key typed in the box reached the game');
await pg.fill('#bzSay','');await pg.press('#bzSay','Escape');await pg.evaluate(()=>window.tick(2));
assert.ok(await value(pg,(S,G)=>!G.writing));
// every control on every page can be reached by looking at it: stand before the slab and aim at each in turn
const aimAll=page=>T(pg,(S,G,page)=>{
  const face=G.test.place.slab.face,W=face.geometry.parameters.width,H=face.geometry.parameters.height,at=new Map();
  G.test.paint();window.tick(1);
  if(page===2){
    for(let py=4;py<660;py+=6)for(let px=4;px<500;px+=6){const h=G.slab.hit(px,py);if(!h)continue;const k=[h.id,h.field?.key,h.direction,h.page].join(':');
      const q=at.get(k)||at.set(k,{x:0,y:0,n:0}).get(k);q.x+=px;q.y+=py;q.n++}
  }else for(const r of G.slab.regions)at.set(r.id,{x:r.x+r.w/2,y:r.y+r.h/2,n:1});
  const missed=[];
  for(const [k,q] of at){
    const x=q.x/q.n,y=q.y/q.n;face.updateWorldMatrix(true,false);
    const p=face.localToWorld(face.position.clone().set((x/500-.5)*W,(.5-y/660)*H,0));
    Object.assign(G.walker.b,{x:-0.72,z:-0.5,vx:0,vz:0});const dx=p.x+0.72,dz=p.z+0.5;
    S.yaw=Math.atan2(dx,-dz);S.pitch=Math.atan2(p.y-1.6,Math.hypot(dx,dz));window.tick(1);
    const h=G.test.hot,got=h?(page===2?[h.id,h.field?.key,h.direction,h.page].join(':'):h.id):'nothing';
    if(got!==k||!G.aimed())missed.push(k+' -> '+got);
  }
  return {count:at.size,missed};
},page);
for(const n of [0,1,3,4]){await act(pg,'c'+n);const r=await aimAll(n);assert.ok(r.count>=7,'page '+(n+1)+': '+r.count);assert.deepEqual(r.missed,[],'page '+(n+1))}
await act(pg,'c2');
for(let p=0;p<4;p++){const r=await aimAll(2);assert.ok(r.count>=12,'face page '+(p+1)+': '+r.count);assert.deepEqual(r.missed,[],'face page '+(p+1));await T(pg,(S,G)=>G.test.pressAt(453,66+449+29));await pg.evaluate(()=>window.tick(2))}
console.log('  every control on every page is reached by aim');
await act(pg,'c1');
await stand(pg,-0.72,-0.3,0.0);await T(pg,(S,G)=>G.test.paint());await picture(pg,'03-story');
// the face: the mirror's own sliders
await act(pg,'c2');const face=await value(pg,(S,G)=>G.self.look.face);
await T(pg,(S,G)=>G.test.pressAt(318,36+66));await pg.evaluate(()=>window.tick(3));
assert.notEqual(await value(pg,(S,G)=>G.self.look.face),face,'the face changes');
assert.equal(await value(pg,(S,G)=>G.self.people),'braskite');
await stand(pg,-0.05,-0.15,0.0);await T(pg,(S,G)=>G.test.paint());await pg.evaluate(()=>window.tick(4,true,60));await picture(pg,'04-face');
await act(pg,'c3');await act(pg,'body>');await act(pg,'cloth>');await act(pg,'height>');
await stand(pg,-0.05,-0.15,0.0);await T(pg,(S,G)=>G.test.paint());await pg.evaluate(()=>window.tick(2,true,60));await picture(pg,'05-clothes');
// the AI off: ready lines
await act(pg,'c4');await act(pg,'tell');
await pg.waitForFunction(()=>{const G=window.__game.ROOMS.state().threshold;return !G.slab.busy},null,{polling:300,timeout:120000});
assert.ok(await value(pg,(S,G)=>G.self.by==='lines'&&!!G.self.name&&!!G.self.history&&G.self.ties.length>0));
console.log('  face, clothes, and the ready lines');
// a helper switched on: the fake brain answers
helper=true;
await act(pg,'tell');
await pg.waitForFunction(()=>!window.__game.ROOMS.state().threshold.slab.busy,null,{polling:300,timeout:120000});
assert.equal(await value(pg,(S,G)=>G.self.name),'Tavo Merrin');assert.equal(await value(pg,(S,G)=>G.self.by),'ai');
await stand(pg,-0.72,-0.35,0.0);await T(pg,(S,G)=>G.test.paint());await picture(pg,'06-filled-in');
console.log('  the fake helper');
// through: onto the beach
await act(pg,'through');
await pg.waitForFunction(()=>{const S=window.__game.ROOMS.state();return !S.threshold&&!!S.world},null,{polling:500,timeout:900000});
await pg.waitForFunction(()=>window.__game.ROOMS.state().t>5.6,null,{polling:200,timeout:900000});
assert.equal(await pg.evaluate(()=>window.__game.state),'room');
const date=await pg.evaluate(()=>document.getElementById('wofAnn')?.textContent||'');assert.match(date,/17th day of Sufin/);
assert.ok(await pg.evaluate(()=>!!window.__game.ROOMS.state().test.society),'the townspeople are there');
await pg.evaluate(()=>{window.hold=true});
await picture(pg,'07-beach-arrival');await pg.evaluate(()=>{window.hold=false});
const made=await pg.evaluate(()=>JSON.parse(localStorage.getItem('emberdeep.ariCrawler')));
assert.ok(made.made&&made.name==='Tavo Merrin'&&made.people==='braskite'&&cleanSelf(made));
console.log('  stepped through onto the beach: '+date.replace(/\s+/g,' '));
await pg.evaluate(()=>window.__game.roomLeave());const after=await settledGl(pg);
console.log('  gl objects, threshold only / after the whole visit:',JSON.stringify(before),JSON.stringify(after));
// a second threshold visit leaves no more behind than the first
await pg.evaluate(()=>localStorage.removeItem('emberdeep.ariCrawler'));
const visit=async()=>{await enter(pg);await pg.waitForFunction(()=>window.__game.ROOMS.state().threshold.test.faceTab.state==='ready'&&!!window.__game.ROOMS.state().world,null,{polling:500,timeout:900000});
  await pg.evaluate(()=>window.tick(3,true));await pg.evaluate(()=>window.__game.roomLeave());return settledGl(pg)};
const a=await visit(),b=await visit();
console.log('  two visits to the threshold:',JSON.stringify(a),JSON.stringify(b));
for(const k of ['Buffer','Texture','Program','Framebuffer'])assert.ok(b[k]<=a[k]+4,`${k} come back (${a[k]} -> ${b[k]})`);
// a reload: a crawler already made goes straight to the beach
await pg.evaluate(v=>localStorage.setItem('emberdeep.ariCrawler',JSON.stringify(v)),made);await pg.close();
pg=await open(context);
assert.ok(await pg.evaluate(()=>window.__game.previewRoom('aritor',7)));
await pg.waitForFunction(()=>window.__game.ROOMS.state(),null,{polling:200,timeout:600000});
assert.ok(await pg.evaluate(()=>!window.__game.ROOMS.state().threshold),'no builder');
await pg.waitForFunction(()=>window.__game.ROOMS.state()?.world&&window.__game.ROOMS.state().t>0.3,null,{polling:500,timeout:900000});
assert.equal(await pg.evaluate(()=>window.__game.ROOMS.state().self.name),'Tavo Merrin');
console.log('  after a reload: straight to the beach');
// (what a threshold leaves beyond a visit that never saw it is made once and kept for next time: the lifelike head's files and the light the
// faces reflect. So it is printed, and what is held to is that visit after visit comes to no more than the first.)
await pg.evaluate(()=>window.__game.roomLeave());const direct=await settledGl(pg);
console.log('  gl objects after a visit straight to the beach:',JSON.stringify(direct));
for(const k of ['Texture','Framebuffer'])assert.ok(b[k]<=after[k]+4,`${k} do not pile up (${after[k]} after the first visit, ${b[k]} after the third)`);
await pg.close();

/* ---------- the twelve peoples, full length, a man and a woman by turns ---------- */
if(shots){
  const c2=await br.newContext({viewport:{width:600,height:900},deviceScaleFactor:1});pg=await open(c2);
  await pg.evaluate(()=>localStorage.removeItem('emberdeep.ariCrawler'));
  await enter(pg);const tiles=[];
  // the person alone: no dark of the arrival still lifting, and no words from the floor behind
  await pg.addStyleTag({content:'#fade,#toast,#achToast,#earLine,#roomHud{display:none!important}'});
  for(const [i,c] of CULTURES.entries()){
    await act(pg,'sex:'+(i%2?'f':'m'));await act(pg,'p:'+c.id);
    await pg.waitForFunction(()=>window.__game.ROOMS.state().threshold.test.place.person?.userData.shared?.(),null,{polling:300,timeout:300000});
    await stand(pg,0.42,-0.55,0.15,-0.2);
    await pg.evaluate(()=>{window.hold=true;const P=window.__game.ROOMS.state().threshold.test.place;P.turn(0.1,false);P.turn(0.001,true);window.tick(1,true,1)});
    tiles.push((await pg.screenshot({type:'png',timeout:0})).toString('base64'));await pg.evaluate(()=>{window.hold=false});
  }
  const sheet=await c2.newPage({viewport:{width:1500,height:1400},deviceScaleFactor:1});
  await sheet.setContent('<body style="margin:0;background:#120e1a;display:grid;grid-template-columns:repeat(6,250px);gap:0;color:#f2e8d5;font:700 22px monospace;text-align:center">'+
    CULTURES.map((c,i)=>'<figure style="margin:0"><div style="width:250px;height:560px;overflow:hidden;position:relative"><img src="data:image/png;base64,'+tiles[i]+'" style="position:absolute;width:600px;left:-175px;top:-135px"></div><figcaption style="padding:6px 0 14px">'+c.name+', '+(i%2?'woman':'man')+'</figcaption></figure>').join('')+'</body>');
  await sheet.screenshot({path:join(shots,'01-twelve-peoples.jpg'),type:'jpeg',quality:92,fullPage:true});
}
assert.deepEqual(errs.filter(e=>!/GL Driver|favicon|net::|Failed to load|URL scheme "file"/.test(e)),[]);
await br.close();server.close();
console.log('threshold ok');
