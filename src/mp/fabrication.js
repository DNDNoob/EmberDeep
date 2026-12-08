// The fabrication bay: who is previewing, placing a prop, and the host's list of placed props.
// Wire format and rules: docs/multiplayer.md. Everything from game.js arrives through ctx (MP_CTX in game.js).
import {FABRICATION_PHASES,validFabricationAsset,validFabricationPlacementId} from '../fabrication-protocol.js';
import {defineMessages} from './registry.js';

defineMessages('fabrication',{
  fabricationActivity:{from:'any',handle(m,from,ctx){
    const {p,hub}=ctx;
    if(p.hub&&!p.run&&FABRICATION_PHASES.includes(m.phase)){
      hub.setFabricationActivity(from,p.name,m.phase,validFabricationAsset(m.asset)?m.asset:undefined);
    }
  }},
  // The hosted-room handshake (src/fabrication-access.js); both kinds go to the same client object.
  fabricationRoomProof:{from:'any',handle(m,from,ctx){ctx.hostedFabrication.receive(m,from)}},
  fabricationRoomReady:{from:'any',handle(m,from,ctx){ctx.hostedFabrication.receive(m,from)}},
  fabricationPlace:{from:'any',handle(m,from,ctx){
    if(ctx.MP.host&&validFabricationPlacementId(m.request))void ctx.acceptFabrication(m.placement,from,m.request);
  }},
  fabricationState:{from:'any',handle(m,from,ctx){
    const {MP,fromHost,hub}=ctx;
    if(MP.guest&&fromHost&&Number.isSafeInteger(m.revision)&&m.revision>ctx.fabricationRevision){
      const next=ctx.readFabricationRecords(m.placed);
      if(next){ctx.fabricationRevision=m.revision;ctx.fabricated=next;hub.fabrication.setClock(m.time);hub.fabrication.sync(next)}
    }
  }},
  fabricationResult:{from:'any',handle(m,from,ctx){
    const {MP,fromHost}=ctx;
    if(MP.guest&&fromHost&&m.request===ctx.fabricationRequest){
      ctx.fabricationRequest=null;
      ctx.fabricationNotice(m.ok===true?'Prop placed.':'That spot is unavailable. Preview the prop and choose another.');
    }
  }},
});
