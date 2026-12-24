// In-page performance probe for the built game (plain script, no imports). Inject into index.html, then:
//   __probe.view(1920,1080)                      fixed view size, whatever the pane's size is (this is the default)
//   __probe.list()                               scenario and segment names
//   __probe.start('island',{frames:180})         returns at once; also start(['a','b']) or start('all')
//   __probe.status                               {state:'running'|'done'|'error', name, segment, i, of, ...}
//   __probe.results.island                       stats per segment
//   __probe.live('island','beach-noon')          10 s of that segment on the game's own frame loop; returns at once, result in results.live
//   __probe.breakdown('island','beach-noon')     replays up to that segment, holds the camera and switches features off one at a time;
//                                                returns at once, result in results.island.segments[..].breakdown
//   __probe.shot(0.5)                            jpeg data URL of the current view
//   __probe.restore()                            puts the page's size and hooks back
// Except in live(), never uses requestAnimationFrame for timing (a hidden pane runs it about once a second): the game's frame callbacks are parked while
// probing and the probe steps update + render itself at dt=1/60. Timer and idle callbacks of 4 ms or less go through MessageChannel so
// loading does not crawl in a hidden pane. See tools/scene_probe.mjs for the headless runner and
// tools/scene_probe_gpu.mjs to run it on a real graphics card with only Node and Chrome or Edge.
(()=>{
'use strict';
if(window.__probe)return;
const G=window.__game;
if(!G){console.error('scene_probe: window.__game is not there yet');return}
const DT=1/60,TAU=Math.PI*2;
const clamp=(v,a,b)=>Math.max(a,Math.min(b,v));

/* ---------- yielding ---------- */
const mc=new MessageChannel(),mcQueue=[];
mc.port1.onmessage=()=>{const f=mcQueue.shift();if(f)f()};
const post=f=>{mcQueue.push(f);mc.port2.postMessage(0)};
const tick=()=>new Promise(post);
const waitMs=async ms=>{const t=performance.now();while(performance.now()-t<ms)await tick()};

/* ---------- view size ---------- */
const saved=new Map();
const override=(obj,key,value)=>{
  if(!saved.has(key))saved.set(key,Object.getOwnPropertyDescriptor(obj,key));
  Object.defineProperty(obj,key,{configurable:true,enumerable:true,get:()=>value,set:()=>{}});
};
let viewSize=null;
function view(w=1920,h=1080,dpr=1){
  viewSize={w,h,dpr};
  override(window,'innerWidth',w);override(window,'innerHeight',h);override(window,'devicePixelRatio',dpr);
  applySize();
  return bufferSize();
}
function applySize(){
  G.perf.rs=1;          // no adaptive resolution while probing (the setter also forces resize to redo its work)
  G.resize();
}
const gl=G.renderer.getContext();
const bufferSize=()=>({w:gl.drawingBufferWidth,h:gl.drawingBufferHeight,pixelRatio:+G.renderer.getPixelRatio().toFixed(3)});

/* ---------- hooks, installed only while a probe runs ---------- */
let hooks=null,links=0;
function install(){
  if(hooks)return;
  const undo=[],parked=[];
  const patch=(obj,key,value)=>{const had=Object.prototype.hasOwnProperty.call(obj,key),was=obj[key];obj[key]=value;undo.push(()=>{if(had)obj[key]=was;else delete obj[key]})};
  const nativeRAF=window.requestAnimationFrame.bind(window),nativeTimeout=window.setTimeout.bind(window);
  patch(window,'requestAnimationFrame',fn=>{parked.push(fn);return 0});
  const cancelled=new Set();let ids=1e9;
  patch(window,'setTimeout',(fn,ms,...a)=>{
    if(typeof fn==='function'&&!(ms>4)){const id=++ids;post(()=>{if(!cancelled.delete(id))fn(...a)});return id}
    return nativeTimeout(fn,ms,...a);
  });
  const clear=window.clearTimeout.bind(window);
  patch(window,'clearTimeout',id=>{if(id>1e9)cancelled.add(id);else clear(id)});
  if(window.requestIdleCallback){
    patch(window,'requestIdleCallback',fn=>{const id=++ids;post(()=>{if(!cancelled.delete(id))fn({didTimeout:false,timeRemaining:()=>8})});return id});
    patch(window,'cancelIdleCallback',id=>cancelled.add(id));
  }
  // nothing a probe does may reach the save
  let store=null;try{store=window.localStorage}catch(e){}
  if(store){
    const target=window.Storage&&store instanceof window.Storage?window.Storage.prototype:store;
    patch(target,'setItem',()=>{});patch(target,'removeItem',()=>{});
  }
  const link=gl.linkProgram;
  patch(gl,'linkProgram',function(p){links++;return link.call(gl,p)});
  // no door rooms built or dropped behind the probe's back
  patch(G.doorPreload,'kick',()=>{});patch(G.doorPreload,'reset',()=>{});patch(G.doorPreload,'now',async()=>{});
  const drop=G.ROOMS.dropPreloads,preload=G.ROOMS.preload;
  patch(G.ROOMS,'dropPreloads',()=>{});patch(G.ROOMS,'preload',()=>null);
  const norender=window.__norender,autoReset=G.renderer.info.autoReset;
  window.__norender=true;G.renderer.info.autoReset=false;
  hooks={
    parked,
    dropNow:()=>drop.call(G.ROOMS),
    // let the game run its own frames (loading screens advance from them), undrawn
    pump(){const fns=parked.splice(0);for(const f of fns)try{f(performance.now())}catch(e){console.error(e)}return fns.length},
    remove(){
      while(undo.length)undo.pop()();
      window.__norender=norender;G.renderer.info.autoReset=autoReset;
      for(const f of parked.splice(0))nativeRAF(f);
    },
    preload,
  };
}
function uninstall(){if(hooks){hooks.remove();hooks=null}}
// wait until the game's pending animation frame has fired into our parking list (about a second in a hidden pane)
async function park(){
  const t=performance.now();
  while(!hooks.parked.length&&performance.now()-t<2500)await tick();
}

/* ---------- drawing and timing ---------- */
let clock=performance.now()/1000;
function renderView(){
  if((G.state==='room'||G.ROOMS.watching)&&G.ROOMS.active){G.resize();G.renderer.toneMappingExposure=1;G.ROOMS.render()}
  else G.render(clock);
}
const px=new Uint8Array(4);
// force the GPU to finish what was drawn, through three's own state so its caches stay true
function finish(){
  const r=G.renderer,target=r.getRenderTarget(),pbo=gl.getParameter(gl.PIXEL_PACK_BUFFER_BINDING);
  r.setRenderTarget(null);
  if(pbo)gl.bindBuffer(gl.PIXEL_PACK_BUFFER,null);
  gl.readPixels(0,0,1,1,gl.RGBA,gl.UNSIGNED_BYTE,px);
  if(pbo)gl.bindBuffer(gl.PIXEL_PACK_BUFFER,pbo);
  r.setRenderTarget(target);
}
const timerExt=gl.getExtension('EXT_disjoint_timer_query_webgl2');
const pending=[];
function pollQueries(){
  if(!pending.length)return;
  const bad=gl.getParameter(timerExt.GPU_DISJOINT_EXT);
  for(let i=0;i<pending.length;i++){
    const {q,rec}=pending[i];
    if(!gl.getQueryParameter(q,gl.QUERY_RESULT_AVAILABLE))continue;
    if(!bad)rec.gpu=gl.getQueryParameter(q,gl.QUERY_RESULT)/1e6;
    gl.deleteQuery(q);pending.splice(i--,1);
  }
}
async function drainQueries(){
  const t=performance.now();
  while(pending.length&&performance.now()-t<3000){await waitMs(4);pollQueries()}
  for(const {q} of pending.splice(0))gl.deleteQuery(q);
}
const pct=(a,p)=>a[Math.min(a.length-1,Math.floor(p*a.length))];
const round=v=>v===undefined?null:Math.round(v*100)/100;
function stats(values){
  const a=values.filter(v=>v!==undefined).sort((x,y)=>x-y);
  return a.length?{med:round(pct(a,0.5)),p95:round(pct(a,0.95)),max:round(a[a.length-1]),n:a.length}:null;
}
function shot(scale=0.5){
  if(!hooks&&!viewSize)view();
  renderView();
  return grab(scale);
}
function grab(scale){   // only straight after a render, in the same task
  const src=G.renderer.domElement,c=document.createElement('canvas');
  c.width=Math.max(1,Math.round(src.width*scale));c.height=Math.max(1,Math.round(src.height*scale));
  c.getContext('2d').drawImage(src,0,0,c.width,c.height);
  return c.toDataURL('image/jpeg',0.82);
}

/* ---------- finding things that src does not hand out ---------- */
// every scene, camera and full-screen pass handed to renderer.render while fn draws
function spyRender(fn){
  const r=G.renderer,was=r.render,calls=[];
  r.render=function(scene,camera){calls.push([scene,camera]);return was.call(this,scene,camera)};
  try{fn()}finally{r.render=was}
  return calls;
}
// the rooms' own EffectComposer is private; it shares its class with the maze's, so watch that class draw once
function findRoomComposer(){
  const maze=G.perf.composer;
  if(!maze)return null;
  const proto=Object.getPrototypeOf(maze),was=proto.render,own=Object.prototype.hasOwnProperty.call(proto,'render');
  let found=null;
  proto.render=function(...a){if(this!==maze)found=this;return was.apply(this,a)};
  try{renderView()}finally{if(own)proto.render=was;else delete proto.render}
  return found;
}

/* ---------- breakdown: the same still view with one thing switched off at a time ---------- */
async function measureStill(n=20){
  const t=[];
  for(let i=0;i<n+3;i++){
    const a=performance.now();renderView();finish();
    if(i>=3)t.push(performance.now()-a);
    if(i%5===4)await tick();
  }
  return stats(t).med;
}
const trisOf=o=>{
  const g=o.geometry;if(!g||o.isLight)return 0;
  const n=(g.index?g.index.count:g.attributes.position?.count||0)/3;
  return Math.round(Math.min(n,g.drawRange.count/3||n)*(o.isInstancedMesh?o.count:g.isInstancedBufferGeometry?Math.min(g.instanceCount,1e7):1));
};
const drawable=o=>o.isMesh||o.isPoints||o.isLine||o.isSprite;
const subtree=o=>{const list=[];o.traverseVisible(x=>{if(drawable(x))list.push(x)});return list};
const describe=(o,path)=>{
  const list=subtree(o),mats=[...new Set(list.flatMap(x=>[].concat(x.material).map(m=>m.name||m.type)))].slice(0,3);
  const p=o.position;
  return path+' '+(o.name||o.type)+(o.isInstancedMesh?'(instanced x'+o.count+')':'')+' meshes='+list.length+' tris='+list.reduce((a,x)=>a+trisOf(x),0)+
    ' at['+[p.x,p.y,p.z].map(v=>Math.round(v))+'] '+mats.join('/');
};
// the big things in a scene: its top-level children, opening up any group that holds most of the picture
function bigGroups(scene){
  let items=scene.children.map((o,i)=>({o,path:'#'+i}));
  const total=subtree(scene).length;
  for(let depth=0;depth<4;depth++){
    let opened=false;
    items=items.flatMap(it=>{
      if(it.o.children.length>1&&!drawable(it.o)&&subtree(it.o).length>Math.max(8,total*0.35)){opened=true;return it.o.children.map((o,i)=>({o,path:it.path+'.'+i}))}
      return [it];
    });
    if(!opened)break;
  }
  return items.map(it=>{const list=subtree(it.o);return {...it,list,weight:list.reduce((a,x)=>a+trisOf(x),0)+list.length*300}})
    .filter(it=>it.list.length).sort((a,b)=>b.weight-a.weight).slice(0,30);
}
async function breakdownHere(){
  const r=G.renderer,out={features:[],unavailable:[],groups:[]};
  const room=(G.state==='room')&&G.ROOMS.active,S=room?G.ROOMS.state():null,island=room&&S?.renderFrame&&S?.world;
  const calls=spyRender(renderView);
  const composer=room?(island?null:findRoomComposer()):G.perf.composer;
  if(!room&&composer)out.note='maze floor composer';
  const base=await measureStill();out.baselineMs=base;
  // each switch is compared with a baseline drawn just before and just after it, so a card that warms up or slows down does not skew it
  const compare=async(apply,undo,n)=>{
    const before=await measureStill(n);
    let ms;try{apply();ms=await measureStill(n)}finally{undo()}
    const local=(before+await measureStill(n))/2;
    return {ms,base:round(local),saved:round(local-ms)};
  };
  const off=async(name,apply,undo)=>{out.features.push({off:name,...await compare(apply,undo,20)})};
  const passes=composer?.passes||[];
  const toggle=async(name,list)=>{
    if(!list.length){out.unavailable.push(name+': no such pass here');return}
    const was=list.map(p=>p.enabled);
    await off(name,()=>list.forEach(p=>p.enabled=false),()=>list.forEach((p,i)=>p.enabled=was[i]));
  };
  if(composer){
    await toggle('ambient occlusion',passes.filter(p=>p.gtaoMaterial&&p.enabled));
    await toggle('bloom',passes.filter(p=>p.threshold!==undefined&&p.strength!==undefined&&p.enabled));
    await toggle('fxaa',passes.filter(p=>p.material?.uniforms?.resolution&&p.enabled));
    const scenePass=passes[0];
    await toggle('all post passes (scene pass + output only)',passes.filter(p=>p!==scenePass&&p.enabled&&!p.uniforms?.toneMappingExposure));
  }else if(island){
    // the island draws its passes through renderer.render; skip them by the uniforms only they have. A skipped pass leaves its last picture.
    const has=(scene,...names)=>{const u=scene.children?.[0]?.material?.uniforms;return !!u&&names.every(n=>n in u)};
    const skip=async(name,test)=>{
      const was=r.render;let hit=0;
      await off(name,()=>{r.render=function(s,c){if(test(s,c)){hit++;return}return was.call(this,s,c)}},()=>{r.render=was});
      if(!hit){out.features.pop();out.unavailable.push(name+': that pass did not run in this view')}
    };
    await skip('ambient occlusion (AO + its blur)',s=>has(s,'uProj','uCamPos','uDepth')||has(s,'uNear','uDepth','t','uRes'));
    await skip('light shafts',s=>has(s,'uMist','uOpen'));
    await skip('temporal anti-aliasing',s=>has(s,'uHist','uCur'));
    await skip('bloom (down + up chain)',s=>has(s,'uFirst','uPx')||has(s,'uB','uK'));
    await skip('sun shadow cascades',s=>s===S.world.shadowScene);
    await skip('water and falls',s=>s===S.world.wet);
    const q=S.world.Q,scale=q.scale;
    await off('half render scale',()=>{q.scale=scale/2},()=>{q.scale=scale});
  }else out.unavailable.push('post passes: no EffectComposer reachable (quality Low or compatibility mode draws without one)');
  if(!island){
    const was=r.shadowMap.autoUpdate;
    if(r.shadowMap.enabled)await off('shadow map updates',()=>{r.shadowMap.autoUpdate=false},()=>{r.shadowMap.autoUpdate=was});
    else out.unavailable.push('shadow maps: not enabled');
    const half=viewSize;
    await off('half resolution',()=>view(half.w,half.h,half.dpr*0.5),()=>view(half.w,half.h,half.dpr));
  }
  // extra views of a whole scene (a mirror, say)
  const scenes=calls.filter(([s,c])=>s.isScene&&c.isPerspectiveCamera&&subtree(s).length>3);
  if(room&&!island){
    const cams=[...new Set(scenes.map(x=>x[1]))];
    if(cams.length>1){
      const main=scenes.filter(x=>x[0].isScene).at(-1)[1],was=r.render;
      await off('extra scene renders (mirror / reflection)',()=>{r.render=function(s,c){if(s.isScene&&c.isPerspectiveCamera&&c!==main)return;return was.call(this,s,c)}},()=>{r.render=was});
    }
  }
  // hide each big group (lights stay: changing their number would recompile every shader)
  const worlds=island?[S.world.scene,S.world.wet,S.world.guestScene]:[...new Set(scenes.map(x=>x[0]))];
  for(let w=0;w<worlds.length;w++){
    const label=island?['land','water','guests'][w]:'scene'+(worlds.length>1?w:'');
    for(const it of bigGroups(worlds[w])){
      const was=it.list.map(x=>x.visible);
      out.groups.push({what:describe(it.o,label+it.path),...await compare(()=>it.list.forEach(x=>x.visible=false),()=>it.list.forEach((x,i)=>x.visible=was[i]),8)});
    }
  }
  out.groups=out.groups.sort((a,b)=>b.saved-a.saved).slice(0,10);
  out.baselineEndMs=await measureStill();
  return out;
}

/* ---------- getting to a scene ---------- */
function ensureFloor(){
  if(G.state==='room'){G.roomLeave()}
  G.startRun('PROBE',1,true);
  keepAlive();
}
let fullHp=0;
function keepAlive(){
  const P=G.P;fullHp=Math.max(fullHp,P.hp||0,3);
  P.hp=fullHp;P.stam=100;P.fuel=100;P.winded=false;P.ko=0;P.down=false;
}
async function enterRoom(kind,seed,entry,limit){
  ensureFloor();
  await tick();
  hooks.dropNow();
  entry.preloaded=G.ROOMS.preloadState(kind,seed)||'no';
  const long=[];let po=null;
  try{po=new PerformanceObserver(l=>{for(const e of l.getEntries())long.push(e.duration)});po.observe({type:'longtask'})}catch(e){}
  const t0=performance.now(),links0=links;
  if(!G.previewRoom(kind,seed))throw new Error('previewRoom refused '+kind+' (state '+G.state+')');
  entry.previewCallMs=round(performance.now()-t0);
  let promise=null,resolved=false,failed=null,lastPump=0;
  for(;;){
    await tick();
    const now=performance.now();
    if(now-t0>limit)throw new Error(kind+' was not ready after '+limit/1000+' s');
    if(now-lastPump<8)continue;
    lastPump=now;
    const pumped=hooks.pump();
    if(G.state!=='room'&&G.state!=='play')throw new Error(kind+': state became '+G.state);
    const S=G.ROOMS.active&&G.ROOMS.kind===kind?G.ROOMS.state():null;
    if(!S)continue;
    const loading=document.getElementById('loading'),busy=loading&&!loading.hidden;
    if(busy)status.progress=document.getElementById('loadingPhase').textContent+' '+Math.round(document.getElementById('loadingBar').value*(document.getElementById('loadingBar').max===1?100:1))+'%';
    if(!pumped&&!busy)G.ROOMS.update(DT,{mx:0,my:0,lx:0,ly:0,press:0});
    const ready=S.ready;
    if(ready?.then){
      if(promise!==ready){promise=ready;ready.then(()=>{resolved=true},e=>{failed=e})}
      if(failed)throw failed;
      if(!resolved)continue;
    }else if(ready===false)continue;
    if(!busy)break;
  }
  entry.readyMs=round(performance.now()-t0);
  await waitMs(30);
  if(po){for(const e of po.takeRecords())long.push(e.duration);po.disconnect()}
  entry.longestTaskMs=long.length?round(Math.max(...long)):po?0:null;   // building only; the first drawn frame is timed on its own
  const a=performance.now();renderView();finish();
  entry.firstFrameMs=round(performance.now()-a);
  entry.programsLinked=links-links0;
  return G.ROOMS.state();
}

/* ---------- scenarios ---------- */
// a segment: {name, frames?, setup:async(ctx)=>{}, frame:(i,n,ctx)=>room input, note?:(ctx)=>object}
// ctx: {S (room state), run(seconds,input,dt), G, store}
const still={mx:0,my:0,lx:0,ly:0,press:0};
async function run(ctx,seconds,input=still,dt=DT,until){
  const n=Math.round(seconds/dt);
  for(let i=0;i<n;i++){
    if(G.state!=='room')throw new Error('left the room while setting up');
    keepAlive();
    G.ROOMS.update(dt,{...still,...(typeof input==='function'?input(i):input)});
    if(until?.())return true;
    if(i%30===29)await tick();
  }
  return false;
}
// put a walker somewhere without moving it through anything
const putBody=(b,x,z,y)=>{Object.assign(b,{x,z,vx:0,vz:0,vy:0});if(y!==undefined)b.y=y};
const yawTo=(x,z,tx,tz)=>Math.atan2(tx-x,-(tz-z));   // rooms: yaw 0 looks down -z
const along=(path,k)=>{   // a point a fraction k of the way along [[x,z],...], with the direction there
  const L=[0];for(let i=1;i<path.length;i++)L.push(L[i-1]+Math.hypot(path[i][0]-path[i-1][0],path[i][1]-path[i-1][1]));
  const s=clamp(k,0,1)*L[L.length-1];let i=1;while(i<path.length-1&&L[i]<s)i++;
  const u=(s-L[i-1])/Math.max(1e-6,L[i]-L[i-1]),a=path[i-1],b=path[i];
  return {x:a[0]+(b[0]-a[0])*u,z:a[1]+(b[1]-a[1])*u,dx:b[0]-a[0],dz:b[1]-a[1]};
};
const sweep=(i,n,amp,turns=1)=>Math.sin(i/n*TAU*turns)*amp;

/* island (src/island/): test hooks S.test.put/hour, the world is S.world */
const NOON=[56,150],NIGHT=[-14,205];
// a level piece of the volcano's rim (center 24,-57, height 119), looking across the open throat
const rimSpot=T=>{
  let best=null;
  for(let r=12;r<=40;r+=1)for(let k=0;k<48;k++){
    const a=k/48*TAU,x=24+Math.sin(a)*r,z=-57+Math.cos(a)*r,h=T.heightAt(x,z);
    if(h<112)continue;
    let rough=0;for(const [dx,dz] of [[1.5,0],[-1.5,0],[0,1.5],[0,-1.5]])rough=Math.max(rough,Math.abs(T.heightAt(x+dx,z+dz)-h));
    const score=h-rough*6;
    if(!best||score>best.score)best={score,x,z,yaw:yawTo(x,z,24,-57)};
  }
  return best||{x:24,z:-40,yaw:0};
};
const hourTo=h=>async ctx=>{if(ctx.hour!==h){await ctx.S.world.setHour(...h);ctx.S.world.post.cut();ctx.hour=h}};
function islandSpot(name,hour,{x,z,y=null,yaw,pitch=0,walk=0,arc=0.9,turns=1,find}){
  return {name,
    setup:async ctx=>{
      await hourTo(hour)(ctx);
      if(find){const s=find(ctx.S.world.T);({x,z,yaw}=s)}
      ctx.S.test.put(x,z,yaw,pitch,y);await run(ctx,0.3)},
    frame:(i,n,ctx)=>{ctx.S.yaw=yaw+sweep(i,n,arc,turns);ctx.S.pitch=pitch+sweep(i,n,0.08,2);return {my:-walk}},
    note:ctx=>{const b=ctx.S.walker.b;return {at:[b.x,b.y,b.z].map(v=>Math.round(v)),hour:hour===NOON?'noon':'night',caveOpen:round(ctx.S.world.cave.open)}}};
}
const islandSegments=()=>{
  const spots={
    beach:{x:-34,z:101,yaw:0.25,pitch:0.02,walk:0.6,arc:1.4},          // by the door, looking inland
    jungle:{x:-6,z:52,yaw:0.45,pitch:0.02,walk:0.5,arc:1.5},           // under the trees below the falls
    lookout:{x:-117,z:112,yaw:1.95,pitch:-0.14,arc:1.1},               // the whole island from the lookout
    crater:{x:24,z:-40,yaw:0,pitch:-0.22,arc:1.0,find:rimSpot},       // the rim, looking across the throat
    cave:{x:-4,z:-21,y:9.6,yaw:-1.57,pitch:0.05,walk:0.25,arc:1.2},    // the grotto under the hill
  };
  return [...Object.entries(spots).map(([k,s])=>islandSpot(k+'-noon',NOON,s)),
    ...Object.entries(spots).map(([k,s])=>islandSpot(k+'-night',NIGHT,s)),
    {name:'dial-turning',   // the sundial has been turned: the new sky is painted a few tiles a frame while you watch
      setup:async ctx=>{await hourTo(NOON)(ctx);ctx.S.test.put(-34,101,0.25,0.15,null);await run(ctx,0.3)},
      frame:(i,n,ctx)=>{if(i===0){ctx.S.test.hour((ctx.S.hour+1)%6);ctx.hour=null}ctx.S.yaw=0.25+sweep(i,n,1);return {}},
      note:ctx=>({stillChanging:ctx.S.world.changing()})}];
};

/* pixel world (src/door-rooms/pixelWorld.js): S.sim, S.pack, S.bodies, S.G are on the room state */
const PIXEL_GROUND=3,TREES=[[-3.6,3.6],[6.8,2.2],[-6.2,-6.6],[7.6,-8]];
const pixelStand=(ctx,x,z,yaw,pitch)=>{const S=ctx.S;putBody(S.walker.b,x,z,PIXEL_GROUND+0.3);S.yaw=yaw;S.pitch=pitch};
const pixelNote=ctx=>({bodies:ctx.S.bodies.list.length,flying:ctx.S.flying.length,burning:ctx.S.sim.burning||0,voxel:ctx.S.vs});
const pixelSegments=()=>[
  {name:'valley-turn',setup:async ctx=>{pixelStand(ctx,0,6,0,-0.12);await run(ctx,0.5)},
    frame:(i,n,ctx)=>{ctx.S.yaw=i/n*TAU;return {}},note:pixelNote},
  {name:'walk',setup:async ctx=>{pixelStand(ctx,0,9,0,-0.12);await run(ctx,0.2)},
    frame:(i,n,ctx)=>{const p=along([[0,9],[-0.6,5],[-1.2,0],[-0.4,-5],[0,-8]],i/n);putBody(ctx.S.walker.b,p.x,p.z);ctx.S.yaw=yawTo(0,0,p.dx,p.dz)+sweep(i,n,0.7,2);return {}},note:pixelNote},
  {name:'digging',setup:async ctx=>{pixelStand(ctx,0.9,-1.4,0,-0.85);await run(ctx,0.2)},
    frame:(i,n,ctx)=>{ctx.S.yaw=sweep(i,n,0.45,3);ctx.S.pitch=-0.85+sweep(i,n,0.12,5);
      // hands dig too slowly to show much in a few seconds, so bites are also taken straight out of the ground
      if(i%10===0){const k=(i/10)%8;ctx.S.G.carve(0.9+Math.cos(k)*0.8,PIXEL_GROUND-0.1,-2.8+Math.sin(k)*0.8,0.4,()=>true)}
      return {press:1}},note:pixelNote},
  {name:'felling-trees',setup:async ctx=>{pixelStand(ctx,-2.2,7.2,-0.37,0.12);await run(ctx,0.2)},
    frame:(i,n,ctx)=>{
      const t=Math.floor(i/n*TREES.length),first=Math.floor((i-1)/n*TREES.length)!==t||i===0;
      const [x,z]=TREES[t],sx=x+(x<0?2:-2),sz=z+3.4;
      if(first){pixelStand(ctx,sx,sz,yawTo(sx,sz,x,z),0.12);
        // cut the trunk clean through just above the ground beside it, so the whole crown comes down as one piece
        const V=ctx.S.G;let g=PIXEL_GROUND+2;while(g>PIXEL_GROUND-0.5&&!V.get(...V.cellOf(x+1.2,g,z)))g-=V.vs/2;
        for(const h of [0.45,0.7])for(let dx=-0.6;dx<=0.6;dx+=0.2)for(let dz=-0.6;dz<=0.6;dz+=0.2)V.carve(x+dx,g+h,z+dz,0.24,()=>true)}
      ctx.most=Math.max(ctx.most||0,ctx.S.bodies.list.length);
      ctx.S.yaw=yawTo(sx,sz,x,z)+sweep(i,n,0.25,6);return {}},note:ctx=>({...pixelNote(ctx),mostBodiesAtOnce:ctx.most})},
  {name:'throwing',setup:async ctx=>{for(const m of ['sand','water','dirt']){try{ctx.S.pack.add(m,60)}catch(e){}}ctx.S.pack.choose('m:sand');pixelStand(ctx,0,2,0,0.05);await run(ctx,0.2)},
    frame:(i,n,ctx)=>{
      if(i%Math.max(1,Math.floor(n/6))===0)ctx.S.pack.choose('m:'+['sand','water','dirt'][Math.floor(i/n*6)%3]);
      ctx.S.yaw=sweep(i,n,0.9,2);return {alternate:1}},note:pixelNote},
];

/* keep siege (src/keep-siege.js): S.G is the match, S.snap/partyApply save and restore it */
const KEEP_HP=260;
const orbit=(ctx,cx,cz,r,a,pitch)=>{
  const S=ctx.S,x=clamp(cx+Math.sin(a)*r,-17,17),z=clamp(cz+Math.cos(a)*r,-11,11);
  putBody(S.walker.b,x,z,0);S.yaw=yawTo(x,z,cx,cz);S.pitch=pitch;
};
const unitCentre=m=>{const u=m.units;if(!u.length)return [0,0];return [u.reduce((a,q)=>a+q.x,0)/u.length,u.reduce((a,q)=>a+q.z,0)/u.length]};
async function keepMap(ctx,id){
  const S=ctx.S,q=S.snap();
  Object.assign(q.m,{p:0,mp:id,u:[],tw:[],tr:[],r:{},ev:[]});
  S.partyApply(q);
  await run(ctx,0.5);
  S.fx.clear();
}
function keepArrival(id,index){
  return {name:'arrival-map'+index,
    setup:async ctx=>{await keepMap(ctx,index);ctx.mapName=ctx.S.G.map;await run(ctx,1.2)},
    frame:(i,n,ctx)=>{const S=ctx.S;putBody(S.walker.b,sweep(i,n,3),11.6-i/n*3,0);S.yaw=sweep(i,n,1.3);S.pitch=-0.06;return {}},
    note:ctx=>({map:ctx.S.G.map,switchMs:round(ctx.S.switchMs)})};
}
// a computer-against-computer match on the Warlord strength with everything unlocked, run without drawing; the fullest moment is kept
async function keepBattle(ctx,index){
  const S=ctx.S;
  await keepMap(ctx,index);
  const m=S.G;
  m.diff='warlord';
  for(const id of ['me',String(G.MP.id||'me')])m.roles[id]=['def','Probe'];
  await run(ctx,8,still,0.1,()=>m.phase==='play');
  if(m.phase!=='play')throw new Error('the match did not start (phase '+m.phase+')');
  for(const id of Object.keys(m.roles))delete m.roles[id];
  m.kit=10;
  let best=null,score=-1;
  while(m.phase==='play'&&m.t<215){
    await run(ctx,1,still,0.1);
    m.hp=KEEP_HP;
    const s=m.units.length+m.towers.filter(Boolean).length*0.3;
    if(m.t>60&&s>score){score=s;best=S.snap()}
    ctx.progress?.('battle '+Math.round(m.t)+' s, '+m.units.length+' units');
  }
  if(!best)throw new Error('no battle moment found');
  // the computer seldom keeps towers standing; a person defending has one on every plot, so put a top-level one on each (all five kinds)
  best.m.tw=best.m.tw.map((t,i)=>[i%5,3,999,0,0,0]);
  S.partyApply(best);S.fx.clear();
  await run(ctx,0.5,still,DT);
}
function keepBattleSegment(name,pick){
  return {name,
    setup:async ctx=>{await keepBattle(ctx,pick(ctx));ctx.peak=ctx.S.G.units.length;ctx.centre=unitCentre(ctx.S.G)},
    frame:(i,n,ctx)=>{
      const m=ctx.S.G;m.hp=KEEP_HP;
      const c=unitCentre(m);ctx.centre=[ctx.centre[0]*0.95+c[0]*0.05,ctx.centre[1]*0.95+c[1]*0.05];
      orbit(ctx,ctx.centre[0],ctx.centre[1],9,-1.2+i/n*2.4,-0.28);return {}},
    note:ctx=>({map:ctx.S.G.map,t:Math.round(ctx.S.G.t),unitsAtStart:ctx.peak,unitsNow:ctx.S.G.units.length,towers:ctx.S.G.towers.filter(Boolean).length})};
}
const keepSegments=()=>[
  ...[0,1,2,3].map(i=>keepArrival('keep',i)),
  keepBattleSegment('battle-default',()=>0),
  // the map with the most triangles on arrival (or the next one, when that is the default map again)
  keepBattleSegment('battle-heaviest',ctx=>{
    const tris=ctx.done.filter(s=>s.name.startsWith('arrival-map')).map((s,i)=>[s.tris?.med||0,i]).sort((a,b)=>b[0]-a[0]);
    return tris.length?(tris[0][1]!==0?tris[0][1]:tris[1][1]):2;
  }),
];

/* hamlet (src/hamlet.js): S.sim is the night */
const hamletAt=(ctx,x,z,yaw,pitch=0)=>{const S=ctx.S;putBody(S.walker.b,x,z,0);S.yaw=yaw;S.pitch=pitch};
const hamletNote=ctx=>{const s=ctx.S.sim;return {t:Math.round(s.t),night:!!s.night,thing:s.th.st,thingInView:ctx.seen?round(ctx.seen/ctx.frames):undefined}};
const hamletSegments=()=>[
  {name:'arrival-walk',setup:async ctx=>{hamletAt(ctx,0,0,0);await run(ctx,0.5)},
    frame:(i,n,ctx)=>{const p=along([[0,-0.5],[0,-9],[-1.5,-16],[-1,-26],[0,-32]],i/n);putBody(ctx.S.walker.b,p.x,p.z,0);ctx.S.yaw=yawTo(0,0,p.dx,p.dz)+sweep(i,n,1.3,2);ctx.S.pitch=0.02;return {}},note:hamletNote},
  {name:'night-fight',
    setup:async ctx=>{
      const s=ctx.S.sim;hamletAt(ctx,0,-42,0);
      await run(ctx,0.5);
      s.t=Math.max(s.t,79.5);
      const out=()=>s.night&&['hunt','pound','circle','attack','recover','scream'].includes(s.th.st);
      await run(ctx,150,still,1/30,out);
      ctx.S.sword=true;ctx.seen=0;ctx.frames=0;
    },
    frame:(i,n,ctx)=>{
      const S=ctx.S,th=S.sim.th;S.sim.th.mask=15;
      const here=!['none','away','emerge','dead','flee'].includes(th.st),tx=here?th.x:0,tz=here?th.z:-20;
      // from its outer side, so the village (and everything it costs to draw) is behind it
      const a=Math.atan2(tx,tz+22)+sweep(i,n,1.1),x=clamp(tx+Math.sin(a)*3.4,-22,22),z=clamp(tz+Math.cos(a)*3.4,-48,2.5);
      hamletAt(ctx,x,z,yawTo(x,z,tx,tz)+sweep(i,n,0.2,3),-0.03);
      ctx.frames++;if(here)ctx.seen++;
      return {alternate:i%45<3?1:0}},
    note:hamletNote},
];

/* stillwood: the wood (src/stillwood.js) and the cabin (src/stillwood-cabin.js, as tools/stillwood_cabin_bot.mjs plays it) */
const toWorld=(c,x,z)=>{const cs=Math.cos(c.face),sn=Math.sin(c.face);return {x:c.x+x*cs+z*sn,z:c.z-x*sn+z*cs}};
const toLocal=(c,x,z)=>{const dx=x-c.x,dz=z-c.z,cs=Math.cos(c.face),sn=Math.sin(c.face);return {x:dx*cs-dz*sn,z:dx*sn+dz*cs}};
async function cabinUp(ctx){
  const S=ctx.S;
  if(ctx.C)return;
  S.walkedHome(5000);
  await run(ctx,0.1);
  const spec=S.cottages()[0];if(!spec)throw new Error('no cabin appeared');
  S.cabins.finishBuild();
  await run(ctx,0.5);
  ctx.C=S.cabins.peek(spec.i).C;
}
// walk (cabin-local) straight at a spot, without drawing
async function go(ctx,x,z,near=0.3,limit=15){
  const S=ctx.S,b=S.walker.b,C=ctx.C;
  const there=()=>{const p=toLocal(C.spec,b.x,b.z);return Math.hypot(p.x-x,p.z-z)<near};
  const q=toWorld(C.spec,x,z);
  await run(ctx,limit,()=>{S.yaw=yawTo(b.x,b.z,q.x,q.z);S.pitch=0;return {my:-1}},DT,there);
}
function wayToCabin(ctx){
  const C=ctx.C,S=ctx.S,g=0.4,from={x:S.walker.b.x,z:S.walker.b.z},to=toWorld(C.spec,-1.3,5.4),free=new Map();
  const lo=[Math.min(from.x,to.x)-14,Math.min(from.z,to.z)-14],W=Math.ceil((Math.abs(from.x-to.x)+28)/g),D=Math.ceil((Math.abs(from.z-to.z)+28)/g);
  const at=c=>({x:lo[0]+(c%W)*g,z:lo[1]+(c/W|0)*g}),cell=p=>Math.round((p.z-lo[1])/g)*W+Math.round((p.x-lo[0])/g);
  const open=c=>{let v=free.get(c);if(v===undefined){const p=at(c),b={x:p.x,z:p.z,y:S.G(p.x,p.z),vx:0,vy:0,vz:0};S.push(b);v=Math.hypot(b.x-p.x,b.z-p.z)<0.06;free.set(c,v)}return v};
  const start=cell(from),end=cell(to),prev=new Map([[start,-1]]),queue=[start];
  for(let k=0;k<queue.length&&!prev.has(end);k++){
    const c=queue[k],i=c%W,j=c/W|0;
    for(const [di,dj] of [[1,0],[-1,0],[0,1],[0,-1]]){const ni=i+di,nj=j+dj,n=nj*W+ni;if(ni<0||nj<0||ni>=W||nj>=D||prev.has(n)||!open(n))continue;prev.set(n,c);queue.push(n)}
  }
  if(!prev.has(end))return null;
  const way=[];for(let c=end;c!==start;c=prev.get(c))way.unshift(at(c));
  return way.filter((p,k)=>k%3===2||k===way.length-1).map(p=>[p.x,p.z]);
}
const woodStep=(S,p)=>{const b=S.walker.b;putBody(b,p.x,p.z,S.G(p.x,p.z))};
const cabinSegments=()=>[
  {name:'wood-walk',setup:async ctx=>{await run(ctx,1);const b=ctx.S.walker.b;ctx.start=[b.x,b.z]},
    // a long walk that bends, so new ground and trees keep streaming in
    frame:(i,n,ctx)=>{const [x,z]=ctx.start,path=[[x,z],[x+4,z-14],[x-3,z-30],[x+6,z-46]],p=along(path,i/n);woodStep(ctx.S,p);ctx.S.yaw=yawTo(0,0,p.dx,p.dz)+sweep(i,n,1.4,2);ctx.S.pitch=-0.03;return {}},
    note:ctx=>({forestThing:ctx.S.rootwalker?.().mode})},
  {name:'walk-to-cabin',
    setup:async ctx=>{
      await cabinUp(ctx);
      const q=toWorld(ctx.C.spec,-1.3,30);woodStep(ctx.S,q);await run(ctx,0.5);
      const way=wayToCabin(ctx),end=toWorld(ctx.C.spec,-1.3,7.5);
      ctx.way=[[q.x,q.z],...(way?way.slice(0,-1):[]),[end.x,end.z]];ctx.foundWay=!!way;
    },
    frame:(i,n,ctx)=>{const p=along(ctx.way,i/n*0.92),C=ctx.C;woodStep(ctx.S,p);const door=toWorld(C.spec,-1.3,0);
      ctx.S.yaw=yawTo(p.x,p.z,door.x,door.z)+sweep(i,n,0.9,2);ctx.S.pitch=0.04;return {}},
    note:ctx=>({foundWay:ctx.foundWay,forestThing:ctx.S.rootwalker?.().mode})},
  {name:'cabin-chase',
    setup:async ctx=>{
      await cabinUp(ctx);
      const S=ctx.S,C=ctx.C;
      const p=toWorld(C.spec,-1.3,6);woodStep(S,p);await run(ctx,0.3);
      await go(ctx,-1.3,5.4,0.6);await go(ctx,-1.3,2,0.3);await go(ctx,-1.3,-0.8,0.25);await go(ctx,-1.3,-2.2,0.3,4);
      if(!S.cabins.locked())throw new Error('could not get locked in: at '+JSON.stringify(toLocal(C.spec,S.walker.b.x,S.walker.b.z)));
      await run(ctx,60,still,DT,()=>['hunt','strike'].includes(C.hunt.mode));
      // stand a few steps from it, in the same room
      const h=C.hunt,room=C.space.room(h.x,h.z);
      search:for(const r of [2.6,2.1,3.2,1.7])for(let a=0;a<8;a++){
        const x=h.x+Math.cos(a*TAU/8)*r,z=h.z+Math.sin(a*TAU/8)*r;
        if(C.space.room(x,z)===room){const w=toWorld(C.spec,x,z);putBody(S.walker.b,w.x,w.z,C.spec.y+C.plan.rooms[room].y);break search}
      }
      await run(ctx,0.1);
      ctx.seen=0;ctx.frames=0;
    },
    frame:(i,n,ctx)=>{
      const S=ctx.S,C=ctx.C,b=S.walker.b,h=C.hunt,w=toWorld(C.spec,h.x,h.z);
      const d=Math.hypot(w.x-b.x,w.z-b.z),aim=yawTo(b.x,b.z,w.x,w.z),swing=sweep(i,n,0.35,3);
      S.yaw=aim+swing;S.pitch=Math.atan2((C.beast?.position.y??h.y??0)+C.spec.y+0.9-S.cam.position.y,Math.max(1,d));
      ctx.frames++;if(C.beast?.visible)ctx.seen++;
      // keep a little way off it, as someone backing away would
      return {my:d<2?0.7:d>4.5?-0.7:0,mx:sweep(i,n,0.4,2)}},
    note:ctx=>({locked:ctx.S.cabins.locked(),hunt:ctx.C.hunt.mode,monsterShown:round(ctx.seen/Math.max(1,ctx.frames)),
      distance:round(Math.hypot(toWorld(ctx.C.spec,ctx.C.hunt.x,ctx.C.hunt.z).x-ctx.S.walker.b.x,toWorld(ctx.C.spec,ctx.C.hunt.x,ctx.C.hunt.z).z-ctx.S.walker.b.z))})},
];

/* maze floors: walk a long route over open tiles, moving at a run */
function floorRoute(){
  const F=G.F,W=F.W,H=F.H,P=G.P;
  const open=new Uint8Array(W*H);
  for(let y=0;y<H;y++)for(let x=0;x<W;x++)open[y*W+x]=G.blocked(x+0.5,y+0.5)?0:1;
  const search=from=>{
    const prev=new Int32Array(W*H).fill(-1),q=[from];prev[from]=from;
    for(let k=0;k<q.length;k++){
      const c=q[k],x=c%W,y=c/W|0;
      for(const [dx,dy] of [[1,0],[-1,0],[0,1],[0,-1]]){const nx=x+dx,ny=y+dy,n=ny*W+nx;if(nx<0||ny<0||nx>=W||ny>=H||prev[n]>=0||!open[n])continue;prev[n]=c;q.push(n)}
    }
    return {prev,order:q};
  };
  const start=Math.floor(P.z)*W+Math.floor(P.x),tour=[start];
  // out to the far end, then to the far end from there, so the route crosses the floor twice
  let from=start;
  for(let leg=0;leg<2;leg++){
    const {prev,order}=search(from),end=order[order.length-1],path=[];
    for(let c=end;c!==from;c=prev[c])path.push(c);
    tour.push(...path.reverse());from=end;
  }
  return tour.map(c=>[c%W+0.5,(c/W|0)+0.5]);
}
function floorSegments(){
  const walk=(name,from,opts={})=>({name,
    setup:async ctx=>{ctx.route??=floorRoute();ctx.at=Math.floor(ctx.route.length*from)},
    frame:(i,n,ctx)=>{
      const R=ctx.route,P=G.P,s=Math.min(R.length-2,ctx.at+i*DT*(opts.speed??5)),k=Math.floor(s),u=s-k;
      const x=R[k][0]+(R[k+1][0]-R[k][0])*u,z=R[k][1]+(R[k+1][1]-R[k][1])*u,ahead=R[Math.min(R.length-1,k+3)];
      P.x=x;P.z=z;P.vx=P.vz=0;
      const want=Math.atan2(ahead[1]-z,ahead[0]-x);           // maze yaw: 0 looks down +x
      ctx.yaw??=want;ctx.yaw+=Math.atan2(Math.sin(want-ctx.yaw),Math.cos(want-ctx.yaw))*0.12;
      P.yaw=ctx.yaw+sweep(i,n,1.2,2);P.pitch=(opts.pitch??0)+sweep(i,n,0.1,1);
      return {}},
    note:ctx=>({floor:G.F.kind,size:G.F.W+'x'+G.F.H,creatures:G.F.shades.length,routeTiles:ctx.route.length,at:[+G.P.x.toFixed(1),+G.P.z.toFixed(1)]})});
  return [
    {name:'arrival-turn',setup:async()=>{},frame:(i,n,ctx)=>{ctx.turn??=G.P.yaw;G.P.yaw=ctx.turn+i/n*TAU;G.P.pitch=0;return {}},note:()=>({floor:G.F.kind,creatures:G.F.shades.length})},
    walk('walk-near',0.02),walk('walk-middle',0.35),walk('walk-far',0.68),
  ];
}

const room=(kind,segments,seed=7)=>({kind:'room',room:kind,seed,segments});
const floor=depth=>({kind:'floor',depth,seed:'PERF1',segments:floorSegments});
const SCENARIOS={
  island:room('island',islandSegments),
  pixelWorld:room('pixelWorld',pixelSegments),
  keepSiege:room('keepSiege',keepSegments),
  hamlet:room('hamlet',hamletSegments),
  stillwood:room('stillwood',cabinSegments),
  floor18:floor(18),floor34:floor(34),floor42:floor(42),
};

/* ---------- running a scenario ---------- */
const results={},status={state:'idle'};
let currentScene=null;
const DEFAULT_FRAMES=180;
function stepFrame(sc,seg,i,n,ctx){
  clock+=DT;
  if(sc.kind==='room'){
    if(G.state!=='room')return false;
    keepAlive();
  }else{
    if(G.state!=='play')return false;
    keepAlive();
  }
  seg.input=seg.frame(i,n,ctx)||{};
  return true;
}
function updateStep(sc,seg){
  if(sc.kind==='room')G.ROOMS.update(DT,{...still,...seg.input});
  else{G.update(DT);if(G.state==='play')G.drawHUD()}
}
async function measureSegment(sc,seg,n,ctx,out,opts){
  const frames=[],info=G.renderer.info;
  const links0=links;
  let linkedEnd=null;
  for(let i=0;i<n;i++){
    status.i=i;
    info.reset();
    const l0=links;
    if(!stepFrame(sc,seg,i,n,ctx)){out.cutShort='state became '+G.state+' at frame '+i;break}
    const a=performance.now();updateStep(sc,seg);const b=performance.now();
    if(opts.timing!==false){
      const rec={i};
      let q=null;
      if(timerExt){q=gl.createQuery();gl.beginQuery(timerExt.TIME_ELAPSED_EXT,q)}
      renderView();
      const c=performance.now();
      if(q){gl.endQuery(timerExt.TIME_ELAPSED_EXT);pending.push({q,rec})}
      finish();
      const d=performance.now();
      Object.assign(rec,{update:b-a,submit:c-b,total:(b-a)+(d-b),calls:info.render.calls,tris:Math.round(info.render.triangles),linked:links-l0});
      frames.push(rec);
    }else if(i===Math.floor(n/2)||sc.room==='island'){renderView()}
    if(i===Math.floor(n/2)){
      if(opts.shots){renderView();out.shot=grab(opts.shotScale??Math.min(1,640/gl.drawingBufferWidth))}
      // a replay holds the middle of the segment; a measured run does its breakdown after the last frame, so switching things off
      // (which can compile shaders) never gets into the segment's own numbers
      if(opts.breakdown&&opts.timing===false){status.phase='breakdown';out.breakdown=await breakdownHere();break}
    }
    if(i%10===9){await tick();pollQueries()}
  }
  linkedEnd=links-links0;
  await drainQueries();
  try{out.note=seg.note?.(ctx)}catch(e){out.note={error:String(e)}}
  if(opts.breakdown&&opts.timing!==false){status.phase='breakdown';try{out.breakdown=await breakdownHere()}catch(e){out.breakdownError=String(e?.stack||e)}}
  if(!frames.length)return;
  out.frames=frames.length;
  for(const k of ['update','submit','total','gpu','calls','tris'])out[k]=stats(frames.map(f=>f[k]));
  if(out.tris)for(const k of ['med','p95','max'])out.tris[k]=Math.round(out.tris[k]);
  out.programs=G.renderer.info.programs.length;
  out.programsLinked=linkedEnd;
  out.worst=[...frames].sort((x,y)=>y.total-x.total).slice(0,5).map(f=>({i:f.i,total:round(f.total),update:round(f.update),submit:round(f.submit),gpu:round(f.gpu),calls:f.calls,tris:f.tris,linked:f.linked}));
}
async function enterScenario(sc,res,ctx,opts){
  if(sc.kind==='room'){
    res.entry={};
    ctx.S=await enterRoom(sc.room,sc.seed,res.entry,opts.enterTimeout??300000);
  }else{
    res.entry={};
    ensureFloor();await tick();
    const l0=links,a=performance.now();
    G.startRun(sc.seed,sc.depth,true);keepAlive();
    res.entry.startRunMs=round(performance.now()-a);
    const b=performance.now();renderView();finish();
    res.entry.firstFrameMs=round(performance.now()-b);
    res.entry.programsLinked=links-l0;
    res.floor=G.F.kind;
  }
}
async function runScenario(name,opts){
  const sc=SCENARIOS[name];
  if(!sc)throw new Error('no scenario '+name);
  const segments=sc.segments();
  const res={scenario:name,quality:['low','medium','high'][G.Q],buffer:bufferSize(),view:viewSize,gpuTimer:!!timerExt,segments:[]};
  const ctx={G,done:res.segments,progress:p=>{status.progress=p}};
  currentScene=null;
  Object.assign(status,{name,segment:'enter',phase:'enter',i:0,of:0,progress:''});
  await enterScenario(sc,res,ctx,opts);
  res.buffer=bufferSize();
  const only=opts.only?[].concat(opts.only):null;
  const last=opts.upTo?segments.findIndex(s=>s.name===opts.upTo):segments.length-1;
  if(last<0)throw new Error(name+' has no segment '+opts.upTo);
  for(let k=0;k<=last;k++){
    const seg=segments[k],wanted=(!only||only.includes(seg.name))&&(!opts.upTo||seg.name===opts.upTo);
    // earlier segments of a replay only move the state on; the island and others set themselves up
    if(opts.upTo&&!wanted)continue;
    if(only&&!wanted)continue;
    const out={name:seg.name};
    Object.assign(status,{segment:seg.name,phase:'setup',i:0,progress:''});
    try{
      await seg.setup(ctx);
      const n=seg.frames??opts.frames??DEFAULT_FRAMES;
      Object.assign(status,{phase:'frames',of:n});
      const bd=opts.breakdown&&(opts.breakdown===true||[].concat(opts.breakdown).includes(seg.name));
      await measureSegment(sc,seg,n,ctx,out,{...opts,breakdown:bd});
      res.buffer=out.buffer=bufferSize();
    }catch(e){out.error=String(e?.stack||e);console.error('scene_probe',name,seg.name,e)}
    res.segments.push(out);
    if(!opts.replay){results[name]=res}
  }
  currentScene=name;
  if(!opts.replay)results[name]=res;
  return res;
}
let busy=null;
function start(names,opts={}){
  if(busy)return {error:'already running '+status.name};
  const list=names==='all'?Object.keys(SCENARIOS):[].concat(names);
  Object.assign(status,{state:'running',name:list[0],queue:list,done:[],error:null,startedAt:Date.now()});
  busy=(async()=>{
    try{
      if(!viewSize)view();else view(viewSize.w,viewSize.h,viewSize.dpr);
      for(const name of list){
        install();await park();applySize();
        try{await runScenario(name,opts)}
        catch(e){results[name]={scenario:name,error:String(e?.stack||e)};console.error('scene_probe',name,e)}
        finally{uninstall()}
        status.done.push(name);
      }
      status.state='done';
    }catch(e){status.state='error';status.error=String(e?.stack||e)}
    finally{uninstall();busy=null}
  })();
  return {started:list};
}
function breakdown(name,segment){
  if(busy)return {error:'already running '+status.name};
  const sc=SCENARIOS[name];
  if(!sc)return {error:'no scenario '+name};
  const names=sc.segments().map(s=>s.name);
  if(!names.includes(segment))return {error:'no segment '+segment,segments:names};
  Object.assign(status,{state:'running',name,queue:[name],done:[],error:null,startedAt:Date.now()});
  busy=(async()=>{
    try{
      if(!viewSize)view();
      install();await park();applySize();
      // replay: go back in, set up the segment (and only it), walk to its middle and hold there
      const res=await runScenario(name,{upTo:segment,breakdown:true,timing:false,replay:true,frames:results[name]?.segments.find(s=>s.name===segment)?.frames});
      const got=res.segments.at(-1);
      results[name]??={scenario:name,segments:[]};
      let into=results[name].segments.find(s=>s.name===segment);
      if(!into)results[name].segments.push(into={name:segment});
      into.breakdown=got.breakdown;if(got.error)into.breakdownError=got.error;
      status.done.push(name);status.state='done';
    }catch(e){status.state='error';status.error=String(e?.stack||e)}
    finally{uninstall();busy=null}
  })();
  return {started:name+'/'+segment};
}
/* ---------- live: a segment played by the game's own animation frame loop ---------- */
// The segment is set up as usual, then the game runs by itself; each frame the probe only moves the player and feeds the input.
// What it times is the gap between frames, so it is capped at the screen's refresh rate.
async function playLive(sc,seg,ctx,seconds){
  const n=Math.round(seconds/DT),gaps=[],undo=[];
  const patch=(obj,key,value)=>{const had=Object.prototype.hasOwnProperty.call(obj,key),was=obj[key];obj[key]=value;undo.push(()=>{if(had)obj[key]=was;else delete obj[key]})};
  let store=null;try{store=window.localStorage}catch(e){}
  if(store){const target=window.Storage&&store instanceof window.Storage?window.Storage.prototype:store;patch(target,'setItem',()=>{});patch(target,'removeItem',()=>{})}
  seg.input={};
  if(sc.kind==='room'){const update=G.ROOMS.update;patch(G.ROOMS,'update',function(dt,input){return update.call(this,dt,{...input,...seg.input})})}
  const want=bufferSize();
  let resized=0,cutShort=null;
  try{
    await new Promise((done,fail)=>{
      let first=null,last=null,i=0;
      const step=now=>{
        try{
          first??=now;
          const t=(now-first)/1000;
          if(last!==null&&t>0.5)gaps.push(now-last);   // the first half second is the game picking its loop up again
          last=now;status.i=Math.round(t);
          // an older build has no way to hold the render scale: put it back if it dropped
          const b=bufferSize();if(b.w!==want.w||b.h!==want.h){resized++;applySize()}
          if(t>=seconds)return done();
          if(G.state!==(sc.kind==='room'?'room':'play')){cutShort='state became '+G.state+' after '+round(t)+' s';return done()}
          keepAlive();
          const to=Math.min(n-1,Math.floor(t/DT));
          for(i=Math.max(i,to-5);i<=to;i++)seg.input=seg.frame(i,n,ctx)||{};
          window.requestAnimationFrame(step);
        }catch(e){fail(e)}
      };
      window.requestAnimationFrame(step);
    });
  }finally{while(undo.length)undo.pop()()}
  const total=gaps.reduce((a,x)=>a+x,0);
  return {seconds:round(total/1000),frames:gaps.length,fps:total?round(gaps.length*1000/total):null,frameMs:stats(gaps),
    over20ms:gaps.filter(x=>x>20).length,over34ms:gaps.filter(x=>x>34).length,resized,buffer:bufferSize(),cutShort};
}
function live(name,segment,{seconds=10,enterTimeout}={}){
  if(busy)return {error:'already running '+status.name};
  const sc=SCENARIOS[name];
  if(!sc)return {error:'no scenario '+name};
  const segments=sc.segments(),seg=segment?segments.find(s=>s.name===segment):segments[0];
  if(!seg)return {error:'no segment '+segment,segments:segments.map(s=>s.name)};
  Object.assign(status,{state:'running',name,segment:'enter',phase:'live setup',i:0,progress:'',queue:[name],done:[],error:null,startedAt:Date.now()});
  busy=(async()=>{
    try{
      if(!viewSize)view();
      install();await park();applySize();
      const res={},ctx={G,done:[],progress:p=>{status.progress=p}};
      await enterScenario(sc,res,ctx,{enterTimeout});
      status.segment=seg.name;
      await seg.setup(ctx);
      uninstall();   // from here the game draws its own frames
      Object.assign(status,{phase:'live',progress:''});
      results.live={scenario:name,segment:seg.name,...await playLive(sc,seg,ctx,seconds)};
      status.done.push(name);status.state='done';
    }catch(e){status.state='error';status.error=String(e?.stack||e)}
    finally{uninstall();busy=null}
  })();
  return {started:name+'/'+seg.name};
}
function restore(){
  uninstall();
  for(const [key,d] of saved){if(d)Object.defineProperty(window,key,d);else delete window[key]}
  saved.clear();viewSize=null;
  G.perf.rs=null;G.resize();
}
window.__probe={view,start,live,breakdown,shot,restore,status,results,
  list:()=>Object.fromEntries(Object.entries(SCENARIOS).map(([k,s])=>[k,s.segments().map(q=>q.name)]))};
})();
