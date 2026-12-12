import assert from 'node:assert/strict';
import {createFabricationPlanner} from './fabrication-planner.mjs';
import {compileFabricationRecipe,validateFabricationRecipe} from './fabrication-recipe.mjs';
import {createPropNounDescriber} from './fabrication-lexicon-core.mjs';
import {textPropKind} from './fabrication-text.mjs';

// Synthetic names keep object recognition out of the fixture. Swap a single relation
// or part while leaving the subject and the rest of the model answer unchanged.
async function generate(data,{label='Red zorb',definition=''}={}){
  let calls=0;
  const planner=await createFabricationPlanner({model:'fixture',describe:()=>definition,
    transport:async(system,prompt,options,signal,early,schema)=>{
      calls++;
      assert.equal(schema.type,'array');
      assert(!early?.('[['),'partial JSON must not select an assembly');
      return {rows:JSON.stringify(data)};
    }});
  const plan=await planner.plan(label);
  assert.equal(await planner.plan(label.toLowerCase()),plan);
  assert.equal(calls,1);
  const {sdf,bounds}=compileFabricationRecipe(plan);
  assert(bounds.every(Number.isFinite));
  for(const part of plan.parts)assert(Number.isFinite(sdf(...part.at)));
  return plan.parts;
}

const data=[['hull','adapter','fin','trim'],['box','dome','wedge','cylinder'],'teal',['above','left','front']];
const original=await generate(data);
const grid=await generate(['cord grid','grip','oval','red','tall',0],
  {definition:'an oval frame with interlaced cords and a handle'});
assert(grid.some(p=>p.shape==='ovalRim')&&grid.some(p=>p.shape==='ovalMesh'));
const mesh=grid.find(p=>p.shape==='ovalMesh');
const {sdf:gridSdf}=compileFabricationRecipe({parts:[mesh]});
const pitch=Math.max(.105,Math.min(...mesh.size.slice(0,2))*.36);
assert(gridSdf(...mesh.at)<0&&gridSdf(mesh.at[0]+pitch/2,mesh.at[1]+pitch/2,mesh.at[2])>0);
const retainers=await generate(['open','back rail','rectangular','red','balanced',5],
  {label:'red zorb',definition:'framework for holding objects'});
assert.equal(retainers.filter(p=>p.shape==='hook').length,5);
const reversed=await generate([...data.slice(0,3),['below','right','back']]);
assert.equal(original[0].color,'#b53028','explicit color wins');
assert(original[1].at[1]>original[0].at[1]&&reversed[1].at[1]<reversed[0].at[1]);
assert(original[2].at[0]<0&&reversed[2].at[0]>0);
assert(original[3].at[2]>0&&reversed[3].at[2]<0);
const rest=[['seat','legs','backrest','base'],...data.slice(1)];
const upright=await generate(rest);
const backless=await generate(rest,{definition:'a seat without a back or arms'});
assert.equal(upright.length,6);
assert.equal(backless.length,5);
assert.equal(new Set(backless.slice(1).map(p=>p.at[0].toFixed(2)+','+p.at[2].toFixed(2))).size,4);
const repeated=await generate([Array(4).fill('zorb'),...data.slice(1)],{definition:'a box for delivery of parcels'});
assert(repeated.length>1,'repeating a subject does not erase an inferred access panel');
const cut=await generate(['blue',22,13,15,'box',5,5,3,0,0],{label:'Blue platform with a centered handhold through the top and four legs'});
assert.equal(cut.length,6);
assert(cut[1].subtract&&cut[1].cutFor===0);
const wheels=await generate(['red',4,5,28,1,3,8,9,9,9,1,3,8],{label:'Wheeled platform with wheel arches'});
assert.equal(wheels.filter(p=>p.cutFor===0).length,4);
assert.throws(()=>validateFabricationRecipe({parts:[original[0],{...original[1],subtract:true,cutFor:1}]}));
assert.throws(()=>validateFabricationRecipe({parts:[original[0],{...original[1],cutFor:0}]}));
await assert.rejects(generate([data[0],['not-a-primitive',...data[1].slice(1)],...data.slice(2)]));
const describe=createPropNounDescriber({panel:['a flat board'],test_thing:['part of a machine','a hand tool with a shaft']});
assert.equal(describe('red panels'),'a flat board');
assert.equal(describe('testthing'),'a hand tool with a shaft');
assert.equal(textPropKind('wooden mug rack'),null);
assert.equal(textPropKind('pine tree ornament'),null);
assert.equal(textPropKind('cobalt mug with a curved handle'),'mug');
assert.equal(textPropKind('pine tree with a brown trunk'),'pine');
console.log('Inventory graph, one-call planning, cutout ownership and noun tests passed.');
