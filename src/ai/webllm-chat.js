/* One chat request to WebLLM for the AI worker (worker.js), kept apart so tools/fabricator_local_check.mjs can drive it with a fake engine.
   WebLLM's sampler now and then hands the JSON grammar a token id that isn't in the vocabulary, and the request dies with
   "Grammar matcher rejected the newly sampled token". On the cards where that was seen it turned out to be the broken
   0.2.87+ model libraries (see WEBLLM_VERSION below), not the sampler; it is kept as a guard for any other cause. A request
   that hits it starts over with the grammar still on but a different path through the answer: a little randomness
   (temperature, top_p), a new seed and no repetition penalty.
   Every try keeps the grammar: without it the small planner model writes JSON the Fabricator can't build from. */
export const samplerFault=e=>/grammar matcher rejected|invalid token id|out of range \[0|failed to sample a valid token/i.test(String(e?.message??e));
const TRIES=3,RETRY_TEMPERATURE=.25;
/* Qwen3 with thinking off still starts its reply with an empty <think></think> block, ahead of the JSON the grammar made
   (seen with WebLLM 0.2.86), so the block is cut off the front of every reply. One that never closes leaves nothing. */
export const stripThink=text=>/^\s*<think>/.test(text)?/^\s*<think>[\s\S]*?<\/think>\s*/.test(text)?text.replace(/^\s*<think>[\s\S]*?<\/think>\s*/,''):'':text;
export async function runChat(e,m,state,post){
  const started=performance.now();
  let first=0,text='',usage=null,flagged=false,retried=0;
  for(let attempt=0;;attempt++){
    first=0;text='';usage=null;flagged=false;
    const req={messages:m.messages,stream:true,stream_options:{include_usage:true},
      temperature:m.temperature??0.4,max_tokens:m.maxTokens??120};
    if(m.seed!=null)req.seed=m.seed+attempt;
    if(m.repetition!=null&&!attempt)req.repetition_penalty=m.repetition;
    if(attempt){req.temperature=Math.max(req.temperature,RETRY_TEMPERATURE*attempt);req.top_p=.9}
    if(m.schema)req.response_format={type:'json_object',schema:JSON.stringify(m.schema)};
    if(/qwen3/i.test(m.model))req.extra_body={enable_thinking:false};
    try{
      const stream=await e.chat.completions.create(req);
      for await(const chunk of stream){
        const d=chunk.choices?.[0]?.delta?.content;
        if(d){
          if(!first)first=performance.now();
          text+=d;
          // the Fabricator's planner can often build a prop from the first line alone
          if(m.firstLine&&!flagged){
            const said=stripThink(text);
            if(said.trim().includes('\n')){flagged=true;post({type:'line',id:m.id,text:said})}
          }
        }
        if(chunk.usage)usage=chunk.usage;
        if(state.stop){try{e.interruptGenerate()}catch{}break}
      }
      break;
    }catch(err){
      if(!samplerFault(err)||attempt>=TRIES-1||state.stop||!m.schema&&attempt>=1)throw err;
      retried++;
      try{await e.resetChat()}catch{}
    }
  }
  const end=performance.now(),tokens=usage?.completion_tokens??Math.round(text.length/4);
  const decode=usage?.extra?.decode_tokens_per_s;
  const speed=decode>0?decode:first&&end>first?tokens/((end-first)/1000):0;
  post({type:'reply',id:m.id,text:stripThink(text),stopped:state.stop,retried,timing:{first:first?(first-started)/1000:(end-started)/1000,speed,tokens}});
}

/* A check right after a model loads. On some graphics cards and browsers WebLLM's compiled maths comes out wrong, and every
   model then writes nonsense ("Theal of is." for the capital of France) and trips the JSON grammar on almost every answer.
   Retries can't fix that, so a model that fails this question is set aside (see ChatModel.load in local-ai.js) and the
   work goes to the AI helper instead. Any working model, even a small one, answers it.
   Pinned to 0.2.86: the model libraries of 0.2.87-0.2.89 write nonsense on at least RTX 50-series cards in Chrome (found
   2026-12-15, see tools/webgpu-diag; the "grammar matcher rejected" faults seen there were the same fault). 0.2.86 is correct
   and as fast. Read tools/webgpu-diag/README.md before moving the pin. */
export const WEBLLM_VERSION='0.2.86';
const PROBE='What is the capital of France? Answer with one word.';
export const probeOk=text=>/paris/i.test(String(text??''));
export async function probeChat(e,model){
  const req={messages:[{role:'user',content:PROBE}],temperature:0,max_tokens:12,stream:false};
  if(/qwen3/i.test(model))req.extra_body={enable_thinking:false};
  try{
    const r=await e.chat.completions.create(req);
    return String(r?.choices?.[0]?.message?.content??'');
  }finally{try{await e.resetChat()}catch{}}
}
