// courier
export default {id:'letter',title:'A letter for the taverns',tier:'Dirt',giver:'harbormaster',rewards:{skill:'athletics'},
  paper:'A letter wants carrying along the quays. Ask for Vandri, who keeps the mooring book.',
  steps:[
    {kind:'talk',who:'harbormaster',text:'Get the letter from Vandri at the harbor',say:'This is for Maren. It is about a berth, not about money, whatever the face says when it is opened.'},
    {kind:'give',who:'maren',text:'Take the letter to Maren\'s tavern',say:'A berth, is it? Sit a moment. No? Then tell Vandri the bowl stays warm.'},
    {kind:'talk',who:'harbormaster',text:'Carry the answer back to Vandri',say:'The bowl stays warm. Good. Here, for your feet.'},
  ]};
