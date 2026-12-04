// Floor type 'dark' (the Black Hush). See src/floors/index.js for the hook list.
export default {
  kind:'dark',label:'The Black Hush',previewDepth:9,title:'The Black Hush',dark:true,
  at:depth=>depth>=5&&depth%4===1,
  oilK:1.5,                    // more oil: the torch burns down faster in the dark
  sconces:false,
  torchK:.5,ambZero:true,env:.01,   // the torch reaches half as far; no ambient light at all
};
