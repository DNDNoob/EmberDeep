// Child's Song: a small figure stands in the corridor ahead, singing a slow tune that carries and echoes. Look away from it and it is gone.
// Only on floors whose descriptor sets songGlitch (src/floors/). The figure is a GL.figs entry of kind 'song' (drawn by the 'singer' avatar,
// src/avatars/singer.js); the Rigid Figure's tick and draw skip it. The voice is a pair of oscillators and a feedback delay on the sfx bus.
import {clamp} from '../lib/math.js';

const NOTES=[784,698,659,587,659,698,784,880,784,659,587,523];

function voiceBegin(c){
  const {ac,GL}=c;
  voiceEnd(c);
  if(!ac||!c.sfxBus)return;
  const dry=ac.createGain(),delay=ac.createDelay(1),fb=ac.createGain(),dull=ac.createBiquadFilter(),out=ac.createGain(),pan=ac.createStereoPanner();
  delay.delayTime.value=0.27;fb.gain.value=0.34;dull.type='lowpass';dull.frequency.value=1600;out.gain.value=0.0001;
  const osc=ac.createOscillator(),over=ac.createOscillator(),og=ac.createGain();
  osc.type='sine';over.type='triangle';og.gain.value=0.2;
  osc.connect(dry);over.connect(og);og.connect(dry);
  dry.connect(out);dry.connect(delay);delay.connect(dull);dull.connect(fb);fb.connect(delay);dull.connect(out);
  out.connect(pan);pan.connect(c.sfxBus);
  osc.start();over.start();
  GL.song={osc,over,out,pan};
}
function voiceEnd(c){
  const {ac,GL}=c;
  const s=GL.song;if(!s)return;GL.song=null;
  if(!ac)return;
  try{s.out.gain.cancelScheduledValues(ac.currentTime);s.out.gain.setTargetAtTime(0.0001,ac.currentTime,0.04)}catch(e){}
  try{s.osc.stop(ac.currentTime+0.25);s.over.stop(ac.currentTime+0.25)}catch(e){}
}
function voiceMix(c,f){
  const {ac,GL,P}=c;
  const s=GL.song;if(!s||!ac)return;
  const freq=NOTES[Math.floor(f.t/0.34)%NOTES.length]*(1+0.012*Math.sin(f.t*11));
  s.osc.frequency.setTargetAtTime(freq,ac.currentTime,0.03);
  s.over.frequency.setTargetAtTime(freq*2,ac.currentTime,0.03);
  const d=Math.hypot(f.x-P.x,f.z-P.z);
  const vol=(c.muted?0:0.05)*Math.max(0.2,1-d/16);
  s.out.gain.setTargetAtTime(Math.max(0.0001,vol),ac.currentTime,0.08);
  const ang=Math.atan2(f.z-P.z,f.x-P.x)-P.yaw;
  s.pan.pan.setTargetAtTime(clamp(Math.sin(ang),-0.75,0.75),ac.currentTime,0.06);
}

export default {
  id:'song',
  name:'Child\'s Song',
  // picked often where a floor allows it (floor descriptors set songGlitch)
  director:{order:7,weight:5,when:c=>!!c.floorDef(c.F.kind).songGlitch},
  start(c){
    const {P,F,GL}=c;
    const fx=Math.cos(P.yaw),fz=Math.sin(P.yaw);
    const wall=(x,z)=>{
      if(F.haunted)return c.hauntedBlocked(F.haunted,x,z,P.y,.5,.18);
      if(F.castle)return c.castleFloorBlocked(x,z,P.y);
      return c.blocked(x,z);
    };
    let spot=null;
    for(let d=2.8;d<8.2;d+=0.35){
      const x=P.x+fx*d,z=P.z+fz*d;
      if(wall(x,z))break;
      if(d>=4)spot=[x,z];
    }
    if(!spot)return false;
    let y=0;
    if(F.haunted)y=c.hauntedGround(spot[0],spot[1],P.y);
    else if(c.aboveCastleGround())y=c.CASTLE_GALLERY;
    GL.figs.push({kind:'song',x:spot[0],z:spot[1],sx:spot[0],sz:spot[1],y,yaw:0,t:0,seen:0,away:0,tick:0});
    voiceBegin(c);
    return true;
  },
  busy:c=>c.GL.figs.some(f=>f.kind==='song'),
  order:{tick:3.5,draw:1.5},
  tick(c,dt){
    const {GL,P}=c;
    for(const f of GL.figs){
      if(f.kind!=='song')continue;
      f.t+=dt;
      const dx=P.x-f.x,dz=P.z-f.z,d=Math.hypot(dx,dz),fx=Math.cos(P.yaw),fz=Math.sin(P.yaw);
      const inView=d<14&&(-dx*fx-dz*fz)/Math.max(d,0.01)>0.35&&c.los(P.x,P.z,f.x,f.z,f.y||0);
      if(inView){f.seen+=dt;f.away=0}else f.away+=dt;
      voiceMix(c,f);
      if(d<1.55||(f.seen>0.15&&f.away>0.45)||f.t>12){f.dead=true;voiceEnd(c)}
    }
    GL.figs=GL.figs.filter(f=>!f.dead);
  },
  end(c){voiceEnd(c)},
  draw(c,t){
    const {GL,P}=c;
    for(const f of GL.figs)if(f.kind==='song'){f.yaw=Math.atan2(P.z-f.z,P.x-f.x);c.drawSinger(f,t)}
  },
  archive:{
    clip:'src/art/glitches/song.webm',
    animation(f){
      const {ctx,width,height,tick}=f;
      ctx.fillStyle='#120e0c';ctx.fillRect(14,42,width-28,height-70);
      ctx.strokeStyle='#6d5b48';
      for(const side of [-1,1]){
        ctx.beginPath();ctx.moveTo(width/2,70);ctx.lineTo(width/2+side*150,188);ctx.stroke();
      }
      ctx.beginPath();ctx.moveTo(70,188);ctx.lineTo(width-70,188);ctx.stroke();
      const bob=Math.sin(tick/5)*2,mouth=(tick%8<4)?7:3;
      const kid=(ox,a)=>{
        ctx.globalAlpha=a;
        ctx.fillStyle='#d7c4ae';ctx.fillRect(183+ox,86+bob,16,14);
        ctx.fillStyle='#241814';ctx.fillRect(181+ox,82+bob,20,8);
        ctx.fillStyle='#c5c9cf';ctx.fillRect(176+ox,100+bob,30,42);
        ctx.fillStyle='#6a3030';ctx.fillRect(188+ox,96+bob,5,mouth);
        ctx.globalAlpha=1;
      };
      if(tick%9<2)kid(8,0.35);
      kid(0,1);
    },
  },
};
