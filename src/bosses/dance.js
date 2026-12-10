// The dance battles (the Boogie Man's fight): the Disco Pit's song, the arrows you press, the dance floor camera and your own dancer.
// A dance battle is a mode of a boss fight: a boss descriptor with a `dance` field (see boogie.js) gets these through the generic arena
// flow in game.js. The chart itself is pure (dance-chart.js); everything here reads the game through ctx (BOSS_CTX in game.js).
import {speak} from '../npc-voice.js';
import {danceChart,judge} from './dance-chart.js';
import {clamp} from '../lib/math.js';
import {angDiff as angD,turnToward as turnTo} from '../lib/anim.js';

// ---- the Disco Pit's song: four on the floor, offbeat hats, an octave-jumping bass, chord stabs and a little hook, in A minor.
// Scheduled a moment ahead on the audio clock, in sixteenths; during a dance-off it locks to that round's tempo and its count-in.
export const DISCO={next:0,step:0,bpm:116,chords:[[220,261.6,329.6],[146.8,174.6,220],[196,246.9,293.7],[130.8,164.8,196]],hook:[880,0,784,880,0,1046,988,0,880,0,784,659,0,784,0,0]};
export function disco(ctx){const {BS,ac}=ctx;
  const now=ac.currentTime,D=BS.dance;
  if(D&&!D.locked){   // a round starts: line the sixteenths up with the chart (its count-in included)
    D.locked=true;const sx=D.ch.beat/4,pn=performance.now()/1000,n=Math.ceil((pn-D.t0)/sx);
    DISCO.sx=sx;DISCO.next=now+(D.t0+n*sx-pn);DISCO.step=((n%64)+64)%64;
  }
  if(!D)DISCO.sx=60/DISCO.bpm/4;
  if(DISCO.next<now-0.2||DISCO.next>now+1)DISCO.next=now+0.05;
  while(DISCO.next<now+0.12){discoStep(DISCO.step,Math.max(0,DISCO.next-now),DISCO.sx,ctx);DISCO.step=(DISCO.step+1)%64;DISCO.next+=DISCO.sx}
}
function discoStep(i,w,sx,ctx){const {noise,tone}=ctx;
  const b=i%16,bar=i>>4,ch=DISCO.chords[bar];
  if(b%4===0)tone(58,0.2,'sine',0.3,w,-28);                                  // kick
  if(b===4||b===12)noise(0.12,0.1,1700,0.9,w);                              // clap
  if(b%4===2)noise(0.09,0.05,9000,1.5,w);                                   // open hat on the offbeat
  else if(b%2===1)noise(0.03,0.025,11000,2,w);                              // closed hat
  if(b%2===0)tone(ch[0]/(b%4===0?4:2),sx*1.7,'sawtooth',0.07,w);           // octave bass
  if(b===3||b===6||b===11)for(const f of ch)tone(f,sx*1.2,'square',0.018,w); // chord stabs
  if(b===0)for(const f of ch)tone(f*2,sx*15,'triangle',0.012,w);            // strings
  const h=DISCO.hook[b];if(bar%2===1&&h)tone(h,sx*1.6,'triangle',0.035,w);   // the hook, every other bar
}
// ---- the Boogie Man's dance-off: arrows rise up four lanes; press the matching arrow (or W A S D) as each one meets the top.
// You stand still while you dance. Every arrow you hit hurts him; miss too many and he zaps you.
export const LANE_KEYS={ArrowLeft:0,KeyA:0,ArrowDown:1,KeyS:1,ArrowUp:2,KeyW:2,ArrowRight:3,KeyD:3};
export const LANE_COL=['#ff5fd2','#5fd8ff','#7dff6a','#ffb24a'];
export function danceStart(h,ctx){const {BS,say}=ctx;
  const ch=danceChart(h.seed,h.round),t0=performance.now()/1000+h.delay;
  const him=h.part==='him';
  BS.dance={ch,t0,notes:ch.notes.map(n=>({...n,j:null})),groove:BS.groove??100,fb:'',fbT:0,beatN:-8,round:h.round,cmb:0,him};
  if(him)speak('My turn!',{speaker:'boss_boogie'});
  say(him?'My turn! Hit the arrows to dodge his moves.':'DANCE OFF! Round '+h.round+': your turn. Every arrow you hit hurts him.',2.6);
  danceShow(ctx);
}
export function danceKey(code,ctx){const {BS,F,R,bMain,mpSend,noise,tone,wSend}=ctx;
  const L=LANE_KEYS[code];const D=BS.dance;if(L===undefined||!D)return false;
  const now=performance.now()/1000-D.t0;let best=null,bd=9;
  for(const n of D.notes){if(n.j||n.lane!==L)continue;const e=Math.abs(now-n.t);if(e<bd){bd=e;best=n}if(n.t>now+0.5)break}
  D.flash=D.flash||[0,0,0,0];D.flash[L]=0.12;
  const j=best?judge(now-best.t):null;
  if(!j)return true;   // a stray press costs nothing
  best.j=j;D.cmb++;D.groove=Math.min(100,D.groove+(j==='perfect'?5:2));D.fb=D.him?'DODGE':j==='perfect'?'PERFECT':'GOOD';D.fbT=0.5;BS.groove=D.groove;
  tone([523,587,659,784][L]*(j==='perfect'?2:1),0.08,'triangle',0.06);
  const m=bMain();if(m&&!D.him)wSend([{i:F.shades.indexOf(m),d:j==='perfect'?3:2,ddr:1}]);
  if(D.him){best.dodge=R.time;noise(0.08,0.06,5000,2)}
  BS.move={lane:L,t:R.time};mpSend({k:'bdm',d:R.depth,l:L});
  return true;
}
export function danceTick(dt,ctx){const {$,BS,F,P,R,hurt,say,shake,state,tone}=ctx;
  const D=BS.dance;if(!D)return;
  if(P.down||!F||!F.boss||BS.won){BS.dance=null;danceHide(ctx);return}
  if(state!=='play')return;
  const now=performance.now()/1000-D.t0;
  // the beat
  for(const n of D.notes)if(!n.j&&now-n.t>0.15){n.j='miss';D.cmb=0;D.fbT=0.5;
    if(D.him){   // his move lands on you: four of those and it costs a heart
      D.groove-=25;D.fb='HIT!';n.hitT=R.time;tone(140,0.18,'sawtooth',0.1,0,-60);const h=$('hurt');h.style.transition='none';h.style.opacity=0.45;requestAnimationFrame(()=>{h.style.transition='opacity .5s';h.style.opacity=0});shake(0.25)}
    else{D.groove-=16;D.fb='MISS'}
    if(D.groove<=0){D.groove=60;if(P.inv<=0){hurt(null);say(D.him?'He got you! Keep dodging.':'Out of step! The Boogie Man zaps you.',1.6)}}
    BS.groove=D.groove}
  if(D.fbT>0)D.fbT-=dt;if(D.flash)for(let i=0;i<4;i++)D.flash[i]=Math.max(0,D.flash[i]-dt);
  if(now>D.ch.len+0.6){BS.dance=null;danceHide(ctx);return}
  danceDraw(now,ctx);
}
export function danceShow(ctx){const {BS,touch}=ctx;
  if(!BS.dc){const c=document.createElement('canvas');c.width=360;c.height=640;c.style.cssText='position:fixed;top:50%;right:3vw;transform:translateY(-50%);height:min(78vh,620px);z-index:6;pointer-events:none;display:none';   // to the side, so the dance floor shows
    c.addEventListener('pointerdown',e=>{const r=c.getBoundingClientRect(),L=clamp(Math.floor((e.clientX-r.left)/r.width*4),0,3);danceKey(['ArrowLeft','ArrowDown','ArrowUp','ArrowRight'][L],ctx);e.preventDefault()});
    document.body.appendChild(c);BS.dc=c}
  BS.dc.style.display='block';BS.dc.style.pointerEvents=touch.on?'auto':'none';
}
export function danceHide(ctx){const {BS}=ctx;if(BS.dc)BS.dc.style.display='none'}
function danceArrow(x,y,L,s,col,fill){
  x.save();x.beginPath();x.translate(s.x,y);x.rotate([-Math.PI/2,Math.PI,0,Math.PI/2][L]);   // drawn pointing up, turned to its lane: left, down, up, right
  x.moveTo(0,-s.r);x.lineTo(s.r*0.95,s.r*0.05);x.lineTo(s.r*0.38,s.r*0.05);x.lineTo(s.r*0.38,s.r*0.85);x.lineTo(-s.r*0.38,s.r*0.85);x.lineTo(-s.r*0.38,s.r*0.05);x.lineTo(-s.r*0.95,s.r*0.05);x.closePath();
  if(fill){x.fillStyle=col;x.fill()}x.lineWidth=4;x.strokeStyle=fill?'#fff':col;x.stroke();x.restore();
}
function danceDraw(now,ctx){const {BS}=ctx;
  const c=BS.dc,x=c.getContext('2d'),D=BS.dance,W=c.width,H=c.height,top=70,spd=420;
  x.clearRect(0,0,W,H);x.fillStyle='rgba(10,0,20,.45)';x.fillRect(0,0,W,H);
  const lx=L=>W*(L+0.5)/4;
  for(let L=0;L<4;L++){const f=D.flash&&D.flash[L]>0;danceArrow(x,top,L,{x:lx(L),r:32},f?'#fff':LANE_COL[L],false)}
  for(const n of D.notes){if(n.j&&n.j!=='miss')continue;const y=top+(n.t-now)*spd;if(y>H+40||y<-40)continue;danceArrow(x,y,n.lane,{x:lx(n.lane),r:30},n.j==='miss'?'#555':LANE_COL[n.lane],true)}
  x.fillStyle='rgba(0,0,0,.6)';x.fillRect(20,H-28,W-40,12);x.fillStyle=D.groove>40?'#7dff6a':'#ff5a4a';x.fillRect(20,H-28,(W-40)*clamp(D.groove/100,0,1),12);
  x.font='bold 20px Georgia';x.textAlign='center';x.fillStyle='#ffe1b0';x.fillText('GROOVE',W/2,H-36);
  if(now<0){x.font='bold 64px Georgia';x.fillText(String(Math.ceil(-now)),W/2,H/2)}
  x.font='bold 18px Georgia';x.fillStyle=D.him?'#ff8ad8':'#9cf';x.fillText(D.him?'HIS TURN: DODGE':'YOUR TURN: ATTACK',W/2,top+48);
  if(D.fbT>0){x.font='bold 34px Georgia';x.fillStyle=D.fb==='MISS'||D.fb==='HIT!'?'#ff6a5a':D.fb==='PERFECT'?'#fff27a':'#9cf';x.fillText(D.fb,W/2,top+90)}
  if(D.cmb>4){x.font='bold 22px Georgia';x.fillStyle='#fff';x.fillText(D.cmb+' combo',W/2,top+124)}
}
// ---- the dance-off camera: during a round everyone's view pulls back to take in the whole dance floor
// (every player and the Boogie Man), and you see yourself dance with the others
export function danceFight(ctx){const {BS,P,state}=ctx;return !!(BS.started&&!BS.won&&!P.down&&state==='play')}
// shots, each held for two bars of the music: [angle from behind the dancers, distance, height, drift]
const DANCE_SHOTS=[[0,1,1.08,0.18],[0.95,0.82,0.92,-0.3],[-0.95,0.82,0.92,0.3],[Math.PI,0.9,1.1,0.12],[0.45,0.62,0.62,0.35],[-0.5,1.05,1.15,-0.2],[Math.PI-0.7,0.7,0.75,-0.25],[1.6,0.95,1.0,0.22]];
export function danceCam(ctx){const {BS,EYE,F,MP,P,R,bMain,mpDrawn}=ctx;
  if(!danceFight(ctx))return null;
  const m=bMain();if(!m||m.x<0)return null;
  const pts=[[P.x,P.z]];if(MP.on)for(const p of MP.peers.values())if(mpDrawn(p)&&p.rx!==undefined)pts.push([p.rx,p.rz]);
  let ax=0,az=0;for(const q of pts){ax+=q[0];az+=q[1]}ax/=pts.length;az/=pts.length;
  let dx=ax-m.x,dz=az-m.z,l=Math.hypot(dx,dz);if(l<0.3){dx=0;dz=1;l=1}dx/=l;dz/=l;
  const mx=(ax+m.x)/2,mz=(az+m.z)/2;let sp=1;for(const q of[...pts,[m.x,m.z]])sp=Math.max(sp,Math.hypot(q[0]-mx,q[1]-mz));
  // which shot: cut on the bar line of whatever is playing (the round's chart, or the song between rounds)
  const D=BS.dance,beat=D?D.ch.beat:60/DISCO.bpm,tt=D?performance.now()/1000-D.t0:R.time,n=Math.floor(tt/(beat*8)),ix=((n%DANCE_SHOTS.length)+DANCE_SHOTS.length)%DANCE_SHOTS.length;
  const sh=D&&D.him&&n%3===1?[Math.PI,0.75,0.85,0.2]:DANCE_SHOTS[ix],ph=(tt/(beat*8))-n;   // his turn often cuts to behind him, looking at you
  const base=Math.atan2(dz,dx)+sh[0]+sh[3]*(ph-0.5)*1.2,want=(sp/Math.tan(0.55)+0.55)*sh[1];
  const x=clamp(mx+Math.cos(base)*want,1.35,F.W-1.35),z=clamp(mz+Math.sin(base)*want,1.35,F.H-1.35),y=Math.min(1.15,sh[2]),d=Math.hypot(mx-x,mz-z)||1;
  const C=BS.dcam||(BS.dcam={x:P.x,z:P.z,y:EYE,yaw:P.yaw,pitch:0,ix});
  const cut=C.ix!==ix&&D;C.ix=ix;const k=cut?0.35:0.06;   // a quick swing on the cut, then a slow drift
  C.x+=(x-C.x)*k;C.z+=(z-C.z)*k;C.y+=(y-C.y)*k;
  const yaw=Math.atan2(mz-C.z,mx-C.x),pitch=-Math.atan2(C.y-0.6,d);
  C.yaw+=angD(C.yaw,yaw)*Math.min(1,k*2);C.pitch+=(pitch-C.pitch)*Math.min(1,k*2);
  return {x:C.x,y:C.y,z:C.z,yaw:C.yaw,pitch:C.pitch};
}
export function danceSelf(t,ctx){const {BS,FX,MP,P,R,bMain,drawPlayer,localPlayerColor,playerLook,spr}=ctx;
  const id=MP.on?MP.id:'me',m=bMain();
  if(m)P.yaw=turnTo(P.yaw,Math.atan2(m.z-P.z,m.x-P.x),0.2);   // you face your partner
  BS.self=BS.self||{};Object.assign(BS.self,{id,col:localPlayerColor(),look:playerLook,rx:P.x,rz:P.z,ry:P.y,ryaw:P.yaw,rpitch:0,spd:0,walk:0,
    dz:BS.move||{lane:-1,t:R.time-1},fat:FX.fat>0,pox:FX.pox>0,baby:FX.baby>0});
  const q=drawPlayer(BS.self,t).torch;
  if(P.fuel>0){spr(q[0],q[1]+0.02,q[2],0.07,0.12,11,1.0,0.6,0.2,1,1);spr(q[0],q[1],q[2],0.5,0.5,7,1.0,0.5,0.15,0.25,1)}
}
