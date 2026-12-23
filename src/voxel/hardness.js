// How hard and how strong each material is (docs/voxel.md, "Hardness and tools"). Three different numbers, on purpose:
//   m.hardness  how much work one voxel of it takes to break ("swings"), from its grip (chem/bonds.js);
//   mohs(id)    scratch hardness, 0..10: what can break it and what it can break;
//   strength(id) how much load a block of it carries before it snaps (0: it holds no shape).
// Known substances are listed by name; anything else is estimated from its bond, grip and melting point. Pure data: runs in Node.
import {MATERIALS} from './materials.js';
import {COMPOUNDS} from './chem/compounds.js';
import {clamp} from '../lib/math.js';

// handbook Mohs figures (rounded), and Mohs-like ones for things the scale was never meant for
const MOHS={bedrock:10,stone:6.5,granite:6.5,basalt:6,obsidian:5.5,sandstone:5,limestone:3,marble:3,chalk:1.5,dolomite:3.5,calcite:3,gypsum:2,talc:1,
  quartz:7,feldspar:6,mica:2.5,olivine:6.5,salt:2.5,sylvite:2,hematite:5.5,magnetite:6,pyrite:6.5,malachite:3.8,alumina:9,siliconCarbide:9.5,magnesia:6,
  glass:5.5,brick:5,porcelain:7,concrete:5,terracotta:4.5,ice:1.5,graphite:1.5,wood:2.5,leaf:0.5,cellulose:2.5,charcoal:2,sulfur:2,
  lead:1.5,tin:1.8,gold:2.7,silver:2.7,zinc:2.5,aluminum:2.8,copper:3,brass:3.5,bronze:3.5,nickel:4,iron:4.5,titanium:6,steel:6.5,stainless:6,
  tungsten:7.5,chromium:8.5,lithium:0.6,sodium:0.5,potassium:0.4,rubidium:0.3,cesium:0.2,calcium:1.75,magnesium:2.5};
const STRENGTH={stone:45,granite:45,basalt:45,obsidian:3,glass:3,terracotta:6,brick:12,wood:14,cellulose:14,charcoal:4,
  lead:8,tin:25,zinc:35,gold:40,silver:45,aluminum:45,copper:55,brass:80,bronze:90,nickel:100,iron:110,titanium:150,steel:180,stainless:170,tungsten:200};
// strength of everything not listed, by how its grains hold on to each other (chem/bonds.js grips)
const BY_GRIP={adamant:300,welded:90,soft:35,interlocked:30,fiber:14,waxy:4,fused:3,crystal:3,foliage:2,packed:0,contact:0,damp:0,film:0};
const LOOSE_MOHS={packed:1,contact:1,damp:0.8,film:0.5};

const meltOf=m=>COMPOUNDS[m.sub]?.melt??m.up?.at??null;
const cache=[];
function rate(id){
  if(cache[id])return cache[id];
  const m=MATERIALS[id],melt=meltOf(m),metal=m.bondType==='metallic';
  let h=MOHS[m.name],s=STRENGTH[m.name];
  if(h==null){
    if(m.grip in LOOSE_MOHS)h=LOOSE_MOHS[m.grip];
    else if(metal)h=clamp(1+(melt??600)/500,0.5,7.5);
    else if(m.bondType==='network')h=m.grip==='adamant'?9.5:clamp(5+(melt??1200)/1000,5,8);
    else if(m.bondType==='ionic')h=clamp(2+(melt??600)/800,2,6);
    else h=m.grip==='interlocked'?6:m.grip==='fiber'?2.5:1.5;
  }
  if(s==null)s=metal&&(m.grip==='welded'||m.grip==='soft')?clamp((melt??700)/14,8,160):BY_GRIP[m.grip]??4;
  return cache[id]={mohs:h,strength:s};
}
export const mohs=id=>rate(id).mohs;
export const strength=id=>rate(id).strength;

// what it takes to get through a material: 'dig' (loose ground and grains), 'weak' (leaves, chalk, snow-like stuff), 'wood' (fibers: an edge),
// 'hard' (rock, crystal, glass, metal: a point), 'fluid', or 'never'
export function breakKind(id){
  const m=MATERIALS[id];
  if(m.hardness===Infinity)return'never';
  if(m.phase==='liquid'||m.phase==='gas')return'fluid';
  if(m.phase==='powder'||m.grip in LOOSE_MOHS)return'dig';
  if(m.bondType==='metallic')return'hard';
  if(m.grip==='fiber')return'wood';
  if(m.grip==='foliage'||mohs(id)<=1.6)return'weak';
  return'hard';
}
