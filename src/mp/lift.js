// The shared lift: depth picks, departures, the ride and its abort.
// Wire format and rules: docs/multiplayer.md. Everything from game.js arrives through ctx (MP_CTX in game.js).
import {defineMessages} from './registry.js';

defineMessages('lift',{
  liftPick:{from:'peer',handle(m,from,ctx){const {selectLiftDepth}=ctx;selectLiftDepth(from,m.depth);}},
  liftDepart:{from:'peer',handle(m,from,ctx){const {requestLiftDeparture}=ctx;requestLiftDeparture(from,m);}},
  liftSelection:{from:'host',handle(m,from,ctx){
    const {validLiftDepth,sharedLift,updateLiftScreen}=ctx;
    if((validLiftDepth(m.depth)||m.depth===0&&m.pending)&&validLiftDepth(m.max)&&m.depth<=m.max&&!sharedLift.trip){
      const reached=validLiftDepth(m.deepest)&&m.deepest<=m.max?m.deepest:1;
      sharedLift.selection={depth:m.depth,max:m.max,deepest:reached,by:String(m.by||'').slice(0,16),pending:!!m.pending};
      updateLiftScreen();
    }
  }},
  liftStart:{from:'host',handle(m,from,ctx){const {startSharedLift}=ctx;startSharedLift(m);}},
  liftMotion:{from:'host',handle(m,from,ctx){
    const {sharedLift,updateLiftScreen}=ctx;
    if(sharedLift.trip?.id===m.id&&[m.travel,m.extra].every(Number.isFinite)){
      const previous=sharedLift.trip.motion;
      if(previous&&(m.travel<previous.travel||m.extra<previous.extra||previous.docked&&!m.docked))return;
      sharedLift.trip.motion={travel:m.travel,extra:m.extra,y:Number.isFinite(m.y)?m.y:undefined,docked:!!m.docked,gaps:Array.isArray(m.gaps)?m.gaps:null};
      if(m.docked)updateLiftScreen();
    }
  }},
  liftHold:{from:'host',handle(m,from,ctx){const {say}=ctx;if(ctx.state==='play')say('Everyone in the run needs to board the lift.',3);}},
  liftLobby:{from:'host',handle(m,from,ctx){const {MP,mpTitle}=ctx;MP.run=null;mpTitle()}},
  liftAbort:{from:'host',handle(m,from,ctx){
    const {sharedLift,hub,resetSharedLift,mpTitle}=ctx;
    if(sharedLift.trip?.id===m.id){
      hub.resetLift();resetSharedLift();mpTitle();
    }
  }},
});
