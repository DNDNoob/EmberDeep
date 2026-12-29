export default {id:'ball',title:'Over the awning again',tier:'Dirt',giver:'f:child',rewards:{skill:'athletics'},
  folk:{child:{name:'Nila',role:'a child with no ball',kind:'girl',at:'market:cloth',off:[6,4]}},
  paper:'MY BALL IS GONE. It went over an awning by the cloth market. Reward. From Nila.',
  steps:[
    {kind:'talk',who:'f:child',text:'Find Nila by the cloth market',say:'It bounced off the striped one and off toward the far side. It is not my fault it bounces.'},
    {kind:'find',at:'market:cloth',off:[-9,-6],thing:'ball',text:'Look for the ball past the stalls',say:'The ball, wedged under a trestle and floury.'},
    {kind:'give',who:'f:child',text:'Give Nila the ball',say:'You found it! You can have my second best button. No? Then these.'},
  ]};
