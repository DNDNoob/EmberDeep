import {noise,sdBox,sdEllipsoid,smin} from '../src/sculpt.js';
import {fabricationBend,fabricationBendShapes} from './fabrication-bends.mjs';
import {fabricationBoreModes,fabricationBoreRadius,fabricationSocketDepth} from './fabrication-ends.mjs';

const shapes=['box','ellipsoid','cylinder','cone','torus','capsule','dome','roof','wedge','arch','taperBox',
  'flutedCylinder','leafCluster','scoop','spindle','blade','frustum','section','drape','ovalRim','ovalMesh','rectMesh','wovenWall',
  'ribCage','perforatedShell','slottedShell','openShell','openTaper','tufts','perforatedPlate','slottedPlate',...fabricationBendShapes];
const boreShapes=['cylinder','frustum',...fabricationBendShapes];
const finishes=['wood','foliage','laced'];
const patchFaces={left:[0,-1,2,1],right:[0,1,2,1],front:[2,1,0,1],back:[2,-1,0,1],top:[1,1,0,2]};
function validVector(value,low,high){
  return Array.isArray(value)&&value.length===3&&value.every(n=>Number.isFinite(n)&&n>=low&&n<=high);
}

export function validateFabricationRecipe(recipe){
  if(!Array.isArray(recipe?.parts)||recipe.parts.length<1||recipe.parts.length>24){
    throw new Error('The text model returned an invalid shape plan.');
  }
  const parts=recipe.parts.map(part=>{
    if(!part||!shapes.includes(part.shape)||!validVector(part.at,-2,2)||!validVector(part.size,.025,1.5)||
      (part.rotate!==undefined&&!validVector(part.rotate,-180,180))||
      (part.subtract!==undefined&&typeof part.subtract!=='boolean')||
      (part.cutFor!==undefined&&(!part.subtract||!Number.isInteger(part.cutFor)||part.cutFor<0||
        !recipe.parts[part.cutFor]||recipe.parts[part.cutFor].subtract))||
      (part.bore!==undefined&&(!fabricationBoreModes.includes(part.bore)||!boreShapes.includes(part.shape)))||
      (part.finish!==undefined&&!finishes.includes(part.finish))||
      (part.straightWall!==undefined&&(!['openShell','perforatedShell','slottedShell'].includes(part.shape)||typeof part.straightWall!=='boolean'))||
      (part.patches!==undefined&&(!Array.isArray(part.patches)||part.patches.length>12||part.subtract||
        !part.patches.every(patch=>patch&&Object.hasOwn(patchFaces,patch.face)&&['window','seam'].includes(patch.kind)&&
          Array.isArray(patch.at)&&patch.at.length===2&&validVector([...patch.at,0],-1,1)&&
          Array.isArray(patch.size)&&patch.size.length===2&&validVector([...patch.size,1],.05,1)&&
          (patch.depth===undefined||Number.isFinite(patch.depth)&&patch.depth>=0&&patch.depth<=1.7))))||
      (part.shape==='section'&&(!Array.isArray(part.sections)||part.sections.length!==3||
        !part.sections.every(section=>validVector(section,1/9,1))||
        part.levelBase!==undefined&&typeof part.levelBase!=='boolean'))||
      typeof part.color!=='string'||!(/^#[0-9a-f]{6}$/i.test(part.color))){
      throw new Error('The text model returned an invalid shape part.');
    }
    return {shape:part.shape,at:part.at,size:part.size,rotate:part.rotate??[0,0,0],
      color:part.color.toLowerCase(),finish:part.finish,bore:part.bore,subtract:part.subtract===true,
      ...(part.cutFor!==undefined&&{cutFor:part.cutFor}),...(part.straightWall&&{straightWall:true}),
      ...(part.patches&&{patches:part.patches}),
      ...(part.shape==='section'&&{sections:part.sections,levelBase:part.levelBase})};
  });
  if(parts.every(part=>part.subtract))throw new Error('The shape plan needs at least one solid part.');
  return {parts};
}

function flatCylinder(r,y,h){
  const v=Math.abs(y)-h;
  return Math.hypot(Math.max(0,r),Math.max(0,v))+Math.min(Math.max(r,v),0);
}

function sectionalBody(a,b,c,sections,levelBase){
  const [rear,middle,front]=sections;
  const maxWidth=Math.max(rear[0],middle[0],front[0]);
  const maxHeight=Math.max(rear[1],middle[1],front[1]);
  return {extent:[a*maxWidth,b*maxHeight,c],distance(x,y,z){
    const end=z<0?rear:front;
    const t=Math.min(1,Math.abs(z)/c);
    const shoulder=1-.22*end[2];
    const blend=Math.min(1,t/shoulder);
    const eased=blend*blend*(3-2*blend);
    const cap=(t-shoulder)/(1-shoulder);
    const taper=cap>0?Math.sqrt(Math.max(.0001,1-cap*cap)):1;
    const width=a*(middle[0]+(end[0]-middle[0])*eased)*taper;
    const crown=b*(middle[1]+(end[1]-middle[1])*eased);
    const height=crown*taper;
    const round=Math.min(width,height)*(middle[2]+(end[2]-middle[2])*eased)*.96;
    const centerY=levelBase?crown-b*maxHeight:0;
    const dx=Math.abs(x)-width+round,dy=Math.abs(y-centerY)-height+round;
    const section=Math.hypot(Math.max(dx,0),Math.max(dy,0))+Math.min(0,Math.max(dx,dy))-round;
    return Math.max(section,Math.abs(z)-c);
  }};
}

function primitive(shape,[a,b,c],bore,sections,levelBase,straightWall){
  switch(shape){
    case 'perforatedPlate': case 'slottedPlate': {
      // Cut a repeating pattern in local coordinates, leaving a continuous outer rail.
      const pitch=Math.min(a,b)*.40;
      const radius=pitch*.27;
      const offset=n=>n-pitch*Math.round(n/pitch);
      return {extent:[a,b,c],distance(x,y,z){
        const plate=sdBox(x,y,z,a,b,c,Math.min(c*.6,.035));
        const edge=Math.max(Math.abs(x)-a+radius,Math.abs(y)-b+radius);
        const dy=shape==='slottedPlate'?Math.max(0,Math.abs(y)-b+pitch):offset(y);
        return Math.max(plate,-Math.max(edge,Math.hypot(offset(x),dy)-radius));
      }};
    }
    case 'tufts': {
      // An elliptical patch of parallel round tufts with their roots inside the backing.
      const pitch=.101;
      return {extent:[a,b,c],distance(x,y,z){
        const dx=x-pitch*Math.round(x/pitch),dy=y-pitch*Math.round(y/pitch);
        const edge=(Math.hypot(x/a,y/b)-1)*Math.min(a,b);
        const tip=Math.max(0,Math.abs(z)-c+.028);
        return Math.max(edge,Math.hypot(dx,dy,tip)-.028);
      }};
    }
    case 'ribCage': {
      const wire=Math.max(.030,Math.min(a,b,c)*.075);
      return {extent:[a+wire,b+wire,c+wire],distance(x,y,z){
        const t=Math.max(0,Math.min(1,(y+b)/(2*b)));
        const span=Math.sin(Math.PI*t)*(.46+.68*t);
        const angle=Math.atan2(z/c,x/a),r=Math.hypot(x/a,z/c);
        const tangent=r*Math.sin(angle-Math.round(angle/(Math.PI/4))*(Math.PI/4));
        return Math.hypot((r-span)*Math.min(a,c),tangent*Math.min(a,c),Math.max(0,Math.abs(y)-b))-wire;
      }};
    }
    case 'perforatedShell': case 'slottedShell': case 'openShell': case 'openTaper': {
      const radius=Math.min(a,c),thick=Math.min(b*.32,radius*.15,.045);
      const lipRadius=thick*1.12;
      return {extent:[a+lipRadius,b+lipRadius,c+lipRadius],distance(x,y,z){
        const r=Math.hypot(x/a,z/c);
        const v=(y-b)/(2*b);
        const radial=(r-1)*radius;
        const outer=shape==='openTaper'?(radial-.85*v*radius)/Math.hypot(1,.85*radius/(2*b)):
          (Math.hypot(r,v)-1)*Math.min(radius,2*b);
        const wall=straightWall?Math.min(Math.abs(radial),Math.max(radial,y+b)):Math.abs(outer);
        let shell=Math.max(wall-thick,Math.abs(y)-b);
        // The rolled lip stays solid even where the pattern reaches the rim.
        const lip=Math.hypot(radial,y-b)-lipRadius;
        shell=Math.min(shell,lip);
        if(shell>thick||shape==='openShell'||shape==='openTaper')return shell;
        const theta=Math.atan2(z/c,x/a),t=(y+b)/(2*b);
        const row=Math.round(t*4.8);
        const n=14,phase=theta*n/(2*Math.PI)+(shape==='slotted'?0:row*.5);
        const du=(phase-Math.round(phase))*2*Math.PI*Math.max(.18,r)*radius/n;
        const dv=(t-row/4.8)*2*b;
        if(shape==='slotted'){
          shell=Math.max(shell,Math.min(radius*.085-Math.abs(du),b*.65-Math.abs(y)));
        }else if(row>=1&&row<=4){
          const hole=Math.min(radius*.125,b*.145);
          shell=Math.max(shell,hole-Math.hypot(du,dv));
        }
        return shell;
      }};
    }
    case 'drape': return {extent:[a,b+.14*c+.024*Math.hypot(1,4*b/a),c],distance(x,y,z){
      const u=Math.min(1,Math.abs(x)/a);
      const width=c*(1-.38*u*u);
      const v=Math.min(1,Math.abs(z)/width);
      const sag=b*(2*u*u-1)+.14*c*v*v;
      return Math.max(Math.abs(x)-a,Math.abs(z)-width,Math.abs(y-sag)/Math.hypot(1,4*b*u/a)-.024);
    }};
    case 'ovalRim': return {extent:[a+c,b+c,c],distance:(x,y,z)=>
      Math.hypot((Math.hypot(x/a,y/b)-1)*Math.min(a,b),z)-c};
    case 'ovalMesh': case 'rectMesh': {
      const pitch=Math.max(.105,Math.min(a,b)*.36);
      const gap=n=>n-pitch*Math.round(n/pitch);
      return {extent:[a,b,c],distance(x,y,z){
        const edge=shape==='ovalMesh'?(Math.hypot(x/a,y/b)-1)*Math.min(a,b):Math.max(Math.abs(x)-a,Math.abs(y)-b);
        return Math.max(edge,Math.hypot(Math.min(Math.abs(gap(x)),Math.abs(gap(y))),z)-c);
      }};
    }
    case 'wovenWall': return {extent:[a+.035,b,c+.035],distance(x,y,z){
      const t=Math.max(-1,Math.min(1,y/b)), radius=Math.min(a,c);
      const wall=(Math.hypot(x/a,z/c)-(.86+.14*t))*radius;
      const angle=Math.atan2(z/c,x/a);
      const warp=Math.sin(10*angle)*radius*.095;
      const weft=Math.sin(Math.PI*3*y/b)*b/(3*Math.PI);
      return Math.max(Math.abs(y)-b,Math.min(Math.hypot(warp,wall)-.028,Math.hypot(weft,wall)-.024));
    }};
    case 'section': return sectionalBody(a,b,c,sections,levelBase);
    case 'bend-left':case 'bend-right':case 'elbow-left':case 'elbow-right':case 'hook':return fabricationBend(shape,[a,b,c],bore);
    case 'box': return {extent:[a,b,c],distance:(x,y,z)=>sdBox(x,y,z,a,b,c,.16*Math.min(a,b,c))};
    case 'taperBox': {
      const bevel=Math.min(a,b,c)*.22;
      return {extent:[a,b,c],distance:(x,y,z)=>{
        const taper=.82+.18*Math.min(1,Math.max(-1,y/b));
        return sdBox(x,y,z,a*taper,b,c*taper,bevel);
      }};
    }
    case 'arch': {
      const rise=Math.min(a,b*1.35),spring=b-rise;
      return {extent:[a,b,c],distance:(x,y,z)=>Math.max(
        (Math.hypot(x/a,Math.max(0,y-spring)/rise)-1)*Math.min(a,rise),-y-b,Math.abs(z)-c)};
    }
    case 'ellipsoid': return {extent:[a,b,c],distance:(x,y,z)=>sdEllipsoid(x,y,z,a,b,c)};
    case 'flutedCylinder': return {extent:[a,b,c],distance:(x,y,z)=>{
      const t=Math.min(1,Math.max(0,.5+y/(2*b)));
      const rib=.96+.04*Math.cos(18*Math.atan2(z/c,x/a));
      return flatCylinder((Math.hypot(x/a,z/c)-rib*(.86+.14*t))*Math.min(a,c),y,b);
    }};
    case 'scoop': return {extent:[a,b,c],distance:(x,y,z)=>{
      const height=Math.max(0,Math.min(1,.5+y/(2*b)));
      const width=a*Math.min(1,.17+2.05*Math.sqrt(height));
      const bend=c*(x*x/(a*a)-.38*height);
      return Math.max(Math.abs(y)-b,Math.abs(x)-width,Math.abs(z-bend)-c*.31);
    }};
    case 'blade': {
      const radius=.58*Math.min(a,b,c);
      return {extent:[a*1.26,b,c],distance:(x,y,z)=>{
        const span=Math.max(0,Math.min(1,.5+y/(2*b)));
        const sweep=a*.26*span*span;
        return sdBox(x-sweep,y,z,a*(.59+.41*span),b,c,radius);
      }};
    }
    case 'spindle': {
      const r=(b+c)*.5, radius=(a*a+r*r)/(2*r);
      return {extent:[a,r,r],distance:(x,y,z)=>Math.hypot(x,Math.hypot(y,z)+radius-r)-radius};
    }
    case 'leafCluster': {
      const smoothing=.07*Math.min(a,b,c);
      return {extent:[a*1.08,b*1.13,c*1.08],distance:(x,y,z)=>{
        let field=sdEllipsoid(x,y,z,a*.79,b*.79,c*.79);
        field=smin(field,sdEllipsoid(x+a*.4,y-b*.12,z+c*.17,a*.61,b*.78,c*.71),smoothing);
        field=smin(field,sdEllipsoid(x-a*.36,y+b*.20,z-c*.22,a*.65,b*.70,c*.67),smoothing);
        field=smin(field,sdEllipsoid(x-a*.08,y-b*.48,z+c*.24,a*.58,b*.63,c*.62),smoothing);
        return Math.abs(field)<.032?field+(noise(x*51,y*53,z*48)-.5)*.037:field;
      }};
    }
    case 'cylinder': {
      const ra=fabricationBoreRadius(a),rc=fabricationBoreRadius(c);
      const depth=Math.min(b*.8,fabricationSocketDepth(Math.min(a,c)));
      return {extent:[a,b,c],distance(x,y,z){
        const body=flatCylinder((Math.hypot(x/a,z/c)-1)*Math.min(a,c),y,b);
        if(!bore)return body;
        const radial=(Math.hypot(x/ra,z/rc)-1)*Math.min(ra,rc);
        if(bore==='through')return Math.max(body,-flatCylinder(radial,y,b+.025));
        const innerY=bore==='both'?Math.abs(y):bore==='start'?-y:y;
        return Math.max(body,-Math.max(radial,b-depth-innerY));
      }};
    }
    case 'cone': case 'frustum': {
      const slope=(c-a)/(2*b), factor=1/Math.hypot(1,slope), width=Math.max(a,c);
      const floor=bore==='start'||bore==='both'||bore==='through'?-b-.025:-b+.04;
      const ceiling=bore==='tip'||bore==='both'||bore==='through'?b+.025:b-.04;
      return {extent:[width,b,width],distance(x,y,z){
        const radius=a+(Math.max(-b,Math.min(b,y))+b)*slope;
        const radial=Math.hypot(x,z);
        const body=Math.max((radial-radius)*factor,Math.abs(y)-b);
        if(!bore)return body;
        return Math.max(body,-Math.max((radial-fabricationBoreRadius(radius))*factor,floor-y,y-ceiling));
      }};
    }
    case 'torus': return {extent:[a+b,b,a+b],distance:(x,y,z)=>Math.hypot(Math.hypot(x,z)-a,y)-b};
    case 'capsule': return {extent:[a,a+b,a],distance:(x,y,z)=>Math.hypot(x,Math.max(0,Math.abs(y)-b),z)-a};
    case 'dome': return {extent:[a,b,c],distance:(x,y,z)=>Math.max(sdEllipsoid(x,y+b,z,a,2*b,c),-y-b)};
    case 'roof': {
      const slope=1/Math.hypot(1/a,1/(2*b));
      return {extent:[a,b,c],distance:(x,y,z)=>Math.max((Math.abs(x)/a+(y+b)/(2*b)-1)*slope,-y-b,Math.abs(z)-c)};
    }
    case 'wedge': {
      const slope=b*.84/a, normal=1/Math.hypot(1,slope);
      return {extent:[a,b,c],distance:(x,y,z)=>Math.max(
        Math.abs(x)-a,-y-b,Math.abs(z)-c,(y+.84*b+slope*(x-a))*normal)};
    }
  }
}

function orientPart({shape,size,rotate,bore,sections,levelBase,straightWall}){
  const [rx,ry,rz]=rotate.map(angle=>angle*Math.PI/180);
  const [sx,sy,sz]=[Math.sin(rx),Math.sin(ry),Math.sin(rz)];
  const [cx,cy,cz]=[Math.cos(rx),Math.cos(ry),Math.cos(rz)];
  // World rotation is Z * Y * X. Its transpose takes a query into part coordinates.
  const m=[cz*cy,cz*sy*sx-sz*cx,cz*sy*cx+sz*sx,
    sz*cy,sz*sy*sx+cz*cx,sz*sy*cx-cz*sx,-sy,cy*sx,cy*cx];
  const {extent,distance,path}=primitive(shape,size,bore,sections,levelBase,straightWall);
  const half=extent.map((_,axis)=>extent.reduce((sum,value,i)=>sum+Math.abs(m[axis*3+i])*value,0));
  return {distance,extent,half,m,path};
}

export function fabricationPartHalfExtents(part){
  return orientPart(part).half;
}

function partWorldPoint(part,m,[x,y,z]){
  return part.at.map((at,axis)=>at+m[axis*3]*x+m[axis*3+1]*y+m[axis*3+2]*z);
}

export function fabricationBendAnchors(part){
  const {m,path}=orientPart(part);
  if(!path)return null;
  return {start:partWorldPoint(part,m,path[0]),next:partWorldPoint(part,m,path[1]),
    tip:partWorldPoint(part,m,path.at(-1)),previous:partWorldPoint(part,m,path.at(-2))};
}

export function fabricationEndFrame(part,side){
  if(!boreShapes.includes(part.shape))return null;
  const {m,path}=orientPart(part);
  const start=side==='start';
  const sign=start?-1:1;
  const point=path?(start?path[0]:path.at(-1)):[0,sign*part.size[1],0];
  const inward=path?(start?path[1]:path.at(-2)):[0,0,0];
  const at=partWorldPoint(part,m,point);
  const behind=partWorldPoint(part,m,inward);
  const delta=at.map((v,i)=>v-behind[i]);
  const length=Math.hypot(...delta);
  const radius=path?part.size[2]:part.shape==='frustum'?part.size[start?0:2]:Math.min(part.size[0],part.size[2]);
  return {at,normal:delta.map(value=>value/length),radius};
}

function composePart(part){
  const {at:[px,py,pz],color,finish,shape,subtract}=part;
  const {distance,extent,half,m}=orientPart(part);
  const rgb=subtract?null:[1,3,5].map(i=>Number.parseInt(color.slice(i,i+2),16));
  const toLocal=(x,y,z)=>{
    x-=px;y-=py;z-=pz;
    return [m[0]*x+m[3]*y+m[6]*z,m[1]*x+m[4]*y+m[7]*z,m[2]*x+m[5]*y+m[8]*z];
  };
  const patches=part.patches?.map(patch=>({...patch,axes:patchFaces[patch.face]}));
  return {at:part.at,half,rgb,finish,shape,material:color+'/'+(finish??''),wood:finish==='wood'&&shape==='box',patches,toLocal,extent,distance,matrix:m,sdf(x,y,z){
    x-=px;y-=py;z-=pz;
    return distance(m[0]*x+m[3]*y+m[6]*z,m[1]*x+m[4]*y+m[7]*z,m[2]*x+m[5]*y+m[8]*z);
  }};
}

export function fabricationPartDistance(part){
  return composePart(part).sdf;
}

function woodTone(part,x,y,z){
  const alongX=(x-part.at[0])/part.half[0];
  const alongZ=(z-part.at[2])/part.half[2];
  const across=Math.abs(alongZ)>Math.abs(alongX)?alongX:alongZ;
  const along=(y-part.at[1])/part.half[1];
  const boards=(across+1)*2;
  const seam=1-.18*Math.max(0,1-12*Math.abs(boards-Math.round(boards)));
  const grain=Math.sin(49*across+2*Math.sin(6*along))+Math.sin(102*across+along*2)*.35;
  return seam*(1+.065*grain+.04*Math.cos(Math.floor(boards)*3));
}

function spindleColor(part,x,y,z){
  const position=Math.abs(x-part.at[0])/part.half[0];
  const centerline=Math.abs(z-part.at[2]);
  const top=y>part.at[1]+part.half[1]*.64;
  const stitch=Math.abs((x+.018)/.043-Math.round((x+.018)/.043));
  if(position>.64&&position<.75||top&&position<.34&&(centerline<.016||centerline<.069&&stitch<.23))return [233,225,208];
  const tint=.90+.17*noise(x*133,y*142,z*124);
  return part.rgb.map(channel=>Math.round(channel*tint));
}

function surfacePatchAt(part,x,y,z,cell,outlines){
  if(!part.patches?.length)return null;
  const local=part.toLocal(x,y,z);
  let surface=null;
  for(const {kind,axes:[axis,sign,u,v],at,size,depth=0} of part.patches){
    if(sign*local[axis]<0)continue;
    const du=local[u]-at[0]*part.extent[u],dv=local[v]-at[1]*part.extent[v];
    const hu=size[0]*part.extent[u],hv=size[1]*part.extent[v];
    const radius=Math.min(hu,hv)*.20;
    const a=Math.abs(du)-hu+radius,b=Math.abs(dv)-hv+radius;
    const edge=Math.hypot(Math.max(0,a),Math.max(0,b))+Math.min(0,Math.max(a,b))-radius;
    const mask=kind==='window'?edge:Math.abs(edge)-Math.max(cell*(depth?1.02:.78),Math.min(hu,hv)*.085);
    if(mask>(outlines?cell*4:cell*.48))continue;
    const offset=local.slice();
    offset[axis]+=sign*cell*.4;
    const facing=part.distance(...offset)-part.distance(...local);
    if(facing<cell*.13)continue;
    if(outlines&&facing>=cell*.215){
      const channel=kind==='window'?0:1;
      if(outlines[channel+2]===0||Math.abs(edge)<Math.abs(outlines[channel])){
        outlines[channel]=edge;
        outlines[channel+2]=255;
      }
    }
    if(!surface&&mask<=cell*.48){
      surface={kind,mask,depth,axis,sign,gradient:Math.max(0,dv/hv)};
      if(!outlines)return surface;
    }
  }
  return surface;
}

export function compileFabricationRecipe(recipe,resolution=72){
  const definitions=validateFabricationRecipe(recipe).parts;
  const parts=definitions.map(composePart);
  const solids=parts.filter(part=>part.rgb),cuts=[];
  for(let i=0;i<parts.length;i++){
    if(parts[i].rgb)continue;
    const target=definitions[i].cutFor;
    if(target===undefined)cuts.push(parts[i]);
    else (parts[target].cutouts??=[]).push(parts[i]);
  }
  const low=[0,1,2].map(i=>Math.min(...solids.map(part=>part.at[i]-part.half[i])));
  const high=[0,1,2].map(i=>Math.max(...solids.map(part=>part.at[i]+part.half[i])));
  const size=Math.max(...high.map((end,i)=>end-low[i]));
  const margin=.04*size;
  const fillet=.013*size;
  const cell=(size+2*margin)/(resolution-1);
  const hasDetails=solids.some(part=>part.patches?.length);
  for(const part of solids)part.recess=part.patches?.some(patch=>patch.depth);
  function samplePart(part,x,y,z){
    const d=part.sdf(x,y,z);
    if(!part.recess||d>cell*.7||d<-cell*2.4)return d;
    const patch=surfacePatchAt(part,x,y,z,cell);
    if(!patch?.depth||patch.mask>=0)return d;
    const depth=patch.depth*cell*Math.min(1,-patch.mask/(cell*.76));
    const point=part.toLocal(x,y,z);
    // Require enough uncut material under the groove before displacing the surface.
    const distance=depth+cell*.68+Math.max(0,d);
    point[patch.axis]-=patch.sign*distance;
    if(part.distance(...point)>-cell*.35)return d;
    if(cuts.length||part.cutouts){
      const world=partWorldPoint(part,part.matrix,point);
      if(cuts.some(cut=>cut.sdf(...world)<cell*.38)||part.cutouts?.some(cut=>cut.sdf(...world)<cell*.38))return d;
    }
    return d+depth;
  }
  function cutSample(part,x,y,z){
    let d=samplePart(part,x,y,z);
    if(part.cutouts)for(const cut of part.cutouts)d=Math.max(d,-cut.sdf(x,y,z));
    return d;
  }
  function surfaceAppearance(x,y,z,withOutlines=false){
    let closest=Infinity,surface=solids[0];
    for(const part of solids){
      const d=cutSample(part,x,y,z);
      if(d<closest){closest=d;surface=part;}
    }
    let light=surface.wood?woodTone(surface,x,y,z):1;
    if(surface.shape==='openShell'||surface.shape==='perforatedShell'||surface.shape==='slottedShell'||surface.shape==='openTaper'){
      const [u,v,w]=surface.toLocal(x,y,z);
      const radial=Math.hypot(u/surface.extent[0],w/surface.extent[2]);
      const depth=Math.min(1,Math.max(0,(surface.extent[1]-v)/surface.extent[1]));
      // The inner surface faces the axis. Shade its recess without darkening the exterior.
      if(surface.distance(u*.96,v,w*.96)>surface.distance(u,v,w))light*=1-.46*depth;
      else if(radial>.88&&depth<.12)light*=1.06;
    }
    if(surface.finish==='foliage')light*=.79+.37*noise(x*37,y*35,z*33);
    let cutSurface=false;
    const original=surface.cutouts?samplePart(surface,x,y,z):closest;
    for(const cut of surface.cutouts?[...cuts,...surface.cutouts]:cuts){
      if(-cut.sdf(x,y,z)>original){
        cutSurface=true;
        light*=1-.61*Math.min(1,Math.max(0,-original)/(.09*size));
        break;
      }
    }
    let color=surface.finish==='laced'?spindleColor(surface,x,y,z):surface.rgb;
    if(surface.shape==='drape'){
      const [u,,v]=surface.toLocal(x,y,z);
      const span=u/surface.extent[0],width=surface.extent[2]*(1-.38*span*span);
      const band=Math.abs(v)/width;
      if(band>.68&&band<.82)color=color.map((channel,i)=>Math.round(channel*[.38,.59,.66][i]));
    }
    const outline=withOutlines?[4*cell,4*cell,0,0]:null;
    const patch=cutSurface?null:surfacePatchAt(surface,x,y,z,cell,outline);
    let gloss=0;
    if(patch){
      const ink=patch.kind==='window'?[29,51,70].map(channel=>channel+Math.round(17*patch.gradient)):[24,26,31];
      const opacity=Math.max(0,Math.min(1,.52-patch.mask/cell));
      color=color.map((channel,i)=>Math.round(channel+(ink[i]-channel)*opacity));
      if(patch.kind==='window'&&patch.depth)gloss=Math.round(255*opacity);
    }
    if(outline){
      for(let i=0;i<2;i++)outline[i]=Math.round(Math.max(0,Math.min(255,(outline[i]/cell+4)*255/8)));
    }
    return {color:light===1?color:color.map(channel=>Math.round(channel*light)),gloss,outline};
  }
  return {kind:'generated',parts:parts.length,bounds:[...low.map(n=>n-margin),...high.map(n=>n+margin)],
    appearance:hasDetails?(x,y,z)=>surfaceAppearance(x,y,z,true):undefined,
    sdf(x,y,z){
      let d=Infinity,material;
      for(const part of solids){
        const sample=cutSample(part,x,y,z);
        if(material===part.material&&Math.abs(d-sample)<fillet)d=smin(d,sample,fillet);
        else if(sample<d){d=sample;material=part.material}
      }
      for(const part of cuts)d=Math.max(d,-part.sdf(x,y,z));
      return d;
    },
    color(x,y,z){
      return surfaceAppearance(x,y,z).color;
    },
  };
}
