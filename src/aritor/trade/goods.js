// What Aritor buys and sells, as data (docs/aritor-trade.md). Pure.
// name: what is lettered on a slate (22 characters at most). base: setil for one trade measure (a loaf or a mug is one setil, a day's wage 8).
// trades: the stores and stalls that carry it. tags: where it comes from and what kind it is (events move goods by id or tag).
// say: what a townsperson calls a lot of it, where the lettered name will not do in a sentence.
// days: how many days' worth the city keeps (slow goods answer slowly, and one measure is a bigger share of them). elastic: how hard the price
// follows the stock. spoil: days it keeps in a pack. season: {winter,summer} supply and demand multipliers at mid-season.

const PROPER=/^(Ordus|Nandooran|Trostium|Tomatite)\b/;
const spoken=name=>{const n=name.split(', ')[0];return PROPER.test(n)?n:n[0].toLowerCase()+n.slice(1)};
const G=(name,base,trades,tags,days,elastic,more)=>({name,say:spoken(name),unit:name.includes(', ')?name.split(', ')[1]:'one',base,trades:trades.split(' '),tags:tags.split(' '),days,elastic,...more});
const summerCrop={summer:{supply:1.25},winter:{supply:0.78}};
const winterWarm={winter:{demand:1.25},summer:{demand:0.82}};
const winterLight={winter:{demand:1.22},summer:{demand:0.85}};

export const GOODS={
  bread:G('Loaves, six',6,'baker food','attaria food fresh',2,0.65,{spoil:3,say:'bread'}),
  wheat:G('Wheat, sack',12,'baker','attaria food',12,0.5,{season:{summer:{supply:1.2},winter:{supply:0.82}}}),
  chedam:G('Chedam grain, sack',11,'baker','spadilla food',12,0.5,{season:{summer:{supply:1.18},winter:{supply:0.84}}}),
  skideram_pie:G('Skideram pies, four',10,'baker food','attaria food fresh',2,0.45,{spoil:3,season:summerCrop}),
  padorak_cake:G('Padorak cakes, tray',9,'baker','maradell food fresh',3,0.55,{spoil:5}),
  tapas:G('Tapas pudding, crock',8,'veg food','attaria food fresh',3,0.5,{spoil:4,season:{winter:{demand:1.15},summer:{demand:0.9}}}),

  bruskav:G('Bruskav beef, joint',18,'butcher','attaria spadilla food fresh',4,0.55,{spoil:4,season:{winter:{supply:0.85},summer:{supply:1.08}}}),
  codov:G('Codov steaks, four',34,'butcher','reshav food fresh luxury',5,0.6,{spoil:4,say:'codov steaks'}),
  skotter_milk:G('Skotter milk, jug',14,'butcher apothecary','spadilla food drink fresh',3,0.55,{spoil:4}),
  cheese:G('Cream cheese, crock',12,'butcher food','maja food fresh',8,0.55,{spoil:8}),
  hides:G('Bruskav hides, three',36,'butcher','attaria spadilla leather',15,0.6,{say:'bruskav hides'}),

  gobum:G('Gobum fruit, basket',9,'veg','orchard food fresh',3,0.55,{spoil:5,season:{summer:{supply:1.35},winter:{supply:0.68}},say:'gobum fruit'}),
  ordus:G('Ordus fruit, basket',7,'veg','isles food fresh',2,0.5,{spoil:3,season:summerCrop,say:'ordus fruit'}),
  ski:G('Ski fruit, basket',8,'veg','attaria food fresh',4,0.55,{spoil:5,season:{summer:{supply:1.3},winter:{supply:0.74}}}),
  deram:G('Deram fruit, basket',8,'veg','attaria food fresh',4,0.55,{spoil:5,season:{winter:{supply:1.24},summer:{supply:0.8}}}),
  padorak_nuts:G('Padorak nuts, sack',22,'veg','maradell food',20,0.75),

  wine:G('Gobum wine, cask',56,'wine','orchard drink',30,0.6,{season:{winter:{demand:1.12}},say:'gobum wine'}),
  beer:G('Chedam beer, cask',22,'wine','spadilla drink',10,0.5,{season:{summer:{demand:1.2},winter:{demand:0.88}}}),
  cider:G('Padorak cider, cask',28,'wine','maradell drink',18,0.55,{season:{summer:{demand:1.18},winter:{demand:0.9}}}),

  jecooth:G('Jecooth, four fish',10,'fish','lake food fresh',2,0.55,{spoil:2,season:{summer:{supply:1.22},winter:{supply:0.8}}}),
  smoked_jecooth:G('Smoked jecooth, box',20,'fish','lake food',15,0.5,{season:{winter:{demand:1.15},summer:{demand:0.92}}}),
  stew:G('Jecooth stew, pot',7,'fish food','lake food fresh',2,0.45,{spoil:2,season:winterWarm}),

  shoagt_wool:G('Shoagt wool, bale',44,'cloth','maja cloth',25,0.6,{season:{winter:{demand:1.2},summer:{supply:1.15,demand:0.88}}}),
  shoda_wool:G('Shoda wool, bale',36,'cloth','spadilla cloth',25,0.6,{season:{winter:{demand:1.18},summer:{supply:1.12,demand:0.9}}}),
  silk:G('Nandooran silk, bolt',136,'cloth','nandoora cloth luxury',30,0.7),
  coat:G('Wool coat',32,'cloth secondhand','maja cloth',20,0.55,{season:winterWarm,say:'wool coats'}),

  lantern:G('Faddras lantern',38,'lanterns secondhand','reshav light',18,0.6,{season:winterLight,say:'faddras lanterns'}),
  lamp_oil:G('Lamp oil, jar',10,'lanterns','lake light',8,0.55,{season:winterLight}),
  candles:G('Candles, two dozen',7,'lanterns','attaria light',10,0.5,{season:winterLight}),
  faddras:G('Faddras, ingot',96,'lanterns smith','reshav metal light',28,0.7,{season:{winter:{demand:1.15},summer:{demand:0.9}}}),

  book:G('Bound book',24,'books secondhand','college paper',30,0.55,{say:'bound books'}),
  flipper:G('Flipper books, three',9,'books secondhand','college paper',20,0.5),
  paper:G('Nandooran paper, ream',26,'books','nandoora paper',25,0.6),

  froughter_leaf:G('Froughter leaves, bag',10,'apothecary','attaria medicine',8,0.6,{season:{summer:{supply:1.2},winter:{supply:0.8}}}),
  tincture:G('Fever tincture, vial',20,'apothecary','medicine',15,0.6,{season:{winter:{demand:1.2},summer:{demand:0.9}}}),
  salve:G('Wound salve, pot',16,'apothecary','medicine',15,0.6),
  tea:G('Nandooran tea, chest',60,'apothecary','nandoora drink luxury',30,0.65,{season:winterWarm}),

  gaton:G('Gaton flowers, armful',6,'flowers','isles flowers fresh',2,0.55,{spoil:3,season:{summer:{supply:1.3},winter:{supply:0.7}}}),
  garland:G('Feast garlands, three',9,'flowers','attaria flowers fresh luxury',3,0.55,{spoil:3,season:{summer:{supply:1.18},winter:{supply:0.82}},say:'feast garlands'}),
  potted:G('Potted sapling',18,'flowers','woods flowers',20,0.55,{season:{summer:{demand:1.2},winter:{demand:0.8}},say:'potted saplings'}),

  frolt:G('Frolt beads, string',84,'jewels','nefar luxury',30,0.65),
  wiver:G('Wiver brooch',168,'jewels','reshav luxury',30,0.6,{say:'wiver brooches'}),
  gadinium:G('Gadinium ring',420,'jewels','kosh luxury gadinium',30,0.65,{say:'gadinium rings'}),
  amber_glass:G('Glass gems, pouch',40,'jewels','nandoora luxury',25,0.6),

  sword:G('Short sword',136,'armor arms','arms metal',28,0.55,{say:'short swords'}),
  spearheads:G('Spearheads, five',52,'arms','arms metal',20,0.6),
  mail:G('Tomatite mail shirt',320,'armor','arms metal',30,0.55,{say:'Tomatite mail'}),
  jerkin:G('Leather jerkin',42,'armor arms secondhand','arms leather',20,0.55,{say:'leather jerkins'}),
  scales:G('Codov scales, bundle',68,'armor','reshav arms leather',25,0.65),

  iron:G('Iron, ten bars',26,'smith','reshav metal',20,0.6),
  copper:G('Copper, ten bars',34,'smith','reshav metal',20,0.6),
  firesteel:G('Firesteel bar',76,'smith','metal',28,0.8),
  hammer:G('Trostium hammer',150,'tools','metal tool',30,0.55,{say:'Trostium hammers'}),
  tools:G('Hand tools, roll',30,'tools secondhand','metal tool',20,0.5),
  nails:G('Nails, keg',16,'tools smith','metal tool',15,0.55,{say:'nails'}),

  rope:G('Rope, coil',14,'rope tools','lake tool',12,0.55,{season:{summer:{demand:1.18},winter:{demand:0.86}}}),
  sailcloth:G('Sailcloth, bolt',34,'rope','cloth lake',20,0.55,{season:{summer:{demand:1.2},winter:{demand:0.85}}}),
  timber:G('Timber, one load',28,'rope','woods timber',15,0.6,{season:{summer:{supply:1.18},winter:{supply:0.8}},say:'timber'}),
  pitch:G('Pitch, tub',13,'rope','woods timber',20,0.5),

  pots:G('Clay pots, set',8,'potter','clay',15,0.62),
  jars:G('Storage jars, pair',11,'potter','clay',15,0.45,{season:{summer:{demand:1.2},winter:{demand:0.85}}}),
  bowls:G('Glazed bowls, set',19,'potter','clay',20,0.65),
};

const own=(o,k)=>typeof k==='string'&&Object.prototype.hasOwnProperty.call(o,k);
export const isGood=id=>own(GOODS,id);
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
  gate:{reshav:0.82,attaria:0.9,maja:0.86,lake:1.18,isles:1.12,orchard:1.12,nandoora:1.1},
};
export function districtFactor(id,district){
  if(!own(GOODS,id)||!own(DISTRICT,district))return 1;
  const D=DISTRICT[district];let f=own(D,id)?D[id]:1;
  for(const t of GOODS[id].tags)if(own(D,t))f*=D[t];
  return Math.max(0.76,Math.min(1.32,f));
}
