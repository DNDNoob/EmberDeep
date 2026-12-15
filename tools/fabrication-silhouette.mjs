import {fabricationColors} from './fabrication-layout.mjs';
import {shaft} from './fabrication-components.mjs';
import {fabricationPartHalfExtents,validateFabricationRecipe} from './fabrication-recipe.mjs';

const choice=(...values)=>({type:'string',enum:values});
const wallShapes={'wire loops':'ribCage',perforated:'perforatedShell',slotted:'slottedShell'};
const solidShapes={cupped:'openShell',flared:'frustum',oval:'ellipsoid',cylindrical:'cylinder',
  rectangular:'box',ring:'ovalRim',disk:'cylinder'};
const attachments={
  'long grip outward':['rod','long','rim edge'], 'grip underneath':['rod','long','bottom'],
  'level grip':['rod','long','rim side'],
  'grip above':['rod','tall','top'], 'two end grips':['rod','balanced','both sides'],
  'two side loops':['ring','wide','both sides'], 'side loop':['ring','wide','side'],
  'foot disk':['disk','flat','previous bottom'], 'narrow stem':['rod','balanced','bottom'],
  'top knob':['oval','balanced','top'], 'bottom knob':['oval','balanced','previous bottom'],
  'top plate':['disk','flat','previous top'], 'side plate':['rectangular','flat','side'],
  'thick ends':['cylindrical','balanced','both sides'], 'outlet tube':['cylindrical','long','bottom'],
  'offset grip':['rod','long','offset'],
  'cross grip':['rod','long','bottom'],
};
export function silhouetteFormat(label,definition){
  const clue=(definition+' '+label).toLowerCase();
  // These assemblies have their own relative placement rules in the inventory planner.
  if(/\b(?:scoop|storage space|drawers?|rectangular container|appliance|vehicles?|wheels|drumhead)\b/.test(definition))return null;
  const wired=/\b(?:coil of wires|wire loops|loops of wire|wire cage)\b/.test(clue);
  const pierced=/\b(?:strain(?:er|ing)|perforat\w*|drain(?:age)? holes)\b/.test(clue);
  const vessel=/\b(?:bowl|vessel|basin|cup|container|dishware|drinking glass)\b/.test(clue);
  // A modifier on the actual object is more specific than its parent class.
  const deep=vessel&&/\bdeep\b/.test(clue);
  const shallow=vessel&&!deep&&/\b(?:wide|low|flat|shallow)\b/.test(clue);
  const handheld=vessel&&/\b(?:cooking utensil|handle|handled|hand tool)\b/.test(clue);
  const rounded=/\b(?:bowl|hemispher\w*|rounded bottom|cupped|spoon-shaped)\b/.test(clue);
  const cylindrical=/\b(?:cylinder|cylindrical|roller|barrel)\b/.test(definition);
  const sockets=/\b(?:sockets?|receptacle)\b/.test(clue);
  const axis=/\b(?:roller|axle|rolling|revolving)\b/.test(definition);
  const paired=/\b(?:at (?:each|both) ends?|two handles|pair of handles)\b/.test(clue);
  const taper=/\b(?:conical|cone-shaped|tapering)\b/.test(clue);
  const slots=/\bslotted\b/.test(clue);
  const handle=/\blong[- ]handl(?:e|ed)\b/.test(clue);
  const stem=/\b(?:stem|pedestal|stemmed)\b/.test(clue)&&/\b(?:glass|cup|dish|vessel|container|bowl)\b/.test(clue);
  const through=taper&&/\b(?:two ends|both ends|narrow tube|narrower opening)\b/.test(clue);
  const tufts=/\b(?:bristles|tufts of (?:hair|fibers))\b/.test(clue);
  const crosswise=handle&&/\b(?:head|crossbar)\b/.test(clue)&&!vessel;
  // Leave multipart assemblies to the inventory planner when there is no
  // evidence for a revolved body, open surface, or handheld tool.
  if(!(wired||pierced||vessel||rounded||cylindrical||sockets||taper||slots||handle||stem||tufts))return null;
  const smallOpening=sockets||/\b(?:small|narrow) (?:cup|opening|recess)\b/.test(clue);
  const root=deep&&!rounded?choice('cylindrical'):shallow?choice('cylindrical','cupped'):tufts?choice('oval','rectangular'):crosswise?choice('cylindrical','rectangular'):
    wired?choice('oval'):taper?choice('flared'):rounded||stem?choice('cupped'):
    cylindrical||sockets?choice('cylindrical'):choice('cupped','cylindrical','flared');
  const wall=tufts?choice('bristles'):crosswise?choice('solid'):through?choice('through'):stem?choice('hollow'):
    wired?choice('wire loops'):slots?choice('slotted'):pierced?choice('perforated'):
    vessel||sockets?choice('hollow'):choice('solid','hollow');
  let aspect=choice('wide','balanced','tall','long');
  if(deep)aspect=choice('balanced','tall');
  else if(shallow)aspect=choice('flat','wide');
  else if(through||rounded&&!stem)aspect=choice('wide','balanced');
  else if(stem||smallOpening)aspect=choice('balanced','tall');
  else if(tufts||crosswise||wired)aspect=choice('tall','long');
  else if(axis||paired)aspect=choice('long','tall');
  let extras=Object.keys(attachments),minItems=0,maxItems=5;
  if(wired||handle||handheld||paired||axis||stem||through||tufts){
    minItems=maxItems=1;
    if(through)extras=['outlet tube'];
    else if(stem)extras=['narrow stem'];
    else if(crosswise)extras=['cross grip'];
    else if(tufts)extras=['grip underneath','grip above'];
    else if(paired)extras=['two end grips','thick ends'];
    else if(handheld&&!handle)extras=/\b(?:a|one|single) handle\b/.test(clue)?['level grip']:['level grip','two side loops'];
    else if(axis)extras=['offset grip','two end grips'];
    else if(wired)extras=['grip underneath','grip above'];
    else extras=['long grip outward','grip above','grip underneath'];
  }else if(vessel||sockets||pierced){
    extras=['foot disk'];
    if(!rounded||/\b(?:stem|pedestal)\b/.test(clue))extras.push('narrow stem');
    if(smallOpening){
      extras=['narrow stem'];
      minItems=1;
    }
    if(pierced||/\bhandles?\b/.test(clue))extras.push('two side loops','side loop');
    maxItems=Math.min(2,extras.length);
  }
  const accessories={type:'array',minItems,maxItems,items:choice(...extras)};
  return {type:'array',minItems:5,maxItems:5,prefixItems:[root,wall,aspect,choice(...Object.keys(fabricationColors)),accessories]};
}
const instructions=[
  'Return compact JSON [working head profile,wall,aspect,color,[essential attachments]]. Describe the outline of the named object. For a one-piece body output an empty list. Ignore nearby objects and contents. Only include a feature once.',
  'Cupped curves up from a round bottom. Flared widens in a straight line. Hollow opens at the top. Perforated opens at the top and has many holes through its wall. Wire loops surround empty space. Slotted has parallel open gaps.',
  'An outward grip starts at the rim. An offset grip clears a rotating part. Side loops are open handles. A narrow stem includes a disk base.',
  'Infer the real object from its use, including the missing spaces. Choose a plausible material color.'
].join('\n');
export function silhouetteInstructions(format){
  const [profile,wall,aspect,color,extras]=format.prefixItems;
  return instructions+'\nAllowed values in order:\n'+[profile,wall,aspect,color,extras.items].map(s=>s.enum.join(' | ')).join('\n')+
    '\nIf there is no distinct attachment in the description, finish with []. Use compact JSON on one line.';
}

export function silhouettePlan(rows,label,format){
  const data=JSON.parse(rows);
  const accessories=format.prefixItems[4];
  if(!Array.isArray(data)||data.length!==5||!data.slice(0,4).every((v,i)=>format.prefixItems[i].enum.includes(v))||
    !Array.isArray(data[4])||data[4].length<accessories.minItems||data[4].length>accessories.maxItems||
    !data[4].every(v=>accessories.items.enum.includes(v))){
    throw new Error('The model returned an invalid silhouette.');
  }
  const explicit=label.toLowerCase().split(/\W+/).find(v=>Object.hasOwn(fabricationColors,v));
  const body=fabricationColors[explicit??data[3]];
  const program=[[data[0],data[1],data[2],'center']];
  const selections=new Set(data[4]);
  if(selections.has('narrow stem')){
    selections.delete('foot disk');
    selections.add('foot disk');
  }
  for(const op of selections){
    const [shape,aspect,anchor]=attachments[op];
    program.push([shape,op==='outlet tube'?'hollow':'solid',aspect,anchor]);
  }
  const parts=[];
  const add=(shape,at,size,color,extra={})=>parts.push({shape,at,size,color,rotate:[0,0,0],...extra});
  for(const [index,[profile,wall,aspect,anchor]] of program.entries()){
    const parent=anchor.startsWith('previous')?parts.at(-1):parts[0];
    const [px,py,pz]=parent?.at??[0,0,0];
    const [pw,ph]=parent?fabricationPartHalfExtents(parent):[.5,.5];
    const ratio={flat:.20,wide:.50,balanced:.72,tall:1.44,long:2.35}[aspect];
    const across=!index&&['two end grips','offset grip','thick ends','cross grip'].some(op=>selections.has(op));
    const stemmed=selections.has('narrow stem');
    let radius=Math.max(.09,Math.min(.46,pw*.74));
    if(!index){
      radius=.5;
      if(across)radius=.29;
      if(wall==='wire loops'||wall==='bristles')radius=.30;
      if(stemmed)radius=profile==='cylindrical'?.155:.31;
    }else if(profile==='disk')radius=.36;
    else if(profile==='ring')radius=.18;
    const h=Math.max(.025,radius*ratio);
    const lateral=anchor==='side'||anchor==='both sides'||anchor==='rim edge'||anchor==='rim side';
    const lower=anchor.endsWith('bottom');
    for(const sign of anchor==='both sides'&&index>0?[-1,1]:[1]){
      const color=index&&profile==='rod'&&!explicit&&['silver','gray'].includes(data[3])?'#504847':body;
      if(wall==='bristles'){
        add(profile==='oval'?'ellipsoid':'box',[0,0,0],[radius,h,.095],body);
        add('tufts',[0,0,.165],[radius*.86,h*.86,.15],'#806e53');
        continue;
      }
      if(wall==='through'){
        add('frustum',[0,0,0],[radius*.23,h,radius],body,{bore:'through'});
        continue;
      }
      if(parent?.bore==='through'&&profile==='cylindrical'){
        const neck=parent.size[0],length=neck*2;
        add('cylinder',[px,py-ph-length+.015,pz],[neck,length,neck],body,{bore:'through'});
        continue;
      }
      if(profile==='rod'&&index){
        if(anchor==='offset'){
          const path=[[pw-.03,0,0],[pw+.14,0,0],[pw+.14,-ph-.18,0],[0,-ph-.32,0],[0,-ph-.47,0]];
          for(let i=1;i<path.length;i++)shaft(add,path[i-1],path[i],.034,'#89949b');
          shaft(add,path.at(-1),[0,-ph-1.05,0],.085,color);
          continue;
        }
        const axial=anchor==='both sides';
        const len=stemmed?Math.max(.24,1.05-pw*2):{balanced:.49,tall:.80,long:1.16}[aspect];
        const y=py+(axial?0:lateral?ph*.85:lower?-ph+.055:ph-.025);
        const start=[px+(lateral?sign*pw*.95:0),y,pz];
        const rise=anchor==='rim side'?.10:axial?0:lateral?1.14:lower?-1:1;
        const end=[start[0]+(lateral?sign*len*.84:0),y+len*rise,pz];
        shaft(add,start,end,axial?.082:.061,color);
        continue;
      }
      const hollow=profile==='flared'?'openTaper':'openShell';
      const shape=wallShapes[wall]??(wall==='hollow'?hollow:solidShapes[profile]);
      let size=[radius,h,radius];
      if(shape==='frustum')size=[radius*.48,h,radius];
      if(shape==='ovalRim')size=[radius,index?radius*.65:h,.034];
      if(profile==='disk')size=[radius,.047,radius];
      const extra=across?{rotate:[0,0,90]}:{};
      if(profile==='cylindrical'&&['openShell','perforatedShell','slottedShell'].includes(shape))extra.straightWall=true;
      const [w,b]=fabricationPartHalfExtents({shape,size,rotate:extra.rotate??[0,0,0]});
      const overlap=parent?.shape==='openShell'||parent?.shape==='perforatedShell'?.080:.026;
      const at=index===0?[0,0,0]:lateral?[px+sign*(pw+w*.54),py+ph*.63,pz]:
        [px,py+(lower?-1:1)*(ph+b-overlap),pz];
      add(shape,at,size,color,extra);
    }
  }
  // Keep long attachment chains within the transport's coordinate bounds.
  const factor=Math.min(1,2/Math.max(...parts.flatMap(p=>p.at.map(Math.abs))));
  if(factor<1)for(const part of parts){
    part.at=part.at.map(n=>n*factor);
    part.size=part.size.map(n=>Math.max(.025,n*factor));
  }
  return validateFabricationRecipe({parts});
}
