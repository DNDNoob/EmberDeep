export default {id:'ledgers',title:'The unpaid ledgers',tier:'Gold',giver:'corin',rewards:{skill:'history'},
  paper:'The College has not paid for last season\'s ledgers. Somebody persistent, and able to read a column of figures. Corin.',
  steps:[
    {kind:'talk',who:'corin',text:'Ask Corin what is owed',say:'Twelve ledgers. The College says ten. Ilvan chalks everything, so ask who carried them up.'},
    {kind:'talk',who:'ilvan',text:'Ask Ilvan what the slate says',say:'Twelve went past my door. I counted, because one boy dropped two.'},
    {kind:'check',who:'scholar',skill:'history',dc:12,text:'Go through the College copy with a scholar',
      say:'You are quite right. Two were entered under the season before. How embarrassing.',fail:'I am sure the figure is ten. Look again?'},
    {kind:'give',who:'corin',text:'Bring Corin the College note for twelve',say:'Twelve, in their own hand. I may frame it.'},
  ]};
