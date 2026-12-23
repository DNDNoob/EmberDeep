// An episode's place, designed by the Dungeon AI and built on the fly (src/market-episodes.js asks, src/bazaar.js builds). The AI picks from
// menus, never free numbers: a sky template, a size range, a shape, a Room Builder theme, props from the prop catalog
// (src/room-builder/plan.js PROPS), creatures from the mob catalog (src/assets/index.js creatures), and up to three custom props that the
// Fabricator builds from a description (src/fabrication.js). This file checks the answer and turns it into the Room Builder's spec; a place
// the AI can't plan comes from the Room Builder's own planner, with a sky and size read from the words. Pure: no DOM, no Three.js.
import * as PLAN from './room-builder/plan.js';   // the Room Builder's catalog (its PROPS shares a name with the asset catalog's, so it is read whole)
const {planRoom,PROPS,THEMES,MAX_PROPS,MAX_PER_KIND}=PLAN;
import {hashStr,mulberry32} from './lib/rng.js';

// ---- sky templates. roof: a ceiling and no sky. top/horizon/ground: the dome's gradient; sun/moon: a disc (elevation, azimuth in degrees);
// stars and clouds 0..1; aurora/nebula: bands of color; fog: near/far in meters; light: the sun's color and strength while you are inside,
// and the ambient light (the market's own lights are dimmed or tinted to match, so no new lights are added)
export const SKIES={
  roofed:{name:'Indoors, under a roof',roof:true,words:['inside','indoor','indoors','room','hall','tomb','crypt','cellar','den','vault','library','temple','cave','cavern','burrow','tunnel','mine','dungeon','house','tent'],
    fog:{color:0x0c0b0e,near:14,far:60},light:{sun:0,sunColor:0xffffff,ambient:0.25}},
  noon:{name:'Clear desert noon',top:0x3d7fd0,horizon:0xbfe0f4,ground:0xd8c39a,sun:{elev:68,az:140,color:0xfff6dc,size:1},stars:0,clouds:0.25,
    words:['noon','sunny','day','daylight','clear','bright','midday'],fog:{color:0xd9e6ec,near:40,far:170},light:{sun:3.2,sunColor:0xfff1d6,ambient:1}},
  sunset:{name:'Golden sunset',top:0x2c3f7a,horizon:0xf3a35a,ground:0x8a5a3a,sun:{elev:6,az:250,color:0xffb060,size:1.6},stars:0.15,clouds:0.45,
    words:['sunset','dusk','evening','golden','amber','twilight'],fog:{color:0xd9926a,near:30,far:150},light:{sun:2,sunColor:0xffa060,ambient:0.65}},
  dawn:{name:'Misty dawn',top:0x6a8ac0,horizon:0xf4c8c0,ground:0x8a8a90,sun:{elev:4,az:90,color:0xffd2b0,size:1.3},stars:0.05,clouds:0.35,
    words:['dawn','morning','sunrise','misty','mist','fog','foggy','haze'],fog:{color:0xd8d0d4,near:12,far:80},light:{sun:1.4,sunColor:0xffd4b8,ambient:0.75}},
  night:{name:'Starry night',top:0x050816,horizon:0x1a2550,ground:0x14141c,moon:{elev:40,az:200,color:0xdfe8ff,size:1},stars:1,clouds:0,
    words:['night','starry','stars','midnight','moon','moonlit','nighttime','dark'],fog:{color:0x0c1024,near:20,far:110},light:{sun:0.35,sunColor:0x9bb4ff,ambient:0.3}},
  storm:{name:'Thunderstorm',top:0x1e2228,horizon:0x4a5058,ground:0x2a2c30,stars:0,clouds:1,lightning:true,
    words:['storm','stormy','thunder','lightning','rain','rainy','tempest','gale'],fog:{color:0x3c4048,near:10,far:70},light:{sun:0.7,sunColor:0xb8c4d8,ambient:0.5}},
  overcast:{name:'Grey overcast',top:0x7a8088,horizon:0xb4b8bc,ground:0x6a6a66,stars:0,clouds:0.9,
    words:['grey','gray','overcast','cloudy','gloomy','bleak','dreary','cold'],fog:{color:0xa8acb0,near:18,far:100},light:{sun:1,sunColor:0xdde2e8,ambient:0.85}},
  aurora:{name:'Aurora over snow',top:0x04101e,horizon:0x123048,ground:0xc8d8e4,moon:{elev:25,az:320,color:0xe8f0ff,size:0.7},stars:0.8,clouds:0,aurora:[0x30ffa0,0x50a0ff,0xc060ff],
    words:['aurora','northern','ice','icy','snow','snowy','frozen','frost','arctic','winter'],fog:{color:0x102638,near:24,far:120},light:{sun:0.5,sunColor:0x90e8d0,ambient:0.4}},
  bloodmoon:{name:'Blood moon',top:0x14040a,horizon:0x501018,ground:0x2a1010,moon:{elev:30,az:160,color:0xff4a3a,size:1.5},stars:0.6,clouds:0.2,
    words:['blood','cursed','curse','evil','demon','haunted','haunt','ghost','vampire','sinister','doom'],fog:{color:0x2a0a10,near:14,far:90},light:{sun:0.5,sunColor:0xff6a5a,ambient:0.3}},
  nebula:{name:'Strange nebula',top:0x0a0420,horizon:0x40206a,ground:0x1a1030,stars:0.9,clouds:0,nebula:[0xff50c8,0x5080ff,0x40ffe0],
    words:['space','star','cosmic','alien','dream','dreaming','magic','magical','arcane','fey','fairy','strange','weird'],fog:{color:0x1c1034,near:24,far:140},light:{sun:0.6,sunColor:0xc8a0ff,ambient:0.45}},
};
export const SKY_IDS=Object.keys(SKIES);

// ---- size ranges, in meters: a place is picked inside its range by the episode's seed. Roofed places stay at most "large".
export const SIZES={
  cozy:{name:'Cozy',w:[6,9],h:[2.6,3.2]},
  small:{name:'Small',w:[9,13],h:[3,4]},
  medium:{name:'Medium',w:[13,19],h:[3.6,5]},
  large:{name:'Large',w:[19,28],h:[4.5,7]},
  vast:{name:'Vast',w:[28,40],h:[6,9]},
  huge:{name:'Huge',w:[40,52],h:[8,12]},
};
export const SIZE_IDS=Object.keys(SIZES);
export const SHAPES=['box','round','hall'];
export const THEME_IDS=Object.keys(THEMES);
// props the AI may name: the Room Builder's own catalog, minus the creatures it keeps there (those come from the mob catalog below)
const CREATURE_PROPS=new Set(['goose','fox','bunny','bee','frog','squirrel','moose','fish']);
export const PROP_IDS=Object.keys(PROPS).filter(id=>!CREATURE_PROPS.has(id));

// ---- the mob catalog's creatures that can roam a place: how they move (walk, fly, float), their size, and how big they stand
export const CREATURES={
  fox:{name:'red fox',move:'walk',r:0.5,scale:1},bunny:{name:'rabbit',move:'walk',r:0.3,scale:1},squirrel:{name:'squirrel',move:'walk',r:0.3,scale:1},
  frog:{name:'frog',move:'walk',r:0.3,scale:1},raccoon:{name:'raccoon',move:'walk',r:0.45,scale:1},goose:{name:'Canada goose',move:'walk',r:0.5,scale:1},
  moose:{name:'moose',move:'walk',r:1.1,scale:1},'zombie-moose':{name:'rotting moose',move:'walk',r:1.1,scale:1},'honey-bear':{name:'honey bear',move:'walk',r:0.7,scale:1},
  rootwalker:{name:'rootwalker',move:'walk',r:0.8,scale:1},sailback:{name:'sailback grazer',move:'walk',r:1,scale:0.8},lanternback:{name:'lanternback grazer',move:'walk',r:1,scale:0.8},
  'cave-crawler':{name:'glassback crawler',move:'walk',r:0.8,scale:0.9},'sdf-slug':{name:'giant slug',move:'walk',r:0.6,scale:1},'sdf-spider':{name:'giant spider',move:'walk',r:0.7,scale:1},
  bee:{name:'honeybee',move:'fly',r:0.3,scale:1},prismwing:{name:'prismwing glider',move:'fly',r:0.6,scale:0.7},razorfin:{name:'razorfin',move:'fly',r:0.8,scale:0.6},
  swallow:{name:'swallow',move:'fly',r:0.3,scale:1},swift:{name:'swift',move:'fly',r:0.3,scale:1},kite:{name:'kite',move:'fly',r:0.5,scale:1},
  glowbell:{name:'glowbell jelly',move:'float',r:0.6,scale:0.6},'cave-jelly':{name:'lumen jelly',move:'float',r:0.6,scale:0.8},'sdf-shade':{name:'shade',move:'float',r:0.5,scale:1},
};
export const CREATURE_IDS=Object.keys(CREATURES);
export const MAX_FABRICATED=3,MAX_CREATURES=10;

const str=(v,n)=>typeof v==='string'?v.replace(/[\u0000-\u001f<>]/g,' ').replace(/\s+/g,' ').trim().slice(0,n):'';
const int=(v,lo,hi)=>{const n=Math.round(+v);return Number.isFinite(n)?Math.max(lo,Math.min(hi,n)):null};
const oneOf=(v,list,d)=>list.includes(v)?v:d;

// the menu the place tool is given (src/ai/forge-tasks.json 'place')
export function placeMenu(){
  return 'sky (one of): '+SKY_IDS.map(id=>id+' = '+SKIES[id].name).join('; ')+
    '. size (one of): '+SIZE_IDS.map(id=>id+' '+SIZES[id].w[0]+' to '+SIZES[id].w[1]+' m').join('; ')+
    '. shape: '+SHAPES.join(', ')+'. theme (one of): '+THEME_IDS.join(', ')+
    '. props (ids, 1 to '+MAX_PER_KIND+' each): '+PROP_IDS.join(', ')+
    '. creatures (ids, 1 to 4 each, at most '+MAX_CREATURES+' in all): '+CREATURE_IDS.join(', ')+
    '. fabricate: up to '+MAX_FABRICATED+' custom props that are not in the lists, each described in a few plain words of shape, parts and colors.';
}

// check the place tool's answer; null when it doesn't hold together
export function cleanPlace(p){
  if(!p||typeof p!=='object')return null;
  const sky=oneOf(p.sky,SKY_IDS,null),size=oneOf(p.size,SIZE_IDS,null),theme=oneOf(p.theme,THEME_IDS,null);
  if(!sky||!size||!theme)return null;
  const seen=new Set();
  const props=(Array.isArray(p.props)?p.props:[]).map(x=>({id:x?.id,count:int(x?.count,1,MAX_PER_KIND)||1}))
    .filter(x=>PROP_IDS.includes(x.id)&&!seen.has(x.id)&&seen.add(x.id)).slice(0,10);
  const cseen=new Set();let left=MAX_CREATURES;
  const creatures=(Array.isArray(p.creatures)?p.creatures:[]).map(x=>({id:x?.id,count:int(x?.count,1,4)||1}))
    .filter(x=>CREATURE_IDS.includes(x.id)&&!cseen.has(x.id)&&cseen.add(x.id)).map(x=>{x.count=Math.min(x.count,left);left-=x.count;return x}).filter(x=>x.count>0).slice(0,4);
  const fabricate=(Array.isArray(p.fabricate)?p.fabricate:[]).map(x=>({prompt:str(typeof x==='string'?x:x?.prompt,80),count:int(x?.count,1,3)||1}))
    .filter(x=>x.prompt.length>=3).slice(0,MAX_FABRICATED);
  return {sky,size:SKIES[sky].roof&&(size==='vast'||size==='huge')?'large':size,
    shape:oneOf(p.shape,SHAPES,'box'),theme,props,creatures,fabricate,description:str(p.description,200)};
}

// a place without the AI: the Room Builder's own planner reads the words, and the words also pick the sky and the size
export function presetPlace(text,seed=hashStr(String(text))){
  const spec=planRoom(text,{seed});
  const words=String(text).toLowerCase().match(/[a-z]+/g)||[];
  const score=id=>SKIES[id].words.filter(w=>words.includes(w)).length;
  let sky=SKY_IDS.reduce((a,id)=>score(id)>score(a)?id:a,'roofed');
  if(!score(sky))sky=['forest','garden','desert','ice'].includes(spec.theme)?(spec.theme==='ice'?'aurora':spec.theme==='desert'?'noon':'dawn'):'roofed';
  const big=spec.size.w>=20?'large':spec.size.w>=12?'medium':spec.size.w>=8?'small':'cozy';
  const r=mulberry32(seed^0xb16);
  const size=sky==='roofed'?big:SIZE_IDS[Math.min(SIZE_IDS.length-1,SIZE_IDS.indexOf(big)+1+Math.floor(r()*2))];
  const creatures=[];
  const want={cave:['cave-crawler','cave-jelly'],crypt:['sdf-shade','sdf-spider'],forest:['fox','squirrel','swallow'],garden:['bunny','bee','frog'],ice:['glowbell'],dungeon:['sdf-slug'],desert:['kite'],temple:['glowbell']}[spec.theme]||[];
  for(const id of want)creatures.push({id,count:CREATURES[id].move==='walk'?2:3});
  return {sky,size,shape:spec.shape,theme:spec.theme,props:spec.props.filter(p=>PROP_IDS.includes(p.id)).map(p=>({id:p.id,count:p.count})),creatures,fabricate:[],description:str(text,200)};
}

// the Room Builder's spec for a checked place: its theme's surfaces and light mood, the size picked inside its range by the seed,
// the sky's fog, and the props named; creatures and fabricated props are placed by the market once the room is built
export function placeSpec(place,text,seed){
  const base=planRoom(text||place.description||place.theme,{seed});
  const T=THEMES[place.theme],r=mulberry32(seed^0x51ce),Z=SIZES[place.size],sky=SKIES[place.sky];
  const pick=([a,b])=>Math.round((a+r()*(b-a))*10)/10;
  let w=pick(Z.w),d=place.shape==='round'?w:pick(Z.w),h=pick(Z.h);
  if(place.shape==='hall'){d=Math.max(d,w*2.4);w=Math.max(5,Math.round(w*0.45*10)/10)}
  const surfaces=base.theme===place.theme?base.surfaces:{wall:{...T.wall},floor:{...T.floor},ceiling:{...T.ceiling}};
  const light={...base.light};
  if(sky.roof){delete light.sky}
  else{light.sky=sky.horizon;light.ambient=Math.max(0.35,(light.ambient||0.8)*sky.light.ambient);light.ambientColor=sky.top;light.fog=null}
  const props=(place.props.length?place.props:base.props).filter(p=>PROPS[p.id]&&!CREATURE_PROPS.has(p.id)).map(p=>({id:p.id,count:p.count,place:PROPS[p.id].place}));
  // more floor holds more; the Room Builder's cap still holds
  const k=Math.max(0.6,Math.min(3,Math.sqrt(w*d/150)));
  for(const p of props)p.count=Math.max(1,Math.min(MAX_PER_KIND,Math.round(p.count*k)));
  let total=props.reduce((a,p)=>a+p.count,0);
  while(total>MAX_PROPS){const big=props.reduce((a,p)=>p.count>a.count?p:a);big.count--;total--}
  return {...base,theme:place.theme,shape:place.shape,size:{w,d,h},surfaces,light,props,sky:place.sky};
}
