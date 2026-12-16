// The Fabricator's personal library: the last 100 prompts, favorites, and what survives a reload.
import assert from 'node:assert/strict';
import {LIBRARY_LIMIT,createFabricationLibrary} from '../src/fabrication-library.js';

const memory=()=>{
  const data=new Map();
  return {get:(k,d)=>data.has(k)?JSON.parse(data.get(k)):d,set:(k,v)=>data.set(k,JSON.stringify(v)),data};
};
const id=n=>n.toString(16).padStart(64,'0');
let clock=1000;
const now=()=>++clock;

assert.equal(LIBRARY_LIMIT,100);

// newest first, deduplicated: running a prompt again moves it to the top
{
  const store=memory(),lib=createFabricationLibrary({...store,now});
  lib.record('A blue mug');lib.record('A red lantern');lib.record('  a BLUE   mug ');
  assert.deepEqual(lib.history().map(e=>e.prompt),['a BLUE mug','A red lantern']);
  assert.equal(lib.record('   '),null,'an empty prompt is not recorded');
}

// the asset id is stored once the build is ready; a failure is noted, and a rerun keeps the old prop
{
  const store=memory(),lib=createFabricationLibrary({...store,now});
  lib.record('mug');
  assert.equal(lib.history()[0].state,'building');
  assert.equal(lib.ready('mug',id(1),1.2),true);
  assert.deepEqual([lib.history()[0].state,lib.history()[0].asset,lib.history()[0].scale],['ready',id(1),1.2]);
  lib.record('Mug');
  assert.equal(lib.history()[0].state,'building');
  assert.equal(lib.history()[0].asset,id(1));
  lib.fail('mug','The model ran out of planning time.');
  assert.deepEqual([lib.history()[0].state,lib.history()[0].asset],['failed',id(1)]);
  assert.match(lib.history()[0].error,/planning time/);
  assert.equal(lib.ready('mug','not-an-id'),false,'only a 64-hex prop id is kept');
  assert.equal(lib.ready('never recorded',id(2)),false);
}

// the cap: 100 entries, the oldest fall off
{
  const store=memory(),lib=createFabricationLibrary({...store,now});
  for(let i=0;i<130;i++)lib.record('prompt '+i);
  const history=lib.history();
  assert.equal(history.length,100);
  assert.equal(history[0].prompt,'prompt 129');
  assert.equal(history.at(-1).prompt,'prompt 30');
  lib.record('prompt 50');
  assert.equal(lib.history().length,100,'a repeated prompt does not grow the list');
  assert.equal(lib.history()[0].prompt,'prompt 50');
}

// favorites: toggle on and off, one per asset, newest first, capped at 100
{
  const store=memory(),lib=createFabricationLibrary({...store,now});
  assert.equal(lib.toggleFavorite({asset:id(1),prompt:'mug',scale:1}),true);
  assert.equal(lib.isFavorite(id(1)),true);
  assert.equal(lib.toggleFavorite({asset:id(2),prompt:'lantern'}),true);
  assert.deepEqual(lib.favorites().map(e=>e.prompt),['lantern','mug']);
  assert.equal(lib.toggleFavorite({asset:id(1),prompt:'mug'}),false,'toggling again removes it');
  assert.equal(lib.isFavorite(id(1)),false);
  assert.equal(lib.toggleFavorite({asset:'nope',prompt:'x'}),false);
  assert.equal(lib.favorites().length,1);
  for(let i=10;i<200;i++)lib.toggleFavorite({asset:id(i),prompt:'p'+i});
  assert.equal(lib.favorites().length,100);
  assert.equal(lib.toggleFavorite({asset:id(999),prompt:'one too many'}),'full');
  assert.equal(lib.isFavorite(id(999)),false);
  assert.equal(lib.toggleFavorite({asset:id(10),prompt:'p10'}),false,'a full list can still remove');
  assert.equal(lib.toggleFavorite({asset:id(999),prompt:'fits now'}),true);
}

// persistence: a new library over the same storage sees everything, and a build that was interrupted is not left "building"
{
  const store=memory(),first=createFabricationLibrary({...store,now});
  first.record('mug');first.ready('mug',id(7),0.8);
  first.record('half built');
  first.toggleFavorite({asset:id(7),prompt:'mug',scale:0.8});
  const second=createFabricationLibrary({...store,now});
  assert.deepEqual(second.history().map(e=>[e.prompt,e.state,e.asset]),[['half built','failed',undefined],['mug','ready',id(7)]]);
  assert.deepEqual(second.favorites().map(e=>[e.asset,e.prompt,e.scale]),[[id(7),'mug',0.8]]);
  assert.equal(second.promptFor(id(7)),'mug');
}

// damaged storage never throws and is cleaned up
{
  const store=memory();
  store.set('fabricationHistory',[{prompt:'ok',at:1,state:'ready',asset:id(1)},{prompt:'ok',at:2},{prompt:7},null,{prompt:'bad asset',asset:'zz',state:'ready'},'x']);
  store.set('fabricationFavorites',[{asset:id(1),prompt:'a'},{asset:id(1),prompt:'dup'},{asset:'zz'},null]);
  const lib=createFabricationLibrary({...store,now});
  assert.deepEqual(lib.history().map(e=>e.prompt),['ok','7','bad asset']);
  assert.equal(lib.history()[2].asset,undefined);
  assert.equal(lib.favorites().length,1);
  createFabricationLibrary({get:()=>'garbage',set(){},now});
}

console.log('fabrication library: ok');
