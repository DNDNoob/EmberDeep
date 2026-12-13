import assert from 'node:assert/strict';
import {createFabricationPlanner} from './fabrication-planner.mjs';
import {compileFabricationRecipe,validateFabricationRecipe} from './fabrication-recipe.mjs';
import {createPropNounDescriber} from './fabrication-lexicon-core.mjs';
import {textPropKind} from './fabrication-text.mjs';
import weights from './fabrication-data/cue-weights.json' with {type:'json'};
import {rankCues} from './fabrication-cues.mjs';
import {predictPart,spatialLayout} from './fabrication-spatial.mjs';
import {assemblyLayout,inferAssembly} from './fabrication-assembly.mjs';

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
// Exercise joint completion separately from routing. The inventory alone
// contains no usable nouns, so changing only the definition changes the graph.
const unknown=[Array(4).fill('zorb'),...data.slice(1)];
function complete(definition){
  const plan=assemblyLayout(unknown,definition,'Red zorb');
  assert(plan&&plan.parts.length<=24);
  assert(plan.parts.some(p=>p.color==='#b53028'),'the requested color is visible even when the axle comes first');
  const {sdf,bounds}=compileFabricationRecipe(plan);
  assert(bounds.every(Number.isFinite));
  for(const p of plan.parts)assert(Number.isFinite(sdf(...p.at)));
  return plan.parts;
}
assert.equal(assemblyLayout(unknown,'unknown','zorb'),null);
assert.deepEqual(inferAssembly(['lid','lid','lid','lid'],'rotating blades','').dimensions,
  inferAssembly(['lid'],'rotating blades','').dimensions);
const enclosure=complete('an electrical enclosure with a hinged hatch and buttons');
assert(enclosure.some(p=>p.shape==='capsule'&&p.at[2]>enclosure[0].size[2]));
for(const [word,count] of [['one',1],['two',2],['three',3],['four',4]]){
  const rolling=complete('a wheeled vehicle with '+word+' wheel'+(count===1?'':'s')+' and steering');
  assert.equal(rolling.filter(p=>p.shape==='torus').length,count);
  if(count===1)assert(rolling.find(p=>p.shape==='torus').at[2]===0);
}
const screenFrame=complete('a flat table with a mirror and legs');
assert(screenFrame.some(p=>p.at[2]<0&&p.at[1]>screenFrame[0].size[1]));
const mixing=complete('a powered machine with a mixing chamber and cutting rotor');
assert(mixing.some(p=>p.shape==='openTaper'));
assert(mixing.some(p=>p.shape==='blade'));
assert.equal(createPropNounDescriber({slicer:['flesh of an animal suitable for slicing']})('slicer'),
  'flesh of an animal suitable for slicing');
assert.equal(createPropNounDescriber({roaster:['flesh of an animal suitable for roasting']})('electric roaster'),
  'an appliance for roasting');
assert.equal(createPropNounDescriber({grain:['edible seeds'],crusher:['a drink made from juice used to crush with ice']})('grain crusher'),
  'a kitchen appliance for crushing grain');
assert.equal(createPropNounDescriber({})('paper maker'),'a machine for making paper');
for(const definition of ['electric motor with an exposed blade and housing',
  'equipment with a lightproof box and lens','a bag with handles and a lid']){
  assert.equal(assemblyLayout(unknown,definition,'red zorb'),null);
}
const truss=complete('a vehicle with an open frame, pedals, three wheels and handlebars');
assert.equal(truss.filter(p=>p.shape==='torus').length,3);
assert(truss.some(p=>p.shape==='capsule'&&p.rotate?.some(v=>Math.abs(v)>5&&Math.abs(v)<85)));
assert.equal(assemblyLayout(unknown,'a table with access from all sides','zorb'),null);
const rollingSeat=complete('a seat with a backrest and wheels');
assert(rollingSeat.some(p=>p.shape==='torus'));
assert(rollingSeat.some(p=>p.at[1]>.2&&p.at[2]<0));
const mirror=await generate(unknown,{definition:'a flat table with a mirror and legs'});
assert.deepEqual(mirror,screenFrame);
const copied='a flat table with a mirror and legs; used to hold a number of small objects for display';
const echoed=[[copied,'zorb','zorb','zorb'],...unknown.slice(1)];
assert.deepEqual(await generate(echoed,{definition:copied}),await generate(unknown,{definition:copied}));
await assert.rejects(generate(echoed,{definition:'unrelated context'}));
const original=await generate(data);
// Vary one geometry token and hold unknown part names, parent and mounting
// face constant. No lexical hints can identify a shape for this fixture.
const profilePart=async (root,child='disk')=>generate([['zorb','nub','nub','nub'],
  [root,child,'ball','cone'],'gray',['front','right','above']]);
const slabProfile=await profilePart('slab'),panelProfile=await profilePart('panel');
assert(slabProfile[0].size[2]>4*slabProfile[0].size[1]);
assert(panelProfile[0].size[1]>4*panelProfile[0].size[2]);
const narrowPost=await profilePart('rod'),thickPost=await profilePart('column');
assert(thickPost[0].size[0]>3*narrowPost[0].size[0]);
const projected=await profilePart('block','rod'),flush=await profilePart('block','disk');
assert(projected[1].size[1]>4*flush[1].size[1]);
for(const tag of ['tube','bowl','handle']){
  const pieces=await profilePart(tag);
  assert(pieces.some(p=>p.subtract&&p.cutFor===0));
}
const mobileFrame=await generate([['frame','wheels','ledge','handles'],['panel','wheel','slab','handle'],
  'blue',['front','left','above']],{definition:'a tall upright frame'});
assert(mobileFrame.some(p=>p.subtract&&p.cutFor===0));
const grips=mobileFrame.slice(-2);
assert(grips[0].at[0]<0&&grips[0].at[0]===-grips[1].at[0]);
// The same predicted primitive takes different proportions along its
// mounting normal depending on the part description.
const fit=await generate([['base','panel','antenna','button'],['box','cone','cone','box'],'gray',['front','right','left']]);
assert(fit[1].size[0]>.75*fit[0].size[0]&&fit[1].size[2]<.25*fit[0].size[2]);
assert(fit[2].at[1]>fit[0].at[1]&&fit[2].size[1]>4*fit[2].size[0]);
assert(fit[3].at[0]<0&&fit[3].size[1]<fit[1].size[1]);
const mounting=await generate([['case','flat plate','cover','base'],['box','wedge','box','box'],'teal',['right','front','sides']]);
assert(mounting[1].at[0]>0&&mounting[1].size[0]<mounting[1].size[2]);
assert(mounting[2].at[1]>mounting[0].at[1]&&mounting[3].at[1]<mounting[0].at[1]);
// Features can appear in definitions or in a single inventory reply. Repeating
// one prediction should not increase confidence or create duplicate banks.
assert.deepEqual(rankCues('vents',weights),rankCues('vents; vents; vents',weights));
const same=words=>[words,...data.slice(1)];
const repeatedFaces=await generate([['hub','wing','guard','bracket'],['box','box','box','box'],'gray',['sides','sides','sides']]);
assert.equal(repeatedFaces.length,5);
assert.equal(new Set(repeatedFaces.map(p=>p.at.join(','))).size,repeatedFaces.length);
const receiver=await generate(same(['case','amplifier','antenna','control']));
assert(receiver.some(p=>p.shape==='ovalRim')&&receiver.some(p=>p.shape==='capsule'));
const vents=await generate(same(['housing','grille','panel','door']));
assert(vents.length>=7&&vents[1].at[2]>vents[0].at[2]);
const vented=await generate(same(Array(4).fill('ventilation slots')));
assert.equal(vented.filter(p=>p.shape==='slottedPlate').length,1);
const display=await generate(same(['shell','digital display','buttons','slots']));
assert(display.some(p=>p.shape==='slottedPlate'));
assert.equal(display.length,15);
assert.equal(display[0].color,'#b53028');
assert(display.slice(-12).every(p=>p.at[1]+p.size[1]<display[2].at[1]-display[2].size[1]));
const pleats=await generate(same(['shell','bellows','keys','end frame']));
assert(pleats.length>12&&pleats.length<=24);
const strings=await generate(same(['body','long neck','strings','bridge']));
const coveredStrings=await generate(same(['body','keyboard','tuned strings','hammers']));
assert(strings.some(p=>p.at[1]>1));
assert(!coveredStrings.some(p=>p.at[1]>1));
assert(coveredStrings.filter(p=>p.color==='#eee3c4').length>=7);
const wireForm=await generate(same(['bent wire','spring','loop','end']));
assert(wireForm.every(p=>p.shape==='capsule'));
assert(wireForm.length<=24);
const explicitBars=await generate(same(['frame','strings','frets','fingerboard']),
  {definition:'parallel bars of different lengths'});
assert.equal(explicitBars.length,10);
assert(explicitBars[2].size[2]>explicitBars.at(-1).size[2]);
const face=await generate(same(['dial','hour hand','minute hand','pointer']));
assert.equal(face.filter(p=>p.shape==='box').length,12);
const rotor=await generate(same(['platform','rotating disc','pivot','lever']));
assert(rotor.some(p=>p.shape==='capsule'));
const tubeBank=await generate(same(['straight tube','flared bell','mouthpiece','finger holes']));
assert.equal(tubeBank.filter(p=>p.bore==='through').length,3);
const fitted=await generate(['cylindrical','hollow','balanced','gray',['level grip']],
  {definition:'a deep vessel with a spout, a handle and a lid'});
assert(fitted.some(p=>p.shape==='ovalRim')&&fitted.some(p=>p.bore==='tip'));
const closed=await generate(['cylindrical','hollow','balanced','gray',['level grip']],
  {definition:'a deep vessel with a handle and a lid'});
assert(!closed.some(p=>p.bore==='tip')&&closed.some(p=>p.shape==='ovalRim'));
// Use the same invented noun and vary only the physical constraints. Probe the
// interior and the actual through-holes, rather than just checking shape names.
const shell=await generate(['cupped','hollow','wide','silver',[]],{definition:'a rounded bowl'});
const perforated=await generate(['cupped','perforated','wide','silver',['two side loops']],
  {definition:'a perforated bowl with handles'});
assert.equal(shell.length,1);
assert.equal(perforated.filter(p=>p.shape==='ovalRim').length,2);
const solidField=compileFabricationRecipe({parts:shell}).sdf;
const openField=compileFabricationRecipe({parts:perforated}).sdf;
const [radius,height]=shell[0].size;
const fraction=2/4.8;
const y=height*(2*fraction-1);
const wallX=radius*Math.sqrt(1-(1-fraction)**2);
assert(solidField(0,y,0)>0&&solidField(wallX,y,0)<0);
assert(openField(wallX,y,0)>0&&openField(0,-height+.015,0)<0);
const wire=await generate(['oval','wire loops','tall','gray',['grip underneath']],{definition:'a coil of wires'});
const wireField=compileFabricationRecipe({parts:wire}).sdf;
assert(wireField(0,0,0)>0&&wireField(wire[0].size[0]*.8,0,0)<0);
assert(wireField(0,-wire[0].size[1],0)<0);
await assert.rejects(generate(['cupped','hollow','wide','silver',['invalid']],{definition:'a rounded bowl'}));
const passage=await generate(['flared','through','balanced','red',['outlet tube']],
  {definition:'a conical shape with a narrower opening at one of its two ends'});
const passageField=compileFabricationRecipe({parts:passage}).sdf;
for(let height=-1; height<.4; height+=.02)assert(passageField(0,height,0)>0,'the bore stays clear through the joint');
const compound=createPropNounDescriber({zorbring:['a thin ring'],ring:['a solid disk']});
assert.equal(compound('zorb ring'),'a thin ring');
// The same head accepts different grips and cuts, including a clear opening at its center.
const implement={definition:'a flat utensil with perforations'};
const holes=await generate(['metal plate','plate','above','holes','gray'],implement);
const slots=await generate(['metal plate','plate','loop','slots','gray'],implement);
assert.equal(holes[0].shape,'perforatedPlate');
assert.equal(slots[1].shape,'ovalRim');
assert(holes[1].at[1]>holes[0].size[1]);
const holesField=compileFabricationRecipe({parts:holes}).sdf;
const slotsField=compileFabricationRecipe({parts:slots}).sdf;
assert(holesField(0,0,0)>0&&holesField(.068,.068,0)<0);
assert(slotsField(0,.068,0)>0&&holesField(0,.068,0)<0);
const redirected=createPropNounDescriber({zorb:['a greeble that runs for one minute'],greeble:['two chambers joined by a narrow passage']});
assert(redirected('zorb').includes('narrow passage'));
const subclass=createPropNounDescriber({zorb:['a deep greeble with a handle for heating liquids'],greeble:['a wide vessel']});
const deep=await generate(['cylindrical','hollow','balanced','gray',['level grip']],{definition:subclass('zorb')});
assert.equal(deep[0].shape,'openShell');
assert(deep[1].at[0]>deep[0].size[0]);
const bundle=await generate(['fibers','taper','above','bristles','gray'],{definition:'a bundle of fibers tied to a long handle'});
assert(bundle[0].at[0]<0&&bundle[10].at[0]>0&&bundle.at(-1).at[1]>0);
await assert.rejects(generate(['metal plate','plate','above','glass','gray'],implement));
const tube=await generate(['tubular','drum','none','glass','gray'],{definition:'a viewing tube'});
const parallel=await generate(['tubular','drum','none','glass','gray'],{definition:'two parallel tubes side by side'});
assert.equal(parallel.length,2*tube.length+1);
assert(parallel[0].at[0]<0&&parallel[1].at[0]>0);
const digits=await generate(['hinge','shaft','loop','point','wood'],{definition:'two hinged arms for taking hold of objects'});
assert.equal(digits.filter(p=>p.shape==='ovalRim').length,2);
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
const standard=await generate(rest,{definition:'a seat on legs'});
const low=await generate(rest,{definition:'a low seat on legs'});
assert.equal(standard.length,6);
assert.equal(low.length,5);
assert(standard.find(p=>p.at[1]>standard[0].at[1]).at[2]<-standard[0].size[2]*.6);
assert(low.at(-1).size[1]<standard.at(-1).size[1]*.75);
const wide=predictPart('seat',['wide'],null);
const narrow=predictPart('seat',['narrow'],null);
assert(wide.size[0]>narrow.size[0]*1.5);
const tall=predictPart('legs',['metal','tall'],wide.size);
assert.equal(tall.material,'silver');
assert.equal(tall.face,'feet-4');
assert.equal(predictPart('zorb',[],null),null);
assert.equal(spatialLayout(data,'an unknown shape'),null);
const faceA=predictPart('panel',[],[23,12,10]);
const faceB=predictPart('panel',[],[12,23,10]);
assert(faceA.size[0]>faceB.size[0]&&faceA.size[1]<faceB.size[1]);
const paired=await generate(same(['earpieces','housing','headband','battery']),
  {definition:'an acoustic transducer held over the ear'});
assert.equal(paired[0].shape,'arch');
assert(paired.some(p=>p.subtract));
const bank=await generate(same(Array(4).fill('hooks')),{definition:'a beam with hooks'});
assert.equal(bank.length,5);
assert.equal(new Set(bank.slice(1).map(p=>p.at[0])).size,4);
const carried=await generate(same(['handle','base','lid','wheel']),{definition:'cases for carrying things'});
assert.equal(carried[0].shape,'box');
assert(carried.some(p=>p.shape==='arch'));
assert(carried.some(p=>p.subtract&&carried[p.cutFor].shape==='arch'));
const repeatedBlade=await generate(same(Array(4).fill('blade')),{definition:'an appliance with rotating blades'});
assert(repeatedBlade.filter(p=>p.shape==='blade').length>=2);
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
