// The places that send Aritor its goods (docs/aritor-trade.md "Regions"). What each sends is read off goods.js `from`, never written here
// twice. Pure.
import {GOODS} from './goods.js';

// by: how its goods travel; days: how long that takes, so a failure there reaches the shelves that much later (a closed road bites at once);
// from: its name inside a sentence; load: one of what comes from it; main: what it is known for, which only puts those first in `sends`
const R=(name,by,load,days,land,main,from=name)=>({name,from,by,load,days,land,main:main.split(' ')});

export const REGIONS={
  lake:R('Koran Lake','boats','boat',0,'Deep water full of jecooth, with farm islands floating on it.','jecooth ordus gaton'),
  kosha:R('Kosha','wagons and the ferry','wagon',1,'Orchards and farming villages round the city, and clay along the shore.','gobum tapas pots'),
  attaria:R('Attaria','road and canal','cart',2,'Wide grain fields and grazing land.','wheat skotter_milk ski'),
  spadilla:R('Spadilla','road','cart',4,'Dry plains with few springs, good for bruskav herds.','chedam bruskav hides'),
  braskil:R('Braskil','road','cart',4,'Southern hill country under Mount Narabal, rich in metal.','iron copper firesteel'),
  maja:R('Maja Mountains','mountain passes and Lake Gavadel','mule',7,'High pastures and pine woods.','shoagt_wool cheese','the Maja Mountains'),
  woods:R('Western Woodlands','river barges','barge',6,'Old forest worked by logging colonies.','timber pitch','the Western Woodlands'),
  plains:R('Eastern Plains','drovers','drove',6,'Open grassland where herdsmen live under treaty.','shoda_wool hides','the Eastern Plains'),
  reshav:R('Reshav Desert','caravans','caravan',9,'A desert of deep wells, metal and codov herds.','faddras iron copper','the Reshav'),
  maradell:R('Maradell','ships','ship',8,'Padorak country over the water.','padorak_nuts cider'),
  nefar:R('Nefar','tombships','tombship',12,'A far shore where frolt is gathered and faddras is plentiful.','frolt faddras'),
  nandoora:R('Nandoora','the Snake Sea crossing','boat',11,'A great land across the Snake Sea that trades by treaty.','silk tea paper'),
  north:R('Northern Frontier','the army road','cart',5,'Cold border plains with trostium in the soil.','hammer','the Northern Frontier'),
  springs:R('Unending Springs','river boats','boat',10,'Warm swamp country, thick with healing herbs.','tincture salve','the Unending Springs'),
};
for(const id in REGIONS){
  const r=REGIONS[id],rank=g=>{const i=r.main.indexOf(g);return i<0?9:i};
  r.sends=Object.keys(GOODS).filter(g=>GOODS[g].from&&Object.hasOwn(GOODS[g].from,id)).sort((a,b)=>rank(a)-rank(b));
}
export const isRegion=id=>typeof id==='string'&&Object.hasOwn(REGIONS,id);

// how much of the usual is landing (100 = usual), in words a board or a journal can use
export const STATES={none:'nothing is coming',few:'very little is coming',fewer:'less than usual is coming',usual:'coming as usual',more:'more than usual is coming'};
export const stateOf=pct=>pct<25?'none':pct<60?'few':pct<92?'fewer':pct<=112?'usual':'more';
