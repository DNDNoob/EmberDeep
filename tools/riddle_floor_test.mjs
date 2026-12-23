// The riddle floor (src/riddle-floor.js) cannot be outrun or leapt: straight sprints and jumps only get across on honest stones,
// diagonals and zigzags over loose stones almost always end in the pit (a brief corner clip is forgiven), and the honest path can be
// walked or sprinted. Drives the real room in node with a stub page, split over up to 4 worker threads. node tools/riddle_floor_test.mjs
import * as THREE from 'three';
import {Worker,isMainThread,parentPort} from 'node:worker_threads';
import {availableParallelism} from 'node:os';

const ctx2d=new Proxy({},{get:(t,k)=>k==='measureText'?s=>({width:String(s).length*7}):k in t?t[k]:()=>{},set:(t,k,v)=>{t[k]=v;return true}});
globalThis.document={createElement:()=>({width:0,height:0,getContext:()=>ctx2d})};
const {riddleFloorRoom,riddlePlan}=await import('../src/riddle-floor.js');

// the floor's measures, as in src/riddle-floor.js
const T=1.3,COLS=5,ROWS=7,HALF=COLS*T/2,NEAR_Z=2.6,FAR_Z=NEAR_Z-ROWS*T,END_Z=FAR_Z-3.4;
const SEEDS=Array.from({length:40},(_,i)=>i*7919+3),RATES=[60,20],BOOTS=[1,1.3,1.6];
const colX=c=>-HALF+T/2+c*T,rowZ=r=>NEAR_Z-T/2-r*T;

// each job is one group of checks; its lines are printed in job order whichever thread ran it
const jobs=[];
let out=[];
const line=(ok,text)=>out.push({ok,text:(ok?'ok   ':'FAIL ')+text});
const check=(name,bad,n)=>line(!bad.length,bad.length?name+': '+bad.length+' of '+n+', e.g. '+bad.slice(0,4).join('; '):name+' ('+n+' runs)');

function visit(seed,fps,mul=1){
  const heard=[];let result=null;
  const o={snd:n=>heard.push(n),rumble(){},hud(){},sfx(){},speedMul:()=>mul,lungs:()=>0,sta:{stam:100,winded:false}};
  const S=riddleFloorRoom({group:new THREE.Group(),scene:new THREE.Scene(),cam:new THREE.PerspectiveCamera(),o,A:{watching:false},
    finish:r=>{result=r},onClear(){},seed});
  const b=S.walker.b,dt=1/fps;
  return {S,b,dt,mul,heard,plan:riddlePlan(seed),
    get result(){return result},
    cracked:()=>heard.includes('riddleCrack'),
    onFar:()=>!S.doomed&&b.z<FAR_Z-0.05&&b.y>-0.02,
    put(x,z){b.x=x;b.z=z},
    frame(inp={},yaw=0){S.yaw=yaw;S.update(dt,{mx:0,my:0,lx:0,ly:0,press:0,...inp})}};
}
// Hold an input from the lip until the far ledge or the end of the visit; yawAt may steer. Also measures, from positions and the
// plan alone, the ground covered on loose stones: the longest unbroken grounded stretch and the total.
function run(v,inp,yawAt=()=>0,secs=4){
  let reached=false,escaped=false,stretch=0,longest=0,loose=0,px=v.b.x,pz=v.b.z;
  for(let t=0;t<secs&&!v.result&&!reached;t+=v.dt){
    v.frame(typeof inp==='function'?inp(t):inp,yawAt(v));
    // a fast frame covers up to 0.9 m, so walk its segment in small pieces and count only those that lie over a loose stone
    const {x,y,z}=v.b,piece=Math.hypot(x-px,z-pz)/32,grounded=Math.abs(y)<=0.001;
    for(let i=0;i<32;i++){
      const k=(i+0.5)/32,sx=px+(x-px)*k,sz=pz+(z-pz)*k;
      const onStones=sz<=NEAR_Z&&sz>=FAR_Z&&Math.abs(sx)<=HALF;
      const col=Math.min(COLS-1,Math.floor((sx+HALF)/T)),row=Math.min(ROWS-1,Math.floor((NEAR_Z-sz)/T));
      if(grounded&&onStones&&!v.plan.safe.has(row*COLS+col)){stretch+=piece;loose+=piece;longest=Math.max(longest,stretch)}
      else stretch=0;
    }
    px=x;pz=z;
    if(v.onFar())reached=true;
    if(v.S.doomed&&(v.b.z<FAR_Z+0.29||v.b.z>NEAR_Z-0.29))escaped=true;
  }
  return {reached,escaped,longest,loose};
}
// strict: a crossing may not crack a single loose stone. Otherwise brief clips are allowed, within the measured limits and rarely.
function sweep(name,starts,drive,{strict=true,maxRate}={}){
  jobs.push(()=>{
    const bad=[],escaped=[],alive=[];let n=0,made=0;
    for(const mul of BOOTS)for(const fps of RATES)for(const seed of SEEDS)for(const start of starts){
      const v=visit(seed,fps,mul);v.put(start.x,NEAR_Z+0.4);
      const r=drive(v,start),id='seed '+seed+' '+fps+'fps x'+mul+' from x='+start.x.toFixed(1);n++;
      if(r.reached){
        made++;
        const frameTravel=4.3*(1.6/0.62)*mul*v.dt;
        if(strict?v.cracked():r.longest>=0.6+frameTravel||(v.cracked()&&r.loose>1.5))
          bad.push(id+(strict?'':' (stretch '+r.longest.toFixed(2)+' m, total '+r.loose.toFixed(2)+' m)'));
      }
      if(r.escaped)escaped.push(id);
      if(!r.reached&&v.result?.k!=='dead')alive.push(id);
    }
    const rate=made/n,pct=(rate*100).toFixed(1)+'%';
    check(name+(strict?': only gets across on honest stones':': no crossing covers more loose stone than a brief clip')+' ['+made+' crossed]',bad,n);
    if(maxRate!==undefined)line(rate<maxRate,name+': crosses in under '+maxRate*100+'% of runs ['+pct+', '+made+' of '+n+']');
    check(name+': a falling player stays in the pit',escaped,n);
    check(name+': every run that does not cross ends in death',alive,n);
  });
}

const columns=Array.from({length:COLS},(_,c)=>({x:colX(c)}));
sweep('straight sprint',columns,v=>run(v,{my:-1,sprint:true}));
sweep('sprint with jump held',columns,v=>run(v,{my:-1,sprint:true,jump:true}),{maxRate:0.25});
sweep('one sprint jump from the lip',columns,v=>{
  v.b.z=NEAR_Z+0.02;   // jump on the first frame, while still on the ledge
  return run(v,t=>({my:-1,sprint:true,jump:t===0}));
});

// walking straight at a column with a loose stone in it
jobs.push(()=>{
  const bad=[];let n=0;
  for(const fps of RATES)for(const seed of SEEDS)for(let c=0;c<COLS;c++){
    const v=visit(seed,fps);if(Array.from({length:ROWS},(_,r)=>r*COLS+c).every(i=>v.plan.safe.has(i)))continue;
    v.put(colX(c),NEAR_Z+0.4);const r=run(v,{my:-1});n++;
    if(r.reached||v.result?.k!=='dead')bad.push('seed '+seed+' '+fps+'fps col '+c);
  }
  check('walking straight across loose stones fails',bad,n);
});

// diagonals bounce off the side walls; zigzags swing every few tenths of a second
const slant=a=>{let dir=1;return v=>{if(v.b.x>HALF-0.4)dir=-1;else if(v.b.x<-HALF+0.4)dir=1;return dir*a}};
for(const a of [0.5,0.8,1.1])sweep('diagonal sprint ('+a+' rad)',columns,v=>run(v,{my:-1,sprint:true},slant(a)),{strict:false,maxRate:0.02});
for(const period of [0.1,0.2,0.3])sweep('zigzag sprint ('+period+' s)',columns,v=>{
  let t=0;return run(v,{my:-1,sprint:true},()=>{t+=v.dt;return (t%(2*period)<period?1:-1)*0.8});
},{strict:false,maxRate:0.02});

// ---- the honest path, centre to centre ----
// the stones of the path in walking order: along each row from where it was entered to where the next row leaves it
function route(plan){
  const at=(r,c)=>r>=0&&r<ROWS&&c>=0&&c<COLS&&plan.safe.has(r*COLS+c);
  const out=[];let c=null;
  for(let r=0;r<ROWS;r++){
    const cols=[...Array(COLS).keys()].filter(k=>at(r,k));
    if(c===null)c=r===ROWS-1||cols.length===1?cols[0]:cols.find(k=>!at(r+1,k))??cols[0];
    out.push({x:colX(c),z:rowZ(r)});
    const next=r<ROWS-1?cols.find(k=>at(r+1,k)):c;
    while(c!==next){c+=Math.sign(next-c);out.push({x:colX(c),z:rowZ(r)})}
  }
  return out;
}
// steer by yaw toward a point, easing off on the last step so the walker does not run past it
function goTo(v,p,sprint){
  for(let i=0;i<600&&!v.result&&!v.S.doomed;i++){
    const dx=p.x-v.b.x,dz=p.z-v.b.z,d=Math.hypot(dx,dz);
    if(d<0.08)return true;
    const speed=(sprint?4.3:2.7)*(1.6/0.62)*v.mul;
    v.frame({my:-Math.max(0.06,Math.min(1,d/(speed*v.dt))),sprint},Math.atan2(dx,-dz));
  }
  return false;
}
for(const sprint of [false,true])jobs.push(()=>{
  const bad=[];let n=0;
  for(const mul of BOOTS)for(const fps of RATES)for(const seed of SEEDS){
    const v=visit(seed,fps,mul),path=route(v.plan);n++;
    v.put(path[0].x,NEAR_Z+0.4);
    let ok=path.every(p=>goTo(v,p,sprint));
    const last=path[path.length-1];
    ok=ok&&goTo(v,{x:last.x,z:FAR_Z-0.7},sprint)&&goTo(v,{x:0,z:END_Z+0.8},sprint);
    const dropped=v.S.dropped;
    v.frame({press:1});for(let i=0;i<fps*2&&!v.result;i++)v.frame();
    if(!(ok&&dropped===0&&v.result?.k==='win'&&v.result.clean===true))bad.push('seed '+seed+' '+fps+'fps x'+mul+' dropped '+dropped+' result '+v.result?.k);
  }
  check('the honest path at a '+(sprint?'sprint':'walk')+' reaches the door with no stone fallen',bad,n);
});

// a toe on a loose stone and straight back
jobs.push(()=>{
  const bad=[];let n=0;
  for(const fps of RATES)for(const sprint of [false,true])for(const seed of SEEDS){
    const v=visit(seed,fps),c=[...Array(COLS).keys()].find(k=>!v.plan.safe.has(k));n++;
    v.put(colX(c),NEAR_Z+0.3);
    const ok=goTo(v,{x:colX(c),z:NEAR_Z-0.2},sprint)&&v.cracked()&&goTo(v,{x:colX(c),z:NEAR_Z+0.3},sprint);
    for(let i=0;i<fps;i++)v.frame();
    if(!(ok&&!v.S.doomed&&v.b.y===0&&!v.result&&v.S.dropped===1))bad.push('seed '+seed+' '+fps+'fps'+(sprint?' sprint':''));
  }
  check('clipping 0.2 m onto a loose stone and stepping back survives',bad,n);
});

// standing still on a cracked stone, then trying to run for the ledge as it goes
jobs.push(()=>{
  const bad=[];let n=0;
  for(const fps of RATES)for(const seed of SEEDS){
    const v=visit(seed,fps),c=[...Array(COLS).keys()].find(k=>!v.plan.safe.has(k));n++;
    v.put(colX(c),NEAR_Z-0.2);
    for(let i=0;i<fps&&!v.S.doomed;i++)v.frame();
    const r=run(v,{my:-1,sprint:true,jump:true,press:1},()=>Math.PI);
    if(!(v.S.doomed&&!r.escaped&&v.result?.k==='dead'))bad.push('seed '+seed+' '+fps+'fps');
  }
  check('a stone that goes underfoot takes the player with it',bad,n);
});

if(isMainThread){
  const results=[];let next=0;
  await Promise.all(Array.from({length:Math.min(4,availableParallelism(),jobs.length)},()=>new Promise((done,fail)=>{
    const w=new Worker(new URL(import.meta.url));
    const feed=()=>{if(next<jobs.length)w.postMessage(next++);else w.terminate()};
    w.on('message',m=>{results[m.i]=m.out;feed()});
    w.on('error',fail);
    w.on('exit',()=>done());
    feed();
  })));
  let failed=0,missing=0;
  for(let i=0;i<jobs.length;i++){
    if(!results[i]){missing++;continue}
    for(const r of results[i]){console.log(r.text);if(!r.ok)failed++}
  }
  if(missing)console.log('FAIL '+missing+' jobs returned nothing');
  console.log(failed||missing?failed+missing+' checks failed':'all riddle floor checks passed');
  process.exit(failed||missing?1:0);
}else parentPort.on('message',i=>{out=[];jobs[i]();parentPort.postMessage({i,out})});
