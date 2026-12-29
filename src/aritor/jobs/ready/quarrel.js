export default {id:'quarrel',title:'Two islands not speaking',tier:'Silver',giver:'harbormaster',rewards:{skill:'persuasion'},
  folk:{bett:{name:'Bett Raftson',role:'a farmer on the basket island',kind:'farmhand',at:'isle:1',off:[4,3]},
    ossan:{name:'Ossan Rowson',role:'a farmer on the raft island',kind:'farmhand',at:'isle:2',off:[4,3]}},
  paper:'Two farm islands are quarreling over a drifted plank way and both refuse to pay mooring until it is settled. See Vandri.',
  steps:[
    {kind:'talk',who:'harbormaster',text:'Hear the trouble from Vandri',say:'The raft island and the basket island. Go out on the ferry and hear them both. Separately.'},
    {kind:'check',skill:'persuasion',dc:11,text:'Talk both farmers round',
      each:[{who:'f:bett',say:'If Ossan will take the planks half the month, I suppose I can take them the other half.',fail:'Ossan took my planks. There is no more to say.'},
        {who:'f:ossan',say:'Half the month each? I would have said it myself, if anybody had asked.',fail:'The planks floated to me. Floated is floated.'}]},
    {kind:'talk',who:'harbormaster',text:'Tell Vandri it is settled',say:'Both fees by sunset. I shall write it down before anybody changes their mind.'},
  ]};
