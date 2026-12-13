import weights from './fabrication-data/cue-weights.json' with {type:'json'};
import {rankCues} from './fabrication-cues.mjs';
import {fabricationColors} from './fabrication-layout.mjs';
import {validateFabricationRecipe} from './fabrication-recipe.mjs';
import {composeFabricationBars,repeatAlong,repeatFabricationPart} from './fabrication-patterns.mjs';
import {shaft} from './fabrication-components.mjs';

// Score physical attributes, never the prompt's object name. The validated
// fallback supplies color and stays intact when the evidence is weak.
export function resolveDetails(plan,definition,label,inventory){
  const names=inventory?.[0]??[];
  const evidence=[definition,...names].join('; ').toLowerCase();
  const scores=rankCues(evidence,weights);
  const has=k=>scores[k]>.80;
  const explicit=label.toLowerCase().split(/\W+/).find(k=>Object.hasOwn(fabricationColors,k));
  const {silver,black,cream,wood}=fabricationColors;
  const tint=fabricationColors[explicit];
  // A specified arrangement takes precedence over guessed inventory nouns.
  // Use the shared frame/rail solver even outside the explicit layout path.
  const bars=inventory&&composeFabricationBars(definition.toLowerCase(),label,tint);
  if(bars)return validateFabricationRecipe({parts:bars});
  // A hollow arch with paired side pieces has a stronger silhouette
  // than a generic front panel inferred from an audio or display cue.
  if(plan.parts[0].shape==='arch'&&plan.parts.some(p=>p.subtract)&&
      plan.parts.filter(p=>!p.subtract).length>=3)return plan;
  const main=tint??plan.parts[0].color;
  const trim=main===black?silver:black;
  const parts=[];
  const add=(shape,at,size,color,extra={})=>parts.push({shape,at,size,color,...extra});
  const line=(a,b,r,color)=>shaft(add,a,b,r,color);
  const bank=(part,axis,count,span)=>parts.push(...repeatAlong(part,{axis,count,span}));
  const forward={rotate:[90,0,0]};
  const origin=[0,0,0];
  const open=/\b(?:open top|open vessel|without (?:a )?lid|uncovered)\b/.test(evidence);
  const neck=has('narrow'),outlet=has('outlet');
  const grip=has('grip')&&!/\b(?:without|no) (?:a )?handles?\b/.test(evidence);
  const slots=has('slots'),keys=has('buttons'),folds=has('pleats'),pitched=has('pitched');
  const dial=has('dial'),screen=has('readout'),audio=has('speaker')||
    /\b(?:acoustic transducer|electronic receiver|diaphragm|amplifier)\b/.test(evidence);
  const aerial=/\b(?:antenna|aerial)\b/.test(evidence);
  if(has('vessel')&&(outlet||neck||has('cover'))&&!has('strings')){
    // Independent anchors on a circular wall. The cap follows the last opening.
    const curved=has('round'),covered=has('cover')&&!open;
    const r=neck?.32:.42,h=neck?.43:.31;
    let lip=r,y=h;
    if(curved&&(covered||neck)){
      add('ellipsoid',origin,[r,h,r],main);
      add('cylinder',[0,-h*.89,0],[r*.56,.038,r*.56],main);
      y=h*.73;lip=r*.71;
    }else add('openShell',origin,[r,h,r],main,{straightWall:!curved});
    if(neck){
      add('frustum',[0,y+.079,0],[lip,.10,r*.39],main,{bore:'through'});
      lip=r*.39;
      add('cylinder',[0,y+.32,0],[lip,.17,lip],main,{bore:'through'});
      y+=.49;
    }
    add('torus',[0,y,0],[lip,.031,.031],main);
    if(covered){
      add('cylinder',[0,y+.032,0],[lip+.024,.046,lip+.024],trim);
      if(!neck)add('ellipsoid',[0,y+.118,0],[.075,.06,.075],main);
    }
    if(grip)add('ovalRim',[-r*1.04,.025,0],[r*.51,h*.71,.046],main);
    if(outlet){
      const tip=[r+.37,h+.071,0];
      shaft(add,[r*.78,-h*.46,0],tip,.121,main,'frustum',.065);
      add('cylinder',tip,[.077,.054,.077],main,{rotate:[0,0,-38],bore:'tip'});
    }
  }else if(!inventory)return plan;
  else if((has('strings')||has('resonant')&&neck)&&!keys&&!pitched){
    // Stretch parallel lines between the bridge and the head. Changing the
    // length or profile of the body moves both attachment points with it.
    const round=has('round')&&!/\b(?:pear|oval)\b/.test(evidence),color=tint??wood;
    const r=round?.365:.325,h=round?r:.417;
    add('ellipsoid',origin,[r,h,.111],color);
    if(!round)add('ellipsoid',[0,.32,0],[r*.79,.26,.102],color);
    if(round){
      add('cylinder',[0,0,.055],[r,.057,r],cream,forward);
      add('ovalRim',[0,0,.101],[r,r,.025],silver);
    }
    const base=round?.27:.37,tip=base+(neck?1.07:.83);
    add('box',[0,(base+tip)/2,.053],[.072,(tip-base)/2,.054],black);
    add('box',[0,tip+.055,.052],[.102,.142,.061],color);
    bank({shape:'box',at:[0,tip+.062,.05],size:[.148,.025,.033],color:silver},1,3,.165);
    if(!round||has('resonant'))add('cylinder',[0,.12,.106],[.082,.025,.082],black,forward);
    add('box',[0,-.14,.104],[.146,.039,.047],black);
    if(has('strings'))bank({shape:'box',at:[0,(tip-.14)/2,.129],size:[.025,(tip+.14)/2,.025],color:silver},0,2,.081);
  }else if(has('wire')&&!/\b(?:cage|mesh|screen|netting)\b/.test(evidence)){
    // Nested return bends along one continuous wire. The available span
    // shrinks by one wire clearance on each reversal.
    const r=has('round')?.41:.235,reach=has('round')?.18:.42;
    const count=/\b(?:holding|fasten\w*|clamp\w*|together|spring)\b/.test(evidence)?3:1;
    let last=[r,reach*.66,0];
    for(let i=0;i<count;i++){
      const side=i%2?-1:1,span=r*(1-i*.25),cx=last[0]-side*span;
      for(let j=0;j<=5;j++){
        const angle=j*Math.PI/5;
        const next=[cx+side*span*Math.cos(angle),-side*(reach+span*Math.sin(angle)),0];
        line(last,next,.036,tint??silver);last=next;
      }
    }
    line(last,[last[0],reach*.75,0],.036,tint??silver);
  }else if(has('bent')&&/\b(?:stick|rod|shaft|pole)\b/.test(evidence)){
    line([0,-.85,0],[0,.51,0],.051,main);
    line([0,-.88,0],[0,-.76,0],.059,trim);
    let last=[0,.51,0];
    for(let j=1;j<=8;j++){
      const a=j*Math.PI/8,next=[.16*(Math.cos(a)-1),.51+.16*Math.sin(a),0];
      line(last,next,.06,main);last=next;
    }
  }else if(has('rotary')){
    add('box',origin,[.57,.108,.47],main);
    add('cylinder',[-.045,.145,0],[.406,.047,.406],trim);
    add('cylinder',[-.045,.192,0],[.144,.026,.144],cream);
    add('cylinder',[-.045,.228,0],[.032,.04,.032],silver);
    if(/\b(?:arm|lever|pickup|stylus)\b/.test(evidence)){
      add('cylinder',[.44,.175,-.29],[.084,.087,.084],silver);
      line([.44,.238,-.29],[.218,.235,.148],.034,silver);
    }
  }else if(has('pipe')&&!folds&&!slots&&!/\b(?:reeds|free-reed)\b/.test(evidence)){
    const r=.092;
    add('cylinder',origin,[r,.674,r],main,{bore:'through'});
    add('frustum',[0,-.74,0],[.204,.142,r],main,{bore:'through'});
    add('frustum',[0,.744,0],[r,.113,.048],trim,{bore:'through'});
    bank({shape:'torus',at:origin,size:[r,.026,.026],color:trim},1,3,1.16);
    bank({shape:'cylinder',at:[0,0,r],size:[.043,.035,.043],color:silver,...forward},1,6,.90);
  }else if(slots||keys||folds||screen||audio||dial||pitched){
    // Lay out raised controls in the remaining area, with a separate band
    // reserved for vents. A face can have a readout, keys, and openings.
    const wide=slots&&!screen&&!keys&&!folds&&!audio&&!dial;
    const tall=keys&&screen&&!audio&&!pitched;
    const circular=dial&&!screen&&!keys&&!folds&&!audio;
    const w=circular?.47:tall?.31:.6,h=circular?.47:wide?.155:tall?.53:.37,d=wide?.123:folds?.24:.116;
    const front=[0,0,d];
    if(circular)add('cylinder',origin,[w,d,w],main,forward);
    else add('box',origin,[w,h,d],main);
    let left=-w,right=w,bottom=-h,top=h;
    if(slots){
      const height=wide?h*.79:.07;
      const y=wide?0:bottom+.09;
      add('slottedPlate',[0,y,d+.032],[w*.97,height,.044],main===silver?black:silver);
      bottom+=height*2+.035;
    }
    if(folds){
      const span=w*1.04;
      bank({shape:'box',at:[0,0,0],size:[.032,h+.03,d+.047],color:trim},0,8,span);
      bank({shape:'box',at:[0,0,0],size:[w*.22,h+.055,d+.027],color:main},0,2,1.6*w);
      left=w*.60;
    }
    if(audio&&!folds){
      const r=Math.min(w*.5,h*.73);
      const x=left+r+.045;
      add('cylinder',[x,0,d],[r,.041,r],trim,forward);
      add('ovalRim',[x,0,d+.038],[r,r,.029],silver);
      add('ellipsoid',[x,0,d+.055],[r*.38,r*.38,.05],black);
      left=x+r+.04;
    }
    const x=(left+right)/2,width=(right-left)*.84;
    if(screen){
      const height=keys?.112:h*.51;
      add('box',[x,top-height-.05,d+.017],[width*.5,height,.035],'#46878b');
      top-=height*2+.091;
    }
    if(circular){
      add('cylinder',front,[w*.89,.032,w*.89],cream,forward);
      parts.push(...repeatFabricationPart({shape:'box',size:[.026,.04,.025],color:black},
        {center:[0,0,d+.035],axis:'front',radius:w*.743,count:12}));
      line([0,0,d+.065],[.201,.19,d+.065],.027,black);
      line([0,0,d+.065],[-.13,.095,d+.065],.03,black);
    }
    if(pitched&&!folds){
      const span=w*1.66,y=bottom+.115;
      add('box',[0,y-.061,d+.121],[w,.048,.204],main);
      bank({shape:'box',at:[0,y,d+.176],size:[span/19,.05,.157],color:cream},0,9,span);
      for(const i of [0,1,3,4,5,7]){
        add('box',[(i-3.5)*span/8,y+.064,d+.113],[.031,.041,.096],black);
      }
    }else if(keys){
      const rows=folds?6:3,cols=folds?1:4,dy=(top-bottom)*.88/rows;
      for(let j=0;j<rows;j++){
        const at=[x,bottom+(top-bottom)*.06+(j+.5)*dy,d+.046];
        const size=[Math.max(.025,width*.39/cols),Math.max(.025,dy*.35),.037];
        if(cols===1)add('box',at,size,cream);
        else bank({shape:'box',at,size,color:cream},0,cols,width*(cols-1)/cols);
      }
    }else if(audio&&!screen&&!folds&&/\b(?:controls?|switch|receiver|tuning|knobs?|amplifier)\b/.test(evidence)){
      bank({shape:'cylinder',at:[x,.12,d+.038],size:[.069,.051,.069],color:trim,...forward},0,2,width*.55);
      add('box',[x,-.107,d],[width*.5,.053,.038],cream);
    }
    if(aerial){
      const pivot=[-w*.6,h,0];
      add('cylinder',pivot,[.067,.06,.067],trim);
      line(pivot,[-w*.05,h+.56,0],.026,silver);
    }
  }else return plan;
  if(parts.length>24)return plan;
  return validateFabricationRecipe({parts});
}
