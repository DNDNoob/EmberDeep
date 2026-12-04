// Joining and leaving: hello, the host's run description and the host's room settings.
// Wire format and rules: docs/multiplayer.md. Everything from game.js arrives through ctx (MP_CTX in game.js).
import {readFieldwork} from '../door-fieldwork.js';
import {ARCHIVE_MOBS,readResearchArchive} from '../mob-research.js';
import {defineMessages} from './registry.js';

defineMessages('lobby',{
  hi:{from:'any',handle(m,from,ctx){
    const {p,MP,mpTitle,inRun,say,mpSys,mpSendRun,hub,mpSend,terminalSession,sharedLift,publishLiftSelection}=ctx;
    p.name=String(m.n||'Delver').slice(0,16);
    if(m.h&&MP.guest&&(!MP.hostId||MP.hostId===from||!MP.peers.has(MP.hostId))){MP.hostId=from;p.host=true}
    if(!p.greeted){p.greeted=true;if(inRun)say(p.name+' joined',2.5);mpSys(p.name+' joined');if(MP.host&&ctx.state!=='title'&&ctx.state!=='dead')mpSendRun(from)}
    if(MP.host){
      if(MP.ship&&hub.intro)mpSend({k:'shipWorld',world:hub.intro.crewWorld()},from);
      terminalSession.sync();
      ctx.publishFabrication(from);
      if(!sharedLift.trip)publishLiftSelection(from);
      else if(hub.riding)mpSend({k:'liftStart',...sharedLift.trip.packet},from);
    }
    mpTitle();
  }},
  run:{from:'host',handle(m,from,ctx){
    const {MP,sharedLift,inRun,here,R,hub,mpApplyRun,mpTitle,drawFieldwork,syncResearchDrops,researchId,updateMobResearch,updateLiftScreen}=ctx;
          m.research=readResearchArchive(m.research);
    MP.run=m;
    const sameTrip=!!(m.liftTrip&&(m.liftTrip===sharedLift.trip?.id||m.liftTrip===sharedLift.lastTrip));
    if(sameTrip&&inRun&&here&&m.seed===R.seed){
      ctx.sharedFieldwork=readFieldwork(m.fieldwork);
      drawFieldwork();
      if(m.research)for(const {type} of ARCHIVE_MOBS){
        const next=m.research[type];
        if(next.id!==researchId()||next.revision>ctx.mobResearch[type].revision)updateMobResearch(type,next);
      }
      syncResearchDrops(m);
    }
    // Same trip and already aboard: the landing walk enters the maze. Don't restart it.
    if(MP.wantJoin&&!hub.riding&&!sameTrip)mpApplyRun(m);
    // Anyone still in the hall gets the lift back, so they can catch up.
    if(!hub.riding&&sharedLift.trip){
      sharedLift.trip=null;sharedLift.pending=0;hub.watchLift(null);updateLiftScreen();
    }
    mpTitle();
  }},
  cfg:{from:'host',handle(m,from,ctx){const {MP,mpVoiceUI}=ctx;MP.prox=!!m.prox;MP.mimicOn=!!m.mimic;mpVoiceUI()}},
});
