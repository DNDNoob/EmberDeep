export default {id:'fish',title:'Fish for the dumplings',tier:'Dirt',giver:'foodseller',rewards:{skill:'persuasion'},
  paper:'A cook wants a fish from the morning catch before the noon crowd. Savira, at the food market.',
  steps:[
    {kind:'talk',who:'foodseller',text:'Ask Savira what the pot needs',say:'One fat jecooth, small. Dorit knows my account. Do not let Dorit talk you into two.'},
    {kind:'ask',who:'dorit',text:'Get the fish from Dorit',say:'For Savira? Take this one, and tell that pot it owes me a bowl.'},
    {kind:'give',who:'foodseller',text:'Bring the fish back to Savira while it is fresh',say:'Look at the eye on that. Here, and mind the first bite.'},
  ]};
