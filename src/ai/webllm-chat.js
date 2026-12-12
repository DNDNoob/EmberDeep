/* One chat request to WebLLM for the AI worker (worker.js), kept apart so tools/fabricator_local_check.mjs can drive it with a fake engine.
   WebLLM's sampler now and then hands the JSON grammar a token id that isn't in the vocabulary, and the request dies with
   "Grammar matcher rejected the newly sampled token" (an open WebLLM and xgrammar bug, web-llm #807). With greedy
   decoding the same prompt can hit it every time, so a request that hits it starts over with the grammar still on but a
   different path through the answer: a little randomness (temperature, top_p), a new seed and no repetition penalty.
   Every try keeps the grammar: without it the small planner model writes JSON the Fabricator can't build from. */
export const samplerFault=e=>/grammar matcher rejected|invalid token id|out of range \[0|failed to sample a valid token/i.test(String(e?.message??e));
const TRIES=3,RETRY_TEMPERATURE=.25;
export async function runChat(e,m,state,post,tune=null){
  const started=performance.now();
  let first=0,text='',usage=null,flagged=false,retried=0,adjusted=false;
  for(let attempt=0;;attempt++){
    first=0;text='';usage=null;flagged=false;adjusted=false;
    const req={messages:m.messages,stream:true,stream_options:{include_usage:true},
      temperature:m.temperature??0.4,max_tokens:m.maxTokens??120};
    if(m.seed!=null)req.seed=m.seed+attempt;
    if(m.repetition!=null&&!attempt)req.repetition_penalty=m.repetition;
    if(attempt){req.temperature=Math.max(req.temperature,RETRY_TEMPERATURE*attempt);req.top_p=.9}
    if(m.schema)req.response_format={type:'json_object',schema:JSON.stringify(m.schema)};
    if(/qwen3/i.test(m.model))req.extra_body={enable_thinking:false};
    let active=false;
    try{
      const stream=await e.chat.completions.create(req);
      for await(const chunk of stream){
        const d=chunk.choices?.[0]?.delta?.content;
        if(d){
          if(!first)first=performance.now();
          text+=d;
          // Tune only the primitive choices in the second array. The next
          // fields use the stock sampler distribution, especially for faces.
          if(tune&&(!adjusted||active)){
            const closed=text.match(/"\s*\]\s*,/g)?.length??0;
            if(closed===1&&!adjusted){
              tune(true);
              adjusted=active=true;
            }else if(closed>=2&&active){
              tune(false);
              active=false;
            }
          }
          // the Fabricator's planner can often build a prop from the first line alone
          if(m.firstLine&&!flagged&&text.trim().includes('\n')){flagged=true;post({type:'line',id:m.id,text})}
        }
        if(chunk.usage)usage=chunk.usage;
        if(state.stop){try{e.interruptGenerate()}catch{}break}
      }
      break;
    }catch(err){
      if(!samplerFault(err)||attempt>=TRIES-1||state.stop||!m.schema&&attempt>=1)throw err;
      retried++;
      try{await e.resetChat()}catch{}
    }finally{if(active)tune(false)}
  }
  const end=performance.now(),tokens=usage?.completion_tokens??Math.round(text.length/4);
  const decode=usage?.extra?.decode_tokens_per_s;
  const speed=decode>0?decode:first&&end>first?tokens/((end-first)/1000):0;
  post({type:'reply',id:m.id,text,stopped:state.stop,retried,adjusted,timing:{first:first?(first-started)/1000:(end-started)/1000,speed,tokens}});
}
