// The streaming of Aritor's near chunks, tried on a sprint across the city with made-up build times: node tools/aritor_stream_test.mjs
import assert from 'node:assert/strict';
import {createStream,chunkDist} from '../src/aritor/stream.js';
import {CHUNK,CHUNKS,WORLD,QUALITY} from '../src/aritor/config.js';
import {mulberry32} from '../src/lib/rng.js';

const SPRINT=11,FRAME=1000/60,all=[...Array(CHUNKS*CHUNKS).keys()];
// a route across the city, door to the far south by way of the gate
const ROUTE=[[-600,-2500],[-300,-1200],[400,-400],[-1900,-300],[-200,600],[1300,200],[900,1700],[300,3100]];

function world({quality='medium',seed=1,cost=[30,260],...more}={}){
  const R=mulberry32(seed),Q=QUALITY[quality],alive=new Set(),log=new Map();let t=0,open=0;
  const note=(c,k)=>{if(!log.has(c))log.set(c,[]);log.get(c).push([k,t])};
  const S=createStream({
    near:Q.near,cache:Q.keep,budgetMs:Q.build,clock:()=>t,
    // a chunk costs tens to hundreds of ms of work, done 0.7 ms at a time
    *build(c){const ms=cost[0]+R()**2*(cost[1]-cost[0]);open++;try{for(let w=0;w<ms;w+=0.7){t+=0.7;yield}const obj={chunk:c};alive.add(obj);return obj}finally{open--}},
    show:(c,o)=>{assert(alive.has(o),'showing a disposed chunk');note(c,'show')},hide:c=>note(c,'hide'),
    dispose:o=>{assert(alive.delete(o),'disposed twice')},...more,
  });
  return {S,Q,alive,log,open:()=>open,now:()=>t,advance:ms=>{t+=ms}};
}
const sprint=(quality,speed)=>{
  const W=world({quality}),{S,Q}=W,limit=Math.min(60,Q.near);
  let [x,z]=ROUTE[0];S.flush(x,z);assert(S.ready(Q.near,x,z),'arrival: everything near is built after flush');
  let frames=0,worstLate=Infinity,maxPerFrame=0,busy=0,worstSlice=0;
  for(let leg=1;leg<ROUTE.length;leg++){
    const [tx,tz]=ROUTE[leg];
    while(Math.hypot(tx-x,tz-z)>speed/60){
      const d=Math.hypot(tx-x,tz-z),vx=(tx-x)/d*speed,vz=(tz-z)/d*speed;x+=vx/60;z+=vz/60;
      const before=W.now(),built=S.stats.built;S.update(x,z,vx,vz);const spent=W.now()-before;W.advance(FRAME);frames++;
      worstSlice=Math.max(worstSlice,spent);busy+=spent;maxPerFrame=Math.max(maxPerFrame,S.stats.built-built);
      assert(S.alive<=Q.keep,'cache limit');assert(W.alive.size===S.alive,'leak');
      // every chunk within 60 m of the player's feet stands
      for(let j=-1;j<=1;j++)for(let i=-1;i<=1;i++){const c=(Math.floor((z-WORLD.z0)/CHUNK)+j)*CHUNKS+Math.floor((x-WORLD.x0)/CHUNK)+i;
        if(chunkDist(c,x,z)<=limit)assert(S.shown.has(c),`chunk ${c} not built at ${chunkDist(c,x,z).toFixed(0)} m (frame ${frames})`)}
    }
  }
  assert(maxPerFrame<=1,'one chunk finishes a frame at most');
  assert(worstSlice<=Q.build+0.71,'slice '+worstSlice);
  S.dispose();assert.equal(W.alive.size,0,'all disposed');assert.equal(S.stats.built,S.stats.disposed);assert.equal(W.open(),0,'no build left open');
  console.log(`${quality}: ${(frames/3600).toFixed(1)} min at ${speed} m/s, built ${S.stats.built}, dropped ${S.stats.dropped}, most alive ${S.stats.maxAlive}/${Q.keep}, building ${(busy/frames).toFixed(2)} ms a frame on average`);
};
for(const q of ['low','medium','high'])sprint(q,SPRINT);

// flying (src/aritor/fly.js): three times the sprint, with build times no kinder than node measures (20 to 92 ms, High up to 130)
for(const q of ['low','medium','high']){
  const speed=33.3,W=world({quality:q,cost:[20,q==='high'?130:92]}),{S,Q}=W;let [x,z]=ROUTE[0],frames=0,under=0,close=0;S.flush(x,z);
  for(const [tx,tz] of ROUTE.slice(1))while(Math.hypot(tx-x,tz-z)>speed/60){
    const d=Math.hypot(tx-x,tz-z),vx=(tx-x)/d*speed,vz=(tz-z)/d*speed;x+=vx/60;z+=vz/60;S.update(x,z,vx,vz);W.advance(FRAME);frames++;
    const i=Math.floor((x-WORLD.x0)/CHUNK),j=Math.floor((z-WORLD.z0)/CHUNK);if(S.shown.has(j*CHUNKS+i))under++;
    let all=true;for(let a=-1;a<=1;a++)for(let b=-1;b<=1;b++){const c=(j+a)*CHUNKS+i+b;if(chunkDist(c,x,z)<=60&&!S.shown.has(c))all=false}if(all)close++;
  }
  console.log(`${q} flying at ${speed} m/s: chunk underfoot built ${(100*under/frames).toFixed(1)}% of frames, all within 60 m ${(100*close/frames).toFixed(1)}%`);
  assert(under/frames>0.98,'the city keeps up with a flyer');S.dispose();assert.equal(W.alive.size,0);
}

// standing on a border and stepping back and forth must not flap
{
  const W=world(),{S}=W,edge=WORLD.x0+30*CHUNK,z=WORLD.z0+30.5*CHUNK;
  S.flush(edge+W.Q.near,z);
  for(let f=0;f<1800;f++){const x=edge+W.Q.near+(f%40<20?6:-6);S.update(x,z,f%40<20?3:-3,0);W.advance(FRAME)}
  for(const [c,L] of W.log){const hides=L.filter(e=>e[0]==='hide').length;assert(hides<=1,`chunk ${c} flapped: ${hides} hides`)}
  S.dispose();assert.equal(W.alive.size,0);
  console.log('border: no flapping');
}
// a small cache is never overrun and the chunk underfoot still comes first
{
  const W=world({cache:6}),{S}=W;let x=0,z=0;
  for(let f=0;f<6000;f++){x+=SPRINT/60;S.update(x,z,SPRINT,0);W.advance(FRAME);assert(S.alive<=6);assert(W.alive.size<=6)}
  S.flush(x,z);const under=Math.floor((z-WORLD.z0)/CHUNK)*CHUNKS+Math.floor((x-WORLD.x0)/CHUNK);assert(S.shown.has(under));
  S.dispose();assert.equal(W.alive.size,0);
  console.log('small cache: held to 6');
}
console.log('aritor stream: ok');
