// node tools/adaptive_test.mjs -- the render-scale decisions of src/adaptive.js, fed made-up frame times.
import assert from 'node:assert/strict';
import {createAdaptiveScale} from '../src/adaptive.js';

// run `seconds` of frames; ms(scale) is what a frame costs at that scale. Returns the scale after, and how often it changed.
function run(a,scene,seconds,ms,measuring=true){
  let t=0,s=a.scale,changes=0;
  while(t<seconds){const dt=(typeof ms==='function'?ms(s):ms)/1000,next=a.frame(scene,dt,measuring);if(next!==s)changes++;s=next;t+=dt}
  return {s,changes};
}
const test=(name,fn)=>{fn();console.log('ok  '+name)};
const vsync=hz=>ms=>Math.ceil(ms/(1000/hz)-1e-6)*(1000/hz);   // a frame waits for the next refresh

test('slow frames lower the scale, a step at a time, down to half and no further',()=>{
  const a=createAdaptiveScale();
  assert.equal(run(a,'maze',1,33).s,1,'nothing is judged while the scene settles');
  assert.ok(run(a,'maze',3,33).s<1);
  assert.equal(run(a,'maze',20,33).s,0.5);
});
test('a single hitch does not lower it, at any frame rate or length',()=>{
  for(const fps of [50,60,144])for(const hitch of [80,250,700,990,1400,30000]){
    const a=createAdaptiveScale();run(a,'maze',4,1000/fps);
    a.frame('maze',hitch/1000);
    assert.equal(run(a,'maze',5,1000/fps).s,1,fps+' fps, '+hitch+' ms');
  }
});
test('slow frames while loading, building or hidden are ignored',()=>{
  const a=createAdaptiveScale();
  assert.equal(run(a,'room:x',20,60,false).s,1);
  assert.equal(run(a,'room:x',1.4,60).s,1,'and the first moment after is too');
});
test('the scale comes back when frames are quick again',()=>{
  const a=createAdaptiveScale();run(a,'maze',5,25);assert.ok(a.scale<1);
  assert.equal(run(a,'maze',40,8).s,1);
});
test('a card that is only fast enough at a lower scale settles there instead of going up and down',()=>{
  for(const hz of [60,120,144]){
    const q=vsync(hz),a=createAdaptiveScale(),cost=s=>q(26*s*s);   // 38 fps at full, about 60 at 0.8
    run(a,'room:x',30,cost);
    const {s,changes}=run(a,'room:x',120,cost);
    assert.equal(changes,0,hz+' Hz still changing');
    assert.ok(s<1&&s>=0.6,hz+' Hz settled at '+s);
  }
});
test('60, 120 and 144 Hz screens keep full scale while the frame rate is 57 or more',()=>{
  for(const fps of [57.5,60,120,144]){const a=createAdaptiveScale();assert.equal(run(a,'maze',30,1000/fps).changes,0,String(fps))}
});
test('a display capped at 48 or 50 Hz is left alone',()=>{
  for(const fps of [47.95,48,50]){const a=createAdaptiveScale();assert.equal(run(a,'maze',60,1000/fps).s,1,String(fps))}
});
test('each scene keeps its own scale; a pause or menu keeps the current one',()=>{
  const a=createAdaptiveScale();
  run(a,'maze',5,25);const floor=a.scale;assert.ok(floor<1);
  assert.equal(a.frame('room:island',0.016),1,'a new room starts full');
  run(a,'room:island',20,40);const room=a.scale;assert.equal(room,0.5);
  assert.equal(a.frame(null,0.016,false),room,'paused');
  assert.equal(a.frame('maze',0.016),floor,'back on the floor');
  assert.equal(a.frame('room:hamlet',0.016),1);
  assert.equal(a.frame('room:island',0.016),room,'the island again');
  a.reset('maze');assert.equal(a.frame('maze',0.016),1);
});
test('the frame rate readout follows, even while settling; a pinned scale holds',()=>{
  const a=createAdaptiveScale();run(a,'maze',1.2,20);assert.ok(Math.abs(a.fps-50)<1,String(a.fps));
  a.pin(0.7);assert.equal(run(a,'maze',20,40).s,0.7);a.pin(null);assert.equal(a.scale,1);
});
