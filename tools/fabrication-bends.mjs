import {sdCapsule} from '../src/sculpt.js';

export const fabricationBendShapes=['bend-left','bend-right','elbow-left','elbow-right'];
export const isFabricationBend=shape=>fabricationBendShapes.includes(shape);

export function fabricationBendRequest(text){
  const oppositeEnds=/\b(?:two|2) (?:short )?(?:right[ -]angl(?:e|ed)|90[ -]degree|elbow) ends\b/i.test(text);
  const direction=/\b(?:bend(?:s|ing)?|curv(?:e|es|ing)) (?:over |towards? |to )?(?:the )?(left|right)\b|\b(left|right)[ -](?:bending|curving)\b/i.exec(text);
  return {oppositeEnds,side:direction?.[1]?.toLowerCase()??direction?.[2]?.toLowerCase()};
}

export function fabricationBend(shape,[width,rise,radius]){
  const sign=shape.endsWith('left')?-1:1;
  const points=shape.startsWith('elbow')?[[0,0],[0,1],[1,1]]:[[0,0],[0,.52]];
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
  return {extent,path,distance(x,y,z){
    let result=Infinity;
    for(const span of spans)result=Math.min(result,sdCapsule(x,y,z,...span,radius));
    return result;
  }};
}
