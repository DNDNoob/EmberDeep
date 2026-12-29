export default {id:'crates',title:'Three chests before the boat',tier:'Gold',giver:'trader',lang:'sobellian',note:'Under it, in Koshan: "Chests to clear at the harbor. Ask for Ikka."',rewards:{skill:'persuasion'},
  paper:'Chests landed and scattered along the harbor. Find all three and clear them before the fee doubles. Ikka.',
  steps:[
    {kind:'talk',who:'trader',lang:'sobellian',text:'Speak with Ikka at the harbor',say:'Three chests. The porters were paid before they finished. Find them for me, please.'},
    {kind:'find',text:'Find the three chests along the quays',
      each:[{at:'quay:1',thing:'crate',say:'One chest, stacked among onions.'},{at:'quay:3',thing:'crate',say:'A second, serving as somebody\'s seat.'},{at:'quay:4',thing:'crate',say:'The third, under a net.'}]},
    {kind:'check',who:'harbormaster',skill:'persuasion',dc:12,text:'Ask Vandri to stamp them as one landing',
      say:'One landing, one fee. Do not tell the others I can be talked to.',fail:'Three chests, three fees. It is written.'},
    {kind:'talk',who:'trader',lang:'sobellian',text:'Tell Ikka the chests are cleared',say:'One fee! In my home that would be a song. Here it is coin.'},
  ]};
