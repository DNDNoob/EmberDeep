import {TAU} from '../src/lib/math.js';

export function repeatFabricationPart(part,{center,axis,count,radius,levelRadius=radius,upright=false,phase=0}){
  return Array.from({length:count},(_,index)=>{
    const angle=(index/count+phase)*TAU;
    const degrees=index*360/count;
    const spin=degrees>180?degrees-360:degrees;
    const [x,y,z]=center;
    const radialX=Math.sin(angle)*radius;
    const radialSpan=Math.cos(angle)*levelRadius;
    return {...part,at:axis==='top'?[x+radialX,y,z+radialSpan]:[x+radialX,y+radialSpan,z],
      rotate:upright?part.rotate:axis==='top'?[90,spin,0]:[0,0,-spin]};
  });
}

export function repeatAlong(part,{axis,count,span,lengthAxis}){
  return Array.from({length:count},(_,index)=>{
    const fraction=index/(count-1);
    const at=part.at.map((value,i)=>i===axis?value+(fraction-.5)*span:value);
    const size=part.size.map((value,i)=>i===lengthAxis?value*(1.25-.5*fraction):value);
    return {...part,at,size};
  });
}

const crosspieces=/\b(?:rungs|crossbars|crosspieces)\b/;
const supports=/\b(?:parallel members|side rails|rails|legs|uprights)\b/;
const spacedBars=/\b(?:bars|pickets|slats)\b/;
const frame=/\b(?:frame|barrier|enclos(?:e|ure)|posts)\b/;
const openBarrier=/\bbarrier\b/;
const solidBarrier=/\b(?:solid|privacy|sheet)\b/;
const pitched=/\b(?:tuned|chromatic|different lengths|varying lengths|graded lengths)\b/;

// Match relationships between physical parts supplied by the brief and the planner.
export function composeFabricationBars(evidence,prompt,tint){
  const explicitCount=/\b([3-9]|10|three|four|five|six|seven|eight|nine|ten) (?:\w+ ){0,2}(?:rungs|crossbars|bars|slats|pickets)\b/i.exec(prompt)?.[1]?.toLowerCase();
  const count=({three:3,four:4,five:5,six:6,seven:7,eight:8,nine:9,ten:10})[explicitCount]??Number(explicitCount);
  const metal='#83929e',wood='#a47046';
  const rail=(at,size)=>({shape:'box',at,size,color:tint??metal});
  if(crosspieces.test(evidence)&&supports.test(evidence)){
    const height=.94,width=.255;
    const side=rail([0,height,0],[.035,height,.039]);
    const rung={shape:'capsule',at:[0,height,0],size:[.032,width,.032],rotate:[0,0,90],color:tint??'#536472'};
    return [...repeatAlong(side,{axis:0,count:2,span:2*width}),
      ...repeatAlong(rung,{axis:1,count:count||7,span:1.46})];
  }
  if(spacedBars.test(evidence)&&pitched.test(evidence)){
    const rest={...rail([0,.055,0],[.65,.055,.038]),color:'#413d3a'};
    const keys=count||8;
    const bar={shape:'box',at:[0,.135,0],size:[.47/keys,.034,.32],color:tint??wood,finish:'wood'};
    const bars=repeatAlong(bar,{axis:0,count:keys,span:1.13,lengthAxis:2});
    return [...repeatAlong(rest,{axis:2,count:2,span:.37}),
      ...bars.map((part,i)=>i%2?{...part,color:tint??'#c18750'}:part)];
  }
  if(frame.test(evidence)&&(spacedBars.test(evidence)||openBarrier.test(evidence)&&!solidBarrier.test(evidence))){
    const side=rail([0,.50,0],[.045,.50,.043]);
    const cross=rail([0,.52,0],[.65,.035,.035]);
    const upright=rail([0,.52,0],[.025,.36,.026]);
    return [...repeatAlong(side,{axis:0,count:2,span:1.23}),
      ...repeatAlong(cross,{axis:1,count:2,span:.73}),
      ...repeatAlong(upright,{axis:0,count:count||7,span:1.04})];
  }
  return null;
}
