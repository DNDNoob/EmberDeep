export default {id:'salve',title:'Salve for the fighters',tier:'Copper',giver:'quill',rewards:{skill:'medicine'},
  paper:'A crock of bruise salve to go to the Arena Quarter before the next bout. Mother Quill.',
  steps:[
    {kind:'talk',who:'quill',text:'Collect the salve from Mother Quill',say:'Keep it upright and out of the sun. Borrick will say he only ordered half.'},
    {kind:'give',who:'borrick',text:'Take it to Borrick',say:'Half! I only ordered half. Leave it all, then.'},
    {kind:'check',who:'borrick',skill:'medicine',dc:10,text:'See to the fighter\'s wrist while you are there',
      say:'Wrapped snug. That hand will lift a cup by tonight.',fail:'Ow. Start the wrap again.'},
  ]};
