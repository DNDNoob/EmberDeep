import {neonRideRoom} from '../neon-ride.js';

export default {
  id:'neonride',name:'the Neon Run',look:'neon',action:'FIRE',fadeIn:1.2,   // a dark ride: shoot the wooden aliens from the cart, win a prize
  party:'train',   // the leader boards a train of up to eight riders
  achievements:[
    {id:'neonride',title:'Keep your arms inside the cart',desc:'Rode the Neon Run to the prize counter'},
    {id:'neonrideTop',title:'Galactic sharpshooter',desc:'Won the Golden Saucer on the Neon Run'},
    {id:'neonrideOops',title:'Friendly fire',desc:'Won a good prize on the Neon Run anyway, after shooting an astronaut'}],
  build:c=>neonRideRoom({group:c.group,scene:c.scene,cam:c.cam,o:c.o,A:c.A,finish:c.finish,onClear:c.onClear,seed:c.seed}),
};
