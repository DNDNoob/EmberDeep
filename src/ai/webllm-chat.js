/* One chat request to WebLLM for the AI worker (worker.js), kept apart so tools/fabricator_local_check.mjs can drive it with a fake engine.
   WebLLM's sampler now and then hands the JSON grammar a token id that isn't in the vocabulary, and the request dies with
   "Grammar matcher rejected the newly sampled token" (an open WebLLM and xgrammar bug, web-llm #807). It is rare and
   doesn't repeat on the next try, so a request that hits it starts over: twice more with the grammar, then once
   without it, keeping only the JSON in the answer. */
export const samplerFault=e=>/grammar matcher rejected|invalid token id|out of range \[0|failed to sample a valid token/i.test(String(e?.message??e));
export function jsonPart(text){
  const t=String(text).replace(/```(?:json)?/gi,'');
  const a=t.search(/[[{]/),b=Math.max(t.lastIndexOf('}'),t.lastIndexOf(']'));
  return a>=0&&b>a?t.slice(a,b+1):t.trim();
}
const TRIES=3;
export async function runChat(e,m,state,post){
  const started=performance.now();
  let first=0,text='',usage=null,flagged=false,free=false,retried=0;
  for(let attempt=0;;attempt++){
    free=!!m.schema&&attempt===TRIES-1;   // the last try runs without the grammar
    first=0;text='';usage=null;flagged=false;
    const req={messages:m.messages,stream:true,stream_options:{include_usage:true},
      temperature:m.temperature??0.4,max_tokens:m.maxTokens??120};
    if(m.seed!=null)req.seed=m.seed+attempt;
    if(m.repetition!=null)req.repetition_penalty=m.repetition;
    if(m.schema&&!free)req.response_format={type:'json_object',schema:JSON.stringify(m.schema)};
    if(free)req.messages=[...m.messages.slice(0,-1),{...m.messages.at(-1),
      content:m.messages.at(-1).content+'\n\nAnswer with JSON only, matching this JSON schema: '+JSON.stringify(m.schema)}];
    if(/qwen3/i.test(m.model))req.extra_body={enable_thinking:false};
    try{
      const stream=await e.chat.completions.create(req);
      for await(const chunk of stream){
        const d=chunk.choices?.[0]?.delta?.content;
        if(d){
          if(!first)first=performance.now();
          text+=d;
          // the Fabricator's planner can often build a prop from the first line alone
          if(m.firstLine&&!flagged&&text.trim().includes('\n')){flagged=true;post({type:'line',id:m.id,text:free?jsonPart(text):text})}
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
  if(free)text=jsonPart(text);
  const end=performance.now(),tokens=usage?.completion_tokens??Math.round(text.length/4);
  const decode=usage?.extra?.decode_tokens_per_s;
  const speed=decode>0?decode:first&&end>first?tokens/((end-first)/1000):0;
  post({type:'reply',id:m.id,text,stopped:state.stop,retried,timing:{first:first?(first-started)/1000:(end-started)/1000,speed,tokens}});
}
