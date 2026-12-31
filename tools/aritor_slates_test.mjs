// The market's slates and boards in the city, headless, with the real plan: where every slate stands, that a customer can walk up and
// work each of its cells, buying and selling, stalls at night, a new day, spectators, a party's one market, and that the boards moved
// nothing else in the plan.   node tools/aritor_slates_test.mjs
import assert from 'node:assert/strict';
import {spawnSync} from 'node:child_process';
import {createHash} from 'node:crypto';
import {register} from 'node:module';
import {fileURLToPath} from 'node:url';

// run with --plain: the same plan built with no price boards, printed as a digest
const PLAIN=process.argv.includes('--plain');
if(PLAIN)register('data:text/javascript,'+encodeURIComponent(`export async function load(url,ctx,next){const r=await next(url,ctx);
  if(!url.endsWith('/src/aritor/town.js'))return r;const s=String(r.source),a='for(const m of P.markets){const s=site(';
  if(!s.includes(a))throw new Error('the price board loop has moved: update aritor_slates_test');return {...r,source:s.replace(a,'for(const m of []){const s=site(')}}`));

const {buildPlan,planQueries,toWorld}=await import('../src/aritor/plan.js');
const {chunkAt,CHUNK}=await import('../src/aritor/config.js');
const P=planQueries(await buildPlan(7));
const digest=(solids,props)=>createHash('sha1').update(Buffer.from(P.lots.buffer,P.lots.byteOffset,P.lots.byteLength)).update(JSON.stringify([solids,props,P.boards,P.curios])).digest('hex');
if(PLAIN){console.log(digest(P.solids,P.props.map(l=>l)));process.exit(0)}

const THREE=await import('three');
const {storeQueries,storePlan,storeToWorld,storeLocal}=await import('../src/aritor/stores.js');
if(!P.storeAt)storeQueries(P);
const {createWalk}=await import('../src/aritor/walk.js');
const {createLife}=await import('../src/aritor/life.js');
const {cityBook}=await import('../src/aritor/people/book.js');
const {createSociety}=await import('../src/aritor/people/society.js');
const {createTrade,SAVE_KEY}=await import('../src/aritor/trade/trade.js');
const {slateSpots,counterOf,hides,layout,hitSlate,facePoint,drawSlate,drawNews,newsLayout,NEWS_PX,shutAt,REACH,POOL}=await import('../src/aritor/trade/slates.js');
const {GOODS,goodsFor}=await import('../src/aritor/trade/goods.js');
const {stories}=await import('../src/aritor/trade/stories.js');
const {newsView}=await import('../src/aritor/trade/views.js');
const {createWord,boardStories}=await import('../src/aritor/trade/word.js');
const {BOARD,XP_A_DAY}=await import('../src/aritor/news-book.js');
const {XP}=await import('../src/aritor/trade/account.js');
const {NOTHING_HEARD}=await import('../src/aritor/trade/views.js');
const {ADDED}=await import('../src/aritor/trade/trade.js');
const {createSkills}=await import('../src/aritor/skills.js');
const {GEM_SETIL,GEM_BACK}=await import('../src/aritor/config.js');
const {SLATE,PRICE_BOARD,SHIP_BOARD}=await import('../src/assets/aritor-trade.js');
const {skyState}=await import('../src/aritor/hours.js');
const {createClock}=await import('../src/aritor/clock.js');
const {HOURS}=await import('../src/aritor/events/kit.js');
const room=(await import('../src/door-rooms/aritor.js')).default;

const walk=createWalk(P),spots=slateSpots(P),EYE=1.6,DT=1/30;
const props=P.props.flat().filter(Boolean),keeps=props.filter(p=>p.kind==='spot'&&p.act==='keep');
const why=s=>`${s.trade} ${s.store?'shop':'stall'} at ${s.x.toFixed(1)},${s.z.toFixed(1)} (${s.district})`;

/* ---- the plan is as it was, but for the boards ---- */
{
  const added=(P.priceBoards.length+P.shipBoards.length)*5,boardProps=P.props.flat().filter(p=>p?.kind==='priceboard').length;
  assert.equal(boardProps,P.priceBoards.length);
  const near=(list,r,top)=>s=>s.r!==undefined&&list.some(b=>Math.hypot(s.x-b.x,s.z-b.z)<r&&Math.abs(s.top-P.heightAt(s.x,s.z)-top)<1e-6);
  const mine=s=>near(P.priceBoards,1.3,2.7)(s)||near(P.shipBoards,1.6,2.9)(s);
  assert.equal(P.props.flat().filter(p=>p?.kind==='shipboard').length,P.shipBoards.length);
  const extra=P.solids.filter(mine);assert.equal(extra.length,added,'five posts a board');
  const got=digest(P.solids.filter(s=>!mine(s)),P.props.map(l=>l.filter(p=>p.kind!=='priceboard'&&p.kind!=='shipboard')));
  const run=spawnSync(process.execPath,[fileURLToPath(import.meta.url),'--plain'],{encoding:'utf8',timeout:60000});
  assert.equal(run.status,0,run.stderr);
  assert.equal(got,run.stdout.trim(),'lots, solids, props, boards and curios are what they were');
  console.log('  plan ok: '+P.priceBoards.length+' boards, and '+P.shipBoards.length+' of news, nothing else moved');
}

/* ---- every market has a board one can walk up to ---- */
const stroll=(way)=>{
  const b={x:way[0][0],z:way[0][1]},from={...b};if(walk.blocked(b.x,b.z))return null;
  for(const [tx,tz] of way.slice(1)){let there=false;for(let i=0;i<300&&!there;i++){const dx=tx-b.x,dz=tz-b.z,l=Math.hypot(dx,dz);if(l<0.12){there=true;break}const k=Math.min(1,0.1/l);b.x+=dx*k;b.z+=dz*k;walk.collide(b,from)}if(!there)return null}
  return b;
};
for(const m of P.markets){
  const b=P.priceBoards.find(b=>b.trade===m.trade&&Math.hypot(b.x-m.x,b.z-m.z)<60);assert.ok(b,'a board at the '+m.trade+' market');
  const front=toWorld(b,0,-2.5),ok=[[0,-7],[-4,-6],[4,-6],[0,-4],[-6,-3],[6,-3]].some(([x,z])=>stroll([toWorld(b,x,z),front]));
  assert.ok(ok,'the '+m.trade+' board is reached from in front');
  assert.ok(Math.abs(P.heightAt(b.x,b.z)-b.y)<0.05&&P.heightAt(b.x,b.z)>0,'on the ground');
  // nothing stands between it and a reader
  for(const p of P.props.flat()){if(!p||!['stall','cart','mark','sign','board','curio','shipboard'].includes(p.kind))continue;const [lx,,lz]=((dx,dz)=>[dx*Math.cos(b.yaw)-dz*Math.sin(b.yaw),0,dx*Math.sin(b.yaw)+dz*Math.cos(b.yaw)])(p.x-b.x,p.z-b.z);
    assert.ok(!(lz<-0.5&&lz>-5.5&&Math.abs(lx)<1.2),'a '+p.kind+' stands before the '+m.trade+' board')}
}
console.log('  boards ok: '+P.markets.length+' markets');

/* ---- beside them, the news ---- */
{
  const local=(b,p)=>{const dx=p.x-b.x,dz=p.z-b.z,c=Math.cos(b.yaw),n=Math.sin(b.yaw);return [dx*c-dz*n,dx*n+dz*c]};
  assert.ok(P.shipBoards.length>=2,'at least two squares have one: '+P.shipBoards.length);
  for(const b of P.shipBoards){
    const m=P.markets.find(m=>m.trade===b.trade&&Math.hypot(b.x-m.x,b.z-m.z)<60),price=P.priceBoards.find(p=>p.trade===b.trade&&Math.hypot(p.x-b.x,p.z-b.z)<20);
    assert.ok(m&&price,'beside the '+b.trade+' price board');
    assert.ok(Math.hypot(b.x-price.x,b.z-price.z)>=(PRICE_BOARD.w+SHIP_BOARD.w)/2,'clear of it');
    // faces the middle of its square, on the ground, and can be walked up to
    const [,mz]=local(b,m);assert.ok(mz<0,'faces the square');
    assert.ok(Math.abs(P.heightAt(b.x,b.z)-b.y)<0.05);
    const front=toWorld(b,0,-2.5);assert.ok([[0,-7],[-4,-6],[4,-6],[0,-4],[-6,-3],[6,-3]].some(([x,z])=>stroll([toWorld(b,x,z),front])),'the '+b.trade+' news board is reached');
    for(const p of P.props.flat()){if(!p||!['stall','cart','mark','sign','board','curio','priceboard','shipboard'].includes(p.kind))continue;const [lx,lz]=local(b,p);
      assert.ok(!(lz<-0.5&&lz>-5.5&&Math.abs(lx)<1.2),'a '+p.kind+' stands before the '+b.trade+' news board')}
    // and it does not stand in the way of its neighbor's readers
    const [lx,lz]=local(price,b);assert.ok(!(lz<-0.3&&lz>-5.5&&Math.abs(lx)<2.5),'it stands before the price board');
  }
  console.log('  news boards ok: '+P.shipBoards.length+' of '+P.markets.length+' squares');
}

/* ---- a slate for every keeper who trades ---- */
const has=new Set(spots.map(s=>s.keeper.x+','+s.keeper.z));
{
  let want=0;
  for(const q of keeps){
    const store=q.store?P.storeAt(q.x,q.z):null;
    const stall=store?null:props.find(p=>p.kind==='stall'&&p.trade&&Math.hypot(q.x-toWorld(p,0,0.95)[0],q.z-toWorld(p,0,0.95)[1])<=0.9);
    const trade=store?.trade||stall?.trade;if(!trade||!goodsFor(trade).length||store&&!counterOf(store,q))continue;
    want++;assert.ok(has.has(q.x+','+q.z),'a slate for the '+trade+' keeper at '+q.x.toFixed(1)+','+q.z.toFixed(1));
  }
  // one keeper a shop, the one behind the counter
  assert.equal(new Set(spots.filter(s=>s.store).map(s=>s.store)).size,spots.filter(s=>s.store).length);
  for(const st of P.stores)if(goodsFor(st.trade).length)assert.ok(spots.some(s=>s.store===st),'a slate in every shop and tavern: '+st.trade+' at '+st.x.toFixed(0)+','+st.z.toFixed(0));
  assert.equal(spots.length,want);assert.equal(new Set(spots.map(s=>s.key)).size,spots.length);
  for(const s of spots){const n=goodsFor(s.trade).length;assert.ok(n>0&&n<=6,s.trade+' has '+n+' goods: a slate holds six')}
  console.log('  spots ok: '+spots.filter(s=>s.stall).length+' stalls, '+spots.filter(s=>s.store).length+' shops');
}

/* ---- each stands on the floor, out of everything, and can be walked up to and worked ---- */
// where a customer stands: before the slate, on their side of it. In a shop or tavern, everywhere the walker's own rule gets to from
// the street door is found first (a flood over a 20 cm grid)
const inside=new Map(),STEP_=0.2;
function reachable(store){
  let seen=inside.get(store);if(seen)return seen;
  const p=storePlan(store),todo=[[p.doorX,-p.hd-0.5]];seen=new Set();inside.set(store,seen);
  const key=(x,z)=>Math.round(x/STEP_)+','+Math.round(z/STEP_),W=(x,z)=>storeToWorld(store,x,z);seen.add(key(...todo[0]));
  while(todo.length){const [x,z]=todo.pop();
    for(const [dx,dz] of [[STEP_,0],[-STEP_,0],[0,STEP_],[0,-STEP_]]){const nx=x+dx,nz=z+dz,k=key(nx,nz);
      if(seen.has(k)||Math.abs(nx)>p.hw||nz>p.hd||nz<-p.hd-1||!walk.allowed(...W(nx,nz),...W(x,z)))continue;seen.add(k);todo.push([nx,nz])}}
  return seen;
}
function customer(s){
  for(const d of [1.0,0.8,1.2,0.65])for(const side of [0,0.3,-0.3,0.6,-0.6]){
    const c=toWorld(s,side,SLATE.z-d);if(walk.blocked(c[0],c[1]))continue;
    if(s.store){
      const [lx,lz]=storeLocal(s.store,...c);
      if(P.storeAt(...c)===s.store&&reachable(s.store).has(Math.round(lx/STEP_)+','+Math.round(lz/STEP_)))return {x:c[0],z:c[1]};
    }else for(const [x,z] of [[0,-2.6],[-1.6,-2.2],[1.6,-2.2],[0,-1.7],[-2.6,-1.2],[2.6,-1.2]]){const b=stroll([toWorld(s,x,z),c]);if(b)return b}
  }
  return null;
}
const ground=(x,z)=>walk.ground(x,z);
const aim=(from,y,at)=>{const dx=at[0]-from.x,dy=at[1]-(y+EYE),dz=at[2]-from.z,l=Math.hypot(dx,dy,dz);
  return {dir:[dx/l,dy/l,dz/l],yaw:Math.atan2(dx,-dz),pitch:Math.asin(dy/l),eye:[from.x,y+EYE,from.z]}};
function solidAt(x,z,foot,own){
  for(const i of [-CHUNK,0,CHUNK])for(const j of [-CHUNK,0,CHUNK]){const c=chunkAt(x+i,z+j);if(c<0)continue;
    for(const q of P.solidsOf(c)){
      if(q.off||q.top<=foot+0.25||own&&q.r!==undefined&&Math.hypot(q.x-own.x,q.z-own.z)<0.01)continue;
      if(q.r!==undefined){if(Math.hypot(x-q.x,z-q.z)<q.r)return q;continue}
      const co=Math.cos(q.yaw),si=Math.sin(q.yaw),dx=x-q.x,dz=z-q.z;if(Math.abs(dx*co-dz*si)<q.w/2&&Math.abs(dx*si+dz*co)<q.d/2)return q}}
  return null;
}
const stand=new Map(),bad=[];
for(const s of spots){
  // the foot: the floor in a shop, and no leg in the air or deeper than it reaches at a stall
  for(const side of [-1,1]){const [x,z]=toWorld(s,side*(SLATE.w/2-0.1),0),g=ground(x,z),gap=s.y-g;
    if(gap>0.125||gap<-0.2)bad.push(why(s)+': a leg is '+(gap>0?'off the ground by ':'sunk by ')+Math.abs(gap).toFixed(2))}
  // (the plan's one solid for a stall is a circle round all of it, easel and all; anything else there is in the way)
  for(const side of [-0.47,-0.24,0,0.24,0.47]){const [x,z]=toWorld(s,side,0),hit=solidAt(x,z,ground(x,z),s.stall);if(hit)bad.push(why(s)+': inside something solid')}
  if(s.store){const p=storePlan(s.store),[lx,lz]=storeLocal(s.store,s.x,s.z);
    if(lz<-p.hd+1.8&&Math.abs(lx-p.doorX)<0.8+SLATE.w/2)bad.push(why(s)+': in the doorway');
    const f=p.rooms[0],half=SLATE.w/2;
    if(lx-half<f.x0-0.01||lx+half>f.x1+0.01||lz<f.z0||lz>f.z1)bad.push(why(s)+': not in the front room');
    const over=(r,g=0)=>lx-half<r.x1+g-0.01&&lx+half>r.x0-g+0.01&&lz-0.08<r.z1+g&&lz+0.08>r.z0-g;
    // (at a full counter its edge may lie along the end of the way in from the door, never across the middle of it)
    if(p.keep.some(r=>Math.abs(r.z1-(p.zc-0.36))>1e-6&&!(r===p.keep[0]&&Math.abs(lx-p.doorX)>0.6)&&over(r)))bad.push(why(s)+': in a way through the shop');
    if(p.doors.some(r=>over(r,0.3)))bad.push(why(s)+': in a doorway')}
  const c=customer(s);if(!c){bad.push(why(s)+': no customer can get to it');continue}
  stand.set(s,c);
  const y=ground(c.x,c.z),rows=goodsFor(s.trade).length;
  for(const cell of layout(rows)){
    const q=aim(c,y,facePoint(s,cell.x+cell.w/2,cell.y+cell.h/2)),h=hitSlate(s,q.eye,q.dir);
    if(!h||h.t>REACH||Math.hypot(h.px-cell.x-cell.w/2,h.py-cell.y-cell.h/2)>2){bad.push(why(s)+': cell '+cell.id+' cannot be aimed at');break}
  }
  // whoever stands before the keeper to talk sees them past the slate, not through it
  const front=toWorld({x:s.keeper.x,z:s.keeper.z,yaw:s.yaw},0,-1.7),q=aim({x:front[0],z:front[1]},ground(...front),[s.keeper.x,s.y+1.55,s.keeper.z]);
  if(hitSlate(s,q.eye,q.dir,4))bad.push(why(s)+': it stands before the keeper\'s face');
}
assert.equal(bad.length,0,bad.length+' faults in '+spots.length+' slates:\n'+bad.slice(0,20).join('\n'));
console.log('  standing ok: every slate grounded, clear, reachable and every cell aimable');

/* ---- nobody stands, browsing or watching, between a reader and the chalk ---- */
{
  const looking=props.filter(p=>p.kind==='spot'&&(p.act==='browse'||p.act==='watch'));
  const hid=spots.filter(s=>looking.some(p=>hides(s,p)));
  assert.equal(hid.length,0,hid.length+' of '+spots.length+' slates hidden by a browse or watch spot: '+hid.slice(0,8).map(why).join('; '));
  console.log('  view ok: no browse or watch spot before any slate');
}

/* ---- at work ---- */
const ctx2d=()=>new Proxy({measureText:t=>({width:t.length*13})},{get:(o,k)=>k in o?o[k]:()=>{},set:()=>true});
const doc={createElement:()=>({width:0,height:0,getContext:ctx2d})};
const materials=()=>({solid:new THREE.ShaderMaterial({uniforms:{uSign:{value:null}}})});
const D=skyState(0),D0=Math.floor(D.t);
function visit({saved=null,gems=5,salt=3,clock,skills,standing=()=>1,willTrade=()=>true,book=null,news=null}={}){
  const V={gems,says:[],sounds:[],saves:[],books:[],scene:new THREE.Scene()};
  V.T=createTrade({P,saved,salt,clock,skills,save:v=>V.saves.push(JSON.stringify(v)),say:t=>V.says.push(t),snd:n=>V.sounds.push(n),purse:()=>V.gems,
    takeGems:n=>V.gems>=n&&(V.gems-=n,true),giveGems:n=>V.gems+=n,standing,willTrade,book,news,saveNews:v=>V.books.push(JSON.stringify(v)),materials:materials(),scene:V.scene,document:doc});
  V.ctx={day:D0,title:D.title,hour:HOURS.sunset};
  V.step=(me,n=1)=>{for(let i=0;i<n;i++)V.T.update(DT,{...me,press:i?false:me.press},V.ctx)};
  V.settle=me=>V.step({...me,press:false},40);
  V.slot=s=>V.T.slates.slots.find(q=>q.spot?.key===s.key);
  // look at a cell of a slate from the customer's place
  V.look=(s,id,extra={})=>{const c=stand.get(s),y=ground(c.x,c.z),cell=layout(goodsFor(s.trade).length).find(q=>q.id===id),q=aim(c,y,facePoint(s,cell.x+cell.w/2,cell.y+cell.h/2));return {x:c.x,y,z:c.z,yaw:q.yaw,pitch:q.pitch,press:false,crouch:false,...extra}};
  V.press=(s,id)=>{const me=V.look(s,id);V.settle(me);V.says.length=0;V.sounds.length=0;V.step({...me,press:true});return V.says.join(' | ')};
  V.data=()=>JSON.parse(V.saves.at(-1));
  V.book=()=>V.T.news.data();
  return V;
}
const stall=spots.find(s=>s.stall),shop=spots.find(s=>s.store);
for(const s of [stall,shop]){
  const V=visit({gems:3}),id=goodsFor(s.trade)[0],name=GOODS[id].name;
  V.settle(V.look(s,'buy:0'));
  assert.ok(V.T.aimed,'aimed at '+why(s));assert.ok(V.slot(s).view&&V.slot(s).face.visible,'the slate is drawn');assert.equal(V.slot(s).view.hot,'buy:0');
  assert.equal(V.slot(s).view.rows[0].name,name);assert.ok(V.data().seen[id].price>0,'a price looked at is remembered');
  assert.equal(V.press(s,'buy:0'),'You have not enough coin.');assert.ok(V.T.used&&V.sounds.includes('seal'));
  V.press(s,'buyCoins');assert.equal(V.gems,2);assert.equal(V.T.account.setil,GEM_SETIL);
  V.press(s,'buyCoins');V.press(s,'buyCoins');assert.equal(V.gems,0);assert.equal(V.T.account.setil,3*GEM_SETIL);
  assert.equal(V.press(s,'buyCoins'),'You have no gem to change.');
  assert.equal(V.press(s,'sell:0'),'You have none of that to sell.');
  V.gems=200;for(let i=0;i<200;i++)V.press(s,'buyCoins');
  const coins=V.T.account.setil,price=V.T.account.quote(id,s.district).buy;
  assert.equal(V.press(s,'buy:0'),'');assert.equal(V.T.account.setil,coins-price);assert.equal(V.T.account.count(id),1);assert.ok(V.sounds.includes('key'));
  assert.equal(V.slot(s).view.rows[0].have,1,'the slate shows it');assert.equal(V.data().lots[0][0],id,'and it is saved');
  const had=V.T.account.setil;V.press(s,'sell:0');assert.ok(V.T.account.setil>had&&V.T.account.setil<had+price,'sold for less than it costs');assert.equal(V.T.account.count(id),0);assert.ok(V.sounds.includes('ding'));
  {const rich=visit({saved:{v:1,setil:1e6}});let full='';for(let i=0;i<30&&!full;i++)full=rich.press(s,'buy:0');assert.equal(full,'Your pack is full.');assert.equal(rich.T.account.room(),0)}
  const g=V.gems,c=V.T.account.setil;V.press(s,'buyGem');assert.equal(V.gems,g+1);assert.equal(V.T.account.setil,c-GEM_BACK);
  // walking off lets go
  const me=V.look(s,'buy:0'),far={...me,x:me.x+40,press:true};V.says.length=0;V.step(far);assert.ok(!V.T.aimed&&!V.T.used&&!V.says.length,'walked off');
  V.T.dispose();assert.equal(V.scene.children.length,0,'taken down');
}
console.log('  trading ok: a stall and a shop');

/* ---- a keeper who refuses ---- */
{
  const V=visit({willTrade:()=>false,saved:{v:1,setil:100}});
  assert.equal(V.press(stall,'buy:0'),'The keeper will not trade with you.');assert.equal(V.press(stall,'buyCoins'),'The keeper will not trade with you.');
  assert.equal(V.T.account.setil,100);assert.equal(V.gems,5);assert.ok(V.slot(stall).view.refused);
}
/* ---- night, a new day, spectators ---- */
{
  const V=visit(),me=V.look(stall,'buy:0');V.settle(me);assert.ok(V.T.aimed);
  V.ctx={...V.ctx,hour:HOURS.night};V.settle(me);assert.ok(shutAt(stall,HOURS.night)&&!V.slot(stall)&&!V.T.aimed,'stalls shut at night');
  assert.ok(!shutAt(shop,HOURS.night));V.settle(V.look(shop,'buy:0'));assert.ok(V.T.aimed&&V.slot(shop),'shops keep trading');
  V.ctx={...V.ctx,hour:HOURS.sunset};V.settle(me);assert.ok(V.T.aimed,'open again');
  assert.ok(V.T.slates.slots.filter(q=>q.spot).length<=POOL);
  const board=V.T.slates.boardMesh();assert.ok(board.visible,'the boards are written');
  const sig=V.slot(stall).sig;
  const next=skyState(1),far=skyState(60);V.ctx={day:Math.floor(far.t),title:far.title,hour:HOURS.sunset};V.settle(me);
  assert.notEqual(V.slot(stall).sig,sig,'a new day is written up');assert.ok(next.t>=D.t);
  const w=visit();w.ctx={...w.ctx,watching:true};w.settle({...w.look(stall,'buyCoins'),press:true});w.step({...w.look(stall,'buyCoins'),press:true});
  assert.ok(!w.T.aimed&&!w.T.used&&w.gems===5&&!w.sounds.length&&!w.books.length&&w.T.slates.slots.every(q=>!q.spot),'watching does nothing');
}
/* ---- two visitors of one party see one market and one paper ---- */
{
  const a=visit({salt:41}),b=visit({salt:902});b.T.setWorld(41,D0+4);assert.equal(b.T.salt,41);
  a.T.setWorld(41,D0+4);
  for(const V of [a,b])V.settle(V.look(stall,'buy:0'));
  assert.equal(a.T.day,D0+4);assert.equal(b.T.day,D0+4);assert.equal(a.T.base,D0+4);
  assert.deepEqual(a.slot(stall).view.rows,b.slot(stall).view.rows);
  assert.deepEqual(stories(a.T.market,a.T.day),stories(b.T.market,b.T.day));
  for(let d=D0;d<D0+40;d++)for(const id of goodsFor(stall.trade))assert.equal(a.T.market.price(id,d),b.T.market.price(id,d));
  const c=visit({salt:902});c.settle(c.look(stall,'buy:0'));
  assert.notDeepEqual(Array.from({length:60},(_,i)=>c.T.market.price('bread',D0+i)),Array.from({length:60},(_,i)=>a.T.market.price('bread',D0+i)));
  // one who was already there is moved to the party's day, and their own market is not lost
  c.T.setWorld(41,D0+4);c.settle(c.look(stall,'buy:0'));assert.equal(c.T.day,D0+4);assert.equal(c.data().world.salt,1,'their own market is still their own');
}
console.log('  night, days, watching and party ok');

/* ---- one lasting market: a new visit is the day after ---- */
{
  const V=visit({salt:null,saved:{v:1,setil:5,visits:6}});V.settle(V.look(stall,'buy:0'));
  assert.equal(V.T.salt,7,'an older save keeps its count of visits as its salt');assert.equal(V.T.day,D0);assert.equal(V.T.number,1);
  const w=visit({salt:null,saved:V.data()});w.settle(w.look(stall,'buy:0'));
  assert.equal(w.T.salt,7);assert.equal(w.T.day,D0+1);assert.equal(w.T.number,2);
  // the dial moves it on, and the next visit goes on from there
  const later=skyState(4);w.ctx={...w.ctx,day:Math.floor(later.t)};w.settle(w.look(stall,'buy:0'));
  const reached=Math.floor(later.t)+1;assert.equal(w.T.day,reached);assert.equal(w.data().world.day,reached);
  const z=visit({salt:null,saved:w.data()});z.settle(z.look(stall,'buy:0'));assert.equal(z.T.day,reached+1);assert.equal(z.T.number,reached+1-D0+1);
  assert.equal(z.T.account.visits,9);
}
console.log('  lasting market ok');

/* ---- the city's saved day ('ariDay'): it only goes forward, and the market starts the day after it ---- */
{
  // a player's own saves, as the room hands them over; a spectator's save writes nothing (room.js)
  const store=(day,writes=[])=>{const kept=day===undefined?{}:{ariDay:day};
    return {kept,writes,clock:createClock({load:(k,d)=>k in kept?kept[k]:d,save:(k,v)=>{writes.push(v);kept[k]=v}})}};
  for(const bad of [undefined,null,'9',-1,NaN,Infinity,1e9,{},[3],true])assert.equal(store(bad).clock.loadDay(),null,String(bad));
  const s=store(12.5);assert.equal(s.clock.loadDay(),12.5);
  for(const t of [3,12.5,NaN,-4,'20',Infinity])s.clock.saveDay(t);assert.deepEqual(s.writes,[],'never a smaller one, nor nonsense');
  s.clock.saveDay(13);assert.equal(s.kept.ariDay,13);const junk=store('x');junk.clock.saveDay(4);assert.equal(junk.kept.ariDay,4,'junk is written over');
  assert.equal(createClock().loadDay(),null);createClock().saveDay(3);

  const enter=(o)=>{const V=visit({salt:null,...o});V.settle(V.look(stall,'buy:0'));return V};
  const save=(world,lots=[])=>({v:1,setil:5,lots,world});
  // the saved day wins over the account's when it is later, and its fraction is dropped
  const a=store(D0+9.7),A=enter({clock:a.clock,saved:save({salt:3,day:D0+2,first:D0},[['sword',1,1]])});
  assert.equal(A.T.day,D0+10);assert.equal(a.kept.ariDay,D0+10);assert.equal(A.data().world.day,D0+10);
  assert.equal(A.data().lots[0][2],9,'the pack ages from the day it was last aged to, once');
  const A2=enter({clock:a.clock,saved:A.data()});assert.equal(A2.T.day,D0+11);assert.equal(A2.data().lots[0][2],10);
  // missing, broken or behind: the account's day stands in, and the clock catches up
  for(const bad of [undefined,'soon',D0-50]){
    const b=store(bad),B=enter({clock:b.clock,saved:save({salt:3,day:D0+4,first:D0})});
    assert.equal(B.T.day,D0+5,String(bad));assert.equal(b.kept.ariDay,D0+5);
  }
  // never before the sky's day; a new player starts on it, and it is saved
  const c=store(3),C=enter({clock:c.clock});assert.equal(C.T.day,D0);assert.equal(c.kept.ariDay,D0);
  // the dial's days are saved as they come
  C.ctx={...C.ctx,day:D0+7};C.settle(C.look(stall,'buy:0'));assert.equal(c.kept.ariDay,D0+7);
  // a party on an earlier day: its day holds for the visit, and neither save goes back
  const p=store(D0+30),Q=visit({salt:3,clock:p.clock,saved:save({salt:3,day:D0+30,first:D0},[['sword',1,1]])});
  Q.T.setWorld(41,D0+4);Q.settle(Q.look(stall,'buy:0'));
  assert.equal(Q.T.day,D0+4);assert.equal(p.kept.ariDay,D0+30);assert.equal(Q.data().world.day,D0+30);assert.equal(Q.data().lots[0][2],1);
  const Q2=enter({clock:p.clock,saved:Q.data()});assert.equal(Q2.T.day,D0+31);assert.equal(Q2.data().lots[0][2],2);
  // and one whose clock was lost does not save the party's earlier day over their own
  const l=store(),L=visit({salt:3,clock:l.clock,saved:save({salt:3,day:D0+30,first:D0})});L.T.setWorld(41,D0+4);L.settle(L.look(stall,'buy:0'));
  assert.equal(l.kept.ariDay,D0+30);
  // watching saves nothing
  const w=store(),W=visit({salt:null,clock:w.clock});W.ctx={...W.ctx,watching:true};W.settle(W.look(stall,'buy:0'));assert.deepEqual(w.writes,[]);
}
console.log('  city day ok');

const drawnWords=()=>{const words=[];return {words,g:new Proxy({measureText:t=>({width:t.length*13})},{get:(o,k)=>k in o?o[k]:k==='fillText'?t=>words.push(t):()=>{},set:()=>true})}};
/* ---- "Sells best" in the real city, and the price board's headings ---- */
{
  const {bestSale,sellersOf}=await import('../src/aritor/trade/views.js'),{drawBoard}=await import('../src/aritor/trade/slates.js'),{whereWords}=await import('../src/aritor/trade/titles.js'),{createMarket}=await import('../src/aritor/trade/market.js');
  const {wornAs}=await import('../src/aritor/bag/wares.js'),market=createMarket({salt:2}),sellers=sellersOf(spots);
  for(const id in GOODS)for(const day of [D0,D0+90,D0+200]){
    const where=bestSale(market,day,id,sellers);
    assert.ok(!where||spots.some(s=>whereWords(s.district)===where&&(goodsFor(s.trade).includes(id)||s.trade==='secondhand'&&wornAs(id))),id+' '+where);
  }
  const {words,g}=drawnWords();drawBoard(g,{date:'Market day 1',up:[{name:'Wheat',pct:19}],down:[{name:'Bread',pct:12}]});
  assert.ok(words.includes('Dear')&&words.includes('Cheap')&&!words.some(w=>/Rising|Falling/.test(w))&&words.includes('+19%')&&words.includes('-12%'),words.join(' '));
}

/* ---- reading the news board ---- */
const boardAt=b=>(d,turn=0,side=0)=>{const [x,z]=toWorld(b,side,-d);const yaw=Math.atan2(b.x-x,-(b.z-z))+turn;return {x,y:ground(x,z),z,yaw,pitch:0,press:false,crouch:false}};
const at=boardAt(P.shipBoards[0]);
{
  const V=visit(),xp=()=>V.T.skills.xp('merchant'),read=()=>V.book().stories.length>0;
  V.settle(at(8));assert.ok(!read(),'too far');V.settle(at(3,Math.PI));assert.ok(!read(),'looking away');V.settle(at(-2));assert.ok(!read(),'from behind');
  V.settle(at(4));assert.ok(read(),'read from 4 m');
  const shown=boardStories(V.T.market,V.T.day),worth=list=>list.reduce((n,s)=>n+(s.city?1:XP.story),0);
  assert.equal(xp(),worth(shown),'each story first heard');assert.ok(V.says.includes(ADDED.trim()));
  V.settle(at(8));V.settle(at(4));assert.equal(xp(),worth(shown),'once');
  const book=V.book();
  assert.deepEqual(book.stories.map(s=>s.head).sort(),shown.map(s=>s.head).sort(),'only what the board carries');
  assert.ok(book.stories.every(e=>e.by.name===BOARD.name&&e.n===1&&e.now&&!e.lines.length),'a newcomer is shown no forecast');
  const named=new Set(shown.flatMap(s=>s.regions));
  assert.deepEqual(Object.keys(V.data().regions).sort(),[...named].sort(),'the places the heard news names, and no others');
  const mesh=V.T.slates.newsMesh();assert.ok(mesh?.visible&&mesh!==V.T.slates.boardMesh(),'one mesh for every square\'s');
  // a new day is a new paper, read again; turned back to an earlier day and on again, as a party can, nothing teaches twice
  V.ctx={day:D0+1,hour:HOURS.sunset};V.settle(at(8));V.settle(at(4));const two=xp();assert.ok(two>=worth(shown)&&two<=worth(shown)+XP_A_DAY);
  for(const d of [D0,D0+1,D0,D0+1]){V.ctx={day:d,hour:HOURS.sunset};V.settle(at(8));V.settle(at(4));assert.equal(xp(),two,'no replay')}
  // a day teaches so much and no more, and the words for the journal are said only the first few times
  const many=visit();for(let d=D0;d<D0+12;d++){many.ctx={day:d,hour:HOURS.sunset};const was=many.T.skills.xp('merchant');many.settle(at(8));many.settle(at(4));assert.ok(many.T.skills.xp('merchant')-was<=XP_A_DAY)}
  assert.equal(many.says.filter(t=>t===ADDED.trim()).length,3);
  // a saved book goes on into the next visit
  const next=visit({news:JSON.parse(JSON.stringify(book)),saved:V.data(),salt:null});next.settle(at(8));
  assert.deepEqual(next.book().stories.map(s=>s.t),book.stories.map(s=>s.t));
  // a practiced reader's entries hold what their rank shows, once the tables are worked out
  const skills=createSkills({head:{merchant:3}});
  const R=visit({skills});const due=()=>boardStories(R.T.market,R.T.day).filter(s=>s.event);
  while(R.T.day===null||!due().length){R.ctx={day:(R.T.day??D0)+1,hour:HOURS.sunset};R.settle(at(8))}
  R.settle(at(4));for(let i=0;i<8000&&!R.book().stories.some(s=>s.lines.length);i++)R.step(at(4));
  assert.ok(R.book().stories.some(s=>s.lines.some(l=>/\(\d?0%\)$/.test(l))),'forecasts for the practiced');
  const w=visit();w.ctx={...w.ctx,watching:true};w.settle(at(3));assert.ok(!w.book().stories.length&&!w.books.length,'watching reads nothing');
  // drawn without a fault: whole, the few stories, above the foot, on any day and at any rank
  let least=1;
  for(let d=0;d<200;d++){
    const day=V.T.day+d,paper=boardStories(R.T.market,day),view=newsView({market:R.T.market,paper,day,rank:d%6,title:'Market day 1'}),{words,g}=drawnWords();
    drawNews(g,view);const laid=newsLayout(g,view);least=Math.min(least,...laid.map(q=>q.size));
    assert.equal(laid.length,paper.length);assert.ok(words.includes('News of the Day')&&words.includes('Market day 1')&&words.includes(view.hint));
    for(const q of laid){assert.equal(q.text.join(' '),q.story.text);assert.ok(q.y>=140&&q.y+q.tall<=NEWS_PX.h-58,'whole, above the foot: '+(q.y+q.tall))}
  }
  console.log('  news read ok (smallest type '+least+' of full size)');
}

// harbor porters who all know each other in a row, for a market with no city round it
function porters(n){
  const people={},ties=[];
  for(let i=0;i<n;i++){people['p'+i]={name:'Ann p'+i,short:'Ann '+i,role:'a porter',kind:'worker',district:'harbor',faction:'harbor',traits:{talk:5,tight:1,memory:5}};
    if(i)ties.push({a:'p'+(i-1),b:'p'+i,label:'carries with',back:'carries with',strength:3})}
  return {people,ties};
}

/* ---- the slates say nothing of a change until it has been heard ---- */
{
  const skills=createSkills({head:{merchant:3}}),id=goodsFor(stall.trade)[0];
  const book=porters(60);
  const V=visit({skills,book});const me=V.look(stall,'buy:0');V.settle(me);for(let i=0;i<8000&&V.slot(stall).view.note.at(-1)==='Still weighing the talk...';i++)V.step(me);
  const last=()=>V.slot(stall).view.note.at(-1);
  assert.equal(last(),NOTHING_HEARD);
  // ask a great many people, day after day, until what they say bears on this good
  let asked=0,found=false;
  for(let d=V.T.day;d<V.T.day+200&&!found;d++){
    V.ctx={day:d,hour:HOURS.sunset};V.settle(me);assert.equal(V.book().stories.filter(e=>e.now&&e.lines.length).length>=0,true);
    for(let i=0;i<60&&!found;i++){const w=V.T.word.ask('p'+i);if(!w)continue;asked++;V.T.word.told(w.story,'p'+i);assert.ok(!V.T.word.ask('p'+i)||V.T.word.ask('p'+i).story.thread!==w.story.thread,'not told twice');V.settle(me);found=/% chance:/.test(last())}
  }
  assert.ok(found&&asked>0,'a forecast, once heard');
  // the note for the journal is three times only, and a rise is told after the line
  assert.ok(V.book().notes===3);
  // the talk of the town goes in as told
  V.T.word.town('Pim told me: the ferry is late.','p1');assert.deepEqual(V.book().town,[{text:'Pim told me: the ferry is late.',name:'Ann p1',role:'a porter',n:V.T.number}]);
  // somebody who had it from a person they know: the book keeps that name
  {const U=visit({book});U.settle(U.look(stall,'buy:0'));
    let i=0,w=null;for(;i<60&&!(w?.via);i++)w=U.T.word.ask('p'+i);
    assert.ok(w?.via,'somebody had it from somebody');U.T.word.told(w.story,'p'+(i-1),w.via);
    assert.equal(U.book().stories.find(e=>e.t===w.story.thread).by.from,'Ann '+w.via)}
  console.log('  slate ok: silent until heard, then a forecast after '+asked+' stories');
}

/* ---- a party: the first one's market, and each hears their own; matched by thread ---- */
{
  const book=porters(60);
  const a=visit({salt:41,book}),b=visit({salt:902,book});a.T.setWorld(41,D0+4);b.T.setWorld(41,D0+4);
  for(const V of [a,b])V.settle(V.look(stall,'buy:0'));
  let pid=0,w=null;while(!(w=a.T.word.ask('p'+pid)))pid++;
  assert.deepEqual(b.T.word.ask('p'+pid),w,'the same person has the same thing to say to both');
  a.T.word.told(w.story,'p'+pid);assert.equal(a.book().stories.length,1);assert.equal(b.book().stories.length,0,'each hears their own');
  assert.ok(a.book().stories[0].t.startsWith('41.'),'the thread holds the salt');
}

/* ---- a purchase and a sale teach, and a rise is told once ---- */
{
  const V=visit({saved:{v:1,setil:1e5},skills:createSkills({saved:{v:1,xp:{merchant:48}}})}),id=goodsFor(stall.trade)[0];
  const said=V.press(stall,'buy:0');assert.ok(said.startsWith('Merchant rank 1: Peddler. You can now see '),said);
  assert.ok(V.sounds.includes('levelUp'));assert.equal(V.T.skills.xp('merchant'),48+XP.firstBuy);
  assert.equal(V.press(stall,'buy:0'),'');assert.equal(V.T.skills.xp('merchant'),48+XP.firstBuy,'only the first of a good');
  assert.equal(V.press(stall,'sell:0'),'');assert.equal(V.T.skills.xp('merchant'),48+XP.firstBuy,'a sale at a loss teaches nothing');
  V.settle(V.look(stall,'buy:0'));const rows=V.slot(stall).view.rows;assert.ok(rows.every(r=>r.trend!==undefined&&r.word===undefined),'rank 1: arrows, no word');
  assert.ok(V.slot(stall).view.note[0].startsWith(GOODS[id].name.split(', ')[0]),'and a note on the good looked at');
}

/* ---- with the townsfolk: gossip once, and talking still works ---- */
const mat=()=>new THREE.MeshBasicMaterial(),life=createLife({P,materials:{rigged:()=>({mat:mat(),shadow:mat()})},quality:'medium'});await life.warm(async()=>{});
{
  const book=cityBook(P),says=[];
  // the room's wiring: the townsfolk tell what the market says they have
  let V=null;
  const word={ask:id=>V.T.word.ask(id),told:(st,id,via)=>V.T.word.told(st,id,via),town:(t,id)=>V.T.word.town(t,id)};
  const society=createSociety({P,life,book,rng:Math.random,say:t=>says.push(t),purse:()=>0,word});
  V=visit({willTrade:()=>society.trades(),standing:()=>society.factor,book});
  const me=V.look(stall,'buy:0');let clock=0;
  const live=(m,n=3)=>{for(let i=0;i<n;i++){const q=i?{...m,press:false}:m;life.update(DT,clock+=DT,new THREE.Vector3(m.x,m.y+EYE,m.z),{state:{hour:0}});
    V.T.update(DT,q,V.ctx);society.update(DT,{...q,fx:Math.sin(m.yaw),fz:-Math.cos(m.yaw),press:q.press&&!V.T.used},{hour:0,busy:V.T.aimed})}};
  for(let d=0;d<30;d++){V.ctx={...V.ctx,day:D0+d};live(me,2)}
  V.ctx={...V.ctx,day:D0+29};live(me);
  assert.ok(!Object.values(society.web.G.news).some(n=>/^\d+:/.test(n.k)),'the market\'s talk is not fed to the gossip web');
  // in front of the keeper, looking at them and not at a slate
  let talked=0;
  for(const s of spots.filter(s=>s.stall).slice(0,12)){
    const [x,z]=toWorld({x:s.keeper.x,z:s.keeper.z,yaw:s.yaw},0,-1.7),y=ground(x,z),q=aim({x,z},y,[s.keeper.x,y+1.55,s.keeper.z]);
    const m={x,y,z,yaw:q.yaw,pitch:q.pitch,press:false,crouch:false};V.ctx={...V.ctx,hour:0};live(m,30);says.length=0;live({...m,press:true});
    assert.ok(!V.T.aimed&&!V.T.used,'no slate is aimed at: '+why(s));if(says.length||society.list.id)talked++;society.list.close();
  }
  assert.ok(talked>=4,'keepers still talk: '+talked);
  society.dispose();V.T.dispose();
  console.log('  townsfolk ok: '+talked+' keepers talked, '+V.book().stories.length+' stories heard');
}

/* ---- the host: the first market wins, latecomers get it, nothing else loses it ---- */
{
  const host={members:new Map([['a',1],['b',2]])},sent=[],io={publish:(op,m,from)=>sent.push(m)};
  const send=(id,kind,data)=>room.hostEvent({i:0,kind,data},id,host,io);
  for(const junk of [null,{},{salt:-1},{salt:1.5},{salt:'3'},{salt:1e9}])send('a','market',junk);
  assert.ok(host.shared?.market===undefined&&!sent.length);
  send('a','market',{salt:41});assert.equal(host.shared.market,41);assert.deepEqual(sent.at(-1).data,{salt:41});
  send('b','market',{salt:902});assert.equal(host.shared.market,41,'the first one holds');assert.deepEqual([sent.at(-1).id,sent.at(-1).data],['b',{salt:41}],'and the latecomer is told');
  send('a','hour',1);send('a','ev',{op:'start',n:1,id:'ball',place:0,seed:4});send('a','ev',{op:'sync',n:1,s:{a:1}});send('a','dragon',{op:'on'});
  assert.equal(host.shared.market,41,'the hour, events and the dragon keep it');assert.equal(host.shared.step,1);assert.equal(host.shared.ev.n,1);assert.equal(host.shared.dragon.by,'a');
  send('b','market',{salt:41});assert.equal(host.shared.market,41);
  // the day goes with the salt; an older client sends none, and a bad one is not kept
  const h={members:new Map([['a',1],['b',2]])},got=[],out={publish:(op,m)=>got.push(m)},say=(id,data)=>room.hostEvent({i:0,kind:'market',data},id,h,out);
  say('a',{salt:5,day:230});assert.deepEqual([h.shared.market,h.shared.marketDay],[5,230]);
  say('b',{salt:5,day:900});assert.deepEqual(got.at(-1).data,{salt:5,day:230},'the first day holds');
  for(const bad of [-1,1.5,'7',1e9]){h.shared=undefined;say('a',{salt:5,day:bad});assert.deepEqual([h.shared.market,h.shared.marketDay],[5,undefined])}
}
console.log('aritor slates: ok ('+spots.length+' slates, '+P.priceBoards.length+' price and '+P.shipBoards.length+' news boards)');
