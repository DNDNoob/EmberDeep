// Door fieldwork and mastery trials: the host shares what the party has documented.
// Wire format and rules: docs/multiplayer.md. Everything from game.js arrives through ctx (MP_CTX in game.js).
import {DOOR_FIELDWORK,readFieldwork} from '../door-fieldwork.js';
import {defineMessages} from './registry.js';

defineMessages('fieldwork',{
  doorFieldwork:{from:'host',handle(m,from,ctx){
    const {R,researchId,drawFieldwork,saveFieldwork,MP}=ctx;
    if(m.seed!==R.seed||!Object.hasOwn(DOOR_FIELDWORK,m.id))return;
    const entry=readFieldwork({[m.id]:m.entry})[m.id];
    if(!entry)return;
    if(m.mastery){if(ctx.archiveRun?.mastery===m.id)ctx.archiveRun.evidence=entry}
    else if(m.run===researchId()&&!ctx.archiveRun){
      if(m.credit)saveFieldwork(m.id,entry);
      else{
        ctx.sharedFieldwork[m.id]=entry;
        if(MP.run?.seed===R.seed)MP.run.fieldwork=ctx.sharedFieldwork;
      }
    }
    drawFieldwork();
  }},
  doorStudyStart:{from:'host',handle(m,from,ctx){const {MP,hub,openMastery}=ctx;if(MP.guest&&ctx.state==='title'&&!hub.riding&&!hub.intro?.active)openMastery(m);}},
  doorStudyResult:{from:'host',handle(m,from,ctx){const {R,finishMastery}=ctx;if(m.seed===R.seed&&m.id===ctx.archiveRun?.mastery&&typeof m.won==='boolean')finishMastery(m.won);}},
});
