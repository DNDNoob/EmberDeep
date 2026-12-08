// The Mob Archive's shared research: records, photos, trials, drops and wounds.
// Wire format and rules: docs/multiplayer.md. Everything from game.js arrives through ctx (MP_CTX in game.js).
import {isResearchType,normalizeResearchRecord,researchEventName,researchMob,validMobResearch,validResearchPhoto} from '../mob-research.js';
import {defineMessages} from './registry.js';

defineMessages('research',{
  mobResearch:{from:'any',handle(m,from,ctx){
    const {MP,fromHost,inRun,researchId,updateMobResearch}=ctx;
    const {type,research}=m,current=MP.run?.research?.[type];
    if(!fromHost||!validMobResearch(type,research)||research.id!==current?.id||research.revision<=current.revision)return;
    const next=normalizeResearchRecord(research);
    MP.run.research[type]=next;
    if(inRun&&researchId()===next.id)updateMobResearch(type,next,true);
  }},
  researchTrial:{from:'peer',handle(m,from,ctx){
    const {inRun,here,researchId,p,R,mpFresh,routeResearchTrial}=ctx;
    if(inRun&&here&&m.id===researchId()&&isResearchType(m.type)&&p.run&&!p.away&&!p.down&&!p.ko&&p.d===R.depth&&mpFresh(p))routeResearchTrial(m.type);
  }},
  mobEvidence:{from:'peer',handle(m,from,ctx){
    const {inRun,here,researchId,mpFresh,p,R,reportedResearchSubject,mobVisible,earnMobResearch,recordMobPhoto,mpSend}=ctx;
    if(!inRun||!here||m.id!==researchId()||!isResearchType(m.type)||!mpFresh(p)||!p.run||p.d!==R.depth||p.down||p.ko||p.away||!Number.isInteger(m.i))return;
    const s=reportedResearchSubject(m.type,m),photo=m.image!==undefined;
    if(photo&&!validResearchPhoto(m.image))return;
    const seen=s?.type===m.type&&mobVisible(s,p,photo);
    if(photo){
      const gain=seen?recordMobPhoto(s,m.image):null;
      mpSend({k:'mobPhotoResult',id:researchId(),type:m.type,gain},from);
    }else if(seen)earnMobResearch(m.type,'discover');
  }},
  privateMobEvent:{from:'peer',handle(m,from,ctx){
    const {inRun,here,researchId,p,R,mpFresh,reportedResearchSubject,captureMobEvent}=ctx;
    if(!inRun||!here||m.id!==researchId()||!researchMob(m.type)?.private||!['sound','behavior'].includes(m.kind)||!p.run||p.d!==R.depth||p.down||p.away||!mpFresh(p)||!Number.isInteger(m.i)||ctx.mobResearch[m.type].events.some(e=>e.kind===m.kind))return;
    const s=reportedResearchSubject(m.type,m);
    if(s)captureMobEvent(m.kind,s,null,from);
  }},
  mobPhotoResult:{from:'host',handle(m,from,ctx){
    const {researchId,mobPhotoResult}=ctx;
    if(m.id===researchId()&&isResearchType(m.type)&&(m.gain===null||m.gain===false||Number.isInteger(m.gain)))mobPhotoResult(m.type,m.gain);
  }},
  mobRecord:{from:'peer',handle(m,from,ctx){
    const {inRun,here,researchId,mpFresh,p,R,mobStage,setMobRecorder}=ctx;
    if(inRun&&here&&m.id===researchId()&&mpFresh(p)&&p.run&&p.d===R.depth&&!p.down&&!p.ko&&!p.away&&(['stop','pause','resume'].includes(m.mode)||isResearchType(m.type)&&researchMob(m.type).profile!=='sighting'&&(m.mode==='start'||
        m.mode==='help'&&researchMob(m.type).profile==='defense'&&mobStage(m.type,75))))
      setMobRecorder(from,m.mode,m.type);
  }},
  mobRecordState:{from:'host',handle(m,from,ctx){
    const {inRun,here,researchId,showMobRecorder,phone,requestMobRecorder}=ctx;
    if(inRun&&here&&m.id===researchId()&&(m.session===null||(m.session?.until===null||Number.isFinite(m.session?.until))&&typeof m.session.help==='boolean'&&isResearchType(m.session.type))){
      showMobRecorder(m.session);
      if(m.session?.until===null&&phone.open)requestMobRecorder('resume');
    }
  }},
  mobEventSaved:{from:'host',handle(m,from,ctx){
    const {inRun,here,researchId,mobEventSaved}=ctx;
    if(inRun&&here&&m.id===researchId()&&isResearchType(m.type)&&researchEventName(researchMob(m.type),m.kind)&&Number.isInteger(m.gain))mobEventSaved(m.type,m.kind,m.gain);
  }},
  researchMobSound:{from:'host',handle(m,from,ctx){
    const {inRun,here,researchId,mobEventInRange,P,sfx}=ctx;
    if(inRun&&here&&m.id===researchId()&&isResearchType(m.type)&&[m.x,m.z].every(Number.isFinite)&&mobEventInRange(P,m.x,m.z,'sound'))
      sfx(researchMob(m.type).sound);
  }},
  researchDrop:{from:'host',handle(m,from,ctx){
    const {validResearchDrop,MP,inRun,here,researchId,addResearchDrop}=ctx;
    if(!validResearchDrop(m.drop))return;
    const run=MP.run;
    if(run?.d===m.d&&run.research?.[0].id===m.id&&Array.isArray(run.drops)&&!run.drops.some(drop=>drop[0]===m.drop[0]))run.drops.push(m.drop);
    if(inRun&&here&&m.id===researchId())addResearchDrop(m.drop);
  }},
  researchPickup:{from:'peer',handle(m,from,ctx){
    const {inRun,here,researchId,p,R,mpFresh,claimResearchDrop}=ctx;
    if(inRun&&here&&m.id===researchId()&&p.run&&p.d===R.depth&&!p.down&&!p.ko&&!p.away&&mpFresh(p)&&Number.isSafeInteger(m.drop))
      claimResearchDrop(ctx.F.items.find(it=>it.researchDrop===m.drop),p);
  }},
  researchClaimed:{from:'host',handle(m,from,ctx){
    const {MP,inRun,here,researchId,collect}=ctx;
    if(!Number.isSafeInteger(m.drop))return;
    const run=MP.run;
    if(run?.d===m.d&&run.research?.[0].id===m.id&&Array.isArray(run.drops))run.drops=run.drops.filter(drop=>drop[0]!==m.drop);
    if(!inRun||!here||m.id!==researchId())return;
    const it=ctx.F.items.find(it=>it.researchDrop===m.drop);
    if(it&&!it.got){if(m.winner===MP.id)collect(it,true);else it.got=true}
  }},
  researchWound:{from:'peer',handle(m,from,ctx){
    const {researchId,p,earnMobResearch,mobEncounterCredit}=ctx;
    if(m.id!==researchId())return;
    const hit=p.researchHit;
    if(!hit||m.q!==hit.q||m.type!==hit.s.type)return;
    if(m.death&&hit.wounded){p.researchHit=null;earnMobResearch(hit.s.type,'death')}
    else if(!m.death&&!hit.wounded){hit.wounded=true;mobEncounterCredit(hit.s,'take')}
  }},
  mobGuard:{from:'host',handle(m,from,ctx){
    const {inRun,here,researchId,potBurst,MP,say}=ctx;
    if(inRun&&here&&m.id===researchId()&&isResearchType(m.type)&&[m.x,m.z].every(Number.isFinite)){
      potBurst(m.x,.65,m.z,[.43,.84,.65],18,.75);
      if(m.victim===MP.id)say('A '+researchMob(m.type).name+' came to your defense.',2);
    }
  }},
});
