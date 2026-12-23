// node tools/maze_latch_test.mjs  -- the stone maze's ring seals (src/maze-puzzles.js), no browser.
// For many seeds and every kind: one delver alone can solve the seal by walking ring to ring at walking speed, a wrong plate puts the
// plates out, a ring goes dark after its window, the seal stays open once solved, and a sum seal has exactly one right pair.
import {planMazeLatch,latchTick,latchHeld,latchNeeded,latchPlates,arrowAngle,latchLine} from '../src/maze-puzzles.js';

const FOURS=new Set(['tally','twins','chord']);
let fails=0;const bad=m=>{fails++;console.error('FAIL '+m)};
function floor(W=21,H=21){
  const g=new Uint8Array(W*H).fill(1);
  for(let y=1;y<H-1;y++)for(let x=1;x<W-1;x++)if(x%4!==0||y%5===2)g[y*W+x]=0;   // open rooms with doorways
  return {kind:'maze',g,W,H,start:{tx:1,ty:1},exit:{tx:W-2,ty:H-2},items:[],traps:[]};
}
const seen=new Map();
const DT=1/20,WALK=2.7;
// walk one body from where it is to the centre of a plate in a straight line (the test floor is open enough), ticking as it goes
function walkTo(L,body,plate,clock){
  const tx=plate[0]+0.5,tz=plate[1]+0.5;
  for(let i=0;i<4000;i++){
    const dx=tx-body.x,dz=tz-body.z,d=Math.hypot(dx,dz);
    if(d<0.05)break;
    const st=Math.min(d,WALK*DT);body.x+=dx/d*st;body.z+=dz/d*st;
    clock.t+=DT;latchTick(L,[body],clock.t);
  }
}
function stand(L,body,secs,clock){for(let t=0;t<secs;t+=DT){clock.t+=DT;latchTick(L,[body],clock.t)}}
function pathLen(L){return Math.hypot(L.a[0]-L.b[0],L.a[1]-L.b[1])}
for(let seed=0;seed<400;seed++){
  const F=floor(),L=planMazeLatch(F,'s'+seed,1+(seed%12));
  if(!L){bad('no latch for seed '+seed);continue}
  seen.set(L.kind,(seen.get(L.kind)||0)+1);
  if(L.kind==='trade')bad('trade seals were retired');
  for(const slot of ['notice','goal','hint'])if(!latchLine(L,slot)||latchLine(L,slot).length<10)bad(L.kind+' has no '+slot+' line');
  if(!(L.window>0))bad(L.kind+' has no window');
  if(L.kind==='tally'){
    const v=L.plates.map(p=>p[2]);let hits=0;
    for(let i=0;i<4;i++)for(let j=i+1;j<4;j++)if(v[i]+v[j]===L.sum)hits++;
    if(hits!==1)bad('sum seal '+seed+' has '+hits+' right pairs');
    if(v[L.ia]+v[L.ib]!==L.sum)bad('sum seal '+seed+' answer does not add up');
  }
  if(L.kind==='twins'&&L.plates[L.ia][2]!==L.plates[L.ib][2])bad('pair seal '+seed+' answer is not a pair');
  // solo: walk to a, then to b
  const clock={t:0},me={id:'me',x:F.start.tx+0.5,z:F.start.ty+0.5,fuel:80,yaw:0};
  const face=w=>{if(L.kind==='gaze'||L.kind==='away')me.yaw=arrowAngle(L,w)};
  if(L.kind==='bells'&&pathLen(L)/4.3>L.window)bad('race seal '+seed+' cannot be sprinted in a straight line');
  walkTo(L,me,L.a,clock);face(0);stand(L,me,L.kind==='still'?2.3:FOURS.has(L.kind)?0.7:0.2,clock);
  if(L.kind!=='rope'&&L.lit[0]==null)bad(L.kind+' seed '+seed+': ring a did not light');
  if(L.kind==='bells'){
    // sprint
    const tx=L.b[0]+0.5,tz=L.b[1]+0.5;
    for(let i=0;i<4000&&Math.hypot(tx-me.x,tz-me.z)>0.05;i++){const dx=tx-me.x,dz=tz-me.z,d=Math.hypot(dx,dz),st=Math.min(d,4.3*DT);me.x+=dx/d*st;me.z+=dz/d*st;clock.t+=DT;latchTick(L,[me],clock.t)}
  }else walkTo(L,me,L.b,clock);
  face(1);stand(L,me,L.kind==='still'?2.3:FOURS.has(L.kind)?0.7:0.2,clock);
  if(!latchHeld(L))bad(L.kind+' seed '+seed+': one delver walking ring to ring did not open it (window '+L.window+'s, gap '+L.gap+')');
  stand(L,me,60,clock);
  if(!latchHeld(L))bad(L.kind+' seed '+seed+': the seal closed again');
  if(latchNeeded(L,[me,{id:'b',x:0,z:0}]))bad('an open seal still blocks a pair');
}
// a ring goes dark after its window; a wrong plate puts them out
{
  let checkedDark=false,checkedWrong=false,checkedLantern=false,checkedArrow=false;
  for(let seed=0;seed<400&&!(checkedDark&&checkedWrong&&checkedLantern&&checkedArrow);seed++){
    const F=floor(),L=planMazeLatch(F,'d'+seed,3);
    const me={id:'me',x:L.a[0]+0.5,z:L.a[1]+0.5,fuel:80,yaw:L.kind==='gaze'||L.kind==='away'?arrowAngle(L,0):0};
    const clock={t:0};
    if(L.kind==='split'&&!checkedDark){
      stand(L,me,0.2,clock);me.x=-5;me.z=-5;
      const ev=[];for(let t=0;t<L.window+1;t+=DT){clock.t+=DT;ev.push(...latchTick(L,[me],clock.t))}
      if(L.lit[0]!=null||!ev.some(e=>e.e==='dark'))bad('a lit ring did not go dark after its window');
      checkedDark=true;
    }
    if(FOURS.has(L.kind)&&!checkedWrong){
      stand(L,me,0.7,clock);
      const wrong=L.plates.findIndex((p,i)=>i!==L.ia&&i!==L.ib);
      const ev=[];me.x=L.plates[wrong][0]+0.5;me.z=L.plates[wrong][1]+0.5;
      clock.t+=DT;ev.push(...latchTick(L,[me],clock.t));
      if(ev.some(e=>e.e==='wrong'))bad('a wrong plate counted the moment it was crossed');
      for(let t=0;t<0.7;t+=DT){clock.t+=DT;ev.push(...latchTick(L,[me],clock.t))}
      if(L.lit[0]!=null||!ev.some(e=>e.e==='wrong'))bad('a wrong plate did not put the plates out');
      checkedWrong=true;
    }
    if(L.kind==='lantern'&&!checkedLantern){
      me.fuel=10;stand(L,me,0.5,clock);
      if(L.lit[0]!=null)bad('the warm ring lit for a dim lantern');
      checkedLantern=true;
    }
    if((L.kind==='gaze'||L.kind==='away')&&!checkedArrow){
      me.yaw+=Math.PI;stand(L,me,0.5,clock);
      if(L.lit[0]!=null)bad('an arrow ring lit while facing the wrong way');
      checkedArrow=true;
    }
  }
}

console.log('kinds seen:',[...seen].map(([k,n])=>k+' '+n).join(', '));
if(seen.size<10)bad('only '+seen.size+' kinds seen in 400 floors');
if(fails){console.error(fails+' failure(s)');process.exit(1)}
console.log('maze latch test: ok');
