import {readFabricationLayout} from './fabrication-layout.mjs';

const instructions=[
  "Design the user's 3D prop. Return one line per part, nothing else.",
  "Line syntax: name shape color width height depth placement parent",
  "Shapes: box sphere ellipsoid cylinder cone dome roof torus capsule",
  "Colors: red orange yellow cream white brown wood green teal blue purple pink black gray silver gold",
  "Use positive integer full dimensions. Typical overall size 24 units. First part ends \"base\". Other placements: above below left right front back sides ends feet corners cut-front cut-top. Parent is a part name already declared. \"sides\" makes a mirrored pair. \"ends\" does the same along the longest axis. \"feet\" makes two legs below. \"cut-front\" makes a front opening. Pick a silhouette that matches the requested object.",
  "Example: a green stool with four gray legs",
  "seat box green 20 3 17 base",
  "legs box gray 3 10 3 corners seat",
  "Example: red camera with a silver round lens",
  "body box red 20 13 9 base",
  "lens cylinder silver 9 9 5 front body",
  "button cylinder black 3 2 3 above body",
  "Example: white lighthouse with a conical blue top",
  "tower cylinder white 12 29 12 base",
  "deck cylinder gray 15 3 15 above tower",
  "cap cone blue 14 8 14 above deck"
].join('\n');

export async function createFabricationPlanner({
  endpoint=process.env.FABRICATION_OLLAMA_URL??'http://127.0.0.1:11434',
  model=process.env.FABRICATION_TEXT_MODEL??'qwen2.5-coder:1.5b',
}={}){
  if(!model)return null;
  const url=new URL(endpoint);
  if(url.protocol!=='http:'||!['127.0.0.1','localhost','[::1]'].includes(url.hostname)||url.username||url.password){
    throw new Error('Set FABRICATION_OLLAMA_URL to the local Ollama service.');
  }
  const local=(path,options)=>fetch(new URL(path,url),{redirect:'error',...options});
  let listing;
  try{
    const response=await local('/api/tags',{signal:AbortSignal.timeout(1500)});
    if(!response.ok)return null;
    listing=await response.json();
  }catch{return null;}
  const entry=listing.models?.find(candidate=>candidate.name===model||candidate.model===model);
  if(!entry||!Number.isSafeInteger(entry.size)||entry.size<=0||entry.size>=1_000_000_000)return null;
  return {model,modelBytes:entry.size,async plan(prompt){
    let correction='';
    for(let attempt=0;attempt<2;attempt++){
      let response;
      try{
        response=await local('/api/chat',{method:'POST',signal:AbortSignal.timeout(80_000),
          headers:{'Content-Type':'application/json'},
          body:JSON.stringify({model,stream:false,think:false,keep_alive:'15m',
            options:{temperature:.15,repeat_penalty:1.12,num_predict:300,num_ctx:4096,seed:212+attempt},
            messages:[{role:'system',content:instructions},{role:'user',content:prompt+correction}],
          }),
        });
      }catch{throw new Error('The local text model is unavailable. Try again in a moment.');}
      if(!response.ok)throw new Error('The local text model could not plan this prop.');
      const data=await response.json();
      try{return readFabricationLayout(data.message?.content,prompt);}
      catch{correction='\nUse one base, assign a parent to every other part, and return at most eight lines.';}
    }
    throw new Error('The text model could not produce a complete shape. Try a shorter description.');
  }};
}
