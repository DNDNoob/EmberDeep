export default {id:'parcel',title:'Lost at the harbor',tier:'Dirt',giver:'ferryman',rewards:{skill:'perception'},
  paper:'PARCEL LOST between the boat and the quay. Tied with blue cord. Ask Ostrem.',
  steps:[
    {kind:'talk',who:'ferryman',text:'Hear Ostrem out at the harbor',say:'I set it down to take a fare and it walked. Blue cord. Somewhere along the quay, past the sacks.'},
    {kind:'check',skill:'perception',dc:9,at:'quay:2',thing:'crate',fail:'Sacks, rope and more sacks. Your eyes slide over all of it.',text:'Search the quay for the parcel',say:'Behind a stack of empty sacks: a parcel in blue cord, a little damp.'},
    {kind:'give',who:'ferryman',text:'Bring the parcel to Ostrem',say:'That is the one. My sister would never have let me forget it.'},
  ]};
