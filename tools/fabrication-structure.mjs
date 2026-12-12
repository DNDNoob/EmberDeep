import {shaft} from './fabrication-components.mjs';
import {fabricationColors} from './fabrication-layout.mjs';
import {validateFabricationRecipe} from './fabrication-recipe.mjs';

const choices=(...options)=>({type:'string',enum:options});
export const structureInstructions='Design this prop as a working physical structure. Return [surface,support,boundary,main color,width relative to height,number of repeated pegs]. Choose the silhouette, proportions, color and hardware that identify the object. Use zero pegs unless it hangs other objects. A grip extends below a handheld frame. End posts support a stretched span. A carry loop arches above a container.';

// Restrict independent decisions when the definition specifies them. Unspecified slots stay model decisions.
export function structureFormat(label,definition){
  const evidence=(label+' '+definition).toLowerCase();
  const cloth=/\b(?:hanging bed|suspended (?:cloth|canvas|fabric)|draped (?:cloth|sheet|fabric))\b/.test(evidence);
  const cords=/\b(?:interlaced|net|netting|latticework|lattice|wire mesh)\b/.test(evidence);
  const woven=/\bwoven\b/.test(evidence)&&/\b(?:container|vessel|bin)\b/.test(evidence);
  const pegs=/\b(?:framework for holding|(?:pole|rail|post) with (?:[\w-]+ ){0,2}(?:pegs|hooks)|peg rail)\b/.test(evidence);
  if(!cloth&&!cords&&!woven&&!pegs)return null;
  const grip=/\bhandle\b/.test(evidence)&&/\bframe\b/.test(evidence);
  const upright=/\bupright (?:pole|post)\b/.test(evidence);
  const lattice=/\blattice(?:work)?\b/.test(evidence);
  const tint=Object.keys(fabricationColors).find(name=>label.toLowerCase().split(/\W+/).includes(name));
  const surface=cloth?'cloth':woven?'woven wall':cords?'cord grid':'open';
  const support=cloth?['end posts']:grip?['grip']:woven?(/\bhandles?\b/.test(evidence)?['carry loop']:['bare','carry loop']):
    upright?['upright']:pegs?['upright','back rail']:lattice?['side rails']:['end posts','side rails'];
  const boundary=/\boval\b/.test(evidence)?['oval']:cords&&!cloth?['rectangular','oval']:['rectangular'];
  const countWord=/\b(two|three|four|five|six|seven|eight|[2-8]) (?:pegs|hooks)\b/i.exec(label)?.[1]?.toLowerCase();
  const explicitCount=({two:2,three:3,four:4,five:5,six:6,seven:7,eight:8})[countWord]??Number(countWord);
  const prefixItems=[choices(surface),choices(...support),choices(...boundary),
    choices(...(tint?[tint]:Object.keys(fabricationColors))),choices('wide','balanced','tall'),
    {type:'integer',minimum:pegs?explicitCount||3:0,maximum:pegs?explicitCount||8:0}];
  return {type:'array',minItems:6,maxItems:6,prefixItems};
}

export function structurePlan(rows,format){
  const values=JSON.parse(rows);
  if(!Array.isArray(values)||values.length!==6||!values.every((v,i)=>{
    const spec=format.prefixItems[i];
    return spec.enum?spec.enum.includes(v):Number.isInteger(v)&&v>=spec.minimum&&v<=spec.maximum;
  }))throw new Error('The text model returned an invalid structure.');
  const [surface,support,outline,tint,aspect,count]=values;
  const body=fabricationColors[tint],wood='#9c6540',cord='#ece2c5',metal='#454d56';
  const parts=[];
  const add=(shape,at,size,color,extra={})=>parts.push({shape,at,size,color,...extra});
  const rod=(from,to,r,color)=>shaft(add,from,to,r,color);
  const proportion=aspect==='wide'?1.15:aspect==='tall'?.84:1;
  if(surface==='cloth'){
    const width=.86*proportion,depth=.40,drop=.19,center=.70;
    add('drape',[0,center,0],[width,drop,depth],body);
    for(const side of [-1,1]){
      const x=side*width,raised=center+drop+.14*depth,end=depth*.62;
      rod([x,raised,-end],[x,raised,end],.038,wood);
      const anchor=[side*(width+.35),raised+.24,0];
      for(const z of [-end,0,end])rod([x,raised,z],anchor,.025,cord);
      if(support==='end posts'){
        rod([anchor[0],.07,0],anchor,.043,wood);
        rod([anchor[0],.07,-.20],[anchor[0],.07,.20],.05,wood);
      }
    }
  }
  if(surface==='cord grid'){
    const handheld=support==='grip',oval=outline==='oval';
    const w=(handheld?.31:support==='end posts'?.91:.43)*proportion;
    const h=handheld?.41:support==='end posts'?.31:.54;
    const y=handheld?.88:support==='end posts'?.84:.70;
    add(oval?'ovalMesh':'rectMesh',[0,y,0],[w,h,.025],support==='side rails'?body:cord);
    if(oval)add('ovalRim',[0,y,0],[w,h,.041],body);
    else for(const s of [-1,1]){
      rod([-w,y+s*h,0],[w,y+s*h,0],.033,body);
      rod([s*w,y-h,0],[s*w,y+h,0],.034,body);
    }
    if(handheld){
      const neck=y-h-.18;
      for(const s of [-1,1])rod([0,neck,0],[s*.54*w,y-(oval?.84:1)*h,0],.029,body);
      rod([0,neck+.02,0],[0,.04,0],.047,metal);
    }
    if(support==='side rails'||support==='end posts')for(const s of [-1,1]){
      rod([s*w,.03,0],[s*w,y+h+.05,0],.038,body);
    }
  }
  if(surface==='woven wall'){
    const w=.45*proportion,h=.27;
    add('wovenWall',[0,h+.04,0],[w,h,w],body);
    add('cylinder',[0,.045,0],[w*.74,.04,w*.74],body);
    add('torus',[0,h*2+.04,0],[w,.035,w],body);
    if(support==='carry loop'){
      // Two legs of an arch meet opposite sides of the rim.
      const y=2*h+.04;
      for(let i=0;i<8;i++){
        const point=j=>[w*Math.cos(j*Math.PI/8),y+.45*Math.sin(j*Math.PI/8),0];
        rod(point(i),point(i+1),.033,body);
      }
    }
  }
  if(support==='upright'||support==='back rail'){
    const standing=support==='upright', height=1.16, width=.72*proportion;
    if(standing){
      add('cylinder',[0,.065,0],[.32,.065,.32],body);
      rod([0,.11,0],[0,height,0],.058,body);
    }else{
      add('box',[0,.53,0],[width,.115,.055],body);
      for(const s of [-1,1])add('ellipsoid',[s*width*.92,.575,.055],[.031,.031,.025],metal);
    }
    for(let i=0;i<count;i++){
      const t=i/(count-1),angle=i*2.4+.4;
      if(standing){
        const root=[0,.43+.67*t,0],tip=[.26*Math.cos(angle),root[1]+.16,.26*Math.sin(angle)];
        rod(root,tip,.04,body);
        add('ellipsoid',tip,[.055,.056,.055],body);
      }else{
        const reach=Math.min(.16,width/count*.74);
        // Face the J out of the rail, with its straight end embedded and its lip turned up.
        add('hook',[width*1.65*(t-.5),.32,reach+.036],[reach,.21,.035],body,{rotate:[180,-90,0]});
      }
    }
  }
  return validateFabricationRecipe({parts});
}
