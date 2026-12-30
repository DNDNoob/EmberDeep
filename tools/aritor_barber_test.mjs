// The barbers of Aritor and their glass (docs/aritor.md "Barbers and the fitting mirror"), with no page and no GPU: what a change costs; a
// try-on that only the glass has until it is paid for; refusing an empty purse; putting back, by the button and by walking away; what is
// saved passing cleanSelf; and the fitting mirror itself (self/fitting.js) with the city's own barbers: one alive at a time, prepared before
// it is used, taking the press only when looked at, and gone again far off. Part 2 (Chromium, needs a built index.html): the city opened by a
// crawler who is already made, a walk into a barber's, the hair changed with the key and a finger, paid for, saved, and seen from outside.
//   node tools/aritor_barber_test.mjs [--node] [--shots DIR]
import assert from 'node:assert/strict';
import {register,createRequire} from 'node:module';
import {fileURLToPath} from 'node:url';
import {resolve,dirname,join} from 'node:path';
import {mkdirSync} from 'node:fs';
import * as THREE from 'three';

// the glass's head and studio need a page; they are stood in for, so that the slate's own rows and arrows are the real ones
const standIns={
  'assets/lifelike-head.js':'export const canLoadLifelike=()=>true,loadLifelikeHead=async()=>{},loadLifelikeHair=async()=>{};',
  'face-studio.js':'export const createStudio=()=>({view(){},setFace(){},setCloth(){},render(){},async prepare(){},texture:null,scene:{traverse(){}},dispose(){}});',
};
register('data:text/javascript,'+encodeURIComponent('const S='+JSON.stringify(standIns)+';export async function resolve(s,c,next){for(const k in S)if(c.parentURL?.endsWith("/face-tab.js")&&s==="./"+k)return{url:"data:text/javascript,"+encodeURIComponent(S[k]),shortCircuit:true};return next(s,c)}'));
const {createBarber,barberMode,priceOf,PRICE,SHORT}=await import('../src/aritor/self/barber.js');
const {createFitting,fitSite}=await import('../src/aritor/self/fitting.js');
const {newSelf,cleanSelf,setSex}=await import('../src/aritor/self/self.js');
const {offers,defaultLook}=await import('../src/aritor/self/look.js');
const {readFace,faceCode}=await import('../src/player-face.js');
const {buildPlan,planQueries}=await import('../src/aritor/plan.js');
const {storePlan,storeToWorld}=await import('../src/aritor/stores.js');
const {SEED}=await import('../src/aritor/config.js');
const {mulberry32}=await import('../src/lib/rng.js');
const settle=()=>new Promise(r=>setTimeout(r,15));

/* ---------- prices ---------- */
const base=defaultLook('koshan',5,'m').face,edit=patch=>faceCode({...readFace(base),...patch}),other=(k,v)=>readFace(base)[k]===v?v+1:v;
assert.equal(priceOf(base,base),0);
for(const k of ['hair','hairColor','beard','brows'])assert.equal(priceOf(base,edit({[k]:other(k,1)})),PRICE.hair,k);
assert.equal(priceOf(base,edit({hair:other('hair',2),beard:other('beard',1)})),PRICE.hair,'one flat price however much hair');
for(const k of ['skin','eyeColor'])assert.equal(priceOf(base,edit({[k]:other(k,2)})),PRICE.face,k);
assert.equal(priceOf(base,edit({jaw:readFace(base).jaw>.5?0:1,hair:other('hair',2)})),PRICE.face,'the face and the hair together');

/* ---------- the slate: try, pay, refuse, put back ---------- */
let self=newSelf(mulberry32(3));setSex(self,'m');Object.assign(self,{made:true,name:'Perrin Sallow',history:'Came over the water.'});self=cleanSelf(JSON.parse(JSON.stringify(self)));
let purse=20,saved=null,snds=[],said=[];
const host={self:()=>self,purse:()=>purse,pay:n=>{if(purse<n)return false;purse-=n;return true},commit:s=>{self=s;saved=JSON.stringify(s)},snd:n=>snds.push(n),say:t=>said.push(t)};
const ctx=new Proxy({measureText:s=>({width:String(s).length*9})},{get:(o,k)=>k in o?o[k]:()=>{},set:()=>true});
const glassWith=async mode=>{
  const b=mode.open({renderer:{},glass:new THREE.Group(),size:{w:.74,h:.92},changed(){}});b.prepare();for(let i=0;i<100&&!b.ready;i++)await settle();assert.ok(b.ready,'the glass is up');return b;
};
const b=await glassWith(barberMode(host));
const controls=()=>{b.draw(ctx);const at=new Map();for(let y=6;y<660;y+=4)for(let x=4;x<500;x+=8){const h=b.hit(x,y);if(h)at.set([h.id,h.field?.key,h.direction,h.page].join(':'),h)}return [...at.values()]};
const arrow=(key,dir=1)=>{for(let p=0;p<4;p++){const h=controls().find(c=>c.id==='step'&&c.field.key===key&&c.direction===dir);if(h)return h;b.use(controls().find(c=>c.id==='page'&&c.page===1))}assert.fail('no row for '+key)};
const button=id=>controls().find(c=>c.id===id);
assert.deepEqual([...new Set(controls().filter(c=>c.id==='step').map(c=>c.field.key))],['hair','hairColor','beard','brows','skin','freckles','ears'].filter(k=>offers('m',k)!==false),'the slate opens on hair and skin');
assert.ok(!button('pay')&&!button('back')&&!b.trying&&!b.price,'nothing to pay when nothing changed');assert.equal(b.pay(),false);
const before=JSON.stringify(self),was=self.look.face;
b.use(arrow('hair'));assert.ok(b.trying);assert.equal(b.price,PRICE.hair);assert.equal(JSON.stringify(self),before,'a try-on is only in the glass');
b.use(button('back'));assert.ok(!b.trying&&!button('pay'),'"Put it back" drops it');assert.equal(b.trial,was);
b.use(arrow('hairColor'));b.leave();assert.ok(!b.trying,'walking away drops it');assert.equal(JSON.stringify(self),before);assert.equal(purse,20);assert.equal(saved,null);
purse=2;b.use(arrow('hair'));b.use(button('pay'));assert.equal(b.note,SHORT);assert.equal(purse,2);assert.equal(saved,null);assert.ok(b.trying,'still tried on, for when there is coin');assert.equal(JSON.stringify(self),before);
purse=20;const want=b.trial;b.use(button('pay'));
assert.equal(purse,17);assert.ok(!b.trying&&!button('pay'));assert.equal(self.look.face,want);assert.ok(saved&&said.length===1&&snds.includes('ding'));
{const k=cleanSelf(JSON.parse(saved));assert.ok(k?.made,'what is saved is read back, still made');assert.equal(k.look.face,want);assert.equal(k.name,'Perrin Sallow');assert.equal(k.history,'Came over the water.');assert.equal(k.sex,'m');assert.equal(k.people,JSON.parse(before).people);assert.equal(k.look.body,JSON.parse(before).look.body)}
b.use(arrow('jaw'));assert.equal(b.price,PRICE.face);b.use(button('pay'));assert.equal(purse,9);
assert.equal(b.pay(),false,'not twice');assert.equal(purse,9);
// by sex, as the threshold offers them
{const s=newSelf(mulberry32(8));setSex(s,'f');s.made=true;const was=self;self=s;const f=await glassWith(barberMode(host));f.draw(ctx);let beard=false;
  for(let y=60;y<520;y+=4)for(let x=4;x<500;x+=8)if(f.hit(x,y)?.field?.key==='beard')beard=true;
  assert.equal(beard,offers('f','beard')!==false);f.dispose();self=was}
// somebody who has no made crawler is offered nothing
{const was=self;self=null;const n=await glassWith(barberMode(host));n.draw(ctx);assert.equal(n.hit(250,100),null);assert.equal(n.use({id:'pay',act:()=>assert.fail()}),false);assert.equal(n.pay(),false);n.dispose();self=was}
b.dispose();
console.log('  the slate: hair '+PRICE.hair+', face '+PRICE.face+'; try, refuse, put back, walk away, pay; saved as cleanSelf reads it');

/* ---------- the mirror, at the city's barbers ---------- */
const P=planQueries(await buildPlan(SEED)),barbers=P.stores.filter(s=>s.trade==='barber');
assert.ok(barbers.length>=5);
const doc={createElement:()=>({width:0,height:0,getContext:()=>ctx})},scene=new THREE.Group(),jobs=[],opened=[],state={ready:false,left:0,disposed:0,used:[]};
const mode={id:'barber',glass:'face',open:c=>{opened.push(c);return {size:[500,660],draw(){},hit:(x,y)=>({id:'pay',label:'Pay 3 setil',px:x,py:y}),use:h=>state.used.push(h.id),prepare(){},get ready(){return state.ready},update(){},leave:()=>state.left++,dispose:()=>state.disposed++}}};
const fit=createFitting({P,modes:{barber:mode},renderer:{},materials:{solid:new THREE.ShaderMaterial()},scene,compile:()=>Promise.resolve(),document:doc,idle:fn=>jobs.push(fn)});
assert.equal(fit.shops.length,barbers.length);
const s=barbers[0],site=fitSite(s);
const me=(x,z,look)=>{const eye=[x,s.floorY+1.62,z],d=look?[look.x-x,look.y-eye[1],look.z-z]:[0,0,1],l=Math.hypot(...d);return {x,z,eye,dir:d.map(v=>v/l)}};
// before the glass, one step and a half out into the room
const stand=(dx=0,out=1.5)=>storeToWorld({x:site.panel.x,z:site.panel.z,yaw:site.panel.yaw},dx,-out);
fit.update(.1,me(s.x+400,s.z));assert.ok(!fit.site&&!jobs.length&&!scene.children.length,'nothing far from a barber');
const [fx,fz]=storeToWorld(s,storePlan(s).doorX,-storePlan(s).hd-7);
fit.update(.1,me(fx,fz));assert.equal(fit.site.store,s,'the nearest shop is made ready from the street');assert.equal(opened.length,0,'in an idle moment');
jobs.shift()();assert.equal(opened.length,1);assert.equal(scene.children.length,2);assert.ok(!fit.ready);
const [ax,az]=stand();
fit.update(.1,me(ax,az,site.panel));assert.ok(!scene.children[0].visible,'the glass is not shown before it is ready');
state.ready=true;fit.update(.1,me(ax,az,site.panel));await settle();fit.update(.1,me(ax,az,site.panel));
assert.ok(fit.ready&&scene.children.every(o=>o.visible));
assert.equal(P.storeAt(ax,az),s,'one stands in the shop');
assert.ok(fit.aimed&&fit.label==='Pay 3 setil','looked at, it takes the press');assert.ok(fit.press());assert.deepEqual(state.used,['pay']);
fit.update(.1,me(ax,az,{x:2*ax-site.panel.x,y:site.panel.y,z:2*az-site.panel.z}));assert.ok(!fit.aimed&&!fit.press(),'looked away, the press is not taken');
fit.update(.1,{...me(ax,az,site.panel),busy:true});assert.ok(!fit.aimed,'nor while something else wants it');
fit.update(.1,{...me(ax,az,site.panel),watching:true});assert.ok(!fit.aimed,'nor for a watcher');
{const e=me(ax,az,site.panel);assert.ok(fit.tap(e.eye,e.dir),'a finger on the slate');assert.equal(state.used.length,2)}
const left=state.left;fit.update(.1,me(fx,fz,site.panel));assert.equal(state.left,left+1,'out of the shop, the try-on is dropped');assert.ok(!fit.aimed);
fit.update(.1,me(fx,fz));assert.equal(state.left,left+1,'once');
fit.update(.1,me(s.x+400,s.z));assert.ok(!fit.site&&!scene.children.length&&state.disposed===1,'taken down far off');
fit.update(.1,me(fx,fz));assert.equal(jobs.length,1);fit.dispose();jobs.shift()();assert.ok(!scene.children.length&&opened.length===1,'leaving the city before it was built builds nothing');
console.log(`ok  ${barbers.length} barbers: the glass is made ready as one comes near, one at a time, and works by press and touch`);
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
made.look={...made.look,face:faceCode({...readFace(made.look.face),hair:2,beard:0})};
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
// the barber by the market, the shop's frame and the glass
const site=await pg.evaluate(()=>{const S=window.__game.ROOMS.state(),F=S.test.fitting,s=F.shops.find(q=>q.district==='market');return {x:s.x,z:s.z,yaw:s.yaw}});
const R=(fn,arg)=>pg.evaluate(([fn,arg])=>{const S=window.__game.ROOMS.state();return new Function('S','arg','return ('+fn+')(S,arg)')(S,arg)},[fn.toString(),arg]);
const frames=async(n=4)=>{await pg.evaluate(n=>window.tick(n),n)};
const local=(o,lx,lz)=>{const c=Math.cos(o.yaw),n=Math.sin(o.yaw);return [o.x+lx*c+lz*n,o.z-lx*n+lz*c]};
const stand=async(x,z,tx,tz,pitch=-0.08)=>{await R((S,a)=>S.test.put(a.x,a.z,Math.atan2(a.tx-a.x,-(a.tz-a.z)),a.pitch),{x,z,tx,tz,pitch});await frames()};
const picture=async name=>{if(!shots)return;await pg.evaluate(()=>{window.hold=true;window.tick(2,true)});await pg.screenshot({path:join(shots,name+'.jpg'),type:'jpeg',quality:90,timeout:0});await pg.evaluate(()=>{window.hold=false});console.log('  picture',name)};
await R(S=>S.test.time(Math.floor(S.test.sky.t)+0.45));
let [x,z]=local(site,0,-13);await stand(x,z,site.x,site.z,0.02);
await pg.waitForFunction(()=>window.__game.ROOMS.state().test.fitting.ready,null,{polling:300,timeout:600000});
const fit=await R(S=>{const q=S.test.fitting.site;return {x:q.x,y:q.y,z:q.z,yaw:q.yaw,panel:q.panel,glass:q.glass}});
console.log('  the glass is ready from the street');
await frames(40);await picture('1-front-from-the-street');
// in at the door, and before the glass
const before=(out,side=0)=>local(fit,side,-out),look=async(from,to,pitch)=>stand(from[0],from[1],to[0],to[1],pitch);
// aims the eye at a spot of the slate (canvas pixels)
const aim=async(px,py,out=1.45)=>{
  const u=px/500,v=py/660,p=fit.panel,lx=(0.5-u)*p.w,tx=p.x+lx*Math.cos(p.yaw),tz=p.z-lx*Math.sin(p.yaw),ty=p.y+(0.5-v)*p.h,[ex,ez]=before(out,fit.panel?((fit.panel.x-fit.x)*Math.cos(fit.yaw)-(fit.panel.z-fit.z)*Math.sin(fit.yaw))*0.5:0);
  await stand(ex,ez,tx,tz,0);const eye=await R(S=>S.walker.b.y)+1.62;
  await R((S,a)=>{S.pitch=a},Math.atan2(ty-eye,Math.hypot(tx-ex,tz-ez)));await frames(3);
};
const control=id=>R((S,id)=>{const b=S.test.fitting.session,r=b.regions.find(q=>q.id===id);return r?{x:r.x+r.w/2,y:r.y+r.h/2}:null},id);
// (the arrow of a row of the face page, found by asking the slate what is where)
const arrow=(key,dir)=>R((S,a)=>{const b=S.test.fitting.session;for(let y=80;y<510;y+=5)for(let x=4;x<500;x+=8){const h=b.hit(x,y);if(h?.field?.key===a.key&&h.direction===a.dir)return {x,y}}return null},{key,dir});
const press=async()=>{await pg.keyboard.down('e');await frames(2);await pg.keyboard.up('e');await frames(2)};
const state=()=>R(S=>{const b=S.test.fitting.session;return {trying:b.trying,price:b.price,note:b.note,aimed:S.test.fitting.aimed,label:S.test.fitting.label,setil:S.test.trade.account.setil,face:S.self.look.face,saved:JSON.parse(localStorage.getItem('emberdeep.ariCrawler')).look.face}});
await R(S=>{S.test.trade.earn(20)});
const start=await state();assert.equal(start.setil,20);
const hair=await arrow('hair',1);assert.ok(hair,'the hair row is on the first page');
await aim(hair.x,hair.y);let now=await state();assert.ok(now.aimed,'the slate takes the look');
await press();await press();now=await state();assert.ok(now.trying&&now.price===3,'tried on: '+JSON.stringify(now));assert.equal(now.face,start.face,'only in the glass');assert.equal(now.saved,start.face);
const color=await arrow('hairColor',1);await aim(color.x,color.y);await press();await press();await press();
const beard=await arrow('beard',1);await aim(beard.x,beard.y);await press();await press();
await look(before(1.5,0.1),[fit.x,fit.z],-0.1);await frames(20);
{const [ex,ez]=before(1.75,((fit.panel.x-fit.x)*Math.cos(fit.yaw)-(fit.panel.z-fit.z)*Math.sin(fit.yaw))*0.5);const [tx,tz]=before(0,((fit.panel.x-fit.x)*Math.cos(fit.yaw)-(fit.panel.z-fit.z)*Math.sin(fit.yaw))*0.5);await stand(ex,ez,tx,tz,-0.14);await frames(400);await pg.waitForTimeout(8000);await picture('3-glass-and-slate-trying')}
// walking out puts it back
[x,z]=local(site,0,-9);await stand(x,z,site.x,site.z);now=await state();assert.ok(!now.trying,'walking away puts it back');assert.equal(now.setil,start.setil);
// again, and paid, with a finger on the slate
await aim(hair.x,hair.y);await press();await press();await aim(color.x,color.y);await press();await press();await press();await aim(beard.x,beard.y);await press();await press();
const want=(await state()),pay=await control('pay');assert.ok(want.trying&&pay,'there is a Pay button');
await aim(pay.x,pay.y);assert.equal((await state()).label,'Pay 3 setil');await press();
now=await state();assert.equal(now.setil,start.setil-3,'paid once');assert.ok(!now.trying);assert.notEqual(now.face,start.face);assert.equal(now.saved,now.face,'saved');
await picture('3b-paid');
console.log('  tried, walked away, tried again and paid 3 setil');
// the whole front room, from the doorway side, and the workroom
await frames(5);
if(shots){
  const inside=async(lx,lz,tx,tz,pitch,name)=>{const a=local(site,lx,lz),b=local(site,tx,tz);await stand(a[0],a[1],b[0],b[1],pitch);await frames(40);await picture(name)};
  const s=barbers.find(q=>q.district==='market'),q=storePlan(s),f=q.rooms[0],w=q.fit.side==='w'?-1:1;
  await inside(q.doorX,-q.hd+0.55,q.fit.x+(w<0?0.8:-0.8),q.fit.z+0.9,-0.2,'2-front-room');
  await inside(w<0?f.x1-0.5:f.x0+0.5,f.z0+0.5,w<0?f.x0:f.x1,f.z1-1.5,-0.22,'2b-front-room-across');
  await inside(q.fit.x-w*2.5,q.fit.z,q.fit.x,q.fit.z,-0.18,'2c-the-chairs');
  // the workroom behind, from two of its corners
  const w2=q.rooms[1],tub=q.items.find(i=>i.k==='washtub');
  await inside(tub.x<(w2.x0+w2.x1)/2?w2.x1-0.4:w2.x0+0.4,w2.z0+0.4,tub.x,tub.z,-0.32,'4-workroom');
  await inside(tub.x<(w2.x0+w2.x1)/2?w2.x0+0.4:w2.x1-0.4,w2.z1-0.4,(w2.x0+w2.x1)/2,w2.z0,-0.3,'4b-workroom-back');
  // from outside, as others see the crawler
  await pg.keyboard.press('j');await inside(q.doorX,-q.hd-3.5,q.doorX,-q.hd-9,-0.05,'5-outside-behind');
  assert.ok(await R(S=>S.ownBody),'seen from outside as the crawler');
  await pg.keyboard.press('j');await frames(30);await picture('5-outside-front');
}
assert.deepEqual(errs,[],errs.join('\n'));
console.log('ok  in the city: the glass by press, put back on walking away, paid and saved');
}finally{await br.close();server.close()}
process.exit(0);
