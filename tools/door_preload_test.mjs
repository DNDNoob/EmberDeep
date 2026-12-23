// Door rooms built ahead of time (ROOMS.preload, src/door-preload.js): every room that can be preloaded builds into a scene of its own,
// makes no sound and says nothing while it is built, and is adopted by ROOMS.start with the same kind and seed: the same room, its camera
// as its build left it, and what it held back passed on. Leaving it puts the base scene back. Runs in node with a stub page and renderer.
// node tools/door_preload_test.mjs
import assert from 'node:assert/strict';
import * as THREE from 'three';

// ---- a page that accepts anything: canvases draw nothing, elements hold nothing ----
const any=()=>new Proxy(function(){},{get:(t,k)=>k===Symbol.toPrimitive?()=>0:k==='then'?undefined:k in t?t[k]:any(),apply:()=>any(),set:()=>true});
const ctx2d=w=>new Proxy({},{get:(t,k)=>{
  if(k==='measureText')return s=>({width:String(s).length*7,actualBoundingBoxAscent:7,actualBoundingBoxDescent:2});
  if(k==='getImageData'||k==='createImageData')return (a,b,c,d)=>{const W=c??a?.width??a??1,H=d??a?.height??b??1;return {width:W,height:H,data:new Uint8ClampedArray(Math.max(1,W*H*4))}};
  if(k==='canvas')return w;
  if(k in t)return t[k];
  return typeof k==='string'&&/^(create\w*Gradient|createPattern)$/.test(k)?()=>({addColorStop(){}}):()=>{};
},set:(t,k,v)=>{t[k]=v;return true}});
const element=tag=>{
  const el={tagName:String(tag).toUpperCase(),style:{},dataset:{},children:[],hidden:false,textContent:'',innerHTML:'',value:'',
    classList:{add(){},remove(){},toggle(){},contains:()=>false},
    appendChild(c){this.children.push(c);return c},append(){},prepend(){},remove(){},removeChild(){},replaceChildren(){},insertBefore(c){return c},
    addEventListener(){},removeEventListener(){},setAttribute(){},getAttribute:()=>null,removeAttribute(){},focus(){},blur(){},closest:()=>null,
    querySelector:()=>element('div'),querySelectorAll:()=>[],getBoundingClientRect:()=>({x:0,y:0,width:100,height:100,left:0,top:0}),
    getContext(){return this._g??=ctx2d(this)},toDataURL:()=>'data:,',width:300,height:150};
  return el;
};
globalThis.document={createElement:element,createElementNS:(_,t)=>element(t),getElementById:()=>null,querySelector:()=>null,querySelectorAll:()=>[],
  body:element('body'),head:element('head'),documentElement:element('html'),addEventListener(){},removeEventListener(){},hidden:false,activeElement:null};
globalThis.window=globalThis;
globalThis.requestIdleCallback=fn=>setTimeout(()=>fn({timeRemaining:()=>16,didTimeout:false}),0);
globalThis.requestAnimationFrame=fn=>setTimeout(()=>fn(performance.now()),16);
globalThis.innerWidth=800;globalThis.innerHeight=600;globalThis.devicePixelRatio=1;
try{globalThis.navigator??={}}catch(e){}
globalThis.matchMedia=()=>({matches:false,addEventListener(){}});
globalThis.localStorage={getItem:()=>null,setItem(){},removeItem(){}};
globalThis.Image=class{set src(v){}};

const {createRooms,DOOR_KINDS}=await import('../src/rooms.js');

// ---- a renderer that records what it was asked to compile and upload ----
const compiled=[],uploaded=new Set();
const renderer={compileAsync:async(sc)=>{compiled.push(sc)},compile(){},getRenderTarget:()=>null,setRenderTarget(){},initTexture:t=>uploaded.add(t),
  getSize:v=>v.set(800,600),getPixelRatio:()=>1,getDrawingBufferSize:v=>v.set(800,600),render(){},domElement:element('canvas'),
  capabilities:{isWebGL2:true,maxTextures:16},shadowMap:{},getContext:()=>any(),toneMapping:0,outputColorSpace:'srgb'};

const calls=[];
const P={stam:1,winded:0,spikeTraps:0,hp:3};
const hooks={post:false,low:true,ao:false,sta:P,
  say:(...a)=>calls.push(['say',...a]),hud:h=>calls.push(['hud',h]),tone:()=>calls.push(['tone']),noise:()=>calls.push(['noise']),
  rumble:()=>calls.push(['rumble']),sfx:()=>calls.push(['sfx']),phoneApp:a=>calls.push(['phoneApp',!!a]),roomEvent:()=>calls.push(['roomEvent']),
  control:()=>'E',inputDevice:()=>'keyboard',hint:()=>'',load:(k,d)=>d,save(){},hearts:()=>'',gemCount:()=>0,mooseGems:()=>0,mooseSpikes:()=>0,
  speedMul:()=>1,lungs:()=>0,audio:()=>null,party:()=>null,cameraView:()=>'first',archiving:()=>false,fieldworkLimit:()=>0,fieldworkSurvey:()=>false,
  honeySense:()=>false,honeyFriend:()=>'',brain:async()=>null,roomPeers:()=>null,
  createAvatar:()=>{const g=new THREE.Group();g.userData.pose=()=>{};return g},createPeerAvatar:()=>{const g=new THREE.Group();g.userData.pose=()=>{};return g}};
const rooms=createRooms(renderer,new Proxy(hooks,{get:(t,k)=>k in t?t[k]:(typeof k==='string'?(()=>undefined):undefined)}));

const all=Object.keys(DOOR_KINDS).filter(k=>rooms.preloadable(k));
// a room that builds in steps on the graphics card (descriptor `loads`) cannot run on the stub renderer; it is only checked for what it must not do
const stepped=all.filter(k=>DOOR_KINDS[k].loads),kinds=all.filter(k=>!DOOR_KINDS[k].loads);
assert.ok(!rooms.preloadable('theater'),'the picture house is built on entry');
assert.ok(!rooms.preloadable('moose'),'the outpost opts out (its build puts a panel on the page)');
assert.ok(!rooms.preloadable('built'),'lobby-only rooms are prepared by their station');
assert.ok(kinds.length>=8,'most rooms preload: '+kinds);

for(const kind of kinds){
  const seed=12345+kind.length;
  calls.length=0;compiled.length=0;
  const camBefore=rooms.cam.fov=33;
  const st=rooms.preload(kind,seed);
  assert.ok(st,kind+': preloads');
  assert.equal(rooms.preload(kind,seed),st,kind+': a second ask keeps the same build');
  assert.deepEqual(calls.filter(c=>['say','tone','noise','rumble','sfx','phoneApp','roomEvent','hud'].includes(c[0])),[],kind+': nothing reaches the player while it is built');
  assert.equal(rooms.cam.fov,camBefore,kind+': the shared camera is left as it was');
  assert.ok(compiled.includes(st.scene),kind+': its own scene is compiled');
  await st.ready;
  assert.equal(rooms.preloadState(kind,seed),'ready',kind+': warm');
  assert.ok(!rooms.active,kind+': nothing is open');
  // walk in
  let ended=null;
  rooms.start(kind,r=>{ended=r},seed);
  assert.equal(rooms.preloadHits>0,true,kind+': the preloaded room was used');
  assert.equal(rooms.state(),st.cur,kind+': the same room');
  assert.equal(rooms.cam.fov,st.cam.fov,kind+': the camera as its build left it');
  assert.equal(rooms.preloadState(kind,seed),'',kind+': taken out of the preloads');
  const held=st.held.map(([k])=>k);
  for(const k of held)assert.ok(calls.some(c=>c[0]===k),kind+': held '+k+' is passed on at entry');
  for(let i=0;i<5;i++)rooms.update(0.05,{mx:0,my:0,press:0,lx:0,ly:0});
  rooms.abort();
  assert.ok(!rooms.active,kind+': left');
}
for(const kind of stepped){
  calls.length=0;rooms.cam.fov=33;
  const st=rooms.preload(kind,77);
  assert.ok(st&&st.cur.ready?.then,kind+': hands back a promise while it builds');
  assert.equal(rooms.cam.fov,33,kind+': the shared camera is left as it was');
  rooms.dropPreloads();assert.equal(rooms.preloadState(kind,77),'',kind+': can be let go half built');
  assert.deepEqual(calls.filter(c=>c[0]!=='mob'),[],kind+': nothing reaches the player while it is built');
}
// building on the spot still works after a preloaded visit, in the base scene
rooms.start(kinds[0],()=>{},999);
assert.ok(rooms.active);rooms.abort();
// dropping: a preload that is not wanted runs its clear hooks and is forgotten
const a=rooms.preload(kinds[0],1),b=rooms.preload(kinds[1],2);
assert.ok(a&&b);
rooms.dropPreloads(new Set([rooms.preloadKey(kinds[1],2)]));
assert.equal(rooms.preloadState(kinds[0],1),'');assert.notEqual(rooms.preloadState(kinds[1],2),'');
rooms.dropPreloads();assert.equal(rooms.preloads().length,0);
// no building ahead while a room is open
rooms.start(kinds[0],()=>{},5);
assert.equal(rooms.preload(kinds[1],6),null,'nothing is built ahead inside a room');
rooms.abort();
// the floor's scheduler: the nearest unused doors, one per kind, up to the limit; a used door's room is let go
const {createDoorPreloader}=await import('../src/door-preload.js');
const {roomDef}=await import('../src/door-rooms/index.js');
const plain=kinds.filter(k=>!roomDef(k).warm);
const floor={sdoors:[{kind:plain[0],tx:2,ty:0},{kind:plain[1],tx:6,ty:0},{kind:plain[2],tx:30,ty:0},{kind:'moose',tx:1,ty:0}]};
const me={x:0.5,z:0.5};
let open=false;
const pre=createDoorPreloader({rooms,roomDef,floor:()=>floor,player:()=>me,seedOf:d=>d.tx*7+1,idle:()=>!open&&!rooms.active,limit:2});
await pre.now();
assert.deepEqual(rooms.preloads().map(p=>p.kind).sort(),[plain[0],plain[1]].sort(),'the two nearest doors that can preload');
floor.sdoors[0].used=true;me.x=29;
pre.kick();
for(let i=0;i<100&&!rooms.preloads().some(p=>p.kind===plain[2]);i++)await new Promise(r=>setTimeout(r,50));
assert.deepEqual(rooms.preloads().map(p=>p.kind).sort(),[plain[1],plain[2]].sort(),'follows the player and lets the used door go');
pre.reset();
assert.equal(rooms.preloads().length,0,'reset lets every room go');
console.log('door preload ok: '+all.length+' rooms build ahead and open as built ('+kinds.join(', ')+')');
process.exit(0);
