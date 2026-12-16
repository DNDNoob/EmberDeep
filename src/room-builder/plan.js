/* ---------- The room builder's planner: a request in words -> a room spec ----------
   Pure (no THREE, no DOM) so node can test it. The one entry point is planRoom(text,{seed}) -> spec. To swap in an AI planner later, return
   the same spec shape from another function and hand it to the builder (src/room-builder/build.js); nothing else reads the dictionaries.

   spec = {
     seed, text, theme:'library', title:'a cozy library',
     shape:'box'|'hall'|'round',  size:{w,d,h} (meters; for 'round' w is the diameter),
     surfaces:{wall,floor,ceiling}: {kind:'stone'|'wood'|'plaster'|'tile'|'rock'|'ice'|'metal'|'hedge'|'sand'|'grass'|'carpet', color:0xrrggbb, pattern:'bricks'|'planks'|'tiles'|'none'},
     light:{mood, color, intensity, ambient, ambientColor, sky:0xrrggbb|null, fog:{color,density}|null, bloom, flicker},
     props:[{id, count, place:'wall'|'floor'|'center'|'corner'|'ring'|'ceiling'}]   (ids are keys of PROPS below; the builder maps them to models)
     reply:'Building a cozy library with candles. It will be ready shortly.', understood:['library','candles',...]
   } */
import {mulberry32,hashStr} from '../lib/rng.js';

export const MAX_TEXT=200;
export const MAX_PROPS=60;            // total props in one room
export const MAX_PER_KIND=16;

// ---- props: id -> where the builder gets the model and how it stands. src: 'furn' = src/assets/furnishings.js, 'nature' = a baked nature kind, 'asset' = another ASSETS entry
export const PROPS={
  bookshelf:{src:'furn',place:'wall'},table:{src:'furn',place:'floor',r:0.9},chair:{src:'furn',place:'floor',r:0.4},desk:{src:'furn',place:'wall'},
  candle:{src:'furn',place:'floor',r:0.2},candelabra:{src:'furn',place:'floor',r:0.3},torch:{src:'furn',place:'wall',high:true},
  pillar:{src:'furn',place:'ring',r:0.5},crystal:{src:'furn',place:'floor',r:0.6},bed:{src:'furn',place:'corner',r:1.1},bathtub:{src:'furn',place:'wall'},
  lamppost:{src:'furn',place:'floor',r:0.3},plant:{src:'furn',place:'corner',r:0.4},rug:{src:'furn',place:'center',r:0},barrel:{src:'furn',place:'corner',r:0.45},
  chest:{src:'furn',place:'wall'},statue:{src:'furn',place:'floor',r:0.5},fountain:{src:'furn',place:'center',r:1.3},anvil:{src:'furn',place:'floor',r:0.5},
  brazier:{src:'furn',place:'floor',r:0.5},couch:{src:'furn',place:'wall'},bench:{src:'furn',place:'wall'},throne:{src:'furn',place:'wall'},
  mushroom:{src:'furn',place:'floor',r:0.4},stalagmite:{src:'furn',place:'floor',r:0.5},console:{src:'furn',place:'wall'},banner:{src:'furn',place:'wall',high:true},
  chandelier:{src:'furn',place:'ceiling'},sink:{src:'furn',place:'wall'},toilet:{src:'furn',place:'wall'},cactus:{src:'furn',place:'floor',r:0.4},
  window:{src:'furn',place:'wall',high:true},tank:{src:'furn',place:'wall'},hologram:{src:'furn',place:'floor',r:0.5},
  fir:{src:'nature',place:'floor',r:1.2},oak:{src:'nature',place:'floor',r:1.6},snag:{src:'nature',place:'floor',r:0.8},shrub:{src:'nature',place:'floor',r:0.8},
  mossrock:{src:'nature',place:'floor',r:0.9},boulder:{src:'nature',place:'floor',r:0.7},slab:{src:'nature',place:'floor',r:0.8},bigrock:{src:'nature',place:'corner',r:2.2},
  grass:{src:'nature',place:'floor',r:0.3},reed:{src:'nature',place:'floor',r:0.3},tulip:{src:'nature',place:'floor',r:0.3},daisy:{src:'nature',place:'floor',r:0.3},
  goose:{src:'asset',place:'floor',r:0.5},fox:{src:'asset',place:'floor',r:0.5},bunny:{src:'asset',place:'floor',r:0.3},bee:{src:'asset',place:'floor',r:0.3,high:true},
  frog:{src:'asset',place:'floor',r:0.3},squirrel:{src:'asset',place:'floor',r:0.3},moose:{src:'asset',place:'floor',r:1.0},fish:{src:'asset',place:'floor',r:0.3},
  'crate-pile':{src:'asset',place:'corner',r:0.9},'brass-lamp':{src:'asset',place:'floor',r:0.2},'market-well':{src:'asset',place:'center',r:1.2},'market-stall':{src:'asset',place:'wall'},
};

// ---- word -> prop id (singular, lowercase). Add words freely; unknown words are ignored.
export const PROP_WORDS={
  bookshelf:['bookshelf','bookcase','shelf','shelves','book','books','bookshelves','bookcases','library'],table:['table','tables','dining'],chair:['chair','seat','stool'],desk:['desk','desks','workbench','counter'],
  candle:['candle','candles','candlelight','candlelit'],candelabra:['candelabra','candelabrum','candlestick'],torch:['torch','torches','sconce','sconces'],
  pillar:['pillar','column','columns','pillars','colonnade','pilaster'],crystal:['crystal','crystals','gem','gems','geode','quartz','prism'],bed:['bed','beds','bunk','cot','bedroom'],
  bathtub:['bathtub','tub','bath'],lamppost:['lamppost','streetlamp','streetlight','lamp','lamps','lantern','lanterns'],plant:['plant','plants','potted','houseplant','houseplants','fern','ferns','pot'],
  rug:['rug','carpet','rugs','mat'],barrel:['barrel','barrels','cask','casks','keg'],chest:['chest','chests','treasure','trunk','loot'],statue:['statue','statues','sculpture','monument','idol'],
  fountain:['fountain','pond','pool','basin'],anvil:['anvil','smithy','blacksmith'],brazier:['brazier','braziers','fire','fireplace','campfire','bonfire','hearth','embers'],
  couch:['couch','sofa','sofas','armchair','loveseat'],bench:['bench','benches','pew','pews'],throne:['throne','thrones'],mushroom:['mushroom','mushrooms','toadstool','shroom','shrooms','fungus','fungi'],
  stalagmite:['stalagmite','stalagmites','stalactite','stalactites','spike','spikes'],console:['console','consoles','terminal','terminals','computer','computers','panel','panels','screen','screens','monitor','monitors'],
  banner:['banner','banners','flag','flags','tapestry','tapestries'],chandelier:['chandelier','chandeliers'],sink:['sink','sinks','basin'],toilet:['toilet','toilets','loo','restroom','lavatory'],
  cactus:['cactus','cacti','succulent','succulents'],window:['window','windows'],tank:['tank','tanks','aquarium','aquariums','vat','vats','capsule','pod','pods'],hologram:['hologram','holograms','projector','hologram'],
  fir:['fir','firs','pine','pines','conifer','conifers','evergreen','spruce'],oak:['oak','oaks','tree','trees','woods','woodland','orchard'],snag:['snag','deadwood','stump','stumps'],
  shrub:['shrub','shrubs','bush','bushes','hedge','hedges','bramble'],mossrock:['moss','mossy'],boulder:['boulder','boulders','rock','rocks','stone','stones','pebble','pebbles'],
  slab:['slab','slabs','paving'],bigrock:['outcrop','cliff','cliffs','crag'],grass:['grass','meadow','lawn','weeds'],reed:['reed','reeds','cattail','cattails'],
  tulip:['tulip','tulips'],daisy:['daisy','daisies','flower','flowers','blossom','blossoms','petals'],
  goose:['goose','geese','duck','ducks','bird','birds'],fox:['fox','foxes'],bunny:['bunny','bunnies','rabbit','rabbits','hare'],bee:['bee','bees','bumblebee','bumblebees','hive'],frog:['frog','frogs','toad','toads'],
  squirrel:['squirrel','squirrels','chipmunk'],moose:['moose','elk'],fish:['fish','fishes','koi','goldfish'],
  'crate-pile':['crate','crates','box','boxes','sack','sacks','cargo','storage','warehouse'],'brass-lamp':['oil'],'market-well':['well'],'market-stall':['stall','stalls','shop','market','vendor','booth'],
};
const PROP_OF=(()=>{const m=new Map();for(const [id,ws] of Object.entries(PROP_WORDS))for(const w of ws)if(!m.has(w))m.set(w,id);return m})();
// words that belong to a theme more than to a prop ('library' brings its own shelves) are dropped from the prop table; a few are re-pointed
for(const w of ['library','bedroom','smithy','blacksmith','market','storage','warehouse','pool','fire','dining','workbench','counter','basin','pod','pods','woods','woodland','orchard','lamp','lamps','lantern','lanterns','treasure','loot','tree','trees'])PROP_OF.delete(w);
for(const [w,id] of [['lamp','lamppost'],['lamps','lamppost'],['lantern','lamppost'],['lanterns','lamppost'],['treasure','chest'],['loot','chest'],['fire','brazier'],['fireplace','brazier'],['campfire','brazier'],['bonfire','brazier'],['hearth','brazier'],['embers','brazier'],
  ['dining','table'],['workbench','desk'],['counter','desk'],['pool','fountain'],['basin','fountain'],['pod','tank'],['pods','tank'],['market','market-stall'],['storage','crate-pile'],['warehouse','crate-pile'],['tree','oak'],['trees','oak'],['woods','oak'],['woodland','oak'],['orchard','oak']])PROP_OF.set(w,id);
// 'no trees' / 'without flowers' removes the whole family
const FAMILY={oak:['oak','fir','snag'],fir:['oak','fir','snag'],daisy:['daisy','tulip'],tulip:['daisy','tulip'],boulder:['boulder','mossrock','bigrock','slab'],mossrock:['boulder','mossrock','bigrock'],candle:['candle','candelabra'],torch:['torch','brazier']};

// ---- themes. wall/floor/ceiling surfaces, a light mood, a default prop list (used when the request names no props) and the words that pick it.
//   h = default ceiling height, w = default room size multiplier (1 = medium)
const S=(kind,color,pattern='none')=>({kind,color,pattern});
export const THEMES={
  library:{name:'library',noun:'library',words:['library','librarian','study','reading','archive','archives','scholar','books','bookstore','bookshop','manuscripts','scriptorium'],
    wall:S('wood',0x4a2f1c,'planks'),floor:S('wood',0x6b4426,'planks'),ceiling:S('wood',0x35210f,'planks'),light:'candle',h:3.6,
    props:[['bookshelf',6],['table',2],['chair',3],['candelabra',2],['rug',1],['plant',2],['chandelier',1]]},
  cabin:{name:'cabin',noun:'cabin',words:['cabin','cottage','hut','lodge','farmhouse','house','home','homey','cozy','cosy','rustic','log','shack','wooden','timber','living'],
    wall:S('wood',0x8a5a35,'planks'),floor:S('wood',0x6a4327,'planks'),ceiling:S('wood',0x58391f,'planks'),light:'candle',h:2.8,
    props:[['bed',1],['table',1],['chair',2],['brazier',1],['rug',1],['plant',2],['window',2],['chest',1]]},
  dungeon:{name:'dungeon',noun:'dungeon',words:['dungeon','prison','cell','jail','stone','medieval','torture','catacomb','dank','bunker','cellar','basement','keep'],
    wall:S('stone',0x5d5a55,'bricks'),floor:S('stone',0x46433f,'tiles'),ceiling:S('stone',0x3b3936,'bricks'),light:'torch',h:3.2,
    props:[['torch',5],['barrel',3],['chest',1],['crate-pile',1],['pillar',2],['bench',1],['boulder',2]]},
  crypt:{name:'crypt',noun:'crypt',words:['crypt','tomb','graveyard','mausoleum','haunted','spooky','creepy','ghost','ghostly','undead','sepulcher','sarcophagus','gothic'],
    wall:S('stone',0x4b4a4f,'bricks'),floor:S('stone',0x37363a,'tiles'),ceiling:S('stone',0x2c2b30,'bricks'),light:'moon',h:3.6,
    props:[['statue',3],['candelabra',3],['pillar',4],['torch',3],['chest',1],['mushroom',2]]},
  castle:{name:'castle hall',noun:'castle hall',words:['castle','palace','throne','royal','king','queen','court','hall','grand','majestic','manor','mansion','banquet','noble','ballroom','fortress'],
    wall:S('stone',0x8c8a84,'bricks'),floor:S('stone',0x5e5b57,'tiles'),ceiling:S('wood',0x3c2a1c,'planks'),light:'torch',h:6.2,
    props:[['pillar',6],['banner',4],['torch',4],['throne',1],['rug',1],['table',2],['chandelier',2],['statue',2]]},
  cave:{name:'cave',noun:'cave',words:['cave','cavern','grotto','underground','mine','cavernous','tunnel','burrow','den','rocky','troglodyte','geode'],
    wall:S('rock',0x4a3f3a),floor:S('rock',0x3a312e),ceiling:S('rock',0x2b2422),light:'dim',h:4.6,
    props:[['stalagmite',7],['boulder',4],['mushroom',4],['crystal',3],['bigrock',2],['mossrock',2]]},
  forest:{name:'forest glade',noun:'forest glade',words:['forest','glade','woods','woodland','jungle','grove','wilderness','nature','wild','outdoors','outdoor','clearing','meadow','camp','campsite','park','orchard'],
    wall:S('hedge',0x2c5a2a),floor:S('grass',0x4f7a3a),ceiling:S('plaster',0x9fc7e6),light:'day',h:6,
    props:[['fir',6],['oak',3],['shrub',6],['grass',14],['daisy',7],['mossrock',3],['bunny',2],['fox',1]]},
  garden:{name:'garden',noun:'garden',words:['garden','greenhouse','conservatory','orangery','botanical','floral','flowery','bloom','blooming','courtyard','patio','terrace','plaza'],
    wall:S('hedge',0x3b7a3a),floor:S('grass',0x5e8e44),ceiling:S('plaster',0xaed7f0),light:'day',h:5,
    props:[['tulip',10],['daisy',10],['shrub',6],['fountain',1],['bench',2],['lamppost',2],['bee',3],['plant',3]]},
  ice:{name:'ice cave',noun:'ice cave',words:['ice','icy','frozen','frost','frosty','glacier','snow','snowy','winter','arctic','polar','freezing','cold','igloo','blizzard','tundra'],
    wall:S('ice',0x9fd0e8),floor:S('ice',0xc8e8f4),ceiling:S('ice',0x84bcd8),light:'cold',h:4.6,
    props:[['crystal',7],['stalagmite',5],['boulder',3],['fir',2],['statue',1],['snag',1]]},
  forge:{name:'forge',noun:'forge',words:['forge','lava','volcano','volcanic','magma','fiery','inferno','blacksmith','smithy','molten','hell','hellish','furnace','foundry','ember','burning','fire','hot','dragon','lair'],
    wall:S('rock',0x3a2420),floor:S('stone',0x2c1d1a,'tiles'),ceiling:S('rock',0x24150f),light:'fire',h:4.4,
    props:[['anvil',2],['brazier',5],['barrel',2],['crystal',2],['chest',1],['pillar',3],['stalagmite',3],['desk',1]]},
  space:{name:'space station',noun:'space station',words:['space','spaceship','spacecraft','starship','station','sci-fi','scifi','futuristic','cyber','robot','android','alien','orbit','cockpit','bridge','galaxy','cosmic','starbase','lab','laboratory','spaceport','hangar'],
    wall:S('metal',0x6e7a88,'tiles'),floor:S('metal',0x2b333d,'tiles'),ceiling:S('metal',0x3a4452,'tiles'),light:'sterile',h:3.4,
    props:[['console',5],['hologram',2],['tank',3],['crate-pile',2],['pillar',2],['window',3],['chair',2]]},
  neon:{name:'neon club',noun:'neon club',words:['neon','cyberpunk','synthwave','retro','arcade','disco','club','nightclub','party','rave','vaporwave','electric','glowing','dance','dancefloor','80s','eighties','tron'],
    wall:S('metal',0x1a1030,'tiles'),floor:S('metal',0x0c0818,'tiles'),ceiling:S('metal',0x120a24,'none'),light:'neon',h:3.8,
    props:[['console',4],['pillar',4],['hologram',3],['couch',2],['lamppost',3],['crystal',3],['banner',3]]},
  bathroom:{name:'bathroom',noun:'bathroom',words:['bathroom','washroom','restroom','spa','sauna','toilet','shower','bath','bathhouse','laundry','tiled','tile','pool','swimming','lavatory'],
    wall:S('tile',0xdcecee,'tiles'),floor:S('tile',0x9fbfc4,'tiles'),ceiling:S('plaster',0xf1f1ea),light:'bright',h:2.8,
    props:[['bathtub',1],['sink',2],['toilet',1],['rug',1],['plant',1],['candle',3],['window',1]]},
  desert:{name:'desert ruin',noun:'desert ruin',words:['desert','sand','sandy','dune','dunes','oasis','pyramid','egypt','egyptian','arid','canyon','wasteland','sahara','bazaar','souk','ruin','ruins','ruined','ancient'],
    wall:S('stone',0xc2a26a,'bricks'),floor:S('sand',0xd9bd82),ceiling:S('plaster',0xe9c88b),light:'day',h:5,
    props:[['cactus',6],['pillar',4],['slab',3],['boulder',3],['market-stall',1],['crate-pile',2],['statue',1],['market-well',1]]},
  temple:{name:'temple',noun:'temple',words:['temple','shrine','sanctuary','church','chapel','cathedral','monastery','sacred','holy','altar','divine','mystic','mystical','magic','magical','wizard','sorcerer','arcane','tower','enchanted','fairy','fantasy'],
    wall:S('stone',0xb8b2a4,'bricks'),floor:S('stone',0x8e887a,'tiles'),ceiling:S('stone',0x6f6a5e,'bricks'),light:'moon',h:6,
    props:[['pillar',6],['candelabra',4],['statue',2],['crystal',3],['fountain',1],['banner',3],['brazier',2]]},
  bedroom:{name:'bedroom',noun:'bedroom',words:['bedroom','nursery','dorm','dormitory','attic','loft','apartment','sleeping','bunkroom','playroom'],
    wall:S('plaster',0xc9b8d6),floor:S('wood',0x8c6b4a,'planks'),ceiling:S('plaster',0xe8e2ea),light:'warm',h:2.7,
    props:[['bed',1],['desk',1],['chair',1],['rug',1],['plant',2],['bookshelf',2],['lamppost',1],['window',2]]},
  workshop:{name:'workshop',noun:'workshop',words:['workshop','garage','factory','warehouse','shop','studio','atelier','mill','barn','shed','industrial','storeroom','pantry','kitchen','tavern','inn','pub','bar'],
    wall:S('wood',0x7a5a3c,'planks'),floor:S('stone',0x58504a,'tiles'),ceiling:S('wood',0x4a3524,'planks'),light:'warm',h:3.6,
    props:[['desk',3],['barrel',4],['crate-pile',3],['anvil',1],['chest',1],['table',2],['brass-lamp',2],['chair',2]]},
};
const THEME_OF=(()=>{const m=new Map();for(const [id,t] of Object.entries(THEMES))for(const w of t.words)if(!m.has(w))m.set(w,[]),m.get(w).push(id);else m.get(w).push(id);return m})();
export const DEFAULT_THEME='dungeon';
const WEAK=new Set(['cozy','cosy','house','home','homey','living','room','grand','hall','station','bridge','study','park','camp','hot','cold','wild','nature','stone','log','sand','bar','shop','light','high','long','old','party','dance','bath','tile','ancient','magic','magical','tower','fantasy','king','queen','court','noble','den','keep','cell','lab','bunker']);

// ---- light moods: key light color/intensity, ambient, and whether the world has a sky or fog
export const MOODS={
  candle:{color:0xffb066,intensity:1.0,ambient:0.8,ambientColor:0x7a5a42,flicker:true,bloom:0.4},
  torch:{color:0xffa050,intensity:1.0,ambient:0.5,ambientColor:0x57443a,flicker:true,bloom:0.4},
  fire:{color:0xff6a28,intensity:1.2,ambient:0.5,ambientColor:0x5c2a1c,flicker:true,bloom:0.6},
  dim:{color:0x9fb0d8,intensity:0.7,ambient:0.55,ambientColor:0x40465a,bloom:0.5,fog:{color:0x15151c,density:0.045}},
  moon:{color:0x9bb4ff,intensity:0.95,ambient:0.65,ambientColor:0x3c4670,bloom:0.5,fog:{color:0x0d1020,density:0.025}},
  cold:{color:0xa8e4ff,intensity:1.0,ambient:0.85,ambientColor:0x6a8aa2,bloom:0.55,fog:{color:0x9cc4d8,density:0.02}},
  day:{color:0xfff0cc,intensity:1.2,ambient:1.1,ambientColor:0x9fb6c8,bloom:0.2,sky:0x9fd0f0,fog:{color:0xaed4ec,density:0.012}},
  bright:{color:0xffffff,intensity:1.3,ambient:1.2,ambientColor:0xb8c0c8,bloom:0.15},
  warm:{color:0xffd9a0,intensity:1.0,ambient:0.9,ambientColor:0x7a6656,bloom:0.25},
  sterile:{color:0xdfeaff,intensity:1.1,ambient:0.95,ambientColor:0x5c6c84,bloom:0.45},
  neon:{color:0xff3fd0,intensity:0.9,ambient:0.55,ambientColor:0x2a1650,bloom:0.55,accent:0x30e0ff},
  dark:{color:0x7080a8,intensity:0.55,ambient:0.4,ambientColor:0x22263a,bloom:0.4,fog:{color:0x050509,density:0.06}},
};
// words that override the theme's mood
export const MOOD_WORDS={
  candle:['candle','candles','candlelit','candlelight','intimate','romantic'],dark:['dark','gloomy','dim','murky','shadowy','shadows','dusk','night','nighttime','pitch','black','ominous','eerie','scary'],
  bright:['bright','sunny','sunlit','airy','luminous','daylight','light','radiant','cheerful','sunshine'],moon:['moon','moonlit','moonlight','moonlit','starry','stars','midnight','twilight'],
  neon:['neon','glowing','rave','vaporwave','synthwave'],fire:['fiery','blazing','infernal','lava'],cold:['cold','icy','frosty','chilly'],warm:['warm','amber','sunset'],torch:['torchlit','torches'],
};
// colors: a word tints the walls (and nudges the light) when it names one
export const COLORS={red:0xa33a32,crimson:0x8a1f2e,scarlet:0xc2332a,orange:0xd2762f,yellow:0xd4b43a,gold:0xc9a13f,golden:0xc9a13f,green:0x3f8a4a,emerald:0x1f8a5a,teal:0x2a8a88,cyan:0x30b8c8,blue:0x3a62b8,navy:0x1e2f66,
  purple:0x6a3fa8,violet:0x7a45b8,pink:0xd86aa8,magenta:0xc02a8a,white:0xe6e4dc,black:0x1c1b1f,gray:0x77767a,grey:0x77767a,silver:0xaeb4bd,brown:0x6a4326,beige:0xcdb78f,cream:0xe9dcb8,lavender:0xa896d0,turquoise:0x35b8a8,rose:0xc9707f,mint:0x8fd6b0};

// ---- size, shape, count words
const SIZE_WORDS={tiny:[4.4,4.4],small:[6,6],little:[6,6],cramped:[5,5],cozy:[6.5,6.5],cosy:[6.5,6.5],snug:[6,6],medium:[9,9],large:[14,14],big:[14,14],spacious:[15,15],wide:[16,12],vast:[20,20],huge:[22,22],enormous:[24,24],giant:[24,24],massive:[22,22],gigantic:[26,26],grand:[16,16]};
const TALL_WORDS=['tall','towering','high','lofty','cathedral','soaring','vaulted','skyscraping'];
const LOW_WORDS=['low','cramped','squat','snug'];
const HALL_WORDS=['hall','hallway','corridor','long','tunnel','passage','passageway','gallery','aisle','runway','avenue','promenade','colonnade'];
const ROUND_WORDS=['round','circular','rotunda','dome','domed','circle','oval','cylindrical','amphitheater','arena','roundish','ring'];
const NUM_WORDS={a:1,an:1,one:1,single:1,two:2,pair:2,couple:2,three:3,four:4,five:5,six:6,seven:7,eight:8,nine:9,ten:10,twelve:12,dozen:12,fifteen:15,twenty:20};
const MANY_WORDS={lots:10,loads:10,plenty:9,many:8,numerous:8,tons:12,masses:12,heaps:10,bunch:6,several:5,some:4,few:3,handful:4,couple:2,crowded:10,packed:10,full:8,filled:8,cluttered:10,lined:7};
const NEG_WORDS=new Set(['no','without','not','none','minus','except']);
const FILLER=new Set(['a','an','the','of','with','and','in','on','at','to','for','full','some','lots','plenty','many','filled','lined','by','near','around','from','that','has','have','is','it','its','my','me','i','room','please','build','make','create','want','need','like','would','can','you','give','into','place','area','space','just','very','really','pretty','quite','too','looks','look','feel','feels','style','styled','themed','where','there','are','be','something','kind','sort','type','add','also','plus','but','or','large','small','big','huge','tiny','little']);

const stem=w=>{
  if(w.length>4&&w.endsWith('ies'))return w.slice(0,-3)+'y';
  if(w.length>4&&/(ches|shes|sses|xes)$/.test(w))return w.slice(0,-2);
  if(w.length>3&&w.endsWith('s')&&!w.endsWith('ss'))return w.slice(0,-1);
  return w;
};
export function tokenize(text){
  return String(text??'').toLowerCase().replace(/['’]s\b/g,'').replace(/[^a-z0-9\- ]+/g,' ').split(/\s+/).filter(Boolean).slice(0,60);
}
const has=(list,t,st)=>list.includes(t)||list.includes(st);

// the planner: deterministic for a given text and seed
export function planRoom(text,{seed}={}){
  const raw=String(text??'').replace(/\s+/g,' ').trim().slice(0,MAX_TEXT);
  const toks=tokenize(raw),stems=toks.map(stem);
  const seedNum=Number.isInteger(seed)?seed>>>0:hashStr(raw.toLowerCase()||'room');
  const rng=mulberry32(seedNum^hashStr(raw.toLowerCase()));
  const understood=[];

  // theme: the first theme word wins, ties go to the word that came first; none -> the default (a plain stone room)
  const votes={};let first={};
  toks.forEach((t,i)=>{const w=THEME_OF.has(t)?t:stems[i],ids=THEME_OF.get(w);if(!ids)return;
    for(const id of ids){
      const at=THEMES[id].words.indexOf(w),weight=WEAK.has(w)?0.4:at<3?2:1;   // the first words of a theme's list name it; filler words like 'cozy' barely count
      votes[id]=(votes[id]||0)+weight;if(first[id]===undefined)first[id]=i}});
  let theme=null;
  for(const id of Object.keys(votes))if(theme===null||votes[id]>votes[theme]||votes[id]===votes[theme]&&first[id]<first[theme])theme=id;
  const known=theme!==null;
  if(!known)theme=DEFAULT_THEME;
  const T=THEMES[theme];
  if(known)understood.push(T.name);

  // size and shape
  let w=9,d=9,h=T.h;
  let sizeWord='';
  for(let i=0;i<toks.length;i++){const s=SIZE_WORDS[toks[i]];if(s&&!(toks[i]==='grand'&&THEME_OF.get('grand')&&false)){[w,d]=s;sizeWord=toks[i];break}}
  if(theme==='castle'&&!sizeWord){w=d=15}
  if(theme==='cave'&&!sizeWord){w=d=12}
  if(theme==='bathroom'&&!sizeWord){w=d=6}
  if(theme==='bedroom'&&!sizeWord){w=d=7}
  if(theme==='cabin'&&!sizeWord){w=d=8}
  if(sizeWord)understood.push(sizeWord);
  let shape='box';
  if(toks.some((t,i)=>has(ROUND_WORDS,t,stems[i]))){shape='round';understood.push('round')}
  else if(toks.some((t,i)=>has(HALL_WORDS,t,stems[i])&&!(THEME_OF.get(t)&&t==='hall'&&theme==='castle'&&!toks.some(x=>['long','corridor','hallway','tunnel','passage','gallery'].includes(x))))){
    shape='hall';w=Math.min(w,7);d=Math.max(22,w*3.4);understood.push('long');
  }
  if(toks.some((t,i)=>has(TALL_WORDS,t,stems[i]))){h=Math.max(h,7);understood.push('tall')}
  else if(toks.some((t,i)=>LOW_WORDS.includes(t)&&sizeWord!==t)){h=Math.min(h,2.4)}
  if(shape==='round'){d=w=Math.max(w,d)}
  w=Math.round(w*10)/10;d=Math.round(d*10)/10;

  // mood and colors
  let moodId=T.light;
  for(const [id,ws] of Object.entries(MOOD_WORDS)){
    if(toks.some((t,i)=>has(ws,t,stems[i]))&&(id!==T.light)){
      // 'cozy' only brightens a theme that was not already lit warmly; a literal 'dark' always wins
      moodId=id;if(id==='dark')break;
    }
  }
  if(moodId==='bright'&&toks.includes('light')&&!toks.some(t=>['bright','sunny','daylight','airy'].includes(t)))moodId=T.light;
  const mood={...MOODS[moodId]};
  if(moodId!==T.light&&(moodId!=='candle'||!toks.includes('candle')&&!toks.includes('candles')))understood.push(moodId==='moon'?'moonlight':moodId);
  let tint=null,tintName='';
  for(let i=0;i<toks.length;i++){const c=COLORS[toks[i]];if(c!==undefined){tint=c;tintName=toks[i];break}}
  const surfaces={wall:{...T.wall},floor:{...T.floor},ceiling:{...T.ceiling}};
  if(tint!==null){surfaces.wall.color=tint;surfaces.ceiling.color=darken(tint,0.7);understood.push(tintName);
    if(moodId==='neon'||toks.includes('neon')){mood.color=tint;}}
  if(moodId==='dark'){for(const k of ['wall','floor','ceiling'])surfaces[k].color=darken(surfaces[k].color,0.7)}
  if(moodId==='bright'&&!['day','bright'].includes(T.light)){for(const k of ['wall','ceiling'])surfaces[k].color=lighten(surfaces[k].color,0.25)}

  // props: every prop word, with a number or a "lots of" before it, and a "no/without" that removes it
  const asked=new Map();                           // id -> count
  const banned=new Set();
  for(let i=0;i<toks.length;i++){
    let id=PROP_OF.get(toks[i])||PROP_OF.get(stems[i]);
    if(!id)continue;
    if(id==='oak'&&['forest','ice','cave'].includes(theme)&&(stems[i]==='tree'||stems[i]==='wood'||stems[i]==='woodland'))id='fir';
    const prev=toks[i-1],prev2=toks[i-2];
    if(NEG_WORDS.has(prev)||NEG_WORDS.has(prev2)&&!NUM_WORDS[prev]&&FILLER.has(prev)){for(const b of FAMILY[id]||[id])banned.add(b);continue}
    let n=0;
    if(/^\d+$/.test(prev||''))n=+prev;
    else if(NUM_WORDS[prev]!==undefined)n=NUM_WORDS[prev];
    else if(prev&&MANY_WORDS[prev])n=MANY_WORDS[prev];
    else if(prev2&&MANY_WORDS[prev2]&&(prev==='of'||prev==='the'))n=MANY_WORDS[prev2];
    else if(prev2&&NUM_WORDS[prev2]&&NUM_WORDS[prev2]>1&&!NEG_WORDS.has(prev))n=NUM_WORDS[prev2];
    const plural=toks[i]!==stems[i]&&PROP_OF.get(toks[i])===undefined?false:(toks[i].endsWith('s')&&toks[i]!=='moss'&&!toks[i].endsWith('ss'));
    if(!n)n=plural?4:(T.props.find(p=>p[0]===id)?.[1]||2);
    n=Math.max(1,Math.min(MAX_PER_KIND,n));
    asked.set(id,Math.max(asked.get(id)||0,n));
  }
  let props=[];
  if(asked.size){
    for(const [id,n] of asked)props.push({id,count:n});
    // a theme's own signature stays: the first two default props that are not banned join a short request, so 'candles' alone is still a room
    if(asked.size<3)for(const [id,n] of T.props){if(props.length>=asked.size+2)break;if(!asked.has(id)&&!banned.has(id))props.push({id,count:n})}
  }else{
    for(const [id,n] of T.props)if(!banned.has(id))props.push({id,count:n});
  }
  props=props.filter(p=>!banned.has(p.id)||asked.has(p.id)).map(p=>({id:p.id,count:p.count,place:PROPS[p.id].place}));
  // scale counts with floor area (a huge room holds more), then cap the total
  const area=shape==='round'?Math.PI*w*w/4:w*d,k=Math.max(0.5,Math.min(2.2,Math.sqrt(area/81)));
  for(const p of props)if(!asked.has(p.id)||asked.get(p.id)<3)p.count=Math.max(1,Math.round(p.count*k));
  let total=props.reduce((a,p)=>a+p.count,0);
  while(total>MAX_PROPS){const big=props.reduce((a,p)=>p.count>a.count?p:a);big.count--;total--}
  for(const p of props)if(asked.has(p.id)&&!understood.includes(p.id))understood.push(p.id);

  const title=makeTitle(T,sizeWord,moodId,shape,tintName,toks,known);
  const spec={seed:seedNum,text:raw,theme,known,title,shape,size:{w,d,h},surfaces,
    light:{mood:moodId,...mood,tint:tint!==null?tint:null},props,understood};
  spec.reply=makeReply(spec,asked,rng);
  return spec;
}

function darken(c,k){return ((c>>16&255)*k<<16)|((c>>8&255)*k<<8)|(c&255)*k}
function lighten(c,k){const f=v=>Math.min(255,Math.round(v+(255-v)*k));return f(c>>16&255)<<16|f(c>>8&255)<<8|f(c&255)}

const MOOD_ADJ={candle:'candlelit',torch:'torchlit',fire:'fiery',dim:'dim',moon:'moonlit',cold:'chilly',day:'sunlit',bright:'bright',warm:'warm',sterile:'clean',neon:'neon-lit',dark:'dark'};
function makeTitle(T,sizeWord,moodId,shape,tintName,toks,known){
  const bits=[];
  if(sizeWord&&['tiny','small','little','large','big','huge','vast','enormous','giant','massive','spacious','gigantic','cozy','cosy','snug','cramped','grand'].includes(sizeWord))bits.push(sizeWord==='cosy'?'cozy':sizeWord);
  if(moodId!==T.light)bits.push(MOOD_ADJ[moodId]);
  else if(toks.some(t=>t==='cozy'||t==='cosy')&&!bits.length)bits.push('cozy');
  if(tintName)bits.push(tintName);
  if(shape==='round'&&known)bits.push('round');
  const text=[...new Set(bits)].slice(0,2).join(' ');
  const noun=known?T.noun:shape==='hall'?'long stone hall':shape==='round'?'round stone room':'stone room';
  return (text?text+' ':'')+noun;
}
const article=s=>/^[aeiou]/.test(s)?'an':'a';
// id -> 'singular|plural' (a count of one reads as 'a bed', more as 'beds')
const PROP_LABEL={bookshelf:'a bookshelf|bookshelves',table:'a table|tables',chair:'a chair|chairs',desk:'a desk|desks',candle:'a candle|candles',candelabra:'a candelabra|candelabras',torch:'a torch|torches',pillar:'a pillar|pillars',crystal:'a crystal|crystals',bed:'a bed|beds',bathtub:'a bathtub|bathtubs',lamppost:'a lamp|lamps',plant:'a plant|plants',rug:'a rug|rugs',barrel:'a barrel|barrels',chest:'a chest|chests',statue:'a statue|statues',fountain:'a fountain|fountains',anvil:'an anvil|anvils',brazier:'a brazier|braziers',couch:'a couch|couches',bench:'a bench|benches',throne:'a throne|thrones',mushroom:'a mushroom|mushrooms',stalagmite:'a stalagmite|stalagmites',console:'a console|consoles',banner:'a banner|banners',chandelier:'a chandelier|chandeliers',sink:'a sink|sinks',toilet:'a toilet|toilets',cactus:'a cactus|cacti',window:'a window|windows',tank:'a tank|tanks',hologram:'a hologram|holograms',fir:'a pine tree|pine trees',oak:'an oak tree|oak trees',snag:'a dead tree|dead trees',shrub:'a bush|bushes',mossrock:'a mossy rock|mossy rocks',boulder:'a boulder|boulders',slab:'a stone slab|stone slabs',bigrock:'a rock outcrop|rock outcrops',grass:'grass|grass',reed:'reeds|reeds',tulip:'a tulip|tulips',daisy:'a flower|flowers',goose:'a goose|geese',fox:'a fox|foxes',bunny:'a rabbit|rabbits',bee:'a bee|bees',frog:'a frog|frogs',squirrel:'a squirrel|squirrels',moose:'a moose|moose',fish:'a fish|fish','crate-pile':'crates|crates','brass-lamp':'an oil lamp|oil lamps','market-well':'a well|wells','market-stall':'a market stall|market stalls'};
export const propLabel=(id,n=2)=>{const l=PROP_LABEL[id];return l?l.split('|')[n===1?0:1]:id};
function makeReply(spec,asked,rng){
  const names=[...asked].slice(0,3).map(([id,n])=>propLabel(id,n));
  const withText=names.length?' with '+(names.length>1?names.slice(0,-1).join(', ')+' and '+names.at(-1):names[0]):'';
  if(!spec.known&&!asked.size&&!spec.understood.length){
    return 'I did not recognize much of that, so I am building a plain '+spec.title+'. It will be ready shortly.';
  }
  const openers=['Building','Starting on','Working on'];
  const ends=['It will be ready shortly.','Give me a moment.','I will let you know when it is ready.'];
  return openers[Math.floor(rng()*openers.length)]+' '+article(spec.title)+' '+spec.title+withText+'. '+ends[Math.floor(rng()*ends.length)];
}

// short lines the door speaks; kept here so the wording is in one place
export const LINES={
  greet:'Hello. Describe a room and I will build it.',
  busy:'I am still building your room. Please wait until it is ready.',
  empty:'Tell me what kind of room you would like.',
  ready:'Your room is ready. Walk in whenever you like.',
  replaced:'Starting over. The old room is gone.',
  multiplayer:"Shared rooms aren't ready yet. Try it solo.",
};

// a progress plan: phase names in order, with how much of the time each takes (sums to 1). The builder runs one phase per step.
export function phasePlan(spec){
  const phases=[['Laying the floor',0.12],['Raising the walls',0.16],['Closing the ceiling',0.08],['Hanging the lights',0.12]];
  const n=spec.props.reduce((a,p)=>a+p.count,0);
  const left=1-phases.reduce((a,p)=>a+p[1],0)-0.06;
  const names=spec.props.map(p=>[propLabel(p.id,2).replace(/^an? /,''),Math.max(1,p.count)]);
  const sum=names.reduce((a,p)=>a+p[1],0)||1;
  for(const [name,c] of names)phases.push(['Adding '+name,left*c/sum]);
  if(!names.length)phases[phases.length-1][1]+=left;
  phases.push(['Final touches',0.06]);
  return phases;
}
export const buildSeconds=spec=>Math.min(12,8.5+spec.props.length*0.5);
