import {fabricationCombination,fabricationCompositionParts,readFabricationLayout} from './fabrication-layout.mjs';
import {assembleFabricationComponents} from './fabrication-components.mjs';
import {inventoryLayout} from './fabrication-inventory.mjs';
import {assemblyLayout} from './fabrication-assembly.mjs';
import {structureFormat,structureInstructions,structurePlan} from './fabrication-structure.mjs';
import {silhouetteFormat,silhouetteInstructions,silhouettePlan} from './fabrication-silhouette.mjs';
import {outlineRequest,outlinePlan} from './fabrication-outline.mjs';
import {resolveDetails} from './fabrication-details.mjs';
import {fabricationBendRequest} from './fabrication-bends.mjs';
import {fabricationEndRequest} from './fabrication-ends.mjs';
import {validateFabricationRecipe} from './fabrication-recipe.mjs';

const instructions=[
  "Write only the essential part rows for this 3D prop, usually 2 to 4. Use single-word part names. No headings or descriptions.",
  "Line syntax: name shape color width height depth placement parent",
  "Shapes: box sphere ellipsoid cylinder cone dome roof torus capsule wedge arch spindle scoop blade",
  "Colors: red orange yellow cream white brown wood green teal blue purple pink black gray silver gold",
  "Use integer full dimensions, typically 1 to 28. First row uses base alone. Every other row attaches to a previously named parent. Faces: above below left right front back. Use feet-N for exactly N supports under a parent, row-x-N or row-y-N for a row on its front, radial-front-N for a circle on the front, sides for a pair. N is 2 to 10.",
  "For an open bowl or container use cut-top, a subtractive shape in the open top. Use cut-front for an opening in front. Leave space between repeated parts and include the requested parts and colors.",
  "Example: a shallow copper-colored tray with three gray feet and an open top",
  "tray box orange 22 8 16 base",
  "cavity box black 18 7 12 cut-top tray",
  "feet cylinder gray 3 8 3 feet-3 tray",
  "Example: a black panel with four red lights in a row",
  "panel box black 28 9 3 base",
  "lights cylinder red 4 4 2 row-x-4 panel"
].join('\n');

const simpleSolid=/\b(?:box|cube|block|brick|cuboid|plate|slab|tile|rectangle)\b/i;
const explicitSolid=/\b(?:plain|sphere|cylinder|cone|pyramid|torus)\b/i;
const shortInstructions='List the four most recognizable visible parts of this object, largest first. Include counts and shape adjectives. Then give the closest geometric shape of each part in the same order, the main color, and where the last three parts attach to the largest. Output JSON [[four part names],[four shapes],color,[three faces]].';
const bendInstructions=[
  'Write only the essential rows of a colored 3D prop. Syntax: name shape color width height depth placement parent.',
  'Use single-word names and integers 1 to 30. First part ends in base. Other parts use above, below, left, right, front, back, or tip and name a parent.',
  'Shapes: box cylinder cone dome sphere torus bend-left bend-right elbow-left elbow-right. Colors: black gray silver gold red green blue teal cream white brown wood.',
  'A bend is a tall stem that arcs left or right as viewed from the front. Its width is lateral reach, height is rise, and depth is tube thickness. Attach a head at tip. If asked for two right-angle ends, use an upright shaft as base and the assembler adds the ends.',
  'Example for a curved support extending left from a round pedestal with a cream cap:',
  'base cylinder black 14 3 14 base',
  'stem bend-left green 9 23 2 above base',
  'cap dome cream 10 5 10 tip stem',
].join('\n');
const endInstructions=[
  'Write the main housing as one geometry row: name shape color width height depth base. Use integers 1 to 30 and one-word names.',
  'Use cylinder for straight round tubes, elbow-right or elbow-left for an angled tube, and frustum for a tapered hollow cover. For a long shaft with two right-angle ends, use an upright cylinder for the shaft.',
  'Use blue green gray silver gold cream white black brown red teal for the housing color. Ignore instructions to name accessories: the assembler adds requested rims, apertures and recessed inserts.',
  'Example for a black curved tube with two open ends: body elbow-right black 11 12 6 base',
  'Example for a red tapered cover: body frustum red 17 10 17 base',
].join('\n');

const combinedInstructions=[
  'Output minified JSON with rows [shape,color,width,height,depth]. Choose good proportions and the requested colors. The rows follow the listed part order. Use the whole requested shape, with a broad low foundation when it supports other parts.',
  'The assembler places the parts, adds requested rims and feet, and handles hollow or insert details. Example of sizes for a round foundation and curved arm: [["cylinder","black",14,3,14],["bend-left","teal",9,20,2]].',
].join('\n');
const operationExamples={
  curve:'For a tall arcing support use a slim tube such as ["bend-left","green",9,20,2].',
  cavity:'For a rectangular recess use ["box","black",14,8,8]. It should fit inside the housing.',
  repeat:'For a foundation resting on several feet use a broad footprint such as ["box","gray",16,4,12].',
  underside:'A tapered cover with an open underside can be ["frustum","cream",12,6,12].',
  through:'A horizontal elbow on a separate platform can be ["elbow-right","teal",11,11,5].',
  lens:'A long tube containing a recessed insert can be ["cylinder","gold",5,20,5].',
};

const dimension={type:'integer',minimum:1,maximum:30};
const choice=(...values)=>({type:'string',enum:values});
const palette=choice('black','gray','silver','gold','brass','red','green','blue','teal','cream','white','brown','wood','yellow');
const primitive=choice('box','ellipsoid','cylinder','cone','dome','torus','capsule','wedge','arch','spindle','frustum','roof');
const profile=choice('block','panel','slab','column','bar','rod','disk','tube','bowl','ball','oval','cone','dome','ring','arch','wedge','roof','handle','wheel','blade','taper');
const faceChoice=choice('above','below','front','left','right','back','sides','feet-4');
const fourOf=items=>({type:'array',minItems:4,maxItems:4,items});
const inventoryFormat={type:'array',minItems:4,maxItems:4,prefixItems:[fourOf({type:'string'}),fourOf(profile),palette,
  {type:'array',minItems:3,maxItems:3,items:faceChoice}]};

function decodeInventory(rows,definition,label){
  let data;
  try{data=JSON.parse(rows)}catch{return null}
  if(!Array.isArray(data)||data.length!==4)return null;
  const [names,kinds,color,faces]=data;
  // A short part name can be followed by the rest of the dictionary gloss.
  // Strip that suffix only when it actually came from this request's context.
  if(Array.isArray(names)&&names.length===4){
    const gloss=definition.toLowerCase();
    for(const [i,name] of names.entries()){
      if(typeof name==='string'&&name.length>80&&name.length<=110&&gloss.includes(name.toLowerCase())){
        names[i]=name.split(/[;,.]/,1)[0].trim();
      }
    }
  }
  if(!Array.isArray(names)||names.length!==4||!names.every(n=>typeof n==='string'&&n.trim()&&n.length<=80)||
    !Array.isArray(kinds)||kinds.length!==4||!kinds.every(s=>profile.enum.includes(s)||primitive.enum.includes(s))||
    !Array.isArray(faces)||faces.length!==3||!faces.every(s=>faceChoice.enum.includes(s))||!palette.enum.includes(color))return null;
  const assembly=definition&&assemblyLayout(data,definition,label);
  return assembly||resolveDetails(inventoryLayout(data,definition,label),definition,label,data);
}
const attachmentLanguage=/\b(?:above|below|under(?:neath)?|at (?:both|each) ends?|on (?:its|the) (?:front|back|top|left|right)|on top|attached to|near (?:its|the) \w+ edge)\b/i;
const sectionLanguage=/\b(?:cross[- ]sections?|profile from (?:front to back|end to end))\b/i;
const wheelArchLanguage=/\bwheel[- ]arch(?:es)?\b/i;
const axleRequest=label=>/\b(?:four|4) (?:\w+ ){0,2}(?:tires|wheels)\b/i.test(label)||
  wheelArchLanguage.test(label)&&!/\b(?:two|three|six|eight|[2368]) (?:\w+ ){0,2}(?:tires|wheels)\b/i.test(label);
function faceCutRequest(label){
  const through=/\b(?:open handhold|through[- ](?:hole|handhold)|(?:handhold|slot|hole) (?:cut )?through)\b/i.test(label);
  if(!through&&!/\brecessed (?:pull|handhold|grip|slot|pocket)\b/i.test(label))return null;
  const face=label.toLowerCase().match(/\b(?:on|in|through) (?:its |the )?(front|back|top|left|right)\b/)?.[1]??'front';
  return {through,face,centered:/\bcentered\b/i.test(label),upper:/\b(?:upper|high)\b/i.test(label)};
}
export function usesFabricationGraph(label){
  const {side,oppositeEnds}=fabricationBendRequest(label);
  const {through,underside,lens}=fabricationEndRequest(label);
  return !side&&!oppositeEnds&&!through&&!underside&&!lens&&(sectionLanguage.test(label)||wheelArchLanguage.test(label)||
    /\b(?:and|with)\b/i.test(label)&&attachmentLanguage.test(label));
}
const sectionInstructions=[
  'Design the exterior silhouette of one seamless long body. Return a compact JSON array: [color,width,height,length,rearWidth,rearHeight,rearRoundness,middleWidth,middleHeight,middleRoundness,frontWidth,frontHeight,frontRoundness].',
  'Overall sizes 1-30. Cross-section dimensions and roundness are 1-9, where 9 is largest or roundest. Use width 1 for pointed tips. Use a larger height in the middle for a raised center. The assembler adds specifically requested wheels or openings.',
  'Example for a blue streamlined float with low pointed tips: ["blue",9,5,28,1,3,8,9,9,9,1,3,8].',
].join('\n');
const sectionFormat={type:'array',minItems:13,maxItems:13,prefixItems:[
  palette,dimension,dimension,dimension,...Array.from({length:9},()=>({type:'integer',minimum:1,maximum:9})),
]};

const patchLanguage=/\b(?:(one|two|three|[1-3]) )?(?:(small|centered) )?(?:(upper|lower) )?(?:(left|right|front|back|top|side) )?(windows?|panel seams?)\b/gi;
function surfaceRequests(label){
  return Array.from(label.matchAll(patchLanguage),([,quantity,modifier,level,face,detail])=>({
    count:({one:1,two:2,three:3})[quantity]??Number(quantity??1),
    level:level==='upper'?1:level==='lower'?-1:0,
    faces:face==='side'?['left','right']:[face??'front'],kind:detail.startsWith('window')?'window':'seam',modifier,
  })).slice(0,4);
}

const patchCenter={type:'integer',minimum:-8,maximum:8};
const patchSpan={type:'integer',minimum:2,maximum:9};
function surfaceFormat(body,requests){
  const prefixItems=[...body,...requests.flatMap(()=>[patchCenter,patchCenter,patchSpan,patchSpan])];
  return {type:'array',minItems:prefixItems.length,maxItems:prefixItems.length,prefixItems};
}

function surfacePrompt(sectional,requests){
  const body=sectional?sectionInstructions:
    'Output a compact JSON array starting with [color,width,height,depth] for a single solid rectangular body. Use integer dimensions 1-30.';
  const order=requests.map(({kind,faces,level,count})=>`${count} ${kind} on ${faces.join('/')} ${level>0?'upper':level<0?'lower':'center'}`).join(', ');
  return `${body}\nAppend four integers for each surface detail in order: center U, center V, half width, half height. Centers -8 to 8; V up. Sizes 2 to 9. Mirrored or repeated details share one set. Details: ${order}.`;
}

function attachSurfacePatches(plan,requests,values){
  if(values.length!==requests.length*4)throw new Error('The text model did not complete the surface details.');
  const patches=requests.flatMap(({kind,level,faces,count,modifier},index)=>{
    const [x,y,w,h]=values.slice(index*4,index*4+4);
    if([x,y,w,h].some(value=>!Number.isInteger(value))||Math.max(Math.abs(x),Math.abs(y))>8||Math.min(w,h)<2||Math.max(w,h)>9){
      throw new Error('Invalid surface detail proportions.');
    }
    const halfWidth=Math.min(w/10,count===1?(modifier==='small'?.38:.83):.82/count);
    const halfHeight=Math.min(h/10,level?.39:.84);
    const yLimit=Math.max(.08,.94-halfHeight);
    const shoulder=level>0?.48:.29;
    const v=level?level*Math.min(yLimit,Math.max(shoulder,Math.abs(y/10))):Math.max(-yLimit,Math.min(yLimit,y/10));
    return faces.flatMap(face=>Array.from({length:count},(_,column)=>{
      const center=count===1?(modifier==='centered'?0:Math.max(-.94+halfWidth,Math.min(.94-halfWidth,x/10))):(2*column+1-count)*.91/count;
      return {kind,face,at:[center,v],size:[halfWidth,halfHeight],depth:kind==='window'?1.18:1.05};
    }));
  });
  return validateFabricationRecipe({parts:plan.parts.map((part,index)=>index===0?{...part,patches}:part)});
}

function sectionRows(response,label){
  let profile;
  try{profile=JSON.parse(response);}catch{throw new Error('The text model did not complete the cross-sections.');}
  if(!Array.isArray(profile)||profile.length!==13)throw new Error('The text model did not supply three cross-sections.');
  let [modeledColor,w,h,d,...knots]=profile;
  if(!palette.enum.includes(modeledColor)||[w,h,d].some(value=>!Number.isInteger(value)||value<1||value>30)||
    knots.some(value=>!Number.isInteger(value)||value<1||value>9))throw new Error('Invalid cross-section dimensions.');
  const color=label.toLowerCase().match(/\b(?:black|gray|silver|gold|brass|red|green|blue|teal|cream|white|brown|wood|yellow|orange|purple|pink)\b/)?.[0]??modeledColor;
  const groups=[knots.slice(0,3),knots.slice(3,6),knots.slice(6,9)];
  const [rear,middle,front]=groups;
  if(/\b(?:wide|wider|broad) (?:middle|center|cabin)\b/i.test(label))middle[0]=Math.max(8,middle[0]);
  if(/\brounded (?:ends|tips)\b/i.test(label)){
    for(const end of [rear,front]){
      end[0]=Math.max(end[0],Math.round(middle[0]*.62));
      end[1]=Math.max(end[1],Math.round(middle[1]*.68));
      end[2]=Math.max(end[2],7);
    }
  }
  if(/\blow (?:front|hood)\b/i.test(label)){
    middle[1]=Math.max(8,middle[1]);
    front[1]=Math.min(front[1],Math.round(middle[1]*.58));
  }
  if(!/\bpointed\b/i.test(label)&&axleRequest(label)){
    // Leave room for two tracks and a solid web between opposing wheel wells.
    if(wheelArchLanguage.test(label)){
      d=Math.max(16,d);
      w=Math.max(w,Math.round(d*.46));
      h=Math.max(h,Math.round(w*.62));
    }
    for(const end of [rear,front]){
      end[0]=Math.max(end[0],Math.round(middle[0]*.71));
      end[1]=Math.max(end[1],Math.round(middle[1]*.48));
    }
  }
  const rows=[`body section ${color} ${w} ${h} ${d} base ~${groups.map(group=>group.join('')).join('/')}`];
  if(axleRequest(label)){
    const diameter=Math.max(5,Math.round(w*.55));
    rows.push(`wheels cylinder black 3 ${diameter} ${diameter} axles body`);
    if(wheelArchLanguage.test(label))rows.push('clearance cylinder black 1 2 1 arch-axles wheels');
  }
  if(/\bopen[- ]top\b/i.test(label)){
    rows.push('opening cylinder black r5 r8 r3 cut-top body');
  }
  return rows.join('\n');
}

const cutFraction={type:'integer',minimum:2,maximum:8};
const faceCutFormat={type:'array',minItems:10,maxItems:10,prefixItems:[palette,dimension,dimension,dimension,
  choice('box','cylinder'),cutFraction,cutFraction,cutFraction,patchCenter,patchCenter]};
const faceCutInstructions=[
  'Plan a single solid box body with one precisely aligned cutout. Output [color,width,height,depth,cutShape,cutWidth,cutHeight,cutDepth,centerU,centerV] as compact JSON.',
  'Body sizes are 1–30 in X width, Y height, Z depth. Cutout shape is box or cylinder. Cutout sizes 2–8 are tenths of the corresponding body sizes. Center coordinates −8 to 8 are offsets on the cutting face. A through cut spans the selected face. For supported bodies, model the supported slab; the assembler adds explicit repeated legs.',
  'Example: a narrow recessed slot in a gray shell: ["gray",22,12,10,"box",5,2,3,0,4].',
].join('\n');

function faceCutRows(response,label,{face,through,centered,upper}){
  let values;
  try{values=JSON.parse(response);}catch{throw new Error('The text model did not complete the cutout.');}
  if(!Array.isArray(values)||values.length!==10)throw new Error('Invalid cutout plan.');
  let [color,w,h,d,shape,cw,ch,cd,u,v]=values;
  if(!palette.enum.includes(color)||![w,h,d].every(n=>Number.isInteger(n)&&n>=1&&n<=30)||
    !['box','cylinder'].includes(shape)||![cw,ch,cd].every(n=>Number.isInteger(n)&&n>=2&&n<=8)||
    ![u,v].every(n=>Number.isInteger(n)&&Math.abs(n)<=8))throw new Error('Invalid cutout dimensions.');
  const side=face==='left'||face==='right';
  const supports=label.toLowerCase().match(/\b(two|three|four|five|six|[2-6]) (?:([a-z]+) )?(?:legs|feet)\b/);
  const slab=supports&&/\b(?:top|slab|deck|seat|board|platform)\b/i.test(label);
  w=Math.max(6,w);d=Math.max(5,d);h=Math.max(4,h);
  if(slab)h=Math.max(3,Math.min(h,Math.round(Math.min(w,d)*(/\bthick\b/i.test(label)?.25:.16))));
  if(/\bwide\b/i.test(label))w=Math.max(w,d,Math.round(h*1.55));
  if(/\b(?:pull|grip|handhold)\b/i.test(label)){
    shape='box';
    if(side)cd=Math.max(cd,4);else cw=Math.max(cw,4);
    if(face==='top')cd=Math.min(cd,3);else ch=Math.min(4,Math.max(3,ch));
  }
  const cutU=centered?0:u;
  const cutV=upper&&face!=='top'?Math.max(3,v):centered?0:v;
  const shift=`@${side?'z':'x'}${cutU} @${face==='top'?'z':'y'}${cutV}`;
  const rows=[`body box ${color} ${w} ${h} ${d} base`,
    `${/\brecessed (?:pull|grip)\b/i.test(label)?'pull':'clearance'} ${shape} black r${cw} r${ch} r${cd} ${through?'through':'recess'}-${face} body ${shift}`];
  if(supports){
    const count=({two:2,three:3,four:4,five:5,six:6})[supports[1]]??Number(supports[1]);
    const tint=palette.enum.includes(supports[2])?supports[2]:color;
    const thickness=Math.max(2,Math.round(Math.min(w,d)*.18));
    rows.push(`legs box ${tint} ${thickness} ${Math.max(5,Math.round(Math.min(w,d)*.65))} ${thickness} feet-${count} body`);
  }
  return rows.join('\n');
}
const graphInstructions=[
  'Output only geometry lines: name shape color width height depth face parent. No headings.',
  'Use one-word names, and use only these shapes: box cylinder sphere dome torus cone capsule wedge roof frustum hook. Colors: black gray silver gold red green blue teal cream white brown wood yellow. Integer sizes 1-30 in X width, Y height, Z depth. Horizontal boards are thin in Y and deep in Z; vertical plates are tall in Y and thin in Z.',
  'First row is the main support with base and no parent. Never add a separate row for the whole object if the support is already a named part. Other rows end with a face and the exact name of an earlier part. Faces: above below left right front back ends sides. Use ends for both ends. Use shape hook below its parent. For repeated pieces, output one plural row on the requested face.',
  'An attached size r8 means 80% of the parent size along that axis. Keep ordinary sizes for other dimensions. Optional suffix @x-7 @y5 or @z-8 shifts the joint along the face, in tenths of half the parent span. Positive x is right, y is up, z is front. Use enough depth for horizontal boards and slenderness for strips.',
  'Use a box or cylinder cut-top or cut-front row named opening for an open container, naming the specific container as parent.',
  'Example for a tall post with a crosspiece on top and five silver spheres along its front:',
  'post box black 3 20 3 base\ncrosspiece box black 18 3 r10 above post\nspheres sphere silver 2 2 2 front crosspiece @y4',
].join('\n');

function combinedFormat(parts){
  const rows=parts.map(({shapes})=>({type:'array',minItems:5,maxItems:5,
    prefixItems:[choice(...shapes),palette,dimension,dimension,dimension]}));
  return {type:'array',minItems:rows.length,maxItems:rows.length,prefixItems:rows};
}

function combinedPrompt({curve,cavity,repeat,end},parts){
  const examples=[curve&&operationExamples.curve,end&&operationExamples[end],cavity&&operationExamples.cavity,
    repeat&&operationExamples.repeat].filter(Boolean).slice(0,2);
  return [combinedInstructions,'Part order: '+parts.map(part=>part.name).join(', ')+'.',...examples].join('\n');
}

const planningBudgetMs=3650;
const cacheLimit=64;

// Ollama on this computer by default. A browser passes transport (the same call as chat below, run by its own model),
// describe (the noun meanings, which the browser downloads itself) and budgetScale (a slower first answer is allowed there).
const env=globalThis.process?.env??{};
export async function createFabricationPlanner({
  endpoint=env.FABRICATION_OLLAMA_URL??'http://127.0.0.1:11434',
  model=env.FABRICATION_TEXT_MODEL??'qwen2.5-coder:1.5b',
  transport,describe,budgetScale=1,
}={}){
  if(!model)return null;
  const lexicon='./fabrication-lexicon.mjs';   // a name the browser bundle leaves alone: it passes describe instead
  describe??=(await import(lexicon)).describePropNoun;
  let chat,modelBytes;
  if(transport){chat=transport;modelBytes=transport.modelBytes||0}
  else{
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
    modelBytes=entry.size;
    chat=async function(system,prompt,options,signal,planFromFeatures,format){
      try{
        const response=await local('/api/chat',{method:'POST',signal,
          headers:{'Content-Type':'application/json'},
          body:JSON.stringify({model,stream:!!planFromFeatures,think:false,keep_alive:'15m',format,
            options:{num_ctx:2048,...options},messages:[{role:'system',content:system},{role:'user',content:prompt}],
          }),
        });
        if(!response.ok)throw new Error(`Planning response ${response.status}`);
        if(!planFromFeatures||!response.headers.get('content-type')?.includes('ndjson')){
          return {rows:(await response.json()).message?.content};
        }
        let pending='',rows='',checked=false;
        for await(const chunk of response.body.pipeThrough(new TextDecoderStream())){
          const lines=(pending+chunk).split('\n');
          pending=lines.pop();
          for(const line of lines){
            if(!line.trim())continue;
            const frame=JSON.parse(line);
            if(frame.error)throw new Error(frame.error);
            rows+=frame.message?.content??'';
            if(!checked&&rows.trim().includes('\n')){
              checked=true;
              const plan=planFromFeatures(rows);
              if(plan)return {plan,rows};
            }
          }
        }
        return {rows};
      }catch{
        if(signal.aborted)throw new Error('The text model ran out of planning time. Try again in a moment.');
        throw new Error('The local text model is unavailable. Try again in a moment.');
      }
    };
  }
  const plans=new Map();
  return {model,modelBytes,async plan(prompt,{signal:jobSignal}={}){
    const label=prompt.trim();
    const patchRequests=surfaceRequests(label.toLowerCase());
    const surfaceDetails=patchRequests.length>0&&(sectionLanguage.test(label)||/\b(?:panel seams?|flush windows?)\b/i.test(label));
    const faceCut=faceCutRequest(label);
    const graph=usesFabricationGraph(label)||surfaceDetails||!!faceCut;
    const sectional=graph&&(sectionLanguage.test(label)||wheelArchLanguage.test(label)&&axleRequest(label));
    const useFaceCut=faceCut&&!sectional&&!surfaceDetails;
    const combination=graph?null:fabricationCombination(label);
    const deadline=AbortSignal.timeout(Math.round((graph||combination?3950:planningBudgetMs)*budgetScale));
    const signal=jobSignal?AbortSignal.any([deadline,jobSignal]):deadline;
    signal.throwIfAborted();
    const key=label.toLowerCase().replace(/\s+/g,' ');
    if(plans.has(key))return plans.get(key);
    const bend=fabricationBendRequest(label);
    const useBendPlan=bend.side||bend.oppositeEnds;
    const ends=fabricationEndRequest(label);
    const useEndPlan=ends.through||ends.underside||ends.lens;
    const short=!graph&&!combination&&!useBendPlan&&!useEndPlan&&label.split(/\s+/).length<=3;
    const definition=describe(label);
    const structure=!graph&&!combination&&!useBendPlan&&!useEndPlan?structureFormat(label,definition):null;
    const outline=short&&!structure?outlineRequest(label,definition):null;
    const silhouette=short&&!structure&&!outline?silhouetteFormat(label,definition):null;
    const inventory=short&&!structure&&!silhouette&&!outline;
    const subject=label.charAt(0).toUpperCase()+label.slice(1);
    const brief=inventory?subject+'\nList the main visible parts of this object.'+(definition?' Context: '+definition.slice(0,110):''):
      definition&&!combination&&!graph?`${label}\nMeaning: ${definition.slice(0,220)}`:label;
    const planFromFeatures=short&&!simpleSolid.test(label)&&!explicitSolid.test(label)?rows=>{
      if(rows?.trim().startsWith('['))return null;
      const inventory=(rows??'').trim().split(/\r?\n/,1)[0].replace(/^features:\s*/i,'');
      return assembleFabricationComponents(inventory,definition,label);
    }:undefined;
    const parts=combination?fabricationCompositionParts(combination):null;
    const bodyFormat=sectional?sectionFormat.prefixItems:[palette,dimension,dimension,dimension];
    const system=outline?outline.system:structure?structureInstructions:silhouette?silhouetteInstructions(silhouette):useFaceCut?faceCutInstructions:surfaceDetails?surfacePrompt(sectional,patchRequests):sectional?sectionInstructions:graph?graphInstructions:
      parts?combinedPrompt(combination,parts):useEndPlan?endInstructions:useBendPlan?bendInstructions:inventory?shortInstructions:instructions;
    const response=await chat(system,structure||silhouette?label+'\nMeaning: '+definition:brief,
      {temperature:0,repeat_penalty:1.05,num_predict:useFaceCut?64:surfaceDetails?100:sectional?70:graph?112:parts?68:useEndPlan?65:short?84:115,seed:212},signal,
      inventory?planFromFeatures:undefined,outline?.format??structure??silhouette??(useFaceCut?faceCutFormat:surfaceDetails?surfaceFormat(bodyFormat,patchRequests):sectional?sectionFormat:parts?combinedFormat(parts):inventory?inventoryFormat:undefined));
    let values;
    if(surfaceDetails){
      try{values=JSON.parse(response.rows);}catch{throw new Error('The text model did not complete the surface details.');}
      if(!Array.isArray(values)||values.length!==bodyFormat.length+4*patchRequests.length)throw new Error('Invalid surface detail plan.');
    }
    let rows=response.rows;
    if(useFaceCut)rows=faceCutRows(rows,label,faceCut);
    else if(sectional)rows=sectionRows(surfaceDetails?JSON.stringify(values.slice(0,13)):rows,label);
    else if(surfaceDetails){
      const [color,w,h,d]=values;
      if(!palette.enum.includes(color)||[w,h,d].some(value=>!Number.isInteger(value)||value<1||value>30))throw new Error('Invalid body dimensions.');
      rows=`body box ${color} ${w} ${h} ${d} base`;
    }
    let plan=response.plan;
    if(!plan&&outline)plan=outlinePlan(rows,outline,label);
    if(!plan&&structure)plan=structurePlan(rows,structure);
    if(!plan&&silhouette)plan=silhouettePlan(rows,label,silhouette);
    if(plan&&silhouette)plan=resolveDetails(plan,definition,label);
    if(!plan&&inventory)plan=decodeInventory(rows,definition,label)??planFromFeatures?.(rows);
    plan??=readFabricationLayout(rows,label,{combined:!!combination,graph});
    if(surfaceDetails)plan=attachSurfacePatches(plan,patchRequests,values.slice(bodyFormat.length));
    if(sectional&&!plan.parts.some(part=>part.shape==='section'))throw new Error('The text model could not make a three-section body.');
    if(plan.parts.length===1&&plan.parts[0].shape==='box'&&!surfaceDetails&&!simpleSolid.test(label)){
      throw new Error('The text model could only make a plain box. Add a feature such as a handle, opening, or curved top and try again.');
    }
    if(plans.size>=cacheLimit)plans.delete(plans.keys().next().value);
    plans.set(key,plan);
    return plan;
  }};
}
