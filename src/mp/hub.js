// The lobby hall: where friends stand and the shared terminal.
// Wire format and rules: docs/multiplayer.md. Everything from game.js arrives through ctx (MP_CTX in game.js).
import {isBunkPosition} from '../bunk-room.js';
import {isWingPosition} from '../lobby-plan.js';
import {normalizeAppearance} from '../player-appearance.js';
import {cleanWear} from '../prizes/index.js';
import {defineMessages} from './registry.js';

defineMessages('hub',{
  hub:{from:'any',handle(m,from,ctx){
    const {sharedLift,p,validLiftDepth,MP,terminalSession}=ctx;
    const a=m.a;
    if(!Array.isArray(a)||a.length!==4||!a.every(Number.isFinite))return;
    const [x,y,z,yaw]=a;
    if(Math.abs(x)>21&&!isBunkPosition(x,z)&&!isWingPosition(x,z)||y< -10000||y>3||z< -34||z>16||Math.abs(yaw)>1e4)return;
    const station=['settings','guide','news','sysai','lift','fabrication'].includes(m.station)?m.station:null;
    let ride=null;
    if(m.ride&&sharedLift.trip&&m.ride===sharedLift.trip.id){
      ride=m.ride;
      if(!sharedLift.trip.members.includes(from))sharedLift.trip.members.push(from);
    }
    p.hub={x,y,z,yaw,station,ride,ready:!!m.ready,fieldworkReady:m.fieldworkReady===true,at:performance.now()};p.run=false;p.ship=null;p.visit=null;
    if(m.look!==p.look)p.look=normalizeAppearance(m.look);p.wear=cleanWear(m.wear);
    if(validLiftDepth(m.deepest))p.deepest=m.deepest;
    if(MP.host)terminalSession.expire();
  }},
  terminalSelect:{from:'peer',handle(m,from,ctx){const {terminalSession}=ctx;terminalSession.select(from,m);}},
  terminalState:{from:'host',handle(m,from,ctx){const {MP,terminalSession}=ctx;if(MP.guest)terminalSession.update(m.session,m.revision);}},
});
