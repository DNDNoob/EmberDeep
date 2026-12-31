// The goods of Aritor's market that can be worn (docs/aritor-bag.md), each as an item in the desert market's shape (src/market-library.js, whose
// itemOf finds these too), so one crawler wears them in either place. While it lies in the pack a thing is one of the city's goods
// (trade/goods.js) and takes its space there; worn, it is the item. lootTier 'none': no loot box holds one. look: what a fighter's hand holds.
// The ids are saved: never rename one. Pure, and it imports nothing.
const D=(count,sides)=>({count,sides});
const W=(good,id,name,rarity,equipSlot,description,more)=>({id,name,rarity,lootTier:'none',equipSlot,description,good,...more});

export const WARES=[
  W('sword','ari-sword','Short sword','Common','weapon','Plain, straight and well balanced. Half the city learned on one like it.',
    {look:'sword',weaponData:{damageDice:[D(1,6)],damageType:'Basic',weaponType:'Light weapons',isRanged:false}}),
  W('hammer','ari-hammer','Trostium hammer','Uncommon','weapon','Made for posts and anvils. It does not mind what it hits.',
    {look:'hammer',weaponData:{damageDice:[D(1,8)],damageType:'Basic',weaponType:'Heavy weapons',isRanged:false}}),
  W('bow','ari-bow','Hunting bow','Common','weapon','A short bow of one good stave, with a waxed string and six arrows.',
    {look:'bow',weaponData:{damageDice:[D(1,6)],damageType:'Basic',weaponType:'Bows',isRanged:true}}),
  W('mail','ari-mail','Tomatite mail shirt','Rare','chest','Dark purple rings, each one closed by hand. Heavier than it looks.',{armorData:{rating:2,reduction:1}}),
  W('jerkin','ari-jerkin','Leather jerkin','Common','chest','Boiled bruskav hide with a high collar.',{armorData:{rating:1}}),
  W('coat','ari-coat','Wool coat','Common','chest','Shoagt wool, thick enough to stand up on its own.',{statModifiers:{CON:1}}),
  W('gadinium','ari-gadinium-ring','Gadinium ring','Rare','ringFinger','Pale gold. Hold it to the light and the street bends inside it.',{statModifiers:{CHA:2}}),
];
const byId=new Map(WARES.map(w=>[w.id,w])),byGood=new Map(WARES.map(w=>[w.good,w]));
export const wareOf=id=>byId.get(id)||null;
// what a good is once worn, or null
export const wornAs=good=>byGood.get(good)||null;
