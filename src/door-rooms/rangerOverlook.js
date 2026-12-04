import {rangerOverlook,warmRangerOverlook} from '../ranger-overlook.js';

export default {
  id:'rangerOverlook',name:'a mountain overlook',look:'rangerOverlook',touchUse:false,
  shareFrames:true,reportFrame:true,
  cinematic:true,       // cinematic intro: clears any toast and hides the touch controls while the room has no controls
  leaveOnAbort:true,
  clearOnEmpty:true,      // the shared state resets when the last member leaves     // leaving the floor leaves the shared door too
  warm:warmRangerOverlook,
  mobs:['ranger'],
  achievements:[{id:'rangerOverlook',title:'Safe passage',desc:'Make it back from the mountain overlook'}],
  build:c=>rangerOverlook({group:c.group,scene:c.scene,cam:c.cam,o:c.o,A:c.A,finish:c.finish,onClear:c.onClear,rand:c.rand(),seed:c.seed}),
};
