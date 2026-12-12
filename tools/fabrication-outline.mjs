import {fabricationColors} from './fabrication-layout.mjs';
import {validateFabricationRecipe} from './fabrication-recipe.mjs';
import {shaft} from './fabrication-components.mjs';
import {repeatAlong} from './fabrication-patterns.mjs';

const choice=values=>({type:'string',enum:values});
const forms=['disk','oval','paddle','block','drum','sphere','taper','ring','shaft','plate','waist','crossbar'];
const joints=['below','above','side','foot','both ends','none','knob','loop'];
const finishes=['plain','holes','slots','glass','teeth','bristles','bands','point','opening'];
const colors=Object.keys(fabricationColors);

export function outlineRequest(label,definition){
  // A word's function constrains the contact face independently of the grip.
  // Keep the established vessel, fabric, vehicle and furniture solvers for those assemblies.
  const clue=(label+' '+definition).toLowerCase();
  const bundle=/\bbundle of (?:straws?|twigs?|fibers?|hairs?|sticks?|threads?)\b/.test(clue);
  const transverse=/\b(?:at right angles|perpendicular|crosswise)\b/.test(clue);
  if(/\blong[- ]handle\b/.test(clue)&&/\b(?:head|crossbar)\b/.test(clue)&&!/\b(?:teeth|tines|prongs)\b/.test(clue))return null;
  if(/\b(?:coil|scoop|wire|bristles|drain|strainer|wheels|bowl|rolled|roller|a handle at each end|drumhead|keyboard|resonators|shelves|seat|tabletop|spout|drawer|stirring|drinking|vessel|blade of a fan)\b/.test(clue))return null;
  const optics=/\b(?:single (?:convex |concave )?lens|reflecting surface|reflects? (?:an )?image|reflects? light|polished surface|reflector|reflective surface)\b/.test(clue);
  const pinch=/\b(?:narrow passage|narrow waist|joined at (?:their )?narrow ends|constricted middle)\b/.test(clue);
  const pressing=/\b(?:impressing|imprinting|pressing down|press(?:ed)? against|flattening|pounding)\b/.test(clue);
  const flat=/\b(?:(?:flat|flexible|thin|broad|flattened) (?:(?:steel|metal|wooden) )?blade|paddle|scraping|spreading|turning over|flat piece|flat surface|wide flat|peeling|shaving)\b/.test(clue);
  const slot=/\b(?:slit|peeling|shaving|slotted|narrow cut|slits)\b/.test(clue);
  const rim=/\b(?:receptacle|tray|open on one side|shallow pan)\b/.test(clue);
  const pierced=/\b(?:perforations|perforated surface|punched holes|drainage slots|slotted blade)\b/.test(clue);
  const teeth=/\b(?:teeth|tines|prongs|toothed)\b/.test(clue);
  const impact=/\b(?:heavy head|striking|drive stakes|strikes|to hit|heavy rigid head|percussion)\b/.test(clue);
  const paired=/\b(?:at (?:each|both) ends?|joined by a bar|either end|connected by a bar|at its ends|on (?:each|both) ends?)\b/.test(clue);
  const pointed=/\b(?:pointed|sharp point|tapering point|sharp tip)\b/.test(clue);
  const handle=/\b(?:hand|handled|handle|handheld|hand-held|grip|implement|utensil|tools?|held in)\b/.test(clue);
  const rod=/\b(?:shaft|slender|thin rod|metal rod|narrow strip|thin stick|straight bar|long pole|long stick|short bar)\b/.test(clue);
  const loop=/\b(?:ring-shaped|circular band|hoop|closed loop|oval ring|metal ring|links of chain)\b/.test(clue);
  const globe=/\b(?:globular|ball-shaped|spherical|hollow ball|egg-shaped|round head|hollow gourd|rounded head|round body)\b/.test(clue);
  const tube=/\b(?:hollow tube|cylindrical case|wind instrument|tubular|short tube|hollow cylinder)\b/.test(clue);
  const narrow=/\b(?:opening|prying|removing caps|hooked end)\b/.test(clue);
  const forked=/\b(?:two hinged|pivoted together|hinged together|two arms|two blades|taking hold of|squeezing|pinching|gripping|compound lever)\b/.test(clue);
  const flared=/\b(?:suction|flaring|bell-shaped|flared end)\b/.test(clue);
  const rolling=/\b(?:rolling blade|cutting wheel|used to cut|rotating disk)\b/.test(clue);
  const radial=/\b(?:current of air|radiating|spread out like|folding leaves)\b/.test(clue);
  const parallel=/\b(?:both eyes|two parallel tubes|side by side)\b/.test(clue)&&/\b(?:optical|magnif\w*|tubes)\b/.test(clue);
  const axial=parallel||/\b(?:optical tube|tube with a lens|outward facing|viewing tube)\b/.test(clue);
  if(!(bundle||optics||pinch||pressing||flat||pierced||teeth||impact||paired||pointed||handle||rod||loop||globe||tube||forked||flared||rolling||axial||slot||rim))return null;
  if(!pinch&&/\b(?:container|socket|brass instrument|canopy|crank|bent|two lenses|pair of lenses|sides of the head)\b/.test(clue))return null;
  let heads=forms,grips=joints,surfaces=finishes;
  if(bundle)heads=['taper','paddle'];
  else if(axial)heads=['drum','shaft'];
  else if(forked)heads=['shaft','paddle'];
  else if(flared)heads=['taper','drum'];
  else if(radial||rolling)heads=['disk','oval'];
  else if(optics)heads=['disk','oval'];
  else if(pinch)heads=['waist'];
  else if(pressing)heads=['plate','disk'];
  else if(pierced||flat||teeth||slot||rim)heads=['paddle','plate'];
  else if(globe)heads=['sphere','oval'];
  else if(loop)heads=['ring'];
  else if(tube)heads=['drum','shaft'];
  else if(paired&&pointed)heads=['crossbar'];
  else if(impact)heads=['crossbar','drum'];
  else if(rod||pointed||paired)heads=['shaft'];
  else if(narrow)heads=['ring','block'];
  if(bundle||transverse&&flat)grips=['above'];
  else if(parallel)grips=['none'];
  else if(forked)grips=['hinged','loop'];
  else if((teeth&&handle)||(paired&&pointed)||(globe&&impact))grips=['below'];
  else if(rim||slot)grips=['above','below'];
  else if(flared)grips=['above'];
  else if(radial||rolling)grips=['below','side'];
  else if(paired)grips=['both ends'];
  else if(pressing)grips=['knob','above'];
  else if(pinch)grips=['none'];
  else if(pierced)grips=['loop','above'];
  else if(teeth)grips=['below','none'];
  else if(flat)grips=['below','above'];
  else if(optics||impact||narrow)grips=['below','side'];
  else if(handle)grips=['below','above','side','knob'];
  else if(globe||loop||tube)grips=['none','below','foot'];
  if(bundle)surfaces=['bristles'];
  else if(axial)surfaces=['glass','opening'];
  else if(forked)surfaces=['point','teeth'];
  else if(flared)surfaces=['plain','bands'];
  else if(radial)surfaces=['ribs'];
  else if(rolling)surfaces=['hub','plain'];
  else if(optics)surfaces=['glass'];
  else if(slot)surfaces=['slots'];
  else if(rim)surfaces=['raised edge'];
  else if(pierced)surfaces=['holes','slots'];
  else if(teeth)surfaces=['teeth'];
  else if(pointed)surfaces=['point'];
  else if(narrow)surfaces=['opening'];
  else if(pressing||flat||impact||pinch||paired||globe||loop||tube)surfaces=['plain','bands'];
  else if(handle)surfaces=['plain','bands'];
  const options=[heads,grips,surfaces,colors];
  const format={type:'array',minItems:5,maxItems:5,prefixItems:[{type:'string'},...options.map(choice)]};
  const system=[
    'Give a concise visual description of the physical object in 12 words. Describe shape, material and parts only.',
    'Answer with a compact JSON array. First your description, then the main shape, location of handle, main surface detail and color. The last four fields use these choices in order:',
    ...options.map(values=>values.join(' | ')),
  ].join('\n');
  return {system,format,clue,parallel,forked,flared,axial,bundle,transverse};
}

export function outlinePlan(rows,request,label){
  const values=JSON.parse(rows);
  if(!Array.isArray(values)||values.length!==5||typeof values[0]!=='string'||
    !values.slice(1).every((v,i)=>request.format.prefixItems[i+1].enum.includes(v))){
    throw new Error('The model returned an invalid outline.');
  }
  const [description,form,joint,finish,paint]=values;
  const evidence=(request.clue+' '+description).toLowerCase();
  const explicit=label.toLowerCase().split(/\W+/).find(word=>Object.hasOwn(fabricationColors,word));
  const material=/\b(?:steel|metal|iron|aluminum|silver)\b/.test(evidence)?'silver':
    /\b(?:wooden|wood)\b/.test(evidence)?'wood':paint;
  const main=fabricationColors[explicit??material];
  const trim=main===fabricationColors.black?'#996842':'#303942';
  const parts=[];
  const add=(shape,at,size,color=main,extra={})=>parts.push({shape,at,size,color,...extra});
  const rod=(a,b,r,c)=>shaft(add,a,b,r,c);
  const pressing=joint==='above'||joint==='knob';
  const flat=['holes','slots','teeth','bristles','raised edge'].includes(finish)||
    form==='paddle'||(form==='plate'&&!/\b(?:imprinting|pressing|pounding|flattening|impressing)\b/.test(evidence));
  const horizontal=joint==='both ends';
  const dimensions={
    disk:[.41,.41,.045],oval:[.34,.46,.055],paddle:[.26,.37,.045],plate:[.34,.46,.045],
    block:[.34,.24,.19],drum:[.32,.29,.32],sphere:[.34,.34,.34],ring:[.27,.30,.045],
    shaft:horizontal?[.55,.06,.06]:[.065,.48,.065],taper:[.32,.45,.32],waist:[.37,.56,.37],crossbar:[.51,.205,.205],
  };
  let [w,h,d]=dimensions[form];
  if(pressing&&!flat&&['plate','disk','block'].includes(form))[w,h,d]=[.44,.09,.31];
  if(form==='crossbar'&&finish==='point')h=.085;
  const center=[0,0,0],across={rotate:[0,0,90]};
  if(request.bundle){
    const fan=form==='paddle'?.36:.24;
    for(let i=-5;i<=5;i++){
      rod([i*.016,h,0],[fan*i/5,-h,0],.042,explicit?main:i%2?'#c28d48':'#e4b960');
    }
    add('cylinder',[0,h-.05,0],[.139,.059,.139],trim);
  }else if(request.axial){
    const length=form==='shaft'?.55:.41;
    const axial={rotate:[90,0,0],bore:'through'};
    add('frustum',center,[.145,length,.228],main,axial);
    add('cylinder',[0,0,length],[.237,.055,.237],trim,axial);
    if(finish==='glass')add('ellipsoid',[0,0,length+.055],[.199,.199,.03],'#6595b1');
    add('cylinder',[0,0,-length],[.143,.09,.143],trim,axial);
    if(request.parallel){
      const unit=parts.splice(0);
      for(const part of unit)parts.push(...repeatAlong(part,{axis:0,count:2,span:.52}));
      add('box',center,[.18,.078,.165],trim);
    }
  }else if(request.forked){
    const spread=form==='paddle'?.245:.16;
    for(const side of [-1,1]){
      const tip=[side*spread,-.58,0];
      rod([-side*.14,.43,0],tip,.043,main);
      if(finish==='point')rod(tip,[side*spread*.48,-.68,0],.048,trim);
      else for(const y of [-.48,-.56,-.64])rod([side*spread,y,0],[side*spread*.36,y,0],.036,trim);
      if(joint==='loop')add('ovalRim',[-side*.16,.56,0],[.118,.174,.038],trim);
      else rod([-side*.07,.22,0],[-side*.16,.51,0],.062,trim);
    }
    add('ellipsoid',[0,-.03,0],[.075,.075,.067],trim);
  }else if(request.flared){
    h=.22;
    add('frustum',center,[w,h,form==='taper'?w*.36:w*.7],main,{bore:'start'});
    add('torus',[0,-h,0],[w,.038,w],main);
  }else if(form==='waist'){
    for(const side of [-1,1]){
      const transparent=/\b(?:transparent|glass|clear)\b/.test(evidence);
      add('frustum',[0,side*h/2,0],side>0?[.047,h/2,w]:[w,h/2,.047],transparent?'#93b9c3':main);
      add('cylinder',[0,side*h,0],[w+.06,.05,w+.06],trim);
    }
    for(const x of [-w,w])rod([x,-h,0],[x,h,0],.029,main);
  }else if(finish==='ribs'){
    for(let i=-6;i<=6;i++){
      const angle=i*.205;
      add('box',[.43*Math.sin(angle),.43*Math.cos(angle),0],[.083,.435,.035],i%2?main:trim,{rotate:[0,0,-angle*180/Math.PI]});
    }
    h=0;
  }else if(finish==='glass'||form==='ring'||finish==='opening'){
    add('ovalRim',center,[w,h,.046],trim);
    if(finish==='glass')add('ellipsoid',center,[w,h,.036],'#85c8db');
  }else if(flat){
    if(finish==='teeth'){w=.51;h=.09;d=.042}
    if(finish==='raised edge'){w=.45;h=.31;d=.035}
    const plate=finish==='holes'?'perforatedPlate':finish==='slots'?'slottedPlate':'box';
    add(plate,center,[w,h,d],finish==='holes'||finish==='slots'?fabricationColors[explicit??'silver']:main);
    if(finish==='bristles')add('tufts',[0,0,d+.11],[w*.94,h*.92,.14],trim);
    if(finish==='raised edge'){
      for(const side of [-1,1])add('box',[side*(w-.025),0,.056],[.027,h,.085]);
      add('box',[0,pressing?h-.025:.025-h,.056],[w,.027,.085]);
    }
    if(finish==='teeth'){
      const tooth={shape:'capsule',at:[0,h+.15,0],size:[.026,.16,.026],color:main};
      parts.push(...repeatAlong(tooth,{axis:0,count:12,span:1.84*w}));
    }
  }else if(form==='crossbar'||horizontal){
    add('cylinder',center,[h,w,h],main,across);
  }else if(form==='disk'){
    add('cylinder',center,pressing?[w,h,w]:[w,d,w],main,pressing?{}:{rotate:[90,0,0]});
  }else{
    const shape={oval:'ellipsoid',drum:'cylinder',sphere:'ellipsoid',shaft:'cylinder',taper:'cone'}[form]??'box';
    const hollow=shape==='cylinder'&&/\b(?:hollow|tube|tubular)\b/.test(evidence);
    add(shape,center,[w,h,d],main,hollow?{bore:'through'}:{});
  }
  if(request.forked)return validateFabricationRecipe({parts});
  if(finish==='hub')add('cylinder',center,[.08,.09,.08],trim,{rotate:[90,0,0]});
  if(finish==='point'&&form==='crossbar'){
    for(const side of [-1,1])add('cone',[side*(w+.115),0,0],[h,.135,h],main,{rotate:[0,0,-90*side]});
  }else if(finish==='point')add('cone',[0,h+.14,0],[w,.15,d],'#b88a55');
  if(finish==='bands'&&!horizontal&&['shaft','drum'].includes(form)){
    for(const sign of [-1,1])add('torus',[0,sign*h*.76,0],[w,.029,w],trim);
  }
  if(joint==='knob'||pressing&&!flat&&h<=.1){
    if(form==='disk')add('cylinder',[0,-h-.018,0],[w*.94,.03,w*.94],trim);
    else add('box',[0,-h-.018,0],[w*.94,.03,d*.95],trim);
    add('frustum',[0,h+.185,0],[.165,.20,.085],main);
    add('ellipsoid',[0,h+.46,0],[.188,.155,.188],main);
  }else if(joint==='loop'){
    add('ovalRim',[0,h+.09,0],[w*.72,.176,.045],trim);
  }else if(joint==='foot'){
    rod([0,-h,0],[0,-h-.39,0],.065,trim);
    add('cylinder',[0,-h-.41,0],[.31,.045,.31],main);
  }else if(horizontal){
    for(const side of [-1,1])add('cylinder',[side*w,0,0],[.255,.125,.255],trim,across);
  }else if(joint!=='none'){
    const side=joint==='side'&&finish!=='ribs',up=joint==='above';
    const direction=request.transverse&&flat?[0,.24,-.97]:side?[1,0,0]:[0,up?1:-1,0];
    const reach=side?w:h;
    const point=t=>request.transverse&&flat?[0,h-.045+t*direction[1],t*direction[2]]:direction.map(v=>v*(reach+t));
    rod(point(-.035),point(.23),.055,main);
    const longGrip=/\b(?:long[- ]handled?|stick|pole|shaft)\b/.test(evidence);
    const shortGrip=/\bshort[- ]handled?\b/.test(evidence);
    rod(point(.205),point(shortGrip?.48:longGrip?1.25:.85),.083,trim);
  }
  return validateFabricationRecipe({parts});
}
