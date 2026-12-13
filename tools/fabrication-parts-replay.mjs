// Offline sensitivity test. Feed the two recorded four-part inventories
// through the current decoder, varying only names or profiles and faces.
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {createFabricationPlanner} from './fabrication-planner.mjs';

const read=path=>JSON.parse(readFileSync(path,'utf8'));
const [before,after]=process.argv.slice(2).map(read);
assert(before?.length&&before.length===after?.length,'Pass two matching game-comparison.json files');

async function decode(label,inventory,expected){
  const planner=await createFabricationPlanner({model:'replay',transport:async()=>({rows:JSON.stringify(inventory)})});
  let plan;
  try{
    plan=await planner.plan(label);
  }catch(error){
    if(!error.message.includes('plain box'))throw error;
    if(expected)assert(expected.error,label);
    return null;
  }
  if(expected){
    assert(!expected.error,label);
    assert.deepEqual(plan.parts.map(p=>p.shape),expected.parts,label);
  }
  return JSON.stringify(plan.parts.map(({color,...geometry})=>geometry));
}

const results=[];
for(const [i,previous] of before.entries()){
  const current=after[i];
  assert.equal(previous.kind,current.kind);
  const label=current.kind.replaceAll('-',' ');
  const base=JSON.parse(previous.reply),trial=JSON.parse(current.reply);
  for(const row of [base,trial]){
    assert(Array.isArray(row[0])&&row[0].length===4&&Array.isArray(row[1])&&
      row[1].length===4&&Array.isArray(row[3])&&row[3].length===3,label);
  }
  const geometry=await decode(label,base,previous);
  const updated=await decode(label,trial,current);
  const names=await decode(label,[trial[0],base[1],base[2],base[3]]);
  const shapes=await decode(label,[base[0],trial[1],base[2],trial[3]]);
  results.push({label,valid:!!updated,baselineRepeat:new Set(base[0]).size<4,
    trialRepeat:new Set(trial[0]).size<4,changed:geometry!==updated,
    namesOnly:geometry!==names,profilesAndFacesOnly:geometry!==shapes});
}
console.log(JSON.stringify(results,null,2));
