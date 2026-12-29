export default {id:'debt',title:'A debt at the Public Square',tier:'Copper',giver:'fruitseller',rewards:{skill:'persuasion'},
  paper:'Money owed since gobum first came in. A polite collector wanted. Nimmet, with the basket.',
  steps:[
    {kind:'talk',who:'fruitseller',text:'Hear who owes Nimmet',say:'A customer called Perrin. Three baskets on trust. Perrin sits at the edge of the square and studies the sky when I look over.'},
    {kind:'check',who:'f:perrin',skill:'persuasion',dc:11,text:'Persuade Perrin to pay up',
      say:'All right, all right. Here is Nimmet\'s coin. I was going to. Tomorrow, probably.',fail:'What baskets? I do not recall any baskets.'},
    {kind:'give',who:'fruitseller',text:'Take the coin to Nimmet',say:'All of it? You are wasted on the street. Take your share.'},
  ],
  folk:{perrin:{name:'Perrin',role:'somebody who owes money',kind:'townsman',at:'square',off:[-30,14]}}};
