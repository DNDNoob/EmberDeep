// The Groundskeeper: the haunted house courtyard's guard. The model is a catalog asset (groundskeeperModel in src/assets/characters.js, ASSETS 'groundskeeper');
// this descriptor holds what the house asks of it each frame: shown while it stands in the courtyard alive, placed where the guard's brain
// (stepGroundskeeper in src/haunted-house.js) put it, bobbing while it chases. A model character: it has `model` and `idle` instead of a `draw`.
import {groundskeeperModel} from '../assets/characters.js';

export default {
  id:'groundskeeper',
  model:groundskeeperModel,
  /** Pose the model g for the guard shade (x, z, face, state 0 waiting / 1 chasing, dead) at time `time`. */
  idle(g,guard,time){
    g.visible=!!guard&&guard.x>0&&!guard.dead;
    if(g.visible)g.userData.pose(time,{state:guard.state,x:guard.x,z:guard.z,face:guard.face});
  }
};
