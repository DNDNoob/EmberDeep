// The voxel engine's material and reaction tables (docs/voxel.md). A material id is its index in MATERIALS (the grid stores 16 bits), so ids are
// stable: the hand-made rows come first in a fixed order, then the substances of chem/compounds.js with their molten and vapor forms, in table
// order. Only chem/combine.js adds more while the game runs. 0 is air.
//   phase     'solid' holds its shape while something supports it | 'powder' falls and piles | 'liquid' falls and levels | 'gas' rises
//   density   g/cm3; a falling thing sinks through any lighter liquid or gas
//   hardness  how many swings break it (Infinity: never, and it always counts as support)
//   bond      how far in meters a solid can reach sideways from what holds it up before it comes loose
//   slide     chance per step that a resting loose piece tumbles off to the side (how flat its piles are)
//   sub       the substance it is made of (COMPOUNDS id); hardness, bond, slide and phase follow from its bond and grip (chem/bonds.js)
//   yields    the supply you get for breaking it (a material name), or null
//   life      [min,max] seconds before a short-lived voxel turns into `expire` (a list of [material, chance], the rest become air)
//   up, down  {at, to}: becomes `to` when heated to `at` deg C / cooled to `at`
//   ignite    deg C at which it catches fire and becomes `burnsTo`
//   heat      it is a heat source at this temperature (heatRate: how hard it drives its neighbors)
//   temp      the temperature a new voxel of it starts at (else room temperature)
//   cap       how much heat it takes to warm it (water takes a great deal, so a flame does not boil a pool away)
//   glow      drawn unlit; emit: lit, plus a little light of its own; clear/faint: drawn see-through / barely there; grain: 1 mineral speckle, 2 brick courses
import {COMPOUNDS,ELEMENT_SUBSTANCE} from './chem/compounds.js';
import {derive,gripProps,phaseAt,ROOM_T} from './chem/bonds.js';

export const AMBIENT=ROOM_T;
export const MATERIALS=[];
export const MAT={};
export const REACTIONS=[];
export const PAIRS=new Map();      // a*65536+b -> {r, flip}
export const REACTIVE=[];          // by id: takes part in some rule (the sim skips the neighbor scan for everything else)
export const AIR=0;
export const byId=id=>MATERIALS[id];

const DEFAULTS={jitter:0.16,density:1,hardness:1,bond:0,slide:0.8,flammable:false,life:null,expire:null,glow:false,emit:0,clear:false,faint:false,opacity:1,
  grain:0,sub:null,bondType:'none',up:null,down:null,ignite:null,burnsTo:null,heat:null,heatRate:1,cap:1,temp:AMBIENT,fixture:false,known:true,formula:null};
// add a material; returns its id. A name that is already taken returns the existing id.
export function register(name,def){
  if(MAT[name]!==undefined)return MAT[name];
  if(MATERIALS.length>=0xffff)throw new Error('voxel: out of material ids');
  const sub=def.sub?COMPOUNDS[def.sub]:null;
  const m={...DEFAULTS,bondType:sub?.bondType||DEFAULTS.bondType,formula:sub?.formula||null,label:sub?.label||name,...def,name};
  if(m.top===undefined)m.top=m.color;
  if(m.yields===undefined)m.yields=name;
  if(m.ignite!=null)m.flammable=true;
  if(m.hardness===Infinity)m.fixture=true;
  MAT[name]=MATERIALS.length;MATERIALS.push(m);REACTIVE.push(false);
  return MAT[name];
}

/* ---------- the hand-made rows: ids 0..20, never reorder ---------- */
const G=(grip,o={})=>({grip,phase:gripProps(grip).powder?'powder':'solid',...gripProps(grip),...o});
const M=(name,color,o)=>register(name,{color,...o});
M('air',0x000000,{phase:'gas',density:0,hardness:0,yields:null,jitter:0});
M('stone',0x7d7a76,{...G('interlocked'),density:2.7,sub:'granite',label:'Stone'});
M('dirt',0x6b4a2e,{...G('packed'),density:1.6,sub:'soil',label:'Dirt'});
M('grass',0x55863a,{...G('packed'),top:0x5f9a3c,density:1.6,sub:'soil',yields:'dirt',label:'Turf'});
M('sand',0xd8bd7e,{...G('contact'),density:1.6,sub:'quartz',jitter:0.12,label:'Sand'});
M('wood',0x7a5230,{...G('fiber'),density:0.7,sub:'cellulose',flammable:true,jitter:0.22,label:'Wood'});
M('leaf',0x3f7d34,{...G('foliage'),density:0.3,sub:'cellulose',flammable:true,jitter:0.34,label:'Leaves'});
M('water',0x3b7fd4,{phase:'liquid',density:1,sub:'water',clear:true,opacity:0.62,jitter:0.08});
M('mud',0x37251a,{...G('film'),density:1.7,sub:'wetSoil',jitter:0.12});
M('ash',0x6c6a68,{...G('contact',{slide:0.9}),density:1.5,sub:'sodaAsh',formula:null,jitter:0.2,label:'Ash'});
M('fire',0xff8a22,{phase:'gas',density:0.05,life:[0.35,0.9],glow:true,clear:true,opacity:0.85,yields:null,jitter:0.5,heat:900,heatRate:1,temp:900});
M('steam',0xdfe8ee,{phase:'gas',density:0.02,sub:'water',life:[2.5,5],expire:[['water',0.3]],clear:true,opacity:0.3,yields:null,jitter:0.05,temp:105,label:'Steam'});
M('gravel',0x8c867c,{...G('contact',{slide:0.6}),density:1.8,sub:'granite',jitter:0.3,label:'Gravel'});
M('wetSand',0xa8895a,{...G('damp'),density:1.9,sub:'quartz',jitter:0.1,label:'Wet sand'});
M('ember',0xc2461a,{...G('fiber',{hardness:1}),density:0.7,sub:'charcoal',life:[3,6],expire:[['ash',0.55]],glow:true,yields:'ash',jitter:0.6,heat:750,heatRate:1.5,temp:750,label:'Ember'});
M('bedrock',0x35323a,{phase:'solid',density:9,hardness:Infinity,bond:9,slide:0,yields:null});
M('doorframe',0x8d6a42,{phase:'solid',density:9,hardness:Infinity,bond:9,slide:0,yields:null,jitter:0.3});
M('doorleaf',0x4a2c5a,{phase:'solid',density:9,hardness:Infinity,bond:9,slide:0,yields:null,jitter:0.3});
M('doorknob',0xffd56a,{phase:'solid',density:9,hardness:Infinity,bond:9,slide:0,yields:null,glow:true,jitter:0.1});
// the forge: a bed far hotter than a wood fire, in a lining that takes no heat
M('forgeBed',0xa8300c,{phase:'solid',density:9,hardness:Infinity,bond:9,slide:0,yields:null,glow:true,jitter:0.75,heat:2000,heatRate:4,temp:2000});
M('firebrick',0x84483a,{phase:'solid',density:9,hardness:Infinity,bond:9,slide:0,yields:null,jitter:0.1,grain:2});
// glowing fuel that is not wood: water puts it out to charcoal
register('glowingCoal',{color:0xd9541f,...G('contact',{slide:0.5}),density:0.7,sub:'charcoal',life:[3,6],expire:[['ash',0.4]],glow:true,yields:'charcoal',jitter:0.6,heat:800,heatRate:1.5,temp:800,label:'Glowing coal'});

/* ---------- substances, with their other phases ---------- */
// what a melt looks like: cool ones keep their own color, hot ones shine red, orange, then yellow
function incandescent(color,t){
  if(t<600)return color;
  const heat=t<900?0xd93a10:t<1300?0xff6a14:t<1700?0xffa024:0xffd25a,k=0.82;
  const mix=s=>Math.round(((color>>s)&255)*(1-k)+((heat>>s)&255)*k)<<s;
  return mix(16)|mix(8)|mix(0);
}
const cap=s=>s[0].toUpperCase()+s.slice(1);
export const moltenName=id=>id==='basalt'?'lava':'molten'+cap(id);
export const VAPOR_LIMIT=2100;     // nothing in the world gets hot enough to boil anything above this
export const MOLTEN_LIMIT=2600;    // ...or to melt anything above this
export const GAS_LIFE=[7,13];      // a loose gas drifts up and disperses
export const freezePoint=melt=>melt>200?Math.round(melt*0.85):melt-1;   // a melt stays runny a while below its melting point
// register a substance in its room-temperature form
export function registerSubstance(sub,name=sub.id,o={}){
  const d=derive(sub),gas=d.phase==='gas',liquid=d.phase==='liquid';
  return register(name,{color:sub.color,phase:d.phase,grip:d.grip,hardness:d.hardness,bond:d.bond,slide:d.slide,density:sub.density??1,sub:sub.id,
    bondType:sub.bondType,formula:sub.formula,label:sub.label,
    clear:gas||liquid||!!sub.clear,faint:gas,opacity:liquid?0.7:sub.clear?0.6:1,jitter:gas?0.05:liquid?0.08:0.16,
    life:sub.life||(gas?GAS_LIFE:null),yields:gas?null:name,ignite:sub.ignite??null,burnsTo:sub.ignite==null?null:sub.burnsTo||(gas||liquid?'fire':'glowingCoal'),
    emit:sub.emit||0,...o});
}
// link the melting, freezing and boiling forms of the material `name`
export function registerPhases(sub,name){
  const base=MATERIALS[MAT[name]];
  if(base.phase==='gas'||sub.life)return;   // a gas is already boiled; a fleeting lump is gone before it could melt
  let liquid=base.phase==='liquid'?name:null;
  if(!liquid&&sub.melts){const to=sub.melts===name?null:sub.melts;liquid=moltenName(to||name);if(sub.melt!=null)base.up={at:sub.melt,to:liquid};if(to)return}
  if(base.phase!=='liquid'&&sub.melt!=null&&sub.melt<=MOLTEN_LIMIT&&!sub.breaks){
    liquid=moltenName(name);
    register(liquid,{color:incandescent(sub.color,sub.melt),phase:'liquid',density:(sub.density??1)*0.92,slide:0.8,sub:sub.id,bondType:sub.bondType,formula:sub.formula,
      label:'Molten '+sub.label.toLowerCase(),glow:sub.melt>600,clear:false,jitter:sub.melt>600?0.22:0.08,yields:sub.melts&&sub.melts!==name?sub.melts:name,
      temp:sub.melt+120,down:{at:freezePoint(sub.melt),to:sub.melts||name},ignite:sub.ignite??null,burnsTo:sub.ignite==null?null:'fire'});
    base.up={at:sub.melt,to:liquid};
  }
  if(sub.breaks)base.up={at:sub.breaks[0],to:sub.breaks[1]};
  if(liquid&&sub.boil!=null&&sub.boil<=VAPOR_LIMIT){
    const vapor=name+'Vapor';
    register(vapor,{color:sub.color,phase:'gas',density:0.003,sub:sub.id,bondType:sub.bondType,formula:sub.formula,label:sub.label+' vapor',life:GAS_LIFE,clear:true,faint:true,
      yields:null,jitter:0.05,temp:sub.boil+10,down:{at:sub.boil-40,to:liquid}});
    MATERIALS[MAT[liquid]].up={at:sub.boil,to:vapor};
  }
}
// water first: its solid and gas are named rows
registerSubstance(COMPOUNDS.ice,'ice',{phase:'solid',bond:1.5,clear:false,temp:-12,jitter:0.06,up:{at:1,to:'water'}});
Object.assign(MATERIALS[MAT.water],{down:{at:-1,to:'ice'},up:{at:100,to:'steam'},cap:9});
MATERIALS[MAT.ice].cap=1.5;
MATERIALS[MAT.steam].down={at:60,to:'water'};
{
  const own=new Set(['water','ice','soil','wetSoil']);
  const list=Object.values(COMPOUNDS).filter(s=>!own.has(s.id));
  for(const sub of list)registerSubstance(sub,sub.id,sub.id==='granite'?{grain:1}:{});
  // glass and basalt before anything that melts into them
  for(const sub of [...list].sort((a,b)=>(a.melts&&a.melts!==a.id?1:0)-(b.melts&&b.melts!==b.id?1:0)))registerPhases(sub,sub.id);
}
// the hand-made rocks and sands melt like what they are made of
for(const [name,to,at] of [['stone','lava',1215],['gravel','lava',1215],['sand','moltenGlass',1700],['wetSand','moltenGlass',1700]])MATERIALS[MAT[name]].up={at,to};
// plant matter catches from great heat (a flame spreads through it by the fire rules below instead)
for(const name of ['wood','leaf'])Object.assign(MATERIALS[MAT[name]],{ignite:1000,burnsTo:'ember'});

// the material of each element, by symbol
export const ELEMENT_MATERIAL=ELEMENT_SUBSTANCE;
Object.assign(MATERIALS[MAT.brine],{up:{at:108,to:'salt',vent:'steam'},cap:9});

// clay that has been through the fire: hard, brittle, and past melting in anything the valley has
register('terracotta',{color:0xd4622c,phase:'solid',grip:'fused',...gripProps('fused'),bond:2,density:2,sub:'brick',formula:null,label:'Fired clay',jitter:0.12});

// a dig in the clay bank gives twice the clay it takes out, so the bank goes a long way (ops.js; never for clay a player put down)
MATERIALS[MAT.clay].gives=2;

/* ---------- reactions ---------- */
// Pair rules, checked between a voxel and its six neighbors. When a touches b, with `rate` chances per second, they become `to`[0] and `to`[1].
// `spread` marks a flame front: its rate is scaled with the voxel size so fire crosses the same number of meters at any resolution.
// `minT`: only when one of the two is at least that hot. `heat`: the products come out at that temperature. `wick`: see sim.js.
export function addReaction(id,a,b,to,rate,o={}){
  const ia=MAT[a],ib=MAT[b];
  if(ia===undefined||ib===undefined||to.some(n=>MAT[n]===undefined))throw new Error('voxel: unknown material in reaction '+id);
  const r={id,a,b,to,rate,...o};
  if(PAIRS.has(ia*65536+ib))return null;   // the first rule for a pair stands
  REACTIONS.push(r);
  PAIRS.set(ia*65536+ib,{r,flip:false});if(ia!==ib)PAIRS.set(ib*65536+ia,{r,flip:true});
  REACTIVE[ia]=REACTIVE[ib]=true;
  return r;
}
const R=addReaction;
R('mud','water','dirt',['air','mud'],6);
R('mudGrass','water','grass',['air','mud'],6);
R('wetSand','water','sand',['air','wetSand'],4);
R('ashMud','water','ash',['air','mud'],1);
R('mudClay','water','clay',['air','mud'],3);
R('soak','water','mud',['air','mud'],0.7,{wick:['dirt','grass']});   // water standing on mud works its way down into the soil
R('burnWood','fire','wood',['fire','ember'],2.2,{spread:true});
R('burnLeaf','fire','leaf',['fire','fire'],9,{spread:true});
R('emberWood','ember','wood',['ember','ember'],0.8,{spread:true});
R('emberLeaf','ember','leaf',['ember','fire'],3,{spread:true});
R('douse','fire','water',['air','steam'],12);
R('quench','ember','water',['wood','water'],14);   // the water stays against it, so it cannot catch again
R('quenchCoal','glowingCoal','water',['charcoal','water'],14);
R('dryMud','fire','mud',['fire','dirt'],0.6);
R('bakeMud','ember','mud',['ember','dirt'],0.3);
R('drySand','fire','wetSand',['fire','sand'],0.6);
// the slow and the everyday
R('rustIron','water','iron',['water','rust'],0.04);
R('rustSteel','water','steel',['water','rust'],0.008);
R('dissolve','water','salt',['brine','air'],0.5);
R('slake','water','quicklime',['air','slakedLime'],1.5,{heat:140});
R('burnHydrogen','fire','hydrogen',['fire','steam'],9,{spread:true});
R('burnMethane','fire','methane',['fire','carbonDioxide'],8,{spread:true});
R('smother','carbonDioxide','fire',['carbonDioxide','air'],8);
R('chill','lava','water',['obsidian','steam'],5);
R('smelt','hematite','charcoal',['iron','carbonDioxide'],0.6,{minT:900});
R('smeltCoal','hematite','glowingCoal',['iron','carbonDioxide'],0.6,{minT:780});
// the school demonstrations: metals in water, from a slow fizz to flames. [what the water becomes, what the metal becomes, rate]
for(const [metal,to,rate] of [['lithium',['hydrogen','water'],0.4],['sodium',['hydrogen','fire'],1.2],['potassium',['hydrogen','fire'],4],
  ['rubidium',['fire','fire'],6],['cesium',['fire','fire'],10],['francium',['fire','fire'],10],
  ['calcium',['slakedLime','hydrogen'],0.15],['strontium',['water','hydrogen'],0.25],['barium',['water','hydrogen'],0.4]])
  for(const form of [metal,moltenName(metal)])if(MAT[form]!==undefined)R('fizz_'+form,'water',form,to,rate);
