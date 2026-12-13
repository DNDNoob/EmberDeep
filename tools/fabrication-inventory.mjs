// A short model answer describes parts, never a catalog entry. Resolve structural constraints
// before adding decorative pieces. The same face solver is used for explicit and inferred parts.
import {fabricationColors,readFabricationLayout} from './fabrication-layout.mjs';
import {assembleFabricationComponents} from './fabrication-components.mjs';
import {repeatAlong,repeatFabricationPart} from './fabrication-patterns.mjs';
import {validateFabricationRecipe} from './fabrication-recipe.mjs';
import {spatialLayout} from './fabrication-spatial.mjs';

const swatch=new RegExp('\\b('+Object.keys(fabricationColors).join('|')+')\\b','i');
const solids={cube:'box',block:'box',brick:'box',slab:'box',box:'box',cylinder:'cylinder',sphere:'sphere',cone:'cone',torus:'torus',pyramid:'roof'};
const primitiveSize={box:[18,12,10],ellipsoid:[15,18,15],sphere:[16,16,16],cylinder:[12,19,12],dome:[18,9,18],
  capsule:[7,20,7],cone:[16,20,16],frustum:[16,16,16],roof:[18,10,16],arch:[16,18,10],torus:[18,3,18],spindle:[24,12,12],wedge:[22,10,12]};

// Joint shape and proportion labels. The size is in local coordinates for
// a piece pointing up. A mount can turn its Y axis toward any face.
const profiles={
  block:['box',primitiveSize.box],panel:['box',[23,16,2]],slab:['box',[24,2,15]],
  column:['cylinder',[13,21,13]],bar:['box',[22,3,3]],rod:['cylinder',[3,23,3]],
  disk:['cylinder',[17,2,17]],tube:['cylinder',[8,21,8]],bowl:['cylinder',[18,12,18]],
  ball:['ellipsoid',[16,16,16]],oval:['ellipsoid',[19,13,12]],ring:['torus',[18,3,18]],
  handle:['arch',[14,9,3]],wheel:['cylinder',[15,4,15]],blade:['blade',[5,19,2]],
  taper:['frustum',[16,20,16]],
};

function fitDetail(word,kind,face,size,profile){
  const foot=/\b(?:base|foot|plinth|bottom plate|pedestal)\b/.test(word);
  const lid=/\b(?:cap|lid|top plate|top panel|cover)\b/.test(word);
  const flat=/\b(?:flat|plate|door|hatch|panel|screen|window|grille|grid|board|pad|sheet|faceplate)\b/.test(word);
  const narrow=/\b(?:thin|narrow|rod|shaft|pole|antenna|aerial|peg|post|axle|pin|bar|stick)\b/.test(word);
  const small=/\b(?:tiny|small|knob|switch|button|dial|latch|jack)\b/.test(word);
  const pitched=/\b(?:roof|peaked top)\b/.test(word);
  if(foot)face='below';
  if(lid||pitched||/\b(?:antenna|aerial)\b/.test(word))face='above';
  if(/\b(?:door|screen|window|grille|hatch|faceplate)\b/.test(word))face='front';
  if(face==='feet-4'&&!/\b(?:feet|legs|supports|casters)\b/.test(word))face='below';
  const axis=['sides','left','right'].includes(face)?0:['front','back'].includes(face)?2:1;
  let dims;
  if(Object.hasOwn(profiles,profile)){
    const scale=Math.max(...size)/32;
    dims=profiles[profile][1].map(v=>Math.max(2,Math.round(v*scale)));
    if(['cylinder','torus'].includes(kind))[dims[1],dims[axis]]=[dims[axis],dims[1]];
  }else dims=primitiveSize[kind].map((v,j)=>Math.max(2,Math.round(Math.min(v,size[j])*.48)));
  if(pitched){
    kind='roof';
    dims=['r11',Math.max(3,Math.round(size[0]*.28)),'r11'];
  }else if(small){
    kind=['box','cylinder','ellipsoid'].includes(kind)?kind:'cylinder';
    dims=[3,3,3];
    dims[axis]=2;
  }else if(narrow&&!flat&&profile!=='bar'){
    kind=['box','capsule','cylinder','spindle'].includes(kind)?kind:'cylinder';
    dims=[2,2,2];
    dims[axis]=Math.min(30,Math.round(Math.max(...size)*(/\b(?:long|pole|shaft|antenna|aerial)\b/.test(word)?1.04:.64)));
  }else if(lid||foot||flat){
    const round=profile==='disk'||/\b(?:round|circular|disc|disk)\b/.test(word);
    kind=round?'cylinder':flat?'box':['cylinder','box','dome'].includes(kind)?kind:'box';
    dims=size.map((v,i)=>i===axis?2:Math.max(2,Math.min(30,Math.round(v*(lid||foot?1.05:.84)))));
  }
  return {kind,face,dims};
}

// Repeat a cross-section along a rising diagonal. Keep adjacent copies overlapping.
function stepped(part,count){
  const rise=part.size[1]*1.85;
  return repeatAlong(part,{axis:2,count,span:(count-1)*part.size[2]*1.8})
    .map((copy,i)=>({...copy,at:[copy.at[0],copy.at[1]+i*rise,-copy.at[2]]}));
}

export function inventoryLayout([names,labels,color,faces],definition,prompt){
  const shapes=labels.map(k=>Object.hasOwn(profiles,k)?profiles[k][0]:k);
  const title=prompt.toLowerCase();
  const tint=title.match(swatch)?.[0];
  const literal=solids[title.match(/\b(cube|block|brick|slab|box|cylinder|sphere|cone|torus|pyramid)\b$/)?.[0]];
  if(literal&&(!definition||/^(?:(?:a|an|plain|simple|solid|small|large|big|red|black|white|gray|yellow|blue|green|purple|orange|pink|teal|gold|silver|wood|brown|cream) )*\w+$/.test(title))){
    const size=/\b(cube|block)\b/.test(title)?[16,16,16]:primitiveSize[literal];
    return readFabricationLayout(['solid',literal,tint??color,...size,'base'].join(' '));
  }
  const words=names.map(n=>n.trim().toLowerCase().replace(/[^a-z0-9 -]/g,' '));
  const inventory=words.join(', ');
  const meaning=definition.toLowerCase().replace(/\b(?:without|no) [^,;.]+?(?= and with |[,;.]|$)/g,'');
  const evidence=meaning+'; '+inventory;
  const has=re=>re.test(evidence),defined=re=>re.test(meaning);
  // A definition can rule out a hallucinated part, e.g. supports on a ball or a lid on an open vessel.
  const flat=has(/\b(?:seat|seating|deck|tabletop|writing surface|flat top|worktop|board with wheels|operated by foot)\b/)||
    has(/\btop\b/)&&has(/\blegs\b/);
  const rounded=has(/\b(?:cylindrical|rounded|round|circular)\b/);
  const basin=has(/\b(?:basin|drinking glass|bowl-shaped vessel)\b/);
  const vessel=basin||has(/\b(?:vessel|pot|jar|bin|container|pan|canister|bowl|flask)\b/)&&!defined(/\b(?:rectangular|appliance|cutlery|scoop)\b/);
  const open=basin||defined(/\b(?:open|uncovered|cultivated)\b/);
  const pedestal=basin&&has(/\b(?:stand|stem|pedestal|raised|ornamental)\b/);
  const shelves=has(/\b(?:shelves|shelving|top shelf|bottom shelf)\b/);
  const upright=has(/\b(?:tower|spire|column|pillar)\b/);
  const figure=defined(/\b(?:figure of a person|human figure)\b/);
  const band=defined(/\b(?:spectacles|both eyes|pair of lenses)\b/);
  const rolled=has(/\b(?:drumhead|membrane|hollow cylinder)\b/)||rounded&&has(/\brim\b/);
  const gripTool=defined(/\b(?:hand tool|cutlery|racket)\b/);
  const heavy=has(/\b(?:heavy|rigid|metal) head\b/);
  const electronic=defined(/\b(?:electronic (?:receiver|equipment|device)|digital|electric appliance)\b/);
  const shell=electronic||has(/\b(?:rectangular|housing|drawer|drawers|zipper|pockets?|bag|storage space|appliance|enclosure|screen|box)\b/);
  const shaft=has(/\b(?:pole|stem|stalk|rod|wick|stick|shaft|mast|post|socket)\b/);
  const pickups=defined(/\bsound waves\b/);
  const pairedCups=!pickups&&has(/\b(?:ear cups|earpads|earpieces|earbuds|over (?:or inserted into )?the ear|headband)\b/);
  const optical=has(/\b(?:eyepiece|objective lens|magnifier)\b/)&&!shell;
  const tube=has(/\b(?:hollow tube|narrow tube|mouthpiece|flared bell)\b/);
  const petals=has(/\bpetals?\b/);
  const leaves=has(/\b(?:leaves|spines|petals?)\b/)&&!defined(/\btrunk\b/);
  const layered=has(/\b(?:upper|head|top|tongue)\b/)&&has(/\b(?:bottom|base|lower)\b/);
  const stairs=has(/\b(?:steps|treads|risers)\b/)&&!has(/\b(?:rungs|parallel members)\b/);
  const light=has(/\b(?:bulb|light source|reflector|headlamp|lampshade|socket|illumination|light)\b/);
  const canopy=has(/\b(?:canopy|shade|lampshade|parasol)\b/);
  const elongated=has(/\b(?:thin|slender|long|narrow|pointed|stick)\b/);
  const neck=!figure&&(has(/\bneck\b/)||open&&defined(/\b(?:jar|narrow mouth)\b/));
  const portable=defined(/\b(?:handheld|hand-held|portable|carrying)\b/);
  const handled=has(/\b(?:grip|handle|handles)\b/)&&!/\bwithout handles?\b/i.test(definition);
  const wheeled=has(/\b(?:wheels?|wheeled|tires?)\b/);
  const drawers=has(/\bdrawers?\b/);
  const supported=flat&&!wheeled;
  const soft=has(/\b(?:cushions?|upholstered|padding)\b/);
  const strings=has(/\b(?:stringed|frets?|fretboard)\b/);
  const shallow=has(/\b(?:shallow|wide|flat)\b/);
  const implement=gripTool||defined(/\b(?:utensil|implement|tool|cooking vessel|stewing)\b/);
  const closed=has(/\b(?:lid|stopper|cap|capped|sealed|pressurized|vacuum)\b/)&&!open;
  const stemCap=shaft&&has(/\bcap\b/)&&!vessel;
  const projecting=has(/\b(?:spout|nozzle)\b/)&&!open;
  const frontPanel=has(/\b(?:front panel|grill|grille|front cover|window)\b/);
  const access=shell&&(frontPanel||has(/\b(?:door|hatch|delivery|storage space)\b/));
  const radial=has(/\b(?:rotor|motor|propeller|movement of air|current of air)\b/)&&has(/\bblades?\b/);
  const uprightFrame=has(/\b(?:frame|rails|uprights)\b/)&&has(/\b(?:upright|vertical|ledge|at the bottom)\b/);
  const explicitGroup=defined(/\b(?:ball|trunk|scoop|rungs|parallel members)\b/)||radial||pedestal||optical;
  // The established repeat, radial, organic and bent primitives need matching structural
  // evidence. A lone "handle", "case", "cap" or "wheel" no longer selects an assembly.
  if(explicitGroup||projecting&&handled&&!flat||!flat&&wheeled&&defined(/\b(?:cart|vehicle|wheel)\b/)||
     !flat&&!vessel&&has(/\broof\b/)&&defined(/\bbox\b/)){
    let features=inventory;
    if(pedestal)features='bowl, stem';
    if(optical)features+=' tube lens';
    if(radial)features+=' rotor';
    if(defined(/\bball\b/))features='ball';
    if(defined(/\bcart\b/)&&handled&&wheeled)features+=' open tray';
    const matched=assembleFabricationComponents(features,meaning,title);
    if(matched)return matched;
  }

  // Select a load-bearing primitive. Each modifier controls one geometric property.
  const rootProfile=labels[0];
  const suggested=profiles[rootProfile]?.[1]??primitiveSize[shapes[0]];
  let shape=shapes[0],size=suggested,paint=color;
  if(uprightFrame&&!shelves&&!band&&!pairedCups&&!frontPanel){
    const rows=['frame box '+(tint??paint)+' 15 25 2 base',
      'void box black r7 r9 r9 through-front frame',
      'beam box '+(tint??paint)+' 15 2 3 below frame'];
    if(has(/\b(?:shelf|ledge|platform)\b/))rows.push('ledge box silver 16 2 10 front beam');
    if(wheeled)rows.push('rollers cylinder black 2 6 6 sides beam');
    if(handled)rows.push('grips box black 2 2 7 over-x-2 frame');
    return readFabricationLayout(rows.join('\n'),title,{graph:true});
  }
  if(stairs){
    const count=Number(title.match(/\b([3-9]|10)\b/)?.[1]??6);
    const [tread]=readFabricationLayout('step box '+(tint??'wood')+' 18 3 6 base').parts;
    return validateFabricationRecipe({parts:stepped(tread,count)});
  }else if(leaves){
    shape='capsule';size=[petals?2:6,21,petals?2:6];paint='green';
  }else if(tube){
    shape='cylinder';size=[4,23,4];paint=has(/\bbrass\b/)?'brass':color;
  }else if(shelves){
    shape='box';size=[19,26,2];paint='wood';
  }else if(pairedCups){
    shape='arch';size=[21,19,4];paint='gray';
  }else if(band){
    shape='box';size=[5,1,2];
  }else if(figure){
    shape='ellipsoid';size=[16,15,16];
  }else if(upright){
    shape='frustum';size=[12,27,12];paint='cream';
  }else if(rolled&&!vessel){
    shape='cylinder';size=[20,14,20];
  }else if(flat){
    shape=rounded?'cylinder':'box';
    size=wheeled?[9,2,28]:[drawers||has(/\b(?:long|more than one|surface|tabletop|flat top)\b/)?28:17,soft?4:2,15];
    paint=soft?color:'wood';
  }else if(shaft&&!vessel&&!strings&&!shell||canopy){
    shape='cylinder';size=[canopy?2:stemCap?6:4,canopy?23:18,canopy?2:stemCap?6:4];
    paint=stemCap?'cream':canopy?'gray':color;
  }else if(strings){
    shape='ellipsoid';size=[16,16,5];paint='wood';
  }else if(vessel){
    shape=open&&neck?'ellipsoid':'cylinder';
    size=shallow?[19,6,19]:[15,neck?17:16,15];
    if(has(/\bmetal\b/))paint='silver';
  }else if(shell){
    shape=access&&!frontPanel&&!has(/\btall\b/)?'arch':'box';
    size=has(/\btall\b/)?[18,27,11]:has(/\bscreen\b/)?[26,16,3]:shape==='arch'?[14,14,21]:[22,15,10];
  }else if(light||elongated&&rounded||heavy||pickups){
    shape='cylinder';size=[6,19,6];paint='gray';
  }else if(gripTool||implement&&handled){
    shape='capsule';size=[3,19,3];paint='silver';
  }else if(layered){
    shape='box';size=[8,3,22];
  }else if(defined(/\b(?:staff|pole|post|rod|shaft|stick)\b/)){
    shape='cylinder';size=[3,26,3];
  }else if(defined(/\b(?:thin flat|small flat|flat strip|flat sheet|flat rectangular)\b/)){
    shape='box';size=[6,24,2];
  }
  const dial=has(/\b(?:dial|hour hand|timepiece)\b/);
  if(!(dial||leaves||tube||shelves||pairedCups||band||figure||upright||rolled||strings||flat&&wheeled||
      vessel||drawers||access||pickups||heavy||light||layered||gripTool||neck||radial)){
    const fitted=spatialLayout([words,shapes,color,faces],definition.toLowerCase(),tint,title);
    if(fitted)return fitted;
  }
  if(dial){shape='cylinder';size=[18,3,18]}
  const main=petals?paint:tint??paint;
  const rows=[['body',shape,main,...size,'base'].join(' ')];
  const add=(name,kind,ink,dims,face,parent='body',offset='')=>{
    if(rows.length<6)rows.push([name,kind,ink,...dims,face,parent,offset].join(' ').trim());
  };
  const hardware=main==='black'?'silver':'black';
  if(leaves){
    add('growth','ellipsoid',main,[6,10,3],'sides','body','@y2');
    if(petals)add('core','sphere','yellow',[5,5,5],'above');
  }
  if(tube&&has(/\b(?:flare[ds]?|bell|funnel)\b/))add('flare','frustum',main,[13,9,13],'below');
  if(tube&&has(/\bmouthpiece\b/))add('lip','cylinder',hardware,[6,2,6],'above');
  if(shelves){
    add('rails','box',main,[2,'r10',6],'sides','body','@z8');
    add('shelves','box',main,['r10',1,8],'row-y-5');
  }
  if(band)add('lenses','ellipsoid',defined(/\bdarkened\b/)?'black':hardware,[10,8,2],'sides');
  if(pairedCups){
    add('clearance','box',main,['r8','r8','r9'],'through-front','body','@y-3');
    add('pads','cylinder','black',[4,9,9],'sides','body','@y-6');
  }
  if(figure){
    add('torso','ellipsoid',main,['r8','r8','r8'],'above');
    if(has(/\b(?:head|face)\b/))add('head','sphere',main,[10,10,10],'above','torso');
    if(has(/\barms?\b/))add('arms','cylinder','wood',[9,1,1],'sides','torso');
  }
  if(rolled&&!vessel){
    add('rim','cylinder',hardware,['r11',1,'r11'],'above');
    if(has(/\b(?:both|each end|bottom|base)\b/))add('foot','cylinder',hardware,['r11',1,'r11'],'below');
  }
  if(heavy)add('head','box','silver',[16,6,6],'above');
  if(pickups)add('receiver','ellipsoid',hardware,['r18',12,'r18'],'above');
  if(upright&&light){
    add('ledge','cylinder',hardware,[10,2,10],'above');
    add('bulb','cylinder','yellow',[7,5,7],'above','ledge');
    add('cover','cone',hardware,[10,4,10],'above','bulb');
  }
  if(access&&frontPanel){
    add('bezel','box',hardware,['r9','r9',1],'front');
    add('inset','box',has(/\b(?:window|glass)\b/)?'teal':'gray',['r8','r7',1],'front','bezel','@x-1');
    if(has(/\b(?:grill|grille|vents|slots)\b/))add('vents','box',hardware,['r9',1,1],'row-y-4','inset');
    if(handled||has(/\bdoor\b/))add('pull','box','silver',['r7',1,2],'front','inset','@y6');
  }else if(access){
    add('door',shape,hardware,['r9','r9',1],'front');
    add('panel',shape,main,['r9','r9',1],'front','door');
    add('pull','box',hardware,[4,1,2],'front','panel','@y3');
  }
  if(dial){
    add('face','cylinder','cream',['r9',1,'r9'],'above');
    add('pointer','box','black',[1,1,7],'above','face','@z-4');
    add('marker','box','black',[5,1,1],'above','face','@x3');
  }
  if(supported){
    const length=soft&&has(/\bupholstered\b/)?5:15;
    add('supports','box','wood',[2,length,2],'feet-4');
    if(has(/\b(?:backrest|back support|back)\b/)&&!/\bwithout a back\b/i.test(definition))
      add('rest','box',main,['r10',14,soft?4:2],'above','body','@z-9');
    if(has(/\barmrests?\b/))add('arms','box',main,[2,7,'r9'],'sides','body','@y7');
  }
  if(flat&&wheeled){
    add('rollers','cylinder',hardware,[2,4,4],'axles');
    if(has(/\bhandlebars?\b/)&&!defined(/\bboard with wheels\b/)){
      add('column','cylinder','silver',[2,23,2],'above','body','@z8');
      add('grip','box',hardware,[14,2,2],'above','column');
    }
  }
  if(drawers){
    if(flat){
      add('drawer','box',main,['r9',defined(/\bwriting surface\b/)?4:10,'r9'],'below');
      add('pulls','box',hardware,[5,1,2],'row-x-2','drawer');
    }else{
      add('panels','box',main,['r9',4,'r1'],'row-y-3');
      add('pulls','box',hardware,[5,1,3],'row-y-3');
    }
  }
  if(canopy||stemCap){
    add('cover',light?'frustum':'dome',tint??(stemCap?'brown':color),[light?14:26,light?10:6,light?14:26],'above');
  }
  if(shaft&&has(/\b(?:base|stand|socket|pedestal)\b/)&&!stemCap&&!vessel&&!portable)
    add('foot','cylinder',hardware,[13,2,13],'below');
  if(has(/\bwick\b/))add('filament','cylinder','black',[1,3,1],'above');
  if(has(/\bpointed\b/)||has(/\btip\b/)&&elongated)add('point','cone','wood',['r10',6,'r10'],'above');
  if(light&&!canopy&&!shell&&!upright&&has(/\b(?:transparent|protective case|cage)\b/)){
    add('trim','cylinder',hardware,['r15',3,'r15'],'above');
    add('foot','cylinder',hardware,['r15',3,'r15'],'below');
    add('frame','box',hardware,[1,'r11',1],'sides');
  }else if(light&&!canopy&&!shell&&!upright){
    add('reflector','cylinder',hardware,['r16',5,'r16'],'above');
    add('glass','dome','cream',['r8',2,'r8'],'above','reflector');
    add('switch','box','red',[2,3,1],'front');
  }
  if(neck||strings){
    add('neck',strings?'box':'cylinder',main,strings?[3,22,2]:['r4',8,'r4'],'above');
    if(strings)add('tip','box',main,[5,5,2],'above','neck');
  }
  if(has(/\b(?:sound hole|soundboard|resonator)\b/))add('sound','cylinder','black',[5,5,2],'front');
  if(has(/\bbridge\b/))add('bridge','box','brown',[7,1,2],'front','body','@y-6');
  if(vessel||has(/\b(?:bowl|scoop)\b/)&&implement){
    if(!vessel){
      add('head','ellipsoid',main,[9,12,3],'above');
      add('hollow','cylinder',main,['r8','r8','r5'],'recess-front','head');
    }else if(open||!closed){
      add('hollow','cylinder',main,['r8','r8','r8'],'cut-top',neck?'neck':'body');
      add('rim','torus',main,['r11',1,'r11'],'above',neck?'neck':'body');
    }else{
      add('lid','cylinder',hardware,['r11',2,'r11'],'above',neck?'neck':'body');
    }
  }
  if(has(/\btines?\b/)){
    add('crosspiece','box',main,[9,2,2],'above');
    add('prongs','box',main,[1,8,1],'over-x-4','crosspiece');
  }
  if(shell&&has(/\blens\b/)){
    add('mount','cylinder',hardware,[12,12,5],'front');
    add('glass','cylinder','teal',[9,9,2],'front','mount');
  }
  if(shell&&has(/\bscreen\b/)){
    add('glass','box','teal',['r9','r9',1],'front');
    if(has(/\b(?:stand|base)\b/))add('base','box',hardware,[15,2,7],'below');
  }
  if(implement&&vessel)add('shaft','box',hardware,[15,2,3],'right');
  if(handled&&(vessel||canopy||defined(/\b(?:loop|ring|curved handle)\b/))&&!light&&!flat&&!implement&&!open&&!neck&&!stemCap&&!access&&!tube&&(!portable||canopy)){
    if(canopy)add('grip','capsule',hardware,[3,7,3],'below');
    else add('grip','torus',hardware,[2,8,8],'right');
  }
  if(shell&&closed&&!access)add('lid','box',hardware,['r10',2,'r10'],'above');
  if(shell&&portable)add('grip','arch',hardware,[8,3,2],'above',closed&&!access?'lid':'body');
  if(has(/\bpockets?\b/))add('pouch','box',main,['r8','r4',4],'front','body','@y-4');
  if(shell&&handled&&rows.length===1){
    add('grip','arch',hardware,['r9',5,4],'above');
    if(electronic)add('controls','box',hardware,[3,2,1],'row-x-4');
  }
  if(rows.length===1&&layered){
    add('spacer','box',hardware,['r8',4,'r3'],'above','body','@z-7');
    add('upper','box',main,['r11',4,20],'above','spacer','@z9');
  }
  // Unfamiliar part vocabulary still carries usable shapes and placements from the model.
  // Do not fabricate duplicates of the same noun or add decorative clutter to a resolved graph.
  if(rows.length===1){
    const seen=new Set([words[0]]);
    const occupied=new Set();
    for(let i=1;i<words.length;i++){
      const word=words[i];
      if(!word||seen.has(word)||word===title)continue;
      seen.add(word);
      // Do not merge distinct parts into the same spot. A pair of sides
      // occupies both lateral anchors, and repeated supports occupy the base.
      const available=[faces[i-1],'front','above','below','back','right','left'];
      const candidates=available.map(face=>fitDetail(word,shapes[i],face,size,labels[i]));
      const detail=candidates.find(({face})=>face==='sides'?!occupied.has('left')&&!occupied.has('right'):
        !occupied.has(face==='feet-4'?'below':face));
      if(!detail)continue;
      const {kind,face,dims}=detail;
      if(face==='sides'){occupied.add('left');occupied.add('right')}
      else occupied.add(face==='feet-4'?'below':face);
      const name='detail'+i;
      add(name,kind,i===1?main:hardware,dims,face);
      if(kind==='arch'&&labels[i]==='handle'&&face!=='sides'&&dims[0]>=6&&dims[1]>=5){
        add('gap'+i,'box',hardware,['r6','r7','r9'],'through-front',name,'@y-3');
      }
    }
  }
  // Keep a cavity local to its own part, even with other parts on the same
  // face. Only cut the inferred primitive if no stronger solver replaced it.
  if(size===suggested&&rows.length<6){
    if(rootProfile==='tube')add('bore','cylinder','black',['r6','r9','r6'],'through-top');
    if(rootProfile==='bowl')add('interior','cylinder','black',['r8','r8','r8'],'recess-top');
    if(rootProfile==='handle')add('handhold','box','black',['r6','r7','r9'],'through-front','body','@y-3');
    if(rootProfile==='wheel')add('hub','cylinder',hardware,['r5','r2','r5'],'above');
  }
  const plan=readFabricationLayout(rows.join('\n'),title,{graph:true});
  if(leaves&&petals){
    const core=plan.parts.at(-1);
    const ink=fabricationColors[tint??color];
    const petal={shape:'ellipsoid',color:ink,size:[.08,.135,.045]};
    plan.parts.push(...repeatFabricationPart(petal,{center:core.at,axis:'front',count:6,radius:.15}));
    return validateFabricationRecipe(plan);
  }
  return plan;
}
