// The dressing rooms of Aritor's clothiers (docs/aritor.md "Dressing rooms"), with no page and no GPU: a room in every cloth shop and every
// other shop's floor plan as it was; what things cost; a try-on that only the glass has until it is paid for; what is owned worn and taken
// off for nothing; refusing a purse that is short; putting back, by the button and by walking away; what a save and another player's data are
// cleaned to; and the glass itself (self/fitting.js) out of reach from the other side of the wall. Part 2 (Chromium, needs a built
// index.html): a walk into a clothier's, a cloak and a hat tried, walked away from, tried again and paid for, and worn out into the street.
//   node tools/aritor_dressing_test.mjs [--node] [--shots DIR]
import assert from 'node:assert/strict';
import {register,createRequire} from 'node:module';
import {fileURLToPath} from 'node:url';
import {resolve,dirname,join} from 'node:path';
import {mkdirSync} from 'node:fs';
import * as THREE from 'three';

// the glass's figure and its files need a page; they are stood in for, so that the slate's own rows, sums and saving are the real ones
const standIns={
  './picture.js':'export const createPicture=()=>{const p={texture:null,shown:null,show(s){p.shown=s},turn(){},nudge(d){p.turned=(p.turned|0)+d},warm:async()=>{},compile:async()=>{},dispose(){}};return p};',
  '../../assets/shared-person.js':'export const loadBody=async()=>true;',
  '../../assets/figure-hair.js':'export const loadFigureHair=async()=>{};',
};
register('data:text/javascript,'+encodeURIComponent('const S='+JSON.stringify(standIns)+';export async function resolve(s,c,next){if(c.parentURL?.endsWith("/self/dressing.js")&&S[s])return{url:"data:text/javascript,"+encodeURIComponent(S[s]),shortCircuit:true};return next(s,c)}'));
const {dressingMode,SLATE_SIZE}=await import('../src/aritor/self/dressing.js');
const {SHORT}=await import('../src/aritor/self/till.js');
const {createFitting,fitSite}=await import('../src/aritor/self/fitting.js');
const {newSelf,cleanSelf,setSex}=await import('../src/aritor/self/self.js');
const {BODIES,DYES,bodiesFor,lookOf}=await import('../src/aritor/self/look.js');
const {EXTRAS,extrasFor,cleanWear,billFor,OUTFIT_PRICE,DYE_PRICE}=await import('../src/aritor/self/wardrobe.js');
const {buildPlan,planQueries}=await import('../src/aritor/plan.js');
const {storePlan,storeToWorld}=await import('../src/aritor/stores.js');
const {SEED}=await import('../src/aritor/config.js');
const {mulberry32,hashStr}=await import('../src/lib/rng.js');
const settle=()=>new Promise(r=>setTimeout(r,15));

/* ---------- the shops ---------- */
const P=planQueries(await buildPlan(SEED)),shops=P.stores.filter(s=>s.trade==='cloth');
assert.ok(shops.length>=15);
let inRoom=0;
for(const s of shops){
  const p=storePlan(s),piers=p.items.filter(i=>i.k==='pier');assert.equal(piers.length,1,'a dressing glass in the '+s.district+' clothier');assert.equal(p.fit,piers[0]);assert.equal(p.fit.glass,'long');
  const side=p.rooms.find(r=>r.id==='side');
  if(side){inRoom++;assert.equal(side.use,'dressing');assert.equal(p.fit.room,'side');for(const k of ['dresscurtain','waitbench','hooks'])assert.ok(p.items.some(i=>i.k===k),k)}
  else assert.ok(p.items.some(i=>i.k==='cornercurtain'));
  assert.ok(p.items.filter(i=>i.k==='mannequin').length>=1&&p.items.some(i=>i.k==='rack'),'it looks like a clothier');
}
// (as they were before there were dressing rooms: no lot, seed, sign or keeper moved, and no other trade's rooms changed)
const num=(k,v)=>typeof v==='number'?Math.round(v*1e4)/1e4:v,H=v=>hashStr(JSON.stringify(v,num));
assert.equal(H(P.stores.map(({lot,...s})=>s)),542832436,'the store records');
assert.equal(H(P.stores.filter(s=>s.trade!=='cloth').map(s=>{const {s:_,...p}=storePlan(s);return p})),1776786388,'the floor plans of every other trade');
assert.equal(H(shops.map(s=>{const p=storePlan(s);return [p.rooms.map(({use,...r})=>r),p.doors,p.windows,p.blind,p.doorX,p.zc,p.cx]})),1468370747,'the walls and doors of the clothiers');
console.log(`  ${shops.length} clothiers, ${inRoom} with a dressing room of its own; other shops as they were`);

/* ---------- extras and prices ---------- */
for(const b of BODIES)assert.ok(extrasFor(b.id).length>=4,b.id+' has at least four extras');
assert.deepEqual(cleanWear(['cloak','nonsense','cloak','hat','hood',7],'carter'),['hood','cloak'],'known, one to a place, in the table\'s order');
assert.deepEqual(cleanWear(['underrobe'],'gown'),[]);assert.deepEqual(cleanWear('cloak','carter'),[]);
assert.ok(Object.values(OUTFIT_PRICE).every(n=>n>=24&&n<=48)&&DYE_PRICE===6);
const price=id=>EXTRAS.find(e=>e.id===id).price;
assert.deepEqual([price('cap'),price('hood'),price('cloak'),price('jewels')],[8,12,30,60]);

/* ---------- the slate: try, pay, refuse, put back, own ---------- */
let self=newSelf(mulberry32(3));setSex(self,'m');Object.assign(self,{made:true,name:'Perrin Sallow',history:'Came over the water.'});self.look={...self.look,body:'carter'};self=cleanSelf(JSON.parse(JSON.stringify(self)));
assert.ok(!('wardrobe' in self)&&!('wear' in self.look),'a save from before has neither');
let purse=40,saved=null,commits=0;const snds=[],said=[];
const host={self:()=>self,purse:()=>purse,pay:n=>{if(purse<n)return false;purse-=n;return true},commit:s=>{self=s;saved=JSON.stringify(s);commits++},snd:n=>snds.push(n),say:t=>said.push(t),idle:fn=>fn()};
const ctx=new Proxy({measureText:s=>({width:String(s).length*9})},{get:(o,k)=>k in o?o[k]:()=>{},set:()=>true});
const d=dressingMode(host).open({renderer:{},glass:new THREE.Group(),size:{w:.74,h:1.6},changed(){}});
d.prepare();for(let i=0;i<100&&!d.ready;i++)await settle();assert.ok(d.ready);
const button=id=>{d.draw(ctx);const r=d.regions.find(q=>q.id===id);return r&&d.hit(r.x+r.w/2,r.y+r.h/2)};
const press=id=>{const h=button(id);assert.ok(h,'there is '+id+' on the slate');assert.ok(d.use(h))};
const shown=()=>{d.update(.1);return d.picture.shown.look};
press('tab2');assert.equal(d.page,2);assert.ok(!button('pay')&&!button('back')&&!d.trying);
const before=JSON.stringify(self);
press('item:cloak');press('item:hat');assert.equal(d.price,price('cloak')+price('hat'));assert.deepEqual(shown().wear,['hat','cloak']);assert.equal(JSON.stringify(self),before,'only in the glass');
press('item:hood');assert.deepEqual(d.trial.wear,['hood','cloak'],'a hood takes the hat\'s place');press('item:hood');assert.deepEqual(d.trial.wear,['cloak']);
press('turn>');assert.equal(d.picture.turned,1);
press('back');assert.ok(!d.trying&&!shown().wear,'"Put it back" drops it');
press('item:cloak');d.leave();assert.ok(!d.trying&&d.page===0,'walking away drops it');assert.equal(purse,40);assert.equal(commits,0);assert.equal(JSON.stringify(self),before);
press('tab2');press('item:jewels');press('pay');assert.equal(d.note,SHORT);assert.equal(purse,40);assert.equal(commits,0);assert.ok(d.trying);press('item:jewels');
press('item:cloak');press('item:cap');press('pay');
assert.equal(purse,40-price('cloak')-price('cap'));assert.ok(!d.trying&&commits===1&&said.length===1&&snds.includes('ding'));
assert.deepEqual(self.look.wear,['cap','cloak']);assert.deepEqual(self.wardrobe.items,['cap','cloak']);assert.ok(self.wardrobe.outfits.carter,'what they came in is theirs');
assert.equal(d.pay(),false,'not twice');
{const k=cleanSelf(JSON.parse(saved));assert.ok(k.made);assert.deepEqual(k.look,self.look);assert.deepEqual(k.wardrobe,self.wardrobe);assert.equal(k.name,'Perrin Sallow');
  assert.deepEqual(lookOf(k).items,['cap','cloak']);assert.equal(lookOf({...k,look:{...k.look,wear:undefined}}).items,undefined)}
// owned: off and on again for nothing
const left=purse;
press('item:cloak');assert.equal(d.price,0);press('pay');assert.equal(purse,left);assert.deepEqual(self.look.wear,['cap']);assert.deepEqual(self.wardrobe.items,['cap','cloak'],'still theirs');
press('item:cloak');press('pay');assert.equal(purse,left);assert.deepEqual(self.look.wear,['cap','cloak']);assert.equal(said.length,1,'no thanks for nothing');
// an outfit and its dyes; going back to the old one, in its own colors, costs nothing
const old={body:self.look.body,cloth:self.look.cloth,second:self.look.second,over:self.look.over};
purse=200;press('tab0');press('outfit:merchant');assert.equal(d.price,OUTFIT_PRICE.merchant);press('tab1');press('dye>cloth');assert.equal(d.price,OUTFIT_PRICE.merchant,'a new outfit is sold in the colors picked');
press('pay');assert.equal(purse,200-OUTFIT_PRICE.merchant);assert.equal(self.look.body,'merchant');assert.ok(self.wardrobe.outfits.carter&&self.wardrobe.outfits.merchant);
press('dye>over');assert.equal(d.price,DYE_PRICE);press('dye>cloth');assert.equal(d.price,2*DYE_PRICE,'each part');press('back');
press('tab0');press('outfit:carter');assert.equal(d.price,0);press('pay');assert.equal(purse,200-OUTFIT_PRICE.merchant);assert.deepEqual({body:self.look.body,cloth:self.look.cloth,second:self.look.second,over:self.look.over},old);
// what somebody has who was never here, and junk
assert.equal(cleanSelf({...self,wardrobe:'all of it'}).wardrobe,undefined);
{const j=cleanSelf({...self,look:{...self.look,wear:['crown','cloak',{}]},wardrobe:{outfits:{carter:{cloth:999,second:-3},robe:{cloth:1,second:2,over:3},nobody:{}},items:['crown','cloak','cloak']}});
  assert.deepEqual(j.look.wear,['cloak']);assert.deepEqual(j.wardrobe.items,['cloak']);assert.deepEqual(Object.keys(j.wardrobe.outfits),['robe'],'an outfit with colors no dye has is dropped')}
// by sex: her three figures, and each dresses
{const mine=self,s=newSelf(mulberry32(8));setSex(s,'f');Object.assign(s,{made:true,name:'Ysolde Marr',history:'Came over the water.'});self=cleanSelf(JSON.parse(JSON.stringify(s)));d.update(.1);press('tab0');
  for(const b of bodiesFor('f'))assert.ok(button('outfit:'+b.id),b.id);for(const b of bodiesFor('m'))assert.ok(!button('outfit:'+b.id));self=mine;d.update(.1)}
// somebody with no made crawler is offered nothing
{const mine=self;self=null;const n=dressingMode(host).open({renderer:{},glass:new THREE.Group(),size:{w:.74,h:1.6}});n.draw(ctx);assert.equal(n.hit(250,100),null);assert.equal(n.use({act:()=>assert.fail()}),false);assert.equal(n.pay(),false);n.dispose();self=mine}
assert.equal(SLATE_SIZE[0],500);
d.dispose();
console.log('  the slate: try, refuse, put back, walk away, pay; owned worn free; saves and junk cleaned');

/* ---------- the glass, at a clothier's ---------- */
const doc={createElement:()=>({width:0,height:0,getContext:()=>ctx})},scene=new THREE.Group(),jobs=[];let dropped=0;
const mode={id:'dressing',glass:'long',open:()=>({size:[500,660],draw(){},hit:()=>({id:'pay',label:'Pay'}),use(){},prepare(){},ready:true,update(){},leave:()=>dropped++,dispose(){}})};
const fit=createFitting({P,modes:{cloth:mode},renderer:{},materials:{solid:new THREE.ShaderMaterial()},scene,compile:()=>Promise.resolve(),document:doc,idle:fn=>jobs.push(fn)});
assert.equal(fit.shops.length,shops.length);
const s=shops.find(q=>storePlan(q).fit.room),p=storePlan(s),site=fitSite(s),room=p.rooms.find(r=>r.id==='side');assert.equal(site.room,room);
const at=(lx,lz)=>{const [x,z]=storeToWorld(s,lx,lz),eye=[x,s.floorY+1.62,z],v=[site.panel.x-x,site.panel.y-eye[1],site.panel.z-z],l=Math.hypot(...v);return {x,z,eye,dir:v.map(q=>q/l)}};
const inward=p.fit.side==='w'?1:-1,inside=at(p.fit.x+inward*1.6,p.fit.z+1),through=at(room.x0>p.rooms[0].x0?room.x0-0.5:room.x1+0.5,p.fit.z+1);
fit.update(.1,inside);jobs.shift()();fit.update(.1,inside);await settle();fit.update(.1,inside);
assert.ok(fit.ready&&fit.aimed,'in the dressing room the slate takes the look');
fit.update(.1,through);assert.ok(!fit.aimed&&!fit.press(),'not through the wall from the shop');assert.equal(dropped,1,'and the try-on is put back');
fit.dispose();
console.log(`ok  ${shops.length} clothiers: a dressing glass in each, and a wardrobe that is paid for once`);
if(process.argv.includes('--node'))process.exit(0);

/* ---------- part 2: the built game ---------- */
const root=resolve(dirname(fileURLToPath(import.meta.url)),'..'),shots=process.argv.includes('--shots')?process.argv[process.argv.indexOf('--shots')+1]:'';
let chromium;try{({chromium}=createRequire(import.meta.url)('playwright'))}catch{({chromium}=createRequire('/')('playwright'))}
const {serve}=await import('./serve.mjs'),server=await serve(root);
if(shots)mkdirSync(shots,{recursive:true});
const br=await chromium.launch({args:['--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader','--ignore-gpu-blocklist']});
try{
const view={width:shots?1280:480,height:shots?760:270},context=await br.newContext({viewport:view});
const pg=await context.newPage();pg.setDefaultTimeout(0);const errs=[];
pg.on('pageerror',e=>errs.push(String(e)));pg.on('console',m=>{if(m.type()==='error'&&!/Failed to load resource/.test(m.text()))errs.push(m.text())});
await pg.route('**/emberdeep/forge',r=>r.abort());
const made=newSelf(mulberry32(77));setSex(made,'m');Object.assign(made,{made:true,at:1,name:'Perrin Sallow',history:'Perrin came over the water.'});
made.look={...made.look,body:'carter'};
await pg.addInitScript(([crawler,quality])=>{window.__norender=true;localStorage.setItem('emberdeep.quality',quality);
  if(!sessionStorage.getItem('seeded')){localStorage.setItem('emberdeep.ariCrawler',crawler);sessionStorage.setItem('seeded','1')}
  window.requestAnimationFrame=fn=>{window.nextFrame=fn};
  window.tick=(n=1,draw=false,dt=32)=>{window.__norender=!draw;for(let i=0;i<n;i++)window.nextFrame?.(window.testClock=Math.max((window.testClock??0)+dt,performance.now()));window.__norender=true};
  setInterval(()=>{if(window.nextFrame&&!window.hold)window.tick()},60);
},[JSON.stringify(made),shots?'"high"':'"low"']);
await pg.goto(server.url+'index.html?intro=0',{timeout:120000});
await pg.waitForFunction(()=>window.__game?.genFloor,null,{timeout:120000,polling:200});
await pg.evaluate(()=>window.__game.startRun('ar1',1,true));
await pg.evaluate(()=>window.__game.previewRoom('aritor',7));
await pg.waitForFunction(()=>window.__game.ROOMS.state()?.ready,null,{polling:200,timeout:600000});
await pg.evaluate(()=>window.__game.ROOMS.state().ready);
await pg.waitForFunction(()=>{const S=window.__game.ROOMS.state();return S.world&&S.test.fitting&&document.getElementById('loading').hidden},null,{polling:300,timeout:600000});
// a clothier of the market, its dressing room and the glass
const site=await pg.evaluate(()=>{const S=window.__game.ROOMS.state(),s=S.test.fitting.shops.find(q=>q.district==='market'&&q.trade==='cloth');return {x:s.x,z:s.z}});
const s2=shops.find(q=>Math.hypot(q.x-site.x,q.z-site.z)<0.1),q=storePlan(s2),r2=q.rooms.find(r=>r.id==='side'),into=q.fit.side==='w'?1:-1,door=q.doors.find(r=>r.to==='side');
const R=(fn,arg)=>pg.evaluate(([fn,arg])=>{const S=window.__game.ROOMS.state();return new Function('S','arg','return ('+fn+')(S,arg)')(S,arg)},[fn.toString(),arg]);
const frames=async(n=4)=>{await pg.evaluate(n=>window.tick(n),n)};
const spot=(lx,lz)=>storeToWorld(s2,lx,lz);
const stand=async(from,to,pitch=-0.1,n=4)=>{const [x,z]=spot(...from),[tx,tz]=spot(...to);await R((S,a)=>S.test.put(a.x,a.z,a.yaw,a.pitch),{x,z,yaw:Math.atan2(tx-x,-(tz-z)),pitch});await frames(n)};
const picture=async name=>{if(!shots)return;await pg.evaluate(()=>{window.hold=true;window.tick(2,true)});await pg.screenshot({path:join(shots,name+'.jpg'),type:'jpeg',quality:90,timeout:0});await pg.evaluate(()=>{window.hold=false});console.log('  picture',name)};
await R(S=>S.test.time(Math.floor(S.test.sky.t)+0.45));
await stand([0,-13],[0,0],0.02);
await pg.waitForFunction(()=>window.__game.ROOMS.state().test.fitting.ready,null,{polling:300,timeout:600000});
console.log('  the glass is ready from the street');
const fx=q.fit.x,fz=q.fit.z,GLASS=[[fx+into*1.75,fz+0.52],[fx,fz+0.52]];
// the eye on a spot of the slate (canvas pixels): the panel of the room's glass, sized and placed as fitting.js has it
const aim=async(px,py)=>{
  const g=await R(S=>{const t=S.test.fitting.site;return {...t.panel}}),u=px/500,v=py/660,lx=(0.5-u)*g.w,tx=g.x+lx*Math.cos(g.yaw),tz=g.z-lx*Math.sin(g.yaw),ty=g.y+(0.5-v)*g.h;
  const [ex,ez]=spot(fx+into*1.5,fz+1.05);
  await R((S,a)=>S.test.put(a.ex,a.ez,a.yaw,0),{ex,ez,yaw:Math.atan2(tx-ex,-(tz-ez))});await frames(3);
  const eye=await R(S=>S.walker.b.y)+1.62;await R((S,a)=>{S.pitch=a},Math.atan2(ty-eye,Math.hypot(tx-ex,tz-ez)));await frames(3);
};
const control=id=>R((S,id)=>{const r=S.test.fitting.session.regions.find(q=>q.id===id);return r?{x:r.x+r.w/2,y:r.y+r.h/2}:null},id);
const press=async id=>{const c=await control(id);assert.ok(c,'there is '+id+' on the slate');await aim(c.x,c.y);assert.ok(await R(S=>S.test.fitting.aimed),'the slate takes the look');
  await pg.keyboard.down('e');await frames(2);await pg.keyboard.up('e');await frames(3)};
const state=()=>R(S=>{const b=S.test.fitting.session,k=JSON.parse(localStorage.getItem('emberdeep.ariCrawler'));return {trying:b.trying,price:b.price,setil:S.test.trade.account.setil,wear:S.self.look.wear||[],saved:k.look.wear||[],owns:k.wardrobe?.items||[]}});
await R(S=>{S.test.trade.earn(60)});
// in at the door, past the curtain
{const f=q.rooms[0];await stand([q.sx>0?f.x0+0.6:f.x1-0.6,q.zc-1.2],[q.sx>0?f.x1-1.3:f.x0+1.3,f.z0],-0.2,200);if(shots)await pg.waitForTimeout(9000);await frames(150);await picture('1-front-room')}
await stand([fx+into*1.9,r2.z1-0.35],[fx+into*0.3,r2.z0+0.8],-0.22,60);await picture('2-dressing-room');
await stand(...GLASS,-0.17,20);
await press('tab2');await press('item:cloak');await press('item:hat');
let now=await state();assert.ok(now.trying&&now.price===40,'tried on: '+JSON.stringify(now));assert.deepEqual(now.wear,[],'only in the glass');assert.deepEqual(now.saved,[]);
await stand(...GLASS,-0.17,200);await pg.waitForTimeout(shots?6000:500);await stand(...GLASS,-0.17,100);await picture('3-trying-a-cloak');
// out of the room puts it back
await stand([door.x+into*1.6,door.z],[door.x,door.z],-0.1,10);now=await state();assert.ok(!now.trying,'walking away puts it back');assert.equal(now.setil,60);
await stand(...GLASS,-0.17,20);
await press('tab2');await press('item:cloak');await press('item:hat');await press('pay');
now=await state();assert.equal(now.setil,20,'paid once');assert.ok(!now.trying);assert.deepEqual(now.wear,['hat','cloak']);assert.deepEqual(now.saved,now.wear,'saved');assert.deepEqual(now.owns,['hat','cloak']);
console.log('  tried, walked away, tried again and paid 40 setil');
// out in the street, seen from outside
await pg.keyboard.press('j');
await stand([q.doorX,-q.hd-3.2],[q.doorX,-q.hd-9],-0.08,60);await pg.waitForTimeout(3000);await frames(60);
assert.ok(await R(S=>S.ownBody),'seen from outside as the crawler');
// (the crowd joins a person's meshes of one stuff into one draw, so the cloak may be drawn under the hat's name)
const worn=await R(S=>{let n=0;S.world.W.scene.traverse(o=>{if(/^Wear/.test(o.name)&&o.visible)n+=o.geometry.attributes.position.count});return n});
assert.ok(worn>500,'in the bought clothes: '+worn);
await picture('5-outside-behind');
// (the view after that: whatever the key gives next)
await pg.keyboard.press('j');await frames(30);await picture('5-outside-front');
assert.deepEqual(errs,[],errs.join('\n'));
console.log('ok  in the city: a cloak and a hat tried by press, put back on walking away, paid, saved and worn outside');
}finally{await br.close();server.close()}
process.exit(0);
