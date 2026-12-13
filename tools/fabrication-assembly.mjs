// Complete a noisy four-part inventory from joint evidence. Inputs are
// binary physical cues. There is no prompt index or lookup of assemblies.
import weights from './fabrication-data/assembly-weights.json' with {type:'json'};
import {decodeGeometry} from './fabrication-cues.mjs';
import {fabricationColors} from './fabrication-layout.mjs';
import {repeatAlong,repeatFabricationPart} from './fabrication-patterns.mjs';
import {shaft} from './fabrication-components.mjs';
import {validateFabricationRecipe} from './fabrication-recipe.mjs';
import {clamp} from '../src/lib/math.js';

export function inferAssembly(names,definition,title){
  const evidence=[definition,...names].join('; ').toLowerCase();
  const words=evidence.replace(/\b(?:without|no) [^,;.]+/g,'').match(/[a-z]+/g)??[];
  const modifiers=title.toLowerCase().match(/\b(?:tall|low|short|long|wide|deep|high|shallow)\b/g)??[];
  const cues=new Set([...words,...modifiers].filter(w=>Object.hasOwn(weights.vocab,w)));
  if(cues.size<2)return null;
  const values=decodeGeometry(weights,cues);
  const logits=values.splice(0,weights.roots.length);
  const best=Math.max(...logits);
  const confidence=1/logits.reduce((a,b)=>a+Math.exp(b-best),0);
  const root=weights.roots[logits.indexOf(best)];
  const edges=Object.fromEntries(weights.actions.map(key=>[key,1/(1+Math.exp(-values.shift()))]));
  return {root,confidence,edges,dimensions:values,evidence};
}

// Convert predicted relationships into measured surfaces. All horizontal
// layers share one cursor. Side grips and covers follow its current radius.
export function assemblyLayout(inventory,definition,title){
  const [names,profiles,color]=inventory;
  const graph=inferAssembly(names,definition,title);
  if(!graph||graph.confidence<.76)return null;
  const {root,edges,dimensions,evidence}=graph;
  const [width,height,depth,support,rise]=dimensions;
  const has=(feature,threshold=.62)=>edges[feature]>threshold;
  const slab=root==='slab',hull=root==='hull',shell=root==='shell';
  // A stated count overrides the number of wheels the model happened
  // to mention. Keep a single axle centered under the load.
  const singleWheel=hull&&/\b(?:one|single|1) (?:\w+ )?wheel\b/.test(evidence);
  const recessed=root==='housing'&&/\b(?:drum|porthole|round (?:hatch|window))\b/.test(evidence);
  const access=has('access')||recessed&&has('access',.3);
  const controls=has('controls',.65)||access&&has('controls',.32);
  const chamber=has('cup')&&/\b(?:mix\w*|whirling|grind\w*|blend\w*|shred\w*|chop\w*|bowl|hopper|jar|reservoir|jug|chamber|rotating blades)\b/.test(evidence);
  const bin=!access&&!chamber&&has('box')&&/\b(?:cargo|basket|tub|tray|bin|open box)\b/.test(evidence);
  const rotor=has('rotor')&&chamber;
  const frame=has('frame'),pedestal=has('stem');
  const rails=has('rail')&&/\b(?:bars|slats|rails|railing|slatted|fencing|high sides)\b/.test(evidence);
  const adjustable=has('stem',.4)&&/\b(?:stand|adjustable|pivot|swivel)\b/.test(evidence);
  const low=has('low');
  const back=has('arm')&&!low&&!/\b(?:no|without) (?:a )?back/.test(evidence);
  const rolling=slab&&has('roll')&&/\b(?:wheel|wheels|rollers|casters)\b/.test(evidence);
  const steer=has('steer');
  const loop=has('loop')&&!/\b(?:no|without) (?:a )?handles?\b/.test(evidence);
  const pour=has('pour');
  const lid=has('cap',.5)&&!/(?:\bopen top|\buncovered|without (?:a )?(?:lid|cover))\b/.test(evidence);
  // Require positive evidence for a joint. A single broad noun is not
  // enough to replace the more specific surface or explicit graph solvers.
  if(slab&&!(rails||frame||adjustable||back&&(has('stretch')||rolling)||low&&/\b(?:table|slab|worktop)\b/.test(evidence)))return null;
  if(hull&&!singleWheel&&!(steer&&has('roll')&&/\b(?:pedals?|vehicle|steering|handlebars?)\b/.test(evidence)))return null;
  if(shell&&!(loop&&(lid||pour)&&/\b(?:vessel|pan|pot|dish|bowl|jar|jug|pitcher|bottle|tank|reservoir|liquid)\b/.test(evidence)))return null;
  if(root==='housing'&&!(chamber||bin||access||controls&&loop))return null;
  const tint=title.toLowerCase().split(/\W+/).find(a=>Object.hasOwn(fabricationColors,a));
  const {silver,wood,black,teal,cream}=fabricationColors;
  const main=fabricationColors[tint??color];
  const trim=main===black?silver:black;
  const structure=slab&&!tint&&/\b(?:wood|wooden)\b/.test(evidence)?wood:main;
  const parts=[];
  const add=(shape,at,size,color,extra={})=>parts.push({shape,at,size,color,...extra});
  const box=(at,size,c)=>add('box',at,size,c);
  const bar=(a,b,r,c)=>shaft(add,a,b,r,c);
  const disc=(y,r,h,c)=>add('cylinder',[0,y,0],[r,h,r],c);
  const row=(part,axis,count,span)=>parts.push(...repeatAlong(part,{axis,count,span}));
  const forward={rotate:[90,0,0]};
  const thin=slab||hull;
  const primary=profiles[0];
  const w=clamp(width,.18,.86),leg=clamp(support,.16,.48),upper=clamp(rise,.21,.51);
  const h=clamp(height,thin ? .05 : .14,thin ? .11 : .64);
  const d=clamp(depth,.20,.69)*(primary==='panel'&&root==='housing'&&!access&&!chamber&&!bin ? .42 : 1);
  const truss=hull&&(singleWheel||/\b(?:frame|truss|pedals?|spokes)\b/.test(evidence));
  const upright=slab&&adjustable&&/\b(?:holding|display|upright|sheets)\b/.test(evidence);
  const round=shell||chamber&&!access;
  const radius=Math.min(w,d);
  if(upright){
    add('box',[0,0,0],[w,d,.038],structure,{rotate:[-22,0,0]});
    box([0,-d*.91,d*.42],[w,.038,.092],trim);
  }else if(shell)add('openShell',[0,0,0],[radius,h,radius],main,{straightWall:true});
  else if(round){
    add('frustum',[0,0,0],[radius*1.12,h,radius*.94],main);
    disc(-h,radius*1.09,.036,trim);
    disc(h,radius,.035,trim);
  }else if(!truss)box([0,0,0],[w,h,d],structure);

  if(slab&&!rolling&&(pedestal||adjustable)){
    const length=upright ? .64 : leg;
    const y=upright?0:-h+.016;
    disc(y-length,.046,length,silver);
    disc(y-length*1.56,.067,length*.42,trim);
    disc(y-length*2,.29,.047,trim);
  }else if(slab&&!rolling){
    for(const z of [-d*.8,d*.8]){
      row({shape:'box',size:[.052,leg,.052],at:[0,-h-leg+.012,z],color:structure},0,2,w*1.68);
      box([0,-h-.064,z],[w*.84,.068,.042],structure);
    }
  }
  if(slab&&!upright&&(frame||rails||back)){
    const z=-d*.89;
    const corners=rails?[z,-z]:[z];
    for(const edge of corners){
      row({shape:'box',at:[0,h+upper-.025,edge],size:[.04,upper,.04],color:structure},0,2,w*1.85);
      box([0,h+upper*2-.056,edge],[w*.97,.046,.05],structure);
      if(rails)row({shape:'box',at:[0,h+upper-.03,edge],size:[.029,upper,.029],color:structure},0,3,w*1.13);
    }
    if(frame){
      box([0,h+upper-.04,z],[w*.93,upper,.036],trim);
      box([0,h+upper-.04,z+.035],[w*.82,upper*.83,.026],teal);
    }else if(rails){
      for(const x of [-.925*w,.925*w]){
        box([x,h+upper-.03,0],[.039,upper,-z],structure);
      }
    }else{
      row({shape:'box',at:[0,h+upper,z],size:[w*.92,upper*.22,.044],color:structure},1,2,upper*.73);
    }
    if(/\barmrests?\b/.test(evidence)){
      for(const x of [-w*.92,w*.92]){
        bar([x,h-.015,d*.54],[x,h+upper,d*.54],.039,trim);
        bar([x,h+upper,z],[x,h+upper,d*.63],.055,structure);
      }
    }
  }

  if(hull||rolling){
    const count=singleWheel?1:/\b(three|3)\s+(?:\w+ )?wheels?\b/.test(evidence)?3:
      /\b(two|2)\s+(?:\w+ )?wheels?\b/.test(evidence)?2:4;
    const r=clamp(d*(truss||rolling ? .58 : .39),.16,.33);
    const fork=singleWheel?0:d*.89;
    const center=[0,-r*.84,0],rear=[0,.32,-d*.43],head=[0,.3,fork*.84];
    if(truss&&!singleWheel){
      bar(center,rear,.045,main);
      bar(center,head,.045,main);
      bar(rear,head,.043,main);
    }
    for(const z of singleWheel?[0]:[-fork,fork]){
      const pair=count===4||count===3&&z<0;
      const reach=pair?w+.074:0;
      const axle=reach+(singleWheel ? .14 : .062);
      bar([-axle,-r,z],[axle,-r,z],.044,silver);
      for(const x of pair?[-reach,reach]:[0]){
        add('torus',[x,-r,z],[r,.048,.048],black,{rotate:[0,0,90]});
        if(truss&&count<=3){
          const spokes=count<=2?[0,Math.PI/3,-Math.PI/3]:[0,Math.PI/2];
          for(const a of spokes){
            const y=r*Math.sin(a),offset=r*Math.cos(a);
            bar([x,-r-y,z-offset],[x,-r+y,z+offset],.025,silver);
          }
          if(singleWheel){
            for(const side of [-1,1])bar([side*.105,-r,0],[0,.27,0],.035,main);
          }else bar([x,-r,z],center,.035,main);
          if(z<0)bar([x,-r,z],rear,.035,main);
        }else{
          add('cylinder',[x,-r,z],[r-.034,.032,r-.034],silver,{rotate:[0,0,90]});
          bar([x,-r,z],truss?(z<0?rear:head):[x*.6,0,z*.86],.035,main);
          if(truss)bar([x,-r,z],center,.035,main);
        }
      }
    }
    if(steer&&!back&&!singleWheel){
      bar([0,-r,fork],[0,.65,fork*.8],.044,silver);
      bar([-.31,.65,fork*.8],[.31,.65,fork*.8],.044,trim);
    }
    if(singleWheel&&hull){
      bar([0,.23,0],[0,.54,0],.043,silver);
      if(/\b(?:seat|saddle|sitting|seated|pedals?)\b/.test(evidence))
        add('ellipsoid',[0,.55,0],[.14,.065,.24],trim);
    }else if(hull&&/\b(?:seat|saddle|sitting|seated|pedals?)\b/.test(evidence)){
      bar(truss?rear:[0,h-.04,rear[2]],[0,.41,rear[2]],.045,silver);
      add('ellipsoid',[0,.43,rear[2]],[.21,.07,.18],trim);
    }
  }

  const front=round?radius:d;
  let top=h,r=radius;
  if(access&&recessed){
    const r=Math.min(w*.7,h*.62),y=controls?-h*.15:0;
    add('cylinder',[0,y,d],[r,.053,r],trim,forward);
    add('cylinder',[0,y,d+.04],[r*.8,.033,r*.8],teal,forward);
    add('torus',[0,y,d+.075],[r*.95,.032,.032],silver,forward);
  }else if(access){
    const panel=h*(controls ? .76 : .9),y=panel-h+.033;
    box([0,y,d],[w*.95,panel,.035],trim);
    box([0,y,d+.032],[w*.9,panel*.94,.03],main);
    const pull=y+panel*.68;
    for(const x of [-w*.62,w*.62])bar([x,pull,d+.03],[x,pull,d+.13],.03,trim);
    bar([-w*.62,pull,d+.13],[w*.62,pull,d+.13],.036,trim);
  }
  if(controls||rotor){
    const y=access?h*.79:0;
    const span=(round?radius:w)*1.14;
    if(round)add('cylinder',[0,y,front],[.083,.046,.083],trim,forward);
    else row({shape:'cylinder',at:[0,y,d+.029],size:[.045,.046,.045],color:trim,...forward},0,3,span);
  }
  if(chamber){
    r=radius*1.11;
    const glass=main===teal?cream:teal;
    add('openTaper',[0,top+upper,0],[r,upper,r],glass);
    disc(top+.055,r*.66,.06,silver);
    if(rotor){
      disc(top+.17,.052,.16,silver);
      const blade={shape:'blade',size:[.058,r*.37,.028],color:silver};
      parts.push(...repeatFabricationPart(blade,{center:[0,top+.19,0],axis:'top',count:3,radius:r*.34}));
    }
    top+=2*upper;
  }else if(bin&&!round){
    box([0,h+.02,0],[w,.045,d],trim);
    for(const sign of [-1,1]){
      box([sign*(w-.04),h+upper,0],[.037,upper,d],main);
      box([0,h+upper,sign*(d-.04)],[w,upper,.037],main);
    }
    top+=2*upper;
  }
  if(lid&&(round||bin)){
    if(round)disc(top+.03,r+.033,.046,trim);
    else box([0,top+.03,0],[w+.025,.05,d+.025],trim);
    disc(top+.112,.075,.049,main);
  }
  if(loop&&(round||bin)){
    const x=round?r:w;
    const y=chamber||bin?h+upper:0;
    const dy=clamp((chamber||bin?upper:h)*.7,.115,.34);
    const outer=x+.17;
    for(const sign of [-1,1])bar([x*(chamber ? .3 : .92),y+sign*dy,0],[outer,y+sign*dy,0],.039,trim);
    bar([outer,y-dy,0],[outer,y+dy,0],.048,trim);
  }
  if(pour&&round){
    shaft(add,[-r*.73,top-.26,0],[-r-.31,top+.07,0],.091,main,'frustum',.063);
  }
  if(parts.length<3||parts.length>24)return null;
  return validateFabricationRecipe({parts});
}
