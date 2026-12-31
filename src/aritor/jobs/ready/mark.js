export default {id:'mark',title:'The stolen crown mark',tier:'Silver',giver:'vessa',rewards:{skill:'perception'},
  paper:'Stolen from a jeweler\'s bench: the crown mark, the little punch that stamps good silver. Quietly, please. Vessa.',
  steps:[
    {kind:'talk',who:'vessa',text:'Ask Vessa about the crown mark',say:'Without it I cannot sell so much as a clasp. Ask who has been buying odd metal.'},
    {kind:'check',skill:'persuasion',dc:11,text:'Ask the secondhand dealer and a carter what they have seen',
      each:[{who:'pim',say:'A punch with a crown on it? A thin fellow offered me one. I do not buy things with crowns on. He went toward the harbor.',fail:'I see a great many things. I remember very few for strangers.'},
        {who:'wenna',say:'A thin fellow asked me the way to the fish market, holding his coat shut.',fail:'Buy a posy or let me work.'}]},
    {kind:'check',skill:'perception',dc:10,at:'market:fish',off:[8,6],thing:'purse',fail:'Scales and wet straw. If it is here, you are not seeing it.',text:'Search near the fish market',say:'A purse dropped behind the barrels. Inside, the crown mark.'},
    {kind:'give',who:'vessa',text:'Return the crown mark to Vessa',say:'You have no idea what you have saved me. Well, you have some idea. Here.'},
  ]};
