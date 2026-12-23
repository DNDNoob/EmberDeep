import {ELEMENTS,isMetal,radioactive} from './elements.js';
import {ROWS,ALLOY_ROWS} from './more-compounds.js';

// Everyday, mineral and industrial substances (docs/voxel.md). Data only: what each is made of, how it is bonded and gripped, and its handbook
// density (g/cm3), melting and boiling points (deg C, rounded; null where it breaks down first or has no single value). Behavior in the voxel
// world is derived from these in ../materials.js. Mixtures list their `parts` instead of a formula.
// Fields: comp (atoms per formula unit), color, density, melt, boil, bondType, grip (if not the bond's own), ignite (deg C, burns),
// melts:'name' (what the melt freezes back into), breaks:[deg C,'name'] (heated, it turns into something else), canon (the substance a bare
// formula stands for), alloy:{symbol:[min,max] atom fraction}.

// "Ca(OH)2" -> {Ca:1,O:2,H:2}
export function parseFormula(text){
  const stack=[{}],re=/([A-Z][a-z]?)(\d*)|(\()|(\))(\d*)/g;
  let m;
  while((m=re.exec(text))){
    const top=stack[stack.length-1];
    if(m[1])top[m[1]]=(top[m[1]]||0)+(+m[2]||1);
    else if(m[3])stack.push({});
    else{const g=stack.pop(),into=stack[stack.length-1];for(const k in g)into[k]=(into[k]||0)+g[k]*(+m[5]||1)}
  }
  return stack[0];
}

export const COMPOUNDS={};
const add=(id,label,formula,density,melt,boil,bondType,color,o={})=>{
  COMPOUNDS[id]={id,label,formula,comp:formula?parseFormula(formula):null,density,melt,boil,bondType,color,...o};
};
const mix=(id,label,parts,density,melt,color,o={})=>add(id,label,null,density,melt,null,o.bondType||'network',color,{...o,parts});

// water, and things that dissolve or soak
add('water','Water','H2O',1.0,0,100,'hydrogen',0x3b7fd4,{canon:true});
add('brine','Salt water',null,1.2,-21,108,'hydrogen',0x6aa9d8,{parts:[['water',0.77],['salt',0.23]]});
// rock-forming minerals and rocks
add('quartz','Quartz','SiO2',2.65,1713,2950,'network',0xe6e2da,{canon:true,melts:'glass'});
add('feldspar','Feldspar','KAlSi3O8',2.56,1200,null,'network',0xd8a58c,{canon:true});
add('mica','Mica','KAl3Si3O10(OH)2',2.83,1300,null,'network',0x3b3630,{grip:'crystal',canon:true});
add('olivine','Olivine','Mg2SiO4',3.27,1890,null,'network',0x8ca24a,{canon:true});
add('talc','Talc','Mg3Si4O10(OH)2',2.75,null,null,'network',0xd4ded0,{grip:'waxy',canon:true});
mix('granite','Granite',[['quartz',0.3],['feldspar',0.6],['mica',0.1]],2.7,1215,0xb9a79c,{melts:'basalt'});
mix('basalt','Basalt',[['feldspar',0.6],['olivine',0.4]],3.0,1200,0x45444a);
mix('obsidian','Obsidian',[['quartz',0.75],['feldspar',0.25]],2.4,1100,0x1f1b24,{grip:'fused'});
mix('sandstone','Sandstone',[['quartz',0.85],['calcite',0.15]],2.3,1600,0xc7a368,{grip:'crystal'});
add('clay','Clay','Al2Si2O5(OH)4',2.6,1750,null,'film',0xa8735a,{canon:true,grip:'damp'});
// carbonates, sulfates and salts
add('calcite','Calcite','CaCO3',2.71,null,null,'ionic',0xece6cf,{canon:true,breaks:[840,'quicklime']});
add('limestone','Limestone','CaCO3',2.6,null,null,'ionic',0xcfc6a4,{breaks:[840,'quicklime']});
add('marble','Marble','CaCO3',2.7,null,null,'ionic',0xe9e8ee,{grip:'interlocked',breaks:[840,'quicklime']});
add('chalk','Chalk','CaCO3',2.4,null,null,'ionic',0xf3f1e8,{grip:'waxy',breaks:[840,'quicklime']});
add('dolomite','Dolomite','CaMg(CO3)2',2.85,null,null,'ionic',0xd8cdbc,{canon:true,breaks:[800,'quicklime']});
add('gypsum','Gypsum','CaSO4(H2O)2',2.32,null,null,'ionic',0xeae3da,{canon:true});
add('salt','Rock salt','NaCl',2.17,801,1465,'ionic',0xf2e6e2,{canon:true});
add('sylvite','Sylvite','KCl',1.98,770,1420,'ionic',0xeccfc4,{canon:true});
add('bakingSoda','Baking soda','NaHCO3',2.2,null,null,'ionic',0xf6f6f2,{canon:true,grip:'contact',breaks:[200,'sodaAsh']});
add('sodaAsh','Soda ash','Na2CO3',2.54,851,null,'ionic',0xeceae2,{canon:true,grip:'contact'});
// lime
add('quicklime','Quicklime','CaO',3.34,2613,2850,'ionic',0xe4e0d2,{canon:true,grip:'contact'});
add('slakedLime','Slaked lime','Ca(OH)2',2.21,null,null,'ionic',0xf0eee6,{canon:true,grip:'damp',breaks:[580,'quicklime']});
// ores and oxides
add('hematite','Hematite','Fe2O3',5.26,1565,null,'ionic',0x8e3b30,{canon:true,grip:'interlocked'});
add('magnetite','Magnetite','Fe3O4',5.17,1597,null,'ionic',0x35343c,{canon:true,grip:'interlocked'});
add('rust','Rust','FeO(OH)',3.8,null,null,'ionic',0xa8531f,{canon:true,grip:'waxy'});
add('pyrite','Pyrite','FeS2',5.0,1180,null,'ionic',0xc9b458,{canon:true,grip:'interlocked'});
add('malachite','Malachite','Cu2CO3(OH)2',3.8,null,null,'ionic',0x2f9a6c,{canon:true,breaks:[200,'copperOxide']});
add('copperOxide','Copper oxide','CuO',6.31,1326,null,'ionic',0x2b2624,{canon:true,grip:'contact'});
add('zincOxide','Zinc oxide','ZnO',5.61,1975,null,'ionic',0xf1f1ec,{canon:true,grip:'contact'});
add('titania','Titanium dioxide','TiO2',4.23,1843,2972,'ionic',0xfafaf6,{canon:true});
add('alumina','Alumina','Al2O3',3.95,2072,2977,'ionic',0xdfe3ea,{canon:true,grip:'interlocked'});
add('magnesia','Magnesia','MgO',3.58,2852,3600,'ionic',0xeeeeee,{canon:true});
add('siliconCarbide','Silicon carbide','SiC',3.21,null,null,'network',0x3a4650,{canon:true,grip:'adamant'});
// soils: hard mineral grains with a little plant matter; wet, they are held only by water films
mix('soil','Soil',[['quartz',0.45],['clay',0.3],['feldspar',0.15],['cellulose',0.1]],1.6,null,0x6b4a2e,{grip:'packed'});
mix('wetSoil','Mud',[['clay',0.45],['quartz',0.3],['water',0.25]],1.7,null,0x37251a,{bondType:'film',grip:'film'});
add('ice','Ice','H2O',0.92,0,100,'hydrogen',0xbfe2f6,{});
// made things
add('glass','Glass','SiO2',2.5,1400,null,'network',0xbfe4e0,{grip:'fused',clear:true,melts:'glass'});
mix('brick','Brick',[['clay',0.6],['quartz',0.4]],1.9,1600,0xa8482f,{grip:'crystal'});
mix('porcelain','Porcelain',[['clay',0.5],['feldspar',0.25],['quartz',0.25]],2.4,1700,0xf4f1ea,{grip:'fused'});
mix('concrete','Concrete',[['quartz',0.7],['slakedLime',0.2],['water',0.1]],2.4,1500,0x9b9a94,{grip:'interlocked'});
// carbon and things that burn
add('graphite','Graphite','C',2.26,null,null,'network',0x3d3f45,{grip:'waxy'});
add('diamond','Diamond','C',3.51,null,null,'network',0xc8f4ff,{grip:'adamant'});
add('charcoal','Charcoal','C',0.45,null,null,'network',0x2a2724,{grip:'crystal',ignite:350});
mix('coal','Coal',[['graphite',0.85],['water',0.15]],1.35,null,0x1c1b1d,{grip:'crystal',ignite:450});
add('cellulose','Cellulose','C6H10O5',1.5,null,null,'molecular',0xe8ddc0,{canon:true,grip:'fiber',ignite:400});
add('sugar','Sugar','C12H22O11',1.59,186,null,'molecular',0xfbf6ee,{canon:true,grip:'contact',ignite:350});
add('wax','Paraffin wax','C25H52',0.9,55,370,'molecular',0xf1e7c6,{canon:true,ignite:250});
add('sulfur','Sulfur','S',2.07,115,445,'molecular',0xe6d22c,{ignite:260});
// gases
add('methane','Methane','CH4',0.0007,-182,-161,'molecular',0xbcd8ff,{canon:true,ignite:580});
add('carbonDioxide','Carbon dioxide','CO2',0.0018,-78,-78,'molecular',0xc8c8c8,{canon:true});
add('hydrogen','Hydrogen','H2',0.00008,-259,-253,'molecular',0xf4f4ff,{ignite:500});
add('oxygen','Oxygen','O2',0.0013,-219,-183,'molecular',0xa8d4ff,{});
add('nitrogen','Nitrogen','N2',0.0012,-210,-196,'molecular',0xc8d0ff,{});
// metals and alloys
add('iron','Iron','Fe',7.87,1538,2861,'metallic',0x8d8f94,{});
add('copper','Copper','Cu',8.96,1085,2562,'metallic',0xc87a48,{});
add('aluminum','Aluminum','Al',2.70,660,2519,'metallic',0xcfd4da,{});
add('tin','Tin','Sn',7.27,232,2586,'metallic',0xd6d4cc,{});
add('zinc','Zinc','Zn',7.13,420,907,'metallic',0xa9b2b6,{});
add('gold','Gold','Au',19.3,1064,2836,'metallic',0xf0c43c,{});
add('steel','Steel',null,7.85,1450,null,'metallic',0x77808a,{comp:{Fe:98,C:2},alloy:{Fe:[0.9,0.995],C:[0.005,0.1]}});
add('stainless','Stainless steel',null,8.0,1420,null,'metallic',0xc2c8cd,{comp:{Fe:7,Cr:2,Ni:1},alloy:{Fe:[0.6,0.8],Cr:[0.1,0.25],Ni:[0.05,0.15]}});
add('bronze','Bronze',null,8.8,950,null,'metallic',0xb08143,{comp:{Cu:9,Sn:1},alloy:{Cu:[0.72,0.95],Sn:[0.05,0.28]}});
add('brass','Brass',null,8.5,930,null,'metallic',0xd4ad4a,{comp:{Cu:2,Zn:1},alloy:{Cu:[0.55,0.8],Zn:[0.2,0.45]}});

/* ---------- the elements ---------- */
// Every element is a substance. The ones already above (graphite stands for carbon) are reused; the rest are added here from the periodic table,
// with their bond taken from the family: metals share electrons, boron to tellurium make networks, other nonmetals make molecules, noble gases none.
export const ELEMENT_SUBSTANCE={H:'hydrogen',C:'graphite',N:'nitrogen',O:'oxygen',Al:'aluminum',S:'sulfur',Fe:'iron',Cu:'copper',Zn:'zinc',Sn:'tin',Au:'gold'};
const PAIRED=new Set(['F','Cl','Br','I']);   // these go about two atoms at a time
const GLOWERS=new Set(['Pm','Po','At','Ra','Ac','Am','Cm','Cf','Es']);   // radioactive enough to shine a little
// the superheavies are gone almost as soon as they are made: seconds before the lump vanishes
const fleeting=z=>z<104?null:z<107?[12,20]:z<113?[6,10]:[1.5,3];
for(const e of ELEMENTS){
  if(ELEMENT_SUBSTANCE[e.symbol])continue;
  const id=e.name.toLowerCase(),bondType=e.category==='noble'?'none':isMetal(e)?'metallic':e.category==='metalloid'?'network':'molecular';
  const o={element:e.symbol,radioactive:radioactive(e)};
  if(e.category==='alkali')o.grip='waxy';   // soft enough to cut with a knife
  if(e.symbol==='Mg'){o.ignite=480;o.burnsTo='fire'}
  if(e.symbol==='P'){o.ignite=260;o.burnsTo='fire'}
  if(GLOWERS.has(e.symbol))o.emit=0.35;
  if(fleeting(e.z))o.life=fleeting(e.z);
  add(id,e.name,e.symbol+(PAIRED.has(e.symbol)?'2':''),e.density,e.melt,e.boil,bondType,e.color,o);
  ELEMENT_SUBSTANCE[e.symbol]=id;
}


/* ---------- more compounds and alloys (more-compounds.js) ---------- */
// After the elements, so the ids of everything above stay where they were.
const BOND_OF={i:'ionic',n:'network',c:'molecular',h:'hydrogen'};
const idOf=label=>label.replace(/'/g,'').split(/[^A-Za-z0-9]+/).filter(Boolean).map((w,i)=>i?w[0].toUpperCase()+w.slice(1):w.toLowerCase()).join('');
const value=v=>v==='-'?null:+v;
const rows=text=>text.split('\n').filter(line=>line&&line[0]!=='#').map(line=>line.split('|'));
for(const [formula,label,density,melt,boil,color,bond,flags=''] of rows(ROWS)){
  const id=idOf(label),o={canon:true};
  if(COMPOUNDS[id])throw new Error('voxel: compound listed twice: '+id);
  const burns=/f(\d*)/.exec(flags);
  if(burns){o.ignite=+burns[1]||400;o.burnsTo='fire'}
  if(flags.includes('a'))o.acid=true;
  if(flags.includes('w'))o.grip='waxy';
  if(flags.includes('k'))o.grip='crystal';
  if(flags.includes('p'))o.grip='contact';
  add(id,label,formula,+density,value(melt),value(boil),BOND_OF[bond],parseInt(color,16),o);
}
for(const [label,recipe,ranges,density,melt,color] of rows(ALLOY_ROWS)){
  const comp=Object.fromEntries(recipe.split(' ').map(p=>{const m=/^([A-Z][a-z]?)(\d+)$/.exec(p);return[m[1],+m[2]]}));
  const alloy=Object.fromEntries(ranges.split(' ').map(p=>{const m=/^([A-Z][a-z]?)([\d.]+)-([\d.]+)$/.exec(p);return[m[1],[+m[2],+m[3]]]}));
  add(idOf(label),label,null,+density,+melt,null,'metallic',parseInt(color,16),{comp,alloy});
}
