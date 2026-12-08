// Frozen Frame: the game hangs, the picture locks and the sound sticks. The hang lets go into a sunny park (src/glitch-park.js) and the
// buzz pulls you back to the maze. From floor 11, a second later, the same park again, on fire. Each stage is [what you see, seconds].
// 'hitch' holds the last picture with the buzz on. In a shared game the world keeps going while you are in the park (others still play,
// and the host runs the creatures), so you stand still in the maze and count as safe until you are back: nothing can hurt you there.
import {glOpen,glTrapAt} from './util.js';
import {corridor,clamp,drift28} from './art.js';
import {spawnFigure} from './tpose.js';

const GL_PARK_CALM=[['hitch',0.55],['park',4.6],['hitch',0.45]];
const GL_PARK_FIRE=[['hitch',0.55],['park',4.6],['hitch',0.4],['maze',1.1],['hitch',0.35],['burn',4.8],['hitch',0.45]];

function buzz(c){
  const {GL}=c,ac=c.ac;
  if(GL.buzz||!ac||c.muted)return;
  const n=Math.floor(ac.sampleRate*0.065),b=ac.createBuffer(1,n,ac.sampleRate),d=b.getChannelData(0);
  for(let i=0;i<n;i++){const t=i/ac.sampleRate;d[i]=0.5*((t*120)%1-0.5)+0.35*Math.sin(t*55*6.283)+0.25*(Math.random()*2-1)}
  const s=ac.createBufferSource(),g=ac.createGain();s.buffer=b;s.loop=true;g.gain.value=0.13;s.connect(g);g.connect(ac.destination);s.start();
  GL.buzz=s;c.master.gain.setValueAtTime(0,ac.currentTime);
}
function clear(c){
  const {GL}=c;
  if(GL.buzz){try{GL.buzz.stop()}catch(e){}GL.buzz=null;if(c.master)c.master.gain.setValueAtTime(c.muted?0:0.55,c.ac.currentTime)}
}
function unfreeze(c){
  const {GL}=c;
  clear(c);
  const a=GL.frzAfter;GL.frzAfter=null;
  if(a==='figure'&&!spawnFigure(c,'pale'))c.P.yaw+=Math.PI;
  else if(a==='turned')c.P.yaw+=Math.PI;
}
const held=c=>!!c.GL.park&&c.GL.park.show!=='maze';
function parkShow(c,show){
  const {GL,PARK}=c,G=GL.park;G.show=show;
  if(show==='hitch'){PARK.stop();buzz(c)}
  else if(show==='maze'){clear(c);G.frame='maze'}
  else{
    if(GL.buzz){try{GL.buzz.stop()}catch(e){}GL.buzz=null}   // the maze stays silent; the park has its own sound
    PARK.start(show);G.frame='park';
  }
  document.body.classList.toggle('glitch-park',G.frame==='park');
}
// returns true while the park holds the frame (the maze does not run)
function parkTick(c,raw){
  const {GL,PARK}=c,G=GL.park;
  if(c.state!=='play'){PARK.hush(true);return G.show!=='maze'}
  PARK.hush(false);
  G.t+=Math.min(raw,0.25);
  while(G.t>=G.seq[G.i][1]){
    G.t-=G.seq[G.i][1];G.i++;
    if(G.i>=G.seq.length){parkEnd(c);return false}
    parkShow(c,G.seq[G.i][0]);
  }
  if(G.show==='park'||G.show==='burn')PARK.step(Math.min(raw,0.05),c.roomInput());
  return G.show!=='maze';
}
function parkEnd(c,silent){
  const {GL}=c;
  if(!GL.park)return;
  c.PARK.stop();GL.park=null;document.body.classList.remove('glitch-park');
  if(!GL.buzz&&c.master&&c.ac)c.master.gain.setValueAtTime(c.muted?0:0.55,c.ac.currentTime);   // ended inside the park: the maze's sound comes back
  if(silent){clear(c);GL.frzAfter=null}
  else unfreeze(c);
}
// wall up the way you came, but only where the floor stays in one piece
function wallBehind(c){
  const {GL,P,F}=c,H=GL.hist;if(H.length<12)return false;
  const W=F.W,bfs=c.bfs;
  for(let back=8;back<H.length;back++){
    const q=H[H.length-1-back],tx=Math.floor(q[0]),ty=Math.floor(q[1]);
    if(Math.abs(tx-P.tx)+Math.abs(ty-P.ty)<2)continue;
    if(!glOpen(c,tx,ty)||glTrapAt(c,tx,ty)||(tx===F.exit.tx&&ty===F.exit.ty)||(tx===F.start.tx&&ty===F.start.ty))return false;
    if(F.items.some(it=>!it.got&&it.tx===tx&&it.ty===ty))return false;
    if(F.npcs.some(n=>Math.floor(n.x)===tx&&Math.floor(n.z)===ty))return false;
    if(F.sdoors&&F.sdoors.some(D=>D.tx===tx&&D.ty===ty))return false;
    const i=ty*W+tx,before=bfs(F.g,W,F.H,P.tx,P.ty);let nb=0;for(let j=0;j<before.length;j++)if(before[j]>=0)nb++;
    F.g[i]=1;
    const after=bfs(F.g,W,F.H,P.tx,P.ty);let na=0;for(let j=0;j<after.length;j++)if(after[j]>=0)na++;
    if(na!==nb-1){F.g[i]=0;return false}
    c.buildMesh(F);F.dist=after;F.seen[i]=0;
    return true;
  }
  return false;
}

export default {
  id:'freeze',
  name:'Frozen Frame',
  alias:['park','burn'],            // console hooks: 'park' is the plain hang, 'burn' forces the floor-11 version on any floor
  director:{order:0,weight:3},
  order:{prep:2},
  // k is the hook name that was asked for ('burn' forces the burning return)
  start(c,{k}={}){
    const {GL,R,PARK}=c,fire=k==='burn';
    // decide the aftermath now, so any rebuild happens inside the hitch where nobody can see it
    const r=Math.random();
    GL.frzAfter=r<0.45&&wallBehind(c)?'wall':r<0.85?'figure':'turned';
    buzz(c);
    // the hang is a way into the park; from floor 11 the park comes back a second time, burning
    try{PARK.stop();PARK.warm();PARK.forget();GL.park={i:0,t:0,show:'hitch',frame:'maze',seq:fire||R.depth>=c.PARK_FIRE_DEPTH?GL_PARK_FIRE:GL_PARK_CALM};return true}
    catch(e){console.error(e);GL.park=null}
    GL.frz=1.1+Math.random()*0.6;   // only if the park could not be built: the plain hang
    return true;
  },
  busy:c=>c.GL.frz>0||!!c.GL.park,
  // warm the park while nobody is looking
  prep(c){
    const {GL,PARK}=c;
    if(!GL.parkPrep){GL.parkPrep=1;const w=()=>PARK.warm();window.requestIdleCallback?requestIdleCallback(w,{timeout:9000}):setTimeout(w,3000)}
  },
  // floor change or title: let go of the park, the buzz and the plain hang
  end(c){parkEnd(c,true);clear(c);c.GL.frz=0;c.GL.frzAfter=null},
  // mouse and touch look inside the park go to the park's own camera
  look(c,dyaw,dpitch){
    const {GL}=c;
    if(GL.park&&GL.park.show!=='maze'){if(GL.park.show!=='hitch')c.PARK.look(dyaw,-dpitch);return true}
  },
  // what src/game.js's frame loop calls directly while the park is up
  api:{held,parkTick,parkEnd,unfreeze},
  archive:{
    clip:'src/art/glitches/freeze.webm',
    animation(f){
      const {tick}=f,freezeTick=tick%72,isHeld=freezeTick>=22&&freezeTick<49;
      const motion=freezeTick-clamp(freezeTick-22,0,27);
      corridor(f,{drift:drift28(motion),label:isHeld?'FRAME HELD':''});
    },
  },
};
