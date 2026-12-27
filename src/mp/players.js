// Player state: positions, hits, falling, rising, floor changes and deaths.
// Wire format and rules: docs/multiplayer.md. Everything from game.js arrives through ctx (MP_CTX in game.js).
import {clamp} from '../lib/math.js';
import {isResearchType} from '../mob-research.js';
import {normalizeAppearance} from '../player-appearance.js';
import {cleanWear} from '../prizes/index.js';
import {defineMessages} from './registry.js';

defineMessages('players',{
  p:{from:'any',handle(m,from,ctx){
    const {p,inRun,here,triggerCastleHatch}=ctx;
    const a=m.a;if(!Array.isArray(a))return;
    p.hub=null;
    if(m.look!==p.look)p.look=normalizeAppearance(m.look);
    p.wear=cleanWear(m.wear);
    p.positionAt=performance.now();
    p.d=m.d;p.x=+a[0];p.z=+a[1];p.y=+a[2];p.yaw=+a[3];p.pitch=+a[4];p.fu=+a[5];p.down=!!(a[6]&1);p.safe=!!(a[6]&2);p.run=!!(a[6]&4);p.away=!!(a[6]&8);p.mounted=!!(a[6]&16);p.unseen=!!(a[6]&32);p.hp=a[7];p.form=a[6]>>6&3;p.fat=!!(a[6]&256);p.pox=!!(a[6]&512);p.frz=!!(a[6]&1024);p.bob=!!(a[6]&2048);p.hedge=!!(a[6]&4096);p.curl=a[6]&8192?1:a[6]&16384?2:0;p.mirror=!!(a[6]&32768);p.crouched=!!(a[6]&65536);p.baby=!!(a[6]&131072);p.pf=a[8]|0;p.web=+a[9]||0;p.ko=+a[10]||0;p.slugs=a[11]|0;
    p.ranger=Array.isArray(m.ranger)&&m.ranger.length===8&&m.ranger.every(Number.isFinite)&&Math.hypot(m.ranger[0]-p.x,m.ranger[2]-p.z)<12?m.ranger:null;
    if(p.rx===undefined||p.rd!==p.d||Math.hypot(p.x-p.rx,p.z-p.rz)>3){p.rx=p.x;p.rz=p.z;p.ry=p.y;p.ryaw=p.yaw;p.rpitch=p.pitch;p.rd=p.d}
    if(inRun&&here&&p.run&&!p.down&&!p.away)triggerCastleHatch(p.x,p.y,p.z);
  }},
  kup:{from:'any',handle(m,from,ctx){const {inRun,here,P,p,koUp}=ctx;if(inRun&&here&&P.ko>0&&Number.isFinite(p.x)&&Math.hypot(p.x-P.x,p.z-P.z)<3)koUp();}},
  unweb:{from:'any',handle(m,from,ctx){
    const {inRun,here,webLocked,P,p,say,sfx}=ctx;
    if(inRun&&here&&webLocked()&&!(P.eaten>0)&&Number.isFinite(p.x)&&Math.hypot(p.x-P.x,p.z-P.z)<3){P.web=50;say((p.name||'A friend')+' cuts you loose! The silk still clings, though.',3);sfx('pick')}
  }},
  sdr:{from:'any',handle(m,from,ctx){
    const {inRun,say,p}=ctx;
    if(inRun)say(m.r==='theater'?p.name+' silenced the picture house':m.r==='theater-dead'?p.name+' was roasted to death by teenagers':m.r==='esc'?p.name+' beat the glass kiln':m.r==='fall'?p.name+' fell to their death':m.r==='lucky'?p.name+' hid behind a mirror and got lucky':m.r==='mirror'?p.name+' was eaten by the thing behind the mirror':m.r==='bathroom'?p.name+' wiped too hard':m.r==='hamlet'?p.name+' was taken by the thing in the village':m.r==='carnival'?p.name+' never left the audience':m.r==='riddleFloor'?p.name+' trusted the wrong stone':m.r==='lampWorks'?p.name+' was caught in the Floodwarden\'s light':p.name+' was buried in the glass kiln',3);
  }},
  warp:{from:'any',handle(m,from,ctx){
    const {R,inRun,mpDescend,p}=ctx;
    const n=(m.d|0)-R.depth;
    if(inRun&&ctx.state!=='trans'&&n>=1&&n<=3)mpDescend(n,p.name+' woke a black hole. It throws you all '+n+(n>1?' floors':' floor')+' down');
  }},
  down:{from:'any',handle(m,from,ctx){const {inRun,R,say,p,mpDescend}=ctx;if(inRun&&ctx.state!=='trans'&&m.d===R.depth+1){say(p.name+' found the way down',2);mpDescend()}}},
  hit:{from:'host',handle(m,from,ctx){
    const {inRun,P,hurt,sfx,say,rumble,trollClubbed,here,researchId}=ctx;
    if(!inRun||P.down||P.away||ctx.state==='trans')return;
    if(m.w==='drain'){P.fuel=Math.max(0,P.fuel-22);sfx('drain');say('A wisp drinks your flame',2)}
    else if(m.w==='chill'){P.chill=3.5;P.inv=1.6;sfx('drain');rumble(180,0.5,0.3);say('The shade chills you. Deeper down, its touch wounds.',2.6)}
    else if(m.w==='club'){if(P.inv<=0)trollClubbed(clamp(+m.dx||0,-1,1),clamp(+m.dz||0,-1,1))}
    else if(m.w==='researchMob'){
      if(here&&P.inv<=0&&m.id===researchId()&&isResearchType(m.type)&&Number.isSafeInteger(m.q)&&m.q>(P.researchLastHit||0)){
        P.researchLastHit=m.q;hurt(null,{id:m.id,q:m.q,type:m.type});
      }
    }
    else if(P.inv<=0)hurt(null);
  }},
  wipe:{from:'host',handle(m,from,ctx){const {inRun,MP,die}=ctx;if(inRun){MP.wiping=true;die();MP.wiping=false}}},
});
