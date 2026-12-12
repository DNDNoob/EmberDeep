// Optional last-layer tuning for the four-part inventory format. The pinned
// WebLLM build exposes tensors on the local engine. Leave other builds and
// unfamiliar weights alone, including when the player changes model versions.
const expected='88c9fbbe2593e0cb428617ce81b1389f099e40342f4717a81b59e2a8d022d2d5';
const width=1536;
// The 4-bit model repeats the same token more often than the training
// checkpoint. Blend half the change into this build's original gains.
const blend=.5;

export function inventoryRequest(m){
  const fields=m.schema?.prefixItems;
  return fields?.length===4&&fields[0]?.minItems===4&&fields[0].items?.type==='string'&&
    fields[1]?.minItems===4&&fields[1].items?.enum?.includes('cylinder')&&fields[3]?.minItems===3;
}

// Return a synchronous switch for use between generated tokens. The original
// bytes are restored on completion, cancellation, or an internal sampler retry.
// Nothing is written to Cache Storage or to the downloaded model files.
export async function prepareInventoryTuning(engine,id,weights){
  if(!/^Qwen2\.5-Coder-1\.5B-Instruct-q4f(?:16|32)_1-MLC$/.test(id))return null;
  const {scale,delta}=weights;
  if(scale!==240||delta?.length!==width||!delta.every(x=>Number.isInteger(x)&&Math.abs(x)<=125))return null;
  const pipeline=engine.loadedModelIdToPipeline?.get(id);
  if(!pipeline?.copyTensorToCPUBytes||!pipeline.vm?.getFunction)return null;
  const {tvm,vm,params}=pipeline;
  tvm.beginScope();
  try{
    const metadata=JSON.parse(vm.getFunction('_metadata')().toString());
    const slot=metadata.params.findIndex(p=>p.name==='model.norm.weight');
    if(slot<0||params.size()!==metadata.params.length)return null;
    const tensor=params.get(slot);
    const Type=tensor.dtype==='float32'?Float32Array:tensor.dtype==='float16'?globalThis.Float16Array:null;
    if(!Type||tensor.shape.length!==1||tensor.shape[0]!==width||!tensor.copyFromRawBytes)return null;
    const bytes=await pipeline.copyTensorToCPUBytes(tensor);
    const base=new Type(bytes.slice().buffer);
    if(base.length!==width)return null;
    const hash=await crypto.subtle.digest('SHA-256',new Float32Array(base));
    if(Array.from(new Uint8Array(hash),v=>v.toString(16).padStart(2,'0')).join('')!==expected)return null;
    const tuned=new Uint8Array(base.map((x,i)=>x*(1+blend*delta[i]/scale)).buffer);
    // params owns the tensor. Obtain a short-lived handle per write instead
    // of holding a reference after the worker unloads its GPU resources.
    let applied=false;
    return active=>{
      if(active===applied)return;
      tvm.beginScope();
      try{
        params.get(slot).copyFromRawBytes(active?tuned:bytes);
        applied=active;
      }finally{tvm.endScope()}
    };
  }finally{tvm.endScope()}
}
