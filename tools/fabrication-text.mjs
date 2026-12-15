import {noise,sdEllipsoid,sdRoundCone,smin} from '../src/sculpt.js';

const palette={
  cobalt:[38,80,174],navy:[27,48,84],blue:[56,109,184],ivory:[239,228,196],cream:[241,222,178],
  white:[235,237,230],red:[179,49,42],orange:[205,110,44],yellow:[230,185,63],pink:[205,116,137],
  purple:[124,80,163],teal:[45,138,129],green:[48,100,56],brown:[113,70,38],black:[45,44,49],gray:[122,129,132],
};
const colorNames=new RegExp(`\\b(${Object.keys(palette).join('|')})\\b`,'gi');
const owns=(ink,pattern)=>pattern.test(ink);
const clamp=(x,lo,hi)=>Math.max(lo,Math.min(hi,x));
const cylinder=(r,y,height,rounding)=>Math.hypot(Math.max(r+rounding,0),Math.max(Math.abs(y)-height+rounding,0))+
  Math.min(Math.max(r+rounding,Math.abs(y)-height+rounding),0)-rounding;

export function textPropKind(prompt){
  const subject=prompt.split(/\b(?:with|holding|carrying|balancing|beside|near|behind|under|on top of)\b/i,1)[0];
  if(/\bbasketballs?(?:\s+prop)?\s*\W*$/i.test(subject))return 'ball';
  if(/\b(?:balls?|spheres?)\s*\W*$/i.test(subject)&&
    !/\b(?:soccer|tennis|golf|bowling|beach|cue|cricket|disco)\s+ball\b/i.test(subject))return 'ball';
  if(/\b(?:bush(?:es)?|shrubs?)\s*\W*$/i.test(subject)&&!(/\b(?:potted|planter)\b/i.test(prompt)))return 'bush';
  if(/\b(?:mugs?|tankards?)(?:\s+prop)?\s*\W*$/i.test(subject))return 'mug';
  // A species used as a material adjective can belong to another object.
  if(/\b(?:pine|fir|spruce|conifer|evergreen)(?:\s+(?:tree|sapling))?(?:\s+prop)?\s*\W*$/i.test(subject))return 'pine';
  return null;
}

function colors(prompt,part){
  const options=Array.from(prompt.matchAll(colorNames),match=>({color:palette[match[0]],index:match.index,end:match.index+match[0].length}));
  const accent=options.find(option=>part.test(prompt.slice(option.end,option.end+26)));
  return {base:options.find(option=>option!==accent)?.color,accent:accent?.color};
}

function mug(ink){
  const height=owns(ink,/\b(tall|slender)\b/)?1.02:owns(ink,/\b(short|squat|low)\b/)?.64:.80;
  const radius=owns(ink,/\b(wide|broad|squat)\b/)?.45:owns(ink,/\b(narrow|slender)\b/)?.32:.40;
  const wall=owns(ink,/\b(thick-walled|heavy)\b/)?.065:.046;
  const tube=owns(ink,/\b(thick|chunky|heavy)\b/)?.054:.042;
  const grip=owns(ink,/\b(large|oversized|big) handle\b/)?.31:.24;
  const handleless=/\b(handleless|without (?:a )?handle|no handle)\b/.test(ink);
  const y0=height*.5, centerGrip=radius-.03, gripHeight=height*.36;
  const rim=owns(ink,/\b(enamel|rim|rolled)\b/)?.035:.024;
  const {base=[54,97,168],accent=/\benamel\b/.test(ink)?palette.ivory:base}=colors(ink,/^[-\s]+(?:enamel\s+|rolled\s+|colored\s+|contrasting\s+)*rim\b/);
  const direction=/\bleft(?:-hand(?:ed)?|[- ]side)?\s+handle\b/.test(ink)?-1:1;
  const maxHandle=handleless?radius+rim:centerGrip+grip+tube;
  const bounds=[direction===1?-radius-rim-.04:-maxHandle-.04,-.04,-radius-rim-.04,
    direction===1?maxHandle+.04:radius+rim+.04,height+.065,radius+rim+.04];
  return {kind:'mug',bounds,
    sdf(x,y,z){
      const radial=Math.hypot(x,z);
      const body=cylinder(radial-radius,y-y0,y0,.046);
      const hollow=cylinder(radial-radius+wall,y-(height+.015),height-wall,.023);
      const rolled=Math.hypot(radial-radius+wall*.38,y-height+.013)-rim;
      let outer=Math.min(body,rolled);
      if(!handleless){
        const hx=direction*x-centerGrip;
        const ring=(Math.hypot(hx/grip,(y-y0)/gripHeight)-1)*Math.min(grip,gripHeight);
        const handle=Math.max(Math.hypot(ring,z)-tube,-hx-.055);
        outer=smin(outer,handle,.030);
      }
      return Math.max(outer,-hollow);
    },
    color(x,y,z){
      const radial=Math.hypot(x,z);
      return y>height-.04&&Math.abs(radial-radius)<rim+wall*.52?accent:base;
    },
  };
}

function pine(ink){
  const sparse=/\b(sparse|airy)\b/.test(ink);
  const height=1.08, broad=/\b(wide|broad|bushy)\b/.test(ink);
  const width=broad?.41:/\b(slim|narrow|skinny)\b/.test(ink)?.26:.35;
  const count=sparse?5:7, barkRadius=.045, exposed=sparse?.23:.17;
  const {base=[48,98,52],accent=[112,77,43]}=colors(ink,/^[-\s]+(?:bark|trunk)\b/);
  const tiers=Array.from({length:count},(_,i)=>{
    const t=i/(count-1);
    return {bottom:exposed+.66*t,top:Math.min(height,exposed+.66*t+.245+.04*(1-t)),
      radius:width*(1-.78*t),angle:i*1.19,teeth:i%2?8:9};
  });
  const trunk=(x,y,z)=>Math.max(-y,sdRoundCone(x,y,z,0,.026,0,.012,.94,0,barkRadius,.013));
  return {kind:'pine',bounds:[-width*1.21,-.035,-width*1.21,width*1.21,height+.035,width*1.21],
    sdf(x,y,z){
      const stem=trunk(x,y,z),r=Math.hypot(x,z);
      const angle=Math.atan2(z,x);
      let crown=1;
      for(const {bottom,top,radius,angle:offset,teeth} of tiers){
        const lobe=Math.cos(teeth*(angle+offset));
        const points=.88+.105*lobe+.044*Math.cos((teeth+5)*angle-offset)+.055*Math.sin(3*angle+offset);
        const t=clamp((y-bottom)/(top-bottom),0,1);
        const limit=radius*points*(1-t)*(1-.32*t);
        const underside=bottom+.043*(1-Math.min(r/radius,1))+.018*(1-lobe);
        const d=Math.max((r-limit)*.56,underside-y,y-top);
        crown=Math.min(crown,d);
      }
      if(Math.abs(crown)<.023)crown+=(noise(x*115,y*105,z*115)-.5)*.018;
      return Math.min(stem,crown);
    },
    color(x,y,z){
      const brown=trunk(x,y,z)<.008;
      const grain=noise(x*(brown?92:48),y*(brown?9:48),z*(brown?92:48));
      const tone=(brown ? .81 : .78)+.36*grain+(brown ? 0 : .20*y);
      return (brown?accent:base).map(channel=>clamp(Math.round(channel*tone),0,255));
    },
  };
}

function ball(ink){
  const basketball=/\bbasketballs?\b/.test(ink);
  const {base=basketball?[213,103,39]:[76,138,191],accent=[32,25,22]}=
    colors(ink,/^[-\s]+(?:panel\s+)?(?:seams?|lines?|channels?)\b/);
  const radius=.5;
  const seam=(x,y,z)=>{
    const latitude=(y-radius)/radius;
    const bend=.61*Math.sqrt(Math.max(0,1-latitude*latitude));
    return Math.min(Math.abs(y-radius),Math.abs(z),Math.abs(Math.abs(z)/radius-bend)*radius);
  };
  return {kind:'ball',bounds:[-.53,-.03,-.53,.53,1.03,.53],
    sdf(x,y,z){
      const distance=Math.hypot(x,y-radius,z)-radius;
      if(!basketball||Math.abs(distance)>.013)return distance;
      return distance+.0032*Math.max(0,1-seam(x,y,z)/.013);
    },
    color(x,y,z){
      if(!basketball)return base;
      const tone=.93+.15*noise(x*136,y*136,z*136);
      const line=clamp((seam(x,y,z)-.006)/.012,0,1);
      return base.map((channel,i)=>Math.round(accent[i]+line*(channel*tone-accent[i])));
    },
  };
}

function bush(ink){
  const height=/\b(tall|upright)\b/.test(ink) ? .86 : .60;
  const width=/\b(wide|broad|spreading)\b/.test(ink) ? .61 : .49;
  const {base=[65,116,51]}=colors(ink,/^[-\s]+(?:bark|trunk)\b/);
  const lobes=[];
  for(let row=0;row<2;row++){
    const count=row===0?9:7;
    for(let i=0;i<count;i++){
      const angle=i*2*Math.PI/count+row*.48;
      const variation=noise(i*1.41,row*.74,3.1);
      const spread=width*(row===0 ? .67 : .37)*(.88+.19*variation);
      const size=.18+.07*variation;
      lobes.push({x:Math.cos(angle)*spread,y:(row===0 ? .36 : .69)*height+.068*(variation-.5),
        z:Math.sin(angle)*spread*.83,rx:size,ry:size*(row===0 ? .82 : .94),rz:size*.94});
    }
  }
  return {kind:'bush',bounds:[-width-.13,-.027,-width-.10,width+.13,height+.16,width+.10],
    sdf(x,y,z){
      let crown=sdEllipsoid(x,y-height*.45,z,width*.75,height*.45,width*.61);
      for(const lobe of lobes){
        if(Math.abs(y-lobe.y)>lobe.ry+.12)continue;
        crown=smin(crown,sdEllipsoid(x-lobe.x,y-lobe.y,z-lobe.z,lobe.rx,lobe.ry,lobe.rz),.047);
      }
      if(Math.abs(crown)<.06){
        const grain=(noise(x*31,y*31,z*31)-.47)*.063+(noise(x*76,y*76,z*76)-.5)*.022;
        crown+=grain*(1-Math.abs(crown)/.06);
      }
      return Math.max(crown,-y);
    },
    color(x,y,z){
      const contrast=noise(x*42,y*42,z*42)*.38+noise(x*104,y*104,z*104)*.25;
      const light=.69+.20*y/height+contrast;
      return base.map((channel,i)=>clamp(Math.round(channel*light+(i===1?contrast*16:0)),0,255));
    },
  };
}

export function textFabricationRecipe(prompt){
  const kind=textPropKind(prompt), ink=prompt.toLowerCase();
  if(kind==='mug') return mug(ink);
  if(kind==='pine') return pine(ink);
  if(kind==='ball') return ball(ink);
  if(kind==='bush') return bush(ink);
  throw new Error('This prop needs the local text model.');
}
