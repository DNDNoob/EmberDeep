import {sdBox,sdEllipsoid} from '../src/sculpt.js';

const shapes=['box','ellipsoid','cylinder','cone','torus','capsule','dome','roof','wedge'];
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
      typeof part.color!=='string'||!(/^#[0-9a-f]{6}$/i.test(part.color))){
      throw new Error('The text model returned an invalid shape part.');
    }
    return {shape:part.shape,at:part.at,size:part.size,rotate:part.rotate??[0,0,0],
      color:part.color.toLowerCase(),subtract:part.subtract===true};
  });
  if(parts.every(part=>part.subtract))throw new Error('The shape plan needs at least one solid part.');
  return {parts};
}

function flatCylinder(r,y,h){
  const v=Math.abs(y)-h;
  return Math.hypot(Math.max(0,r),Math.max(0,v))+Math.min(Math.max(r,v),0);
}

function primitive(shape,[a,b,c]){
  switch(shape){
    case 'box': return {extent:[a,b,c],distance:(x,y,z)=>sdBox(x,y,z,a,b,c,.16*Math.min(a,b,c))};
    case 'ellipsoid': return {extent:[a,b,c],distance:(x,y,z)=>sdEllipsoid(x,y,z,a,b,c)};
    case 'cylinder': return {extent:[a,b,c],distance:(x,y,z)=>flatCylinder((Math.hypot(x/a,z/c)-1)*Math.min(a,c),y,b)};
    case 'cone': {
      const slope=(c-a)/(2*b), factor=1/Math.hypot(1,slope), width=Math.max(a,c);
      return {extent:[width,b,width],distance:(x,y,z)=>Math.max(
        (Math.hypot(x,z)-a-(Math.max(-b,Math.min(b,y))+b)*slope)*factor,Math.abs(y)-b)};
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

function orientPart({shape,size,rotate}){
  const [rx,ry,rz]=rotate.map(angle=>angle*Math.PI/180);
  const [sx,sy,sz]=[Math.sin(rx),Math.sin(ry),Math.sin(rz)];
  const [cx,cy,cz]=[Math.cos(rx),Math.cos(ry),Math.cos(rz)];
  // World rotation is Z * Y * X. Its transpose takes a query into part coordinates.
  const m=[cz*cy,cz*sy*sx-sz*cx,cz*sy*cx+sz*sx,
    sz*cy,sz*sy*sx+cz*cx,sz*sy*cx-cz*sx,-sy,cy*sx,cy*cx];
  const {extent,distance}=primitive(shape,size);
  const half=extent.map((_,axis)=>extent.reduce((sum,value,i)=>sum+Math.abs(m[axis*3+i])*value,0));
  return {distance,half,m};
}

export function fabricationPartHalfExtents(part){
  return orientPart(part).half;
}

function composePart(part){
  const {at:[px,py,pz],color,subtract}=part;
  const {distance,half,m}=orientPart(part);
  const rgb=subtract?null:[1,3,5].map(i=>Number.parseInt(color.slice(i,i+2),16));
  return {at:part.at,half,rgb,sdf(x,y,z){
    x-=px;y-=py;z-=pz;
    return distance(m[0]*x+m[3]*y+m[6]*z,m[1]*x+m[4]*y+m[7]*z,m[2]*x+m[5]*y+m[8]*z);
  }};
}

export function compileFabricationRecipe(recipe){
  const parts=validateFabricationRecipe(recipe).parts.map(composePart);
  const solids=parts.filter(part=>part.rgb), cuts=parts.filter(part=>!part.rgb);
  const low=[0,1,2].map(i=>Math.min(...solids.map(part=>part.at[i]-part.half[i])));
  const high=[0,1,2].map(i=>Math.max(...solids.map(part=>part.at[i]+part.half[i])));
  const size=Math.max(...high.map((end,i)=>end-low[i]));
  const margin=.04*size;
  return {kind:'generated',parts:parts.length,bounds:[...low.map(n=>n-margin),...high.map(n=>n+margin)],
    sdf(x,y,z){
      let d=Infinity;
      for(const part of solids)d=Math.min(d,part.sdf(x,y,z));
      for(const part of cuts)d=Math.max(d,-part.sdf(x,y,z));
      return d;
    },
    color(x,y,z){
      let closest=Infinity,color=solids[0].rgb;
      for(const part of solids){
        const d=part.sdf(x,y,z);
        if(d<closest){closest=d;color=part.rgb;}
      }
      for(const cut of cuts){
        if(-cut.sdf(x,y,z)>closest){
          const light=1-.61*Math.min(1,Math.max(0,-closest)/(.09*size));
          return color.map(channel=>Math.round(channel*light));
        }
      }
      return color;
    },
  };
}
