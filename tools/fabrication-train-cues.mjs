// Offline training only. Each example combines unrelated local shape attributes.
// No object names, complete objects or prompt-to-geometry records are needed.
import {writeFileSync} from 'node:fs';
import {mulberry32} from '../src/lib/rng.js';
import {cueFeatures,rankCues} from './fabrication-cues.mjs';

const vocabulary={
  reflective:'reflecting light|polished surface|reflective|reflects light|silvered glass|reflecting surface|reflective glass|forms images|reflects an image',
  grip:'a handle|side grip|grip|handle|handles|held in the hand|handgrip|held by hand|handheld|hand held',
  bent:'crook|curved handle|lean on|curved top grip|bent handle|hooked end|crooked end|hooked handle',
  vessel:'vessel|hollow container|for holding liquids|pouring|for liquids|liquid container|for carrying water|open at the top|hollow body|holds water|pour from',
  outlet:'spout|pouring lip|spouts|nozzle|outlet tube|discharge pipe|projecting tube|pouring spout',
  narrow:'narrow neck|narrow mouth|long narrow neck|small mouth|slender neck|bottleneck|narrow opening|long neck',
  cover:'lid|stopper|cap|removable top|cover|fitted lid|capped|screw top|lidded',
  round:'circular|round|rounded|spherical|circular body|bulbous|globular|oval body|pear shaped',
  strings:'stringed|strings|fretted|fretboard|tuning pegs|plucked|strummed|bowed strings|fingerboard|frets|strumming|plucking',
  resonant:'sound hole|soundboard|resonating chamber|hollow sound box|resonator|soundbox|sound board',
  slots:'row of holes|air holes|slits|reed slots|slots|vents|ventilation slots|slotted panel|grille|parallel openings|row of reeds|multiple holes|openings in a row',
  pleats:'bellows|pleated|folded ridges|expanding folds|pleats|flexible folds|corrugated|folded material',
  buttons:'keys|row of buttons|keypad|buttons|pushbuttons|control pad|a keyboard|number pad|push buttons|key board|keyboard|key bank',
  pitched:'keyboard instrument|depressing keys|tuned strings|musical keys|white keys|black keys|musical keyboard|depress keys|pitched keys',
  pipe:'straight tube|reed instrument|mouthpiece|blown into|hollow pipe|wind instrument|long pipe|flared bell|long tube|finger holes',
  rotary:'rotating platform|horizontal platform|rotating disc|rotating disk|spinning disc|revolving disk|rotates a|rotating plate|revolving platform',
  readout:'screen|display|readout|monitor screen|digital display|liquid crystal|displays information|display panel',
  dial:'round dial|dial|pointer|hands on a face|hour hand|indicator needle|minute hand|circular face|gauge|timepiece|shows the time',
  speaker:'loudspeaker|speaker|loudspeakers|speakers|speaker cone|reproduces sound|audio grille',
  wire:'bent wire|wire bent|looped wire|wire or plastic|wire loop|coiled wire|wire bent into|wire frame',
};
const neutral=('a handlebar|bar|handlebar with a bell|straight rod|hand|edge|tube|plain body|body|flat surface|flat head|light|protective glass|single hole|small opening|a plate|a row of teeth|standing on feet|upper portion|a box|face|sheet|coil of wires|hollow tube|corner|wooden backing|rectangular|shiny|thin|narrow|neck|a sharp point|instrument|head|key|lever|drawers|top|reed|free reeds|leaves|board|made of metal|upper edge|paper|cushion|case|a base|panel|it has a long shaft|water|cloth|wire|shell|bottom|container|body with a hole|in the hand|frame').split('|');
const labels=Object.keys(vocabulary),phrases=Object.values(vocabulary).map(v=>v.split('|'));
const random=mulberry32(17101);
const pick=list=>list[Math.floor(random()*list.length)];
const words=new Map(),weights=[];
function sample(){
  const target=new Set(),parts=[pick(neutral),pick(neutral)];
  const count=Math.floor(random()*5);
  for(let i=0;i<count;i++){
    const id=Math.floor(random()*labels.length);
    target.add(id);
    // A pitched key bank is also positive training evidence for controls.
    if(labels[id]==='pitched')target.add(labels.indexOf('buttons'));
    const phrase=pick(phrases[id]);
    if(phrase.endsWith(' mouth'))target.add(labels.indexOf('vessel'));
    if(phrase.endsWith(' strings'))target.add(labels.indexOf('strings'));
    parts.push(phrase);
  }
  return {text:parts.join(pick([', ',' and ',' with ','; '])),target};
}
const training=Array.from({length:18000},()=>{
  const {text,target}=sample(),features=[];
  for(const w of cueFeatures(text)){
    if(!words.has(w)){
      words.set(w,weights.length);
      weights.push(new Float64Array(labels.length));
    }
    features.push(weights[words.get(w)]);
  }
  return {features,target};
});
const bias=new Float64Array(labels.length),scores=bias.slice();
for(let epoch=0;epoch<9;epoch++){
  const rate=.15/(1+epoch*.25);
  for(const {features,target} of training){
    scores.set(bias);
    for(const row of features)for(let k=0;k<scores.length;k++)scores[k]+=row[k];
    for(let k=0;k<scores.length;k++){
      scores[k]=rate*(Number(target.has(k))-1/(1+Math.exp(-scores[k])));
      bias[k]+=scores[k];
    }
    // Independent parts can coexist. Evidence for one attachment should
    // never be allowed to cancel a different attachment in the same prompt.
    for(const row of features)for(let k=0;k<scores.length;k++)row[k]=Math.max(0,row[k]+scores[k]);
  }
}
const quantize=v=>Math.round(32*v);
const terms={};
for(const [word,i] of words){
  const row=[];
  weights[i].forEach((w,k)=>{if(Math.abs(w)>=.45)row.push(k,quantize(w))});
  if(row.length)terms[word]=row;
}
const model={labels,bias:Array.from(bias,quantize),terms};
let tp=0,fp=0,fn=0;
for(let n=0;n<2000;n++){
  const {text,target}=sample(),prediction=rankCues(text,model);
  labels.forEach((name,i)=>{
    if(prediction[name]>.5){if(target.has(i))tp++;else fp++}
    else if(target.has(i))fn++;
  });
}
console.log('Synthetic cue validation only', {training:training.length,precision:tp/(tp+fp),recall:tp/(tp+fn)});
writeFileSync(new URL('./fabrication-data/cue-weights.json',import.meta.url),JSON.stringify(model,null,0)+'\n');
