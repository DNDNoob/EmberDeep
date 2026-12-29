export default {id:'kettle',title:'The Sergeant\'s kettle',tier:'Copper',giver:'post0',rewards:{skill:'athletics'},
  paper:'Kettle sprung a leak. Guardhouse in mourning. Apply to Sergeant Pike by the West Gate.',
  steps:[
    {kind:'talk',who:'post0',text:'Take the kettle from Sergeant Pike',say:'Carry it like a sick relative. Rusk can put a rivet in it.'},
    {kind:'give',who:'rusk',text:'Have Rusk mend it',say:'Held together by habit, this. There. It will outlast the Sergeant.'},
    {kind:'give',who:'post0',text:'Return the kettle to the guardhouse',say:'Listen to that. Nothing. Not a drip.'},
  ]};
