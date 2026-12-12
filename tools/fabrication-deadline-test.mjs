import assert from 'node:assert/strict';
import {createServer} from 'node:http';
import {once} from 'node:events';
import {mkdtemp,realpath,rm} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import {dirname,join} from 'node:path';
import {setTimeout as wait} from 'node:timers/promises';
import {createFabricationServer} from './fabrication-server.mjs';
import {assembleFabricationComponents} from './fabrication-components.mjs';
import {readFabricationLayout} from './fabrication-layout.mjs';
import {compileFabricationRecipe,fabricationBendAnchors,fabricationPartDistance} from './fabrication-recipe.mjs';

const modelCalls=[];
const reply='Features: open container, supports\nbowl cylinder red 20 10 20 base\n'+
  'opening cylinder black 15 8 15 cut-top bowl\nlegs cylinder silver 3 8 3 feet-2 bowl';
const bowlPrompt='A red dish with an open bowl and five silver legs';
const model=createServer(async (request,response)=>{
  const send=data=>{
    response.writeHead(200,{'Content-Type':'application/json'});
    response.end(JSON.stringify(data));
  };
  if(request.url==='/api/tags'){
    send({models:[{name:'fixture',size:900_000_000}]});
    return;
  }
  const chunks=[];
  for await(const chunk of request)chunks.push(chunk);
  const {messages}=JSON.parse(Buffer.concat(chunks));
  const prompt=messages.at(-1).content.toLowerCase();
  modelCalls.push(prompt);
  const streamed=prompt.startsWith('mailbox');
  const duration=prompt.startsWith('unfamiliarshape')?10_000:prompt.startsWith('red mailbox')?5600:750;
  // Send headers first to catch a timeout while the model response body is pending.
  response.writeHead(200,{'Content-Type':streamed?'application/x-ndjson':'application/json'});
  response.flushHeaders();
  const timer=setTimeout(()=>{
    if(streamed){
      // A complete feature line is enough, even if the model leaves its layout stream open.
      response.write(JSON.stringify({message:{content:'Features: box, front door, support post\nbody'}})+'\n');
    }else response.end(JSON.stringify({message:{content:reply}}));
  },duration);
  response.once('close',()=>clearTimeout(timer));
});
model.listen(0,'127.0.0.1');
await once(model,'listening');
const cacheRoot=await realpath(tmpdir());
const cache=await mkdtemp(join(cacheRoot,'emberdeep-deadline-'));
const {origin,close}=await createFabricationServer({
  port:0,cache,plannerOptions:{endpoint:'http://127.0.0.1:'+model.address().port,model:'fixture'},
});

async function submit(prompt){
  const start=performance.now();
  const api=origin+'/api/fabrication';
  const submitted=await fetch(api+'/jobs',{
    method:'POST',headers:{Origin:origin,'Content-Type':'application/json'},
    body:JSON.stringify({prompt,mode:'text'}),
  });
  assert.equal(submitted.status,202);
  let job=await submitted.json();
  while(job.state==='working'&&performance.now()-start<5000){
    await wait(90);
    job=await fetch(api+'/jobs/'+job.id).then(response=>response.json());
  }
  if(job.state==='ready'){
    const asset=await fetch(api+'/assets/'+job.asset);
    assert(asset.ok);
    assert((await asset.arrayBuffer()).byteLength>100);
  }
  const ms=Math.round(performance.now()-start);
  assert(ms<5000&&job.state!=='working',JSON.stringify({prompt,ms,job}));
  return {job,ms};
}

try{
  const wheeledBody=assembleFabricationComponents('solid body, enclosed cabin, four wheels');
  const wheeledTray=assembleFabricationComponents('open tray, four wheels, a push handle');
  assert.equal(wheeledBody.parts.filter(part=>part.color==='#22272a').length,4);
  assert(wheeledBody.parts.some(part=>part.color==='#344b61'));
  assert(!wheeledBody.parts.some(part=>part.subtract));
  assert(wheeledTray.parts.some(part=>part.subtract));
  const plan=readFabricationLayout(reply,bowlPrompt);
  const [body,,...supports]=plan.parts;
  const touchesBody=fabricationPartDistance(body);
  assert.equal(supports.length,5);
  for(const leg of supports){
    const [x,,z]=leg.at;
    assert(touchesBody(x,.012,z)<0&&fabricationPartDistance(leg)(x,.012,z)<0,'each support joins the bowl');
  }
  const {sdf}=compileFabricationRecipe(plan);
  assert(sdf(0,.49,0)>0&&sdf(0,.34,0)>0,'the top opening reaches into the bowl');
  assert(sdf(0,.08,0)<0&&sdf(.48,.4,0)<0,'the cavity preserves a floor and walls');

  const curvedRows='base cylinder black 14 3 14 base\narm bend-left teal 9 23 2 above base\ncap dome cream 10 5 10 tip arm';
  const left=readFabricationLayout(curvedRows,'A round base with an arm that bends left');
  const right=readFabricationLayout(curvedRows,'A round base with an arm that bends right');
  const curveTip=fabricationBendAnchors(left.parts[1]);
  const mirroredTip=fabricationBendAnchors(right.parts[1]);
  assert(curveTip.tip[0]<-.3&&mirroredTip.tip[0]>.3);
  assert.equal(left.parts[2].at[0],curveTip.tip[0],'the cap attaches to the curved part’s tip');
  assert.equal(right.parts[2].at[0],mirroredTip.tip[0]);
  assert(fabricationPartDistance(left.parts[0])(...curveTip.start)<0,'the curve starts inside its mounting face');
  const angled=readFabricationLayout('shaft cylinder silver 4 26 4 base','A shaft with two short right-angle ends');
  const [topEnd,bottomEnd]=angled.parts.slice(1).map(fabricationBendAnchors);
  assert(angled.parts.length===3&&topEnd.tip[0]>0&&bottomEnd.tip[0]<0);
  for(const end of [topEnd,bottomEnd])assert(Math.abs(end.tip[1]-end.previous[1])<1e-8,'the tip turns at a right angle');
  const combinedRows=JSON.stringify([
    ['cylinder','black',14,3,14],['bend-left','teal',9,20,2],['frustum','cream',12,6,12],
  ]);
  const composed=readFabricationLayout(combinedRows,'A round base with three silver feet, an arm that bends left, and a tapered cover open underneath',{combined:true});
  assert.equal(composed.parts[0].bore,undefined,'the foundation stays solid');
  assert.equal(composed.parts[1].shape,'bend-left');
  assert.equal(composed.parts[2].bore,'start','only the named cover gets the opening');
  assert.equal(composed.parts.filter(part=>part.color==='#a0a7ad').length,3);
  const tree='post box black 5 16 5 base\nbeam box blue 15 3 4 above post\ncap sphere red 4 4 4 front beam';
  const attached=readFabricationLayout(tree,'',{graph:true}).parts;
  const alternate=readFabricationLayout(tree.replace('front beam','front post'),'',{graph:true}).parts;
  assert.equal(attached[2].at[1],attached[1].at[1]);
  assert.equal(alternate[2].at[1],alternate[0].at[1]);
  assert.throws(()=>readFabricationLayout(tree.replace('front beam','front missing'),'',{graph:true}),/attachment reference/);
  const sized=readFabricationLayout('plate box blue 18 20 4 base\ndeck box wood r10 r1 12 front plate @y-7','',{graph:true}).parts;
  assert.equal(sized[1].size[0],sized[0].size[0],'relative width tracks the mounting part');
  assert.equal(sized[1].size[1],sized[0].size[1]*.1);
  assert(sized[1].at[1]<sized[0].at[1]-sized[0].size[1]*.68,'the joint is below the center');
  assert(sized[1].at[2]>sized[0].at[2],'a tangential offset does not move the part off the face');
  assert.throws(()=>readFabricationLayout('plate box blue r10 20 4 base','',{graph:true}),/dimensions/);
  const shorthand=readFabricationLayout('box blue 18 20 4 base\nblock wood r10 r1 12 front box','',{graph:true}).parts;
  assert.equal(shorthand[1].shape,'box');
  assert.equal(shorthand[1].size[0],shorthand[0].size[0]);
  const hull=readFabricationLayout('body section blue 10 8 28 base ~225/999/436','',{graph:true});
  const {sdf:profileField}=compileFabricationRecipe(hull);
  const [profileBody]=hull.parts;
  const y=profileBody.at[1];
  assert.equal(profileBody.sections.length,3);
  assert(profileField(.14,y,0)<0&&profileField(.14,y,-.6)>0,'the middle is wider than the rear');
  assert(profileField(0,y+.12,0)<0&&profileField(0,y+.12,.6)>0,'height follows the profile');
  assert(profileField(0,y,.75)>0,'the profile closes at the ends');
  const panel={shape:'box',at:[0,.4,0],size:[.3,.4,.15],color:'#22898e'};
  const bare=compileFabricationRecipe({parts:[panel]});
  const marked=compileFabricationRecipe({parts:[{...panel,patches:[
    {kind:'window',face:'front',at:[0,.5],size:[.45,.25]},
    {kind:'seam',face:'front',at:[0,-.5],size:[.45,.24]},
  ]}]});
  assert.notDeepEqual(marked.color(0,.6,.15),bare.color(0,.6,.15),'the front window tints the body');
  assert.deepEqual(marked.color(0,.6,-.15),bare.color(0,.6,-.15),'the window does not wrap to the rear');
  assert.notDeepEqual(marked.color(.135,.2,.15),bare.color(.135,.2,.15),'only the seam outline is colored');
  assert.deepEqual(marked.color(0,.2,.15),bare.color(0,.2,.15));
  assert.equal(marked.sdf(.135,.2,.15),bare.sdf(.135,.2,.15),'a patch does not change the body mesh');
  const recessedPanel={...panel,patches:[
    {kind:'window',face:'front',at:[0,.5],size:[.45,.25],depth:1.18},
    {kind:'seam',face:'front',at:[0,-.5],size:[.45,.24],depth:1.05},
  ]};
  const recessed=compileFabricationRecipe({parts:[recessedPanel]});
  assert(recessed.sdf(0,.6,.145)>0&&recessed.sdf(0,.6,.11)<0,'the window has a recessed floor');
  assert(recessed.sdf(.135,.2,.146)>0&&recessed.sdf(0,.2,.146)<0,'the seam carves the outline alone');
  assert(recessed.appearance(0,.6,.136).gloss>200&&recessed.appearance(0,.6,-.15).gloss===0);
  const encodedRim=recessed.appearance(.135,.6,.15).outline;
  const encodedSeam=recessed.appearance(.135,.2,.145).outline;
  assert(Math.abs(encodedRim[0]-127.5)<2&&encodedRim[2]===255,'the window edge is encoded at the projected face');
  assert(Math.abs(encodedSeam[1]-127.5)<2&&encodedSeam[3]===255,'the seam has its own signed edge');
  assert.deepEqual(recessed.appearance(.135,.6,-.15).outline,[255,255,0,0],'opposite faces have no outline coverage');
  const thin=compileFabricationRecipe({parts:[recessedPanel,
    {...panel,at:[0,.4,-.018],size:[.26,.36,.145],subtract:true},
  ]});
  assert(thin.sdf(0,.6,.145)<0,'a recess leaves a thin wall intact');
  const slot=readFabricationLayout('case box gray 24 12 10 base\npull box black r5 r3 r3 recess-front case @y4','',{graph:true});
  const slotField=compileFabricationRecipe(slot).sdf;
  assert.equal(slot.parts[1].cutFor,0,'the cutout targets its mounting part');
  assert(slot.parts[1].at[1]>slot.parts[0].at[1]);
  assert(slotField(0,.42,.24)>0&&slotField(0,.42,0)<0&&slotField(0,.42,-.23)<0,
    'a recessed pull opens at the face and preserves solid backing');
  const handhold=readFabricationLayout('seat box blue 24 4 20 base\nslot box black r5 r4 r3 through-top seat','',{graph:true});
  const holeField=compileFabricationRecipe(handhold).sdf;
  assert([.025,.10,.175].every(y=>holeField(0,y,0)>0&&holeField(.44,y,0)<0),'the handhold goes through and leaves side rails');
  const covered=compileFabricationRecipe({parts:[...handhold.parts,{shape:'box',at:[0,.1,0],size:[.1,.2,.1],color:'#ffffff'}]});
  assert(covered.sdf(0,.1,0)<0,'the handhold does not cut another part in the same space');
  const wheeled=readFabricationLayout('body section red 12 7 26 base ~658/997/647\nwheels cylinder black 3 7 7 axles body\nclearance cylinder black 1 2 1 arch-axles wheels','',{graph:true});
  const tires=wheeled.parts.slice(1,9).filter((_,index)=>index%2===0);
  const arches=wheeled.parts.filter(part=>part.subtract);
  const mounted=compileFabricationRecipe(wheeled).sdf;
  assert.equal(arches.length,4);
  assert(arches.every((arch,index)=>arch.cutFor===0&&arch.at[1]===tires[index].at[1]&&
    arch.at[2]===tires[index].at[2]&&arch.size[0]>tires[index].size[0]&&mounted(...tires[index].at)<0),
    'each arch follows its tire and leaves the mounted tire intact');
  const cold=await submit('Mailbox');
  assert.equal(cold.job.state,'ready');
  assert(cold.ms<5000,'the normally delayed mailbox still meets the usual target');
  assert.equal(cold.job.detail.parts,5);
  assert.equal(modelCalls.length,1);
  const repeat=await submit('mailbox');
  assert.equal(repeat.job.asset,cold.job.asset);
  assert.equal(modelCalls.length,1);
  assert(repeat.ms<cold.ms);

  const slow=await submit('Red mailbox');
  assert.equal(slow.job.state,'failed');
  assert.match(slow.job.error,/ran out of planning time/);

  const stalled=await submit('unfamiliarshape');
  assert.equal(stalled.job.state,'failed');
  assert.match(stalled.job.error,/ran out of planning time/);
  assert.equal(modelCalls.length,3,'a timeout must not trigger a new model call');

  const exact=await submit(bowlPrompt);
  assert.equal(exact.job.state,'ready');
  assert.equal(exact.job.detail.parts,7,'the requested count wins over the model’s two supports');
  assert.equal(modelCalls.length,4,'all operations use the single model response');
  console.log({mailboxMs:cold.ms,cachedMailboxMs:repeat.ms,slowModelMs:slow.ms,stalledModelMs:stalled.ms,
    exactCountMs:exact.ms});
}finally{
  await close();
  model.closeAllConnections();
  await new Promise(resolve=>model.close(resolve));
  const checked=await realpath(cache);
  if(dirname(checked)===cacheRoot)await rm(checked,{recursive:true,force:true});
}
