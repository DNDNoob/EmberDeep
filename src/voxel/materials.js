// The voxel engine's material and reaction tables (docs/voxel.md). Data only: a new material is one row in MATERIALS, a new rule one row in REACTIONS.
// A material id is its index in the table (stored in a Uint8 grid), so append new rows and never reorder. 0 is air.
//   phase     'solid' holds its shape while something supports it | 'powder' falls and piles | 'liquid' falls and levels | 'gas' rises
//   density   a falling thing sinks through anything lighter (air, gases, liquids)
//   hardness  how many swings break it (Infinity: never, and it always counts as support)
//   bond      how far in meters a solid can reach sideways from what holds it up before it comes loose
//   slide     chance per step that a resting loose piece tumbles off to the side (how flat its piles are)
//   yields    the supply you get for breaking it (a material name), or null
//   life      [min,max] seconds before a short-lived voxel turns into `expire` (a list of [material, chance], the rest become air)
//   glow      drawn unlit; clear: drawn see-through
const M=(name,color,phase,o={})=>({name,color,top:o.top??color,jitter:0.16,density:1,hardness:1,bond:0,slide:0.8,flammable:false,yields:name,life:null,expire:null,glow:false,clear:false,opacity:1,...o,phase});

export const MATERIALS=[
  M('air',0x000000,'gas',{density:0,hardness:0,yields:null,jitter:0}),
  M('stone',0x7d7a76,'solid',{density:5,hardness:3,bond:3,slide:0.1}),
  M('dirt',0x6b4a2e,'solid',{density:3,hardness:1,bond:0.3}),
  M('grass',0x6b4a2e,'solid',{top:0x5f9a3c,density:3,hardness:1,bond:0.3,yields:'dirt'}),
  M('sand',0xd8bd7e,'powder',{density:3,slide:1,jitter:0.12}),
  M('wood',0x7a5230,'solid',{density:0.7,hardness:2,bond:4,slide:0.1,flammable:true,jitter:0.22}),
  M('leaf',0x3f7d34,'solid',{density:0.3,hardness:1,bond:1.4,slide:0.5,flammable:true,jitter:0.34}),
  M('water',0x3b7fd4,'liquid',{density:1,clear:true,opacity:0.62,jitter:0.08}),
  M('mud',0x37251a,'powder',{density:3,slide:0.08,jitter:0.12}),
  M('ash',0x6c6a68,'powder',{density:1.5,slide:0.9,jitter:0.2}),
  M('fire',0xff8a22,'gas',{density:0.05,life:[0.35,0.9],glow:true,clear:true,opacity:0.85,yields:null,jitter:0.5}),
  M('steam',0xdfe8ee,'gas',{density:0.02,life:[2.5,5],expire:[['water',0.3]],clear:true,opacity:0.3,yields:null,jitter:0.05}),
  M('gravel',0x8c867c,'powder',{density:4,hardness:1,slide:0.6,jitter:0.3}),
  M('wetSand',0xa8895a,'powder',{density:3,slide:0.15,jitter:0.1}),
  M('ember',0xc2461a,'solid',{density:0.7,hardness:1,bond:4,slide:0.1,life:[3,6],expire:[['ash',0.55]],glow:true,yields:'ash',jitter:0.6}),
  M('bedrock',0x35323a,'solid',{density:9,hardness:Infinity,bond:9,slide:0,yields:null}),
  M('doorframe',0x8d6a42,'solid',{density:9,hardness:Infinity,bond:9,slide:0,yields:null,jitter:0.3}),
  M('doorleaf',0x4a2c5a,'solid',{density:9,hardness:Infinity,bond:9,slide:0,yields:null,jitter:0.3}),
  M('doorknob',0xffd56a,'solid',{density:9,hardness:Infinity,bond:9,slide:0,yields:null,glow:true,jitter:0.1}),
];
export const MAT=Object.fromEntries(MATERIALS.map((m,i)=>[m.name,i]));
export const AIR=0;
export const byId=id=>MATERIALS[id];

// Pair rules, checked between a voxel and its six neighbors. When a touches b, with `rate` chances per second, they become `to`[0] and `to`[1].
// `spread` marks a flame front: its rate is scaled with the voxel size so fire crosses the same number of meters at any resolution.
const R=(id,a,b,to,rate,o={})=>({id,a,b,to,rate,...o});
export const REACTIONS=[
  R('mud','water','dirt',['air','mud'],6),
  R('mudGrass','water','grass',['air','mud'],6),
  R('wetSand','water','sand',['air','wetSand'],4),
  R('ashMud','water','ash',['air','mud'],1),
  R('burnWood','fire','wood',['fire','ember'],2.2,{spread:true}),
  R('burnLeaf','fire','leaf',['fire','fire'],9,{spread:true}),
  R('emberWood','ember','wood',['ember','ember'],0.8,{spread:true}),
  R('emberLeaf','ember','leaf',['ember','fire'],3,{spread:true}),
  R('douse','fire','water',['air','steam'],12),
  R('quench','ember','water',['wood','water'],14),   // the water stays against it, so it cannot catch again
  R('dryMud','fire','mud',['fire','dirt'],0.6),
  R('bakeMud','ember','mud',['ember','dirt'],0.3),
  R('drySand','fire','wetSand',['fire','sand'],0.6),
];
// rule lookup by the two material ids, in either order: PAIRS[a*32+b] = {rule, flip}
export const PAIRS=(()=>{
  const t=new Array(32*32).fill(null);
  for(const r of REACTIONS){
    const a=MAT[r.a],b=MAT[r.b];
    if(a===undefined||b===undefined||r.to.some(n=>MAT[n]===undefined))throw new Error('voxel: unknown material in reaction '+r.id);
    t[a*32+b]={r,flip:false};t[b*32+a]={r,flip:true};
  }
  return t;
})();
if(MATERIALS.length>32)throw new Error('voxel: grow PAIRS before adding a 33rd material');
