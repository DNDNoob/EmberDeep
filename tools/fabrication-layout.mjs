import {compileFabricationRecipe,fabricationBendAnchors,fabricationEndFrame,fabricationPartDistance,fabricationPartHalfExtents,validateFabricationRecipe} from './fabrication-recipe.mjs';
import {repeatAlong,repeatFabricationPart} from './fabrication-patterns.mjs';
import {fabricationBendRequest,fabricationBendShapes,isFabricationBend} from './fabrication-bends.mjs';
import {fabricationBoreRadius,fabricationEndRequest,fabricationSocketDepth} from './fabrication-ends.mjs';

export const fabricationColors={
  red:'#b53028',orange:'#df6b29',yellow:'#e6b638',cream:'#eee3c4',white:'#eeeee5',
  brown:'#895234',wood:'#a47046',green:'#438844',teal:'#22898e',blue:'#315ca8',
  purple:'#714ca9',pink:'#ca7599',black:'#23262d',gray:'#555d67',silver:'#a0a7ad',gold:'#ca9b3a',brass:'#b89447',
};
const colors=fabricationColors;
const shapes=['box','sphere','ellipsoid','cylinder','cone','dome','roof','torus','capsule','wedge','arch','spindle','scoop','blade','frustum','section',
  ...fabricationBendShapes].join('|');
const countSuffix='(?:-(?:[2-9]|10))';
const placements='base|above|below|left|right|front|back|sides|ends|feet'+countSuffix+'?|corners|axles|arch-axles|(?:recess|through)-(?:front|back|top|left|right)|cut-front|cut-top|center|'+
  'radial-(?:front|top)'+countSuffix+'?|(?:row-[xy]|under-x|over-x)'+countSuffix+'|tip';
const rowPattern=new RegExp(
  `^([a-z][a-z0-9_-]{0,23})\\s+(${shapes})\\s+(${Object.keys(colors).join('|')})\\s+(\\d{1,2})\\s+(\\d{1,2})\\s+(\\d{1,2})\\s+(${placements})(?:\\s+([a-z][a-z0-9_-]{0,23}(?: [a-z][a-z0-9_-]{0,23}){0,2}))?$`);
const directional={left:[0,-1],right:[0,1],front:[2,1],back:[2,-1],above:[1,1],below:[1,-1]};
const minimumWall=.04;

// Locate an actual surface along a face normal, including on rounded parents.
function surface(part,axis,sign,point=part.at){
  const ray=point.slice();
  const outer=part.at[axis]+sign*(part.half[axis]+.01);
  for(let step=1;step<=20;step++){
    ray[axis]=outer-sign*(2*part.half[axis]+.02)*step/20;
    if(part.distance(...ray)>=0)continue;
    let inside=ray[axis],outside=inside+sign*(2*part.half[axis]+.02)/20;
    for(let i=0;i<5;i++){
      ray[axis]=(inside+outside)/2;
      if(part.distance(...ray)<0)inside=ray[axis];
      else outside=ray[axis];
    }
    return inside;
  }
  return null;
}

function snap(part,parent,axis,sign){
  const child={...part,half:fabricationPartHalfExtents(part),distance:fabricationPartDistance(part)};
  // Sample off-center on open rings and tubes, whose centerline may be empty.
  const across=[0,1,2].filter(i=>i!==axis);
  const leads=[part.at,...across.flatMap(i=>[-.68,.68].map(offset=>
    part.at.map((value,j)=>i===j?value+offset*child.half[j]:value)))];
  let best;
  for(const point of leads){
    const parentFace=surface(parent,axis,sign,point);
    const childFace=surface(child,axis,-sign,point);
    if(parentFace==null||childFace==null)continue;
    const shift=parentFace-childFace-sign*Math.min(.045,parent.half[axis]*.24,child.half[axis]*.32);
    if(best===undefined||sign*shift>sign*best)best=shift;
  }
  if(best!==undefined)part.at[axis]+=best;
  return best!==undefined;
}

function snapped(part,parent,axis,sign){
  snap(part,parent,axis,sign);
  return part;
}

function faceOffset(parent,normal,offset,center=parent.at){
  return center.map((value,axis)=>axis===normal?value:value+parent.half[axis]*offset[axis]);
}

function attachAtOffset(part,parent,axis,sign,offset){
  const center=part.at;
  // Move a requested anchor inward when the corner of a rounded parent has no surface.
  for(const factor of [1,.75,.5,.25,0]){
    part.at=faceOffset(parent,axis,offset.map(value=>value*factor),center);
    if(snap(part,parent,axis,sign))return part;
  }
  return null;
}

function cavity(part,parent,axis){
  const at=parent.at.slice();
  const face=surface(parent,axis,1);
  if(face==null)return null;
  // Set the hull inset from the parent, with the cutter extending beyond the entry face.
  const span=face-parent.at[axis]+parent.half[axis];
  const half=fabricationPartHalfExtents(part);
  const depth=Math.max(minimumWall,Math.min(half[axis]*1.45,span-minimumWall));
  const localAxis=1;
  const lateral=[0,2];
  const dimensions=part.size.slice();
  for(const i of lateral){
    const worldAxis=axis===2&&i===2?1:i;
    dimensions[i]=Math.max(.025,Math.min(dimensions[i],parent.half[worldAxis]-minimumWall));
  }
  dimensions[localAxis]=(depth+minimumWall)*.5;
  at[axis]=face+(minimumWall-depth)*.5;
  if(axis===1&&parent.shape==='dome'&&parent.rotate[0]===180){
    return {...part,shape:'dome',rotate:parent.rotate,at,size:dimensions};
  }
  return {...part,at,size:dimensions};
}

function alignedFaceCut(shape,dimensions,parent,face,through,shift){
  const [axis,sign]=face;
  const across=[0,1,2].filter(i=>i!==axis);
  const at=parent.at.slice();
  const half=dimensions.slice();
  for(const i of across){
    half[i]=Math.min(half[i],parent.half[i]-minimumWall);
    if(half[i]<.025)return [];
    const travel=parent.half[i]-half[i]-minimumWall;
    at[i]+=Math.max(-travel,Math.min(travel,(shift?.[i]??0)*parent.half[i]));
  }
  const front=surface(parent,axis,sign,at),rear=surface(parent,axis,-sign,at);
  if(front===null||rear===null)return [];
  const lips=across.flatMap(i=>[-1,1].map(side=>at.map((value,j)=>j===i?value+side*half[i]*.86:value)));
  const backing=lips.map(point=>surface(parent,axis,-sign,point));
  if(backing.some(value=>value===null))return [];
  const entry=parent.at[axis]+sign*(parent.half[axis]+minimumWall);
  const limit=Math.max(sign*rear,...backing.map(value=>sign*value))+minimumWall;
  const floor=through?parent.at[axis]-sign*(parent.half[axis]+minimumWall):
    sign*Math.max(limit,sign*front-Math.max(.05,half[axis]*2));
  if(!through&&sign*(front-floor)<.035)return [];
  half[axis]=Math.abs(entry-floor)*.5;
  at[axis]=(entry+floor)*.5;
  return [{...orientShape(shape==='cylinder'?'cylinder':'box',half,axis),at,color:parent.color,
    subtract:true,cutFor:parent.partIndex}];
}

function axleClearance(parent,margin){
  const housing=parent.anchor;
  if(parent.placement!=='axles'||!housing)return [];
  const tires=parent.placed.filter((_,index)=>index%2===0);
  const cuts=tires.map(wheel=>{
    const side=Math.sign(wheel.at[0]-housing.at[0]);
    const inner=housing.at[0]+side*Math.max(housing.half[0]*.20,Math.abs(wheel.at[0]-housing.at[0])-wheel.size[1]-margin*.40);
    const outer=housing.at[0]+side*(housing.half[0]+wheel.size[0]);
    const radius=wheel.size[0]+margin;
    return {...wheel,at:[(inner+outer)*.5,wheel.at[1],wheel.at[2]],
      size:[radius,Math.abs(outer-inner)*.5,radius],subtract:true,cutFor:housing.partIndex};
  });
  const axles=tires.filter(wheel=>wheel.at[0]>housing.at[0]).map(wheel=>{
    const opposite=tires.find(part=>part.at[2]===wheel.at[2]&&part.at[0]<housing.at[0]);
    return {...wheel,at:[(opposite.at[0]+wheel.at[0])*.5,wheel.at[1],wheel.at[2]],
      size:[.027,Math.abs(opposite.at[0]-wheel.at[0])*.5+.015,.027],color:colors.black};
  });
  return [...cuts,...axles];
}

function orientShape(shape,dimensions,axis){
  let [w,h,d]=dimensions;
  const rotate=[0,0,0];
  if(['cylinder','capsule','cone','torus'].includes(shape)){
    if(axis===0){rotate[2]=-90;[w,h]=[h,w];}
    if(axis===2){rotate[0]=90;[h,d]=[d,h];}
  }
  if(shape==='sphere'){
    const radius=(w+h+d)/3;
    return {shape:'ellipsoid',size:[radius,radius,radius],rotate};
  }
  if(shape==='cone')return {shape,size:[Math.max(w,d),h,.025],rotate};
  if(shape==='frustum')return {shape,size:[Math.max(w,d),h,Math.max(.035,Math.max(w,d)*.43)],rotate};
  if(shape==='torus'){
    const radius=Math.min(w,d);
    const tube=Math.max(.025,Math.min(h,radius*.34));
    return {shape,size:[Math.max(.025,radius-tube),tube,.025],rotate};
  }
  if(shape==='capsule'){
    const radius=Math.min(w,d,h);
    if(h-radius<.025)return {shape:'ellipsoid',size:[w,h,d],rotate:[0,0,0]};
    return {shape,size:[radius,h-radius,radius],rotate};
  }
  return {shape,size:[w,h,d],rotate};
}

function mountBend(part,parent,[axis,sign],offset){
  let at=parent.at.slice();
  let face;
  for(const factor of offset?[1,.75,.5,.25,0]:[0]){
    if(offset)at=faceOffset(parent,axis,offset.map(value=>value*factor));
    face=surface(parent,axis,sign,at);
    if(face!==null)break;
  }
  if(face===null)throw new Error('The model could not attach the requested bend.');
  part.rotate=axis===0?[0,0,-90*sign]:axis===2?[90*sign,0,0]:[0,0,sign<0?180:0];
  at[axis]=face-sign*Math.min(.025,part.size[2]*.45);
  const {start}=fabricationBendAnchors({...part,at:[0,0,0]});
  part.at=at.map((value,i)=>value-start[i]);
  return part;
}

function tipDirection({tip,previous}){
  const delta=tip.map((coordinate,i)=>coordinate-previous[i]);
  const axis=delta.reduce((best,value,i)=>Math.abs(value)>Math.abs(delta[best])?i:best,0);
  return [axis,Math.sign(delta[axis])];
}

function attach(row,parent){
  const {shape,dimensions,color,finish,placement,upturned,horizontal,flatBend,faceShift,sections,levelBase}=row;
  const cut=/^(recess|through)-(front|back|top|left|right)$/.exec(placement);
  if(cut&&parent)return alignedFaceCut(shape,dimensions,parent,directional[cut[2]==='top'?'above':cut[2]],cut[1]==='through',faceShift);
  if(placement==='arch-axles'&&parent)return axleClearance(parent,Math.max(.022,Math.min(.048,dimensions[1])));
  const tip=parent?.bend&&(placement==='tip'||placement==='above');
  const face=tip?tipDirection(parent.bend):directional[placement];
  let axis=face?.[0]??1;
  if(placement==='ends')axis=parent.half.indexOf(Math.max(...parent.half));
  if(placement==='sides'||placement==='axles')axis=0;
  if(placement.startsWith('row-'))axis=2;
  if(placement==='cut-front')axis=2;
  // Stacked parts and feet stay upright. Radial pieces on a face point out of it.
  const depthwiseWedge=shape==='wedge'&&axis===2;
  const size=depthwiseWedge?[dimensions[2],dimensions[1],dimensions[0]]:dimensions;
  const part={...orientShape(shape,size,axis),color,finish,subtract:placement.startsWith('cut-')};
  if(sections)Object.assign(part,{sections,levelBase});
  if(horizontal)part.rotate=[0,0,-90];
  if(flatBend)part.rotate=[-90,0,0];
  if(upturned)part.rotate[0]=180;
  if(depthwiseWedge)part.rotate[1]=-90;
  const half=fabricationPartHalfExtents(part);
  if(placement==='axles'&&parent){
    const radius=Math.min(Math.max(.08,Math.min(parent.half[0]*.55,parent.half[2]*.21)),Math.max(.08,half[1]));
    const tire={...part,size:[radius,Math.max(.04,Math.min(half[0],radius*.50)),radius]};
    return [-1,1].flatMap(side=>[-1,1].flatMap(end=>{
      const at=[parent.at[0]+side*parent.half[0],parent.at[1]-parent.half[1]*.73,
        parent.at[2]+end*parent.half[2]*.59];
      const wheel={...tire,at};
      if(!snap(wheel,parent,0,side))return [];
      const hubAt=wheel.at.map((value,i)=>i===0?value+side*tire.size[1]*.80:value);
      return [wheel,{...wheel,at:hubAt,size:[radius*.51,.025,radius*.51],color:colors.gray}];
    }));
  }
  if(flatBend&&parent){
    // Mount at the side of the elbow, leaving both end faces clear of the support.
    const {next}=fabricationBendAnchors({...part,at:[0,0,0]});
    const top=surface(parent,1,1)??parent.at[1]+parent.half[1];
    return [{...part,at:[parent.at[0]-next[0],top+half[1]-.014,parent.at[2]-next[2]]}];
  }
  const strip=/^(under|over)-x-(\d+)$/.exec(placement);
  if(strip){
    const count=Number(strip[2]);
    const span=parent.half[0]*1.30;
    const axis=1,sign=strip[1]==='under'?-1:1;
    const centers=repeatAlong({...part,at:parent.at},{axis:0,count,span});
    return centers.map(copy=>{
      const anchor={...parent,at:[copy.at[0],parent.at[1],parent.at[2]]};
      if(isFabricationBend(shape)){
        copy.size[0]=Math.max(.025,Math.min(copy.size[0],span/(count-1)*.26));
        return mountBend(copy,anchor,[axis,sign],faceShift);
      }
      copy.at[axis]+=sign*(parent.half[axis]+half[axis]);
      return faceShift?attachAtOffset(copy,parent,axis,sign,faceShift):snapped(copy,parent,axis,sign);
    }).filter(Boolean);
  }
  if(isFabricationBend(shape)&&parent&&!/^row-/.test(placement))return [mountBend(part,parent,directional[placement]??directional.above,faceShift)];
  if(!parent)return [{...part,at:[0,half[1],0]}];
  if(tip){
    const [normal,sign]=face;
    const at=parent.bend.tip.slice();
    at[normal]+=sign*(half[normal]-.025);
    return [snapped({...part,at},parent,normal,sign)];
  }
  const at=parent.at.slice();
  const radial=/^radial-(front|top)(?:-(\d+))?$/.exec(placement);
  if(radial){
    const [,face,count='4']=radial;
    const normal=face==='front'?2:1;
    at[normal]+=parent.half[normal]+half[2]*.45;
    return repeatFabricationPart(part,{center:at,axis:face,count:Number(count),radius:half[1]*.70})
      .map(copy=>snapped(copy,parent,normal,1));
  }
  const supports=/^feet-(\d+)$/.exec(placement);
  if(supports){
    const count=Number(supports[1]);
    const reach=count===2?.66:.59;
    const radius=parent.half[0]*reach,levelRadius=parent.half[2]*reach;
    const clearance=Math.max(.025,Math.min(radius,levelRadius)*Math.sin(Math.PI/count)*.78);
    if(['cylinder','capsule','box'].includes(part.shape)){
      part.size[0]=Math.min(part.size[0],clearance);
      part.size[2]=Math.min(part.size[2],clearance);
    }
    at[1]-=parent.half[1]+half[1]-.035;
    const corners=count===4&&parent.shape==='box';
    const feet=repeatFabricationPart(part,{center:at,axis:'top',count,radius:corners?radius*Math.SQRT2:radius,
      levelRadius:corners?levelRadius*Math.SQRT2:levelRadius,upright:true,phase:corners?.125:count===2?.25:0})
      .map(copy=>snapped(copy,parent,1,-1));
    const floor=Math.min(...feet.map(foot=>foot.at[1]));
    return feet.map(foot=>{
      const extension=(foot.at[1]-floor)*.5;
      if(!extension||!['cylinder','capsule','box'].includes(foot.shape))return foot;
      const size=foot.size.slice();
      size[1]+=extension;
      foot.at[1]-=extension;
      return {...foot,size};
    });
  }
  const line=/^row-([xy])-(\d+)$/.exec(placement);
  if(line){
    const cross=line[1]==='x'?0:1;
    const count=Number(line[2]);
    const span=parent.half[cross]*1.48;
    const localCross=cross===1&&part.rotate[0]===90?2:cross;
    part.size[localCross]=Math.min(part.size[localCross],Math.max(.025,.40*span/(count-1)));
    const copies=repeatAlong({...part,at},{axis:cross,count,span});
    return copies.map(copy=>faceShift?attachAtOffset(copy,parent,2,1,faceShift):snapped(copy,parent,2,1)).filter(Boolean);
  }
  if(placement==='center')return [{...part,at}];
  if(part.subtract){
    const cutter=orientShape(shape==='box'?'box':'cylinder',dimensions,axis);
    // Align the cutter's local Y axis to the entry direction, also for rectangular cuts.
    if(cutter.shape==='box'&&axis===2){
      cutter.size=[dimensions[0],dimensions[2],dimensions[1]];
      cutter.rotate=[90,0,0];
    }
    const fitted=cavity({...part,...cutter},parent,axis);
    return fitted?[fitted]:[];
  }
  const joint=Math.min(.075,half[axis]*.36,parent.half[axis]*.38);
  const offset=parent.half[axis]+half[axis]-joint;
  if(face){
    at[axis]+=face[1]*offset;
    if(shape==='wedge'&&face[1]<0)part.rotate[1]+=180;
    const child={...part,at};
    const joined=faceShift?attachAtOffset(child,parent,axis,face[1],faceShift):snapped(child,parent,axis,face[1]);
    return joined?[joined]:[];
  }
  if(placement==='sides'||placement==='ends'){
    return [-1,1].map(sign=>{
      const child={...part,rotate:shape==='wedge'&&sign<0?[0,part.rotate[1]+180,0]:part.rotate,
        at:at.map((value,i)=>i===axis?value+sign*offset:value)};
      return faceShift?attachAtOffset(child,parent,axis,sign,faceShift):snapped(child,parent,axis,sign);
    }).filter(Boolean);
  }
  const edgeX=Math.max(0,(parent.half[0]-half[0])*.79);
  const edgeZ=Math.max(0,(parent.half[2]-half[2])*.77);
  const levels=placement==='corners'?[-edgeZ,edgeZ]:[0];
  return [-edgeX,edgeX].flatMap(x=>levels.map(z=>snapped({...part,at:[at[0]+x,at[1]-offset,at[2]+z]},parent,1,-1)));
}

const wordShape={spherical:'sphere',cylindrical:'cylinder',conical:'cone',domed:'dome',peaked:'roof',
  rounded:'ellipsoid',round:'sphere',oval:'ellipsoid',rectangular:'box',boxy:'box',triangular:'wedge',swept:'wedge'};
const words=Object.keys(wordShape).join('|');
const countWords={two:2,three:3,four:4,five:5,six:6,seven:7,eight:8,nine:9,ten:10};
const countLanguage='[2-9]|10|'+Object.keys(countWords).join('|');
const supportNames='legs?|feet|foot|supports?|posts?';
const faceNames='knobs?|buttons?|lights?|pegs?|studs?|pins?';
const handleNames='handles?|grips?';
const openTop=/\b(?:open[- ]top|open (?:bowl|cavity|mouth)|hollow(?:ed)? (?:bowl|interior))\b/;
const openFront=/\b(?:front (?:hole|opening|entry|aperture)|(?:hole|opening|entry|aperture) (?:in|on|through) (?:the )?front)\b/;
const curvedPart=/\b(?:neck|stem|arm|shaft|pipe|tube|handle|rod|hose|support)s?\b/;
const countFeature=new RegExp(`\\b(?:${countLanguage}) (?:[a-z]+ ){0,2}(?:${supportNames}|${faceNames}|${handleNames}|blades?|rungs?|spokes?)\\b`);
const endTag=/\s+@(underside|through|lens)\s*$/;
const tubePart=/\b(?:pipe|tube|elbow|barrel|sleeve|duct)s?\b/;
const coverPart=/\b(?:shade|cover|shell|hood)s?\b/;

export function fabricationCombination(prompt){
  const text=prompt.toLowerCase();
  const bend=fabricationBendRequest(text),ends=fabricationEndRequest(text);
  const curve=!!(bend.side||bend.oppositeEnds);
  const cavity=openTop.test(text)?'cut-top':openFront.test(text)?'cut-front':null;
  const repeat=countFeature.test(text);
  const end=ends.underside?'underside':ends.through?'through':ends.lens?'lens':null;
  return [curve,cavity,repeat,end].filter(Boolean).length>1?{curve,side:bend.side,elbows:ends.elbows,cavity,repeat,end}:null;
}

export function fabricationCompositionParts({side,elbows,cavity,end}){
  const parts=[{name:'base',shapes:['box','cylinder','dome'],placement:'base'}];
  if(side)parts.push({name:'arm',shapes:['bend-'+side],placement:'above',parent:'base'});
  if(end==='underside')parts.push({name:'cover',shapes:['frustum'],placement:side?'tip':'above',parent:side?'arm':'base',detail:end});
  if(end==='through')parts.push({name:'pipe',shapes:elbows?['elbow-left','elbow-right']:['cylinder','elbow-left','elbow-right'],
    placement:'above',parent:'base',detail:end});
  if(end==='lens')parts.push({name:'tube',shapes:['cylinder'],placement:side?'tip':'above',parent:side?'arm':'base',detail:end});
  if(cavity)parts.push({name:'opening',shapes:['box','cylinder'],placement:cavity,parent:'base'});
  return parts;
}

function scopedEndType(name,shape,annotation,requested,taken){
  if(requested.underside&&!taken.has('underside')&&
     (shape==='frustum'||coverPart.test(name)))return 'underside';
  if(requested.through&&!taken.has('through')&&
     (shape.startsWith('elbow')||tubePart.test(name)))return 'through';
  if(requested.lens&&!taken.has('lens')&&tubePart.test(name))return 'lens';
  return annotation&&requested[annotation]&&!taken.has(annotation)?annotation:null;
}

function rowsFromComposition(text,slots){
  if(!text.trimStart().startsWith('['))return text.split(/\r?\n/);
  // The token cap can fall after a complete row and before the closing bracket.
  const rows=[];
  for(const match of text.matchAll(/\[[^\[\]]+\]/g)){
    let values;
    try{values=JSON.parse(match[0]);}catch{continue}
    const slot=slots[rows.length];
    if(!Array.isArray(values)||values.length!==5||!slot)continue;
    const links=slot.parent?[slot.parent]:[];
    if(slot.detail)links.push('@'+slot.detail);
    rows.push([slot.name,...values,slot.placement,...links].join(' '));
  }
  if(rows.length!==slots.length)throw new Error('The text model did not complete the combined shape plan.');
  return rows;
}

function oppositeElbows(parent,color){
  const radius=Math.max(.032,Math.min(.14,parent.half[0],parent.half[2]));
  const size=[Math.max(.105,radius*1.6),Math.max(.045,radius*.65),radius];
  return [directional.above,directional.below].map(face=>
    mountBend({shape:'elbow-right',size,color,subtract:false},parent,face));
}

function namedDetailColor(description,names,fallback){
  const colorWords=Object.keys(colors).join('|');
  const name=new RegExp(`\\b(${colorWords}) (?:[a-z]+ ){0,1}(?:${names})\\b`).exec(description)?.[1];
  return colors[name]??fallback;
}

function endAccessory(frame,offset,size,color,bore){
  const {at,normal:[x,y,z]}=frame;
  const translate=at.map((value,i)=>value+frame.normal[i]*offset);
  return {shape:'cylinder',at:translate,size,color,bore,rotate:[Math.asin(z)*180/Math.PI,0,Math.atan2(-x,y)*180/Math.PI]};
}

function addEndDetails(parts,body,sides,request,description){
  body.bore=request.through?'through':sides.length===2?'both':sides[0];
  const rimColor=namedDetailColor(description,'rims?|collars?',body.color);
  const lensColor=namedDetailColor(description,'lens|lenses|insert|disc|disk',colors.blue);
  for(const side of sides){
    const frame=fabricationEndFrame(body,side);
    if(!frame)continue;
    const {radius}=frame;
    if(request.rim){
      const width=radius*1.12,depth=Math.max(.025,radius*.14);
      parts.push(endAccessory(frame,-depth*.2,[width,depth,width],rimColor,'through'));
    }
    if(request.lens){
      const width=fabricationBoreRadius(radius)+Math.min(.011,radius*.11);
      const depth=.025,recess=Math.max(.013,Math.min(radius*.29,fabricationSocketDepth(radius)-depth));
      parts.push(endAccessory(frame,-depth-recess,[width,depth,width],lensColor));
    }
  }
}

function repeatRequested(name,placement,prompt){
  const tokens=name.replace(/\d+$/, '').split('-');
  const names=[supportNames,faceNames,handleNames].find(group=>tokens.some(token=>new RegExp(`^(?:${group})$`).test(token)))??
    tokens.filter(token=>token.length>2).map(token=>token.replace(/s$/,'')+'s?').join('|');
  if(!names)return null;
  const requested=new RegExp(`\\b(${countLanguage}) (?:[a-z]+ ){0,2}(?:${names})\\b`).exec(prompt);
  if(!requested)return null;
  const count=countWords[requested[1]]??Number(requested[1]);
  const existing=/^(radial-(?:top|front)|row-[xy]|under-x|feet)(?:-\d+)?$/.exec(placement)?.[1];
  const support=names===supportNames;
  const color=Object.keys(colors).find(value=>requested[0].split(' ').includes(value));
  const type=support?'feet':existing??(/\b(?:around|spokes|blades)\b/.test(requested[0])?'radial-front':'row-x');
  const sideHandles=count===2&&names===handleNames&&/\bsides?\b/.test(requested[0]);
  const pairedSides=count===2&&!support&&(sideHandles||placement==='sides');
  return {placement:pairedSides?'sides':`${type}-${count}`,key:requested.index,color:colors[color],sideHandles};
}

function describePart(name,shape,placement,prompt){
  const tokens=name.split('-');
  const top=tokens.find(token=>/^(roof|top|cap|lid|crown|nose)$/.test(token));
  const opening=tokens.some(token=>/^(hole|opening|entry|entrance|aperture|bore)$/.test(token));
  const matching=tokens.find(token=>new RegExp(`\\b(?:${words})\\s+(?:[a-z]+\\s+){0,2}${token}s?\\b`).test(prompt));
  if(matching){
    const requested=new RegExp(`\\b(${words})\\s+(?:[a-z]+\\s+){0,2}${matching}s?\\b`).exec(prompt);
    shape=wordShape[requested[1]];
  }
  if(opening){
    if(shape==='sphere'||shape==='ellipsoid')shape='cylinder';
    const face=tokens.find(token=>token==='front'||token==='top')??
      /\b(?:hole|opening|entry|entrance|aperture) (?:in|on|through) (?:the )?(front|top)\b/.exec(prompt)?.[1]??
      /\b(front|top) (?:entry |entrance )?(?:hole|opening|aperture)\b/.exec(prompt)?.[1];
    if(face)placement='cut-'+face;
    else if(!placement.startsWith('cut-'))placement=/\bopen top\b/.test(prompt)?'cut-top':'cut-front';
  }else if(top&&(/\b(?:roof|domed top|conical top|pointed nose)\b/.test(prompt)||placement==='base')){
    if(shape==='roof'||placement==='base'||placement.startsWith('cut-'))placement='above';
  }
  const named=tokens.map(token=>token.replace(/s$/,'')).join('|');
  const thin=new RegExp(`\\b(?:flat|thin)\\s+(?:[a-z]+\\s+){0,2}(?:${named})s?\\b`).test(prompt);
  if(thin&&tokens.some(token=>/^(?:fin|wing)s?$/.test(token)))shape='wedge';
  const pair=new RegExp(`\\b(?:two|pair of|matching)\\s+(?:[a-z]+\\s+){0,3}(?:${named})s?\\b`).test(prompt);
  if(pair&&!opening&&!top)placement=/\b(?:leg|foot|feet)s?$/.test(name)?'feet':'sides';
  const lower=pair&&/\b(?:near|at) (?:the )?base\b/.test(prompt);
  return {shape,placement,top,lower,thin,opening};
}

const graphDimension='(r?\\d{1,2})';
const graphRow=new RegExp(`^([a-z][a-z0-9_ -]*?) ([a-z-]+) (${Object.keys(colors).join('|')}) ${graphDimension} ${graphDimension} ${graphDimension} (${placements})(?: ([a-z][a-z0-9_ -]*))?$`);
const unnamedGraphRow=new RegExp(`^(${shapes}|block) (${Object.keys(colors).join('|')}) `);
const graphName=value=>value.trim().replace(/[ _]+/g,'-');
const graphNoun=name=>name.split('-').at(-1).replace(/s$/,'');
const graphRole={top:'(?:table)?top',tabletop:'(?:table)?top',wallplate:'wall[- ]?plate'};
const graphRelations=/\b(?:(?:at|on) (both|each) ends?|(?:below|under(?:neath)?) (?:an?|the)|(above) (?:an?|the)|on (?:its|the) (front|back|left|right|top)|on top)\b/;
const edgeOffsets={left:[0,-.88],right:[0,.88],lower:[1,-.88],bottom:[1,-.88],upper:[1,.88],top:[1,.88],front:[2,.88],back:[2,-.92],rear:[2,-.92]};

function rowsFromGraph(text,prompt){
  const lines=text.trim().split(/\r?\n/).filter(line=>line.trim());
  if(!lines.length||lines.length>6)throw new Error('Invalid attachment plan.');
  const names=new Map();
  const pairedEnds=new Set();
  return lines.map((line,index)=>{
    const profile=/\s+~([1-9]{3})[/-]([1-9]{3})[/-]([1-9]{3})\s*$/.exec(line);
    const sections=profile?.slice(1).map(code=>Array.from(code,digit=>Number(digit)/9));
    const [body,...offsets]=(profile?line.slice(0,profile.index):line).trim().replace(/\s+/g,' ').split(/ *@/);
    const match=graphRow.exec(body)??graphRow.exec(body.replace(unnamedGraphRow,
      (_,kind,color)=>`${kind} ${kind==='block'?'box':kind} ${color} `));
    if(!match)throw new Error('The text model did not complete the attachment plan.');
    const [,label,kind,color,w,h,d,face,ref]=match;
    const alias=graphName(label);
    const name=names.has(alias)?`${color}-${alias}`:alias;
    let parent=ref&&graphName(ref);
    if(parent&&!names.has(parent)){
      const matches=[...names].filter(([,part])=>part.solid&&part.role.test(parent.replaceAll('-',' ')));
      if(matches.length===1)parent=matches[0][0];
    }
    if(names.has(name)||(index?face==='base'||!names.get(parent)?.solid:face!=='base'||parent)){
      throw new Error('Invalid attachment reference.');
    }
    const noun=graphNoun(name);
    let matchNoun=new RegExp(`\\b${graphRole[noun]??noun}s?\\b`);
    const promptClauses=prompt.split(/[,.;]|\band\b/);
    let clauses=promptClauses.filter(clause=>matchNoun.test(clause));
    if(!index&&(!clauses.length||!new RegExp(`\\b(?:${Object.keys(colors).join('|')})\\s+${graphRole[noun]??noun}\\b`).test(clauses[0]))){
      const support=/\b(?:wall plate|base|platform|pedestal)\b/;
      const supportingClause=promptClauses.find(clause=>support.test(clause));
      if(supportingClause&&!lines.slice(1).some(line=>support.test(line.split(/\b(?:box|cylinder|dome)\b/,1)[0]))){
        matchNoun=support;
        clauses=[supportingClause];
      }
    }
    const clause=clauses.find(clause=>new RegExp(`\\b${color}(?:en)?\\b`).test(clause))??clauses[0];
    const before=clause?.slice(0,clause.search(matchNoun))??'';
    const modifiers=before.trim().split(/\s+/).slice(-4);
    const requestedColor=modifiers.map(word=>word==='wooden'?'wood':word).findLast(word=>Object.hasOwn(colors,word));
    const nounMatch=clause?.match(matchNoun);
    const remainder=nounMatch?clause.slice(nounMatch.index+nounMatch[0].length):'';
    const relation=remainder.match(graphRelations);
    const direct=relation&&(relation[1]?'ends':relation[2]||relation[3]==='top'||relation[0]==='on top'?'above':relation[3]??'below');
    const axles=!!parent&&/\b(?:wheel|tire)s?\b/.test(name)&&/\b(?:four|4) (?:\w+ ){0,2}(?:wheels|tires)\b/.test(prompt);
    const explicitFace=axles?'axles':face==='base'||/^(?:cut-|recess-|through-|arch-)/.test(face)?face:direct??face;
    const target=remainder.match(/\b(?:above|below|under(?:neath)?|behind) the ([a-z-]+)\b/)?.[1];
    if(parent&&target){
      const targets=[...names].filter(([,part])=>part.solid&&part.role.test(target));
      if(targets.length===1)parent=targets[0][0];
    }
    names.set(name,{solid:!/^(?:cut-|recess-|through-|arch-)/.test(face),role:matchNoun});
    const shape=sections?'section':axles?'cylinder':shapes.split('|').includes(kind)?kind:modifiers.includes('thin')?'box':
      /\b(?:round|spherical)\b/.test(prompt)?'sphere':'cylinder';
    if(shape==='section'&&!sections)throw new Error('The text model did not supply three cross-sections.');
    const endKey=`${parent} ${noun} ${shape} ${requestedColor??color}`;
    if(explicitFace==='ends'&&pairedEnds.has(endKey)){
      names.delete(name);
      return null;
    }
    if(explicitFace==='ends')pairedEnds.add(endKey);
    const dimensions=[w,h,d].map(value=>({relative:value.startsWith('r'),value:Number(value.replace(/^r/,''))}));
    if(dimensions.some(({relative,value})=>value<1||value>(relative?30:48)||relative&&!parent)){
      throw new Error('Attachment dimensions are out of range.');
    }
    const faceShift=[0,0,0];
    for(const token of offsets){
      const shift=/^([xyz])([+-]?\d{1,2})$/.exec(token);
      if(!shift||!parent||Math.abs(Number(shift[2]))>10)throw new Error('Invalid attachment offset.');
      faceShift['xyz'.indexOf(shift[1])]=Math.max(-.92,Math.min(.92,Number(shift[2])*.1));
    }
    const edge=/\b(?:near|along|at) (?:its|the) (left|right|lower|bottom|upper|top|front|back|rear) edge\b/.exec(remainder)?.[1];
    if(edge&&parent){
      const [axis,fraction]=edgeOffsets[edge];
      faceShift[axis]=fraction;
    }
    const row=[name,shape,requestedColor??color,...dimensions.map(({value})=>value),explicitFace,parent].filter(Boolean).join(' ');
    if(!rowPattern.test(row))throw new Error('Invalid attachment geometry.');
    return {row,dimensions,faceShift:faceShift.some(Boolean)?faceShift:undefined,modifiers,sections};
  }).filter(Boolean);
}

export function readFabricationLayout(text,prompt='',{combined=false,graph=false}={}){
  if(typeof text!=='string'||text.length>6500)throw new Error('Invalid shape plan length.');
  const rows=new Map(),parts=[],usedCounts=new Set(),openings=[];
  const description=prompt.toLowerCase();
  const bendRequest=fabricationBendRequest(description);
  const endRequest=fabricationEndRequest(description);
  const useEnds=endRequest.through||endRequest.underside||endRequest.lens;
  const subject=description.split(/\b(?:with|and)\b/,1)[0];
  const block=text.match(/```[^\r\n]*\r?\n([\s\S]+?)```/)?.[1]??text;
  const lower=block.toLowerCase();
  const combination=combined?fabricationCombination(description):null;
  const lines=graph?rowsFromGraph(lower,description):combination?rowsFromComposition(lower,fabricationCompositionParts(combination)):lower.split(/\r?\n/);
  const levelBase=graph&&lines.some(({row})=>/ axles /.test(row));
  const scopedEnds=new Map();
  let root;
  for(const entry of lines){
    const line=graph?entry.row:entry;
    const annotation=combined?endTag.exec(line):null;
    const trimmed=(annotation?line.slice(0,annotation.index):line).trim()
      .replace(/^[-*]\s+|^\d+\.\s+/,'').replace(/\bdark\s*gray\b/g,'gray');
    const match=rowPattern.exec(trimmed.replace(new RegExp(`^([a-z][\\w-]*(?: [a-z][\\w-]*){1,2}) (?=${shapes} )`),
      name=>name.trim().replaceAll(' ','-')+' '));
    if(!match)continue;
    const [,rawName,rawShape,color,w,h,d,rawPlacement,reference]=match;
    const name=rawName.replaceAll('_','-');
    if(rows.has(name))continue;
    const described=describePart(name,rawShape,rawPlacement,description);
    let {shape,placement}=root?described:{shape:described.shape,placement:'base'};
    if(graph)placement=rawPlacement;
    const detail=combined?scopedEndType(name,shape,annotation?.[1],endRequest,scopedEnds):null;
    const platform=combined&&!root&&/\bplatform\b/.test(description);
    const shallowTray=combined&&!root&&openTop.test(description)&&/\btray\b/.test(subject);
    if(platform||shallowTray)shape='box';
    if(detail==='underside')shape='frustum';
    if(detail==='through'&&endRequest.elbows&&!shape.startsWith('elbow'))shape='elbow-'+(bendRequest.side||'right');
    if(detail==='lens'||detail==='through'&&!isFabricationBend(shape))shape='cylinder';
    if(root&&useEnds&&/\b(?:rim|lens|lenses|insert|bore|collar|passage)s?\b/.test(name))continue;
    if(root&&!combined&&useEnds&&/\bopenings?\b/.test(name))continue;
    if(!root&&useEnds&&!combined){
      if(endRequest.through&&endRequest.elbows&&!shape.startsWith('elbow'))shape='elbow-'+(bendRequest.side||'right');
      else if(endRequest.underside&&/\b(?:tapered|conical)\b/.test(description))shape='frustum';
      else if(!endRequest.elbows&&/\b(?:horizontal|straight)\b/.test(description)&&!bendRequest.side)shape='cylinder';
      else if(!isFabricationBend(shape)&&shape!=='frustum')shape='cylinder';
    }
    if(bendRequest.oppositeEnds&&root&&(isFabricationBend(shape)||/\b(?:elbow|end|bend|tip)s?\b/.test(name)))continue;
    if(bendRequest.oppositeEnds&&!root)shape='cylinder';
    if(!root&&shape==='sphere'&&/\bround (?:base|foot|pedestal)\b/.test(description))shape='cylinder';
    const modeledBend=isFabricationBend(shape);
    const namedStem=root&&curvedPart.test(name)&&['box','cylinder','capsule'].includes(shape);
    if(bendRequest.side&&(modeledBend||namedStem&&!parts.some(part=>isFabricationBend(part.shape)))){
      if(shape!=='hook')shape=(shape.startsWith('elbow')?'elbow-':'bend-')+bendRequest.side;
    }
    const bowl=graph&&/\bbowls?\b/.test(name)&&openTop.test(description);
    const upturned=bowl&&!['box','cylinder'].includes(shape)||
      !root&&/\bopen bowl\b/.test(description)&&['box','dome','ellipsoid'].includes(shape);
    if(upturned)shape='dome';
    const repeatPlacement=graph&&placement==='below'?'under-x':placement;
    const repeat=root&&!/^(?:axles|arch-|cut-|recess-|through-)/.test(placement)&&!described.opening&&repeatRequested(name,repeatPlacement,description);
    if(repeat){
      if(usedCounts.has(repeat.key))continue;
      usedCounts.add(repeat.key);
      placement=repeat.placement;
      if(repeat.sideHandles&&(shape==='box'||shape==='cylinder'))shape='torus';
    }
    const dimensions=[w,h,d].map(Number);
    if(dimensions.some(value=>value<1||value>48))throw new Error('Shape dimensions are out of range.');
    if(placement==='base'&&root)placement=described.top?'above':'center';
    const namedParent=rows.get(reference?.replace(/[ _]/g,'-'));
    if(graph&&root&&!namedParent)throw new Error('The attachment parent could not be built.');
    if(placement==='tip'&&!namedParent?.bend){
      if(graph)throw new Error('Only a curved part has an attachment tip.');
      continue;
    }
    const parent=placement==='base'?null:namedParent??root;
    if(!parent&&placement!=='base')throw new Error('The first part must define the base.');
    if(described.top==='nose'&&parent&&parent.half[1]>=Math.max(parent.half[0],parent.half[2])){
      placement='above';
    }
    const halfSize=dimensions.map((n,axis)=>Math.max(.025,
      graph&&entry.dimensions[axis].relative?Math.min(.90,parent.half[axis]*n/10):n/40));
    if(shape==='section'&&!parent){
      halfSize[2]=Math.max(halfSize[2],halfSize[0]*1.35);
      halfSize[1]=Math.min(halfSize[1],halfSize[2]*.55);
    }
    if(graph){
      const {modifiers}=entry;
      const wide=modifiers.includes('wide'),thin=modifiers.includes('thin'),tall=modifiers.includes('tall');
      const long=modifiers.includes('long'),narrow=modifiers.includes('narrow');
      if(wide&&thin&&parent&&placement==='front'){
        halfSize[0]=Math.max(halfSize[0],parent.half[0]*.92);
        halfSize[2]=Math.max(halfSize[2],halfSize[0]*.55);
        halfSize[1]=Math.min(halfSize[1],Math.max(.025,Math.min(halfSize[0],halfSize[2])*.15));
      }
      if(wide&&(modifiers.includes('shallow')||modifiers.includes('low'))){
        const breadth=Math.max(.20,halfSize[0],halfSize[2]);
        halfSize[0]=breadth;
        if(bowl)halfSize[2]=breadth;
        halfSize[1]=Math.min(halfSize[1],Math.max(.075,Math.min(halfSize[0],halfSize[2])*.36));
      }
      if(tall&&thin&&!parent){
        halfSize[1]=Math.max(halfSize[1],halfSize[0]*.73);
        halfSize[2]=Math.min(halfSize[2],Math.max(.025,halfSize[0]*.15));
      }
      if(!parent&&shape==='box'&&/\b(?:horizontal long|long horizontal)\b/.test(description)){
        halfSize[0]=Math.max(...halfSize);
        halfSize[1]=Math.min(halfSize[1],Math.max(.025,halfSize[0]*.34));
        halfSize[2]=Math.min(halfSize[2],Math.max(.025,halfSize[0]*.53));
      }
      if(narrow&&long&&parent){
        halfSize[2]=Math.max(halfSize[2],parent.half[2]*.84);
        halfSize[0]=Math.min(halfSize[0],Math.max(.025,halfSize[2]*.28));
        if(placement==='above'&&!tall)halfSize[1]=Math.min(halfSize[1],Math.max(.025,halfSize[2]*.48));
      }
      if(parent&&modifiers.includes('slender')&&placement==='above'){
        halfSize[0]=Math.min(halfSize[0],parent.half[0]*.55);
        halfSize[1]=Math.max(halfSize[1],parent.half[0]*.75);
        halfSize[2]=Math.min(halfSize[2],.04);
      }
    }
    if(platform||shallowTray||combined&&!root&&bendRequest.side&&endRequest.underside){
      const minSpan=platform?.30:.22;
      halfSize[0]=Math.max(halfSize[0],minSpan);
      halfSize[2]=Math.max(halfSize[2],minSpan);
      halfSize[1]=Math.min(halfSize[1],.1,Math.min(halfSize[0],halfSize[2])*.32);
    }
    if(shape==='hook'){
      halfSize[0]=Math.max(.075,Math.min(.20,halfSize[0]));
      halfSize[1]=Math.max(.075,Math.min(.18,halfSize[1]));
      halfSize[2]=Math.min(.042,halfSize[2],halfSize[1]*.36);
    }else if(isFabricationBend(shape)){
      halfSize[0]=Math.min(.60,Math.max(.12,halfSize[0]));
      halfSize[1]=Math.min(.90,Math.max(.18,halfSize[1]));
      halfSize[2]=detail==='through'||useEnds&&!combined?Math.min(.23,halfSize[0]*.80,halfSize[1]*.80,Math.max(.09,halfSize[2])):
        Math.min(.095,halfSize[2]);
    }
    const horizontal=combined&&detail==='lens'&&/\bhorizontal\b/.test(description);
    const flatBend=combined&&detail==='through'&&shape.startsWith('elbow')&&/\b(?:lying flat|horizontal)\b/.test(description);
    if((horizontal||!root&&useEnds&&!combined&&/\bhorizontal\b/.test(description))&&shape==='cylinder'){
      const radius=Math.max(.09,Math.min(.24,...halfSize));
      halfSize.splice(0,3,radius,Math.max(.32,...halfSize),radius);
    }
    if(bendRequest.oppositeEnds&&!parent){
      const radius=Math.min(.12,Math.max(.055,Math.min(halfSize[0],halfSize[2])));
      halfSize.splice(0,3,radius,Math.min(.82,Math.max(.54,...halfSize)),radius);
    }
    if(repeat?.sideHandles&&shape==='torus'){
      halfSize[0]=Math.min(halfSize[0],.045);
      halfSize[1]=Math.max(halfSize[1],.12);
      halfSize[2]=Math.max(halfSize[2],.12);
    }
    if(!parent&&/\b(?:tall|slender|narrow)\b/.test(subject)){
      const scale=Math.min(1,halfSize[1]*.54/Math.max(halfSize[0],halfSize[2]));
      halfSize[0]=Math.max(.025,halfSize[0]*scale);
      halfSize[2]=Math.max(.025,halfSize[2]*scale);
    }
    if(shape==='roof'&&parent&&placement==='above'){
      halfSize[0]=Math.max(halfSize[0],parent.half[0]*1.12);
      halfSize[2]=Math.max(halfSize[2],parent.half[2]*1.12);
      halfSize[1]=Math.max(halfSize[1],parent.half[0]*.42);
    }
    if(shape==='dome'&&described.top&&placement==='above'){
      halfSize[1]=Math.max(.025,Math.min(halfSize[1],parent.half[1]*.64));
    }
    if(shape==='cone'&&described.top==='nose'&&placement==='above'){
      halfSize[0]=Math.max(.025,parent.half[0]*.94);
      halfSize[2]=Math.max(.025,parent.half[2]*.94);
    }
    if(parent&&described.opening){
      const axis=placement==='cut-top'?1:2;
      halfSize[axis]=Math.max(halfSize[axis],parent.half[axis]*.49);
    }
    if(described.thin&&(shape==='box'||shape==='wedge')){
      const horizontalSlab=graph&&(/\b(?:shelf|ledge|deck|board|platform|tabletop)\b/.test(name)||
        entry.modifiers.includes('wide')&&entry.modifiers.includes('thin')&&placement==='front');
      const axis=horizontalSlab||placement==='above'||placement==='below'?1:2;
      const span=Math.min(...halfSize.filter((_,index)=>index!==axis));
      halfSize[axis]=Math.min(halfSize[axis],Math.max(.025,span*.28));
    }
    if(graph&&!parent&&shape==='box'&&/\b(?:tall thin|thin tall) (?:\w+ ){0,2}(?:wall|mounting|back) plate\b/.test(description)){
      halfSize[1]=Math.max(halfSize[1],halfSize[0]*.9);
      halfSize[2]=Math.min(halfSize[2],Math.max(.025,halfSize[0]*.18));
    }
    const drop=described.lower&&parent?(shape==='wedge'?Math.max(0,parent.half[1]-halfSize[1]):parent.half[1]*.53):0;
    let anchor=drop?{...parent,at:[parent.at[0],parent.at[1]-drop,parent.at[2]]}:parent;
    if(placement==='below'&&parent?.frontCutBody){
      const body=parent.frontCutBody;
      const y=Math.max(body.at[1]-body.half[1]+halfSize[1],parent.at[1]-parent.half[1]-halfSize[1]-.03);
      anchor={...body,at:[parent.at[0],y,body.at[2]]};
      placement='front';
    }
    let tint=colors[color];
    if(combined){
      if(!root)tint=namedDetailColor(description,'bases?|plates?|pedestals?|platforms?',tint);
      else if(detail==='underside')tint=namedDetailColor(description,'shades?|covers?|shells?|hoods?',tint);
      else if(detail==='through')tint=namedDetailColor(description,'pipes?|elbows?|tubes?',tint);
      else if(detail==='lens'){
        const subjectColor=subject.split(/\W+/).find(word=>Object.hasOwn(colors,word));
        tint=namedDetailColor(description,'tubes?|barrels?',colors[subjectColor]??tint);
      }
      else if(bendRequest.side&&isFabricationBend(shape))tint=namedDetailColor(description,'arms?|necks?|stems?',tint);
    }
    const placed=attach({shape,color:repeat?.color??tint,finish:color==='wood'?'wood':undefined,
      placement,dimensions:halfSize,upturned,horizontal,flatBend,faceShift:graph?entry.faceShift:undefined,
      sections:graph?entry.sections:undefined,levelBase},anchor);
    if(!placed.length||placement==='axles'&&placed.length!==8){
      if(graph)throw new Error('The model could not build an attachment.');
      continue;
    }
    const first=placed[0];
    if(placement.startsWith('recess-')&&/\b(?:pull|grip)\b/.test(name)){
      // Bridge the cavity just behind its lip. The cutter belongs to the housing only.
      const face=placement.slice(7);
      const [axis,sign]=directional[face==='top'?'above':face];
      const span=axis===0?2:0;
      const at=first.at.slice(),size=[.025,.025,.025];
      at[axis]=anchor.at[axis]+sign*(anchor.half[axis]-.046);
      size[span]=first.size[span]+.021;
      if(first.size[3-span-axis]>.055)placed.push({shape:'box',at,size,color:colors.silver});
    }
    if(!root&&useEnds&&!combined){
      if(/\b(?:lying flat|tipped on its side)\b/.test(description))first.rotate=[-90,0,0];
      else if(/\bhorizontal\b/.test(description))first.rotate=[0,0,-90];
      first.at[1]=fabricationPartHalfExtents(first)[1];
    }
    if(placement.startsWith('cut-'))openings.push({part:placed[0],axis:placement==='cut-top'?1:2});
    const partIndex=parts.length;
    parts.push(...placed);
    if(detail){
      const bodies=scopedEnds.get(detail)??[];
      bodies.push(...placed);
      scopedEnds.set(detail,bodies);
    }
    if(parts.length>24)throw new Error('The plan contains too many parts.');
    const referencePart={at:first.at,shape:first.shape,color:first.color,rotate:first.rotate,half:fabricationPartHalfExtents(first),
      partIndex,placement,placed,anchor:parent,
      bend:isFabricationBend(first.shape)?fabricationBendAnchors(first):null,
      distance:fabricationPartDistance(first)};
    if(placement==='cut-front')referencePart.frontCutBody=parent;
    rows.set(name,referencePart);
    root??=referencePart;
  }
  if(root&&bendRequest.oppositeEnds){
    const ends=oppositeElbows(root,parts[0].color);
    parts.push(...ends);
    if(useEnds)for(const end of ends)addEndDetails(parts,end,['tip'],endRequest,description);
  }else if(root&&useEnds&&!combined){
    const sides=endRequest.through?['start','tip']:endRequest.underside?['start']:['tip'];
    addEndDetails(parts,parts[0],sides,endRequest,description);
  }
  if(combined){
    for(const [detail,bodies] of scopedEnds){
      const sides=detail==='through'?['start','tip']:detail==='underside'?['start']:['tip'];
      for(const body of bodies)addEndDetails(parts,body,sides,{...endRequest,through:detail==='through',lens:detail==='lens'},description);
    }
  }
  if(bendRequest.side&&!parts.some(part=>isFabricationBend(part.shape))){
    throw new Error('The model could not make the requested bend.');
  }
  if(root&&openTop.test(description)&&!openings.some(opening=>opening.axis===1)){
    const owner=graph?/\b(?:the|only) ([a-z]+(?: [a-z]+){0,2}) (?:has|with) an? open[- ]top\b/.exec(description)?.[1]:null;
    const words=owner?.split(' ');
    const ownerColor=words?.find(word=>Object.hasOwn(colors,word));
    const targets=words?[...rows].filter(([name,part])=>graphNoun(name)===words.at(-1)&&(!ownerColor||part.color===colors[ownerColor])):[];
    if(owner&&targets.length!==1)throw new Error('The model could not identify which part to open.');
    const housing=targets[0]?.[1]??root;
    const shape=housing.shape==='box'||housing.shape==='roof'?'box':'cylinder';
    const part=cavity({shape,size:housing.half,at:housing.at,rotate:[0,0,0],color:housing.color,subtract:true},housing,1);
    if(!part)throw new Error('The model could not make the requested opening.');
    parts.push(part);
    openings.push({part,axis:1});
  }
  if(root&&openFront.test(description)&&!openings.some(opening=>opening.axis===2)){
    const radius=Math.max(.025,Math.min(root.half[0],root.half[1])*.53);
    const part=cavity({shape:'cylinder',size:[radius,root.half[2]*.65,radius],at:root.at,
      rotate:[90,0,0],color:parts[0].color,subtract:true},root,2);
    if(!part)throw new Error('The model could not make the requested opening.');
    parts.push(part);
    openings.push({part,axis:2});
  }
  if(root){
    const [,height]=root.half;
    const radius=Math.max(.025,Math.min(root.half[0],root.half[2])*.12);
    const legHeight=Math.max(.085,combined?Math.min(.18,height*.72):height*.72);
    const defaults=[['feet','feet','cylinder',[radius,legHeight,radius]],
      ['knobs','front','cylinder',[.065,.065,.051]],['handles','sides','torus',[.056,.125,.125]]];
    for(const [name,face,shape,dimensions] of defaults){
      const count=repeatRequested(name,face,description);
      if(count&&!usedCounts.has(count.key))parts.push(...attach({shape,color:count.color??parts[0].color,
        placement:count.placement,dimensions},root));
    }
  }
  const plan=validateFabricationRecipe({parts});
  if(openings.length){
    const {sdf}=compileFabricationRecipe(plan);
    for(const {part,axis} of openings){
      const point=part.at.slice(),half=fabricationPartHalfExtents(part)[axis];
      point[axis]+=half*.8;
      if(sdf(...part.at)<=0||sdf(...point)<=0)throw new Error('The model could not clear the requested opening.');
    }
  }
  return plan;
}
