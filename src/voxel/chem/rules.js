// Reactions by rule (docs/voxel.md, "Reactions by rule"). What a material is made of puts it in classes (acid, hydroxide, carbonate, metal, metal
// oxide, hydride, soluble salt, fuel...), and the classes of two touching voxels say what they turn into, so ESTIMATED compounds react too. The
// hand-made rows of materials.js win: a rule is only asked for a pair they do not cover. Each pair is resolved once and remembered, "nothing" too.
// Products come from combine() (and solutions are registered here). One voxel stays one voxel, so atoms do not balance: see the docs. These are
// textbook rules of thumb for a game, not chemistry data.
import {ELEMENT,isMetal} from './elements.js';
import {COMPOUNDS} from './compounds.js';
import {combine,normalize,ID_LIMIT} from './combine.js';
import {MATERIALS,MAT,register,moltenName} from '../materials.js';

// least reactive first; 'H' marks which metals dissolve in acid
const SERIES=('Au Pt Ir Os Rh Pd Ru Ag Hg Po Cu Re Te Bi As Sb H W Pb Sn Mo Ge Ni Co Tc Tl In Cd Fe Ga Cr Zn V Mn Nb Ta Si Ti Zr Hf U Np Pu Pa Th Al Be '
  +'Lu Yb Tm Er Ho Dy Tb Gd Eu Sm Pm Nd Pr Ce La Ac Y Sc Am Cm Bk Cf Es Fm Md No Lr Mg Na Li Ca Sr Ra Ba K Rb Cs Fr').split(' ');
export const activity=s=>{const r=SERIES.indexOf(s);return r<0?SERIES.indexOf('Sn'):r};
const ALKALI=new Set(['Li','Na','K','Rb','Cs','Fr']);
const WATER_METALS=new Set([...ALKALI,'Ca','Sr','Ba','Ra']);
const reducible=s=>activity(s)<=activity('Mn')&&s!=='H'&&s!=='As'&&s!=='Te';
const VALENCE={Be:2,Mg:2,Ca:2,Sr:2,Ba:2,Ra:2,Al:3,Ga:3,In:3,Sc:3,Y:3,Cr:3,Au:3,V:3,Bi:3,Sb:3,Ti:4,Zr:4,Hf:4,Th:4,Ge:4,Mo:4,W:4,U:4,Si:4,Nb:5,Ta:5,Ag:1,Tl:1};
const valence=s=>ALKALI.has(s)?1:VALENCE[s]??(ELEMENT[s].category==='lanthanide'?3:2);
const HALOGENS=['F','Cl','Br','I'];
// the acid a nonmetal oxide makes with water (carbon dioxide only meets bases)
const OXIDE_ACIDS={O3S1:{H:2,S:1,O:4},O2S1:{H:2,S:1,O:3},N1O2:{H:1,N:1,O:3},N2O5:{H:1,N:1,O:3},O5P2:{H:3,P:1,O:4},O3P2:{H:3,P:1,O:4},B2O3:{H:3,B:1,O:3},
  O2Se1:{H:2,Se:1,O:3},C1O2:{H:2,C:1,O:3}};   // keys as normalize() writes them: in atomic-number order
// acids whose formula does not give their salt away by dropping every hydrogen: [anion, charge]
const ORGANIC_ACIDS={H2C1O2:[{C:1,H:1,O:2},1],H8C6O7:[{C:6,H:5,O:7},3],H6C4O6:[{C:4,H:4,O:6},2]};
const MOLECULAR_SOLUBLE=new Set(['sugar','glucose','urea','citricAcid','tartaricAcid','boricAcid']);
const CARBONS=new Set(['charcoal','glowingCoal','coal','graphite','carbonMonoxide']);

const name=atoms=>combine(atoms).name;
const sum=(...parts)=>{const out={};for(const [atoms,k] of parts)for(const s in atoms)out[s]=(out[s]||0)+atoms[s]*k;return out};
export const saltOf=(cation,q,anion,z)=>name(sum([cation,z],[anion,q]));
const oxideOf=(metals,q)=>name(sum([metals,2],[{O:1},q]));
const hydroxideOf=(metals,q)=>name(sum([metals,1],[{O:1,H:1},q]));

/* ---------- what a composition is ---------- */
// salts: which anion is left once the cations are taken away, and whether water takes the salt apart (the school solubility rules)
function anionOf(a){
  const keys=Object.keys(a).filter(k=>a[k]>0),only=(...s)=>keys.length===s.length&&s.every(k=>a[k]>0);
  if(keys.length===1&&HALOGENS.includes(keys[0]))return{type:keys[0]==='F'?'fluoride':'halide',ion:{[keys[0]]:1},z:1,n:a[keys[0]]};
  if(only('O'))return{type:'oxide',n:a.O,z:2};
  if(only('H'))return{type:'hydride',n:a.H,z:1};
  if(only('S'))return{type:'sulfide',ion:{S:1},z:2,n:a.S};
  if(only('O','H')&&a.O===a.H)return{type:'hydroxide',n:a.O,z:1};
  if(only('C','O')&&a.O===3*a.C)return{type:'carbonate',ion:{C:1,O:3},z:2,n:a.C};
  if(only('C','O','H')&&a.C===2*a.H/3&&a.O===a.C)return{type:'acetate',ion:{C:2,H:3,O:2},z:1,n:a.C/2};
  if(only('C','H','O')&&a.H*2===a.C*3&&a.O===a.C)return{type:'acetate',ion:{C:2,H:3,O:2},z:1,n:a.C/2};
  if(only('N','O')&&a.O===3*a.N)return{type:'nitrate',ion:{N:1,O:3},z:1,n:a.N};
  if(only('N','O')&&a.O===2*a.N)return{type:'nitrate',ion:{N:1,O:2},z:1,n:a.N};
  if(only('S','O')&&a.O===4*a.S)return{type:'sulfate',ion:{S:1,O:4},z:2,n:a.S};
  if(only('S','O')&&a.O===3*a.S)return{type:'sulfite',ion:{S:1,O:3},z:2,n:a.S};
  if(only('P','O')&&a.O===4*a.P)return{type:'phosphate',ion:{P:1,O:4},z:3,n:a.P};
  // bicarbonates and basic carbonates: what hydrogen there is comes with its share of oxygen
  if(only('C','O','H')&&a.O>=3*a.C)return{type:'carbonate',ion:{C:1,O:3},z:2,n:a.C,extra:true};
  // crystals with water in them
  if(a.H>0&&a.H%2===0&&a.O>=a.H/2){
    const dry={...a,O:a.O-a.H/2,H:0},inner=anionOf(dry);
    if(inner&&(inner.type==='sulfate'||inner.type==='nitrate'||inner.type==='carbonate'))return{...inner,hydrate:a.H/2};
  }
  return null;
}
function soluble(metals,type){
  const all=f=>Object.keys(metals).every(f),one=(...s)=>m=>ALKALI.has(m)||m==='NH4'||s.includes(m);
  if(type==='nitrate'||type==='acetate')return true;
  if(type==='halide')return all(m=>!['Ag','Pb','Hg','Au','Pt'].includes(m));
  if(type==='sulfate')return all(m=>!['Ba','Sr','Pb','Ca','Ag','Ra'].includes(m));
  if(type==='hydroxide')return all(one('Ba'));
  if(type==='fluoride')return all(one('Ag'));
  return all(one());   // carbonates, phosphates, sulfides, sulfites
}
// the classes of a composition (a substance of compounds.js, known or estimated), or null
function classify(s){
  const comp=s.comp,syms=Object.keys(comp),key=normalize(comp).key;
  const metals={},rest={};
  for(const k of syms)(isMetal(ELEMENT[k])?metals:rest)[k]=comp[k];
  const nMetal=Object.keys(metals).length,c={};
  if(MOLECULAR_SOLUBLE.has(s.id)&&!s.acid)return{dissolves:true};
  if(!Object.keys(rest).length){
    if(s.bondType!=='metallic'||s.id==='stainless')return null;
    const total=syms.reduce((v,k)=>v+comp[k],0),main=[...syms].sort((a,b)=>comp[b]-comp[a]||activity(b)-activity(a))[0];
    c.metal={symbol:main,q:valence(main),rank:activity(main)};
    c.wet=syms.reduce((v,k)=>v+(WATER_METALS.has(k)?comp[k]:0),0)/total>=0.3;
    if(c.wet){c.cation={};for(const k of syms)if(WATER_METALS.has(k))c.cation[k]=comp[k];c.q=Object.keys(c.cation).reduce((v,k)=>v+c.cation[k]*valence(k),0)}
    return c;
  }
  const organic=ORGANIC_ACIDS[key];
  const oxy=!nMetal&&comp.H&&comp.O>=2&&comp.H<=comp.O&&!comp.C&&syms.length===3;   // an estimated acid: hydrogen, a nonmetal and oxygen
  if(s.acid||oxy){
    const anion=organic?organic[0]:{...comp,H:0};
    if(!organic)delete anion.H;
    c.acid={anion,z:organic?organic[1]:comp.H};c.dissolves=true;
    return c;
  }
  if(key==='H3N1'){c.base={cation:{N:1,H:4},q:1,ammonia:true};c.dissolves=true;return c}
  if(!nMetal&&OXIDE_ACIDS[key]){const acid=OXIDE_ACIDS[key],anion={...acid};delete anion.H;c.acidOxide={acid,anion,z:acid.H};return c}
  // salts, oxides, hydroxides: metals (or ammonium) and what is left
  let cation=metals,q,left=rest;
  if(!nMetal){
    const k=comp.N&&comp.H>=4?(comp.N===2&&comp.H>=8?2:1):0;
    if(!k)return null;
    cation={NH4:k};q=k;left={...rest,N:rest.N-k,H:rest.H-4*k};
    if(!left.N)delete left.N;if(!left.H)delete left.H;
    if(!Object.keys(left).length)return null;
  }
  const a=anionOf(left);
  if(!a)return null;
  const total=Object.keys(cation).reduce((v,k)=>v+cation[k],0);
  if(nMetal){
    q=Object.keys(metals).reduce((v,k)=>v+metals[k]*valence(k),0);
    // the source says what charge the metal really has (Fe2O3 against FeO), when that is a sensible one
    const given=a.n*a.z;
    if(given>=total&&given<=total*6)q=given;
    if(a.type==='carbonate'&&a.extra)q=Object.keys(metals).reduce((v,k)=>v+metals[k]*valence(k),0);
  }
  const atoms=nMetal?cation:{N:cation.NH4,H:4*cation.NH4};
  const ions=Object.keys(cation);
  if(a.type==='oxide'){
    if(!nMetal)return null;
    c.oxide={metals,q};
    if(ions.every(k=>WATER_METALS.has(k))&&q<=ions.reduce((v,k)=>v+cation[k]*valence(k),0))c.slakes=true;
  }else if(a.type==='hydride'){
    if(!nMetal||!ions.every(k=>WATER_METALS.has(k)||k==='Mg'||k==='Al'))return null;
    c.hydride={metals,q};
  }else{
    if(a.type==='hydroxide'){if(!nMetal)return null;c.base={cation:atoms,q};c.hydroxide={metals,q}}
    if(a.type==='carbonate')c.carbonate={cation:atoms,q,metals:nMetal?metals:null,bicarbonate:!!a.extra,n:a.n};
    if(a.ion)c.salt={cation:atoms,q,anion:a.ion,z:a.z,metal:nMetal===1&&!a.extra?ions[0]:null};
    if(a.hydrate)c.hydrate=saltOf(atoms,q,a.ion,a.z);
    if(soluble(cation,a.type))c.dissolves=true;
  }
  return c;
}

/* ---------- what a material is ---------- */
const infos=new Array(65536);   // by material id, worked out the first time it is asked for
export function chemOf(id){
  const had=infos[id];
  if(had!==undefined)return had;
  const m=MATERIALS[id];
  let c=null;
  if(m.name==='water')c={water:true};
  else if(m.name==='fire'||m.name==='ember')c={flame:true};
  else{
    const solute=m.solute,s=COMPOUNDS[solute||m.sub];
    const vapor=m.name.endsWith('Vapor')||m.name==='steam';
    if(s&&s.comp&&(m.formula||s.alloy||solute)&&!vapor&&!s.mix&&!s.radioactive&&!s.life&&m.name!=='slag'){
      c=classify(s);
      if(solute)c={...c,aq:true,solute,dissolves:false};
    }
    if(CARBONS.has(m.name))c={...c,carbon:m.name==='glowingCoal'?780:900};
    if(m.ignite!=null&&m.burnsTo==='fire'&&s&&s.comp){const out=burnProduct(s.comp);if(out)c={...c,burns:out}}
  }
  if(c&&!Object.keys(c).length)c=null;
  infos[id]=c;
  return c;
}
// what burning something leaves (its oxide); null when it is nothing but oxygen and the like
function burnProduct(comp){
  const syms=Object.keys(comp),metal=syms.find(s=>isMetal(ELEMENT[s]));
  if(metal)return oxideOf({[metal]:1},valence(metal));
  if(comp.C)return'carbonDioxide';
  if(comp.Si)return name({Si:1,O:2});
  if(comp.P)return name({P:2,O:5});
  if(comp.S)return name({S:1,O:2});
  if(comp.B)return name({B:2,O:3});
  return comp.H?'steam':null;
}

/* ---------- solutions ---------- */
const WATER_BLUE=0x3b7fd4;
const TINT={Cu:0x1fa0e0,Fe:0xa8883a,Ni:0x3ab850,Co:0xd0607c,Cr:0x2f8a60,Mn:0xd89aa8,V:0x5a6ab0,Nd:0x9a86c0,Pr:0x8aba4a,Er:0xd87a98,Au:0xe0b820,Pt:0xc8781c};
const blend=(a,b,k)=>{const f=s=>Math.round((a>>s&255)*(1-k)+(b>>s&255)*k)<<s;return f(16)|f(8)|f(0)};
// the liquid a soluble substance makes with water; boiled dry it leaves the substance (a dissolved gas just leaves)
export function solutionOf(sub){
  if(sub==='salt')return'brine';
  const key='aq:'+sub;
  if(MAT[key]!==undefined)return key;
  if(MATERIALS.length>=ID_LIMIT)return'brine';
  const s=COMPOUNDS[sub],gas=MATERIALS[MAT[sub]].phase==='gas',ion=Object.keys(s.comp).find(k=>TINT[k]);
  // a colored solution sits a hair lighter than water: only faces against air are drawn, so a tint under clear water would never be seen
  register(key,{color:ion?blend(WATER_BLUE,TINT[ion],0.8):blend(WATER_BLUE,s.color,0.4),phase:'liquid',density:ion?0.998:1.15,sub,solute:sub,bondType:'hydrogen',
    formula:s.formula,label:s.label+' in water',clear:true,opacity:ion?0.78:0.66,jitter:0.08,cap:9,yields:key,known:!s.estimated,
    up:gas?{at:105,to:'steam'}:{at:105,to:sub,vent:'steam'}});
  return key;
}
MATERIALS[MAT.brine].solute='salt';
// as a liquid: the material itself if it pours, else its solution
const poured=sub=>MATERIALS[MAT[sub]].phase==='liquid'?sub:solutionOf(sub);

/* ---------- the rules ---------- */
// [what x becomes, what y becomes] and how, or null. x and y are material ids.
const out=(x,y,id,rate,o)=>({to:[x,y],id,rate,auto:true,...o});
function rule(a,b,A,B){
  const ma=MATERIALS[a],mb=MATERIALS[b];
  const wetA=A.water||A.aq,plain=ma.name==='water';
  const fluid=(m,I)=>I.aq||m.phase==='liquid'||m.phase==='gas';
  // a salt goes where the solid was; if both sides were already liquid it stays dissolved
  const saltAt=(cation,q,anion,z,m,I,other,O)=>{
    const salt=saltOf(cation,q,anion,z);
    return fluid(m,I)&&fluid(other,O)&&chemOf(MAT[salt])?.dissolves?solutionOf(salt):salt;
  };
  if(plain&&B.dissolves&&mb.phase!=='liquid'&&!B.wet)return out(solutionOf(mb.sub),'air','dissolve_rule',0.5);
  if(wetA){
    if(B.wet)return out('hydrogen',hydroxideOf(B.cation,B.q),'metalWater',1);
    if(B.hydride)return out('hydrogen',hydroxideOf(B.hydride.metals,B.hydride.q),'hydride',1.5);
    if(B.slakes)return out('air',hydroxideOf(B.oxide.metals,B.oxide.q),'slakeOxide',1);
  }
  if(plain&&B.acidOxide&&mb.sub!=='carbonDioxide')return out(poured(name(B.acidOxide.acid)),'air','acidMaking',0.8);
  if(A.acid&&fluid(ma,A)){
    const {anion,z}=A.acid;
    if(B.base)return out('water',saltAt(B.base.cation,B.base.q,anion,z,mb,B,ma,A),'neutralize',1.5);
    if(B.carbonate)return out('carbonDioxide',saltAt(B.carbonate.cation,B.carbonate.q,anion,z,mb,B,ma,A),'acidCarbonate',1.5);
    if(B.oxide)return out('water',saltAt(B.oxide.metals,B.oxide.q,anion,z,mb,B,ma,A),'acidOxide',0.6);
    if(B.metal&&!B.aq&&B.metal.rank>activity('H')&&!B.wet)
      return out('hydrogen',saltAt({[B.metal.symbol]:1},B.metal.q,anion,z,mb,B,ma,A),'acidMetal',0.7);
  }
  if(A.acidOxide&&B.base){
    const {anion,z}=A.acidOxide;
    return out('air',saltAt(B.base.cation,B.base.q,anion,z,mb,B,ma,A),'oxideBase',0.8);
  }
  // a more reactive metal takes a less reactive one's place in solution
  if(A.aq&&A.salt?.metal&&B.metal&&!B.wet&&B.metal.rank>activity(A.salt.metal)&&B.metal.symbol!==A.salt.metal){
    const salt=saltOf({[B.metal.symbol]:1},B.metal.q,A.salt.anion,A.salt.z);
    if(chemOf(MAT[salt])?.dissolves)return out(name({[A.salt.metal]:1}),solutionOf(salt),'displace',0.35);
  }
  if(A.oxide&&!A.aq&&B.carbon){
    const metals=Object.fromEntries(Object.entries(A.oxide.metals).filter(([s])=>reducible(s)));
    if(Object.keys(metals).length)return out(name(metals),'carbonDioxide','reduce',0.6,{minT:B.carbon});
  }
  if(A.flame&&B.burns)return out(B.burns,'fire','burn_rule',7,{spread:true});
  return null;
}

const cache=new Map();   // a*65536+b -> {r,flip} or null
// the rule between two materials the hand-made table says nothing about, as sim.js wants it: {r, flip} or null
export function rulePair(a,b){
  const k=a*65536+b;
  let p=cache.get(k);
  if(p!==undefined)return p;
  p=null;
  const A=chemOf(a),B=A&&chemOf(b);
  if(A&&B){
    let r=rule(a,b,A,B),flip=false;
    if(!r){r=rule(b,a,B,A);flip=true}
    if(r){
      const [x,y]=flip?[b,a]:[a,b];
      if(MAT[r.to[0]]===x&&MAT[r.to[1]]===y)r=null;else p={r:{...r,a:MATERIALS[x].name,b:MATERIALS[y].name},flip};
    }
  }
  cache.set(k,p);
  return p;
}

/* ---------- heat ---------- */
const heated=new Array(65536);
// what heating does beyond the table: carbonates and hydroxides break down and wet crystals dry out. {at,to,vent} or null.
export function thermalOf(id){
  const had=heated[id];
  if(had!==undefined)return had;
  const m=MATERIALS[id],c=m.solute?null:chemOf(id);
  let up=null;
  // a handbook melting point (or a hand-written breakdown) stands; estimates give way to these
  if(c&&m.phase!=='liquid'&&m.phase!=='gas'&&(!m.up||!m.known)){
    const tough=metals=>metals&&Object.keys(metals).every(s=>ALKALI.has(s));
    const earth=metals=>metals&&Object.keys(metals).every(s=>WATER_METALS.has(s));
    if(c.hydrate)up={at:120,to:c.hydrate,vent:'steam'};
    else if(c.carbonate){
      const k=c.carbonate;
      if(!k.metals)up={at:60,to:'air',vent:'carbonDioxide'};   // an ammonium carbonate just leaves
      else if(k.bicarbonate&&tough(k.metals))up={at:200,to:saltOf(k.cation,k.q,{C:1,O:3},2),vent:'carbonDioxide'};
      else if(!tough(k.metals))up={at:earth(k.metals)?850:350,to:oxideOf(k.metals,k.q),vent:'carbonDioxide'};
    }else if(c.hydroxide&&!tough(c.hydroxide.metals))up={at:earth(c.hydroxide.metals)?550:220,to:oxideOf(c.hydroxide.metals,c.hydroxide.q),vent:'steam'};
  }
  heated[id]=up;
  return up;
}

/* ---------- tarnish ---------- */
const dull=new Array(65536);
// bare metal in air slowly grows a skin: {to, rate (chances per second)} or null. Only skins that stay put (solids), so nothing crumbles away.
export function tarnishOf(id){
  const had=dull[id];
  if(had!==undefined)return had;
  const m=MATERIALS[id],c=m.phase==='solid'&&m.bondType==='metallic'?chemOf(id):null;
  let t=null;
  const s=c?.metal?.symbol;
  const rate={K:0.15,Rb:0.2,Cs:0.25,Na:0.08,Li:0.03,Ba:0.02,Sr:0.015,Ca:0.008,Mg:0.003,La:0.003,Ce:0.003,Nd:0.002,Al:0.002,Pb:0.0015,Cu:0.0008,Ag:0.0005}[s];
  if(rate&&COMPOUNDS[m.sub].comp&&Object.keys(COMPOUNDS[m.sub].comp).length===1){
    const to=s==='Cu'?name({Cu:2,O:1}):s==='Ag'?name({Ag:2,S:1}):oxideOf({[s]:1},valence(s));
    if(MATERIALS[MAT[to]].phase==='solid')t={to,rate};
  }
  dull[id]=t;
  return t;
}
