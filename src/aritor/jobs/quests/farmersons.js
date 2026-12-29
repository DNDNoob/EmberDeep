export default {id:'farmersons',title:'Fifty Gadrian Farmersons',tier:'Silver',giver:'f:courier',side:true,rewards:{skill:'persuasion'},
  folk:{courier:{name:'Teodan',role:'a courier',kind:'porter',at:'square',off:[24,-18]},wrong:{name:'Gadrian Farmerson',role:'another Gadrian Farmerson',kind:'townsman',at:'market:cloth',off:[10,8]}},
  paper:'COURIER WANTS HELP. Parcel marked "Gadrian Farmerson" and nothing else. The census counted over fifty boys born with the name last year alone.',
  steps:[
    {kind:'talk',who:'f:courier',text:'Meet the courier in the Public Square',say:'One name. No street, no trade. Ask around, will you? By trade, by street, by anybody who gossips.'},
    {kind:'check',skill:'persuasion',dc:11,text:'Ask around by trade and street which Gadrian expects a parcel',
      ways:{census:{say:'A parcel? For Gadrian Farmerson? Which? I have over fifty in here and that is last year alone. Grown ones who get parcels, though: there is one by the cloth market, always sending for things. Start with that one. And if it is the wrong one, it narrows it to the rest.'}},
      each:[{who:'dorit',say:'A Gadrian who expects parcels? Not my fish Gadrians. Try the one by the cloth stalls.',fail:'Which Gadrian? Every Gadrian. Buy something.'},
        {who:'maren',say:'The one who eats here has mud on their boots and talks about seed. A farmer, off the islands.',fail:'I do not hand out my regulars.'},
        {who:'anso',say:'There is a Gadrian by the cloth market who orders things. Whether that is your Gadrian, I could not swear.',fail:'I am up to my elbows in dough.'}]},
    {kind:'talk',who:'f:wrong',text:'Try the Gadrian by the cloth market',say:'For me? No, mine are always addressed with the street. Try the farmer on the quay. That one never gives a street to anybody.'},
    {kind:'give',who:'farmer',text:'Take the parcel to the farmer at the harbor',say:'Seed cloth! My mother sent it. Only she would think one name was enough.'},
    {kind:'talk',who:'f:courier',text:'Tell the courier it is delivered',say:'Delivered. Now I have two more marked Tegason.'},
  ]};
