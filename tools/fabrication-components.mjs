import {validateFabricationRecipe} from './fabrication-recipe.mjs';
import {composeFabricationBars,repeatFabricationPart} from './fabrication-patterns.mjs';

const steel='#83929e',dark='#333d47',wood='#a47046',bark='#795032',green='#568451';
const hue={red:'#b7473d',orange:'#c47540',yellow:'#d3a939',green:'#568451',blue:'#476e8c',
  teal:'#438780',purple:'#8065a3',pink:'#d88d9e',white:'#e6e3d7',black:'#282d35',brown:'#986445',gray:'#798690'};

const featureWords={
  trunk:/\b(?:trunk|main stem of a tree)s?\b/,
  branch:/\b(?:branch(?:es|ed)?|boughs?)\b/,
  foliage:/\b(?:crown|leaves|foliage)\b/,
  ball:/\bballs?\b/,
  elongated:/\b(?:oblong|spindle|prolate|elongated|pointed ends?|oval)\b/,
  blade:/\b(?:blades?|scoop|spade|shovel head)\b/,
  rotor:/\b(?:rotors?|motors?|propellers?)\b/,
  tray:/\b(?:basket|tray|open tub|basin)s?\b/,
  vessel:/\b(?:bin|container|vessel|jug|canister|drum|bottle|jar)s?\b/,
  housing:/\b(?:box|housing|case|enclosure|cabinet)s?\b/,
  tube:/\b(?:tube|cylinder|barrel|cylindrical body)s?\b/,
  wheel:/\b(?:wheels?|tires?)\b/,
  cabin:/\b(?:cabins?|cockpits?|cabs?|windshields?|windscreens?)\b/,
  foot:/\b(?:feet|legs|tripod)\b/,
  post:/\b(?:post|pedestal)s?\b/,
  roof:/\b(?:roof|canopy)s?\b/,
  door:/\b(?:door|hatch|flap)s?\b/,
  lid:/\b(?:lid|cap|cover)s?\b/,
  handle:/\b(?:handle|grip)s?\b/,
  lens:/\b(?:lens|lenses|eyepiece|objective)\b/,
  bowl:/\bbowls?\b/,
  stem:/\bstems?\b/,
  spout:/\b(?:spout|nozzle)s?\b/,
  opening:/\b(?:open top|open mouth|hollow|opening|holes?)\b/,
  flag:/\bflags?\b/,
};

function primaryPart(roles,evidence){
  const has=name=>roles.has(name);
  if(has('rotor')&&has('blade'))return has('housing')?['cylinder',[.065,.31,.065],dark]:['cone',[.185,.42,.075],wood];
  if(has('bowl')&&has('stem'))return ['dome',[.32,.21,.32],'#79a5af',[180,0,0]];
  if(has('trunk'))return ['cone',[.075,.43,.042],bark];
  if(has('ball')){
    const shape=has('elongated')?'spindle':'ellipsoid';
    return [shape,shape==='spindle'?[.55,.28,.28]:[.38,.38,.38],shape==='spindle'?'#986040':'#6187a3'];
  }
  if(has('blade')&&has('handle')&&!has('housing')&&!has('spout'))return ['scoop',[.20,.235,.047],steel];
  if(has('tray')||has('wheel'))return ['taperBox',[.40,.16,.58],green];
  if(has('lens')&&has('tube'))return ['cylinder',[.15,.58,.15],'#445b72',[90,0,0]];
  if(has('housing')||has('door')||has('roof')){
    const curved=/\b(?:curved top|arched|rounded top)\b/.test(evidence);
    const shape=curved&&!has('roof')?'arch':'box';
    return [shape,has('post')?[.29,.255,.48]:[.34,.34,.31],has('roof')?wood:'#426a86'];
  }
  if(has('vessel')||has('lid')||has('spout')){
    const ribbed=has('lid')&&!has('spout')&&/\b(?:metal|ribbed|trash|refuse|rubbish)\b/.test(evidence);
    return [ribbed?'flutedCylinder':'cylinder',has('spout')?[.38,.31,.27]:[.35,.45,.35],has('spout')?green:steel];
  }
  return null;
}

export function shaft(add,from,to,thickness,color,shape='capsule',tip=thickness){
  const [x,y,z]=to.map((end,i)=>end-from[i]);
  const length=Math.hypot(x,y,z);
  const pitch=Math.asin(z/length)*180/Math.PI;
  const roll=-Math.atan2(x,y)*180/Math.PI;
  if(Math.abs(roll)>90&&shape==='capsule'){
    return shaft(add,to,from,thickness,color,shape,tip);
  }
  const b=shape==='capsule'?Math.max(.025,length/2-thickness*.4):length/2;
  add(shape,from.map((start,i)=>(start+to[i])*.5),[thickness,b,tip],color,{rotate:[pitch,0,roll]});
}

const compass={front:[0,1],back:[0,-1],left:[-1,0],right:[1,0]};

function partDirection(prompt,part,fallback){
  const face=new RegExp(`\\b${part}\\s+(?:on|at|to) (?:the )?(left|right|front|back)\\b`,'i').exec(prompt)?.[1];
  return compass[face?.toLowerCase()??fallback];
}

export function assembleFabricationComponents(inventory,definition='',prompt=''){
  const evidence=(inventory+' '+definition).toLowerCase();
  const tint=Object.keys(hue).find(color=>new RegExp('\\b'+color+'\\b','i').test(prompt));
  const bars=composeFabricationBars(evidence,prompt,hue[tint]);
  if(bars)return validateFabricationRecipe({parts:bars});
  const roles=new Set(Object.keys(featureWords).filter(name=>featureWords[name].test(evidence)));
  const has=name=>roles.has(name);
  const coveredBody=has('cabin')||has('roof')||
    /\b(?:motor|road|passenger) vehicle\b/.test(definition)&&!(/\b(?:open[- ]top|roofless|convertible)\b/i.test(`${prompt} ${inventory}`));
  const base=primaryPart(roles,evidence);
  if(!base)return null;
  const [shape,dimensions,baseColor,rotate]=base;
  const color=hue[tint]??baseColor;
  const size=dimensions.map((value,i)=>i===1&&/\btall\b/i.test(prompt)&&!rotate?value*1.24:value);
  const [w,h,d]=size;
  const radialAssembly=has('rotor')&&has('blade');
  const elevatedBowl=has('bowl')&&has('stem')&&shape==='dome';
  const horizontal=rotate?.[0]===90;
  const depth=horizontal?h:d;
  const halfHeight=horizontal?d:h;
  const elevation=has('post')?.57:has('wheel')?.36:horizontal?.43:elevatedBowl?.33:0;
  const y=halfHeight+elevation, top=y+halfHeight;
  const [spoutX,spoutZ]=partDirection(prompt,'spout','front');
  const spoutDepth=spoutX?w:depth;
  const parts=[];
  function add(kind,at,dimensions,ink,options={}){
    parts.push({shape:kind,at,size:dimensions.map(value=>Math.max(.025,value)),color:ink,...options});
  }
  add(shape,[0,y,0],size,color,{rotate,finish:shape==='box'&&has('roof')?'wood':
    shape==='spindle'&&/\b(?:inflated|laced|leather)\b/.test(evidence)?'laced':undefined});

  if(radialAssembly){
    const guarded=has('housing'),hubY=guarded?top-.025:top-.10;
    const faceZ=guarded?.095:.13;
    const rootWidth=guarded?.25:.22;
    add('cylinder',[0,.045,0],[rootWidth,.045,rootWidth],dark);
    add('cylinder',[0,hubY,0],[.105,.12,.105],steel,{rotate:[90,0,0]});
    add('cylinder',[0,hubY,faceZ+.075],[.074,.045,.074],dark,{rotate:[90,0,0]});
    const countWord=/\b([2-8]|two|three|four|five|six|seven|eight) (?:\w+ ){0,2}blades\b/.exec((prompt+' '+evidence).toLowerCase())?.[1];
    const count=({two:2,three:3,four:4,five:5,six:6,seven:7,eight:8})[countWord]??(Number(countWord)||(guarded?3:4));
    parts.push(...repeatFabricationPart({shape:'blade',size:[guarded?.077:.060,.158,.036],color:guarded?'#588ca4':wood},
      {center:[0,hubY,faceZ+.048],axis:'front',count,radius:.175}));
    if(guarded){
      add('torus',[0,hubY,faceZ+.072],[.385,.03,.025],steel,{rotate:[90,0,0]});
      shaft(add,[0,hubY-.385,faceZ],[0,hubY-.04,0],.025,dark);
    }
  }
  if(elevatedBowl){
    add('dome',[0,y+.059,0],[w-.048,h-.031,d-.048],color,{rotate,subtract:true});
    add('torus',[0,top-.024,0],[w-.018,.025,.025],color);
    shaft(add,[0,.057,0],[0,elevation+.041,0],.052,color);
    add('cylinder',[0,.034,0],[w*.62,.034,d*.62],color);
  }

  if(shape==='taperBox'&&has('tray')||has('opening')||has('spout')&&!has('lid')){
    if(shape==='taperBox'||shape==='cylinder'||shape==='flutedCylinder'){
      const cut=shape==='flutedCylinder'?'cylinder':shape;
      add(cut,[0,y+.085,0],[w-.05,h,d-.05],color,{subtract:true});
    }
  }
  if(has('wheel')&&!has('tray')&&coveredBody){
    add('taperBox',[0,top+.08,-depth*.06],[w*.78,.12,depth*.55],'#344b61');
    add('box',[0,top+.18,-depth*.06],[w*.66,.026,depth*.46],color);
  }else if(has('roof'))add('roof',[0,top+.105,0],[w+.056,.13,d+.045],'#ae493d');
  if(has('door')){
    if(has('roof')){
      add('cylinder',[0,y+.04,depth-.04],[.084,.16,.084],dark,{rotate:[90,0,0],subtract:true});
    }else{
      add(shape,[0,y,depth+.009],[w+.006,h+.006,.027],dark);
      add(shape,[0,y,depth+.034],[w-.025,h-.025,.026],color);
      add('box',[0,y+h*.4,depth+.068],[.065,.025,.027],steel);
    }
  }
  if(has('post')){
    add('box',[0,elevation/2,0],[.07,elevation/2+.015,.07],wood,{finish:'wood'});
  }
  if(has('lid')&&!horizontal){
    if(shape==='flutedCylinder')add('cylinder',[0,y-h+.076,0],[w*.92,.029,d*.92],dark);
    add('cylinder',[0,top+.027,0],[w*1.08,.045,d*1.08],steel);
    if(!has('spout'))add('dome',[0,top+.084,0],[w,.036,d],steel);
  }
  if(has('flag')){
    add('box',[w+.025,y+.06,.13],[.026,.16,.027],hue.red);
    add('box',[w+.025,y+.18,.074],[.026,.047,.08],hue.red);
  }

  if(has('wheel')){
    const radius=.21, axleZ=depth*.8;
    const count=/\b(?:4|four|two pairs of) (?:\w+ ){0,2}wheels\b/.test(evidence)?4:
      /\b(?:2|two|pair of) (?:\w+ ){0,2}wheels\b/.test(evidence)?2:1;
    for(const z of count===4?[-axleZ,axleZ]:[axleZ]){
      const tracks=count===1?[0]:[-w,w];
      const spin=[0,0,90];
      for(const x of tracks){
        add('cylinder',[x,radius,z],[radius,.056,radius],'#22272a',{rotate:spin});
        add('cylinder',[x,radius,z],[radius*.55,.064,radius*.55],steel,{rotate:spin});
      }
      add('cylinder',[0,radius,z],[.028,count===1?.09:w+.07,.028],dark,{rotate:spin});
      for(const side of [-1,1]){
        shaft(add,[side*(count===1?.072:w*.85),radius,z],[side*w*.61,elevation+.045,z*.83],.026,dark);
      }
    }
    if(count<4){
      for(const side of [-1,1]){
        shaft(add,[side*w*.55,.028,-depth*.72],[side*w*.55,elevation+.04,-depth*.59],.027,dark);
      }
    }
  }else if(has('foot')||horizontal){
    const count=horizontal||/\btripod\b/.test(evidence)?3:4;
    for(let i=0;i<count;i++){
      const angle=(i+.5)*2*Math.PI/count;
      shaft(add,[Math.cos(angle)*.32,.036,Math.sin(angle)*.32],[0,Math.max(.23,elevation+.012),0],.033,dark);
    }
  }
  if(has('handle')){
    if(has('blade')&&shape==='scoop'){
      shaft(add,[0,top-.06,.015],[0,top+1.03,.015],.032,wood);
      add('torus',[0,top+1.04,.015],[.071,.025,.025],dark,{rotate:[90,0,0]});
    }else if(has('wheel')&&has('tray')){
      for(const side of [-1,1]){
        shaft(add,[side*w*.59,elevation+.026,depth*.54],[side*w*.59,elevation+.095,-depth*1.47],.031,dark);
        shaft(add,[side*w*.59,elevation+.095,-depth*1.40],[side*w*.59,elevation+.10,-depth*1.69],.034,wood);
      }
    }else if(!has('door')){
      const isLid=has('lid')&&!has('spout');
      const gripAt=isLid?[0,top+.15,0]:[-spoutX*spoutDepth*.87,y+.10,-spoutZ*spoutDepth*.87];
      add('torus',gripAt,[isLid?.088:.145,.027,.027],dark,{rotate:isLid||spoutX?[90,0,0]:[0,0,90]});
    }
  }
  if(has('spout')){
    const tip=[spoutX*(spoutDepth+.50),y+.31,spoutZ*(spoutDepth+.50)];
    shaft(add,[spoutX*spoutDepth*.84,y-.09,spoutZ*spoutDepth*.84],tip,.09,color,'cone',.038);
    shaft(add,[tip[0]-spoutX*.03,tip[1]-.02,tip[2]-spoutZ*.03],
      [tip[0]+spoutX*.03,tip[1]+.02,tip[2]+spoutZ*.03],.086,steel,'cylinder',.086);
  }
  if(has('lens')){
    add('cylinder',[0,y,depth+.021],[w*1.08,.045,w*1.08],dark,{rotate:[90,0,0]});
    add('cylinder',[0,y,depth+.064],[w*.75,.029,w*.75],'#6c9fb2',{rotate:[90,0,0]});
    add('cylinder',[0,y,-depth-.063],[w*.58,.090,w*.58],dark,{rotate:[90,0,0]});
  }
  if(has('foliage')){
    const count=has('branch')?5:1;
    for(let i=0;i<count;i++){
      const angle=i*2.399963, radius=i===0?.06:.31;
      const x=Math.cos(angle)*radius,z=Math.sin(angle)*radius;
      const level=top+.08+(i===0?.33:(i%3)*.075);
      if(has('branch'))shaft(add,[0,top-.23,0],[x,level,z],.035,bark);
      add('leafCluster',[x,level,z],[.31,.25,.30],green,{finish:'foliage'});
    }
  }
  if(parts.length>24||parts.length===1&&shape==='box')return null;
  return validateFabricationRecipe({parts});
}
