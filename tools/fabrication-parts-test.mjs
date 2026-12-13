import assert from 'node:assert/strict';
import {adapterLayers,patchProjection,runChat} from './fabrication-parts-trial.mjs';

assert.deepEqual(adapterLayers({columns:42}),[{columns:42,layer:27}]);
const layers=[{layer:26},{layer:27}];
assert.deepEqual(adapterLayers({layers}),layers);
for(const invalid of [[],[layers[0]],[layers[0],layers[0]],[{layer:24},layers[1]]]){
  assert.throws(()=>adapterLayers({layers:invalid}),/layers/);
}

const original=new Uint8Array(1536*8960/2).fill(0x77);
const data=new ArrayBuffer(1538*2);
const view=new DataView(data);
view.setUint16(2,1,true);
view.setInt8(4,-1);
view.setInt8(5,3);
view.setInt8(6,-8);
view.setInt8(7,9);
const {updated,edits}=patchProjection(original,2,data);
assert.equal(edits,4);
assert.equal(updated[0],0xa6);
assert.equal(updated[4480],0xe0);
assert.equal(original[0],0x77);
assert.throws(()=>patchProjection(original,2,data.slice(1)),/size/);
view.setUint16(2,0,true);
assert.throws(()=>patchProjection(original,2,data),/column/);

for(const outcome of ['normal','fault','cancel','error']){
  const events=[],messages=[],state={stop:false};
  const tune=value=>events.push('profiles '+value);
  tune.parts=value=>events.push('names '+value);
  let calls=0;
  const engine={
    resetChat:()=>events.push('reset'),
    interruptGenerate:()=>events.push('interrupt'),
    chat:{completions:{async *create(){
      calls++;
      if(outcome==='error')throw Error('offline');
      if(outcome==='fault'&&calls===1)throw Error('invalid token id');
      if(outcome==='cancel')state.stop=true;
      for(const content of ['[["a", "b", "c", "d"', '], [', '"rod"], "red"'])
        yield {choices:[{delta:{content}}]};
    }}}
  };
  const result=runChat(engine,{messages:[],schema:{}},state,m=>messages.push(m),tune);
  if(outcome==='error'){
    await assert.rejects(result,/offline/);
    assert.deepEqual(events,['names true','names false']);
    continue;
  }
  await result;
  assert.equal(messages.at(-1).adapted,true);
  if(outcome==='cancel'){
    assert.deepEqual(events,['names true','interrupt','names false']);
    continue;
  }
  const success=['names true','names false','profiles true','profiles false'];
  assert.deepEqual(events,outcome==='fault'?['names true','names false','reset',...success]:success);
  assert.equal(calls,outcome==='fault'?2:1);
}
console.log('Part projection, stream boundaries, cancellation and retry passed.');
