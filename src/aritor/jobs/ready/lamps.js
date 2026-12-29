export default {id:'lamps',title:'The carriage lamp round',tier:'Dirt',giver:'post4',rewards:{skill:'perception'},
  paper:'Someone to walk the carriage lamps at dusk or by night and see that they burn. Sergeant Aster, at the guardhouse.',
  steps:[
    {kind:'talk',who:'post4',text:'Ask Sergeant Aster about the lamps',say:'Three lamps along the road by the square. Look at each after dusk. If it smokes, the wick wants trimming.'},
    {kind:'reach',hours:[1,2],text:'Look over the three carriage lamps at dusk or by night',
      each:[{at:'lamp:0',say:'This one burns clean.'},{at:'lamp:1',say:'The wick smokes. You trim it.'},{at:'lamp:2',say:'This one burns low. You turn it up.'}]},
    {kind:'talk',who:'post4',text:'Report to Sergeant Aster',say:'All three alight. I once did that round with one eye shut and walked into the second.'},
  ]};
