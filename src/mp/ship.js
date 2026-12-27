// The crew on the ship intro: presence, the shared ship world and crew actions.
// Wire format and rules: docs/multiplayer.md. Everything from game.js arrives through ctx (MP_CTX in game.js).
import {normalizeAppearance} from '../player-appearance.js';
import {cleanWear} from '../prizes/index.js';
import {validShipPresence,validShipWorld} from '../ship-network.js';
import {defineMessages} from './registry.js';

defineMessages('ship',{
  shipPresence:{from:'any',handle(m,from,ctx){
    const {MP,p}=ctx;
    if(!MP.ship||!validShipPresence(m.pose))return;
    p.ship=m.pose;p.hub=null;p.run=false;p.look=normalizeAppearance(m.look);p.wear=cleanWear(m.wear);
  }},
  shipWorld:{from:'host',handle(m,from,ctx){const {MP,hub}=ctx;if(MP.ship&&validShipWorld(m.world))hub.intro?.syncCrewWorld(m.world);}},
  shipAction:{from:'peer',handle(m,from,ctx){
    const {MP,p,hub}=ctx;
    if(!MP.ship||!p.ship||!validShipPresence(m.pose)||m.pose.stage!==p.ship.stage||Math.hypot(p.ship.x-m.pose.x,p.ship.y-m.pose.y,p.ship.z-m.pose.z)>3)return;
    p.ship=m.pose;
    hub.intro?.applyCrewAction(m.action,{id:p.id,ship:p.ship,selection:m.selection});
  }},
});
