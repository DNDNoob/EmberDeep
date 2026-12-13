// Test worker only. The production game never imports an experimental patch.
import {prepareInventoryTuning as prepare} from '../src/ai/fabrication-tuning.js';
import {runChat as chat} from '../src/ai/webllm-chat.js';
export {inventoryRequest} from '../src/ai/fabrication-tuning.js';
export {samplerFault} from '../src/ai/webllm-chat.js';

const baseHash='7cf9c898bf27604c1cb4d2dff0add446ccb185294c5e73499e72fb261ec4e41e';
const rows=1536,width=8960;

// A frozen group scale means we can apply signed nibble deltas directly to
// the existing WebLLM buffer. Require the exact tested bytes and layout.
export function patchProjection(original,columns,data){
  if(!Number.isInteger(columns)||columns<1||columns>width||data.byteLength!==columns*(rows+2)||
     original.length!==rows*width/2)throw Error('Unexpected projection size');
  const updated=original.slice();
  const used=new Set();
  const view=new DataView(data);
  let edits=0;
  for(let i=0;i<columns;i++){
    const column=view.getUint16(i*2,true);
    if(column>=width||used.has(column))throw Error('Invalid adapter column');
    used.add(column);
    const shift=(column&1)*4;
    for(let row=0;row<rows;row++){
      const delta=view.getInt8((2+row)*columns+i);
      if(!delta)continue;
      if(Math.abs(delta)>14)throw Error('Invalid adapter delta');
      const j=(row*width+column)>>1;
      const code=Math.min(14,Math.max(0,(original[j]>>shift&15)+delta));
      updated[j]=(updated[j]&~(15<<shift))|(code<<shift);
      edits++;
    }
  }
  return {updated,edits};
}

export async function prepareInventoryTuning(engine,id,weights){
  const tune=await prepare(engine,id,weights);
  if(!tune)return null;
  const pipeline=engine.loadedModelIdToPipeline.get(id);
  const {tvm,vm,params}=pipeline;
  tvm.beginScope();
  try{
    const metadata=JSON.parse(vm.getFunction('_metadata')().toString());
    const slot=metadata.params.findIndex(p=>p.name==='model.layers.27.mlp.down_proj.q_weight');
    if(slot<0)throw Error('Missing final projection');
    const tensor=params.get(slot);
    if(tensor.dtype!=='uint32'||String(tensor.shape)!=='1536,1120')throw Error('Unknown Qwen layout');
    const original=await pipeline.copyTensorToCPUBytes(tensor);
    const hash=await crypto.subtle.digest('SHA-256',original);
    if(Array.from(new Uint8Array(hash),n=>n.toString(16).padStart(2,'0')).join('')!==baseHash)
      throw Error('Unexpected Qwen projection');
    const patch=__PART_ADAPTER__;
    const blob=new Blob([Uint8Array.fromBase64(patch.packed)]);
    const data=await new Response(blob.stream().pipeThrough(new DecompressionStream('gzip'))).arrayBuffer();
    const {updated,edits}=patchProjection(original,patch.columns,data);
    if(!edits||edits!==patch.edits)throw Error('Invalid edit count');
    tune.parts=active=>{
      tvm.beginScope();
      try{params.get(slot).copyFromRawBytes(active?updated:original)}
      finally{tvm.endScope()}
    };
    return tune;
  }finally{tvm.endScope()}
}

// Wrap the real stream for inventory requests only. Restore on the first
// array boundary, including if the stream stops or the grammar retries.
export async function runChat(engine,m,state,post,tune){
  if(!tune?.parts)return chat(engine,m,state,post,tune);
  async function* create(req){
    let active=true,text='';
    try{
      tune.parts(true);
      for await(const chunk of await engine.chat.completions.create(req)){
        if(active){
          text+=chunk.choices?.[0]?.delta?.content??'';
          if(/"\s*\]\s*,/.test(text)){
            tune.parts(false);
            active=false;
          }
        }
        yield chunk;
      }
    }finally{if(active)tune.parts(false)}
  }
  const proxy={chat:{completions:{create}},resetChat:()=>engine.resetChat(),interruptGenerate:()=>engine.interruptGenerate()};
  return chat(proxy,m,state,msg=>post(msg.type==='reply'?{...msg,adapted:true}:msg),tune);
}
