// Any combination of elements (docs/voxel.md). combine({H:2,O:1}) returns the material it makes. A composition the tables know (a `canon` formula or
// an alloy's range in compounds.js, or a single element) resolves to that substance, `known:true`. Anything else is ESTIMATED (`known:false`): the
// bond from the elements' families and electronegativity, and from the bond the grip, melting and boiling points, density, color and whether it
// burns. These are rough rules of thumb to make a voxel behave plausibly, not chemistry data. Estimated names are generic on purpose.
// The result is registered once per reduced composition, so asking again (in any order, at any multiple) returns the same material.
import {ELEMENT,isMetal} from './elements.js';
import {COMPOUNDS,parseFormula,ELEMENT_SUBSTANCE} from './compounds.js';
import {BONDS,derive} from './bonds.js';
import {MATERIALS,MAT,registerSubstance,registerPhases,moltenName} from '../materials.js';

// material ids are 16 bits and one combination takes up to three (solid, melt, vapor): past this, new combinations all come out as slag
export const ID_LIMIT=60000;

const gcd=(a,b)=>b?gcd(b,a%b):a;
// {O:2,H:4} -> {entries:[['H',2],['O',1]], key:'H2O1'}: whole positive counts, smallest ratio, in atomic-number order
export function normalize(atoms){
  const list=Object.entries(atoms).filter(([,n])=>n>0).map(([s,n])=>{
    if(!ELEMENT[s])throw new Error('combine: no element '+s);
    return[s,Math.max(1,Math.round(n))];
  }).sort((a,b)=>ELEMENT[a[0]].z-ELEMENT[b[0]].z);
  if(!list.length)return null;
  const g=list.reduce((v,[,n])=>gcd(v,n),0),entries=list.map(([s,n])=>[s,n/g]);
  return{entries,key:entries.map(([s,n])=>s+n).join('')};
}

const CANON=new Map(),ALLOYS=[];
for(const s of Object.values(COMPOUNDS)){
  if(s.canon&&s.comp)CANON.set(normalize(s.comp).key,s.id);
  if(s.alloy)ALLOYS.push(s);
}
const knownId=({entries,key})=>{
  if(entries.length===1)return ELEMENT_SUBSTANCE[entries[0][0]];
  if(CANON.has(key))return CANON.get(key);
  const total=entries.reduce((v,[,n])=>v+n,0);
  return ALLOYS.find(a=>entries.length===Object.keys(a.alloy).length&&entries.every(([s,n])=>{const r=a.alloy[s];return r&&n/total>=r[0]-1e-9&&n/total<=r[1]+1e-9}))?.id;
};

// the formula as people write it: metals first, then by electronegativity; carbon and hydrogen lead when there is no metal
export function formulaOf(entries){
  const organic=entries.some(([s])=>s==='C')&&entries.some(([s])=>s==='H')&&!entries.some(([s])=>isMetal(ELEMENT[s]));
  const nitride=entries.length===2&&entries.some(([s])=>s==='N')&&entries.some(([s])=>s==='H');
  const rank=([s])=>{
    const e=ELEMENT[s];
    if(organic)return s==='C'?0:s==='H'?1:2+e.z/200;
    if(nitride)return s==='N'?0:1;
    return isMetal(e)?(e.en??1.3):10+(e.en??3);
  };
  return[...entries].sort((a,b)=>rank(a)-rank(b)||ELEMENT[a[0]].z-ELEMENT[b[0]].z).map(([s,n])=>s+(n>1?n:'')).join('');
}

/* ---------- estimating ---------- */
const IDE={H:'hydride',B:'boride',C:'carbide',N:'nitride',O:'oxide',F:'fluoride',Si:'silicide',P:'phosphide',S:'sulfide',Cl:'chloride',As:'arsenide',
  Se:'selenide',Br:'bromide',Sb:'antimonide',Te:'telluride',I:'iodide',At:'astatide',Ts:'tennesside'};
const ATE={C:'carbonate',Si:'silicate',P:'phosphate',S:'sulfate'};
const NOBLE_PARTNERS=new Set(['O','F']);
// densities of the gases when packed into a solid or liquid, for estimating what they take up inside a compound
const PACKED={H:0.5,He:0.15,N:1.0,O:1.9,F:1.8,Ne:1.2,Cl:2.0,Ar:1.6,Kr:2.4,Xe:3.0,Rn:4.4};
const ION_COLOR={V:0x4a7c94,Cr:0x3f7a46,Mn:0x7a4a72,Fe:0x9a4a30,Co:0x3a58a8,Ni:0x5a9a5a,Cu:0x2f9a9c,Mo:0x4a5a88,Pr:0x9aba5a,Nd:0x9a86c0,Er:0xd89aa8,U:0xc8b830};
const mixColor=(pairs)=>{
  let r=0,g=0,b=0,w=0;
  for(const [c,k] of pairs){r+=(c>>16&255)*k;g+=(c>>8&255)*k;b+=(c&255)*k;w+=k}
  return Math.round(r/w)<<16|Math.round(g/w)<<8|Math.round(b/w);
};
const cap=s=>s[0].toUpperCase()+s.slice(1);
const join=names=>names.map((n,i)=>i?n.toLowerCase():n).join(' ');

function estimate({entries,key}){
  const parts=entries.map(([s,n])=>({...ELEMENT[s],n})),total=parts.reduce((v,p)=>v+p.n,0),moles=parts.reduce((v,p)=>v+p.n*p.mass,0);
  const has=s=>parts.some(p=>p.symbol===s),frac=s=>(parts.find(p=>p.symbol===s)?.n||0)/total;
  const metals=parts.filter(p=>isMetal(p)),rest=parts.filter(p=>!isMetal(p)&&p.category!=='noble'),noble=parts.filter(p=>p.category==='noble');
  const byAmount=[...parts].sort((a,b)=>b.n-a.n||a.z-b.z);
  // helium, neon and argon bond with nothing; krypton, xenon and radon only with oxygen or fluorine
  const mix=noble.length>0&&!(noble.every(p=>p.z>=36&&p.z<=86)&&!metals.length&&rest.length&&rest.every(p=>NOBLE_PARTNERS.has(p.symbol)));
  const en=p=>p.en??(isMetal(p)?1.3:p.category==='noble'?2.8:2.5);
  const spread=Math.max(...parts.map(en))-Math.min(...parts.map(en));
  const organic=has('C')&&has('H')&&!metals.length&&!noble.length;
  const hBonded=has('H')&&(has('O')||has('N')||has('F'))&&!metals.length&&!noble.length&&!has('Si')&&!has('B')&&total<=12;

  let bondType;
  if(mix)bondType='none';
  else if(metals.length===parts.length)bondType='metallic';
  else if(metals.length){
    const ionic=spread>=1.4||metals.some(p=>p.category==='alkali'||p.category==='alkaline')&&spread>=1;
    bondType=ionic?'ionic':rest.every(p=>p.category==='metalloid')&&frac(rest[0].symbol)<0.25?'metallic':'network';
  }else if(noble.length)bondType='molecular';
  else if(hBonded)bondType='hydrogen';
  else bondType=rest.some(p=>p.symbol==='Si'||p.symbol==='B'||p.symbol==='Ge')&&!has('H')&&!has('F')&&!has('Cl')||frac('C')>0.8?'network':'molecular';

  const meltOf=p=>p.melt??(p.symbol==='C'?3500:p.symbol==='He'?-272:p.symbol==='As'?817:1500);
  const boilOf=p=>p.boil??(p.symbol==='C'?3825:p.symbol==='As'?616:meltOf(p)+1500);
  const average=f=>parts.reduce((v,p)=>v+f(p)*p.n,0)/total;
  let melt,boil,grip,ignite=null;
  if(mix){
    const gas=parts.every(p=>boilOf(p)<25);
    melt=gas?average(meltOf):null;boil=gas?average(boilOf):null;grip='contact';
  }else if(bondType==='metallic'){melt=average(meltOf)*0.92;boil=average(boilOf)}
  else if(bondType==='ionic'){melt=Math.min(2600,Math.max(250,200+420*spread+(metals.length?average(p=>isMetal(p)?meltOf(p)*0.1:0):0)));boil=melt*1.5+200}
  else if(bondType==='network'){melt=Math.min(3000,1100+350*spread+(has('C')||has('B')?700:0));boil=melt+900}
  else{
    // small molecules: heavier and more lopsided ones hold each other a little harder
    boil=Math.min(420,-190+2.2*moles+55*spread+(bondType==='hydrogen'?120:0));
    melt=(boil+273)*0.58-273;
  }
  if(organic||bondType==='molecular'&&has('H')&&!has('O')){ignite=organic&&boil>25?380:520}
  if(melt!=null)melt=Math.round(melt);
  if(boil!=null)boil=Math.round(Math.max(boil,(melt??boil)+1));
  const phase=derive({bondType,grip,melt,boil}).phase;

  let density;
  if(phase==='gas')density=moles/(mix?total:1)/24000;
  else{
    const volume=parts.reduce((v,p)=>v+p.n*p.mass/(PACKED[p.symbol]??p.density??10),0);
    density=moles/volume*(bondType==='ionic'?1.35:bondType==='network'?1.2:bondType==='metallic'?1:0.8);
    density=Math.min(30,Math.max(0.3,density));
  }

  const weighted=parts.map(p=>[p.color,p.n*(isMetal(p)?2:1)]),tint=metals.find(p=>ION_COLOR[p.symbol]);
  let color=mixColor(weighted);
  if(!mix&&bondType==='ionic')color=tint?mixColor([[ION_COLOR[tint.symbol],3],[color,1]]):mixColor([[color,2],[0xf4f2ee,3]]);
  else if(!mix&&bondType==='network')color=mixColor([[color,4],[0x202228,1]]);
  else if(!mix&&bondType!=='metallic')color=mixColor([[color,3],[0xf0f0e8,1]]);

  let label;
  const names=list=>join(list.map(p=>p.name));
  if(mix)label=cap(byAmount.slice(0,2).map(p=>p.name.toLowerCase()).join(' and '))+(parts.length>2?' blend':' mix');
  else if(metals.length===parts.length)label=(byAmount.length>2?byAmount[0].name+' mixed':byAmount.map((p,i)=>i?p.name.toLowerCase():p.name).join('-'))+' alloy';
  else{
    const heads=metals.length?metals:[[...rest,...noble].sort((a,b)=>en(a)-en(b))[0]];
    const tails=parts.filter(p=>!heads.includes(p));
    const lead=heads.length>2?'Mixed metal':names(heads);
    const center=tails.find(p=>p.symbol!=='O');
    if(organic)label=tails.length+heads.length===2?'Hydrocarbon':'Organic compound';
    else if(tails.length===1&&IDE[tails[0].symbol])label=lead+' '+IDE[tails[0].symbol];
    else if(metals.length&&tails.length===2&&has('O')&&ATE[center?.symbol])label=lead+' '+ATE[center.symbol];
    else label=lead+' compound';
  }
  const sub={id:'x:'+key,label,formula:formulaOf(entries),comp:Object.fromEntries(entries),density:+density.toPrecision(3),melt,boil,bondType,color,estimated:true,mix};
  if(grip)sub.grip=grip;
  if(ignite!=null)sub.ignite=ignite;
  return sub;
}

const results=new Map();
let slag=null;
const describe=(name,extra)=>{
  const m=MATERIALS[MAT[name]],s=COMPOUNDS[m.sub];
  return Object.freeze({name,id:MAT[name],label:s.label,formula:s.formula,bondType:s.bondType,bond:BONDS[s.bondType].label,phase:m.phase,
    density:s.density,melt:s.melt,boil:s.boil,color:s.color,known:true,mix:false,...extra});
};
// make (or find) the material. `limit` is for the tests.
export function combine(atoms,{limit=ID_LIMIT}={}){
  const n=normalize(atoms);
  if(!n)return null;
  const had=results.get(n.key);
  if(had)return had;
  const id=knownId(n);
  let out;
  if(id){
    out=describe(id,{formula:COMPOUNDS[id].formula||formulaOf(n.entries)});
  }else{
    const name='x:'+n.key;
    if(MAT[name]===undefined&&MATERIALS.length>=limit){
      if(!slag){
        slag=COMPOUNDS.slag={id:'slag',label:'Slag',formula:null,comp:null,density:3,melt:null,boil:null,bondType:'network',color:0x5a524c};
        registerSubstance(slag,'slag',{known:false});
      }
      return describe('slag',{known:false,formula:formulaOf(n.entries)});
    }
    const sub=estimate(n);
    COMPOUNDS[name]=sub;
    registerSubstance(sub,name,{known:false});
    registerPhases(sub,name);
    for(const form of [moltenName(name),name+'Vapor'])if(MAT[form]!==undefined)MATERIALS[MAT[form]].known=false;
    out=describe(name,{known:false,mix:sub.mix});
  }
  results.set(n.key,out);
  return out;
}

/* ---------- what is in a handful ---------- */
const SYMBOL_OF=Object.fromEntries(Object.entries(ELEMENT_SUBSTANCE).map(([s,id])=>[id,s]));
for(const id of ['diamond','charcoal'])SYMBOL_OF[id]='C';
// the atoms one handful of a material puts into the crucible: one atom of an element, one formula unit of a compound, or null for rocks,
// soils and other blends that have no single formula
export function atomsOf(name){
  const m=MATERIALS[MAT[name==='firewood'?'wood':name]];
  if(!m)return null;
  if(SYMBOL_OF[m.sub])return{[SYMBOL_OF[m.sub]]:1};
  const s=COMPOUNDS[m.sub];
  if(m.formula)return parseFormula(m.formula);
  if(s?.alloy){   // an alloy's recipe is in percent: scale it down to about a dozen atoms
    const total=Object.values(s.comp).reduce((a,b)=>a+b,0),k=Math.min(1,12/total);
    return Object.fromEntries(Object.entries(s.comp).map(([e,v])=>[e,Math.max(1,Math.round(v*k))]));
  }
  return null;
}
