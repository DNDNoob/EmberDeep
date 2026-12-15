// Use the model's real logits and XGrammar mask on the local CPU. Both arms
// use greedy decoding with the planner's repetition penalty.
export function installSurveySampler(engine,model){
  const pipeline=engine.loadedModelIdToPipeline.get(model);
  const sample=pipeline.sampleFromRawLogits.bind(pipeline);
  pipeline.sampleFromRawLogits=async function(logits,config){
    if(!this.isGrammarConstrained(config?.response_format))return sample(logits,config);
    if(config.temperature!==0||logits.dtype!=='float32')throw Error('Unexpected survey sampling settings');
    const mask=await this.grammarMatcher.getNextTokenBitmask();
    const bytes=await this.copyTensorToCPUBytes(logits);
    const scores=new Float32Array(bytes.buffer,bytes.byteOffset,bytes.byteLength/4);
    const penalty=config.repetition_penalty??this.config.repetition_penalty??1;
    let best=-Infinity,token=-1;
    for(let id=0;id<this.fullVocabSize;id++){
      if(!(mask[id>>>5]&(1<<(id&31))))continue;
      let score=scores[id];
      if(this.appearedTokensFreq.has(id))score=score<0?score*penalty:score/penalty;
      if(Number.isFinite(score)&&score>best){best=score;token=id}
    }
    if(token<0)throw Error('No finite grammar-allowed model logit');
    return token;
  };
}
