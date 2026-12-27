// The Keeper's permanent upgrades, one row each. The save (store key 'up') holds the level bought per key; a player's level is
// one more than the levels bought. game.js sells them; the journal (src/journal/data.js) reads the level from the save.
export const UPG=[
  {k:'heart',name:'Vitality',desc:'One more heart',cost:[15,30,50]},
  {k:'lamp',name:'Lamp oil',desc:'Your torch burns 15% slower',cost:[10,20,35]},
  {k:'lungs',name:'Deep lungs',desc:'Sprinting costs 20% less stamina',cost:[10,20,35]},
  {k:'band',name:'Bandolier',desc:'Start every run with one more flash bomb',cost:[12,24,40]},
  {k:'boots',name:'Swift boots',desc:'Move 6% faster',cost:[15,35]},
  {k:'powder',name:'Bright powder',desc:'Flash bombs reach farther and stun longer',cost:[14,28]},
  {k:'purse',name:'Lucky purse',desc:'Loose gems are sometimes worth double',cost:[12,26,44]},
  {k:'wind',name:'Second wind',desc:'Once each run, a killing blow leaves you on one heart',cost:[60]},
];
export const levelFrom=up=>1+UPG.reduce((a,u)=>a+Math.max(0,up?.[u.k]|0),0);
