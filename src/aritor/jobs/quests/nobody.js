export default {id:'nobody',title:'The day nobody signs',tier:'Silver',giver:'trader',side:true,rewards:{skill:'persuasion'},
  paper:'In Wedan, when Tomah hides behind Gado too, the harbor merchants sign nothing. My deal cannot wait. Ikka, from Sobel.',
  steps:[
    {kind:'talk',who:'trader',lang:'sobellian',text:'Speak with Ikka at the harbor',say:'When the fourth quarter comes and nothing is signed, meet me at the fish market. My boat leaves that day.'},
    {kind:'reach',at:'market:fish',quarter:3,text:'Be at the harbor market in Wedan (the Tryst dial on the beach can take you)'},
    {kind:'check',skill:'persuasion',dc:12,text:'Persuade two merchants to put their names to it',
      each:[{who:'dorit',say:'Sign today? Fine. If my nets rot I am blaming you.',fail:'Sign? Today? With Tomah hidden? Go and dunk your head.'},
        {who:'linny',say:'If my mother signed, I will sign bigger.',fail:'Not today. Not for anybody.'}]},
    {kind:'give',who:'trader',lang:'sobellian',text:'Take the signed paper to Ikka',say:'Two names, on the day nobody signs. I will tell this in Sobel and nobody will believe me.'},
  ]};
