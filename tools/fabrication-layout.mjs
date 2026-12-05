import {fabricationPartHalfExtents,validateFabricationRecipe} from './fabrication-recipe.mjs';
import {repeatFabricationPart} from './fabrication-patterns.mjs';

const colors={
  red:'#b53028',orange:'#df6b29',yellow:'#e6b638',cream:'#eee3c4',white:'#eeeee5',
  brown:'#895234',wood:'#a47046',green:'#438844',teal:'#22898e',blue:'#315ca8',
  purple:'#714ca9',pink:'#ca7599',black:'#23262d',gray:'#555d67',silver:'#a0a7ad',gold:'#ca9b3a',
};
const shapes='box|sphere|ellipsoid|cylinder|cone|dome|roof|torus|capsule|wedge|arch|spindle|scoop|blade';
const placements='base|above|below|left|right|front|back|sides|ends|feet|corners|cut-front|cut-top|center|radial-(?:front|top)(?:-[2-8])?';
const rowPattern=new RegExp(
  `^([a-z][a-z0-9_-]{0,23})\\s+(${shapes})\\s+(${Object.keys(colors).join('|')})\\s+(\\d{1,2})\\s+(\\d{1,2})\\s+(\\d{1,2})\\s+(${placements})(?:\\s+([a-z][a-z0-9_-]{0,23}(?: [a-z][a-z0-9_-]{0,23}){0,2}))?$`);
const directional={left:[0,-1],right:[0,1],front:[2,1],back:[2,-1],above:[1,1],below:[1,-1]};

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

function attach(row,parent){
  const {shape,dimensions,color,finish,placement}=row;
  const face=directional[placement];
  let axis=face?.[0]??1;
  if(placement==='ends')axis=parent.half.indexOf(Math.max(...parent.half));
  if(placement==='sides')axis=0;
  if(placement==='cut-front')axis=2;
  // Stacked parts and feet stay upright. Radial pieces on a face point out of it.
  const depthwiseWedge=shape==='wedge'&&axis===2;
  const size=depthwiseWedge?[dimensions[2],dimensions[1],dimensions[0]]:dimensions;
  const part={...orientShape(shape,size,axis),color,finish,subtract:placement.startsWith('cut-')};
  if(depthwiseWedge)part.rotate[1]=-90;
  const half=fabricationPartHalfExtents(part);
  if(!parent)return [{...part,at:[0,half[1],0]}];
  const at=parent.at.slice();
  const radial=/^radial-(front|top)(?:-([2-8]))?$/.exec(placement);
  if(radial){
    const [,face,count='4']=radial;
    const normal=face==='front'?2:1;
    at[normal]+=parent.half[normal]+half[2]*.45;
    return repeatFabricationPart(part,{center:at,axis:face,count:Number(count),radius:half[1]*.70});
  }
  if(placement==='center')return [{...part,at}];
  if(part.subtract){
    // Put most of the cavity behind the face, leaving the cut visibly open.
    at[axis]+=parent.half[axis]-half[axis]*.63;
    return [{...part,at}];
  }
  const joint=Math.min(.075,half[axis]*.36,parent.half[axis]*.38);
  const offset=parent.half[axis]+half[axis]-joint;
  if(face){
    at[axis]+=face[1]*offset;
    if(shape==='wedge'&&face[1]<0)part.rotate[1]+=180;
    return [{...part,at}];
  }
  if(placement==='sides'||placement==='ends'){
    return [-1,1].map(sign=>({...part,
      rotate:shape==='wedge'&&sign<0?[0,part.rotate[1]+180,0]:part.rotate,
      at:at.map((value,i)=>i===axis?value+sign*offset:value)}));
  }
  const edgeX=Math.max(0,(parent.half[0]-half[0])*.79);
  const edgeZ=Math.max(0,(parent.half[2]-half[2])*.77);
  const levels=placement==='corners'?[-edgeZ,edgeZ]:[0];
  return [-edgeX,edgeX].flatMap(x=>levels.map(z=>({...part,at:[at[0]+x,at[1]-offset,at[2]+z]})));
}

const wordShape={spherical:'sphere',cylindrical:'cylinder',conical:'cone',domed:'dome',peaked:'roof',
  rounded:'ellipsoid',round:'sphere',oval:'ellipsoid',rectangular:'box',boxy:'box',triangular:'wedge',swept:'wedge'};
const words=Object.keys(wordShape).join('|');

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

export function readFabricationLayout(text,prompt=''){
  if(typeof text!=='string'||text.length>6500)throw new Error('Invalid shape plan length.');
  const rows=new Map(),parts=[];
  const description=prompt.toLowerCase();
  const subject=description.split(/\b(?:with|and)\b/,1)[0];
  const block=text.match(/```[^\r\n]*\r?\n([\s\S]+?)```/)?.[1]??text;
  let root;
  for(const line of block.toLowerCase().split(/\r?\n/)){
    const trimmed=line.trim().replace(/^[-*]\s+|^\d+\.\s+/,'').replace(/\bdark\s*gray\b/g,'gray');
    const match=rowPattern.exec(trimmed.replace(new RegExp(`^([a-z][\\w-]*(?: [a-z][\\w-]*){1,2}) (?=${shapes} )`),
      name=>name.trim().replaceAll(' ','-')+' '));
    if(!match)continue;
    const [,rawName,rawShape,color,w,h,d,rawPlacement,reference]=match;
    const name=rawName.replaceAll('_','-');
    if(rows.has(name))continue;
    const described=describePart(name,rawShape,rawPlacement,description);
    let {shape,placement}=root?described:{shape:described.shape,placement:'base'};
    const dimensions=[w,h,d].map(Number);
    if(dimensions.some(value=>value<1||value>48))throw new Error('Shape dimensions are out of range.');
    if(placement==='base'&&root)placement=described.top?'above':'center';
    const parent=placement==='base'?null:rows.get(reference?.replace(/[ _]/g,'-'))??root;
    if(!parent&&placement!=='base')throw new Error('The first part must define the base.');
    if(described.top==='nose'&&parent&&parent.half[1]>=Math.max(parent.half[0],parent.half[2])){
      placement='above';
    }
    const halfSize=dimensions.map(n=>Math.max(.025,n/40));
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
      const axis=placement==='above'||placement==='below'?1:2;
      const span=Math.min(...halfSize.filter((_,index)=>index!==axis));
      halfSize[axis]=Math.min(halfSize[axis],Math.max(.025,span*.28));
    }
    const drop=described.lower&&parent?(shape==='wedge'?Math.max(0,parent.half[1]-halfSize[1]):parent.half[1]*.53):0;
    let anchor=drop?{...parent,at:[parent.at[0],parent.at[1]-drop,parent.at[2]]}:parent;
    if(placement==='below'&&parent?.frontCutBody){
      const body=parent.frontCutBody;
      const y=Math.max(body.at[1]-body.half[1]+halfSize[1],parent.at[1]-parent.half[1]-halfSize[1]-.03);
      anchor={...body,at:[parent.at[0],y,body.at[2]]};
      placement='front';
    }
    const placed=attach({shape,color:colors[color],finish:color==='wood'?'wood':undefined,placement,dimensions:halfSize},anchor);
    parts.push(...placed);
    if(parts.length>24)throw new Error('The plan contains too many parts.');
    const first=placed[0];
    const referencePart={at:first.at,half:fabricationPartHalfExtents(first)};
    if(placement==='cut-front')referencePart.frontCutBody=parent;
    rows.set(name,referencePart);
    root??=referencePart;
  }
  return validateFabricationRecipe({parts});
}
