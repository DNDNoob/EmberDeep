export default {id:'basodor',title:'The missing ferry basodor',tier:'Silver',giver:'ferryman',rewards:{skill:'nature'},
  paper:'A basodor slipped its traces in the night. Gentle. Answers to nothing. Ask Ostrem at the harbor.',
  steps:[
    {kind:'talk',who:'ferryman',text:'Ask Ostrem about the basodor',say:'She likes the weed off the islands. Take the ferry out and look by the first stop with the baskets.'},
    {kind:'find',at:'isle:1',thing:'crate',text:'Look for signs on the basket island',say:'A chewed length of trace, snagged on the root mat. She went on along the shore.'},
    {kind:'check',at:'isle:1',off:[10,8],thing:'light:#7fd0ff',skill:'nature',dc:10,text:'Call her in without frightening her',
      say:'A great wet head comes up, considers you, and follows the trace home.',fail:'She sinks out of sight. Give her a moment.'},
    {kind:'talk',who:'ferryman',text:'Tell Ostrem she is on her way',say:'She swam in ahead of you, looking very pleased with herself.'},
  ]};
