// the stalks are the garden's own stands of faddras, the beds its six covers (spots.js faddras:n, cover:n); neither is done in the dark
const LIGHT=[0,1,2,4,5,6],DARK='Gado is covered. Wait for the light.';
const stalk=(n,say)=>({at:'faddras:'+n,say}),cover=(n,say)=>({at:'cover:'+n,say});
export default {id:'sparks',title:'Sparks before the dark',tier:'Silver',giver:'f:gardener',side:true,rewards:{skill:'survival'},
  folk:{gardener:{name:'Old Lissan',role:'a gardener',kind:'farmhand',at:'blossoms:cloths'},kid:{name:'Pell',role:'a street child',kind:'boy',at:'square',off:[-18,-16]}},
  paper:'Eclipse coming. The children want their faddras sparks and my blossoms want covering. One pair of hands for both. Lissan, at the palace gardens.',
  steps:[
    {kind:'talk',who:'f:gardener',text:'Find Lissan at the palace gardens before the eclipse',say:'First the children, or they will pick my beds bare looking for stalks. Then the covers. The gaton flowers will light you if it gets dim.'},
    {kind:'find',tag:'gather',text:'Gather faddras stalks before the dark',hours:LIGHT,wait:DARK,
      each:[stalk(0,'A stalk, warm in your hand.'),stalk(1,'Another stalk.'),{...stalk(2,'The third. It is already glowing a little.'),kind:'check',skill:'survival',dc:9,fail:'The stalk splits and sheds its spark. Cut lower, next time, and keep it dry.'}]},
    {kind:'give',who:'f:kid',text:'Take the stalks to the children in the square',say:'Sparks! We will save them for the darkest part.'},
    {kind:'find',tag:'cover',text:'Cover the six horror blossom beds before the dark',hours:LIGHT,wait:DARK,
      until:{hour:3,back:1,say:'Gado is covered. The open blossoms\' pollen has turned to frolt ash. Lissan says come back before the next one.'},
      each:[cover(0,'Covered.'),cover(1,'Covered. It tries to nip the cloth.'),cover(2,'Covered.'),cover(3,'Covered.'),cover(4,'Covered.'),cover(5,'The last one. Lissan breathes out.')]},
    {kind:'talk',who:'f:gardener',text:'Tell Lissan the beds are safe',say:'Not a grain of ash. Sit under the gatons when it goes dark. It is the one good hour for them.'},
  ]};
