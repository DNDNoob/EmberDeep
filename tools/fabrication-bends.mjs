import {sdCapsule} from '../src/sculpt.js';
import {fabricationBoreRadius,fabricationSocketDepth} from './fabrication-ends.mjs';

export const fabricationBendShapes=['bend-left','bend-right','elbow-left','elbow-right','hook'];
export const isFabricationBend=shape=>fabricationBendShapes.includes(shape);

export function fabricationBendRequest(text){
  const oppositeEnds=/\b(?:two|2) (?:short )?(?:right[ -]angl(?:e|ed)|90[ -]degree|elbow) ends\b/i.test(text);
  const direction=/\b(?:bend(?:s|ing)?|curv(?:e|es|ing)) (?:over |towards? |to )?(?:the )?(left|right)\b|\b(left|right)[ -](?:bending|curving)\b/i.exec(text);
  return {oppositeEnds,side:direction?.[1]?.toLowerCase()??direction?.[2]?.toLowerCase()};
}

export function fabricationBend(shape,[width,rise,radius],bore){
  const sign=shape.endsWith('left')?-1:1;
  const points=shape==='hook'?[[0,0],[0,.65],[.11,.85],[.32,.97],[.60,1],[.83,.91],[.97,.70],[1,.46]]:
    shape.startsWith('elbow')?[[0,0],[0,1],[1,1]]:[[0,0],[0,.52]];
  if(shape.startsWith('bend')){
    // A straight start leads into a cubic arc whose final tangent points down.
    for(let step=1;step<=7;step++){
      const t=step/7,u=1-t;
      points.push([3*u*t*t+t*t*t,.52*u*u*u+3*1.18*u*u*t+3*1.20*u*t*t+.77*t*t*t]);
    }
  }
  const path=points.map(([x,y])=>[sign*(x*2-1)*width,(y*2-1)*rise,0]);
  const spans=path.slice(1).map((point,index)=>[...path[index],...point]);
  const extent=[width+radius,Math.max(...path.map(point=>Math.abs(point[1])))+radius,radius];
  const ends=[0,path.length-1].map((index,side)=>{
    const [x,y,z]=path[index];
    const [nx,ny,nz]=path[side?index-1:1];
    const length=Math.hypot(x-nx,y-ny,z-nz);
    return [x,y,z,(x-nx)/length,(y-ny)/length,(z-nz)/length];
  });
  const startOpen=bore==='through'||bore==='start'||bore==='both';
  const tipOpen=bore==='through'||bore==='tip'||bore==='both';
  if(!bore)return {extent,path,distance(x,y,z){
    let result=Infinity;
    for(const span of spans)result=Math.min(result,sdCapsule(x,y,z,...span,radius));
    return result;
  }};
  const inner=fabricationBoreRadius(radius),depth=fabricationSocketDepth(radius);
  return {extent,path,distance(x,y,z){
    let result=Infinity;
    let boreDistance=Infinity;
    for(let i=0;i<spans.length;i++){
      const span=spans[i];
      let field=sdCapsule(x,y,z,...span,radius);
      const end=i===0&&startOpen?ends[0]:i===spans.length-1&&tipOpen?ends[1]:null;
      if(end){
        const [ax,ay,az,nx,ny,nz]=end;
        const along=(x-ax)*nx+(y-ay)*ny+(z-az)*nz;
        field=Math.max(field,along);
        if(bore!=='through')boreDistance=Math.min(boreDistance,sdCapsule(x,y,z,
          ax-nx*depth,ay-ny*depth,az-nz*depth,ax+nx*radius,ay+ny*radius,az+nz*radius,inner));
      }
      if(bore==='through')boreDistance=Math.min(boreDistance,sdCapsule(x,y,z,...span,inner));
      result=Math.min(result,field);
    }
    return Math.max(result,-boreDistance);
  }};
}
