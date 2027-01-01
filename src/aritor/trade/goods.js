// What Aritor buys and sells, as data (docs/aritor-trade.md). Pure.
// name: what is lettered on a slate (22 characters at most). base: setil for one trade measure (a loaf or a mug is one setil, a day's wage 8).
// trades: the stores and stalls that carry it. tags: where it comes from and what kind it is (events move goods by id or tag).
// say: what a townsperson calls a lot of it, where the lettered name will not do in a sentence.
// days: how many days' worth the city keeps (slow goods answer slowly, and one measure is a bigger share of them). elastic: how hard the price
// follows the stock. spoil: days it keeps in a pack. season: {winter,summer} supply and demand multipliers at mid-season.
// from: {region:share} of what arrives (regions.js; shares sum to 1; 'city' is the city's own part), none when it is all made in Aritor.
// needs: {good:share} it is made from: when the city is short of one, the makers turn out less. Never in a circle.
// (The place words among the tags are what DISTRICT prices by; where supply comes from is `from`.)

const PROPER=/^(Ordus|Nandooran|Trostium|Tomatite)\b/;
const spoken=name=>{const n=name.split(', ')[0];return PROPER.test(n)?n:n[0].toLowerCase()+n.slice(1)};
const G=(name,base,trades,tags,days,elastic,more)=>({name,say:spoken(name),unit:name.includes(', ')?name.split(', ')[1]:'one',base,trades:trades.split(' '),tags:tags.split(' '),days,elastic,...more});
const summerCrop={summer:{supply:1.25},winter:{supply:0.78}};
const winterWarm={winter:{demand:1.25},summer:{demand:0.82}};
const winterLight={winter:{demand:1.22},summer:{demand:0.85}};

export const GOODS={
  bread:G('Loaves, six',6,'baker food','attaria food fresh',2,.3,{needs:{wheat:.7},spoil:3,say:'bread'}),
  wheat:G('Wheat, sack',12,'baker','attaria food',12,0.5,{from:{attaria:.7,kosha:.3},season:{summer:{supply:1.2},winter:{supply:0.82}}}),
  chedam:G('Chedam grain, sack',11,'baker','spadilla food',12,0.5,{from:{spadilla:.6,attaria:.4},season:{summer:{supply:1.18},winter:{supply:0.84}}}),
  skideram_pie:G('Skideram pies, four',10,'baker food','attaria food fresh',2,0.45,{needs:{ski:.3,deram:.3},spoil:3,season:summerCrop}),
  padorak_cake:G('Padorak cakes, tray',9,'baker','maradell food fresh',3,0.55,{needs:{padorak_nuts:.4},spoil:5}),
  tapas:G('Tapas pudding, crock',8,'veg food','attaria food fresh',3,0.5,{from:{kosha:.7,lake:.3},spoil:4,season:{winter:{demand:1.15},summer:{demand:0.9}}}),

  bruskav:G('Bruskav beef, joint',18,'butcher','attaria spadilla food fresh',4,0.55,{from:{spadilla:.6,attaria:.4},spoil:4,season:{winter:{supply:0.85},summer:{supply:1.08}}}),
  codov:G('Codov steaks, four',34,'butcher','reshav food fresh luxury',5,0.6,{from:{reshav:1},spoil:4,say:'codov steaks'}),
  skotter_milk:G('Skotter milk, jug',14,'butcher apothecary','spadilla food drink fresh',3,0.55,{from:{attaria:.7,spadilla:.3},spoil:4}),
  cheese:G('Cream cheese, crock',12,'butcher food','maja food fresh',8,0.55,{from:{maja:1},spoil:8}),
  hides:G('Bruskav hides, three',36,'butcher','attaria spadilla leather',15,0.6,{from:{spadilla:.4,plains:.4,attaria:.2},say:'bruskav hides'}),

  gobum:G('Gobum fruit, basket',9,'veg','orchard food fresh',3,0.55,{from:{kosha:1},spoil:5,season:{summer:{supply:1.35},winter:{supply:0.68}},say:'gobum fruit'}),
  ordus:G('Ordus fruit, basket',7,'veg','isles food fresh',2,0.5,{from:{lake:1},spoil:3,season:summerCrop,say:'ordus fruit'}),
  ski:G('Ski fruit, basket',8,'veg','attaria food fresh',4,0.55,{from:{attaria:.6,kosha:.4},spoil:5,season:{summer:{supply:1.3},winter:{supply:0.74}}}),
  deram:G('Deram fruit, basket',8,'veg','attaria food fresh',4,0.55,{from:{attaria:.6,kosha:.4},spoil:5,season:{winter:{supply:1.24},summer:{supply:0.8}}}),
  padorak_nuts:G('Padorak nuts, sack',22,'veg','maradell food',20,0.75,{from:{maradell:1}}),

  wine:G('Gobum wine, cask',56,'wine','orchard drink',30,0.6,{needs:{gobum:.3},season:{winter:{demand:1.12}},say:'gobum wine'}),
  beer:G('Chedam beer, cask',22,'wine','spadilla drink',10,0.5,{needs:{chedam:.5},season:{summer:{demand:1.2},winter:{demand:0.88}}}),
  cider:G('Padorak cider, cask',28,'wine','maradell drink',18,0.55,{from:{maradell:1},season:{summer:{demand:1.18},winter:{demand:0.9}}}),

  jecooth:G('Jecooth, four fish',10,'fish','lake food fresh',2,0.55,{from:{lake:1},spoil:2,season:{summer:{supply:1.22},winter:{supply:0.8}}}),
  smoked_jecooth:G('Smoked jecooth, box',20,'fish','lake food',15,0.5,{needs:{jecooth:.4},season:{winter:{demand:1.15},summer:{demand:0.92}}}),
  stew:G('Jecooth stew, pot',7,'fish food','lake food fresh',2,0.45,{needs:{jecooth:.4},spoil:2,season:winterWarm}),

  shoagt_wool:G('Shoagt wool, bale',44,'cloth','maja cloth',25,0.6,{from:{maja:1},season:{winter:{demand:1.2},summer:{supply:1.15,demand:0.88}}}),
  shoda_wool:G('Shoda wool, bale',36,'cloth','spadilla cloth',25,0.6,{from:{plains:1},season:{winter:{demand:1.18},summer:{supply:1.12,demand:0.9}}}),
  silk:G('Nandooran silk, bolt',136,'cloth','nandoora cloth luxury',30,0.7,{from:{nandoora:1}}),
  coat:G('Wool coat',32,'cloth secondhand general','maja cloth',20,0.55,{needs:{shoagt_wool:.4,shoda_wool:.2},season:winterWarm,say:'wool coats'}),

  lantern:G('Faddras lantern',38,'lanterns secondhand','reshav light',18,0.6,{needs:{faddras:.3,copper:.1},season:winterLight,say:'faddras lanterns'}),
  lamp_oil:G('Lamp oil, jar',10,'lanterns general','lake light',8,0.55,{needs:{jecooth:.4},season:winterLight}),
  candles:G('Candles, two dozen',7,'lanterns general','attaria light',10,0.5,{needs:{bruskav:.3},season:winterLight}),
  faddras:G('Faddras, ingot',96,'lanterns smith','reshav metal light',28,0.7,{from:{reshav:.7,nefar:.3},season:{winter:{demand:1.15},summer:{demand:0.9}}}),

  book:G('Bound book',24,'books secondhand','college paper',30,0.55,{needs:{paper:.35,hides:.1},say:'bound books'}),
  flipper:G('Flipper books, three',9,'books secondhand','college paper',20,0.5,{needs:{paper:.4}}),
  paper:G('Nandooran paper, ream',26,'books','nandoora paper',25,0.6,{from:{nandoora:1}}),

  froughter_leaf:G('Froughter leaves, bag',10,'apothecary','attaria medicine',8,0.6,{from:{woods:.5,attaria:.5},season:{summer:{supply:1.2},winter:{supply:0.8}}}),
  tincture:G('Fever tincture, vial',20,'apothecary','medicine',15,0.6,{from:{springs:.6,city:.4},needs:{froughter_leaf:.2},season:{winter:{demand:1.2},summer:{demand:0.9}}}),
  salve:G('Wound salve, pot',16,'apothecary general','medicine',15,0.6,{from:{springs:.6,city:.4}}),
  tea:G('Nandooran tea, chest',60,'apothecary','nandoora drink luxury',30,0.65,{from:{nandoora:1},season:winterWarm}),

  gaton:G('Gaton flowers, armful',6,'flowers','isles flowers fresh',2,0.55,{from:{lake:1},spoil:3,season:{summer:{supply:1.3},winter:{supply:0.7}}}),
  garland:G('Feast garlands, three',9,'flowers','attaria flowers fresh luxury',3,0.55,{needs:{gaton:.2},spoil:3,season:{summer:{supply:1.18},winter:{supply:0.82}},say:'feast garlands'}),
  potted:G('Potted sapling',18,'flowers','woods flowers',20,0.55,{from:{woods:.5,kosha:.5},season:{summer:{demand:1.2},winter:{demand:0.8}},say:'potted saplings'}),

  frolt:G('Frolt beads, string',84,'jewels','nefar luxury',30,0.65,{from:{nefar:1}}),
  wiver:G('Wiver brooch',168,'jewels','reshav luxury',30,0.6,{from:{reshav:1},say:'wiver brooches'}),
  gadinium:G('Gadinium ring',420,'jewels','kosh luxury gadinium',30,0.65,{from:{kosha:1},say:'gadinium rings'}),
  amber_glass:G('Glass gems, pouch',40,'jewels','nandoora luxury',25,0.6,{from:{nandoora:1}}),

  sword:G('Short sword',136,'armor arms','arms metal',28,0.55,{needs:{iron:.4},say:'short swords'}),
  spearheads:G('Spearheads, five',52,'arms','arms metal',20,0.6,{needs:{iron:.4,timber:.1}}),
  mail:G('Tomatite mail shirt',320,'armor','arms metal',30,0.55,{from:{braskil:.5,city:.5},needs:{iron:.2},say:'Tomatite mail'}),
  jerkin:G('Leather jerkin',42,'armor arms secondhand','arms leather',20,0.55,{needs:{hides:.4},say:'leather jerkins'}),
  scales:G('Codov scales, bundle',68,'armor','reshav arms leather',25,0.65,{from:{reshav:1}}),

  iron:G('Iron, ten bars',26,'smith','reshav metal',20,0.6,{from:{reshav:.6,braskil:.4}}),
  copper:G('Copper, ten bars',34,'smith','reshav metal',20,0.6,{from:{reshav:.7,braskil:.3}}),
  firesteel:G('Firesteel bar',76,'smith','metal',28,0.8,{from:{braskil:.5,city:.5},needs:{faddras:.3}}),
  hammer:G('Trostium hammer',150,'tools','metal tool',30,0.55,{from:{north:.6,city:.4},needs:{iron:.2},say:'Trostium hammers'}),
  tools:G('Hand tools, roll',30,'tools secondhand general','metal tool',20,0.5,{needs:{iron:.4,timber:.1}}),
  nails:G('Nails, keg',16,'tools smith','metal tool',15,0.55,{needs:{iron:.5},say:'nails'}),

  rope:G('Rope, coil',14,'rope tools','lake tool',12,0.55,{from:{kosha:.5,plains:.5},season:{summer:{demand:1.18},winter:{demand:0.86}}}),
  sailcloth:G('Sailcloth, bolt',34,'rope','cloth lake',20,0.55,{needs:{shoda_wool:.2},season:{summer:{demand:1.2},winter:{demand:0.85}}}),
  timber:G('Timber, one load',28,'rope','woods timber',15,0.6,{from:{woods:.8,maja:.2},season:{summer:{supply:1.18},winter:{supply:0.8}},say:'timber'}),
  pitch:G('Pitch, tub',13,'rope','woods timber',20,0.5,{from:{woods:.6,maja:.4}}),

  pots:G('Clay pots, set',8,'potter','clay',15,0.62,{from:{kosha:1}}),
  jars:G('Storage jars, pair',11,'potter general','clay',15,0.45,{from:{kosha:1},season:{summer:{demand:1.2},winter:{demand:0.85}}}),
  bowls:G('Glazed bowls, set',19,'potter','clay',20,0.65,{from:{braskil:.5,kosha:.5}}),

  // what a crafter works with that nobody else asks for by the measure (../craft/). At the end, so that every other good keeps its own run of luck
  tonac:G('Tonac, bar',38,'smith','metal',22,0.65,{from:{braskil:.6,maja:.4}}),
  trostium:G('Trostium, bar',46,'armor tools','metal',22,0.65,{from:{north:.8,city:.2},say:'trostium'}),
  tomatite:G('Tomatite, bar',72,'armor','metal',26,0.65,{from:{braskil:.7,maja:.3},say:'tomatite'}),
  silver:G('Silver, small bar',58,'jewels','metal luxury',22,0.85,{from:{kosha:.6,maja:.4}}),
  wiverlump:G('Wiver, lump',64,'jewels','reshav luxury',26,0.65,{from:{reshav:1}}),

  // what a hunter brings in (../street/hunt.js), and the bow they do it with. A slate holds six, so the meat goes where there is room: taverns take a joint
  venison:G('Venison, haunch',16,'butcher','woods food fresh',4,0.55,{spoil:4,season:{winter:{supply:0.8},summer:{supply:1.15}}}),
  deerskin:G('Deerskin',14,'cloth','woods leather',15,0.6),
  rabbits:G('Rabbits, brace',7,'food','food fresh',3,0.5,{spoil:4,season:{winter:{supply:0.8},summer:{supply:1.15}}}),
  goatmeat:G('Goat, joint',9,'wine','food fresh',3,0.5,{spoil:4,season:{winter:{supply:0.8},summer:{supply:1.15}},say:'goat'}),
  pork:G('Pork, joint',10,'wine','food fresh',3,0.5,{spoil:4,season:{winter:{supply:0.8},summer:{supply:1.15}}}),
  bow:G('Hunting bow',56,'arms','arms timber',25,0.55,{say:'hunting bows'}),
  roughhide:G('Rough hide',18,'rope','leather',15,0.6,{say:'rough hides',season:{winter:{demand:1.2},summer:{demand:0.86}}}),
  pelt:G('Small pelt',9,'cloth','woods leather',15,0.6,{say:'small pelts',season:{winter:{demand:1.25},summer:{demand:0.82}}}),
  tidewalkers:G('Tidewalkers, string',6,'fish','lake food fresh',2,0.6,{spoil:2,season:{summer:{supply:1.25},winter:{supply:0.72}}}),
  antlers:G('Antlers, pair',42,'tools','woods tool',30,0.6,{say:'antlers',season:{summer:{supply:1.3},winter:{supply:0.72}}}),
  dragonscale:G('Dragon scales, bundle',96,'arms','leather luxury',25,0.65,{say:'dragon scales',season:{summer:{supply:1.3},winter:{supply:0.72}}}),
  dragonhorn:G('Dragon horn',180,'apothecary','medicine luxury',30,0.6,{say:'dragon horns',season:{winter:{demand:1.25},summer:{demand:0.82}}}),
};

const own=(o,k)=>typeof k==='string'&&Object.prototype.hasOwnProperty.call(o,k);
export const isGood=id=>own(GOODS,id);
// every good after all it is made from
export const BY_NEED=(()=>{const out=[],seen=new Set(),visit=(id,path)=>{
  if(seen.has(id))return;if(path.has(id))throw new Error('goods need each other in a circle: '+id);
  path.add(id);for(const j in GOODS[id].needs)visit(j,path);path.delete(id);seen.add(id);out.push(id)};
  for(const id in GOODS)visit(id,new Set());return out})();
const byTrade=new Map();
for(const id in GOODS)for(const t of GOODS[id].trades)(byTrade.get(t)||byTrade.set(t,[]).get(t)).push(id);
export const goodsFor=trade=>(byTrade.get(trade)||[]).slice();

// cheap where it lands or is made, dear far from it; by good id or tag
export const DISTRICT={
  harbor:{lake:0.8,nandoora:0.84,nefar:0.84,maradell:0.86,woods:0.95,attaria:1.08,metal:1.08},
  shipyard:{woods:0.82,lake:0.9,cloth:1.08,food:1.06},
  smith:{metal:0.8,tool:0.86,arms:0.88,food:1.15,drink:1.14,cloth:1.08},
  arena:{arms:0.92,food:1.14,drink:1.18,medicine:1.16,leather:0.9},
  market:{cloth:0.88,light:0.92,spadilla:0.93},
  old:{food:0.96,clay:0.9,medicine:0.92},
  college:{paper:0.82,light:1.08,medicine:1.08,food:1.08},
  noble:{luxury:1.16,food:1.14,drink:1.12,flowers:1.2,paper:1.12,metal:1.1},
  villa:{flowers:0.8,isles:0.9,orchard:0.9,arms:1.14,metal:1.14,luxury:1.1},
  south:{attaria:0.84,spadilla:0.86,maja:0.9,flowers:0.9,lake:1.15,nandoora:1.14},
  common:{clay:0.92,isles:0.94,orchard:0.94,luxury:0.95},
  slum:{luxury:0.82,food:1.05,arms:1.12,leather:0.92,paper:0.9,cloth:0.9},
  village:{lake:0.76,attaria:0.94,light:1.08,metal:1.12,clay:1.08,medicine:1.1,cloth:1.08,woods:1.06},   // (Setil's, by the southwest cove: fish off the boat, all else by the road)
  gate:{reshav:0.82,attaria:0.9,maja:0.86,lake:1.18,isles:1.12,orchard:1.12,nandoora:1.1},
};
export function districtFactor(id,district){
  if(!own(GOODS,id)||!own(DISTRICT,district))return 1;
  const D=DISTRICT[district];let f=own(D,id)?D[id]:1;
  for(const t of GOODS[id].tags)if(own(D,t))f*=D[t];
  return Math.max(0.76,Math.min(1.32,f));
}
