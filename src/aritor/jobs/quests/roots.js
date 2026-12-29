// the small farm across the rope bridge from the first ferry farm (quest-places.js): six loads of baskets carried from the heap to their places,
// then the new roots, the bed of pods, and on a later day the young island
const load=n=>({from:'island:heap',at:'basket:'+n*3});
export default {id:'roots',title:'The island that grew roots',tier:'Gold',giver:'f:owner',side:true,rewards:{skill:'nature',good:'ordus'},
  folk:{owner:{name:'Hessa Rowson',role:'a farmer whose island rides low',kind:'farmhand',at:'island:owner'}},
  paper:'My island sits lower every week under its own ordus. Strong backs and sense wanted. Hessa: take the ferry to the first farm and cross the rope bridge.',
  steps:[
    {kind:'talk',who:'f:owner',text:'Visit Hessa\'s island, over the rope bridge from the first ferry farm',say:'Harvest came too well. All the baskets went to one side. Carry them out where they belong, or my beds go under.'},
    {kind:'check',tag:'load',skill:'athletics',dc:10,text:'Carry the baskets from the heap to their places',inOrder:true,thing:'light:#e8c860',
      lift:'You shoulder a load of baskets. A light marks where it goes.',fail:'Too heavy to lift like that. Bend your knees.',say:'Set down. The island rides a little easier.',each:[0,1,2,3,4,5].map(load)},
    {kind:'check',tag:'roots',at:'island:edge',thing:'light:#cfe9a0',skill:'nature',dc:10,text:'Watch the edge for new roots',
      say:'There: white threads feeling down into the water. The island is taking hold of itself again.',fail:'Only weed, so far. Look closer.'},
    {kind:'talk',who:'f:owner',text:'Tell Hessa what you saw',say:'New roots! And look, she has dropped seeds. Once in fifty years, my grandmother said.'},
    {kind:'find',tag:'pods',year:3853,at:'island:pods',text:'Set the seeds in the bed of pods',say:'You bed the six seeds in a ring of old root. Now they want a night on the water.'},
    {kind:'reach',tag:'young',year:3853,newDay:true,at:'island:young',text:'Come back another day and cross to the young island',say:'A new island, hardly wider than a hut, riding on its own roots. In a lifetime somebody will farm it.'},
    {kind:'talk',who:'f:owner',text:'Take your share from Hessa',say:'Ordus, and coin, and you may tell people you planted an island.'},
  ]};
