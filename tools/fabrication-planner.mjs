import {readFabricationLayout} from './fabrication-layout.mjs';
import {assembleFabricationComponents} from './fabrication-components.mjs';
import {describePropNoun} from './fabrication-lexicon.mjs';

const instructions=[
  "Design the user's 3D prop. Return one line per part, nothing else.",
  "Line syntax: name shape color width height depth placement parent",
  "Shapes: box sphere ellipsoid cylinder cone dome roof torus capsule wedge arch spindle scoop blade",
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

const shortInstructions='Give the prop a recognizable silhouette. Use separate rows for defining parts. Use cut-front or cut-top for an actual opening. For evenly spaced parts, radial-front-3 repeats three around the front of the parent; radial-top-4 repeats four around the top. Keep a simple geometric solid simple.';
const simpleSolid=/\b(?:box|cube|block|brick|cuboid|plate|slab|tile|rectangle)\b/i;
const explicitSolid=/\b(?:plain|sphere|cylinder|cone|pyramid|torus)\b/i;

const inventoryInstructions='You are a product designer. List 3 to 5 physical parts that distinguish the named object. Only mention components normally present. Describe their relative positions. Use everyday nouns. Example: shopping cart → wire basket, two pairs of wheels underneath, push handle behind. Example: padlock → thick metal body, U-shaped shackle on top, keyhole in the front. Output one short line of noun phrases.';
const planningBudgetMs=8200;
const inventoryLimit=64;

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
  const inventories=new Map();
  async function chat(system,prompt,options,signal){
    try{
      const response=await local('/api/chat',{method:'POST',signal,
        headers:{'Content-Type':'application/json'},
        body:JSON.stringify({model,stream:false,think:false,keep_alive:'15m',
          options:{num_ctx:4096,...options},messages:[{role:'system',content:system},{role:'user',content:prompt}],
        }),
      });
      if(!response.ok)throw new Error(`Planning response ${response.status}`);
      return (await response.json()).message?.content;
    }catch{
      if(signal.aborted)throw new Error('The text model ran out of planning time. Try again in a moment.');
      throw new Error('The local text model is unavailable. Try again in a moment.');
    }
  }
  return {model,modelBytes:entry.size,async plan(prompt,{signal:jobSignal}={}){
    const deadline=AbortSignal.timeout(planningBudgetMs);
    const signal=jobSignal?AbortSignal.any([deadline,jobSignal]):deadline;
    const label=prompt.trim();
    const subjectLabel=label.split(/\s+with\s+/i,1)[0];
    const short=label.split(/\s+/).length<=3;
    const positionedPart=/\bwith\b.+\b(?:on|at|to) (?:the )?(?:left|right|front|back)\b/i.test(label);
    const repeatedPart=/\bwith\b.+\b(?:[2-8]|two|three|four|five|six|seven|eight) (?:\w+ ){0,2}blades\b/i.test(label);
    const definition=describePropNoun(label);
    let inventory='';
    if(label&&(short||positionedPart||repeatedPart)&&!simpleSolid.test(label)&&!explicitSolid.test(label)){
      const subject=subjectLabel[0].toUpperCase()+subjectLabel.slice(1);
      const key=subject.toLowerCase().replace(/\s+/g,' ');
      const cached=inventories.get(key);
      inventory=cached??(await chat(inventoryInstructions,subject,{temperature:0,num_predict:80,seed:212},signal))?.trim()??'';
      const assembled=assembleFabricationComponents(inventory,definition,label);
      if(assembled){
        if(inventory){
          inventories.delete(key);
          if(inventories.size>=inventoryLimit)inventories.delete(inventories.keys().next().value);
          inventories.set(key,inventory);
        }
        return assembled;
      }
    }
    let tooSimple=false;
    let correction='';
    const brief=[prompt,definition&&'Meaning: '+definition,inventory&&'Physical features: '+inventory].filter(Boolean).join('\n');
    for(let attempt=0;attempt<2;attempt++){
      const rows=await chat(short||correction?instructions+'\n'+shortInstructions:instructions,brief+correction,
        {temperature:.15,repeat_penalty:1.12,num_predict:short?150:300,seed:212+attempt},signal);
      try{
        const plan=readFabricationLayout(rows,prompt);
        if(plan.parts.length>1||plan.parts[0].shape!=='box'||simpleSolid.test(prompt))return plan;
        tooSimple=true;
        correction='\nThe previous plan was an unadorned box. Pick a suitable base shape and add the physical features that identify this object. Give each feature its own row.';
      }catch{correction='\nUse one base, assign a parent to every other part, and return at most eight lines.';}
    }
    if(tooSimple)throw new Error('The text model could only make a plain box. Add a feature such as a handle, opening, or curved top and try again.');
    throw new Error('The text model could not produce a complete shape. Try a shorter description.');
  }};
}
