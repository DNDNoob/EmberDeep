// The pinned WebLLM GPU sampler can select a token outside XGrammar's
// bitmask. Keep inference on the GPU and select the planner's greedy token
// from its real logits and the matcher's mask on the CPU.
export function installPlannerSampler(engine,model){
  if(!/^Qwen2\.5-Coder-(?:1\.5B|3B)-Instruct-q4f(?:16|32)_1-MLC$/.test(model))return;
  const pipeline=engine.loadedModelIdToPipeline?.get(model);
  if(!pipeline?.sampleFromRawLogits||!pipeline.copyTensorToCPUBytes||!pipeline.isGrammarConstrained)return;
  const original=pipeline.sampleFromRawLogits.bind(pipeline);
  pipeline.sampleFromRawLogits=async(logits,config)=>{
    if(config?.temperature!==0||!pipeline.isGrammarConstrained(config.response_format)||
       logits.dtype!=='float32'||config.logit_bias||config.frequency_penalty||config.presence_penalty||config.logprobs){
      return original(logits,config);
    }
    const mask=await pipeline.grammarMatcher.getNextTokenBitmask();
    const bytes=await pipeline.copyTensorToCPUBytes(logits);
    const scores=new Float32Array(bytes.buffer,bytes.byteOffset,bytes.byteLength/4);
    const penalty=config.repetition_penalty??pipeline.config.repetition_penalty??1;
    let best=-Infinity,token=-1;
    for(let id=0;id<pipeline.fullVocabSize;id++){
      if(!(mask[id>>>5]&(1<<(id&31))))continue;
      let score=scores[id];
      if(pipeline.appearedTokensFreq.has(id))score=score<0?score*penalty:score/penalty;
      if(Number.isFinite(score)&&score>best){best=score;token=id}
    }
    if(token<0)throw Error('Failed to sample a valid token from the grammar mask');
    return token;
  };
}
