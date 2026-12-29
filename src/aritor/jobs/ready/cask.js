export default {id:'cask',title:'The lighter cask',tier:'Silver',giver:'jory',rewards:{skill:'perception'},
  paper:'A cask has got lighter overnight. I suspect the cat. I want a second opinion. Jory.',
  steps:[
    {kind:'hear',what:'ar-cask',who:'jory',text:'Hear the whole story of the cask, from Jory or whoever has it'},
    {kind:'talk',who:'amabel',text:'Ask Amabel, who sold Jory the cask',say:'That one? I told Jory it had a weeping seam. Look underneath.'},
    {kind:'find',at:'person:jory',off:[1.6,1.2],thing:'coin',text:'Look under the cask',say:'A damp ring on the boards, and a very contented smell.'},
    {kind:'talk',who:'jory',text:'Tell Jory the cat is innocent',say:'A seam. Do not tell the cat I doubted it.'},
  ]};
